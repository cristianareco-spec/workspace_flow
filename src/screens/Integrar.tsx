import { useEffect, useMemo, useState } from 'react';
import { useBoasvindas } from './boasvindasLoja';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { create } from 'zustand';
import { desktop } from '../platform';
import { live } from '../ai/live';
import { Icon } from '../components/ui';
import { useAccounts } from './canvas/EmbedNode';
import { useConversas } from '../components/Conversas';
import { abrirLink } from '../components/NavDentro';
import { fraseDoErro } from '../data/voz';
import { BotaoCarregando, SeloPlano } from '../components/plano';
import { useTemAcesso } from '../data/planos';

/** Tela "Conecte suas ferramentas": abre sozinha na primeira vez e pela barra lateral depois. */
const SEEN = 'trama.integrar.visto';
export const useIntegrar = create<{ open: boolean; show: () => void; hide: () => void }>((set) => ({
  // Abre sozinha só no app de desktop, onde as conexões funcionam.
  open: (() => { try { return !!desktop && !localStorage.getItem(SEEN); } catch { return false; } })(),
  show: () => set({ open: true }),
  hide: () => { try { localStorage.setItem(SEEN, '1'); } catch { /* sem armazenamento */ } set({ open: false }); },
}));

type Via = 'chave' | 'conta' | 'ajustes' | 'conversas';
type Tool = {
  id: string; name: string; mark: string; color: string; group: 'Vendas e CRM' | 'Marketing' | 'Trabalho' | 'Conversas' | 'IA e automação';
  what: string; via: Via; secao?: string; label?: string; ph?: string; link?: string;
  /** O que o trama passa a poder fazer e o que nunca faz. */
  can: string[]; never: string[];
};
const NEVER_KEY = ['Guardar a chave fora do cofre deste computador', 'Enviar seus dados para um servidor do trama'];
const NEVER_LOGIN = ['Ver ou guardar a sua senha', 'Agir sem você pedir'];
const TOOLS: Tool[] = [
  { id: 'hubspot', name: 'HubSpot', mark: 'Hs', color: '#FF7A59', group: 'Vendas e CRM', via: 'chave', label: 'Token do app privado', ph: 'pat-…', link: 'https://app.hubspot.com/l/private-apps',
    what: 'Negócios do funil no card de CRM.', can: ['Ler os negócios, etapas e valores', 'Avisar quando um negócio muda de etapa', 'Alimentar gráficos de vendas'], never: ['Alterar ou apagar negócios', ...NEVER_KEY] },
  { id: 'pipedrive', name: 'Pipedrive', mark: 'Pd', color: '#017737', group: 'Vendas e CRM', via: 'chave', label: 'Token pessoal de API', ph: '', link: 'https://app.pipedrive.com/settings/api',
    what: 'Negócios do funil no card de CRM.', can: ['Ler os negócios, etapas e valores', 'Avisar quando um negócio muda de etapa', 'Alimentar gráficos de vendas'], never: ['Alterar ou apagar negócios', ...NEVER_KEY] },
  { id: 'notion', name: 'Notion', mark: 'N', color: '#111111', group: 'Vendas e CRM', via: 'chave', label: 'Chave da integração', ph: 'ntn_…', link: 'https://www.notion.so/profile/integrations',
    what: 'Bases de dados (inclusive um CRM) como card.', can: ['Ler as bases que você compartilhar com a integração', 'Mostrar como tabela, quadro ou lista', 'Alimentar gráficos e o CRM de vendas'], never: ['Editar ou apagar páginas', ...NEVER_KEY] },
  { id: 'meta', name: 'Meta Ads', mark: 'M', color: '#0866FF', group: 'Marketing', via: 'chave', label: 'Token de acesso', ph: 'EAAB…', link: 'https://business.facebook.com/settings/system-users',
    what: 'Investimento, leads e ROAS reais.', can: ['Ler investimento, alcance, cliques e compras', 'Alimentar gráficos por dia e por campanha'], never: ['Criar, pausar ou editar anúncios', ...NEVER_KEY] },
  { id: 'gads', name: 'Google Ads', mark: 'G', color: '#34A853', group: 'Marketing', via: 'ajustes', secao: 'fontes',
    what: 'Cliques, conversões e ROAS reais.', can: ['Ler investimento, cliques e conversões', 'Alimentar gráficos por dia e por campanha'], never: ['Criar, pausar ou editar campanhas', ...NEVER_KEY] },
  { id: 'clickup', name: 'ClickUp', mark: 'Cu', color: '#7B68EE', group: 'Trabalho', via: 'chave', label: 'Token pessoal', ph: 'pk_…', link: 'https://app.clickup.com/settings/apps',
    what: 'Listas de tarefas como card.', can: ['Ler listas e tarefas', 'Mudar o status e criar tarefas quando você pedir', 'Alimentar gráficos de progresso'], never: ['Apagar tarefas', ...NEVER_KEY] },
  { id: 'github', name: 'GitHub', mark: 'Gh', color: '#24292F', group: 'Trabalho', via: 'chave', label: 'Token (só leitura)', ph: 'github_pat_…', link: 'https://github.com/settings/personal-access-tokens',
    what: 'Pull requests e deploys no quadro.', can: ['Ler pull requests, arquivos alterados e execuções', 'Avisar quando um deploy termina'], never: ['Escrever no repositório', ...NEVER_KEY] },
  { id: 'google', name: 'Google', mark: 'G', color: '#4285F4', group: 'Trabalho', via: 'conta',
    what: 'Docs, Planilhas, Drive e Agenda.', can: ['Abrir seus arquivos dentro do quadro, com edição', 'Manter a sessão só neste computador'], never: NEVER_LOGIN },
  { id: 'microsoft', name: 'Microsoft 365', mark: 'Ms', color: '#0078D4', group: 'Trabalho', via: 'conta',
    what: 'Word, Excel, Teams e Power BI.', can: ['Abrir seus arquivos dentro do quadro, com edição', 'Manter a sessão só neste computador'], never: NEVER_LOGIN },
  { id: 'figma', name: 'Figma', mark: 'F', color: '#A259FF', group: 'Trabalho', via: 'conta',
    what: 'Arquivos de design no quadro.', can: ['Abrir seus arquivos dentro do quadro', 'Manter a sessão só neste computador'], never: NEVER_LOGIN },
  { id: 'whatsapp', name: 'WhatsApp', mark: 'W', color: '#25D366', group: 'Conversas', via: 'conversas',
    what: 'Fica logado pelo QR code.', can: ['Abrir o WhatsApp Web no painel Conversas', 'Mostrar avisos de mensagens novas', 'Manter a sessão só neste computador'], never: ['Ler conversas em segundo plano', 'Enviar mensagens sem você pedir'] },
  { id: 'slack', name: 'Slack', mark: 'S', color: '#4A154B', group: 'Conversas', via: 'conversas',
    what: 'Canais e mensagens diretas.', can: ['Abrir o Slack no painel Conversas', 'Mostrar avisos de mensagens novas'], never: NEVER_LOGIN },
  { id: 'discord', name: 'Discord', mark: 'D', color: '#5865F2', group: 'Conversas', via: 'conversas',
    what: 'Servidores e mensagens.', can: ['Abrir o Discord no painel Conversas', 'Mostrar avisos de mensagens novas'], never: NEVER_LOGIN },
  { id: 'claude', name: 'Claude', mark: 'C', color: '#D97757', group: 'IA e automação', via: 'ajustes', secao: 'conta',
    what: 'A IA que desenha e edita os quadros.', can: ['Criar e editar cards quando você pedir', 'Ler o quadro aberto para responder'], never: ['Agir fora do quadro sem você pedir', 'Guardar a chave fora do cofre'] },
  { id: 'n8n', name: 'n8n', mark: 'n8', color: '#EA4B71', group: 'IA e automação', via: 'ajustes', secao: 'n8n',
    what: 'Automações que rodam no seu n8n.', can: ['Listar, criar e ativar automações', 'Mostrar as últimas execuções'], never: ['Rodar automações fora do seu n8n', ...NEVER_KEY] },
];
const GROUPS = ['Vendas e CRM', 'Marketing', 'Trabalho', 'Conversas', 'IA e automação'] as const;
/** Erro na voz do trama (src/data/voz.ts): o que aconteceu e o próximo passo. */
const errText = (e: unknown) => fraseDoErro(e);

function useStatus(open: boolean) {
  const acc = useAccounts();
  const [st, setSt] = useState<Record<string, boolean>>({});
  const load = () => {
    if (!desktop) return;
    void Promise.allSettled([desktop.dados.status(), desktop.notion.status(), desktop.github.status(), desktop.n8n.status(), desktop.agents.status(), desktop.ai.status()]).then(([d, n, g, w, a, ai]) => {
      const v = <T,>(r: PromiseSettledResult<T>) => (r.status === 'fulfilled' ? r.value : null);
      const dd = v(d), ag = v(a), ia = v(ai);
      setSt({
        meta: !!dd?.meta, gads: !!dd?.gads, clickup: !!dd?.clickup, hubspot: !!dd?.hubspot, pipedrive: !!dd?.pipedrive,
        notion: !!v(n)?.token, github: !!(v(g)?.token || v(g)?.cli), n8n: !!v(w)?.connected,
        claude: !!(ia?.anthropic || ia?.anthropicLogin || ag?.some((x) => x.id === 'claude' && x.loggedIn)),
      });
    });
  };
  useEffect(() => { if (open) load(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => ({ ...st, ...Object.fromEntries(Object.entries(acc ?? {}).filter(([k]) => !(k in st)).map(([k, v]) => [k, !!v])) }), [st, acc]);
  return [all, load] as const;
}

const Mark = ({ t, size = 44 }: { t: Tool; size?: number }) => (
  <span className="itg-mark" style={{ width: size, height: size, background: t.color, fontSize: size * 0.36 }}>{t.mark}</span>
);

export function Integrar() {
  const open = useIntegrar((s) => s.open);
  const hide = useIntegrar((s) => s.hide);
  const reduce = useReducedMotion();
  const automacoes = useTemAcesso('automacoes');
  const [st, reload] = useStatus(open);
  const [pick, setPick] = useState<Tool | null>(null);
  const [q, setQ] = useState('');
  const on = TOOLS.filter((t) => st[t.id]).length;
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !useBoasvindas.getState().aberto) { if (pick) setPick(null); else hide(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [open, pick, hide]);
  // 0.40.1 (QA): com as boas-vindas abertas, espera elas fecharem (antes abria uma por cima da outra)
  const bvAberto = useBoasvindas((st) => st.aberto);
  const list = TOOLS.filter((t) => !q.trim() || `${t.name} ${t.what} ${t.group}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <AnimatePresence>
      {open && !bvAberto && (
        <motion.div className="itg-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onMouseDown={(e) => { if (e.target === e.currentTarget) hide(); }}>
          <motion.div className="itg" role="dialog" aria-modal="true" aria-label="Conecte suas ferramentas"
            initial={reduce ? false : { opacity: 0, y: 28, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
            <aside className="itg-wall">
              <div className="itg-tiles" aria-hidden="true">
                {TOOLS.map((t, i) => (
                  <motion.span key={t.id} className={`itg-tile${st[t.id] ? ' on' : ''}`} style={{ background: t.color }}
                    initial={reduce ? false : { opacity: 0, scale: 0.4, rotate: -12 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.08 + i * 0.035 }}
                    whileHover={{ scale: 1.12, rotate: 4 }}>{t.mark}</motion.span>
                ))}
              </div>
              <h2>Conecte suas ferramentas</h2>
              <p>Traga para o trama o que você já usa. Cada conexão mostra o que o trama pode fazer antes de você aceitar.</p>
              <div className="itg-meter"><i style={{ width: `${(on / TOOLS.length) * 100}%` }} /></div>
              <small>{on} de {TOOLS.length} conectadas</small>
            </aside>
            <section className="itg-main">
              <header className="itg-hd">
                <label className="itg-search"><Icon name="search" size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar ferramenta" aria-label="Buscar ferramenta" /></label>
                <button className="btn g i" onClick={hide} aria-label="Fechar"><Icon name="x" /></button>
              </header>
              <div className="itg-list">
                {!desktop && <div className="itg-note"><Icon name="lock" size={15} />As conexões funcionam no app de desktop do trama. Aqui no navegador você pode ver o que cada uma faz.</div>}
                {GROUPS.map((g) => {
                  const items = list.filter((t) => t.group === g);
                  if (!items.length) return null;
                  return (
                    <div key={g}>
                      <div className="itg-g">{g.toUpperCase()}</div>
                      {items.map((t, i) => (
                        <motion.button key={t.id} className="itg-row" onClick={() => setPick(t)}
                          initial={reduce ? false : { opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.03 }} whileTap={{ scale: 0.985 }}>
                          <Mark t={t} size={38} />
                          <span className="itg-rt"><b>{t.name}</b><small>{t.what}</small></span>
                          {st[t.id] ? <span className="itg-chip on"><i />Conectado</span> : t.id === 'n8n' && !automacoes ? <SeloPlano recurso="automacoes" /> : <span className="itg-chip">Conectar</span>}
                        </motion.button>
                      ))}
                    </div>
                  );
                })}
                {!list.length && <div className="itg-note">Nada encontrado. Dá para ligar outras ferramentas por MCP em Ajustes.</div>}
              </div>
              <footer className="itg-ft">
                <span className="t3">Você pode voltar aqui pela barra lateral, em Integrações.</span>
                <button className="btn p" onClick={hide}>{on ? 'Continuar' : 'Pular por agora'}</button>
              </footer>
            </section>
            <AnimatePresence>
              {pick && <Permit key={pick.id} t={pick} on={!!st[pick.id]} close={() => setPick(null)} done={() => { reload(); }} leave={hide} />}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Janela "Conectar X ao trama": o que o trama passa a poder fazer, o que nunca faz e o passo para conectar. */
function Permit({ t, on, close, done, leave }: { t: Tool; on: boolean; close: () => void; done: () => void; leave: () => void }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState(false);
  const setChave = async (value: string | null) => {
    if (!desktop) return;
    if (t.id === 'notion') await desktop.notion.setToken(value ?? '');
    else if (t.id === 'github') await desktop.github.setToken(value ?? '');
    else await desktop.dados.setKey(t.id as 'meta' | 'clickup' | 'hubspot' | 'pipedrive', value == null ? null : { token: value });
  };
  const go = async () => {
    setMsg(''); setBusy(true);
    try {
      if (t.via === 'chave') { await setChave(key.trim()); setKey(''); setOk(true); setMsg('Conectado. A chave ficou guardada no cofre deste computador.'); done(); }
      else if (t.via === 'conta') { await desktop!.accounts.connect(t.id); setMsg('A página oficial abriu no navegador do trama. Entre por lá; a sessão fica só neste computador.'); done(); }
      else if (t.via === 'conversas') { leave(); useConversas.getState().toggle(); }
      else { leave(); live.navigate?.(`/ajustes?secao=${t.secao}`); }
    } catch (e) { setMsg(errText(e)); }
    setBusy(false);
  };
  const off = async () => { setBusy(true); try { await setChave(null); setOk(false); setMsg('Desconectado. A chave foi apagada do cofre.'); done(); } catch (e) { setMsg(errText(e)); } setBusy(false); };
  const action = t.via === 'chave' ? (on ? 'Trocar a chave' : 'Permitir e conectar') : t.via === 'conta' ? 'Entrar pela página oficial' : t.via === 'conversas' ? 'Abrir Conversas' : 'Abrir em Ajustes';
  return (
    <motion.div className="itg-pback" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <motion.div className="itg-permit" role="dialog" aria-label={`Conectar ${t.name} ao trama`}
        initial={{ opacity: 0, y: 24, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.96 }} transition={{ type: 'spring', stiffness: 380, damping: 28 }}>
        <div className="itg-pair">
          <Mark t={t} size={52} />
          <span className="itg-dots"><i /><i /><i /></span>
          <span className="itg-mark trama" style={{ width: 52, height: 52 }}>T</span>
        </div>
        <h3>Conectar {t.name} ao trama</h3>
        <div className="itg-perm">
          <div className="itg-ph">O TRAMA VAI PODER</div>
          {t.can.map((c) => <div key={c} className="itg-pl yes"><span>✓</span>{c}</div>)}
          <div className="itg-ph" style={{ marginTop: 10 }}>O TRAMA NUNCA VAI</div>
          {t.never.map((c) => <div key={c} className="itg-pl no"><span>✕</span>{c}</div>)}
        </div>
        {t.via === 'chave' && desktop && (
          <div className="itg-key">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="t2" style={{ fontSize: 12.5 }}>{t.label}</span>
              {t.link && <button className="itg-lk" onClick={() => void abrirLink(t.link!)}>Onde pegar a chave</button>}
            </div>
            <input className="field" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={on ? 'Guardada no cofre (cole outra para trocar)' : t.ph} aria-label={t.label}
              onKeyDown={(e) => { if (e.key === 'Enter' && key.trim()) void go(); }} />
          </div>
        )}
        {msg && <motion.div className={`itg-msg${ok ? ' ok' : ''}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>{msg}</motion.div>}
        <div className="itg-pa">
          {on && t.via === 'chave' && <button className="btn g" disabled={busy} onClick={() => void off()}>Desconectar</button>}
          <span style={{ flex: 1 }} />
          <button className="btn" onClick={close}>{ok ? 'Fechar' : 'Cancelar'}</button>
          <BotaoCarregando carregando={busy} disabled={!desktop || (t.via === 'chave' && !key.trim())} onClick={() => void go()}>{action}</BotaoCarregando>
        </div>
      </motion.div>
    </motion.div>
  );
}
