// Barra de ferramentas em janela estreita (0.23): menu "Mais ferramentas" guarda o que não é ferramenta de desenho.
// Uso: npm run build && npx vite preview --port 4173 & node tests/barra-0.23.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1000, height: 600 } });
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await page.goto('http://localhost:4173/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(800);
const barra = page.locator('.cv-tools > .float').last();
const cabe = async () => { const r = await barra.boundingBox(); const vw = page.viewportSize().width; return r.x >= 0 && r.x + r.width <= vw; };
const mais = page.getByRole('button', { name: 'Mais ferramentas' });
ok(await mais.count() === 1, 'janela estreita: faltou o botão Mais ferramentas');
ok(await page.getByRole('button', { name: 'Modelos prontos' }).count() === 0, 'janela estreita: Modelos devia estar dentro do menu');
ok(await cabe(), 'janela estreita: a barra não cabe inteira');
ok(await page.getByRole('button', { name: 'Selecionar' }).first().isVisible(), 'janela estreita: sumiu a ferramenta Selecionar');
ok(/Claude/.test(await barra.innerText()), 'em 1000 px o botão Claude devia manter o nome');
await mais.click(); await page.waitForTimeout(250);
const itens = await page.locator('.tb-menu [role="menuitem"]').allInnerTexts();
ok(itens.length >= 7, 'o menu devia ter pelo menos 7 itens: ' + itens.length);
ok(itens.some((t) => /Exportar imagem/.test(t)) && itens.some((t) => /Atalhos do teclado/.test(t)), 'faltam itens no menu');
const m = await page.locator('.tb-menu').boundingBox();
ok(m.y >= 0 && m.x >= 0 && m.x + m.width <= 1000, 'o menu saiu da tela');
await page.screenshot({ path: 'shots/barra-mais.png' });
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
await mais.click(); await page.waitForTimeout(200);
await page.locator('.tb-menu [role="menuitem"]', { hasText: 'Modelos prontos' }).click(); await page.waitForTimeout(500);
ok(await page.locator('.tb-menu').count() === 0, 'o menu não fechou depois de escolher');
ok(await page.getByRole('dialog').count() >= 1, 'Modelos prontos não abriu pelo menu');
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// clicar fora fecha
await mais.click(); await page.waitForTimeout(200); await page.mouse.click(500, 150); await page.waitForTimeout(200);
ok(await page.locator('.tb-menu').count() === 0, 'clicar fora não fechou o menu');
// bem estreita: ainda cabe
await page.setViewportSize({ width: 860, height: 600 }); await page.waitForTimeout(400);
ok(await cabe(), 'em 860 px a barra não cabe inteira');
// larga: volta ao normal
await page.setViewportSize({ width: 1600, height: 950 }); await page.waitForTimeout(400);
ok(await mais.count() === 0, 'janela larga: o botão Mais ferramentas devia sumir');
ok(await page.getByRole('button', { name: 'Modelos prontos' }).count() === 1, 'janela larga: Modelos devia voltar para a barra');
await b.close();
if (erros.length) { console.log('FALHAS:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('barra-0.23: sem erros');
