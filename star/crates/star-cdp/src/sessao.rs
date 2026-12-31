//! Sessão CDP sobre WebSocket (tungstenite), só para 127.0.0.1/localhost.
//!
//! Uma thread por sessão é dona do soquete: ela envia o que [`Sessao::enviar`] põe na fila
//! e lê as mensagens (com prazo curto de leitura, para alternar entre ler e escrever).
//! Resposta com `id` vai para quem espera; evento com `method` vai para o canal de avisos.
//! Quando o soquete termina (por [`Sessao::fechar`], pelo outro lado ou por erro), quem ainda
//! espera recebe [`ErroCdp::Fechada`] e o canal recebe um [`Evento`] com
//! `metodo == EVENTO_FECHOU` (`"__fechou"`) e `params = {"motivo": "..."}`, uma única vez.
//!
//! O fechamento tem prazo: depois de pedir o Close, a thread para de repassar eventos e sai
//! em até [`PRAZO_FECHAMENTO`], mesmo que o outro lado continue mandando dados. Se ela
//! estiver presa no meio de uma leitura (mensagem grande chegando aos poucos), o
//! [`Sessao::fechar`] derruba o soquete (`shutdown`) para soltá-la.
//!
//! Com [`Sessao::ligar_com_fila`] o canal de avisos é limitado: com a fila cheia, a thread
//! para de ler o soquete (contrapressão no TCP) em vez de acumular eventos na memória.

use std::collections::HashMap;
use std::io;
use std::net::{Shutdown, SocketAddr, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{
    self, Receiver, RecvTimeoutError, Sender, SyncSender, TryRecvError, TrySendError,
};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::{Value, json};
use tungstenite::protocol::WebSocketConfig;
use tungstenite::{Message, WebSocket};

use crate::endereco::{Origem, navegacao_permitida, origem, validar_ws};
use crate::{Alvo, ErroCdp, cortar};

/// Nome do evento sintético que avisa que a sessão fechou (vira `cdp.fechou` no apk-star).
pub const EVENTO_FECHOU: &str = "__fechou";

/// Métodos CDP que podem ser enviados. O resto é recusado com [`ErroCdp::MetodoRecusado`].
pub const METODOS_PERMITIDOS: &[&str] = &[
    "Runtime.enable",
    "Runtime.evaluate",
    "Runtime.addBinding",
    "Runtime.removeBinding",
    "Page.enable",
    "Page.reload",
    "Page.navigate",
    "Page.captureScreenshot",
    "Page.startScreencast",
    "Page.stopScreencast",
    "Page.screencastFrameAck",
    "Input.dispatchMouseEvent",
    "Input.dispatchKeyEvent",
    "Input.insertText",
    "Emulation.setDeviceMetricsOverride",
    "DOM.getDocument",
    "Log.enable",
];

const PRAZO_CONEXAO: Duration = Duration::from_secs(5);
const PRAZO_APERTO: Duration = Duration::from_secs(5);
const PRAZO_ESCRITA: Duration = Duration::from_secs(5);
/// Prazo curto de leitura: de quanto em quanto tempo a thread olha a fila de envio.
const INTERVALO_LEITURA: Duration = Duration::from_millis(10);
/// Quanto esperar a resposta ao Close antes de largar o soquete.
pub const PRAZO_FECHAMENTO: Duration = Duration::from_secs(1);
/// Folga, além do [`PRAZO_FECHAMENTO`], antes de `fechar` derrubar o soquete.
const FOLGA_FECHAMENTO: Duration = Duration::from_millis(500);
/// Pausa entre tentativas de pôr um evento numa fila limitada cheia.
const PAUSA_FILA_CHEIA: Duration = Duration::from_millis(2);
/// Mensagem enviada no máximo (JSON serializado).
const LIMITE_ENVIO: usize = 16 * 1024 * 1024;
/// Mensagem recebida no máximo (screenshots grandes cabem).
const LIMITE_MENSAGEM: usize = 64 * 1024 * 1024;
/// Quadro recebido no máximo.
const LIMITE_QUADRO: usize = 16 * 1024 * 1024;

/// Evento CDP vindo do alvo (`{"method", "params"}`), ou o aviso sintético de fechamento
/// (`metodo == EVENTO_FECHOU`, `params == {"motivo": "..."}`).
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Evento {
    pub metodo: String,
    pub params: Value,
}

impl Evento {
    /// `true` quando é o aviso de que a sessão fechou.
    pub fn fechou(&self) -> bool {
        self.metodo == EVENTO_FECHOU
    }
}

type Resposta = Result<Value, ErroCdp>;

/// Estado dividido entre a sessão e a thread de leitura.
struct Compartilhado {
    esperando: Mutex<HashMap<u64, SyncSender<Resposta>>>,
    aberta: AtomicBool,
    /// `fechar` foi chamado: a thread não espera mais vaga na fila de avisos.
    fechar_pedido: AtomicBool,
    /// Origem da página atual do alvo (para a regra do `Page.navigate`).
    origem: Mutex<Option<Origem>>,
}

enum Ordem {
    Enviar(String),
    Fechar,
}

/// Canal de avisos: sem limite ([`Sessao::ligar`]) ou limitado ([`Sessao::ligar_com_fila`]).
enum Avisos {
    Livre(Sender<Evento>),
    Limitado(SyncSender<Evento>),
}

impl Avisos {
    /// Entrega um evento. Na fila limitada, espera vaga (contrapressão) até `fechar` ser
    /// pedido; aí o evento é descartado.
    fn enviar(&self, evento: Evento, comp: &Compartilhado) {
        match self {
            Avisos::Livre(tx) => {
                let _ = tx.send(evento);
            }
            Avisos::Limitado(tx) => {
                let mut evento = evento;
                loop {
                    match tx.try_send(evento) {
                        Ok(()) | Err(TrySendError::Disconnected(_)) => return,
                        Err(TrySendError::Full(e)) => {
                            if comp.fechar_pedido.load(Ordering::SeqCst) {
                                return;
                            }
                            evento = e;
                            thread::sleep(PAUSA_FILA_CHEIA);
                        }
                    }
                }
            }
        }
    }

    /// Entrega o aviso final de fechamento. Na fila limitada cheia, tenta por no máximo
    /// [`PRAZO_FECHAMENTO`]; depois desiste (quem recebe vê o canal terminar de todo jeito).
    fn enviar_final(&self, evento: Evento) {
        match self {
            Avisos::Livre(tx) => {
                let _ = tx.send(evento);
            }
            Avisos::Limitado(tx) => {
                let inicio = Instant::now();
                let mut evento = evento;
                loop {
                    match tx.try_send(evento) {
                        Ok(()) | Err(TrySendError::Disconnected(_)) => return,
                        Err(TrySendError::Full(e)) => {
                            if inicio.elapsed() > PRAZO_FECHAMENTO {
                                return;
                            }
                            evento = e;
                            thread::sleep(PAUSA_FILA_CHEIA);
                        }
                    }
                }
            }
        }
    }
}

/// Trava sem propagar envenenamento (o dado continua consistente para nós).
fn travar<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

/// Uma conexão CDP com um alvo. `Send + Sync`: pode ficar num `Arc` e ser usada de várias
/// threads. Ao sair de escopo, fecha a conexão (como [`Sessao::fechar`]).
pub struct Sessao {
    comp: Arc<Compartilhado>,
    ordens: Sender<Ordem>,
    proximo_id: AtomicU64,
    fio: Mutex<Option<JoinHandle<()>>>,
    /// Cópia do soquete, para `fechar` soltar uma thread presa numa leitura.
    soquete: Option<TcpStream>,
}

impl std::fmt::Debug for Sessao {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Sessao")
            .field("aberta", &self.aberta())
            .finish_non_exhaustive()
    }
}

impl Sessao {
    /// Liga num alvo pelo endereço WebSocket. Só aceita `ws://127.0.0.1:<porta>/…` ou
    /// `ws://localhost:<porta>/…` (`localhost` conecta sempre em 127.0.0.1, sem DNS).
    /// Eventos e o aviso de fechamento vão para `avisos`.
    ///
    /// Sem origem conhecida, `Page.navigate` só vai para 127.0.0.1/localhost até o alvo
    /// avisar uma navegação do quadro principal (`Page.frameNavigated`, com `Page.enable`).
    pub fn ligar(ws_url: &str, avisos: Sender<Evento>) -> Result<Sessao, ErroCdp> {
        Self::ligar_com_origem(ws_url, None, Avisos::Livre(avisos))
    }

    /// Como [`Sessao::ligar`], com fila de avisos limitada: quando `avisos` está cheio,
    /// a thread para de ler o soquete até haver vaga (contrapressão no TCP), em vez de
    /// acumular eventos na memória. `url`, quando há, é a origem atual do alvo (como em
    /// [`Sessao::ligar_alvo`]).
    pub fn ligar_com_fila(
        ws_url: &str,
        url: Option<&str>,
        avisos: SyncSender<Evento>,
    ) -> Result<Sessao, ErroCdp> {
        Self::ligar_com_origem(ws_url, url.and_then(origem), Avisos::Limitado(avisos))
    }

    /// Como [`Sessao::ligar`], usando `alvo.ws` e tomando `alvo.url` como origem atual.
    pub fn ligar_alvo(alvo: &Alvo, avisos: Sender<Evento>) -> Result<Sessao, ErroCdp> {
        let Some(ws) = alvo.ws.as_deref() else {
            return Err(ErroCdp::EnderecoRecusado(
                "o alvo não tem webSocketDebuggerUrl (outro cliente já está ligado?)".into(),
            ));
        };
        Self::ligar_com_origem(ws, origem(&alvo.url), Avisos::Livre(avisos))
    }

    fn ligar_com_origem(
        ws_url: &str,
        origem_inicial: Option<Origem>,
        avisos: Avisos,
    ) -> Result<Sessao, ErroCdp> {
        let porta = validar_ws(ws_url)?;
        let endereco = SocketAddr::from(([127, 0, 0, 1], porta));
        let conexao = TcpStream::connect_timeout(&endereco, PRAZO_CONEXAO)
            .map_err(|fonte| ErroCdp::Conexao { porta, fonte })?;
        let _ = conexao.set_nodelay(true);
        conexao
            .set_read_timeout(Some(PRAZO_APERTO))
            .map_err(ErroCdp::Rede)?;
        conexao
            .set_write_timeout(Some(PRAZO_ESCRITA))
            .map_err(ErroCdp::Rede)?;
        let config = WebSocketConfig::default()
            .max_message_size(Some(LIMITE_MENSAGEM))
            .max_frame_size(Some(LIMITE_QUADRO))
            .max_write_buffer_size(LIMITE_ENVIO * 4);
        let (ws, _resposta) =
            tungstenite::client::client_with_config(ws_url, conexao, Some(config)).map_err(
                |e| match e {
                    tungstenite::HandshakeError::Interrupted(_) => ErroCdp::Prazo,
                    tungstenite::HandshakeError::Failure(e) => erro_ws(e),
                },
            )?;
        ws.get_ref()
            .set_read_timeout(Some(INTERVALO_LEITURA))
            .map_err(ErroCdp::Rede)?;
        let soquete = ws.get_ref().try_clone().ok();

        let comp = Arc::new(Compartilhado {
            esperando: Mutex::new(HashMap::new()),
            aberta: AtomicBool::new(true),
            fechar_pedido: AtomicBool::new(false),
            origem: Mutex::new(origem_inicial),
        });
        let (tx, rx) = mpsc::channel();
        let comp_fio = Arc::clone(&comp);
        let fio = thread::Builder::new()
            .name("star-cdp-leitor".into())
            .spawn(move || laco(ws, rx, comp_fio, avisos))
            .map_err(ErroCdp::Rede)?;
        Ok(Sessao {
            comp,
            ordens: tx,
            proximo_id: AtomicU64::new(1),
            fio: Mutex::new(Some(fio)),
            soquete,
        })
    }

    /// `true` enquanto o soquete está aberto.
    pub fn aberta(&self) -> bool {
        self.comp.aberta.load(Ordering::SeqCst)
    }

    /// Envia um comando CDP e espera a resposta até `prazo`.
    ///
    /// `metodo` precisa estar em [`METODOS_PERMITIDOS`]; `params` precisa ser objeto JSON
    /// (ou `null`, que vira `{}`). `Page.navigate` exige `params.url` http(s) em
    /// 127.0.0.1/localhost ou na mesma origem da página atual. Devolve o `result` do
    /// navegador; um `error` dele vira [`ErroCdp::Protocolo`].
    pub fn enviar(&self, metodo: &str, params: Value, prazo: Duration) -> Result<Value, ErroCdp> {
        if !METODOS_PERMITIDOS.contains(&metodo) {
            return Err(ErroCdp::MetodoRecusado(cortar(metodo, 100)));
        }
        let params = match params {
            Value::Null => json!({}),
            Value::Object(_) => params,
            _ => {
                return Err(ErroCdp::ParametrosInvalidos(
                    "params precisa ser um objeto".into(),
                ));
            }
        };
        if metodo == "Page.navigate" {
            let Some(url) = params.get("url").and_then(Value::as_str) else {
                return Err(ErroCdp::ParametrosInvalidos(
                    "Page.navigate precisa de url".into(),
                ));
            };
            let atual = travar(&self.comp.origem).clone();
            if !navegacao_permitida(url, atual.as_ref()) {
                return Err(ErroCdp::NavegacaoRecusada(format!(
                    "só http(s) em 127.0.0.1/localhost ou na mesma origem ({})",
                    cortar(url, 200)
                )));
            }
        }
        if !self.aberta() {
            return Err(ErroCdp::Fechada);
        }
        let id = self.proximo_id.fetch_add(1, Ordering::Relaxed);
        let texto = serde_json::to_string(&json!({"id": id, "method": metodo, "params": params}))
            .map_err(|e| ErroCdp::ParametrosInvalidos(e.to_string()))?;
        if texto.len() > LIMITE_ENVIO {
            return Err(ErroCdp::ParametrosInvalidos(
                "mensagem passou de 16 MiB".into(),
            ));
        }

        let (tx, rx) = mpsc::sync_channel(1);
        travar(&self.comp.esperando).insert(id, tx);
        // A thread marca `aberta = false` antes de esvaziar a fila de espera: se ela já
        // esvaziou, vemos `false` aqui; se não, ela ainda vai nos avisar.
        if !self.aberta() || self.ordens.send(Ordem::Enviar(texto)).is_err() {
            travar(&self.comp.esperando).remove(&id);
            return Err(ErroCdp::Fechada);
        }
        match rx.recv_timeout(prazo) {
            Ok(r) => r,
            Err(RecvTimeoutError::Timeout) => {
                travar(&self.comp.esperando).remove(&id);
                // A resposta pode ter chegado entre o prazo e a remoção.
                rx.try_recv().unwrap_or(Err(ErroCdp::Prazo))
            }
            Err(RecvTimeoutError::Disconnected) => Err(ErroCdp::Fechada),
        }
    }

    /// Fecha a conexão (Close do WebSocket, espera curta pela resposta) e espera a thread
    /// de leitura terminar. Leva no máximo cerca de [`PRAZO_FECHAMENTO`] mais meio
    /// segundo: passado isso, derruba o soquete. Pode ser chamado mais de uma vez.
    pub fn fechar(&self) {
        self.comp.fechar_pedido.store(true, Ordering::SeqCst);
        let _ = self.ordens.send(Ordem::Fechar);
        let fio = travar(&self.fio).take();
        if let Some(fio) = fio {
            let limite = Instant::now() + PRAZO_FECHAMENTO + FOLGA_FECHAMENTO;
            while !fio.is_finished() && Instant::now() < limite {
                thread::sleep(Duration::from_millis(5));
            }
            if !fio.is_finished() {
                // presa numa leitura ou escrita: derrubar o soquete solta a thread
                if let Some(s) = &self.soquete {
                    let _ = s.shutdown(Shutdown::Both);
                }
            }
            let _ = fio.join();
        }
    }
}

impl Drop for Sessao {
    fn drop(&mut self) {
        self.fechar();
    }
}

fn erro_ws(e: tungstenite::Error) -> ErroCdp {
    match e {
        tungstenite::Error::Io(e)
            if matches!(
                e.kind(),
                io::ErrorKind::WouldBlock | io::ErrorKind::TimedOut
            ) =>
        {
            ErroCdp::Prazo
        }
        tungstenite::Error::Io(e) => ErroCdp::Rede(e),
        tungstenite::Error::ConnectionClosed | tungstenite::Error::AlreadyClosed => {
            ErroCdp::Fechada
        }
        tungstenite::Error::Http(resposta) => {
            ErroCdp::WebSocket(format!("o servidor respondeu {}", resposta.status()))
        }
        outro => ErroCdp::WebSocket(cortar(&outro.to_string(), 200)),
    }
}

fn sem_dados(e: &tungstenite::Error) -> bool {
    matches!(e, tungstenite::Error::Io(e)
        if matches!(e.kind(), io::ErrorKind::WouldBlock | io::ErrorKind::TimedOut))
}

/// Laço da thread dona do soquete.
fn laco(
    mut ws: WebSocket<TcpStream>,
    ordens: Receiver<Ordem>,
    comp: Arc<Compartilhado>,
    avisos: Avisos,
) {
    let mut fechando: Option<Instant> = None;
    let motivo: String = 'laco: loop {
        // o prazo vale em toda volta: o outro lado pode nunca responder ao Close e
        // continuar mandando dados (aí `read` nunca devolve "sem dados")
        if fechando.is_some_and(|t| t.elapsed() > PRAZO_FECHAMENTO) {
            break 'laco "fechada por nós".into();
        }
        if fechando.is_none() {
            let mut escreveu = false;
            loop {
                match ordens.try_recv() {
                    Ok(Ordem::Enviar(texto)) => {
                        if let Err(e) = ws.write(Message::text(texto)) {
                            break 'laco format!("falha ao enviar: {}", erro_ws(e));
                        }
                        escreveu = true;
                    }
                    Ok(Ordem::Fechar) | Err(TryRecvError::Disconnected) => {
                        let _ = ws.close(None);
                        fechando = Some(Instant::now());
                        break;
                    }
                    Err(TryRecvError::Empty) => break,
                }
            }
            if escreveu && fechando.is_none() {
                if let Err(e) = ws.flush() {
                    if !sem_dados(&e) {
                        break 'laco format!("falha ao enviar: {}", erro_ws(e));
                    }
                }
            }
        }
        match ws.read() {
            // fechando: nada mais é repassado (quem espera recebe `Fechada` no fim)
            Ok(Message::Text(texto)) if fechando.is_none() => {
                tratar_mensagem(texto.as_str(), &comp, &avisos);
            }
            Ok(_) => {}
            Err(e) if sem_dados(&e) => {}
            Err(tungstenite::Error::ConnectionClosed | tungstenite::Error::AlreadyClosed) => {
                break 'laco if fechando.is_some() {
                    "fechada por nós".into()
                } else {
                    "fechada pelo outro lado".into()
                };
            }
            Err(e) => {
                break 'laco if fechando.is_some() {
                    "fechada por nós".into()
                } else {
                    format!("conexão perdida: {}", erro_ws(e))
                };
            }
        }
    };

    let _ = ws.get_ref().shutdown(Shutdown::Both);
    comp.aberta.store(false, Ordering::SeqCst);
    let pendentes: Vec<_> = travar(&comp.esperando).drain().collect();
    for (_, tx) in pendentes {
        let _ = tx.try_send(Err(ErroCdp::Fechada));
    }
    avisos.enviar_final(Evento {
        metodo: EVENTO_FECHOU.into(),
        params: json!({ "motivo": motivo }),
    });
}

/// Trata uma mensagem de texto do alvo. JSON inválido ou formato estranho é ignorado.
fn tratar_mensagem(texto: &str, comp: &Compartilhado, avisos: &Avisos) {
    let Ok(Value::Object(mut obj)) = serde_json::from_str::<Value>(texto) else {
        return;
    };
    if let Some(id) = obj.get("id").and_then(Value::as_u64) {
        let Some(tx) = travar(&comp.esperando).remove(&id) else {
            return; // ninguém espera (prazo já acabou, ou id inventado)
        };
        let resposta = match obj.remove("error") {
            Some(erro) => Err(ErroCdp::Protocolo {
                codigo: erro.get("code").and_then(Value::as_i64).unwrap_or(0),
                mensagem: cortar(
                    erro.get("message")
                        .and_then(Value::as_str)
                        .unwrap_or("erro sem mensagem"),
                    500,
                ),
            }),
            None => Ok(obj.remove("result").unwrap_or_else(|| json!({}))),
        };
        let _ = tx.try_send(resposta);
        return;
    }
    let Some(Value::String(metodo)) = obj.remove("method") else {
        return;
    };
    let params = obj.remove("params").unwrap_or(Value::Null);
    if metodo == "Page.frameNavigated" {
        atualizar_origem(&params, comp);
    }
    if metodo == EVENTO_FECHOU {
        return; // o alvo não pode fingir o nosso aviso de fechamento
    }
    avisos.enviar(Evento { metodo, params }, comp);
}

/// Quadro principal (sem `parentId`) navegou: a origem atual passa a ser a da nova url.
fn atualizar_origem(params: &Value, comp: &Compartilhado) {
    let Some(quadro) = params.get("frame") else {
        return;
    };
    if quadro.get("parentId").is_some_and(|p| !p.is_null()) {
        return;
    }
    if let Some(url) = quadro.get("url").and_then(Value::as_str) {
        *travar(&comp.origem) = origem(url);
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    fn comp() -> Compartilhado {
        Compartilhado {
            esperando: Mutex::new(HashMap::new()),
            aberta: AtomicBool::new(true),
            fechar_pedido: AtomicBool::new(false),
            origem: Mutex::new(None),
        }
    }

    #[test]
    fn mensagens_estranhas_nao_quebram() {
        let c = comp();
        let (tx, rx) = mpsc::channel();
        let tx = Avisos::Livre(tx);
        for m in [
            "",
            "lixo",
            "[]",
            "1",
            r#"{"id":"1"}"#,
            r#"{"id":-1}"#,
            r#"{"id":99,"result":{}}"#,
            r#"{"method":5}"#,
            r#"{"method":"__fechou"}"#,
        ] {
            tratar_mensagem(m, &c, &tx);
        }
        assert!(rx.try_recv().is_err());
        tratar_mensagem(r#"{"method":"Log.entryAdded","params":{"a":1}}"#, &c, &tx);
        let e = rx.try_recv().unwrap();
        assert_eq!(e.metodo, "Log.entryAdded");
        assert!(!e.fechou());
    }

    #[test]
    fn resposta_e_erro_vao_para_quem_espera() {
        let c = comp();
        let (avisos, _r) = mpsc::channel();
        let avisos = Avisos::Livre(avisos);
        let (tx1, rx1) = mpsc::sync_channel(1);
        let (tx2, rx2) = mpsc::sync_channel(1);
        travar(&c.esperando).insert(1, tx1);
        travar(&c.esperando).insert(2, tx2);
        tratar_mensagem(r#"{"id":1,"result":{"ok":true}}"#, &c, &avisos);
        tratar_mensagem(
            r#"{"id":2,"error":{"code":-32601,"message":"nope"}}"#,
            &c,
            &avisos,
        );
        assert_eq!(rx1.try_recv().unwrap().unwrap(), json!({"ok": true}));
        assert!(matches!(
            rx2.try_recv().unwrap(),
            Err(ErroCdp::Protocolo { codigo: -32601, .. })
        ));
        assert!(travar(&c.esperando).is_empty());
    }

    #[test]
    fn origem_segue_o_quadro_principal() {
        let c = comp();
        let (avisos, _r) = mpsc::channel();
        let avisos = Avisos::Livre(avisos);
        tratar_mensagem(
            r#"{"method":"Page.frameNavigated","params":{"frame":{"id":"f","url":"https://a.com/x"}}}"#,
            &c,
            &avisos,
        );
        assert_eq!(travar(&c.origem).as_ref().unwrap().host, "a.com");
        tratar_mensagem(
            r#"{"method":"Page.frameNavigated","params":{"frame":{"id":"g","parentId":"f","url":"https://b.com/"}}}"#,
            &c,
            &avisos,
        );
        assert_eq!(travar(&c.origem).as_ref().unwrap().host, "a.com");
        tratar_mensagem(
            r#"{"method":"Page.frameNavigated","params":{"frame":{"id":"f","url":"about:blank"}}}"#,
            &c,
            &avisos,
        );
        assert!(travar(&c.origem).is_none());
    }

    #[test]
    fn fila_limitada_cheia_espera_e_desiste_ao_fechar() {
        let c = Arc::new(comp());
        let (tx, rx) = mpsc::sync_channel(1);
        let avisos = Avisos::Limitado(tx);
        let ev = |m: &str| Evento {
            metodo: m.into(),
            params: Value::Null,
        };
        avisos.enviar(ev("a"), &c);
        // fila cheia: o segundo espera até alguém pedir para fechar
        let c2 = Arc::clone(&c);
        let fio = thread::spawn(move || {
            avisos.enviar(ev("b"), &c2);
            avisos
        });
        thread::sleep(Duration::from_millis(50));
        assert!(!fio.is_finished(), "devia esperar vaga");
        c.fechar_pedido.store(true, Ordering::SeqCst);
        let avisos = fio.join().unwrap();
        assert_eq!(rx.try_recv().unwrap().metodo, "a");
        assert!(rx.try_recv().is_err(), "b foi descartado");
        // aviso final com fila cheia desiste no prazo
        avisos.enviar(ev("c"), &c);
        let inicio = Instant::now();
        avisos.enviar_final(ev(EVENTO_FECHOU));
        assert!(inicio.elapsed() < PRAZO_FECHAMENTO * 3);
    }

    #[test]
    fn sessao_e_send_sync() {
        fn exige<T: Send + Sync>() {}
        exige::<Sessao>();
    }
}
