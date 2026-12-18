import { useState } from 'react';
import { useTrama } from '../data/store';
import { PageHeader, Shell } from '../components/Shell';
import { Avatar, Icon } from '../components/ui';
import { canManageTeam, hashPin, pinSupported, roleOf, useMyRole } from '../data/account';
import { ROLE_HINT, ROLE_LABEL, type Role, type StepData } from '../data/types';

/**
 * Pessoas e equipe: quem aparece como responsável nas etapas, o papel de cada uma (Dono, Admin,
 * Editor, Leitor) e o PIN de entrada. Fica tudo neste computador, sem servidor.
 */
export default function Pessoas() {
  const people = useTrama((s) => s.people);
  const me = useTrama((s) => s.me);
  const owner = useTrama((s) => s.owner ?? s.me);
  const boards = useTrama((s) => s.boards);
  const spaces = useTrama((s) => s.spaces);
  const addPerson = useTrama((s) => s.addPerson);
  const updatePerson = useTrama((s) => s.updatePerson);
  const removePerson = useTrama((s) => s.removePerson);
  const myRole = useMyRole();
  const manage = canManageTeam(myRole);
  const [name, setName] = useState('');
  const [pinFor, setPinFor] = useState<string | null>(null);
  const [pin, setPin] = useState('');

  const load = (id: string) => {
    let steps = 0;
    const where = new Set<string>();
    for (const s of spaces) {
      const own = (boards[s.id]?.nodes ?? []).filter((n) => n.type === 'step' && (n.data as StepData).owner === id).length;
      if (own) { steps += own; where.add(s.name); }
    }
    const ownerOf = spaces.filter((s) => s.owner === id).length;
    return { steps, where: [...where], owner: ownerOf };
  };
  const savePin = async (id: string) => { if (pin.length >= 4) updatePerson(id, { pin: await hashPin(pin) }); setPinFor(null); setPin(''); };

  return (
    <Shell>
      <PageHeader title="Pessoas e equipe" actions={manage && (
        <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (name.trim()) { const id = addPerson(name.trim()); updatePerson(id, { role: 'editor' }); setName(''); } }}>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da pessoa" aria-label="Nome da pessoa" style={{ width: 220 }} />
          <button className="btn p" disabled={!name.trim()}><Icon name="plus" />Adicionar</button>
        </form>
      )} />
      <div style={{ padding: '0 32px 24px', overflow: 'auto' }}>
        <div className="team-roles">
          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <span key={r} className={`role-chip r-${r}`}><b>{ROLE_LABEL[r]}</b> {ROLE_HINT[r]}</span>)}
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          {Object.entries(people).map(([id, p]) => {
            const l = load(id);
            const role = roleOf(id);
            const isOwner = id === owner;
            const canEditThis = manage && !isOwner && !(myRole === 'admin' && role === 'admin' && id !== me);
            return (
              <div key={id} className="person-row team">
                <Avatar id={id} />
                <input className="inline-edit" defaultValue={p.name} aria-label={`Nome de ${p.name}`} disabled={!manage && id !== me}
                  onBlur={(e) => e.currentTarget.value.trim() && updatePerson(id, { name: e.currentTarget.value.trim() })}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                <span className="mono t3">{id === me ? 'VOCÊ' : ''}</span>
                {isOwner || !canEditThis
                  ? <span className={`role-chip r-${role}`} title={ROLE_HINT[role]}><b>{ROLE_LABEL[role]}</b></span>
                  : <select className="field sm" value={role} aria-label={`Papel de ${p.name}`} onChange={(e) => updatePerson(id, { role: e.target.value as Role })}>
                    {(['admin', 'editor', 'leitor'] as Role[]).filter((r) => myRole === 'dono' || r !== 'admin' || role === 'admin').map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>}
                <span className="row" style={{ gap: 6 }}>
                  {pinFor === id ? (
                    <form className="row" style={{ gap: 4 }} onSubmit={(e) => { e.preventDefault(); savePin(id); }}>
                      <input className="field sm" type="password" inputMode="numeric" autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="4 a 8 números" aria-label="Novo PIN" style={{ width: 110 }} />
                      <button className="btn sm" disabled={pin.length < 4}>Salvar</button>
                    </form>
                  ) : (
                    <>
                      <span className="t3" style={{ fontSize: 12 }}>{p.pin ? 'PIN ativo' : 'Sem PIN'}</span>
                      {id === me && pinSupported() && <button className="btn g sm" onClick={() => { setPinFor(id); setPin(''); }}>{p.pin ? 'Trocar' : 'Criar PIN'}</button>}
                      {p.pin && (id === me || canEditThis) && <button className="btn g sm" onClick={() => updatePerson(id, { pin: undefined })}>Tirar</button>}
                    </>
                  )}
                </span>
                <span className="t2 ell" style={{ fontSize: 13 }}>{l.steps} {l.steps === 1 ? 'etapa' : 'etapas'}{l.owner ? ` · dona de ${l.owner} ${l.owner === 1 ? 'espaço' : 'espaços'}` : ''}{l.where.length ? ` · ${l.where.join(', ')}` : ''}</span>
                <button className="btn g i" aria-label={`Remover ${p.name}`} disabled={id === me || isOwner || !canEditThis} title={isOwner ? 'O dono não pode ser removido' : id === me ? 'Você não pode se remover' : 'Remover'} onClick={() => removePerson(id)}><Icon name="x" /></button>
              </div>
            );
          })}
        </div>
        <p className="t3" style={{ fontSize: 12, marginTop: 12 }}>A equipe e os papéis ficam só neste computador. Para entrar como outra pessoa, use <b>Sair</b> na barra lateral.</p>
      </div>
    </Shell>
  );
}
