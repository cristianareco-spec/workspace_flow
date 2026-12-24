// 0.42.1, no app de verdade: o grupo do alto (IA, conversas, comentários, sino e tema).
// - os cinco botões ficam fora da área de arrastar a janela (dentro dela o clique não chega) e fora dos botões da janela;
// - o tema troca varrendo a tela, também com o quadro aberto, e nada quebra;
// - o sino abre a central embaixo dele; a IA, as conversas e os comentários abrem pelo alto;
// - na janela mais estreita que o app aceita (1024 x 640) nada sai do cabeçalho.
// Uso: npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node tests/topo-app-0.42.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2]; if (pasta) fs.mkdirSync(pasta, { recursive: true });
const erros = []; let feitas = 0; const ok = (c, m) => { feitas++; if (!c) erros.push(m); };
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-topo42-'));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const foto = async (page, n) => { if (pasta) await page.screenshot({ path: path.join(pasta, n + '.png') }); };
const ir = (page, rota) => page.evaluate((r) => { history.pushState({}, '', '#' + r); window.dispatchEvent(new PopStateEvent('popstate')); }, rota);
const tamanho = (app, w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]);
const sumiu = async (alvo) => { for (let i = 0; i < 50; i++) { if (!(await alvo.count())) return true; await espera(50); } return false; };
/** Onde cada botão do grupo está, se dá para clicar nele e se ele arrasta a janela. */
const grupo = (page, sel) => page.evaluate((sel) => {
  const hd = document.querySelector(sel); if (!hd) return null;
  const wco = navigator.windowControlsOverlay, area = wco?.visible ? wco.getTitlebarAreaRect() : null, st = getComputedStyle(hd);
  const regiao = (e) => { const s = getComputedStyle(e); return s.getPropertyValue('-webkit-app-region') || s.getPropertyValue('app-region') || s.webkitAppRegion || ''; };
  const dentro = hd.getBoundingClientRect().right - parseFloat(st.paddingRight);
  const b = [...hd.querySelectorAll('.tpo > button, [data-central-sino], .tpo-tema')].filter((e, i, l) => l.indexOf(e) === i && e.getBoundingClientRect().width > 0).map((e) => {
    const r = e.getBoundingClientRect(), no = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { n: e.getAttribute('aria-label'), l: r.left, r: r.right, t: r.top, b: r.bottom, regiao: regiao(e), alvo: e === no || e.contains(no), cima: no ? `${no.tagName.toLowerCase()}.${String(no.className).split(' ')[0]}` : 'nada', sobBotoes: !!area && r.top < area.bottom && r.right > area.right + 1 };
  });
  return { regiao: regiao(hd), b, dentro, cabe: hd.scrollWidth <= hd.clientWidth + 1, wco: area ? { l: area.left, r: area.right, alt: area.height } : null };
}, sel);
const conferir = async (page, sel, onde, quantos) => {
  const g = await grupo(page, sel); if (!g) { ok(false, `${onde}: não achei ${sel}`); return g; }
  ok(g.b.length === quantos, `${onde}: esperava ${quantos} botões no alto, vieram ${g.b.length} (${g.b.map((x) => x.n)})`);
  ok(g.regiao === 'drag', `${onde}: o cabeçalho devia arrastar a janela (veio "${g.regiao}")`);
  for (const x of g.b) {
    ok(x.regiao === 'no-drag', `${onde}: "${x.n}" está na área de arrastar a janela (o clique não chega nele)`);
    ok(x.alvo, `${onde}: "${x.n}" está embaixo de ${x.cima}`);
    ok(!x.sobBotoes && x.r <= g.dentro + 0.6, `${onde}: "${x.n}" fica embaixo dos botões da janela ou sai do cabeçalho (${x.r.toFixed(1)} > ${g.dentro.toFixed(1)})`);
  }
  ok(g.cabe, `${onde}: o cabeçalho transborda`);
  return g;
};
try {
  const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
  const page = await app.firstWindow(); page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await tamanho(app, 1440, 900);
  await page.getByPlaceholder('Como você quer ser chamado').fill('Topo Teste');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.waitForSelector('.itg-back', { timeout: 3000 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.itg-back', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  // a primeira abertura da Frota (preparar os agentes) tem teste próprio: aqui ela já foi vista
  await page.evaluate(() => localStorage.setItem('trama-preparo', '{"v":1,"visto":true}'));
  await page.locator('.page-hd .tpo').waitFor(); await espera(700);

  // 1. Em cada tela: cinco botões, clicáveis, fora da área de arrastar
  for (const [rota, nome] of [['/', 'Espaços'], ['/trilhas', 'Trilhas'], ['/frota', 'Frota'], ['/novelos', 'Novelos'], ['/pessoas', 'Pessoas'], ['/ajuda', 'Ajuda'], ['/ajustes', 'Ajustes']]) {
    await ir(page, rota); await page.locator('.page-hd .tpo').waitFor(); await espera(450);
    for (const [w, h] of [[1440, 900], [1024, 640]]) { await tamanho(app, w, h); await espera(350); await conferir(page, '.page-hd', `${nome} ${w}`, 5); if (rota === '/' || rota === '/frota') await foto(page, `topo-${nome.toLowerCase()}-${w}`); }
  }
  await tamanho(app, 1440, 900); await ir(page, '/'); await page.locator('.page-hd .tpo').waitFor(); await espera(400);

  // 2. O tema troca varrendo a tela
  const tema = page.locator('.page-hd .tpo-tema');
  ok(await tema.getAttribute('aria-label') === 'Tema escuro' && await page.evaluate(() => document.documentElement.dataset.theme) !== 'dark', 'o app devia começar no tema claro, com a lua no botão');
  ok(await page.evaluate(() => typeof document.startViewTransition === 'function'), 'este app devia saber trocar o tema varrendo a tela (startViewTransition)');
  await tema.click(); const indo = await page.evaluate(() => document.documentElement.dataset.temaVai ?? ''); await espera(250); await foto(page, 'tema-varrendo');
  ok(indo === 'dir', `ao clicar na lua, a varredura devia ir para a direita (veio "${indo}")`);
  await espera(1100);
  ok(await page.evaluate(() => document.documentElement.dataset.theme === 'dark' && !document.documentElement.dataset.temaVai) && await tema.getAttribute('aria-label') === 'Tema claro', 'o tema escuro não ficou, ou a varredura não terminou');
  await foto(page, 'tema-escuro');

  // 3. O sino abre a central embaixo dele; a IA, as conversas e os comentários abrem pelo alto
  const sino = page.locator('.page-hd [data-central-sino]'); await sino.click(); await page.locator('.ct-painel').waitFor(); await espera(450);
  const c = await page.evaluate(() => { const p = document.querySelector('.ct-painel').getBoundingClientRect(), s = document.querySelector('.page-hd [data-central-sino]').getBoundingClientRect(), x = document.querySelector('.ct-painel button[aria-label="Fechar"], .ct-painel .ct-x, .ct-painel header button'); const rx = x?.getBoundingClientRect(); return { p: [p.left, p.top, p.right, p.bottom], s: [s.left, s.top, s.right, s.bottom], w: innerWidth, h: innerHeight, fecha: x ? getComputedStyle(x).getPropertyValue('-webkit-app-region') || getComputedStyle(x).getPropertyValue('app-region') : 'sem botão', fechaTopo: rx?.top }; });
  ok(c.p[1] >= c.s[3] && c.p[1] - c.s[3] <= 16 && Math.abs(c.p[2] - c.s[2]) <= 8 && c.p[0] >= 8 && c.p[3] <= c.h - 8, `a central não abriu embaixo do sino: ${JSON.stringify(c)}`);
  await foto(page, 'central');
  await page.keyboard.press('Escape'); ok(await sumiu(page.locator('.ct-painel')), 'Esc não fechou a central');
  await page.locator('.page-hd .tpo-ia').click(); await page.locator('.chat-dock').waitFor(); await espera(500); await foto(page, 'ia');
  ok(await page.locator('.chat-dock .chat-title').isVisible(), 'a janela da IA não abriu pelo botão do alto');
  await page.keyboard.press('Control+j'); ok(await sumiu(page.locator('.chat-dock')), 'Ctrl+J não fechou a janela da IA');
  const tp = page.locator('.page-hd .tpo'), bc = tp.getByRole('button', { name: /^Conversas/ }), bm = tp.getByRole('button', { name: /^Comentários desta tela/ });
  await bc.click(); await page.locator('.cv-com.on').waitFor(); await espera(500);
  const cv = await page.evaluate(() => { const p = document.querySelector('.cv-com.on').getBoundingClientRect(), hd = document.querySelector('.page-hd .tpo').getBoundingClientRect(); return { topo: p.top, alto: hd.bottom }; });
  ok(cv.topo >= cv.alto, `as Conversas cobrem os botões do alto: ${JSON.stringify(cv)}`);
  await foto(page, 'conversas'); await bc.click(); ok(await sumiu(page.locator('.cv-com.on')) && await bc.getAttribute('aria-pressed') === 'false', 'o botão do alto não fechou as Conversas');
  await bm.click(); await page.locator('.cm-painel.pagina').waitFor(); await espera(400);
  const cm = await page.evaluate(() => { const p = document.querySelector('.cm-painel.pagina').getBoundingClientRect(), hd = document.querySelector('.page-hd .tpo').getBoundingClientRect(); return { topo: p.top, alto: hd.bottom }; });
  ok(cm.topo >= cm.alto, `os Comentários cobrem os botões do alto: ${JSON.stringify(cm)}`);
  await foto(page, 'comentarios'); await bm.click(); ok(await sumiu(page.locator('.cm-painel.pagina')), 'o botão do alto não fechou os Comentários');

  // 4. No quadro: o sino e o tema estão na barra dele, e a troca de tema passa por cima do quadro sem quebrar
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
  const dlg = page.getByRole('dialog', { name: 'Novo espaço' });
  await dlg.getByRole('button').filter({ hasText: /Outro|Em branco|Geral/ }).first().click().catch(() => {});
  await dlg.getByRole('button', { name: /Começar em branco/ }).first().click();
  await page.waitForSelector('.cv-header'); await espera(900);
  await conferir(page, '.cv-header', 'quadro 1440', 2);
  const tq = page.locator('.cv-header .tpo-tema'); await tq.click(); const volta = await page.evaluate(() => document.documentElement.dataset.temaVai ?? ''); await espera(1300);
  ok(volta === 'esq', `ao clicar no sol, a varredura devia voltar para a esquerda (veio "${volta}")`);
  ok(await page.evaluate(() => document.documentElement.dataset.theme !== 'dark' && !document.documentElement.dataset.temaVai), 'no quadro, o tema claro não voltou');
  ok(await page.locator('.react-flow').isVisible(), 'o quadro sumiu depois da troca de tema');
  await page.locator('.cv-header [data-central-sino]').click(); await page.locator('.ct-painel').waitFor(); await espera(400);
  const cq = await page.evaluate(() => { const p = document.querySelector('.ct-painel').getBoundingClientRect(), s = document.querySelector('.cv-header [data-central-sino]').getBoundingClientRect(); return { p: [p.left, p.top, p.right, p.bottom], s: [s.left, s.top, s.right, s.bottom], w: innerWidth }; });
  ok(cq.p[1] >= cq.s[3] && cq.p[1] - cq.s[3] <= 16 && cq.p[2] <= cq.w - 4 && cq.p[0] >= 4, `no quadro, a central não abriu embaixo do sino: ${JSON.stringify(cq)}`);
  await foto(page, 'quadro-central'); await page.keyboard.press('Escape'); await sumiu(page.locator('.ct-painel'));
  await tamanho(app, 1024, 640); await espera(450); await conferir(page, '.cv-header', 'quadro 1024', 1); await foto(page, 'quadro-1024');
  await app.close();
} catch (e) { erros.push(String(e).slice(0, 500)); }
fs.rmSync(ud, { recursive: true, force: true });
console.log(erros.length ? '- ' + erros.join('\n- ') + `\ntopo-app-0.42: ${erros.length} de ${feitas} falharam` : `topo-app-0.42: ${feitas} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
