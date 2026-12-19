// Teste visual das Cenas 3D (0.13): insere cada modelo, espera a foto 3D e fotografa o card.
// Uso: npm run build && npx vite preview --port 4173 & node tests/cenas-0.13.mjs [pasta] 
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const list = (process.env.NAMES || 'Dados e TI:Arquitetura de dados (3D)|Dados e TI:Data center em andares (3D)|Energia solar:Usina solar com baterias e rede (3D)').split('|').map((s) => s.split(':'));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let i = 1;
for (const [cat, name] of list) {
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
  await page.waitForTimeout(700);
  await page.mouse.click(700, 250); await page.keyboard.press('m');
  await page.waitForTimeout(400);
  const c = page.locator('.tpl-cats button', { hasText: cat }).first();
  if (await c.count()) { await c.click(); await page.waitForTimeout(300); }
  const it = page.getByRole('button', { name: `Inserir modelo ${name}` }).first();
  if (!(await it.count())) { errors.push('sem modelo ' + name); i++; continue; }
  await it.click();
  await page.waitForTimeout(800);
  await page.keyboard.press('Shift+1');
  await page.locator('.cena-img img').first().waitFor({ timeout: 60000 }).catch(() => errors.push('sem foto ' + name));
  await page.waitForTimeout(600);
  const el = page.locator('.cena-el').first();
  await (await el.count() ? el : page).screenshot({ path: `${out}/c${String(i).padStart(2, '0')}.png` });
  i++;
}
console.log(JSON.stringify({ errors }));
await browser.close();
