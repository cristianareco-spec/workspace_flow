//! Validação de endereços: WebSocket local e origens http(s) para `Page.navigate`.
//!
//! Tudo escrito à mão e de propósito estrito: só ASCII visível, sem `\`, sem `@`
//! (userinfo), sem `%` no host. O que não for claramente aceitável é recusado.

use crate::{ErroCdp, cortar};

/// Tamanho máximo de um endereço que aceitamos olhar.
const LIMITE_URL: usize = 4096;

/// Hosts aceitos como "local".
fn host_local(host: &str) -> bool {
    host == "127.0.0.1" || host.eq_ignore_ascii_case("localhost")
}

/// Só caracteres ASCII visíveis (0x21..=0x7E), sem `\`.
fn caracteres_ok(url: &str) -> bool {
    url.bytes()
        .all(|b| (0x21..=0x7e).contains(&b) && b != b'\\')
}

/// Lê uma porta decimal (1 a 5 dígitos, sem sinal), recusando 0.
fn ler_porta(texto: &str) -> Option<u16> {
    if texto.is_empty() || texto.len() > 5 || !texto.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    match texto.parse::<u16>() {
        Ok(0) | Err(_) => None,
        Ok(p) => Some(p),
    }
}

/// Confere um endereço WebSocket e devolve a porta.
///
/// Aceita só `ws://127.0.0.1:<porta>/…` ou `ws://localhost:<porta>/…` (esquema em
/// minúsculas, porta explícita de 1 a 65535, caminho começando em `/`). Recusa `wss`,
/// outros hosts, IPv6, userinfo (`@`), espaços, caracteres de controle e não-ASCII.
pub(crate) fn validar_ws(url: &str) -> Result<u16, ErroCdp> {
    let recusar = |motivo: &str| {
        Err(ErroCdp::EnderecoRecusado(format!(
            "{motivo} ({})",
            cortar(url, 200)
        )))
    };
    if url.len() > LIMITE_URL {
        return recusar("endereço longo demais");
    }
    if !caracteres_ok(url) {
        return recusar("caracteres não permitidos");
    }
    let Some(resto) = url.strip_prefix("ws://") else {
        return recusar("só ws:// local é aceito");
    };
    let fim = resto.find(['/', '?', '#']).unwrap_or(resto.len());
    if resto.as_bytes().get(fim) != Some(&b'/') {
        return recusar("falta o caminho");
    }
    let autoridade = &resto[..fim];
    if autoridade.contains('@') {
        return recusar("usuário no endereço não é aceito");
    }
    let Some((host, porta)) = autoridade.rsplit_once(':') else {
        return recusar("falta a porta");
    };
    if !host_local(host) {
        return recusar("só 127.0.0.1 ou localhost");
    }
    match ler_porta(porta) {
        Some(p) => Ok(p),
        None => recusar("porta inválida"),
    }
}

/// Origem http(s): esquema, host (minúsculo) e porta (com o padrão preenchido).
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct Origem {
    pub esquema: &'static str,
    pub host: String,
    pub porta: u16,
}

impl Origem {
    pub fn local(&self) -> bool {
        host_local(&self.host)
    }
}

/// Host aceitável: nome/IPv4 (`[A-Za-z0-9.-]`) ou IPv6 entre colchetes (`[0-9a-f:.]`).
fn host_valido(host: &str) -> bool {
    if host.is_empty() || host.len() > 255 {
        return false;
    }
    if let Some(dentro) = host.strip_prefix('[').and_then(|h| h.strip_suffix(']')) {
        return !dentro.is_empty()
            && dentro
                .bytes()
                .all(|b| b.is_ascii_hexdigit() || b == b':' || b == b'.');
    }
    host.bytes()
        .all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'-')
}

/// Extrai a origem de um endereço `http://` ou `https://`. Qualquer outra coisa
/// (`javascript:`, `file:`, `data:`, `about:`, userinfo, `%` no host...) dá `None`.
pub(crate) fn origem(url: &str) -> Option<Origem> {
    if url.len() > LIMITE_URL || !caracteres_ok(url) {
        return None;
    }
    let (esquema, resto, padrao) = if let Some(r) = tirar_prefixo(url, "http://") {
        ("http", r, 80)
    } else {
        ("https", tirar_prefixo(url, "https://")?, 443)
    };
    let fim = resto.find(['/', '?', '#']).unwrap_or(resto.len());
    let autoridade = &resto[..fim];
    if autoridade.contains('@') {
        return None;
    }
    // Separa a porta, cuidando do IPv6 entre colchetes.
    let (host, porta) = match autoridade.rfind(':') {
        Some(i) if !autoridade[i..].contains(']') => {
            (&autoridade[..i], ler_porta(&autoridade[i + 1..])?)
        }
        _ => (autoridade, padrao),
    };
    if !host_valido(host) {
        return None;
    }
    Some(Origem {
        esquema,
        host: host.to_ascii_lowercase(),
        porta,
    })
}

/// `strip_prefix` sem diferenciar maiúsculas no prefixo (esquemas são assim).
fn tirar_prefixo<'a>(texto: &'a str, prefixo: &str) -> Option<&'a str> {
    let cabeca = texto.get(..prefixo.len())?;
    if cabeca.eq_ignore_ascii_case(prefixo) {
        texto.get(prefixo.len()..)
    } else {
        None
    }
}

/// Regra do `Page.navigate`: destino http(s) em 127.0.0.1/localhost, ou com a mesma
/// origem (esquema, host e porta) da página atual do alvo.
pub(crate) fn navegacao_permitida(destino: &str, atual: Option<&Origem>) -> bool {
    match origem(destino) {
        Some(o) if o.local() => true,
        Some(o) => atual == Some(&o),
        None => false,
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn ws_aceitos() {
        assert_eq!(
            validar_ws("ws://127.0.0.1:9222/devtools/page/AB").ok(),
            Some(9222)
        );
        assert_eq!(validar_ws("ws://localhost:1/").ok(), Some(1));
        assert_eq!(validar_ws("ws://LocalHost:65535/x?y=1").ok(), Some(65535));
    }

    #[test]
    fn ws_recusados() {
        let ruins = [
            "",
            "ws://example.com:9222/x",
            "wss://127.0.0.1:9222/x",
            "WS://127.0.0.1:9222/x",
            "http://127.0.0.1:9222/x",
            "ws://user@127.0.0.1:9222/x",
            "ws://user:senha@127.0.0.1:9222/x",
            "ws://127.0.0.1:9222@evil.com:80/x",
            "ws://127.0.0.1/x",
            "ws://127.0.0.1:/x",
            "ws://127.0.0.1:0/x",
            "ws://127.0.0.1:65536/x",
            "ws://127.0.0.1:99999/x",
            "ws://127.0.0.1:+80/x",
            "ws://127.0.0.1:080000/x",
            "ws://127.0.0.1.evil.com:9222/x",
            "ws://evil.com#127.0.0.1:9222/x",
            "ws://127.0.0.1:9222",
            "ws://127.0.0.1:9222?x=/",
            "ws://[::1]:9222/x",
            "ws://0.0.0.0:9222/x",
            "ws://127.1:9222/x",
            "ws://localhost.:9222/x",
            "ws://127.0.0.1:9222/x y",
            "ws://127.0.0.1:9222/\n",
            "ws://127.0.0.1:9222\\@evil.com/x",
            "ws://127.0.0.1:9222/ç",
            " ws://127.0.0.1:9222/x",
        ];
        for u in ruins {
            assert!(
                matches!(validar_ws(u), Err(ErroCdp::EnderecoRecusado(_))),
                "devia recusar {u:?}"
            );
        }
        let longo = format!("ws://127.0.0.1:9222/{}", "a".repeat(5000));
        assert!(validar_ws(&longo).is_err());
    }

    #[test]
    fn origens() {
        let o = origem("https://Exemplo.com/a?b#c").unwrap();
        assert_eq!(
            o,
            Origem {
                esquema: "https",
                host: "exemplo.com".into(),
                porta: 443
            }
        );
        assert_eq!(origem("http://127.0.0.1:8080").unwrap().porta, 8080);
        assert_eq!(origem("HTTP://localhost/").unwrap().host, "localhost");
        assert_eq!(origem("http://[::1]:81/").unwrap().porta, 81);
        assert_eq!(origem("http://[::1]/").unwrap().porta, 80);
        for u in [
            "javascript:alert(1)",
            "file:///etc/passwd",
            "data:text/html,oi",
            "about:blank",
            "http://user@exemplo.com/",
            "http://%31%32%37.0.0.1/",
            "http://exemplo.com:0/",
            "http://exemplo.com:abc/",
            "http:///x",
            "http://exem plo.com/",
            "http://exemplo.com\\@evil.com/",
            "ws://127.0.0.1:1/",
        ] {
            assert!(origem(u).is_none(), "devia recusar {u:?}");
        }
    }

    #[test]
    fn regra_de_navegacao() {
        let atual = origem("https://exemplo.com/pagina");
        assert!(navegacao_permitida("http://127.0.0.1:8000/", None));
        assert!(navegacao_permitida("https://localhost/x", None));
        assert!(navegacao_permitida(
            "https://exemplo.com/outra",
            atual.as_ref()
        ));
        assert!(navegacao_permitida(
            "https://exemplo.com:443/",
            atual.as_ref()
        ));
        assert!(!navegacao_permitida("http://exemplo.com/", atual.as_ref()));
        assert!(!navegacao_permitida(
            "https://exemplo.com:8443/",
            atual.as_ref()
        ));
        assert!(!navegacao_permitida("https://outro.com/", atual.as_ref()));
        assert!(!navegacao_permitida("https://exemplo.com/", None));
        assert!(!navegacao_permitida("javascript:alert(1)", atual.as_ref()));
        assert!(!navegacao_permitida("file:///etc/passwd", None));
        assert!(!navegacao_permitida(
            "http://127.0.0.1.evil.com/",
            atual.as_ref()
        ));
    }
}
