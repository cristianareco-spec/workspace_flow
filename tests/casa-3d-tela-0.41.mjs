// O 3D do projeto de casa na tela (0.41): a casa inteira aparece entre os botões em qualquer aparelho e em qualquer vista, a câmera acompanha
// a casa que cresce, respeita quem girou, e o clique escolhe a peça que a pessoa vê através da parede transparente.
// Uso: npm run build && npx vite preview --port 4173 & node tests/casa-3d-tela-0.41.mjs [pasta] [computador|celular|deitado|tablet|cresce|clique]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots', partes = (process.argv[3] || 'computador,celular,deitado,tablet,cresce,clique').split(','), base = process.env.BASE || 'http://localhost:4173';
mkdirSync(out, { recursive: true });
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function abrir(modelo, { viewport: final, ...op } = {}) {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce', ...op }); p.setDefaultTimeout(+process.env.ESPERA || 15000);
  p.on('pageerror', (e) => erros.push('erro na página: ' + e)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  await p.goto(base + '/'); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await p.waitForTimeout(700);
  await p.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await p.getByText('Criar aqui…').first().click(); await p.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-comeco').waitFor(); if (final) { await p.setViewportSize(final); await p.waitForTimeout(300); }
  await p.locator('.cs-card', { hasText: modelo }).first().click(); await p.waitForTimeout(400); return p;
}
const aba = async (p, n) => { await p.locator('.cs').getByRole('tab', { name: n, exact: true }).click(); await p.locator('.cs-3d canvas').waitFor({ timeout: 60000 }); await p.locator('.cs-3d canvas').evaluate((c) => new Promise((r) => { let n = 0; const f = () => (++n > 12 ? r() : requestAnimationFrame(f)); f(); })); await p.waitForTimeout(700); };
const botao = async (p, n) => { await p.locator('.cs-opbar.v3').getByRole('button', { name: n, exact: true }).click(); await p.waitForTimeout(700); };
/** Onde a casa aparece: a caixa dos pontos que não são grama nem céu, em pixels do 3D, e a parte livre de botões. */
async function casaNaTela(p, arq) {
  const livre = await p.evaluate(() => { const c = document.querySelector('.cs-3d canvas').getBoundingClientRect(), b = document.querySelector('.cs-opbar.v3').getBoundingClientRect(), n = document.querySelector('.cs-niveis').getBoundingClientRect(), cruza = Math.min(n.right, c.right) - Math.max(n.left, c.left) > c.width * 0.4; return { w: c.width, h: c.height, y0: b.height < c.height * 0.45 ? b.bottom - c.top : 0, y1: cruza ? n.top - c.top : c.height }; });
  if (arq) await p.screenshot({ path: `${out}/${arq}.png` });
  const tira = await p.addStyleTag({ content: '.cs-opbar,.cs-niveis,.cs-painel,.cs-leg,.toast{opacity:0!important;transition:none!important}' }), png = (await p.locator('.cs-3d canvas').screenshot()).toString('base64'); await tira.evaluate((e) => e.remove());
  const casa = await p.evaluate(async ([png, w]) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data, X = new Int32Array(i.width), Y = new Int32Array(i.height);
    for (let y = 0; y < i.height; y++) for (let x = 2; x < i.width - 1; x++) { /* a primeira coluna é a borda entre os painéis */ const q = (y * i.width + x) * 4, [r, v, b] = [d[q], d[q + 1], d[q + 2]]; if ((v > r + 10 && v > b + 18) || b > r + 16) continue; X[x]++; Y[y]++; }
    const lim = (a) => { const n = [...a].map((v, j) => (v > 3 ? j : -1)).filter((j) => j >= 0); return [n[0] ?? -1, n[n.length - 1] ?? -1]; }, f = i.width / w, [x0, x1] = lim(X), [y0, y1] = lim(Y); return { x0: x0 / f, x1: x1 / f, y0: y0 / f, y1: y1 / f };
  }, [png, livre.w]);
  return { livre, casa, dentro: casa.x0 >= 2 && casa.x1 <= livre.w - 3 && casa.y0 >= livre.y0 && casa.y1 <= livre.y1, usa: Math.max((casa.x1 - casa.x0) / livre.w, (casa.y1 - casa.y0) / (livre.y1 - livre.y0)) };
}
const curto = (r) => Object.fromEntries(Object.entries({ ...r.casa, topo: r.livre.y0, base: r.livre.y1, w: r.livre.w, h: r.livre.h, usa: r.usa }).map(([k, v]) => [k, +v.toFixed(2)]));
/** As vistas prontas, e a casa separada em pavimentos: nada fica fora da tela nem embaixo de botão. */
async function vistas(nome, op) {
  const p = await abrir('Sobrado', op); await aba(p, '3D'); let r = await casaNaTela(p, `casa3d-${nome}-abre`); t(`${nome}: abre com a casa inteira à vista`, r.dentro && r.usa > 0.5, curto(r));
  for (const v of ['Frente', 'De cima', 'Canto']) { await botao(p, v); r = await casaNaTela(p, `casa3d-${nome}-${v.toLowerCase().replace(' ', '-')}`); t(`${nome}: ${v} mostra a casa inteira`, r.dentro && r.usa > 0.5, curto(r)); }
  await botao(p, 'Separada'); r = await casaNaTela(p, `casa3d-${nome}-separada`); t(`${nome}: separada em pavimentos cabe`, r.dentro && r.usa > 0.5, curto(r)); await botao(p, 'Casa'); r = await casaNaTela(p); t(`${nome}: de volta à casa montada`, r.dentro && r.usa > 0.45, curto(r)); await p.close();
}
const TOQUE = { hasTouch: true, isMobile: true };
const PARTE = {
  computador: () => vistas('computador', { viewport: { width: 1180, height: 700 } }),
  celular: () => vistas('celular', { viewport: { width: 390, height: 844 }, ...TOQUE }),
  deitado: () => vistas('deitado', { viewport: { width: 844, height: 390 }, ...TOQUE }),
  tablet: () => vistas('tablet', { viewport: { width: 768, height: 1024 }, ...TOQUE }),
  /** A casa cresce na planta e o 3D ao lado acompanha; quem girou continua com a direção que escolheu. */
  async cresce() {
    const p = await abrir('3 quartos', { viewport: { width: 1280, height: 720 } }); await aba(p, 'Lado a lado'); const antes = await casaNaTela(p, 'casa3d-cresce-antes'); t('lado a lado: a casa inteira aparece', antes.dentro, curto(antes));
    const px = (x, y) => p.evaluate(([x, y]) => { const s = document.querySelector('.cs-svg'), g = [...s.children].find((e) => e.tagName === 'g' && e.hasAttribute('transform')), [a, b, k] = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number), r = s.getBoundingClientRect(); return { x: r.left + a + x * k, y: r.top + b + y * k }; }, [x, y]);
    const puxa = async (a, b) => { const q = await px(...a), r = await px(...b); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move((q.x + r.x) / 2, (q.y + r.y) / 2, { steps: 4 }); await p.mouse.move(r.x, r.y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(900); };
    const valor = async () => Number((await p.locator('.cs-obra b').innerText()).replace(/[^\d]/g, '')), v0 = await valor(); await puxa([11.8, 11], [19.8, 11]); const depois = await casaNaTela(p, 'casa3d-cresce-depois'); t('a casa cresce 8 m e continua inteira na tela', (await valor()) > v0 && depois.dentro, [v0, await valor(), curto(depois)]);
    // Um giro pequeno, e outra mudança que ainda cabe: a câmera fica onde a pessoa deixou.
    const c = await p.locator('.cs-3d canvas').boundingBox(), m = [c.x + c.width / 2, c.y + c.height * 0.6]; await p.mouse.move(...m); await p.mouse.down(); await p.mouse.move(m[0] + 60, m[1], { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(900); const a = await casaNaTela(p, 'casa3d-cresce-girada');
    await p.keyboard.press('Escape'); await p.locator('.cs-opbar.v3').getByRole('switch', { name: 'Telhado' }).click(); await p.waitForTimeout(700); await p.locator('.cs-opbar.v3').getByRole('switch', { name: 'Telhado' }).click(); await p.waitForTimeout(700); const b = await casaNaTela(p, 'casa3d-cresce-volta');
    t('ligar e desligar o telhado não tira a pessoa de onde ela girou', ['x0', 'x1', 'y0', 'y1'].every((k) => Math.abs(a.casa[k] - b.casa[k]) < 3), [curto(a), curto(b)]); await p.close();
  },
  /** Com Estrutura ligada as paredes ficam transparentes: clicar no pilar que se vê atrás delas escolhe o pilar. */
  async clique() {
    const p = await abrir('2 quartos', { viewport: { width: 1440, height: 900 } }); await aba(p, '3D'); await p.locator('.cs-opbar.v3').getByRole('switch', { name: 'Telhado' }).click(); await p.locator('.cs-opbar.v3').getByRole('switch', { name: 'Estrutura' }).click(); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/casa3d-estrutura.png` });
    const png = (await p.locator('.cs-3d canvas').screenshot()).toString('base64'), c = await p.locator('.cs-3d canvas').boundingBox();
    // Pilares: colunas de pé, cinza-azuladas (mais escuras que a colcha da cama), com pelo menos 60 pontos seguidos de altura e 5 de largura.
    const alvos = await p.evaluate(async (png) => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data, W = i.width, H = i.height, e = (x, y) => { const q = (y * W + x) * 4, [r, v, b] = [d[q], d[q + 1], d[q + 2]]; return b - r > 8 && b - r < 40 && v >= r - 2 && b > 90 && b < 158; }, r = [];
      for (let y = 120; y < H - 120; y += 12) for (let x = 20; x < W - 20; x += 2) { let bom = true; for (let a = -2; a <= 2 && bom; a++) for (let b = -30; b <= 30 && bom; b += 5) bom = e(x + a, y + b); if (bom && !r.some((q) => Math.abs(q[0] - x) < 26)) r.push([x, y]); } return r; }, png);
    const nomes = []; for (const [x, y] of alvos.slice(0, 8)) { await p.mouse.click(c.x + x, c.y + y); await p.waitForTimeout(250); nomes.push(await p.locator('.cs-peca h2').textContent({ timeout: 1500 }).catch(() => 'nada')); await p.keyboard.press('Escape'); await p.waitForTimeout(80); }
    t('estrutura: há pilares à vista atrás das paredes transparentes', alvos.length >= 4, alvos.length); t('estrutura: clicar no pilar escolhe o pilar, e não a parede da frente', nomes.length > 0 && nomes.every((n) => /Pilar|Viga/.test(n)) && nomes.some((n) => /Pilar/.test(n)), nomes); await p.close();
  },
};
for (const k of partes) { try { await PARTE[k](); } catch (e) { erros.push(`${k}: quebrou: ${e.message.split('\n')[0]}`); } }
await browser.close();
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `casa-3d-tela: sem erros (${ok} ok)`); process.exit(erros.length ? 1 : 0);
