/**
 * Editor de telas (0.42.1): esticar com o mouse sem travar. Navegador de verdade, página pequena, sem o app.
 *
 * O que a pessoa sente ao mexer: o primeiro clique pega o botão (e não o texto de dentro dele), toda alça que aparece
 * acompanha o mouse, a borda inteira dá para puxar, quem preenche a linha passa a ter tamanho próprio quando é puxado,
 * imagem e ícone esticam sem deformar, e o número ao lado diz o tamanho de verdade.
 *   node --experimental-strip-types --no-warnings tests/telas-esticar-0.42.mjs [pasta para fotos]
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { roteiro } from '../src/data/telas/pagina.ts';
import { comTamanhoProprio } from '../src/data/telas/esticar.ts';

const { chromium } = createRequire(import.meta.url)('playwright'), erros = []; let n = 0; const fotos = process.argv[2];
const ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? 'ok    ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); };
const eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });
const B = 'padding:8px 16px;border:1px solid #bbb;border-radius:8px;background:#fff;font:inherit';
const FIGURA = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='80'%3E%3Crect width='120' height='80' fill='%23ccd'/%3E%3C/svg%3E";
const HTML = `<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box} section{margin:0 0 14px} body{font:16px/1.5 system-ui;padding:24px;margin:0}</style></head><body>
<section><button id="solto" style="${B}">Salvar</button></section>
<section style="display:flex;gap:12px"><button id="linha" style="${B}">Salvar</button><button style="${B}">Cancelar</button></section>
<section style="display:flex;flex-direction:column;gap:8px;width:320px"><button id="coluna" style="${B}">Entrar</button></section>
<section style="width:320px"><button id="cheio" style="${B};width:100%">Entrar</button></section>
<section><button id="centro" style="${B};display:block;margin:0 auto">Centro</button></section>
<section style="display:flex;justify-content:center"><button id="centroflex" style="${B}">Centro flex</button></section>
<section style="display:flex;justify-content:flex-end"><button id="direita" style="${B}">Direita</button></section>
<section style="display:flex;gap:8px;width:480px"><input id="busca" style="flex:1;min-width:0;padding:8px 12px;border:1px solid #bbb;border-radius:8px;font:inherit" placeholder="Buscar"><button id="vizinho" style="${B}">Buscar</button></section>
<section style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px;width:720px"><article id="grade" style="padding:16px;border:1px solid #ddd;border-radius:12px"><h3 style="margin:0">Plano</h3><p style="margin:0">Texto</p></article><article style="padding:16px;border:1px solid #ddd">B</article><article style="padding:16px;border:1px solid #ddd">C</article></section>
<section style="display:flex;align-items:center;gap:12px;height:64px;border:1px solid #ddd;padding:0 12px"><button id="barra" style="${B}">No topo</button></section>
<section><button id="comspan" style="${B}"><span id="span">Com span</span></button> <button id="outro" style="${B}">Outro</button></section>
<section style="display:flex;gap:8px;width:300px"><button id="igual" style="${B};flex:1 1 0%">Um</button><button id="igual2" style="${B};flex:1 1 0%">Dois</button></section>
<section style="width:400px"><h2 id="titulo" style="margin:0">Título grande</h2></section>
<section style="display:flex"><button id="teto" style="${B};max-width:140px">Limite</button></section>
<section style="display:flex;width:300px"><div id="aperta" style="width:200px;padding:8px;background:#eee">A</div><div style="flex:none;width:200px;background:#ddd">B</div></section>
<section style="display:flex;gap:10px;width:400px"><div id="cheia" style="width:100px;background:#eee">A</div><div id="cheia-b" style="width:120px;background:#ddd">B</div><div id="cheia-c" style="width:120px;background:#ccc">C</div></section>
<section style="display:flex;flex-direction:column;gap:10px;height:200px;width:200px"><div id="pilha" style="height:60px;background:#eee">A</div><div id="pilha-b" style="height:90px;background:#ddd">B</div></section>
<section><img id="figura" alt="" width="120" height="80" src="${FIGURA}"></section>
<section><button id="comicone" style="${B};display:inline-flex;gap:8px;align-items:center"><svg id="icone" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg><span id="rotulo">Com ícone</span></button></section>
<section><p id="paragrafo" style="margin:0">Um parágrafo com <a id="link" href="#x">um link</a> no meio.</p></section>
<section><a id="cartaolink" href="#y" style="display:block;width:260px;padding:16px;border:1px solid #ddd;border-radius:12px;color:inherit;text-decoration:none"><h3 id="dentro" style="margin:0 0 8px">Plano Obra</h3><p style="margin:0 0 8px">Para quem vende projeto.</p><p style="margin:0">Tudo do plano de entrada, e mais a Frota.</p></a></section>
<section style="display:flex;flex-direction:column;height:200px;width:200px;border:1px solid #ddd"><div style="height:40px;background:#eee">topo</div><div id="alto" style="flex:1;background:#dde">preenche a altura</div></section>
</body></html>`;
const srv = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(HTML); }); await new Promise((r) => srv.listen(0, r));
const nav = await chromium.launch(), page = await nav.newPage({ viewport: { width: 1100, height: 2000 } }), avisos = []; page.on('pageerror', (e) => ok(false, 'erro na página', String(e)));
page.on('console', (m) => { const t = m.text(); if (t.startsWith('__TELAS__')) avisos.push(JSON.parse(t.slice(9))); else if (m.type() === 'error' && !/favicon|404/.test(t)) ok(false, 'console da página', t); });
await page.goto(`http://localhost:${srv.address().port}/`); const espera = (ms) => page.waitForTimeout(ms), ultimo = (t) => avisos.filter((a) => a.t === t).pop(), T = (f, ...a) => page.evaluate(([x, y]) => window.__telas[x](...y), [f, a]);
await page.evaluate(roteiro(1, 'editar'));
/**
 * O lado do app, do jeito mais simples: o que a página pede vira prévia no escolhido. Como no app, quem preenche o espaço
 * que sobra ganha tamanho próprio junto com a medida (a regra é a mesma função que a sessão usa).
 */
let escolhido = null; const aplicar = async () => { for (;;) { const i = avisos.findIndex((a) => !a.visto && (a.t === 'escolheu' || a.t === 'muda')); if (i < 0) return; const a = avisos[i]; a.visto = true; if (a.t === 'escolheu') escolhido = a.el; else if (escolhido) { a.cheios = comTamanhoProprio(a.valores, escolhido); await T('mostrar', [{ chaves: [escolhido.nasceu.chave], tirar: [], por: a.cheios }]); } } };
const lugar = (s) => page.evaluate((q) => { const l = []; for (let x = document.querySelector(q); x !== document.documentElement; x = x.parentElement) l.unshift([...x.parentElement.children].indexOf(x)); return l; }, s);
const pega = async (s) => { await T('mostrar', []); await T('escolher', await lugar(s)); await espera(40); await aplicar(); return ultimo('escolheu').el; };
const caixa = (s) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, s);
/** As alças à vista: o meio de cada uma e a caixa que responde ao mouse. */
const alcas = () => page.evaluate(() => { const h = document.querySelector('trama-telas').shadowRoot; return Object.fromEntries([...h.querySelectorAll('.pega.v')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.p, { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, l: r.left, t: r.top }]; })); });
const rotulo = () => page.evaluate(() => { const v = document.querySelector('trama-telas').shadowRoot.querySelector('.val.v'); return v ? v.textContent : ''; });
const DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], nw: [-1, -1], ne: [1, -1], se: [1, 1], sw: [-1, 1] };
/** Puxa de um ponto, em passos, deixando a prévia acompanhar. Devolve a caixa antes, a de depois (ainda com o botão apertado) e o número ao lado. */
const puxa = async (s, x, y, dx, dy, tecla) => {
  const antes = await caixa(s); if (tecla) await page.keyboard.down(tecla); await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 4; i++) { await page.mouse.move(x + dx * i / 4, y + dy * i / 4); await espera(30); await aplicar(); } await espera(40); await aplicar();
  const durante = await caixa(s), num = await rotulo(); await page.mouse.up(); if (tecla) await page.keyboard.up(tecla); await espera(40); await aplicar(); return { antes, durante, num, valores: ultimo('muda')?.valores, cheios: ultimo('muda')?.cheios };
};
/** Quanto a borda puxada andou, em pontos, para cada eixo da alça. */
const andou = (q, r) => { const [ux, uy] = DIR[q], o = []; if (ux) o.push(ux > 0 ? r.durante.r - r.antes.r : r.durante.l - r.antes.l); if (uy) o.push(uy > 0 ? r.durante.b - r.antes.b : r.durante.t - r.antes.t); return o.map((v) => Math.round(v)); };

/* ---------- toda alça que aparece acompanha o mouse ---------- */
const CASOS = [
  ['#solto', 'botão solto no texto', 'e s se'], ['#linha', 'botão numa linha', 'e s se'], ['#coluna', 'botão numa coluna', 'e s se'], ['#cheio', 'botão com largura de 100%', 'e s se'],
  ['#centro', 'botão centralizado', 'e s se sw w'], ['#centroflex', 'botão no centro de uma linha', 'e s se sw w'], ['#direita', 'botão à direita', 's sw w'],
  ['#grade', 'cartão numa grade', 'e s se'], ['#barra', 'botão no meio de uma barra', 'e n ne s se'], ['#titulo', 'título', 'e s se'], ['#figura', 'imagem solta no texto', 'e s se'],
  // quem preenche o que sobra só tem para onde ir quando alguém cede: o campo e a caixa alta respondem para dentro
  ['#busca', 'campo que preenche a linha', 'e s se', { e: -1 }], ['#igual', 'botão que divide a linha com outro', 'e s se'], ['#alto', 'caixa que preenche a altura', 'e s se', { s: -1 }],
];
for (const [s, nome, quais, para = {}] of CASOS) {
  await pega(s); const a = await alcas(); eq(Object.keys(a).sort().join(' '), quais, `${nome}: só aparecem as alças que respondem`);
  for (const q of Object.keys(a).sort()) {
    const [ux, uy] = DIR[q], sx = para[ux > 0 ? 'e' : 'w'] ?? 1, sy = para[uy > 0 ? 's' : 'n'] ?? 1, D = 24, r = await puxa(s, a[q].x, a[q].y, ux * D * sx, uy * D * sy), d = andou(q, r); await pega(s);
    // imagem puxada pelo canto guarda a proporção: quem manda é o eixo que mais andou
    const quer = s === '#figura' && q.length === 2 ? [D, Math.round(D * 80 / 120)] : [ux * sx, uy * sy].filter(Boolean).map((u) => u * D);
    ok(d.every((v, i) => Math.abs(v - quer[i]) <= 2), `${nome}, alça ${q}: a borda acompanha o mouse`, { andou: d, queria: quer, valores: r.valores });
  }
}
/* ---------- quem preenche a linha passa a ter tamanho próprio ---------- */
{ await pega('#igual'); const a = await alcas(), v = await caixa('#igual2'), r = await puxa('#igual', a.e.x, a.e.y, 30, 0), v2 = await caixa('#igual2');
  eq(r.cheios, { width: `${Math.round(r.antes.w) + 30}px`, 'flex-grow': '0', 'flex-basis': 'auto' }, 'dois botões iguais: puxar um dá largura própria a ele');
  eq([Math.round(v2.l - v.l), Math.round(v2.r - v.r)], [30, 0], 'e o vizinho cede o espaço, sem sair do lugar'); }
{ await pega('#busca'); const a = await alcas(), r = await puxa('#busca', a.e.x, a.e.y, -60, 0); eq([Math.round(r.durante.r - r.antes.r), r.num], [-60, String(Math.round(r.antes.w) - 60)], 'campo de busca: encolhe junto com o mouse, e o número diz a largura');
  await pega('#busca'); const b = await alcas(), r2 = await puxa('#busca', b.e.x, b.e.y, 60, 0); eq([Math.round(r2.durante.r - r2.antes.r), r2.num], [0, `${Math.round(r2.antes.w)} · no limite`], 'sem espaço para crescer, a borda para e o número avisa'); }
{ await pega('#teto'); const a = await alcas(), r = await puxa('#teto', a.e.x, a.e.y, 120, 0); eq([Math.round(r.durante.w), r.num], [140, '140 · no limite'], 'largura com teto: para no teto, e o número diz o tamanho de verdade'); }
{ await pega('#aperta'); const a = await alcas(); eq(Object.keys(a).sort().join(' '), 'e s se', 'caixa apertada pelo vizinho: a alça aparece, porque para dentro ela responde'); const r = await puxa('#aperta', a.e.x, a.e.y, -30, 0); eq(Math.round(r.durante.r - r.antes.r), -30, 'e encolhe junto com o mouse'); }
// numa linha cheia, passar do espaço apertaria os vizinhos, e ao soltar o tamanho pularia: o puxão para onde o espaço acaba
{ await pega('#cheia'); const a = await alcas(), r = await puxa('#cheia', a.e.x, a.e.y, 100, 0), b = await caixa('#cheia-b'), c = await caixa('#cheia-c');
  eq([Math.round(r.durante.w), Math.round(b.w), Math.round(c.w), r.num, r.valores], [140, 120, 120, '140 · no limite', { width: '140px' }], 'linha cheia: cresce até o espaço acabar, sem apertar os vizinhos, e o número avisa');
  await pega('#cheia'); const a2 = await alcas(), r2 = await puxa('#cheia', a2.e.x, a2.e.y, 25, 0); eq([Math.round(r2.durante.w), r2.num], [125, '125'], 'dentro do espaço, acompanha o mouse e não avisa nada'); }
{ await pega('#pilha'); const a = await alcas(), r = await puxa('#pilha', a.s.x, a.s.y, 0, 90), b = await caixa('#pilha-b'); eq([Math.round(r.durante.h), Math.round(b.h), r.num], [100, 90, '100 · no limite'], 'coluna cheia: a altura para onde o espaço acaba'); }
{ await pega('#solto'); const a = await alcas(), r = await puxa('#solto', a.se.x, a.se.y, 20, 10); eq(r.num, `${Math.round(r.antes.w) + 20} × ${Math.round(r.antes.h) + 10}`, 'pelo canto, o número mostra largura × altura'); }
{ await pega('#figura'); const a = await alcas(), r = await puxa('#figura', a.se.x, a.se.y, 30, 30, 'Shift'); eq([Math.round(r.durante.w), Math.round(r.durante.h)], [150, 110], 'imagem com Shift: as duas medidas ficam livres'); }

/* ---------- a borda inteira dá para puxar, e a alça é fácil de acertar ---------- */
{ await pega('#grade'); const c = await caixa('#grade'), a = await alcas();
  ok(a.e.h >= c.h - 40 && a.s.w >= c.w - 40, 'a alça de um lado ocupa o lado quase todo', { e: a.e, s: a.s, caixa: c });
  ok(a.se.w >= 14 && a.se.h >= 14 && a.e.w >= 10 && a.s.h >= 10, 'e tem tamanho para acertar com o mouse', a);
  const r = await puxa('#grade', c.r + 3, c.t + c.h * 0.2, 20, 0); eq([Math.round(r.durante.r - r.antes.r), ultimo('pega').parte], [20, 'e'], 'puxar a borda longe do meio dela também estica');
  await pega('#grade'); const r2 = await puxa('#grade', c.l + c.w * 0.8, c.b + 3, 0, 16); eq(Math.round(r2.durante.b - r2.antes.b), 16, 'e a de baixo, igual');
  await pega('#grade'); const i = avisos.length; await page.mouse.move(c.l - 3, c.y); await page.mouse.down(); await page.mouse.move(c.l - 23, c.y, { steps: 3 }); await page.mouse.up(); await espera(60); await aplicar();
  eq(avisos.slice(i).filter((x) => x.t === 'muda' || x.t === 'pega').length, 0, 'o lado preso não finge que estica'); }
{ await pega('#icone'); const a = await alcas(), c = await caixa('#icone'); ok(Object.keys(a).length > 0 && Object.values(a).every((h) => h.x < c.l || h.x > c.r || h.y < c.t || h.y > c.b), 'num ícone pequeno, as alças ficam por fora dele', { a, c });
  const q = a.se ?? a.ne, r = await puxa('#icone', q.x, q.y, 8, a.se ? 8 : -8); eq([Math.round(r.durante.w), Math.round(r.durante.h)], [24, 24], 'e o canto aumenta o ícone sem deformar'); }

/* ---------- o clique pega a peça certa ---------- */
const clica = async (s, fx = 0.5, fy = 0.5) => { const c = await caixa(s); await page.mouse.click(c.l + c.w * fx, c.t + c.h * fy); await espera(60); await aplicar(); return ultimo('escolheu')?.el; };
const quem = (el) => (el ? `${el.tag}${el.lugar.length ? '' : ''}` : 'nada');
{ await pega('#titulo'); let el = await clica('#span'); eq([el.tag, Math.round(el.caixa.w)], ['button', Math.round((await caixa('#comspan')).w)], 'clicar no texto de um botão escolhe o botão'); ok(Object.keys(await alcas()).length >= 3, 'e ele já vem com as alças');
  el = await clica('#span'); eq(el.tag, 'span', 'clicar de novo entra: escolhe o texto de dentro'); el = await clica('#outro'); eq(quem(el), 'button', 'outro botão: volta a escolher a peça inteira');
  el = await clica('#rotulo'); eq(el.tag, 'button', 'botão com ícone: o clique no texto pega o botão'); el = await clica('#icone'); eq(el.tag, 'svg', 'com o botão escolhido, o clique no ícone pega o ícone'); el = await clica('#rotulo'); eq(el.tag, 'span', 'e, já dentro dele, o texto');
  el = await clica('#link'); eq(el.tag, 'a', 'link no meio do texto: o próprio link'); el = await clica('#dentro'); eq(el.tag, 'h3', 'num cartão que é um link inteiro, o clique pega o que está embaixo do mouse');
  await pega('#titulo'); const c = await caixa('#span'), b = await caixa('#comspan'); await page.mouse.move(c.x, c.y); await espera(60);
  const p = await page.evaluate(() => { const e = document.querySelector('trama-telas').shadowRoot.querySelector('.passa.v'); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }); eq(p, [Math.round(b.w), Math.round(b.h)], 'antes do clique, o contorno já mostra o botão inteiro');
  await page.mouse.dblclick(c.x, c.y); await espera(80); eq([ultimo('texto?')?.de, ultimo('escolheu').el.tag], ['Com span', 'span'], 'dois cliques no texto do botão continuam abrindo a escrita'); await page.keyboard.press('Escape'); await espera(40); }

/* ---------- o que a IA lê ---------- */
{ await pega('#direita'); eq(await T('alcas'), { lados: ['s', 'sw', 'w'], proprio: [] }, 'a IA e o app perguntam quais lados respondem'); await pega('#igual'); eq((await T('alcas')).proprio, ['width'], 'e em que medida o elemento ganha tamanho próprio ao ser puxado'); }
if (fotos) { await pega('#barra'); await page.screenshot({ path: `${fotos}/esticar-alcas.png`, clip: { x: 0, y: 380, width: 800, height: 330 } }); }

await nav.close(); srv.close(); console.log(erros.length ? `\nFALHOU em ${erros.length} de ${n}: ${erros.join('; ')}` : `\ntelas-esticar: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
