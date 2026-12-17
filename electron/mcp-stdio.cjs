// Servidor MCP (stdio) do Trama para o Claude Desktop e outros clientes MCP.
// Roda com ELECTRON_RUN_AS_NODE=1 e repassa cada ferramenta para o app aberto (que inicia sozinho se estiver fechado).
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { MAP_SCHEMA, SYSTEM } = require('./ai.cjs');

const dataIdx = process.argv.indexOf('--data');
const DATA = dataIdx > 0 ? process.argv[dataIdx + 1] : path.join(process.env.APPDATA || path.join(require('node:os').homedir(), '.config'), 'Trama');
const INFO = path.join(DATA, 'mcp.json');

const TOOLS = [
  {
    name: 'listar_espacos',
    description: 'Lista os espaços do Trama (implantações, treinamentos e planejamentos) com id, tipo, fase atual e quantidade de itens.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'ler_mapa',
    description: 'Lê o mapa de um espaço: fases, etapas, decisões, marcos, notas, checklists, materiais e ligações.',
    inputSchema: { type: 'object', properties: { espaco_id: { type: 'string' } }, required: ['espaco_id'], additionalProperties: false },
  },
  {
    name: 'criar_espaco',
    description: `Cria um espaço novo no Trama já com o mapa desenhado. Os itens entram como rascunho para a pessoa revisar e aplicar no app.\n\n${SYSTEM}`,
    inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: ['Implantação', 'Trilha'] }, mapa: MAP_SCHEMA }, required: ['mapa'], additionalProperties: false },
  },
  {
    name: 'adicionar_ao_espaco',
    description: `Acrescenta fases e itens a um espaço existente, à direita do que já existe, como rascunho. Leia o mapa antes para não repetir o que já está lá.\n\n${SYSTEM}`,
    inputSchema: { type: 'object', properties: { espaco_id: { type: 'string' }, mapa: MAP_SCHEMA }, required: ['espaco_id', 'mapa'], additionalProperties: false },
  },
];

function readInfo() {
  try { return JSON.parse(fs.readFileSync(INFO, 'utf8')); } catch { return null; }
}
function post(info, payload) {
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
  throw new Error('Não consegui abrir o Trama. Abra o app e tente de novo.');
}

function send(msg) { process.stdout.write(JSON.stringify(msg) + '\n'); }

async function handle(msg) {
  const { id, method, params } = msg;
  if (id === undefined) return; // notificações
  try {
    if (method === 'initialize') {
      return send({ jsonrpc: '2.0', id, result: {
        protocolVersion: params?.protocolVersion ?? '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'trama', version: '1.0.0' },
        instructions: 'Use as ferramentas do Trama para ler e desenhar mapas de implantações, treinamentos e planejamentos. Tudo o que você cria entra como rascunho para revisão.',
      } });
    }
    if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    if (method === 'tools/call') {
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
