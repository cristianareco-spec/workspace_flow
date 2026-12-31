/**
 * Ajustes → Integrações: contas da web conectadas (Google, Microsoft…), IAs pela conta da pessoa
 * (Claude Code, Codex, Gemini CLI) e servidores MCP extras (Stitch, GitHub…).
 */
import { chaveNoEndereco, pareceChave } from '../data/pareceChave';
import { useEffect, useState, type ReactNode } from 'react';
import type { IconName } from '../components/icons';
import { Titulo, type TomTitulo } from '../components/Titulo';
import { Icon } from '../components/ui';
import { useIntegrar } from '../data/ferramentasStore';
import { desktop, type AgentId, type AgentInfo, type McpServer } from '../platform';
import { ACCOUNTS, SERVICES } from '../data/services';
import { ServiceGlyph, useAccounts } from './canvas/EmbedNode';
import { useTrama } from '../data/store';
import { BotaoCarregando } from '../components/plano';
import { comPlano } from '../data/planos';
import { abrirLink } from '../components/NavDentro';
import { EsqueletoLista } from '../components/agentes/Esqueleto';
import { AgenteIcone } from '../components/AgenteIcone';

const errText = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

/** Topo de cada seção de Ajustes. A marca diz o assunto: coral é a IA, azul são os arquivos, preta é a pessoa. */
export function Head({ title, sub, ...marca }: { title: string; sub: string; tom?: TomTitulo; icone?: IconName; marca?: ReactNode }) {
  return (
    <div>
      <Titulo n={2} grande {...marca}>{title}</Titulo>
      <p className="t2" style={{ margin: '8px 0 0', fontSize: 14 }}>{sub}</p>
    </div>
  );
}
const OnlyDesktop = () => <div className="card cfg-card t2">Disponível no app de desktop do trama (Windows). No navegador, os arquivos conectados mostram só a prévia.</div>;

/* ---------- Contas da web ---------- */
export function Contas() {
  const st = useAccounts();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <section className="cfg-sec">
      <Head icone="link" title="Contas conectadas" sub="Entre nas suas contas para trazer documentos, planilhas, painéis de BI e quadros para dentro do canvas, com edição completa." />
      {!desktop ? <OnlyDesktop /> : (
        <>
          <div className="card cfg-card t2" style={{ fontSize: 13, lineHeight: 1.6 }}>
            <div className="row" style={{ gap: 8 }}><Icon name="lock" /><b style={{ color: 'var(--text)' }}>Como fica seguro</b></div>
            Você entra pela página oficial de cada serviço, aberta no navegador do trama. O trama nunca vê nem guarda a sua senha:
            o serviço devolve uma sessão que fica só neste computador, como num navegador comum. Verificação em duas etapas continua
            funcionando. "Desconectar" apaga a sessão e os dados daquele serviço.
          </div>
          <div className="card cfg-card">
            <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
              <div className="row" style={{ gap: 10 }}>
                <Icon name="globe" />
                <div>
                  <div style={{ fontWeight: 600 }}>Navegador do trama como padrão</div>
                  <div className="t3" style={{ fontSize: 12.5 }}>Links de e-mail, WhatsApp e outros programas abrem no trama, com Copiloto e captura para o canvas.</div>
                </div>
              </div>
              <button className="btn" onClick={async () => {
                setMsg('');
                try {
                  const r = await desktop!.browser.makeDefault();
                  setMsg(r === 'settings' ? 'Na tela que abriu, escolha "Trama" e clique em "Definir padrão". O Windows só deixa você mesmo fazer essa troca.' : r === 'ok' ? 'Pronto: o trama agora abre os links.' : 'O sistema não aceitou a troca. Escolha o trama nas configurações de aplicativos padrão.');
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
                    <button className={`btn${on ? '' : ' p'}`} disabled={busy === a.id} onClick={async () => { setMsg(''); try { await desktop!.accounts.connect(a.id); setMsg(a.partition ? `O painel Conversas abriu no ${a.name.split(' (')[0]}. Entre por lá: a sessão fica isolada do navegador comum.` : 'Entre na conta na janela do navegador do trama. Quando terminar, volte aqui.'); } catch (e) { setMsg(errText(e)); } }}>
                      {a.inPage ? 'Abrir em Conversas' : on ? 'Trocar de conta' : 'Conectar'}
                    </button>
                    {(on || a.inPage) && <button className="btn g" disabled={busy === a.id} onClick={async () => { setBusy(a.id); try { await desktop!.accounts.disconnect(a.id); setMsg(`${a.name.split(' (')[0]} desconectada.`); } catch (e) { setMsg(errText(e)); } finally { setBusy(''); } }}>{a.inPage ? 'Sair e apagar sessão' : 'Desconectar'}</button>}
                  </div>
                </div>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {svcs.map((s) => <span key={s.id} className="tag" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><ServiceGlyph s={s} size={13} />{s.name}</span>)}
                </div>
                {a.inPage && a.note && <div className="t3" style={{ fontSize: 12.5 }}>{a.note}</div>}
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
  const [procurando, setProcurando] = useState(false);
  const refresh = (forcar?: boolean) => desktop?.agents.status(forcar).then(setList).catch((e) => setMsg(errText(e)));
  const procurar = async () => { setProcurando(true); setMsg(''); try { await refresh(true); } finally { setProcurando(false); } };
  useEffect(() => {
    refresh();
    const f = () => refresh();
    window.addEventListener('focus', f);
    return () => window.removeEventListener('focus', f);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="cfg-sec">
      <Head tom="ia" icone="user" title="Usar minha conta de IA" sub="Use o Claude, o ChatGPT ou o Gemini que você já assina, sem chave de API. O trama abre o programa oficial de cada IA neste computador, já logado na sua conta." />
      {!desktop ? <OnlyDesktop /> : (
        <>
          {(list ?? []).map((a) => {
            const ready = a.installed && a.loggedIn;
            const h = AGENT_HELP[a.id];
            return (
              <div key={a.id} className="card cfg-card">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row" style={{ gap: 10 }}>
                    <span className="ag-chip"><AgenteIcone a={a.id} size={19} mudo /></span>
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
                    {!a.installed && <button className="btn g" onClick={() => { desktop!.agents.escolher(a.id).then((f) => { if (f) { setMsg('Programa guardado. O trama vai usar este.'); void refresh(true); } }).catch((e) => setMsg(errText(e))); }} title="Se você sabe onde o programa está, aponte o arquivo">Escolher o programa</button>}
                    {!ready && <button className="btn g" disabled={procurando} onClick={() => void procurar()} title="Já instalou ou entrou? Procura de novo neste computador">{procurando ? 'Procurando…' : 'Procurar de novo'}</button>}
                  </div>
                </div>
                <div className="kv">
                  <span className="t3">Neste computador</span>
                  <span className={a.installed ? 'mono t3 ell' : 't2'} title={a.path}>{a.installed ? a.path : 'Não achamos o programa. Se você já instalou, use "Procurar de novo".'}{a.installed && !a.loggedIn ? ' · falta entrar na conta' : ''}</span>
                  <span className="t3">Plano</span><span className="t2">{h.plan}</span>
                  <span className="t3">Créditos e limites</span><span className="t2">O uso sai do seu plano. Cada resposta mostra o consumo; o saldo fica em <a href={h.site} target="_blank" rel="noreferrer">{h.site.replace('https://', '')}</a>.</span>
                  <span className="t3">O que a IA pode fazer</span><span className="t2">Ler e desenhar no trama (servidor MCP do trama) e usar os servidores MCP que você ligar. Sem acesso a comandos nem aos seus arquivos.</span>
                </div>
              </div>
            );
          })}
          {list === null && <EsqueletoLista n={3} rotulo="Procurando as IAs instaladas" />}
          {msg && <div className="t2" style={{ fontSize: 13 }}>{msg}</div>}
          <div className="card cfg-card t2" style={{ fontSize: 12.5, lineHeight: 1.6 }}>
            <b style={{ color: 'var(--text)' }}>E os apps de desktop (Gemini, ChatGPT, Claude)?</b>
            Os apps de conversa não deixam outros programas usarem o login deles. O caminho oficial é o programa de linha de comando de cada empresa,
            que usa a mesma conta: é o que o trama instala e abre aqui. Para o contrário (o Claude Desktop usando o trama), veja "Conectar ao Claude Desktop".
          </div>
        </>
      )}
    </section>
  );
}

/* ---------- Dados conectados: Meta Ads, Google Ads, ClickUp ---------- */
type Fonte = { id: 'meta' | 'gads' | 'clickup' | 'hubspot' | 'pipedrive'; name: string; color: string; what: string; how: string; link: string; fields: { k: string; label: string; ph: string }[] };
const FONTES: Fonte[] = [
  { id: 'meta', name: 'Meta Ads (Facebook e Instagram)', color: '#0866FF', what: 'Investimento, alcance, cliques, leads, compras e ROAS por dia e por campanha.',
    how: 'No Gerenciador de Negócios: Configurações → Usuários do sistema → Gerar token (permissão ads_read).', link: 'https://business.facebook.com/settings/system-users',
    fields: [{ k: 'token', label: 'Token de acesso', ph: 'EAAB…' }] },
  { id: 'gads', name: 'Google Ads', color: '#34A853', what: 'Investimento, cliques, conversões e ROAS por dia e por campanha.',
    how: 'Central da API no Google Ads (token de desenvolvedor) e um cliente OAuth do Google Cloud com o refresh token.', link: 'https://ads.google.com/aw/apicenter',
    fields: [{ k: 'devToken', label: 'Token de desenvolvedor', ph: '' }, { k: 'clientId', label: 'Client ID (OAuth)', ph: '….apps.googleusercontent.com' }, { k: 'clientSecret', label: 'Client secret', ph: '' }, { k: 'refreshToken', label: 'Refresh token', ph: '1//…' }, { k: 'loginCustomerId', label: 'Conta administradora (MCC, opcional)', ph: '123-456-7890' }] },
  { id: 'clickup', name: 'ClickUp', color: '#7B68EE', what: 'Listas de tarefas como card (tabela e quadro), mudar status, criar tarefas e gráficos de progresso.',
    how: 'No ClickUp: avatar → Configurações → Apps → API Token (começa com pk_).', link: 'https://app.clickup.com/settings/apps',
    fields: [{ k: 'token', label: 'Token pessoal', ph: 'pk_…' }] },
  { id: 'hubspot', name: 'HubSpot (CRM)', color: '#FF7A59', what: 'Negócios do funil de vendas como card de CRM: etapa, valor, responsável e fechamento. Só leitura.',
    how: 'No HubSpot: Configurações → Integrações → Apps privados → criar app com o escopo crm.objects.deals.read e copiar o token.', link: 'https://app.hubspot.com/l/private-apps',
    fields: [{ k: 'token', label: 'Token do app privado', ph: 'pat-…' }] },
  { id: 'pipedrive', name: 'Pipedrive (CRM)', color: '#017737', what: 'Negócios do funil como card de CRM: etapa, valor, empresa, responsável e fechamento. Só leitura.',
    how: 'No Pipedrive: foto do perfil → Preferências pessoais → API → Seu token pessoal de API.', link: 'https://app.pipedrive.com/settings/api',
    fields: [{ k: 'token', label: 'Token pessoal de API', ph: '' }] },
];
export function FontesDados() {
  const [st, setSt] = useState<Record<string, boolean>>({});
  const [form, setForm] = useState<Record<string, Record<string, string>>>({});
  const [msg, setMsg] = useState<Record<string, string>>({});
  const load = () => desktop?.dados.status().then(setSt).catch(() => {});
  useEffect(() => { void load(); }, []);
  const save = async (f: Fonte, clear = false) => {
    setMsg((m) => ({ ...m, [f.id]: '' }));
    try {
      await desktop!.dados.setKey(f.id, clear ? null : form[f.id] ?? {});
      setForm((x) => ({ ...x, [f.id]: {} }));
      await load();
      if (clear) { setMsg((m) => ({ ...m, [f.id]: 'Desconectado. A chave foi apagada do cofre.' })); return; }
      if (f.id === 'hubspot' || f.id === 'pipedrive') { const t = await desktop!.dados.crmTabela(f.id); setMsg((m) => ({ ...m, [f.id]: `Conectado. ${t.rows.length} negócios encontrados. Agora coloque o card “CRM de vendas” no quadro.` })); return; }
      const contas = await desktop!.dados.contas(f.id);
      setMsg((m) => ({ ...m, [f.id]: `Conectado. ${contas.length} ${f.id === 'clickup' ? 'listas' : 'contas'} encontradas.` }));
    } catch (e) { setMsg((m) => ({ ...m, [f.id]: errText(e) })); }
  };
  return (
    <section className="cfg-sec">
      <Head icone="chart" title="Dados conectados" sub="Os gráficos do quadro mostram números reais quando a conta está conectada: selecione o gráfico → Dados reais. As chaves ficam no cofre criptografado deste computador." />
      {!desktop ? <OnlyDesktop /> : FONTES.map((f) => {
        const on = !!st[f.id];
        return (
          <div key={f.id} className="card cfg-card" style={{ borderTop: `3px solid ${f.color}` }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row" style={{ gap: 10 }}>
                <span className={on ? 'ok-dot' : 'off-dot'} />
                <span style={{ fontWeight: 600 }}>{f.name}</span>
                {on && <span className="tag mono" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>CONECTADO</span>}
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn g" onClick={() => void abrirLink(f.link)}><Icon name="open" />Onde pegar a chave</button>
                {on && <button className="btn g" onClick={() => void save(f, true)}>Desconectar</button>}
              </div>
            </div>
            <div className="t2" style={{ fontSize: 13 }}>{f.what}</div>
            <div className="t3" style={{ fontSize: 12.5 }}>{f.how}</div>
            {f.fields.map((x) => (
              <div key={x.k} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <span className="t3" style={{ width: 220, fontSize: 12.5 }}>{x.label}</span>
                <input className="field" type={x.k === 'loginCustomerId' || x.k === 'clientId' ? 'text' : 'password'} style={{ flex: 1 }} autoComplete="off"
                  placeholder={on ? 'Guardado no cofre (deixe vazio para manter)' : x.ph} value={form[f.id]?.[x.k] ?? ''}
                  onChange={(e) => setForm((s) => ({ ...s, [f.id]: { ...s[f.id], [x.k]: e.target.value } }))} aria-label={x.label} />
              </div>
            ))}
            <div className="row" style={{ gap: 8 }}>
              <button className="btn p" disabled={!Object.values(form[f.id] ?? {}).some((v) => v.trim())} onClick={() => void save(f)}>{on ? 'Trocar e testar' : 'Conectar e testar'}</button>
              {msg[f.id] && <span className="t2" style={{ fontSize: 13 }}>{msg[f.id]}</span>}
            </div>
          </div>
        );
      })}
      <div className="t3" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
        Anúncios: o trama só lê relatórios, não cria nem pausa campanhas. Para gerenciar campanhas conversando com a IA, ligue os servidores MCP oficiais da Meta e do Google Ads em Servidores MCP extras.
        Planilhas: qualquer ferramenta que exporte para o Google Planilhas (Looker, RD Station, Hotmart, CRM) vira gráfico ao vivo com Arquivo → Publicar na Web → CSV.
      </div>
    </section>
  );
}

/* ---------- Automações (n8n) ---------- */
export function N8nConexao() {
  const [st, setSt] = useState<{ connected: boolean; url: string; total?: number; error?: string } | null>(null);
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => desktop?.n8n.status().then((x) => { setSt(x); setUrl((u) => u || x.url); }).catch(() => setSt({ connected: false, url: '' }));
  useEffect(() => { void load(); }, []);
  const save = async (clear = false) => {
    setBusy(true); setMsg('');
    try {
      await desktop!.n8n.setKey(clear ? '' : url, clear ? '' : key);
      setKey('');
      const s = await desktop!.n8n.status(); setSt(s);
      if (clear) { setUrl(''); setMsg('Desconectado. A chave foi apagada do cofre.'); return; }
      if (s.connected) { const w = await desktop!.n8n.workflows(); setMsg(`Conectado. ${w.length} ${w.length === 1 ? 'automação encontrada' : 'automações encontradas'}.`); } else setMsg(s.error ?? 'Não conectou.');
    } catch (e) { setMsg(errText(e)); } finally { setBusy(false); }
  };
  return (
    <section className="cfg-sec">
      <Head icone="conn" title="Automações (n8n)" sub="Desenhe a automação no quadro e o seu n8n executa. Funciona com o n8n Cloud ou com o n8n instalado no seu computador." />
      {!desktop ? <OnlyDesktop /> : (
        <>
          <div className="card cfg-card">
            <div className="row" style={{ gap: 8, alignItems: 'center' }}>
              <span className={`dot ${st?.connected ? 'ok' : ''}`} style={{ width: 9, height: 9, borderRadius: 9, background: st?.connected ? '#30A46C' : 'rgb(var(--fg-rgb) / .2)' }} />
              <b>{st?.connected ? `Conectado a ${st.url.replace(/^https?:\/\//, '')}` : 'Não conectado'}</b>
            </div>
            <input className="field" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://suaempresa.app.n8n.cloud ou http://localhost:5678" aria-label="Endereço do n8n" />
            <input className="field" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={st?.connected ? 'Chave guardada (cole outra para trocar)' : 'Chave da API do n8n'} autoComplete="off" aria-label="Chave da API do n8n" />
            <div className="row" style={{ gap: 6 }}>
              <BotaoCarregando className="btn" carregando={busy} disabled={!url} onClick={() => { if (st?.url) void save(); else comPlano('automacoes', () => void save()); }}>Conectar e testar</BotaoCarregando>
              {st?.url && <button className="btn g" onClick={() => void save(true)}>Desconectar</button>}
              <button className="btn g" onClick={() => void abrirLink('https://docs.n8n.io/api/authentication/')}><Icon name="open" />Onde pegar a chave</button>
            </div>
            {msg && <p className="t2" style={{ margin: 0, fontSize: 13 }}>{msg}</p>}
          </div>
          <ol className="t2" style={{ fontSize: 13, lineHeight: 1.6, paddingLeft: 18, margin: 0 }}>
            <li>Sem n8n ainda? Crie no <b>n8n Cloud</b>, ou no quadro use o card <b>Automação do n8n → Rodar no computador</b> (roda <code>npx n8n</code> e abre em http://localhost:5678).</li>
            <li>No n8n: <b>Settings → n8n API → Create an API key</b>. No n8n Cloud, a API pede um plano pago.</li>
            <li>No quadro: menu <b>+ → Automação</b>. Ligue os passos, selecione um e clique em <b>Enviar para o n8n</b>.</li>
            <li>Senhas dos serviços (Gmail, WhatsApp, Slack…) ficam nas <b>Credenciais do n8n</b>, nunca no trama.</li>
          </ol>
          <p className="t3" style={{ fontSize: 12, margin: 0 }}>A IA também pode usar o MCP oficial do n8n: em Servidores MCP extras, adicione "n8n (oficial, da sua instância)".</p>
        </>
      )}
    </section>
  );
}

/* ---------- Servidores MCP extras ---------- */
const PRESETS: (McpServer & { label: string; help: string })[] = [
  { label: 'Freefall (controla o computador)', name: 'freefall', command: 'freefall', args: ['mcp'], on: true, help: 'Agente de voz e tela, de código aberto (walidboulanouar/freefall). Instale o Freefall antes; no Windows ele ainda é prévia. Com ele ligado, a IA enxerga a tela e pode clicar e digitar: ligue só quando for usar. Sem o app do Freefall aberto ele só simula (dry-run).' },
  { label: 'REA (como um app funciona por dentro)', name: 'rea', command: 'rea', args: ['mcp'], on: true, help: 'Investigação com evidências em apps e sites sem o código-fonte (morluto/rea). Instale com "npx rea-agents setup" num terminal. Para o seu próprio código, use o card Raio-X, que não precisa de nada instalado.' },
  { label: 'Google Stitch (design de telas)', name: 'stitch', url: 'https://stitch.googleapis.com/mcp', headers: { 'X-Goog-Api-Key': '' }, on: true, help: 'Crie a chave em stitch.withgoogle.com → Configurações → Chaves de API.' },
  { label: 'GitHub', name: 'github', url: 'https://api.githubcopilot.com/mcp/', headers: { Authorization: 'Bearer ' }, on: true, help: 'Use um token pessoal do GitHub (Settings → Developer settings).' },
  { label: 'Notion', name: 'notion', url: 'https://mcp.notion.com/mcp', headers: {}, on: true, help: 'O Claude Code abre o login do Notion na primeira vez.' },
  { label: 'Meta Ads (oficial)', name: 'meta-ads', url: 'https://mcp.facebook.com/ads', headers: {}, on: true, help: 'Servidor oficial da Meta: campanhas, conjuntos, anúncios e relatórios. O Claude Code abre o login da Meta na primeira vez.' },
  { label: 'ClickUp (oficial)', name: 'clickup', url: 'https://mcp.clickup.com/mcp', headers: {}, on: true, help: 'Servidor oficial do ClickUp (beta): tarefas, listas e documentos. Login pelo ClickUp na primeira vez (não usa chave).' },
  { label: 'Google Ads (oficial, local)', name: 'google-ads', command: 'pipx', args: ['run', 'google-ads-mcp'], on: true, help: 'Servidor oficial do Google (googleads/google-ads-mcp). Precisa do Python com pipx e do arquivo google-ads.yaml com o token de desenvolvedor.' },
  { label: 'n8n (oficial, da sua instância)', name: 'n8n', url: 'https://SEU-N8N/mcp-server/http', headers: { Authorization: 'Bearer ' }, on: true, help: 'No n8n: Settings → Instance-level MCP → ligue e crie um token de acesso. Troque SEU-N8N pelo endereço do seu n8n. Depois, em cada automação, ligue "Disponível no MCP".' },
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
      <Head icone="plug" title="Servidores MCP extras" sub="Dê mais ferramentas à IA: Meta Ads, Google Ads, ClickUp, Google Stitch, GitHub, Notion ou qualquer servidor MCP. Valem quando o chat usa a sua conta de IA." />
      <div className="card cfg-card row" style={{ gap: 12 }}><span style={{ flex: 1, minWidth: 200 }}><b>Vercel, Supabase, Notion e outras 50 ficam em Conexões da IA.</b> Lá você entra com a sua conta, escolhe o que a IA pode mudar, e a Frota usa também.</span><button className="btn p" onClick={() => useIntegrar.getState().show('ia')}>Abrir Conexões da IA</button></div>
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
              {(s.url !== undefined ? chaveNoEndereco(s.url) : pareceChave([s.command ?? '', ...(s.args ?? [])])) && (
                <div className="nota-aviso" role="status"><Icon name="alert" /><span>{s.url !== undefined ? 'Parece ter uma chave dentro deste endereço. O serviço guarda o endereço no registro dele. Se ele aceitar, mande a chave num cabeçalho.' : 'Parece ter uma chave escrita neste comando. Outros programas deste computador conseguem ver. Guarde a chave numa variável de ambiente do sistema e tire ela daqui.'}</span></div>
              )}
            </div>
          ))}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn p" onClick={() => save(list)}>Salvar servidores</button>
            {msg && <span className="t2" style={{ fontSize: 13 }}>{msg}</span>}
          </div>
          <div className="t3" style={{ fontSize: 12.5, lineHeight: 1.55 }}>As chaves dos cabeçalhos ficam no cofre do trama e não são entregues à IA. A primeira vez que ela usa cada servidor numa conversa, você responde se deixa. Mesmo assim, ligue só servidores em que você confia.</div>
        </>
      )}
    </section>
  );
}
