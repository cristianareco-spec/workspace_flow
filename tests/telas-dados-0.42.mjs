/**
 * Editor de telas (0.42): do clique ao trecho certo do código, sem estragar o arquivo. Só regras, sem tela.
 *   node --experimental-strip-types --no-warnings tests/telas-dados-0.42.mjs [quantas rodadas ao acaso]
 */
import { caminhoDaFonte, dentroDa, mapaDo, origemDe, podeEscrever, quadrosDa } from '../src/data/telas/mapa.ts';
import { aplicar, atributo, classesEm, classesSoltas, conferir, elementoEm, ler, linhaDe, stringsIguais } from '../src/data/telas/codigo.ts';
import { hex, lerDegrade, lerSombra, mesmoValor, sombraCss } from '../src/data/telas/valores.ts';
import { GRUPOS, lerClasse, temaPadrao, trocasPara } from '../src/data/telas/tailwind.ts';
import { acharRegra, mudarBloco } from '../src/data/telas/css.ts';
import { dobrar, linhasDe } from '../src/data/telas/linhas.ts';
import { configDo, variaveisDo } from '../src/data/telas/tema.ts';
import { chaveDe, lugarDe, planejar, resultado, somar, valido } from '../src/data/telas/planejar.ts';
import { PROPS } from '../src/data/telas/pagina.ts';
import { Localizador, mesmoElemento } from '../src/data/telas/achar.ts';
import { escurecer, fundoDe, virarDegrade, abasDe, comAneis, dizTodos, enderecoDe, enderecoLocal, lerNumero, lugarDoPainel, niveisDeSombra, quemE, rapidasDe, somarTodos, temMedida } from '../src/data/telas/gente.ts';

const erros = []; let n = 0;
const ok = (v, o, x) => { n++; if (!v) { erros.push(o); console.log('FALHOU', o, x === undefined ? '' : typeof x === 'string' ? '\n' + x : JSON.stringify(x)); } };
const eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });

/* ---------- 1. do módulo servido ao arquivo ---------- */
{
  // um mapa pequeno, escrito à mão: linha 1 → a.tsx 1:0; linha 2, coluna 4 → a.tsx 10:2; coluna 9 → b.tsx 3:5
  const m = { sources: ['a.tsx', 'b.tsx'], sourcesContent: ['um', 'dois'], mappings: 'AAAA;IASE,KCPG' };
  eq(origemDe(m, 1, 0), { fonte: 'a.tsx', linha: 1, coluna: 0, conteudo: 'um' }, 'mapa: primeira linha');
  eq(origemDe(m, 2, 6), { fonte: 'a.tsx', linha: 10, coluna: 2, conteudo: 'um' }, 'mapa: vale o ponto anterior mais perto');
  eq(origemDe(m, 2, 40), { fonte: 'b.tsx', linha: 3, coluna: 5, conteudo: 'dois' }, 'mapa: segunda fonte');
  ok(origemDe(m, 9, 0) === null, 'mapa: linha que não existe');
  const s = { sections: [{ offset: { line: 0, column: 0 }, map: m }, { offset: { line: 5, column: 10 }, map: { sources: ['c.tsx'], mappings: 'AAAA;AACA' } }] };
  eq([origemDe(s, 6, 12)?.fonte, origemDe(s, 7, 0)?.linha, origemDe(s, 2, 9)?.fonte], ['c.tsx', 2, 'b.tsx'], 'mapa em pedaços (Turbopack)');
  const em = (j) => `x\n//# sourceMappingURL=data:application/json;base64,${Buffer.from(JSON.stringify(j)).toString('base64')}\n`;
  eq(mapaDo(em({ sources: ['ação.tsx'], mappings: 'AAAA' })).json.sources, ['ação.tsx'], 'mapa dentro do módulo, com acento');
  eq(mapaDo('x\n//# sourceMappingURL=app.js.map'), { url: 'app.js.map' }, 'mapa num arquivo ao lado'); ok(mapaDo('x') === null, 'módulo sem mapa');
  const pilha = `Error: react-stack-top-frame\n    at exports.jsxDEV (http://localhost:5199/node_modules/.vite/deps/react_jsx-dev-runtime.js?v=1:200:30)\n    at Botao (http://localhost:5199/src/components/Botao.tsx?t=17:4:25)\n    at Object.react_stack_bottom_frame (http://localhost:5199/node_modules/.vite/deps/react-dom_client.js?v=1:1:2)\n    at Array.map (<anonymous>)`;
  eq(quadrosDa(pilha), [{ nome: 'Botao', url: 'http://localhost:5199/src/components/Botao.tsx?t=17', linha: 4, coluna: 25 }], 'pilha: só o que é do projeto');
  eq(quadrosDa('    at Page (webpack-internal:///(app-pages-browser)/./app/page.tsx:12:87)\n    at div (webpack-internal:///(app-pages-browser)/./node_modules/next/dist/x.js:1:1)').map((q) => [q.nome, q.url, q.linha]), [['Page', 'webpack-internal:///(app-pages-browser)/./app/page.tsx', 12]], 'pilha do Next com parênteses no endereço');
  eq(quadrosDa('    at http://localhost:1/src/a.js:3:4')[0]?.linha, 3, 'pilha sem nome de função');
  const c = (f, u) => caminhoDaFonte(f, u);
  eq(c('App.tsx', 'http://localhost:5199/src/App.tsx?t=1'), { caminho: 'src/App.tsx', inteiro: false }, 'fonte do Vite');
  eq(c('Card.tsx', 'http://localhost:5199/@fs/home/ana/ui/Card.tsx'), { caminho: '/home/ana/ui/Card.tsx', inteiro: true }, 'fonte fora da raiz do Vite');
  eq(c('webpack://_N_E/./src/app/page.tsx?1a2b'), { caminho: 'src/app/page.tsx', inteiro: false }, 'fonte do webpack');
  eq(c('webpack-internal:///(app-pages-browser)/./app/page.tsx'), { caminho: 'app/page.tsx', inteiro: false }, 'fonte do Next com webpack');
  eq(c('turbopack:///[project]/app/page.tsx'), { caminho: 'app/page.tsx', inteiro: false }, 'fonte do Turbopack');
  eq(c('file:///home/ana/loja/app/page.tsx'), { caminho: '/home/ana/loja/app/page.tsx', inteiro: true }, 'fonte com endereço de arquivo');
  eq(c('file:///C:/Users/ana/loja/app/p%C3%A1gina.tsx'), { caminho: 'C:/Users/ana/loja/app/página.tsx', inteiro: true }, 'fonte no Windows');
  ok(c('webpack://_N_E/./node_modules/next/dist/x.js') === null, 'fonte de biblioteca não conta');
  eq([dentroDa('/home/ana/loja/', '/home/ana/loja/src/A.tsx'), dentroDa('/home/ana/loja', '/home/ana/loja2/A.tsx'), dentroDa('C:\\Users\\Ana\\loja', 'c:/users/ana/loja/src/A.tsx')], ['src/A.tsx', '', 'src/A.tsx'], 'dentro da pasta do projeto');
  eq(['src/App.tsx', 'app/dist.tsx', 'node_modules/a/b.js', 'dist/x.js', '.next/server/a.js', 'packages/ui/build/a.js', '../fora.tsx', '/etc/a.js', 'a.min.js', ''].map(podeEscrever), [true, true, false, false, false, false, false, false, false, false], 'onde o trama pode escrever');
}

/* ---------- 2. ler o código ---------- */
const APP = `import { Botao } from './components/Botao'

const produtos = [
  { nome: 'Cimento CP II 50 kg', preco: 'R$ 38,90' },
  { nome: 'Tijolo baiano', preco: 'R$ 1,20' },
]
export default function Inicio() {
  return (
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="text-3xl font-bold text-zinc-900">Loja da obra</h1>
      <Botao>Fechar pedido</Botao>
      <p>
        Entrega em dois
        dias &amp; meio
      </p>
      <section className="mt-6 grid grid-cols-3 gap-4">
        {produtos.map((p) => (
          <article key={p.nome} className="rounded-xl border p-4 pl-2 md:p-6">
            <h2 className="font-semibold">{p.nome}</h2>
          </article>
        ))}
      </section>
      <Cartao titulo="Aberto agora" />
      <footer style={{ letterSpacing: 1 }}>Fim</footer>
      <em>{'Oi'}</em>
    </main>
  )
}
`;
const BOTAO = `import type { ReactNode } from 'react'
import { cn } from '../lib'

const base = 'inline-flex h-9 items-center'
export function Botao({ children, tipo = 'cheio', className }: { children: ReactNode; tipo?: string; className?: string }) {
  return (
    <button className={cn(\`rounded-lg px-6 py-2 text-sm \${tipo === 'cheio' ? 'bg-orange-600 text-white' : 'border bg-white text-zinc-800'}\`, className)}>
      {children}
    </button>
  )
}
export const Etiqueta = ({ n }: { n: number }) => <span className={base + ' gap-2 w-' + n}>{n}</span>
`;
{
  const l = ler(APP, 'src/App.tsx'), de = (tag, i = 0) => l.elementos.filter((e) => e.tag === tag)[i];
  eq(l.erros, 0, 'lê o arquivo sem erro'); eq(l.elementos.map((e) => e.tag), ['main', 'h1', 'Botao', 'p', 'section', 'article', 'h2', 'Cartao', 'footer', 'em'], 'acha todos os elementos');
  eq([de('h1').componente, de('article').lista, de('h2').lista, de('section').lista], ['Inicio', true, true, false], 'sabe a função e se está numa lista');
  eq([de('p').textos[0].valor.trim(), de('em').textos[0], de('h2').dinamico, de('Botao').textos[0].valor], ['Entrega em dois dias & meio', { de: APP.indexOf("'Oi'") + 1, ate: APP.indexOf("'Oi'") + 3, jeito: 'js', valor: 'Oi' }, true, 'Fechar pedido'], 'lê os textos como a tela mostra');
  eq([elementoEm(l, 10, 6, 'h1')?.tag, elementoEm(l, 10, 6, 'h2'), elementoEm(l, 10, 20, 'h1')?.tag, elementoEm(l, 18, 10)?.tag, elementoEm(l, 99, 0)], ['h1', null, 'h1', 'article', null], 'do ponto ao elemento');
  eq(stringsIguais(l, 'Tijolo baiano').map((x) => linhaDe(APP, x.de)), [5], 'acha o texto na lista de dados');
  const b = ler(BOTAO, 'src/components/Botao.tsx'), at = atributo(b.elementos[0], 'className');
  eq(classesEm(b, at).map((p) => [p.sempre, p.fichas.map((f) => f.t).join(' ')]), [[true, 'rounded-lg px-6 py-2 text-sm'], [false, 'bg-orange-600 text-white'], [false, 'border bg-white text-zinc-800'], [true, '']], 'separa a classe fixa da que depende');
  const e = classesEm(b, atributo(b.elementos[1], 'className')); eq(e.flatMap((p) => p.fichas.map((f) => f.t)), ['gap-2'], 'classe pela metade (w- + n) fica de fora');
  eq(classesSoltas(b).flatMap((p) => p.fichas.map((f) => f.t)).filter((t) => /^h-/.test(t)), ['h-9'], 'acha a classe guardada numa constante');
  const o = ler(`const A = () => <i className={clsx('a b', { 'c d': x, e: y }, z && 'f', w ? 'g' : "h")} />`, 'a.jsx'); eq(classesEm(o, o.elementos[0].attrs[0]).map((p) => [p.sempre, p.fichas.map((f) => f.t).join(' ')]), [[true, 'a b'], [false, 'c d'], [false, 'f'], [false, 'g'], [false, 'h']], 'clsx');
  const h = ler(`<!doctype html>\n<html><body>\n<h1 class='a b' id=x>Oi &amp; tchau<br>fim</h1>\n<img src="a.png"><button class="btn">Ir</button></body></html>`, 'index.html');
  eq(h.elementos.map((x) => x.tag), ['html', 'body', 'h1', 'br', 'img', 'button'], 'html: elementos'); eq(h.elementos[2].textos.map((x) => x.valor), ['Oi & tchau', 'fim'], 'html: textos');
  const v = ler(`<template><p class="a {{ x }}">oi {{ nome }}</p><b v-for="i in l" class="c">d</b></template>`, 'A.vue'); eq([v.elementos[1].dinamico, v.elementos[2].lista, v.elementos[2].textos[0].valor], [true, true, 'd'], 'vue: texto que vem dos dados e lista');
  eq([conferir('const a = <b>x</b>', 'const a = <b>x</b', 'a.tsx') !== '', conferir('const a = <b>x</b>', 'const a = <b><i/></b>', 'a.tsx') !== '', conferir('const a = <b>x</b>', 'const a = <b>y</b>', 'a.tsx')], [true, true, ''], 'recusa arquivo quebrado ou com elemento a mais');
  let caiu = false; try { aplicar('abcdef', [{ de: 1, ate: 4, novo: 'x' }, { de: 3, ate: 5, novo: 'y' }]); } catch { caiu = true; } ok(caiu, 'duas trocas no mesmo pedaço param tudo');
}

/* ---------- 3. valores ---------- */
eq([hex('rgb(234, 88, 12)'), hex('rgba(0,0,0,.1)'), hex('#abc'), hex('rgb(1 2 3 / 50%)'), hex('oklch(1 0 0)')], ['#ea580c', '#0000001a', '#aabbcc', '#01020380', ''], 'cores');
eq(sombraCss(lerSombra('#00000000 0px 0px 0px 0px, #0000001a 0px 1px 3px 0px, #0000001a 0px 1px 2px -1px')), '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)', 'sombra: tira as camadas vazias');
eq([lerDegrade('linear-gradient(to right in oklab, #ff0000 0%, #0000ff 100%)'), lerDegrade('linear-gradient(135deg, rgb(1, 2, 3), #0000ff)')?.para, lerDegrade('linear-gradient(to left top, #fff, #000)')?.para, lerDegrade('radial-gradient(#fff, #000)')], [{ para: 'r', cores: [{ cor: '#ff0000', pos: '' }, { cor: '#0000ff', pos: '' }] }, '135', 'tl', null], 'degradê');
ok(mesmoValor('background-image', 'linear-gradient(90deg, #ff0000, #0000ff)', 'linear-gradient(to right in oklab, #ff0000 0%, #0000ff 100%)') && !mesmoValor('padding-left', '24px', '16px') && mesmoValor('opacity', '0.5', '0.501') && mesmoValor('justify-content', 'flex-start', 'start'), 'compara o pedido com a página');

/* ---------- 4. Tailwind ---------- */
/** Um Tailwind de bolso: diz o valor de cada propriedade para uma lista de classes. Feito à parte do código testado. */
const RAIOS4 = { none: 0, xs: 2, sm: 4, md: 6, lg: 8, xl: 12, '2xl': 16, '3xl': 24, '4xl': 32, full: 9999 }, RAIOS3 = { none: 0, sm: 2, '': 4, md: 6, lg: 8, xl: 12, '2xl': 16, '3xl': 24, full: 9999 };
const Q = ['top', 'right', 'bottom', 'left'], C = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
const LADO = { '': [0, 1, 2, 3], x: [1, 3], y: [0, 2], t: [0], r: [1], b: [2], l: [3], s: [3], e: [1] };
const REGRAS = [
  [/^(-?)([pm])([xytrblse]?)-(.+)$/, (m, v) => LADO[m[3]].map((i) => [`${m[2] === 'p' ? 'padding' : 'margin'}-${Q[i]}`, (m[1] ? -1 : 1) * esp(m[4], v), m[3] === '' ? 0 : /[xy]/.test(m[3]) ? 1 : /[se]/.test(m[3]) ? 2 : 3])],
  [/^gap(?:-([xy]))?-(.+)$/, (m, v) => (m[1] === 'x' ? ['column-gap'] : m[1] === 'y' ? ['row-gap'] : ['row-gap', 'column-gap']).map((p) => [p, esp(m[2], v), m[1] ? 1 : 0])],
  [/^(size|w|h)-(.+)$/, (m, v) => (m[1] === 'w' ? ['width'] : m[1] === 'h' ? ['height'] : ['width', 'height']).map((p) => [p, esp(m[2], v), m[1] === 'size' ? 0 : 1])],
  [/^border(?:-([xytrblse]))?(?:-(\d+|\[[\d.]+px\]))?$/, (m) => LADO[m[1] ?? ''].map((i) => [`border-${Q[i]}-width`, m[2] === undefined ? 1 : parseFloat(m[2].replace('[', '')), !m[1] ? 0 : /[xy]/.test(m[1]) ? 1 : 3])],
  [/^rounded(?:-(tl|tr|br|bl|t|r|b|l))?(?:-(.+))?$/, (m, v) => ({ '': [0, 1, 2, 3], t: [0, 1], r: [1, 2], b: [2, 3], l: [0, 3], tl: [0], tr: [1], br: [2], bl: [3] })[m[1] ?? ''].map((i) => [`border-${C[i]}-radius`, /^\[/.test(m[2] ?? '') ? parseFloat(m[2].slice(1)) : (v === 4 ? RAIOS4 : RAIOS3)[m[2] ?? ''], !m[1] ? 0 : m[1].length === 1 ? 1 : 3])],
];
const PASSOS3 = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 96];
function esp(t, v) { if (t === 'px') return 1; if (/^\[/.test(t)) return parseFloat(t.slice(1)); const x = Number(t); if (!Number.isFinite(x) || (v === 3 && !PASSOS3.includes(x)) || (x * 4) % 1) throw new Error(`classe que não existe: ${t}`); return x * 4; }
/** md vale agora; lg e hover não. A condição pesa mais que a especificidade do lado. */
function pinta(classes, v) {
  const out = {}, peso = {}, quem = {};
  for (const t of classes.split(/\s+/).filter(Boolean)) {
    const p = t.split(':'), b = p.pop().replace(/^!|!$/g, ''), imp = /!/.test(t) ? 100 : 0; if (p.some((x) => x !== 'md')) continue;
    const r = REGRAS.map(([re, f]) => { const m = re.exec(b); return m && f(m, v); }).find(Boolean); if (!r) continue;
    for (const [prop, val, k] of r) { const w = imp + (p.length ? 10 : 0) + k; if (w >= (peso[prop] ?? -1)) { out[prop] = val; peso[prop] = w; quem[prop] = t; } }
  }
  return { css: out, quem };
}
const troca = (classes, valores, v, css = {}) => {
  const r = trocasPara(valores, { tema: temaPadrao(v), manda: pinta(classes, v).quem, ativas: classes.split(' ').filter((t) => !/^(lg|hover):/.test(t)), css }), l = classes.split(' ').filter(Boolean); let fim = [];
  for (const t of r.trocas) { const i = t.sai ? l.indexOf(t.sai) : t.depois ? l.indexOf(t.depois) : -1; if (t.sai) { if (t.entra) l[i] = t.entra; else l.splice(i, 1); } else if (t.depois) l[i] += ` ${t.entra}`; else fim.push(t.entra); }
  return [...l, ...fim].join(' ');
};
const lado = (p, ...v) => Object.fromEntries(Q.map((q, i) => [`${p}-${q}`, v[i]]).filter((x) => x[1] !== undefined && x[1] !== null).map(([k, x]) => [k, `${x}px`]));
for (const [de, val, para, v = 4] of [
  ['rounded-lg px-6 py-2', lado('padding', null, 32, null, 32), 'rounded-lg px-8 py-2'],
  ['p-4', lado('padding', null, null, null, 24), 'p-4 pl-6'], ['px-4', lado('padding', null, null, null, 23), 'px-4 pl-[23px]'],
  ['p-4', lado('padding', 24, 24, 24, 24), 'p-6'], ['p-4', lado('padding', 24, 32, 24, 32), 'px-8 py-6'], ['p-4', lado('padding', null, 24, null, 24), 'p-4 px-6'],
  ['p-4 pl-2 md:p-6 lg:pl-10', lado('padding', null, null, null, 40), 'p-4 pl-2 md:p-6 md:pl-10 lg:pl-10'], ['p-4 pl-2', lado('padding', 20, 20, 20), 'p-5 pl-2'],
  ['flex', lado('padding', 8, 8, 8, 8), 'flex p-2'], ['flex', lado('padding', null, 8, null, 8), 'flex px-2'], ['', lado('margin', 13), 'mt-[13px]', 3], ['-mt-2', lado('margin', -12), '-mt-3'], ['mt-2', lado('margin', -13), '-mt-[13px]'],
  ['!p-4', lado('padding', null, null, null, 8), '!p-4 !pl-2', 3], ['p-4!', lado('padding', 8, 8, 8, 8), 'p-2!'], ['ps-4 pe-4', lado('padding', null, null, null, 8), 'ps-2 pe-4'],
  ['w-64', { width: '300px' }, 'w-75'], ['w-64', { width: '300px' }, 'w-[300px]', 3], ['size-12', { width: '56px', height: '56px' }, 'size-14'], ['size-12', { width: '56px' }, 'size-12 w-14'], ['w-64', { width: '100%' }, 'w-full'],
  ['gap-4', { 'column-gap': '24px' }, 'gap-4 gap-x-6'], ['gap-4', { 'column-gap': '24px', 'row-gap': '24px' }, 'gap-6'],
  ['rounded', Object.fromEntries(C.map((c) => [`border-${c}-radius`, '12px'])), 'rounded-xl', 3], ['rounded-t-lg', Object.fromEntries(C.map((c) => [`border-${c}-radius`, '20px'])), 'rounded-t-[20px] rounded-b-[20px]'],
  ['border', Object.fromEntries(Q.map((c) => [`border-${c}-width`, '2px'])), 'border-2'], ['border-b', { 'border-bottom-width': '3px' }, 'border-b-[3px]', 3], ['border-b', { 'border-bottom-width': '3px' }, 'border-b-3'],
]) eq(troca(de, val, v), para, `v${v}: "${de}" → "${para}"`);
{
  const c = (manda, ativas, css = {}, v = 4, cores = []) => ({ tema: { ...temaPadrao(v), cores: [...cores, ...temaPadrao(v).cores] }, manda, ativas, css }), t = (val, x) => { const r = trocasPara(val, x); return [r.trocas.map((y) => `${y.sai ?? '+'}>${y.entra ?? ''}`).join(' '), r.por]; };
  eq(t({ 'font-size': '18px' }, c({ 'font-size': 'text-sm' }, ['text-sm'])), ['text-sm>text-lg', { 'font-size': '18px', 'line-height': '28px' }], 'o tamanho do texto leva a altura da linha');
  eq(t({ 'font-size': '18px' }, c({ 'font-size': 'text-sm' }, ['text-sm', 'leading-6']))[1], { 'font-size': '18px' }, 'com leading, a altura da linha fica'); eq(t({ 'font-size': '17px' }, c({ 'font-size': 'md:text-sm/6' }, []))[0], 'md:text-sm/6>md:text-[17px]/6', 'tamanho com altura junto');
  eq(t({ color: '#f54900', 'background-color': '#123456' }, c({ color: 'text-white', 'background-color': 'hover:bg-x' }, [], {}, 4, [['orange-600', '#f54900']]))[0], 'text-white>text-orange-600 hover:bg-x>hover:bg-[#123456]', 'cor do projeto pelo nome, cor livre pelo valor');
  eq(t({ 'font-weight': '600', 'line-height': '1.5', 'letter-spacing': '0.35px', 'text-align': 'center', opacity: '0.45' }, c({}, [], { 'font-size': '14px' }))[0], '+>font-semibold +>leading-normal +>tracking-wide +>text-center +>opacity-45', 'texto e transparência');
  eq(t({ opacity: '0.37', 'line-height': '30px' }, c({}, [], {}, 3))[0], '+>leading-[30px] +>opacity-[0.37]', 'fora da escala do Tailwind 3');
  eq(t({ 'justify-content': 'space-between', 'align-items': 'center', 'flex-direction': 'column' }, c({ 'justify-content': 'justify-center' }, []))[0], 'justify-center>justify-between +>items-center +>flex-col', 'alinhar e distribuir');
  const S = '0 4px 6px -1px rgba(0,0,0,.1), 0 2px 4px -2px rgba(0,0,0,.1)', anel = '#00000000 0px 0px 0px 0px, #0000000d 0px 0px 0px 1px, #0000001a 0px 1px 3px 0px, #0000001a 0px 1px 2px -1px';
  eq(t({ 'box-shadow': S }, c({}, ['shadow-sm', 'ring-1', 'shadow-black/10'], { 'box-shadow': anel })), ['shadow-sm>shadow-md shadow-black/10>', { 'box-shadow': '0 0 0 1px rgba(0, 0, 0, 0.05), 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)' }], 'sombra: troca o nível, tira a cor antiga e mantém o anel');
  eq(t({ 'box-shadow': '0 10px 30px -5px rgba(0,0,0,.25)' }, c({}, ['flex']))[0], '+>shadow-[0_10px_30px_-5px_rgba(0,0,0,0.25)]', 'sombra livre'); eq([t({ 'box-shadow': 'none' }, c({}, ['shadow']))[0], t({ 'box-shadow': '0 1px 3px rgba(0,0,0,.1), 0 1px 2px -1px rgba(0,0,0,.1)' }, c({}, [], {}, 3))[0]], ['shadow>shadow-none', '+>shadow'], 'sombra: nenhuma, e o nome do Tailwind 3');
  const G = 'linear-gradient(to right in oklab, #ff0000 0%, #0000ff 100%)', g4 = c({ 'background-image': 'bg-linear-to-r' }, ['bg-linear-to-r', 'from-red-500', 'to-blue-700'], { 'background-image': G });
  eq(t({ 'background-image': 'linear-gradient(to right, #ff0000, #00ff00)' }, g4)[0], 'to-blue-700>to-[#00ff00]', 'degradê: só a cor que mudou'); eq(t({ 'background-image': 'linear-gradient(to bottom, #ff0000, #0000ff)' }, g4)[0], 'bg-linear-to-r>bg-linear-to-b', 'degradê: só a direção');
  eq(t({ 'background-image': 'linear-gradient(to right, #ff0000, #0000ff)' }, c({}, [], {}, 3))[0], '+>bg-gradient-to-r +>from-[#ff0000] +>to-[#0000ff]', 'degradê novo no Tailwind 3'); eq(t({ 'background-image': 'none' }, g4)[0], 'bg-linear-to-r> from-red-500> to-blue-700>', 'tirar o degradê'); eq(trocasPara({ 'background-image': 'radial-gradient(#fff,#000)' }, g4).nao, ['background-image'], 'degradê em círculo fica para a IA');
  eq(lerClasse('md:[&>svg]:hover:!pl-[calc(1px+2px)]'), { variantes: ['md', '[&>svg]', 'hover'], antes: '!', depois: '', base: 'pl-[calc(1px+2px)]' }, 'classe com colchetes');
}

/* ---------- 5. arquivo de estilos ---------- */
const CSS = `@import "tailwindcss";\n:root { --laranja: #e8590c; }\n.btn { padding: 8px 16px; color: #111 }\n.cartao {\n  padding: 12px;\n  border: 1px solid #ddd;\n  background: #fff;\n}\n@layer components {\n  .cartao > .titulo { margin-bottom: 4px; }\n}\n@media (max-width: 480px) {\n  .btn { padding-left: 4px; }\n}\n`;
{
  const m = (cam, val, t = CSS, vars = []) => { const l = ler(t, 'src/index.css'), b = acharRegra(l, cam); if (!b) return null; const e = mudarBloco(t, b, val, vars); return e && resultado(t, 'src/index.css', e); }, so = (a, b, t = CSS) => t.replace(a, b);
  eq(m(['.btn'], lado('padding', null, null, null, 24)), so('padding: 8px 16px; color', 'padding: 8px 16px 8px 24px; color'), 'css: muda um lado de quatro');
  eq(m(['.btn'], lado('padding', null, 24, null, 24)), so('8px 16px', '8px 24px'), 'css: dois lados iguais'); eq(m(['.cartao'], lado('padding', 20, 20, 20, 20)), so('padding: 12px', 'padding: 20px'), 'css: os quatro lados');
  eq(m(['@media (max-width:480px)', '.btn'], lado('padding', null, null, null, 9)), so('padding-left: 4px', 'padding-left: 9px'), 'css: dentro do @media'); eq(m(['.cartao>.titulo'], lado('margin', null, null, 10)), so('margin-bottom: 4px', 'margin-bottom: 10px'), 'css: dentro da camada');
  eq(m(['.cartao'], { 'background-color': '#e8590c', 'border-color': '#000000', 'border-top-width': '2px', 'border-right-width': '2px', 'border-bottom-width': '2px', 'border-left-width': '2px' }, CSS, [['var(--laranja)', '#e8590c']]), so('1px solid #ddd', '2px solid #000000').replace('background: #fff', 'background: var(--laranja)'), 'css: borda numa linha só e cor pelo nome');
  eq(m(['.btn'], { 'font-size': '15px' }), so('color: #111 }', 'color: #111; font-size: 15px; }'), 'css: declaração nova numa linha'); eq(m(['.cartao'], { opacity: '0.5' }), so('background: #fff;\n', 'background: #fff;\n  opacity: 0.5;\n'), 'css: declaração nova em várias linhas');
  eq(m(['.a'], lado('padding', null, null, null, 3), '.a { padding: var(--p) 2px }'), '.a { padding: var(--p) 2px var(--p) 3px }', 'css: guarda as variáveis dos outros lados'); ok(m(['.nada'], { color: '#000' }) === null, 'css: regra que não existe');
  eq(m(['._botao_1x2y3_4'], { color: '#000000' }, '.botao { color: red; }'), null, 'css comum não tem nome trocado'); { const t = '.botao { color: red; }', l = ler(t, 'src/B.module.css'); eq(resultado(t, 'src/B.module.css', mudarBloco(t, acharRegra(l, ['._botao_1x2y3_4']), { color: '#000000' })), '.botao { color: #000000; }', 'css modules (Vite)'); ok(acharRegra(l, ['.B_botao__a1B2c']) && acharRegra(l, ['.B-module__a1B2c__botao']), 'css modules (Next)'); }
  eq(m(['.a'], { color: '#000000' }, '.a {\r\n\tcolor: red !important;\r\n}\r\n'), '.a {\r\n\tcolor: #000000 !important;\r\n}\r\n', 'css: guarda o !important, a tabulação e o fim de linha do Windows');
  eq(m(['.a'], { gap: '1px', 'row-gap': '4px', 'column-gap': '4px' }, '.a {\r\n\tcolor: red\r\n}\r\n'), '.a {\r\n\tcolor: red;\r\n\tgap: 4px;\r\n\tgap: 1px;\r\n}\r\n', 'css: põe o ponto e vírgula que faltava');
}

{
  const m = (t, cam, val) => { const l = ler(t, 'src/a.css'), b = acharRegra(l, cam); return b && resultado(t, 'src/a.css', mudarBloco(t, b, val)); };
  eq(m('.btn {\n  @apply px-4 flex;\n}\n', ['.btn'], { color: '#000000' }), '.btn {\n  @apply px-4 flex;\n  color: #000000;\n}\n', 'css: o que entra vem depois do @apply'); eq(m('.a { color: red; &:hover { color: blue } .b { margin: 0 } }', ['.a', '& .b'], { 'margin-top': '4px' }), '.a { color: red; &:hover { color: blue } .b { margin: 4px 0 0 } }', 'css: regra dentro de regra');
  // o código ao lado
  const v = (t, e) => linhasDe(t, e).map((x) => `${x.n}${{ igual: ' ', sai: '-', entra: '+' }[x.jeito]}${x.texto}${x.marcas.length ? ` {${x.marcas.map((y) => x.texto.slice(y.de, y.ate)).join('|')}}` : ''}`), T = 'um\ndois px-4 b\ntres\n';
  eq(v(T, [{ de: 8, ate: 12, novo: 'px-6' }]), ['1 um', '2-dois px-4 b {px-4}', '2+dois px-6 b {px-6}', '3 tres', '4 '], 'código: a linha que sai e a que entra'); eq(v(T, [{ de: 14, ate: 14, novo: '\n  novo;' }]), ['1 um', '2 dois px-4 b', '3+  novo; {  novo;}', '4 tres', '5 '], 'código: linha nova não repete a de cima');
  eq(v('a\r\nb c\r\n', [{ de: 3, ate: 4, novo: 'B' }, { de: 5, ate: 6, novo: '' }]), ['1 a', '2-b c {b|c}', '2+B  {B}', '3 '], 'código: duas trocas na mesma linha, no Windows'); eq(v(T, []).length, 4, 'código: sem troca, só o arquivo');
  // o tema do projeto
  eq(variaveisDo('@import "tailwindcss";\n@theme inline { --color-primary: var(--primary); --spacing: 0.3rem }\n:root { --primary: oklch(0.2 0 0); }', true), { '--color-primary': 'var(--primary)', '--spacing': '0.3rem' }, 'tema do Tailwind 4');
  const c = configDo(`module.exports = { prefix: '', theme: { spacing: spacing(), extend: { colors: { marca: '#e8590c', cinza: { DEFAULT: "#eee", 500: '#999' } }, borderRadius: { lg: 'var(--radius)' } } }, plugins: [require('x')] }`, 'tailwind.config.js'); eq([c.prefixo, c.theme.extend, 'spacing' in c.theme, c.theme.spacing], [false, { colors: { marca: '#e8590c', cinza: { 500: '#999', DEFAULT: '#eee' } }, borderRadius: { lg: 'var(--radius)' } }, true, undefined], 'configuração do Tailwind 3');
}

/* ---------- 6. o plano inteiro ---------- */
/** Um elemento como a página contaria: as classes dele e quem manda, pelo Tailwind de bolso. */
const pagina = (classes, mais = {}) => { const p = pinta(classes, 4), l = classes.split(' ').filter(Boolean); return { classes: l, ativas: l, css: {}, regras: [], ...mais, manda: { ...Object.fromEntries(Object.entries(p.quem).map(([k, t]) => [k, { classe: t, arquivo: 'src/index.css', caminho: [`.${t}`], seletor: `.${t}` }])), ...mais.manda } }; };
const proj = { tema: temaPadrao(4), estilos: { 'src/index.css': ler(CSS, 'src/index.css') }, vars: [] };
/** Uma mudança num elemento do código. */
function muda(texto, arquivo, tag, pag, op, { donos = [], p = proj, i = 0 } = {}) {
  const lido = ler(texto, arquivo), el = lido.elementos.filter((e) => e.tag === tag)[i], a = { lido, el, pagina: pag, donos }, r = planejar([{ em: lugarDe(a), ...op }], () => a, p);
  const out = {}; for (const t of r.trocas) { const de = t.arquivo === arquivo ? texto : p.estilos[t.arquivo] ? p.estilos[t.arquivo].texto : donos.find((d) => d.lido.arquivo === t.arquivo).lido.texto; out[t.arquivo] = resultado(de, t.arquivo, t.edicoes); } return { ...r, out, um: out[arquivo] };
}
const est = (valores) => ({ tipo: 'estilo', valores }), txt = (de, para) => ({ tipo: 'texto', de, para });
{
  const app = 'src/App.tsx', bot = 'src/components/Botao.tsx', lb = ler(BOTAO, bot), la = ler(APP, app), dono = { lido: la, el: la.elementos.find((e) => e.tag === 'Botao') };
  let r = muda(BOTAO, bot, 'button', pagina('rounded-lg px-6 py-2 text-sm bg-orange-600 text-white', { manda: { 'background-color': { classe: 'bg-orange-600' } } }), est({ ...lado('padding', null, 32, null, 32), 'background-color': '#000000' }), { donos: [dono] });
  eq(r.um, BOTAO.replace('px-6', 'px-8').replace('bg-orange-600', 'bg-black'), 'muda a parte fixa e a que depende, cada uma no seu lugar'); eq(r.previas, [{ pega: { jeito: 'fonte', tem: ['px-6', 'bg-orange-600'], asVezes: true }, tirar: ['px-6', 'bg-orange-600'], por: { 'padding-right': '32px', 'padding-left': '32px', 'background-color': '#000000' }, em: 'src/components/Botao.tsx:7:4' }], 'e a prévia pega só os botões com aquelas classes');
  r = muda(APP, app, 'article', pagina('rounded-xl border p-4 pl-2 md:p-6'), est(lado('padding', null, null, null, 40))); eq(r.um, APP.replace('md:p-6', 'md:p-6 md:pl-10'), 'numa lista, muda a classe que manda nesta largura');
  r = muda(APP, app, 'p', pagina(''), est({ 'font-weight': '700' })); eq(r.um, APP.replace('<p>', '<p className="font-bold">'), 'elemento sem classe ganha uma');
  r = muda(APP, app, 'p', pagina(''), est({ 'font-weight': '700', color: '#ff0000' }), { p: { ...proj, tema: null } }); eq(r.um, APP.replace('<p>', "<p style={{ fontWeight: 700, color: '#ff0000' }}>"), 'sem Tailwind, o estilo vai no elemento');
  r = muda(APP, app, 'footer', pagina('', { manda: { 'letter-spacing': { linha: true } } }), est({ 'letter-spacing': '2px' })); eq(r.um, APP.replace('letterSpacing: 1', 'letterSpacing: 2'), 'estilo no elemento: troca o número');
  r = muda(APP, app, 'footer', pagina(''), est({ ...lado('padding', 8, 8, 8, 8) }), { p: { ...proj, tema: null } }); eq(r.um, APP.replace('letterSpacing: 1', 'letterSpacing: 1, padding: 8'), 'estilo no elemento: acrescenta');
  r = muda(BOTAO, bot, 'span', pagina('inline-flex h-9 items-center gap-2'), est({ height: '40px' })); eq(r.um, BOTAO.replace('h-9', 'h-10'), 'classe guardada numa constante do arquivo');
  r = muda(BOTAO, bot, 'button', pagina('px-6 mt-4'), est({ 'margin-top': '20px' }), { donos: [{ lido: ler('const x = <Botao className="mt-4">a</Botao>', 'src/B.tsx'), el: ler('const x = <Botao className="mt-4">a</Botao>', 'src/B.tsx').elementos[0] }] }); eq(r.out, { 'src/B.tsx': 'const x = <Botao className="mt-5">a</Botao>' }, 'classe que veio de quem usa o componente muda lá'); eq(r.previas[0].pega.dono, 0, 'e só vale para aquele uso');
  r = muda('const a = <i className={x ? "px-6 a" : "px-6 b"} />', app, 'i', pagina('px-6'), est(lado('padding', null, 8, null, 8))); eq([r.trocas.length, r.nao.length], [0, 1], 'a mesma classe em dois lugares: não chuta');
  r = muda('const a = <i className={x ? "px-6 a" : "px-6 b"} />', app, 'i', pagina('px-6 b'), est(lado('padding', null, 8, null, 8))); eq(r.um, 'const a = <i className={x ? "px-6 a" : "px-2 b"} />', 'mas acha o ramo que está na tela');
  r = muda('const a = <i className={estilos(x)} />', app, 'i', pagina('px-6'), est(lado('padding', null, 8, null, 8))); eq([r.trocas.length, r.nao[0]?.motivo], [0, 'A classe deste elemento é montada enquanto o projeto roda.'], 'classe montada com o projeto rodando vai para a IA');
  r = muda('const a = <i {...p} />', app, 'i', pagina(''), est({ opacity: '0.5' })); eq(r.trocas.length, 0, 'com {...props} e sem classe à vista, não escreve');
  r = muda(APP, app, 'section', pagina('cartao', { manda: { 'padding-left': { classe: 'cartao', arquivo: 'src/index.css', folha: '/p/i.css', caminho: ['.cartao'], seletor: '.cartao' } } }), est(lado('padding', null, null, null, 30))); eq([Object.keys(r.out), r.out['src/index.css']], [['src/index.css'], CSS.replace('padding: 12px', 'padding: 12px 12px 12px 30px')], 'regra escrita no arquivo de estilos muda lá'); eq(r.previas[0].pega, { jeito: 'regra', regra: { folha: '/p/i.css', caminho: ['.cartao'], seletor: '.cartao', arquivo: 'src/index.css' } }, 'e a prévia pega todos os da regra');
  r = muda(APP, app, 'section', pagina('cartao', { regras: [{ arquivo: 'src/index.css', folha: '/p/i.css', caminho: ['.cartao'], seletor: '.cartao' }] }), est({ opacity: '0.5' }), { p: { ...proj, tema: null } }); ok(/background: #fff;\n {2}opacity: 0\.5;/.test(r.out['src/index.css']), 'sem Tailwind, a regra que já é do elemento recebe o que falta');
  { // cada coisa na regra que já cuida do assunto: o tamanho com o espaço, a cor com a cor
    const F = '.botao { padding: 10px 20px; border-radius: 6px }\n.forte { background: #b91c1c; color: #fff }\n', pf = { tema: null, vars: [], estilos: { 'a.css': ler(F, 'a.css') } }, rg = ['botao', 'forte'].map((c) => ({ arquivo: 'a.css', folha: 'a.css', caminho: [`.${c}`], seletor: `.${c}` })), B2 = '<b class="botao forte">x</b>';
    eq(muda(B2, 'index.html', 'b', pagina('botao forte', { regras: rg }), est({ width: '90px', opacity: '0.5', 'font-size': '20px' }), { p: pf }).out, { 'a.css': '.botao { padding: 10px 20px; border-radius: 6px; width: 90px; font-size: 20px; }\n.forte { background: #b91c1c; color: #fff; opacity: 0.5; }\n' }, 'propriedade nova entra na regra que já trata do assunto; sem nenhuma, na primeira das que mais definem');
  }
  // textos
  eq(muda(APP, app, 'h1', pagina(''), txt('Loja da obra', 'Loja {da} obra & <cia> &amp;')).um, APP.replace('>Loja da obra<', '>{"Loja {da} obra & <cia> &amp;"}<'), 'texto com chaves vira um texto entre aspas, e continua um só na tela'); eq(muda(APP, app, 'h1', pagina(''), txt('Loja da obra', 'Loja & <cia> &amp;')).um, APP.replace('>Loja da obra<', '>Loja & &lt;cia&gt; &amp;amp;<'), 'texto com sinais do JSX');
  eq(muda(APP, app, 'p', pagina(''), txt('Entrega em dois dias & meio', 'Amanhã')).um, APP.replace('Entrega em dois\n        dias &amp; meio', 'Amanhã'), 'texto em várias linhas mantém o recuo'); eq(muda(APP, app, 'em', pagina(''), txt('Oi', "D'água \\ x")).um, APP.replace("'Oi'", "'D\\'água \\\\ x'"), 'texto entre aspas no código');
  eq(muda(BOTAO, bot, 'button', pagina(''), txt('Fechar pedido', 'Pagar'), { donos: [dono] }).out[app], APP.replace('Fechar pedido', 'Pagar'), 'texto que veio de quem usa o componente');
  const car = ler('const C = ({ titulo }) => <h3>{titulo}</h3>', 'src/C.jsx'), cd = { lido: la, el: la.elementos.find((e) => e.tag === 'Cartao') }; eq(muda(car.texto, 'src/C.jsx', 'h3', pagina(''), txt('Aberto agora', 'Aberto "já"'), { donos: [cd] }).out[app], APP.replace('Aberto agora', 'Aberto &quot;já&quot;'), 'texto num atributo de quem usa');
  eq(muda(APP, app, 'h2', pagina(''), txt('Tijolo baiano', 'Tijolo')).nao[0]?.motivo, 'Este texto vem dos dados do projeto, não da tela.', 'texto dos dados: avisa'); eq(muda(APP, app, 'h2', pagina(''), txt('Tijolo baiano', 'Tijolo'), { p: { ...proj, textos: (t) => stringsIguais(la, t).map((em) => ({ lido: la, em })) } }).um, APP.replace("'Tijolo baiano'", "'Tijolo'"), 'ou muda na lista, quando só existe um');
  const H = '<!doctype html>\r\n<body>\r\n<h1 class="titulo">Oi &amp; tchau</h1>\r\n<p style="padding:0 24px">a</p>\r\n</body>', nu = { tema: null, estilos: {}, vars: [] };
  eq(muda(H, 'index.html', 'h1', pagina(''), txt('Oi & tchau', 'A < B'), { p: nu }).um, H.replace('Oi &amp; tchau', 'A &lt; B'), 'html: texto'); eq(muda(H, 'index.html', 'p', pagina('', { manda: { 'padding-left': { linha: true } } }), est({ ...lado('padding', null, null, null, 8), color: '#000000' }), { p: nu }).um, H.replace('padding:0 24px', 'padding:0 24px 0 8px; color: #000000'), 'html: estilo no elemento'); eq(muda(H, 'index.html', 'h1', pagina(''), est({ color: '#ff0000' }), { p: nu }).um, H.replace('<h1 class', '<h1 style="color: #ff0000" class'), 'html: estilo novo');
  eq(muda('\ufeff<style>\n.a { color: red; }\n</style>\n<b class="a">x</b>', 'index.html', 'b', pagina('a', { manda: { color: { classe: 'a', arquivo: '', caminho: ['.a'], seletor: '.a' } } }), est({ color: '#000000' }), { p: nu }).um, '\ufeff<style>\n.a { color: #000000; }\n</style>\n<b class="a">x</b>', 'html: regra no <style> da página, com BOM');
  // nada estranho entra no código, venha da página ou da IA
  for (const [p, v] of [['color', 'red}} onClick={x'], ['width', '10px" onload="x'], ['box-shadow', '0 0 1px red; }'], ['background-image', 'url(https://x)'], ['font-weight', '650'], ['position', 'fixed'], ['padding-left', 'auto'], ['opacity', '2']]) eq(muda(APP, app, 'p', pagina(''), est({ [p]: v })).trocas.length, 0, `recusa ${p}: ${v}`);
  // e tudo o que o painel oferece é aceito
  { const BOM = { 'font-size': '18px', 'font-weight': '600', 'line-height': '24px', 'letter-spacing': '0.5px', 'text-align': 'center', opacity: '0.8', 'box-shadow': 'none', 'background-image': 'none', 'justify-content': 'space-between', 'align-items': 'center', 'justify-items': 'center', 'flex-direction': 'column', 'border-style': 'solid', 'flex-grow': '0', 'flex-basis': 'auto' }, fora = PROPS.filter((p) => !valido(p, BOM[p] ?? (/color$/.test(p) ? '#aabbcc' : '12px'))); eq(fora, [], 'toda propriedade do painel tem um valor aceito'); eq(PROPS.filter((p) => valido(p, 'x;}') || valido(p, '12px;color:red') || valido(p, '')), [], 'e nenhuma aceita sobra'); }
  // vários gestos no mesmo elemento viram uma troca só; dois elementos com a mesma regra não brigam
  const em = lugarDe({ lido: lb, el: lb.elementos[0] }); eq(somar([{ em, ...est({ width: '1px' }) }, { em, ...est({ width: '2px', height: '3px' }) }, { em, ...txt('a', 'b') }, { em, ...txt('b', 'c') }]), [{ em, ...est({ width: '2px', height: '3px' }) }, { em, ...txt('a', 'c') }], 'soma os gestos'); eq(somar([{ em, ...txt('a', 'b') }, { em, ...txt('b', 'a') }]), [], 'texto que voltou ao que era não muda nada');
  const T = 'const A = () => <><i className="cartao" /><b className="cartao" /></>', l = ler(T, app), alvo = (i) => ({ lido: l, el: l.elementos[i], donos: [], pagina: pagina('cartao', { manda: Object.fromEntries(['padding-left', 'padding-right'].map((p) => [p, { classe: 'cartao', arquivo: 'src/index.css', folha: '/p/i.css', caminho: ['.cartao'], seletor: '.cartao' }])) }) }), a = [alvo(0), alvo(1)];
  const d = planejar([{ em: lugarDe(a[0]), ...est({ 'padding-left': '1px' }) }, { em: lugarDe(a[1]), ...est({ 'padding-left': '2px', 'padding-right': '3px' }) }], (x) => a.find((y) => lugarDe(y).coluna === x.coluna), proj); eq(resultado(CSS, 'src/index.css', d.trocas[0].edicoes), CSS.replace('padding: 12px', 'padding: 12px 3px 12px 2px'), 'dois elementos na mesma regra: uma troca só');
  eq(d.previas.filter((x) => x.pega.jeito === 'regra').map((x) => x.de), [[chaveDe(lugarDe(a[0])), chaveDe(lugarDe(a[1]))]], 'e a prévia da regra diz quais elementos pediram');
  // duas regras, um elemento em cada: a prévia de uma não se passa pela da outra (o "vale para" de cada um sai dela)
  const T2 = 'const A = () => <><i className="btn" /><b className="cartao" /></>', l2 = ler(T2, app), de = (i, c) => ({ lido: l2, el: l2.elementos[i], donos: [], pagina: pagina(c, { manda: { 'padding-left': { classe: c, arquivo: 'src/index.css', folha: '/p/i.css', caminho: [`.${c}`], seletor: `.${c}` } } }) }), a2 = [de(0, 'btn'), de(1, 'cartao')];
  const d2 = planejar([{ em: lugarDe(a2[0]), ...est({ 'padding-left': '1px' }) }, { em: lugarDe(a2[1]), ...est({ 'padding-left': '2px' }) }], (x) => a2.find((y) => lugarDe(y).coluna === x.coluna), proj);
  eq(d2.previas.filter((x) => x.pega.jeito === 'regra').map((x) => [x.pega.regra.seletor, x.de]), [['.btn', [chaveDe(lugarDe(a2[0]))]], ['.cartao', [chaveDe(lugarDe(a2[1]))]]], 'duas regras: cada prévia diz de quem é');
}

/* ---------- 7. ao acaso: muitas mudanças, o resultado certo e a volta exata ---------- */
{
  let s = Number(process.env.SEMENTE) || 42; const rnd = (k) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * k); }, um = (l) => l[rnd(l.length)];
  const RAIZ = ['p', 'px', 'py', 'pt', 'pr', 'pb', 'pl', 'm', 'mx', 'mt', 'ml', 'gap', 'gap-x', 'gap-y', 'size', 'w', 'h', 'border', 'border-x', 'border-t', 'rounded', 'rounded-t', 'rounded-tl'], val = (r, v) => (/^rounded/.test(r) ? um(['-sm', '-lg', '-[7px]', '-2xl', v === 3 ? '' : '-xs']) : /^border/.test(r) ? um(['', '-2', '-4', '-[3px]']) : `-${um(['0', '1', '2', '4', '6', '8', 'px', '[23px]', v === 4 ? '13' : '14'])}`);
  const gera = (v) => { const l = new Map(); for (let i = rnd(9); i >= 0; i--) { const c = um(['', '', 'md:', 'lg:', 'hover:']), r = um(RAIZ); l.set(c + r, c + r + val(r, v)); } return [...l.values(), ...(rnd(2) ? ['flex', 'items-center'] : [])].sort(() => rnd(3) - 1).join(' '); };
  const TODAS = GRUPOS.flatMap((g) => g.partes), rodadas = Number(process.argv[2]) || 4000; let trocou = 0;
  for (let i = 0; i < rodadas; i++) {
    const v = um([3, 4]), cls = gera(v), fim = um(['\n', '\r\n']), bom = rnd(4) ? '' : '\ufeff', tpl = rnd(3);
    const attr = tpl === 0 ? `className="${cls}"` : tpl === 1 ? `className={\`${cls} \${x ? 'a1' : 'b1'}\`}` : `className={cn('${cls}', y && 'c1')}`;
    const T = `${bom}import x from 'y'${fim}export const A = () => (${fim}  <section>${fim}    <b className="p-1">Não mexe</b>${fim}    <i ${attr} title="q">Olá</i>${fim}  </section>${fim})${fim}`, arq = 'src/A.tsx', tema = temaPadrao(v);
    // de um a quatro gestos no mesmo elemento
    let ops = [], quer = {}; const lido = ler(T, arq), el = lido.elementos.find((e) => e.tag === 'i'), pp = pinta(cls, v), a = { lido, el, donos: [], pagina: { classes: [...cls.split(' '), 'a1', 'c1'], ativas: cls.split(' ').filter((t) => !/^(lg|hover):/.test(t)), css: {}, regras: [], manda: Object.fromEntries(Object.entries(pp.quem).map(([k, t]) => [k, { classe: t }])) } };
    for (let k = rnd(4); k >= 0; k--) { const g = um(GRUPOS), x = `${um([0, 1, 2, 3, 4, 8, 12, 15, 16, 24, 33])}px`, val = Object.fromEntries((rnd(2) ? g.partes : [um(g.partes)]).map((p) => [p, x])); Object.assign(quer, val); ops.push({ em: lugarDe(a), tipo: 'estilo', valores: val }); }
    const r = planejar(ops, () => a, { tema, estilos: {}, vars: [] }), e = r.trocas.flatMap((t) => t.edicoes);
    if (r.nao.length || r.trocas.length > 1) { ok(false, `ao acaso ${i}: ficou de fora`, { cls, quer, nao: r.nao }); break; }
    const D = resultado(T, arq, e), nova = ler(D, arq).elementos.find((x) => x.tag === 'i'), cl = classesEm(ler(D, arq), atributo(nova, 'className'))[0].fichas.map((f) => f.t).join(' '); let q; try { q = pinta(cl, v).css; } catch (err) { ok(false, `ao acaso ${i}: ${err.message}`, { v, cls, cl, quer }); break; }
    const mau = TODAS.find((p) => (quer[p] !== undefined ? Math.abs((q[p] ?? NaN) - parseFloat(quer[p])) > 0.01 : q[p] !== pp.css[p])); if (mau) { ok(false, `ao acaso ${i}: ${mau}`, { v, cls, cl, quer, deu: q[mau], era: pp.css[mau] }); break; }
    // fora do atributo, nada muda; e desfazer (guardar o texto de antes) devolve os mesmos bytes
    const at = atributo(el, 'className'), resto = (t, x) => t.slice(0, x.de) + t.slice(x.ate); if (resto(T, at) !== resto(D, atributo(nova, 'className'))) { ok(false, `ao acaso ${i}: mexeu fora do lugar`, D); break; }
    const volta = e.map((x) => { const d = e.filter((y) => y.de < x.de).reduce((n2, y) => n2 + y.novo.length - (y.ate - y.de), 0); return { de: x.de + d, ate: x.de + d + x.novo.length, novo: T.slice(x.de, x.ate) }; }); if (Buffer.compare(Buffer.from(aplicar(D, volta)), Buffer.from(T))) { ok(false, `ao acaso ${i}: a volta não é igual`, D); break; } trocou++;
  }
  eq(trocou, rodadas, 'todas as rodadas ao acaso');
}

/* ---------- 8. na língua de quem usa ---------- */
{
  const e = (tag, agora = {}, x = {}) => ({ tag, tipo: '', classes: [], textos: [], filhos: 0, agora: { display: 'block', 'background-color': '#00000000', 'background-image': 'none', 'box-shadow': 'none', 'border-style': 'none', ...agora }, ...x }), nome = (...a) => quemE(e(...a)).nome;
  const caixa = { 'background-color': '#ffffff', 'padding-left': '16px', 'border-top-left-radius': '12px' };
  eq([nome('button'), nome('a'), nome('a', caixa, { textos: ['Comprar'] }), nome('div', caixa, { classes: ['btn', 'x'], textos: ['Ir'] }), nome('div', caixa, { classes: ['btn-group'], filhos: 2 })], ['Botão', 'Link', 'Botão', 'Botão', 'Cartão'], 'nome: botão de verdade e com cara de botão');
  eq([nome('h2'), nome('p'), nome('li', caixa, { filhos: 3 }), nome('li', {}, { textos: ['a'] }), nome('div', {}, { filhos: 2 }), nome('div', {}, { textos: ['oi'] }), nome('x-coisa', {}, { filhos: 1 }), nome('svg'), nome('input'), nome('input', {}, { tipo: 'checkbox' }), nome('input', {}, { tipo: 'submit' })], ['Título', 'Texto', 'Cartão', 'Item', 'Bloco', 'Texto', 'Bloco', 'Ícone', 'Campo', 'Marcador', 'Botão'], 'nome de cada coisa da tela');
  eq([abasDe(e('svg')), abasDe(e('div', { display: 'flex' }, { filhos: 2 })), abasDe(e('div', { display: 'flex' })), abasDe(e('button', caixa, { textos: ['Ir'] }))], [['medidas', 'cores'], ['medidas', 'cores', 'borda', 'sombra', 'alinhar'], ['medidas', 'cores', 'borda', 'sombra'], ['medidas', 'cores', 'texto', 'borda', 'sombra']], 'as abas são as que servem');
  eq([rapidasDe(e('button')), rapidasDe(e('h1')), rapidasDe(e('li', { ...caixa, display: 'flex' }, { filhos: 3 })), rapidasDe(e('img'))], [['dentro', 'cantos', 'fundo', 'letra'], ['tamanho', 'peso', 'letra'], ['dentro', 'vao', 'cantos', 'fundo', 'sombra'], ['medida', 'cantos', 'sombra']], 'o que aparece primeiro');
  eq([temMedida(e('span', { display: 'inline' })), temMedida(e('img', { display: 'inline' })), temMedida(e('div'))], [false, true, true], 'texto no meio da linha não tem largura');
  eq([lerNumero('12,5'), lerNumero(' 12.5px '), lerNumero('-3'), lerNumero('90%'), lerNumero('abc'), lerNumero(''), lerNumero('1e3')], [12.5, 12.5, -3, 90, null, null, null], 'número como a pessoa escreve');
  eq([dizTodos([8, 8, 8, 8]), dizTodos([8, 16, 8, 16]), dizTodos([1.5, 1.5])], ['8', '8 a 16', '1,5'], 'valores juntos');
  eq([somarTodos([14, 16], 4, 0, 99, 4), somarTodos([14, 16], -4, 0, 99, 4), somarTodos([0, 2], -4, 0, 99), somarTodos([98], 4, 0, 99)], [[16, 20], [12, 12], [0, 0], [99]], 'todos os lados juntos, caindo na conta de quatro');
  const anel = '0 0 0 2px #112233', sm = niveisDeSombra([['sm', '0 2px 3px 0 #0000001a'], ['none', 'none']]);
  eq([sm.length, sm[1].valor, niveisDeSombra(undefined).every((x) => x.valor === 'none' || valido('box-shadow', x.valor))], [5, '0 2px 3px 0 #0000001a', true], 'níveis de sombra: os do tema primeiro, e sempre num formato aceito');
  ok(valido('box-shadow', comAneis([{ x: 0, y: 4, borrao: 8, abre: 0, cor: '#00000033', dentro: false }], anel)) && comAneis([], anel).includes('2px') && comAneis([], 'none') === 'none', 'trocar a sombra não apaga o anel');
  eq([escurecer('#ff0000'), escurecer(''), fundoDe({}), fundoDe({ 'background-image': 'linear-gradient(to right, #ff0000, #00ff00)' }), fundoDe({ 'background-image': 'url(a.png)' })], ['#ad0000', '#942710', 'liso', 'degrade', 'outro'], 'o fundo: cor, degradê ou imagem');
  ok([virarDegrade({ 'background-color': '#ea580c' }, '#111111'), virarDegrade({ 'background-color': '#00000000' }, '#112233'), virarDegrade({}, '')].every((x) => valido('background-image', x)) && virarDegrade({ 'background-color': '#ea580c' }, '').includes('#ea580c'), 'o degradê novo parte da cor de agora e é sempre aceito');
  const area = { w: 800, h: 600 }, t = { w: 300, h: 320 }, tampa = (a, p) => p.x < a.x + a.w && a.x < p.x + t.w && p.y < a.y + a.h && a.y < p.y + t.h, dentro = (p) => p.x >= 10 && p.y >= 10 && p.x + t.w <= 790 && p.y + t.h <= 590;
  const casos = [{ x: 100, y: 40, w: 120, h: 40 }, { x: 100, y: 500, w: 120, h: 40 }, { x: 600, y: 300, w: 180, h: 60 }, { x: 10, y: 250, w: 100, h: 100 }, { x: 700, y: 10, w: 90, h: 40 }], l = casos.map((a) => lugarDoPainel(a, area, t)); ok(casos.every((a, i) => dentro(l[i]) && !tampa(a, l[i])), 'o painel fica perto e não tampa o elemento', l);
  eq([lugarDoPainel(casos[0], area, t), lugarDoPainel(casos[0], { w: 800, h: 700 }, t), lugarDoPainel({ x: 0, y: 0, w: 800, h: 900 }, area, t), lugarDoPainel({ x: 0, y: 0, w: 50, h: 50 }, { w: 200, h: 100 }, t)], [{ x: 234, y: 40 }, { x: 112, y: 94 }, { x: 490, y: 270 }, { x: 10, y: 10 }], 'o painel embaixo só com espaço para crescer; senão ao lado, no canto quando não cabe, e sem sair de uma área pequena');
  const cresce = { w: 300, h: 560 }, preso = (q) => ({ x: Math.min(q.x, area.w - 300 - 8), y: Math.max(8, Math.min(area.h - 560 - 8, q.y)) }); ok(casos.filter((a) => a.w < 200).every((a) => !(lugarDoPainel(a, area, t).x < a.x + a.w && lugarDoPainel(a, area, t).x + 300 > a.x) || a.y > 200), 'um painel ao lado cresce sem tampar o elemento', casos.map((a) => preso(lugarDoPainel(a, area, cresce))));
  const L = '    <button className="rounded-lg px-6 py-2 text-sm font-medium bg-orange-600 text-white">', d = dobrar(L, 40), junto = (t, x) => x.map((y) => t.slice(y.de, y.ate)).join('') === t && x.every((y, i) => !i || y.de === x[i - 1].ate);
  ok(junto(L, d) && d.length === 3 && d.every((x) => x.ate - x.de + x.recuo <= 41) && d[0].recuo === 0 && d[1].recuo === 6 && L[d[1].de - 1] === ' ', 'linha comprida dobra no espaço, com recuo', d.map((x) => L.slice(x.de, x.ate)));
  eq([dobrar('', 40), dobrar('  oi', 40), dobrar('a'.repeat(50), 20).map((x) => x.ate - x.de)], [[{ de: 0, ate: 0, recuo: 0 }], [{ de: 0, ate: 4, recuo: 0 }], [20, 18, 12]], 'linha curta fica inteira, e palavra sem espaço quebra onde dá');
  { let bom = true; for (let i = 0; i < 400; i++) { const t = Array.from({ length: Math.floor(Math.random() * 260) }, () => 'ab c\t-"'[Math.floor(Math.random() * 7)]).join(''), c = 16 + Math.floor(Math.random() * 60); bom &&= junto(t, dobrar(t, c)); } ok(bom, 'dobrar não perde nem repete letra'); }
  const V = '\u001b[32m  VITE v8.0.1\u001b[39m  ready in 312 ms\r\n\r\n  \u001b[32m➜\u001b[39m  \u001b[1mLocal\u001b[22m:   \u001b[36mhttp://localhost:\u001b[1m5174\u001b[22m/\u001b[39m\r\n  ➜  Network: use --host to expose\r\n';
  eq([enderecoDe(V, 5173), enderecoDe(`Port 5173 is in use\n${V}`, 5173), enderecoDe('   ▲ Next.js 16\n   - Local:        http://localhost:3000\n   - Network:      http://192.168.0.5:3000'), enderecoDe('│   - Local:    http://localhost:3000        │'), enderecoDe('Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C)'), enderecoDe('nada ainda')], ['http://localhost:5174/', 'http://localhost:5174/', 'http://localhost:3000/', 'http://localhost:3000/', 'http://localhost:8000/', ''], 'endereço que o servidor conta');
  eq([enderecoDe('[web] Local: http://localhost:5173/app/\n[api] API em http://localhost:3333', 0), enderecoDe('Local: http://localhost:5173/\n(depois) Local: http://localhost:5175/', 0), enderecoDe('Local: http://localhost:5199/\nLocal: http://localhost:5173/', 5199)], ['http://localhost:5173/app/', 'http://localhost:5175/', 'http://localhost:5199/'], 'endereço: a tela antes da API, a porta esperada, a última vez');
  eq([enderecoLocal('5173'), enderecoLocal('localhost:3000/loja'), enderecoLocal('https://site.com'), enderecoLocal('  ')], ['http://localhost:5173/', 'http://localhost:3000/loja', '', ''], 'endereço digitado: só deste computador');
}
/* ---------- de que pasta é o arquivo que a página está rodando ---------- */
{
  const APP = 'export function App() {\n  return <main className="p-4"><h1>Loja da obra</h1><p>Entrega em dois dias</p></main>\n}\n', disco = { 'src/App.tsx': APP, 'src/lib/cn.ts': 'export const cn = 1' };
  const io = (root, daPasta) => ({ root, ler: async (a) => (disco[a] ? { texto: disco[a], mtime: 1 } : null), buscar: async (t) => Object.keys(disco).filter((x) => x.includes(t)).map((arquivo) => ({ arquivo, linha: 0 })), gravar: async () => ({ mtime: 1 }), ...(daPasta ? { daPasta } : {}) });
  const onde = async (root, caminho, daPasta, conteudo) => new Localizador(io(root, daPasta), async () => null).noProjeto(caminho, true, conteudo), nunca = async () => { throw new Error('não precisava perguntar'); };
  eq(await onde('/p/loja', '/p/loja/src/App.tsx', nunca), 'src/App.tsx', 'dentro da pasta: nem pergunta'); eq(await onde('/atalho/loja', '/disco2/loja/src/App.tsx', async () => 'src/App.tsx'), 'src/App.tsx', 'pasta aberta por um atalho: o app sabe que é a mesma');
  eq(await onde('/p/loja', '/p/outra/src/App.tsx', async () => ''), 'outra-pasta', 'arquivo com o mesmo nome em outra pasta é de outro projeto'); eq(await onde('frota:abc12', '/p/loja/src/App.tsx', async () => ''), 'outra-pasta', 'na cópia de um agente também'); eq(await onde('frota:abc12', '/dados/copias/abc12/src/App.tsx', async () => 'src/App.tsx'), 'src/App.tsx', 'e a cópia é reconhecida');
  eq([await onde('/p/loja', '/app/src/App.tsx', async () => null, APP), await onde('/p/loja', '/app/src/App.tsx', async () => null, 'import x from "y"\nexport default function Painel() { return <ul><li>Outra coisa</li></ul> }')], ['src/App.tsx', null], 'servidor num contêiner: vale o fim do caminho, se o texto for o mesmo'); eq(await onde('C:\\Users\\ana\\loja', 'c:/users/ana/loja/src/App.tsx', nunca), 'src/App.tsx', 'no Windows, maiúscula e barra não mudam a pasta');
}

/* ---------- 9. o que a revisão independente achou no caminho de escrita ---------- */
/* o arquivo mudou por baixo: o mesmo elemento nas duas versões, nunca só pela posição */
{
  /** O elemento de `antes` que tem este trecho (ou o de número tal), achado em `depois`: a linha e a abertura dele. */
  const mesmo = (antes, depois, qual, nosso) => { const v = ler(antes, 'src/L.tsx?antes.tsx'), d = ler(depois, 'src/L.tsx'), e = mesmoElemento(v, typeof qual === 'number' ? qual : v.elementos.findLastIndex((x) => antes.slice(x.de, x.ate).includes(qual)), d, nosso); return e ? `${linhaDe(depois, e.de)} ${depois.slice(e.de, e.abreAte)}` : null; };
  const lista = (...l) => `export const L = () => (\n  <ul>\n${l.map((x) => `    ${x}\n`).join('')}  </ul>\n)\n`, li = (t, c) => `<li${c ? ` className="${c}"` : ''}>${t}</li>`, C = li('Cimento', 'p-2'), A = li('Areia', 'p-4 font-bold'), B = li('Brita', 'p-6'), V1 = lista(C, A, B), C3 = li('Cimento', 'p-3');
  eq(mesmo(V1, lista(A, C, B), 'Cimento'), '4 <li className="p-2">', 'trocaram a ordem das linhas: a mudança acompanha o Cimento'); eq(mesmo(V1, lista(A, C3, B), 'Cimento'), null, 'trocaram a ordem e mexeram nele: perdeu o lugar');
  eq(['Cimento', 'Areia', 'Brita'].map((x) => mesmo(V1, lista(A, B, li('Cal', 'p-8')), x)), [null, '3 <li className="p-4 font-bold">', '4 <li className="p-6">'], 'apagaram um e criaram outro no fim: o apagado não vira o vizinho');
  eq(mesmo(lista(li('Um'), li('Dois'), li('Três')), lista(li('Dois'), li('Um'), li('Três')), 'Um'), '4 <li>', 'aberturas iguais não bastam: vale o elemento inteiro'); eq(mesmo(V1, lista(li('Cal', 'p-8'), C, A, B), 'Cimento'), '4 <li className="p-2">', 'entrou uma linha antes: ele desce junto');
  eq([mesmo(V1, lista(C3, A, B), 'Cimento'), mesmo(V1, lista('<p className="p-2">Cimento</p>', A, B), 'Cimento')], ['3 <li className="p-3">', null], 'só ele mudou, no mesmo lugar: é ele, se a tag for a mesma');
  eq([mesmo(V1, lista(C3, A, li('Brita', 'p-7')), 'Cimento'), mesmo(V1, lista(C3, A, li('Brita', 'p-7')), 'Cimento', true)], [null, '3 <li className="p-3">'], 'ele e mais um mudaram: só vale a posição quando fomos nós que gravamos');
  eq([mesmo(V1, lista(A, C, B), 'Cimento', true), mesmo(V1, lista(C, A), 'Cimento', true)], ['3 <li className="p-4 font-bold">', null], 'o nosso gravar não muda a ordem nem a quantidade');
  const cartao = (x) => `export const K = () => (\n  <div className="cartao">\n    <h2>Um</h2>\n${x}  </div>\n)\n`; eq([mesmo(cartao(''), cartao('    <p>novo</p>\n'), 'cartao'), mesmo(cartao(''), cartao('    <p>novo</p>\n'), 'Um')], ['2 <div className="cartao">', '3 <h2>'], 'ganhou um filho: o cartão e o título continuam achados');
  const P = '<i className="ponto" />'; eq([mesmo(lista(P, P), lista(li('novo'), P, P), 2), mesmo(lista(P, P), lista(P, P, P), 2), mesmo(lista(P, P, B), lista(P, B), 1)], ['5 <i className="ponto" />', '4 <i className="ponto" />', '3 <i className="ponto" />'], 'iguais entre si: o segundo continua o segundo, e o que ficou antes da mudança fica onde estava');
  eq(['Cimento', '<ul>'].map((x) => mesmo(V1, `export const L = () => (\n  <div>\n    <ul>\n      ${C}\n      ${A}\n      ${B}\n    </ul>\n  </div>\n)\n`, x)), ['4 <li className="p-2">', '3 <ul>'], 'embrulharam a lista e mudaram o recuo: inteiro como estava, é ele');
  eq([mesmo(V1, V1, 'Areia'), mesmo(V1, lista(C, A, B), 9)], ['4 <li className="p-4 font-bold">', null], 'nada mudou, e um número que não existe');
}
/* a classe que manda pode cuidar de mais coisas (text-3xl, border, btn de um plugin): ela fica, e a nova entra ao lado */
{
  /** As classes depois da troca, e as que a prévia tira. */
  const fica = (classes, manda, valores, v = 4) => { const l = classes.split(' ').map((t) => ({ era: t, fica: [t] })), r = trocasPara(valores, { tema: temaPadrao(v), manda, ativas: classes.split(' '), css: {} }), fim = []; for (const t of r.trocas) { const x = l.find((y) => y.era === (t.sai ?? t.depois)); if (t.sai) x.fica[0] = t.entra ?? ''; else if (t.depois) x.fica.push(t.entra); else fim.push(t.entra); } return [[...l.flatMap((x) => x.fica), ...fim].filter(Boolean).join(' '), r.tirar.join(' ')]; };
  const titulo = { 'font-size': 'text-3xl', 'line-height': 'text-3xl', 'font-weight': 'font-bold' }, btn = { 'font-size': 'btn', 'line-height': 'btn', 'font-weight': 'btn', 'background-color': 'btn-primary', color: 'btn-primary', opacity: 'btn', 'text-align': 'btn', 'letter-spacing': 'btn', 'border-color': 'btn', 'justify-content': 'btn', 'flex-direction': 'btn' };
  eq(fica('text-3xl font-bold', titulo, { 'line-height': '40px' }), ['text-3xl leading-10 font-bold', ''], 'a altura da linha vinha do text-3xl: o tamanho do título fica');
  eq(fica('md:text-lg', { 'font-size': 'md:text-lg', 'line-height': 'md:text-lg' }, { 'line-height': '1.5' }, 3), ['md:text-lg md:leading-normal', ''], 'e a classe nova vale na mesma largura de tela'); eq(fica('text-sm/6', { 'font-size': 'text-sm/6', 'line-height': 'text-sm/6' }, { 'line-height': '30px' }), ['text-sm/6 leading-[30px]', ''], 'tamanho com altura junto: muda só a altura');
  eq(fica('btn btn-primary', btn, { 'font-size': '18px' }), ['btn text-lg btn-primary', ''], 'classe de um plugin manda no tamanho do texto: ela fica'); eq(fica('btn btn-primary', btn, { 'background-color': '#000000', color: '#ffffff' }), ['btn btn-primary text-white bg-black', ''], 'e na cor também');
  eq(fica('btn btn-primary', btn, { 'font-weight': '700', opacity: '0.5', 'text-align': 'center', 'letter-spacing': '0.4px', 'border-color': '#000000', 'justify-content': 'center', 'flex-direction': 'column' }), ['btn font-bold tracking-wide text-center border-black opacity-50 justify-center flex-col btn-primary', ''], 'nenhuma propriedade arranca a classe de outra família');
  eq(fica('border p-2', { 'border-style': 'border', ...Object.fromEntries(Q.map((q) => [`border-${q}-width`, 'border'])) }, { 'border-style': 'dashed' }), ['border border-dashed p-2', ''], 'o border do Tailwind 4 manda no estilo da borda: a largura fica');
  eq(fica('grid place-items-center', { 'align-items': 'place-items-center', 'justify-items': 'place-items-center' }, { 'align-items': 'flex-start' }), ['grid place-items-center items-start', ''], 'place-items manda em dois alinhamentos: muda só o pedido'); eq(fica('grid place-items-center', { 'align-items': 'place-items-center', 'justify-items': 'place-items-center' }, { 'justify-items': 'end' }), ['grid place-items-center justify-items-end', ''], 'e o outro também');
  { const T = 'export const A = () => <h1 className="text-3xl font-bold">Oi</h1>\n', r = muda(T, 'src/A.tsx', 'h1', pagina('text-3xl font-bold', { manda: Object.fromEntries(Object.entries(titulo).map(([k, classe]) => [k, { classe }])) }), est({ 'line-height': '40px' })); eq([r.um, r.previas[0]?.tirar, r.previas[0]?.pega.tem], [T.replace('text-3xl', 'text-3xl leading-10'), [], ['text-3xl']], 'no código, a classe nova entra depois da que manda, e a prévia não tira nada'); }
  // da mesma família, continua trocando no lugar
  eq(fica('leading-6 text-sm font-bold text-white/50 bg-red-500 border-solid items-center', { 'line-height': 'leading-6', 'font-size': 'text-sm', 'font-weight': 'font-bold', color: 'text-white/50', 'background-color': 'bg-red-500', 'border-style': 'border-solid', 'align-items': 'items-center' }, { 'line-height': '28px', 'font-size': '18px', 'font-weight': '500', color: '#000000', 'background-color': '#ffffff', 'border-style': 'dotted', 'align-items': 'flex-end' }), ['leading-7 text-lg font-medium text-black bg-white border-dotted items-end', 'font-bold leading-6 text-white/50 bg-red-500 border-solid items-center text-sm'], 'classe da mesma família troca no lugar, e a prévia tira a antiga');
}
/* atributo novo só entra onde cabe um: depois do nome da tag tem de vir espaço, barra ou o fim da abertura */
{
  const semJeito = 'Este elemento está escrito de um jeito que o trama não sabe mudar sozinho.', nu = { ...proj, tema: null }, recusa = (r) => [r.trocas.length, r.nao.map((x) => x.motivo)];
  const G = 'const a = <Caixa<Item> itens={l} />\n', G2 = 'const a = <Caixa<Item> className="p-4" itens={l} />\n', G3 = 'const a = <Caixa<Mapa<string, number>> itens={l}>Itens</Caixa>\n';
  eq(recusa(muda(G, 'src/G.tsx', 'Caixa', pagina(''), est(lado('padding', null, null, null, 24)))), [0, [semJeito]], 'componente com tipo entre < e >: a classe não entra no meio do nome'); eq(recusa(muda(G, 'src/G.tsx', 'Caixa', pagina(''), est({ width: '80px' }), { p: nu })), [0, [semJeito]], 'nem o estilo');
  eq(recusa(muda(G2, 'src/G.tsx', 'Caixa', pagina('p-4'), est({ 'font-weight': '700' }))), [0, [semJeito]], 'e não nasce uma segunda className quando a primeira ficou escondida atrás do tipo'); eq(recusa(muda(G3, 'src/G.tsx', 'Caixa', pagina(''), est({ opacity: '0.5' }), { p: nu })), [0, [semJeito]], 'tipo dentro de tipo também');
  eq([muda('const a = <i/>\n', 'src/G.tsx', 'i', pagina(''), est({ 'font-weight': '700' })).um, muda('const a = <i\n  id="x" />\n', 'src/G.tsx', 'i', pagina(''), est({ opacity: '0.5' }), { p: nu }).um, muda('<p>a</p>', 'index.html', 'p', pagina(''), est({ opacity: '0.5' }), { p: nu }).um], ['const a = <i className="font-bold"/>\n', 'const a = <i style={{ opacity: 0.5 }}\n  id="x" />\n', '<p style="opacity: 0.5">a</p>'], 'depois do nome com barra, quebra de linha ou fim da abertura, entra normalmente');
}
/* Svelte, Astro e Vue: uma seta dentro de { } fecha a abertura antes da hora para o leitor, e o que vem depois some */
{
  const SV = '<script>\n  let n = 0\n</script>\n\n<div on:click={() => n++} class="card p-4">\n  <span>total</span>\n</div>\n', AS = '---\nconst n = 2\n---\n<p class={n > 1 ? "a" : "b"} id="x">oi</p>\n', nu = { ...proj, tema: null }, recusa = (r) => [r.trocas.length, r.nao.map((x) => x.motivo)];
  eq(ler(SV, 'src/App.svelte').elementos.map((e) => [e.tag, e.espalha]), [['script', false], ['div', true], ['span', false]], 'abertura com { sem o } dela: o elemento pode trazer classe e estilo que o leitor não viu');
  eq(recusa(muda(SV, 'src/App.svelte', 'div', pagina('card p-4'), est({ 'margin-top': '16px' }))), [0, ['A classe deste elemento é montada enquanto o projeto roda.']], 'não nasce uma segunda class antes da que já existe'); eq(recusa(muda(SV, 'src/App.svelte', 'div', pagina('card p-4'), est({ opacity: '0.5' }), { p: nu })), [0, ['O estilo deste elemento é montado enquanto o projeto roda.']], 'nem um style no meio da abertura');
  eq(recusa(muda(AS, 'src/pages/index.astro', 'p', pagina('a'), est({ 'font-weight': '700' }))), [0, ['A classe deste elemento é montada enquanto o projeto roda.']], 'no Astro, a comparação dentro das chaves fecha a abertura do mesmo jeito');
  eq([muda('<p title={nome} id="x">oi</p>\n', 'src/A.svelte', 'p', pagina(''), est({ 'font-weight': '700' })).um, muda('<p :title="{ a: 1 }.a" v-if="n > 1">oi</p>\n', 'src/A.vue', 'p', pagina(''), est({ 'font-weight': '700' })).um, muda('<p title="a { b">oi</p>\n', 'src/A.vue', 'p', pagina(''), est({ 'font-weight': '700' })).um], ['<p class="font-bold" title={nome} id="x">oi</p>\n', '<p class="font-bold" :title="{ a: 1 }.a" v-if="n > 1">oi</p>\n', '<p class="font-bold" title="a { b">oi</p>\n'], 'com as chaves fechadas, ou dentro de aspas, a abertura foi lida inteira e a classe entra');
}
/* classe nova nunca entra colada em outra coisa, nem num valor sem aspas */
{
  const pad = Object.fromEntries(Q.map((q) => [`padding-${q}`, { classe: 'p-4' }])), peso = est({ 'font-weight': '700' }), montada = 'A classe deste elemento é montada enquanto o projeto roda.', recusa = (r) => [r.trocas.length, r.nao.map((x) => x.motivo)];
  eq(muda('<!doctype html><body><p class=a>x</p></body>', 'index.html', 'p', pagina('a'), peso).um, '<!doctype html><body><p class="a font-bold">x</p></body>', 'class=a sem aspas: com a segunda classe, o valor ganha aspas');
  eq([muda('<p class=p-4 id=b>x</p>', 'index.html', 'p', pagina('p-4', { manda: pad }), est(lado('padding', null, null, null, 24))).um, muda('<p class=p-4>x</p>', 'index.html', 'p', pagina('p-4', { manda: pad }), est(lado('padding', 24, 32, 24, 32))).um, muda('<p class=p-4>x</p>', 'index.html', 'p', pagina('p-4', { manda: pad }), est(lado('padding', 24, 24, 24, 24))).um], ['<p class="p-4 pl-6" id=b>x</p>', '<p class="px-8 py-6">x</p>', '<p class=p-6>x</p>'], 'classe ao lado ou uma virando duas pedem aspas; uma no lugar de outra, não');
  eq([recusa(muda('<p class={nome}>x</p>\n', 'src/A.svelte', 'p', pagina(''), peso)), recusa(muda('<p class={nome} id="x">x</p>\n', 'src/a.astro', 'p', pagina(''), peso))], [[0, [montada]], [0, [montada]]], 'class={nome} do Svelte e do Astro: quem monta é o projeto');
  eq([muda('<p class="{nome}">x</p>\n', 'src/A.svelte', 'p', pagina(''), peso).um, muda('<p class="{a ? \'on\' : \'\'}">x</p>\n', 'src/A.svelte', 'p', pagina(''), peso).um, muda('<p class="">x</p>\n', 'src/A.svelte', 'p', pagina(''), peso).um], ['<p class="font-bold {nome}">x</p>\n', '<p class="font-bold {a ? \'on\' : \'\'}">x</p>\n', '<p class="font-bold">x</p>\n'], 'pedaço vazio antes de {nome}: a classe nova leva um espaço');
  eq([muda('const a = <i className={`${base}`} />\n', 'src/A.tsx', 'i', pagina(''), peso).um, muda("const a = <i className={base + ''} />\n", 'src/A.tsx', 'i', pagina(''), peso).um, muda("const a = <i className={cn('', x)} />\n", 'src/A.tsx', 'i', pagina(''), peso).um], ['const a = <i className={`font-bold ${base}`} />\n', "const a = <i className={base + ' font-bold'} />\n", "const a = <i className={cn('font-bold', x)} />\n"], 'no JSX também: colada numa variável, leva o espaço do lado dela');
}
/* estilo no próprio elemento, em JSX: só troca número e texto escritos ali, e a altura da linha em px não vira multiplicador */
{
  const nu = { ...proj, tema: null }, montado = 'O estilo deste elemento é montado enquanto o projeto roda.', E = (x) => `const a = <i style={{ ${x} }} />\n`, mexe = (x, v) => { const r = muda(E(x), 'src/E.tsx', 'i', pagina(''), est(v), { p: nu }); return r.um ?? r.nao.map((y) => y.motivo); };
  eq([mexe('marginLeft: -recuo', { 'margin-left': '12px' }), mexe('opacity: +forca', { opacity: '0.5' }), mexe('width: !aberto', { width: '80px' }), mexe('width: typeof x', { width: '80px' }), mexe('marginLeft: -recuo, opacity: +forca, width: !aberto', { 'margin-left': '12px', opacity: '0.5', width: '80px' })], [[montado], [montado], [montado], [montado], [montado]], 'sinal na frente de uma variável é conta do projeto: não vira número');
  eq([mexe('marginLeft: -8', { 'margin-left': '12px' }), mexe('marginLeft: - 8', { 'margin-left': '-16px' }), mexe('opacity: +0.5', { opacity: '0.8' })], [E('marginLeft: 12'), E('marginLeft: -16'), E('opacity: 0.8')], 'número escrito com sinal continua trocando');
  eq([muda('const a = <i />\n', 'src/E.tsx', 'i', pagina(''), est({ 'line-height': '30px' }), { p: nu }).um, mexe('color: "red"', { 'line-height': '30px' }), mexe('lineHeight: 1.5', { 'line-height': '30px' }), mexe("lineHeight: '20px'", { 'line-height': '30px' })], ["const a = <i style={{ lineHeight: '30px' }} />\n", E('color: "red", lineHeight: "30px"'), E("lineHeight: '30px'"), E("lineHeight: '30px'")], 'altura da linha em px vai entre aspas: solta, o React leria 30 vezes o tamanho da letra');
  eq([mexe("lineHeight: '20px'", { 'line-height': '1.5' }), mexe('lineHeight: 30', { 'line-height': '1.5' }), mexe('fontSize: 16, opacity: 1', { 'font-size': '18px', opacity: '0.5', 'font-weight': '700', 'letter-spacing': '0.05em' })], [E('lineHeight: 1.5'), E('lineHeight: 1.5'), E("fontSize: 18, opacity: 0.5, fontWeight: 700, letterSpacing: '0.05em'")], 'sem unidade continua número, e o que é medida continua em px');
  // flex escrito numa linha só: a parte muda ali mesmo. Parte solta ao lado do atalho deixa o React perdido quando ela sai (ele tira o crescer e o atalho não volta)
  const proprio = { width: '120px', 'flex-grow': '0', 'flex-basis': 'auto' };
  eq([mexe('flex: 1', proprio), mexe("flex: '2 1 0%', color: 'red'", { 'flex-grow': '0' }), mexe('flex: "auto"', proprio), mexe('flexGrow: 2, flex: 1', proprio)], [E("flex: '0 1 auto', width: 120"), E("flex: '0 1 0%', color: 'red'"), E('flex: "0 1 auto", width: 120'), E("flexGrow: 2, flex: '0 1 auto', width: 120")], 'flex numa linha só, no style do React: troca a parte dentro dele');
  eq([mexe('flex: 1, flexGrow: 2', { 'flex-grow': '0' }), mexe('flex: 1, flexBasis: 80', proprio), mexe("flex: '0 1 auto'", proprio)], [E('flex: 1, flexGrow: 0'), E("flex: '0 1 0%', flexBasis: 'auto', width: 120"), E("flex: '0 1 auto', width: 120")], 'parte escrita depois do atalho muda nela mesma, e o que já está certo fica');
  eq([mexe('flex: cresce', proprio), mexe('flex: 1, ...resto', { 'flex-grow': '0' }), mexe("flex: 'var(--f)'", { 'flex-grow': '0' })], [E("flex: cresce, width: 120, flexGrow: 0, flexBasis: 'auto'"), E('flex: 1, ...resto, flexGrow: 0'), E("flex: 'var(--f)', flexGrow: 0")], 'atalho que só o projeto sabe, ou com mais coisa chegando depois: a parte entra no fim, onde vence');
  eq(muda('<p style="flex: 1; color: red">a</p>', 'index.html', 'p', pagina(''), est(proprio), { p: nu }).um, '<p style="flex: 0 1 auto; color: red; width: 120px">a</p>', 'e no style de uma página, o mesmo');
}
/* seletor: .Card e .card são classes diferentes. Só a tag, o :hover e o @media não ligam para maiúsculas */
{
  const m = (t, cam, val, arq = 'src/a.css') => { const l = ler(t, arq), b = acharRegra(l, cam); return b ? resultado(t, arq, mudarBloco(t, b, val)) : null; }, cor = { color: '#ff0000' };
  const DUAS = '.Card { padding: 8px; }\n.card { padding: 4px; }\n', IDS = '#Topo { color: #111111; }\n#topo { color: #222222; }\n', ATR = '.card[data-x="A"] { color: #111111; }\n.card[data-x="a"] { color: #222222; }\n';
  eq([m(DUAS, ['.Card'], lado('padding', null, null, null, 24)), m(DUAS, ['.card'], lado('padding', null, null, null, 24))], [DUAS.replace('padding: 8px', 'padding: 8px 8px 8px 24px'), DUAS.replace('padding: 4px', 'padding: 4px 4px 4px 24px')], '.Card e .card no mesmo arquivo: muda a que a página disse');
  eq([m(IDS, ['#Topo'], cor), m(ATR, ['.card[data-x="A"]'], cor)], [IDS.replace('#111111', '#ff0000'), ATR.replace('#111111', '#ff0000')], 'id e valor de atributo também diferem pela caixa');
  eq([m('.card { color: #111111; }\n', ['.Card'], cor), m('.b_card__x1Y2z { color: #111111; }\n.card { color: #222222; }\n', ['.B_Card__x1Y2z'], cor, 'src/B.module.css')], [null, null], 'classe que só muda na caixa não serve no lugar da outra');
  const TAG = 'DIV.Card:HOVER > P { color: #111111; }\n@MEDIA (MAX-WIDTH: 480px) {\n  A.Card { color: #222222; }\n}\n';
  eq([m(TAG, ['div.Card:hover > p'], cor), m(TAG, ['@media (max-width: 480px)', 'a.Card'], cor), m(TAG, ['div.card:hover > p'], cor)], [TAG.replace('#111111', '#ff0000'), TAG.replace('#222222', '#ff0000'), null], 'tag, :hover e @media escritos em maiúsculas são achados, e a classe continua exata');
  eq([m('DIV.a { color: #111111; }\ndiv.a { color: #222222; }\n', ['div.a'], cor), m('DIV.a { color: #111111; }\nDiv.a { color: #222222; }\n', ['div.a'], cor)], ['DIV.a { color: #111111; }\ndiv.a { color: #ff0000; }\n', null], 'a que está escrita igual ganha, e duas que só diferem na caixa da tag não viram palpite');
  // a regra é só deste elemento? O nome da classe conta com a caixa
  const F = '.Botao { padding: 10px 20px; }\n.botao { color: #fff; }\n', pf = { tema: null, vars: [], estilos: { 'a.css': ler(F, 'a.css') } }, rg = (c) => ({ arquivo: 'a.css', folha: 'a.css', caminho: [`.${c}`], seletor: `.${c}` });
  eq([muda('<b class="Botao">x</b>', 'index.html', 'b', pagina('Botao', { regras: [rg('Botao')] }), est({ opacity: '0.5' }), { p: pf }).out, muda('<b class="Botao">x</b>', 'index.html', 'b', pagina('Botao', { regras: [rg('botao')] }), est({ opacity: '0.5' }), { p: pf }).out], [{ 'a.css': F.replace('padding: 10px 20px;', 'padding: 10px 20px; opacity: 0.5;') }, { 'index.html': '<b style="opacity: 0.5" class="Botao">x</b>' }], 'propriedade nova vai para a regra da classe do elemento, não para a de nome parecido');
}
/* quantas vezes o projeto usa um componente: o número só é afirmado quando todo <Nome> vem do arquivo dele, pelo nome dele */
{
  const tem = (x, t) => x.toLowerCase().includes(t.toLowerCase()), usos = (disco, nome, arquivo, cheia = false) => new Localizador({ root: '/p/loja', ler: async (f) => (disco[f] === undefined ? null : { texto: disco[f], mtime: 1 }), buscar: async (t) => [...Object.keys(disco).filter((f) => tem(f, t) || tem(disco[f], t)).map((arquivo) => ({ arquivo, linha: 1 })), ...(cheia ? Array.from({ length: 118 }, () => ({ arquivo: 'src/nada.tsx', linha: 1 })) : [])], gravar: async () => ({ mtime: 1 }) }, async () => null).usos(nome, arquivo);
  const C = 'src/components/Botao.tsx', B = 'export function Botao({ children }) { return <button className="px-4">{children}</button> }\n', HOME = "import { Botao } from './components/Botao'\nexport const Home = () => <Botao>Comprar</Botao>\n";
  const LOJA = { [C]: `${B}Botao.displayName = 'Botao'\nexport type P = Parameters<typeof Botao>[0]\nexport const Dupla = () => <div><Botao>a</Botao><Botao>b</Botao></div>\n`, 'src/Home.tsx': HOME, 'src/telas/Carrinho.tsx': "import { useState } from 'react'\nimport { Botao } from '@/components/Botao'\nexport const Carrinho = () => <div><Botao>Pagar</Botao><Botao>Voltar</Botao></div>\n", 'src/telas/Conta.tsx': "import { Dupla, Botao } from '../components/Botao.tsx'\nconst botao = 1\nexport const Conta = () => <BotaoGrande><Botao /></BotaoGrande>\n", 'src/Botao.test.tsx': "import { Botao as B } from './components/Botao'\ntest('x', () => render(<B />))\n", 'src/index.css': '.Botao { color: red }\n', 'README.md': 'O Botao fica em src/components.\n' };
  eq([await usos(LOJA, 'Botao', C), await usos(LOJA, 'Botao'), await usos(LOJA, 'Botao', C, true), await usos(LOJA, 'botao', C)], [{ quantos: 6, certo: true }, { quantos: 6, certo: false }, { quantos: 6, certo: false }, { quantos: 0, certo: false }], 'importado pelo nome, de perto e pelo @/: afirma o número. Sem o arquivo dele, ou com a busca cortada, não afirma');
  const U = 'src/components/ui/button.tsx', ANTIGA = { [U]: "import * as React from 'react'\nexport interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {}\nexport const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, ...props }, ref) => (\n  <button className={className} ref={ref} {...props} />\n))\nButton.displayName = 'Button'\n", 'src/App.tsx': "import { Button } from '@/components/ui/button'\nexport default function App() { return <main><Button size=\"sm\">Sair</Button><Button>Nova</Button><button>x</button></main> }\n" };
  eq(await usos(ANTIGA, 'Button', U), { quantos: 2, certo: true }, 'forwardRef escrito na própria declaração e displayName não são dúvida');
  const com = (mais, base = B) => usos({ [C]: base, 'src/Home.tsx': HOME, ...mais }, 'Botao', C), certos = async (l) => (await Promise.all(l)).map((x) => `${x.quantos}${x.certo ? '' : '?'}`);
  eq(await certos([com({}), com({}, B.replace('export function', 'export default function')), com({}, `${B.replace('export ', '')}export default Botao\n`), com({}, `${B.replace('export ', '')}export { Botao as default }\n`), com({}, `${B}export default memo(Botao)\n`)]), ['1', '1?', '1?', '1?', '1?'], 'exportado por padrão: quem importa dá o nome que quiser, e o número não é afirmado');
  eq(await certos([com({}, `${B.replace('export ', '')}export { Botao as Button }\n`), com({}, `${B}export const Rapido = memo(Botao)\n`), com({}, `${B}export const Bonito = styled(Botao)\`color: red\`\n`), com({ 'src/Rotas.tsx': "import { Botao } from './components/Botao'\nexport const R = () => <Rota component={Botao} />\n" }), com({ 'src/lista.ts': "import { Botao } from './components/Botao'\nexport const pecas = [Botao]\n" }), com({ 'src/kit.ts': "import { Botao } from './components/Botao'\nexport const UI = { Botao }\n" })]), ['1?', '1?', '1?', '1?', '1?', '1?'], 'sai com outro nome, é passado a uma função ou anda como valor: não afirma');
  eq(await certos([com({ 'src/A.tsx': "import { Botao as B } from './components/Botao'\nexport const A = () => <B />\n" }), com({ 'src/A.tsx': "import * as UI from './components/Botao'\nexport const A = () => <UI.Botao />\n" }), com({ 'src/components/index.ts': "export * from './Botao'\n" }), com({ 'src/components/index.ts': "export { Botao } from './Botao'\n", 'src/A.tsx': "import { Botao } from './components'\nexport const A = () => <Botao />\n" }), com({ 'src/A.tsx': "const Botao = lazy(() => import('./components/Botao'))\nexport const A = () => <Botao />\n" }), com({ 'src/a.js': "const { Botao } = require('./components/Botao')\n" })]), ['1?', '1?', '1?', '2?', '2?', '1?'], 'importado com outro nome, por um objeto, repassado por outro arquivo ou carregado depois: não afirma');
  eq(await certos([com({ 'src/A.tsx': "import { Botao } from 'kit-de-fora'\nexport const A = () => <Botao />\n" }), com({ 'src/A.tsx': "import { Botao } from '@ui/Botao'\nexport const A = () => <Botao />\n" }), com({ 'src/A.tsx': "function Botao() { return <a /> }\nexport const A = () => <Botao />\n" }), com({ 'src/A.tsx': 'export const A = () => <Botao />\n' }), com({ 'src/pages/a.astro': "---\nimport { Botao } from '../components/Botao'\n---\n<Botao client:load />\n" })]), ['2?', '2?', '2?', '2?', '2?'], 'outro componente com o mesmo nome, apelido que só a configuração conhece, ou tag sem import: não afirma');
  const DOIS = { 'src/loja/Cartao.tsx': 'export function Cartao() { return <div className="p-4">loja</div> }\n', 'src/admin/Cartao.tsx': 'export function Cartao() { return <div className="p-2">admin</div> }\n', 'src/loja/Home.tsx': "import { Cartao } from './Cartao'\nexport const Home = () => <Cartao />\n", 'src/admin/Painel.tsx': "import { Cartao } from './Cartao'\nexport const Painel = () => <div><Cartao /><Cartao /><Cartao /><Cartao /></div>\n" };
  eq([await usos(DOIS, 'Cartao', 'src/loja/Cartao.tsx'), await usos(DOIS, 'Cartao', 'src/admin/Cartao.tsx'), await usos({ ...DOIS, 'src/admin/Cartao.tsx': 'export const x = 1\n', 'src/admin/Painel.tsx': 'export const Painel = () => <div />\n' }, 'Cartao', 'src/loja/Cartao.tsx')], [{ quantos: 5, certo: false }, { quantos: 5, certo: false }, { quantos: 1, certo: true }], 'dois componentes com o mesmo nome: os 5 não são de nenhum dos dois');
}
console.log(erros.length ? `\nFALHOU em ${erros.length} de ${n}` : `telas-dados: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
