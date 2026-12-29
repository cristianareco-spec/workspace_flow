/**
 * Jornada (0.48): papéis nas raias, fases nas colunas, passos nos cartões e as ligações entre eles.
 * Aqui ficam os dados, a limpeza do que chega de fora, as operações de edição (sempre devolvem dado novo) e o texto
 * simples que a pessoa escreve à mão ou a IA devolve. Puro, sem tela. O lugar de cada coisa sai de jornadaDesenho.ts.
 */
import type { ElStyle } from './types';

export const CORES_JORNADA = ['azul', 'laranja', 'verde', 'petroleo', 'roxo', 'rosa', 'ambar', 'cinza'] as const;
export type CorJornada = (typeof CORES_JORNADA)[number];
export const COR_JORNADA_NOME: Record<CorJornada, string> = { azul: 'Azul', laranja: 'Laranja', verde: 'Verde', petroleo: 'Petróleo', roxo: 'Roxo', rosa: 'Rosa', ambar: 'Âmbar', cinza: 'Cinza' };
export type TipoPasso = 'passo' | 'erro' | 'fim';
export type TipoLiga = 'principal' | 'alternativo' | 'erro';
export const LIGA_NOME: Record<TipoLiga, string> = { principal: 'Caminho principal', alternativo: 'Caminho alternativo', erro: 'Recusa ou erro' };

export type Fase = { id: string; t: string; /** Como saber que a fase deu certo. */ certo?: string };
export type Papel = { id: string; t: string; sub?: string; cor?: CorJornada };
/** `nome` = título em negrito; `t` = o texto; `sub` = letra miúda. `col` e `lin` (a partir de 0, dentro da fase e da raia) só quando a pessoa fixou o lugar. */
export type Passo = { id: string; fase: string; papel: string; t: string; nome?: string; sub?: string; tipo?: TipoPasso; col?: number; lin?: number };
export type Liga = { id: string; de: string; para: string; tipo?: TipoLiga; rotulo?: string };
export type JornadaData = {
  titulo: string; sub?: string; fases: Fase[]; papeis: Papel[]; passos: Passo[]; ligas: Liga[];
  /** Nome da linha "Está certo quando" ('' esconde a linha). */ certo?: string;
  legenda?: boolean; /** Cor das fases. */ cor?: CorJornada; /** `false` tira o número da frente do nome das fases. */ numeros?: boolean;
} & ElStyle;
export type ListaJornada = 'fases' | 'papeis' | 'passos' | 'ligas';

export const TETO = { fases: 24, papeis: 16, passos: 200, ligas: 400, lugar: 11 } as const;
export const TAMANHO = { titulo: 160, sub: 240, fase: 60, certo: 240, nomeCerto: 40, papel: 40, papelSub: 60, nome: 60, t: 240, passoSub: 160, rotulo: 40 } as const;
export const CERTO_PADRAO = 'Está certo quando';

type Rec = Record<string, unknown>;
const obj = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? v as Rec : {});
const lista = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && !Array.isArray(x)) as Rec[] : []);
/** Uma linha só, sem controle nem letra de uso interno, no tamanho certo e sem cortar um símbolo ao meio. */
const txt = (v: unknown, max: number): string => {
  // eslint-disable-next-line no-control-regex
  const s = (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '').slice(0, 4000).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\s]+/g, ' ').replace(/[\ue000-\uf8ff\u202a-\u202e\u2066-\u2069]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/ {2,}/g, ' ').trim();
  return s.length <= max ? s : [...s].reduce((a, c) => (a.fim || a.s.length + c.length > max ? { ...a, fim: true } : { s: a.s + c, fim: false }), { s: '', fim: false }).s.trim();
};
const semVazio = <T extends Rec>(o: T): T => { for (const k of Object.keys(o)) if (o[k] === undefined || o[k] === '') delete o[k]; return o; };
const achata = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Id de origem, como chave: só texto ou número, cortado igual nas duas pontas (quem é apontado e quem aponta). */
const chaveId = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 80) : '');
/** Ids limpos e únicos; guarda de qual id de origem cada um veio, para as ligações acharem o passo. */
function ids(pre: string) {
  const usados = new Set<string>(), de = new Map<string, string>(); let n = 0;
  return { de, novo(v: unknown): string {
    const cru = chaveId(v); let id = cru.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    if (!id || usados.has(id)) do id = `${pre}${++n}`; while (usados.has(id));
    usados.add(id); if (cru && !de.has(cru)) de.set(cru, id);
    return id;
  } };
}
const cor = (v: unknown): CorJornada | undefined => (CORES_JORNADA as readonly unknown[]).includes(v) ? v as CorJornada : v === 'amarelo' ? 'ambar' : undefined;
const lugar = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(TETO.lugar, Math.round(v))) : undefined);
const ESTILO: Record<string, (v: unknown) => boolean> = {
  opacity: (v) => typeof v === 'number' && v >= 0 && v <= 100, locked: (v) => typeof v === 'boolean', group: (v) => typeof v === 'string' && v.length <= 80,
  font: (v) => v === 'sans' || v === 'hand' || v === 'mono', edges: (v) => v === 'sharp' || v === 'round',
};

/** Qualquer coisa vira uma jornada válida: nunca lança, corta o que passa do teto e tira ligação sem passo nas duas pontas. */
export function normJornada(v: unknown): JornadaData {
  const d = obj(v), idF = ids('f'), idR = ids('r'), idP = ids('p'), idL = ids('l');
  const fases: Fase[] = lista(d.fases).slice(0, TETO.fases).map((x) => semVazio({ id: idF.novo(x.id), t: txt(x.t, TAMANHO.fase) || 'Fase', certo: txt(x.certo, TAMANHO.certo) }));
  if (!fases.length) fases.push({ id: idF.novo(undefined), t: 'Fase' });
  const papeis: Papel[] = lista(d.papeis).slice(0, TETO.papeis).map((x) => semVazio({ id: idR.novo(x.id), t: txt(x.t, TAMANHO.papel) || 'Papel', sub: txt(x.sub, TAMANHO.papelSub), cor: cor(x.cor) }));
  if (!papeis.length) papeis.push({ id: idR.novo(undefined), t: 'Papel' });
  /** Aceita o id ou o nome (a IA às vezes escreve o nome). */
  const qual = (l: { id: string; t: string }[], de: Map<string, string>, x: unknown) => {
    const s = chaveId(x); return de.get(s) ?? (s && l.find((y) => achata(y.t) === achata(s))?.id) ?? '';
  };
  const passos: Passo[] = lista(d.passos).slice(0, TETO.passos).map((x): Passo => semVazio({
    id: idP.novo(x.id), fase: qual(fases, idF.de, x.fase) || fases[0].id, papel: qual(papeis, idR.de, x.papel) || papeis[0].id, t: txt(x.t, TAMANHO.t) || (txt(x.nome, TAMANHO.nome) ? ' ' : 'Passo'),
    nome: txt(x.nome, TAMANHO.nome), sub: txt(x.sub, TAMANHO.passoSub), tipo: x.tipo === 'erro' || x.tipo === 'fim' ? x.tipo : undefined, col: lugar(x.col), lin: lugar(x.lin),
  })).map((p) => (p.t === ' ' ? { ...p, t: '' } : p));
  const ligas: Liga[] = [], ja = new Set<string>();
  for (const x of lista(d.ligas)) {
    if (ligas.length >= TETO.ligas) break;
    const de = idP.de.get(chaveId(x.de)), para = idP.de.get(chaveId(x.para)); if (!de || !para || de === para) continue;
    const tipo = x.tipo === 'alternativo' || x.tipo === 'erro' ? x.tipo : undefined, rotulo = txt(x.rotulo, TAMANHO.rotulo), ch = `${de} ${para} ${tipo ?? ''} ${rotulo}`;
    if (ja.has(ch)) continue; ja.add(ch);
    ligas.push(semVazio({ id: idL.novo(x.id), de, para, tipo, rotulo }));
  }
  const out: JornadaData = { titulo: txt(d.titulo, TAMANHO.titulo), fases, papeis, passos, ligas };
  const sub = txt(d.sub, TAMANHO.sub), c = cor(d.cor); if (sub) out.sub = sub; if (c) out.cor = c;
  if (typeof d.certo === 'string') out.certo = txt(d.certo, TAMANHO.nomeCerto);
  if (typeof d.legenda === 'boolean') out.legenda = d.legenda;
  if (d.numeros === false) out.numeros = false;
  for (const [k, ok] of Object.entries(ESTILO)) if (d[k] !== undefined && ok(d[k])) (out as Rec)[k] = d[k];
  return out;
}

/** O que a jornada nova traz no quadro: pequena, para a pessoa trocar os textos. */
export const JORNADA_PADRAO: JornadaData = {
  titulo: 'Jornada do pedido',
  fases: [{ id: 'f1', t: 'Receber', certo: 'O pedido tem item, endereço e contato.' }, { id: 'f2', t: 'Preparar', certo: 'A caixa está fechada e conferida.' }, { id: 'f3', t: 'Entregar', certo: 'O cliente confirmou que recebeu.' }],
  papeis: [{ id: 'r1', t: 'Atendimento', cor: 'azul' }, { id: 'r2', t: 'Estoque', cor: 'laranja' }, { id: 'r3', t: 'Entrega', cor: 'verde' }],
  passos: [
    { id: 'p1', fase: 'f1', papel: 'r1', t: 'Anota o pedido e confere os dados' }, { id: 'p2', fase: 'f2', papel: 'r2', t: 'Separa os itens e fecha a caixa' },
    { id: 'p3', fase: 'f2', papel: 'r2', t: 'Item em falta: avisa o atendimento', tipo: 'erro' }, { id: 'p4', fase: 'f3', papel: 'r3', t: 'Leva o pedido até o cliente' }, { id: 'p5', fase: 'f3', papel: 'r3', t: 'Pedido entregue', tipo: 'fim' },
  ],
  ligas: [{ id: 'l1', de: 'p1', para: 'p2' }, { id: 'l2', de: 'p2', para: 'p3', tipo: 'erro', rotulo: 'não tem' }, { id: 'l3', de: 'p2', para: 'p4' }, { id: 'l4', de: 'p4', para: 'p5' }],
};

/* ---------- edição: cada operação devolve uma jornada nova ---------- */

const livre = (l: { id: string }[], pre: string) => { const u = new Set(l.map((x) => x.id)); let n = l.length + 1; while (u.has(`${pre}${n}`)) n++; return `${pre}${n}`; };
const PRE: Record<ListaJornada, string> = { fases: 'f', papeis: 'r', passos: 'p', ligas: 'l' };
/** `id` vazio quando não coube (teto) ou quando faltou uma ponta. */
export type Acrescentado = { dados: JornadaData; id: string };
const comNovo = (d: JornadaData, l: ListaJornada, x: Rec, em?: number): Acrescentado => {
  if (d[l].length >= TETO[l]) return { dados: d, id: '' };
  const id = livre(d[l], PRE[l]), nova = [...d[l]] as Rec[]; nova.splice(em ?? nova.length, 0, { ...x, id });
  const dados = normJornada({ ...d, [l]: nova }); return { dados, id: (dados[l] as { id: string }[]).some((y) => y.id === id) ? id : '' };
};
/** Fase nova depois de `depoisDe` (sem isso, no fim). */
export const acrescentarFase = (d: JornadaData, t = 'Nova fase', depoisDe?: string): Acrescentado => comNovo(d, 'fases', { t }, depois(d.fases, depoisDe));
export const acrescentarPapel = (d: JornadaData, t = 'Novo papel', depoisDe?: string): Acrescentado => {
  const usadas = new Set(d.papeis.map((p, i) => corDoPapel(p, i))); return comNovo(d, 'papeis', { t, cor: CORES_JORNADA.find((c) => !usadas.has(c)) ?? CORES_JORNADA[d.papeis.length % CORES_JORNADA.length] }, depois(d.papeis, depoisDe));
};
const depois = (l: { id: string }[], id?: string) => { const i = id ? l.findIndex((x) => x.id === id) : -1; return i < 0 ? undefined : i + 1; };
/** Passo novo. Com `de`, já nasce ligado a esse passo. */
export function acrescentarPasso(d: JornadaData, novo: Partial<Omit<Passo, 'id'>>, de?: string, tipo?: TipoLiga): Acrescentado {
  const p = d.passos.find((x) => x.id === de), r = comNovo(d, 'passos', { fase: p?.fase, papel: p?.papel, t: 'Novo passo', ...novo }, depois(d.passos, de));
  return r.id && p ? { dados: ligar(r.dados, p.id, r.id, tipo).dados, id: r.id } : r;
}
/** Liga dois passos. Se já há ligação entre eles nessa direção, ela é a que muda. */
export function ligar(d: JornadaData, de: string, para: string, tipo?: TipoLiga, rotulo?: string): Acrescentado {
  const tem = d.ligas.find((l) => l.de === de && l.para === para), ha = (id: string) => d.passos.some((p) => p.id === id);
  if (tem) return { dados: editar(d, 'ligas', tem.id, { ...(tipo ? { tipo } : {}), ...(rotulo !== undefined ? { rotulo } : {}) }), id: tem.id };
  return de === para || !ha(de) || !ha(para) ? { dados: d, id: '' } : comNovo(d, 'ligas', { de, para, tipo, rotulo });
}
/** Põe um passo no meio de uma ligação que já existe; o rótulo fica no primeiro trecho. */
export function inserirNaLiga(d: JornadaData, liga: string, novo: Partial<Omit<Passo, 'id'>> = {}): Acrescentado {
  const l = d.ligas.find((x) => x.id === liga), de = d.passos.find((p) => p.id === l?.de); if (!l || !de || d.ligas.length >= TETO.ligas) return { dados: d, id: '' };
  const r = comNovo(d, 'passos', { fase: de.fase, papel: de.papel, t: 'Novo passo', ...novo }, depois(d.passos, de.id)); if (!r.id) return r;
  return { dados: ligar(normJornada({ ...r.dados, ligas: r.dados.ligas.map((x) => (x.id === liga ? { ...x, para: r.id } : x)) }), r.id, l.para, l.tipo === 'erro' ? undefined : l.tipo).dados, id: r.id };
}
type Mudanca = { fases: Partial<Fase>; papeis: Partial<Papel>; passos: Partial<Passo>; ligas: Partial<Liga> };
/** Muda campos de uma fase, papel, passo ou ligação (renomear, trocar tipo, cor, rótulo). `undefined` ou '' tira o campo. */
export function editar<L extends ListaJornada>(d: JornadaData, l: L, id: string, muda: Mudanca[L]): JornadaData {
  return normJornada({ ...d, [l]: (d[l] as Rec[]).map((x) => (x.id === id ? { ...x, ...muda, id } : x)) });
}
/** Leva o passo para outra fase ou raia. Com `col`/`lin`, o lugar fica fixado (e quem estava fixado ali é solto); sem, o motor decide. */
export function moverPasso(d: JornadaData, id: string, para: { fase?: string; papel?: string; col?: number; lin?: number }): JornadaData {
  const p = d.passos.find((x) => x.id === id); if (!p) return d;
  const fase = para.fase ?? p.fase, papel = para.papel ?? p.papel, { col, lin } = para;
  return normJornada({ ...d, passos: d.passos.map((x) => (x.id === id ? { ...x, fase, papel, col, lin }
    : col !== undefined && x.fase === fase && x.papel === papel && x.col === col && (x.lin ?? 0) === (lin ?? 0) ? { ...x, col: undefined, lin: undefined } : x)) });
}
/** Solta o lugar fixado de um passo, ou de todos: volta a valer a arrumação do motor. */
export const soltarLugar = (d: JornadaData, id?: string): JornadaData => normJornada({ ...d, passos: d.passos.map((x) => (id && x.id !== id ? x : { ...x, col: undefined, lin: undefined })) });
/** Muda a ordem de uma fase, papel, passo ou ligação. */
export function reordenar(d: JornadaData, l: ListaJornada, id: string, para: number): JornadaData {
  const nova = [...d[l]] as { id: string }[], i = nova.findIndex((x) => x.id === id); if (i < 0) return d;
  const [x] = nova.splice(i, 1); nova.splice(Math.max(0, Math.min(nova.length, Math.round(para))), 0, x); return normJornada({ ...d, [l]: nova });
}
/**
 * Tira uma parte. Fase ou papel que sai passa os passos para o vizinho (e o último não sai). Passo do meio de um caminho,
 * com uma entrada e uma saída, deixa as duas pontas ligadas.
 */
export function tirar(d: JornadaData, l: ListaJornada, id: string): JornadaData {
  const i = d[l].findIndex((x) => x.id === id); if (i < 0) return d;
  const sem = (d[l] as { id: string }[]).filter((x) => x.id !== id);
  if (l === 'fases' || l === 'papeis') {
    if (!sem.length) return d;
    const k = l === 'fases' ? 'fase' : 'papel', viz = d[l][i ? i - 1 : 1].id;
    return normJornada({ ...d, [l]: sem, passos: d.passos.map((p) => (p[k] === id ? { ...p, [k]: viz, col: undefined, lin: undefined } : p)) });
  }
  if (l === 'passos') {
    const e = d.ligas.filter((x) => x.para === id), s = d.ligas.filter((x) => x.de === id);
    const ponte = e.length === 1 && s.length === 1 && e[0].de !== s[0].para && !d.ligas.some((x) => x.de === e[0].de && x.para === s[0].para) ? { ...e[0], para: s[0].para, rotulo: e[0].rotulo ?? s[0].rotulo } : null;
    return normJornada({ ...d, passos: sem, ligas: d.ligas.flatMap((x) => (ponte && x === e[0] ? [ponte] : x.de === id || x.para === id ? [] : [x])) });
  }
  return normJornada({ ...d, ligas: sem });
}
export const corDoPapel = (p: Papel | undefined, i: number): CorJornada => p?.cor ?? CORES_JORNADA[i % CORES_JORNADA.length];

/* ---------- texto simples, ida e volta ---------- */

/** O formato, para a tela explicar e para a IA seguir. */
export const FORMATO_JORNADA = `# Título da jornada
Subtítulo: uma linha de contexto (opcional)
Papéis:
- Atendente (loja) {azul}
- Sistema (integração) {petroleo}

## Receber o pedido
Certo: O pedido tem nome e contato.
- a1 [Atendente] *Confere* Olha se o item existe // Tela de pedidos
- a2 [Atendente] (erro) Item não existe: avisa o cliente

## Entregar
- s1 [Sistema] (fim) Pedido entregue

Ligações:
a1 -> s1: tem o item
a1 x> a2: não tem`;
export const REGRAS_JORNADA = 'Cada "##" é uma fase, na ordem. Cada passo é uma linha "- código [Papel] texto". *Nome* no começo é o título do cartão e o que vem depois de " // " é a letra miúda. (erro) marca uma recusa ou problema e (fim) marca o fim da jornada. Nas ligações, "->" é o caminho principal, "~>" é o alternativo e "x>" é recusa ou erro; depois de ": " vai um rótulo curto. Cores: ' + CORES_JORNADA.join(', ') + '.';

const SETA: Record<TipoLiga, string> = { principal: '->', alternativo: '~>', erro: 'x>' };
/** A barra invertida guarda o que se confundiria com a marcação. */
const esc = (s: string, r: RegExp) => s.replace(/\\/g, '\\\\').replace(r, '\\$&').replace(/```/g, '\\`\\`\\`');
const guarda = (s: string) => s.replace(/\\([\x21-\x7e])/g, (_, c: string) => String.fromCharCode(0xe000 + c.charCodeAt(0))), solta = (s: string) => s.replace(/[\ue000-\ue0ff]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xe000)).trim();

export function textoDaJornada(d: JornadaData): string {
  const nomes = d.papeis.map((p) => achata(p.t)), out: string[] = [`# ${esc(d.titulo, /(?!)/)}`];
  const ref = (id: string) => { const i = Math.max(0, d.papeis.findIndex((p) => p.id === id)); return nomes.indexOf(nomes[i]) !== nomes.lastIndexOf(nomes[i]) ? `#${i + 1}` : esc(d.papeis[i].t, /[\]]|^#/g); };
  if (d.sub) out.push(`Subtítulo: ${esc(d.sub, /(?!)/)}`);
  if (d.cor) out.push(`Cor das fases: ${d.cor}`);
  if (d.certo !== undefined) out.push(`Nome da linha do certo: ${esc(d.certo, /(?!)/)}`);
  if (d.legenda !== undefined) out.push(`Legenda: ${d.legenda ? 'sim' : 'não'}`);
  if (d.numeros === false) out.push('Números: não');
  out.push('Papéis:', ...d.papeis.map((p) => `- ${esc(p.t, /[({]/g)}${p.sub ? ` (${esc(p.sub, /[(){]/g)})` : ''}${p.cor ? ` {${p.cor}}` : ''}`));
  for (const f of d.fases) {
    out.push('', `## ${esc(f.t, /^\d/)}`); if (f.certo) out.push(`Certo: ${esc(f.certo, /(?!)/)}`);
    for (const p of d.passos) if (p.fase === f.id) {
      const fixo = p.col !== undefined || p.lin !== undefined ? `@${p.col === undefined ? '' : p.col + 1},${p.lin === undefined ? '' : p.lin + 1} ` : '';
      out.push(`- ${p.id} [${ref(p.papel)}] ${p.tipo ? `(${p.tipo}) ` : ''}${fixo}${p.nome ? `*${esc(p.nome, /\*/g)}* ` : ''}${esc(p.t, /^[*(@:]|(?<=^|\s)\/\/(?=\s|$)/g)}${p.sub ? ` // ${esc(p.sub, /(?!)/)}` : ''}`.trimEnd());
    }
  }
  out.push('', d.ligas.length ? 'Ligações:' : 'Ligações: nenhuma', ...d.ligas.map((l) => `${l.de} ${SETA[l.tipo ?? 'principal']} ${l.para}${l.rotulo ? `: ${esc(l.rotulo, /(?!)/)}` : ''}`));
  return out.join('\n');
}

/** "Nome (sub) {cor}", já sem o marcador. Por busca de letra, não por regex: linha comprida e malfeita não trava a tela. */
function lerPapel(s: string): { t: string; sub: string; cor: string } | null {
  const i = s.search(/[({]/), fora = { t: i < 0 ? s : s.slice(0, i), sub: '', cor: '' }; let r = i < 0 ? '' : s.slice(i);
  for (const [k, abre, fecha] of [['sub', '(', ')'], ['cor', '{', '}']] as const) if (r.startsWith(abre)) { const j = r.indexOf(fecha); if (j < 0) return null; fora[k] = r.slice(1, j); r = r.slice(j + 1).trim(); }
  return r ? null : fora;
}
/** Uma ligação escrita; os códigos ainda são o que a pessoa escreveu. */
const LIGA = /^(.*?)\s*(--?>|=>|→|~~?>|-\.->|[x×]>)\s*(.+?)(?:\s*:\s+(.*)|:)?$/i;
export type Lido = { dados: JornadaData; /** O que não deu para entender, com o número da linha. Vazio: leu tudo. */ avisos: string[] };
/**
 * Lê o texto simples (ou a jornada em JSON, solta ou dentro de ```). Com `antes`, a fase, o papel e a ligação que já existiam
 * ficam com o mesmo id. Nunca lança: linha estranha vira aviso.
 */
export function lerTexto(texto: string, antes?: JornadaData): Lido {
  const avisos: string[] = [], bruto = String(texto ?? '').slice(0, 200_000), abre = bruto.indexOf('```'), linha = abre < 0 ? -1 : bruto.indexOf('\n', abre), fecha = linha < 0 ? -1 : bruto.indexOf('```', linha), corpo = (fecha < 0 ? bruto : bruto.slice(linha + 1, fecha)).trim();
  if (corpo.startsWith('{')) try { return { dados: normJornada(JSON.parse(corpo)), avisos }; } catch { avisos.push('O texto parece JSON, mas está incompleto.'); }
  const d = { titulo: '', fases: [] as Rec[], papeis: [] as Rec[], passos: [] as Rec[], ligas: [] as Rec[] } as Rec & { fases: Rec[]; papeis: Rec[]; passos: Rec[]; ligas: Rec[] };
  const pend: { l: number; de: string; seta: string; para: string; rotulo: string }[] = []; let parte: 'topo' | 'papeis' | 'fase' | 'ligas' = 'topo', ultimo = '', nenhuma = false;
  /** Passou do teto: a lista guarda só um a mais, para o aviso, e o resto não pesa. */
  const cheia = (l: ListaJornada) => d[l].length > TETO[l];
  const usados = new Set<string>(), papel = (nome: string): string => {
    const s = solta(nome), k = /^#(\d+)$/.exec(nome.trim()), p = k ? d.papeis[Number(k[1]) - 1] : d.papeis.find((x) => achata(String(x.t)) === achata(s));
    if (p) return String(p.id); if (cheia('papeis')) return String(d.papeis.at(-1)!.id);
    const id = `r${d.papeis.length + 1}`; d.papeis.push({ id, t: s || 'Papel' }); return id;
  };
  corpo.split(/\r?\n/).forEach((cru, i) => {
    const l = guarda(cru.replace(/\s+/g, ' ')).trim().slice(0, 4000), n = i + 1; let m: RegExpExecArray | null; if (!l) return;
    if ((m = /^#(?!#)\s*(.*)$/.exec(l))) { d.titulo = solta(m[1]); return; }
    if ((m = /^#{2,}\s*(.*)$/.exec(l)) || (m = /^fase\s*\d*\s*[:.·-]\s*(.*)$/i.exec(l))) { if (!cheia('fases')) d.fases.push({ id: `f${d.fases.length + 1}`, t: solta(m[1].replace(/^\d+\s*[·.):-]\s+/, '')) }); parte = 'fase'; ultimo = ''; return; }
    if (/^pap[ée]is\s*:?$/i.test(l)) { parte = 'papeis'; return; }
    if ((m = /^liga(?:ções|coes)\s*:?\s*(nenhuma)?\.?$/i.exec(l))) { parte = 'ligas'; if (m[1]) nenhuma = true; return; }
    if (parte === 'ligas' || parte === 'fase' && /^[-*•]?\s*(?:->|~>|x>|→)/.test(l)) {
      const s = l.replace(/^[-*•]\s+/, ''); if ((m = LIGA.exec(s)) && (m[1] || ultimo)) pend.push({ l: n, de: m[1] || ultimo, seta: m[2], para: m[3], rotulo: m[4] ?? '' }); else avisos.push(`Linha ${n}: não entendi a ligação.`); return;
    }
    if (parte === 'papeis' && /^[-*•]/.test(l)) { const p = lerPapel(l.slice(1).trim()); if (p) { if (!cheia('papeis')) d.papeis.push({ id: `r${d.papeis.length + 1}`, t: solta(p.t), sub: solta(p.sub), cor: solta(p.cor) }); return; } }
    if ((m = /^(subt[íi]tulo|t[íi]tulo|cor das fases|nome da linha do certo|legenda|n[úu]meros|(?:est[áa] )?certo(?: quando)?)\s*:\s*(.*)$/i.exec(l))) {
      const k = achata(m[1]), v = solta(m[2]);
      if (k === 'titulo') d.titulo = v; else if (k === 'subtitulo') d.sub = v; else if (k === 'cor das fases') d.cor = v; else if (k === 'nome da linha do certo') d.certo = v;
      else if (k === 'legenda') d.legenda = !/^n/i.test(v); else if (k === 'numeros') d.numeros = !/^n/i.test(v);
      else if (d.fases.length) d.fases[d.fases.length - 1].certo = v; else avisos.push(`Linha ${n}: "Certo" vem dentro de uma fase.`);
      return;
    }
    if ((m = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l)) && parte !== 'topo') {
      if (!d.fases.length) d.fases.push({ id: 'f1', t: 'Fase' });
      let s = m[1], id = '', quem = ''; const p: Rec = {};
      if ((m = /^([\w-]{1,40})\s*[.:]?\s+(?=\[)/.exec(s)) || (m = /^()(?=\[)/.exec(s))) { id = m[1]; s = s.slice(m[0].length); }
      if ((m = /^\[([^\]]*)\]\s*/.exec(s))) { quem = papel(m[1]); s = s.slice(m[0].length); }
      else if ((m = /^([^:]{1,40}):\s+/.exec(s)) && d.papeis.some((x) => achata(String(x.t)) === achata(solta(m![1])))) { quem = papel(m[1]); s = s.slice(m[0].length); }
      else quem = String(d.passos.at(-1)?.papel ?? d.papeis[0]?.id ?? papel('Papel'));
      if ((m = /^\((erro|fim|passo)\)\s*/i.exec(s))) { p.tipo = m[1].toLowerCase(); s = s.slice(m[0].length); }
      if ((m = /^@(\d*),(\d*)(?:\s+|$)/.exec(s))) { if (m[1]) p.col = Number(m[1]) - 1; if (m[2]) p.lin = Number(m[2]) - 1; s = s.slice(m[0].length); }
      if ((m = /^\*{1,2}([^*]+)\*{1,2}\s*:?\s*/.exec(s))) { p.nome = solta(m[1]); s = s.slice(m[0].length); }
      const k = s.search(/(?:^|\s)\/\/(?:\s|$)/); if (k >= 0) { p.sub = solta(s.slice(k).replace(/^\s*\/\//, '')); s = s.slice(0, k); }
      if (id && usados.has(id)) { avisos.push(`Linha ${n}: o código ${id} já é de outro passo.`); id = ''; }
      if (!id) { let q = Math.max(d.passos.length, cheia('passos') ? usados.size : 0) + 1; while (usados.has(`p${q}`)) q++; id = `p${q}`; }
      usados.add(id); ultimo = id; if (!cheia('passos')) d.passos.push({ ...p, id, fase: d.fases.at(-1)!.id, papel: quem, t: solta(s) }); return;
    }
    if (parte === 'topo' && !d.titulo) { d.titulo = solta(l); return; }
    avisos.push(`Linha ${n}: não entendi "${solta(l).slice(0, 40)}".`);
  });
  const porNome = new Map<string, string>(); for (const p of d.passos) for (const k of [p.nome, p.t]) { const c = achata(String(k ?? '')); if (!porNome.has(c)) porNome.set(c, String(p.id)); }
  const acha = (s: string) => { const t = solta(s).replace(/^\[|\]$/g, ''); return usados.has(t) ? t : porNome.get(achata(t)) ?? ''; };
  for (const x of pend) {
    if (cheia('ligas')) break;
    const de = acha(x.de), para = acha(x.para); if (!de || !para) { avisos.push(`Linha ${x.l}: não achei o passo "${solta(de ? x.para : x.de).slice(0, 40)}".`); continue; }
    d.ligas.push({ id: `l${d.ligas.length + 1}`, de, para, tipo: /^[x×]/i.test(x.seta) ? 'erro' : /^(?:~|-\.)/.test(x.seta) ? 'alternativo' : undefined, rotulo: solta(x.rotulo) });
  }
  // Sem nenhuma ligação escrita, os passos seguem na ordem do texto.
  if (!pend.length && !nenhuma) d.passos.forEach((p, i) => { const a = d.passos[i - 1]; if (a) d.ligas.push({ id: `l${i}`, de: a.id, para: p.id, tipo: p.tipo === 'erro' ? 'erro' : undefined }); });
  for (const [l, nome] of [['fases', 'fases'], ['papeis', 'papéis'], ['passos', 'passos'], ['ligas', 'ligações']] as const) if (d[l].length > TETO[l]) avisos.push(`São até ${TETO[l]} ${nome}; o resto ficou de fora.`);
  return { dados: normJornada(antes ? comIds(d, antes) : d), avisos };
}
/** Devolve à fase, ao papel e à ligação o id e o estilo que tinham antes, pelo nome ou pelas pontas. */
function comIds(d: { fases: Rec[]; papeis: Rec[]; passos: Rec[]; ligas: Rec[] }, a: JornadaData): Rec {
  const troca = (l: Rec[], velhos: Rec[], chave: (x: Rec) => string, pre: string) => {
    const sobra = [...velhos], ja = new Set(velhos.map((x) => String(x.id))), m = new Map<string, string>(); let n = 0;
    for (const x of l) { const i = sobra.findIndex((y) => chave(y) === chave(x)); if (i >= 0) m.set(String(x.id), String(sobra.splice(i, 1)[0].id)); }
    for (const x of l) if (!m.has(String(x.id))) { do n++; while (ja.has(`${pre}${n}`)); m.set(String(x.id), `${pre}${n}`); }
    return m;
  };
  const nome = (x: Rec) => achata(String(x.t)), f = troca(d.fases, a.fases, nome, 'f'), r = troca(d.papeis, a.papeis, nome, 'r'), g = troca(d.ligas, a.ligas, (x) => `${x.de} ${x.para}`, 'l');
  const estilo = Object.fromEntries(Object.keys(ESTILO).filter((k) => k in a).map((k) => [k, (a as Rec)[k]]));
  return { ...estilo, ...d, fases: d.fases.map((x) => ({ ...x, id: f.get(String(x.id)) })), papeis: d.papeis.map((x) => ({ ...x, id: r.get(String(x.id)) })),
    passos: d.passos.map((x) => ({ ...x, fase: f.get(String(x.fase)), papel: r.get(String(x.papel)) })), ligas: d.ligas.map((x) => ({ ...x, id: g.get(String(x.id)) })) };
}
