/** Lê a planta desenhada no quadro (cômodos, portas, janelas e móveis) e monta o projeto de casa. */
import type { TramaNode } from '../../data/types';
import type { Casa, Piso } from '../../data/casa';
import { casaDaPlanta, type PlantaQuadro } from '../../data/casaModelos';
import { buildScene } from './View3D';

/** Carpete não existe na obra: vira o piso seco mais parecido. Cômodo liso fica com o piso comum do uso dele. */
const PISO: Record<string, Piso> = { piso: 'ceramica', porcelanato: 'porcelanato', madeira: 'laminado', marmore: 'marmore', carpete: 'laminado', cimento: 'cimento', concreto: 'cimento' };
/** Grama é jardim e água é piscina: ficam no terreno, fora da obra. */
const FORA: Record<string, 'jardim' | 'piscina'> = { grama: 'jardim', agua: 'piscina' };
export const temPlanta = (nodes: TramaNode[]) => nodes.some((n) => n.type === 'room');
export function casaDoQuadro(nodes: TramaNode[], title?: string): Casa | null {
  if (!temPlanta(nodes)) return null;
  const s = buildScene(nodes), rot = new Map(nodes.map((n) => [n.id, Number((n.data as { rot?: number }).rot) || 0]));
  const pl: PlantaQuadro = {
    fora: s.rooms.filter((r) => FORA[r.floor]).map((r) => ({ tipo: FORA[r.floor], x: r.x, y: r.y, w: r.w, d: r.h })),
    comodos: s.rooms.filter((r) => !FORA[r.floor]).map((r) => ({ nome: r.name, x: r.x, y: r.y, w: r.w, d: r.h, ...(r.wall === 'sem' ? { aberto: true } : {}), ...(Object.hasOwn(PISO, r.floor) ? { piso: PISO[r.floor] } : {}) })),
    aberturas: s.openings.map((o) => ({ tipo: o.kind === 'janela' ? 'janela' : o.kind === 'correr' ? 'correr' : o.kind === 'porta-dupla' ? 'dupla' : 'porta', x: o.x + o.w / 2, y: o.y + o.h / 2, w: o.horiz ? o.w : o.h })),
    moveis: s.items.map((i) => { const g = rot.get(i.id) ?? 0, deitado = Math.round(g / 90) % 2 !== 0, w = i.x1 - i.x0, d = i.y1 - i.y0; return { tipo: i.icon, x: (i.x0 + i.x1) / 2, y: (i.y0 + i.y1) / 2, w: deitado ? d : w, d: deitado ? w : d, rot: g }; }),
  };
  return casaDaPlanta(pl, title);
}
