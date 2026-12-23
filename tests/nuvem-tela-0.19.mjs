// Central de nuvem na tela (0.19, exemplo no navegador): card Ambientes (abrir tela, tela por tela),
// card Base de dados (tabelas, linhas, modo só leitura) e botão Rodar do editor.
// Uso: npm run build && npx vite preview --port 4173 & node tests/nuvem-tela-0.19.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
await page.addInitScript(() => localStorage.setItem('trama-sem-corte', '1')); // conta também o que está fora da tela
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
await page.route(/vercel\.app|workers\.dev/, (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;font:600 18px system-ui;display:grid;place-items:center;height:100vh;background:#f4f5f7;color:#171a21">Tela publicada (exemplo)</body>' }));
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(800);
const add = async (x, y, label) => { await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(300); await page.getByText('Criar aqui…').first().click(); await page.waitForTimeout(350); await page.locator('.qmenu .qm-i', { hasText: label }).first().click(); await page.waitForTimeout(600); };
const r = {};
await add(300, 200, 'Ambientes');
const amb = page.locator('.dv-ambientes').first();
r.card = await amb.count(); r.ambientes = await amb.locator('.nv-env').count(); r.tipos = await amb.locator('.nv-env .nv-kind').allInnerTexts();
await amb.locator('.nv-env .ss-row').first().click(); await page.waitForTimeout(300);
r.acoesProducao = await amb.locator('.nv-env.on .op-btn').allInnerTexts();
await page.screenshot({ path: `${out}/n1-ambientes.png` });
await amb.locator('.nv-env.on .op-btn', { hasText: 'Abrir a tela aqui' }).click(); await page.waitForTimeout(900);
r.telaAberta = await page.locator('.emb-el').count();
r.urlTela = await page.locator('.emb-el iframe').first().getAttribute('src');
await amb.locator('.nv-env .ss-row').nth(1).evaluate((b) => b.click()); await page.waitForTimeout(300);
await amb.locator('.nv-env.on .op-btn', { hasText: 'Tela por tela' }).evaluate((b) => b.click()); await page.waitForTimeout(1200);
r.telas = await page.locator('.emb-el').count();
r.rotaStaging = (await page.locator('.emb-el iframe').evaluateAll((l) => l.map((f) => f.getAttribute('src')))).filter((u) => u.includes('loja-staging')).length;
await page.screenshot({ path: `${out}/n2-tela-por-tela.png` });
// telas com endereço variável: preenche um exemplo e abre
r.variaveis = await amb.locator('.nv-dyn form').count();
await amb.locator('.nv-dyn form').first().locator('input').fill('42'); await amb.locator('.nv-dyn form').first().locator('.op-btn').evaluate((b) => b.click()); await page.waitForTimeout(700);
r.telaVariavel = (await page.locator('.emb-el iframe').evaluateAll((l) => l.map((f) => f.getAttribute('src')))).some((u) => u.endsWith('/produtos/42'));
// prévia de um ramo de trabalho: edição visual liberada e pull request; produção não
await amb.locator('.nv-env .ss-row').nth(2).evaluate((b) => b.click()); await page.waitForTimeout(300);
r.previaAcoes = await amb.locator('.nv-env.on .op-btn').allInnerTexts(); r.previaLiberada = await amb.locator('.nv-env.on .ss-chip.open').count();
await amb.locator('.nv-env .ss-row').first().evaluate((b) => b.click()); await page.waitForTimeout(300);
r.producaoSemPr = !(await amb.locator('.nv-env.on .op-btn').allInnerTexts()).some((t) => /pull request|Juntar/.test(t));
// base de dados
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(800);
await add(260, 180, 'Base de dados');
const db = page.locator('.dv-banco').first();
r.banco = await db.count(); r.tabelas = await db.locator('.db-side .fx-row').count(); r.semRls = await db.locator('.db-warn').count();
await db.locator('.db-side .fx-row').nth(1).click(); await page.waitForTimeout(300);
r.linhas = await db.locator('.db-grid tbody tr').count(); r.sql = await db.locator('.db-sql textarea').inputValue();
r.alteracaoDesligada = !(await db.locator('.db-wr input').isChecked());
await page.screenshot({ path: `${out}/n3-banco.png` });
// botão Rodar no editor
await add(1150, 620, 'Editor de código');
const ed = page.locator('.dv-codigo').first();
await ed.locator('[aria-label="Rodar o projeto"]').evaluate((b) => b.click()); await page.waitForTimeout(1500);
r.terminalRodar = await page.locator('.dv-terminal').count(); r.tituloTerminal = await page.locator('.dv-terminal .term-t b').first().innerText().catch(() => '');
r.interface = await page.locator('.emb-el').count();
r.erros = errors;
console.log(JSON.stringify(r, null, 1));
await browser.close();
