import { normEstiloCard, type EstiloCard } from './estilosCard.ts';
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
  /** Regras automáticas desta fase (só desta fase). */
  regras?: Regra[];
  /** Estilo dos cards desta fase (0.37; o menu aplica no pipe inteiro). */
  estilo?: EstiloCard;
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
    ...(normRegras(x.regras)?.length ? { regras: normRegras(x.regras) } : {}),
    // card do pipe não tem faixa lateral: o estilo "lado" vira o simples
    ...(normEstiloCard(x.estilo) && normEstiloCard(x.estilo) !== 'lado' ? { estilo: normEstiloCard(x.estilo) } : {}),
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
  // Ordem topológica: uma fase só entra depois de todas as que levam até ela (um atalho não a adianta).
  // Seta de volta (retrabalho) faz laço: aí entra a fase já alcançada pelo caminho, e o laço se desfaz.
  const ordem: string[] = [];
  const visto = new Set<string>();
  const falta = new Map(entra);
  const fila = fases.filter((f) => !entra.get(f.id)).map((f) => f.id);
  while (ordem.length < fases.length) {
    if (!fila.length) {
      const alcancada = fases.find((f) => !visto.has(f.id) && [...visto].some((v) => (sai.get(v) ?? []).includes(f.id)));
      fila.push((alcancada ?? fases.find((f) => !visto.has(f.id))!).id);
    }
    const id = fila.shift()!;
    if (visto.has(id)) continue;
    visto.add(id); ordem.push(id);
    for (const t of sai.get(id) ?? []) { if (visto.has(t)) continue; falta.set(t, (falta.get(t) ?? 1) - 1); if (falta.get(t)! <= 0) fila.push(t); }
  }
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

/* ---------- Regras automáticas por fase (0.34) ----------
 * Cada fase pode ter regras que rodam quando um card ENTRA ou SAI dela:
 * preencher um campo, pôr responsável, mudar o estado, criar subtarefas, avisar pessoas
 * e exigir campos preenchidos antes de entrar (o card não entra enquanto faltar).
 * Puro: recebe o card e devolve o card novo com o que aconteceu. */
export type RegraQuando = 'entrar' | 'sair';
export type RegraAcao =
  /** Preenche uma propriedade. Data: `dias` a partir de hoje. Pessoa e tags: somam à lista. */
  | { k: 'valor'; prop: string; v?: Valor | string[]; dias?: number }
  /** Limpa uma propriedade. */
  | { k: 'limpar'; prop: string }
  | { k: 'estado'; v: PipeEstado | 'nenhum' }
  | { k: 'subtarefas'; itens: string[] }
  | { k: 'avisar'; pessoas: string[]; texto?: string }
  /** Só em "entrar": estes campos precisam estar preenchidos. */
  | { k: 'exigir'; props: string[] };
export type Regra = { id: string; quando: RegraQuando; acao: RegraAcao; off?: boolean };
export type RegraAviso = { pessoas: string[]; texto: string };

const KS = new Set(['valor', 'limpar', 'estado', 'subtarefas', 'avisar', 'exigir']);
const lista = (v: unknown, n = 30, m = 80) => (Array.isArray(v) ? v.map((x) => str(x, m)).filter(Boolean).slice(0, n) : []);

export function normRegras(v: unknown): Regra[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: Regra[] = [];
  for (const r0 of v.slice(0, 30)) {
    if (!r0 || typeof r0 !== 'object') continue;
    const r = r0 as Record<string, unknown>;
    const a = (r.acao ?? {}) as Record<string, unknown>;
    if (!KS.has(a.k as string)) continue;
    const quando: RegraQuando = r.quando === 'sair' ? 'sair' : 'entrar';
    let acao: RegraAcao;
    if (a.k === 'valor') {
      const vv = a.v;
      acao = { k: 'valor', prop: str(a.prop, 40), ...(num(a.dias) != null ? { dias: Math.max(-3650, Math.min(3650, Math.round(num(a.dias)!))) } : {}),
        ...(Array.isArray(vv) ? { v: lista(vv) } : vv == null || typeof vv === 'number' || typeof vv === 'boolean' ? (vv == null ? {} : { v: vv as Valor }) : { v: str(vv, 2000) }) };
      if (!acao.prop) continue;
    } else if (a.k === 'limpar') { acao = { k: 'limpar', prop: str(a.prop, 40) }; if (!acao.prop) continue; }
    else if (a.k === 'estado') acao = { k: 'estado', v: a.v === 'ok' || a.v === 'atencao' || a.v === 'problema' ? a.v : 'nenhum' };
    else if (a.k === 'subtarefas') acao = { k: 'subtarefas', itens: lista(a.itens, 30, 200) };
    else if (a.k === 'avisar') acao = { k: 'avisar', pessoas: lista(a.pessoas, 30, 40), ...(a.texto ? { texto: str(a.texto, 300) } : {}) };
    else { if (quando === 'sair') continue; acao = { k: 'exigir', props: lista(a.props, 40, 40) }; }
    out.push({ id: str(r.id, 40) || novoId(), quando, acao, ...(r.off ? { off: true } : {}) });
  }
  return out;
}

/** Propriedade vazia (para "exigir"): caixa precisa estar marcada; fórmula nunca é exigida. */
export function vazio(p: PipeProp, card: PipeCardData): boolean {
  if (p.tipo === 'formula') return false;
  const v = card.vals?.[p.id];
  if (Array.isArray(v)) return v.length === 0;
  if (p.tipo === 'caixa') return v !== true;
  return v == null || v === '' || (typeof v === 'number' && !Number.isFinite(v));
}

/** O que falta para o card entrar na fase (nomes das propriedades). */
export function faltamParaEntrar(fase: PipeData, card: PipeCardData): string[] {
  const props = fase.props ?? [];
  const ids = new Set<string>();
  for (const r of fase.regras ?? []) if (!r.off && r.quando === 'entrar' && r.acao.k === 'exigir') for (const id of r.acao.props) ids.add(id);
  return props.filter((p) => ids.has(p.id) && vazio(p, card)).map((p) => p.nome);
}

/** Roda as regras da fase ("entrar" ou "sair") no card. Devolve o card novo, os avisos e o que foi feito. */
export function aplicarRegras(fase: PipeData, quando: RegraQuando, card: PipeCardData, agora = Date.now()): { card: PipeCardData; avisos: RegraAviso[]; feitos: string[] } {
  const props = fase.props ?? [];
  let c: PipeCardData = { ...card, vals: { ...(card.vals ?? {}) } };
  const avisos: RegraAviso[] = [], feitos: string[] = [];
  for (const r of fase.regras ?? []) {
    if (r.off || r.quando !== quando) continue;
    const a = r.acao;
    if (a.k === 'valor' || a.k === 'limpar') {
      const p = props.find((x) => x.id === a.prop);
      if (!p || p.tipo === 'formula') continue;
      if (a.k === 'limpar') { delete c.vals![p.id]; feitos.push(`${p.nome} limpo`); continue; }
      if (p.tipo === 'data') {
        const v = a.dias != null ? diasDepois(agora, a.dias) : typeof a.v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.v) ? a.v : undefined;
        if (v) { c.vals![p.id] = v; feitos.push(`${p.nome}: ${v.split('-').reverse().join('/')}`); }
      } else if (p.tipo === 'pessoa' || p.tipo === 'tags') {
        const add = Array.isArray(a.v) ? a.v : typeof a.v === 'string' && a.v ? [a.v] : [];
        const ok = p.tipo === 'tags' ? add.filter((id) => p.opcoes?.some((o) => o.id === id)) : add;
        const ja = Array.isArray(c.vals![p.id]) ? (c.vals![p.id] as string[]) : [];
        const novo = [...ja, ...ok.filter((x) => !ja.includes(x))];
        if (novo.length !== ja.length) { c.vals![p.id] = novo; feitos.push(`${p.nome} atualizado`); }
      } else if (p.tipo === 'selecao') {
        if (typeof a.v === 'string' && p.opcoes?.some((o) => o.id === a.v)) { c.vals![p.id] = a.v; feitos.push(`${p.nome}: ${p.opcoes.find((o) => o.id === a.v)!.t}`); }
      } else if (p.tipo === 'caixa') { c.vals![p.id] = !!a.v; feitos.push(`${p.nome}: ${a.v ? 'sim' : 'não'}`); }
      else if (p.tipo === 'numero' || p.tipo === 'moeda') { const n = typeof a.v === 'number' ? a.v : Number(String(a.v ?? '').replace(',', '.')); if (Number.isFinite(n) && a.v !== '' && a.v != null) { c.vals![p.id] = n; feitos.push(`${p.nome}: ${n}`); } }
      else if (a.v != null && a.v !== '') { c.vals![p.id] = String(a.v); feitos.push(`${p.nome} preenchido`); }
    } else if (a.k === 'estado') {
      if (a.v === 'nenhum') { if (c.estado) { const { estado: _e, ...resto } = c; void _e; c = resto; feitos.push('Estado limpo'); } }
      else { c = { ...c, estado: a.v }; feitos.push(`Estado: ${a.v === 'ok' ? 'tudo certo' : a.v === 'atencao' ? 'atenção' : 'problema'}`); }
    } else if (a.k === 'subtarefas') {
      const ja = c.check ?? [];
      const novas = a.itens.filter((t) => !ja.some((k) => k.t.toLowerCase() === t.toLowerCase())).map((t) => ({ t, done: false }));
      if (novas.length) { c = { ...c, check: [...ja, ...novas].slice(0, 100) }; feitos.push(`${novas.length} ${novas.length === 1 ? 'subtarefa' : 'subtarefas'}`); }
    } else if (a.k === 'avisar') {
      if (a.pessoas.length) avisos.push({ pessoas: a.pessoas, texto: a.texto || `"${c.title}" ${quando === 'entrar' ? 'chegou em' : 'saiu de'} ${fase.fase}` });
    }
  }
  return { card: c, avisos, feitos };
}

/** Hoje + N dias no calendário local (não em horas: o horário de verão não tira nem põe um dia). */
const diasDepois = (agora: number, n: number) => { const d = new Date(agora); return dataLocalDe(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12).getTime()); };
const dataLocalDe = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Frase da regra para a lista do editor ("Quando entra: Prazo = hoje + 3 dias"). */
export function fraseRegra(r: Regra, props: PipeProp[], nomePessoa: (id: string) => string = (x) => x): string {
  const a = r.acao;
  const p = 'prop' in a ? props.find((x) => x.id === a.prop) : undefined;
  if (a.k === 'valor') {
    if (!p) return 'Preencher um campo que não existe mais';
    if (p.tipo === 'data') return `${p.nome} = ${a.dias == null ? String(a.v ?? '').split('-').reverse().join('/') : a.dias === 0 ? 'hoje' : `hoje ${a.dias > 0 ? '+' : '−'} ${Math.abs(a.dias)} ${Math.abs(a.dias) === 1 ? 'dia' : 'dias'}`}`;
    if (p.tipo === 'pessoa') return `Pôr em ${p.nome}: ${(Array.isArray(a.v) ? a.v : []).map(nomePessoa).join(', ') || 'ninguém'}`;
    if (p.tipo === 'tags') return `Pôr a tag ${(Array.isArray(a.v) ? a.v : []).map((id) => p.opcoes?.find((o) => o.id === id)?.t ?? '').filter(Boolean).join(', ') || '—'}`;
    if (p.tipo === 'selecao') return `${p.nome} = ${p.opcoes?.find((o) => o.id === a.v)?.t ?? '—'}`;
    if (p.tipo === 'caixa') return `${p.nome} = ${a.v ? 'marcado' : 'desmarcado'}`;
    return `${p.nome} = ${a.v ?? '—'}`;
  }
  if (a.k === 'limpar') return p ? `Limpar ${p.nome}` : 'Limpar um campo que não existe mais';
  if (a.k === 'estado') return a.v === 'nenhum' ? 'Tirar o estado' : `Estado = ${a.v === 'ok' ? 'tudo certo' : a.v === 'atencao' ? 'atenção' : 'problema'}`;
  if (a.k === 'subtarefas') return `Criar subtarefas: ${a.itens.join(', ') || '—'}`;
  if (a.k === 'avisar') return `Avisar ${a.pessoas.map(nomePessoa).join(', ') || 'ninguém'}`;
  return `Exigir: ${a.props.map((id) => props.find((x) => x.id === id)?.nome).filter(Boolean).join(', ') || '—'}`;
}
