// Por dentro (0.43): as regras puras da tela (src/data/porDentro.ts), alimentadas pelo motor de verdade.
// Confere: colunas e grupos, o caminho de uma peça, as cenas de uma tela, quem mexe em quê, o que vale conferir,
// o que mudou em frases, a busca e o texto para copiar.
// Uso: node tests/por-dentro-regras-0.43.mjs
import { createRequire } from 'node:module';
import * as P from '../src/data/porDentro.ts';
const exige = createRequire(import.meta.url), { analisar, comparar } = exige('../electron/sistema.cjs');
let n = 0; const erros = [];
const certo = (c, nome, veio) => { n++; if (!c) erros.push(`FALHOU: ${nome}${veio === undefined ? '' : `\n   veio: ${JSON.stringify(veio)}`}`); };
const igual = (a, b, nome) => certo(JSON.stringify(a) === JSON.stringify(b), nome, a);
const le = (o) => analisar(new Map(Object.entries(o)));

const LOJA = {
  'package.json': JSON.stringify({ name: 'loja', dependencies: { next: '15', '@supabase/supabase-js': '2', '@clerk/nextjs': '6', stripe: '17' } }),
  'lib/db.ts': "import { createClient } from '@supabase/supabase-js';\nexport const db = createClient('a', 'b');",
  'lib/pagar.ts': "import Stripe from 'stripe';\nconst stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);\nexport const cobrar = () => stripe.paymentIntents.create({ amount: 1, currency: 'brl' });",
  'supabase/migrations/1.sql': 'create table pedidos (id uuid primary key, cliente uuid references clientes(id), total numeric);\ncreate table clientes (id uuid primary key, nome text);\ncreate table itens (id uuid);\ncreate table sobrou (id int);\nalter table pedidos enable row level security;',
  'app/page.tsx': "import Link from 'next/link';\nexport default function Inicio() { return <main><Link href=\"/pedidos\">Pedidos</Link></main>; }",
  'app/pedidos/page.tsx': "'use client';\nimport { useEffect } from 'react';\nexport default function Pedidos() {\n  useEffect(() => { fetch('/api/pedidos'); }, []);\n  const salvar = () => fetch('/api/pedidos', { method: 'POST' });\n  return <main><button onClick={salvar}>Salvar</button><button onClick={() => fetch('/api/sumiu')}>Exportar</button></main>;\n}",
  'app/clientes/page.tsx': "'use client';\nimport { db } from '@/lib/db';\nexport default function Clientes() {\n  const novo = async () => { await db.from('clientes').insert({}); };\n  return <form onSubmit={novo}><button>Criar cliente</button></form>;\n}",
  'app/api/pedidos/route.ts': "import { auth } from '@clerk/nextjs/server';\nimport { db } from '@/lib/db';\nimport { cobrar } from '@/lib/pagar';\nexport async function GET() { return Response.json(await db.from('pedidos').select()); }\nexport async function POST() {\n  const { userId } = await auth(); if (!userId) return new Response('', { status: 401 });\n  await db.from('pedidos').insert({}); await db.from('itens').insert({}); await cobrar(); return new Response();\n}",
  'app/api/limpar/route.ts': "import { db } from '@/lib/db';\nexport async function DELETE() { await db.from('itens').delete(); return new Response(); }",
};
const s = le(LOJA), ix = P.indice(s), id = (x) => `tela:${x}`;

/* ---------- colunas e fios do mapa ---------- */
const m = P.mapa(ix);
igual(m.colunas.map((c) => c.filter((l) => l.k === 'titulo').map((l) => `${l.nome} ${l.n}`)), [['Telas 3'], ['APIs 3'], ['Tabelas 4', 'Serviços de fora 1']], 'três colunas, com o que tem em cada uma');
igual(m.colunas[0].filter((l) => l.k === 'peca').map((l) => l.nome), ['Início', 'Clientes', 'Pedidos'], 'telas: a inicial primeiro, depois pelo endereço');
{ // O que fica em volta das telas (menu, topo) aparece na coluna, mas não é uma tela: a coluna conta o mesmo que a frase ao lado.
  const ex = P.indice(exige('../src/data/porDentroExemplo.json').projeto.sistema), t = P.mapa(ex).colunas[0], telas = t.find((l) => l.nome === 'Telas').n;
  certo(t.some((l) => l.peca?.tipo === 'moldura') && P.resumo(ex).contagem.startsWith(`${telas} telas,`), 'a coluna Telas e a frase contam igual', [telas, P.resumo(ex).contagem]);
}
igual(m.colunas[1][1].nome.startsWith('/api/pedidos'), true, 'API ligada a tela vem antes da solta');
certo(m.tracos.some((t) => t.de === id('/clientes') && t.para === 'tabela:clientes' && t.grava && !t.le), 'tela que fala direto com a tabela tem fio direto');
certo(!m.tracos.some((t) => t.fios.some((f) => f.tipo === 'abre' || f.tipo === 'aponta')), 'navegação e chave estrangeira não viram fio do mapa');
igual(P.mapa({ ...ix, s: { ...s, pecas: [] } }).colunas, [], 'nada lido: nenhuma coluna');

/* ---------- muitas APIs viram grupos ---------- */
const muitas = { 'package.json': JSON.stringify({ dependencies: { next: '15' } }) };
for (const a of ['pedidos', 'clientes', 'estoque']) for (let i = 0; i < 9; i++) muitas[`app/api/v1/${a}/x${i}/route.ts`] = 'export async function GET() { return new Response(); }';
muitas['app/api/sozinha/route.ts'] = 'export async function GET() { return new Response(); }';
const im = P.indice(le(muitas)), g = P.mapa(im);
igual(g.colunas[0].map((l) => `${l.k} ${l.nome} ${l.n ?? ''}`.trim()), ['titulo APIs 28', 'grupo clientes 9', 'grupo estoque 9', 'grupo pedidos 9', 'peca /api/sozinha'], 'APIs juntas por área; a sozinha fica solta');
igual(P.mapa(im, { abertos: new Set(['grupo:estoque']) }).colunas[0].filter((l) => l.dentro).length, 9, 'grupo aberto mostra as de dentro');
igual(P.agrupar(['accounts:a', 'accounts:b', 'proj:x', 'proj:y'].map((x) => ({ id: x, tipo: 'api', nome: x, canal: true }))).map((x) => `${x.nome} ${x.ids.length}`), ['accounts 2', 'proj 2'], 'canais do Electron pela primeira parte do nome');
igual(P.agrupar(Array.from({ length: 40 }, (_x, i) => ({ id: `${i}`, tipo: 'api', nome: `GET /api/loja/${i % 4 ? 'pedidos' : 'clientes'}/${i}`, rota: `/api/loja/${i % 4 ? 'pedidos' : 'clientes'}/${i}` }))).map((x) => `${x.nome} ${x.ids.length}`), ['loja/clientes 10', 'loja/pedidos 30'], 'quando tudo começa igual, desce um nível');

/* ---------- o caminho de uma peça ---------- */
const nomes = (l) => [...l].sort();
igual(nomes(P.caminho(ix, id('/pedidos')).pecas), ['api:GET /api/pedidos', 'api:POST /api/pedidos', 'externo:stripe', 'tabela:itens', 'tabela:pedidos', 'tela:/pedidos'], 'da tela até o dado');
igual(nomes(P.caminho(ix, 'tabela:itens').pecas), ['api:DELETE /api/limpar', 'api:POST /api/pedidos', 'tabela:itens', 'tela:/pedidos'], 'do dado até a tela');
igual(nomes(P.caminho(ix, 'api:POST /api/pedidos').pecas), ['api:POST /api/pedidos', 'externo:stripe', 'tabela:itens', 'tabela:pedidos', 'tela:/pedidos'], 'da API para os dois lados');
igual([...P.caminho(ix, 'nada').pecas], ['nada'], 'peça que não existe não quebra');
const so = P.mapa(ix, { so: P.caminho(ix, 'tabela:itens').pecas });
igual(so.colunas.map((c) => c.filter((l) => l.k === 'peca').length), [1, 2, 1], 'mapa só do caminho');

/* ---------- cenas de uma tela ---------- */
const cs = P.cenas(ix, id('/pedidos'));
igual(cs.map((c) => `${P.dizGatilho(c.gatilho)}: ${c.passos.map((p) => `${P.VERBO[p.fio.tipo]} ${p.alvo.nome} [${p.depois.map((f) => `${f.tipo} ${f.para}`)}]`)}`), ['Ao abrir: chama GET /api/pedidos [le tabela:pedidos]', 'Ao clicar em “Salvar”: chama POST /api/pedidos [grava tabela:itens,grava tabela:pedidos,usa externo:stripe]'], 'ao abrir primeiro, depois cada botão');
igual(P.cenas(ix, id('/clientes')).map((c) => P.dizGatilho(c.gatilho)), ['Ao enviar “Criar cliente”'], 'formulário');
igual([undefined, { t: 'clicar' }, { t: 'enviar' }, { t: 'mudar' }, { t: 'mudar', x: 'Status' }].map(P.dizGatilho), ['Não deu para saber quando', 'Ao clicar', 'Ao enviar o formulário', 'Ao mudar um campo', 'Ao mudar “Status”'], 'o gatilho em palavras');
const pr = P.paradas(ix, id('/pedidos'));
igual(pr.map((x) => P.semFichas(x.texto)), ['Ao abrir, a tela Pedidos chama GET /api/pedidos.', 'GET /api/pedidos lê pedidos.', 'Ao clicar em “Salvar”, a tela Pedidos chama POST /api/pedidos.', 'POST /api/pedidos grava em itens.', 'POST /api/pedidos grava em pedidos.', 'POST /api/pedidos usa Stripe.'], 'passo a passo: uma frase por salto');
certo(pr.every((x) => x.prova.arquivo && x.prova.linha > 0 && x.prova.trecho), 'todo passo tem arquivo, linha e a linha escrita');
igual(P.paradas(ix, id('/pedidos'), cs[1]).length, 4, 'passo a passo de um botão só');
igual(P.paradas(ix, 'tabela:itens').map((x) => P.semFichas(x.texto)), ['DELETE /api/limpar grava em itens.', 'Ao clicar em “Salvar”, a tela Pedidos chama POST /api/pedidos.', 'POST /api/pedidos grava em itens.'], 'passo a passo que termina na tabela');

/* ---------- quem usa ---------- */
const q = P.quemUsa(ix, 'tabela:pedidos');
igual([q.direto.map((u) => `${u.tipo} ${u.peca.nome}`), q.telas.map((u) => `${u.peca.nome} ${u.tipo} por ${u.por?.nome}`)], [['le GET /api/pedidos', 'grava POST /api/pedidos'], ['Pedidos le por GET /api/pedidos', 'Pedidos grava por POST /api/pedidos']], 'quem mexe direto e quais telas chegam');

/* ---------- conclusão primeiro ---------- */
igual(P.resumo(ix).contagem, '3 telas, 3 APIs, 4 tabelas e 1 serviço de fora', 'contagem em palavras');
igual(P.resumo(ix).centro, undefined, 'sem centro quando nenhuma tabela é usada por mais de uma tela');
igual([P.conta(1, P.TIPO.tela), P.conta(1200, P.TIPO.api), P.lista(['a']), P.lista(['a', 'b', 'c']), P.lista(['a', 'b', 'c', 'd'], 2)], ['1 tela', '1.200 APIs', 'a', 'a, b e c', 'a, b e mais 2'], 'números e listas');

/* ---------- vale conferir ---------- */
const av = P.conferir(ix), do_ = (x) => av.find((a) => a.id === x);
igual(av.map((a) => a.id), ['sem-rls', 'sem-login', 'sem-destino', 'api-solta', 'tabela-parada'], 'do mais sério para o menos');
igual([do_('sem-rls').tom, do_('sem-rls').itens.map((i) => i.nome)], ['risco', ['clientes']], 'tabela usada direto pela tela, sem RLS (pedidos tem)');
igual(do_('sem-login').itens.map((i) => i.nome), ['DELETE /api/limpar'], 'API que grava sem conferência, quando outra confere');
igual([do_('sem-destino').itens[0].nome, do_('sem-destino').itens[0].lugar.arquivo], ['GET /api/sumiu', 'app/pedidos/page.tsx'], 'chamada para API que não existe');
igual(do_('tabela-parada').itens.map((i) => i.nome), ['sobrou'], 'tabela que ninguém usa');
certo(av.every((a) => /\.$/.test(a.titulo) && /\.$/.test(a.texto) && !/!|inseguro|vulner|quebrad/i.test(a.titulo + a.texto)), 'frases com ponto final e sem alarme', av.map((a) => a.titulo));
const semAuth = P.conferir(P.indice(le({ ...LOJA, 'app/api/pedidos/route.ts': LOJA['app/api/pedidos/route.ts'].replace(/const \{ userId \}.*\n/, '\n') })));
certo(!semAuth.some((a) => a.id === 'sem-login'), 'projeto sem login nenhum não ganha aviso de login');
const portas = P.conferir(P.indice(le({ ...LOJA, 'app/api/webhooks/stripe/route.ts': LOJA['app/api/limpar/route.ts'].replace('DELETE', 'POST'), 'app/api/auth/cadastro/route.ts': LOJA['app/api/limpar/route.ts'].replace('DELETE', 'POST') }))).find((a) => a.id === 'sem-login');
igual(portas.itens.map((i) => i.nome), ['DELETE /api/limpar'], 'webhook e cadastro são portas abertas de propósito');

/* ---------- quem mexe em quê ---------- */
const x = P.matriz(ix), cel = (a, b) => { const c = x.celula.get(P.naMatriz(a, b)); return c ? `${c.le ? 'L' : ''}${c.grava ? 'G' : ''}` : ''; };
igual([x.linhas.map((l) => l.nome), x.colunas.map((c) => c.nome)], [['clientes', 'itens', 'pedidos'], ['Pedidos', 'Clientes']], 'tabelas por telas');
igual([cel('tabela:pedidos', id('/pedidos')), cel('tabela:itens', id('/pedidos')), cel('tabela:clientes', id('/clientes')), cel('tabela:clientes', id('/pedidos'))], ['LG', 'G', 'G', ''], 'lê e grava, passando pela API');
const semTela = Object.fromEntries(Object.entries(LOJA).filter(([f]) => !/page\.tsx$/.test(f)));
igual(P.matriz(P.indice(le(semTela))).colunas.map((c) => c.nome).sort(), ['limpar', 'pedidos'], 'sem telas: por área de API');
const soltas = P.indice(le({ ...semTela, 'app/page.tsx': 'export default function I() { return <p>oi</p>; }' }));
igual([P.matriz(soltas).colunas.length, P.resumo(soltas).centro?.peca.nome, P.resumo(soltas).centro?.quem[1]], [2, 'itens', 'APIs mexem nela'], 'telas que não chegam em nenhum dado: mostra pelas APIs');

/* ---------- o que mudou, em frases ---------- */
const depois = { ...LOJA,
  'app/api/pedidos/route.ts': LOJA['app/api/pedidos/route.ts'].replace(/const \{ userId \}.*\n/, '\n').replace("await db.from('itens').insert({}); ", ''),
  'app/relatorio/page.tsx': "'use client';\nexport default function Relatorio() { fetch('/api/pedidos'); return null; }",
  'supabase/migrations/2.sql': 'alter table clientes add column email text;\nalter table clientes enable row level security;' };
delete depois['app/api/limpar/route.ts'];
const muda = (a, b, arquivos) => { const A = le(a), B = le(b), d = comparar(A, B), saiu = new Set(d.pecas.saiu); return { ix: P.indice(B), m: { desde: 'HEAD', arquivos, ...d, antigas: A.pecas.filter((p) => saiu.has(p.id)) } }; };
const d = muda(LOJA, depois, 5), nv = P.novidades(d.ix, d.m);
igual(nv.map((v) => `${v.k}${v.tom ? `/${v.tom}` : ''} ${P.semFichas(v.texto)}`), [
  'mudou/risco Não achei mais a conferência de login em POST /api/pedidos.', 'mudou/bom A tabela clientes ganhou regras de acesso (RLS).', 'entrou Entrou a tela Relatorio.', 'saiu Saiu DELETE /api/limpar.', 'mudou A tabela clientes ganhou email.', 'saiu POST /api/pedidos não grava em mais itens.',
].map((t) => t.replace('não grava em mais itens', 'não grava mais em itens')), 'risco primeiro, e cada mudança numa frase');
igual(nv[2].junto.map(P.semFichas), ['Relatorio agora chama GET /api/pedidos.'], 'as ligações da tela nova vêm junto dela');
igual(P.resumoDaMudanca(d.ix, d.m), '5 arquivos mudaram. No funcionamento: entrou 1 tela; saíram 1 API e 1 ligação; mudaram por dentro 2 peças.', 'resumo da mudança');
const so1 = muda(LOJA, { ...LOJA, 'app/page.tsx': `// oi\n${LOJA['app/page.tsx']}` }, 1);
igual([P.resumoDaMudanca(so1.ix, so1.m), P.resumoDaMudanca(so1.ix, { ...so1.m, arquivos: 0 })], ['1 arquivo mudou, e o funcionamento continua igual.', 'Nada mudou desde então.'], 'mexeu no arquivo, não no funcionamento');

/* ---------- a chamada que ficou sem destino: a frase não pode dizer que a tela parou de chamar ---------- */
{
  const frases = (x) => P.novidades(x.ix, x.m).map((v) => `${v.k}${v.tom ? `/${v.tom}` : ''} ${P.semFichas(v.texto)}`), sem = (o, ...l) => Object.fromEntries(Object.entries(o).filter(([k]) => !l.includes(k)));
  const rota = LOJA['app/api/pedidos/route.ts'], soGet = { ...LOJA, 'app/api/pedidos/route.ts': rota.split('\n').slice(0, 4).join('\n') };
  const q = muda(LOJA, soGet, 1), qn = P.novidades(q.ix, q.m);
  igual(frases(q)[0], 'mudou/risco Pedidos ainda chama POST /api/pedidos, que não achei mais.', 'a API saiu e a tela continua chamando: é o primeiro aviso');
  certo(!frases(q).some((t) => /Pedidos não chama mais/.test(t)), 'e nunca diz que a tela parou de chamar', frases(q));
  igual([qn[0].prova.arquivo, qn[0].prova.linha, qn[0].ids], ['app/pedidos/page.tsx', 5, [id('/pedidos')]], 'com o lugar da chamada, para abrir e consertar');
  const saiu = qn.find((v) => v.id === 'api:POST /api/pedidos');
  igual([P.semFichas(saiu.texto), saiu.junto.map(P.semFichas), saiu.texto.filter((t) => typeof t !== 'string').map((t) => t.fora)], ['Saiu POST /api/pedidos.', [], [true]], 'quem ainda chama não aparece como quem chamava; e a peça que saiu não é um lugar para onde ir');
  igual(P.resumoDaMudanca(q.ix, q.m), '1 arquivo mudou. No funcionamento: saíram 1 API e 1 serviço de fora; 1 chamada ficou sem destino.', 'o resumo conta a chamada, e não uma ligação que saiu');
  igual(P.mudancaEmTexto(q.ix, q.m).split('\n')[1], '- Pedidos ainda chama POST /api/pedidos, que não achei mais. (app/pedidos/page.tsx:5)', 'o texto para copiar também');

  const junto = muda(LOJA, { ...soGet, 'app/pedidos/page.tsx': LOJA['app/pedidos/page.tsx'].replace(/  const salvar = .*\n/, '').replace(' onClick={salvar}', '') }, 2), js = P.novidades(junto.ix, junto.m).find((v) => v.id === 'api:POST /api/pedidos');
  igual([js.junto.map(P.semFichas), frases(junto).filter((t) => /risco|ainda|não chama mais/.test(t))], [['Quem chamava: Pedidos.'], []], 'saíram juntas: diz quem chamava, uma vez só');

  const novo = muda(LOJA, { ...LOJA, 'app/pedidos/page.tsx': LOJA['app/pedidos/page.tsx'].replace('<main>', "<main><button onClick={() => fetch('/api/frete')}>Frete</button>") }, 1);
  igual([frases(novo), P.resumoDaMudanca(novo.ix, novo.m)], [['mudou/atencao Pedidos agora chama GET /api/frete, que não achei neste projeto.'], '1 arquivo mudou. No funcionamento: 1 chamada ficou sem destino.'], 'chamada nova para o que não existe: avisa, sem alarme, e não diz que continua igual');
  const un = P.uniao(novo.ix, novo.m); igual([[...un.so], [...un.pecas]], [[id('/pedidos')], [[id('/pedidos'), 'conferir']]], 'e a tela aparece no mapa do que mudou');

  // Um link de menu para uma tela que saiu está em várias telas: uma frase só.
  const menu = { ...LOJA, 'app/layout.tsx': "import Link from 'next/link';\nexport default function L({ children }) { return <div>{children}</div>; }" };
  for (const t of ['a', 'b', 'c', 'd', 'e']) menu[`app/${t}/page.tsx`] = `import Link from 'next/link';\nexport default function T() { return <Link href="/clientes">Clientes</Link>; }`;
  const mm = muda(menu, sem(menu, 'app/clientes/page.tsx'), 1), risco = P.novidades(mm.ix, mm.m).filter((v) => v.tom === 'risco');
  igual([risco.map((v) => P.semFichas(v.texto)), risco[0].ids.length], [['A, B, C e mais 2 ainda abrem Clientes, que não achei mais.'], 5], 'várias telas com o mesmo problema: uma frase');
  igual(P.uniao(q.ix, q.m).pecas.get(id('/pedidos')), 'conferir', 'no mapa, a tela que ficou sem destino pede para conferir');

  // O mesmo link num componente que três telas usam é uma chamada só, num lugar só.
  const comum = { ...LOJA, 'components/Menu.tsx': "import Link from 'next/link';\nexport const Menu = () => <Link href=\"/clientes\">Clientes</Link>;" };
  for (const t of ['a', 'b', 'c']) comum[`app/${t}/page.tsx`] = "import { Menu } from '@/components/Menu';\nexport default function T() { return <Menu />; }";
  const cm = muda(comum, sem(comum, 'app/clientes/page.tsx'), 1);
  igual([P.novidades(cm.ix, cm.m).filter((v) => v.tom === 'risco').map((v) => P.semFichas(v.texto)), /(\d+) chamadas? fic\w+ sem destino/.exec(P.resumoDaMudanca(cm.ix, cm.m))?.[0]], [['A, B e C ainda abrem Clientes, que não achei mais.'], '1 chamada ficou sem destino'], 'um componente usado em três telas: uma chamada, e as três telas na frase');

  // A tabela que o código usa e ninguém cria.
  const semSql = muda(LOJA, { ...LOJA, 'supabase/migrations/1.sql': LOJA['supabase/migrations/1.sql'].replace('create table itens (id uuid);\n', '') }, 1), sq = P.novidades(semSql.ix, semSql.m);
  igual([sq.map((v) => `${v.tom} ${P.semFichas(v.texto)}`), sq[0].junto.map(P.semFichas)], [['risco Não achei mais a definição da tabela itens.'], ['Quem ainda usa: DELETE /api/limpar e POST /api/pedidos.']], 'a definição da tabela saiu, e o código continua usando');
  const volta = muda({ ...LOJA, 'supabase/migrations/1.sql': LOJA['supabase/migrations/1.sql'].replace('create table itens (id uuid);\n', '') }, LOJA, 1);
  igual(frases(volta), ['mudou A tabela itens agora está definida neste projeto.'], 'e o contrário');
  const usa = muda(LOJA, { ...LOJA, 'app/api/cupom/route.ts': "import { db } from '@/lib/db';\nexport async function GET() { return Response.json(await db.from('cupons').select()); }" }, 1);
  igual(frases(usa), ['mudou/atencao Entrou a tabela cupons, que não achei definida neste projeto.', 'entrou Entrou GET /api/cupom.'].map((t) => t.replace('mudou/atencao Entrou', 'entrou/atencao Entrou')), 'tabela nova no código que ninguém cria');
  const semBanco = sem(LOJA, 'supabase/migrations/1.sql'), livre = muda(semBanco, { ...semBanco, 'app/api/cupom/route.ts': "import { db } from '@/lib/db';\nexport async function GET() { return Response.json(await db.from('cupons').select()); }" }, 1);
  igual(frases(livre), ['entrou Entrou GET /api/cupom.', 'entrou Entrou a tabela cupons.'], 'projeto que não guarda a definição de nenhuma tabela: não avisa');

  certo([q, junto, novo, mm, semSql, usa].flatMap(frases).every((t) => /\.$/.test(t) && !/!|quebr|erro|perigo/i.test(t)), 'frases com ponto final e sem alarme');
}

/* ---------- a chamada sem destino na ficha e no texto ---------- */
{
  igual(P.semDestinoDe(ix, id('/pedidos')).map((x) => [x.endereco, x.gatilhos.map(P.dizGatilho), x.prova.arquivo, x.prova.linha]), [['GET /api/sumiu', ['Ao clicar em “Exportar”'], 'app/pedidos/page.tsx', 6]], 'a ficha da tela sabe o que ela chama e não existe');
  igual(P.semDestinoDe(ix, id('/clientes')), [], 'e a das outras não');
  igual(do_('sem-destino').itens[0].peca, id('/pedidos'), 'no painel, o aviso leva até a tela que chama');
  certo(P.emTexto(ix, id('/pedidos')).includes('- Ao clicar em “Exportar”: chama GET /api/sumiu, que não achei neste projeto (app/pedidos/page.tsx:6)'), 'e o texto para copiar conta', P.emTexto(ix, id('/pedidos')));
}

/* ---------- busca e texto ---------- */
igual([P.procurar(ix, 'pedidos')[0].nome, P.procurar(ix, 'PÉDIDOS').length > 2, P.procurar(ix, 'nome').map((p) => p.nome), P.procurar(ix, '  ')], ['Pedidos', true, ['clientes'], []], 'busca sem acento, por endereço e por coluna da tabela');
const t = P.emTexto(ix, id('/pedidos'));
certo(t.startsWith('# Tela: Pedidos /pedidos (app/pedidos/page.tsx:3)') && t.includes('- Ao clicar em “Salvar”: chama POST /api/pedidos (app/pedidos/page.tsx:5)') && /\n {2}- grava em pedidos \(app\/api\/pedidos\/route\.ts:7\)/.test(t), 'texto para copiar, com arquivo e linha', t);
certo(/Confere o login \(app\/api\/pedidos\/route\.ts:6\)/.test(P.emTexto(ix, 'api:POST /api/pedidos')) && /Telas que chegam aqui: Pedidos/.test(P.emTexto(ix, 'tabela:pedidos')), 'API diz onde confere o login; tabela diz as telas', P.emTexto(ix, 'tabela:pedidos'));

/* ---------- biblioteca: pastas ---------- */
const lib = le({ 'package.json': '{"name":"x"}', 'src/index.ts': "import { a } from './nucleo/a';\nimport { b } from './util/b';\nexport { a, b };", 'src/nucleo/a.ts': "import { b } from '../util/b';\nexport const a = b;", 'src/util/b.ts': 'export const b = 1;' }), il = P.indice(lib), ml = P.mapa(il);
igual([lib.modo, ml.colunas.map((c) => `${c[0].nome} ${c[0].n}: ${c.slice(1).map((l) => l.nome)}`), ml.tracos.length], ['pastas', ['Começam 1: src', 'No meio 1: src/nucleo', 'Base de tudo 1: src/util'], 3], 'biblioteca: de quem usa para quem é usado');
igual(P.resumo(il).centro && `${P.resumo(il).centro.peca.nome} ${P.resumo(il).centro.n}`, 'src/util 2', 'a parte mais usada');

for (const e of erros) console.log(e);
console.log(`por-dentro-regras: ${n - erros.length} ok, ${erros.length} falha(s)`);
process.exit(erros.length ? 1 : 0);
