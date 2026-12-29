/**
 * "Dados reais" no painel de propriedades de um gráfico: escolhe a fonte (Meta Ads, Google Ads,
 * ClickUp ou planilha CSV), a conta e a métrica. As chaves ficam em Ajustes → Conexões.
 */
import { useEffect, useMemo, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import { Link } from 'react-router-dom';
import { desktop, type DataProvider, type DataSrc } from '../../platform';
import { METRICAS, PROVIDERS } from '../../data/liveData';
import type { TramaEdge, TramaNode, WidgetData } from '../../data/types';
import { boardSources, rowsOf } from '../../data/boardData';
const uid = () => 'e-' + Math.random().toString(36).slice(2, 9);
import { useCanvasActions } from './context';

export function DataSourceRow({ id, d }: { id: string; d: WidgetData }) {
  const { update, insert } = useCanvasActions();
  const rf = useReactFlow();
  const src = d.src;
  const nodes = rf.getNodes() as TramaNode[];
  const fontes = useMemo(() => boardSources(nodes), [nodes.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const base = src?.p === 'quadro' && src.conta ? rowsOf(nodes, src.conta) : null;
  /** Título sugerido a partir da origem ("Chamados dos moradores"). */
  const autoTitle = (conta?: string) => { const b = conta ? rowsOf(nodes, conta) : null; return b ? b.nome.replace(/^(Notion|ClickUp|CRM|Checklist) · /, '') : ''; };
  /** Liga a origem ao gráfico com uma linha tracejada "DADOS" (uma só por gráfico). */
  const linkFrom = (from: string) => {
    const old = rf.getEdges().filter((e) => e.target === id && ((e.data as { label?: string })?.label === 'DADOS' || e.source === from));
    if (old.length) rf.deleteElements({ edges: old });
    if (!from.startsWith('*')) insert([], [{ id: uid(), source: from, sourceHandle: 'r', target: id, targetHandle: 'l', type: 'flow', data: { label: 'DADOS', tag: 'pill', color: 'cinza', dashed: true } } as TramaEdge]);
  };
  const [st, setSt] = useState<Record<string, boolean> | null>(null);
  const [contas, setContas] = useState<{ id: string; nome: string }[] | null>(null);
  const [err, setErr] = useState('');
  const [csv, setCsv] = useState(src?.p === 'csv' ? src.conta : '');
  useEffect(() => { if (desktop?.dados) void desktop.dados.status().then(setSt).catch(() => setSt({})); }, []);
  useEffect(() => {
    setContas(null); setErr('');
    if (!src || src.p === 'csv' || src.p === 'quadro' || !desktop?.dados || !st?.[src.p]) return;
    void desktop.dados.contas(src.p).then(setContas).catch((e) => setErr(String((e as Error).message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')));
  }, [src?.p, st]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p: Partial<DataSrc> | null, extra: Partial<WidgetData> = {}) => update(id, { ...extra, src: p === null ? undefined : { ...(src ?? { p: 'meta', conta: '', metrica: '' }), ...p } as DataSrc, ...(p === null ? { live: undefined } : {}) });
  /** Colar o link é liberar a busca. O gráfico só muda depois, para já achar a porta aberta. */
  const colou = () => {
    const link = csv.trim(); if (link === (src?.conta ?? '')) return;
    if (!link || !desktop?.dados) { set({ conta: link }); return; }
    desktop.dados.liberarPlanilha(link).then((certo) => { setCsv(certo); setErr(''); set({ conta: certo }); }).catch((e) => setErr(String((e as Error).message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')));
  };
  const pick = (p: DataProvider) => {
    if (p === 'quadro') {
      const first = fontes.find((f) => !f.id.startsWith('*')) ?? fontes[0];
      set({ p, conta: first?.id ?? '', contaNome: first?.nome, metrica: 'contar', dias: undefined, campo: undefined, agrupar: undefined }, d.title ? {} : { title: autoTitle(first?.id) });
      if (first) linkFrom(first.id);
      return;
    }
    set({ p, conta: '', contaNome: undefined, metrica: METRICAS[p][0].id, dias: 30 });
  };
  const stop = (e: React.KeyboardEvent) => e.stopPropagation();
  return (
    <div className="ds-row">
      <div className="ds-chips">
        <button className={`ds-chip${!src ? ' on' : ''}`} onClick={() => set(null)} title="Números digitados à mão (dois cliques no gráfico)">Manual</button>
        {PROVIDERS.map((p) => (
          <button key={p.id} className={`ds-chip${src?.p === p.id ? ' on' : ''}`} style={{ ['--src' as string]: p.color }} onClick={() => pick(p.id)}>
            <i />{p.label}
          </button>
        ))}
      </div>
      {src?.p === 'quadro' && (
        <>
          {!fontes.length && <div className="ds-note">Este quadro ainda não tem base: adicione uma base do Notion/ClickUp, um checklist ou cards ao fluxo.</div>}
          {!!fontes.length && (
            <select className="ds-sel" value={src.conta} aria-label="Origem dos dados" onChange={(e) => { set({ conta: e.target.value, contaNome: fontes.find((f) => f.id === e.target.value)?.nome, campo: undefined, agrupar: undefined }, d.title ? {} : { title: autoTitle(e.target.value) }); linkFrom(e.target.value); }}>
              {!src.conta && <option value="">Escolha a origem…</option>}
              {fontes.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          )}
          {base && (
            <div className="ds-two">
              <select className="ds-sel" value={src.metrica} aria-label="Cálculo" onChange={(e) => set({ metrica: e.target.value })}>
                {METRICAS.quadro.filter((m) => (m.id !== 'somar' && m.id !== 'media') || base.numeric.length).map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
              {(src.metrica === 'somar' || src.metrica === 'media' || src.metrica === 'valores') && base.numeric.length > 0 ? (
                <select className="ds-sel" value={src.campo ?? base.numeric[0]} aria-label="Coluna dos números" onChange={(e) => set({ campo: e.target.value })}>
                  {base.numeric.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              ) : (
                <select className="ds-sel" value={src.agrupar ?? base.group[0] ?? ''} aria-label="Agrupar por" onChange={(e) => set({ agrupar: e.target.value })}>
                  {base.group.map((c) => <option key={c} value={c}>Por {c}</option>)}
                  {!base.group.length && <option value="">Sem grupos</option>}
                </select>
              )}
            </div>
          )}
          {base && <div className="ds-note">{base.rows.length} {base.rows.length === 1 ? 'linha' : 'linhas'} em {base.nome}. O gráfico muda sozinho quando a base muda.</div>}
        </>
      )}
      {src && src.p !== 'quadro' && src.p !== 'csv' && desktop?.dados && st && !st[src.p] && (
        <div className="ds-note">Conecte o {PROVIDERS.find((p) => p.id === src.p)?.label} em <Link to="/ajustes?secao=fontes">Ajustes → Dados conectados</Link>.</div>
      )}
      {src && src.p !== 'quadro' && src.p !== 'csv' && contas && (
        <select className="ds-sel" value={src.conta} aria-label="Conta" onChange={(e) => { if (e.target.value) localStorage.setItem(`trama.dados.padrao.${src.p}`, e.target.value); set({ conta: e.target.value, contaNome: contas.find((c) => c.id === e.target.value)?.nome }); }}>
          <option value="">{src.p === 'clickup' ? 'Lista padrão deste computador' : 'Conta padrão deste computador'}</option>
          {contas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      )}
      {src?.p === 'csv' && (
        <input className="sp-input" value={csv} placeholder="https://… planilha publicada como CSV" aria-label="Link da planilha CSV" onChange={(e) => setCsv(e.target.value)}
          onBlur={colou} onKeyDown={(e) => { stop(e); if (e.key === 'Enter') colou(); }} />
      )}
      {src && src.p !== 'quadro' && src.p !== 'csv' && (
        <div className="ds-two">
          <select className="ds-sel" value={src.metrica} aria-label="Métrica" onChange={(e) => set({ metrica: e.target.value })}>
            {METRICAS[src.p].map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
          <select className="ds-sel" value={src.dias ?? 30} aria-label="Período" onChange={(e) => set({ dias: Number(e.target.value) })}>
            {[7, 14, 30, 90].map((n) => <option key={n} value={n}>Últimos {n} dias</option>)}
          </select>
        </div>
      )}
      {src?.p === 'csv' && <input className="sp-input" defaultValue={src.metrica} placeholder="Coluna dos números (opcional)" aria-label="Coluna" onBlur={(e) => set({ metrica: e.target.value.trim() })} onKeyDown={stop} />}
      {err && <div className="ds-note err">{err}</div>}
      {!desktop?.dados && src && src.p !== 'quadro' && <div className="ds-note">Os dados reais chegam no app de desktop. Aqui fica a última cópia.</div>}
    </div>
  );
}
