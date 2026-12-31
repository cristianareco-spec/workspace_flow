//! `alvos` e `versao` contra um servidor HTTP falso em 127.0.0.1:0.

use std::io::{Read, Write};
use std::net::TcpListener;
use std::thread;
use std::time::{Duration, Instant};

use star_cdp::{ErroCdp, alvos, versao};

/// Sobe um servidor que lê o pedido, guarda e responde `resposta` (bytes brutos).
fn servidor(resposta: Vec<u8>) -> (u16, thread::JoinHandle<String>) {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    let fio = thread::spawn(move || {
        let (mut c, _) = ouvinte.accept().unwrap();
        let mut pedido = Vec::new();
        let mut buf = [0u8; 1024];
        while !pedido.ends_with(b"\r\n\r\n") {
            let n = c.read(&mut buf).unwrap();
            if n == 0 {
                break;
            }
            pedido.extend_from_slice(&buf[..n]);
        }
        let _ = c.write_all(&resposta);
        String::from_utf8(pedido).unwrap()
    });
    (porta, fio)
}

const LISTA: &str = r#"[{"id":"P1","type":"page","title":"Início","url":"https://a.com/","webSocketDebuggerUrl":"ws://127.0.0.1:1/devtools/page/P1"}]"#;

#[test]
fn lista_com_content_length() {
    let resposta = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\n\r\n{LISTA}",
        LISTA.len()
    );
    let (porta, fio) = servidor(resposta.into_bytes());
    let a = alvos(porta).unwrap();
    assert_eq!(a.len(), 1);
    assert_eq!(a[0].id, "P1");
    assert_eq!(a[0].titulo, "Início");
    let pedido = fio.join().unwrap();
    assert!(pedido.starts_with("GET /json/list HTTP/1.1\r\n"));
    assert!(pedido.contains(&format!("Host: 127.0.0.1:{porta}\r\n")));
    assert!(pedido.contains("Connection: close\r\n"));
}

#[test]
fn lista_chunked() {
    let (a, b) = LISTA.split_at(10);
    let resposta = format!(
        "HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n{:x}\r\n{a}\r\n{:X}\r\n{b}\r\n0\r\n\r\n",
        a.len(),
        b.len()
    );
    let (porta, _fio) = servidor(resposta.into_bytes());
    assert_eq!(alvos(porta).unwrap()[0].url, "https://a.com/");
}

#[test]
fn versao_ate_o_fim() {
    let resposta =
        "HTTP/1.1 200 OK\r\n\r\n{\"Browser\":\"Chrome/140\",\"Protocol-Version\":\"1.3\"}";
    let (porta, fio) = servidor(resposta.as_bytes().to_vec());
    let v = versao(porta).unwrap();
    assert_eq!(v.navegador, "Chrome/140");
    assert!(
        fio.join()
            .unwrap()
            .starts_with("GET /json/version HTTP/1.1\r\n")
    );
}

#[test]
fn resposta_grande_demais() {
    let mut resposta = b"HTTP/1.1 200 OK\r\n\r\n[".to_vec();
    resposta.resize(resposta.len() + 5 * 1024 * 1024, b' ');
    let (porta, _fio) = servidor(resposta);
    assert!(matches!(alvos(porta), Err(ErroCdp::RespostaGrande)));
}

#[test]
fn status_de_erro() {
    let (porta, _fio) = servidor(b"HTTP/1.1 500 Erro\r\nContent-Length: 0\r\n\r\n".to_vec());
    assert!(matches!(alvos(porta), Err(ErroCdp::Http(_))));
}

#[test]
fn servidor_mudo_cai_no_prazo() {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    // A thread fica dormindo; não esperamos por ela.
    thread::spawn(move || {
        let (c, _) = ouvinte.accept().unwrap();
        thread::sleep(Duration::from_secs(7));
        drop(c);
    });
    let antes = Instant::now();
    let r = alvos(porta);
    assert!(matches!(r, Err(ErroCdp::Prazo)), "{r:?}");
    assert!(antes.elapsed() < Duration::from_secs(7));
}

#[test]
fn porta_zero_recusada() {
    assert!(matches!(alvos(0), Err(ErroCdp::EnderecoRecusado(_))));
}
