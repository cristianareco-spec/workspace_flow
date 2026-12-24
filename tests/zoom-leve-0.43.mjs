// O zoom de um quadro cheio (0.43): cada passo refaz só o que muda, e não a aparência do quadro inteiro.
// Conta elementos refeitos pelo navegador, e não quadros por segundo: o número é o mesmo com a máquina livre ou cheia.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/zoom-leve-0.43.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.env.BASE ?? 'http://localhost:4173', fotos = process.argv[2];
let falhas = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { falhas++; console.log('  ✗', m); } };
const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), erros = [];
p.setDefaultTimeout(20000); p.on('pageerror', (e) => erros.push(e.message));

/* ---------- Um quadro comum bem cheio: 192 elementos e 356 ligações, e duas fases para a visão de longe ---------- */
const nodes = [], edges = [];
for (const [i, title] of ['Descoberta', 'Entrega'].entries()) nodes.push({ id: 'fase' + i, type: 'phase', position: { x: i * 2100, y: -1100 }, width: 1900, height: 900, data: { title, label: 'FASE ' + (i + 1), state: i ? 'todo' : 'active' } });
for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) {
  const id = `n${x}-${y}`;
  nodes.push({ id, type: 'shape', position: { x: x * 240, y: y * 170 }, width: 160, height: 80, data: { shape: 'round', text: `Etapa ${x}-${y}`, detail: 'Detalhe' } });
  if (x) edges.push({ id: 'h' + id, source: `n${x - 1}-${y}`, target: id, sourceHandle: 'r', targetHandle: 'l', type: 'flow', data: {} });
  if (y) edges.push({ id: 'v' + id, source: `n${x}-${y - 1}`, target: id, sourceHandle: 'b', targetHandle: 't', type: 'flow', data: x % 3 ? {} : { label: 'segue' } });
}
const abre = async (caminho) => { await p.goto(url); await p.waitForSelector('.abertura', { state: 'detached' }).catch(() => {}); await p.keyboard.press('Escape'); if (caminho) await p.evaluate((c) => { history.pushState({}, '', c); dispatchEvent(new PopStateEvent('popstate')); }, caminho); };
await abre(); await p.waitForTimeout(300);
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const d = p.getByRole('dialog', { name: 'Novo espaço' });
await d.getByRole('button').filter({ hasText: /Outro|Em branco|Geral/ }).first().click().catch(() => {});
await d.getByRole('button', { name: /Começar em branco/ }).first().click();
await p.waitForSelector('.react-flow__pane'); await p.waitForTimeout(900);
const espaco = decodeURIComponent(new URL(p.url()).pathname.split('/').pop());
await p.addInitScript(([id, q]) => {
  if (sessionStorage.getItem('montar') !== id) return;
  sessionStorage.removeItem('montar'); dispatchEvent(new Event('trama:gravar'));
  const k = Object.keys(localStorage).find((x) => x.endsWith(':v1') && localStorage[x].includes('"boards"')), st = JSON.parse(localStorage[k]);
  st.state.boards[id] = q; localStorage[k] = JSON.stringify(st);
}, [espaco, { nodes, edges, viewport: { x: 60, y: 60, zoom: 0.6 } }]);
await p.evaluate((id) => sessionStorage.setItem('montar', id), espaco);
await abre('/espacos/' + espaco); await p.waitForSelector('.react-flow__node'); await p.waitForTimeout(1200);

const zoom = () => p.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a);
/** `passos` giros da roda, um por quadro da tela. Com `ctrl` é zoom; sem ele, o quadro anda. */
const roda = (passos, delta, ctrl) => p.evaluate(async ([passos, delta, ctrl]) => {
  const pane = document.querySelector('.react-flow__pane'), r = pane.getBoundingClientRect();
  for (let i = 0; i < passos; i++) { pane.dispatchEvent(new WheelEvent('wheel', { deltaY: delta, ctrlKey: ctrl, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, cancelable: true })); await new Promise((f) => requestAnimationFrame(f)); }
}, [passos, delta, ctrl]);
/** Quantos elementos o navegador refez em cada recálculo de estilo durante uma ação. */
const refeitos = async (acao) => {
  await b.startTracing(p, { categories: ['devtools.timeline'] }); await acao(); await p.waitForTimeout(120);
  const { traceEvents } = JSON.parse((await b.stopTracing()).toString());
  return traceEvents.filter((e) => e.name === 'UpdateLayoutTree' && e.args?.elementCount != null).map((e) => e.args.elementCount);
};
const total = await p.evaluate(() => document.querySelectorAll('.canvas-root *').length), meio = (l) => [...l].sort((a, z) => a - z)[l.length >> 1] ?? 0;
ok(total > 2000, `quadro cheio de verdade: ${total} elementos`);

/* ---------- Cada passo do zoom ---------- */
await roda(2, 10, true); await p.waitForTimeout(400); // o primeiro passo ainda acerta o que ficou da abertura
const z0 = await zoom(), noZoom = await refeitos(() => roda(10, 6, true)), z1 = await zoom();
ok(z1 < z0 && z1 >= 0.4, `o zoom andou sem chegar à visão de longe: ${z0.toFixed(2)} → ${z1.toFixed(2)}`);
ok(noZoom.length > 0 && meio(noZoom) < total * 0.1, `um passo do zoom refaz ${meio(noZoom)} de ${total} elementos (o teto é um décimo)`);
const andando = await refeitos(() => roda(10, 12, false));
ok(meio(andando) < total * 0.1, `andar pelo quadro refaz ${meio(andando)} de ${total} elementos (o teto é um décimo)`);

/* ---------- De longe, o nome das fases continua do mesmo tamanho na tela ---------- */
const letra = () => p.evaluate(() => { const e = document.querySelector('.phase-over .serif'), z = new DOMMatrix(getComputedStyle(document.querySelector('.react-flow__viewport')).transform).a; return e ? { px: parseFloat(getComputedStyle(e).fontSize) * z, z, texto: e.textContent } : null; });
ok(await letra() === null, 'de perto, a visão geral da fase não existe');
await p.evaluate(() => document.querySelector('.react-flow__controls-fitview')?.click());
for (let k = 0; k < 40 && (await zoom()) >= 0.36; k++) await roda(1, 20, true);
await p.waitForSelector('.phase-over .serif'); await roda(12, -40, false); await p.waitForTimeout(300); // sobe até as fases
const a = await letra(); ok(a && Math.abs(a.px - 30) < 0.6, `nome da fase com 30 px na tela: ${JSON.stringify(a)}`);
if (fotos) await p.screenshot({ path: `${fotos}/zoom-longe-1.png` });
await roda(4, 20, true); await p.waitForTimeout(300);
const c = await letra(); ok(c && c.z < a.z - 0.02 && Math.abs(c.px - 30) < 0.6, `mais longe, o nome continua com 30 px na tela: ${JSON.stringify(c)}`);
if (fotos) await p.screenshot({ path: `${fotos}/zoom-longe-2.png` });
await roda(30, -20, true); await p.waitForTimeout(300);
ok(await letra() === null && (await zoom()) > 0.4, 'de volta para perto, a visão geral sai');

ok(!erros.length, 'nenhum erro na página: ' + erros.join(' | '));
await b.close();
console.log(falhas ? `zoom-leve: ${falhas} de ${n} falharam` : `zoom-leve: ${n} conferências, tudo certo (${meio(noZoom)} de ${total} refeitos por passo)`);
process.exit(falhas ? 1 : 0);
