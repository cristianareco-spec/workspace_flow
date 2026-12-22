/**
 * Projetos em que a pessoa já conversou com um agente neste computador (0.41): projetos() de electron/sessoes.cjs.
 *   node tests/projetos-0.41.cjs
 */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { projetos } = require('../electron/sessoes.cjs');
const erros = [], ok = (n, c) => { if (!c) erros.push(n); };

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-projetos-')));
const pasta = (...p) => { const d = path.join(home, ...p); fs.mkdirSync(d, { recursive: true }); return d; };
const loja = pasta('Projetos', 'loja'), site = pasta('Projetos', 'site'), temp = pasta('tmp'), copias = pasta('dados', 'frota');
pasta('Projetos', 'loja', '.git'); const sub = pasta('Projetos', 'loja', 'web', 'src');
const enc = (p) => p.replace(/[^a-zA-Z0-9]/g, '-'); let n = 0;
const uuid = () => `11111111-2222-4333-8444-${String(++n).padStart(12, '0')}`;
const put = (f, linhas, minAtras) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, linhas.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n'); const t = new Date(Date.now() - minAtras * 60000); fs.utimesSync(f, t, t); };
const claude = (cwd, minAtras, nome = uuid()) => put(path.join(home, '.claude', 'projects', enc(cwd), `${nome}.jsonl`), [{ type: 'queue-operation' }, 'linha quebrada', { type: 'user', message: { role: 'user', content: 'SEGREDO da conversa' }, cwd, sessionId: nome }], minAtras);
const codex = (cwd, minAtras) => put(path.join(home, '.codex', 'sessions', '2026', '12', '20', `rollout-2026-12-20T10-00-${String(++n).padStart(2, '0')}-${uuid()}.jsonl`), [{ type: 'session_meta', payload: { id: 'x', cwd } }, { type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'SEGREDO' }] } }], minAtras);

(async () => {
  claude(loja, 50); claude(loja, 40); claude(sub, 30); claude(loja, 5, 'agent-abc'); // o ajudante de uma conversa não é outra conversa
  codex(loja, 20); codex(site, 60);
  // não são projetos: a pasta da pessoa inteira, as temporárias, as cópias do trama, a raiz do disco e a pasta apagada
  claude(home, 1); claude(pasta('tmp', 'teste'), 1); claude(pasta('dados', 'frota', 'loja', 'abc'), 1); claude('/', 1); codex('/', 1);
  const some = pasta('Projetos', 'apagado'); claude(some, 1); codex(some, 1); fs.rmSync(some, { recursive: true });
  // Gemini: a pasta fica num arquivo ao lado
  const gem = path.join(home, '.gemini', 'tmp', 'abc'); fs.mkdirSync(gem, { recursive: true }); fs.writeFileSync(path.join(gem, '.project_root'), site + '\n');
  put(path.join(gem, 'chats', 'session-1.json'), ['{}'], 90); put(path.join(gem, 'chats', 'outro.txt'), ['x'], 1);
  const l = await projetos({ home, env: {}, temp, fora: [path.dirname(copias)], antigravity: () => [{ pastas: ['file://' + site], quando: Date.now() - 10 * 60000 }] });
  ok(`dois projetos, o mais recente antes: ${l.map((x) => x.nome)}`, l.map((x) => x.nome).join() === 'site,loja');
  const [s, j] = l;
  ok(`loja: junta a subpasta e o Codex: ${JSON.stringify(j)}`, j?.root === loja && j.conversas === 4 && j.agentes.sort().join() === 'claude,codex' && j.git === true);
  ok('loja: a última conversa é a do Codex', Math.abs(Date.now() - 20 * 60000 - j.ultima) < 60000);
  ok(`site: três agentes, sem Git: ${JSON.stringify(s)}`, s?.root === site && s.conversas === 3 && s.agentes.sort().join() === 'antigravity,codex,gemini' && s.git === false);
  ok('nada do que foi conversado sai daqui', !JSON.stringify(l).includes('SEGREDO'));
  ok('computador sem agente: lista vazia', (await projetos({ home: pasta('vazio'), env: {}, temp, antigravity: () => [] })).length === 0);
  fs.rmSync(home, { recursive: true, force: true });
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
