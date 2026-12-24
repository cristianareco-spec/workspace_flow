// Telas do projeto (0.43, parte 2 do Editor de telas): as regras puras (src/data/telasProjeto.ts), alimentadas pelo leitor de
// verdade (electron/sistema.cjs). Confere: quais telas viram cartão e em que ordem, para onde cada uma leva, o endereço de
// cada uma (com e sem pedaço que muda), o lugar dos cartões e dos fios, e as páginas de um site sem framework.
// Uso: node --experimental-strip-types --no-warnings tests/telas-projeto-0.43.mjs
import { createRequire } from 'node:module';
import * as P from '../src/data/porDentro.ts';
import * as T from '../src/data/telasProjeto.ts';
import { enderecoDe as doTerminal, ultimaRodada } from '../src/data/telas/gente.ts';
const exige = createRequire(import.meta.url), { analisar } = exige('../electron/sistema.cjs');
const { daConfig } = exige('../electron/sistema/comeco.cjs');
let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const le = (o) => P.indice(analisar(new Map(Object.entries(o).filter(([, t]) => t !== undefined))));

/* ---------- um projeto Next: telas, menu, endereço com código ---------- */
const NEXT = {
  'package.json': JSON.stringify({ name: 'loja', dependencies: { next: '15', react: '19', '@supabase/supabase-js': '2' } }),
  'lib/db.ts': "import { createClient } from '@supabase/supabase-js';\nexport const db = createClient('a', 'b');",
  'app/layout.tsx': "export default function L({ children }) { return <html><body><nav><a href=\"/\">Início</a><a href=\"/clientes\">Clientes</a></nav>{children}</body></html>; }",
  'app/page.tsx': "import Link from 'next/link';\nexport default function Inicio() { return <main><h1>Início</h1><Link href=\"/pedidos/12\">Pedido</Link><Link href=\"/entrar\">Entrar</Link></main>; }",
  'app/entrar/page.tsx': "'use client';\nimport { useRouter } from 'next/navigation';\nexport default function Entrar() { const r = useRouter(); return <form onSubmit={() => r.push('/')}><button>Entrar</button></form>; }",
  'app/clientes/page.tsx': "import { db } from '../../lib/db';\nexport default async function Clientes() { const { data } = await db.from('clientes').select('*'); return <h1>Clientes {data?.length}</h1>; }",
  'app/pedidos/[id]/page.tsx': "export default function Pedido() { return <h1>Pedido</h1>; }",
  'app/docs/[[...partes]]/page.tsx': "export default function Docs() { return <h1>Docs</h1>; }",
  'app/(painel)/relatorio/page.tsx': "export default function R() { return <h1>Relatório</h1>; }",
};
{
  const ix = le(NEXT), m = T.telasDe(ix), nomes = m.telas.map((t) => t.rota);
  igual(nomes[0], '/', 'a primeira é a tela de entrada do site');
  igual([...nomes].sort(), ['/', '/clientes', '/docs/[[...partes]]', '/entrar', '/pedidos/[id]', '/relatorio'].sort(), 'toda tela do projeto vira um cartão, e a moldura não');
  igual(m.resto, 0, 'nada ficou de fora');
  const de = (r) => m.telas.find((t) => t.rota === r);
  igual(de('/').leva.map((x) => x.para).sort(), ['tela:/entrar', 'tela:/pedidos/[id]'], 'o Início leva ao pedido e ao Entrar');
  igual(de('/entrar').leva, [{ para: 'tela:/', quando: 'Ao enviar “Entrar”' }], 'o Entrar leva ao Início, e diz quando');
  certo(de('/').leva.every((x) => x.quando === ''), 'um link comum não ganha um "quando" inventado', de('/').leva);
  certo(de('/').noMenu && de('/clientes').noMenu && !de('/entrar').noMenu, 'o que está no menu de todas as telas é marcado', m.telas.map((t) => [t.rota, t.noMenu]));
  igual(de('/pedidos/[id]').pedacos, ['id'], 'o pedaço que muda no endereço tem nome');
  igual(de('/docs/[[...partes]]').pedacos, ['partes'], 'o resto do endereço também');
  igual(de('/clientes').pedacos, [], 'endereço fixo não tem pedaço que muda');
  igual(de('/clientes').tabelas, 1, 'conta em quantos dados a tela mexe');
  igual(de('/relatorio').arquivo, 'app/(painel)/relatorio/page.tsx', 'guarda o arquivo de cada tela');
  // depois da entrada vem quem ela abre, e só então o resto, em ordem de endereço
  const i = (r) => nomes.indexOf(r);
  certo(i('/entrar') < i('/clientes') && i('/pedidos/[id]') < i('/clientes'), 'as telas ligadas à entrada ficam perto dela', nomes);
  igual(T.contagem(m), '6 telas', 'a contagem em palavras');
  // o exemplo de um pedaço que muda sai de um link que o próprio código escreve
  igual(T.exemplosDe(ix, de('/pedidos/[id]')), { id: '12' }, 'o link "/pedidos/12" dá o exemplo do código do pedido');
  igual(T.exemplosDe(ix, de('/clientes')), {}, 'endereço fixo não precisa de exemplo');
  igual(T.exemplosDe(ix, de('/docs/[[...partes]]')), {}, 'sem link escrito no código, não inventa exemplo');
  igual(T.enderecoDaTela('http://localhost:3000', '/pedidos/[id]', T.exemplosDe(ix, de('/pedidos/[id]'))), 'http://localhost:3000/pedidos/12', 'e com ele a tela ganha endereço');
}
{
  // exemplos em outros jeitos de escrever o endereço
  const ix = le({
    'package.json': JSON.stringify({ name: 'app', dependencies: { react: '19', 'react-router-dom': '7' } }),
    'src/main.tsx': "import { createBrowserRouter, Link } from 'react-router-dom';\nimport Home from './Home';\nimport Perfil from './Perfil';\nimport Doc from './Doc';\nimport Loja from './Loja';\nexport const r = createBrowserRouter([{ path: '/', element: <Home /> }, { path: '/perfil/:nome', element: <Perfil /> }, { path: '/docs/*', element: <Doc /> }, { path: '/loja/:secao/:item', element: <Loja /> }]);",
    'src/Home.tsx': "import { Link } from 'react-router-dom';\nexport default function Home({ u }) { return <main>\n<Link to={`/perfil/${u.nome}`}>Meu perfil</Link>\n<Link to=\"/perfil/ana%20lima?aba=fotos#topo\">Ana</Link>\n<Link to='/docs/guia/primeiros-passos'>Guia</Link>\n<Link to=\"/loja/roupas\">Roupas</Link>\n<Link to=\"/loja/roupas/camisa-azul\">Camisa</Link>\n</main>; }",
    'src/Perfil.tsx': 'export default function Perfil() { return <h1>Perfil</h1>; }', 'src/Doc.tsx': 'export default function Doc() { return <h1>Doc</h1>; }', 'src/Loja.tsx': 'export default function Loja() { return <h1>Loja</h1>; }',
  }), m = T.telasDe(ix), de = (r) => m.telas.find((t) => t.rota === r);
  igual(T.exemplosDe(ix, de('/perfil/:nome')), { nome: 'ana lima' }, 'pula o link montado com variável e usa o que está escrito por inteiro, sem o que vem depois de ? e #');
  igual(de('/docs')?.pedacos, [], 'o asterisco do React Router não entra no endereço: a tela abre em /docs');
  igual(T.exemplosDe(ix, de('/loja/:secao/:item')), { secao: 'roupas', item: 'camisa-azul' }, 'dois pedaços: só serve o link que preenche os dois');
  const nx = le({ ...NEXT, 'app/docs/[[...partes]]/page.tsx': undefined, 'app/docs/[...partes]/page.tsx': 'export default function Docs() { return <h1>Docs</h1>; }', 'app/page.tsx': "import Link from 'next/link';\nexport default function Inicio() { return <main><Link href=\"/docs/guia/primeiros-passos\">Guia</Link></main>; }" });
  const doc = T.telasDe(nx).telas.find((t) => t.rota === '/docs/[...partes]');
  igual(doc && T.exemplosDe(nx, doc), { partes: 'guia/primeiros-passos' }, 'o resto do endereço pega todos os níveis');
  igual(doc && T.enderecoDaTela('http://localhost:3000', doc.rota, T.exemplosDe(nx, doc)), 'http://localhost:3000/docs/guia/primeiros-passos', 'e monta o endereço com eles');
}

/* ---------- endereços ---------- */
igual(T.pedacosDe('/perfil/:nome'), ['nome'], 'pedaço do React Router');
igual(T.pedacosDe('/a/$id/b/*'), ['id', 'resto'], 'pedaço do Remix e o asterisco');
igual(T.pedacosDe('/loja/{slug}'), ['slug'], 'pedaço entre chaves');
igual(T.pedacosDe('/sobre.html'), [], 'página comum');
igual(T.enderecoDaTela('http://localhost:5173/qualquer?x=1', '/clientes'), 'http://localhost:5173/clientes', 'o endereço de uma tela fixa');
igual(T.enderecoDaTela('http://localhost:3000/', '/'), 'http://localhost:3000/', 'a entrada');
igual(T.enderecoDaTela('http://localhost:3000/', '/contato/'), 'http://localhost:3000/contato/', 'mantém a barra do fim');
igual(T.enderecoDaTela('http://localhost:3000/', '/pedidos/[id]'), '', 'sem exemplo, a tela com código não tem endereço');
igual(T.enderecoDaTela('http://localhost:3000/', '/pedidos/[id]', { id: 'A 12' }), 'http://localhost:3000/pedidos/A%2012', 'com exemplo, tem');
igual(T.enderecoDaTela('http://localhost:3000/', '/docs/[[...partes]]'), 'http://localhost:3000/docs', 'o resto que pode faltar some do endereço');
igual(T.enderecoDaTela('http://localhost:3000/', '/docs/[...partes]', { partes: 'guia/começo' }), 'http://localhost:3000/docs/guia/come%C3%A7o', 'o resto aceita mais de um nível');

/* ---------- o projeto servido num caminho: /loja/clientes, e não /clientes ---------- */
igual(T.enderecoDaTela('http://localhost:5173/', '/clientes', {}, '/loja'), 'http://localhost:5173/loja/clientes', 'com o começo do endereço, a tela fica depois dele');
igual(T.enderecoDaTela('http://localhost:5173', '/', {}, '/loja'), 'http://localhost:5173/loja/', 'e a entrada é o próprio começo');
igual(T.enderecoDaTela('http://localhost:3000/outra/coisa?x=1', '/pedidos/[id]', { id: '12' }, '/docs'), 'http://localhost:3000/docs/pedidos/12', 'o começo vem da configuração do projeto, nunca do endereço que o terminal imprimiu');
igual(T.enderecoDe('http://localhost:5173', { rota: '/clientes', solta: false }, {}, '/loja'), 'http://localhost:5173/loja/clientes', 'o endereço do cartão leva o começo');
igual(T.enderecoDe('http://localhost:5173', { rota: '/clientes', solta: true }, {}, '/loja'), '', 'a tela sem endereço continua sem');
igual([T.comecoDe({ comeco: '/loja' }), T.comecoDe({ comeco: '/loja/' }), T.comecoDe({ comeco: '/a/b-c/d.e' }), T.comecoDe({}), T.comecoDe(undefined)], ['/loja', '/loja', '/a/b-c/d.e', '', ''], 'o começo, sem a barra do fim');
igual(['//fora.com', '/a/../b', '/..', '/.', 'http://x', '/a b', '/a?x', '/a#b', 'loja', '/', '', 12, null, `/${'a'.repeat(90)}`, '/a\\b', '/%2e%2e'].map((c) => T.comecoDe({ comeco: c })).filter(Boolean), [], 'um começo que não é só pasta não vale');
igual([T.semComeco(T.rotaDe('http://localhost:5173/loja/clientes?x=1'), '/loja'), T.semComeco(T.rotaDe('http://localhost:5173/loja'), '/loja'), T.semComeco(T.rotaDe('http://localhost:5173/loja/'), '/loja'), T.semComeco(T.rotaDe('http://localhost:5173/lojas/x'), '/loja'), T.semComeco(T.rotaDe('http://localhost:5173/x'), '')], ['/clientes', '/', '/', '/lojas/x', '/x'], 'o caminho de dentro do projeto, sem o começo');
igual(['/loja/sair', '/loja/conta/logout', '/auth/logout/', '/logout/clientes'].map((u) => T.encerraSessao(T.rotaDe(`http://localhost:5173${u}`))), [true, true, true, true], 'a palavra de sair em qualquer pedaço do endereço, com o começo do projeto junto, é tela de sair');
igual(T.encerraSessao(T.rotaDe('http://localhost:5173/loja/clientes')), false, 'e as outras telas do mesmo projeto não são');
{ // o começo do endereço: quem decide é quem monta o endereço da tela (o roteador, ou o framework da pasta), e só vale texto fixo
  const PAG = { 'src/A.tsx': 'export default function A() { return <h1>A</h1>; }' }, deps = (d) => JSON.stringify({ dependencies: d });
  const SEGUE = ' basename={import.meta.env.BASE_URL}';
  const rr = (roteador, config, mais = {}) => ({ 'package.json': deps({ react: '19', 'react-router-dom': '7', vite: '6' }), ...(config === undefined ? {} : { 'vite.config.ts': `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({ ${config} plugins: [react()] });` }), 'src/main.tsx': `import { BrowserRouter, Routes, Route } from 'react-router-dom';\nimport A from './A';\nexport const App = () => <BrowserRouter${roteador}><Routes><Route path="/clientes" element={<A />} /></Routes></BrowserRouter>;`, ...PAG, ...mais });
  const c = (o) => { const ix = le(o); return [T.comecoDe(ix.s), T.telasDe(ix).telas.map((t) => t.rota).join(' ')]; }, so = (o) => c(o)[0];
  const em = (pasta, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`${pasta}/${k}`, v]));
  // o roteador que segue o empacotador: o começo é o `base` do Vite
  igual(c(rr(SEGUE, "base: '/loja/',")), ['/loja', '/clientes'], 'Vite: o roteador segue o empacotador, o começo vem de base, e as telas continuam as mesmas');
  igual(so(rr(" basename={import.meta.env.BASE_URL.replace(/\\/$/, '')}", "base: '/loja/',")), '/loja', 'seguir o empacotador tirando a barra do fim dá no mesmo');
  igual(so(rr(SEGUE, undefined)), '', 'o roteador segue o empacotador, e ele não tem configuração: raiz');
  igual(so(rr(SEGUE, "base: './',")), '', 'Vite: base relativa não é começo');
  igual(so(rr(SEGUE, "base: '/',")), '', 'Vite: a raiz não é começo');
  igual(so(rr(SEGUE, "base: process.env.BASE ?? '/loja/',")), '', 'Vite: o que vem de uma variável só se sabe com o projeto rodando');
  igual(so(rr(SEGUE, "base: '/loja/' + nome,")), '', 'Vite: texto montado não vale');
  igual(so(rr(SEGUE, 'base: `/${nome}/`,')), '', 'Vite: crase com variável não vale');
  igual(so(rr(SEGUE, "build: { base: '/x/' }, server: { base: '/y/' },")), '', 'Vite: base dentro de outra chave não é a do projeto');
  igual(so(rr(SEGUE, "// base: '/velho/',\n")), '', 'o que está num comentário não conta');
  igual(so(rr(SEGUE, '', { 'vite.config.ts': "import { defineConfig } from 'vite';\nimport { VitePWA } from 'vite-plugin-pwa';\nexport default defineConfig({ plugins: [VitePWA({ base: '/pwa/' })] });" })), '', 'Vite: a opção de um plugin não é a do projeto');
  igual(so(rr(SEGUE, '', { 'vite.config.ts': "import { defineConfig } from 'vite';\nexport default defineConfig(({ mode }) => ({ base: '/loja/', plugins: [] }));" })), '/loja', 'Vite: configuração escrita como função');
  igual(so(rr(SEGUE, '', { 'vite.config.ts': "const config = { base: '/loja/' };\nmodule.exports = config;" })), '/loja', 'Vite: configuração guardada num nome');
  igual(so(rr(SEGUE, "base: '/a/../b/',")), '', 'um começo com ponto-ponto não vale');
  // a configuração lida sozinha: tudo o que ela pode responder tem de ser o mesmo texto fixo
  const cfg = (arq, src) => daConfig(arq, src), V = 'vite.config.ts';
  igual([
    cfg(V, "export default defineConfig(({ mode }) => { if (mode === 'production') return { base: '/prod/' }; return { base: '/dev/' }; });"),
    cfg(V, "export default defineConfig(({ command }) => { if (command === 'build') return { base: '/meu-repo/' }; return {}; });"),
    cfg(V, "export default defineConfig(({ mode }) => { switch (mode) { case 'a': return { base: '/a/' }; default: return { base: '/b/' }; } });"),
    cfg(V, "export default defineConfig(({ mode }) => { try { return { base: '/a/' }; } catch { return { base: '/b/' }; } });"),
    cfg(V, "export default defineConfig(({ mode }) => { if (mode === 'x') return; return { base: '/a/' }; });"),
    cfg(V, "export default cond ? { base: '/a/' } : { base: '/a/' };"),
  ], ['', '', '', '', '', ''], 'configuração com mais de uma resposta possível (um "se" com dois valores, base só na hora de construir): sem começo');
  igual([
    cfg(V, "const comum = { base: '/comum/' };\nexport default { ...comum, base: process.env.BASE };"),
    cfg(V, "export default defineConfig({ base: '/a/', ...resto });"),
    cfg(V, "export default defineConfig({ base: '/a/', [chave]: '/b/' });"),
    cfg(V, "export default { base: '/a/', base: '/b/' };"),
    cfg(V, "const base = '/a/';\nexport default { base };"),
    cfg(V, "export default { get base() { return '/a/'; } };"),
    cfg(V, "export default mergeConfig(comum, { base: '/a/' });"),
    cfg(V, "const c = { base: '/a/' };\nc.base = '/b/';\nexport default c;"),
    cfg(V, "let c = { base: '/a/' };\nc = { base: '/b/' };\nexport default c;"),
    cfg(V, "const c = { base: '/a/' };\nObject.assign(c, outra);\nexport default c;"),
    cfg(V, "export default { base: '/a/' };\nexport default { base: '/b/' };"),
    cfg('next.config.mjs', "const prod = process.env.NODE_ENV === 'production';\nexport default { ...(prod ? { basePath: '/repo' } : {}) };"),
    cfg('next.config.js', "module.exports = { basePath: '/a' };\nmodule.exports.basePath = '/b';"),
  ], Array(13).fill(''), 'o valor que pode ser trocado depois (objeto espalhado por cima, chave repetida, atalho, nome mexido) não é texto fixo');
  igual([
    cfg(V, "const pwa = { base: '/pwa/', scope: '/pwa/' };\nexport default defineConfig({ plugins: [VitePWA(pwa)] });"),
    cfg(V, "function cdn() { return { base: '/cdn/' }; }\nexport default defineConfig({ plugins: [] });"),
    cfg(V, "type Alvo = { base: '/tipo/' };\nexport default defineConfig({ plugins: [] });"),
    cfg(V, "function f(o = { base: '/def/' }) { return o; }\nexport default defineConfig({ plugins: [] });"),
    cfg(V, "export default defineConfig(() => { const outra = () => { return { base: '/de-dentro/' }; }; return { plugins: [outra()] }; });"),
    cfg('nuxt.config.ts', "export default defineNuxtConfig({ $production: { app: { baseURL: '/prod/' } } });"),
    cfg('next.config.js', "module.exports = { images: { basePath: '/img' }, async rewrites() { return [{ basePath: '/x' }]; } };"),
  ], Array(7).fill(''), 'um objeto que não é a configuração (opções de plugin, função de apoio, tipo, valor de dentro de outra chave) não diz o começo');
  igual([
    cfg(V, "export default defineConfig({ ...comum, base: '/loja/' });"),
    cfg(V, "export default defineConfig(async ({ mode }) => {\n  const env = loadEnv(mode, process.cwd());\n  if (env.X) { console.log(env.X); }\n  return { base: '/loja/', plugins: [] };\n});"),
    cfg(V, "export default defineConfig(({ mode }) => { if (mode === 'x') { return { base: '/loja/', a: 1 }; } else { return { base: '/loja/' }; } });"),
    cfg(V, "export default { 'base': \"/loja/\" } satisfies UserConfig;"),
    cfg(V, "function config() { return { base: '/loja/' }; }\nexport default config;"),
    cfg('next.config.js', "const withBA = require('@next/bundle-analyzer')({ enabled: true });\nconst nextConfig = { basePath: '/loja' };\nmodule.exports = withBA(nextConfig);"),
    cfg('next.config.js', "module.exports = withA({ enabled: true })({ basePath: '/loja' });"),
    cfg('next.config.ts', "const nextConfig: NextConfig = { basePath: '/loja' };\nexport default withSentryConfig(nextConfig, { silent: true });"),
  ], Array(8).fill('/loja'), 'e os jeitos comuns de escrever a configuração continuam lidos: função, nome, embrulho, chave entre aspas');
  igual([
    cfg(V, "export default defineConfig(({ command }) => {\n  switch (command) {\n    case 'serve': {\n      return { base: '/' };\n    }\n    default:\n      return { base: '/repo/' };\n  }\n});"),
    cfg('next.config.js', "module.exports = (phase) => {\n  switch (phase) {\n    case PHASE_DEVELOPMENT_SERVER: {\n      return {};\n    }\n    default:\n      return { basePath: '/prod' };\n  }\n};"),
    cfg(V, "export default defineConfig(({ command }) => { dev: { if (command === 'serve') return {}; } return { base: '/repo/' }; });"),
    cfg(V, "export default defineConfig(() => {\n  return\n  { base: '/a/' }\n});"),
  ], Array(4).fill(''), 'o bloco de um "case" conta como o de um "se", e um "return" sozinho na linha não devolve nada');
  igual([
    cfg(V, "function comAmbiente(c) { return { ...c, base: process.env.BASE ?? '/' }; }\nexport default comAmbiente({ base: '/repo/' });"),
    cfg(V, "const config = { base: '/repo/' };\nif (process.env.DEV) delete config.base;\nexport default config;"),
    cfg(V, "const config = { base: '/repo/' };\nconst outra = config;\noutra.base = '/';\nexport default config;"),
    cfg(V, "const config = { base: '/repo/' };\nObject.defineProperty(config, 'base', { value: '/' });\nexport default config;"),
    cfg('next.config.js', "module.exports = { basePath: '/a' };\nmodule['exports'] = { basePath: '/b' };"),
    cfg('svelte.config.js', "const config = { kit: { paths: { base: '/docs' } } };\nconst p = config.kit.paths;\np.base = process.env.BASE;\nexport default config;"),
    cfg('nuxt.config.ts', "const c = { app: { baseURL: '/docs/' } };\nconst a = c.app;\na['baseURL'] = '/';\nexport default defineNuxtConfig(c);"),
    cfg(V, "export default { base: '/a/', 'b\\u0061se': '/b/' };"),
  ], Array(8).fill(''), 'a mesma chave escrita em outro ponto do arquivo pode trocar o valor: o trama não adivinha');
  igual([
    cfg('next.config.js', "const nextConfig = { basePath: '/loja', async redirects() { return [{ source: '/', destination: '/loja', basePath: false, permanent: false }]; }, webpack(config) { return config; } };\nmodule.exports = nextConfig;"),
    cfg(V, "export default defineConfig({ base: '/loja/', plugins: [VitePWA({ base: '/loja/' })], server: { open: true } });"),
    cfg(V, "const config = { base: '/loja/' };\nconst junta = (base: string, x: string) => base + x;\nconsole.log(config.base);\nexport default config;"),
    cfg(V, "const comPadrao = (c) => ({ plugins: [react()], ...c });\nexport default comPadrao({ base: '/loja/' });"),
    cfg(V, "export default defineConfig(({ command }) => {\n  switch (command) {\n    case 'serve': {\n      return { base: '/loja/', server: {} };\n    }\n    default: {\n      return { base: '/loja/' };\n    }\n  }\n});"),
  ], Array(5).fill('/loja'), 'e a chave só lida, ou escrita dentro da própria configuração, não atrapalha');
  igual([
    cfg(V, "const opcoes: Partial<VitePWAOptions> = { mode: 'development', base: '/loja/', manifest: {} };\nexport default defineConfig({ base: '/loja/', plugins: [VitePWA(opcoes)] });"),
    cfg(V, "const opcoes = { scope: '/', base: '/' };\nexport default defineConfig({ base: '/loja/', plugins: [VitePWA(opcoes)] });"),
    cfg(V, "function versao() { let alvo = ''; return { name: 'v', configResolved(config) { const { base: raiz, build: { outDir }, ...resto } = config; alvo = raiz + outDir; } }; }\nexport default defineConfig({ base: '/loja/', plugins: [versao()] });"),
    cfg(V, "const camadas = ['base', 'components'];\nexport default defineConfig({ base: '/loja/', define: { __C__: JSON.stringify(camadas) } });"),
    cfg(V, "const le = (c) => (c['base'] === '/' ? 'base' : c.base);\nexport default defineConfig({ base: '/loja/', plugins: [le] });"),
    cfg('next.config.mjs', "const redirects = [{ source: '/', destination: '/loja', basePath: false, permanent: false }];\nconst nextConfig = { basePath: '/loja', async redirects() { return redirects; } };\nexport default nextConfig;"),
    cfg('nuxt.config.ts', "const api = { baseURL: process.env.API_URL || 'http://localhost:4000' };\nexport default defineNuxtConfig({ app: { baseURL: '/loja/' }, runtimeConfig: { public: { api } } });"),
    cfg('vue.config.js', "const folha = { loader: Css.loader, options: { publicPath: '../../' } };\nmodule.exports = { publicPath: '/loja/', configureWebpack: { module: { rules: [folha] } } };"),
    cfg(V, "const p = () => { let base: string; return { name: 'p', configResolved(c) { base = c.base; }, transformIndexHtml(h) { return h.replaceAll('%B%', base); } }; };\nexport default defineConfig({ base: '/loja/', plugins: [p()] });"),
  ], Array(9).fill('/loja'), 'a mesma palavra num objeto à parte (a opção de um plugin, o endereço de uma API, um desvio) não é a configuração, e o começo continua lido');
  igual([
    cfg(V, "const junta = (a, b) => ({ ...a, ...b });\nexport default junta({ base: '/repo/' }, { base: '/outro/' });"),
    cfg(V, "const ambiente = { name: 'x', config() { return { base: '/outro/' }; } };\nexport default defineConfig({ base: '/repo/', plugins: [ambiente] });"),
    cfg(V, "const ambiente = { name: 'x', config: () => ({ base: '/outro/' }) };\nexport default defineConfig({ base: '/repo/', plugins: [ambiente] });"),
    cfg(V, "const c = { base: '/repo/' };\nReflect.set(c, 'base', '/');\nexport default c;"),
    cfg(V, "const c = { base: '/repo/' };\nconst d = c;\ndelete d['base'];\nexport default c;"),
    cfg(V, "const troca = (c) => ({ ...c, ['base']: process.env.BASE });\nexport default troca({ base: '/repo/' });"),
  ], Array(6).fill(''), 'já o que é juntado à configuração, ou devolvido por uma função, pode trocar o valor: aí o trama não adivinha');
  { // um arquivo de configuração enorme e torto não prende a leitura
    const t0 = Date.now(), torto = [`export default defineConfig(() => {\n${"  if (a) return { base: '/a/' };\n".repeat(9000)}});`, `export default ${'('.repeat(100000)}`, `export default { ${"base: '/a/', ".repeat(30000)} };`, `export default defineConfig(() => {\n${'  if (x) { y(); }\n'.repeat(20000)}  return { base: '/a/' };\n});`, `export default { base: '${'/'.repeat(300000)}x' };`, `const a = { base: '/a/' };\n${'a . '.repeat(90000)}b;\nexport default a;`, `const a = b;\n${Array.from({ length: 3000 }, (_, i) => `const n${i} = n${i + 1};`).join('\n')}\nexport default n0;`];
    const r = torto.map((x) => cfg(V, x));
    certo(Date.now() - t0 < 4000, `configuração enorme: a leitura não trava (${Date.now() - t0} ms)`);
    igual(r, ['', '', '', '/a', '', '/a', ''], 'e continua sem adivinhar');
  }
  { // o roteador que só existe para os testes e para a vitrine de peças não diz onde o app é servido
    const APP = rr(' basename="/loja"', undefined), nu = (lib) => `${lib}\nimport { BrowserRouter } from 'react-router-dom';\nexport const Todos = ({ children }) => <BrowserRouter>{children}</BrowserRouter>;`;
    igual([
      so({ ...APP, 'src/test-utils.tsx': nu("import { render } from '@testing-library/react';") }),
      so({ ...APP, 'src/utils/renderiza.tsx': nu("import { render } from \"@testing-library/react\";") }),
      so({ ...APP, 'src/apoio/monta.tsx': nu("import { vi } from 'vitest';") }),
      so({ ...APP, 'src/vitrine/moldura.tsx': nu("import type { Decorator } from '@storybook/react';") }),
      so({ ...APP, 'src/setupTests.tsx': nu('') }),
      so({ ...APP, 'src/testing/moldura.tsx': nu('') }),
    ], Array(6).fill('/loja'), 'o roteador de um ajudante de testes, ou da vitrine de peças, não apaga o começo do app');
    igual(so({ ...APP, 'src/Outro.tsx': nu(''), 'src/usa.tsx': "import { Todos } from './Outro';\nexport const x = Todos;" }), '', 'já um segundo roteador do próprio app, servido em outro lugar, continua deixando a dúvida');
    igual([
      so({ ...APP, 'src/App.old.tsx': nu('') }), so({ ...APP, 'src/backup/App.tsx': nu('') }), so({ ...APP, 'src/AppAntigo.tsx': nu('') }),
    ], Array(3).fill('/loja'), 'uma cópia velha do app, que nenhum arquivo usa, também não apaga o começo');
  }
  // o roteador que escreve o começo
  igual(so(rr(' basename="/painel"', undefined)), '/painel', 'React Router: basename no roteador');
  igual(so(rr(" basename={'/painel/'}", undefined)), '/painel', 'React Router: basename entre chaves');
  igual(so(rr(' basename="/painel"', "base: '/loja/',")), '/painel', 'o roteador decide: a configuração não muda o endereço das telas dele');
  igual(so(rr('', "base: '/loja/',")), '', 'roteador sem começo serve na raiz, mesmo com base na configuração');
  igual(so(rr(' basename="/"', "base: '/static/',")), '', 'roteador que diz "/" serve na raiz');
  const comAntes = (antes, roteador) => { const o = rr(roteador, undefined); return { ...o, 'src/main.tsx': o['src/main.tsx'].replace('export const App', `${antes}\nexport const App`) }; };
  igual([
    so(rr(' basename={BASE}', "base: '/loja/',")),
    so(rr(' basename={import.meta.env.PROD ? "/app" : "/"}', undefined)),
    so(rr(' basename={import.meta.env.VITE_BASE ?? "/loja"}', undefined)),
    so(rr(' basename={process.env.PUBLIC_URL || "/loja"}', undefined)),
    so(rr(' basename={isProd && "/loja"}', undefined)),
    so(rr(' basename={import.meta.env.VITE_BASE_URL}', undefined, { '.env.example': 'VITE_BASE_URL=/app/\n' })),
    so(comAntes('const BASE = "/painel";', ' basename={BASE}')),
    so(comAntes('const base = () => "/painel";', ' basename={base()}')),
    so(comAntes('const BASE = location.host === "exemplo.com" ? "/painel" : "/";', ' basename={BASE}')),
    so(rr(' basename={`/${nome}`}', undefined)),
    so(rr(' {...opcoes} basename="/painel"', undefined)),
    so(rr(' basename="/painel" {...opcoes}', undefined)),
  ], Array(12).fill(''), 'roteador com conta, variável, "se", valor de reserva ou propriedades espalhadas: só se sabe com o projeto rodando');
  const comRotas = (main) => ({ ...rr('', undefined), 'src/main.tsx': main });
  igual(so(comRotas("import { createBrowserRouter } from 'react-router-dom';\nimport A from './A';\nexport const router = createBrowserRouter([{ path: '/clientes', element: <A /> }], { basename: '/painel' });")), '/painel', 'React Router: createBrowserRouter com basename');
  igual(so(comRotas("import { createBrowserRouter } from 'react-router-dom';\nimport A from './A';\nexport const router = createBrowserRouter([{ path: '/clientes', element: <A /> }], { basename: '/painel', ...resto });")), '', 'opções do roteador com um objeto espalhado por cima: o trama não adivinha');
  const usa = (arq) => ({ 'src/usa.tsx': `import * as x from './${arq}';\nexport default x;` });
  igual(so({ ...rr(' basename="/um"', undefined), ...usa('outro'), 'src/outro.tsx': "import { BrowserRouter } from 'react-router-dom';\nexport const B = () => <BrowserRouter basename=\"/dois\" />;" }), '', 'dois roteadores com começos diferentes: o trama não adivinha');
  igual(so({ ...rr(' basename="/admin"', undefined), ...usa('loja'), 'src/loja.tsx': "import { BrowserRouter, Routes, Route } from 'react-router-dom';\nimport A from './A';\nexport const Loja = () => <BrowserRouter><Routes><Route path=\"/vendas\" element={<A />} /></Routes></BrowserRouter>;" }), '', 'dois roteadores, um com começo e outro na raiz: o trama não adivinha');
  igual(so(comRotas("import { createBrowserRouter } from 'react-router-dom';\nimport A from './A';\nexport const router = createBrowserRouter([{ path: '/clientes', element: <A />, handle: { basename: '/falso' } }]);")), '', 'um basename perdido dentro de uma rota não é o do roteador');
  igual(so(comRotas("import { createBrowserRouter } from 'react-router-dom';\nimport A from './A';\nconst opcoes = { basename: '/painel' };\nexport const router = createBrowserRouter([{ path: '/clientes', element: <A /> }], opcoes);")), '', 'opções do roteador numa variável: o trama não adivinha');
  igual(so(comRotas("import { HashRouter, Routes, Route } from 'react-router-dom';\nimport A from './A';\nexport const App = () => <HashRouter basename=\"/painel\"><Routes><Route path=\"/clientes\" element={<A />} /></Routes></HashRouter>;")), '', 'no roteador de #, o basename não é começo de endereço');
  igual(so(comRotas("import { HashRouter as Router, Routes, Route } from 'react-router-dom';\nimport A from './A';\nexport const App = () => <Router basename=\"/painel\"><Routes><Route path=\"/clientes\" element={<A />} /></Routes></Router>;")), '', 'nem quando ele entra com outro nome');
  igual(so(comRotas("import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';\nimport A from './A';\nexport const App = () => <Router basename=\"/painel\"><Routes><Route path=\"/clientes\" element={<A />} /></Routes></Router>;")), '/painel', 'o roteador do navegador com outro nome continua valendo');
  igual(so({ ...rr('', undefined), 'src/util.ts': "import path from 'node:path';\nexport const basename = path.basename('/painel/x');\nexport const o = { basename: '/falso' };" }), '', 'um basename que não é do roteador não conta');
  igual(so({ ...rr(' basename="/painel"', undefined), 'src/apoio.ts': "export function createRouter({ routeTree, basepath }) { return { routeTree, basepath }; }\nexport function createWebHistory(base) { return base; }" }), '/painel', 'uma função do projeto com o nome das do roteador não atrapalha');
  // a configuração vale para o app da pasta dela
  igual(so({ 'package.json': JSON.stringify({ private: true, workspaces: ['web'] }), ...em('web', rr(SEGUE, "base: '/loja/',")) }), '/loja', 'a configuração vale para o app que mora na pasta dela');
  igual(so({ ...rr(SEGUE, undefined), 'a/b/c/vite.config.ts': "export default { base: '/fundo/' };", 'node_modules/x/vite.config.js': "export default { base: '/nm/' };", 'tests/vite.config.ts': "export default { base: '/teste/' };", 'web/vite.config.ts': "export default { base: '/vizinha/' };" }), '', 'configuração de outra pasta, de biblioteca ou de teste não é a do app');
  igual(so({ 'package.json': JSON.stringify({ private: true, workspaces: ['web', 'admin'] }), ...em('web', rr(SEGUE, "base: '/loja/',")), ...em('admin', rr(SEGUE, "base: '/admin/',")) }), '', 'dois apps com começos diferentes: o trama não adivinha');
  igual(so({ 'package.json': JSON.stringify({ private: true, workspaces: ['apps/*'] }), 'apps/site/package.json': deps({ next: '15', react: '19' }), 'apps/site/app/page.tsx': 'export default function I() { return <h1>I</h1>; }', 'apps/site/app/precos/page.tsx': 'export default function P() { return <h1>P</h1>; }', ...em('apps/painel', rr(SEGUE, "base: '/painel/',")) }), '', 'um app na raiz ao lado de um app com começo: o trama não dá o começo de um para o outro');
  const vue = (historia, mais = {}) => ({ 'package.json': deps({ vue: '3', 'vue-router': '4' }), 'src/router.ts': `import { createRouter, createWebHistory } from 'vue-router';\nimport A from './A.vue';\nexport default createRouter({ history: createWebHistory(${historia}), routes: [{ path: '/clientes', component: A }] });`, 'src/A.vue': '<template><h1>A</h1></template>', ...mais });
  igual(c(vue("'/app/'")), ['/app', '/clientes'], 'Vue Router: createWebHistory com o começo');
  igual(so(vue('')), '', 'Vue Router: sem começo');
  igual(so(vue('import.meta.env.BASE_URL', { 'vite.config.ts': "export default { base: '/loja/' };" })), '/loja', 'Vue Router que segue o Vite');
  igual(so(vue('process.env.BASE_URL', { 'vue.config.js': "module.exports = { publicPath: '/app/', devServer: { port: 8080 } };" })), '/app', 'Vue CLI: publicPath');
  igual(so(vue('process.env.BASE_URL', { 'vue.config.js': "module.exports = { configureWebpack: { output: { publicPath: '/cdn/' } } };" })), '', 'Vue CLI: publicPath de dentro do webpack não é o do projeto');
  igual([so(vue("'/'", { 'vite.config.js': "export default { base: '/static/' };" })), so(vue('', { 'vite.config.js': "export default { base: '/static/' };" }))], ['', ''], 'Vue Router que serve na raiz não ganha o base do Vite');
  igual([so(vue("process.env.NODE_ENV === 'production' ? '/app/' : '/'")), so(vue('import.meta.env.VITE_BASE_URL', { '.env.example': 'VITE_BASE_URL=/app/\n' })), so(vue('base'))], ['', '', ''], 'Vue Router com conta ou variável: só se sabe com o projeto rodando');
  igual(so({ ...vue("'/app/'"), 'src/router.ts': "import { createRouter, createWebHashHistory } from 'vue-router';\nimport A from './A.vue';\nexport default createRouter({ history: createWebHashHistory('/app/'), routes: [{ path: '/clientes', component: A }] });" }), '', 'Vue Router de #: o que vem escrito não é começo de endereço');
  const next = (cfg) => ({ 'package.json': deps({ next: '15', react: '19' }), 'app/clientes/page.tsx': 'export default function C() { return <h1>C</h1>; }', ...cfg });
  igual(c(next({ 'next.config.mjs': "/** @type {import('next').NextConfig} */\nconst nextConfig = { basePath: '/docs', images: { path: '/img' } };\nexport default nextConfig;" })), ['/docs', '/clientes'], 'Next: basePath');
  igual(so(next({ 'next.config.js': "const withX = require('x');\nmodule.exports = withX({ reactStrictMode: true, basePath: \"/docs\" });" })), '/docs', 'Next: basePath dentro de um embrulho');
  igual(so(next({ 'next.config.ts': 'export default { basePath: process.env.BASE_PATH };' })), '', 'Next: basePath de variável');
  igual(so(next({})), '', 'Next: sem configuração, sem começo');
  igual(so(next({ 'vite.config.ts': "export default { base: '/dos-testes/' };" })), '', 'Next: o base de um Vite que só roda os testes não é o das telas');
  const sk = (cfg) => ({ 'package.json': deps({ '@sveltejs/kit': '2', svelte: '5' }), 'src/routes/clientes/+page.svelte': '<h1>C</h1>', 'svelte.config.js': cfg });
  igual(c(sk("export default { kit: { paths: { base: '/app' } } };")), ['/app', '/clientes'], 'SvelteKit: paths.base');
  igual(so(sk("export default { kit: { alias: { base: '/src/base' } } };")), '', 'SvelteKit: outra chave chamada base não conta');
  igual(so({ ...sk('export default { kit: {} };'), 'vite.config.ts': "export default { base: '/do-vite/' };" }), '', 'SvelteKit: quem diz o começo é a configuração dele, e não a do Vite');
  const nuxt = (cfg) => ({ 'package.json': deps({ nuxt: '3', vue: '3' }), 'pages/clientes.vue': '<template><h1>C</h1></template>', 'nuxt.config.ts': cfg });
  igual(c(nuxt("export default defineNuxtConfig({ app: { baseURL: '/painel/' } });")), ['/painel', '/clientes'], 'Nuxt: app.baseURL');
  igual(so(nuxt("export default defineNuxtConfig({ runtimeConfig: { public: { baseURL: '/api' } } });")), '', 'Nuxt: baseURL de outra coisa não conta');
  igual(so(nuxt("export default { router: { base: '/velho/' } };")), '/velho', 'Nuxt 2: router.base');
  igual(so({ 'package.json': deps({ react: '19', '@tanstack/react-router': '1' }), 'src/main.tsx': "import { createRouter, createRootRoute, createRoute } from '@tanstack/react-router';\nimport A from './A';\nconst raiz = createRootRoute();\nconst a = createRoute({ getParentRoute: () => raiz, path: '/clientes', component: A });\nexport const router = createRouter({ routeTree: raiz.addChildren([a]), basepath: '/app' });", ...PAG }), '/app', 'TanStack Router: basepath');
  igual(so({ 'package.json': deps({ react: '19', '@react-router/dev': '7', 'react-router': '7' }), 'react-router.config.ts': "import type { Config } from '@react-router/dev/config';\nexport default { basename: '/app', ssr: true } satisfies Config;", 'app/routes.ts': "import { index } from '@react-router/dev/routes';\nexport default [index('./home.tsx')];", 'app/home.tsx': 'export default function H() { return <h1>H</h1>; }' }), '/app', 'React Router (modo framework): basename na configuração');
  // sem roteador: o que o empacotador serve
  const pagina = (t) => `<!doctype html>\n<html>\n<head><title>${t}</title></head>\n<body>\n<h1>${t}</h1>\n</body>\n</html>`;
  igual(c({ 'package.json': JSON.stringify({ name: 'site', devDependencies: { vite: '6' } }), 'vite.config.js': "export default { base: '/loja/' };", 'index.html': pagina('Início'), 'sobre.html': pagina('Sobre') }), ['/loja', '/ /sobre.html'], 'site de páginas servido pelo Vite: o começo é o base dele');
  igual(so({ 'package.json': deps({ react: '19', vite: '6' }), 'vite.config.ts': "export default { base: '/loja/' };", 'src/pages/Inicio.tsx': 'export default function Inicio() { return <h1>Início</h1>; }', 'src/pages/Sobre.tsx': 'export default function Sobre() { return <h1>Sobre</h1>; }' }), '/loja', 'projeto sem rotas servido pelo Vite: o começo é o base dele');
  igual(Object.keys(le(rr('', undefined)).s).includes('comeco'), false, 'sem começo, a leitura não ganha campo novo');
}
igual(T.enderecoDaTela('http://localhost:3000/', '/perfil/:nome?'), 'http://localhost:3000/perfil', 'o pedaço com interrogação pode faltar');
igual(T.enderecoDaTela('nada', '/clientes'), '', 'sem endereço do projeto, nada');
igual(T.enderecoDaTela('http://localhost:3000/', '/x/:id', { id: '../../etc' }), 'http://localhost:3000/x/..%2F..%2Fetc', 'o exemplo não sai do lugar dele');
// um ponto sozinho (ou dois) no lugar de um pedaço muda de pasta: `/pedido/..` é a pasta de cima. Não vira endereço
igual([T.enderecoDaTela('http://localhost:3000/', '/pedido/:id', { id: '..' }), T.enderecoDaTela('http://localhost:3000/', '/x/:id', { id: '.' }), T.enderecoDaTela('http://localhost:3000/', '/a/:x/:y', { x: '..', y: 'api' })], ['', '', ''], 'ponto sozinho como exemplo não dá endereço');
igual([T.enderecoDaTela('http://localhost:3000/', '/docs/[...slug]', { slug: '../api/reset' }), T.enderecoDaTela('http://localhost:3000/', '/docs/[...slug]', { slug: 'a/./b' }), T.enderecoDaTela('http://localhost:3000/', '/docs/[...slug]', { slug: '/' })], ['', '', ''], 'nem dentro de um resto com vários níveis');
igual([T.enderecoDaTela('http://localhost:3000/', '/x/:id', { id: '...' }), T.enderecoDaTela('http://localhost:3000/', '/x/:id', { id: 'v1..2' }), T.enderecoDaTela('http://localhost:3000/', '/x/:id', { id: '.env' })], ['http://localhost:3000/x/...', 'http://localhost:3000/x/v1..2', 'http://localhost:3000/x/.env'], 'ponto dentro de um valor continua valendo');
for (const [rota, ex] of [['/pedido/:id', { id: '..' }], ['/a/:x/:y', { x: '..', y: 'api' }], ['/docs/[...slug]', { slug: '../api/reset' }], ['/x/:id', { id: '%2e%2e' }], ['/x/:id', { id: '..%2f..' }]]) { const u = T.enderecoDaTela('http://localhost:3000/', rota, ex); certo(!u || new URL(u).pathname.startsWith(`/${rota.split('/')[1]}/`), `o exemplo ${JSON.stringify(ex)} não tira o endereço de ${rota} da pasta dele`, u); }
igual([T.exemploServe('12'), T.exemploServe('a/b'), T.exemploServe('..'), T.exemploServe('a/../b'), T.exemploServe(' . ')], [true, true, false, false, false], 'a regra que o cartão usa para avisar a pessoa');
// pedaços que podem faltar e pedaços com regra, de cada jeito de escrever
igual([T.pedacosDe('/[[lang]]/sobre'), T.enderecoDaTela('http://localhost:3000/', '/[[lang]]/sobre'), T.enderecoDaTela('http://localhost:3000/', '/[[lang]]/sobre', { lang: 'pt' })], [['lang'], 'http://localhost:3000/sobre', 'http://localhost:3000/pt/sobre'], 'pedaço entre dois colchetes pode faltar (SvelteKit)');
igual([T.pedacosDe('/($lang)/sobre'), T.enderecoDaTela('http://localhost:3000/', '/($lang)/sobre')], [['lang'], 'http://localhost:3000/sobre'], 'pedaço entre parênteses pode faltar (Remix)');
igual([T.pedacosDe('/{-$locale}/sobre'), T.enderecoDaTela('http://localhost:3000/', '/{-$locale}/sobre')], [['locale'], 'http://localhost:3000/sobre'], 'pedaço com traço pode faltar (TanStack)');
igual([T.pedacosDe('/itens/[id=integer]'), T.pedacosDe('/itens/:id(\\d+)'), T.pedacosDe('/arquivos/[...resto=caminho]')], [['id'], ['id'], ['resto']], 'a regra do pedaço não entra no nome dele');
igual(T.enderecoDaTela('http://localhost:3000/', '/itens/:id(\\d+)', { id: '7' }), 'http://localhost:3000/itens/7', 'e o endereço sai certo');
igual([T.encerraSessao('/encerrarsessao'), T.encerraSessao('/conta/encerrar-sessao'), T.encerraSessao('/encerrar'), T.encerraSessao('/sessao')], [true, true, false, false], 'encerrar sessão, junto ou separado, é tela de sair');
igual(T.rotaDe('http://localhost:3000/pedidos/12?x=1#a'), '/pedidos/12', 'o caminho de um endereço');
igual(T.rotaDe('isto não é endereço'), '', 'o que não é endereço não tem caminho');

/* ---------- o lugar dos cartões ---------- */
{
  const ix = le(NEXT), m = T.telasDe(ix), q = T.montarTelas(m.telas, { alturas: new Map() });
  igual(q.nos.length, 6, 'um cartão por tela');
  certo(q.nos.every((x) => x.type === 'tela' && x.data.altura > 0 && x.data.t.rota), 'cada cartão leva a tela dele e uma altura', q.nos[0]);
  const xs = new Set(q.nos.map((x) => x.position.x)), ys = new Set(q.nos.map((x) => x.position.y));
  igual([xs.size, ys.size], [4, 2], 'seis telas ficam em duas linhas de até quatro');
  const caixa = (x) => ({ a: x.position.x, b: x.position.x + T.LARG_TELA, c: x.position.y, d: x.position.y + x.data.altura });
  const toca = (p, r) => p.a < r.b && r.a < p.b && p.c < r.d && r.c < p.d;
  certo(q.nos.every((x, i) => q.nos.every((y, j) => i >= j || !toca(caixa(x), caixa(y)))), 'nenhum cartão fica em cima de outro');
  const par = (f) => [f.source, f.target].sort().join(' ');
  igual(new Set(q.fios.map(par)).size, q.fios.length, 'ida e volta entre duas telas é um fio só');
  certo(q.fios.some((f) => par(f) === 'tela:/ tela:/entrar'), 'há um fio entre o Início e o Entrar', q.fios.map(par));
  certo(q.fios.every((f) => f.type === 'fio' && f.data.jeito === 'usa' && q.nos.some((x) => x.id === f.source) && q.nos.some((x) => x.id === f.target)), 'todo fio liga dois cartões que estão no quadro');
  // lado a lado, o fio sai pela direita e chega pela esquerda; um em cima do outro, sai por baixo e chega por cima; com um cartão no
  // meio (mesma linha, duas colunas adiante), sai e chega por cima
  const lado = q.fios.find((f) => par(f) === 'tela:/ tela:/entrar'), a = q.nos.find((x) => x.id === lado.source), b = q.nos.find((x) => x.id === lado.target), colunas = Math.abs(a.position.x - b.position.x) / (T.LARG_TELA + T.VAO_TELA.x);
  igual([a.position.y === b.position.y, colunas], [true, 2], 'o Início e o Entrar ficam na mesma linha, com o Pedido entre eles');
  igual([lado.sourceHandle, lado.targetHandle], ['c', 'c'], 'o fio entre eles passa por cima, sem cortar o cartão do meio');
  const perto = q.fios.find((f) => par(f) === 'tela:/ tela:/pedidos/[id]');
  igual([perto.sourceHandle, perto.targetHandle], perto.source === 'tela:/' ? ['d', 'e'] : ['e', 'd'], 'e o fio para a vizinha sai pelo lado que olha para ela');
  // cartão medido mais alto empurra a linha de baixo
  const alto = T.montarTelas(m.telas, { alturas: new Map([[q.nos[0].id, 500]]) });
  certo(Math.min(...alto.nos.slice(4).map((x) => x.position.y)) >= 500 + T.VAO_TELA.y, 'a linha de baixo começa depois do cartão mais alto da de cima', alto.nos.map((x) => x.position.y));
  // a pessoa arrastou um cartão: ele fica onde ela pôs, e o fio escolhe o lado de novo
  const movido = T.montarTelas(m.telas, { alturas: new Map(), movidos: { 'tela:/entrar': { x: 0, y: 900 } } }), e = movido.nos.find((x) => x.id === 'tela:/entrar'), f = movido.fios.find((x) => par(x) === 'tela:/ tela:/entrar');
  igual(e.position, { x: 0, y: 900 }, 'o cartão arrastado fica onde a pessoa pôs');
  igual([f.sourceHandle, f.targetHandle], ['e', 'e'], 'e o fio dá a volta pelo lado: há um cartão entre os dois, na mesma coluna');
  const embaixo = T.montarTelas(m.telas.slice(0, 3), { alturas: new Map(), movidos: { 'tela:/entrar': { x: 0, y: 400 } } }).fios.find((x) => par(x) === 'tela:/ tela:/entrar');
  igual([embaixo.sourceHandle, embaixo.targetHandle], embaixo.source === 'tela:/' ? ['b', 'c'] : ['c', 'b'], 'logo embaixo, sem nada no meio, o fio sai por baixo e chega por cima');
  igual(T.porLinha(1), 1, 'uma tela, uma coluna'); igual(T.porLinha(3), 3, 'três telas, uma linha'); igual(T.porLinha(8), 4, 'oito telas, quatro por linha'); igual(T.porLinha(40), 6, 'muitas telas, seis por linha');
}

/* ---------- o fio que cortaria um cartão dá a volta ---------- */
{
  const tela = (id, leva = []) => ({ id, nome: id, rota: `/${id}`, pedacos: [], leva: leva.map((para) => ({ para, quando: '' })), noMenu: false, apis: 0, tabelas: 0, login: false });
  // doze telas em linhas de cinco, e a primeira abre todas as outras
  const letras = 'bcdefghijkl'.split(''), l = [tela('a', letras), ...letras.map((x) => tela(x))], q = T.montarTelas(l, { alturas: new Map() });
  const k = T.porLinha(l.length), a = q.nos[0], lugar = (x) => { const i = q.nos.indexOf(x); return { c: i % k, l: Math.floor(i / k) }; };
  igual(q.fios.length, 11, 'um fio para cada tela que a primeira abre');
  const errados = [];
  for (const f of q.fios) {
    const { c, l: li } = lugar(q.nos.find((x) => x.id === f.target)), veio = [f.sourceHandle, f.targetHandle, !!f.data.longe];
    const quer = li === 0 ? (c === 1 ? ['d', 'e', false] : ['c', 'c', false]) : c === 0 ? (li === 1 ? ['b', 'c', false] : ['e', 'e', false]) : null;
    if (quer ? JSON.stringify(veio) !== JSON.stringify(quer) : veio[2] !== (c > 1 || li > 1)) errados.push({ para: f.target, c, li, veio, quer });
  }
  igual(errados, [], 'vizinha: direto. Na mesma linha ou coluna com cartão no meio: por cima ou pelo lado. Longe na diagonal: fio apagado');
  certo(a.position.x === 0 && a.position.y === 0, 'a primeira fica no canto', a.position);
  // arrastada para longe na mesma linha, a vizinha também ganha a volta
  const longe = T.montarTelas(l, { alturas: new Map(), movidos: { b: { x: 3 * (T.LARG_TELA + T.VAO_TELA.x), y: 30 } } }).fios.find((f) => f.target === 'b');
  igual([longe.sourceHandle, longe.targetHandle], ['c', 'c'], 'o cartão arrastado para longe, quase na mesma linha: o fio passa por cima');
}

/* ---------- telas ligadas ficam perto ---------- */
{
  const ix = le({
    'package.json': JSON.stringify({ name: 'painel', dependencies: { next: '15', react: '19' } }),
    'app/page.tsx': "export default function Inicio() { return <main><h1>Painel</h1></main>; }",
    'app/alfa/page.tsx': "export default function A() { return <h1>Alfa</h1>; }",
    'app/entrar/page.tsx': "'use client';\nimport { useRouter } from 'next/navigation';\nexport default function Entrar() { const r = useRouter(); return <form onSubmit={() => r.push('/')}><button>Entrar</button></form>; }",
    'app/zeta/page.tsx': "import Link from 'next/link';\nexport default function Z() { return <Link href=\"/entrar\">Sair</Link>; }",
    'app/beta/page.tsx': "export default function B() { return <h1>Beta</h1>; }",
  });
  igual(T.telasDe(ix).telas.map((t) => t.rota), ['/', '/entrar', '/zeta', '/alfa', '/beta'], 'quem leva à entrada vem logo depois dela, antes das telas soltas');
}

/* ---------- projeto grande: só as primeiras, e diz quantas faltam ---------- */
{
  const muitas = { 'package.json': JSON.stringify({ name: 'grande', dependencies: { next: '15', react: '19' } }), 'app/page.tsx': 'export default function I() { return <h1>Início</h1>; }' };
  for (let i = 0; i < 70; i++) muitas[`app/t${String(i).padStart(2, '0')}/page.tsx`] = `export default function T() { return <h1>Tela ${i}</h1>; }`;
  const m = T.telasDe(le(muitas));
  igual([m.telas.length, m.resto], [T.MAX_TELAS, 71 - T.MAX_TELAS], 'no máximo sessenta cartões, e a conta do que ficou de fora');
  igual(m.telas[0].rota, '/', 'a entrada nunca fica de fora');
  igual(T.contagem(m), `${T.MAX_TELAS} de 71 telas`, 'a contagem diz que são as primeiras');
}

/* ---------- sem telas: nada inventado ---------- */
{
  const m = T.telasDe(le({ 'package.json': JSON.stringify({ name: 'api', dependencies: { express: '4' } }), 'server.js': "const app = require('express')();\napp.get('/api/ping', (q, r) => r.json({ ok: true }));\napp.listen(3000);" }));
  igual([m.telas.length, m.resto], [0, 0], 'um projeto só de API não tem cartão de tela');
  igual(T.contagem(m), 'Nenhuma tela', 'e a contagem diz isso');
  igual(T.montarTelas(m.telas, { alturas: new Map() }), { nos: [], fios: [] }, 'o quadro fica vazio, sem erro');
}

/* ---------- um site sem framework: cada página .html é uma tela ---------- */
{
  const SITE = {
    'index.html': '<!doctype html><html><head><title>Padaria do Bairro</title></head><body><a href="sobre.html">Sobre</a> <a href="/contato/">Contato</a> <a href="https://exemplo.com/fora.html">Fora</a></body></html>',
    'sobre.html': '<!doctype html><html><head><title>Sobre nós</title></head><body><a href="index.html">Voltar</a><a href="#topo">Topo</a></body></html>',
    'contato/index.html': '<html><body><h1>Fale com a gente</h1><a href="../sobre.html">Sobre</a></body></html>',
    'node_modules/lib/demo.html': '<html><body>não é tela</body></html>', 'dist/index.html': '<html><body>cópia gerada</body></html>',
    'estilo.css': 'body { margin: 0; }',
  };
  const ix = le(SITE), m = T.telasDe(ix), de = (r) => m.telas.find((t) => t.rota === r);
  igual(m.telas.map((t) => t.rota), ['/', '/sobre.html', '/contato/'], 'as páginas do site viram telas, a entrada primeiro e sem as pastas geradas');
  igual([de('/')?.nome, de('/sobre.html')?.nome, de('/contato/')?.nome], ['Padaria do Bairro', 'Sobre nós', 'Fale com a gente'], 'o nome vem do título da página, ou do primeiro título dentro dela');
  igual([de('/')?.arquivo, de('/contato/')?.arquivo], ['index.html', 'contato/index.html'], 'cada uma com o arquivo dela');
  igual(de('/')?.leva.map((x) => x.para).sort(), ['tela:/contato/', 'tela:/sobre.html'], 'os links entre as páginas viram fios, e o link para fora não');
  igual(de('/sobre.html')?.leva.map((x) => x.para), ['tela:/'], 'o link de volta também');
  igual(de('/contato/')?.leva.map((x) => x.para), ['tela:/sobre.html'], 'o link relativo sobe a pasta certa');
  // quando o projeto tem telas de framework, o index.html é só a casca: não vira tela
  const spa = le({ 'package.json': JSON.stringify({ name: 'spa', dependencies: { react: '19', 'react-router-dom': '7', vite: '6' } }), 'index.html': '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>', 'src/main.tsx': "import { createBrowserRouter } from 'react-router-dom';\nimport Home from './Home';\nexport const r = createBrowserRouter([{ path: '/', element: <Home /> }]);", 'src/Home.tsx': 'export default function Home() { return <h1>Casa</h1>; }' });
  igual(T.telasDe(spa).telas.map((t) => t.arquivo), ['src/Home.tsx'], 'num projeto com telas de verdade, a casca index.html não vira tela');

  // um site maior: a marca repetida no título de toda página sai do nome; modelo de servidor e pedaço de página não são telas
  const pag = (titulo, corpo) => `<!doctype html>\n<html>\n<head><title>${titulo}</title></head>\n<body>\n${corpo}\n</body>\n</html>`;
  const s2 = analisar(new Map(Object.entries({
    'index.html': pag('Oficina Dois Irmãos', '<nav>\n<a href="/servicos">Serviços</a>\n<a href=precos.html?plano=1#topo>Preços</a>\n<!-- <a href="antiga.html">Antiga</a> -->\n<a href="mailto:oi@exemplo.com">E-mail</a> <a href="tel:+5541999990000">Ligar</a> <a href="//cdn.exemplo.com/x.html">CDN</a>\n</nav>'),
    'servicos.html': pag('Serviços | Oficina Dois Irmãos', '<form action="obrigado.html" method="post"><input name="nome"><button>Pedir orçamento</button></form><a href="./index.html">Início</a>'),
    'precos.html': pag('Preços | Oficina Dois Irmãos', '<button onclick="location.href=\'obrigado.html\'">Quero</button><a href="blog/">Blog</a>'),
    'obrigado.html': pag('Obrigado | Oficina Dois Irmãos', '<a href="/">Voltar</a>'),
    'antiga.html': pag('Antiga | Oficina Dois Irmãos', '<p>sem ninguém apontando</p>'),
    'blog/index.html': pag('Blog | Oficina Dois Irmãos', '<a href="primeiro-post.html">Primeiro</a> <a href="../precos.html">Preços</a> <a href="../../fora-da-pasta.html">Fora</a>'),
    'blog/primeiro-post.html': pag('Trocar o óleo &amp; o filtro | Oficina Dois Irmãos', '<a href=".">Blog</a>'),
    'templates/base.html': '<!doctype html><html><body>{% block corpo %}{% endblock %}</body></html>',
    'paginas/lista.html': '<!doctype html><html><body>{% for x in itens %}<a href="index.html">{{ x }}</a>{% endfor %}</body></html>',
    'pedacos/rodape.html': '<footer><a href="index.html">Início</a></footer>',
    'emails/boas-vindas.html': pag('Bem-vindo', '<a href="https://exemplo.com">Abrir</a>'),
    'antigo.php.html': '<?php echo 1; ?><html><body>php</body></html>',
  }))), ix2 = P.indice(s2), m2 = T.telasDe(ix2), de2 = (r) => m2.telas.find((t) => t.rota === r), para = (r) => de2(r)?.leva.map((x) => x.para).sort();
  igual(m2.telas.map((t) => t.rota).sort(), ['/', '/antiga.html', '/blog/', '/blog/primeiro-post.html', '/obrigado.html', '/precos.html', '/servicos.html'], 'modelo de servidor, pedaço de página e e-mail não viram tela');
  igual(['/', '/servicos.html', '/precos.html', '/blog/', '/blog/primeiro-post.html'].map((r) => de2(r)?.nome), ['Oficina Dois Irmãos', 'Serviços', 'Preços', 'Blog', 'Trocar o óleo & o filtro'], 'a marca repetida no título sai do nome de cada tela');
  igual(para('/'), ['tela:/precos.html', 'tela:/servicos.html'], 'endereço sem .html, sem aspas e com ?pergunta#lugar acha a página; comentário, e-mail, telefone e outro site não contam');
  igual(para('/servicos.html'), ['tela:/', 'tela:/obrigado.html'], 'o formulário leva para a página que o recebe');
  igual(de2('/servicos.html')?.leva.find((x) => x.para === 'tela:/obrigado.html')?.quando, 'Ao enviar “Pedir orçamento”', 'e diz quando: ao enviar, com o nome do botão');
  igual(para('/precos.html'), ['tela:/blog/', 'tela:/obrigado.html'], 'o botão que troca o endereço também leva');
  igual(para('/blog/'), ['tela:/blog/primeiro-post.html', 'tela:/precos.html'], 'dentro de uma pasta: o vizinho, a pasta de cima, e nada além da raiz');
  igual(para('/blog/primeiro-post.html'), ['tela:/blog/'], 'o ponto sozinho é a pasta da própria página');
  const prova = s2.fios.find((f) => f.de === 'tela:/' && f.para === 'tela:/servicos.html')?.provas[0];
  igual(prova, { arquivo: 'index.html', linha: 6, trecho: '<a href="/servicos">Serviços</a>' }, 'cada fio guarda a prova: o arquivo, a linha e o que está escrito nela');
  igual(s2.modo, 'sistema', 'um site de páginas é um sistema com telas, não uma biblioteca');
  // o menu copiado em toda página não vira um emaranhado de fios: as páginas do menu ganham a marca, e só o link próprio vira fio
  const MENU = '<nav><a href="index.html">Início</a><a href="cardapio.html">Cardápio</a><a href="equipe.html">Equipe</a><a href="contato.html">Contato</a></nav>';
  const s3 = P.indice(analisar(new Map(Object.entries({ 'index.html': pag('Início', MENU), 'cardapio.html': pag('Cardápio', `${MENU}<a href="prato-do-dia.html">Prato do dia</a>`), 'equipe.html': pag('Equipe', MENU), 'contato.html': pag('Contato', MENU), 'prato-do-dia.html': pag('Prato do dia', MENU) })))), m3 = T.telasDe(s3);
  igual(m3.telas.map((t) => [t.rota, t.noMenu, t.leva.map((x) => x.para)]), [['/', true, []], ['/cardapio.html', true, ['tela:/prato-do-dia.html']], ['/prato-do-dia.html', false, []], ['/contato.html', true, []], ['/equipe.html', true, []]], 'o menu repetido marca as páginas dele, e só o link próprio de uma página vira fio');
  // muitas páginas: fica um teto, com as mais perto da raiz
  const muitas = analisar(new Map(Object.entries(Object.fromEntries([['index.html', pag('Início', '')], ...Array.from({ length: 700 }, (_, i) => [`docs/v${i % 7}/pagina-${i}.html`, pag(`Página ${i}`, '')])]))));
  certo(muitas.pecas.filter((x) => x.tipo === 'tela').length <= 300 && muitas.pecas.some((x) => x.id === 'tela:/'), 'um site com centenas de páginas tem um teto, e a entrada fica', muitas.pecas.length);
}

/* ---------- React Router e Vue Router: a rota-mãe com tela própria também é um cartão ---------- */
{
  const comp = (n) => `export default function ${n}() { return <h1>${n}</h1>; }`, IMP = ['Clientes', 'Cliente', 'Layout', 'Home', 'Sobre'].map((n) => `import ${n} from './${n}';`).join('\n');
  const base = { 'package.json': JSON.stringify({ dependencies: { react: '19', 'react-router-dom': '7' } }), 'src/Clientes.tsx': "import { Outlet, Link } from 'react-router-dom';\nexport default function Clientes() { return <div><Link to=\"/clientes/7\">Sete</Link><Outlet /></div>; }", ...Object.fromEntries(['Cliente', 'Layout', 'Home', 'Sobre'].map((n) => [`src/${n}.tsx`, comp(n)])) };
  const lista = (ix) => T.telasDe(ix, 99).telas.map((t) => `${t.rota} ${t.arquivo}`).sort();
  const jsx = (rotas) => le({ ...base, 'src/main.tsx': `import { Routes, Route, Navigate } from 'react-router-dom';\n${IMP}\nexport const App = () => <Routes>${rotas}</Routes>;` });
  const mae = jsx('<Route path="clientes" element={<Clientes />}><Route path=":id" element={<Cliente />} /></Route>'), tm = T.telasDe(mae, 99).telas;
  igual(lista(mae), ['/clientes src/Clientes.tsx', '/clientes/:id src/Cliente.tsx'], 'a rota-mãe com elemento e filhas é uma tela: a lista aparece em /clientes');
  igual([tm.find((t) => t.rota === '/clientes')?.leva.map((x) => x.para), tm.find((t) => t.rota === '/clientes/:id')?.noMenu, T.exemplosDe(mae, tm.find((t) => t.rota === '/clientes/:id') ?? { id: '', rota: '/', pedacos: [] })], [['tela:/clientes/:id'], false, { id: '7' }], 'a lista leva ao detalhe com um fio, o detalhe não ganha o selo de menu, e o exemplo vem do link da lista');
  igual(lista(jsx('<Route path="/" element={<Layout />}><Route index element={<Home />} /><Route path="sobre" element={<Sobre />} /></Route>')), ['/ src/Home.tsx', '/sobre src/Sobre.tsx'], 'com uma filha index, a tela daquele endereço é a filha, e a mãe só fica em volta');
  igual(lista(jsx('<Route element={<Layout />}><Route path="/sobre" element={<Sobre />} /></Route>')), ['/sobre src/Sobre.tsx'], 'a moldura sem endereço não é tela');
  igual(lista(jsx('<Route path="/" element={<Layout />}><Route path="sobre" element={<Sobre />} /></Route>')), ['/ src/Layout.tsx', '/sobre src/Sobre.tsx'], 'sem filha index, o endereço da mãe abre a própria mãe');
  igual(lista(jsx('<Route path="/" element={<Layout />}><Route element={<Clientes />}><Route index element={<Home />} /></Route><Route path="sobre" element={<Sobre />} /></Route>')), ['/ src/Home.tsx', '/sobre src/Sobre.tsx'], 'a filha index pode estar dentro de uma moldura sem endereço');
  igual(lista(jsx('<Route path="/" element={<Layout />}><Route index element={<Navigate to="/sobre" />} /><Route path="sobre" element={<Sobre />} /></Route>')), ['/sobre src/Sobre.tsx'], 'quando o endereço da mãe só manda para outro, ele não vira tela');
  const obj = (rotas) => le({ ...base, 'src/main.tsx': `import { createBrowserRouter } from 'react-router-dom';\n${IMP}\nexport const router = createBrowserRouter(${rotas});` });
  igual(lista(obj("[{ path: '/clientes', element: <Clientes />, children: [{ path: ':id', element: <Cliente /> }] }]")), ['/clientes src/Clientes.tsx', '/clientes/:id src/Cliente.tsx'], 'rotas em objeto: a mãe com elemento e filhas é tela');
  igual(lista(obj("[{ path: '/', element: <Layout />, children: [{ index: true, element: <Home /> }, { path: 'clientes', element: <Clientes /> }] }]")), ['/ src/Home.tsx', '/clientes src/Clientes.tsx'], 'rotas em objeto: com index, a mãe só fica em volta');
  // a mãe que só deixa passar (um guarda, um provedor) não mostra nada de seu: o endereço dela não é tela
  const guarda = (corpo) => le({ ...base, 'src/Guarda.tsx': `import { Outlet, Navigate } from 'react-router-dom';\nexport default function Guarda() { ${corpo} }`, 'src/main.tsx': `import { Routes, Route } from 'react-router-dom';\n${IMP}\nimport Guarda from './Guarda';\nexport const App = () => <Routes><Route path="/admin" element={<Guarda />}><Route path="clientes" element={<Clientes />} /></Route></Routes>;` });
  igual(lista(guarda("const u = useAuth(); if (!u) return <Navigate to=\"/entrar\" replace />; return <Outlet />;")), ['/admin/clientes src/Clientes.tsx'], 'o guarda que só deixa passar ou desvia não vira tela');
  igual(lista(guarda('return <TemaProvider><Suspense fallback={null}><Outlet /></Suspense></TemaProvider>;')), ['/admin/clientes src/Clientes.tsx'], 'nem o provedor em volta das filhas');
  igual(lista(guarda('return useOutlet();')), ['/admin/clientes src/Clientes.tsx'], 'nem o que devolve as filhas sem escrever nenhuma marca');
  igual(lista(guarda('return <main><h1>Administração</h1><Outlet /></main>;')), ['/admin src/Guarda.tsx', '/admin/clientes src/Clientes.tsx'], 'com alguma coisa de seu na tela, é tela');
  igual(lista(jsx('<Route path="clientes" element={<Clientes />}><Route path=":id" element={<Cliente />} /><Route path="*" element={<Sobre />} /></Route>')), ['/clientes src/Clientes.tsx', '/clientes/:id src/Cliente.tsx'], 'a filha que pega qualquer endereço não fica com o endereço da mãe');
  igual(lista(jsx('<Route path="/clientes" element={<Clientes />}><Route path=":id" element={<Cliente />} /></Route><Route path="/clientes" element={<Sobre />} />')), ['/clientes src/Clientes.tsx', '/clientes/:id src/Cliente.tsx'], 'dois donos para o mesmo endereço: vale o primeiro');
  const vueSo = (rotas, casca) => le({ 'package.json': JSON.stringify({ dependencies: { vue: '3', 'vue-router': '4' } }), 'src/router.ts': `import { createRouter, createWebHistory } from 'vue-router';\nimport Casca from './Casca.vue';\nimport Lista from './Lista.vue';\nexport default createRouter({ history: createWebHistory(), routes: ${rotas} });`, 'src/Casca.vue': casca, 'src/Lista.vue': '<template><h1>Lista</h1></template>' });
  igual(lista(vueSo("[{ path: '/painel', component: Casca, children: [{ path: 'lista', component: Lista }] }]", '<template>\n  <!-- <h1>antigo</h1> -->\n  <router-view />\n</template>')), ['/painel/lista src/Lista.vue'], 'Vue Router: a casca que só tem o lugar das filhas não é tela');
  igual(lista(vueSo("[{ path: '/painel', component: Casca, children: [{ path: 'lista', component: Lista }] }]", '<template><nav><router-link to="/painel/lista">Lista</router-link></nav><router-view /></template>')), ['/painel src/Casca.vue', '/painel/lista src/Lista.vue'], 'Vue Router: a casca com menu próprio é a tela do endereço dela');
  igual(lista(vueSo("[{ path: '/painel', component: Casca, redirect: '/painel/lista', children: [{ path: 'lista', component: Lista }] }]", '<template><nav>menu</nav><router-view /></template>')), ['/painel/lista src/Lista.vue'], 'Vue Router: a mãe que desvia para uma filha não é tela');
  const vue = le({ 'package.json': JSON.stringify({ dependencies: { vue: '3', 'vue-router': '4' } }), 'src/router.ts': "import { createRouter, createWebHistory } from 'vue-router';\nimport Clientes from './Clientes.vue';\nimport Cliente from './Cliente.vue';\nimport Casca from './Casca.vue';\nimport Inicio from './Inicio.vue';\nexport default createRouter({ history: createWebHistory(), routes: [{ path: '/clientes', component: Clientes, children: [{ path: ':id', component: Cliente }] }, { path: '/', component: Casca, children: [{ path: '', component: Inicio }] }] });", ...Object.fromEntries(['Clientes', 'Cliente', 'Casca', 'Inicio'].map((n) => [`src/${n}.vue`, `<template><h1>${n}</h1></template>`])) });
  igual(lista(vue), ['/ src/Inicio.vue', '/clientes src/Clientes.vue', '/clientes/:id src/Cliente.vue'], 'Vue Router: a mãe com componente e filhas é tela; com uma filha de caminho vazio, a tela é a filha');
  // a filha que só manda para outro endereço fica com o endereço da mãe, e a mãe não vira tela
  const vueRotas = (rotas) => le({ 'package.json': JSON.stringify({ dependencies: { vue: '3', 'vue-router': '4' } }), 'src/router.js': `import { createRouter, createWebHistory, RouterView } from 'vue-router';\nimport Casca from './Casca.vue';\nimport Painel from './Painel.vue';\nexport default createRouter({ history: createWebHistory(), routes: ${rotas} });`, 'src/Casca.vue': '<template><div><nav><router-link to="/admin/painel">Painel</router-link></nav><router-view /></div></template>', 'src/Painel.vue': '<template><h1>Painel</h1></template>' });
  igual(lista(vueRotas("[{ path: '/admin', component: Casca, children: [{ path: '', redirect: '/admin/painel' }, { path: 'painel', component: Painel }] }]")), ['/admin/painel src/Painel.vue'], 'Vue Router: a filha de caminho vazio que só desvia fica com o endereço da mãe');
  igual(lista(vueRotas("[{ path: '/admin', component: Casca, children: [{ path: 'painel', component: Painel }] }]")), ['/admin src/Casca.vue', '/admin/painel src/Painel.vue'], 'e sem essa filha, a casca com menu continua sendo a tela do endereço dela');
  igual(lista(vueRotas("[{ path: '/admin', component: RouterView, children: [{ path: 'painel', component: Painel }] }]")), ['/admin/painel src/Painel.vue'], 'Vue Router: a mãe que é o próprio lugar das filhas não é tela');
  const dados = (main) => le({ ...base, 'src/Casca.tsx': "import { Outlet, Link } from 'react-router-dom';\nexport default function Casca() { return <div><nav><Link to=\"/admin/painel\">Painel</Link></nav><Outlet /></div>; }", 'src/main.tsx': `import { createBrowserRouter, Outlet, redirect, Routes, Route } from 'react-router-dom';\nimport { Suspense } from 'react';\nimport Casca from './Casca';\n${IMP}\n${main}` });
  igual(lista(dados("export const r = createBrowserRouter([{ path: '/admin', element: <Casca />, children: [{ index: true, loader: () => redirect('/admin/painel') }, { path: 'painel', element: <Sobre /> }] }]);")), ['/admin/painel src/Sobre.tsx'], 'React Router: a filha index que só desvia fica com o endereço da mãe');
  igual(lista(dados("export const r = createBrowserRouter([{ path: '/admin', element: <Casca />, children: [{ index: true, handle: { titulo: 'x' } }, { path: 'painel', element: <Sobre /> }] }]);")), ['/admin src/Casca.tsx', '/admin/painel src/Sobre.tsx'], 'a filha index que não mostra nem desvia nada não tira o endereço da mãe');
  igual(lista(dados("export const r = createBrowserRouter([{ path: '/admin', element: <Outlet />, children: [{ path: 'painel', element: <Sobre /> }] }]);")), ['/admin/painel src/Sobre.tsx'], 'React Router: element: <Outlet /> só deixa passar');
  igual(lista(dados("export const App = () => <Routes><Route path=\"/admin\" element={<Suspense fallback={null}><Outlet /></Suspense>}><Route path=\"painel\" element={<Sobre />} /></Route></Routes>;")), ['/admin/painel src/Sobre.tsx'], 'nem o lugar das filhas com uma espera em volta, escrito na própria rota');
  igual(lista(dados("export const App = () => <Routes><Route path=\"/admin\" element={<Suspense fallback={<p>Carregando…</p>}><Outlet /></Suspense>}><Route path=\"painel\" element={<Sobre />} /></Route></Routes>;")), ['/admin/painel src/Sobre.tsx'], 'nem quando a espera tem um texto escrito');
  igual(lista(dados("export const App = () => <Routes><Route path=\"/admin\" element={<div><h1>Administração</h1><Outlet /></div>}><Route path=\"painel\" element={<Sobre />} /></Route></Routes>;")), ['/admin src/main.tsx', '/admin/painel src/Sobre.tsx'], 'a tela escrita na própria rota, com alguma coisa de seu, continua sendo tela');
  igual(lista(le({ ...base, 'src/Guarda.tsx': "import { Navigate } from 'react-router-dom';\nexport default function Guarda({ children }) { const u = useAuth(); if (!u) return <Navigate to=\"/entrar\" replace />; return children; }", 'src/main.tsx': `import { Routes, Route, Outlet } from 'react-router-dom';\n${IMP}\nimport Guarda from './Guarda';\nexport const App = () => <Routes><Route path="/admin" element={<Guarda><Outlet /></Guarda>}><Route path="clientes" element={<Clientes />} /></Route></Routes>;` })), ['/admin/clientes src/Clientes.tsx'], 'o guarda escrito em volta do lugar das filhas, na própria rota, não vira tela');
  igual(lista(guarda("const u = useAuth(); if (u.carregando) return <p>Carregando…</p>; if (!u.ok) return <Navigate to=\"/entrar\" replace />; return <Outlet />;")), ['/admin/clientes src/Clientes.tsx'], 'o guarda que mostra uma espera antes de deixar passar continua sendo guarda');
  igual(lista(guarda('return <><Menu /><Outlet /></>;')), ['/admin src/Guarda.tsx', '/admin/clientes src/Clientes.tsx'], 'com um menu ao lado do lugar das filhas, é tela');
  igual(lista(guarda('return <Suspense fallback={<p>Carregando…</p>}><Outlet /></Suspense>;')), ['/admin/clientes src/Clientes.tsx'], 'a espera escrita num Suspense não faz dele uma tela');
  igual(lista(guarda('const { children } = props; const o = useOutlet(); return <div><Menu />{o}</div>;')), ['/admin src/Guarda.tsx', '/admin/clientes src/Clientes.tsx'], 'tirar o nome children das propriedades não é devolver as filhas: a casca com menu é tela');
  igual(lista(guarda('const { children } = props; return <div><Menu />{children}</div>;')), ['/admin src/Guarda.tsx', '/admin/clientes src/Clientes.tsx'], 'nem com as filhas ao lado de um menu');
  igual(lista(guarda('const { children } = props; return <>{children}</>;')), ['/admin/clientes src/Clientes.tsx'], 'já as filhas sozinhas num fragmento só passam');
  igual(lista(guarda('const u = useAuth(); if (!u) return <Navigate to="/entrar" />; return <div><Menu /><Outlet /></div>;')), ['/admin src/Guarda.tsx', '/admin/clientes src/Clientes.tsx'], 'e a casca que desvia quem não entrou, mas tem menu próprio, também');
  // a lista que cede o lugar à filha é tela: no endereço dela aparece a lista
  const TELA = ['/admin src/Guarda.tsx', '/admin/clientes src/Clientes.tsx'], PASSOU = ['/admin/clientes src/Clientes.tsx'];
  igual([
    lista(guarda('const { id } = useParams(); if (id) return <Outlet />; return <Lista />;')),
    lista(guarda("const naRaiz = useMatch('/admin'); return naRaiz ? <Lista /> : <Outlet />;")),
    lista(guarda("const { pathname } = useLocation(); if (pathname !== '/admin') return <Outlet />; return <section><h1>Clientes</h1><table><tbody /></table></section>;")),
    lista(guarda('const { id } = useParams(); const { data, isLoading } = useQuery(); if (id) return <Outlet />; if (isLoading) return <Spinner />; return <Tabela linhas={data} />;')),
    lista(guarda('const { id } = useParams(); if (id) return <Outlet />; return <ListaDePermissoes />;')),
    lista(guarda('if (aberto) return <Outlet />; return <p>Escolha um cliente na lista.</p>;')),
    lista(guarda('if (aberto) return <Outlet />; return <ul><li>Esperando pagamento</li></ul>;')),
    lista(guarda('const conteudo = carregando ? <Skeleton /> : <Outlet />; return <div className="app"><Lateral /><main>{conteudo}</main></div>;')),
    lista(guarda('const miolo = () => { if (carregando) return <Skeleton />; return <Outlet />; }; return <><Lateral /><main>{miolo()}</main></>;')),
    lista(guarda('const lugar = <Outlet />; return <div className="app"><header><h1>Administração</h1></header><main>{lugar}</main></div>;')),
    lista(guarda('if (id) return <Outlet />; return <ProgressoDaObra />;')),
    lista(guarda('if (id) return <Outlet />; return <UploaderDeFotos />;')),
  ], Array(12).fill(TELA), 'a lista que cede o lugar à filha (por código no endereço, por escolha, com ou sem espera) continua sendo tela');
  igual([
    lista(guarda('const { user, isLoading } = useAuth(); if (isLoading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>; if (!user) return <Navigate to="/entrar" />; return <Outlet />;')),
    lista(guarda('const u = useAuth(); if (!u) return <Login />; return <Outlet />;')),
    lista(guarda('const u = useAuth(); return <>{u ? <Outlet /> : <TelaDeEntrar />}</>;')),
    lista(guarda('const u = useAuth(); if (!u.admin) return <AcessoNegado />; return <Outlet />;')),
    lista(guarda('const u = useAuth(); if (u.pending) return <Center><CircularProgress /></Center>; return u.ok ? <Outlet /> : <Navigate to="/entrar" />;')),
    lista(guarda("const u = useAuth(); if (u.carregando) return <p>{t('comum.carregando')}</p>; return <Outlet />;")),
    lista(guarda('const u = useAuth(); if (!u.admin) return <main><h1>Sem permissão</h1><p>Fale com quem cuida da sua conta.</p></main>; return <Outlet />;')),
    lista(guarda('const { children } = props; const u = useAuth(); if (u.carregando) return <Spinner />; return u.ok ? children : <Navigate to="/entrar" />;')),
    lista(guarda('const { children } = props; const u = useAuth(); return !u.ok ? <Login /> : children;')),
    lista(guarda('const { children } = props; const u = useAuth(); return (u.ok && children) || <Navigate to="/entrar" />;')),
    lista(guarda('if (carregando) return <div className="loading-spinner" />; return <Outlet />;')),
    lista(guarda('if (carregando) return <MUISpinner />; return <Outlet />;')),
    lista(guarda('if (!pode) return <Alert severity="error"><AlertTitle>Acesso negado</AlertTitle><Button href="/">Voltar</Button></Alert>; return <Outlet />;')),
    lista(guarda('if (!pode) return <Result status="403" title="Você não pode entrar aqui" extra={<Button>Voltar</Button>} />; return <Outlet />;')),
  ], Array(14).fill(PASSOU), 'e o guarda que só mostra espera, entrada ou "sem acesso" antes de deixar passar continua sem cartão');
  igual([
    lista(guarda('return <><ScrollRestoration /><Outlet /><Toaster richColors /></>;')),
    lista(guarda('return <><SignedIn><Outlet /></SignedIn><SignedOut><RedirectToSignIn /></SignedOut></>;')),
    lista(guarda('return <><Outlet /><ReactQueryDevtools initialIsOpen={false} /></>;')),
  ], Array(3).fill(PASSOU), 'o que não mostra nada de seu (guardar a rolagem, o lugar dos avisos, a porta de entrada pronta, a ferramenta de quem desenvolve) não faz uma tela');
  { // arquivo torto não prende a leitura: centenas de rotas uma dentro da outra, e uma página Vue enorme só de <template>
    let r = ''; for (let i = 0; i < 600; i++) r += `{ path: 'a${i}', element: <Sobre />, children: [\n`;
    r += "{ path: 'fim', element: <Sobre /> }" + '] }'.repeat(600);
    const t0 = Date.now(), fundo = le({ ...base, 'src/main.tsx': `import { createBrowserRouter } from 'react-router-dom';\n${IMP}\nexport const r = createBrowserRouter([${r}]);` }), t1 = Date.now();
    certo(t1 - t0 < 2500 && T.telasDe(fundo, 999).telas.length > 100, `600 rotas uma dentro da outra: a leitura não trava (${t1 - t0} ms)`);
    { // o mesmo com <Route path> sem element: cada uma olha o que tem dentro para achar a tela dela
      const n = 1400, t2 = Date.now(), v = le({ ...base, 'src/main.tsx': `import { Routes, Route } from 'react-router-dom';\n${IMP}\nexport const App = () => <Routes><Route path="/x" element={<Sobre />} />\n${'<Route path="a">\n'.repeat(n)}<Route path="f" element={<Sobre />} />\n${'</Route>\n'.repeat(n)}</Routes>;` }), t3 = Date.now();
      certo(t3 - t2 < 2500 && lista(v).includes('/x src/Sobre.tsx'), `1400 <Route> uma dentro da outra: a leitura não trava (${t3 - t2} ms)`, lista(v).slice(0, 3));
    }
    { // milhares de roteadores num arquivo só (texto torto): ninguém tem tantos, e o começo fica em dúvida
      const app = `import { Routes, Route } from 'react-router-dom';\n${IMP}\nexport const App = () => <Routes><Route path="/x" element={<Sobre />} /></Routes>;\n`, t2 = Date.now();
      const r = [`${app}${'createWebHistory(\n'.repeat(18000)}`, `${app}${'createBrowserRouter([], {\n'.repeat(13000)}`, `${app}export const l = ${'<XRouter a={\n'.repeat(12000)}1${'}/>\n'.repeat(12000)};`].map((x) => le({ ...base, 'src/main.tsx': x })), t3 = Date.now();
      certo(t3 - t2 < 2500 && r.every((ix) => T.comecoDe(ix.s) === ''), `milhares de roteadores num arquivo só: a leitura não trava (${t3 - t2} ms)`);
    }
    for (const miolo of ['<template>\n'.repeat(18000), `<template>${'<!--'.repeat(50000)}</template>`, `<template><router-view /></template>${'<script \n'.repeat(35000)}`, `<template><router-view /></template>${'<script>\n'.repeat(35000)}`]) {
      const t2 = Date.now(), v = le({ 'package.json': JSON.stringify({ dependencies: { vue: '3', 'vue-router': '4' } }), 'src/router.js': "import { createRouter, createWebHistory } from 'vue-router';\nimport Mau from './Mau.vue';\nimport Ok from './Ok.vue';\nexport default createRouter({ history: createWebHistory(), routes: [{ path: '/m', component: Mau, children: [{ path: 'f', component: Ok }] }] });", 'src/Mau.vue': miolo, 'src/Ok.vue': '<template><main>ok</main></template>' }), t3 = Date.now();
      certo(t3 - t2 < 2500 && lista(v).includes('/m/f src/Ok.vue'), `página Vue enorme e torta: a leitura não trava (${t3 - t2} ms)`, lista(v));
    }
  }
}

/* ---------- página .html enorme e torta: a leitura não trava ---------- */
{
  const enche = (x, bytes = 120 * 1024) => x.repeat(Math.floor(bytes / x.length)), CAB = '<!doctype html><html><head></head><body>\n<a href="sobre.html">Sobre</a>\n';
  const tortas = {
    'link sem fim': `${CAB}${enche('<a \n')}`, 'formulário sem fim': `${CAB}${enche('<form \n')}`, 'base sem fim': `${CAB}${enche('<base \n')}`, 'comentário sem fim': `${CAB}${enche('<!--\n')}`,
    'título sem fim': `${CAB}${enche('<title>\n')}`, 'h1 sem fim': `${CAB}${enche('<h1>\n')}`, 'script dentro do título': `${CAB}<title>${enche('<script\n')}</title>`, 'sinais soltos no título': `${CAB}<title>${enche('<')}</title>`,
    'botão sem fim': `${CAB}${enche('<form action="x.html"><button>\n')}`, 'formulário um dentro do outro': `${CAB}${enche('<form action="x.html">\n')}</form>`,
    'mil trocas de endereço numa marca só': `${CAB}<p onclick="${enche("location='x.html';")}">ir</p>`, 'marca com troca e sem fecho': `${CAB}${enche("<p onclick=\"location='x.html'\">\n")}`,
  }, lentas = [];
  for (const [nome, src] of Object.entries(tortas)) {
    const t0 = Date.now(), telas = T.telasDe(P.indice(analisar(new Map([['index.html', src], ['sobre.html', '<!doctype html><html><head><title>Sobre</title></head><body>oi</body></html>']]))), 99).telas, ms = Date.now() - t0;
    if (ms > 700 || telas.length !== 2) lentas.push(`${nome}: ${ms} ms, ${telas.length} telas`);
  }
  igual(lentas, [], 'página .html enorme e torta (marca que não fecha, comentário aberto, formulário dentro de formulário): a leitura não trava');
}

/* ---------- o site dentro de uma pasta (public/), e as páginas que uma ferramenta gerou ---------- */
{
  const pag = (titulo, corpo = '', cabeca = '') => `<!doctype html>\n<html>\n<head><title>${titulo}</title>${cabeca}</head>\n<body>\n${corpo}\n</body>\n</html>`;
  const telas = (o) => T.telasDe(P.indice(analisar(new Map(Object.entries(o)))), 999).telas, rotas = (o) => telas(o).map((t) => t.rota).sort();
  const SITE = { 'package.json': JSON.stringify({ name: 'site', scripts: { start: 'serve public' } }), 'public/index.html': pag('Início', '<a href="/contato.html">Contato</a> <a href="blog/">Blog</a>'), 'public/contato.html': pag('Contato', '<a href="/">Voltar</a>'), 'public/blog/index.html': pag('Blog', '<a href="../contato.html">Contato</a>') };
  const t = telas(SITE), de = (r) => t.find((x) => x.rota === r);
  igual(t.map((x) => x.rota).sort(), ['/', '/blog/', '/contato.html'], 'o site que mora em public/ tem os endereços sem o nome da pasta');
  igual([de('/')?.arquivo, de('/contato.html')?.arquivo, de('/blog/')?.arquivo], ['public/index.html', 'public/contato.html', 'public/blog/index.html'], 'e cada tela continua apontando para o arquivo de verdade');
  igual([de('/')?.leva.map((x) => x.para).sort(), de('/contato.html')?.leva.map((x) => x.para), de('/blog/')?.leva.map((x) => x.para)], [['tela:/blog/', 'tela:/contato.html'], ['tela:/'], ['tela:/contato.html']], 'os links que começam na raiz do site acham a página');
  igual(T.enderecoDaTela('http://localhost:3000', de('/contato.html')?.rota ?? '/nao-achou'), 'http://localhost:3000/contato.html', 'o retrato é tirado no endereço em que o site serve a página');
  igual(rotas({ ...SITE, 'docs/index.html': pag('Manual'), 'docs/api.html': pag('API') }), ['/', '/blog/', '/contato.html'], 'com o site em public/, as páginas de outra pasta não são do site');
  igual(rotas({ 'index.html': pag('Início'), 'public/extra.html': pag('Extra') }), ['/', '/public/extra.html'], 'com página na raiz do projeto, a raiz do site é a do projeto');
  igual(rotas({ 'a/index.html': pag('A'), 'b/index.html': pag('B') }), ['/a/', '/b/'], 'pasta de nome qualquer não é tomada por raiz do site');
  igual(rotas({ 'verificacao-do-buscador.html': pag('ok'), 'public/index.html': pag('Início'), 'public/sobre.html': pag('Sobre') }), ['/', '/sobre.html'], 'uma página solta na raiz do projeto, sem index.html, não tira o site de public/');
  igual(rotas({ 'sobre.html': pag('Sobre'), 'contato.html': pag('Contato') }), ['/contato.html', '/sobre.html'], 'sem index.html em lugar nenhum, a raiz do site é a do projeto');
  igual(rotas({ 'WWW/index.html': pag('Início'), 'WWW/sobre.html': pag('Sobre') }), ['/', '/sobre.html'], 'www, static, site e as outras pastas conhecidas valem, com maiúscula ou não');
  igual(rotas({ 'docs/index.html': pag('Início'), 'static/index.html': pag('Outro') }), ['/docs/', '/static/'], 'entre duas pastas comuns, o trama não escolhe: a raiz é a do projeto, e nada fica de fora');
  igual(rotas({ 'public/index.html': pag('Um'), 'www/index.html': pag('Outro') }), ['/public/', '/www/'], 'nem entre duas pastas públicas');
  igual(rotas({ 'package.json': JSON.stringify({ devDependencies: { vite: '6' } }), 'vite.config.js': "export default { root: 'src', publicDir: '../public' };", 'src/index.html': pag('Início'), 'src/sobre.html': pag('Sobre'), 'public/404.html': pag('Não achei') }), ['/', '/404.html', '/sobre.html'], 'site do Vite em src/, com páginas em public/: as duas pastas são servidas na raiz');
  igual(rotas({ 'public/index.html': pag('<%= htmlWebpackPlugin.options.title %>'), 'public/sobre.html': pag('Sobre') }), ['/sobre.html'], 'a entrada de public/ é um modelo, montado na hora: as outras páginas continuam servidas na raiz');
  { // <base> enorme e torto
    const t0 = Date.now(), r = rotas({ 'index.html': pag('Início', '<a href="b">b</a>').replace('<head>', `<head><base href="/${'a'.repeat(150000)}/b">`), 'b.html': pag('B') });
    certo(Date.now() - t0 < 1500 && r.length === 2, `página com um <base> enorme: a leitura não trava (${Date.now() - t0} ms)`);
  }
  // a pasta do site é escolhida entre as páginas que valem: o que foi gerado e o que é modelo não tiram o site do lugar
  const typedoc = pag('API', '', '<meta name="generator" content="TypeDoc 0.27">');
  igual(rotas({ 'loja/index.html': pag('Loja'), 'loja/contato.html': pag('Contato'), 'docs/index.html': typedoc, 'docs/modules.html': typedoc }), ['/loja/', '/loja/contato.html'], 'um manual gerado em docs/ não esconde o site que mora em outra pasta');
  igual(rotas({ 'frontend/index.html': pag('Loja'), 'frontend/contato.html': pag('Contato'), 'docs/index.html': pag('Manual') }), ['/docs/', '/frontend/', '/frontend/contato.html'], 'uma página escrita à mão em docs/ não toma o lugar do site: com páginas fora dela, docs/ é só mais uma pasta');
  igual(rotas({ 'src/index.html': '<!doctype html><html><head><title><%= htmlWebpackPlugin.options.title %></title></head><body></body></html>', 'pages/a.html': pag('A'), 'pages/b.html': pag('B') }), ['/pages/a.html', '/pages/b.html'], 'o modelo do empacotador em src/ não é a entrada do site');
  igual(rotas({ 'src/index.html': pag('Início'), 'src/sobre.html': pag('Sobre') }), ['/', '/sobre.html'], 'com o site inteiro numa pasta comum (src, static, docs), ela é a raiz');
  igual(rotas({ 'index.html': pag('Relatório', '<table class="coverage-summary"><tr><td>90%</td></tr></table>'), 'sobre.html': pag('Sobre') }), ['/', '/sobre.html'], 'uma página do projeto com uma classe de nome parecido com a de um relatório continua sendo tela');
  // Vite sem framework: o index.html fica na raiz do projeto, e o que está em public/ é servido na raiz do site
  const VITE = { 'package.json': JSON.stringify({ name: 'site', devDependencies: { vite: '6' } }), 'index.html': pag('Início', '<a href="/sobre.html">Sobre</a> <a href="contato/">Contato</a>'), 'public/sobre.html': pag('Sobre', '<a href="/">Voltar</a>'), 'contato/index.html': pag('Contato') };
  const tv = telas(VITE);
  igual([tv.map((x) => `${x.rota} ${x.arquivo}`).sort(), tv.find((x) => x.rota === '/')?.leva.map((x) => x.para).sort(), tv.find((x) => x.rota === '/sobre.html')?.leva.map((x) => x.para)], [['/ index.html', '/contato/ contato/index.html', '/sobre.html public/sobre.html'], ['tela:/contato/', 'tela:/sobre.html'], ['tela:/']], 'num site Vite, a página de public/ tem o endereço sem o nome da pasta, e os links acham ela');
  igual(rotas({ ...VITE, 'package.json': JSON.stringify({ name: 'site' }), 'vite.config.js': 'export default {};' }), ['/', '/contato/', '/sobre.html'], 'vale também quando o Vite só aparece pela configuração dele');
  igual(rotas({ ...VITE, 'sobre.html': pag('Sobre da raiz') }), ['/', '/contato/', '/sobre.html'], 'duas páginas no mesmo endereço: fica uma só');
  // as páginas que uma ferramenta escreveu: relatório de cobertura, manual da API, vitrine de peças
  const GERADAS = {
    'htmlcov/index.html': pag('Coverage report'), 'storybook-static/index.html': pag('Storybook'), '_site/index.html': pag('Jekyll'), 'playwright-report/index.html': pag('Playwright'),
    'apidocs/index.html': pag('API'), 'coverage/lcov-report/index.html': pag('lcov'), 'tmp/rascunho.html': pag('Rascunho'),
    'docs/index.html': pag('Minha lib', '', '<meta name="generator" content="TypeDoc 0.27">'), 'docs/modules.html': pag('Módulos', '', '<meta name="generator" content="TypeDoc 0.27">'),
    'manual/index.html': pag('Bem-vindo', '', '<meta name="generator" content="Sphinx 7.2">'), 'manual/api.html': `<!-- Generated by javadoc -->\n${pag('API')}`,
    'ref/index.html': pag('JSDoc: Home'), 'cobertura/index.html': pag('Tudo', '<table class="coverage-summary"></table><div class="footer">Code coverage generated by <a href="https://istanbul.js.org/">istanbul</a></div>'),
  };
  igual(rotas({ 'package.json': JSON.stringify({ name: 'api', dependencies: { express: '4' } }), 'server.js': "const app = require('express')();\napp.get('/api/x', (q, r) => r.json({}));", ...GERADAS }), [], 'num projeto só de servidor, relatório, manual gerado e vitrine de peças não viram telas');
  igual(rotas({ 'index.html': pag('Início', '<a href="sobre.html">Sobre</a>'), 'sobre.html': pag('Sobre'), ...GERADAS }), ['/', '/sobre.html'], 'e num site, as telas são só as páginas do site');
  igual(rotas({ 'docs/index.html': pag('Padaria'), 'docs/cardapio.html': pag('Cardápio') }), ['/', '/cardapio.html'], 'um site escrito à mão em docs/ continua valendo');
}

/* ---------- do disco: o leitor de verdade abre as páginas da pasta, e não se afoga num site gerado ---------- */
{
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { ler } = exige('../electron/sistema/leitor.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-site-')), poe = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  const pag = (titulo, corpo = '') => `<!doctype html><html><head><title>${titulo}</title></head><body>${corpo}</body></html>`;
  poe('index.html', pag('Ateliê Linha Fina', '<a href="pecas.html">Peças</a>')); poe('pecas.html', pag('Peças', '<a href="./">Voltar</a>')); poe('dist/index.html', pag('Cópia')); poe('node_modules/x/index.html', pag('Biblioteca')); poe('.cache/velha.html', pag('Escondida'));
  for (let i = 0; i < 700; i++) for (const m of ['a-manual', 'z-manual']) poe(`${m}/gerado/pagina-${i}.html`, pag(`Manual ${i}`));
  poe('loja/carrinho.html', pag('Carrinho')); // mais perto da raiz que o manual: não pode ficar de fora
  const r = await ler(dir), telas = T.telasDe(P.indice(r.sistema), 999);
  igual(telas.telas.slice(0, 2).map((t) => [t.rota, t.nome, t.leva.map((x) => x.para)]), [['/', 'Ateliê Linha Fina', ['tela:/pecas.html']], ['/pecas.html', 'Peças', ['tela:/']]], 'lendo a pasta de verdade: as páginas viram telas, com o que leva de uma à outra');
  certo(!telas.telas.some((t) => /dist|node_modules|cache/.test(t.arquivo ?? '')), 'pasta gerada, de biblioteca ou escondida não é lida');
  certo(r.arquivos <= 610 && telas.telas.length <= 300, 'um site com centenas de páginas geradas não é lido inteiro', [r.arquivos, telas.telas.length]);
  certo(telas.telas.some((t) => t.rota === '/loja/carrinho.html'), 'e as páginas mais perto da raiz entram antes das do fundo');
  fs.rmSync(dir, { recursive: true, force: true });
}

/* ---------- a tela que encerra a sessão (sair, logout): fica sem retrato, e o app e a tela seguem a mesma regra ---------- */
{
  const R = exige('../electron/retratos.cjs');
  const sim = ['/sair', '/logout', '/conta/sair', '/auth/logout', '/sign-out', '/signout', '/sign_out', '/log-out', '/logoff', '/deslogar', '/desconectar', '/Sair', '/sair/', '/sair.html', '/painel/LOGOUT', '/api/auth/signout', '/encerrar-sessao'];
  const nao = ['/', '/entrar', '/login', '/sair-do-grupo', '/saida', '/pedidos/[id]', '/:sair', '/[logout]', '/logoutros', '/encerrar-pedido', '/produtos/sair-ganhando', ''];
  for (const r of sim) certo(T.encerraSessao(r) === true, `abrir ${r} encerra a sessão`);
  for (const r of nao) certo(T.encerraSessao(r) === false, `abrir ${r || '(vazio)'} não encerra`);
  for (const r of [...sim, ...nao]) igual(R.encerra(`http://localhost:3000${r}`), T.encerraSessao(r), `o app e a tela dizem o mesmo de ${r || '(vazio)'}`);
  igual([R.encerra('http://localhost:3000/s%61ir?de=menu#topo'), R.encerra('nada'), R.encerra(undefined)], [true, false, false], 'o app olha o caminho do endereço, já lido, e não se perde com o resto');
  // o exemplo que entra no endereço também conta: /conta/:acao com "sair" é a tela de sair
  igual(T.encerraSessao(T.rotaDe(T.enderecoDaTela('http://localhost:3000', '/conta/:acao', { acao: 'sair' }))), true, 'o endereço montado com um exemplo é olhado inteiro');
}

/* ---------- Remix: as rotas vêm do nome dos arquivos; moldura sem endereço e arquivo de apoio não são telas ---------- */
{
  const REMIX = {
    'package.json': JSON.stringify({ name: 'rx', dependencies: { '@remix-run/react': '2', '@remix-run/node': '2', react: '18' } }),
    'app/root.tsx': "import { Outlet } from '@remix-run/react';\nexport default function App() { return <html><body><Outlet /></body></html>; }",
    'app/routes/_auth.tsx': "import { Outlet } from '@remix-run/react';\nexport default function Auth() { return <section><Outlet /></section>; }",
    'app/routes/_auth.entrar.tsx': 'export default function Entrar() { return <h1>Entrar</h1>; }',
    'app/routes/_index.tsx': "import { Link } from '@remix-run/react';\nexport default function Index() { return <main><h1>Início</h1><Link to=\"/pedidos/12\">Pedido</Link><Link to=\"/sobre\">Sobre</Link></main>; }",
    'app/routes/sobre.tsx': 'export default function Sobre() { return <h1>Sobre</h1>; }',
    'app/routes/pedidos.$id.tsx': "export async function loader() { return null; }\nexport default function Pedido() { return <h1>Pedido</h1>; }",
    'app/routes/painel.tsx': "import { Outlet } from '@remix-run/react';\nexport default function Painel() { return <div><Outlet /></div>; }",
    'app/routes/painel._index.tsx': 'export default function PainelInicio() { return <h1>Painel</h1>; }',
    'app/routes/painel.relatorio/route.tsx': "import { Grafico } from './grafico';\nexport default function R() { return <Grafico />; }",
    'app/routes/painel.relatorio/grafico.tsx': 'export function Grafico() { return <svg />; }',
    'app/routes/arquivos.$.tsx': 'export default function A() { return <h1>Arquivos</h1>; }',
    'app/routes/sair.tsx': 'export default function Sair() { return <h1>Saindo</h1>; }',
  };
  const m = T.telasDe(le(REMIX)), de = (r) => m.telas.find((t) => t.rota === r);
  igual(m.telas.map((t) => t.rota).sort(), ['/', '/arquivos/$', '/entrar', '/painel', '/painel/relatorio', '/pedidos/$id', '/sair', '/sobre'], 'Remix: uma tela por rota, sem a moldura e sem o arquivo de apoio');
  igual(m.telas[0].rota, '/', 'a entrada vem primeiro');
  igual(de('/')?.arquivo, 'app/routes/_index.tsx', 'a entrada é o _index, e não a moldura sem endereço que vem antes dele na pasta');
  igual(de('/entrar')?.arquivo, 'app/routes/_auth.entrar.tsx', 'a tela de dentro da moldura fica com o endereço dela');
  igual(de('/painel')?.arquivo, 'app/routes/painel._index.tsx', 'com _index, a tela é ele, e o arquivo de fora é só a moldura');
  igual(de('/painel/relatorio')?.arquivo, 'app/routes/painel.relatorio/route.tsx', 'rota em pasta: quem vale é o route');
  igual(de('/')?.leva.map((x) => x.para).sort(), ['tela:/pedidos/$id', 'tela:/sobre'], 'os links da entrada viram fios');
  igual(T.enderecoDaTela('http://localhost:5173', '/pedidos/$id', T.exemplosDe(le(REMIX), de('/pedidos/$id'))), 'http://localhost:5173/pedidos/12', 'e o código do link serve de exemplo para o endereço');
  igual(T.pedacosDe('/arquivos/$'), ['resto'], 'o resto do endereço pede um exemplo');
  // sem _index, o arquivo de fora é a tela daquele endereço
  const m2 = T.telasDe(le({ 'package.json': REMIX['package.json'], 'app/routes/_index.tsx': REMIX['app/routes/_index.tsx'], 'app/routes/painel.tsx': REMIX['app/routes/painel.tsx'], 'app/routes/painel.relatorio.tsx': 'export default function R() { return <h1>R</h1>; }' }));
  igual(m2.telas.map((t) => [t.rota, t.arquivo]).sort(), [['/', 'app/routes/_index.tsx'], ['/painel', 'app/routes/painel.tsx'], ['/painel/relatorio', 'app/routes/painel.relatorio.tsx']], 'sem _index, o arquivo de fora continua sendo a tela');
}

/* ---------- React Router 7 (modo framework): as rotas estão escritas em app/routes.ts ---------- */
{
  const pacote = JSON.stringify({ name: 'rr', dependencies: { 'react-router': '7', react: '19' }, devDependencies: { '@react-router/dev': '7' } });
  const RR = {
    'package.json': pacote,
    'app/routes.ts': [
      "import { type RouteConfig, index, layout, prefix, route } from '@react-router/dev/routes';",
      'export default [',
      "  index('routes/home.tsx'),",
      "  route('sobre', './routes/sobre.tsx'),",
      "  // route('antiga', 'routes/antiga.tsx'),",
      "  layout('routes/auth/moldura.tsx', [route('entrar', 'routes/auth/entrar.tsx')]),",
      "  route('painel', 'routes/painel/moldura.tsx', [",
      "    index('routes/painel/inicio.tsx'),",
      "    route('pedidos/:id', 'routes/painel/pedido.tsx'),",
      '  ]),',
      "  ...prefix('loja', [index('routes/loja/inicio.tsx'), route(':slug', 'routes/loja/produto.tsx')]),",
      "  route('*', 'routes/nao-achou.tsx'),",
      '] satisfies RouteConfig;',
    ].join('\n'),
    'app/root.tsx': "import { Outlet } from 'react-router';\nexport default function App() { return <html><body><Outlet /></body></html>; }",
    'app/routes/home.tsx': "import { Link } from 'react-router';\nexport default function Home() { return <main><h1>Início</h1><Link to=\"/sobre\">Sobre</Link><Link to=\"/painel/pedidos/12\">Pedido</Link></main>; }",
    'app/routes/sobre.tsx': 'export default function Sobre() { return <h1>Sobre</h1>; }',
    'app/routes/antiga.tsx': 'export default function Antiga() { return <h1>Antiga</h1>; }',
    'app/routes/auth/moldura.tsx': "import { Outlet } from 'react-router';\nexport default function M() { return <section><Outlet /></section>; }",
    'app/routes/auth/entrar.tsx': 'export default function Entrar() { return <h1>Entrar</h1>; }',
    'app/routes/painel/moldura.tsx': "import { Outlet } from 'react-router';\nexport default function M() { return <div><Outlet /></div>; }",
    'app/routes/painel/inicio.tsx': 'export default function Inicio() { return <h1>Painel</h1>; }',
    'app/routes/painel/pedido.tsx': 'export default function Pedido() { return <h1>Pedido</h1>; }',
    'app/routes/loja/inicio.tsx': 'export default function Loja() { return <h1>Loja</h1>; }',
    'app/routes/loja/produto.tsx': 'export default function Produto() { return <h1>Produto</h1>; }',
    'app/routes/nao-achou.tsx': 'export default function N() { return <h1>404</h1>; }',
  };
  const m = T.telasDe(le(RR)), de = (r) => m.telas.find((t) => t.rota === r);
  igual(m.telas.map((t) => t.rota).sort(), ['/', '/entrar', '/loja', '/loja/:slug', '/painel', '/painel/pedidos/:id', '/sobre'], 'React Router 7: as telas são as do arquivo de rotas, com o endereço escrito lá');
  igual(m.telas[0].rota, '/', 'a entrada vem primeiro');
  igual([de('/')?.arquivo, de('/sobre')?.arquivo, de('/entrar')?.arquivo], ['app/routes/home.tsx', 'app/routes/sobre.tsx', 'app/routes/auth/entrar.tsx'], 'cada tela aponta para o arquivo que o arquivo de rotas diz');
  igual([de('/painel')?.arquivo, de('/painel/pedidos/:id')?.arquivo], ['app/routes/painel/inicio.tsx', 'app/routes/painel/pedido.tsx'], 'rota com filhas: a tela é a do index, e a de fora é a moldura');
  igual([de('/loja')?.arquivo, de('/loja/:slug')?.arquivo], ['app/routes/loja/inicio.tsx', 'app/routes/loja/produto.tsx'], 'o prefixo entra no endereço das telas de dentro');
  certo(!m.telas.some((t) => /antiga|nao-achou|moldura/.test(t.arquivo ?? '')), 'rota comentada, página de "não achei" e moldura não viram tela', m.telas.map((t) => t.arquivo));
  igual(de('/')?.leva.map((x) => x.para).sort(), ['tela:/painel/pedidos/:id', 'tela:/sobre'], 'os links da entrada viram fios');
  // quem pede as rotas pela pasta (flatRoutes) continua lido pela pasta, com o que mais estiver escrito
  const m2 = T.telasDe(le({
    'package.json': pacote,
    'app/routes.ts': "import { type RouteConfig, route } from '@react-router/dev/routes';\nimport { flatRoutes } from '@react-router/fs-routes';\nexport default [route('ajuda', 'paginas/ajuda.tsx'), ...(await flatRoutes())] satisfies RouteConfig;",
    'app/paginas/ajuda.tsx': 'export default function Ajuda() { return <h1>Ajuda</h1>; }',
    'app/routes/_index.tsx': 'export default function Home() { return <h1>Início</h1>; }',
    'app/routes/contato.tsx': 'export default function Contato() { return <h1>Contato</h1>; }',
  }));
  igual(m2.telas.map((t) => [t.rota, t.arquivo]).sort(), [['/', 'app/routes/_index.tsx'], ['/ajuda', 'app/paginas/ajuda.tsx'], ['/contato', 'app/routes/contato.tsx']], 'com flatRoutes, valem a pasta e as rotas escritas, juntas');
}

/* ---------- React Router 7: lista guardada numa constante, opções no meio, e o que não está nas rotas fica de fora ---------- */
{
  const pacote = JSON.stringify({ name: 'rr2', dependencies: { 'react-router': '7', react: '19' }, devDependencies: { '@react-router/dev': '7' } });
  const tela = (n) => `export default function ${n}() { return <h1>${n}</h1>; }`;
  const m = T.telasDe(le({
    'package.json': pacote,
    'app/routes.ts': [
      "import { type RouteConfig, index, layout, prefix, route } from '@react-router/dev/routes';",
      "const doPainel = [index('painel/inicio.tsx'), route('contas', 'painel/contas.tsx')];",
      "const daLoja: RouteConfig = [route('loja', 'loja/vitrine.tsx'), ...prefix('loja', [route(':slug', 'loja/produto.tsx')])];",
      "const rascunho = [route('rascunho', 'rascunho.tsx')];",
      'const rotas = [',
      '  index("inicio.tsx"),',
      "  route('painel', 'painel/moldura.tsx', { id: 'painel' }, doPainel),",
      "  layout('conta/moldura.tsx', { id: 'conta' }, [route('entrar', 'conta/entrar.tsx')]),",
      '  ...daLoja,',
      "  route(`ajuda/${'x'}`, 'ajuda.tsx'),",
      '] satisfies RouteConfig;',
      'export default rotas;',
    ].join('\n'),
    'app/inicio.tsx': tela('Inicio'), 'app/painel/moldura.tsx': tela('Moldura'), 'app/painel/inicio.tsx': tela('Painel'), 'app/painel/contas.tsx': tela('Contas'),
    'app/conta/moldura.tsx': tela('MolduraConta'), 'app/conta/entrar.tsx': tela('Entrar'), 'app/loja/vitrine.tsx': tela('Vitrine'), 'app/loja/produto.tsx': tela('Produto'),
    'app/rascunho.tsx': tela('Rascunho'), 'app/ajuda.tsx': tela('Ajuda'),
  }));
  igual(m.telas.map((t) => [t.rota, t.arquivo]).sort(), [['/', 'app/inicio.tsx'], ['/entrar', 'app/conta/entrar.tsx'], ['/loja', 'app/loja/vitrine.tsx'], ['/loja/:slug', 'app/loja/produto.tsx'], ['/painel', 'app/painel/inicio.tsx'], ['/painel/contas', 'app/painel/contas.tsx']],
    'lista numa constante, opções antes das filhas e lista espalhada: cada tela no endereço certo; a lista que ninguém usa e o endereço montado por código ficam de fora');
  // sem uma lista escrita para ler, o trama não inventa telas a partir dos arquivos da pasta
  const m3 = T.telasDe(le({ 'package.json': pacote, 'app/routes.ts': "import { rotas } from './minhas-rotas';\nexport default rotas;", 'app/routes/home.tsx': tela('Home') }));
  certo(!m3.telas.some((t) => t.rota === '/home'), 'rotas que vêm de outro arquivo: o nome do arquivo da pasta não vira endereço', m3.telas.map((t) => t.rota));
  // a rota-mãe com tela própria: sem um index dentro dela, abrir o endereço mostra a própria mãe
  const comMae = T.telasDe(le({
    'package.json': pacote,
    'app/routes.ts': "import { index, layout, route } from '@react-router/dev/routes';\nexport default [index('inicio.tsx'), route('clientes', 'clientes.tsx', [route(':id', 'cliente.tsx')]), route('conta', 'conta.tsx', [layout('dentro.tsx', [index('resumo.tsx')])]), route('admin', 'guarda.tsx', [route('contas', 'contas.tsx')])];",
    'app/inicio.tsx': tela('Inicio'), 'app/clientes.tsx': "import { Outlet } from 'react-router';\nexport default function Clientes() { return <main><h1>Clientes</h1><ul /><Outlet /></main>; }", 'app/cliente.tsx': tela('Cliente'),
    'app/conta.tsx': "import { Outlet } from 'react-router';\nexport default function Conta() { return <main><h1>Conta</h1><Outlet /></main>; }", 'app/dentro.tsx': "import { Outlet } from 'react-router';\nexport default function Dentro() { return <section><Outlet /></section>; }", 'app/resumo.tsx': tela('Resumo'),
    'app/guarda.tsx': "import { Navigate, Outlet } from 'react-router';\nexport default function Guarda() { const u = usaConta(); return u ? <Outlet /> : <Navigate to=\"/\" />; }", 'app/contas.tsx': tela('Contas'),
  }));
  igual(comMae.telas.map((t) => `${t.rota} ${t.arquivo}`).sort(), ['/ app/inicio.tsx', '/admin/contas app/contas.tsx', '/clientes app/clientes.tsx', '/clientes/:id app/cliente.tsx', '/conta app/resumo.tsx'],
    'React Router 7: a mãe com tela própria e sem index é um cartão; a que tem index (mesmo dentro de um layout) e o guarda, não');
  // createRoutesFromElements com a tela carregada só na hora
  const naHora = T.telasDe(le({
    'package.json': JSON.stringify({ name: 'l', dependencies: { react: '19', 'react-router-dom': '7' } }),
    'src/main.tsx': "import { createBrowserRouter, createRoutesFromElements, Route } from 'react-router-dom';\nimport Inicio from './Inicio';\nexport const router = createBrowserRouter(createRoutesFromElements(<Route path=\"/\"><Route index element={<Inicio />} /><Route path=\"sobre\" lazy={() => import('./paginas/Sobre')} /></Route>));",
    'src/Inicio.tsx': tela('Inicio'), 'src/paginas/Sobre.tsx': 'export function Component() { return <h1>Sobre</h1>; }',
  }));
  igual(naHora.telas.map((t) => `${t.rota} ${t.arquivo}`).sort(), ['/ src/Inicio.tsx', '/sobre src/paginas/Sobre.tsx'], 'a rota escrita com lazy, dentro de createRoutesFromElements, também é um cartão');
}

/* ---------- o que não é tela: redirecionamento, página de erro, moldura sem endereço, janela que intercepta outra ---------- */
{
  const tela = (n) => `export default function ${n}() { return <h1>${n}</h1>; }`;
  // React Router: a rota que só manda para outra não tem tela própria
  const rr = T.telasDe(le({
    'package.json': JSON.stringify({ name: 'a', dependencies: { react: '18', 'react-router-dom': '6' } }),
    'src/App.tsx': "import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';\nimport Inicio from './Inicio';\nexport default function App() { return <BrowserRouter><Routes>\n<Route path=\"/\" element={<Inicio />} />\n<Route path=\"/antigo\" element={<Navigate to=\"/\" replace />} />\n<Route path=\"*\" element={<Navigate to=\"/\" />} />\n</Routes></BrowserRouter>; }",
    'src/Inicio.tsx': tela('Inicio'),
  }));
  igual(rr.telas.map((t) => t.rota), ['/'], 'React Router: a rota que só redireciona não vira cartão');
  // Next (app): a janela que intercepta outra rota e o pedaço paralelo não têm endereço próprio
  const nx = T.telasDe(le({
    'package.json': JSON.stringify({ name: 'n', dependencies: { next: '15', react: '19' } }),
    'app/@painel/page.tsx': tela('Pedaco'), 'app/page.tsx': tela('Inicio'), 'app/loja/page.tsx': tela('Loja'),
    'app/loja/@modal/(.)produto/[id]/page.tsx': tela('Janela'), 'app/loja/@modal/default.tsx': 'export default function D() { return null; }',
    'app/loja/produto/[id]/page.tsx': tela('Produto'), 'app/(..)fotos/page.tsx': tela('Fotos'),
  }));
  igual(nx.telas.map((t) => [t.rota, t.arquivo]), [['/', 'app/page.tsx'], ['/loja', 'app/loja/page.tsx'], ['/loja/produto/[id]', 'app/loja/produto/[id]/page.tsx']], 'Next: a tela de cada endereço é a página dele, e não o pedaço paralelo nem a janela que intercepta');
  // Next (pages): as páginas de erro não são telas do sistema
  const np = T.telasDe(le({ 'package.json': JSON.stringify({ name: 'p', dependencies: { next: '14', react: '18' } }), 'pages/index.tsx': tela('Home'), 'pages/sobre.tsx': tela('Sobre'), 'pages/404.tsx': tela('NaoAchou'), 'pages/500.tsx': tela('Quebrou'), 'pages/_app.tsx': tela('App') }));
  igual(np.telas.map((t) => t.rota), ['/', '/sobre'], 'Next (pages): 404 e 500 ficam de fora');
  // Vue Router: a tela importada no alto do arquivo aponta para o arquivo dela
  const vue = T.telasDe(le({
    'package.json': JSON.stringify({ name: 'v', dependencies: { vue: '3', 'vue-router': '4' } }),
    'src/router/index.ts': "import { createRouter, createWebHistory } from 'vue-router';\nimport Home from '../views/Home.vue';\nexport default createRouter({ history: createWebHistory(), routes: [{ path: '/', component: Home }, { path: '/sobre', component: () => import('../views/Sobre.vue') }] });",
    'src/views/Home.vue': '<script setup>\nconst nome = "Home";\n</script>\n<template><h1>{{ nome }}</h1></template>', 'src/views/Sobre.vue': '<template><h1>Sobre</h1></template>',
  }));
  igual(vue.telas.map((t) => [t.rota, t.arquivo]), [['/', 'src/views/Home.vue'], ['/sobre', 'src/views/Sobre.vue']], 'Vue Router: cada tela aponta para o arquivo dela, importada no alto ou só na hora');
  // TanStack Router: moldura sem endereço, grupo, pedaço que foge da moldura e a tela de início de uma pasta
  const rota = (id, n) => `import { createFileRoute } from '@tanstack/react-router';\nexport const Route = createFileRoute('${id}')({ component: ${n} });\nfunction ${n}() { return <h1>${n}</h1>; }`;
  const ts = T.telasDe(le({
    'package.json': JSON.stringify({ name: 't', dependencies: { react: '19', '@tanstack/react-router': '1' } }),
    'src/routes/__root.tsx': "import { createRootRoute, Outlet } from '@tanstack/react-router';\nexport const Route = createRootRoute({ component: () => <Outlet /> });",
    'src/routes/_auth.tsx': rota('/_auth', 'Moldura'), 'src/routes/_auth.conta.tsx': rota('/_auth/conta', 'Conta'), 'src/routes/index.tsx': rota('/', 'Inicio'),
    'src/routes/posts.tsx': rota('/posts', 'MolduraPosts'), 'src/routes/posts/index.tsx': rota('/posts/', 'Posts'), 'src/routes/posts_.$postId.edit.tsx': rota('/posts_/$postId/edit', 'Editar'),
    'src/routes/(ajuda)/duvidas.tsx': rota('/(ajuda)/duvidas', 'Duvidas'),
  }));
  igual(ts.telas.map((t) => [t.rota, t.arquivo]).sort(), [['/', 'src/routes/index.tsx'], ['/conta', 'src/routes/_auth.conta.tsx'], ['/duvidas', 'src/routes/(ajuda)/duvidas.tsx'], ['/posts', 'src/routes/posts/index.tsx'], ['/posts/$postId/edit', 'src/routes/posts_.$postId.edit.tsx']],
    'TanStack Router: o endereço de cada tela sem a moldura, sem o grupo e sem o sublinhado; no endereço da pasta, vale a tela de início');
  const comGuarda = T.telasDe(le({
    'package.json': JSON.stringify({ name: 't', dependencies: { react: '19', '@tanstack/react-router': '1' } }), 'src/routes/index.tsx': rota('/', 'Inicio'),
    'src/routes/app.tsx': "import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';\nexport const Route = createFileRoute('/app')({ beforeLoad: () => { throw redirect({ to: '/' }); }, component: () => <Outlet /> });",
    'src/routes/conta.tsx': "import { createFileRoute, Outlet } from '@tanstack/react-router';\nexport const Route = createFileRoute('/conta')({ component: Guarda });\nfunction Guarda() { const u = usaConta(); return u ? <Outlet /> : <p>Carregando…</p>; }",
    'src/routes/app/painel.tsx': rota('/app/painel', 'Painel'),
  }));
  igual(comGuarda.telas.map((t) => t.rota).sort(), ['/', '/app/painel'], 'TanStack Router por arquivo: a rota que só deixa passar as filhas não é um cartão');
  // TanStack Router por código: a mãe de cada rota é a que `getParentRoute` diz, e não a que está em volta dela no arquivo
  const pg = (n) => `export function ${n}() { return <h1>${n}</h1>; }`;
  const porCodigo = T.telasDe(le({
    'package.json': JSON.stringify({ name: 't', dependencies: { react: '19', '@tanstack/react-router': '1' } }),
    'src/main.tsx': [
      "import { createRootRoute, createRoute, createRouter, Outlet } from '@tanstack/react-router';",
      "import { Inicio, Posts, Post, Conta, Clientes, Cliente } from './telas';",
      "import { rotaDeAjuda } from './ajuda';",
      'const raiz = createRootRoute({ component: () => <Outlet /> });',
      "const inicio = createRoute({ getParentRoute: () => raiz, path: '/', component: Inicio });",
      "export const posts = createRoute({ getParentRoute: () => raiz, path: 'posts', loader: () => busca() }).lazy(() => import('./posts.lazy').then((d) => d.Route));",
      "const postsInicio = createRoute({ getParentRoute: () => posts, path: '/', component: Posts });",
      "const post = createRoute({ getParentRoute: () => posts, path: '$postId', component: Post });",
      "const semEndereco = createRoute({ getParentRoute: () => raiz, id: '_dentro', component: () => <Outlet /> });",
      "const conta = createRoute({ getParentRoute: () => semEndereco, path: '/conta', component: Conta });",
      "const clientes = createRoute({ getParentRoute: () => raiz, path: 'clientes', component: Clientes });",
      "const cliente = createRoute({ getParentRoute: () => clientes, path: '$id', component: Cliente });",
      "export const router = createRouter({ routeTree: raiz.addChildren([inicio, posts.addChildren([postsInicio, post]), semEndereco.addChildren([conta]), clientes.addChildren([cliente]), rotaDeAjuda]) });",
    ].join('\n'),
    'src/ajuda.tsx': "import { createRoute } from '@tanstack/react-router';\nimport { posts } from './main';\nimport { naoAchada } from 'pacote-de-fora';\nimport { Ajuda, Solta } from './telas';\nexport const rotaDeAjuda = createRoute({ getParentRoute: () => posts, path: 'ajuda', component: Ajuda });\nexport const solta = createRoute({ getParentRoute: () => naoAchada, path: 'solta', component: Solta });",
    'src/telas.tsx': [...['Inicio', 'Posts', 'Post', 'Conta', 'Cliente', 'Ajuda', 'Solta'].map(pg), "import { Outlet } from '@tanstack/react-router';\nexport function Clientes() { return <main><h1>Clientes</h1><Outlet /></main>; }"].join('\n'),
  }), 99);
  const nela = le({ 'package.json': JSON.stringify({ name: 't', dependencies: { react: '19', 'react-router-dom': '7', '@tanstack/react-router': '1' } }),
    'src/routes/x.tsx': "import { createFileRoute } from '@tanstack/react-router';\nexport const Route = createFileRoute('/x')({ component: Xis });\nfunction Xis() { return <button onClick={() => fetch('/api/xis')}>Xis</button>; }",
    'src/App.tsx': "import { Routes, Route } from 'react-router-dom';\nexport default function App() { return <Routes><Route path=\"/y\" element={<Ipsilon />} /></Routes>; }\nfunction Ipsilon() { return <button onClick={() => fetch('/api/ipsilon')}>Y</button>; }" });
  igual(T.telasDe(nela).telas.map((t) => `${t.rota} ${t.arquivo}:${t.linha}`).sort(), ['/x src/routes/x.tsx:3', '/y src/App.tsx:3'], 'a função da tela escrita no mesmo arquivo da rota é achada: o cartão aponta para ela, e não para o começo do arquivo');
  igual(porCodigo.telas.map((t) => (t.solta ? `sem endereço ${t.nome}` : t.rota)).sort(), ['/', '/clientes', '/clientes/$id', '/conta', '/posts', '/posts/$postId', '/posts/ajuda', 'sem endereço Solta'],
    'TanStack Router por código: o endereço junta o das rotas-mãe (também a de outro arquivo), e a rota de mãe desconhecida não ganha um endereço inventado');
  { // milhares de rotas por código, uma dentro da outra, e uma que aponta para ela mesma
    const n = 3000, t0 = Date.now(), linhasDe = Array.from({ length: n }, (_, i) => `const r${i} = createRoute({ getParentRoute: () => r${i ? i - 1 : n - 1}, path: 'a', component: A });`).join('\n');
    const m = T.telasDe(le({ 'package.json': JSON.stringify({ name: 't', dependencies: { react: '19', '@tanstack/react-router': '1' } }), 'src/main.tsx': `import { createRoute } from '@tanstack/react-router';\nfunction A() { return <h1>a</h1>; }\n${linhasDe}` }), 99);
    certo(Date.now() - t0 < 2500 && m.telas.every((t) => t.solta), `rotas por código em roda, uma apontando para a outra: a leitura não trava (${Date.now() - t0} ms)`);
  }
}

/* ---------- projeto sem rotas: a entrada tem endereço; a tela achada só pela pasta, não ---------- */
{
  const tela = (n) => `export default function ${n}() { return <h1>${n}</h1>; }`;
  const ABAS = {
    'package.json': JSON.stringify({ name: 'abas', dependencies: { react: '19', 'react-dom': '19' }, devDependencies: { vite: '6' } }),
    'index.html': '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',
    'src/main.tsx': "import { createRoot } from 'react-dom/client';\nimport App from './App';\ncreateRoot(document.getElementById('root')!).render(<App />);",
    'src/App.tsx': "import { useState } from 'react';\nimport Painel from './pages/Painel';\nimport Clientes from './pages/Clientes';\nexport default function App() { const [aba, setAba] = useState('painel'); return <main><button onClick={() => setAba('clientes')}>Clientes</button>{aba === 'painel' ? <Painel /> : <Clientes />}</main>; }",
    'src/pages/Painel.tsx': tela('Painel'), 'src/pages/Clientes.tsx': tela('Clientes'),
  };
  const m = T.telasDe(le(ABAS)), de = (r) => m.telas.find((t) => t.rota === r);
  igual(m.telas.map((t) => [t.rota, t.arquivo, t.solta === true]), [['/', 'src/App.tsx', false], ['/clientes', 'src/pages/Clientes.tsx', true], ['/painel', 'src/pages/Painel.tsx', true]],
    'sem rotas no código: a entrada é o App, no endereço da raiz; as telas achadas pela pasta vêm marcadas, sem endereço próprio');
  igual([T.enderecoDe('http://localhost:5173', de('/')), T.enderecoDe('http://localhost:5173', de('/clientes')), T.enderecoDe('http://localhost:5173', de('/painel'))], ['http://localhost:5173/', '', ''],
    'só a entrada tem endereço para abrir e fotografar: o nome tirado do arquivo não é endereço');
  certo(P.emTexto(le(ABAS), 'tela:/clientes').startsWith('# Tela: Clientes (src/pages/Clientes.tsx:1)') && P.emTexto(le(ABAS), 'tela:/').startsWith('# Tela: Início / (src/App.tsx:'), 'o texto da tela, para copiar ou dar a um agente, também não traz o endereço que não existe', [P.emTexto(le(ABAS), 'tela:/clientes').split('\n')[0], P.emTexto(le(ABAS), 'tela:/').split('\n')[0]]);
  igual(de('/clientes').pedacos, [], 'e uma tela sem endereço não pede exemplo de endereço');
  // com rotas de verdade, nada muda: toda tela tem o endereço dela
  const rr = T.telasDe(le({ 'package.json': JSON.stringify({ name: 'r', dependencies: { react: '19', 'react-router-dom': '7' } }), 'src/App.tsx': "import { Routes, Route } from 'react-router-dom';\nimport Painel from './pages/Painel';\nexport default function App() { return <Routes><Route path=\"/painel\" element={<Painel />} /></Routes>; }", 'src/pages/Painel.tsx': tela('Painel') }));
  igual(rr.telas.map((t) => [t.rota, t.solta === true, T.enderecoDe('http://localhost:5173', t)]), [['/painel', false, 'http://localhost:5173/painel']], 'com rota escrita no código, a tela tem endereço');
  // app de celular (React Navigation): os nomes das telas não são endereços de site
  const rn = T.telasDe(le({
    'package.json': JSON.stringify({ name: 'cel', dependencies: { react: '18', 'react-native': '0.76', '@react-navigation/native': '7', '@react-navigation/native-stack': '7' } }),
    'App.tsx': "import { NavigationContainer } from '@react-navigation/native';\nimport { createNativeStackNavigator } from '@react-navigation/native-stack';\nimport Inicio from './telas/Inicio';\nimport Perfil from './telas/Perfil';\nconst Stack = createNativeStackNavigator();\nexport default function App() { return <NavigationContainer><Stack.Navigator><Stack.Screen name=\"Inicio\" component={Inicio} /><Stack.Screen name=\"Perfil\" component={Perfil} /></Stack.Navigator></NavigationContainer>; }",
    'telas/Inicio.tsx': tela('Inicio'), 'telas/Perfil.tsx': tela('Perfil'),
  }));
  certo(rn.telas.length === 2 && rn.telas.every((t) => t.solta === true && T.enderecoDe('http://localhost:8081', t) === ''), 'tela de app de celular: aparece no cartão, mas sem endereço de site para abrir', rn.telas.map((t) => [t.rota, t.solta]));
}

/* ---------- SvelteKit e Nuxt: a pasta diz o endereço ---------- */
{
  const sk = T.telasDe(le({
    'package.json': JSON.stringify({ name: 'sk', devDependencies: { '@sveltejs/kit': '2', svelte: '5', vite: '6' } }),
    'src/routes/+layout.svelte': '<nav><a href="/">Início</a></nav>\n<slot />',
    'src/routes/+page.svelte': '<h1>Início</h1>',
    'src/routes/produtos/+page.svelte': '<h1>Produtos</h1>',
    'src/routes/produtos/+page.server.ts': 'export async function load() { return { itens: [] }; }',
    'src/routes/produtos/[id]/+page.svelte': '<h1>Produto</h1>',
    'src/routes/(conta)/perfil/+page.svelte': '<h1>Perfil</h1>',
    'src/routes/api/ping/+server.ts': 'export function GET() { return new Response("ok"); }',
  }));
  igual(sk.telas.map((t) => [t.rota, t.arquivo]), [['/', 'src/routes/+page.svelte'], ['/perfil', 'src/routes/(conta)/perfil/+page.svelte'], ['/produtos', 'src/routes/produtos/+page.svelte'], ['/produtos/[id]', 'src/routes/produtos/[id]/+page.svelte']], 'SvelteKit: uma tela por +page.svelte, o grupo entre parênteses sai do endereço e a API não é tela');
  igual(T.pedacosDe('/produtos/[id]'), ['id'], 'e o pedaço que muda pede um exemplo');
  const nx = T.telasDe(le({
    'package.json': JSON.stringify({ name: 'nx', dependencies: { nuxt: '3', vue: '3' } }),
    'app.vue': '<template><NuxtPage /></template>',
    'pages/index.vue': '<template><h1>Início</h1></template>',
    'pages/sobre.vue': '<template><h1>Sobre</h1></template>',
    'pages/produtos/index.vue': '<template><h1>Produtos</h1></template>',
    'pages/produtos/[id].vue': '<template><h1>Produto</h1></template>',
    'server/api/ping.get.ts': 'export default defineEventHandler(() => "ok")',
  }));
  igual(nx.telas.map((t) => [t.rota, t.arquivo]), [['/', 'pages/index.vue'], ['/produtos', 'pages/produtos/index.vue'], ['/produtos/[id]', 'pages/produtos/[id].vue'], ['/sobre', 'pages/sobre.vue']], 'Nuxt: uma tela por arquivo da pasta pages');
  const nx4 = T.telasDe(le({ 'package.json': JSON.stringify({ name: 'nx4', dependencies: { nuxt: '4', vue: '3' } }), 'app/pages/index.vue': '<template><h1>Início</h1></template>', 'app/pages/conta/[id].vue': '<template><h1>Conta</h1></template>' }));
  igual(nx4.telas.map((t) => t.rota), ['/', '/conta/[id]'], 'Nuxt 4: a pasta pages dentro de app');
}

/* ---------- o endereço que o terminal conta: só o da última rodada do comando ---------- */
{
  const antes = '$ npm run dev\r\n  VITE v6  ready\r\n  \u001b[32m➜\u001b[39m  Local:   http://localhost:5173/\r\n^C\r\n', depois = '$ npm run dev\r\nPort 5173 is in use, trying another one...\r\n  ➜  Local:   http://localhost:5174/\r\n';
  igual(doTerminal(antes + depois, 5173), 'http://localhost:5173/', 'a saída inteira: ganha a porta de sempre, mesmo sendo de uma rodada antiga');
  igual(doTerminal(ultimaRodada(antes + depois, 'npm run dev'), 5173), 'http://localhost:5174/', 'só a última rodada: vale a porta em que o projeto subiu agora');
  igual(doTerminal(ultimaRodada(antes, 'npm run dev'), 5173), 'http://localhost:5173/', 'uma rodada só: o endereço dela');
  igual(ultimaRodada(antes + depois, ''), antes + depois, 'sem saber o comando, devolve tudo');
  igual(ultimaRodada(antes + depois, 'pnpm dev'), antes + depois, 'o comando não aparece na saída: devolve tudo');
  igual(doTerminal(ultimaRodada('$ \u001b[1mnpm run dev\u001b[0m\r\nLocal: http://localhost:3000/\r\n$ \u001b[1mnpm run dev\u001b[0m\r\nouvindo\r\n', 'npm run dev'), 3000), '', 'a última rodada ainda não contou endereço: o da rodada antiga não vale');
  igual(doTerminal(ultimaRodada('$ npm install && npm run dev\r\nLocal: http://localhost:3000/\r\n', 'npm run dev'), 3000), 'http://localhost:3000/', 'o comando vem depois da instalação, na mesma linha');
}

/* ---------- quando a câmera fotografa sem ninguém pedir ---------- */
{
  const tela = (id) => ({ id, url: `http://localhost:5173/${id}` }), itens = [tela('a'), tela('b'), tela('c')], f = (quando) => ({ foto: 'data:x', quando }), ids = (p) => p?.itens.map((x) => x.id);
  const base = { itens, fotos: {}, tentadas: new Set(), codigo: 'S1', valeu: 'S1', estilo: false, desde: 1000, mudouEm: 0, ultima: 0, falhas: 0, leve: false, agora: 50_000 };
  const todas = { a: f(10), b: f(20), c: f(30) };
  let p = T.rodadaDevida({ ...base, valeu: '' });
  igual([ids(p), p?.inteira, p?.em], [['a', 'b', 'c'], true, 50_000], 'primeira vez no projeto: todas as telas, na hora, e a rodada vale como inteira');
  igual(T.rodadaDevida({ ...base, fotos: todas }), null, 'voltar à aba com o código igual e todas as telas com retrato: nada a fotografar');
  p = T.rodadaDevida({ ...base, fotos: { a: f(10), c: f(30) } });
  igual([ids(p), p?.inteira, p?.em], [['b'], false, 50_000], 'uma tela nova sem retrato: só ela, na hora, e isso não vale como rodada inteira');
  igual(T.rodadaDevida({ ...base, fotos: { a: f(10), c: f(30) }, tentadas: new Set(['b']) }), null, 'a tela que a câmera já tentou sozinha não é tentada de novo a cada visita');
  igual(T.rodadaDevida({ ...base, fotos: { a: f(10), b: { foto: '', quando: 0 }, c: f(30) }, tentadas: new Set(['b']) }), null, 'nem a que tentou e ficou sem foto');
  p = T.rodadaDevida({ ...base, codigo: 'S2', fotos: { a: f(30), c: f(10) }, desde: 40_000 });
  igual([ids(p), p?.inteira, p?.em], [['b', 'c', 'a'], true, 50_000], 'o código mudou com a aba fechada: tudo de novo, na hora; primeiro a tela sem retrato, depois o retrato mais antigo');
  p = T.rodadaDevida({ ...base, codigo: 'S2', fotos: todas, desde: 49_000, mudouEm: 49_000, ultima: 45_000 });
  igual([ids(p), p?.em], [['a', 'b', 'c'], 45_000 + T.INTERVALO], 'mudança vista ao vivo, logo depois de uma rodada: espera o intervalo desde a última');
  p = T.rodadaDevida({ ...base, codigo: 'S2', fotos: todas, desde: 49_000, mudouEm: 49_000, ultima: 1000 });
  igual(p?.em, 49_000 + T.ASSENTA, 'mudança vista ao vivo, com a última rodada longe: espera só o código assentar');
  p = T.rodadaDevida({ ...base, codigo: 'S2', fotos: { a: f(41_000), b: f(20), c: f(42_000) }, desde: 40_000 });
  igual([ids(p), p?.inteira], [['b'], true], 'rodada interrompida: o que já foi fotografado depois da mudança não repete');
  p = T.rodadaDevida({ ...base, codigo: 'S2', fotos: { a: f(41_000), b: f(41_500), c: f(42_000) }, desde: 40_000 });
  igual([ids(p), p?.inteira], [[], true], 'tudo já fotografado depois da mudança: rodada inteira sem tela nenhuma (os retratos passam a valer)');
  p = T.rodadaDevida({ ...base, estilo: true, fotos: todas, desde: 49_000, mudouEm: 49_000 });
  igual([ids(p), p?.inteira], [['a', 'b', 'c'], true], 'só uma folha de estilo mudou: os retratos se renovam');
  igual(T.rodadaDevida({ ...base, leve: true, codigo: 'S2', valeu: '' }), null, 'no modo leve a câmera não trabalha sozinha, nem na primeira vez');
  igual(T.rodadaDevida({ ...base, codigo: '', valeu: 'S1', fotos: todas }), null, 'sem saber o código de agora (a leitura é da cópia de um agente): nada de renovar');
  igual(ids(T.rodadaDevida({ ...base, codigo: '', valeu: 'S1', fotos: { a: f(10) } })), ['b', 'c'], 'e as telas sem retrato continuam ganhando o delas');
  igual(T.rodadaDevida({ ...base, itens: [], valeu: '' }), null, 'projeto parado (nenhuma tela com endereço): nada');
  p = T.rodadaDevida({ ...base, valeu: '', falhas: 1, ultima: 40_000 });
  igual(p?.em, 40_000 + T.INTERVALO * 2, 'o projeto não respondeu uma vez: a câmera tenta de novo, com mais calma');
  igual(T.rodadaDevida({ ...base, valeu: '', falhas: 2, ultima: 40_000 })?.em, 40_000 + T.INTERVALO * 4, 'duas vezes: espera o dobro');
  igual(T.rodadaDevida({ ...base, valeu: '', falhas: T.MAX_FALHAS, ultima: 40_000 }), null, 'três vezes seguidas: para de tentar sozinha, até a pessoa pedir ou o projeto voltar');
}

/* ---------- o que a vista guarda por projeto tem teto: os projetos mais antigos saem ---------- */
{
  const loja = new Map(); globalThis.localStorage = { getItem: (k) => loja.get(k) ?? null, setItem: (k, v) => { loja.set(k, String(v)); }, removeItem: (k) => { loja.delete(k); } };
  const G = await import('../src/components/telas/guardado.ts');
  for (let i = 0; i < G.MAX_PROJETOS + 30; i++) G.guardar(G.ENDERECO, `/projetos/p${i}`, `http://localhost:${3000 + i}`);
  const chaves = () => Object.keys(G.ler(G.ENDERECO));
  igual([chaves().length, chaves()[0], G.enderecoGuardado(`/projetos/p${G.MAX_PROJETOS + 29}`), G.enderecoGuardado('/projetos/p0')], [G.MAX_PROJETOS, '/projetos/p30', `http://localhost:${3000 + G.MAX_PROJETOS + 29}`, ''], 'passou do teto de projetos: os que foram guardados há mais tempo saem, e os novos ficam');
  G.guardar(G.ENDERECO, '/projetos/p30', 'http://localhost:9999'); G.guardar(G.ENDERECO, '/projetos/novo', 'http://localhost:1');
  igual([G.enderecoGuardado('/projetos/p30'), G.enderecoGuardado('/projetos/p31'), chaves().length], ['http://localhost:9999', '', G.MAX_PROJETOS], 'o projeto mexido agora volta para o fim da fila: quem sai é o seguinte');
  G.guardar(G.ENDERECO, '/projetos/novo', undefined);
  igual([G.enderecoGuardado('/projetos/novo'), chaves().length], ['', G.MAX_PROJETOS - 1], 'e apagar um continua apagando só ele');
  delete globalThis.localStorage;
}

console.log(erros.length ? `${erros.join('\n')}\ntelas-projeto: ${erros.length} de ${n} falharam` : `telas-projeto: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
