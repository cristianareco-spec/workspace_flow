/**
 * Montador de processos (0.37): o pipe não nasce pronto. A pessoa escolhe os processos da empresa dela
 * (comercial, implantação, CS, diretoria, desenvolvimento…), ajusta as fases, liga um processo ao outro
 * e só então o trama desenha no quadro, sem cards de exemplo.
 * Tudo aqui é puro: rascunho, leitura de um texto livre, limpeza do que a IA devolve e o desenho.
 */
import { CORES_PIPE, fasesDoPipe } from './pipes.ts';

export type FaseRasc = { nome: string; final?: boolean; /** Saída alternativa (ex.: Perdido): fica abaixo, fora da fila. */ saida?: boolean; limite?: number; /** Fase que já está no quadro (editar). */ id?: string };
export type ProcRasc = { id: string; nome: string; cor: string; fases: FaseRasc[] };
/** Quando um card chega na fase `fase` do processo `de`, nasce um card no começo do processo `para`. */
export type LigRasc = { de: string; fase: number; para: string };
export type Rascunho = { processos: ProcRasc[]; ligacoes: LigRasc[] };

export const LIMITES = { processos: 8, fases: 12, nome: 40 } as const;

type Padrao = { id: string; nome: string; cor: string; faz: string; fases: FaseRasc[]; palavras: RegExp; /** Processos que costumam alimentar este. */ depoisDe?: string[] };
const F = (nome: string, more: Partial<FaseRasc> = {}): FaseRasc => ({ nome, ...more });

export const PADROES: Padrao[] = [
  { id: 'comercial', nome: 'Comercial', cor: 'azul', faz: 'Do lead até a venda fechada', palavras: /comerc|vend|pr[ée]-?venda|lead|funil|prospec/i,
    fases: [F('Lead'), F('Contato feito'), F('Proposta'), F('Negociação'), F('Ganho', { final: true }), F('Perdido', { final: true, saida: true })] },
  { id: 'implantacao', nome: 'Implantação', cor: 'verde', faz: 'Do kickoff até o cliente no ar', palavras: /implant|onboard|ativa[çc]|setup|instala/i, depoisDe: ['comercial'],
    fases: [F('Kickoff'), F('Configuração'), F('Treinamento'), F('No ar', { final: true })] },
  { id: 'cs', nome: 'Customer Success', cor: 'roxo', faz: 'Acompanhamento do cliente (ongoing)', palavras: /\bcs\b|customer|sucesso|ongoing|p[óo]s-?venda|reten|renova/i, depoisDe: ['implantacao', 'comercial'],
    fases: [F('Ativo'), F('Acompanhamento'), F('Em risco'), F('Renovação'), F('Renovado', { final: true }), F('Cancelou', { final: true, saida: true })] },
  { id: 'diretoria', nome: 'Diretoria', cor: 'tinta', faz: 'Pautas, decisões e aprovações', palavras: /diretor|board|conselho|decis|aprova[çc]/i,
    fases: [F('Pauta'), F('Em análise'), F('Decisão'), F('Aprovado', { final: true }), F('Recusado', { final: true, saida: true })] },
  { id: 'desenvolvimento', nome: 'Desenvolvimento', cor: 'coral', faz: 'Do backlog até em produção', palavras: /desenvolv|\bdev\b|produto|software|sprint|bug/i,
    fases: [F('Backlog'), F('Em desenvolvimento'), F('Revisão'), F('Teste'), F('Em produção', { final: true })] },
  { id: 'suporte', nome: 'Suporte', cor: 'laranja', faz: 'Chamados do primeiro contato à solução', palavras: /suport|atendim|chamad|ticket|help ?desk|sac\b/i,
    fases: [F('Novo'), F('Em atendimento'), F('Aguardando cliente'), F('Resolvido', { final: true })] },
  { id: 'compras', nome: 'Compras', cor: 'amarelo', faz: 'Da solicitação ao recebimento', palavras: /compra|suprimento|cota[çc]|fornecedor/i,
    fases: [F('Solicitação'), F('Cotação'), F('Aprovação'), F('Pedido feito'), F('Recebido', { final: true })] },
  { id: 'rh', nome: 'Recrutamento', cor: 'rosa', faz: 'Da vaga aberta à contratação', palavras: /\brh\b|recrut|sele[çc]|vaga|contrata[çc]|pessoas/i,
    fases: [F('Vaga aberta'), F('Triagem'), F('Entrevista'), F('Proposta'), F('Contratado', { final: true })] },
  { id: 'financeiro', nome: 'Financeiro', cor: 'cinza', faz: 'Contas a pagar e a receber', palavras: /financ|cobran|pagar|receber|fatur/i,
    fases: [F('A lançar'), F('A vencer'), F('Vencido'), F('Pago', { final: true })] },
  { id: 'marketing', nome: 'Marketing', cor: 'rosa', faz: 'Da ideia ao conteúdo publicado', palavras: /marketing|conte[úu]do|campanha|post/i,
    fases: [F('Ideias'), F('Produção'), F('Aprovação'), F('Publicado', { final: true })] },
];
export const EM_BRANCO: FaseRasc[] = [F('Entrada'), F('Em andamento'), F('Concluído', { final: true })];

const limpo = (s: unknown, max: number = LIMITES.nome) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Um processo novo a partir de um padrão (ou em branco), com id único no rascunho. */
export function procDoPadrao(padrao: string | null, seq: number, nome?: string): ProcRasc {
  const p = PADROES.find((x) => x.id === padrao);
  return { id: `p${seq}`, nome: limpo(nome) || p?.nome || 'Novo processo', cor: p?.cor ?? CORES_PIPE[seq % CORES_PIPE.length], fases: (p?.fases ?? EM_BRANCO).map((f) => ({ ...f })) };
}

/** A fase que costuma "passar" o card adiante: a primeira de conclusão que não é saída. */
export const faseDeEntrega = (p: ProcRasc) => {
  const fim = p.fases.findIndex((f) => f.final && !f.saida);
  if (fim >= 0) return fim;
  for (let i = p.fases.length - 1; i >= 0; i--) if (!p.fases[i].saida) return i;
  return 0;
};

/** Liga os processos que costumam andar juntos (comercial → implantação → CS), sem repetir. */
export function ligarSugeridas(r: Rascunho, padraoDe: (p: ProcRasc) => string | null): Rascunho {
  const ligs = [...r.ligacoes];
  for (const alvo of r.processos) {
    const pd = PADROES.find((x) => x.id === padraoDe(alvo));
    if (!pd?.depoisDe || ligs.some((l) => l.para === alvo.id)) continue;
    for (const antes of pd.depoisDe) {
      const de = r.processos.find((x) => x.id !== alvo.id && padraoDe(x) === antes);
      if (de) { ligs.push({ de: de.id, fase: faseDeEntrega(de), para: alvo.id }); break; }
    }
  }
  return { ...r, ligacoes: ligs };
}

const NUM: Record<string, number> = { uma: 1, um: 1, duas: 2, dois: 2, tres: 3, três: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12 };
const separar = (s: string) => s.split(/\s*(?:,|;|→|->|>|\be\b)\s*/i).map((x) => x.trim()).filter(Boolean);

/** Ajusta a quantidade de fases mantendo as de conclusão no fim. */
function comQuantas(fases: FaseRasc[], n: number): FaseRasc[] {
  const meio = fases.filter((f) => !f.final), fim = fases.filter((f) => f.final);
  const alvo = Math.max(1, Math.min(LIMITES.fases, n)) - fim.filter((f) => !f.saida).length;
  const m = meio.slice(0, Math.max(1, alvo));
  for (let i = m.length; i < alvo; i++) m.push(F(`Fase ${i + 1}`));
  return [...m, ...fim];
}

/**
 * Lê um pedido livre ("comercial com 5 fases, implantação e CS"; ou uma linha por processo,
 * "Implantação: kickoff, configuração, no ar") e devolve um rascunho para a pessoa ajustar.
 */
export function rascunhoDoTexto(texto: string): Rascunho {
  const t = String(texto ?? '').slice(0, 2000);
  let partes = t.split(/\n|;/).map((x) => x.trim()).filter(Boolean);
  if (partes.length === 1 && !partes[0].includes(':')) partes = partes[0].split(/\s*,\s*|\s+e\s+(?=[a-zà-ú]+(?:\s|$))/i).map((x) => x.trim()).filter(Boolean);
  const processos: ProcRasc[] = [];
  const padroes = new Map<string, string | null>();
  for (const parte of partes) {
    if (processos.length >= LIMITES.processos) break;
    const [cab, lista] = parte.includes(':') ? [parte.slice(0, parte.indexOf(':')), parte.slice(parte.indexOf(':') + 1)] : [parte, ''];
    const p = PADROES.find((x) => x.palavras.test(cab));
    const nomeLivre = limpo(cab.replace(/\b(com|de|em|tem|tendo)\b.*$/i, '').replace(/\b(pipe|pipeline|processo|fluxo|o|a|um|uma)\b/gi, ''));
    if (!p && !lista && !nomeLivre) continue;
    const proc = procDoPadrao(p?.id ?? null, processos.length + 1, p ? undefined : cap(nomeLivre || 'Processo'));
    const nomes = separar(lista).map((x) => cap(limpo(x))).filter(Boolean).slice(0, LIMITES.fases);
    if (nomes.length) proc.fases = nomes.map((n, i) => F(n, i === nomes.length - 1 ? { final: true } : {}));
    else {
      const m = /(\d{1,2}|[a-zçê]+)\s+(?:fases|etapas|passos)/i.exec(cab);
      const n = m ? Number(m[1]) || NUM[m[1].toLowerCase()] : 0;
      if (n) proc.fases = comQuantas(proc.fases, n);
    }
    processos.push(proc);
    padroes.set(proc.id, p?.id ?? null);
  }
  return ligarSugeridas({ processos, ligacoes: [] }, (x) => padroes.get(x.id) ?? null);
}

/** Limpa um rascunho vindo de fora (IA ou tela): limites, nomes, cores e ligações válidas. Aceita nomes no lugar de ids. */
export function normRascunho(x: unknown): Rascunho {
  const o = (x ?? {}) as Record<string, unknown>;
  const processos: ProcRasc[] = [];
  for (const p0 of (Array.isArray(o.processos) ? o.processos : []).slice(0, 40)) {
    if (processos.length >= LIMITES.processos) break;
    const p = (p0 ?? {}) as Record<string, unknown>;
    let nome = limpo(p.nome);
    if (!nome) continue;
    // dois processos com o mesmo nome virariam um pipe só no quadro: o segundo ganha um número
    for (let k = 2; processos.some((q) => q.nome.toLowerCase() === nome.toLowerCase()); k++) nome = `${limpo(p.nome, LIMITES.nome - 3)} ${k}`;
    const fases = (Array.isArray(p.fases) ? p.fases : []).slice(0, LIMITES.fases).map((f0) => {
      const f = (typeof f0 === 'string' ? { nome: f0 } : f0 ?? {}) as Record<string, unknown>;
      const limite = Math.round(Number(f.limite));
      return { nome: limpo(f.nome), ...(f.final ? { final: true } : {}), ...(f.saida ? { saida: true, final: true } : {}), ...(limite > 0 && limite < 366 ? { limite } : {}), ...(typeof f.id === 'string' && f.id ? { id: limpo(f.id, 60) } : {}) } as FaseRasc;
    }).filter((f) => f.nome);
    if (!fases.length) continue;
    if (fases.every((f) => f.saida)) fases[0] = { nome: fases[0].nome };
    let id = limpo(p.id, 20) || `p${processos.length + 1}`;
    while (processos.some((q) => q.id === id)) id += '_';
    const cor = CORES_PIPE.includes(String(p.cor)) ? String(p.cor) : CORES_PIPE[processos.length % CORES_PIPE.length];
    processos.push({ id, nome, cor, fases });
  }
  const achar = (v: unknown) => processos.find((p) => p.id === v) ?? processos.find((p) => p.nome.toLowerCase() === String(v ?? '').toLowerCase());
  const ligacoes: LigRasc[] = [];
  for (const l0 of Array.isArray(o.ligacoes) ? o.ligacoes : []) {
    const l = (l0 ?? {}) as Record<string, unknown>;
    const de = achar(l.de), para = achar(l.para);
    if (!de || !para || de.id === para.id) continue;
    const fase = typeof l.fase === 'number' ? Math.round(l.fase) : de.fases.findIndex((f) => f.nome.toLowerCase() === String(l.fase ?? '').toLowerCase());
    const idx = fase >= 0 && fase < de.fases.length ? fase : faseDeEntrega(de);
    if (ligacoes.some((x) => x.de === de.id && x.fase === idx && x.para === para.id)) continue;
    ligacoes.push({ de: de.id, fase: idx, para: para.id });
  }
  return { processos, ligacoes: ligacoes.slice(0, 20) };
}

/** O que a IA recebe para montar o rascunho a partir do pedido da pessoa. */
export function pedidoParaIA(texto: string): string {
  return [
    'Monte os processos (pipes) que a pessoa descreveu. Responda SÓ com um JSON, sem texto antes ou depois, no formato:',
    '{"processos":[{"nome":"Comercial","fases":[{"nome":"Lead"},{"nome":"Ganho","final":true},{"nome":"Perdido","final":true,"saida":true}]}],"ligacoes":[{"de":"Comercial","fase":"Ganho","para":"Implantação"}]}',
    `Regras: até ${LIMITES.processos} processos e ${LIMITES.fases} fases por processo; nomes curtos em português; "final" marca a fase de conclusão; "saida" é um fim alternativo (perdido, cancelado); "ligacoes" dizem em que fase um card passa para outro processo. Respeite o número de fases que a pessoa pedir. Não invente cards nem dados.`,
    `Pedido da pessoa:\n${String(texto ?? '').slice(0, 2000)}`,
  ].join('\n');
}
/** Tira o JSON da resposta da IA (pode vir com crases ou texto em volta). Falha devolve null. */
export function lerRespostaIA(resp: string): Rascunho | null {
  const s = String(resp ?? '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { const r = normRascunho(JSON.parse(s.slice(a, b + 1))); return r.processos.length ? r : null; } catch { return null; }
}

/** Desenho no quadro, no formato dos modelos (tipo fase_pipe): um processo por faixa, título em cima, sem cards. */
/** Entre um processo e o próximo sobra espaço para a seta "cria card" passar abaixo das saídas (Perdido). */
export const DESENHO = { passo: 390, largura: 300, altura: 400, saida: 220, vao: 340 } as const;
export function montarRascunho(r0: Rascunho): { els: Record<string, unknown>[]; links: Record<string, unknown>[] } {
  const r = normRascunho(r0);
  const els: Record<string, unknown>[] = [], links: Record<string, unknown>[] = [];
  const ref = (p: number, f: number) => `f${p}_${f}`;
  let y = 0;
  r.processos.forEach((p, pi) => {
    if (pi > 0) { const ant = r.processos[pi - 1]; y += DESENHO.altura + (ant.fases.some((f) => f.saida) ? 60 + DESENHO.saida : 0) + DESENHO.vao; }
    const fila = p.fases.map((f, i) => ({ f, i })).filter(({ f }) => !f.saida);
    const saidas = p.fases.map((f, i) => ({ f, i })).filter(({ f }) => f.saida);
    const temSaida = saidas.length > 0;
    els.push({ tipo: 'texto', x: 0, y: y - 110, largura: 1200, texto: p.nome, tamanho: 'l' });
    fila.forEach(({ f, i }, col) => {
      els.push({ tipo: 'fase_pipe', ref: ref(pi, i), pipe: p.nome, titulo: f.nome, cor: f.final ? (temSaida || fila.length > 1 ? 'verde' : p.cor) : p.cor, x: col * DESENHO.passo, y, largura: DESENHO.largura, altura: DESENHO.altura,
        ...(f.final ? { conclusao: true } : {}), ...(f.limite ? { limite_dias: f.limite } : {}) });
      if (col > 0) links.push({ de: ref(pi, fila[col - 1].i), para: ref(pi, i) });
    });
    // Saídas (perdido, cancelado): abaixo da última fase antes da conclusão, ligadas por seta tracejada.
    const ultimaAntes = [...fila].reverse().find(({ f }) => !f.final) ?? fila[0];
    const colBase = Math.max(0, fila.indexOf(ultimaAntes));
    saidas.forEach(({ f, i }, k) => {
      els.push({ tipo: 'fase_pipe', ref: ref(pi, i), pipe: p.nome, titulo: f.nome, cor: 'cinza', x: (colBase + k) * DESENHO.passo, y: y + DESENHO.altura + 60, largura: DESENHO.largura, altura: DESENHO.saida, conclusao: true });
      links.push({ de: ref(pi, ultimaAntes.i), para: ref(pi, i), rotulo: 'não seguiu', etiqueta: 'pilula', tracejada: true });
    });
  });
  for (const l of r.ligacoes) {
    const de = r.processos.findIndex((p) => p.id === l.de), para = r.processos.findIndex((p) => p.id === l.para);
    if (de < 0 || para < 0) continue;
    const primeira = r.processos[para].fases.findIndex((f) => !f.saida);
    links.push({ de: ref(de, l.fase), para: ref(para, Math.max(0, primeira)), rotulo: 'cria card', etiqueta: 'pilula', cor: 'verde', saida: 'baixo', entrada: 'esquerda' });
  }
  return { els, links };
}

/** Processos montados no Novo espaço, guardados até o quadro abrir (?modelo=pp-montado-…). */
const montados = new Map<string, { name: string; desc: string; els: Record<string, unknown>[]; links: Record<string, unknown>[]; daPessoa: true }>();
export function guardarMontado(r: Rascunho) {
  const id = 'pp-montado-' + Date.now().toString(36);
  const n = normRascunho(r);
  montados.set(id, { name: n.processos.map((p) => p.nome).join(' → ') || 'Processos', desc: 'Montado no Novo espaço', ...montarRascunho(n), daPessoa: true });
  return id;
}
export function pegarMontado(id: string) { const t = montados.get(id); montados.delete(id); return t; }

/* ---------- Editar um processo que já está no quadro ---------- */
type No = { id: string; type?: string; position: { x: number; y: number }; width?: number; height?: number; measured?: { width?: number; height?: number }; parentId?: string; dragHandle?: string; data: Record<string, unknown> };
type Seta = { id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null; data?: Record<string, unknown> };
/** Ligação a outro processo: da fase `fase` (posição na lista) para o começo do pipe `para`. */
export type LigPipe = { fase: number; para: string };

const pipeDe = (n: No | undefined) => (n?.type === 'pipe' ? String(n.data.pipeId ?? '') : '');
const marcada = (e: Seta) => !!(e.data?.label || e.data?.dashed);

/** O processo do quadro como rascunho: fases na ordem, quantos cards cada uma tem e as ligações a outros pipes. */
export function rascunhoDoPipe(nodes: No[], edges: Seta[], pipeId: string): { proc: ProcRasc; ligs: LigPipe[]; cards: Record<string, number>; outros: { pipeId: string; nome: string }[] } | null {
  const fases = fasesDoPipe(nodes as never, edges as never, pipeId) as unknown as No[];
  if (!fases.length) return null;
  const ids = new Set(fases.map((f) => f.id));
  const d0 = fases[0].data;
  // Saída (Perdido, Cancelou): fase final cujas setas de entrada do processo são todas tracejadas.
  const internas = edges.filter((e) => ids.has(e.source) && ids.has(e.target) && !e.data?.processo);
  const saidas = new Set(fases.filter((f) => f.data.final && internas.some((e) => e.target === f.id) && internas.filter((e) => e.target === f.id).every((e) => e.data?.dashed)).map((f) => f.id));
  const proc: ProcRasc = {
    id: pipeId, nome: String(d0.pipe ?? 'Processo'), cor: CORES_PIPE.includes(String(d0.cor)) ? String(d0.cor) : 'azul',
    fases: fases.map((f) => ({ id: f.id, nome: String(f.data.fase ?? 'Fase'), ...(f.data.final ? { final: true } : {}), ...(saidas.has(f.id) ? { saida: true, final: true } : {}), ...(Number(f.data.limite) > 0 ? { limite: Number(f.data.limite) } : {}) })),
  };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const ligs: LigPipe[] = [];
  for (const e of edges) {
    if (!ids.has(e.source) || e.data?.processo) continue;
    const alvo = pipeDe(byId.get(e.target));
    if (!alvo || alvo === pipeId) continue;
    const fase = proc.fases.findIndex((f) => f.id === e.source);
    if (!ligs.some((l) => l.fase === fase && l.para === alvo)) ligs.push({ fase, para: alvo });
  }
  const cards: Record<string, number> = {};
  for (const n of nodes) if (n.type === 'pipecard' && n.parentId && ids.has(n.parentId)) cards[n.parentId] = (cards[n.parentId] ?? 0) + 1;
  const outros = new Map<string, string>();
  for (const n of nodes) { const p = pipeDe(n); if (p && p !== pipeId && !outros.has(p)) outros.set(p, String(n.data.pipe ?? 'Processo')); }
  return { proc, ligs, cards, outros: [...outros].map(([pipeId, nome]) => ({ pipeId, nome })) };
}

/**
 * Aplica o rascunho editado ao quadro: renomeia, acrescenta, tira (só fases sem cards), reordena e liga a outros
 * processos. Nada some sem querer: fase com card não sai, e as setas que a pessoa marcou (rótulo, tracejado) ficam.
 */
export function editarPipe(nodes: No[], edges: Seta[], pipeId: string, proc0: ProcRasc, ligs: LigPipe[], novoId: () => string): { nodes: No[]; edges: Seta[] } | { erro: string } {
  const atual = rascunhoDoPipe(nodes, edges, pipeId);
  if (!atual) return { erro: 'Este processo não está mais no quadro.' };
  // As fases que já estão no quadro nunca são cortadas pelo limite; só as novas contam.
  const jaTem = proc0.fases.filter((f) => f.id).length;
  let cabem = Math.max(0, LIMITES.fases - jaTem);
  const proc = { ...proc0, nome: limpo(proc0.nome) || atual.proc.nome, fases: proc0.fases.filter((f) => f.id || cabem-- > 0).map((f) => ({ ...f, nome: limpo(f.nome) || 'Fase' })) };
  if (!proc.fases.some((f) => !f.saida)) return { erro: 'O processo precisa de pelo menos uma fase.' };
  const fica = new Set(proc.fases.map((f) => f.id).filter(Boolean) as string[]);
  const sai = atual.proc.fases.filter((f) => f.id && !fica.has(f.id));
  const comCard = sai.find((f) => atual.cards[f.id!]);
  if (comCard) return { erro: `A fase “${comCard.nome}” tem ${atual.cards[comCard.id!]} card(s). Mova os cards antes de tirar a fase.` };
  const fila = (fs: FaseRasc[]) => fs.filter((f) => !f.saida).map((f) => f.id ?? '+').join('|');
  const mudouOrdem = sai.length > 0 || fila(proc.fases) !== fila(atual.proc.fases.filter((f) => !f.id || fica.has(f.id))) || proc.fases.some((f) => !f.id);
  const primeiro = nodes.find((n) => n.id === atual.proc.fases[0].id)!;
  const larg = (n?: No) => n?.width ?? n?.measured?.width ?? 300;
  const W = larg(primeiro), H = primeiro.height ?? primeiro.measured?.height ?? 400;
  const x0 = primeiro.position.x, y0 = primeiro.position.y, vao = 90;
  const mudouCor = proc.cor !== atual.proc.cor && CORES_PIPE.includes(proc.cor);
  const base = { pipe: proc.nome, pipeId, ...(primeiro.data.props ? { props: primeiro.data.props } : {}) };
  // Ids das fases novas, e a posição de cada uma quando a ordem muda (cada fase com a sua largura).
  const ids = proc.fases.map((f) => f.id ?? novoId());
  const porNo = new Map(nodes.map((n) => [n.id, n]));
  const principais = proc.fases.map((f, i) => ({ f, i })).filter(({ f }) => !f.saida);
  const ultimaAntes = [...principais].reverse().find(({ f }) => !f.final) ?? principais[0];
  const pos = new Map<string, { x: number; y: number }>();
  let x = x0, xUltima = x0;
  for (const { i } of principais) { pos.set(ids[i], { x, y: y0 }); if (i === ultimaAntes.i) xUltima = x; x += larg(porNo.get(ids[i]) ?? primeiro) + vao; }
  proc.fases.map((f, i) => ({ f, i })).filter(({ f }) => f.saida).forEach(({ i }, k) => pos.set(ids[i], { x: xUltima + k * (W + vao), y: y0 + H + 60 }));

  const tirar = new Set(sai.map((f) => f.id!));
  const porId = new Map(proc.fases.map((f, i) => [ids[i], f]));
  let ns = nodes.filter((n) => !tirar.has(n.id)).map((n) => {
    if (n.type !== 'pipe' || pipeDe(n) !== pipeId) return n;
    const f = porId.get(n.id);
    if (!f) return n;
    // a cor nova vale para as fases da cor do processo; conclusão (verde) e saída (cinza) ficam como estão
    const recolore = mudouCor && (n.data.cor ?? atual.proc.cor) === atual.proc.cor;
    const data: Record<string, unknown> = { ...n.data, pipe: proc.nome, fase: f.nome, ...(recolore ? { cor: proc.cor } : {}) };
    if (f.final) data.final = true; else delete data.final;
    if (f.limite) data.limite = f.limite; else delete data.limite;
    return { ...n, data, ...(mudouOrdem ? { position: pos.get(n.id)! } : {}) };
  });
  const novas: No[] = proc.fases.map((f, i) => ({ f, i })).filter(({ f }) => !f.id).map(({ f, i }) => ({
    id: ids[i], type: 'pipe', dragHandle: '.pipe-hd', position: pos.get(ids[i])!, ...(primeiro.parentId ? { parentId: primeiro.parentId } : {}), width: W, height: f.saida ? DESENHO.saida : H,
    data: { ...base, fase: f.nome, cor: f.saida ? 'cinza' : f.final ? 'verde' : proc.cor, ...(f.final ? { final: true } : {}), ...(f.limite ? { limite: f.limite } : {}) },
  }));
  ns = [...ns, ...novas];

  const nossas = new Set(ids);
  let es = edges.filter((e) => !tirar.has(e.source) && !tirar.has(e.target));
  // Fim alternativo que voltou a ser etapa: a seta tracejada "não seguiu" até ele sai.
  const deixouDeSerSaida = new Set(atual.proc.fases.filter((f) => f.saida && f.id && porId.get(f.id) && !porId.get(f.id)!.saida).map((f) => f.id!));
  es = es.filter((e) => !(deixouDeSerSaida.has(e.target) && nossas.has(e.source) && e.data?.dashed));
  if (mudouOrdem) {
    // Refaz só a fila: saem as setas simples entre vizinhas da fila antiga; atalhos, voltas e setas marcadas ficam.
    const filaAntiga = atual.proc.fases.filter((f) => !f.saida).map((f) => f.id!);
    const vizinhas = new Set(filaAntiga.slice(1).map((id, k) => `${filaAntiga[k]}>${id}`));
    es = es.filter((e) => !(vizinhas.has(`${e.source}>${e.target}`) && !e.data?.processo && !marcada(e)));
    for (let k = 1; k < principais.length; k++) {
      const de = ids[principais[k - 1].i], para = ids[principais[k].i];
      if (!es.some((e) => e.source === de && e.target === para)) es.push({ id: novoId(), source: de, target: para, sourceHandle: 'r', targetHandle: 'l' });
    }
    for (const { i } of proc.fases.map((f, i) => ({ f, i })).filter(({ f }) => f.saida)) {
      if (es.some((e) => e.target === ids[i] && nossas.has(e.source))) continue;
      es.push({ id: novoId(), source: ids[ultimaAntes.i], target: ids[i], sourceHandle: 'b', targetHandle: 't', data: { label: 'NÃO SEGUIU', dashed: true, tag: 'pill' } });
    }
  }
  // Ligações com outros processos: ficam as pedidas, as outras saem.
  const byId = new Map(ns.map((n) => [n.id, n]));
  const quer = ligs.filter((l) => l.fase >= 0 && l.fase < proc.fases.length && l.para !== pipeId && atual.outros.some((o) => o.pipeId === l.para));
  es = es.filter((e) => {
    if (!nossas.has(e.source) || e.data?.processo) return true;
    const alvo = pipeDe(byId.get(e.target));
    if (!alvo || alvo === pipeId) return true;
    return quer.some((l) => ids[l.fase] === e.source && l.para === alvo);
  });
  for (const l of quer) {
    if (es.some((e) => e.source === ids[l.fase] && pipeDe(byId.get(e.target)) === l.para)) continue;
    const comeco = (fasesDoPipe(ns as never, es as never, l.para) as unknown as No[]).find((n) => !es.some((e) => e.target === n.id && e.data?.dashed));
    if (comeco) es.push({ id: novoId(), source: ids[l.fase], target: comeco.id, sourceHandle: 'b', targetHandle: 'l', data: { label: 'CRIA CARD', color: 'verde', tag: 'pill' } });
  }
  return { nodes: ns, edges: es };
}
