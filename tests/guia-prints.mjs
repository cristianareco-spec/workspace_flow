// Gera os prints do Guia de uso (public/guia/*.png) com o app de desktop simulado.
// Uso: npm run build && npx vite preview --port 4173 & node tests/guia-prints.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4173';
const out = process.argv[2] || 'public/guia';

// Ponte do Electron simulada: só o necessário para as telas aparecerem como no app.
const mock = () => {
  const values = {
    'state.load': null,
    'ai.status': { anthropic: false, openai: false, gemini: false, encrypted: true },
    'accounts.status': { google: true, microsoft: true, notion: false, trello: false, atlassian: false, figma: false, miro: false, airtable: false },
    'agents.status': [
      { id: 'claude', name: 'Claude (Claude Code)', installed: true, loggedIn: true, version: '2.1.352 (Claude Code)' },
      { id: 'codex', name: 'ChatGPT (Codex)', installed: true, loggedIn: false, version: 'codex-cli 0.179.0' },
      { id: 'gemini', name: 'Gemini (Gemini CLI)', installed: false, loggedIn: false },
    ],
    'agents.mcpList': [{ name: 'stitch', url: 'https://stitch.googleapis.com/mcp', headers: { 'X-Goog-Api-Key': '••••' }, on: true }],
    'app.info': { version: '0.11.0', data: 'C:\\Users\\voce\\AppData\\Roaming\\Trama', files: '', packaged: true, mcp: { command: 'Trama.exe', args: [], env: {} } },
    'backup.list': [],
  };
  const make = (path) => new Proxy(function () {}, {
    get(_t, k) {
      if (k === 'then') return undefined;
      if (path === '' && k === 'desktop') return true;
      if (path === '' && k === 'platform') return 'win32';
      return make(path ? `${path}.${String(k)}` : String(k));
    },
    apply() {
      const last = path.split('.').pop();
      if (path === 'state.load') return null;
      if (/^on[A-Z]/.test(last)) return () => {};
      return Promise.resolve(path in values ? values[path] : null);
    },
  });
  window.trama = make('');
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
await page.addInitScript(mock);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });

await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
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
for (const [sec, name] of [['contas', 'contas'], ['conta', 'minha-ia'], ['mcpx', 'mcp']]) {
  await page.goto(`${base}/ajustes?secao=${sec}`); await page.waitForTimeout(700);
  await shot(name);
}
await page.goto(`${base}/ajuda#arquivos`); await page.waitForTimeout(600);
await page.screenshot({ path: `${process.argv[3] || out}/../guia-tela.png` });
console.log(JSON.stringify({ errors }));
await browser.close();
