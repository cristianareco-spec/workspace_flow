//! Teste com um Chrome de verdade. Só roda se `STAR_CHROME` apontar para o binário
//! (ex.: `STAR_CHROME=/usr/bin/google-chrome cargo test -p star-cdp --test chrome_real`).
//! Sem a variável, o teste passa sem fazer nada.

use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde_json::json;
use star_cdp::{Sessao, alvos, versao};

const PRAZO: Duration = Duration::from_secs(15);

/// Mata o Chrome e apaga a pasta temporária ao sair de escopo (mesmo com pânico).
struct ChromeVivo {
    processo: Child,
    pasta: PathBuf,
}

impl Drop for ChromeVivo {
    fn drop(&mut self) {
        let _ = self.processo.kill();
        let _ = self.processo.wait();
        let _ = std::fs::remove_dir_all(&self.pasta);
    }
}

fn abrir_chrome(binario: &str) -> (ChromeVivo, u16) {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or_default();
    let pasta =
        std::env::temp_dir().join(format!("star-cdp-chrome-{}-{nanos}", std::process::id()));
    std::fs::create_dir_all(&pasta).unwrap();
    let processo = Command::new(binario)
        .args([
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            "--remote-debugging-port=0",
        ])
        .arg(format!("--user-data-dir={}", pasta.display()))
        .arg("about:blank")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .expect("não deu para abrir o Chrome");
    let guarda = ChromeVivo { processo, pasta };

    // A porta aparece na primeira linha de DevToolsActivePort.
    let arquivo = guarda.pasta.join("DevToolsActivePort");
    let fim = Instant::now() + Duration::from_secs(30);
    loop {
        if let Ok(texto) = std::fs::read_to_string(&arquivo) {
            if let Some(porta) = texto
                .lines()
                .next()
                .and_then(|l| l.trim().parse::<u16>().ok())
            {
                return (guarda, porta);
            }
        }
        assert!(
            Instant::now() < fim,
            "o Chrome não escreveu DevToolsActivePort"
        );
        thread::sleep(Duration::from_millis(100));
    }
}

#[test]
fn chrome_de_verdade() {
    let Ok(binario) = std::env::var("STAR_CHROME") else {
        eprintln!("STAR_CHROME não definido: teste com Chrome pulado");
        return;
    };
    let (_chrome, porta) = abrir_chrome(&binario);

    let v = versao(porta).unwrap();
    assert!(v.navegador.contains("Chrome"), "{v:?}");

    // A página pode demorar um pouco para aparecer na lista.
    let fim = Instant::now() + PRAZO;
    let pagina = loop {
        let lista = alvos(porta).unwrap();
        if let Some(p) = lista
            .into_iter()
            .find(|a| a.tipo == "page" && a.ws.is_some())
        {
            break p;
        }
        assert!(Instant::now() < fim, "nenhuma página na lista de alvos");
        thread::sleep(Duration::from_millis(100));
    };

    let (tx, eventos) = mpsc::channel();
    let s = Sessao::ligar_alvo(&pagina, tx).unwrap();
    s.enviar("Runtime.enable", json!({}), PRAZO).unwrap();
    let r = s
        .enviar(
            "Runtime.evaluate",
            json!({"expression": "1+1", "returnByValue": true}),
            PRAZO,
        )
        .unwrap();
    assert_eq!(r["result"]["value"], 2, "{r}");

    s.enviar("Runtime.addBinding", json!({"name": "__telas_star"}), PRAZO)
        .unwrap();
    s.enviar(
        "Runtime.evaluate",
        json!({"expression": "__telas_star(JSON.stringify({ola: 'star'}))"}),
        PRAZO,
    )
    .unwrap();
    let fim = Instant::now() + PRAZO;
    let chamada = loop {
        let resta = fim.saturating_duration_since(Instant::now());
        let e = eventos
            .recv_timeout(resta)
            .expect("não chegou Runtime.bindingCalled");
        if e.metodo == "Runtime.bindingCalled" {
            break e;
        }
    };
    assert_eq!(chamada.params["name"], "__telas_star");
    assert_eq!(chamada.params["payload"], r#"{"ola":"star"}"#);

    // Método fora da lista não chega ao Chrome.
    assert!(s.enviar("Browser.close", json!({}), PRAZO).is_err());

    s.fechar();
    assert!(!s.aberta());
}
