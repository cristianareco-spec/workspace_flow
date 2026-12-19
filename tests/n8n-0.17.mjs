// Teste 0.17: automações n8n. Cola um fluxo do n8n (JSON) e vira passos ligados; seleciona um passo
// (barra Enviar/Copiar), copia de volta para o formato do n8n e confere a ida e volta; card do n8n.
// Uso: npm run build && npx vite preview --port 4173 & node tests/n8n-0.17.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF || 1), permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
const WF = {
  name: 'Lead do site → planilha → WhatsApp',
  nodes: [
    { id: 'a', name: 'Novo lead', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [0, 300], parameters: { httpMethod: 'POST', path: 'lead' }, webhookId: 'w1' },
    { id: 'b', name: 'Tem telefone?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [220, 300], parameters: {} },
    { id: 'c', name: 'Salvar na planilha', type: 'n8n-nodes-base.googleSheets', typeVersion: 4.5, position: [440, 200], parameters: { operation: 'append' } },
    { id: 'd', name: 'Boas-vindas no WhatsApp', type: 'n8n-nodes-base.whatsApp', typeVersion: 1, position: [660, 200], parameters: { operation: 'send', textBody: 'Oi {{ $json.nome }}! Recebemos seu contato.' } },
    { id: 'e', name: 'Avisar no Slack', type: 'n8n-nodes-base.slack', typeVersion: 2.3, position: [440, 420], parameters: { text: 'Lead sem telefone' } },
    { id: 'f', name: 'Nota', type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position: [0, 0], parameters: { content: 'ignorar' } },
  ],
  connections: {
    'Novo lead': { main: [[{ node: 'Tem telefone?', type: 'main', index: 0 }]] },
    'Tem telefone?': { main: [[{ node: 'Salvar na planilha', type: 'main', index: 0 }], [{ node: 'Avisar no Slack', type: 'main', index: 0 }]] },
    'Salvar na planilha': { main: [[{ node: 'Boas-vindas no WhatsApp', type: 'main', index: 0 }]] },
  },
};
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.waitForTimeout(700);
await page.mouse.move(420, 260);
await page.evaluate((t) => { const dt = new DataTransfer(); dt.setData('text/plain', t); window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); }, JSON.stringify(WF));
await page.waitForTimeout(900);
const passos = await page.locator('.au-step').count();
const edges = await page.locator('.react-flow__edge').count();
const naoLabel = await page.locator('.react-flow').evaluate((e) => e.textContent.includes('Não'));
await page.locator('.au-step', { hasText: 'Boas-vindas no WhatsApp' }).click();
await page.waitForTimeout(400);
const bar = await page.locator('.au-bar').count();
await page.screenshot({ path: `${out}/n1-passos.png` });
await page.locator('.au-bar button', { hasText: 'Copiar' }).click();
await page.waitForTimeout(500);
const clip = await page.evaluate(() => navigator.clipboard.readText());
let back = {};
try { back = JSON.parse(clip); } catch { /* */ }
const ida = { nodes: back.nodes?.length, ifNao: back.connections?.['Tem telefone?']?.main?.[1]?.[0]?.node, wa: back.nodes?.find((n) => n.type === 'n8n-nodes-base.whatsApp')?.parameters?.textBody };
// Editar o passo
await page.locator('.au-step', { hasText: 'Boas-vindas no WhatsApp' }).dblclick();
await page.waitForTimeout(400);
const editor = await page.locator('.au-edit').count();
await page.screenshot({ path: `${out}/n2-editar.png` });
await page.keyboard.press('Escape');
// Card do n8n pelo menu +
await page.locator('.au-step', { hasText: 'Avisar no Slack' }).click();
const bb = await page.locator('.react-flow__node:has(.au-step:has-text("Avisar no Slack"))').boundingBox();
await page.mouse.click(bb.x + bb.width + 26, bb.y + bb.height / 2);
await page.waitForTimeout(500);
const grupo = await page.locator('.qmenu-h', { hasText: 'Automação' }).count();
await page.screenshot({ path: `${out}/n3-menu.png` });
await page.locator('.qmenu button', { hasText: 'Automação do n8n (card)' }).click();
await page.waitForTimeout(700);
await page.keyboard.press('Escape');
const card = await page.locator('.au-box').count();
await page.screenshot({ path: `${out}/n4-card.png` });
console.log(JSON.stringify({ errors, passos, edges, naoLabel, bar, ida, editor, grupo, card }));
await browser.close();
