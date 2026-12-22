import { FundoBotao, useCoresDoEspaco } from '../../components/Fundo';
import { useConversas } from '../../components/Conversas';
import { atalho } from '../../data/atalho';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { MiniMap, useReactFlow, useViewportStore } from '@xyflow/react';
import { stepByKey } from '../../data/n8n';
import { SeloPlano } from '../../components/plano/Bloqueio';
import type { Recurso } from '../../data/planos';
import { N8nGlyph } from './AutomacaoCard';
import { Avatar, HealthTag, Icon } from '../../components/ui';
import { Markdown } from '../../components/Markdown';
import { useTrama } from '../../data/store';
import type { IconName } from '../../components/icons';
import { KIND, SHAPES, SHAPE_LABEL, STEP_STATUS, type ShapeKind, type Attachment, type PhaseData, type Space, type StepData, type TramaEdge, type TramaNode } from '../../data/types';
import { Select } from '../../components/Select';
import { SpaceTabs } from '../../components/SpaceTabs';
import { abrirJanela } from './PipeJanela';
import { BotaoComentarios } from '../../components/agentes/PainelComentarios';
import { BotaoNotificacoes } from '../../components/agentes/CentralNotificacoes';

/* ---------- Barra superior (48px) ---------- */
export type View = 'mapa' | 'cronograma' | 'trilha' | 'rede';

export function TopBar({ space, step, onRename, people, online, view, setView, onSearch, onPresent, onShare }: {
  space: Space; step?: { title: string; n: string; onBack: () => void }; onRename: (v: string) => void; people: string[]; online: string[];
  view: View; setView: (v: View) => void; onSearch: () => void; onPresent: () => void; onShare: () => void;
}) {
  useCoresDoEspaco(space.id);
  const [editing, setEditing] = useState(false);
  return (
    <header className="cv-header">
      <div className="row" style={{ gap: 8, minWidth: 0 }}>
        {step ? (
          <button className="btn" onClick={step.onBack} title="Voltar ao mapa (Esc)"><Icon name="back" />Mapa</button>
        ) : (
          <>
            <Link to="/" className="btn g i" aria-label="Espaços" title="Todos os espaços"><Icon name="grid" /></Link>
            {!editing && <SpaceTabs onRename={() => setEditing(true)} />}
          </>
        )}
        {step ? (
          <>
            <button className="t2" onClick={step.onBack} style={{ fontSize: 13, border: 0, background: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-2)' }}>{space.name}</button>
            <span className="t3">/</span>
            <span className="tag step mono"><Icon name="step" size={12} />ETAPA {step.n}</span>
            <span style={{ fontWeight: 600, fontSize: 13 }} className="ell">{step.title}</span>
          </>
        ) : editing ? (
          <input autoFocus className="sp-rename" defaultValue={space.name} aria-label="Nome do espaço"
            style={{ fontWeight: 600, fontSize: 13, border: 0, outline: 0, background: 'transparent', padding: 0, width: 240 }}
            onBlur={(e) => { onRename(e.currentTarget.value.trim() || space.name); setEditing(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
        ) : null}
        {space.health && !step && (
          <HealthTag health={space.health}> · <span className="mono" style={{ fontSize: 11 }}>{space.pct}%</span></HealthTag>
        )}
      </div>
      {step ? null : <div className="center seg">
        <button className={view === 'mapa' ? 'on' : ''} title="Mapa" aria-label="Mapa" onClick={() => setView('mapa')}><Icon name="grid" />Mapa</button>
        <button className={view === 'cronograma' ? 'on' : ''} title="Cronograma" aria-label="Cronograma" onClick={() => setView('cronograma')}><Icon name="cal" />Cronograma</button>
        <button className={view === 'trilha' ? 'on' : ''} title="Trilha" aria-label="Trilha" onClick={() => setView('trilha')}><Icon name="route" />Trilha</button>
        <button className={view === 'rede' ? 'on' : ''} title="Rede" aria-label="Rede" onClick={() => setView('rede')}><Icon name="share" />Rede</button>
      </div>}
      <div className="row" style={{ gap: 8 }}>
        <span className="av-stack">
          {people.map((p) => (
            <Avatar key={p} id={p} style={online.includes(p) ? { boxShadow: '0 0 0 2px var(--surface), 0 0 0 3.5px var(--text)' } : undefined} />
          ))}
        </span>
        <button className="btn g i" aria-label={`Buscar ${atalho('K')}`} title={`Buscar (${atalho('K')})`} onClick={onSearch}><Icon name="search" /></button>
        <BotaoNotificacoes />
        <BotaoComentarios espaco={space.id} />
        <FundoBotao spaceId={space.id} />
        <button className="btn" onClick={onPresent}><Icon name="play" />Apresentar</button>
        <button className="btn p" onClick={onShare}><Icon name="share" />Compartilhar</button>
      </div>
    </header>
  );
}

/* ---------- Painel Estrutura / Materiais ---------- */
const MATERIAL_KINDS = new Set(['doc', 'image', 'media', 'link', 'checklist', 'note']);

export function StructurePanel({ nodes, edges, selectedId, onPick, onOpen }: {
  nodes: TramaNode[]; edges: TramaEdge[]; selectedId: string | null; onPick: (id: string) => void; onOpen: (id: string) => void;
}) {
  const [open, setOpen] = useState(() => window.innerWidth >= 1600); // 0.40.1 (QA): em tela menor cobria a primeira fase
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
      <button className="btn float cv-float struct-btn" onClick={() => setOpen(true)} style={{ left: 12, top: 60, height: 36, borderRadius: 12 }}>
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
    <aside className="float pop cv-float structure-panel" style={{ left: 12, top: 60, width: 248, height: 480, display: 'flex', flexDirection: 'column' }}>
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
                      <span className="ell">{String(kd.title ?? kd.text ?? kd.name ?? kd.label ?? '')}</span>
                      <span className="mono t3">{String(kd.n ?? kd.date ?? '')}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          {(() => {
            // 0.21: o que está fora de fases também aparece na Estrutura.
            const soltos = nodes.filter((n) => !n.parentId && n.type !== 'phase' && KIND[n.type as keyof typeof KIND] && !MATERIAL_KINDS.has(n.type!) && !n.hidden).sort((a, b) => order(a) - order(b));
            if (!soltos.length) return phases.length === 0 ? <div className="t3" style={{ padding: 8, fontSize: 13, lineHeight: '19px' }}>Nada no quadro ainda. Crie uma etapa com <b>E</b>. Uma fase (<b>F</b>) é a caixa que agrupa etapas.</div> : null;
            return (
              <div>
                {phases.length > 0 && <div className="qmenu-h">Fora de fases</div>}
                {soltos.slice(0, 80).map((k) => {
                  const kd = k.data as Record<string, unknown>;
                  const kind = KIND[k.type as keyof typeof KIND];
                  const sel = selectedId === k.id;
                  // fase do pipe: o nome da fase (e do pipe), não o tipo do elemento
                  const nome = (k.type === 'pipe' && kd.fase ? `${kd.fase}${kd.pipe ? ` · ${kd.pipe}` : ''}` : String(kd.title ?? kd.text ?? kd.name ?? kd.label ?? '').trim()) || kind.label;
                  return (
                    <button key={k.id} className="trow" onClick={() => onPick(k.id)} title={nome}
                      style={{ background: sel ? 'var(--accent-bg)' : undefined, color: sel ? 'var(--accent)' : undefined }}>
                      <Icon name={kind.icon} style={{ color: kind.color }} />
                      <span className="ell">{nome}</span>
                      <span className="mono t3">{String(kd.n ?? kd.date ?? '')}</span>
                    </button>
                  );
                })}
                {phases.length === 0 && <div className="t3" style={{ padding: '8px 8px 4px', fontSize: 12 }}>Dica: uma fase (<b>F</b>) agrupa etapas.</div>}
              </div>
            );
          })()}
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

export function Inspector({ node, phase, space, flowIn, flowOut, materials, onClose, onOpen, onOpenBody, onUpdate, onAttach, onUpload, onAction }: {
  node: TramaNode; phase?: string; space: string; flowIn: string; flowOut: string; materials: TramaNode[];
  onClose: () => void; onOpen: (ref: string) => void; onOpenBody: () => void; onUpdate: (patch: Record<string, unknown>) => void;
  onAttach: (ref: string) => void; onUpload: () => void; onAction: (a: 'duplicate' | 'delete' | 'trail') => void;
}) {
  const d = node.data as StepData;
  const people = useTrama((s) => s.people);
  const [menu, setMenu] = useState<'attach' | 'more' | null>(null);
  const firstOpenable = d.attachments.find((a) => a.ref && a.kind !== 'note' && a.kind !== 'checklist');
  const attached = new Set(d.attachments.map((a) => a.ref));
  const free = materials.filter((m) => !attached.has(m.id));
  return (
    <aside className="float pop cv-float cv-inspetor" style={{ right: 12, top: 60, width: 288, maxHeight: 'calc(100vh - 140px)', overflow: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="tag step mono"><Icon name="step" size={12} />ETAPA {d.n}</span>
        <button className="btn g i" aria-label="Fechar inspetor" onClick={onClose}><Icon name="x" /></button>
      </div>
      <div>
        <input key={node.id + d.title} defaultValue={d.title} aria-label="Título da etapa" className="h3"
          style={{ border: 0, outline: 0, padding: 0, width: '100%', background: 'transparent', fontSize: 16, fontWeight: 600, color: 'var(--text)' }}
          onBlur={(e) => e.currentTarget.value.trim() && e.currentTarget.value !== d.title && onUpdate({ title: e.currentTarget.value.trim() })}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }} />
        <div className="t3" style={{ fontSize: 12, lineHeight: '16px' }}>{phase ? `Fase ${phase} · ` : ''}{space}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: '8px 8px', fontSize: 13, lineHeight: '18px', alignItems: 'center' }}>
        <span className="t3">Responsável</span>
        <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><Avatar id={d.owner} sm />
          <Select className="insp-sel" value={d.owner} label="Responsável" onChange={(v) => onUpdate({ owner: v })} style={{ flex: 1 }}
            options={[...(!people[d.owner] ? [{ value: d.owner, label: d.owner }] : []), ...Object.entries(people).map(([id, p]) => ({ value: id, label: p.name, icon: <Avatar id={id} sm /> }))]} />
        </span>
        <span className="t3">Duração</span>
        <span className="row" style={{ gap: 4 }}>
          <input key={node.id + d.minutes} className="insp-sel mono" type="number" min={1} defaultValue={d.minutes} aria-label="Duração em minutos" style={{ width: 56 }}
            onBlur={(e) => Number(e.currentTarget.value) > 0 && Number(e.currentTarget.value) !== d.minutes && onUpdate({ minutes: Number(e.currentTarget.value) })}
            onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }} />
          <span className="mono t3">MIN</span>
        </span>
        <span className="t3">Status</span>
        <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><span className={`status-dot ${d.status}`} />
          <Select className="insp-sel" value={d.status} label="Status" onChange={(v) => onUpdate({ status: v })} style={{ flex: 1 }}
            options={(Object.keys(STEP_STATUS) as (keyof typeof STEP_STATUS)[]).map((k) => ({ value: k, label: STEP_STATUS[k], icon: <span className={`status-dot ${k}`} /> }))} />
        </span>
      </div>
      <div className="divider-h" />
      <div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="mono t3">CONTEÚDO</span>
          <button className="btn g" style={{ height: 24, padding: '0 6px', fontSize: 12 }} onClick={onOpenBody}>{d.body ? 'Abrir' : 'Escrever'}</button>
        </div>
        {d.body ? <div className="content-box" style={{ marginTop: 6 }}><Markdown text={d.body.slice(0, 600)} /></div>
          : <div className="t3" style={{ fontSize: 12, marginTop: 4 }}>Sem conteúdo escrito.</div>}
      </div>
      <div className="divider-h" />
      <div style={{ position: 'relative' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="mono t3">ANEXOS · {d.attachments.length}</span>
          <button className="btn g" style={{ height: 24, padding: '0 6px', fontSize: 12 }} onClick={() => setMenu(menu === 'attach' ? null : 'attach')} aria-expanded={menu === 'attach'}><Icon name="plus" />Anexar</button>
        </div>
        {menu === 'attach' && (
          <div className="float pop menu" style={{ right: 0, top: 28 }} role="menu">
            <button className="trow" onClick={() => { setMenu(null); onUpload(); }}><Icon name="upload" />Enviar arquivo…</button>
            <div className="lbl mono t3">MATERIAIS DO ESPAÇO</div>
            {free.length === 0 && <div className="t3" style={{ padding: '4px 8px 8px', fontSize: 12 }}>Nenhum outro material.</div>}
            {free.map((m) => {
              const k = KIND[m.type as keyof typeof KIND];
              const md = m.data as Record<string, unknown>;
              return <button key={m.id} className="trow" onClick={() => { setMenu(null); onAttach(m.id); }}><Icon name={k.icon} style={{ color: k.color }} /><span className="ell">{String(md.title ?? md.text ?? k.label)}</span></button>;
            })}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 6 }}>
          {d.attachments.map((a, i) => (
            <div key={i} className="row" style={{ gap: 0, flexWrap: 'nowrap' }}>
              <button className="trow" style={{ height: 'auto', minHeight: 32, padding: '6px 8px', flex: 1 }} onClick={() => a.ref && onOpen(a.ref)}>
                <Icon name={ATT_ICON[a.kind]} style={{ color: ATT_COLOR[a.kind] }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="ell" style={{ display: 'block' }}>{a.title}</span>
                  <span className="mono t3">{a.meta}</span>
                </span>
              </button>
              <button className="btn g i" style={{ width: 24, height: 24 }} aria-label={`Desanexar ${a.title}`} title="Desanexar" onClick={() => onUpdate({ attachments: d.attachments.filter((_, j) => j !== i) })}><Icon name="x" size={12} /></button>
            </div>
          ))}
        </div>
      </div>
      <div className="divider-h" />
      <div style={{ display: 'grid', gridTemplateColumns: '92px minmax(0,1fr)', gap: 8, fontSize: 13, lineHeight: '18px' }}>
        <span className="t3">Entra de</span><span>{flowIn}</span>
        <span className="t3">Sai para</span><span>{flowOut}</span>
        <span className="t3">Na trilha</span><span>{d.done ? 'Concluída' : d.trail ?? 'Sem verificação'}</span>
      </div>
      <div className="row" style={{ gap: 8, position: 'relative' }}>
        <button className="btn p" style={{ flex: 1 }} disabled={!firstOpenable && !d.body} onClick={() => (firstOpenable?.ref ? onOpen(firstOpenable.ref) : onOpenBody())}>Abrir conteúdo</button>
        <button className="btn i" aria-label="Mais ações" aria-expanded={menu === 'more'} onClick={() => setMenu(menu === 'more' ? null : 'more')}><Icon name="more" /></button>
        {menu === 'more' && (
          <div className="float pop menu" style={{ right: 0, bottom: 40 }} role="menu">
            <button className="trow" onClick={() => { setMenu(null); onAction('trail'); }}><Icon name="route" />Ver na trilha</button>
            <button className="trow" onClick={() => { setMenu(null); onAction('duplicate'); }}><Icon name="stack" />Duplicar etapa</button>
            <button className="trow" style={{ color: 'var(--crit)' }} onClick={() => { setMenu(null); onAction('delete'); }}><Icon name="x" />Excluir etapa</button>
          </div>
        )}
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
        style={{ width: 188, height: 118, margin: 12, borderRadius: 16, overflow: 'hidden' }}
        bgColor="var(--surface)"
        maskColor="var(--minimap-mask)"
        maskStrokeColor="var(--accent)"
        maskStrokeWidth={0}
        nodeBorderRadius={14}
        nodeStrokeWidth={0}
        nodeColor={(n) => {
          if (n.type !== 'phase') {
            if (n.parentId) return 'transparent';
            const c = (n.data as { color?: string }).color;
            if (c && c !== 'cinza' && /^[a-z]+$/.test(c)) return `var(--c-${c}-ln)`;
            if (n.type === 'dev') return 'var(--mm-dev)';
            if (n.type === 'widget') return 'var(--mm-widget)';
            return 'rgb(var(--fg-rgb) / .2)';
          }
          const d = n.data as PhaseData;
          return d.state === 'done' ? 'rgba(6,118,71,.35)' : d.state === 'active' ? 'rgba(181,71,8,.5)' : 'rgb(var(--fg-rgb) / .14)';
        }}
        pannable
        zoomable
        ariaLabel="Minimapa"
      />
      {phases > 0 && <span className="mm-tag cv-float">{phases} {phases === 1 ? 'fase' : 'fases'}</span>}
      <div className="float row cv-float zoom-bar" style={{ left: 12, bottom: 142, padding: 4, borderRadius: 12, gap: 2 }}>
        <button className="btn g i" aria-label="Diminuir zoom" onClick={() => rf.zoomOut({ duration: 220 })}><Icon name="minus" /></button>
        <button className="mono" onClick={() => rf.zoomTo(1, { duration: 380 })} title="Voltar a 100%"
          style={{ width: 44, textAlign: 'center', border: 0, background: 'none', cursor: 'pointer', padding: 0 }}>{Math.round(zoom * 100)}%</button>
        <button className="btn g i" aria-label="Aumentar zoom" onClick={() => rf.zoomIn({ duration: 220 })}><Icon name="plus" /></button>
        <button className="btn g i" aria-label="Ajustar à tela" onClick={() => rf.fitView({ duration: 380, padding: margemLivre() })}><Icon name="fit" /></button>
      </div>
    </>
  );
}

/* ---------- Barra de ferramentas ---------- */
export type Tool = 'v' | 'h' | 'e' | 'd' | 'n' | 't' | 'r' | 'a' | 'l' | 'p' | 'x' | 'k' | 'f' | 'c';
export const TOOLS: [Tool, string, string, IconName][] = [
  ['v', 'Selecionar', 'V', 'cursor'], ['h', 'Mão', 'H', 'hand'], ['e', 'Etapa', 'E', 'step'], ['d', 'Decisão', 'D', 'dec'],
  ['n', 'Nota', 'N', 'note'], ['t', 'Texto', 'T', 'text'], ['r', 'Forma', 'R', 'shape'], ['a', 'Seta', 'A', 'arrow'], ['p', 'Rascunho à mão livre', 'P', 'pen'],
  ['x', 'Borracha', 'X', 'eraser'], ['k', 'Laser (apontar)', 'K', 'laser'], ['f', 'Fase', 'F', 'frame'], ['c', 'Conector', 'C', 'conn'],
];

export function Toolbar({ tool, setTool, shape, setShape, onUpload, onClaude, aiOn, onRecord, onBrowse, onLive, onConnect, locked, onLock, onLibrary, libOn, onExport, onKeys, onTemplates }: {
  tool: Tool; setTool: (t: Tool) => void; shape: ShapeKind; setShape: (s: ShapeKind) => void;
  onUpload: () => void; onClaude: () => void; aiOn?: boolean; onRecord?: () => void; onBrowse?: () => void; onLive: () => void; onConnect: () => void;
  locked: boolean; onLock: () => void; onLibrary: () => void; libOn: boolean; onExport: () => void; onKeys: () => void; onTemplates: () => void;
}) {
  const small = (label: string, icon: IconName, onClick: () => void, key?: string, on?: boolean) => (
    <span className="tt">
      <button className={`btn i ${on ? 'on' : 'g'}`} style={{ width: 36, height: 36 }} aria-label={label} aria-pressed={on} onClick={onClick}><Icon name={icon} className="lg" /></button>
      <span className="tip"><span className="tipb">{label}{key && <span className="kbd">{key}</span>}</span></span>
    </span>
  );
  // 0.23: em janela estreita, enviar, conectar, modelos, biblioteca e afins vão para o menu "Mais ferramentas".
  const [estreita, setEstreita] = useState(() => window.innerWidth < 1180);
  const [mais, setMais] = useState(false);
  const maisRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const medir = () => { const e = window.innerWidth < 1180; setEstreita(e); if (!e) setMais(false); };
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  useEffect(() => {
    if (!mais) return;
    const fora = (e: PointerEvent) => { if (!maisRef.current?.contains(e.target as Node)) setMais(false); };
    window.addEventListener('pointerdown', fora, true);
    return () => window.removeEventListener('pointerdown', fora, true);
  }, [mais]);
  const itensMais: [string, IconName, () => void, string?, boolean?][] = [
    ['Enviar arquivo', 'upload', onUpload, atalho('U')],
    ['Conectar arquivo', 'plug', onConnect, 'G'],
    ['Tela ao vivo', 'monitor', onLive, 'W'],
    ...(onBrowse ? [['Navegador e capturas', 'globe', onBrowse] as [string, IconName, () => void]] : []),
    ...(onRecord ? [['Gravar tela', 'rec', onRecord] as [string, IconName, () => void]] : []),
    ['Modelos prontos', 'grid', onTemplates, 'M'],
    ['Importar pipe (Pipefy, Jira, Notion, planilha)', 'route', () => abrirJanela({ k: 'importar', id: '' })],
    ['Biblioteca', 'library', onLibrary, 'Alt+B', libOn],
    ['Exportar imagem', 'download', onExport, 'Ctrl+Shift+E'],
    ['Atalhos do teclado', 'keyboard', onKeys, '?'],
  ];
  // Com as formas ou os traços abertos, a barra cresce: o aviso dos novelos e o "Desfazer" sobem junto.
  const barra = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = barra.current, raiz = document.documentElement;
    if (!el) return;
    const medir = () => raiz.style.setProperty('--ferr-topo', `${16 + el.offsetHeight}px`);
    medir();
    const o = new ResizeObserver(medir); o.observe(el);
    return () => { o.disconnect(); raiz.style.removeProperty('--ferr-topo'); };
  }, []);
  return (
    <div ref={barra} className="cv-float cv-tools" style={{ bottom: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <AnimatePresence>
        {tool === 'r' && (
          <motion.div className="float row" role="toolbar" aria-label="Formas" style={{ padding: 4, borderRadius: 12, gap: 2 }}
            initial={{ opacity: 0, y: 6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }} transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}>
            {SHAPES.map((k) => (
              <span className="tt" key={k}>
                <button className={`btn i ${shape === k ? 'on' : 'g'}`} style={{ width: 34, height: 34 }} aria-label={SHAPE_LABEL[k]} aria-pressed={shape === k} onClick={() => setShape(k)}>
                  <ShapeGlyph shape={k} />
                </button>
                <span className="tip"><span className="tipb">{SHAPE_LABEL[k]}</span></span>
              </span>
            ))}
          </motion.div>
        )}
        {(tool === 'a' || tool === 'l') && (
          <motion.div className="float row" role="toolbar" aria-label="Tipo de traço" style={{ padding: 4, borderRadius: 12, gap: 2 }}
            initial={{ opacity: 0, y: 6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }} transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}>
            <button className={`btn ${tool === 'a' ? 'on' : 'g'}`} style={{ height: 34 }} aria-pressed={tool === 'a'} onClick={() => setTool('a')}><Icon name="arrow" />Seta<span className="kbd">A</span></button>
            <button className={`btn ${tool === 'l' ? 'on' : 'g'}`} style={{ height: 34 }} aria-pressed={tool === 'l'} onClick={() => setTool('l')}><Icon name="line" />Linha<span className="kbd">L</span></button>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="float row" role="toolbar" aria-label="Ferramentas" style={{ padding: 4, borderRadius: 12, gap: 2 }}>
        {small(locked ? 'Ferramenta fica ativa depois de usar' : 'Manter ferramenta ativa', locked ? 'lock' : 'unlock', onLock, 'Q', locked)}
        <span className="divider-v" style={{ margin: '0 2px' }} />
        {TOOLS.map(([k, n, key, icon]) => (
          <span className="tt" key={k}>
            <button className={`btn i ${tool === k || (k === 'a' && tool === 'l') ? 'on' : 'g'}`} style={{ width: 36, height: 36 }} aria-label={n} aria-pressed={tool === k} onClick={() => setTool(k)}>
              <Icon name={icon} className="lg" />
            </button>
            <span className="tip"><span className="tipb">{n}<span className="kbd">{key}</span></span></span>
          </span>
        ))}
        <span className="divider-v" style={{ margin: '0 4px' }} />
        {estreita ? (
          <span className="tt tb-mais" ref={maisRef} onKeyDown={(e) => { if (e.key === 'Escape' && mais) { e.stopPropagation(); setMais(false); } }}>
            <button className={`btn i ${mais || libOn ? 'on' : 'g'}`} style={{ width: 36, height: 36 }} aria-label="Mais ferramentas" aria-haspopup="menu" aria-expanded={mais} onClick={() => setMais((v) => !v)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
            </button>
            {!mais && <span className="tip"><span className="tipb">Mais ferramentas</span></span>}
            {mais && (
              <div className="float pop tb-menu" role="menu" aria-label="Mais ferramentas">
                {itensMais.map(([rotulo, icone, fn, tecla, ligado]) => (
                  <button key={rotulo} className={`trow${ligado ? ' on' : ''}`} role="menuitem" onClick={() => { setMais(false); fn(); }}>
                    <Icon name={icone} /><span className="ell">{rotulo}</span>{tecla && <span className="mono t3" style={{ marginLeft: 'auto' }}>{tecla}</span>}
                  </button>
                ))}
              </div>
            )}
          </span>
        ) : (<>
        <span className="tt">
          <button className="btn g i" style={{ width: 36, height: 36 }} aria-label="Enviar arquivo" onClick={onUpload}><Icon name="upload" className="lg" /></button>
          <span className="tip"><span className="tipb">Enviar arquivo<span className="kbd">{atalho('U')}</span></span></span>
        </span>
        <span className="tt">
          <button className="btn g i" style={{ width: 36, height: 36 }} aria-label="Conectar arquivo" onClick={onConnect}><Icon name="plug" className="lg" /></button>
          <span className="tip"><span className="tipb">Conectar arquivo: Google Docs, Planilhas, Excel, Power BI, Notion, Trello…<span className="kbd">G</span></span></span>
        </span>
        <span className="tt">
          <button className="btn g i" style={{ width: 36, height: 36 }} aria-label="Tela ao vivo" onClick={onLive}><Icon name="monitor" className="lg" /></button>
          <span className="tip"><span className="tipb">Tela ao vivo (sistema real com explicações)<span className="kbd">W</span></span></span>
        </span>
        {onBrowse && (
          <span className="tt">
            <button className="btn g i" style={{ width: 36, height: 36 }} aria-label="Navegador e capturas" onClick={onBrowse}><Icon name="globe" className="lg" /></button>
            <span className="tip"><span className="tipb">Navegador e capturas</span></span>
          </span>
        )}
        {onRecord && (
          <span className="tt">
            <button className="btn g i" style={{ width: 36, height: 36 }} aria-label="Gravar tela" onClick={onRecord}><Icon name="rec" className="lg" /></button>
            <span className="tip"><span className="tipb">Gravar tela</span></span>
          </span>
        )}
        <span className="tt">
          <button className="btn g" style={{ height: 36 }} aria-label="Modelos prontos" onClick={onTemplates}><Icon name="grid" />Modelos</button>
          <span className="tip"><span className="tipb">Modelos: processos, arquitetura, banco de dados, organograma, mapa mental, plantas de imóveis<span className="kbd">M</span></span></span>
        </span>
        {small('Importar pipe (Pipefy, Jira, Notion, planilha)', 'route', () => abrirJanela({ k: 'importar', id: '' }))}
        {small('Biblioteca', 'library', onLibrary, 'Alt+B', libOn)}
        {small('Exportar imagem', 'download', onExport, 'Ctrl+Shift+E')}
        {small('Atalhos do teclado', 'keyboard', onKeys, '?')}
        </>)}
        <span className="divider-v" style={{ margin: '0 4px' }} />
        <ConversasBtn />
        <button className={`btn ${aiOn ? 'on' : 'g'}`} style={{ height: 36 }} onClick={onClaude} aria-pressed={aiOn}><Icon name="spark" />Claude<span className="kbd" style={{ marginLeft: 2 }}>{atalho('J')}</span></button>
      </div>
    </div>
  );
}

/** Abre o painel Conversas (WhatsApp, Telegram, Slack…) ao lado do quadro. */
function ConversasBtn() {
  const on = useConversas((s) => s.open);
  const total = useConversas((s) => Object.values(s.unread).reduce((a, b) => a + b, 0));
  return (
    <span className="tt">
      <button className={`btn ${on ? 'on' : 'g'} cv-com-btn`} style={{ height: 36 }} onClick={() => useConversas.getState().toggle()} aria-pressed={on}>
        <Icon name="chat" />Conversas{total > 0 && <i className="cv-com-badge in">{total > 99 ? '99+' : total}</i>}
      </button>
      <span className="tip"><span className="tipb">WhatsApp, Telegram, Slack, Discord, Gather, Teams e e-mail ao lado do quadro<span className="kbd">Ctrl+Shift+M</span></span></span>
    </span>
  );
}

/** Miniatura da forma (botões e menus). */
export function ShapeGlyph({ shape, size = 18 }: { shape: ShapeKind; size?: number }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' as const };
  const el: Record<ShapeKind, React.ReactNode> = {
    rect: <rect x="3" y="6" width="18" height="12" rx="1.5" {...common} />,
    round: <rect x="3" y="6" width="18" height="12" rx="4" {...common} />,
    pill: <rect x="2" y="7" width="20" height="10" rx="5" {...common} />,
    ellipse: <ellipse cx="12" cy="12" rx="10" ry="7" {...common} />,
    diamond: <path d="M12 3 21 12 12 21 3 12Z" {...common} />,
    hexagon: <path d="M7 5h10l4 7-4 7H7l-4-7z" {...common} />,
    parallelogram: <path d="M7 6h14l-4 12H3z" {...common} />,
    cylinder: <><path d="M4 7c0-3 16-3 16 0v10c0 3-16 3-16 0z" {...common} /><path d="M4 7c0 3 16 3 16 0" {...common} /></>,
    document: <path d="M4 4h16v13c-4-2-6 3-10 1.5S6 17 4 18z" {...common} />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{el[shape]}</svg>;
}

/** 0.21: margem do Enquadrar descontando o que cobre o quadro (Estrutura à esquerda, barras em cima e embaixo, inspetor à direita). */
export function margemLivre() {
  const larg = (sel: string) => { const el = document.querySelector(sel) as HTMLElement | null; return el && el.offsetParent ? el.getBoundingClientRect().width + 24 : 0; };
  const px = (n: number) => `${Math.round(n)}px` as `${number}px`;
  return { top: px(76), bottom: px(96), left: px(Math.max(32, larg('.structure-panel'))), right: px(Math.max(32, larg('.inspector'), larg('.style-panel'))) };
}

/* ---------- Menu rápido ao soltar uma conexão no vazio ---------- */
export type QuickKind =
  | 'step' | 'decision' | 'checklist' | 'note' | 'shape' | 'diamond' | 'pill' | 'text'
  | 'card' | 'hub' | 'group' | 'pin' | 'table'
  | 'app-email' | 'app-planilha' | 'app-documento' | 'app-chat' | 'app-kanban' | 'app-navegador' | 'app-codigo' | 'app-terminal' | 'app-painel'
  | 'w-metrica' | 'w-barras' | 'w-linha' | 'w-medidor' | 'w-interruptor' | 'w-nivel' | 'w-status' | 'w-anel' | 'w-rosca' | 'w-ranking' | 'w-pessoa' | 'w-cartaz'
  | 'embed' | 'dev-notion' | 'dev-clickup' | 'dev-crm' | 'com-whatsapp' | 'com-slack' | 'b-estufa' | 'b-cobertura' | 'b-pergolado' | 'b-tenda' | 'b-galpao' | 'b-solar'
  | 'cena' | 'crm-vivo' | 'pipe-fase' | 'novelo' | 'mutirao' | 'dev-celular' | 'dev-computador' | 'dev-agente' | 'dev-dado' | 'dev-terminal' | 'w-midia' | 'w-cultivos' | 'w-funil' | 'w-persona' | 'w-calendario' | 'w-agenda' | 'w-habito' | 'w-operacao' | 'w-mes' | 'w-dia' | 'dev-aovivo' | 'dev-github' | 'canteiro' | 'b-horta' | 'b-oficina' | 'b-celeiro' | 'b-atelie' | 'b-conteiner' | 'b-cisterna' | 'b-galinheiro' | 'b-composteira' | 'b-lenheiro' | 'b-adega' | 'b-deposito' | 'b-cabana'
  | 'dev-codigo' | 'dev-arquivos' | 'dev-sessoes' | 'dev-agentes' | 'dev-ambientes' | 'dev-banco' | 'dev-raiox' | 'dev-qa'
  | 'au-n8n' | 'au-webhook' | 'au-agenda' | 'au-formulario' | 'au-whatsapp' | 'au-telegram' | 'au-slack' | 'au-discord' | 'au-gmail' | 'au-planilha' | 'au-notion' | 'au-clickup' | 'au-http' | 'au-campos' | 'au-se' | 'au-esperar' | 'au-codigo' | 'au-agente' | 'au-claude' | 'au-memoria';

/** O que cada opção do menu rápido cria: tipo, dados extras e tamanho aproximado (para posicionar). */
export const QUICK: Record<QuickKind, { label: string; kind: TramaNode['type']; extra?: Record<string, unknown>; w: number; h: number; group: 'Fluxo' | 'Novelos' | 'Vendas' | 'Cards' | 'Apps' | 'Conectar' | 'Widgets' | '3D e orçamento' | 'Horta e sítio' | 'Dev' | 'Marketing' | 'Automação' | 'Dia a dia'; icon?: IconName; key?: string }> = {
  step: { label: 'Etapa', kind: 'step', w: 280, h: 104, group: 'Fluxo', icon: 'step', key: 'E' },
  decision: { label: 'Decisão', kind: 'decision', w: 240, h: 84, group: 'Fluxo', icon: 'dec', key: 'D' },
  shape: { label: 'Caixa', kind: 'shape', extra: { shape: 'round' }, w: 170, h: 88, group: 'Fluxo' },
  diamond: { label: 'Losango', kind: 'shape', extra: { shape: 'diamond' }, w: 160, h: 120, group: 'Fluxo' },
  pill: { label: 'Início / fim', kind: 'shape', extra: { shape: 'pill' }, w: 170, h: 60, group: 'Fluxo' },
  note: { label: 'Nota', kind: 'note', w: 280, h: 104, group: 'Fluxo', icon: 'note', key: 'N' },
  checklist: { label: 'Checklist', kind: 'checklist', w: 280, h: 150, group: 'Fluxo', icon: 'check', key: 'I' },
  text: { label: 'Texto', kind: 'text', w: 140, h: 36, group: 'Fluxo', icon: 'text', key: 'T' },
  card: { label: 'Card', kind: 'card', w: 300, h: 180, group: 'Cards', icon: 'panel' },
  hub: { label: 'Hub / fonte', kind: 'hub', w: 150, h: 170, group: 'Cards', icon: 'spark' },
  group: { label: 'Grupo de serviços', kind: 'group', w: 250, h: 150, group: 'Cards', icon: 'stack' },
  table: { label: 'Tabela', kind: 'table', w: 230, h: 120, group: 'Cards', icon: 'grid' },
  pin: { label: 'Pin / dispositivo', kind: 'pin', w: 36, h: 44, group: 'Cards', icon: 'target' },
  'app-email': { label: 'E-mail', kind: 'app', extra: { app: 'email' }, w: 340, h: 240, group: 'Apps' },
  'app-planilha': { label: 'Planilha', kind: 'app', extra: { app: 'planilha' }, w: 380, h: 230, group: 'Apps' },
  'app-documento': { label: 'Documento', kind: 'app', extra: { app: 'documento' }, w: 340, h: 240, group: 'Apps' },
  'app-chat': { label: 'Chat', kind: 'app', extra: { app: 'chat' }, w: 340, h: 240, group: 'Apps' },
  'app-kanban': { label: 'Kanban', kind: 'app', extra: { app: 'kanban' }, w: 420, h: 250, group: 'Apps' },
  'app-navegador': { label: 'Navegador', kind: 'app', extra: { app: 'navegador' }, w: 340, h: 240, group: 'Apps' },
  'app-codigo': { label: 'Código', kind: 'app', extra: { app: 'codigo' }, w: 340, h: 240, group: 'Apps' },
  'app-terminal': { label: 'Terminal', kind: 'app', extra: { app: 'terminal' }, w: 340, h: 240, group: 'Apps' },
  'app-painel': { label: 'Painel de KPIs', kind: 'app', extra: { app: 'painel' }, w: 360, h: 200, group: 'Apps' },
  embed: { label: 'Arquivo conectado', kind: 'embed', w: 620, h: 440, group: 'Conectar', icon: 'plug' },
  'dev-notion': { label: 'Base do Notion (tabela e quadro)', kind: 'dev', extra: { kind: 'notion' }, w: 640, h: 420, group: 'Conectar', icon: 'stack' },
  'dev-crm': { label: 'CRM de vendas (HubSpot, Pipedrive)', kind: 'dev', extra: { kind: 'crm' }, w: 760, h: 460, group: 'Conectar', icon: 'flag' },
  'dev-clickup': { label: 'Lista do ClickUp (tarefas)', kind: 'dev', extra: { kind: 'clickup' }, w: 640, h: 420, group: 'Conectar', icon: 'check' },
  'com-whatsapp': { label: 'WhatsApp no quadro', kind: 'embed', extra: { service: 'whatsapp', url: 'https://web.whatsapp.com/', title: 'WhatsApp' }, w: 460, h: 620, group: 'Conectar', icon: 'chat' },
  'com-slack': { label: 'Slack no quadro', kind: 'embed', extra: { service: 'slack', url: 'https://app.slack.com/client', title: 'Slack' }, w: 560, h: 560, group: 'Conectar', icon: 'chat' },
  'w-metrica': { label: 'Métrica', kind: 'widget', extra: { kind: 'metrica' }, w: 220, h: 150, group: 'Widgets' },
  'w-barras': { label: 'Barras', kind: 'widget', extra: { kind: 'barras' }, w: 300, h: 150, group: 'Widgets' },
  'w-linha': { label: 'Linha', kind: 'widget', extra: { kind: 'linha' }, w: 300, h: 150, group: 'Widgets' },
  'w-medidor': { label: 'Medidor', kind: 'widget', extra: { kind: 'medidor' }, w: 220, h: 210, group: 'Widgets' },
  'w-interruptor': { label: 'Interruptor', kind: 'widget', extra: { kind: 'interruptor' }, w: 220, h: 92, group: 'Widgets' },
  'w-nivel': { label: 'Nível', kind: 'widget', extra: { kind: 'nivel' }, w: 220, h: 110, group: 'Widgets' },
  'w-status': { label: 'Lista de status', kind: 'widget', extra: { kind: 'status' }, w: 280, h: 150, group: 'Widgets' },
  'w-anel': { label: 'Anel de meta (KPI)', kind: 'widget', extra: { kind: 'anel' }, w: 220, h: 230, group: 'Widgets' },
  'w-rosca': { label: 'Rosca (partes do todo)', kind: 'widget', extra: { kind: 'rosca' }, w: 320, h: 220, group: 'Widgets' },
  'w-ranking': { label: 'Ranking', kind: 'widget', extra: { kind: 'ranking' }, w: 280, h: 220, group: 'Widgets' },
  'w-pessoa': { label: 'Cartão de pessoa', kind: 'widget', extra: { kind: 'pessoa' }, w: 260, h: 200, group: 'Widgets' },
  'w-cartaz': { label: 'Cartaz com chips', kind: 'widget', extra: { kind: 'cartaz' }, w: 360, h: 420, group: 'Widgets' },
  'w-cultivos': { label: 'Cartaz de verduras (desenhadas)', kind: 'widget', extra: { kind: 'cultivos' }, w: 560, h: 420, group: 'Widgets' },
  'w-funil': { label: 'Funil de marketing e vendas', kind: 'widget', extra: { kind: 'funil' }, w: 420, h: 340, group: 'Marketing' },
  'w-persona': { label: 'Persona (cliente ideal)', kind: 'widget', extra: { kind: 'persona' }, w: 320, h: 330, group: 'Marketing' },
  'w-calendario': { label: 'Calendário de conteúdo', kind: 'widget', extra: { kind: 'calendario' }, w: 620, h: 300, group: 'Marketing' },
  'w-dia': { label: 'Resumo do dia (lê o quadro)', kind: 'widget', extra: { kind: 'dia' }, w: 320, h: 400, group: 'Dia a dia' },
  'w-agenda': { label: 'Tarefas e eventos (linha do tempo)', kind: 'widget', extra: { kind: 'agenda' }, w: 320, h: 400, group: 'Dia a dia' },
  'w-operacao': { label: 'Painel de operação (alertas)', kind: 'widget', extra: { kind: 'operacao' }, w: 640, h: 520, group: 'Widgets' },
  'w-habito': { label: 'Hábito da semana', kind: 'widget', extra: { kind: 'habito' }, w: 340, h: 170, group: 'Dia a dia' },
  'w-mes': { label: 'Calendário do mês', kind: 'widget', extra: { kind: 'mes' }, w: 320, h: 380, group: 'Dia a dia' },
  'w-midia': { label: 'Tela de mídia (tempo e faixa)', kind: 'widget', extra: { kind: 'midia' }, w: 400, h: 230, group: 'Widgets' },
  'b-estufa': { label: 'Estufa', kind: 'build', extra: { kind: 'estufa' }, w: 340, h: 330, group: '3D e orçamento', icon: 'cube' },
  'b-cobertura': { label: 'Cobertura', kind: 'build', extra: { kind: 'cobertura' }, w: 340, h: 330, group: '3D e orçamento', icon: 'cube' },
  'b-pergolado': { label: 'Pergolado', kind: 'build', extra: { kind: 'pergolado' }, w: 340, h: 330, group: '3D e orçamento', icon: 'cube' },
  'b-tenda': { label: 'Tenda / barraca', kind: 'build', extra: { kind: 'tenda' }, w: 340, h: 330, group: '3D e orçamento', icon: 'cube' },
  'b-galpao': { label: 'Galpão', kind: 'build', extra: { kind: 'galpao' }, w: 340, h: 330, group: '3D e orçamento', icon: 'cube' },
  'b-solar': { label: 'Usina solar', kind: 'build', extra: { kind: 'solar' }, w: 340, h: 330, group: '3D e orçamento', icon: 'sun' },
  'crm-vivo': { label: 'CRM vivo (o que fazer hoje para vender)', kind: 'crm', w: 380, h: 320, group: 'Vendas', icon: 'target' },
  novelo: { label: 'Novelo (bot de IA que trabalha no quadro)', kind: 'novelo', w: 360, h: 460, group: 'Novelos', icon: 'spark' },
  mutirao: { label: 'Mutirão (vários novelos no mesmo trabalho)', kind: 'mutirao', w: 1120, h: 640, group: 'Novelos', icon: 'users' },
  'pipe-fase': { label: 'Pipe (processo com cards que andam de fase)', kind: 'pipe', w: 300, h: 380, group: 'Fluxo', icon: 'route' },
  cena: { label: 'Cena 3D (peças e fluxo)', kind: 'cena', w: 640, h: 460, group: '3D e orçamento', icon: 'cube' },
  'dev-celular': { label: 'Tela de app (celular)', kind: 'dev', extra: { kind: 'tela', device: 'celular' }, w: 200, h: 400, group: 'Dev', icon: 'monitor' },
  'dev-computador': { label: 'Tela de sistema (computador)', kind: 'dev', extra: { kind: 'tela', device: 'computador' }, w: 460, h: 320, group: 'Dev', icon: 'monitor' },
  'dev-agente': { label: 'Agente de IA (roda no Claude/Codex)', kind: 'dev', extra: { kind: 'agente' }, w: 300, h: 230, group: 'Dev', icon: 'spark' },
  'dev-dado': { label: 'Dado / linhagem', kind: 'dev', extra: { kind: 'dado' }, w: 270, h: 200, group: 'Dev', icon: 'stack' },
  'dev-terminal': { label: 'Terminal (Claude, Codex, Gemini…)', kind: 'dev', extra: { kind: 'terminal' }, w: 560, h: 360, group: 'Dev', icon: 'keyboard' },
  'dev-arquivos': { label: 'Arquivos do projeto', kind: 'dev', extra: { kind: 'arquivos' }, w: 300, h: 520, group: 'Dev', icon: 'folder' },
  'dev-codigo': { label: 'Editor de código', kind: 'dev', extra: { kind: 'codigo', tree: true }, w: 820, h: 520, group: 'Dev', icon: 'terminal' },
  'dev-sessoes': { label: 'Sessões na nuvem (Claude, Codex…)', kind: 'dev', extra: { kind: 'sessoes' }, w: 420, h: 520, group: 'Dev', icon: 'globe' },
  'dev-agentes': { label: 'Sessões dos agentes (neste PC)', kind: 'dev', extra: { kind: 'agentes', intervalo: 20 }, w: 980, h: 600, group: 'Dev', icon: 'history' },
  'dev-ambientes': { label: 'Ambientes (produção, staging, prévias)', kind: 'dev', extra: { kind: 'ambientes' }, w: 460, h: 560, group: 'Dev', icon: 'globe' },
  'dev-banco': { label: 'Base de dados (Supabase)', kind: 'dev', extra: { kind: 'banco' }, w: 720, h: 500, group: 'Dev', icon: 'stack' },
  'dev-raiox': { label: 'Raio-X (como isso funciona?)', kind: 'dev', extra: { kind: 'raiox' }, w: 520, h: 560, group: 'Dev', icon: 'target' },
  'dev-qa': { label: 'Relatório de QA (achados do agente)', kind: 'dev', extra: { kind: 'qa' }, w: 560, h: 560, group: 'Dev', icon: 'check' },
  'dev-aovivo': { label: 'Projeto ao vivo (pasta)', kind: 'dev', extra: { kind: 'aovivo' }, w: 320, h: 400, group: 'Dev', icon: 'route' },
  'dev-github': { label: 'GitHub: pull requests', kind: 'dev', extra: { kind: 'github' }, w: 380, h: 420, group: 'Dev', icon: 'conn' },
  canteiro: { label: 'Canteiro / vaso', kind: 'canteiro', w: 300, h: 380, group: 'Horta e sítio', icon: 'leaf' },
  'b-horta': { label: 'Horta urbana', kind: 'build', extra: { kind: 'horta' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-oficina': { label: 'Oficina com área coberta', kind: 'build', extra: { kind: 'oficina' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-celeiro': { label: 'Celeiro com mezanino', kind: 'build', extra: { kind: 'celeiro' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-atelie': { label: 'Ateliê com estufa', kind: 'build', extra: { kind: 'atelie' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-conteiner': { label: 'Contêiner (fazenda/estufa)', kind: 'build', extra: { kind: 'conteiner' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-cisterna': { label: 'Captação de chuva', kind: 'build', extra: { kind: 'cisterna' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-galinheiro': { label: 'Galinheiro', kind: 'build', extra: { kind: 'galinheiro' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-composteira': { label: 'Composteira', kind: 'build', extra: { kind: 'composteira' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-lenheiro': { label: 'Lenheiro', kind: 'build', extra: { kind: 'lenheiro' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-adega': { label: 'Adega de raízes', kind: 'build', extra: { kind: 'adega' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-deposito': { label: 'Depósito de ferramentas', kind: 'build', extra: { kind: 'deposito' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'b-cabana': { label: 'Cabana', kind: 'build', extra: { kind: 'cabana' }, w: 340, h: 330, group: 'Horta e sítio', icon: 'cube' },
  'au-n8n': { label: 'Automação do n8n (card)', kind: 'dev', extra: { kind: 'n8n' }, w: 400, h: 380, group: 'Automação' },
  'au-webhook': { label: stepByKey('webhook')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'webhook' }, w: 230, h: 92, group: 'Automação' },
  'au-agenda': { label: stepByKey('agenda')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'agenda' }, w: 230, h: 92, group: 'Automação' },
  'au-formulario': { label: stepByKey('formulario')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'formulario' }, w: 230, h: 92, group: 'Automação' },
  'au-whatsapp': { label: stepByKey('whatsapp')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'whatsapp' }, w: 230, h: 92, group: 'Automação' },
  'au-telegram': { label: stepByKey('telegram')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'telegram' }, w: 230, h: 92, group: 'Automação' },
  'au-slack': { label: stepByKey('slack')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'slack' }, w: 230, h: 92, group: 'Automação' },
  'au-discord': { label: stepByKey('discord')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'discord' }, w: 230, h: 92, group: 'Automação' },
  'au-gmail': { label: stepByKey('gmail')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'gmail' }, w: 230, h: 92, group: 'Automação' },
  'au-planilha': { label: stepByKey('planilha')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'planilha' }, w: 230, h: 92, group: 'Automação' },
  'au-notion': { label: stepByKey('notion')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'notion' }, w: 230, h: 92, group: 'Automação' },
  'au-clickup': { label: stepByKey('clickup')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'clickup' }, w: 230, h: 92, group: 'Automação' },
  'au-http': { label: stepByKey('http')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'http' }, w: 230, h: 92, group: 'Automação' },
  'au-campos': { label: stepByKey('campos')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'campos' }, w: 230, h: 92, group: 'Automação' },
  'au-se': { label: stepByKey('se')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'se' }, w: 230, h: 92, group: 'Automação' },
  'au-esperar': { label: stepByKey('esperar')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'esperar' }, w: 230, h: 92, group: 'Automação' },
  'au-codigo': { label: stepByKey('codigo')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'codigo' }, w: 230, h: 92, group: 'Automação' },
  'au-agente': { label: stepByKey('agente')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'agente' }, w: 230, h: 92, group: 'Automação' },
  'au-claude': { label: stepByKey('claude')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'claude' }, w: 230, h: 92, group: 'Automação' },
  'au-memoria': { label: stepByKey('memoria')!.label, kind: 'dev', extra: { kind: 'passo', stepKey: 'memoria' }, w: 230, h: 92, group: 'Automação' },
};
const Q_GROUPS = ['Fluxo', 'Novelos', 'Vendas', 'Cards', 'Dev', 'Apps', 'Conectar', 'Automação', 'Dia a dia', 'Widgets', 'Marketing', '3D e orçamento', 'Horta e sítio'] as const;
/** Grupos do menu que são inteiros de um recurso pago: o selo fica no título, não em cada linha. */
const GRUPO_PAGO: Partial<Record<(typeof Q_GROUPS)[number], Recurso>> = { Novelos: 'novelos', Vendas: 'pipes', Dev: 'dev', 'Automação': 'automacoes', '3D e orçamento': 'cena3d' };
const APP_SVG: Record<string, string> = {
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6 8.5-6"/>',
  planilha: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9.5 3.5v17"/>',
  documento: '<path d="M6 2.5h8l4.5 4.5v14.5H6z"/><path d="M14 2.5V7h4.5M9 12h6M9 15.5h6"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  kanban: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="9.5" y="4" width="5" height="10" rx="1"/><rect x="16" y="4" width="5" height="13" rx="1"/>',
  navegador: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  codigo: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M12 15h5"/>',
  painel: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>',
  metrica: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
  barras: '<path d="M5 20v-6M10 20V9M15 20v-9M20 20V5"/>',
  linha: '<path d="m3 17 5-5 4 3 8-8"/><path d="M3 21h18"/>',
  medidor: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 17 4-5"/>',
  interruptor: '<rect x="2.5" y="7" width="19" height="10" rx="5"/><circle cx="16.5" cy="12" r="3"/>',
  nivel: '<path d="M3 12h18"/><circle cx="14" cy="12" r="3"/>',
  agenda: '<path d="M7 4v16"/><circle cx="7" cy="7" r="2.2"/><circle cx="7" cy="16" r="2.2"/><path d="M12 7h8M12 16h6"/>',
  operacao: '<path d="M3 15 9 6h12l-6 9z"/><path d="M6 10.5h12M12 6l-6 9M16.5 6l-6 9"/><path d="M8 15v4M15 15v4"/>',
  habito: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
  mes: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  dia: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  status: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1.2"/><circle cx="4" cy="12" r="1.2"/><circle cx="4" cy="18" r="1.2"/>',
};
function QuickIcon({ k }: { k: QuickKind }) {
  const q = QUICK[k];
  if (k === 'shape' || k === 'diamond' || k === 'pill') return <ShapeGlyph shape={k === 'shape' ? 'round' : k} size={16} />;
  if (k === 'au-n8n') return <span className="q-au" style={{ color: '#EA4B71' }}><N8nGlyph size={15} /></span>;
  if (k.startsWith('au-')) { const st = stepByKey(k.slice(3)); return <span className="q-au" style={{ color: `var(--c-${st?.color ?? 'cinza'}-ln)` }}>{st?.glyph}</span>; }
  const sub = k.startsWith('app-') ? k.slice(4) : k.startsWith('w-') ? k.slice(2) : null;
  if (sub) return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: APP_SVG[sub] ?? '' }} />;
  const kc = (KIND as Record<string, { color: string }>)[q.kind]?.color;
  return <Icon name={q.icon ?? 'plus'} style={kc ? { color: kc } : undefined} />;
}
export function QuickMenu({ x, y, onPick, title = 'CRIAR AQUI', first }: { x: number; y: number; onPick: (k: QuickKind) => void; title?: string; first?: string }) {
  // Mantém o menu inteiro dentro da área do canvas: mede o tamanho real e,
  // se não couber nem assim, rola por dentro.
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ left: number; top: number; maxH: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const place = () => {
      const area = el.offsetParent as HTMLElement | null;
      const aw = area?.clientWidth ?? window.innerWidth, ah = area?.clientHeight ?? window.innerHeight;
      const w = Math.min(820, aw - 16);
      const maxH = ah - 16;
      el.style.width = `${w}px`; el.style.maxHeight = `${maxH}px`;
      const h = Math.min(el.scrollHeight, maxH);
      setBox({ w, maxH, left: Math.max(8, Math.min(x, aw - w - 8)), top: Math.max(8, Math.min(y, ah - h - 8)) });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [x, y]);
  // 0.21: busca com foco automático, recentes e nome completo no tooltip.
  const [q, setQ] = useState('');
  const [rec] = useState<QuickKind[]>(() => { try { return (JSON.parse(localStorage.getItem('trama.criar.recentes') || '[]') as QuickKind[]).filter((k) => QUICK[k]).slice(0, 6); } catch { return []; } });
  const pick = (k: QuickKind) => {
    try { localStorage.setItem('trama.criar.recentes', JSON.stringify([k, ...rec.filter((r) => r !== k)].slice(0, 6))); } catch { /* sem armazenamento */ }
    onPick(k);
  };
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const termo = norm(q.trim());
  const todos = Object.keys(QUICK) as QuickKind[];
  const casa = (k: QuickKind) => !termo || norm(QUICK[k].label).includes(termo) || norm(QUICK[k].group).includes(termo);
  const achados = todos.filter(casa);
  const grupos = first && (Q_GROUPS as readonly string[]).includes(first) ? [first, ...Q_GROUPS.filter((g) => g !== first)] : [...Q_GROUPS];
  const linha = (k: QuickKind, pre = '') => (
    <button key={pre + k} className="trow" role="menuitem" title={QUICK[k].label} onClick={() => pick(k)}><QuickIcon k={k} /><span className="ell">{QUICK[k].label}</span>{QUICK[k].key && <span className="mono t3" style={{ marginLeft: 'auto' }}>{QUICK[k].key}</span>}</button>
  );
  useLayoutEffect(() => { window.dispatchEvent(new Event('resize')); }, [termo]);
  // O foco só pega depois que o menu fica visível (ele nasce escondido para medir o tamanho).
  const busca = useRef<HTMLInputElement>(null);
  const visivel = !!box;
  useLayoutEffect(() => { if (visivel) busca.current?.focus({ preventScroll: true }); }, [visivel]);
  return (
    <motion.div ref={ref} className="float qmenu" role="menu"
      style={{ position: 'absolute', left: box?.left ?? x, top: box?.top ?? y, width: box?.w, maxHeight: box?.maxH, overflowY: 'auto', visibility: box ? 'visible' : 'hidden', zIndex: 20, borderRadius: 14, padding: 6 }}
      initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}>
      <div className="qmenu-top">
        <span className="mono t3">{title}</span>
        <input ref={busca} className="qmenu-busca" value={q} placeholder="Buscar elemento…" aria-label="Buscar elemento para criar"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            // Esc: sai do campo e repassa a tecla, para o quadro fechar o menu.
            if (e.key === 'Escape') { e.currentTarget.blur(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }
            if (e.key === 'Enter' && achados.length) { e.preventDefault(); pick(achados[0]); }
          }} />
      </div>
      {termo && !achados.length && <div className="t3" style={{ padding: '10px 8px' }}>Nada com “{q.trim()}”. Tente outro nome.</div>}
      {!termo && rec.length > 0 && (
        <div className="qmenu-rec">
          <div className="qmenu-h">Recentes</div>
          <div className="qmenu-recs">{rec.map((k) => linha(k, 'r-'))}</div>
        </div>
      )}
      <div className="qmenu-cols">
        {grupos.map((g) => {
          const ks = achados.filter((k) => QUICK[k].group === g);
          if (!ks.length) return null;
          const pago = GRUPO_PAGO[g as keyof typeof GRUPO_PAGO];
          return (
            <div key={g} className="qmenu-g">
              <div className="qmenu-h">{g}{pago && <> <SeloPlano recurso={pago} /></>}</div>
              {ks.map((k) => linha(k))}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
