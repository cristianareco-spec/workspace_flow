/**
 * Ler só o pedaço do quadro (0.41): fase, tipo, busca ou ids. Quadro grande demais volta como índice,
 * com o caminho para pedir o resto, em vez de um texto cortado no meio.
 * Regras puras sobre os elementos já descritos para a IA (o que `ler_quadro` devolve).
 */
type El = Record<string, unknown>;
export type Filtro = { fase?: string; tipos: string[]; busca: string[]; ids: string[]; resumo: boolean };
export type Recorte = {
  elementos: El[]; ligacoes: El[];
  /** Quando não veio tudo: quantos há no total e quantos vieram. */
  total?: number; mostrando?: number; por_tipo?: Record<string, number>; aviso?: string; nao_encontrados?: string[];
};

const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const lista = (v: unknown): string[] => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).map((x) => String(x).trim()).filter(Boolean);

export function filtroDe(args: El): Filtro {
  return { ...(String(args.fase ?? '').trim() ? { fase: String(args.fase).trim() } : {}), tipos: lista(args.tipo).map(norm), busca: norm(args.busca).split(/\s+/).filter(Boolean), ids: lista(args.ids), resumo: args.resumo === true };
}

const eFase = (e: El) => e.tipo === 'fase' || e.tipo === 'fase_pipe';
/** Fase em que o elemento está: card de pipe usa fase_pipe; o resto, fase. */
const paiDe = (e: El) => (e.tipo === 'card_pipe' ? e.fase_pipe : e.fase);
/** Todos os textos de um elemento (sem os nomes dos campos e sem os ids). */
function textos(v: unknown, chave = ''): string {
  if (typeof v === 'string') return ['id', 'tipo', 'cor', 'url'].includes(chave) ? '' : v;
  if (Array.isArray(v)) return v.map((x) => textos(x)).join(' ');
  if (v && typeof v === 'object') return Object.entries(v).map(([k, x]) => textos(x, k)).join(' ');
  return '';
}
const nomeDe = (e: El) => String(e.titulo ?? e.nome ?? e.texto ?? e.rotulo ?? '').replace(/\s+/g, ' ').slice(0, 80);
/** A linha do índice: o bastante para escolher, sem posição e sem conteúdo. */
function curto(e: El): El {
  const out: El = { id: e.id, tipo: e.tipo };
  if (nomeDe(e)) out.titulo = nomeDe(e);
  if (e.tipo === 'fase_pipe') { out.pipe = e.pipe; if (e.limite_dias) out.limite_dias = e.limite_dias; out.total_cards = e.total_cards ?? (Array.isArray(e.cards) ? e.cards.length : 0); }
  if (paiDe(e)) out[e.tipo === 'card_pipe' ? 'fase_pipe' : 'fase'] = paiDe(e);
  for (const k of ['dias_na_fase', 'estado', 'status', 'responsavel']) if (e[k] != null) out[k] = e[k];
  return out;
}
/** A fase sem a lista de cards: eles já vêm como elementos. */
const semCards = (e: El): El => { if (e.tipo !== 'fase_pipe' || !Array.isArray(e.cards)) return e; const { cards, ...r } = e; return { ...r, total_cards: (cards as unknown[]).length }; };
const contar = (els: El[]) => els.reduce<Record<string, number>>((m, e) => { const t = String(e.tipo); m[t] = (m[t] ?? 0) + 1; return m; }, {});
const tam = (x: unknown) => JSON.stringify(x).length;

/**
 * Recorta a leitura. `cabe` é o máximo de letras (0 = sem limite, como no chat): acima dele vai o índice.
 * Sem filtro e sem limite, devolve o quadro inteiro como sempre foi.
 */
export function recortar(todos: El[], ligacoes: El[], f: Filtro, cabe = 0): Recorte {
  const comFiltro = !!f.fase || f.tipos.length > 0 || f.busca.length > 0 || f.ids.length > 0;
  let els = todos;
  let faltam: string[] = [];
  if (f.fase) {
    const alvo = norm(f.fase);
    const fases = todos.filter((e) => eFase(e) && (e.id === f.fase || norm(e.titulo) === alvo || norm(e.pipe) === alvo));
    if (!fases.length) {
      const ha = todos.filter(eFase).slice(0, 40).map((e) => `${nomeDe(e)} (${String(e.id)})`);
      throw new Error(`Não achei a fase "${f.fase}". ${ha.length ? `Fases deste quadro: ${ha.join(', ')}.` : 'Este quadro não tem fases.'}`);
    }
    const ids = new Set(fases.map((e) => e.id));
    els = [...fases, ...els.filter((e) => !ids.has(e.id) && ids.has(paiDe(e)))];
  }
  if (f.ids.length) { const q = new Set(f.ids); els = els.filter((e) => q.has(String(e.id))); const ha = new Set(els.map((e) => String(e.id))); faltam = f.ids.filter((x) => !ha.has(x)); }
  if (f.tipos.length) els = els.filter((e) => f.tipos.includes(norm(e.tipo)));
  let soltos = 0;
  if (f.busca.length) {
    const t = new Map(els.map((e) => [e, norm(textos(e)).replace(/\s+/g, ' ')]));
    els = els.filter((e) => f.busca.every((p) => t.get(e)!.includes(p)));
    // "Cliente 7" é o Cliente 7, não todo card com "cliente" e um 7 em algum lugar. Quem ficou de fora é contado.
    const juntos = f.busca.length > 1 ? els.filter((e) => t.get(e)!.includes(f.busca.join(' '))) : [];
    if (juntos.length && juntos.length < els.length) { soltos = els.length - juntos.length; els = juntos; }
  }

  const vivos = new Set(els.map((e) => e.id));
  const ligs = comFiltro ? ligacoes.filter((l) => vivos.has(l.de) && vivos.has(l.para)) : ligacoes;
  const limpos = comFiltro || cabe ? els.map(semCards) : els;
  const extra = { ...(faltam.length ? { nao_encontrados: faltam } : {}), ...(soltos ? { aviso: `Só os que têm "${f.busca.join(' ')}" escrito junto. Mais ${soltos} têm as palavras separadas: busque por uma delas para ver.` } : {}) };
  if (comFiltro && !els.length) return { elementos: [], ligacoes: [], ...extra, aviso: `Nada com esse filtro. O quadro tem ${todos.length} elementos: ${Object.entries(contar(todos)).map(([t, q]) => `${q} ${t}`).join(', ') || 'nenhum'}.` };
  const parcial = comFiltro ? { total: todos.length, mostrando: els.length } : {};

  if (!f.resumo) {
    const cheio = { elementos: limpos, ligacoes: ligs, ...extra, ...parcial };
    if (!cabe || tam(cheio) <= cabe) return cheio;
  }
  // Índice: primeiro as fases (é por elas que se pede o resto), depois os outros até caber.
  const linhas = f.resumo && !cabe ? els.map(curto) : [...els.filter(eFase), ...els.filter((e) => !eFase(e))].map(curto);
  const indice = f.resumo && (!cabe || tam({ elementos: linhas, ligacoes: ligs }) <= cabe);
  if (indice) return { elementos: f.resumo ? els.map(curto) : linhas, ligacoes: ligs, ...extra, ...parcial };
  const vao: El[] = [];
  let usado = 900; // folga para o aviso e as contagens
  for (const l of linhas) { const t = tam(l) + 1; if (usado + t > cabe) break; usado += t; vao.push(l); }
  return {
    aviso: `São ${els.length} elementos, muitos para uma leitura só. Aqui vai o índice${vao.length < els.length ? ` de ${vao.length}` : ''}, sem ligações. Para ver um pedaço inteiro, chame ler_quadro com fase, tipo, busca ou ids.`,
    total: els.length, mostrando: vao.length, por_tipo: contar(els), elementos: vao, ligacoes: [], ...(faltam.length ? { nao_encontrados: faltam } : {}),
  };
}
