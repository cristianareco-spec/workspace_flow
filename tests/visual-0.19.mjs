// Edição visual (0.19): abre a interface ao lado do editor, seleciona um elemento da tela real,
// muda espaço e cor pelo painel, arrasta o tamanho com o mouse e confere o que seria gravado no código.
// Uso: npm run build && npx vite preview --port 4173 & node tests/visual-0.19.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.waitForTimeout(300);
await page.locator('.ns-area', { hasText: 'Dev e software' }).click(); await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Começar mapeando meu projeto de código' }).click();
await page.waitForSelector('.pl', { state: 'detached', timeout: 9000 });
await page.getByRole('button', { name: 'Recolher painel' }).click().catch(() => {});
await page.waitForTimeout(1200);
await page.locator('.dv-codigo [aria-label="Ver a interface"]').first().evaluate((b) => b.click()); await page.waitForTimeout(1500);
const emb = page.locator('.emb-el').last();
const r = { card: await emb.count(), botao: await emb.locator('.emb-ve').count(), dispositivos: await emb.locator('.emb-dev button').count() };
await emb.locator('.emb-ve').evaluate((b) => b.click()); await page.waitForTimeout(900);
r.painel = await emb.locator('.ve').count();
const fr = emb.frameLocator('iframe.emb-view');
await fr.locator('.botao').click(); await page.waitForTimeout(500);
r.selecionado = await emb.locator('.ve-el code').innerText().catch(() => '');
r.regra = await emb.locator('.ve-onde code').innerText().catch(() => '');
// espaço por dentro e cor de fundo pelo painel
await emb.locator('.ve [aria-label="esquerda"]').first().fill('40'); await page.waitForTimeout(200);
await emb.locator('.ve [aria-label="Fundo"]').fill('#e8590c'); await page.waitForTimeout(300);
r.aoVivo = await fr.locator('.botao').evaluate((b) => { const c = getComputedStyle(b); return { pad: c.paddingLeft, fundo: c.backgroundColor }; });
// arrasta a bolinha da direita: +60px de largura
const antes = await fr.locator('.botao').boundingBox();
const hs = fr.locator('[data-trama][data-k="e"]'); const hb = await hs.boundingBox();
await page.mouse.move(hb.x + 6, hb.y + 6); await page.mouse.down(); await page.mouse.move(hb.x + 36, hb.y + 6, { steps: 4 }); await page.mouse.move(hb.x + 66, hb.y + 6, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(300);
const depois = await fr.locator('.botao').boundingBox();
r.arrasto = Math.round(depois.width - antes.width);
r.salvar = await emb.locator('.ve-ft .btn.p').innerText();
await page.screenshot({ path: `${out}/v1-edicao-visual.png` });
// celular: a tela encolhe para 390 e "só no celular" fica marcado
await emb.locator('.emb-dev button', { hasText: 'Celular' }).evaluate((b) => b.click()); await page.waitForTimeout(700);
r.larguraCelular = await fr.locator('body').evaluate(() => window.innerWidth);
r.soCelular = await emb.locator('.ve-chk input').isChecked();
await page.screenshot({ path: `${out}/v2-celular.png` });
// salvar (no navegador mostra o que seria gravado) e desfazer
await emb.locator('.ve-ft .btn.p').evaluate((b) => b.click()); await page.waitForTimeout(400);
r.aviso = await page.locator('.notice').last().innerText().catch(() => '');
await emb.locator('.ve-ft .btn', { hasText: 'Desfazer' }).evaluate((b) => b.click()); await page.waitForTimeout(300);
r.desfeito = await fr.locator('.botao').evaluate((b) => getComputedStyle(b).paddingLeft);
// "Pai" sobe para o elemento de fora; sair limpa a página
await emb.locator('.ve-el .btn', { hasText: 'Pai' }).evaluate((b) => b.click()); await page.waitForTimeout(300);
r.pai = await emb.locator('.ve-el code').innerText();
await emb.locator('[aria-label="Sair da edição visual"]').evaluate((b) => b.click()); await page.waitForTimeout(400);
r.limpo = await fr.locator('[data-trama]').evaluateAll((l) => l.filter((x) => x.style.display !== 'none').length);
r.erros = errors;
console.log(JSON.stringify(r, null, 1));
await browser.close();
