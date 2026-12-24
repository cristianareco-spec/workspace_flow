// Print do Guia: cartão "Navegador do Trama como padrão" em Ajustes → Contas conectadas.
// Uso: npm run build && npx vite preview --port 4173 & node tests/guia-navegador.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const { abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const montar = () => {
  const t = window.trama, de = (v) => () => Promise.resolve(v);
  t.accounts.status = de({ google: true, microsoft: true }); t.browser.makeDefault = de('settings');
};
const browser = await chromium.launch();
const tela = await abrirTela(browser, { montar, onde: '/ajustes?secao=contas', w: 1440, h: 860 }), page = tela.p, errors = tela.erros;
await page.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });
await page.getByRole('button', { name: 'Tornar padrão' }).click(); await page.waitForTimeout(400);
const msg = await page.getByText('Definir padrão').count();
await page.screenshot({ path: (process.argv[2] || 'public/guia') + '/navegador.png' });
await page.evaluate(() => { history.pushState({}, '', '/ajuda#navegador-padrao'); dispatchEvent(new PopStateEvent('popstate')); }); await page.waitForTimeout(900);
const guia = await page.getByText('Navegador confiável e padrão').count();
console.log(JSON.stringify({ errors, msg, guia }));
await browser.close();
if (errors.length || !msg || !guia) process.exit(1);
