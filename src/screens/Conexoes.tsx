/**
 * Ajustes → Integrações: contas da web conectadas (Google, Microsoft…), IAs pela conta da pessoa
 * (Claude Code, Codex, Gemini CLI) e servidores MCP extras (Stitch, GitHub…).
 */
import { useEffect, useState } from 'react';
import { Icon } from '../components/ui';
import { desktop, type AgentId, type AgentInfo, type McpServer } from '../platform';
import { ACCOUNTS, SERVICES } from '../data/services';
import { ServiceGlyph, useAccounts } from './canvas/EmbedNode';
import { useTrama } from '../data/store';

const errText = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

function Head({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h2 className="h2" style={{ fontSize: 20, lineHeight: '28px', margin: 0 }}>{title}</h2>
      <p className="t2" style={{ margin: '4px 0 0', fontSize: 14 }}>{sub}</p>
    </div>
  );
}
const OnlyDesktop = () => <div className="card cfg-card t2">Disponível no app de desktop do Trama (Windows). No navegador, os arquivos conectados mostram só a prévia.</div>;

/* ---------- Contas da web ---------- */
export function Contas() {
  const st = useAccounts();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <section className="cfg-sec">
      <Head title="Contas conectadas" sub="Entre nas suas contas para trazer documentos, planilhas, painéis de BI e quadros para dentro do canvas, com edição completa." />
      {!desktop ? <OnlyDesktop /> : (
        <>
          <div className="card cfg-card t2" style={{ fontSize: 13, lineHeight: 1.6 }}>
            <div className="row" style={{ gap: 8 }}><Icon name="lock" /><b style={{ color: 'var(--text)' }}>Como fica seguro</b></div>
            Você entra pela página oficial de cada serviço, aberta no navegador do Trama. O Trama nunca vê nem guarda a sua senha:
            o serviço devolve uma sessão que fica só neste computador, como num navegador comum. Verificação em duas etapas continua
            funcionando. "Desconectar" apaga a sessão e os dados daquele serviço.
          </div>
          <div className="card cfg-card">
            <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
              <div className="row" style={{ gap: 10 }}>
                <Icon name="globe" />
                <div>
                  <div style={{ fontWeight: 600 }}>Navegador do Trama como padrão</div>
                  <div className="t3" style={{ fontSize: 12.5 }}>Links de e-mail, WhatsApp e outros programas abrem no Trama, com Copiloto e captura para o canvas.</div>
                </div>
              </div>
              <button className="btn" onClick={async () => {
                setMsg('');
                try {
                  const r = await desktop!.browser.makeDefault();
                  setMsg(r === 'settings' ? 'Na tela que abriu, escolha "Trama" e clique em "Definir padrão". O Windows só deixa você mesmo fazer essa troca.' : r === 'ok' ? 'Pronto: o Trama agora abre os links.' : 'O sistema não aceitou a troca. Escolha o Trama nas configurações de aplicativos padrão.');
                } catch (e) { setMsg(errText(e)); }
              }}>Tornar padrão</button>
            </div>
          </div>
          {ACCOUNTS.map((a) => {
            const on = !!st[a.id];
            const svcs = SERVICES.filter((s) => s.account === a.id);
            return (
              <div key={a.id} className="card cfg-card">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row" style={{ gap: 10 }}>
                    <span className={on ? 'ok-dot' : 'off-dot'} />
                    <span style={{ fontWeight: 600 }}>{a.name}</span>
                    {on && <span className="tag mono" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>CONECTADA</span>}
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <button className={`btn${on ? '' : ' p'}`} disabled={busy === a.id} onClick={async () => { setMsg(''); try { await desktop!.accounts.connect(a.id); setMsg('Entre na conta na janela do navegador do Trama. Quando terminar, volte aqui.'); } catch (e) { setMsg(errText(e)); } }}>
                      {on ? 'Trocar de conta' : 'Conectar'}
                    </button>
                    {on && <button className="btn g" disabled={busy === a.id} onClick={async () => { setBusy(a.id); try { await desktop!.accounts.disconnect(a.id); setMsg(`${a.name.split(' (')[0]} desconectada.`); } catch (e) { setMsg(errText(e)); } finally { setBusy(''); } }}>Desconectar</button>}
                  </div>
                </div>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {svcs.map((s) => <span key={s.id} className="tag" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><ServiceGlyph s={s} size={13} />{s.name}</span>)}
                </div>
              </div>
            );
          })}
          {msg && <div className="t2" style={{ fontSize: 13 }}>{msg}</div>}
          <div className="t3" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
            Dica: no canvas, use o botão <b>Conectar arquivo</b> (tecla G) e escolha o serviço, ou cole o link de qualquer arquivo.
            Contas da empresa (Google Workspace, Microsoft 365) podem ter regras do administrador que bloqueiam o acesso fora do navegador oficial.
          </div>
        </>
      )}
    </section>
  );
}

/* ---------- IAs pela conta da pessoa ---------- */
const AGENT_HELP: Record<AgentId, { plan: string; site: string }> = {
  claude: { plan: 'Plano Pro ou Max do Claude', site: 'https://claude.ai/settings/usage' },
  codex: { plan: 'Plano Plus, Pro ou Business do ChatGPT', site: 'https://chatgpt.com/codex/settings/usage' },
  gemini: { plan: 'Conta Google (grátis com limite diário; mais com Google AI Pro)', site: 'https://aistudio.google.com/' },
};
export function MinhaConta() {
  const [list, setList] = useState<AgentInfo[] | null>(null);
  const [msg, setMsg] = useState('');
  const settings = useTrama((s) => s.settings);
  const setSettings = useTrama((s) => s.setSettings);
  const refresh = () => desktop?.agents.status().then(setList).catch((e) => setMsg(errText(e)));
  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="cfg-sec">
      <Head title="Usar minha conta de IA" sub="Use o Claude, o ChatGPT ou o Gemini que você já assina, sem chave de API. O Trama abre o programa oficial de cada IA neste computador, já logado na sua conta." />
      {!desktop ? <OnlyDesktop /> : (
        <>
          {(list ?? []).map((a) => {
            const ready = a.installed && a.loggedIn;
            const h = AGENT_HELP[a.id];
            return (
              <div key={a.id} className="card cfg-card">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row" style={{ gap: 10 }}>
                    <span className={ready ? 'ok-dot' : 'off-dot'} />
                    <span style={{ fontWeight: 600 }}>{a.name}</span>
                    {a.version && <span className="mono t3">{a.version}</span>}
                    {settings.chatVia === a.id && ready && <span className="tag mono" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>NO CHAT</span>}
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    {!a.installed && <button className="btn p" onClick={() => { desktop!.agents.install(a.id).then(() => setMsg('O instalador abriu num terminal. Quando terminar, volte aqui.')).catch((e) => setMsg(errText(e))); }}>Instalar</button>}
                    {a.installed && !a.loggedIn && <button className="btn p" onClick={() => { desktop!.agents.login(a.id).then(() => setMsg('Entre na sua conta no terminal que abriu (o navegador abre a página oficial).')).catch((e) => setMsg(errText(e))); }}>Entrar na conta</button>}
                    {ready && settings.chatVia !== a.id && <button className="btn" onClick={() => setSettings({ chatVia: a.id })}>Usar no chat</button>}
                    {ready && settings.chatVia === a.id && <button className="btn g" onClick={() => setSettings({ chatVia: undefined })}>Voltar à chave de API</button>}
                    {a.installed && <button className="btn g" onClick={() => { desktop!.agents.login(a.id).catch((e) => setMsg(errText(e))); }}>Trocar de conta</button>}
                  </div>
                </div>
                <div className="kv">
                  <span className="t3">Plano</span><span className="t2">{h.plan}</span>
                  <span className="t3">Créditos e limites</span><span className="t2">O uso sai do seu plano. Cada resposta mostra o consumo; o saldo fica em <a href={h.site} target="_blank" rel="noreferrer">{h.site.replace('https://', '')}</a>.</span>
                  <span className="t3">O que a IA pode fazer</span><span className="t2">Ler e desenhar no Trama (servidor MCP do Trama) e usar os servidores MCP que você ligar. Sem acesso a comandos nem aos seus arquivos.</span>
                </div>
              </div>
            );
          })}
          {list === null && <div className="t3">Procurando as IAs instaladas…</div>}
          {msg && <div className="t2" style={{ fontSize: 13 }}>{msg}</div>}
          <div className="card cfg-card t2" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
            <b style={{ color: 'var(--text)' }}>E os apps de desktop (Gemini, ChatGPT, Claude)?</b>
            Os apps de conversa não deixam outros programas usarem o login deles. O caminho oficial é o programa de linha de comando de cada empresa,
            que usa a mesma conta: é o que o Trama instala e abre aqui. Para o contrário (o Claude Desktop usando o Trama), veja "Conectar ao Claude Desktop".
          </div>
        </>
      )}
    </section>
  );
}

/* ---------- Servidores MCP extras ---------- */
const PRESETS: (McpServer & { label: string; help: string })[] = [
  { label: 'Google Stitch (design de telas)', name: 'stitch', url: 'https://stitch.googleapis.com/mcp', headers: { 'X-Goog-Api-Key': '' }, on: true, help: 'Crie a chave em stitch.withgoogle.com → Configurações → Chaves de API.' },
  { label: 'GitHub', name: 'github', url: 'https://api.githubcopilot.com/mcp/', headers: { Authorization: 'Bearer ' }, on: true, help: 'Use um token pessoal do GitHub (Settings → Developer settings).' },
  { label: 'Notion', name: 'notion', url: 'https://mcp.notion.com/mcp', headers: {}, on: true, help: 'O Claude Code abre o login do Notion na primeira vez.' },
  { label: 'Comando local (stdio)', name: 'meu-servidor', command: 'npx', args: ['-y', 'pacote-do-servidor'], on: true, help: 'Qualquer servidor MCP que rode por comando neste computador.' },
];
export function McpExtras() {
  const [list, setList] = useState<McpServer[]>([]);
  const [msg, setMsg] = useState('');
  useEffect(() => { desktop?.agents.mcpList().then(setList).catch(() => {}); }, []);
  const save = async (next: McpServer[]) => {
    try { await desktop!.agents.mcpSave(next); setList(await desktop!.agents.mcpList()); setMsg('Salvo. Vale para o chat pela sua conta (Claude Code, Codex e Gemini).'); } catch (e) { setMsg(errText(e)); }
  };
  const patch = (i: number, p: Partial<McpServer>) => setList((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <section className="cfg-sec">
      <Head title="Servidores MCP extras" sub="Dê mais ferramentas à IA: Google Stitch para desenhar telas, GitHub, Notion ou qualquer servidor MCP. Valem quando o chat usa a sua conta de IA." />
      {!desktop ? <OnlyDesktop /> : (
        <>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {PRESETS.map((p) => (
              <button key={p.name} className="btn" title={p.help} onClick={() => setList((l) => [...l, { name: l.some((x) => x.name === p.name) ? `${p.name}-${l.length + 1}` : p.name, url: p.url, headers: p.headers ? { ...p.headers } : undefined, command: p.command, args: p.args, on: true }])}>
                <Icon name="plus" />{p.label}
              </button>
            ))}
          </div>
          {list.map((s, i) => (
            <div key={i} className="card cfg-card">
              <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <input className="field" style={{ width: 160 }} value={s.name} onChange={(e) => patch(i, { name: e.target.value })} aria-label="Nome" placeholder="nome" />
                {s.url !== undefined
                  ? <input className="field" style={{ flex: 1 }} value={s.url} onChange={(e) => patch(i, { url: e.target.value })} aria-label="Endereço" placeholder="https://…/mcp" />
                  : <input className="field" style={{ flex: 1 }} value={[s.command, ...(s.args ?? [])].join(' ')} onChange={(e) => { const [c, ...a] = e.target.value.split(' '); patch(i, { command: c, args: a }); }} aria-label="Comando" placeholder="npx -y pacote" />}
                <label className="row t2" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={s.on} onChange={(e) => patch(i, { on: e.target.checked })} />Ligado</label>
                <button className="btn g i" aria-label="Remover" onClick={() => setList((l) => l.filter((_, j) => j !== i))}><Icon name="trash" /></button>
              </div>
              {s.url !== undefined && Object.entries(s.headers ?? {}).map(([k, v]) => (
                <div key={k} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                  <span className="mono t3" style={{ width: 160 }}>{k}</span>
                  <input className="field" type="password" style={{ flex: 1 }} value={v} placeholder="Cole a chave (fica criptografada)" autoComplete="off"
                    onChange={(e) => patch(i, { headers: { ...s.headers, [k]: e.target.value } })} aria-label={k} />
                </div>
              ))}
            </div>
          ))}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn p" onClick={() => save(list)}>Salvar servidores</button>
            {msg && <span className="t2" style={{ fontSize: 13 }}>{msg}</span>}
          </div>
          <div className="t3" style={{ fontSize: 12.5, lineHeight: 1.55 }}>As chaves ficam no cofre criptografado do Trama e só são entregues à IA durante a resposta. Ligue apenas servidores em que você confia: a IA pode usar todas as ferramentas deles.</div>
        </>
      )}
    </section>
  );
}
