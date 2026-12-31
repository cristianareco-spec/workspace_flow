/**
 * A Frota usa as conexões da IA (0.49): cada tarefa recebe um passe só dela, do jeito que o agente dela entende, e ele morre quando o agente fecha.
 *   node tests/frota-conexoes-0.49.cjs [claude|codex|copilot|nenhuma]
 */
const Mod = require('node:module'), antes = Mod._load; Mod._load = (q, ...r) => (q === 'electron' ? { app: { getPath: () => '/tmp' }, session: {}, ipcMain: { handle() {} } } : antes(q, ...r));
const { fs, path, T, ok, parado, projetoNovo, motor, rodar } = require('./apoio/motor-frota.cjs'), { criarConexoes } = require('../electron/conexoes.cjs'), { criarCliente } = require('../electron/conexoes-cliente.cjs'), { servidorMcp } = require('./apoio/servidor-mcp.cjs');
let seq = 0; const lerJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
async function mundo() {
  const s = await servidorMcp({ chave: 'sk-CHAVE' }), DATA = path.join(T, `cx ${++seq}`), perguntas = []; fs.mkdirSync(DATA, { recursive: true }); let cofre = {};
  const c = criarConexoes({ catalogo: { grupos: [], conexoes: [{ id: 'banco', nome: 'Banco', jeitos: ['chave'], url: s.url, local: true, chave: {} }] }, DATA, lerCofre: () => structuredClone(cofre), gravarCofre: (k) => { cofre = k; }, abrirNavegador: async () => {}, perguntar: async (p) => { perguntas.push(p); return true; }, versao: '1', portas: [0] });
  const m = motor({}, undefined, { conexoes: c }), root = projetoNovo(); return { s, c, m, root, perguntas, fim: async () => { c.fechar(); await s.fechar(); } };
}
/** O agente de mentira não fala MCP: aqui o teste usa, no lugar dele, o endereço e o passe que ele recebeu. */
async function usa(w, id, agente, url, passe) {
  const cli = criarCliente({ url, local: true, acesso: async () => ({ authorization: `Bearer ${passe}` }) }), l = (await cli.listar()).map((f) => f.name); ok(l.includes('list_projects') && l.includes('create_project'), `${agente}: vê as ferramentas (${l})`);
  const r = await cli.chamar('create_project', { nome: 'x' }); ok(!r.isError && w.perguntas.length === 1 && /Etiquetas/.test(JSON.stringify(w.perguntas[0])), `${agente}: mudar pergunta à pessoa, com o nome da tarefa: ${JSON.stringify(w.perguntas).slice(0, 300)}`);
  await w.m.f.parar(id); await w.m.ate(id, (t) => !t.viva, 'fechou'); const morto = await cli.listar().then(() => 'vivo', () => 'morto'); ok(morto === 'morto', `${agente}: o agente fechou, o passe morre`);
}
const nova = async (w, agente) => { const t = await w.m.f.criar({ root: w.root, pedido: 'Etiquetas nos pedidos', agente }); await w.m.ate(t.id, (x) => x.viva, 'abre'); return t.id; };
rodar({
  async claude() {
    const w = await mundo(); await w.c.ligar('banco', { jeito: 'chave', chave: 'sk-CHAVE', nivel: 'perguntar' }); const id = await nova(w, 'claude'); await w.m.ate(id, parado, 'termina'); const casa = path.join(w.m.DATA, 'frota/config'), j = lerJson(path.join(casa, id, 'conexoes.json')), x = j?.mcpServers?.['trama-banco'], cfg = lerJson(path.join(casa, `${id}.json`));
    ok(x?.type === 'http' && cfg.permissions.allow.join() === 'mcp__trama-banco', `Claude Code recebe a conexão, e quem pergunta é o trama: ${JSON.stringify([j, cfg?.permissions])}`); ok(!JSON.stringify([j, w.m.ambientes]).includes('sk-CHAVE'), 'a chave não chega ao agente');
    await usa(w, id, 'claude', x.url, x.headers.Authorization.slice(7));
    // reaberto, o agente ganha um passe novo. Desligada para a Frota, a conexão some do arquivo dele
    w.c.usa('banco', 'frota', false); await w.m.f.continuar(id); await w.m.ate(id, (t) => t.viva, 'reabre'); ok(!fs.existsSync(path.join(casa, id, 'conexoes.json')) && !w.m.ambientes.at(-1).TRAMA_PASSE_TOKEN, 'desligada para a Frota: nada sobra'); await w.m.f.parar(id); await w.fim();
  },
  async codex() {
    const w = await mundo(); await w.c.ligar('banco', { jeito: 'chave', chave: 'sk-CHAVE', nivel: 'perguntar' }); const id = await nova(w, 'codex'), env = w.m.ambientes.at(-1), linha = w.m.linhas().map((l) => JSON.stringify(l)).join('\n'); ok(env.TRAMA_PASSE_TOKEN?.length > 40 && !linha.includes(env.TRAMA_PASSE_TOKEN), 'Codex: o passe vai no ambiente, e nunca na linha de comando');
    const p = await w.c.abrirPasse({ dono: 'espia', quem: 'x', para: 'frota' }), url = p.conexoes[0].url; await usa(w, id, 'codex', url, env.TRAMA_PASSE_TOKEN); await w.fim();
  },
  async copilot() {
    const w = await mundo(); await w.c.ligar('banco', { jeito: 'chave', chave: 'sk-CHAVE', nivel: 'perguntar' }); const id = await nova(w, 'copilot'), x = lerJson(path.join(w.m.DATA, 'frota/config', id, 'conexoes.json'))?.mcpServers?.['trama-banco']; ok(x?.tools?.join() === '*', 'Copilot recebe a conexão'); await usa(w, id, 'copilot', x.url, x.headers.Authorization.slice(7)); await w.fim();
  },
  async nenhuma() { const w = await mundo(), id = await nova(w, 'claude'); ok(!w.m.ambientes.at(-1).TRAMA_PASSE_TOKEN && !fs.existsSync(path.join(w.m.DATA, 'frota/config', id, 'conexoes.json')), 'nada ligado: a Frota segue como antes'); await w.m.f.parar(id); await w.fim(); },
});
