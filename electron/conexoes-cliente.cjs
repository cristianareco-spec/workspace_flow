/**
 * O trama fala com um servidor MCP pela internet (0.47). Protocolo novo (2026-07-28: cada pedido vale sozinho) e, quando o servidor
 * ainda não o conhece, o antigo (começa com "initialize" e guarda uma sessão). Quem usa só vê duas coisas: listar e chamar.
 * O que volta do servidor é dado: tem limite de tamanho e de tempo, e nunca vira ordem para o trama.
 */
const R = require('./conexoes-regras.cjs'), { lerDesafio, ler, curto, VERSAO } = require('./conexoes-entrada.cjs');

const ANTIGAS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'], LIMITE = 8 << 20, FERRAMENTAS = 600;
const erro = (m, mais) => Object.assign(new Error(m), mais);
/** Um valor que vai num cabeçalho: letras fora do inglês seguem codificadas. */
const noCabecalho = (v) => { const t = String(v); return /^[\x20-\x7e]*$/.test(t) && t === t.trim() && !t.startsWith('=?base64?') ? t : `=?base64?${Buffer.from(t).toString('base64')}?=`; };

/** As mensagens de uma resposta em partes (text/event-stream), uma por vez. */
async function* emPartes(corpo) {
  const g = corpo.getReader(), d = new TextDecoder(); let resto = '', dados = [], n = 0;
  try {
    for (;;) {
      const { done, value } = await g.read(); n += value?.length ?? 0; if (n > LIMITE) throw erro('A resposta é grande demais.');
      resto += done ? `${d.decode()}\n\n` : d.decode(value, { stream: true }); let m;
      while ((m = /\r\n|\n|\r(?!$)/.exec(resto))) { const l = resto.slice(0, m.index); resto = resto.slice(m.index + m[0].length); if (l) { if (/^data(?::|$)/.test(l)) dados.push(l.slice(5).replace(/^ /, '')); continue; } if (dados.length) { const t = dados.join('\n'); dados = []; let j; try { j = JSON.parse(t); } catch { continue; } for (const x of [].concat(j)) if (x && typeof x === 'object') yield x; } }
      if (done) return;
    }
  } finally { void g.cancel().catch(() => {}); }
}

/** As ferramentas de uma resposta, conferidas e com limite. O que não tem nome ou formato certo fica de fora. */
function ferramentasDe(lista, visto = new Set()) {
  const l = [];
  for (const f of Array.isArray(lista) ? lista : []) {
    if (!f || typeof f.name !== 'string' || !/^[\w.\-/:]{1,128}$/.test(f.name) || visto.has(f.name) || !f.inputSchema || typeof f.inputSchema !== 'object') continue; visto.add(f.name);
    l.push({ name: f.name, ...(typeof f.title === 'string' && { title: curto(f.title, 120) }), description: String(f.description ?? '').slice(0, 12_000), inputSchema: f.inputSchema, ...(f.annotations && typeof f.annotations === 'object' && { annotations: Object.fromEntries(['title', 'readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'].filter((k) => k in f.annotations).map((k) => [k, k === 'title' ? curto(f.annotations[k], 120) : f.annotations[k] === true])) }) });
  }
  return l;
}
/** O que a ferramenta respondeu, sem o que o agente não usa. */
function respostaDe(r) {
  if (r.resultType === 'input_required') throw erro('Esta ação espera uma resposta que só dá para dar na própria ferramenta.', { espera: true });
  const partes = (Array.isArray(r.content) ? r.content : []).filter((c) => c && typeof c === 'object' && ['text', 'image', 'audio', 'resource_link', 'resource'].includes(c.type)).map(({ _meta, ...c }) => c);
  return { content: partes.length ? partes : [{ type: 'text', text: r.structuredContent ? JSON.stringify(r.structuredContent) : 'Feito.' }], ...(r.structuredContent && typeof r.structuredContent === 'object' && { structuredContent: r.structuredContent }), ...(r.isError === true && { isError: true }) };
}

/**
 * `acesso(recusados)`: os cabeçalhos com a chave ou o acesso; `recusados` = estes o servidor não aceitou, tente renovar. null = precisa entrar.
 */
function criarCliente({ url, local = false, pega = fetch, acesso = async () => ({}), nome = 'trama', versao = '0' }) {
  const u = R.endereco(url, { local }); if (!u) throw erro('Endereço inválido. Use um que comece com https.');
  const quem = { name: nome, version: versao }; let modo = null, sessao = '', fala = '', seq = 0, esquemas = new Map();
  const meta = () => ({ 'io.modelcontextprotocol/protocolVersion': VERSAO, 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': quem });

  /** Manda uma mensagem. Devolve { st, m } (m = a resposta deste pedido) ou explica por que não deu. */
  async function manda(msg, { cab = {}, sinal, prazo = 60_000, aoAviso } = {}, recusados) {
    const h = await acesso(recusados); if (!h) throw erro('A entrada venceu. Entre de novo.', { entrar: true });
    const corte = AbortSignal.any([AbortSignal.timeout(prazo), ...(sinal ? [sinal] : [])]); let r;
    try { r = await pega(u.href, { method: 'POST', redirect: 'error', signal: corte, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...h, ...cab }, body: JSON.stringify(msg) }); }
    catch (e) { if (sinal?.aborted) throw erro('Pedido cancelado.', { cancelado: true }); if (e?.name === 'TimeoutError' || corte.aborted) throw erro('O servidor não respondeu a tempo.', { lento: true }); throw erro(/^(?:fetch failed|net::)/.test(String(e?.message)) || !e?.message ? 'Não consegui falar com o servidor. Confira a internet.' : e.message, { semRede: true }); }
    const d = lerDesafio(r.headers.get('www-authenticate'));
    if (r.status === 401) { void r.body?.cancel().catch(() => {}); if (!recusados) return manda(msg, { cab, sinal, prazo, aoAviso }, h); throw erro('O servidor não aceitou a entrada. Entre de novo.', { entrar: true }); }
    if (r.status === 403) { const t = await ler(r).catch(() => ''); throw d.error === 'insufficient_scope' ? erro('Falta permissão para isto nesta entrada.', { falta: d.scope ?? '' }) : erro(`O servidor não deixou: ${curto(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(t)?.[1] ?? 'sem permissão')}`, { proibido: true }); }
    if (r.status === 429) { void r.body?.cancel().catch(() => {}); const s = Number(r.headers.get('retry-after')); throw erro(`O servidor pediu uma pausa.${s > 0 && s < 86_400 ? ` Tente de novo em ${s < 90 ? `${Math.ceil(s)} segundos` : `${Math.ceil(s / 60)} minutos`}.` : ' Tente de novo daqui a pouco.'}`, { pausa: true }); }
    const nova = r.headers.get('mcp-session-id'); if (nova && /^[\x21-\x7e]{1,500}$/.test(nova)) sessao = nova;
    if (r.status === 202 || r.status === 204 || msg.id === undefined) { void r.body?.cancel().catch(() => {}); return { st: r.status, m: null }; }
    try {
      if (/text\/event-stream/i.test(r.headers.get('content-type') ?? '') && r.body) {
        for await (const m of emPartes(r.body)) {
          if (m.id === msg.id && ('result' in m || 'error' in m)) return { st: r.status, m };
          if (typeof m.method === 'string' && m.id !== undefined && modo === 'antigo') void manda({ jsonrpc: '2.0', id: m.id, ...(m.method === 'ping' ? { result: {} } : { error: { code: -32601, message: 'Method not found' } }) }, { cab: daSessao() }).catch(() => {});
          else if (m.method === 'notifications/progress') aoAviso?.(m.params ?? {});
        }
        throw erro('O servidor fechou a conversa no meio.');
      }
      const t = await ler(r, LIMITE); let j = null; try { j = JSON.parse(t); } catch { /* não é JSON */ }
      const m = [].concat(j).find((x) => x && typeof x === 'object' && (x.id === msg.id || (x.id == null && x.error))) ?? null; return { st: r.status, m };
    } catch (e) { if (sinal?.aborted) throw erro('Pedido cancelado.', { cancelado: true }); if (corte.aborted) throw erro('O servidor não respondeu a tempo.', { lento: true }); throw e; }
  }
  const daSessao = () => ({ ...(fala && { 'mcp-protocol-version': fala }), ...(sessao && { 'mcp-session-id': sessao }) });
  const serve = ({ st, m }) => { if (m && 'result' in m && m.result && typeof m.result === 'object') return m.result; if (m?.error) throw erro(curto(m.error.message, 600) || 'O servidor recusou o pedido.', { codigo: Number(m.error.code) || 0 }); throw erro(`O servidor respondeu com o código ${st}.`); };

  /** O começo de conversa dos servidores antigos. */
  async function comecar(o) {
    sessao = ''; fala = ''; modo = 'antigo';
    const r = serve(await manda({ jsonrpc: '2.0', id: ++seq, method: 'initialize', params: { protocolVersion: ANTIGAS[0], capabilities: {}, clientInfo: quem } }, { ...o, cab: {} }));
    if (!ANTIGAS.includes(r.protocolVersion)) { modo = null; throw erro('Este servidor fala uma versão do MCP que o trama não conhece.', { versao: true }); }
    fala = r.protocolVersion; await manda({ jsonrpc: '2.0', method: 'notifications/initialized' }, { ...o, cab: daSessao() });
  }
  async function pedir(metodo, params = {}, o = {}) {
    if (modo !== 'antigo') {
      const r = await manda({ jsonrpc: '2.0', id: ++seq, method: metodo, params: { ...params, _meta: meta() } }, { ...o, cab: { 'mcp-protocol-version': VERSAO, 'mcp-method': metodo, ...o.cab } });
      const c = r.m?.error?.code, sabe = c === -32022 && Array.isArray(r.m.error.data?.supported) ? r.m.error.data.supported : null;
      // sem saber ainda com quem fala: recusa que não é das regras novas quer dizer servidor antigo
      const antigo = sabe ? !sabe.includes(VERSAO) : modo === null && ([400, 404, 405, 406, 415, 422, 501].includes(r.st) || (r.m?.error && [-32600, -32601, -32602, -32000, -32001, -32002].includes(c)) || !r.m) && !(c <= -32020 && c >= -32029);
      if (!antigo) { const v = serve(r); modo = 'novo'; return v; }
      try { await comecar(o); } catch (e) { modo = null; if (e.entrar || e.semRede || e.lento || e.cancelado || e.pausa) throw e; throw r.m?.error && !e.versao ? erro(curto(r.m.error.message, 600) || e.message, { codigo: Number(c) || 0 }) : e; }
    }
    const vez = () => manda({ jsonrpc: '2.0', id: ++seq, method: metodo, params }, { ...o, cab: daSessao() });
    let r = await vez(); if (r.st === 404 && sessao) { await comecar(o); r = await vez(); } // a sessão acabou do lado de lá
    return serve(r);
  }

  async function listar(o = {}) {
    const l = [], visto = new Set(); let cursor; esquemas = new Map();
    for (let i = 0; i < 40 && l.length < FERRAMENTAS; i++) {
      const r = await pedir('tools/list', cursor === undefined ? {} : { cursor }, { prazo: 30_000, ...o });
      for (const f of ferramentasDe(r.tools, visto)) { esquemas.set(f.name, f.inputSchema); l.push(f); }
      if (typeof r.nextCursor !== 'string' || !r.nextCursor || r.nextCursor === cursor) break; cursor = r.nextCursor;
    }
    return l.slice(0, FERRAMENTAS);
  }
  /** Chama uma ferramenta. O que ela responde volta como veio; recusa dela volta como resposta com erro, e não como falha do trama. */
  async function chamar(name, args = {}, o = {}) {
    const cab = { 'mcp-name': noCabecalho(name) }; for (const [k, v] of Object.entries(esquemas.get(name)?.properties ?? {})) { const n = v?.['x-mcp-header'], x = args?.[k]; if (typeof n === 'string' && /^[\w-]{1,60}$/.test(n) && ['string', 'number', 'boolean'].includes(typeof x)) cab[`mcp-param-${n}`.toLowerCase()] = noCabecalho(x); }
    let r; try { r = await pedir('tools/call', { name, arguments: args }, { prazo: 180_000, ...o, cab }); } catch (e) { if (e.codigo) return { content: [{ type: 'text', text: e.message }], isError: true }; throw e; }
    return respostaDe(r);
  }
  /** A lista guardada de outra vez: quem chama sem listar antes também manda os cabeçalhos que o servidor pede. */
  const conhecer = (l) => { for (const f of l) esquemas.set(f.name, f.inputSchema); };
  return { listar, chamar, pedir, conhecer, modo: () => modo };
}
module.exports = { criarCliente, ferramentasDe, respostaDe, emPartes, noCabecalho, ANTIGAS, LIMITE };
