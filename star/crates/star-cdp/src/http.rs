//! HTTP/1.1 GET mínimo, escrito à mão sobre `TcpStream`, para `/json/list` e `/json/version`.
//!
//! Só `127.0.0.1`. `Connection: close`. Entende `Content-Length`, `Transfer-Encoding: chunked`
//! e corpo até o fim da conexão. Limites: corpo até 4 MiB, cabeçalhos até 64 KiB, 8 MiB brutos
//! lidos no total (contando a sobra do chunked), prazos de conexão, de leitura e total.

use std::io::{self, BufRead, BufReader, Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::{ErroCdp, cortar};

/// Corpo máximo aceito (4 MiB).
pub(crate) const LIMITE_CORPO: usize = 4 * 1024 * 1024;
/// Cabeçalhos (status + campos) no máximo.
const LIMITE_CABECALHOS: usize = 64 * 1024;
/// Uma linha (status, cabeçalho, tamanho de chunk) no máximo.
const LIMITE_LINHA: usize = 8 * 1024;
/// Quantidade máxima de campos de cabeçalho (ou de trailers).
const LIMITE_CAMPOS: usize = 100;
/// Bytes brutos lidos do soquete no total (corpo + cabeçalhos + sobra do chunked).
const LIMITE_BRUTO: u64 = 8 * 1024 * 1024;
/// Quantidade máxima de alvos lidos de `/json/list`.
const LIMITE_ALVOS: usize = 10_000;

const PRAZO_CONEXAO: Duration = Duration::from_secs(5);
const PRAZO_LEITURA: Duration = Duration::from_secs(5);
const PRAZO_TOTAL: Duration = Duration::from_secs(10);

/// Um alvo de depuração (página, worker, WebView...) de `/json/list`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Alvo {
    /// `id` do alvo.
    pub id: String,
    /// `type`: "page", "iframe", "service_worker", "webview"...
    pub tipo: String,
    /// `title`.
    pub titulo: String,
    /// `url` atual da página.
    pub url: String,
    /// `webSocketDebuggerUrl`; falta quando outro cliente já está ligado ao alvo.
    pub ws: Option<String>,
}

/// Resposta de `/json/version`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Versao {
    /// `Browser` (ex.: "Chrome/131.0...").
    pub navegador: String,
    /// `Protocol-Version` (ex.: "1.3").
    pub protocolo: String,
    /// `User-Agent`.
    pub agente: String,
    /// `V8-Version`.
    pub v8: String,
    /// `WebKit-Version`.
    pub webkit: String,
    /// `webSocketDebuggerUrl` do navegador (pode faltar no WebView).
    pub ws: Option<String>,
}

/// Lista os alvos de depuração em `http://127.0.0.1:<porta>/json/list`.
///
/// Entradas que não são objeto ou não têm `id` em texto são puladas.
pub fn alvos(porta: u16) -> Result<Vec<Alvo>, ErroCdp> {
    let corpo = get_local(porta, "/json/list")?;
    ler_alvos(&corpo)
}

/// Lê `http://127.0.0.1:<porta>/json/version`.
pub fn versao(porta: u16) -> Result<Versao, ErroCdp> {
    let corpo = get_local(porta, "/json/version")?;
    ler_versao(&corpo)
}

fn texto(obj: &serde_json::Map<String, Value>, chave: &str) -> String {
    obj.get(chave)
        .and_then(Value::as_str)
        .unwrap_or_default()
        .to_string()
}

fn texto_opcional(obj: &serde_json::Map<String, Value>, chave: &str) -> Option<String> {
    obj.get(chave)
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

pub(crate) fn ler_alvos(corpo: &[u8]) -> Result<Vec<Alvo>, ErroCdp> {
    let valor: Value =
        serde_json::from_slice(corpo).map_err(|e| ErroCdp::Json(cortar(&e.to_string(), 200)))?;
    let Value::Array(itens) = valor else {
        return Err(ErroCdp::Json("esperava uma lista de alvos".into()));
    };
    let mut saida = Vec::new();
    for item in itens.iter().take(LIMITE_ALVOS) {
        let Some(obj) = item.as_object() else {
            continue;
        };
        let Some(id) = obj.get("id").and_then(Value::as_str) else {
            continue;
        };
        saida.push(Alvo {
            id: id.to_string(),
            tipo: texto(obj, "type"),
            titulo: texto(obj, "title"),
            url: texto(obj, "url"),
            ws: texto_opcional(obj, "webSocketDebuggerUrl"),
        });
    }
    Ok(saida)
}

pub(crate) fn ler_versao(corpo: &[u8]) -> Result<Versao, ErroCdp> {
    let valor: Value =
        serde_json::from_slice(corpo).map_err(|e| ErroCdp::Json(cortar(&e.to_string(), 200)))?;
    let Some(obj) = valor.as_object() else {
        return Err(ErroCdp::Json("esperava um objeto de versão".into()));
    };
    Ok(Versao {
        navegador: texto(obj, "Browser"),
        protocolo: texto(obj, "Protocol-Version"),
        agente: texto(obj, "User-Agent"),
        v8: texto(obj, "V8-Version"),
        webkit: texto(obj, "WebKit-Version"),
        ws: texto_opcional(obj, "webSocketDebuggerUrl"),
    })
}

/// GET em `http://127.0.0.1:<porta><caminho>` e devolve o corpo (status 200 apenas).
fn get_local(porta: u16, caminho: &str) -> Result<Vec<u8>, ErroCdp> {
    if porta == 0 {
        return Err(ErroCdp::EnderecoRecusado("porta 0".into()));
    }
    let endereco = SocketAddr::from(([127, 0, 0, 1], porta));
    let conexao = TcpStream::connect_timeout(&endereco, PRAZO_CONEXAO)
        .map_err(|fonte| ErroCdp::Conexao { porta, fonte })?;
    conexao
        .set_read_timeout(Some(PRAZO_LEITURA))
        .map_err(ErroCdp::Rede)?;
    conexao
        .set_write_timeout(Some(PRAZO_LEITURA))
        .map_err(ErroCdp::Rede)?;
    let pedido = format!(
        "GET {caminho} HTTP/1.1\r\nHost: 127.0.0.1:{porta}\r\nUser-Agent: apk-star\r\n\
         Accept: application/json\r\nConnection: close\r\n\r\n"
    );
    (&conexao)
        .write_all(pedido.as_bytes())
        .and_then(|_| (&conexao).flush())
        .map_err(erro_io)?;
    let leitor = Limitado {
        dentro: conexao,
        prazo: Instant::now() + PRAZO_TOTAL,
        restante: LIMITE_BRUTO,
    };
    ler_resposta(BufReader::new(leitor))
}

/// Leitor que corta no prazo total e no limite de bytes brutos.
struct Limitado<R> {
    dentro: R,
    prazo: Instant,
    restante: u64,
}

impl<R: Read> Read for Limitado<R> {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        if Instant::now() >= self.prazo {
            return Err(io::Error::new(io::ErrorKind::TimedOut, "prazo total"));
        }
        if self.restante == 0 {
            return Err(io::Error::new(io::ErrorKind::FileTooLarge, "limite bruto"));
        }
        let max = buf
            .len()
            .min(usize::try_from(self.restante).unwrap_or(usize::MAX));
        let n = self.dentro.read(&mut buf[..max])?;
        self.restante -= n as u64;
        Ok(n)
    }
}

/// Traduz um erro de E/S para `ErroCdp` (prazo e limite viram erros próprios).
fn erro_io(e: io::Error) -> ErroCdp {
    match e.kind() {
        io::ErrorKind::TimedOut | io::ErrorKind::WouldBlock => ErroCdp::Prazo,
        io::ErrorKind::FileTooLarge => ErroCdp::RespostaGrande,
        _ => ErroCdp::Rede(e),
    }
}

/// Lê uma linha terminada em `\n` (tira `\r\n`/`\n`), no máximo `LIMITE_LINHA` bytes.
fn ler_linha<R: BufRead>(r: &mut R) -> Result<String, ErroCdp> {
    let mut buf = Vec::new();
    r.by_ref()
        .take(LIMITE_LINHA as u64 + 1)
        .read_until(b'\n', &mut buf)
        .map_err(erro_io)?;
    if buf.last() != Some(&b'\n') {
        return Err(if buf.len() > LIMITE_LINHA {
            ErroCdp::Http("linha longa demais".into())
        } else {
            ErroCdp::Http("resposta cortada".into())
        });
    }
    buf.pop();
    if buf.last() == Some(&b'\r') {
        buf.pop();
    }
    String::from_utf8(buf).map_err(|_| ErroCdp::Http("cabeçalho que não é texto".into()))
}

/// Como o corpo vem delimitado.
enum Delimitacao {
    Tamanho(usize),
    Chunked,
    AteOFim,
}

/// Lê uma resposta HTTP/1.x completa e devolve o corpo. Só aceita status 200.
pub(crate) fn ler_resposta<R: BufRead>(mut r: R) -> Result<Vec<u8>, ErroCdp> {
    let status = ler_linha(&mut r)?;
    let mut total = status.len();
    let mut partes = status.splitn(3, ' ');
    let versao = partes.next().unwrap_or_default();
    let codigo = partes.next().unwrap_or_default();
    if versao != "HTTP/1.1" && versao != "HTTP/1.0" {
        return Err(ErroCdp::Http(format!(
            "linha de status inesperada: {}",
            cortar(&status, 80)
        )));
    }
    if codigo != "200" {
        return Err(ErroCdp::Http(format!(
            "o servidor respondeu {}",
            cortar(codigo, 10)
        )));
    }

    let mut tamanho: Option<usize> = None;
    let mut chunked = false;
    let mut campos = 0usize;
    loop {
        let linha = ler_linha(&mut r)?;
        total += linha.len() + 2;
        if total > LIMITE_CABECALHOS {
            return Err(ErroCdp::Http("cabeçalhos grandes demais".into()));
        }
        if linha.is_empty() {
            break;
        }
        campos += 1;
        if campos > LIMITE_CAMPOS {
            return Err(ErroCdp::Http("cabeçalhos demais".into()));
        }
        if linha.starts_with([' ', '\t']) {
            return Err(ErroCdp::Http("cabeçalho dobrado não é aceito".into()));
        }
        let Some((nome, valor)) = linha.split_once(':') else {
            return Err(ErroCdp::Http("cabeçalho sem ':'".into()));
        };
        if nome.is_empty() || !nome.bytes().all(|b| b.is_ascii_graphic()) {
            return Err(ErroCdp::Http("nome de cabeçalho inválido".into()));
        }
        let valor = valor.trim_matches([' ', '\t']);
        if nome.eq_ignore_ascii_case("content-length") {
            if valor.is_empty() || valor.len() > 20 || !valor.bytes().all(|b| b.is_ascii_digit()) {
                return Err(ErroCdp::Http("Content-Length inválido".into()));
            }
            let n = valor
                .parse::<u64>()
                .map_err(|_| ErroCdp::Http("Content-Length inválido".into()))?;
            if n > LIMITE_CORPO as u64 {
                return Err(ErroCdp::RespostaGrande);
            }
            let n = n as usize;
            if tamanho.is_some_and(|t| t != n) {
                return Err(ErroCdp::Http("Content-Length repetido e diferente".into()));
            }
            tamanho = Some(n);
        } else if nome.eq_ignore_ascii_case("transfer-encoding") {
            if !valor.eq_ignore_ascii_case("chunked") || chunked {
                return Err(ErroCdp::Http(format!(
                    "Transfer-Encoding não suportado: {}",
                    cortar(valor, 40)
                )));
            }
            chunked = true;
        } else if nome.eq_ignore_ascii_case("content-encoding")
            && !valor.eq_ignore_ascii_case("identity")
        {
            return Err(ErroCdp::Http(format!(
                "Content-Encoding não suportado: {}",
                cortar(valor, 40)
            )));
        }
    }

    let delimitacao = match (tamanho, chunked) {
        (Some(_), true) => {
            return Err(ErroCdp::Http(
                "Content-Length e chunked juntos não são aceitos".into(),
            ));
        }
        (Some(n), false) => Delimitacao::Tamanho(n),
        (None, true) => Delimitacao::Chunked,
        (None, false) => Delimitacao::AteOFim,
    };

    match delimitacao {
        Delimitacao::Tamanho(n) => {
            let mut corpo = Vec::new();
            r.take(n as u64).read_to_end(&mut corpo).map_err(erro_io)?;
            if corpo.len() != n {
                return Err(ErroCdp::Http("resposta cortada".into()));
            }
            Ok(corpo)
        }
        Delimitacao::AteOFim => {
            let mut corpo = Vec::new();
            r.take(LIMITE_CORPO as u64 + 1)
                .read_to_end(&mut corpo)
                .map_err(erro_io)?;
            if corpo.len() > LIMITE_CORPO {
                return Err(ErroCdp::RespostaGrande);
            }
            Ok(corpo)
        }
        Delimitacao::Chunked => ler_chunked(&mut r),
    }
}

/// Decodifica `Transfer-Encoding: chunked`, com o corpo total limitado a 4 MiB.
fn ler_chunked<R: BufRead>(r: &mut R) -> Result<Vec<u8>, ErroCdp> {
    let mut corpo = Vec::new();
    loop {
        let linha = ler_linha(r)?;
        let hexa = linha.split(';').next().unwrap_or_default().trim();
        if hexa.is_empty() || hexa.len() > 16 || !hexa.bytes().all(|b| b.is_ascii_hexdigit()) {
            return Err(ErroCdp::Http("tamanho de chunk inválido".into()));
        }
        let n = u64::from_str_radix(hexa, 16)
            .map_err(|_| ErroCdp::Http("tamanho de chunk inválido".into()))?;
        if n == 0 {
            // Trailers até a linha vazia.
            for _ in 0..=LIMITE_CAMPOS {
                if ler_linha(r)?.is_empty() {
                    return Ok(corpo);
                }
            }
            return Err(ErroCdp::Http("trailers demais".into()));
        }
        if n > (LIMITE_CORPO - corpo.len()) as u64 {
            return Err(ErroCdp::RespostaGrande);
        }
        let antes = corpo.len();
        r.by_ref()
            .take(n)
            .read_to_end(&mut corpo)
            .map_err(erro_io)?;
        if (corpo.len() - antes) as u64 != n {
            return Err(ErroCdp::Http("resposta cortada".into()));
        }
        if !ler_linha(r)?.is_empty() {
            return Err(ErroCdp::Http("chunk sem CRLF no fim".into()));
        }
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    fn ler(bruto: &[u8]) -> Result<Vec<u8>, ErroCdp> {
        ler_resposta(bruto)
    }

    #[test]
    fn content_length() {
        let r = ler(b"HTTP/1.1 200 OK\r\nContent-Length: 5\r\nX: y\r\n\r\nolaXXX").unwrap();
        assert_eq!(r, b"olaXX");
        assert!(matches!(
            ler(b"HTTP/1.1 200 OK\r\nContent-Length: 9\r\n\r\nola"),
            Err(ErroCdp::Http(_))
        ));
        assert!(matches!(
            ler(b"HTTP/1.1 200 OK\r\nContent-Length: 99999999\r\n\r\n"),
            Err(ErroCdp::RespostaGrande)
        ));
        assert!(
            ler(b"HTTP/1.1 200 OK\r\nContent-Length: 3\r\nContent-Length: 4\r\n\r\nabcd").is_err()
        );
        assert!(ler(b"HTTP/1.1 200 OK\r\nContent-Length: +3\r\n\r\nabc").is_err());
        assert!(
            ler(b"HTTP/1.1 200 OK\r\nContent-Length: 3\r\nContent-Length: 3\r\n\r\nabc").is_ok()
        );
    }

    #[test]
    fn chunked() {
        let r = ler(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n3;x=1\r\nabc\r\nA\r\n0123456789\r\n0\r\nT: 1\r\n\r\n").unwrap();
        assert_eq!(r, b"abc0123456789");
        // Sem CRLF depois do chunk.
        assert!(
            ler(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n3\r\nabcd\r\n0\r\n\r\n")
                .is_err()
        );
        // Tamanho inválido e gigante.
        assert!(ler(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\nzz\r\n").is_err());
        assert!(matches!(
            ler(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\nFFFFFFFFFFFFFFFF\r\n"),
            Err(ErroCdp::RespostaGrande)
        ));
        assert!(
            ler(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n11111111111111111\r\n")
                .is_err()
        );
        // Cortado no meio.
        assert!(ler(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n5\r\nab").is_err());
        // Chunked com Content-Length, ou outra codificação.
        assert!(ler(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nContent-Length: 3\r\n\r\n3\r\nabc\r\n0\r\n\r\n").is_err());
        assert!(ler(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: gzip, chunked\r\n\r\n").is_err());
    }

    #[test]
    fn chunked_soma_acima_do_limite() {
        let mut bruto = b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n".to_vec();
        let pedaco = vec![b'a'; 1024 * 1024];
        for _ in 0..5 {
            bruto.extend_from_slice(b"100000\r\n");
            bruto.extend_from_slice(&pedaco);
            bruto.extend_from_slice(b"\r\n");
        }
        bruto.extend_from_slice(b"0\r\n\r\n");
        assert!(matches!(ler(&bruto), Err(ErroCdp::RespostaGrande)));
    }

    #[test]
    fn ate_o_fim() {
        assert_eq!(ler(b"HTTP/1.0 200 OK\r\n\r\n[1]").unwrap(), b"[1]");
        let mut bruto = b"HTTP/1.1 200 OK\r\n\r\n".to_vec();
        bruto.resize(bruto.len() + LIMITE_CORPO + 1, b' ');
        assert!(matches!(ler(&bruto), Err(ErroCdp::RespostaGrande)));
    }

    #[test]
    fn status_e_cabecalhos_ruins() {
        assert!(ler(b"HTTP/1.1 404 Not Found\r\n\r\n").is_err());
        assert!(ler(b"HTTP/2 200\r\n\r\n").is_err());
        assert!(ler(b"").is_err());
        assert!(ler(b"HTTP/1.1 200 OK\r\nsem dois pontos\r\n\r\n").is_err());
        assert!(ler(b"HTTP/1.1 200 OK\r\nA: b\r\n  dobrado\r\n\r\n").is_err());
        assert!(ler(b"HTTP/1.1 200 OK\r\nContent-Encoding: gzip\r\n\r\n").is_err());
        let mut longa = b"HTTP/1.1 200 OK\r\nX: ".to_vec();
        longa.resize(longa.len() + LIMITE_LINHA + 10, b'a');
        assert!(ler(&longa).is_err());
        let mut muitos = b"HTTP/1.1 200 OK\r\n".to_vec();
        for i in 0..200 {
            muitos.extend_from_slice(format!("X{i}: 1\r\n").as_bytes());
        }
        muitos.extend_from_slice(b"\r\n");
        assert!(ler(&muitos).is_err());
        // Cortes em qualquer ponto não dão pânico.
        let ok = b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n3\r\nabc\r\n0\r\n\r\n";
        for i in 0..ok.len() {
            let _ = ler(&ok[..i]);
        }
    }

    #[test]
    fn json_de_alvos() {
        let corpo = br#"[
            {"id":"A","type":"page","title":"T","url":"https://x/","webSocketDebuggerUrl":"ws://127.0.0.1:9/devtools/page/A"},
            {"id":"B","type":"page","title":"ligado","url":"about:blank"},
            {"id":3,"type":"page"},
            "lixo",
            {"type":"page"}
        ]"#;
        let a = ler_alvos(corpo).unwrap();
        assert_eq!(a.len(), 2);
        assert_eq!(a[0].ws.as_deref(), Some("ws://127.0.0.1:9/devtools/page/A"));
        assert_eq!(a[0].tipo, "page");
        assert_eq!(a[1].ws, None);
        assert!(ler_alvos(b"{}").is_err());
        assert!(ler_alvos(b"[").is_err());
        let fundo = "[".repeat(10_000);
        assert!(ler_alvos(fundo.as_bytes()).is_err());
    }

    #[test]
    fn json_de_versao() {
        let v = ler_versao(br#"{"Browser":"Chrome/1","Protocol-Version":"1.3","webSocketDebuggerUrl":"ws://127.0.0.1:1/devtools/browser/x"}"#).unwrap();
        assert_eq!(v.navegador, "Chrome/1");
        assert_eq!(v.protocolo, "1.3");
        assert_eq!(v.v8, "");
        assert!(v.ws.is_some());
        assert!(ler_versao(b"[]").is_err());
    }
}
