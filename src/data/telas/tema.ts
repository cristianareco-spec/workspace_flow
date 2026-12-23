/**
 * As cores, sombras, cantos e medidas do projeto (0.42): o painel oferece primeiro o que o projeto já usa, e o código
 * ganha o nome que o projeto dá (bg-primary, var(--laranja)) em vez de um valor solto.
 */
import type { SyntaxNode } from '@lezer/common';
import { ler } from './codigo.ts';
import type { Io } from './achar.ts';
import type { TemaDaPagina } from './pagina.ts';
import { temaPadrao, type Tema } from './tailwind.ts';
import { ehAnel, hex, lerSombra, sombraCss } from './valores.ts';

export type Amostra = { /** Nome no projeto. Vazio: só o valor. */ nome: string; valor: string };
export type Paleta = { tema: Tema | null; vars: [string, string][]; /** Cores do projeto, das mais usadas para as menos. */ cores: Amostra[]; /** As outras que o Tailwind dele tem, por família. */ familias: { nome: string; cores: Amostra[] }[]; sombras: Amostra[]; raios: number[] };
type Pedido = ['cor' | 'medida' | 'sombra', string];

/** As variáveis de um @theme, ou do arquivo de temas do Tailwind 4. */
export function variaveisDo(css: string, soTheme = false): Record<string, string> {
  const l = ler(css, 'tema.css'), out: Record<string, string> = {}; if (!l) return out;
  const colhe = (b: SyntaxNode | null) => { for (const d of b?.getChildren('Declaration') ?? []) { const n = d.getChild('VariableName') ?? d.getChild('PropertyName'), t = css.slice(d.from, d.to), i = t.indexOf(':'); if (n && i > 0) out[t.slice(0, i).trim()] = t.slice(i + 1).replace(/\s+/g, ' ').trim(); } };
  l.arvore.iterate({ enter: (r) => { if (r.name === 'AtRule' && /^@theme\b/.test(css.slice(r.from, r.from + 8))) colhe(r.node.getChild('Block')); else if (!soTheme && r.name === 'RuleSet' && /^\s*:root\b/.test(css.slice(r.from, r.from + 12))) colhe(r.node.getChild('Block')); } });
  return out;
}
type Literal = string | number | { [k: string]: Literal } | Literal[] | undefined;
/** O valor de um objeto escrito por extenso. O que só existe rodando fica de fora. */
function literal(n: SyntaxNode | null, t: string): Literal {
  if (!n) return undefined; const cru = t.slice(n.from, n.to);
  if (n.name === 'String') return cru.slice(1, -1); if (n.name === 'Number') return Number(cru);
  if (n.name === 'ArrayExpression') { const l: Literal[] = []; for (let f = n.firstChild; f; f = f.nextSibling) if (!/^[[\],]$/.test(f.name)) l.push(literal(f, t)); return l; }
  if (n.name !== 'ObjectExpression') return undefined;
  return Object.fromEntries(n.getChildren('Property').map((p) => [t.slice(p.firstChild!.from, p.firstChild!.to).replace(/^['"]|['"]$/g, ''), p.getChild(':') ? literal(p.lastChild, t) : undefined]));
}
/** theme e prefix do tailwind.config, como estão escritos. */
export function configDo(texto: string, arquivo: string): { theme?: Record<string, Literal>; prefixo: boolean } {
  const l = ler(texto, arquivo); let achou: SyntaxNode | null = null, prefixo = false;
  l?.arvore.iterate({ enter: (r) => { if (r.name !== 'Property') return; const k = r.node.firstChild, n = k ? texto.slice(k.from, k.to) : ''; if (n === 'theme' && !achou) { achou = r.node.lastChild; return false; } if (n === 'prefix' && r.node.lastChild?.name === 'String' && texto.slice(r.node.lastChild.from + 1, r.node.lastChild.to - 1)) prefixo = true; } });
  const v = literal(achou, texto); return { ...(v && typeof v === 'object' && !Array.isArray(v) ? { theme: v } : {}), prefixo };
}
const achatar = (o: Literal, pre = ''): [string, string][] => (!o || typeof o !== 'object' || Array.isArray(o) ? [] : Object.entries(o).flatMap(([k, v]) => { const n = k === 'DEFAULT' ? pre.replace(/-$/, '') : pre + k; return typeof v === 'string' ? [[n, v] as [string, string]] : achatar(v, `${n}-`); }));
/** hsl(var(--x) / <alpha-value>) é um molde do Tailwind 3: aqui vale a cor cheia. */
const cheia = (v: string) => v.replace(/\s*\/\s*<alpha-value>/, '').replace('<alpha-value>', '1');

/** A versão do Tailwind do projeto. 0: não usa. */
async function versao(io: Io, t: TemaDaPagina): Promise<0 | 3 | 4> {
  const de = (s?: string) => { const n = /(\d+)\./.exec(s ?? '')?.[1] ?? /(\d+)/.exec(s ?? '')?.[1]; return n === '3' ? 3 : n === '4' ? 4 : 0; };
  try { const r = await io.ler('node_modules/tailwindcss/package.json'), v = r && de((JSON.parse(r.texto) as { version?: string }).version); if (v) return v; } catch { /* sem a pasta: vale o package.json */ }
  try { const r = await io.ler('package.json'), p = JSON.parse(r?.texto ?? '{}') as Record<string, Record<string, string>>, v = de(p.dependencies?.tailwindcss ?? p.devDependencies?.tailwindcss); if (v) return v; } catch { /* sem package.json */ }
  return t.tw ? (Number(t.tw) as 3 | 4) : 0;
}

export async function montarPaleta(io: Io, t: TemaDaPagina, valores: (l: Pedido[]) => Promise<string[]>): Promise<Paleta> {
  const v = await versao(io, t), nomesCor: [string, string][] = [], raios: [string, string][] = [], sombras: [string, string][] = [], textos: [string, string, string][] = []; let tema: Tema | null = v ? temaPadrao(v, t.rem) : null, passo = '', limpas = new Set<string>(), prefixo = false; const proprias = new Set<string>();
  if (v === 4) {
    const padrao = variaveisDo((await io.ler('node_modules/tailwindcss/theme.css'))?.texto ?? ''), meus: Record<string, string> = {};
    for (const f of new Set((await io.buscar('tailwindcss')).map((x) => x.arquivo).filter((f) => /\.p?css$/.test(f) && !/node_modules/.test(f)).concat((await io.buscar('@theme')).map((x) => x.arquivo).filter((f) => /\.p?css$/.test(f) && !/node_modules/.test(f))))) { const c = (await io.ler(f))?.texto ?? ''; if (/prefix\([\w-]+\)/.test(c)) prefixo = true; Object.assign(meus, variaveisDo(c, true)); }
    // --color-*: initial tira os nomes que vêm com o Tailwind
    limpas = new Set(Object.keys(meus).filter((k) => k.endsWith('-*')).map((k) => k.slice(0, -1))); const todas = { ...Object.fromEntries(Object.entries(padrao).filter(([k]) => ![...limpas].some((p) => k.startsWith(p)) && !limpas.has('--*'))), ...meus };
    for (const [k, x] of Object.entries(todas)) { if (/\*/.test(k)) continue; const m = /^--(color|radius|shadow|text)-(.+)$/.exec(k); if (k === '--spacing') passo = x; if (!m) continue; if (m[1] === 'color') { nomesCor.push([m[2], x]); if (k in meus) proprias.add(m[2]); } else if (m[1] === 'radius') raios.push([m[2], x]); else if (m[1] === 'shadow') sombras.push([m[2], x]); else if (!/^shadow|--/.test(m[2])) textos.push([m[2], x, todas[`${k}--line-height`] ?? '']); }
  } else if (v === 3) {
    const cru = (await io.ler('node_modules/tailwindcss/lib/public/colors.js'))?.texto ?? ''; let fam = '';
    for (const l of cru.split('\n')) { const f = /^\s{4}(\w+): \{/.exec(l), c = /^\s+(\d+): "(#[\da-f]+)"/.exec(l); if (f) fam = f[1]; else if (c && fam) nomesCor.push([`${fam}-${c[1]}`, c[2]]); }
    for (const f of ['js', 'ts', 'cjs', 'mjs'].map((e) => `tailwind.config.${e}`)) {
      const r = await io.ler(f); if (!r) continue; const { theme, prefixo: p } = configDo(r.texto, f); prefixo = p; if (!theme) break; const mais = (theme.extend ?? {}) as Record<string, Literal>;
      const junta = (k: string, l: [string, string][], muda: () => void) => { if (k in theme) { l.length = 0; muda(); l.push(...achatar(theme[k])); } l.push(...achatar(mais[k]).filter(([n]) => { const i = l.findIndex(([x]) => x === n); if (i >= 0) l.splice(i, 1); return true; })); };
      junta('colors', nomesCor, () => undefined); for (const [n] of [...achatar(theme.colors), ...achatar(mais.colors)]) proprias.add(n);
      const r0 = temaPadrao(3, t.rem); raios.push(...r0.raios.map(([n, x]) => [n, `${x}px`] as [string, string])); junta('borderRadius', raios, () => undefined); sombras.push(...r0.sombras); junta('boxShadow', sombras, () => undefined);
      if (theme.spacing || theme.fontSize || (mais.fontSize && !Object.keys(mais.fontSize).every((x) => !/^(xs|sm|base|lg|\d?xl)$/.test(x)))) tema!.soValor = true;
      break;
    }
  }
  if (prefixo) tema = null;
  // a página transforma tudo no que se vê: var(), calc() e oklch() viram medida e #rrggbb
  const vars = Object.entries(t.vars).filter(([k]) => !/^--(color|radius|text|spacing|font|leading|tracking|ease|animate|blur|container|default|breakpoint|perspective|aspect)-/.test(k) && k !== '--spacing' && !/^--(tw|tl|radix|vaul|swiper|toastify|rdp)-/.test(k)).slice(0, 160);
  const ped: Pedido[] = [...nomesCor.map(([, x]) => ['cor', cheia(x)] as Pedido), ...raios.map(([, x]) => ['medida', x] as Pedido), ...sombras.map(([, x]) => ['sombra', x] as Pedido), ...textos.flatMap(([, x]) => [['medida', x] as Pedido]), ['medida', passo || '0.25rem'], ...vars.map(([, x]) => ['cor', x] as Pedido)], r = await valores(ped); let i = 0; const lote = (n: number) => r.slice(i, (i += n));
  const cores = lote(nomesCor.length).map((c, k) => [nomesCor[k][0], c] as [string, string]).filter(([, c]) => !!c), rs = lote(raios.length).map((x, k) => [raios[k][0], Number(x)] as [string, number]).filter(([, x], k) => r[nomesCor.length + k] !== '' && Number.isFinite(x)), ss = lote(sombras.length).map((x, k) => [sombras[k][0], sombraCss(lerSombra(x))] as [string, string]), ts = lote(textos.length), p = Number(lote(1)[0]) || t.rem / 4, vs = lote(vars.length);
  const uso = new Map(t.nomes), peso = (n: string) => (uso.get(n) ?? 0) + (proprias.has(n) ? 0.5 : 0); cores.sort((a, b) => peso(b[0]) - peso(a[0]));
  if (tema) {
    if (cores.length) tema.cores = [...cores, ...tema.cores.filter(([n]) => !cores.some(([x]) => x === n))];
    if (rs.length) { const nomes = new Map(rs); if (v === 4) nomes.set('none', 0); tema.raios = [...nomes]; } if (ss.length) { const nomes = new Map(ss); nomes.set('none', 'none'); tema.sombras = [...nomes]; } tema.passo = p;
    if (v === 4 && textos.length) tema.textos = textos.map(([n, , alt], k) => { const tam = Number(ts[k]), a = /^calc\(([\d.]+) \/ ([\d.]+)\)$/.exec(alt), f = a ? Number(a[1]) / Number(a[2]) : Number(alt); return [n, tam, alt ? (/(rem|px)$/.test(alt) ? parseFloat(alt) * (/rem$/.test(alt) ? t.rem : 1) : f * tam) : 0] as [string, number, number]; }).filter((x) => x[1] > 0 && Number.isFinite(x[2]));
  }
  const nome = (h: string) => tema?.cores.find(([, c]) => c === h)?.[0] ?? '', deVar = vars.map(([k], j) => [`var(${k})`, vs[j]] as [string, string]).filter(([, c]) => !!hex(c) && c !== '#00000000'), vistas = new Set<string>(), minhas: Amostra[] = [];
  const poe = (n: string, c: string) => { if (c.length > 7 || vistas.has(c)) return; vistas.add(c); minhas.push({ nome: n, valor: c }); };
  for (const [c] of t.cores) poe(nome(c) || deVar.find(([, x]) => x === c)?.[0] || '', c); for (const n of proprias) { const c = cores.find(([x]) => x === n)?.[1]; if (c) poe(n, c); } for (const [n, c] of deVar) poe(n, c);
  const fam = new Map<string, Amostra[]>(); for (const [n, c] of [...cores].sort((a, b) => Number(/-(\d+)$/.exec(a[0])?.[1] ?? 0) - Number(/-(\d+)$/.exec(b[0])?.[1] ?? 0))) { const m = /^([a-z]+)-(\d+)$/.exec(n); if (m && !proprias.has(n)) fam.set(m[1], [...(fam.get(m[1]) ?? []), { nome: n, valor: c }]); }
  const usadas: Amostra[] = []; for (const [s] of t.sombras) { const c = lerSombra(s).filter((x) => !ehAnel(x)), x = sombraCss(c); if (c.length && !usadas.some((y) => y.valor === x)) usadas.push({ nome: tema?.sombras.find(([, y]) => y === x)?.[0] ?? '', valor: x }); }
  return { tema, vars: deVar, cores: minhas.slice(0, 24), familias: [...fam].map(([n, l]) => ({ nome: n, cores: l })), sombras: usadas.slice(0, 6), raios: t.raios.map(([n]) => n).filter((n) => n < 200).slice(0, 6) };
}
