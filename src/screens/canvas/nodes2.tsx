/**
 * Cards ricos do canvas: card de projeto, hub (fonte das ligações), janela de app,
 * grupo de serviços (com portas por linha), pin de dispositivo e widgets de painel.
 */
import { GraficoDoWidget } from '../../components/agentes/Graficos';
import { LiveBadge, PrimeiraBusca, useLiveData } from '../../data/liveData';
import { PhotoPick } from './PhotoPick';
import { CropArt } from './cropArt';
import { CROP_INFO, type CropKey } from '../../data/crops';
import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Handle, Position, useReactFlow } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { useTrama } from '../../data/store';
import { usePerfil } from '../../data/perfil';
import { ICONS, type IconName } from '../../components/icons';
import { Markdown } from '../../components/Markdown';
import type { AppData, CardData, ColorName, GroupData, GroupRow, HubData, PinCat, PinData, WidgetData } from '../../data/types';
import { COLORS } from '../../data/types';
import { techIcon } from '../../data/techIcons';
import { useCanvasActions, useCanvasUI } from './context';
import { EditArea, EditLine, Ports, Resizer, styleOf, useBorn, type P } from './nodes';
import { AgendaBody, DayBody, HabitBody, MonthBody } from './DayWidgets';
import { OperacaoBody } from './OperacaoWidget';

/* ---------- Ajudantes ---------- */

/** Cor de traço/realce: acento ou a cor de linha da paleta. */
export const lnVar = (c?: ColorName | 'acento' | 'tinta') => (!c || c === 'acento' ? 'var(--accent)' : c === 'tinta' ? 'var(--text)' : `var(--c-${c}-ln)`);

/** Ícone por nome: primeiro os ícones de diagrama (TECH_ICONS), depois os do app. */
export function Glyph({ name, size = 16, style, className }: { name?: string; size?: number; style?: CSSProperties; className?: string }) {
  if (!name) return null;
  const ti = techIcon(name);
  if (ti) return <svg className={`glyph ${className ?? ''}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={style} dangerouslySetInnerHTML={{ __html: ti.svg }} />;
  if (name in ICONS) return <Icon name={name as IconName} size={size} className={className} style={style} />;
  return null;
}

const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };
const AV_COLORS = COLORS.filter((c) => c !== 'branco' && c !== 'cinza');
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
export function Person({ name, size = 22 }: { name: string; size?: number }) {
  const c = AV_COLORS[hash(name) % AV_COLORS.length];
  // Se o nome é de alguém da equipe, o clique abre o perfil dessa pessoa.
  const pid = useTrama((s) => Object.keys(s.people).find((k) => k === name || s.people[k].name.toLowerCase() === name.toLowerCase()));
  return <span className={`pav${pid ? ' clicavel nodrag' : ''}`} title={pid ? `${name} · ver perfil` : name} onClick={pid ? (e) => { e.stopPropagation(); usePerfil.getState().abrir(pid, e.currentTarget); } : undefined} style={{ width: size, height: size, fontSize: size * 0.42, background: `var(--c-${c}-bg)`, color: `var(--c-${c}-fg)`, borderColor: `var(--c-${c}-bd)` }}>{initials(name)}</span>;
}
function People({ names, size = 22, max = 3 }: { names: string[]; size?: number; max?: number }) {
  const shown = names.slice(0, max), rest = names.length - shown.length;
  return (
    <span className="pstack">
      {shown.map((n, i) => <Person key={i} name={n} size={size} />)}
      {rest > 0 && <span className="pav more" style={{ width: size, height: size, fontSize: size * 0.4 }}>+{rest}</span>}
    </span>
  );
}

/** Caminho de uma linha (sparkline) num quadro w×h. */
export function sparkPath(values: number[], w: number, h: number, pad = 2) {
  if (!values.length) return '';
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
  return values.map((v, i) => `${i ? 'L' : 'M'}${(pad + i * step).toFixed(1)} ${(h - pad - ((v - min) / span) * (h - pad * 2)).toFixed(1)}`).join(' ');
}

/** Botão de recolher/expandir o ramo (só aparece quando há descendentes). No card, fica fora dele: metade passa da borda e alguns estilos cortam. */
function BranchToggle({ id, collapsed, side = 'r' }: { id: string; collapsed?: boolean; side?: 'r' | 'b' }) {
  const n = useCanvasUI((s) => s.branch[id] ?? 0);
  const { toggleBranch } = useCanvasActions();
  if (!n) return null;
  return (
    <button className={`branch-tg nodrag side-${side}${collapsed ? ' on' : ''}`} title={collapsed ? `Expandir ${n} ${n === 1 ? 'elemento' : 'elementos'}` : 'Recolher o ramo'}
      onClick={(e) => { e.stopPropagation(); toggleBranch(id); }} onDoubleClick={(e) => e.stopPropagation()}>
      {collapsed ? <b>{n}</b> : <Icon name="minus" size={10} />}
    </button>
  );
}

/** Menu ⋯ dos cards (fora do canvas, para não ficar atrás de outros elementos nem mudar com o zoom). */
function MoreMenu({ id, onEdit, collapsed }: { id: string; onEdit: () => void; collapsed?: boolean }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const a = useCanvasActions();
  const n = useCanvasUI((s) => s.branch[id] ?? 0);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pos) return;
    const off = (e: Event) => { if (!menu.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setPos(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPos(null); };
    window.addEventListener('pointerdown', off, true);
    window.addEventListener('wheel', off, true);
    window.addEventListener('keydown', esc, true);
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('wheel', off, true); window.removeEventListener('keydown', esc, true); };
  }, [pos]);
  const toggle = () => {
    if (pos) { setPos(null); return; }
    const r = btn.current!.getBoundingClientRect();
    const W = 200, H = 250;
    setPos({ x: Math.max(8, Math.min(r.right - W, window.innerWidth - W - 8)), y: r.bottom + H + 8 > window.innerHeight ? Math.max(8, r.top - H - 4) : r.bottom + 4 });
  };
  const item = (icon: IconName, label: string, fn: () => void, danger?: boolean) => (
    <button className={`cm-item${danger ? ' danger' : ''}`} role="menuitem" onClick={(e) => { e.stopPropagation(); setPos(null); fn(); }}><Icon name={icon} size={14} />{label}</button>
  );
  return (
    <div className="cm-wrap nodrag" onDoubleClick={(e) => e.stopPropagation()}>
      <button ref={btn} className={`cm-btn${pos ? ' on' : ''}`} aria-label="Mais opções" aria-haspopup="menu" aria-expanded={!!pos} onClick={(e) => { e.stopPropagation(); toggle(); }}><Icon name="more" size={15} /></button>
      {pos && createPortal(
        <div ref={menu} className="cm-menu" role="menu" style={{ left: pos.x, top: pos.y }}>
          {item('pen', 'Editar', onEdit)}
          {item('plus', 'Novo card ligado', () => a.spawn(id, 'r', 'card'))}
          {item('conn', 'Ligar outro elemento…', () => a.spawn(id, 'b'))}
          {item('copy', 'Duplicar', () => a.duplicate(id))}
          {n > 0 && item(collapsed ? 'chev-d' : 'chev-r', collapsed ? `Expandir ramo (${n})` : 'Recolher ramo', () => a.toggleBranch(id))}
          <div className="cm-sep" />
          {item('trash', 'Excluir', () => a.remove(id), true)}
        </div>, document.body)}
    </div>
  );
}

const PRIO: Record<NonNullable<CardData['priority']>, { label: string; color: string }> = {
  alta: { label: 'Alta', color: 'var(--crit)' }, media: { label: 'Média', color: 'var(--warn)' }, baixa: { label: 'Baixa', color: 'var(--text-3)' },
};

/* ---------- Card de projeto ---------- */
export const CardNode = memo(function CardNode({ id, data, selected, width, height }: P<CardData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const [part, setPart] = useState<'title' | 'text'>('title');
  // com estilo e sem cor, o card usa azul (o mesmo que o painel faz ao escolher um estilo)
  const color = data.color ?? (data.accent ? 'azul' : undefined);
  const tags = data.tags ?? [];
  const people = data.people ?? [];
  const tasks = data.tasks ?? [];
  const foot = !!(data.comments || data.files || data.priority || people.length || tasks.length);
  const edit = (p: 'title' | 'text') => { if (data.locked) return; setPart(p); setEditing(id); };
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={200} minHeight={80} />
      <div className={`el xcard sel-able${data.dark ? ' dark' : ''}${color ? ` c-${color}` : ''}${color && data.accent ? ` acc-${data.accent}` : ''}${born}`}
        style={styleOf(data, width == null ? { width: 300 } : { width: '100%', height: height != null ? '100%' : undefined })}>
        <Ports />
        {color && <span className="xcard-stripe" />}
        <div className="xcard-hd">
          {data.icon && <span className="xcard-ic"><Glyph name={data.icon} size={16} /></span>}
          <div className="xcard-title" onDoubleClick={(e) => { e.stopPropagation(); edit('title'); }}>
            {editing && part === 'title'
              ? <EditLine className="nodrag" value={data.title} onDone={(v) => { update(id, { title: v || data.title }); setEditing(null); }} />
              : data.title || <span className="t3">Título</span>}
          </div>
          <MoreMenu id={id} collapsed={data.collapsed} onEdit={() => edit('title')} />
        </div>
        {(data.text || (editing && part === 'text')) ? (
          <div className="xcard-text" onDoubleClick={(e) => { e.stopPropagation(); edit('text'); }}>
            {editing && part === 'text'
              ? <EditArea value={data.text ?? ''} placeholder="Descrição" onDone={(v) => { update(id, { text: v }); setEditing(null); }} />
              : data.text}
          </div>
        ) : selected && !data.locked ? (
          <button className="xcard-add nodrag" onClick={(e) => { e.stopPropagation(); edit('text'); }}>+ Descrição</button>
        ) : null}
        {(tasks.length > 0 || (selected && !data.locked)) && (
          <div className="xcard-tasks nodrag">
            {tasks.map((k, i) => (
              <label key={i} className={k.done ? 'ok' : ''}>
                <input type="checkbox" checked={!!k.done} disabled={data.locked} onChange={() => update(id, { tasks: tasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) })} />
                <span>{k.t}</span>
                {selected && !data.locked && <button aria-label={`Tirar subtarefa ${k.t}`} onClick={(e) => { e.preventDefault(); update(id, { tasks: tasks.filter((_, j) => j !== i) }); }}>×</button>}
              </label>
            ))}
            {selected && !data.locked && (
              <input className="xcard-task-nova" placeholder="+ Subtarefa" aria-label="Nova subtarefa"
                onKeyDown={(e) => { e.stopPropagation(); const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) { update(id, { tasks: [...tasks, { t: v.slice(0, 120) }] }); e.currentTarget.value = ''; } }} />
            )}
          </div>
        )}
        {(tags.length > 0 || data.status) && (
          <div className="xcard-tags">
            {data.status && <span className="xtag status" style={{ ['--tc' as string]: lnVar(data.statusColor ?? 'verde') }}><i />{data.status}</span>}
            {tags.map((t, i) => <span key={i} className={`xtag c-${t.c ?? 'cinza'}`}>{t.t}</span>)}
          </div>
        )}
        {foot && (
          <div className="xcard-ft">
            <span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
              {tasks.length > 0 && <span className="xmeta" title="Subtarefas prontas"><Icon name="check" size={13} />{tasks.filter((k) => k.done).length}/{tasks.length}</span>}
              {!!data.comments && <span className="xmeta"><Icon name="chat" size={13} />{data.comments}</span>}
              {!!data.files && <span className="xmeta"><Icon name="link" size={13} />{data.files}</span>}
              {data.priority && <span className="xmeta" style={{ color: PRIO[data.priority].color }}><Icon name="flag" size={13} />{PRIO[data.priority].label}</span>}
            </span>
            {people.length > 0 && <People names={people} />}
          </div>
        )}
      </div>
      <BranchToggle id={id} collapsed={data.collapsed} />
    </>
  );
});

/* ---------- Hub: a fonte de onde nascem as ligações ---------- */
const hexPath = (s: number) => {
  const r = s / 2, pts: string[] = [];
  for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; pts.push(`${(r + r * 0.96 * Math.cos(a)).toFixed(1)},${(r + r * 0.96 * Math.sin(a)).toFixed(1)}`); }
  return `M${pts.join('L')}Z`;
};
export const HubNode = memo(function HubNode({ id, data, selected, width, height }: P<HubData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const w = width || 150, h = height || 170;
  const s = Math.max(48, Math.min(w, h - 34));
  const c = lnVar(data.color ?? 'acento');
  const shape = data.shape ?? 'circulo';
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={70} minHeight={90} />
      <div className={`el hub-el${data.glow !== false ? ' glow' : ''}${born}`} style={styleOf(data, { width: w, height: h, ['--hc' as string]: c })}
        onDoubleClick={() => !data.locked && setEditing(id)}>
        <Ports side={s / 2} />
        <div className={`hub-badge sh-${shape}`} style={{ width: s, height: s }}>
          {shape === 'hexagono' ? (
            <svg className="hub-hex" width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden="true"><path d={hexPath(s)} /></svg>
          ) : null}
          <span className="hub-ring" />
          <span className="hub-core"><Glyph name={data.icon || 'spark'} size={Math.round(s * 0.34)} /></span>
        </div>
        <div className="hub-txt">
          {editing ? <EditLine className="nodrag" style={{ textAlign: 'center' }} value={data.title} onDone={(v) => { update(id, { title: v || data.title }); setEditing(null); }} />
            : <b className="ell">{data.title || <span className="t3">Título</span>}</b>}
          {data.sub && !editing && <small className="ell">{data.sub}</small>}
        </div>
        <BranchToggle id={id} collapsed={data.collapsed} side="b" />
      </div>
    </>
  );
});

/* ---------- Janela de aplicativo ---------- */
const APP_META: Record<AppData['app'], { label: string; icon: string; c: ColorName }> = {
  email: { label: 'E-mail', icon: 'email', c: 'azul' },
  planilha: { label: 'Planilha', icon: 'planilha', c: 'verde' },
  documento: { label: 'Documento', icon: 'documento', c: 'azul' },
  chat: { label: 'Chat', icon: 'chat', c: 'roxo' },
  kanban: { label: 'Kanban', icon: 'kanban', c: 'laranja' },
  navegador: { label: 'Navegador', icon: 'navegador', c: 'cinza' },
  codigo: { label: 'Código', icon: 'codigo', c: 'roxo' },
  terminal: { label: 'Terminal', icon: 'terminal', c: 'cinza' },
  painel: { label: 'Painel', icon: 'painel', c: 'rosa' },
};
export const appMeta = (k?: string) => APP_META[(k as AppData['app']) ?? 'documento'] ?? APP_META.documento;

const APP_GLYPH: Record<string, string> = {
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6 8.5-6"/>',
  planilha: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9.5 3.5v17"/>',
  documento: '<path d="M6 2.5h8l4.5 4.5v14.5H6z"/><path d="M14 2.5V7h4.5M9 12h6M9 15.5h6M9 9h2"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  kanban: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="9.5" y="4" width="5" height="10" rx="1"/><rect x="16" y="4" width="5" height="13" rx="1"/>',
  navegador: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  codigo: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M12 15h5"/>',
  painel: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="5" rx="1.5"/><rect x="13" y="10" width="8" height="11" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/>',
};
function AppGlyph({ app, size = 14 }: { app: string; size?: number }) {
  return <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: APP_GLYPH[app] ?? APP_GLYPH.documento }} />;
}

const lines = (s: string) => s.replace(/\r/g, '').split('\n');

function EmailBody({ text }: { text: string }) {
  const head: Record<string, string> = {}; const body: string[] = [];
  let inBody = false;
  for (const l of lines(text)) {
    const m = !inBody && l.match(/^(de|para|assunto|cc|from|to|subject)\s*:\s*(.*)$/i);
    if (m) head[m[1].toLowerCase()] = m[2];
    else if (l.trim() || inBody) { inBody = true; body.push(l); }
  }
  const from = head.de ?? head.from ?? 'Você';
  const to = head.para ?? head.to;
  const subj = head.assunto ?? head.subject;
  return (
    <div className="ap-email">
      <div className="ap-email-hd">
        <Person name={from} size={28} />
        <div style={{ minWidth: 0 }}>
          <b className="ell" style={{ display: 'block' }}>{from}</b>
          {to && <span className="t3 ell" style={{ display: 'block' }}>para {to}</span>}
        </div>
      </div>
      {subj && <div className="ap-email-subj">{subj}</div>}
      <div className="ap-email-body">{body.join('\n').trim()}</div>
      <div className="ap-email-act"><span>Responder</span><span>Encaminhar</span></div>
    </div>
  );
}

const colName = (i: number) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
export function parseGrid(text: string) {
  const ls = lines(text).filter((l) => l.trim());
  const sep = ls.some((l) => l.includes('\t')) ? '\t' : ls.some((l) => l.includes(';')) ? ';' : ls.some((l) => l.includes('|')) ? '|' : ',';
  return ls.map((l) => {
    let cells = l.split(sep).map((c) => c.trim());
    if (sep === '|') { if (cells[0] === '') cells = cells.slice(1); if (cells[cells.length - 1] === '') cells = cells.slice(0, -1); }
    return cells;
  }).filter((r) => !(r.length && r.every((c) => /^:?-{2,}:?$/.test(c))));
}
function SheetBody({ text }: { text: string }) {
  const rows = parseGrid(text);
  const cols = Math.max(1, ...rows.map((r) => r.length));
  // Coluna marcada com * no cabeçalho fica realçada; célula com * também.
  const hi = new Set<number>();
  (rows[0] ?? []).forEach((c, i) => { if (c.startsWith('*')) hi.add(i); });
  const num = (c: string) => /^[-+]?[R$€$%\s]*[\d.,]+\s*%?$/.test(c);
  return (
    <div className="ap-sheet">
      <table>
        <thead><tr><th className="rn" />{Array.from({ length: cols }, (_, i) => <th key={i} className={hi.has(i) ? 'hi' : ''}>{colName(i)}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className={ri === 0 ? 'hrow' : ''}>
              <td className="rn">{ri + 1}</td>
              {Array.from({ length: cols }, (_, ci) => {
                const raw = r[ci] ?? '';
                const star = raw.startsWith('*');
                const v = star ? raw.slice(1).trim() : raw;
                return <td key={ci} className={`${hi.has(ci) ? 'hi' : ''}${star && ri > 0 ? ' mark' : ''}${ri > 0 && num(v) ? ' num' : ''}`}>{v}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DocBody({ text }: { text: string }) {
  return (
    <div className="ap-doc">
      <div className="ap-doc-tb"><b>B</b><i>I</i><u>U</u><span className="sep" /><span>H1</span><span>H2</span><span className="sep" /><span>≡</span><span>•</span></div>
      <div className="ap-doc-page md"><Markdown text={text} /></div>
    </div>
  );
}

function ChatBody({ text }: { text: string }) {
  const ls = lines(text).filter((l) => l.trim());
  const chan = ls[0]?.startsWith('#') ? ls.shift()! : null;
  const msgs = ls.map((l) => { const m = l.match(/^([^:]{1,32}):\s*(.*)$/); return m ? { who: m[1].trim(), t: m[2] } : { who: '', t: l }; });
  const me = (w: string) => /^(eu|você|voce|me|agente|ia)$/i.test(w);
  return (
    <div className="ap-chat">
      {chan && <div className="ap-chat-ch"># {chan.slice(1).trim()}</div>}
      <div className="ap-chat-list">
        {msgs.map((m, i) => (
          <div key={i} className={`ap-msg${me(m.who) ? ' me' : ''}`}>
            {m.who && !me(m.who) && <Person name={m.who} size={22} />}
            <div className="ap-bub">{m.who && !me(m.who) && <b>{m.who}</b>}<span>{m.t}</span></div>
          </div>
        ))}
      </div>
      <div className="ap-chat-in">Escreva uma mensagem…</div>
    </div>
  );
}

export function parseKanban(text: string) {
  const cols: { t: string; items: { t: string; tag?: string }[] }[] = [];
  for (const l of lines(text)) {
    const h = l.match(/^\s*#{1,3}\s+(.*)$/);
    const it = l.match(/^\s*[-*•]\s+(.*)$/);
    if (h) cols.push({ t: h[1].trim(), items: [] });
    else if (it) {
      if (!cols.length) cols.push({ t: 'A fazer', items: [] });
      const tm = it[1].match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
      cols[cols.length - 1].items.push(tm ? { t: tm[1], tag: tm[2] } : { t: it[1] });
    }
  }
  return cols;
}
function KanbanBody({ text }: { text: string }) {
  const cols = parseKanban(text);
  return (
    <div className="ap-kanban">
      {cols.map((c, i) => (
        <div key={i} className="ap-col">
          <div className="ap-col-hd"><span className="ell">{c.t}</span><span className="t3">{c.items.length}</span></div>
          {c.items.map((it, j) => (
            <div key={j} className="ap-kc">
              <span>{it.t}</span>
              {it.tag && <span className={`xtag c-${AV_COLORS[hash(it.tag) % AV_COLORS.length]}`}>{it.tag}</span>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function BrowserBody({ text }: { text: string }) {
  const ls = lines(text);
  const url = ls[0] && /^(https?:\/\/|www\.|[\w-]+\.[a-z]{2,})/i.test(ls[0].trim()) ? ls.shift()!.trim() : null;
  return (
    <div className="ap-web">
      <div className="ap-web-url"><Icon name="lock" size={11} /><span className="ell">{url ?? 'nova guia'}</span></div>
      <div className="ap-web-page md"><Markdown text={ls.join('\n')} /></div>
    </div>
  );
}

function codeLine(l: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\/\/.*$|#.*$|--.*$)|("[^"]*"|'[^']*'|`[^`]*`)|(\b\d+(?:\.\d+)?\b)|(\b(?:const|let|var|function|return|if|else|for|while|import|from|export|class|new|async|await|def|public|private|static|void|true|false|null|None|SELECT|FROM|WHERE|INSERT|UPDATE|JOIN|ON|AS|type|interface)\b)/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(l))) {
    if (m.index > last) out.push(l.slice(last, m.index));
    const cls = m[1] ? 'cm' : m[2] ? 'st' : m[3] ? 'nu' : 'kw';
    out.push(<span key={k++} className={cls}>{m[0]}</span>);
    last = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  if (last < l.length) out.push(l.slice(last));
  return out;
}
function CodeBody({ text, term }: { text: string; term?: boolean }) {
  const ls = lines(text);
  return (
    <div className={term ? 'ap-term' : 'ap-code'}>
      {ls.map((l, i) => (
        <div key={i} className="ap-ln">
          {!term && <span className="no">{i + 1}</span>}
          {term ? (l.startsWith('$ ') ? <><span className="pr">$</span>{l.slice(1)}</> : <span className={/erro|error|fail/i.test(l) ? 'er' : /ok|sucesso|success|✓/i.test(l) ? 'okk' : ''}>{l || ' '}</span>) : <span>{codeLine(l)}{!l && ' '}</span>}
        </div>
      ))}
    </div>
  );
}

function PanelBody({ text }: { text: string }) {
  const items = lines(text).filter((l) => l.trim()).map((l) => {
    const m = l.match(/^([^:]+):\s*(.*?)\s*(?:\(([^)]+)\))?$/);
    return m ? { k: m[1].trim(), v: m[2], d: m[3] } : { k: '', v: l };
  });
  return (
    <div className="ap-panel">
      {items.map((it, i) => (
        <div key={i} className="ap-kpi">
          <span className="t3 ell">{it.k}</span>
          <b className="ell">{it.v}</b>
          {it.d && <span className={`ap-delta ${/^-/.test(it.d) ? 'dn' : 'up'}`}>{it.d}</span>}
        </div>
      ))}
    </div>
  );
}

export const AppNode = memo(function AppNode({ id, data, selected, width, height }: P<AppData>) {
  const born = useBorn(id);
  const { update, convert } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const meta = appMeta(data.app);
  const [title, setTitle] = useState(data.title);
  const [txt, setTxt] = useState(data.content ?? '');
  useEffect(() => { if (editing) { setTitle(data.title); setTxt(data.content ?? ''); } }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = () => { update(id, { title: title.trim(), content: txt }); setEditing(null); };
  const c = data.color ?? meta.c;
  let body: ReactNode;
  switch (data.app) {
    case 'email': body = <EmailBody text={data.content ?? ''} />; break;
    case 'planilha': body = <SheetBody text={data.content ?? ''} />; break;
    case 'chat': body = <ChatBody text={data.content ?? ''} />; break;
    case 'kanban': body = <KanbanBody text={data.content ?? ''} />; break;
    case 'navegador': body = <BrowserBody text={data.content ?? ''} />; break;
    case 'codigo': body = <CodeBody text={data.content ?? ''} />; break;
    case 'terminal': body = <CodeBody term text={data.content ?? ''} />; break;
    case 'painel': body = <PanelBody text={data.content ?? ''} />; break;
    default: body = <DocBody text={data.content ?? ''} />;
  }
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={200} minHeight={120} />
      <div className={`el appwin sel-able app-${data.app}${born}`} style={styleOf(data, { width: width || 340, height: height || 240, ['--ac' as string]: lnVar(c) })}
        onDoubleClick={() => !data.locked && setEditing(id)}>
        <Ports />
        <div className="appwin-bar">
          <span className="appwin-ic"><AppGlyph app={data.app} /></span>
          {editing ? <input className="nodrag" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') setEditing(null); }} />
            : <span className="ell appwin-t">{data.title || meta.label}</span>}
          <span className="appwin-ctl"><i /><i /><i /></span>
        </div>
        {editing ? (
          <div className="appwin-edit nodrag nowheel">
            <textarea value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={APP_HINT[data.app] ?? ''}
              onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') setEditing(null); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) done(); }} />
            <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
              <span className="t3" style={{ fontSize: 11 }}>{APP_HINT_SHORT[data.app] ?? ''}</span>
              <span className="row" style={{ gap: 6 }}>
                {CONNECTABLE[data.app] && (
                  <button className="btn sm g" title="Trocar este card por um arquivo real do Google, da Microsoft ou de outro serviço" onClick={() => { setEditing(null); convert(id, 'embed', { service: CONNECTABLE[data.app] }, { width: Math.max(width ?? 0, 560), height: Math.max(height ?? 0, 400) }); }}>
                    <Icon name="plug" />Conectar arquivo real
                  </button>
                )}
                <button className="btn sm" onClick={done}>Pronto</button>
              </span>
            </div>
          </div>
        ) : <div className="appwin-body nowheel">{body}</div>}
      </div>
    </>
  );
});
/** Apps que viram arquivo conectado: o serviço sugerido ao trocar (a pessoa escolhe outro se quiser). */
const CONNECTABLE: Record<string, string> = { documento: 'gdocs', planilha: 'gsheets', kanban: 'trello', painel: 'looker', chat: 'teams', email: 'site', navegador: 'site' };
export const APP_HINT: Record<string, string> = {
  email: 'De: Ana\nPara: Equipe\nAssunto: Previsão do 3º tri\n\nOi, pessoal! Segue a previsão…',
  planilha: 'Região;*Receita;Meta\nSul;120;100\nNorte;*95;110',
  documento: '# Visão estratégica\nTexto do documento com **negrito** e listas:\n- ponto 1\n- ponto 2',
  chat: '#time-produto\nAna: Subi a planilha nova\nEu: Perfeito, vou revisar',
  kanban: '## A fazer\n- Pesquisa [UX]\n## Fazendo\n- Protótipo\n## Feito\n- Briefing',
  navegador: 'https://exemplo.com\n# Título da página\nConteúdo',
  codigo: 'function soma(a, b) {\n  return a + b; // simples\n}',
  terminal: '$ npm run build\n✓ build ok em 2,1s',
  painel: 'Receita: R$ 1,2 mi (+12%)\nClientes: 3.420 (+4%)\nChurn: 2,1% (-0,3%)',
};
const APP_HINT_SHORT: Record<string, string> = {
  email: 'De:, Para:, Assunto: e o texto', planilha: 'Colunas com ; ou | · * realça', documento: 'Markdown', chat: '#canal e "Nome: mensagem"',
  kanban: '## Coluna e - item [etiqueta]', navegador: '1ª linha: endereço', codigo: 'Código', terminal: '$ comando', painel: 'Rótulo: valor (variação)',
};

/* ---------- Grupo de serviços (portas por linha) ---------- */
export const rowsText = (rows: GroupRow[]) => rows.map((r) => `${r.t}${r.sub ? ` | ${r.sub}` : ''}`).join('\n');
export const parseRows = (txt: string): GroupRow[] => lines(txt).map((l) => l.trim()).filter(Boolean).map((l) => {
  const [t, ...rest] = l.split('|');
  const sub = rest.join('|').trim();
  return sub ? { t: t.trim(), sub } : { t: t.trim() };
});
const trendOf = (s?: string) => (!s ? null : /↗|▲|\+|alta|up/i.test(s) ? 'up' : /↘|▼|^-|queda|down/i.test(s) ? 'dn' : null);
export const GroupNode = memo(function GroupNode({ id, data, selected, width }: P<GroupData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const rows = data.rows ?? [];
  const [title, setTitle] = useState(data.title);
  const [txt, setTxt] = useState(rowsText(rows));
  useEffect(() => { if (editing) { setTitle(data.title); setTxt(rowsText(rows)); } }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps
  const done = () => { update(id, { title: title.trim() || 'Grupo', rows: parseRows(txt) }); setEditing(null); };
  const c = data.color ?? 'azul';
  const closed = !!data.collapsed;
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={180} minHeight={44} />
      <div className={`el grp-el sel-able c-${c}${born}`} style={styleOf(data, width == null ? { width: 250 } : { width: '100%' })} onDoubleClick={() => !data.locked && setEditing(id)}>
        <Ports side={20} />
        <div className="grp-hd">
          <span className="grp-ic"><Glyph name={data.icon || 'servidor'} size={14} /></span>
          {editing ? <input className="nodrag" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') setEditing(null); }} />
            : <b className="ell">{data.title || <span className="t3">Nome do grupo</span>}</b>}
          <span className="grp-n">{rows.length}</span>
          <button className="grp-tg nodrag" aria-label={closed ? 'Expandir' : 'Recolher'} onClick={(e) => { e.stopPropagation(); update(id, { collapsed: !closed }); }} onDoubleClick={(e) => e.stopPropagation()}>
            <Icon name={closed ? 'chev-r' : 'chev-d'} size={13} />
          </button>
        </div>
        {editing ? (
          <div className="tbl-edit nodrag">
            <textarea value={txt} rows={Math.max(4, txt.split('\n').length + 1)} onChange={(e) => setTxt(e.target.value)} placeholder={'US-east-lb | 180 kbps ↗\nUS-west-lb | 96 kbps ↘'}
              onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') setEditing(null); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) done(); }} />
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="t3" style={{ fontSize: 11 }}>Uma linha por item · nome | detalhe</span><button className="btn sm" onClick={done}>Pronto</button></div>
          </div>
        ) : (
          <div className={`grp-rows${closed ? ' closed' : ''}`}>
            {rows.map((r, i) => {
              const tr = trendOf(r.sub);
              return (
                <div key={i} className="grp-row">
                  <Handle id={`r${i}-l`} type="source" position={Position.Left} className="row-h" />
                  <span className="grp-dot" style={{ background: lnVar(r.c ?? c) }} />
                  {r.icon && <Glyph name={r.icon} size={13} />}
                  <span className="ell grp-t">{r.t}</span>
                  {r.sub && <span className={`grp-sub ell${tr ? ` ${tr}` : ''}`}>{r.sub}</span>}
                  <Handle id={`r${i}-r`} type="source" position={Position.Right} className="row-h" />
                </div>
              );
            })}
            {!rows.length && <div className="grp-row t3">Duplo clique para adicionar itens</div>}
          </div>
        )}
      </div>
    </>
  );
});

/* ---------- Pin de dispositivo ---------- */
export const PIN_ICON: Record<PinCat, string> = {
  geral: '<circle cx="12" cy="12" r="3.5"/>',
  luz: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  clima: '<path d="M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  seguranca: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 14.5v2.5"/>',
  energia: '<path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12z"/>',
  camera: '<path d="M3 7.5h4l2-2.5h6l2 2.5h4V19H3z"/><circle cx="12" cy="13" r="3.5"/>',
  som: '<path d="M4 9.5h4l5-4v13l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  agua: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>',
  limpeza: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.5"/>',
  rede: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
};
export const PIN_LABEL: Record<PinCat, string> = { geral: 'Geral', luz: 'Iluminação', clima: 'Clima', seguranca: 'Segurança', energia: 'Energia', camera: 'Câmera', som: 'Som', agua: 'Água', limpeza: 'Limpeza', rede: 'Rede' };
export const PIN_COLOR: Record<PinCat, ColorName> = { geral: 'roxo', luz: 'amarelo', clima: 'azul', seguranca: 'rosa', energia: 'laranja', camera: 'cinza', som: 'roxo', agua: 'azul', limpeza: 'roxo', rede: 'verde' };
export function PinGlyph({ cat, icon, size = 16 }: { cat?: PinCat; icon?: string; size?: number }) {
  if (icon && (techIcon(icon) || icon in ICONS)) return <Glyph name={icon} size={size} />;
  return <svg className="glyph" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PIN_ICON[cat ?? 'geral'] ?? PIN_ICON.geral }} />;
}
export const PinNode = memo(function PinNode({ id, data, selected }: P<PinData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const cat = data.cat ?? 'geral';
  const c = lnVar(data.color ?? PIN_COLOR[cat]);
  const on = data.on !== false;
  return (
    <div className={`el pin-el${on ? ' on' : ''}${selected ? ' sel' : ''}${editing ? ' ed' : ''}${born}`} style={styleOf(data, { ['--pc' as string]: c })} onDoubleClick={() => !data.locked && setEditing(id)}>
      <Ports />
      <button className="pin-mark nodrag" title={on ? 'Ligado: clique para desligar' : 'Desligado: clique para ligar'} onClick={(e) => { e.stopPropagation(); update(id, { on: !on }); }} onDoubleClick={(e) => e.stopPropagation()}>
        <PinGlyph cat={cat} icon={data.icon} size={15} />
      </button>
      <span className="pin-tail" />
      {(data.label || editing || selected) && (
        <span className="pin-label">
          {editing ? <EditLine className="nodrag" value={data.label ?? ''} onDone={(v) => { update(id, { label: v }); setEditing(null); }} />
            : <>{data.label || <span className="t3">Nome</span>}{data.status && <small>{data.status}</small>}</>}
        </span>
      )}
    </div>
  );
});

/* ---------- Widgets ---------- */
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fmt = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }));
/** Número escrito como texto (12.000, 1,5 mil, 30%). */
const numOf = (v?: string) => { const t = String(v ?? '').toLowerCase().replace(/\s/g, ''); const m = parseFloat(t.replace(/\.(?=\d{3})/g, '').replace(',', '.')) || 0; return /mil/.test(t) ? m * 1000 : /mi/.test(t) ? m * 1e6 : m; };
const fmtNum = (n: number) => n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : n >= 10000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : n.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
/** Cor de cada canal no calendário de conteúdo. */
const CHANNEL_COLOR: [RegExp, ColorName][] = [[/insta|reels|stories/i, 'rosa'], [/e-?mail|news/i, 'azul'], [/blog|seo|artigo|site/i, 'verde'], [/you ?tube|v[íi]deo|live/i, 'laranja'],
  [/linked/i, 'azul'], [/tik ?tok|shorts/i, 'roxo'], [/whats|zap|sms/i, 'verde'], [/an[úu]ncio|ads|m[íi]dia|google|meta/i, 'amarelo'], [/podcast|evento|webinar/i, 'roxo']];
const channelColor = (c?: string): ColorName => CHANNEL_COLOR.find(([r]) => r.test(c ?? ''))?.[1] ?? 'cinza';
/** Iniciais só das palavras ("Carla, 34" → CA, "Diretora de operações" → DO). */
const personaInitials = (t?: string) => { const w = String(t ?? '').split(/[\s,]+/).filter((x) => /^\p{L}/u.test(x) && !/^(de|da|do|e)$/i.test(x)); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? '?').slice(0, 2)).toUpperCase(); };
const PERSONA_IC: [RegExp, IconName][] = [[/objet|meta|quer/i, 'target'], [/dor|problema|medo/i, 'alert'], [/canal|onde/i, 'chat'], [/obje[çc]/i, 'stop'], [/gatilho|compra|decis/i, 'spark'], [/renda|or[çc]a|ticket/i, 'flag']];
const STATUS_TONE = (s?: string) => (!s ? 'neutral' : /ok|ativo|online|saud|pronto|up|normal/i.test(s) ? 'ok' : /alert|erro|crit|down|falh|off/i.test(s) ? 'crit' : /warn|aviso|aten|lento|degrad/i.test(s) ? 'warn' : 'neutral');

function Gauge({ v, min, max, w, color }: { v: number; min: number; max: number; w: number; color: string }) {
  const r = w / 2 - 8, cx = w / 2, cy = w / 2;
  const t = clamp((v - min) / (max - min || 1), 0, 1);
  const a0 = Math.PI * 0.8, a1 = Math.PI * 2.2; // arco de 252°
  const pt = (a: number) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  const arc = (from: number, to: number) => `M${pt(from)}A${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${pt(to)}`;
  const at = a0 + (a1 - a0) * t;
  return (
    <svg width={w} height={w * 0.82} viewBox={`0 0 ${w} ${w * 0.82}`} aria-hidden="true" className="wg-gauge">
      <path d={arc(a0, a1)} className="trk" />
      {t > 0.002 && <path d={arc(a0, at)} style={{ stroke: color }} className="val" />}
      {Array.from({ length: 11 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 10; return <line key={i} x1={cx + (r - 10) * Math.cos(a)} y1={cy + (r - 10) * Math.sin(a)} x2={cx + (r - 14) * Math.cos(a)} y2={cy + (r - 14) * Math.sin(a)} className="tick" />; })}
      <circle cx={cx + r * Math.cos(at)} cy={cy + r * Math.sin(at)} r={5} style={{ fill: 'var(--surface)', stroke: color }} className="knob" />
    </svg>
  );
}

/** Editor dos dados do widget (duplo clique): número, escala, detalhe, série e linhas. */
const normCrop = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
/** Aceita o nome ("Tomate-cereja") ou a chave ("tomatecereja") de uma planta do catálogo. */
function cropKeyOf(t: string): CropKey | undefined {
  const n = normCrop(t.trim()); if (!n) return undefined;
  if (n in CROP_INFO) return n as CropKey;
  const all = Object.entries(CROP_INFO) as [CropKey, (typeof CROP_INFO)[CropKey]][];
  return all.find(([, c]) => normCrop(c.nome) === n)?.[0] ?? all.find(([, c]) => normCrop(c.nome).startsWith(n))?.[0];
}
function WidgetEditor({ data, onDone }: { data: WidgetData; onDone: (patch: Partial<WidgetData> | null) => void }) {
  const k = data.kind;
  const hasValue = ['metrica', 'medidor', 'nivel', 'anel', 'habito', 'mes'].includes(k);
  const hasRange = ['medidor', 'nivel', 'anel'].includes(k);
  const hasGoal = k === 'habito' || k === 'mes';
  const hasSeries = ['metrica', 'barras', 'linha', 'cartaz'].includes(k);
  const hasRows = ['status', 'ranking', 'rosca', 'pessoa', 'cartaz', 'funil', 'persona', 'calendario', 'agenda', 'mes', 'dia', 'operacao'].includes(k);
  const [f, setF] = useState({
    title: data.title ?? '', sub: data.sub ?? '', value: String(data.value ?? ''), min: String(data.min ?? ''), max: String(data.max ?? ''), unit: data.unit ?? '', trend: data.trend ?? '',
    values: (data.values ?? []).join(', '), labels: k === 'cultivos' ? (data.labels ?? []).map((x) => CROP_INFO[x as CropKey]?.nome ?? x).join(', ') : (data.labels ?? []).join(', '),
    rows: (data.items ?? []).map((i) => [i.t, i.v ?? '', i.s ?? ''].filter((x, j) => x || j === 0).join(' | ')).join('\n'), dark: !!data.dark, img: data.img,
  });
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) => setF((o) => ({ ...o, [key]: e.target.value }));
  const nums = (t: string) => t.split(/[;,\s]+/).map((x) => Number(x.replace(',', '.'))).filter((x) => Number.isFinite(x));
  const build = () => ({
    title: f.title.trim() || data.title, sub: f.sub.trim() || undefined, unit: f.unit.trim() || undefined, ...(k === 'cartaz' ? { img: f.img } : {}), trend: f.trend.trim() || undefined, dark: f.dark || undefined,
    ...(hasValue && f.value.trim() !== '' && Number.isFinite(Number(f.value.replace(',', '.'))) ? { value: Number(f.value.replace(',', '.')) } : {}),
    ...(hasRange ? { min: Number(f.min) || 0, max: Number(f.max) || 100 } : {}),
    ...(hasGoal ? { max: Number(f.max) || undefined } : {}),
    ...(hasSeries ? { values: nums(f.values) } : {}),
    ...(k === 'cultivos' ? { labels: f.labels.split(',').map(cropKeyOf).filter((x): x is CropKey => !!x), unit: f.unit || 'ciclo' } : {}),
    ...(k === 'barras' || k === 'linha' || k === 'calendario' ? { labels: f.labels.split(',').map((x) => x.trim()).filter(Boolean) } : {}),
    ...(hasRows ? { items: f.rows.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((r) => r[0]).map(([t, v, st]) => ({ t, ...(v ? { v } : {}), ...(st ? { s: st } : {}) })) } : {}),
  });
  const cancelou = useRef(false);
  const save = () => { if (!cancelou.current) onDone(build()); };
  /** Sair do formulário (clicar no painel lateral, no quadro ou em outro card) grava e fecha: o card e o painel nunca editam ao mesmo tempo. */
  const sair = (e: React.FocusEvent<HTMLDivElement>) => { const para = e.relatedTarget as Node | null; if (para && e.currentTarget.contains(para)) return; save(); };
  const key = (e: React.KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') { cancelou.current = true; onDone(null); } if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); };
  return (
    <div className="wg-edit nodrag nowheel" onDoubleClick={(e) => e.stopPropagation()} onKeyDown={key} onBlur={sair}>
      <input value={f.title} onChange={set('title')} placeholder="Título" aria-label="Título" autoFocus />
      <input value={f.sub} onChange={set('sub')} placeholder={k === 'pessoa' ? 'Cargo' : k === 'persona' ? 'Perfil (idade, profissão, cidade)' : 'Detalhe'} aria-label="Detalhe" />
      {hasValue && <div className="row" style={{ gap: 6 }}><input value={f.value} onChange={set('value')} placeholder="Valor" aria-label="Valor" /><input value={f.unit} onChange={set('unit')} placeholder="Unidade" aria-label="Unidade" />{k === 'metrica' && <input value={f.trend} onChange={set('trend')} placeholder="+8%" aria-label="Tendência" />}</div>}
      {hasGoal && <input value={f.max} onChange={set('max')} placeholder="Meta (ex.: 90)" aria-label="Meta" />}
      {hasRange && <div className="row" style={{ gap: 6 }}><input value={f.min} onChange={set('min')} placeholder="Mínimo" aria-label="Mínimo" /><input value={f.max} onChange={set('max')} placeholder="Máximo" aria-label="Máximo" /></div>}
      {hasSeries && <input value={f.values} onChange={set('values')} placeholder="Série: 12, 18, 15, 22" aria-label="Série de valores" />}
      {k === 'calendario' && <input value={f.labels} onChange={set('labels')} placeholder="Colunas: Seg, Ter, Qua, Qui, Sex" aria-label="Colunas" />}
      {(k === 'barras' || k === 'linha') && <input value={f.labels} onChange={set('labels')} placeholder="Rótulos: Seg, Ter, Qua" aria-label="Rótulos" />}
      {k === 'cultivos' && <textarea rows={3} value={f.labels} onChange={set('labels')} placeholder="Plantas: alface, tomate, cenoura, morango" aria-label="Plantas" />}
      {k === 'cultivos' && <select value={f.unit || 'ciclo'} onChange={set('unit')} aria-label="Informação de cada planta"><option value="ciclo">Ciclo até a colheita</option><option value="rebrota">Rebrota depois do corte</option><option value="vaso">Vaso mínimo (litros)</option><option value="caixa">Caixa mínima (cm)</option></select>}
      {k === 'ranking' && <input value={f.unit} onChange={set('unit')} placeholder="Unidade (pts)" aria-label="Unidade" />}
      {k === 'cartaz' && <PhotoPick value={f.img} onChange={(img) => setF((o) => ({ ...o, img }))} />}
      {hasRows && <textarea rows={4} value={f.rows} onChange={set('rows')} placeholder={k === 'status' ? 'checkout-api | 980 ms | Alerta' : k === 'funil' ? 'Etapa | quantidade | observação' : k === 'persona' ? 'Objetivo | o que ela quer\nDor | o que incomoda\nCanal | onde está' : k === 'calendario' ? 'Post | coluna (Seg) | canal (Instagram)' : k === 'agenda' ? 'Reunião com cliente | 11:30 | Trabalho\nTreino | 15:30 | feito' : k === 'mes' ? 'Entrega do site | 12/05' : k === 'dia' ? 'Vazio = lê o quadro sozinho\n3 tarefas para hoje | 2 com prioridade alta' : 'Nome | valor'} aria-label="Linhas" />}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <label className="row" style={{ gap: 5, fontSize: 11 }}><input type="checkbox" checked={f.dark} onChange={(e) => setF((o) => ({ ...o, dark: e.target.checked }))} />Escuro (HUD)</label>
        <button className="btn sm" onClick={save}>Pronto</button>
      </div>
    </div>
  );
}

/** Gráficos que só fazem sentido com dados (de uma base, do quadro ou digitados). */
const CHART_KINDS: string[] = ['metrica', 'barras', 'linha', 'medidor', 'anel', 'nivel', 'ranking', 'status', 'funil', 'rosca', 'operacao'];
function isEmptyChart(k: string, d: WidgetData) {
  if (d.live) return false;
  if (['barras', 'linha'].includes(k)) return !(d.values?.length);
  if (['ranking', 'status', 'funil', 'rosca', 'operacao'].includes(k)) return !(d.items?.length);
  if (k === 'metrica') return !d.value && !(d.values?.length) && !d.title;
  return !d.value && !d.title;
}

const GRAFICOS_NOVOS = new Set(['metrica', 'barras', 'linha', 'rosca', 'anel']);
export const WidgetNode = memo(function WidgetNode({ id, data, selected, width, height }: P<WidgetData>) {
  const born = useBorn(id);
  const { update, checkpoint } = useCanvasActions();
  const editing = useCanvasUI((s) => s.editing === id);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const k = data.kind ?? 'metrica';
  const liveSt = useLiveData(id, data);
  const rf = useReactFlow();
  const NEW_SZ: Record<string, [number, number]> = { rosca: [320, 220], anel: [220, 230], ranking: [280, 220], pessoa: [260, 200], cartaz: [360, 420], midia: [400, 230], cultivos: [560, 420], funil: [420, 340], persona: [320, 330], calendario: [620, 300], agenda: [320, 400], habito: [340, 170], mes: [320, 380], dia: [320, 400], operacao: [640, 520] };
  const w = width || NEW_SZ[k]?.[0] || (k === 'status' ? 280 : k === 'barras' || k === 'linha' ? 300 : 220);
  const h = height || NEW_SZ[k]?.[1] || (k === 'interruptor' ? 92 : k === 'nivel' ? 110 : k === 'medidor' ? 210 : k === 'status' ? 60 + (data.items?.length ?? 3) * 30 : 150);
  const color = lnVar(data.color ?? 'acento');
  const min = data.min ?? 0, max = data.max ?? 100;
  const value = data.value ?? 0;
  const values = data.values ?? [];
  const [drag, setDrag] = useState<number | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const setFromX = (clientX: number) => {
    const r = track.current?.getBoundingClientRect(); if (!r) return value;
    return Math.round(min + clamp((clientX - r.left) / r.width, 0, 1) * (max - min));
  };
  let body: ReactNode = null;
  // Gráficos no estilo EvilCharts (src/components/agentes/Graficos.tsx): mesmos dados e opções; os outros tipos seguem abaixo.
  if (GRAFICOS_NOVOS.has(k)) {
    body = <GraficoDoWidget data={data} w={w} h={h} />;
  } else if (k === 'metrica') {
    const up = data.trend ? !/^-/.test(data.trend.trim()) : true;
    body = (
      <>
        <div className="wg-big"><b>{fmt(value)}</b>{data.unit && <span>{data.unit}</span>}{data.trend && <i className={`wg-trend ${up ? 'up' : 'dn'}`}>{data.trend}</i>}</div>
        {values.length > 1 && (
          <svg className="wg-spark" width="100%" height={36} viewBox={`0 0 ${Math.max(10, w - 28)} 36`} preserveAspectRatio="none" aria-hidden="true">
            <path d={`${sparkPath(values, w - 28, 36)} L${w - 28 - 2} 36 L2 36Z`} className="area" style={{ fill: color }} />
            <path d={sparkPath(values, w - 28, 36)} style={{ stroke: color }} className="ln" />
          </svg>
        )}
      </>
    );
  } else if (k === 'barras') {
    const mx = Math.max(1, ...values);
    body = (
      <div className="wg-bars">
        {values.map((v, i) => (
          <div key={i} className="wg-bar">
            <span className="v">{fmt(v)}</span>
            <i style={{ height: `${(v / mx) * 100}%`, background: color }} />
            <span className="l ell">{data.labels?.[i] ?? ''}</span>
          </div>
        ))}
      </div>
    );
  } else if (k === 'linha') {
    const cw = Math.max(10, w - 28), ch = Math.max(40, h - 86);
    body = (
      <>
        <div className="wg-big sm"><b>{fmt(values[values.length - 1] ?? value)}</b>{data.unit && <span>{data.unit}</span>}{data.trend && <i className={`wg-trend ${/^-/.test(data.trend) ? 'dn' : 'up'}`}>{data.trend}</i>}</div>
        <svg className="wg-line" width="100%" height={ch} viewBox={`0 0 ${cw} ${ch}`} preserveAspectRatio="none" aria-hidden="true">
          {[0.25, 0.5, 0.75].map((g) => <line key={g} x1={0} x2={cw} y1={ch * g} y2={ch * g} className="grid" />)}
          <path d={`${sparkPath(values, cw, ch, 4)} L${cw - 4} ${ch} L4 ${ch}Z`} className="area" style={{ fill: color }} />
          <path d={sparkPath(values, cw, ch, 4)} className="ln" style={{ stroke: color }} />
        </svg>
        {data.labels && data.labels.length > 0 && <div className="wg-xl">{data.labels.map((l, i) => <span key={i}>{l}</span>)}</div>}
      </>
    );
  } else if (k === 'medidor') {
    const gw = Math.max(60, Math.min(w - 28, h - 40));
    body = (
      <div className="wg-gauge-wrap">
        <Gauge v={value} min={min} max={max} w={gw} color={color} />
        <div className="wg-gauge-v" style={{ top: gw * 0.34 }}><b>{fmt(value)}{data.unit}</b>{data.sub && <span>{data.sub}</span>}</div>
      </div>
    );
  } else if (k === 'interruptor') {
    const on = !!data.on;
    body = (
      <div className="wg-sw-row">
        <span className="t2" style={{ fontSize: 12 }}>{data.sub ?? (on ? 'Ligado' : 'Desligado')}</span>
        <button className={`wg-sw nodrag${on ? ' on' : ''}`} role="switch" aria-checked={on} style={on ? { background: color } : undefined}
          onClick={(e) => { e.stopPropagation(); update(id, { on: !on }); }} onDoubleClick={(e) => e.stopPropagation()}><i /></button>
      </div>
    );
  } else if (k === 'nivel') {
    const v = drag ?? value;
    const t = clamp((v - min) / (max - min || 1), 0, 1);
    body = (
      <>
        <div className="wg-big sm"><b>{fmt(v)}</b><span>{data.unit ?? '%'}</span></div>
        <div ref={track} className="wg-slider nodrag" role="slider" aria-valuemin={min} aria-valuemax={max} aria-valuenow={v} tabIndex={0}
          onPointerDown={(e) => { e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDrag(setFromX(e.clientX)); }}
          onPointerMove={(e) => { if (drag != null) setDrag(setFromX(e.clientX)); }}
          onPointerUp={(e) => { if (drag != null) { checkpoint(); update(id, { value: setFromX(e.clientX) }); setDrag(null); } }}
          onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.stopPropagation(); update(id, { value: clamp(value + (e.key === 'ArrowRight' ? 1 : -1) * Math.max(1, Math.round((max - min) / 20)), min, max) }); } }}
          onDoubleClick={(e) => e.stopPropagation()}>
          <span className="fill" style={{ width: `${t * 100}%`, background: color }} />
          <span className="knob" style={{ left: `${t * 100}%` }} />
        </div>
      </>
    );
  } else if (k === 'anel') {
    const t = clamp((value - min) / (max - min || 1), 0, 1);
    const R = Math.max(30, Math.min(w - 40, h - 80) / 2), C = 2 * Math.PI * R;
    body = (
      <div className="wg-ring">
        <svg width={R * 2 + 16} height={R * 2 + 16} viewBox={`0 0 ${R * 2 + 16} ${R * 2 + 16}`} aria-hidden>
          <circle cx={R + 8} cy={R + 8} r={R} className="bg" />
          <circle cx={R + 8} cy={R + 8} r={R} className="fg" style={{ stroke: color, strokeDasharray: `${C * t} ${C}` }} transform={`rotate(-90 ${R + 8} ${R + 8})`} />
          {Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; const r1 = R - 12, r2 = R - (i % 4 ? 15 : 19); return <line key={i} className="tick" x1={R + 8 + Math.cos(a) * r1} y1={R + 8 + Math.sin(a) * r1} x2={R + 8 + Math.cos(a) * r2} y2={R + 8 + Math.sin(a) * r2} />; })}
        </svg>
        <div className="wg-ring-v"><b>{fmt(value)}<small>{data.unit}</small></b>{data.sub && <span>{data.sub}</span>}</div>
      </div>
    );
  } else if (k === 'ranking') {
    const items = data.items ?? [];
    const nums = items.map((it) => parseFloat(String(it.v ?? '0').replace(/\./g, '').replace(',', '.')) || 0);
    const mx = Math.max(1, ...nums);
    body = (
      <div className="wg-rank">
        {items.map((it, i) => (
          <div key={i} className="wg-rank-row">
            <u className={i === 0 ? 'top' : ''} style={i === 0 ? { background: color } : undefined}>{i + 1}</u>
            <Person name={it.t} size={22} />
            <span className="grow">
              <span className="row" style={{ justifyContent: 'space-between', gap: 6 }}><span className="ell">{it.t}</span><b>{it.v}{data.unit && <small> {data.unit}</small>}</b></span>
              <i className="bar"><i style={{ width: `${(nums[i] / mx) * 100}%`, background: color }} /></i>
            </span>
          </div>
        ))}
      </div>
    );
  } else if (k === 'pessoa') {
    body = (
      <div className="wg-person">
        <div className="row" style={{ gap: 10 }}>
          <span className="wg-av" style={{ background: color }}>{(data.title || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()}{data.on != null && <i className={data.on ? 'on' : ''} />}</span>
          <span className="grow" style={{ minWidth: 0 }}><b className="ell" style={{ display: 'block' }}>{data.title}</b><span className="t3 ell" style={{ display: 'block', fontSize: 11.5 }}>{data.sub}</span></span>
        </div>
        <div className="wg-stats">{(data.items ?? []).slice(0, 4).map((it, i) => <span key={i}><b>{it.v}</b><small>{it.t}</small></span>)}</div>
      </div>
    );
  } else if (k === 'midia') {
    const pct = Math.max(0, Math.min(100, Number(data.value ?? 0)));
    body = (
      <div className="wg-media" style={{ ['--pc' as string]: color }}>
        <div className="wg-media-clock">{data.unit || '00:00'}</div>
        <div className="wg-media-t ell"><b>{data.title || 'Sem título'}</b>{data.sub && <span>{data.sub}</span>}</div>
        <div className="wg-media-bar"><span className="fill" style={{ width: `${pct}%` }} /><span className="knob" style={{ left: `${pct}%` }} /></div>
        <div className="wg-media-ctl">
          <small className="ell">{data.labels?.[0] ? `◂ ${data.labels[0]}` : ''}</small>
          <span>⏮</span><span className="pl">▶</span><span>⏭</span>
          <small className="ell r">{data.labels?.[1] ? `${data.labels[1]} ▸` : ''}</small>
        </div>
      </div>
    );
  } else if (k === 'cultivos') {
    const keys = (data.labels ?? []).filter((x): x is CropKey => x in CROP_INFO);
    const mode = data.unit || 'ciclo';
    const cols = Math.max(2, Math.min(6, Math.round(Math.sqrt((keys.length || 1) * (w / Math.max(120, h - 60))))));
    const info = (c: (typeof CROP_INFO)[CropKey]) => mode === 'rebrota' ? (c.rebrota ? `Rebrota em ${c.rebrota[0]}${c.rebrota[1] !== c.rebrota[0] ? `–${c.rebrota[1]}` : ''} dias` : 'Colheita única')
      : mode === 'vaso' ? `Vaso de ${c.vaso} L` : mode === 'caixa' ? `Caixa ${c.caixa[0]} × ${c.caixa[1]} cm` : `Ciclo ${c.ciclo[0]}–${c.ciclo[1]} dias`;
    body = (
      <div className="wg-crops" style={{ ['--pc' as string]: color }}>
        <div className="wg-crops-t"><b>{data.title || 'Cultivos'}</b>{data.sub && <span>{data.sub}</span>}</div>
        <div className="wg-crops-g" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {keys.map((key, i) => (
            <div key={key} className="wg-crop">
              <span className="n">{i + 1}</span>
              <CropArt k={key} size={Math.max(48, Math.min(120, (w / cols) * 0.62))} />
              <b className="ell">{CROP_INFO[key].nome}</b>
              <small className="ell">{info(CROP_INFO[key])}</small>
            </div>
          ))}
          {!keys.length && <span className="t3">Dê dois cliques e escreva as plantas (alface, tomate, cenoura…)</span>}
        </div>
      </div>
    );
  } else if (k === 'cartaz') {
    body = (
      <div className={`wg-poster${data.img ? ' photo' : ''}`} style={{ ['--pc' as string]: color, ...(data.img ? { backgroundImage: `linear-gradient(100deg, rgb(10 20 10 / .72) 0%, rgb(10 20 10 / .35) 55%, transparent 80%), url("${data.img}")` } : {}) }}>
        <div className="glow" />
        <div className="wg-poster-t"><b>{data.title}</b>{data.sub && <span>{data.sub}</span>}</div>
        {values.length > 1 && (
          <svg className="wg-poster-ch" width="100%" height={60} viewBox={`0 0 ${Math.max(10, w - 40)} 60`} preserveAspectRatio="none" aria-hidden>
            <path d={`${sparkPath(values, w - 40, 60)} L${w - 42} 60 L2 60Z`} style={{ fill: 'rgb(255 255 255 / .18)' }} />
            <path d={sparkPath(values, w - 40, 60)} style={{ stroke: '#fff', fill: 'none', strokeWidth: 2 }} />
          </svg>
        )}
        <div className="wg-chips">{(data.items ?? []).map((it, i) => <span key={i} className="wg-glass"><small>{it.t}</small><b>{it.v}</b></span>)}</div>
      </div>
    );
  } else if (k === 'funil') {
    const items = data.items ?? [];
    const n = items.length;
    const vals = items.map((it) => numOf(it.v));
    body = (
      <div className="wg-funnel" style={{ ['--pc' as string]: color }}>
        {data.sub && <span className="t3 wg-funnel-sub">{data.sub}</span>}
        {items.map((it, i) => {
          const top = 100 - (i * 62) / Math.max(1, n), bot = 100 - ((i + 1) * 62) / Math.max(1, n);
          const conv = i > 0 && vals[i - 1] > 0 ? (vals[i] / vals[i - 1]) * 100 : null;
          return (
            <div key={i} className="wg-fn-row">
              {conv != null && <span className="wg-fn-conv">↓ {conv.toLocaleString('pt-BR', { maximumFractionDigits: conv < 10 ? 1 : 0 })}%</span>}
              <div className="wg-fn-bar" style={{ clipPath: `polygon(${(100 - top) / 2}% 0, ${100 - (100 - top) / 2}% 0, ${100 - (100 - bot) / 2}% 100%, ${(100 - bot) / 2}% 100%)`, opacity: 1 - (i / Math.max(1, n)) * 0.55 }}>
                <b>{it.v ? fmtNum(vals[i]) : ''}</b><span className="ell">{it.t}</span>
              </div>
              {it.s && <small className="wg-fn-note ell">{it.s}</small>}
            </div>
          );
        })}
        {!n && <span className="t3">Dê dois cliques e escreva as etapas: Visitantes | 12000</span>}
      </div>
    );
  } else if (k === 'persona') {
    body = (
      <div className="wg-psn" style={{ ['--pc' as string]: color }}>
        <div className="row" style={{ gap: 10 }}>
          <span className="wg-av lg" style={{ background: color }}>{personaInitials(data.title)}</span>
          <span className="grow" style={{ minWidth: 0 }}><span className="mono t3" style={{ fontSize: 9.5, letterSpacing: '.08em' }}>PERSONA</span><b className="ell" style={{ display: 'block', fontSize: 15 }}>{data.title}</b><span className="t3" style={{ display: 'block', fontSize: 11.5 }}>{data.sub}</span></span>
        </div>
        <div className="wg-ps-rows">
          {(data.items ?? []).map((it, i) => (
            <div key={i} className="wg-ps-row">
              <span className="wg-ps-k"><Icon name={PERSONA_IC.find(([r]) => r.test(it.t))?.[1] ?? 'spark'} size={12} />{it.t}</span>
              <span className="wg-ps-v">{it.v}</span>
            </div>
          ))}
        </div>
      </div>
    );
  } else if (k === 'calendario') {
    const cols = data.labels?.length ? data.labels : ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
    const items = data.items ?? [];
    const norm = (x?: string) => String(x ?? '').trim().toLowerCase().slice(0, 3);
    body = (
      <div className="wg-cal">
        {data.sub && <span className="t3 wg-cal-sub">{data.sub}</span>}
        <div className="wg-cal-g" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
          {cols.map((c) => (
            <div key={c} className="wg-cal-col">
              <span className="wg-cal-h mono">{c}</span>
              {items.filter((it) => norm(it.v) === norm(c)).map((it, i) => (
                <span key={i} className="wg-cal-it" style={{ ['--cc' as string]: lnVar(channelColor(it.s)) }}>
                  <b>{it.t}</b>{it.s && <small>{it.s}</small>}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  } else if (k === 'agenda') { body = <AgendaBody id={id} data={data} color={color} />;
  } else if (k === 'operacao') { body = <OperacaoBody id={id} data={data} color={color} width={w} />;
  } else if (k === 'habito') { body = <HabitBody id={id} data={data} color={color} />;
  } else if (k === 'mes') { body = <MonthBody id={id} data={data} color={color} />;
  } else if (k === 'dia') { body = <DayBody id={id} data={data} color={color} />;
  } else if (k === 'rosca') {
    const items = data.items ?? [];
    const nums = items.map((it) => numOf(it.v));
    const tot = nums.reduce((a, b) => a + b, 0) || 1;
    const PAL = ['acento', 'azul', 'verde', 'amarelo', 'rosa', 'roxo', 'laranja', 'cinza'] as const;
    const R = Math.max(28, Math.min(h - 70, (w - 24) * 0.42) / 2), C = 2 * Math.PI * R;
    let acc = 0;
    body = (
      <div className="wg-donut">
        <div className="wg-donut-c">
          <svg width={R * 2 + 18} height={R * 2 + 18} viewBox={`0 0 ${R * 2 + 18} ${R * 2 + 18}`} aria-hidden>
            <circle cx={R + 9} cy={R + 9} r={R} className="bg" />
            {nums.map((v, i) => {
              const len = (v / tot) * C; const off = acc; acc += len;
              return <circle key={i} cx={R + 9} cy={R + 9} r={R} className="seg" style={{ stroke: lnVar(PAL[i % PAL.length]), strokeDasharray: `${Math.max(0, len - 2)} ${C}`, strokeDashoffset: -off }} transform={`rotate(-90 ${R + 9} ${R + 9})`} />;
            })}
          </svg>
          <div className="wg-donut-v"><b>{fmt(nums.reduce((a, b) => a + b, 0))}</b><small>{data.unit || 'total'}</small></div>
        </div>
        <div className="wg-donut-l">
          {items.map((it, i) => (
            <span key={i} className="wg-donut-it"><i style={{ background: lnVar(PAL[i % PAL.length]) }} /><span className="ell">{it.t}</span><b>{Math.round((nums[i] / tot) * 100)}%</b></span>
          ))}
        </div>
      </div>
    );
  } else if (k === 'status') {
    body = (
      <div className="wg-list">
        {(data.items ?? []).map((it, i) => (
          <div key={i} className="wg-li">
            <span className="ell">{it.t}</span>
            {it.v && <span className="mono t2">{it.v}</span>}
            {it.s && <span className={`wg-pill ${STATUS_TONE(it.s)}`}>{it.s}</span>}
          </div>
        ))}
      </div>
    );
  }
  // Gráfico sem base: em vez de números inventados, avisa e convida a ligar os dados.
  const empty = !data.src && !editing && CHART_KINDS.includes(k) && isEmptyChart(k, data);
  if (empty) body = (
    <div className="wg-empty">
      <span className="wg-empty-ic" style={{ color }}><svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg></span>
      <b>Sem dados para mostrar</b>
      <small>Nenhuma base ligada a este gráfico.</small>
      <button className="btn sm nodrag" onClick={(e) => { e.stopPropagation(); rf.setNodes((ns) => ns.map((n) => (n.selected === (n.id === id) ? n : { ...n, selected: n.id === id }))); }} onDoubleClick={(e) => e.stopPropagation()}>Conectar dados</button>
      <small className="wg-empty-alt">ou dois cliques para digitar</small>
    </div>
  );
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={150} minHeight={70} />
      <div className={`el wg-el sel-able wg-${k}${empty ? ' is-empty' : ''}${data.dark ? ' wg-dark' : ''}${born}`} style={styleOf(data, { width: w, height: h })} onDoubleClick={() => !data.locked && setEditing(id)}>
        <Ports />
        <PrimeiraBusca d={data} st={liveSt} />
        {!['cartaz', 'pessoa', 'midia', 'cultivos', 'persona', 'agenda', 'habito', 'mes', 'dia', 'operacao'].includes(k) && !editing && <div className="wg-hd">
          {data.icon && <span className="wg-ic" style={{ color }}><Glyph name={data.icon} size={14} /></span>}
          <span className="ell wg-t">{data.title || <span className="t3">Título</span>}</span>
          {k === 'metrica' && data.sub && <span className="t3 ell" style={{ marginLeft: 'auto', fontSize: 11 }}>{data.sub}</span>}
        </div>}
        {editing ? <WidgetEditor data={{ ...data, kind: k }} onDone={(p) => { if (p) update(id, p); setEditing(null); }} /> : body}
      </div>
      <LiveBadge d={data} st={liveSt} />
    </>
  );
});

export const nodeTypes2 = { card: CardNode, hub: HubNode, app: AppNode, group: GroupNode, pin: PinNode, widget: WidgetNode };
