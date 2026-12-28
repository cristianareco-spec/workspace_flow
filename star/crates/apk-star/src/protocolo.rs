//! Servidor de JSON em linhas (`apk-star --stdio`).
//!
//! - Requisição: `{"id": 1, "metodo": "apk.ler", "params": {...}}` (uma por linha).
//! - Resposta: `{"id": 1, "ok": true, "resultado": ...}` ou
//!   `{"id": 1, "ok": false, "erro": {"codigo", "mensagem", "detalhe"?, "dados"?}}`.
//! - Aviso (sem id): `{"aviso": "cdp.evento" | "cdp.fechou", "dados": {...}}`.
//!
//! A linha é conferida na thread principal; cada requisição roda na sua thread e a resposta
//! sai quando ela termina. A leitura do stdin nunca espera vaga: há limites separados para
//! `cdp.enviar` ([`LIMITE_CDP_ENVIAR`], que só espera resposta e pode levar até 5 min),
//! `cdp.desligar` ([`LIMITE_CONTROLE`]) e o resto ([`LIMITE_SIMULTANEAS`]); sem vaga, a
//! requisição recebe na hora o erro `ocupado`, com o id dela. `versao` é respondida na
//! própria thread principal. Pânico vira erro `interno` da requisição. Linha acima de
//! [`LIMITE_LINHA`] é recusada sem ser guardada. stdout só tem JSON; registros vão para
//! stderr. No fim do stdin, fecha as sessões CDP e devolve.

use std::io::{self, BufRead, Write};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use serde_json::{Map, Value, json};

use crate::contador::{Contador, Guarda};
use crate::metodos::{Contexto, ErroMetodo, Estado, codigo, executar, limpar};

/// Maior linha aceita (sem o `\n`).
pub const LIMITE_LINHA: usize = 16 * 1024 * 1024;
/// Requisições gerais (apk, adb, cdp.alvos, cdp.ligar) em andamento ao mesmo tempo.
pub const LIMITE_SIMULTANEAS: usize = 64;
/// `cdp.enviar` esperando resposta ao mesmo tempo (a espera é barata).
pub const LIMITE_CDP_ENVIAR: usize = 256;
/// `cdp.desligar` em andamento ao mesmo tempo.
pub const LIMITE_CONTROLE: usize = 64;
/// Quanto esperar as requisições em andamento depois do fim do stdin.
pub const PRAZO_ENCERRAMENTO: Duration = Duration::from_secs(5);
/// Quanto esperar os avisos `cdp.fechou` saírem no fim.
const PRAZO_AVISOS: Duration = Duration::from_secs(2);
/// Maior `id` em texto aceito.
const LIMITE_ID: usize = 256;
/// Maior nome de método aceito.
const LIMITE_METODO: usize = 128;
/// Pilha das threads de requisição.
const PILHA: usize = 4 * 1024 * 1024;

/// Escreve uma linha em stderr, sem nunca entrar em pânico.
pub fn registrar(mensagem: &str) {
    let _ = writeln!(io::stderr().lock(), "apk-star: {mensagem}");
}

/// Saída compartilhada: cada valor vira uma linha inteira, escrita sob trava.
#[derive(Clone)]
pub struct Saida(Arc<Mutex<Box<dyn Write + Send>>>);

impl Saida {
    pub fn nova<W: Write + Send + 'static>(w: W) -> Saida {
        Saida(Arc::new(Mutex::new(Box::new(w))))
    }

    /// Escreve `valor` como uma linha de JSON e esvazia o buffer.
    pub fn escrever(&self, valor: &Value) -> io::Result<()> {
        let mut linha = serde_json::to_vec(valor).map_err(io::Error::other)?;
        linha.push(b'\n');
        let mut w = self.0.lock().unwrap_or_else(|e| e.into_inner());
        w.write_all(&linha)?;
        w.flush()
    }
}

/// Resultado de [`ler_linha`].
#[derive(Debug, PartialEq, Eq)]
pub enum Linha {
    /// Uma linha (sem `\n` nem `\r` final).
    Texto(Vec<u8>),
    /// Linha acima do limite; foi descartada até o `\n`.
    Grande,
    /// Fim da entrada.
    Fim,
}

/// Lê uma linha guardando no máximo `limite` bytes; o excesso é descartado até o `\n`.
pub fn ler_linha<R: BufRead>(r: &mut R, limite: usize) -> io::Result<Linha> {
    let mut buf = Vec::new();
    let mut grande = false;
    let mut leu_algo = false;
    loop {
        let disponivel = match r.fill_buf() {
            Ok(d) => d,
            Err(e) if e.kind() == io::ErrorKind::Interrupted => continue,
            Err(e) => return Err(e),
        };
        if disponivel.is_empty() {
            // fim da entrada: a última linha pode vir sem `\n`
            if !leu_algo {
                return Ok(Linha::Fim);
            }
            let linha = aparar_cr(buf);
            return Ok(if grande || linha.len() > limite {
                Linha::Grande
            } else {
                Linha::Texto(linha)
            });
        }
        leu_algo = true;
        let (pedaco, achou_fim) = match disponivel.iter().position(|&b| b == b'\n') {
            Some(i) => (&disponivel[..i], true),
            None => (disponivel, false),
        };
        if !grande {
            if buf.len().saturating_add(pedaco.len()) > limite.saturating_add(1) {
                // o `+1` deixa passar um `\r` final de uma linha no limite
                grande = true;
                buf = Vec::new();
            } else {
                buf.extend_from_slice(pedaco);
            }
        }
        let consumir = pedaco.len() + usize::from(achou_fim);
        r.consume(consumir);
        if achou_fim {
            if grande {
                return Ok(Linha::Grande);
            }
            let linha = aparar_cr(buf);
            if linha.len() > limite {
                return Ok(Linha::Grande);
            }
            return Ok(Linha::Texto(linha));
        }
    }
}

fn aparar_cr(mut v: Vec<u8>) -> Vec<u8> {
    if v.last() == Some(&b'\r') {
        v.pop();
    }
    v
}

/// Requisição já conferida.
#[derive(Debug, PartialEq)]
pub struct Pedido {
    pub id: Value,
    pub metodo: String,
    pub params: Map<String, Value>,
}

/// Requisição recusada: o id (ou `null`) e o erro.
pub type Recusa = Box<(Value, ErroMetodo)>;

/// Confere uma linha. No erro, devolve o id (ou `null`, se não deu para achar) e o erro.
pub fn interpretar(linha: &[u8]) -> Result<Pedido, Recusa> {
    let valor: Value = serde_json::from_slice(linha).map_err(|e| {
        Box::new((
            Value::Null,
            ErroMetodo::novo(codigo::JSON, format!("a linha não é JSON válido: {e}")),
        ))
    })?;
    let Value::Object(mut obj) = valor else {
        return Err(Box::new((
            Value::Null,
            ErroMetodo::novo(codigo::REQUISICAO, "a requisição deve ser um objeto JSON"),
        )));
    };
    let id = match obj.remove("id") {
        Some(v @ Value::Number(_)) => v,
        Some(Value::String(s)) if s.len() <= LIMITE_ID => Value::String(s),
        Some(Value::String(_)) => {
            return Err(Box::new((
                Value::Null,
                ErroMetodo::novo(
                    codigo::REQUISICAO,
                    format!("o id em texto passa de {LIMITE_ID} bytes"),
                ),
            )));
        }
        None | Some(Value::Null) => {
            return Err(Box::new((
                Value::Null,
                ErroMetodo::novo(codigo::REQUISICAO, "falta o id da requisição"),
            )));
        }
        Some(_) => {
            return Err(Box::new((
                Value::Null,
                ErroMetodo::novo(codigo::REQUISICAO, "o id deve ser número ou texto"),
            )));
        }
    };
    let metodo = match obj.remove("metodo") {
        Some(Value::String(m)) if !m.is_empty() && m.len() <= LIMITE_METODO => m,
        Some(Value::String(m)) if !m.is_empty() => {
            return Err(Box::new((
                id,
                ErroMetodo::desconhecido(&m.chars().take(64).collect::<String>()),
            )));
        }
        _ => {
            return Err(Box::new((
                id,
                ErroMetodo::novo(codigo::REQUISICAO, "falta o \"metodo\" (texto)"),
            )));
        }
    };
    let params = match obj.remove("params") {
        None | Some(Value::Null) => Map::new(),
        Some(Value::Object(p)) => p,
        Some(_) => {
            return Err(Box::new((
                id,
                ErroMetodo::parametro("\"params\" deve ser um objeto"),
            )));
        }
    };
    Ok(Pedido { id, metodo, params })
}

pub fn resposta_ok(id: Value, resultado: Value) -> Value {
    json!({"id": id, "ok": true, "resultado": resultado})
}

pub fn resposta_erro(id: Value, erro: &ErroMetodo) -> Value {
    json!({"id": id, "ok": false, "erro": erro.para_json()})
}

/// Texto de um pânico, para o registro.
fn texto_do_panico(p: &(dyn std::any::Any + Send)) -> String {
    if let Some(s) = p.downcast_ref::<&str>() {
        (*s).to_string()
    } else if let Some(s) = p.downcast_ref::<String>() {
        s.clone()
    } else {
        "pânico sem mensagem".into()
    }
}

/// Escreve uma resposta, registrando no stderr se não der.
fn responder(estado: &Estado, resposta: &Value) {
    if let Err(e) = estado.saida().escrever(resposta) {
        registrar(&format!("não deu para escrever a resposta: {e}"));
    }
}

/// Executa um pedido já conferido (com `catch_unwind`) e escreve a resposta.
pub fn executar_pedido(estado: &Arc<Estado>, pedido: Pedido) {
    let Pedido { id, metodo, params } = pedido;
    let ctx = Contexto::novo();
    let r = catch_unwind(AssertUnwindSafe(|| {
        executar(estado, &ctx, &metodo, &params)
    }));
    let resposta = match r {
        Ok(Ok(resultado)) => resposta_ok(id, resultado),
        Ok(Err(erro)) => resposta_erro(id, &erro),
        Err(p) => {
            registrar(&format!(
                "pânico em {}: {}",
                limpar(&metodo, 64),
                limpar(&texto_do_panico(&*p), 300)
            ));
            resposta_erro(
                id,
                &ErroMetodo::interno(format!("falha interna em {}", limpar(&metodo, 64))),
            )
        }
    };
    responder(estado, &resposta);
    // só agora: libera o que esperava a resposta sair (eventos de sessão nova)
    drop(ctx);
}

/// Vagas por classe de requisição.
#[derive(Default)]
struct Vagas {
    geral: Contador,
    cdp_enviar: Contador,
    controle: Contador,
}

impl Vagas {
    fn da_classe(&self, metodo: &str) -> (&Contador, usize) {
        match metodo {
            "cdp.enviar" => (&self.cdp_enviar, LIMITE_CDP_ENVIAR),
            "cdp.desligar" => (&self.controle, LIMITE_CONTROLE),
            _ => (&self.geral, LIMITE_SIMULTANEAS),
        }
    }

    fn em_andamento(&self) -> usize {
        self.geral.atual() + self.cdp_enviar.atual() + self.controle.atual()
    }

    /// Espera todas as classes zerarem, no máximo `prazo` no total.
    fn esperar_zero(&self, prazo: Duration) -> bool {
        let fim = std::time::Instant::now() + prazo;
        [&self.geral, &self.cdp_enviar, &self.controle]
            .iter()
            .all(|c| c.esperar_zero(fim.saturating_duration_since(std::time::Instant::now())))
    }
}

/// Abre uma thread de requisição.
type AbrirThread = fn(Box<dyn FnOnce() + Send>) -> io::Result<()>;

fn abrir_thread(f: Box<dyn FnOnce() + Send>) -> io::Result<()> {
    thread::Builder::new()
        .name("apk-star-pedido".into())
        .stack_size(PILHA)
        .spawn(f)
        .map(drop)
}

/// Confere a linha na thread principal e despacha: `versao` na hora; o resto numa thread,
/// se a classe dele tiver vaga (senão, erro `ocupado` com o id).
fn receber(estado: &Arc<Estado>, vagas: &Vagas, linha: &[u8], abrir: AbrirThread) {
    let pedido = match catch_unwind(|| interpretar(linha)) {
        Err(p) => {
            registrar(&format!(
                "pânico ao ler a requisição: {}",
                limpar(&texto_do_panico(&*p), 300)
            ));
            let erro = ErroMetodo::interno("falha interna ao ler a requisição");
            responder(estado, &resposta_erro(Value::Null, &erro));
            return;
        }
        Ok(Err(recusa)) => {
            let (id, erro) = *recusa;
            responder(estado, &resposta_erro(id, &erro));
            return;
        }
        Ok(Ok(p)) => p,
    };
    if pedido.metodo == "versao" {
        executar_pedido(estado, pedido);
        return;
    }
    let (contador, limite) = vagas.da_classe(&pedido.metodo);
    let Some(guarda) = contador.tentar_entrar(limite) else {
        let erro = ErroMetodo::novo(
            codigo::OCUPADO,
            format!(
                "já há {limite} requisições de {} em andamento; tente de novo depois",
                limpar(&pedido.metodo, 64)
            ),
        );
        responder(estado, &resposta_erro(pedido.id, &erro));
        return;
    };
    let id = pedido.id.clone();
    let est = Arc::clone(estado);
    let tarefa: Box<dyn FnOnce() + Send> = Box::new(move || {
        let _guarda: Guarda = guarda;
        executar_pedido(&est, pedido);
    });
    if let Err(e) = abrir(tarefa) {
        // a tarefa (e a vaga) já foi descartada; responde com o id certo
        registrar(&format!("não deu para abrir uma thread: {e}"));
        let erro = ErroMetodo::interno("não deu para abrir uma thread para a requisição");
        responder(estado, &resposta_erro(id, &erro));
    }
}

/// Serve requisições de `entrada` até o fim, escrevendo respostas e avisos em `saida`.
/// No fim, fecha as sessões CDP e espera as requisições em andamento (com prazo).
pub fn servir<R: BufRead, W: Write + Send + 'static>(mut entrada: R, saida: W) -> io::Result<()> {
    let estado = Estado::novo(Saida::nova(saida));
    let vagas = Vagas::default();
    let resultado = loop {
        match ler_linha(&mut entrada, LIMITE_LINHA) {
            Ok(Linha::Fim) => break Ok(()),
            Ok(Linha::Grande) => {
                registrar("linha acima de 16 MiB recusada.");
                let erro = ErroMetodo::novo(
                    codigo::LINHA_GRANDE,
                    "a linha passa de 16 MiB e foi recusada",
                );
                let _ = estado.saida().escrever(&resposta_erro(Value::Null, &erro));
            }
            Ok(Linha::Texto(t)) => {
                if t.iter().all(u8::is_ascii_whitespace) {
                    continue;
                }
                receber(&estado, &vagas, &t, abrir_thread);
            }
            Err(e) => break Err(e),
        }
    };
    estado.encerrar(PRAZO_AVISOS);
    if !vagas.esperar_zero(PRAZO_ENCERRAMENTO) {
        registrar(&format!(
            "saindo com {} requisições em andamento.",
            vagas.em_andamento()
        ));
    }
    // sessões ligadas enquanto esperávamos já são recusadas; isto só garante o fim
    estado.encerrar(PRAZO_AVISOS);
    resultado
}

#[cfg(test)]
pub(crate) mod testes {
    use super::*;
    use std::io::Cursor;

    /// Saída em memória para os testes.
    #[derive(Clone, Default)]
    pub(crate) struct Captura(pub Arc<Mutex<Vec<u8>>>);

    impl Write for Captura {
        fn write(&mut self, b: &[u8]) -> io::Result<usize> {
            self.0.lock().unwrap().extend_from_slice(b);
            Ok(b.len())
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    impl Captura {
        pub(crate) fn linhas(&self) -> Vec<Value> {
            let bytes = self.0.lock().unwrap().clone();
            String::from_utf8(bytes)
                .unwrap()
                .lines()
                .map(|l| serde_json::from_str(l).unwrap())
                .collect()
        }
    }

    fn todas(entrada: &[u8], limite: usize) -> Vec<Linha> {
        let mut r = io::BufReader::with_capacity(4, Cursor::new(entrada.to_vec()));
        let mut v = Vec::new();
        loop {
            let l = ler_linha(&mut r, limite).unwrap();
            let fim = l == Linha::Fim;
            v.push(l);
            if fim {
                return v;
            }
        }
    }

    fn t(s: &str) -> Linha {
        Linha::Texto(s.as_bytes().to_vec())
    }

    #[test]
    fn linhas_basicas() {
        assert_eq!(todas(b"", 10), vec![Linha::Fim]);
        assert_eq!(
            todas(b"a\nbc\r\n\nd", 10),
            vec![t("a"), t("bc"), t(""), t("d"), Linha::Fim]
        );
    }

    #[test]
    fn linha_no_limite_e_acima() {
        assert_eq!(todas(b"12345\n", 5), vec![t("12345"), Linha::Fim]);
        assert_eq!(todas(b"12345\r\n", 5), vec![t("12345"), Linha::Fim]);
        assert_eq!(
            todas(b"123456\nok\n", 5),
            vec![Linha::Grande, t("ok"), Linha::Fim]
        );
        assert_eq!(
            todas(b"12345\r\r\nok", 5),
            vec![Linha::Grande, t("ok"), Linha::Fim]
        );
        assert_eq!(
            todas(b"1234567890123\nab", 5),
            vec![Linha::Grande, t("ab"), Linha::Fim]
        );
        assert_eq!(todas(b"1234567890123", 5), vec![Linha::Grande, Linha::Fim]);
        assert_eq!(todas(b"123456", 5), vec![Linha::Grande, Linha::Fim]);
        assert_eq!(todas(b"12345\r", 5), vec![t("12345"), Linha::Fim]);
    }

    #[test]
    fn interpretar_requisicoes() {
        let p = interpretar(br#"{"id":1,"metodo":"versao"}"#).unwrap();
        assert_eq!(p.id, json!(1));
        assert!(p.params.is_empty());
        let p = interpretar(br#"{"id":"a","metodo":"x","params":null}"#).unwrap();
        assert_eq!(p.id, json!("a"));

        let erro = |l: &[u8]| *interpretar(l).unwrap_err();
        assert_eq!(erro(b"{").1.codigo, codigo::JSON);
        assert_eq!(erro(b"\xff\xfe").1.codigo, codigo::JSON);
        assert_eq!(erro(b"[1]").1.codigo, codigo::REQUISICAO);
        assert_eq!(erro(br#"{"metodo":"versao"}"#).1.codigo, codigo::REQUISICAO);
        assert_eq!(
            erro(br#"{"id":{},"metodo":"versao"}"#).1.codigo,
            codigo::REQUISICAO
        );
        assert_eq!(erro(br#"{"id":true,"metodo":"versao"}"#).0, Value::Null);
        let (id, e) = erro(br#"{"id":7}"#);
        assert_eq!((id, e.codigo), (json!(7), codigo::REQUISICAO));
        let (id, e) = erro(br#"{"id":7,"metodo":"versao","params":[1]}"#);
        assert_eq!((id, e.codigo), (json!(7), codigo::PARAMETRO));
        let longo = format!(r#"{{"id":"{}","metodo":"versao"}}"#, "x".repeat(300));
        assert_eq!(erro(longo.as_bytes()).1.codigo, codigo::REQUISICAO);
        let longo = format!(r#"{{"id":2,"metodo":"{}"}}"#, "x".repeat(300));
        assert_eq!(erro(longo.as_bytes()).1.codigo, codigo::DESCONHECIDO);
        // JSON fundo demais não estoura a pilha
        let fundo = format!(
            r#"{{"id":1,"metodo":"versao","params":{{"a":{}{}}}}}"#,
            "[".repeat(100_000),
            "]".repeat(100_000)
        );
        assert_eq!(erro(fundo.as_bytes()).1.codigo, codigo::JSON);
    }

    fn servir_texto(entrada: &str) -> Vec<Value> {
        let cap = Captura::default();
        servir(Cursor::new(entrada.as_bytes().to_vec()), cap.clone()).unwrap();
        cap.linhas()
    }

    fn por_id(linhas: &[Value], id: Value) -> Value {
        linhas
            .iter()
            .find(|l| l["id"] == id)
            .cloned()
            .unwrap_or_else(|| panic!("sem resposta para {id}: {linhas:?}"))
    }

    #[test]
    fn serve_e_responde_cada_linha() {
        let linhas = servir_texto(concat!(
            "{\"id\":1,\"metodo\":\"versao\"}\n",
            "\n   \n",
            "não é json\n",
            "{\"id\":\"b\",\"metodo\":\"nada.disso\"}\r\n",
            "{\"id\":3,\"metodo\":\"teste.panico\"}\n",
            "{\"id\":4,\"metodo\":\"versao\"}",
        ));
        assert_eq!(linhas.len(), 4 + 1, "{linhas:?}");
        let v = por_id(&linhas, json!(1));
        assert_eq!(v["ok"], true);
        assert_eq!(v["resultado"]["protocolo"], 1);
        assert_eq!(
            por_id(&linhas, json!("b"))["erro"]["codigo"],
            "desconhecido"
        );
        let p = por_id(&linhas, json!(3));
        assert_eq!(p["ok"], false);
        assert_eq!(p["erro"]["codigo"], "interno");
        assert_eq!(por_id(&linhas, json!(4))["ok"], true);
        assert_eq!(por_id(&linhas, Value::Null)["erro"]["codigo"], "json");
    }

    #[test]
    fn muitas_requisicoes_ao_mesmo_tempo() {
        let mut entrada = String::new();
        for i in 0..300 {
            entrada.push_str(&format!("{{\"id\":{i},\"metodo\":\"versao\"}}\n"));
        }
        let linhas = servir_texto(&entrada);
        assert_eq!(linhas.len(), 300);
        let mut ids: Vec<u64> = linhas.iter().map(|l| l["id"].as_u64().unwrap()).collect();
        ids.sort_unstable();
        assert_eq!(ids, (0..300).collect::<Vec<_>>());
    }

    #[test]
    fn falha_ao_abrir_thread_responde_com_o_id() {
        let cap = Captura::default();
        let estado = Estado::novo(Saida::nova(cap.clone()));
        let vagas = Vagas::default();
        fn falhar(_: Box<dyn FnOnce() + Send>) -> io::Result<()> {
            Err(io::Error::from(io::ErrorKind::WouldBlock))
        }
        receber(&estado, &vagas, br#"{"id":7,"metodo":"apk.ler"}"#, falhar);
        let linhas = cap.linhas();
        assert_eq!(linhas.len(), 1);
        assert_eq!(linhas[0]["id"], 7);
        assert_eq!(linhas[0]["erro"]["codigo"], "interno");
        // a vaga foi devolvida
        assert_eq!(vagas.em_andamento(), 0);
    }

    #[test]
    fn sem_vaga_responde_ocupado_na_hora() {
        let cap = Captura::default();
        let estado = Estado::novo(Saida::nova(cap.clone()));
        let vagas = Vagas::default();
        let _ocupadas: Vec<Guarda> = (0..LIMITE_CDP_ENVIAR)
            .map(|_| vagas.cdp_enviar.tentar_entrar(LIMITE_CDP_ENVIAR).unwrap())
            .collect();
        receber(
            &estado,
            &vagas,
            br#"{"id":"e","metodo":"cdp.enviar","params":{"sessao":"s1","metodo":"Runtime.enable"}}"#,
            abrir_thread,
        );
        // versao e cdp.desligar não dependem das vagas do cdp.enviar
        receber(
            &estado,
            &vagas,
            br#"{"id":"v","metodo":"versao"}"#,
            abrir_thread,
        );
        receber(
            &estado,
            &vagas,
            br#"{"id":"d","metodo":"cdp.desligar","params":{"sessao":"s1"}}"#,
            abrir_thread,
        );
        assert!(vagas.controle.esperar_zero(Duration::from_secs(5)));
        let linhas = cap.linhas();
        assert_eq!(por_id(&linhas, json!("e"))["erro"]["codigo"], "ocupado");
        assert_eq!(por_id(&linhas, json!("v"))["ok"], true);
        assert_eq!(
            por_id(&linhas, json!("d"))["erro"]["detalhe"],
            "cdp.sessao_desconhecida"
        );
    }

    #[test]
    fn erro_de_leitura_devolve_erro() {
        struct Quebrado;
        impl io::Read for Quebrado {
            fn read(&mut self, _: &mut [u8]) -> io::Result<usize> {
                Err(io::Error::other("quebrou"))
            }
        }
        let cap = Captura::default();
        let r = servir(io::BufReader::new(Quebrado), cap.clone());
        assert!(r.is_err());
        assert!(cap.linhas().is_empty());
    }
}
