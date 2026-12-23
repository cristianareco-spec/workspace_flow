/**
 * O arquivo de tela lido com as posições exatas de cada coisa (0.42): elementos, atributos, textos e pedaços de classe.
 * Quem edita troca só o trecho que mudou; o resto do arquivo fica byte por byte como estava.
 * Os leitores são os mesmos do editor de código (lezer): aguentam arquivo pela metade e dizem onde está o erro.
 */
import { parser as pJs } from '@lezer/javascript';
import { parser as pHtml } from '@lezer/html';
import { parser as pCss } from '@lezer/css';
import type { SyntaxNode, Tree } from '@lezer/common';

export type Trecho = { de: number; ate: number };
export type Edicao = Trecho & { novo: string };
export type Lingua = 'jsx' | 'html' | 'css';
export type Atributo = Trecho & { nome: string; /** O que está entre as aspas ou entre as chaves. */ valor?: Trecho & { jeito: 'aspas' | 'expr' | 'solto' } };
/** Um texto escrito ali mesmo. `jsx` e `html`: solto entre as tags; `attr`: num atributo entre aspas; `js`: dentro de {'…'}. */
export type Escrito = Trecho & { jeito: 'jsx' | 'html' | 'attr' | 'js'; valor: string };
export type Elemento = Trecho & {
  tag: string; /** Fim do nome: onde entra um atributo novo. */ nomeAte: number; /** Fim da tag de abertura. */ abreAte: number;
  attrs: Atributo[]; /** Tem {...props}: pode trazer classe e estilo de fora. */ espalha: boolean;
  textos: Escrito[]; /** Tem filho que só existe rodando ({children}, {p.nome}). */ dinamico: boolean; /** Tem outro elemento dentro. */ comFilhos: boolean;
  /** Nasce dentro de uma lista (.map, v-for). */ lista: boolean; /** A função que desenha este elemento. */ componente: string; pai: number;
};
export type Lido = { arquivo: string; texto: string; lingua: Lingua; arvore: Tree; erros: number; elementos: Elemento[] };

export function linguaDe(arquivo: string): Lingua | null {
  const e = /\.(\w+)$/.exec(arquivo.toLowerCase())?.[1] ?? '';
  return /^(tsx|jsx|js|mjs|cjs|ts|mts|cts)$/.test(e) ? 'jsx' : /^(html?|vue|svelte|astro)$/.test(e) ? 'html' : /^(css|pcss|postcss)$/.test(e) ? 'css' : null;
}
/** A árvore do arquivo, para quem só quer colorir o código. */
export const analisar = (texto: string, arquivo: string): { lingua: Lingua; arvore: Tree } | null => {
  const lingua = linguaDe(arquivo); if (!lingua) return null;
  const e = arquivo.toLowerCase(), dialeto = /\.(ts|mts|cts)$/.test(e) ? 'ts' : /\.tsx$/.test(e) ? 'ts jsx' : 'jsx';
  return { lingua, arvore: (lingua === 'jsx' ? pJs.configure({ dialect: dialeto }) : lingua === 'html' ? pHtml : pCss).parse(texto) };
};
const contar = (a: Tree) => { let n = 0; a.iterate({ enter: (x) => { if (x.type.isError) n++; } }); return n; };

/** Os nomes de letra do HTML, na ordem dos códigos de 160 a 255, e os poucos de fora dessa faixa que aparecem em textos. */
const LETRAS = 'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'.split(' ');
const NOMES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '\u2013', mdash: '\u2014', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', bull: '\u2022', hellip: '\u2026', euro: '\u20ac', trade: '\u2122', larr: '\u2190', uarr: '\u2191', rarr: '\u2192', darr: '\u2193', ...Object.fromEntries(LETRAS.map((n, i) => [n, String.fromCharCode(160 + i)])) };
export const semEntidades = (t: string) => t.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d: string, h: string, n: string) => { const c = d ? Number(d) : h ? parseInt(h, 16) : 0; return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : NOMES[n] ?? m; });
/** Uma string do código como ela aparece na tela. */
const semBarras = (t: string) => t.replace(/\\(?:u\{([\da-f]+)\}|u([\da-f]{4})|x([\da-f]{2})|(\r\n|[\s\S]))/gi, (_, a: string, b: string, c: string, d: string) => { const h = a ?? b ?? c; if (h) return String.fromCodePoint(parseInt(h, 16)); return d === 'n' ? '\n' : d === 't' ? '\t' : d === 'r' ? '\r' : /[\r\n]/.test(d) ? '' : d; });
/** O texto do JSX na tela: as quebras de linha e os recuos do código somem. */
const naTela = (t: string) => (t.includes('\n') ? t.split(/\r?\n/).map((l, i, a) => (i ? l.trimStart() : l).replace(i < a.length - 1 ? /[ \t]+$/ : /$^/, '')).filter(Boolean).join(' ') : t);

const FUNCOES = new Set(['FunctionDeclaration', 'VariableDeclaration', 'ClassDeclaration']);
const nomeDe = (n: SyntaxNode, t: string) => { const v = n.getChild('VariableDefinition'); return v ? t.slice(v.from, v.to) : ''; };

function doJsx(t: string, arvore: Tree): Elemento[] {
  const out: Elemento[] = [], pilha: number[] = [];
  arvore.iterate({
    enter: (r) => {
      if (r.name !== 'JSXElement') return;
      const no = r.node, abre = no.getChild('JSXSelfClosingTag') ?? no.getChild('JSXOpenTag');
      if (!abre) { pilha.push(-2); return; } // <>…</>: não existe na página
      const nome = abre.getChild('JSXBuiltin') ?? abre.getChild('JSXMemberExpression') ?? abre.getChild('JSXNamespacedName') ?? abre.getChild('JSXIdentifier');
      let componente = '', lista = false;
      for (let p = no.parent; p; p = p.parent) {
        if (FUNCOES.has(p.name)) componente = nomeDe(p, t) || componente;
        if (p.name === 'CallExpression' && !componente) { const c = p.firstChild; if (c?.name === 'MemberExpression' && /\.\s*(map|flatMap|from)$/.test(t.slice(c.from, c.to))) lista = true; }
      }
      const el: Elemento = { de: no.from, ate: no.to, tag: nome ? t.slice(nome.from, nome.to) : '', nomeAte: nome?.to ?? abre.from + 1, abreAte: abre.to, attrs: [], espalha: !!abre.getChild('JSXSpreadAttribute'), textos: [], dinamico: false, comFilhos: false, lista, componente, pai: [...pilha].reverse().find((i) => i >= 0) ?? -1 };
      for (const a of abre.getChildren('JSXAttribute')) {
        const n = a.firstChild!, v = a.lastChild!, at: Atributo = { de: a.from, ate: a.to, nome: t.slice(n.from, n.to) };
        if (v.name === 'JSXAttributeValue') at.valor = { de: v.from + 1, ate: v.to - 1, jeito: 'aspas' };
        else if (v.name === 'JSXEscape') at.valor = { de: v.from + 1, ate: v.to - 1, jeito: 'expr' };
        el.attrs.push(at);
      }
      for (let f = abre.nextSibling; f; f = f.nextSibling) {
        if (f.name === 'JSXElement') el.comFilhos = true;
        if (f.name === 'JSXText') { const cru = t.slice(f.from, f.to); if (cru.trim()) el.textos.push({ de: f.from, ate: f.to, jeito: 'jsx', valor: semEntidades(naTela(cru)) }); }
        if (f.name === 'JSXEscape') { const s = f.firstChild?.nextSibling, so = s && s.nextSibling?.name === '}'; if (so && s.name === 'String') el.textos.push({ de: s.from + 1, ate: s.to - 1, jeito: 'js', valor: semBarras(t.slice(s.from + 1, s.to - 1)) }); else if (s && s.name !== '}' && s.name !== 'BlockComment') el.dinamico = true; }
      }
      pilha.push(out.push(el) - 1);
    },
    leave: (r) => { if (r.name === 'JSXElement') pilha.pop(); },
  });
  return out;
}

const VAZIO_NO_MEIO = /\{\{[\s\S]*?\}\}|\{[^{}]*\}/; // {{ x }} do Vue e {x} do Svelte e do Astro
/**
 * A abertura foi lida pela metade? No Svelte e no Astro, um > dentro de { } (on:click={() => n++}, class={n > 1 ? …})
 * fecha a tag antes da hora para o leitor de HTML: sobra um { sem o } dele, e os atributos que vêm depois não aparecem.
 */
const cortada = (abertura: string) => { const s = abertura.replace(/"[^"]*"|'[^']*'/g, ''); return s.split('{').length !== s.split('}').length; };
function doHtml(t: string, arvore: Tree, arquivo: string): Elemento[] {
  const out: Elemento[] = [], pilha: number[] = [], molde = /\.(vue|svelte|astro)$/i.test(arquivo);
  arvore.iterate({
    enter: (r) => {
      if (r.name !== 'Element') return;
      const no = r.node, abre = no.getChild('OpenTag') ?? no.getChild('SelfClosingTag'), nome = abre?.getChild('TagName');
      if (!abre || !nome) { pilha.push(-2); return; }
      const pai = [...pilha].reverse().find((i) => i >= 0) ?? -1, abertura = t.slice(abre.from, abre.to);
      // `espalha` também quando a abertura veio cortada: pode haver classe e estilo que o leitor não viu
      const el: Elemento = { de: no.from, ate: no.to, tag: t.slice(nome.from, nome.to), nomeAte: nome.to, abreAte: abre.to, attrs: [], espalha: molde && (/\{\s*\.\.\.|v-bind\s*=\s*["']/.test(abertura) || cortada(abertura)), textos: [], dinamico: false, comFilhos: false, lista: pai >= 0 && out[pai].lista, componente: '', pai };
      for (const a of abre.getChildren('Attribute')) {
        const n = a.getChild('AttributeName'), v = a.getChild('AttributeValue') ?? a.getChild('UnquotedAttributeValue'); if (!n) continue;
        const at: Atributo = { de: a.from, ate: a.to, nome: t.slice(n.from, n.to) };
        if (v) { const aspas = v.name === 'AttributeValue' && /["']/.test(t[v.from]); at.valor = aspas ? { de: v.from + 1, ate: v.to - 1, jeito: 'aspas' } : { de: v.from, ate: v.to, jeito: 'solto' }; }
        if (at.nome === 'v-for') el.lista = true;
        el.attrs.push(at);
      }
      // o texto pode vir picado em volta de um &amp;: junta os pedaços vizinhos
      let de = -1, ate = -1; const fim = () => { if (de >= 0) { const cru = t.slice(de, ate); if (molde && VAZIO_NO_MEIO.test(cru)) el.dinamico = true; else if (cru.trim()) el.textos.push({ de, ate, jeito: 'html', valor: semEntidades(cru.replace(/\s+/g, ' ')) }); } de = -1; };
      for (let f = abre.nextSibling; f; f = f.nextSibling) {
        if (/^(Text|EntityReference|CharacterReference|InvalidEntity)$/.test(f.name)) { if (de < 0) de = f.from; ate = f.to; continue; }
        fim(); if (f.name === 'Element') el.comFilhos = true;
      }
      fim(); pilha.push(out.push(el) - 1);
    },
    leave: (r) => { if (r.name === 'Element') pilha.pop(); },
  });
  return out;
}

const vistos = new Map<string, Lido>();
/** Lê o arquivo. O último texto de cada arquivo fica guardado: durante um arrasto a leitura se repete muitas vezes. */
export function ler(texto: string, arquivo: string): Lido | null {
  const ja = vistos.get(arquivo); if (ja?.texto === texto) return ja;
  const a = analisar(texto, arquivo); if (!a) return null;
  const l: Lido = { arquivo, texto, ...a, erros: contar(a.arvore), elementos: a.lingua === 'jsx' ? doJsx(texto, a.arvore) : a.lingua === 'html' ? doHtml(texto, a.arvore, arquivo) : [] };
  if (vistos.size > 60) vistos.clear(); vistos.set(arquivo, l);
  return l;
}

/** Linha (de 1) e coluna (de 0) para a posição no texto. */
export function posicaoDe(texto: string, linha: number, coluna: number): number {
  let i = 0; for (let n = 1; n < linha; n++) { i = texto.indexOf('\n', i) + 1; if (!i) return -1; }
  const fim = texto.indexOf('\n', i); return Math.min(i + coluna, fim < 0 ? texto.length : fim);
}
export const linhaDe = (texto: string, pos: number) => { let n = 1; for (let i = texto.indexOf('\n'); i >= 0 && i < pos; i = texto.indexOf('\n', i + 1)) n++; return n; };
export const colunaDe = (texto: string, pos: number) => pos - (texto.lastIndexOf('\n', pos - 1) + 1);

/** O elemento que começa neste ponto. Se o mapa apontar para o lado, vale o único da mesma tag naquela linha. */
export function elementoEm(l: Lido, linha: number, coluna: number, tag = ''): Elemento | null {
  const p = posicaoDe(l.texto, linha, coluna); if (p < 0) return null;
  const serve = (e: Elemento) => !tag || e.tag.toLowerCase() === tag.toLowerCase();
  const certo = l.elementos.find((e) => e.de === p || e.de === p - 1); if (certo) return serve(certo) ? certo : null;
  const de = posicaoDe(l.texto, linha, 0), fim = l.texto.indexOf('\n', de), naLinha = l.elementos.filter((e) => serve(e) && e.de >= de && (fim < 0 || e.de <= fim));
  return naLinha.length === 1 ? naLinha[0] : null;
}
/** Num módulo já traduzido pelo servidor: onde começa a chamada que cria o elemento marcado com esta linha e coluna. */
export function chamadaCom(modulo: string, linha: number, coluna: number): { linha: number; coluna: number } | null {
  const re = new RegExp(`lineNumber["']?:\\s*${linha},\\s*["']?columnNumber["']?:\\s*${coluna}\\b`, 'g'), l: number[] = []; for (let m = re.exec(modulo); m; m = re.exec(modulo)) l.push(m.index); if (l.length !== 1) return null;
  let no: SyntaxNode | null = pJs.parse(modulo).resolveInner(l[0], 1); while (no && no.name !== 'ObjectExpression') no = no.parent; const c = no?.parent?.name === 'ArgList' ? no.parent.parent : null;
  return c && /^(CallExpression|NewExpression)$/.test(c.name) ? { linha: linhaDe(modulo, c.from), coluna: colunaDe(modulo, c.from) } : null;
}
export const atributo = (e: Elemento, ...nomes: string[]) => e.attrs.find((a) => nomes.includes(a.nome));

/* ---------- pedaços de classe ---------- */
export type Ficha = Trecho & { t: string };
/**
 * Um trecho do código que só tem classes. `sempre`: vale em qualquer situação (não está atrás de um "se").
 * `esq` e `dir`: tem mais texto colado naquele lado (`${base}`, {nome}, base + '…'). `solto`: o valor não tem aspas, e ali não cabe um espaço.
 */
export type Pedaco = Trecho & { sempre: boolean; fichas: Ficha[]; esq?: boolean; dir?: boolean; solto?: boolean };
const JUNTA = /^(?:cn|clsx|classnames|cx|cls|twMerge|twJoin|tw|cva|tv)$/i;
/** `esq` e `dir`: tem mais texto colado naquele lado, então a ficha da ponta pode ser só metade de uma classe. */
function pedaco(t: string, de: number, ate: number, sempre: boolean, esq: boolean, dir: boolean, entidades: boolean): Pedaco {
  const fichas: Ficha[] = [], re = /\S+/g; re.lastIndex = de;
  for (let m = re.exec(t); m && m.index < ate; m = re.exec(t)) {
    const a = m.index, b = Math.min(a + m[0].length, ate), cru = t.slice(a, b);
    if ((esq && a === de) || (dir && b === ate) || cru.includes('\\')) continue;
    fichas.push({ de: a, ate: b, t: entidades ? semEntidades(cru) : cru });
  }
  return { de, ate, sempre, fichas, ...(esq ? { esq } : {}), ...(dir ? { dir } : {}) };
}
function colher(t: string, no: SyntaxNode, sempre: boolean, out: Pedaco[], esq = false, dir = false): void {
  const filhos = () => { const l: SyntaxNode[] = []; for (let f = no.firstChild; f; f = f.nextSibling) l.push(f); return l; };
  switch (no.name) {
    case 'String': out.push(pedaco(t, no.from + 1, no.to - 1, sempre, esq, dir, false)); return;
    case 'TemplateString': {
      let de = no.from + 1, cola = esq;
      for (const i of no.getChildren('Interpolation')) { out.push(pedaco(t, de, i.from, sempre, cola, true, false)); for (let f = i.firstChild; f; f = f.nextSibling) colher(t, f, false, out); de = i.to; cola = true; }
      out.push(pedaco(t, de, no.to - 1, sempre, cola, dir, false)); return;
    }
    case 'ParenthesizedExpression': case 'ArrayExpression': for (const f of filhos()) colher(t, f, sempre, out, esq, dir); return;
    case 'CallExpression': {
      const [c] = filhos(), a = no.getChild('ArgList'); if (!c) return;
      if (c.name === 'MemberExpression') { const o = c.firstChild; if (o && /\.\s*(join|filter|concat|trim)$/.test(t.slice(c.from, c.to))) colher(t, o, sempre, out); if (!/\.\s*concat$/.test(t.slice(c.from, c.to))) return; }
      const junta = JUNTA.test(t.slice(c.from, c.to)); for (let f = a?.firstChild; f; f = f.nextSibling) colher(t, f, sempre && junta, out); return;
    }
    case 'ConditionalExpression': { const l = filhos(), i = l.findIndex((x) => t[x.from] === '?'); for (const f of l.slice(i + 1)) colher(t, f, false, out, esq, dir); return; }
    case 'BinaryExpression': {
      const l = filhos(), op = l.find((x) => /Op$/.test(x.name)), o = op ? t.slice(op.from, op.to) : '', a = l[0], b = l[l.length - 1];
      if (o === '+') { colher(t, a, sempre, out, esq, true); colher(t, b, sempre, out, true, dir); } else if (o === '&&') colher(t, b, false, out); else if (o === '||' || o === '??') { colher(t, a, false, out); colher(t, b, false, out); }
      return;
    }
    // clsx({ 'px-4': aberto }): a classe é o nome
    case 'ObjectExpression': for (const p of no.getChildren('Property')) { const k = p.firstChild; if (k?.name === 'String') colher(t, k, false, out); } return;
    case 'TaggedTemplateExpression': { const m = no.getChild('TemplateString'); if (m) colher(t, m, sempre, out); return; }
    case 'TSAsExpression': case 'AsExpression': case 'SatisfiesExpression': case 'NonNullExpression': if (no.firstChild) colher(t, no.firstChild, sempre, out, esq, dir); return;
    default: return;
  }
}
/** As classes escritas neste atributo, cada uma com o lugar exato. */
export function classesEm(l: Lido, a: Atributo | undefined): Pedaco[] {
  const v = a?.valor; if (!v) return [];
  if (v.jeito === 'expr') { const out: Pedaco[] = []; let no: SyntaxNode | null = l.arvore.resolveInner(v.de, 1); while (no && !(no.name === 'JSXEscape' && no.from === v.de - 1)) no = no.parent; for (let f = no?.firstChild; f; f = f.nextSibling) colher(l.texto, f, true, out); return out; }
  const molde = l.lingua === 'html' && /\.(vue|svelte|astro)$/i.test(l.arquivo), dentro = l.texto.slice(v.de, v.ate);
  // class={nome} do Svelte e do Astro, inteira ou cortada pelo leitor: quem monta a classe é o projeto rodando. Em HTML, class=a é um valor só
  if (v.jeito === 'solto') return molde && /[{}]/.test(dentro) ? [] : [{ ...pedaco(l.texto, v.de, v.ate, true, false, false, true), solto: true }];
  if (!molde) return [pedaco(l.texto, v.de, v.ate, true, false, false, true)];
  // class="a {ativo ? 'b' : ''} c": o que está entre chaves fica de fora
  const out: Pedaco[] = [], re = /\{\{[\s\S]*?\}\}|\{[^{}]*\}/g; let de = 0, cola = false;
  for (let m = re.exec(dentro); m; m = re.exec(dentro)) { out.push(pedaco(l.texto, v.de + de, v.de + m.index, true, cola, true, true)); de = m.index + m[0].length; cola = true; }
  out.push(pedaco(l.texto, v.de + de, v.ate, true, cola, false, true)); return out;
}
/** Classes guardadas em outro lugar do mesmo arquivo (const base = '…', cva('…')), fora dos atributos de outros elementos. */
export function classesSoltas(l: Lido): Pedaco[] {
  const out: Pedaco[] = []; if (l.lingua !== 'jsx') return out;
  // const base = '…' e o começo de cva('…', { … }) valem sempre; o que está dentro das variantes, só para aquele tipo
  const fixo = (no: SyntaxNode): boolean => { const p = no.parent; if (p?.name === 'VariableDeclaration') return true; const c = p?.name === 'ArgList' ? p.parent?.firstChild : null; return !!c && JUNTA.test(l.texto.slice(c.from, c.to)) && no.prevSibling?.name === '('; };
  l.arvore.iterate({ enter: (r) => { if (r.name === 'JSXAttribute' || r.name === 'ImportDeclaration') return false; if (r.name === 'String') { colher(l.texto, r.node, fixo(r.node), out); return false; } if (r.name === 'TemplateString') colher(l.texto, r.node, fixo(r.node), out); } });
  return out;
}

/* ---------- strings do arquivo, para achar um texto que vem de uma lista ---------- */
/** Todas as strings do arquivo com exatamente este valor na tela. */
export function stringsIguais(l: Lido, valor: string): Escrito[] {
  const out: Escrito[] = []; if (l.lingua !== 'jsx') return out;
  l.arvore.iterate({ enter: (r) => {
    if (r.name === 'ImportDeclaration') return false;
    if (r.name === 'String' && !/^(BinaryExpression|TypeAnnotation|LiteralType)$/.test(r.node.parent?.name ?? '')) { const v = semBarras(l.texto.slice(r.from + 1, r.to - 1)); if (v === valor) out.push({ de: r.from + 1, ate: r.to - 1, jeito: 'js', valor: v }); }
    if (r.name === 'JSXAttributeValue') { const v = semEntidades(l.texto.slice(r.from + 1, r.to - 1)); if (v === valor) out.push({ de: r.from + 1, ate: r.to - 1, jeito: 'attr', valor: v }); }
  } });
  return out;
}

/* ---------- aplicar e conferir ---------- */
/** Aplica as trocas no texto. Duas trocas no mesmo pedaço são um erro nosso: para em vez de estragar o arquivo. */
export function aplicar(texto: string, edicoes: Edicao[]): string {
  const l = edicoes.map((e, i) => ({ ...e, i })).sort((a, b) => a.de - b.de || a.ate - b.ate || a.i - b.i);
  let out = '', p = 0;
  for (const e of l) { if (e.de < p || e.ate < e.de || e.ate > texto.length) throw new Error('Duas mudanças no mesmo pedaço do arquivo.'); out += texto.slice(p, e.de) + e.novo; p = e.ate; }
  return out + texto.slice(p);
}
/** A sequência das tags, ou das regras de estilo: editar aparência ou texto nunca muda isso. */
const forma = (l: Lido) => { if (l.lingua !== 'css') return l.elementos.map((e) => e.tag).join(' '); let n = 0; l.arvore.iterate({ enter: (r) => { if (r.name === 'RuleSet') n++; } }); return String(n); };
/** O arquivo depois das trocas continua inteiro? Vazio quando sim; senão, o motivo. */
export function conferir(antes: string, depois: string, arquivo: string): string {
  const a = ler(antes, arquivo), fa = a && forma(a), ea = a?.erros ?? 0, b = ler(depois, arquivo);
  if (!a || !b) return 'Este tipo de arquivo não dá para conferir.';
  if (b.erros > ea) return 'A mudança deixaria o arquivo com erro.';
  return forma(b) === fa ? '' : 'A mudança mexeria em mais do que devia.';
}
