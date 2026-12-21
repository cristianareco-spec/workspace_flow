import { useEffect, useRef, useState } from 'react';
import { Avatar, HealthTag, Icon, PersonName } from '../../components/ui';
import { Estado } from '../../components/MarcaMotion';
import { useTrama } from '../../data/store';
import { HEALTH, KIND, STEP_STATUS, type ChecklistData, type MilestoneData, type NoteData, type PhaseData, type PhaseState, type Space, type StepData, type TramaEdge, type TramaNode } from '../../data/types';
import { Select } from '../../components/Select';
import { orderedPhases } from './views';

/**
 * Cronograma: a leitura em lista do espaço. Ocupa a tela inteira, em duas colunas:
 * a principal (do lado que a pessoa escolher) e uma lateral, que pode ser esticada. Cada bloco pode trocar de coluna ou sair.
 */
const STATE: Record<PhaseState, string> = { done: 'Concluída', active: 'Em andamento', next: 'Planejada' };
const STATE_COLOR: Record<PhaseState, string> = { done: 'var(--ok)', active: 'var(--warn)', next: 'rgb(var(--fg-rgb) / .22)' };
type Bloco = 'fases' | 'itens' | 'pendencias' | 'resumo' | 'marcos' | 'pessoas';
const BLOCO: Record<Bloco, string> = { fases: 'Fases e etapas', itens: 'O que há no quadro', pendencias: 'Pendências', resumo: 'Resumo', marcos: 'Marcos', pessoas: 'Quem faz o quê' };
type Cfg = { lado: 'esquerda' | 'direita'; w: number; main: Bloco[]; side: Bloco[] };
const TIPO: Record<string, string> = { card: 'Cards', widget: 'Indicadores', dev: 'Código e ferramentas', note: 'Notas', checklist: 'Checklists', step: 'Etapas', decision: 'Decisões', table: 'Tabelas', group: 'Grupos', embed: 'Páginas e apps', text: 'Textos' };

function useCfg(spaceId: string, temFases: boolean) {
  const key = 'trama.crono.' + spaceId;
  const padrao: Cfg = temFases ? { lado: 'esquerda', w: 380, main: ['fases', 'pendencias'], side: ['resumo', 'marcos', 'pessoas'] } : { lado: 'esquerda', w: 380, main: ['itens', 'pendencias'], side: ['resumo'] };
  const [cfg, setCfg] = useState<Cfg>(() => { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v && Array.isArray(v.main) && Array.isArray(v.side) ? { ...padrao, ...v } : padrao; } catch { return padrao; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(cfg)); } catch { /* sem armazenamento */ } }, [key, cfg]);
  return [cfg, setCfg] as const;
}

export function Cronograma({ space, nodes, onUpdate, onPick, onNewNote }: {
  space: Space; nodes: TramaNode[]; edges: TramaEdge[];
  onUpdate: (id: string, patch: Record<string, unknown>) => void; onPick: (id: string) => void; onNewNote: (text: string) => void;
}) {
  const [cfg, setCfg] = useCfg(space.id, nodes.some((n) => n.type === 'phase'));
  const [add, setAdd] = useState<'main' | 'side' | null>(null);
  const drag = useRef<{ x: number; w: number } | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [draftText, setDraftText] = useState('');
  const phases = orderedPhases(nodes);
  const kids = (pid: string) => nodes.filter((n) => n.parentId === pid);
  const minutes = (pid: string) => kids(pid).filter((n) => n.type === 'step').reduce((m, n) => m + (Number((n.data as StepData).minutes) || 0), 0);
  const total = Math.max(1, phases.reduce((m, p) => m + Math.max(minutes(p.id), 30), 0));
  const milestones = phases.flatMap((p) => kids(p.id).filter((n) => n.type === 'milestone').map((m) => ({ m, p })));
  const nextMs = milestones.find(({ p }) => (p.data as PhaseData).state !== 'done');
  const pend = [
    ...nodes.filter((n) => n.type === 'note').map((n) => ({ id: n.id, text: (n.data as NoteData).text, origin: (n.data as NoteData).label || 'Nota', phase: n.parentId })),
    ...nodes.filter((n) => n.type === 'checklist').flatMap((n) => (n.data as ChecklistData).items.filter((i) => !i.done).map((i) => ({ id: n.id, text: i.t, origin: (n.data as ChecklistData).title, phase: n.parentId }))),
  ];
  const phaseTitle = (id?: string) => (id ? String((nodes.find((n) => n.id === id)?.data as PhaseData | undefined)?.title ?? '') : 'Sem fase');
  const done = phases.filter((p) => (p.data as PhaseData).state === 'done').length;
  const lefts = phases.reduce<number[]>((a, _p, i) => [...a, i === 0 ? 0 : a[i - 1] + Math.max(minutes(phases[i - 1].id), 30)], []);

  const allOpen = phases.length > 0 && phases.every((p) => open[p.id] ?? (p.data as PhaseData).state === 'active');
  const steps = nodes.filter((n) => n.type === 'step');
  const pessoas = Object.entries(steps.reduce<Record<string, { n: number; min: number; feito: number }>>((a, n) => { const d = n.data as StepData; const k = d.owner || ''; a[k] = a[k] ?? { n: 0, min: 0, feito: 0 }; a[k].n++; a[k].min += Number(d.minutes) || 0; if (d.status === 'ok') a[k].feito++; return a; }, {})).sort((a, b) => b[1].n - a[1].n);
  const tipos = Object.entries(nodes.filter((n) => !n.parentId && n.type !== 'phase').reduce<Record<string, TramaNode[]>>((a, n) => { (a[n.type!] = a[n.type!] ?? []).push(n); return a; }, {})).sort((a, b) => b[1].length - a[1].length);
  const nome = (n: TramaNode) => { const d = n.data as { title?: string; text?: string; label?: string }; return String(d.title || d.text || d.label || 'Sem título').split('\n')[0].slice(0, 80); };
  const fora = (Object.keys(BLOCO) as Bloco[]).filter((b) => !cfg.main.includes(b) && !cfg.side.includes(b));
  const mover = (b: Bloco) => setCfg((c) => (c.main.includes(b) ? { ...c, main: c.main.filter((x) => x !== b), side: [...c.side, b] } : { ...c, side: c.side.filter((x) => x !== b), main: [...c.main, b] }));
  const tirar = (b: Bloco) => setCfg((c) => ({ ...c, main: c.main.filter((x) => x !== b), side: c.side.filter((x) => x !== b) }));
  const por = (b: Bloco, onde: 'main' | 'side') => { setCfg((c) => ({ ...c, [onde]: [...c[onde], b] })); setAdd(null); };

  const corpo = (b: Bloco) => {
    if (b === 'resumo') return (
        <div className="sum-grid cg-sum">
          <div className="card sum">
            <span className="mono t3">SAÚDE</span>
            {space.health ? <HealthTag health={space.health}> · <span className="mono">{space.pct ?? 0}%</span></HealthTag> : <span className="t2">Sem avaliação</span>}
            <Select className="sm" value={space.health ?? ''} label="Saúde do espaço" style={{ width: '100%' }}
              onChange={(v) => useTrama.getState().updateSpace(space.id, { health: (v || undefined) as Space['health'] })}
              options={[{ value: '', label: 'Sem avaliação' }, ...(['No prazo', 'Atenção', 'Crítico'] as const).map((h) => ({ value: h, label: h, icon: <span className="dot" style={{ width: 6, height: 6, borderRadius: 3, background: HEALTH[h].color }} /> }))]} />
          </div>
          <div className="card sum">
            <span className="mono t3">PRÓXIMO MARCO</span>
            {nextMs ? <><span style={{ fontWeight: 600 }}>{(nextMs.m.data as MilestoneData).title}</span><span className="mono t3">{(nextMs.m.data as MilestoneData).date}</span></> : <span className="t2">Nenhum marco pendente</span>}
          </div>
          <div className="card sum">
            <span className="mono t3">FASES</span>
            <span style={{ fontWeight: 600, fontSize: 20 }}>{done} de {phases.length}</span>
            <span className="mono t3">CONCLUÍDAS</span>
          </div>
          <div className="card sum">
            <span className="mono t3">PENDÊNCIAS</span>
            <span style={{ fontWeight: 600, fontSize: 20 }}>{pend.length}</span>
            <span className="mono t3">NOTAS E ITENS DE CHECKLIST</span>
          </div>
        </div>

    );
    if (b === 'fases') return (
        <>
          <div className="row" style={{ justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
            <span className="row" style={{ gap: 8 }}><button className="btn g sm" onClick={() => setOpen(Object.fromEntries(phases.map((p) => [p.id, !allOpen])))}>{allOpen ? 'Recolher tudo' : 'Expandir tudo'}</button></span>
            <span className="row t3" style={{ gap: 12, fontSize: 12 }}>
              {(Object.keys(STATE) as PhaseState[]).map((k) => <span key={k} className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: STATE_COLOR[k] }} />{STATE[k]}</span>)}
            </span>
          </div>
          {phases.length === 0 && <div className="t3" style={{ padding: 16 }}>Crie fases no mapa (F) ou peça para a IA montar.</div>}
          {phases.map((p) => {
            const d = p.data as PhaseData;
            const m = Math.max(minutes(p.id), 30);
            const left = (lefts[phases.indexOf(p)] / total) * 100;
            const steps = kids(p.id).filter((n) => n.type === 'step' || n.type === 'milestone' || n.type === 'decision');
            const isOpen = open[p.id] ?? d.state === 'active';
            return (
              <div key={p.id} className="gantt-row">
                <div className="gantt-line">
                  <button className="row gantt-name" onClick={() => setOpen((o) => ({ ...o, [p.id]: !isOpen }))}>
                    <Icon name={isOpen ? 'chev-d' : 'chev-r'} /><span className="ell" style={{ fontWeight: 500 }}>{d.title}</span>
                  </button>
                  <Select className="sm" value={d.state} label={`Situação da fase ${d.title}`} style={{ width: 130, fontSize: 12 }}
                    onChange={(v) => onUpdate(p.id, { state: v })}
                    options={(Object.keys(STATE) as PhaseState[]).map((k) => ({ value: k, label: STATE[k] }))} />
                  <input className="inline-edit mono" defaultValue={d.label} aria-label={`Prazo da fase ${d.title}`} style={{ width: 110, fontSize: 11 }}
                    onBlur={(e) => e.currentTarget.value !== d.label && onUpdate(p.id, { label: e.currentTarget.value.toUpperCase() })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }} />
                  <div className="gantt-track">
                    <span className="gantt-bar" style={{ left: `${left}%`, width: `${(m / total) * 100}%`, background: STATE_COLOR[d.state] }} title={`${minutes(p.id)} min`} />
                  </div>
                </div>
                {isOpen && steps.map((s) => {
                  const sd = s.data as StepData & MilestoneData;
                  const k = KIND[s.type as keyof typeof KIND];
                  return (
                    <button key={s.id} className="gantt-step" onClick={() => onPick(s.id)}>
                      <Icon name={k.icon} style={{ color: k.color }} />
                      <span className="ell">{s.type === 'step' ? `${sd.n} · ` : ''}{sd.title}</span>
                      <span className="mono t3">{s.type === 'step' ? `${sd.minutes} MIN` : s.type === 'milestone' ? sd.date : 'DECISÃO'}</span>
                      {s.type === 'step' ? <span className="row t2" style={{ gap: 6, fontSize: 12 }}><Avatar id={sd.owner} sm /><PersonName id={sd.owner} /></span> : <span />}
                      {s.type === 'step' ? <span className="row t2" style={{ gap: 6, fontSize: 12 }}><span className={`status-dot ${sd.status}`} />{STEP_STATUS[sd.status]}</span> : <span />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </>
    );
    if (b === 'pendencias') return (
        <>
          <div className="row" style={{ justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
            <span className="t3" style={{ fontSize: 12.5 }}>Vindas de notas e checklists</span>
            <form className="row" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); if (draftText.trim()) { onNewNote(draftText.trim()); setDraftText(''); } }}>
              <input className="field" value={draftText} onChange={(e) => setDraftText(e.target.value)} placeholder="Descreva a pendência" aria-label="Nova pendência" style={{ width: 'min(260px, 40vw)', height: 28 }} onKeyDown={(e) => e.stopPropagation()} />
              <button className="btn" disabled={!draftText.trim()}><Icon name="plus" />Nova pendência</button>
            </form>
          </div>
          {pend.length === 0 && <div className="t3" style={{ padding: 16, fontSize: 13 }}>Nenhuma pendência aberta.</div>}
          {pend.map((x, i) => (
            <button key={i} className="pend-row" onClick={() => onPick(x.id)}>
              <span className="ell">{x.text}</span><span className="t2 ell">{x.origin}</span><span className="t3 ell">{phaseTitle(x.phase)}</span>
            </button>
          ))}
        </>
    );
    if (b === 'marcos') return milestones.length ? (
      <>{milestones.map(({ m, p }) => { const md = m.data as MilestoneData; const ok = (p.data as PhaseData).state === 'done'; return (
        <button key={m.id} className="cg-line" onClick={() => onPick(m.id)}><span className="cg-dia" style={{ background: ok ? 'var(--ok)' : 'var(--accent)' }} /><span className="ell" style={{ fontWeight: 500 }}>{md.title}</span><span className="mono t3">{md.date}</span></button>
      ); })}</>
    ) : <Estado compacto tipo="vazio" titulo="Nenhum marco." texto="Crie marcos no mapa para ver as datas importantes aqui." />;
    if (b === 'pessoas') return pessoas.length ? (
      <>{pessoas.map(([id, v]) => (
        <div key={id || 'x'} className="cg-line st"><span className="row" style={{ gap: 8, minWidth: 0 }}>{id ? <><Avatar id={id} sm /><span className="ell"><PersonName id={id} /></span></> : <span className="t2">Sem responsável</span>}</span><span className="cg-prog"><i style={{ width: `${(v.feito / v.n) * 100}%` }} /></span><span className="mono t3">{v.feito}/{v.n} · {v.min} MIN</span></div>
      ))}</>
    ) : <Estado compacto tipo="vazio" titulo="Nenhuma etapa com responsável ainda." />;
    return tipos.length ? (
      <>{tipos.map(([t, list]) => (
        <details key={t} className="cg-tipo" open={list.length <= 6}>
          <summary><Icon name="chev-r" /><span style={{ fontWeight: 500 }}>{TIPO[t] ?? t}</span><span className="mono t3">{list.length}</span></summary>
          {list.slice(0, 40).map((n) => <button key={n.id} className="cg-line sub" onClick={() => onPick(n.id)}><span className="ell">{nome(n)}</span></button>)}
        </details>
      ))}</>
    ) : <Estado compacto tipo="vazio" titulo="O quadro está vazio." texto="Comece pelo primeiro card. O resto se arruma." />;
  };
  const bloco = (b: Bloco, onde: 'main' | 'side') => (
    <section key={b} className={`card cg-bloco cg-${b}`}>
      <header className="cg-bh"><b>{BLOCO[b]}</b>
        <button className="btn g i sm" title={onde === 'main' ? 'Mover para a coluna lateral' : 'Mover para a coluna principal'} aria-label={`Mover ${BLOCO[b]} de coluna`} onClick={() => mover(b)}><Icon name="conn" /></button>
        <button className="btn g i sm" title="Tirar do cronograma" aria-label={`Tirar ${BLOCO[b]}`} onClick={() => tirar(b)}><Icon name="x" /></button>
      </header>
      <div className="cg-bc">{corpo(b)}</div>
    </section>
  );
  const coluna = (onde: 'main' | 'side') => (
    <div className={`cg-col ${onde}`}>
      {cfg[onde].map((b) => bloco(b, onde))}
      {fora.length > 0 && (
        <div className="cg-add">
          <button className="btn g" onClick={() => setAdd(add === onde ? null : onde)} aria-expanded={add === onde}><Icon name="plus" />Adicionar {onde === 'main' ? 'na principal' : 'na lateral'}</button>
          {add === onde && <div className="cg-pop float">{fora.map((b) => <button key={b} onClick={() => por(b, onde)}>{BLOCO[b]}</button>)}</div>}
        </div>
      )}
    </div>
  );
  const esq = cfg.lado === 'esquerda';
  const move = (e: React.PointerEvent) => { if (!drag.current) return; const dx = e.clientX - drag.current.x; setCfg((c) => ({ ...c, w: Math.max(260, Math.min(720, drag.current!.w + (esq ? -dx : dx))) })); };

  return (
    <div className="view-pane cg">
      <header className="cg-top">
        <span className="cg-tt"><b>Cronograma</b><small>O espaço em lista: o que vem primeiro, quem faz e o que falta. Clique em qualquer linha para ir ao card no mapa.</small></span>
        <span className="row" style={{ gap: 6 }}>
          <span className="t3" style={{ fontSize: 12 }}>Principal</span>
          <span className="cg-seg" role="group" aria-label="Lado da coluna principal">
            {(['esquerda', 'direita'] as const).map((l) => <button key={l} className={cfg.lado === l ? 'on' : ''} aria-pressed={cfg.lado === l} onClick={() => setCfg((c) => ({ ...c, lado: l }))}>{l === 'esquerda' ? 'À esquerda' : 'À direita'}</button>)}
          </span>
        </span>
      </header>
      <div className={`cg-grid${cfg.side.length || fora.length ? '' : ' so'}`} style={{ gridTemplateColumns: esq ? `minmax(0, 1fr) 10px ${cfg.w}px` : `${cfg.w}px 10px minmax(0, 1fr)` }}>
        {esq ? coluna('main') : coluna('side')}
        <div className="cg-rz" role="separator" aria-orientation="vertical" aria-label="Esticar a coluna lateral" title="Arraste para esticar"
          onPointerDown={(e) => { drag.current = { x: e.clientX, w: cfg.w }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} />
        {esq ? coluna('side') : coluna('main')}
      </div>
    </div>
  );
}
