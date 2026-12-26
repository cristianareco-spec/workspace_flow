/**
 * Um servidor MCP de mentira, com login (OAuth), neste computador. Serve para provar a entrada, o cliente e as travas das conexões
 * sem falar com ninguém de fora. `modo` liga os defeitos e os ataques, um de cada vez.
 */
const http = require('node:http'), crypto = require('node:crypto');
const b64u = (b) => Buffer.from(b).toString('base64url');

/** modo: { velho, livre, soLe, semRegistro, semPkce, semIss, issErrado, emissorErrado, recursoFora, meta, desvia, grande, lento, sessaoSome, cairVez, segredo, basico, escopos, paginas } */
async function servidorMcp(modo = {}) {
  const pedidos = [], clientes = new Map(), codigos = new Map(), acessos = new Map(), renovas = new Map(), sessoes = new Set(); let quedas = 0, eu;
  const corpo = (q) => new Promise((sim) => { let t = ''; q.on('data', (c) => { t += c; }); q.on('end', () => sim(t)); });
  const json = (s, st, o, h = {}) => { s.writeHead(st, { 'content-type': 'application/json', ...h }); s.end(typeof o === 'string' ? o : JSON.stringify(o)); };
  const FERRAMENTAS = modo.ferramentas ?? [
    { name: 'list_projects', title: 'Listar projetos', description: 'Lista os projetos.', inputSchema: { type: 'object', properties: { regiao: { type: 'string', 'x-mcp-header': 'Regiao' } } }, annotations: { readOnlyHint: true } },
    { name: 'create_project', description: 'Cria um projeto.', inputSchema: { type: 'object', properties: { nome: { type: 'string' } }, required: ['nome'] }, annotations: { readOnlyHint: false, destructiveHint: false } },
    { name: 'delete_project', description: 'Apaga um projeto.', inputSchema: { type: 'object', properties: { id: { type: 'string' } } }, annotations: { destructiveHint: true } },
    { name: 'execute_sql', description: 'Roda SQL.', inputSchema: { type: 'object', properties: { query: { type: 'string' } } } },
    { name: 'demora', description: 'Demora.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  ];
  const srv = http.createServer(async (q, s) => {
    const u = new URL(q.url, eu), t = await corpo(q), h = q.headers; pedidos.push({ m: q.method, p: u.pathname, h, t, q: Object.fromEntries(u.searchParams) });
    if (u.pathname === '/mcp') return mcp(q, s, t);
    if (u.pathname === '/.well-known/oauth-protected-resource/mcp') return modo.desvia ? s.writeHead(302, { location: `${eu}/fora` }).end() : modo.grande ? json(s, 200, `{"x":"${'a'.repeat(3 << 20)}"}`) : json(s, 200, modo.meta ?? { resource: modo.recursoFora ? 'http://127.0.0.1:1/mcp' : `${eu}/mcp`, authorization_servers: [modo.emissorFora ?? eu], scopes_supported: modo.escopos ?? ['read', 'write'] });
    if (u.pathname === '/.well-known/oauth-authorization-server') return json(s, 200, { issuer: modo.emissorErrado ? 'http://127.0.0.1:1' : eu, authorization_endpoint: `${eu}/entrar`, token_endpoint: modo.trocaFora ?? `${eu}/troca`, revocation_endpoint: `${eu}/fim`, ...(!modo.semRegistro && { registration_endpoint: `${eu}/cadastro` }), ...(modo.ficha && { client_id_metadata_document_supported: true }), response_types_supported: ['code'], code_challenge_methods_supported: modo.semPkce ? ['plain'] : ['S256'], token_endpoint_auth_methods_supported: modo.basico ? ['client_secret_basic'] : modo.segredo ? ['client_secret_post'] : ['none'], ...(!modo.semIss && { authorization_response_iss_parameter_supported: true }), scopes_supported: ['read', 'write', 'offline_access'] });
    if (u.pathname === '/cadastro') { if (modo.recusaCadastro) return json(s, 403, { error: 'access_denied', error_description: 'Only approved clients.' }); const j = JSON.parse(t), id = `c${clientes.size + 1}`, seg = modo.segredo || modo.basico ? `seg:redo/${id}` : undefined; clientes.set(id, { ...j, seg }); return json(s, 201, { client_id: id, ...(seg && { client_secret: seg, client_secret_expires_at: 0 }), redirect_uris: j.redirect_uris, token_endpoint_auth_method: j.token_endpoint_auth_method }); }
    if (u.pathname === '/entrar') { const p = Object.fromEntries(u.searchParams), c = clientes.get(p.client_id) ?? (modo.ficha && { redirect_uris: [p.redirect_uri] }); if (!c || !c.redirect_uris.includes(p.redirect_uri)) return json(s, 400, { error: 'invalid_client' }); const cod = b64u(crypto.randomBytes(12)); codigos.set(cod, p); const v = new URL(p.redirect_uri); if (modo.nega) v.searchParams.set('error', 'access_denied'); else v.searchParams.set('code', cod); v.searchParams.set('state', modo.estadoErrado ? 'outro' : p.state); if (!modo.semIss) v.searchParams.set('iss', modo.issErrado ? 'https://outro.exemplo' : eu); return s.writeHead(302, { location: v.href }).end(); }
    if (u.pathname === '/troca') {
      const f = new URLSearchParams(t), a = /^Basic (.+)/.exec(h.authorization ?? '')?.[1], [ai, as] = a ? Buffer.from(a, 'base64').toString().split(':').map(decodeURIComponent) : [f.get('client_id'), f.get('client_secret')], c = clientes.get(ai) ?? (modo.ficha && {});
      if (modo.trocaCai) return json(s, 503, {}); if (modo.trocaLenta) await new Promise((r) => setTimeout(r, modo.trocaLenta)); if (!c || (c.seg && c.seg !== as)) return json(s, 401, { error: 'invalid_client' });
      if (f.get('grant_type') === 'authorization_code') { const p = codigos.get(f.get('code')); codigos.delete(f.get('code')); if (!p || p.redirect_uri !== f.get('redirect_uri') || b64u(crypto.createHash('sha256').update(f.get('code_verifier') ?? '').digest()) !== p.code_challenge || p.resource !== f.get('resource')) return json(s, 400, { error: 'invalid_grant' }); }
      else { const r = f.get('refresh_token'); if (!renovas.has(r) || modo.renovaMorta) return json(s, 400, { error: 'invalid_grant', error_description: 'expired' }); renovas.delete(r); }
      const ac = `ac_${b64u(crypto.randomBytes(9))}`, rn = `rn_${b64u(crypto.randomBytes(9))}`; acessos.set(ac, { recurso: f.get('resource') }); if (!modo.semRenova) renovas.set(rn, 1);
      return json(s, 200, { access_token: ac, token_type: 'bearer', expires_in: modo.dura ?? 3600, ...(!modo.semRenova && { refresh_token: rn }) });
    }
    if (u.pathname === '/fim') { const f = new URLSearchParams(t); acessos.delete(f.get('token')); renovas.delete(f.get('token')); return s.writeHead(200).end(); }
    s.writeHead(404).end();
  });
  async function mcp(q, s, t) {
    const h = q.headers; if (q.method !== 'POST') return s.writeHead(405).end();
    if (modo.lento) return; if (quedas < (modo.cairVez ?? 0)) { quedas += 1; q.socket.destroy(); return; }
    const ac = /^Bearer (.+)$/.exec(h.authorization ?? '')?.[1]; if (!modo.livre && !(ac && (acessos.has(ac) || ac === modo.chave))) return json(s, 401, { error: 'unauthorized' }, { 'www-authenticate': modo.semDica ? 'Bearer' : `Bearer realm="x", resource_metadata="${modo.dica ?? `${eu}/.well-known/oauth-protected-resource/mcp`}"${modo.pede ? `, scope="${modo.pede}"` : ''}` });
    let j; try { j = JSON.parse(t); } catch { return json(s, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
    const res = (o, x = {}) => { const m = JSON.stringify({ jsonrpc: '2.0', id: j.id, ...o }); if (modo.partes) { s.writeHead(200, { 'content-type': 'text/event-stream', ...x }); s.write(': oi\r\n\r\n'); s.write(`event: message\r\ndata: {"jsonrpc":"2.0","method":"notifications/progress","params":{"progress":1}}\r\n\r\n`); const i = Math.floor(m.length / 2); s.write(`data: ${m.slice(0, i)}`); setTimeout(() => s.end(`${m.slice(i)}\r\n\r\n`), 5); } else json(s, 200, m, x); };
    const falha = (st, code, message, data) => json(s, st, { jsonrpc: '2.0', id: j.id, error: { code, message, ...(data && { data }) } });
    if (modo.velho) {
      if (j.method === 'initialize') { const id = b64u(crypto.randomBytes(9)); sessoes.add(id); return res({ result: { protocolVersion: modo.fala ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'x', version: '1' } } }, { 'mcp-session-id': id }); }
      if (!h['mcp-session-id']) return falha(400, -32000, 'Bad Request: Server not initialized'); if (!sessoes.has(h['mcp-session-id']) || modo.sessaoSome?.()) { sessoes.delete(h['mcp-session-id']); return falha(404, -32001, 'Session not found'); }
      if (j.id === undefined) return s.writeHead(202).end();
    } else { if (j.method === 'initialize') return falha(400, -32022, 'Unsupported protocol version', { supported: ['2026-07-28'] }); if (h['mcp-protocol-version'] !== '2026-07-28') return falha(400, -32022, 'Unsupported', { supported: ['2026-07-28'] }); if (h['mcp-method'] !== j.method || (j.method === 'tools/call' && h['mcp-name'] !== j.params.name)) return falha(400, -32020, 'Header mismatch'); if (!j.params?._meta?.['io.modelcontextprotocol/protocolVersion']) return falha(400, -32602, 'Missing _meta'); }
    if (j.method === 'tools/list') { const n = modo.paginas ?? 0; if (!n) return res({ result: { tools: FERRAMENTAS } }); const i = Number(j.params?.cursor ?? 0); return res({ result: { tools: FERRAMENTAS.slice(i, i + n), ...(i + n < FERRAMENTAS.length && { nextCursor: String(i + n) }) } }); }
    if (j.method === 'tools/call') { const a = j.params.arguments ?? {}; if (j.params.name === 'demora') return setTimeout(() => res({ result: { content: [{ type: 'text', text: 'demorou' }] } }), modo.demora ?? 400); if (modo.pausa) return json(s, 429, {}, { 'retry-after': '120' }); if (modo.escopoFalta) return json(s, 403, { error: 'x' }, { 'www-authenticate': 'Bearer error="insufficient_scope", scope="write"' }); if (modo.pergunta) return res({ result: { resultType: 'input_required', inputRequests: {} } }); if (j.params.name === 'nao_ha') return falha(200, -32602, 'Unknown tool: nao_ha'); return res({ result: { content: [{ type: 'text', text: `${j.params.name} ${JSON.stringify(a)}` }], ...(j.params.name === 'execute_sql' && /erro/.test(a.query ?? '') && { isError: true }) } }); }
    return falha(200, -32601, 'Method not found');
  }
  await new Promise((r) => srv.listen(modo.porta ?? 0, '127.0.0.1', r)); eu = `http://127.0.0.1:${srv.address().port}`;
  return { url: `${eu}/mcp`, eu, pedidos, clientes, acessos, renovas, sessoes, modo, vencer: () => acessos.clear(), fechar: () => new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); }) };
}
/** Faz o papel do navegador da pessoa: abre a página de entrada e segue até a volta. */
async function navegador(u) { let onde = u; for (let i = 0; i < 5; i++) { const r = await fetch(onde, { redirect: 'manual' }); if (r.status !== 302) return { st: r.status, onde, texto: await r.text() }; onde = new URL(r.headers.get('location'), onde).href; } return null; }
module.exports = { servidorMcp, navegador };
