// Projeto de casa na tela (0.41): cada gesto do desenho livre, com o valor da obra mudando junto; 3D, orçamento, celular e tema escuro.
// Uso: npm run build && npx vite preview --port 4173 & node tests/casa-0.41.mjs [pasta] [livre|gestos|catalogo|conta|uso|recados|3d|quadro|card|modelo|segura|celular|toque|leitor]
import { createRequire } from 'node:module';
import fs, { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots', partes = (process.argv[3] || 'livre,gestos,catalogo,conta,uso,recados,3d,quadro,card,modelo,segura,celular,toque,leitor').split(','), base = process.env.BASE || 'http://localhost:4173', DSF = Number(process.env.DSF || 1);
mkdirSync(out, { recursive: true });
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function emBranco(op = {}) {
  const { viewport: final, ...resto } = op, page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: DSF, ...resto });
  page.setDefaultTimeout(+process.env.ESPERA || 9000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource|containing a "key" prop|base-uri/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  if (op.escuro) await page.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.dataset.theme = 'dark'; }); });
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click();
  await page.waitForTimeout(700);
  return { page, final };
}
async function abrir(op = {}) {
  const { page, final } = await emBranco(op);
  if (op.escuro ?? process.env.ESCURO === '1') await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await page.getByText('Criar aqui…').first().click();
  await page.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await page.waitForTimeout(500);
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
/** áreas escritas nos cômodos, em ordem */
const areas = (p) => p.locator('.cs-svg .cp-nome .a').allTextContents().then((x) => x.sort());
/** paredes que não estão deitadas nem em pé */
const tortas = (p) => p.locator('.cs-svg .cp-par .cp-pega').evaluateAll((es) => es.filter((e) => { const [a, b] = e.points; return Math.abs(a.x - b.x) > 0.01 && Math.abs(a.y - b.y) > 0.01; }).length);
/** dedos na tela: cada ponto da lista é um dedo; o que sai da lista levantou */
const dedosDe = async (p) => { const c = await p.context().newCDPSession(p); return (type, ...pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, id) => ({ x: q.x, y: q.y, id })) }); };

const PARTE = {
  // Pelo caminho de quem começa: Novo espaço, Imóvel e construção, um modelo pronto. No cartão, a casa é pequena e os nomes não podem se atropelar.
  async modelo() {
    for (const [nome, qtd] of [['Projeto de casa com 3 quartos', 5], ['Projeto de sobrado', 3]]) {
      const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: DSF }); p.setDefaultTimeout(+process.env.ESPERA || 9000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
      await p.goto(base + '/'); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByText('Imóvel e construção', { exact: true }).first().click(); await p.waitForTimeout(500);
      const bolas = await p.evaluate(() => [...document.querySelectorAll('[role=dialog] svg circle')].flatMap((c) => { const r = c.getBoundingClientRect(), s = c.closest('svg').getBoundingClientRect(); return s.width > 120 ? [r.width / s.width] : []; }).filter((x) => x > 0.12)); t('miniatura dos modelos: os dispositivos são pontos, não uma mancha', !bolas.length, bolas.slice(0, 3));
      await p.getByText(nome).first().click(); await p.locator('.react-flow__node-casa .cp-nome').first().waitFor(); await p.waitForTimeout(900);
      const r = await p.evaluate(() => { const cx = (e) => e.getBoundingClientRect(), l = [...document.querySelectorAll('.react-flow__node-casa .cp-nome')], m = document.querySelector('.react-flow__node-casa .cp-mini').getBoundingClientRect(), cruza = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2; return { nomes: l.map((e) => e.textContent), batem: l.flatMap((a, i) => l.slice(i + 1).filter((b) => cruza(cx(a), cx(b))).map((b) => `${a.textContent} × ${b.textContent}`)), fora: l.filter((e) => cx(e).left < m.left || cx(e).right > m.right).map((e) => e.textContent) }; });
      t(`${nome}: nenhum nome em cima do outro no cartão`, !r.batem.length && !r.fora.length, r); t(`${nome}: os cômodos maiores continuam com nome`, r.nomes.length >= qtd, r.nomes);
      await p.locator('.react-flow__node-casa').screenshot({ path: `${out}/casa-modelo-${qtd}.png` }); await p.close();
    }
  },
  async livre() {
    const p = await abrir();
    await p.locator('.cs-card.novo').click();
    t('do zero começa sem custo', (await valor(p)) === 0);
    // cômodo por arrasto
    let c = await px(p, 1, 1), d = await px(p, 6, 5);
    await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(d.x, d.y, { steps: 5 });
    t('mostra a medida por dentro enquanto desenha', /4,85 × 3,85/.test(await p.locator('.cs-balao').innerText()), await p.locator('.cs-balao').innerText());
    await p.mouse.up(); await p.waitForTimeout(200);
    const v1 = await valor(p); t('um cômodo já tem valor', v1 > 20000, v1);
    // cômodo digitado, grudado no primeiro
    await clica(p, 6, 1); let q = await px(p, 7, 2); await p.mouse.move(q.x, q.y); await p.keyboard.type('3x4'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    const v2 = await valor(p); t('segundo cômodo digitado soma', v2 > v1 * 1.3, [v1, v2]); t('são dois cômodos', (await conta(p, '.cp-amb')) === 2);
    t('mostra quanto somou', /\+ R\$/.test(await p.locator('.cs-obra em').innerText()));
    // esticar parede arrastando, com a diferença ao vivo
    await ferr(p, 'Selecionar');
    const viu = await arrasta(p, [9.15, 3], [11, 3], async () => ({ b: await p.locator('.cs-balao.txt').innerText(), v: await valor(p) }));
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
  // o que a mão faz de verdade: digita e já clica em outra peça, puxa o canto, desiste no meio, devolve ao lugar
  async gestos() {
    const p = await abrir(), comp = p.getByLabel('Comprimento (m)'), medida = async (c = comp) => ((await c.count()) ? c.inputValue() : null), larg = p.getByLabel('Largura (m)');
    const desfaz = async () => { await p.keyboard.press('Control+z'); await p.waitForTimeout(100); }, vai = async (...pts) => { for (const [x, y] of pts) { const q = await px(p, x, y); await p.mouse.move(q.x, q.y, { steps: 4 }); } await p.waitForTimeout(60); };
    /** começa cada caso de uma casa de um cômodo só, de 4 × 4 m, sem nada no desfazer antes dele */
    const quarto = async () => { await p.keyboard.press('Escape'); for (let i = 0; i < 40 && await p.getByRole('button', { name: 'Desfazer' }).isEnabled(); i++) await p.keyboard.press('Control+z'); await ferr(p, 'Cômodo'); await arrasta(p, [1, 1], [5, 5]); await ferr(p, 'Selecionar'); };
    await p.locator('.cs-card.novo').click();
    // medida digitada de todo jeito: vírgula, ponto, espaço e a vírgula do teclado numérico
    for (const [txt, a] of [['4x3', '12 m²'], ['4,5x3', '13,5 m²'], ['4.5 x 3', '13,5 m²'], ['4,5', '20,3 m²'], ['4#5x3', '13,5 m²']]) {
      await clica(p, 1, 1); await vai([2, 2]);
      for (const c of txt) { if (c === '#') await p.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ',', code: 'NumpadDecimal', bubbles: true, cancelable: true }))); else await p.keyboard.press(c === ' ' ? 'Space' : c); }
      await p.keyboard.press('Enter'); await p.waitForTimeout(120); const v = await areas(p); t(`digitar ${txt} faz o cômodo certo`, v.length === 1 && v[0] === a, v); await desfaz();
    }
    // digitou sem clicar antes, ou com a unidade no meio: a letra não troca de ferramenta
    const digita = async (txt) => { for (const c of txt) await p.keyboard.press(c); await p.keyboard.press('Enter'); await p.waitForTimeout(120); return [await areas(p), await p.locator('.cs-svg').getAttribute('class')]; };
    let r; for (const como of ['clique', 'teclado']) {
      await ferr(p, 'Selecionar'); if (como === 'clique') await ferr(p, 'Cômodo'); else { await p.locator('.cs-ferr button', { hasText: 'Cômodo' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(60); }
      r = await digita('4x3'); t(`escolher Cômodo (${como}) e digitar 4x3 já desenha`, r[0].join() === '12 m²' && /f-comodo/.test(r[1]), r); await desfaz();
    }
    await clica(p, 1, 1); await vai([2, 2]); r = await digita('4m'); t('digitar 4m não troca de ferramenta', r[0].join() === '16 m²' && /f-comodo/.test(r[1]), r); await desfaz();
    await ferr(p, 'Cômodo'); await clica(p, 1, 1); await vai([2, 2]); r = await digita('0x3'); t('medida zerada não vira outra medida', r[0].length === 0, r); await p.keyboard.press('Escape');
    // Em milímetros, 4000x3000 faria uma casa de 12 milhões de m² (e, com cinco algarismos, a tela parava). O balão avisa na hora, e nem Enter nem clique fecham o cômodo.
    { await ferr(p, 'Cômodo'); await clica(p, 1, 1); await vai([2, 2]); const T = Date.now(); r = await digita('4000x3000'); const ms = Date.now() - T, bal = await p.locator('.cs-balao').first().innerText(), d1 = await p.locator('.cs-dica').innerText(); await clica(p, 2, 2); await p.waitForTimeout(120); const n1 = (await areas(p)).length; for (let i = 0; i < 9; i++) await p.keyboard.press('Backspace'); r[2] = (await digita('4x3'))[0]; t('medida em milímetros é recusada na hora, e a certa ainda vale', r[0].length === 0 && n1 === 0 && ms < 3000 && /até 40 m/.test(bal) && /metros/.test(d1) && r[2].join() === '12 m²', [r, n1, ms, bal, d1]); await desfaz(); }
    // duas paredes do mesmo tamanho: o valor digitado numa não pode cair na outra
    await quarto(); await clica(p, 3, 1); await comp.fill('6'); await clica(p, 1, 3); await p.waitForTimeout(150); const daOutra = await medida(); await clica(p, 3, 1);
    t('o valor digitado fica na parede em que foi escrito', daOutra === '4' && (await medida()) === '6', [daOutra, await medida()]);
    await quarto(); await clica(p, 3, 1); await comp.fill('6,5'); await ferr(p, 'Porta'); await ferr(p, 'Selecionar'); await clica(p, 3, 1); t('digitar e trocar de ferramenta guarda o valor', (await medida()) === '6,5', await medida());
    await comp.fill('7'); await p.getByRole('tab', { name: 'Orçamento' }).click(); await p.getByRole('tab', { name: 'Planta' }).click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(200); t('digitar e trocar de aba guarda o valor', (await medida()) === '7', await medida());
    await quarto(); await clica(p, 3, 3.4); await p.getByLabel('Nome', { exact: true }).fill('Ateliê'); await clica(p, 1, 3); await p.waitForTimeout(120); t('digitar o nome e clicar numa parede guarda o nome', (await p.locator('.cs-svg .cp-nome', { hasText: 'Ateliê' }).count()) === 1 && await comp.count() === 1);
    await quarto(); await ferr(p, 'Porta'); await clica(p, 2, 1); await larg.fill('1,2'); await clica(p, 4, 1); await p.waitForTimeout(120); const l2 = await medida(larg); await ferr(p, 'Selecionar'); await clica(p, 2, 1);
    t('a largura digitada fica na primeira porta e a segunda nasce normal', l2 === '0,8' && (await medida(larg)) === '1,2' && (await conta(p, '.cp-abg')) === 2, [l2, await medida(larg), await conta(p, '.cp-abg')]);
    // canto: continua no esquadro; com Shift, vai para onde a pessoa quiser
    await quarto(); await clica(p, 3, 1); await arrasta(p, [5, 1], [4, 2]); t('puxar o canto mantém o esquadro', (await tortas(p)) === 0 && (await areas(p))[0] === '8,1 m²', [await tortas(p), await areas(p)]); await desfaz(); t('desfazer devolve o canto', (await areas(p))[0] === '14,8 m²', await areas(p));
    await clica(p, 3, 1); await p.keyboard.down('Shift'); await arrasta(p, [5, 1], [4.5, 1.4]); await p.keyboard.up('Shift'); t('com Shift o canto entorta', (await tortas(p)) === 2, await tortas(p));
    // ponta que não é canto (no meio de outra parede, ou emendada em linha reta): nada entorta e nenhum cômodo se abre
    const puxa = async (nome, monta, em, de, ate, quer) => { await quarto(); await monta(); await ferr(p, 'Selecionar'); await clica(p, ...em); await arrasta(p, de, ate); const m = await areas(p); t(nome, (await tortas(p)) === 0 && m.join() === quer, [await tortas(p), m]); };
    const traca = async (f, ...pts) => { await ferr(p, f); for (const q of pts) await clica(p, ...q); await p.keyboard.press('Escape'); };
    await puxa('puxar a ponta da divisória leva junto a parede em que ela encosta', () => traca('Parede', [3, 1], [3, 5]), [3, 3], [3, 1], [3.6, 0.4], '10,9 m²,5,6 m²');
    await puxa('a ponta de uma divisória comprida obedece a um puxão curto', async () => { await arrasta(p, [5, 3], [9, 3]); await traca('Parede', [1, 3], [9, 3]); }, [6, 3], [1, 3], [1, 3.4], '11,4 m²,17,7 m²');
    await puxa('puxar o encontro de três paredes mantém os dois cômodos', () => traca('Cômodo', [5, 1], [9, 5]), [7, 1], [5, 1], [5.5, 0.4], '14,9 m²,19,4 m²');
    await puxa('puxar uma emenda em linha reta não entorta', async () => { await traca('Cômodo', [5, 1], [9, 5]); await ferr(p, 'Apagar'); await clica(p, 5, 3); }, [3, 1], [5, 1], [5, 0.4], '32,5 m²');
    // empurrar e devolver não conta como mudança: o desfazer pula direto para a mudança de verdade
    await quarto(); await arrasta(p, [5, 3], [6, 3]); const a5 = await areas(p); await vai([6, 3]); await p.mouse.down(); await vai([7, 3], [6, 3]); await p.mouse.up(); await p.waitForTimeout(120); const a6 = await areas(p); await desfaz();
    t('empurrar a parede e devolver não ocupa o desfazer', a5[0] === '18,7 m²' && a6[0] === a5[0] && (await areas(p))[0] === '14,8 m²', [a5, a6, await areas(p)]);
    // desistir no meio: Esc, troca de aba do navegador e outro botão do mouse
    await quarto(); const v0 = await valor(p);
    for (const como of ['Esc', 'visibilitychange', 'blur']) {
      await vai([5, 3]); await p.mouse.down(); await vai([6, 3]); const viu = await valor(p);
      if (como === 'Esc') await p.keyboard.press('Escape'); else await p.evaluate((e) => { if (e === 'blur') window.dispatchEvent(new Event('blur')); else { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; } }, como);
      await p.waitForTimeout(80); const volta = await valor(p); await vai([7, 3]); const segue = await valor(p); await p.mouse.up(); await p.waitForTimeout(120);
      t(`desistir no meio do arrasto (${como}) devolve o valor`, viu > v0 && volta === v0 && segue === v0 && (await valor(p)) === v0, [v0, viu, volta, segue, await valor(p)]);
    }
    // a área muda de tamanho com a mão na peça (o teclado do celular fecha, o celular gira): a planta espera soltar para se enquadrar
    await quarto(); const q6 = await px(p, 6, 3); await vai([5, 3]); await p.mouse.down(); await vai([6, 3]); await p.setViewportSize({ width: 1440, height: 560 }); await p.waitForTimeout(250); await p.mouse.move(q6.x + 1, q6.y); await p.mouse.up(); await p.waitForTimeout(200); const q7 = await px(p, 6, 3);
    t('a área que muda de tamanho no meio do arrasto não empurra a parede', (await areas(p))[0] === '18,7 m²' && q7.y < q6.y - 50, [await areas(p), q6, q7]); await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(250);
    await quarto(); const q9 = await px(p, 5.5, 3); await vai([5, 3]); await p.mouse.down(); await vai([5.5, 3]); await p.keyboard.press('-'); await p.waitForTimeout(80); await p.mouse.move(q9.x + 1, q9.y); await p.mouse.up(); await p.waitForTimeout(120); t('tecla de zoom com a mão na parede não empurra a parede', (await areas(p))[0] === '16,7 m²', await areas(p));
    const zoom = async () => (await px(p, 1, 0)).x - (await px(p, 0, 0)).x, k0 = await zoom(), q8 = await px(p, 5.6, 3); await p.mouse.move(q8.x, q8.y); await p.mouse.down(); await p.mouse.move(q8.x + 20, q8.y); await p.mouse.wheel(0, -240); await p.waitForTimeout(80); const k1 = await zoom(); await p.mouse.move(q8.x + 40, q8.y); await p.mouse.up(); await p.waitForTimeout(80);
    t('o zoom da roda continua quando a mão segue andando pela planta', k1 > k0 * 1.1 && Math.abs((await zoom()) - k1) < 0.01, [k0, k1, await zoom()]); await p.keyboard.press('0');
    await quarto(); await vai([5, 3]); await p.mouse.down(); await vai([5.5, 3]); await p.mouse.down({ button: 'right' }); await vai([6, 3]); await p.mouse.up(); await vai([7, 3]); await p.mouse.up({ button: 'right' }); await p.waitForTimeout(120); await clica(p, 3, 1);
    t('soltar o botão esquerdo acaba o arrasto, mesmo com o direito preso', (await medida()) === '5', await medida());
    // a casa muda no meio do arrasto (desfazer, IA, outra pessoa): o movimento vale sobre a casa de agora
    await quarto(); await ferr(p, 'Cômodo'); await arrasta(p, [6.5, 1], [9, 4]); await ferr(p, 'Selecionar'); let n2 = await conta(p, '.cp-amb'); await vai([1, 3]); await p.mouse.down(); await vai([0.5, 3]); await desfaz(); await vai([0, 3]); await p.mouse.up(); await p.waitForTimeout(150); await clica(p, 3, 1);
    t('o que mudou durante o arrasto não volta', n2 === 2 && (await conta(p, '.cp-amb')) === 1 && (await medida()) === '5', [n2, await conta(p, '.cp-amb'), await medida()]);
    await quarto(); await ferr(p, 'Cômodo'); await arrasta(p, [6.5, 1], [9, 4]); await ferr(p, 'Selecionar'); n2 = await conta(p, '.cp-amb'); await vai([9, 2.5]); await p.mouse.down(); await vai([9.5, 2.5]); await desfaz(); await vai([9.8, 2.5]); await p.mouse.up(); await p.waitForTimeout(150);
    t('peça que sumiu durante o arrasto não reaparece', n2 === 2 && (await conta(p, '.cp-amb')) === 1 && (await valor(p)) === v0, [n2, await conta(p, '.cp-amb'), v0, await valor(p)]);
    // entrar e sair de um campo sem digitar não mexe em nada, nem quando a medida aparece arredondada
    await quarto(); await ferr(p, 'Parede'); await clica(p, 6, 2); await clica(p, 7, 3); await p.keyboard.press('Escape'); await ferr(p, 'Selecionar'); await clica(p, 6.5, 2.5); const m1 = await medida(), np = await conta(p, '.cp-par'); await comp.click(); await clica(p, 3, 1); await desfaz();
    t('sair do campo sem digitar não cria mudança', m1 === '1,41' && np === 5 && (await conta(p, '.cp-par')) === 4, [m1, np, await conta(p, '.cp-par')]);
    // orçamento: "1.500" é mil e quinhentos, Esc desiste e o preço digitado vale mesmo indo direto para outra aba
    await quarto(); await p.getByRole('tab', { name: 'Orçamento' }).click(); const pr = p.locator('.cs-preco input').first(), p0 = await pr.inputValue(); await pr.fill('9'); await p.keyboard.press('Escape'); const p1 = await pr.inputValue(); await pr.fill('1.500'); await p.keyboard.press('Enter'); const p2 = await pr.inputValue(); await pr.fill('77,5'); await p.getByRole('tab', { name: 'Planta' }).click(); await p.getByRole('tab', { name: 'Orçamento' }).click();
    t('preço digitado: Esc, milhar e troca de aba', p1 === p0 && p2 === '1500,00' && (await pr.inputValue()) === '77,50', [p0, p1, p2, await pr.inputValue()]);
    await p.screenshot({ path: `${out}/casa-gestos.png` }); await p.close();
    // casas prontas: a medida digitada estica a casa sem perder cômodo, e o canto não nasce embaixo de um botão
    const pronta = async (nome) => { const c = await abrir(); await c.locator('.cs-card', { hasText: nome }).first().click(); await c.locator('.cs-svg').waitFor(); await c.waitForTimeout(300); return c; };
    let c = await pronta('2 quartos'); const v2 = await valor(c), a2 = await conta(c, '.cp-amb'); await clica(c, 3.6, 0); await c.getByLabel('Comprimento (m)').fill('8,7'); await c.keyboard.press('Enter'); await c.waitForTimeout(200); t('8,7 m na parede do fundo mantém os cômodos e aumenta o valor', a2 === 8 && (await conta(c, '.cp-amb')) === 8 && (await valor(c)) > v2 * 1.05 && (await tortas(c)) === 0, [a2, await conta(c, '.cp-amb'), v2, await valor(c)]); await c.close();
    c = await pronta('Kitnet'); const v3 = await valor(c), a3 = await conta(c, '.cp-amb'); await clica(c, 2, 4.4); await arrasta(c, [0, 4.4], [-0.5, 4.9]); t('o canto perto do menu de pavimentos também se puxa', (await valor(c)) > v3 * 1.05 && (await conta(c, '.cp-amb')) === a3 && (await tortas(c)) === 0, [v3, await valor(c), a3, await conta(c, '.cp-amb'), await tortas(c)]); await c.close();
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
    const vd = await valor(p); await p.locator('.cs-painel').getByRole('button', { name: 'Duplicar' }).click(); await p.waitForTimeout(150); t('duplicar a porta pelo botão põe outra na parede e soma', (await conta(p, '.cp-abg')) === 3 && (await valor(p)) > vd, [await conta(p, '.cp-abg'), vd, await valor(p)]);
    await p.keyboard.press('Delete'); await p.waitForTimeout(150); t('apagar a cópia devolve o valor', (await conta(p, '.cp-abg')) === 2 && (await valor(p)) === vd, [vd, await valor(p)]);
    // móvel, escada, pilar, telhado
    await leva('Móvel', 'Cama de casal', 4, 1.6); t('a cama encosta na parede', (await conta(p, '.cp-mov')) === 1, await conta(p, '.cp-mov'));
    // O móvel mostra preço, mas nasce fora da conta: o catálogo diz isso e deixa somar ali mesmo.
    await ferr(p, 'Móvel'); const soma = p.locator('.cs-cat').getByRole('switch', { name: 'Somar os móveis no orçamento' }), sem = await valor(p); t('móvel fora do orçamento: o catálogo mostra o botão desligado', (await soma.getAttribute('aria-checked')) === 'false');
    const cama = Number((await p.locator('.cs-pc', { hasText: 'Cama de casal' }).locator('b').innerText()).replace(/[^\d]/g, '')); await soma.click(); await p.waitForTimeout(150); t('ligar soma a cama pelo preço que o catálogo mostra', Math.abs((await valor(p)) - sem - cama) <= 1, [sem, cama, await valor(p)]); await soma.click(); await p.waitForTimeout(150); t('desligar tira de novo', (await valor(p)) === sem, [sem, await valor(p)]);
    await ferr(p, 'Móvel'); t('pia e vaso dizem onde está o custo, e o carro diz que não custa', await p.locator('.cs-pc').evaluateAll((es) => { const de = (n) => es.find((e) => e.textContent.includes(n)).querySelector('b').textContent; return de('Bancada com pia') === 'Já na hidráulica' && de('Vaso sanitário') === 'Já na hidráulica' && de('Carro') === 'Sem custo'; }));
    await ferr(p, 'Selecionar'); await clica(p, 4, 2); await p.keyboard.press('r'); await p.keyboard.press('ArrowRight'); t('R gira e a seta empurra', /rotate\(90\)/.test(await p.locator('.cs-svg .cp-mov').getAttribute('transform')), await p.locator('.cs-svg .cp-mov').getAttribute('transform'));
    [a, b] = await leva('Escada', 'Escada em U', 5.5, 4.2); t('escada soma', (await conta(p, '.cp-escg')) === 1 && b > a + 1000, [a, b]);
    // Riscos dos degraus: com 2,80 m são 17, e a volta tem um a menos que a subida, como no 3D.
    const riscos = () => p.locator('.cp-escg .cp-deg').last().evaluate((e) => { const d = e.getAttribute('d').split('M').filter((x) => /H/.test(x) && !/V/.test(x)); return [d.filter((x) => x[0] === '-').length, d.filter((x) => x[0] !== '-').length]; }), r16 = await riscos(); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.getByLabel('Pé-direito (m)').fill('2,8'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); const r17 = await riscos();
    t('escada em U: a planta risca os degraus de cada lance', r16.join() === '8,8' && r17.join() === '9,8', [r16, r17]); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
    await ferr(p, 'Pilar'); a = await valor(p); await clica(p, 3.5, 3.5); await p.waitForTimeout(150); t('pilar soma', (await valor(p)) > a);
    await ferr(p, 'Telhado'); a = await valor(p); await p.getByRole('button', { name: 'Cobrir a casa toda' }).click(); await p.waitForTimeout(150); b = await valor(p); t('telhado soma', b > a + 3000, [a, b]);
    await p.locator('.cs-pc', { hasText: 'Laje com platibanda' }).click(); await p.getByRole('button', { name: 'Cobrir a casa toda' }).click(); await p.waitForTimeout(150); const pl = await valor(p); t('trocar o telhado muda o valor', pl !== b);
    // Laje em cima é a laje do pavimento: o forro de gesso sai da conta, e voltar para a telha devolve o valor de antes.
    await ferr(p, 'Selecionar'); await p.keyboard.press('Escape'); await p.waitForTimeout(120); const lj = await p.getByLabel('Laje de cima').innerText(); t('a platibanda traz a laje do pavimento', /treli/i.test(lj), lj);
    await ferr(p, 'Telhado'); await p.locator('.cs-pc', { hasText: 'Duas águas' }).click(); await p.getByRole('button', { name: 'Cobrir a casa toda' }).click(); await p.waitForTimeout(150); t('voltar para o telhado de telha devolve o valor', (await valor(p)) === b, [b, pl, await valor(p)]);
    const linhas = () => p.locator('.cs-svg .cp-tel path').evaluateAll((es) => es.map((e) => (e.getAttribute('d').match(/M/g) ?? []).length).join()), duas = await linhas(); await p.locator('.cs-pc', { hasText: 'Quatro águas' }).click(); await p.getByRole('button', { name: 'Cobrir a casa toda' }).click(); await p.waitForTimeout(150); const quatro = await linhas(); await p.screenshot({ path: `${out}/casa-quatro-aguas.png` });
    await p.locator('.cs-pc', { hasText: 'Uma água' }).click(); await p.getByRole('button', { name: 'Cobrir a casa toda' }).click(); await p.waitForTimeout(150); const uma = await linhas(); t('a planta do telhado mostra a cumeeira, os quatro espigões e para onde a água corre', duas === '1' && quatro === '5' && uma === '1', [duas, quatro, uma]); await p.screenshot({ path: `${out}/casa-uma-agua.png` });
    await p.locator('.cs-pc', { hasText: 'Duas águas' }).click(); await p.getByRole('button', { name: 'Cobrir a casa toda' }).click(); await p.waitForTimeout(150);
    await p.screenshot({ path: `${out}/casa-pecas.png` });
    // ferramentas por teclado e medir
    await p.keyboard.press('g'); await clica(p, 1, 1); await clica(p, 7, 1); t('a régua mede', /6,00/.test(await p.locator('.cs-svg .cp-cota.forte').innerHTML()));
    // pavimento
    a = await valor(p); await p.getByRole('button', { name: 'Pavimento', exact: true }).click(); await p.waitForTimeout(200); t('pavimento novo soma', (await valor(p)) > a, [a, await valor(p)]);
    await p.getByRole('button', { name: 'Tirar Superior' }).click(); await p.waitForTimeout(150);
    await p.close();
  },
  async '3d'() {
    const p = await abrir();
    await p.waitForTimeout(300); await p.screenshot({ path: `${out}/casa-comeco.png` });
    t('mostra as casas prontas com preço', (await p.locator('.cs-card').count()) >= 6);
    await p.locator('.cs-card', { hasText: '3 quartos' }).first().click(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/casa-planta.png` });
    // esticar a casa inteira: o telhado e a estrutura vão junto, e a área do cabeçalho também
    const v0 = await valor(p), area = async () => Number((await p.locator('.v3-title').innerText()).match(/([\d.,]+) m²/)[1].replace(',', '.')), a0 = await area();
    const meio = await arrasta(p, [11.8, 11], [13.3, 11], async () => ({ v: await valor(p), a: await area() })); const v1 = await valor(p);
    t('esticar a casa pronta soma parede, piso, telhado e estrutura', v1 - v0 > 20000 && meio.v > v0 && meio.a > a0 + 10 && Math.abs((await area()) - meio.a) < 0.2, [v0, v1, a0, meio]);
    await p.screenshot({ path: `${out}/casa-esticada.png` }); await p.keyboard.press('Control+z'); await p.waitForTimeout(200); t('desfazer volta telhado e valor', (await valor(p)) === v0, [v0, await valor(p)]); await p.keyboard.press('Escape');
    await p.getByRole('tab', { name: 'Lado a lado' }).click(); await p.locator('.cs-3d canvas').waitFor({ timeout: 60000 }); await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/casa-lado.png` });
    // altura digitada e, sem Enter, o dedo vai para o 3D: o valor fica na parede em que foi escrito
    await clica(p, 11.8, 11); await p.getByLabel('Altura (m)').fill('3,3'); const cv = await p.locator('.cs-3d canvas').boundingBox(), dedos = await dedosDe(p); await dedos('touchStart', { x: cv.x + cv.width * 0.45, y: cv.y + cv.height / 2 }); await dedos('touchEnd'); await p.waitForTimeout(500);
    const nova = await p.locator('.cs-peca h2').allInnerTexts(); await clica(p, 11.8, 11); await p.waitForTimeout(150); t('o valor digitado não segue para a peça tocada no 3D', (await p.getByLabel('Altura (m)').inputValue()) === '3,3', [nova, await p.getByLabel('Altura (m)').inputValue()]); await p.keyboard.press('Escape'); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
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
  // A conta na tela: o que a pessoa muda aparece certo no painel, no orçamento e na planilha.
  async conta() {
    const p = await abrir({ acceptDownloads: true }); await p.locator('.cs-card', { hasText: '2 quartos' }).first().click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(250);
    const botao = (nome) => p.getByRole('button', { name: nome, exact: true }), menu = (nome) => p.locator(`.cs-painel .sel[aria-label="${nome}"]`), escolhe = async (nome, opcao) => { await menu(nome).click(); await p.getByRole('option', { name: opcao, exact: true }).click(); await p.waitForTimeout(250); }, solta = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(80); };
    const aba = async (nome) => { await p.getByRole('tab', { name: nome }).click(); await p.waitForTimeout(250); }, linha = (re) => p.locator('.cs-tab tbody tr').evaluateAll((rs, re) => rs.map((r) => [...r.cells].map((c) => c.innerText.replace(/\s+/g, ' ').trim())).find((c) => new RegExp(re).test(c[0])), re), aviso = () => p.locator('.cs-aviso').innerText({ timeout: 1500 }).catch(() => '');
    // porta mais larga: custa mais, e continua sendo uma
    await aba('Orçamento'); const q0 = (await linha('^Porta interna'))[1]; await aba('Planta'); await p.locator('.cs-svg .cp-abg').evaluateAll((es) => es.length); const v0 = await valor(p);
    const portas = await p.locator('.cs-svg .cp-abg').evaluateAll((es) => es.map((e) => e.getAttribute('data-peca'))); let achou = false;
    for (const id of portas) { await p.locator(`.cs-svg [data-peca="${id}"] .cp-pega`).first().click({ force: true }); await p.waitForTimeout(80); if (/Porta interna/.test(await p.locator('.cs-peca-hd').innerText())) { achou = true; break; } }
    await p.getByLabel('Largura (m)').fill('0,9'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); const pc = (await p.locator('.cs-linhas').innerText()).replace(/\s+/g, ' '); t('conta: a porta mais larga encarece e aparece como 1', achou && (await valor(p)) > v0 && /Porta interna[^·]*? 1 un ·/.test(pc), [achou, pc.slice(0, 160)]);
    await solta(); await aba('Orçamento'); const q1 = (await linha('^Porta interna'))[1]; t('conta: a contagem de portas não muda no orçamento', q0 === q1, [q0, q1]);
    // o arquivo errado diz qual é o certo
    const [csv] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'CSV', exact: true }).click()]); await csv.saveAs(`${out}/orcamento.csv`);
    await p.locator('.cs-orc input[type=file]').setInputFiles(`${out}/orcamento.csv`); await p.waitForTimeout(300); const av = await aviso(); t('conta: trazer o orçamento no lugar da tabela diz qual arquivo usar', /Tabela de preços/.test(av), av); await aba('Planta');
    // teto de laje só existe onde há laje
    const circula = async () => { const b = await p.locator('.cs-svg .cp-nome', { hasText: 'Circulação' }).boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(120); };
    await circula(); await botao('Teto').click(); const tetos = await p.getByRole('option').allInnerTexts(); await solta(); await solta(); t('conta: sem laje, o teto não oferece laje rebocada', tetos.length > 3 && !tetos.includes('Laje rebocada'), tetos);
    await escolhe('Laje de cima', 'Laje treliçada'); await circula(); await botao('Teto').click(); t('conta: com laje, oferece', (await p.getByRole('option').allInnerTexts()).includes('Laje rebocada')); await solta(); await solta(); await escolhe('Laje de cima', 'Sem laje (só forro)');
    // o terreno entra no custo, e a tela diz
    const terreno = p.locator('.cs-grupo', { has: p.getByRole('heading', { name: 'Terreno' }) }); t('conta: a tela diz que o terreno entra no custo', /limpeza/i.test(await terreno.innerText()), await terreno.innerText());
    // laje com platibanda, andar em cima, e o térreo volta para a telha: a laje é o piso de cima e fica
    await escolhe('Telhado', 'Laje com platibanda'); await botao('Pavimento').click(); await p.waitForTimeout(400); await solta(); await arrasta(p, [2.15, 9.7], [2.15, 6.6]); await solta(); await p.locator('.cs-niveis button', { hasText: 'Térreo' }).click(); await p.waitForTimeout(250);
    await escolhe('Telhado', 'Uma água'); const laje = await menu('Laje de cima').innerText(); t('conta: trocar o telhado do térreo não tira o piso do andar de cima', /treli/i.test(laje), laje); await p.screenshot({ path: `${out}/casa-conta-terreo.png` });
    await escolhe('Laje de cima', 'Sem laje (só forro)'); const falta = p.locator('.cs-avisos li', { hasText: 'Falta a laje' }), v1 = await valor(p); t('conta: tirar a laje entre os andares avisa', (await falta.count()) === 1, await p.locator('.cs-avisos').innerText().catch(() => '')); if (await falta.count()) { await falta.getByRole('button', { name: 'Resolver' }).click(); await p.waitForTimeout(200); } t('conta: Resolver devolve a laje', /treli/i.test(await menu('Laje de cima').innerText()) && (await valor(p)) > v1);
    // todo coberto: a escolha de telhado não aparece, porque não faria nada
    await p.locator('.cs-niveis button', { hasText: 'Superior' }).click(); await p.waitForTimeout(150); await arrasta(p, [2.15, 6.6], [2.15, 9.7]); await solta(); await p.locator('.cs-niveis button', { hasText: 'Térreo' }).click(); await p.waitForTimeout(250); t('conta: pavimento todo coberto não oferece telhado', (await menu('Laje de cima').count()) === 1 && (await menu('Telhado').count()) === 0, await p.locator('.cs-grupo', { hasText: 'Pavimento: Térreo' }).innerText());
    // em dólar, a planilha do quadro escreve todo número do mesmo jeito
    await aba('Orçamento'); await p.getByRole('group', { name: 'Moeda' }).getByRole('button', { name: 'USD' }).click(); await p.getByRole('button', { name: 'Pôr no quadro' }).click(); await p.waitForTimeout(900); const cel = await p.locator('.react-flow__node-app').locator('td').allInnerTexts(), ruim = cel.filter((x) => /^\*?-?[\d.,]*\d$/.test(x.trim()) && !/^\*?-?\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(x.trim())); t('conta: planilha em dólar com números à brasileira', cel.length > 100 && !ruim.length, [cel.length, ruim.slice(0, 6)]);
    await p.screenshot({ path: `${out}/casa-conta-dolar.png` }); await p.close();
  },
  /** O que a pessoa tenta pegar e escolher: a casa inteira à vista no "Lado a lado", a borda do telhado, o uso do cômodo e o preço. */
  async uso() {
    const p = await abrir({ viewport: { width: 1366, height: 768 } }), modelo = async (n) => { if (!(await p.locator('.cs-comeco').count())) { await p.keyboard.press('Escape'); await p.getByRole('button', { name: 'Começar de outro modelo' }).click(); } await p.locator('.cs-card', { hasText: n }).first().click(); await p.waitForTimeout(350); };
    const coberto = () => p.evaluate(() => { const m = document.querySelector('.cs-niveis').getBoundingClientRect(), q = [...document.querySelectorAll('.cs-svg .cp-par .c')].map((e) => e.getBoundingClientRect()).filter((r) => r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top); return q.map((r) => [Math.round(r.left), Math.round(r.top)]); });
    for (const m of ['2 quartos', 'Sobrado']) {
      await modelo(m); await p.locator('.cs').getByRole('tab', { name: 'Lado a lado' }).click(); await p.waitForTimeout(500);
      for (const [w, h] of [[1366, 768], [1280, 720]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(350); const c = await coberto(); t(`${m}, lado a lado em ${w}: o menu de pavimentos não cobre a casa`, !c.length, c); }
      await p.screenshot({ path: `${out}/casa-uso-lado.png` }); await p.setViewportSize({ width: 1366, height: 768 }); await p.locator('.cs').getByRole('tab', { name: 'Planta', exact: true }).click(); await p.waitForTimeout(300);
    }
    // A borda do telhado é um traço fino e tracejado: o dedo e o mouse pegam em volta dele, sem tirar a parede de ninguém.
    await modelo('2 quartos'); await p.locator('.cs-niveis .ver').click(); await p.locator('.cs-camadas').getByRole('switch', { name: 'Telhado' }).click(); await p.locator('.cs-niveis .ver').click(); await p.waitForTimeout(200);
    const borda = await p.evaluate(() => { const g = document.querySelector('.cs-svg .cp-tel'), r = g.querySelector('rect').getBoundingClientRect(), id = g.dataset.peca, quem = (x, y) => document.elementFromPoint(x, y)?.closest('[data-peca]')?.dataset.peca; let certos = 0, todos = 0; for (let i = 0; i < 40; i++) for (const d of [-4, -2, 0, 2, 4]) { todos++; if (quem(r.right + d, r.top + r.height * (0.1 + i * 0.02)) === id) certos++; } return { certos, todos, x: r.right + 3, y: r.top + r.height * 0.37 }; });
    t('a borda do telhado responde em toda a volta', borda.certos === borda.todos, borda); await p.mouse.click(borda.x, borda.y); await p.waitForTimeout(150); t('clicar perto da borda escolhe o telhado', (await conta(p, '.cp-tel.on')) === 1 && /telha/i.test(await p.locator('.cs-peca-hd').innerText())); await p.screenshot({ path: `${out}/casa-uso-telhado.png` });
    await p.locator('.cs-num', { hasText: 'Beiral' }).locator('input').fill('0'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    const roubo = await p.evaluate(() => { const tel = document.querySelector('.cs-svg .cp-tel').dataset.peca; return [...document.querySelectorAll('.cs-svg .cp-par')].filter((e) => { const r = e.querySelector('.c').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[data-peca]')?.dataset.peca === tel; }).length; }); t('telhado sem beiral: a parede debaixo da borda continua sendo a parede', roubo === 0, roubo);
    // Uso escolhido na lista dá nome ao cômodo; preço absurdo volta ao que era.
    await modelo('Do zero'); await ferr(p, 'Cômodo'); await arrasta(p, [1, 1], [5, 4]); await p.keyboard.press('Escape'); await clica(p, 3, 2.5); const nome = () => p.locator('.cs-num', { hasText: 'Nome' }).locator('input').inputValue(); t('cômodo novo nasce sem uso no nome', /^Cômodo/.test(await nome()), await nome());
    await p.locator('.cs-num', { hasText: 'Uso' }).locator('button, select').first().click(); await p.getByRole('option', { name: 'Quarto', exact: true }).click(); await p.waitForTimeout(200); t('escolhido o uso, o nome acompanha', (await nome()) === 'Quarto', await nome());
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); const antes = await valor(p); await p.locator('.cs-avisos li', { hasText: 'sem pilares e vigas' }).getByRole('button', { name: 'Resolver' }).click(); await p.waitForTimeout(250); t('Resolver pilares e vigas: o valor sobe e eles aparecem na planta', (await valor(p)) > antes && (await conta(p, '.cp-pilar')) >= 4 && (await conta(p, '.cp-viga')) >= 4, [antes, await valor(p), await conta(p, '.cp-pilar'), await conta(p, '.cp-viga')]); await p.screenshot({ path: `${out}/casa-uso-pilares.png` });
    // Um pilar posto à mão não é a estrutura: o aviso continua, e Resolver conta só o que entrou.
    { await p.keyboard.press('Control+z'); await p.waitForTimeout(200); await ferr(p, 'Pilar'); await clica(p, 3, 2.5); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(200); const av = p.locator('.cs-avisos li', { hasText: '1 pilar' }), tem = await av.count(), v0 = await valor(p); if (tem) await av.getByRole('button', { name: 'Resolver' }).click(); await p.waitForTimeout(250); const np = await conta(p, '.cp-pilar'), nv = await conta(p, '.cp-viga'), diz = await p.locator('.cs-dica').first().innerText(); t('um pilar posto à mão: o aviso continua, e Resolver diz quantos entraram', tem === 1 && np > 4 && diz.includes(`${np - 1} pilares e ${nv} vigas`) && (await valor(p)) > v0, [tem, np, nv, diz]); }
    await p.locator('.cs').getByRole('tab', { name: 'Orçamento' }).click(); await p.locator('.cs-orc').waitFor(); const total = () => p.locator('.v3-title span').innerText(), preco = p.locator('.cs-preco input').first(), v0 = await total(), era = await preco.inputValue(); await preco.fill('9'.repeat(30)); await p.keyboard.press('Enter'); await p.waitForTimeout(200); t('preço absurdo volta ao que era', (await preco.inputValue()) === era && (await total()) === v0, [era, await preco.inputValue(), v0, await total()]);
    await p.close();
  },
  /** O que a tela diz e mostra a cada passo: nada muda na conta sem a pessoa saber por quê. */
  async recados() {
    const p = await abrir({ viewport: { width: 1366, height: 768 } }), dica = () => p.locator('.cs-dica').first().innerText(), desfazer = p.locator('.cs-top').getByRole('button', { name: /^Desfazer/ }), escolhe = async (lista, item) => { await p.locator('.cs-painel').getByRole('button', { name: lista, exact: true }).click(); await p.getByRole('option', { name: item, exact: true }).click(); await p.waitForTimeout(200); };
    await p.locator('.cs-card.novo').click(); await p.waitForTimeout(200); t('do zero: não há o que desfazer', await desfazer.isDisabled());
    // Medida digitada: o desenho já tem o tamanho escrito, e não o do ponteiro.
    await clica(p, 0, 0); await p.waitForTimeout(120); t('dado o primeiro canto, a dica diz o passo que falta', /canto oposto/.test(await dica()), await dica()); const m = await px(p, 1.5, 1.5), k = (await px(p, 1, 0)).x - (await px(p, 0, 0)).x; await p.mouse.move(m.x, m.y); await p.keyboard.type('5x4'); await p.waitForTimeout(120); const r = await p.locator('.cs-svg .cs-ret').first().boundingBox(); t('digitada a medida, o desenho tem 5 × 4', Math.abs(r.width / k - 5.15) < 0.1 && Math.abs(r.height / k - 4.15) < 0.1, [r.width / k, r.height / k]); await p.screenshot({ path: `${out}/casa-recados-medida.png` }); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    await arrasta(p, [0, 4.15], [3, 7]); await arrasta(p, [3, 4.15], [5, 7]); t('três cômodos', (await conta(p, '.cp-amb')) === 3, await areas(p));
    // O recado de que não coube sai da tela assim que a peça entra.
    await ferr(p, 'Porta'); await clica(p, 1.5, 2); await p.waitForTimeout(100); const nega = await dica(); await clica(p, 4, 4.15); await p.waitForTimeout(120); const coube = await dica(); t('o recado de que não coube sai quando a peça entra', /não cabe/.test(nega) && (await conta(p, '.cp-abg')) === 1 && !/não cabe/.test(coube), [nega, coube]); await p.keyboard.press('Control+z'); await p.waitForTimeout(120); await p.keyboard.press('Escape');
    // Errou de novo antes de o recado sair: ele conta o tempo do último erro, não do primeiro.
    { await ferr(p, 'Porta'); await clica(p, 1.5, 2); await p.waitForTimeout(2600); await clica(p, 2.5, 2.5); await p.waitForTimeout(1500); const segue = await dica(); await p.waitForTimeout(2600); const saiu = await dica(); t('o segundo erro seguido renova o recado, e depois ele sai', /não cabe/.test(segue) && !/não cabe/.test(saiu), [segue, saiu]); await p.keyboard.press('Escape'); }
    // Porta: depois do clique fica uma só na tela. O clique duplo não põe outra, e longe dali a próxima aparece.
    await ferr(p, 'Porta'); await clica(p, 1.5, 4.15); await p.waitForTimeout(120); const uma = [await conta(p, '.cp-abg'), await conta(p, '.cs-fant')]; await clica(p, 1.5, 4.15); await p.waitForTimeout(100); const dupla = await conta(p, '.cp-abg'), lg = await px(p, 1.5, 0); await p.mouse.move(lg.x, lg.y); await p.waitForTimeout(100); t('porta posta: uma só, sem outra por cima', uma.join() === '1,0' && dupla === 1 && (await conta(p, '.cs-fant')) === 1, [uma, dupla, await conta(p, '.cs-fant')]);
    // Desfeita ou apagada a porta, o mesmo clique põe de novo.
    await p.keyboard.press('Escape'); await ferr(p, 'Porta'); await clica(p, 4, 4.15); await p.waitForTimeout(120); const duas = await conta(p, '.cp-abg'); await p.keyboard.press('Control+z'); await p.waitForTimeout(120); const volta1 = await conta(p, '.cp-abg'); await clica(p, 4, 4.15); await p.waitForTimeout(120); const denovo = await conta(p, '.cp-abg'); await p.keyboard.press('Control+z'); await p.waitForTimeout(100); t('porta desfeita: clicar no mesmo ponto põe de novo', [duas, volta1, denovo].join() === '2,1,2' && (await conta(p, '.cp-abg')) === 1, [duas, volta1, denovo]);
    // Medida digitada e clique, em vez de Enter: vale o que está desenhado. O balão fica dentro da planta mesmo quando o cômodo passa da borda.
    { await ferr(p, 'Cômodo'); await clica(p, 7, 0); const q = await px(p, 8, 1); await p.mouse.move(q.x, q.y); await p.keyboard.type('3x40'); await p.waitForTimeout(120); const pl = await p.locator('.cs-svg').boundingBox(), ba = await p.locator('.cs-balao').first().boundingBox(); t('medida que passa da borda: o balão continua à vista', ba.y >= pl.y && ba.y + ba.height <= pl.y + pl.height, [ba, pl]); for (let i = 0; i < 2; i++) await p.keyboard.press('Backspace'); await p.keyboard.type('2'); await p.waitForTimeout(100); const n0 = await conta(p, '.cp-amb'); await clica(p, 8, 1); await p.waitForTimeout(150); const as = await areas(p); t('medida digitada e clique: entra o cômodo do tamanho desenhado', (await conta(p, '.cp-amb')) === n0 + 1 && as.includes('6 m²'), as); await p.keyboard.press('Control+z'); await p.waitForTimeout(120); }
    // Pilar: vários tamanhos com preço; perto da parede, ele entra nela.
    await ferr(p, 'Pilar'); const ps = await p.locator('.cs-pc').allInnerTexts(); t('pilares no catálogo, cada um com o seu preço', ps.length === 5 && ps.every((x) => /R\$/.test(x)) && new Set(ps.map((x) => x.match(/R\$\s[\d.]+/)[0])).size === 5, ps); const cartao = p.locator('.cs-pc', { hasText: '20 × 40' }), custa = Number((await cartao.locator('b').innerText()).replace(/[^\d]/g, '')), v0 = await valor(p); await cartao.click(); await clica(p, 5, 2); await p.waitForTimeout(150);
    // Clique duplo põe uma peça só: duas no mesmo ponto cobrariam em dobro sem ninguém ver.
    { const dobro = []; for (const [f, s] of [['Pilar', '.cp-pilar'], ['Móvel', '.cp-mov'], ['Escada', '.cp-esc']]) { await ferr(p, f); const n0 = await conta(p, s), q = await px(p, 2.5, 2); await p.mouse.move(q.x - 5, q.y - 5); await p.mouse.move(q.x, q.y); await p.mouse.dblclick(q.x, q.y); await p.waitForTimeout(150); const n1 = await conta(p, s); await p.mouse.move(q.x + 60, q.y); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150); dobro.push([f, n1 - n0, (await conta(p, s)) - n1]); for (let i = 0; i < 3 && (await conta(p, s)) > n0; i++) { await p.keyboard.press('Control+z'); await p.waitForTimeout(100); } } t('clique duplo põe uma peça só, e quem sai e volta põe outra', dobro.every(([, a, b]) => a === 1 && b === 1), dobro);
      // Empurrada com as setas, a peça deixou o lugar livre: a sombra volta, e o mesmo clique põe outra.
      { await ferr(p, 'Pilar'); const s = '.cp-pilar', n0 = await conta(p, s), q = await px(p, 2.5, 2); await p.mouse.move(q.x - 5, q.y - 5); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(120); const s0 = await conta(p, '.cs-ret'); for (let i = 0; i < 3; i++) await p.keyboard.press('Shift+ArrowRight'); await p.waitForTimeout(120); const s1 = await conta(p, '.cs-ret'); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150); const n2 = await conta(p, s); t('peça empurrada com as setas: o lugar ficou livre, e o clique põe outra', n2 === n0 + 2 && s0 === 0 && s1 === 1, [n0, s0, s1, n2]); for (let i = 0; i < 6 && (await conta(p, s)) > n0; i++) { await p.keyboard.press('Control+z'); await p.waitForTimeout(100); } }
      // Com Apagar, o segundo clique cairia no cômodo que estava embaixo do móvel.
      await ferr(p, 'Móvel'); await clica(p, 2.5, 2); await p.waitForTimeout(150); const m0 = await conta(p, '.cp-mov'), a0 = await conta(p, '.cp-amb'), q = await px(p, 2.5, 2); await ferr(p, 'Apagar'); await p.mouse.move(q.x, q.y); await p.mouse.dblclick(q.x, q.y); await p.waitForTimeout(200); const m1 = await conta(p, '.cp-mov'), a1 = await conta(p, '.cp-amb'); await p.waitForTimeout(500); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(200); const a2 = await conta(p, '.cp-amb'); t('clique duplo com Apagar tira só o móvel, e outro clique depois tira o cômodo', m1 === m0 - 1 && a1 === a0 && a2 === a0 - 1, [m0, m1, a0, a1, a2]); for (let i = 0; i < 4 && ((await conta(p, '.cp-amb')) < a0 || (await conta(p, '.cp-mov')) >= m0); i++) { await p.keyboard.press('Control+z'); await p.waitForTimeout(100); }
      await ferr(p, 'Pilar'); await cartao.click(); }
    // Com Shift a peça cai onde a mão está, e a sombra mostra isso.
    { const c0 = await conta(p, '.cp-pilar'), q = await px(p, 2.03, 0.12), caixas = (s) => p.locator('.cs-svg ' + s).last().evaluate((e) => { const b = e.getBBox(); return [b.x, b.y, b.width, b.height].map((v) => +v.toFixed(2)); }); await p.keyboard.down('Shift'); await p.mouse.move(q.x - 3, q.y - 3); await p.mouse.move(q.x, q.y); await p.waitForTimeout(120); const sombra = await caixas('.cs-ret'); await p.mouse.down(); await p.mouse.up(); await p.keyboard.up('Shift'); await p.waitForTimeout(150); const caiu = await caixas('.cp-pilar'); t('com Shift, a sombra do pilar mostra onde ele cai', (await conta(p, '.cp-pilar')) === c0 + 1 && sombra.join() === caiu.join(), [sombra, caiu]); await p.keyboard.press('Control+z'); await p.waitForTimeout(100); }
    const pil = await p.locator('.cs-svg .cp-pilar').evaluate((e) => { const b = e.getBBox(); return [b.x + b.width / 2, b.width, b.height].map((v) => +v.toFixed(2)); }); t('o pilar encostado entra na parede, com o lado comprido nela, e soma o preço do cartão', Math.abs(pil[0] - 5.15) < 0.02 && pil[1] === 0.2 && pil[2] === 0.4 && Math.abs((await valor(p)) - v0 - custa) <= 1, [pil, v0, custa, await valor(p)]); await p.screenshot({ path: `${out}/casa-recados-pilar.png` });
    // Limite aberto por cima da parede: abre só aquele trecho.
    await ferr(p, 'Parede'); await p.locator('.cs-pc', { hasText: 'Limite aberto' }).click(); const v1 = await valor(p), c1 = await conta(p, '.cp-amb'); await clica(p, 3, 4.15); await clica(p, 4.5, 4.15); await p.keyboard.press('Escape'); await p.waitForTimeout(200); t('limite aberto por cima da parede abre o trecho e baixa o valor', (await conta(p, '.cp-par.aberto')) === 1 && (await conta(p, '.cp-amb')) === c1 && (await valor(p)) < v1, [await conta(p, '.cp-par.aberto'), c1, await conta(p, '.cp-amb'), v1, await valor(p)]); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
    // Parede trocada por muro: os cômodos saem da conta, e a tela diz quais.
    await ferr(p, 'Selecionar'); await clica(p, 0.6, 4.15); await p.waitForTimeout(150); const v2 = await valor(p); await escolhe('Material', 'Muro de bloco de concreto'); const diz = await dica(); t('parede trocada por muro: o recado diz quem saiu e como voltar', (await valor(p)) < v2 && /Cômodo 1/.test(diz) && /Cômodo 2/.test(diz) && /Cômodo 3/.test(diz) && /Desfazer|desfaça/.test(diz), [v2, await valor(p), diz]); await p.screenshot({ path: `${out}/casa-recados-muro.png` }); await p.keyboard.press('Control+z'); await p.waitForTimeout(150); t('e desfazer traz os três de volta', (await valor(p)) === v2 && (await conta(p, '.cp-amb')) === 3);
    // Dois pavimentos: cada aviso diz de onde é, e o da escada já traz a escada para a mão.
    await p.keyboard.press('Escape'); await p.getByRole('button', { name: 'Pavimento', exact: true }).click(); await p.waitForTimeout(250); const avisos = await p.locator('.cs-avisos li').allInnerTexts(); t('com dois pavimentos, cada aviso diz de qual deles é', avisos.length > 3 && avisos.every((x) => /térreo|superior|a casa/i.test(x)), avisos);
    await p.locator('.cs-avisos li', { hasText: 'Falta a escada' }).getByRole('button', { name: 'Pôr' }).click(); await p.waitForTimeout(200); t('falta a escada: o botão leva ao térreo com a escada na mão', (await p.locator('.cs-ferr button.on').innerText()) === 'Escada' && (await p.locator('.cs-niveis button.on').innerText()) === 'Térreo' && /escada/i.test(await dica()), await dica()); await p.screenshot({ path: `${out}/casa-recados-escada.png` });
    // Posta a escada, o recado de como pôr sai. Trocada a ferramenta sem pôr, também.
    { const tem = await conta(p, '.cp-esc'), a = await areas(p), q = await px(p, 2.5, 2); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(250); const pos = (await conta(p, '.cp-esc')) - tem, diz = await dica(); await p.keyboard.press('Control+z'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); await ferr(p, 'Selecionar'); await p.waitForTimeout(150); await p.locator('.cs-avisos li', { hasText: 'Falta a escada' }).getByRole('button', { name: 'Pôr' }).click(); await p.waitForTimeout(150); const manda = await dica(); await ferr(p, 'Selecionar'); await p.waitForTimeout(150); const outra = await dica(); t('o recado de pôr a escada sai quando ela entra ou a ferramenta muda', pos === 1 && !/abre o vão/.test(diz) && /abre o vão/.test(manda) && !/abre o vão/.test(outra), [a, pos, diz, manda, outra]); }
    // Outro modelo: dá para voltar sem trocar, e quem troca sabe como trazer a casa de volta.
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await ferr(p, 'Selecionar'); const v3 = await valor(p); await p.getByRole('button', { name: 'Começar de outro modelo' }).click(); await p.locator('.cs-comeco').waitFor(); await p.screenshot({ path: `${out}/casa-recados-modelo.png` }); await p.getByRole('button', { name: 'Voltar para a casa' }).click(); await p.waitForTimeout(200); t('voltar da escolha de modelo deixa a casa como estava', (await p.locator('.cs-comeco').count()) === 0 && (await valor(p)) === v3, [v3, await valor(p)]);
    await p.getByRole('button', { name: 'Começar de outro modelo' }).click(); await p.locator('.cs-card', { hasText: 'Kitnet' }).first().click(); await p.waitForTimeout(300); const d3 = await dica(), v4 = await valor(p); await desfazer.click(); await p.waitForTimeout(200); t('trocada a casa, a tela diz como voltar, e volta', /Desfazer traz a de antes/.test(d3) && v4 !== v3 && (await valor(p)) === v3, [d3, v3, v4, await valor(p)]);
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
    const mo = await p.locator('.react-flow__node-image').first().evaluate((n) => { const c = n.querySelector('.image'), i = n.querySelector('img'); return { moldura: [n.offsetWidth, n.offsetHeight], cartao: [c.offsetWidth, c.offsetHeight], corte: Math.abs(i.offsetWidth / i.offsetHeight / (i.naturalWidth / i.naturalHeight) - 1) }; }); t('a imagem enche a moldura, sem cortar a planta', mo.moldura.join() === mo.cartao.join() && mo.corte < 0.02, mo);
    // Foto solta no quadro, sem tamanho gravado: entra com a largura de sempre, e não com o tamanho do arquivo. Esticada, enche a moldura.
    { const { page: q } = await emBranco(); await q.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1366; c.height = 768; const g = c.getContext('2d'); g.fillStyle = '#3b82f6'; g.fillRect(0, 0, 1366, 768); const d = new DataTransfer(); d.items.add(new File([await new Promise((r) => c.toBlob(r, 'image/png'))], 'print.png', { type: 'image/png' })); const alvo = document.querySelector('.react-flow__pane'); for (const e of ['dragenter', 'dragover', 'drop']) alvo.dispatchEvent(new DragEvent(e, { dataTransfer: d, clientX: 400, clientY: 250, bubbles: true, cancelable: true })); });
      const foto = q.locator('.react-flow__node-image'), mede = () => foto.first().evaluate((n) => { const c = n.querySelector('.image'); return { moldura: [n.offsetWidth, n.offsetHeight], cartao: [c.offsetWidth, c.offsetHeight] }; }); await foto.first().waitFor(); await q.waitForTimeout(700); const solta = await mede(); t('foto solta no quadro entra com a largura de sempre', solta.moldura[0] === 280 && solta.moldura[1] < 260, solta);
      await foto.first().click(); await q.waitForTimeout(200); const h = await foto.first().locator('.react-flow__resize-control.handle.bottom.right').boundingBox(); await q.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await q.mouse.down(); await q.mouse.move(h.x + 160, h.y + 120, { steps: 6 }); await q.mouse.up(); await q.waitForTimeout(400); const esticada = await mede(); t('foto esticada enche a moldura', esticada.moldura[0] > solta.moldura[0] + 60 && esticada.moldura.join() === esticada.cartao.join(), [solta, esticada]); await q.close(); }
    // modelo pronto da galeria
    await modelo('3D e orçamento', 'Projeto de sobrado'); await p.getByRole('button', { name: 'Ajustar à tela' }).click(); await p.waitForTimeout(700); t('o modelo entra com card, premissas e etapas', await p.locator('.react-flow__node-casa').count() === 2 && await p.locator('.cs-el', { hasText: 'Sobrado de 3 quartos' }).count() === 1);
    await p.getByRole('button', { name: 'Ajustar à tela' }).click(); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/casa-modelo.png` });
    await p.close();
  },
  /** O card da casa no quadro: Enter e "Editar conteúdo" abrem o projeto, e a imagem exportada tem as mesmas paredes da tela. */
  async card() {
    const { page: p } = await emBranco(); await p.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await p.getByText('Criar aqui…').first().click(); await p.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-card', { hasText: '2 quartos' }).first().click(); await p.locator('.cs-svg').waitFor(); await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.waitForTimeout(500);
    const el = p.locator('.cs-el').first(), abriu = async () => { await p.waitForTimeout(700); const n = await p.locator('.v3d.cs').count(); if (n) { await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.waitForTimeout(400); } await p.keyboard.press('Escape'); await p.waitForTimeout(250); return n; };
    await el.click({ position: { x: 60, y: 20 } }); await p.keyboard.press('Enter'); t('Enter no card abre o projeto', (await abriu()) === 1);
    await el.click({ button: 'right', position: { x: 60, y: 20 } }); await p.getByRole('menuitem', { name: /Editar conteúdo/ }).click(); t('"Editar conteúdo" abre o projeto', (await abriu()) === 1);
    // Quanta tinta de parede há no card, na tela e no arquivo, na mesma escala.
    await p.mouse.click(1000, 700); await p.waitForTimeout(300); const cx = await el.boundingBox(), tela = await el.screenshot({ path: `${out}/casa-card-tela.png` });
    await p.keyboard.press('Control+Shift+E'); const d = p.getByRole('dialog', { name: 'Exportar imagem' }); await d.waitFor(); await p.waitForTimeout(500);
    const [bx] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), d.getByRole('button', { name: /Salvar PNG/ }).last().click()]); await bx.saveAs(`${out}/casa-card-exportado.png`);
    const tinta = (b64) => p.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d'); g.drawImage(i, 0, 0); const { data } = g.getImageData(0, 0, i.width, i.height); let n = 0; for (let q = 0; q < data.length; q += 4) if (data[q + 3] > 200 && data[q] < 70 && data[q + 1] < 70 && data[q + 2] < 75) n++; return { n, w: i.width, h: i.height }; }, b64);
    const a = await tinta(tela.toString('base64')), b = await tinta(fs.readFileSync(`${out}/casa-card-exportado.png`).toString('base64')), zoom = await p.evaluate(() => Number(/scale\(([\d.]+)\)/.exec(document.querySelector('.react-flow__viewport').style.transform)[1])), naTela = a.n / (cx.width / zoom) ** 2 / (a.w / cx.width * zoom) ** 2, noArquivo = b.n / (cx.width / zoom) ** 2 / 4;
    t('a planta exportada tem as mesmas paredes da tela', noArquivo > naTela * 0.6 && noArquivo < naTela * 2.5, { naTela, noArquivo, a, b, zoom }); await p.close();
  },
  /** Criar a casa pelo celular: dedo parado no fundo do quadro vale como o botão direito. */
  async segura() {
    const { page: p, final } = await emBranco({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await p.setViewportSize(final); await p.waitForTimeout(400);
    const dedos = await dedosDe(p), menu = () => p.getByRole('menuitem', { name: 'Criar aqui…' }).count(), q = { x: 300, y: 640 };
    await dedos('touchStart', q); await p.waitForTimeout(150); await dedos('touchEnd'); await p.waitForTimeout(700); t('toque rápido não abre o menu', (await menu()) === 0);
    await dedos('touchStart', q); for (let i = 1; i <= 5; i++) { await dedos('touchMove', { x: q.x - i * 8, y: q.y }); await p.waitForTimeout(30); } await p.waitForTimeout(700); t('arrastar o quadro não abre o menu', (await menu()) === 0); await dedos('touchEnd'); await p.waitForTimeout(200);
    await dedos('touchStart', q); await dedos('touchStart', q, { x: 120, y: 700 }); await p.waitForTimeout(800); t('dois dedos não abrem o menu', (await menu()) === 0); await dedos('touchEnd'); await p.waitForTimeout(200);
    await dedos('touchStart', q); await p.waitForTimeout(750); t('dedo parado abre o menu do quadro', (await menu()) === 1); await dedos('touchEnd'); await p.waitForTimeout(400); t('soltar o dedo não fecha o menu nem escolhe nada', (await menu()) === 1); await p.screenshot({ path: `${out}/casa-segura.png` });
    if (await menu()) { await p.getByRole('menuitem', { name: 'Criar aqui…' }).tap(); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/casa-segura-lista.png` }); await p.getByRole('option', { name: /^Projeto de casa\./ }).first().tap(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/casa-segura-card.png` }); await p.getByRole('button', { name: 'Abrir projeto' }).tap(); await p.locator('.cs-comeco').waitFor(); t('dali sai o card, e o projeto abre', (await p.locator('.cs-comeco').count()) === 1); }
    await p.close();
  },
  async celular() {
    const p = await abrir({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await p.screenshot({ path: `${out}/casa-cel-comeco.png` });
    await p.locator('.cs-card.novo').tap(); await p.waitForTimeout(300);
    const toca = async (x, y) => { const q = await px(p, x, y); await p.touchscreen.tap(q.x, q.y); await p.waitForTimeout(80); };
    await toca(2, 2); await toca(8, 6); await p.waitForTimeout(250); t('celular: dois toques fazem um cômodo', (await conta(p, '.cp-amb')) === 1);
    const v = await p.locator('.cs-puxa b').innerText(); t('celular: o valor fica à vista', /R\$\s[1-9]/.test(v), v);
    await ferr(p, 'Porta'); await toca(5, 6); t('celular: toque põe a porta', (await conta(p, '.cp-abg')) === 1); await p.screenshot({ path: `${out}/casa-cel-planta.png` });
    const mb = await p.getByRole('button', { name: 'Mostrar' }).boundingBox(), nb = await p.locator('.cs-niveis').boundingBox(); t('celular: o botão Mostrar aparece inteiro, sem rolar', mb.x >= nb.x && mb.x + mb.width <= nb.x + nb.width, [mb, nb]);
    await p.getByRole('button', { name: 'Mostrar' }).tap(); await p.waitForTimeout(150); const cb = await p.locator('.cs-camadas').boundingBox(); t('celular: a lista do Mostrar cabe na tela', cb.x >= 0 && cb.x + cb.width <= 390 && cb.y > 100, cb); await p.screenshot({ path: `${out}/casa-cel-mostrar.png` }); await p.getByRole('button', { name: 'Mostrar' }).tap();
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
    // Todo botão e campo com lugar para o dedo: no resumo, na parede, na porta, no cômodo e no orçamento.
    const baixos = () => p.locator('.cs :is(button, .cs-inp, .cs-sel, input:not(.cs-inp *))').evaluateAll((es) => es.map((e) => [e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24) || e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width > 0 && (r.height < 35.5 || r.width < 31.5)).map(([n, r]) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`));
    await p.getByRole('button', { name: 'Voltar ao resumo' }).tap(); await p.waitForTimeout(250); let bx = await baixos(); t('celular: o resumo tem botões do tamanho do dedo', (await p.locator('.cs-resumo').count()) === 1 && !bx.length, bx);
    for (const [nome, x, y] of [['a parede', 6.5, 6], ['a porta', 5, 6], ['o cômodo', 7.4, 3]]) { if (await p.locator('.cs.painel').count()) await p.locator('.cs-puxa').tap(); await p.waitForTimeout(300); await toca(x, y); await p.waitForTimeout(150); await p.locator('.cs-puxa').tap(); await p.waitForTimeout(300); bx = await baixos(); t(`celular: ${nome} tem botões do tamanho do dedo`, (await p.locator('.cs-peca').count()) === 1 && !bx.length, [await p.locator('.cs-peca h2').allInnerTexts(), bx]); if (nome === 'a parede') await p.screenshot({ path: `${out}/casa-cel-parede.png` }); }
    await p.getByRole('tab', { name: 'Orçamento' }).tap(); await p.waitForTimeout(400); bx = await baixos(); t('celular: o orçamento tem botões do tamanho do dedo', !bx.length, bx); await p.screenshot({ path: `${out}/casa-cel-orcamento.png` });
    // A tabela corre de lado e o nome do item fica à vista, com o cabeçalho por cima dele.
    const tab = await p.locator('.cs-tab').evaluate((e) => { e.scrollLeft = 300; e.scrollTop = 160; const r = e.getBoundingClientRect(), th = e.querySelector('thead th').getBoundingClientRect(), nomes = [...e.querySelectorAll('tbody tr:not(.et) > :first-child')].map((x) => x.getBoundingClientRect()).filter((x) => x.bottom > th.bottom && x.top < r.bottom); return { correu: e.scrollLeft, fora: nomes.filter((x) => x.left < r.left - 1 || x.left > r.left + 1).length, linhas: nomes.length, topo: document.elementFromPoint(th.left + 20, th.top + th.height / 2)?.tagName }; }); await p.waitForTimeout(150); t('celular: a tabela corre de lado e o nome do item continua à vista', tab.correu > 100 && tab.linhas > 2 && !tab.fora && tab.topo === 'TH', tab); await p.screenshot({ path: `${out}/casa-cel-orcamento-lado.png` });
    // Item avulso: o nome e a lixeira cabem na coluna presa, e a lixeira nunca passa por cima do preço.
    await p.getByRole('button', { name: 'Adicionar item' }).tap(); await p.waitForTimeout(200); const avulso = []; for (const x of [0, 60, 120, 200, 260]) avulso.push(await p.locator('.cs-tab').evaluate((e, x) => { e.scrollLeft = x; e.scrollTop = e.scrollHeight; const cel = e.querySelector('.cs-extra').closest('td').getBoundingClientRect(), lixo = e.querySelector('.cs-extra .btn').getBoundingClientRect(), nome = e.querySelector('.cs-extra input').getBoundingClientRect(); return { lixo: [Math.round(lixo.width), Math.round(lixo.height)], dentro: lixo.right <= cel.right + 1 && nome.right <= cel.right + 1 && lixo.left >= cel.left, nome: Math.round(nome.width) }; }, x)); t('celular: a lixeira do item avulso fica na coluna do nome, do tamanho do dedo', avulso.every((a) => a.dentro && a.lixo[0] >= 36 && a.lixo[1] >= 32 && a.nome >= 100), avulso); await p.screenshot({ path: `${out}/casa-cel-avulso.png` });
    // Ferramenta com muitas opções: uma linha só, para a casa aparecer. Dois pavimentos: o Tirar cabe no menu.
    await p.getByRole('tab', { name: 'Planta' }).tap(); await p.waitForTimeout(300); await ferr(p, 'Telhado'); await p.waitForTimeout(200); const barra = await p.locator('.cs-opbar').boundingBox(); t('celular: com o telhado na mão, as opções ocupam uma linha e a dica', barra.height < 90, barra); await ferr(p, 'Cômodo'); await p.waitForTimeout(150); const vago = await p.locator('.cs-ops').evaluate((e) => { const r = e.getBoundingClientRect(), fim = Math.max(...[...e.querySelectorAll('button')].map((x) => x.getBoundingClientRect().right)); return r.right - fim < 24 ? 'cheia' : !!document.elementFromPoint((fim + r.right) / 2, r.top + r.height / 2)?.closest('.cs-svg'); }); t('celular: ao lado das opções, o toque chega à planta', vago === true || vago === 'cheia', vago); await ferr(p, 'Telhado'); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/casa-cel-telhado.png` }); await ferr(p, 'Selecionar'); await p.waitForTimeout(150);
    if (await p.locator('.cs.painel').count()) { await p.locator('.cs-puxa').tap(); await p.waitForTimeout(300); } await p.getByRole('button', { name: 'Pavimento', exact: true }).tap(); await p.waitForTimeout(300); const mais = await p.getByRole('button', { name: 'Pavimento', exact: true }).boundingBox(), menu = await p.locator('.cs-niveis').boundingBox(); t('celular: com dois pavimentos, o botão de criar outro cabe no menu e no dedo', mais.width >= 38 && mais.x + mais.width <= menu.x + menu.width + 1 && (await p.getByRole('button', { name: 'Tirar Superior' }).count()) === 0, [mais, menu]); await p.screenshot({ path: `${out}/casa-cel-dois.png` });
    await p.locator('.cs-puxa').tap(); await p.waitForTimeout(300); const tirar = p.getByRole('button', { name: 'Tirar Superior' }); await tirar.scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/casa-cel-tirar.png` }); const tb = await tirar.boundingBox(); await tirar.tap(); await p.waitForTimeout(250); t('celular: o Tirar fica no painel, com nome e do tamanho do dedo', tb.height >= 36 && tb.width >= 38 && (await p.locator('.cs-niveis.varios').count()) === 0, tb);
    // O recado cabe na tela em pé.
    await p.getByRole('tab', { name: 'Orçamento' }).tap(); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Pôr no quadro' }).tap(); await p.waitForTimeout(350); const rec = await p.locator('.toast').last().boundingBox(); t('celular: o recado cabe na tela', rec.x >= 0 && rec.x + rec.width <= 390, rec); await p.screenshot({ path: `${out}/casa-cel-recado.png` });
    await p.close();
  },
  // dedos: um coloca, desenha e arrasta; dois só mexem no zoom, com qualquer ferramenta
  async toque() {
    const p = await abrir({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), dedos = await dedosDe(p), custo = async () => Number((await p.locator('.cs-puxa b').innerText()).replace(/[^\d]/g, ''));
    await p.locator('.cs-card.novo').tap(); await p.waitForTimeout(300);
    const toca = async (x, y) => { const q = await px(p, x, y); await p.touchscreen.tap(q.x, q.y); await p.waitForTimeout(80); };
    const leva = async (de, ate, meio, fim = 'touchEnd') => { const a = await px(p, ...de), b = await px(p, ...ate); await dedos('touchStart', a); for (let i = 1; i <= 6; i++) { await dedos('touchMove', { x: a.x + ((b.x - a.x) * i) / 6, y: a.y + ((b.y - a.y) * i) / 6 }); await p.waitForTimeout(20); } const m = meio ? await meio() : null; await dedos(fim); await p.waitForTimeout(150); return m; };
    const k = () => p.evaluate(() => Number([...document.querySelector('.cs-svg').children].find((e) => e.hasAttribute('transform')).getAttribute('transform').match(/-?[\d.]+/g)[2]));
    /** o segundo dedo chega um pouco depois do primeiro, como na vida real */
    const pinca = async (x, y, junto) => { const m = await px(p, x, y), a = { ...m }, b = { x: m.x + (m.x > 200 ? -110 : 110), y: m.y + 14 }, k0 = await k(), s = Math.sign(a.x - b.x); if (junto) await dedos('touchStart', a, b); else { await dedos('touchStart', a); await p.waitForTimeout(50); await dedos('touchStart', a, b); } for (let i = 0; i < 6; i++) { a.x -= s * 3; b.x += s * 3; await dedos('touchMove', a, b); await p.waitForTimeout(20); } const mostra = await p.locator('.cs-svg .cs-ret, .cs-svg .cs-fant').count(); await dedos('touchMove', a); await dedos('touchEnd'); await p.waitForTimeout(150); return { zoom: (await k()) / k0, mostra }; };
    const tudo = async () => [await conta(p, '.cp-par'), await conta(p, '.cp-amb'), await conta(p, '.cp-abg'), await conta(p, '.cp-mov'), await custo()].join();
    await toca(2, 2); await toca(8, 6); await p.waitForTimeout(200); t('toque: o cômodo sai com dois toques', (await conta(p, '.cp-amb')) === 1);
    for (const f of ['Porta', 'Janela', 'Móvel', 'Pilar', 'Apagar', 'Cômodo', 'Parede', 'Selecionar']) for (const junto of [false, true]) {
      await ferr(p, f); await p.waitForTimeout(60); const antes = await tudo(), r = await pinca(5, 6, junto), depois = await tudo();
      t(`toque: dois dedos com ${f}${junto ? ' (juntos)' : ''} só mexem no zoom`, antes === depois && r.zoom < 0.95 && !r.mostra, [antes, depois, r]); await p.locator('.cs-zoom button').last().tap(); await p.waitForTimeout(80);
    }
    t('toque: dois dedos não escolhem peça', (await conta(p, '.on')) === 0, await conta(p, '.on'));
    // canto que nasceu na pinça some; canto que já estava posto continua valendo
    await ferr(p, 'Cômodo'); await pinca(3, 0.8); await toca(6, -1); t('toque: a pinça não deixa canto preso', (await conta(p, '.cp-amb')) === 1, await conta(p, '.cp-amb')); await pinca(4, 0.5); await toca(2.5, 1.2); await p.waitForTimeout(150); t('toque: o canto posto antes da pinça continua', (await conta(p, '.cp-amb')) === 2, await conta(p, '.cp-amb'));
    // um dedo leva a peça até o lugar e solta
    await ferr(p, 'Móvel'); let m = await leva([4, 3], [6, 4], () => conta(p, '.cs-ret')); t('toque: o móvel aparece embaixo do dedo e fica onde soltar', m === 1 && (await conta(p, '.cp-mov')) === 1 && (await conta(p, '.cs-ret')) === 0, [m, await conta(p, '.cp-mov'), await conta(p, '.cs-ret')]);
    await ferr(p, 'Porta'); m = await leva([5, 4], [8, 4], () => conta(p, '.cs-fant')); const giro = await p.locator('.cs-svg .cp-abg').first().getAttribute('transform').catch(() => ''); t('toque: a porta vai para a parede embaixo do dedo', m === 1 && (await conta(p, '.cp-abg')) === 1 && /rotate\(-?90/.test(giro), [m, await conta(p, '.cp-abg'), giro]);
    await ferr(p, 'Apagar'); const np = await conta(p, '.cp-par'); await leva([2, 4], [4, 4]); t('toque: passar o dedo com Apagar não apaga', (await conta(p, '.cp-par')) === np, [np, await conta(p, '.cp-par')]); await toca(2, 4); t('toque: um toque com Apagar apaga', (await conta(p, '.cp-par')) === np - 1, [np, await conta(p, '.cp-par')]);
    // Toque duplo: o segundo cai uns 20 px ao lado do primeiro, e vale um só. Mais tarde, no mesmo ponto, vale de novo.
    { const dupla = async (x, y) => { const q = await px(p, x, y); await p.touchscreen.tap(q.x - 10, q.y); await p.waitForTimeout(90); await p.touchscreen.tap(q.x + 10, q.y); await p.waitForTimeout(150); }, tem = async () => [await conta(p, '.cp-mov'), await conta(p, '.cp-pilar'), await conta(p, '.cp-amb')], de = await tem();
      await ferr(p, 'Móvel'); await dupla(2.5, 4); await ferr(p, 'Pilar'); await dupla(5, 5); const pos = await tem(); t('toque duplo põe uma peça só', pos[0] === de[0] + 1 && pos[1] === de[1] + 1, [de, pos]); await p.waitForTimeout(500); const q = await px(p, 5, 5); await p.touchscreen.tap(q.x + 12, q.y); await p.waitForTimeout(150); t('e um toque mais tarde, ali perto, põe outra', (await tem())[1] === de[1] + 2, await tem());
      await p.waitForTimeout(500); await ferr(p, 'Apagar'); const a = await tem(); await dupla(2.5, 4); const b = await tem(); t('toque duplo com Apagar tira o móvel e deixa o cômodo', b[0] === a[0] - 1 && b[2] === a[2], [a, b]); for (let i = 0; i < 5 && (await tem()).join() !== de.join(); i++) { await p.locator('.cs-top').getByRole('button', { name: /^Desfazer/ }).tap(); await p.waitForTimeout(150); } t('e desfazer volta tudo', (await tem()).join() === de.join(), [de, await tem()]); }
    // Selecionar: o dedo que treme não empurra a parede, e gesto cancelado devolve tudo
    await ferr(p, 'Selecionar'); const c0 = await custo(), q = await px(p, 8, 5); await dedos('touchStart', q); await dedos('touchMove', { x: q.x + 7, y: q.y }); await dedos('touchEnd'); await p.waitForTimeout(120); t('toque: tremer o dedo só escolhe a parede', (await custo()) === c0 && (await conta(p, '.cp-par.on')) === 1, [c0, await custo(), await conta(p, '.cp-par.on')]);
    m = await leva([8, 5], [9, 5], custo, 'touchCancel'); t('toque: gesto cancelado devolve o valor', m > c0 && (await custo()) === c0, [c0, m, await custo()]);
    await ferr(p, 'Pilar'); await toca(6, 5); t('toque: depois de cancelar, um dedo vale por um', (await conta(p, '.cp-pilar')) === 1, await conta(p, '.cp-pilar'));
    await p.screenshot({ path: `${out}/casa-toque.png` }); await p.close();
  },
  // quem só lê escolhe peça, dá zoom e anda pela planta; nada sai do lugar
  async leitor() {
    const p = await abrir({ hasTouch: true }), dedos = await dedosDe(p); await p.locator('.cs-card', { hasText: '2 quartos' }).first().click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.waitForTimeout(900);
    await p.evaluate(() => { dispatchEvent(new Event('trama:gravar')); const k = Object.keys(localStorage).find((x) => x.endsWith(':v1')), v = JSON.parse(localStorage[k]), s = v.state, eu = s.people[s.me]; s.owner = 'dona'; s.people = { ...s.people, dona: { ...eu, id: 'dona', name: 'Dona', role: 'dono' }, [s.me]: { ...eu, role: 'leitor' } }; localStorage[k] = JSON.stringify(v); });
    // abre de novo pela página inicial: no endereço de dentro, a versão de produção (feita para o app) não acha os próprios arquivos
    const u = new URL(p.url()).pathname; await p.goto(base + '/'); await p.waitForTimeout(500); await p.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, u); await p.locator('.ro-banner').waitFor(); await p.locator('.cs-el').getByRole('button', { name: 'Abrir projeto', exact: true }).click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(400);
    const vista = () => p.evaluate(() => [...document.querySelector('.cs-svg').children].find((e) => e.hasAttribute('transform')).getAttribute('transform')), escala = (v) => Number(v.match(/-?[\d.]+/g)[2]);
    const planta = async () => JSON.stringify([await valor(p), await p.locator('.cs-svg [data-peca]').evaluateAll((es) => es.map((e) => [e.getAttribute('data-peca'), e.getAttribute('transform'), e.querySelector('.cp-pega')?.getAttribute('points')]))]);
    const p0 = await planta(); await clica(p, 3.6, 0); await p.waitForTimeout(100); t('leitor: clicar escolhe a parede, sem bolinha de puxar', (await conta(p, '.cp-par.on')) === 1 && (await conta(p, '.cs-ponta')) === 0, [await conta(p, '.cp-par.on'), await conta(p, '.cs-ponta')]);
    for (const [nome, de, tecla] of [['a parede', [3.6, 0]], ['o canto', [0, 0]], ['o canto com Shift', [0, 0], 'Shift'], ['o móvel', [2, 2]], ['a porta', [0.6, 3.2]]]) {
      if (tecla) await p.keyboard.down(tecla); const v0 = await vista(), meio = await arrasta(p, de, [de[0] + 0.8, de[1] + 0.8], planta); if (tecla) await p.keyboard.up(tecla);
      t(`leitor: arrastar ${nome} anda pela planta e não mexe em nada`, meio === p0 && (await planta()) === p0 && (await vista()) !== v0, [meio === p0, (await planta()) === p0, v0, await vista()]);
    }
    const e0 = escala(await vista()), q = await px(p, 3, 3); await p.mouse.move(q.x, q.y); await p.mouse.wheel(0, -120); await p.waitForTimeout(120); const e1 = escala(await vista()); t('leitor: a roda do mouse dá zoom', e1 > e0, [e0, e1]);
    const a = await px(p, 2, 2), b = { x: a.x + 160, y: a.y + 20 }; await dedos('touchStart', a); await dedos('touchStart', a, b); for (let i = 1; i < 6; i++) await dedos('touchMove', { x: a.x - i * 6, y: a.y }, { x: b.x + i * 6, y: b.y }); await dedos('touchEnd'); await p.waitForTimeout(120); t('leitor: a pinça dá zoom e não mexe em nada', escala(await vista()) > e1 && (await planta()) === p0, [e1, escala(await vista())]);
    await p.getByRole('button', { name: 'Enquadrar a casa' }).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(80); const c = await px(p, 7.7, 3.5); await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(120); t('leitor: o toque do dedo escolhe a parede', (await conta(p, '.cp-par.on')) === 1 && (await planta()) === p0, await conta(p, '.cp-par.on'));
    // no orçamento, quem só lê troca a vista e baixa a planilha; preço, moeda e itens ficam como estão
    await p.keyboard.press('Escape'); await p.getByRole('tab', { name: 'Orçamento' }).or(p.getByRole('button', { name: 'Orçamento', exact: true })).first().click(); await p.locator('.cs-orc').waitFor(); await p.waitForTimeout(200);
    t('leitor: no orçamento só ficam a troca de vista e o CSV', JSON.stringify(await p.locator('.cs-orc button:visible:enabled').allInnerTexts()) === JSON.stringify(['Por material', 'Por peça', 'CSV']) && (await p.locator('.cs-orc input:enabled:not([hidden])').count()) === 0, await p.locator('.cs-orc button:visible:enabled').allInnerTexts());
    await p.screenshot({ path: `${out}/casa-leitor-orcamento.png` }); const csv = p.waitForEvent('download', { timeout: 4000 }).catch(() => null); await p.getByRole('button', { name: 'CSV', exact: true }).click({ timeout: 3000 }).catch(() => {}); t('leitor: baixa o orçamento', !!(await csv));
    await p.getByRole('button', { name: 'Por peça' }).click({ timeout: 3000 }).catch(() => {}); const linhas = await p.locator('.cs-pecas li').count(); await p.locator('.cs-pecas button').first().click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(200); t('leitor: por peça, e clicar leva até ela na planta', linhas > 20 && (await p.locator('.cs-peca').count()) === 1 && (await valor(p)) === JSON.parse(p0)[0], [linhas, await p.locator('.cs-peca').count()]);
    await p.screenshot({ path: `${out}/casa-leitor.png` }); await p.close();
  },
};
for (const k of partes) { try { await PARTE[k](); } catch (e) { erros.push(`${k}: ${String(e).slice(0, 500)}`); } }
await browser.close();
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `casa ${partes.join(', ')}: sem erros`, `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
