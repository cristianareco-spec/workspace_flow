//! Testes do uso direto por pessoas: `ler`, `aparelhos`, `--versao`.

mod comum;

use std::process::{Command, Output};
use std::time::Duration;

use comum::{BINARIO, Pasta, adb_falso, apk_de_exemplo, porta_fechada};
use serde_json::Value;

fn rodar(args: &[&str]) -> Output {
    Command::new(BINARIO).args(args).output().unwrap()
}

fn texto(b: &[u8]) -> String {
    String::from_utf8(b.to_vec()).unwrap()
}

#[test]
fn versao() {
    let o = rodar(&["--versao"]);
    assert!(o.status.success());
    let t = texto(&o.stdout);
    assert!(
        t.starts_with(&format!("apk-star {}", env!("CARGO_PKG_VERSION"))),
        "{t}"
    );
}

#[test]
fn ler_mostra_json_bonito() {
    let pasta = Pasta::nova("cli-ler");
    let apk = apk_de_exemplo(&pasta);
    let o = rodar(&["ler", apk.to_str().unwrap()]);
    assert!(o.status.success(), "{}", texto(&o.stderr));
    let t = texto(&o.stdout);
    assert!(t.contains("\n  \"pacote\": \"com.exemplo.estrela\""), "{t}");
    let v: Value = serde_json::from_str(&t).unwrap();
    assert_eq!(v["rotulo"], "Estrela");
}

#[test]
fn ler_arquivo_que_nao_existe() {
    let pasta = Pasta::nova("cli-nada");
    let o = rodar(&["ler", pasta.caminho("nada.apk").to_str().unwrap()]);
    assert_eq!(o.status.code(), Some(1));
    assert!(o.stdout.is_empty());
    assert!(texto(&o.stderr).contains("não deu para abrir"));
}

#[test]
fn aparelhos_com_servidor_falso() {
    let porta = adb_falso(
        "emulator-5554 device product:sdk_gphone64 model:Pixel_7 device:emu transport_id:1\n",
        Duration::ZERO,
    );
    let o = rodar(&["aparelhos", "--porta", &porta.to_string()]);
    assert!(o.status.success(), "{}", texto(&o.stderr));
    let t = texto(&o.stdout);
    assert!(t.contains("emulator-5554"), "{t}");
    assert!(t.contains("pronto"), "{t}");
    assert!(t.contains("Pixel 7"), "{t}");

    let vazio = adb_falso("", Duration::ZERO);
    let o = rodar(&["aparelhos", &format!("--porta={vazio}")]);
    assert!(o.status.success());
    assert_eq!(texto(&o.stdout).trim(), "nenhum aparelho conectado.");
}

#[test]
fn aparelhos_sem_servidor() {
    let o = rodar(&["aparelhos", "--porta", &porta_fechada().to_string()]);
    assert_eq!(o.status.code(), Some(1));
    assert!(texto(&o.stderr).contains("servidor do adb"));
}

#[test]
fn argumentos_errados() {
    for args in [
        &[][..],
        &["voar"][..],
        &["ler"][..],
        &["aparelhos", "--porta", "0"][..],
    ] {
        let o = rodar(args);
        assert_eq!(o.status.code(), Some(2), "{args:?}");
        assert!(o.stdout.is_empty());
        assert!(texto(&o.stderr).contains("uso:"));
    }
    let o = rodar(&["--ajuda"]);
    assert!(o.status.success());
    assert!(texto(&o.stdout).contains("apk-star --stdio"));
}
