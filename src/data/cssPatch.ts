/**
 * Edição visual → código: altera declarações dentro de uma regra de um arquivo CSS, sem reescrever o resto.
 * Funções puras (testadas em tests/css-patch-0.19.mjs).
 */
const norm = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([,>+~])\s*/g, '$1').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s*:\s*/g, ':').trim().toLowerCase();

/** Blocos `prelúdio { … }` entre from e to, só no primeiro nível desse trecho. */
function blocks(text: string, from: number, to: number) {
  const out: { prelude: string; open: number; close: number }[] = [];
  let depth = 0, start = from, open = -1, prelude = '';
  for (let i = from; i < to; i++) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2); i = e < 0 ? to : e + 1; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < to && text[j] !== c) { if (text[j] === '\\') j++; j++; } i = j; continue; }
    if (c === '{') { if (depth === 0) { prelude = text.slice(start, i); open = i; } depth++; }
    else if (c === '}') { depth--; if (depth === 0 && open >= 0) { out.push({ prelude, open, close: i }); start = i + 1; open = -1; } if (depth < 0) depth = 0; }
    else if (c === ';' && depth === 0) start = i + 1;
  }
  return out;
}
/** Acha a regra pelo seletor (ignorando espaços e comentários). Com `media`, procura dentro desse bloco @media. A última vence, como no CSS. */
export function findRule(text: string, selector: string, media?: string): { open: number; close: number } | null {
  let from = 0, to = text.length;
  if (media) { const m = blocks(text, 0, text.length).filter((b) => norm(b.prelude) === norm(media)).pop(); if (!m) return null; from = m.open + 1; to = m.close; }
  const want = norm(selector);
  const hit = blocks(text, from, to).filter((b) => norm(b.prelude) === want).pop();
  return hit ? { open: hit.open, close: hit.close } : null;
}
function setDecls(body: string, changes: Record<string, string>) {
  let out = body;
  const multi = body.includes('\n');
  const indent = (/\n([ \t]+)[\w-]/.exec(body) || [])[1] ?? '  ';
  for (const [prop, value] of Object.entries(changes)) {
    const re = new RegExp(`(^|[;{\\s])(${prop.replace(/[-]/g, '\\-')}\\s*:\\s*)([^;}]*)`, 'gi');
    let last: RegExpExecArray | null = null, m: RegExpExecArray | null;
    while ((m = re.exec(out))) last = m;
    if (last) { const at = last.index + last[1].length + last[2].length; const imp = /\s*!important\s*$/i.exec(last[3])?.[0] ?? ''; out = out.slice(0, at) + value + imp + out.slice(at + last[3].length); continue; }
    const trimmed = out.replace(/\s+$/, ''); const tail = out.slice(trimmed.length);
    const semi = trimmed.trim() === '' || trimmed.endsWith(';') ? '' : ';';
    out = multi ? `${trimmed}${semi}\n${indent}${prop}: ${value};${tail || '\n'}` : `${trimmed}${semi} ${prop}: ${value}; `;
  }
  return out;
}
/** Aplica as mudanças na regra. Se a regra (ou o bloco @media) não existir, cria no fim do arquivo. */
export function patchCss(text: string, selector: string, changes: Record<string, string>, media?: string): string {
  if (!Object.keys(changes).length) return text;
  const r = findRule(text, selector, media);
  if (r) return text.slice(0, r.open + 1) + setDecls(text.slice(r.open + 1, r.close), changes) + text.slice(r.close);
  const decls = Object.entries(changes).map(([p, v]) => `${p}: ${v};`);
  const nl = text.endsWith('\n') || !text ? '' : '\n';
  if (!media) return `${text}${nl}${selector} { ${decls.join(' ')} }\n`;
  const m = blocks(text, 0, text.length).filter((b) => norm(b.prelude) === norm(media)).pop();
  if (m) return `${text.slice(0, m.close).replace(/\s+$/, '')}\n  ${selector} { ${decls.join(' ')} }\n${text.slice(m.close)}`;
  return `${text}${nl}${media} {\n  ${selector} { ${decls.join(' ')} }\n}\n`;
}

/* ---------- Estado da regra (normal, hover, foco…) ---------- */
export type Estado = 'normal' | 'hover' | 'focus' | 'active' | 'disabled';
export const ESTADO_PT: Record<Estado, string> = { normal: 'Normal', hover: 'Com o mouse em cima', focus: 'Com foco (teclado)', active: 'Ao clicar', disabled: 'Desativado' };
const PSEUDO: [RegExp, Estado][] = [[/:hover\b/, 'hover'], [/:focus(-visible|-within)?\b/, 'focus'], [/:active\b/, 'active'], [/:disabled\b|\[disabled\]/, 'disabled']];
/** Estado de um seletor: "normal" se alguma parte (separada por vírgula) vale sem o mouse em cima. */
export function estadoDe(selector: string): Estado {
  const partes = selector.split(',').map((x) => x.trim()).filter(Boolean);
  const de = (x: string): Estado => PSEUDO.find(([re]) => re.test(x))?.[1] ?? 'normal';
  const todos = partes.map(de);
  return todos.includes('normal') || !todos.length ? 'normal' : todos[0];
}
/** O mesmo seletor sem os estados de interação: serve para saber se a regra é deste elemento mesmo sem o mouse em cima. */
export function semEstado(selector: string): string {
  return selector.replace(/:(hover|focus-visible|focus-within|focus|active)\b/g, '');
}
export type RegraVista = { selector: string; file: string; props?: string[] };
/**
 * Qual regra recebe a mudança: a última regra do projeto que seja "deste elemento" e do estado pedido.
 * Nunca cai numa regra de hover/foco por acaso (o mouse está sempre em cima do elemento durante a edição).
 */
export function escolherRegra<T extends RegraVista>(rules: T[], el: { classes: string[]; id?: string }, estado: Estado = 'normal'): T | null {
  const ok = rules.filter((r) => r.file && !/node_modules/.test(r.file) && !/^(\*|html|body|:root)\b/.test(r.selector.trim()) && estadoDe(r.selector) === estado);
  const own = ok.filter((r) => el.classes.some((c) => r.selector.includes('.' + c)) || (!!el.id && r.selector.includes('#' + el.id)));
  return own[own.length - 1] ?? ok[ok.length - 1] ?? null;
}
/**
 * A regra está escrita neste arquivo? O Tailwind (e outros geradores) cria regras que só existem na página, e a página diz
 * que elas vêm do arquivo de estilos. Gravar uma delas ali mudaria todos os elementos com a mesma classe.
 */
export function escritaNoArquivo(text: string, selector: string, file = ''): boolean {
  if (/\.(scss|sass|less|styl)$/i.test(file)) return true; // ali a regra pode estar aninhada, escrita de outro jeito
  const quer = norm(selector), olha = (de: number, ate: number): boolean => blocks(text, de, ate).some((b) => { const p = norm(b.prelude); return p === quer || (/^@(media|layer|supports|container)\b/.test(p) && olha(b.open + 1, b.close)); });
  return olha(0, text.length);
}
/** Só as regras que dá para gravar. `textos`: o que está escrito em cada arquivo já lido; de arquivo não lido, a regra fica. */
export const soDoArquivo = <T extends RegraVista>(rules: T[], textos: Record<string, string>): T[] => rules.filter((r) => textos[r.file] === undefined || escritaNoArquivo(textos[r.file], r.selector, r.file.split('?')[0]));
/** Estados que têm regra própria para este elemento (o normal sempre aparece). */
export function estadosCom(rules: RegraVista[], el: { classes: string[]; id?: string }): Estado[] {
  return (['normal', 'hover', 'focus', 'active', 'disabled'] as Estado[]).filter((e) => e === 'normal' || !!escolherRegra(rules, el, e));
}
/** Cores de um degradê (na ordem) e a troca de uma delas. */
export function coresDoDegrade(bg: string): string[] {
  return /gradient\(/.test(bg) ? bg.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi) ?? [] : [];
}
export function trocarCorDoDegrade(bg: string, i: number, cor: string): string {
  let n = -1;
  return bg.replace(/rgba?\([^)]*\)|#[0-9a-f]{3,8}\b/gi, (m) => (++n === i ? cor : m));
}
