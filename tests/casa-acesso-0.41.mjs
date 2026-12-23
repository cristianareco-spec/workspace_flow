// Projeto de casa para quem usa o celular, o teclado ou o leitor de tela (0.41): em pé e deitado, texto maior, dedo perto da parede,
// foco que segue a peça, setas nas abas, um anúncio só por mudança de valor e contraste das etiquetas.
// Uso: npm run build && npx vite preview --port 4173 & node tests/casa-acesso-0.41.mjs [pasta] [celular|deitado|dedo|comeco|teclado|foco|leitor|cores]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots', partes = (process.argv[3] || 'celular,deitado,dedo,comeco,teclado,foco,leitor,cores').split(','), base = process.env.BASE || 'http://localhost:4173', DSF = Number(process.env.DSF || 1), escuro = process.env.ESCURO === '1';
mkdirSync(out, { recursive: true });
let ok = 0; const erros = [];
const t = (nome, cond, extra) => { if (cond) ok++; else erros.push(nome + (extra !== undefined ? ' → ' + JSON.stringify(extra) : '')); };
const browser = await chromium.launch();
/** Abre um projeto no tamanho pedido. O quadro se monta no tamanho de computador, e a tela vira a do aparelho depois. */
async function abrir({ viewport: final, modelo = 'Casa de 2 quartos', parar = false, ...op } = {}) {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: DSF, ...op }); p.setDefaultTimeout(+process.env.ESPERA || 9000);
  p.on('pageerror', (e) => erros.push('erro na página: ' + e)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 300)); });
  await p.goto(base + '/'); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await p.waitForTimeout(700);
  if (escuro) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await p.getByText('Criar aqui…').first().click(); await p.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Abrir projeto' }).click(); await p.locator('.cs-comeco').waitFor();
  if (final) { await p.setViewportSize(final); await p.waitForTimeout(300); }
  if (!parar) { await (modelo ? p.locator('.cs-card', { hasText: modelo }).first() : p.locator('.cs-card.novo')).click(); await p.waitForTimeout(400); }
  return p;
}
const TOQUE = { hasTouch: true, isMobile: true }, num = (s) => Number(String(s).replace(/[^\d]/g, ''));
const total = async (p) => num(await p.locator('.cs-puxa b').textContent()), ferr = (p, n) => p.locator('.cs-ferr button', { hasText: n }).first().click(), aba = (p, n) => p.locator('.cs').getByRole('tab', { name: n }).click();
/** ponto da planta em metros → pixel da tela, e a vista */
const vista = (p) => p.evaluate(() => { const s = document.querySelector('.cs-svg'), g = [...s.children].find((e) => e.tagName === 'g' && e.hasAttribute('transform')), [x, y, k] = g.getAttribute('transform').match(/-?[\d.]+/g).map(Number), r = s.getBoundingClientRect(); return { x: r.left + x, y: r.top + y, k, w: r.width, h: r.height }; });
const px = async (p, x, y) => { const v = await vista(p); return { x: v.x + x * v.k, y: v.y + y * v.k }; };
/** um ponto livre no meio de uma parede de pé (sem porta, janela ou móvel por cima) */
const naParede = (p) => p.evaluate(() => { for (const g of document.querySelectorAll('.cs-svg .cp-par')) { const r = g.querySelector('.c').getBoundingClientRect(); if (r.width > 12 || r.height < 60) continue; for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) { const x = r.x + r.width / 2, y = r.y + r.height * f; if (document.elementFromPoint(x, y)?.closest('.cp-par') === g) return { x, y }; } } return null; });
/** o meio do nome de um cômodo */
const noNome = async (p, n) => { const r = await p.locator('.cs-svg .cp-nome text', { hasText: n }).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const semMoveis = async (p) => { await p.getByRole('button', { name: 'Mostrar' }).click(); await p.getByRole('switch', { name: 'Móveis' }).click(); await p.getByRole('button', { name: 'Mostrar' }).click(); await p.waitForTimeout(150); };
const dedosDe = async (p) => { const c = await p.context().newCDPSession(p); return (type, ...pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, id) => ({ x: q.x, y: q.y, id, radiusX: 1, radiusY: 1 })) }); };
/** o que está mesmo à vista e ao alcance: inteiro na tela e por cima no próprio centro */
const alcanca = (loc) => loc.evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(), a = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width > 0 && r.x >= -0.5 && r.y >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && !!a && (e === a || e.contains(a) || a.contains(e)); }));

const PARTE = {
  /** 390 × 844 em pé: o aviso aparece, o catálogo se acha, a lista volta ao começo e o texto a 150% cabe */
  async celular() {
    const p = await abrir({ viewport: { width: 390, height: 844 }, ...TOQUE });
    for (const f of ['Cômodo', 'Porta', 'Janela', 'Escada', 'Telhado', 'Móvel']) {
      await ferr(p, f); await p.waitForTimeout(120); const b = p.getByRole('button', { name: 'Ver peças e preços' }), tem = await b.count();
      if (!tem || !(await alcanca(b))[0]) { t(`celular: com ${f}, dá para chegar às peças e aos preços`, false, tem); continue; }
      if (f === 'Cômodo') await p.screenshot({ path: `${out}/acesso-cel-pecas.png` });
      await b.tap(); await p.waitForTimeout(200); const visto = await p.locator('.cs-pc:visible').count(), preco = /R\$/.test(await p.locator('.cs-painel-c').innerText()); t(`celular: com ${f}, dá para chegar às peças e aos preços`, visto > 0 && preco, [visto, preco]);
      await p.locator('.cs-puxa').tap(); await p.waitForTimeout(150);
    }
    await ferr(p, 'Selecionar'); const q = await noNome(p, 'Circulação'); await p.touchscreen.tap(q.x, q.y); await p.waitForTimeout(200); await p.locator('.cs-puxa').tap(); await p.waitForTimeout(250);
    const quem = await p.locator('.cs-peca h2').textContent().catch(() => ''), v = await total(p); await p.getByRole('button', { name: 'Girar' }).tap(); await p.waitForTimeout(250); const msg = p.getByText(/não cabe aqui/), viu = await msg.evaluateAll((es) => es.some((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight && getComputedStyle(e).display !== 'none'; }));
    t('celular: girar o que não cabe explica por quê, com a gaveta aberta', viu && (await total(p)) === v, [quem, viu, await msg.count()]); await p.screenshot({ path: `${out}/acesso-cel-girar.png` });
    await p.waitForTimeout(4600); t('celular: o aviso sai sozinho', !(await p.getByText(/não cabe aqui/).count())); await p.locator('.cs-puxa').tap(); await p.waitForTimeout(150);
    // Medir em cima de uma parede não pinta a parede
    await ferr(p, 'Medir'); await p.waitForTimeout(100); const cor = () => p.evaluate(() => [...new Set([...document.querySelectorAll('.cs-svg .cp-par .c')].map((e) => getComputedStyle(e).fill))]), c0 = await cor(); for (const x of [1.5, 5]) { const m = await px(p, x, 0); await p.touchscreen.tap(m.x, m.y); await p.waitForTimeout(150); } await p.waitForTimeout(400); const c1 = await cor(); t('celular: medir em cima da parede não pinta a parede', c1.join() === c0.join(), [c0, c1]); await p.keyboard.press('Escape');
    // trocar de lista no orçamento
    await aba(p, 'Orçamento'); await p.waitForTimeout(250); await p.locator('.cs-tab').evaluate((e) => e.scrollTo(0, 1100)); await p.getByRole('button', { name: 'Por peça' }).tap(); await p.waitForTimeout(150); const topo = await p.locator('.cs-tab').evaluate((e) => e.scrollTop); await p.locator('.cs-tab').evaluate((e) => e.scrollTo(0, 700)); await p.getByRole('button', { name: 'Por material' }).tap(); await p.waitForTimeout(150); t('celular: trocar de lista no orçamento volta ao começo', topo === 0 && (await p.locator('.cs-tab').evaluate((e) => e.scrollTop)) === 0, topo);
    // texto a 150% no mesmo aparelho
    await p.setViewportSize({ width: 260, height: 563 }); await p.waitForTimeout(400); const abas = await alcanca(p.locator('.cs').getByRole('tab')), alt = await p.locator('.cs-tab').evaluate((e) => { const r = e.getBoundingClientRect(); return Math.min(innerHeight, r.bottom) - r.top; }); t('texto a 150%: as três abas cabem', abas.length === 3 && abas.every(Boolean), abas); t('texto a 150%: sobra tabela no orçamento', alt >= 200, alt); await p.screenshot({ path: `${out}/acesso-cel-150.png` });
    await aba(p, 'Planta'); await p.waitForTimeout(250); t('texto a 150%: sobra planta', (await vista(p)).h >= 280, (await vista(p)).h); await p.getByRole('button', { name: 'Mostrar' }).tap(); await p.waitForTimeout(150); t('texto a 150%: o menu Mostrar não sai pelo topo', (await p.locator('.cs-camadas').boundingBox()).y >= 0, await p.locator('.cs-camadas').boundingBox());
    await p.close();
  },
  /** celular deitado: ferramentas de um lado, painel do outro, planta no meio */
  async deitado() {
    for (const [w, h, min] of [[844, 390, 300], [675, 312, 225], [563, 260, 175], [932, 430, 330]]) {
      const p = await abrir({ viewport: { width: w, height: h }, ...TOQUE }), d = `deitado ${w}×${h}: `, a = await vista(p); await p.screenshot({ path: `${out}/acesso-deitado-${w}.png` });
      t(d + 'a planta tem altura para trabalhar', a.h >= min, a); t(d + 'a casa aparece numa escala que o dedo alcança', a.k >= (h - 160) / 11, a.k);
      t(d + 'abas, fechar e desfazer ao alcance', [...(await alcanca(p.locator('.cs').getByRole('tab'))), ...(await alcanca(p.getByRole('button', { name: 'Fechar o projeto' })))].every(Boolean), await alcanca(p.locator('.cs').getByRole('tab')));
      await p.getByRole('button', { name: 'Mostrar' }).tap(); await p.waitForTimeout(200); const cam = []; for (const b of await p.locator('.cs-camadas button').all()) { if (h < 300) await b.scrollIntoViewIfNeeded(); cam.push((await b.evaluate((e) => { const r = e.getBoundingClientRect(), a = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.y >= 0 && e.contains(a); }))); } t(d + 'as sete chaves do Mostrar ao alcance', cam.length === 7 && cam.every(Boolean), cam); await p.screenshot({ path: `${out}/acesso-deitado-mostrar-${w}.png` }); await p.getByRole('button', { name: 'Mostrar' }).tap(); await p.waitForTimeout(120);
      if (w < 860) {
        await p.locator('.cs-puxa').tap(); await p.waitForTimeout(300); const b = await vista(p), g = await p.locator('.cs-painel').boundingBox(); await p.screenshot({ path: `${out}/acesso-deitado-aberto-${w}.png` }); t(d + 'com o painel aberto a planta continua à vista, ao lado', b.h >= min && b.w >= 180 && g.height >= h * 0.7 && g.width >= 200, [b, g]);
        await p.locator('.cs-puxa').tap(); await p.waitForTimeout(200);
      }
      await aba(p, 'Orçamento'); await p.waitForTimeout(250); const alt = await p.locator('.cs-tab').evaluate((e) => { const r = e.getBoundingClientRect(); return Math.min(innerHeight, r.bottom) - r.top; }); t(d + 'sobra tabela no orçamento', alt >= h * 0.4, alt); await p.screenshot({ path: `${out}/acesso-deitado-orc-${w}.png` });
      await aba(p, '3D'); await p.waitForTimeout(500); const c = await p.locator('.cs-3d canvas').boundingBox(); t(d + 'o 3D usa a altura toda', c.height >= min, c); await p.close();
    }
  },
  /** o dedo quase nunca cai no meio da parede: perto dela, puxar estica; parado, escolhe o que está embaixo; no meio do cômodo, a tela anda */
  async dedo() {
    for (const modelo of ['Casa de 2 quartos', 'Casa de 3 quartos']) {
      const p = await abrir({ viewport: { width: 390, height: 844 }, ...TOQUE, modelo }), dedos = await dedosDe(p); await semMoveis(p);
      // uma parede de pé com espaço dos dois lados, num ponto sem porta nem janela, em metros (em cômodo apertado a faixa encolhe de propósito)
      const w = await p.evaluate(() => {
        const s = document.querySelector('.cs-svg'), m = [...s.children].find((e) => e.hasAttribute('transform')).getScreenCTM(), comodos = [...s.querySelectorAll('.cp-amb')].map((e) => e.getBBox());
        for (const g of s.querySelectorAll('.cp-par')) { const r = g.querySelector('.c').getBBox(), x = r.x + r.width / 2; if (r.width > 0.3 || r.height < 2) continue; for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) { const y = r.y + r.height * f, em = (d) => document.elementFromPoint(m.a * x + m.e + d, m.d * y + m.f); if (em(0)?.closest('.cp-par') === g && [-30, -13, -9, -5, 5, 9, 13, 30].every((d) => [-10, 0, 10].every((v) => !document.elementFromPoint(m.a * x + m.e + d, m.d * y + m.f + v)?.closest('.cp-abg'))) && [-0.4, 0.4].every((d) => { const c = comodos.find((c) => x + d > c.x && x + d < c.x + c.width && y > c.y && y < c.y + c.height); return !c || (c.width > 2.2 && c.height > 2.2); })) return { x, y, dentro: comodos.some((c) => x - 0.4 > c.x && x - 0.4 < c.x + c.width && y > c.y && y < c.y + c.height) ? -1 : 1 }; } }
      });
      const puxa = async (dx, dy = 0, y = w.y) => { const a = await vista(p), v0 = await total(p), q = { x: a.x + w.x * a.k + dx, y: a.y + y * a.k + dy }; await dedos('touchStart', q); for (let i = 1; i <= 6; i++) { await dedos('touchMove', { x: q.x + i * 5, y: q.y }); await p.waitForTimeout(16); } await dedos('touchEnd'); await p.waitForTimeout(180); const b = await vista(p), r = { valor: (await total(p)) - v0, tela: Math.round(b.x - a.x) }; if (r.valor) { await p.getByRole('button', { name: 'Desfazer' }).click(); await p.waitForTimeout(120); } else if (r.tela) { await p.locator('.cs-zoom button').last().tap(); await p.waitForTimeout(120); } return r; };
      for (const dx of [0, 5, 9, 13, -5, -9, -13]) { const r = await puxa(dx); t(`dedo: ${modelo}, a ${dx} px da parede, puxar estica`, r.valor !== 0 && r.tela === 0, r); }
      const longe = await puxa(30 * w.dentro); t(`dedo: ${modelo}, longe da parede a tela anda`, longe.valor === 0 && longe.tela > 15, longe);
      // ao longo da parede a tela anda; perto de um canto, o rumo do dedo escolhe a parede
      const corre = async (dx, dy, mx, my) => { const a = await vista(p), v0 = await total(p), q = { x: a.x + w.x * a.k + dx, y: a.y + w.y * a.k + dy }; await dedos('touchStart', q); for (let i = 1; i <= 6; i++) { await dedos('touchMove', { x: q.x + (mx * i) / 6, y: q.y + (my * i) / 6 }); await p.waitForTimeout(16); } await dedos('touchEnd'); await p.waitForTimeout(180); const b = await vista(p); return { valor: (await total(p)) - v0, tela: Math.round(Math.hypot(b.x - a.x, b.y - a.y)) }; };
      const longo = await corre(9 * w.dentro, 0, 0, 40); t(`dedo: ${modelo}, correr ao longo da parede leva a tela`, longo.valor === 0 && longo.tela > 25, longo); await p.locator('.cs-zoom button').last().tap(); await p.waitForTimeout(150);
      const a = await vista(p); await p.touchscreen.tap(a.x + w.x * a.k + 12 * w.dentro, a.y + w.y * a.k); await p.waitForTimeout(200); t(`dedo: ${modelo}, um toque parado escolhe o que está embaixo dele`, (await p.locator('.cp-amb.on').count()) === 1 && !(await p.locator('.cp-par.on').count()), [await p.locator('.cp-amb.on').count(), await p.locator('.cp-par.on').count()]);
      await p.close();
    }
  },
  /** tela "Por onde começar": o que não vale ali não acende, e Do zero cai na planta */
  async comeco() {
    for (const op of [{}, { viewport: { width: 390, height: 844 }, ...TOQUE }]) {
      const p = await abrir({ ...op, parar: true }), d = op.hasTouch ? 'celular' : 'computador', abas = await p.locator('.cs').getByRole('tab').evaluateAll((es) => es.map((e) => e.disabled)), fs = await p.locator('.cs-ferr button').evaluateAll((es) => es.map((e) => e.disabled));
      t(`começo no ${d}: abas e ferramentas esperam a escolha`, abas.length >= 3 && abas.every(Boolean) && fs.length > 5 && fs.every(Boolean), [abas, fs]); await p.screenshot({ path: `${out}/acesso-comeco-${d}.png` });
      await p.locator('.cs-card.novo').click(); await p.waitForTimeout(300); t(`começo no ${d}: Do zero abre a planta com o convite`, (await p.locator('.cs').getByRole('tab', { name: 'Planta' }).getAttribute('aria-selected')) === 'true' && (await p.locator('.cs-convite').isVisible()), await p.locator('.cs').getByRole('tab', { name: 'Planta' }).getAttribute('aria-selected'));
      if (!op.hasTouch) { // de outro modelo, vindo do 3D
        await p.close(); const q = await abrir(); await aba(q, '3D'); await q.waitForTimeout(400); await q.getByRole('button', { name: 'Começar de outro modelo' }).click(); await q.waitForTimeout(200); await q.locator('.cs-card.novo').click(); await q.waitForTimeout(300); t('começo: vindo do 3D, Do zero também cai na planta', (await q.locator('.cs').getByRole('tab', { name: 'Planta' }).getAttribute('aria-selected')) === 'true' && (await q.locator('.cs-convite').isVisible())); await q.close();
      } else await p.close();
    }
    const p = await abrir({ parar: true, reducedMotion: 'reduce' }), mexe = await p.evaluate(() => document.querySelector('.cs-comeco').getAnimations({ subtree: true }).map((a) => a.animationName ?? 'transição')); t('movimento reduzido: o emblema fica parado', mexe.length === 0, mexe); await p.close();
  },
  /** o foco segue a peça, as setas trocam de aba e nada muda sem querer */
  async teclado() {
    const p = await abrir({ viewport: { width: 1440, height: 900 } }), onde = () => p.evaluate(() => { const a = document.activeElement; return { painel: !!a.closest('.cs-painel'), comeco: !!a.closest('.cs-comeco'), t: (a.getAttribute('aria-label') || a.textContent || a.tagName).trim().slice(0, 40) }; }), valor = async () => num(await p.locator('.cs-obra b').textContent());
    const ate = async (loc) => { await loc.focus(); };
    await p.keyboard.press('c'); await p.waitForTimeout(150); await ate(p.locator('.cs-pc', { hasText: 'Quarto' }).first()); await p.keyboard.press('Enter'); await p.waitForTimeout(250); t('teclado: pôr um cômodo pronto escolhe ele', (await p.locator('.cp-amb.on').count()) === 1); await p.keyboard.press('Tab'); let a = await onde(); t('teclado: depois de pôr a peça, o Tab segue no painel dela', a.painel, a);
    let n = 0; while (n < 14 && !(await p.evaluate(() => /Largura/.test(document.activeElement.closest('.cs-num')?.textContent ?? '')))) { await p.keyboard.press('Tab'); n++; } t('teclado: poucos Tabs até a largura', n < 14, n); await p.keyboard.press('Control+z'); await p.waitForTimeout(150);
    await aba(p, 'Orçamento'); await p.getByRole('button', { name: 'Por peça' }).click(); await ate(p.locator('.cs-pecas button').nth(2)); await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.keyboard.press('Tab'); a = await onde(); t('teclado: escolher na lista de peças leva o Tab ao painel dela', a.painel, a);
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); await ate(p.getByRole('button', { name: 'Começar de outro modelo' })); await p.keyboard.press('Enter'); await p.waitForTimeout(250); await p.keyboard.press('Tab'); a = await onde(); t('teclado: Começar de outro modelo leva o Tab aos modelos', a.comeco, a); await p.keyboard.press('Escape'); await p.waitForTimeout(200); a = await onde(); t('teclado: desistir de trocar volta ao painel, no botão que abriu a tela', a.painel && a.t === 'Começar de outro modelo', a);
    await ate(p.getByRole('button', { name: 'Mostrar' })); await p.keyboard.press('Enter'); await p.waitForTimeout(120); await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Escape'); await p.waitForTimeout(120); a = await onde(); t('teclado: Esc fecha o Mostrar e devolve o foco ao botão', a.t === 'Mostrar' && !(await p.locator('.cs-camadas').count()), a);
    // setas nas abas, com uma parede escolhida
    const q = await naParede(p); await p.mouse.click(q.x, q.y); await p.waitForTimeout(150); const v = await valor(), nomeAba = () => p.locator('.cs [role=tab][aria-selected=true]').textContent(); t('teclado: a parede está escolhida', (await p.locator('.cp-par.on').count()) === 1); await ate(p.locator('.cs').getByRole('tab', { name: 'Planta' })); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300); const x = [await nomeAba(), await onde()]; await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300); x.push(await nomeAba()); await p.keyboard.press('End'); await p.waitForTimeout(200); x.push(await nomeAba()); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300); x.push(await nomeAba());
    t('teclado: as setas passam de aba em aba, e o foco vai junto', x[0] === '3D' && x[1].t === '3D' && x[2] === 'Lado a lado' && x[3] === 'Orçamento' && x[4] === 'Planta', x); t('teclado: seta na aba não mexe na obra', (await valor()) === v, [v, await valor()]);
    let abas = 0; await p.locator('.cs').getByRole('tab', { name: 'Planta' }).focus(); await p.keyboard.press('Tab'); abas = await p.evaluate(() => document.activeElement.getAttribute('role')); t('teclado: as abas contam como uma parada do Tab', abas !== 'tab', abas);
    await p.close();
  },
  /** o contorno do foco aparece inteiro e nenhum campo fica embaixo do cabeçalho da tabela */
  async foco() {
    const p = await abrir({ viewport: { width: 1440, height: 900 } }), muda = async (loc, rotulo) => {
      await loc.evaluate((e) => e.blur()); const r = await loc.boundingBox(), clip = { x: Math.max(0, r.x - 5), y: Math.max(0, r.y - 5), width: Math.min(1440 - Math.max(0, r.x - 5), r.width + 10), height: Math.min(900 - Math.max(0, r.y - 5), r.height + 10) }; await p.waitForTimeout(80); const a = await p.screenshot({ clip }); await p.keyboard.press('Shift'); await loc.focus(); await p.waitForTimeout(80); const b = await p.screenshot({ clip });
      const n = await p.evaluate(async ([a, b]) => { const le = async (s) => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()), c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; }, [x, y] = [await le(a), await le(b)]; let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 60) n++; return n; }, [a.toString('base64'), b.toString('base64')]);
      const per = 2 * (Math.min(r.width, 1440 - r.x) + Math.min(r.height, 900 - r.y)); t(`foco: contorno inteiro em ${rotulo}`, n >= per * 1.4, [n, Math.round(per)]);
    };
    for (const r of ['Afastar', 'Aproximar', 'Enquadrar']) await muda(p.locator('.cs-zoom').getByRole('button', { name: new RegExp(r) }), r);
    await aba(p, 'Orçamento'); await p.waitForTimeout(250); await muda(p.locator('.cs-tab'), 'a tabela do orçamento');
    await p.locator('.cs-tab').evaluate((e) => e.scrollTo(0, 1e6)); await p.locator('.cs-preco input').last().focus(); const cobertos = []; for (let i = 0; i < 60; i++) { await p.keyboard.press('Shift+Tab'); const r = await p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(), h = document.querySelector('.cs-tab thead th').getBoundingClientRect(); return a.closest('.cs-tab') && a.tagName !== 'DIV' ? [Math.round(r.top), Math.round(h.bottom), a.closest('tr')?.textContent.slice(0, 24)] : null; }); if (r && r[0] < r[1]) cobertos.push(r); }
    t('foco: nenhum preço fica atrás do cabeçalho', cobertos.length === 0, cobertos.slice(0, 4));
    // A tela "Por onde começar" recebe o foco no título, e voltar devolve ao botão que a abriu.
    await aba(p, 'Planta'); await p.waitForTimeout(250); const ativo = () => p.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 40)); await p.getByRole('button', { name: 'Começar de outro modelo' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(250); const no = await ativo(); await p.getByRole('button', { name: 'Voltar para a casa' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(250); const na = await ativo(); await p.keyboard.press('Enter'); await p.waitForTimeout(250); await p.keyboard.press('Escape'); await p.waitForTimeout(250); const esc = await ativo(); t('foco: trocar de modelo leva ao título, e voltar devolve ao botão', no === 'Por onde começar' && na === 'Começar de outro modelo' && esc === 'Começar de outro modelo', [no, na, esc]);
    // Escolhida outra casa pelo teclado, o cartão some da tela: o foco vai para a ferramenta que ficou na mão, e não para o nada.
    const escolhe = async (nome) => { await p.getByRole('button', { name: 'Começar de outro modelo' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(250); await p.locator('.cs-card', { hasText: nome }).first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(350); return ativo(); }, kit = await escolhe('Kitnet'), zero = await escolhe('Do zero'); t('foco: escolher um modelo pelo teclado deixa o foco na ferramenta', kit === 'Selecionar' && zero === 'Cômodo', [kit, zero]); await p.close();
    const c = await abrir({ viewport: { width: 390, height: 844 }, ...TOQUE }); await c.locator('.cs-puxa').tap(); await c.waitForTimeout(200); await c.locator('.cs-barras button', { hasText: 'Pintura' }).tap(); await c.waitForTimeout(700); const r = await c.evaluate(() => { const l = [...document.querySelectorAll('.cs-tab .et th')].find((e) => /Pintura/.test(e.textContent)), h = document.querySelector('.cs-tab thead th'), g = document.createRange(); g.selectNodeContents(l); return [Math.round(g.getBoundingClientRect().top), Math.round(h.getBoundingClientRect().bottom)]; }); t('foco: abrir uma etapa mostra o título dela inteiro', r[0] >= r[1], r); await c.close();
  },
  /** leitor de tela: um anúncio por mudança, e só o projeto na árvore */
  async leitor() {
    const vigia = (p) => p.evaluate(() => { window.__ditos = []; const viva = (n) => { const e = (n.nodeType === 1 ? n : n.parentElement)?.closest('[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"]'); if (!e || !e.closest('.cs')) return null; for (let x = e; x; x = x.parentElement) if (getComputedStyle(x).display === 'none' || x.inert || x.getAttribute('aria-hidden') === 'true') return null; return e; }; new MutationObserver((ms) => { const es = new Set(ms.map((m) => viva(m.target)).filter(Boolean)); es.forEach((e) => window.__ditos.push(e.textContent)); }).observe(document.querySelector('.cs'), { subtree: true, childList: true, characterData: true }); }), ditos = (p) => p.evaluate(() => { const d = window.__ditos; window.__ditos = []; return d; }), valores = (d) => d.filter((x) => /R\$/.test(x));
    let p = await abrir({ viewport: { width: 390, height: 844 }, ...TOQUE }); let q = await naParede(p); await p.touchscreen.tap(q.x, q.y); await p.waitForTimeout(200); await p.locator('.cs-puxa').tap(); await p.waitForTimeout(200); await vigia(p);
    await p.locator('.cs-num', { hasText: 'Comprimento' }).locator('input').fill('9'); await p.keyboard.press('Enter'); await p.waitForTimeout(900); let d = valores(await ditos(p)), v = await p.locator('.cs-puxa b').textContent(); t('leitor no celular: a mudança do valor é anunciada, uma vez', d.length === 1 && d[0].includes(v), [d, v]); await p.waitForTimeout(3600); t('leitor no celular: a etiqueta que some não vira anúncio', valores(await ditos(p)).length === 0);
    await p.locator('.cs-puxa').tap(); await p.waitForTimeout(150); await ditos(p); await p.getByRole('button', { name: 'Desfazer' }).tap(); await p.waitForTimeout(900); d = valores(await ditos(p)); v = await p.locator('.cs-puxa b').textContent(); t('leitor no celular: desfazer também', d.length === 1 && d[0].includes(v), [d, v]); await p.close();
    p = await abrir({ viewport: { width: 1440, height: 900 } }); await vigia(p); q = await naParede(p); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.waitForTimeout(100); await ditos(p); for (let i = 1; i <= 24; i++) { await p.mouse.move(q.x + i * 5, q.y); await p.waitForTimeout(12); } const durante = valores(await ditos(p)); await p.mouse.up(); await p.waitForTimeout(900); d = valores(await ditos(p)); v = await p.locator('.cs-obra b').textContent(); t('leitor no computador: arrastar fica em silêncio e soltar anuncia uma vez', durante.length === 0 && d.length === 1 && d[0].includes(v), [durante.length, d, v]);
    await p.keyboard.press('Escape'); await p.keyboard.press('p'); q = await px(p, 1, 9.5); await p.mouse.click(q.x, q.y); await p.waitForTimeout(200); await ditos(p); for (let i = 1; i <= 24; i++) { await p.mouse.move(q.x + i * 6, q.y); await p.waitForTimeout(12); } await p.waitForTimeout(700); d = await ditos(p); t('leitor no computador: passar o mouse com a parede na mão não fala', d.length === 0, d.slice(0, 4)); await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    // só o projeto (e o chat) existem para quem ouve a tela
    const cdp = await p.context().newCDPSession(p), arvore = async () => (await cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && ['button', 'textbox', 'tab', 'switch', 'combobox', 'link'].includes(n.role?.value)).map((n) => n.name?.value ?? ''); let a = await arvore(); const doQuadro = ['Abrir projeto', 'Excluir (Delete)', 'Criar elemento ligado', 'Compartilhar'];
    t('leitor: o quadro de trás não aparece', !a.some((x) => doQuadro.includes(x)) && a.includes('Fechar o projeto'), a.filter((x) => doQuadro.includes(x))); await p.keyboard.press('Control+j'); await p.waitForTimeout(700); t('leitor: o chat ao lado continua ao alcance', (await p.evaluate(() => { const c = document.querySelector('.chat-dock'); return !!c && !c.closest('[inert]') && [...c.querySelectorAll('button, textarea, [contenteditable]')].some((x) => x.offsetParent && !x.disabled); })), await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120))); await p.keyboard.press('Control+j'); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Fechar o projeto' }).click(); await p.waitForTimeout(700); a = await arvore(); t('leitor: ao fechar, o quadro volta', a.some((x) => /Abrir projeto/.test(x)) && !(await p.locator('.canvas-root > [inert]').count()), [a.length, await p.locator('.canvas-root > [inert]').count()]); await p.close();
  },
  /** contraste de 4,5 em letra pequena, no claro e no escuro */
  async cores() {
    const contraste = (loc) => loc.evaluate((e) => { const c = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }), rgba = (s) => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }, fundos = []; for (let x = e; x; x = x.parentElement) fundos.push(rgba(getComputedStyle(x).backgroundColor)); let f = [255, 255, 255]; for (const b of fundos.reverse()) f = f.map((v, i) => v * (1 - b[3]) + b[i] * b[3]); const lum = (q) => { const l = q.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; }, a = lum(rgba(getComputedStyle(e).color)), b = lum(f); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; });
    for (const tema of ['light', 'dark']) {
      const p = await abrir({ viewport: { width: 1440, height: 900 } }); await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, tema); const q = await px(p, 7.55, 4); await p.mouse.click(q.x, q.y); await p.waitForTimeout(150);
      await p.keyboard.press('Shift+ArrowRight'); await p.waitForTimeout(600); const s = await contraste(p.locator('.cs-obra em')); await p.keyboard.press('Control+z'); await p.waitForTimeout(600); const c = await contraste(p.locator('.cs-obra em')), f = await contraste(p.locator('.cs-ferr button.on span').last()); t(`cores no ${tema}: subiu, desceu e ferramenta escolhida`, s >= 4.5 && c >= 4.5 && f >= 4.5, [s, c, f]); await p.close();
    }
  },
};
for (const parte of partes) await PARTE[parte]().catch((e) => erros.push(`${parte}: ${e.stack?.slice(0, 500)}`));
await browser.close();
console.log(`casa acesso ${partes.join(',')}: ${erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'sem erros'} (${ok} ok)`);
process.exit(erros.length ? 1 : 0);
