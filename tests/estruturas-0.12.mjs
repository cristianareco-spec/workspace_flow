// Teste visual das estruturas da 0.12 (horta, oficina, celeiro...): abre o estúdio 3D e fotografa cada tipo.
// Uso: npm run build && npx vite preview --port 4173 & node tests/estruturas-0.12.mjs [pasta-de-saida]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.waitForTimeout(800);
await page.keyboard.press('n');
await page.mouse.click(300, 300);
await page.waitForTimeout(300);
await page.keyboard.press('Escape');
// menu Criar aqui pelo teclado: o lugar dos grupos na tela muda de uma versão para outra
await page.keyboard.press('/');
await page.getByRole('dialog', { name: 'Criar aqui' }).getByRole('combobox').fill('horta urbana');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/00-menu.png` });
await page.getByRole('option', { name: /^Horta urbana/ }).first().click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/00-no-quadro.png` });
await page.getByRole('button', { name: 'Abrir em 3D' }).first().click();
await page.waitForTimeout(2500);
const kinds = ['Horta em canteiros', 'Oficina', 'Celeiro', 'Ateliê com estufa', 'Contêiner', 'Captação de chuva', 'Galinheiro', 'Composteira', 'Lenheiro', 'Adega de raízes', 'Depósito', 'Cabana'];
let n = 1;
for (const k of kinds) {
  if (only && !only.some((o) => k.toLowerCase().includes(o))) { n++; continue; }
  const chip = page.locator('.bs-params button', { hasText: new RegExp(`^${k}`) }).first();
  if (!(await chip.count())) { errors.push('sem chip ' + k); n++; continue; }
  await chip.click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${out}/${String(n).padStart(2, '0')}-${k.split(' ')[0].normalize('NFD').replace(/[^\w]/g, '').toLowerCase()}.png` });
  n++;
}
console.log(JSON.stringify({ errors }));
await browser.close();
