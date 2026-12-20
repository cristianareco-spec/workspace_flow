/**
 * Tela de entrada (sem servidor): escolhe quem está usando o trama neste computador.
 * Na primeira vez cria a conta do dono, com acesso total. O PIN é opcional e fica embaralhado.
 */
import { useEffect, useRef, useState } from 'react';
import { config, marcaPadrao } from '../config';
import { TramaLogo } from '../components/TramaLogo';
import { palco } from '../components/Abertura';
import { BrandLogo } from '../components/Brand';
import { Avatar, Icon } from '../components/ui';
import { useTrama } from '../data/store';
import { checkPin, hashPin, pinSupported } from '../data/account';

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

  // Com a marca do trama, a entrada é o próprio palco da abertura: o logo entra no meio da tela
  // e só depois abre espaço para o resto. Quem sai e volta não espera a animação de novo.
  const calmo = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [pronto, setPronto] = useState(() => !marcaPadrao || calmo || performance.now() - CARGA > 1300);
  const nomeRef = useRef<HTMLInputElement>(null);
  useEffect(() => { palco.visto = true; }, []);
  // O campo só recebe o foco quando já está na tela.
  useEffect(() => { if (pronto) nomeRef.current?.focus({ preventScroll: true }); }, [pronto]);
  useEffect(() => {
    if (pronto) return;
    const t = window.setTimeout(() => setPronto(true), Math.max(0, 1300 - (performance.now() - CARGA)));
    return () => window.clearTimeout(t);
  }, [pronto]);
  const um = ids.length === 1 ? ids[0] : null;

  return (
    <div className={`login${marcaPadrao ? ' palco' : ''}${pronto ? ' pronto' : ''}`}>
      {marcaPadrao && <div className="login-marca"><TramaLogo anim="intro" height={76} /></div>}
      <div className="login-abre"><div className="login-corpo">
        {!marcaPadrao && <BrandLogo size={64} />}
        {first ? (
          <div className="login-novo">
            <h1>Como você quer ser chamado?</h1>
            <label className="login-f"><span>Seu nome</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} ref={nomeRef} placeholder="Como você quer ser chamado" /></label>
            {pinSupported() && <label className="login-f"><span>PIN para abrir o app (opcional)</span><input className="field" type="password" inputMode="numeric" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="4 a 8 números" /></label>}
            <button className="btn p login-ir" disabled={busy || (newPin.length > 0 && newPin.length < 4)} onClick={createOwner} aria-label="Criar conta do dono e entrar">Começar<Icon name="chev-r" /></button>
          </div>
        ) : (
          <>
            {!marcaPadrao && <h1>{`Entrar no ${config.name}`}</h1>}
            {!um && <p className="login-q">Quem está entrando?</p>}
            <div className="login-quem">
              {ids.map((id, i) => (
                <div key={id} className={`login-p${pick === id ? ' on' : ''}`} style={{ '--i': i } as React.CSSProperties}>
                  <button className="login-pb" onClick={() => enter(id)} aria-label={`Entrar como ${people[id].name}`}>
                    <Avatar id={id} style={{ width: um ? 72 : 60, height: um ? 72 : 60, fontSize: um ? 22 : 19 }} />
                    <b className="ell">{people[id].name}</b>
                    {people[id].pin ? <small><Icon name="lock" size={11} />PIN</small> : um ? <small className="login-entrar">Entrar<Icon name="chev-r" size={12} /></small> : null}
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
            {err && <div className="login-err" role="alert">{err}</div>}
          </>
        )}
      </div></div>
    </div>
  );
}

/** Momento em que o app carregou: a animação de abertura só conta a partir daqui. */
const CARGA = performance.now();
