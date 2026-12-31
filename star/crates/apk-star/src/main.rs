//! `apk-star`: o programa que o trama abre para ler APKs, falar com aparelhos Android e
//! editar telas ao vivo.
//!
//! - `apk-star --stdio`: servidor de JSON em linhas (veja [`protocolo`]).
//! - `apk-star ler <arquivo.apk>`, `apk-star aparelhos [--porta N]`, `apk-star --versao`:
//!   uso direto por pessoas (veja [`cli`]).

#![forbid(unsafe_code)]

mod cli;
mod contador;
mod metodos;
mod protocolo;

use std::process::ExitCode;

fn main() -> ExitCode {
    // `args_os`: argumento que não é UTF-8 não pode derrubar o programa.
    cli::rodar(std::env::args_os().skip(1).collect())
}
