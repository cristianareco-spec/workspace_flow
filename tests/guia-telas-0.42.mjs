/** Refaz o print do guia do Editor de telas (0.42): um cartão escolhido, o painel de ajustes e o fio até a linha do código. Precisa do build em 4173 ou em BASE.
 *   BASE=http://localhost:4173 node tests/guia-telas-0.42.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), pasta = process.argv[2] || 'public/guia';
const nav = await chromium.launch(), { p } = await abrirTela(nav, { onde: 'workspace', w: 1600, h: 950 }); p.setDefaultTimeout(9000);
await p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });
await p.locator('.tt-projeto').getByRole('button', { name: 'Telas' }).click(); await p.locator('.tl-web').waitFor(); await p.locator('.tl-espera').waitFor({ state: 'detached' }); await espera(600);
const b = await p.frameLocator('.tl-web').locator('.cartao').nth(1).boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height - 6); await p.locator('.tp').waitFor(); await espera(500);
const mais = p.locator('.jn').getByRole('button', { name: 'Aumentar: Espaço por dentro' }); await mais.click(); await espera(250); await mais.click();
await p.locator('.tl-fio.mudou.v').waitFor(); await p.mouse.move(800, 24); await espera(900);
await p.screenshot({ path: `${pasta}/editor-telas.png` }); await nav.close(); console.log('guia-telas: ok');
