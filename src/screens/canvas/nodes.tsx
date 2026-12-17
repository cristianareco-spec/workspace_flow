import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Handle, NodeResizer, Position, useNodes, useViewportStore, type NodeProps } from '@xyflow/react';
import { Avatar, Icon } from '../../components/ui';
import type {
  ChecklistData, DecisionData, DocData, DrawData, ImageData, LinkData, MediaData, MilestoneData, NoteData, PhaseData, ShapeData, StepData, TextData, TramaNode,
} from '../../data/types';
import { KIND, STEP_STATUS } from '../../data/types';
import { Markdown } from '../../components/Markdown';
import { useTrama } from '../../data/store';
import { stepBoardKey, useCanvasActions, useCanvasUI } from './context';

type P<D> = NodeProps<TramaNode> & { data: D };

/** Portas nos 4 lados. Todas funcionam como origem e destino (ConnectionMode.Loose). */
function Ports({ side }: { side?: number }) {
  const s: CSSProperties | undefined = side != null ? { top: side } : undefined;
  return (
    <>
      <Handle id="t" type="source" position={Position.Top} />
      <Handle id="r" type="source" position={Position.Right} style={s} />
      <Handle id="b" type="source" position={Position.Bottom} />
      <Handle id="l" type="source" position={Position.Left} style={s} />
    </>
  );
}
const Corners = () => (<><span className="hd tl" /><span className="hd tr" /><span className="hd bl" /><span className="hd br" /></>);

/** Alças de redimensionar no design do app; guardam um ponto de Desfazer ao começar. */
function Resizer({ selected, minWidth = 120, minHeight = 60, keep, onEnd }: { selected?: boolean; minWidth?: number; minHeight?: number; keep?: boolean; onEnd?: (w: number, h: number) => void }) {
  const { checkpoint } = useCanvasActions();
  return (
    <NodeResizer isVisible={!!selected} minWidth={minWidth} minHeight={minHeight} keepAspectRatio={keep}
      handleClassName="rz-h" lineClassName="rz-l" onResizeStart={checkpoint} onResizeEnd={(_, p) => onEnd?.(p.width, p.height)} />
  );
}

function useBorn(id: string) {
  // Elementos criados agora nascem com escala 0.96→1 e fade de 160ms.
  const [born] = useState(() => id.startsWith('n-'));
  return born ? ' born' : '';
}

/* ---------- Fase ---------- */
export const PhaseNode = memo(function PhaseNode({ id, data }: P<PhaseData>) {
  const far = useViewportStore((s) => s.transform[2] < 0.4);
  const { update, phaseAction, resized, checkpoint } = useCanvasActions();
  const [renaming, setRenaming] = useState(false);
  const [menu, setMenu] = useState(false);
  const tone = data.state === 'active' ? (data.health === 'Crítico' ? 'crit' : data.health === 'Atenção' ? 'warn' : 'ok') : '';
  const labelColor = data.state === 'done' ? 'var(--ok)' : data.state === 'active' ? `var(--${tone === 'warn' ? 'warn' : tone === 'crit' ? 'crit' : 'ok'})` : 'var(--text-3)';
  return (
    <div className={`phase-frame ${data.state} ${tone}`}>
      <NodeResizer isVisible minWidth={360} minHeight={260} handleClassName="rz-h phase-rz" lineClassName="rz-l phase-rz"
        onResizeStart={checkpoint} onResizeEnd={(_, p) => resized(id, p.width, p.height)} />
      <div className="phase-hd" onDoubleClick={() => setRenaming(true)}>
        {renaming ? (
          <EditLine className="name nodrag" style={{ width: 260, fontSize: 16 }} value={data.title} onDone={(v) => { if (v && v !== data.title) update(id, { title: v }); setRenaming(false); }} />
        ) : <span className="name">{data.title}</span>}
        <span className="mono" style={{ color: labelColor }}>{data.label}</span>
        <span className="phase-more nodrag">
          <button className="btn g i" style={{ width: 24, height: 24 }} aria-label={`Ações da fase ${data.title}`} onClick={(e) => { e.stopPropagation(); setMenu((m) => !m); }}><Icon name="more" size={14} /></button>
          {menu && (
            <span className="float pop menu" role="menu" style={{ left: 0, top: 28, zIndex: 5 }} onMouseLeave={() => setMenu(false)}>
              <button className="trow" onClick={() => { setMenu(false); setRenaming(true); }}><Icon name="type" />Renomear fase</button>
              <button className="trow" onClick={() => { setMenu(false); phaseAction(id, 'delete-frame'); }}><Icon name="frame" />Excluir só a moldura</button>
              <button className="trow" style={{ color: 'var(--crit)' }} onClick={() => { setMenu(false); phaseAction(id, 'delete-all'); }}><Icon name="trash" />Excluir fase e itens</button>
            </span>
          )}
        </span>
      </div>
      {far && <PhaseOverview id={id} title={String(data.title)} label={data.state === 'active' && data.health ? data.health.toUpperCase() : data.label} color={labelColor} />}
    </div>
  );
});

function PhaseOverview({ id, title, label, color }: { id: string; title: string; label: string; color: string }) {
  const nodes = useNodes<TramaNode>();
  const kids = nodes.filter((n) => n.parentId === id && ['step', 'decision', 'milestone', 'doc'].includes(n.type!))
    .sort((a, b) => (a.type === 'milestone' ? 1 : 0) - (b.type === 'milestone' ? 1 : 0) || Number((a.data as StepData).n ?? 50) - Number((b.data as StepData).n ?? 50));
  const pills = kids.slice(0, 8);
  return (
    <div className="phase-over">
      <span className="serif">{title}</span>
      <span className="mono" style={{ color }}>{label}</span>
      {pills.map((k) => {
        const kind = KIND[k.type as keyof typeof KIND];
        return (
          <span key={k.id} className="pill">
            <Icon name={kind.icon} style={{ color: kind.color }} />
            <span className="ell">{String((k.data as { title?: string }).title ?? '')}</span>
          </span>
        );
      })}
    </div>
  );
}

/* ---------- Etapa ---------- */
export const StepNode = memo(function StepNode({ id, data }: P<StepData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const nax = data.attachments?.length ?? 0;
  const { spaceId, boardKey, openStep } = useCanvasActions();
  const inner = useTrama((s) => s.boards[stepBoardKey(spaceId, id)]?.nodes.length ?? 0);
  const nested = boardKey !== spaceId;
  return (
    <div className={`card el el-step pad12${born}${data.draft ? ' draft' : ''}`} style={{ padding: 12 }} onDoubleClick={(e) => { if ((e.target as HTMLElement).closest('.title')) setEditing(id); else if (!nested) openStep(id); }}>
      <Corners />
      <Ports side={51} />
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="tag step mono"><Icon name="step" size={12} />ETAPA {data.n}</span>
        <span className={`status-dot ${data.status}`} title={STEP_STATUS[data.status]} />
      </div>
      {editing ? (
        <EditLine className="title nodrag" value={data.title} onDone={(v) => { update(id, { title: v || data.title }); setEditing(null); }} />
      ) : (
        <div className="title">{data.title}</div>
      )}
      <div className="row meta">
        <Avatar id={data.owner} sm />
        <span className="mono">{data.minutes} MIN</span>
        <span className="mono">{nax} {nax === 1 ? 'ANEXO' : 'ANEXOS'}</span>
        {!nested && (
          <button className="step-open nodrag mono" onClick={(e) => { e.stopPropagation(); openStep(id); }} title={inner > 0 ? `Abrir o workspace da etapa (${inner} itens)` : 'Abrir o workspace da etapa (duplo clique no card)'} aria-label="Abrir o workspace da etapa">
            {inner > 0 && inner}<Icon name="open" size={12} />
          </button>
        )}
      </div>
    </div>
  );
});

/* ---------- Decisão ---------- */
export const DecisionNode = memo(function DecisionNode({ id, data }: P<DecisionData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  return (
    <div className={`card el el-decision pad12${born}${data.draft ? ' draft' : ''}`} style={{ padding: 12 }} onDoubleClick={() => setEditing(id)}>
      <Corners />
      <Ports />
      <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
        <Icon name="dec" style={{ color: 'var(--k-decision)' }} />
        {editing ? (
          <EditLine className="nodrag" style={{ fontWeight: 600 }} value={data.title} onDone={(v) => { update(id, { title: v || data.title }); setEditing(null); }} />
        ) : (
          <span style={{ fontWeight: 600 }}>{data.title}</span>
        )}
      </div>
      <div className="opts"><span className="mono">SIM</span><span className="mono">NÃO</span></div>
    </div>
  );
});

/* ---------- Marco ---------- */
export const MilestoneNode = memo(function MilestoneNode({ id, data }: P<MilestoneData>) {
  const born = useBorn(id);
  return (
    <div className={`el milestone sel-able${born}`}>
      <Ports />
      <Icon name="flag" style={{ color: 'var(--k-milestone)' }} />
      <span style={{ fontWeight: 500, fontSize: 13 }}>{data.title}</span>
      <span className="mono t3">{data.date}</span>
    </div>
  );
});

/* ---------- Nota ---------- */
export const NoteNode = memo(function NoteNode({ id, data, selected, width }: P<NoteData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  return (
    <>
      <Resizer selected={selected} minWidth={160} minHeight={72} />
      <div className={`el note c-${data.color ?? 'amarelo'} sel-able${born}${width != null ? ' sized' : ''}`} onDoubleClick={() => setEditing(id)}>
        <Ports />
        <div className="row note-hd">
          <Icon name="note" /><span className="mono">{data.label || 'NOTA'}</span>
        </div>
        {editing ? (
          <EditArea value={data.text} placeholder="Escreva a nota (aceita listas, **negrito** e # títulos)" onDone={(v) => { update(id, { text: v }); setEditing(null); }} />
        ) : data.text ? (
          <div className="note-body nowheel"><Markdown text={data.text} /></div>
        ) : (
          <p className="note-ph">Duplo clique para escrever</p>
        )}
      </div>
    </>
  );
});

/* ---------- Texto livre ---------- */
export const TextNode = memo(function TextNode({ id, data, selected, width }: P<TextData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  return (
    <>
      <Resizer selected={selected} minWidth={80} minHeight={24} />
      <div className={`el text-el ts-${data.size ?? 'm'}${data.color ? ` c-${data.color} colored` : ''}${born}${width != null ? ' sized' : ''}`} onDoubleClick={() => setEditing(id)}>
        <Ports />
        {editing ? (
          <EditArea value={data.text} placeholder="Digite o texto" onDone={(v) => { update(id, { text: v }); setEditing(null); }} />
        ) : (
          <span style={{ whiteSpace: 'pre-wrap' }}>{data.text || <span className="t3">Duplo clique para escrever</span>}</span>
        )}
      </div>
    </>
  );
});

/* ---------- Forma (fluxograma) ---------- */
const SHAPE_PATH: Partial<Record<ShapeData['shape'], string>> = {
  diamond: 'M50 1 L99 50 L50 99 L1 50 Z',
  hexagon: 'M17 1 H83 L99 50 L83 99 H17 L1 50 Z',
  parallelogram: 'M20 1 H99 L80 99 H1 Z',
  cylinder: 'M1 12 C1 -3 99 -3 99 12 V88 C99 103 1 103 1 88 Z',
  document: 'M1 1 H99 V84 C76 72 58 101 32 93 C17 89 9 87 1 91 Z',
};
export const ShapeNode = memo(function ShapeNode({ id, data, selected, width, height }: P<ShapeData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const path = SHAPE_PATH[data.shape];
  const style: CSSProperties = width == null ? { width: 160, height: data.shape === 'diamond' ? 120 : 88 } : {};
  return (
    <>
      <Resizer selected={selected} minWidth={48} minHeight={32} />
      <div className={`el shape-el s-${data.shape} c-${data.color ?? 'branco'}${data.outline ? ' outline' : ''}${born}`} style={style} onDoubleClick={() => setEditing(id)}>
        <Ports />
        {path ? (
          <svg className="shape-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style={data.sketch ? { filter: 'url(#trama-sketch)' } : undefined}>
            <path d={path} vectorEffect="non-scaling-stroke" />
            {data.shape === 'cylinder' && <path d="M1 12 C1 27 99 27 99 12" fill="none" vectorEffect="non-scaling-stroke" />}
          </svg>
        ) : (
          <div className="shape-bg" style={data.sketch ? { filter: 'url(#trama-sketch)' } : undefined} />
        )}
        <div className={`shape-text ts-${data.size ?? 's'}`} style={data.shape === 'cylinder' ? { paddingTop: (height ?? 88) * 0.18 } : undefined}>
          {editing ? (
            <EditArea center value={data.text} placeholder="Texto" onDone={(v) => { update(id, { text: v }); setEditing(null); }} />
          ) : (
            <span>{data.text || (selected ? <span className="t3">Duplo clique para escrever</span> : null)}</span>
          )}
        </div>
      </div>
    </>
  );
});

/* ---------- Rascunho (traço à mão livre) ---------- */
export const DrawNode = memo(function DrawNode({ data, selected }: P<DrawData>) {
  const color = data.color === 'tinta' || !data.color ? 'var(--text)' : data.color === 'acento' ? 'var(--accent)' : `var(--c-${data.color}-fg)`;
  return (
    <>
      <Resizer selected={selected} minWidth={16} minHeight={16} />
      <div className="el draw-el">
        <svg viewBox={`0 0 ${data.vw} ${data.vh}`} preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible' }}>
          <path d={data.d} fill="none" stroke={color} strokeWidth={data.stroke ?? 2.5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </>
  );
});

/* ---------- Materiais: clicar abre o conteúdo ---------- */
function Material({ id, className, children, width = 280 }: { id: string; className: string; children: ReactNode; width?: number | undefined }) {
  const born = useBorn(id);
  const { open } = useCanvasActions();
  return (
    <div className={`card el clickable ${className}${born}`} style={width != null ? { width } : { width: '100%', height: '100%' }} onDoubleClick={() => open(id)} title="Duplo clique para abrir">
      <Corners />
      <Ports />
      {children}
    </div>
  );
}

export function PdfThumb({ scale = 1 }: { scale?: number }) {
  return (
    <div style={{ width: 76 * scale, height: 98 * scale, background: '#fff', border: '1px solid rgb(var(--ink-rgb) / .12)', padding: 7 * scale, display: 'flex', flexDirection: 'column', gap: 4 * scale }}>
      <div style={{ height: 5 * scale, width: '60%', background: 'var(--ink)', opacity: 0.7 }} />
      <div style={{ height: 3 * scale, background: '#DDE1EA' }} />
      <div style={{ height: 3 * scale, background: '#DDE1EA' }} />
      <div style={{ height: 3 * scale, width: '80%', background: '#DDE1EA' }} />
      <div style={{ height: 26 * scale, background: '#ECEEF3', marginTop: 3 * scale }} />
      <div style={{ height: 3 * scale, background: '#DDE1EA' }} />
    </div>
  );
}

export const DocNode = memo(function DocNode({ id, data }: P<DocData>) {
  return (
    <Material id={id} className="doc">
      <div className="thumb"><PdfThumb /></div>
      <div className="foot">
        <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
          <Icon name="doc" style={{ color: 'var(--k-doc)' }} />
          <span className="ell" style={{ fontWeight: 500, fontSize: 13 }}>{data.title}</span>
        </div>
        <div className="row t3" style={{ gap: 8, marginTop: 6 }}>
          <span className="mono">{data.pages} PÁG.</span>
          {data.linked && <span className="mono">PÁG. {data.linked} VINCULADAS</span>}
        </div>
      </div>
    </Material>
  );
});

function PhoneSketch() {
  const line = (on: boolean | 'o') => (
    <div className="row" style={{ gap: 3, flexWrap: 'nowrap' }}>
      <span style={{ width: 5, height: 5, borderRadius: 1, ...(on === 'o' ? { border: '1px solid #56627E' } : { background: '#3E4784' }) }} />
      <span style={{ flex: 1, height: 2, background: '#DDE1EA' }} />
    </div>
  );
  return (
    <div style={{ width: 52, height: 84, borderRadius: 7, background: '#fff', border: '1px solid rgb(var(--ink-rgb) / .12)', padding: 5, display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ height: 3, background: 'var(--ink)', opacity: 0.6, width: '70%' }} />
      {line(true)}{line(true)}{line('o')}
    </div>
  );
}

export const ImageNode = memo(function ImageNode({ id, data, selected, width }: P<ImageData>) {
  return (
    <>
    <Resizer selected={selected} minWidth={140} minHeight={100} />
    <Material id={id} className={`image${width != null ? ' sized' : ''}`} width={width != null ? undefined : 220}>
      <div style={{ padding: 6 }}>
        <div className="thumb">{data.url ? <img src={data.url} alt="" draggable={false} /> : <PhoneSketch />}</div>
        <div className="row" style={{ gap: 6, padding: '8px 4px 2px', flexWrap: 'nowrap' }}>
          <Icon name="img" style={{ color: 'var(--k-image)' }} />
          <span className="ell" style={{ fontSize: 13 }}>{data.title}</span>
        </div>
      </div>
    </Material>
    </>
  );
});

export const MediaNode = memo(function MediaNode({ id, data }: P<MediaData>) {
  return (
    <Material id={id} className="media">
      <div className="thumb">
        {data.url && <video src={data.url} muted preload="metadata" />}
        <span className="play"><Icon name="play" /></span>
        <span className="mono dur">{data.seconds != null ? `${String(Math.floor(data.seconds / 60)).padStart(2, '0')}:${String(Math.round(data.seconds % 60)).padStart(2, '0')}` : `${String(data.minutes).padStart(2, '0')}:00`}</span>
        <div className="bar"><div style={{ position: 'absolute', left: '24%', width: '35%', height: 3, background: '#fff' }} /></div>
      </div>
      <div className="foot">
        <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
          <Icon name="media" style={{ color: 'var(--k-media)' }} />
          <span className="ell" style={{ fontWeight: 500, fontSize: 13 }}>{data.title}</span>
        </div>
        <div className="row t3" style={{ gap: 8, marginTop: 6 }}>
          <span className="mono">{data.minutes} MIN</span>
          {data.clip && <span className="mono">TRECHO {data.clip}</span>}
        </div>
      </div>
    </Material>
  );
});

export const LinkNode = memo(function LinkNode({ id, data }: P<LinkData>) {
  const born = useBorn(id);
  let host = data.url;
  try { host = new URL(data.url).host.replace(/^www\./, ''); } catch { /* texto livre */ }
  return (
    <div className={`card el pad12${born}`} style={{ width: 260, padding: 12 }}>
      <Corners />
      <Ports />
      <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
        <Icon name="link" style={{ color: 'var(--k-link)' }} />
        <a className="ell nodrag" href={data.url} target="_blank" rel="noreferrer" style={{ fontWeight: 500, fontSize: 13, color: 'inherit', textDecoration: 'none' }}>{data.title}</a>
      </div>
      <div className="mono t3 ell" style={{ marginTop: 6 }}>{host}</div>
    </div>
  );
});

export const ChecklistNode = memo(function ChecklistNode({ id, data }: P<ChecklistData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const done = data.items.filter((i) => i.done).length;
  // O card mostra os 2 últimos concluídos e os 2 primeiros pendentes, como no design.
  const doneIdx = data.items.map((it, i) => (it.done ? i : -1)).filter((i) => i >= 0).slice(-2);
  const openIdx = data.items.map((it, i) => (!it.done ? i : -1)).filter((i) => i >= 0).slice(0, 2);
  const shown = [...doneIdx, ...openIdx];
  const rest = data.items.length - shown.length;
  const toggle = (i: number) => update(id, { items: data.items.map((it, j) => (j === i ? { ...it, done: !it.done } : it)) });
  return (
    <div className={`card el pad12${born}`} style={{ width: 280, padding: 12 }}>
      <Corners />
      <Ports />
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
          <Icon name="check" style={{ color: 'var(--k-checklist)' }} />
          <span style={{ fontWeight: 600 }}>{data.title}</span>
        </span>
        <span className="mono t2">{done} DE {data.items.length}</span>
      </div>
      <div style={{ height: 4, borderRadius: 999, background: 'var(--surface-2)', marginTop: 10, overflow: 'hidden' }}>
        <div style={{ width: `${(done / data.items.length) * 100}%`, height: '100%', background: 'var(--k-checklist)', transition: 'width 220ms var(--ease)' }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 10, fontSize: 13, lineHeight: '18px' }}>
        {shown.map((i) => (
          <button key={i} className={`row nodrag ${data.items[i].done ? 't2' : ''}`} onClick={() => toggle(i)}
            style={{ gap: 8, flexWrap: 'nowrap', border: 0, background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}>
            <span className={`chk ${data.items[i].done ? 'on' : ''}`}>{data.items[i].done && <Icon name="ok" size={10} style={{ strokeWidth: 3 }} />}</span>
            {data.items[i].t}
          </button>
        ))}
        {rest > 0 && <div className="mono t3">+{rest} {rest === 1 ? 'ITEM' : 'ITENS'}</div>}
      </div>
    </div>
  );
});

/* ---------- Edição inline ---------- */
function focusSoon(ref: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>, select: boolean) {
  let tries = 0, raf = 0;
  const tick = () => {
    const el = ref.current;
    if (el && document.activeElement !== el) {
      el.focus({ preventScroll: true });
      if (select) el.select(); else el.setSelectionRange(el.value.length, el.value.length);
    }
    if (++tries < 8 && (!el || document.activeElement !== el)) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
function EditLine({ value, onDone, className, style }: { value: string; onDone: (v: string) => void; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLInputElement>(null);
  // O React Flow mantém o nó invisível até medi-lo; tenta focar nos quadros seguintes.
  useEffect(() => focusSoon(ref, true), []);
  return (
    <input ref={ref} defaultValue={value} className={className} aria-label="Título"
      style={{ border: 0, outline: 0, padding: 0, background: 'transparent', width: '100%', font: 'inherit', fontWeight: 600, ...style }}
      onBlur={(e) => onDone(e.currentTarget.value.trim())}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
  );
}
function EditArea({ value, onDone, placeholder, center }: { value: string; onDone: (v: string) => void; placeholder: string; center?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.style.height = ref.current.scrollHeight + 'px';
    return focusSoon(ref, false);
  }, []);
  return (
    <textarea ref={ref} className="nodrag nowheel" style={center ? { textAlign: 'center' } : undefined} defaultValue={value} placeholder={placeholder} aria-label={placeholder}
      onInput={(e) => { e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = e.currentTarget.scrollHeight + 'px'; }}
      onBlur={(e) => onDone(e.currentTarget.value)}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) e.currentTarget.blur(); }} />
  );
}

export const nodeTypes = {
  phase: PhaseNode, step: StepNode, decision: DecisionNode, milestone: MilestoneNode, note: NoteNode, text: TextNode,
  doc: DocNode, image: ImageNode, media: MediaNode, link: LinkNode, checklist: ChecklistNode, shape: ShapeNode, draw: DrawNode,
};
