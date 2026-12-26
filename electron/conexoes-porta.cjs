/**
 * A porta das conexões (0.47): por ela os agentes usam as ferramentas que a pessoa ligou, sem nunca ver a chave de ninguém.
 * Só existe neste computador, numa porta que muda a cada abertura, e só abre com um passe. Cada conversa ou tarefa tem o seu: ele
 * diz quem é o agente e o que ele pode usar, e morre com ela. Página da internet não entra: pedido com Origin é recusado.
 * Fala o MCP novo (2026-07-28) e o antigo, sem sessão. Quem decide o que passa é electron/conexoes.cjs, por `chamar`.
 */
const http = require('node:http'), crypto = require('node:crypto');
const { VERSAO } = require('./conexoes-entrada.cjs'), { ANTIGAS } = require('./conexoes-cliente.cjs');

const LIMITE = 8 << 20, RAPIDO = 1500, VIVO = 15_000, META = 'io.modelcontextprotocol/';
const cifra = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

/**
 * `lista(passe, id)` → { nome, instrucoes, ferramentas }. `chamar(passe, id, nome, args, { sinal })` → a resposta da ferramenta,
 * ou um erro com a frase que o agente lê.
 */
function criarPorta({ lista, chamar, versao = '0', vivo = VIVO, rapido = RAPIDO }) {
  const passes = new Map(), donos = new Map(); let srv = null, porta = 0, subindo = null;

  function atender(q, s) {
    const fim = (st, o, h = {}) => { if (s.headersSent || s.destroyed) return; s.writeHead(st, { 'cache-control': 'no-store', ...(o !== undefined && { 'content-type': 'application/json' }), ...h }); s.end(o === undefined ? undefined : JSON.stringify(o)); };
    const h = q.headers, casa = String(h.host ?? '').toLowerCase(); if (h.origin !== undefined || ![`127.0.0.1:${porta}`, `localhost:${porta}`].includes(casa)) return fim(403);
    const id = /^\/c\/([a-z0-9-]{1,60})$/.exec(String(q.url).split('?')[0])?.[1]; if (!id) return fim(404);
    const p = passes.get(cifra(/^Bearer (\S{20,200})$/i.exec(h.authorization ?? '')?.[1])); if (!p) return fim(401, undefined, { 'www-authenticate': 'Bearer error="invalid_token"' });
    if (!p.conexoes.has(id)) return fim(404); if (q.method !== 'POST') return fim(405, undefined, { allow: 'POST' }); if (!/^application\/json\b/i.test(h['content-type'] ?? '')) return fim(415);
    const partes = []; let n = 0; q.on('data', (c) => { n += c.length; if (n <= LIMITE) partes.push(c); else if (!s.headersSent) { fim(413, undefined, { connection: 'close' }); q.resume(); } });
    q.on('end', () => { if (n > LIMITE) return; let m; try { m = JSON.parse(Buffer.concat(partes).toString('utf8')); } catch { return fim(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
      void pedido(p, id, m, q, s, fim).catch((e) => fim(500, { jsonrpc: '2.0', id: m?.id ?? null, error: { code: -32603, message: String(e?.message ?? e).slice(0, 500) } })); });
  }

  async function pedido(p, id, m, q, s, fim) {
    const falha = (st, code, message, data) => fim(st, { jsonrpc: '2.0', id: m?.id ?? null, error: { code, message, ...(data && { data }) } });
    if (!m || typeof m !== 'object' || Array.isArray(m) || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return m && typeof m === 'object' && !Array.isArray(m) && ('result' in m || 'error' in m) ? fim(202) : falha(400, -32600, 'Invalid Request');
    const h = q.headers, pede = h['mcp-protocol-version'], dito = m.params?._meta?.[`${META}protocolVersion`], novo = (pede === VERSAO || dito === VERSAO || m.method === 'server/discover') && m.method !== 'initialize';
    if (dito !== undefined && dito !== VERSAO && !ANTIGAS.includes(dito)) return falha(400, -32022, 'Unsupported protocol version', { supported: [VERSAO], requested: String(dito).slice(0, 40) });
    if (novo && ((h['mcp-method'] !== undefined && h['mcp-method'] !== m.method) || (pede !== undefined && dito !== undefined && pede !== dito))) return falha(400, -32020, 'Header mismatch');
    if (m.id === undefined) return fim(202); // aviso: nada a responder
    const feito = (r) => ({ jsonrpc: '2.0', id: m.id, result: novo ? { ...r, resultType: 'complete' } : r }), eu = { name: `trama-${id}`, version: versao };
    if (m.method === 'server/discover') { const l = await lista(p, id); return fim(200, feito({ supportedVersions: [VERSAO], capabilities: { tools: {} }, ...(l.instrucoes && { instructions: l.instrucoes }), ttlMs: 0, cacheScope: 'private', _meta: { [`${META}serverInfo`]: eu } })); }
    if (m.method === 'initialize') { const l = await lista(p, id), v = m.params?.protocolVersion; return fim(200, feito({ protocolVersion: ANTIGAS.includes(v) ? v : ANTIGAS[0], capabilities: { tools: {} }, serverInfo: eu, ...(l.instrucoes && { instructions: l.instrucoes }) })); }
    if (m.method === 'ping' && !novo) return fim(200, feito({}));
    if (m.method === 'tools/list') { const l = await lista(p, id); return fim(200, feito({ tools: l.ferramentas, ...(novo && { ttlMs: 0, cacheScope: 'private' }) })); }
    if (m.method !== 'tools/call') return falha(novo ? 404 : 200, -32601, 'Method not found');

    // uma chamada pode esperar a pessoa: passou de um instante, a resposta vira conversa aberta, com um sinal de vida de tempos em tempos
    const nome = String(m.params?.name ?? ''), args = m.params?.arguments && typeof m.params.arguments === 'object' && !Array.isArray(m.params.arguments) ? m.params.arguments : {}, corte = new AbortController(), ficha = m.params?._meta?.progressToken;
    const parar = () => corte.abort(); s.on('close', parar); p.corte.signal.addEventListener('abort', parar, { once: true }); let aberta = false, pulso = null, n = 0;
    const abre = () => { if (s.headersSent || s.destroyed) return; aberta = true; s.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); s.flushHeaders(); const bate = () => { if (s.destroyed) return; n += 1; s.write(ficha === undefined ? ': vivo\n\n' : `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/progress', params: { progressToken: ficha, progress: n } })}\n\n`); }; bate(); pulso = setInterval(bate, vivo); };
    const espera = /text\/event-stream/i.test(h.accept ?? '') ? setTimeout(abre, rapido) : null;
    let r; try { r = await chamar(p, id, nome, args, { sinal: corte.signal }); } catch (e) { r = { content: [{ type: 'text', text: String(e?.message ?? e).slice(0, 2000) }], isError: true }; }
    finally { clearTimeout(espera); clearInterval(pulso); p.corte.signal.removeEventListener('abort', parar); }
    if (s.destroyed) return undefined; if (!aberta) return fim(200, feito(r)); s.end(`event: message\ndata: ${JSON.stringify(feito(r))}\n\n`); return undefined;
  }

  const subir = () => (subindo ??= new Promise((sim, nao) => { const x = http.createServer(atender); x.keepAliveTimeout = 30_000; x.headersTimeout = 35_000; x.requestTimeout = 60_000; x.once('error', (e) => { subindo = null; nao(e); }); x.listen(0, '127.0.0.1', () => { srv = x; porta = x.address().port; x.on('error', () => {}); sim(); }); }));
  /** Um passe para esta conversa ou tarefa. Chamado de novo com o mesmo dono, vale o mesmo passe com a lista de agora. */
  async function abrir({ dono, quem, conexoes }) {
    await subir(); let d = donos.get(dono);
    if (!d) { const passe = crypto.randomBytes(32).toString('base64url'); d = { passe, p: { dono, corte: new AbortController(), liberadas: new Set() } }; donos.set(dono, d); passes.set(cifra(passe), d.p); }
    Object.assign(d.p, { quem, conexoes: new Set(conexoes) }); return { passe: d.passe, porta, url: (id) => `http://127.0.0.1:${porta}/c/${id}` };
  }
  function fechar(dono) { const d = donos.get(dono); if (!d) return false; donos.delete(dono); passes.delete(cifra(d.passe)); d.p.corte.abort(); return true; }
  /** A pessoa tirou a conexão: ela some de todo passe aberto, na hora. */
  const tirar = (id) => { for (const { p } of donos.values()) { p.conexoes.delete(id); for (const k of p.liberadas) if (k.startsWith(`${id}/`)) p.liberadas.delete(k); } };
  function fecharTudo() { for (const dono of [...donos.keys()]) fechar(dono); subindo = null; srv?.closeAllConnections?.(); srv?.close(); srv = null; }
  return { abrir, fechar, tirar, fecharTudo, abertos: () => donos.size };
}
module.exports = { criarPorta };
