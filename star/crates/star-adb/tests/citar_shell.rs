//! Propriedades de `citar_shell`/`montar_comando`: o `sh` sempre devolve os
//! argumentos exatamente como entraram, sem interpretar nada.

use proptest::prelude::*;
use star_adb::{citar_shell, montar_comando};

/// Modelo das regras do `sh` POSIX que a citação usa: fora de aspas, espaço
/// separa palavras e `\x` é `x` literal; dentro de aspas simples tudo é literal.
/// Qualquer outro caractere especial fora de aspas é recusado (a citação nunca
/// deveria deixar um solto).
fn dividir_como_sh(comando: &str) -> Option<Vec<String>> {
    let mut palavras = Vec::new();
    let mut atual: Option<String> = None;
    let mut chars = comando.chars();
    while let Some(c) = chars.next() {
        match c {
            ' ' => {
                if let Some(p) = atual.take() {
                    palavras.push(p);
                }
            }
            '\'' => {
                let p = atual.get_or_insert_with(String::new);
                loop {
                    match chars.next()? {
                        '\'' => break,
                        x => p.push(x),
                    }
                }
            }
            '\\' => {
                let x = chars.next()?;
                atual.get_or_insert_with(String::new).push(x);
            }
            _ => return None,
        }
    }
    if let Some(p) = atual {
        palavras.push(p);
    }
    Some(palavras)
}

fn argumento() -> impl Strategy<Value = String> {
    prop_oneof![
        any::<String>().prop_map(|s| s.replace('\0', "")),
        // Foco nos caracteres perigosos para o sh.
        proptest::collection::vec(
            prop_oneof![
                Just('\''),
                Just('"'),
                Just('\\'),
                Just('$'),
                Just('`'),
                Just(';'),
                Just('|'),
                Just('&'),
                Just(' '),
                Just('\n'),
                Just('*'),
                Just('('),
                Just('!'),
                Just('a'),
                Just('é'),
            ],
            0..40
        )
        .prop_map(|v| v.into_iter().collect()),
    ]
}

proptest! {
    #[test]
    fn citacao_volta_igual_no_modelo(arg in argumento()) {
        let citado = citar_shell(&arg);
        prop_assert!(citado.starts_with('\'') && citado.ends_with('\''));
        let palavras = dividir_como_sh(&citado).expect("citação malformada");
        prop_assert_eq!(palavras, vec![arg]);
    }

    #[test]
    fn comando_volta_igual_no_modelo(args in proptest::collection::vec(argumento(), 1..6)) {
        let refs: Vec<&str> = args.iter().map(String::as_str).collect();
        let comando = montar_comando(&refs).unwrap();
        prop_assert_eq!(dividir_como_sh(&comando).expect("comando malformado"), args);
    }
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(48))]

    /// Confere com um `sh` de verdade desta máquina (quando houver).
    #[test]
    fn citacao_volta_igual_no_sh_de_verdade(args in proptest::collection::vec(argumento(), 1..4)) {
        if !std::path::Path::new("/bin/sh").exists() {
            return Ok(());
        }
        let refs: Vec<&str> = args.iter().map(String::as_str).collect();
        let comando = montar_comando(&refs).unwrap();
        let saida = std::process::Command::new("/bin/sh")
            .arg("-c")
            .arg(format!("printf '%s\\0' {comando}"))
            .env_clear()
            .output()
            .unwrap();
        prop_assert!(saida.status.success());
        let mut partes: Vec<String> = saida
            .stdout
            .split(|b| *b == 0)
            .map(|p| String::from_utf8(p.to_vec()).unwrap())
            .collect();
        prop_assert_eq!(partes.pop(), Some(String::new()));
        prop_assert_eq!(partes, args);
    }
}
