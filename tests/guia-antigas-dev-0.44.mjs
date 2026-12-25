/** Refaz as fotos antigas do Guia que saem da versão web (0.44): os cards de desenvolvimento, a cena 3D e o manual em HTML, com a tela de agora.
 *  A ponte de mentira (tests/apoio/ponte-tela.cjs) faz o papel do app, sem rede nenhuma. Pessoas, empresas, repositórios e dados são inventados.
 *  As que precisam do app de verdade (mapa do sistema, boletim, painel, treinar…) saem de guia-antigas-app-0.44.mjs. Precisa do build em 4173 ou em BASE.
 *   node tests/guia-antigas-dev-0.44.mjs [pasta: public/guia] [nomes…]   (sem nomes, tira todas; ESPIAR=pasta guarda a tela de quem falhou) */
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import { gravarProjeto } from './util-projeto.mjs';
const pede = createRequire(import.meta.url), { chromium, espera, abrirTela } = pede('./apoio/ponte-tela.cjs'), { scan: lerPasta } = pede('../electron/projeto.cjs');
const [pasta = 'public/guia', ...pedidas] = process.argv.slice(2);
const limpa = (p) => p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });

/* ---------- a loja inventada: arquivos, repositório, nuvem e agentes ---------- */
const RAIZ = '~/loja', REPO = 'loja-da-ana/loja';
/** O estilo da loja: o mesmo texto no arquivo do projeto e na página que "roda" em localhost:3000. */
const CSS = `body {
  font: 15px/1.5 system-ui, sans-serif;
  color: #2B2420;
  background: #FBF7F2;
}

.topo {
  display: flex;
  align-items: center;
  gap: 22px;
  padding: 16px 28px;
  background: #fff;
}

.botao {
  padding: 9px 18px;
  border-radius: 10px;
  font-weight: 600;
  color: #fff;
  background: #4A7C59;
}

.vitrine {
  display: grid;
  grid-template-columns:
    repeat(auto-fill, minmax(168px, 1fr));
  gap: 16px;
  padding: 22px 28px;
}

.cartao {
  border-radius: 14px;
  background: #fff;
}
`;
const ARQUIVOS = {
  'app/page.tsx': "import { Vitrine } from '../src/components/Vitrine';\nimport { buscarProdutos } from '../src/lib/produtos';\n\nexport default async function Inicio() {\n  const produtos = await buscarProdutos({ destaque: true });\n\n  return (\n    <main className=\"pagina\">\n      <h1>Feito à mão, em casa</h1>\n      <Vitrine itens={produtos} />\n    </main>\n  );\n}\n",
  'app/carrinho/page.tsx': "import { Carrinho } from '../../src/components/Carrinho';\n\nexport default function Pagina() {\n  return <Carrinho />;\n}\n",
  'app/entrar/page.tsx': "export default function Entrar() {\n  return (\n    <form className=\"entrar\">\n      <h1>Entrar na sua conta</h1>\n      <input name=\"email\" placeholder=\"Seu e-mail\" />\n      <button className=\"botao\">Entrar</button>\n    </form>\n  );\n}\n",
  'src/components/Carrinho.tsx': "import { calcularFrete } from '../lib/frete';\n\nexport function Carrinho() {\n  const [cupom, setCupom] = useState('');\n  const { itens, cidade } = useCarrinho();\n  const frete = calcularFrete(itens, cidade);\n\n  return (\n    <section className=\"carrinho\">\n      <Lista itens={itens} />\n      <Cupom valor={cupom} aoMudar={setCupom} />\n      <Total itens={itens} frete={frete} cupom={cupom} />\n    </section>\n  );\n}\n",
  'src/components/Vitrine.tsx': "type Produto = { id: string; nome: string; preco: number };\n\nexport function Vitrine({ itens }: { itens: Produto[] }) {\n  return (\n    <ul className=\"vitrine\">\n      {itens.map((p) => (\n        <li key={p.id}>\n          <strong>{p.nome}</strong>\n          <span>{emReais(p.preco)}</span>\n        </li>\n      ))}\n    </ul>\n  );\n}\n",
  'src/lib/frete.ts': "import { FAIXAS } from './faixas';\n\nconst CAPITAIS = ['Curitiba', 'Recife', 'Salvador', 'São Paulo'];\n\nexport type Item = { nome: string; peso: number; preco: number; quantidade: number };\n\n/** Frete do carrinho: pelo peso, e grátis nas capitais acima de R$ 250. */\nexport function calcularFrete(itens: Item[], cidade: string) {\n  const peso = itens.reduce((s, i) => s + i.peso * i.quantidade, 0);\n  const total = itens.reduce((s, i) => s + i.preco * i.quantidade, 0);\n\n  if (total >= 250 && CAPITAIS.includes(cidade)) return 0;\n\n  const faixa = FAIXAS.find((f) => peso <= f.ate);\n  return faixa ? faixa.valor : 48;\n}\n",
  'src/lib/faixas.ts': "/** Preço do frete por peso, em reais. */\nexport const FAIXAS = [\n  { ate: 1, valor: 14.9 },\n  { ate: 3, valor: 22.5 },\n  { ate: 10, valor: 36 },\n];\n",
  'src/lib/produtos.ts': "import { banco } from './banco';\n\nexport const buscarProdutos = (filtro = {}) => banco.produto.findMany({ where: filtro });\n",
  'src/components/Topo.tsx': "export function Topo() {\n  return (\n    <header className=\"topo\">\n      <strong className=\"marca\">Loja da Ana</strong>\n      <a href=\"/pedidos\">Pedidos</a>\n      <button className=\"botao\" onClick={entrar}>Entrar</button>\n    </header>\n  );\n}\n",
  'src/loja.css': CSS,
  'src/lib/cupom.ts': "/** Os cupons da loja e quanto cada um tira, em %. */\nconst CUPONS = { BEMVINDO: 10, VOLTEI: 15 };\n\n/** O total com o desconto do cupom. */\nexport function comDesconto(total: number, cupom: string) {\n  const porcento = CUPONS[cupom] ?? 0;\n\n  return total * (1 - porcento / 100);\n}\n",
  'scripts/conferir-cupom.ts': "import { comDesconto } from '../src/lib/cupom';\n\nconst itens = [\n  { nome: 'Caneca', preco: 39.9, qtd: 2 },\n  { nome: 'Luminária', preco: 189, qtd: 1 },\n];\nconst total = itens.reduce((s, i) => s + i.preco * i.qtd, 0);\n\nconsole.log('Sem cupom:', comDesconto(total, ''));\nconsole.log('BEMVINDO:', comDesconto(total, 'BEMVINDO'));\n",
  'server/pedidos.ts': "import { banco } from '../src/lib/banco';\n\nexport const pedidosDe = (cliente: string) =>\n  banco.pedido.findMany({ where: { cliente }, orderBy: { criadoEm: 'desc' } });\n",
  'package.json': "{\n  \"name\": \"loja\",\n  \"scripts\": { \"dev\": \"next dev\", \"build\": \"next build\" }\n}\n",
  'README.md': "# Loja\n\nLoja online feita com Next.js.\n",
};
/** A mesma loja em arquivos de verdade, para o leitor do modo desenvolvedor. */
const NEXT = {
  'package.json': JSON.stringify({ name: 'loja', scripts: { dev: 'next dev' }, dependencies: { next: '15', react: '19', '@prisma/client': '6' } }),
  'app/page.tsx': 'import Link from "next/link";\nexport default function Inicio() {\n  return (\n    <main>\n      <h1>Loja da Ana</h1>\n      <input type="search" />\n      {produtos.map((p) => <ProdutoCard key={p.id} {...p} />)}\n      <Link href="/pedidos">Pedidos</Link>\n      <button>Ver tudo</button>\n    </main>\n  );\n}\n',
  'app/pedidos/page.tsx': 'import Link from "next/link";\nexport default function Pedidos() {\n  return (\n    <main>\n      <h1>Meus pedidos</h1>\n      <table><tbody>{pedidos.map((p) => <tr key={p.id}><td>{p.id}</td></tr>)}</tbody></table>\n      <Link href="/perfil">Trocar endereço</Link>\n      <button>Trocar endereço</button>\n    </main>\n  );\n}\n',
  'app/perfil/page.tsx': 'export default function Perfil() {\n  return (\n    <main>\n      <h1>Meu perfil</h1>\n      <input name="Nome" />\n      <input name="Endereço" />\n      <button>Salvar</button>\n    </main>\n  );\n}\n',
  'app/pedidos/[id]/page.tsx': 'export default function Pedido() {\n  return (\n    <main>\n      <h1>Pedido</h1>\n      <img src="/foto.png" alt="" />\n      <p>Entrega na terça</p>\n      <button>Falar com a loja</button>\n    </main>\n  );\n}\n',
  'app/api/pedidos/route.ts': 'export async function GET() { return Response.json([]); }\nexport async function POST(req: Request) { return Response.json(await req.json()); }\n',
  'app/api/perfil/route.ts': 'export async function GET() { return Response.json({}); }\n',
  'prisma/schema.prisma': 'model Cliente {\n  id String @id\n  nome String\n  email String @unique\n}\nmodel Pedido {\n  id String @id\n  clienteId String\n  total Decimal\n  cliente Cliente @relation(fields: [clienteId], references: [id])\n}\n',
};
/** Roda dentro da página e completa a ponte: o projeto em `~/loja`, o GitHub, a nuvem e o terminal, todos de mentira. */
const loja = (F, cfg) => {
  const t = window.trama, ha = (min) => new Date(Date.now() - min * 6e4).toISOString(), ext = (f) => f.split('.').pop();
  const COR = { tsx: '#3178C6', ts: '#3178C6', css: '#8B5CF6', json: '#8A8F98', md: '#519ABA' }, LING = { tsx: 'TypeScript (React)', ts: 'TypeScript', css: 'CSS', json: 'JSON', md: 'Markdown' };
  const area = (f) => (/^server|\/lib\//.test(f) ? 'back' : /^scripts/.test(f) ? 'testes' : /\.md$/.test(f) ? 'docs' : /\.json$/.test(f) ? 'config' : 'front'), arqs = cfg.arquivos;
  t.proj.list = async (r, dir) => { const d = dir === '.' ? '' : dir + '/', nomes = [...new Set(Object.keys(arqs).filter((f) => f.startsWith(d)).map((f) => f.slice(d.length).split('/')[0]))]; return nomes.map((nome) => { const caminho = d + nome, pasta = arqs[caminho] === undefined; return { nome, caminho, pasta, tamanho: 900, ext: pasta ? '' : ext(nome), pesada: false, area: pasta ? '' : area(caminho), linguagem: '', cor: pasta ? '' : COR[ext(nome)] }; }).sort((a, b) => Number(b.pasta) - Number(a.pasta) || a.nome.localeCompare(b.nome)); };
  t.proj.read = async (r, f) => { if (arqs[f] === undefined) throw new Error('Esse arquivo não existe mais.'); return { texto: arqs[f], mtime: 1, tamanho: arqs[f].length, ext: ext(f), linguagem: LING[ext(f)], cor: COR[ext(f)], area: area(f) }; };
  t.proj.write = async (r, f, x) => { arqs[f] = x; return { mtime: Date.now() }; };
  t.proj.search = async (r, q) => Object.entries(arqs).flatMap(([arquivo, x]) => x.split('\n').flatMap((l, i) => (l.toLowerCase().includes(q.toLowerCase()) ? [{ arquivo, linha: i + 1, trecho: l.trim() }] : [])));
  t.proj.git = async () => ({ ramo: 'main', aFrente: 1, atras: 0, remoto: true, total: 2, arquivos: [{ st: 'M', file: 'src/components/Carrinho.tsx', segredo: false }, { st: 'M', file: 'src/lib/frete.ts', segredo: false }] });
  t.proj.run = async () => ({ comando: 'npm run dev', instalar: '', porta: 3000, motivo: 'script dev do package.json' });
  t.agente.permitir = async () => true;
  // publicações: produção e staging no ar, uma prévia publicando e outra que falhou
  const env = (id, tipo, url, estado, ramo, sha, msg, min, autor) => ({ id, provedor: 'vercel', tipo, nome: ramo, url: `https://${url}`, estado, ramo, sha, msg, quando: ha(min), autor });
  t.nuvem.status = async () => ({ vercel: true, supabase: true, cloudflare: false, gcloud: false });
  t.nuvem.projetos = async () => ({ vercel: [{ id: 'v1', nome: 'loja', time: '', repo: cfg.repo, framework: 'nextjs' }], cloudflare: [], supabase: [{ ref: 'sb1', nome: 'loja-staging', regiao: 'sa-east-1', estado: 'ACTIVE_HEALTHY' }], erros: [] });
  t.nuvem.pr = async () => null;
  t.nuvem.ambientes = async () => ({ padrao: 'main', erros: [], at: Date.now(), ambientes: [
    env('a1', 'producao', 'loja-da-ana.example.com', 'ok', 'main', 'a1b2c3d', 'Checkout com Pix', 26 * 60, 'Ana'),
    env('a2', 'staging', 'staging.loja-da-ana.example.com', 'ok', 'staging', 'f4e5d6c', 'Novo filtro de pedidos', 180, 'Bia'),
    env('a3', 'previa', 'loja-git-ajuste-vitrine.example.com', 'construindo', 'claude/ajuste-vitrine', '9c8b7a6', 'Ajusta o espaço da vitrine', 4, 'Claude'),
    env('a4', 'previa', 'loja-git-botao-entrar.example.com', 'erro', 'trama/botao-entrar', '1d2e3f4', 'Botão Entrar no topo', 50, 'Ana'),
  ] });
  t.nuvem.tabelas = async () => [['clientes', 412, true], ['cupons', 18, true], ['enderecos', 538, true], ['pedidos', 1284, true], ['produtos', 96, false]].map(([tabela, linhas, rls]) => ({ esquema: 'public', tabela, linhas, rls }));
  const gente = 'Ana Souza,Bruno Lima,Carla Dias,Diego Reis,Elisa Prado,Fábio Nunes,Gabi Rocha,Hugo Teles,Íris Matos,João Pires,Kátia Luz,Leandro Paz,Miguel Alves,Nilo Castro,Olívia Braga,Pedro Assis,Rita Moura,Sônia Vidal,Tiago Melo'.split(','), cidades = ['Curitiba', 'Joinville', 'Recife', 'Campinas', 'Salvador', 'Londrina', null, 'Natal', 'Santos', 'Pelotas', 'Belém', 'Vitória', 'Niterói'];
  t.nuvem.linhas = async () => ({ colunas: ['id', 'nome', 'cidade', 'pedidos', 'cliente_desde'], total: 412, linhas: Array.from({ length: 50 }, (_, i) => [String(412 - i), gente[i % gente.length], cidades[i % cidades.length], String(1 + ((i * 7) % 12)), new Date(Date.UTC(2026, 10, 27) - (i * 5 + ((i * 7) % 4)) * 864e5).toISOString().slice(0, 10)]) });
  // GitHub: os ramos dos agentes e os pull requests
  t.github.status = async () => ({ cli: true, token: false, user: 'ana' });
  t.github.branches = async () => ({ padrao: 'main', at: Date.now(), ramos: [
    { nome: 'claude/checkout-com-pix', agente: 'claude', sha: 'a1b2c3d', msg: 'Checkout em uma página, com Pix', autor: 'Claude', quando: ha(14), aFrente: 4, atras: 0, url: 'https://github.com/' + cfg.repo, pr: { number: 42, url: '', state: 'open', draft: true },
      commits: [{ sha: 'a1b2c3d', msg: 'Checkout em uma página, com Pix', quando: '' }, { sha: '9f8e7d6', msg: 'Confere o CPF no formulário', quando: '' }, { sha: '5c4b3a2', msg: 'Mostra o código do Pix na tela', quando: '' }, { sha: '1e2d3c4', msg: 'Rota nova em server/pix.ts', quando: '' }],
      arquivos: [{ file: 'app/checkout/page.tsx', status: 'modified', add: 120, del: 34, patch: '@@ -12,6 +12,8 @@ export function Checkout() {\n   const [etapa, setEtapa] = useState(1);\n-  const total = soma(itens);\n+  const total = soma(itens) - desconto;\n+  const pix = usePix(total);\n   return (\n     <Pagina titulo="Pagamento">\n-      <Cartao total={total} />\n+      <Pix codigo={pix.codigo} total={total} />' }, { file: 'server/pix.ts', status: 'added', add: 88, del: 0 }, { file: 'src/lib/cpf.ts', status: 'added', add: 26, del: 0 }] },
    { nome: 'codex/relatorio-mensal', agente: 'codex', sha: '77aa11b', msg: 'Relatório mensal em PDF', autor: 'Codex', quando: ha(180), aFrente: 2, atras: 1, commits: [{ sha: '77aa11b', msg: 'Relatório mensal em PDF', quando: '' }], arquivos: [{ file: 'server/relatorio.ts', status: 'added', add: 140, del: 0 }], url: 'https://github.com/' + cfg.repo },
  ] });
  const pr = (number, title, state, draft, author, branch, checks, review) => ({ number, title, state, draft, author, branch, base: 'main', updated: '', url: `https://github.com/${cfg.repo}/pull/${number}`, checks, review });
  t.github.prs = async () => ({ repo: cfg.repo, at: Date.now(), prs: [
    pr(42, 'Tela de pedidos com filtro por status', 'open', false, 'ana', 'pedidos-filtro', { total: 5, fail: 0, pend: 0, pass: 5 }, 'aprovado'), pr(41, 'Login com código por SMS', 'open', false, 'rafa', 'login-sms', { total: 5, fail: 1, pend: 0, pass: 4 }, 'mudancas'),
    pr(40, 'API de pedidos em páginas', 'open', true, 'ana', 'pedidos-em-paginas', { total: 3, fail: 0, pend: 2, pass: 1 }, 'aguardando'), pr(39, 'Corrige o total do carrinho', 'merged', false, 'leo', 'corrige-total', null, null),
  ] });
  // o Claude Code no terminal, no meio do trabalho
  const E = '\u001b[', cor = (n, x) => `${E}38;5;${n}m${x}${E}0m`, fraco = (x) => `${E}2m${x}${E}0m`;
  t.term.presets = async () => ['shell', 'claude', 'codex', 'gemini', 'cursor', 'npm', 'gh'].map((id) => ({ id, name: id, installed: true }));
  t.term.attach = async (id) => ({ id, running: true, server: true, preset: 'claude', cwd: cfg.raiz, buffer: cfg.telas?.[id] ?? [`${cor(209, '✻')} ${E}1mClaude Code${E}0m ${fraco('· ' + cfg.raiz)}`, '', `${fraco('>')} Crie a tela de configurações, com nome, e-mail e`, '  o botão Salvar', '', `${cor(209, '●')} Vou criar ${cor(80, 'app/configuracoes/page.tsx')}.`, '', `${cor(209, '●')} ${E}1mWrite${E}0m(app/configuracoes/page.tsx)`, fraco('  ⎿  18 linhas gravadas'), `${cor(209, '●')} ${E}1mUpdate${E}0m(app/page.tsx)`, fraco('  ⎿  link novo para /configuracoes'), '', `${cor(209, '●')} Pronto: a tela abre em /configuracoes.`, '', `${fraco('>')} `].join('\r\n') });
  // o card da interface usa <webview>, que só existe no app: aqui ele vira um <iframe> com as mesmas funções, e a página de mentira (LOJA) responde
  const cria = Document.prototype.createElement;
  Document.prototype.createElement = function (tag, ...x) {
    if (String(tag).toLowerCase() !== 'webview') return cria.call(this, tag, ...x);
    const w = cria.call(this, 'iframe'), voltas = new Map(); let n = 0;
    Object.assign(w, { getURL: () => w.src, getTitle: () => 'Loja da Ana', canGoBack: () => false, goBack() {}, reload() {}, loadURL: async (u) => { w.src = u; }, executeJavaScript: (js) => new Promise((ok) => { voltas.set(++n, ok); w.contentWindow.postMessage({ roda: n, js }, '*'); }) });
    w.addEventListener('load', () => { for (const e of ['dom-ready', 'did-navigate']) w.dispatchEvent(new Event(e)); });
    window.addEventListener('message', (e) => { if (e.source !== w.contentWindow) return; const d = e.data ?? {}; if (d.fez) { voltas.get(d.fez)?.(d.r); voltas.delete(d.fez); } if (d.__trama) w.dispatchEvent(Object.assign(new Event('console-message'), { message: '__TRAMA__' + JSON.stringify(d.__trama) })); });
    return w;
  };
  cfg.depois && (0, eval)('(' + cfg.depois + ')')(F, cfg, { ha });
};

/** Um espaço só, "Loja nova", com os cards que a foto precisa. */
const quadro = async (nav, nos, { ligas = [], vista, w = 1600, h = 950, cfg = {}, ls = {} } = {}) => {
  const t = await abrirTela(nav, { montar: loja, onde: '/espacos/e1', w, h, ls, cfg: {
    arquivos: ARQUIVOS, raiz: RAIZ, repo: REPO,
    spaces: [{ id: 'e1', name: 'Loja nova', kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0 }],
    boards: { e1: { nodes: nos, edges: ligas, viewport: vista ?? { x: 0, y: 0, zoom: 1 } } }, ...cfg,
  } });
  t.p.setDefaultTimeout(9000); await noAr(t.p); await limpa(t.p); await t.p.locator(nos.length ? '.react-flow__node' : '.react-flow__pane').first().waitFor(); return t;
};
const card = (id, kind, x, y, width, height, data) => ({ id, type: 'dev', position: { x, y }, width, height, data: { kind, ...data } });
/** Onde olhar para o card (na origem do quadro) ficar no meio do espaço livre: à direita do painel Estrutura, entre as duas barras. */
const noMeio = (w, h, zoom = 1.2) => ({ x: Math.round((280 + 1590) / 2 - (w * zoom) / 2), y: Math.round((58 + 878) / 2 - (h * zoom) / 2), zoom });
/** Só o card, na medida da foto (w × h). Com `zoom` menor que 1 cabe mais coisa nele. */
const soCard = async (nav, kind, w, h, data, { zoom = 1, cfg } = {}) => { const { p } = await quadro(nav, [card('c1', kind, 0, 0, Math.ceil(w / zoom), Math.ceil(h / zoom), data)], { vista: { x: 420, y: 120, zoom }, cfg }); return { p, clip: { x: 420, y: 120, width: w, height: h } }; };
/** Clica no quadro vazio, ao lado do card, e deixa o mouse lá: o card sai da seleção e nada fica aceso sem querer. */
const solta = async (p) => { await p.mouse.click(1540, 700); await p.mouse.move(1540, 640); };

/** A tela da loja rodando em localhost:3000 (nada sai do computador: a resposta é este texto). */
const LOJA = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Loja da Ana</title><style>
* { box-sizing: border-box; margin: 0 } button { border: 0; font: inherit } .topo { border-bottom: 1px solid #EDE4DA } .marca { font-size: 19px; font-weight: 700; margin-right: auto } .topo a { color: #7A6E66 }
.capa { padding: 34px 28px 6px } .capa h1 { font-size: 30px; line-height: 1.2 } .capa p { color: #7A6E66; margin-top: 6px }
.cartao { border: 1px solid #EDE4DA; overflow: hidden } .cartao svg { display: block; width: 100%; height: 118px } .cartao div { padding: 12px 14px 14px } .cartao strong { display: block; font-size: 14px } .cartao span { color: #4A7C59; font-weight: 600 }
</style><style data-file="${RAIZ}/src/loja.css">${CSS}</style></head><body>
<header class="topo"><span class="marca">Loja da Ana</span><a>Vitrine</a><a>Pedidos</a><button class="botao">Entrar</button></header>
<section class="capa"><h1>Feito à mão, em casa</h1><p>Entrega em todo o Brasil. Frete grátis nas capitais acima de R$\u00a0250.</p></section>
<main class="vitrine">${[['Caneca de barro', 'R$ 39,90', '#F3DDCB', '<path d="M60 44h44v36a10 10 0 0 1-10 10H70a10 10 0 0 1-10-10z" fill="#B5653A"/><path d="M104 52h8a11 11 0 0 1 0 22h-8" fill="none" stroke="#B5653A" stroke-width="6"/>'],
  ['Caderno costurado', 'R$ 24,00', '#DCE7DD', '<rect x="62" y="28" width="52" height="66" rx="5" fill="#4A7C59"/><path d="M72 28v66" stroke="#DCE7DD" stroke-width="3" stroke-dasharray="5 5"/>'], ['Bolsa de lona', 'R$ 189,00', '#EADFF0', '<path d="M56 50h64l-7 44H63z" fill="#7C5C93"/><path d="M72 50c0-26 32-26 32 0" fill="none" stroke="#7C5C93" stroke-width="5"/>'],
  ['Luminária de papel', 'R$ 149,00', '#FBE9C0', '<circle cx="88" cy="56" r="28" fill="#E0A43A"/><path d="M62 48h52M60 58h56M63 68h50" stroke="#FBE9C0" stroke-width="2"/><path d="M88 84v14" stroke="#7A6E66" stroke-width="4"/>'], ['Vaso pequeno', 'R$ 58,00', '#D6E6EA', '<path d="M70 58h36l-6 36H76z" fill="#3F7C8C"/><path d="M88 58c0-20-16-22-16-22s0 20 16 22zm0-4c0-18 14-24 14-24s4 18-14 24z" fill="#4A7C59"/>'],
  ['Pano de prato', 'R$ 19,90', '#F6DADA', '<rect x="60" y="30" width="56" height="60" rx="3" fill="#fff"/><path d="M60 40h56M60 80h56" stroke="#C2504A" stroke-width="5"/>'], ['Sabonete de lavanda', 'R$ 14,50', '#E4E0F3', '<rect x="56" y="44" width="64" height="38" rx="14" fill="#8C7FC4"/><path d="M70 63h36" stroke="#E4E0F3" stroke-width="3"/>'], ['Geleia de amora', 'R$ 27,00', '#F0D7E2', '<rect x="66" y="42" width="44" height="50" rx="8" fill="#8E3560"/><rect x="63" y="32" width="50" height="12" rx="3" fill="#D9B38C"/>'],
].map(([nome, preco, fundo, desenho]) => `<article class="cartao"><svg viewBox="0 0 176 118" preserveAspectRatio="xMidYMid slice" style="background:${fundo}">${desenho}</svg><div><strong>${nome}</strong><span>${preco}</span></div></article>`).join('')}</main>
<script>addEventListener('message', (e) => { const d = e.data || {}; if (!d.roda) return; let r = null; try { r = (0, eval)(d.js); } catch (x) { r = String(x); } parent.postMessage({ fez: d.roda, r: typeof r === 'string' ? r : null }, '*'); });</script></body></html>`;
/** A planta da sala de treinamento que vai dentro do manual. */
const SALA = `<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="720" height="98" font-family="system-ui, sans-serif" font-size="11" fill="#5B5750"><rect x="3" y="3" width="714" height="92" rx="6" fill="#FBF7F2" stroke="#4A4540" stroke-width="5"/>
<rect x="18" y="24" width="8" height="50" rx="2" fill="#4A4540"/><text x="34" y="53">Projeção</text>${[0, 1, 2, 3, 4].map((i) => [15, 53].map((y) => `<rect x="${120 + i * 88}" y="${y}" width="62" height="16" rx="4" fill="#E9C9A8"/><circle cx="${136 + i * 88}" cy="${y + 23}" r="5.5" fill="#C8643C"/><circle cx="${166 + i * 88}" cy="${y + 23}" r="5.5" fill="#C8643C"/>`).join('')).join('')}
<rect x="590" y="13" width="96" height="20" rx="4" fill="#CFE0D2"/><text x="606" y="27">Água e café</text><path d="M644 93a36 36 0 0 1 36-36v36" fill="#fff" stroke="#4A4540" stroke-width="1.5"/><text x="592" y="84">Entrada</text></svg></body>`;
/** Outras telas da loja, com o mesmo topo: a do pagamento, com o código do Pix desenhado, e a da conta. */
const naLoja = (corpo) => LOJA.replace(/<section class="capa">[\s\S]*<\/main>/, () => `<style>.lado { display: flex; gap: 26px; padding: 16px 28px } .lado > * { flex: 1 } .lado p { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid #EDE4DA } .lado b { font-weight: 600 } .pix { flex: none; width: 168px } .pix svg { display: block; width: 168px; border-radius: 14px } .volta { display: inline-block; margin-top: 14px; color: #4A7C59; font-weight: 600 } .capa h1 { font-size: 26px }</style>${corpo}`);
const QR = Array.from({ length: 225 }, (_, i) => { const x = i % 15, y = Math.floor(i / 15), canto = [[2, 2], [12, 2], [2, 12]].map(([a, b]) => Math.max(Math.abs(x - a), Math.abs(y - b))).find((d) => d < 4); return (canto === undefined ? (x * 7 + y * 13 + x * y * 3) % 5 < 2 : canto !== 1 && canto !== 3) ? `<path d="M${x} ${y}h1v1h-1z"/>` : ''; }).join('');
const TELAS_DA_LOJA = {
  '/pagar': naLoja(`<section class="capa"><h1>Pague com Pix</h1></section><div class="lado"><div class="pix"><svg viewBox="-2 -2 19 19" style="background:#fff" fill="#2B2420">${QR}</svg></div><div><p><span>Caneca de barro</span><b>R$ 39,90</b></p><p><span>Luminária de papel</span><b>R$ 149,00</b></p><p><b>Total</b><b>R$ 188,90</b></p><a class="volta">Voltar para a loja</a></div></div>`),
  '/conta': naLoja('<section class="capa"><h1>Minha conta</h1></section><div class="lado"><div><p><span>Pedido 1284</span><b>A caminho</b></p><p><span>Pedido 1260</span><b>Entregue</b></p><p><span>Pedido 1198</span><b>Entregue</b></p><p><span>Endereço</span><b>Rua das Flores, 20</b></p></div></div>'),
};
const noAr = (p) => p.route('http://localhost:3000/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: TELAS_DA_LOJA[new URL(r.request().url()).pathname] ?? LOJA }));
/** O servidor da loja no ar, como o terminal mostra. */
const SERVIDOR = ['\u001b[2m$\u001b[0m npm run dev', '', '> loja@1.4.0 dev', '> next dev', '', '  \u001b[38;5;147m▲ Next.js 15\u001b[0m', '  - Local:   http://localhost:3000', '', ' \u001b[32m✓\u001b[0m Ready in 1.4s', ' \u001b[32m✓\u001b[0m Compiled / in 812ms', ' GET / 200 in 934ms', ''].join('\r\n');
const liga = (id, de, para, data, dl = 'r', pl = 'l', x = {}) => ({ id, source: de, target: para, sourceHandle: dl, targetHandle: pl, type: 'flow', data, ...x });
/** O quadro que o trama monta sozinho para o projeto de exemplo dele (lido da demonstração do site), como se a pasta fosse ~/loja. */
const quadroPronto = async (nav) => {
  const t = await abrirTela(nav, { onde: '/', w: 1600, h: 950 }), { p } = t;
  await p.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await p.locator('.ns-area', { hasText: 'Dev e software' }).click(); await p.getByRole('button', { name: 'Começar mapeando meu projeto de código' }).click();
  await p.locator('.pl').waitFor(); await p.locator('.pl').waitFor({ state: 'detached' }); await espera(2500);
  const b = await p.evaluate(() => JSON.parse(localStorage.getItem('trama:v1')).state.boards[location.pathname.split('/').pop()]); await t.fecha();
  const [x0, y0] = [Math.min(...b.nodes.map((n) => n.position.x)), b.nodes.find((n) => n.data.kind === 'arquivos').position.y];
  const nos = b.nodes.map((n) => ({ ...n, selected: false, position: { x: n.position.x - x0, y: n.position.y - y0 }, data: { ...n.data, ...(n.type === 'dev' ? { root: RAIZ } : {}), ...(n.data.kind === 'sessoes' ? { repo: REPO } : {}), ...(n.type === 'embed' ? { url: 'http://localhost:3000', root: RAIZ } : {}), ...(n.type === 'text' ? { text: n.data.text.replace('loja-exemplo', 'loja') } : {}), ...(n.data.kind === 'arquivos' ? { title: 'loja' } : {}) } }));
  return { nos, ligas: b.edges, terminal: nos.find((n) => n.data.kind === 'terminal').id };
};

/** Leva o quadro até o card que tem este texto ficar no ponto `em` da tela, no zoom pedido: a rodinha com Ctrl aproxima e sem Ctrl anda, como a pessoa faz. */
const olhar = async (p, texto, { zoom, em, dx = 0, dy = 0 }) => {
  await p.keyboard.press('Shift+1'); await espera(900);
  const alvo = await p.locator('.react-flow__node', { hasText: texto }).first().evaluate((n) => { const m = new DOMMatrix(getComputedStyle(n).transform); return [m.e, m.f]; });
  const vista = () => p.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform); return [m.e, m.f, m.a]; });
  const noVazio = async () => p.mouse.move(...await p.evaluate(() => { for (let y = 64; y < innerHeight - 90; y += 12) for (let x = innerWidth - 6; x > 270; x -= 18) if (document.elementFromPoint(x, y)?.classList.contains('react-flow__pane')) return [x, y]; return [innerWidth - 6, 64]; }));
  await noVazio(); await p.keyboard.down('Control'); await p.mouse.wheel(0, -500 * Math.log2(zoom / (await vista())[2])); await p.keyboard.up('Control'); await espera(500);
  await noVazio(); const [x, y, z] = await vista(); await p.mouse.wheel(2 * (x - em[0] + (alvo[0] + dx) * z), 2 * (y - em[1] + (alvo[1] + dy) * z)); await espera(1200);
};
/** Traz a pasta do projeto para o espaço, pela janela de Modelos: o trama monta o quadro inteiro. */
const trazProjeto = async (nav, indice, depois = () => {}, cfg = {}) => {
  const { p } = await quadro(nav, [], { cfg: { indice, ...cfg, depois: `(F, cfg, x) => { window.trama.proj.pick = async () => cfg.raiz; window.trama.proj.scan = async () => cfg.indice; (${depois})(F, cfg, x); }` } });
  await p.getByRole('button', { name: 'Recolher painel' }).click(); await p.mouse.click(900, 400); await p.keyboard.press('m'); await p.locator('.tpl-cats button', { hasText: 'Dev e produto' }).first().click();
  await p.getByRole('button', { name: 'Mapear projeto de código de uma pasta' }).click(); await p.locator('.pl').waitFor(); await p.locator('.pl').waitFor({ state: 'detached' }); await p.locator('.react-flow__node').first().waitFor(); await espera(2000); return p;
};
/** Um espaço em branco com um modelo da janela de Modelos (tecla M). */
const modelo = async (nav, categoria, nome, tela) => {
  const { p } = await quadro(nav, [], tela); const painel = p.getByRole('button', { name: 'Recolher painel' }); if (await painel.count()) await painel.click(); await p.mouse.click(900, 250); await p.keyboard.press('m');
  await p.locator('.tpl-cats button', { hasText: categoria }).first().click(); await p.getByRole('button', { name: `Inserir modelo ${nome}` }).first().click(); return p;
};
/** Um card de Cena 3D. `monta` recebe a função que põe cada peça (tipo, x, z em metros e o resto). */
const cena = (id, x, y, width, height, dados, monta) => { const items = []; monta((t, px, pz, o = {}) => items.push({ id: t + items.length, t, x: px, z: pz, ...o })); return { id, type: 'cena', position: { x, y }, width, height, data: { style: 'clean', accent: '#F26B1D', labels: 'nomes', plats: [], links: [], ...dados, items } }; };
/** Espera a foto da cena sair (sem placa de vídeo ela é desenhada pelo processador e demora). */
const cenaPronta = async (p) => { await p.locator('.cena-img img').first().waitFor({ timeout: 60000 }); await espera(600); };
/** Dois cliques no card abrem o estúdio. `clica`: o ponto da peça que fica escolhida, e `peca` o nome que o painel da direita tem de mostrar. */
const estudio = async (p, { clica, peca } = {}) => {
  await cenaPronta(p); await p.locator('.cena-el').first().dblclick({ position: { x: 30, y: 30 } }); const e = p.getByRole('dialog', { name: 'Estúdio da cena 3D' }); await e.locator('canvas').waitFor({ timeout: 30000 }); await espera(2500);
  if (clica) { await p.mouse.click(...clica); await e.locator('.sc-props .v3-h', { hasText: peca }).waitFor(); await p.mouse.move(800, 930); } return e;
};
const fotos = {
  // A pergunta, a resposta em texto simples, quatro provas (uma não confere) e o que falta saber
  'raio-x': async (nav) => {
    const { p } = await quadro(nav, [card('rx', 'raiox', 0, 0, 660, 620, {
      title: 'Raio-X', root: RAIZ, pergunta: 'Como o carrinho calcula o frete?',
      conclusao: 'O frete sai do peso somado dos produtos, por faixas de preço. Nas capitais, compras a partir de R$ 250 têm frete grátis.',
      evid: [
        { arquivo: 'src/lib/frete.ts', linha: 9, trecho: 'const peso = itens.reduce((s, i) => s + i.peso * i.quantidade, 0);', nota: 'Soma o peso de todos os itens do carrinho.', ok: true },
        { arquivo: 'src/lib/frete.ts', linha: 12, trecho: 'if (total >= 250 && CAPITAIS.includes(cidade)) return 0;', nota: 'A regra do frete grátis.', ok: true },
        { arquivo: 'src/lib/faixas.ts', linha: 4, trecho: '{ ate: 3, valor: 22.5 },', nota: 'O preço de cada faixa de peso.', ok: true },
        { arquivo: 'src/components/Carrinho.tsx', linha: 14, trecho: 'mostrarPrazo(frete.dias + 2)', nota: 'O prazo mostrado soma dois dias de separação.', ok: false },
      ],
      duvidas: ['Se o peso da embalagem entra na conta.'],
    })], { vista: noMeio(660, 620, 1.25) });
    await solta(p); await espera(900); return { p };
  },
  // Quatro achados, com o mais grave aberto
  'qa-agente': async (nav) => {
    const a = (id, titulo, tipo, gravidade, area, x = {}) => ({ id, at: 1, titulo, tipo, gravidade, area, ...x });
    const { p } = await quadro(nav, [card('qa', 'qa', 0, 0, 660, 620, { title: 'Relatório de QA', achados: [
      a('q1', 'O cupom some quando a pessoa volta ao carrinho', 'bug', 'alto', 'Carrinho', { passos: ['Pôr um produto no carrinho', 'Aplicar o cupom BEMVINDO', 'Ir para o pagamento e voltar'], esperado: 'O desconto continua no total', aconteceu: 'O campo volta vazio e o preço sobe', sugestao: 'Guardar o cupom junto com o carrinho.' }),
      a('q2', 'Não achei onde trocar o endereço de entrega', 'experiencia', 'medio', 'Pagamento', { aconteceu: 'Só dá para trocar voltando duas telas', sugestao: 'Pôr um botão Trocar ao lado do endereço.' }),
      a('q3', 'Mostrar o prazo de entrega já na vitrine', 'melhoria', 'baixo', 'Vitrine', { sugestao: 'Um texto curto embaixo do preço.' }),
      a('q4', 'O rodapé encosta na borda no celular', 'bug', 'baixo', 'Rodapé', { feito: true }),
    ] })], { vista: noMeio(660, 620, 1.25) });
    await p.locator('.dv-qa .ag-tt').first().click(); await solta(p); await espera(900); return { p };
  },
  // A IA do chat leu o código, explicou no Raio-X (com a linha que prova) e arrumou o arquivo, que já aparece mudado no editor
  'agente-codigo': async (nav) => {
    const { p } = await quadro(nav, [card('ed', 'codigo', 0, 0, 508, 560, { title: 'Editor de código', root: RAIZ, file: 'src/components/Carrinho.tsx' })], { vista: { x: 12, y: 112, zoom: 1 }, cfg: { depois: String((F) => {
      let v = 0; const c = (name, input) => ({ id: 'c' + (++v), name, input: { espaco_id: 'e1', ...input } }), ARQ = 'src/components/Carrinho.tsx', voltas = [
        { text: 'Vou ler como o carrinho guarda o cupom.', calls: [c('buscar_codigo', { termo: 'cupom' }), c('ler_codigo', { arquivo: ARQ })] },
        { text: '', calls: [
          c('registrar_investigacao', { pergunta: 'Por que o cupom some do carrinho?', conclusao: 'O cupom ficava só na memória da tela do carrinho. Quando a pessoa sai e volta, a tela nasce de novo e o campo volta vazio.', evidencias: [{ arquivo: ARQ, linha: 4, trecho: "const [cupom, setCupom] = useState('');", nota: 'O cupom nasce vazio toda vez que a tela abre.' }], duvidas: ['Se o cupom deve valer também em outro aparelho.'] }),
          c('editar_codigo', { arquivo: ARQ, trocas: [{ de: "  const [cupom, setCupom] = useState('');\n  const { itens, cidade } = useCarrinho();", por: '  const { itens, cidade, cupom, setCupom } = useCarrinho();' }] }),
        ] },
        { text: 'Pronto. O cupom ficava só na memória da tela, por isso sumia. Agora ele fica guardado junto com o carrinho.\n\nA explicação está no card **Raio-X**, com a linha do código. Quer que eu rode o projeto para você ver?', calls: [] },
      ]; let n = 0;
      window.trama.ai.chat = async () => { await new Promise((r) => setTimeout(r, 250)); const x = voltas[Math.min(n++, voltas.length - 1)]; return { text: x.text, calls: x.calls, note: '', raw: null, model: 'x', usage: {} }; };
    }) } });
    await p.getByRole('button', { name: 'Recolher painel' }).click(); await p.locator('.dv-codigo .cm-line').first().waitFor();
    await p.keyboard.press('Control+j'); const chat = p.locator('.chat-dock'); await chat.locator('textarea').waitFor(); await espera(500);
    await chat.locator('textarea').fill('O cupom some quando a pessoa volta ao carrinho. Descubra por que e arrume.'); await chat.locator('textarea').press('Enter');
    await chat.getByText('Quer que eu rode').waitFor(); await p.locator('.dv-codigo .cm-line', { hasText: 'cidade, cupom' }).waitFor(); await p.mouse.move(700, 800); await espera(1500); return { p };
  },
  // O editor dividido em dois arquivos, parado na linha da bolinha vermelha: as variáveis e o caminho até ali
  depurador: async (nav) => {
    const { p } = await quadro(nav, [card('ed', 'codigo', 0, 0, 1290, 790, { title: 'Editor de código', root: RAIZ, file: 'scripts/conferir-cupom.ts', file2: 'src/lib/cupom.ts', tabs: ['scripts/conferir-cupom.ts', 'src/lib/cupom.ts', 'src/lib/frete.ts'], tree: true })], { vista: { x: 290, y: 73, zoom: 1 }, cfg: { depois: String((F) => {
      // o motor de verdade (electron/oficina.cjs) avisa por aqui: a conta sem cupom já saiu, e a segunda parou no ponto
      let ouve = () => {}; const d = window.trama.dbg, ARQ = 'src/lib/cupom.ts'; d.onEvent = (cb) => { ouve = cb; return () => {}; };
      d.start = async () => { setTimeout(() => { ouve('d1', { tipo: 'saida', texto: 'Sem cupom: 268.8\n' }); ouve('d1', { tipo: 'pausa', arquivo: ARQ, linha: 8, motivo: 'parada', pilha: [{ fn: 'comDesconto', arquivo: ARQ, linha: 8 }, { fn: '(início)', arquivo: 'scripts/conferir-cupom.ts', linha: 10 }],
        vars: [['total', '268.8'], ['cupom', '"BEMVINDO"'], ['porcento', '10']].map(([nome, valor]) => ({ nome, valor, onde: 'aqui' })) }); }, 300); return { id: 'd1' }; };
    }) } });
    const ed = p.locator('.dv-codigo'), lado = ed.locator('.cm-editor').nth(1); await lado.locator('.cm-line').nth(7).waitFor();
    for (const pasta of ['src', 'lib']) { await ed.locator('.cd-side .fx-row', { hasText: pasta }).first().click(); await espera(300); }
    await lado.locator('.cm-lineNumbers .cm-gutterElement', { hasText: /^8$/ }).click(); await ed.locator('.cm-editor').first().locator('.cm-line').first().click({ position: { x: 60, y: 8 } });
    await ed.getByLabel('Depurar', { exact: true }).click(); await ed.getByText('Pausado').waitFor(); await p.mouse.click(1595, 700); await p.mouse.move(1595, 640); await espera(900); return { p };
  },
  // O mapa que o leitor de verdade (electron/projeto.cjs) faz de uma loja em Next.js: quatro telas, duas APIs e duas tabelas
  'modo-dev': async (nav) => {
    const daVez = gravarProjeto(NEXT), indice = await lerPasta(daVez); rmSync(daVez, { recursive: true });
    const p = await trazProjeto(nav, { ...indice, root: RAIZ, name: 'loja' }); await olhar(p, 'Telas e fluxo', { zoom: 0.52, em: [440, 160] }); return { p, clip: { x: 420, y: 100, width: 880, height: 740 } };
  },
  // Tudo na mesma pasta: arquivos, editor, terminal com o servidor no ar, a tela do app e o Raio-X com o que achou no código
  'dev-pronto': async (nav) => {
    const { p } = await quadro(nav, [
      card('fx', 'arquivos', 0, 0, 270, 740, { title: 'loja', root: RAIZ }), card('ed', 'codigo', 310, 0, 650, 560, { title: 'Editor de código', root: RAIZ, file: 'app/page.tsx', tabs: ['app/page.tsx', 'src/components/Topo.tsx'] }),
      card('tm', 'terminal', 310, 604, 650, 346, { title: 'npm run dev', preset: 'rodar', root: RAIZ }), card('rx', 'raiox', 1590, 0, 400, 604, { title: 'Raio-X', root: RAIZ }),
      { id: 'ui', type: 'embed', position: { x: 1046, y: 0 }, width: 520, height: 950, data: { service: 'site', url: 'http://localhost:3000', title: 'Interface ao vivo', root: RAIZ } },
    ], { ligas: [liga('l1', 'fx', 'ed', { color: 'cinza' }), liga('l2', 'ed', 'ui', { label: 'MOSTRA', color: 'verde', tag: 'pill' }), liga('l3', 'ed', 'tm', { label: 'RODA', color: 'verde', tag: 'pill' }, 'b', 't')], vista: { x: 14, y: 108, zoom: 0.79 }, cfg: { telas: { tm: SERVIDOR } } });
    await p.getByRole('button', { name: 'Recolher painel' }).click(); for (const x of ['app', 'src', 'components']) { await p.locator('.dv-arquivos .fx-row', { hasText: x }).first().click(); await espera(300); }
    await p.locator('.dv-raiox input').first().fill('Onde fica o botão de entrar?'); await p.getByRole('button', { name: 'Procurar' }).click(); await p.locator('.dv-raiox .ag-ev').first().waitFor();
    await p.frameLocator('iframe.emb-view').locator('.botao').waitFor(); await p.mouse.click(1594, 870); await p.mouse.move(1594, 860); await espera(1500); return { p };
  },
  // A sessão do Claude Code com o pull request aberto e, embaixo, as três telas do projeto no ar, ligadas ao arquivo que ela mudou
  'agentes-fluxo': async (nav) => {
    const { p } = await quadro(nav, [card('ag', 'agentes', 0, 0, 1030, 396, { title: 'Sessões dos agentes', root: RAIZ, aberta: { agente: 'claude', id: 's1', titulo: 'Pagamento com Pix' } })], { vista: { x: 217, y: 142, zoom: 0.785 }, cfg: {
      arquivos: { ...ARQUIVOS, 'app/pagar/page.tsx': "import Link from 'next/link';\nimport { Pix } from '../../src/components/Pix';\n\nexport default function Pagar() {\n  const { total } = useCarrinho();\n  return (\n    <main className=\"pagina\">\n      <h1>Pague com Pix</h1>\n      <Pix total={total} />\n      <Link href=\"/\">Voltar para a loja</Link>\n    </main>\n  );\n}" },
      depois: String((F, cfg) => {
        const t = window.trama, ha = (min) => Date.now() - min * 6e4, arq = 'app/pagar/page.tsx', ramo = 'claude/pagar-com-pix', usou = (nome, tipo, alvo) => ({ nome, tipo, alvo, arquivo: alvo });
        const sessao = (agente, id, titulo, ramoDela, modelo, mensagens, min, ativa = false) => ({ agente, id, titulo, primeira: titulo, ultima: 'Pronto', pasta: cfg.raiz, ramo: ramoDela, modelo, mensagens, inicio: ha(min + 30), quando: ha(min), ativa, cortado: false, retomar: null });
        t.sessoes.list = async () => [sessao('claude', 's1', 'Pagamento com Pix', ramo, 'claude-opus-5-5', 14, 1, true), sessao('codex', 's2', 'Página da conta', 'codex/conta', '', 9, 48), sessao('gemini', 's3', 'Textos da vitrine', 'gemini/textos', '', 6, 190), sessao('cursor', 's4', 'Filtro de pedidos', 'cursor/filtro', '', 11, 1500)];
        t.sessoes.read = async () => ({ agente: 'claude', id: 's1', total: 3, cortado: false, ativa: true, retomar: 'claude --resume s1', quando: ha(1), mensagens: [
          { papel: 'usuario', texto: 'Troque o cartão pelo Pix na tela de pagar.', quando: ha(9) }, { papel: 'agente', texto: 'Vou ver como a tela está feita.', quando: ha(8), ferramentas: [usou('Read', 'leu', arq), usou('Read', 'leu', 'src/lib/carrinho.ts')] },
          { papel: 'agente', texto: 'Pronto: a tela mostra o código do Pix e o total.', quando: ha(1), ferramentas: [usou('Edit', 'editou', arq)] },
        ], arquivos: [{ arquivo: arq, editou: 1, criou: 0, leu: 1, quando: ha(1) }, { arquivo: 'src/lib/carrinho.ts', editou: 0, criou: 0, leu: 1, quando: ha(8) }] });
        const hh = (c) => c.repeat(40), log = (c, pai, autor, min, assunto, corpo = '') => [hh(c), pai ? hh(pai) : '', autor, 'ana@exemplo.com', String(Math.round(ha(min) / 1000)), assunto, corpo].join('\x1f') + '\x1e', eu = 'Co-Authored-By: Claude <noreply@anthropic.com>';
        t.sessoes.commits = async () => ({ atual: ramo, principal: 'main', ramo, pontaRamo: hh('a'), pontaPrincipal: hh('d'), log: log('a', 'b', 'Ana', 1, 'feat: mostra o código do Pix', eu) + log('b', 'c', 'Ana', 5, 'refactor: tira o cartão', eu) + log('c', 'd', 'Ana', 7, 'fix: soma o total com o frete', eu) + log('d', '', 'Bia', 300, 'docs: explica o frete') });
        t.proj.git = async () => ({ ramo, aFrente: 0, atras: 0, remoto: true, total: 0, arquivos: [] }); t.dev.git = async () => ({ branch: ramo, changed: [], commits: [], remote: `https://github.com/${cfg.repo}.git` }); t.nuvem.pr = async () => ({ numero: 43, url: `https://github.com/${cfg.repo}/pull/43` });
        t.dev.scan = async () => ({ root: cfg.raiz, name: 'loja', framework: 'next', frameworkLabel: 'Next.js', mobile: false, files: 40, scripts: ['dev'], apis: [], tables: [], screens: [['/', 'Início', 'app/page.tsx', ['/conta']], ['/pagar', 'Pagar', arq, ['/']], ['/conta', 'Conta', 'app/conta/page.tsx', []]].map(([route, title, file, links]) => ({ route, title, file, links, blocks: [] })) });
      }) } });
    await p.getByRole('button', { name: 'Recolher painel' }).click(); const c = p.locator('.dv-agentes'); await c.getByRole('button', { name: 'PR #43 aberto' }).waitFor(); await c.getByRole('tab', { name: 'Commits' }).click(); await c.getByRole('button', { name: 'Fluxo das telas' }).click();
    for (const r of ['/pagar', '/conta']) await p.locator('.emb-rota', { hasText: r }).waitFor(); await p.locator('.react-flow__edgelabel-renderer', { hasText: 'CÓDIGO' }).waitFor(); await espera(1500);
    await olhar(p, 'Sessões dos agentes', { zoom: 0.785, em: [217, 142] }); await p.locator('.toast').waitFor({ state: 'detached' }); await p.mouse.click(1594, 870); await p.mouse.move(1594, 860); await espera(900); return { p };
  },
  // O arquivo de estilo de um lado e a tela de verdade do outro: o botão escolhido já mudou de tamanho e de cor
  'edicao-visual': async (nav) => {
    const { p } = await quadro(nav, [card('ed', 'codigo', 0, 0, 500, 560, { title: 'Editor de código', root: RAIZ, file: 'src/loja.css', tabs: ['src/loja.css', 'src/components/Topo.tsx'] }), { id: 'ui', type: 'embed', position: { x: 590, y: 0 }, width: 960, height: 700, data: { service: 'site', url: 'http://localhost:3000', title: 'Interface ao vivo', root: RAIZ } }],
      { ligas: [liga('l1', 'ed', 'ui', { label: 'MOSTRA', color: 'verde', tag: 'pill' })], vista: { x: 20, y: 110, zoom: 1 } });
    await p.getByRole('button', { name: 'Recolher painel' }).click(); const ui = p.locator('.emb-el'), tela = p.frameLocator('iframe.emb-view'); await tela.locator('.botao').waitFor(); await p.locator('.dv-codigo .cm-line', { hasText: '.botao' }).click({ position: { x: 60, y: 8 } });
    await ui.locator('.emb-ve').click(); await ui.locator('.ve').waitFor(); await espera(1200); await tela.locator('.botao').click(); await ui.locator('.ve-el').waitFor();
    await ui.locator('.ve [aria-label="esquerda"]').first().fill('28'); await ui.locator('.ve [aria-label="direita"]').first().fill('28'); await ui.locator('.ve [aria-label="Fundo"]').fill('#e8590c'); await espera(400);
    const h = await tela.locator('[data-trama][data-k="e"]').boundingBox(); await p.mouse.move(h.x + 6, h.y + 6); await p.mouse.down(); await p.mouse.move(h.x + 20, h.y + 6, { steps: 4 }); await p.mouse.move(h.x + 38, h.y + 6, { steps: 4 }); await p.mouse.up();
    await p.mouse.click(1000, 862); await p.mouse.move(1000, 866); await espera(1200); return { p };
  },
  // O quadro que nasce da pasta: arquivos, números, linguagens, editor, terminal e, embaixo, a arquitetura
  'workspace-codigo': async (nav) => {
    const { nos, ligas, terminal } = await quadroPronto(nav), { p } = await quadro(nav, nos, { ligas, vista: { x: 212, y: 132, zoom: 0.553 }, cfg: { telas: { [terminal]: SERVIDOR } } });
    await p.getByRole('button', { name: 'Recolher painel' }).click(); await p.mouse.move(1594, 880); await espera(2000); return { p };
  },
  // Produção e staging no ar, uma prévia publicando e outra que falhou; a produção aberta
  ambientes: async (nav) => {
    const { p } = await quadro(nav, [card('am', 'ambientes', 0, 0, 640, 540, { title: 'Ambientes', repo: REPO, vercel: 'v1', vercelNome: 'loja' })], { vista: noMeio(640, 540, 1.4) });
    await p.locator('.dv-ambientes .ss-row').first().click(); await solta(p); await espera(900); return { p };
  },
  // As tabelas à esquerda, as linhas de clientes no meio e a caixa de SQL embaixo, na base de staging
  'base-dados': async (nav) => {
    const { p } = await quadro(nav, [card('bd', 'banco', 0, 0, 860, 600, { title: 'Base de dados', sbRef: 'sb1', sbNome: 'loja-staging', ambiente: 'staging' })], { vista: noMeio(860, 600, 1.25) });
    await p.locator('.db-side .fx-row', { hasText: 'clientes' }).click(); await p.locator('.db-grid tbody tr').first().waitFor(); await solta(p); await espera(700); return { p };
  },
  // Dois ramos de agentes, com o primeiro aberto: o pull request, os commits e o que mudou num arquivo
  'sessoes-nuvem': async (nav) => {
    const { p } = await quadro(nav, [card('ss', 'sessoes', 0, 0, 640, 620, { title: 'Sessões na nuvem', repo: REPO })], { vista: noMeio(640, 620, 1.25) });
    await p.locator('.dv-sessoes .ss-row').first().click(); await espera(400); await p.locator('.dv-sessoes button.ss-file').first().click(); await solta(p); await espera(700); return { p };
  },
  // Quatro pull requests, com CI e revisão
  github: async (nav) => { const f = await soCard(nav, 'github', 374, 412, { title: 'GitHub', repo: REPO }, { zoom: 0.88 }); await f.p.locator('.gh-pr').nth(3).waitFor(); await solta(f.p); await espera(600); return f; },
  // O Claude Code no terminal, criando uma tela
  terminal: async (nav) => { const f = await soCard(nav, 'terminal', 550, 354, { title: 'Claude Code', preset: 'claude', root: RAIZ }); await solta(f.p); await espera(1500); return f; },
  // O que o Projeto ao vivo viu: a tela nova, os arquivos e o commit
  'ao-vivo': async (nav) => {
    const f = await soCard(nav, 'aovivo', 315, 393, { title: 'Projeto ao vivo', root: RAIZ, watching: true }, { cfg: { depois: String((F, cfg) => {
      // a pasta de verdade avisaria por aqui: cada chamada é uma leva de arquivos gravados
      const telas = [['/', 'Início', 'app/page.tsx'], ['/pedidos', 'Pedidos', 'app/pedidos/page.tsx']], apis = [], commits = [{ hash: '7c6b5a4', author: 'ana', when: '', msg: 'Lista de pedidos' }], agora = Date.now(); let ouve = () => {};
      const scan = () => ({ root: cfg.raiz, name: 'loja', framework: 'next-app', frameworkLabel: 'Next.js', mobile: false, files: 40, scripts: ['dev'], screens: telas.map(([route, title, file]) => ({ route, title, file, blocks: [], links: [] })), apis: apis.map(([route, file]) => ({ route, methods: ['GET'], file })), tables: [] });
      const git = (n) => ({ branch: 'main', changed: Array.from({ length: n }, (_, i) => ({ st: 'M', file: 'a' + i })), commits: [...commits], remote: '' });
      window.trama.dev.watch = async () => ({ scan: scan(), git: git(1) }); window.trama.dev.onChange = (cb) => { ouve = cb; return () => {}; };
      const leva = (min, files, n) => ouve(cfg.raiz, { files, scan: scan(), git: git(n), at: agora - min * 6e4 }), f = (file, kind = 'mudou') => ({ file, kind }); let k = 0;
      const levas = [() => { commits.unshift({ hash: 'b8c7d6e', author: 'ana', when: '', msg: 'Filtro por status nos pedidos' }); leva(7, [], 0); }, () => { apis.push(['/api/perfil', 'app/api/perfil/route.ts']); leva(4, [f('app/api/perfil/route.ts', 'criou')], 1); },
        () => { telas.push(['/configuracoes', 'Configurações', 'app/configuracoes/page.tsx']); leva(2, [f('app/configuracoes/page.tsx', 'criou'), f('src/components/Campo.tsx', 'criou'), f('app/page.tsx')], 3); }, () => { commits.unshift({ hash: 'e4f5a6b', author: 'claude', when: '', msg: 'Tela de configurações' }); leva(0, [], 0); }];
      F.leva = () => levas[k++]?.();
    }) } });
    await espera(500); for (let i = 0; i < 4; i++) { await f.p.evaluate(() => window.__f.leva()); await espera(250); }
    await f.p.getByText('Commit e4f5a6b').waitFor(); await solta(f.p); await espera(700); return f;
  },
  // Uma expedição se mexendo dentro do card: caixas na esteira, a van na rota do cliente e o botão Ao vivo ligado na barra dele
  'cena-vivo': async (nav) => {
    const g = { p: 'gal' }, { p } = await quadro(nav, [cena('cn', 0, 0, 1180, 700, { title: 'Expedição da loja', az: 45, el: 33, zoom: 1.25, plats: [{ id: 'gal', x: -1.5, z: 0, w: 18, d: 10, tone: 'claro' }], links: [{ id: 'r1', a: 'van', b: 'porta', kind: 'rota' }] }, (x) => {
      x('estante', -6, -3.8, { n: 4, label: 'Estoque', ...g }); x('estante', -0.2, -3.8, { n: 4, ...g }); x('empilhadeira', 4.6, -2.6, { ry: 235, ...g });
      x('palete', -9, 1.2, { n: 3, label: 'Recebimento', ...g }); x('palete', -9, 3, { n: 2, ...g }); x('esteira', -2, 1.2, { n: 11, ...g }); x('pessoa', -5, 2.8, g); x('pessoa', 0.5, 2.8, g); x('palete', 5.6, 1.2, { n: 2, ...g });
      x('van', 9.6, 2.5, { id: 'van', hi: true }); x('planta', 12.2, -7, { id: 'porta' }); x('pessoa', 14.2, -4.2); x('casa', 18, -8, { s: 0.7, ry: 270, label: 'Cliente' }); x('arvore', 8, -11, { s: 0.7 }); x('arvore', -9, 9, { s: 0.7 });
    })], { vista: noMeio(1180, 700, 1) });
    await cenaPronta(p); await p.locator('.cena-el').click({ position: { x: 30, y: 30 } }); await p.getByRole('button', { name: 'Ao vivo', exact: true }).click(); await p.mouse.move(1594, 700);
    await p.locator('.cena-vivo canvas').waitFor({ timeout: 40000 }); await p.locator('.cena-vivo-tag').waitFor(); await espera(3000); return { p };
  },
  // O estúdio com céu de fim de tarde, sombra de contato e vagalumes ligados
  ambiente: async (nav) => {
    const p = await modelo(nav, 'Logística', 'Operação logística (3D)'), e = await estudio(p), chip = (nome) => e.locator('.sc-props button.sp-chip', { hasText: nome });
    for (const x of ['Nenhum', 'Fim de tarde', 'Desligada', 'Vagalumes']) { await chip(x).first().click(); await espera(500); } await espera(2500); return { p };
  },
  // Um galpão levantado com peças soltas, com uma parede escolhida: as medidas dela no painel da direita, a esteira andando e o caminhão na rota
  'cena-kit': async (nav) => {
    const { p } = await quadro(nav, [cena('cn', 0, 0, 900, 560, { title: 'Galpão montado peça por peça', az: 40, el: 30, zoom: 0.94, links: [{ id: 'r1', a: 'caminhao', b: 'coleta', kind: 'rota' }, { id: 'r2', a: 'empilhadeira', b: 'canto', kind: 'rota' }] }, (x) => {
      const parede = (t, px, pz, w, o) => x(t, px, pz, { w, h: 3, d: 0.2, y: 0.2, ...o });
      x('piso', 0, 0, { w: 13, d: 9, h: 0.2, mat: 'concreto' }); parede('parede_janela', -4.3, -4.4, 4.3); parede('parede', 0, -4.4, 4.3); parede('parede_janela', 4.3, -4.4, 4.3); parede('parede', -6.4, -2.1, 4.4, { ry: 90 }); parede('parede_porta', -6.4, 2.3, 4.4, { ry: 90 });
      [5, 5, 4, 2].forEach((n, fila) => { for (let i = 0; i < n; i++) x('bloco', 6.2, 4 - i * 0.85 - (fila % 2) * 0.42, { w: 0.82, h: 0.4, d: 0.3, y: 0.2 + fila * 0.41, ry: 90, mat: 'destaque' }); });
      x('piso', -3.2, -2.3, { w: 6.6, d: 4.4, h: 0.2, y: 3.2, mat: 'concreto' }); x('viga', -3.2, 0, { w: 6.6, h: 0.3, d: 0.25, y: 2.9 }); x('pilar', 0, 0, { h: 3, y: 0.2 }); for (let i = 0; i < 5; i++) x('placa_solar', -5.6 + i * 1.2, -2.3, { y: 3.75, inc: 18 });
      x('estante', 1.2, -3.6, { n: 3, s: 0.6, y: 0.2 }); x('esteira', -1.6, 2.2, { n: 8, y: 0.2 }); x('caixas', 3.4, 3.2, { n: 4, y: 0.2 }); x('empilhadeira', 4.4, 1.6, { id: 'empilhadeira', s: 0.8, y: 0.2 }); x('palete', 4.4, -3.4, { id: 'canto', n: 2, s: 0.8, y: 0.2 }); x('caminhao', 10.5, -4, { id: 'caminhao', s: 0.6, hi: true }); x('caixas', 10.5, 6, { id: 'coleta', n: 5, label: 'Coleta' });
    })], { vista: noMeio(900, 560, 1) });
    await estudio(p, { clica: [985, 470], peca: 'Parede com janela' }); return { p };
  },
  // Dois paletes: o do corredor A conta os itens de uma checklist do quadro e já pede reposição
  estoque: async (nav) => {
    const { p } = await quadro(nav, [{ id: 'ck', type: 'checklist', position: { x: 0, y: 0 }, data: { title: 'Corredor A', items: ['Canecas', 'Cadernos', 'Bolsas de lona', 'Luminárias', 'Vasos pequenos'].map((t) => ({ t, done: false })) } },
      cena('cn', 380, 0, 760, 560, { title: 'Estoque da loja', az: 40, el: 14, zoom: 0.7 }, (x) => { x('palete', 0, 0, { label: 'Corredor A', cap: 16, min: 6, fonte: { conta: 'ck', modo: 'contar' } }); x('palete', 2.9, -1.4, { label: 'Corredor B', cap: 16, min: 6, qtd: 14 }); })], { vista: { x: 300, y: 120, zoom: 1 } });
    await estudio(p, { clica: [500, 620], peca: 'Palete com caixas' }); return { p };
  },
  // A horta em canteiros no estúdio de estruturas
  'estruturas-sitio': async (nav) => {
    const p = await modelo(nav, 'Horta e sítio', 'Horta urbana 2,4 × 2,4 m', { w: 1280, h: 800 }); await espera(5000); await p.getByRole('button', { name: 'Abrir em 3D' }).first().click(); await espera(6000); return { p };
  },
  // O arquivo .html que sai de Compartilhar, aberto no navegador na etapa Boas-vindas
  'manual-html': async (nav) => {
    const desenho = await nav.newPage({ viewport: { width: 720, height: 98 }, deviceScaleFactor: 2 }); await desenho.setContent(SALA); const planta = 'data:image/png;base64,' + (await desenho.screenshot()).toString('base64'); await desenho.close();
    const fase = (id, x, title, label, color) => ({ id, type: 'phase', position: { x, y: 0 }, style: { width: 420, height: 520 }, data: { title, label, color } }), etapa = (id, fase, y, n, title, minutes, status, body) => ({ id, type: 'step', parentId: fase, position: { x: 30, y }, data: { n, title, minutes, status, body, attachments: [] } });
    const { p } = await quadro(nav, [], { cfg: { depois: String((F) => { window.trama.app.exportFile = async (nome, texto) => { F.salvo = texto; return nome; }; }),
      spaces: [{ id: 'e1', name: 'Treinamento de vendas', kind: 'Implantação', tipo: 'Treinamento', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'TREINO', sub: 'Roteiro da turma', thumb: [2], current: 0 }],
      boards: { e1: { nodes: [
        fase('f1', 0, 'Abertura', 'FASE 1', 'azul'), fase('f2', 480, 'Prática', 'FASE 2', 'verde'), fase('f3', 960, 'Fechamento', 'FASE 3', 'laranja'),
        etapa('s1', 'f1', 70, '01', 'Boas-vindas', 15, 'ok', '## Objetivo\nReceber a turma, **apresentar quem é quem** e combinar como vai ser o dia.'), etapa('s2', 'f1', 290, '02', 'O que o cliente espera', 20, 'ok', 'Três histórias de atendimento.'),
        etapa('s3', 'f2', 70, '03', 'Ouvir antes de oferecer', 30, 'review', 'Exercício em duplas.'), etapa('s4', 'f2', 290, '04', 'Simular uma ligação', 40, 'pending', 'Uma pessoa liga, a outra atende.'), etapa('s5', 'f3', 70, '05', 'Próximos passos', 15, 'pending', 'O que cada pessoa vai testar na semana.'),
      ], edges: [['s1', 's2'], ['s2', 's3'], ['s3', 's4'], ['s4', 's5']].map(([de, para], i) => liga('l' + i, de, para, {})), viewport: { x: 300, y: 120, zoom: 0.8 } },
      'e1~s1': { nodes: [{ id: 'k1', type: 'checklist', position: { x: 0, y: 0 }, data: { title: 'Antes de começar', items: [{ t: 'Testar o projetor e o som', done: true }, { t: 'Imprimir a lista de presença', done: true }, { t: 'Deixar água e café na sala' }] } }, { id: 'i1', type: 'image', position: { x: 0, y: 320 }, data: { title: 'Planta da sala', url: planta } }], edges: [], viewport: { x: 0, y: 0, zoom: 1 } } } } });
    await p.locator('.react-flow__node').first().waitFor(); await p.getByRole('button', { name: 'Compartilhar' }).click(); await p.getByRole('button', { name: /Exportar manual em HTML/ }).click(); await p.getByRole('button', { name: 'Gerar manual', exact: true }).click(); await p.waitForFunction(() => window.__f.salvo, null, { timeout: 30000 });
    const m = await nav.newPage({ viewport: { width: 1600, height: 950 } }); await m.setContent(await p.evaluate(() => window.__f.salvo)); await m.locator('.menu a', { hasText: 'Boas-vindas' }).click(); await m.locator('.pg.on .fig img').waitFor(); await m.mouse.move(1500, 700); await espera(700); return { p: m };
  },
};
/** As que desenham 3D pedem um navegador que saiba fazer isso sem placa de vídeo. */
const EM_3D = ['cena-vivo', 'ambiente', 'cena-kit', 'estoque', 'estruturas-sitio'];

const nomes = pedidas.length ? pedidas : Object.keys(fotos), feitas = [], falhas = [];
mkdirSync(pasta, { recursive: true });
for (const nome of nomes) {
  const nav = await chromium.launch(EM_3D.includes(nome) ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  try {
    if (!fotos[nome]) throw new Error('não conheço esta foto');
    const { p, clip } = await fotos[nome](nav); await p.screenshot({ path: `${pasta}/${nome}.png`, ...(clip ? { clip } : {}) }); feitas.push(nome);
  } catch (e) { falhas.push(`${nome}: ${String(e?.message ?? e).split('\n').filter((x, i) => !i || /waiting for/.test(x)).slice(0, 2).join(' ')}`); if (process.env.ESPIAR) await nav.contexts()[0]?.pages()[0]?.screenshot({ path: `${process.env.ESPIAR}/${nome}.png` }).catch(() => {}); }
  await nav.close();
}
console.log(`guia-antigas-dev: ${feitas.length} foto(s): ${feitas.join(', ') || 'nenhuma'}`); if (falhas.length) console.log('FALHOU:\n  ' + falhas.join('\n  '));
process.exit(falhas.length ? 1 : 0);
