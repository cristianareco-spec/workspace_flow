// Por dentro (0.43): o leitor de pastas. Projeto e repositório git de verdade, numa pasta temporária.
// Confere: o que é lido e o que nunca é aberto (.env, node_modules), progresso com conta de verdade, e a comparação com um
// commit (arquivo novo, apagado, mudado, fora do git, projeto dentro de uma subpasta, pasta sem git).
// Uso: node tests/por-dentro-leitor-0.43.cjs
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { ler, interessa } = require('../electron/sistema/leitor.cjs'), { lerLoja, escrito, guardado } = require('./apoio/loja.cjs');

let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-leitor-'));
const poe = (base, l) => { for (const [f, t] of Object.entries(l)) { const p = path.join(base, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); } };
const git = (base, ...a) => execFileSync('git', ['-c', 'user.name=Teste', '-c', 'user.email=teste@exemplo.com', '-c', 'commit.gpgsign=false', ...a], { cwd: base, encoding: 'utf8' }).trim();
const fios = (s) => s.fios.map((f) => `${f.de} -${f.tipo}-> ${f.para}`).sort();

const LOJA = {
  'package.json': JSON.stringify({ name: 'loja', dependencies: { next: '15', '@supabase/supabase-js': '2' } }),
  'lib/db.ts': "import { createClient } from '@supabase/supabase-js';\nexport const db = createClient(process.env.URL!, process.env.CHAVE!);",
  'app/pedidos/page.tsx': "export default function P() { return <button onClick={() => fetch('/api/pedidos', { method: 'POST' })}>Salvar</button>; }",
  'app/api/pedidos/route.ts': "import { db } from '@/lib/db';\nexport async function POST() { await db.from('pedidos').insert({}); return new Response(); }",
  'app/api/velha/route.ts': "import { db } from '@/lib/db';\nexport async function GET() { return Response.json(await db.from('antigos').select()); }",
  '.env': 'SENHA=abacaxi-secreto', '.env.local': 'SENHA=abacaxi-secreto', '.env.example': 'NEXT_PUBLIC_API_URL=https://api.loja.com',
  'node_modules/x/index.js': "fetch('/api/pedidos')", '.next/server/a.js': "fetch('/api/pedidos')", 'dados/grande.json': '{"a":1}', 'README.md': '# Loja',
};

(async () => {
  /* ---------- o que interessa ---------- */
  igual(['a.ts', 'a.tsx', 'b/c.vue', 'x.py', 'm.sql', 's.prisma', 'package.json', 'web/tsconfig.app.json', 'vercel.json', '.env.example'].filter((f) => !interessa(f)), [], 'arquivos que o leitor abre');
  igual(['.env', '.env.local', '.env.production', 'a.png', 'dados.json', 'README.md', 'a.lock', 'web/.env'].filter(interessa), [], 'arquivos que o leitor nunca abre');

  /* ---------- pasta sem git ---------- */
  const a = path.join(raiz, 'a'); poe(a, LOJA);
  const passos = [];
  const r = await ler(a, { avisa: (p) => passos.push(p) });
  igual(fios(r.sistema), ['api:GET /api/velha -le-> tabela:antigos', 'api:POST /api/pedidos -grava-> tabela:pedidos', 'tela:/pedidos -chama-> api:POST /api/pedidos'], 'pasta inteira');
  certo(!JSON.stringify(r).includes('abacaxi'), 'o .env de verdade não aparece em lugar nenhum');
  igual([r.arquivos, r.cortado, r.git, r.mudou], [6, false, null, null], 'quantos arquivos, sem corte e sem git');
  certo(r.ms > 0 && r.quando > 1e12, 'tempo e hora da leitura', [r.ms, r.quando]);
  // a assinatura: diz se o código ou o estilo mudou entre duas leituras, sem ninguém precisar ter visto a mudança acontecer
  {
    const z = path.join(raiz, 'assina'); poe(z, { ...LOJA, 'app/tela.css': '.a { color: red; }', 'app/tela.min.css': '.a{}', 'imagens/logo.svg': '<svg/>' });
    const s1 = (await ler(z, {})).assinatura, s2 = (await ler(z, {})).assinatura;
    certo(typeof s1 === 'string' && /^[0-9a-f]{20}$/.test(s1), 'a leitura traz a assinatura do código', s1);
    igual(s2, s1, 'ler de novo sem mudar nada: a mesma assinatura');
    fs.writeFileSync(path.join(z, 'README.md'), '# Outra coisa'); fs.writeFileSync(path.join(z, '.env'), 'SENHA=outra'); fs.writeFileSync(path.join(z, 'imagens/logo.svg'), '<svg></svg>'); fs.writeFileSync(path.join(z, 'app/tela.min.css'), '.b{}');
    igual((await ler(z, {})).assinatura, s1, 'o que o leitor não lê (texto solto, .env, imagem, estilo gerado) não muda a assinatura');
    fs.writeFileSync(path.join(z, 'app/pedidos/page.tsx'), LOJA['app/pedidos/page.tsx'].replace('Salvar', 'Gravar'));
    const s3 = (await ler(z, {})).assinatura; certo(s3 !== s1, 'mudou uma palavra numa tela: a assinatura é outra', [s1, s3]);
    fs.writeFileSync(path.join(z, 'app/tela.css'), '.a { color: blue; }');
    const s4 = (await ler(z, {})).assinatura; certo(s4 !== s3, 'mudou uma folha de estilo: a assinatura é outra', [s3, s4]);
    fs.writeFileSync(path.join(z, 'app/nova.css'), '.n {}');
    certo((await ler(z, {})).assinatura !== s4, 'entrou uma folha de estilo nova: a assinatura é outra');
    certo(!fs.readFileSync(path.join(z, '.env'), 'utf8').includes('abacaxi') && !JSON.stringify(await ler(z, {})).includes('SENHA'), 'e o .env continua sem ser aberto');
  }
  certo(passos.length > 1 && passos.every((p) => p.feito <= p.total && p.total > 0 && ['lendo', 'ligando'].includes(p.fase)), 'progresso com conta de verdade', passos.slice(0, 4));
  igual([passos.at(-1).fase, passos.at(-1).feito === passos.at(-1).total], ['ligando', true], 'o progresso termina no fim');
  await ler(a, { antes: 'HEAD' }).then(() => certo(false, 'comparar sem git avisa'), (e) => certo(/git/i.test(e.message), 'comparar sem git avisa', e.message));
  await ler(path.join(raiz, 'nada'), {}).then(() => certo(false, 'pasta que não existe'), (e) => certo(/Pasta não encontrada/.test(e.message), 'pasta que não existe', e.message));

  /* ---------- o que mudou desde o commit ---------- */
  const b = path.join(raiz, 'b'); poe(b, { ...LOJA, '.gitignore': 'node_modules\n.next\n.env\n.env.local\ngerado\n', 'gerado/g.ts': 'export const g = 1;' });
  git(b, 'init', '-q', '-b', 'main'); git(b, 'add', '-A'); git(b, 'commit', '-q', '-m', 'Primeira versão: loja no ar');
  const limpo = await ler(b, { antes: 'HEAD' });
  igual([limpo.mudou.arquivos, limpo.mudou.pecas, limpo.mudou.fios], [0, { entrou: [], saiu: [], mudou: [] }, { entrou: [], saiu: [] }], 'nada mudou');
  igual([limpo.git.ramo, limpo.git.commits.map((c) => c.titulo), limpo.git.base], ['main', ['Primeira versão: loja no ar'], null], 'ramo e commits para escolher');
  certo(/^[0-9a-f]{40}$/.test(limpo.git.commits[0].sha) && limpo.git.commits[0].quando > 1e12, 'commit com hora', limpo.git.commits[0]);

  fs.rmSync(path.join(b, 'app/api/velha'), { recursive: true });
  poe(b, {
    'app/api/pedidos/route.ts': "import { db } from '@/lib/db';\n\n\nexport async function POST() { await db.from('pedidos').insert({}); await db.from('avisos').insert({}); return new Response(); }",
    'app/clientes/page.tsx': "import { db } from '@/lib/db';\nexport default async function C() { const { data } = await db.from('clientes').select(); return <p>{data?.length}</p>; }",
  });
  const m = await ler(b, { antes: 'HEAD' });
  igual(m.mudou.arquivos, 3, 'três arquivos mudaram');
  igual([m.mudou.pecas.entrou.sort(), m.mudou.pecas.saiu], [['tabela:avisos', 'tabela:clientes', 'tela:/clientes'], ['api:GET /api/velha', 'tabela:antigos']], 'peças que entraram e saíram');
  igual([m.mudou.fios.entrou, m.mudou.fios.saiu].map((l) => l.map((f) => `${f.de} -${f.tipo}-> ${f.para}`).sort()), [['api:POST /api/pedidos -grava-> tabela:avisos', 'tela:/clientes -le-> tabela:clientes'], ['api:GET /api/velha -le-> tabela:antigos']], 'ligações que entraram e saíram');
  igual(m.mudou.antigas.map((p) => `${p.id} ${p.arquivo ?? ''}`), ['api:GET /api/velha app/api/velha/route.ts', 'tabela:antigos '], 'o que saiu continua com nome (tabela que só aparece no uso não tem arquivo)');
  certo(!m.sistema.pecas.some((p) => p.id === 'tabela:antigos'), 'o mapa mostra só o que existe agora');

  // preparado com git add, e depois um commit em cima: compara com o anterior pelo código do commit
  git(b, 'add', '-A'); igual((await ler(b, { antes: 'HEAD' })).mudou.pecas.entrou.length, 3, 'mudança já preparada (git add) também conta');
  git(b, 'commit', '-q', '-m', 'Tela de clientes'); const [novo, velho] = (await ler(b, {})).git.commits;
  igual([(await ler(b, { antes: 'HEAD' })).mudou.arquivos, (await ler(b, { antes: velho.sha })).mudou.arquivos, novo.titulo], [0, 3, 'Tela de clientes'], 'compara com um commit escolhido');
  git(b, 'checkout', '-q', '-b', 'novo-fluxo'); poe(b, { 'app/api/x/route.ts': 'export async function GET() { return new Response(); }' }); git(b, 'add', '-A'); git(b, 'commit', '-q', '-m', 'Mais uma API');
  const ramo = await ler(b, {}); igual([ramo.git.ramo, ramo.git.base], ['novo-fluxo', novo.sha], 'onde este ramo começou');
  for (const ruim of ['--output=/tmp/x', 'HEAD; rm -rf /', '../x', 'main']) await ler(b, { antes: ruim }).then(() => certo(false, `recusa "${ruim}"`), (e) => certo(/commit/i.test(e.message), `recusa "${ruim}"`, e.message));
  await ler(b, { antes: '0123456789abcdef0123456789abcdef01234567' }).then(() => certo(false, 'commit que não existe'), (e) => certo(/commit/i.test(e.message), 'commit que não existe', e.message));

  // uma tarefa de agente entrou: a lista é a história do projeto, sem os commits de dentro do ramo que entrou
  const hora = (min) => { process.env.GIT_COMMITTER_DATE = new Date(Date.now() + min * 60000).toISOString(); };
  hora(1); git(b, 'checkout', '-q', '-b', 'agente'); poe(b, { 'app/api/cupom/route.ts': 'export async function POST() { return new Response(); }' }); git(b, 'add', '-A'); git(b, 'commit', '-q', '-m', 'Cupom de desconto'); hora(2); git(b, 'checkout', '-q', 'novo-fluxo'); git(b, 'merge', '-q', '--no-ff', '-m', 'Juntar: Cupom de desconto', 'agente'); delete process.env.GIT_COMMITTER_DATE;
  const juntou = (await ler(b, {})).git.commits; igual(juntou.slice(0, 2).map((x) => x.titulo), ['Juntar: Cupom de desconto', 'Mais uma API'], 'o commit do agente não aparece como se fosse um ponto do projeto');
  igual((await ler(b, { antes: juntou[1].sha })).mudou.pecas.entrou, ['api:POST /api/cupom'], 'e o ponto anterior mostra o que entrou com ele');

  /* ---------- projeto dentro de uma subpasta do repositório, com acento e espaço ---------- */
  const c = path.join(raiz, 'c'), web = path.join(c, 'apps', 'minha loja');
  poe(web, LOJA); poe(c, { 'outro/a.ts': 'export const a = 1;', '.gitignore': '.env*\n!.env.example\nnode_modules\n.next\n' });
  git(c, 'init', '-q', '-b', 'main'); git(c, 'add', '-A'); git(c, 'commit', '-q', '-m', 'um');
  poe(web, { 'app/relatório do mês/page.tsx': 'export default function R() { return <p>oi</p>; }' }); fs.rmSync(path.join(web, 'app/api/velha'), { recursive: true }); poe(c, { 'outro/a.ts': 'export const a = 2;' });
  const s = await ler(web, { antes: 'HEAD' });
  igual([s.mudou.arquivos, s.mudou.pecas.entrou, s.mudou.pecas.saiu], [2, ['tela:/relatório do mês'], ['api:GET /api/velha', 'tabela:antigos']], 'subpasta: só o que é dela conta');

  /* ---------- a cópia em que um agente trabalha (git worktree, como a Frota cria) ---------- */
  const l = path.join(raiz, 'loja'), copia = path.join(raiz, 'copias', 'pix'); poe(l, LOJA); poe(l, { '.gitignore': '.env*\n!.env.example\nnode_modules\n.next\n' });
  git(l, 'init', '-q', '-b', 'main'); git(l, 'add', '-A'); git(l, 'commit', '-q', '-m', 'um'); const saiu = git(l, 'rev-parse', 'HEAD'); git(l, 'worktree', 'add', '-q', '-b', 'pix', copia, saiu);
  const zero = await ler(copia, { antes: saiu }); igual([zero.git.ramo, zero.mudou.arquivos, zero.mudou.fios.entrou.length], ['pix', 0, 0], 'cópia recém-criada: lê o projeto e nada mudou');
  poe(copia, { 'app/api/pix/route.ts': "import { db } from '@/lib/db';\nexport async function POST() { await db.from('pagamentos').insert({}); return new Response(); }" }); git(copia, 'add', '-A'); git(copia, 'commit', '-q', '-m', 'Pix'); // metade com commit
  poe(copia, { 'app/pedidos/page.tsx': "export default function P() { return <button onClick={() => fetch('/api/pix', { method: 'POST' })}>Pix</button>; }" }); // metade sem
  const ag = (await ler(copia, { antes: saiu })).mudou;
  igual([ag.arquivos, ag.fios.entrou.map((f) => `${f.de} -${f.tipo}-> ${f.para}`).sort(), ag.fios.saiu.map((f) => `${f.de} -${f.tipo}-> ${f.para}`)], [2, ['api:POST /api/pix -grava-> tabela:pagamentos', 'tela:/pedidos -chama-> api:POST /api/pix'], ['tela:/pedidos -chama-> api:POST /api/pedidos']], 'o que o agente mudou no funcionamento, com e sem commit');
  igual([git(l, 'status', '--short'), (await ler(l, { antes: 'HEAD' })).mudou.arquivos], ['', 0], 'o projeto de onde a cópia saiu continua igual');

  /* ---------- atalho para fora da pasta e pasta enorme ---------- */
  const d = path.join(raiz, 'd'); poe(d, { 'package.json': '{"dependencies":{"next":"15"}}', 'app/page.tsx': 'export default function P() { return null; }' });
  poe(path.join(raiz, 'segredo'), { 'app/fora/page.tsx': 'export default function F() { return null; }' });
  try { fs.symlinkSync(path.join(raiz, 'segredo', 'app', 'fora'), path.join(d, 'app', 'fora')); } catch { /* sem permissão para atalho */ }
  igual((await ler(d, {})).sistema.pecas.map((p) => p.id), ['tela:/'], 'atalho para fora da pasta não é seguido');
  const cort = await ler(b, { maxArquivos: 3 }); igual([cort.cortado, cort.arquivos <= 3], [true, true], 'pasta grande demais: lê até o limite e avisa');

  /* ---------- a configuração que diz o endereço do projeto: é lida, e só ela, entre os *.config.* ---------- */
  igual(['vite.config.ts', 'next.config.mjs', 'svelte.config.js', 'nuxt.config.ts', 'vue.config.js', 'react-router.config.ts', 'web/vite.config.ts', 'apps/web/next.config.js', 'apps/web/cliente/vite.config.ts'].filter((f) => !interessa(f)), [], 'as configurações que dizem o endereço do projeto são lidas, na pasta do app em que estiverem');
  igual(['tailwind.config.js', 'postcss.config.cjs', 'eslint.config.mjs', 'vitest.config.ts', 'playwright.config.ts', 'node_modules/x/vite.config.js', '.cache/vite.config.js', 'tests/vite.config.ts', 'dist/vite.config.js'].filter(interessa), [], 'as outras configurações continuam de fora');
  {
    const v = path.join(raiz, 'vite'), cfg = (base) => `import { defineConfig } from 'vite';\nexport default defineConfig({ base: '${base}', plugins: [] });`;
    poe(v, { 'package.json': JSON.stringify({ dependencies: { react: '19', 'react-router-dom': '7', vite: '6' } }), 'vite.config.ts': cfg('/loja/'), 'src/main.tsx': "import { BrowserRouter, Routes, Route } from 'react-router-dom';\nimport A from './A';\nexport const App = () => <BrowserRouter basename={import.meta.env.BASE_URL}><Routes><Route path=\"/clientes\" element={<A />} /></Routes></BrowserRouter>;", 'src/A.tsx': 'export default function A() { return <h1>A</h1>; }' });
    const um = await ler(v, {});
    igual([um.sistema.comeco, um.sistema.pecas.filter((x) => x.tipo === 'tela').map((x) => x.id)], ['/loja', ['tela:/clientes']], 'o leitor devolve o começo do endereço junto com as telas');
    poe(v, { 'vite.config.ts': cfg('/outra/') }); const dois = await ler(v, {});
    igual([dois.sistema.comeco, dois.assinatura !== um.assinatura], ['/outra', true], 'mudar o começo muda a assinatura: os retratos antigos deixam de valer');
  }

  /* ---------- páginas .html: lidas depois do código, sem tirar o código da leitura, e nunca as de pasta gerada ---------- */
  igual(['index.html', 'public/sobre.html', 'docs/guia.htm'].filter((f) => !interessa(f)), [], 'as páginas de um site são lidas');
  igual(['htmlcov/index.html', 'storybook-static/iframe.html', '_site/a.html', 'coverage/lcov-report/x.html', 'playwright-report/index.html', 'templates/base.html', 'tests/fixtures/a.html', 'tmp/b.html'].filter(interessa), [], 'as de pasta gerada, de modelo e de teste nem são abertas');
  {
    const g = path.join(raiz, 'grande'), pag = (t) => `<!doctype html><html><head><title>${t}</title></head><body>${'<p>texto</p>'.repeat(200)}</body></html>`, telas = (r) => r.sistema.pecas.filter((x) => x.tipo === 'tela').map((x) => x.id).sort();
    poe(g, { 'package.json': JSON.stringify({ dependencies: { next: '15' } }), 'app/page.tsx': 'export default function P() { return <h1>oi</h1>; }', 'app/pedidos/page.tsx': 'export default function P() { return <h1>pedidos</h1>; }', 'lib/a.ts': 'export const a = 1;' });
    for (let i = 0; i < 40; i++) poe(g, { [`aa-manual/pagina-${i}.html`]: pag(`Manual ${i}`) }); // 40 páginas de 2,5 KB, antes do código no alfabeto
    const r = await ler(g, { maxBytes: 50_000 });
    igual([telas(r), r.cortado, r.arquivos], [['tela:/', 'tela:/pedidos'], false, 44], 'o código é lido antes das páginas: um manual em .html, mesmo vindo antes no alfabeto, não tira o código da leitura');
    const c = await ler(g, { maxBytesPaginas: 30_000 });
    igual([telas(c), c.cortado, c.arquivos < 44], [['tela:/', 'tela:/pedidos'], false, true], 'as páginas têm um teto só delas: passou dele, o código continua inteiro, e a leitura não diz que faltou projeto');
    const h = path.join(raiz, 'so-paginas'); poe(h, { 'index.html': pag('Início') }); for (let i = 0; i < 40; i++) poe(h, { [`pagina-${i}.html`]: pag(`Página ${i}`) });
    const inteiro = await ler(h), parte = await ler(h, { maxBytesPaginas: 30_000 });
    igual([inteiro.cortado, telas(inteiro).length, parte.cortado, telas(parte).length < 41], [false, 41, true, true], 'num site só de páginas, passar do teto delas é ler uma parte do projeto, e a leitura avisa');
    // quando o peso das páginas passa do teto, ficam as mais perto da raiz: a de entrada nunca é a que sobra
    const bl = path.join(raiz, 'com-blog'); poe(bl, { 'index.html': pag('Início'), 'sobre.html': pag('Sobre') }); for (let i = 1; i <= 24; i++) poe(bl, { [`blog/p${String(i).padStart(2, '0')}.html`]: pag(`Post ${i}`) });
    const blog = await ler(bl, { maxBytesPaginas: 30_000 });
    igual([telas(blog).includes('tela:/'), telas(blog).includes('tela:/sobre.html'), telas(blog).length < 26, blog.cortado], [true, true, true, true], 'passou do teto das páginas: ficam as mais perto da raiz (a de entrada e as vizinhas), e as do fundo é que sobram');
    // páginas que sobram de um manual gerado não são "uma parte do projeto": nenhuma página lida de lá virou tela
    const sphinx = (t) => `<!doctype html><html><head><meta name="generator" content="Sphinx 7.2"><title>${t}</title></head><body><p>manual</p></body></html>`;
    const mn = path.join(raiz, 'com-manual'); poe(mn, { 'index.html': pag('Início'), 'contato.html': pag('Contato') }); for (let i = 0; i < 605; i++) poe(mn, { [`manual/cap-${i}.html`]: sphinx(`Capítulo ${i}`) });
    const manual = await ler(mn);
    igual([telas(manual), manual.cortado], [['tela:/', 'tela:/contato.html'], false], 'um site de duas páginas ao lado de um manual gerado com centenas: a leitura está inteira, e não diz que faltou projeto');
    // já as que sobram de uma pasta de onde saíram telas fazem falta
    const mt = path.join(raiz, 'com-muitas'); poe(mt, { 'index.html': pag('Início') }); for (let i = 0; i < 605; i++) poe(mt, { [`artigos/a-${i}.html`]: `<!doctype html><html><head><title>Artigo ${i}</title></head><body><p>texto</p></body></html>` });
    const muitas = await ler(mt);
    igual([telas(muitas).includes('tela:/'), muitas.cortado], [true, true], 'num site com mais páginas do que o trama lê, a leitura avisa que é uma parte');
    { // as pastas se revezam: um manual enorme, antes no alfabeto e na mesma altura, não toma o lugar do site da pasta vizinha
      const v = path.join(raiz, 'site-e-manual'); poe(v, { 'web/index.html': pag('Painel'), 'web/config.html': pag('Configuração') });
      for (let i = 0; i < 700; i++) poe(v, { [`doc/a${i}.html`]: `<!doctype html><html><head><meta name="generator" content="Doxygen 1.9"/><title>Classe ${i}</title></head><body>x</body></html>` });
      const r = await ler(v, {});
      igual([telas(r).some((x) => /config\.html$/.test(x)), telas(r).length], [true, 2], 'um manual gerado com 700 páginas na pasta ao lado: as telas do site continuam lidas');
    }
  }

  /* ---------- o exemplo da versão web é o que o leitor acha hoje ---------- */
  igual(escrito(await lerLoja()) === guardado(), true, 'o exemplo guardado está em dia (senão: node tests/apoio/loja.cjs --grava)');
})().catch((e) => { erros.push(`ERRO: ${e.stack}`); }).finally(() => {
  fs.rmSync(raiz, { recursive: true, force: true });
  for (const e of erros) console.log(e);
  console.log(`por-dentro-leitor: ${n} ok, ${erros.length} falha(s)`.replace(/^(\S+ )(\d+)/, (_x, a, t) => `${a}${+t - erros.length}`));
  process.exit(erros.length ? 1 : 0);
});
