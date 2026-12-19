/**
 * Cards do dia a dia: linha do tempo de tarefas e eventos, hábito da semana, calendário do mês
 * e resumo do dia (que lê o próprio quadro). Tudo clicável direto no card, com movimento.
 */
import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useNodesStore, type NodesStore } from '@xyflow/react';
import { Icon } from '../../components/ui';
import type { IconName } from '../../components/icons';
import { useAvisos } from '../../components/Avisos';
import { notify } from '../../components/Notice';
import type { TramaNode, WidgetData } from '../../data/types';
import { useCanvasActions } from './context';

type BodyP = { id: string; data: WidgetData; color: string };
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const DONE = /^(feito|ok|conclu|pronto|done)/i;
const SPRING = { type: 'spring', stiffness: 520, damping: 30 } as const;
const today = () => new Date();
const hhmm = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const Check = () => <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;

/* ---------- Tarefas e eventos (linha do tempo) ---------- */
export function AgendaBody({ id, data, color }: BodyP) {
  const { update } = useCanvasActions();
  const reduce = useReducedMotion();
  const [neu, setNeu] = useState('');
  const [cat, setCat] = useState('');
  const items = data.items ?? [];
  const rows = items.map((it, i) => ({ ...it, i, done: DONE.test(it.s ?? '') })).sort((a, b) => String(a.v ?? '99').localeCompare(String(b.v ?? '99')));
  const cats = [...new Set(items.map((it) => (DONE.test(it.s ?? '') ? '' : it.s ?? '')).filter(Boolean))].slice(0, 4);
  const now = hhmm(today());
  const nextI = rows.find((r) => !r.done && String(r.v ?? '') >= now)?.i ?? rows.find((r) => !r.done)?.i;
  const toggle = (i: number) => update(id, { items: items.map((it, j) => (j === i ? { ...it, s: DONE.test(it.s ?? '') ? undefined : 'feito' } : it)) });
  const add = () => {
    const m = /^\s*(\d{1,2})[:h](\d{2})?\s+(.+)$/.exec(neu);
    const t = (m ? m[3] : neu).trim(); if (!t) return;
    update(id, { items: [...items, { t, v: m ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : now }] }); setNeu('');
  };
  const shown = rows.filter((r) => !cat || r.s === cat);
  return (
    <div className="wg-agenda" style={{ ['--pc' as string]: color }}>
      <small className="wg-ag-date">{today().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</small>
      <b className="wg-ag-title">{data.title || 'Tarefas e eventos'}</b>
      {cats.length > 0 && (
        <div className="wg-ag-cats nodrag">
          <button className={!cat ? 'on' : ''} onClick={(e) => { stop(e); setCat(''); }}>Tudo</button>
          {cats.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={(e) => { stop(e); setCat(c); }}>{c}</button>)}
        </div>
      )}
      <div className="wg-ag-list nowheel">
        <AnimatePresence initial={false}>
          {shown.map((r) => (
            <motion.div key={`${r.i}-${r.t}`} layout={!reduce} className={`wg-ag-row${r.done ? ' done' : ''}${r.i === nextI ? ' next' : ''}`}
              initial={reduce ? false : { opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={SPRING}>
              <span className="wg-ag-time mono">{r.v ?? ''}</span>
              <button className="wg-ag-dot nodrag" aria-label={r.done ? `Desmarcar ${r.t}` : `Marcar ${r.t} como feito`} onClick={(e) => { stop(e); toggle(r.i); }} onDoubleClick={stop}>
                <AnimatePresence>{r.done && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={SPRING}><Check /></motion.span>}</AnimatePresence>
              </button>
              <span className="wg-ag-t ell">{r.t}</span>
            </motion.div>
          ))}
        </AnimatePresence>
        {!rows.length && <span className="t3" style={{ fontSize: 12 }}>Escreva abaixo: “15:30 Reunião com cliente”.</span>}
      </div>
      <form className="wg-ag-new nodrag" onSubmit={(e) => { e.preventDefault(); add(); }} onDoubleClick={stop}>
        <Icon name="plus" size={13} />
        <input value={neu} onChange={(e) => setNeu(e.target.value)} placeholder="15:30 Nova tarefa" aria-label="Nova tarefa" onKeyDown={stop} />
      </form>
    </div>
  );
}

/* ---------- Hábito da semana ---------- */
const WEEK = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export function HabitBody({ id, data, color }: BodyP) {
  const { update } = useCanvasActions();
  const week = WEEK.map((_, i) => Number(data.values?.[i] ?? 0));
  const todayI = (today().getDay() + 6) % 7;
  const total = Number(data.value ?? 0), goal = Number(data.max ?? 0);
  const toggle = (i: number) => { const on = week[i] >= 1; update(id, { values: week.map((v, j) => (j === i ? (on ? 0 : 1) : v)), value: Math.max(0, total + (on ? -1 : 1)) }); };
  const doneWeek = week.filter((v) => v >= 1).length;
  return (
    <div className="wg-habit" style={{ ['--pc' as string]: color }}>
      <div className="wg-hb-hd">
        <span className="wg-hb-ic"><Icon name={(data.icon as IconName) in ICON_OK ? (data.icon as IconName) : 'target'} size={18} /></span>
        <span className="grow" style={{ minWidth: 0 }}>
          <b className="ell">{data.title || 'Novo hábito'}</b>
          <small>{data.sub || 'Diário'} · Feito <b>{total}</b>{goal ? <span>/{goal}</span> : null}</small>
        </span>
        <span className="wg-hb-wk mono" title="Feitos nesta semana">{doneWeek}/7</span>
      </div>
      <div className="wg-hb-days nodrag">
        {WEEK.map((d, i) => {
          const on = week[i] >= 1;
          return (
            <button key={d} className={`wg-hb-day${on ? ' on' : ''}${i === todayI ? ' today' : ''}`} aria-pressed={on} aria-label={`${d}${on ? ' feito' : ''}`} onClick={(e) => { stop(e); toggle(i); }} onDoubleClick={stop}>
              <small>{d}</small>
              <span><AnimatePresence>{on && <motion.i initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={SPRING}><Check /></motion.i>}</AnimatePresence></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
const ICON_OK: Partial<Record<IconName, 1>> = { target: 1, leaf: 1, book: 1, sun: 1, clock: 1, flag: 1, spark: 1, check: 1, users: 1, cal: 1, pen: 1 };

/* ---------- Calendário do mês ---------- */
const pad = (n: number) => String(n).padStart(2, '0');
/** "12/05", "12/05/2026", "2026-05-12" ou "12" → dia do mês mostrado (ou null). */
function dayIn(v: string | undefined, y: number, m: number) {
  const s = String(v ?? '').trim();
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (r) return Number(r[1]) === y && Number(r[2]) === m + 1 ? Number(r[3]) : null;
  r = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/.exec(s);
  if (r) return Number(r[2]) === m + 1 && (!r[3] || Number(r[3]) % 100 === y % 100) ? Number(r[1]) : null;
  return /^\d{1,2}$/.test(s) ? Number(s) : null;
}
export function MonthBody({ id, data, color }: BodyP) {
  const { update } = useCanvasActions();
  const reduce = useReducedMotion();
  const t = today();
  const [off, setOff] = useState(0);
  const [dir, setDir] = useState(1);
  const cur = new Date(t.getFullYear(), t.getMonth() + off, 1);
  const y = cur.getFullYear(), m = cur.getMonth();
  const first = (cur.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const items = data.items ?? [];
  const marks = new Map<number, string[]>();
  items.forEach((it) => { const d = dayIn(it.v, y, m); if (d) marks.set(d, [...(marks.get(d) ?? []), it.t]); });
  const key = (d: number) => `${pad(d)}/${pad(m + 1)}/${y}`;
  const toggle = (d: number) => {
    const blank = (it: { t: string; v?: string }) => dayIn(it.v, y, m) === d && !it.t;
    if (items.some(blank)) update(id, { items: items.filter((it) => !blank(it)) });
    else if (!marks.has(d)) update(id, { items: [...items, { t: '', v: key(d) }] });
  };
  const go = (n: number) => { setDir(n); setOff((o) => o + n); };
  const done = Number(data.value ?? marks.size), goal = Number(data.max ?? 0);
  const list = [...marks].filter(([, ts]) => ts.some(Boolean)).sort((a, b) => a[0] - b[0]).slice(0, 3);
  return (
    <div className="wg-month" style={{ ['--pc' as string]: color }}>
      <div className="wg-mo-hd">
        <b className="ell">{data.title || 'Calendário'}</b>
        <span className="wg-mo-nav nodrag">
          <button aria-label="Mês anterior" onClick={(e) => { stop(e); go(-1); }} onDoubleClick={stop}>‹</button>
          <span className="mono">{cur.toLocaleDateString('pt-BR', { month: 'long' }).toUpperCase()}{y !== t.getFullYear() ? ` ${y}` : ''}</span>
          <button aria-label="Próximo mês" onClick={(e) => { stop(e); go(1); }} onDoubleClick={stop}>›</button>
        </span>
      </div>
      <div className="wg-mo-w">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}</div>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.div key={`${y}-${m}`} className="wg-mo-g nodrag"
          initial={reduce ? false : { opacity: 0, x: 26 * dir }} animate={{ opacity: 1, x: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: -26 * dir }} transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}>
          {Array.from({ length: first }, (_, i) => <i key={`e${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = i + 1; const mk = marks.get(d);
            const isToday = off === 0 && d === t.getDate();
            return (
              <button key={d} className={`${mk ? 'on' : ''}${isToday ? ' today' : ''}`} title={mk?.filter(Boolean).join(' · ') || undefined} onClick={(e) => { stop(e); toggle(d); }} onDoubleClick={stop}>
                {d}{mk?.some(Boolean) && <u />}
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>
      {goal > 0 ? (
        <div className="wg-mo-prog"><i style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} /><span>Feito <b>{done}</b>/{goal}</span></div>
      ) : list.length > 0 && (
        <div className="wg-mo-list">{list.map(([d, ts]) => <span key={d} className="ell"><b className="mono">{pad(d)}</b>{ts.filter(Boolean).join(' · ')}</span>)}</div>
      )}
    </div>
  );
}

/* ---------- Resumo do dia (lê o quadro) ---------- */
const DONE_ST = /^(conclu|pronto|feito|resolvid|aprovad|entregue|done|ganh|fechad|ok$)/i;
type Line = { ic: IconName; c: string; t: string; s: string };
function summarize(nodes: TramaNode[]): Line[] {
  const out: Line[] = [];
  const cards = nodes.filter((n) => n.type === 'card');
  if (cards.length) {
    const open = cards.filter((n) => !DONE_ST.test(String((n.data as { status?: string }).status ?? '')));
    const hi = open.filter((n) => (n.data as { priority?: string }).priority === 'alta').length;
    out.push({ ic: 'check', c: 'azul', t: `${open.length} ${open.length === 1 ? 'card em aberto' : 'cards em aberto'}`, s: hi ? `${hi} com prioridade alta` : `de ${cards.length} no quadro` });
  }
  const ag = nodes.filter((n) => n.type === 'widget' && (n.data as { kind?: string }).kind === 'agenda').flatMap((n) => (n.data as WidgetData).items ?? []);
  if (ag.length) {
    const now = hhmm(new Date());
    const left = ag.filter((i) => !DONE.test(i.s ?? '')).sort((a, b) => String(a.v).localeCompare(String(b.v)));
    const nx = left.find((i) => String(i.v ?? '') >= now) ?? left[0];
    out.push({ ic: 'cal', c: 'verde', t: `${left.length} ${left.length === 1 ? 'compromisso hoje' : 'compromissos hoje'}`, s: nx ? `Próximo: ${nx.t}${nx.v ? ` às ${nx.v}` : ''}` : 'Tudo feito por hoje' });
  }
  const steps = nodes.filter((n) => n.type === 'step');
  const chk = nodes.filter((n) => n.type === 'checklist').flatMap((n) => (n.data as { items?: { done: boolean }[] }).items ?? []);
  const total = steps.length + chk.length + cards.length;
  if (total) {
    const ok = steps.filter((n) => (n.data as { status?: string; done?: boolean }).status === 'ok' || (n.data as { done?: boolean }).done).length + chk.filter((i) => i.done).length + cards.filter((n) => DONE_ST.test(String((n.data as { status?: string }).status ?? ''))).length;
    out.push({ ic: 'target', c: 'roxo', t: 'Andamento do quadro', s: `${Math.round((ok / total) * 100)}% concluído (${ok} de ${total})` });
  }
  const bases = nodes.filter((n) => n.type === 'dev' && (n.data as { nt?: unknown }).nt);
  if (bases.length) {
    const rows = bases.reduce((a, n) => a + ((n.data as { nt: { rows: unknown[] } }).nt.rows?.length ?? 0), 0);
    out.push({ ic: 'plug', c: 'laranja', t: `${bases.length} ${bases.length === 1 ? 'base conectada' : 'bases conectadas'}`, s: `${rows} linhas no total` });
  }
  return out;
}
const lineIcon = (t: string): [IconName, string] => /tarefa|card|fazer/i.test(t) ? ['check', 'azul'] : /evento|reuni|agenda|compromisso/i.test(t) ? ['cal', 'verde'] : /meta|progresso|andamento/i.test(t) ? ['target', 'roxo'] : /ia|ideia|dica|insight/i.test(t) ? ['spark', 'rosa'] : ['flag', 'laranja'];
export function DayBody({ data, color }: BodyP) {
  const reduce = useReducedMotion();
  const manual = (data.items ?? []).length > 0;
  const sig = useNodesStore((s: NodesStore) => (manual ? '' : JSON.stringify(summarize(s.nodes as TramaNode[]))));
  const lines: Line[] = useMemo(() => (manual ? (data.items ?? []).map((it) => { const [ic, c] = lineIcon(it.t); return { ic, c, t: it.t, s: it.v ?? '' }; }) : (JSON.parse(sig || '[]') as Line[])), [manual, sig, data.items]);
  const d = today();
  const remind = () => {
    useAvisos.getState().push({ svc: 'trama', title: data.title || 'Resumo do dia', body: lines.map((l) => `${l.t}${l.s ? ` · ${l.s}` : ''}`).join('\n') || 'Nada pendente por hoje.', tone: 'ok' });
    notify('Lembrete enviado para os avisos.');
  };
  return (
    <div className="wg-day" style={{ ['--pc' as string]: color }}>
      <div className="wg-dy-hd"><span className="wg-dy-ic"><Icon name="sun" size={17} /></span><b className="ell">{data.title || 'Meu dia'}</b></div>
      <small className="wg-dy-k">RESUMO DO DIA{manual ? '' : ' · LIDO DO QUADRO'}</small>
      <b className="wg-dy-date">{d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())}</b>
      <div className="wg-dy-rows">
        {lines.map((l, i) => (
          <motion.div key={l.t} className="wg-dy-row" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, ...SPRING }}>
            <span className="wg-dy-ric" style={{ color: `var(--c-${l.c}-ln)` }}><Icon name={l.ic} size={17} /></span>
            <span style={{ minWidth: 0 }}><b className="ell">{l.t}</b><small className="ell">{l.s}</small></span>
          </motion.div>
        ))}
        {!lines.length && <span className="t3" style={{ fontSize: 12 }}>Quando o quadro tiver cards, etapas ou uma agenda, o resumo aparece aqui sozinho.</span>}
      </div>
      <button className="wg-dy-btn nodrag" onClick={(e) => { stop(e); remind(); }} onDoubleClick={stop}><Icon name="clock" size={14} />Lembrar-me</button>
    </div>
  );
}
