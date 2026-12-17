/**
 * Organização automática de diagramas: em camadas (cima→baixo ou esquerda→direita),
 * radial (mapa mental), em linha (linha do tempo) e em grade.
 */
export type LayoutMode = 'cima-baixo' | 'esquerda-direita' | 'radial' | 'linha' | 'grade';
export const LAYOUTS: LayoutMode[] = ['cima-baixo', 'esquerda-direita', 'radial', 'linha', 'grade'];
type Box = { id: string; w: number; h: number };
type Pos = Record<string, { x: number; y: number }>;

export function autoLayout(items: Box[], edges: [string, string][], mode: LayoutMode, gap = { x: 70, y: 90 }): Pos {
  if (!items.length) return {};
  const ids = new Set(items.map((i) => i.id));
  const E = edges.filter(([a, b]) => a !== b && ids.has(a) && ids.has(b));
  const by = new Map(items.map((i) => [i.id, i]));
  if (mode === 'linha') {
    let x = 0;
    const h = Math.max(...items.map((i) => i.h));
    return Object.fromEntries(items.map((i) => { const p = { x, y: (h - i.h) / 2 }; x += i.w + gap.x; return [i.id, p]; }));
  }
  if (mode === 'grade') {
    const cols = Math.ceil(Math.sqrt(items.length));
    const cw = Math.max(...items.map((i) => i.w)) + gap.x, ch = Math.max(...items.map((i) => i.h)) + gap.y * 0.6;
    return Object.fromEntries(items.map((i, k) => [i.id, { x: (k % cols) * cw, y: Math.floor(k / cols) * ch }]));
  }
  const out = new Map<string, string[]>(), inc = new Map<string, string[]>();
  items.forEach((i) => { out.set(i.id, []); inc.set(i.id, []); });
  E.forEach(([a, b]) => { out.get(a)!.push(b); inc.get(b)!.push(a); });
  if (mode === 'radial') return radial(items, out, inc, by);

  // Camadas pelo caminho mais longo a partir das raízes (ciclos são cortados).
  const layer = new Map<string, number>();
  const roots = items.filter((i) => !inc.get(i.id)!.length).map((i) => i.id);
  const queue = (roots.length ? roots : [items[0].id]).map((id) => [id, 0] as [string, number]);
  const visits = new Map<string, number>();
  while (queue.length) {
    const [id, l] = queue.shift()!;
    if ((layer.get(id) ?? -1) >= l) continue;
    const v = (visits.get(id) ?? 0) + 1;
    visits.set(id, v);
    if (v > items.length) continue;
    layer.set(id, l);
    out.get(id)!.forEach((n) => queue.push([n, l + 1]));
  }
  items.forEach((i) => { if (!layer.has(i.id)) layer.set(i.id, 0); });
  const layers: string[][] = [];
  items.forEach((i) => { const l = layer.get(i.id)!; (layers[l] ??= []).push(i.id); });
  // Ordem dentro da camada: média da posição dos pais (duas passadas).
  for (let pass = 0; pass < 2; pass++) {
    for (let l = 1; l < layers.length; l++) {
      const prev = layers[l - 1] ?? [];
      const idx = new Map(prev.map((id, k) => [id, k]));
      const bc = (id: string) => { const ps = inc.get(id)!.filter((p) => idx.has(p)); return ps.length ? ps.reduce((a, p) => a + idx.get(p)!, 0) / ps.length : Infinity; };
      layers[l] = [...(layers[l] ?? [])].sort((a, b) => bc(a) - bc(b));
    }
  }
  const tb = mode === 'cima-baixo';
  const pos: Pos = {};
  let along = 0;
  const sizes = layers.map((ls) => ls ?? []).map((ls) => ({
    cross: ls.reduce((a, id) => a + (tb ? by.get(id)!.w : by.get(id)!.h), 0) + Math.max(0, ls.length - 1) * (tb ? gap.x : gap.y * 0.5),
    thick: Math.max(0, ...ls.map((id) => (tb ? by.get(id)!.h : by.get(id)!.w))),
  }));
  const maxCross = Math.max(...sizes.map((s) => s.cross));
  layers.forEach((ls, l) => {
    if (!ls) return;
    let c = (maxCross - sizes[l].cross) / 2;
    ls.forEach((id) => {
      const b = by.get(id)!;
      pos[id] = tb ? { x: c, y: along + (sizes[l].thick - b.h) / 2 } : { x: along + (sizes[l].thick - b.w) / 2, y: c };
      c += (tb ? b.w + gap.x : b.h + gap.y * 0.5);
    });
    along += sizes[l].thick + (tb ? gap.y : gap.x + 40);
  });
  return pos;
}

/** Mapa mental: a raiz no centro e cada ramo numa fatia do círculo, proporcional às folhas. */
function radial(items: Box[], out: Map<string, string[]>, inc: Map<string, string[]>, by: Map<string, Box>): Pos {
  const root = [...items].sort((a, b) => (out.get(b.id)!.length - inc.get(b.id)!.length) - (out.get(a.id)!.length - inc.get(a.id)!.length))[0].id;
  const kids = new Map<string, string[]>();
  const seen = new Set([root]);
  const q = [root];
  while (q.length) {
    const id = q.shift()!;
    const ks = [...out.get(id)!, ...inc.get(id)!].filter((n) => !seen.has(n));
    ks.forEach((n) => seen.add(n));
    kids.set(id, ks);
    q.push(...ks);
  }
  items.forEach((i) => { if (!seen.has(i.id)) { kids.get(root)!.push(i.id); kids.set(i.id, []); seen.add(i.id); } });
  const leaves = (id: string): number => { const k = kids.get(id) ?? []; return k.length ? k.reduce((a, n) => a + leaves(n), 0) : 1; };
  const big = Math.max(...items.map((i) => Math.max(i.w, i.h)));
  const R = big + 120;
  const pos: Pos = {};
  const r0 = by.get(root)!;
  pos[root] = { x: -r0.w / 2, y: -r0.h / 2 };
  const place = (id: string, a0: number, a1: number, depth: number) => {
    const ks = kids.get(id) ?? [];
    const total = ks.reduce((a, n) => a + leaves(n), 0) || 1;
    let a = a0;
    ks.forEach((n) => {
      const span = ((a1 - a0) * leaves(n)) / total;
      const mid = a + span / 2;
      const r = R * depth + (depth > 1 ? 40 * depth : 0);
      const b = by.get(n)!;
      pos[n] = { x: Math.cos(mid) * r * 1.25 - b.w / 2, y: Math.sin(mid) * r - b.h / 2 };
      place(n, a, a + span, depth + 1);
      a += span;
    });
  };
  place(root, -Math.PI / 2, Math.PI * 1.5, 1);
  return pos;
}
