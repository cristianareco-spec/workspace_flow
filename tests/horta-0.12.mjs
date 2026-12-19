// Teste visual dos modelos "Horta e sítio" (0.12): insere cada modelo e fotografa o quadro.
// Uso: npm run build && npx vite preview --port 4173 & node tests/horta-0.12.mjs [pasta-de-saida]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const names = (process.env.NAMES || 'Horta urbana 2,4 × 2,4 m|Sítio autossuficiente|Verduras que rebrotam|Vaso certo para cada planta|Tipos de treliça|Quanto tempo até colher|Casa com pátio interno|Oficina com área coberta|16 legumes para espaço pequeno').split('|');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(base + '/');
let i = 1;
for (const name of names) {
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
  await page.waitForTimeout(700);
  await page.mouse.click(700, 250); await page.keyboard.press('m');
  await page.waitForTimeout(400);
  const cat = page.locator('.tpl-cats button', { hasText: 'Horta e sítio' }).first();
  if (await cat.count()) { await cat.click(); await page.waitForTimeout(300); }
  if (i === 1) await page.screenshot({ path: `${out}/h00-galeria.png` });
  const it = page.getByRole('button', { name: `Inserir modelo ${name}` }).first();
  if (!(await it.count())) { errors.push('sem modelo ' + name); i++; continue; }
  await it.click();
  await page.waitForTimeout(1200);
  await page.keyboard.press('Shift+1');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/h${String(i).padStart(2, '0')}.png` });
  i++;
}
console.log(JSON.stringify({ errors }));
await browser.close();
