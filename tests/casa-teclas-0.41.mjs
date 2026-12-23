// Estúdio da casa por cima do quadro (0.41): nenhuma tecla vaza para trás, o desfazer chega ao card, quem só lê só olha,
// a mudança de fora entra sem apagar trabalho, a foto é da casa atual, nada cobre os botões e o 3D devolve a placa de vídeo.
// Uso: npx vite --port 5199 & BASE=http://localhost:5199 node tests/casa-teclas-0.41.mjs [pasta] [teclas|menus|desfazer|pavimento|leitor|fora|foto|cobre|contextos]
// "fora" e um pedaço de "foto" e de "contextos" chamam os módulos do app: só rodam no servidor de desenvolvimento (na versão pronta são pulados).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const TODAS = 'teclas,menus,desfazer,pavimento,leitor,fora,foto,cobre,contextos';
const out = process.argv[2] || 'shots', partes = (process.argv[3] || TODAS).split(','), base = process.env.BASE || 'http://localhost:5199';
mkdirSync(out, { recursive: true });
let ok = 0; const erros = [], pulados = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra).slice(0, 500) : '')); };
/** Um caso que estoura não leva os outros junto. */
const caso = async (nome, f) => { try { await f(); } catch (e) { erros.push(`${nome}: ${String(e).slice(0, 300)}`); } };
const dev = await fetch(base + '/src/data/store.ts').then((r) => r.ok && /javascript/.test(r.headers.get('content-type') ?? ''), () => false);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function comCard(op = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, ...op }); page.setDefaultTimeout(+process.env.ESPERA || 9000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource|containing a "key" prop/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(700);
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await page.getByText('Criar aqui…').first().click();
  await page.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await page.waitForTimeout(500);
  return page;
}
const reabrir = async (p, botao = 'Abrir projeto') => { await p.locator('.cs-el').getByRole('button', { name: botao, exact: true }).click(); await p.locator('.v3d.cs').waitFor(); await p.waitForTimeout(250); };
const abrir = async (op) => { const p = await comCard(op); await reabrir(p); await p.locator('.cs-comeco').waitFor(); return p; };
const pronta = async (nome, op) => { const p = await abrir(op); await p.locator('.cs-card', { hasText: nome }).first().click(); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(300); return p; };
const fechar = async (p) => { await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.locator('.v3d.cs').waitFor({ state: 'detached' }); await p.waitForTimeout(350); };
const num = (x) => Number(x.replace(/[^\d]/g, ''));
const valor = async (p) => num(await p.locator('.cs-obra b').innerText()), card = async (p) => num(await p.locator('.cs-el .bs-total b').innerText());
const px = (p, x, y) => p.evaluate(([x, y]) => { const s = document.querySelector('.cs-svg'), g = [...s.children].find((e) => e.tagName === 'g' && e.hasAttribute('transform')), [a, b, k] = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number), r = s.getBoundingClientRect(); return { x: r.left + a + x * k, y: r.top + b + y * k }; }, [x, y]);
const clica = async (p, x, y) => { const q = await px(p, x, y); await p.mouse.move(q.x - 3, q.y - 3); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(80); };
const arrasta = async (p, a, b, meio) => { const q = await px(p, ...a), r = await px(p, ...b); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move((q.x + r.x) / 2, (q.y + r.y) / 2, { steps: 4 }); if (meio) await meio(); await p.mouse.move(r.x, r.y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(150); };
const ferr = (p, n) => p.locator('.cs-ferr button', { hasText: n }).first().click();
const aba = async (p, n) => { await p.getByRole('tab', { name: n, exact: true }).click(); await p.waitForTimeout(150); };
const conta = (p, s) => p.locator('.cs-svg ' + s).count(), tem = (p, s) => p.locator(s).count(), igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const teclas = async (p, ...ks) => { for (const k of ks) await p.keyboard.press(k); await p.waitForTimeout(200); };
/** O que o quadro atrás tem: nada disto pode mudar por tecla com o estúdio aberto. */
const quadro = (p) => p.evaluate(() => ({ nos: document.querySelectorAll('.react-flow__node').length, card: document.querySelector('.react-flow__node-casa')?.style.transform ?? 'sumiu', janelas: document.querySelectorAll('.dialog, .v3d:not(.cs)').length, ferramenta: [...document.querySelectorAll('.cv-tools [aria-pressed="true"]')].map((e) => e.getAttribute('aria-label')).join(), estudio: document.querySelectorAll('.v3d.cs').length }));
/** O card como está gravado no computador. */
const gravado = async (p) => { await p.waitForTimeout(600); return p.evaluate(() => { dispatchEvent(new Event('trama:gravar')); const s = JSON.parse(localStorage[Object.keys(localStorage).find((x) => x.endsWith(':v1'))]).state; return Object.values(s.boards).flatMap((b) => b.nodes).find((n) => n.type === 'casa').data; }); };
const cama = (p) => p.locator('.cs-svg .cp-mov').first().getAttribute('transform');
/** Um cômodo de 6 × 4 com uma cama no meio, já escolhida. */
const comCama = async (p) => { await p.locator('.cs-card.novo').click(); await arrasta(p, [1, 1], [7, 5]); await ferr(p, 'Móvel'); await clica(p, 4, 3); await ferr(p, 'Selecionar'); await clica(p, 4, 3); };
const abrir3d = async (p) => { await aba(p, '3D'); await p.locator('.cs-3d canvas').waitFor({ timeout: 30000 }); await p.waitForTimeout(500); };

const PARTE = {
  async teclas() {
    let p = await abrir(), q = await quadro(p);
    await caso('começo, letras', async () => { await teclas(p, 'i', 'n', 'm', 'g', '?', 'ArrowRight', 'Shift+ArrowRight', 'Control+a', 'Control+d', 'Control+k', 'Shift+Digit3', 'Enter', 'Space'); t('em Por onde começar, letra, seta e atalho não chegam ao quadro', igual(await quadro(p), q), [q, await quadro(p)]); });
    await p.close(); p = await abrir(); q = await quadro(p);
    await caso('começo, apagar', async () => { await teclas(p, 'Delete', 'Backspace'); t('em Por onde começar, Delete não apaga o card', igual(await quadro(p), q), [q, await quadro(p)]); });
    if (!(await quadro(p)).estudio) { await p.close(); p = await abrir(); q = await quadro(p); }
    await caso('desenho', async () => {
      await comCama(p); await clica(p, 3, 1); t('a parede está escolhida', await tem(p, '.cs-peca') === 1);
      for (let i = 0; i < 5; i++) await p.keyboard.press('Shift+ArrowRight'); await teclas(p, 'ArrowDown', 'r'); t('seta com uma parede escolhida não anda com o card', igual(await quadro(p), q), [q, await quadro(p)]);
      const n0 = await conta(p, '.cp-par'); await teclas(p, 'Delete'); t('Delete apaga a parede escolhida', await conta(p, '.cp-par') === n0 - 1, [n0, await conta(p, '.cp-par')]);
      await teclas(p, 'Delete', 'Backspace', 'Delete'); t('Delete sem peça escolhida não apaga o card nem fecha o estúdio', igual(await quadro(p), q), [q, await quadro(p)]);
    });
    await p.close(); p = await abrir(); q = await quadro(p);
    await caso('foco', async () => {
      t('ao abrir, o foco vai para o estúdio', await p.evaluate(() => !!document.activeElement?.closest('.v3d.cs')), await p.evaluate(() => document.activeElement?.className));
      await comCama(p); await p.evaluate(() => document.querySelector('.cs-el .bs-open').focus()); const c0 = await cama(p);
      await teclas(p, 'ArrowRight'); t('com o foco preso no card, a seta ainda é do estúdio', await cama(p) !== c0 && igual(await quadro(p), q), [c0, await cama(p), await quadro(p)]);
      await p.evaluate(() => document.querySelector('.cs-el .bs-open').focus()); await teclas(p, 'Escape', 'Escape', 'i', 'Shift+ArrowDown', 'Enter', 'Space', 'Delete', 'Backspace'); t('com o foco preso no card, nada chega ao quadro', igual(await quadro(p), q), [q, await quadro(p)]);
    });
    if (!(await quadro(p)).estudio) { await p.close(); p = await abrir(); await comCama(p); q = await quadro(p); }
    await caso('campos', async () => {
      const nome = p.locator('.bs-title'); await nome.click(); await p.keyboard.press('Control+a'); await p.keyboard.type('Vila do mar'); await teclas(p, 'Backspace', 'ArrowLeft', 'Delete', 'i');
      t('o nome aceita qualquer letra, Delete e setas', await nome.inputValue() === 'Vila do mi' && igual(await quadro(p), q), [await nome.inputValue(), await quadro(p)]);
      await p.locator('.cs-svg').click({ position: { x: 4, y: 300 } });
      // colar com o desenho em foco não cria nota lá atrás
      const cola = () => p.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'texto colado'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }); await cola(); await p.waitForTimeout(250); t('colar com o estúdio aberto não cria nada no quadro', igual(await quadro(p), q), [q, await quadro(p)]);
    });
    await caso('ao lado', async () => {
      // janela ao lado (o chat fica fora do quadro): o campo dela recebe tudo, e o botão dela não vira atalho do quadro
      await p.evaluate(() => { const d = document.createElement('div'); d.id = 'lado'; d.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:99'; d.innerHTML = '<textarea></textarea><button>ok</button>'; document.body.append(d); d.firstChild.focus(); });
      await ferr(p, 'Selecionar'); await clica(p, 4, 3); await p.locator('#lado textarea').click(); const c0 = await cama(p); await p.keyboard.type('pinta ali'); await teclas(p, 'Backspace', 'ArrowLeft', 'Delete');
      t('digitar ao lado continua funcionando', await p.locator('#lado textarea').inputValue() === 'pinta a' && await conta(p, '.cp-mov') === 1 && await cama(p) === c0 && await tem(p, '.cs-svg.f-sel') === 1, [await p.locator('#lado textarea').inputValue(), await conta(p, '.cp-mov'), c0, await cama(p), await p.locator('.cs-svg').getAttribute('class')]);
      await p.evaluate(() => document.querySelector('#lado button').focus()); await teclas(p, 'i', 'Shift+ArrowRight', 'Delete'); await p.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'texto colado'); document.querySelector('#lado button').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }); await p.waitForTimeout(250);
      t('tecla num botão ao lado não mexe no quadro', igual(await quadro(p), q), [q, await quadro(p)]); await p.evaluate(() => document.querySelector('#lado').remove());
      await p.locator('.cs-svg').click({ position: { x: 4, y: 300 } }); await teclas(p, 'Control+j'); await p.locator('.chat-dock').waitFor({ timeout: 4000 }).catch(() => {}); const veio = await tem(p, '.chat-dock'); await teclas(p, 'Control+j'); await p.locator('.chat-dock').waitFor({ state: 'detached' }); t('Ctrl+J chama e guarda o chat de dentro do estúdio', veio === 1 && igual(await quadro(p), q), [veio, q, await quadro(p)]);
    });
    await caso('fechar', async () => {
      await fechar(p); t('ao fechar, o foco volta para o card', await p.evaluate(() => document.activeElement?.classList.contains('bs-open')), await p.evaluate(() => document.activeElement?.className));
      await teclas(p, 'Shift+ArrowRight'); t('fechado, as setas voltam a ser do quadro', (await quadro(p)).card !== q.card); await teclas(p, 'Delete'); await p.waitForTimeout(200); t('fechado, Delete volta a apagar o card', (await quadro(p)).card === 'sumiu');
    });
    await p.close();
  },

  async menus() {
    const p = await abrir(), q = await quadro(p);
    await caso('Tab no começo', async () => {
      const tapados = []; for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); const x = await p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return a.closest('.v3d.cs') && a.contains(e) ? '' : (a.getAttribute('aria-label') || a.textContent).slice(0, 30); }); if (x) tapados.push(x); }
      t('em Por onde começar, Tab só para no que está à vista', !tapados.length, tapados);
    });
    await comCama(p);
    const sel = p.locator('.cs-painel .sel[aria-label="Móvel"]'), ativo = () => p.locator('.sel-menu .sel-opt.act').innerText(), menu = () => p.locator('.sel[aria-expanded="true"]').count();
    await caso('menu aberto', async () => {
      const c0 = await cama(p); await sel.click(); await p.locator('.sel-menu').waitFor(); const a0 = await ativo(); await teclas(p, 'ArrowDown', 'ArrowDown');
      t('com o menu aberto, a seta anda no menu e o móvel fica', await cama(p) === c0 && await ativo() !== a0, [a0, await ativo(), c0, await cama(p)]);
      await teclas(p, 'Escape'); t('Esc fecha o menu e a peça continua escolhida', await menu() === 0 && await tem(p, '.cs-peca') === 1, [await menu(), await tem(p, '.cs-peca')]);
    });
    await caso('menu pelo teclado', async () => {
      if (!await tem(p, '.cs-peca')) await clica(p, 4, 3); if (await menu()) { await p.locator('.cs-svg').click({ position: { x: 4, y: 300 } }); await clica(p, 4, 3); }
      const h0 = await p.locator('.cs-peca h2').innerText(); await sel.focus(); await teclas(p, 'Enter', 'ArrowDown', 'Enter'); t('Enter abre o menu, a seta anda e Enter escolhe', await p.locator('.cs-peca h2').innerText() !== h0 && await menu() === 0, [h0, await p.locator('.cs-peca h2').innerText()]);
      await sel.focus(); await teclas(p, 'Space'); const a = await ativo(); await p.keyboard.press('s'); await p.waitForTimeout(100); t('letra dentro do menu procura no menu', await ativo() !== a && await tem(p, '.cs-svg.f-sel') === 1, [a, await ativo()]); await teclas(p, 'Escape');
      // escolheu com o mouse: a seta volta a empurrar o móvel, sem reabrir o menu
      await sel.click(); await p.locator('.sel-menu .sel-opt').nth(3).click(); await p.waitForTimeout(200); const c1 = await cama(p); await teclas(p, 'ArrowDown'); t('depois de escolher com o mouse, a seta empurra o móvel', await cama(p) !== c1 && await menu() === 0, [c1, await cama(p), await menu()]);
      await teclas(p, 'Delete'); t('Delete com o foco no menu fechado apaga a peça', await conta(p, '.cp-mov') === 0, await conta(p, '.cp-mov')); await teclas(p, 'Control+z'); t('Ctrl+Z traz de volta', await conta(p, '.cp-mov') === 1);
    });
    await caso('andar com Tab', async () => {
      await p.keyboard.press('Escape'); const vistos = new Set(); let fora = '';
      for (let i = 0; i < 80 && !fora; i++) { await p.keyboard.press(i < 70 ? 'Tab' : 'Shift+Tab'); const [n, d] = await p.evaluate(() => { const a = document.activeElement; return [(a.getAttribute('aria-label') || a.textContent || '').slice(0, 40), !!a.closest('.v3d.cs')]; }); if (d) vistos.add(n); else fora = n || 'página'; }
      t('Tab anda pelos botões do estúdio e não cai no quadro escondido', !fora && vistos.size > 20, [fora, vistos.size]);
      await clica(p, 4, 3); await p.getByLabel('Largura (m)').fill('1,8'); await teclas(p, 'Enter', 'Tab'); const campo = await p.evaluate(() => document.activeElement.getAttribute('aria-label')); await p.keyboard.press('Shift+Tab'); t('Enter grava o campo, e Tab segue dele para o próximo', campo === 'Fundo (m)' && await p.evaluate(() => document.activeElement.getAttribute('aria-label')) === 'Largura (m)', campo);
      await p.locator('.cs-ferr button', { hasText: 'Porta' }).focus(); await teclas(p, 'Enter'); t('Enter aperta o botão focado', await tem(p, '.cs-svg.f-porta') === 1); await p.locator('.cs-ferr button', { hasText: 'Janela' }).focus(); await teclas(p, 'Space'); t('espaço aperta o botão focado', await tem(p, '.cs-svg.f-janela') === 1);
      await ferr(p, 'Pilar'); await p.keyboard.press('Tab'); t('depois de um clique com o mouse, Tab segue do botão clicado', await p.evaluate(() => document.activeElement.textContent) === 'Telhado', await p.evaluate(() => document.activeElement.textContent));
      await p.locator('.cs-svg').click({ position: { x: 4, y: 300 } }); await teclas(p, 'p'); t('letra troca de ferramenta', await tem(p, '.cs-svg.f-parede') === 1); await teclas(p, 'Escape');
    });
    await caso('hora do dia', async () => {
      await clica(p, 4, 3); const c0 = await cama(p); await teclas(p, 'ArrowRight'); const c1 = await cama(p); await abrir3d(p); const h = p.getByLabel('Hora do dia'), h0 = await h.inputValue(); await h.focus(); await teclas(p, 'ArrowRight'); t('na hora do dia a seta muda a hora', Number(await h.inputValue()) > Number(h0), [h0, await h.inputValue()]);
      await teclas(p, 'Control+z'); await aba(p, 'Planta'); await p.waitForTimeout(200); t('e Ctrl+Z ali desfaz na casa', c1 !== c0 && await cama(p) === c0, [c0, c1, await cama(p)]);
    });
    await caso('orçamento', async () => { await clica(p, 4, 3); const n = await conta(p, '.cp-mov'), c0 = await cama(p); await aba(p, 'Orçamento'); await teclas(p, 'Delete', 'ArrowRight', 'r'); await aba(p, 'Planta'); await p.waitForTimeout(200); t('no orçamento, tecla não mexe em peça que não está à vista', await conta(p, '.cp-mov') === n && await cama(p) === c0, [n, await conta(p, '.cp-mov'), c0]); });
    t('o quadro não mudou', igual(await quadro(p), q), [q, await quadro(p)]);
    await p.close();
  },

  async desfazer() {
    let p = await pronta('2 quartos');
    const confere = async (nome) => { const v = await valor(p), a = await p.locator('.v3-title span').innerText(), l = await conta(p, '.cp-lote'); await fechar(p); const c = await card(p); await reabrir(p); t(nome, c === v && await valor(p) === v && await p.locator('.v3-title span').innerText() === a && await conta(p, '.cp-lote') === l, [v, c, await valor(p), l, await conta(p, '.cp-lote')]); };
    await caso('preço', async () => {
      const v0 = await valor(p); await aba(p, 'Orçamento'); await p.locator('.cs-preco input').first().fill('9999'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); await p.getByRole('button', { name: 'Desfazer' }).click(); await aba(p, 'Planta'); t('desfazer o preço volta o total no estúdio', await valor(p) === v0, [v0, await valor(p)]);
      await confere('preço desfeito: o card mostra o total do estúdio'); await p.getByRole('button', { name: 'Fechar o projeto' }).waitFor();
    });
    await caso('item próprio', async () => { await aba(p, 'Orçamento'); await p.getByRole('button', { name: 'Adicionar item' }).click(); await p.locator('.cs-tab tr', { has: p.getByLabel('Nome do item') }).getByLabel(/^Preço de /).fill('50000'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); const v = num(await p.locator('.cs-orc-ft .tot b').innerText()); await teclas(p, 'Control+z', 'Control+z'); await aba(p, 'Planta'); t('desfazer tira o item próprio', await valor(p) === v - 50000, [v, await valor(p)]); await confere('item desfeito: o card mostra o total do estúdio'); });
    await caso('nome', async () => {
      const nome = p.locator('.bs-title'), v0 = await valor(p); await nome.fill('Casa da praia'); await clica(p, 3.6, 0); await teclas(p, 'Delete'); const v1 = await valor(p); await nome.fill('Casa da serra');
      await p.getByRole('button', { name: 'Desfazer' }).click(); await p.waitForTimeout(150); t('desfazer volta a casa e mantém o nome atual', await nome.inputValue() === 'Casa da serra' && await valor(p) === v0 && v1 !== v0, [await nome.inputValue(), v0, v1, await valor(p)]);
      await p.getByRole('button', { name: 'Refazer' }).click(); await p.waitForTimeout(150); t('refazer também', await nome.inputValue() === 'Casa da serra' && await valor(p) === v1, [await nome.inputValue(), v1, await valor(p)]); await p.getByRole('button', { name: 'Desfazer' }).click(); await p.waitForTimeout(100);
    });
    await caso('gravar', async () => { const v = await valor(p); await fechar(p); const d = await gravado(p); await p.reload(); await p.locator('.cs-el .bs-total b').waitFor(); await p.waitForTimeout(500); t('gravar e abrir de novo mostra o mesmo total, sem preço nem item desfeito', await card(p) === v && !d.prices && !d.extras && d.title === 'Casa da serra', [v, await card(p), d.prices, d.extras, d.title]); });
    await p.close(); p = await pronta('Casa em L');
    await caso('trocar de modelo', async () => {
      const l0 = await conta(p, '.cp-lote'); await p.locator('.cs-svg').click({ position: { x: 4, y: 300 } }); await p.getByRole('button', { name: 'Começar de outro modelo' }).click(); await p.locator('.cs-card', { hasText: '2 quartos' }).first().click(); await p.waitForTimeout(250); const l1 = await conta(p, '.cp-lote');
      await confere('trocar a Casa em L por 2 quartos: o card fica igual ao estúdio, sem o terreno antigo'); await fechar(p); const d = await gravado(p); t('o terreno antigo não fica gravado', l0 === 1 && l1 === 0 && !d.lote, [l0, l1, d.lote]);
    });
    await p.close(); p = await pronta('2 quartos');
    await caso('contas ficam', async () => {
      // Região, margem, preço e terreno são da pessoa: escolher outra casa troca só a planta, e o cartão já mostra o preço certo.
      const solta = () => p.locator('.cs-svg').click({ position: { x: 4, y: 300 } }), campo = async (nome, v) => { const c = p.locator('.cs-num', { hasText: nome }).locator('input').first(); await c.fill(v); await c.press('Enter'); await p.waitForTimeout(120); };
      await solta(); await p.getByRole('button', { name: 'Região', exact: true }).click(); await p.getByRole('option', { name: /Nordeste/ }).click(); await campo('Margem', '15'); await p.locator('.cs-grupo', { has: p.getByRole('heading', { name: 'Terreno' }) }).getByRole('button').first().click(); await campo('Largura', '12'); await campo('Fundo', '30');
      await p.getByRole('button', { name: 'Começar de outro modelo' }).click(); const cartao = p.locator('.cs-card', { hasText: '3 quartos' }).first(), preco = num((await cartao.locator('small').innerText()).split('·')[1]); await p.screenshot({ path: `${out}/casa-contas-ficam.png` }); await cartao.click(); await p.waitForTimeout(250); const v = await valor(p);
      await fechar(p); const d = await gravado(p); t('outra casa pronta: região, margem e terreno continuam', d.regiao === 'nordeste' && d.margin === 15 && d.lote?.w === 12 && d.lote?.d === 30, [d.regiao, d.margin, d.lote]); t('o cartão mostra o preço que a casa terá', Math.abs(preco - v) <= 1, [preco, v]);
    });
    await caso('cotação que demora', async () => {
      // A cotação vem da internet. O que a pessoa muda enquanto espera por ela fica.
      await p.route(/economia\.awesomeapi/, async (r) => { await new Promise((f) => setTimeout(f, 900)); await r.fulfill({ json: { USDBRL: { bid: '5.1234' }, EURBRL: { bid: '6.2' } } }); });
      await reabrir(p); await aba(p, 'Orçamento'); await p.getByRole('button', { name: 'USD', exact: true }).click(); await p.getByRole('button', { name: 'Buscar cotação' }).click(); await p.getByRole('button', { name: 'Adicionar item' }).click();
      const antes = await p.locator('.cs-extra').count(); await p.waitForTimeout(1300); const depois = await p.locator('.cs-extra').count(), cambio = await p.locator('.cs-cambio input').inputValue(); t('o item posto durante a busca da cotação continua', antes === 1 && depois === 1 && cambio === '5,1234', [antes, depois, cambio]); await fechar(p);
    });
    await p.close();
  },

  async pavimento() {
    const p = await pronta('2 quartos');
    await caso('tirar', async () => {
      const v0 = await valor(p), tel = async () => { await p.getByRole('button', { name: 'Mostrar' }).click(); const s = p.getByRole('switch', { name: 'Telhado', exact: true }); if (await s.getAttribute('aria-checked') !== 'true') await s.click(); await p.getByRole('button', { name: 'Mostrar' }).click(); return conta(p, '.cp-tel'); };
      const t0 = await tel(); await p.getByRole('button', { name: 'Pavimento', exact: true }).click(); await p.waitForTimeout(200); const v1 = await valor(p); t('pavimento novo soma', v1 > v0, [v0, v1]);
      await teclas(p, 'Space', 'Enter'); t('espaço e Enter depois do clique não põem outro pavimento', await valor(p) === v1 && await p.locator('.cs-niveis button[aria-pressed]').count() === 2, [v1, await valor(p), await p.locator('.cs-niveis button').allInnerTexts()]);
      await p.getByRole('button', { name: 'Tirar Superior' }).click(); await p.waitForTimeout(250); const v2 = await valor(p); t('tirar o pavimento devolve o telhado e o custo de antes', await tel() === t0 && t0 > 0 && Math.abs(v2 - v0) <= 1, [v0, v1, v2, t0, await conta(p, '.cp-tel')]);
      await teclas(p, 'Control+z'); t('Ctrl+Z traz o pavimento de volta', await valor(p) === v1 && await p.locator('.cs-niveis button', { hasText: 'Superior' }).count() === 1, [v1, await valor(p)]); await teclas(p, 'Control+y'); await fechar(p); t('o card acompanha', await card(p) === v2, [v2, await card(p)]);
    });
    await p.close();
  },

  async leitor() {
    let p = await pronta('Casa em L'); await p.screenshot({ path: `${out}/teclas-editor.png` }); const v0 = await valor(p); await fechar(p); const antes = await gravado(p);
    // outra pessoa é a dona do trama; quem está neste computador tem o papel de leitor. O cômodo solto é para a vista 3D do quadro.
    await p.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.endsWith(':v1')), v = JSON.parse(localStorage[k]), s = v.state, eu = s.people[s.me], b = Object.values(s.boards).find((x) => x.nodes.some((n) => n.type === 'casa')); b.nodes.push({ id: 'sala', type: 'room', position: { x: -500, y: 0 }, width: 300, height: 240, data: { title: 'Sala' } }); s.owner = 'dona'; s.people = { ...s.people, dona: { ...eu, id: 'dona', name: 'Dona', role: 'dono' }, [s.me]: { ...eu, role: 'leitor' } }; localStorage[k] = JSON.stringify(v); });
    await p.reload(); await p.locator('.ro-banner').waitFor(); await p.locator('.cs-el').waitFor(); await p.waitForTimeout(500); await reabrir(p); await p.locator('.cs-svg').waitFor(); await p.waitForTimeout(300);
    const travado = () => p.evaluate(() => [...document.querySelectorAll('.v3d.cs input, .v3d.cs textarea, .v3d.cs .sel')].filter((e) => !e.matches(':disabled') && !e.readOnly && e.type !== 'range' && e.offsetParent).map((e) => e.getAttribute('aria-label')));
    await caso('planta', async () => {
      t('avisa no alto que é só leitura', await p.locator('.cs-top').getByText('Só leitura').count() === 1); t('sem ferramentas, desfazer nem botão que muda a casa', await tem(p, '.cs-ferr') === 0 && await p.locator('.v3d.cs').getByRole('button', { name: /^(Desfazer|Refazer|Pôr imagem no quadro|Pavimento|Tirar .*|Começar de outro modelo|Resolver|Marcar o terreno)$/ }).count() === 0, await p.locator('.v3d.cs button').evaluateAll((b) => b.filter((x) => x.offsetParent && !x.disabled).map((x) => x.getAttribute('aria-label') || x.textContent)));
      t('nenhum campo aceita texto', (await travado()).length === 0, await travado()); t('o total está à vista e igual', await valor(p) === v0, [v0, await valor(p)]);
      const op = await p.locator('.cs-painel .cs-inp, .cs-painel .sel').evaluateAll((es) => es.filter((e) => { for (let x = e; x; x = x.parentElement) if (Number(getComputedStyle(x).opacity) < 0.95) return true; return false; }).length); t('os números não ficam apagados', op === 0, op); await p.screenshot({ path: `${out}/teclas-leitor.png` });
    });
    await caso('peça', async () => {
      await clica(p, 3, 0); t('clicar numa parede mostra o custo dela', await tem(p, '.cs-peca') === 1 && num(await p.locator('.cs-peca .cs-valor b').innerText()) > 0, await p.locator('.cs-painel').innerText().then((x) => x.slice(0, 80))); await p.screenshot({ path: `${out}/teclas-leitor-peca.png` }); t('a peça também não tem campo para mudar', (await travado()).length === 0, await travado());
      await teclas(p, 'Delete', 'ArrowRight', 'r', 'p', 'Control+d', 'Control+z'); t('tecla não muda nada', await valor(p) === v0 && await tem(p, '.cs-svg.f-sel') === 1, [v0, await valor(p)]);
      await p.getByRole('button', { name: 'Voltar ao resumo' }).filter({ visible: true }).click(); t('dá para voltar ao resumo', await tem(p, '.cs-peca') === 0 && await tem(p, '.cs-resumo') === 1);
      const viu = []; await arrasta(p, [3, 0], [3, -2], async () => viu.push(await valor(p))); t('arrastar a parede não mexe nela', viu[0] === v0 && await valor(p) === v0, [v0, viu, await valor(p)]);
    });
    await caso('ver', async () => {
      const k = () => p.evaluate(() => document.querySelector('.cs-svg > g[transform]').getAttribute('transform')), k0 = await k(); await p.getByRole('button', { name: 'Aproximar' }).click(); t('zoom funciona', await k() !== k0);
      await p.getByRole('button', { name: 'Mostrar' }).click(); await p.locator('.cs-camadas').getByRole('switch', { name: 'Móveis' }).click(); t('camadas funcionam', await conta(p, '.cp-mov') === 0); await p.getByRole('switch', { name: 'Mapa de custo' }).click(); t('mapa de custo funciona', await tem(p, '.cp.calor') === 1); await p.locator('.cs-rodape').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/teclas-leitor-obra.png` });
      await aba(p, 'Orçamento'); t('o orçamento abre para ver, sem campo para mudar', await p.locator('.cs-tab tr').count() > 20 && (await travado()).length === 0, await travado()); await p.screenshot({ path: `${out}/teclas-leitor-orcamento.png` });
      t('no orçamento não há botão apagado na tela', await p.locator('.cs-orc button:disabled').filter({ visible: true }).count() === 0, await p.locator('.cs-orc button:disabled').filter({ visible: true }).allInnerTexts());
      await abrir3d(p); t('o 3D abre', await tem(p, '.cs-3d canvas') === 1); await p.screenshot({ path: `${out}/teclas-leitor-3d.png` });
    });
    await caso('vista 3D do quadro', async () => { await fechar(p); await teclas(p, 'Shift+Digit3'); await p.getByRole('button', { name: 'Fazer projeto de casa' }).click(); await p.waitForTimeout(400); t('quem só lê não cria projeto pela vista 3D do quadro', await tem(p, '.react-flow__node-casa') === 1 && await tem(p, '.v3d.cs') === 0 && await tem(p, '.toast') === 1, [await tem(p, '.react-flow__node-casa'), await tem(p, '.v3d.cs'), await tem(p, '.toast')]); });
    await caso('quadro', async () => { const depois = await gravado(p); t('o card gravado é o mesmo, byte por byte', igual(antes, depois), [JSON.stringify(antes).length, JSON.stringify(depois).length, Object.keys(depois).filter((x) => !(x in antes))]); });
    await p.close();
  },

  async fora() {
    if (!dev) { pulados.push('fora'); return; }
    let p, v0; const espera = () => p.waitForTimeout(250), perto = (a, b) => Math.abs(a - b) <= 2, nome = () => p.locator('.bs-title').inputValue(), margem = () => p.getByLabel('Margem (%)').inputValue();
    /** A IA muda o card pelas mesmas ferramentas do chat. */
    const ia = (casa, resto = {}, q = p) => q.evaluate(async ([casa, resto]) => { const { runTool } = await import('/src/ai/tools.ts'), esp = (await runTool('listar_espacos', {})).output.tela_atual.espaco_id, q = (await runTool('ler_quadro', { espaco_id: esp })).output.elementos.find((e) => e.tipo === 'casa'); await runTool('editar_elementos', { espaco_id: esp, mudancas: [{ id: q.id, casa, ...resto }] }, 'app'); }, [casa, resto]);
    /** Troca os dados do card direto no quadro, como faria outra pessoa; `velho` devolve o quadro guardado antes. */
    const guarda = () => p.evaluate(async () => { const { useTrama } = await import('/src/data/store.ts'), { live } = await import('/src/ai/live.ts'); live.flush.get(live.ui.spaceId)?.(); window.__velho = useTrama.getState().boards[live.ui.spaceId]; });
    const troca = (f) => p.evaluate(async (f) => { const { useTrama } = await import('/src/data/store.ts'), { live } = await import('/src/ai/live.ts'), id = live.ui.spaceId; live.flush.get(id)?.(); const b = f === 'velho' ? window.__velho : useTrama.getState().boards[id]; useTrama.getState().replaceBoard(id, { nodes: f === 'velho' ? b.nodes : b.nodes.map((n) => (n.type === 'casa' ? { ...n, data: new Function('d', 'return ' + f)(n.data) } : n)), edges: b.edges }); }, f);
    const tira = async () => { await clica(p, 3.6, 0); await teclas(p, 'Delete'); return valor(p); };
    const novo = async (nome, f) => { p = await pronta('2 quartos'); v0 = await valor(p); await caso(nome, f); await p.close(); };
    await novo('margem', async () => {
      await ia({ margem: 20 }); await espera(); const v1 = await valor(p); t('a margem posta pela IA entra no estúdio aberto', perto(v1, v0 * 1.2) && await margem() === '20', [v0, v1]);
      await p.locator('.bs-title').fill('Casa do lago'); const v2 = await tira(); t('a mudança seguinte não perde a margem', await margem() === '20' && v2 !== v1, [v1, v2, await margem()]);
      await teclas(p, 'Control+z'); t('desfazer tira a mudança da pessoa e deixa a margem', perto(await valor(p), v1) && await margem() === '20', [v1, await valor(p)]); await teclas(p, 'Control+z'); t('mais um desfaz a margem da IA', perto(await valor(p), v0) && await nome() === 'Casa do lago', [v0, await valor(p), await nome()]);
      await teclas(p, 'Control+y', 'Control+y'); const v = await valor(p); await fechar(p); t('refazer traz tudo, e o card acompanha', perto(v, v2) && await card(p) === v, [v2, v, await card(p)]);
    });
    await novo('título', async () => { await ia({}, { titulo: 'Casa da IA' }); await espera(); t('o nome posto pela IA entra', await nome() === 'Casa da IA', await nome()); await tira(); await teclas(p, 'Control+z'); t('e continua depois de mexer e desfazer', await nome() === 'Casa da IA' && perto(await valor(p), v0), [await nome(), v0, await valor(p)]); });
    await novo('mesmo desenho', async () => {
      await troca('({ ...d, margin: 10 })'); await espera(); t('mudou só a margem, com o desenho intacto: entra', await margem() === '10', await margem()); await teclas(p, 'Control+z'); t('e dá para desfazer', perto(await valor(p), v0), [v0, await valor(p)]);
      const v1 = await tira(); await troca('structuredClone(d)'); await espera(); t('cópia igual não troca nada', perto(await valor(p), v1)); await teclas(p, 'Control+z'); t('nem ocupa o desfazer', v1 !== v0 && perto(await valor(p), v0), [v0, v1, await valor(p)]);
    });
    await novo('meio do arrasto, preço', async () => {
      await arrasta(p, [0, 3.7], [-1, 3.7], () => ia({ margem: 20 })); const v1 = await valor(p); await p.keyboard.press('Escape'); t('arrasto e margem da IA ficam os dois', await margem() === '20' && v1 > v0 * 1.2 + 500, [v0, v1, await margem()]);
      await teclas(p, 'Control+z'); const v2 = await valor(p); await teclas(p, 'Control+z'); t('desfazer tira um de cada vez', perto(v2, v0 * 1.2) && perto(await valor(p), v0), [v0, v1, v2, await valor(p)]);
    });
    await novo('meio do arrasto, desenho', async () => {
      const largura = async () => { await clica(p, 3.6, 0); const x = await p.getByLabel('Comprimento (m)').inputValue(); await p.keyboard.press('Escape'); return x; }, w0 = await largura(); await arrasta(p, [0, 3.7], [-1, 3.7], () => ia({ telhado: 'laje' })); await p.keyboard.press('Escape');
      const w1 = await largura(), t1 = await p.locator('.cs-painel .sel[aria-label="Telhado"]').innerText(); t('arrasto e telhado da IA ficam os dois', w1 !== w0 && /laje/i.test(t1), [w0, w1, t1]);
      await teclas(p, 'Control+z'); const v1 = await valor(p); await teclas(p, 'Control+z'); t('desfazer tira um de cada vez, sem passo vazio', !perto(v1, v0) && perto(await valor(p), v0), [v0, v1, await valor(p)]);
    });
    await novo('eco atrasado', async () => {
      // o quadro volta com a versão de uma mudança atrás (alguém gravou a partir de um retrato velho)
      await guarda(); const v = await tira(); await troca('velho'); await p.waitForTimeout(400); t('versão velha que volta não apaga o que a pessoa fez', v !== v0 && await valor(p) === v, [v0, v, await valor(p)]); await teclas(p, 'Control+z'); t('nem ocupa o desfazer', perto(await valor(p), v0), [v0, await valor(p)]); await teclas(p, 'Control+y'); await fechar(p); t('e o card fica com a casa do estúdio', await card(p) === v, [v, await card(p)]);
    });
    await novo('laço', async () => { await p.evaluate(async () => { const { useTrama } = await import('/src/data/store.ts'); window.__n = 0; window.__sai = useTrama.subscribe((a, b) => { if (a.boards !== b.boards) window.__n++; }); }); await guarda(); await tira(); await troca('velho'); await ia({ margem: 30 }); await p.waitForTimeout(2500); const g = await p.evaluate(() => { window.__sai(); return window.__n; }); t('mudança de fora não fica indo e voltando', g <= 8 && await margem() === '30', [g, await margem()]); });
    await novo('card apagado', async () => { await p.evaluate(async () => { const { useTrama } = await import('/src/data/store.ts'), { live } = await import('/src/ai/live.ts'), id = live.ui.spaceId; useTrama.getState().replaceBoard(id, { nodes: [{ id: 'nota', type: 'note', position: { x: 300, y: 300 }, data: { text: 'oi' } }], edges: [] }); }); await p.locator('.v3d.cs').waitFor({ state: 'detached' }); await p.locator('.react-flow__node-note').click(); await teclas(p, 'Delete'); t('o card apagado por fora fecha o estúdio, e o Delete volta a ser do quadro', await tem(p, '.react-flow__node') === 0, await tem(p, '.react-flow__node')); });
    p = await abrir(); await caso('tela de começo', async () => { await ia({}, { titulo: 'Casa nova' }); await espera(); t('mudou só o nome de um projeto vazio: as casas prontas continuam na tela', await tem(p, '.cs-comeco') === 1 && await nome() === 'Casa nova', [await tem(p, '.cs-comeco'), await nome()]); }); await p.close();
  },

  async foto() {
    const p = await pronta('Kitnet'); await p.setViewportSize({ width: 1000, height: 560 }); const foto = () => tem(p, '.cs-el .bs-img img'), src = () => p.locator('.cs-el .bs-img img').getAttribute('src'), tirar = async (s) => { const n = await conta(p, s), [x, y] = (await p.locator('.cs-svg ' + s).first().getAttribute('transform')).match(/-?[\d.]+/g).map(Number); await clica(p, x, y); await teclas(p, 'Delete'); t(`tirou ${s}`, await conta(p, s) === n - 1, [n, await conta(p, s)]); };
    let f1;
    await caso('foto', async () => { await abrir3d(p); await aba(p, 'Planta'); await fechar(p); await p.waitForTimeout(300); t('passou pelo 3D: o card ganha a foto', await foto() === 1); f1 = await src(); });
    await caso('nome e preço', async () => { await reabrir(p); await p.locator('.bs-title').fill('Kitnet do centro'); await fechar(p); t('trocar só o nome não tira a foto do card', await foto() === 1 && await src() === f1, await foto()); });
    await caso('mudou depois', async () => { await reabrir(p); await abrir3d(p); await aba(p, 'Planta'); await p.waitForTimeout(200); await tirar('.cp-abg'); await fechar(p); await p.waitForTimeout(400); t('mudou a planta depois da foto: a foto antiga não vai para o card', await foto() === 0, await foto()); });
    await caso('guardando', async () => {
      await reabrir(p); await abrir3d(p); await p.evaluate(() => { const f = window.fetch; window.fetch = (u, ...r) => (String(u).startsWith('data:image/png') ? new Promise((ok) => setTimeout(ok, 2500)).then(() => f(u, ...r)) : f(u, ...r)); });
      await fechar(p); await reabrir(p); await tirar('.cp-mov'); await fechar(p); await p.waitForTimeout(2600); t('a foto que demora a gravar não cai em cima da casa já mudada', await foto() === 0, await foto()); await p.reload(); await p.locator('.cs-el').waitFor();
    });
    if (!dev) pulados.push('foto: de fora'); else await caso('de fora', async () => {
      await reabrir(p); await abrir3d(p); await aba(p, 'Planta'); await p.waitForTimeout(200);
      await p.evaluate(async () => { const { runTool } = await import('/src/ai/tools.ts'), esp = (await runTool('listar_espacos', {})).output.tela_atual.espaco_id, c = (await runTool('ler_quadro', { espaco_id: esp })).output.elementos.find((e) => e.tipo === 'casa'); await runTool('editar_elementos', { espaco_id: esp, mudancas: [{ id: c.id, casa: { telhado: 'laje' } }] }, 'app'); }); await p.waitForTimeout(300); await fechar(p); await p.waitForTimeout(400); t('mudou por fora depois da foto: a foto antiga não vai para o card', await foto() === 0, await foto());
    });
    await p.close();
  },

  async cobre() {
    // conta nova, com "Primeiros passos" na tela; a pílula do novelo só aparece com trabalho rodando, então entra aqui com a mesma marcação
    const p = await abrir({ storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [{ name: 'trama-boasvindas', value: JSON.stringify({ v: 1, concluidos: [], pulados: ['espaco', 'ferramentas', 'pessoas', 'novelo'], atual: 'espaco', terminado: true, listaEscondida: false, inicio: 1 }) }] }] } }); t('a lista Primeiros passos existe nesta conta', await tem(p, '.bv-lista') === 1);
    const cobertos = () => p.evaluate(() => {
      const nome = (e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 40), comeco = document.querySelector('.cs-comeco');
      return [...document.querySelectorAll('.v3d.cs :is(button, input:not([type=file]), [role=tab])')].flatMap((e) => {
        if (comeco && e.closest('.cs-palco') && !comeco.contains(e)) return []; // embaixo da tela de começo, de propósito
        const r = e.getBoundingClientRect(), c = { l: Math.max(0, r.left), t: Math.max(0, r.top), r: Math.min(innerWidth, r.right), b: Math.min(innerHeight, r.bottom) };
        for (let x = e.parentElement; x; x = x.parentElement) if (getComputedStyle(x).overflow !== 'visible') { const q = x.getBoundingClientRect(); c.l = Math.max(c.l, q.left); c.t = Math.max(c.t, q.top); c.r = Math.min(c.r, q.right); c.b = Math.min(c.b, q.bottom); }
        if (c.r - c.l < 6 || c.b - c.t < 6 || r.width < 2 || getComputedStyle(e).pointerEvents === 'none') return [];
        const pts = [[0.5, 0.5], [0.15, 0.3], [0.85, 0.3], [0.15, 0.7], [0.85, 0.7]].map(([a, b]) => document.elementFromPoint(c.l + (c.r - c.l) * a, c.t + (c.b - c.t) * b)), por = pts.find((a) => a && a !== e && !e.contains(a) && !a.contains(e) && !(a.closest('thead') && e.closest('.cs-tab'))); // a linha que rola passa por baixo do cabeçalho preso da tabela, de propósito
        return por ? [`${nome(e)} atrás de ${por.className?.baseVal ?? por.className ?? por.tagName}`] : [];
      });
    });
    const pilula = () => p.evaluate(() => { const d = document.createElement('div'); d.className = 'ag-ilha-lugar'; d.dataset.teste = ''; d.innerHTML = '<div class="ag-ilha" style="min-width:min(516px,100vw - 24px)"><button class="ag-ilha-pilula" style="width:100%"><span class="ag-ilha-txt ell">Lendo o quadro e conferindo os preços do projeto</span><i class="ag-ilha-luz"></i></button></div>'; document.body.append(d); document.documentElement.style.setProperty('--ilha-alto', `${d.offsetHeight + 10}px`); /* como o app faz */ const embaixo = d.getBoundingClientRect().top > innerHeight / 2; document.querySelectorAll('.cs-comeco, .cs-tab').forEach((e) => e.scrollTo(0, embaixo ? 1e6 : 0)); /* o que rola tem de poder sair de baixo dela: no fim da página quando ela fica embaixo, no começo quando fica no alto (celular) */ }).then(() => p.waitForTimeout(220)), sem = () => p.evaluate(() => { document.querySelector('.ag-ilha-lugar[data-teste]')?.remove(); document.documentElement.style.removeProperty('--ilha-alto'); document.querySelectorAll('.cs-comeco, .cs-tab').forEach((e) => e.scrollTo(0, 0)); });
    const COMPUTADOR = [[1440, 900], [1280, 720], [1024, 640]], TELAS = process.env.CELULAR === '1' ? [...COMPUTADOR, [390, 844]] : COMPUTADOR; // celular só depois da validação (regra do dono)
    const confere = async (onde) => { for (const [width, height] of TELAS) { await p.setViewportSize({ width, height }); await p.waitForTimeout(250); await sem(); const a = await cobertos(); await pilula(); const b = await cobertos(); if (onde === 'planta') await p.screenshot({ path: `${out}/teclas-cobre-${width}.png` }); t(`${onde} ${width}×${height}: nada cobre os controles`, !a.length && !b.length, [a, b.filter((x) => !a.includes(x))]); const l = await p.evaluate(() => { const e = document.querySelector('.ag-ilha-lugar[data-teste] .ag-ilha-pilula').getBoundingClientRect(); return e.left >= 0 && e.right <= innerWidth && e.top >= 0 && e.bottom <= innerHeight; }); t(`${onde} ${width}×${height}: a pílula continua à vista`, l); if (width >= 1024) { const enc = await p.evaluate(() => { const i = document.querySelector('.ag-ilha-lugar[data-teste] .ag-ilha').getBoundingClientRect(), comeco = document.querySelector('.cs-comeco'); return ['.cs-niveis', '.cs-zoom', '.cs-painel', '.cs-ferr'].filter((q) => { const e = document.querySelector('.v3d.cs ' + q); if (!e || !e.offsetWidth || (comeco && e.closest('.cs-palco') && !comeco.contains(e))) return false; const r = e.getBoundingClientRect(); return i.left < r.right && i.right > r.left && i.top < r.bottom && i.bottom > r.top; }); }); t(`${onde} ${width}×${height}: a faixa dos novelos não encosta em nenhum menu`, !enc.length, enc); } if (onde === 'camadas' || width === 1024) await p.screenshot({ path: `${out}/teclas-ilha-${onde.normalize('NFD').replace(/[^a-z0-9]/gi, '')}-${width}.png` }); await sem(); } await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200); };
    /** Elemento fixo do app posto por cima, com a marcação dele. */
    const poe = (html) => p.evaluate((h) => { const d = document.createElement('div'); d.id = 'posto'; d.innerHTML = h; document.body.append(d); }, html), tira = () => p.evaluate(() => document.querySelector('#posto').remove());
    await caso('começo', () => confere('começo')); await p.locator('.cs-card', { hasText: 'Sobrado' }).first().click(); await p.waitForTimeout(300);
    await caso('aviso', async () => { await poe('<div class="avs-stack"><div class="av-card" style="height:84px"></div></div>'); await p.waitForTimeout(100); const c = await cobertos(); t('mensagem que chega não cobre os pavimentos', !c.length, c); await tira(); });
    await caso('gravando a tela', async () => {
      await ferr(p, 'Telhado'); for (const [width, height] of TELAS) { await p.setViewportSize({ width, height }); await poe('<div class="rec-bar float"><span class="rec-dot live"></span><span class="mono" style="min-width:44px">00:12</span><button class="btn g">Pausar</button><button class="btn p">Concluir</button><button class="btn g i">x</button></div>'); await p.waitForTimeout(250); const c = await cobertos(); t(`${width}×${height}: a barra da gravação não cobre nada`, !c.length, c); if (width !== 1280) await p.screenshot({ path: `${out}/teclas-gravando-${width}.png` }); await tira(); }
      await p.setViewportSize({ width: 1440, height: 900 }); await ferr(p, 'Selecionar');
    });
    await caso('app do computador', async () => {
      // no app, o sistema desenha os botões da janela por cima do canto: 138 × 48 à direita no Windows, à esquerda no Mac. 1024 é a menor janela.
      for (const width of [1440, 1024]) for (const [so, lado] of [['win32', 'right:0;width:138px'], ['darwin', 'left:0;width:76px']]) { await p.setViewportSize({ width, height: 720 }); await p.evaluate(([so, w]) => { const h = document.documentElement; h.classList.add('desktop', 'os-' + so); h.style.setProperty('--wco-r', w); }, [so, so === 'win32' ? '138px' : '0px']); await poe(`<div class="janela-do-sistema" style="position:fixed;top:0;height:48px;z-index:99999;${lado}"></div>`); await p.waitForTimeout(200); const c = await cobertos(); t(`${so} ${width}: os botões da janela não cobrem o estúdio`, !c.length, c); t(`${so} ${width}: clique no alto é do botão, não de arrastar a janela`, await p.evaluate(() => [...document.querySelectorAll('.cs-top :is(button, input)')].every((e) => getComputedStyle(e).webkitAppRegion === 'no-drag') && getComputedStyle(document.querySelector('.cs-palco')).webkitAppRegion === 'no-drag')); await tira(); await p.evaluate((so) => { const h = document.documentElement; h.classList.remove('desktop', 'os-' + so); h.style.removeProperty('--wco-r'); }, so); }
      await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200);
    });
    await caso('medida', async () => {
      // A faixa das opções fica no alto da planta, e a medida da casa fica logo embaixo dela: uma não escreve por cima da outra, em ferramenta nenhuma.
      const noAlto = () => p.evaluate(() => Math.round(document.querySelector('.cs-opbar').getBoundingClientRect().top - document.querySelector('.cs-palco').getBoundingClientRect().top));
      for (const [width, height] of COMPUTADOR) {
        await p.setViewportSize({ width, height }); await p.waitForTimeout(250); const y = await noAlto(); t(`${width}×${height}: sem gravação, as opções ficam no alto`, y === 12, y);
        for (const f of ['Selecionar', 'Cômodo', 'Parede', 'Porta', 'Janela', 'Telhado', 'Móvel', 'Medir']) {
          await ferr(p, f); await p.waitForTimeout(60);
          const c = await p.evaluate(() => { const cx = (e) => e.getBoundingClientRect(), cruza = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, faixa = [...document.querySelectorAll('.cs-opbar > :not(.cs-ops), .cs-ops > *')]; return [...document.querySelectorAll('.cs-svg .cp-cota.ext')].filter((m) => faixa.some((x) => cruza(cx(m), cx(x)))).map((m) => m.textContent); });
          t(`${width}×${height} ${f}: nada por cima da medida`, !c.length, c);
        }
      }
      await ferr(p, 'Selecionar'); await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200);
    });
    await caso('planta', () => confere('planta')); await caso('camadas', async () => { await p.getByRole('button', { name: 'Mostrar' }).click(); await confere('camadas'); await p.getByRole('button', { name: 'Mostrar' }).click(); }); await caso('telhado', async () => { await ferr(p, 'Telhado'); await confere('telhado'); }); await caso('orçamento', async () => { await aba(p, 'Orçamento'); await confere('orçamento'); }); await caso('3D', async () => { if (process.env.CELULAR === '1') await p.setViewportSize({ width: 390, height: 844 }); await abrir3d(p); await confere('3D'); });
    await p.close();
  },

  async contextos() {
    const p = await abrir(), avisos = []; p.on('console', (m) => { if (/Too many active WebGL|context lost/i.test(m.text())) avisos.push(m.text().slice(0, 160)); });
    await p.evaluate(() => { const o = HTMLCanvasElement.prototype.getContext; window.__cs = []; HTMLCanvasElement.prototype.getContext = function (k, ...a) { const r = o.call(this, k, ...a); if (/webgl/.test(k) && r && !this.__v) { this.__v = 1; window.__cs.push(new WeakRef(r)); } return r; }; });
    await comCama(p); await p.setViewportSize({ width: 900, height: 420 }); await p.waitForTimeout(200); // um cômodo só, em tela pequena, para caber no tempo
    // o navegador aguenta 16 contextos: 17 trocas já passam disso, e em máquina folgada vão as 20
    const t0 = Date.now(); let i = 0; for (; i < 17 || (i < 20 && Date.now() - t0 < 45000); i++) { await p.getByRole('tab', { name: '3D', exact: true }).click(); await p.locator('.cs-3d canvas').waitFor({ timeout: 30000 }); await p.waitForTimeout(120); await p.getByRole('tab', { name: 'Planta' }).click(); await p.waitForTimeout(40); }
    const conta3d = async () => { const c = await p.context().newCDPSession(p); for (let k = 0; k < 3; k++) { await c.send('HeapProfiler.collectGarbage'); await p.waitForTimeout(200); } return p.evaluate(() => { const v = window.__cs.map((r) => r.deref()).filter(Boolean); return { criados: window.__cs.length, naMemoria: v.length, vivos: v.filter((g) => !g.isContextLost()).length }; }); };
    const c = await conta3d(); console.log('contextos depois de', i, 'trocas:', JSON.stringify(c), 'avisos:', avisos.length, `${Math.round((Date.now() - t0) / 1000)} s`);
    t('nenhum contexto fica vivo na Planta', c.criados === i && c.vivos === 0, [i, c]); t('nem preso na memória', c.naMemoria <= 1, c); t('o navegador não reclama de contexto', avisos.length === 0, [...new Set(avisos)]);
    await caso('ainda desenha', async () => { await abrir3d(p); const cores = await p.evaluate(() => { const s = document.querySelector('.cs-3d canvas'), c = document.createElement('canvas'); c.width = 60; c.height = 30; const g = c.getContext('2d'); g.drawImage(s, 0, 0, 60, 30); return new Set(Array.from({ length: 1800 }, (_, i) => [...g.getImageData(i % 60, Math.floor(i / 60), 1, 1).data].join())).size; }); t('o 3D ainda desenha depois das trocas', cores > 60, cores); t('sem tela de erro', await tem(p, '.bs-err') === 0); await aba(p, 'Planta'); });
    if (!dev) pulados.push('contextos: duas vistas'); else await caso('duas vistas', async () => {
      // outra vista 3D aberta usa os mesmos materiais e texturas: fechar o 3D da casa não pode apagar nada nela
      const r = await p.evaluate(async () => {
        const { createViewer } = await import('/src/three/engine.ts'), casa3d = await import('/src/three/casa3d.ts'), { MODELOS_CASA } = await import('/src/data/casaModelos.ts'), c = MODELOS_CASA[0].faz(), vista = { modo: 'pilha', nivel: 0, telhado: false, estrutura: false, moveis: true };
        const nova = () => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:240px;height:160px'; document.body.append(d); const v = createViewer(d); v.setGrupo(casa3d.montarCasa(c, vista)); v.setTime(14); v.setLamps(0.8); return [v, d]; }, quadroDepois = () => new Promise((ok) => setTimeout(ok, 500));
        const [a, da] = nova(), [b, db] = nova(); await quadroDepois(); const antes = a.snapshot(240); b.dispose(); await quadroDepois(); const depois = a.snapshot(240), viva = !da.querySelector('canvas').getContext('webgl2').isContextLost();
        const P = WebGL2RenderingContext.prototype, liga = P.linkProgram; let programas = 0; P.linkProgram = function (...x) { programas++; return liga.apply(this, x); }; for (const moveis of [false, true]) { a.setGrupo(casa3d.montarCasa(c, { ...vista, moveis })); await quadroDepois(); } P.linkProgram = liga;
        a.dispose(); da.remove(); db.remove(); return { igual: antes === depois, tam: antes.length, viva, programas };
      });
      t('fechar o 3D da casa não muda outra vista 3D aberta', r.igual && r.tam > 5000 && r.viva, r); t('esconder e mostrar os móveis não compila tudo de novo', r.programas === 0, r.programas); const c = await conta3d(); t('e nenhuma das duas fica presa', c.vivos === 0, c);
    });
    await p.close();
  },
};
for (const k of partes) await caso(k, PARTE[k]);
await browser.close();
if (pulados.length) console.log('pulado (só no servidor de desenvolvimento):', pulados.join(', '));
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `casa-teclas ${partes.join(', ')}: sem erros`, `(${ok} ok)`);
process.exit(erros.length ? 1 : 0);
