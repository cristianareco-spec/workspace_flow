import { useEffect, useMemo, useState } from 'react';
import { desktop } from '../platform';
import { Link } from 'react-router-dom';
import { usePerfil } from '../data/perfil';
import { useTrama } from '../data/store';
import { PageHeader, Shell } from '../components/Shell';
import { Avatar, Icon } from '../components/ui';
import { canManageTeam, hashPin, pinSupported, roleOf, useEspacosVisiveis, useMyRole } from '../data/account';
import { ROLE_HINT, ROLE_LABEL, type Role, type StepData } from '../data/types';
import { usePlano } from '../data/plano';
import { NoveloAvatar } from '../components/NoveloAvatar';
import { TextoAnimado } from '../components/MarcaMotion';
import { OFICIOS, oficio } from '../data/novelos';

/**
 * Pessoas e equipe: quem aparece como responsável nas etapas, o papel de cada uma (Dono, Admin,
 * Editor, Leitor) e o PIN de entrada. Fica tudo neste computador, sem servidor.
 */
export default function Pessoas() {
  const people = useTrama((s) => s.people);
  const me = useTrama((s) => s.me);
  // Com o login da empresa exigido, o PIN do dono é a saída de emergência: não pode ser tirado.
  const [exigido, setExigido] = useState(false);
  useEffect(() => { desktop?.sso?.config().then((c) => setExigido(!!c?.obrigatorio)).catch(() => setExigido(true)); }, []);
  const owner = useTrama((s) => s.owner ?? s.me);
  const boards = useTrama((s) => s.boards);
  const spaces = useEspacosVisiveis();
  const addPerson = useTrama((s) => s.addPerson);
  const updatePerson = useTrama((s) => s.updatePerson);
  const removePerson = useTrama((s) => s.removePerson);
  const myRole = useMyRole();
  const manage = canManageTeam(myRole);
  const [name, setName] = useState('');
  const [pinFor, setPinFor] = useState<string | null>(null);
  // 0.41: no Grátis só você entra; as outras pessoas são responsáveis nos cards (sem papel nem PIN).
  const plano = usePlano();
  const equipe = plano.semLimite || plano.plano.equipe;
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
      <div className="pes-pg">
        {manage && <Gestor />}
        <section className="pes-sec" aria-label="Acesso">
          {!equipe && <div className="pes-plano" role="note"><NoveloAvatar a={(oficio('corretor') ?? OFICIOS[0]).avatar} tam={34} humor="esperando" quieto /><TextoAnimado texto="No Grátis, só você entra no app. As outras pessoas aparecem como responsáveis nos cards. Papéis, PIN e login da empresa para a equipe são do Pro." /><Link className="btn sm" to="/ajustes?secao=plano">Ver os planos</Link></div>}
          <div className="pes-sec-h"><b>Acesso</b><span className="t3">Quem entra neste computador e o que cada pessoa pode fazer.</span></div>
          <div className="card pes-lista" role="table" aria-label="Equipe">
            <div className="pes-row pes-cab" role="row">
              <span role="columnheader" aria-label="Foto" /><span role="columnheader">Pessoa</span><span role="columnheader">Papel</span><span role="columnheader">Entrada</span><span role="columnheader">No trabalho</span><span role="columnheader" aria-label="Remover" />
            </div>
            {Object.entries(people).map(([id, p]) => {
              const l = load(id);
              const role = roleOf(id);
              const isOwner = id === owner;
              const canEditThis = manage && !isOwner && !(myRole === 'admin' && role === 'admin' && id !== me);
              const daEquipe = equipe || id === me || isOwner;
              return (
                <div key={id} className="pes-row" role="row">
                  <Avatar id={id} />
                  <span className="pes-nome" role="cell">
                    <input className="inline-edit" defaultValue={p.name} aria-label={`Nome de ${p.name}`} disabled={!manage && id !== me}
                      onBlur={(e) => e.currentTarget.value.trim() && updatePerson(id, { name: e.currentTarget.value.trim() })}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                    {id === me && <span className="pes-voce">você</span>}
                  </span>
                  <span className="pes-papel" role="cell">
                    {!daEquipe ? <span className="role-chip r-resp"><b>Responsável</b></span> : isOwner || !canEditThis
                      ? <span className={`role-chip r-${role}`}><b>{ROLE_LABEL[role]}</b></span>
                      : <select className="field sm" value={role} aria-label={`Papel de ${p.name}`} onChange={(e) => updatePerson(id, { role: e.target.value as Role })}>
                        {(['admin', 'editor', 'leitor'] as Role[]).filter((r) => myRole === 'dono' || r !== 'admin' || role === 'admin').map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                      </select>}
                    <small className="t3 ell" title={daEquipe ? ROLE_HINT[role] : 'Aparece nos cards. Não entra no app.'}>{daEquipe ? ROLE_HINT[role] : 'Aparece nos cards. Não entra no app.'}</small>
                  </span>
                  <span className="pes-pin" role="cell">
                    {pinFor === id ? (
                      <form className="row" style={{ gap: 4 }} onSubmit={(e) => { e.preventDefault(); savePin(id); }}>
                        <input className="field sm" type="password" inputMode="numeric" autoFocus value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="4 a 8 números" aria-label="Novo PIN" style={{ width: 110 }} />
                        <button className="btn sm" disabled={pin.length < 4}>Salvar</button>
                      </form>
                    ) : (
                      <>
                        <span className={`pes-pin-st${p.pin && daEquipe ? ' on' : ''}`}>{!daEquipe ? 'Não entra' : p.pin ? 'PIN ativo' : 'Sem PIN'}</span>
                        {id === me && pinSupported() && <button className="btn g sm" onClick={() => { setPinFor(id); setPin(''); }}>{p.pin ? 'Trocar' : 'Criar PIN'}</button>}
                        {p.pin && (id === me || canEditThis) && !(exigido && isOwner) && <button className="btn g sm" onClick={() => updatePerson(id, { pin: undefined })}>Tirar</button>}
                      </>
                    )}
                  </span>
                  <span className="pes-trab t2 ell" role="cell" title={l.where.join(', ')}>{l.steps} {l.steps === 1 ? 'etapa' : 'etapas'}{l.owner ? ` · dona de ${l.owner} ${l.owner === 1 ? 'espaço' : 'espaços'}` : ''}{l.where.length ? ` · ${l.where.join(', ')}` : ''}</span>
                  <button className="btn g i" aria-label={`Remover ${p.name}`} disabled={id === me || isOwner || !canEditThis} title={isOwner ? 'O dono não pode ser removido' : id === me ? 'Você não pode se remover' : 'Remover'} onClick={() => removePerson(id)}><Icon name="x" /></button>
                </div>
              );
            })}
          </div>
          <p className="pes-nota t3">A equipe e os papéis ficam só neste computador. Para entrar como outra pessoa, use <b>Sair</b> na barra lateral.</p>
        </section>
        <section className="pes-sec" aria-label="Papéis">
          <div className="pes-sec-h"><b>Papéis</b><span className="t3">O que cada um pode fazer no trama.</span></div>
          <div className="pes-papeis">
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
              <div key={r} className="card pes-papel-c"><span className={`role-chip r-${r}`}><b>{ROLE_LABEL[r]}</b></span><p>{ROLE_HINT[r]}</p></div>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  );
}

/**
 * Visão do gestor: todo o time numa tela, com o que cada pessoa tem em mãos e onde.
 * Só Dono e Admins veem. Os números são contados dos quadros guardados neste computador.
 */
function Gestor() {
  const planoG = usePlano();
  const equipeG = planoG.semLimite || planoG.plano.equipe;
  const donoG = useTrama((s) => s.owner ?? s.me);
  const people = useTrama((s) => s.people);
  const boards = useTrama((s) => s.boards);
  const activity = useTrama((s) => s.activity);
  const spaces = useEspacosVisiveis();
  const abrir = usePerfil((s) => s.abrir);
  const linhas = useMemo(() => Object.entries(people).map(([id, p]) => {
    const onde = spaces.filter((s) => !s.arquivado).map((s) => {
      const etapas = (boards[s.id]?.nodes ?? []).filter((n) => n.type === 'step' && (n.data as StepData).owner === id);
      return { s, dono: s.owner === id, total: etapas.length, prontas: etapas.filter((n) => (n.data as StepData).status === 'ok').length };
    }).filter((x) => x.dono || x.total);
    const total = onde.reduce((a, x) => a + x.total, 0), prontas = onde.reduce((a, x) => a + x.prontas, 0);
    return { id, p, onde, total, prontas, ultimo: activity.find((a) => a.who === id) };
  }).sort((a, b) => (b.total - b.prontas) - (a.total - a.prontas)), [people, boards, activity, spaces]);
  const aberto = linhas.reduce((a, l) => a + l.total - l.prontas, 0);
  return (
    <section className="gestor" aria-label="Visão do gestor">
      <div className="gestor-h">
        <b>Visão do gestor</b>
        <span className="mono t3">{linhas.length} {linhas.length === 1 ? 'PESSOA' : 'PESSOAS'} · {aberto} {aberto === 1 ? 'ETAPA EM ABERTO' : 'ETAPAS EM ABERTO'}</span>
      </div>
      <div className="gestor-grade">
        {linhas.map(({ id, p, onde, total, prontas, ultimo }) => (
          <article key={id} className="card gestor-c">
            <button className="gestor-quem" onClick={(e) => abrir(id, e.currentTarget)} title={`Abrir o perfil de ${p.name}`}>
              <Avatar id={id} />
              <span className="ell"><b>{p.name}</b><small>{p.cargo || (equipeG || id === donoG ? ROLE_LABEL[roleOf(id)] : 'Responsável')}</small></span>
            </button>
            <div className="gestor-prog" title={total ? `${prontas} de ${total} etapas prontas` : 'Sem etapas'}>
              <i><i style={{ width: total ? `${(prontas / total) * 100}%` : 0 }} /></i>
              <span className="mono t3">{total ? `${prontas}/${total}` : 'SEM ETAPAS'}</span>
            </div>
            <div className="gestor-esp">
              {onde.slice(0, 4).map(({ s, dono, total: t2, prontas: ok }) => (
                <Link key={s.id} to={`/espacos/${s.id}`} title={`Abrir ${s.name}`}>
                  <span className="ell">{s.name}</span>
                  <small>{t2 ? `${ok}/${t2}` : dono ? 'dono' : ''}</small>
                </Link>
              ))}
              {onde.length > 4 && <small className="t3">mais {onde.length - 4}</small>}
              {onde.length === 0 && <small className="t3">Ainda sem espaço ou etapa.</small>}
            </div>
            {ultimo && <p className="gestor-ult"><span className="t2">{ultimo.what}</span> <b>{ultimo.obj}</b><span className="mono t3"> · {ultimo.when}</span></p>}
          </article>
        ))}
      </div>
    </section>
  );
}
