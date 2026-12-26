/**
 * O botão Navegador no alto da tela dos espaços e dentro de um espaço (0.46), com a janela do navegador de mentira.
 *  largura  da menor janela ao monitor grande, com e sem abas: nada em cima de nada, e a busca continua do tamanho de quem busca
 *  espaco   dentro do espaço ele só aparece com abas, e o cabeçalho continua cabendo
 *  lista    nomes compridos, quarenta abas, teclado, clique fora e janela que perde a vez
 *  gestos   cada clique pede a coisa certa ao navegador, e a falha é contada em palavras
 *  sites    a página inicial recebe só os sites dos espaços que a pessoa pode ver
 *  cores    o texto se lê nos dois temas
 *  web      na demonstração do site, o botão explica onde o navegador funciona
 *   npm run build && npx vite preview --port 4173 &   →   node tests/navegador-botao-0.46.mjs [caso|todos] [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const [qual = 'todos', pasta] = process.argv.slice(2), erros = []; let feitas = 0;
const ok = (v, o) => { feitas++; if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: veio ${JSON.stringify(a)}, e era para vir ${JSON.stringify(b)}`);
const nav = await chromium.launch(), montar = (F) => { F.lista = []; };
const aba = (id, titulo, site, x = {}) => ({ id, titulo, site, icone: '', atual: false, som: false, abrindo: false, ...x }), TRES = [aba(1, 'Loja da Ana', 'loja.exemplo.test'), aba(2, 'Painel de vendas da loja da esquina, com todos os pedidos de dezembro', 'painel.loja-da-esquina.exemplo.test', { som: true }), aba(3, 'Mapa', 'mapa.exemplo.test', { atual: true, abrindo: true })];
const no = (id, type, data) => ({ id, type, position: { x: 0, y: 0 }, width: 320, data }), espaco = (id, name, x = {}) => ({ id, name, kind: 'Implantação', phase: '', health: 'No prazo', pct: 0, owner: 'EU', meta: 'SEM DATA', sub: '', thumb: [1, 1, 1], current: 0, ...x });
const CFG = { spaces: [espaco('e1', 'Loja nova'), espaco('e2', 'Reforma'), espaco('e3', 'Só da direção', { reservado: true, owner: 'OUTRA' }), espaco('e4', 'Guardado', { arquivado: true })], boards: Object.fromEntries([['e1', 'loja'], ['e2', 'obra'], ['e3', 'segredo'], ['e4', 'antigo']].map(([e, s]) => [e, { nodes: [no('n' + e, 'link', { title: s, url: `https://${s}.exemplo.test/` })], edges: [], viewport: { x: 200, y: 200, zoom: 1 } }])) };
const LARGURAS = [1024, 1100, 1180, 1281, 1366, 1440, 1536, 1680, 1920, 2000, 2060, 2560];
const abre = (x = {}) => abrirTela(nav, { montar, onde: '/', cfg: { ...CFG, ...x.cfg }, w: x.w ?? 1440, h: 900, ...x.ctx }), botoesDoWindows = (p) => p.evaluate(() => { document.documentElement.style.setProperty('--wco-r', '138px'); document.documentElement.style.setProperty('--janela-dir', '138px'); });
/** A janelinha entra crescendo: a medida só vale depois. */
const assenta = (alvo) => alvo.evaluate((x) => Promise.all(x.getAnimations().map((a) => a.finished)));
/** Os quatro cantos da janelinha: o que está por cima de cada um tem de ser ela mesma, e não a barra lateral. */
const inteira = (alvo) => alvo.evaluate((x) => { const b = x.getBoundingClientRect(); return [[b.left + 14, b.top + 14], [b.right - 14, b.top + 14], [b.left + 14, b.bottom - 14], [b.right - 14, b.bottom - 14]].every(([a, c]) => x.contains(document.elementFromPoint(a, c))); });
const foto = async (p, nome) => { if (pasta) { await espera(300); await p.screenshot({ path: `${pasta}/${nome}.png` }); } };
/** O cabeçalho, medido: o que está em cima do quê, o que sai da beira, e o tamanho da busca. */
const mede = (p, sel) => p.evaluate((sel) => {
  const h = document.querySelector(sel), dir = h.getBoundingClientRect().right - parseFloat(getComputedStyle(h).paddingRight), tudo = [...h.querySelectorAll('button, a, label.busca, .health, .av-stack, h1')].filter((e) => !e.closest('.nvb-pop') && getComputedStyle(e).visibility !== 'hidden').map((e) => { const b = e.getBoundingClientRect(); return { e, n: (e.getAttribute('aria-label') || e.innerText).replace(/\s+/g, ' ').slice(0, 26), l: b.left, r: b.right, w: b.width }; }).filter((x) => x.w > 0), bate = [], mostra = (b) => b.getBoundingClientRect().width > 0;
  tudo.forEach((a, i) => tudo.slice(i + 1).forEach((b) => { if (!a.e.contains(b.e) && !b.e.contains(a.e) && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1.5) bate.push(`${a.n} × ${b.n}`); }));
  const vazio = tudo.filter((x) => x.e.matches('button') && !(x.e.innerText.trim() && parseFloat(getComputedStyle(x.e).fontSize) > 6) && ![...x.e.querySelectorAll('svg')].some((s) => s.getBoundingClientRect().width > 6)).map((x) => x.n), corta = tudo.filter((x) => x.e.matches('button:not([data-dica], .nvb-n), h1') && x.e.scrollWidth > x.e.clientWidth + 1.5).map((x) => x.n);
  return { bate, vazio, corta, fora: tudo.filter((x) => x.r > dir + 1 || x.l < 0).map((x) => x.n), sobra: h.scrollWidth - h.clientWidth, busca: Math.round(h.querySelector('.busca')?.getBoundingClientRect().width ?? 0), dica: !!h.querySelector('.busca-tecla')?.getBoundingClientRect().width, nav: [...h.querySelectorAll('.nvb > .btn')].filter(mostra).map((b) => (parseFloat(getComputedStyle(b.querySelector('b, span') ?? b).fontSize) > 6 ? b.innerText.trim() : '')) };
}, sel);
const passa = (m, onde) => { ok(!m.bate.length, `${onde}: um em cima do outro: ${m.bate}`); ok(!m.fora.length, `${onde}: passa da beira do cabeçalho, para baixo dos botões da janela: ${m.fora}`); ok(!m.vazio.length, `${onde}: botão sem texto nem ícone: ${m.vazio}`); ok(!m.corta.length, `${onde}: texto cortado: ${m.corta}`); ok(m.sobra <= 0, `${onde}: o cabeçalho transborda ${m.sobra} px`); };

const CASOS = {
  async largura() {
    const { p, erros: e, fecha } = await abre(); await botoesDoWindows(p);
    for (const [quantas, abas] of [['sem abas', []], ['3 abas', TRES], ['128 abas', Array.from({ length: 128 }, (_, i) => aba(i, 'Aba ' + i, 'a.test'))]]) {
      await p.evaluate((l) => window.__f.mudaAbas(l), abas);
      for (const w of LARGURAS) {
        await p.setViewportSize({ width: w, height: 900 }); await espera(160); const m = await mede(p, '.page-hd'), onde = `${w} px, ${quantas}`; passa(m, onde);
        ok(m.busca >= (w >= 1440 ? 170 : w >= 1180 ? 110 : w >= 1100 ? 100 : 76), `${onde}: a busca encolheu demais: ${m.busca} px`); ok(w < 1366 || m.nav[0] === 'Navegador', `${onde}: o botão mostra o nome: ${JSON.stringify(m.nav)}`); igual(m.nav.length, abas.length && w > 1140 ? 2 : 1, `${onde}: as metades do botão`); if (abas.length) igual(m.nav.at(-1), abas.length > 99 ? '99+' : String(abas.length), `${onde}: o número de abas se lê`);
        if (abas === TRES && [1024, 1281, 1440, 1920].includes(w)) await foto(p, `botao-${w}`);
        if (abas === TRES) {
          await p.locator('.nvb-n').click(); const pop = p.locator('.nvb-pop'); await assenta(pop); const c = await pop.boundingBox(), some = await pop.locator('b, small, button').evaluateAll((l) => l.filter((x) => x.innerText.trim() && parseFloat(getComputedStyle(x).fontSize) < 11).map((x) => x.innerText.trim()));
          ok(c.x >= 0 && c.x + c.width <= w && await inteira(pop), `${onde}: a lista abre inteira, com nada por cima`); igual(some, [], `${onde}: texto da lista que não aparece`); if ([1024, 1366].includes(w)) await foto(p, `botao-lista-${w}`); await p.keyboard.press('Escape');
        }
      }
    }
    ok(!e.length, e.join()); await fecha();
  },
  async espaco() {
    const { p, erros: e, fecha } = await abre(); await botoesDoWindows(p); await p.getByText('Loja nova').first().click(); await p.locator('.react-flow__node').first().waitFor(); ok(!await p.locator('.cv-header .nvb').count(), 'sem abas, o cabeçalho do espaço não ganha botão');
    for (const [quantas, abas] of [['3 abas', TRES], ['128 abas', Array.from({ length: 128 }, (_, i) => aba(i, 'Aba ' + i, 'a.test'))]]) {
      await p.evaluate((l) => window.__f.mudaAbas(l), abas);
      for (const w of LARGURAS) {
        await p.setViewportSize({ width: w, height: 900 }); await espera(160); passa(await mede(p, '.cv-header'), `no espaço, ${w} px, ${quantas}`);
        await p.locator('.cv-header .nvb-n').click(); const pop = p.locator('.nvb-pop'); await assenta(pop); const c = await pop.boundingBox(); ok(c.x >= 0 && c.x + c.width <= w && c.y + c.height <= 900 && await inteira(pop), `no espaço, ${w} px: a lista abre inteira na tela: ${JSON.stringify(c)}`); if (abas === TRES && [1024, 1440].includes(w)) await foto(p, `espaco-${w}`); await p.keyboard.press('Escape');
      }
    }
    ok(!e.length, e.join()); await fecha();
  },
  async lista() {
    const { p, erros: e, fecha } = await abre(); await botoesDoWindows(p); await p.evaluate((l) => window.__f.mudaAbas(l), TRES); const abre2 = p.locator('.nvb-n'), pop = p.locator('.nvb-pop'); igual(await abre2.getAttribute('aria-label'), '3 abas abertas', 'o nome para quem usa leitor de tela'); await abre2.click(); await assenta(pop);
    const linhas = await pop.locator('.nvb-aba').evaluateAll((l) => l.map((x) => { const t = x.querySelector('b'), r = x.getBoundingClientRect(), i = x.querySelector('.nvb-ic').offsetWidth; return { alto: r.height, corta: t.scrollWidth > t.clientWidth, dentro: [...x.children].every((c) => c.getBoundingClientRect().right <= r.right + 0.5), icone: i }; })); igual(linhas.map((x) => [x.alto, x.dentro, x.icone]), [[46, true, 20], [46, true, 20], [46, true, 20]], 'as linhas têm o mesmo tamanho, e nada sai delas'); ok(linhas[1].corta, 'o nome comprido termina em reticências');
    igual(await pop.locator('[aria-current]').count(), 1, 'a aba da frente está marcada'); await p.mouse.click(700, 600); ok(!await pop.count(), 'clique fora fecha'); await abre2.click(); await p.evaluate(() => dispatchEvent(new Event('blur'))); await espera(60); ok(!await pop.count(), 'quem vai para outra janela não deixa a lista aberta');
    // pelo teclado
    await abre2.focus(); await p.keyboard.press('Enter'); await pop.waitFor(); await p.keyboard.press('Tab'); ok(await pop.evaluate((x) => x.contains(document.activeElement)), 'Tab entra na lista'); await p.keyboard.press('Escape'); ok(!await pop.count() && await abre2.evaluate((x) => x === document.activeElement), 'Esc fecha e devolve o lugar');
    // muitas abas: a lista rola, e o botão de nova aba continua à vista
    await p.evaluate((l) => window.__f.mudaAbas(l), Array.from({ length: 40 }, (_, i) => aba(i, 'Aba número ' + i, 'site' + i + '.test'))); await abre2.click(); const c = await pop.boundingBox(); ok(c.y + c.height <= 900, 'com 40 abas a lista cabe na tela'); ok(await pop.locator('ul').evaluate((x) => x.scrollHeight > x.clientHeight), 'e rola'); ok(await pop.getByRole('button', { name: 'Nova aba' }).isVisible(), 'nova aba sempre à vista'); await foto(p, 'lista-40');
    // as abas fecham lá com a lista aberta aqui: ela sai, e não volta sozinha
    await p.evaluate(() => window.__f.mudaAbas([])); await espera(60); ok(!await pop.count(), 'sem abas, a lista fecha'); await p.evaluate((l) => window.__f.mudaAbas(l), TRES); await espera(60); ok(!await pop.count(), 'e não reabre sozinha'); ok(!e.length, e.join()); await fecha();
  },
  async gestos() {
    const { p, erros: e, fecha, chamadas } = await abre(); await p.locator('.nvb > .btn').first().click(); igual(await chamadas('browser.open'), [[null]], 'o botão abre o navegador, sem pedir site nenhum'); await p.evaluate((l) => window.__f.mudaAbas(l), TRES);
    await p.locator('.nvb-n').click(); await p.locator('.nvb-aba').nth(1).click(); igual(await chamadas('browser.ir'), [[2]], 'vai para a aba escolhida'); await p.locator('.nvb-n').click(); await p.getByRole('button', { name: 'Nova aba' }).click(); igual((await chamadas('browser.open'))[1], ['about:blank'], 'nova aba pede a página inicial');
    await p.evaluate(() => { window.__f.irFalha = true; }); await p.locator('.nvb-n').click(); await p.locator('.nvb-aba').first().click(); await espera(200); ok(/abrir a aba/i.test(await p.locator('body').innerText()), 'a falha é contada'); 
    await p.getByText('Loja nova').first().click(); await p.locator('.react-flow__node').first().waitFor(); await p.locator('.nvb-n').click(); await p.getByRole('button', { name: 'Levar Mapa ao quadro' }).click(); await p.locator('.nvb-n').click(); await p.getByRole('button', { name: 'Levar todas ao quadro' }).click(); igual(await chamadas('browser.quadro'), [[[3]], []], 'levar uma, e levar todas'); ok(!e.length, e.join()); await fecha();
  },
  async sites() {
    const { p, erros: e, fecha, chamadas } = await abre({ cfg: { dono: 'OUTRA' } }), pede = async () => { await p.evaluate(() => window.__f.pedeSites()); return (await chamadas('browser.sites')).at(-1)[0]; };
    igual((await pede()).map((x) => [x.nome, x.sites.map((s) => s.url)]), [['Loja nova', ['https://loja.exemplo.test/']], ['Reforma', ['https://obra.exemplo.test/']]], 'sem o espaço reservado de outra pessoa, e sem o arquivado');
    await p.evaluate(() => { history.pushState({}, '', '/espacos/e2'); dispatchEvent(new PopStateEvent('popstate')); }); await p.locator('.react-flow__node').first().waitFor(); await p.evaluate(() => { if (!location.hash) location.hash = '#/espacos/e2'; }); igual((await pede()).map((x) => x.nome), ['Reforma', 'Loja nova'], 'o espaço aberto vem primeiro'); ok(!e.length, e.join()); await fecha();
  },
  async cores() {
    for (const [tema, w] of [['light', 1440], ['dark', 1440], ['light', 1024], ['dark', 1024]]) {
      const { p, erros: e, fecha } = await abre({ w, cfg: { tema } }); if (w === 1024) await botoesDoWindows(p); await p.evaluate((l) => window.__f.mudaAbas(l), TRES); await p.locator('.nvb-n').click(); await assenta(p.locator('.nvb-pop'));
      const fraco = await p.evaluate(() => {
        const lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }, c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), cor = (l) => { c.clearRect(0, 0, 1, 1); for (const x of l) { c.fillStyle = x; c.fillRect(0, 0, 1, 1); } return [...c.getImageData(0, 0, 1, 1).data]; };
        return [...document.querySelectorAll('.nvb-pop b, .nvb-pop small, .nvb-pop button, .nvb-letra, .nvb > .btn, .nvb > .btn > b')].filter((x) => x.innerText.trim()).map((x) => { const fundos = []; for (let e = x; e; e = e.parentElement) fundos.unshift(getComputedStyle(e).backgroundColor); const f = cor(fundos), t = cor([...fundos, getComputedStyle(x).color]), a = lum(f), b = lum(t); return [x.innerText.trim().slice(0, 20), Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 10) / 10]; }).filter(([, r]) => r < 4.5);
      }); igual(fraco, [], `${tema}, ${w} px: texto difícil de ler`); await foto(p, `cores-${tema}-${w}`); ok(!e.length, e.join()); await fecha();
    }
  },
  async web() {
    const { p, erros: e, fecha } = await abrirTela(nav, { onde: '/' }), b = p.locator('.nvb > .btn'); igual(await b.count(), 1, 'na demonstração o botão também existe'); await b.click(); const q = p.locator('dialog.pg, [role=dialog].pg, .pg').first(); await q.waitFor(); ok(/app para computador/.test(await q.innerText()), 'ele explica onde funciona: ' + await q.innerText()); await foto(p, 'web'); await p.keyboard.press('Escape'); ok(!e.length, e.join()); await fecha();
  },
};
await Promise.all(Object.entries(CASOS).filter(([n]) => qual === 'todos' || qual === n).map(async ([n, f]) => { const antes = erros.length; try { await f(); } catch (x) { erros.push(String(x.message).slice(0, 500)); } if (qual === 'todos') for (let i = antes; i < erros.length; i++) if (!/^\w+: /.test(erros[i])) erros[i] = `${n}: ${erros[i]}`; }));
await nav.close(); console.log(JSON.stringify({ conferencias: feitas, erros }, null, 1)); process.exit(erros.length || !feitas ? 1 : 0);
