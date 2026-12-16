import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MiniMap, useReactFlow, useViewportStore } from '@xyflow/react';
import { Avatar, HealthTag, Icon, PersonName } from '../../components/ui';
import type { IconName } from '../../components/icons';
import { KIND, STEP_STATUS, type Attachment, type PhaseData, type Space, type StepData, type TramaEdge, type TramaNode } from '../../data/types';

/* ---------- Barra superior (48px) ---------- */
export function TopBar({ space, onRename, people, online }: { space: Space; onRename: (v: string) => void; people: string[]; online: string[] }) {
  const [editing, setEditing] = useState(false);
  return (
    <header className="cv-header">
      <div className="row" style={{ gap: 8, minWidth: 0 }}>
        <Link to="/" className="btn g i" aria-label="Espaços"><Icon name="grid" /></Link>
        <Link to="/" className="t2" style={{ fontSize: 13, textDecoration: 'none' }}>Espaços</Link>
        <span className="t3">/</span>
        {editing ? (
          <input autoFocus defaultValue={space.name} aria-label="Nome do espaço"
            style={{ fontWeight: 600, fontSize: 13, border: 0, outline: 0, background: 'transparent', padding: 0, width: 240 }}
            onBlur={(e) => { onRename(e.currentTarget.value.trim() || space.name); setEditing(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
        ) : (
          <span style={{ fontWeight: 600, fontSize: 13 }} onDoubleClick={() => setEditing(true)}>{space.name}</span>
        )}
        {space.health && (
          <HealthTag health={space.health}> · <span className="mono" style={{ fontSize: 11 }}>{space.pct}%</span></HealthTag>
        )}
      </div>
      <div className="center seg">
        <span className="on"><Icon name="grid" />Mapa</span>
        <button disabled title="Próxima etapa da construção"><Icon name="cal" />Cronograma</button>
        <button disabled title="Próxima etapa da construção"><Icon name="route" />Trilha</button>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <span className="av-stack">
          {people.map((p) => (
            <Avatar key={p} id={p} style={online.includes(p) ? { boxShadow: '0 0 0 2px var(--surface), 0 0 0 3.5px var(--ink)' } : undefined} />
          ))}
        </span>
        <button className="btn g i" aria-label="Buscar ⌘K"><Icon name="search" /></button>
        <button className="btn"><Icon name="play" />Apresentar</button>
        <button className="btn p"><Icon name="share" />Compartilhar</button>
      </div>
    </header>
  );
}

/* ---------- Painel Estrutura / Materiais ---------- */
const MATERIAL_KINDS = new Set(['doc', 'image', 'media', 'link', 'checklist', 'note']);

export function StructurePanel({ nodes, edges, selectedId, onPick, onOpen }: {
  nodes: TramaNode[]; edges: TramaEdge[]; selectedId: string | null; onPick: (id: string) => void; onOpen: (id: string) => void;
}) {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<'e' | 'm'>('e');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const phases = nodes.filter((n) => n.type === 'phase').sort((a, b) => a.position.x - b.position.x);
  const materials = nodes.filter((n) => MATERIAL_KINDS.has(n.type!));
  const linkedIds = new Set<string>();
  edges.forEach((e) => { linkedIds.add(e.source); linkedIds.add(e.target); });
  nodes.forEach((n) => (n.data as Partial<StepData>).attachments?.forEach((a) => a.ref && linkedIds.add(a.ref)));
  const linked = materials.filter((m) => linkedIds.has(m.id));
  const loose = materials.filter((m) => !linkedIds.has(m.id));

  if (!open) {
    return (
      <button className="btn float cv-float" onClick={() => setOpen(true)} style={{ left: 12, top: 60, height: 36, borderRadius: 12 }}>
        <Icon name="panel" />Estrutura
      </button>
    );
  }

  const tabBtn = (k: 'e' | 'm', label: React.ReactNode) => (
    <button onClick={() => setTab(k)} style={{
      height: 36, border: 0, background: 'none', padding: 0, font: '500 13px var(--font)', cursor: 'pointer',
      color: tab === k ? 'var(--text)' : 'var(--text-3)', boxShadow: tab === k ? 'inset 0 -2px 0 var(--accent)' : 'none',
    }}>{label}</button>
  );

  const childrenOf = (pid: string) => nodes.filter((n) => n.parentId === pid && n.type !== 'phase' && !MATERIAL_KINDS.has(n.type!))
    .sort((a, b) => order(a) - order(b));

  return (
    <aside className="float pop cv-float" style={{ left: 12, top: 60, width: 248, height: 480, display: 'flex', flexDirection: 'column' }}>
      <div className="row" style={{ padding: '8px 8px 0 12px', justifyContent: 'space-between', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', gap: 16 }}>
          {tabBtn('e', 'Estrutura')}
          {tabBtn('m', <>Materiais <span className="mono">{materials.length}</span></>)}
        </div>
        <button className="btn g i" aria-label="Recolher painel" onClick={() => setOpen(false)} style={{ marginBottom: 6 }}><Icon name="panel" /></button>
      </div>
      {tab === 'e' ? (
        <div style={{ padding: 6, overflow: 'auto', flex: 1 }}>
          {phases.map((p) => {
            const d = p.data as PhaseData;
            const kids = childrenOf(p.id);
            const isOpen = collapsed[p.id] === undefined ? d.state === 'active' : !collapsed[p.id];
            const icon: IconName = d.state === 'done' ? 'ok' : isOpen ? 'chev-d' : 'chev-r';
            const color = d.state === 'done' ? 'var(--ok)' : d.state === 'active' ? 'var(--warn)' : 'var(--text-3)';
            return (
              <div key={p.id}>
                <button className="trow" style={{ fontWeight: 500 }} onClick={() => setCollapsed((c) => ({ ...c, [p.id]: isOpen }))}>
                  <Icon name={icon} style={{ color }} />
                  <span className="ell">{d.title}</span>
                  <span className="mono t3">{d.state === 'active' ? d.label.match(/\d+%/)?.[0] ?? '' : d.state === 'next' ? d.label : ''}</span>
                </button>
                {isOpen && kids.map((k) => {
                  const kd = k.data as Record<string, unknown>;
                  const kind = KIND[k.type as keyof typeof KIND];
                  const sel = selectedId === k.id;
                  return (
                    <button key={k.id} className="trow" onClick={() => onPick(k.id)}
                      style={{ paddingLeft: 24, background: sel ? 'var(--accent-bg)' : undefined, color: sel ? 'var(--accent)' : undefined }}>
                      <Icon name={kind.icon} style={{ color: kind.color }} />
                      <span className="ell">{String(kd.title ?? kd.text ?? '')}</span>
                      <span className="mono t3">{String(kd.n ?? kd.date ?? '')}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          {phases.length === 0 && <div className="t3" style={{ padding: 8, fontSize: 13 }}>Crie uma fase com F.</div>}
        </div>
      ) : (
        <div style={{ padding: 6, overflow: 'auto', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div className="mono t3" style={{ padding: '8px 8px 4px' }}>LIGADOS AO FLUXO · {linked.length}</div>
          {linked.map((m) => <MaterialRow key={m.id} n={m} onClick={() => onOpen(m.id)} />)}
          <div className="mono t3" style={{ padding: '12px 8px 4px' }}>SOLTOS · {loose.length}</div>
          {loose.map((m) => <MaterialRow key={m.id} n={m} muted onClick={() => onPick(m.id)} />)}
        </div>
      )}
    </aside>
  );
}

function order(n: TramaNode) {
  const d = n.data as Record<string, unknown>;
  if (n.type === 'step') return Number(d.n) || 0;
  if (n.type === 'milestone') return 999;
  return n.position.y / 10 + n.position.x / 1000;
}

function MaterialRow({ n, muted, onClick }: { n: TramaNode; muted?: boolean; onClick: () => void }) {
  const d = n.data as Record<string, unknown>;
  const k = KIND[n.type as keyof typeof KIND];
  const meta = n.type === 'doc' ? `${d.pages} PÁG.` : n.type === 'media' ? `${d.minutes} MIN` : n.type === 'checklist'
    ? `${(d.items as { done: boolean }[]).filter((i) => i.done).length} DE ${(d.items as unknown[]).length}` : '';
  return (
    <button className={`trow ${muted ? 't2' : ''}`} onClick={onClick}>
      <Icon name={k.icon} style={{ color: k.color }} />
      <span className="ell">{String(d.title ?? (d.text ? String(d.text).slice(0, 40) : 'Nota sem título'))}</span>
      {meta && <span className="mono t3">{meta}</span>}
    </button>
  );
}

/* ---------- Inspetor ---------- */
const ATT_ICON: Record<Attachment['kind'], IconName> = { doc: 'doc', image: 'img', media: 'media', note: 'note', checklist: 'check' };
const ATT_COLOR: Record<Attachment['kind'], string> = { doc: 'var(--k-doc)', image: 'var(--k-image)', media: 'var(--k-media)', note: 'var(--k-note)', checklist: 'var(--k-checklist)' };

export function Inspector({ node, phase, space, flowIn, flowOut, onClose, onOpen, onUpdate }: {
  node: TramaNode; phase?: string; space: string; flowIn: string; flowOut: string;
  onClose: () => void; onOpen: (ref: string) => void; onUpdate: (patch: Record<string, unknown>) => void;
}) {
  const d = node.data as StepData;
  const firstOpenable = d.attachments.find((a) => a.ref && a.kind !== 'note' && a.kind !== 'checklist');
  return (
    <aside className="float pop cv-float" style={{ right: 12, top: 60, width: 288, maxHeight: 'calc(100vh - 140px)', overflow: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="tag step mono"><Icon name="step" size={12} />ETAPA {d.n}</span>
        <button className="btn g i" aria-label="Fechar inspetor" onClick={onClose}><Icon name="x" /></button>
      </div>
      <div>
        <input key={node.id + d.title} defaultValue={d.title} aria-label="Título da etapa" className="h3"
          style={{ border: 0, outline: 0, padding: 0, width: '100%', background: 'transparent', fontSize: 16, fontWeight: 600 }}
          onBlur={(e) => e.currentTarget.value.trim() && e.currentTarget.value !== d.title && onUpdate({ title: e.currentTarget.value.trim() })}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }} />
        <div className="t3" style={{ fontSize: 12, lineHeight: '16px' }}>{phase ? `Fase ${phase} · ` : ''}{space}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: '10px 8px', fontSize: 13, lineHeight: '18px', alignItems: 'center' }}>
        <span className="t3">Responsável</span>
        <span className="row" style={{ gap: 6 }}><Avatar id={d.owner} sm /><PersonName id={d.owner} /></span>
        <span className="t3">Duração</span><span className="mono" style={{ fontSize: 12 }}>{d.minutes} MIN</span>
        <span className="t3">Status</span>
        <span className="row" style={{ gap: 6 }}><span className={`status-dot ${d.status}`} />{STEP_STATUS[d.status]}</span>
      </div>
      <div className="divider-h" />
      <div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="mono t3">ANEXOS · {d.attachments.length}</span>
          <button className="btn g" style={{ height: 24, padding: '0 6px', fontSize: 12 }}><Icon name="plus" />Anexar</button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 6 }}>
          {d.attachments.map((a, i) => (
            <button key={i} className="trow" style={{ height: 'auto', minHeight: 32, padding: '6px 8px' }} onClick={() => a.ref && onOpen(a.ref)}>
              <Icon name={ATT_ICON[a.kind]} style={{ color: ATT_COLOR[a.kind] }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="ell" style={{ display: 'block' }}>{a.title}</span>
                <span className="mono t3">{a.meta}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="divider-h" />
      <div style={{ display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: 8, fontSize: 13, lineHeight: '18px' }}>
        <span className="t3">Entra de</span><span>{flowIn}</span>
        <span className="t3">Sai para</span><span>{flowOut}</span>
        <span className="t3">Na trilha</span><span>{d.trail ?? 'Sem verificação'}</span>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn p" style={{ flex: 1 }} disabled={!firstOpenable} onClick={() => firstOpenable?.ref && onOpen(firstOpenable.ref)}>Abrir conteúdo</button>
        <button className="btn i" aria-label="Mais ações"><Icon name="more" /></button>
      </div>
    </aside>
  );
}

/* ---------- Minimapa e zoom ---------- */
export function MapAndZoom({ phases }: { phases: number }) {
  const rf = useReactFlow();
  const zoom = useViewportStore((s) => s.transform[2]);
  return (
    <>
      <MiniMap
        position="bottom-left"
        className="float"
        style={{ width: 176, height: 110, margin: 12, borderRadius: 12, overflow: 'hidden' }}
        bgColor="var(--surface)"
        maskColor="rgba(245,246,248,0.55)"
        maskStrokeColor="var(--accent)"
        maskStrokeWidth={1.5}
        nodeBorderRadius={40}
        nodeColor={(n) => {
          if (n.type !== 'phase') return n.parentId ? 'transparent' : 'rgb(var(--ink-rgb) / .18)';
          const d = n.data as PhaseData;
          return d.state === 'done' ? 'rgba(6,118,71,.35)' : d.state === 'active' ? 'rgba(181,71,8,.5)' : 'rgb(var(--ink-rgb) / .14)';
        }}
        pannable
        zoomable
        ariaLabel="Minimapa"
      />
      <span className="mono t3 cv-float" style={{ left: 22, bottom: 18, pointerEvents: 'none' }}>{phases} {phases === 1 ? 'FASE' : 'FASES'}</span>
      <div className="float row cv-float" style={{ left: 196, bottom: 12, padding: 4, borderRadius: 12, gap: 2 }}>
        <button className="btn g i" aria-label="Diminuir zoom" onClick={() => rf.zoomOut({ duration: 220 })}><Icon name="minus" /></button>
        <button className="mono" onClick={() => rf.zoomTo(1, { duration: 380 })} title="Voltar a 100%"
          style={{ width: 44, textAlign: 'center', border: 0, background: 'none', cursor: 'pointer', padding: 0 }}>{Math.round(zoom * 100)}%</button>
        <button className="btn g i" aria-label="Aumentar zoom" onClick={() => rf.zoomIn({ duration: 220 })}><Icon name="plus" /></button>
        <button className="btn g i" aria-label="Ajustar à tela" onClick={() => rf.fitView({ duration: 380, padding: 0.12 })}><Icon name="fit" /></button>
      </div>
    </>
  );
}

/* ---------- Barra de ferramentas ---------- */
export type Tool = 'v' | 'h' | 'e' | 'd' | 'n' | 't' | 'f' | 'c';
export const TOOLS: [Tool, string, string, IconName][] = [
  ['v', 'Selecionar', 'V', 'cursor'], ['h', 'Mão', 'H', 'hand'], ['e', 'Etapa', 'E', 'step'], ['d', 'Decisão', 'D', 'dec'],
  ['n', 'Nota', 'N', 'note'], ['t', 'Texto', 'T', 'text'], ['f', 'Fase', 'F', 'frame'], ['c', 'Conector', 'C', 'conn'],
];

export function Toolbar({ tool, setTool, onUpload, onClaude }: { tool: Tool; setTool: (t: Tool) => void; onUpload: () => void; onClaude: () => void }) {
  return (
    <div className="float row cv-float" role="toolbar" aria-label="Ferramentas"
      style={{ left: '50%', transform: 'translateX(-50%)', bottom: 16, padding: 4, borderRadius: 12, gap: 2 }}>
      {TOOLS.map(([k, n, key, icon]) => (
        <span className="tt" key={k}>
          <button className={`btn i ${tool === k ? 'on' : 'g'}`} style={{ width: 36, height: 36 }} aria-label={n} aria-pressed={tool === k} onClick={() => setTool(k)}>
            <Icon name={icon} className="lg" />
          </button>
          <span className="tip"><span className="tipb">{n}<span className="kbd">{key}</span></span></span>
        </span>
      ))}
      <span className="divider-v" style={{ margin: '0 4px' }} />
      <span className="tt">
        <button className="btn g i" style={{ width: 36, height: 36 }} aria-label="Enviar arquivo" onClick={onUpload}><Icon name="upload" className="lg" /></button>
        <span className="tip"><span className="tipb">Enviar arquivo<span className="kbd">⌘U</span></span></span>
      </span>
      <span className="divider-v" style={{ margin: '0 4px' }} />
      <button className="btn g" style={{ height: 36 }} onClick={onClaude}>Claude</button>
    </div>
  );
}

/* ---------- Menu rápido ao soltar uma conexão no vazio ---------- */
export function QuickMenu({ x, y, onPick }: { x: number; y: number; onPick: (k: 'step' | 'decision' | 'note') => void }) {
  const item = (k: 'step' | 'decision' | 'note', key: string) => (
    <button className="trow" onClick={() => onPick(k)}>
      <Icon name={KIND[k].icon} style={{ color: KIND[k].color }} />{KIND[k].label}<span className="mono t3" style={{ marginLeft: 'auto' }}>{key}</span>
    </button>
  );
  return (
    <div className="float pop" role="menu" style={{ position: 'absolute', left: x, top: y, zIndex: 20, borderRadius: 12, padding: 4, width: 168 }}>
      <div className="mono t3" style={{ padding: '6px 8px 4px' }}>CRIAR AQUI</div>
      {item('step', 'E')}{item('decision', 'D')}{item('note', 'N')}
    </div>
  );
}
