import { motion } from 'motion/react';
import { Icon } from '../../components/ui';
import type { TramaEdge, TramaNode } from '../../data/types';
import { canGoLive } from './web';


function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return <span className="tt">{children}<span className="tip" style={{ bottom: 'auto', top: 'calc(100% + 6px)' }}><span className="tipb">{label}</span></span></span>;
}

/** Barra flutuante sobre o elemento selecionado: editar, abrir, duplicar e excluir (o estilo fica no painel de propriedades). */
export function SelectionBar({ nodes, onDuplicate, onDelete, onOpen, onOpenStep, onEdit, onLive }: {
  nodes: TramaNode[];
  onPatch: (patch: Record<string, unknown>) => void;
  onDuplicate: () => void; onDelete: () => void; onOpen: () => void; onOpenStep: () => void; onEdit: () => void; onLive: () => void;
}) {
  const one = nodes.length === 1 ? nodes[0] : null;
  const type = one?.type;
  const btn = (label: string, icon: Parameters<typeof Icon>[0]['name'], fn: () => void, on?: boolean, danger?: boolean) => (
    <Tip label={label}>
      <button className={`btn i ${on ? 'on' : 'g'}`} aria-label={label} aria-pressed={on} onClick={fn} style={danger ? { color: 'var(--crit)' } : undefined}><Icon name={icon} /></button>
    </Tip>
  );
  return (
    <motion.div className="float sel-bar nodrag nopan" role="toolbar" aria-label="Ações do elemento"
      initial={{ opacity: 0, y: 4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
      onMouseDown={(e) => e.stopPropagation()}>
      {one && ['note', 'text', 'shape', 'step', 'decision', 'line'].includes(type!) && btn(one.type === 'line' ? 'Rótulo da seta (Enter)' : 'Editar texto (Enter)', 'type', onEdit)}
      {type === 'step' && (
        <Tip label="Abrir o workspace da etapa">
          <button className="btn g" onClick={onOpenStep}><Icon name="open" />Abrir</button>
        </Tip>
      )}
      {one && type === 'web' && <Tip label="Abrir o sistema ao vivo"><button className="btn g" onClick={onOpen}><Icon name="monitor" />Abrir ao vivo</button></Tip>}
      {one && canGoLive(one) && <Tip label="Transformar o print no sistema real, com explicações"><button className="btn g" onClick={onLive}><Icon name="monitor" />Tela ao vivo</button></Tip>}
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
