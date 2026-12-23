/**
 * Frota (0.41): a forma de cada fio da teia e a ordem em que as coisas entram na tela. Só conta, sem React.
 * O fio diz em que pé a ligação está sem depender de cor: frouxo é parado, esticado é ligado, com a luz no meio
 * é espera, arrebentado é erro, costurado é trabalho que já entrou no projeto.
 */
export type Ponta = 'd' | 'e' | 'b' | 'c'; // direita, esquerda, baixo, cima
const DIR: Record<Ponta, [number, number]> = { d: [1, 0], e: [-1, 0], b: [0, 1], c: [0, -1] };
const n = (v: number) => Math.round(v * 10) / 10;

/** O caminho entre duas pontas. `folga` deixa o fio cair, `solta` afasta os controles (dois fios enroscados), `ate` vai reto até ali antes de curvar. */
export function caminho(ax: number, ay: number, bx: number, by: number, de: Ponta, para: Ponta, { folga = 0, solta = 0.42, ate }: { folga?: number; solta?: number; ate?: number } = {}): { d: string; meio: { x: number; y: number } } {
  if (ate !== undefined && ate > ax && ate < bx) { const r = caminho(ate, ay, bx, by, de, para, { solta: 0.5 }); return { d: `M${n(ax)},${n(ay)} L${n(ate)},${n(ay)}${r.d.slice(r.d.indexOf(' C'))}`, meio: r.meio }; }
  const [dx, dy] = DIR[de], [ex, ey] = DIR[para];
  const vao = Math.abs(dx ? bx - ax : by - ay), c = de === para ? 26 + Math.min(34, Math.abs(by - ay) * 0.14) : Math.max(26, vao * solta); // do mesmo lado: um laço curto para fora
  const x1 = ax + dx * c, y1 = ay + dy * c + folga, x2 = bx + ex * c, y2 = by + ey * c + folga;
  return {
    d: `M${n(ax)},${n(ay)} C${n(x1)},${n(y1)} ${n(x2)},${n(y2)} ${n(bx)},${n(by)}`,
    meio: { x: n((ax + 3 * x1 + 3 * x2 + bx) / 8), y: n((ay + 3 * y1 + 3 * y2 + by) / 8) },
  };
}

/** Quanto do fio some no meio (quebra ou espera), sempre do mesmo tamanho na tela, seja o fio curto ou longo. */
export function vaoNoMeio(ax: number, ay: number, bx: number, by: number, volta: boolean, px: number) {
  const len = volta ? Math.abs(ax - bx) + Math.abs(by - ay) + 60 : Math.hypot(bx - ax, by - ay) * 1.08, g = Math.min(0.6, px / Math.max(40, len)), l = Math.round(((1 - g) / 2) * 1000) / 1000;
  return `${l} ${Math.round(g * 1000) / 1000} ${l}`;
}
/** Fim de uma carreira e começo da de baixo: o fio dá a volta na beirada e corre pelo vão, como no tear. */
export function voltaDeCarreira(ax: number, ay: number, bx: number, by: number, bojo = 34) {
  const my = (ay + by) / 2;
  return { d: `M${n(ax)},${n(ay)} C${n(ax + bojo)},${n(ay)} ${n(ax + bojo)},${n(my)} ${n(ax)},${n(my)} L${n(bx)},${n(my)} C${n(bx - bojo)},${n(my)} ${n(bx - bojo)},${n(by)} ${n(bx)},${n(by)}`, meio: { x: n((ax + bx) / 2), y: n(my) } };
}

type Liga = { source: string; target: string };
/**
 * A entrada: primeiro quem não depende de ninguém, depois o fio sai e o cartão abre quando ele chega.
 * Devolve o atraso (ms) de cada cartão; o fio começa um pouco antes do cartão em que ele chega.
 */
export function entrada(nos: string[], fios: Liga[], { passo = 300, entre = 60, teto = 2200 } = {}): Record<string, number> {
  const filhos = new Map<string, string[]>(), chegam = new Set(fios.map((f) => f.target)), out: Record<string, number> = {};
  for (const f of fios) filhos.set(f.source, [...(filhos.get(f.source) ?? []), f.target]);
  const raizes = nos.filter((x) => !chegam.has(x));
  let fila = raizes.length ? raizes : nos.slice(0, 1), t = 0;
  while (fila.length) {
    const prox: string[] = [];
    fila.forEach((x, i) => { out[x] = Math.min(teto, t + i * entre); });
    for (const x of fila) for (const y of filhos.get(x) ?? []) if (out[y] === undefined && !prox.includes(y)) prox.push(y);
    t = Math.min(teto, t + passo + Math.min(4, fila.length - 1) * entre); fila = prox;
  }
  for (const x of nos) out[x] ??= 0;
  return out;
}
