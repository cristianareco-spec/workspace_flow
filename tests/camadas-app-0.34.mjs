// Camadas no app (0.34): solta elementos em cima de um card grande do modo dev, clica no de baixo e confere
// que o de cima continua por cima e arrastável. Uso: npm run build && npx vite preview --port 4173 &  node tests/camadas-app-0.34.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1600, height: 950 } })).newPage();
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); }; p.on('pageerror', (e) => erros.push(e.message));
await p.goto('http://localhost:4173/'); await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.waitForTimeout(300);
await p.locator('.ns-area', { hasText: 'Dev e software' }).click(); await p.waitForTimeout(300);
await p.getByRole('button', { name: 'Começar mapeando meu projeto de código' }).click();
await p.waitForSelector('.pl', { state: 'detached', timeout: 8000 });
// O projeto chega com a tela de "Trazendo…" na frente: espera ela sair com tudo no lugar.
await p.waitForSelector('.react-flow__node', { timeout: 20000 }); await p.waitForSelector('.transf', { state: 'hidden', timeout: 20000 });
await p.getByRole('button', { name: 'Recolher painel' }).click().catch(() => {});
await p.keyboard.press('Escape'); await p.waitForTimeout(500);
// ponto "pegável" de um nó: dentro dele, fora de .nodrag, e o nó está por cima ali
const pegavel = (id) => p.evaluate((id) => {
  const el = document.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"]`); if (!el) return null;
  const r = el.getBoundingClientRect();
  for (let y = r.top + 4; y < r.bottom - 2; y += 6) for (let x = r.left + 6; x < r.right - 4; x += 12) {
    const t = document.elementFromPoint(x, y); if (!t) continue;
    if (t.closest('.react-flow__node') === el && !t.closest('.nodrag, button, input, textarea, select, a, .react-flow__handle, .react-flow__resize-control')) return { x, y };
  }
  return null;
}, id);
const dono = (pt) => p.evaluate(({ x, y }) => { const t = document.elementFromPoint(x, y); const n = t?.closest('.react-flow__node'); return n ? n.getAttribute('data-id') + ' ' + n.className.match(/react-flow__node-(\S+)/)?.[1] + ' z=' + getComputedStyle(n).zIndex : String(t?.className).slice(0, 60); }, pt);
const pos = (id) => p.evaluate((id) => document.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"]`)?.style.transform, id);
const nos = await p.evaluate(() => [...document.querySelectorAll('.react-flow__node')].map((n) => { const r = n.getBoundingClientRect(); return { id: n.getAttribute('data-id'), tipo: n.className.match(/react-flow__node-(\S+)/)?.[1], a: Math.round(r.width * r.height), z: getComputedStyle(n).zIndex, vis: r.width > 30 && r.right > 0 && r.left < 1600 && r.bottom > 0 && r.top < 950 }; }));
// console.log('tipos:', [...new Set(nos.map((n) => n.tipo + ':' + n.z))].join(' '));
const vis = nos.filter((n) => n.vis);
const grande = vis.filter(n => !['phase','lanes','frame'].includes(n.tipo)).sort((a, b) => b.a - a.a)[0];
const pequenos = vis.filter((n) => n.id !== grande.id && n.a < grande.a / 2).slice(0, 6);
// console.log('alvo grande:', grande.tipo, grande.z);
let testados = 0;
for (const A of pequenos) {
  if (!(await p.locator(`.react-flow__node[data-id="${A.id}"]`).count())) continue;
  const pa = await pegavel(A.id); const bb = await p.locator(`.react-flow__node[data-id="${A.id}"]`).boundingBox(); const gb = await p.locator(`.react-flow__node[data-id="${grande.id}"]`).boundingBox();
  if (!pa) { console.log(A.tipo, 'sem ponto pegável antes'); continue; }
  const dx = gb.x + gb.width / 2 - (bb.x + bb.width / 2), dy = gb.y + gb.height / 2 - (bb.y + bb.height / 2);
  await p.mouse.move(pa.x, pa.y); await p.mouse.down(); await p.mouse.move(pa.x + dx / 2, pa.y + dy / 2, { steps: 6 }); await p.mouse.move(pa.x + dx, pa.y + dy, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  const rb = await p.locator(`.react-flow__node[data-id="${A.id}"]`).boundingBox(); const pt = (await pegavel(A.id)) ?? { x: rb.x + Math.min(12, rb.width / 2), y: rb.y + rb.height / 2 };
  const quem1 = await dono(pt);
  // clica no grande (seleciona) e vê quem fica por cima
  const pg = await pegavel(grande.id); if (pg) { await p.mouse.click(pg.x, pg.y); await p.waitForTimeout(200); }
  const quem2 = await dono(pt);
  const antes = await pos(A.id);
  await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await p.mouse.move(pt.x + 40, pt.y + 60, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(300);
  const mexeu = (await pos(A.id)) !== antes;
  ok(quem1.startsWith(A.id), `${A.tipo} solto sobre ${grande.tipo} ficou escondido: ${quem1}`);
  ok(quem2.startsWith(A.id), `${A.tipo} sumiu ao clicar no ${grande.tipo} de baixo: ${quem2}`);
  ok(mexeu, `${A.tipo} em cima do ${grande.tipo} não arrastou de novo`);
  testados++;
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
}
ok(testados >= 3, 'poucos elementos testados: ' + testados);
console.log(erros.length ? `camadas-app: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : `camadas-app: sem erros (${testados} elementos)`);
await b.close();
process.exit(erros.length ? 1 : 0);
