// 0.40: medição de desempenho com um espaço enorme (400 notas + pipe comercial de 2.000 cards).
// Mede: elementos desenhados (DOM), tempo para abrir, quadros por segundo ao rolar e ao dar zoom, e memória JS.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/desempenho-0.40.mjs [--base] [pasta para fotos]
//   --base: só mede e imprime (sem metas), para guardar a linha de base.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv.includes('--base');
const out = process.argv.slice(2).find((a) => !a.startsWith('--'));
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
ctx.setDefaultTimeout(30000);
const p = await ctx.newPage();
p.on('pageerror', (e) => { erros.push('app: ' + e.message); console.log('ERRO NA PÁGINA', e.message); });
p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)); });
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await p.keyboard.press('Escape').catch(() => {});
await p.waitForTimeout(500);
// cria um espaço em branco pela interface (assim o estado fica salvo)
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button').filter({ hasText: /Outro|Em branco|Geral/ }).first().click().catch(() => {});
await dlg.getByRole('button', { name: /Começar em branco/ }).first().click();
await p.waitForSelector('.react-flow__pane');
await p.waitForTimeout(1200);
const espaco = decodeURIComponent(new URL(p.url()).pathname.split('/').pop() || new URL(p.url()).hash.split('/').pop());
// monta o espaço enorme antes de o app abrir (se fosse depois, o app salvaria o quadro vazio por cima ao sair)
await p.addInitScript((id) => {
  if (sessionStorage.getItem('montar') !== id) return;
  sessionStorage.removeItem('montar');
  const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1') && localStorage[x].includes('"boards"'));
  const st = JSON.parse(localStorage[k]);
  const nodes = [];
  for (let i = 0; i < 400; i++) nodes.push({ id: 'nt-' + i, type: 'note', position: { x: (i % 20) * 320, y: 1400 + Math.floor(i / 20) * 200 }, data: { label: 'NOTA ' + i, text: 'Combinar com o cliente o próximo passo e registrar no card ' + i + '.' } });
  const fases = ['Lead', 'Contato', 'Proposta', 'Negociação', 'Ganho'];
  const W = 300, CW = 264, CH = 136, TOPO = 104, GAP = 16, POR = 400, agora = Date.now();
  fases.forEach((f, i) => {
    nodes.push({ id: 'ph-' + i, type: 'pipe', position: { x: i * (W + 90), y: 0 }, width: W, height: TOPO + POR * (CH + GAP) + 64, data: { pipe: 'Comercial', pipeId: 'pp-com', fase: f, cor: 'azul', ...(i === 4 ? { final: true } : {}) } });
    for (let j = 0; j < POR; j++) nodes.push({ id: `pc-${i}-${j}`, type: 'pipecard', parentId: 'ph-' + i, position: { x: (W - CW) / 2, y: TOPO + j * (CH + GAP) }, width: CW, height: CH,
      data: { title: `Cliente ${i}-${j}`, vals: {}, desde: agora - (j % 20) * 86400000, criado: agora - j * 3600000, ...(j % 37 === 0 ? { estado: 'problema' } : {}) } });
  });
  const edges = fases.slice(1).map((_, i) => ({ id: 'e' + i, source: 'ph-' + i, target: 'ph-' + (i + 1) }));
  st.state.boards[id] = { nodes, edges, viewport: { x: 340, y: 70, zoom: 0.6 } };
  localStorage[k] = JSON.stringify(st);
}, espaco);
await p.evaluate((id) => sessionStorage.setItem('montar', id), espaco);
const t0 = Date.now();
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 30000 }).catch(() => {});
await p.keyboard.press('Escape').catch(() => {});
await p.evaluate((id) => { history.pushState({}, '', '/espacos/' + id); dispatchEvent(new PopStateEvent('popstate')); }, espaco);
await p.waitForSelector('.react-flow__node', { timeout: 60000 }).catch(async (e) => { await p.screenshot({ path: '/tmp/claude-0/s/649855785298/scratchpad/falha.png' }); console.log('URL', p.url(), 'espaco', espaco); throw e; });
await p.waitForTimeout(300);
const r = { abrirMs: Date.now() - t0 };
r.desenhados = await p.locator('.react-flow__node').count();
r.cardsDesenhados = await p.locator('.react-flow__node-pipecard').count();
if (out) await p.screenshot({ path: `${out}/desempenho-pipe.png` });
// rolagem dentro da fase: a roda sobre a coluna troca os cards mostrados, sem mexer no quadro
const fase0 = p.locator('.react-flow__node-pipe').first();
const antesRol = await p.locator('.react-flow__node-pipecard .ppc-t').first().innerText().catch(() => '');
r.rolagemFase = await fase0.locator('.pipe-rol.baixo').getAttribute('title').catch(() => '');
const caixa = await fase0.boundingBox();
const vp0 = await p.locator('.react-flow__viewport').getAttribute('style');
await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
if (process.env.DEPURAR) console.log('sob o mouse:', await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.className + ' | ' + e?.closest('.react-flow__node')?.className; }, [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2]), JSON.stringify(caixa));
for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(40); }
await p.waitForTimeout(300);
const depoisRol = await p.locator('.react-flow__node-pipecard .ppc-t').first().innerText().catch(() => '');
r.rolagemFaseDepois = await fase0.locator('.pipe-rol.cima').getAttribute('title').catch(() => '');
if (!base) {
  ok(/400|39\d abaixo/.test(r.rolagemFase) || /abaixo/.test(r.rolagemFase), 'fase sem a rolagem: ' + r.rolagemFase);
  ok(antesRol !== depoisRol && /acima/.test(r.rolagemFaseDepois), `rolar dentro da fase não trocou os cards: ${antesRol} → ${depoisRol}`);
  ok(vp0 === await p.locator('.react-flow__viewport').getAttribute('style'), 'rolar dentro da fase mexeu no quadro');
}
if (out) await p.screenshot({ path: `${out}/desempenho-pipe-rolado.png` });
// quadros por segundo durante 2 s de rolagem e 2 s de zoom
const fps = (acao) => p.evaluate(async (acao) => {
  const pane = document.querySelector('.react-flow');
  const rect = pane.getBoundingClientRect();
  let quadros = 0, pior = 0, ult = performance.now();
  let vivo = true;
  const conta = (t) => { quadros++; pior = Math.max(pior, t - ult); ult = t; if (vivo) requestAnimationFrame(conta); };
  requestAnimationFrame(conta);
  const t0 = performance.now();
  while (performance.now() - t0 < 2000) {
    const ev = acao === 'zoom'
      ? new WheelEvent('wheel', { deltaY: (Math.floor((performance.now() - t0) / 500) % 2 ? -40 : 40), ctrlKey: true, clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2, bubbles: true, cancelable: true })
      : new WheelEvent('wheel', { deltaY: 60, deltaX: 20, clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2, bubbles: true, cancelable: true });
    pane.querySelector('.react-flow__pane')?.dispatchEvent(ev);
    await new Promise((res) => setTimeout(res, 16));
  }
  vivo = false;
  return { fps: Math.round(quadros / ((performance.now() - t0) / 1000)), piorQuadroMs: Math.round(pior) };
}, acao);
r.rolar = await fps('rolar');
r.zoom = await fps('zoom');
r.memoriaMB = await p.evaluate(() => { try { globalThis.gc?.(); } catch { /* */ } return Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576); });
r.dom = await p.evaluate(() => document.getElementsByTagName('*').length);
if (out) await p.screenshot({ path: `${out}/desempenho.png` });
console.log(JSON.stringify(r));
if (!base) {
  ok(r.cardsDesenhados <= 5 * 40, 'o quadro desenhou cards demais: ' + r.cardsDesenhados);
  ok(r.desenhados < 400, 'elementos fora da tela continuam desenhados: ' + r.desenhados);
  ok(r.rolar.fps >= 30, 'rolagem travando: ' + r.rolar.fps + ' fps');
  ok(r.zoom.fps >= 25, 'zoom travando: ' + r.zoom.fps + ' fps');
}
await b.close();
console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'desempenho: sem erros');
process.exit(erros.length ? 1 : 0);
