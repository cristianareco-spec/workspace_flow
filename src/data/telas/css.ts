/** Estilo escrito em arquivo de estilos ou no próprio elemento (0.42): acha a regra e troca só o valor que mudou. */
import type { SyntaxNode } from '@lezer/common';
import { ler, type Atributo, type Edicao, type Lido } from './codigo.ts';
import { corEscrita, hex, num, separar } from './valores.ts';

export type Valores = Record<string, string>;
/**
 * O mesmo seletor escrito de outro jeito: espaços, aspas, comentários e o carimbo que o Vue põe em estilo "scoped".
 * As maiúsculas ficam: .Card e .card são classes diferentes, e #Topo não é #topo.
 */
export const normal = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\[data-v-[\da-f]+\]/g, '').replace(/["']/g, '').replace(/\s+/g, ' ').replace(/\s*([,>+~(){}:])\s*/g, '$1').trim().replace(/^&(?=[ >+~])\s*/, '');
/** Sem diferença de maiúsculas só onde o CSS não liga para elas: tag, :hover, @media. Classe, id e o que está entre [ ] ficam como estão. */
const semCaixa = (s: string) => s.replace(/([.#](?:[\w-]|[^\x00-\x7f]|\\.)+|\[[^\]]*\])|[^.#[]+/g, (t, fica?: string) => fica ?? t.toLowerCase());
/** CSS Modules troca o nome da classe na página. O nome do arquivo volta por aqui: _botao_1x2y3_4, Botao_botao__a1B2c ou Botao-module__a1B2c__botao. */
export const nomeNoArquivo = (seletor: string) => seletor.replace(/\.((?:[\w-]|\\.)+)/g, (t, c: string) => { const m = /^_(.+)_[\w-]{5,8}_\d+$/.exec(c) ?? /-module__[\w-]{4,}__(.+)$/.exec(c) ?? /^[A-Z][\w-]*?_(.+)__[\w-]{4,}$/.exec(c); return m ? `.${m[1]}` : t; });

/** O caminho de uma regra: os @media em volta e os seletores, de fora para dentro. As camadas (@layer) não contam. */
function caminhoDa(no: SyntaxNode, t: string): string[] {
  const out: string[] = [];
  for (let n: SyntaxNode | null = no; n; n = n.parent) {
    if (!/^(RuleSet|MediaStatement|SupportsStatement|AtRule)$/.test(n.name)) continue;
    const b = n.getChild('Block'); if (!b) continue; const pre = normal(t.slice(n.from, b.from)); if (!/^@layer\b/.test(pre)) out.unshift(pre);
  }
  return out;
}
/** `frouxo`: do caminho sem caixa ao caminho escrito, ou null quando dois escritos diferentes dão no mesmo. */
type Indice = { certo: Map<string, SyntaxNode>; frouxo: Map<string, string | null> };
const indices = new WeakMap<Lido, Indice>(), blocos = new WeakMap<Lido, { lido: Lido; mais: number }[]>();
/** Todas as regras do arquivo pelo caminho. Quando uma aparece mais de uma vez, vale a última, como na página. */
function indiceDe(l: Lido): Indice {
  const ja = indices.get(l); if (ja) return ja; const m: Indice = { certo: new Map(), frouxo: new Map() };
  l.arvore.iterate({ enter: (r) => { if (r.name !== 'RuleSet') return; const b = r.node.getChild('Block'); if (!b) return; const k = caminhoDa(r.node, l.texto).join('|'), f = semCaixa(k), ja2 = m.frouxo.get(f); m.certo.set(k, b); m.frouxo.set(f, ja2 === undefined || ja2 === k ? k : null); } });
  indices.set(l, m); return m;
}
/**
 * O bloco { … } da regra. Vale a que está escrita igual; a página conta a tag, o :hover e o @media em minúsculas, então
 * uma regra que só difere nisso também serve, quando é a única assim no arquivo.
 */
export function acharRegra(l: Lido, caminho: string[]): SyntaxNode | null {
  const m = indiceDe(l), acha = (c: string[]) => { const k = c.map(normal).join('|'), f = m.certo.get(k) ?? m.frouxo.get(semCaixa(k)); return typeof f === 'string' ? m.certo.get(f) ?? null : f ?? null; };
  return acha(caminho) ?? (/\.module\.\w+$/.test(l.arquivo) ? acha(caminho.map(nomeNoArquivo)) : null);
}
/** Os blocos <style> de um arquivo de página, cada um lido como estilo. `mais`: onde ele começa no arquivo. */
export function estilosDentro(l: Lido): { lido: Lido; mais: number }[] {
  if (l.lingua !== 'html') return []; const ja = blocos.get(l); if (ja) return ja; const out: { lido: Lido; mais: number }[] = [];
  l.arvore.iterate({ enter: (r) => { if (r.name === 'StyleText') { const x = ler(l.texto.slice(r.from, r.to), `${l.arquivo}#${r.from}.css`); if (x) out.push({ lido: x, mais: r.from }); } } });
  blocos.set(l, out); return out;
}

/* ---------- as declarações de um bloco ---------- */
type Decl = { nome: string; de: number; ate: number; vde: number; vate: number; /** Fim, já com o ponto e vírgula. */ fim: number; ponto: boolean };
const QUATRO = ['top', 'right', 'bottom', 'left'], CANTOS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
/** As que se escrevem juntas: nome curto → partes, na ordem do CSS. */
export const JUNTAS: Record<string, string[]> = { padding: QUATRO.map((l) => `padding-${l}`), margin: QUATRO.map((l) => `margin-${l}`), 'border-radius': CANTOS.map((c) => `border-${c}-radius`), 'border-width': QUATRO.map((l) => `border-${l}-width`), gap: ['row-gap', 'column-gap'] };
const LOGICA: Record<string, string> = { 'padding-left': 'padding-inline-start', 'padding-right': 'padding-inline-end', 'padding-top': 'padding-block-start', 'padding-bottom': 'padding-block-end', 'margin-left': 'margin-inline-start', 'margin-right': 'margin-inline-end', 'margin-top': 'margin-block-start', 'margin-bottom': 'margin-block-end', width: 'inline-size', height: 'block-size' };
const DOIS: Record<string, [string, number]> = {}; for (const c of ['padding', 'margin']) { DOIS[`${c}-left`] = [`${c}-inline`, 0]; DOIS[`${c}-right`] = [`${c}-inline`, 1]; DOIS[`${c}-top`] = [`${c}-block`, 0]; DOIS[`${c}-bottom`] = [`${c}-block`, 1]; }

function declaracoes(t: string, bloco: SyntaxNode): Decl[] {
  const out: Decl[] = [];
  for (const d of bloco.getChildren('Declaration')) {
    const n = d.getChild('PropertyName') ?? d.getChild('VariableName'), dois = d.getChild(':'); if (!n || !dois) continue;
    const imp = d.getChild('Important'); let vde = dois.to, vate = imp ? imp.from : d.to; while (vde < vate && /\s/.test(t[vde])) vde++; while (vate > vde && /\s/.test(t[vate - 1])) vate--;
    const p = d.nextSibling?.name === ';' ? d.nextSibling : null; out.push({ nome: t.slice(n.from, n.to).toLowerCase(), de: d.from, ate: d.to, vde, vate, fim: p?.to ?? d.to, ponto: !!p });
  }
  return out;
}
/** O que a regra define, pelo nome. */
export const nomesDo = (t: string, bloco: SyntaxNode) => declaracoes(t, bloco).map((d) => d.nome);
/** Do que uma propriedade trata: cor, letra, borda ou tamanho e espaço. */
export const assunto = (p: string) => (/^(color|background|opacity|box-shadow)/.test(p) ? 'cor' : /^(font|line-height|letter-spacing|text-)/.test(p) ? 'letra' : /^border/.test(p) ? 'borda' : /^(width|height|min-|max-|padding|margin|gap|row-gap|column-gap|display|flex|grid|justify|align|inline-size|block-size|box-sizing)/.test(p) ? 'tamanho' : '');
const abrir = (v: string[]) => (v.length === 1 ? [v[0], v[0], v[0], v[0]] : v.length === 2 ? [v[0], v[1], v[0], v[1]] : v.length === 3 ? [v[0], v[1], v[2], v[1]] : v);
const fechar = (v: string[]) => (v.length === 2 ? (v[0] === v[1] ? [v[0]] : v) : v[1] === v[3] ? (v[0] === v[2] ? (v[0] === v[1] ? [v[0]] : v.slice(0, 2)) : v.slice(0, 3)) : v);
/** Valor pronto para o arquivo: a cor em #rrggbb, ou o nome dela no projeto quando existe (var(--laranja)). */
const escrito = (prop: string, v: string, vars: [string, string][]) => { if (/color$/.test(prop)) { const h = hex(v); return vars.find(([, x]) => hex(x) === h)?.[0] ?? (h ? corEscrita(h) : v); } return vars.find(([, x]) => x === v)?.[0] ?? v; };

/** `flex: …` nas três partes: crescer, encolher e base. null quando não dá para ler com certeza (var(), calc(), a base escrita antes). */
function lerFlex(v: string): [string, string, string] | null {
  const p = separar(v.trim(), ' '), n = (x: string) => /^\d+(\.\d+)?$/.test(x), larg = (x: string) => /^(auto|content|(max|min|fit)-content|\d+(\.\d+)?(px|%|r?em|ch|vw|vh))$/.test(x);
  if (p.length === 1) return p[0] === 'none' ? ['0', '0', 'auto'] : p[0] === 'auto' ? ['1', '1', 'auto'] : p[0] === 'initial' ? ['0', '1', 'auto'] : n(p[0]) ? [p[0], '1', '0%'] : larg(p[0]) ? ['1', '1', p[0]] : null;
  if (p.length === 2) return n(p[0]) && n(p[1]) ? [p[0], p[1], '0%'] : n(p[0]) && larg(p[1]) ? [p[0], '1', p[1]] : null;
  return p.length === 3 && n(p[0]) && n(p[1]) && (larg(p[2]) || p[2] === '0') ? [p[0], p[1], p[2]] : null;
}

/** As trocas dentro de um bloco. null: a regra usa um jeito de escrever que não dá para mudar com certeza. */
export function mudarBloco(t: string, bloco: SyntaxNode, valores: Valores, vars: [string, string][] = []): Edicao[] | null {
  const ds = declaracoes(t, bloco), out: Edicao[] = [], novas: [string, string][] = [], falta = new Map(Object.entries(valores)), ult = (...n: string[]) => ds.reduce((a, d, i) => (n.includes(d.nome) ? i : a), -1);
  const troca = (d: Decl, v: string) => { if (t.slice(d.vde, d.vate) !== v) out.push({ de: d.vde, ate: d.vate, novo: v }); };
  for (const [curta, partes] of Object.entries(JUNTAS)) {
    const mud = partes.filter((x) => falta.has(x)); if (!mud.length) continue;
    const j = ult(curta), refaz: string[] = [], soltas: string[] = [], pares = new Map<number, [number, string][]>();
    for (const x of mud) {
      const i = ult(x, LOGICA[x]), [par, qual] = DOIS[x] ?? ['', 0], k = par ? ult(par) : -1, m = Math.max(i, j, k);
      if (m < 0) soltas.push(x); else if (m === i) troca(ds[i], falta.get(x)!); else if (m === k) pares.set(k, [...(pares.get(k) ?? []), [qual, falta.get(x)!]]); else refaz.push(x);
    }
    for (const [k, l] of pares) { const v = separar(t.slice(ds[k].vde, ds[k].vate), ' '); if (v.length > 2) return null; const w = [v[0], v[1] ?? v[0]]; for (const [q, x] of l) w[q] = x; troca(ds[k], w[0] === w[1] ? w[0] : w.join(' ')); }
    if (refaz.length) {
      const v = separar(t.slice(ds[j].vde, ds[j].vate), ' '); if (v.length > partes.length || v.includes('/')) return null;
      const w = partes.length === 2 ? [v[0], v[1] ?? v[0]] : abrir(v); for (const x of refaz) w[partes.indexOf(x)] = falta.get(x)!; troca(ds[j], fechar(w).join(' '));
    }
    if (soltas.length === partes.length) novas.push([curta, fechar(partes.map((x) => falta.get(x)!)).join(' ')]); else for (const x of soltas) novas.push([x, falta.get(x)!]);
    for (const x of mud) falta.delete(x);
  }
  // borda escrita numa linha só: troca o pedaço certo dela
  const b = ult('border'), larg = novas.findIndex(([n]) => n === 'border-width');
  if (b >= 0 && !ds.some((d, i) => i > b && /^border-(top|right|bottom|left|width|color|style)/.test(d.nome))) {
    const v = separar(t.slice(ds[b].vde, ds[b].vate), ' '), qual = (x: string) => (/^[\d.]|^(thin|medium|thick)$|^calc/.test(x) ? 'w' : /^(none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)$/.test(x) ? 's' : 'c');
    const poe = (q: string, x: string) => { const i = v.findIndex((y) => qual(y) === q); if (i >= 0) v[i] = x; else v.push(x); };
    if (v.length <= 3) { const c = falta.get('border-color'), s = falta.get('border-style'); if (larg >= 0) { poe('w', novas[larg][1]); novas.splice(larg, 1); } if (s) { poe('s', s); falta.delete('border-style'); } if (c) { poe('c', escrito('border-color', c, vars)); falta.delete('border-color'); } troca(ds[b], v.join(' ')); }
  } else if (b < 0 && larg >= 0 && falta.has('border-style') && ult('border-style', 'border-color') < 0) {
    const c = falta.get('border-color'); novas[larg] = ['border', [novas[larg][1], falta.get('border-style')!, c && escrito('border-color', c, vars)].filter(Boolean).join(' ')]; falta.delete('border-style'); falta.delete('border-color');
  }
  // flex escrito numa linha só (flex: 1): a parte muda ali mesmo, quando é ali que ela foi escrita por último
  const fx = ult('flex'), tres = fx >= 0 ? lerFlex(t.slice(ds[fx].vde, ds[fx].vate)) : null;
  if (fx >= 0) {
    let mudou = false;
    for (const [x, k] of [['flex-grow', 0], ['flex-basis', 2]] as const) {
      const v = falta.get(x); if (v === undefined || ult(x) > fx) continue;
      // valor que só a página sabe (var, calc): a parte entra depois dele, numa linha dela
      falta.delete(x); if (!tres) novas.push([x, v]); else if (tres[k] !== v) { tres[k] = v; mudou = true; }
    }
    if (tres && mudou) troca(ds[fx], tres.join(' '));
  }
  for (const [x, v0] of falta) {
    const v = escrito(x, v0, vars), i = ult(x, LOGICA[x]), f = x === 'background-color' || x === 'background-image' ? ult('background') : -1;
    if (i > f) troca(ds[i], v); else if (f >= 0 && (x === 'background-image' ? /^linear-gradient\([\s\S]*\)$/.test(t.slice(ds[f].vde, ds[f].vate).trim()) : separar(t.slice(ds[f].vde, ds[f].vate), ' ').length === 1 && !/gradient|url\(/.test(t.slice(ds[f].vde, ds[f].vate)))) troca(ds[f], v); else novas.push([x, v]);
  }
  if (novas.length) {
    // o novo entra depois da última linha da regra, também quando ela é um @apply
    const ap = bloco.getChildren('AtRule').concat(bloco.getChildren('ApplyStatement')).filter((x) => !x.getChild('Block')).pop(), ud = ds[ds.length - 1], depoisDoAp = ap && (!ud || ap.from > ud.de), dentro = t.slice(bloco.from, bloco.to), quebra = dentro.includes('\n'), nl = dentro.includes('\r\n') ? '\r\n' : '\n';
    const u = depoisDoAp ? { de: ap.from, fim: ap.to, ponto: t[ap.to - 1] === ';' } : ud;
    const recuo = u ? /[ \t]*$/.exec(t.slice(t.lastIndexOf('\n', u.de - 1) + 1, u.de))![0] : `${/^[ \t]*/.exec(t.slice(t.lastIndexOf('\n', bloco.from - 1) + 1))![0]}  `, linha = quebra && (!u || t.slice(t.lastIndexOf('\n', u.de - 1) + 1, u.de).trim() === '');
    const l = novas.map(([n, v]) => `${linha ? nl + recuo : ' '}${n}: ${v};`).join('');
    if (u) { const at = u.fim; out.push({ de: at, ate: at, novo: `${u.ponto ? '' : ';'}${l}` }); } else out.push({ de: bloco.from + 1, ate: bloco.from + 1, novo: linha ? l : `${l} ` });
  }
  return out;
}

/* ---------- estilo no próprio elemento ---------- */
const camelo = (p: string) => p.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const SEM_UNIDADE = /^(opacity|font-weight|line-height|z-index|flex)/;
/** style="…" de uma página. */
export function mudarEstiloHtml(l: Lido, a: Atributo, valores: Valores, vars: [string, string][]): Edicao[] | null {
  const v = a.valor; if (!v || v.jeito !== 'aspas') return null; const cru = l.texto.slice(v.de, v.ate); if (/&|\{/.test(cru)) return null;
  const x = ler(`x{${cru}}`, `${l.arquivo}#estilo${v.de}.css`), b = x?.arvore.topNode.getChild('RuleSet')?.getChild('Block'); if (!x || !b || x.erros) return null;
  return mudarBloco(x.texto, b, valores, vars)?.map((e) => ({ de: e.de - 2 + v.de, ate: e.ate - 2 + v.de, novo: e.novo.replace(/;$/, cru.trimEnd().endsWith(';') ? ';' : '') })) ?? null;
}
/**
 * O valor dentro de style={{ … }}: número quando é px, texto entre aspas no resto. Nas propriedades sem unidade o número
 * solto quer dizer outra coisa (lineHeight: 30 são 30 vezes o tamanho da letra): ali o px vai escrito, entre aspas.
 */
const valorJs = (prop: string, v: string, aspas: string) => ((SEM_UNIDADE.test(prop) ? /^-?[\d.]+$/.test(v) : /^-?[\d.]+px$/.test(v)) ? num(parseFloat(v)) : `${aspas}${v}${aspas}`);
export const aspasDe = (t: string) => ((t.match(/'/g)?.length ?? 0) >= (t.match(/"/g)?.length ?? 0) / 2 ? "'" : '"');
/** Junta os lados quando mudaram todos para o mesmo valor: padding em vez de quatro linhas. */
const juntar = (v: Valores, tem: (n: string) => boolean): [string, string][] => { const r = { ...v }, out: [string, string][] = []; for (const [c, ps] of Object.entries(JUNTAS)) if (ps.every((p) => r[p] !== undefined && r[p] === r[ps[0]]) && !ps.some(tem)) { out.push([c, r[ps[0]]]); for (const p of ps) delete r[p]; } return [...out, ...Object.entries(r)]; };
/** style={{ … }}. null: o estilo é montado com o projeto rodando. */
export function mudarEstiloJsx(l: Lido, a: Atributo, valores: Valores, vars: [string, string][]): Edicao[] | null {
  const v = a.valor, t = l.texto; if (!v || v.jeito !== 'expr') return null;
  let o: SyntaxNode | null = l.arvore.resolveInner(v.de, 1); while (o && o.name !== 'JSXEscape') o = o.parent; o = o?.getChild('ObjectExpression') ?? null; if (!o) return null;
  const ps = o.getChildren('Property').map((p) => { const k = p.firstChild!, val = p.lastChild!; return { p, nome: k.name === 'Spread' ? '...' : t.slice(k.from, k.to).replace(/^['"]|['"]$/g, ''), val, dois: !!p.getChild(':') }; });
  const out: Edicao[] = [], novas: string[] = [], aspas = aspasDe(t), acha = (n: string) => { let r = -1; ps.forEach((x, i) => { if (x.nome === n) r = i; }); return r; };
  // flex escrito numa linha só (flex: 1): a parte muda ali mesmo. Parte solta ao lado do atalho deixa o React perdido quando ela sai: ele tira o crescer, e o atalho não volta
  const fx = acha('flex'), fy = fx >= 0 ? ps[fx] : null; valores = { ...valores };
  if (fy && fy.dois && (fy.val.name === 'String' || fy.val.name === 'Number') && !ps.some((y, k) => k > fx && y.nome === '...')) {
    const tres = lerFlex(t.slice(fy.val.from, fy.val.to).replace(/^['"]|['"]$/g, '')); let mudou = false;
    if (tres) for (const [x, k] of [['flex-grow', 0], ['flex-basis', 2]] as const) { const v0 = valores[x]; if (v0 === undefined || acha(camelo(x)) > fx) continue; delete valores[x]; if (tres[k] !== v0) { tres[k] = v0; mudou = true; } }
    if (tres && mudou) out.push({ de: fy.val.from, ate: fy.val.to, novo: valorJs('flex', tres.join(' '), fy.val.name === 'String' ? t[fy.val.from] : aspas) });
  }
  for (const [prop, v0] of juntar(valores, (n) => acha(camelo(n)) >= 0)) {
    const x = escrito(prop, v0, vars), i = acha(camelo(prop)), depois = ps.some((y, k) => i >= 0 && k > i && (y.nome === '...' || (Object.entries(JUNTAS).some(([c, l2]) => camelo(c) === y.nome && l2.includes(prop)))));
    if (i < 0) { novas.push(`${camelo(prop)}: ${valorJs(prop, x, aspas)}`); continue; }
    // só o que está escrito ali: um texto, um número, ou um número com sinal. -recuo, +forca e !aberto são contas do projeto
    const y = ps[i].val, escritoAli = y.name === 'String' || y.name === 'Number' || (y.name === 'UnaryExpression' && /^[-+]\s*\d*\.?\d+$/.test(t.slice(y.from, y.to))); if (depois || !ps[i].dois || !escritoAli) return null;
    out.push({ de: y.from, ate: y.to, novo: y.name === 'String' && /^-?[\d.]+px$/.test(x) ? t[y.from] + x + t[y.from] : valorJs(prop, x, y.name === 'String' ? t[y.from] : aspas) });
  }
  if (novas.length) {
    const u = ps[ps.length - 1]?.p; if (!u) out.push({ de: o.from + 1, ate: o.to - 1, novo: ` ${novas.join(', ')} ` });
    else { const antes = t.slice(t.lastIndexOf('\n', u.from - 1) + 1, u.from), linha = !antes.trim(), nl = t.includes('\r\n') ? '\r\n' : '\n'; out.push({ de: u.to, ate: u.to, novo: novas.map((n) => (linha ? `,${nl}${antes}${n}` : `, ${n}`)).join('') }); }
  }
  return out;
}
/** O atributo de estilo que ainda não existe. */
export const estiloNovo = (l: Lido, valores: Valores, vars: [string, string][]) => {
  const p = juntar(valores, () => false).map(([n, v]) => [n, escrito(n, v, vars)] as const);
  return l.lingua === 'jsx' ? ` style={{ ${p.map(([n, v]) => `${camelo(n)}: ${valorJs(n, v, aspasDe(l.texto))}`).join(', ')} }}` : ` style="${p.map(([n, v]) => `${n}: ${v}`).join('; ')}"`;
};
