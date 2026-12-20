import type { TramaNode } from '../../data/types';

/** Organização de elementos selecionados (alinhar, distribuir, camadas, agrupar, travar, espelhar). */
type Box = { x: number; y: number; w: number; h: number };

export function sizeOf(n: TramaNode) {
  const d = n.data as { w?: number; h?: number };
  if (n.type === 'phase') return { w: Number(d.w) || 1000, h: Number(d.h) || 880 };
  return { w: n.measured?.width ?? n.width ?? 240, h: n.measured?.height ?? n.height ?? 80 };
}
export function absOf(n: TramaNode, all: TramaNode[]) {
  const p = n.parentId ? all.find((x) => x.id === n.parentId) : undefined;
  return { x: n.position.x + (p?.position.x ?? 0), y: n.position.y + (p?.position.y ?? 0) };
}
const boxOf = (n: TramaNode, all: TramaNode[]): Box => ({ ...absOf(n, all), ...sizeOf(n) });
/** Move para a posição absoluta pedida, respeitando a fase onde o elemento mora. */
function moveTo(n: TramaNode, all: TramaNode[], x: number, y: number): TramaNode {
  const p = n.parentId ? all.find((q) => q.id === n.parentId) : undefined;
  return { ...n, position: { x: x - (p?.position.x ?? 0), y: y - (p?.position.y ?? 0) } };
}

export type AlignMode = 'l' | 'ch' | 'r' | 't' | 'cv' | 'b';
export function align(all: TramaNode[], ids: Set<string>, mode: AlignMode): TramaNode[] {
  const sel = all.filter((n) => ids.has(n.id) && !(n.data as { locked?: boolean }).locked);
  if (sel.length < 2) return all;
  const boxes = sel.map((n) => boxOf(n, all));
  const minX = Math.min(...boxes.map((b) => b.x)), maxX = Math.max(...boxes.map((b) => b.x + b.w));
  const minY = Math.min(...boxes.map((b) => b.y)), maxY = Math.max(...boxes.map((b) => b.y + b.h));
  return all.map((n) => {
    if (!ids.has(n.id) || (n.data as { locked?: boolean }).locked) return n;
    const b = boxOf(n, all);
    const x = mode === 'l' ? minX : mode === 'r' ? maxX - b.w : mode === 'ch' ? (minX + maxX) / 2 - b.w / 2 : b.x;
    const y = mode === 't' ? minY : mode === 'b' ? maxY - b.h : mode === 'cv' ? (minY + maxY) / 2 - b.h / 2 : b.y;
    return moveTo(n, all, x, y);
  });
}

/** Espaços iguais entre os elementos, do primeiro ao último. */
export function distribute(all: TramaNode[], ids: Set<string>, axis: 'h' | 'v'): TramaNode[] {
  const sel = all.filter((n) => ids.has(n.id) && !(n.data as { locked?: boolean }).locked).map((n) => ({ n, b: boxOf(n, all) }));
  if (sel.length < 3) return all;
  const k = axis === 'h' ? 'x' : 'y', s = axis === 'h' ? 'w' : 'h';
  sel.sort((a, b) => a.b[k] - b.b[k]);
  const start = sel[0].b[k], end = Math.max(...sel.map((q) => q.b[k] + q.b[s]));
  const total = sel.reduce((t, q) => t + q.b[s], 0);
  const gap = (end - start - total) / (sel.length - 1);
  const pos = new Map<string, number>();
  let cur = start;
  for (const q of sel) { pos.set(q.n.id, cur); cur += q.b[s] + gap; }
  return all.map((n) => {
    if (!pos.has(n.id)) return n;
    const b = boxOf(n, all);
    return axis === 'h' ? moveTo(n, all, pos.get(n.id)!, b.y) : moveTo(n, all, b.x, pos.get(n.id)!);
  });
}

/** Camadas: trazer para frente / enviar para trás (uma posição ou até o fim). */
export function zorder(all: TramaNode[], ids: Set<string>, to: 'front' | 'back' | 'forward' | 'backward'): TramaNode[] {
  const items = all.filter((n) => n.type !== 'phase').map((n, i) => ({ n, z: n.zIndex ?? 0, i }));
  items.sort((a, b) => a.z - b.z || a.i - b.i);
  let order = items.map((x) => x.n.id);
  const sel = order.filter((id) => ids.has(id));
  if (to === 'front') order = [...order.filter((id) => !ids.has(id)), ...sel];
  else if (to === 'back') order = [...sel, ...order.filter((id) => !ids.has(id))];
  else {
    const step = to === 'forward' ? 1 : -1;
    const list = [...order];
    const idx = list.map((id, i) => (ids.has(id) ? i : -1)).filter((i) => i >= 0);
    if (step > 0) idx.reverse();
    for (const i of idx) {
      const j = i + step;
      if (j < 0 || j >= list.length || ids.has(list[j])) continue;
      [list[i], list[j]] = [list[j], list[i]];
    }
    order = list;
  }
  const z = new Map(order.map((id, i) => [id, i + 1]));
  return all.map((n) => (z.has(n.id) ? { ...n, zIndex: z.get(n.id) } : n));
}

export function setGroup(all: TramaNode[], ids: Set<string>, on: boolean): TramaNode[] {
  const g = on ? 'g-' + Math.random().toString(36).slice(2, 8) : undefined;
  return all.map((n) => (ids.has(n.id) ? { ...n, data: { ...n.data, group: g } } : n));
}

export function setLock(all: TramaNode[], ids: Set<string>, on: boolean): TramaNode[] {
  return all.map((n) => (ids.has(n.id) && n.type !== 'phase' ? { ...n, draggable: on ? false : undefined, data: { ...n.data, locked: on || undefined } } : n));
}

/** Espelha cada elemento (setas: os pontos; desenhos e formas: a imagem). */
export function flip(all: TramaNode[], ids: Set<string>, axis: 'x' | 'y'): TramaNode[] {
  return all.map((n) => {
    if (!ids.has(n.id)) return n;
    const d = n.data as { points?: [number, number][]; flipX?: boolean; flipY?: boolean };
    if (n.type === 'line' && d.points) {
      const w = n.width ?? 0, h = n.height ?? 0;
      return { ...n, data: { ...n.data, points: d.points.map(([x, y]) => (axis === 'x' ? [w - x, y] : [x, h - y])) } };
    }
    const k = axis === 'x' ? 'flipX' : 'flipY';
    return { ...n, data: { ...n.data, [k]: !d[k] || undefined } };
  });
}

/** Caixa e pontos relativos de uma seta a partir dos pontos absolutos. */
export function lineGeom(abs: [number, number][], pad: number) {
  const xs = abs.map((p) => p[0]), ys = abs.map((p) => p[1]);
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
  const w = Math.max(...xs) - x0 + pad, h = Math.max(...ys) - y0 + pad;
  return { position: { x: x0, y: y0 }, width: Math.round(w), height: Math.round(h), points: abs.map(([x, y]) => [+(x - x0).toFixed(1), +(y - y0).toFixed(1)] as [number, number]) };
}

/* ---------- Encaixe nos outros elementos (guias) ---------- */
export type Guides = { v: number[]; h: number[] };
const SNAP = 6;
/** Ajusta a posição arrastada para alinhar bordas ou centros com outros elementos e devolve as guias. */
export function snapToObjects(n: TramaNode, pos: { x: number; y: number }, all: TramaNode[], zoom: number): { x: number; y: number; guides: Guides } {
  const { w, h } = sizeOf(n);
  const parent = n.parentId ? all.find((q) => q.id === n.parentId) : undefined;
  const ox = parent?.position.x ?? 0, oy = parent?.position.y ?? 0;
  const ax = pos.x + ox, ay = pos.y + oy;
  const tol = SNAP / Math.max(zoom, 0.2);
  let bestX: { d: number; v: number; at: number } | null = null, bestY: { d: number; v: number; at: number } | null = null;
  const mine = { x: [ax, ax + w / 2, ax + w], y: [ay, ay + h / 2, ay + h] };
  for (const o of all) {
    if (o.id === n.id || o.selected || o.type === 'phase') continue;
    const b = boxOf(o, all);
    const xs = [b.x, b.x + b.w / 2, b.x + b.w], ys = [b.y, b.y + b.h / 2, b.y + b.h];
    mine.x.forEach((m) => xs.forEach((t) => { const d = Math.abs(m - t); if (d < tol && (!bestX || d < bestX.d)) bestX = { d, v: t, at: t - (m - ax) }; }));
    mine.y.forEach((m) => ys.forEach((t) => { const d = Math.abs(m - t); if (d < tol && (!bestY || d < bestY.d)) bestY = { d, v: t, at: t - (m - ay) }; }));
  }
  const bx = bestX as { d: number; v: number; at: number } | null, by = bestY as { d: number; v: number; at: number } | null;
  return {
    x: (bx ? bx.at : ax) - ox,
    y: (by ? by.at : ay) - oy,
    guides: { v: bx ? [bx.v] : [], h: by ? [by.v] : [] },
  };
}

/** Tipos que são fundo do quadro (ficam sempre atrás) e não entram na regra de camadas ao soltar. */
const FUNDO = new Set(['phase', 'lanes']);
const livre = (n: TramaNode) => !n.parentId && !n.hidden && !FUNDO.has(n.type ?? '') && (n.zIndex ?? 0) < 100000;
const area = (b: Box) => b.w * b.h;
/** Camada de quem está expandido na tela inteira (card de código): fica fora da contagem. */
const EXPANDIDO = 100000;
const zMax = (ns: TramaNode[]) => Math.max(0, ...ns.map((n) => n.zIndex ?? 0).filter((z) => z < EXPANDIDO));
const cruza = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Ao soltar elementos em cima de outros, o menor sempre fica por cima (para continuar pegável).
 * Só mexe quando há um menor escondido debaixo de um maior; senão a ordem escolhida pela pessoa fica.
 * O maior do grupo mantém a camada; os outros sobem acima de tudo, do maior para o menor.
 */
export function empilharAoSoltar(all: TramaNode[], ids: Set<string>, caixa: (n: TramaNode) => Box = (n) => boxOf(n, all)): TramaNode[] {
  const nos = all.filter(livre);
  const ordem = new Map(nos.map((n, i) => [n.id, i]));
  const cx = new Map(nos.map((n) => [n.id, caixa(n)]));
  const z = (n: TramaNode) => n.zIndex ?? 0;
  const acima = (a: TramaNode, b: TramaNode) => z(a) > z(b) || (z(a) === z(b) && ordem.get(a.id)! > ordem.get(b.id)!);
  const grupo = new Map<string, TramaNode>();
  for (const n of nos) if (ids.has(n.id)) grupo.set(n.id, n);
  if (!grupo.size) return all;
  for (const d of [...grupo.values()]) for (const o of nos) if (o.id !== d.id && cruza(cx.get(d.id)!, cx.get(o.id)!)) grupo.set(o.id, o);
  // inclui os menores que já estavam em cima de quem vai subir (para não ficarem escondidos)
  for (let volta = 0; volta < 4; volta++) {
    let cresceu = false;
    for (const m of [...grupo.values()]) for (const o of nos) {
      if (grupo.has(o.id)) continue;
      if (cruza(cx.get(m.id)!, cx.get(o.id)!) && area(cx.get(o.id)!) < area(cx.get(m.id)!)) { grupo.set(o.id, o); cresceu = true; }
    }
    if (!cresceu) break;
  }
  const g = [...grupo.values()];
  const escondido = g.some((a) => g.some((b) => a !== b && cruza(cx.get(a.id)!, cx.get(b.id)!) && area(cx.get(a.id)!) < area(cx.get(b.id)!) && acima(b, a)));
  if (!escondido) return all;
  g.sort((a, b) => area(cx.get(b.id)!) - area(cx.get(a.id)!) || (acima(a, b) ? 1 : -1));
  let topo = zMax(nos);
  const novo = new Map<string, number>();
  for (const n of g.slice(1)) novo.set(n.id, ++topo);
  return all.map((n) => (novo.has(n.id) ? { ...n, zIndex: novo.get(n.id) } : n));
}

/** Ao começar a arrastar: o que está na mão vem para a frente enquanto anda. */
export function paraFrenteAoPegar(all: TramaNode[], ids: Set<string>): TramaNode[] {
  const nos = all.filter(livre);
  const mexe = nos.filter((n) => ids.has(n.id));
  if (!mexe.length) return all;
  let topo = zMax(nos);
  if (mexe.every((n) => (n.zIndex ?? 0) === topo) && mexe.length === 1 && nos.filter((n) => (n.zIndex ?? 0) === topo).length === 1) return all;
  const novo = new Map(mexe.map((n) => [n.id, ++topo]));
  return all.map((n) => (novo.has(n.id) ? { ...n, zIndex: novo.get(n.id) } : n));
}
