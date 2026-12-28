//! Ajudas dos testes: o binário de verdade em `--stdio`, um servidor de adb falso, um
//! servidor WebSocket falso (CDP) e pastas temporárias.

#![allow(dead_code)]

use std::collections::VecDeque;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, Command, ExitStatus, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::thread;
use std::time::{Duration, Instant};

use serde_json::{Value, json};
use star_apk::fixtures::ApkFalso;
use tungstenite::Message;

pub const BINARIO: &str = env!("CARGO_BIN_EXE_apk-star");
pub const PRAZO: Duration = Duration::from_secs(15);

/// Pasta temporária apagada no fim.
pub struct Pasta(pub PathBuf);

impl Pasta {
    pub fn nova(nome: &str) -> Pasta {
        static CONTA: AtomicU64 = AtomicU64::new(0);
        let n = CONTA.fetch_add(1, Ordering::Relaxed);
        let p =
            std::env::temp_dir().join(format!("apk-star-testes-{}-{nome}-{n}", std::process::id()));
        let _ = std::fs::remove_dir_all(&p);
        std::fs::create_dir_all(&p).unwrap();
        Pasta(p)
    }

    pub fn caminho(&self, nome: &str) -> PathBuf {
        self.0.join(nome)
    }
}

impl Drop for Pasta {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// Grava um APK sintético conhecido e devolve o caminho.
pub fn apk_de_exemplo(pasta: &Pasta) -> PathBuf {
    let p = pasta.caminho("estrela.apk");
    ApkFalso::novo("com.exemplo.estrela")
        .rotulo_texto("Estrela")
        .versao(7, "1.7")
        .sdk(24, 34)
        .atividade_inicial(".Principal")
        .permissao("android.permission.INTERNET")
        .icone_png(480)
        .abi("arm64-v8a")
        .assinatura_v2()
        .gravar(&p)
        .unwrap();
    p
}

/// O `apk-star --stdio` rodando, com a saída lida linha a linha numa thread.
pub struct Servidor {
    filho: Child,
    entrada: Option<ChildStdin>,
    linhas: Receiver<Result<Value, String>>,
    pendentes: VecDeque<Value>,
    proximo_id: u64,
}

impl Servidor {
    pub fn abrir() -> Servidor {
        let mut filho = Command::new(BINARIO)
            .arg("--stdio")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .unwrap();
        let saida = filho.stdout.take().unwrap();
        let entrada = filho.stdin.take();
        let (tx, rx) = mpsc::channel();
        thread::spawn(move || {
            for linha in BufReader::new(saida).lines() {
                let Ok(linha) = linha else { return };
                // stdout só pode ter JSON
                let r = serde_json::from_str::<Value>(&linha)
                    .map_err(|e| format!("stdout com linha que não é JSON ({e}): {linha:?}"));
                if tx.send(r).is_err() {
                    return;
                }
            }
        });
        Servidor {
            filho,
            entrada,
            linhas: rx,
            pendentes: VecDeque::new(),
            proximo_id: 1000,
        }
    }

    pub fn enviar_bytes(&mut self, b: &[u8]) {
        let e = self.entrada.as_mut().expect("stdin já fechado");
        e.write_all(b).unwrap();
        e.flush().unwrap();
    }

    pub fn enviar(&mut self, linha: &str) {
        self.enviar_bytes(format!("{linha}\n").as_bytes());
    }

    /// Próxima linha da saída (resposta ou aviso), na ordem em que saiu.
    pub fn receber(&mut self) -> Value {
        if let Some(v) = self.pendentes.pop_front() {
            return v;
        }
        self.receber_do_canal()
    }

    fn receber_do_canal(&mut self) -> Value {
        match self.linhas.recv_timeout(PRAZO) {
            Ok(Ok(v)) => v,
            Ok(Err(e)) => panic!("{e}"),
            Err(RecvTimeoutError::Timeout) => panic!("o apk-star não respondeu a tempo"),
            Err(RecvTimeoutError::Disconnected) => panic!("o apk-star fechou a saída"),
        }
    }

    /// Espera uma linha que satisfaça `teste`, guardando as outras para depois.
    pub fn esperar(&mut self, teste: impl Fn(&Value) -> bool) -> Value {
        if let Some(i) = self.pendentes.iter().position(&teste) {
            return self.pendentes.remove(i).unwrap();
        }
        loop {
            let v = self.receber_do_canal();
            if teste(&v) {
                return v;
            }
            self.pendentes.push_back(v);
        }
    }

    /// Manda uma requisição e espera a resposta com o mesmo id.
    pub fn pedir(&mut self, metodo: &str, params: Value) -> Value {
        self.proximo_id += 1;
        let id = self.proximo_id;
        let linha = json!({"id": id, "metodo": metodo, "params": params}).to_string();
        self.enviar(&linha);
        self.esperar(|v| v["id"] == json!(id))
    }

    /// Espera um aviso com esse nome.
    pub fn aviso(&mut self, nome: &str) -> Value {
        self.esperar(|v| v["aviso"] == nome)
    }

    pub fn fechar_entrada(&mut self) {
        self.entrada = None;
    }

    pub fn esperar_fim(&mut self, prazo: Duration) -> Option<ExitStatus> {
        let fim = Instant::now() + prazo;
        while Instant::now() < fim {
            if let Some(s) = self.filho.try_wait().unwrap() {
                return Some(s);
            }
            thread::sleep(Duration::from_millis(20));
        }
        None
    }

    /// Linhas que ainda chegam até a saída fechar.
    pub fn restantes(&mut self) -> Vec<Value> {
        let mut v: Vec<Value> = self.pendentes.drain(..).collect();
        while let Ok(Ok(l)) = self.linhas.recv_timeout(PRAZO) {
            v.push(l);
        }
        v
    }
}

impl Drop for Servidor {
    fn drop(&mut self) {
        let _ = self.filho.kill();
        let _ = self.filho.wait();
    }
}

/// Servidor de adb falso em 127.0.0.1:0. Responde `host:devices-l` com `lista` (depois de
/// `atraso`) e `host:version` com 41; o resto recebe `FAIL`.
pub fn adb_falso(lista: &'static str, atraso: Duration) -> u16 {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    thread::spawn(move || {
        for conexao in ouvinte.incoming() {
            let Ok(conexao) = conexao else { return };
            thread::spawn(move || atender_adb(conexao, lista, atraso));
        }
    });
    porta
}

fn atender_adb(mut c: TcpStream, lista: &str, atraso: Duration) {
    let _ = c.set_read_timeout(Some(PRAZO));
    let mut tam = [0u8; 4];
    if c.read_exact(&mut tam).is_err() {
        return;
    }
    let Ok(n) = usize::from_str_radix(std::str::from_utf8(&tam).unwrap_or("x"), 16) else {
        return;
    };
    let mut pedido = vec![0u8; n];
    if c.read_exact(&mut pedido).is_err() {
        return;
    }
    let resposta = match pedido.as_slice() {
        b"host:devices-l" => {
            thread::sleep(atraso);
            format!("OKAY{:04x}{lista}", lista.len())
        }
        b"host:version" => "OKAY00040029".to_string(),
        _ => {
            let m = "unknown host service";
            format!("FAIL{:04x}{m}", m.len())
        }
    };
    let _ = c.write_all(resposta.as_bytes());
}

/// Servidor WebSocket falso (um alvo CDP) em 127.0.0.1:0, para uma conexão.
///
/// - logo ao conectar, manda o evento `Page.loadEventFired`;
/// - `Runtime.evaluate`: manda `Runtime.consoleAPICalled` e responde valor 2;
/// - `Log.enable`: fecha a conexão;
/// - o resto: responde `{}`.
pub fn alvo_falso() -> u16 {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    thread::spawn(move || {
        let Ok((conexao, _)) = ouvinte.accept() else {
            return;
        };
        let Ok(mut ws) = tungstenite::accept(conexao) else {
            return;
        };
        let _ = ws.send(Message::text(
            json!({"method": "Page.loadEventFired", "params": {"timestamp": 1.5}}).to_string(),
        ));
        loop {
            let texto = match ws.read() {
                Ok(Message::Text(t)) => t,
                Ok(_) => continue,
                Err(_) => return,
            };
            let Ok(v) = serde_json::from_str::<Value>(texto.as_str()) else {
                continue;
            };
            let id = v["id"].clone();
            let resposta = match v["method"].as_str().unwrap_or("") {
                "Runtime.evaluate" => {
                    let _ = ws.send(Message::text(
                        json!({"method": "Runtime.consoleAPICalled", "params": {"type": "log"}})
                            .to_string(),
                    ));
                    json!({"id": id, "result": {"result": {"type": "number", "value": 2}}})
                }
                "Log.enable" => {
                    let _ = ws.close(None);
                    let fim = Instant::now() + Duration::from_secs(2);
                    while Instant::now() < fim && ws.read().is_ok() {}
                    return;
                }
                _ => json!({"id": id, "result": {}}),
            };
            if ws.send(Message::text(resposta.to_string())).is_err() {
                return;
            }
        }
    });
    porta
}

/// Uma porta local onde (quase certamente) ninguém escuta.
pub fn porta_fechada() -> u16 {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    ouvinte.local_addr().unwrap().port()
}

/// Alvo CDP "mudo": aceita a conexão, lê tudo e nunca responde nada.
pub fn alvo_mudo() -> u16 {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    thread::spawn(move || {
        let Ok((conexao, _)) = ouvinte.accept() else {
            return;
        };
        let Ok(mut ws) = tungstenite::accept(conexao) else {
            return;
        };
        while ws.read().is_ok() {}
    });
    porta
}

/// Alvo CDP que manda eventos `metodo` com `tamanho` bytes de dados sem parar
/// (pausa de `pausa` entre eles), nunca lê nada e nunca responde ao Close.
pub fn alvo_enxurrada(metodo: &'static str, tamanho: usize, pausa: Duration) -> u16 {
    let ouvinte = TcpListener::bind("127.0.0.1:0").unwrap();
    let porta = ouvinte.local_addr().unwrap().port();
    thread::spawn(move || {
        let Ok((conexao, _)) = ouvinte.accept() else {
            return;
        };
        let Ok(ws) = tungstenite::accept(conexao) else {
            return;
        };
        let mut s = ws.into_inner();
        let texto = json!({"method": metodo, "params": {"data": "x".repeat(tamanho)}}).to_string();
        let mut quadro = vec![0x81u8, 127];
        quadro.extend_from_slice(&(texto.len() as u64).to_be_bytes());
        quadro.extend_from_slice(texto.as_bytes());
        let fim = Instant::now() + Duration::from_secs(60);
        while Instant::now() < fim && s.write_all(&quadro).is_ok() {
            if !pausa.is_zero() {
                thread::sleep(pausa);
            }
        }
    });
    porta
}
