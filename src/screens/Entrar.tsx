/**
 * Tela de entrada (sem servidor): escolhe quem está usando o Trama neste computador.
 * Na primeira vez cria a conta do dono, com acesso total. O PIN é opcional e fica embaralhado.
 */
import { useState } from 'react';
import { config } from '../config';
import { BrandLogo } from '../components/Brand';
import { Avatar, Icon } from '../components/ui';
import { useTrama } from '../data/store';
import { checkPin, hashPin, pinSupported, roleOf } from '../data/account';
import { ROLE_LABEL } from '../data/types';

export default function Entrar() {
  const people = useTrama((s) => s.people);
  const me = useTrama((s) => s.me);
  const owner = useTrama((s) => s.owner);
  const welcomed = useTrama((s) => s.welcomed);
  const signIn = useTrama((s) => s.signIn);
  const updatePerson = useTrama((s) => s.updatePerson);
  const first = !welcomed && !owner;
  const ownerId = owner ?? me;
  const [pick, setPick] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [name, setName] = useState(people[ownerId]?.name ?? '');
  const [newPin, setNewPin] = useState('');
  const [busy, setBusy] = useState(false);
  const ids = Object.keys(people).sort((a, b) => (a === ownerId ? -1 : b === ownerId ? 1 : people[a].name.localeCompare(people[b].name)));

  const enter = async (id: string) => {
    const p = people[id];
    if (p?.pin && pick !== id) { setPick(id); setPin(''); setErr(''); return; }
    if (p?.pin) {
      setBusy(true);
      const ok = await checkPin(pin, p.pin).catch(() => false);
      setBusy(false);
      if (!ok) { setErr('PIN incorreto.'); setPin(''); return; }
    }
    signIn(id);
  };
  const createOwner = async () => {
    setBusy(true);
    const patch: Record<string, unknown> = { name: name.trim() || people[ownerId]?.name || 'Você', role: 'dono' };
    if (newPin && pinSupported()) patch.pin = await hashPin(newPin);
    updatePerson(ownerId, patch);
    setBusy(false);
    signIn(ownerId);
  };

  return (
    <div className="login">
      <div className="login-card">
        <BrandLogo size={64} />
        <h1>{first ? `Bem-vindo ao ${config.name}` : `Entrar no ${config.name}`}</h1>
        {first ? (
          <>
            <p className="t2">Esta é a <b>conta do dono</b>: acesso total a tudo, sem limites. Depois você adiciona a equipe em Pessoas.</p>
            <label className="login-f"><span>Seu nome</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Como você quer ser chamado" /></label>
            {pinSupported() && <label className="login-f"><span>PIN (opcional, 4 a 8 números)</span><input className="field" type="password" inputMode="numeric" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Deixe vazio para entrar direto" /></label>}
            <button className="btn p" disabled={busy || (newPin.length > 0 && newPin.length < 4)} onClick={createOwner}><Icon name="check" />Criar conta do dono e entrar</button>
          </>
        ) : (
          <>
            <p className="t2">Quem está usando o {config.name} neste computador?</p>
            <div className="login-people">
              {ids.map((id) => (
                <div key={id} className={`login-p${pick === id ? ' on' : ''}`}>
                  <button className="login-pb" onClick={() => enter(id)} aria-label={`Entrar como ${people[id].name}`}>
                    <Avatar id={id} style={{ width: 44, height: 44, fontSize: 15 }} />
                    <b className="ell">{people[id].name}</b>
                    <small>{ROLE_LABEL[roleOf(id)]}{people[id].pin ? ' · PIN' : ''}</small>
                  </button>
                  {pick === id && (
                    <form className="login-pin" onSubmit={(e) => { e.preventDefault(); enter(id); }}>
                      <input className="field" type="password" inputMode="numeric" autoFocus value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '').slice(0, 8)); setErr(''); }} placeholder="PIN" aria-label="PIN" />
                      <button className="btn p sm" disabled={busy || pin.length < 4}>Entrar</button>
                    </form>
                  )}
                </div>
              ))}
            </div>
            {err && <div className="login-err">{err}</div>}
          </>
        )}
        <p className="login-foot"><Icon name="lock" size={12} />Tudo fica neste computador, sem servidor. O PIN é guardado embaralhado, nunca em texto.</p>
      </div>
    </div>
  );
}
