import { memo } from 'react';
import { EdgeLabelRenderer, EdgeToolbar, Position, getBezierPath, getSmoothStepPath, getStraightPath, type EdgeProps } from '@xyflow/react';
import { EdgeBar } from './SelectionBar';
import type { EdgeHead, TramaEdge } from '../../data/types';
import { useCanvasActions, useCanvasUI } from './context';
import { useReactFlow } from '@xyflow/react';
import { usePulsos } from '../../data/frotaPulso';
import { vaoNoMeio } from '../../data/frotaFios';
import '../../styles/luz.css';
import { FioDeLa } from './fio/FioDeLa';
import { altDaLetra, caminhoPreso, dobrasRedondas, pontoEm } from '../../data/formas';

const INTO: Record<string, [number, number]> = { left: [1, 0], right: [-1, 0], top: [0, 1], bottom: [0, -1] };
/** Cor do traço de uma ligação (cores livres, acento ou a linha padrão do tema). */
export const edgeColor = (c?: string) => (!c ? 'var(--line)' : c === 'acento' ? 'var(--accent-line)' : `var(--c-${c}-ln)`);

/** Ponta desenhada no próprio caminho (sai certa em qualquer cor e na exportação). */
function Head({ x, y, d, kind, color, w }: { x: number; y: number; d: [number, number]; kind: EdgeHead; color: string; w: number }) {
  const s = 5 + w * 2.2;
  const [dx, dy] = d, nx = -dy, ny = dx;
  const P = (a: number, b: number) => `${(x - dx * a + nx * b).toFixed(1)},${(y - dy * a + ny * b).toFixed(1)}`;
  const st = { stroke: color, strokeWidth: w, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  if (kind === 'triangle') return <polygon className="edge-head" points={`${P(0, 0)} ${P(s * 1.3, s * 0.65)} ${P(s * 1.3, -s * 0.65)}`} style={{ ...st, fill: color }} />;
  if (kind === 'diamond') return <polygon className="edge-head" points={`${P(0, 0)} ${P(s, s * 0.55)} ${P(s * 2, 0)} ${P(s, -s * 0.55)}`} style={{ ...st, fill: color }} />;
  if (kind === 'dot') return <circle className="edge-head" cx={x - dx * s * 0.5} cy={y - dy * s * 0.5} r={s * 0.5} style={{ ...st, fill: color }} />;
  if (kind === 'bar') return <polyline className="edge-head" points={`${P(1, s * 0.8)} ${P(1, -s * 0.8)}`} style={{ ...st, fill: 'none', strokeWidth: w + 0.5 }} />;
  return <polyline className="edge-head" points={`${P(s, s * 0.75)} ${P(0, 0)} ${P(s, -s * 0.75)}`} style={{ ...st, fill: 'none' }} />;
}

/** A biblioteca liga na beirada de fora da porta, que tem 10px e fica no meio da borda: o caminho preso conta da borda do elemento. */
const PORTA = 5, LADO: Record<string, 't' | 'r' | 'b' | 'l'> = { top: 't', right: 'r', bottom: 'b', left: 'l' };
/** Caminho, lugar do rótulo e as duas pontas de uma ligação com caminho preso; null quando ela segue a rota automática. */
function preso(p: EdgeProps<TramaEdge>): [string, number, number, [number, number], [number, number]] | null {
  const d = p.data; if (!d?.pontos) return null;
  const borda = (x: number, y: number, l: Position): [number, number] => { const [a, b] = INTO[l] ?? [0, 0]; return [x + a * PORTA, y + b * PORTA]; };
  const c = caminhoPreso(d.pontos, borda(p.sourceX, p.sourceY, p.sourcePosition), borda(p.targetX, p.targetY, p.targetPosition), LADO[p.sourcePosition], LADO[p.targetPosition]);
  return c && [dobrasRedondas(c, 4), ...pontoEm(c, d.em), c[0], c[c.length - 1]];
}
/** Ligação: rota suave (cantos arredondados), cotovelo, curva ou reta; cor, espessura, traço, pontas e fluxo. */
export const FlowEdge = memo(function FlowEdge(p: EdgeProps<TramaEdge>) {
  const hot = useCanvasUI((s) => s.hovered != null && (s.hovered === p.source || s.hovered === p.target));
  // ligação de um card da Frota: acende a cada ação de um agente; para no meio quando ele espera a pessoa e arrebenta no erro
  const sai = usePulsos((s) => s[p.source]), chega = usePulsos((s) => s[p.target]), pulso = sai ?? chega, luz = !!pulso && Date.now() - pulso.em < 6000;
  const d = p.data ?? {};
  const via = d.via;
  const shape = d.shape ?? 'smooth';
  const pos = { sourceX: p.sourceX, sourceY: p.sourceY, sourcePosition: p.sourcePosition, targetX: p.targetX, targetY: p.targetY, targetPosition: p.targetPosition };
  const reto = preso(p), [ix, iy] = reto?.[3] ?? [p.sourceX, p.sourceY], [fx, fy] = reto?.[4] ?? [p.targetX, p.targetY];
  const [path, lx, ly] = reto ?? (via != null && shape === 'smooth' && (p.sourcePosition === Position.Left || p.sourcePosition === Position.Right)
    ? elbow(p.sourceX, p.sourceY, p.sourcePosition === Position.Left ? -20 : 20, p.targetX, p.targetY, p.targetY + via)
    : shape === 'curve' ? getBezierPath(pos)
      : shape === 'straight' ? getStraightPath(pos)
        : getSmoothStepPath({ ...pos, borderRadius: shape === 'elbow' ? 0 : 8, offset: 20 }));
  const attach = !!d.attach;
  const arrows = attach ? 'none' : d.arrows ?? 'end';
  const w = d.width ?? 1.5;
  const parou = !p.selected && (pulso?.jeito === 'erro' || pulso?.jeito === 'espera') ? pulso.jeito : undefined;
  const color = parou === 'erro' ? 'var(--crit)' : parou ? 'var(--warn-fill)' : hot || p.selected ? 'var(--accent-line)' : attach ? undefined : edgeColor(d.color);
  // Direção de chegada em cada ponta (para desenhar as pontas).
  const straight = shape === 'straight';
  const len = Math.hypot(p.targetX - p.sourceX, p.targetY - p.sourceY) || 1;
  const toT: [number, number] = straight ? [(p.targetX - p.sourceX) / len, (p.targetY - p.sourceY) / len] : via != null && !reto && shape === 'smooth' ? [0, 1] : INTO[p.targetPosition] ?? [1, 0];
  const toS: [number, number] = straight ? [-toT[0], -toT[1]] : INTO[p.sourcePosition] ?? [-1, 0];
  const editing = useCanvasUI((s) => s.editing === p.id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const { checkpoint, presenting } = useCanvasActions();
  const rf = useReactFlow();
  const save = (v: string) => {
    setEditing(null);
    if (v === (d.label ?? '')) return;
    checkpoint();
    rf.setEdges((es) => es.map((e) => (e.id === p.id ? { ...e, data: { ...e.data, label: v || undefined } } : e)));
  };
  const dash = d.dotted ? `${w} ${w * 3 + 2}` : d.dashed ? `${w * 4 + 2} ${w * 3 + 2}` : undefined;
  const head = d.head ?? 'arrow';
  return (
    <>
      <path d={path} className="react-flow__edge-interaction" fill="none" strokeOpacity={0} strokeWidth={16} onDoubleClick={() => setEditing(p.id)} />
      <path d={path} fill="none" pathLength={parou ? 1 : undefined} className={`edge-path${attach ? ' attach' : ''}${hot ? ' hot' : ''}`}
        style={{ ...(color ? { stroke: color } : {}), strokeWidth: w, ...(parou ? { strokeDasharray: vaoNoMeio(p.sourceX, p.sourceY, p.targetX, p.targetY, false, parou === 'erro' ? 34 : 18) } : dash ? { strokeDasharray: dash } : {}), strokeLinecap: d.dotted ? 'round' : undefined }} />
      {d.animated && !attach && <path d={path} fill="none" className="edge-flow" style={{ stroke: color ?? 'var(--line)', strokeWidth: w + 1.5 }} />}
      <FioDeLa id={p.id} d={path} />
      {luz && <path key={pulso.em} d={path} pathLength={1} className={`tt-luz${sai ? '' : ' volta'}`} aria-hidden />}
      {color && arrows !== 'none' && <Head x={fx} y={fy} d={toT} kind={head} color={color} w={Math.max(1.25, w)} />}
      {color && arrows === 'both' && <Head x={ix} y={iy} d={toS} kind={head} color={color} w={Math.max(1.25, w)} />}
      {color && d.dots && (<>
        <circle className="edge-dot" cx={ix} cy={iy} r={3.5 + w / 2} style={{ stroke: color, strokeWidth: 1.5, fill: 'var(--surface)' }} />
        {arrows === 'none' && <circle className="edge-dot" cx={fx} cy={fy} r={3.5 + w / 2} style={{ stroke: color, strokeWidth: 1.5, fill: 'var(--surface)' }} />}
      </>)}
      {editing ? (
        <EdgeLabelRenderer>
          <input className="edge-input nodrag nopan" autoFocus defaultValue={d.label ?? ''} placeholder="Rótulo" aria-label="Rótulo da ligação" style={{ left: lx, top: ly }}
            onBlur={(e) => save(e.currentTarget.value.trim())}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
        </EdgeLabelRenderer>
      ) : d.label ? (
        <EdgeLabelRenderer>
          {(() => {
            const tag = d.tag ?? (!reto && /^\d{1,3}$/.test(d.label) ? 'badge' : undefined);
            const fill = d.color ? edgeColor(d.color) : 'var(--accent)';
            return tag
              ? <span data-lig={p.id} className={`edge-label edge-${tag}${hot ? ' hot' : ''}`} style={{ left: lx, top: ly, pointerEvents: 'all', cursor: 'text', background: fill, borderColor: fill }} onDoubleClick={() => setEditing(p.id)}>{d.label}</span>
              : <span data-lig={p.id} className={`edge-label mono${hot ? ' hot' : ''}${d.color ? ' tinted' : ''}${reto ? ' reto' : ''}`} style={{ left: lx, top: ly, pointerEvents: 'all', cursor: 'text', ...(reto && d.letra ? { fontSize: d.letra, lineHeight: `${altDaLetra(d.letra)}px` } : {}), ...(d.color && !hot ? reto ? { color: `var(--c-${d.color}-fg)` } : { color: edgeColor(d.color), borderColor: edgeColor(d.color) } : {}) }} onDoubleClick={() => setEditing(p.id)}>{d.label}</span>;
          })()}
        </EdgeLabelRenderer>
      ) : null}
      {p.selected && !editing && !presenting && (
        <EdgeToolbar edgeId={p.id} x={lx} y={ly - 24} isVisible>
          <EdgeBar edge={{ id: p.id, source: p.source, target: p.target, data: p.data }} onLabel={() => setEditing(p.id)}
            onPatch={(pt) => {
              checkpoint();
              rf.setEdges((es) => es.map((e) => {
                if (e.id !== p.id) return e;
                if (pt.__flip) return { ...e, source: e.target, target: e.source, sourceHandle: e.targetHandle, targetHandle: e.sourceHandle, data: { ...e.data, via: undefined, pontos: undefined } };
                return { ...e, data: { ...e.data, ...pt } };
              }));
            }}
            onDelete={() => { checkpoint(); rf.deleteElements({ edges: [{ id: p.id }] }); }} />
        </EdgeToolbar>
      )}
    </>
  );
});

export const edgeTypes = { flow: FlowEdge };

/** Rota de retorno: sai 20px pela lateral, desce até uma faixa acima do destino e entra por cima. */
function elbow(sx: number, sy: number, out: number, tx: number, ty: number, y: number): [string, number, number] {
  const d = dobrasRedondas([[sx, sy], [sx + out, sy], [sx + out, y], [tx, y], [tx, ty]]);
  return [d, (sx + out + tx) / 2, y];
}

export function EdgeMarkers() {
  const m = (id: string, color: string) => (
    <marker id={id} viewBox="0 0 8 12" refX="7" refY="6" markerWidth="8" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path d="M1 1 L7 6 L1 11" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </marker>
  );
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        {m('trama-arrow', 'var(--line)')}
        {m('trama-arrow-hot', 'var(--accent-line)')}
        {/* Traço de rascunho (feito à mão), como no diagram-design: só nas formas, nunca no texto */}
        <filter id="trama-sketch" x="-3%" y="-3%" width="106%" height="106%">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="3" />
        </filter>
      </defs>
    </svg>
  );
}
