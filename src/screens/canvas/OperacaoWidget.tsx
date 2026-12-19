/**
 * Painel de operação: cada item do plano vira uma "placa" numa grade inclinada, com o valor em cima.
 * A placa abaixo do esperado acende em vermelho e abre um cartão com o que fazer e o botão Criar tarefa.
 * Os itens vêm digitados (Nome | valor | status) ou de uma base ligada ao gráfico.
 */
import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useReactFlow } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { useAvisos } from '../../components/Avisos';
import { notify } from '../../components/Notice';
import type { TramaEdge, TramaNode, WidgetData } from '../../data/types';
import { useCanvasActions } from './context';

const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const num = (v?: string) => { const n = Number(String(v ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; };
const fmt = (n: number) => (Math.abs(n) >= 10000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }));
const BAD = /alert|atras|risco|parad|crít|critic|falh|baix|erro/i;
const uid = () => `n-${Math.random().toString(36).slice(2, 9)}`;

export type Placa = { t: string; v: number; s?: string; bad: boolean; ratio: number };
/** Esperado = meta por item (campo Meta) ou a mediana dos itens. Alerta abaixo de 60% do esperado ou com status de problema. */
export function lerPlacas(d: WidgetData): { placas: Placa[]; esperado: number; total: number } {
  const raw = (d.items ?? []).map((it) => ({ t: it.t, v: num(it.v), s: it.s }));
  const sorted = raw.map((r) => r.v).sort((a, b) => a - b);
  const mediana = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const esperado = d.max && d.max > 0 ? d.max : mediana;
  const placas = raw.map((r) => { const ratio = esperado > 0 ? r.v / esperado : 1; return { ...r, ratio, bad: BAD.test(r.s ?? '') || (esperado > 0 && ratio < 0.6) }; });
  return { placas, esperado, total: raw.reduce((a, r) => a + r.v, 0) };
}

export function OperacaoBody({ id, data, width }: { id: string; data: WidgetData; color: string; width: number }) {
  const reduce = useReducedMotion();
  const rf = useReactFlow();
  const { insert } = useCanvasActions();
  const { placas, esperado, total } = useMemo(() => lerPlacas(data), [data]);
  const bads = placas.filter((p) => p.bad);
  const [pick, setPick] = useState<number | null>(null);
  const sel = pick != null ? placas[pick] : null;
  const unit = data.unit ?? '';
  const cols = Math.max(2, Math.min(8, Math.ceil(Math.sqrt(placas.length * 1.25))));
  const okN = placas.length - bads.length;
  const pct = placas.length ? okN / placas.length : 0;
  const serie = data.values?.length ? data.values : placas.map((p) => p.v);
  const mx = Math.max(1, ...serie);
  const pts = serie.map((v, i) => `${(i / Math.max(1, serie.length - 1)) * 100},${34 - (v / mx) * 30}`).join(' ');
  const criar = (p: Placa) => {
    const me = rf.getNode(id);
    const nid = uid();
    // Primeiro lugar livre: à direita do painel e, se estiver ocupado, descendo e depois avançando.
    const all = rf.getNodes().filter((n) => n.id !== id);
    const hit = (x: number, y: number) => all.some((n) => x < n.position.x + (n.width ?? 280) + 30 && x + 270 > n.position.x - 30 && y < n.position.y + (n.height ?? 180) + 30 && y + 160 > n.position.y - 30);
    const x0 = (me?.position.x ?? 0) + (me?.width ?? width) + 90, y0 = me?.position.y ?? 0;
    let pos = { x: x0, y: y0 };
    search: for (let c = 0; c < 8; c++) for (let r = 0; r < 8; r++) { const x = x0 + c * 320, y = y0 + r * 200; if (!hit(x, y)) { pos = { x, y }; break search; } }
    insert([{
      id: nid, type: 'card', position: pos, width: 270, height: 160,
      data: { title: `Resolver: ${p.t}`, text: `Está em ${fmt(p.v)}${unit ? ` ${unit}` : ''}, abaixo do esperado (${fmt(esperado)}${unit ? ` ${unit}` : ''}). Descobrir a causa e combinar o próximo passo.`, status: 'A fazer', statusColor: 'rosa', priority: 'alta', color: 'rosa', accent: 'lado' },
    } as unknown as TramaNode], [{ id: uid(), source: id, sourceHandle: 'r', target: nid, targetHandle: 'l', type: 'flow', data: { label: 'AÇÃO', tag: 'pill', color: 'rosa', dashed: true } } as TramaEdge]);
    notify(`Tarefa criada para ${p.t}.`);
    setPick(null);
  };
  const avisar = (p: Placa) => {
    useAvisos.getState().push({ svc: 'trama', title: `${p.t} abaixo do esperado`, body: `${fmt(p.v)}${unit ? ` ${unit}` : ''} de ${fmt(esperado)}${unit ? ` ${unit}` : ''} esperados · ${data.title || 'Painel de operação'}`, tone: 'erro' });
    notify('Aviso enviado.');
  };
  return (
    <div className="op">
      <div className="op-hd">
        <div style={{ minWidth: 0 }}>
          <small className="ell">{data.sub || 'Operação'}</small>
          <b className="ell">{data.title || 'Painel de operação'}</b>
        </div>
        <span className="op-total"><i><Icon name="sun" size={14} /></i><span><b>{fmt(unit === '%' && placas.length ? total / placas.length : total)}{unit && <em> {unit}</em>}</b><small>{unit === '%' ? 'Média' : 'Total'}</small></span></span>
      </div>
      <div className="op-stage" onClick={(e) => { stop(e); setPick(null); }}>
        <div className="op-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {placas.map((p, i) => (
            <motion.button key={`${p.t}-${i}`} className={`op-tile nodrag${p.bad ? ' bad' : ''}${pick === i ? ' on' : ''}`} title={p.t} aria-label={`${p.t}: ${fmt(p.v)}${p.bad ? ', abaixo do esperado' : ''}`}
              style={{ ['--lv' as string]: Math.max(0.25, Math.min(1, p.ratio)) }}
              initial={reduce ? false : { opacity: 0, y: 14, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.025 * i, type: 'spring', stiffness: 320, damping: 24 }}
              whileHover={{ y: -4 }} onClick={(e) => { stop(e); setPick(pick === i ? null : i); }} onDoubleClick={stop}>
              <span className="op-val">{fmt(p.v)}</span>
              <span className="op-name ell">{p.t}</span>
              {p.bad && <span className="op-warn"><Icon name="alert" size={13} /></span>}
            </motion.button>
          ))}
          {!placas.length && <span className="op-empty">Dê dois cliques e escreva um item por linha: Nome | valor | status. Ou ligue este painel a uma base do quadro.</span>}
        </div>
        <AnimatePresence>
          {sel && (
            <motion.div key={pick} className={`op-card nodrag nowheel${sel.bad ? ' bad' : ''}`} onClick={stop} onDoubleClick={stop}
              initial={{ opacity: 0, y: 12, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.96 }} transition={{ type: 'spring', stiffness: 420, damping: 28 }}>
              <div className="op-card-hd"><b className="ell">{sel.bad ? `${sel.t} abaixo do esperado` : sel.t}</b>{sel.bad ? <span className="op-tag bad">Ação necessária</span> : <span className="op-tag">No ritmo</span>}</div>
              <p><b>{fmt(sel.v)}{unit ? ` ${unit}` : ''}</b> {sel.bad ? `detectado, bem abaixo do esperado (${fmt(esperado)}${unit ? ` ${unit}` : ''}).` : `de ${fmt(esperado)}${unit ? ` ${unit}` : ''} esperados (${Math.round(sel.ratio * 100)}%).`}{sel.s ? ` Status: ${sel.s}.` : ''}</p>
              {sel.bad && (
                <>
                  <div className="op-li"><span>✓</span>Veja o que mudou neste item nos últimos dias</div>
                  <div className="op-li"><span>✓</span>Combine o próximo passo com quem cuida dele</div>
                  <div className="op-act">
                    <button className="op-btn p" onClick={() => criar(sel)}><Icon name="plus" size={13} />Criar tarefa</button>
                    <button className="op-btn" onClick={() => avisar(sel)}>Avisar</button>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="op-ft">
        <div className="op-box">
          <small>SAÚDE DO PLANO</small>
          <div className="op-gauge">
            <svg viewBox="0 0 100 56" aria-hidden="true">
              <path d="M8 50a42 42 0 0 1 84 0" fill="none" stroke="rgb(255 255 255 / .1)" strokeWidth="7" strokeLinecap="round" />
              <motion.path d="M8 50a42 42 0 0 1 84 0" fill="none" stroke={bads.length ? '#F5B544' : '#2DD4BF'} strokeWidth="7" strokeLinecap="round" pathLength={1} initial={{ strokeDasharray: '0 1' }} animate={{ strokeDasharray: `${pct} 1` }} transition={{ duration: reduce ? 0 : 0.9, ease: [0.2, 0, 0, 1] }} />
            </svg>
            <span><b>{okN}</b><i>no ritmo</i></span>
            <span className={bads.length ? 'bad' : ''}><b>{bads.length}</b><i>em alerta</i></span>
          </div>
        </div>
        <div className="op-box grow">
          <small>{data.values?.length ? 'TENDÊNCIA' : 'PERFIL DOS ITENS'}{bads.length > 0 && <em>Atenção</em>}</small>
          <svg className="op-trend" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id={`opg-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2DD4BF" stopOpacity=".5" /><stop offset="1" stopColor="#2DD4BF" stopOpacity="0" /></linearGradient></defs>
            {serie.length > 1 && <><polygon points={`0,36 ${pts} 100,36`} fill={`url(#opg-${id})`} /><polyline points={pts} fill="none" stroke="#2DD4BF" strokeWidth="1.4" vectorEffect="non-scaling-stroke" /></>}
          </svg>
        </div>
      </div>
    </div>
  );
}
