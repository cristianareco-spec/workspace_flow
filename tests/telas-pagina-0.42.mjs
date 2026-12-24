/**
 * Editor de telas (0.42): o que roda dentro da página do projeto. Navegador de verdade, página pequena, sem o app.
 * Confere quem manda em cada estilo, a prévia que sai sem deixar rastro, o mouse, as setas e a escrita no lugar.
 *   node --experimental-strip-types --no-warnings tests/telas-pagina-0.42.mjs [pasta para fotos]
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { roteiro } from '../src/data/telas/pagina.ts';

const { chromium } = createRequire(import.meta.url)('playwright'), erros = []; let n = 0; const fotos = process.argv[2];
const ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? 'ok    ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); };
const eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });
const HTML = `<!doctype html><html><head><meta charset="utf-8"><style data-vite-dev-id="/p/src/index.css">
@layer theme, base, utilities;
@layer theme { :root { --color-orange-600: oklch(64.6% .222 41.116); --radius: 10px; --sombra: 0 4px 6px -1px rgb(0 0 0 / .1); } }
@layer base { * { box-sizing: border-box; margin: 0; padding: 0; } body { font: 16px/1.5 sans-serif; padding: 20px; } button { font: inherit; border: 0; } }
@layer utilities {
  .px-6 { padding-inline: calc(.25rem * 6); } .p-4 { padding: 16px; } .pl-2 { padding-left: 8px; } .bg-laranja { background-color: var(--color-orange-600); }
  .w-64 { width: 256px; } .flex { display: flex; } .gap-4 { gap: 16px; } .mx-auto { margin-inline: auto; } .shadow { box-shadow: 0 0 #0000, var(--sombra); } .grad { background-image: linear-gradient(to right in oklab, red 0%, oklch(64.6% .222 41.116) 100%); }
  .md\\:p-6 { @media (width >= 48rem) { padding: 24px; } }
  .lg\\:p-10 { @media (width >= 500rem) { padding: 40px; } }
  .hover\\:p-1 { &:hover { padding: 4px; } }
  .\\!pt-1 { padding-top: 4px !important; }
}
.cartao { border-radius: 12px; background: #fff; border: 1px solid #ddd; padding: 12px; transition: all .4s; }
.lista { .cartao { opacity: .9; } }
@media (min-width: 100px) { .cartao > h2 { color: rgb(10, 20, 30); } }
</style></head><body>
<main class="mx-auto" style="max-width: 900px">
<h1 id="t">Loja &amp; obra</h1>
<button id="b" class="px-6 bg-laranja shadow">Fechar pedido</button>
<div id="v" class="p-4 pl-2 md:p-6 lg:p-10 hover:p-1">medidas</div>
<div id="i" class="p-4 !pt-1" style="padding-left: 3px">no elemento</div>
<section id="f" class="flex gap-4 lista"><article class="cartao w-64"><h2>Um</h2></article><article class="cartao w-64"><h2>Dois</h2></article></section>
<div id="g" class="grad" style="height:30px;width:200px;margin:10px auto"></div>
<div id="r" style="height:60px;overflow:auto"><div style="height:300px">rola</div></div>
<a id="l" href="/outra">um link</a>
</main></body></html>`;
const srv = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(q.url === '/outra' ? 'outra' : HTML); }); await new Promise((r) => srv.listen(0, r));
const nav = await chromium.launch(), page = await nav.newPage({ viewport: { width: 1100, height: 760 } }), avisos = []; page.on('pageerror', (e) => ok(false, 'erro na página', String(e)));
page.on('console', (m) => { const t = m.text(); if (t.startsWith('__TELAS__')) avisos.push(JSON.parse(t.slice(9))); else if (m.type() === 'error' && !/favicon|404/.test(t)) ok(false, 'console da página', t); });
await page.goto(`http://localhost:${srv.address().port}/`); const antes = await page.evaluate(() => document.documentElement.outerHTML);
const inteiro = () => page.evaluate(() => [document.documentElement.outerHTML, [...document.styleSheets[0].cssRules].map((r) => r.cssText).join('\n')]);
const css0 = (await inteiro())[1];
await page.evaluate(roteiro(1, 'editar')); const espera = (ms) => page.waitForTimeout(ms), ultimo = (t) => avisos.filter((a) => a.t === t).pop(), T = (f, ...a) => page.evaluate(([x, y]) => window.__telas[x](...y), [f, a]);
const lugar = (s) => page.evaluate((q) => { const l = []; for (let x = document.querySelector(q); x !== document.documentElement; x = x.parentElement) l.unshift([...x.parentElement.children].indexOf(x)); return l; }, s), pega = async (s) => { await T('escolher', await lugar(s)); return ultimo('escolheu').el; };
const caixa = (s) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, s);
ok(avisos[0]?.t === 'pronta', 'avisa que está pronta');

/* quem manda */
let e = await pega('#b'); eq([e.tag, e.manda['padding-left']?.classe, e.manda['padding-left']?.caminho, e.manda['padding-left']?.folha, e.manda['padding-top'], e.manda['background-color']?.classe], ['button', 'px-6', ['.px-6'], '/p/src/index.css', { folha: '/p/src/index.css', caminho: ['*'], seletor: '*' }, 'bg-laranja'], 'quem manda: classe com propriedade lógica, e a regra geral');
eq([e.css['background-color'], e.css['box-shadow'], e.css['padding-left']], ['#f54a00', '#00000000 0px 0px 0px 0px, #0000001a 0px 4px 6px -1px', '24px'], 'cores em #rrggbb, também dentro da sombra'); eq(e.ativas.sort(), ['bg-laranja', 'px-6', 'shadow'], 'classes que estão valendo');
e = await pega('#v'); eq([e.manda['padding-left'].classe, e.manda['padding-left'].caminho, e.ativas.sort()], ['md:p-6', ['.md\\:p-6', '@media (width >= 48rem)'], ['md:p-6', 'p-4', 'pl-2']], 'quem manda nesta largura; lg e hover ficam de fora');
e = await pega('#i'); eq([e.manda['padding-left'], e.manda['padding-top'].classe, e.manda['padding-right'].classe], [{ linha: true }, '!pt-1', 'p-4'], 'estilo no elemento e !important');
e = await pega('#f h2'); eq([e.manda.color.caminho, e.css.color, e.manda['font-size']], [['@media (min-width: 100px)', '.cartao > h2'], '#0a141e', null], 'regra dentro do @media, e ninguém');
e = await pega('.cartao'); eq([e.manda.opacity.seletor, e.manda['padding-left'].classe, e.manda['border-color'].caminho, e.pai, e.trilha.map((x) => x.tag)], [':is(.lista) .cartao', 'cartao', ['.cartao'], 'flex row', ['body', 'main', 'section', 'article']], 'regra dentro de outra, borda numa linha só, e a trilha');
e = await pega('#g'); eq(e.css['background-image'], 'linear-gradient(to right, #ff0000 0%, #f54a00 100%)', 'degradê com as cores à vista');
eq((await inteiro())[1], css0, 'olhar não muda as regras da página');

/* a prévia entra e sai */
const chave = async (s) => (await pega(s)).nasceu.chave, b = await chave('#b'), cart = { folha: '/p/src/index.css', caminho: ['.cartao'] };
let r = await T('mostrar', [{ chaves: [b], tem: ['px-6'], tirar: ['px-6'], por: { 'padding-left': '40px', 'padding-right': '40px' }, texto: { de: 'Fechar pedido', para: 'Pagar <já>' } }, { chaves: [], regra: cart, tirar: [], por: { 'padding-left': '30px', 'background-color': '#ff0000' } }]);
const ve = () => page.evaluate(() => { const c = (q, p) => getComputedStyle(document.querySelector(q))[p]; return [c('#b', 'paddingLeft'), document.querySelector('#b').className, document.querySelector('#b').textContent, c('.cartao', 'paddingLeft'), c('.cartao:last-child', 'backgroundColor'), c('.cartao', 'paddingTop')]; });
eq(await ve(), ['40px', 'bg-laranja shadow', 'Pagar <já>', '30px', 'rgb(255, 0, 0)', '12px'], 'a prévia muda o elemento e todos os da regra, na hora, mesmo com transição'); eq(r.css['padding-left'], '40px', 'e devolve como ficou');
eq(await T('medir', [{ lugar: await lugar('#b'), tag: 'button', props: ['padding-left'] }, { lugar: await lugar('.cartao'), tag: 'article', props: ['padding-left', 'color'] }, { lugar: await lugar('#b'), tag: 'a', props: [] }]), [{ css: { 'padding-left': '24px' }, texto: 'Fechar pedido' }, { css: { 'padding-left': '12px', color: '#000000' }, texto: '' }, null], 'mede o que está no código, sem a prévia'); eq((await ve())[0], '40px', 'e a prévia continua na tela');
eq((await T('esperado')).map((x) => [x.tag, x.css, x.texto ?? '-']), [['button', { 'padding-left': '40px', 'padding-right': '40px' }, 'Pagar <já>'], ['article', { 'padding-left': '30px', 'background-color': '#ff0000' }, '-'], ['article', { 'padding-left': '30px', 'background-color': '#ff0000' }, '-']], 'sabe o que o código vai ter de mostrar: só o que mudou'); eq([await T('quantos', { chaves: [], regra: cart, tirar: [], por: {} }), await T('quantos', { chaves: [b], tirar: [], por: {} })], [2, 1], 'conta em quantos a mudança pega');
await page.evaluate(() => document.querySelector('#b').classList.add('nova')); await T('mostrar', []); eq((await ve()).slice(0, 5), ['24px', 'bg-laranja shadow nova px-6', 'Fechar pedido', '12px', 'rgb(255, 255, 255)'], 'o que a página mudou no meio do caminho fica'); await page.evaluate(() => { document.querySelector('#b').className = 'px-6 bg-laranja shadow'; });

/* o projeto escreve por cima da prévia (recarregou um pedaço): o que ele pôs é o código novo, e fica */
await page.evaluate(() => { const e = document.querySelector('#b'); e.__reactFiber$x = { memoizedProps: {} }; }); { const bb = await chave('#b'); await T('mostrar', [{ chaves: [bb], tem: ['px-6'], tirar: ['px-6'], por: { 'padding-left': '40px', color: '#123456' }, texto: { de: 'Fechar pedido', para: 'Pagar' } }]);
  await page.evaluate(() => { const e = document.querySelector('#b'); e.className = 'px-10 bg-laranja shadow'; e.style.color = 'rgb(18, 52, 86)'; e.firstChild.data = 'Pagar'; }); await espera(20); await T('mostrar', []); eq(await page.evaluate(() => { const e = document.querySelector('#b'); return [e.className, e.getAttribute('style'), e.textContent]; }), ['px-10 bg-laranja shadow', 'color: rgb(18, 52, 86);', 'Pagar'], 'o código novo não é desfeito junto com a prévia');
  await page.evaluate(() => { const e = document.querySelector('#b'); delete e.__reactFiber$x; e.className = 'px-6 bg-laranja shadow'; e.removeAttribute('style'); e.firstChild.data = 'Fechar pedido'; }); await espera(200); }
/* a página não conta de onde veio (servidor, Vue): o editor diz quem é igual a quem */
{ const l = await T('parecidos', 'article'); eq(l.map((x) => [x.classes, x.trilha.length]), [[['cartao', 'w-64'], 4], [['cartao', 'w-64'], 4]], 'lista os parecidos'); await T('marcar', 'F|a.tsx:1:0', l.map((x) => x.lugar)); const f = await pega('.cartao'); eq([f.nasceu.chave.slice(0, 2), f.iguais], ['H|', 2], 'marcados juntos, contam como iguais'); eq(await T('quantos', { chaves: ['F|a.tsx:1:0'], tirar: [], por: {} }), 2, 'e a mudança pega os dois'); ok((await T('chaves')).some((x) => x.chave === 'F|a.tsx:1:0'), 'a chave nova aparece na lista de lugares'); }

/* mouse */
const puxa = async (x, y, dx, dy, tecla) => { await page.mouse.move(x, y); await page.mouse.down(); if (tecla) await page.keyboard.down(tecla); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await espera(40); await page.mouse.up(); if (tecla) await page.keyboard.up(tecla); await espera(40); return ultimo('muda'); };
let c = await caixa('#b'); await page.mouse.click(c.x + c.w / 2, c.y + c.h / 2); await espera(60); eq([ultimo('escolheu').el.tag, page.url().endsWith('/')], ['button', true], 'clicar escolhe o elemento, sem apertar o botão da página');
r = await puxa(c.x + c.w, c.y + c.h / 2, 50, 0); eq([r.valores, r.fim], [{ width: `${Math.round(c.w) + 50}px` }, true], 'a alça da direita estica a largura'); r = await puxa(c.x + c.w / 2, c.y + c.h, 0, 14); eq(r.valores, { height: `${Math.round(c.h) + 14}px` }, 'a de baixo, a altura'); await pega('.cartao'); await espera(40); { const d = await caixa('.cartao'); r = await puxa(d.x + d.w, d.y + d.h, 20, 14); eq(r.valores, { width: `${Math.round(d.w) + 20}px`, height: `${Math.round(d.h) + 14}px` }, 'a do canto, as duas medidas'); }
// a alça só existe onde a borda anda (0.42.1): a de um lado preso pelo espaço em volta enganaria a mão
{ const n = (v) => Number.parseFloat(v), so = (v) => Object.keys(v).sort().join(), vistas = () => page.evaluate(() => [...document.querySelector('trama-telas').shadowRoot.querySelectorAll('.pega.v')].map((e) => e.dataset.p).sort().join(' '));
  eq(await vistas(), 'e s se', 'o cartão preso à esquerda e em cima só tem alça à direita, embaixo e no canto entre elas');
  { const d = await caixa('.cartao'), i = avisos.length; await puxa(d.x - 4, d.y + d.h / 2, -30, 0); eq(avisos.slice(i).filter((a) => a.t === 'muda' || a.t === 'pega').length, 0, 'e puxar pelo lado preso não muda nada'); await pega('.cartao'); await espera(40); }
  // a caixa centralizada anda pelos dois lados: cada alça puxa para o lado dela, e para fora sempre aumenta
  await pega('#g'); await espera(40); eq(await vistas(), 'e s se sw w', 'a caixa centralizada tem alça dos dois lados');
  let d = await caixa('#g'); r = await puxa(d.x, d.y + d.h / 2, -30, 0); eq([so(r.valores), n(r.valores.width)], ['width', Math.round(d.w) + 60], 'a alça da esquerda estica para o lado dela, e a borda acompanha o mouse');
  r = await puxa(d.x, d.y + d.h / 2, 14, 0); eq([so(r.valores), n(r.valores.width)], ['width', Math.round(d.w) - 28], 'e puxar para dentro diminui');
  r = await puxa(d.x, d.y + d.h, -10, 8); eq([so(r.valores), n(r.valores.width), n(r.valores.height)], ['height,width', Math.round(d.w) + 20, Math.round(d.h) + 8], 'o canto de baixo à esquerda aumenta as duas medidas'); }
await pega('#b'); await espera(40);
r = await puxa(c.x + 12, c.y + c.h / 2, 9, 0); eq(r.valores, { 'padding-left': '33px' }, 'a faixa da esquerda muda o espaço por dentro'); r = await puxa(c.x + c.w - 12, c.y + c.h / 2, -6, 0, 'Alt'); eq(r.valores, { 'padding-right': '30px', 'padding-left': '30px' }, 'com Alt, os dois lados');
await pega('#g'); c = await caixa('#g'); r = await puxa(c.x + c.w, c.y + 15, 30, 0); eq(r.valores, { width: '260px' }, 'no centro da tela, a borda acompanha o mouse');
await pega('#f'); await espera(40); c = await caixa('.cartao'); r = await puxa(c.x + c.w + 8, c.y + c.h / 2, 10, 0); eq(r.valores, { 'column-gap': '26px' }, 'puxa o vão entre os cartões'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowRight'); await espera(520); eq([ultimo('muda').valores, ultimo('muda').fim], [{ 'column-gap': '25px' }, true], 'as setas mexem no último lugar tocado: 1, e 8 com Shift');
eq(new Set(avisos.filter((a) => a.t === 'muda').slice(-3).map((a) => a.gesto)).size, 1, 'setas seguidas são um gesto só'); if (fotos) await page.screenshot({ path: `${fotos}/pagina-vaos.png` });
c = await caixa('#r'); await page.mouse.move(c.x + 50, c.y + 30); await page.mouse.wheel(0, 40); await espera(120); eq(await page.evaluate(() => document.querySelector('#r').scrollTop), 40, 'a roda do mouse passa para o que rola embaixo');
c = await caixa('#l'); await page.mouse.click(c.x + 5, c.y + 8); await espera(60); ok(page.url().endsWith('/') && ultimo('escolheu').el.tag === 'a', 'clicar num link não sai da página');

/* escrever no lugar */
c = await caixa('#t'); await page.mouse.dblclick(c.x + 20, c.y + c.h / 2); await espera(60); eq(ultimo('texto?'), { t: 'texto?', de: 'Loja & obra' }, 'dois cliques: pergunta se o texto está no código'); await T('escrever'); await page.keyboard.type('Casa'); await espera(60); eq(ultimo('texto'), { t: 'texto', de: 'Loja & obra', para: 'Casa', fim: '' }, 'cada letra avisa'); if (fotos) await page.screenshot({ path: `${fotos}/pagina-texto.png` });
await page.keyboard.press('Enter'); await espera(40); eq(ultimo('texto'), { t: 'texto', de: 'Loja & obra', para: 'Casa', fim: 'sim' }, 'Enter confirma'); await page.mouse.dblclick(c.x + 20, c.y + c.h / 2); await espera(60); await T('escrever'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter'); await espera(40); eq([ultimo('texto').para, ultimo('texto').fim], ['Loja & obra', 'nao'], 'apagar tudo volta ao que era');
// quem dá dois cliques e já sai digitando não perde as primeiras letras: o app ainda está achando o texto no código
await page.mouse.dblclick(c.x + 20, c.y + c.h / 2); await page.keyboard.type('Obra nova'); await espera(60); await T('escrever'); await espera(60); eq([await page.evaluate(() => document.querySelector('#__telas')?.shadowRoot?.querySelector('textarea')?.value ?? [...document.querySelectorAll('*')].map((e) => e.shadowRoot?.querySelector('textarea')?.value).find((v) => v !== undefined) ?? null), ultimo('texto').para], ['Obra nova', 'Obra nova'], 'as letras digitadas antes de o texto abrir entram nele'); await page.keyboard.type('!'); await page.keyboard.press('Enter'); await espera(40); eq([ultimo('texto').para, ultimo('texto').fim], ['Obra nova!', 'sim'], 'e a escrita continua de onde parou');
await page.mouse.dblclick(c.x + 20, c.y + c.h / 2); await page.keyboard.type('Loja'); await page.keyboard.press('Enter'); await espera(60); await T('escrever'); await espera(80); eq([ultimo('texto').para, ultimo('texto').fim], ['Loja', 'sim'], 'Enter digitado antes de o texto abrir confirma assim que ele abre');

/* o que a revisão achou */
await pega('#f'); await espera(40); c = await caixa('.cartao'); await puxa(c.x + c.w + 8, c.y + c.h / 2, 4, 0);
{ const i = avisos.length; await page.keyboard.press('ArrowRight'); await pega('#b'); await espera(560); eq(avisos.slice(i).filter((a) => a.t === 'muda' || a.t === 'escolheu').map((a) => (a.t === 'muda' ? `muda:${a.fim}` : a.t)), ['muda:false', 'muda:true', 'escolheu'], 'seta e logo outro elemento: o gesto fecha no primeiro, e nada chega depois da escolha'); }
{ c = await caixa('#b'); await page.mouse.move(c.x + c.w, c.y + c.h / 2); await page.mouse.down(); await page.mouse.move(c.x + c.w + 12, c.y + c.h / 2, { steps: 3 }); await espera(40); const i = avisos.length;
  await page.evaluate(() => { for (const h of document.querySelectorAll('*')) for (const p of h.shadowRoot?.querySelectorAll('[data-p]') ?? []) if (p.hasPointerCapture(1)) p.releasePointerCapture(1); }); await page.mouse.move(c.x + c.w + 16, c.y + c.h / 2 + 2); await espera(80);
  ok(avisos.slice(i).some((a) => a.t === 'larga'), 'o navegador tirou o mouse do puxão: ele termina, em vez de ficar preso'); await page.mouse.up(); await espera(40); }
{ c = await caixa('#t'); await page.mouse.dblclick(c.x + 20, c.y + c.h / 2); await espera(60); await T('escrever'); await page.keyboard.type('Ka'); await espera(40); const i = avisos.length;
  await page.evaluate(() => { const a = [...document.querySelectorAll('*')].map((e) => e.shadowRoot?.querySelector('textarea')).find(Boolean); a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true })); }); await espera(60);
  eq(avisos.slice(i).filter((a) => a.t === 'texto' && a.fim).length, 0, 'Enter no meio de uma palavra em composição (japonês, chinês, coreano) não fecha o texto'); await page.keyboard.press('Escape'); await espera(40); }
{ await page.evaluate(() => { const e = document.createElement('style'); e.id = 'anima'; e.textContent = '@keyframes pulsa { from { padding-left: 2px } to { padding-left: 30px } } #v { animation: pulsa 1s infinite alternate }'; document.head.append(e); }); await espera(80);
  await pega('#v'); await T('mostrar', [{ chaves: [await chave('#v')], tirar: [], por: { 'padding-left': '50px', 'padding-top': '9px' } }]); eq(Object.keys((await T('esperado'))[0].css), ['padding-top'], 'o que uma animação está mexendo fica fora da conferência'); await T('mostrar', []); await page.evaluate(() => document.querySelector('#anima').remove()); await espera(80); }
eq(await T('quebrou'), false, 'projeto montando: sem aviso de erro'); await page.evaluate(() => document.body.append(document.createElement('vite-error-overlay'))); eq(await T('quebrou'), true, 'com o aviso de erro do servidor na tela, a página conta'); await page.evaluate(() => document.querySelector('vite-error-overlay').remove()); await espera(260);

/* teclado, modo de usar e saída */
await pega('#b'); await page.keyboard.press('Control+z'); await page.keyboard.press('Control+Shift+z'); await page.keyboard.press('Control+s'); eq(avisos.filter((a) => a.t === 'tecla').map((a) => a.k), ['desfazer', 'refazer', 'salvar'], 'atalhos'); await page.keyboard.press('Escape'); await espera(30); eq(avisos.slice(-2).map((a) => a.t), ['nada', 'caixa'], 'Esc solta o elemento');
const tema = await T('tema'); eq([tema.rem, tema.vars['--radius'], tema.cores[0]?.[0].length, tema.raios[0], tema.react, tema.nomes[0]], [16, '10px', 7, [12, 2], '', ['laranja', 1]], 'lê o tema do projeto'); ok(tema.sombras.length >= 1 && tema.sombras.every(([v, q]) => typeof v === 'string' && v && v !== 'none' && q >= 1), 'e as sombras que o projeto usa', tema.sombras); eq(await T('valores', [['cor', 'oklch(64.6% .222 41.116)'], ['cor', 'var(--color-orange-600)'], ['medida', 'var(--radius)'], ['medida', '1.5rem'], ['sombra', 'var(--sombra)'], ['cor', 'nada disso']]), ['#f54a00', '#f54a00', '10', '24', '#0000001a 0px 4px 6px -1px', ''], 'transforma valores do tema no que a tela mostra');
await pega('.cartao'); await page.evaluate(() => { document.querySelector('.cartao').style.color = 'red'; }); await espera(260); ok(avisos.some((a) => a.t === 'mexeu'), 'avisa quando a página muda sozinha');
await page.evaluate(() => { const d = document.createElement('dialog'); d.innerHTML = '<p id="dentro" style="padding:30px">Janela</p>'; document.body.append(d); d.showModal(); }); await T('modo', 'usar'); await T('modo', 'editar'); c = await caixa('#dentro'); await page.mouse.click(c.x + 40, c.y + 40); await espera(60); eq(ultimo('escolheu').el.lugar.length > 2 && ultimo('escolheu').el.tag, 'p', 'escolhe também dentro de uma janela da página'); await page.evaluate(() => document.querySelector('dialog').remove()); await espera(200);
await T('modo', 'usar'); await espera(40); c = await caixa('#l'); await page.mouse.click(c.x + 5, c.y + 8); await page.waitForURL('**/outra'); ok(true, 'no modo de usar, o link funciona');
await page.goBack(); await page.waitForSelector('#b'); await page.evaluate(roteiro(0.5, 'editar')); await pega('#b'); await T('mostrar', [{ chaves: [await chave('#b')], tirar: ['px-6'], por: { width: '300px' } }]); await T('sair'); await espera(60); const fim = await inteiro(); eq(fim[0] === antes && fim[1] === css0, true, 'ao sair, a página fica exatamente como era');
await nav.close(); srv.close(); console.log(erros.length ? `\nFALHOU em ${erros.length} de ${n}: ${erros.join('; ')}` : `\ntelas-pagina: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
