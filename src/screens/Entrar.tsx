/**
 * Tela de entrada (sem servidor): escolhe quem está usando o trama neste computador.
 * Na primeira vez cria a conta do dono, com acesso total. O PIN é opcional e fica embaralhado.
 */
import { useEffect, useRef, useState } from 'react';
import { config, marcaPadrao } from '../config';
import { TramaLogo } from '../components/TramaLogo';
import { palco, tirarCarga, useVisivel } from '../components/Abertura';
import { BrandLogo } from '../components/Brand';
import { GradienteChao } from '../components/agentes/GradienteChao';
import { Avatar, Icon } from '../components/ui';
import { useTrama } from '../data/store';
import { checkPin, hashPin, pinSupported } from '../data/account';
import { desktop, type SsoConfig, type SsoProvedor } from '../platform';
import { pessoaDaEmpresa } from '../data/sso';
import { BotaoEmpresa } from '../components/BotaoEmpresa';
import { usePlano } from '../data/plano';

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
  const [ssoCru, setSso] = useState<SsoConfig | null>(null);
  // 0.41: no Grátis só o dono entra; a equipe (PIN de outras pessoas e login da empresa) é do Pro.
  const plano = usePlano();
  const equipe = plano.semLimite || plano.plano.equipe;
  const sso = equipe ? ssoCru : null;
  // Até saber se o login da empresa é exigido, a lista não aparece (nunca abre por engano).
  const [cfgPronta, setCfgPronta] = useState(!desktop?.sso);
  const [soDono, setSoDono] = useState(false);
  const montado = useRef(true);
  const emCurso = useRef(false);
  useEffect(() => {
    montado.current = true;
    desktop?.sso?.config().then(setSso)
      .catch(() => setSso({ provedor: '', clientId: '', dominios: [], papelPadrao: 'leitor', gruposAdmin: [], gruposEditor: [], obrigatorio: true, quebrado: true }))
      .finally(() => setCfgPronta(true));
    // Saiu da tela (entrou com o PIN, por exemplo): o login que ficou aberto no navegador é cancelado.
    return () => { montado.current = false; if (emCurso.current) desktop?.sso?.cancelar().catch(() => {}); };
  }, []);
  const entrarEmpresa = async () => {
    if (emCurso.current) return;
    emCurso.current = true; setBusy(true); setErr('');
    try {
      const r = await desktop!.sso.entrar();
      if (montado.current) signIn(pessoaDaEmpresa(r));
    } catch (e) {
      const m = String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
      if (montado.current && !/Login cancelado/.test(m)) setErr(m);
    }
    emCurso.current = false;
    if (montado.current) setBusy(false);
  };
  const cancelarEmpresa = () => { desktop?.sso?.cancelar().catch(() => {}); };
  const ids = Object.keys(people).filter((id) => equipe || id === ownerId).sort((a, b) => (a === ownerId ? -1 : b === ownerId ? 1 : people[a].name.localeCompare(people[b].name)));

  const enter = async (id: string) => {
    const p = people[id];
    // Quem entrou pela conta da empresa só entra por ela (o dono deste computador pode sempre usar o PIN).
    if (busy) return;
    if (sso?.provedor && p?.sso && id !== ownerId) { entrarEmpresa(); return; }
    if (sso?.obrigatorio && id !== ownerId) return;
    if (sso?.obrigatorio && id === ownerId && !p?.pin) { setErr('Com o login da empresa exigido, o dono precisa de PIN. Para desligar, apague o arquivo login-empresa.json na pasta de dados do trama.'); return; }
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
  // A entrada começa quando a janela já está visível (no app instalado ela aparece só depois da primeira pintura).
  const visivel = useVisivel();
  const [pronto, setPronto] = useState(() => !marcaPadrao || calmo || palco.visto);
  const nomeRef = useRef<HTMLInputElement>(null);
  useEffect(() => { palco.visto = true; }, []);
  useEffect(() => { if (visivel) tirarCarga(); }, [visivel]);
  // O campo só recebe o foco quando já está na tela.
  useEffect(() => { if (pronto) nomeRef.current?.focus({ preventScroll: true }); }, [pronto]);
  useEffect(() => {
    if (pronto || !visivel) return;
    const t = window.setTimeout(() => setPronto(true), 1300);
    return () => window.clearTimeout(t);
  }, [pronto, visivel]);
  const um = ids.length === 1 ? ids[0] : null;

  return (
    <div className={`login${marcaPadrao ? ' palco' : ''}${pronto ? ' pronto' : ''}`}>
      {marcaPadrao && <GradienteChao className="login-chao" />}
      {marcaPadrao && <div className="login-marca">{visivel || pronto ? <TramaLogo anim="intro" height={76} /> : <span style={{ display: 'block', height: 76 }} />}</div>}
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
            {sso?.provedor && (
              <div className="login-sso">
                <BotaoEmpresa p={sso.provedor as SsoProvedor} onClick={entrarEmpresa} busy={busy} />
                {busy && <small>Entre pela página que abriu no navegador e volte aqui. <button className="login-dono" style={{ margin: 0 }} onClick={cancelarEmpresa}>Cancelar</button></small>}
              </div>
            )}
            {sso?.provedor && !sso.obrigatorio && ids.length > 0 && <div className="login-ou">ou</div>}
            {!um && !(sso?.obrigatorio && !soDono) && <p className="login-q">Quem está entrando?</p>}
            {sso?.quebrado && <div className="login-err" role="alert">A configuração do login da empresa está ilegível. Só o dono entra, com o PIN.</div>}
            {cfgPronta && <div className="login-quem">
              {ids.filter((id) => !(sso?.obrigatorio) || (soDono && id === ownerId)).map((id, i) => (
                <div key={id} className={`login-p${pick === id ? ' on' : ''}`} style={{ '--i': i } as React.CSSProperties}>
                  <button className="login-pb" disabled={busy && pick !== id} onClick={() => enter(id)} aria-label={`Entrar como ${people[id].name}`}>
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
            </div>}
            {sso?.obrigatorio && !soDono && <button className="login-dono" onClick={() => { setSoDono(true); setPick(null); }}>Sou o dono deste computador</button>}
            {err && <div className="login-err" role="alert">{err}</div>}
          </>
        )}
      </div></div>
    </div>
  );
}

