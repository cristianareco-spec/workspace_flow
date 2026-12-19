// Teste 0.17: gráfico sem dados (estado vazio), fonte "Do quadro" ligada à base do Notion, rosca e avisos na tela.
// Uso: npm run build && npx vite preview --port 4173 & node tests/graficos-avisos-0.17.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.waitForTimeout(700);
await page.mouse.click(700, 250); await page.keyboard.press('m');
await page.waitForTimeout(400);
await page.locator('.tpl-cats button', { hasText: 'Gestão de projetos' }).first().click();
await page.getByRole('button', { name: 'Inserir modelo Gestão de condomínio' }).first().click();
await page.waitForTimeout(900);
await page.keyboard.press('Escape');
// Base do Notion em foco; arrasta da alça direita para o vazio e cria uma rosca.
const nt = page.locator('.react-flow__node:has(.nt-box)').first();
await nt.click({ position: { x: 40, y: 12 } });
await page.keyboard.press('Shift+2');
await page.waitForTimeout(700);
await page.keyboard.press('Control+Minus'); await page.keyboard.press('Control+Minus');
await page.waitForTimeout(500);
const bb = await nt.boundingBox();
await nt.click({ position: { x: 40, y: 12 } });
await page.waitForTimeout(300);
// O "+" que aparece à direita do elemento selecionado abre o menu de criar.
await page.mouse.click(bb.x + bb.width + 26, bb.y + bb.height / 2);
await page.waitForTimeout(500);
const menu = await page.locator('.qmenu').count();
if (!menu) await page.screenshot({ path: `${out}/g0-debug.png` });
await page.locator('.qmenu button', { hasText: 'Rosca (partes do todo)' }).click();
await page.waitForTimeout(800);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
const empty = await page.locator('.wg-rosca .wg-empty').count();
await page.screenshot({ path: `${out}/g1-vazio.png` });
// Conectar dados → painel → Do quadro
await page.locator('.wg-rosca .wg-empty button', { hasText: 'Conectar dados' }).click();
await page.waitForTimeout(500);
await page.locator('.ds-chip', { hasText: 'Do quadro' }).click();
await page.waitForTimeout(800);
const origem = await page.locator('select[aria-label="Origem dos dados"]').inputValue().catch(() => '');
const fatias = await page.locator('.wg-rosca .wg-donut-it').count();
const dadosEdge = await page.locator('.react-flow, .react-flow__edgelabel-renderer').evaluateAll((els) => els.some((e) => e.textContent.includes('DADOS')) ? 1 : 0);
await page.screenshot({ path: `${out}/g2-do-quadro.png` });
// Avisos: um de mensagem (exemplo) e um de deploy
await page.evaluate(() => { location.hash = ''; });
await page.goto(base + '/ajustes?secao=avisos');
await page.waitForTimeout(600);
await page.getByRole('button', { name: 'Ver um aviso de exemplo' }).click();
await page.waitForTimeout(900);
const avisos = await page.locator('.av-card').count();
await page.screenshot({ path: `${out}/g3-aviso.png` });
await page.locator('.av-x').first().click();
await page.waitForTimeout(500);
const depois = await page.locator('.av-card').count();
console.log(JSON.stringify({ errors, menu, empty, origem, fatias, dadosEdge, avisos, depois }));
await browser.close();
