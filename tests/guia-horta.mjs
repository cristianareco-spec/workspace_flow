// Prints do Guia para a 0.12 (canteiros, estruturas da horta e mapa do sítio).
// Uso: npm run build && npx vite preview --port 4173 & node tests/guia-horta.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4173';
const out = process.argv[2] || 'public/guia';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const model = async (name) => {
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
  await page.waitForTimeout(700);
  await page.mouse.click(700, 250); await page.keyboard.press('m');
  await page.waitForTimeout(300);
  await page.locator('.tpl-cats button', { hasText: 'Horta e sítio' }).first().click();
  await page.getByRole('button', { name: `Inserir modelo ${name}` }).first().click();
  const rec = page.getByRole('button', { name: 'Recolher painel' });
  if (await rec.count()) await rec.first().click();
  await page.mouse.click(1240, 120);
  await page.waitForTimeout(5200);
  await page.keyboard.press('Shift+1');
  await page.waitForTimeout(1200);
};
await model('Vaso certo para cada planta');
await page.screenshot({ path: `${out}/canteiros.png` });
await model('Sítio autossuficiente');
await page.screenshot({ path: `${out}/sitio.png` });
await model('Horta urbana 2,4 × 2,4 m');
await page.getByRole('button', { name: 'Abrir em 3D' }).first().click();
await page.waitForTimeout(4000);
await page.screenshot({ path: `${out}/estruturas-sitio.png` });
await browser.close();
