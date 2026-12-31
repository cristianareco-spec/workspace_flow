//! star-adb: conversa com o servidor do adb pelo protocolo dele (TCP em
//! 127.0.0.1, porta 5037 por padrão), sem abrir o programa `adb` a cada comando.
//!
//! Mensagem = 4 dígitos hexa de tamanho + texto; resposta `OKAY` ou `FAIL` +
//! tamanho hexa + motivo. Toda conexão tem prazo de conexão, de leitura, de
//! escrita e um prazo total. Tudo o que vem do adb e do aparelho é tratado como
//! dado hostil.

#![forbid(unsafe_code)]

mod analise;
mod cliente;
mod conexao;
mod erro;
mod instalacao;
mod validacao;

use std::time::Duration;

use serde::Serialize;

pub use analise::{
    Aparelho, SaidaShell, SoqueteDepuracao, TipoSoquete, citar_shell, ler_atividade_do_pacote,
    ler_atividade_resolvida, ler_caminhos_pacote, ler_lista_aparelhos, ler_soquetes_unix,
    ler_versao_servidor, pacote_do_cmdline,
};
pub use cliente::{Adb, montar_comando};
pub use erro::ErroAdb;
pub use instalacao::{codigo_erro_instalacao, traduzir_erro_instalacao};
pub use validacao::{
    montar_componente, nome_de_atividade_valido, nome_de_pacote_valido, nome_de_soquete_valido,
    remoto_valido, serial_valido,
};

/// Porta padrão do servidor do adb.
pub const PORTA_PADRAO: u16 = 5037;

/// Prazos e limites de uma conversa com o adb.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct ConfigAdb {
    /// Prazo para abrir a conexão TCP.
    pub prazo_conexao: Duration,
    /// Prazo de cada leitura.
    pub prazo_leitura: Duration,
    /// Prazo de cada escrita.
    pub prazo_escrita: Duration,
    /// Prazo da operação inteira (uma conexão), fora instalação.
    pub prazo_total: Duration,
    /// Prazo da instalação inteira (envio do APK + resposta do aparelho).
    pub prazo_instalacao: Duration,
    /// Tamanho máximo da saída de um comando (stdout + stderr).
    pub limite_saida: usize,
    /// Tamanho máximo do APK a instalar.
    pub limite_apk: u64,
}

impl Default for ConfigAdb {
    fn default() -> Self {
        ConfigAdb {
            prazo_conexao: Duration::from_secs(3),
            prazo_leitura: Duration::from_secs(20),
            prazo_escrita: Duration::from_secs(20),
            prazo_total: Duration::from_secs(60),
            prazo_instalacao: Duration::from_secs(600),
            limite_saida: 16 * 1024 * 1024,
            limite_apk: 4 * 1024 * 1024 * 1024,
        }
    }
}
