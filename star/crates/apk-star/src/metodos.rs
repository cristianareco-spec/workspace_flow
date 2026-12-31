//! Métodos do protocolo: conferem os parâmetros, chamam as bibliotecas e traduzem os erros.
//!
//! Tudo o que chega em `params` é tratado como hostil: tipo conferido, tamanho limitado,
//! serial, pacote, soquete e portas validados antes de qualquer conexão.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{self, Receiver, Sender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use serde_json::{Map, Value, json};
use star_adb::{Adb, ErroAdb, PORTA_PADRAO};
use star_apk::{ApkInfo, ErroApk};
use star_cdp::{ErroCdp, Evento, Sessao};

use crate::contador::{Contador, Guarda};
use crate::protocolo::{Saida, registrar};

/// Versão do programa.
pub const VERSAO: &str = env!("CARGO_PKG_VERSION");
/// Versão do protocolo de JSON em linhas.
pub const PROTOCOLO: u32 = 1;
/// Sessões CDP abertas ao mesmo tempo, no máximo.
pub const LIMITE_SESSOES: usize = 32;
/// Maior APK aceito por `apk.ler` (o mesmo limite do `adb.instalar`).
pub const LIMITE_APK: u64 = 4 * 1024 * 1024 * 1024;
/// Prazo padrão de `cdp.enviar`.
pub const PRAZO_CDP_PADRAO: Duration = Duration::from_secs(30);
/// Maior `prazo_ms` aceito em `cdp.enviar`.
pub const PRAZO_CDP_MAXIMO_MS: u64 = 300_000;
/// Eventos CDP de uma sessão esperando para sair no stdout, no máximo.
pub const LIMITE_FILA_EVENTOS: usize = 64;

const LIMITE_CAMINHO: usize = 4096;
const LIMITE_SERIAL: usize = 255;
const LIMITE_PACOTE: usize = 255;
const LIMITE_WS: usize = 4096;
const LIMITE_URL: usize = 8192;
const LIMITE_METODO_CDP: usize = 128;
const LIMITE_SESSAO: usize = 64;
const LIMITE_MENSAGEM: usize = 2000;

/// Códigos de erro do protocolo (`erro.codigo`).
pub mod codigo {
    /// A linha não é JSON válido.
    pub const JSON: &str = "json";
    /// JSON válido, mas sem o formato de requisição (`id`, `metodo`).
    pub const REQUISICAO: &str = "requisicao";
    /// Linha acima de 16 MiB.
    pub const LINHA_GRANDE: &str = "linha_grande";
    /// Método que não existe.
    pub const DESCONHECIDO: &str = "desconhecido";
    /// Parâmetro faltando, do tipo errado ou inválido.
    pub const PARAMETRO: &str = "parametro";
    /// Erro ao ler o APK.
    pub const APK: &str = "apk";
    /// Erro ao falar com o adb ou com o aparelho.
    pub const ADB: &str = "adb";
    /// Erro de CDP (alvos, sessões, comandos).
    pub const CDP: &str = "cdp";
    /// Falha interna (pânico, thread que não abriu...).
    pub const INTERNO: &str = "interno";
    /// Requisições demais em andamento na mesma classe; tente de novo depois.
    pub const OCUPADO: &str = "ocupado";
}

/// Erro de um método, como vai no campo `erro` da resposta.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ErroMetodo {
    /// Um dos [`codigo`]s.
    pub codigo: &'static str,
    /// Frase curta em português.
    pub mensagem: String,
    /// Código mais fino da biblioteca (ex.: `aparelho_nao_encontrado`, `cdp.prazo`).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detalhe: Option<String>,
    /// Dados estruturados do erro (só erros do adb: `{"tipo": ..., ...}`).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dados: Option<Value>,
}

impl ErroMetodo {
    pub fn novo(codigo: &'static str, mensagem: impl Into<String>) -> ErroMetodo {
        ErroMetodo {
            codigo,
            mensagem: limpar(&mensagem.into(), LIMITE_MENSAGEM),
            detalhe: None,
            dados: None,
        }
    }

    pub fn com_detalhe(mut self, detalhe: impl Into<String>) -> ErroMetodo {
        self.detalhe = Some(detalhe.into());
        self
    }

    pub fn parametro(mensagem: impl Into<String>) -> ErroMetodo {
        ErroMetodo::novo(codigo::PARAMETRO, mensagem)
    }

    pub fn interno(mensagem: impl Into<String>) -> ErroMetodo {
        ErroMetodo::novo(codigo::INTERNO, mensagem)
    }

    pub fn desconhecido(metodo: &str) -> ErroMetodo {
        ErroMetodo::novo(
            codigo::DESCONHECIDO,
            format!("método desconhecido: {:?}", limpar(metodo, 64)),
        )
    }

    /// O erro como objeto JSON (`{codigo, mensagem, detalhe?, dados?}`).
    pub fn para_json(&self) -> Value {
        let mut m = Map::new();
        m.insert("codigo".into(), Value::String(self.codigo.into()));
        m.insert("mensagem".into(), Value::String(self.mensagem.clone()));
        if let Some(d) = &self.detalhe {
            m.insert("detalhe".into(), Value::String(d.clone()));
        }
        if let Some(d) = &self.dados {
            m.insert("dados".into(), d.clone());
        }
        Value::Object(m)
    }
}

impl From<ErroApk> for ErroMetodo {
    fn from(e: ErroApk) -> Self {
        let detalhe = match &e {
            ErroApk::Io(_) => "io",
            ErroApk::ZipInvalido(_) => "zip_invalido",
            ErroApk::EntradasDemais(_) => "entradas_demais",
            ErroApk::SemManifesto => "sem_manifesto",
            ErroApk::ArquivoGrande { .. } => "arquivo_grande",
            ErroApk::ManifestoInvalido(_) => "manifesto_invalido",
            ErroApk::SemPacote => "sem_pacote",
            ErroApk::PacoteInvalido(_) => "pacote_invalido",
        };
        ErroMetodo::novo(codigo::APK, e.to_string()).com_detalhe(detalhe)
    }
}

impl From<ErroAdb> for ErroMetodo {
    fn from(e: ErroAdb) -> Self {
        let mut erro = ErroMetodo::novo(codigo::ADB, e.to_string()).com_detalhe(e.codigo());
        erro.dados = serde_json::to_value(&e).ok();
        erro
    }
}

impl From<ErroCdp> for ErroMetodo {
    fn from(e: ErroCdp) -> Self {
        ErroMetodo::novo(codigo::CDP, e.to_string()).com_detalhe(e.codigo())
    }
}

/// Texto seguro para mensagem: sem caracteres de controle e com no máximo `max` caracteres.
pub fn limpar(texto: &str, max: usize) -> String {
    let mut s: String = texto
        .chars()
        .map(|c| if c.is_control() { ' ' } else { c })
        .take(max)
        .collect();
    if texto.chars().nth(max).is_some() {
        s.push('…');
    }
    s
}

fn travar<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

/// Coisas a fazer só depois que a resposta do pedido foi escrita (ex.: liberar os eventos
/// de uma sessão recém-ligada, para o trama ver o id da sessão antes dos avisos dela).
#[derive(Default)]
pub struct Contexto {
    liberacoes: Mutex<Vec<Sender<()>>>,
}

impl Contexto {
    pub fn novo() -> Contexto {
        Contexto::default()
    }

    /// Guarda um sinal que é liberado quando o contexto sai de escopo (depois da resposta).
    fn apos_resposta(&self, sinal: Sender<()>) {
        travar(&self.liberacoes).push(sinal);
    }
}

/// Estado do servidor: saída compartilhada e sessões CDP abertas.
pub struct Estado {
    saida: Saida,
    sessoes: Mutex<HashMap<String, Arc<Sessao>>>,
    proxima_sessao: AtomicU64,
    encerrando: AtomicBool,
    repassadores: Contador,
}

impl Estado {
    pub fn novo(saida: Saida) -> Arc<Estado> {
        Arc::new(Estado {
            saida,
            sessoes: Mutex::new(HashMap::new()),
            proxima_sessao: AtomicU64::new(1),
            encerrando: AtomicBool::new(false),
            repassadores: Contador::default(),
        })
    }

    pub fn saida(&self) -> &Saida {
        &self.saida
    }

    /// Quantas sessões CDP estão abertas.
    pub fn sessoes_abertas(&self) -> usize {
        travar(&self.sessoes).len()
    }

    fn sessao(&self, id: &str) -> Result<Arc<Sessao>, ErroMetodo> {
        travar(&self.sessoes).get(id).cloned().ok_or_else(|| {
            ErroMetodo::novo(
                codigo::CDP,
                format!("sessão desconhecida: {:?}", limpar(id, LIMITE_SESSAO)),
            )
            .com_detalhe("cdp.sessao_desconhecida")
        })
    }

    /// Recusa sessões novas, fecha as abertas (em paralelo) e espera os avisos
    /// `cdp.fechou` saírem, no máximo `prazo`. Pode ser chamado mais de uma vez.
    pub fn encerrar(&self, prazo: Duration) {
        self.encerrando.store(true, Ordering::SeqCst);
        let abertas: Vec<Arc<Sessao>> = travar(&self.sessoes).drain().map(|(_, s)| s).collect();
        thread::scope(|escopo| {
            for sessao in &abertas {
                let fio = thread::Builder::new()
                    .name("apk-star-fechar".into())
                    .spawn_scoped(escopo, || sessao.fechar());
                if fio.is_err() {
                    sessao.fechar();
                }
            }
        });
        drop(abertas);
        if !self.repassadores.esperar_zero(prazo) {
            registrar("alguns avisos de sessão não saíram antes do fim.");
        }
    }
}

/// Executa um método. `params` já é um objeto (ausente vira `{}`).
pub fn executar(
    estado: &Arc<Estado>,
    ctx: &Contexto,
    metodo: &str,
    params: &Map<String, Value>,
) -> Result<Value, ErroMetodo> {
    match metodo {
        "versao" => Ok(json!({"versao": VERSAO, "protocolo": PROTOCOLO})),
        "apk.ler" => {
            let caminho = caminho(params, "caminho")?;
            para_json(&ler_apk_seguro(&caminho)?)
        }
        "adb.aparelhos" => {
            let adb = adb(params)?;
            para_json(&adb.aparelhos()?)
        }
        "adb.instalar" => {
            let adb = adb(params)?;
            let serial = serial(params)?;
            let caminho = caminho(params, "caminho")?;
            adb.instalar(serial, &caminho)?;
            Ok(json!({}))
        }
        "adb.abrir" => {
            let adb = adb(params)?;
            let serial = serial(params)?;
            let pacote = pacote(params)?;
            let componente = adb.abrir_app(serial, pacote)?;
            Ok(json!({ "componente": componente }))
        }
        "adb.parar" => {
            let adb = adb(params)?;
            let serial = serial(params)?;
            let pacote = pacote(params)?;
            adb.parar_app(serial, pacote)?;
            Ok(json!({}))
        }
        "adb.webviews" => {
            let adb = adb(params)?;
            let serial = serial(params)?;
            para_json(&adb.webviews(serial)?)
        }
        "adb.encaminhar" => {
            let adb = adb(params)?;
            let serial = serial(params)?;
            let remoto = soquete(params)?;
            let porta_local = adb.encaminhar(serial, &remoto)?;
            Ok(json!({ "porta_local": porta_local }))
        }
        "adb.desencaminhar" => {
            let adb = adb(params)?;
            let serial = serial(params)?;
            let porta_local = porta(params, "porta_local")?;
            adb.desencaminhar(serial, porta_local)?;
            Ok(json!({}))
        }
        "cdp.alvos" => {
            let porta = porta(params, "porta")?;
            para_json(&star_cdp::alvos(porta)?)
        }
        "cdp.ligar" => cdp_ligar(estado, ctx, params),
        "cdp.enviar" => {
            let id = texto(params, "sessao", LIMITE_SESSAO)?;
            let metodo = texto(params, "metodo", LIMITE_METODO_CDP)?;
            let parametros = params.get("params").cloned().unwrap_or(Value::Null);
            let prazo = prazo(params)?;
            let sessao = estado.sessao(id)?;
            Ok(sessao.enviar(metodo, parametros, prazo)?)
        }
        "cdp.desligar" => {
            let id = texto(params, "sessao", LIMITE_SESSAO)?;
            let sessao = travar(&estado.sessoes).remove(id);
            match sessao {
                // o repassador da sessão manda o aviso `cdp.fechou`
                Some(s) => {
                    s.fechar();
                    Ok(json!({}))
                }
                None => Err(estado
                    .sessao(id)
                    .err()
                    .unwrap_or_else(|| ErroMetodo::interno("sessão sumiu"))),
            }
        }
        #[cfg(test)]
        "teste.panico" => panic!("pânico de teste"),
        _ => Err(ErroMetodo::desconhecido(metodo)),
    }
}

fn para_json<T: Serialize>(valor: &T) -> Result<Value, ErroMetodo> {
    serde_json::to_value(valor)
        .map_err(|e| ErroMetodo::interno(format!("não deu para montar o JSON: {e}")))
}

/// Lê um APK conferindo antes que é um arquivo comum e de tamanho aceitável
/// (`/dev/zero` ou um FIFO prenderiam a leitura para sempre).
pub fn ler_apk_seguro(caminho: &Path) -> Result<ApkInfo, ErroMetodo> {
    let mostrar = limpar(&caminho.display().to_string(), 300);
    let meta = std::fs::metadata(caminho).map_err(|e| {
        ErroMetodo::novo(codigo::APK, format!("não deu para abrir {mostrar}: {e}"))
            .com_detalhe("io")
    })?;
    if !meta.is_file() {
        return Err(
            ErroMetodo::novo(codigo::APK, format!("{mostrar} não é um arquivo comum"))
                .com_detalhe("nao_e_arquivo"),
        );
    }
    if meta.len() > LIMITE_APK {
        return Err(ErroMetodo::novo(
            codigo::APK,
            format!("{mostrar} passa do limite de {LIMITE_APK} bytes"),
        )
        .com_detalhe("arquivo_grande"));
    }
    Ok(star_apk::ler_apk(caminho)?)
}

fn cdp_ligar(
    estado: &Arc<Estado>,
    ctx: &Contexto,
    params: &Map<String, Value>,
) -> Result<Value, ErroMetodo> {
    let ws = texto(params, "ws", LIMITE_WS)?;
    let url = texto_opcional(params, "url", LIMITE_URL)?;
    let recusa_limite = || {
        ErroMetodo::novo(
            codigo::CDP,
            format!("já há {LIMITE_SESSOES} sessões abertas; feche alguma antes"),
        )
        .com_detalhe("cdp.sessoes_demais")
    };
    let recusa_fim = || {
        ErroMetodo::novo(codigo::CDP, "o apk-star está encerrando").com_detalhe("cdp.encerrando")
    };
    if estado.encerrando.load(Ordering::SeqCst) {
        return Err(recusa_fim());
    }
    if estado.sessoes_abertas() >= LIMITE_SESSOES {
        return Err(recusa_limite());
    }

    // fila limitada: com a saída lenta, a leitura do soquete espera (contrapressão no
    // TCP) em vez de acumular eventos na memória. Com a url atual do alvo,
    // `Page.navigate` aceita também a mesma origem.
    let (avisos, eventos) = mpsc::sync_channel(LIMITE_FILA_EVENTOS);
    let sessao = Sessao::ligar_com_fila(ws, url, avisos)?;
    let sessao = Arc::new(sessao);
    let id = format!("s{}", estado.proxima_sessao.fetch_add(1, Ordering::Relaxed));
    {
        let mut mapa = travar(&estado.sessoes);
        let erro = if estado.encerrando.load(Ordering::SeqCst) {
            Some(recusa_fim())
        } else if mapa.len() >= LIMITE_SESSOES {
            Some(recusa_limite())
        } else {
            None
        };
        if let Some(erro) = erro {
            drop(mapa);
            sessao.fechar();
            return Err(erro);
        }
        mapa.insert(id.clone(), Arc::clone(&sessao));
    }

    let (sinal, liberado) = mpsc::channel();
    let guarda = estado.repassadores.entrar();
    let est = Arc::clone(estado);
    let id_fio = id.clone();
    let fio = thread::Builder::new()
        .name("apk-star-eventos".into())
        .spawn(move || repassar(est, id_fio, eventos, liberado, guarda));
    if let Err(e) = fio {
        let s = travar(&estado.sessoes).remove(&id);
        if let Some(s) = s {
            s.fechar();
        }
        return Err(ErroMetodo::interno(format!(
            "não deu para abrir a thread de eventos: {e}"
        )));
    }
    ctx.apos_resposta(sinal);
    Ok(json!({ "sessao": id }))
}

/// Repassa os eventos de uma sessão como avisos `cdp.evento`, e o fim dela como `cdp.fechou`.
fn repassar(
    estado: Arc<Estado>,
    id: String,
    eventos: Receiver<Evento>,
    liberado: Receiver<()>,
    _guarda: Guarda,
) {
    // espera a resposta do `cdp.ligar` sair (o sinal só cai quando o contexto acaba)
    let _ = liberado.recv();
    let mut motivo = None;
    for evento in eventos.iter() {
        if evento.fechou() {
            motivo = evento
                .params
                .get("motivo")
                .and_then(Value::as_str)
                .map(|m| limpar(m, 300));
            break;
        }
        let aviso = json!({
            "aviso": "cdp.evento",
            "dados": {"sessao": id, "metodo": evento.metodo, "params": evento.params},
        });
        if estado.saida.escrever(&aviso).is_err() {
            // saída fechada: continua consumindo até o fim para não segurar memória
            continue;
        }
    }
    // tira do registro fora da trava (o Drop da sessão espera a thread dela)
    let sessao = travar(&estado.sessoes).remove(&id);
    drop(sessao);
    let _ = estado.saida.escrever(&json!({
        "aviso": "cdp.fechou",
        "dados": {"sessao": id, "motivo": motivo},
    }));
}

// ---- parâmetros ----

fn texto<'a>(p: &'a Map<String, Value>, nome: &str, max: usize) -> Result<&'a str, ErroMetodo> {
    texto_opcional(p, nome, max)?
        .ok_or_else(|| ErroMetodo::parametro(format!("falta o parâmetro \"{nome}\"")))
}

fn texto_opcional<'a>(
    p: &'a Map<String, Value>,
    nome: &str,
    max: usize,
) -> Result<Option<&'a str>, ErroMetodo> {
    match p.get(nome) {
        None | Some(Value::Null) => Ok(None),
        Some(Value::String(s)) => {
            if s.is_empty() {
                Err(ErroMetodo::parametro(format!(
                    "o parâmetro \"{nome}\" está vazio"
                )))
            } else if s.len() > max {
                Err(ErroMetodo::parametro(format!(
                    "o parâmetro \"{nome}\" passa de {max} bytes"
                )))
            } else if s.contains('\0') {
                Err(ErroMetodo::parametro(format!(
                    "o parâmetro \"{nome}\" tem caractere nulo"
                )))
            } else {
                Ok(Some(s))
            }
        }
        Some(_) => Err(ErroMetodo::parametro(format!(
            "o parâmetro \"{nome}\" deve ser texto"
        ))),
    }
}

fn caminho(p: &Map<String, Value>, nome: &str) -> Result<PathBuf, ErroMetodo> {
    Ok(PathBuf::from(texto(p, nome, LIMITE_CAMINHO)?))
}

fn porta_de(v: &Value, nome: &str) -> Result<u16, ErroMetodo> {
    v.as_u64()
        .filter(|n| (1..=65535).contains(n))
        .and_then(|n| u16::try_from(n).ok())
        .ok_or_else(|| {
            ErroMetodo::parametro(format!(
                "o parâmetro \"{nome}\" deve ser um número de 1 a 65535"
            ))
        })
}

fn porta(p: &Map<String, Value>, nome: &str) -> Result<u16, ErroMetodo> {
    match p.get(nome) {
        None | Some(Value::Null) => Err(ErroMetodo::parametro(format!(
            "falta o parâmetro \"{nome}\""
        ))),
        Some(v) => porta_de(v, nome),
    }
}

/// Cliente do adb na `porta` dos parâmetros (padrão 5037).
fn adb(p: &Map<String, Value>) -> Result<Adb, ErroMetodo> {
    let porta = match p.get("porta") {
        None | Some(Value::Null) => PORTA_PADRAO,
        Some(v) => porta_de(v, "porta")?,
    };
    Ok(Adb::novo(porta))
}

fn serial(p: &Map<String, Value>) -> Result<&str, ErroMetodo> {
    let s = texto(p, "serial", LIMITE_SERIAL)?;
    if star_adb::serial_valido(s) {
        Ok(s)
    } else {
        Err(ErroMetodo::parametro(format!(
            "serial inválido: {:?}",
            limpar(s, 64)
        )))
    }
}

fn pacote(p: &Map<String, Value>) -> Result<&str, ErroMetodo> {
    let s = texto(p, "pacote", LIMITE_PACOTE)?;
    if star_adb::nome_de_pacote_valido(s) {
        Ok(s)
    } else {
        Err(ErroMetodo::parametro(format!(
            "nome de pacote inválido: {:?}",
            limpar(s, 64)
        )))
    }
}

/// `soquete`: `localabstract:<nome>` ou só `<nome>`.
fn soquete(p: &Map<String, Value>) -> Result<String, ErroMetodo> {
    let s = texto(p, "soquete", 300)?;
    let remoto = if s.starts_with("localabstract:") {
        s.to_string()
    } else {
        format!("localabstract:{s}")
    };
    if star_adb::remoto_valido(&remoto) {
        Ok(remoto)
    } else {
        Err(ErroMetodo::parametro(format!(
            "soquete inválido: {:?}; só vale localabstract:<nome> com [A-Za-z0-9_.-]",
            limpar(s, 64)
        )))
    }
}

fn prazo(p: &Map<String, Value>) -> Result<Duration, ErroMetodo> {
    match p.get("prazo_ms") {
        None | Some(Value::Null) => Ok(PRAZO_CDP_PADRAO),
        Some(v) => v
            .as_u64()
            .filter(|n| (1..=PRAZO_CDP_MAXIMO_MS).contains(n))
            .map(Duration::from_millis)
            .ok_or_else(|| {
                ErroMetodo::parametro(format!(
                    "o parâmetro \"prazo_ms\" deve ser um número de 1 a {PRAZO_CDP_MAXIMO_MS}"
                ))
            }),
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::protocolo::testes::Captura;

    fn estado() -> Arc<Estado> {
        Estado::novo(Saida::nova(Captura::default()))
    }

    fn rodar(metodo: &str, params: Value) -> Result<Value, ErroMetodo> {
        let Value::Object(p) = params else {
            panic!("params de teste não é objeto")
        };
        executar(&estado(), &Contexto::novo(), metodo, &p)
    }

    fn codigo_de(r: Result<Value, ErroMetodo>) -> (&'static str, String) {
        let e = r.unwrap_err();
        (e.codigo, e.mensagem)
    }

    #[test]
    fn versao_tem_protocolo() {
        let v = rodar("versao", json!({})).unwrap();
        assert_eq!(v, json!({"versao": VERSAO, "protocolo": 1}));
    }

    #[test]
    fn metodo_desconhecido() {
        let (c, m) = codigo_de(rodar("apk.apagar\u{1b}[2J", json!({})));
        assert_eq!(c, codigo::DESCONHECIDO);
        assert!(!m.contains('\u{1b}'));
    }

    #[test]
    fn parametros_conferidos() {
        let casos = [
            ("apk.ler", json!({})),
            ("apk.ler", json!({"caminho": 3})),
            ("apk.ler", json!({"caminho": ""})),
            ("apk.ler", json!({"caminho": "a\u{0}b"})),
            ("apk.ler", json!({"caminho": "x".repeat(5000)})),
            ("adb.aparelhos", json!({"porta": 0})),
            ("adb.aparelhos", json!({"porta": 70000})),
            ("adb.aparelhos", json!({"porta": "5037"})),
            ("adb.aparelhos", json!({"porta": 5037.5})),
            ("adb.aparelhos", json!({"porta": -1})),
            ("adb.abrir", json!({"serial": "emulator-5554"})),
            ("adb.abrir", json!({"serial": "a;b", "pacote": "com.x.y"})),
            (
                "adb.abrir",
                json!({"serial": "e", "pacote": "com.x;reboot"}),
            ),
            ("adb.abrir", json!({"serial": "e", "pacote": "semponto"})),
            ("adb.parar", json!({"serial": "e", "pacote": "com x"})),
            ("adb.instalar", json!({"serial": "e"})),
            ("adb.webviews", json!({"serial": "$(reboot)"})),
            (
                "adb.encaminhar",
                json!({"serial": "e", "soquete": "tcp:80"}),
            ),
            ("adb.encaminhar", json!({"serial": "e", "soquete": "a/b"})),
            ("adb.encaminhar", json!({"serial": "e"})),
            ("adb.desencaminhar", json!({"serial": "e"})),
            (
                "adb.desencaminhar",
                json!({"serial": "e", "porta_local": 0}),
            ),
            ("cdp.alvos", json!({})),
            ("cdp.alvos", json!({"porta": 65536})),
            ("cdp.ligar", json!({})),
            ("cdp.ligar", json!({"ws": ["x"]})),
            ("cdp.enviar", json!({"sessao": "s1"})),
            (
                "cdp.enviar",
                json!({"sessao": "s1", "metodo": "Runtime.enable", "prazo_ms": 0}),
            ),
            ("cdp.desligar", json!({})),
        ];
        for (metodo, params) in casos {
            let r = rodar(metodo, params.clone());
            let e = r.expect_err(metodo);
            assert_eq!(e.codigo, codigo::PARAMETRO, "{metodo} {params}: {e:?}");
        }
    }

    #[test]
    fn soquete_aceita_nome_curto() {
        let p = json!({"soquete": "webview_devtools_remote_123"});
        let Value::Object(p) = p else { panic!() };
        assert_eq!(
            soquete(&p).unwrap(),
            "localabstract:webview_devtools_remote_123"
        );
    }

    #[test]
    fn sessao_desconhecida() {
        let e = rodar(
            "cdp.enviar",
            json!({"sessao": "s9", "metodo": "Runtime.enable"}),
        )
        .unwrap_err();
        assert_eq!(e.codigo, codigo::CDP);
        assert_eq!(e.detalhe.as_deref(), Some("cdp.sessao_desconhecida"));
        let e = rodar("cdp.desligar", json!({"sessao": "s9"})).unwrap_err();
        assert_eq!(e.detalhe.as_deref(), Some("cdp.sessao_desconhecida"));
    }

    #[test]
    fn ws_de_fora_recusado() {
        for ws in [
            "ws://example.com:9222/devtools/page/1",
            "wss://127.0.0.1:9222/x",
            "ws://127.0.0.1@evil:9222/x",
            "http://127.0.0.1:9222/",
        ] {
            let e = rodar("cdp.ligar", json!({ "ws": ws })).unwrap_err();
            assert_eq!(e.codigo, codigo::CDP, "{ws}");
            assert_eq!(e.detalhe.as_deref(), Some("cdp.endereco_recusado"), "{ws}");
        }
    }

    #[test]
    fn apk_que_nao_e_arquivo() {
        let e = ler_apk_seguro(&std::env::temp_dir()).unwrap_err();
        assert_eq!(e.codigo, codigo::APK);
        assert_eq!(e.detalhe.as_deref(), Some("nao_e_arquivo"));
        let e = ler_apk_seguro(Path::new("/nao/existe/x.apk")).unwrap_err();
        assert_eq!(e.detalhe.as_deref(), Some("io"));
    }

    #[test]
    fn erros_das_bibliotecas() {
        let e: ErroMetodo = ErroAdb::AparelhoNaoEncontrado { serial: "x".into() }.into();
        assert_eq!(e.codigo, codigo::ADB);
        assert_eq!(e.detalhe.as_deref(), Some("aparelho_nao_encontrado"));
        assert_eq!(e.dados.as_ref().unwrap()["tipo"], "aparelho_nao_encontrado");
        let e: ErroMetodo = ErroCdp::Prazo.into();
        assert_eq!(e.codigo, codigo::CDP);
        assert_eq!(e.detalhe.as_deref(), Some("cdp.prazo"));
        let e: ErroMetodo = ErroApk::SemManifesto.into();
        assert_eq!(e.codigo, codigo::APK);
        assert_eq!(e.detalhe.as_deref(), Some("sem_manifesto"));
        let j = e.para_json();
        assert_eq!(j["codigo"], "apk");
        assert!(j.get("dados").is_none());
    }

    #[test]
    fn limpar_corta_e_tira_controle() {
        assert_eq!(limpar("a\nb", 10), "a b");
        assert_eq!(limpar("ação", 2), "aç…");
        assert_eq!(limpar("abc", 3), "abc");
    }

    #[test]
    fn apk_ler_de_fixture() {
        let dir = std::env::temp_dir().join(format!("apk-star-metodos-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let arq = dir.join("x.apk");
        star_apk::fixtures::ApkFalso::novo("com.exemplo.unidade")
            .versao(3, "1.0")
            .gravar(&arq)
            .unwrap();
        let v = rodar("apk.ler", json!({"caminho": arq.to_str().unwrap()})).unwrap();
        assert_eq!(v["pacote"], "com.exemplo.unidade");
        assert_eq!(v["versao_codigo"], 3);
        let _ = std::fs::remove_dir_all(&dir);
    }
}
