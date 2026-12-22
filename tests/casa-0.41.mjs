// Projeto de casa na tela (0.41): cada gesto do desenho livre, com o valor da obra mudando junto; 3D, orçamento, celular e tema escuro.
// Uso: npm run build && npx vite preview --port 4173 & node tests/casa-0.41.mjs [pasta] [livre|catalogo|3d|quadro|celular]
import { createRequire } from 'node:module';
import fs, { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots', partes = (process.argv[3] || 'livre,catalogo,3d,quadro,celular').split(','), base = process.env.BASE || 'http://localhost:4173', DSF = Number(process.env.DSF || 1);
mkdirSync(out, { recursive: true });
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function emBranco(op = {}) {
  const { viewport: final, ...resto } = op, page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: DSF, ...resto });
  page.setDefaultTimeout(9000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource|containing a "key" prop/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  if (op.escuro) await page.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.dataset.theme = 'dark'; }); });
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
  await page.waitForTimeout(700);
  return { page, final };
}
async function abrir(op = {}) {
  const { page, final } = await emBranco(op);
  if (op.escuro) await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await page.getByText('Criar aqui…').first().click();
  await page.getByRole('menuitem', { name: /Projeto de casa/ }).first().click(); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Abrir projeto' }).click();
  await page.locator('.cs-comeco').waitFor();
  if (final) { await page.setViewportSize(final); await page.waitForTimeout(300); }
  return page;
}
const valor = async (p) => Number((await p.locator('.cs-obra b').innerText()).replace(/[^\d]/g, ''));
const caixa = (p) => p.locator('.cs-svg').boundingBox();
/** ponto da planta em metros → pixel da tela */
const px = (p, x, y) => p.evaluate(([x, y]) => { const s = document.querySelector('.cs-svg'), g = [...s.children].find((e) => e.tagName === 'g' && e.hasAttribute('transform')), [a, b, k] = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number), r = s.getBoundingClientRect(); return { x: r.left + a + x * k, y: r.top + b + y * k }; }, [x, y]);
const clica = async (p, x, y) => { const q = await px(p, x, y); await p.mouse.move(q.x - 3, q.y - 3); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.up(); };
const arrasta = async (p, a, b, meio) => { const q = await px(p, ...a), r = await px(p, ...b); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move((q.x + r.x) / 2, (q.y + r.y) / 2, { steps: 4 }); await p.mouse.move(r.x, r.y, { steps: 4 }); const m = meio ? await meio() : null; await p.mouse.up(); await p.waitForTimeout(150); return m; };
const ferr = (p, n) => p.locator('.cs-ferr button', { hasText: n }).first().click();
const conta = (p, s) => p.locator('.cs-svg ' + s).count();

const PARTE = {
  async livre() {
    const p = await abrir();
    await p.locator('.cs-card.novo').click();
    t('do zero começa sem custo', (await valor(p)) === 0);
    // cômodo por arrasto
    let c = await px(p, 1, 1), d = await px(p, 6, 5);
    await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(d.x, d.y, { steps: 5 });
    t('mostra a medida enquanto desenha', /5,00 × 4,00/.test(await p.locator('.cs-balao').innerText()), await p.locator('.cs-balao').innerText());
    await p.mouse.up(); await p.waitForTimeout(200);
    const v1 = await valor(p); t('um cômodo já tem valor', v1 > 20000, v1);
    // cômodo digitado, grudado no primeiro
    await clica(p, 6, 1); let q = await px(p, 7, 2); await p.mouse.move(q.x, q.y); await p.keyboard.type('3x4'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    const v2 = await valor(p); t('segundo cômodo digitado soma', v2 > v1 * 1.3, [v1, v2]); t('são dois cômodos', (await conta(p, '.cp-amb')) === 2);
    t('mostra quanto somou', /\+ R\$/.test(await p.locator('.cs-obra em').innerText()));
    // esticar parede arrastando, com a diferença ao vivo
    await ferr(p, 'Selecionar');
    const viu = await arrasta(p, [9, 3], [11, 3], async () => ({ b: await p.locator('.cs-balao.txt').innerText(), v: await valor(p) }));
    await p.waitForTimeout(200); const v3 = await valor(p);
    t('a diferença aparece durante o arrasto', viu && /\+ R\$/.test(viu.b) && viu.v > v2, viu); t('esticar a parede aumenta o valor', v3 > v2 * 1.1, [v2, v3]);
    await p.screenshot({ path: `${out}/casa-parede.png` });
    // encolher de volta
    await arrasta(p, [11, 4], [10, 4]); await p.screenshot({ path: `${out}/casa-encolhe.png` }); const v4 = await valor(p); t('encolher diminui o valor', v4 < v3, [v3, v4]);
    // comprimento digitado no painel
    await clica(p, 3, 1); await p.getByLabel('Comprimento (m)').fill('9,5'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    const v5 = await valor(p); t('comprimento no painel muda o valor', v5 !== v4, [v4, v5]);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(150); t('desfazer volta o valor', (await valor(p)) === v4, [await valor(p), v4]);
    await p.keyboard.press('Control+y'); await p.waitForTimeout(150); t('refazer traz de novo', (await valor(p)) === v5); await p.keyboard.press('Control+z');
    // material da parede
    await p.locator('.cs-svg').click({ position: { x: 5, y: 300 } }); await clica(p, 3, 1);
    await p.getByRole('button', { name: 'Material', exact: true }).click(); await p.getByRole('option', { name: 'Pano de vidro' }).click(); await p.waitForTimeout(150);
    const v6 = await valor(p); t('trocar o material muda o valor', v6 !== v4, [v4, v6]);
    // parede interna ponto a ponto
    await ferr(p, 'Parede'); await clica(p, 3, 1); await clica(p, 3, 5); await p.waitForTimeout(200);
    const v7 = await valor(p); t('parede nova divide o cômodo e soma', (await conta(p, '.cp-amb')) === 3 && v7 > v6, [await conta(p, '.cp-amb'), v6, v7]);
    // comprimento digitado na parede: trecho solto de 2,4 m
    await clica(p, 5, 6.6); q = await px(p, 6, 6.6); await p.mouse.move(q.x, q.y); await p.keyboard.type('2,4'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape');
    t('Esc termina a parede e segue no estúdio', await p.locator('.cs-svg.f-parede').count() === 1);
    // canto: puxa a ponta
    await ferr(p, 'Selecionar'); await clica(p, 6.2, 6.6); t('parede digitada tem 2,40 m', (await p.getByLabel('Comprimento (m)').inputValue()) === '2,4', await p.getByLabel('Comprimento (m)').inputValue());
    const va = await valor(p); await arrasta(p, [7.4, 6.6], [9, 6.6]); t('puxar a ponta estica e soma', (await valor(p)) > va && (await p.getByLabel('Comprimento (m)').inputValue()) === '4', await p.getByLabel('Comprimento (m)').inputValue());
    await p.keyboard.press('Delete'); await p.waitForTimeout(150); t('Delete apaga a parede e tira o custo', (await valor(p)) < va, [va, await valor(p)]);
    // nome do cômodo
    await clica(p, 8, 2.2); await p.getByLabel('Nome', { exact: true }).fill('Suíte'); await p.keyboard.press('Enter'); t('o nome aparece na planta', await p.locator('.cs-svg .cp-nome', { hasText: 'Suíte' }).count() === 1);
    const vb = await valor(p); await p.getByRole('button', { name: 'Piso', exact: true }).click(); await p.getByRole('option').last().click(); await p.waitForTimeout(150); t('trocar o piso muda o valor', (await valor(p)) !== vb);
    // apagar com a borracha junta os cômodos
    const nc = await conta(p, '.cp-amb'); await ferr(p, 'Apagar'); await clica(p, 3, 3); await p.waitForTimeout(150); t('apagar a divisória junta os cômodos', (await conta(p, '.cp-amb')) === nc - 1);
    // avisos com conserto
    await ferr(p, 'Selecionar'); await p.keyboard.press('Escape');
    for (let i = 0; i < 5 && await p.locator('.cs-avisos .btn').count(); i++) { await p.locator('.cs-avisos .btn').first().click(); await p.waitForTimeout(200); }
    t('os avisos se resolvem', await p.locator('.cs-avisos .btn').count() === 0, await p.locator('.cs-avisos').allInnerTexts());
    await p.screenshot({ path: `${out}/casa-livre.png` });
    // fechar e abrir: o quadro guarda
    const vf = await valor(p), nome = await p.locator('.cs-svg .cp-nome', { hasText: 'Suíte' }).count(); await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.waitForTimeout(500);
    const card = Number((await p.locator('.cs-el .bs-total b').innerText()).replace(/[^\d]/g, '')); t('o card mostra o mesmo valor', card === vf, [card, vf]);
    await p.screenshot({ path: `${out}/casa-card.png` });
    await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/casa-reabre.png` }); t('reabre com tudo', (await valor(p)) === vf && nome === await p.locator('.cs-svg .cp-nome', { hasText: 'Suíte' }).count());
    await p.close();
  },
  async catalogo() {
    const p = await abrir();
    await p.locator('.cs-card.novo').click();
    await clica(p, 1, 1); await clica(p, 7, 6); await p.waitForTimeout(150);
    const leva = async (ferram, item, x, y) => { await ferr(p, ferram); const b = await p.locator('.cs-pc', { hasText: item }).first().boundingBox(), q = await px(p, x, y), a = await valor(p); await p.mouse.move(b.x + 30, b.y + 20); await p.mouse.down(); await p.mouse.move(b.x - 40, b.y + 30, { steps: 3 }); await p.mouse.move(q.x, q.y, { steps: 6 }); if (item === 'Porta de entrada') await p.screenshot({ path: `${out}/casa-catalogo.png` }); await p.mouse.up(); await p.waitForTimeout(150); return [a, await valor(p)]; };
    await ferr(p, 'Porta'); t('o catálogo tem preço em cada porta', (await p.locator('.cs-pc b').allInnerTexts()).filter((x) => /R\$/.test(x)).length >= 6, await p.locator('.cs-pc b').allInnerTexts());
    let [a, b] = await leva('Porta', 'Porta de entrada', 4, 6.1); t('arrastar a porta do catálogo põe na parede e soma', (await conta(p, '.cp-abg')) === 1 && b > a, [a, b]);
    [a, b] = await leva('Janela', '4 folhas', 1.1, 3.5); t('arrastar a janela também', (await conta(p, '.cp-abg')) === 2 && b > a, [a, b]);
    // porta anda na parede e pula para outra
    await ferr(p, 'Selecionar'); const antes = await p.locator('.cs-svg .cp-abg').first().getAttribute('transform'); await arrasta(p, [4, 6], [5.4, 6]); t('a porta anda na parede', antes !== await p.locator('.cs-svg .cp-abg').first().getAttribute('transform'));
    await arrasta(p, [5.4, 6], [7, 3]); t('a porta muda de parede', /rotate\(-?90|rotate\(270/.test(await p.locator('.cs-svg .cp-abg').first().getAttribute('transform')), await p.locator('.cs-svg .cp-abg').first().getAttribute('transform'));
    const vp = await valor(p); await p.getByLabel('Largura (m)').fill('1,6'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); t('alargar a porta muda o valor', (await valor(p)) > vp, [vp, await valor(p)]);
    // móvel, escada, pilar, telhado
    await leva('Móvel', 'Cama de casal', 4, 1.6); t('a cama encosta na parede', (await conta(p, '.cp-mov')) === 1, await conta(p, '.cp-mov'));
    await ferr(p, 'Selecionar'); await clica(p, 4, 2); await p.keyboard.press('r'); await p.keyboard.press('ArrowRight'); t('R gira e a seta empurra', /rotate\(90\)/.test(await p.locator('.cs-svg .cp-mov').getAttribute('transform')), await p.locator('.cs-svg .cp-mov').getAttribute('transform'));
    [a, b] = await leva('Escada', 'Escada em U', 5.5, 4.2); t('escada soma', (await conta(p, '.cp-escg')) === 1 && b > a + 1000, [a, b]);
    await ferr(p, 'Pilar'); a = await valor(p); await clica(p, 3.5, 3.5); await p.waitForTimeout(150); t('pilar soma', (await valor(p)) > a);
    await ferr(p, 'Telhado'); a = await valor(p); await p.getByRole('button', { name: 'Cobrir a casa toda' }).click(); await p.waitForTimeout(150); b = await valor(p); t('telhado soma', b > a + 3000, [a, b]);
    await p.locator('.cs-pc', { hasText: 'Laje com platibanda' }).click(); await p.getByRole('button', { name: 'Cobrir a casa toda' }).click(); await p.waitForTimeout(150); t('trocar o telhado muda o valor', (await valor(p)) !== b);
    await p.screenshot({ path: `${out}/casa-pecas.png` });
    // ferramentas por teclado e medir
    await p.keyboard.press('g'); await clica(p, 1, 1); await clica(p, 7, 1); t('a régua mede', /6,00/.test(await p.locator('.cs-svg .cp-cota.forte').innerHTML()));
    // pavimento
    a = await valor(p); await p.getByRole('button', { name: 'Pavimento', exact: true }).click(); await p.waitForTimeout(200); t('pavimento novo soma', (await valor(p)) > a, [a, await valor(p)]);
    await p.getByRole('button', { name: 'Tirar Superior' }).click(); await p.waitForTimeout(150);
    await p.close();
  },
  async '3d'() {
    const p = await abrir({ escuro: process.env.ESCURO === '1' });
    await p.waitForTimeout(300); await p.screenshot({ path: `${out}/casa-comeco.png` });
    t('mostra as casas prontas com preço', (await p.locator('.cs-card').count()) >= 6);
    await p.locator('.cs-card', { hasText: '3 quartos' }).first().click(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/casa-planta.png` });
    // esticar a casa inteira: o telhado e a estrutura vão junto, e a área do cabeçalho também
    const v0 = await valor(p), area = async () => Number((await p.locator('.v3-title').innerText()).match(/([\d.,]+) m²/)[1].replace(',', '.')), a0 = await area();
    const meio = await arrasta(p, [11.8, 11], [13.3, 11], async () => ({ v: await valor(p), a: await area() })); const v1 = await valor(p);
    t('esticar a casa pronta soma parede, piso, telhado e estrutura', v1 - v0 > 20000 && meio.v > v0 && meio.a > a0 + 10 && Math.abs((await area()) - meio.a) < 0.2, [v0, v1, a0, meio]);
    await p.screenshot({ path: `${out}/casa-esticada.png` }); await p.keyboard.press('Control+z'); await p.waitForTimeout(200); t('desfazer volta telhado e valor', (await valor(p)) === v0, [v0, await valor(p)]); await p.keyboard.press('Escape');
    await p.getByRole('tab', { name: 'Lado a lado' }).click(); await p.locator('.cs-3d canvas').waitFor({ timeout: 60000 }); await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/casa-lado.png` });
    await p.getByRole('tab', { name: '3D', exact: true }).click(); await p.waitForTimeout(1500);
    const b = await p.locator('.cs-3d canvas').boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(700); t('clicar no 3D escolhe a peça', await p.locator('.cs-peca').count() === 1, await p.locator('.cs-peca h2').allInnerTexts()); await p.screenshot({ path: `${out}/casa-3d.png` });
    await p.getByRole('switch', { name: 'Telhado' }).first().click(); await p.getByRole('button', { name: 'De cima' }).click(); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/casa-3d-cima.png` });
    await p.getByRole('tab', { name: 'Orçamento' }).click(); await p.waitForTimeout(300);
    const tot = async () => Number((await p.locator('.cs-orc-ft .tot b').innerText()).replace(/[^\d]/g, '')), v = await tot(); await p.screenshot({ path: `${out}/casa-orcamento.png` });
    const inp = p.locator('.cs-preco input').first(); await inp.fill('9999'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); t('mudar o preço muda o total', (await tot()) > v, [v, await tot()]);
    await p.getByRole('button', { name: 'Voltar ao preço de referência' }).first().click(); await p.waitForTimeout(150); t('voltar ao preço de referência', (await tot()) === v);
    await p.getByRole('button', { name: 'Por peça' }).click(); t('lista por peça', (await p.locator('.cs-pecas li').count()) > 20); await p.locator('.cs-pecas button').first().click(); await p.waitForTimeout(300); t('a peça da lista abre na planta', await p.locator('.cs-peca').count() === 1);
    await p.getByRole('tab', { name: 'Orçamento' }).click(); await p.getByRole('button', { name: 'Pôr no quadro' }).click(); await p.waitForTimeout(900); t('a planilha vai para o quadro', await p.locator('.react-flow__node-app').count() === 1); await p.screenshot({ path: `${out}/casa-quadro.png` });
    await p.close();
  },
  async quadro() {
    const { page: p } = await emBranco(), modelo = async (cat, nome) => { await p.mouse.click(700, 250); await p.keyboard.press('m'); await p.waitForTimeout(400); const c = p.locator('.tpl-cats button', { hasText: cat }).first(); if (await c.count()) { await c.click(); await p.waitForTimeout(250); } await p.getByRole('button', { name: `Inserir modelo ${nome}` }).first().click(); await p.waitForTimeout(700); };
    // planta desenhada no quadro vira projeto com custo
    await modelo('Imóveis', 'Casa térrea com quintal'); const nq = await p.locator('.react-flow__node-room').count();
    await p.keyboard.press('Shift+3'); await p.getByRole('button', { name: 'Fazer projeto de casa' }).click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(400);
    t('a planta do quadro vira projeto com os cômodos e o custo', (await conta(p, '.cp-amb')) >= Math.min(6, nq - 3) && (await valor(p)) > 80000 && await p.locator('.cs-svg .cp-lote').count() === 1, [nq, await conta(p, '.cp-amb'), await valor(p)]);
    // a tabela de preços sai, volta editada e muda o total
    await p.getByRole('tab', { name: 'Orçamento' }).click(); const antes = await p.locator('.cs-orc').innerText().then((x) => x.match(/Total\s*R\$\s*([\d.]+)/)[1]);
    const [baixado] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Tabela de preços' }).click()]); await baixado.saveAs(`${out}/precos.csv`);
    const csv = fs.readFileSync(`${out}/precos.csv`, 'utf8'), linha = csv.split(/\r?\n/).find((l) => l.startsWith('bloco14;')); fs.writeFileSync(`${out}/precos.csv`, csv.replace(linha, linha.replace(/^((?:[^;]*;){3})[^;]*/, '$1' + '99,00')));
    await p.locator('.cs-orc input[type=file]').setInputFiles(`${out}/precos.csv`); await p.waitForTimeout(400); const depois = await p.locator('.cs-orc').innerText().then((x) => x.match(/Total\s*R\$\s*([\d.]+)/)[1]);
    t('a tabela de preços editada muda o total', Number(depois.replace(/\./g, '')) > Number(antes.replace(/\./g, '')) + 1000, [antes, depois, linha]);
    await p.getByRole('tab', { name: 'Planta' }).click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(300);
    await p.getByRole('button', { name: 'Pôr imagem no quadro' }).click(); await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/casa-da-planta.png` }); await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.waitForTimeout(400); await p.getByRole('button', { name: 'Ajustar à tela' }).click(); await p.waitForTimeout(700); /* fora da tela o quadro não desenha */ t('o card fica no quadro', await p.locator('.react-flow__node-casa').count() === 1);
    const im = await p.locator('.react-flow__node').evaluateAll((ns) => ns.flatMap((n) => (n.classList.contains('react-flow__node-casa') ? [] : [...n.querySelectorAll('img')].filter((i) => i.naturalWidth > 600).map((i) => [i.naturalWidth, i.naturalHeight])))); t('a planta vai para o quadro como imagem', im.length === 1, im);
    // modelo pronto da galeria
    await modelo('3D e orçamento', 'Projeto de sobrado'); await p.getByRole('button', { name: 'Ajustar à tela' }).click(); await p.waitForTimeout(700); t('o modelo entra com card, premissas e etapas', await p.locator('.react-flow__node-casa').count() === 2 && await p.locator('.cs-el', { hasText: 'Sobrado de 3 quartos' }).count() === 1);
    await p.getByRole('button', { name: 'Ajustar à tela' }).click(); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/casa-modelo.png` });
    await p.close();
  },
  async celular() {
    const p = await abrir({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, escuro: process.env.ESCURO === '1' });
    await p.screenshot({ path: `${out}/casa-cel-comeco.png` });
    await p.locator('.cs-card.novo').tap(); await p.waitForTimeout(300);
    const toca = async (x, y) => { const q = await px(p, x, y); await p.touchscreen.tap(q.x, q.y); await p.waitForTimeout(80); };
    await toca(2, 2); await toca(8, 6); await p.waitForTimeout(250); t('celular: dois toques fazem um cômodo', (await conta(p, '.cp-amb')) === 1);
    const v = await p.locator('.cs-puxa b').innerText(); t('celular: o valor fica à vista', /R\$\s[1-9]/.test(v), v);
    await ferr(p, 'Porta'); await toca(5, 6); t('celular: toque põe a porta', (await conta(p, '.cp-abg')) === 1); await p.screenshot({ path: `${out}/casa-cel-planta.png` });
    // esticar a parede com o dedo, e afastar com dois dedos
    await ferr(p, 'Selecionar'); await p.waitForTimeout(150); const dedo = await p.context().newCDPSession(p), toque = (type, ...pts) => dedo.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, id) => ({ x: q.x, y: q.y, id })) });
    const custo = async () => Number((await p.locator('.cs-puxa b').innerText()).replace(/[^\d]/g, '')), c0 = await custo(), de = await px(p, 8, 4.8), ate = await px(p, 9.5, 4.8);
    await toque('touchStart', de); for (let i = 1; i <= 6; i++) { await toque('touchMove', { x: de.x + ((ate.x - de.x) * i) / 6, y: de.y }); await p.waitForTimeout(30); } await toque('touchEnd'); await p.waitForTimeout(300);
    t('celular: esticar a parede com o dedo muda o valor', (await custo()) > c0 * 1.1, [c0, await custo()]);
    const k = () => p.evaluate(() => Number([...document.querySelector('.cs-svg').children].find((e) => e.hasAttribute('transform')).getAttribute('transform').match(/-?[\d.]+/g)[2])), k0 = await k(), m = await px(p, 4, 4), n0 = await conta(p, '.cp-amb'), c1 = await custo();
    await toque('touchStart', { x: m.x - 90, y: m.y }, { x: m.x + 90, y: m.y }); for (let i = 1; i <= 6; i++) { await toque('touchMove', { x: m.x - 90 + i * 8, y: m.y }, { x: m.x + 90 - i * 8, y: m.y }); await p.waitForTimeout(30); } await toque('touchEnd'); await p.waitForTimeout(250);
    t('celular: dois dedos dão zoom sem mexer na casa', (await k()) < k0 * 0.8 && (await conta(p, '.cp-amb')) === n0 && (await custo()) === c1, [k0, await k(), c1, await custo()]);
    await p.locator('.cs-puxa').tap(); await p.waitForTimeout(250); await p.screenshot({ path: `${out}/casa-cel-painel.png` });
    const larg = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); t('celular: nada sai para o lado', larg[0] <= larg[1], larg);
    await p.close();
  },
};
for (const k of partes) { try { await PARTE[k](); } catch (e) { erros.push(`${k}: ${String(e).slice(0, 500)}`); } }
await browser.close();
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `casa ${partes.join(', ')}: sem erros`, `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
