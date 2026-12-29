import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { RoomFurniture, type RoomUse } from './furnish';
import { Handle, NodeResizer, Position, useNode, useNodes, useReactFlow, useViewportStore, type NodeProps } from '@xyflow/react';
import { Avatar, Icon } from '../../components/ui';
import type {
  ChecklistData, DecisionData, DocData, DrawData, ElStyle, ImageData, Ink, LineData, LinkData, MediaData, MilestoneData, NoteData, PhaseData, ShapeData, StepData, TextData, TramaNode, WebData,
  TableData, TableField, LanesData, RoomData, OpeningData,
} from '../../data/types';
import { ROOM_SCALE } from '../../data/types';
import { techIcon } from '../../data/techIcons';
import { shortUrl, useLiveView } from './web';
import { useFitText } from './fit';
import { altDaLetra } from '../../data/formas';
import { STROKE_PX, Sketch, dashOf, fillVar, hatchVar, headPath, inkVar, linePath, seedOf, shapePath, shapeStyle, textClass, type Part } from './sketch';
import { KIND, STEP_STATUS } from '../../data/types';
import { Markdown } from '../../components/Markdown';
import { useTrama } from '../../data/store';
import { desatualizadas, haQuanto, passou, porPessoa, resumoConf } from '../../data/conferir';
import { stepBoardKey, useCanvasActions, useCanvasUI } from './context';

export type P<D> = NodeProps<TramaNode> & { data: D };

/** Portas nos 4 lados. Todas funcionam como origem e destino (ConnectionMode.Loose). */
export function Ports({ side }: { side?: number }) {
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
export function Resizer({ selected, minWidth = 120, minHeight = 60, keep, onEnd }: { selected?: boolean; minWidth?: number; minHeight?: number; keep?: boolean; onEnd?: (w: number, h: number) => void }) {
  const { checkpoint } = useCanvasActions();
  return (
    <NodeResizer isVisible={!!selected} minWidth={minWidth} minHeight={minHeight} keepAspectRatio={keep}
      handleClassName="rz-h" lineClassName="rz-l" onResizeStart={checkpoint} onResizeEnd={(_, p) => onEnd?.(p.width, p.height)} />
  );
}

export function useBorn(id: string) {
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

/**
 * A visão de longe escreve no tamanho da tela, e não no do quadro. O zoom (--z) fica só nela: na raiz do quadro, ele passa
 * de pai para filho e cada passo do zoom refaz a aparência de todos os elementos (ver tests/zoom-leve-0.43.mjs).
 */
function DeLonge({ children }: { children: ReactNode }) {
  const z = useViewportStore((s) => s.transform[2]);
  return <div className="phase-over" style={{ '--z': z } as CSSProperties}>{children}</div>;
}
function PhaseOverview({ id, title, label, color }: { id: string; title: string; label: string; color: string }) {
  const nodes = useNodes<TramaNode>();
  const kids = nodes.filter((n) => n.parentId === id && ['step', 'decision', 'milestone', 'doc'].includes(n.type!))
    .sort((a, b) => (a.type === 'milestone' ? 1 : 0) - (b.type === 'milestone' ? 1 : 0) || Number((a.data as StepData).n ?? 50) - Number((b.data as StepData).n ?? 50));
  const pills = kids.slice(0, 8);
  return (
    <DeLonge>
      <span className="serif">{title}</span>
      <span className="mono" style={{ color }}>{label}</span>
      {pills.map((k) => {
        const kind = KIND[k.type as keyof typeof KIND];
        return (
          <span key={k.id} className="pill">
            <Icon name={kind.icon} style={{ color: kind.color }} />
            <span className="ell">{String((k.data as { title?: string }).title ?? (k.data as { titulo?: string }).titulo ?? '')}</span>
          </span>
        );
      })}
    </DeLonge>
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
        <div className="title">{data.title || <span className="t3">Nome da etapa</span>}</div>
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
          <span style={{ fontWeight: 600 }}>{data.title || <span className="t3">Pergunta da decisão</span>}</span>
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
const NOTE_PX: Record<string, number> = { s: 13, m: 17, l: 23, xl: 32 };
export const NoteNode = memo(function NoteNode({ id, data, selected, width, height }: P<NoteData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const body = useRef<HTMLDivElement>(null);
  // Sem tamanho escolhido (P/M/G/GG), o texto se ajusta à nota: cresce quando ela cresce.
  const auto = !data.size || data.size === 'auto';
  useFitText(body, auto && !editing, [data.text, data.font, width, height]);
  const fixed = !auto ? { ['--fit' as string]: `${NOTE_PX[data.size as string] ?? 13}px` } : undefined;
  // 0.21: texto que não cabe nem na fonte mínima faz a nota crescer (até 640 px). Passou disso, aparece "ver mais".
  const rf = useReactFlow();
  const [mais, setMais] = useState(false);
  const sobra = () => { const el = body.current, c = el?.firstElementChild as HTMLElement | null; return el && c ? c.scrollHeight - el.clientHeight : 0; };
  const crescer = (teto: number) => {
    const el = body.current, card = el?.parentElement;
    const falta = sobra();
    if (!el || !card || falta <= 2) return;
    const atual = card.offsetHeight;
    const novo = Math.min(teto, atual + falta + 10);
    if (novo > atual + 2) rf.updateNode(id, { height: novo, width: card.offsetWidth });
  };
  useEffect(() => {
    if (editing || data.locked) return;
    const t = window.setTimeout(() => { crescer(640); window.setTimeout(() => setMais(sobra() > 6), 60); }, 30);
    return () => window.clearTimeout(t);
  }, [data.text, editing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = window.setTimeout(() => setMais(sobra() > 6), 80); return () => window.clearTimeout(t); }, [width, height]);
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={120} minHeight={72} />
      <div className={`el note fit c-${data.color ?? 'amarelo'}${data.accent && data.accent !== 'lado' ? ` acc-${data.accent}` : ''} sel-able${born}${width != null ? ' sized' : ''}${textClass({ ...data, align: data.align ?? 'center' })}`} style={styleOf(data, fixed)} onDoubleClick={() => !data.locked && setEditing(id)}>
        <Ports />
        {data.label && (
          <div className="row note-hd">
            <Icon name="note" /><span className="mono">{data.label}</span>{data.locked && <Icon name="lock" className="lock-ic" />}
          </div>
        )}
        <div ref={body} className={`note-body nowheel${data.text ? '' : ' empty'}`}>
          {editing ? (
            <EditArea value={data.text} placeholder="Escreva a nota" onDone={(v) => { update(id, { text: v }); setEditing(null); }} />
          ) : data.text ? <Markdown text={data.text} /> : <p className="note-ph">Duplo clique para escrever</p>}
        </div>
        {mais && !editing && <button className="note-mais nodrag" onClick={(e) => { e.stopPropagation(); crescer(4000); window.setTimeout(() => setMais(sobra() > 6), 80); }} title="Mostrar a nota inteira">… ver mais</button>}
      </div>
    </>
  );
});

/** Opacidade e espelhamento comuns aos elementos de desenho. */
export function styleOf(d: ElStyle, extra?: CSSProperties): CSSProperties | undefined {
  const o = d.opacity != null && d.opacity < 100 ? { opacity: Math.max(0.05, d.opacity / 100) } : undefined;
  return o || extra ? { ...o, ...extra } : undefined;
}
const flipOf = (d: ElStyle): CSSProperties | undefined => (d.flipX || d.flipY ? { transform: `scale(${d.flipX ? -1 : 1}, ${d.flipY ? -1 : 1})` } : undefined);

/* ---------- Texto livre ---------- */
export const TextNode = memo(function TextNode({ id, data, selected, width }: P<TextData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const ink = data.ink ?? (data.color as Ink | undefined);
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={80} minHeight={24} />
      <div className={`el text-el ts-${data.size ?? 'm'}${born}${width != null ? ' sized' : ''}${textClass(data)}`} style={styleOf(data, ink ? { color: inkVar(ink) } : undefined)} onDoubleClick={() => !data.locked && setEditing(id)}>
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

/* ---------- Forma (fluxograma), com estilo de rascunho opcional ---------- */
export const ShapeNode = memo(function ShapeNode({ id, data, selected, width, height }: P<ShapeData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const w = width ?? 160, h = height ?? (data.shape === 'diamond' ? 120 : 88);
  const st = shapeStyle(data);
  const color = data.color ?? 'branco';
  const { d, extra } = shapePath(data.shape, w, h, data.edges);
  const forte = st.fill === 'forte', stroke = data.ink ? inkVar(data.ink) : forte ? fillVar(color, 'forte') : st.fill === 'none' && !data.color ? 'var(--text)' : `var(--c-${color}-bd)`;
  const parts = useMemo<Part[]>(() => [
    { d, stroke: selected ? 'var(--accent)' : stroke, fill: st.fill, fillColor: fillVar(color, st.fill), hatchColor: hatchVar(color) },
    ...(extra ? [{ d: extra, stroke: selected ? 'var(--accent)' : stroke }] : []),
  ], [d, extra, stroke, st.fill, color, selected]);
  const textColor = forte ? '#fff' : data.ink ? inkVar(data.ink) : `var(--c-${color}-fg)`;
  const L = data.letra, sub = L ? L * 0.846 : 0, linha = data.cabeca && !data.negrito ? data.text.indexOf('\n') : -1;
  const ti = techIcon(data.icon);
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={40} minHeight={28} />
      <div className={`el shape-el s-${data.shape}${born}`} style={styleOf(data, width == null ? { width: w, height: h } : undefined)} onDoubleClick={() => !data.locked && setEditing(id)}>
        <Ports />
        <Sketch className="shape-svg" parts={parts} w={w} h={h} seed={seedOf(id)} rough={st.rough} strokeWidth={STROKE_PX[st.strokeWidth]} strokeStyle={st.strokeStyle} style={flipOf(data)} />
        <div className={`shape-text ts-${data.size ?? 's'}${textClass(data)}${ti ? ' has-ic' : ''}${L ? ' exata' : ''}`} style={{ color: textColor, ...(L ? { fontSize: L, lineHeight: `${altDaLetra(L)}px`, fontWeight: data.negrito ? 700 : 400 } : {}), ...(data.shape === 'cylinder' ? { paddingTop: h * 0.18 } : {}) }}>
          {ti && <svg className="shape-ic" viewBox="0 0 24 24" aria-hidden="true" style={!data.text && !data.sub ? { width: Math.max(14, Math.min(w, h) * 0.66), height: Math.max(14, Math.min(w, h) * 0.66) } : undefined} dangerouslySetInnerHTML={{ __html: ti.svg }} />}
          {editing ? (
            <EditArea center value={data.text} placeholder="Texto" onDone={(v) => { update(id, { text: v }); setEditing(null); }} />
          ) : (
            data.text ? <span>{linha > 0 ? <><b>{data.text.slice(0, linha)}</b>{data.text.slice(linha)}</> : data.text}</span> : selected && !ti ? <span><span className="t3">Duplo clique para escrever</span></span> : null
          )}
          {data.sub && !editing && <small className="shape-sub" style={L ? { fontSize: sub, lineHeight: `${altDaLetra(sub)}px` } : undefined}>{data.sub}</small>}
        </div>
        {data.locked && selected && <Icon name="lock" className="lock-ic abs" />}
      </div>
    </>
  );
});

/* ---------- Tabela / entidade (banco de dados, classes, cadastros) ---------- */
const parseFields = (txt: string): TableField[] => txt.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
  const k = /\b(pk|fk|uk)\b/i.exec(l)?.[1]?.toLowerCase() as TableField['k'] | undefined;
  const clean = l.replace(/\b(pk|fk|uk)\b/ig, '').trim();
  const [n, ...rest] = clean.split(/[:\s]+/);
  return { n, ...(rest.join(' ').trim() ? { t: rest.join(' ').trim() } : {}), ...(k ? { k } : {}) };
});
const fieldsText = (f: TableField[]) => f.map((x) => `${x.n}${x.t ? `: ${x.t}` : ''}${x.k ? ` ${x.k}` : ''}`).join('\n');
export const TableNode = memo(function TableNode({ id, data, selected, width }: P<TableData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const color = data.color ?? 'azul';
  const [title, setTitle] = useState(data.title);
  const [txt, setTxt] = useState(fieldsText(data.fields ?? []));
  useEffect(() => { if (editing) { setTitle(data.title); setTxt(fieldsText(data.fields ?? [])); } }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = () => { update(id, { title: title.trim() || 'Tabela', fields: parseFields(txt) }); setEditing(null); };
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={160} minHeight={60} />
      <div className={`el card tbl-el sel-able c-${color}${born}`} style={styleOf(data, width == null ? { width: 230 } : { width: '100%', height: '100%' })} onDoubleClick={() => !data.locked && setEditing(id)}>
        <Ports />
        <div className="tbl-hd">
          {editing ? <input className="nodrag" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); }} /> : <span className="ell">{data.title || <span className="t3">Nome da tabela</span>}</span>}
        </div>
        {editing ? (
          <div className="tbl-edit nodrag">
            <textarea value={txt} rows={Math.max(4, txt.split('\n').length + 1)} onChange={(e) => setTxt(e.target.value)} placeholder={'id: uuid pk\nnome: texto\ncliente_id: uuid fk'} onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) done(); }} />
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="t3" style={{ fontSize: 11 }}>Uma linha por campo · pk, fk, uk</span><button className="btn sm" onClick={done}>Pronto</button></div>
          </div>
        ) : (
          <div className="tbl-rows">
            {(data.fields ?? []).map((f, i) => (
              <div key={i} className="tbl-row">
                <span className={`tbl-k${f.k ? ` k-${f.k}` : ''}`}>{f.k ? f.k.toUpperCase() : ''}</span>
                <span className="ell tbl-n">{f.n}</span>
                <span className="ell tbl-t">{f.t ?? ''}</span>
              </div>
            ))}
            {!(data.fields ?? []).length && <div className="tbl-row t3">Duplo clique para adicionar campos</div>}
          </div>
        )}
        {data.note && <div className="tbl-note">{data.note}</div>}
      </div>
    </>
  );
});

/* ---------- Raias (processos com áreas responsáveis) ---------- */
export const LanesNode = memo(function LanesNode({ id, data, selected }: P<LanesData>) {
  const { update } = useCanvasActions();
  const [edit, setEdit] = useState(false);
  const lanes = data.lanes?.length ? data.lanes : ['Área'];
  const color = data.color ?? 'cinza';
  const vert = !!data.vertical;
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={240} minHeight={120} />
      <div className={`lanes-el c-${color}${vert ? ' vert' : ''}${selected ? ' on' : ''}`} style={styleOf(data)}>
        <div className="lanes-title lanes-hd" onDoubleClick={() => setEdit(true)} title="Arraste por aqui · duplo clique para editar">
          {edit ? (
            <div className="lanes-edit nodrag" onMouseDown={(e) => e.stopPropagation()}>
              <input autoFocus defaultValue={data.title} id={`lt-${id}`} placeholder="Nome do processo" />
              <textarea defaultValue={lanes.join('\n')} id={`ll-${id}`} rows={Math.max(3, lanes.length + 1)} placeholder="Uma raia por linha" />
              <button className="btn sm" onClick={() => {
                const t = (document.getElementById(`lt-${id}`) as HTMLInputElement).value;
                const l = (document.getElementById(`ll-${id}`) as HTMLTextAreaElement).value.split('\n').map((x) => x.trim()).filter(Boolean);
                update(id, { title: t, lanes: l.length ? l : ['Área'] }); setEdit(false);
              }}>Pronto</button>
            </div>
          ) : <span>{data.title || <span className="t3">Nome do processo</span>}</span>}
        </div>
        <div className="lanes-body">
          {lanes.map((l, i) => (
            <div key={i} className="lane">
              <div className="lane-lb lanes-hd" onDoubleClick={() => setEdit(true)}><span>{l || <span className="t3">Raia {i + 1}</span>}</span></div>
              <div className="lane-area" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
});

/* ---------- Planta baixa: cômodo com medidas e área ---------- */
const m2 = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const roomArea = (w: number, h: number, scale = ROOM_SCALE) => (w / scale) * (h / scale);
export const RoomNode = memo(function RoomNode({ id, data, selected, width, height }: P<RoomData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const sc = data.scale || ROOM_SCALE;
  const w = width ?? 200, h = height ?? 150;
  const mw = w / sc, mh = h / sc;
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={sc * 0.8} minHeight={sc * 0.8} />
      <div className={`el room-el floor-${data.floor ?? 'nenhum'} wall-${data.wall ?? 'solida'}${data.color ? ` c-${data.color}` : ''}${data.furnish ? ' furn' : ''}${born}`}
        style={styleOf(data, { ...(width == null ? { width: w, height: h } : {}), ['--wall-w' as string]: `${Math.max(2, Math.min(30, (sc * (data.wallCm ?? 15)) / 100))}px`, ['--wall-c' as string]: data.wallColor && data.wallColor !== 'tinta' ? `var(--c-${data.wallColor}-ln)` : 'var(--text)' })}
        onDoubleClick={() => !data.locked && setEditing(id)}>
        <Ports />
        {data.furnish && <RoomFurniture name={data.name} w={mw} h={mh} use={data.use as RoomUse | undefined} />}
        <div className="room-in">
          {editing ? (
            <EditLine className="nodrag" style={{ width: '80%', textAlign: 'center', fontWeight: 600 }} value={data.name} onDone={(v) => { update(id, { name: v || data.name }); setEditing(null); }} />
          ) : <b>{data.name || <span className="t3">Nome do cômodo</span>}</b>}
          {data.furnish ? <span>{mw.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} × {mh.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m</span> : data.showArea !== false && <span>{m2(mw * mh)} m²</span>}
        </div>
        <span className="room-dim top">{m2(mw)} m</span>
        <span className="room-dim left">{m2(mh)} m</span>
      </div>
    </>
  );
});

/* ---------- Porta, porta dupla, porta de correr e janela ---------- */
export const OpeningNode = memo(function OpeningNode({ data, selected, width, height }: P<OpeningData>) {
  const w = width ?? 40, h = height ?? 40;
  const rot = data.rot ?? 0;
  const k = data.kind ?? 'porta';
  // Desenha num quadro "deitado" (largura = vão) e gira; para 90/270 troca largura e altura.
  const side = rot === 90 || rot === 270;
  const W = side ? h : w, H = side ? w : h;
  let body: ReactNode;
  if (k === 'janela') {
    const y = H / 2;
    body = (<><rect x={0} y={y - 5} width={W} height={10} className="op-wall" /><path d={`M0 ${y - 5}H${W}M0 ${y}H${W}M0 ${y + 5}H${W}`} /></>);
  } else if (k === 'correr') {
    body = (<><rect x={0} y={H - 8} width={W} height={8} className="op-wall" /><path d={`M0 ${H - 10}H${W * 0.6}M${W * 0.4} ${H - 3}H${W}`} strokeWidth={3} /></>);
  } else if (k === 'porta-dupla') {
    const r = W / 2;
    body = (<><rect x={0} y={H - 6} width={W} height={6} className="op-wall" /><path d={`M0 ${H}V${H - r}M${W} ${H}V${H - r}`} strokeWidth={2.5} /><path d={`M0 ${H - r}A${r} ${r} 0 0 1 ${r} ${H}M${W} ${H - r}A${r} ${r} 0 0 0 ${r} ${H}`} strokeDasharray="3 3" /></>);
  } else {
    const r = Math.min(W, H);
    body = (<><rect x={0} y={H - 6} width={W} height={6} className="op-wall" /><path d={`M0 ${H}V${H - r}`} strokeWidth={2.5} /><path d={`M0 ${H - r}A${r} ${r} 0 0 1 ${W} ${H}`} strokeDasharray="3 3" /></>);
  }
  const tf = `translate(${w / 2} ${h / 2}) rotate(${rot}) ${data.flip ? 'scale(-1 1)' : ''} translate(${-W / 2} ${-H / 2})`;
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={10} minHeight={10} />
      <div className="el op-el" style={styleOf(data, width == null ? { width: w, height: h } : undefined)}>
        <svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} overflow="visible" aria-hidden="true"><g transform={tf}>{body}</g></svg>
      </div>
    </>
  );
});

/* ---------- Rascunho (traço à mão livre) ---------- */
export const DrawNode = memo(function DrawNode({ data, selected }: P<DrawData>) {
  const color = inkVar(data.ink ?? data.color);
  const sw = data.strokeWidth ? STROKE_PX[data.strokeWidth] : data.stroke ?? 2.5;
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={16} minHeight={16} />
      <div className="el draw-el" style={styleOf(data)}>
        <svg viewBox={`0 0 ${data.vw} ${data.vh}`} preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible', ...flipOf(data) }}>
          <path d={data.d} fill="none" stroke={color} strokeWidth={sw} strokeDasharray={dashOf(data.strokeStyle, sw)?.join(' ')} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </>
  );
});

/* ---------- Seta / linha livre ---------- */
export const LINE_PAD = 18;
type Pt = [number, number];
export const LineNode = memo(function LineNode({ id, data, selected, width, height, positionAbsoluteX, positionAbsoluteY }: P<LineData>) {
  const { update, reshape } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const rf = useReactFlow();
  const [drag, setDrag] = useState<Pt[] | null>(null);
  const pts = drag ?? data.points;
  const w = width ?? 200, h = height ?? 60;
  const sw = STROKE_PX[data.strokeWidth ?? 2];
  const ink = inkVar(data.ink);
  const stroke = selected && !drag ? 'var(--accent)' : ink;
  const geo = linePath(pts, data.shape);
  const heads = [
    data.start ? headPath(data.start, pts[0], geo.start, sw) : null,
    headPath(data.end ?? 'arrow', pts[pts.length - 1], geo.end, sw),
  ].filter(Boolean) as { d: string; filled: boolean }[];
  const parts = useMemo<Part[]>(() => [
    { d: geo.d, stroke },
    ...heads.map((x) => ({ d: x.d, stroke, ...(x.filled ? { fill: 'solid' as const, fillColor: stroke } : {}) })),
  ], [geo.d, stroke, heads.map((x) => x.d).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const mid = pts.length % 2 ? pts[(pts.length - 1) / 2] : ([(pts[pts.length / 2 - 1][0] + pts[pts.length / 2][0]) / 2, (pts[pts.length / 2 - 1][1] + pts[pts.length / 2][1]) / 2] as Pt);

  // Arrastar uma ponta, um ponto do meio ou criar um ponto novo no meio de um trecho.
  const startDrag = (e: React.PointerEvent, index: number, insert: boolean) => {
    if (data.locked) return;
    e.stopPropagation();
    e.preventDefault();
    const base: Pt[] = insert ? [...data.points.slice(0, index), data.points[index - 1], ...data.points.slice(index)] : [...data.points];
    const el = e.currentTarget as Element;
    el.setPointerCapture(e.pointerId);
    let cur = base;
    const move = (ev: PointerEvent) => {
      const f = rf.screenToFlowPosition({ x: ev.clientX, y: ev.clientY });
      let q: Pt = [f.x - positionAbsoluteX, f.y - positionAbsoluteY];
      const ref = cur[index === 0 ? 1 : index - 1];
      if (ev.shiftKey && ref) {
        // Shift: trava o ângulo de 15 em 15 graus.
        const a = Math.round(Math.atan2(q[1] - ref[1], q[0] - ref[0]) / (Math.PI / 12)) * (Math.PI / 12);
        const len = Math.hypot(q[0] - ref[0], q[1] - ref[1]);
        q = [ref[0] + Math.cos(a) * len, ref[1] + Math.sin(a) * len];
      }
      cur = cur.map((p, i) => (i === index ? q : p));
      setDrag(cur);
    };
    const up = () => {
      el.removeEventListener('pointermove', move as EventListener);
      el.removeEventListener('pointerup', up);
      setDrag(null);
      reshape(id, cur.map(([x, y]) => [x + positionAbsoluteX, y + positionAbsoluteY]));
    };
    el.addEventListener('pointermove', move as EventListener);
    el.addEventListener('pointerup', up);
  };
  const removePoint = (i: number) => {
    if (i === 0 || i === data.points.length - 1) return;
    reshape(id, data.points.filter((_, k) => k !== i).map(([x, y]) => [x + positionAbsoluteX, y + positionAbsoluteY]));
  };

  return (
    <div className="line-el" style={styleOf(data, { width: w, height: h })} onDoubleClick={() => !data.locked && setEditing(id)}>
      <Sketch parts={parts} w={w} h={h} seed={seedOf(id)} rough={data.rough ?? 0} strokeWidth={sw} strokeStyle={data.strokeStyle} />
      <svg className="line-hit-svg" width={w} height={h} aria-hidden="true">
        <path className="line-hit" d={geo.d} />
      </svg>
      {(data.label || editing) && (
        <div className={`line-label nodrag ts-${data.size ?? 's'}${textClass(data)}`} style={{ left: mid[0], top: mid[1], color: ink }}>
          {editing ? <EditArea center value={data.label ?? ''} placeholder="Rótulo" onDone={(v) => { update(id, { label: v.trim() }); setEditing(null); }} /> : data.label}
        </div>
      )}
      {selected && !data.locked && (
        <>
          {data.shape !== 'elbow' && pts.slice(1).map((p, i) => (
            <span key={`m${i}`} className="line-pt mid nodrag nopan" title="Arraste para dobrar" style={{ left: (pts[i][0] + p[0]) / 2, top: (pts[i][1] + p[1]) / 2 }} onPointerDown={(e) => startDrag(e, i + 1, true)} />
          ))}
          {pts.map((p, i) => (data.shape === 'elbow' && i > 0 && i < pts.length - 1 ? null : (
            <span key={i} className={`line-pt nodrag nopan${i === 0 || i === pts.length - 1 ? ' end' : ''}`} title={i === 0 || i === pts.length - 1 ? 'Arraste a ponta (Shift trava o ângulo)' : 'Arraste; duplo clique remove'}
              style={{ left: p[0], top: p[1] }} onPointerDown={(e) => startDrag(e, i, false)} onDoubleClick={(e) => { e.stopPropagation(); removePoint(i); }} />
          )))}
        </>
      )}
      {data.locked && selected && <Icon name="lock" className="lock-ic abs" />}
    </div>
  );
});

/* ---------- Tela ao vivo: mini navegador com abas; duplo clique abre o sistema real embutido ---------- */
export const WebNode = memo(function WebNode({ id, data, selected, width, height }: P<WebData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const tabs = data.tabs ?? [];
  const active = Math.min(Math.max(0, data.active ?? 0), Math.max(0, tabs.length - 1));
  const tab = tabs[active];
  const open = () => useLiveView.getState().show(id, active);
  const notes = tab?.notes ?? [];
  const conf = resumoConf(tabs);
  const treinados = porPessoa(data.treinos ?? []).filter(passou);
  const nomes = [...new Set(treinados.map((t) => t.quem))];
  return (
    <>
      <Resizer selected={selected} minWidth={260} minHeight={180} />
      <div className={`el card web-el sel-able${born}${width != null ? ' sized' : ''}`} style={width == null ? { width: 440 } : height == null ? { width: '100%' } : undefined} onDoubleClick={open}>
        <Ports />
        <div className="web-top">
          <span className="web-dots"><i /><i /><i /></span>
          <div className="web-tabs nodrag">
            {tabs.map((t, i) => (
              <button key={t.id} className={`web-tab${i === active ? ' on' : ''}`} title={t.title}
                onClick={(e) => { e.stopPropagation(); if (i !== active) update(id, { active: i }); }}
                onDoubleClick={(e) => { e.stopPropagation(); useLiveView.getState().show(id, i); }}>
                <Icon name="globe" /><span className="ell">{t.title || 'Nova aba'}</span>
                {t.notes.length > 0 && <span className="web-count">{t.notes.length}</span>}
                {desatualizadas(t) > 0 && <span className="web-warn" title="Explicações desatualizadas">!{desatualizadas(t)}</span>}
              </button>
            ))}
          </div>
        </div>
        <div className="web-url"><Icon name="lock" /><span className="ell">{tab?.url ? shortUrl(tab.url) : 'Sem endereço'}</span></div>
        <div className="web-shot">
          {tab?.thumb ? <img src={tab.thumb} alt="" draggable={false} /> : (
            <div className="web-empty"><Icon name="monitor" className="lg" /><span>{tab?.url ? 'Duplo clique para abrir ao vivo' : 'Duplo clique e digite o endereço do sistema'}</span></div>
          )}
          {tab?.thumb && notes.map((n, i) => (n.x != null && n.y != null ? (
            <span key={n.id} className="web-pin" style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%` }} title={n.title}>{i + 1}</span>
          ) : null))}
        </div>
        <div className="web-foot">
          <span className="live-dot" />AO VIVO
          <span className="t3">· {notes.length ? `${notes.length} ${notes.length === 1 ? 'explicação' : 'explicações'}` : 'sem explicações'}{tabs.length > 1 ? ` · ${tabs.length} abas` : ''}</span>
          <button className="btn g sm nodrag" style={{ marginLeft: 'auto' }} onClick={(e) => { e.stopPropagation(); open(); }}><Icon name="open" />Abrir</button>
        </div>
        {(conf.ruins > 0 || conf.em > 0 || nomes.length > 0) && (
          <div className="web-saude">
            {conf.ruins > 0 ? <span className="warn"><Icon name="alert" />{conf.ruins} {conf.ruins === 1 ? 'explicação desatualizada' : 'explicações desatualizadas'}</span>
              : conf.em > 0 ? <span className="ok"><Icon name="check" />Manual em dia · {haQuanto(conf.em, Date.now())}</span> : null}
            {nomes.length > 0 && <span className="t3 ell" title={nomes.join(', ')}><Icon name="users" />{nomes.length === 1 ? `${nomes[0]} treinou` : `${nomes.length} pessoas treinaram`}</span>}
          </div>
        )}
      </div>
    </>
  );
});

/* ---------- Materiais: clicar abre o conteúdo ---------- */
function Material({ id, className, children, width = 280 }: { id: string; className: string; children: ReactNode; /** null: enche a moldura que a pessoa esticou */ width?: number | null }) {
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
  // O quadro entrega em `width` a largura medida, mesmo sem nenhuma gravada. Só a gravada enche a moldura: sem ela, a imagem tem a largura de sempre, e não a do arquivo.
  const n = useNode(id), gravada = (n?.width ?? n?.style?.width) != null;
  return (
    <>
    <Resizer selected={selected} minWidth={140} minHeight={100} />
    <Material id={id} className={`image${width != null ? ' sized' : ''}`} width={gravada ? null : undefined}>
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
  const [novo, setNovo] = useState('');
  const [titulo, setTitulo] = useState<string | null>(null);
  const items = data.items ?? [];
  const done = items.filter((i) => i.done).length;
  // Resumido (modelos antigos): os 2 últimos concluídos e os 2 primeiros pendentes. Completo: todos, com campo para adicionar.
  const doneIdx = items.map((it, i) => (it.done ? i : -1)).filter((i) => i >= 0).slice(data.full ? 0 : -2);
  const openIdx = items.map((it, i) => (!it.done ? i : -1)).filter((i) => i >= 0).slice(0, data.full ? undefined : 2);
  const shown = data.full ? items.map((_, i) => i) : [...doneIdx, ...openIdx];
  const rest = items.length - shown.length;
  const toggle = (i: number) => update(id, { items: items.map((it, j) => (j === i ? { ...it, done: !it.done } : it)) });
  const tirar = (i: number) => update(id, { items: items.filter((_, j) => j !== i) });
  const somar = () => { const t = novo.trim(); if (!t) return; update(id, { items: [...items, { t, done: false }], full: true }); setNovo(''); };
  const fechaTitulo = () => { if (titulo != null) { update(id, { title: titulo.trim() || data.title }); setTitulo(null); } };
  return (
    <div className={`card el pad12 chkl${born}`} style={{ width: 280, padding: 12 }}>
      <Corners />
      <Ports />
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <span className="row" style={{ gap: 6, flexWrap: 'nowrap', minWidth: 0, flex: 1 }}>
          <Icon name="check" style={{ color: 'var(--k-checklist)' }} />
          {titulo != null
            ? <input className="chkl-in nodrag" autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} onBlur={fechaTitulo}
                onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') fechaTitulo(); if (e.key === 'Escape') setTitulo(null); }} style={{ fontWeight: 600 }} aria-label="Título do checklist" />
            : <span className="ell" style={{ fontWeight: 600 }} title="Clique duplo para renomear" onDoubleClick={(e) => { e.stopPropagation(); setTitulo(data.title); }}>{data.title}</span>}
        </span>
        <span className="mono t2" style={{ flex: 'none' }}>{done} DE {items.length}</span>
      </div>
      <div style={{ height: 4, borderRadius: 999, background: 'var(--surface-2)', marginTop: 10, overflow: 'hidden' }}>
        <div style={{ width: `${items.length ? (done / items.length) * 100 : 0}%`, height: '100%', background: 'var(--k-checklist)', transition: 'width 220ms var(--ease)' }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 10, fontSize: 13, lineHeight: '18px' }}>
        {shown.map((i) => (
          <div key={i} className="row chkl-it" style={{ gap: 4, flexWrap: 'nowrap' }}>
            <button className={`row nodrag ${items[i].done ? 't2' : ''}`} onClick={() => toggle(i)} aria-pressed={items[i].done}
              style={{ gap: 8, flexWrap: 'nowrap', border: 0, background: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', flex: 1, minWidth: 0, color: 'inherit', font: 'inherit' }}>
              <span className={`chk ${items[i].done ? 'on' : ''}`}>{items[i].done && <Icon name="ok" size={10} style={{ strokeWidth: 3 }} />}</span>
              <span style={{ textDecoration: items[i].done ? 'line-through' : undefined }}>{items[i].t}</span>
            </button>
            {data.full && <button className="chkl-x nodrag" onClick={() => tirar(i)} aria-label={`Remover ${items[i].t}`} title="Remover item">×</button>}
          </div>
        ))}
        {rest > 0 && <button className="mono t3 nodrag" style={{ border: 0, background: 'none', padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => update(id, { full: true })} title="Mostrar todos">+{rest} {rest === 1 ? 'ITEM' : 'ITENS'}</button>}
        {data.full && (
          <input className="chkl-in nodrag" value={novo} placeholder="Adicionar item e Enter" aria-label="Adicionar item"
            onChange={(e) => setNovo(e.target.value)} onBlur={somar}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); somar(); } if (e.key === 'Escape') { setNovo(''); (e.target as HTMLInputElement).blur(); } }} />
        )}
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
export function EditLine({ value, onDone, className, style }: { value: string; onDone: (v: string) => void; className?: string; style?: CSSProperties }) {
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
export function EditArea({ value, onDone, placeholder, center }: { value: string; onDone: (v: string) => void; placeholder: string; center?: boolean }) {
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
  doc: DocNode, image: ImageNode, media: MediaNode, link: LinkNode, checklist: ChecklistNode, shape: ShapeNode, draw: DrawNode, line: LineNode, web: WebNode, table: TableNode, lanes: LanesNode, room: RoomNode, opening: OpeningNode,
};
