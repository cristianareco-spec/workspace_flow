import { useState } from 'react';
import { useTrama } from '../data/store';
import { PageHeader, Shell } from '../components/Shell';
import { Avatar, Icon } from '../components/ui';
import type { StepData } from '../data/types';

/** Pessoas que aparecem como responsáveis nas etapas. Ficam só neste computador. */
export default function Pessoas() {
  const people = useTrama((s) => s.people);
  const me = useTrama((s) => s.me);
  const boards = useTrama((s) => s.boards);
  const spaces = useTrama((s) => s.spaces);
  const addPerson = useTrama((s) => s.addPerson);
  const updatePerson = useTrama((s) => s.updatePerson);
  const removePerson = useTrama((s) => s.removePerson);
  const [name, setName] = useState('');

  const load = (id: string) => {
    let steps = 0;
    const where = new Set<string>();
    for (const s of spaces) {
      const own = (boards[s.id]?.nodes ?? []).filter((n) => n.type === 'step' && (n.data as StepData).owner === id).length;
      if (own) { steps += own; where.add(s.name); }
    }
    const owner = spaces.filter((s) => s.owner === id).length;
    return { steps, where: [...where], owner };
  };

  return (
    <Shell>
      <PageHeader title="Pessoas" actions={
        <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (name.trim()) { addPerson(name.trim()); setName(''); } }}>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da pessoa" aria-label="Nome da pessoa" style={{ width: 220 }} />
          <button className="btn p" disabled={!name.trim()}><Icon name="plus" />Adicionar</button>
        </form>
      } />
      <div style={{ padding: '0 32px 24px', overflow: 'auto' }}>
        <div className="card" style={{ overflow: 'hidden' }}>
          {Object.entries(people).map(([id, p]) => {
            const l = load(id);
            return (
              <div key={id} className="person-row">
                <Avatar id={id} />
                <input className="inline-edit" defaultValue={p.name} aria-label={`Nome de ${p.name}`}
                  onBlur={(e) => e.currentTarget.value.trim() && updatePerson(id, { name: e.currentTarget.value.trim() })}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                <span className="mono t3">{id}{id === me ? ' · VOCÊ' : ''}</span>
                <span className="t2" style={{ fontSize: 13 }}>{l.steps} {l.steps === 1 ? 'etapa' : 'etapas'}{l.owner ? ` · dona de ${l.owner} ${l.owner === 1 ? 'espaço' : 'espaços'}` : ''}</span>
                <span className="t3 ell" style={{ fontSize: 13 }}>{l.where.join(', ')}</span>
                <button className="btn g i" aria-label={`Remover ${p.name}`} disabled={id === me} title={id === me ? 'Você não pode se remover' : 'Remover'} onClick={() => removePerson(id)}><Icon name="x" /></button>
              </div>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}
