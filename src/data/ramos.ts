/** Ramos do quadro: o que vem abaixo de cada tema e o que some quando o ramo está fechado. */
export type Seta = { source: string; target: string };

export function ramos(setas: Seta[], temas: { id: string; fechado: boolean }[]) {
  const sai = new Map<string, string[]>();
  for (const e of setas) if (e.source !== e.target) sai.set(e.source, [...(sai.get(e.source) ?? []), e.target]);
  const abaixoDe = (id: string) => {
    const visto = new Set<string>([id]), fila = [id];
    while (fila.length) for (const t of sai.get(fila.shift()!) ?? []) if (!visto.has(t)) { visto.add(t); fila.push(t); }
    visto.delete(id);
    return visto;
  };
  /** Quantos elementos cada tema tem abaixo dele. */
  const abaixo: Record<string, number> = {};
  const escondidos = new Set<string>();
  for (const { id, fechado } of temas) {
    const d = abaixoDe(id);
    if (d.size) abaixo[id] = d.size;
    if (fechado) d.forEach((x) => escondidos.add(x));
  }
  return { abaixo, escondidos };
}
/** Os temas de um quadro: só cartões e centros abrem e fecham ramo. */
export const temasDe = (nos: { id: string; type?: string; data: unknown }[]) =>
  nos.filter((n) => n.type === 'card' || n.type === 'hub').map((n) => ({ id: n.id, fechado: !!(n.data as { collapsed?: boolean }).collapsed }));
