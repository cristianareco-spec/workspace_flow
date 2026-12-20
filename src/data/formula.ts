/**
 * Fórmulas das propriedades do pipe (0.34), no espírito das do Notion, sem eval:
 * um analisador pequeno que só entende números, textos, prop("Nome"), operadores e
 * algumas funções. Nada de código de fora roda aqui.
 *
 *   prop("Valor") * 0.1
 *   if(prop("Valor") > 10000, "Grande", "Normal")
 *   dias(prop("Prazo"))            → dias até o prazo (negativo = atrasado)
 *   round(prop("Horas") / 8, 1)
 *   concat(prop("Cliente"), " · ", prop("Cidade"))
 */
export type Valor = number | string | boolean | null;
type Tok = { k: 'num' | 'str' | 'id' | 'op' | '(' | ')' | ','; v: string };

const OPS = ['>=', '<=', '==', '!=', '&&', '||', '+', '-', '*', '/', '%', '>', '<', '!'];

function tokens(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) { let j = i; while (j < src.length && /[0-9.]/.test(src[j])) j++; out.push({ k: 'num', v: src.slice(i, j) }); i = j; continue; }
    if (c === '"' || c === "'") { let j = i + 1, s = ''; while (j < src.length && src[j] !== c) { if (src[j] === '\\' && j + 1 < src.length) j++; s += src[j]; j++; } if (j >= src.length) throw new Error('Texto sem aspas de fechamento'); out.push({ k: 'str', v: s }); i = j + 1; continue; }
    if (/[A-Za-zÀ-ÿ_]/.test(c)) { let j = i; while (j < src.length && /[A-Za-zÀ-ÿ_0-9]/.test(src[j])) j++; out.push({ k: 'id', v: src.slice(i, j) }); i = j; continue; }
    if (c === '(' || c === ')' || c === ',') { out.push({ k: c, v: c }); i++; continue; }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (op) { out.push({ k: 'op', v: op }); i += op.length; continue; }
    throw new Error(`Não entendi "${c}"`);
  }
  return out;
}

const num = (v: Valor) => (typeof v === 'number' ? v : typeof v === 'boolean' ? Number(v) : v == null || v === '' ? 0 : Number(String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || 0);
const txt = (v: Valor) => (v == null ? '' : typeof v === 'number' ? fmtNum(v) : String(v));
const verdade = (v: Valor) => (typeof v === 'string' ? v !== '' : !!v);
export const fmtNum = (n: number) => (Number.isInteger(n) ? n.toLocaleString('pt-BR') : n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }));

/** Calcula a fórmula. `prop` devolve o valor de outra propriedade pelo nome. */
export function calcular(src: string, prop: (nome: string) => Valor, agora = Date.now()): Valor {
  const t = tokens(src);
  let p = 0;
  const peek = () => t[p];
  const take = (k?: string, v?: string) => { const x = t[p]; if (!x || (k && x.k !== k) || (v && x.v !== v)) throw new Error(v ? `Faltou "${v}"` : 'Fórmula incompleta'); p++; return x; };
  const isOp = (...vs: string[]) => peek()?.k === 'op' && vs.includes(peek()!.v);
  let prof = 0;
  function expr(): Valor { if (++prof > 60) throw new Error('Fórmula longa demais'); const r = ou(); prof--; return r; }
  function ou(): Valor { let a = e(); while (isOp('||') || (peek()?.k === 'id' && peek()!.v === 'or')) { p++; const b = e(); a = verdade(a) || verdade(b); } return a; }
  function e(): Valor { let a = cmp(); while (isOp('&&') || (peek()?.k === 'id' && peek()!.v === 'and')) { p++; const b = cmp(); a = verdade(a) && verdade(b); } return a; }
  function cmp(): Valor {
    let a = soma();
    while (isOp('==', '!=', '>', '<', '>=', '<=')) {
      const o = take().v, b = soma();
      const ambosNum = typeof a !== 'string' || typeof b !== 'string';
      const x = ambosNum ? num(a) : txt(a), y = ambosNum ? num(b) : txt(b);
      a = o === '==' ? (typeof a === 'string' && typeof b === 'string' ? a === b : num(a) === num(b)) : o === '!=' ? !(typeof a === 'string' && typeof b === 'string' ? a === b : num(a) === num(b)) : o === '>' ? x > y : o === '<' ? x < y : o === '>=' ? x >= y : x <= y;
    }
    return a;
  }
  function soma(): Valor { let a = mult(); while (isOp('+', '-')) { const o = take().v, b = mult(); a = o === '+' ? (typeof a === 'string' || typeof b === 'string' ? txt(a) + txt(b) : num(a) + num(b)) : num(a) - num(b); } return a; }
  function mult(): Valor { let a = un(); while (isOp('*', '/', '%')) { const o = take().v, b = un(); const y = num(b); a = o === '*' ? num(a) * y : y === 0 ? null : o === '/' ? num(a) / y : num(a) % y; } return a; }
  function un(): Valor { if (isOp('-')) { p++; return -num(un()); } if (isOp('!') || (peek()?.k === 'id' && peek()!.v === 'not')) { p++; return !verdade(un()); } return prim(); }
  function args(): Valor[] { take('('); const out: Valor[] = []; if (peek()?.k !== ')') { out.push(expr()); while (peek()?.k === ',') { p++; out.push(expr()); } } take(')'); return out; }
  function prim(): Valor {
    const x = peek();
    if (!x) throw new Error('Fórmula incompleta');
    if (x.k === 'num') { p++; const n = Number(x.v); if (!Number.isFinite(n)) throw new Error(`Número inválido: ${x.v}`); return n; }
    if (x.k === 'str') { p++; return x.v; }
    if (x.k === '(') { p++; const v = expr(); take(')'); return v; }
    if (x.k === 'id') {
      p++;
      const nome = x.v.toLowerCase();
      if (nome === 'true' || nome === 'verdadeiro') return true;
      if (nome === 'false' || nome === 'falso') return false;
      const a = args();
      switch (nome) {
        case 'prop': return prop(txt(a[0]));
        case 'if': case 'se': return verdade(a[0]) ? a[1] ?? null : a[2] ?? null;
        case 'round': case 'arredondar': { const c = Math.max(0, Math.min(6, num(a[1] ?? 0))); const f = 10 ** c; return Math.round(num(a[0]) * f) / f; }
        case 'min': return a.length ? Math.min(...a.map(num)) : null;
        case 'max': return a.length ? Math.max(...a.map(num)) : null;
        case 'abs': return Math.abs(num(a[0]));
        case 'concat': case 'juntar': return a.map(txt).join('');
        case 'length': case 'tamanho': return txt(a[0]).length;
        case 'empty': case 'vazio': return a[0] == null || a[0] === '' || a[0] === 0;
        case 'hoje': case 'now': return dataLocal(agora);
        case 'dias': case 'days': { const s = txt(a[0]); if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return null; const h = new Date(agora); h.setHours(0, 0, 0, 0); return Math.round((new Date(s.slice(0, 10) + 'T00:00:00').getTime() - h.getTime()) / 86400000); }
        default: throw new Error(`Função desconhecida: ${x.v}`);
      }
    }
    throw new Error(`Não esperava "${x.v}"`);
  }
  const r = expr();
  if (p < t.length) throw new Error(`Sobrou "${t[p].v}" no fim`);
  return typeof r === 'number' && !Number.isFinite(r) ? null : r;
}

/** Resultado pronto para mostrar, ou o erro em palavras. */
export function mostrarFormula(src: string, prop: (nome: string) => Valor, agora = Date.now()): { ok: boolean; texto: string } {
  if (!src.trim()) return { ok: true, texto: '' };
  try { const v = calcular(src, prop, agora); return { ok: true, texto: v === true ? 'Sim' : v === false ? 'Não' : txt(v) }; }
  catch (e) { return { ok: false, texto: (e as Error).message }; }
}

/** AAAA-MM-DD no horário local (toISOString daria o dia em UTC: no Brasil, depois das 21h, já seria amanhã). */
export function dataLocal(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
