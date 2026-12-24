// Telas do projeto (0.43, parte 2 do Editor de telas): as regras puras (src/data/telasProjeto.ts), alimentadas pelo leitor de
// verdade (electron/sistema.cjs). Confere: quais telas viram cartão e em que ordem, para onde cada uma leva, o endereço de
// cada uma (com e sem pedaço que muda), o lugar dos cartões e dos fios, e as páginas de um site sem framework.
// Uso: node --experimental-strip-types --no-warnings tests/telas-projeto-0.43.mjs
import { createRequire } from 'node:module';
import * as P from '../src/data/porDentro.ts';
import * as T from '../src/data/telasProjeto.ts';
const exige = createRequire(import.meta.url), { analisar } = exige('../electron/sistema.cjs');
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
igual(T.enderecoDaTela('http://localhost:3000/', '/perfil/:nome?'), 'http://localhost:3000/perfil', 'o pedaço com interrogação pode faltar');
igual(T.enderecoDaTela('nada', '/clientes'), '', 'sem endereço do projeto, nada');
igual(T.enderecoDaTela('http://localhost:3000/', '/x/:id', { id: '../../etc' }), 'http://localhost:3000/x/..%2F..%2Fetc', 'o exemplo não sai do lugar dele');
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
  // lado a lado, o fio sai pela direita e chega pela esquerda; um em cima do outro, sai por baixo e chega por cima
  const lado = q.fios.find((f) => par(f) === 'tela:/ tela:/entrar'), a = q.nos.find((x) => x.id === lado.source), b = q.nos.find((x) => x.id === lado.target);
  igual([lado.sourceHandle, lado.targetHandle], a.position.y === b.position.y ? (a.position.x < b.position.x ? ['d', 'e'] : ['e', 'd']) : (a.position.y < b.position.y ? ['b', 'c'] : ['c', 'b']), 'o fio sai pelo lado que olha para a outra tela');
  // cartão medido mais alto empurra a linha de baixo
  const alto = T.montarTelas(m.telas, { alturas: new Map([[q.nos[0].id, 500]]) });
  certo(Math.min(...alto.nos.slice(4).map((x) => x.position.y)) >= 500 + T.VAO_TELA.y, 'a linha de baixo começa depois do cartão mais alto da de cima', alto.nos.map((x) => x.position.y));
  // a pessoa arrastou um cartão: ele fica onde ela pôs, e o fio escolhe o lado de novo
  const movido = T.montarTelas(m.telas, { alturas: new Map(), movidos: { 'tela:/entrar': { x: 0, y: 900 } } }), e = movido.nos.find((x) => x.id === 'tela:/entrar'), f = movido.fios.find((x) => par(x) === 'tela:/ tela:/entrar');
  igual(e.position, { x: 0, y: 900 }, 'o cartão arrastado fica onde a pessoa pôs');
  igual([f.sourceHandle, f.targetHandle], f.source === 'tela:/' ? ['b', 'c'] : ['c', 'b'], 'e o fio passa a sair por baixo');
  igual(T.porLinha(1), 1, 'uma tela, uma coluna'); igual(T.porLinha(3), 3, 'três telas, uma linha'); igual(T.porLinha(8), 4, 'oito telas, quatro por linha'); igual(T.porLinha(40), 6, 'muitas telas, seis por linha');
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

console.log(erros.length ? `${erros.join('\n')}\ntelas-projeto: ${erros.length} de ${n} falharam` : `telas-projeto: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
