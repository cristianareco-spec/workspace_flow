// Gera as três imagens do Guia do projeto de casa (0.41): esticar parede, cômodos prontos e orçamento. Tudo na tela de verdade, no meio do gesto.
// Uso: npm run build && npx vite preview --port 4173 & node tests/guia-casa-0.41.mjs [pasta, padrão public/guia]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'public/guia', base = process.env.BASE || 'http://localhost:4173';
const b = await chromium.launch();
async function abrir() {
  const p = await b.newPage({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 2 }); p.setDefaultTimeout(15000);
  await p.goto(base + '/'); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await p.waitForTimeout(700);
  await p.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await p.getByText('Criar aqui…').first().click(); await p.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-comeco').waitFor(); return p;
}
const meio = async (l) => { const r = await l.boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const leva = async (p, de, para) => { await p.mouse.move(de.x, de.y); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(de.x + ((para.x - de.x) * k) / 8, de.y + ((para.y - de.y) * k) / 8); await p.waitForTimeout(250); };
{
  const p = await abrir(); await p.locator('.cs-card', { hasText: '3 quartos com suíte' }).first().click(); await p.waitForTimeout(600);
  const r = await p.evaluate(() => { const x = [...document.querySelectorAll('.cp-par .c')].map((e) => e.getBoundingClientRect()).filter((q) => q.height > q.width * 4).sort((a, c) => c.right - a.right)[0]; return { x: x.x + x.width / 2, y: x.y + x.height * 0.8 }; });
  await leva(p, r, { x: r.x + 52, y: r.y }); await p.screenshot({ path: `${out}/projeto-casa.png` }); await p.mouse.up(); await p.close();
}
{
  const p = await abrir(); await p.locator('.cs-card.novo').click(); await p.waitForTimeout(400);
  for (const n of ['Sala', 'Cozinha', 'Quarto de casal', 'Banheiro', 'Quarto']) { await p.locator('.cs-ferr button', { hasText: 'Cômodo' }).first().click(); await p.waitForTimeout(150); await p.locator('.cs-pc:has(.cs-fig-c)', { hasText: n }).first().click(); await p.waitForTimeout(350); }
  await p.locator('.cs-ferr button', { hasText: 'Cômodo' }).first().click(); await p.waitForTimeout(900);
  const c = p.locator('.cs-pc:has(.cs-fig-c)', { hasText: 'Varanda' }); await c.scrollIntoViewIfNeeded(); await p.waitForTimeout(150);
  const de = await meio(c), casal = await p.evaluate(() => { const n = [...document.querySelectorAll('.cs-svg .cp-nome')].find((x) => x.textContent.startsWith('Quarto de casal')).getBoundingClientRect(), x = n.x + n.width / 2, y = n.y + n.height / 2, q = [...document.querySelectorAll('.cs-svg .cp-amb')].map((e) => e.getBoundingClientRect()).find((r) => r.left < x && r.right > x && r.top < y && r.bottom > y); return { x: (q.left + q.right) / 2, y: q.bottom }; });
  await leva(p, de, { x: casal.x - 6, y: casal.y + 74 }); await p.screenshot({ path: `${out}/casa-comodos.png` }); await p.mouse.up(); await p.close();
}
{
  const p = await abrir(); await p.locator('.cs-card', { hasText: '3 quartos com suíte' }).first().click(); await p.waitForTimeout(500);
  await p.getByRole('tab', { name: 'Orçamento' }).click(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/casa-custo.png` }); await p.close();
}
await b.close(); console.log('guia da casa: 3 imagens em', out);
