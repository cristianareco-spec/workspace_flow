import { memo, useMemo, type CSSProperties } from 'react';
import rough from 'roughjs';
import { headPath, linePath, shapePath } from '../../data/formas';
import type { ColorName, ElStyle, FillStyle, Ink, Sloppiness, StrokeStyle } from '../../data/types';

/**
 * Desenho com cara de rascunho, no estilo do Excalidraw (MIT): o rough.js gera os traços
 * a partir de um caminho SVG; as cores vêm das variáveis do tema, então funcionam no claro e no escuro.
 */
const gen = rough.generator();

export const STROKE_PX: Record<1 | 2 | 4, number> = { 1: 1.5, 2: 2.5, 4: 4.5 };
export const inkVar = (ink?: Ink, fallback = 'var(--text)') =>
  !ink ? fallback : ink === 'tinta' ? 'var(--text)' : ink === 'acento' ? 'var(--accent)' : `var(--c-${ink}-fg)`;
export const fillVar = (c?: ColorName, fill?: FillStyle) => `var(--c-${c ?? 'branco'}-${fill === 'forte' ? 'forte' : 'bg'})`;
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

// Os contornos moram em src/data/formas.ts, sem tela, para o PDF desenhar igual (0.48).
export { shapePath, linePath, headPath };

const cheio = (f?: FillStyle) => f === 'solid' || f === 'forte';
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
      const pattern = p.fill && p.fill !== 'none' && !cheio(p.fill);
      if (r === 0 && !pattern) {
        paths.push({ d: p.d, stroke: p.stroke, fill: cheio(p.fill) ? p.fillColor : undefined, width: strokeWidth, dash });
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
        fillStyle: p.fill && p.fill !== 'none' ? (p.fill === 'forte' ? 'solid' : p.fill) : undefined,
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
