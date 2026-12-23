/**
 * O tear (0.41): o desenho que conta o que já está ligado. Os fios que descem são o que a pessoa tem (agentes ou
 * ferramentas); a trama que passa deitada é o que prende todos eles. Só contas de desenho.
 * Quem usa: a primeira abertura (src/screens/Preparo.tsx) e Conectar ferramentas (src/screens/Integrar.tsx).
 * Testado em tests/ferramentas-dados-0.41.mjs.
 */
/** procurando: ainda não se sabe · solto: não tem · puxando: instalando ou entrando agora · meio: falta a pessoa entrar na conta · firme: pronto. */
export type JeitoTear = 'procurando' | 'solto' | 'puxando' | 'meio' | 'firme';
const n = (v: number) => Math.round(v * 10) / 10;

/** Três curvas sempre, para um fio solto poder esticar de verdade em vez de trocar de desenho. */
const tres = (x: number, y: number, c: [number, number, number, number, number, number][]) => `M${n(x)},${n(y)}` + c.map((p) => `C${p.map(n).join(',')}`).join('');

/** Fio esticado de y até `fim`. `barriga`: quanto ele sai do lugar no meio, para vibrar quando tocado. */
export function fioFirme(x: number, y: number, fim: number, barriga = 0) {
  const t = (fim - y) / 3, b = barriga;
  return tres(x, y, [[x + b * 0.6, y + t * 0.34, x + b, y + t * 0.66, x + b, y + t], [x + b, y + t * 1.34, x - b * 0.7, y + t * 1.66, x - b * 0.7, y + t * 2], [x - b * 0.7, y + t * 2.34, x, y + t * 2.66, x, fim]]);
}
/** Fio pendurado que não chega a lugar nenhum: desce `comp` e enrola na ponta. `k` varia o jeito de cada um. */
export function fioSolto(x: number, y: number, comp: number, k = 0) {
  const s = k % 2 ? -1 : 1, a = 3 + (k % 3) * 1.5, r = 4.5 + (k % 2);
  const f = y + comp;
  return tres(x, y, [[x + a * s, y + comp * 0.3, x - a * s, y + comp * 0.55, x, f - r], [x + r * 0.7 * s, f + r * 0.9, x + r * 2.3 * s, f + r * 0.7, x + r * 2.1 * s, f - r * 0.5], [x + r * 1.9 * s, f - r * 1.5, x + r * 0.8 * s, f - r * 1.2, x + r * 0.9 * s, f - r * 0.3]]);
}
/** A trama vai e volta: `vezes` carreiras, uma embaixo da outra, viradas nas beiradas. */
export function carreiras(esq: number, dir: number, y: number, vao: number, vezes: number) {
  let d = `M${n(esq)},${n(y)}`;
  for (let i = 0; i < vezes; i++) {
    const ida = i % 2 === 0;
    d += `H${n(ida ? dir : esq)}`;
    if (i < vezes - 1) d += `a${n(vao / 2)},${n(vao / 2)} 0 0 ${ida ? 1 : 0} 0,${n(vao)}`;
  }
  return d;
}
/** Onde cada fio firme cruza a trama e quem passa por cima: é o que faz o desenho ser um tecido e não uma grade. */
export const cruzamentos = (xs: number[], y: number, vao: number, vezes: number, salto = 0) =>
  xs.flatMap((x, i) => Array.from({ length: vezes }, (_, k) => ({ x, y: y + k * vao, cima: (i + k + salto) % 2 === 0 })));
