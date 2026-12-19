// Teste do modo desenvolvedor (0.13): com o servidor do Vite (npm run dev), entrega um projeto já lido
// (JSON de electron/devmap.cjs scan) e fotografa o mapa desenhado.
// Uso: node -e "..scan..> scan.json" && npx vite --port 5179 & node tests/devmode-0.13.mjs scan.json saida.png
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , scanFile, out] = process.argv;
const base = process.env.BASE || 'http://localhost:5179';
const scan = JSON.parse(fs.readFileSync(scanFile, 'utf8'));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript((s) => { window.__tramaScan = s; }, scan);
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.waitForTimeout(900);
await page.mouse.click(700, 250); await page.keyboard.press('m');
await page.waitForTimeout(500);
await page.locator('.tpl-cats button', { hasText: 'Dev e produto' }).first().click();
await page.getByRole('button', { name: 'Mapear projeto de código de uma pasta' }).click();
await page.waitForTimeout(1200);
await page.keyboard.press('Shift+1');
await page.waitForTimeout(800);
await page.keyboard.press('Escape'); await page.mouse.click(1560, 140); await page.mouse.move(1590, 990); await page.waitForTimeout(400);
await page.screenshot({ path: out });
console.log(JSON.stringify({ errors, nodes: await page.locator('.react-flow__node').count(), edges: await page.locator('.react-flow__edge').count() }));
await browser.close();
