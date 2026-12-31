import type { ChecklistData, PhaseData, StepData, TramaEdge, TramaNode } from '../data/types';

/** Mapa devolvido pelas IAs (mesmo formato do MAP_SCHEMA em electron/ai.cjs e das ferramentas MCP). */
export type AiItem = { key: string; kind: 'step' | 'decision' | 'milestone' | 'note' | 'checklist'; title: string; minutes: number; content: string; checklist: string[] };
export type AiPhase = { title: string; label: string; items: AiItem[] };
export type AiMap = { title: string; summary: string; phases: AiPhase[]; links: { from: string; to: string; label: string }[] };

const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const COL = 360;
const ROW = 190;
const COLS = 3;
const PAD = { x: 48, top: 76 };
const SIZE: Record<string, { w: number; h: number }> = {
  step: { w: 280, h: 104 }, decision: { w: 240, h: 84 }, milestone: { w: 220, h: 56 }, note: { w: 240, h: 120 }, checklist: { w: 260, h: 140 },
};

export function normalizeMap(raw: unknown): AiMap {
  const m = (raw ?? {}) as Partial<AiMap>;
  const phases = (Array.isArray(m.phases) ? m.phases : []).map((p, i) => ({
    title: String(p?.title || `Fase ${i + 1}`),
    label: String(p?.label || 'SEM DATA').toUpperCase(),
    items: (Array.isArray(p?.items) ? p.items : []).map((it, j) => ({
      key: String(it?.key || `f${i + 1}-${j + 1}`),
      kind: (['step', 'decision', 'milestone', 'note', 'checklist'] as const).includes(it?.kind) ? it.kind : 'step',
      title: String(it?.title || 'Sem título'),
      minutes: Math.max(0, Math.round(Number(it?.minutes) || 0)),
      content: String(it?.content ?? ''),
      checklist: Array.isArray(it?.checklist) ? it.checklist.map(String) : [],
    })),
  }));
  const links = (Array.isArray(m.links) ? m.links : []).map((l) => ({ from: String(l?.from ?? ''), to: String(l?.to ?? ''), label: String(l?.label ?? '') }));
  return { title: String(m.title || 'Novo mapa'), summary: String(m.summary ?? ''), phases, links };
}

export function handles(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  const dx = b.x + b.w / 2 - (a.x + a.w / 2);
  const dy = b.y + b.h / 2 - (a.y + a.h / 2);
  if (Math.abs(dx) >= Math.abs(dy) * 0.8) return dx >= 0 ? ['r', 'l'] : ['l', 'r'];
  return dy >= 0 ? ['b', 't'] : ['t', 'b'];
}

/**
 * Transforma o mapa da IA em fases, cards e ligações, à direita do que já existe no quadro.
 * Tudo sai como rascunho (tracejado) com o mesmo `batch`, para aplicar ou descartar de uma vez.
 */
export function layoutMap(map: AiMap, existing: TramaNode[], owner: string, opts: { batch: string; activeFirst?: boolean }) {
  const top = existing.filter((n) => !n.parentId);
  let x = top.length ? Math.max(...top.map((n) => n.position.x + Number((n.data as Partial<PhaseData>).w ?? n.measured?.width ?? 300))) + 160 : 0;
  const y = top.length ? Math.min(...top.filter((n) => n.type === 'phase').map((n) => n.position.y), 0) : 0;
  const nodes: TramaNode[] = [];
  const edges: TramaEdge[] = [];
  const abs = new Map<string, { id: string; x: number; y: number; w: number; h: number }>();
  const draft = { className: 'draft-node' };

  map.phases.forEach((ph, pi) => {
    const pid = uid();
    const flow = ph.items.filter((i) => i.kind === 'step' || i.kind === 'decision' || i.kind === 'milestone');
    const side = ph.items.filter((i) => i.kind === 'note' || i.kind === 'checklist');
    const cols = Math.max(1, Math.min(COLS, flow.length || side.length));
    let n = 0;
    const kids: TramaNode[] = [];
    flow.forEach((it, k) => {
      const row = Math.floor(k / COLS);
      const c = k % COLS;
      const col = row % 2 === 0 ? c : Math.min(COLS, flow.length - row * COLS) - 1 - c; // serpentina: itens seguidos ficam lado a lado
      const s = SIZE[it.kind];
      const rel = { x: PAD.x + col * COL + (it.kind === 'step' ? 0 : (280 - s.w) / 2), y: PAD.top + row * ROW + (104 - s.h) / 2 };
      kids.push(makeItem(it, rel, pid, owner, it.kind === 'step' ? String(++n).padStart(2, '0') : ''));
      abs.set(it.key, { id: kids[kids.length - 1].id, x: x + rel.x, y: y + rel.y, w: s.w, h: s.h });
    });
    const flowRows = Math.ceil(flow.length / COLS);
    const sideY = PAD.top + flowRows * ROW + (flowRows ? 10 : 0);
    let sideH = 0;
    side.forEach((it, k) => {
      const s = SIZE[it.kind];
      const h = it.kind === 'checklist' ? 52 + it.checklist.length * 28 : s.h;
      sideH = Math.max(sideH, h);
      const rel = { x: PAD.x + (k % cols) * COL, y: sideY + Math.floor(k / cols) * (h + 40) };
      kids.push(makeItem(it, rel, pid, owner, ''));
      abs.set(it.key, { id: kids[kids.length - 1].id, x: x + rel.x, y: y + rel.y, w: s.w, h });
    });
    const sideRows = Math.ceil(side.length / cols);
    const w = PAD.x * 2 + (cols - 1) * COL + 280;
    const h = Math.max(320, (side.length ? sideY + sideRows * (sideH + 40) : PAD.top + flowRows * ROW) + 40);
    const state = opts.activeFirst && pi === 0 ? 'active' : 'next';
    nodes.push({
      id: pid, type: 'phase', position: { x, y }, ...draft,
      data: { title: ph.title, state, label: ph.label, w, h, draft: true, batch: opts.batch } satisfies PhaseData & Record<string, unknown>,
      style: { width: w, height: h }, dragHandle: '.phase-hd', selectable: false, zIndex: -1,
    });
    kids.forEach((k) => { k.data = { ...k.data, draft: true, batch: opts.batch }; nodes.push({ ...k, ...draft }); });
    x += w + 120;
  });

  for (const l of map.links) {
    const a = abs.get(l.from);
    const b = abs.get(l.to);
    if (!a || !b || a.id === b.id) continue;
    const [sh, th] = handles(a, b);
    const label = l.label.trim().toUpperCase();
    edges.push({ id: uid(), source: a.id, target: b.id, sourceHandle: sh, targetHandle: th, type: 'flow', className: 'draft-edge', data: { ...(label ? { label } : {}), draft: true, batch: opts.batch } as TramaEdge['data'] });
  }
  return { nodes, edges, count: nodes.length };
}

function makeItem(it: AiItem, position: { x: number; y: number }, parentId: string, owner: string, n: string): TramaNode {
  const id = uid();
  const base = { id, position, parentId };
  switch (it.kind) {
    case 'step':
      return { ...base, type: 'step', data: { n, title: it.title, owner, minutes: it.minutes || 10, status: 'pending', attachments: [], body: it.content } satisfies StepData & Record<string, unknown> };
    case 'decision':
      return { ...base, type: 'decision', data: { title: it.title.endsWith('?') ? it.title : it.title + '?' } };
    case 'milestone': {
      const c = it.content.trim();
      return { ...base, type: 'milestone', data: { title: it.title, date: c && c.length <= 18 ? c.toUpperCase() : 'A DEFINIR', body: c } };
    }
    case 'note':
      return { ...base, type: 'note', data: { label: 'NOTA PENDENTE', text: it.content || it.title } };
    case 'checklist':
      return { ...base, type: 'checklist', data: { title: it.title, items: (it.checklist.length ? it.checklist : [it.content]).filter(Boolean).map((t) => ({ t, done: false })) } satisfies ChecklistData };
  }
}

/** Remove a marcação de rascunho (Aplicar). */
export function applyDraft<T extends TramaNode | TramaEdge>(x: T, batch?: string): T {
  const d = x.data as Record<string, unknown> | undefined;
  if (!d?.draft || (batch && d.batch !== batch)) return x;
  const { draft, batch: b, ...rest } = d;
  void draft; void b;
  return { ...x, className: undefined, data: rest } as T;
}
export const isDraft = (x: TramaNode | TramaEdge, batch?: string) => {
  const d = x.data as Record<string, unknown> | undefined;
  return !!d?.draft && (!batch || d.batch === batch);
};

/** Texto curto do quadro para dar contexto à IA. */
export function describeBoard(spaceName: string, nodes: TramaNode[]) {
  const phases = nodes.filter((n) => n.type === 'phase').sort((a, b) => a.position.x - b.position.x);
  const lines = [`Espaço: ${spaceName}`];
  for (const p of phases) {
    const d = p.data as PhaseData;
    lines.push(`Fase "${d.title}" (${d.label})`);
    nodes.filter((n) => n.parentId === p.id).forEach((n) => {
      const nd = n.data as Record<string, unknown>;
      lines.push(`  - ${n.type}: ${String(nd.title ?? nd.titulo ?? nd.text ?? '').slice(0, 120)}`);
    });
  }
  const loose = nodes.filter((n) => !n.parentId && n.type !== 'phase');
  if (loose.length) {
    lines.push('Itens soltos:');
    loose.forEach((n) => { const nd = n.data as Record<string, unknown>; lines.push(`  - ${n.type}: ${String(nd.title ?? nd.titulo ?? nd.text ?? '').slice(0, 120)}`); });
  }
  return phases.length || loose.length ? lines.join('\n') : `Espaço: ${spaceName} (vazio)`;
}
