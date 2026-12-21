/**
 * Tabela do pipe (0.34): todos os cards do pipe inteiro numa lista só, para buscar, filtrar,
 * ordenar, somar e exportar em CSV (o trama como base de dados). Puro.
 */
import { atrasado, diasNaFase, fasesDoPipe, normCard, normPipe, parado, textoDoCard, valorDe, type PipeCardData, type PipeData, type PipeProp } from './pipes.ts';
import type { Valor } from './formula.ts';

type No = { id: string; type?: string; data: unknown; parentId?: string };
type Seta = { source: string; target: string; data?: unknown };
/** `dado`: o objeto original do nó (muda só quando o card muda; a tabela redesenha só essa linha). */
export type Linha = { id: string; faseId: string; fase: string; ordem: number; final: boolean; card: PipeCardData; f: PipeData; dado?: unknown };
export type Filtro = { busca?: string; fases?: string[]; estado?: 'todos' | 'ok' | 'atencao' | 'problema' | 'parados' | 'atrasados'; pessoa?: string };
export type Coluna = 'card' | 'fase' | 'estado' | 'dias' | string;

/** Linhas do pipe, na ordem das fases (pelas setas) e, dentro da fase, de cima para baixo. */
export function linhasDoPipe(nodes: (No & { position?: { y: number } })[], edges: Seta[], pipeId: string): { linhas: Linha[]; fases: { id: string; fase: string; cor?: string; final: boolean }[]; props: PipeProp[] } {
  const fases = fasesDoPipe(nodes, edges, pipeId);
  const linhas: Linha[] = [];
  fases.forEach((fn, ordem) => {
    const f = normPipe(fn.data as Record<string, unknown>);
    const cards = nodes.filter((n) => n.type === 'pipecard' && n.parentId === fn.id).sort((a, b) => (a.position?.y ?? 0) - (b.position?.y ?? 0));
    for (const c of cards) linhas.push({ id: c.id, faseId: fn.id, fase: f.fase, ordem, final: !!f.final, card: normCard(c.data as Record<string, unknown>), f, dado: c.data });
  });
  const f0 = fases[0] ? normPipe(fases[0].data as Record<string, unknown>) : undefined;
  return { linhas, fases: fases.map((fn) => { const f = normPipe(fn.data as Record<string, unknown>); return { id: fn.id, fase: f.fase, cor: f.cor, final: !!f.final }; }), props: f0?.props ?? [] };
}

const sem = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function filtrar(linhas: Linha[], fl: Filtro, props: PipeProp[], nomePessoa?: (id: string) => string, agora = Date.now()): Linha[] {
  const q = sem(fl.busca?.trim() ?? '');
  return linhas.filter((l) => {
    if (fl.fases && !fl.fases.includes(l.faseId)) return false;
    const e = fl.estado ?? 'todos';
    if (e === 'ok' && l.card.estado) return false;
    if ((e === 'atencao' || e === 'problema') && l.card.estado !== e) return false;
    if (e === 'parados' && !parado(l.f, l.card, agora)) return false;
    if (e === 'atrasados' && (l.final || !atrasado(l.card, agora))) return false;
    if (fl.pessoa) { const v = l.card.vals?.quem; if (!Array.isArray(v) || !v.includes(fl.pessoa)) return false; }
    if (q && !sem(`${textoDoCard(l.card, props, nomePessoa)} ${l.fase}`).includes(q)) return false;
    return true;
  });
}

const RANK_ESTADO: Record<string, number> = { problema: 0, atencao: 1, ok: 2 };
/** Valor de uma coluna para ordenar e mostrar. */
export function valorColuna(l: Linha, col: Coluna, props: PipeProp[], nomePessoa?: (id: string) => string, agora = Date.now()): Valor {
  if (col === 'card') return l.card.title;
  if (col === 'fase') return l.ordem;
  if (col === 'estado') return RANK_ESTADO[l.card.estado ?? 'ok'];
  if (col === 'dias') return diasNaFase(l.card, agora);
  const p = props.find((x) => x.id === col);
  return p ? valorDe(p, l.card, props, nomePessoa, agora) : null;
}

export function ordenar(linhas: Linha[], col: Coluna | undefined, dir: 1 | -1, props: PipeProp[], nomePessoa?: (id: string) => string, agora = Date.now()): Linha[] {
  if (!col) return linhas;
  const v = new Map(linhas.map((l) => [l.id, valorColuna(l, col, props, nomePessoa, agora)]));
  // vazios sempre no fim, nos dois sentidos
  return [...linhas].sort((a, b) => {
    const x = v.get(a.id), y = v.get(b.id);
    const vx = x == null || x === '', vy = y == null || y === '';
    if (vx || vy) return vx === vy ? 0 : vx ? 1 : -1;
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
    if (typeof x === 'boolean' && typeof y === 'boolean') return (Number(y) - Number(x)) * dir;
    return String(x).localeCompare(String(y), 'pt-BR', { numeric: true, sensitivity: 'base' }) * dir;
  });
}

/** Soma das colunas de número e moeda (rodapé da tabela). */
export function somas(linhas: Linha[], props: PipeProp[], agora = Date.now()): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of props) {
    if (p.tipo !== 'numero' && p.tipo !== 'moeda' && p.tipo !== 'formula') continue;
    let s = 0, tem = false;
    for (const l of linhas) { const v = valorDe(p, l.card, props, undefined, agora); if (typeof v === 'number' && Number.isFinite(v)) { s += v; tem = true; } }
    if (tem) out[p.id] = Math.round(s * 100) / 100;
  }
  return out;
}

/* ---------- CSV ---------- */
const celula = (v: unknown) => {
  // número com vírgula decimal (Excel em português); sem separador de milhar, para voltar igual na importação
  const s = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  // fórmula de planilha disfarçada no texto (=, +, -, @) vira texto: o CSV não executa nada no Excel
  const seguro = /^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s) ? `'${s}` : s;
  return /[",;\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
};

/** CSV do pipe (ponto e vírgula, como o Excel em português espera; BOM para os acentos). Datas AAAA-MM-DD, números com vírgula decimal. */
export function csvDoPipe(linhas: Linha[], props: PipeProp[], nomePessoa: (id: string) => string = (x) => x, agora = Date.now()): string {
  const cab = ['Título', 'Fase', 'Estado', 'Dias na fase', ...props.map((p) => p.nome), 'Subtarefas', 'Anotações', 'Criado em'];
  const rows = linhas.map((l) => {
    const c = l.card;
    const vals = props.map((p) => {
      if (p.tipo === 'formula') return valorDe(p, c, props, nomePessoa, agora);
      const v = c.vals?.[p.id];
      if (Array.isArray(v)) return p.tipo === 'pessoa' ? v.map(nomePessoa).join(', ') : v.map((id) => p.opcoes?.find((o) => o.id === id)?.t ?? '').filter(Boolean).join(', ');
      if (p.tipo === 'selecao' && typeof v === 'string') return p.opcoes?.find((o) => o.id === v)?.t ?? '';
      if (p.tipo === 'caixa') return v === true ? 'sim' : 'não';
      return v;
    });
    const est = c.estado === 'problema' ? 'Deu problema' : c.estado === 'atencao' ? 'Atenção' : 'Tudo certo';
    const sub = (c.check ?? []).map((k) => `${k.done ? '[x]' : '[ ]'} ${k.t}`).join(' | ');
    const criado = new Date(c.criado); const cr = `${criado.getFullYear()}-${String(criado.getMonth() + 1).padStart(2, '0')}-${String(criado.getDate()).padStart(2, '0')}`;
    return [c.title, l.fase, est, diasNaFase(c, agora), ...vals, sub, c.notas ?? '', cr];
  });
  return '\uFEFF' + [cab, ...rows].map((r) => r.map(celula).join(';')).join('\r\n') + '\r\n';
}
