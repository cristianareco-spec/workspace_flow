/** Cards e gráficos com a aparência e os números certos (0.44.1): o que as fotos novas do guia mostraram quebrado.
 *  1. No app instalado, o projeto da própria pessoa abre com os números dela (desde a 0.39 abria com tudo em zero).
 *  2. Peças diferentes com a mesma classe não mudam o estilo uma da outra: Raio-X, Relatório de QA, Ambientes, Sessões, contas dos agentes e comentários.
 *  3. Selo "Do quadro" do tamanho do selo, gráfico na largura do card em qualquer zoom, grupo sem moldura, botão de recolher inteiro
 *     e a etiqueta da etapa na cor que o espaço escolheu.
 *  4. Escolher um card não mexe no que está dentro dele: "escolhido" e a caixa de lista tinham o mesmo nome de classe. Era isso que deixava vazia a aba Equipe do novelo.
 *   npm run build && npx vite preview --port 4173 & node tests/cards-certos-0.44.mjs [pasta para fotos, ou -] [casos: projeto cards graficos quadro escolhido] */
import { createRequire, registerHooks } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const [saida, ...pedidos] = process.argv.slice(2), pasta = saida === '-' ? '' : saida, caso = (nome) => !pedidos.length || pedidos.includes(nome); if (pasta) mkdirSync(pasta, { recursive: true });
let n = 0; const erros = [];
const ok = (c, m) => { if (c) n++; else erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: era ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`);
const perto = (a, b, folga, m) => ok(Math.abs(a - b) <= folga, `${m}: era perto de ${b}, veio ${a}`);

const ESPACO = (x = {}) => ({ id: 'e1', name: 'Loja nova', kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0, ...x });
const no = (id, type, x, y, width, height, data) => ({ id, type, position: { x, y }, width, height, data });
const card = (id, kind, x, y, w, h, data) => no(id, 'dev', x, y, w, h, { kind, ...data });
const seta = (de, para) => ({ id: de + para, source: de, target: para, sourceHandle: 'r', targetHandle: 'l', type: 'flow', data: {} });
/** O projeto da pessoa, como o leitor do app devolve. */
const LIDO = {
  root: '/p/loja', name: 'loja', framework: 'next-app', frameworkLabel: 'Next.js', mobile: false, files: 80, descricao: 'Loja da Ana', versao: '1.4.0', arquivos: 80, linhas: 12345, dependencias: 21, todos: 7, testes: 4, cortado: false, ms: 300,
  linguagens: [{ nome: 'TypeScript', cor: '#3178C6', arquivos: 60, linhas: 9000 }, { nome: 'CSS', cor: '#1572B6', arquivos: 20, linhas: 3345 }],
  areas: [{ id: 'front', nome: 'Interface', arquivos: 50, linhas: 8000 }, { id: 'back', nome: 'Servidor', arquivos: 30, linhas: 4345 }],
  tecnologias: [{ nome: 'Next.js', area: 'front', cor: '#111', onde: '' }], ligacoes: [], maiores: [], scripts: [], env: [], leiame: '', entradas: [], tables: [],
  modulos: [{ nome: 'src/telas', arquivos: 50, linhas: 8000, area: 'front', linguagem: 'TypeScript' }, { nome: 'server', arquivos: 30, linhas: 4345, area: 'back', linguagem: 'TypeScript' }],
  screens: [{ route: '/', file: 'app/page.tsx', title: 'Início', blocks: [], links: [] }, { route: '/pedidos', file: 'app/pedidos/page.tsx', title: 'Pedidos', blocks: [], links: [] }], apis: [{ route: '/api/pedidos', methods: ['GET'], file: 'app/api/pedidos/route.ts' }],
};
const montar = (F, cfg) => {
  const t = window.trama, ha = (min) => Date.now() - min * 6e4, usou = (nome, tipo, alvo) => ({ nome, tipo, alvo, arquivo: alvo });
  F.pasta = '/p/loja'; t.proj.scan = async () => cfg.lido;
  t.nuvem.status = async () => ({ vercel: true, supabase: false, cloudflare: false, gcloud: false }); t.nuvem.projetos = async () => ({ vercel: [{ id: 'v1', nome: 'loja', time: '', repo: 'ana/loja', framework: 'nextjs' }], cloudflare: [], supabase: [], erros: [] }); t.nuvem.pr = async () => null;
  t.nuvem.ambientes = async () => ({ padrao: 'main', at: Date.now(), erros: [], ambientes: [
    { id: 'a1', tipo: 'producao', provedor: 'vercel', nome: 'loja', url: 'https://loja.example.com', ramo: 'main', estado: 'ok', quando: ha(60), msg: 'Pix', sha: 'a1b2c3d', autor: 'Ana' },
    { id: 'a2', tipo: 'previa', provedor: 'vercel', nome: 'loja', url: 'https://loja-1.example.com', ramo: 'ajuste', estado: 'construindo', quando: ha(4), msg: 'Ajuste', sha: 'b1b2c3d', autor: 'Ana' }] });
  t.sessoes.list = async () => [{ agente: 'claude', id: 's1', titulo: 'Pagamento', primeira: 'Pagamento', ultima: 'Pronto', pasta: '/p/loja', ramo: 'claude/pagar', modelo: 'modelo-x', mensagens: 3, inicio: ha(30), quando: ha(1), ativa: true, cortado: false, retomar: null }];
  t.sessoes.read = async () => ({ agente: 'claude', id: 's1', total: 2, cortado: false, ativa: true, retomar: null, quando: ha(1), mensagens: [{ papel: 'usuario', texto: 'Troque o cartão.', quando: ha(9) }, { papel: 'agente', texto: 'Pronto.', quando: ha(1), ferramentas: [{ ...usou('Edit', 'editou', 'src/a.ts'), antes: 'um', depois: 'dois' }] }], arquivos: [{ arquivo: 'src/a.ts', editou: 1, criou: 0, leu: 1, quando: ha(1) }] });
};
const nav = await chromium.launch();
/** Um espaço com o quadro que o caso pede. */
const abrir = async (nos, { ligas = [], vista = { x: 300, y: 90, zoom: 1 }, onde = '/espacos/e1', espaco = {}, w = 1600, h = 950, novelos, trabalhos, ...x } = {}) => {
  const t = await abrirTela(nav, { montar, onde, w, h, reducedMotion: 'reduce', cfg: { lido: LIDO, novelos, trabalhos, spaces: [ESPACO(espaco)], boards: { e1: { nodes: nos, edges: ligas, viewport: vista } } }, ...x });
  t.p.setDefaultTimeout(9000); return { ...t, foto: (f) => (pasta ? t.p.screenshot({ path: `${pasta}/${f}.png` }) : null) };
};
/** Estilo calculado do primeiro elemento do seletor. */
const estilo = (p, sel, ...nomes) => p.evaluate(([sel, nomes]) => { const e = document.querySelector(sel); if (!e) return `não achei ${sel}`; const s = getComputedStyle(e); return nomes.map((x) => s[x]); }, [sel, nomes]);
/** O ponto (dx, dy) do elemento, de 0 a 1, aparece mesmo na tela (nada corta nem cobre)? */
const aparece = (p, sel, dx = 0.5, dy = 0.5) => p.evaluate(([sel, dx, dy]) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(), a = document.elementFromPoint(r.left + r.width * dx, r.top + r.height * dy); return !!a && (e === a || e.contains(a)); }, [sel, dx, dy]);

/* 1. O projeto da pessoa abre com os números dela */
if (caso('projeto')) {
  const t = await abrir([], { onde: '/espacos/e1?modelo=projeto' }), { p } = t; await p.locator('.wg-metrica').first().waitFor(); await espera(900);
  const texto = (await p.locator('.react-flow__node-widget').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
  for (const [nome, valor] of [['Arquivos', '80'], ['Linhas de código', '12.345'], ['Dependências', '21'], ['Telas', '2'], ['APIs', '1'], ['Pendências (TODO)', '7']]) ok(texto.some((x) => x === `${nome} ${valor}`), `projeto: "${nome}" devia mostrar ${valor}, veio ${JSON.stringify(texto.find((x) => x.startsWith(nome)))}`);
  igual(texto.filter((x) => /Sem dados para mostrar/.test(x)), [], 'projeto: gráfico sem dados');
  const linguagens = texto.find((x) => x.startsWith('Linguagens')) ?? '', partes = texto.find((x) => x.startsWith('Maiores partes')) ?? '';
  ok(/TypeScript/.test(linguagens) && /CSS/.test(linguagens), `projeto: linguagens → ${linguagens}`); ok(/src\/telas.*server/.test(partes), `projeto: maiores partes → ${partes}`);
  igual(t.erros, [], 'projeto: erros'); await t.foto('1-projeto'); await t.fecha();
}

/* 2. Cada card com o estilo dele, com todos os outros carregados */
if (caso('cards')) {
  const achado = (id, x = {}) => ({ id, at: 1, titulo: 'O cupom some ' + id, tipo: 'bug', gravidade: 'alto', area: 'Carrinho', ...x });
  const t = await abrir([
    card('rx', 'raiox', 0, 0, 500, 400, { title: 'Raio-X', root: '/p/loja', evid: [{ arquivo: 'src/a.ts', linha: 9, trecho: 'const a = 1;', nota: 'Uma nota.', ok: true }, { arquivo: 'src/b.ts', linha: 3, trecho: 'x', ok: false }] }),
    card('qa', 'qa', 520, 0, 420, 400, { title: 'Relatório de QA', achados: [achado('q1', { passos: ['Abrir', 'Voltar'], esperado: 'Fica', aconteceu: 'Some' }), achado('q2')] }),
    card('am', 'ambientes', 0, 420, 500, 380, { title: 'Ambientes', repo: 'ana/loja', vercel: 'v1', vercelNome: 'loja' }),
    card('ag', 'agentes', 520, 420, 760, 380, { title: 'Sessões dos agentes', root: '/p/loja', aberta: { agente: 'claude', id: 's1', titulo: 'Pagamento' } }),
  ]), { p } = t; await p.locator('.dv-ambientes .ss-row').nth(1).waitFor(); await p.locator('.dv-agentes .ag-chip').first().waitFor(); await espera(500);
  igual(await estilo(p, '.dv-raiox .ag-ev', 'display', 'columnGap', 'paddingTop', 'paddingLeft', 'marginBottom', 'cursor'), ['flex', '9px', '7px', '8px', '4px', 'pointer'], 'Raio-X: a evidência é uma linha com respiro');
  igual(await estilo(p, '.dv-qa .ag-item', 'display', 'borderTopWidth', 'borderTopColor', 'backgroundColor', 'marginTop'), ['block', '1px', 'rgb(41, 41, 44)', 'rgb(25, 25, 28)', '6px'], 'QA: cada achado é uma caixa');
  await p.locator('.dv-qa .ag-tt').first().click(); await p.locator('.dv-qa .ag-det').waitFor();
  const [linha, detalhe] = await p.evaluate(() => ['.dv-qa .ag-row', '.dv-qa .ag-det'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, fim: r.bottom, w: r.width }; }));
  ok(detalhe.y >= linha.fim - 1 && Math.abs(detalhe.w - linha.w) <= 2, `QA: o detalhe abre embaixo do achado, na mesma largura → ${JSON.stringify([linha, detalhe])}`);
  igual(await estilo(p, '.dv-ambientes .ss-meta .nv-st', 'width', 'height', 'borderRadius', 'paddingLeft'), ['7px', '7px', '50%', '0px'], 'Ambientes: a bolinha do estado');
  igual(await estilo(p, '.dv-ambientes .nv-st.pulse', 'animationName'), ['none'], 'Ambientes: com "reduzir movimento", a bolinha fica parada');
  await p.emulateMedia({ reducedMotion: 'no-preference' }); igual(await estilo(p, '.dv-ambientes .nv-st.pulse', 'animationName'), ['nv-pulse'], 'Ambientes: quem está publicando pulsa'); await p.emulateMedia({ reducedMotion: 'reduce' });
  igual(await estilo(p, '.dv-agentes .ag-item', 'display', 'borderTopColor', 'paddingTop', 'cursor'), ['flex', 'rgb(66, 66, 69)', '8px', 'pointer'], 'Sessões: a conversa aberta na lista');
  igual(await estilo(p, '.dv-agentes em.ag-chip', 'borderTopWidth', 'paddingLeft', 'marginLeft', 'backgroundColor', 'color'), ['0px', '0px', '0px', 'rgba(0, 0, 0, 0)', 'rgb(198, 241, 53)'], 'Sessões: "mudou" é só o texto verde-limão');
  igual(await estilo(p, '.dv-agentes .ag-chat-hd .ag-tag:not(.viva)', 'backgroundColor', 'height'), ['rgba(255, 255, 255, 0.07)', '19px'], 'Sessões: a etiqueta do modelo combina com o card escuro');
  igual(t.erros, [], 'cards: erros'); await t.foto('2-cards');
  // a mesma folha de estilos continua carregada nas outras telas
  await p.evaluate(() => { history.pushState({}, '', '/ajustes'); dispatchEvent(new PopStateEvent('popstate')); }); await p.getByRole('button', { name: 'Usar minha conta de IA' }).click(); await p.locator('span.ag-chip').first().waitFor();
  igual(await estilo(p, 'span.ag-chip', 'width', 'height', 'borderTopWidth', 'marginLeft', 'display'), ['30px', '30px', '0px', '0px', 'grid'], 'Ajustes, contas: o quadrinho do ícone do agente'); await t.foto('3-contas'); await t.fecha();
}

/* 3. O gráfico ligado à base: selo inteiro e desenho na largura do card, com o quadro longe */
if (caso('graficos')) {
  const base = card('n1', 'notion', 0, 0, 520, 300, { title: 'Pedidos', nt: { id: 'n', title: 'Pedidos', url: '', at: 1, props: [{ id: 'a', name: 'Nome', type: 'title' }, { id: 'b', name: 'Status', type: 'status' }], rows: ['Novo', 'Novo', 'Pago', 'Enviado', 'Enviado', 'Entregue'].map((s, i) => ({ id: 'r' + i, url: '', cells: { Nome: 'Pedido ' + i, Status: s } })) } });
  const graf = (id, kind, x, extra = {}) => no(id, 'widget', x, 340, 380, 260, { kind, title: 'Pedidos por status', src: { p: 'quadro', conta: 'n1', metrica: 'contar', agrupar: 'Status' }, ...extra });
  for (const zoom of [1, 0.5]) {
    const t = await abrir([base, graf('g1', 'rosca', 0), no('g2', 'widget', 400, 340, 380, 260, { kind: 'barras', title: 'Vendas por mês', values: [4, 8, 6, 9, 7], labels: ['janeiro', 'fevereiro', 'março', 'abril', 'maio'] }), no('g3', 'widget', 800, 340, 380, 260, { kind: 'linha', title: 'Visitas', values: [4, 8, 6, 9, 7], labels: ['jan', 'fev', 'mar', 'abr', 'mai'] })], { vista: { x: 300, y: 90, zoom } }), { p } = t;
    await p.locator('.wg-live').first().waitFor(); await espera(700);
    const selo = await p.evaluate(() => { const e = document.querySelector('.react-flow__node[data-id="g1"] .wg-live'), r = e.getBoundingClientRect(), g = document.querySelector('.react-flow__node[data-id="g1"]').getBoundingClientRect(); return { pos: getComputedStyle(e).position, w: r.width, h: r.height, acima: g.top - r.top, dentro: r.right <= g.right && r.left >= g.left }; });
    ok(selo.pos === 'absolute' && selo.w < 130 * zoom && selo.dentro, `zoom ${zoom}: o selo tem o tamanho do texto → ${JSON.stringify(selo)}`); perto(selo.h, 19 * zoom, 3 * zoom, `zoom ${zoom}: altura do selo`); perto(selo.acima, 10 * zoom, 2, `zoom ${zoom}: o selo sobe acima da borda`);
    ok(await aparece(p, '.react-flow__node[data-id="g1"] .wg-live', 0.5, 0.2) && await aparece(p, '.react-flow__node[data-id="g1"] .wg-live', 0.5, 0.85), `zoom ${zoom}: o selo aparece inteiro, sem corte`);
    for (const g of ['g2', 'g3']) { const m = await p.evaluate((g) => { const c = document.querySelector(`.react-flow__node[data-id="${g}"] .gf`), s = c.querySelector('svg'); return { card: c.clientWidth, desenho: Number(s.getAttribute('width')) }; }, g); perto(m.desenho, m.card, 1, `zoom ${zoom}, ${g}: o desenho ocupa a largura do card`); }
    // o mouse na última barra mostra a última barra (a conta do lugar acompanha o zoom)
    const area = await p.locator('.react-flow__node[data-id="g3"] .gf-area').boundingBox(); await p.mouse.move(area.x + area.width - 6 * zoom, area.y + area.height / 2); await espera(250);
    ok(/mai/.test(await p.locator('.react-flow__node[data-id="g3"] .gf-dica').innerText().catch(() => '')), `zoom ${zoom}: a dica do gráfico é a do ponto embaixo do mouse`);
    igual(t.erros, [], `gráficos zoom ${zoom}: erros`); await t.foto(`4-graficos-${zoom}`); await t.fecha();
  }
}

/* 4. Grupo sem moldura, botão de recolher inteiro e etiqueta da etapa na cor do espaço */
if (caso('quadro')) {
  const estilos = ['topo', 'dividido', 'gradiente', 'sombra', ''], cards = estilos.flatMap((e, i) => [no('p' + i, 'card', i * 250, 300, 220, 120, { title: 'Pai ' + (e || 'simples'), text: 'Texto do card.', color: 'azul', ...(e ? { accent: e } : {}) }), no('f' + i, 'card', i * 250, 520, 220, 90, { title: 'Filho', color: 'azul' })]);
  const t = await abrir([no('gr', 'group', 0, 0, 280, 190, { title: 'Serviços', color: 'roxo', icon: 'server', rows: [{ t: 'Contas', sub: 'saldo' }, { t: 'Pix' }] }), no('et', 'step', 340, 20, 240, 110, { n: '01', title: 'Receber', status: 'ok', minutes: 5, owner: 'EU' }), ...cards],
    { ligas: estilos.map((_, i) => seta('p' + i, 'f' + i)), espaco: { cores: { step: '#7C3AED' } } }), { p } = t; await p.locator('.branch-tg').nth(4).waitFor(); await espera(500);
  igual((await estilo(p, '.react-flow__node-group', 'borderTopWidth', 'borderLeftWidth')), ['0px', '0px'], 'grupo: sem moldura quadrada atrás dos cantos redondos');
  for (const [i, e] of estilos.entries()) ok(await aparece(p, `.react-flow__node[data-id="p${i}"] .branch-tg`, 0.5, 0.2) && await aparece(p, `.react-flow__node[data-id="p${i}"] .branch-tg`, 0.5, 0.85), `recolher: o botão aparece inteiro no card ${e || 'simples'}`);
  // a faixa e o fundo dos estilos continuam dentro do canto redondo do card
  igual((await estilo(p, '.react-flow__node[data-id="p0"] .xcard-stripe', 'height', 'top')), ['5px', '0px'], 'estilo topo: a faixa continua no alto');
  const etiqueta = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1, 1); x.fillStyle = getComputedStyle(document.querySelector('.tag.step')).backgroundColor; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); });
  ok(etiqueta[2] > etiqueta[0] && etiqueta[2] > etiqueta[1], `etapa: o fundo da etiqueta segue o roxo do espaço → rgb(${etiqueta})`);
  igual(t.erros, [], 'quadro: erros'); await t.foto('5-quadro'); await t.fecha();
}

/* 4. Escolher um card só acende a borda dele */
if (caso('escolhido')) {
  registerHooks({ resolve(s, c, n) { try { return n(s, c); } catch (e) { if (s.startsWith('.') && !/\.\w+$/.test(s)) return n(s + '.ts', c); throw e; } } });
  const { contratar } = await import('../src/data/novelos.ts'), { exemplo } = await import('../src/data/crm.ts'), agora = Date.now(), longo = 'Crie uma nota com o resumo do pipe, separando o que está parado, o que venceu e o que falta para cada cliente assinar ainda nesta semana.';
  const novelos = [['nz', 'Zé'], ['np', 'Pingo']].map(([id, nome]) => ({ ...contratar('despachante', id, agora), nome })), passo = (i, texto, ferramenta) => ({ at: agora - 6e4 + i * 1000, tipo: 'ferramenta', texto, ferramenta });
  const trabalho = (id, novelo, x) => ({ id, novelo, espaco: 'e1', pedido: 'Resuma o pipe', status: 'revisao', inicio: agora - 6e4, fim: agora - 5e4, passos: [passo(1, 'Leu 6 elementos', 'ler_quadro'), passo(2, 'Criou 1 elemento', 'criar_elementos')], resposta: longo, usados: { passos: 2, tokens: 900 }, reg: {}, ...x });
  const props = [{ id: 'quem', nome: 'Responsável', tipo: 'pessoas' }, { id: 'prazo', nome: 'Prazo', tipo: 'data' }];
  const t = await abrir([
    no('f1', 'pipe', 0, 0, 300, 420, { pipe: 'Vendas', pipeId: 'pp', fase: 'Proposta', cor: 'azul', props }), { ...no('c1', 'pipecard', 14, 110, 270, 120, { title: 'Padaria Central', desde: agora - 864e5, check: [{ id: 'k', t: 'Ligar', done: false }], vals: { quem: ['EU'] } }), parentId: 'f1' },
    no('crm', 'crm', 340, 0, 380, 420, exemplo(agora)), no('nov', 'novelo', 760, 0, 420, 420, { novelo: 'nz' }), no('pino', 'pin', 0, 500, 36, 48, { label: 'Luz da sala', cat: 'luz', on: true }),
  ], { novelos, trabalhos: [trabalho('t1', 'nz'), trabalho('t2', 'np', { pai: 't1', pedido: longo })] }), { p } = t;
  await p.locator('.nv-el').waitFor(); await p.locator('.pin-el').waitFor(); await espera(700);
  /** Onde está cada peça de dentro do card, medido a partir do canto dele. */
  const mede = (id, marca) => p.evaluate(([id, marca]) => {
    const raiz = document.querySelector(`.react-flow__node[data-id="${id}"] :is(.pipe-el, .ppc, .crm-el, .nv-el, .pin-el)`), o = raiz.getBoundingClientRect();
    if (marca) [...raiz.querySelectorAll('*')].filter((e) => !e.parentElement.closest('svg') && !e.closest('.react-flow__resize-control, .react-flow__handle, .react-flow__node:not([data-id="' + id + '"])')).forEach((e, i) => e.setAttribute('data-m', i));
    return [{ k: 'altura', x: 0, y: 0, w: o.width, h: o.height }, ...[...raiz.querySelectorAll('[data-m]')].map((e) => { const r = e.getBoundingClientRect(); return { k: `${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''}`, x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height }; })];
  }, [id, marca]);
  for (const [id, nome, onde] of [['f1', 'fase do pipe', '.pipe-linha1'], ['c1', 'card do pipe', '.ppc'], ['crm', 'CRM', '.crm-el-top b'], ['nov', 'novelo', '.nv-el-nome b'], ['pino', 'pino', '.pin-tail']]) {
    const antes = await mede(id, true); await p.locator(`.react-flow__node[data-id="${id}"] ${onde}`).first().click(); await p.locator(`.react-flow__node[data-id="${id}"].selected`).waitFor(); await espera(450);
    const depois = await mede(id), muda = antes.map((a, i) => ({ a, d: depois[i] ?? {}, v: Math.max(...['x', 'y', 'w', 'h'].map((k) => Math.abs((depois[i]?.[k] ?? 0) - a[k]))) })).filter((x) => x.v > 0.75);
    ok(antes.length > 2 && !muda.length, `${nome}: escolher mexeu em ${muda.length} de ${antes.length} peças, por exemplo ${muda.slice(0, 2).map(({ a, d }) => `${a.k} ${['x', 'y', 'w', 'h'].map((k) => `${k} ${Math.round(a[k])}→${Math.round(d[k])}`).join(' ')}`).join(' | ')}`);
  }
  await t.foto('6-escolhido');
  // a aba Equipe do novelo, com o card escolhido e um repasse de texto comprido
  await p.locator('.nv-el-nome b').click(); await p.locator('.nv-el').getByRole('tab', { name: 'Equipe', exact: true }).click(); await p.locator('.ag-tree-card').first().waitFor(); await espera(600);
  const larg = await p.evaluate(() => ['.nv-el', '.nv-el-corpo'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().width))); perto(larg[1], larg[0], 3, 'novelo: a aba Equipe tem a largura do card');
  ok(await aparece(p, '.ag-tree-card', 0.1), 'novelo: a árvore de quem passou trabalho aparece'); ok(await aparece(p, '.ag-relay-carga', 0.2), 'novelo: o que foi junto no repasse aparece'); await t.foto('7-equipe');
  // no calendário, o dia escolhido fica no meio do quadradinho, como os outros
  await p.locator('.ppc').first().dblclick(); await p.locator('.ppm-prop', { hasText: 'Prazo' }).locator('button.tcal').click(); const cal = p.getByRole('dialog', { name: 'Calendário: Prazo' }); await cal.waitFor(); await cal.locator('.tcal-dia:not(.outro)', { hasText: /^15$/ }).click(); await espera(300);
  if (!(await cal.count())) await p.locator('.ppm-prop', { hasText: 'Prazo' }).locator('button.tcal').click(); await cal.locator('.tcal-dia.sel').waitFor();
  const fora = await cal.locator('.tcal-dia').evaluateAll((l) => l.map((b) => { const r = document.createRange(); r.selectNodeContents(b); const t = r.getBoundingClientRect(), c = b.getBoundingClientRect(); return { d: b.textContent, v: Math.abs((t.left + t.right) / 2 - (c.left + c.right) / 2), sel: b.classList.contains('sel') }; }).filter((x) => x.v > 1));
  igual(fora, [], 'calendário: o número fica no meio do dia'); await t.foto('8-calendario'); igual(t.erros, [], 'escolhido: erros'); await t.fecha();
}
await nav.close();
console.log(erros.length ? `cards-certos: ${n} certas, ${erros.length} FALHA(S)\n- ${erros.join('\n- ')}` : `cards-certos: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
