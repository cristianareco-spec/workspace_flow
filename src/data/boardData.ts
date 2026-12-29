/**
 * Dados do próprio quadro como fonte de gráfico: uma base do Notion ou lista do ClickUp que está no
 * quadro, um checklist, um CRM vivo, ou todos os cards do fluxo (por status, etiqueta, responsável…).
 * Tudo é calculado na hora, sem internet: mexeu no fluxo, o gráfico acompanha.
 */
import type { DataResult, DataSrc } from '../platform';
import type { TramaNode } from './types';
import { normJornada } from './jornada';
import { diasNaEtapa, etapaDe, normCrm, type CrmData } from './crm';

export type BoardRows = { nome: string; cols: string[]; numeric: string[]; group: string[]; rows: Record<string, string>[]; title: string };
export const ALL_CARDS = '*cards';
export const ALL_STEPS = '*etapas';
const DONE = /^(conclu|pronto|feito|resolvid|aprovad|entregue|done|complete|closed|finaliz|ok$)/i;
const toNum = (s: string) => { const n = Number(String(s ?? '').replace(/[R$%\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : NaN; };

/** As linhas que um elemento do quadro oferece (ou null se ele não é uma fonte de dados). */
export function rowsOf(nodes: TramaNode[], conta: string): BoardRows | null {
  if (conta === ALL_CARDS) {
    const cards = nodes.filter((n) => n.type === 'card');
    if (!cards.length) return null;
    const rows = cards.map((n) => {
      const d = n.data as Record<string, unknown>;
      return { Card: String(d.title ?? ''), Status: String(d.status ?? 'Sem status'), Etiqueta: ((d.tags as { t: string }[] | undefined) ?? [])[0]?.t ?? 'Sem etiqueta', Responsável: ((d.people as string[] | undefined) ?? [])[0] ?? 'Sem responsável', Prioridade: String(d.priority ?? 'sem') };
    });
    return { nome: 'Cards do fluxo', title: 'Card', cols: ['Card', 'Status', 'Etiqueta', 'Responsável', 'Prioridade'], numeric: [], group: ['Status', 'Etiqueta', 'Responsável', 'Prioridade'], rows };
  }
  if (conta === ALL_STEPS) {
    const steps = nodes.filter((n) => n.type === 'step');
    if (!steps.length) return null;
    const rows = steps.map((n) => { const d = n.data as Record<string, unknown>; return { Etapa: String(d.title ?? ''), Situação: String(d.status ?? 'A fazer'), Responsável: String(d.owner ?? 'Sem responsável') }; });
    return { nome: 'Etapas do fluxo', title: 'Etapa', cols: ['Etapa', 'Situação', 'Responsável'], numeric: [], group: ['Situação', 'Responsável'], rows };
  }
  const n = nodes.find((x) => x.id === conta);
  if (!n) return null;
  const d = n.data as Record<string, unknown>;
  if (n.type === 'dev' && (d.kind === 'notion' || d.kind === 'clickup' || d.kind === 'crm') && d.nt) {
    const nt = d.nt as { title: string; props: { name: string; type: string }[]; rows: { cells: Record<string, string> }[] };
    const title = nt.props.find((p) => p.type === 'title')?.name ?? nt.props[0]?.name ?? '';
    const numeric = nt.props.filter((p) => p.type === 'number' || p.type === 'formula' || p.type === 'rollup' || (nt.rows.length && nt.rows.every((r) => !r.cells[p.name] || !isNaN(toNum(r.cells[p.name]))) && p.type !== 'title' && p.type !== 'date')).map((p) => p.name);
    return { nome: `${d.kind === 'clickup' ? 'ClickUp' : d.kind === 'crm' ? 'CRM' : 'Notion'} · ${nt.title}`, title, cols: nt.props.map((p) => p.name), numeric, group: nt.props.filter((p) => ['status', 'select', 'multi_select', 'people', 'checkbox'].includes(p.type)).map((p) => p.name), rows: nt.rows.map((r) => r.cells) };
  }
  if (n.type === 'crm') {
    // CRM vivo: uma linha por negócio. Fechados aparecem na etapa "Ganho" ou "Perdido"; a ordem das linhas segue o funil.
    const c = normCrm(d as Partial<CrmData>);
    const ordem = new Map(c.etapas.map((e, i) => [e.id, i]));
    const pos = (x: (typeof c.negocios)[number]) => (x.st === 'ganho' ? 100 : x.st === 'perdido' ? 101 : ordem.get(x.etapa) ?? 0);
    const agora = Date.now();
    const rows = [...c.negocios].sort((a, b) => pos(a) - pos(b)).map((x) => {
      const e = etapaDe(c, x);
      return {
        Negócio: x.nome, Etapa: x.st === 'ganho' ? 'Ganho' : x.st === 'perdido' ? 'Perdido' : e.nome, Situação: x.st === 'ganho' ? 'Ganho' : x.st === 'perdido' ? 'Perdido' : 'Em aberto',
        Origem: x.origem || 'Sem origem', Responsável: x.dono || 'Sem responsável', 'Motivo da perda': x.st === 'perdido' ? x.motivo || 'Outro' : '—',
        'Próximo passo': x.st ? '—' : x.prox ? 'Com próximo passo' : 'Sem próximo passo',
        Valor: String(x.valor), Previsão: String(x.st === 'ganho' ? x.valor : x.st ? 0 : Math.round(x.valor * (e.prob / 100))), 'Dias na etapa': String(x.st ? 0 : diasNaEtapa(x, agora)),
      };
    });
    return { nome: `CRM · ${c.title}`, title: 'Negócio', cols: ['Negócio', 'Etapa', 'Situação', 'Origem', 'Responsável', 'Motivo da perda', 'Próximo passo', 'Valor', 'Previsão', 'Dias na etapa'], numeric: ['Valor', 'Previsão', 'Dias na etapa'], group: ['Etapa', 'Situação', 'Origem', 'Responsável', 'Motivo da perda', 'Próximo passo'], rows };
  }
  if (n.type === 'jornada') {
    const j = normJornada(d), fase = new Map(j.fases.map((x) => [x.id, x.t])), papel = new Map(j.papeis.map((x) => [x.id, x.t])), tipo = { passo: 'Passo', erro: 'Recusa ou erro', fim: 'Fim' };
    return { nome: `Jornada · ${j.titulo}`, title: 'Passo', cols: ['Passo', 'Fase', 'Papel', 'Tipo'], numeric: [], group: ['Papel', 'Fase', 'Tipo'], rows: j.passos.map((p) => ({ Passo: p.nome || p.t, Fase: fase.get(p.fase) ?? '', Papel: papel.get(p.papel) ?? '', Tipo: tipo[p.tipo ?? 'passo'] })) };
  }
  if (n.type === 'checklist') {
    const items = (d.items as { t: string; done: boolean }[] | undefined) ?? [];
    return { nome: `Checklist · ${String(d.title ?? '')}`, title: 'Item', cols: ['Item', 'Feito'], numeric: [], group: ['Feito'], rows: items.map((i) => ({ Item: i.t, Feito: i.done ? 'Feito' : 'A fazer' })) };
  }
  return null;
}

/** Elementos do quadro que podem alimentar um gráfico. */
export function boardSources(nodes: TramaNode[]) {
  const out: { id: string; nome: string }[] = [];
  if (nodes.some((n) => n.type === 'card')) out.push({ id: ALL_CARDS, nome: `Todos os cards do fluxo (${nodes.filter((n) => n.type === 'card').length})` });
  if (nodes.some((n) => n.type === 'step')) out.push({ id: ALL_STEPS, nome: `Etapas do fluxo (${nodes.filter((n) => n.type === 'step').length})` });
  for (const n of nodes) { const r = n.type === 'dev' || n.type === 'checklist' || n.type === 'crm' || n.type === 'jornada' ? rowsOf(nodes, n.id) : null; if (r) out.push({ id: n.id, nome: `${r.nome} (${r.rows.length})` }); }
  return out;
}

export const BOARD_METRICS = [
  { id: 'contar', label: 'Contar itens' },
  { id: 'somar', label: 'Somar uma coluna' },
  { id: 'media', label: 'Média de uma coluna' },
  { id: 'progresso', label: '% concluído', unit: '%' },
  { id: 'valores', label: 'Valor de cada item' },
];

/** Calcula o resultado do gráfico a partir das linhas do quadro. */
export function boardResult(b: BoardRows, src: DataSrc): DataResult {
  const g = src.agrupar && b.cols.includes(src.agrupar) ? src.agrupar : b.group[0];
  const campo = src.campo && b.cols.includes(src.campo) ? src.campo : b.numeric[0];
  const val = (r: Record<string, string>) => (campo ? toNum(r[campo]) : NaN);
  const groups = new Map<string, Record<string, string>[]>();
  for (const r of b.rows) { const keys = g ? (r[g] || '—').split(', ') : ['Total']; for (const k of keys) groups.set(k, [...(groups.get(k) ?? []), r]); }
  const agg = (rows: Record<string, string>[]) => {
    if (src.metrica === 'somar') return rows.reduce((a, r) => a + (isNaN(val(r)) ? 0 : val(r)), 0);
    if (src.metrica === 'media') { const v = rows.map(val).filter((x) => !isNaN(x)); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : 0; }
    if (src.metrica === 'progresso') { const st = g ?? b.group[0]; return rows.length ? (rows.filter((r) => DONE.test(String(st ? r[st] : ''))).length / rows.length) * 100 : 0; }
    return rows.length;
  };
  const itens = [...groups].map(([nome, rows]) => ({ nome, valor: agg(rows) }));
  const total = src.metrica === 'progresso' ? (() => { const st = b.group.find((x) => /status|situa|feito/i.test(x)) ?? g; return b.rows.length ? (b.rows.filter((r) => DONE.test(String(st ? r[st] : ''))).length / b.rows.length) * 100 : 0; })() : agg(b.rows);
  const perRow = src.metrica === 'valores' || ((src.metrica === 'somar' || src.metrica === 'media') && !g);
  const serie = perRow ? b.rows.map((r) => (isNaN(val(r)) ? 0 : val(r))) : itens.map((i) => i.valor);
  const rotulos = perRow ? b.rows.map((r) => r[b.title] ?? '') : itens.map((i) => i.nome);
  return {
    fonte: 'Quadro', total, serie, rotulos, at: Date.now(),
    // o funil fica na ordem em que as linhas aparecem (as etapas de um CRM, por exemplo); o ranking vai do maior para o menor
    itens: perRow ? b.rows.map((r) => ({ nome: r[b.title] ?? '', valor: isNaN(val(r)) ? 0 : val(r) })) : [...itens].sort((a, c) => c.valor - a.valor),
    funil: itens, colunas: b.cols,
  };
}
