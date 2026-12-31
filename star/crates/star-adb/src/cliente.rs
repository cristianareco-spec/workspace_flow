//! O cliente: `Adb` e os comandos de alto nível.

use std::fs::File;
use std::io::{ErrorKind, Read};
use std::path::Path;
use std::time::Duration;

use serde::Serialize;

use crate::analise::{
    Aparelho, SaidaShell, SoqueteDepuracao, citar_shell, ler_atividade_do_pacote,
    ler_atividade_resolvida, ler_caminhos_pacote, ler_lista_aparelhos, ler_soquetes_unix,
    ler_versao_servidor, pacote_do_cmdline,
};
use crate::conexao::{Conexao, tamanho_hexa};
use crate::erro::{ErroAdb, limpar_texto};
use crate::instalacao::{codigo_erro_instalacao, traduzir_erro_instalacao};
use crate::validacao::{nome_de_pacote_valido, remoto_valido, serial_valido};
use crate::{ConfigAdb, PORTA_PADRAO};

/// Pacotes do protocolo `shell,v2`.
const ID_STDOUT: u8 = 1;
const ID_STDERR: u8 = 2;
const ID_SAIDA: u8 = 3;
const ID_FECHAR_STDIN: u8 = 4;

/// Tamanho máximo da resposta de `cmd package install`.
const LIMITE_RESPOSTA_INSTALACAO: usize = 64 * 1024;
/// Máximo de processos consultados em `webviews`.
const MAX_PIDS: usize = 32;

/// Cliente do servidor do adb em `127.0.0.1:<porta>`.
///
/// Cada chamada abre uma conexão nova; `Adb` é barato de clonar e pode ser
/// usado de várias threads ao mesmo tempo.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Adb {
    porta: u16,
    config: ConfigAdb,
}

impl Default for Adb {
    fn default() -> Self {
        Adb::novo(PORTA_PADRAO)
    }
}

/// Junta os argumentos num comando para o `sh` do aparelho, cada um citado
/// com [`citar_shell`]. Recusa lista vazia e argumento com byte zero.
pub fn montar_comando(argv: &[&str]) -> Result<String, ErroAdb> {
    if argv.is_empty() {
        return Err(ErroAdb::ArgumentoInvalido {
            motivo: "comando vazio".into(),
        });
    }
    let mut comando = String::new();
    for (i, arg) in argv.iter().enumerate() {
        if arg.contains('\0') {
            return Err(ErroAdb::ArgumentoInvalido {
                motivo: "argumento com byte zero".into(),
            });
        }
        if i > 0 {
            comando.push(' ');
        }
        comando.push_str(&citar_shell(arg));
    }
    Ok(comando)
}

fn conferir_serial(serial: &str) -> Result<(), ErroAdb> {
    if serial_valido(serial) {
        Ok(())
    } else {
        Err(ErroAdb::SerialInvalido {
            serial: limpar_texto(serial, 80),
        })
    }
}

fn conferir_pacote(pacote: &str) -> Result<(), ErroAdb> {
    if nome_de_pacote_valido(pacote) {
        Ok(())
    } else {
        Err(ErroAdb::PacoteInvalido {
            pacote: limpar_texto(pacote, 80),
        })
    }
}

fn motivo_de_arquivo(e: &std::io::Error) -> String {
    match e.kind() {
        ErrorKind::NotFound => "não existe".into(),
        ErrorKind::PermissionDenied => "sem permissão para ler".into(),
        _ => limpar_texto(&e.to_string(), 200),
    }
}

/// A resposta de `cmd package install`/`pm uninstall` diz que deu certo?
fn resposta_de_sucesso(texto: &str) -> bool {
    codigo_erro_instalacao(texto).is_none()
        && texto.lines().any(|l| l.trim().starts_with("Success"))
}

/// Acha a primeira linha de erro da saída do `am`: começa com `Error`,
/// `Exception` ou `java.lang.`, ou a primeira palavra é uma exceção
/// (`android.util.AndroidRuntimeException: ...`). As linhas normais
/// (`Starting: Intent { cmp=... }`, `Warning: ...`, `Status: ...`) repetem o
/// componente, que pode ter "Exception" no nome, e por isso nunca contam.
fn linha_de_erro(texto: &str) -> Option<&str> {
    texto.lines().map(str::trim).find(|l| {
        if [
            "Starting:",
            "Warning:",
            "Status:",
            "Activity:",
            "ThisTime:",
            "TotalTime:",
        ]
        .iter()
        .any(|p| l.starts_with(p))
        {
            return false;
        }
        let primeira = l
            .split_whitespace()
            .next()
            .unwrap_or("")
            .trim_end_matches(':');
        l.starts_with("Error")
            || l.starts_with("Exception")
            || l.starts_with("java.lang.")
            || (primeira.ends_with("Exception") && !primeira.contains('/'))
    })
}

impl Adb {
    /// Cliente com os prazos e limites padrão.
    pub fn novo(porta: u16) -> Adb {
        Adb::com_config(porta, ConfigAdb::default())
    }

    /// Cliente com prazos e limites escolhidos.
    pub fn com_config(porta: u16, config: ConfigAdb) -> Adb {
        Adb { porta, config }
    }

    pub fn porta(&self) -> u16 {
        self.porta
    }

    pub fn config(&self) -> &ConfigAdb {
        &self.config
    }

    fn conectar(&self, prazo_total: Duration) -> Result<Conexao, ErroAdb> {
        Conexao::abrir(self.porta, &self.config, prazo_total)
    }

    /// Pedido `host:*` que responde `OKAY` + texto com tamanho.
    fn pedido_host(&self, pedido: &str) -> Result<String, ErroAdb> {
        let mut c = self.conectar(self.config.prazo_total)?;
        c.enviar_pedido(pedido)?;
        c.ler_status()?;
        c.ler_texto_com_tamanho()
    }

    /// Abre uma conexão já ligada ao aparelho (`host:transport:<serial>`).
    fn transporte(&self, serial: &str, prazo_total: Duration) -> Result<Conexao, ErroAdb> {
        conferir_serial(serial)?;
        let mut c = self.conectar(prazo_total)?;
        c.com_serial(serial);
        c.enviar_pedido(&format!("host:transport:{serial}"))?;
        c.ler_status()?;
        Ok(c)
    }

    /// Versão do servidor do adb (`host:version`), por exemplo 41.
    pub fn versao_servidor(&self) -> Result<u32, ErroAdb> {
        let texto = self.pedido_host("host:version")?;
        ler_versao_servidor(&texto).ok_or_else(|| ErroAdb::Protocolo {
            motivo: format!("versão ilegível: {}", limpar_texto(&texto, 20)),
        })
    }

    /// Aparelhos conhecidos pelo adb (`host:devices-l`).
    pub fn aparelhos(&self) -> Result<Vec<Aparelho>, ErroAdb> {
        let texto = self.pedido_host("host:devices-l")?;
        Ok(ler_lista_aparelhos(&texto))
    }

    /// Roda um comando no aparelho com `shell,v2,raw:`, separando stdout, stderr
    /// e o código de saída. Cada argumento passa por [`citar_shell`].
    pub fn shell(&self, serial: &str, argv: &[&str]) -> Result<SaidaShell, ErroAdb> {
        let comando = montar_comando(argv)?;
        let mut c = self.transporte(serial, self.config.prazo_total)?;
        c.enviar_pedido(&format!("shell,v2,raw:{comando}"))?;
        c.ler_status()?;
        // Fecha a entrada do comando, para quem lê stdin não ficar esperando.
        // Se o aparelho já fechou, o erro aparece na leitura abaixo.
        let _ = c.escrever(&[ID_FECHAR_STDIN, 0, 0, 0, 0]);

        let limite = self.config.limite_saida;
        let mut saida = Vec::new();
        let mut erro = Vec::new();
        let mut total = 0usize;
        loop {
            let mut cab = [0u8; 5];
            if !c.ler_exato_ou_fim(&mut cab)? {
                return Err(ErroAdb::Protocolo {
                    motivo: "o aparelho fechou sem dar o código de saída".into(),
                });
            }
            let tamanho = u32::from_le_bytes([cab[1], cab[2], cab[3], cab[4]]) as usize;
            total = total.saturating_add(tamanho);
            if total > limite {
                return Err(ErroAdb::RespostaGrande {
                    limite: limite as u64,
                });
            }
            match cab[0] {
                ID_STDOUT => c.ler_anexando(&mut saida, tamanho)?,
                ID_STDERR => c.ler_anexando(&mut erro, tamanho)?,
                ID_SAIDA => {
                    if tamanho == 0 {
                        return Err(ErroAdb::Protocolo {
                            motivo: "pacote de saída vazio".into(),
                        });
                    }
                    let mut byte = [0u8; 1];
                    c.ler_exato(&mut byte)?;
                    c.descartar(tamanho - 1)?;
                    return Ok(SaidaShell {
                        saida: String::from_utf8_lossy(&saida).into_owned(),
                        erro: String::from_utf8_lossy(&erro).into_owned(),
                        codigo: i32::from(byte[0]),
                    });
                }
                _ => c.descartar(tamanho)?,
            }
        }
    }

    /// Instala um APK com `exec:cmd package install -S <tamanho>`, mandando o
    /// arquivo pela mesma conexão. Sucesso quando a resposta diz `Success`.
    pub fn instalar(&self, serial: &str, caminho: &Path) -> Result<(), ErroAdb> {
        conferir_serial(serial)?;
        let caminho_txt = limpar_texto(&caminho.display().to_string(), 300);
        let erro_arquivo = |motivo: String| ErroAdb::Arquivo {
            caminho: caminho_txt.clone(),
            motivo,
        };
        let mut arquivo = File::open(caminho).map_err(|e| erro_arquivo(motivo_de_arquivo(&e)))?;
        let meta = arquivo
            .metadata()
            .map_err(|e| erro_arquivo(motivo_de_arquivo(&e)))?;
        if !meta.is_file() {
            return Err(erro_arquivo("não é um arquivo comum".into()));
        }
        let tamanho = meta.len();
        if tamanho == 0 {
            return Err(erro_arquivo("está vazio".into()));
        }
        if tamanho > self.config.limite_apk {
            return Err(erro_arquivo(format!(
                "passa do limite de {} bytes",
                self.config.limite_apk
            )));
        }

        let mut c = self.transporte(serial, self.config.prazo_instalacao)?;
        c.enviar_pedido(&format!("exec:cmd package install -S {tamanho}"))?;
        c.ler_status()?;

        let envio = enviar_arquivo(&mut c, &mut arquivo, tamanho, &erro_arquivo);
        if let Err(e @ ErroAdb::Arquivo { .. }) = envio {
            return Err(e);
        }
        // O aparelho pode recusar antes de receber tudo: lê a resposta mesmo
        // se o envio falhou, e só devolve o erro de rede se não houver resposta.
        c.definir_prazo_leitura(self.config.prazo_instalacao);
        let resposta = match (c.ler_tudo(LIMITE_RESPOSTA_INSTALACAO), envio) {
            (Ok(r), Ok(())) => r,
            (Ok(r), Err(e)) => {
                if r.is_empty() {
                    return Err(e);
                }
                r
            }
            (Err(e), Ok(())) => return Err(e),
            (Err(_), Err(e)) => return Err(e),
        };
        let texto = String::from_utf8_lossy(&resposta);
        if resposta_de_sucesso(&texto) {
            Ok(())
        } else {
            Err(ErroAdb::Instalacao {
                codigo: codigo_erro_instalacao(&texto),
                mensagem: traduzir_erro_instalacao(&texto),
            })
        }
    }

    /// Abre o app pela tela inicial: valida o pacote, acha a atividade com
    /// `cmd package resolve-activity --brief -c android.intent.category.LAUNCHER`,
    /// valida o componente e roda `am start -n`. Devolve o componente aberto
    /// (`pacote/atividade.Completa`).
    pub fn abrir_app(&self, serial: &str, pacote: &str) -> Result<String, ErroAdb> {
        conferir_serial(serial)?;
        conferir_pacote(pacote)?;
        let resolvida = self.shell(
            serial,
            &[
                "cmd",
                "package",
                "resolve-activity",
                "--brief",
                "-c",
                "android.intent.category.LAUNCHER",
                pacote,
            ],
        )?;
        // A atividade resolvida tem de ser do pacote pedido.
        let resolvida_ok = ler_atividade_resolvida(&resolvida.saida)
            .filter(|c| c.split_once('/').is_some_and(|(p, _)| p == pacote));
        let componente = match resolvida_ok {
            Some(c) => c,
            None => {
                let ultima = resolvida
                    .saida
                    .lines()
                    .rev()
                    .map(str::trim)
                    .find(|l| !l.is_empty())
                    .unwrap_or("")
                    .to_string();
                if !ultima.contains('/') {
                    return Err(ErroAdb::SemAtividade {
                        pacote: pacote.to_string(),
                    });
                }
                // Várias telas iniciais: o sistema devolve o seletor
                // (`android/com.android.internal.app.ResolverActivity`) ou outro
                // componente. Pede a lista e usa a primeira tela do próprio pacote.
                match self.primeira_tela_inicial(serial, pacote)? {
                    Some(c) => c,
                    None if ultima.contains("ResolverActivity") => {
                        return Err(ErroAdb::VariasTelasIniciais {
                            pacote: pacote.to_string(),
                        });
                    }
                    None => {
                        return Err(ErroAdb::AtividadeInvalida {
                            atividade: limpar_texto(&ultima, 200),
                        });
                    }
                }
            }
        };

        let inicio = self.shell(serial, &["am", "start", "-n", &componente])?;
        let erro = linha_de_erro(&inicio.saida).or_else(|| linha_de_erro(&inicio.erro));
        if inicio.codigo != 0 || erro.is_some() {
            let mensagem = erro
                .map(str::to_string)
                .unwrap_or_else(|| format!("{} {}", inicio.erro, inicio.saida));
            return Err(ErroAdb::Comando {
                codigo: inicio.codigo,
                mensagem: limpar_texto(&mensagem, 300),
            });
        }
        Ok(componente)
    }

    /// Primeira atividade MAIN + LAUNCHER do próprio pacote, pela lista de
    /// `cmd package query-activities --brief`.
    fn primeira_tela_inicial(&self, serial: &str, pacote: &str) -> Result<Option<String>, ErroAdb> {
        let lista = self.shell(
            serial,
            &[
                "cmd",
                "package",
                "query-activities",
                "--brief",
                "-a",
                "android.intent.action.MAIN",
                "-c",
                "android.intent.category.LAUNCHER",
                pacote,
            ],
        )?;
        Ok(ler_atividade_do_pacote(&lista.saida, pacote))
    }

    /// Para o app (`am force-stop`).
    pub fn parar_app(&self, serial: &str, pacote: &str) -> Result<(), ErroAdb> {
        conferir_serial(serial)?;
        conferir_pacote(pacote)?;
        let r = self.shell(serial, &["am", "force-stop", pacote])?;
        if r.codigo != 0 {
            return Err(ErroAdb::Comando {
                codigo: r.codigo,
                mensagem: limpar_texto(&format!("{} {}", r.erro, r.saida), 300),
            });
        }
        Ok(())
    }

    /// Desinstala o app (`pm uninstall`).
    pub fn desinstalar(&self, serial: &str, pacote: &str) -> Result<(), ErroAdb> {
        conferir_serial(serial)?;
        conferir_pacote(pacote)?;
        let r = self.shell(serial, &["pm", "uninstall", pacote])?;
        let texto = format!("{}\n{}", r.saida, r.erro);
        if resposta_de_sucesso(&texto) {
            return Ok(());
        }
        let codigo = codigo_erro_instalacao(&texto);
        let mensagem = if codigo.is_some() {
            traduzir_erro_instalacao(&texto)
        } else {
            let resumo = limpar_texto(&texto, 200);
            if resumo.is_empty() {
                "o aparelho recusou a desinstalação sem dizer o motivo.".to_string()
            } else {
                format!("o aparelho recusou a desinstalação: {resumo}")
            }
        };
        Err(ErroAdb::Desinstalacao { codigo, mensagem })
    }

    /// Caminhos dos APKs instalados de um pacote (`pm path`). Lista vazia quando
    /// o pacote não está instalado.
    pub fn caminhos_do_pacote(&self, serial: &str, pacote: &str) -> Result<Vec<String>, ErroAdb> {
        conferir_serial(serial)?;
        conferir_pacote(pacote)?;
        let r = self.shell(serial, &["pm", "path", pacote])?;
        Ok(ler_caminhos_pacote(&r.saida))
    }

    /// Encaminha uma porta TCP local livre para um soquete do aparelho
    /// (`host-serial:<s>:forward:tcp:0;<remoto>`) e devolve a porta escolhida.
    /// `remoto` só aceita `localabstract:<nome>`.
    pub fn encaminhar(&self, serial: &str, remoto: &str) -> Result<u16, ErroAdb> {
        conferir_serial(serial)?;
        if !remoto_valido(remoto) {
            return Err(ErroAdb::RemotoInvalido {
                remoto: limpar_texto(remoto, 120),
            });
        }
        let mut c = self.conectar(self.config.prazo_total)?;
        c.com_serial(serial);
        c.enviar_pedido(&format!("host-serial:{serial}:forward:tcp:0;{remoto}"))?;
        // 1º OKAY: o adb achou o aparelho; 2º OKAY: o encaminhamento ficou de pé;
        // depois vem a porta com tamanho hexa na frente.
        c.ler_status()?;
        let mut cab = [0u8; 4];
        c.ler_exato(&mut cab)?;
        let texto = if &cab == b"OKAY" || &cab == b"FAIL" {
            c.interpretar_status(&cab)?;
            c.ler_texto_com_tamanho()?
        } else {
            // Servidor que manda um OKAY só: estes 4 bytes já são o tamanho.
            let tamanho = tamanho_hexa(&cab).ok_or_else(|| ErroAdb::Protocolo {
                motivo: "resposta do encaminhamento ilegível".into(),
            })?;
            let mut buf = vec![0u8; tamanho];
            c.ler_exato(&mut buf)?;
            String::from_utf8_lossy(&buf).into_owned()
        };
        ler_porta(&texto).ok_or_else(|| ErroAdb::Protocolo {
            motivo: format!("porta ilegível: {}", limpar_texto(&texto, 20)),
        })
    }

    /// Desfaz um encaminhamento (`host-serial:<s>:killforward:tcp:<porta>`).
    pub fn desencaminhar(&self, serial: &str, porta: u16) -> Result<(), ErroAdb> {
        conferir_serial(serial)?;
        if porta == 0 {
            return Err(ErroAdb::ArgumentoInvalido {
                motivo: "porta zero".into(),
            });
        }
        let mut c = self.conectar(self.config.prazo_total)?;
        c.com_serial(serial);
        c.enviar_pedido(&format!("host-serial:{serial}:killforward:tcp:{porta}"))?;
        c.ler_status()?;
        // O adb costuma mandar um segundo status; fim de conexão também vale.
        let mut cab = [0u8; 4];
        if c.ler_exato_ou_fim(&mut cab)? {
            c.interpretar_status(&cab)?;
        }
        Ok(())
    }

    /// Soquetes de DevTools abertos no aparelho (WebViews, Chrome e outros
    /// navegadores), com o pacote dono quando dá para saber.
    pub fn webviews(&self, serial: &str) -> Result<Vec<SoqueteDepuracao>, ErroAdb> {
        let r = self.shell(serial, &["cat", "/proc/net/unix"])?;
        if r.codigo != 0 && r.saida.trim().is_empty() {
            return Err(ErroAdb::Comando {
                codigo: r.codigo,
                mensagem: limpar_texto(&r.erro, 300),
            });
        }
        let mut soquetes = ler_soquetes_unix(&r.saida);
        let mut vistos: Vec<(u32, Option<String>)> = Vec::new();
        for s in soquetes.iter_mut() {
            if s.pacote.is_some() {
                continue;
            }
            let Some(pid) = s.pid else {
                continue;
            };
            if let Some((_, pacote)) = vistos.iter().find(|(p, _)| *p == pid) {
                s.pacote = pacote.clone();
                continue;
            }
            if vistos.len() >= MAX_PIDS {
                continue;
            }
            let caminho = format!("/proc/{pid}/cmdline");
            let cmd = self.shell(serial, &["cat", &caminho])?;
            let pacote = if cmd.codigo == 0 {
                pacote_do_cmdline(&cmd.saida)
            } else {
                None
            };
            vistos.push((pid, pacote.clone()));
            s.pacote = pacote;
        }
        Ok(soquetes)
    }
}

/// Lê a porta devolvida pelo `forward`: só dígitos, de 1 a 65535.
fn ler_porta(texto: &str) -> Option<u16> {
    let t = texto.trim();
    if t.is_empty() || t.len() > 5 || !t.chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    t.parse::<u16>().ok().filter(|p| *p != 0)
}

/// Manda exatamente `tamanho` bytes do arquivo pela conexão.
fn enviar_arquivo(
    c: &mut Conexao,
    arquivo: &mut File,
    tamanho: u64,
    erro_arquivo: &dyn Fn(String) -> ErroAdb,
) -> Result<(), ErroAdb> {
    let mut buf = vec![0u8; 64 * 1024];
    let mut falta = tamanho;
    while falta > 0 {
        let pedaco = usize::try_from(falta.min(buf.len() as u64)).unwrap_or(buf.len());
        let n = match arquivo.read(&mut buf[..pedaco]) {
            Ok(0) => {
                return Err(erro_arquivo("o arquivo diminuiu durante o envio".into()));
            }
            Ok(n) => n,
            Err(e) if e.kind() == ErrorKind::Interrupted => continue,
            Err(e) => return Err(erro_arquivo(motivo_de_arquivo(&e))),
        };
        c.escrever(&buf[..n])?;
        falta -= n as u64;
    }
    Ok(())
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn comando_citado() {
        assert_eq!(
            montar_comando(&["am", "start", "-n", "com.x/com.x.Main"]).unwrap(),
            "'am' 'start' '-n' 'com.x/com.x.Main'"
        );
        assert_eq!(
            montar_comando(&["echo", "a'b; reboot"]).unwrap(),
            "'echo' 'a'\\''b; reboot'"
        );
        assert!(matches!(
            montar_comando(&[]),
            Err(ErroAdb::ArgumentoInvalido { .. })
        ));
        assert!(matches!(
            montar_comando(&["echo", "a\0b"]),
            Err(ErroAdb::ArgumentoInvalido { .. })
        ));
    }

    #[test]
    fn porta() {
        assert_eq!(ler_porta("45678"), Some(45678));
        assert_eq!(ler_porta(" 9222\n"), Some(9222));
        assert_eq!(ler_porta("0"), None);
        assert_eq!(ler_porta("65536"), None);
        assert_eq!(ler_porta("-1"), None);
        assert_eq!(ler_porta("123456"), None);
        assert_eq!(ler_porta(""), None);
    }

    #[test]
    fn sucesso_da_instalacao() {
        assert!(resposta_de_sucesso("Success\n"));
        assert!(resposta_de_sucesso(
            "Performing Streamed Install\nSuccess\n"
        ));
        assert!(!resposta_de_sucesso("Failure [INSTALL_FAILED_ABORTED]\n"));
        assert!(!resposta_de_sucesso("Success [INSTALL_FAILED_ABORTED]\n"));
        assert!(!resposta_de_sucesso(""));
    }

    #[test]
    fn erros_do_am() {
        assert_eq!(
            linha_de_erro(
                "Starting: Intent { cmp=com.x/.Main }\nError: Activity class {com.x/com.x.Main} does not exist.\n"
            ),
            Some("Error: Activity class {com.x/com.x.Main} does not exist.")
        );
        assert_eq!(
            linha_de_erro("Starting: Intent { act=android.intent.action.MAIN cmp=com.x/.Main }\n"),
            None
        );
    }

    #[test]
    fn componente_com_exception_no_nome_nao_e_erro() {
        assert_eq!(
            linha_de_erro("Starting: Intent { cmp=com.x/.UncaughtExceptionActivity }\n"),
            None
        );
        assert_eq!(
            linha_de_erro(
                "Warning: Activity not started, its current task has been brought to the front\nStarting: Intent { cmp=com.ExceptionApp/.CrashExceptionActivity }\n"
            ),
            None
        );
        // exceções de verdade continuam sendo erro
        assert_eq!(
            linha_de_erro(
                "Starting: Intent { cmp=com.x/.A }\nException occurred while executing 'start':\n"
            ),
            Some("Exception occurred while executing 'start':")
        );
        assert_eq!(
            linha_de_erro("android.util.AndroidRuntimeException: Calling startActivity\n"),
            Some("android.util.AndroidRuntimeException: Calling startActivity")
        );
        assert_eq!(
            linha_de_erro("java.lang.SecurityException: Permission Denial\n"),
            Some("java.lang.SecurityException: Permission Denial")
        );
    }

    #[test]
    fn validacoes_antes_de_conectar() {
        // Porta 1: ninguém escuta; se tentasse conectar, o erro seria outro.
        let adb = Adb::novo(1);
        assert!(matches!(
            adb.shell("a;b", &["id"]),
            Err(ErroAdb::SerialInvalido { .. })
        ));
        assert!(matches!(
            adb.abrir_app("emulator-5554", "com.x;reboot"),
            Err(ErroAdb::PacoteInvalido { .. })
        ));
        assert!(matches!(
            adb.encaminhar("emulator-5554", "tcp:22"),
            Err(ErroAdb::RemotoInvalido { .. })
        ));
        assert!(matches!(
            adb.desencaminhar("emulator-5554", 0),
            Err(ErroAdb::ArgumentoInvalido { .. })
        ));
        assert!(matches!(
            adb.instalar("emulator-5554", Path::new("/nao/existe/x.apk")),
            Err(ErroAdb::Arquivo { .. })
        ));
        assert!(matches!(
            adb.instalar("emulator-5554", Path::new("/")),
            Err(ErroAdb::Arquivo { .. })
        ));
    }

    #[test]
    fn adb_serializa() {
        let json = serde_json::to_value(Adb::default()).unwrap();
        assert_eq!(json["porta"], 5037);
        assert_eq!(json["config"]["prazo_conexao"]["secs"], 3);
    }
}
