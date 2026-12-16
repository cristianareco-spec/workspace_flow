import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTrama } from '../data/store';
import { config } from '../config';
import { HEALTH, type Health, type Space } from '../data/types';
import { Avatar, HealthTag, Icon, PersonName } from '../components/ui';
import type { IconName } from '../components/icons';

const NAV: [string, IconName, string | null][] = [
  ['Espaços', 'grid', '/'], ['Trilhas', 'route', null], ['Materiais', 'folder', null], ['Pessoas', 'users', null],
];

export default function Espacos() {
  const spaces = useTrama((s) => s.spaces);
  const activity = useTrama((s) => s.activity);
  const me = useTrama((s) => s.me);
  const createSpace = useTrama((s) => s.createSpace);
  const navigate = useNavigate();
  const [type, setType] = useState<'Todos' | 'Implantação' | 'Trilha'>('Todos');
  const [phase, setPhase] = useState('');
  const [health, setHealth] = useState<Health | null>(null);
  const [q, setQ] = useState('');
  const search = useRef<HTMLInputElement>(null);

  const list = useMemo(() => spaces.filter((s) =>
    (type === 'Todos' || s.kind === type) &&
    (!phase || s.phase === phase) &&
    (!health || s.health === health) &&
    (!q || s.name.toLowerCase().includes(q.toLowerCase()))), [spaces, type, phase, health, q]);

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--canvas)' }}
      onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.current?.focus(); } }}>
      <nav aria-label="Principal" style={{ width: 72, flex: 'none', background: 'var(--surface)', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '12px 0', gap: 4 }}>
        <span title={config.name} style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--ink)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: config.mark.length > 1 ? 11 : 14, marginBottom: 12 }}>{config.mark}</span>
        {NAV.map(([label, icon, to]) => to ? (
          <Link key={label} to={to} className="nav on"><Icon name={icon} className="lg" />{label}</Link>
        ) : (
          <span key={label} className="nav" aria-disabled="true" title="Próxima etapa da construção"><Icon name={icon} className="lg" />{label}</span>
        ))}
        <span className="nav" aria-disabled="true" style={{ marginTop: 'auto' }} title="Próxima etapa da construção"><Icon name="cog" className="lg" />Ajustes</span>
        <Avatar id={me} style={{ marginTop: 8, width: 28, height: 28 }} />
      </nav>

      <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header className="row" style={{ height: 72, padding: '0 32px', justifyContent: 'space-between', flex: 'none' }}>
          <div>
            <div className="mono t3">{config.team.toUpperCase()}</div>
            <h1 className="h1" style={{ marginTop: 2 }}>Espaços</h1>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <label className="row t3" style={{ width: 280, height: 32, padding: '0 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', gap: 8 }}>
              <Icon name="search" />
              <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar espaços" placeholder="Buscar espaços e materiais"
                style={{ flex: 1, border: 0, outline: 0, font: '400 14px var(--font)', background: 'transparent', minWidth: 0, color: 'var(--text)' }} />
              <span className="mono">⌘K</span>
            </label>
            <button className="btn p" onClick={() => navigate(`/espacos/${createSpace()}`)}><Icon name="plus" />Novo espaço</button>
          </div>
        </header>

        <div className="row" style={{ padding: '4px 32px 16px', gap: 8, flex: 'none' }}>
          <div className="seg">
            {(['Todos', 'Implantação', 'Trilha'] as const).map((t) => (
              <button key={t} className={type === t ? 'on' : ''} onClick={() => setType(t)}>{t}</button>
            ))}
          </div>
          <label className="row" style={{ gap: 0 }}>
            <span className="sr">Fase</span>
            <select value={phase} onChange={(e) => setPhase(e.target.value)}
              style={{ height: 32, borderRadius: 8, border: '1px solid var(--border)', padding: '0 10px', font: '500 13px var(--font)', color: 'var(--text-2)', background: 'var(--surface)' }}>
              <option value="">Todas as fases</option>
              {config.phases.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
          <span className="divider-v" style={{ margin: '0 4px' }} />
          {(Object.keys(HEALTH) as Health[]).map((h) => (
            <button key={h} className={`chip ${health === h ? 'on' : ''}`} onClick={() => setHealth(health === h ? null : h)} aria-pressed={health === h}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: HEALTH[h].color }} />{h}
            </button>
          ))}
          <span className="mono t3" style={{ marginLeft: 'auto' }}>{list.length} {list.length === 1 ? 'ESPAÇO' : 'ESPAÇOS'}</span>
        </div>

        <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 320px', gap: 24, padding: '0 32px 24px' }}>
          <div style={{ overflow: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16, alignContent: 'start', padding: 2 }}>
            {list.map((s) => <SpaceCard key={s.id} s={s} />)}
          </div>
          <aside className="card" style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
              <h2 style={{ margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600 }}>Atividade recente</h2>
              <span className="mono t3">HOJE</span>
            </div>
            <ol style={{ listStyle: 'none', margin: 0, padding: '6px 8px', overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
              {activity.length === 0 && <li className="t3" style={{ padding: '10px 8px', fontSize: 13 }}>Sem atividade ainda.</li>}
              {activity.map((a, i) => (
                <li key={i} style={{ display: 'flex', gap: 10, padding: '10px 8px', borderRadius: 8, fontSize: 13, lineHeight: '18px' }}>
                  <Avatar id={a.who} />
                  <div style={{ minWidth: 0 }}>
                    <div><span style={{ fontWeight: 500 }}>{a.label}</span> <span className="t2">{a.what}</span> <span style={{ fontWeight: 500 }}>{a.obj}</span></div>
                    <div className="mono t3" style={{ marginTop: 2 }}>{a.where} · {a.when}</div>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </main>
    </div>
  );
}

function SpaceCard({ s }: { s: Space }) {
  const hc = s.health ? HEALTH[s.health].color : 'var(--text)';
  const isTrail = s.kind === 'Trilha';
  const to = isTrail ? '#' : `/espacos/${s.id}`;
  const cols = isTrail
    ? s.thumb.map((_, i) => ({ f: 1, k: i % 3 === 2 ? 2 : 1, bg: 'transparent', bd: 'transparent', dashed: !!s.draft }))
    : s.thumb.map((n, i) => ({
      f: i === s.current ? 1.6 : 1, k: n, dashed: false,
      bg: i < (s.current ?? 0) ? 'rgba(6,118,71,.07)' : i === s.current ? `color-mix(in srgb, ${hc} 12%, transparent)` : 'rgb(var(--ink-rgb) / .03)',
      bd: i === s.current ? 'rgb(var(--ink-rgb) / .16)' : 'rgb(var(--ink-rgb) / .08)',
    }));
  return (
    <Link className="card sp" to={to} aria-disabled={isTrail} title={isTrail ? 'Modo Trilha entra na próxima etapa da construção' : undefined}>
      <div className="grid-bg" style={{ position: 'relative', height: 148, borderBottom: '1px solid var(--border)', padding: 14, display: 'flex', gap: 5, alignItems: 'stretch', backgroundSize: '12px 12px', borderRadius: '11px 11px 0 0' }}>
        {cols.map((c, i) => (
          <div key={i} style={{ flex: c.f, borderRadius: 6, background: c.bg, border: `1px solid ${c.bd}`, padding: '5px 4px', display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            {Array.from({ length: c.k }, (_, j) => (
              <span key={j} style={{ height: 12, borderRadius: 3, background: 'var(--surface)', border: '1px solid var(--border)', borderStyle: c.dashed ? 'dashed' : 'solid' }} />
            ))}
          </div>
        ))}
      </div>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <span style={{ fontWeight: 600, fontSize: 15, lineHeight: '20px' }}>{s.name}</span>
          {s.health && <span style={{ flex: 'none' }}><HealthTag health={s.health} /></span>}
          {s.draft && <span className="tag mono" style={{ flex: 'none', border: '1px dashed rgb(var(--ink-rgb) / .3)', background: 'transparent' }}>RASCUNHO</span>}
        </div>
        <div className="row t2" style={{ gap: 8, fontSize: 13 }}><span className="tag mono">{s.kind.toUpperCase()}</span><span>{s.sub}</span></div>
        {s.pct != null && (
          <div className="row" style={{ gap: 10 }}>
            <div style={{ flex: 1, height: 4, borderRadius: 999, background: 'var(--surface-2)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${s.pct}%`, background: hc }} />
            </div>
            <span className="mono">{s.pct}%</span>
          </div>
        )}
        <div className="row t3" style={{ justifyContent: 'space-between', marginTop: 'auto', fontSize: 12, lineHeight: '16px' }}>
          <span className="row" style={{ gap: 6 }}><Avatar id={s.owner} sm /><PersonName id={s.owner} /></span>
          <span className="mono">{s.meta}</span>
        </div>
      </div>
    </Link>
  );
}
