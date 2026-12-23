import { useEffect, useState } from 'react';
import { desktop, type SsoConfig, type SsoProvedor } from '../platform';
import { useTrama } from '../data/store';
import { rebaixarSemPin } from '../data/sso';
import { BotaoEmpresa, LogoProvedor, PROVEDOR_SSO } from '../components/BotaoEmpresa';
import { Titulo } from '../components/Titulo';
import { ROLE_LABEL } from '../data/types';
import { fraseDoErro } from '../data/voz';

/** Erro na voz do trama (src/data/voz.ts): o que aconteceu e o próximo passo. */
const errText = (e: unknown) => fraseDoErro(e);
const VAZIO: SsoConfig = { provedor: '', clientId: '', locatario: '', emissor: '', dominios: [], papelPadrao: 'leitor', gruposAdmin: [], gruposEditor: [], obrigatorio: false, porta: 0 };

/** O que o TI precisa cadastrar em cada provedor. */
const PASSOS: Record<SsoProvedor, string[]> = {
  google: [
    'No Google Cloud da empresa: APIs e serviços → Credenciais → Criar ID do cliente OAuth → tipo "App para computador".',
    'Tela de consentimento como "Interno" (só contas do Workspace da empresa).',
    'Copie o ID do cliente e a chave secreta do cliente para cá.',
  ],
  microsoft: [
    'No Microsoft Entra: Registros de aplicativo → Novo registro → contas "somente deste diretório".',
    'Autenticação → Adicionar plataforma "Aplicativos móveis e de desktop" com o URI http://127.0.0.1/callback. Libere "fluxos de cliente público".',
    'Copie o ID do aplicativo (cliente) e o ID do diretório (locatário). Para papéis, crie funções de aplicativo e use os nomes abaixo.',
  ],
  keycloak: [
    'No realm da empresa: Clients → Create client, tipo OpenID Connect, "Client authentication" desligado (cliente público) e PKCE S256.',
    'Valid redirect URIs: http://127.0.0.1:PORTA/callback, com a porta escolhida abaixo.',
    'Para papéis, crie um mapper "Group Membership" (claim groups) ou use funções do realm, e informe os nomes abaixo.',
  ],
};

export function LoginEmpresa() {
  const me = useTrama((s) => s.me);
  const owner = useTrama((s) => s.owner);
  // Só o dono deste computador muda o login da empresa (um admin trocando o provedor poderia se passar por outros).
  const pode = me === (owner ?? me);
  const people = useTrama((s) => s.people);
  const [salvo, setSalvo] = useState<SsoConfig | null>(null);
  const [c, setC] = useState<SsoConfig>(VAZIO);
  const [segredo, setSegredo] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { desktop?.sso?.config().then((r) => { setSalvo(r); if (r) setC(r); }).catch(() => {}); }, []);

  const head = (
    <div>
      <Titulo n={2} grande icone="key">Login da empresa</Titulo>
      <p className="t2" style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: '20px' }}>A equipe entra no trama com a mesma conta que usa nos outros sistemas da empresa. Quem sai da empresa ou perde o acesso lá não entra mais aqui.</p>
    </div>
  );
  if (!desktop) return <section className="cfg-sec">{head}<div className="card cfg-card t2">Disponível no app de desktop.</div></section>;
  if (!pode) return <section className="cfg-sec">{head}<div className="card cfg-card t2">Só o dono deste computador muda o login da empresa.{salvo?.provedor ? ` Hoje: ${PROVEDOR_SSO[salvo.provedor as SsoProvedor].nome}.` : ''}</div></section>;

  const p = c.provedor as SsoProvedor | '';
  const set = (patch: Partial<SsoConfig>) => setC((x) => ({ ...x, ...patch }));
  const lista = (v: string) => v.split(/[\s,;]+/).filter(Boolean);
  const donoTemPin = !!people[owner ?? me]?.pin;
  const rodar = async (f: () => Promise<unknown>) => { setBusy(true); setMsg(''); try { await f(); } catch (e) { setMsg(errText(e)); } setBusy(false); };
  const porta = c.porta || (p === 'keycloak' ? 53682 : 0);
  const cfg = (): SsoConfig => ({ ...c, porta });

  return (
    <section className="cfg-sec">
      {head}

      <div className="card cfg-card">
        <span style={{ fontWeight: 600 }}>Onde a empresa guarda as contas</span>
        <div className="sso-prov" role="radiogroup" aria-label="Provedor de login">
          {(Object.keys(PROVEDOR_SSO) as SsoProvedor[]).map((k) => (
            <button key={k} role="radio" aria-checked={p === k} className={p === k ? 'on' : ''} onClick={() => set({ provedor: k })}>
              <LogoProvedor p={k} size={22} />{PROVEDOR_SSO[k].nome}
            </button>
          ))}
        </div>

        {p && (
          <>
            <ol className="t2" style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.6 }}>
              {PASSOS[p].map((t) => <li key={t}>{t.replace('PORTA', String(porta || 53682))}</li>)}
            </ol>
            <div className="kv">
              <span className="t3">Client ID</span>
              <input className="field" value={c.clientId} onChange={(e) => set({ clientId: e.target.value })} aria-label="Client ID" autoComplete="off" placeholder={p === 'google' ? '123…apps.googleusercontent.com' : p === 'microsoft' ? '00000000-0000-0000-0000-000000000000' : 'trama'} />
              {p === 'google' && <>
                <span className="t3">Client Secret</span>
                <input className="field" type="password" value={segredo} onChange={(e) => setSegredo(e.target.value)} aria-label="Client Secret do Google" autoComplete="off" placeholder={salvo?.temSegredo ? 'Guardado. Cole outro para trocar.' : 'GOCSPX-…'} />
              </>}
              {p === 'microsoft' && <>
                <span className="t3">Locatário</span>
                <input className="field" value={c.locatario ?? ''} onChange={(e) => set({ locatario: e.target.value })} aria-label="ID do locatário" autoComplete="off" placeholder="ID do diretório ou empresa.com.br" />
              </>}
              {p === 'keycloak' && <>
                <span className="t3">Endereço do realm</span>
                <input className="field" value={c.emissor ?? ''} onChange={(e) => set({ emissor: e.target.value })} aria-label="Endereço do realm" autoComplete="off" placeholder="https://login.empresa.com.br/realms/empresa" />
                <span className="t3">Porta de retorno</span>
                <input className="field" inputMode="numeric" value={porta || ''} onChange={(e) => set({ porta: Number(e.target.value.replace(/\D/g, '').slice(0, 5)) || 0 })} aria-label="Porta de retorno" style={{ maxWidth: 120 }} />
              </>}
              <span className="t3">Domínios liberados</span>
              <input className="field" value={c.dominios.join(', ')} onChange={(e) => set({ dominios: lista(e.target.value) })} aria-label="Domínios liberados" autoComplete="off" placeholder={p === 'google' ? 'empresa.com.br (obrigatório)' : 'empresa.com.br (opcional)'} />
              <span className="t3">Papel de quem entra</span>
              <select className="field" value={c.papelPadrao} onChange={(e) => set({ papelPadrao: e.target.value as SsoConfig['papelPadrao'] })} aria-label="Papel padrão">
                {(['leitor', 'editor', 'admin'] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
              {p !== 'google' && <>
                <span className="t3">Grupos que viram Admin</span>
                <input className="field" value={c.gruposAdmin.join(', ')} onChange={(e) => set({ gruposAdmin: lista(e.target.value) })} aria-label="Grupos admin" autoComplete="off" placeholder="trama-admin" />
                <span className="t3">Grupos que viram Editor</span>
                <input className="field" value={c.gruposEditor.join(', ')} onChange={(e) => set({ gruposEditor: lista(e.target.value) })} aria-label="Grupos editor" autoComplete="off" placeholder="trama-editor" />
              </>}
              <span className="t3">Só pela conta da empresa</span>
              <label className="row" style={{ gap: 8 }}>
                <input type="checkbox" checked={c.obrigatorio} disabled={!donoTemPin && !c.obrigatorio} onChange={(e) => set({ obrigatorio: e.target.checked })} aria-label="Exigir login da empresa" />
                <span className="t2" style={{ fontSize: 12.5 }}>{donoTemPin ? 'A lista de pessoas some da entrada. O dono deste computador entra com o PIN se a empresa estiver fora do ar.' : 'Para ligar, crie antes um PIN para o dono (Perfil), para nunca ficar trancado fora.'}</span>
              </label>
            </div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn" disabled={busy} onClick={() => rodar(async () => { const r = await desktop!.sso.testar(cfg()); setMsg(`Configuração encontrada: ${r.emissor}`); })}>Verificar</button>
              <button className="btn p" disabled={busy} onClick={() => rodar(async () => { if (c.obrigatorio && !donoTemPin) throw new Error('Crie um PIN para o dono antes de exigir o login da empresa.'); const r = await desktop!.sso.salvar(cfg(), segredo || undefined); setSalvo(r); setC(r); setSegredo(''); setMsg('Salvo. Use o botão abaixo para conferir com uma conta da empresa.'); })}>Salvar</button>
              {salvo?.provedor && <button className="btn g" disabled={busy} onClick={() => rodar(async () => { await desktop!.sso.remover(); setSalvo(null); setC(VAZIO); const n = rebaixarSemPin(); setMsg(`Login da empresa desligado. As pessoas voltam a entrar pela lista.${n ? ` ${n} ${n === 1 ? 'pessoa que vinha' : 'pessoas que vinham'} da empresa sem PIN ${n === 1 ? 'virou Leitor' : 'viraram Leitor'}.` : ''}`); })}>Desligar</button>}
            </div>
            {salvo?.provedor === p && (
              <div className="row" style={{ gap: 12, alignItems: 'center' }}>
                <BotaoEmpresa p={p} busy={busy} onClick={() => rodar(async () => {
                  // Só confere: não liga a conta a ninguém, não troca de pessoa nem muda papéis.
                  const r = await desktop!.sso.entrar();
                  setMsg(`Funcionou: ${r.email} entraria como ${ROLE_LABEL[r.papel]}.`);
                })} />
                <span className="t3" style={{ fontSize: 12 }}>Confere sem ligar a conta a ninguém.</span>
              </div>
            )}
            {msg && <div className="t2" role="status" style={{ fontSize: 13 }}>{msg}</div>}
          </>
        )}
      </div>

      <div className="card cfg-card t2" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
        <span style={{ fontWeight: 600, color: 'var(--text)' }}>Como fica seguro</span>
        <span>• A senha e a verificação em duas etapas acontecem na página da empresa, no navegador. O trama nunca vê a senha.</span>
        <span>• O trama confere a assinatura da empresa em cada login e guarda só o e-mail, o nome e o papel. Nenhum token fica salvo.</span>
        <span>• O papel vem dos grupos da empresa a cada login: mudou lá, muda aqui na próxima entrada.</span>
      </div>
    </section>
  );
}
