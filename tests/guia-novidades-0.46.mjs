/** Refaz o print do guia das Novidades do repositório (0.46), com o projeto de exemplo da versão web. Precisa do build em 4173 ou em BASE.
 *   BASE=http://localhost:4173 node tests/guia-novidades-0.46.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs'), pasta = process.argv[2] || 'public/guia', nav = await chromium.launch();
const { p } = await abrirTela(nav, { onde: '/frota?dentro=p:exemplo&ver=telas', w: 1600, h: 950 }); await p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista, .fr-exemplo { display: none !important }' });
await p.locator('.nvd').click(); await p.locator('.nvd-pop .nvd-telas li').first().waitFor(); await p.mouse.move(900, 20); await espera(1500); await p.screenshot({ path: `${pasta}/novidades-repositorio.png` }); await nav.close();
