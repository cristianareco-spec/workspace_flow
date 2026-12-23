import { useEffect, useState } from 'react';
import { desktop, type RedeAcesso } from '../platform';
import { BotaoCarregando } from '../components/plano';
import { Titulo } from '../components/Titulo';

const errText = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
type Teste = Awaited<ReturnType<NonNullable<typeof desktop>['rede']['testar']>>;

/** Rede da empresa: o trama já usa a VPN, o proxy e os certificados do computador.
 *  Aqui ficam só os tokens de serviço do Cloudflare Access e um teste de caminho para o TI. */
export function RedeEmpresa() {
  const [acessos, setAcessos] = useState<RedeAcesso[]>([]);
  const [msg, setMsg] = useState('');
  const [endereco, setEndereco] = useState('');
  const [testando, setTestando] = useState(false);
  const [teste, setTeste] = useState<Teste | null>(null);
  useEffect(() => { desktop?.rede.status().then((r) => setAcessos(r.acessos)).catch(() => {}); }, []);

  const head = (
    <div>
      <Titulo n={2} grande icone="globe">Rede da empresa</Titulo>
      <p className="t2" style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: '20px' }}>O trama sai pela mesma rede deste computador: VPN, proxy e certificados que o TI instalou já valem para todas as conexões.</p>
    </div>
  );
  if (!desktop) return <section className="cfg-sec">{head}<div className="card cfg-card t2">Disponível no app de desktop.</div></section>;

  const testar = async () => {
    if (!endereco.trim()) return;
    setTestando(true); setTeste(null);
    try { setTeste(await desktop!.rede.testar(endereco.trim())); } catch (e) { setTeste({ ok: false, erro: errText(e), caminho: '', ms: 0, token: false }); }
    setTestando(false);
  };

  return (
    <section className="cfg-sec">
      {head}

      <div className="card cfg-card">
        <span style={{ fontWeight: 600 }}>Testar um endereço</span>
        <form className="row" style={{ gap: 8, flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); testar(); }}>
          <input className="field" style={{ flex: 1 }} value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="sistema.empresa.com.br" aria-label="Endereço para testar" autoComplete="off" />
          <BotaoCarregando carregando={testando} disabled={!endereco.trim()}>Testar</BotaoCarregando>
        </form>
        {teste && (
          <div className="kv" role="status" aria-label="Resultado do teste">
            <span className="t3">Resultado</span>
            <span className="row" style={{ gap: 8 }}><span className={teste.ok ? 'ok-dot' : 'off-dot'} />{teste.ok ? `Respondeu ${teste.status} em ${teste.ms} ms` : 'Não chegou'}</span>
            {teste.caminho && <><span className="t3">Caminho</span><span>{teste.caminho}</span></>}
            <span className="t3">Token do Access</span><span>{teste.token ? 'cadastrado para este endereço' : 'nenhum'}</span>
            {teste.erro && <><span className="t3">O que houve</span><span className="t2">{teste.erro}</span></>}
          </div>
        )}
      </div>

      <div className="card cfg-card">
        <div>
          <span style={{ fontWeight: 600 }}>Sistemas protegidos pelo Cloudflare Access</span>
          <p className="t2" style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.55 }}>Se a empresa protege um sistema com o Cloudflare Access, o TI cria um token de serviço com uma regra “Service Auth” e passa o Client ID e o Client Secret. O token vai só para o endereço cadastrado e fica guardado criptografado neste computador.</p>
        </div>
        {acessos.length > 0 && (
          <div className="kv">
            {acessos.map((a) => (
              <FragmentoAcesso key={a.host} a={a} onRemover={async () => { try { setAcessos((await desktop!.rede.removerAcesso(a.host)).acessos); setMsg(`Token de ${a.host} removido.`); } catch (e) { setMsg(errText(e)); } }} />
            ))}
          </div>
        )}
        <form style={{ display: 'grid', gap: 8 }} onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const v = (n: string) => (f.elements.namedItem(n) as HTMLInputElement).value;
          try {
            const r = await desktop!.rede.salvarAcesso(v('host'), v('cid'), v('csec'));
            setAcessos(r.acessos); setMsg('Token salvo. Use “Testar” para conferir.'); f.reset();
          } catch (er) { setMsg(errText(er)); }
        }}>
          <input name="host" className="field" placeholder="Endereço do sistema (sistema.empresa.com.br)" aria-label="Endereço do sistema" autoComplete="off" required />
          <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
            <input name="cid" className="field" style={{ flex: 1 }} placeholder="Client ID" aria-label="Client ID do token de serviço" autoComplete="off" required />
            <input name="csec" type="password" className="field" style={{ flex: 1 }} placeholder="Client Secret" aria-label="Client Secret do token de serviço" autoComplete="off" required />
            <button className="btn p">Salvar token</button>
          </div>
        </form>
        {msg && <div className="t2" role="status" style={{ fontSize: 13 }}>{msg}</div>}
      </div>

      <div className="card cfg-card t2" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
        <span style={{ fontWeight: 600, color: 'var(--text)' }}>O que fica com o TI</span>
        <span>• VPN ou Cloudflare WARP ligados neste computador: o trama passa por eles sem configurar nada.</span>
        <span>• Certificado da empresa: se aparecer “certificado não confiável”, o TI instala o certificado raiz no Windows.</span>
        <span>• Token de serviço do Access: só para sistemas que a empresa autorizou. O segredo nunca aparece de novo na tela.</span>
      </div>
    </section>
  );
}

function FragmentoAcesso({ a, onRemover }: { a: RedeAcesso; onRemover: () => void }) {
  return (
    <>
      <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'none', letterSpacing: 0 }}>{a.host}</span>
      <span className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <span className="mono t3" style={{ textTransform: 'none', letterSpacing: 0 }}>ID {a.id}</span>
        <button className="btn g" onClick={onRemover} aria-label={`Remover token de ${a.host}`}>Remover</button>
      </span>
    </>
  );
}
