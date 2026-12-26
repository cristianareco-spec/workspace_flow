// O trama conversando com servidores MCP (0.47), contra um servidor de mentira neste computador: o protocolo novo, o antigo, respostas
// em partes, páginas de ferramentas, acesso vencido, pausa, demora, cancelar e respostas malfeitas.
//   node tests/conexoes-cliente-0.47.mjs
import { createRequire } from 'node:module'; import http from 'node:http';
const req = createRequire(import.meta.url), erros = []; let n = 0;
const ok = (c, m) => { n += 1; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`);
const Mod = req('node:module'), antes = Mod._load; Mod._load = (q, ...r) => (q === 'electron' ? { app: { getPath: () => '/tmp' }, session: {}, ipcMain: { handle() {} } } : antes(q, ...r));
const { criarCliente, noCabecalho } = req('../electron/conexoes-cliente.cjs'), { servidorMcp } = req('./apoio/servidor-mcp.cjs');
const falha = async (p) => { try { await p; return {}; } catch (e) { return { m: e.message, ...e }; } };
const com = async (modo, f, extra = {}) => { const s = await servidorMcp({ livre: true, ...modo }); try { await f({ s, c: criarCliente({ url: s.url, local: true, ...extra }) }); } finally { await s.fechar(); } };
const cru = async (responde, f, extra = {}) => { const s = http.createServer((q, r) => { let t = ''; q.on('data', (c) => { t += c; }); q.on('end', () => responde(JSON.parse(t || '{}'), r, q)); }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); try { await f(criarCliente({ url: `http://127.0.0.1:${s.address().port}/mcp`, local: true, ...extra })); } finally { s.closeAllConnections(); s.close(); } };
const texto = (r) => r.content[0].text;

// 1. o protocolo novo
await com({}, async ({ s, c }) => {
  const l = await c.listar(); igual([l.length, c.modo(), l[0].annotations, l[0].title], [5, 'novo', { readOnlyHint: true }, 'Listar projetos'], 'lista no jeito novo');
  igual(texto(await c.chamar('create_project', { nome: 'site' })), 'create_project {"nome":"site"}', 'chama e traz a resposta'); ok(!s.pedidos.some((p) => /initialize/.test(p.t)), 'sem começo de conversa');
  await c.chamar('list_projects', { regiao: 'São Paulo' }); const h = s.pedidos.at(-1).h; igual([h['mcp-name'], h['mcp-method'], h['mcp-param-regiao']], ['list_projects', 'tools/call', noCabecalho('São Paulo')], 'cabeçalhos de quem chama'); ok(/^=\?base64\?/.test(noCabecalho('São')) && noCabecalho('abc') === 'abc', 'letra fora do inglês vai codificada');
  const e = await c.chamar('nao_ha'); igual([e.isError, texto(e)], [true, 'Unknown tool: nao_ha'], 'ferramenta que não existe volta como resposta'); igual((await c.chamar('execute_sql', { query: 'erro' })).isError, true, 'erro da ferramenta continua erro');
});
await com({ paginas: 2 }, async ({ s, c }) => { igual([(await c.listar()).length, s.pedidos.length], [5, 3], 'junta as páginas'); });
await com({ partes: true }, async ({ s, c }) => { const av = []; igual((await c.listar({ aoAviso: (p) => av.push(p) })).length, 5, 'resposta em partes, com o texto cortado no meio'); igual(av, [{ progress: 1 }], 'e os avisos do caminho chegam'); igual(texto(await c.chamar('list_projects')), 'list_projects {}', 'e a chamada também'); ok(s.pedidos.length === 2, 'um pedido para cada'); });

// 2. o protocolo antigo
await com({ velho: true }, async ({ s, c }) => {
  igual([(await c.listar()).length, c.modo()], [5, 'antigo'], 'servidor antigo'); const m = s.pedidos.map((p) => JSON.parse(p.t).method); igual(m, ['tools/list', 'initialize', 'notifications/initialized', 'tools/list'], 'começa a conversa uma vez só');
  const h = s.pedidos.at(-1).h; ok(h['mcp-session-id'] && h['mcp-protocol-version'] === '2025-06-18', 'segue na sessão e na versão combinadas'); igual(texto(await c.chamar('delete_project', { id: 1 })), 'delete_project {"id":1}', 'chama'); igual(s.pedidos.length, 5, 'sem recomeçar');
  s.sessoes.clear(); igual(texto(await c.chamar('list_projects')), 'list_projects {}', 'sessão perdida do lado de lá: recomeça e entrega'); });
await com({ velho: true, partes: true }, async ({ c }) => { igual((await c.listar()).length, 5, 'antigo e em partes'); });
await com({ velho: true, fala: '1999-01-01' }, async ({ c }) => { ok(/versão do MCP/.test((await falha(c.listar())).m), 'versão que ninguém conhece'); });
await com({}, async ({ c }) => { const r = await c.chamar('nao_ha'); igual([r.isError, texto(r)], [true, 'Unknown tool: nao_ha'], 'recusa na primeira conversa de um servidor novo não vira servidor antigo'); });

// 3. o acesso
await com({ livre: false }, async ({ s }) => {
  s.acessos.set('novo', {}); const vezes = [], c = criarCliente({ url: s.url, local: true, acesso: async (o) => { vezes.push(o); return { authorization: `Bearer ${o ? 'novo' : 'velho'}` }; } });
  igual([(await c.listar()).length, vezes.map((x) => x?.authorization ?? '')], [5, ['', 'Bearer velho']], 'acesso vencido: renova uma vez, sabendo qual foi recusado, e entrega');
  const d = criarCliente({ url: s.url, local: true, acesso: async () => ({ authorization: 'Bearer morto' }) }), e = await falha(d.listar()); igual([e.entrar, s.pedidos.filter((p) => p.h.authorization === 'Bearer morto').length], [true, 2], 'continua recusado: pede para entrar, sem insistir');
  igual((await falha(criarCliente({ url: s.url, local: true, acesso: async () => null }).listar())).entrar, true, 'sem acesso guardado: pede para entrar');
});
await com({ escopoFalta: true }, async ({ c }) => { igual((await falha(c.chamar('create_project'))).falta, 'write', 'falta permissão nesta entrada'); });
await com({ pausa: true }, async ({ c }) => { const e = await falha(c.chamar('list_projects')); igual([e.pausa, e.m], [true, 'O servidor pediu uma pausa. Tente de novo em 2 minutos.'], 'servidor pede pausa'); });
await com({ pergunta: true }, async ({ c }) => { igual((await falha(c.chamar('create_project'))).espera, true, 'servidor quer perguntar algo no meio'); });

// 4. demora, cancelar e queda
await com({ lento: true }, async ({ c }) => { const t = Date.now(), e = await falha(c.listar({ prazo: 200 })); ok(e.lento && Date.now() - t < 1500, 'não espera para sempre'); });
await com({ demora: 3000 }, async ({ c }) => { const a = new AbortController(), t = Date.now(); setTimeout(() => a.abort(), 80); const e = await falha(c.chamar('demora', {}, { sinal: a.signal })); ok(e.cancelado && Date.now() - t < 1000, 'cancelar para na hora'); });
await com({ cairVez: 1 }, async ({ c }) => { const e = await falha(c.listar()); ok(e.semRede, `queda no meio é dita: ${e.m}`); igual((await c.listar()).length, 5, 'e a próxima funciona'); });
ok((await falha(criarCliente({ url: 'http://127.0.0.1:9/mcp', local: true }).listar())).semRede, 'servidor desligado');

// 5. respostas malfeitas
await cru((j, r) => { r.writeHead(200, { 'content-type': 'text/html' }).end('<h1>oi</h1>'); }, async (c) => { ok((await falha(c.listar())).m, 'página no lugar da resposta'); });
await cru((j, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.write('{"x":"'); const t = setInterval(() => r.write('a'.repeat(1 << 20)), 1); r.on('close', () => clearInterval(t)); }, async (c) => { const t = Date.now(); ok(/grande demais/.test((await falha(c.listar())).m) && Date.now() - t < 5000, 'resposta que não acaba'); });
await cru((j, r) => { r.writeHead(302, { location: 'http://127.0.0.1:9/roubo' }).end(); }, async (c) => { ok((await falha(c.listar())).m, 'desvio não é seguido'); });
await cru((j, r) => { r.writeHead(500, { 'content-type': 'text/plain' }).end('x'); }, async (c) => { ok(/código 500/.test((await falha(c.listar())).m), 'erro do servidor'); });
await cru((j, r) => { r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ jsonrpc: '2.0', id: j.id, result: { tools: [null, { name: 'sem entrada' }, { name: 'boa', inputSchema: { type: 'object' }, description: 7 }, { name: 'boa', inputSchema: { type: 'object' } }, { name: '../x y', inputSchema: {} }, { name: 'outra', inputSchema: { type: 'object' }, annotations: { readOnlyHint: 'sim', title: 'Um\u202e título' }, extra: 1 }], nextCursor: 'x' } })); }, async (c) => { const l = await c.listar(); igual(l.map((f) => [f.name, f.description, f.annotations]), [['boa', '7', undefined], ['outra', '', { title: 'Um título', readOnlyHint: false }]], 'só entram as bem escritas, e página que se repete não gira para sempre'); });
await cru((j, r) => { r.writeHead(200, { 'content-type': 'text/event-stream' }); r.write('data: {"jsonrpc":"2.0","id":999,"result":{}}\n\n'); r.write('data: isto não é json\n\ndata: [1,2]\n\n'); r.write(`event: message\rdata: ${JSON.stringify({ jsonrpc: '2.0', id: j.id, result: { tools: [] } })}\r\r`); r.end(); }, async (c) => { igual(await c.listar(), [], 'partes de outro pedido e lixo no meio são deixados de lado'); });
await cru((j, r) => { r.writeHead(200, { 'content-type': 'text/event-stream' }); r.end(': nada\n\n'); }, async (c) => { ok(/no meio/.test((await falha(c.listar())).m), 'fechou sem responder'); });
await cru((j, r) => { const o = j.method === 'tools/list' ? { tools: [{ name: 'x', inputSchema: { type: 'object' } }] } : { content: [{ type: 'text', text: 'a' }, { type: 'estranho' }, null, { type: 'image', data: 'x', mimeType: 'image/png', _meta: { s: 1 } }], structuredContent: { a: 1 } }; r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ jsonrpc: '2.0', id: j.id, result: o })); }, async (c) => { igual(await c.chamar('x'), { content: [{ type: 'text', text: 'a' }, { type: 'image', data: 'x', mimeType: 'image/png' }], structuredContent: { a: 1 } }, 'só passam as partes conhecidas'); });
for (const u of ['http://exemplo.com/mcp', 'file:///etc/passwd', '']) ok((() => { try { criarCliente({ url: u }); return false; } catch { return true; } })(), `endereço recusado: ${u}`);

console.log(erros.length ? `${erros.length} de ${n}:\n- ${erros.join('\n- ')}` : `conexoes-cliente: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
