import { useMemo, useState } from 'react';
import { Avatar, HealthTag, Icon, PersonName } from '../../components/ui';
import { Markdown } from '../../components/Markdown';
import { useTrama } from '../../data/store';
import { HEALTH, KIND, STEP_STATUS, type ChecklistData, type MilestoneData, type NoteData, type PhaseData, type PhaseState, type Space, type StepData, type TramaEdge, type TramaNode } from '../../data/types';
import { Select } from '../../components/Select';

const STATE: Record<PhaseState, string> = { done: 'Concluída', active: 'Em andamento', next: 'Planejada' };
const STATE_COLOR: Record<PhaseState, string> = { done: 'var(--ok)', active: 'var(--warn)', next: 'rgb(var(--fg-rgb) / .22)' };

export function orderedPhases(nodes: TramaNode[]) {
  return nodes.filter((n) => n.type === 'phase').sort((a, b) => a.position.x - b.position.x);
}
/** Etapas na ordem da trilha: fase a fase (da esquerda para a direita), pelo número da etapa. */
export function orderedSteps(nodes: TramaNode[]) {
  const phases = orderedPhases(nodes);
  const byPhase = (pid?: string) => nodes.filter((n) => n.type === 'step' && n.parentId === pid)
    .sort((a, b) => (Number((a.data as StepData).n) || 0) - (Number((b.data as StepData).n) || 0) || a.position.y - b.position.y || a.position.x - b.position.x);
  return [...phases.flatMap((p) => byPhase(p.id)), ...byPhase(undefined)];
}

/* ---------- Cronograma ---------- */
export function Cronograma({ space, nodes, onUpdate, onPick, onNewNote }: {
  space: Space; nodes: TramaNode[]; edges: TramaEdge[];
  onUpdate: (id: string, patch: Record<string, unknown>) => void; onPick: (id: string) => void; onNewNote: (text: string) => void;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [draftText, setDraftText] = useState('');
  const phases = orderedPhases(nodes);
  const kids = (pid: string) => nodes.filter((n) => n.parentId === pid);
  const minutes = (pid: string) => kids(pid).filter((n) => n.type === 'step').reduce((m, n) => m + (Number((n.data as StepData).minutes) || 0), 0);
  const total = Math.max(1, phases.reduce((m, p) => m + Math.max(minutes(p.id), 30), 0));
  const milestones = phases.flatMap((p) => kids(p.id).filter((n) => n.type === 'milestone').map((m) => ({ m, p })));
  const nextMs = milestones.find(({ p }) => (p.data as PhaseData).state !== 'done');
  const pend = [
    ...nodes.filter((n) => n.type === 'note').map((n) => ({ id: n.id, text: (n.data as NoteData).text, origin: (n.data as NoteData).label || 'Nota', phase: n.parentId })),
    ...nodes.filter((n) => n.type === 'checklist').flatMap((n) => (n.data as ChecklistData).items.filter((i) => !i.done).map((i) => ({ id: n.id, text: i.t, origin: (n.data as ChecklistData).title, phase: n.parentId }))),
  ];
  const phaseTitle = (id?: string) => (id ? String((nodes.find((n) => n.id === id)?.data as PhaseData | undefined)?.title ?? '') : 'Sem fase');
  const done = phases.filter((p) => (p.data as PhaseData).state === 'done').length;
  const lefts = phases.reduce<number[]>((a, _p, i) => [...a, i === 0 ? 0 : a[i - 1] + Math.max(minutes(phases[i - 1].id), 30)], []);

  return (
    <div className="view-pane">
      <div className="view-inner">
        <div className="sum-grid">
          <div className="card sum">
            <span className="mono t3">SAÚDE</span>
            {space.health ? <HealthTag health={space.health}> · <span className="mono">{space.pct ?? 0}%</span></HealthTag> : <span className="t2">Sem avaliação</span>}
            <Select className="sm" value={space.health ?? ''} label="Saúde do espaço" style={{ width: '100%' }}
              onChange={(v) => useTrama.getState().updateSpace(space.id, { health: (v || undefined) as Space['health'] })}
              options={[{ value: '', label: 'Sem avaliação' }, ...(['No prazo', 'Atenção', 'Crítico'] as const).map((h) => ({ value: h, label: h, icon: <span className="dot" style={{ width: 6, height: 6, borderRadius: 3, background: HEALTH[h].color }} /> }))]} />
          </div>
          <div className="card sum">
            <span className="mono t3">PRÓXIMO MARCO</span>
            {nextMs ? <><span style={{ fontWeight: 600 }}>{(nextMs.m.data as MilestoneData).title}</span><span className="mono t3">{(nextMs.m.data as MilestoneData).date}</span></> : <span className="t2">Nenhum marco pendente</span>}
          </div>
          <div className="card sum">
            <span className="mono t3">FASES</span>
            <span style={{ fontWeight: 600, fontSize: 20 }}>{done} de {phases.length}</span>
            <span className="mono t3">CONCLUÍDAS</span>
          </div>
          <div className="card sum">
            <span className="mono t3">PENDÊNCIAS</span>
            <span style={{ fontWeight: 600, fontSize: 20 }}>{pend.length}</span>
            <span className="mono t3">NOTAS E ITENS DE CHECKLIST</span>
          </div>
        </div>

        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="row" style={{ justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
            <span style={{ fontWeight: 600 }}>Fases</span>
            <span className="row t3" style={{ gap: 12, fontSize: 12 }}>
              {(Object.keys(STATE) as PhaseState[]).map((k) => <span key={k} className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: STATE_COLOR[k] }} />{STATE[k]}</span>)}
            </span>
          </div>
          {phases.length === 0 && <div className="t3" style={{ padding: 16 }}>Crie fases no mapa (F) ou peça para a IA montar.</div>}
          {phases.map((p) => {
            const d = p.data as PhaseData;
            const m = Math.max(minutes(p.id), 30);
            const left = (lefts[phases.indexOf(p)] / total) * 100;
            const steps = kids(p.id).filter((n) => n.type === 'step' || n.type === 'milestone' || n.type === 'decision');
            const isOpen = open[p.id] ?? d.state === 'active';
            return (
              <div key={p.id} className="gantt-row">
                <div className="gantt-line">
                  <button className="row gantt-name" onClick={() => setOpen((o) => ({ ...o, [p.id]: !isOpen }))}>
                    <Icon name={isOpen ? 'chev-d' : 'chev-r'} /><span className="ell" style={{ fontWeight: 500 }}>{d.title}</span>
                  </button>
                  <Select className="sm" value={d.state} label={`Situação da fase ${d.title}`} style={{ width: 130, fontSize: 12 }}
                    onChange={(v) => onUpdate(p.id, { state: v })}
                    options={(Object.keys(STATE) as PhaseState[]).map((k) => ({ value: k, label: STATE[k] }))} />
                  <input className="inline-edit mono" defaultValue={d.label} aria-label={`Prazo da fase ${d.title}`} style={{ width: 110, fontSize: 11 }}
                    onBlur={(e) => e.currentTarget.value !== d.label && onUpdate(p.id, { label: e.currentTarget.value.toUpperCase() })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }} />
                  <div className="gantt-track">
                    <span className="gantt-bar" style={{ left: `${left}%`, width: `${(m / total) * 100}%`, background: STATE_COLOR[d.state] }} title={`${minutes(p.id)} min`} />
                  </div>
                </div>
                {isOpen && steps.map((s) => {
                  const sd = s.data as StepData & MilestoneData;
                  const k = KIND[s.type as keyof typeof KIND];
                  return (
                    <button key={s.id} className="gantt-step" onClick={() => onPick(s.id)}>
                      <Icon name={k.icon} style={{ color: k.color }} />
                      <span className="ell">{s.type === 'step' ? `${sd.n} · ` : ''}{sd.title}</span>
                      <span className="mono t3">{s.type === 'step' ? `${sd.minutes} MIN` : s.type === 'milestone' ? sd.date : 'DECISÃO'}</span>
                      {s.type === 'step' ? <span className="row t2" style={{ gap: 6, fontSize: 12 }}><Avatar id={sd.owner} sm /><PersonName id={sd.owner} /></span> : <span />}
                      {s.type === 'step' ? <span className="row t2" style={{ gap: 6, fontSize: 12 }}><span className={`status-dot ${sd.status}`} />{STEP_STATUS[sd.status]}</span> : <span />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </section>

        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="row" style={{ justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
            <span style={{ fontWeight: 600 }}>Pendências vindas de notas e checklists</span>
            <form className="row" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); if (draftText.trim()) { onNewNote(draftText.trim()); setDraftText(''); } }}>
              <input className="field" value={draftText} onChange={(e) => setDraftText(e.target.value)} placeholder="Descreva a pendência" aria-label="Nova pendência" style={{ width: 260, height: 28 }} onKeyDown={(e) => e.stopPropagation()} />
              <button className="btn" disabled={!draftText.trim()}><Icon name="plus" />Nova pendência</button>
            </form>
          </div>
          {pend.length === 0 && <div className="t3" style={{ padding: 16, fontSize: 13 }}>Nenhuma pendência aberta.</div>}
          {pend.map((x, i) => (
            <button key={i} className="pend-row" onClick={() => onPick(x.id)}>
              <span className="ell">{x.text}</span><span className="t2 ell">{x.origin}</span><span className="t3 ell">{phaseTitle(x.phase)}</span>
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}

/* ---------- Modo Trilha ---------- */
export function TrilhaView({ space, nodes, onUpdate, onOpen, onMap }: {
  space: Space; nodes: TramaNode[]; onUpdate: (id: string, patch: Record<string, unknown>) => void; onOpen: (ref: string, stepId: string) => void; onMap: () => void;
}) {
  const steps = useMemo(() => orderedSteps(nodes), [nodes]);
  const [cur, setCur] = useState(() => Math.max(0, steps.findIndex((s) => !(s.data as StepData).done)));
  const [editing, setEditing] = useState(false);
  const i = Math.min(cur, Math.max(0, steps.length - 1));
  const step = steps[i];
  const d = step?.data as StepData | undefined;
  const doneN = steps.filter((s) => (s.data as StepData).done).length;
  const total = steps.reduce((m, s) => m + (Number((s.data as StepData).minutes) || 0), 0);
  const checklists = step ? nodes.filter((n) => n.type === 'checklist' && n.parentId === step.parentId) : [];

  if (!step || !d) {
    return (
      <div className="view-pane"><div className="view-inner" style={{ alignItems: 'center', justifyContent: 'center', display: 'flex', minHeight: 300 }}>
        <div className="t2" style={{ textAlign: 'center' }}>Esta trilha ainda não tem etapas.<br />Crie etapas no mapa ou peça para a IA montar a trilha.<div style={{ marginTop: 12 }}><button className="btn p" onClick={onMap}>Ir para o mapa</button></div></div>
      </div></div>
    );
  }

  return (
    <div className="view-pane trail">
      <aside className="trail-side">
        <div className="mono t3">TRILHA · {space.name.toUpperCase()}</div>
        <div className="mono t3" style={{ marginTop: 6 }}>{doneN} DE {steps.length} CONCLUÍDAS · {total} MIN NO TOTAL</div>
        <div style={{ height: 4, borderRadius: 999, background: 'var(--surface-2)', margin: '10px 0 12px', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${(doneN / steps.length) * 100}%`, background: 'var(--ok)' }} />
        </div>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2, overflow: 'auto' }}>
          {steps.map((s, k) => {
            const sd = s.data as StepData;
            return (
              <li key={s.id}>
                <button className={`trail-item ${k === i ? 'on' : ''}`} onClick={() => { setCur(k); setEditing(false); }}>
                  <span className={`trail-num ${sd.done ? 'done' : ''}`}>{sd.done ? <Icon name="ok" size={12} /> : k + 1}</span>
                  <span className="ell" style={{ flex: 1, textAlign: 'left' }}>{sd.title}</span>
                  <span className="mono t3">{sd.minutes}M</span>
                </button>
              </li>
            );
          })}
        </ol>
      </aside>
      <main className="trail-main">
        <div className="trail-card card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="mono t3">ETAPA {i + 1} DE {steps.length} · {d.minutes} MIN</span>
            <button className="btn g" onClick={() => setEditing(!editing)}>{editing ? 'Ver conteúdo' : 'Editar conteúdo'}</button>
          </div>
          <h2 className="h2" style={{ margin: '6px 0 14px', fontSize: 22, lineHeight: '30px' }}>{d.title}</h2>
          {editing ? (
            <textarea className="field" key={step.id} defaultValue={d.body ?? ''} rows={18} aria-label="Conteúdo da etapa" placeholder="Escreva o conteúdo da etapa (Markdown)"
              onKeyDown={(e) => e.stopPropagation()} onBlur={(e) => e.currentTarget.value !== (d.body ?? '') && onUpdate(step.id, { body: e.currentTarget.value })} />
          ) : d.body ? <Markdown text={d.body} /> : <div className="t3">Esta etapa ainda não tem conteúdo. Use “Editar conteúdo” ou peça para a IA escrever.</div>}
          {d.attachments.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className="mono t3" style={{ marginBottom: 6 }}>MATERIAIS</div>
              <div className="row" style={{ gap: 6 }}>
                {d.attachments.map((a, k) => (
                  <button key={k} className="chipm" disabled={!a.ref} onClick={() => a.ref && onOpen(a.ref, step.id)} style={{ cursor: a.ref ? 'pointer' : 'default' }}>
                    <Icon name={a.kind === 'image' ? 'img' : a.kind === 'checklist' ? 'check' : a.kind} size={13} />{a.title}<span className="mono t3">{a.meta}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {checklists.map((c) => {
            const cd = c.data as ChecklistData;
            return (
              <div key={c.id} style={{ marginTop: 16 }}>
                <div className="mono t3" style={{ marginBottom: 6 }}>VERIFICAÇÃO · {cd.title.toUpperCase()}</div>
                {cd.items.map((it, k) => (
                  <button key={k} className="row trail-chk" onClick={() => onUpdate(c.id, { items: cd.items.map((x, j) => (j === k ? { ...x, done: !x.done } : x)) })}>
                    <span className={`chk ${it.done ? 'on' : ''}`}>{it.done && <Icon name="ok" size={12} />}</span>{it.t}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <div className="row" style={{ justifyContent: 'space-between', maxWidth: 760, width: '100%', margin: '0 auto' }}>
          <button className="btn" disabled={i === 0} onClick={() => setCur(i - 1)}><Icon name="chev-r" style={{ transform: 'scaleX(-1)' }} />Voltar</button>
          <button className="btn p" onClick={() => {
            onUpdate(step.id, { done: !d.done, ...(d.done ? {} : { status: 'ok' }) });
            if (!d.done && i < steps.length - 1) setCur(i + 1);
          }}>{d.done ? 'Marcar como não concluída' : i === steps.length - 1 ? 'Concluir trilha' : 'Concluir e seguir'}</button>
        </div>
      </main>
    </div>
  );
}
