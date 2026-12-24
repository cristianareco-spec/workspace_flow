/**
 * Tailwind no Editor de telas (0.42): que classe trocar, ou pôr ao lado, para o elemento ficar como a pessoa pediu.
 * Quem diz que classe manda agora é a página (data/telas/pagina.ts); aqui ficam os nomes de cada versão.
 * Fora da escala do projeto, a classe leva o valor exato: pl-[23px].
 */
import { corEscrita, degradeCss, ehAnel, hex, lerDegrade, lerSombra, mesmoValor, num, px, sombraCss, type Degrade } from './valores.ts';

export type Tema = {
  v: 3 | 4; /** px de 1rem na página. */ rem: number; /** px de um passo do espaçamento. */ passo: number; /** O projeto trocou a escala: só vale o valor exato. */ soValor: boolean;
  raios: [string, number][]; /** Nome, tamanho e altura da linha. */ textos: [string, number, number][]; sombras: [string, string][]; /** Nome e #rrggbb, das mais usadas para as menos. */ cores: [string, string][];
};
const S = (...l: [number, number, number, number, number][]) => l.map(([x, y, b, a, f]) => `${x} ${y}px ${b}px ${a}px rgba(0, 0, 0, ${f})`).join(', ');
const MD = S([0, 4, 6, -1, 0.1], [0, 2, 4, -2, 0.1]), LG = S([0, 10, 15, -3, 0.1], [0, 4, 6, -4, 0.1]), XL = S([0, 20, 25, -5, 0.1], [0, 8, 10, -6, 0.1]), XXL = S([0, 25, 50, -12, 0.25]), LEVE = S([0, 1, 3, 0, 0.1], [0, 1, 2, -1, 0.1]), FINA = S([0, 1, 2, 0, 0.05]);
const TEXTOS: [string, number, number][] = [['xs', 0.75, 1], ['sm', 0.875, 1.25], ['base', 1, 1.5], ['lg', 1.125, 1.75], ['xl', 1.25, 1.75], ['2xl', 1.5, 2], ['3xl', 1.875, 2.25], ['4xl', 2.25, 2.5], ['5xl', 3, 3], ['6xl', 3.75, 3.75], ['7xl', 4.5, 4.5], ['8xl', 6, 6], ['9xl', 8, 8]];
/** Os nomes que vêm com o Tailwind. */
export const temaPadrao = (v: 3 | 4, rem = 16): Tema => ({
  v, rem, passo: rem / 4, soValor: false,
  raios: (v === 4 ? [['none', 0], ['xs', 0.125], ['sm', 0.25], ['md', 0.375], ['lg', 0.5], ['xl', 0.75], ['2xl', 1], ['3xl', 1.5], ['4xl', 2]] : [['none', 0], ['sm', 0.125], ['', 0.25], ['md', 0.375], ['lg', 0.5], ['xl', 0.75], ['2xl', 1], ['3xl', 1.5]]).map(([n, r]) => [n as string, (r as number) * rem]),
  textos: TEXTOS.map(([n, t, l]) => [n, t * rem, l * rem]),
  sombras: v === 4 ? [['none', 'none'], ['xs', FINA], ['sm', LEVE], ['md', MD], ['lg', LG], ['xl', XL], ['2xl', XXL]] : [['none', 'none'], ['sm', FINA], ['', LEVE], ['md', MD], ['lg', LG], ['xl', XL], ['2xl', XXL]],
  cores: [['white', '#ffffff'], ['black', '#000000']],
});
const ESCALA3 = new Set([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 96]);
const igual = (a: number, b: number) => Math.abs(a - b) < 0.02;

/* ---------- uma classe por dentro ---------- */
export type Classe = { variantes: string[]; antes: '!' | ''; depois: '!' | ''; base: string };
/** md:hover:!pl-6 → variantes, importância e a classe em si. Os dois-pontos dentro de [] e () não separam. */
export function lerClasse(t: string): Classe {
  const v: string[] = []; let n = 0, i = 0;
  for (let k = 0; k < t.length; k++) { if (/[[(]/.test(t[k])) n++; else if (/[\])]/.test(t[k])) n--; else if (t[k] === ':' && !n) { v.push(t.slice(i, k)); i = k + 1; } }
  let base = t.slice(i); const antes = base.startsWith('!') ? '!' : '', depois = base.endsWith('!') ? '!' : ''; base = base.slice(antes.length, depois ? -1 : undefined);
  return { variantes: v, antes, depois, base };
}
const como = (modelo: string | null | undefined, base: string) => { if (!modelo) return base; const c = lerClasse(modelo); return [...c.variantes, c.antes + base + c.depois].join(':'); };

/* ---------- valores ---------- */
function espaco(v: number, t: Tema): string {
  const n = v / t.passo;
  if (!t.soValor) { if (v === 0) return '0'; if (v === 1) return 'px'; if (t.v === 4 ? igual(n * 2, Math.round(n * 2)) : ESCALA3.has(Math.round(n * 1000) / 1000)) return num(Math.round(n * 2) / 2); }
  return `[${num(v)}px]`;
}
const nomeDo = (l: [string, number, number?][], v: number) => l.find(([, n]) => igual(n, v))?.[0];
/** O nome da cor no projeto (orange-600), ou o valor exato. */
export const nomeDaCor = (c: string, t: Tema) => { const h = hex(c); if (h === '#00000000') return 'transparent'; return t.cores.find(([, x]) => mesmoValor('color', x, h))?.[0] ?? `[${corEscrita(h).replace(/\s+/g, '')}]`; };
const cola = (c: string) => `[${c.replace(/,\s+/g, ',').replace(/\s+/g, '_')}]`;

/* ---------- propriedades com lados ---------- */
type Grupo = { partes: string[]; /** Da que vale para tudo até a de um lado só: [raiz, lados que ela muda]. */ raizes: [string, number[]][]; /** Outros nomes para um lado só (ps, rounded-ss). */ outras?: string[]; valor: (v: string, t: Tema) => string };
const lados = (r: string): [string, number[]][] => [[r, [0, 1, 2, 3]], [`${r}x`, [1, 3]], [`${r}y`, [0, 2]], [`${r}t`, [0]], [`${r}r`, [1]], [`${r}b`, [2]], [`${r}l`, [3]]];
const QUATRO = ['top', 'right', 'bottom', 'left'];
const medida = (v: string, t: Tema) => (v === '100%' ? 'full' : v === 'auto' ? 'auto' : v === 'fit-content' ? 'fit' : espaco(px(v), t));
export const GRUPOS: Grupo[] = [
  { partes: QUATRO.map((l) => `padding-${l}`), raizes: lados('p'), outras: ['ps', 'pe'], valor: (v, t) => espaco(px(v), t) },
  { partes: QUATRO.map((l) => `margin-${l}`), raizes: lados('m'), outras: ['ms', 'me'], valor: medida },
  { partes: ['row-gap', 'column-gap'], raizes: [['gap', [0, 1]], ['gap-y', [0]], ['gap-x', [1]]], valor: (v, t) => espaco(px(v), t) },
  { partes: ['width', 'height'], raizes: [['size', [0, 1]], ['w', [0]], ['h', [1]]], valor: medida },
  { partes: QUATRO.map((l) => `border-${l}-width`), raizes: [['border', [0, 1, 2, 3]], ['border-x', [1, 3]], ['border-y', [0, 2]], ['border-t', [0]], ['border-r', [1]], ['border-b', [2]], ['border-l', [3]]], outras: ['border-s', 'border-e'], valor: (v, t) => { const n = px(v); return n === 1 ? '' : (t.v === 4 ? Number.isInteger(n) : [0, 2, 4, 8].includes(n)) ? num(n) : `[${num(n)}px]`; } },
  { partes: ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map((c) => `border-${c}-radius`), raizes: [['rounded', [0, 1, 2, 3]], ['rounded-t', [0, 1]], ['rounded-r', [1, 2]], ['rounded-b', [2, 3]], ['rounded-l', [0, 3]], ['rounded-tl', [0]], ['rounded-tr', [1]], ['rounded-br', [2]], ['rounded-bl', [3]]], outras: ['rounded-s', 'rounded-e', 'rounded-ss', 'rounded-se', 'rounded-ee', 'rounded-es'], valor: (v, t) => { const n = px(v); return n >= 999 ? 'full' : nomeDo(t.raios, n) ?? `[${num(n)}px]`; } },
];
export const grupoDe = (prop: string) => GRUPOS.find((g) => g.partes.includes(prop));
/** A raiz de uma classe deste grupo: "px-6" → "px". Vazio se a classe for de outra coisa. */
function raizDe(g: Grupo, classe: string): string {
  const b = lerClasse(classe).base.replace(/^-/, ''), l = [...g.raizes.map(([r]) => r), ...(g.outras ?? [])].sort((a, c) => c.length - a.length);
  return l.find((r) => b === r || b.startsWith(`${r}-`)) ?? '';
}
const monta = (raiz: string, v: string, neg: boolean) => `${neg ? '-' : ''}${raiz}${v === '' ? '' : `-${v}`}`;

/* ---------- o que muda ---------- */
export type Troca = { /** Classe que sai. */ sai?: string; /** Classe que entra: no lugar da que sai, ou depois desta (null = no fim). */ entra?: string; depois?: string | null };
export type Contexto = { tema: Tema; /** A classe que manda agora em cada propriedade. */ manda: Record<string, string | null | undefined>; /** As classes do elemento que estão valendo agora. */ ativas: string[]; /** O estilo que a página mostra agora. */ css: Record<string, string> };
export type Saida = { trocas: Troca[]; /** O que a página mostra enquanto não salva: tira estas classes e põe este estilo. */ tirar: string[]; por: Record<string, string> };

/** Lados que mudaram, com o menor número de classes: a que manda em todos eles muda; senão entra uma mais específica ao lado. */
function comLados(g: Grupo, mud: Record<string, string>, c: Contexto, s: Saida): void {
  const manda = g.partes.map((x) => { const m = c.manda[x]; return m && raizDe(g, m) ? m : null; }), falta = new Map(g.partes.map((x, i) => [i, mud[x]] as const).filter((x): x is [number, string] => x[1] !== undefined));
  const neg = (v: string) => px(v) < 0, val = (v: string) => g.valor(neg(v) ? `${-px(v)}px` : v, c.tema);
  /** As classes para um punhado de lados: primeiro as que valem para vários. */
  const para = (is: number[]) => { const l: string[] = [], r = new Set(is); for (const [raiz, ps] of g.raizes) if (ps.every((i) => r.has(i) && falta.get(i) === falta.get(ps[0]))) { l.push(monta(raiz, val(falta.get(ps[0])!), neg(falta.get(ps[0])!))); ps.forEach((i) => r.delete(i)); } return l; };
  for (const m of new Set(manda.filter((x): x is string => !!x))) {
    const suas = manda.flatMap((x, i) => (x === m ? [i] : [])); if (!suas.every((i) => falta.has(i))) continue;
    const um = suas.every((i) => falta.get(i) === falta.get(suas[0])), raiz = raizDe(g, m), v = falta.get(suas[0])!;
    s.trocas.push({ sai: m, entra: um ? como(m, monta(raiz, val(v), neg(v))) : para(suas).map((x) => como(m, x)).join(' ') }); s.tirar.push(m); suas.forEach((i) => falta.delete(i));
  }
  // o que sobrou fica ao lado da classe que manda, com as mesmas condições (md:, hover:)
  const grupos = new Map<string | null, number[]>(); for (const i of falta.keys()) grupos.set(manda[i], [...(grupos.get(manda[i]) ?? []), i]);
  for (const [m, is] of grupos) {
    for (const x of para(is)) s.trocas.push({ depois: m, entra: como(m, x) });
  }
  for (const x of g.partes) if (mud[x] !== undefined) s.por[x] = mud[x];
}

const PESOS: Record<string, string> = { 100: 'thin', 200: 'extralight', 300: 'light', 400: 'normal', 500: 'medium', 600: 'semibold', 700: 'bold', 800: 'extrabold', 900: 'black' };
const LINHAS: [string, number][] = [['none', 1], ['tight', 1.25], ['snug', 1.375], ['normal', 1.5], ['relaxed', 1.625], ['loose', 2]];
const LETRAS: [string, number][] = [['tighter', -0.05], ['tight', -0.025], ['normal', 0], ['wide', 0.025], ['wider', 0.05], ['widest', 0.1]];
const JUSTIFICA: Record<string, string> = { normal: 'normal', 'flex-start': 'start', start: 'start', center: 'center', 'flex-end': 'end', end: 'end', 'space-between': 'between', 'space-around': 'around', 'space-evenly': 'evenly', stretch: 'stretch', baseline: 'baseline' };
const SOZINHAS: Record<string, (v: string, c: Contexto) => string> = {
  'font-weight': (v) => `font-${PESOS[v] ?? `[${v}]`}`,
  'line-height': (v, { tema: t }) => { if (/px$/.test(v)) { const n = px(v) / t.passo; return `leading-${!t.soValor && Number.isInteger(n) && (t.v === 4 || (n >= 3 && n <= 10)) ? n : `[${num(px(v))}px]`}`; } return `leading-${LINHAS.find(([, n]) => igual(n, px(v)))?.[0] ?? `[${num(px(v))}]`}`; },
  'letter-spacing': (v, { css }) => { const em = /em$/.test(v) ? px(v) : px(v) / (px(css['font-size']) || 16); return `tracking-${LETRAS.find(([, n]) => Math.abs(n - em) < 0.0012)?.[0] ?? `[${/em$/.test(v) ? v : `${num(px(v))}px`}]`}`; },
  'text-align': (v) => `text-${v === 'start' ? 'left' : v}`,
  color: (v, { tema }) => `text-${nomeDaCor(v, tema)}`,
  'background-color': (v, { tema }) => `bg-${nomeDaCor(v, tema)}`,
  'border-color': (v, { tema }) => `border-${nomeDaCor(v, tema)}`,
  'border-style': (v) => `border-${v}`,
  opacity: (v, { tema: t }) => { const n = Math.round(px(v) * 100); return `opacity-${t.v === 4 || n % 5 === 0 ? n : `[${num(n / 100)}]`}`; },
  'justify-content': (v) => `justify-${JUSTIFICA[v] ?? 'start'}`,
  'align-items': (v) => `items-${v === 'normal' ? 'stretch' : JUSTIFICA[v] ?? 'start'}`,
  'justify-items': (v) => `justify-items-${JUSTIFICA[v] ?? 'start'}`,
  'flex-direction': (v) => `flex-${v.replace('column', 'col')}`,
};
/**
 * As classes do Tailwind que cuidam só daquela propriedade. Quem manda nela pode ser de outra família e cuidar de mais
 * coisas (text-3xl na altura da linha, border no estilo da borda, place-items nos dois alinhamentos, btn de um plugin).
 */
const FAMILIA: Record<string, RegExp> = {
  'font-size': /^text-/, 'font-weight': /^font-/, 'line-height': /^leading-/, 'letter-spacing': /^tracking-/, 'text-align': /^text-(?:left|center|right|justify|start|end)$/, color: /^text-/, 'background-color': /^bg-/, 'border-color': /^border-/,
  'border-style': /^border-(?:solid|dashed|dotted|double|hidden|none)$/, opacity: /^opacity-/, 'justify-content': /^justify-(?!items-|self-)/, 'align-items': /^items-/, 'justify-items': /^justify-items-/, 'flex-direction': /^flex-(?:row|col)/,
  'flex-grow': /^(?:flex-)?grow(?:-|$)/, 'flex-basis': /^basis-/,
};
const daFamilia = (prop: string, m: string | null | undefined): m is string => !!m && FAMILIA[prop].test(lerClasse(m).base);
/** A classe que manda sai quando é da família da nova. Senão ela fica, e a nova entra ao lado, com as mesmas condições (md:, hover:). */
function poe(prop: string, m: string | null | undefined, entra: string, s: Saida): void {
  if (daFamilia(prop, m)) { s.trocas.push({ sai: m, entra }); s.tirar.push(m); } else s.trocas.push({ depois: m ?? null, entra });
}
/** Uma propriedade que uma classe só resolve. */
function sozinha(prop: string, v: string, c: Contexto, s: Saida): void {
  const m = c.manda[prop]; poe(prop, m, como(m, SOZINHAS[prop](v, c)), s); s.por[prop] = v;
}
/** O tamanho do texto leva a altura da linha junto (text-lg), como o Tailwind faz: a prévia mostra os dois. */
function tamanho(v: string, c: Contexto, s: Saida): void {
  const m = c.manda['font-size'], junto = daFamilia('font-size', m) ? /^text-(?:\[[^\]]*\]|[^/]+)(\/.+)$/.exec(lerClasse(m).base)?.[1] ?? '' : '', nome = c.tema.soValor ? undefined : nomeDo(c.tema.textos, px(v));
  const entra = como(m, `text-${nome ?? `[${num(px(v))}px]`}${junto}`), linha = nome !== undefined ? c.tema.textos.find((x) => x[0] === nome)?.[2] : 0;
  poe('font-size', m, entra, s); s.por['font-size'] = v;
  if (linha && !junto && s.por['line-height'] === undefined && !c.ativas.some((x) => /^leading-/.test(lerClasse(x).base))) s.por['line-height'] = `${num(linha)}px`;
}
function sombra(v: string, c: Contexto, s: Saida): void {
  const minhas = c.ativas.filter((x) => /^shadow(?:-|$)/.test(lerClasse(x).base)), cor = (x: string) => { const b = lerClasse(x).base; return b !== 'shadow' && !/^shadow-(?:\[(?!#|rgb|hsl|var|color)|\d?xs|sm|md|lg|\d?xl|inner|none)/.test(b); };
  const m = minhas.filter((x) => !cor(x)).pop() ?? null, nome = c.tema.soValor ? undefined : c.tema.sombras.find(([, x]) => mesmoValor('box-shadow', x, v))?.[0], cam = lerSombra(v);
  const entra = como(m, nome !== undefined ? `shadow${nome && `-${nome}`}` : `shadow-${cola(sombraCss(cam))}`);
  s.trocas.push(m ? { sai: m, entra } : { depois: null, entra }); if (m) s.tirar.push(m);
  // a cor da sombra (shadow-black/10) mudaria a nova: ela já está no valor
  for (const x of minhas) if (cor(x)) { s.trocas.push({ sai: x }); s.tirar.push(x); }
  s.por['box-shadow'] = sombraCss([...lerSombra(c.css['box-shadow']).filter(ehAnel), ...cam]);
}
function degrade(v: string, c: Contexto, s: Saida): boolean {
  const d = lerDegrade(v), at = (re: RegExp) => c.ativas.filter((x) => re.test(lerClasse(x).base)).pop() ?? null, base = c.manda['background-image'] ?? null;
  const dir = at(/^bg-(?:gradient-to|linear)-/), de = at(/^from-(?!\[?[\d.]+%)/), via = at(/^via-(?!\[?[\d.]+%|none)/), ate = at(/^to-(?!\[?[\d.]+%)/), pos = c.ativas.filter((x) => /^(?:from|via|to)-\[?[\d.]+%/.test(lerClasse(x).base));
  const troca = (m: string | null, entra?: string) => { if (m) { s.trocas.push({ sai: m, ...(entra ? { entra: como(m, entra) } : {}) }); s.tirar.push(m); } else if (entra) s.trocas.push({ depois: null, entra }); };
  if (!d) { if (v !== 'none') return false; for (const x of [dir, de, via, ate, ...pos]) troca(x); if (base && base !== dir) troca(base); s.por['background-image'] = 'none'; return true; }
  const eram: Degrade | null = lerDegrade(c.css['background-image']), cor = (i: number) => nomeDaCor(d.cores[i].cor, c.tema), u = d.cores.length - 1;
  const livre = u > 2 || d.cores.some((x) => x.pos) || pos.length > 0 || (!/^[a-z]+$/.test(d.para) && c.tema.v === 3) || (!!base && base !== dir);
  if (livre) { const m = base ?? dir; troca(m, `bg-${cola(degradeCss(d))}`); for (const x of [de, via, ate, ...pos]) troca(x); s.por['background-image'] = degradeCss(d); return true; }
  const eraEste = !!eram && !!dir;
  if (!eraEste || eram.para !== d.para) troca(dir, c.tema.v === 4 ? `bg-linear-${/^[a-z]+$/.test(d.para) ? `to-${d.para}` : num(px(d.para))}` : `bg-gradient-to-${d.para}`);
  if (!eraEste || !de || !mesmoValor('color', eram.cores[0].cor, d.cores[0].cor)) troca(de, `from-${cor(0)}`);
  if (u === 2) { if (!via || !eram || eram.cores.length !== 3 || !mesmoValor('color', eram.cores[1].cor, d.cores[1].cor)) troca(via, `via-${cor(1)}`); } else if (via) troca(via);
  if (!eraEste || !ate || !mesmoValor('color', eram.cores[eram.cores.length - 1].cor, d.cores[u].cor)) troca(ate, `to-${cor(u)}`);
  s.por['background-image'] = degradeCss(d, c.tema.v === 4 ? 'in oklab' : ''); return true;
}

/** As classes que escrevem as três partes do flex de uma vez: crescer, encolher e base. */
const FLEX: Record<string, [string, string, string]> = { 'flex-1': ['1', '1', '0%'], 'flex-auto': ['1', '1', 'auto'], 'flex-initial': ['0', '1', 'auto'], 'flex-none': ['0', '0', 'auto'] };
const cresce = (v: string, t: Tema) => (v === '1' ? 'grow' : v === '0' || (t.v === 4 && /^\d+$/.test(v)) ? `grow-${v}` : `grow-[${v}]`);
const base = (v: string, t: Tema) => `basis-${v === 'auto' ? 'auto' : /px$/.test(v) ? espaco(px(v), t) : `[${v}]`}`;
/**
 * Crescer e base de um item de flex. Quem manda costuma ser uma classe só para as duas (flex-1): ela vira a que diz o
 * mesmo com a parte nova (flex-initial). Sem uma assim, a classe fica e a da parte entra ao lado: no CSS do Tailwind,
 * grow-0 e basis-auto vêm depois de flex-1 e ganham dela.
 */
function flexivel(valores: Record<string, string>, c: Contexto, s: Saida): void {
  const pedido = { 'flex-grow': valores['flex-grow'], 'flex-basis': valores['flex-basis'] }, feito = new Set<string>();
  for (const m of new Set([c.manda['flex-grow'], c.manda['flex-basis']])) {
    const tres = m ? FLEX[lerClasse(m).base] : undefined; if (!m || !tres) continue;
    const g = c.manda['flex-grow'] === m ? pedido['flex-grow'] : undefined, b = c.manda['flex-basis'] === m ? pedido['flex-basis'] : undefined; if (g === undefined && b === undefined) continue;
    const fica = [g ?? tres[0], tres[1], b ?? tres[2]], nome = Object.keys(FLEX).find((k) => FLEX[k].every((x, i) => x === fica[i])); if (!nome) continue;
    if (nome !== lerClasse(m).base) { s.trocas.push({ sai: m, entra: como(m, nome) }); s.tirar.push(m); }
    if (g !== undefined) feito.add('flex-grow'); if (b !== undefined) feito.add('flex-basis');
  }
  for (const x of ['flex-grow', 'flex-basis'] as const) {
    const v = pedido[x]; if (v === undefined) continue;
    if (!feito.has(x)) { const m = c.manda[x]; poe(x, m, como(m, x === 'flex-grow' ? cresce(v, c.tema) : base(v, c.tema)), s); }
    s.por[x] = v;
  }
}

/** As trocas de classe para o elemento ficar assim. `nao`: propriedades que nenhuma classe resolve com certeza. */
export function trocasPara(valores: Record<string, string>, c: Contexto): Saida & { nao: string[] } {
  const s: Saida = { trocas: [], tirar: [], por: {} }, nao: string[] = [];
  for (const g of GRUPOS) if (g.partes.some((x) => valores[x] !== undefined)) comLados(g, valores, c, s);
  // a altura da linha vem antes: quem pediu uma não recebe a do tamanho do texto
  for (const x of Object.keys(SOZINHAS)) if (valores[x] !== undefined) sozinha(x, valores[x], c, s);
  if (valores['font-size'] !== undefined) tamanho(valores['font-size'], c, s);
  if (valores['box-shadow'] !== undefined) sombra(valores['box-shadow'], c, s);
  if (valores['background-image'] !== undefined && !degrade(valores['background-image'], c, s)) nao.push('background-image');
  if (valores['flex-grow'] !== undefined || valores['flex-basis'] !== undefined) flexivel(valores, c, s);
  for (const x of Object.keys(valores)) if (!SOZINHAS[x] && !grupoDe(x) && !/^(font-size|box-shadow|background-image|flex-grow|flex-basis)$/.test(x)) nao.push(x);
  return { ...s, nao };
}
