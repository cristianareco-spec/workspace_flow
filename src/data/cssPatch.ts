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
