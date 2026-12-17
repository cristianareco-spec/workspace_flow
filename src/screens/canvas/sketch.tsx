import { memo, useMemo, type CSSProperties } from 'react';
import rough from 'roughjs';
import type { ColorName, ElStyle, FillStyle, Ink, LineShape, Arrowhead, ShapeKind, Sloppiness, StrokeStyle } from '../../data/types';

/**
 * Desenho com cara de rascunho, no estilo do Excalidraw (MIT): o rough.js gera os traços
 * a partir de um caminho SVG; as cores vêm das variáveis do tema, então funcionam no claro e no escuro.
 */
const gen = rough.generator();

export const STROKE_PX: Record<1 | 2 | 4, number> = { 1: 1.5, 2: 2.5, 4: 4.5 };
export const inkVar = (ink?: Ink, fallback = 'var(--text)') =>
  !ink ? fallback : ink === 'tinta' ? 'var(--text)' : ink === 'acento' ? 'var(--accent)' : `var(--c-${ink}-fg)`;
export const fillVar = (c?: ColorName) => `var(--c-${c ?? 'branco'}-bg)`;
/** Cor das linhas da hachura: mais forte que o fundo, para aparecer. */
export const hatchVar = (c?: ColorName) => (!c || c === 'branco' ? 'var(--border-strong)' : `var(--c-${c}-bd)`);
export const dashOf = (s: StrokeStyle | undefined, w: number) => (s === 'dashed' ? [w * 4, w * 3] : s === 'dotted' ? [0.1, w * 2.6] : undefined);

/** Semente fixa por elemento: o traço não "treme" a cada renderização. */
export function seedOf(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (Math.abs(h) % 2 ** 31) + 1;
}

/** Estilo efetivo de uma forma, juntando o novo modelo com os campos antigos (sketch, outline). */
export function shapeStyle(d: ElStyle & { color?: ColorName; sketch?: boolean; outline?: boolean }) {
  return {
    rough: (d.rough ?? (d.sketch ? 1 : 0)) as Sloppiness,
    fill: (d.fill ?? (d.outline ? 'none' : 'solid')) as FillStyle,
    strokeWidth: (d.strokeWidth ?? 1) as 1 | 2 | 4,
    strokeStyle: d.strokeStyle ?? 'solid',
  };
}

/** Contorno de cada forma em pixels (largura w, altura h). */
export function shapePath(kind: ShapeKind, w: number, h: number, edges?: 'sharp' | 'round'): { d: string; extra?: string } {
  const rr = (r: number) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (!r) return `M0 0 H${w} V${h} H0 Z`;
    return `M${r} 0 H${w - r} A${r} ${r} 0 0 1 ${w} ${r} V${h - r} A${r} ${r} 0 0 1 ${w - r} ${h} H${r} A${r} ${r} 0 0 1 0 ${h - r} V${r} A${r} ${r} 0 0 1 ${r} 0 Z`;
  };
  switch (kind) {
    case 'rect': return { d: rr(edges === 'round' ? 12 : 0) };
    case 'round': return { d: rr(edges === 'sharp' ? 0 : 18) };
    case 'pill': return { d: rr(h / 2) };
    case 'ellipse': return { d: `M0 ${h / 2} A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2} A${w / 2} ${h / 2} 0 1 1 0 ${h / 2} Z` };
    case 'diamond': return { d: `M${w / 2} 0 L${w} ${h / 2} L${w / 2} ${h} L0 ${h / 2} Z` };
    case 'hexagon': { const i = Math.min(w * 0.18, h * 0.5); return { d: `M${i} 0 L${w - i} 0 L${w} ${h / 2} L${w - i} ${h} L${i} ${h} L0 ${h / 2} Z` }; }
    case 'parallelogram': { const s = Math.min(w * 0.18, h); return { d: `M${s} 0 L${w} 0 L${w - s} ${h} L0 ${h} Z` }; }
    case 'cylinder': {
      const ry = Math.min(h * 0.12, w * 0.25);
      return { d: `M0 ${ry} A${w / 2} ${ry} 0 0 1 ${w} ${ry} V${h - ry} A${w / 2} ${ry} 0 0 1 0 ${h - ry} Z`, extra: `M0 ${ry} A${w / 2} ${ry} 0 0 0 ${w} ${ry}` };
    }
    case 'document': return { d: `M0 0 H${w} V${h * 0.86} C${w * 0.75} ${h * 0.7} ${w * 0.25} ${h * 1.04} 0 ${h * 0.88} Z` };
  }
}

/* ---------- Setas e linhas ---------- */
type Pt = [number, number];
const ang = (a: Pt, b: Pt) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/** Caminho da linha e a direção em cada ponta (para desenhar as pontas da seta). */
export function linePath(points: Pt[], shape: LineShape = 'straight') {
  const p = points;
  const a = p[0], b = p[p.length - 1];
  if (shape === 'elbow' && p.length >= 2) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dx) >= Math.abs(dy)) {
      const mx = a[0] + dx / 2;
      return { d: `M${a[0]} ${a[1]} H${mx} V${b[1]} H${b[0]}`, start: dx >= 0 ? Math.PI : 0, end: dx >= 0 ? 0 : Math.PI };
    }
    const my = a[1] + dy / 2;
    return { d: `M${a[0]} ${a[1]} V${my} H${b[0]} V${b[1]}`, start: dy >= 0 ? -Math.PI / 2 : Math.PI / 2, end: dy >= 0 ? Math.PI / 2 : -Math.PI / 2 };
  }
  if (shape === 'curve' && p.length > 2) {
    // Catmull-Rom → Bézier: a curva passa por todos os pontos.
    let d = `M${a[0]} ${a[1]}`;
    let s0 = 0, e0 = 0;
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2;
      const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
      if (i === 0) s0 = ang(c1, p1);
      if (i === p.length - 2) e0 = ang(c2, p2);
    }
    return { d, start: s0, end: e0 };
  }
  return { d: `M${p.map((q) => `${q[0]} ${q[1]}`).join(' L')}`, start: ang(p[1], p[0]), end: ang(p[p.length - 2], b) };
}

/** Ponta de seta na posição `tip`, apontando na direção `dir` (radianos). */
export function headPath(kind: Arrowhead, tip: Pt, dir: number, sw: number): { d: string; filled: boolean } | null {
  if (kind === 'none') return null;
  const size = 9 + sw * 2.4;
  const at = (len: number, off: number): Pt => [tip[0] - Math.cos(dir + off) * len, tip[1] - Math.sin(dir + off) * len];
  const f = (q: Pt) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  switch (kind) {
    case 'arrow': return { d: `M${f(at(size, 0.45))} L${f(tip)} L${f(at(size, -0.45))}`, filled: false };
    case 'triangle': return { d: `M${f(at(size, 0.42))} L${f(tip)} L${f(at(size, -0.42))} Z`, filled: true };
    case 'bar': { const n = dir + Math.PI / 2, r = size * 0.55; return { d: `M${tip[0] + Math.cos(n) * r} ${tip[1] + Math.sin(n) * r} L${tip[0] - Math.cos(n) * r} ${tip[1] - Math.sin(n) * r}`, filled: false }; }
    case 'dot': { const r = size * 0.32, c = at(r, 0); return { d: `M${c[0] - r} ${c[1]} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0`, filled: true }; }
    case 'diamond': { const m = at(size * 0.55, 0); const back = at(size * 1.1, 0); const n = dir + Math.PI / 2, r = size * 0.32; return { d: `M${f(tip)} L${m[0] + Math.cos(n) * r} ${m[1] + Math.sin(n) * r} L${f(back)} L${m[0] - Math.cos(n) * r} ${m[1] - Math.sin(n) * r} Z`, filled: true }; }
  }
}

/* ---------- Renderização ---------- */
export type Part = {
  d: string;
  /** Cor do traço (CSS) ou nada. */
  stroke?: string;
  /** Preenchimento: estilo e cores (fundo para sólido, linhas para hachura). */
  fill?: FillStyle; fillColor?: string; hatchColor?: string;
};

/** Desenha as partes com traço limpo (rugosidade 0 e fundo sólido) ou com o rough.js. */
export const Sketch = memo(function Sketch({ parts, w, h, seed, rough: r = 0, strokeWidth = 1.5, strokeStyle, className, style }: {
  parts: Part[]; w: number; h: number; seed: number; rough?: Sloppiness; strokeWidth?: number; strokeStyle?: StrokeStyle; className?: string; style?: CSSProperties;
}) {
  const dash = dashOf(strokeStyle, strokeWidth);
  const out = useMemo(() => {
    const paths: { d: string; stroke?: string; fill?: string; width: number; dash?: number[] }[] = [];
    for (const p of parts) {
      const pattern = p.fill && p.fill !== 'none' && p.fill !== 'solid';
      if (r === 0 && !pattern) {
        paths.push({ d: p.d, stroke: p.stroke, fill: p.fill === 'solid' ? p.fillColor : undefined, width: strokeWidth, dash });
        continue;
      }
      const drawable = gen.path(p.d, {
        seed,
        roughness: [0, 1, 2.4][r],
        bowing: r ? 1 : 0,
        disableMultiStroke: r === 0,
        preserveVertices: r === 0,
        stroke: p.stroke ? 'S' : 'none',
        strokeWidth,
        strokeLineDash: dash,
        fill: p.fill && p.fill !== 'none' ? 'F' : undefined,
        fillStyle: p.fill && p.fill !== 'none' ? p.fill : undefined,
        fillWeight: strokeWidth / 2,
        hachureGap: 4 + strokeWidth * 2,
        curveStepCount: 12,
      });
      for (const q of gen.toPaths(drawable)) {
        const isFill = q.fill === 'F';
        const hatch = q.stroke === 'F';
        paths.push({
          d: q.d,
          stroke: q.stroke === 'S' ? p.stroke : hatch ? (p.hatchColor ?? p.fillColor) : undefined,
          fill: isFill ? p.fillColor : undefined,
          width: q.strokeWidth || strokeWidth,
          dash: q.stroke === 'S' ? dash : undefined,
        });
      }
    }
    return paths;
  }, [parts, r, seed, strokeWidth, dash?.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <svg className={className} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ overflow: 'visible', ...style }}>
      {out.map((p, i) => (
        <path key={i} d={p.d} style={{ fill: p.fill ?? 'none', stroke: p.stroke ?? 'none', strokeWidth: p.width, strokeDasharray: p.dash?.join(' '), strokeLinecap: 'round', strokeLinejoin: 'round' }} />
      ))}
    </svg>
  );
});

/** Classes de fonte e alinhamento do texto. */
export const textClass = (d: ElStyle) => `${d.font && d.font !== 'sans' ? ` f-${d.font}` : ''}${d.align ? ` ta-${d.align}` : ''}`;
