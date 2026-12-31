//! Validação de nomes de pacote e de atividade.

/// Tamanho máximo de um nome de pacote ou de atividade.
pub const LIMITE_NOME: usize = 255;

fn identificador(parte: &str) -> bool {
    let mut c = parte.chars();
    match c.next() {
        Some(ch) if ch.is_ascii_alphabetic() || ch == '_' => {}
        _ => return false,
    }
    c.all(|ch| ch.is_ascii_alphanumeric() || ch == '_')
}

/// Nome de pacote Android: `^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$`, até 255 bytes.
pub fn nome_de_pacote_valido(nome: &str) -> bool {
    if nome.is_empty() || nome.len() > LIMITE_NOME {
        return false;
    }
    let mut partes = 0usize;
    for parte in nome.split('.') {
        if !identificador(parte) {
            return false;
        }
        partes += 1;
    }
    partes >= 2
}

/// Nome completo de atividade (com o pacote): mesmo formato do pacote, e `$` só entre partes
/// de classe interna na última parte (ex.: `com.ex.Principal$Interna`). Até 255 bytes.
/// Nunca aceita espaço, aspas, `;`, `|`, `&` ou crase (qualquer coisa fora de `[A-Za-z0-9_.$]`).
pub fn nome_de_atividade_valido(nome: &str) -> bool {
    if nome.is_empty() || nome.len() > LIMITE_NOME {
        return false;
    }
    let partes: Vec<&str> = nome.split('.').collect();
    if partes.len() < 2 {
        return false;
    }
    let ultima = partes.len() - 1;
    partes.iter().enumerate().all(|(i, parte)| {
        if i == ultima {
            parte.split('$').all(identificador)
        } else {
            identificador(parte)
        }
    })
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn pacotes() {
        for ok in ["com.exemplo.app", "a.b", "_x.y_1", "Com.Ex.App2"] {
            assert!(nome_de_pacote_valido(ok), "{ok}");
        }
        let longo = format!("a.{}", "b".repeat(254));
        for ruim in [
            "",
            "app",
            ".a.b",
            "a.b.",
            "a..b",
            "1a.b",
            "a.1b",
            "a.b c",
            "a.b;rm",
            "a.b|x",
            "a.b&x",
            "a.b`x`",
            "a.b\"",
            "a.b'",
            "a-b.c",
            "a.b$c",
            "á.b",
            longo.as_str(),
            "a/b.c",
        ] {
            assert!(!nome_de_pacote_valido(ruim), "{ruim:?}");
        }
        assert!(nome_de_pacote_valido(&format!("a.{}", "b".repeat(253))));
    }

    #[test]
    fn atividades() {
        for ok in [
            "com.ex.Principal",
            "com.ex.Externa$Interna",
            "com.ex.A$B$C",
            "a.B",
        ] {
            assert!(nome_de_atividade_valido(ok), "{ok}");
        }
        for ruim in [
            "",
            "Principal",
            ".Principal",
            "com.ex.",
            "com.ex.$A",
            "com.ex.A$",
            "com.ex.A$$B",
            "com.ex.A$1",
            "com$x.ex.A",
            "com.ex.A B",
            "com.ex.A;ls",
            "com.ex.A|x",
            "com.ex.A&x",
            "com.ex.A`x`",
            "com.ex.A'",
            "com.ex.A\"",
            "com.ex/A",
            "com.ex.A\n",
        ] {
            assert!(!nome_de_atividade_valido(ruim), "{ruim:?}");
        }
    }
}
