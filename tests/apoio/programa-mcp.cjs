/**
 * Um programa MCP de mentira: fala pela entrada e pela saída, uma mensagem por linha, como os oficiais. O modo vem na linha de comando:
 *   novo      só conhece o protocolo de 2026-07-28 (cada pedido vale sozinho)
 *   mudo      abre e nunca responde            fecha     sai no primeiro pedido, com uma frase no erro
 *   fala      escreve frases soltas no meio    neto      abre outro programa, que continua rodando
 *   demora    a ferramenta "demora" leva 60 s
 */
const { spawn } = require('node:child_process'), modo = new Set(process.argv.slice(2)), rl = require('node:readline').createInterface({ input: process.stdin });
const diz = (o) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`), falha = (id, code, message, data) => diz({ id, error: { code, message, ...(data && { data }) } });
if (modo.has('neto')) { const p = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); process.stderr.write(`neto ${p.pid}\n`); }
let comecou = false; const cancelados = [];
const FERRAMENTAS = [
  { name: 'abrir_pagina', description: 'Abre uma página.', inputSchema: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] } },
  { name: 'get_status', title: 'Estado', description: 'Diz como está.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'demora', description: 'Demora.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
];
rl.on('line', (l) => {
  let m; try { m = JSON.parse(l); } catch { return; } if (modo.has('mudo')) return;
  if (modo.has('fecha')) { process.stderr.write('Error: falta a chave do serviço\n'); process.exit(3); }
  if (modo.has('fala')) { process.stdout.write('Servidor no ar!\n{quebrado\n'); diz({ id: 'dele-1', method: 'ping' }); diz({ id: 'dele-2', method: 'roots/list' }); }
  if (m.method === 'notifications/cancelled') { cancelados.push(m.params.requestId); return; } if (m.id === undefined) { if (m.method === 'notifications/initialized') comecou = true; return; } if (!m.method) return;
  const novo = m.params?._meta?.['io.modelcontextprotocol/protocolVersion'] === '2026-07-28';
  if (modo.has('novo')) { if (m.method === 'initialize') return falha(m.id, -32022, 'Unsupported protocol version', { supported: ['2026-07-28'] }); if (!novo) return falha(m.id, -32022, 'Unsupported', { supported: ['2026-07-28'] }); }
  else { if (m.method === 'initialize') return diz({ id: m.id, result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'falso', version: '1' } } }); if (!comecou) return falha(m.id, -32000, 'Server not initialized'); }
  if (m.method === 'tools/list') return diz({ id: m.id, result: { tools: FERRAMENTAS } });
  if (m.method !== 'tools/call') return falha(m.id, -32601, 'Method not found');
  const { name, arguments: a = {} } = m.params; if (!FERRAMENTAS.some((f) => f.name === name)) return falha(m.id, -32602, `Unknown tool: ${name}`);
  if (name === 'demora') return void setTimeout(() => diz({ id: m.id, result: { content: [{ type: 'text', text: 'demorou' }] } }), modo.has('demora') ? 60_000 : 200);
  diz({ id: m.id, result: { content: [{ type: 'text', text: name === 'get_status' ? JSON.stringify({ pid: process.pid, pasta: process.cwd(), chave: process.env.CHAVE_FALSA ?? '', cancelados }) : `abriu ${a.url}` }] } });
});
rl.on('close', () => { if (!modo.has('neto')) process.exit(0); });
