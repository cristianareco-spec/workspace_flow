/** Prints do guia para o menu "Criar aqui" (0.41): npm run build && npx vite preview --port 4173 & node tests/guia-criar-0.41.mjs [pasta] */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const out = process.argv[2] || 'public/guia', nav = await chromium.launch(), t = await abrirTela(nav, { onde: '/', w: 1600, h: 950 }), { p } = t;
await p.addStyleTag({ content: '.bv-lista { display: none !important }' });
await p.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await espera(800);
const etapa = async (x, y, nome) => { await p.keyboard.press('e'); await p.mouse.click(x, y); await espera(300); await p.keyboard.type(nome); await p.keyboard.press('Escape'); await espera(250); await p.keyboard.press('Escape'); };
await etapa(430, 250, 'Receber o pedido'); await p.mouse.click(900, 700); await p.locator('.react-flow__node').first().click(); await espera(300);
await p.locator('.spawn-btn').nth(1).click(); await p.locator('.qmenu').waitFor(); await espera(4500); // espera o aviso "Criado" sair
await p.locator('.mcr-lista [data-g="continua"] .qm-i').nth(1).hover(); await espera(500); await p.screenshot({ path: `${out}/menu-criar.png` });
await p.keyboard.press('Escape'); await espera(200); await p.mouse.click(900, 700); await p.keyboard.press('?'); await espera(500); await p.screenshot({ path: `${out}/atalhos.png` }); await p.keyboard.press('Escape'); await t.fecha();
// janela menor: 1000 px de largura ampliada para o tamanho dos outros prints
const u = await abrirTela(nav, { onde: '/', w: 1000, h: 594, deviceScaleFactor: 1.6 }), q = u.p; await q.addStyleTag({ content: '.bv-lista { display: none !important }' });
await q.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await q.getByRole('button', { name: 'Começar em branco' }).click(); await espera(800); await q.getByRole('button', { name: 'Mais ferramentas' }).click(); await espera(350); await q.screenshot({ path: `${out}/barra-mais.png` });
console.log('prints do menu Criar aqui', JSON.stringify([...t.erros, ...u.erros])); await u.fecha(); await nav.close();
