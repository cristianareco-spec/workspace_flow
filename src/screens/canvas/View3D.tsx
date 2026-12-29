/**
 * Vista 3D da planta baixa: projeção ortográfica com giro livre (arrastar), inclinação e zoom.
 * Paredes saem dos cômodos (com recortes de portas e janelas), móveis viram volumes,
 * pins de dispositivos flutuam por categoria e podem ser ligados e desligados.
 * Tudo em SVG com cores fixas, para a imagem poder ir para o quadro.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/ui';
import { ROOM_SCALE, type ColorName, type PinCat, type TramaNode } from '../../data/types';
import { techIcon } from '../../data/techIcons';
import { absOf, sizeOf } from './arrange';
import { PIN_COLOR, PIN_ICON, PIN_LABEL } from './nodes2';
import type { LabelMode, Viewer } from '../../three/engine';
import type { HouseSpec, UtilKind } from '../../three/house';
import { HOUSE3D_DEFAULT, HouseSide, ROOF_KINDS, ROOF_MATS, STYLES_3D, isOutdoor, zoneColor, type House3D, type SideRoom } from './HouseSide';
import { Esqueleto3D } from '../../components/agentes/Esqueleto';

/* ---------- Cores fixas (a imagem exportada não conhece as variáveis CSS) ---------- */
const LN: Record<ColorName, string> = { amarelo: '#C99A06', laranja: '#E07020', rosa: '#D6336C', roxo: '#7C5CE0', azul: '#3D6FE0', verde: '#1F9D57', cinza: '#8A8F98', branco: '#B5B9C0', petroleo: '#1A8295' };
const FLOOR: Record<string, string> = { nenhum: '#F4F3F0', piso: '#E9E6E1', madeira: '#C99A6B', porcelanato: '#ECEAE5', marmore: '#F1EEE9', carpete: '#9EA7B8', cimento: '#B9B9B4', grama: '#79BE7B', agua: '#62A9E3' };
export const WALL_STYLES = ['auto', 'vidro', 'branco', 'concreto', 'madeira', 'tijolo'] as const;
type WallStyle = (typeof WALL_STYLES)[number];
const WALL_STYLE_LABEL: Record<WallStyle, string> = { auto: 'Do projeto', vidro: 'Vidro', branco: 'Branca', concreto: 'Concreto', madeira: 'Madeira', tijolo: 'Tijolo' };
const WALL_BASE: Record<Exclude<WallStyle, 'auto'>, string> = { vidro: '#8B6CFF', branco: '#F2F2F4', concreto: '#A3A7AD', madeira: '#B7834F', tijolo: '#B4573D' };
/** Altura dos móveis por ícone (m). */
const FURN_H: Record<string, number> = { cama: 0.55, sofa: 0.8, mesa: 0.75, armario: 2.1, geladeira: 1.8, fogao: 0.9, pia: 0.9, vaso: 0.42, chuveiro: 2.0, carro: 1.45, arvore: 3.2, escada: 1.2, tv: 1.1, piscina: 0.02 };
const FURN_C: Record<string, string> = { cama: '#C7D2E8', sofa: '#AEB9D2', mesa: '#C69C72', armario: '#D9CDBE', geladeira: '#E7E9EC', fogao: '#C9CBCF', pia: '#E7E9EC', vaso: '#F4F4F4', chuveiro: '#BFD9F2', carro: '#8796AD', arvore: '#5FA866', escada: '#CDBBA5', tv: '#3A3D44', piscina: '#62A9E3' };

const hexRgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const shade = (hex: string, k: number) => { const [r, g, b] = hexRgb(hex); const f = (v: number) => Math.round(Math.max(0, Math.min(255, k >= 1 ? v + (255 - v) * (k - 1) : v * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; };
const fmt = (v: number, d = 2) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

/* ---------- Modelo (metros) ---------- */
type Room = { id: string; x: number; y: number; w: number; h: number; name: string; floor: string; wall: string; wallCm: number; wallColor?: string; height: number };
type Opening = { x: number; y: number; w: number; h: number; kind: string; horiz: boolean };
type Box = { x0: number; y0: number; x1: number; y1: number; z0: number; z1: number; color: string; glass?: boolean; icon?: string; id?: string; pane?: boolean };
/** Vão de porta ou janela numa parede: linha da parede (c), trecho (a–b), espessura e tipo. */
export type Cut = { o: 'h' | 'v'; c: number; a: number; b: number; t: number; kind: string; side: number };
type Pin = { id: string; x: number; y: number; cat: PinCat; label: string; on: boolean; color: string; icon?: string; status?: string };

export function buildScene(nodes: TramaNode[]) {
  const roomsN = nodes.filter((n) => n.type === 'room');
  const sc = (roomsN[0]?.data as { scale?: number } | undefined)?.scale || ROOM_SCALE;
  const box = (n: TramaNode) => { const a = absOf(n, nodes), s = sizeOf(n); return { x: a.x / sc, y: a.y / sc, w: s.w / sc, h: s.h / sc }; };
  const rooms: Room[] = roomsN.map((n) => {
    const d = n.data as { name?: string; floor?: string; wall?: string; wallCm?: number; wallColor?: string; height?: number };
    return { id: n.id, ...box(n), name: d.name ?? 'Cômodo', floor: d.floor ?? 'nenhum', wall: d.wall ?? 'solida', wallCm: d.wallCm ?? 15, wallColor: d.wallColor, height: d.height ?? 2.7 };
  });
  const inRoom = (x: number, y: number) => rooms.some((r) => x >= r.x - 0.2 && x <= r.x + r.w + 0.2 && y >= r.y - 0.2 && y <= r.y + r.h + 0.2);
  const openings: Opening[] = nodes.filter((n) => n.type === 'opening').map((n) => {
    const d = n.data as { kind?: string; rot?: number };
    const b = box(n);
    const rot = d.rot ?? 0;
    const horiz = Math.abs(b.w - b.h) > 0.05 ? b.w > b.h : rot === 0 || rot === 180;
    return { ...b, kind: d.kind ?? 'porta', horiz };
  });
  const furniture: Box[] = nodes.filter((n) => n.type === 'shape' && (n.data as { icon?: string }).icon).flatMap((n) => {
    const icon = (n.data as { icon?: string }).icon!;
    const b = box(n);
    if (!inRoom(b.x + b.w / 2, b.y + b.h / 2)) return [];
    const hgt = FURN_H[icon] ?? 0.7;
    if (icon === 'arvore') {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2, t = Math.min(b.w, b.h) * 0.12;
      return [{ x0: cx - t, y0: cy - t, x1: cx + t, y1: cy + t, z0: 0, z1: hgt * 0.45, color: '#8A6A4A', id: n.id + 't' },
        { x0: b.x + b.w * 0.1, y0: b.y + b.h * 0.1, x1: b.x + b.w * 0.9, y1: b.y + b.h * 0.9, z0: hgt * 0.4, z1: hgt, color: FURN_C.arvore, id: n.id, icon }];
    }
    return [{ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h, z0: 0, z1: hgt, color: FURN_C[icon] ?? '#D6D1C8', glass: icon === 'chuveiro', icon, id: n.id }];
  });
  const items = nodes.filter((n) => n.type === 'shape' && (n.data as { icon?: string }).icon && FURN_H[(n.data as { icon?: string }).icon!] !== undefined).map((n) => {
    const b = box(n);
    return { id: n.id, icon: (n.data as { icon: string }).icon, x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
  }).filter((f) => inRoom((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2));
  const pins: Pin[] = nodes.filter((n) => n.type === 'pin').map((n) => {
    const d = n.data as { cat?: PinCat; label?: string; on?: boolean; color?: string; icon?: string; status?: string };
    const b = box(n);
    const cat = d.cat ?? 'geral';
    const c = d.color && d.color !== 'tinta' ? LN[d.color as ColorName] ?? '#7C5CE0' : LN[PIN_COLOR[cat]];
    return { id: n.id, x: b.x + b.w / 2, y: b.y + b.h * 0.8, cat, label: d.label ?? PIN_LABEL[cat], on: d.on !== false, color: c, icon: d.icon, status: d.status };
  });
  return { rooms, openings, furniture, items, pins, sc };
}

/** Paredes: une os lados dos cômodos (sem duplicar paredes vizinhas) e recorta portas e janelas. */
function buildWalls(rooms: Room[], openings: Opening[], H: number, style: WallStyle, tint?: string, split = true, cutsOut?: Cut[]) {
  type Seg = { o: 'h' | 'v'; c: number; a: number; b: number; t: number; room: Room };
  const segs = new Map<string, Seg[]>();
  const add = (s: Seg) => { const k = `${s.o}:${Math.round(s.c * 20) / 20}`; segs.set(k, [...(segs.get(k) ?? []), s]); };
  for (const r of rooms) {
    if (r.wall === 'sem') continue;
    const t = Math.max(0.05, r.wallCm / 100);
    add({ o: 'h', c: r.y, a: r.x, b: r.x + r.w, t, room: r });
    add({ o: 'h', c: r.y + r.h, a: r.x, b: r.x + r.w, t, room: r });
    add({ o: 'v', c: r.x, a: r.y, b: r.y + r.h, t, room: r });
    add({ o: 'v', c: r.x + r.w, a: r.y, b: r.y + r.h, t, room: r });
  }
  const colorOf = (r: Room): { c: string; glass: boolean } => {
    const st = style === 'auto' ? (r.wall === 'vidro' ? 'vidro' : r.wall === 'tijolo' ? 'tijolo' : r.wall === 'concreto' ? 'concreto' : 'branco') : style;
    const base = tint && st !== 'vidro' && st !== 'branco' ? tint : st === 'branco' && (tint || (r.wallColor && r.wallColor !== 'tinta')) ? (tint ?? LN[r.wallColor as ColorName]) : WALL_BASE[st];
    return { c: st === 'vidro' && tint ? tint : base, glass: st === 'vidro' };
  };
  const boxes: Box[] = [];
  for (const [, list] of segs) {
    // União dos intervalos.
    const iv = list.map((s) => [s.a, s.b] as [number, number]).sort((p, q) => p[0] - q[0]);
    const merged: [number, number][] = [];
    for (const [a, b] of iv) { const last = merged[merged.length - 1]; if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b); else merged.push([a, b]); }
    const s0 = list[0];
    const t = Math.max(...list.map((s) => s.t));
    const { c, glass } = colorOf(s0.room);
    // Recortes.
    const cuts: { a: number; b: number; kind: string }[] = [];
    for (const op of openings) {
      if ((s0.o === 'h') !== op.horiz) continue;
      const lines = s0.o === 'h' ? [op.y, op.y + op.h / 2, op.y + op.h] : [op.x, op.x + op.w / 2, op.x + op.w];
      if (Math.min(...lines.map((l) => Math.abs(l - s0.c))) > Math.max(0.35, t)) continue;
      const a = s0.o === 'h' ? op.x : op.y, b = s0.o === 'h' ? op.x + op.w : op.y + op.h;
      if (merged.some(([m0, m1]) => b > m0 && a < m1)) {
        cuts.push({ a, b, kind: op.kind });
        // lado para onde a porta abre: o lado da caixa da abertura em relação à parede
        const mid = s0.o === 'h' ? op.y + op.h / 2 : op.x + op.w / 2;
        cutsOut?.push({ o: s0.o, c: s0.c, a, b, t, kind: op.kind, side: mid >= s0.c ? 1 : -1 });
      }
    }
    const pieces: { a: number; b: number; z0: number; z1: number; glassPane?: boolean }[] = [];
    for (const [m0, m1] of merged) {
      let cur = m0;
      for (const cut of cuts.filter((k) => k.b > m0 && k.a < m1).sort((p, q) => p.a - q.a)) {
        const a = Math.max(m0, cut.a), b = Math.min(m1, cut.b);
        if (a > cur) pieces.push({ a: cur, b: a, z0: 0, z1: H });
        if (cut.kind === 'janela') {
          pieces.push({ a, b, z0: 0, z1: Math.min(1, H) });
          pieces.push({ a, b, z0: 1, z1: Math.min(2.1, H), glassPane: true });
          if (H > 2.1) pieces.push({ a, b, z0: 2.1, z1: H });
        } else if (H > 2.1) pieces.push({ a, b, z0: 2.1, z1: H });
        cur = Math.max(cur, b);
      }
      if (cur < m1) pieces.push({ a: cur, b: m1, z0: 0, z1: H });
    }
    // Peças longas viram trechos de até 1 m (ordenação de profundidade mais estável).
    for (const p of pieces) {
      const n = split ? Math.max(1, Math.ceil((p.b - p.a) / 1)) : 1;
      for (let i = 0; i < n; i++) {
        const a = p.a + ((p.b - p.a) * i) / n, b = p.a + ((p.b - p.a) * (i + 1)) / n;
        const bx: Box = s0.o === 'h'
          ? { x0: a, x1: b, y0: s0.c - t / 2, y1: s0.c + t / 2, z0: p.z0, z1: p.z1, color: p.glassPane ? '#9CC8F0' : c, glass: p.glassPane || glass, pane: p.glassPane }
          : { x0: s0.c - t / 2, x1: s0.c + t / 2, y0: a, y1: b, z0: p.z0, z1: p.z1, color: p.glassPane ? '#9CC8F0' : c, glass: p.glassPane || glass, pane: p.glassPane };
        boxes.push(bx);
      }
    }
  }
  return boxes;
}

/** Converte a planta (metros, x/y no plano) na casa em camadas do motor realista (centrada na origem). */
function houseSpec(rooms: Room[], openings: Opening[], items: { id: string; icon: string; x0: number; y0: number; x1: number; y1: number }[], pins: Pin[], H: number, style: WallStyle, tint: string | undefined, h3: House3D, cx: number, cy: number, furn: boolean): HouseSpec {
  const cuts: Cut[] = [];
  const all = buildWalls(rooms, openings, H, style, tint, false, cuts);
  // Paredes que só cercam áreas externas viram muretas de 1,1 m.
  const indoor = rooms.filter((r) => !isOutdoor(r.name, r.floor));
  const onIndoor = (w: Box) => {
    const mx = (w.x0 + w.x1) / 2, my = (w.y0 + w.y1) / 2, e = 0.2;
    return indoor.some((r) => mx >= r.x - e && mx <= r.x + r.w + e && my >= r.y - e && my <= r.y + r.h + e);
  };
  const walls = all.flatMap((w) => onIndoor(w) ? [w] : w.z0 >= 1.1 ? [] : [{ ...w, z1: Math.min(w.z1, 1.1), glass: w.pane ? false : w.glass, pane: false, color: w.pane ? '#F2F2F4' : w.color }]);
  return {
    rooms: rooms.map((r, i) => ({ id: r.id, x: r.x - cx, y: r.y - cy, w: r.w, d: r.h, name: r.name, floor: r.floor, zone: zoneColor(r.name, i), outdoor: isOutdoor(r.name, r.floor) })),
    walls: walls.map((w) => ({ x0: w.x0 - cx, y0: w.y0 - cy, x1: w.x1 - cx, y1: w.y1 - cy, z0: w.z0, z1: w.z1, color: w.color.startsWith('#') ? w.color : '#F2F2F4', glass: w.glass, pane: w.pane })),
    cuts: cuts.filter((c) => { const m = (c.a + c.b) / 2; const p: Box = c.o === 'h' ? { x0: m, x1: m, y0: c.c, y1: c.c, z0: 0, z1: 0, color: '' } : { x0: c.c, x1: c.c, y0: m, y1: m, z0: 0, z1: 0, color: '' }; return onIndoor(p); }).map((c) => ({ ...c, c: c.c - (c.o === 'h' ? cy : cx), a: c.a - (c.o === 'h' ? cx : cy), b: c.b - (c.o === 'h' ? cx : cy) })),
    furniture: furn ? items.map((f) => ({ ...f, x0: f.x0 - cx, x1: f.x1 - cx, y0: f.y0 - cy, y1: f.y1 - cy })) : [],
    pins: pins.map((p) => ({ id: p.id, x: p.x - cx, y: p.y - cy, cat: p.cat, on: p.on, label: p.label, color: p.color })),
    H, roof: h3.roof, roofMat: h3.roofMat, skylight: h3.skylight, terrain: h3.terrain, garden: h3.garden, decor: h3.decor,
  };
}

/* ---------- Projeção ---------- */
type Cam = { th: number; ph: number; s: number };
function projector(cam: Cam, cx: number, cy: number, ox: number, oy: number) {
  const ct = Math.cos(cam.th), st = Math.sin(cam.th), sp = Math.sin(cam.ph), cp = Math.cos(cam.ph);
  const p = (x: number, y: number, z: number) => {
    const dx = x - cx, dy = y - cy;
    const xr = dx * ct - dy * st, yr = dx * st + dy * ct;
    return { X: ox + cam.s * xr, Y: oy + cam.s * (yr * sp - z * cp), d: yr * cp + z * sp };
  };
  /** Matriz do plano z (coordenadas da planta em metros → tela). */
  const plane = (z: number) => {
    const a = cam.s * ct, b = cam.s * sp * st, c = -cam.s * st, d = cam.s * sp * ct;
    const e = ox - cam.s * (ct * cx - st * cy);
    const f = oy - cam.s * sp * (st * cx + ct * cy) - cam.s * z * cp;
    return `matrix(${a} ${b} ${c} ${d} ${e} ${f})`;
  };
  return { p, plane, ct, st };
}

type Face = { pts: string; d: number; fill: string; stroke: string; op: number; sw: number; key: string; icon?: { tf: string; svg: string; x: number; y: number; w: number; h: number } };

function facesOf(boxes: Box[], pr: ReturnType<typeof projector>) {
  const out: Face[] = [];
  const L = { x: -0.55, y: -0.83 }; // luz vindo do alto, à esquerda da planta
  boxes.forEach((b, i) => {
    const P = (x: number, y: number, z: number) => pr.p(x, y, z);
    const sides: { n: [number, number]; c: [number, number][] }[] = [
      { n: [0, -1], c: [[b.x0, b.y0], [b.x1, b.y0]] },
      { n: [1, 0], c: [[b.x1, b.y0], [b.x1, b.y1]] },
      { n: [0, 1], c: [[b.x1, b.y1], [b.x0, b.y1]] },
      { n: [-1, 0], c: [[b.x0, b.y1], [b.x0, b.y0]] },
    ];
    for (const sd of sides) {
      const ny = sd.n[0] * pr.st + sd.n[1] * pr.ct;
      if (ny <= 0.001) continue;
      const [[ax, ay], [bx, by]] = sd.c;
      const q = [P(ax, ay, b.z0), P(bx, by, b.z0), P(bx, by, b.z1), P(ax, ay, b.z1)];
      const k = 0.72 + 0.2 * Math.max(0, -(sd.n[0] * L.x + sd.n[1] * L.y)) + 0.06 * ny;
      out.push({
        key: `${i}s${sd.n.join('')}`, pts: q.map((v) => `${v.X.toFixed(1)},${v.Y.toFixed(1)}`).join(' '), d: q.reduce((a, v) => a + v.d, 0) / 4,
        fill: shade(b.color, k), stroke: b.glass ? shade(b.color, 0.8) : shade(b.color, 0.82), op: b.glass ? 0.2 : 1, sw: b.glass ? 0.9 : 0.6,
      });
    }
    const t = [P(b.x0, b.y0, b.z1), P(b.x1, b.y0, b.z1), P(b.x1, b.y1, b.z1), P(b.x0, b.y1, b.z1)];
    const top: Face = {
      key: `${i}t`, pts: t.map((v) => `${v.X.toFixed(1)},${v.Y.toFixed(1)}`).join(' '), d: t.reduce((a, v) => a + v.d, 0) / 4 + 0.01,
      fill: shade(b.color, 1.06), stroke: b.glass ? shade(b.color, 0.75) : shade(b.color, 0.85), op: b.glass ? 0.6 : 1, sw: b.glass ? 1 : 0.6,
    };
    const ti = b.icon ? techIcon(b.icon) : undefined;
    if (ti && b.icon !== 'arvore' && b.icon !== 'piscina') top.icon = { tf: pr.plane(b.z1), svg: ti.svg, x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 };
    out.push(top);
  });
  return out.sort((a, b) => a.d - b.d);
}

/* ---------- Componente ---------- */
const UTIL_TABS: { k: 'casa' | 'todas' | UtilKind; label: string; c?: string }[] = [
  { k: 'casa', label: 'Casa' }, { k: 'todas', label: 'Instalações' }, { k: 'agua', label: 'Água', c: '#3BA7FF' }, { k: 'quente', label: 'Água quente', c: '#FF5A4E' },
  { k: 'gas', label: 'Gás', c: '#FFB020' }, { k: 'eletrica', label: 'Elétrica', c: '#FFD84A' }, { k: 'clima', label: 'Clima', c: '#5BE3E3' },
];
const TAB_CATS: { k: 'todos' | PinCat; label: string }[] = [
  { k: 'todos', label: 'Tudo' }, { k: 'luz', label: 'Iluminação' }, { k: 'clima', label: 'Clima' }, { k: 'seguranca', label: 'Segurança' },
  { k: 'energia', label: 'Energia' }, { k: 'camera', label: 'Câmeras' }, { k: 'som', label: 'Som' }, { k: 'agua', label: 'Água' }, { k: 'limpeza', label: 'Limpeza' }, { k: 'rede', label: 'Rede' }, { k: 'geral', label: 'Outros' },
];

export function View3D({ nodes, onClose, onUpdate, onInsert, onCasa }: {
  nodes: TramaNode[]; onClose: () => void;
  onUpdate: (id: string, patch: Record<string, unknown>) => void;
  onInsert: (png: Blob, w: number, h: number) => void;
  /** leva a planta para o projeto de casa, com custo */ onCasa: () => void;
}) {
  const scene = useMemo(() => buildScene(nodes), [nodes]);
  const { rooms, openings, furniture, items, pins } = scene;
  const baseH = rooms.length ? Math.max(...rooms.map((r) => r.height)) : 2.7;
  const [H, setH] = useState(baseH);
  const [style, setStyle] = useState<WallStyle>('auto');
  const [tint, setTint] = useState<string | undefined>(undefined);
  const [showFurn, setShowFurn] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showPins, setShowPins] = useState(true);
  const [light, setLight] = useState(64);
  const [tab, setTab] = useState<'todos' | PinCat>('todos');
  const [spin, setSpin] = useState(false);
  const [real, setReal] = useState(false);
  const [hour, setHour] = useState(15);
  const [xray, setXray] = useState(false);
  const [realErr, setRealErr] = useState('');
  // Casa em camadas: aparência salva no primeiro cômodo (house3d).
  const room0 = nodes.find((n) => n.type === 'room');
  const saved = (room0?.data as { house3d?: Partial<House3D> } | undefined)?.house3d;
  const [h3, setH3s] = useState<House3D>({ ...HOUSE3D_DEFAULT, ...(saved ?? {}) });
  const setH3 = (p: Partial<House3D>) => setH3s((cur) => { const nx = { ...cur, ...p }; if (room0) onUpdate(room0.id, { house3d: nx }); return nx; });
  const [explode, setExplode] = useState(0);
  const [util, setUtil] = useState<'casa' | 'todas' | UtilKind>('casa');
  const [focusId, setFocusId] = useState<string | undefined>(undefined);
  const realHost = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [realReady, setRealReady] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 1200, h: 800 });
  const bounds = useMemo(() => {
    if (!rooms.length) return { x0: 0, y0: 0, x1: 10, y1: 8 };
    return { x0: Math.min(...rooms.map((r) => r.x)), y0: Math.min(...rooms.map((r) => r.y)), x1: Math.max(...rooms.map((r) => r.x + r.w)), y1: Math.max(...rooms.map((r) => r.y + r.h)) };
  }, [rooms]);
  const cx = (bounds.x0 + bounds.x1) / 2, cy = (bounds.y0 + bounds.y1) / 2;
  const fitS = (th: number, ph: number) => {
    const pr = projector({ th, ph, s: 1 }, cx, cy, 0, 0);
    const pts = [[bounds.x0, bounds.y0], [bounds.x1, bounds.y0], [bounds.x1, bounds.y1], [bounds.x0, bounds.y1]].flatMap(([x, y]) => [pr.p(x, y, 0), pr.p(x, y, H + 0.8)]);
    const w = Math.max(...pts.map((q) => q.X)) - Math.min(...pts.map((q) => q.X)), h = Math.max(...pts.map((q) => q.Y)) - Math.min(...pts.map((q) => q.Y));
    return Math.max(8, Math.min((size.w * 0.62) / (w || 1), (size.h * 0.7) / (h || 1)));
  };
  const START = { th: -0.62, ph: 0.6 };
  const [cam, setCam] = useState<Cam>({ ...START, s: 40 });
  const fitted = useRef(false);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  useEffect(() => { if (!fitted.current && size.w > 100) { fitted.current = true; setCam({ ...START, s: fitS(START.th, START.ph) }); } }, [size]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!spin) return;
    let raf = 0;
    const tick = () => { setCam((c) => ({ ...c, th: c.th + 0.004 })); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [spin]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'ArrowLeft') setCam((c) => ({ ...c, th: c.th - Math.PI / 8 }));
      if (e.key === 'ArrowRight') setCam((c) => ({ ...c, th: c.th + Math.PI / 8 }));
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);

  const drag = useRef<{ x: number; y: number } | null>(null);
  const ox = size.w / 2, oy = size.h / 2 + 10;
  const pr = projector(cam, cx, cy, ox, oy);
  const walls = useMemo(() => buildWalls(rooms, openings, H, style, tint), [rooms, openings, H, style, tint]);
  const faces = useMemo(() => facesOf([...walls, ...(showFurn ? furniture : [])], pr), [walls, furniture, showFurn, cam, size]); // eslint-disable-line react-hooks/exhaustive-deps
  const plinth = useMemo(() => ({ x0: bounds.x0 - 0.35, y0: bounds.y0 - 0.35, x1: bounds.x1 + 0.35, y1: bounds.y1 + 0.35, z0: -0.28, z1: 0, color: '#2E2A3B' }), [bounds]);
  const plinthFaces = useMemo(() => facesOf([plinth], pr), [plinth, cam, size]); // eslint-disable-line react-hooks/exhaustive-deps

  // Modo realista: Three.js carregado só quando pedido.
  useEffect(() => {
    if (!real) return;
    let dead = false;
    import('../../three/engine').then(({ createViewer }) => {
      if (dead || !realHost.current) return;
      try { viewer.current = createViewer(realHost.current, { dark: document.documentElement.dataset.theme === 'dark' }); setRealReady(true); }
      catch (e) { setRealErr('Não foi possível iniciar o 3D realista neste computador (WebGL indisponível). ' + (e as Error).message); }
    });
    return () => { dead = true; viewer.current?.dispose(); viewer.current = null; setRealReady(false); };
  }, [real]);
  const spec = useMemo(() => houseSpec(rooms, openings, items, pins, H, style, tint, h3, cx, cy, showFurn), [rooms, openings, items, pins, H, style, tint, h3, cx, cy, showFurn]);
  const specKey = useMemo(() => JSON.stringify(spec), [spec]);
  useEffect(() => {
    if (!realReady || !viewer.current) return;
    viewer.current.setHouse(spec);
  }, [realReady, specKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { viewer.current?.setStyle(h3.style); }, [h3.style, realReady]);
  useEffect(() => { viewer.current?.setCut(xray); }, [xray, realReady]);
  useEffect(() => { viewer.current?.setExplode(explode); }, [explode, realReady]);
  useEffect(() => {
    const v = viewer.current; if (!v) return;
    v.setLayer('instalacoes', util !== 'casa');
    (['agua', 'quente', 'gas', 'eletrica', 'clima'] as UtilKind[]).forEach((k) => v.setLayer('util:' + k, util === 'todas' || util === k));
  }, [util, realReady, specKey]);
  useEffect(() => {
    const mode: LabelMode = showLabels && showPins ? 'all' : showLabels ? 'rooms' : showPins ? 'pins' : 'off';
    viewer.current?.setLabels(mode);
  }, [showLabels, showPins, realReady, specKey, h3.style]);
  useEffect(() => {
    viewer.current?.onPick((id) => {
      const r = rooms.find((q) => q.id === id);
      if (r) { setFocusId(r.id); viewer.current?.focus(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy, Math.max(r.w, r.h)); return; }
      const p = pins.find((q) => q.id === id); if (p) onUpdate(p.id, { on: !p.on });
    });
  }, [realReady, rooms, pins, cx, cy, onUpdate]);
  useEffect(() => { viewer.current?.setTime(hour); }, [hour, realReady, walls, pins]);
  useEffect(() => { viewer.current?.setLamps(light / 100); }, [light, realReady, walls, pins]);
  useEffect(() => { viewer.current?.setAutoRotate(spin && real); }, [spin, real, realReady]);

  const area = rooms.reduce((a, r) => a + r.w * r.h, 0);
  const sideRooms: SideRoom[] = useMemo(() => rooms.map((r, i) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, name: r.name, zone: zoneColor(r.name, i), outdoor: isOutdoor(r.name, r.floor) })), [rooms]);
  const cats = new Set(pins.map((p) => p.cat));
  const tabs = TAB_CATS.filter((t) => t.k === 'todos' || cats.has(t.k as PinCat));
  const shownPins = pins.filter((p) => tab === 'todos' || p.cat === tab);
  const onCount = pins.filter((p) => p.on).length;

  const snapshot = async () => {
    if (real) {
      const url = viewer.current?.snapshot(1600); if (!url) return;
      const bin = atob(url.slice(url.indexOf(',') + 1)), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const blob = new Blob([u8], { type: url.slice(5, url.indexOf(';')) });
      onInsert(blob, size.w, size.h);
      return;
    }
    const svg = svgRef.current; if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(size.w)); clone.setAttribute('height', String(size.h));
    const text = new XMLSerializer().serializeToString(clone);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
    await img.decode();
    const k = 2, c = document.createElement('canvas');
    c.width = size.w * k; c.height = size.h * k;
    const g = c.getContext('2d')!;
    g.fillStyle = '#F6F5FA'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (blob) onInsert(blob, size.w, size.h);
  };

  const ctrl = (label: string, children: ReactNode) => <div className="v3-row"><span className="v3-lb">{label}</span><div className="v3-ctl">{children}</div></div>;

  return (
    <motion.div className="v3d" role="dialog" aria-label="Vista 3D da planta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <div className="v3-top">
        <div className="v3-title"><b>Vista 3D</b><span>{rooms.length} {rooms.length === 1 ? 'cômodo' : 'cômodos'} · {fmt(area)} m²</span></div>
        <div className="v3-tabs" role="tablist" hidden={real}>
          {tabs.map((t) => <button key={t.k} role="tab" aria-selected={tab === t.k} className={tab === t.k ? 'on' : ''} onClick={() => setTab(t.k)}>{t.k !== 'todos' && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: PIN_ICON[t.k as PinCat] }} />}{t.label}</button>)}
        </div>
        <div className="v3-acts">
          <div className="v3-mode" role="radiogroup" aria-label="Modo da vista">
            <button role="radio" aria-checked={!real} className={!real ? 'on' : ''} onClick={() => setReal(false)}>Desenho</button>
            <button role="radio" aria-checked={real} className={real ? 'on' : ''} onClick={() => setReal(true)} disabled={!rooms.length}>Realista</button>
          </div>
          {real && <label className="bs-time" title="Hora do dia (posição do sol)"><Icon name="sun" size={14} /><input type="range" min={5} max={22} step={0.25} value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label="Hora do dia" /><span className="mono">{String(Math.floor(hour)).padStart(2, '0')}:{String(Math.round((hour % 1) * 60)).padStart(2, '0')}</span></label>}
          {real && <button className={`btn g ${xray ? 'on' : ''}`} aria-label="Corte" title="Corte: paredes baixas para ver por dentro" aria-pressed={xray} onClick={() => setXray((v) => !v)}><Icon name="xray" /><span className="lbl">Corte</span></button>}
          <button className="btn g i" aria-label="Girar à esquerda" title="Girar à esquerda (←)" onClick={() => real ? undefined : setCam((c) => ({ ...c, th: c.th - Math.PI / 4 }))} disabled={real}><Icon name="undo" /></button>
          <button className="btn g i" aria-label="Girar à direita" title="Girar à direita (→)" onClick={() => setCam((c) => ({ ...c, th: c.th + Math.PI / 4 }))} disabled={real}><Icon name="redo" /></button>
          <button className={`btn g ${spin ? 'on' : ''}`} aria-label="Girar sozinho" title="Girar sozinho" aria-pressed={spin} onClick={() => setSpin((v) => !v)}><Icon name="reload" /><span className="lbl">Girar sozinho</span></button>
          <button className="btn g" onClick={() => real ? viewer.current?.view('top') : setCam({ th: 0, ph: Math.PI / 2 - 0.001, s: fitS(0, Math.PI / 2 - 0.001) })}>Vista de cima</button>
          <button className="btn g" onClick={() => real ? viewer.current?.view('iso') : setCam({ ...START, s: fitS(START.th, START.ph) })}>Isométrica</button>
          <button className="btn" aria-label="Inserir no quadro" title="Inserir no quadro" onClick={snapshot} disabled={!rooms.length}><Icon name="img" /><span className="lbl">Inserir no quadro</span></button>
          <button className="btn g i" aria-label="Fechar vista 3D" onClick={onClose}><Icon name="x" /></button>
        </div>
      </div>

      <div className="v3-stage" ref={wrap}
        onPointerDown={(e) => { if (real || (e.target as HTMLElement).closest('.v3-pin')) return; e.preventDefault(); drag.current = { x: e.clientX, y: e.clientY }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setSpin(false); }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
          drag.current = { x: e.clientX, y: e.clientY };
          setCam((c) => ({ ...c, th: c.th + dx * 0.008, ph: Math.max(0.22, Math.min(Math.PI / 2 - 0.001, c.ph + dy * 0.006)) }));
        }}
        onPointerUp={() => { drag.current = null; }}
        onWheel={(e) => !real && setCam((c) => ({ ...c, s: Math.max(6, Math.min(400, c.s * Math.exp(-e.deltaY * 0.0012))) }))}>
        {!rooms.length ? (
          <div className="v3-empty">
            <b>Nenhum cômodo neste quadro</b>
            <span>Desenhe a planta com cômodos, portas e janelas (ou use Modelos › Imóveis) e abra a vista 3D de novo.</span>
          </div>
        ) : real ? (
          <div className="v3-real" ref={realHost}>
            {!realReady && !realErr && <Esqueleto3D icone="cube" texto="Preparando a cena realista…" />}
            {realErr && <div className="v3-empty"><b>3D realista indisponível</b><span>{realErr}</span></div>}
            {realReady && (
              <div className="v3-util" role="tablist" aria-label="Instalações" onPointerDown={(e) => e.stopPropagation()}>
                {UTIL_TABS.map((t) => <button key={t.k} role="tab" aria-selected={util === t.k} className={util === t.k ? 'on' : ''} onClick={() => setUtil(t.k)}>{t.c && <i style={{ background: t.c }} />}{t.label}</button>)}
              </div>
            )}
          </div>
        ) : (
          <svg ref={svgRef} width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} className="v3-svg" fontFamily="Inter, system-ui, sans-serif">
            <defs>
              <radialGradient id="v3-glow"><stop offset="0" stopColor="#FFD35A" stopOpacity="0.85" /><stop offset="1" stopColor="#FFD35A" stopOpacity="0" /></radialGradient>
              <radialGradient id="v3-shadow"><stop offset="0" stopColor="#1C1830" stopOpacity="0.28" /><stop offset="1" stopColor="#1C1830" stopOpacity="0" /></radialGradient>
              <pattern id="v3-piso" width="0.5" height="0.5" patternUnits="userSpaceOnUse"><rect width="0.5" height="0.5" fill={FLOOR.piso} /><path d="M0 0H0.5M0 0V0.5" stroke="#CFCAC2" strokeWidth="0.02" /></pattern>
              <pattern id="v3-porcelanato" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill={FLOOR.porcelanato} /><path d="M0 0H1M0 0V1" stroke="#D6D2CB" strokeWidth="0.015" /></pattern>
              <pattern id="v3-madeira" width="2.4" height="0.2" patternUnits="userSpaceOnUse"><rect width="2.4" height="0.2" fill={FLOOR.madeira} /><path d="M0 0H2.4M1.2 0V0.2" stroke="#A97A4E" strokeWidth="0.015" /></pattern>
              <pattern id="v3-marmore" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill={FLOOR.marmore} /><path d="M0 2.2C0.8 1.9 1.3 2.4 2 1.6S2.8 0.9 3 0.7M0.4 0C0.7 0.6 1.6 0.7 1.9 1.3" stroke="#D9D3CA" strokeWidth="0.02" fill="none" /><path d="M0 0H3M0 0V3" stroke="#E2DED6" strokeWidth="0.012" /></pattern>
              <pattern id="v3-carpete" width="0.12" height="0.12" patternUnits="userSpaceOnUse"><rect width="0.12" height="0.12" fill={FLOOR.carpete} /><circle cx="0.06" cy="0.06" r="0.015" fill="#8C95A8" /></pattern>
              <pattern id="v3-cimento" width="0.6" height="0.6" patternUnits="userSpaceOnUse"><rect width="0.6" height="0.6" fill={FLOOR.cimento} /><circle cx="0.13" cy="0.2" r="0.02" fill="#AAAAA5" /><circle cx="0.42" cy="0.47" r="0.015" fill="#C5C5C0" /></pattern>
              <pattern id="v3-agua" width="1.2" height="0.6" patternUnits="userSpaceOnUse"><rect width="1.2" height="0.6" fill={FLOOR.agua} /><path d="M0 0.3c0.15-0.08 0.3-0.08 0.45 0s0.3 0.08 0.45 0 0.3-0.08 0.3 0" stroke="#9CCBF0" strokeWidth="0.03" fill="none" /></pattern>
            </defs>
            {/* sombra e base */}
            {(() => { const c = pr.p(cx, cy, -0.3); return <ellipse cx={c.X} cy={c.Y + cam.s * 0.4} rx={cam.s * (bounds.x1 - bounds.x0 + bounds.y1 - bounds.y0) * 0.42} ry={cam.s * (bounds.x1 - bounds.x0 + bounds.y1 - bounds.y0) * 0.42 * Math.max(0.25, Math.sin(cam.ph))} fill="url(#v3-shadow)" />; })()}
            {plinthFaces.map((f) => <polygon key={'pl' + f.key} points={f.pts} fill={f.fill} stroke={f.stroke} strokeWidth={0.6} strokeLinejoin="round" />)}
            {/* pisos no plano z = 0 */}
            <g transform={pr.plane(0)}>
              {rooms.map((r) => {
                const pat = ['piso', 'porcelanato', 'madeira', 'marmore', 'carpete', 'cimento', 'agua'].includes(r.floor) ? `url(#v3-${r.floor})` : FLOOR[r.floor] ?? FLOOR.nenhum;
                return <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.h} fill={pat} stroke="#00000022" strokeWidth={0.02} />;
              })}
              {pins.filter((p) => p.cat === 'luz' && p.on && light > 0).map((p) => <circle key={'g' + p.id} cx={p.x} cy={p.y} r={2.4} fill="url(#v3-glow)" opacity={light / 100} />)}
            </g>
            {/* paredes e móveis, do fundo para a frente */}
            {faces.map((f) => (
              <g key={f.key}>
                <polygon points={f.pts} fill={f.fill} fillOpacity={f.op} stroke={f.stroke} strokeOpacity={f.op < 1 ? 0.75 : 1} strokeWidth={f.sw} strokeLinejoin="round" />
                {f.icon && (() => {
                  const m = Math.min(f.icon.w, f.icon.h) * 0.8;
                  return (
                    <g transform={f.icon.tf}>
                      <g transform={`translate(${f.icon.x + (f.icon.w - m) / 2} ${f.icon.y + (f.icon.h - m) / 2}) scale(${m / 24})`} fill="none" stroke="#4A4F5A" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} dangerouslySetInnerHTML={{ __html: f.icon.svg }} />
                    </g>
                  );
                })()}
              </g>
            ))}
            {/* rótulos dos cômodos */}
            {showLabels && rooms.map((r) => {
              const c = pr.p(r.x + r.w / 2, r.y + r.h / 2, 0.02);
              const t1 = r.name, t2 = `${fmt(r.w * r.h)} m²`;
              const w = Math.max(t1.length * 6.6, t2.length * 6) + 18;
              return (
                <g key={'l' + r.id} transform={`translate(${c.X} ${c.Y})`} pointerEvents="none">
                  <rect x={-w / 2} y={-17} width={w} height={34} rx={9} fill="#FFFFFF" fillOpacity={0.88} stroke="#1A1A1814" />
                  <text y={-2} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="#1A1A18">{t1}</text>
                  <text y={11} textAnchor="middle" fontSize={10} fill="#6B6B66">{t2}</text>
                </g>
              );
            })}
            {/* pins flutuando */}
            {showPins && pins.map((p) => {
              const base = pr.p(p.x, p.y, 0), top = pr.p(p.x, p.y, H + 0.55);
              const dim = tab !== 'todos' && p.cat !== tab;
              const ti = p.icon ? techIcon(p.icon)?.svg : undefined;
              return (
                <g key={'p' + p.id} className="v3-pin" opacity={dim ? 0.18 : 1} style={{ cursor: 'pointer' }} onClick={() => onUpdate(p.id, { on: !p.on })}>
                  <title>{`${p.label} — ${p.on ? 'ligado' : 'desligado'} (clique para ${p.on ? 'desligar' : 'ligar'})`}</title>
                  <line x1={base.X} y1={base.Y} x2={top.X} y2={top.Y + 16} stroke={p.color} strokeWidth={1.2} strokeDasharray="3 3" opacity={0.7} />
                  <ellipse cx={base.X} cy={base.Y} rx={5} ry={5 * Math.max(0.3, Math.sin(cam.ph))} fill={p.color} opacity={0.5} />
                  {p.on && <circle cx={top.X} cy={top.Y} r={22} fill={p.color} opacity={0.2} />}
                  <circle cx={top.X} cy={top.Y} r={15} fill={p.on ? p.color : '#FFFFFF'} stroke={p.on ? '#FFFFFF' : p.color} strokeWidth={2} />
                  <svg x={top.X - 8} y={top.Y - 8} width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={p.on ? '#FFFFFF' : p.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ti ?? PIN_ICON[p.cat] }} />
                  {!dim && (
                    <g transform={`translate(${top.X} ${top.Y - 26})`}>
                      <rect x={-(p.label.length * 3.4 + 10)} y={-10} width={p.label.length * 6.8 + 20} height={18} rx={9} fill="#1D1B26" fillOpacity={0.86} />
                      <text y={3} textAnchor="middle" fontSize={10.5} fill="#FFFFFF">{p.label}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        )}

        {rooms.length > 0 && <button className={`btn v3-fazer${real ? ' real' : ''}`} title="Edite peça por peça e veja o custo" onPointerDown={(e) => e.stopPropagation()} onClick={onCasa}><Icon name="casa" />Fazer projeto de casa</button>}
        {rooms.length > 0 && (
          <aside className="v3-panel left" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
            {real && <>
              <div className="v3-h">Apresentação</div>
              {ctrl('Estilo', STYLES_3D.map((o) => <button key={o.k} className={`sp-chip${h3.style === o.k ? ' on' : ''}`} aria-pressed={h3.style === o.k} onClick={() => setH3({ style: o.k })}>{o.label}</button>))}
              {h3.style === 'realista' && ctrl('Luz do dia', ([['Manhã', 9], ['Tarde', 15.5], ['Noite', 19.75]] as const).map(([l, v]) => <button key={l} className={`sp-chip${Math.abs(hour - v) < 0.5 ? ' on' : ''}`} onClick={() => setHour(v)}>{l}</button>))}
              {ctrl(`Vista explodida · ${Math.round(explode * 100)}%`, <input type="range" className="sp-range" min={0} max={1} step={0.05} value={explode} onChange={(e) => setExplode(Number(e.target.value))} aria-label="Vista explodida (separar camadas)" />)}
              <div className="v3-h">Telhado e terreno</div>
              {ctrl('Telhado', ROOF_KINDS.map((o) => <button key={o.k} className={`sp-chip${h3.roof === o.k ? ' on' : ''}`} aria-pressed={h3.roof === o.k} onClick={() => setH3({ roof: o.k })}>{o.label}</button>))}
              {h3.roof !== 'nenhum' && h3.roof !== 'laje' && ctrl('Telhas', ROOF_MATS.map((o) => <button key={o.k} className={`sp-chip${h3.roofMat === o.k ? ' on' : ''}`} aria-pressed={h3.roofMat === o.k} onClick={() => setH3({ roofMat: o.k })}>{o.label}</button>))}
              {ctrl('Terreno', <>
                <button className={`sp-chip${h3.terrain === 'gramado' ? ' on' : ''}`} aria-pressed={h3.terrain === 'gramado'} onClick={() => setH3({ terrain: 'gramado' })}>Gramado</button>
                <button className={`sp-chip${h3.terrain === 'bloco' ? ' on' : ''}`} aria-pressed={h3.terrain === 'bloco'} onClick={() => setH3({ terrain: 'bloco' })}>Bloco de terra</button>
              </>)}
              {ctrl('Extras', <>
                {h3.roof === 'laje' && <button className={`sp-chip${h3.skylight ? ' on' : ''}`} aria-pressed={h3.skylight} onClick={() => setH3({ skylight: !h3.skylight })}>Claraboia</button>}
                <button className={`sp-chip${h3.garden ? ' on' : ''}`} aria-pressed={h3.garden} onClick={() => setH3({ garden: !h3.garden })}>Jardim</button>
                <button className={`sp-chip${h3.decor ? ' on' : ''}`} aria-pressed={h3.decor} onClick={() => setH3({ decor: !h3.decor })}>Decoração</button>
              </>)}
            </>}
            <div className="v3-h">Construção</div>
            {ctrl('Paredes', WALL_STYLES.map((w) => <button key={w} className={`sp-chip${style === w ? ' on' : ''}`} onClick={() => setStyle(w)}>{WALL_STYLE_LABEL[w]}</button>))}
            {ctrl('Cor das paredes', <>
              <button className={`sp-opt${!tint ? ' on' : ''}`} aria-label="Cor do material" title="Cor do material" onClick={() => setTint(undefined)}><span className="sp-sw" style={{ background: 'linear-gradient(135deg,#F2F2F4 50%,#A3A7AD 50%)' }} /></button>
              {(['roxo', 'azul', 'verde', 'amarelo', 'laranja', 'rosa', 'cinza'] as const).map((c) => <button key={c} className={`sp-opt${tint === LN[c] ? ' on' : ''}`} aria-label={c} title={c} onClick={() => setTint(LN[c])}><span className="sp-sw" style={{ background: LN[c] }} /></button>)}
            </>)}
            {ctrl(`Pé-direito · ${fmt(H, 1)} m`, <input type="range" className="sp-range" min={2.2} max={4.5} step={0.1} value={H} onChange={(e) => setH(Number(e.target.value))} aria-label="Pé-direito" />)}
            {ctrl('Mostrar', <>
              <button className={`sp-chip${showFurn ? ' on' : ''}`} aria-pressed={showFurn} onClick={() => setShowFurn((v) => !v)}>Móveis</button>
              <button className={`sp-chip${showPins ? ' on' : ''}`} aria-pressed={showPins} onClick={() => setShowPins((v) => !v)}>Dispositivos</button>
              <button className={`sp-chip${showLabels ? ' on' : ''}`} aria-pressed={showLabels} onClick={() => setShowLabels((v) => !v)}>Nomes</button>
            </>)}
            <div className="v3-note">{real ? 'Estilo, telhado e terreno ficam salvos na planta. Paredes, pisos e cores se editam nos cômodos.' : 'Paredes, pisos e cores ficam salvos nos cômodos pelo painel de propriedades. Aqui é a pré-visualização.'}</div>
          </aside>
        )}

        {rooms.length > 0 && (
          <aside className="v3-panel right" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
            {real && <HouseSide rooms={sideRooms} icons={items.map((i) => i.icon)} h3={h3} onH3={setH3} focusId={focusId} onFocus={(r) => { setFocusId(r.id); viewer.current?.focus(r.x + r.w / 2 - cx, r.y + r.h / 2 - cy, Math.max(r.w, r.h)); }} />}
            <div className="v3-card">
              <div className="v3-card-hd"><span>Iluminação</span><b>{light}%</b></div>
              <input type="range" className="sp-range" min={0} max={100} value={light} onChange={(e) => setLight(Number(e.target.value))} aria-label="Intensidade da iluminação" />
              <small>{pins.filter((p) => p.cat === 'luz' && p.on).length} de {pins.filter((p) => p.cat === 'luz').length} luzes ligadas</small>
            </div>
            <div className="v3-card" hidden={real && !pins.length}>
              <div className="v3-card-hd"><span>Dispositivos</span><b>{onCount}/{pins.length}</b></div>
              {shownPins.length === 0 && <small>{pins.length ? 'Nenhum nesta aba.' : 'Adicione pins (menu + › Pin / dispositivo) sobre a planta.'}</small>}
              {shownPins.map((p) => (
                <div key={p.id} className="v3-dev">
                  <span className="v3-dev-ic" style={{ background: p.on ? p.color : '#EEEEF2', color: p.on ? '#fff' : p.color }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: (p.icon && techIcon(p.icon)?.svg) || PIN_ICON[p.cat] }} />
                  </span>
                  <span className="v3-dev-t"><b>{p.label}</b><small>{p.status ?? PIN_LABEL[p.cat]}</small></span>
                  <button className={`wg-sw sm${p.on ? ' on' : ''}`} role="switch" aria-checked={p.on} aria-label={`${p.label}: ${p.on ? 'desligar' : 'ligar'}`} style={p.on ? { background: p.color } : undefined} onClick={() => onUpdate(p.id, { on: !p.on })}><i /></button>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      <div className="v3-bar">
        <span><i className="v3-dot" />Ao vivo</span>
        <span>{rooms.length} cômodos · {fmt(area)} m² · {openings.length} portas e janelas · {furniture.length} móveis</span>
        <span>{onCount} de {pins.length} dispositivos ligados</span>
        <span className="t3">{real ? 'Arraste para girar · botão direito move · roda aproxima · clique num nome ou no minimapa para ir ao cômodo' : 'Arraste para girar e inclinar · roda do mouse para zoom · ← → giram 22,5°'}</span>
      </div>
    </motion.div>
  );
}
