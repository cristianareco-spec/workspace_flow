import { FundoBotao, useCoresDoEspaco } from '../../components/Fundo';
import { useConversas } from '../../components/Conversas';
import { atalho } from '../../data/atalho';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { MiniMap, useReactFlow, useViewportStore } from '@xyflow/react';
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
import { BotaoTema } from '../../components/Topo';
import { BotaoNavegador } from '../../components/BotaoNavegador';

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
        <button className={view === 'rede' ? 'on' : ''} title="Rede" aria-label="Rede" onClick={() => setView('rede')}><Icon name="rede" />Rede</button>
      </div>}
      <div className="row" style={{ gap: 8 }}>
        <span className="av-stack">
          {people.map((p) => (
            <Avatar key={p} id={p} style={online.includes(p) ? { boxShadow: '0 0 0 2px var(--surface), 0 0 0 3.5px var(--text)' } : undefined} />
          ))}
        </span>
        <button className="btn g i" aria-label={`Buscar ${atalho('K')}`} title={`Buscar (${atalho('K')})`} onClick={onSearch}><Icon name="search" /></button>
        <BotaoNavegador noEspaco />
        <BotaoNotificacoes />
        <BotaoComentarios espaco={space.id} />
        <FundoBotao spaceId={space.id} />
        <BotaoTema />
        <button className="btn cv-curto2" title="Apresentar" onClick={onPresent}><Icon name="play" />Apresentar</button>
        <button className="btn p cv-curto3" title="Compartilhar" onClick={onShare}><Icon name="share" />Compartilhar</button>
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
    <aside className="float pop cv-float structure-panel" style={{ left: 12, top: 60, width: 248, height: 480, maxHeight: 'calc(100% - 60px - var(--pe-mapa) - var(--alt-canto))', display: 'flex', flexDirection: 'column' }}>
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
                      <span className="ell">{String(kd.title ?? kd.titulo ?? kd.text ?? kd.name ?? kd.label ?? '')}</span>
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
                  const nome = (k.type === 'pipe' && kd.fase ? `${kd.fase}${kd.pipe ? ` · ${kd.pipe}` : ''}` : String(kd.title ?? kd.titulo ?? kd.text ?? kd.name ?? kd.label ?? '').trim()) || kind.label;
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
        style={{ width: 188, height: 118, margin: '12px 12px var(--pe-mapa)', borderRadius: 16, overflow: 'hidden' }}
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
      <div className="float row cv-float zoom-bar" style={{ left: 12, bottom: 'calc(var(--pe-mapa) + 130px)', padding: 4, borderRadius: 12, gap: 2 }}>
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

/** Abaixo desta largura, a barra inteira não cabe (medida com o botão Criar e as ferramentas do app do computador). */
const ESTREITA = 1340;
export function Toolbar({ onCriar, criando, tool, setTool, shape, setShape, onUpload, onClaude, aiOn, onRecord, onBrowse, onLive, onConnect, locked, onLock, onLibrary, libOn, onExport, onKeys, onTemplates }: {
  /** Abre o menu Criar aqui (também na tecla /). */ onCriar: () => void; criando?: boolean;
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
  const [estreita, setEstreita] = useState(() => window.innerWidth < ESTREITA);
  const [mais, setMais] = useState(false);
  const maisRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const medir = () => { const e = window.innerWidth < ESTREITA; setEstreita(e); if (!e) setMais(false); };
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
        <span className="tt">
          <button className={`btn p tb-criar${criando ? ' on' : ''}`} aria-label="Criar aqui" aria-haspopup="dialog" aria-expanded={!!criando} onClick={onCriar}><Icon name="plus" />Criar</button>
          <span className="tip"><span className="tipb">Tudo o que dá para criar no quadro<span className="kbd">/</span></span></span>
        </span>
        <span className="divider-v" style={{ margin: '0 2px' }} />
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
    seta: <path d="M3 7h14l4 5-4 5H3z" {...common} />,
    divisa: <path d="M3 7h14l4 5-4 5H3l4-5z" {...common} />,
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

