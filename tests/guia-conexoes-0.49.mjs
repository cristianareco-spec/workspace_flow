/** Print do guia para as Conexões da IA (0.49): npm run build && npx vite preview --port 4173 & node tests/guia-conexoes-0.49.mjs [pasta] */
import { createRequire } from 'node:module';
const { chromium, espera } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const out = process.argv[2] || 'public/guia', nav = await chromium.launch(), p = await (await nav.newContext({ viewport: { width: 1600, height: 950 }, locale: 'pt-BR' })).newPage(), erros = []; p.on('pageerror', (e) => erros.push(e.message));
await p.goto(process.env.BASE ?? 'http://localhost:4173'); await p.addStyleTag({ content: '.bv-lista { display: none !important }' }); await p.getByRole('button', { name: 'Integrações' }).first().click(); await p.getByRole('tab', { name: 'Conexões da IA' }).click(); await p.locator('[data-cx=vercel]').click(); await p.locator('.cx-jan').waitFor(); await espera(5000);
await p.screenshot({ path: `${out}/conexoes-ia.png` }); console.log('print das Conexões da IA', JSON.stringify(erros)); await nav.close(); if (erros.length) process.exit(1);
