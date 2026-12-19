// Central de nuvem (0.19), sem Electron e sem internet: os serviços são simulados.
// Confere: token só vai para o endereço oficial e nunca volta; ambientes da Vercel, Cloudflare e GitHub;
// SQL só de leitura por padrão, alteração só com modo ligado + confirmação; edição direta no GitHub nunca
// grava no ramo principal, nem arquivo de chaves, nem automações; rotas do sistema; comando de rodar.
// Uso: node tests/nuvem-0.19.cjs
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { create, soLeitura } = require('../electron/nuvem.cjs');
const rodar = require('../electron/rodar.cjs');
const pj = require('../electron/projeto.cjs');

const chamadas = []; let cofre = {}; let resposta = true; let perguntas = []; const ghEnvios = [];
const json = (body, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const fetchFn = async (url, o) => {
  chamadas.push({ url, auth: o.headers.Authorization, method: o.method, body: o.body ? JSON.parse(o.body) : null });
  if (o.headers.Authorization === 'Bearer token-ruim-0000000000') return json({ error: { message: 'no' } }, 401);
  if (url.endsWith('/v2/user')) return json({ user: { username: 'pessoa' } });
  if (url.includes('/v2/teams')) return json({ teams: [] });
  if (url.includes('/v9/projects')) return json({ projects: [{ id: 'prj_1', name: 'loja', link: { org: 'acme', repo: 'loja' }, framework: 'nextjs' }] });
  if (url.includes('/v6/deployments')) return json({ deployments: [
    { uid: 'd3', url: 'loja-git-ajuste.vercel.app', state: 'BUILDING', target: null, created: 3e12, meta: { githubCommitRef: 'ajuste', githubCommitSha: 'abcdef1234', githubCommitMessage: 'Ajusta botão\n\ncorpo' } },
    { uid: 'd2', url: 'loja.vercel.app', state: 'READY', target: 'production', created: 2e12, meta: { githubCommitRef: 'main' } },
    { uid: 'd1', url: 'loja-velho.vercel.app', state: 'READY', target: 'production', created: 1e12, meta: {} },
    { uid: 'd0', url: 'loja-git-staging.vercel.app', state: 'ERROR', target: null, created: 1e12, meta: { githubCommitRef: 'staging' } }] });
  if (url.includes('/accounts?')) return json({ result: [{ id: 'a'.repeat(32), name: 'Conta' }] });
  if (url.endsWith('/workers/subdomain')) return json({ result: { subdomain: 'acme' } });
  if (url.endsWith('/workers/scripts')) return json({ result: [{ id: 'loja-staging', modified_on: '2026-12-01T10:00:00Z' }] });
  if (url.endsWith('/pages/projects')) return json({ result: [{ name: 'site', subdomain: 'site.pages.dev' }] });
  if (url.endsWith('/v1/projects')) return json([{ id: 'abcdefghijklmnopqrst', name: 'loja-staging', region: 'sa-east-1', status: 'ACTIVE_HEALTHY' }]);
  if (url.endsWith('/database/query')) { const b = JSON.parse(o.body); return json(/pg_class/.test(b.query) ? [{ esquema: 'public', tabela: 'pedidos', linhas: 12, rls: true }] : [{ id: 1, nome: 'Ana', extra: { a: 1 } }, { id: 2, nome: null }]); }
  return json({ message: 'nao simulado ' + url }, 404);
};
const ARV = [['app/page.tsx'], ['app/(loja)/produtos/page.tsx'], ['app/(loja)/produtos/[id]/page.tsx'], ['app/api/ping/route.ts'], ['pages/sobre.tsx'], ['pages/api/x.ts'], ['pages/_app.tsx'], ['src', 1], ['src/b.ts'], ['.env'], ['README.md']];
const github = {
  api: async (p) => {
    if (/\/branches\//.test(p)) return { commit: { sha: 'c'.repeat(40), commit: { tree: { sha: 'e'.repeat(40) } } } };
    if (/\/git\/trees\//.test(p)) return { tree: ARV.map(([path, dir]) => ({ path, type: dir ? 'tree' : 'blob', size: 10, sha: 'f'.repeat(40) })) };
    if (/\/contents\//.test(p)) return { type: 'file', size: 12, encoding: 'base64', sha: 'antigo', content: Buffer.from('export const b = 1;\n').toString('base64') };
    if (/\/deployments\/\d+\/statuses/.test(p)) return [{ state: 'success', environment_url: 'https://loja-staging.acme.workers.dev' }];
    if (/\/deployments/.test(p)) return [{ id: 7, environment: 'staging', ref: 'staging', sha: '1234567890', created_at: '2026-12-10T10:00:00Z', creator: { login: 'ana' } }, { id: 6, environment: 'staging', ref: 'staging', sha: '0', created_at: '2026-12-01T10:00:00Z' }];
    if (/^\/repos\/[^/]+\/[^/]+$/.test(p)) return { default_branch: 'main' };
    throw new Error('nao simulado ' + p);
  },
  send: async (m, p, b) => { ghEnvios.push({ m, p, b }); return { content: { sha: 'novo' }, commit: { sha: '9'.repeat(40) } }; },
};
const n = create({ fetchFn, readSecrets: () => ({ ...cofre }), writeSecrets: (k) => { cofre = { ...k }; }, github, confirm: async (q) => { perguntas.push(q); return resposta; }, helpers: { extOf: pj.extOf, areaOf: pj.areaOf, LANG: pj.LANG } });
const falha = async (f) => { try { await f(); return ''; } catch (e) { return String(e.message || e); } };

(async () => {
  const r = {};
  // conectar: valida, guarda no cofre, não devolve o token; token ruim não fica guardado
  r.semToken = !!(await falha(() => n.projetos().then((x) => { if (!x.vercel.length) throw new Error('vazio'); })));
  r.tokenRuim = !!(await falha(() => n.setKey('vercel', 'token-ruim-0000000000'))) && !cofre.vercel;
  const c = await n.setKey('vercel', 'token-vercel-1234567890'); await n.setKey('supabase', 'token-supabase-1234567890'); await n.setKey('cloudflare', 'token-cloudflare-1234567890');
  r.conectou = c.quem === 'pessoa' && !JSON.stringify(c).includes('token-vercel') && JSON.stringify(n.status()) === '{"vercel":true,"supabase":true,"cloudflare":true}';
  r.servicoEstranho = !!(await falha(() => n.setKey('outro', 'x'.repeat(30))));
  const p = await n.projetos();
  r.projetos = p.vercel[0].repo === 'acme/loja' && p.cloudflare.some((x) => x.tipo === 'worker' && x.url === 'https://loja-staging.acme.workers.dev') && p.cloudflare.some((x) => x.tipo === 'pages') && p.supabase[0].ref === 'abcdefghijklmnopqrst' && !JSON.stringify(p).includes('token-');
  // cada token só para o seu endereço
  const dono = { 'token-vercel-1234567890': 'https://api.vercel.com/', 'token-supabase-1234567890': 'https://api.supabase.com/', 'token-cloudflare-1234567890': 'https://api.cloudflare.com/' };
  r.tokenSoNoEndereco = chamadas.every((x) => { const t = x.auth.replace('Bearer ', ''); return !dono[t] || x.url.startsWith(dono[t]); });
  // ambientes: produção primeiro, só a produção mais nova, uma prévia por ramo, staging reconhecido
  const a = await n.ambientes({ vercel: 'prj_1', cloudflare: `worker:${'a'.repeat(32)}:loja-staging`, repo: 'acme/loja' });
  r.ambientes = a.ambientes[0].tipo === 'producao' && a.ambientes[0].url === 'https://loja.vercel.app' && a.ambientes.filter((x) => x.provedor === 'vercel' && x.tipo === 'producao').length === 1;
  r.staging = a.ambientes.some((x) => x.tipo === 'staging' && x.estado === 'erro' && x.ramo === 'staging') && a.ambientes.some((x) => x.estado === 'construindo' && x.msg === 'Ajusta botão' && x.sha === 'abcdef1');
  r.semRepetir = a.ambientes.filter((x) => x.url === 'https://loja-staging.acme.workers.dev').length === 1 && a.erros.length === 0;
  r.semFonte = !!(await falha(() => n.ambientes({}))); r.projetoInvalido = (await n.ambientes({ vercel: '../x' })).erros.length === 1;
  // rotas do sistema
  const rt = await n.rotas('acme/loja', 'main');
  r.rotas = JSON.stringify(rt.map((x) => x.rota)) === JSON.stringify(['/', '/produtos', '/sobre', '/produtos/[id]']) && rt[3].fixa === false;
  // Supabase: leitura
  const tb = await n.sbTabelas('abcdefghijklmnopqrst'); const li = await n.sbLinhas('abcdefghijklmnopqrst', 'public', 'pedidos', 20);
  r.tabelas = tb[0].tabela === 'pedidos' && tb[0].rls === true; r.linhas = li.colunas.join() === 'id,nome,extra' && li.linhas[0][2] === '{"a":1}' && li.linhas[1][1] === null;
  r.leituraMarcada = chamadas.filter((x) => x.url.endsWith('/database/query')).every((x) => x.body.read_only === true);
  r.tabelaInjecao = !!(await falha(() => n.sbLinhas('abcdefghijklmnopqrst', 'public', 'pedidos"; drop table x; --', 5))) && !!(await falha(() => n.sbTabelas('../../x')));
  r.soLeitura = soLeitura('select * from a') && soLeitura("select 'delete' as x from a where updated_at > now() -- drop") && !soLeitura('select 1; drop table a') && !soLeitura('with x as (delete from a returning *) select * from x') && !soLeitura('update a set b = 1') && !soLeitura('select * into nova from a') && !soLeitura('');
  // Supabase: alteração só com o modo ligado E confirmação; produção avisa
  perguntas = []; const antes = chamadas.length;
  r.escritaBloqueada = /Permitir alteração/.test(await falha(() => n.sbSql('abcdefghijklmnopqrst', 'delete from pedidos', {}))) && perguntas.length === 0 && chamadas.length === antes;
  resposta = false; r.escritaCancelada = /Cancelado/.test(await falha(() => n.sbSql('abcdefghijklmnopqrst', 'delete from pedidos', { escrever: true, ambiente: 'staging' }))) && perguntas.length === 1 && chamadas.length === antes;
  resposta = true; const w = await n.sbSql('abcdefghijklmnopqrst', 'update pedidos set ok = true', { escrever: true }); r.escritaConfirmada = w.alterou && chamadas.at(-1).body.read_only === false && /PRODUÇÃO/.test(perguntas.at(-1).titulo) && perguntas.at(-1).detalhe.includes('update pedidos');
  r.sqlLeitura = (await n.sbSql('abcdefghijklmnopqrst', 'select 1', {})).alterou === false && chamadas.at(-1).body.read_only === true;
  // editar direto no GitHub
  const rm = n.remoto, raiz = 'github:acme/loja@ajuste';
  r.remotoReconhece = rm.eh(raiz) && !rm.eh('/home/x');
  const ls = await rm.chamar('proj:list', raiz, ['.']); r.listar = ls[0].pasta && ls.some((x) => x.caminho === 'README.md') && !ls.some((x) => x.caminho.includes('/'));
  const rd = await rm.chamar('proj:read', raiz, ['src/b.ts']); r.ler = rd.texto === 'export const b = 1;\n' && rd.linguagem !== '';
  r.naoAbreChave = /chaves/.test(await falha(() => rm.chamar('proj:read', raiz, ['.env']))); r.foraDaPasta = !!(await falha(() => rm.chamar('proj:read', raiz, ['../x']))) && !!(await falha(() => rm.chamar('proj:read', 'github:acme/loja@a..b', ['x'])));
  perguntas = []; resposta = false; r.gravarCancelado = /Cancelado/.test(await falha(() => rm.chamar('proj:write', raiz, ['src/b.ts', 'x']))) && ghEnvios.length === 0;
  resposta = true; const g1 = await rm.chamar('proj:write', raiz, ['src/b.ts', 'export const b = 2;\n']); await rm.chamar('proj:write', raiz, ['src/b.ts', 'export const b = 3;\n']);
  r.gravar = g1.commit === '9999999' && ghEnvios.length === 2 && ghEnvios[0].b.branch === 'ajuste' && ghEnvios[0].b.sha === 'antigo' && ghEnvios[1].b.sha === 'novo' && Buffer.from(ghEnvios[0].b.content, 'base64').toString() === 'export const b = 2;\n';
  r.perguntaUmaVez = perguntas.length === 2; // uma recusada + uma aceita; a segunda gravação não pergunta
  const nEnv = ghEnvios.length;
  r.ramoPrincipal = /ramo principal/.test(await falha(() => rm.chamar('proj:write', 'github:acme/loja@main', ['src/b.ts', 'x'])));
  r.chaveNaoSobe = !!(await falha(() => rm.chamar('proj:write', raiz, ['.env.local', 'A=1']))) && !!(await falha(() => rm.chamar('proj:write', raiz, ['.github/workflows/ci.yml', 'x']))) && !!(await falha(() => rm.chamar('proj:write', raiz, ['.git/config', 'x']))) && ghEnvios.length === nEnv;
  r.soNoComputador = /computador/.test(await falha(() => rm.chamar('proj:delete', raiz, ['src/b.ts'])));
  resposta = false; r.ramoCancelado = !!(await falha(() => n.criarRamo('acme/loja', '', 'trama/teste')));
  resposta = true; const nr = await n.criarRamo('acme/loja', '', 'trama/teste'); r.ramoCriado = nr.root === 'github:acme/loja@trama/teste' && ghEnvios.at(-1).b.ref === 'refs/heads/trama/teste' && ghEnvios.at(-1).b.sha === 'c'.repeat(40);
  r.ramoInvalido = !!(await falha(() => n.criarRamo('acme/loja', '', '../x'))) && !!(await falha(() => n.criarRamo('acme', '', 'x')));
  // comando de rodar
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-rodar-'));
  const mk = (nome, arquivos) => { const d = path.join(tmp, nome); fs.mkdirSync(d); for (const [f, t] of Object.entries(arquivos)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); } return d; };
  const next = rodar.detect(mk('next', { 'package.json': JSON.stringify({ scripts: { dev: 'next dev', start: 'next start' }, dependencies: { next: '15' } }), 'pnpm-lock.yaml': '' }));
  const vite = rodar.detect(mk('vite', { 'package.json': JSON.stringify({ scripts: { dev: 'vite --port 4000' }, devDependencies: { vite: '5' } }), 'node_modules/x': '' }));
  r.rodarNext = next.comando === 'pnpm run dev' && next.instalar === 'pnpm install' && next.porta === 3000 && rodar.linha(next, false) === 'pnpm install && pnpm run dev' && rodar.linha(next, true) === 'pnpm install; if ($?) { pnpm run dev }';
  r.rodarVite = vite.comando === 'npm run dev' && vite.instalar === '' && vite.porta === 4000;
  r.rodarOutros = rodar.detect(mk('dj', { 'manage.py': '' })).porta === 8000 && rodar.detect(mk('api', { 'main.py': '', 'requirements.txt': 'fastapi\n' })).comando === 'uvicorn main:app --reload' && rodar.detect(mk('vazio', { 'x.txt': '' })) === null;
  fs.rmSync(tmp, { recursive: true, force: true });
  r.ok = Object.values(r).every((v) => v === true);
  console.log(JSON.stringify(r));
  process.exit(r.ok ? 0 : 1);
})();
