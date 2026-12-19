// Teste visual de modelos (0.15): insere cada modelo, enquadra e fotografa a tela.
// Uso: npm run build && npx vite preview --port 4173 & NAMES='Imóveis:Penthouse humanizado (vista de cima)' node tests/modelos-0.15.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const list = (process.env.NAMES || 'Imóveis:Penthouse humanizado (vista de cima)').split('|').map((s) => s.split(':'));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 1440), height: Number(process.env.H || 900) }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let i = 1;
for (const [cat, name] of list) {
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
  await page.waitForTimeout(700);
  if (process.env.CLIP) { await page.getByRole('button', { name: 'Recolher painel' }).click().catch(() => {}); await page.addStyleTag({ content: '.react-flow__minimap,[role=toolbar],.react-flow__controls,.structure-panel,.cv-float{display:none!important}' }); }
  await page.mouse.click(700, 250); await page.keyboard.press('m');
  await page.waitForTimeout(400);
  const c = page.locator('.tpl-cats button', { hasText: cat }).first();
  if (await c.count()) { await c.click(); await page.waitForTimeout(300); }
  const it = page.getByRole('button', { name: `Inserir modelo ${name}` }).first();
  if (!(await it.count())) { errors.push('sem modelo ' + name); i++; continue; }
  await it.click();
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');
  await page.mouse.click(1380, 120);
  await page.keyboard.press('Shift+1');
  await page.waitForTimeout(Number(process.env.WAIT || 1500));
  await page.mouse.move(5, 890);
  const file = `${out}/m${String(i).padStart(2, '0')}.png`;
  if (process.env.CLIP) {
    // Recorta só os elementos (para as imagens do Guia).
    const box = await page.evaluate(() => {
      const rs = [...document.querySelectorAll('.react-flow__node')].map((n) => n.getBoundingClientRect()).filter((r) => r.width > 0);
      const x = Math.min(...rs.map((r) => r.left)), y = Math.min(...rs.map((r) => r.top));
      return { x: Math.max(0, x - 16), y: Math.max(0, y - 16), w: Math.max(...rs.map((r) => r.right)) - x + 32, h: Math.max(...rs.map((r) => r.bottom)) - y + 32 };
    });
    await page.screenshot({ path: file, clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
  } else await page.screenshot({ path: file });
  i++;
}
console.log(JSON.stringify({ errors }));
await browser.close();
