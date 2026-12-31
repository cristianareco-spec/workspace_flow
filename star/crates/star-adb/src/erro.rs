//! Erros do star-adb, com mensagens curtas em português para mostrar a pessoas.

use serde::Serialize;
use thiserror::Error;

/// Tudo o que pode dar errado ao falar com o servidor do adb ou com o aparelho.
///
/// Os textos que vêm de fora (mensagens do adb, saída do aparelho) já chegam
/// limpos: sem caracteres de controle e com tamanho limitado.
#[derive(Debug, Clone, PartialEq, Eq, Error, Serialize)]
#[serde(tag = "tipo", rename_all = "snake_case")]
pub enum ErroAdb {
    /// Não deu para abrir a conexão com o servidor do adb.
    #[error(
        "não deu para falar com o servidor do adb na porta {porta} ({motivo}). Ele está rodando?"
    )]
    SemServidor { porta: u16, motivo: String },

    /// Uma leitura, escrita ou a operação inteira passou do prazo.
    #[error("o adb demorou demais para responder.")]
    Prazo,

    /// A conexão caiu no meio da conversa.
    #[error("a conversa com o adb caiu: {motivo}.")]
    Rede { motivo: String },

    /// O servidor do adb respondeu `FAIL` com um motivo que não reconhecemos.
    #[error("o adb recusou o pedido: {motivo}")]
    Recusado { motivo: String },

    /// O serial pedido não está na lista do adb.
    #[error("o aparelho {serial} não foi encontrado. Confira o cabo ou a conexão.")]
    AparelhoNaoEncontrado { serial: String },

    /// O aparelho ainda não aceitou a chave deste computador.
    #[error(
        "o aparelho {serial} não autorizou este computador. Aceite o aviso de depuração na tela dele."
    )]
    AparelhoNaoAutorizado { serial: String },

    /// O aparelho aparece como `offline`.
    #[error("o aparelho {serial} está offline. Desconecte e conecte de novo.")]
    AparelhoOffline { serial: String },

    /// A resposta não segue o protocolo do adb.
    #[error("resposta estranha do adb: {motivo}.")]
    Protocolo { motivo: String },

    /// A resposta passou do limite configurado.
    #[error("a resposta do aparelho passou do limite de {limite} bytes.")]
    RespostaGrande { limite: u64 },

    #[error("serial de aparelho inválido: {serial}.")]
    SerialInvalido { serial: String },

    #[error("nome de pacote inválido: {pacote}.")]
    PacoteInvalido { pacote: String },

    #[error("nome de atividade inválido: {atividade}.")]
    AtividadeInvalida { atividade: String },

    #[error("soquete remoto inválido: {remoto}. Só vale localabstract:<nome>.")]
    RemotoInvalido { remoto: String },

    /// Argumento de comando que não dá para mandar ao aparelho.
    #[error("comando inválido: {motivo}.")]
    ArgumentoInvalido { motivo: String },

    /// O pacote não tem atividade que abra pelo ícone.
    #[error("o app {pacote} não tem uma tela inicial para abrir. Ele está instalado?")]
    SemAtividade { pacote: String },

    /// O sistema devolveu o seletor (`ResolverActivity`) e não deu para escolher
    /// uma das telas iniciais do pacote.
    #[error(
        "o app {pacote} tem mais de uma tela inicial e não deu para escolher uma. Abra pelo aparelho."
    )]
    VariasTelasIniciais { pacote: String },

    /// Problema com o arquivo local (APK a instalar).
    #[error("não deu para usar o arquivo {caminho}: {motivo}.")]
    Arquivo { caminho: String, motivo: String },

    /// A instalação foi recusada pelo aparelho.
    #[error("{mensagem}")]
    Instalacao {
        codigo: Option<String>,
        mensagem: String,
    },

    /// A desinstalação foi recusada pelo aparelho.
    #[error("{mensagem}")]
    Desinstalacao {
        codigo: Option<String>,
        mensagem: String,
    },

    /// Um comando no aparelho terminou com erro.
    #[error("o comando no aparelho falhou: {mensagem}")]
    Comando { codigo: i32, mensagem: String },
}

impl ErroAdb {
    /// Código curto e estável, útil para quem repassa o erro adiante (JSON).
    pub fn codigo(&self) -> &'static str {
        match self {
            ErroAdb::SemServidor { .. } => "adb_sem_servidor",
            ErroAdb::Prazo => "adb_prazo",
            ErroAdb::Rede { .. } => "adb_rede",
            ErroAdb::Recusado { .. } => "adb_recusado",
            ErroAdb::AparelhoNaoEncontrado { .. } => "aparelho_nao_encontrado",
            ErroAdb::AparelhoNaoAutorizado { .. } => "aparelho_nao_autorizado",
            ErroAdb::AparelhoOffline { .. } => "aparelho_offline",
            ErroAdb::Protocolo { .. } => "adb_protocolo",
            ErroAdb::RespostaGrande { .. } => "adb_resposta_grande",
            ErroAdb::SerialInvalido { .. } => "serial_invalido",
            ErroAdb::PacoteInvalido { .. } => "pacote_invalido",
            ErroAdb::AtividadeInvalida { .. } => "atividade_invalida",
            ErroAdb::RemotoInvalido { .. } => "remoto_invalido",
            ErroAdb::ArgumentoInvalido { .. } => "argumento_invalido",
            ErroAdb::SemAtividade { .. } => "sem_atividade",
            ErroAdb::VariasTelasIniciais { .. } => "varias_telas_iniciais",
            ErroAdb::Arquivo { .. } => "arquivo",
            ErroAdb::Instalacao { .. } => "instalacao",
            ErroAdb::Desinstalacao { .. } => "desinstalacao",
            ErroAdb::Comando { .. } => "comando",
        }
    }
}

/// Deixa um texto vindo de fora seguro para mostrar: troca caracteres de
/// controle por espaço, junta espaços repetidos e corta em `max` caracteres.
pub(crate) fn limpar_texto(texto: &str, max: usize) -> String {
    let mut saida = String::with_capacity(texto.len().min(max * 4));
    let mut contagem = 0usize;
    let mut ultimo_espaco = true;
    for c in texto.chars() {
        let c = if c.is_control() { ' ' } else { c };
        if c.is_whitespace() {
            if ultimo_espaco {
                continue;
            }
            ultimo_espaco = true;
            saida.push(' ');
        } else {
            ultimo_espaco = false;
            saida.push(c);
        }
        contagem += 1;
        if contagem >= max {
            saida.push('…');
            break;
        }
    }
    let aparado = saida.trim_end();
    aparado.to_string()
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn limpar_tira_controle_e_corta() {
        assert_eq!(limpar_texto("a\u{1b}[31mb\n\n c", 100), "a [31mb c");
        assert_eq!(limpar_texto("abcdef", 3), "abc…");
        assert_eq!(limpar_texto("   ", 10), "");
    }

    #[test]
    fn erro_serializa_com_tipo() {
        let e = ErroAdb::AparelhoNaoEncontrado {
            serial: "emulator-5554".into(),
        };
        let json = serde_json::to_string(&e).unwrap();
        assert_eq!(
            json,
            r#"{"tipo":"aparelho_nao_encontrado","serial":"emulator-5554"}"#
        );
        let json = serde_json::to_string(&ErroAdb::Prazo).unwrap();
        assert_eq!(json, r#"{"tipo":"prazo"}"#);
        assert_eq!(e.codigo(), "aparelho_nao_encontrado");
        assert!(e.to_string().contains("não foi encontrado"));
    }
}
