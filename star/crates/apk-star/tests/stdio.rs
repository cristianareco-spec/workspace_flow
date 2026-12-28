//! Testes do `apk-star --stdio` rodando o binário de verdade.

mod comum;

use std::time::{Duration, Instant};

use comum::{
    BINARIO, Pasta, Servidor, adb_falso, alvo_enxurrada, alvo_falso, alvo_mudo, apk_de_exemplo,
    porta_fechada,
};
use serde_json::{Value, json};

const LISTA: &str = "emulator-5554          device product:sdk_gphone64 model:sdk_gphone64_x86_64 device:emu64x transport_id:1\n\
                     R58M123                unauthorized usb:1-1 transport_id:2\n";

fn erro(v: &Value) -> (&str, &str) {
    assert_eq!(v["ok"], false, "esperava erro: {v}");
    (
        v["erro"]["codigo"].as_str().unwrap_or(""),
        v["erro"]["detalhe"].as_str().unwrap_or(""),
    )
}

#[test]
fn versao() {
    let mut s = Servidor::abrir();
    let v = s.pedir("versao", json!({}));
    assert_eq!(v["ok"], true);
    assert_eq!(v["resultado"]["versao"], env!("CARGO_PKG_VERSION"));
    assert_eq!(v["resultado"]["protocolo"], 1);
    // id em texto volta igual; sem params também vale
    s.enviar(r#"{"id":"abc","metodo":"versao"}"#);
    let v = s.esperar(|v| v["id"] == "abc");
    assert_eq!(v["ok"], true);
}

#[test]
fn apk_ler_de_fixture() {
    let pasta = Pasta::nova("ler");
    let apk = apk_de_exemplo(&pasta);
    let mut s = Servidor::abrir();
    let v = s.pedir("apk.ler", json!({"caminho": apk.to_str().unwrap()}));
    assert_eq!(v["ok"], true, "{v}");
    let r = &v["resultado"];
    assert_eq!(r["pacote"], "com.exemplo.estrela");
    assert_eq!(r["rotulo"], "Estrela");
    assert_eq!(r["versao_codigo"], 7);
    assert_eq!(r["versao_nome"], "1.7");
    assert_eq!(r["sdk_min"], 24);
    assert_eq!(r["sdk_alvo"], 34);
    assert_eq!(r["atividade_inicial"], "com.exemplo.estrela.Principal");
    assert_eq!(r["permissoes"], json!(["android.permission.INTERNET"]));
    assert_eq!(r["abis"], json!(["arm64-v8a"]));
    assert_eq!(r["assinaturas"]["v2"], true);
    assert_eq!(r["icone"]["tipo"], "png");
    assert!(
        r["icone"]["bytes_base64"]
            .as_str()
            .is_some_and(|b| !b.is_empty())
    );
    assert_eq!(r["sha256"].as_str().map(str::len), Some(64));
    let tamanho = std::fs::metadata(&apk).unwrap().len();
    assert_eq!(r["tamanho_bytes"], tamanho);
}

#[test]
fn apk_ler_com_erros() {
    let pasta = Pasta::nova("ler-erro");
    let mut s = Servidor::abrir();
    // não existe
    let v = s.pedir(
        "apk.ler",
        json!({"caminho": pasta.caminho("nada.apk").to_str().unwrap()}),
    );
    assert_eq!(erro(&v), ("apk", "io"));
    // pasta
    let v = s.pedir("apk.ler", json!({"caminho": pasta.0.to_str().unwrap()}));
    assert_eq!(erro(&v), ("apk", "nao_e_arquivo"));
    // lixo
    let lixo = pasta.caminho("lixo.apk");
    std::fs::write(&lixo, b"isto nao e um zip").unwrap();
    let v = s.pedir("apk.ler", json!({"caminho": lixo.to_str().unwrap()}));
    assert_eq!(erro(&v).0, "apk");
}

#[test]
fn metodo_desconhecido() {
    let mut s = Servidor::abrir();
    let v = s.pedir("apk.apagar", json!({}));
    assert_eq!(erro(&v).0, "desconhecido");
    assert!(
        v["erro"]["mensagem"]
            .as_str()
            .unwrap()
            .contains("apk.apagar")
    );
}

#[test]
fn linha_que_nao_e_json() {
    let mut s = Servidor::abrir();
    s.enviar("isto não é json");
    let v = s.receber();
    assert_eq!(v["id"], Value::Null);
    assert_eq!(erro(&v).0, "json");
    s.enviar_bytes(b"\xff\xfe\x00\n");
    assert_eq!(erro(&s.receber()).0, "json");
    s.enviar("[1,2,3]");
    assert_eq!(erro(&s.receber()).0, "requisicao");
    s.enviar(r#"{"metodo":"versao"}"#);
    assert_eq!(erro(&s.receber()).0, "requisicao");
    // e o servidor continua de pé
    assert_eq!(s.pedir("versao", json!({}))["ok"], true);
}

#[test]
fn erros_de_parametro() {
    let mut s = Servidor::abrir();
    let casos = [
        ("apk.ler", json!({})),
        ("apk.ler", json!({"caminho": 42})),
        ("adb.aparelhos", json!({"porta": 0})),
        ("adb.aparelhos", json!({"porta": "5037"})),
        ("adb.aparelhos", json!({"porta": 99999})),
        (
            "adb.abrir",
            json!({"serial": "emulator-5554", "pacote": "com.x;reboot"}),
        ),
        ("adb.abrir", json!({"serial": "a;b", "pacote": "com.x.y"})),
        ("adb.instalar", json!({"serial": "emulator-5554"})),
        (
            "adb.encaminhar",
            json!({"serial": "e", "soquete": "tcp:9222"}),
        ),
        (
            "adb.desencaminhar",
            json!({"serial": "e", "porta_local": -3}),
        ),
        ("cdp.alvos", json!({})),
        ("cdp.ligar", json!({"ws": 1})),
        ("cdp.enviar", json!({"sessao": "s1"})),
    ];
    for (metodo, params) in casos {
        let v = s.pedir(metodo, params.clone());
        assert_eq!(erro(&v).0, "parametro", "{metodo} {params}: {v}");
    }
    // params que não é objeto
    s.enviar(r#"{"id":5,"metodo":"versao","params":[1]}"#);
    let v = s.esperar(|v| v["id"] == 5);
    assert_eq!(erro(&v).0, "parametro");
    // sessão que não existe
    let v = s.pedir(
        "cdp.enviar",
        json!({"sessao": "s77", "metodo": "Runtime.enable"}),
    );
    assert_eq!(erro(&v), ("cdp", "cdp.sessao_desconhecida"));
}

#[test]
fn linha_grande_demais() {
    let mut s = Servidor::abrir();
    let mut grande = vec![b'a'; 16 * 1024 * 1024 + 1];
    grande.push(b'\n');
    s.enviar_bytes(&grande);
    let v = s.receber();
    assert_eq!(v["id"], Value::Null);
    assert_eq!(erro(&v).0, "linha_grande");
    // a linha seguinte é atendida normalmente
    assert_eq!(s.pedir("versao", json!({}))["ok"], true);
}

#[test]
fn fim_da_entrada_sai_com_zero() {
    let mut s = Servidor::abrir();
    assert_eq!(s.pedir("versao", json!({}))["ok"], true);
    s.fechar_entrada();
    let status = s.esperar_fim(Duration::from_secs(10)).expect("não saiu");
    assert!(status.success(), "{status:?}");
}

#[test]
fn adb_aparelhos_com_servidor_falso() {
    let porta = adb_falso(LISTA, Duration::ZERO);
    let mut s = Servidor::abrir();
    let v = s.pedir("adb.aparelhos", json!({"porta": porta}));
    assert_eq!(v["ok"], true, "{v}");
    let lista = v["resultado"].as_array().unwrap();
    assert_eq!(lista.len(), 2);
    assert_eq!(lista[0]["serial"], "emulator-5554");
    assert_eq!(lista[0]["estado"], "device");
    assert_eq!(lista[0]["modelo"], "sdk_gphone64_x86_64");
    assert_eq!(lista[1]["estado"], "unauthorized");
}

#[test]
fn adb_sem_servidor() {
    let mut s = Servidor::abrir();
    let v = s.pedir("adb.aparelhos", json!({"porta": porta_fechada()}));
    assert_eq!(erro(&v), ("adb", "adb_sem_servidor"));
    assert_eq!(v["erro"]["dados"]["tipo"], "sem_servidor");
}

#[test]
fn respostas_saem_na_ordem_em_que_terminam() {
    let porta = adb_falso(LISTA, Duration::from_millis(800));
    let mut s = Servidor::abrir();
    s.enviar(&json!({"id": 1, "metodo": "adb.aparelhos", "params": {"porta": porta}}).to_string());
    s.enviar(r#"{"id":2,"metodo":"versao"}"#);
    let inicio = Instant::now();
    let primeira = s.receber();
    assert_eq!(primeira["id"], 2, "versao devia sair antes: {primeira}");
    let segunda = s.receber();
    assert_eq!(segunda["id"], 1);
    assert_eq!(segunda["ok"], true);
    assert!(inicio.elapsed() >= Duration::from_millis(500));
}

#[test]
fn cdp_ligar_fora_de_casa_recusado() {
    let mut s = Servidor::abrir();
    for ws in [
        "ws://example.com:9222/devtools/page/1",
        "ws://10.0.0.2:9222/devtools/page/1",
        "wss://127.0.0.1:9222/devtools/page/1",
        "ws://127.0.0.1:9222@evil.com/x",
    ] {
        let v = s.pedir("cdp.ligar", json!({ "ws": ws }));
        assert_eq!(erro(&v), ("cdp", "cdp.endereco_recusado"), "{ws}: {v}");
    }
}

#[test]
fn cdp_sessao_completa() {
    let porta = alvo_falso();
    let mut s = Servidor::abrir();
    s.enviar(
        &json!({"id": 1, "metodo": "cdp.ligar",
                "params": {"ws": format!("ws://127.0.0.1:{porta}/devtools/page/1")}})
        .to_string(),
    );
    // a resposta do ligar sai antes de qualquer aviso da sessão
    let v = s.receber();
    assert_eq!(v["id"], 1, "{v}");
    assert_eq!(v["ok"], true, "{v}");
    let sessao = v["resultado"]["sessao"].as_str().unwrap().to_string();

    let ev = s.aviso("cdp.evento");
    assert_eq!(ev["dados"]["sessao"], sessao.as_str());
    assert_eq!(ev["dados"]["metodo"], "Page.loadEventFired");
    assert_eq!(ev["dados"]["params"]["timestamp"], 1.5);

    let v = s.pedir(
        "cdp.enviar",
        json!({"sessao": sessao, "metodo": "Runtime.evaluate",
               "params": {"expression": "1+1"}, "prazo_ms": 5000}),
    );
    assert_eq!(v["ok"], true, "{v}");
    assert_eq!(v["resultado"]["result"]["value"], 2);
    let ev = s.aviso("cdp.evento");
    assert_eq!(ev["dados"]["metodo"], "Runtime.consoleAPICalled");

    let v = s.pedir(
        "cdp.enviar",
        json!({"sessao": sessao, "metodo": "Browser.close"}),
    );
    assert_eq!(erro(&v), ("cdp", "cdp.metodo_recusado"));
    let v = s.pedir(
        "cdp.enviar",
        json!({"sessao": sessao, "metodo": "Page.navigate", "params": {"url": "https://evil.com/"}}),
    );
    assert_eq!(erro(&v), ("cdp", "cdp.navegacao_recusada"));

    let v = s.pedir("cdp.desligar", json!({"sessao": sessao}));
    assert_eq!(v["ok"], true, "{v}");
    let fim = s.aviso("cdp.fechou");
    assert_eq!(fim["dados"]["sessao"], sessao.as_str());

    let v = s.pedir(
        "cdp.enviar",
        json!({"sessao": sessao, "metodo": "Runtime.enable"}),
    );
    assert_eq!(erro(&v), ("cdp", "cdp.sessao_desconhecida"));
}

#[test]
fn cdp_alvo_que_fecha_sozinho() {
    let porta = alvo_falso();
    let mut s = Servidor::abrir();
    let v = s.pedir(
        "cdp.ligar",
        json!({"ws": format!("ws://localhost:{porta}/devtools/page/9")}),
    );
    let sessao = v["resultado"]["sessao"].as_str().unwrap().to_string();
    let v = s.pedir(
        "cdp.enviar",
        json!({"sessao": sessao, "metodo": "Log.enable", "prazo_ms": 3000}),
    );
    assert_eq!(erro(&v).0, "cdp");
    let fim = s.aviso("cdp.fechou");
    assert_eq!(fim["dados"]["sessao"], sessao.as_str());
    // a sessão saiu do registro
    let v = s.pedir("cdp.desligar", json!({"sessao": sessao}));
    assert_eq!(erro(&v), ("cdp", "cdp.sessao_desconhecida"));
}

#[test]
fn fim_da_entrada_fecha_sessoes() {
    let porta = alvo_falso();
    let mut s = Servidor::abrir();
    let v = s.pedir(
        "cdp.ligar",
        json!({"ws": format!("ws://127.0.0.1:{porta}/devtools/page/1")}),
    );
    let sessao = v["resultado"]["sessao"].as_str().unwrap().to_string();
    s.fechar_entrada();
    let status = s.esperar_fim(Duration::from_secs(10)).expect("não saiu");
    assert!(status.success(), "{status:?}");
    let restantes = s.restantes();
    assert!(
        restantes
            .iter()
            .any(|l| l["aviso"] == "cdp.fechou" && l["dados"]["sessao"] == sessao.as_str()),
        "{restantes:?}"
    );
}

fn ligar(s: &mut Servidor, porta: u16) -> String {
    let v = s.pedir(
        "cdp.ligar",
        json!({"ws": format!("ws://127.0.0.1:{porta}/devtools/page/1")}),
    );
    assert_eq!(v["ok"], true, "{v}");
    v["resultado"]["sessao"].as_str().unwrap().to_string()
}

#[test]
fn comandos_cdp_sem_resposta_nao_travam_a_leitura() {
    let porta = alvo_mudo();
    let mut s = Servidor::abrir();
    let sessao = ligar(&mut s, porta);
    // mais comandos presos do que o limite geral de 64
    for i in 0..100 {
        s.enviar(
            &json!({"id": format!("e{i}"), "metodo": "cdp.enviar",
                    "params": {"sessao": sessao, "metodo": "DOM.getDocument", "prazo_ms": 300_000}})
            .to_string(),
        );
    }
    let inicio = Instant::now();
    let v = s.pedir("versao", json!({}));
    assert_eq!(v["ok"], true, "{v}");
    // desligar solta as esperas, que respondem com sessão fechada
    let v = s.pedir("cdp.desligar", json!({"sessao": sessao}));
    assert_eq!(v["ok"], true, "{v}");
    for i in 0..100 {
        let id = format!("e{i}");
        let v = s.esperar(|v| v["id"] == id.as_str());
        assert_eq!(v["ok"], false, "{v}");
    }
    assert!(inicio.elapsed() < Duration::from_secs(10));
    s.fechar_entrada();
    let status = s.esperar_fim(Duration::from_secs(10)).expect("não saiu");
    assert!(status.success());
}

#[test]
fn fim_da_entrada_sai_mesmo_com_alvo_que_nao_para_de_falar() {
    let porta = alvo_enxurrada("Log.entryAdded", 100, Duration::from_millis(2));
    let mut s = Servidor::abrir();
    let sessao = ligar(&mut s, porta);
    s.aviso("cdp.evento");
    // desligar responde no prazo, mesmo sem resposta ao Close
    let inicio = Instant::now();
    let v = s.pedir("cdp.desligar", json!({"sessao": sessao}));
    assert_eq!(v["ok"], true, "{v}");
    assert!(inicio.elapsed() < Duration::from_secs(5));
    s.aviso("cdp.fechou");
    // e com outra sessão aberta, o fim do stdin encerra o processo com 0
    let porta = alvo_enxurrada("Log.entryAdded", 100, Duration::from_millis(2));
    ligar(&mut s, porta);
    s.fechar_entrada();
    let status = s.esperar_fim(Duration::from_secs(10)).expect("não saiu");
    assert!(status.success(), "{status:?}");
}

/// Memória residente do processo, em KiB (Linux).
#[cfg(target_os = "linux")]
fn rss_kib(pid: u32) -> u64 {
    let status = std::fs::read_to_string(format!("/proc/{pid}/status")).unwrap();
    status
        .lines()
        .find_map(|l| l.strip_prefix("VmRSS:"))
        .and_then(|v| v.split_whitespace().next())
        .and_then(|n| n.parse().ok())
        .unwrap()
}

#[cfg(target_os = "linux")]
#[test]
fn saida_parada_nao_acumula_eventos_na_memoria() {
    use std::io::{BufRead, BufReader, Write};
    use std::process::{Command, Stdio};
    let porta = alvo_enxurrada("Page.screencastFrame", 1 << 20, Duration::ZERO);
    let mut filho = Command::new(BINARIO)
        .arg("--stdio")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let mut entrada = filho.stdin.take().unwrap();
    let mut saida = BufReader::new(filho.stdout.take().unwrap());
    let ligar = json!({"id": 1, "metodo": "cdp.ligar",
                       "params": {"ws": format!("ws://127.0.0.1:{porta}/x")}});
    writeln!(entrada, "{ligar}").unwrap();
    let mut linha = String::new();
    saida.read_line(&mut linha).unwrap();
    assert!(linha.contains("\"ok\":true"), "{linha}");
    // ninguém lê mais o stdout: os eventos têm de parar na fila limitada
    std::thread::sleep(Duration::from_secs(3));
    let rss = rss_kib(filho.id());
    let _ = filho.kill();
    let _ = filho.wait();
    assert!(rss < 400 * 1024, "memória cresceu demais: {rss} KiB");
}
