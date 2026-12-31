import { FundoOpcoes } from '../components/Fundo';
import { TIPOS_DAQUI } from '../components/TrocaEspaco';
import { limparBackup } from '../data/backup';
import { gravarPendentes } from '../data/gravacao';
import { SEED_SPACES } from '../demo/seed';
import { useEffect, useState } from 'react';
import { useTrama } from '../data/store';
import { PageHeader, Shell } from '../components/Shell';
import { Titulo } from '../components/Titulo';
import { Avatar, Icon } from '../components/ui';
import { notify } from '../components/Notice';
import { memoriaGB, useModoLeve } from '../data/modoLeve';
import { perguntar } from '../data/pergunta';
import type { EscolhaLeve } from '../data/leveza';
import { abrirPreparo } from '../data/preparoStore';
import { useMyRole } from '../data/account';
import { ROLE_LABEL } from '../data/types';
import { Combobox } from '../components/Select';
import { desktop, exportText, importText, type McpConfig, type Provider } from '../platform';
import { useUpdate } from '../updates';
import { Contas, FontesDados, Head, N8nConexao, McpExtras, MinhaConta } from './Conexoes';
import { AvisosPrefs } from '../components/Avisos';
import { RedeEmpresa } from './RedeEmpresa';
import { LoginEmpresa } from './LoginEmpresa';
import { PlanoAjustes } from './PlanoAjustes';
import { MOSTRA_PLANO } from '../data/plano';
import { AgenteIcone } from '../components/AgenteIcone';
import { EsqueletoLista } from '../components/agentes/Esqueleto';

const PROVIDERS: { id: Provider; name: string; company: string; keyUrl: string; hint: string }[] = [
  { id: 'anthropic', name: 'Claude', company: 'Anthropic', keyUrl: 'https://console.anthropic.com/settings/keys', hint: 'sk-ant-…' },
  { id: 'openai', name: 'ChatGPT', company: 'OpenAI', keyUrl: 'https://platform.openai.com/api-keys', hint: 'sk-…' },
  { id: 'gemini', name: 'Gemini', company: 'Google', keyUrl: 'https://aistudio.google.com/apikey', hint: 'AIza…' },
];

type Sec = 'perfil' | 'plano' | 'login' | 'ia' | 'conta' | 'contas' | 'fontes' | 'n8n' | 'avisos' | 'mcpx' | 'mcp' | 'dados' | 'rede' | 'atualizacoes' | 'desempenho';

export default function Ajustes() {
  const [sec, setSec] = useState<Sec>(() => {
    const s = new URLSearchParams(location.search || location.hash.split('?')[1] || '').get('secao') as Sec | null;
    return !s || (s === 'plano' && !MOSTRA_PLANO) ? 'perfil' : s;
  });
  const item = (k: Sec, label: string) => <button className={sec === k ? 'on' : ''} onClick={() => setSec(k)}>{label}</button>;
  return (
    <Shell>
      <PageHeader title="Ajustes" icon="cog" />
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '220px minmax(0,1fr)', gap: 32, padding: '0 32px 24px' }}>
        <nav className="cfg-nav" aria-label="Seções">
          <span className="lbl mono t3">CONFIGURAÇÕES</span>
          {item('perfil', 'Perfil e aparência')}
          {MOSTRA_PLANO && item('plano', 'Meu plano')}
          {item('login', 'Login da empresa')}
          <span className="lbl mono t3">INTEGRAÇÕES</span>
          {item('contas', 'Contas conectadas')}
          {item('fontes', 'Dados conectados (anúncios e tarefas)')}
          {item('n8n', 'Automações (n8n)')}
          {item('avisos', 'Avisos (mensagens e deploys)')}
          {item('conta', 'Usar minha conta de IA')}
          {item('ia', 'Chaves de API das IAs')}
          {item('mcpx', 'Servidores MCP extras')}
          {item('mcp', 'Conectar ao Claude Desktop')}
          <span className="lbl mono t3">ESTE COMPUTADOR</span>
          {item('desempenho', 'Desempenho')}
          {item('dados', 'Armazenamento')}
          {item('rede', 'Rede da empresa')}
          {item('atualizacoes', 'Atualizações')}
        </nav>
        <div style={{ overflow: 'auto', paddingBottom: 24 }}>
          {sec === 'perfil' && <Perfil />}
          {sec === 'desempenho' && <Desempenho />}
          {sec === 'login' && <LoginEmpresa />}
          {MOSTRA_PLANO && sec === 'plano' && <PlanoAjustes />}
          {sec === 'ia' && <IA />}
          {sec === 'conta' && <MinhaConta />}
          {sec === 'contas' && <Contas />}
          {sec === 'fontes' && <FontesDados />}
          {sec === 'n8n' && <N8nConexao />}
          {sec === 'avisos' && <AvisosPrefs />}
          {sec === 'mcpx' && <McpExtras />}
          {sec === 'mcp' && <Mcp />}
          {sec === 'dados' && <Dados />}
          {sec === 'rede' && <RedeEmpresa />}
          {sec === 'atualizacoes' && <Atualizacoes />}
        </div>
      </div>
    </Shell>
  );
}

function OnlyDesktop() {
  return <div className="card cfg-card t2">Disponível no app de desktop do Windows. Baixe o instalador na página de versões do projeto.</div>;
}

const EXEMPLOS = new Set(SEED_SPACES.map((x) => x.id));
/* ---------- Perfil ---------- */
function Perfil() {
  const me = useTrama((s) => s.me);
  const person = useTrama((s) => s.people[s.me]);
  const setMyName = useTrama((s) => s.setMyName);
  const temExemplos = useTrama((s) => s.spaces.some((x) => EXEMPLOS.has(x.id)));
  const clearDemo = useTrama((s) => s.clearDemo);
  const conta = useTrama((s) => s.conta);
  const role = useMyRole();
  return (
    <section className="cfg-sec">
      <Head tom="voce" icone="user" title="Perfil e aparência" sub="Seu nome aparece como responsável nas etapas que você cria." />
      <div className="card cfg-card perfil-eu">
        <span className="perfil-av"><Avatar id={me} /></span>
        <div className="perfil-dados">
          <label className="perfil-nome">
            <span className="t3">Seu nome</span>
            <input className="field" defaultValue={person?.name} aria-label="Seu nome"
              onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== person?.name) { setMyName(v); notify('Nome salvo.'); } }}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
          </label>
          <div className="perfil-meta">
            <span className="tag mono">{ROLE_LABEL[role].toUpperCase()}</span>
            {conta && <span className="t3">Conta criada em {new Date(conta.criadaEm).toLocaleDateString('pt-BR')}</span>}
            {conta && <button className="btn g sm" title="Copia o código desta conta, para o suporte achar você" onClick={() => { void navigator.clipboard?.writeText(conta.id).then(() => notify('Código da conta copiado.'), () => notify('Não deu para copiar agora. Tente de novo.', 'erro')); }}><Icon name="copy" size={13} />Código da conta</button>}
          </div>
        </div>
      </div>
      <div className="card cfg-card">
        <div className="kv">
          <span className="t3">Aparência</span>
          <FundoOpcoes />
          {temExemplos && <><span className="t3">Espaços de exemplo</span><span><button className="btn" onClick={() => { void perguntar({ titulo: 'Apagar os exemplos?', detalhe: 'Saem os espaços de exemplo e a atividade de demonstração. Os seus espaços continuam.', botao: 'Apagar exemplos', perigo: true, icone: 'trash' }).then((sim) => { if (sim) clearDemo(); }); }}><Icon name="trash" />Apagar exemplos</button></span></>}
        </div>
      </div>
    </section>
  );
}

/* ---------- IAs ---------- */
function IA() {
  const settings = useTrama((s) => s.settings);
  const setSettings = useTrama((s) => s.setSettings);
  const [status, setStatus] = useState<(Record<string, boolean> & { anthropicLogin?: boolean }) | null>(null);
  const [models, setModels] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<Record<string, string>>({});
  const refresh = () => desktop?.ai.status().then(setStatus);
  useEffect(() => { refresh(); }, []);
  if (!desktop) return <section className="cfg-sec"><Head tom="ia" icone="spark" title="Inteligência artificial" sub="Conecte Claude, ChatGPT ou Gemini para a IA desenhar mapas com conteúdo pronto." /><OnlyDesktop /></section>;

  const loadModels = async (p: Provider) => {
    setMsg((m) => ({ ...m, [p]: 'Buscando modelos…' }));
    try {
      const list = await desktop!.ai.models(p);
      setModels((m) => ({ ...m, [p]: list }));
      setMsg((m) => ({ ...m, [p]: `${list.length} modelos disponíveis para esta chave.` }));
      if (!settings.models[p] && list.length) setSettings({ models: { ...useTrama.getState().settings.models, [p]: pickDefault(p, list) } });
    } catch (e) {
      setMsg((m) => ({ ...m, [p]: errText(e) }));
    }
  };

  return (
    <section className="cfg-sec">
      <Head tom="ia" icone="spark" title="Inteligência artificial" sub="Converse com a IA pelo botão Claude (Ctrl+J): ela lê, cria e edita mapas, fluxogramas, notas e o workspace de cada etapa. Tudo pode ser desfeito." />
      <div className="card cfg-card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <Titulo n={3} tom="agente" icone="terminal" dica="Claude Code, Codex, Cursor e outros. Cada um usa a sua própria assinatura.">Agentes de programação</Titulo>
          <button className="btn" onClick={() => abrirPreparo()}>Preparar os agentes</button>
        </div>
      </div>
      {PROVIDERS.map((p) => {
        const on = !!status?.[p.id];
        const list = models[p.id] ?? [];
        const current = settings.models[p.id];
        return (
          <div key={p.id} className="card cfg-card">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row" style={{ gap: 10 }}>
                <span className={on ? 'ok-dot' : 'off-dot'} />
                <span style={{ fontWeight: 600 }}>{p.name}</span>
                <span className="mono t3">{p.company.toUpperCase()}</span>
                {settings.provider === p.id && <span className="tag mono" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>PADRÃO</span>}
              </div>
              <div className="row" style={{ gap: 8 }}>
                {on && settings.provider !== p.id && <button className="btn" onClick={() => setSettings({ provider: p.id })}>Usar por padrão</button>}
                {on && <button className="btn g" onClick={async () => { await desktop!.ai.setKey(p.id, ''); refresh(); }}>Remover chave</button>}
              </div>
            </div>
            <form className="row" style={{ gap: 8, flexWrap: 'nowrap' }} onSubmit={async (e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem('key') as HTMLInputElement;
              if (!input.value.trim()) return;
              await desktop!.ai.setKey(p.id, input.value.trim());
              input.value = '';
              await refresh();
              if (!useTrama.getState().settings.models[p.id] || !status || !Object.values(status).some(Boolean)) setSettings({ provider: p.id });
              loadModels(p.id);
            }}>
              <input name="key" type="password" className="field" style={{ flex: 1 }} placeholder={on ? 'Chave salva. Cole outra para trocar.' : `Chave da API (${p.hint})`} aria-label={`Chave da API do ${p.name}`} autoComplete="off" />
              <button className="btn p">Salvar chave</button>
            </form>
            <div className="kv">
              <span className="t3">Modelo</span>
              <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                <Combobox value={current} suggestions={list} placeholder="Busque a lista ou digite o nome do modelo" style={{ flex: 1 }}
                  onChange={(v) => setSettings({ models: { ...settings.models, [p.id]: v.trim() } })} label={`Modelo do ${p.name}`} />
                <button className="btn" disabled={!on} onClick={() => loadModels(p.id)}>Buscar modelos</button>
              </span>
              <span className="t3">Chave</span>
              <span className="t2">Guardada criptografada neste computador. <a href={p.keyUrl} target="_blank" rel="noreferrer">Criar uma chave</a></span>
            </div>
            {p.id === 'anthropic' && (
              <div className="t2" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
                {status?.anthropicLogin ? <><b>Login detectado:</b> sem chave, o trama usa a conta conectada com <span className="mono">ant auth login</span> neste computador. </> : <>Sem chave? Rode <span className="mono">ant auth login</span> no terminal deste computador e o Claude funciona sem colar nada. </>}
                A assinatura do Claude Desktop não pode ser usada por outros apps; para usar o Claude Desktop com o trama, conecte o MCP abaixo.
              </div>
            )}
            {msg[p.id] && <div className="t2" style={{ fontSize: 13 }}>{msg[p.id]}</div>}
          </div>
        );
      })}
    </section>
  );
}

function pickDefault(p: Provider, list: string[]) {
  if (p === 'anthropic') return list.includes('claude-opus-5-5') ? 'claude-opus-5-5' : list[0];
  if (p === 'openai') return list.find((m) => /^gpt-\d+(\.\d+)?$/.test(m)) ?? list[0];
  return list.find((m) => /^gemini-[\d.]+-pro$/.test(m)) ?? list.find((m) => /pro/.test(m)) ?? list[0];
}
const errText = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

/* ---------- MCP / Claude Desktop ---------- */
function Mcp() {
  const aiLog = useTrama((s) => s.aiLog);
  const [cfg, setCfg] = useState<McpConfig | null>(null);
  const [done, setDone] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => { desktop?.app.info().then((i) => setCfg(i.mcp)); }, []);
  const json = cfg ? JSON.stringify({ mcpServers: { trama: cfg } }, null, 2) : '';
  return (
    <section className="cfg-sec">
      <Head tom="agente" marca={<AgenteIcone a="claude" size={20} mudo />} title="Conectar ao Claude Desktop" sub="Com o servidor MCP do trama, o Claude do seu plano lê os espaços e desenha mapas direto aqui, sem chave de API. Tudo entra como rascunho para revisão." />
      {!desktop ? <OnlyDesktop /> : (
        <div className="card cfg-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="row" style={{ gap: 8 }}><span className="ok-dot" /><span style={{ fontWeight: 600 }}>Servidor MCP local</span></span>
            <button className="btn p" onClick={async () => {
              try { setDone(`Pronto. Configuração gravada em ${await desktop!.mcp.installClaudeDesktop()}. Feche e abra o Claude Desktop.`); } catch (e) { setDone(errText(e)); }
            }}>Instalar no Claude Desktop</button>
          </div>
          {done && <div className="t2" style={{ fontSize: 13 }}>{done}</div>}
          <div className="kv">
            <span className="t3">Ler espaços e mapas</span><span>Permitido</span>
            <span className="t3">Criar rascunhos</span><span>Permitido</span>
            <span className="t3">Aplicar sem revisão</span><span>Desligado. Você aplica no canvas.</span>
          </div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="mono t3">CONFIGURAÇÃO MANUAL (claude_desktop_config.json)</span>
            <button className="btn g" onClick={() => { navigator.clipboard.writeText(json); setCopied(true); setTimeout(() => setCopied(false), 1600); }}>{copied ? 'Copiado' : 'Copiar'}</button>
          </div>
          <pre className="code">{json}</pre>
        </div>
      )}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="row" style={{ justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
          <span style={{ fontWeight: 600 }}>Últimas ações da IA</span>
          <button className="btn g" disabled={!aiLog.length} onClick={() => exportText('registro-ia.json', JSON.stringify(aiLog, null, 2))}>Exportar registro</button>
        </div>
        {aiLog.length === 0 && <div className="t3" style={{ padding: 16, fontSize: 13 }}>Nenhuma ação ainda.</div>}
        {aiLog.slice(0, 30).map((l) => (
          <div key={l.at} className="log-row">
            <span className="mono t3">{new Date(l.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
            <span>{l.action}</span>
            <span className="t2 ell">{l.space}</span>
            <span className="mono t3">{l.via === 'mcp' ? 'MCP' : l.model}</span>
            <span className="t2">{l.result}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Armazenamento ---------- */
function Dados() {
  const [info, setInfo] = useState<{ data: string; files: string } | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { desktop?.app.info().then(setInfo); }, []);
  return (
    <section className="cfg-sec">
      <Head tom="codigo" icone="folder" title="Armazenamento" sub="Seus espaços, quadros e arquivos ficam neste computador. Tudo é salvo sozinho, a cada mudança, e o app guarda cópias de segurança automáticas." />
      <div className="card cfg-card">
        <div className="kv">
          <span className="t3">Pasta dos dados</span><span className="mono" style={{ textTransform: 'none' }}>{info?.data ?? 'Armazenamento do navegador'}</span>
          <span className="t3">Arquivos enviados</span><span className="mono" style={{ textTransform: 'none' }}>{info?.files ?? '—'}</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {desktop && <button className="btn" onClick={() => desktop!.app.openData()}><Icon name="folder" />Abrir pasta</button>}
          <button className="btn" onClick={async () => {
            const s = useTrama.getState();
            const name = `trama-backup-${new Date().toISOString().slice(0, 10)}.json`;
            const r = await exportText(name, JSON.stringify({ state: { people: s.people, me: s.me, spaces: s.spaces, boards: s.boards, activity: s.activity, settings: s.settings, aiLog: s.aiLog, chats: s.chats, chatHistory: s.chatHistory }, version: 0 }));
            if (r) setMsg(`Backup salvo: ${r}`);
          }}><Icon name="upload" />Exportar backup</button>
          <button className="btn" onClick={async () => {
            const text = await importText(['json']);
            if (!text) return;
            try {
              const st = limparBackup(JSON.parse(text), TIPOS_DAQUI);
              if (!(await perguntar({ titulo: 'Trocar tudo pelo backup?', detalhe: 'Os espaços, as pessoas e os ajustes deste computador dão lugar aos do arquivo.', botao: 'Restaurar backup', perigo: true, icone: 'history' }))) return;
              useTrama.setState(st);
              const semPasta = Object.values(st.boards).some((q) => q.nodes.some((n) => n.type === 'dev'));
              setMsg(semPasta ? 'Backup restaurado. Os cards de código vieram sem pasta: escolha a pasta do projeto neste computador.' : 'Backup restaurado.');
            } catch (e) { setMsg(e instanceof SyntaxError ? 'Arquivo não é um backup do trama.' : errText(e)); }
          }}>Restaurar backup</button>
        </div>
        {msg && <div className="t2" style={{ fontSize: 13 }}>{msg}</div>}
      </div>
      {desktop && <Copias />}
    </section>
  );
}

const KIND_LABEL: Record<string, string> = { dados: 'Diária', abertura: 'Ao abrir o app', hora: 'A cada hora', manual: 'Manual', 'antes-de-restaurar': 'Antes de restaurar' };
function Copias() {
  const [list, setList] = useState<{ file: string; at: number; size: number; spaces: number | null }[] | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const load = () => desktop!.backup.list().then(setList);
  useEffect(() => { load(); }, []);
  const shown = all ? list : list?.slice(0, 6);
  return (
    <div className="card cfg-card">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontWeight: 600 }}>Cópias de segurança automáticas</div>
          <div className="t3" style={{ fontSize: 12.5 }}>Uma por dia, uma a cada abertura e uma por hora de uso. Restaurar guarda antes uma cópia do estado atual.</div>
        </div>
        <button className="btn" onClick={async () => { gravarPendentes(); await desktop!.backup.now(); load(); }}><Icon name="plus" />Fazer cópia agora</button>
      </div>
      <div className="bk-list">
        {list == null && <EsqueletoLista n={4} rotulo="Lendo as cópias de segurança" />}
        {list?.length === 0 && <div className="t3" style={{ padding: 8 }}>Nenhuma cópia ainda. A primeira é feita ao abrir o app amanhã, ou agora pelo botão acima.</div>}
        {shown?.map((b) => {
          const kind = Object.keys(KIND_LABEL).find((k) => b.file.startsWith(k + '-')) ?? 'dados';
          return (
            <div key={b.file} className="bk-row">
              <Icon name="history" />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontWeight: 500 }}>{new Date(b.at).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                <span className="t3 mono" style={{ fontSize: 11, marginLeft: 8 }}>{KIND_LABEL[kind].toUpperCase()} · {b.spaces ?? '?'} ESPAÇOS · {(b.size / 1024).toFixed(0)} KB</span>
              </span>
              {confirm === b.file ? (
                <>
                  <button className="btn g" onClick={() => setConfirm(null)}>Cancelar</button>
                  <button className="btn p" onClick={() => desktop!.backup.restore(b.file)}>Confirmar restauração</button>
                </>
              ) : (
                <button className="btn" onClick={() => setConfirm(b.file)}>Restaurar</button>
              )}
            </div>
          );
        })}
      </div>
      {list && list.length > 6 && <button className="btn g" style={{ alignSelf: 'flex-start' }} onClick={() => setAll((v) => !v)}>{all ? 'Mostrar menos' : `Mostrar todas (${list.length})`}</button>}
    </div>
  );
}

/* ---------- Atualizações ---------- */
function Atualizacoes() {
  const u = useUpdate();
  const [version, setVersion] = useState('');
  useEffect(() => { desktop?.app.info().then((i) => setVersion(i.version)); }, []);
  const text: Record<string, string> = {
    checking: 'Procurando atualização…', latest: 'Você está na versão mais recente.', dev: 'Atualização automática só no app instalado.',
    downloading: `Baixando a versão ${u.version ?? ''}${u.percent != null ? ` · ${u.percent}%` : ''}…`, ready: `Versão ${u.version ?? ''} pronta para instalar.`, error: `Não foi possível verificar: ${u.message ?? ''}`,
  };
  return (
    <section className="cfg-sec">
      <Head icone="download" title="Atualizações" sub="O app se atualiza sozinho: procura versão nova ao abrir e a cada hora, baixa em segundo plano e reinicia para instalar depois de um aviso de 60 segundos (nunca no meio de uma gravação ou conversa com a IA). Seus dados ficam salvos antes." />
      {!desktop ? <OnlyDesktop /> : (
        <div className="card cfg-card">
          <div className="kv">
            <span className="t3">Versão instalada</span><span className="mono">{version}</span>
            <span className="t3">Situação</span><span>{u.status ? text[u.status] : 'Ainda não verificado nesta sessão.'}</span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn" onClick={() => desktop!.update.check().then((s) => s.status === 'dev' && useUpdate.setState(s))}>Procurar atualização</button>
            {u.status === 'ready' && <button className="btn p" onClick={() => desktop!.update.install()}>Reiniciar e atualizar</button>}
          </div>
        </div>
      )}
    </section>
  );
}

/** 0.40: modo leve. Liga sozinho em computador com 4 GB ou menos; a pessoa também pode escolher. */
function Desempenho() {
  const { escolha, leve, memoriaAlta, escolher } = useModoLeve();
  const gb = memoriaGB();
  const opcoes: { v: EscolhaLeve; t: string }[] = [{ v: 'auto', t: 'Automático' }, { v: 'sempre', t: 'Sempre leve' }, { v: 'nunca', t: 'Completo' }];
  return (
    <section className="cfg-sec">
      <Head icone="cpu" title="Desempenho" sub="O trama desenha só o que está na tela, guarda as mudanças juntas e põe para dormir as conversas paradas. O modo leve economiza mais." />
      <div className="card cfg-card">
        <div className="kv">
          <span className="t3">Modo leve</span>
          <span className="seg" role="group" aria-label="Modo leve">
            {opcoes.map((o) => <button key={o.v} className={escolha === o.v ? 'on' : ''} aria-pressed={escolha === o.v} onClick={() => { escolher(o.v); notify(o.v === 'nunca' ? 'Modo completo.' : o.v === 'sempre' ? 'Modo leve ligado.' : 'O trama decide pelo computador.'); }}>{o.t}</button>)}
          </span>
          <span className="t3">Agora</span>
          <span>{leve ? 'Leve: menos animação, novelos em desenho simples e até 2 conversas paradas acordadas.' : 'Completo: até 4 conversas paradas acordadas.'}{escolha === 'auto' && gb ? ` Este computador tem ${gb >= 8 ? '8 GB ou mais' : `${gb} GB`} de memória.` : ''}</span>
          {memoriaAlta && <><span className="t3">Memória</span><span>O trama está usando muita memória. As conversas sem aviso dormem até baixar.</span></>}
        </div>
      </div>
    </section>
  );
}
