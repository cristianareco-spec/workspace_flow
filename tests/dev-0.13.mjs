// Teste visual dos modelos de dev (0.13): insere cada modelo de "Dev e produto" e fotografa o quadro.
// Uso: npm run build && npx vite preview --port 4173 & node tests/dev-0.13.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const names = (process.env.NAMES || 'Cadastro por papel de usuário|Fluxo de telas do app (wireframe)|UX de player de música (escuro)|Fluxo de desafio com passos numerados|Arquitetura de informação (app de vídeos)|Tokens de design com alias por marca|Linhagem de dados em raias|Pipeline de agentes de IA|Mapa de estudo (roadmap de JavaScript)').split('|');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let i = 1;
for (const name of names) {
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
  await page.waitForTimeout(700);
  await page.mouse.click(700, 250); await page.keyboard.press('m');
  await page.waitForTimeout(400);
  const c = page.locator('.tpl-cats button', { hasText: process.env.CAT || 'Dev e produto' }).first();
  if (await c.count()) { await c.click(); await page.waitForTimeout(300); }
  const it = page.getByRole('button', { name: `Inserir modelo ${name}` }).first();
  if (!(await it.count())) { errors.push('sem modelo ' + name); i++; continue; }
  await it.click();
  await page.waitForTimeout(900);
  await page.keyboard.press('Shift+1');
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape'); await page.mouse.move(1590, 990); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/d${String(i).padStart(2, '0')}.png` });
  i++;
}
console.log(JSON.stringify({ errors }));
await browser.close();
