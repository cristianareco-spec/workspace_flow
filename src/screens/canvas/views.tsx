import { useMemo, useState } from 'react';
import { Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { Markdown } from '../../components/Markdown';
import { type ChecklistData, type Space, type StepData, type TramaNode } from '../../data/types';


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

export { Cronograma } from './Cronograma';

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
          <Titulo n={2} grande tom={d.done ? 'ok' : 'neutro'} icone={d.done ? 'ok' : 'step'}>{d.title}</Titulo>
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
