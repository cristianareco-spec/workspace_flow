import { useState } from 'react';
import { atalho } from '../../data/atalho';
import { motion } from 'motion/react';
import { Avatar, Icon } from '../../components/ui';
import { useTrama } from '../../data/store';
import { COLOR_LABEL, EDGE_HEADS, EDGE_SHAPES, type ColorName, type EdgeHead, type EdgeShape, type TramaEdge, type TramaNode } from '../../data/types';
import { edgeColor } from './edges';
const COLOR_NAME: Record<string, string> = { ...COLOR_LABEL, acento: 'Cor da marca' };
import { canGoLive } from './web';
import { BarraJornada } from './JornadaPainel';


function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return <span className="tt">{children}<span className="tip" style={{ bottom: 'auto', top: 'calc(100% + 6px)' }}><span className="tipb">{label}</span></span></span>;
}

/** Barra flutuante sobre o elemento selecionado: editar, abrir, duplicar e excluir (o estilo fica no painel de propriedades). */
export function SelectionBar({ nodes, onDuplicate, onDelete, onOpen, onOpenStep, onEdit, onLive, onFio }: {
  nodes: TramaNode[];
  onPatch: (patch: Record<string, unknown>) => void;
  onDuplicate: () => void; onDelete: () => void; onOpen: () => void; onOpenStep: () => void; onEdit: () => void; onLive: () => void; /** Só quando o elemento tem alguma ligação. */ onFio?: () => void;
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
      {one && type === 'jornada' && !(one.data as { locked?: boolean }).locked && <BarraJornada id={one.id} />}
      {type === 'step' && (
        <Tip label="Abrir o workspace da etapa">
          <button className="btn g" onClick={onOpenStep}><Icon name="open" />Abrir</button>
        </Tip>
      )}
      {one && type === 'web' && <Tip label="Abrir o sistema ao vivo"><button className="btn g" onClick={onOpen}><Icon name="monitor" />Abrir ao vivo</button></Tip>}
      {one && canGoLive(one) && <Tip label="Transformar o print no sistema real, com explicações"><button className="btn g" onClick={onLive}><Icon name="monitor" />Tela ao vivo</button></Tip>}
      {one && ['doc', 'image', 'media'].includes(type!) && <Tip label="Abrir conteúdo"><button className="btn g" onClick={onOpen}><Icon name="open" />Abrir</button></Tip>}
      {nodes.some((n) => n.type === 'room' || n.type === 'opening' || n.type === 'pin') && <Tip label="Ver a planta em 3D (girar, paredes, cores e dispositivos)"><button className="btn g" onClick={() => window.dispatchEvent(new CustomEvent('trama:view3d'))}><Icon name="frame" />Vista 3D</button></Tip>}
      {onFio && <Tip label="Ver de onde vem e aonde leva (⇧ F)"><button className="btn g" onClick={onFio}><Icon name="laser" />Puxar o fio</button></Tip>}
      {btn(nodes.length > 1 ? `Duplicar ${nodes.length} itens (${atalho('D')})` : `Duplicar (${atalho('D')})`, 'copy', onDuplicate)}
      {btn(nodes.length > 1 ? `Excluir ${nodes.length} itens` : 'Excluir (Delete)', 'trash', onDelete, false, true)}
      {one && <Editado ed={(one.data as { ed?: { por: string; em: number } }).ed} />}
    </motion.div>
  );
}

/** Miniaturas dos formatos, traços e pontas (desenhadas aqui para ficarem iguais ao canvas). */
const G = ({ children }: { children: React.ReactNode }) => <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const SHAPE_G: Record<EdgeShape, [string, React.ReactNode]> = {
  smooth: ['Suave (cantos arredondados)', <G><path d="M2 4h6a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3h2" /></G>],
  elbow: ['Cotovelo (cantos retos)', <G><path d="M2 4h8v10h6" /></G>],
  curve: ['Curva', <G><path d="M2 4c8 0 6 10 14 10" /></G>],
  straight: ['Reta', <G><path d="M2 15 16 3" /></G>],
};
const HEAD_G: Record<EdgeHead, [string, React.ReactNode]> = {
  arrow: ['Seta aberta', <G><path d="M2 9h13M10 4l5 5-5 5" /></G>],
  triangle: ['Triângulo', <G><path d="M2 9h9" /><path d="M10 4.5 16 9l-6 4.5z" fill="currentColor" /></G>],
  dot: ['Ponto', <G><path d="M2 9h10" /><circle cx="13.5" cy="9" r="2.5" fill="currentColor" /></G>],
  diamond: ['Losango', <G><path d="M2 9h6" /><path d="m8 9 4-3 4 3-4 3z" fill="currentColor" /></G>],
  bar: ['Barra', <G><path d="M2 9h13M15 4v10" /></G>],
};
const EDGE_COLORS: (ColorName | 'acento' | undefined)[] = [undefined, 'acento', 'azul', 'verde', 'rosa', 'laranja', 'amarelo', 'roxo', 'cinza'];

/** Barra da ligação selecionada: rótulo, formato, cor, pontas, estilo (espessura, traço, ponta, pontos, fluxo) e excluir. */
export function EdgeBar({ edge, onPatch, onLabel, onDelete }: { edge: TramaEdge; onPatch: (p: Record<string, unknown>) => void; onLabel: () => void; onDelete: () => void }) {
  const d = edge.data ?? {};
  const arrows = d.arrows ?? 'end';
  const [pop, setPop] = useState<'' | 'color' | 'style'>('');
  const b = (label: string, icon: React.ReactNode, fn: () => void, on?: boolean, danger?: boolean) => (
    <Tip label={label}><button className={`btn i ${on ? 'on' : 'g'}`} aria-label={label} aria-pressed={on} onClick={fn} style={danger ? { color: 'var(--crit)' } : undefined}>{icon}</button></Tip>
  );
  const ic = (n: Parameters<typeof Icon>[0]['name']) => <Icon name={n} />;
  const sw = (c: ColorName | 'acento' | undefined) => <span className="edge-sw" style={{ background: edgeColor(c) }} />;
  const line = d.dotted ? 'dotted' : d.dashed ? 'dashed' : 'solid';
  return (
    <motion.div className="float sel-bar edge-bar nodrag nopan" role="toolbar" aria-label="Estilo da ligação"
      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.14 }} onMouseDown={(e) => e.stopPropagation()}>
      <Tip label="Rótulo (duplo clique na linha)"><button className="btn g" onClick={onLabel}><Icon name="type" />{d.label ? 'Rótulo' : 'Rótulo'}</button></Tip>
      <span className="divider-v" />
      {EDGE_SHAPES.map((k) => <span key={k}>{b(SHAPE_G[k][0], SHAPE_G[k][1], () => onPatch({ shape: k, via: k === 'smooth' ? d.via : undefined, pontos: undefined }), (d.shape ?? 'smooth') === k)}</span>)}
      <span className="divider-v" />
      {b('Cor', sw(d.color), () => setPop(pop === 'color' ? '' : 'color'), pop === 'color')}
      {b('Seta no fim', ic('chev-r'), () => onPatch({ arrows: 'end' }), arrows === 'end')}
      {b('Setas nas duas pontas', ic('arrows2'), () => onPatch({ arrows: 'both' }), arrows === 'both')}
      {b('Sem seta', ic('minus'), () => onPatch({ arrows: 'none' }), arrows === 'none')}
      {b('Inverter direção', ic('redo'), () => onPatch({ __flip: true }))}
      {b('Fluxo animado', <G><path d="M2 9h2M7 9h2M12 9h2" /><path d="m14 6 3 3-3 3" /></G>, () => onPatch({ animated: !d.animated }), !!d.animated)}
      <Tip label="Espessura, traço, tipo de ponta e pontos"><button className={`btn ${pop === 'style' ? 'on' : 'g'}`} onClick={() => setPop(pop === 'style' ? '' : 'style')}><Icon name="palette" />Estilo<Icon name="chev-d" /></button></Tip>
      <span className="divider-v" />
      {b('Excluir ligação', ic('trash'), onDelete, false, true)}
      {pop === 'color' && (
        <div className="float edge-pop" role="menu" aria-label="Cor da ligação">
          {EDGE_COLORS.map((c) => <button key={c ?? 'padrao'} className={`edge-swb${d.color === c ? ' on' : ''}`} aria-label={c ? COLOR_NAME[c] : 'Padrão'} title={c ? COLOR_NAME[c] : 'Padrão'} onClick={() => { onPatch({ color: c }); setPop(''); }}>{sw(c)}</button>)}
        </div>
      )}
      {pop === 'style' && (
        <div className="float edge-pop col" role="menu" aria-label="Estilo da ligação">
          <span className="mono t3">ESPESSURA</span>
          <div className="seg">{([1, 2, 3] as const).map((w) => <button key={w} className={(d.width ?? 1) === w || (w === 1 && !d.width) ? 'on' : ''} onClick={() => onPatch({ width: w === 1 ? undefined : w })}><svg width="28" height="10" aria-hidden="true"><line x1="2" y1="5" x2="26" y2="5" stroke="currentColor" strokeWidth={w * 1.5} strokeLinecap="round" /></svg></button>)}</div>
          <span className="mono t3">TRAÇO</span>
          <div className="seg">
            {(['solid', 'dashed', 'dotted'] as const).map((k) => <button key={k} className={line === k ? 'on' : ''} onClick={() => onPatch({ dashed: k === 'dashed', dotted: k === 'dotted' })}>{k === 'solid' ? 'Contínuo' : k === 'dashed' ? 'Tracejado' : 'Pontilhado'}</button>)}
          </div>
          <span className="mono t3">PONTA</span>
          <div className="seg">{EDGE_HEADS.map((k) => <button key={k} className={(d.head ?? 'arrow') === k ? 'on' : ''} aria-label={HEAD_G[k][0]} title={HEAD_G[k][0]} onClick={() => onPatch({ head: k })}>{HEAD_G[k][1]}</button>)}</div>
          <span className="mono t3">RÓTULO</span>
          <div className="seg">{([[undefined, 'Texto'], ['pill', 'Pílula'], ['badge', 'Número']] as const).map(([k, t]) => <button key={t} className={d.tag === k ? 'on' : ''} onClick={() => onPatch({ tag: k })}>{t}</button>)}</div>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={!!d.dots} onChange={(e) => onPatch({ dots: e.target.checked })} />Pontos nas pontas</label>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={!!d.animated} onChange={(e) => onPatch({ animated: e.target.checked })} />Fluxo animado</label>
        </div>
      )}
    </motion.div>
  );
}

export const haQuanto = (em: number, agora = Date.now()) => {
  const s = Math.max(0, Math.round((agora - em) / 1000));
  return s < 60 ? 'agora' : s < 3600 ? `há ${Math.round(s / 60)} min` : s < 86400 ? `há ${Math.round(s / 3600)} h` : s < 86400 * 30 ? `há ${Math.round(s / 86400)} d` : new Date(em).toLocaleDateString('pt-BR');
};
/** Quem editou o elemento por último, e quando. Só aparece depois da primeira edição registrada. */
function Editado({ ed }: { ed?: { por: string; em: number } }) {
  const nome = useTrama((s) => (ed ? s.people[ed.por]?.name : undefined));
  if (!ed || !Number.isFinite(ed.em)) return null;
  return (
    <>
      <span className="divider-v" />
      <span className="sel-ed" title={`Última edição: ${nome ?? 'alguém que saiu da equipe'}, ${new Date(ed.em).toLocaleString('pt-BR')}`}>
        <Avatar id={ed.por} /><span className="mono t3">{haQuanto(ed.em)}</span>
      </span>
    </>
  );
}
