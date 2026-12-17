import { motion } from 'motion/react';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import { COLORS, COLOR_LABEL, SHAPES, SHAPE_LABEL, type ColorName, type ShapeKind, type TextSize, type TramaEdge, type TramaNode } from '../../data/types';
import { ShapeGlyph } from './Chrome';

const COLORABLE = new Set(['note', 'shape', 'text', 'draw']);
const SIZES: [TextSize, string][] = [['s', 'P'], ['m', 'M'], ['l', 'G'], ['xl', 'GG']];

function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return <span className="tt">{children}<span className="tip" style={{ bottom: 'auto', top: 'calc(100% + 6px)' }}><span className="tipb">{label}</span></span></span>;
}

/** Barra flutuante sobre o elemento selecionado: cor, forma, tamanho do texto, rascunho, abrir, duplicar e excluir. */
export function SelectionBar({ nodes, onPatch, onDuplicate, onDelete, onOpen, onOpenStep, onEdit }: {
  nodes: TramaNode[];
  onPatch: (patch: Record<string, unknown>) => void;
  onDuplicate: () => void; onDelete: () => void; onOpen: () => void; onOpenStep: () => void; onEdit: () => void;
}) {
  const one = nodes.length === 1 ? nodes[0] : null;
  const d = (one?.data ?? {}) as Record<string, unknown>;
  const type = one?.type;
  const colorable = nodes.every((n) => COLORABLE.has(n.type!));
  const color = (d.color as string | undefined) ?? (type === 'note' ? 'amarelo' : type === 'shape' ? 'branco' : undefined);
  const btn = (label: string, icon: Parameters<typeof Icon>[0]['name'], fn: () => void, on?: boolean, danger?: boolean) => (
    <Tip label={label}>
      <button className={`btn i ${on ? 'on' : 'g'}`} aria-label={label} aria-pressed={on} onClick={fn} style={danger ? { color: 'var(--crit)' } : undefined}><Icon name={icon} /></button>
    </Tip>
  );
  return (
    <motion.div className="float sel-bar nodrag nopan" role="toolbar" aria-label="Ações do elemento"
      initial={{ opacity: 0, y: 4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
      onMouseDown={(e) => e.stopPropagation()}>
      {type === 'shape' && (
        <>
          <Select className="ghost" value={d.shape as ShapeKind} label="Forma" minWidth={200} style={{ width: 52 }}
            onChange={(v) => onPatch({ shape: v })}
            options={SHAPES.map((k) => ({ value: k, label: SHAPE_LABEL[k], icon: <ShapeGlyph shape={k} size={16} /> }))} />
          <span className="divider-v" style={{ margin: '0 2px' }} />
        </>
      )}
      {colorable && (
        <>
          {(type === 'draw' ? (['tinta', 'acento', ...COLORS.filter((c) => c !== 'branco' && c !== 'cinza')] as const) : COLORS).map((c) => (
            <Tip key={c} label={c === 'tinta' ? 'Tinta' : c === 'acento' ? 'Acento' : COLOR_LABEL[c as ColorName]}>
              <button aria-label={`Cor ${c}`} className={`swatch ${c === 'tinta' || c === 'acento' ? '' : `c-${c}`}${color === c || (type === 'draw' && !d.color && c === 'tinta') ? ' on' : ''}`}
                style={{ margin: '0 2px', ...(c === 'tinta' ? { background: 'var(--text)', borderColor: 'var(--text)' } : c === 'acento' ? { background: 'var(--accent)', borderColor: 'var(--accent)' } : type === 'draw' ? { background: `var(--c-${c}-fg)` } : {}) }}
                onClick={() => onPatch({ color: c })} />
            </Tip>
          ))}
          <span className="divider-v" style={{ margin: '0 4px' }} />
        </>
      )}
      {(type === 'text' || type === 'shape') && (
        <>
          <div className="seg" style={{ height: 30 }} role="group" aria-label="Tamanho do texto">
            {SIZES.map(([k, l]) => (
              <button key={k} className={(d.size ?? (type === 'text' ? 'm' : 's')) === k ? 'on' : ''} style={{ minWidth: 30, padding: '0 6px' }} onClick={() => onPatch({ size: k })} aria-label={`Texto ${l}`}>{l}</button>
            ))}
          </div>
          <span className="divider-v" style={{ margin: '0 4px' }} />
        </>
      )}
      {type === 'shape' && (
        <>
          {btn('Traço de rascunho (feito à mão)', 'sketch', () => onPatch({ sketch: !d.sketch }), !!d.sketch)}
          {btn('Só contorno', 'frame', () => onPatch({ outline: !d.outline }), !!d.outline)}
          <span className="divider-v" style={{ margin: '0 4px' }} />
        </>
      )}
      {type === 'draw' && (
        <>
          <div className="seg" style={{ height: 30 }} role="group" aria-label="Espessura">
            {([[1.5, 'Fino'], [2.5, 'Médio'], [5, 'Grosso']] as const).map(([w, l]) => (
              <button key={w} className={(d.stroke ?? 2.5) === w ? 'on' : ''} style={{ padding: '0 8px' }} onClick={() => onPatch({ stroke: w })}>{l}</button>
            ))}
          </div>
          <span className="divider-v" style={{ margin: '0 4px' }} />
        </>
      )}
      {one && ['note', 'text', 'shape', 'step', 'decision'].includes(type!) && btn('Editar texto (Enter)', 'type', onEdit)}
      {type === 'step' && (
        <Tip label="Abrir o workspace da etapa">
          <button className="btn g" onClick={onOpenStep}><Icon name="open" />Abrir</button>
        </Tip>
      )}
      {one && ['doc', 'image', 'media'].includes(type!) && <Tip label="Abrir conteúdo"><button className="btn g" onClick={onOpen}><Icon name="open" />Abrir</button></Tip>}
      {btn(nodes.length > 1 ? `Duplicar ${nodes.length} itens (⌘D)` : 'Duplicar (⌘D)', 'copy', onDuplicate)}
      {btn(nodes.length > 1 ? `Excluir ${nodes.length} itens` : 'Excluir (Delete)', 'trash', onDelete, false, true)}
    </motion.div>
  );
}

/** Barra da ligação selecionada: rótulo, tracejado, setas e excluir. */
export function EdgeBar({ edge, onPatch, onLabel, onDelete }: { edge: TramaEdge; onPatch: (p: Record<string, unknown>) => void; onLabel: () => void; onDelete: () => void }) {
  const arrows = edge.data?.arrows ?? 'end';
  const b = (label: string, icon: Parameters<typeof Icon>[0]['name'], fn: () => void, on?: boolean, danger?: boolean) => (
    <Tip label={label}><button className={`btn i ${on ? 'on' : 'g'}`} aria-label={label} aria-pressed={on} onClick={fn} style={danger ? { color: 'var(--crit)' } : undefined}><Icon name={icon} /></button></Tip>
  );
  return (
    <motion.div className="float sel-bar nodrag nopan" role="toolbar" aria-label="Ações da ligação"
      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.14 }} onMouseDown={(e) => e.stopPropagation()}>
      <Tip label="Rótulo (duplo clique na linha)"><button className="btn g" onClick={onLabel}><Icon name="type" />{edge.data?.label ? 'Editar rótulo' : 'Rótulo'}</button></Tip>
      <span className="divider-v" style={{ margin: '0 4px' }} />
      {b('Linha contínua', 'line', () => onPatch({ dashed: false }), !edge.data?.dashed)}
      {b('Linha tracejada', 'dash', () => onPatch({ dashed: true }), !!edge.data?.dashed)}
      <span className="divider-v" style={{ margin: '0 4px' }} />
      {b('Seta no fim', 'chev-r', () => onPatch({ arrows: 'end' }), arrows === 'end')}
      {b('Setas nas duas pontas', 'arrows2', () => onPatch({ arrows: 'both' }), arrows === 'both')}
      {b('Sem seta', 'minus', () => onPatch({ arrows: 'none' }), arrows === 'none')}
      <span className="divider-v" style={{ margin: '0 4px' }} />
      {b('Excluir ligação', 'trash', onDelete, false, true)}
    </motion.div>
  );
}
