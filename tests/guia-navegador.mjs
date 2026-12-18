// Print do Guia: cartão "Navegador do Trama como padrão" em Ajustes → Contas conectadas.
// Uso: npm run build && npx vite preview --port 4173 & node tests/guia-navegador.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4173';
const mock = () => {
  const values = { 'state.load': null, 'accounts.status': { google: true, microsoft: true }, 'browser.makeDefault': 'settings', 'app.info': { version: '0.12.1', packaged: true } };
  const make = (path) => new Proxy(function () {}, {
    get(_t, k) {
      if (k === 'then') return undefined;
      if (path === '' && k === 'desktop') return true;
      if (path === '' && k === 'platform') return 'win32';
      return make(path ? `${path}.${String(k)}` : String(k));
    },
    apply() {
      const last = path.split('.').pop();
      if (/^on[A-Z]/.test(last)) return () => {};
      return Promise.resolve(path in values ? values[path] : null);
    },
  });
  window.trama = make('');
};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
await page.addInitScript(mock);
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(base + '/ajustes?secao=contas'); await page.waitForTimeout(700);
await page.getByRole('button', { name: 'Tornar padrão' }).click(); await page.waitForTimeout(400);
const msg = await page.getByText('Definir padrão').count();
await page.screenshot({ path: (process.argv[2] || 'public/guia') + '/navegador.png' });
await page.goto(base + '/ajuda#navegador-padrao'); await page.waitForTimeout(600);
const guia = await page.getByText('Navegador confiável e padrão').count();
console.log(JSON.stringify({ errors, msg, guia }));
await browser.close();
if (errors.length || !msg || !guia) process.exit(1);
