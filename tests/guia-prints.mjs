// Gera os prints do Guia de uso (public/guia/*.png) com o app de desktop simulado: criar, nota, painel, conectar, contas, minha-ia e mcp.
// Uso: npm run build && npx vite preview --port 4173 & node tests/guia-prints.mjs [pasta: public/guia]
import { createRequire } from 'node:module';
const { chromium, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const out = process.argv[2] || 'public/guia';

// O que a ponte do Electron responde além do padrão: contas ligadas, os três agentes e um servidor MCP.
const montar = () => {
  const t = window.trama, de = (v) => () => Promise.resolve(v);
  t.accounts.status = de({ google: true, microsoft: true, notion: false, trello: false, atlassian: false, figma: false, miro: false, airtable: false });
  t.agents.status = de([
    { id: 'claude', name: 'Claude (Claude Code)', installed: true, loggedIn: true, version: '2.1.352 (Claude Code)' },
    { id: 'codex', name: 'ChatGPT (Codex)', installed: true, loggedIn: false, version: 'codex-cli 0.179.0' },
    { id: 'gemini', name: 'Gemini (Gemini CLI)', installed: false, loggedIn: false },
  ]);
  t.agents.mcpList = de([{ name: 'stitch', url: 'https://stitch.googleapis.com/mcp', headers: { 'X-Goog-Api-Key': '••••' }, on: true }]);
};

const browser = await chromium.launch();
const tela = await abrirTela(browser, { montar, onde: '/', w: 1440, h: 860 }), page = tela.p, errors = tela.erros;
await page.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const ir = async (u) => { await page.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, u); await page.waitForTimeout(900); };

await page.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
await page.waitForTimeout(800);
// criar: nota recém-criada, vazia e em edição
await page.keyboard.press('n'); await page.mouse.click(560, 320); await page.waitForTimeout(500);
await shot('criar');
await page.keyboard.type('Revisar contrato com o fornecedor até sexta');
await page.mouse.click(1100, 700); await page.waitForTimeout(300);
// nota grande
await page.mouse.click(600, 340); await page.waitForTimeout(300);
const h = await page.locator('.react-flow__resize-control.bottom.right').first().boundingBox();
await page.mouse.move(h.x + 3, h.y + 3); await page.mouse.down(); await page.mouse.move(h.x + 220, h.y + 160, { steps: 8 }); await page.mouse.up();
await page.waitForTimeout(500);
await shot('nota');
// painel: forma selecionada
await page.mouse.click(1100, 700);
await page.keyboard.press('r'); await page.mouse.click(300, 620); await page.waitForTimeout(300);
await page.keyboard.type('Aprovação'); await page.mouse.click(1100, 760); await page.waitForTimeout(200);
await page.mouse.click(300, 620); await page.waitForTimeout(600);
await shot('painel');
// conectar arquivo
await page.mouse.click(1100, 760); await page.waitForTimeout(200);
await page.keyboard.press('g'); await page.waitForTimeout(700);
await shot('conectar');
await ir('/ajustes?secao=contas');
for (const [secao, name] of [['Contas conectadas', 'contas'], ['Usar minha conta de IA', 'minha-ia'], ['Servidores MCP extras', 'mcp']]) {
  await page.getByRole('button', { name: secao, exact: true }).click(); await page.mouse.move(900, 820); await page.waitForTimeout(700);
  await shot(name);
}
console.log(JSON.stringify({ errors }));
await browser.close();
if (errors.length) process.exit(1);
