// Entrar (login local), equipe e papel Leitor. Simula o app de desktop (window.trama) para o primeiro uso.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4173';
const out = process.env.OUT || 'shots';
const mock = () => {
  const make = (path) => new Proxy(function () {}, {
    get(_t, k) { if (k === 'then') return undefined; if (path === '' && k === 'desktop') return true; if (path === '' && k === 'platform') return 'win32'; return make(path ? `${path}.${String(k)}` : String(k)); },
    apply(_t, _this, _a) { const last = path.split('.').pop(); if (/^on[A-Z]/.test(last)) return () => {}; if (path === 'state.load') return null; if (/\.(write|resize|save)$/.test(path)) return undefined; return Promise.resolve(null); },
  });
  window.trama = make('');
};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF || 1) });
await page.addInitScript(mock);
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(base + '/');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/e01-primeiro-uso.png` });
await page.getByPlaceholder('Como você quer ser chamado').fill('Cristian');
await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click();
await page.waitForTimeout(900);
const integrar = await page.locator('.itg').count(); // 0.18: integrações abrem sozinhas no primeiro acesso do app
await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click().catch(() => {});
await page.waitForTimeout(800);
await page.goto(base + '/#/pessoas').catch(() => {});
await page.evaluate(() => { history.pushState({}, '', '/pessoas'); dispatchEvent(new PopStateEvent('popstate')); });
await page.waitForTimeout(600);
for (const n of ['Ana', 'Bruno']) { await page.getByPlaceholder('Nome da pessoa').fill(n); await page.getByRole('button', { name: 'Adicionar' }).click(); await page.waitForTimeout(200); }
await page.getByLabel('Papel de Bruno').selectOption('leitor');
await page.getByRole('button', { name: 'Criar PIN' }).first().click();
await page.getByLabel('Novo PIN').fill('1234'); await page.getByRole('button', { name: 'Salvar' }).click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/e02-equipe.png` });
await page.getByRole('button', { name: 'Sair' }).click(); await page.waitForTimeout(600);
await page.getByRole('button', { name: 'Entrar como Cristian' }).click(); await page.waitForTimeout(300);
await page.getByLabel('PIN').fill('9999'); await page.getByRole('button', { name: 'Entrar', exact: true }).click(); await page.waitForTimeout(1200);
const errMsg = await page.locator('.login-err').textContent().catch(() => '');
await page.screenshot({ path: `${out}/e03-entrar-pin.png` });
await page.getByRole('button', { name: 'Entrar como Bruno' }).click(); await page.waitForTimeout(800);
const name = await page.locator('.avatar, [title*="Bruno"]').first().getAttribute('title').catch(() => '');
await page.getByRole('link', { name: 'Espaços' }).click(); await page.waitForTimeout(500);
const novo = await page.getByRole('button', { name: 'Novo espaço', exact: true }).count();
await page.locator('a[href*="/espacos/"]').first().click();
await page.waitForTimeout(1500);
const ro = await page.locator('.ro-banner').count();
await page.screenshot({ path: `${out}/e04-leitor.png` });
console.log(JSON.stringify({ errors, errMsg, name, ro, novo }));
await browser.close();
