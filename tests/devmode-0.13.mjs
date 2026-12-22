// Teste do modo desenvolvedor (0.13): com o servidor do Vite (npm run dev), entrega um projeto já lido
// (JSON de electron/devmap.cjs scan) e fotografa o mapa desenhado. Sem argumento, usa a loja de tests/util-projeto.mjs.
// Uso: npx vite --port 5174 & node tests/devmode-0.13.mjs [scan.json] [saida.png]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { gravarProjeto, lerProjeto } from './util-projeto.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , scanFile, out = 'shots/devmode.png'] = process.argv;
const base = process.env.BASE || process.env.VITE_URL || 'http://localhost:5174';
const scan = scanFile ? JSON.parse(fs.readFileSync(scanFile, 'utf8')) : lerProjeto(gravarProjeto());
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript((s) => { window.__tramaScan = s; }, scan);
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.locator('.react-flow__pane').waitFor(); await page.waitForTimeout(900);
await page.mouse.click(700, 250); await page.keyboard.press('m');
await page.locator('.tpl-cats').waitFor();
await page.locator('.tpl-cats button', { hasText: 'Dev e produto' }).first().click();
await page.getByRole('button', { name: 'Mapear projeto de código de uma pasta' }).click();
await page.waitForTimeout(1200);
await page.keyboard.press('Shift+1');
await page.waitForTimeout(800);
await page.keyboard.press('Escape'); await page.mouse.click(1560, 140); await page.mouse.move(1590, 990); await page.waitForTimeout(400);
await page.screenshot({ path: out });
const r = { errors, nodes: await page.locator('.react-flow__node').count(), edges: await page.locator('.react-flow__edge').count() };
console.log(JSON.stringify(r));
await browser.close();
process.exit(errors.length || r.nodes < scan.screens.length || r.edges < 1 ? 1 : 0);
