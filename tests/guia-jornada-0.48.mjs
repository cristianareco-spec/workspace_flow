/** Print do guia para a Jornada (0.48): npm run build && npx vite preview --port 4173 & node tests/guia-jornada-0.48.mjs [pasta] */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const out = process.argv[2] || 'public/guia', nav = await chromium.launch(), t = await abrirTela(nav, { onde: '/', w: 1600, h: 950 }), { p } = t;
await p.addStyleTag({ content: '.bv-lista { display: none !important }' });
await p.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await espera(800);
await p.getByRole('button', { name: /Modelos/ }).first().click(); await espera(700); await p.getByRole('button', { name: 'Processos' }).first().click().catch(() => {}); await espera(400);
await p.getByText(/atendimento de um pedido|pedido, do|jornada do pedido/i).first().click(); await espera(600);
const usar = p.getByRole('button', { name: /^(Usar|Colocar|Inserir)/ }).first(); if (await usar.count()) await usar.click();
await p.locator('.jn-desenho svg').first().waitFor(); await espera(5000); await p.getByRole('button', { name: 'Recolher painel' }).click(); await espera(500); await p.keyboard.press('Shift+1').catch(() => {}); await espera(700);
await p.locator('[data-peca^="passo:"]').nth(2).click(); await espera(500);
await p.screenshot({ path: `${out}/jornada.png` }); console.log('print da Jornada', JSON.stringify(t.erros)); await t.fecha(); await nav.close(); if (t.erros.length) process.exit(1);
