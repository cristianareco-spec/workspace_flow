// Servidor MCP (stdio) do trama para o Claude Desktop e outros clientes MCP.
// Roda com ELECTRON_RUN_AS_NODE=1 e repassa cada ferramenta para o app aberto (que inicia sozinho se estiver fechado).
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { TOOLS: TODAS, CHAT_SYSTEM } = require('./tools.cjs');
const { ferramentasDoNovelo } = require('./tools-novelo.cjs');

const dataIdx = process.argv.indexOf('--data');
const DATA = dataIdx > 0 ? process.argv[dataIdx + 1] : path.join(process.env.APPDATA || path.join(require('node:os').homedir(), '.config'), 'Trama');
const INFO = path.join(DATA, 'mcp.json');
// Aviso do instalador (ou da atualização automática): durante a instalação este servidor se
// encerra e não reabre o app, senão o Windows não consegue substituir os arquivos do trama.
const UPDATING = path.join(DATA, 'atualizando');
function updating() {
  try { return Date.now() - fs.statSync(UPDATING).mtimeMs < 15 * 60 * 1000; } catch { return false; }
}
if (updating()) process.exit(0);
setInterval(() => { if (updating()) process.exit(0); }, 1500).unref();

// Trabalho de um novelo (0.35): o app passa um token do trabalho e as ferramentas do contrato.
// Só elas aparecem para a IA, e cada chamada leva o token: o app passa tudo pela trava do novelo.
const NOVELO = /^[a-f0-9]{32}$/.test(process.env.TRAMA_NOVELO || '') ? process.env.TRAMA_NOVELO : '';
const LIBERADAS = NOVELO ? new Set(String(process.env.TRAMA_FERRAMENTAS || '').split(',').filter(Boolean)) : null;
// As ferramentas do próprio novelo (plano, equipe, atalhos) só existem num trabalho de novelo, na versão enxuta (0.41).
const DEFS = NOVELO ? ferramentasDoNovelo([...LIBERADAS]) : TODAS;
const TOOLS = DEFS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.input_schema }));

// Conversa do chat com a conta da pessoa (0.47.1): o código dela. Uma IA de fora ganha um código desta ligação, sorteado aqui: a
// trava do app lembra, por ligação, o que ela já leu e o que a pessoa liberou. `__conexao` diz que o código é de uma ligação.
const CONVERSA = /^[a-f0-9]{32}$/.test(process.env.TRAMA_CONVERSA || '') ? process.env.TRAMA_CONVERSA : '';
const LIGACAO = NOVELO || CONVERSA || randomBytes(16).toString('hex');
/** Só o servidor escreve este campo: o que a IA mandar nele sai. */
const comLigacao = (args) => { const { __conexao, ...resto } = args && typeof args === 'object' && !Array.isArray(args) ? args : {}; return NOVELO || CONVERSA ? resto : { ...resto, __conexao: LIGACAO }; };

function readInfo() {
  try { return JSON.parse(fs.readFileSync(INFO, 'utf8')); } catch { return null; }
}
// Como a IA se apresentou (clientInfo): o app só usa para mostrar o logo dela enquanto trabalha.
let QUEM = '';
function post(info, payload0) {
  const payload = { ...payload0, args: comLigacao(payload0.args), novelo: LIGACAO, ...(QUEM ? { quem: QUEM } : {}) };
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = http.request({ host: '127.0.0.1', port: info.port, method: 'POST', path: '/', headers: { 'content-type': 'application/json', 'x-trama-token': info.token, 'content-length': Buffer.byteLength(body) } }, (res) => {
      let out = '';
      res.on('data', (c) => { out += c; });
      res.on('end', () => { try { resolve(JSON.parse(out)); } catch { reject(new Error('Resposta inválida do app.')); } });
    });
    req.on('error', reject);
    req.end(body);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function callApp(tool, args) {
  let info = readInfo();
  try { if (info) return await post(info, { tool, args }); } catch { /* app fechado */ }
  if (updating()) throw new Error('O trama está sendo atualizado. Tente de novo em um minuto.');
  // Abre o app e espera o canal ficar pronto.
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  spawn(process.execPath, [], { detached: true, stdio: 'ignore', env }).unref();
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    const next = readInfo();
    if (next && (!info || next.token !== info.token)) {
      await sleep(1500); // tempo da interface carregar
      return post(next, { tool, args });
    }
  }
  throw new Error('Não consegui abrir o trama. Abra o app e tente de novo.');
}

function send(msg) { process.stdout.write(JSON.stringify(msg) + '\n'); }

async function handle(msg) {
  const { id, method, params } = msg;
  if (id === undefined) return; // notificações
  try {
    if (method === 'initialize') {
      const nome = params?.clientInfo?.name; QUEM = typeof nome === 'string' ? nome.slice(0, 60) : '';
      return send({ jsonrpc: '2.0', id, result: {
        protocolVersion: params?.protocolVersion ?? '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'trama', version: '1.0.0' },
        // Num trabalho de novelo as instruções já vão no pedido: aqui elas iriam pela segunda vez.
        instructions: NOVELO ? 'Ferramentas do trama para este trabalho. As instruções estão no pedido.' : CHAT_SYSTEM,
      } });
    }
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    if (method === 'tools/call') {
      if (LIBERADAS && !LIBERADAS.has(params.name)) return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'Negado pelo contrato do novelo.' }], isError: true } });
      const r = await callApp(params.name, params.arguments ?? {});
      const text = r.ok ? (typeof r.result === 'string' ? r.result : JSON.stringify(r.result, null, 2)) : r.error;
      return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }], isError: !r.ok } });
    }
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Método desconhecido: ${method}` } });
  } catch (err) {
    send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: String(err.message ?? err) }], isError: true } });
  }
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    try { handle(JSON.parse(line)); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } }); }
  }
});
