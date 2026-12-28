//! Testes da `Sessao` contra um servidor WebSocket falso (tungstenite) numa thread.

use std::net::{TcpListener, TcpStream};
use std::sync::mpsc::{self, Receiver, Sender};
use std::thread;
use std::time::{Duration, Instant};

use serde_json::{Value, json};
use star_cdp::{Alvo, ErroCdp, Evento, Sessao};
use tungstenite::{Message, WebSocket};

const PRAZO: Duration = Duration::from_secs(5);

/// Sobe um servidor WebSocket falso em 127.0.0.1:0. Devolve a porta e o canal com cada
/// método que o servidor recebeu.
///
/// Comportamento por método:
/// - `Runtime.evaluate`: manda um evento `Runtime.consoleAPICalled` e responde valor 2;
/// - `Page.enable`: responde com `error`;
/// - `DOM.getDocument`: não responde (para testar o prazo);
/// - `Log.enable`: fecha a conexão sem responder;
/// - `Page.navigate`: responde `{"frameId": "f"}`;
/// - o resto: responde `{}`.
fn servidor_falso() -> (u16, Receiver<String>) {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        let Ok((conexao, _)) = ouvinte.accept() else {
            return;
        };
        let Ok(mut ws) = tungstenite::accept(conexao) else {
            return;
        };
        atender(&mut ws, &tx);
    });
    (porta, rx)
}

fn atender(ws: &mut WebSocket<TcpStream>, tx: &Sender<String>) {
    loop {
        let msg = match ws.read() {
            Ok(Message::Text(t)) => t,
            Ok(Message::Close(_)) => continue,
            Ok(_) => continue,
            Err(_) => return,
        };
        let v: Value = serde_json::from_str(msg.as_str()).unwrap();
        let id = v["id"].as_u64().unwrap();
        let metodo = v["method"].as_str().unwrap().to_string();
        let _ = tx.send(metodo.clone());
        let resposta = match metodo.as_str() {
            "Runtime.evaluate" => {
                // Lixo e resposta com id que ninguém espera não podem atrapalhar.
                let _ = ws.send(Message::text("isto não é json"));
                let _ = ws.send(Message::text(r#"{"id":999999,"result":{}}"#));
                let _ = ws.send(Message::text(
                    json!({"method": "Runtime.consoleAPICalled", "params": {"type": "log"}})
                        .to_string(),
                ));
                json!({"id": id, "result": {"result": {"type": "number", "value": 2}}})
            }
            "Page.enable" => {
                json!({"id": id, "error": {"code": -32000, "message": "não deu"}})
            }
            "DOM.getDocument" => continue,
            "Log.enable" => {
                let _ = ws.close(None);
                let _ = ws.flush();
                // Deixa o cliente responder o Close e encerra.
                let fim = Instant::now() + Duration::from_secs(2);
                while Instant::now() < fim {
                    if ws.read().is_err() {
                        break;
                    }
                }
                return;
            }
            "Page.navigate" => json!({"id": id, "result": {"frameId": "f"}}),
            _ => json!({"id": id, "result": {}}),
        };
        if ws.send(Message::text(resposta.to_string())).is_err() {
            return;
        }
    }
}

fn esperar_evento(rx: &Receiver<Evento>, metodo: &str) -> Evento {
    let fim = Instant::now() + PRAZO;
    loop {
        let resta = fim.saturating_duration_since(Instant::now());
        let e = rx
            .recv_timeout(resta)
            .unwrap_or_else(|_| panic!("não chegou o evento {metodo}"));
        if e.metodo == metodo {
            return e;
        }
    }
}

#[test]
fn responde_por_id_e_entrega_eventos() {
    let (porta, recebidos) = servidor_falso();
    let (tx, eventos) = mpsc::channel();
    let s = Sessao::ligar(&format!("ws://127.0.0.1:{porta}/devtools/page/X"), tx).unwrap();
    assert!(s.aberta());

    let r = s
        .enviar(
            "Runtime.evaluate",
            json!({"expression": "1+1", "returnByValue": true}),
            PRAZO,
        )
        .unwrap();
    assert_eq!(r["result"]["value"], 2);
    let e = esperar_evento(&eventos, "Runtime.consoleAPICalled");
    assert_eq!(e.params["type"], "log");

    // params null vira {}.
    assert_eq!(
        s.enviar("Runtime.enable", Value::Null, PRAZO).unwrap(),
        json!({})
    );

    // Erro do navegador.
    let erro = s.enviar("Page.enable", json!({}), PRAZO).unwrap_err();
    assert!(
        matches!(erro, ErroCdp::Protocolo { codigo: -32000, ref mensagem } if mensagem == "não deu"),
        "{erro:?}"
    );

    // Várias threads ao mesmo tempo: cada uma recebe a própria resposta.
    let s = std::sync::Arc::new(s);
    let fios: Vec<_> = (0..8)
        .map(|_| {
            let s = s.clone();
            thread::spawn(move || {
                for _ in 0..10 {
                    let r = s
                        .enviar("Runtime.evaluate", json!({"expression": "1+1"}), PRAZO)
                        .unwrap();
                    assert_eq!(r["result"]["value"], 2);
                }
            })
        })
        .collect();
    for f in fios {
        f.join().unwrap();
    }

    let vistos: Vec<String> = recebidos.try_iter().collect();
    assert_eq!(vistos[0], "Runtime.evaluate");
    assert_eq!(vistos.len(), 3 + 80);

    s.fechar();
    assert!(!s.aberta());
    assert!(esperar_evento(&eventos, star_cdp::EVENTO_FECHOU).fechou());
    assert!(matches!(
        s.enviar("Runtime.enable", json!({}), PRAZO),
        Err(ErroCdp::Fechada)
    ));
    s.fechar(); // de novo não quebra
}

#[test]
fn metodo_fora_da_lista_nao_sai() {
    let (porta, recebidos) = servidor_falso();
    let (tx, _eventos) = mpsc::channel();
    let s = Sessao::ligar(&format!("ws://localhost:{porta}/devtools/page/X"), tx).unwrap();
    for metodo in [
        "Network.enable",
        "Runtime.compileScript",
        "Browser.close",
        "Target.createTarget",
        "Page.setDownloadBehavior",
        "runtime.evaluate",
        "Runtime.evaluate ",
        "",
    ] {
        let e = s.enviar(metodo, json!({}), PRAZO).unwrap_err();
        assert!(matches!(e, ErroCdp::MetodoRecusado(_)), "{metodo}: {e:?}");
    }
    let e = s.enviar("Runtime.evaluate", json!([1]), PRAZO).unwrap_err();
    assert!(matches!(e, ErroCdp::ParametrosInvalidos(_)));
    let e = s.enviar("Page.navigate", json!({}), PRAZO).unwrap_err();
    assert!(matches!(e, ErroCdp::ParametrosInvalidos(_)));

    // Navegação: local passa; outro host, javascript: e file: não.
    s.enviar(
        "Page.navigate",
        json!({"url": "http://127.0.0.1:8000/"}),
        PRAZO,
    )
    .unwrap();
    for url in [
        "https://exemplo.com/",
        "javascript:alert(1)",
        "file:///etc/passwd",
        "http://127.0.0.1.evil.com/",
    ] {
        let e = s
            .enviar("Page.navigate", json!({"url": url}), PRAZO)
            .unwrap_err();
        assert!(matches!(e, ErroCdp::NavegacaoRecusada(_)), "{url}: {e:?}");
    }
    // Só o Page.navigate local chegou ao servidor.
    s.enviar("Runtime.enable", json!({}), PRAZO).unwrap();
    let vistos: Vec<String> = recebidos.try_iter().collect();
    assert_eq!(vistos, ["Page.navigate", "Runtime.enable"]);
}

#[test]
fn navegacao_na_mesma_origem_do_alvo() {
    let (porta, recebidos) = servidor_falso();
    let (tx, _eventos) = mpsc::channel();
    let alvo = Alvo {
        id: "X".into(),
        tipo: "page".into(),
        titulo: "t".into(),
        url: "https://app.exemplo.com/inicio".into(),
        ws: Some(format!("ws://127.0.0.1:{porta}/devtools/page/X")),
    };
    let s = Sessao::ligar_alvo(&alvo, tx).unwrap();
    s.enviar(
        "Page.navigate",
        json!({"url": "https://app.exemplo.com/outra?x=1"}),
        PRAZO,
    )
    .unwrap();
    let e = s
        .enviar(
            "Page.navigate",
            json!({"url": "https://exemplo.com/"}),
            PRAZO,
        )
        .unwrap_err();
    assert!(matches!(e, ErroCdp::NavegacaoRecusada(_)));
    assert_eq!(recebidos.recv_timeout(PRAZO).unwrap(), "Page.navigate");

    let sem_ws = Alvo { ws: None, ..alvo };
    let (tx, _e) = mpsc::channel();
    assert!(matches!(
        Sessao::ligar_alvo(&sem_ws, tx),
        Err(ErroCdp::EnderecoRecusado(_))
    ));
}

#[test]
fn prazo_acaba_e_resposta_atrasada_e_ignorada() {
    let (porta, _recebidos) = servidor_falso();
    let (tx, _eventos) = mpsc::channel();
    let s = Sessao::ligar(&format!("ws://127.0.0.1:{porta}/x"), tx).unwrap();
    let antes = Instant::now();
    let e = s
        .enviar("DOM.getDocument", json!({}), Duration::from_millis(200))
        .unwrap_err();
    assert!(matches!(e, ErroCdp::Prazo), "{e:?}");
    assert!(antes.elapsed() >= Duration::from_millis(200));
    assert!(antes.elapsed() < Duration::from_secs(3));
    // A sessão continua boa.
    assert_eq!(
        s.enviar("Runtime.enable", json!({}), PRAZO).unwrap(),
        json!({})
    );
}

#[test]
fn servidor_fecha_e_avisa() {
    let (porta, _recebidos) = servidor_falso();
    let (tx, eventos) = mpsc::channel();
    let s = Sessao::ligar(&format!("ws://127.0.0.1:{porta}/x"), tx).unwrap();
    // Um pedido pendente recebe Fechada quando o outro lado fecha.
    let e = s.enviar("Log.enable", json!({}), PRAZO).unwrap_err();
    assert!(matches!(e, ErroCdp::Fechada), "{e:?}");
    let fim = esperar_evento(&eventos, "__fechou");
    assert!(
        fim.params["motivo"]
            .as_str()
            .unwrap()
            .contains("outro lado")
    );
    assert!(!s.aberta());
    // Só um aviso de fechamento.
    drop(s);
    assert!(eventos.try_iter().all(|e| !e.fechou()));
}

#[test]
fn drop_fecha_a_conexao() {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    let (tx_fim, rx_fim) = mpsc::channel();
    thread::spawn(move || {
        let (conexao, _) = ouvinte.accept().unwrap();
        let mut ws = tungstenite::accept(conexao).unwrap();
        let mut recebeu_close = false;
        loop {
            match ws.read() {
                Ok(Message::Close(_)) => recebeu_close = true,
                Ok(_) => {}
                Err(_) => break,
            }
        }
        let _ = tx_fim.send(recebeu_close);
    });
    let (tx, eventos) = mpsc::channel();
    let s = Sessao::ligar(&format!("ws://127.0.0.1:{porta}/x"), tx).unwrap();
    let antes = Instant::now();
    drop(s);
    assert!(antes.elapsed() < Duration::from_secs(3));
    assert!(rx_fim.recv_timeout(PRAZO).unwrap(), "faltou o Close");
    assert!(eventos.recv_timeout(PRAZO).unwrap().fechou());
}

#[test]
fn enderecos_recusados_nem_conectam() {
    for url in [
        "ws://example.com:9222/devtools/page/X",
        "wss://127.0.0.1:9222/devtools/page/X",
        "ws://user@127.0.0.1:9222/x",
        "ws://127.0.0.1:9222@example.com:80/x",
        "ws://10.0.0.1:9222/x",
        "ws://[::1]:9222/x",
        "ws://127.0.0.1/x",
        "http://127.0.0.1:9222/x",
    ] {
        let (tx, _e) = mpsc::channel();
        let r = Sessao::ligar(url, tx);
        assert!(
            matches!(r, Err(ErroCdp::EnderecoRecusado(_))),
            "{url}: {r:?}"
        );
    }
}

#[test]
fn servidor_que_nao_e_websocket() {
    // Aceita a conexão e responde HTTP comum: o aperto de mão falha sem pânico.
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    thread::spawn(move || {
        use std::io::{Read, Write};
        let (mut c, _) = ouvinte.accept().unwrap();
        let mut buf = [0u8; 4096];
        let _ = c.read(&mut buf);
        let _ = c.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n");
    });
    let (tx, _e) = mpsc::channel();
    let r = Sessao::ligar(&format!("ws://127.0.0.1:{porta}/x"), tx);
    assert!(matches!(r, Err(ErroCdp::WebSocket(_))), "{r:?}");
}

#[test]
fn porta_fechada_da_erro_de_conexao() {
    let porta = {
        let o = TcpListener::bind("127.0.0.1:0").unwrap();
        o.local_addr().unwrap().port()
    };
    let (tx, _e) = mpsc::channel();
    let r = Sessao::ligar(&format!("ws://127.0.0.1:{porta}/x"), tx);
    assert!(matches!(r, Err(ErroCdp::Conexao { .. })), "{r:?}");
}

/// Servidor que, depois do aperto de mão, roda `f` com o soquete cru e nunca lê nada.
fn servidor_que_nao_le<F>(f: F) -> u16
where
    F: FnOnce(TcpStream) + Send + 'static,
{
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    thread::spawn(move || {
        let Ok((conexao, _)) = ouvinte.accept() else {
            return;
        };
        let Ok(ws) = tungstenite::accept(conexao) else {
            return;
        };
        f(ws.into_inner());
    });
    porta
}

/// Quadro de texto do servidor (sem máscara), com tamanho de 64 bits.
fn cabecalho_texto(tamanho: u64) -> Vec<u8> {
    let mut v = vec![0x81, 127];
    v.extend_from_slice(&tamanho.to_be_bytes());
    v
}

#[test]
fn fechar_tem_prazo_com_eventos_sem_parar() {
    // manda um evento a cada 2 ms e nunca responde ao Close
    let porta = servidor_que_nao_le(|mut s| {
        use std::io::Write;
        let texto =
            json!({"method": "Log.entryAdded", "params": {"entry": {"text": "x"}}}).to_string();
        let mut quadro = vec![0x81, u8::try_from(texto.len()).unwrap()];
        quadro.extend_from_slice(texto.as_bytes());
        let fim = Instant::now() + Duration::from_secs(30);
        while Instant::now() < fim && s.write_all(&quadro).is_ok() {
            thread::sleep(Duration::from_millis(2));
        }
    });
    let (tx, eventos) = mpsc::channel();
    let s = Sessao::ligar(&format!("ws://127.0.0.1:{porta}/x"), tx).unwrap();
    esperar_evento(&eventos, "Log.entryAdded");
    let antes = Instant::now();
    s.fechar();
    let levou = antes.elapsed();
    assert!(levou < Duration::from_secs(3), "fechar levou {levou:?}");
    assert!(!s.aberta());
    // depois do aviso de fechamento, nada mais chega
    let resto: Vec<Evento> = eventos.try_iter().collect();
    let pos = resto.iter().position(Evento::fechou).expect("aviso de fim");
    assert_eq!(pos, resto.len() - 1);
}

#[test]
fn fechar_solta_leitura_de_mensagem_que_chega_aos_poucos() {
    // anuncia 10 MB e manda 1 byte a cada 2 ms: `read` nunca fica sem dados
    let porta = servidor_que_nao_le(|mut s| {
        use std::io::Write;
        if s.write_all(&cabecalho_texto(10_000_000)).is_err() {
            return;
        }
        let fim = Instant::now() + Duration::from_secs(30);
        while Instant::now() < fim && s.write_all(b"a").is_ok() {
            thread::sleep(Duration::from_millis(2));
        }
    });
    let (tx, eventos) = mpsc::channel();
    let s = Sessao::ligar(&format!("ws://127.0.0.1:{porta}/x"), tx).unwrap();
    thread::sleep(Duration::from_millis(100));
    let antes = Instant::now();
    drop(s);
    let levou = antes.elapsed();
    assert!(levou < Duration::from_secs(3), "drop levou {levou:?}");
    assert!(eventos.recv_timeout(PRAZO).unwrap().fechou());
}

#[test]
fn fila_limitada_segura_a_leitura_e_fecha_no_prazo() {
    // eventos de 64 KiB sem parar; ninguém consome a fila de 4
    let porta = servidor_que_nao_le(|mut s| {
        use std::io::Write;
        let texto =
            json!({"method": "Page.screencastFrame", "params": {"data": "x".repeat(65536)}})
                .to_string();
        let mut quadro = cabecalho_texto(u64::try_from(texto.len()).unwrap());
        quadro.extend_from_slice(texto.as_bytes());
        let fim = Instant::now() + Duration::from_secs(30);
        while Instant::now() < fim && s.write_all(&quadro).is_ok() {}
    });
    let (tx, eventos) = mpsc::sync_channel(4);
    let s = Sessao::ligar_com_fila(&format!("ws://127.0.0.1:{porta}/x"), None, tx).unwrap();
    thread::sleep(Duration::from_millis(300));
    // a sessão continua viva, mas parou de ler: só a fila (4) ficou guardada
    assert!(s.aberta());
    let antes = Instant::now();
    s.fechar();
    let levou = antes.elapsed();
    assert!(levou < Duration::from_secs(3), "fechar levou {levou:?}");
    let recebidos: Vec<Evento> = eventos.try_iter().collect();
    assert!(recebidos.len() <= 5, "{} eventos", recebidos.len());
    assert!(
        recebidos
            .iter()
            .filter(|e| !e.fechou())
            .all(|e| e.metodo == "Page.screencastFrame")
    );
}
