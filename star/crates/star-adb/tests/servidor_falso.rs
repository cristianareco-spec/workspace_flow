//! Testes com um servidor de adb falso em 127.0.0.1:0, numa thread do próprio teste.

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use star_adb::{Adb, ConfigAdb, ErroAdb, TipoSoquete};

// ---------------------------------------------------------------- servidor

const LISTA: &str = "emulator-5554          device product:sdk_gphone64_x86_64 model:sdk_gphone64_x86_64 device:emu64xa transport_id:1\n\
R58M123456A            unauthorized usb:1-1 transport_id:2\n\
HT7A1B234567           device usb:1-1.4 product:beyond1lte model:Galaxy S10 device:beyond1 transport_id:7\n";

const PROC_NET_UNIX: &str = "Num       RefCount Protocol Flags    Type St Inode Path\n\
0000000000000000: 00000002 00000000 00010000 0001 01 26880 @webview_devtools_remote_12345\n\
0000000000000000: 00000003 00000000 00000000 0001 03 26999 @webview_devtools_remote_12345\n\
0000000000000000: 00000002 00000000 00010000 0001 01 26881 @webview_devtools_remote_777\n\
0000000000000000: 00000002 00000000 00010000 0001 01 31234 @chrome_devtools_remote\n\
0000000000000000: 00000002 00000000 00010000 0001 01 31236 @jdwp-control\n";

/// Monta um pacote do `shell,v2`: id + tamanho (u32 LE) + dados.
fn pacote(id: u8, dados: &[u8]) -> Vec<u8> {
    let mut v = vec![id];
    v.extend_from_slice(&(dados.len() as u32).to_le_bytes());
    v.extend_from_slice(dados);
    v
}

fn saida_shell(stdout: &str, stderr: &str, codigo: u8) -> Vec<u8> {
    let mut v = Vec::new();
    if !stdout.is_empty() {
        v.extend(pacote(1, stdout.as_bytes()));
    }
    if !stderr.is_empty() {
        v.extend(pacote(2, stderr.as_bytes()));
    }
    v.extend(pacote(3, &[codigo]));
    v
}

/// Resposta bruta de cada comando de shell (já com os pacotes do v2).
fn responder_shell(cmd: &str) -> Vec<u8> {
    match cmd {
        "'echo' 'oi'" => saida_shell("oi\n", "", 0),
        "'partido'" => {
            let mut v = pacote(1, b"lin");
            v.extend(pacote(2, b"aviso "));
            v.extend(pacote(1, b"ha 1\n"));
            v.extend(pacote(5, b"janela-ignorada"));
            v.extend(pacote(2, b"no stderr\n"));
            v.extend(pacote(1, &[0xff, b'\n']));
            v.extend(pacote(3, &[3]));
            v
        }
        "'echo' 'it'\\''s; reboot'" => saida_shell("it's; reboot\n", "", 0),
        "'sem' 'saida'" => pacote(1, b"cortado"),
        "'enorme'" => {
            let mut v = vec![1u8];
            v.extend_from_slice(&u32::MAX.to_le_bytes());
            v
        }
        "'saida' 'vazia'" => pacote(3, &[]),
        "'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.exemplo.app'" => {
            saida_shell(
                "priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false\ncom.exemplo.app/.MainActivity\n",
                "",
                0,
            )
        }
        "'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.sem.tela'" => {
            saida_shell("No activity found\n", "", 0)
        }
        "'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.hostil.app'" => {
            saida_shell("com.hostil.app/.Main;reboot\n", "", 0)
        }
        "'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.outro.app'" => {
            saida_shell("com.malicioso.app/.Main\n", "", 0)
        }
        "'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.quebrado.app'" => {
            saida_shell("com.quebrado.app/.Main\n", "", 0)
        }
        "'am' 'start' '-n' 'com.exemplo.app/com.exemplo.app.MainActivity'" => saida_shell(
            "Starting: Intent { act=android.intent.action.MAIN cat=[android.intent.category.LAUNCHER] cmp=com.exemplo.app/.MainActivity }\n",
            "",
            0,
        ),
        "'am' 'start' '-n' 'com.quebrado.app/com.quebrado.app.Main'" => saida_shell(
            "Starting: Intent { cmp=com.quebrado.app/.Main }\n",
            "Error type 3\nError: Activity class {com.quebrado.app/com.quebrado.app.Main} does not exist.\n",
            0,
        ),
        "'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.x'" => {
            saida_shell(
                "priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false\ncom.x/.UncaughtExceptionActivity\n",
                "",
                0,
            )
        }
        "'am' 'start' '-n' 'com.x/com.x.UncaughtExceptionActivity'" => saida_shell(
            "Starting: Intent { cmp=com.x/.UncaughtExceptionActivity }\n",
            "",
            0,
        ),
        "'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.duas.telas'"
        | "'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.seletor.so'" => {
            saida_shell(
                "priority=0 preferredOrder=0 match=0x0 specificIndex=-1 isDefault=false\nandroid/com.android.internal.app.ResolverActivity\n",
                "",
                0,
            )
        }
        "'cmd' 'package' 'query-activities' '--brief' '-a' 'android.intent.action.MAIN' '-c' 'android.intent.category.LAUNCHER' 'com.duas.telas'" => {
            saida_shell(
                "priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false\ncom.duas.telas/.Principal\npriority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false\ncom.duas.telas/.Depuracao\n",
                "",
                0,
            )
        }
        "'cmd' 'package' 'query-activities' '--brief' '-a' 'android.intent.action.MAIN' '-c' 'android.intent.category.LAUNCHER' 'com.seletor.so'" => {
            saida_shell("No activities found\n", "", 0)
        }
        "'am' 'start' '-n' 'com.duas.telas/com.duas.telas.Principal'" => saida_shell(
            "Starting: Intent { cmp=com.duas.telas/.Principal }\n",
            "",
            0,
        ),
        "'am' 'force-stop' 'com.exemplo.app'" => saida_shell("", "", 0),
        "'pm' 'uninstall' 'com.exemplo.app'" => saida_shell("Success\n", "", 0),
        "'pm' 'uninstall' 'com.nao.instalado'" => {
            saida_shell("Failure [DELETE_FAILED_INTERNAL_ERROR]\n", "", 1)
        }
        "'pm' 'path' 'com.exemplo.app'" => saida_shell(
            "package:/data/app/~~AbC==/com.exemplo.app-DeF==/base.apk\npackage:/data/app/~~AbC==/com.exemplo.app-DeF==/split_config.xxhdpi.apk\n",
            "",
            0,
        ),
        "'pm' 'path' 'com.nao.instalado'" => saida_shell("", "", 1),
        "'cat' '/proc/net/unix'" => saida_shell(PROC_NET_UNIX, "", 0),
        "'cat' '/proc/12345/cmdline'" => saida_shell("com.exemplo.app:sandboxed\0", "", 0),
        "'cat' '/proc/777/cmdline'" => {
            saida_shell("", "cat: /proc/777/cmdline: No such file or directory\n", 1)
        }
        _ => saida_shell(
            "",
            "/system/bin/sh: comando: inaccessible or not found\n",
            127,
        ),
    }
}

struct Falso {
    porta: u16,
    pedidos: Arc<Mutex<Vec<String>>>,
}

impl Falso {
    fn adb(&self) -> Adb {
        Adb::com_config(self.porta, config_rapida())
    }

    fn pedidos(&self) -> Vec<String> {
        self.pedidos.lock().unwrap().clone()
    }
}

fn config_rapida() -> ConfigAdb {
    ConfigAdb {
        prazo_conexao: Duration::from_secs(2),
        prazo_leitura: Duration::from_secs(5),
        prazo_escrita: Duration::from_secs(5),
        prazo_total: Duration::from_secs(10),
        prazo_instalacao: Duration::from_secs(10),
        ..ConfigAdb::default()
    }
}

fn ler_pedido(s: &mut TcpStream) -> Option<String> {
    let mut cab = [0u8; 4];
    s.read_exact(&mut cab).ok()?;
    let tamanho = usize::from_str_radix(std::str::from_utf8(&cab).ok()?, 16).ok()?;
    let mut buf = vec![0u8; tamanho];
    s.read_exact(&mut buf).ok()?;
    String::from_utf8(buf).ok()
}

fn texto_com_tamanho(texto: &str) -> Vec<u8> {
    format!("{:04x}{texto}", texto.len()).into_bytes()
}

fn falha(texto: &str) -> Vec<u8> {
    let mut v = b"FAIL".to_vec();
    v.extend(texto_com_tamanho(texto));
    v
}

fn atender(mut s: TcpStream, pedidos: Arc<Mutex<Vec<String>>>) {
    let _ = s.set_read_timeout(Some(Duration::from_secs(10)));
    let registrar = |p: &str| pedidos.lock().unwrap().push(p.to_string());
    let Some(pedido) = ler_pedido(&mut s) else {
        return;
    };
    registrar(&pedido);
    let resposta: Vec<u8> = if pedido == "host:version" {
        let mut v = b"OKAY".to_vec();
        v.extend(texto_com_tamanho("0029"));
        v
    } else if pedido == "host:devices-l" {
        let mut v = b"OKAY".to_vec();
        v.extend(texto_com_tamanho(LISTA));
        v
    } else if let Some(serial) = pedido.strip_prefix("host:transport:") {
        match serial {
            "ausente" => falha("device 'ausente' not found"),
            "R58M123456A" => falha(
                "device unauthorized.\nThis adb server's $ADB_VENDOR_KEYS is not set\nTry 'adb kill-server' if that seems wrong.\nOtherwise check for a confirmation dialog on your device.",
            ),
            "emulator-5556" => falha("device offline"),
            _ => {
                if s.write_all(b"OKAY").is_err() {
                    return;
                }
                let Some(servico) = ler_pedido(&mut s) else {
                    return;
                };
                registrar(&servico);
                if let Some(cmd) = servico.strip_prefix("shell,v2,raw:") {
                    let _ = s.write_all(b"OKAY");
                    // O cliente fecha a entrada: pacote id 4 de tamanho zero.
                    let mut fecha = [0u8; 5];
                    if s.read_exact(&mut fecha).is_ok() {
                        registrar(&format!("stdin:{fecha:?}"));
                    }
                    responder_shell(cmd)
                } else if let Some(n) = servico.strip_prefix("exec:cmd package install -S ") {
                    let Ok(n) = n.parse::<usize>() else {
                        let _ = s.write_all(&falha("tamanho ruim"));
                        return;
                    };
                    let _ = s.write_all(b"OKAY");
                    let mut apk = vec![0u8; n];
                    if s.read_exact(&mut apk).is_err() {
                        return;
                    }
                    let soma: u64 = apk.iter().map(|b| u64::from(*b)).sum();
                    registrar(&format!("recebidos:{n}:{soma}"));
                    if apk.starts_with(b"PK\x03\x04") {
                        b"Success\n".to_vec()
                    } else {
                        b"Failure [INSTALL_PARSE_FAILED_NOT_APK: Failed to parse /data/app/vmdl123.tmp/base.apk]\n".to_vec()
                    }
                } else {
                    falha("unknown service")
                }
            }
        }
    } else if let Some(resto) = pedido.strip_prefix("host-serial:") {
        if let Some((serial, alvo)) = resto.split_once(":forward:") {
            if serial == "ausente" {
                falha("device 'ausente' not found")
            } else if alvo == "tcp:0;localabstract:ocupado" {
                let mut v = b"OKAY".to_vec();
                v.extend(falha("cannot bind listener: Address already in use"));
                v
            } else if alvo == "tcp:0;localabstract:porta_ruim" {
                let mut v = b"OKAYOKAY".to_vec();
                v.extend(texto_com_tamanho("99999"));
                v
            } else if alvo.starts_with("tcp:0;localabstract:") {
                let mut v = b"OKAYOKAY".to_vec();
                v.extend(texto_com_tamanho("45678"));
                v
            } else {
                falha("bad forward")
            }
        } else if let Some((_serial, alvo)) = resto.split_once(":killforward:") {
            if alvo == "tcp:45678" {
                b"OKAYOKAY".to_vec()
            } else {
                let mut v = b"OKAY".to_vec();
                v.extend(falha(&format!("listener '{alvo}' not found")));
                v
            }
        } else {
            falha("unknown host service")
        }
    } else {
        falha("unknown host service")
    };
    let _ = s.write_all(&resposta);
    let _ = s.flush();
}

fn iniciar() -> Falso {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    let pedidos = Arc::new(Mutex::new(Vec::new()));
    let p = Arc::clone(&pedidos);
    thread::spawn(move || {
        for s in ouvinte.incoming().flatten() {
            let p = Arc::clone(&p);
            thread::spawn(move || atender(s, p));
        }
    });
    Falso { porta, pedidos }
}

/// Servidor cru: cada conexão é tratada por `f`.
fn iniciar_cru<F>(f: F) -> u16
where
    F: Fn(TcpStream) + Send + Sync + 'static,
{
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    let f = Arc::new(f);
    thread::spawn(move || {
        for s in ouvinte.incoming().flatten() {
            let f = Arc::clone(&f);
            thread::spawn(move || f(s));
        }
    });
    porta
}

fn arquivo_temporario(nome: &str, dados: &[u8]) -> PathBuf {
    let caminho = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(nome);
    std::fs::write(&caminho, dados).unwrap();
    caminho
}

// ---------------------------------------------------------------- testes: host

#[test]
fn versao_do_servidor() {
    let f = iniciar();
    assert_eq!(f.adb().versao_servidor().unwrap(), 41);
    assert_eq!(f.pedidos(), ["host:version"]);
}

#[test]
fn lista_de_aparelhos() {
    let f = iniciar();
    let lista = f.adb().aparelhos().unwrap();
    assert_eq!(lista.len(), 3);
    assert_eq!(lista[0].serial, "emulator-5554");
    assert!(lista[0].pronto());
    assert_eq!(lista[1].estado, "unauthorized");
    assert_eq!(lista[1].usb.as_deref(), Some("1-1"));
    assert_eq!(lista[2].modelo.as_deref(), Some("Galaxy S10"));
    assert_eq!(lista[2].transporte, Some(7));
}

#[test]
fn falha_do_host_vira_recusa() {
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
        let _ = s.write_all(&falha("unknown host service"));
    });
    let erro = Adb::com_config(porta, config_rapida())
        .versao_servidor()
        .unwrap_err();
    assert_eq!(
        erro,
        ErroAdb::Recusado {
            motivo: "unknown host service".into()
        }
    );
    assert!(erro.to_string().starts_with("o adb recusou o pedido"));
}

#[test]
fn sem_servidor() {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    drop(ouvinte);
    let erro = Adb::com_config(porta, config_rapida())
        .aparelhos()
        .unwrap_err();
    assert!(
        matches!(erro, ErroAdb::SemServidor { porta: p, .. } if p == porta),
        "{erro:?}"
    );
    assert!(erro.to_string().contains("Ele está rodando?"));
}

// ---------------------------------------------------------------- testes: shell

#[test]
fn shell_simples() {
    let f = iniciar();
    let r = f.adb().shell("emulator-5554", &["echo", "oi"]).unwrap();
    assert_eq!(r.saida, "oi\n");
    assert_eq!(r.erro, "");
    assert_eq!(r.codigo, 0);
    assert_eq!(
        f.pedidos(),
        [
            "host:transport:emulator-5554",
            "shell,v2,raw:'echo' 'oi'",
            "stdin:[4, 0, 0, 0, 0]"
        ]
    );
}

#[test]
fn shell_pacotes_partidos_e_desconhecidos() {
    let f = iniciar();
    let r = f.adb().shell("emulator-5554", &["partido"]).unwrap();
    assert_eq!(r.saida, "linha 1\n\u{fffd}\n");
    assert_eq!(r.erro, "aviso no stderr\n");
    assert_eq!(r.codigo, 3);
    let json = serde_json::to_value(&r).unwrap();
    assert_eq!(json["codigo"], 3);
}

#[test]
fn shell_cita_argumentos_hostis() {
    let f = iniciar();
    let r = f
        .adb()
        .shell("emulator-5554", &["echo", "it's; reboot"])
        .unwrap();
    assert_eq!(r.saida, "it's; reboot\n");
    assert!(
        f.pedidos()
            .contains(&"shell,v2,raw:'echo' 'it'\\''s; reboot'".to_string())
    );
}

#[test]
fn shell_comando_desconhecido_devolve_codigo() {
    let f = iniciar();
    let r = f.adb().shell("emulator-5554", &["comando"]).unwrap();
    assert_eq!(r.codigo, 127);
    assert!(r.erro.contains("not found"));
}

#[test]
fn shell_sem_codigo_de_saida_e_erro() {
    let f = iniciar();
    let erro = f
        .adb()
        .shell("emulator-5554", &["sem", "saida"])
        .unwrap_err();
    assert!(matches!(erro, ErroAdb::Protocolo { .. }), "{erro:?}");
    let erro = f
        .adb()
        .shell("emulator-5554", &["saida", "vazia"])
        .unwrap_err();
    assert!(matches!(erro, ErroAdb::Protocolo { .. }), "{erro:?}");
}

#[test]
fn shell_pacote_enorme_recusado_sem_alocar() {
    let f = iniciar();
    let erro = f.adb().shell("emulator-5554", &["enorme"]).unwrap_err();
    assert_eq!(
        erro,
        ErroAdb::RespostaGrande {
            limite: 16 * 1024 * 1024
        }
    );
}

#[test]
fn shell_limite_de_saida_configuravel() {
    let f = iniciar();
    let adb = Adb::com_config(
        f.porta,
        ConfigAdb {
            limite_saida: 4,
            ..config_rapida()
        },
    );
    let erro = adb
        .shell("emulator-5554", &["cat", "/proc/net/unix"])
        .unwrap_err();
    assert_eq!(erro, ErroAdb::RespostaGrande { limite: 4 });
}

#[test]
fn shell_aparelho_ausente_nao_autorizado_offline() {
    let f = iniciar();
    let adb = f.adb();
    assert_eq!(
        adb.shell("ausente", &["id"]).unwrap_err(),
        ErroAdb::AparelhoNaoEncontrado {
            serial: "ausente".into()
        }
    );
    let erro = adb.shell("R58M123456A", &["id"]).unwrap_err();
    assert_eq!(
        erro,
        ErroAdb::AparelhoNaoAutorizado {
            serial: "R58M123456A".into()
        }
    );
    assert!(erro.to_string().contains("Aceite o aviso"));
    assert_eq!(
        adb.shell("emulator-5556", &["id"]).unwrap_err(),
        ErroAdb::AparelhoOffline {
            serial: "emulator-5556".into()
        }
    );
}

#[test]
fn shell_servico_recusado() {
    // Aparelho antigo, sem shell v2: o adbd responde FAIL ao serviço.
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
        let _ = s.write_all(b"OKAY");
        let _ = ler_pedido(&mut s);
        let _ = s.write_all(&falha("closed"));
    });
    let erro = Adb::com_config(porta, config_rapida())
        .shell("emulator-5554", &["id"])
        .unwrap_err();
    assert_eq!(
        erro,
        ErroAdb::Recusado {
            motivo: "closed".into()
        }
    );
}

// ---------------------------------------------------------------- testes: instalar

#[test]
fn instalar_com_sucesso() {
    let f = iniciar();
    let mut dados = b"PK\x03\x04".to_vec();
    dados.extend((0..300_000u32).map(|i| (i % 251) as u8));
    let soma: u64 = dados.iter().map(|b| u64::from(*b)).sum();
    let caminho = arquivo_temporario("star-adb-instalar-ok.apk", &dados);
    f.adb().instalar("emulator-5554", &caminho).unwrap();
    let pedidos = f.pedidos();
    assert_eq!(
        pedidos,
        [
            "host:transport:emulator-5554".to_string(),
            format!("exec:cmd package install -S {}", dados.len()),
            format!("recebidos:{}:{soma}", dados.len()),
        ]
    );
    let _ = std::fs::remove_file(caminho);
}

#[test]
fn instalar_falha_traduzida() {
    let f = iniciar();
    let caminho = arquivo_temporario("star-adb-instalar-ruim.apk", b"isto nao e um apk");
    let erro = f.adb().instalar("emulator-5554", &caminho).unwrap_err();
    assert_eq!(
        erro,
        ErroAdb::Instalacao {
            codigo: Some("INSTALL_PARSE_FAILED_NOT_APK".into()),
            mensagem: "o arquivo não é um APK.".into(),
        }
    );
    assert_eq!(erro.to_string(), "o arquivo não é um APK.");
    let _ = std::fs::remove_file(caminho);
}

#[test]
fn instalar_arquivo_vazio_ou_grande_nem_conecta() {
    let f = iniciar();
    let vazio = arquivo_temporario("star-adb-instalar-vazio.apk", b"");
    assert!(matches!(
        f.adb().instalar("emulator-5554", &vazio),
        Err(ErroAdb::Arquivo { .. })
    ));
    let grande = arquivo_temporario("star-adb-instalar-grande.apk", b"PK\x03\x04xxxx");
    let adb = Adb::com_config(
        f.porta,
        ConfigAdb {
            limite_apk: 4,
            ..config_rapida()
        },
    );
    let erro = adb.instalar("emulator-5554", &grande).unwrap_err();
    assert!(matches!(erro, ErroAdb::Arquivo { .. }), "{erro:?}");
    assert!(f.pedidos().is_empty());
    let _ = std::fs::remove_file(vazio);
    let _ = std::fs::remove_file(grande);
}

#[test]
fn instalar_aparelho_ausente() {
    let f = iniciar();
    let caminho = arquivo_temporario("star-adb-instalar-ausente.apk", b"PK\x03\x04");
    assert!(matches!(
        f.adb().instalar("ausente", &caminho),
        Err(ErroAdb::AparelhoNaoEncontrado { .. })
    ));
    let _ = std::fs::remove_file(caminho);
}

// ---------------------------------------------------------------- testes: apps

#[test]
fn abrir_app_resolve_e_inicia() {
    let f = iniciar();
    let componente = f
        .adb()
        .abrir_app("emulator-5554", "com.exemplo.app")
        .unwrap();
    assert_eq!(componente, "com.exemplo.app/com.exemplo.app.MainActivity");
    let pedidos = f.pedidos();
    assert!(pedidos.contains(
        &"shell,v2,raw:'cmd' 'package' 'resolve-activity' '--brief' '-c' 'android.intent.category.LAUNCHER' 'com.exemplo.app'".to_string()
    ));
    assert!(
        pedidos.contains(
            &"shell,v2,raw:'am' 'start' '-n' 'com.exemplo.app/com.exemplo.app.MainActivity'"
                .to_string()
        )
    );
}

#[test]
fn abrir_app_sem_tela_inicial() {
    let f = iniciar();
    assert_eq!(
        f.adb()
            .abrir_app("emulator-5554", "com.sem.tela")
            .unwrap_err(),
        ErroAdb::SemAtividade {
            pacote: "com.sem.tela".into()
        }
    );
}

#[test]
fn abrir_app_recusa_atividade_hostil_sem_rodar_am() {
    let f = iniciar();
    let erro = f
        .adb()
        .abrir_app("emulator-5554", "com.hostil.app")
        .unwrap_err();
    assert!(
        matches!(erro, ErroAdb::AtividadeInvalida { .. }),
        "{erro:?}"
    );
    let erro = f
        .adb()
        .abrir_app("emulator-5554", "com.outro.app")
        .unwrap_err();
    assert!(
        matches!(erro, ErroAdb::AtividadeInvalida { .. }),
        "{erro:?}"
    );
    assert!(!f.pedidos().iter().any(|p| p.contains("'am'")));
}

#[test]
fn abrir_app_erro_do_am() {
    let f = iniciar();
    let erro = f
        .adb()
        .abrir_app("emulator-5554", "com.quebrado.app")
        .unwrap_err();
    match erro {
        ErroAdb::Comando { codigo, mensagem } => {
            assert_eq!(codigo, 0);
            assert!(mensagem.starts_with("Error"), "{mensagem}");
        }
        outro => panic!("{outro:?}"),
    }
}

#[test]
fn abrir_app_com_exception_no_nome_da_atividade() {
    let f = iniciar();
    assert_eq!(
        f.adb().abrir_app("emulator-5554", "com.x"),
        Ok("com.x/com.x.UncaughtExceptionActivity".to_string())
    );
}

#[test]
fn abrir_app_com_varias_telas_iniciais_usa_a_lista() {
    let f = iniciar();
    assert_eq!(
        f.adb().abrir_app("emulator-5554", "com.duas.telas"),
        Ok("com.duas.telas/com.duas.telas.Principal".to_string())
    );
    assert!(f.pedidos().iter().any(|p| p.contains("'query-activities'")));
    // seletor e lista sem tela do pacote: erro que explica, sem rodar o am
    let f = iniciar();
    assert_eq!(
        f.adb().abrir_app("emulator-5554", "com.seletor.so"),
        Err(ErroAdb::VariasTelasIniciais {
            pacote: "com.seletor.so".into()
        })
    );
    assert!(!f.pedidos().iter().any(|p| p.contains("'am'")));
}

#[test]
fn serial_mdns_com_espaco_chega_ao_aparelho() {
    let f = iniciar();
    let serial = "adb-26101FDH2001JB-Pm1zZK (2)._adb-tls-connect._tcp";
    let r = f.adb().shell(serial, &["echo", "oi"]).unwrap();
    assert_eq!(r.saida, "oi\n");
    assert!(f.pedidos().contains(&format!("host:transport:{serial}")));
}

#[test]
fn abrir_app_pacote_invalido_nem_conecta() {
    let f = iniciar();
    assert!(matches!(
        f.adb().abrir_app("emulator-5554", "com.x'; reboot; '"),
        Err(ErroAdb::PacoteInvalido { .. })
    ));
    assert!(f.pedidos().is_empty());
}

#[test]
fn parar_desinstalar_e_caminhos() {
    let f = iniciar();
    let adb = f.adb();
    adb.parar_app("emulator-5554", "com.exemplo.app").unwrap();
    adb.desinstalar("emulator-5554", "com.exemplo.app").unwrap();
    let erro = adb
        .desinstalar("emulator-5554", "com.nao.instalado")
        .unwrap_err();
    match &erro {
        ErroAdb::Desinstalacao { codigo, mensagem } => {
            assert_eq!(codigo.as_deref(), Some("DELETE_FAILED_INTERNAL_ERROR"));
            assert!(mensagem.contains("desinstalar"));
        }
        outro => panic!("{outro:?}"),
    }
    assert_eq!(
        adb.caminhos_do_pacote("emulator-5554", "com.exemplo.app")
            .unwrap(),
        [
            "/data/app/~~AbC==/com.exemplo.app-DeF==/base.apk",
            "/data/app/~~AbC==/com.exemplo.app-DeF==/split_config.xxhdpi.apk"
        ]
    );
    assert!(
        adb.caminhos_do_pacote("emulator-5554", "com.nao.instalado")
            .unwrap()
            .is_empty()
    );
}

// ---------------------------------------------------------------- testes: forward

#[test]
fn encaminhar_devolve_porta() {
    let f = iniciar();
    let porta = f
        .adb()
        .encaminhar(
            "emulator-5554",
            "localabstract:webview_devtools_remote_12345",
        )
        .unwrap();
    assert_eq!(porta, 45678);
    assert_eq!(
        f.pedidos(),
        ["host-serial:emulator-5554:forward:tcp:0;localabstract:webview_devtools_remote_12345"]
    );
}

#[test]
fn encaminhar_falhas() {
    let f = iniciar();
    let adb = f.adb();
    assert_eq!(
        adb.encaminhar("emulator-5554", "localabstract:ocupado")
            .unwrap_err(),
        ErroAdb::Recusado {
            motivo: "cannot bind listener: Address already in use".into()
        }
    );
    assert!(matches!(
        adb.encaminhar("ausente", "localabstract:x"),
        Err(ErroAdb::AparelhoNaoEncontrado { .. })
    ));
    assert!(matches!(
        adb.encaminhar("emulator-5554", "localabstract:porta_ruim"),
        Err(ErroAdb::Protocolo { .. })
    ));
    assert!(matches!(
        adb.encaminhar("emulator-5554", "localabstract:x;y"),
        Err(ErroAdb::RemotoInvalido { .. })
    ));
    assert!(matches!(
        adb.encaminhar("emulator-5554", "tcp:5037"),
        Err(ErroAdb::RemotoInvalido { .. })
    ));
}

#[test]
fn encaminhar_com_um_okay_so() {
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
        let mut v = b"OKAY".to_vec();
        v.extend(texto_com_tamanho("40001"));
        let _ = s.write_all(&v);
    });
    let p = Adb::com_config(porta, config_rapida())
        .encaminhar("emulator-5554", "localabstract:chrome_devtools_remote")
        .unwrap();
    assert_eq!(p, 40001);
}

#[test]
fn desencaminhar() {
    let f = iniciar();
    let adb = f.adb();
    adb.desencaminhar("emulator-5554", 45678).unwrap();
    assert_eq!(
        adb.desencaminhar("emulator-5554", 1234).unwrap_err(),
        ErroAdb::Recusado {
            motivo: "listener 'tcp:1234' not found".into()
        }
    );
    assert_eq!(
        f.pedidos(),
        [
            "host-serial:emulator-5554:killforward:tcp:45678",
            "host-serial:emulator-5554:killforward:tcp:1234"
        ]
    );
}

#[test]
fn desencaminhar_com_um_okay_so() {
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
        let _ = s.write_all(b"OKAY");
    });
    Adb::com_config(porta, config_rapida())
        .desencaminhar("emulator-5554", 45678)
        .unwrap();
}

// ---------------------------------------------------------------- testes: webviews

#[test]
fn webviews_com_pacotes() {
    let f = iniciar();
    let lista = f.adb().webviews("emulator-5554").unwrap();
    assert_eq!(lista.len(), 3, "{lista:?}");
    assert_eq!(lista[0].nome, "webview_devtools_remote_12345");
    assert_eq!(lista[0].tipo, TipoSoquete::Webview);
    assert_eq!(lista[0].pid, Some(12345));
    assert_eq!(lista[0].pacote.as_deref(), Some("com.exemplo.app"));
    assert_eq!(lista[1].pid, Some(777));
    assert_eq!(lista[1].pacote, None);
    assert_eq!(lista[2].tipo, TipoSoquete::Chrome);
    assert_eq!(lista[2].remoto, "localabstract:chrome_devtools_remote");
    let json = serde_json::to_value(&lista).unwrap();
    assert_eq!(json[0]["pacote"], "com.exemplo.app");
}

// ---------------------------------------------------------------- testes: hostis

#[test]
fn status_estranho_e_erro_de_protocolo() {
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
        let _ = s.write_all(b"WHAT\x1b[2J");
    });
    let erro = Adb::com_config(porta, config_rapida())
        .versao_servidor()
        .unwrap_err();
    assert!(matches!(erro, ErroAdb::Protocolo { .. }), "{erro:?}");
    assert!(!erro.to_string().contains('\u{1b}'));
}

#[test]
fn tamanho_nao_hexa_e_erro_de_protocolo() {
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
        let _ = s.write_all(b"OKAYzz12");
    });
    let erro = Adb::com_config(porta, config_rapida())
        .aparelhos()
        .unwrap_err();
    assert!(matches!(erro, ErroAdb::Protocolo { .. }), "{erro:?}");
}

#[test]
fn fecha_sem_responder() {
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
    });
    let erro = Adb::com_config(porta, config_rapida())
        .aparelhos()
        .unwrap_err();
    assert!(matches!(erro, ErroAdb::Protocolo { .. }), "{erro:?}");
}

#[test]
fn servidor_mudo_passa_do_prazo() {
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
        thread::sleep(Duration::from_secs(3));
    });
    let adb = Adb::com_config(
        porta,
        ConfigAdb {
            prazo_leitura: Duration::from_millis(200),
            ..config_rapida()
        },
    );
    let inicio = Instant::now();
    assert_eq!(adb.versao_servidor().unwrap_err(), ErroAdb::Prazo);
    assert!(inicio.elapsed() < Duration::from_secs(2));
}

#[test]
fn servidor_gota_a_gota_passa_do_prazo_total() {
    // Manda um byte de cada vez, sempre antes do prazo de leitura: só o prazo
    // total segura.
    let porta = iniciar_cru(|mut s| {
        let _ = ler_pedido(&mut s);
        let _ = s.write_all(b"OKAYffff");
        for _ in 0..100 {
            if s.write_all(b"x").is_err() {
                return;
            }
            thread::sleep(Duration::from_millis(50));
        }
    });
    let adb = Adb::com_config(
        porta,
        ConfigAdb {
            prazo_leitura: Duration::from_secs(1),
            prazo_total: Duration::from_millis(400),
            ..config_rapida()
        },
    );
    let inicio = Instant::now();
    assert_eq!(adb.aparelhos().unwrap_err(), ErroAdb::Prazo);
    assert!(inicio.elapsed() < Duration::from_secs(2));
}

#[test]
fn varias_threads_ao_mesmo_tempo() {
    let f = iniciar();
    let adb = f.adb();
    let alcas: Vec<_> = (0..8)
        .map(|_| {
            let adb = adb.clone();
            thread::spawn(move || adb.shell("emulator-5554", &["echo", "oi"]).unwrap())
        })
        .collect();
    for a in alcas {
        assert_eq!(a.join().unwrap().saida, "oi\n");
    }
}
