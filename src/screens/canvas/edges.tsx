import { memo } from 'react';
import { EdgeLabelRenderer, EdgeToolbar, Position, getSmoothStepPath, type EdgeProps } from '@xyflow/react';
import { EdgeBar } from './SelectionBar';
import type { TramaEdge } from '../../data/types';
import { useCanvasActions, useCanvasUI } from './context';
import { useReactFlow } from '@xyflow/react';

/** Conector ortogonal com cantos de 8px e seta aberta, como no design. */
export const FlowEdge = memo(function FlowEdge(p: EdgeProps<TramaEdge>) {
  const hot = useCanvasUI((s) => s.hovered != null && (s.hovered === p.source || s.hovered === p.target));
  const via = p.data?.via;
  const [path, lx, ly] = via != null && (p.sourcePosition === Position.Left || p.sourcePosition === Position.Right)
    ? elbow(p.sourceX, p.sourceY, p.sourcePosition === Position.Left ? -20 : 20, p.targetX, p.targetY, p.targetY + via)
    : getSmoothStepPath({
      sourceX: p.sourceX, sourceY: p.sourceY, sourcePosition: p.sourcePosition,
      targetX: p.targetX, targetY: p.targetY, targetPosition: p.targetPosition,
      borderRadius: 8, offset: 20,
    });
  const attach = !!p.data?.attach;
  const arrows = p.data?.arrows ?? 'end';
  const marker = attach || arrows === 'none' ? undefined : hot || p.selected ? 'url(#trama-arrow-hot)' : 'url(#trama-arrow)';
  const editing = useCanvasUI((s) => s.editing === p.id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const { checkpoint, presenting } = useCanvasActions();
  const rf = useReactFlow();
  const save = (v: string) => {
    setEditing(null);
    if (v === (p.data?.label ?? '')) return;
    checkpoint();
    rf.setEdges((es) => es.map((e) => (e.id === p.id ? { ...e, data: { ...e.data, label: v || undefined } } : e)));
  };
  return (
    <>
      <path d={path} className="react-flow__edge-interaction" fill="none" strokeOpacity={0} strokeWidth={16} onDoubleClick={() => setEditing(p.id)} />
      <path d={path} fill="none" className={`edge-path${attach ? ' attach' : ''}${hot ? ' hot' : ''}${p.data?.dashed ? ' dashed' : ''}`} markerEnd={marker} markerStart={arrows === 'both' ? marker : undefined} />
      {editing ? (
        <EdgeLabelRenderer>
          <input className="edge-input nodrag nopan" autoFocus defaultValue={p.data?.label ?? ''} placeholder="Rótulo" aria-label="Rótulo da ligação" style={{ left: lx, top: ly }}
            onBlur={(e) => save(e.currentTarget.value.trim())}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
        </EdgeLabelRenderer>
      ) : p.data?.label ? (
        <EdgeLabelRenderer>
          <span className={`edge-label mono${hot ? ' hot' : ''}`} style={{ left: lx, top: ly, pointerEvents: 'all', cursor: 'text' }} onDoubleClick={() => setEditing(p.id)}>{p.data.label}</span>
        </EdgeLabelRenderer>
      ) : null}
      {p.selected && !editing && !presenting && (
        <EdgeToolbar edgeId={p.id} x={lx} y={ly - 24} isVisible>
          <EdgeBar edge={{ id: p.id, source: p.source, target: p.target, data: p.data }} onLabel={() => setEditing(p.id)}
            onPatch={(pt) => { checkpoint(); rf.setEdges((es) => es.map((e) => (e.id === p.id ? { ...e, data: { ...e.data, ...pt } } : e))); }}
            onDelete={() => { checkpoint(); rf.deleteElements({ edges: [{ id: p.id }] }); }} />
        </EdgeToolbar>
      )}
    </>
  );
});

export const edgeTypes = { flow: FlowEdge };

/** Rota de retorno: sai 20px pela lateral, desce até uma faixa acima do destino e entra por cima. */
function elbow(sx: number, sy: number, out: number, tx: number, ty: number, y: number): [string, number, number] {
  const pts: [number, number][] = [[sx, sy], [sx + out, sy], [sx + out, y], [tx, y], [tx, ty]];
  const r = 8;
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [cx, cy] = pts[i], [nx, ny] = pts[i + 1];
    const r1 = Math.min(r, Math.hypot(cx - px, cy - py) / 2, Math.hypot(nx - cx, ny - cy) / 2);
    const a = [cx - Math.sign(cx - px) * r1, cy - Math.sign(cy - py) * r1];
    const b = [cx + Math.sign(nx - cx) * r1, cy + Math.sign(ny - cy) * r1];
    d += ` L${a[0]} ${a[1]} Q${cx} ${cy} ${b[0]} ${b[1]}`;
  }
  d += ` L${tx} ${ty}`;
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
