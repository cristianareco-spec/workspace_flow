/**
 * Pipes no quadro (0.34): um processo de trabalho montado como fluxograma.
 * - A FASE é um elemento (tipo `pipe`) que funciona como uma área: os cards ficam dentro dela.
 * - O CARD é um elemento próprio (tipo `pipecard`, filho da fase): fica solto, pode ser esticado,
 *   ligado por setas a qualquer coisa e aberto num pop-up com as propriedades do pipe.
 * - Setas entre fases do mesmo pipe são o caminho; uma seta para a fase de OUTRO pipe liga os processos:
 *   quando um card chega, nasce um card lá (uma vez só por card).
 * Tudo aqui é puro: recebe dados, devolve dados novos.
 */
import { calcular, mostrarFormula, type Valor } from './formula.ts';

export type PipeEstado = 'ok' | 'atencao' | 'problema';
export type PropTipo = 'texto' | 'numero' | 'moeda' | 'data' | 'pessoa' | 'selecao' | 'tags' | 'caixa' | 'url' | 'formula';
export type PipeOpcao = { id: string; t: string; cor: string };
export type PipeProp = { id: string; nome: string; tipo: PropTipo; opcoes?: PipeOpcao[]; formula?: string };
export type PipePasso = { fase: string; de: number; ate?: number; problema?: boolean; por?: string };
export type PipeStats = { passaram: number; dias: number; problemas: number };

/** Dados da fase. As propriedades (`props`) valem para o pipe inteiro e ficam iguais em todas as fases. */
export type PipeData = {
  pipe: string;
  pipeId: string;
  fase: string;
  cor?: string;
  limite?: number;
  final?: boolean;
  stats?: PipeStats;
  props?: PipeProp[];
};

/** Dados do card. Valores das propriedades em `vals` (pessoa e tags são listas). */
export type PipeCard = {
  id: string;
  title: string;
  vals?: Record<string, Valor | string[]>;
  check?: { t: string; done: boolean }[];
  notas?: string;
  estado?: PipeEstado;
  desde: number;
  criado: number;
  hist?: PipePasso[];
  sub?: string;
  raiz?: string;
  veio?: string;
  /** Destaque do card (cor da marca), opcional. */
  cor?: string;
};
export type PipeCardData = Omit<PipeCard, 'id'>;

export const DIA = 86400000;
/** Paleta da marca para pipes, tags e cards: nome em português, sem editor genérico de cor. */
export const PALETA: { id: string; nome: string }[] = [
  { id: 'coral', nome: 'Coral' }, { id: 'tinta', nome: 'Tinta' }, { id: 'azul', nome: 'Azul' }, { id: 'verde', nome: 'Verde' },
  { id: 'amarelo', nome: 'Âmbar' }, { id: 'roxo', nome: 'Roxo' }, { id: 'rosa', nome: 'Rosa' }, { id: 'laranja', nome: 'Laranja' }, { id: 'cinza', nome: 'Cinza' },
];
export const CORES_PIPE = PALETA.map((p) => p.id);
export const TIPOS_PROP: { k: PropTipo; nome: string; icone: 'text' | 'hash' | 'coin' | 'cal' | 'user' | 'select' | 'tag' | 'check' | 'link' | 'sigma' }[] = [
  { k: 'texto', nome: 'Texto', icone: 'text' }, { k: 'numero', nome: 'Número', icone: 'hash' }, { k: 'moeda', nome: 'Moeda (R$)', icone: 'coin' },
  { k: 'data', nome: 'Data', icone: 'cal' }, { k: 'pessoa', nome: 'Pessoa', icone: 'user' }, { k: 'selecao', nome: 'Seleção', icone: 'select' },
  { k: 'tags', nome: 'Tags', icone: 'tag' }, { k: 'caixa', nome: 'Caixa de seleção', icone: 'check' }, { k: 'url', nome: 'Link', icone: 'link' },
  { k: 'formula', nome: 'Fórmula', icone: 'sigma' },
];
/** Propriedades que todo pipe começa tendo. */
export const PROPS_BASE: PipeProp[] = [
  { id: 'quem', nome: 'Responsáveis', tipo: 'pessoa' },
  { id: 'prazo', nome: 'Prazo', tipo: 'data' },
  { id: 'tags', nome: 'Tags', tipo: 'tags', opcoes: [] },
];

export const novoId = () => Math.random().toString(36).slice(2, 10);
const str = (v: unknown, max = 200) => (v == null ? '' : String(v)).slice(0, max);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const TIPOS = new Set(TIPOS_PROP.map((t) => t.k));

export function normProps(v: unknown): PipeProp[] {
  if (!Array.isArray(v)) return PROPS_BASE.map((p) => ({ ...p, ...(p.opcoes ? { opcoes: [] } : {}) }));
  const out: PipeProp[] = [];
  for (const p0 of v.slice(0, 40)) {
    if (!p0 || typeof p0 !== 'object') continue;
    const p = p0 as Record<string, unknown>;
    const tipo = TIPOS.has(p.tipo as PropTipo) ? (p.tipo as PropTipo) : 'texto';
    const id = str(p.id, 40) || novoId();
    if (out.some((o) => o.id === id)) continue;
    out.push({
      id, nome: str(p.nome, 60) || 'Propriedade', tipo,
      ...(tipo === 'selecao' || tipo === 'tags' ? { opcoes: (Array.isArray(p.opcoes) ? p.opcoes : []).filter(Boolean).slice(0, 60).map((o0) => { const o = o0 as Record<string, unknown>; return { id: str(o.id, 40) || novoId(), t: str(o.t, 60), cor: CORES_PIPE.includes(str(o.cor)) ? str(o.cor) : 'cinza' }; }).filter((o) => o.t) } : {}),
      ...(tipo === 'formula' ? { formula: str(p.formula, 600) } : {}),
    });
  }
  return out;
}

/** Fase sempre no formato certo. */
export function normPipe(d: Partial<PipeData> | Record<string, unknown> | undefined): PipeData {
  const x = (d ?? {}) as Record<string, unknown>;
  const st = x.stats as Record<string, unknown> | undefined;
  return {
    pipe: str(x.pipe, 80) || 'Pipe',
    pipeId: str(x.pipeId, 40) || 'pipe',
    fase: str(x.fase ?? x.title, 80) || 'Fase',
    ...(x.cor && CORES_PIPE.includes(str(x.cor)) ? { cor: str(x.cor) } : {}),
    ...(num(x.limite) ? { limite: num(x.limite) } : {}),
    ...(x.final ? { final: true } : {}),
    ...(st ? { stats: { passaram: num(st.passaram) ?? 0, dias: num(st.dias) ?? 0, problemas: num(st.problemas) ?? 0 } } : {}),
    props: normProps(x.props),
  };
}

/** Card sempre no formato certo. */
export function normCard(d: Record<string, unknown> | undefined, agora = Date.now()): PipeCardData {
  const c = (d ?? {}) as Record<string, unknown>;
  const est = c.estado === 'atencao' || c.estado === 'problema' ? (c.estado as PipeEstado) : undefined;
  const vals: Record<string, Valor | string[]> = {};
  if (c.vals && typeof c.vals === 'object') for (const [k, v] of Object.entries(c.vals as Record<string, unknown>).slice(0, 60)) {
    if (Array.isArray(v)) vals[k.slice(0, 40)] = v.slice(0, 30).map((x) => str(x, 80)).filter(Boolean);
    else if (v == null || typeof v === 'number' || typeof v === 'boolean') vals[k.slice(0, 40)] = (v ?? null) as Valor;
    else vals[k.slice(0, 40)] = str(v, 2000);
  }
  return {
    title: str(c.title ?? c.t, 300) || 'Card',
    vals,
    desde: num(c.desde) ?? agora,
    criado: num(c.criado) ?? num(c.desde) ?? agora,
    ...(Array.isArray(c.check) ? { check: (c.check as Record<string, unknown>[]).filter(Boolean).slice(0, 100).map((k) => ({ t: str(k.t, 200), done: !!k.done })).filter((k) => k.t) } : {}),
    ...(c.notas ? { notas: str(c.notas, 8000) } : {}),
    ...(est ? { estado: est } : {}),
    ...(Array.isArray(c.hist) ? { hist: (c.hist as Record<string, unknown>[]).filter(Boolean).slice(-50).map((h) => ({ fase: str(h.fase, 80), de: num(h.de) ?? agora, ...(num(h.ate) != null ? { ate: num(h.ate) } : {}), ...(h.problema ? { problema: true } : {}), ...(h.por ? { por: str(h.por, 80) } : {}) })) } : {}),
    ...(c.sub ? { sub: str(c.sub, 40) } : {}),
    ...(c.raiz ? { raiz: str(c.raiz, 40) } : {}),
    ...(c.veio ? { veio: str(c.veio, 120) } : {}),
    ...(c.cor && CORES_PIPE.includes(str(c.cor)) ? { cor: str(c.cor) } : {}),
  };
}

const prazoDe = (c: PipeCardData) => { const p = c.vals?.prazo; return typeof p === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p) ? p : undefined; };
export const diasNaFase = (c: PipeCardData, agora = Date.now()) => Math.max(0, Math.floor((agora - c.desde) / DIA));
export const parado = (f: PipeData, c: PipeCardData, agora = Date.now()) => !f.final && !!f.limite && diasNaFase(c, agora) > f.limite;
export const atrasado = (c: PipeCardData, agora = Date.now()) => { const p = prazoDe(c); return !!p && new Date(p + 'T23:59:59').getTime() < agora; };
export { prazoDe };

export type Termometro = {
  n: number; parados: number; problemas: number; atencao: number; atrasados: number;
  mediaAgora: number; passaram: number; mediaPassaram: number; pctProblema: number;
  nivel: 'calmo' | 'atencao' | 'quente'; resumo: string;
};

/** O termômetro da fase: onde trava (parados, atrasados) e onde dá problema. */
export function termometro(f: PipeData, cards: PipeCardData[], agora = Date.now()): Termometro {
  const n = cards.length;
  const parados = cards.filter((c) => parado(f, c, agora)).length;
  const problemas = cards.filter((c) => c.estado === 'problema').length;
  const atencao = cards.filter((c) => c.estado === 'atencao').length;
  const atrasados = f.final ? 0 : cards.filter((c) => atrasado(c, agora)).length;
  const mediaAgora = n ? cards.reduce((s, c) => s + diasNaFase(c, agora), 0) / n : 0;
  const st = f.stats ?? { passaram: 0, dias: 0, problemas: 0 };
  const mediaPassaram = st.passaram ? st.dias / st.passaram : 0;
  const pctProblema = st.passaram ? Math.round((st.problemas / st.passaram) * 100) : 0;
  const ruim = problemas + parados + atrasados;
  const nivel: Termometro['nivel'] = f.final ? 'calmo' : ruim >= 2 || (n > 0 && ruim / n >= 0.5) || pctProblema >= 40 ? 'quente' : ruim > 0 || atencao > 0 || pctProblema >= 20 ? 'atencao' : 'calmo';
  const partes: string[] = [];
  if (problemas) partes.push(`${problemas} com problema`);
  if (parados) partes.push(`${parados} ${parados === 1 ? 'parado' : 'parados'}`);
  if (atrasados) partes.push(`${atrasados} ${atrasados === 1 ? 'atrasado' : 'atrasados'}`);
  if (!partes.length && st.passaram) partes.push(`${pctProblema}% deu problema`);
  if (!partes.length) partes.push(n ? 'em dia' : f.final ? 'nada concluído ainda' : 'vazia');
  return { n, parados, problemas, atencao, atrasados, mediaAgora, passaram: st.passaram, mediaPassaram, pctProblema, nivel, resumo: partes.join(' · ') };
}

export const diasTxt = (n: number) => (n < 1 ? 'hoje' : `${Math.round(n)} ${Math.round(n) === 1 ? 'dia' : 'dias'}`);
export const mediaTxt = (n: number) => (n < 0.05 ? 'menos de 1 dia' : `${n.toFixed(1).replace('.', ',')} ${n < 1.05 ? 'dia' : 'dias'}`);

export function novoCard(title: string, agora = Date.now(), extra: Partial<PipeCardData> = {}): PipeCardData {
  return { title: title.trim().slice(0, 300) || 'Card', vals: {}, desde: agora, criado: agora, ...extra };
}

/**
 * Leva um card de uma fase para outra: a fase de saída soma o que passou (dias e se deu problema),
 * o card ganha o passo no histórico e começa a contar de novo, sem o problema (ele fica registrado onde aconteceu).
 */
export function moverCard(de: PipeData, para: PipeData, card: PipeCardData, agora = Date.now(), por?: string): { stats: PipeStats; card: PipeCardData } {
  const dias = Math.max(0, (agora - card.desde) / DIA);
  const st = de.stats ?? { passaram: 0, dias: 0, problemas: 0 };
  const hist = [...(card.hist ?? [])];
  const ultimo = hist[hist.length - 1];
  const passo: PipePasso = { fase: de.fase, de: card.desde, ate: agora, ...(card.estado === 'problema' ? { problema: true } : {}), ...(por ? { por } : {}) };
  if (ultimo && ultimo.fase === de.fase && ultimo.ate == null) hist[hist.length - 1] = { ...ultimo, ...passo }; else hist.push(passo);
  hist.push({ fase: para.fase, de: agora, ...(por ? { por } : {}) });
  const novo: PipeCardData = { ...card, desde: agora, hist: hist.slice(-50) };
  delete novo.estado;
  return { stats: { passaram: st.passaram + 1, dias: st.dias + dias, problemas: st.problemas + (card.estado === 'problema' ? 1 : 0) }, card: novo };
}

type No = { id: string; type?: string; data: unknown; parentId?: string };
type Seta = { source: string; target: string; data?: unknown };

/** Cards de uma fase. */
export const cardsDaFase = (nodes: No[], faseId: string) => nodes.filter((n) => n.type === 'pipecard' && n.parentId === faseId);

/** Fases do mesmo pipe, na ordem das setas, começando pelas que não recebem seta. */
export function fasesDoPipe(nodes: No[], edges: Seta[], pipeId: string): No[] {
  const fases = nodes.filter((n) => n.type === 'pipe' && (n.data as PipeData).pipeId === pipeId);
  const ids = new Set(fases.map((f) => f.id));
  const entra = new Map<string, number>(fases.map((f) => [f.id, 0]));
  const sai = new Map<string, string[]>();
  for (const e of edges) if (ids.has(e.source) && ids.has(e.target) && e.source !== e.target) { entra.set(e.target, (entra.get(e.target) ?? 0) + 1); sai.set(e.source, [...(sai.get(e.source) ?? []), e.target]); }
  const ordem: string[] = [];
  const fila = fases.filter((f) => !entra.get(f.id)).map((f) => f.id);
  const visto = new Set<string>();
  while (fila.length) { const id = fila.shift()!; if (visto.has(id)) continue; visto.add(id); ordem.push(id); for (const t of sai.get(id) ?? []) if (!visto.has(t)) fila.push(t); }
  for (const f of fases) if (!visto.has(f.id)) ordem.push(f.id);
  return ordem.map((id) => fases.find((f) => f.id === id)!);
}

/** Para onde um card desta fase pode ir: próximas pelas setas primeiro, depois as outras do pipe. */
export function destinos(nodes: No[], edges: Seta[], faseId: string): { id: string; fase: string; proxima: boolean }[] {
  const f = nodes.find((n) => n.id === faseId);
  if (!f || f.type !== 'pipe') return [];
  const prox = new Set(edges.filter((e) => e.source === faseId).map((e) => e.target));
  return fasesDoPipe(nodes, edges, (f.data as PipeData).pipeId).filter((n) => n.id !== faseId)
    .map((n) => ({ id: n.id, fase: (n.data as PipeData).fase, proxima: prox.has(n.id) }))
    .sort((a, b) => Number(b.proxima) - Number(a.proxima));
}

/**
 * Pipes ligados: setas desta fase para a fase de OUTRO pipe. Para cada uma nasce um card lá,
 * com os mesmos valores, uma vez só por card de origem (cadeia pela `raiz`).
 */
export function cardsLigados(nodes: No[], edges: Seta[], faseId: string, cardId: string, card: PipeCardData, agora = Date.now()): { faseId: string; card: PipeCardData }[] {
  const f = nodes.find((n) => n.id === faseId);
  if (!f || f.type !== 'pipe') return [];
  const d = f.data as PipeData;
  const raiz = card.raiz ?? cardId;
  const out: { faseId: string; card: PipeCardData }[] = [];
  for (const e of edges) {
    if (e.source !== faseId || (e.data as { processo?: boolean } | undefined)?.processo) continue;
    const alvo = nodes.find((n) => n.id === e.target);
    if (!alvo || alvo.type !== 'pipe') continue;
    const ad = alvo.data as PipeData;
    if (ad.pipeId === d.pipeId) continue;
    const fasesAlvo = new Set(nodes.filter((n) => n.type === 'pipe' && (n.data as PipeData).pipeId === ad.pipeId).map((n) => n.id));
    const jaTem = nodes.some((n) => n.type === 'pipecard' && n.parentId && fasesAlvo.has(n.parentId) && ((n.data as PipeCardData).raiz ?? n.id) === raiz);
    if (jaTem || out.some((o) => o.faseId === alvo.id)) continue;
    out.push({ faseId: alvo.id, card: { ...novoCard(card.title, agora), vals: structuredClone(card.vals ?? {}), raiz, veio: `${d.pipe} · ${d.fase}` } });
  }
  return out;
}

/** Progresso de um pipe: cards nas fases finais sobre o total. */
export function progressoPipe(nodes: No[], pipeId: string): { feitos: number; total: number } {
  const fases = new Map(nodes.filter((n) => n.type === 'pipe' && (n.data as PipeData).pipeId === pipeId).map((n) => [n.id, !!(n.data as PipeData).final]));
  let feitos = 0, total = 0;
  for (const n of nodes) if (n.type === 'pipecard' && n.parentId && fases.has(n.parentId)) { total++; if (fases.get(n.parentId)) feitos++; }
  return { feitos, total };
}

export const CARD_W = 264, CARD_H = 136, TOPO = 104, GAP = 16;
/** Onde cabe o próximo card dentro da fase (coluna única, com folga, sem encostar nos outros). */
export function lugarLivre(cards: { x: number; y: number; w: number; h: number }[], faseW: number): { x: number; y: number } {
  const x = Math.max(12, Math.round((faseW - CARD_W) / 2));
  let y = TOPO;
  const ordenados = [...cards].sort((a, b) => a.y - b.y);
  for (const c of ordenados) if (c.y < y + CARD_H + GAP && c.y + c.h + GAP > y && c.x < x + CARD_W && c.x + c.w > x) y = c.y + c.h + GAP;
  return { x, y };
}

/**
 * "Virar fluxo próprio": o card ganha um pipe só dele (A fazer → Fazendo → Feito) abaixo da fase.
 * O checklist do card vira os cards (o que já está feito entra em Feito).
 */
export function processoDoCard(cardId: string, card: PipeCardData, fase: { id: string; x: number; y: number; w: number; h: number }, cor: string, agora = Date.now()) {
  const pipeId = novoId();
  const nomes: [string, boolean][] = [['A fazer', false], ['Fazendo', false], ['Feito', true]];
  const W = 300, gap = 90, y = fase.y + fase.h + 140;
  const itens = card.check ?? [];
  const fases = nomes.map(([nome, final], i) => ({ id: `pp-${pipeId}-${i}`, type: 'pipe' as const, position: { x: fase.x + i * (W + gap), y }, width: W, height: 0,
    data: { pipe: card.title.slice(0, 60), pipeId, fase: nome, cor, ...(final ? { final: true } : {}) } as PipeData }));
  const cards: { id: string; type: 'pipecard'; parentId: string; position: { x: number; y: number }; width: number; height: number; data: PipeCardData }[] = [];
  const por = [itens.filter((k) => !k.done), [], itens.filter((k) => k.done)];
  por.forEach((lista, i) => lista.forEach((k, j) => cards.push({ id: `pc-${pipeId}-${i}-${j}`, type: 'pipecard', parentId: fases[i].id, position: { x: (W - CARD_W) / 2, y: TOPO + j * (CARD_H + GAP) }, width: CARD_W, height: CARD_H, data: novoCard(k.t, agora) })));
  for (const [i, f] of fases.entries()) f.height = Math.max(300, TOPO + por[i].length * (CARD_H + GAP) + 64);
  const edges = [
    { id: `pe-${pipeId}-0`, source: cardId, target: fases[0].id, data: { label: 'processo do card', tag: 'pill', dashed: true, processo: true } },
    { id: `pe-${pipeId}-1`, source: fases[0].id, target: fases[1].id },
    { id: `pe-${pipeId}-2`, source: fases[1].id, target: fases[2].id },
  ];
  return { pipeId, fases, cards, edges };
}

/** Valor de uma propriedade, pronto para mostrar e para as fórmulas (fórmula calcula na hora). */
export function valorDe(prop: PipeProp, card: PipeCardData, props: PipeProp[], nomePessoa: (id: string) => string = (x) => x, agora = Date.now(), pilha: string[] = [], memo: Map<string, Valor> = new Map()): Valor {
  if (prop.tipo === 'formula') {
    // cada fórmula é calculada uma vez por avaliação (memo): fórmulas que usam fórmulas não explodem
    if (memo.has(prop.id)) return memo.get(prop.id)!;
    if (pilha.includes(prop.id) || pilha.length > 8) throw new Error('Fórmula circular');
    try {
      const r = calcular(prop.formula ?? '', (nome) => {
        const p = props.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
        if (p?.tipo === 'formula' && (p.id === prop.id || pilha.includes(p.id))) throw new Error('Fórmula circular');
        return p ? valorDe(p, card, props, nomePessoa, agora, [...pilha, prop.id], memo) : nome.toLowerCase() === 'título' || nome.toLowerCase() === 'titulo' ? card.title : null;
      }, agora);
      memo.set(prop.id, r);
      return r;
    } catch (e) { if (pilha.length && (e as Error).message === 'Fórmula circular') throw e; memo.set(prop.id, null); return null; }
  }
  const v = card.vals?.[prop.id];
  if (Array.isArray(v)) return prop.tipo === 'pessoa' ? v.map(nomePessoa).join(', ') : prop.opcoes ? v.map((id) => prop.opcoes!.find((o) => o.id === id)?.t ?? '').filter(Boolean).join(', ') : v.join(', ');
  if (prop.tipo === 'selecao' && typeof v === 'string') return prop.opcoes?.find((o) => o.id === v)?.t ?? '';
  return (v ?? null) as Valor;
}

/** Resultado da fórmula para o pop-up (com o erro escrito, se houver). */
export function formulaTxt(prop: PipeProp, card: PipeCardData, props: PipeProp[], nomePessoa?: (id: string) => string, agora = Date.now()) {
  const memo = new Map<string, Valor>();
  return mostrarFormula(prop.formula ?? '', (nome) => { const p = props.find((x) => x.nome.toLowerCase() === nome.toLowerCase()); if (p && p.id === prop.id) throw new Error('A fórmula usa ela mesma'); return p ? valorDe(p, card, props, nomePessoa, agora, [prop.id], memo) : nome.toLowerCase() === 'título' || nome.toLowerCase() === 'titulo' ? card.title : null; }, agora);
}

/** Texto do card para busca, exportação e IA. */
export function textoDoCard(card: PipeCardData, props: PipeProp[], nomePessoa?: (id: string) => string): string {
  const memo = new Map<string, Valor>();
  const partes = props.map((p) => { const v = valorDe(p, card, props, nomePessoa, Date.now(), [], memo); return v == null || v === '' || v === false ? '' : `${p.nome}: ${v === true ? 'sim' : v}`; }).filter(Boolean);
  return [card.title, ...partes, card.notas].filter(Boolean).join(' · ');
}

/** Pessoas mencionadas nas anotações (@Nome), pelos nomes conhecidos. */
export function mencoes(texto: string, nomes: string[]): string[] {
  const t = texto ?? '';
  return nomes.filter((n) => n && new RegExp(`(^|\\s)@${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[\\s.,;:!?])`, 'i').test(t));
}
