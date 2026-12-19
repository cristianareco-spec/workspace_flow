// Teste visual dos ajustes da 0.11: elementos vazios, nota que cresce e painel em pop-up.
// Uso: npm run build && npx vite preview --port 4173 & node tests/canvas-0.11.mjs [pasta-de-saida]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(base + '/');
await page.evaluate(() => localStorage.setItem('trama-theme', 'dark'));
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.waitForTimeout(800);
// Nota com N + clique
await page.keyboard.press('n');
await page.mouse.click(420, 300);
await page.waitForTimeout(300);
await page.keyboard.type('Reunião com o cliente às 14h');
await page.mouse.click(900, 700);
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/01-nota.png` });
// seleciona a nota: o painel aparece ao lado
await page.mouse.click(440, 320);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/02-painel-popup.png` });
const box = await page.locator('.react-flow__node-note').boundingBox();
// aumenta a nota arrastando o canto
const h = page.locator('.react-flow__resize-control.bottom.right').first();
const hb = await h.boundingBox();
if (hb) { await page.mouse.move(hb.x + 3, hb.y + 3); await page.mouse.down(); await page.mouse.move(hb.x + 260, hb.y + 200, { steps: 8 }); await page.mouse.up(); }
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/03-nota-grande.png` });
const fit = await page.locator('.note-body').evaluate((el) => getComputedStyle(el).fontSize);
const pop = await page.locator('.style-panel').boundingBox();
const sb = await page.locator('.style-panel').evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
console.log(JSON.stringify({ note: box, fontSize: fit, panel: pop, scroll: sb, errors }));
await browser.close();
