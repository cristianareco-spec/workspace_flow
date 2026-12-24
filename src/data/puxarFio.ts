/**
 * Puxar o fio (0.43): num quadro com elementos ligados, de onde vem e aonde leva cada um, o caminho de um até outro e a
 * história contada passo a passo. Só regras (sem React): quem desenha é screens/canvas/fio/, quem exporta é quadroHtml.ts.
 *
 * A ideia de explorar e narrar um diagrama veio do archify (ver THIRD_PARTY_NOTICES.md); o código e o desenho são do trama.
 */
type NoBase = { id: string; hidden?: boolean; data?: unknown };
type LigBase = { id: string; source: string; target: string; hidden?: boolean; data?: unknown };

/** Um pedaço do caminho. O fio corre de `de` para `para`; `volta`: a ligação foi desenhada no sentido contrário. */
export type Fio = { lig: string; de: string; para: string; rotulo: string; volta?: boolean };
export type Grafo = { ordem: string[]; sai: Map<string, Fio[]>; vem: Map<string, Fio[]> };

const contra = (f: Fio): Fio => ({ lig: f.lig, de: f.para, para: f.de, rotulo: f.rotulo, ...(f.volta ? {} : { volta: true }) });

/** O que está escondido (ramo recolhido) ou em rascunho não entra: a pessoa não está vendo. */
export function montarGrafo(nodes: readonly NoBase[], edges: readonly LigBase[]): Grafo {
  const ordem = nodes.filter((n) => !n.hidden && !(n.data as { draft?: boolean } | undefined)?.draft).map((n) => n.id);
  const sai = new Map<string, Fio[]>(ordem.map((id) => [id, []])), vem = new Map<string, Fio[]>(ordem.map((id) => [id, []]));
  const por = (f: Fio) => { sai.get(f.de)!.push(f); vem.get(f.para)!.push(f); };
  for (const e of edges) {
    const d = (e.data ?? {}) as { label?: unknown; arrows?: string; draft?: boolean };
    if (e.hidden || d.draft || e.source === e.target || !sai.has(e.source) || !sai.has(e.target)) continue;
    const f: Fio = { lig: e.id, de: e.source, para: e.target, rotulo: String(d.label ?? '').trim() };
    por(f);
    // Sem seta continua valendo de quem saiu: é a mesma regra de recolher um ramo.
    if (d.arrows === 'both') por(contra(f));
  }
  return { ordem, sai, vem };
}

/* ---------- De onde vem, aonde leva ---------- */
export type Lado = 'vem' | 'vai' | 'dois';
export type Alcance = {
  /** Cada elemento alcançado e a quantos passos está. Ele mesmo está a 0. */ nos: Map<string, number>;
  fios: (Fio & { /** Em que passo este fio aparece. */ salto: number })[];
  quantos: number; saltos: number; /** O caminho dá a volta e chega nele de novo. */ volta: boolean;
};
function umLado(g: Grafo, id: string, lado: 'vem' | 'vai'): Alcance {
  const nos = new Map<string, number>(), fios: Alcance['fios'] = [], ja = new Set<string>();
  let volta = false, saltos = 0;
  if (!g.sai.has(id)) return { nos, fios, quantos: 0, saltos, volta };
  nos.set(id, 0);
  for (let fila = [id], salto = 1; fila.length; salto++) {
    const prox: string[] = [];
    for (const x of fila) for (const f0 of (lado === 'vai' ? g.sai : g.vem).get(x)!) {
      // Seta nas duas pontas é um fio só: ir e voltar por ela não é dar a volta.
      if (ja.has(f0.lig)) continue;
      const f = lado === 'vai' ? f0 : contra(f0);
      ja.add(f.lig); fios.push({ ...f, salto });
      if (f.para === id) volta = true;
      if (nos.has(f.para)) continue;
      nos.set(f.para, salto); saltos = salto; prox.push(f.para);
    }
    fila = prox;
  }
  return { nos, fios, quantos: nos.size - 1, saltos, volta };
}
export function alcance(g: Grafo, id: string, lado: Lado): Alcance {
  if (lado !== 'dois') return umLado(g, id, lado);
  const a = umLado(g, id, 'vem'), b = umLado(g, id, 'vai'), nos = new Map(a.nos), ja = new Set(a.fios.map((f) => f.lig));
  for (const [k, v] of b.nos) nos.set(k, Math.min(v, nos.get(k) ?? v));
  const fios = [...a.fios, ...b.fios.filter((f) => !ja.has(f.lig))].sort((x, y) => x.salto - y.salto);
  return { nos, fios, quantos: Math.max(0, nos.size - 1), saltos: Math.max(a.saltos, b.saltos), volta: a.volta };
}
/** Quem está ligado direto nele, com o que está escrito na ligação. */
export function vizinhos(g: Grafo, id: string) {
  const l = (fios: Fio[] | undefined, ponta: 'de' | 'para') => { const m = new Map<string, string>(); for (const f of fios ?? []) if (!m.get(f[ponta])) m.set(f[ponta], f.rotulo); return [...m].map(([x, rotulo]) => ({ id: x, rotulo })); };
  return { vem: l(g.vem.get(id), 'de'), vai: l(g.sai.get(id), 'para') };
}

/* ---------- O caminho até outro ---------- */
export type Rota = { nos: string[]; fios: Fio[]; /** De um não se chega ao outro, mas do outro se chega a este: o caminho vem na ordem que existe. */ inverso?: boolean };
/** O caminho com menos passos, seguindo as setas. */
function ida(g: Grafo, a: string, b: string): Rota | null {
  if (a === b || !g.sai.has(a) || !g.sai.has(b)) return null;
  const por = new Map<string, Fio | null>([[a, null]]);
  for (let fila = [a]; fila.length && !por.has(b);) {
    const prox: string[] = [];
    for (const x of fila) for (const f of g.sai.get(x)!) if (!por.has(f.para)) { por.set(f.para, f); prox.push(f.para); }
    fila = prox;
  }
  if (!por.has(b)) return null;
  const fios: Fio[] = [];
  for (let f = por.get(b); f; f = por.get(f.de)) fios.unshift(f);
  return { nos: [a, ...fios.map((f) => f.para)], fios };
}
export function rota(g: Grafo, a: string, b: string): Rota | null {
  const r = ida(g, a, b); if (r) return r;
  const v = ida(g, b, a); return v && { ...v, inverso: true };
}

/* ---------- Em palavras ---------- */
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** "A, B, C e mais 2". Nunca "e mais 1": o nome dele ocupa o mesmo lugar. */
export function juntaNomes(l: string[], max = 3): string {
  if (l.length > max + 1) return `${l.slice(0, max).join(', ')} e mais ${l.length - max}`;
  return l.length < 2 ? l[0] ?? '' : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`;
}
export function fraseDoAlcance(nome: string, lado: Lado, a: Alcance): string {
  const q = plural(a.quantos, 'elemento', 'elementos'), volta = a.volta ? ` O caminho dá a volta e chega em ${nome} de novo.` : '';
  if (lado === 'dois') return a.quantos ? `${q} no mesmo fio de ${nome}, contando o que vem antes e o que vem depois.${volta}` : `Nada se liga a ${nome}. Faça uma ligação para ter um fio para puxar.`;
  if (!a.quantos) return lado === 'vai' ? `Nada sai de ${nome}. O fio termina aqui.` : `Nada chega em ${nome}. O fio começa aqui.`;
  if (lado === 'vai') return (a.saltos === 1 ? `${nome} leva direto a ${q}.` : `${nome} leva a ${q}. O mais longe está a ${a.saltos} passos.`) + volta;
  const chega = a.quantos === 1 ? 'chega' : 'chegam';
  return (a.saltos === 1 ? `${q} ${chega} direto em ${nome}.` : `${q} ${chega} em ${nome}. O mais longe está a ${a.saltos} passos.`) + volta;
}
/** `a` e `b` são os que a pessoa escolheu, na ordem em que escolheu. Quem mostra já diz de onde a onde no título. */
export function fraseDaRota(r: Rota | null, a: string, b: string, nome: (id: string) => string): string {
  if (!r) return `Nada liga ${nome(a)} a ${nome(b)}. São fios separados.`;
  const n = r.fios.length, meio = juntaNomes(r.nos.slice(1, -1).map(nome));
  if (r.inverso) return `De ${nome(a)} não se chega a ${nome(b)}. O fio vai ao contrário: de ${nome(b)} a ${nome(a)} ${n === 1 ? 'é um passo só' : `são ${n} passos`}.`;
  return n === 1 ? `${nome(a)} leva direto a ${nome(b)}.` : `São ${n} passos, passando por ${meio}.`;
}

/* ---------- A história ---------- */
export type PassoHistoria = { id: string; /** O elemento que este passo mostra. */ alvo: string; /** Sem título, vale o nome do elemento. */ titulo: string; texto: string };
export type Historia = { id: string; nome: string; passos: PassoHistoria[] };
export const MAX_PASSOS = 40;
/** Mais que isto, ninguém ouve até o fim: a sugestão fica com os elementos mais ligados. */
const SUGERE = 12;
export const novoId = () => Math.random().toString(36).slice(2, 10);

/** Quantos passos ainda há pela frente de cada um, sem recursão (quadro grande) e sem se perder em círculo. */
function profundidade(sai: Map<string, string[]>): Map<string, number> {
  const p = new Map<string, number>(), aberto = new Set<string>();
  for (const raiz of sai.keys()) for (const pilha = [raiz]; pilha.length;) {
    const x = pilha[pilha.length - 1];
    if (p.has(x)) { pilha.pop(); continue; }
    const falta = aberto.has(x) ? [] : sai.get(x)!.filter((y) => !p.has(y) && !aberto.has(y));
    aberto.add(x);
    if (falta.length) { pilha.push(...falta); continue; }
    p.set(x, sai.get(x)!.reduce((m, y) => Math.max(m, (p.get(y) ?? -1) + 1), 0)); pilha.pop();
  }
  return p;
}
/** Uma ordem para contar: começa em quem não recebe nada, segue o fio mais comprido e só fala de um elemento depois de todos os que chegam nele. */
export function roteiroSugerido(g: Grafo, so?: ReadonlySet<string>, max = SUGERE, /** este não sai no corte */ sempre?: string): string[] {
  const vale = (id: string) => !so || so.has(id), sai = new Map<string, string[]>(), entra = new Map<string, number>(), grau = new Map<string, number>();
  for (const id of g.ordem) if (vale(id)) sai.set(id, [...new Set(g.sai.get(id)!.filter((f) => vale(f.para)).map((f) => f.para))]);
  for (const [id, l] of sai) for (const y of l) { entra.set(y, (entra.get(y) ?? 0) + 1); grau.set(id, (grau.get(id) ?? 0) + 1); grau.set(y, (grau.get(y) ?? 0) + 1); }
  const longe = profundidade(sai), compridos = (l: string[]) => [...l].sort((a, b) => longe.get(b)! - longe.get(a)!);
  const ligados = [...sai.keys()].filter((id) => grau.has(id)), visto = new Set<string>();
  const falta = new Map(entra), anda = (raiz: string) => { for (const pilha = [raiz]; pilha.length;) {
    const x = pilha.pop()!; if (visto.has(x)) continue;
    visto.add(x);
    for (const y of sai.get(x)!) falta.set(y, falta.get(y)! - 1);
    pilha.push(...compridos(sai.get(x)!.filter((y) => falta.get(y) === 0)).reverse());
  } };
  for (const id of compridos(ligados.filter((x) => !entra.has(x)))) anda(id);
  // Quem sobra está num círculo, ou depois dele: entra por onde o fio já chegou; sem isso, por qualquer um.
  for (let resto = ligados.filter((id) => !visto.has(id)); resto.length; resto = resto.filter((id) => !visto.has(id))) anda(resto.find((id) => falta.get(id)! < entra.get(id)!) ?? resto[0]);
  const ordem = [...visto]; if (ordem.length <= max) return ordem;
  const fica = new Set([...new Set([ordem[0], ...(sempre && visto.has(sempre) ? [sempre] : []), ...ordem.slice(1).sort((a, b) => grau.get(b)! - grau.get(a)!)])].slice(0, max));
  return ordem.filter((id) => fica.has(id));
}
/** O que dizer de um elemento sem inventar nada: o texto dele e com quem ele se liga. */
export function textoSugerido(g: Grafo, id: string, nome: (id: string) => string, detalhe = ''): string {
  const v = vizinhos(g, id), diz = (l: { id: string; rotulo: string }[]) => (l.length === 1 && l[0].rotulo ? `${nome(l[0].id)} (${l[0].rotulo})` : juntaNomes(l.map((x) => nome(x.id)))), d = detalhe.trim();
  return [d && (/[.!?…:]$/.test(d) ? d : `${d}.`), v.vem.length && `Vem de ${diz(v.vem)}.`, v.vai.length && `Segue para ${diz(v.vai)}.`].filter(Boolean).join(' ');
}
type Alvo = { alvo: string };
/**
 * Como o fio chega ao passo `i`: é achado na hora, então mexer nas ligações não quebra uma história guardada.
 * Vem do passo anterior; se dele não dá, do último de onde dá; sem ligação nenhuma, só muda de lugar.
 */
export function chegada(g: Grafo, passos: readonly Alvo[], i: number): { de?: string; fios: Fio[] } {
  const cur = passos[i]?.alvo, antes = passos.slice(0, i).map((p) => p.alvo).reverse().filter((id) => id !== cur), ant = antes[0];
  if (!cur || !ant || passos[i - 1]?.alvo === cur) return { fios: [] };
  const direto = ida(g, ant, cur); if (direto) return { de: ant, fios: direto.fios };
  const tras = ida(g, cur, ant), contrario = tras && { de: ant, fios: [...tras.fios].reverse().map(contra) };
  if (contrario?.fios.length === 1) return contrario;
  for (const x of antes.slice(1)) { const r = ida(g, x, cur); if (r) return { de: x, fios: r.fios }; }
  return contrario ?? { fios: [] };
}
/** Os passos cujo elemento ainda está à vista. */
export const passosVivos = <T extends Alvo>(g: Grafo, passos: readonly T[]): T[] => passos.filter((p) => g.sai.has(p.alvo));
/** Quanto um passo fica na tela quando a história anda sozinha: o tempo de ver o fio chegar e ler. */
export const tempoDoPasso = (p: { titulo?: string; texto?: string }) => Math.min(14000, Math.max(2600, 1900 + ((p.titulo ?? '').length + (p.texto ?? '').length) * 45));

const txt = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/** Histórias vindas de fora (IA, arquivo importado): só os campos certos, no tamanho certo. */
export function limparHistorias(v: unknown): Historia[] {
  return (Array.isArray(v) ? v : []).slice(0, 30).flatMap((h) => {
    const o = (h ?? {}) as Record<string, unknown>;
    const passos = (Array.isArray(o.passos) ? o.passos : []).slice(0, MAX_PASSOS).flatMap((p) => { const x = (p ?? {}) as Record<string, unknown>, alvo = txt(x.alvo, 200); return alvo ? [{ id: txt(x.id, 60) || novoId(), alvo, titulo: txt(x.titulo, 120), texto: txt(x.texto, 600) }] : []; });
    return passos.length ? [{ id: txt(o.id, 60) || novoId(), nome: txt(o.nome, 80) || 'História', passos }] : [];
  });
}
/** A história pronta para tocar fora do app (página exportada): cada passo já diz por quais ligações o fio chega. */
export type HistoriaPronta = { nome: string; passos: { alvo: string; titulo: string; texto: string; fios: Pick<Fio, 'lig' | 'de' | 'para' | 'volta'>[] }[] };
export function historiasProntas(g: Grafo, historias: readonly Historia[], nome: (id: string) => string): HistoriaPronta[] {
  return historias.flatMap((h) => {
    const vivos = passosVivos(g, h.passos);
    return vivos.length ? [{ nome: h.nome, passos: vivos.map((p, i) => ({ alvo: p.alvo, titulo: p.titulo || nome(p.alvo), texto: p.texto, fios: chegada(g, vivos, i).fios.map((f) => ({ lig: f.lig, de: f.de, para: f.para, ...(f.volta ? { volta: true } : {}) })) })) }] : [];
  });
}

/* ---------- O tempo do desenho ---------- */
export type Faixa = readonly [number, number];
/** Trechos em fila, cada um com a parte do caminho que ocupa: a bola anda na mesma velocidade no fio curto e no comprido. */
export function emFila(comprimentos: readonly number[]): Faixa[] {
  const total = comprimentos.reduce((s, x) => s + Math.max(0, x), 0) || 1; let a = 0;
  return comprimentos.map((x) => { const de = a; a += Math.max(0, x) / total; return [de, a] as const; });
}
/** Quanto deste trecho já está no quadro quando o desenho inteiro andou `p` (0 a 1). */
export const porcao = ([a, b]: Faixa, p: number) => (p >= b ? 1 : p <= a ? 0 : (p - a) / (b - a));
/** Arranca macio e pousa macio. */
export const macio = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : (1 - Math.cos(Math.PI * t)) / 2);
/** Quanto dura desenhar um caminho deste tamanho, em ms. */
export const duraFio = (px: number) => Math.round(Math.min(3400, Math.max(620, 320 + px * 1.15)));
