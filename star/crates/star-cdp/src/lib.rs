//! Cliente mínimo do Chrome DevTools Protocol (CDP) para o WebView do Android e o Chrome.
//!
//! Só fala com `127.0.0.1`/`localhost`. Tudo o que vem do outro lado (HTTP, JSON, WebSocket)
//! é tratado como dado hostil: limites de tamanho, prazos e nenhum pânico.
//!
//! - [`alvos`] e [`versao`]: HTTP/1.1 GET escrito à mão sobre `TcpStream` para `/json/list` e
//!   `/json/version` (resposta até 4 MiB, `Content-Length` ou `chunked`, prazos).
//! - [`Sessao`]: WebSocket (tungstenite) para um alvo, com uma thread que lê as mensagens:
//!   respostas (com `id`) vão para quem espera em [`Sessao::enviar`]; eventos (com `method`)
//!   vão para o canal de [`Evento`]. Quando o soquete termina, chega um último evento com
//!   `metodo == EVENTO_FECHOU` (`"__fechou"`), uma única vez.
//! - Só os métodos de [`METODOS_PERMITIDOS`] podem ser enviados; `Page.navigate` só vai para
//!   `http(s)://127.0.0.1|localhost` ou para a mesma origem da página atual do alvo.

#![forbid(unsafe_code)]

mod endereco;
mod http;
mod sessao;

pub use http::{Alvo, Versao, alvos, versao};
pub use sessao::{EVENTO_FECHOU, Evento, METODOS_PERMITIDOS, PRAZO_FECHAMENTO, Sessao};

use std::io;

/// Erros do cliente CDP. As mensagens são frases curtas em português.
#[derive(Debug, thiserror::Error)]
pub enum ErroCdp {
    /// Endereço fora de `ws://127.0.0.1:<porta>/…` ou `ws://localhost:<porta>/…` (ou porta 0).
    #[error("endereço recusado: {0}")]
    EnderecoRecusado(String),
    /// Método fora da lista de permitidos.
    #[error("método não permitido: {0}")]
    MetodoRecusado(String),
    /// `Page.navigate` para fora de 127.0.0.1/localhost e da origem atual.
    #[error("navegação recusada: {0}")]
    NavegacaoRecusada(String),
    /// Parâmetros que não são objeto JSON, faltando campo, ou grandes demais.
    #[error("parâmetros inválidos: {0}")]
    ParametrosInvalidos(String),
    /// Não deu para abrir a conexão TCP.
    #[error("não deu para conectar em 127.0.0.1:{porta}: {fonte}")]
    Conexao {
        porta: u16,
        #[source]
        fonte: io::Error,
    },
    /// Falha de leitura ou escrita no soquete.
    #[error("falha de rede: {0}")]
    Rede(#[source] io::Error),
    /// Resposta HTTP fora do esperado (status, cabeçalhos, chunked quebrado...).
    #[error("resposta HTTP inválida: {0}")]
    Http(String),
    /// A resposta HTTP passou do limite de 4 MiB.
    #[error("a resposta passou de 4 MiB")]
    RespostaGrande,
    /// JSON que não dá para ler ou com formato inesperado.
    #[error("JSON inválido: {0}")]
    Json(String),
    /// Falha no aperto de mão ou no protocolo WebSocket.
    #[error("falha no WebSocket: {0}")]
    WebSocket(String),
    /// O prazo acabou antes da resposta.
    #[error("o prazo acabou")]
    Prazo,
    /// A sessão já está fechada (ou fechou enquanto esperava).
    #[error("a sessão está fechada")]
    Fechada,
    /// O navegador respondeu com erro (`{"error": {"code", "message"}}`).
    #[error("o navegador recusou o pedido ({codigo}): {mensagem}")]
    Protocolo { codigo: i64, mensagem: String },
}

impl ErroCdp {
    /// Código curto e estável para mandar ao trama (`cdp.prazo`, `cdp.metodo_recusado`...).
    pub fn codigo(&self) -> &'static str {
        match self {
            ErroCdp::EnderecoRecusado(_) => "cdp.endereco_recusado",
            ErroCdp::MetodoRecusado(_) => "cdp.metodo_recusado",
            ErroCdp::NavegacaoRecusada(_) => "cdp.navegacao_recusada",
            ErroCdp::ParametrosInvalidos(_) => "cdp.parametros_invalidos",
            ErroCdp::Conexao { .. } => "cdp.conexao",
            ErroCdp::Rede(_) => "cdp.rede",
            ErroCdp::Http(_) => "cdp.http",
            ErroCdp::RespostaGrande => "cdp.resposta_grande",
            ErroCdp::Json(_) => "cdp.json",
            ErroCdp::WebSocket(_) => "cdp.websocket",
            ErroCdp::Prazo => "cdp.prazo",
            ErroCdp::Fechada => "cdp.fechada",
            ErroCdp::Protocolo { .. } => "cdp.protocolo",
        }
    }
}

/// Corta um texto vindo de fora para caber numa mensagem de erro (sem quebrar UTF-8).
pub(crate) fn cortar(texto: &str, max: usize) -> String {
    if texto.chars().count() <= max {
        return texto.to_string();
    }
    let mut s: String = texto.chars().take(max).collect();
    s.push('…');
    s
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn cortar_respeita_utf8() {
        assert_eq!(cortar("ação", 10), "ação");
        assert_eq!(cortar("ação", 2), "aç…");
    }

    #[test]
    fn codigos_e_mensagens() {
        assert_eq!(ErroCdp::Prazo.codigo(), "cdp.prazo");
        assert_eq!(ErroCdp::Prazo.to_string(), "o prazo acabou");
        let e = ErroCdp::Protocolo {
            codigo: -32601,
            mensagem: "x".into(),
        };
        assert!(e.to_string().contains("-32601"));
    }
}
