// Workspace de programação (0.19): importar projeto com tela de carregamento, cards de arquivos, editor e sessões,
// expandir card, minimapa, marca do React Flow escondida e cronograma em duas colunas.
// Uso: npm run build && npx vite preview --port 4173 & node tests/workspace-0.19.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 }, deviceScaleFactor: Number(process.env.DSF || 1) });
await page.addInitScript(() => localStorage.setItem('trama-sem-corte', '1')); // conta também o que está fora da tela
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.waitForTimeout(300);
await page.locator('.ns-area', { hasText: 'Dev e software' }).click(); await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Começar mapeando meu projeto de código' }).click(); await page.waitForTimeout(700);
const r = { carregando: await page.locator('.pl').count(), fase: await page.locator('.pl .kp-carregando-det').innerText().catch(() => '') };
await page.screenshot({ path: `${out}/w1-carregando.png` });
await page.waitForSelector('.pl', { state: 'detached', timeout: 8000 });
await page.getByRole('button', { name: 'Recolher painel' }).click().catch(() => {});
await page.keyboard.press('Escape'); await page.mouse.click(1540, 140); await page.keyboard.press('Shift+1'); await page.waitForTimeout(1800);
Object.assign(r, { nos: await page.locator('.react-flow__node').count(), arquivos: await page.locator('.dv-arquivos').count(), editor: await page.locator('.dv-codigo').count(), sessoes: await page.locator('.dv-sessoes').count(), terminal: await page.locator('.dv-terminal').count(), metricas: await page.locator('.wg-metrica').count(), marcaRF: await page.locator('.react-flow__attribution').count(), minimapa: await page.locator('.react-flow__minimap').count() });
await page.screenshot({ path: `${out}/w2-quadro.png` });
// editor: carrega o CodeMirror e expande na tela
await page.locator('.dv-codigo').first().scrollIntoViewIfNeeded().catch(() => {});
await page.locator('.dv-codigo [aria-label="Expandir"]').first().click({ force: true }); await page.waitForTimeout(1600);
const box = await page.locator('.dv-codigo').first().boundingBox();
r.editorExpandido = !!box && box.width > 1200; r.codemirror = await page.locator('.dv-codigo .cm-editor').count();
// abas: abre mais dois arquivos pelo nome, edita, troca de aba e mostra as pastas
const ed = page.locator('.dv-codigo').first();
for (const nome of ['Vitrine', 'pedidos']) { await ed.locator('[aria-label="Abrir outro arquivo"]').click(); await page.waitForTimeout(250); await ed.locator('.cd-quick input').fill(nome); await page.waitForTimeout(350); await ed.locator('.cd-quick input').press('Enter'); await page.waitForTimeout(700); }
r.abas = await ed.locator('.cd-tab').count(); r.abaAtiva = await ed.locator('.cd-tab.on').innerText();
await ed.locator('.cm-content').click(); await page.keyboard.type('# alterado\n'); await page.waitForTimeout(250);
r.naoSalvo = await ed.locator('.cd-tab.dirty').count();
await ed.locator('.cd-tab').nth(1).click(); await page.waitForTimeout(600);
r.trocou = (await ed.locator('.cm-content').innerText()).includes('Vitrine');
await ed.locator('.cd-tab').nth(2).click(); await page.waitForTimeout(600);
r.guardouEdicao = (await ed.locator('.cm-content').innerText()).includes('# alterado');
await ed.locator('[aria-label="Pastas"]').click(); await page.waitForTimeout(500);
r.pastas = await ed.locator('.cd-side .fx-row').count();
await ed.locator('.cd-tab').nth(1).click(); await page.waitForTimeout(600);
// dividir em dois, ir para a definição, ponto de parada e depurador (exemplo)
await ed.locator('[aria-label="Dividir o editor"]').click(); await page.waitForTimeout(900);
r.doisLados = await ed.locator('.cd-main > .cd-body .cm-editor').count();
await ed.locator('.cd-body').first().locator('.cm-content').click(); await page.keyboard.press('Control+t'); await page.waitForTimeout(300);
await ed.locator('.cd-quick input').fill('listar'); await page.waitForTimeout(300); r.simbolos = await ed.locator('.cd-quick-ls .fx-row').count(); await ed.locator('.cd-quick input').press('Enter'); await page.waitForTimeout(900);
r.foiParaDefinicao = (await ed.locator('.cd-ft').innerText()).includes('Ln 7');
await ed.locator('.cd-body .cm-lineNumbers .cm-gutterElement').nth(3).click(); await page.waitForTimeout(300);
r.pontoDeParada = await ed.locator('.cm-bp-dot').count();
await ed.locator('.cd-tab', { hasText: 'page.tsx' }).click(); await page.waitForTimeout(700);
await ed.locator('[aria-label="Depurar"]').click(); await page.waitForTimeout(700);
r.depurador = await ed.locator('.cd-dbg-vars code').count(); r.linhaPausada = await ed.locator('.cm-paused').count();
await ed.locator('.cd-dbg .op-btn', { hasText: 'Próxima linha' }).click(); await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/w7-depurador.png` });
await ed.locator('[aria-label="Fechar o depurador"]').click(); await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/w3-editor.png` });
await page.locator('.dv-codigo [aria-label="Reduzir"]').first().click({ force: true }); await page.waitForTimeout(900);
// sessões: abre um ramo
await page.locator('.dv-sessoes .ss-row').first().click({ force: true }).catch(() => {}); await page.waitForTimeout(500);
r.ramos = await page.locator('.dv-sessoes .ss-item').count();
await page.locator('.dv-sessoes button.ss-file').first().click({ force: true }); await page.waitForTimeout(400);
r.diff = await page.locator('.dv-sessoes .ss-diff .a').count();
r.iconesReais = await page.locator('.cd-ico svg').count();
await page.locator('.dv-sessoes [aria-label="Expandir"]').first().click({ force: true }); await page.waitForTimeout(1300);
await page.screenshot({ path: `${out}/w4-sessoes.png` });
await page.locator('.dv-sessoes [aria-label="Reduzir"]').first().click({ force: true }); await page.waitForTimeout(700);
// Git no card de arquivos
await page.locator('.dv-arquivos [aria-label="Expandir"]').first().evaluate((b) => b.click()); await page.waitForTimeout(1300);
await page.locator('.dv-arquivos .fx-git-hd').click({ force: true }); await page.waitForTimeout(400);
r.gitArquivos = await page.locator('.dv-arquivos .fx-git-ls .fx-row').count();
await page.locator('.dv-arquivos .fx-git-ls .fx-row').first().click({ force: true }); await page.waitForTimeout(400);
r.oQueMudou = await page.locator('.dv-arquivos .fx-dif .ss-diff .a').count(); r.pontos = await page.locator('.dv-arquivos .fx-pt').count(); r.gitChave = await page.locator('.dv-arquivos .fx-sec').count();
await page.screenshot({ path: `${out}/w6-git.png` });
await page.locator('.dv-arquivos [aria-label="Reduzir"]').first().click({ force: true }); await page.waitForTimeout(700);
// cronograma
await page.getByRole('button', { name: /Cronograma/ }).first().click().catch(() => {}); await page.waitForTimeout(700);
r.cronoBlocos = await page.locator('.cg-bloco').count();
const main0 = await page.locator('.cg-col.main').boundingBox();
await page.getByRole('button', { name: 'À direita' }).click(); await page.waitForTimeout(300);
const main1 = await page.locator('.cg-col.main').boundingBox();
r.trocouLado = !!main0 && !!main1 && main1.x > main0.x + 100; r.larguraTotal = !!main1 && (await page.locator('.cg-grid').boundingBox()).width > 1400;
await page.screenshot({ path: `${out}/w5-cronograma.png` });
console.log(JSON.stringify({ errors, ...r }));
await browser.close();
process.exit(errors.length ? 1 : 0);
