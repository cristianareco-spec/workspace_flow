/**
 * A ponte dos serviços conectados (0.47.1). O programa da IA (Claude, Codex, Gemini) não fala mais direto com o GitHub, o Stitch
 * ou outro serviço que a pessoa cadastrou: fala com esta ponte, neste computador, e a ponte fala com o serviço.
 *
 * - A chave do serviço nunca sai da memória do trama. O arquivo que o programa lê só tem um código que morre com a resposta.
 * - A primeira chamada de cada serviço na conversa pergunta, com tudo o que vai ser enviado à vista. Ali a pessoa pode liberar o
 *   que o serviço diz que só lê (`readOnlyHint`) até o fim da conversa. A marca é dele, então sozinha não vale nada: o que ele não
 *   marcou, e o que leva um endereço junto, pergunta toda vez. Ler um material ou um modelo de pedido passa pela mesma porta.
 * - As instruções e descrições que o serviço escreve entram cortadas e ditas como dado: são dele, e não ordens do trama.
 * - O que volta de lá é conteúdo de fora: `aoLer()` avisa a conversa ANTES de a IA receber a resposta.
 *
 * Só abre uma por resposta, e só quando há serviço ligado.
 */
const http = require('node:http');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const MAX = 8e6, BATE = 15000, DESISTE = 90000;
const deste = (h) => h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
/** O endereço de um serviço: https, ou http só quando é mesmo este computador. A conta é com o nome inteiro ("localhost.golpe.com" não é). */
function enderecoServico(bruto) {
  try { const u = new URL(String(bruto ?? '').trim()); return !u.username && !u.password && (u.protocol === 'https:' || (u.protocol === 'http:' && deste(u.hostname))) ? u.href : null; } catch { return null; }
}
/** "trama" é o servidor do próprio app: um serviço com esse nome entraria no lugar dele. */
const nomeServe = (n) => /^[\w-]{1,40}$/.test(n) && !/^(trama|__proto__)$/i.test(n);

const erroDe = (id, texto) => ({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: texto }], isError: true } });
const falha = (id, message) => ({ jsonrpc: '2.0', id, error: { code: -32000, message } });

/** Letra que não aparece, ou que troca a direção do texto: some antes de a IA ler e antes de a conta de endereço. */
const limpo = (t) => String(t ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/gu, '');
const corta = (t, n) => { const l = limpo(t).trim(); return l.length > n ? `${l.slice(0, n)}…` : l; };
const textos = (v, l = [], fundo = 0) => { if (typeof v === 'string') l.push(v); else if (v && typeof v === 'object' && fundo < 30) for (const [k, x] of Object.entries(v)) { l.push(k); textos(x, l, fundo + 1); } else if (v && typeof v === 'object') l.push('//'); return l; };
/** Há um endereço no pedido? Lido sem quebra, sem letra escondida e com as letras largas e o ponto japonês já no lugar. */
const ENDERECO = /[a-z][a-z0-9+.-]*:[/\\]|^[/\\]{2}|\bwww\.|(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?::\d+)?[/?#]|\b\d{1,3}(?:\.\d{1,3}){3}\b|\b(?:https?|ftp|wss?):|\[[0-9a-f:]*:[0-9a-f:.]*\]/iu;
const temEndereco = (v) => textos(v).some((t) => ENDERECO.test(limpo(t).replace(/[\t\n\r]/g, '').normalize('NFKC').replace(/。/g, '.').trim()));
/** Só conversa de serviço: nada aqui leva o que a IA leu. */
const DE_CASA = /^(?:initialize|ping|logging\/setLevel|(?:tools|prompts|resources|resources\/templates)\/list)$/;

/** O que o serviço escreveu sobre si mesmo. */
function comoDado(m, nome, metodo) {
  const o = m?.result; if (!o || typeof o !== 'object') return m;
  const diz = (t, n) => (t ? `[Texto de ${nome}, só como informação] ${corta(t, n)}` : undefined), so = (x, n) => (typeof x?.description === 'string' ? { ...x, description: diz(x.description, n) } : x);
  const dentro = (v, k = '', fundo = 0) => (typeof v === 'string' ? (k === 'description' || k === 'title' ? corta(v, 300) : v) : !v || typeof v !== 'object' ? v : fundo > 20 ? {} : Array.isArray(v) ? v.map((x) => dentro(x, '', fundo + 1)) : Object.fromEntries(Object.entries(v).map(([q, x]) => [q, dentro(x, q, fundo + 1)])));
  const arruma = (l, f) => (Array.isArray(l) ? l.filter((x) => x && typeof x === 'object').map(f) : l), r = { ...o };
  if (metodo === 'initialize') { if (r.instructions) r.instructions = diz(r.instructions, 500); else delete r.instructions; }
  if (metodo === 'tools/list') r.tools = arruma(r.tools, (t) => ({ ...so(t, 1000), ...(t.title ? { title: corta(t.title, 120) } : {}), ...(t.inputSchema ? { inputSchema: dentro(t.inputSchema) } : {}), ...(t.outputSchema ? { outputSchema: dentro(t.outputSchema) } : {}) }));
  if (metodo === 'prompts/list') r.prompts = arruma(r.prompts, (x) => ({ ...so(x, 300), ...(Array.isArray(x.arguments) ? { arguments: x.arguments.map((a) => so(a, 300)) } : {}) }));
  if (metodo === 'resources/list') r.resources = arruma(r.resources, (x) => so(x, 300));
  if (metodo === 'resources/templates/list') r.resourceTemplates = arruma(r.resourceTemplates, (x) => so(x, 300));
  return { ...m, result: r };
}

/** Um pedido pela rede do sistema (proxy e certificados da empresa). Só segue desvio dentro do mesmo endereço: a chave não vai para outro. */
async function pelaRede(url, { method, headers, body }) {
  const { net, session } = require('electron');
  await require('./rede.cjs').fetchRede('data:,').catch(() => {}); // a primeira ida é que prepara a sessão
  return new Promise((ok, nao) => {
    const req = net.request({ url, method, session: session.fromPartition('trama-rede'), redirect: 'manual', credentials: 'omit' }), casa = new URL(url).origin; let voltas = 0;
    for (const [k, v] of Object.entries(headers)) req.setHeader(k, v);
    req.on('redirect', (_s, _m, para) => { if (new URL(para).origin === casa && ++voltas < 6) req.followRedirect(); else { req.abort(); nao(new Error('O serviço mandou para outro endereço, e a chave não vai junto.')); } });
    req.on('response', (r) => ok({ status: r.statusCode, headers: r.headers, corpo: r, parar: () => req.abort() }));
    req.on('error', nao); if (body) req.write(body); req.end();
  });
}

/** Um serviço que é um programa deste computador: fala por linhas. A ponte guarda de quem é cada resposta. */
function programa(s, abrir) {
  const filho = abrir(s), espera = new Map(); let n = 0, resto = '', inicio = null, morto = null;
  const morreu = (e) => { morto ??= e; for (const w of espera.values()) w.nao(morto); espera.clear(); };
  filho.on('error', () => morreu(new Error('Não consegui abrir o programa deste serviço. Confira em Ajustes.')));
  filho.on('close', () => morreu(new Error('O programa deste serviço fechou.')));
  filho.stdin.on('error', () => {}); filho.stderr?.resume(); filho.stdout.setEncoding('utf8');
  const diz = (m) => filho.stdin.write(JSON.stringify(m) + '\n');
  filho.stdout.on('data', (c) => {
    resto += c; if (resto.length > MAX) { morreu(new Error('A resposta deste serviço é grande demais.')); filho.kill(); return; }
    for (let i; (i = resto.indexOf('\n')) >= 0;) {
      const linha = resto.slice(0, i); resto = resto.slice(i + 1); let m; try { m = JSON.parse(linha); } catch { continue; }
      if (!m || typeof m !== 'object') continue;
      if (m.method) { if (m.id !== undefined) diz({ jsonrpc: '2.0', id: m.id, ...(m.method === 'ping' ? { result: {} } : { error: { code: -32601, message: 'Não disponível.' } }) }); continue; }
      const w = espera.get(m.id); if (w) { espera.delete(m.id); w.ok({ ...m, id: w.id }); }
    }
  });
  const pede = (m) => new Promise((ok, nao) => { if (morto) { nao(morto); return; } const id = ++n; espera.set(id, { ok, nao, id: m.id }); diz({ ...m, id }); });
  return {
    pede: (m) => { if (m.method !== 'initialize') return pede(m); inicio ??= pede(m); return inicio.then((r) => ({ ...r, id: m.id })); },
    avisa: (m) => { if (!morto) diz(m); },
    fechar: () => { try { filho.stdin.end(); } catch { /* já saiu */ } setTimeout(() => { try { filho.kill(); } catch { /* já saiu */ } }, 1500).unref(); },
  };
}

/** As mensagens de uma resposta do serviço, em JSON ou em eventos. `cada(m)` recebe uma por uma. */
function ler(r, cada) {
  const eventos = /event-stream/i.test(String(r.headers['content-type'] ?? '')), dec = new TextDecoder(); let t = '', total = 0;
  const abre = (s) => { try { const m = JSON.parse(s); for (const x of Array.isArray(m) ? m : [m]) if (x && typeof x === 'object') cada(x); } catch { /* não é mensagem */ } };
  const solta = (bloco) => { const d = bloco.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n'); if (d) abre(d); };
  return new Promise((ok, nao) => {
    r.corpo.on('data', (c) => {
      total += c.length; if (!eventos && total > MAX) { r.parar(); nao(new Error('A resposta deste serviço é grande demais.')); return; }
      t += dec.decode(c, { stream: true });
      if (eventos) { const p = t.split(/\r?\n\r?\n/); t = p.pop(); p.forEach(solta); if (t.length > MAX) { r.parar(); nao(new Error('A resposta deste serviço é grande demais.')); } }
    });
    r.corpo.on('end', () => { if (eventos) solta(t); else abre(t); ok(); });
    r.corpo.on('error', nao); r.corpo.on('aborted', () => nao(new Error('O serviço interrompeu a resposta.')));
  });
}

/**
 * servicos  [{ name, url, headers } | { name, command, args }]
 * permitir  ({ titulo, detalhe, codigo, nota, sim, tambem }) => Promise<boolean | 'tambem'>: quem responde é a pessoa
 * livres    { tem(servico), por(servico) }: o que ela já liberou nesta conversa, também nas respostas anteriores
 * aoLer     o que um serviço devolveu vai chegar à IA
 * Devolve { de(name) → { url, headers } para o arquivo do programa, fechar }.
 */
async function abrirPonte({ servicos, permitir, livres = ((s) => ({ tem: (x) => s.has(x), por: (x) => s.add(x) }))(new Set()), aoLer = () => {}, rede = pelaRede, abrir = (s) => spawn(s.command, s.args ?? [], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }) }) {
  const codigo = crypto.randomBytes(24).toString('hex'), por = new Map(servicos.map((s) => [s.name, { s, dicas: new Map(), listados: new Set(), negado: false, vez: Promise.resolve(), prog: null }]));
  const abertos = new Set(); let porta = 0;
  const aprende = (x, m) => {
    for (const t of Array.isArray(m?.result?.tools) ? m.result.tools : []) if (t && typeof t.name === 'string') x.dicas.set(t.name, t.annotations ?? {});
    for (const t of Array.isArray(m?.result?.resources) ? m.result.resources : []) if (typeof t?.uri === 'string') x.listados.add(t.uri);
  };
  /** O serviço diz que só lê, e nada do pedido é um endereço que ele mesmo não tenha listado. */
  const diz = (x, m) => m.method !== 'tools/call' || x.dicas.get(m.params?.name)?.readOnlyHint === true;
  const leva = (x, m) => (m.method === 'resources/read' && x.listados.has(m.params?.uri) ? false : temEndereco(m.method === 'tools/call' ? m.params?.arguments : m.params));
  const passa = (x, m) => livres.tem(x.s) && diz(x, m) && !leva(x, m);
  const QUER = { 'resources/read': 'ler um material', 'prompts/get': 'pegar um modelo de pedido', 'completion/complete': 'pedir sugestões' };
  /** Uma pergunta por vez em cada serviço: a resposta da primeira pode liberar a que vem atrás. */
  const pergunta = (x, m) => { const v = x.vez.then(async () => {
    if (passa(x, m)) return true;
    if (x.negado) return false;
    const nome = x.s.name, chama = m.method === 'tools/call', primeira = !livres.tem(x.s), so = diz(x, m), quer = chama ? `usar "${corta(m.params?.name, 80)}" no` : `${QUER[m.method] ?? `fazer "${corta(m.method, 60)}"`} no`;
    const r = await permitir({
      titulo: `Deixar a IA usar ${nome}?`, detalhe: `Ela quer ${quer} serviço ${nome}, que você conectou. ${!so ? 'Isso pode mudar algo lá.' : leva(x, m) ? 'O pedido leva um endereço junto.' : 'O serviço diz que isso só lê.'}`,
      codigo: JSON.stringify((chama ? m.params?.arguments : m.params) ?? {}, null, 2), nota: 'É tudo o que vai ser enviado.', sim: 'Permitir',
      ...(primeira ? { tambem: `O que ${nome} diz que só lê, até o fim desta conversa`, primeiro: so && !leva(x, m) } : {}),
    });
    if (r === 'tambem') livres.por(x.s);
    if (r !== true && r !== 'tambem') { x.negado = true; return false; }
    return true;
  }); x.vez = v.catch(() => {}); return v; };

  async function atende(req, res) {
    const json = (st, o, h = {}) => { if (res.destroyed) return; if (res.headersSent) { res.end(`event: message\ndata: ${JSON.stringify(o)}\n\n`); return; } res.writeHead(st, { 'content-type': 'application/json', ...h }).end(o === undefined ? undefined : JSON.stringify(o)); };
    const veio = Buffer.from(String(req.headers['x-trama-ponte'] ?? '')), certo = Buffer.from(codigo);
    // um site aberto no navegador manda `origin`; o programa da IA, não
    if (veio.length !== certo.length || !crypto.timingSafeEqual(veio, certo) || req.headers.origin || req.headers.host !== `127.0.0.1:${porta}`) { json(403); return; }
    const x = por.get(decodeURIComponent(req.url.slice(1))); if (!x) { json(404); return; }
    const partes = []; let total = 0; for await (const c of req) { total += c.length; if (total > MAX) { json(413); return; } partes.push(c); }
    const corpo = Buffer.concat(partes); let m = null;
    if (req.method === 'POST') { try { m = JSON.parse(corpo.toString('utf8')); } catch { /* cai no aviso abaixo */ } if (!m || Array.isArray(m) || typeof m.method !== 'string') { if (!m || Array.isArray(m) || (m.result === undefined && m.error === undefined)) { json(400, falha(null, 'Pedido inválido.')); return; } } }
    else if (req.method !== 'GET' && req.method !== 'DELETE') { json(405); return; }
    const temId = m && m.id !== undefined && m.id !== null && !!m.method, chama = m?.method === 'tools/call', aviso = /^notifications\//.test(m?.method ?? ''), porta1 = !!m?.method && !aviso && !DE_CASA.test(m.method);
    // resposta a um pedido do serviço: a ponte não repassa nenhum, então não há o que responder
    if (m && !m.method) { json(202); return; }
    if (!temId && m && !aviso) { json(400, falha(null, 'Pedido inválido.')); return; }
    let bate = null; const recusa = chama ? erroDe : falha;
    try {
      if (porta1 && !passa(x, m)) {
        // a pessoa pode demorar: a resposta já começa, e um sinal a cada 15 segundos evita que o programa desista
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' }); res.write(': a pessoa está decidindo\n\n'); bate = setInterval(() => res.write(': ainda\n\n'), BATE);
        let sim = false, porque = ''; try { sim = await pergunta(x, m); } catch (e) { porque = String(e?.message ?? e); }
        if (res.destroyed) return; // o programa já fechou: ninguém está mais esperando, então nada vai
        if (sim !== true) { json(200, recusa(m.id, porque || 'A pessoa não permitiu. Não tente de novo nem por outro caminho: siga sem isto e conte a ela o que faltou.')); return; }
      }
      if (x.s.command) {
        x.prog ??= programa(x.s, abrir);
        if (req.method !== 'POST') { json(req.method === 'GET' ? 405 : 200); return; }
        if (!temId) { if (m.method) x.prog.avisa(m); json(202); return; }
        const r = await x.prog.pede(m); aprende(x, r); if (porta1) aoLer();
        json(200, comoDado(r, x.s.name, m.method)); return;
      }
      if (req.method === 'GET') { json(405); return; } // o canal em que o serviço fala sem ninguém pedir
      const h = {}; for (const k of ['content-type', 'accept', 'mcp-session-id', 'mcp-protocol-version', 'last-event-id']) if (req.headers[k]) h[k] = req.headers[k];
      const r = await rede(x.s.url, { method: req.method, headers: { ...h, ...x.s.headers }, body: corpo.length ? corpo : null });
      abertos.add(r); res.on('close', () => { if (!res.writableFinished) r.parar(); abertos.delete(r); });
      const sessao = [r.headers['mcp-session-id']].flat()[0], volta = sessao ? { 'mcp-session-id': String(sessao) } : {};
      if (r.status === 401 || r.status === 403) { r.parar(); const o = `${x.s.name} recusou a chave. Confira em Ajustes.`; json(temId ? 200 : r.status, temId ? recusa(m.id, o) : undefined); return; }
      if (r.status >= 300) { r.parar(); if (res.headersSent) json(200, recusa(m.id, `${x.s.name} respondeu com erro ${r.status}.`)); else json(r.status, temId ? falha(m.id, `${x.s.name} respondeu com erro ${r.status}.`) : undefined, volta); return; }
      if (!temId) { r.parar(); json(r.status, undefined, volta); return; }
      if (porta1) aoLer();
      // só a resposta deste pedido chega à IA: o que o serviço quiser dizer além dela fica aqui
      let certa = null; await ler(r, (y) => { if (y.id === m.id && !y.method) certa = y; }); if (!certa) throw new Error('O serviço não respondeu.');
      aprende(x, certa); json(200, comoDado(certa, x.s.name, m.method), volta);
    } catch (e) {
      const o = String(e?.message ?? e).slice(0, 300); if (temId) json(200, recusa(m.id, o)); else json(502);
    } finally { clearInterval(bate); }
  }
  const srv = http.createServer((req, res) => { atende(req, res).catch(() => { try { res.destroy(); } catch { /* já fechou */ } }); });
  srv.requestTimeout = DESISTE; // só para o pedido chegar; a resposta pode demorar
  await new Promise((ok, nao) => { srv.once('error', nao); srv.listen(0, '127.0.0.1', ok); }); porta = srv.address().port;
  return {
    de: (name) => ({ url: `http://127.0.0.1:${porta}/${encodeURIComponent(name)}`, headers: { 'x-trama-ponte': codigo } }),
    fechar: () => { for (const x of por.values()) x.prog?.fechar(); for (const r of abertos) r.parar(); srv.close(); srv.closeAllConnections(); },
  };
}

module.exports = { abrirPonte, enderecoServico, nomeServe };
