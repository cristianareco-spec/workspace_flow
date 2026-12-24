/** Refaz o print do guia das Telas do projeto (0.43): a aba Telas da loja de exemplo, com um cartão por tela, a miniatura de
 * cada uma e o fio entre a tela e as que ela abre. Precisa do build em 4173 ou em BASE.
 *   BASE=http://localhost:4173 node tests/guia-telas-projeto-0.43.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), pasta = process.argv[2] || 'public/guia';
const nav = await chromium.launch(), { p } = await abrirTela(nav, { onde: '/frota?dentro=p:exemplo&ver=telas', w: 1600, h: 950 }); p.setDefaultTimeout(15000);
await p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });
await p.locator('.tq-card').nth(4).waitFor();
// as miniaturas são páginas de verdade: espera todas terem carregado antes da foto
await p.waitForFunction(() => { const f = [...document.querySelectorAll('.tq-card iframe')]; return f.length >= 5 && f.every((x) => { try { return x.contentDocument?.readyState === 'complete' && !!x.contentDocument.body?.childElementCount; } catch { return true; } }); });
await p.mouse.move(800, 24); await espera(1200);
await p.screenshot({ path: `${pasta}/telas-projeto.png` }); await nav.close(); console.log('guia-telas-projeto: ok');
