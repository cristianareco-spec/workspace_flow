//! Validação de nomes que vão parar em comandos do aparelho.
//!
//! As regras de pacote e atividade são as mesmas do star-apk (ESPEC.md), escritas
//! aqui de novo para o star-adb não depender do leitor de APK.

/// Tamanho máximo de nome de pacote ou de atividade.
const MAX_NOME: usize = 255;
/// Tamanho máximo de serial.
const MAX_SERIAL: usize = 255;
/// Tamanho máximo do nome de um soquete abstrato (sun_path tem 108 bytes, um é o zero inicial).
const MAX_SOQUETE: usize = 107;

fn identificador_valido(parte: &str) -> bool {
    let mut chars = parte.chars();
    match chars.next() {
        Some(c) if c.is_ascii_alphabetic() || c == '_' => {}
        _ => return false,
    }
    chars.all(|c| c.is_ascii_alphanumeric() || c == '_')
}

/// `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$`, até 255 caracteres.
pub fn nome_de_pacote_valido(nome: &str) -> bool {
    if nome.is_empty() || nome.len() > MAX_NOME {
        return false;
    }
    let mut partes = 0usize;
    for parte in nome.split('.') {
        if !identificador_valido(parte) {
            return false;
        }
        partes += 1;
    }
    partes >= 2
}

/// Mesmo formato do pacote; aceita `$` só entre partes de classe interna
/// (na última parte, nunca no começo, no fim ou repetido). Depois do `$` pode
/// vir dígito (classe anônima, `Tela$1`). Nunca espaço, aspas, `;`, `|`, `&` ou `` ` ``.
pub fn nome_de_atividade_valido(nome: &str) -> bool {
    if nome.is_empty() || nome.len() > MAX_NOME {
        return false;
    }
    let partes: Vec<&str> = nome.split('.').collect();
    if partes.len() < 2 {
        return false;
    }
    let ultima = partes.len() - 1;
    for (i, parte) in partes.iter().enumerate() {
        if i < ultima || !parte.contains('$') {
            if !identificador_valido(parte) {
                return false;
            }
            continue;
        }
        let mut pedacos = parte.split('$');
        match pedacos.next() {
            Some(classe) if identificador_valido(classe) => {}
            _ => return false,
        }
        for interna in pedacos {
            if interna.is_empty()
                || !interna
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '_')
            {
                return false;
            }
        }
    }
    true
}

/// Serial de aparelho como o adb mostra: `emulator-5554`, `R58M123456A`,
/// `192.168.0.7:5555`, `[fe80::1]:5555`, `adb-XYZ-abc._adb-tls-connect._tcp` e o
/// nome mDNS renomeado da depuração sem fio, `adb-XYZ-abc (2)._adb-tls-connect._tcp`.
/// Só letras, dígitos e `. _ - : [ ] % ( )`, mais espaço simples entre partes (nunca
/// no começo, no fim ou repetido), até 255 caracteres. O serial só vai no pedido ao
/// servidor do adb, nunca para um shell.
pub fn serial_valido(serial: &str) -> bool {
    !serial.is_empty()
        && serial.len() <= MAX_SERIAL
        && !serial.starts_with(' ')
        && !serial.ends_with(' ')
        && !serial.contains("  ")
        && serial.chars().all(|c| {
            c.is_ascii_alphanumeric()
                || matches!(c, '.' | '_' | '-' | ':' | '[' | ']' | '%' | '(' | ')' | ' ')
        })
}

/// `localabstract:<nome>` com nome `[A-Za-z0-9_.-]+`.
pub fn remoto_valido(remoto: &str) -> bool {
    match remoto.strip_prefix("localabstract:") {
        Some(nome) => nome_de_soquete_valido(nome),
        None => false,
    }
}

/// Nome de soquete abstrato aceito para encaminhar: `[A-Za-z0-9_.-]+`.
pub fn nome_de_soquete_valido(nome: &str) -> bool {
    !nome.is_empty()
        && nome.len() <= MAX_SOQUETE
        && nome
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-'))
}

/// Junta pacote e atividade num componente `pacote/atividade.Completa`, expandindo
/// a forma curta `.Tela`. Devolve `None` se algum dos dois for inválido.
pub fn montar_componente(pacote: &str, atividade: &str) -> Option<String> {
    if !nome_de_pacote_valido(pacote) {
        return None;
    }
    let completa = if atividade.starts_with('.') {
        format!("{pacote}{atividade}")
    } else {
        atividade.to_string()
    };
    if !nome_de_atividade_valido(&completa) {
        return None;
    }
    Some(format!("{pacote}/{completa}"))
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn pacotes() {
        for ok in [
            "com.exemplo",
            "com.exemplo.app",
            "_a.b_",
            "A1.b2.C3",
            "io.trama.app_2",
        ] {
            assert!(nome_de_pacote_valido(ok), "{ok}");
        }
        for ruim in [
            "",
            "com",
            "com.",
            ".com",
            "com..x",
            "1com.x",
            "com.1x",
            "com.x;rm",
            "com.x y",
            "com.x'",
            "com.x$y",
            "com.x-y",
            "com.ex\u{e9}mplo",
            "com.x\n",
        ] {
            assert!(!nome_de_pacote_valido(ruim), "{ruim:?}");
        }
        let longo = format!("a.{}", "b".repeat(253));
        assert_eq!(longo.len(), 255);
        assert!(nome_de_pacote_valido(&longo));
        let longo = format!("a.{}", "b".repeat(254));
        assert!(!nome_de_pacote_valido(&longo));
    }

    #[test]
    fn atividades() {
        for ok in [
            "com.x.Main",
            "com.x.Tela$Interna",
            "com.x.Tela$1",
            "com.x.A$B$C",
            "org.y.MainActivity",
        ] {
            assert!(nome_de_atividade_valido(ok), "{ok}");
        }
        for ruim in [
            "Main",
            ".Main",
            "com.x.$Main",
            "com.x.Main$",
            "com.x.Ma$$in",
            "com.x$y.Main",
            "com.x.Main;id",
            "com.x.Main|id",
            "com.x.Main&",
            "com.x.Main`id`",
            "com.x.Main id",
            "com.x.\"Main\"",
            "com.x.'Main'",
        ] {
            assert!(!nome_de_atividade_valido(ruim), "{ruim:?}");
        }
    }

    #[test]
    fn seriais() {
        for ok in [
            "emulator-5554",
            "R58M123456A",
            "192.168.0.7:5555",
            "[fe80::1%wlan0]:5555",
            "adb-R58M123456A-AbCdEf._adb-tls-connect._tcp",
            "adb-26101FDH2001JB-Pm1zZK (2)._adb-tls-connect._tcp",
        ] {
            assert!(serial_valido(ok), "{ok}");
        }
        for ruim in [
            "",
            " a",
            "a ",
            "a  b",
            "a\tb",
            "x;y",
            "x'y",
            "a\nb",
            "????????????",
            "a/b",
            "a$(b)",
        ] {
            assert!(!serial_valido(ruim), "{ruim:?}");
        }
    }

    #[test]
    fn remotos() {
        assert!(remoto_valido("localabstract:chrome_devtools_remote"));
        assert!(remoto_valido("localabstract:webview_devtools_remote_1234"));
        assert!(remoto_valido("localabstract:a.b-c_d"));
        for ruim in [
            "localabstract:",
            "tcp:9222",
            "localfilesystem:/data/x",
            "localabstract:a b",
            "localabstract:a;b",
            "localabstract:a/b",
            "LOCALABSTRACT:x",
        ] {
            assert!(!remoto_valido(ruim), "{ruim}");
        }
        assert!(!remoto_valido(&format!(
            "localabstract:{}",
            "a".repeat(108)
        )));
    }

    #[test]
    fn componentes() {
        assert_eq!(
            montar_componente("com.x", ".Main").as_deref(),
            Some("com.x/com.x.Main")
        );
        assert_eq!(
            montar_componente("com.x", "org.y.Main").as_deref(),
            Some("com.x/org.y.Main")
        );
        assert_eq!(montar_componente("com.x", "Main"), None);
        assert_eq!(montar_componente("com.x", ".Main;id"), None);
        assert_eq!(montar_componente("x", ".Main"), None);
    }
}
