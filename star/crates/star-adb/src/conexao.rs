//! Uma conexão TCP com o servidor do adb, com prazos em toda leitura e escrita
//! e um prazo total para a operação inteira (contra quem pinga um byte por vez).

use std::io::{ErrorKind, Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpStream};
use std::time::{Duration, Instant};

use crate::ConfigAdb;
use crate::erro::{ErroAdb, limpar_texto};

/// Tamanho máximo de um pedido (`4 dígitos hexa + texto`). Aparelhos antigos
/// aceitam no máximo 4096 bytes no pedido de serviço.
pub(crate) const MAX_PEDIDO: usize = 4000;

pub(crate) struct Conexao {
    fluxo: TcpStream,
    fim: Instant,
    prazo_leitura: Duration,
    prazo_escrita: Duration,
    /// Serial em uso, para dar contexto às falhas do adb.
    serial: Option<String>,
}

fn erro_de_io(e: &std::io::Error) -> ErroAdb {
    match e.kind() {
        ErrorKind::WouldBlock | ErrorKind::TimedOut => ErroAdb::Prazo,
        ErrorKind::ConnectionReset | ErrorKind::ConnectionAborted => ErroAdb::Rede {
            motivo: "o outro lado fechou a conexão".into(),
        },
        ErrorKind::BrokenPipe => ErroAdb::Rede {
            motivo: "o outro lado parou de receber".into(),
        },
        ErrorKind::UnexpectedEof => ErroAdb::Rede {
            motivo: "a conexão terminou antes da hora".into(),
        },
        _ => ErroAdb::Rede {
            motivo: limpar_texto(&e.to_string(), 200),
        },
    }
}

impl Conexao {
    /// Abre a conexão com `127.0.0.1:<porta>`. `prazo_total` vale para tudo o que
    /// for feito com esta conexão.
    pub(crate) fn abrir(
        porta: u16,
        config: &ConfigAdb,
        prazo_total: Duration,
    ) -> Result<Self, ErroAdb> {
        let inicio = Instant::now();
        let endereco = SocketAddr::from((Ipv4Addr::LOCALHOST, porta));
        let prazo_conexao = config
            .prazo_conexao
            .min(prazo_total)
            .max(Duration::from_millis(1));
        let fluxo = TcpStream::connect_timeout(&endereco, prazo_conexao).map_err(|e| {
            let motivo = match e.kind() {
                ErrorKind::ConnectionRefused => "conexão recusada".to_string(),
                ErrorKind::WouldBlock | ErrorKind::TimedOut => "passou do prazo".to_string(),
                _ => limpar_texto(&e.to_string(), 200),
            };
            ErroAdb::SemServidor { porta, motivo }
        })?;
        // Pedidos pequenos: manda já, sem esperar juntar.
        let _ = fluxo.set_nodelay(true);
        Ok(Conexao {
            fluxo,
            fim: inicio + prazo_total,
            prazo_leitura: config.prazo_leitura.max(Duration::from_millis(1)),
            prazo_escrita: config.prazo_escrita.max(Duration::from_millis(1)),
            serial: None,
        })
    }

    pub(crate) fn com_serial(&mut self, serial: &str) {
        self.serial = Some(serial.to_string());
    }

    /// Troca o prazo de cada leitura (a resposta da instalação pode demorar).
    pub(crate) fn definir_prazo_leitura(&mut self, prazo: Duration) {
        self.prazo_leitura = prazo.max(Duration::from_millis(1));
    }

    /// Lê `tamanho` bytes e põe no fim de `destino`, em pedaços (sem reservar
    /// tudo de uma vez só porque o outro lado prometeu).
    pub(crate) fn ler_anexando(
        &mut self,
        destino: &mut Vec<u8>,
        tamanho: usize,
    ) -> Result<(), ErroAdb> {
        let mut buf = [0u8; 16 * 1024];
        let mut falta = tamanho;
        while falta > 0 {
            let pedaco = falta.min(buf.len());
            self.ler_exato(&mut buf[..pedaco])?;
            destino.extend_from_slice(&buf[..pedaco]);
            falta -= pedaco;
        }
        Ok(())
    }

    /// Lê e joga fora `tamanho` bytes.
    pub(crate) fn descartar(&mut self, tamanho: usize) -> Result<(), ErroAdb> {
        let mut buf = [0u8; 16 * 1024];
        let mut falta = tamanho;
        while falta > 0 {
            let pedaco = falta.min(buf.len());
            self.ler_exato(&mut buf[..pedaco])?;
            falta -= pedaco;
        }
        Ok(())
    }

    fn restante(&self) -> Result<Duration, ErroAdb> {
        let agora = Instant::now();
        if agora >= self.fim {
            return Err(ErroAdb::Prazo);
        }
        Ok(self.fim - agora)
    }

    fn preparar_leitura(&self) -> Result<(), ErroAdb> {
        let prazo = self
            .prazo_leitura
            .min(self.restante()?)
            .max(Duration::from_millis(1));
        self.fluxo
            .set_read_timeout(Some(prazo))
            .map_err(|e| erro_de_io(&e))
    }

    fn preparar_escrita(&self) -> Result<(), ErroAdb> {
        let prazo = self
            .prazo_escrita
            .min(self.restante()?)
            .max(Duration::from_millis(1));
        self.fluxo
            .set_write_timeout(Some(prazo))
            .map_err(|e| erro_de_io(&e))
    }

    /// Lê o que houver (até `buf.len()`); `Ok(0)` é fim da conexão.
    pub(crate) fn ler_algum(&mut self, buf: &mut [u8]) -> Result<usize, ErroAdb> {
        loop {
            self.preparar_leitura()?;
            match self.fluxo.read(buf) {
                Ok(n) => return Ok(n),
                Err(e) if e.kind() == ErrorKind::Interrupted => continue,
                Err(e) => return Err(erro_de_io(&e)),
            }
        }
    }

    /// Lê exatamente `buf.len()` bytes. Devolve `Ok(false)` se a conexão acabou
    /// antes do primeiro byte, e erro se acabou no meio.
    pub(crate) fn ler_exato_ou_fim(&mut self, buf: &mut [u8]) -> Result<bool, ErroAdb> {
        let mut lidos = 0usize;
        while lidos < buf.len() {
            let n = self.ler_algum(&mut buf[lidos..])?;
            if n == 0 {
                if lidos == 0 {
                    return Ok(false);
                }
                return Err(ErroAdb::Protocolo {
                    motivo: "a conexão acabou no meio de uma resposta".into(),
                });
            }
            lidos += n;
        }
        Ok(true)
    }

    pub(crate) fn ler_exato(&mut self, buf: &mut [u8]) -> Result<(), ErroAdb> {
        if self.ler_exato_ou_fim(buf)? {
            Ok(())
        } else {
            Err(ErroAdb::Protocolo {
                motivo: "o adb fechou a conexão sem responder".into(),
            })
        }
    }

    /// Lê até o fim da conexão, recusando passar de `limite` bytes.
    pub(crate) fn ler_tudo(&mut self, limite: usize) -> Result<Vec<u8>, ErroAdb> {
        let mut dados = Vec::new();
        let mut buf = [0u8; 16 * 1024];
        loop {
            let n = self.ler_algum(&mut buf)?;
            if n == 0 {
                return Ok(dados);
            }
            if dados.len() + n > limite {
                return Err(ErroAdb::RespostaGrande {
                    limite: limite as u64,
                });
            }
            dados.extend_from_slice(&buf[..n]);
        }
    }

    pub(crate) fn escrever(&mut self, dados: &[u8]) -> Result<(), ErroAdb> {
        let mut enviados = 0usize;
        while enviados < dados.len() {
            self.preparar_escrita()?;
            match self.fluxo.write(&dados[enviados..]) {
                Ok(0) => {
                    return Err(ErroAdb::Rede {
                        motivo: "o outro lado parou de receber".into(),
                    });
                }
                Ok(n) => enviados += n,
                Err(e) if e.kind() == ErrorKind::Interrupted => continue,
                Err(e) => return Err(erro_de_io(&e)),
            }
        }
        Ok(())
    }

    /// Manda um pedido no formato do adb: 4 dígitos hexa de tamanho + texto.
    pub(crate) fn enviar_pedido(&mut self, texto: &str) -> Result<(), ErroAdb> {
        if texto.len() > MAX_PEDIDO {
            return Err(ErroAdb::ArgumentoInvalido {
                motivo: format!("pedido grande demais ({} bytes)", texto.len()),
            });
        }
        let mensagem = format!("{:04x}{texto}", texto.len());
        self.escrever(mensagem.as_bytes())
    }

    /// Lê 4 dígitos hexa de tamanho.
    pub(crate) fn ler_tamanho(&mut self) -> Result<usize, ErroAdb> {
        let mut cab = [0u8; 4];
        self.ler_exato(&mut cab)?;
        tamanho_hexa(&cab).ok_or_else(|| ErroAdb::Protocolo {
            motivo: "tamanho que não é hexa".into(),
        })
    }

    /// Lê um texto com tamanho hexa na frente (até 0xffff bytes).
    pub(crate) fn ler_texto_com_tamanho(&mut self) -> Result<String, ErroAdb> {
        let tamanho = self.ler_tamanho()?;
        let mut buf = vec![0u8; tamanho];
        self.ler_exato(&mut buf)?;
        Ok(String::from_utf8_lossy(&buf).into_owned())
    }

    /// Lê `OKAY` ou `FAIL` + motivo.
    pub(crate) fn ler_status(&mut self) -> Result<(), ErroAdb> {
        let mut status = [0u8; 4];
        self.ler_exato(&mut status)?;
        self.interpretar_status(&status)
    }

    /// Interpreta 4 bytes já lidos como status.
    pub(crate) fn interpretar_status(&mut self, status: &[u8; 4]) -> Result<(), ErroAdb> {
        match status {
            b"OKAY" => Ok(()),
            b"FAIL" => {
                let motivo = self.ler_texto_com_tamanho()?;
                Err(erro_de_falha(&motivo, self.serial.as_deref()))
            }
            outro => Err(ErroAdb::Protocolo {
                motivo: format!(
                    "esperava OKAY ou FAIL e veio {}",
                    limpar_texto(&String::from_utf8_lossy(outro), 8)
                ),
            }),
        }
    }
}

/// Converte 4 bytes ASCII hexa em número.
pub(crate) fn tamanho_hexa(cab: &[u8; 4]) -> Option<usize> {
    if !cab.iter().all(u8::is_ascii_hexdigit) {
        return None;
    }
    let texto = std::str::from_utf8(cab).ok()?;
    usize::from_str_radix(texto, 16).ok()
}

/// Traduz o motivo de um `FAIL` do servidor do adb.
pub(crate) fn erro_de_falha(motivo: &str, serial: Option<&str>) -> ErroAdb {
    let minusculo = motivo.to_ascii_lowercase();
    let serial_txt = serial.unwrap_or("").to_string();
    if (minusculo.starts_with("device") && minusculo.contains("not found"))
        || minusculo.contains("no devices")
    {
        return ErroAdb::AparelhoNaoEncontrado { serial: serial_txt };
    }
    if minusculo.contains("unauthorized") {
        return ErroAdb::AparelhoNaoAutorizado { serial: serial_txt };
    }
    if minusculo.contains("device offline") {
        return ErroAdb::AparelhoOffline { serial: serial_txt };
    }
    ErroAdb::Recusado {
        motivo: limpar_texto(motivo, 300),
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn hexa() {
        assert_eq!(tamanho_hexa(b"000c"), Some(12));
        assert_eq!(tamanho_hexa(b"FFFF"), Some(0xffff));
        assert_eq!(tamanho_hexa(b"+00c"), None);
        assert_eq!(tamanho_hexa(b"OKAY"), None);
    }

    #[test]
    fn falhas() {
        assert_eq!(
            erro_de_falha("device 'abc' not found", Some("abc")),
            ErroAdb::AparelhoNaoEncontrado {
                serial: "abc".into()
            }
        );
        assert_eq!(
            erro_de_falha("no devices/emulators found", None),
            ErroAdb::AparelhoNaoEncontrado { serial: "".into() }
        );
        assert!(matches!(
            erro_de_falha(
                "device unauthorized.\nThis adb server's $ADB_VENDOR_KEYS is not set",
                Some("x")
            ),
            ErroAdb::AparelhoNaoAutorizado { .. }
        ));
        assert!(matches!(
            erro_de_falha("device offline", Some("x")),
            ErroAdb::AparelhoOffline { .. }
        ));
        assert_eq!(
            erro_de_falha("listener 'tcp:1234' not found", None),
            ErroAdb::Recusado {
                motivo: "listener 'tcp:1234' not found".into()
            }
        );
    }
}
