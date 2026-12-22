/**
 * Ler só o pedaço do quadro (0.41): fase, tipo, busca ou ids. Quadro grande demais volta como índice,
 * com o caminho para pedir o resto, em vez de um texto cortado no meio.
 * Regras puras sobre os elementos já descritos para a IA (o que `ler_quadro` devolve).
 */
type El = Record<string, unknown>;
export type Filtro = { fase?: string; tipos: string[]; busca: string[]; ids: string[]; resumo: boolean; /** Quantos da lista já foram vistos. */ pular: number };
export type Recorte = {
  elementos: El[]; ligacoes: El[];
  /** Quando não veio tudo: quantos há no total e quantos vieram. */
  total?: number; mostrando?: number; por_tipo?: Record<string, number>; aviso?: string; nao_encontrados?: string[];
  /** Quem está do outro lado das ligações que saem do pedaço. */
  vizinhos?: El[];
  /** Há mais na lista: peça de novo com pular igual a isto. */
  proximo?: number;
};

const norm = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const lista = (v: unknown): string[] => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]).map((x) => String(x).trim()).filter(Boolean);

export function filtroDe(args: El): Filtro {
  return { ...(String(args.fase ?? '').trim() ? { fase: String(args.fase).trim() } : {}), tipos: [...new Set(lista(args.tipo).map(nomeDoTipo))], busca: norm(args.busca).split(/\s+/).filter(Boolean), ids: lista(args.ids), resumo: args.resumo === true, pular: Math.max(0, Math.floor(Number(args.pular) || 0)) };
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

/** Nomes que o quadro usa para alguns cards e o nome deles na ficha de campos: valem os dois. */
const APELIDO: Record<string, string> = { qa: 'relatorio_qa', codigo: 'editor_codigo', raiox: 'raio_x', n8n: 'automacao_n8n', banco: 'banco_dados', sessoes: 'sessoes_nuvem', agentes: 'sessoes_agentes', ambientes: 'ambientes_nuvem' };
export const nomeDoTipo = (t: unknown) => { const k = norm(t).replace(/[\s-]+/g, '_'); return Object.hasOwn(APELIDO, k) ? APELIDO[k] : k; };

/** Um elemento só, comprido demais até para o limite maior: o começo dos textos, dizendo quanto faltou. */
function comeco(e: El, max: number): { e: El; faltou: number } {
  const out = { ...e };
  let faltou = 0;
  for (const [k, v] of Object.entries(e).filter(([, v]) => typeof v === 'string').sort((a, b) => tam(b[1]) - tam(a[1])) as [string, string][]) {
    const sobra = tam(out) - max;
    if (sobra <= 0) break;
    const fica = Math.max(0, Math.floor(v.length * (1 - sobra / tam(v))) - 10);
    out[k] = v.slice(0, fica); faltou += v.length - fica;
  }
  return { e: out, faltou };
}

/**
 * Recorta a leitura. `cabe` é o máximo de letras (0 = sem limite, como no chat): acima dele vai o índice.
 * O que é pedido pelo id pode ser quatro vezes maior: é a pessoa ou o novelo dizendo "quero este".
 * Sem filtro e sem limite, devolve o quadro inteiro como sempre foi.
 */
export function recortar(todos: El[], ligacoes: El[], f: Filtro, cabe = 0): Recorte {
  const comFiltro = !!f.fase || f.tipos.length > 0 || f.busca.length > 0 || f.ids.length > 0;
  const avisos: string[] = [];
  let els = todos;
  let faltam: string[] = [];
  if (f.fase) {
    const alvo = norm(f.fase);
    const fases = todos.filter((e) => eFase(e) && (e.id === f.fase || norm(e.titulo) === alvo || norm(e.pipe) === alvo));
    if (!fases.length) {
      const ha = todos.filter(eFase).slice(0, 40).map((e) => `${nomeDe(e)} (${String(e.id)})`);
      throw new Error(`Não achei a fase "${f.fase}". ${ha.length ? `Fases deste quadro: ${ha.join(', ')}.` : 'Este quadro não tem fases.'}`);
    }
    // Tudo o que está dentro, até o fundo: uma fase do mapa pode ter um pipe, que tem cards.
    const ids = new Set(fases.map((e) => e.id));
    let dentro: El[] = [];
    for (let antes = -1; antes < ids.size;) { antes = ids.size; dentro = todos.filter((e) => ids.has(paiDe(e))); dentro.forEach((e) => ids.add(e.id)); }
    els = [...fases, ...dentro.filter((e) => !fases.includes(e))];
  }
  if (f.ids.length) { const q = new Set(f.ids); els = els.filter((e) => q.has(String(e.id))); const ha = new Set(els.map((e) => String(e.id))); faltam = f.ids.filter((x) => !ha.has(x)); }
  if (f.tipos.length) {
    els = els.filter((e) => f.tipos.includes(nomeDoTipo(e.tipo)));
    const sem = f.tipos.filter((t) => !todos.some((e) => nomeDoTipo(e.tipo) === t));
    if (sem.length && els.length) avisos.push(`Não há no quadro: ${sem.join(', ')}.`);
  }
  if (f.busca.length) {
    const t = new Map(els.map((e) => [e, norm(textos(e)).replace(/\s+/g, ' ')]));
    els = els.filter((e) => f.busca.every((p) => t.get(e)!.includes(p)));
    // "Cliente 7" é o Cliente 7, não todo card com "cliente" e um 7 em algum lugar. Quem ficou de fora é contado.
    const juntos = f.busca.length > 1 ? els.filter((e) => t.get(e)!.includes(f.busca.join(' '))) : [];
    if (juntos.length && juntos.length < els.length) { avisos.push(`Só os que têm "${f.busca.join(' ')}" escrito junto. Mais ${els.length - juntos.length} têm as palavras separadas: busque por uma delas para ver.`); els = juntos; }
  }

  const nao = faltam.length ? { nao_encontrados: faltam } : {};
  const aviso = () => (avisos.length ? { aviso: avisos.join(' ') } : {});
  if (comFiltro && !els.length) return { elementos: [], ligacoes: [], ...nao, aviso: `Nada com esse filtro. O quadro tem ${todos.length} elementos: ${Object.entries(contar(todos)).map(([t, q]) => `${q} ${t}`).join(', ') || 'nenhum'}.` };
  // As ligações que tocam o pedaço. Quem está do outro lado vem só com o nome (é como se descobre a próxima fase).
  const vivos = new Set(els.map((e) => e.id));
  const ligs = comFiltro ? ligacoes.filter((l) => vivos.has(l.de) || vivos.has(l.para)) : ligacoes;
  const fora = new Set(comFiltro ? ligs.flatMap((l) => [l.de, l.para]).filter((x) => !vivos.has(x)) : []);
  const viz = fora.size ? { vizinhos: todos.filter((e) => fora.has(e.id)).slice(0, 40).map((e) => ({ id: e.id, tipo: e.tipo, ...(nomeDe(e) ? { titulo: nomeDe(e) } : {}) })) } : {};
  const limpos = comFiltro || cabe ? els.map(semCards) : els;
  const parcial = comFiltro ? { total: todos.length, mostrando: els.length } : {};
  const teto = f.ids.length || els.length === 1 ? cabe * 4 : cabe;

  if (!f.resumo && !f.pular) {
    const cheio = { elementos: limpos, ligacoes: ligs, ...viz, ...nao, ...parcial };
    if (!cabe || tam(cheio) <= teto) return { ...cheio, ...aviso() };
    if (els.length === 1) {
      const c = comeco(limpos[0], teto - 2000 - tam({ ligs, viz }));
      avisos.push(`Este elemento é comprido demais para uma leitura: veio o começo e faltaram ${c.faltou} letras.`);
      if (c.faltou) return { ...cheio, elementos: [c.e], ...aviso() };
    }
  }
  // Índice: primeiro as fases (é por elas que se pede o resto), depois os outros até caber.
  const linhas = (f.resumo && !cabe ? els : [...els.filter(eFase), ...els.filter((e) => !eFase(e))]).map(curto);
  if (f.resumo && !f.pular && (!cabe || tam({ elementos: linhas, ligacoes: ligs, ...viz }) <= cabe)) return { elementos: els.map(curto), ligacoes: ligs, ...viz, ...nao, ...parcial, ...aviso() };
  const vao: El[] = [];
  let usado = 1200; // folga para o aviso e as contagens
  for (const l of linhas.slice(f.pular)) { const t = tam(l) + 1; if (cabe && usado + t > cabe) break; usado += t; vao.push(l); }
  const ate = f.pular + vao.length, falta = ate < linhas.length && vao.length > 0;
  avisos.unshift(`São ${els.length} elementos${f.resumo || f.pular ? '' : ', muitos para uma leitura só'}. Aqui vai a lista${f.pular || falta ? ` de ${Math.min(f.pular + 1, ate)} a ${ate}` : ''}, sem ligações.${falta ? ` Para seguir a lista, repita com pular ${ate}.` : ''} Para ver um pedaço inteiro, chame ler_quadro com fase, tipo, busca ou ids${f.ids.length ? ' (menos ids por vez)' : ''}.`);
  return { ...aviso(), total: els.length, mostrando: vao.length, ...(falta ? { proximo: ate } : {}), por_tipo: contar(els), elementos: vao, ligacoes: [], ...nao };
}
