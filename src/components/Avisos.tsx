/**
 * Avisos na tela: quando chega mensagem no WhatsApp, Slack, Discord, Gmail (e outros abertos em
 * Conversas) ou quando um deploy termina no GitHub, um cartão desliza no canto esquerdo com o ícone
 * do serviço, quem mandou e o começo da mensagem. "Responder" abre a conversa certa.
 *
 * De onde vem cada aviso:
 * - Conversas: o próprio site avisa (o mesmo aviso que ele daria no Chrome). A ponte em
 *   electron/com-preload.cjs entrega título, texto e ícone; nada mais da página é lido.
 *   Se o site só muda o contador do título ("(3) WhatsApp"), vira um aviso de "3 novas".
 * - Deploys: execuções do GitHub Actions dos repositórios que a pessoa escolheu (Ajustes → Avisos).
 * Com o trama minimizado, o aviso também aparece no sistema (Windows/macOS).
 */
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { IconName } from './icons';
import { Titulo } from './Titulo';
import { Icon } from './ui';
import { desktop, type GhRun } from '../platform';
import { COM_SERVICES, serviceOf } from '../data/services';
import { COM_EXEMPLOS } from '../data/store';
import { ServiceGlyph } from '../screens/canvas/EmbedNode';
import { abrirLink } from './NavDentro';
import { guardarHistorico } from '../data/central';

export type Aviso = {
  id: string; svc: string; title: string; body: string; icon?: string; at: number;
  /** Id do aviso dentro do site (para abrir a conversa certa). */
  ref?: string; url?: string; tone?: 'ok' | 'erro' | 'andamento';
  /** Tela do trama que o aviso abre (ex.: /novelos). */
  rota?: string;
  /** O desenho deste aviso, no lugar do que o serviço usa sempre. */
  icone?: IconName;
};
export type AvisoPrefs = {
  on: boolean; previa: boolean; som: boolean; silencio: string[]; repos: string[]; n8n: boolean;
};
const PREFS0: AvisoPrefs = { on: true, previa: true, som: false, silencio: [], repos: [], n8n: true };
const loadPrefs = (): AvisoPrefs => { try { return { ...PREFS0, ...JSON.parse(localStorage.getItem('trama.avisos') || '{}') }; } catch { return PREFS0; } };

type St = {
  list: Aviso[]; prefs: AvisoPrefs; lastBySvc: Record<string, number>;
  push: (a: Omit<Aviso, 'id' | 'at'>) => void; dismiss: (id: string) => void; clear: () => void;
  setPrefs: (p: Partial<AvisoPrefs>) => void;
  /** A pessoa leu as mensagens do serviço em outro lugar (o contador caiu): os cartões dele saem da tela. */
  lidosNoServico: (svc: string) => void;
  /** Central de notificações: os últimos 50 avisos (mesmo os já dispensados da tela) e quando a central foi vista. */
  historico: Aviso[]; vistoEm: number; marcarVisto: () => void; esquecer: (id: string) => void; limparHistorico: () => void;
};
let seq = 0;
const loadVisto = () => { try { return Number(localStorage.getItem('trama.central.visto')) || 0; } catch { return 0; } };
export const useAvisos = create<St>((set, get) => ({
  list: [],
  prefs: loadPrefs(),
  lastBySvc: {},
  historico: [],
  vistoEm: loadVisto(),
  marcarVisto: () => { const t = Date.now(); set({ vistoEm: t }); try { localStorage.setItem('trama.central.visto', String(t)); } catch { /* sem espaço */ } },
  esquecer: (id) => set((s) => ({ historico: s.historico.filter((x) => x.id !== id), list: s.list.filter((x) => x.id !== id) })),
  limparHistorico: () => set({ historico: [] }),
  push: (a) => {
    const p = get().prefs;
    if (!p.on || p.silencio.includes(a.svc)) return;
    const av: Aviso = { ...a, id: `av${Date.now().toString(36)}${seq++}`, at: Date.now() };
    // Mesma conversa de novo: troca o cartão em vez de empilhar.
    set((s) => ({ list: [av, ...s.list.filter((x) => !(x.svc === av.svc && x.title === av.title))].slice(0, 6), lastBySvc: { ...s.lastBySvc, [a.svc]: av.at }, historico: guardarHistorico(s.historico, av, 50) }));
    if (p.som) ding();
    // trama em segundo plano: também avisa pelo sistema.
    if (desktop && !document.hasFocus() && 'Notification' in window) {
      try {
        const sv = serviceOf(a.svc);
        const n = new Notification(`${a.title}${sv && !isSys(a.svc) ? ` · ${sv.name}` : ''}`, { body: p.previa ? a.body : 'Nova mensagem', silent: !p.som, tag: av.id });
        n.onclick = () => { window.focus(); openAviso(av); };
      } catch { /* sistema sem avisos */ }
    }
  },
  dismiss: (id) => set((s) => ({ list: s.list.filter((x) => x.id !== id) })),
  clear: () => set({ list: [] }),
  lidosNoServico: (svc) => set((s) => (s.list.some((x) => x.svc === svc) ? { list: s.list.filter((x) => x.svc !== svc) } : s)),
  setPrefs: (p) => { const prefs = { ...get().prefs, ...p }; set({ prefs }); try { localStorage.setItem('trama.avisos', JSON.stringify(prefs)); } catch { /* sem espaço */ } },
}));

/** Som curto e discreto (gerado na hora, sem arquivo). */
function ding() {
  try {
    const ctx = new AudioContext(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(880, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.09);
    g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.36); o.onended = () => void ctx.close();
  } catch { /* sem áudio */ }
}

/** Quem troca de tela no trama (registrado pelo App). */
let irPara: ((rota: string) => void) | null = null;
export const setAvisoRota = (f: typeof irPara) => { irPara = f; };
/** Quem abre a conversa do aviso (registrado pelo painel Conversas). */
let opener: ((svc: string, ref?: string) => void) | null = null;
export const setAvisoOpener = (f: typeof opener) => { opener = f; };
export function openAviso(a: Aviso) {
  useAvisos.getState().dismiss(a.id);
  if (a.rota) { irPara?.(a.rota); return; }
  if (a.url) { if (desktop) void abrirLink(a.url); else window.open(a.url, '_blank', 'noopener'); return; }
  opener?.(a.svc, a.ref);
}

const ago = (t: number, now: number) => { const s = Math.round((now - t) / 1000); return s < 45 ? 'agora' : s < 3600 ? `${Math.round(s / 60)} min` : new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
const initials = (n: string) => n.replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '•';

const GH = { id: 'github', name: 'GitHub', color: '#1F2328', svg: '<path d="M9 19c-4 1.3-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.7 4.7 0 0 0-1.3-3.2 4.4 4.4 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.3 5.8 2.6 5.8 2.6a4.4 4.4 0 0 0-.1 3.2A4.7 4.7 0 0 0 4.4 9c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>' };
const N8N = { id: 'n8n', name: 'n8n', color: '#EA4B71', svg: '<circle cx="4.5" cy="12" r="2.2"/><circle cx="12" cy="7" r="2.2"/><circle cx="12" cy="17" r="2.2"/><circle cx="19.5" cy="12" r="2.2"/><path d="M6.6 11 10 8M6.6 13 10 16M14.2 7.6l3.3 3M14.2 16.4l3.3-3"/>' };
const TRAMA = { id: 'trama', name: 'Lembrete', color: '#5B6CF0', svg: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9 2.5h6"/>' };
const CRM = { id: 'crm', name: 'CRM', color: '#F0603C', svg: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>' };
const FROTA = { id: 'frota', name: 'Frota', color: '#FF5A36', svg: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/>' };
const svcOf = (id: string) => (id === 'frota' ? FROTA : id === 'github' ? GH : id === 'n8n' ? N8N : id === 'trama' ? TRAMA : id === 'crm' ? CRM : serviceOf(id));
/** Nome do serviço do aviso (para a central de notificações). */
export const nomeDoServico = (id: string) => svcOf(id)?.name;
const isSys = (id: string) => id === 'github' || id === 'n8n' || id === 'trama' || id === 'crm' || id === 'frota' || id === 'debug';
const SYS_ICON: Record<string, 'cpu' | 'clock' | 'flag' | 'terminal' | 'debug'> = { trama: 'clock', frota: 'terminal', crm: 'flag', debug: 'debug' };

function Card({ a, now, idx }: { a: Aviso; now: number; idx: number }) {
  const dismiss = useAvisos((s) => s.dismiss);
  const previa = useAvisos((s) => s.prefs.previa);
  const reduce = useReducedMotion();
  const s = svcOf(a.svc);
  const [hover, setHover] = useState(false);
  const life = a.tone === 'erro' ? 14000 : 8000;
  // Some sozinho depois de alguns segundos; parado enquanto o mouse está em cima.
  useEffect(() => {
    if (hover) return;
    const t = window.setTimeout(() => dismiss(a.id), life);
    return () => window.clearTimeout(t);
  }, [hover, a.id, dismiss, life]);
  const color = a.tone === 'erro' ? '#E5484D' : a.tone === 'ok' ? '#30A46C' : s?.color ?? 'var(--accent)';
  return (
    <motion.div layout className={`av-card${a.tone ? ` t-${a.tone}` : ''}`} role="status" style={{ ['--svc' as string]: color, zIndex: 10 - idx }}
      initial={reduce ? false : { opacity: 0, x: -60, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: -80, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 520, damping: 40 }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <span className="av-side" />
      <div className="av-who">
        {a.icon ? <img className="av-pic" src={a.icon} alt="" referrerPolicy="no-referrer" /> : <span className="av-pic av-ini">{isSys(a.svc) ? <Icon name={a.icone ?? SYS_ICON[a.svc] ?? 'cpu'} size={16} /> : initials(a.title)}</span>}
        {s && <span className="av-svc" title={s.name}><svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: s.color }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: s.svg }} /></span>}
      </div>
      <button className="av-main" onClick={() => openAviso(a)} aria-label={`Abrir: ${a.title}`}>
        <span className="av-top"><b className="ell">{a.title}</b><small>{s?.name} · {ago(a.at, now)}</small></span>
        <span className="av-body">{previa || isSys(a.svc) ? a.body || 'Nova mensagem' : 'Nova mensagem'}</span>
        {(a.rota || (a.svc !== 'trama' && a.svc !== 'crm')) && <span className="av-acts">
          <span className="av-go">{a.rota ? 'Ver' : isSys(a.svc) ? 'Ver execução' : 'Responder'}<Icon name="arrow" size={12} /></span>
        </span>}
      </button>
      <button className="av-x" aria-label="Dispensar aviso" title="Dispensar" onClick={() => dismiss(a.id)}><Icon name="x" size={12} /></button>
      {!reduce && <span className="av-life" style={{ animationDuration: `${life}ms`, animationPlayState: hover ? 'paused' : 'running' }} />}
    </motion.div>
  );
}

/** Pilha de avisos no canto inferior esquerdo. */
export function Avisos() {
  const list = useAvisos((s) => s.list);
  const clear = useAvisos((s) => s.clear);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 20000); return () => window.clearInterval(t); }, []);
  useDeployWatch();
  useN8nWatch();
  const shown = list.slice(0, 4);
  return (
    <div className="avs-stack" aria-live="polite">
      <AnimatePresence initial={false}>
        {shown.map((a, i) => <Card key={a.id} a={a} now={now} idx={i} />)}
      </AnimatePresence>
      {list.length > 1 && (
        <motion.button layout className="av-clear" onClick={clear} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {list.length > 4 ? `+${list.length - 4} · ` : ''}Limpar todos
        </motion.button>
      )}
    </div>
  );
}

/** Deploys: a cada 90 s olha as execuções do GitHub Actions dos repositórios escolhidos. */
function useDeployWatch() {
  const repos = useAvisos((s) => s.prefs.repos);
  const seen = useRef(new Map<number, string>());
  useEffect(() => {
    if (!desktop?.github || !repos.length) return;
    let alive = true;
    let first = true;
    const tick = async () => {
      for (const full of repos) {
        const [owner, repo] = full.split('/');
        if (!owner || !repo) continue;
        let runs: GhRun[] = [];
        try { runs = await desktop!.github.runs(owner, repo); } catch { continue; }
        if (!alive) return;
        for (const r of runs) {
          const state = r.status === 'completed' ? `c:${r.conclusion}` : 'run';
          const before = seen.current.get(r.id);
          seen.current.set(r.id, state);
          // Na primeira leitura só memoriza; avisa o que muda daqui para frente.
          if (first || before === state) continue;
          if (r.status !== 'completed' && before) continue;
          const ok = r.conclusion === 'success';
          const tone: Aviso['tone'] = r.status !== 'completed' ? 'andamento' : ok ? 'ok' : r.conclusion === 'cancelled' || r.conclusion === 'skipped' ? undefined : 'erro';
          const verb = r.status !== 'completed' ? 'começou' : ok ? 'deu certo' : r.conclusion === 'cancelled' ? 'foi cancelado' : 'falhou';
          useAvisos.getState().push({ svc: 'github', title: `${r.name} ${verb}`, body: `${owner}/${repo}${r.branch ? ` · ${r.branch}` : ''}${r.title ? ` — ${r.title}` : ''}${r.actor ? ` · por ${r.actor}` : ''}`, url: r.url, tone });
        }
      }
      first = false;
    };
    void tick();
    const t = window.setInterval(() => void tick(), 90_000);
    return () => { alive = false; window.clearInterval(t); };
  }, [repos]);
}

/** Automações do n8n que falharam: a cada 2 minutos olha as últimas execuções. */
function useN8nWatch() {
  const on = useAvisos((s) => s.prefs.n8n && s.prefs.on);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    if (!desktop?.n8n || !on) return;
    let alive = true;
    let first = true;
    let names = new Map<string, string>();
    const tick = async () => {
      const st = await desktop!.n8n.status().catch(() => null);
      if (!st?.connected || !alive) return;
      const ex = await desktop!.n8n.executions(undefined, 20).catch(() => []);
      if (ex.some((x) => !names.has(x.workflowId))) names = new Map((await desktop!.n8n.workflows().catch(() => [])).map((w) => [w.id, w.name]));
      for (const x of ex) {
        if (seen.current.has(x.id)) continue;
        seen.current.add(x.id);
        if (first || (x.status !== 'error' && x.status !== 'crashed')) continue;
        useAvisos.getState().push({ svc: 'n8n', title: `${names.get(x.workflowId) ?? 'Automação'} falhou`, body: `Execução ${x.id}${x.mode ? ` · ${x.mode}` : ''}. Abra para ver em qual passo parou.`, url: `${st.url}/workflow/${x.workflowId}/executions/${x.id}`, tone: 'erro' });
      }
      first = false;
    };
    void tick();
    const t = window.setInterval(() => void tick(), 120_000);
    return () => { alive = false; window.clearInterval(t); };
  }, [on]);
}

/** Ajustes → Avisos. */
export function AvisosPrefs() {
  const prefs = useAvisos((s) => s.prefs);
  const setPrefs = useAvisos((s) => s.setPrefs);
  const push = useAvisos((s) => s.push);
  const [repo, setRepo] = useState('');
  const list = COM_SERVICES();
  const addRepo = () => {
    const m = /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(repo.trim()) ?? /^([\w.-]+)\/([\w.-]+)$/.exec(repo.trim());
    if (!m) return;
    const full = `${m[1]}/${m[2]}`;
    if (!prefs.repos.includes(full)) setPrefs({ repos: [...prefs.repos, full] });
    setRepo('');
  };
  const sw = (on: boolean, f: () => void, label: string) => (
    <button className={`av-sw${on ? ' on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={f}><i /></button>
  );
  return (
    <div className="av-prefs">
      <div className="av-pref"><span><b>Avisos na tela</b><small>Cartões no canto esquerdo quando chega mensagem ou um deploy termina.</small></span>{sw(prefs.on, () => setPrefs({ on: !prefs.on }), 'Avisos na tela')}</div>
      <div className="av-pref"><span><b>Mostrar o começo da mensagem</b><small>Desligado, o cartão diz só "Nova mensagem" (bom para reuniões e tela compartilhada).</small></span>{sw(prefs.previa, () => setPrefs({ previa: !prefs.previa }), 'Mostrar prévia')}</div>
      <div className="av-pref"><span><b>Som</b><small>Um toque curto a cada aviso.</small></span>{sw(prefs.som, () => setPrefs({ som: !prefs.som }), 'Som')}</div>
      <Titulo n={4} icone="chat">De quais conversas</Titulo>
      <div className="av-svcs">
        {list.map((s) => {
          const on = !prefs.silencio.includes(s.id);
          return (
            <button key={s.id} className={`av-chip${on ? ' on' : ''}`} style={{ ['--svc' as string]: s.color }} aria-pressed={on}
              onClick={() => setPrefs({ silencio: on ? [...prefs.silencio, s.id] : prefs.silencio.filter((x) => x !== s.id) })}>
              <ServiceGlyph s={s} size={14} />{s.name}
            </button>
          );
        })}
      </div>
      <p className="t3" style={{ fontSize: 11.5, margin: '6px 0 0' }}>Funciona com as conversas que você já abriu em Conversas (Ctrl+Shift+M). Elas ficam carregadas em segundo plano, então o aviso chega mesmo com o painel fechado.</p>
      <div className="av-pref"><span><b>Automações do n8n que falharem</b><small>Avisa quando uma automação conectada em Ajustes → Automações (n8n) dá erro.</small></span>{sw(prefs.n8n, () => setPrefs({ n8n: !prefs.n8n }), 'Avisar falhas do n8n')}</div>
      <Titulo n={4} tom="codigo" icone="cpu">Deploys e testes (GitHub Actions)</Titulo>
      <div className="row" style={{ gap: 6 }}>
        <input className="sp-input" value={repo} onChange={(e) => setRepo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addRepo(); }} placeholder="dono/repositorio ou link do GitHub" aria-label="Repositório" style={{ flex: 1 }} />
        <button className="btn sm" onClick={addRepo}>Acompanhar</button>
      </div>
      {prefs.repos.map((r) => (
        <div key={r} className="av-repo"><Icon name="cpu" size={13} /><span className="ell">{r}</span><button className="btn g sm" onClick={() => setPrefs({ repos: prefs.repos.filter((x) => x !== r) })}>Parar</button></div>
      ))}
      <p className="t3" style={{ fontSize: 11.5, margin: '6px 0 0' }}>Usa o GitHub já conectado (GitHub CLI ou token do card do GitHub). Avisa quando uma execução começa, dá certo ou falha.</p>
      {/* Só na demonstração web: no app instalado nada de exemplo. */}
      {COM_EXEMPLOS && <button className="btn sm" style={{ marginTop: 10, alignSelf: 'flex-start' }} onClick={() => push({ svc: 'whatsapp', title: 'Marina (obra)', body: 'Chegou o concreto, pode liberar a equipe do 2º andar?' })}>Ver um aviso de exemplo</button>}
    </div>
  );
}
