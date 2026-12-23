// Teste 0.17: painel Conversas, card Base do Notion (tabela, quadro, detalhe) e acabamento dos cards.
// Uso: npm run build && npx vite preview --port 4173 & node tests/conversas-0.17.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/web\.whatsapp|telegram|slack|Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.locator('.react-flow__pane').waitFor();
// 2. Modelo com base do Notion. A tecla só vale depois que o quadro começa a ouvir, e com a máquina ocupada isso passa de qualquer espera fixa.
const modelos = page.locator('.tpl-cats');
for (let i = 0; i < 12 && !(await modelos.isVisible()); i++) { await page.mouse.click(700, 250); await page.keyboard.press('m'); await modelos.waitFor({ timeout: 2500 }).catch(() => {}); }
await page.locator('.tpl-cats button', { hasText: 'Gestão de projetos' }).first().click();
await page.getByRole('button', { name: 'Inserir modelo Gestão de condomínio' }).first().click();
await page.waitForTimeout(900);
await page.keyboard.press('Escape');
// 1. Painel Conversas
await page.getByRole('button', { name: /Conversas/ }).first().click();
await page.waitForTimeout(700);
const panel = await page.locator('.cv-com.on').count();
await page.screenshot({ path: `${out}/c1-whatsapp.png` });
await page.getByRole('button', { name: 'Slack', exact: true }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/c2-slack.png` });
await page.keyboard.press('Control+Shift+M');
await page.waitForTimeout(600);
const closed = await page.locator('.cv-com.on').count();
const nt = page.locator('.nt-box').first();
await nt.scrollIntoViewIfNeeded();
const b = await nt.boundingBox();
await page.evaluate(() => document.querySelector('.react-flow__node:has(.nt-box)')?.scrollIntoView());
// Aproxima a base do Notion
await page.locator('.react-flow__node:has(.nt-box)').click({ position: { x: 40, y: 12 } });
await page.keyboard.press('Shift+2');
await page.waitForTimeout(800);
await page.locator('.nt-seg button', { hasText: 'Tabela' }).click();
await page.waitForTimeout(500);
await page.locator('.nt-tabela tbody tr').nth(1).click();
await page.waitForTimeout(700);
const detail = await page.locator('.nt-detail').count();
await page.screenshot({ path: `${out}/c3-notion-tabela.png` });
await page.locator('.nt-detail .nt-ico').click();
await page.locator('.nt-seg button', { hasText: 'Quadro' }).click();
await page.locator('.nt-search input').fill('portão');
await page.waitForTimeout(600);
const found = await page.locator('.nt-card').count();
await page.locator('.nt-search input').fill('');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/c4-notion-quadro.png` });
// Trazer para o quadro
const before = await page.locator('.react-flow__node').count();
await page.getByRole('button', { name: 'Trazer para o quadro' }).click();
await page.waitForTimeout(800);
const after = await page.locator('.react-flow__node').count();
await page.keyboard.press('Shift+1');
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/c5-trazidos.png` });
console.log(JSON.stringify({ errors, panel, closed, detail, found, trazidos: after - before, box: !!b }));
await browser.close();
if (errors.length || panel !== 1 || closed !== 0 || detail !== 1 || found < 1 || after <= before || !b) process.exit(1);
