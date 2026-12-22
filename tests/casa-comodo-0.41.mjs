// Cômodo como peça, na tela (0.41): cômodo pronto num toque ou arrastado, levar, girar, duplicar, apagar, medir e as setas. O valor da obra muda em cada passo.
// Uso: npm run build && npx vite preview --port 4173 & node tests/casa-comodo-0.41.mjs [pasta] [mouse|catalogo|ocupado|avisos|toque]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots', partes = (process.argv[3] || 'mouse,catalogo,ocupado,avisos,toque').split(','), base = process.env.BASE || 'http://localhost:4173', DSF = Number(process.env.DSF || 1), escuro = process.env.ESCURO === '1';
mkdirSync(out, { recursive: true });
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const browser = await chromium.launch();
async function abrir({ final, modelo, ...op } = {}) {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: DSF, ...op }); p.setDefaultTimeout(9000);
  p.on('pageerror', (e) => erros.push('erro na página: ' + e)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  await p.goto(base + '/'); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await p.waitForTimeout(700);
  if (escuro) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await p.getByText('Criar aqui…').first().click(); await p.getByRole('menuitem', { name: /Projeto de casa/ }).first().click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-comeco').waitFor();
  if (final) { await p.setViewportSize(final); await p.waitForTimeout(300); }
  await (modelo ? p.locator('.cs-card', { hasText: modelo }).first() : p.locator('.cs-card.novo')).click(); await p.waitForTimeout(350);
  return p;
}
const num = (s) => Number(s.replace(/[^\d]/g, '')), valor = async (p) => num(await p.locator('.cs-obra b').textContent());
const conta = (p) => p.locator('.cs-svg .cp-amb').count(), nome = (p) => p.locator('.cs-peca h2').textContent({ timeout: 800 }).catch(() => ''), ferr = (p, n) => p.locator('.cs-ferr button', { hasText: n }).first().click();
const nomes = (p) => p.locator('.cs-svg .cp-nome text:first-child').allTextContents();
/** ponto da planta em metros → pixel da tela */
const px = (p, x, y) => p.evaluate(([x, y]) => { const s = document.querySelector('.cs-svg'), g = [...s.children].find((e) => e.tagName === 'g' && e.hasAttribute('transform')), [a, b, k] = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number), r = s.getBoundingClientRect(); return { x: r.left + a + x * k, y: r.top + b + y * k }; }, [x, y]);
const meio = async (p, s) => { const r = await p.locator(s).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const leva = async (p, de, d, durante) => { await p.mouse.move(de.x, de.y); await p.mouse.down(); await p.mouse.move(de.x + d[0] / 2, de.y + d[1] / 2, { steps: 4 }); await p.mouse.move(de.x + d[0], de.y + d[1], { steps: 4 }); await p.waitForTimeout(80); const r = durante ? await durante() : null; await p.mouse.up(); await p.waitForTimeout(200); return r; };
const campo = async (p, rotulo, v) => { await p.locator('.cs-num', { hasText: rotulo }).locator('input').fill(v); await p.keyboard.press('Enter'); await p.waitForTimeout(200); };
const balao = (p) => p.locator('.cs-balao').textContent({ timeout: 800 }).catch(() => '');

const PARTE = {
  /** desenhar vendo o preço, escolher, levar, girar, duplicar, apagar, medir, setas */
  async mouse() {
    const p = await abrir();
    t('prancheta vazia convida a arrastar', (await p.locator('.cs-convite').count()) === 1); await p.screenshot({ path: `${out}/comodo-convite.png` });
    const a = await px(p, 1, 1), b = await px(p, 5, 4); let r = await leva(p, a, [b.x - a.x, b.y - a.y], async () => { await p.screenshot({ path: `${out}/comodo-desenhando.png` }); return [await balao(p), await valor(p)]; });
    t('enquanto desenha, o balão mostra a medida e quanto soma', /4,00 × 3,00 m · 12 m² · \+ R\$\s?\d/.test(r[0]) && r[1] > 10000, r); t('ao soltar, o valor é o que estava no balão', (await valor(p)) === r[1] && (await conta(p)) === 1, [await valor(p), r[1]]);
    t('com um cômodo, o convite sai', (await p.locator('.cs-convite').count()) === 0);
    let q = await px(p, 5, 1); await p.mouse.click(q.x, q.y); q = await px(p, 7, 3); await p.mouse.move(q.x, q.y, { steps: 3 }); await p.keyboard.type('3x3'); await p.waitForTimeout(120); r = [await balao(p), await valor(p)]; await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    t('medida digitada também mostra o preço antes do Enter', /3 × 3 m · \+ R\$/.test(r[0]) && r[1] === (await valor(p)) && (await conta(p)) === 2, [r, await valor(p)]);
    // parede pela metade: Esc desiste e o valor volta
    await ferr(p, 'Parede'); q = await px(p, 3, 1); await p.mouse.click(q.x, q.y); q = await px(p, 3, 3.5); await p.mouse.move(q.x, q.y, { steps: 3 }); await p.waitForTimeout(100); const antes = r[1], meioDaParede = await valor(p); await p.keyboard.press('Escape'); await p.waitForTimeout(150); t('parede desenhada pela metade soma, e Esc devolve', meioDaParede > antes && (await valor(p)) === antes, [antes, meioDaParede, await valor(p)]);
    // escolher e levar
    await ferr(p, 'Selecionar'); q = await px(p, 6.5, 2.2); await p.mouse.click(q.x, q.y); await p.waitForTimeout(150); t('clique escolhe o cômodo', (await nome(p)) === 'Cômodo 2' && (await p.locator('.cs-alca').count()) === 1, await nome(p));
    const v0 = await valor(p), k = (await px(p, 1, 0)).x - (await px(p, 0, 0)).x; r = await leva(p, q, [3 * k, 0], () => balao(p)); t('levar para longe: cresce o valor, com o cômodo inteiro', /\+ R\$/.test(r) && (await valor(p)) > v0 && (await conta(p)) === 2, [r, v0, await valor(p)]);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(150); t('desfazer devolve lugar e valor', (await valor(p)) === v0);
    // Em cima do vizinho, ele encosta sozinho no lado livre mais perto: nada some, e o que o balão mostra é o que fica.
    q = await px(p, 6.5, 2.2); r = await leva(p, q, [-2.2 * k, -1.7 * k], async () => [await balao(p), await valor(p), await conta(p)]); const enc = await valor(p); t('em cima de outro cômodo: encosta ao lado, com o preço à vista', /R\$/.test(r[0]) && r[2] === 2 && enc === r[1] && enc !== v0 && (await conta(p)) === 2, [r, v0, enc, await conta(p)]);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(150); t('desfazer tira o encaixe', (await valor(p)) === v0);
    // setas, com e sem Shift
    await p.keyboard.press('Shift+ArrowRight'); await p.waitForTimeout(150); const v1 = await valor(p); await p.keyboard.press('Shift+ArrowLeft'); await p.waitForTimeout(150); t('seta com Shift anda 50 cm e volta', v1 > v0 && (await valor(p)) === v0, [v0, v1, await valor(p)]);
    // duplicar, girar, apagar
    await p.keyboard.press('Control+d'); await p.waitForTimeout(250); t('Ctrl+D duplica o cômodo e escolhe a cópia', (await conta(p)) === 3 && (await nome(p)) === 'Cômodo 3', [await conta(p), await nome(p)]); const v2 = await valor(p); t('a cópia soma no total', v2 > v0 + 5000, [v0, v2]);
    await p.keyboard.press('Delete'); await p.waitForTimeout(250); t('Delete apaga a cópia e o valor volta', (await conta(p)) === 2 && Math.abs((await valor(p)) - v0) <= 1, [v0, await valor(p)]);
    q = await px(p, 6.5, 2.2); await p.mouse.click(q.x, q.y); await p.waitForTimeout(150); await campo(p, 'Largura por dentro', '4'); const v3 = await valor(p); t('largura digitada no painel estica o cômodo e o valor', v3 > v0 && (await p.locator('.cs-num', { hasText: 'Largura por dentro' }).locator('input').inputValue()) === '4', [v0, v3]);
    await p.keyboard.press('r'); await p.waitForTimeout(200); const giro = await p.locator('.cs-num', { hasText: 'Fundo por dentro' }).locator('input').inputValue(); t('R gira: a largura vira fundo', giro === '4', giro); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
    await campo(p, 'Nome', 'Cozinha'); t('dar o nome já ajusta o uso e o acabamento', /Cozinha/.test(await p.locator('.cs-num', { hasText: 'Uso' }).locator('button').innerText()) && (await valor(p)) > v3, [await p.locator('.cs-num', { hasText: 'Uso' }).locator('button').innerText(), v3, await valor(p)]);
    const s = await p.locator('.cs-peca').innerText(), cai = num(/a obra cai (R\$\s?[\d.]+)/.exec(s)?.[1] ?? ''), v4 = await valor(p); await p.getByRole('button', { name: 'Apagar cômodo' }).click(); await p.waitForTimeout(250); t('apagar tira do total o que o painel prometeu', cai > 0 && Math.abs(v4 - (await valor(p)) - cai) <= 2 && (await conta(p)) === 1, [v4, cai, await valor(p)]);
    await ferr(p, 'Apagar'); q = await px(p, 3, 2.5); await p.mouse.click(q.x, q.y); await p.waitForTimeout(200); t('a borracha apaga o cômodo clicado', (await conta(p)) === 0 && (await valor(p)) === 0, [await conta(p), await valor(p)]);
    await p.close();
  },
  /** cômodos prontos: preço à vista, um toque encosta, arrastar põe onde soltar */
  async catalogo() {
    const p = await abrir(), v = []; t('dez cômodos prontos no catálogo', (await p.locator('.cs-pc .cs-fig-c').count()) === 10, await p.locator('.cs-pc .cs-fig-c').count());
    for (const n of ['Sala', 'Cozinha', 'Quarto de casal', 'Banheiro']) { await ferr(p, 'Cômodo'); await p.waitForTimeout(250); const cartao = p.locator('.cs-pc:has(.cs-fig-c)', { hasText: n }).first(), preco = num(await cartao.locator('b').innerText()), antes = await valor(p); await cartao.click(); await p.waitForTimeout(350); v.push([n, preco, (await valor(p)) - antes, await nome(p)]); }
    t('um toque põe o cômodo e soma o preço do cartão', v.every(([n, a, b, s]) => Math.abs(a - b) <= 1 && s === n), v); t('os quatro ficam na planta', (await conta(p)) === 4 && (await nomes(p)).sort().join() === 'Banheiro,Cozinha,Quarto de casal,Sala', await nomes(p));
    t('ficam encostados: a casa é uma só', await p.evaluate(() => { const r = [...document.querySelectorAll('.cs-svg .cp-amb')].map((e) => e.getBoundingClientRect()); const perto = (a, b) => a.left < b.right + 14 && b.left < a.right + 14 && a.top < b.bottom + 14 && b.top < a.bottom + 14; const vi = new Set([0]); for (let k = 0; k < 9; k++) r.forEach((a, i) => { if ([...vi].some((j) => perto(a, r[j]))) vi.add(i); }); return vi.size === r.length; }));
    t('depois do toque, a mão é a de selecionar', await p.locator('.cs-ferr button.on', { hasText: 'Selecionar' }).count() === 1); await p.screenshot({ path: `${out}/comodo-prontos.png` });
    // arrastar do catálogo para a planta
    await ferr(p, 'Cômodo'); await p.waitForTimeout(200); const pega = async (n) => { const q = `.cs-pc:has(.cs-fig-c):has-text("${n}")`; await p.locator(q).first().scrollIntoViewIfNeeded(); return meio(p, q); }, s = await p.locator('.cs-svg').boundingBox(), v0 = await valor(p), c2 = await pega('Varanda');
    const alvo = await p.evaluate(() => Math.max(...[...document.querySelectorAll('.cs-svg .cp-amb')].map((e) => e.getBoundingClientRect().bottom))), y = Math.min(s.y + s.height - 40, alvo + 90);
    await p.mouse.move(c2.x, c2.y); await p.mouse.down(); await p.mouse.move(c2.x - 60, c2.y, { steps: 4 }); await p.mouse.move(s.x + s.width * 0.42, y, { steps: 6 }); await p.waitForTimeout(150); const b = await balao(p), d = await valor(p); await p.screenshot({ path: `${out}/comodo-arrastando.png` }); await p.mouse.up(); await p.waitForTimeout(300);
    t('arrastar do catálogo mostra o preço antes de soltar', /\+ R\$/.test(b) && d > v0, [b, v0, d]); t('ao soltar, a varanda fica na planta com aquele valor', (await conta(p)) === 5 && (await valor(p)) === d && (await nome(p)) === 'Varanda', [await conta(p), await valor(p), d, await nome(p)]);
    const v1 = await valor(p); await ferr(p, 'Cômodo'); await p.waitForTimeout(200); const c3 = await pega('Garagem'), m = await p.evaluate(() => { const r = [...document.querySelectorAll('.cs-svg .cp-amb')].map((e) => e.getBoundingClientRect()).sort((a, b) => a.left - b.left)[0]; return { x: r.left, y: (r.top + r.bottom) / 2 }; }); await p.mouse.move(c3.x, c3.y); await p.mouse.down(); await p.mouse.move(c3.x - 60, c3.y, { steps: 3 }); await p.mouse.move(m.x + 14, m.y, { steps: 6 }); await p.waitForTimeout(120); const e1 = [await balao(p), await valor(p)]; await p.mouse.up(); await p.waitForTimeout(250); t('solto na beirada, por cima da parede: encosta do lado de fora, com o preço que o balão mostrou', /\+ R\$/.test(e1[0]) && (await conta(p)) === 6 && (await valor(p)) === e1[1] && e1[1] > v1, [e1, await conta(p), v1, await valor(p)]);
    await p.close();
  },
  /** casa cheia: no miolo não há lugar, e a tela diz isso antes de soltar */
  async ocupado() {
    const p = await abrir({ modelo: '3 quartos' }), v0 = await valor(p), n0 = await conta(p), miolo = await p.evaluate(() => { const b = [...document.querySelectorAll('.cs-svg .cp-amb')].map((e) => e.getBoundingClientRect()); return { x: (Math.min(...b.map((x) => x.left)) + Math.max(...b.map((x) => x.right))) / 2, y: (Math.min(...b.map((x) => x.top)) + Math.max(...b.map((x) => x.bottom))) / 2 }; });
    await ferr(p, 'Cômodo'); await p.waitForTimeout(250); const c = '.cs-pc:has(.cs-fig-c):has-text("Garagem")'; await p.locator(c).first().scrollIntoViewIfNeeded(); let q = await meio(p, c); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x - 60, q.y, { steps: 3 }); await p.mouse.move(miolo.x, miolo.y, { steps: 6 }); await p.waitForTimeout(150);
    let r = [await balao(p), await p.locator('.cs-ret.nao').count(), await valor(p)]; await p.screenshot({ path: `${out}/comodo-pronto-ocupado.png` }); t('cômodo pronto no miolo da casa: sombra e aviso antes de soltar', r[0] === 'Lugar ocupado' && r[1] === 1 && r[2] === v0, r);
    await p.mouse.up(); await p.waitForTimeout(250); t('solto ali, não entra e a dica diz o que fazer', (await conta(p)) === n0 && (await valor(p)) === v0 && /ocupado/.test(await p.locator('.cs-dica').first().textContent()) && (await p.locator('.cs-ret.nao').count()) === 0, [await conta(p), n0, await p.locator('.cs-dica').first().textContent()]);
    await ferr(p, 'Selecionar'); await p.waitForTimeout(200); q = await p.evaluate(() => { const e = [...document.querySelectorAll('.cs-svg text')].find((x) => /Garagem/.test(x.textContent)), b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }); await p.mouse.click(q.x, q.y); await p.waitForTimeout(200);
    r = await leva(p, q, [miolo.x - q.x, miolo.y - q.y], async () => { await p.screenshot({ path: `${out}/comodo-ocupado.png` }); return [await nome(p), await balao(p), await p.locator('.cs-ret.nao').count(), await valor(p)]; }); t('cômodo da casa levado para o miolo: avisa e não mexe', r[0] === 'Garagem' && r[1] === 'Lugar ocupado' && r[2] === 1 && r[3] === v0 && (await valor(p)) === v0 && (await conta(p)) === n0, [r, await valor(p), await conta(p)]);
    await p.close();
  },
  /** no celular: catálogo na gaveta, alça para levar com um dedo, dedo por dentro move a tela */
  async toque() {
    const p = await abrir({ viewport: { width: 1440, height: 900 }, final: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), cdp = await p.context().newCDPSession(p), dedo = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, id) => ({ x: q.x, y: q.y, id })) });
    const arrasta = async (de, d) => { await dedo('touchStart', de); for (let k = 1; k <= 8; k++) { await dedo('touchMove', { x: de.x + (d[0] * k) / 8, y: de.y + (d[1] * k) / 8 }); await p.waitForTimeout(20); } await dedo('touchEnd'); await p.waitForTimeout(300); }, vista = () => p.evaluate(() => [...document.querySelector('.cs-svg').children].find((e) => e.hasAttribute('transform')).getAttribute('transform'));
    for (const n of ['Sala', 'Banheiro']) { await p.locator('.cs-ferr button', { hasText: 'Cômodo' }).first().tap(); await p.waitForTimeout(150); if (!(await p.locator('.cs.painel').count())) await p.locator('.cs-puxa').tap(); await p.waitForTimeout(300); await p.locator('.cs-pc:has(.cs-fig-c)', { hasText: n }).first().tap(); await p.waitForTimeout(350); }
    t('celular: dois toques no catálogo, dois cômodos', (await conta(p)) === 2); t('celular: a gaveta fecha para mostrar a planta', (await p.locator('.cs.painel').count()) === 0); await p.screenshot({ path: `${out}/comodo-cel.png` });
    const v0 = await valor(p), a = await meio(p, '.cs-alca'), t0 = await vista(); t('celular: a alça tem tamanho de dedo', (await p.locator('.cs-alca').boundingBox()).width >= 40, await p.locator('.cs-alca').boundingBox());
    await arrasta(a, [10, 150]); t('celular: a alça leva o cômodo', (await valor(p)) !== v0 && (await conta(p)) === 2, [v0, await valor(p)]); const v1 = await valor(p), t1 = await vista(), m = await meio(p, '.cs-svg .cp-amb.on'); await arrasta(m, [40, -50]); t('celular: dedo por dentro do cômodo só move a tela', (await valor(p)) === v1 && (await vista()) !== t1, [v1, await valor(p), t0 === t1]);
    const larg = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); t('celular: nada sai para o lado', larg[0] <= larg[1], larg);
    // O catálogo é uma lista comprida: passar o dedo por cima dos cartões rola; segurar pega o cômodo.
    const abreCat = async (q) => { await q.locator('.cs-ferr button', { hasText: 'Cômodo' }).first().tap(); await q.waitForTimeout(200); if (await q.locator('.cs.estreito').count() && !(await q.locator('.cs.painel').count())) { await q.locator('.cs-puxa').tap(); await q.waitForTimeout(350); } };
    await abreCat(p); const rola = () => p.evaluate(() => document.querySelector('.cs-painel-c').scrollTop), n0 = await conta(p);
    const r0 = await rola(), sob = await meio(p, '.cs-pc:has(.cs-fig-c) >> nth=2'); await arrasta(sob, [0, -150]); t('celular: o dedo por cima dos cartões rola o catálogo', r0 === 0 && (await rola()) > 60 && (await conta(p)) === n0, [r0, await rola(), await conta(p), sob]);
    await p.evaluate(() => document.querySelector('.cs-painel-c').scrollTo(0, 0)); await p.waitForTimeout(150);
    const cart = await meio(p, '.cs-pc:has(.cs-fig-c) >> nth=2'), alvo = { x: 330, y: 150 }; await dedo('touchStart', cart); await p.waitForTimeout(320); t('celular: segurar levanta o cartão', await p.locator('.cs-pc.pego').count() === 1);
    for (let k = 1; k <= 12; k++) { await dedo('touchMove', { x: cart.x + ((alvo.x - cart.x) * k) / 12, y: cart.y + ((alvo.y - cart.y) * k) / 12 }); await p.waitForTimeout(20); } await p.screenshot({ path: `${out}/comodo-cel-leva.png` }); const parado = await rola(); await dedo('touchEnd'); await p.waitForTimeout(450);
    t('celular: segurar e arrastar põe o cômodo', (await conta(p)) === n0 + 1 && parado === 0, [await conta(p), parado]); t('celular: soltou, nada fica levantado', await p.locator('.cs-pc.pego, body.cs-levando').count() === 0);
    await p.close();
    // Tablet deitado: a planta fica ao lado do catálogo, então levar de lado pega na hora.
    const q = await abrir({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true }), c2 = await q.context().newCDPSession(q), d2 = (type, ...pts) => c2.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((z, id) => ({ x: z.x, y: z.y, id })) });
    await abreCat(q); const s0 = await meio(q, '.cs-pc:has(.cs-fig-c) >> nth=2'), para = await meio(q, '.cs-svg'); await d2('touchStart', s0); for (let k = 1; k <= 12; k++) { await d2('touchMove', { x: s0.x + ((para.x - s0.x) * k) / 12, y: s0.y + ((para.y - s0.y) * k) / 12 }); await q.waitForTimeout(20); } await d2('touchEnd'); await q.waitForTimeout(450);
    t('tablet: levar o cartão de lado põe o cômodo', (await conta(q)) === 1, await conta(q)); const chip = await q.locator('.cs-obra em').boundingBox(); t('tablet: o valor da mudança fica numa linha só', !!chip && chip.height < 26, chip); await q.screenshot({ path: `${out}/comodo-tablet.png` }); await q.close();
  },
  async avisos() {
    // Escada virada para a parede: o painel avisa e o botão leva até ela, mesmo vendo o outro andar.
    const p = await abrir({ modelo: 'Sobrado' }), linha = (x) => p.locator('.cs-avisos li', { hasText: x }), some = () => p.locator('.cs-avisos').count();
    t('sobrado pronto não tem nada a conferir', await some() === 0, await p.locator('.cs-avisos').allTextContents());
    const e = await px(p, 6.75, 7.4); await p.mouse.click(e.x, e.y); await p.waitForTimeout(150); t('a escada foi escolhida', /escada/i.test(await nome(p)), await nome(p));
    for (let i = 0; i < 2; i++) await p.keyboard.press('r'); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    t('escada virada para a parede: aviso', await linha('A escada começa colada numa parede.').count() === 1, await p.locator('.cs-avisos').allTextContents());
    await p.getByRole('button', { name: 'Superior', exact: true }).click(); await p.waitForTimeout(200); await linha('A escada começa').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/comodo-avisos.png` });
    await linha('A escada começa').getByRole('button', { name: 'Ver', exact: true }).click(); await p.waitForTimeout(250);
    t('"Ver" abre a escada no andar dela', /escada/i.test(await nome(p)) && (await p.locator('.cs-svg .cp-nome').allTextContents()).some((x) => /^Garagem/.test(x)), [await nome(p), await nomes(p)]);
    for (let i = 0; i < 2; i++) await p.keyboard.press('Control+z'); await p.keyboard.press('Escape'); await p.waitForTimeout(250); t('desfazer tira o aviso', await some() === 0, await p.locator('.cs-avisos').allTextContents());
    await p.close();
  },
};
for (const k of partes) { try { await PARTE[k](); } catch (e) { erros.push(`${k}: ${String(e).slice(0, 500)}`); } }
await browser.close();
console.log(`cômodo na tela ${partes.join(', ')}: ${erros.length ? '\n- ' + erros.join('\n- ') : 'sem erros'} (${ok} ok)`);
process.exit(erros.length ? 1 : 0);
