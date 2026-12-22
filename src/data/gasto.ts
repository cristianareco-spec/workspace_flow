/**
 * Medidor de gasto dos novelos (0.41): o que foi e voltou da IA em cada trabalho, separado pelo que custa diferente.
 * Regras puras. Quem lê o número de cada programa de assinatura é electron/gasto.cjs.
 */
/** Tokens de uma volta: entrada nova, gravada no cache, lida do cache (bem mais barata) e saída. */
export type Uso = { entrada?: number; gravado?: number; lido?: number; saida?: number; /** Custo que a própria IA informou, em US$. */ custo?: number; /** Quantas voltas este número soma. */ voltas?: number };
export type Gasto = {
  entrada: number; gravado: number; lido: number; saida: number; voltas: number; custo?: number;
  /** Letras que vão em toda volta: instruções e ferramentas. */
  fixo?: number;
  /** Quantas vezes cada ferramenta foi usada e quantas letras devolveu para a IA. */
  leitura: Record<string, { vezes: number; letras: number }>;
};
const pos = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
const zero = (): Gasto => ({ entrada: 0, gravado: 0, lido: 0, saida: 0, voltas: 0, leitura: {} });

/** 312000 → "312 mil"; 1500000 → "1,5 milhão". */
export function numeroCurto(n: number): string {
  if (n < 1000) return String(Math.round(n));
  if (n < 999_500) return `${Math.round(n / 1000)} mil`;
  const m = Math.round(n / 100_000) / 10;
  return `${m.toLocaleString('pt-BR')} ${m < 2 ? 'milhão' : 'milhões'}`;
}
/** Com a palavra certa: "500 mil tokens", "1,5 milhão de tokens". */
export const emTokens = (n: number) => `${numeroCurto(n)}${n >= 999_500 ? ' de' : ''} tokens`;

/** O que conta no orçamento. O que veio do cache custa um décimo (ou menos), então conta um décimo. */
export const tokensDe = (u: Uso | undefined) => Math.round(pos(u?.entrada) + pos(u?.gravado) + pos(u?.saida) + pos(u?.lido) / 10);

export function somarGasto(g: Gasto | undefined, u: Uso | undefined): Gasto {
  const b = g ?? zero(), custo = pos(b.custo) + pos(u?.custo);
  return { ...b, entrada: b.entrada + pos(u?.entrada), gravado: b.gravado + pos(u?.gravado), lido: b.lido + pos(u?.lido), saida: b.saida + pos(u?.saida), voltas: b.voltas + (pos(u?.voltas) || 1), ...(custo ? { custo } : {}) };
}
/** Soma o que uma ferramenta devolveu (é o que mais enche a conversa). */
export function anotarLeitura(g: Gasto | undefined, ferramenta: string, letras: number): Gasto {
  const b = g ?? zero();
  if (!/^[a-z][a-z_]{1,40}$/.test(ferramenta)) return b;
  const v = b.leitura[ferramenta] ?? { vezes: 0, letras: 0 };
  return { ...b, leitura: { ...b.leitura, [ferramenta]: { vezes: v.vezes + 1, letras: v.letras + pos(letras) } } };
}
