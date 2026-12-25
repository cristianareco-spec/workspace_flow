// Puxar peças direto no 3D (0.41): a peça escolhida anda com a mão, a bolinha estica, o valor muda antes de soltar, e a planta e o 3D
// mostram juntos o que está na mão. Fora da peça escolhida, a câmera gira como sempre.
// Uso: npm run build && npx vite preview --port 4173 & node tests/casa-3d-mao-0.41.mjs [pasta] [parede|ponta|gira|junto|frente|canto|cima|comodo|dedo|leitor]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots', partes = (process.argv[3] || 'parede,ponta,gira,junto,frente,canto,cima,comodo,dedo,leitor').split(','), base = process.env.BASE || 'http://localhost:4173';
mkdirSync(out, { recursive: true });
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const cartao = async (p) => {
  await p.goto(base + '/'); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await p.waitForTimeout(700);
  await p.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await p.getByText('Criar aqui…').first().click(); await p.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await p.waitForTimeout(500);
};
const nova = async (op = {}) => { const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce', colorScheme: process.env.ESCURO ? 'dark' : 'light', ...op }); p.setDefaultTimeout(+process.env.ESPERA || 15000); p.on('pageerror', (e) => erros.push('erro na página: ' + e)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); }); return p; };
async function abrir(modelo, { viewport: final, ...op } = {}) {
  const p = await nova(op); await cartao(p); await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-comeco').waitFor(); if (final) { await p.setViewportSize(final); await p.waitForTimeout(300); }
  await p.locator('.cs-card', { hasText: modelo }).first().click(); await p.waitForTimeout(400); return p;
}
const quadros = (p, n = 5) => p.locator('.cs-3d canvas').evaluate((c, n) => new Promise((r) => { let i = 0; const f = () => (++i > n ? r() : requestAnimationFrame(f)); f(); }), n);
const aba = async (p, n) => { await p.locator('.cs').getByRole('tab', { name: n, exact: true }).click(); if (n === '3D' || n === 'Lado a lado') { await p.locator('.cs-3d canvas').waitFor({ timeout: 60000 }); await quadros(p); await p.waitForTimeout(600); } };
const semTelhado = async (p) => { await p.locator('.cs-opbar.v3').getByRole('switch', { name: 'Telhado' }).click(); await quadros(p); await p.waitForTimeout(200); };
const deCima = async (p) => { await p.locator('.cs-opbar.v3').getByRole('button', { name: 'De cima', exact: true }).click(); await quadros(p); await p.waitForTimeout(300); };
/** Onde um ponto da planta (em metros) está na tela. */
const px = (p, x, y) => p.evaluate(([x, y]) => { const s = document.querySelector('.cs-svg'), g = [...s.children].find((e) => e.tagName === 'g' && e.hasAttribute('transform')), [a, b, k] = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number), r = s.getBoundingClientRect(); return { x: r.left + a + x * k, y: r.top + b + y * k }; }, [x, y]);
const valor = async (p) => Number((await p.locator('.cs-obra b').innerText()).replace(/[^\d]/g, '')), titulo = (p) => p.locator('.v3-title span').innerText();
/** Lida do próprio desenho, no mesmo quadro em que o 3D foi pintado: a foto de tela do navegador leva 4 s aqui. */
const foto = (p) => p.locator('.cs-3d canvas').evaluate((c) => new Promise((r) => requestAnimationFrame(() => r(c.toDataURL('image/png').split(',')[1]))));
/** Pontos que mudaram entre duas fotos do 3D. `bolas`: os discos claros que apareceram (as alças), cada um pelo centro. */
const mudou = (p, a, b) => p.evaluate(async ([a, b]) => {
  const le = async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
  const A = await le(a), B = await le(b), W = A.width, H = A.height, bolas = []; let n = 0, x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 3; x < W - 2; x++) { const q = (y * W + x) * 4, d = Math.abs(A.data[q] - B.data[q]) + Math.abs(A.data[q + 1] - B.data[q + 1]) + Math.abs(A.data[q + 2] - B.data[q + 2]); if (d < 40) continue; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    if (B.data[q] > 246 && B.data[q + 1] > 246 && B.data[q + 2] > 246) { const c = bolas.find((c) => Math.hypot(c.x / c.n - x, c.y / c.n - y) < 16); if (c) { c.x += x; c.y += y; c.n++; } else bolas.push({ x, y, n: 1 }); } }
  return { n, x0, x1, y0, y1, bolas: bolas.filter((c) => c.n > 20).map((c) => ({ x: c.x / c.n, y: c.y / c.n, n: c.n })) };
}, [a, b]);
/** Escolhe pela planta e acha a peça no 3D pelas alças que apareceram (o meio da parede fica entre as duas) ou, sem alça, pelo contorno. */
async function marcada(p, x, y) {
  await p.keyboard.press('Escape'); await quadros(p); const antes = await foto(p), q = await px(p, x, y); await p.mouse.click(q.x, q.y); await quadros(p); await p.waitForTimeout(150); const depois = await foto(p), m = await mudou(p, antes, depois), c = await p.locator('.cs-3d canvas').boundingBox();
  const bolas = m.bolas.map((b) => ({ x: c.x + b.x, y: c.y + b.y }));
  return { ...m, em: bolas.length === 2 ? { x: (bolas[0].x + bolas[1].x) / 2, y: (bolas[0].y + bolas[1].y) / 2 } : { x: c.x + (m.x0 + m.x1) / 2, y: c.y + (m.y0 + m.y1) / 2 }, bolas };
}
const dedosDe = async (p) => { const c = await p.context().newCDPSession(p); return (type, ...pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, id) => ({ x: q.x, y: q.y, id, radiusX: 1, radiusY: 1 })) }); };
const LADO = { viewport: { width: 1440, height: 860 } };
const PARTE = {
  /** A parede da direita da casa de 2 quartos, puxada para fora no 3D. */
  async parede() {
    const p = await abrir('2 quartos', LADO); await aba(p, 'Lado a lado'); await semTelhado(p); await deCima(p);
    const x = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.cp-par polygon, .cp-par path')].map((e) => { const b = e.getBBox(); return b.x + b.width; }))) - 0.07, m = await marcada(p, x, 3.4), v0 = await valor(p), t0 = await titulo(p); t('a parede escolhida na planta aparece marcada no 3D, com duas alças', m.n > 60 && m.bolas.length === 2, m);
    await p.mouse.move(m.em.x, m.em.y); await quadros(p, 4); t('em cima da peça escolhida, o ponteiro vira mão', (await p.locator('.cs-3d canvas').evaluate((c) => getComputedStyle(c).cursor)) === 'move');
    await p.mouse.down(); await p.mouse.move(m.em.x + 30, m.em.y, { steps: 5 }); await p.mouse.move(m.em.x + 60, m.em.y, { steps: 5 }); await quadros(p); await p.waitForTimeout(200); const v1 = await valor(p), bal = p.locator('.cs-balao.txt'); await p.screenshot({ path: `${out}/mao3d-parede.png` });
    t('o valor sobe com a peça na mão', v1 > v0 + 1000, [v0, v1]); t('o balão diz quanto muda', (await bal.count()) === 1 && /^\+ R\$/.test(await bal.innerText()), await bal.allInnerTexts()); t('a área no alto muda junto', (await titulo(p)) !== t0, [t0, await titulo(p)]);
    await p.mouse.up(); await p.waitForTimeout(300); t('soltou: vale o que estava na tela', (await valor(p)) === v1, [v1, await valor(p)]); t('a peça continua escolhida', (await p.locator('.cp-par.on').count()) === 1);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(200); t('um Ctrl+Z desfaz o arrasto inteiro', (await valor(p)) === v0, [v0, await valor(p)]);
    // Esc com a peça na mão: volta tudo, e soltar depois não faz nada.
    const n = await marcada(p, x, 3.4); await p.mouse.move(n.em.x, n.em.y); await p.mouse.down(); await p.mouse.move(n.em.x + 50, n.em.y, { steps: 5 }); await quadros(p); await p.waitForTimeout(100); const v2 = await valor(p); await p.keyboard.press('Escape'); await p.waitForTimeout(150); const v3 = await valor(p); await p.mouse.move(n.em.x + 70, n.em.y); await p.mouse.up(); await p.waitForTimeout(200);
    t('Esc larga a peça onde ela estava', v2 > v0 && v3 === v0 && (await valor(p)) === v0, [v0, v2, v3, await valor(p)]); await p.close();
  },
  /** A alça da ponta estica a parede. */
  async ponta() {
    const p = await abrir('2 quartos', LADO); await aba(p, 'Lado a lado'); await semTelhado(p); await deCima(p); const topo = async () => (await p.locator('.cs-peca .cs-num input').first().inputValue());
    const m = await marcada(p, 2.7, 0), v0 = await valor(p), c0 = await topo(); const [a, b] = m.bolas.sort((u, v) => u.x - v.x); t('as alças ficam nas duas pontas da parede', !!b && Math.abs(a.y - b.y) < 4 && b.x - a.x > 200, m);
    if (a) { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x - 25, a.y, { steps: 5 }); await p.mouse.move(a.x - 50, a.y, { steps: 5 }); await quadros(p); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/mao3d-ponta.png` }); await p.mouse.up(); await p.waitForTimeout(250); }
    t('puxar a alça estica a parede e muda o valor', (await valor(p)) > v0 + 300 && (await topo()) !== c0, [v0, await valor(p), c0, await topo()]); await p.close();
  },
  /** Fora da peça escolhida, o 3D continua sendo de girar; clique parado continua escolhendo. */
  async gira() {
    const p = await abrir('2 quartos', LADO); await aba(p, '3D'); await semTelhado(p); await p.keyboard.press('Escape'); await quadros(p); const c = await p.locator('.cs-3d canvas').boundingBox(), m = { x: c.x + c.width / 2, y: c.y + c.height * 0.55 }, v0 = await valor(p), f0 = await foto(p);
    await p.mouse.move(m.x, m.y); await p.mouse.down(); await p.mouse.move(m.x + 80, m.y, { steps: 6 }); await p.mouse.up(); await quadros(p, 30); await p.waitForTimeout(500); const f1 = await foto(p), g = await mudou(p, f0, f1); t('sem peça escolhida, arrastar gira a câmera', g.n > 20000 && (await valor(p)) === v0 && (await p.locator('.cs-peca h2').count()) === 0, [g.n, v0, await valor(p)]);
    // Escolhe o que estiver no meio e puxa de longe dali: gira também, e a escolha fica.
    await p.mouse.click(m.x, m.y); await p.waitForTimeout(250); const h = await p.locator('.cs-peca h2').textContent(); await p.mouse.move(c.x + 60, c.y + c.height * 0.6); await p.mouse.down(); await p.mouse.move(c.x + 160, c.y + c.height * 0.6, { steps: 6 }); await p.mouse.up(); await quadros(p, 30); await p.waitForTimeout(400); const f2 = await foto(p), g2 = await mudou(p, f1, f2);
    t('com peça escolhida, arrastar fora dela gira e não mexe em nada', g2.n > 20000 && (await valor(p)) === v0 && (await p.locator('.cs-peca h2').textContent()) === h, [g2.n, h]); await p.close();
  },
  /** A planta e o 3D mostram juntos o que está na mão, venha de que lado vier. */
  async junto() {
    const p = await abrir('3 quartos', LADO); await aba(p, 'Lado a lado'); await semTelhado(p); const v0 = await valor(p), a = await px(p, 11.8, 11), b = await px(p, 14.8, 11), f0 = await foto(p);
    await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + b.x) / 2, a.y, { steps: 5 }); await p.mouse.move(b.x, b.y, { steps: 5 }); await quadros(p); await p.waitForTimeout(300); const f1 = await foto(p), g = await mudou(p, f0, f1); await p.screenshot({ path: `${out}/mao3d-junto-planta.png` }); t('esticar na planta já aparece no 3D, antes de soltar', g.n > 2500 && (await valor(p)) > v0, [g.n, v0, await valor(p)]);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); await quadros(p); const f2 = await foto(p), g2 = await mudou(p, f0, f2); await p.mouse.up(); t('Esc na planta devolve o 3D também', g2.n < g.n / 4 && (await valor(p)) === v0, [g2.n, g.n]);
    await deCima(p); const planta = () => p.locator('.cs-svg .cp-par').evaluateAll((e) => e.map((x) => x.innerHTML).join().length + ':' + e.map((x) => x.innerHTML).join().slice(0, 4000)), m = await marcada(p, 11.8, 11), l0 = await planta(); await p.mouse.move(m.em.x, m.em.y); await p.mouse.down(); await p.mouse.move(m.em.x + 45, m.em.y, { steps: 8 }); await quadros(p); await p.waitForTimeout(150); t('puxar no 3D já aparece na planta, antes de soltar', (await planta()) !== l0); await p.mouse.up(); await p.waitForTimeout(200); await p.close();
  },
  /** De frente para a casa: puxada para cima, a janela sobe na fachada em vez de pular para uma parede de dentro; para o lado, corre sem mudar de altura. */
  async frente() {
    const p = await abrir('2 quartos', LADO); await aba(p, 'Lado a lado'); await semTelhado(p); await p.locator('.cs-opbar.v3').getByRole('button', { name: 'Frente', exact: true }).click(); /* o botão brilha com o mouse em cima e entraria na foto */ await p.mouse.move(700, 780); await quadros(p); await p.waitForTimeout(400);
    const [x, y] = await p.locator('.cs-svg .cp-abg').evaluateAll((es) => es.filter((e) => e.querySelector('.cp-jan') && !e.querySelector('.cp-folha')).map((e) => e.getAttribute('transform').match(/-?[\d.]+/g).map(Number)).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]), onde = () => p.locator('.cs-svg .cp-abg.on').getAttribute('transform').then((s) => s.match(/-?[\d.]+/g).map(Number)), peit = async () => Number((await p.getByLabel('Peitoril (m)').inputValue()).replace(',', '.'));
    const puxa = async (m, dx, dy, nome) => { await p.mouse.move(m.em.x, m.em.y); await p.mouse.down(); await p.mouse.move(m.em.x + dx / 2, m.em.y + dy / 2, { steps: 5 }); await p.mouse.move(m.em.x + dx, m.em.y + dy, { steps: 5 }); await quadros(p); await p.waitForTimeout(150); if (nome) await p.screenshot({ path: `${out}/${nome}.png` }); await p.mouse.up(); await p.waitForTimeout(300); };
    const m = await marcada(p, x, y), o0 = await onde(), p0 = await peit(), v0 = await valor(p); await puxa(m, 0, -30, 'mao3d-frente'); const o1 = await onde(), p1 = await peit();
    t('a janela da fachada puxada para cima sobe e fica na fachada', o1.join() === o0.join() && p1 > p0 + 0.2, [o0, o1, p0, p1]); t('e o valor acompanha', (await valor(p)) !== v0, [v0, await valor(p)]);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(250); const n = await marcada(p, x, y); await puxa(n, 28, -7); const o2 = await onde(); t('puxada para o lado com a mão torta, corre na fachada na mesma altura', o2[0] > o0[0] + 0.15 && o2[1] === o0[1] && (await peit()) === p0, [o0, o2, p0, await peit()]); await p.close();
  },
  /** Na vista em que o 3D abre, a parede corre inclinada na tela. A mão que vai na horizontal leva a janela de lado, na mesma altura; a que sobe, sobe a janela. */
  async canto() {
    const p = await abrir('2 quartos', { viewport: { width: 1200, height: 640 } }); await aba(p, 'Lado a lado'); await p.mouse.move(700, 780); await quadros(p);
    const onde = () => p.locator('.cs-svg .cp-abg.on').getAttribute('transform').then((s) => s.match(/-?[\d.]+/g).map(Number)), peit = async () => Number((await p.getByLabel('Peitoril (m)').inputValue()).replace(',', '.')), jan = await p.locator('.cs-svg .cp-abg').evaluateAll((es) => es.filter((e) => e.querySelector('.cp-jan') && !e.querySelector('.cp-folha')).map((e) => e.getAttribute('transform').match(/-?[\d.]+/g).map(Number)));
    const leva = async (m, dx, dy) => { await p.mouse.move(m.em.x, m.em.y); await p.mouse.down(); await p.mouse.move(m.em.x + dx / 2, m.em.y + dy / 2, { steps: 4 }); await quadros(p, 3); await p.mouse.move(m.em.x + dx, m.em.y + dy, { steps: 4 }); await quadros(p, 3); await p.waitForTimeout(80); const r = [await onde(), await peit()]; await p.keyboard.press('Escape'); await p.mouse.up(); await quadros(p, 3); return r; };
    for (const [nome, [x, y]] of [['da frente', jan.sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]], ['do lado', jan.sort((a, b) => b[0] - a[0] || b[1] - a[1])[0]]]) {
      const m = await marcada(p, x, y), o0 = await onde(), p0 = await peit(), k = nome === 'do lado' ? 1 : 0, lado = []; for (const dx of [60, -60]) { const [o, h] = await leva(m, dx, 0); lado.push([dx, +(o[k] - o0[k]).toFixed(2), h]); }
      t(`de canto, a janela ${nome} puxada na horizontal corre na parede e fica na altura`, lado.every(([, d, h]) => h === p0 && Math.abs(d) > 0.2) && lado[0][1] * lado[1][1] < 0, [p0, lado]);
      const [o, h] = await leva(m, 0, -28); t(`de canto, a janela ${nome} puxada para cima sobe sem sair do lugar`, h > p0 + 0.15 && o.join() === o0.join(), [p0, h, o0, o]);
      if (k) continue;
      // A mesma mão na horizontal dobra a esquina e volta.
      const ida = [...Array(8).keys()].map((i) => (i + 1) * 22), vai = []; await p.mouse.move(m.em.x, m.em.y); await p.mouse.down(); for (const dx of [...ida, ...ida.map((x) => 176 - x)]) { await p.mouse.move(m.em.x + dx, m.em.y); await quadros(p, 2); vai.push([dx, await onde(), await peit()]); }
      const fim = vai.at(-1); await p.keyboard.press('Escape'); await p.mouse.up(); await quadros(p, 3);
      t('de canto, a mão na horizontal leva a janela para a parede do lado, na mesma altura', vai.some(([, q]) => q[0] > 7.6 && q[1] < 8) && vai.every(([, , z]) => z === p0), [p0, vai.filter(([, , z]) => z !== p0).slice(0, 6)]); t('de volta ao ponto de partida, a janela volta ao lugar e à altura', fim[0] === 0 && fim[1].join() === o0.join() && fim[2] === p0, [o0, p0, fim]);
    }
    await p.close();
  },
  /** De cima a altura não aparece: a janela e a porta só correm de lado, como na planta, e a mão que desvia uns pixels não as leva. */
  async cima() {
    const p = await abrir('2 quartos', LADO); await aba(p, 'Lado a lado'); await semTelhado(p); await deCima(p); await p.mouse.move(700, 780); await quadros(p);
    const abg = (q) => p.locator('.cs-svg .cp-abg').evaluateAll((es, q) => es.filter((e) => (q === 'jan' ? e.querySelector('.cp-jan') : e.querySelector('.cp-folha') && !e.querySelector('.cp-jan'))).map((e) => e.getAttribute('transform').match(/-?[\d.]+/g).map(Number)), q), onde = () => p.locator('.cs-svg .cp-abg.on').getAttribute('transform').then((s) => s.match(/-?[\d.]+/g).map(Number)), peit = async () => Number((await p.getByLabel('Peitoril (m)').inputValue()).replace(',', '.'));
    const [x, y] = (await abg('jan')).sort((a, b) => a[1] - b[1] || a[0] - b[0])[0], leva = async (m, ...pts) => { await p.mouse.move(m.em.x, m.em.y); await p.mouse.down(); for (const [a, b] of pts) { await p.mouse.move(m.em.x + a, m.em.y + b, { steps: 5 }); await quadros(p); await p.waitForTimeout(80); } await p.mouse.up(); await p.waitForTimeout(300); };
    const m = await marcada(p, x, y), o0 = await onde(), p0 = await peit(); await leva(m, [30, 6]); const o1 = await onde(), p1 = await peit(); t('de cima, a janela puxada de lado corre na parede e não muda de altura', Math.abs(o1[0] - o0[0]) > 0.15 && o1[1] === o0[1] && p1 === p0, [o0, o1, p0, p1]); await p.keyboard.press('Control+z'); await p.waitForTimeout(250);
    const m2 = await marcada(p, x, y); await leva(m2, [0, 10]); t('de cima, a mão que só entra na casa não mexe na janela', (await onde()).join() === o0.join() && (await peit()) === p0, [await onde(), await peit()]); if ((await onde()).join() !== o0.join() || (await peit()) !== p0) { await p.keyboard.press('Control+z'); await p.waitForTimeout(250); }
    // A porta da área de serviço passa para a parede do meio da casa, e a mão segue com um desvio pequeno. O contorno marcado inclui a folha aberta: o ponto de pegar é onde o cursor vira o de mover.
    const w = await marcada(p, 1, 4.3), [e, d] = w.bolas.sort((a, b) => a.x - b.x), alvo = { x: e.x + ((d.x - e.x) * 6.4) / 7.7, y: (e.y + d.y) / 2 }, porta = (await abg('porta')).find((q) => Math.abs(q[1] - 6.6) < 0.05 && q[0] > 4.3), g = await marcada(p, porta[0], porta[1]), c = await p.locator('.cs-3d canvas').boundingBox();
    const pega = await p.locator('.cs-3d canvas').evaluate((cv, [x0, x1, y0, y1]) => { for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) { cv.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true })); if (cv.style.cursor === 'move') return { x: x + 1, y: y + 1 }; } return null; }, [c.x + g.x0, c.x + g.x1, c.y + g.y0, c.y + g.y1]);
    t('de cima, dá para pegar a porta', !!pega, [porta, g]);
    if (pega) { await p.mouse.move(pega.x, pega.y); await p.mouse.down(); await p.mouse.move((pega.x + alvo.x) / 2, (pega.y + alvo.y) / 2, { steps: 5 }); await p.mouse.move(alvo.x, alvo.y, { steps: 6 }); await quadros(p); await p.waitForTimeout(100); const q0 = await onde(), anda = []; for (const dy of [4, 8, -4, -8]) { await p.mouse.move(alvo.x, alvo.y + dy); await quadros(p, 5); await p.waitForTimeout(60); const q = await onde(); anda.push(+(q[0] - q0[0]).toFixed(2)); } await p.screenshot({ path: `${out}/mao3d-cima.png` }); await p.keyboard.press('Escape'); await p.mouse.up();
      t('de cima, a porta passa para a parede do meio e fica debaixo da mão', Math.abs(q0[1] - 4.3) < 0.02 && anda.every((v) => Math.abs(v) <= 0.1), [porta, q0, anda, alvo]); }
    await p.close();
  },
  /** Cômodo anda pela alça do meio; pelo piso, o 3D gira. */
  async comodo() {
    const p = await abrir('Do zero', LADO); await p.keyboard.press('v'); await p.keyboard.press('c'); const a = await px(p, 2, 2), b = await px(p, 6, 5); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(200); await p.keyboard.press('v'); await aba(p, 'Lado a lado'); await deCima(p);
    const m = await marcada(p, 4, 3.5), onde = () => p.locator('.cs-svg .cp-amb').first().evaluate((e) => { const b = e.getBBox(); return [b.x, b.y].map((v) => +v.toFixed(2)); }), o0 = await onde(); t('o cômodo escolhido tem uma alça no 3D', m.bolas.length === 1, m); const v0 = await valor(p), [k] = m.bolas;
    if (k) { await p.mouse.move(k.x, k.y); await p.mouse.down(); await p.mouse.move(k.x + 50, k.y + 30, { steps: 6 }); await quadros(p); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/mao3d-comodo.png` }); await p.mouse.up(); await p.waitForTimeout(250); }
    const o1 = await onde(); t('pela alça, o cômodo inteiro anda e o valor não muda', o1[0] > o0[0] + 0.3 && o1[1] > o0[1] + 0.2 && Math.abs((await valor(p)) - v0) < 50, [o0, o1, v0, await valor(p)]);
    const n = await marcada(p, o1[0] + 0.6, o1[1] + 2.4), q = n.bolas[0] ?? n.em; await p.mouse.move(q.x + 60, q.y + 40); await p.mouse.down(); await p.mouse.move(q.x + 120, q.y + 40, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300); const o2 = await onde(); t('pelo piso, o 3D gira e o cômodo fica', o2.join() === o1.join(), [o1, o2]); await p.close();
  },
  /** No celular: toque escolhe, um dedo na peça escolhida puxa, dois dedos dão zoom e não mexem em nada. */
  async dedo() {
    const p = await abrir('2 quartos', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), dedos = await dedosDe(p), total = () => titulo(p).then((s) => Number(s.split('·')[1].replace(/[^\d]/g, ''))); await aba(p, '3D'); await semTelhado(p); await deCima(p);
    const c = await p.locator('.cs-3d canvas').boundingBox(), f0 = await foto(p), v0 = await total(); let m = null, nome = '';
    // Procura a parede do fundo tocando de cima para baixo, a partir do gramado: a primeira que a pessoa acharia.
    for (let y = 0.2; y < 0.34 && !/^Bloco cer/.test(nome); y += 0.008) { const q = { x: c.x + c.width * 0.36, y: c.y + c.height * y }; await dedos('touchStart', q); await dedos('touchEnd'); await p.waitForTimeout(90); nome = await p.evaluate(() => document.querySelector('.cs-peca-hd h2')?.textContent ?? ''); if (/^Bloco cer/.test(nome)) m = q; }
    t('no celular, tocar numa parede do 3D escolhe a parede', !!m, nome); if (!m) { await p.close(); return; } await quadros(p); const sel = await foto(p); await p.screenshot({ path: `${out}/mao3d-celular-escolhe.png` });
    await dedos('touchStart', m); for (let i = 1; i <= 6; i++) await dedos('touchMove', { x: m.x, y: m.y - i * 7 }); await quadros(p); await p.waitForTimeout(150); const v1 = await total(); await p.screenshot({ path: `${out}/mao3d-celular-puxa.png` }); await dedos('touchEnd'); await p.waitForTimeout(250); t('um dedo na parede escolhida leva a parede e muda o valor', v1 !== v0 && (await total()) === v1, [v0, v1, await total()]);
    // Dois dedos, com o primeiro em cima da peça escolhida.
    const k = { x: m.x, y: m.y - 42 }, l = { x: m.x + 120, y: m.y + 60 }, f1 = await foto(p); await dedos('touchStart', k); await dedos('touchStart', k, l); for (let i = 1; i <= 6; i++) await dedos('touchMove', { x: k.x - i * 5, y: k.y - i * 5 }, { x: l.x + i * 8, y: l.y + i * 8 }); await dedos('touchEnd'); await quadros(p, 20); await p.waitForTimeout(400); const f2 = await foto(p), g = await mudou(p, f1, f2); t('dois dedos dão zoom e a peça fica', (await total()) === v1 && g.n > 5000, [v1, await total(), g.n]);
    void f0; void sel; await p.close();
  },
  /** Quem só lê escolhe a peça e gira a casa; nada sai do lugar. */
  async leitor() {
    const p = await nova(LADO); await cartao(p); await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-comeco').waitFor(); await p.locator('.cs-card', { hasText: '2 quartos' }).first().click(); await p.waitForTimeout(400); await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.waitForTimeout(700);
    await p.evaluate(() => { dispatchEvent(new Event('trama:gravar')); const k = Object.keys(localStorage).find((x) => x.endsWith(':v1')), v = JSON.parse(localStorage[k]), s = v.state, eu = s.people[s.me]; s.owner = 'dona'; s.people = { ...s.people, dona: { ...eu, id: 'dona', name: 'Dona', role: 'dono' }, [s.me]: { ...eu, role: 'leitor' } }; localStorage[k] = JSON.stringify(v); });
    await p.reload(); await p.waitForTimeout(900); await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(500); await aba(p, 'Lado a lado'); await semTelhado(p); await deCima(p);
    const m = await marcada(p, 2.7, 0), v0 = await valor(p); t('leitor: a peça aparece marcada, sem alças', m.n > 60 && !m.bolas.length, m); await p.mouse.move(m.em.x, m.em.y); await p.mouse.down(); await p.mouse.move(m.em.x, m.em.y - 60, { steps: 6 }); await quadros(p); const v1 = await valor(p); await p.mouse.up(); await p.waitForTimeout(200); t('leitor: puxar no 3D não muda nada', v1 === v0 && (await valor(p)) === v0, [v0, v1]); await p.close();
  },
};
for (const k of partes) { try { await PARTE[k](); } catch (e) { erros.push(`${k}: quebrou: ${e.message.split('\n')[0]}`); } }
await browser.close();
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `casa-3d-mao: sem erros (${ok} ok)`); process.exit(erros.length ? 1 : 0);
