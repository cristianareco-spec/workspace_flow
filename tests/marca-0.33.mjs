// Identidade visual do trama (0.33): cores por tema, fontes embutidas, logo, abertura e movimento.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/marca-0.33.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
let ok = 0; const falhas = [];
const t = (nome, cond, extra = '') => { if (cond) ok++; else falhas.push(`${nome} ${extra}`); };
const b = await chromium.launch();

const abrir = async (opts = {}) => {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: out ? 2 : 1, ...opts });
  const p = await c.newPage();
  const erros = []; const rede = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('request', (r) => { if (!r.url().startsWith('http://localhost:4173') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) rede.push(r.url()); });
  await p.goto('http://localhost:4173/');
  return { c, p, erros, rede };
};
const v = (p, nome) => p.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), nome);
const foto = async (p, nome) => { if (out) await p.screenshot({ path: `${out}/${nome}.png` }); };

// 1. Abertura: logo grande no meio da tela, intro tocando, some sozinha e não bloqueia cliques
{
  const { c, p, erros, rede } = await abrir();
  await p.waitForSelector('.abertura');
  const ab = await p.evaluate(() => {
    const a = document.querySelector('.abertura'); const l = a.querySelector('.trama-logo'); const r = l.getBoundingClientRect();
    return { topo: r.top, cy: r.top + r.height / 2, h: r.height, meio: r.left + r.width / 2, alt: innerHeight, larg: innerWidth, intro: l.classList.contains('trama-intro'), letras: l.querySelectorAll('.trama-letter').length,
      ponto: l.querySelector('.trama-dot')?.getAttribute('fill'), anim: getComputedStyle(l.querySelector('.trama-dot')).animationName, pe: getComputedStyle(a).pointerEvents };
  });
  t('abertura: logo no meio da tela e grande', Math.abs(ab.cy - ab.alt / 2) < 3 && ab.h >= 70, JSON.stringify(ab));
  t('abertura: logo centrado', Math.abs(ab.meio - ab.larg / 2) < 3);
  t('abertura: animação intro', ab.intro && ab.anim === 'trama-drop', ab.anim);
  t('abertura: 5 letras e ponto coral', ab.letras === 5 && ab.ponto === '#FF5A36');
  t('abertura: não bloqueia cliques', ab.pe === 'none');
  await p.waitForTimeout(600); await foto(p, '01-abertura-claro');
  await p.waitForSelector('.abertura', { state: 'detached', timeout: 4000 });
  t('abertura: some sozinha', (await p.locator('.abertura').count()) === 0);
  t('título da janela em minúsculo', (await p.title()) === 'trama', await p.title());
  t('ícone da aba é o símbolo', (await p.evaluate(() => decodeURIComponent(document.querySelector('link[rel=icon]').href))).includes('#FF5A36'));

  // 2. Tema claro
  t('claro: acento coral 600', (await v(p, '--accent')).toUpperCase() === '#D93A17');
  t('claro: texto do acento branco', /^#fff(fff)?$/i.test(await v(p, '--accent-fg')));
  t('claro: fundo tinta 50', (await v(p, '--canvas')).toUpperCase() === '#FAFAFA');
  const btn = await p.evaluate(() => { const e = document.querySelector('.btn.p'); const s = getComputedStyle(e); return { bg: s.backgroundColor, fg: s.color, r: s.borderRadius }; });
  t('claro: botão principal coral com texto branco', btn.bg === 'rgb(217, 58, 23)' && btn.fg === 'rgb(255, 255, 255)', JSON.stringify(btn));
  t('botão com raio 10', btn.r === '10px', btn.r);
  // 3. Fontes embutidas
  await p.evaluate(() => document.fonts.ready);
  const f = await p.evaluate(() => ({ corpo: getComputedStyle(document.body).fontFamily, h1: getComputedStyle(document.querySelector('h1')).fontFamily, inter: document.fonts.check('500 14px "Inter Variable"'), nunito: document.fonts.check('800 24px "Nunito"') }));
  t('corpo em Inter', /Inter/.test(f.corpo) && f.inter, f.corpo);
  t('título em Nunito', /Nunito/.test(f.h1) && f.nunito, f.h1);
  t('nenhum pedido para fora (offline)', rede.length === 0, rede.join(' '));
  // 4. Barra lateral
  const sb = await p.evaluate(() => { const l = document.querySelector('.sb .trama-logo'); return { tem: !!l, letras: l?.querySelectorAll('.trama-letter').length, bg: getComputedStyle(document.querySelector('.sb')).backgroundColor }; });
  t('barra: wordmark', sb.tem && sb.letras === 5);
  t('barra clara no tema claro', sb.bg === 'rgb(250, 250, 250)', sb.bg);
  await p.hover('.sb-marca');
  t('barra: o ponto pula ao passar o mouse', (await p.evaluate(() => getComputedStyle(document.querySelector('.sb .trama-dot')).animationName)) === 'trama-hop-once');
  await p.mouse.move(700, 500);
  await foto(p, '02-espacos-claro');
  await p.getByRole('button', { name: /Recolher a barra/ }).click(); await p.waitForTimeout(500);
  t('barra recolhida: símbolo "t."', await p.evaluate(() => !!document.querySelector('.sb .trama-symbol')));
  await p.getByRole('button', { name: /Abrir a barra/ }).click(); await p.waitForTimeout(400);

  await p.locator('a[href^="/espacos/"], .space-card, [class*="card"]').first().click().catch(() => {});
  await p.waitForTimeout(1500); await foto(p, '05-quadro-claro');
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(2200);
  // 5. Tema escuro (pelo botão do app, para valer o caminho real)
  await p.locator('.tpo-tema').click(); await p.waitForTimeout(1100); // a troca varre a tela (0,6 s)
  t('escuro ligado', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  t('escuro: acento coral 500', (await v(p, '--accent')).toUpperCase() === '#FF5A36');
  t('escuro: texto do acento tinta', (await v(p, '--accent-fg')).toUpperCase() === '#0A0A0A');
  t('escuro: fundo preto, sem azul', (await v(p, '--canvas')).toUpperCase() === '#0A0A0A');
  const btn2 = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('.btn.p')); return { bg: s.backgroundColor, fg: s.color }; });
  t('escuro: botão principal coral com texto tinta', btn2.bg === 'rgb(255, 90, 54)' && btn2.fg === 'rgb(10, 10, 10)', JSON.stringify(btn2));
  t('barra preta no tema escuro', (await p.evaluate(() => getComputedStyle(document.querySelector('.sb')).backgroundColor)) === 'rgb(0, 0, 0)');
  // nenhuma cor da identidade antiga (azul de acento e cinzas azulados) em uso
  const azul = await p.evaluate(() => { const velhas = ['58, 92, 204', '58, 91, 217', '169, 177, 199', '11, 14, 20', '22, 27, 38', '245, 246, 248']; const ruins = []; for (const e of document.querySelectorAll('body *')) { const s = getComputedStyle(e); for (const k of ['color', 'backgroundColor', 'borderTopColor']) if (velhas.some((c) => s[k].includes(c))) ruins.push(`${e.getAttribute('class')}|${k}|${s[k]}`); } return [...new Set(ruins)].slice(0, 6); });
  t('escuro: tela inicial sem cores da marca antiga', azul.length === 0, azul.join(' ; '));
  await foto(p, '03-espacos-escuro');
  for (const [rota, nome] of [['ajustes', 'ajustes'], ['ajuda', 'ajuda'], ['pessoas', 'pessoas']]) {
    await p.goto('http://localhost:4173/' + rota); await p.waitForTimeout(2300); await foto(p, `04-${nome}-escuro`);
  }
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(2200);
  await p.locator('a[href^="/espacos/"], .space-card, [class*="card"]').first().click().catch(() => {});
  await p.waitForTimeout(1500); await foto(p, '05-quadro-escuro');
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(2200);
  await p.locator('.tpo-tema').click(); await p.waitForTimeout(1100); // a troca varre a tela (0,6 s)
  t('sem erros de página', erros.length === 0, erros.join(' | '));
  // 6. Miniatura real do espaço e cabeçalho limpo
  const casa = await p.evaluate(() => ({ minis: document.querySelectorAll('.card.sp .mini svg').length, els: document.querySelectorAll('.card.sp .mini-el').length, cards: document.querySelectorAll('.card.sp').length, txt: document.body.innerText }));
  t('cada card mostra a miniatura do próprio quadro', casa.minis > 0 && casa.els > 10, JSON.stringify({ m: casa.minis, e: casa.els, c: casa.cards }));
  t('sem "Minha equipe" nem "Limpar exemplos" na tela inicial', !/MINHA EQUIPE/i.test(casa.txt) && !/Limpar exemplos/.test(casa.txt));
  await p.locator('button.sel').first().click(); await p.waitForTimeout(400);
  t('seletor de fases abre no desenho do app (sem lista nativa)', (await p.locator('.sel-menu .sel-opt').count()) >= 5 && (await p.locator('select').count()) === 0);
  await foto(p, '07-fases-claro'); await p.keyboard.press('Escape');
  const corte = await p.evaluate(() => [...document.querySelectorAll('.card.sp')].filter((c) => c.scrollHeight > c.clientHeight + 1).length);
  t('nenhum card de espaço cortado', corte === 0, String(corte));
  // 7. Cores por espaço: setas verdes e etapa de outra cor, só naquele espaço
  await p.locator('.card.sp').first().click(); await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'Fundo e cores' }).click(); await p.waitForTimeout(300);
  const por = async (nome, cor) => p.getByLabel(`Cor de ${nome}`).evaluate((e, c) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(e, c); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, cor);
  await por('Setas', '#16a34a'); await por('Etapa', '#7c3aed'); await p.waitForTimeout(400);
  t('espaço: setas na cor escolhida', (await v(p, '--line')) === '#16a34a', await v(p, '--line'));
  t('espaço: etapa na cor escolhida', (await v(p, '--k-step')) === '#7c3aed');
  const fio = await p.evaluate(() => getComputedStyle(document.querySelector('.react-flow__edge .edge-path')).stroke);
  t('espaço: a seta desenhada ficou verde', fio === 'rgb(22, 163, 74)', fio);
  await foto(p, '08-cores-do-espaco');
  await p.getByLabel('Voltar Etapa ao padrão').click(); await por('Destaque', '#0e7490'); await p.waitForTimeout(500);
  t('espaço: etapa sem cor própria segue o destaque', (await v(p, '--k-step')) === '#0e7490' && (await v(p, '--accent')) === '#0e7490', await v(p, '--k-step'));
  t('espaço: texto sobre o destaque troca para dar contraste', /^#fff(fff)?$/i.test(await v(p, '--accent-fg')));
  await por('Etapa', '#7c3aed'); await p.getByLabel('Voltar Destaque ao padrão').click(); await p.waitForTimeout(400);
  t('espaço: tirar o destaque devolve o coral', (await v(p, '--accent')).toUpperCase() === '#D93A17', await v(p, '--accent'));
  await p.keyboard.press('Escape');
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(2300);
  t('fora do espaço volta a paleta do trama', (await v(p, '--k-step')) !== '#7c3aed' && (await v(p, '--line')) !== '#16a34a');
  t('a miniatura do espaço leva as cores dele', await p.evaluate(() => [...document.querySelectorAll('.card.sp .mini')].some((m) => m.style.getPropertyValue('--k-step') === '#7c3aed')));
  await p.reload(); await p.waitForTimeout(2300);
  t('cores do espaço ficam salvas', await p.evaluate(() => [...document.querySelectorAll('.card.sp .mini')].some((m) => m.style.getPropertyValue('--line') === '#16a34a')));
  await foto(p, '09-espacos-claro-final');
  // 8. Tela de entrada: sem repetir a abertura, pessoas sem rótulo de papel
  await p.getByRole('button', { name: 'Sair', exact: true }).click(); await p.waitForTimeout(1200);
  const lg = await p.evaluate(() => { const l = document.querySelector('.login-marca .trama-logo'); return { h: l?.getBoundingClientRect().height, pessoas: document.querySelectorAll('.login-pb').length, txt: document.querySelector('.login').innerText, ab: document.querySelectorAll('.abertura').length }; });
  t('entrada: logo grande e pessoas', lg.h >= 70 && lg.pessoas >= 1 && lg.ab === 0, JSON.stringify(lg));
  t('entrada: sem rótulos de papel nem texto de enchimento', !/Editor|sem servidor|neste computador/.test(lg.txt), lg.txt);
  await foto(p, '06-entrar-claro');
  await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await p.waitForTimeout(500); await foto(p, '06-entrar-escuro');
  await c.close();
}
// Entrada como palco: na carga, o logo aparece sozinho no meio e depois abre o resto
{
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: out ? 2 : 1, colorScheme: 'dark' });
  const p = await c.newPage();
  await p.addInitScript(() => { try { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => /trama/i.test(x) && localStorage[x].includes('"signedOut"')); if (k) { const d = JSON.parse(localStorage[k]); d.state.signedOut = true; localStorage[k] = JSON.stringify(d); } } catch {} });
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(2600);
  await p.getByRole('button', { name: 'Sair', exact: true }).click(); await p.waitForTimeout(600);
  await p.reload(); await p.waitForSelector('.login-marca');
  const a = await p.evaluate(() => { const r = document.querySelector('.login-marca .trama-logo').getBoundingClientRect(); return { cy: r.top + r.height / 2, alt: innerHeight, pronto: document.querySelector('.login').classList.contains('pronto') }; });
  t('entrada na carga: logo sozinho no meio', !a.pronto && Math.abs(a.cy - a.alt / 2) < 40, JSON.stringify(a));
  t('entrada na carga: nada escondido recebe foco', await p.evaluate(() => getComputedStyle(document.querySelector('.login-abre')).visibility === 'hidden'));
  await p.waitForTimeout(700); if (out) await p.screenshot({ path: `${out}/10-entrada-intro.png` });
  await p.waitForTimeout(1600);
  t('entrada na carga: depois abre as pessoas', await p.evaluate(() => document.querySelector('.login').classList.contains('pronto')));
  await c.close();
}
// 7. Reduzir movimento: sem pulo, a abertura só aparece e some
{
  const { c, p } = await abrir({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await p.waitForSelector('.abertura');
  const a = await p.evaluate(() => ({ ponto: getComputedStyle(document.querySelector('.abertura .trama-dot')).animationName, letra: getComputedStyle(document.querySelector('.abertura .trama-letter')).animationName }));
  t('movimento reduzido: sem animação de intro', a.ponto === 'none' && a.letra === 'none', JSON.stringify(a));
  await p.waitForSelector('.abertura', { state: 'detached', timeout: 4000 });
  t('movimento reduzido: abertura some', true);
  await c.close();
}
await b.close();
console.log(`marca-0.33: ${ok} ok, ${falhas.length} falha(s)`); for (const f of falhas) console.log('  FALHOU:', f);
process.exit(falhas.length ? 1 : 0);
