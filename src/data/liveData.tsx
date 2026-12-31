/**
 * Gráficos com dados reais: um widget pode ter uma fonte (Meta Ads, Google Ads, ClickUp ou planilha
 * CSV). Com a conta conectada, o app busca os números a cada 5 minutos e troca os dados de exemplo
 * pelos reais. Sem conexão, o gráfico mostra a última cópia e avisa que ela não está ao vivo.
 */
import { useEffect, useState } from 'react';
import { useNodesStore, useReactFlow, type NodesStore } from '@xyflow/react';
import { BOARD_METRICS, boardResult, rowsOf } from './boardData';
import { desktop, type DataProvider, type DataResult, type DataSrc } from '../platform';
import type { TramaNode, WidgetData, WidgetKind } from './types';
import { EsqueletoGrafico } from '../components/agentes/Esqueleto';

export const PROVIDERS: { id: DataProvider; label: string; color: string }[] = [
  { id: 'quadro', label: 'Do quadro', color: '#0F766E' },
  { id: 'meta', label: 'Meta Ads', color: '#0866FF' },
  { id: 'gads', label: 'Google Ads', color: '#34A853' },
  { id: 'clickup', label: 'ClickUp', color: '#7B68EE' },
  { id: 'csv', label: 'Planilha (CSV)', color: '#0F9D58' },
];
export const providerOf = (p?: DataProvider) => PROVIDERS.find((x) => x.id === p);

export const METRICAS: Record<DataProvider, { id: string; label: string; unit?: string }[]> = {
  quadro: BOARD_METRICS,
  meta: [
    { id: 'investimento', label: 'Investimento', unit: 'R$' }, { id: 'impressoes', label: 'Impressões' }, { id: 'alcance', label: 'Alcance' },
    { id: 'cliques', label: 'Cliques' }, { id: 'ctr', label: 'CTR', unit: '%' }, { id: 'cpc', label: 'Custo por clique', unit: 'R$' },
    { id: 'leads', label: 'Leads' }, { id: 'compras', label: 'Compras' }, { id: 'roas', label: 'ROAS', unit: '×' },
  ],
  gads: [
    { id: 'investimento', label: 'Investimento', unit: 'R$' }, { id: 'impressoes', label: 'Impressões' }, { id: 'cliques', label: 'Cliques' },
    { id: 'ctr', label: 'CTR', unit: '%' }, { id: 'cpc', label: 'Custo por clique', unit: 'R$' }, { id: 'conversoes', label: 'Conversões' }, { id: 'roas', label: 'ROAS', unit: '×' },
  ],
  clickup: [
    { id: 'abertas', label: 'Tarefas abertas' }, { id: 'concluidas', label: 'Concluídas no período' }, { id: 'progresso', label: 'Progresso da lista', unit: '%' },
    { id: 'atrasadas', label: 'Atrasadas' }, { id: 'porStatus', label: 'Tarefas por status' }, { id: 'porResponsavel', label: 'Abertas por pessoa' },
  ],
  csv: [{ id: '', label: 'Segunda coluna' }],
};

const round = (n: number) => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100);
const pctTrend = (now: number, prev?: number) => {
  if (prev == null || !isFinite(prev) || prev === 0) return undefined;
  const d = ((now - prev) / Math.abs(prev)) * 100;
  return `${d >= 0 ? '+' : ''}${d.toFixed(Math.abs(d) < 10 ? 1 : 0).replace('.', ',')}%`;
};
const STATUS_TXT: Record<string, string> = { ACTIVE: 'OK', PAUSED: 'Pausada', DELETED: 'Excluída', ARCHIVED: 'Arquivada', WITH_ISSUES: 'Alerta', DISAPPROVED: 'Alerta', IN_PROCESS: 'Atenção', PENDING_REVIEW: 'Atenção', REMOVED: 'Excluída' };

/** Resultado da fonte → campos do widget, conforme o tipo de gráfico. */
export function applyResult(kind: WidgetKind, r: DataResult, src: DataSrc): Partial<WidgetData> {
  const m = METRICAS[src.p].find((x) => x.id === src.metrica);
  const unit = m?.unit;
  const fmtV = (v: number) => (unit === 'R$' ? `R$ ${round(v).toLocaleString('pt-BR')}` : `${round(v).toLocaleString('pt-BR')}${unit && unit !== 'R$' ? ` ${unit}` : ''}`);
  const live = { fonte: r.fonte, at: r.at };
  const days = Math.min(r.serie.length, 14);
  switch (kind) {
    case 'metrica': return { value: round(r.total), unit, values: r.serie.slice(-30), trend: pctTrend(r.total, r.prev), live };
    case 'linha': return { values: r.serie.slice(-Math.max(days, 7)), labels: r.rotulos.slice(-Math.max(days, 7)), unit, trend: pctTrend(r.total, r.prev), live };
    case 'barras':
      if (src.p === 'clickup' || src.p === 'csv') return { values: r.itens.slice(0, 8).map((i) => round(i.valor)), labels: r.itens.slice(0, 8).map((i) => i.nome.slice(0, 10)), live };
      return { values: r.serie.slice(-days), labels: r.rotulos.slice(-days), live };
    case 'anel': case 'medidor': case 'nivel': return { value: round(r.total), ...(unit ? { unit } : {}), live };
    case 'ranking': return { items: r.itens.slice(0, 8).map((i) => ({ t: i.nome, v: String(round(i.valor)) })), unit, live };
    case 'status': return { items: r.itens.slice(0, 8).map((i) => ({ t: i.nome, v: fmtV(i.valor), s: i.status ? STATUS_TXT[i.status] ?? i.status : 'OK' })), live };
    case 'rosca': return { items: r.itens.filter((i) => i.valor > 0).slice(0, 8).map((i) => ({ t: i.nome, v: String(round(i.valor)) })), value: round(r.total), ...(unit ? { unit } : {}), live };
    case 'operacao': return { items: r.itens.slice(0, 32).map((i) => ({ t: i.nome, v: String(round(i.valor)), ...(i.status ? { s: i.status } : {}) })), ...(unit ? { unit } : {}), ...(r.serie.length > 1 ? { values: r.serie.slice(-30) } : {}), live };
    case 'funil': return { items: r.funil.filter((f) => f.valor > 0 || r.funil.length <= 4).map((f) => ({ t: f.nome, v: String(round(f.valor)) })), live };
    default: return { value: round(r.total), live };
  }
}

/** Busca os dados reais do widget (ao abrir e a cada 5 minutos). */
export function useLiveData(id: string, d: WidgetData) {
  const rf = useReactFlow();
  const src = d.src;
  const key = src ? `${src.p}|${src.conta}|${src.metrica}|${src.dias ?? 30}|${d.kind}` : '';
  const [st, setSt] = useState<{ state: 'live' | 'off' | 'erro' | 'carregando' | 'parada'; msg?: string; /** Solta um gráfico parado: é a pessoa quem clica. */ liberar?: () => void }>({ state: 'off' });
  const [vez, setVez] = useState(0);
  // Fonte "do quadro": recalcula sempre que a base, o checklist ou os cards mudam.
  const sig = useNodesStore((s: NodesStore) => {
    if (src?.p !== 'quadro') return '';
    const b = rowsOf(s.nodes as TramaNode[], src.conta);
    return b ? JSON.stringify(b.rows) : 'x';
  });
  useEffect(() => {
    if (src?.p !== 'quadro') return;
    const b = rowsOf(rf.getNodes() as TramaNode[], src.conta);
    if (!b) { setSt({ state: 'erro', msg: 'A base ligada a este gráfico saiu do quadro. Escolha outra em Dados.' }); return; }
    const patch = applyResult(d.kind, boardResult(b, src), src);
    rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
    setSt({ state: 'live', msg: b.nome });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, key, src?.campo, src?.agrupar]);
  useEffect(() => {
    if (!src || src.p === 'quadro') return;
    if (!desktop?.dados) { setSt({ state: 'off', msg: 'Dados ao vivo no app de desktop.' }); return; }
    let alive = true;
    const run = async () => {
      setSt((s) => (s.state === 'live' ? s : { state: 'carregando' }));
      try {
        if (src.p !== 'csv') {
          const ok = await desktop!.dados.status();
          if (!(ok as Record<string, boolean>)[src.p]) { if (alive) setSt({ state: 'off', msg: `Conecte o ${providerOf(src.p)?.label} em Ajustes → Dados conectados para ver os números reais.` }); return; }
        }
        // Sem conta escolhida: usa a conta padrão deste computador (a última escolhida ou a primeira).
        let conta = src.conta;
        if (!conta && src.p !== 'csv') {
          const list = await desktop!.dados.contas(src.p);
          const saved = localStorage.getItem(`trama.dados.padrao.${src.p}`);
          conta = list.find((c) => c.id === saved)?.id ?? list[0]?.id ?? '';
          if (!conta) { if (alive) setSt({ state: 'off', msg: 'Nenhuma conta encontrada.' }); return; }
        }
        const r = await desktop!.dados.serie({ ...src, conta });
        if (!alive) return;
        const patch = applyResult(d.kind, r, { ...src, conta });
        rf.setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
        setSt({ state: 'live' });
      } catch (e) {
        if (!alive) return;
        // A IA ou um arquivo pôs este endereço aqui: a busca espera a pessoa olhar para onde ele vai.
        if (/PLANILHA_PARADA/.test(String(e))) { setSt({ state: 'parada', msg: `Este gráfico busca os números em ${src.conta}. A busca só começa quando você clicar.`, liberar: () => void desktop!.dados.liberarPlanilha(src.conta).then(() => setVez((v) => v + 1)).catch(() => undefined) }); return; }
        setSt({ state: 'erro', msg: String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') });
      }
    };
    void run();
    const t = window.setInterval(() => void run(), 5 * 60_000);
    return () => { alive = false; window.clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, vez]);
  return st;
}

const hostDe = (u: string) => { try { return new URL(u).host; } catch { return 'endereço'; } };
const hhmm = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Selo no canto do gráfico: AO VIVO (com a hora) ou o motivo de não estar. Sobe acima da borda: fica fora do card, que corta o que passa dela. */
export function LiveBadge({ d, st }: { d: WidgetData; st: ReturnType<typeof useLiveData> }) {
  if (!d.src) return null;
  const p = providerOf(d.src.p);
  const live = st.state === 'live';
  if (d.src.p === 'quadro') return <span className={`wg-live ${live ? 'live' : st.state}`} title={st.msg} style={{ ['--src' as string]: p?.color }}><i />{live ? 'Do quadro' : 'Sem base'}</span>;
  if (st.state === 'parada') return <button className="wg-live parada nodrag" title={st.msg} onClick={(e) => { e.stopPropagation(); st.liberar?.(); }}><i />Buscar em {hostDe(d.src.conta)}</button>;
  const title = live ? `Dados reais de ${p?.label}${d.src.contaNome ? ` · ${d.src.contaNome}` : ''}` : st.msg || (d.live ? `Última cópia de ${hhmm(d.live.at)}` : 'Ainda sem dados reais');
  return (
    <span className={`wg-live ${st.state}`} title={title} style={{ ['--src' as string]: p?.color }}>
      <i />{live ? `AO VIVO · ${p?.label}` : st.state === 'carregando' ? 'Buscando…' : st.state === 'erro' ? `${p?.label}: sem acesso` : d.live ? `Cópia ${hhmm(d.live.at)}` : `${p?.label} · sem dados`}
    </span>
  );
}
/** Primeira busca (ainda sem nenhuma cópia real): o formato do gráfico cobre os números de exemplo. Fica dentro do card. */
export const PrimeiraBusca = ({ d, st }: { d: WidgetData; st: ReturnType<typeof useLiveData> }) => (d.src && d.src.p !== 'quadro' && st.state === 'carregando' && !d.live ? <EsqueletoGrafico sobre tipo={d.kind === 'linha' ? 'linha' : 'barras'} /> : null);
