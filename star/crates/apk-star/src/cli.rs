//! Linha de comando: `--stdio` para o trama e comandos curtos para pessoas.

use std::ffi::OsString;
use std::io::{self, Write};
use std::path::PathBuf;
use std::process::ExitCode;

use star_adb::{Adb, Aparelho, PORTA_PADRAO};

use crate::metodos::{PROTOCOLO, VERSAO, ler_apk_seguro, limpar};
use crate::protocolo::{registrar, servir};

const USO: &str = "\
uso:
  apk-star --stdio                    conversa com o trama por JSON em linhas
  apk-star ler <arquivo.apk>          mostra o que há no APK (JSON)
  apk-star aparelhos [--porta N]      lista os aparelhos do adb (porta padrão 5037)
  apk-star --versao                   mostra a versão
  apk-star --ajuda                    mostra este texto";

/// O que a linha de comando pediu.
#[derive(Debug, PartialEq, Eq)]
pub enum Comando {
    Stdio,
    Versao,
    Ajuda,
    Ler(PathBuf),
    Aparelhos(u16),
}

/// Entende os argumentos (sem o nome do programa). No erro, devolve a frase para a pessoa.
pub fn entender(args: &[OsString]) -> Result<Comando, String> {
    let texto = |a: &OsString| a.to_str().map(str::to_string);
    let primeiro = args.first().and_then(texto);
    match (primeiro.as_deref(), args.len()) {
        (None, 0) => Err("falta dizer o que fazer.".into()),
        (Some("--stdio"), 1) => Ok(Comando::Stdio),
        (Some("--versao" | "--version" | "-V"), 1) => Ok(Comando::Versao),
        (Some("--ajuda" | "--help" | "-h"), 1) => Ok(Comando::Ajuda),
        (Some("ler"), 2) => Ok(Comando::Ler(PathBuf::from(&args[1]))),
        (Some("ler"), _) => Err("use: apk-star ler <arquivo.apk>".into()),
        (Some("aparelhos"), 1) => Ok(Comando::Aparelhos(PORTA_PADRAO)),
        (Some("aparelhos"), 3) if texto(&args[1]).as_deref() == Some("--porta") => {
            porta(&args[2]).map(Comando::Aparelhos)
        }
        (Some("aparelhos"), 2) => match texto(&args[1])
            .as_deref()
            .and_then(|a| a.strip_prefix("--porta="))
        {
            Some(n) => porta(&OsString::from(n)).map(Comando::Aparelhos),
            None => Err("use: apk-star aparelhos [--porta N]".into()),
        },
        (Some("aparelhos"), _) => Err("use: apk-star aparelhos [--porta N]".into()),
        _ => Err(format!(
            "não entendi {:?}.",
            limpar(&args[0].to_string_lossy(), 64)
        )),
    }
}

fn porta(a: &OsString) -> Result<u16, String> {
    a.to_str()
        .and_then(|s| s.parse::<u16>().ok())
        .filter(|&p| p != 0)
        .ok_or_else(|| "a porta deve ser um número de 1 a 65535.".into())
}

/// Roda o programa com os argumentos dados e devolve o código de saída.
pub fn rodar(args: Vec<OsString>) -> ExitCode {
    let comando = match entender(&args) {
        Ok(c) => c,
        Err(frase) => {
            let _ = writeln!(io::stderr().lock(), "apk-star: {frase}\n\n{USO}");
            return ExitCode::from(2);
        }
    };
    match comando {
        Comando::Stdio => match servir(io::stdin().lock(), io::stdout()) {
            Ok(()) => ExitCode::SUCCESS,
            Err(e) => {
                registrar(&format!("erro ao ler a entrada: {e}"));
                ExitCode::FAILURE
            }
        },
        Comando::Versao => escrever(&format!("apk-star {VERSAO} (protocolo {PROTOCOLO})")),
        Comando::Ajuda => escrever(USO),
        Comando::Ler(caminho) => match ler_apk_seguro(&caminho) {
            Ok(info) => match serde_json::to_string_pretty(&info) {
                Ok(json) => escrever(&json),
                Err(e) => falhar(&format!("não deu para montar o JSON: {e}")),
            },
            Err(e) => falhar(&e.mensagem),
        },
        Comando::Aparelhos(porta) => match Adb::novo(porta).aparelhos() {
            Ok(lista) => escrever(&tabela(&lista)),
            Err(e) => falhar(&e.to_string()),
        },
    }
}

fn escrever(texto: &str) -> ExitCode {
    let mut out = io::stdout().lock();
    match writeln!(out, "{texto}").and_then(|()| out.flush()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(_) => ExitCode::FAILURE,
    }
}

fn falhar(frase: &str) -> ExitCode {
    registrar(frase);
    ExitCode::FAILURE
}

fn estado_para_pessoas(estado: &str) -> String {
    match estado {
        "device" => "pronto".into(),
        "unauthorized" => "não autorizado".into(),
        "offline" => "offline".into(),
        "authorizing" => "autorizando".into(),
        "no permissions" => "sem permissão".into(),
        outro => limpar(outro, 40),
    }
}

/// Tabela de aparelhos para pessoas.
pub fn tabela(lista: &[Aparelho]) -> String {
    if lista.is_empty() {
        return "nenhum aparelho conectado.".into();
    }
    let linhas: Vec<[String; 3]> = lista
        .iter()
        .map(|a| {
            let mut estado = estado_para_pessoas(&a.estado);
            if let Some(d) = &a.detalhe {
                estado.push_str(&format!(" ({})", limpar(d, 80)));
            }
            let nome = a
                .modelo
                .as_deref()
                .or(a.aparelho.as_deref())
                .or(a.produto.as_deref())
                .map(|n| limpar(&n.replace('_', " "), 60))
                .unwrap_or_else(|| "-".into());
            [limpar(&a.serial, 80), estado, nome]
        })
        .collect();
    let largura = |i: usize| {
        linhas
            .iter()
            .map(|l| l[i].chars().count())
            .max()
            .unwrap_or(0)
    };
    let (l0, l1) = (largura(0), largura(1));
    linhas
        .iter()
        .map(|[s, e, n]| format!("{s:<l0$}  {e:<l1$}  {n}"))
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod testes {
    use super::*;

    fn a(v: &[&str]) -> Vec<OsString> {
        v.iter().map(OsString::from).collect()
    }

    #[test]
    fn entende_comandos() {
        assert_eq!(entender(&a(&["--stdio"])), Ok(Comando::Stdio));
        assert_eq!(entender(&a(&["--versao"])), Ok(Comando::Versao));
        assert_eq!(entender(&a(&["-h"])), Ok(Comando::Ajuda));
        assert_eq!(
            entender(&a(&["ler", "x.apk"])),
            Ok(Comando::Ler(PathBuf::from("x.apk")))
        );
        assert_eq!(entender(&a(&["aparelhos"])), Ok(Comando::Aparelhos(5037)));
        assert_eq!(
            entender(&a(&["aparelhos", "--porta", "6000"])),
            Ok(Comando::Aparelhos(6000))
        );
        assert_eq!(
            entender(&a(&["aparelhos", "--porta=6001"])),
            Ok(Comando::Aparelhos(6001))
        );
        for ruim in [
            &[][..],
            &["ler"][..],
            &["ler", "a", "b"][..],
            &["aparelhos", "--porta", "0"][..],
            &["aparelhos", "--porta", "x"][..],
            &["aparelhos", "--porta"][..],
            &["--stdio", "a"][..],
            &["apagar"][..],
        ] {
            assert!(entender(&a(ruim)).is_err(), "{ruim:?}");
        }
    }

    #[test]
    fn tabela_de_aparelhos() {
        assert_eq!(tabela(&[]), "nenhum aparelho conectado.");
        let lista = star_adb::ler_lista_aparelhos(
            "emulator-5554          device product:sdk_gphone64 model:sdk_gphone64_x86_64 device:emu64x transport_id:1\n\
             R58M123                unauthorized usb:1-1 transport_id:2\n",
        );
        let t = tabela(&lista);
        assert!(t.contains("emulator-5554  pronto"), "{t}");
        assert!(t.contains("sdk gphone64 x86 64"), "{t}");
        assert!(t.contains("não autorizado"), "{t}");
    }
}
