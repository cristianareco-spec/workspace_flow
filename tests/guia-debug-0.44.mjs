/** Refaz os prints do guia do Debug (0.44): a loja de exemplo inteira, com o que está quebrado, e a API dela ligada.
 * O exemplo é o de public/debug-exemplo. Precisa do build em 4173 ou em BASE.
 *   BASE=http://localhost:4173 node tests/guia-debug-0.44.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), pasta = process.argv[2] || 'public/guia';
const nav = await chromium.launch(), { p } = await abrirTela(nav, { onde: '/debug?s=exemplo', w: 1600, h: 950 }); p.setDefaultTimeout(60_000);
await p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista, .fr-exemplo { display: none !important }' });
const faixa = p.locator('.dg-faixa'), painel = p.locator('.dg-painel'), foto = async (nome) => { await p.locator('.dg-quadro').evaluate(async (x) => { await Promise.all([...x.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined))); }); await p.mouse.move(800, 20); await espera(1200); await p.screenshot({ path: `${pasta}/${nome}.png` }); };
await faixa.getByRole('button', { name: 'Caçar de novo' }).waitFor(); await foto('debug');
await p.getByRole('button', { name: 'Ligar a API' }).first().click(); const folha = p.getByRole('dialog', { name: 'Ligar a API' }); await folha.getByRole('button', { name: 'Ligar e conferir' }).click(); await folha.waitFor({ state: 'detached' });
await faixa.getByText(/11 chamadas vistas/).waitFor(); await painel.getByRole('tab', { name: /^APIs/ }).click(); await foto('debug-api');
await nav.close(); console.log('guia-debug: ok');
