// Prints do guia do Puxar o fio e da história do quadro (0.43): public/guia/puxar-fio.png e historia-quadro.png.
// Uso: npx vite --port 5174 e depois node tests/guia-puxar-fio-0.43.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.env.VITE_URL ?? 'http://localhost:5174', guia = (n) => fileURLToPath(new URL(`../public/guia/${n}.png`, import.meta.url));
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1600, height: 950 }, reducedMotion: 'reduce' }), p = await c.newPage(); c.setDefaultTimeout(15000);
await p.goto(url); await p.waitForSelector('.abertura', { state: 'detached' }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const d = p.getByRole('dialog', { name: 'Novo espaço' });
await d.getByRole('button', { name: /Dev e software/ }).first().click(); await d.getByRole('button', { name: /^Começar com .*(web)/i }).first().click();
await p.waitForSelector('.react-flow__node'); await p.waitForTimeout(5000); // o aviso de quadro criado sai sozinho
const no = (t) => p.locator('.react-flow__node').filter({ hasText: t }).first(), clica = (t) => no(t).click({ position: { x: 12, y: 12 } });
await clica('Usuário'); await p.keyboard.press('Shift+F'); await p.waitForSelector('.pf-ficha'); await clica('Banco de dados'); await p.waitForTimeout(900);
await p.screenshot({ path: guia('puxar-fio') });
await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForSelector('.pf-ficha', { state: 'detached' });
await p.getByRole('button', { name: 'Apresentar' }).first().click(); await p.waitForSelector('.pf-conta'); for (let k = 0; k < 4; k++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); }
await p.waitForTimeout(700); await p.screenshot({ path: guia('historia-quadro') }); await b.close(); console.log('prints ok');
