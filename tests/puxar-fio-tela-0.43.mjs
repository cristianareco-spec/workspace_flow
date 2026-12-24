// Puxar o fio (0.43) na tela: explorar, ir de um elemento a outro, contar, escrever, guardar e a IA escrevendo a história.
// Uso: npx vite --port 5174 e depois node tests/puxar-fio-tela-0.43.mjs [pasta de fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.env.VITE_URL ?? 'http://localhost:5174', fotos = process.argv[2];
let falhas = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { falhas++; console.log('  ✗', m); } };
const b = await chromium.launch(), erros = [];
const no = (id, text, x, y, extra = {}) => ({ id, type: 'shape', position: { x, y }, width: 160, height: 80, data: { shape: 'round', text, ...extra } });
const liga = (source, target, data = {}) => ({ id: `${source}-${target}`, source, target, sourceHandle: 'b', targetHandle: 't', type: 'flow', data });
const NOS = [no('gente', 'Pessoa', 300, 0), no('site', 'Site', 100, 160, { detail: 'React' }), no('app', 'App', 500, 160), no('api', 'API', 300, 320), no('banco', 'Banco', 300, 480), no('solto', 'Ideia solta', 760, 480)];
const SETAS = [liga('gente', 'site'), liga('gente', 'app'), liga('site', 'api', { label: 'HTTPS' }), liga('app', 'api'), liga('api', 'banco')];

/** Abre o quadro de teste. `papel`: quem está usando. */
async function abre({ largura = 1440, altura = 860, calmo = true, nos = NOS, setas = SETAS, historias, papel } = {}) {
  const c = await b.newContext({ viewport: { width: largura, height: altura }, reducedMotion: calmo ? 'reduce' : 'no-preference' }), p = await c.newPage();
  c.setDefaultTimeout(15000); p.on('pageerror', (e) => erros.push(e.message));
  await p.goto(url); await p.waitForSelector('.abertura', { state: 'detached', timeout: 9000 }).catch(() => {});
  const id = await p.evaluate(async ({ nos, setas, historias, papel }) => {
    const { useTrama } = await import('/src/data/store.ts'), s = useTrama.getState(), id = 'fio-teste';
    useTrama.setState({ spaces: [...s.spaces, { id, name: 'Fio', kind: 'Implantação', owner: s.me, color: 'azul' }], boards: { ...s.boards, [id]: { nodes: nos, edges: setas, viewport: { x: 380, y: 120, zoom: 0.9 }, ...(historias ? { historias } : {}) } } });
    if (papel) useTrama.setState((x) => ({ owner: 'outra-pessoa', people: { ...x.people, [x.me]: { ...x.people[x.me], role: papel } } }));
    history.pushState({}, '', `/espacos/${id}`); dispatchEvent(new PopStateEvent('popstate')); return id;
  }, { nos, setas, historias, papel });
  await p.waitForSelector('.react-flow__node[data-id="gente"]'); await p.waitForTimeout(500);
  const e = { p, c, id, no: (x) => p.locator(`.react-flow__node[data-id="${x}"]`), estado: () => p.evaluate(async () => { const { useFio } = await import('/src/screens/canvas/fio/estado.ts'), s = useFio.getState(); return { modo: s.modo, acesos: Object.keys(s.acesos).sort(), casa: s.plano?.casa }; }), board: () => p.evaluate(async (id) => { const { useTrama } = await import('/src/data/store.ts'); return useTrama.getState().boards[id]; }, id),
    luz: () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.react-flow__node')].map((e) => [e.dataset.id, +getComputedStyle(e).opacity]))), foto: (nome) => (fotos ? p.screenshot({ path: `${fotos}/${nome}.png` }) : null) };
  e.puxa = async (x) => { await e.no(x).click({ position: { x: 10, y: 10 } }); await p.keyboard.press('Shift+F'); await p.waitForSelector('.pf-ficha'); await p.waitForTimeout(250); };
  return e;
}

async function explorar() {
  const e = await abre(), { p } = e;
  await e.no('site').click({ position: { x: 10, y: 10 } });
  ok(await p.getByRole('button', { name: 'Puxar o fio' }).count() === 1, 'a barra do elemento ligado oferece Puxar o fio');
  await p.getByRole('button', { name: 'Puxar o fio' }).click(); await p.waitForSelector('.pf-ficha'); await p.waitForTimeout(250);
  let s = await e.estado(); ok(s.acesos.join() === 'api-banco,gente-site,site-api' && s.casa === 'site', `acende só o fio do site: ${s.acesos}`);
  const l = await e.luz(); ok(l.site === 1 && l.banco === 1 && l.app < 0.3 && l.solto < 0.3, `o resto fica fraco: ${JSON.stringify(l)}`);
  ok(await p.locator('.pf-la[data-fio="site-api"] .m').evaluate((x) => x.style.strokeDasharray) === 'none', 'sem movimento, o fio já nasce inteiro');
  ok(await p.locator('.sel-bar').count() === 0 && !(await p.locator('.cv-tools').isVisible()), 'as barras de editar esperam');
  ok(await e.board().then((x) => x.nodes.every((y) => !y.selected)), 'nada fica selecionado');
  await p.getByRole('button', { name: /^Aonde leva/ }).click(); await p.waitForTimeout(200); s = await e.estado(); ok(s.acesos.join() === 'api-banco,site-api', 'aonde leva');
  await p.getByRole('button', { name: /^De onde vem/ }).click(); await p.waitForTimeout(200); s = await e.estado(); ok(s.acesos.join() === 'gente-site', 'de onde vem');
  await e.foto('explorar');
  await e.no('banco').click(); await p.waitForTimeout(300); s = await e.estado();
  ok(s.modo.ate === 'banco' && s.casa === 'banco' && s.acesos.join() === 'api-banco,site-api', 'clicar em outro mostra o caminho');
  ok((await p.locator('.pf-diz').innerText()) === 'São 2 passos, passando por API.', 'e diz em palavras'); ok(await p.locator('.pf-fila li').count() === 3 && /HTTPS/.test(await p.locator('.pf-fila').innerText()), 'a fila traz os nomes e o rótulo da ligação');
  await e.foto('caminho');
  await e.no('solto').click(); await p.waitForTimeout(250); ok(/^Nada liga Site a Ideia solta/.test(await p.locator('.pf-diz').innerText()), 'sem caminho, avisa'); ok(await p.getByRole('button', { name: 'Virar história' }).isDisabled(), 'e não deixa contar');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); s = await e.estado(); ok(s.modo && !s.modo.ate, 'Esc volta para o elemento');
  await p.keyboard.press('n'); await p.keyboard.press('Delete'); await p.keyboard.press('Control+a'); await p.keyboard.press('Control+d'); await p.waitForTimeout(150); ok(await p.locator('.react-flow__node').count() === NOS.length && !(await p.locator('.react-flow__node.selected').count()) && (await e.estado()).modo, 'atalho de editar não vale com o fio na mão');
  const antes = await e.no('api').boundingBox(); await p.mouse.move(antes.x + 60, antes.y + 40); await p.mouse.down(); await p.mouse.move(antes.x - 60, antes.y + 10, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(600);
  const pos = (await e.board()).nodes.find((x) => x.id === 'api').position; ok(pos.x === 300 && pos.y === 320 && (await e.no('api').boundingBox()).x < antes.x - 50, 'arrastar anda pelo quadro, não move o elemento'); ok(!(await e.estado()).modo?.ate, 'e não conta como clique');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); s = await e.estado(); ok(!s.modo && !(await p.locator('.pf-la, .pf-novelo, .pf-ficha').count()), 'Esc de novo solta o fio');
  await p.mouse.move(1000, 700); await p.waitForTimeout(400); const d = await e.luz(); ok(Object.values(d).every((x) => x === 1), 'e tudo volta ao normal');
  await e.no('solto').click({ position: { x: 10, y: 10 } }); ok(await p.getByRole('button', { name: 'Puxar o fio' }).count() === 0, 'elemento sem ligação não oferece');
  await p.keyboard.press('Escape'); await e.no('api').click({ button: 'right' }); await p.getByText('Puxar o fio daqui').click(); await p.waitForTimeout(250); ok((await e.estado()).modo?.de === 'api', 'também pelo botão direito');
  await e.c.close();
}

async function movimento() {
  const e = await abre({ calmo: false }), { p } = e;
  await e.no('gente').click({ position: { x: 10, y: 10 } }); await p.keyboard.press('Shift+F'); await p.waitForTimeout(1500);
  ok(await p.locator('.pf-novelo .nv-av').isVisible(), 'o novelo senta no elemento');
  // O relógio da página para em 60% do caminho, para olhar no meio dele sem depender da pressa da máquina.
  await p.evaluate(async () => { const { useFio } = await import('/src/screens/canvas/fio/estado.ts'), n = performance.now.bind(performance); performance.now = () => window.__parado ?? n(); useFio.subscribe(({ plano: x }) => { if (x?.trilho.length && window.__parado === undefined) window.__parado = x.t0 + x.pulo + x.dura * 0.6; }); });
  await e.no('banco').click(); await p.waitForFunction(() => window.__parado !== undefined); await p.waitForTimeout(500);
  const meio = await p.evaluate(() => { const f = (id) => { const g = document.querySelector(`.pf-la[data-fio="${id}"]`); return g.style.display === 'none' ? 0 : g.children[1].style.strokeDasharray === 'none' ? 1 : parseFloat(g.children[1].style.strokeDasharray); }, m = new DOMMatrix(document.querySelector('.pf-novelo').style.transform); return { f: ['gente-site', 'site-api', 'api-banco'].map(f), x: m.e, y: m.f, k: m.a, giro: parseFloat(document.querySelector('.pf-novelo').style.getPropertyValue('--giro')) }; });
  const [a, m, z] = meio.f; ok(a >= m && m >= z && a > 0 && z < 1, `o fio corre em ordem: ${JSON.stringify(meio)}`); ok(meio.y > 60 && meio.y < 480 && meio.giro !== 0, 'e a bola rola junto, girando'); ok(meio.k < 1 && meio.k > 0.7, 'menor conforme o fio corre');
  await e.foto('rolando'); await p.evaluate(() => { window.__parado = null; });
  await p.waitForFunction(() => !document.querySelector('.pf-novelo[data-rola]'), null, { timeout: 40000 });
  ok(await p.evaluate(() => [...document.querySelectorAll('.pf-la[data-fio] .m')].every((x) => x.style.strokeDasharray === 'none')), 'no fim, o fio está inteiro');
  await e.c.close();
}

async function historia() {
  const e = await abre(), { p } = e;
  await p.getByRole('button', { name: 'Apresentar' }).click(); await p.waitForSelector('.pf-conta'); await p.waitForTimeout(300);
  ok(await p.locator('.canvas-root.presenting.contando').count() === 1 && !(await p.locator('.cv-header').isVisible()), 'sem fases, Apresentar conta o quadro'); ok((await p.locator('.pf-conta h2').innerText()) === 'Pessoa', 'começa em quem não recebe nada');
  ok(!(await e.board()).historias, 'a sugestão não é guardada sozinha');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200); await p.keyboard.press(' '); await p.waitForTimeout(200); ok((await p.locator('.pf-manda').innerText()).startsWith('3 de 5'), 'seta e espaço andam');
  const caixa = await e.no((await e.estado()).casa).boundingBox(), legenda = await p.locator('.pf-conta').boundingBox(); ok(caixa.y > 0 && caixa.y + caixa.height <= legenda.y, 'o elemento fica acima da legenda');
  await e.foto('contar');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150); ok((await p.locator('.pf-manda').innerText()).startsWith('2 de 5'), 'e voltam');
  await p.getByRole('button', { name: 'Editar', exact: true }).click(); await p.waitForSelector('.pf-escreve'); await p.waitForTimeout(250);
  let h = (await e.board()).historias; ok(h?.length === 1 && h[0].passos.length === 5, 'editar guarda a história'); ok(await p.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 }).then(() => true, () => false), 'e sai da tela cheia');
  await p.getByLabel('Título do passo').fill('A porta da frente'); await p.getByLabel('O que dizer neste passo').fill('É aqui que todo mundo chega.'); await p.getByLabel('Nome da história').fill('Como funciona'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  h = (await e.board()).historias[0]; ok(h.nome === 'Como funciona' && h.passos[1].titulo === 'A porta da frente' && h.passos[1].texto === 'É aqui que todo mundo chega.', `guarda o que a pessoa escreve: ${JSON.stringify(h.passos[1])}`);
  await e.no('banco').click(); await p.waitForTimeout(250); h = (await e.board()).historias[0]; ok(h.passos.length === 6 && h.passos[2].alvo === 'banco', 'clicar num elemento põe ele depois do passo aberto');
  await p.getByLabel('Subir o passo').click(); await p.waitForTimeout(150); h = (await e.board()).historias[0]; ok(h.passos[1].alvo === 'banco', 'subir'); await p.getByLabel('Tirar o passo').click(); await p.waitForTimeout(150); h = (await e.board()).historias[0]; ok(h.passos.length === 5 && h.passos[1].titulo === 'A porta da frente', 'tirar');
  await e.foto('escrever');
  // Mexer no quadro não apaga a história, e ela sobrevive a recarregar.
  await p.keyboard.press('Escape'); await p.waitForTimeout(150); ok(!(await e.estado()).modo, 'Esc fecha a escrita');
  await e.no('solto').click({ position: { x: 10, y: 10 } }); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(900); { const q = await e.board(), x = q.nodes.find((k) => k.id === 'solto').position.x; ok(q.historias?.length === 1 && x > 760, `mexer no quadro mantém a história: ${q.historias?.length} ${x}`); }
  await p.waitForTimeout(1200); await p.reload(); await p.waitForSelector('.react-flow__node[data-id="gente"]'); await p.waitForSelector('.abertura', { state: 'detached', timeout: 9000 }).catch(() => {}); ok((await e.board()).historias?.[0]?.nome === 'Como funciona', 'e ela continua depois de recarregar');
  await p.getByRole('button', { name: 'Apresentar' }).click(); await p.waitForSelector('.pf-conta'); ok(/Como funciona/.test(await p.locator('.pf-manda').innerText()), 'Apresentar conta a história guardada'); await p.getByRole('button', { name: /^Sair/ }).click(); await p.waitForTimeout(200); ok(!(await p.locator('.pf-conta').count()) && await p.locator('.cv-header').isVisible(), 'Sair volta para o quadro');
  await p.keyboard.press('Escape'); await p.keyboard.press('Shift+F'); await p.waitForSelector('.pf-escreve'); await p.getByLabel('Apagar a história').click(); ok((await e.board()).historias.length === 1, 'apagar pede certeza'); await p.getByLabel('Apagar a história').click(); await p.waitForTimeout(200); ok((await e.board()).historias.length === 0 && !(await e.estado()).modo, 'e apaga');
  await e.c.close();
}

async function resto() {
  // Quem só lê também puxa o fio e assiste, mas não escreve.
  const l = await abre({ papel: 'leitor' }); await l.puxa('api'); ok(await l.p.getByRole('button', { name: 'Contar passo a passo' }).count() === 1, 'leitor conta passo a passo'); await l.p.getByRole('button', { name: 'Contar passo a passo' }).click(); await l.p.waitForSelector('.pf-conta'); ok(!(await l.p.getByRole('button', { name: 'Editar', exact: true }).count()) && !(await l.board()).historias, 'sem editar nem guardar'); await l.c.close();
  // Com fases, Apresentar continua como sempre; com história guardada, conta ela. Passo de elemento apagado não aparece.
  const fase = { id: 'f1', type: 'phase', position: { x: -40, y: -60 }, data: { title: 'Um', w: 800, h: 700 } }, f = await abre({ nos: [fase, ...NOS] });
  await f.p.getByRole('button', { name: 'Apresentar' }).click(); await f.p.waitForSelector('.present-bar'); ok(!(await f.p.locator('.pf-conta').count()), 'com fases, fase a fase'); await f.p.keyboard.press('Escape'); await f.c.close();
  const HIST = [{ id: 'h1', nome: 'Curta', passos: [{ id: 'p1', alvo: 'gente', titulo: '', texto: 'Um' }, { id: 'p2', alvo: 'sumiu', titulo: 'Já era', texto: '' }, { id: 'p3', alvo: 'banco', titulo: '', texto: 'Três' }] }];
  const g = await abre({ nos: [fase, ...NOS], historias: HIST }), { p } = g;
  await p.getByRole('button', { name: 'Apresentar' }).click(); await p.waitForSelector('.pf-conta'); ok((await p.locator('.pf-manda').innerText()).startsWith('1 de 2'), 'passo de elemento apagado fica de fora'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); ok((await g.estado()).acesos.length === 3, 'e o fio acha o caminho entre os que sobraram'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // A IA escreve, reescreve e lê.
  const ia = await p.evaluate(async (id) => {
    const { runTool } = await import('/src/ai/tools.ts'), r = {}, passos = [{ elemento_id: 'gente', texto: 'A pessoa chega.' }, { elemento_id: 'f1', texto: 'fase não vale' }, { elemento_id: 'api', titulo: 'O cérebro', texto: 'Aqui se decide.' }];
    r.nova = await runTool('contar_historia', { espaco_id: id, nome: 'Da IA', passos }); r.de = (await runTool('contar_historia', { espaco_id: id, historia_id: 'h1', nome: 'Curta de novo', passos: [{ elemento_id: 'gente', texto: 'Outro' }] })).output;
    r.erro = await runTool('contar_historia', { espaco_id: id, nome: 'x', passos: [{ elemento_id: 'nada', texto: '' }] }).catch((e) => e.message); r.erro2 = await runTool('contar_historia', { espaco_id: id, historia_id: 'zz', nome: 'x', passos }).catch((e) => e.message);
    r.le = (await runTool('ler_quadro', { espaco_id: id })).output.historias; r.pouco = (await runTool('ler_quadro', { espaco_id: id, ids: ['api'] })).output.historias;
    const { useTrama } = await import('/src/data/store.ts'); const st = useTrama.getState(); await runTool('criar_elementos', { espaco_id: id, elementos: [{ tipo: 'nota', texto: 'oi' }] }); r.depois = useTrama.getState().boards[id].historias.length;
    // O arquivo do espaço leva e traz as histórias.
    const { montarPacote } = await import('/src/components/TrocaEspaco.tsx'), { validarPacote } = await import('/src/data/manualHtml.ts'), { pacote } = await montarPacote(st.spaces.find((s) => s.id === id)), v = validarPacote(JSON.parse(JSON.stringify(pacote)));
    const novo = st.importSpace(v.space, v.board, v.sub); r.trouxe = useTrama.getState().boards[novo]?.historias?.length;
    return r;
  }, g.id);
  ok(ia.nova.output.passos === 2 && ia.nova.output.deixados_de_fora === 1 && /Da IA/.test(ia.nova.summary), `a IA escreve: ${JSON.stringify(ia.nova.output)}`); ok(ia.de.historia_id === 'h1' && ia.le.length === 2 && ia.le[0].nome === 'Curta de novo' && ia.le[1].passos[1].titulo === 'O cérebro', 'reescreve a mesma e lê de volta');
  ok(/Leia o quadro/.test(ia.erro) && /Não achei essa história/.test(ia.erro2), 'id errado: explica'); ok(ia.pouco[0].passos === 1, 'lendo só um pedaço, vai só o nome'); ok(ia.depois === 2, 'criar elemento depois não apaga as histórias'); ok(ia.trouxe === 2, `o arquivo do espaço leva as histórias: ${JSON.stringify(ia.trouxe)}`);
  await g.c.close();
  // Janela pequena: a ficha e a legenda cabem.
  const m = await abre({ largura: 1024, altura: 640 }); await m.puxa('api'); const cx = await m.p.locator('.pf-ficha').boundingBox(); ok(cx.x + cx.width <= 1024 && cx.y + cx.height <= 640, 'a ficha cabe na janela pequena'); const alvo = await m.no('api').boundingBox(); ok(alvo.x + alvo.width < cx.x, 'e não tampa o elemento');
  await m.foto('pequena'); await m.c.close();
}

/** O que a revisão independente achou: cada caso aqui já falhou uma vez. */
async function revisao() {
  const fases = [0, 1].map((k) => ({ id: `f${k}`, type: 'phase', position: { x: -40 + k * 900, y: -60 }, data: { title: `Fase ${k + 1}`, w: 800, h: 700 } }));
  // Exportar com o fio na mão: a imagem sai limpa e o fio volta.
  { const e = await abre(), { p } = e; await e.puxa('site'); await p.waitForTimeout(400);
    const r = await p.evaluate(async (id) => { const { montarQuadroHtml } = await import('/src/screens/canvas/quadroExport.ts'), { useTrama } = await import('/src/data/store.ts'), q = useTrama.getState().boards[id], html = await montarQuadroHtml(q.nodes, q.edges, 'Fio', {}), d = new DOMParser().parseFromString(html, 'text/html').querySelector('#tq-quadro > svg'); return { sujo: d.querySelectorAll('.pf-la, .pf-laco, .pf-novelo').length, luz: [...d.querySelectorAll('.react-flow__node')].map((n) => +(n.style.opacity || 1)) }; }, e.id);
    ok(!r.sujo && r.luz.length === 6 && r.luz.every((x) => x === 1), `exportar com o fio puxado sai limpo: ${JSON.stringify(r)}`); await p.waitForTimeout(200); ok((await e.estado()).modo?.de === 'site', 'e o fio volta para a mão'); await e.c.close(); }
  // Com fases: um modo de cada vez, e dá para trocar entre fases e história.
  { const e = await abre({ nos: [...fases, ...NOS] }), { p } = e; await e.puxa('site'); await p.getByRole('button', { name: 'Apresentar' }).click(); await p.waitForSelector('.present-bar'); await p.waitForTimeout(200); ok(!(await e.estado()).modo, 'apresentar as fases solta o fio'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200); ok(/FASE 2/.test(await p.locator('.present-bar').innerText()), 'e a seta anda nas fases'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForSelector('.present-bar', { state: 'detached' });
    await e.puxa('site'); await p.getByRole('button', { name: 'Virar história' }).click(); await p.waitForSelector('.pf-escreve'); ok(!(await e.board()).historias, 'virar história é sugestão até guardar'); ok(JSON.stringify(await p.evaluate(async () => (await import('/src/screens/canvas/fio/estado.ts')).useFio.getState().modo.rascunho.passos.map((x) => x.alvo))) === '["gente","site","api","banco"]', 'na ordem do fio, do começo ao fim');
    await p.getByRole('button', { name: 'Guardar', exact: true }).click(); await p.waitForTimeout(150); ok((await e.board()).historias?.length === 1 && !(await p.getByRole('button', { name: 'Guardar', exact: true }).count()), 'Guardar guarda uma vez'); await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Apresentar' }).click(); await p.waitForSelector('.pf-conta'); await p.getByRole('button', { name: 'Ver por fases' }).click(); await p.waitForSelector('.present-bar'); ok(!(await p.locator('.pf-conta').count()), 'da história para as fases'); await p.getByRole('button', { name: 'Contar a história' }).click(); await p.waitForSelector('.pf-conta'); ok(!(await p.locator('.present-bar').count()), 'e das fases para a história'); await e.c.close(); }
  // Passo escondido não é passo apagado; apagar o elemento do passo aberto não volta ao começo.
  { const passos = ['gente', 'site', 'api', 'banco'].map((alvo) => ({ id: 'p' + alvo, alvo, titulo: '', texto: '' })), e = await abre({ nos: NOS.map((x) => (x.id === 'site' ? { ...x, hidden: true } : x)), historias: [{ id: 'h', nome: 'Velho', passos }] }), { p } = e; await p.keyboard.press('Shift+F'); await p.waitForSelector('.pf-escreve'); const li = p.locator('.pf-passos li').nth(1); ok(/Escondido/.test(await li.innerText()) && !(await li.locator('.pf-tira').count()), 'escondido não oferece tirar');
    // A IA muda o nome e o campo acompanha.
    await p.evaluate(async (id) => { const { useTrama } = await import('/src/data/store.ts'), s = useTrama.getState(); s.guardarHistorias(id, s.boards[id].historias.map((h) => ({ ...h, nome: 'Nome da IA' }))); }, e.id); await p.waitForTimeout(150); ok((await p.getByLabel('Nome da história').inputValue()) === 'Nome da IA', 'o nome novo aparece'); await p.getByLabel('Nome da história').focus(); await p.getByLabel('Nome da história').blur(); ok((await e.board()).historias[0].nome === 'Nome da IA', 'e não é desfeito');
    await e.no('solto').dblclick(); await p.waitForTimeout(250); ok((await e.board()).historias[0].passos.filter((x) => x.alvo === 'solto').length === 1, 'dois cliques põem um passo só'); await e.c.close(); }
  { const passos = ['gente', 'site', 'api', 'banco'].map((alvo) => ({ id: 'p' + alvo, alvo, titulo: '', texto: '' })), e = await abre({ historias: [{ id: 'h', nome: 'H', passos }] }), { p } = e; await p.getByRole('button', { name: 'Apresentar' }).click(); await p.waitForSelector('.pf-conta'); ok(await p.evaluate(() => !!document.activeElement.closest('.pf-conta')), 'o foco entra na história');
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); await p.evaluate(async (id) => { const { runTool } = await import('/src/ai/tools.ts'); await runTool('excluir_elementos', { espaco_id: id, ids: ['api'] }); }, e.id); await p.waitForTimeout(300); ok((await p.locator('.pf-manda').innerText()).startsWith('3 de 3'), `apagou o elemento do passo: segue dali, ${(await p.locator('.pf-manda').innerText()).slice(0, 6)}`);
    await p.keyboard.press('ArrowLeft'); await p.getByRole('button', { name: 'Contar sozinho' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150); ok(await p.evaluate(() => document.activeElement.classList.contains('pf-toca')), 'tocar não perde o foco'); await e.c.close(); }
  // Pelo teclado também se vai de um elemento a outro; quadro grande não vira história sem fim.
  { const e = await abre(), { p } = e; await e.puxa('gente'); await e.no('banco').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150); ok((await e.estado()).modo.ate === 'banco', 'Enter no elemento mostra o caminho'); await e.c.close(); }
  { const nos = [NOS[0], ...Array.from({ length: 60 }, (_, k) => no(`n${k}`, `N${k}`, (k % 10) * 200, 200 + Math.floor(k / 10) * 120))], e = await abre({ nos, setas: nos.slice(1).map((x) => liga('gente', x.id)) }), { p } = e; await e.puxa('gente'); ok(await p.evaluate(async () => (await import('/src/screens/canvas/fio/estado.ts')).useFio.getState().plano.dura) === 0, 'muito fio de uma vez aparece pronto'); await p.getByRole('button', { name: 'Virar história' }).click(); await p.waitForSelector('.pf-escreve'); ok((await p.locator('.pf-passos li').count()) === 12, 'a sugestão fica nos 12 mais ligados'); await e.c.close(); }
}

/** O quadro exportado conta a história sozinho, sem internet, com e sem senha. */
async function pagina() {
  const HIST = [{ id: 'h1', nome: 'Para o cliente', passos: [{ id: 'p1', alvo: 'gente', titulo: 'Quem chega', texto: 'Um <b>cliente</b>.' }, { id: 'p2', alvo: 'api', titulo: '', texto: '' }, { id: 'p3', alvo: 'site', titulo: '', texto: 'Volta.' }] }, { id: 'h2', nome: 'Outra', passos: [{ id: 'q1', alvo: 'banco', titulo: 'Pelo fim', texto: '' }, { id: 'q2', alvo: 'api', titulo: '', texto: '' }, { id: 'q3', alvo: 'app', titulo: '', texto: '' }] }], e = await abre({ historias: HIST });
  const feitas = await e.p.evaluate(async (id) => { const { montarQuadroHtml } = await import('/src/screens/canvas/quadroExport.ts'), { useTrama } = await import('/src/data/store.ts'), q = useTrama.getState().boards[id]; return [await montarQuadroHtml(q.nodes, q.edges, 'Fio', { historias: q.historias }), await montarQuadroHtml(q.nodes, q.edges, 'Fio', { historias: q.historias, senha: 'abc12345' })]; }, e.id);
  await e.c.close();
  const c = await b.newContext({ viewport: { width: 1280, height: 760 }, reducedMotion: 'reduce' }); c.setDefaultTimeout(9000); await c.setOffline(true); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-fio-'));
  for (const [k, html] of feitas.entries()) {
    const p = await c.newPage(), q = k ? 'com senha: ' : ''; p.on('pageerror', (x) => erros.push(`página ${x.message}`)); p.on('console', (m) => m.type() === 'error' && erros.push(`página ${m.text()}`));
    const arq = path.join(tmp, `${k}.html`); fs.writeFileSync(arq, html); await p.goto(`file://${arq}`); if (k) { ok(!html.includes('Para o cliente'), `${q}a história não vai legível`); await p.fill('input[name=senha]', 'abc12345'); await p.click('#tq-tranca-form button'); await p.waitForSelector('#tq-tranca', { state: 'detached' }); }
    await p.click('#tq-apresentar'); ok((await p.locator('#tq-h-t').innerText()) === 'Quem chega' && (await p.locator('#tq-h-x').innerText()) === 'Um <b>cliente</b>.', `${q}começa no primeiro passo, com o texto como texto`);
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(200);
    const v = await p.evaluate(() => ({ fios: document.querySelectorAll('#tq-la-g g:not(.passado) > .m').length, inteiros: [...document.querySelectorAll('#tq-la-g .m')].filter((x) => x.style.strokeDasharray === 'none').length, site: +getComputedStyle(document.querySelector('.react-flow__node[data-id="site"]')).opacity, solto: +getComputedStyle(document.querySelector('.react-flow__node[data-id="solto"]')).opacity, bola: !!document.querySelector('#tq-bola'), k: document.getElementById('tq-h-k').textContent }));
    const vao = await p.evaluate(() => { const l = document.querySelector('.edge-label[data-lig="site-api"]').getBoundingClientRect(), r = document.querySelector('#tq-vao rect:nth-child(2)'), m = document.querySelector('#tq-la-g > g').getScreenCTM(); if (!r) return null; const x = +r.getAttribute('x') * m.a + m.e, y = +r.getAttribute('y') * m.d + m.f; return [Math.abs(x - l.left), Math.abs(y - l.top)].map(Math.round); }); ok(vao && vao.every((x) => x <= 1), `${q}a lã abre um vão para a etiqueta: ${vao}`);
    ok(v.fios === 3 && v.inteiros === 3 && v.bola, `${q}o fio passa pelas duas ligações e laça o elemento: ${JSON.stringify(v)}`); ok(v.site === 1 && v.solto < 0.3 && v.k === '2 de 3 · Para o cliente', `${q}apaga quem está fora do caminho`);
    const [no, leg] = await p.evaluate(() => ['.react-flow__node[data-id="api"]', '#tq-conta'].map((x) => { const r = document.querySelector(x).getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right }; })); ok(no.t > 0 && no.b <= leg.t && no.l > 0 && no.r < 1280, `${q}o elemento fica acima da legenda`);
    if (!k && fotos) await p.screenshot({ path: `${fotos}/pagina.png` });
    await p.keyboard.press('Escape'); await p.waitForFunction(() => getComputedStyle(document.querySelector('.react-flow__node[data-id="solto"]')).opacity === '1').catch(() => {}); ok(!(await p.locator('#tq-conta').isVisible()) && await p.locator('#tq-topo').isVisible() && await p.evaluate(() => +getComputedStyle(document.querySelector('.react-flow__node[data-id="solto"]')).opacity) === 1, `${q}Esc volta ao quadro inteiro`);
    await p.locator('.tq-hist').nth(1).click(); ok((await p.locator('#tq-h-linha button').first().getAttribute('aria-label')) === 'Passo 1: Pelo fim', `${q}a segunda história tem os nomes dela`); await p.close();
  }
  await c.close(); fs.rmSync(tmp, { recursive: true });
}

// Três por vez: sem placa de vídeo, a pelúcia de muitas páginas juntas trava todas.
const fila = [revisao, resto, pagina, historia, explorar, movimento], tira = async () => { for (let f; (f = fila.shift());) await f().catch((e) => { falhas++; console.log('  ✗', f.name, e.message.split('\n').slice(0, 4).join(' ')); }); };
await Promise.all([tira(), tira(), tira()]);
ok(!erros.length, `erros na página: ${[...new Set(erros)].slice(0, 4).join(' | ')}`);
await b.close();
console.log(falhas ? `${falhas} de ${n} falharam` : `ok: ${n} conferências`);
process.exit(falhas ? 1 : 0);
