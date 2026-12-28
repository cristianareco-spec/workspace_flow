//! Erros do leitor de APK, com mensagens curtas em português.

use thiserror::Error;

/// Erro ao ler um APK.
#[derive(Debug, Error)]
pub enum ErroApk {
    #[error("não deu para ler o arquivo: {0}")]
    Io(#[from] std::io::Error),
    #[error("o arquivo não é um zip válido ({0})")]
    ZipInvalido(String),
    #[error("o apk tem entradas demais ({0}); o limite é 65 536")]
    EntradasDemais(u64),
    #[error("o apk não tem AndroidManifest.xml")]
    SemManifesto,
    #[error("{nome} passa do limite de {limite} bytes")]
    ArquivoGrande { nome: String, limite: u64 },
    #[error("o AndroidManifest.xml é inválido: {0}")]
    ManifestoInvalido(String),
    #[error("o manifesto não tem nome de pacote")]
    SemPacote,
    #[error("o nome de pacote não é válido: {0}")]
    PacoteInvalido(String),
}

/// Trecho seguro de um texto hostil para pôr numa mensagem: curto e sem caracteres de controle.
pub(crate) fn trecho(s: &str) -> String {
    let limpo: String = s.chars().filter(|c| !c.is_control()).take(80).collect();
    format!("{limpo:?}")
}

impl From<zip::result::ZipError> for ErroApk {
    fn from(e: zip::result::ZipError) -> Self {
        match e {
            zip::result::ZipError::Io(io) => ErroApk::Io(io),
            outro => ErroApk::ZipInvalido(outro.to_string()),
        }
    }
}
