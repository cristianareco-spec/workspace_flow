/**
 * Editor de telas (0.42.1): o que a IA enxerga da página do projeto. Navegador de verdade, página pequena, sem o app.
 *
 * A lista traz cada coisa pelo nome que a pessoa usa (o texto do botão, o rótulo do campo, a descrição da imagem), pula o
 * que não está à vista e o miolo de botões e ícones, e nunca leva o que foi digitado num campo.
 *   node --experimental-strip-types --no-warnings tests/telas-ia-pagina-0.42.mjs
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { roteiro } from '../src/data/telas/pagina.ts';
import { coisasLimpas, agoraLimpo, linhasDaTela } from '../src/data/telas/paraIA.ts';

const { chromium } = createRequire(import.meta.url)('playwright'), erros = []; let n = 0;
const ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? 'ok    ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); };
const eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });
const FIGURA = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='40'%3E%3Crect width='60' height='40' fill='%23ccd'/%3E%3C/svg%3E";
const LONGO = 'Entrega em todo o Brasil, com troca grátis em até trinta dias e parcelamento sem juros no cartão da loja.';
const HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>* { box-sizing: border-box; } body { font: 16px/1.5 sans-serif; margin: 0; padding: 20px; } button { font: inherit; padding: 8px 14px; } .linha { display: flex; gap: 10px; width: 400px; }</style></head><body>
<header><img id="logo" alt="Logo da loja" src="${FIGURA}"><h1 id="t">Loja &amp; obra</h1>
<button id="menu" aria-label="Abrir o menu"><svg width="16" height="16" viewBox="0 0 16 16"><title>três riscos</title><path d="M0 2h16M0 8h16M0 14h16" stroke="#000"/></svg></button>
<button id="fechar"><span>Fechar   <b>pedido</b></span></button></header>
<form onsubmit="return false">
<label for="email">Seu e-mail</label> <input id="email" type="email" value="ana@exemplo.com.br">
<input id="senha" type="password" placeholder="Senha" value="segredo-123">
<label>Cidade <select id="cidade"><option>Recife</option><option selected>Natal</option></select></label>
<label>Recado <textarea id="recado">o que a pessoa escreveu</textarea></label>
<textarea id="solto">rascunho sem rótulo</textarea>
<input id="enviar" type="submit" value="Enviar pedido">
<input id="escondido" type="hidden" name="chave" value="valor-interno">
<div id="rico" contenteditable="true" aria-label="Descrição do produto"><p>parágrafo que a pessoa digitou</p></div>
</form>
<p id="longo">${LONGO}</p>
<p id="branco">   </p>
<p id="some" style="display:none">Fora da tela</p>
<p id="invisivel" style="visibility:hidden">Sem aparecer</p>
<div id="caixa"><p id="dentro">Texto de dentro</p></div>
<svg id="grafico" role="img" aria-label="Gráfico de vendas" width="120" height="40" viewBox="0 0 120 40"><text x="0" y="12">miolo do gráfico</text><rect width="40" height="40"/></svg>
<section class="linha"><div id="a" style="width:100px;background:#eee">A</div><div id="b" style="width:120px;background:#ddd">B</div><div id="c" style="width:120px;background:#ccc">C</div></section>
<div style="height:1500px"></div>
<button id="longe">Lá embaixo</button>
</body></html>`;
const srv = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(HTML); }); await new Promise((r) => srv.listen(0, r));
const nav = await chromium.launch(), page = await nav.newPage({ viewport: { width: 900, height: 700 } }); page.on('pageerror', (e) => ok(false, 'erro na página', String(e)));
await page.goto(`http://localhost:${srv.address().port}/`); await page.evaluate(roteiro(1, 'editar'));
const T = (f, ...a) => page.evaluate(([x, y]) => window.__telas[x](...y), [f, a]), espera = (ms) => page.waitForTimeout(ms);
const lugar = (s) => page.evaluate((q) => { const l = []; for (let x = document.querySelector(q); x !== document.documentElement; x = x.parentElement) l.unshift([...x.parentElement.children].indexOf(x)); return l; }, s);

/* ---------- a lista ---------- */
const cru = await T('coisas'), lista = coisasLimpas(cru), de = async (s) => { const l = JSON.stringify(await lugar(s)); return lista.find((x) => JSON.stringify(x.lugar) === l) ?? null; }, nome = async (s) => { const x = await de(s); return x ? [x.tag, x.texto] : null; };
eq(lista.length, cru.length, 'tudo o que a página manda tem a forma certa');
eq([await nome('#logo'), await nome('#t'), await nome('#menu'), await nome('#fechar')], [['img', 'Logo da loja'], ['h1', 'Loja & obra'], ['button', 'Abrir o menu'], ['button', 'Fechar pedido']], 'imagem pela descrição, título pelo texto, botão de ícone pelo nome dele, botão pelo texto inteiro');
eq([await de('#fechar span'), await de('#fechar b'), await de('#menu svg'), await de('#grafico text')], [null, null, null, null], 'o miolo de um botão e o desenho de dentro de um ícone não são itens');
eq(await nome('#grafico'), ['svg', 'Gráfico de vendas'], 'o desenho inteiro entra uma vez, pelo nome dele');
eq([await nome('#email'), await nome('#senha'), await nome('#cidade'), await nome('#recado'), await nome('#solto'), await nome('#enviar')], [['input', 'Seu e-mail'], ['input', 'Senha'], ['select', 'Cidade'], ['textarea', 'Recado'], ['textarea', ''], ['input', 'Enviar pedido']], 'campo pelo rótulo, e o botão de enviar pelo que está escrito nele');
eq([await nome('#rico'), await de('#rico p')], [['div', 'Descrição do produto'], null], 'uma área de escrever entra pelo nome, sem o texto de dentro');
{ const tudo = JSON.stringify(cru); eq(['ana@exemplo', 'segredo-123', 'o que a pessoa escreveu', 'rascunho sem rótulo', 'parágrafo que a pessoa digitou', 'valor-interno', 'Natal', 'Recife'].filter((x) => tudo.includes(x)), [], 'nada do que foi digitado ou escolhido num campo vai na lista'); }
eq([await de('#escondido'), await de('#some'), await de('#invisivel'), await de('#branco'), await de('#caixa')], [null, null, null, null, null], 'campo escondido, o que não aparece, texto em branco e caixa sem texto próprio ficam fora');
eq([(await de('#dentro'))?.texto, (await de('#longo'))?.texto, (await de('#longo'))?.texto.length], ['Texto de dentro', LONGO.slice(0, 80), 80], 'o texto de dentro da caixa entra, e texto comprido vem cortado');
{ const x = await de('#fechar'), c = await page.locator('#fechar').boundingBox(); eq([x.w, x.h], [Math.round(c.width * 10) / 10, Math.round(c.height * 10) / 10], 'com o tamanho de cada coisa');
  const l = linhasDaTela(lista); ok(l.itens.some((i) => /^\d+ button “Fechar pedido” \d+×\d+$/.test(i)) && l.itens.length === lista.length && l.mais === 0, 'e a IA recebe uma linha curta por item', l.itens.slice(0, 6)); }
eq((await T('coisas', 3)).length, 3, 'com limite, a lista para nele');

/* ---------- escolher sem clicar, e ler como está agora ---------- */
eq(await T('agora'), null, 'sem nada escolhido, não há o que ler');
eq(await page.evaluate(() => window.scrollY), 0, 'a página começa no topo');
ok(await T('escolher', await lugar('#longe'), true), 'a IA escolhe um botão que está fora da vista');
{ await espera(80); const c = await page.locator('#longe').boundingBox(), a = agoraLimpo(await T('agora'));
  ok(await page.evaluate(() => window.scrollY) > 0 && c.y >= 0 && c.y + c.height <= 700, 'e a página rola até ele, para a pessoa ver', c);
  eq([a.texto, a.campo, a.caixa.w, a.css.display], ['Lá embaixo', false, Math.round(c.width * 10) / 10, 'inline-block'], 'a leitura traz o texto, a caixa e o estilo de agora'); }
await T('escolher', await lugar('#solto')); eq([agoraLimpo(await T('agora')).texto, agoraLimpo(await T('agora')).campo], ['', true], 'num campo sem rótulo, a leitura vem sem texto: nunca com o que foi digitado');
await T('escolher', await lugar('#rico')); eq([agoraLimpo(await T('agora')).texto, agoraLimpo(await T('agora')).campo], ['Descrição do produto', true], 'e uma área de escrever conta como campo');
ok(!(await T('escolher', [0, 99, 99], true)), 'um lugar que não existe não escolhe nada');

/* ---------- o valor que se sustenta ---------- */
await T('escolher', await lugar('#a'));
eq([await T('firme', 'width', 100, 900), await T('firme', 'width', 100, 130), await T('firme', 'width', 100, 20)], [140, 130, 20], 'numa linha cheia, o maior tamanho que cabe; dentro do espaço, o pedido');
eq([await T('firme', 'position', 0, 10), await T('firme', 'width', 100, Number.NaN)], [null, null], 'só mede o que o editor mexe, e com números de verdade');
eq(await page.locator('#a').evaluate((e) => [e.getAttribute('style'), Math.round(e.getBoundingClientRect().width)]), ['width:100px;background:#eee', 100], 'medir não deixa rastro no elemento');

await nav.close(); srv.close(); console.log(erros.length ? `\nFALHOU em ${erros.length} de ${n}: ${erros.join('; ')}` : `\ntelas-ia-pagina: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
