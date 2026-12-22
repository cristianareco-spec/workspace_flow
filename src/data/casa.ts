/**
 * Projeto de casa peça por peça: modelo e geometria (sem React e sem Three.js).
 *
 * Tudo em metros. Na planta, x vai para a direita e y para baixo; no 3D, y vira z.
 * A casa é uma pilha de pavimentos. Cada pavimento guarda só as PEÇAS (paredes, portas, pilares…);
 * cômodos, áreas e cantos são sempre calculados a partir delas, então nunca ficam desatualizados.
 *
 * O encontro das paredes em meia-esquadria, a descoberta dos cômodos pelo contorno das paredes e o encaixe
 * por prioridade (ponta, meio, corpo, grade) seguem as ideias do Pascal Editor (MIT, Pascal Group Inc.),
 * reescritas aqui. Ver THIRD_PARTY_NOTICES.md.
 */
import type { BudgetExtra, Currency } from './build';

export type Pt = [number, number];

/* ================= catálogo das peças ================= */

export const PAREDES = {
  bloco14: { label: 'Bloco cerâmico 14 cm', curto: 'Bloco 14', esp: 0.15, uso: 'Fachada e parede que segura a casa' },
  bloco9: { label: 'Bloco cerâmico 9 cm', curto: 'Bloco 9', esp: 0.12, uso: 'Divisória interna' },
  macico: { label: 'Tijolo maciço', curto: 'Maciço', esp: 0.13, uso: 'Fachada rústica ou churrasqueira' },
  drywall: { label: 'Drywall', curto: 'Drywall', esp: 0.1, uso: 'Divisória leve, obra seca' },
  vidro: { label: 'Pano de vidro', curto: 'Vidro', esp: 0.08, uso: 'Fachada envidraçada' },
  muro: { label: 'Muro de bloco de concreto', curto: 'Muro', esp: 0.15, uso: 'Divisa do terreno' },
  aberto: { label: 'Limite aberto (sem parede)', curto: 'Aberto', esp: 0, uso: 'Separa ambientes integrados e varandas' },
} as const;
export type TipoParede = keyof typeof PAREDES;

export const PORTAS = {
  interna: { label: 'Porta interna de madeira', w: 0.8, h: 2.1 },
  banheiro: { label: 'Porta de banheiro', w: 0.7, h: 2.1 },
  externa: { label: 'Porta de entrada maciça', w: 0.9, h: 2.1 },
  aluminio: { label: 'Porta de alumínio', w: 0.8, h: 2.1 },
  correr: { label: 'Porta de correr de vidro', w: 2, h: 2.1 },
  portao: { label: 'Portão de garagem', w: 2.6, h: 2.2 },
  vao: { label: 'Vão livre (sem porta)', w: 1, h: 2.1 },
} as const;
export type ModeloPorta = keyof typeof PORTAS;
export const JANELAS = {
  correr2: { label: 'Janela de correr, 2 folhas', w: 1.2, h: 1, peit: 1.1 },
  correr4: { label: 'Janela de correr, 4 folhas', w: 2, h: 1.2, peit: 0.9 },
  maximar: { label: 'Maxim-ar (banheiro)', w: 0.6, h: 0.6, peit: 1.5 },
  fixo: { label: 'Vidro fixo', w: 1, h: 1.8, peit: 0.3 },
} as const;
export type ModeloJanela = keyof typeof JANELAS;

export const USOS = {
  sala: { label: 'Sala', piso: 'porcelanato', cor: '#C99A06' },
  quarto: { label: 'Quarto', piso: 'laminado', cor: '#3D6FE0' },
  cozinha: { label: 'Cozinha', piso: 'porcelanato', cor: '#E07020' },
  banheiro: { label: 'Banheiro', piso: 'ceramica', cor: '#0E7490' },
  servico: { label: 'Área de serviço', piso: 'ceramica', cor: '#7E8FA3' },
  circulacao: { label: 'Circulação', piso: 'porcelanato', cor: '#A1A1AA' },
  escritorio: { label: 'Escritório', piso: 'laminado', cor: '#7C5CE0' },
  garagem: { label: 'Garagem', piso: 'cimento', cor: '#8A8F98' },
  varanda: { label: 'Varanda', piso: 'ceramica', cor: '#1F9D57' },
  outro: { label: 'Outro', piso: 'ceramica', cor: '#A1A1AA' },
} as const;
export type Uso = keyof typeof USOS;

/** Pisos: `tex` é a textura que o motor 3D já desenha. */
export const PISOS = {
  ceramica: { label: 'Cerâmica', tex: 'piso' }, porcelanato: { label: 'Porcelanato', tex: 'porcelanato' },
  laminado: { label: 'Laminado de madeira', tex: 'madeira' }, vinilico: { label: 'Vinílico', tex: 'madeira' },
  madeira: { label: 'Madeira maciça', tex: 'madeira' }, marmore: { label: 'Mármore ou granito', tex: 'marmore' },
  cimento: { label: 'Cimento queimado', tex: 'cimento' }, deck: { label: 'Deck de madeira', tex: 'deck' }, nenhum: { label: 'Só contrapiso', tex: 'concreto' },
} as const;
export type Piso = keyof typeof PISOS;
export const ACABAMENTOS = { pintura: 'Pintura', meia: 'Azulejo até 1,50 m', azulejo: 'Azulejo até o teto' } as const;
export type Acabamento = keyof typeof ACABAMENTOS;
export const FORROS = { auto: 'Automático', laje: 'Laje rebocada', gesso: 'Gesso', pvc: 'PVC', madeira: 'Madeira', nenhum: 'Sem forro' } as const;
export type Forro = keyof typeof FORROS;
export const LAJES = { trelicada: 'Laje treliçada', macica: 'Laje maciça', nenhuma: 'Sem laje (só forro)' } as const;
export type Laje = keyof typeof LAJES;
export const ESP_LAJE: Record<Laje, number> = { trelicada: 0.12, macica: 0.12, nenhuma: 0 };
export const TELHADOS = { duas: 'Duas águas', quatro: 'Quatro águas', uma: 'Uma água', laje: 'Laje com platibanda' } as const;
export type TipoTelhado = keyof typeof TELHADOS;
/** Telhas: inclinação mínima usual (%), para avisar quando ficar baixa demais. */
export const TELHAS = {
  ceramica: { label: 'Telha cerâmica', min: 30 }, concreto: { label: 'Telha de concreto', min: 30 }, fibrocimento: { label: 'Fibrocimento', min: 10 },
  metalica: { label: 'Telha metálica', min: 5 }, termica: { label: 'Telha térmica (sanduíche)', min: 5 }, shingle: { label: 'Telha shingle', min: 27 },
} as const;
export type Telha = keyof typeof TELHAS;
export const FUNDACOES = { baldrame: 'Baldrame e sapatas', radier: 'Radier (laje no chão)', estacas: 'Estacas e baldrame', nenhuma: 'Não incluir' } as const;
export type Fundacao = keyof typeof FUNDACOES;
export const PADROES = { economico: 'Econômico', medio: 'Médio', alto: 'Alto' } as const;
export type Padrao = keyof typeof PADROES;
export const REGIOES = { brasil: 'Média do Brasil', norte: 'Norte', nordeste: 'Nordeste', centro: 'Centro-Oeste', sudeste: 'Sudeste', sul: 'Sul' } as const;
export type Regiao = keyof typeof REGIOES;

/** Móveis e louças: nome do desenho (o mesmo do quadro e do 3D) e medida padrão. */
export const MOVEIS = {
  cama: { label: 'Cama de casal', w: 1.6, d: 2 }, solteiro: { label: 'Cama de solteiro', w: 0.9, d: 1.9 }, sofa: { label: 'Sofá', w: 2.1, d: 0.9 }, tv: { label: 'Painel de TV', w: 1.6, d: 0.4 },
  mesa: { label: 'Mesa de jantar', w: 1.5, d: 0.9 }, armario: { label: 'Guarda-roupa', w: 1.8, d: 0.6 }, geladeira: { label: 'Geladeira', w: 0.7, d: 0.7 }, fogao: { label: 'Fogão', w: 0.6, d: 0.6 },
  pia: { label: 'Bancada com pia', w: 1.2, d: 0.55 }, vaso: { label: 'Vaso sanitário', w: 0.4, d: 0.65 }, chuveiro: { label: 'Box do chuveiro', w: 0.9, d: 0.9 }, carro: { label: 'Carro', w: 1.8, d: 4.2 },
  piscina: { label: 'Piscina', w: 3, d: 6 }, arvore: { label: 'Árvore', w: 2, d: 2 },
} as const;
export type TipoMovel = keyof typeof MOVEIS;

/* ================= tipos ================= */

export type Parede = { id: string; a: Pt; b: Pt; tipo: TipoParede; /** altura própria (m); sem isso, vai até o teto */ h?: number; cor?: string };
export type Abertura = {
  id: string; parede: string; /** centro, em metros a partir da ponta `a` da parede */ pos: number;
  tipo: 'porta' | 'janela'; modelo: ModeloPorta | ModeloJanela; w: number; h: number; peit: number;
  /** porta: abre para o outro lado / dobradiça na outra ponta */ lado?: boolean; inv?: boolean;
};
export type Comodo = { id: string; /** ponto dentro do cômodo: é o que liga nome e acabamento à área */ p: Pt; nome: string; uso: Uso; piso: Piso; parede: Acabamento; forro: Forro };
export type Pilar = { id: string; p: Pt; w: number; d: number; auto?: boolean };
export type Viga = { id: string; a: Pt; b: Pt; h: number; auto?: boolean };
export type Escada = { id: string; p: Pt; w: number; tipo: 'reta' | 'U'; rot: number };
export type Movel = { id: string; tipo: TipoMovel; p: Pt; w: number; d: number; rot: number };
export type Telhado = { id: string; x: number; y: number; w: number; d: number; tipo: TipoTelhado; /** direção da cumeeira */ eixo: 'x' | 'y'; /** inclinação em % */ incl: number; beiral: number; telha: Telha };
export type Nivel = {
  id: string; nome: string; /** pé-direito: do piso ao teto (m) */ h: number; /** laje em cima deste pavimento */ laje: Laje;
  paredes: Parede[]; aberturas: Abertura[]; comodos: Comodo[]; pilares: Pilar[]; vigas: Viga[]; escadas: Escada[]; moveis: Movel[]; telhados: Telhado[];
};
export type Lote = { x: number; y: number; w: number; d: number };
export type Casa = {
  title: string; niveis: Nivel[]; fundacao: Fundacao; padrao: Padrao; regiao: Regiao; lote?: Lote;
  /** o que entra no orçamento */
  incl: { eletrica: boolean; hidraulica: boolean; pintura: boolean; moveis: boolean };
  labor: boolean; margin: number; currency: Currency; rates: { USD: number; EUR: number }; ratesAt?: number;
  prices?: Record<string, number>; extras?: BudgetExtra[];
  preview?: string;
};

/* ================= contas de base ================= */

const TOL = 0.03;
/** Distância em que duas pontas contam como o mesmo encontro ao procurar cômodos. */
const TOL_NO = 0.08;
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const compDe = (p: { a: Pt; b: Pt }) => dist(p.a, p.b);
const uni = (a: Pt, b: Pt): Pt => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const cruz = (u: Pt, v: Pt) => u[0] * v[1] - u[1] * v[0];
const esc = (u: Pt, v: Pt) => u[0] * v[0] + u[1] * v[1];
const mais = (p: Pt, u: Pt, k = 1): Pt => [p[0] + u[0] * k, p[1] + u[1] * k];
const r2 = (v: number) => Math.round(v * 1000) / 1000;
export const espDe = (p: Parede) => PAREDES[p.tipo].esp;
const areaSinal = (p: Pt[]) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export const areaDe = (p: Pt[]) => Math.abs(areaSinal(p));
const perDe = (p: Pt[]) => p.reduce((s, a, i) => s + dist(a, p[(i + 1) % p.length]), 0);
export function dentroDe(p: Pt, poly: Pt[]) {
  let d = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) d = !d;
  }
  return d;
}
/** Ponto mais perto num trecho: distância e posição (0 a 1). */
export function noTrecho(p: Pt, a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  const q: Pt = [a[0] + dx * t, a[1] + dy * t];
  return { t, q, d: dist(p, q) };
}
function cruzaRetas(p: Pt, u: Pt, q: Pt, v: Pt): Pt | null {
  const det = cruz(u, v);
  if (Math.abs(det) < 1e-4) return null;
  return mais(p, u, cruz([q[0] - p[0], q[1] - p[1]], v) / det);
}
let serie = 0;
export const novoId = (pre: string) => `${pre}${(Date.now() % 1e8).toString(36)}${(serie++).toString(36)}`;

/* ================= cantos em meia-esquadria ================= */

const LIMITE_ESPETO = 10;
const cacheCantos = new WeakMap<Parede[], Map<string, Pt[]>>();
/** Contorno de cada parede já com os cantos resolvidos: encostam sem buraco e sem sobrepor. */
export function contornos(paredes: Parede[]): Map<string, Pt[]> {
  const pronto = cacheCantos.get(paredes);
  if (pronto) return pronto;
  const solidas = paredes.filter((p) => espDe(p) > 0 && compDe(p) > 1e-6);
  type Ponta = { p: Parede; fim: 0 | 1; em: Pt; u: Pt; m: number; esq?: Pt; dir?: Pt; meio?: Pt; passa?: boolean };
  const pontas: Ponta[] = solidas.flatMap((p) => [
    { p, fim: 0 as const, em: p.a, u: uni(p.a, p.b), m: espDe(p) / 2 }, { p, fim: 1 as const, em: p.b, u: uni(p.b, p.a), m: espDe(p) / 2 },
  ]);
  const grupos: Ponta[][] = [];
  for (const q of pontas) { const g = grupos.find((x) => dist(x[0].em, q.em) <= TOL); if (g) g.push(q); else grupos.push([q]); }
  for (const g of grupos) {
    const c = g[0].em;
    // Paredes que passam direto por aqui (encontro em T): entram nos dois sentidos e não mudam.
    const passam: Ponta[] = solidas.filter((p) => !g.some((q) => q.p.id === p.id)).flatMap((p) => {
      const k = noTrecho(c, p.a, p.b);
      if (k.d > TOL || dist(c, p.a) <= TOL || dist(c, p.b) <= TOL) return [];
      const u = uni(p.a, p.b), m = espDe(p) / 2;
      return [{ p, fim: 0 as const, em: k.q, u, m, passa: true }, { p, fim: 1 as const, em: k.q, u: [-u[0], -u[1]] as Pt, m, passa: true }];
    });
    const roda = [...g, ...passam].sort((a, b) => Math.atan2(a.u[1], a.u[0]) - Math.atan2(b.u[1], b.u[0]));
    const N = roda.length;
    for (let i = 0; i < N; i++) {
      const a = roda[i], b = roda[(i + 1) % N];
      const la = mais(a.em, [-a.u[1], a.u[0]], a.m), rb = mais(b.em, [-b.u[1], b.u[0]], -b.m);
      let x = N > 1 ? cruzaRetas(la, a.u, rb, b.u) : null;
      if (x && dist(x, c) > LIMITE_ESPETO * Math.max(a.m, b.m)) x = null;
      a.esq = x ?? la; b.dir = x ?? rb;
    }
    if (g.length >= 3 && !passam.length) g.forEach((q) => { q.meio = c; });
  }
  const out = new Map<string, Pt[]>();
  for (let i = 0; i < pontas.length; i += 2) {
    const a = pontas[i], b = pontas[i + 1];
    out.set(a.p.id, [a.dir!, b.esq!, ...(b.meio ? [b.meio] : []), b.dir!, a.esq!, ...(a.meio ? [a.meio] : [])]);
  }
  cacheCantos.set(paredes, out);
  return out;
}

/* ================= cômodos a partir das paredes ================= */

export type Lado = { parede: string; a: Pt; b: Pt; len: number };
export type Face = { poly: Pt[]; furos: Pt[][]; area: number; per: number; lados: Lado[]; /** ponto bem dentro, para o nome */ c: Pt };
type Analise = { faces: Face[]; fora: { poly: Pt[]; eixo: Pt[]; lados: Lado[] }[]; nos: Pt[]; arestas: { u: number; v: number; par: number }[] };
const cacheAnalise = new WeakMap<Parede[], Analise>();

export function analisar(todas: Parede[]): Analise {
  const pronto = cacheAnalise.get(todas);
  if (pronto) return pronto;
  const paredes = todas.filter((p) => p.tipo !== 'muro' && compDe(p) > 1e-6);
  const nos: Pt[] = [];
  const no = (p: Pt) => { let m = -1, md = TOL_NO; nos.forEach((q, i) => { const d = dist(p, q); if (d <= md) { m = i; md = d; } }); if (m < 0) { nos.push(p); m = nos.length - 1; } return m; };
  paredes.forEach((p) => { no(p.a); no(p.b); });
  // Divide cada parede onde outra encosta ou cruza.
  const cortes = paredes.map(() => [0, 1]);
  for (let i = 0; i < paredes.length; i++) for (let j = 0; j < paredes.length; j++) {
    if (i === j) continue;
    const p = paredes[i], q = paredes[j];
    for (const e of [q.a, q.b]) { const k = noTrecho(e, p.a, p.b); if (k.d <= TOL_NO) cortes[i].push(k.t); }
    if (j > i) {
      const u = uni(p.a, p.b), v = uni(q.a, q.b), x = cruzaRetas(p.a, u, q.a, v);
      if (x) { const k = noTrecho(x, p.a, p.b), m = noTrecho(x, q.a, q.b); if (k.d < 1e-6 && m.d < 1e-6) { cortes[i].push(k.t); cortes[j].push(m.t); } }
    }
  }
  const arestas: Analise['arestas'] = [], ja = new Map<string, number>();
  paredes.forEach((p, i) => {
    const ids = [...new Set(cortes[i])].sort((a, b) => a - b).map((t) => no([p.a[0] + (p.b[0] - p.a[0]) * t, p.a[1] + (p.b[1] - p.a[1]) * t]));
    for (let k = 0; k + 1 < ids.length; k++) {
      const u = ids[k], v = ids[k + 1];
      if (u === v) continue;
      const ch = u < v ? `${u}-${v}` : `${v}-${u}`, ex = ja.get(ch);
      if (ex != null) { if (paredes[arestas[ex].par].tipo === 'aberto') arestas[ex].par = i; continue; }
      ja.set(ch, arestas.length); arestas.push({ u, v, par: i });
    }
  });
  // Pontas soltas não fecham cômodo: saem da busca.
  const viz = new Map<number, Map<number, number>>();
  const liga = (u: number, v: number, k: number) => { if (!viz.has(u)) viz.set(u, new Map()); viz.get(u)!.set(v, k); };
  arestas.forEach((e, k) => { liga(e.u, e.v, k); liga(e.v, e.u, k); });
  for (let mudou = true; mudou;) { mudou = false; for (const [u, m] of viz) if (m.size === 1) { const [v] = m.keys(); m.delete(v); viz.get(v)?.delete(u); mudou = true; } }
  // Grupo ligado de cada nó (para achar cômodo dentro de cômodo).
  const grupo = new Map<number, number>();
  for (const u of viz.keys()) if (viz.get(u)!.size && !grupo.has(u)) { const fila = [u]; grupo.set(u, u); while (fila.length) for (const v of viz.get(fila.pop()!)!.keys()) if (!grupo.has(v)) { grupo.set(v, u); fila.push(v); } }
  const ordem = new Map<number, number[]>();
  for (const [u, m] of viz) ordem.set(u, [...m.keys()].sort((a, b) => Math.atan2(nos[a][1] - nos[u][1], nos[a][0] - nos[u][0]) - Math.atan2(nos[b][1] - nos[u][1], nos[b][0] - nos[u][0])));
  const visto = new Set<string>();
  type Volta = { g: number; eixo: Pt[]; poly: Pt[]; lados: Lado[]; s: number };
  const voltas: Volta[] = [];
  for (const [u0, ms] of ordem) for (const v0 of ms) {
    if (visto.has(`${u0}>${v0}`)) continue;
    const volta: { de: number; para: number; k: number }[] = [];
    let u = u0, v = v0;
    while (!visto.has(`${u}>${v}`)) {
      visto.add(`${u}>${v}`); volta.push({ de: u, para: v, k: viz.get(u)!.get(v)! });
      const o = ordem.get(v)!, i = o.indexOf(u); const prox = o[(i - 1 + o.length) % o.length];
      u = v; v = prox;
    }
    if (volta.length < 3) continue;
    // Recua cada lado meia parede para dentro: sobra a área livre.
    const L = volta.map((e) => { const a = nos[e.de], b = nos[e.para], d = uni(a, b), p = paredes[arestas[e.k].par]; return { a, b, d, n: [-d[1], d[0]] as Pt, m: espDe(p) / 2, id: p.id }; });
    const ini: Pt[] = [], fim: Pt[] = [];
    L.forEach((e, i) => {
      const ant = (i - 1 + L.length) % L.length, w = L[ant];
      const x = cruzaRetas(mais(w.a, w.n, w.m), w.d, mais(e.a, e.n, e.m), e.d);
      if (x) { fim[ant] = x; ini[i] = x; } else { fim[ant] = mais(e.a, w.n, w.m); ini[i] = mais(e.a, e.n, e.m); }
    });
    const poly: Pt[] = [], lados: Lado[] = [];
    L.forEach((e, i) => {
      if (!poly.length || dist(poly[poly.length - 1], ini[i]) > 1e-6) poly.push(ini[i]);
      if (dist(ini[i], fim[i]) > 1e-6) poly.push(fim[i]);
      lados.push({ parede: e.id, a: ini[i], b: fim[i], len: dist(ini[i], fim[i]) });
    });
    if (poly.length > 1 && dist(poly[0], poly[poly.length - 1]) < 1e-6) poly.pop();
    voltas.push({ g: grupo.get(u0)!, eixo: volta.map((e) => nos[e.de]), poly: semColineares(poly), lados, s: areaSinal(volta.map((e) => nos[e.de])) });
  }
  const dentroV = voltas.filter((v) => v.s > 0), foraV = voltas.filter((v) => v.s < 0);
  const faces: (Face & { g: number; bruta: Pt[] })[] = dentroV.map((v) => ({ g: v.g, bruta: v.eixo, poly: v.poly, furos: [], area: areaDe(v.poly), per: perDe(v.poly), lados: v.lados, c: [0, 0] as Pt }));
  const fora: Analise['fora'] = [];
  for (const v of foraV) {
    const mae = faces.filter((f) => f.g !== v.g && dentroDe(v.eixo[0], f.bruta)).sort((a, b) => a.area - b.area)[0];
    if (mae) { mae.furos.push(v.poly); mae.area -= areaDe(v.poly); mae.per += perDe(v.poly); mae.lados = [...mae.lados, ...v.lados]; } else fora.push({ poly: v.poly, eixo: semColineares(v.eixo), lados: v.lados });
  }
  const boas: Face[] = faces.filter((f) => f.area >= 0.25).map(({ poly, furos, area, per, lados }) => ({ poly, furos, area, per, lados, c: miolo(poly, furos) }))
    .sort((a, b) => (Math.abs(a.c[1] - b.c[1]) > 0.5 ? a.c[1] - b.c[1] : a.c[0] - b.c[0]));
  const out: Analise = { faces: boas, fora, nos, arestas };
  cacheAnalise.set(todas, out);
  return out;
}
function semColineares(p: Pt[]) {
  const o = p.filter((q, i) => { const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length]; return dist(a, q) > 1e-6 && Math.abs(cruz(uni(a, q), uni(q, b))) > 1e-4; });
  return o.length >= 3 ? o : p;
}
/** Ponto confortável dentro do contorno (centro, ou o mais longe das bordas quando o centro cai fora). */
function miolo(poly: Pt[], furos: Pt[][]): Pt {
  const aneis = [poly, ...furos];
  const folga = (p: Pt) => {
    if (!dentroDe(p, poly) || furos.some((f) => dentroDe(p, f))) return -1;
    return Math.min(...aneis.flatMap((r) => r.map((a, i) => noTrecho(p, a, r[(i + 1) % r.length]).d)));
  };
  const s = areaSinal(poly) || 1;
  let cx = 0, cy = 0;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], k = a[0] * b[1] - b[0] * a[1]; cx += (a[0] + b[0]) * k; cy += (a[1] + b[1]) * k; });
  const cen: Pt = [cx / (6 * s), cy / (6 * s)];
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let melhor: Pt = cen, mf = folga(cen) * 1.6;
  for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) { const p: Pt = [x0 + ((x1 - x0) * i) / 14, y0 + ((y1 - y0) * j) / 14], f = folga(p); if (f > mf + 1e-6) { mf = f; melhor = p; } }
  return [r2(melhor[0]), r2(melhor[1])];
}
export const comodosDe = (paredes: Parede[]) => analisar(paredes).faces;
const naFace = (p: Pt, f: Face) => dentroDe(p, f.poly) && !f.furos.some((h) => dentroDe(p, h));

/** Cômodos com nome e acabamento, já ligados à área que as paredes formam. */
export type Ambiente = { c: Comodo; f: Face };
const cacheAmb = new WeakMap<Parede[], { cs: Comodo[]; r: Ambiente[] }>();
export function ambientes(n: Pick<Nivel, 'paredes' | 'comodos'>): Ambiente[] {
  const g = cacheAmb.get(n.paredes);
  if (g && g.cs === n.comodos) return g.r;
  const usados = new Set<string>();
  const r = comodosDe(n.paredes).flatMap((f) => { const c = n.comodos.find((x) => !usados.has(x.id) && naFace(x.p, f)); if (!c) return []; usados.add(c.id); return [{ c, f }]; });
  cacheAmb.set(n.paredes, { cs: n.comodos, r });
  return r;
}

const RE_USO: [RegExp, Uso][] = [
  [/banh|lavabo|wc|toalete/i, 'banheiro'], [/su[ií]te|quarto|dorm/i, 'quarto'], [/cozinha|copa/i, 'cozinha'], [/servi[cç]o|lavander|despensa|dep[oó]sito/i, 'servico'],
  [/circula|corredor|hall|escada/i, 'circulacao'], [/escrit|home ?office|est[uú]dio|ateli/i, 'escritorio'], [/garag|carro/i, 'garagem'],
  [/varanda|sacada|gourmet|alpendre|deck|terra[cç]o|pergolado/i, 'varanda'], [/sala|estar|jantar|living|tv/i, 'sala'],
];
export const usoDe = (nome: string): Uso => RE_USO.find(([r]) => r.test(nome))?.[1] ?? 'outro';
export function novoComodo(nome: string, p: Pt, uso: Uso = usoDe(nome)): Comodo {
  return { id: novoId('c'), p, nome, uso, piso: USOS[uso].piso, parede: uso === 'banheiro' ? 'azulejo' : uso === 'cozinha' || uso === 'servico' ? 'meia' : 'pintura', forro: uso === 'garagem' ? 'nenhum' : 'auto' };
}
export const forroDe = (n: Pick<Nivel, 'laje'>, c: Comodo): Exclude<Forro, 'auto'> => (c.forro === 'auto' ? (n.laje === 'nenhuma' ? 'gesso' : 'laje') : c.forro === 'laje' && n.laje === 'nenhuma' ? 'gesso' : c.forro);

/**
 * Depois de mexer nas paredes: cada cômodo reencontra o seu nome. Conta quais paredes ele tinha antes e onde
 * estava o ponto de dentro. Nomes sem cômodo ficam guardados no fim da lista e voltam se a parede voltar.
 */
export function sincronizar(n: Nivel, antes?: Nivel): Nivel {
  const faces = comodosDe(n.paredes);
  const velhas = antes ? new Map(ambientes(antes).map((a) => [a.c.id, new Set(a.f.lados.map((l) => l.parede))])) : new Map<string, Set<string>>();
  const pares: { i: number; c: Comodo; s: number }[] = [];
  faces.forEach((f, i) => {
    const meu = new Set(f.lados.map((l) => l.parede));
    n.comodos.forEach((c, k) => {
      const v = velhas.get(c.id);
      let igual = 0;
      if (v) { let com = 0; v.forEach((x) => { if (meu.has(x)) com++; }); igual = com / (v.size + meu.size - com || 1); }
      const dentro = naFace(c.p, f);
      if (dentro || igual >= 0.5) pares.push({ i, c, s: igual * 2 + (dentro ? 0.7 : 0) - k * 1e-6 });
    });
  });
  pares.sort((a, b) => b.s - a.s);
  const daFace: (Comodo | undefined)[] = faces.map(() => undefined), usado = new Set<string>();
  for (const p of pares) if (!daFace[p.i] && !usado.has(p.c.id)) { daFace[p.i] = p.c; usado.add(p.c.id); }
  const soltos = n.comodos.filter((c) => !usado.has(c.id));
  let num = n.comodos.length;
  const nomes = new Set(n.comodos.map((c) => c.nome));
  const achados = faces.map((f, i) => {
    const c = daFace[i];
    if (!c) { let nome: string; do { num++; nome = `Cômodo ${num}`; } while (nomes.has(nome)); nomes.add(nome); return novoComodo(nome, f.c); }
    const divide = soltos.some((s) => naFace(s.p, f)) && naFace(c.p, f);
    return divide || dist(c.p, f.c) < 1e-6 ? c : { ...c, p: f.c };
  });
  const lista = [...achados, ...soltos];
  const igual = lista.length === n.comodos.length && lista.every((c, i) => c === n.comodos[i]);
  return igual ? n : { ...n, comodos: lista };
}

/* ================= edição ================= */

const novoNivel = (nome: string, id = novoId('n')): Nivel => ({ id, nome, h: 2.7, laje: 'nenhuma', paredes: [], aberturas: [], comodos: [], pilares: [], vigas: [], escadas: [], moveis: [], telhados: [] });
export function novaCasa(title = 'Projeto de casa'): Casa {
  return {
    title, niveis: [novoNivel('Térreo')], fundacao: 'baldrame', padrao: 'medio', regiao: 'brasil', incl: { eletrica: true, hidraulica: true, pintura: true, moveis: false },
    labor: true, margin: 0, currency: 'BRL', rates: { USD: 5.5, EUR: 6 },
  };
}

/** Portas e janelas continuam no mesmo lugar do mundo quando a ponta da parede anda; a que não cabe mais encolhe ou entra. */
function ajustarAberturas(n: Nivel, antes?: Nivel, junto?: string): Nivel {
  if (!n.aberturas.length) return n;
  const por = new Map(n.paredes.map((p) => [p.id, p])), era = new Map((antes?.paredes ?? []).map((p) => [p.id, p]));
  const out = n.aberturas.flatMap((o) => {
    const p = por.get(o.parede);
    if (!p || p.tipo === 'aberto') return [];
    const L = compDe(p);
    if (L < 0.5) return [];
    let pos = o.pos;
    const v = era.get(o.parede);
    if (v && v !== p && o.parede !== junto) { const m = mais(v.a, uni(v.a, v.b), o.pos); pos = esc([m[0] - p.a[0], m[1] - p.a[1]], uni(p.a, p.b)); }
    const w = Math.min(o.w, L - 0.1);
    pos = Math.max(w / 2 + 0.05, Math.min(L - w / 2 - 0.05, pos));
    return [pos === o.pos && w === o.w ? o : { ...o, pos: r2(pos), w: r2(w) }];
  });
  return { ...n, aberturas: out };
}
/** Fecha uma edição: tira paredes que sumiram, acerta as aberturas e religa os cômodos. */
function fechar(n: Nivel, antes?: Nivel, junto?: string): Nivel {
  const ps = n.paredes.filter((p) => compDe(p) >= 0.05);
  const m = ps.length === n.paredes.length ? n : { ...n, paredes: ps };
  return sincronizar(ajustarAberturas(m, antes, junto), antes);
}

/** Tira de um trecho o que já está coberto por paredes na mesma linha. */
function sobra(a: Pt, b: Pt, outras: Parede[]): [Pt, Pt][] {
  const u = uni(a, b), L = dist(a, b);
  let livres: [number, number][] = [[0, L]];
  for (const p of outras) {
    if (Math.abs(cruz(u, uni(p.a, p.b))) > 0.01 || Math.abs(cruz(u, [p.a[0] - a[0], p.a[1] - a[1]])) > TOL) continue;
    const t = [esc([p.a[0] - a[0], p.a[1] - a[1]], u), esc([p.b[0] - a[0], p.b[1] - a[1]], u)].sort((x, y) => x - y);
    livres = livres.flatMap(([x, y]) => (t[1] <= x || t[0] >= y ? [[x, y]] : [[x, Math.min(y, t[0])], [Math.max(x, t[1]), y]]) as [number, number][]).filter(([x, y]) => y - x > 0.05);
  }
  return livres.map(([x, y]) => [mais(a, u, x), mais(a, u, y)]);
}
export function inserirParede(n: Nivel, a: Pt, b: Pt, tipo: TipoParede = 'bloco14'): Nivel {
  if (dist(a, b) < 0.05) return n;
  let base = n.paredes;
  // Parede de verdade por cima de um limite aberto: fica a parede.
  if (tipo !== 'aberto') base = base.flatMap((p) => {
    if (p.tipo !== 'aberto') return [p];
    const s = sobra(p.a, p.b, [{ id: '', a, b, tipo }]);
    return s.length === 1 && Math.abs(dist(...s[0]) - compDe(p)) < 1e-6 ? [p] : s.map(([x, y], i) => ({ ...p, id: i ? novoId('p') : p.id, a: x, b: y }));
  });
  const novas = sobra(a, b, base).map(([x, y]) => ({ id: novoId('p'), a: [r2(x[0]), r2(x[1])] as Pt, b: [r2(y[0]), r2(y[1])] as Pt, tipo }));
  if (!novas.length && base === n.paredes) return n;
  return fechar({ ...n, paredes: [...base, ...novas] }, n);
}
export function inserirRetangulo(n: Nivel, p: Pt, q: Pt, tipo: TipoParede = 'bloco14'): Nivel {
  const x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]);
  if (x1 - x0 < 0.3 || y1 - y0 < 0.3) return n;
  const lados: [Pt, Pt][] = [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]];
  let m = n;
  for (const [a, b] of lados) m = inserirParede(m, a, b, tipo);
  // Os nomes vêm da planta de antes do retângulo, não dos passos no meio do caminho.
  return m === n ? n : sincronizar({ ...m, comodos: n.comodos }, n);
}

/** Anda com a parede. As vizinhas esticam junto; vizinha em linha reta fica onde está e ganha uma ligação. */
export function moverParede(n: Nivel, id: string, d: Pt): Nivel {
  const w = n.paredes.find((p) => p.id === id);
  if (!w || (!d[0] && !d[1])) return n;
  const u = uni(w.a, w.b), anda = (p: Pt): Pt => [r2(p[0] + d[0]), r2(p[1] + d[1])];
  const paralela = (q: Parede) => Math.abs(cruz(u, uni(q.a, q.b))) < 0.02;
  const ps = n.paredes.map((q) => {
    if (q.id === id) return { ...q, a: anda(q.a), b: anda(q.b) };
    if (paralela(q)) return q;
    const ma = noTrecho(q.a, w.a, w.b).d <= TOL, mb = noTrecho(q.b, w.a, w.b).d <= TOL;
    return ma || mb ? { ...q, a: ma ? anda(q.a) : q.a, b: mb ? anda(q.b) : q.b } : q;
  });
  const extra: Parede[] = [];
  for (const e of [w.a, w.b]) {
    const reta = n.paredes.find((q) => q.id !== id && paralela(q) && (dist(q.a, e) <= TOL || dist(q.b, e) <= TOL));
    if (reta && !ps.some((q) => q.id !== id && !paralela(q) && noTrecho(e, q.a, q.b).d <= TOL)) extra.push({ id: novoId('p'), a: e, b: anda(e), tipo: w.tipo });
    // Encostava no meio de outra parede e passou da ponta dela: a outra estica até alcançar.
    const e2 = anda(e), k = ps.findIndex((q) => q.id !== id && !paralela(q) && dist(q.a, e) > TOL && dist(q.b, e) > TOL && noTrecho(e, q.a, q.b).d <= TOL);
    if (k >= 0) {
      const q = ps[k];
      if (noTrecho(e2, q.a, q.b).d > TOL && Math.abs(cruz(uni(q.a, q.b), [e2[0] - q.a[0], e2[1] - q.a[1]])) <= TOL) {
        const naA = dist(e2, q.a) < dist(e2, q.b), v = naA ? q.a : q.b;
        if (!ps.some((o) => o.id !== q.id && (dist(o.a, v) <= TOL || dist(o.b, v) <= TOL))) ps[k] = naA ? { ...q, a: e2 } : { ...q, b: e2 };
      }
    }
  }
  return fechar({ ...n, paredes: [...ps, ...extra] }, n, id);
}
/** Anda com um canto: todas as paredes que terminam ali vão junto. */
export function moverPonto(n: Nivel, de: Pt, para: Pt): Nivel {
  const q: Pt = [r2(para[0]), r2(para[1])];
  const ps = n.paredes.map((p) => { const a = dist(p.a, de) <= TOL, b = dist(p.b, de) <= TOL; return a || b ? { ...p, a: a ? q : p.a, b: b ? q : p.b } : p; });
  return fechar({ ...n, paredes: ps }, n);
}
/** Muda o comprimento de uma parede mexendo na ponta `b` (e em quem está preso nela). */
export function medirParede(n: Nivel, id: string, len: number): Nivel {
  const p = n.paredes.find((x) => x.id === id);
  if (!p || !(len >= 0.2)) return n;
  return moverPonto(n, p.b, mais(p.a, uni(p.a, p.b), len));
}

const LISTAS = ['paredes', 'aberturas', 'pilares', 'vigas', 'escadas', 'moveis', 'telhados'] as const;
export type Lista = (typeof LISTAS)[number];
export type Peca = Parede | Abertura | Pilar | Viga | Escada | Movel | Telhado;
/** Onde está a peça: pavimento e lista (ou cômodo). */
export function acharPeca(casa: Casa, id: string | null): { ni: number; lista: Lista | 'comodos'; peca: Peca | Comodo } | null {
  if (!id) return null;
  for (let ni = 0; ni < casa.niveis.length; ni++) {
    const n = casa.niveis[ni];
    for (const l of LISTAS) { const p = (n[l] as Peca[]).find((x) => x.id === id); if (p) return { ni, lista: l, peca: p }; }
    const c = n.comodos.find((x) => x.id === id);
    if (c) return { ni, lista: 'comodos', peca: c };
  }
  return null;
}
export function apagarPeca(n: Nivel, id: string): Nivel {
  let m = n;
  for (const l of LISTAS) if ((n[l] as Peca[]).some((x) => x.id === id)) m = { ...m, [l]: (n[l] as Peca[]).filter((x) => x.id !== id) };
  if (m === n) return n;
  return m.paredes !== n.paredes ? fechar(m, n) : m;
}
export function mudarPeca(n: Nivel, id: string, patch: Partial<Record<string, unknown>>): Nivel {
  for (const l of [...LISTAS, 'comodos'] as const) if ((n[l] as { id: string }[]).some((x) => x.id === id)) {
    const m = { ...n, [l]: (n[l] as { id: string }[]).map((x) => (x.id === id ? { ...x, ...patch } : x)) } as Nivel;
    return l === 'paredes' || l === 'aberturas' ? fechar(m, n) : m;
  }
  return n;
}

/* ================= portas e janelas ================= */

/** O que ocupa a parede: outras aberturas e paredes que encostam nela. */
function ocupado(n: Pick<Nivel, 'paredes' | 'aberturas'>, id: string, menos?: string): [number, number][] {
  const p = n.paredes.find((x) => x.id === id);
  if (!p) return [];
  const u = uni(p.a, p.b), L = compDe(p), out: [number, number][] = [];
  n.aberturas.forEach((o) => { if (o.parede === id && o.id !== menos) out.push([o.pos - o.w / 2, o.pos + o.w / 2]); });
  n.paredes.forEach((q) => {
    if (q.id === id || q.tipo === 'aberto') return;
    for (const e of [q.a, q.b]) { const k = noTrecho(e, p.a, p.b); if (k.d <= TOL_NO && Math.abs(cruz(u, uni(q.a, q.b))) > 0.1) out.push([k.t * L - espDe(q) / 2, k.t * L + espDe(q) / 2]); }
  });
  return out;
}
/** Posição livre mais perto da pedida para uma abertura de largura `w`; null quando não cabe. */
export function posicaoLivre(n: Pick<Nivel, 'paredes' | 'aberturas'>, id: string, pos: number, w: number, menos?: string, de = 0, ate = Infinity): number | null {
  const p = n.paredes.find((x) => x.id === id);
  if (!p || p.tipo === 'aberto') return null;
  const f = 0.05, lo = Math.max(0, de) + f + w / 2, hi = Math.min(compDe(p), ate) - f - w / 2;
  if (hi < lo - 1e-9) return null;
  const ob = ocupado(n, id, menos).map(([a, b]) => [a - f - w / 2, b + f + w / 2] as [number, number]);
  const livre = (x: number) => x >= lo - 1e-9 && x <= hi + 1e-9 && !ob.some(([a, b]) => x > a + 1e-9 && x < b - 1e-9);
  const cand = [Math.max(lo, Math.min(hi, pos)), lo, hi, ...ob.flat()].filter(livre).sort((a, b) => Math.abs(a - pos) - Math.abs(b - pos));
  return cand.length ? r2(cand[0]) : null;
}
export function novaAbertura(parede: string, pos: number, modelo: ModeloPorta | ModeloJanela): Abertura {
  const janela = modelo in JANELAS, m = janela ? JANELAS[modelo as ModeloJanela] : PORTAS[modelo as ModeloPorta];
  return { id: novoId(janela ? 'j' : 'o'), parede, pos, tipo: janela ? 'janela' : 'porta', modelo, w: m.w, h: m.h, peit: janela ? JANELAS[modelo as ModeloJanela].peit : 0 };
}
export const centroAbertura = (p: Parede, o: Abertura): Pt => mais(p.a, uni(p.a, p.b), o.pos);
/** Cômodos dos dois lados da abertura ('fora' quando dá para a rua). */
export function ladosDaAbertura(n: Nivel, o: Abertura): [string, string] {
  const p = n.paredes.find((x) => x.id === o.parede);
  if (!p) return ['fora', 'fora'];
  const u = uni(p.a, p.b), c = centroAbertura(p, o), k = espDe(p) / 2 + 0.06, amb = ambientes(n);
  const quem = (q: Pt) => amb.find((a) => naFace(q, a.f))?.c.id ?? 'fora';
  return [quem(mais(c, [-u[1], u[0]], k)), quem(mais(c, [-u[1], u[0]], -k))];
}

/** Trechos de parede que dois lados dividem: cômodo com cômodo, ou cômodo com a rua. */
function divisas(n: Nivel) {
  const amb = ambientes(n), por = new Map(n.paredes.map((p) => [p.id, p]));
  const faixa = (l: Lado) => { const p = por.get(l.parede)!, u = uni(p.a, p.b); return [esc([l.a[0] - p.a[0], l.a[1] - p.a[1]], u), esc([l.b[0] - p.a[0], l.b[1] - p.a[1]], u)].sort((a, b) => a - b) as [number, number]; };
  const todos = [...amb.flatMap((a) => a.f.lados.map((l) => ({ q: a.c.id, w: l.parede, s: lado(l), i: faixa(l) }))), ...analisar(n.paredes).fora.flatMap((f) => f.lados.map((l) => ({ q: 'fora', w: l.parede, s: lado(l), i: faixa(l) })))];
  function lado(l: Lado) { const p = por.get(l.parede)!; return esc(uni(l.a, l.b), uni(p.a, p.b)) > 0; }
  const out: { x: string; y: string; w: Parede; de: number; ate: number }[] = [];
  for (let i = 0; i < todos.length; i++) for (let k = i + 1; k < todos.length; k++) {
    const a = todos[i], b = todos[k];
    if (a.w !== b.w || a.s === b.s || a.q === b.q) continue;
    const de = Math.max(a.i[0], b.i[0]), ate = Math.min(a.i[1], b.i[1]);
    if (ate - de > 0.3) out.push({ x: a.q, y: b.q, w: por.get(a.w)!, de, ate });
  }
  return out;
}

/** Quem distribui a casa: menor passa primeiro. Quarto e banheiro só servem de passagem se não houver outro jeito. */
const PASSAGEM: Record<Uso, number> = { circulacao: 0, sala: 1, varanda: 3, cozinha: 3, escritorio: 7, servico: 6, garagem: 6, outro: 4, quarto: 9, banheiro: 20 };
const ENTRADA: Uso[] = ['sala', 'circulacao', 'cozinha', 'outro', 'escritorio', 'servico', 'garagem', 'varanda', 'quarto', 'banheiro'];
const JANELA_DO_USO: Partial<Record<Uso, ModeloJanela>> = { sala: 'correr4', quarto: 'correr2', cozinha: 'correr2', banheiro: 'maximar', servico: 'correr2', escritorio: 'correr2', outro: 'correr2', circulacao: 'fixo' };

/** Põe as portas e janelas que faltam: uma entrada, um caminho até cada cômodo e luz em quem tem fachada. */
export function abrirAutomatico(casa: Casa): Casa {
  return { ...casa, niveis: casa.niveis.map((n0, ni) => {
    let n = n0;
    const amb = ambientes(n), uso = new Map(amb.map((a) => [a.c.id, a.c.uso]));
    if (!amb.length) return n;
    const div = divisas(n);
    const por = (d: { w: Parede; de: number; ate: number }, m: ModeloPorta | ModeloJanela, canto: boolean, larg?: number) => {
      const o = novaAbertura(d.w.id, 0, m); o.w = Math.min(larg ?? o.w, d.ate - d.de - 0.12);
      if (o.w < 0.4) return false;
      const pos = posicaoLivre(n, d.w.id, canto ? d.de + 0.1 + o.w / 2 : (d.de + d.ate) / 2, o.w, undefined, d.de, d.ate);
      if (pos == null) return false;
      n = { ...n, aberturas: [...n.aberturas, { ...o, pos }] };
      return true;
    };
    // Caminho que já existe: portas postas e limites abertos.
    const liga = new Map<string, Set<string>>();
    const junta = (a: string, b: string) => { if (!liga.has(a)) liga.set(a, new Set()); if (!liga.has(b)) liga.set(b, new Set()); liga.get(a)!.add(b); liga.get(b)!.add(a); };
    n.aberturas.filter((o) => o.tipo === 'porta').forEach((o) => junta(...ladosDaAbertura(n, o)));
    div.filter((d) => d.w.tipo === 'aberto').forEach((d) => junta(d.x, d.y));
    const alcance = (de: string) => { const v = new Set([de]), f = [de]; while (f.length) for (const x of liga.get(f.pop()!) ?? []) if (!v.has(x)) { v.add(x); f.push(x); } return v; };
    const rua = div.filter((d) => (d.x === 'fora') !== (d.y === 'fora') && d.w.tipo !== 'aberto').map((d) => ({ ...d, q: d.x === 'fora' ? d.y : d.x }));
    const chega = (e: string) => [...alcance(e)].filter((x) => x !== 'fora');
    // No térreo a pessoa entra pela rua; em cima, pela escada (o cômodo maior de passagem serve de chegada).
    if (ni === 0) {
      const temEntrada = [...(liga.get('fora') ?? [])].some((q) => !['varanda', 'garagem', 'banheiro'].includes(uso.get(q) ?? ''));
      if (!temEntrada) {
        // Entra pela varanda quando a sala dá para ela; senão, direto da rua.
        const varandas = new Set(chega('fora'));
        const frente = div.filter((d) => d.w.tipo !== 'aberto' && d.x !== 'fora' && d.y !== 'fora' && (varandas.has(d.x) !== varandas.has(d.y))).map((d) => ({ ...d, q: varandas.has(d.x) ? d.y : d.x })).filter((d) => ['sala', 'circulacao', 'cozinha'].includes(uso.get(d.q) ?? ''));
        const nota = (d: { q: string; de: number; ate: number }) => ENTRADA.indexOf(uso.get(d.q) ?? 'outro') * 100 - (d.ate - d.de);
        for (const d of [...frente, ...rua].filter((x) => x.ate - x.de >= 1.05).sort((a, b) => nota(a) - nota(b))) if (por(d, uso.get(d.q) === 'sala' && d.ate - d.de > 3.2 && frente.includes(d as never) ? 'correr' : 'externa', true)) { junta(d.x, d.y); break; }
      }
    }
    const raiz = ni === 0 ? 'fora' : [...amb].sort((a, b) => PASSAGEM[a.c.uso] - PASSAGEM[b.c.uso] || b.f.area - a.f.area)[0].c.id;
    for (let volta = 0; volta < 60; volta++) {
      const v = alcance(raiz), falta = amb.filter((a) => !v.has(a.c.id));
      if (!falta.length) break;
      const cand = div.filter((d) => d.w.tipo !== 'aberto' && d.x !== 'fora' && d.y !== 'fora' && v.has(d.x) !== v.has(d.y) && d.ate - d.de >= 0.75)
        .map((d) => { const de = v.has(d.x) ? d.x : d.y, para = v.has(d.x) ? d.y : d.x; return { d, para, s: PASSAGEM[uso.get(de)!] * 10 - Math.min(3, d.ate - d.de) }; }).sort((a, b) => a.s - b.s);
      let foi = false;
      for (const c of cand) {
        const u = uso.get(c.para)!;
        if (por(c.d, u === 'banheiro' ? 'banheiro' : u === 'servico' || u === 'garagem' ? 'aluminio' : 'interna', true)) { junta(c.d.x, c.d.y); foi = true; break; }
      }
      if (foi) continue;
      // Sem vizinho alcançável (edícula, garagem solta): abre para a rua.
      const s = rua.filter((d) => falta.some((a) => a.c.id === d.q)).sort((a, b) => b.ate - b.de - (a.ate - a.de)).find((d) => por(d, 'externa', true));
      if (!s) break;
      junta(s.x, s.y);
    }
    // Garagem: portão na maior frente livre.
    for (const a of amb) if (a.c.uso === 'garagem' && !div.some((d) => d.w.tipo === 'aberto' && (d.x === a.c.id || d.y === a.c.id)) && !n.aberturas.some((o) => o.modelo === 'portao' && ladosDaAbertura(n, o).includes(a.c.id))) {
      const d = rua.filter((x) => x.q === a.c.id && x.ate - x.de >= 2.4).sort((p, q) => q.ate - q.de - (p.ate - p.de))[0];
      if (d) por(d, 'portao', false, Math.min(5, Math.max(2.4, d.ate - d.de - 0.5)));
    }
    for (const a of amb) {
      const m = JANELA_DO_USO[a.c.uso];
      if (!m || (a.c.uso === 'circulacao' && a.f.area < 9) || n.aberturas.some((o) => (o.tipo === 'janela' || o.modelo === 'correr') && ladosDaAbertura(n, o).includes(a.c.id))) continue;
      // Rua primeiro; depois, varanda ou garagem.
      const arEm = (q: string) => q === 'fora' || uso.get(q) === 'varanda' || uso.get(q) === 'garagem';
      const op = div.filter((d) => d.w.tipo !== 'aberto' && ((d.x === a.c.id && arEm(d.y)) || (d.y === a.c.id && arEm(d.x)))).sort((p, q) => Number(q.x === 'fora' || q.y === 'fora') - Number(p.x === 'fora' || p.y === 'fora') || q.ate - q.de - (p.ate - p.de));
      for (const d of op) if (por(d, m, false)) break;
    }
    return n;
  }) };
}

/* ================= encaixe ao desenhar ================= */

export type Encaixe = { p: Pt; tipo: 'ponta' | 'meio' | 'cruz' | 'parede' | 'grade'; reta?: 'h' | 'v' | '45'; guias?: [Pt, Pt][] };
/** Onde o ponto deve cair: ponta de parede, meio, cruzamento, corpo da parede e, por fim, linhas-guia e grade. */
export function grudar(p: Pt, paredes: Parede[], op: { raio: number; de?: Pt; grade?: number; livre?: boolean; menos?: string[] }): Encaixe {
  const { raio, de, grade = 0.05 } = op;
  if (op.livre) return { p: [r2(p[0]), r2(p[1])], tipo: 'grade' };
  const ps = op.menos?.length ? paredes.filter((w) => !op.menos!.includes(w.id)) : paredes;
  const perto = (lista: Pt[], r: number) => { let m: Pt | null = null, md = r; for (const q of lista) { const d = dist(p, q); if (d <= md) { md = d; m = q; } } return m; };
  const pontas = ps.flatMap((w) => [w.a, w.b]);
  const pt = perto(pontas, raio);
  if (pt) return { p: pt, tipo: 'ponta' };
  const me = perto(ps.map((w) => [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2] as Pt), raio * 0.7);
  if (me) return { p: me, tipo: 'meio' };
  const an = analisar(ps), cz = perto(an.nos, raio * 0.7);
  if (cz) return { p: cz, tipo: 'cruz' };
  // Direção a partir do ponto anterior: horizontal, vertical ou 45° quando está quase.
  let reta: Encaixe['reta'], q: Pt = [p[0], p[1]];
  if (de) {
    const dx = p[0] - de[0], dy = p[1] - de[1], ax = Math.abs(dx), ay = Math.abs(dy), folga = Math.max(raio * 0.8, Math.max(ax, ay) * 0.09);
    if (ay <= folga && ax > ay) { reta = 'h'; q = [p[0], de[1]]; } else if (ax <= folga && ay > ax) { reta = 'v'; q = [de[0], p[1]]; } else if (Math.abs(ax - ay) <= folga) { reta = '45'; const k = (ax + ay) / 2; q = [de[0] + Math.sign(dx) * k, de[1] + Math.sign(dy) * k]; }
  }
  let corpo: { w: Parede; k: ReturnType<typeof noTrecho> } | null = null;
  for (const w of ps) { const k = noTrecho(p, w.a, w.b); if (k.d <= raio * 0.8 && (!corpo || k.d < corpo.k.d)) corpo = { w, k }; }
  if (corpo) {
    const { w, k } = corpo, u = uni(w.a, w.b);
    if (de && reta && reta !== '45') { const x = cruzaRetas(de, reta === 'h' ? [1, 0] : [0, 1], w.a, u); if (x && noTrecho(x, w.a, w.b).d < 1e-6 && dist(x, p) <= raio * 1.5) return { p: [r2(x[0]), r2(x[1])], tipo: 'parede', reta }; }
    const s = Math.round((k.t * compDe(w)) / grade) * grade, m = mais(w.a, u, s);
    return { p: [r2(m[0]), r2(m[1])], tipo: 'parede' };
  }
  // Linhas-guia: alinha com pontas de outras paredes, um eixo de cada vez.
  const guias: [Pt, Pt][] = [];
  const eixo = (i: 0 | 1) => {
    let m: Pt | null = null, md = raio * 0.6;
    for (const o of pontas) { const d = Math.abs(o[i] - q[i]); if (d < md - 1e-9 || (m && Math.abs(d - md) < 1e-9 && dist(o, q) < dist(m, q))) { md = d; m = o; } }
    return m;
  };
  const gx = reta === 'v' || reta === '45' ? null : eixo(0), gy = reta === 'h' || reta === '45' ? null : eixo(1);
  let x = q[0], y = q[1];
  const passo = (v: number, o?: number) => (o == null ? Math.round(v / grade) * grade : o + Math.round((v - o) / grade) * grade);
  if (reta === '45' && de) { const k = Math.round(Math.abs(q[0] - de[0]) / grade) * grade; x = de[0] + Math.sign(q[0] - de[0]) * k; y = de[1] + Math.sign(q[1] - de[1]) * k; } else {
    x = gx ? gx[0] : reta === 'v' ? q[0] : passo(q[0], reta === 'h' && de ? de[0] : undefined);
    y = gy ? gy[1] : reta === 'h' ? q[1] : passo(q[1], reta === 'v' && de ? de[1] : undefined);
  }
  const fim: Pt = [r2(x), r2(y)];
  if (gx) guias.push([gx, fim]);
  if (gy) guias.push([gy, fim]);
  return { p: fim, tipo: 'grade', ...(reta ? { reta } : {}), ...(guias.length ? { guias } : {}) };
}

/* ================= casa a partir de retângulos ================= */

export type LadoCom = 'n' | 's' | 'l' | 'o';
export type AmbienteSpec = { nome: string; x: number; y: number; w: number; d: number; uso?: Uso; piso?: Piso; parede?: Acabamento; forro?: Forro; /** lados sem parede (varanda) */ aberto?: LadoCom[]; /** nomes com quem é integrado, sem parede no meio */ junto?: string[] };
/** Monta as paredes de um pavimento a partir dos retângulos dos cômodos (medidas de eixo a eixo). */
export function nivelDeComodos(ambs: AmbienteSpec[], op: { nome?: string; fora?: TipoParede; dentro?: TipoParede } = {}): Nivel {
  const n = novoNivel(op.nome ?? 'Térreo');
  // Junta coordenadas quase iguais (paredes desenhadas lado a lado viram uma só).
  const eixo = (vs: number[]) => { const u = [...new Set(vs.map(r2))].sort((a, b) => a - b), m = new Map<number, number>(); let base = u[0]; u.forEach((v, i) => { if (!i || v - base > 0.16) base = v; m.set(v, base); }); return (v: number) => m.get(r2(v)) ?? r2(v); };
  const fx = eixo(ambs.flatMap((a) => [a.x, a.x + a.w])), fy = eixo(ambs.flatMap((a) => [a.y, a.y + a.d]));
  const rs = ambs.map((a) => ({ a, x0: fx(a.x), x1: fx(a.x + a.w), y0: fy(a.y), y1: fy(a.y + a.d) })).filter((r) => r.x1 - r.x0 > 0.3 && r.y1 - r.y0 > 0.3);
  type R = (typeof rs)[number];
  const tipoEntre = (antes: R | undefined, depois: R | undefined, la: LadoCom, ld: LadoCom): TipoParede | null => {
    if (!antes && !depois) return null;
    if (antes === depois) return null;
    if (antes?.a.aberto?.includes(la) || depois?.a.aberto?.includes(ld)) return 'aberto';
    if (antes && depois) return antes.a.junto?.includes(depois.a.nome) || depois.a.junto?.includes(antes.a.nome) ? 'aberto' : op.dentro ?? 'bloco9';
    return op.fora ?? 'bloco14';
  };
  const linhas = (hor: boolean) => {
    const cs = [...new Set(rs.flatMap((r) => (hor ? [r.y0, r.y1] : [r.x0, r.x1])))].sort((a, b) => a - b), ts = [...new Set(rs.flatMap((r) => (hor ? [r.x0, r.x1] : [r.y0, r.y1])))].sort((a, b) => a - b);
    for (const c of cs) {
      let cur: { de: number; ate: number; t: TipoParede } | null = null;
      const solta = () => { if (cur) n.paredes.push({ id: novoId('p'), a: hor ? [cur.de, c] : [c, cur.de], b: hor ? [cur.ate, c] : [c, cur.ate], tipo: cur.t }); cur = null; };
      for (let i = 0; i + 1 < ts.length; i++) {
        const m = (ts[i] + ts[i + 1]) / 2;
        const em = (lado: -1 | 1) => rs.find((r) => (hor ? m > r.x0 && m < r.x1 && c + lado * 0.01 > r.y0 && c + lado * 0.01 < r.y1 : m > r.y0 && m < r.y1 && c + lado * 0.01 > r.x0 && c + lado * 0.01 < r.x1));
        const t = tipoEntre(em(-1), em(1), hor ? 's' : 'l', hor ? 'n' : 'o');
        if (cur && t === (cur as { t: TipoParede }).t) (cur as { ate: number }).ate = ts[i + 1];
        else { solta(); if (t) cur = { de: ts[i], ate: ts[i + 1], t }; }
      }
      solta();
    }
  };
  linhas(true); linhas(false);
  n.comodos = rs.map((r) => { const c = novoComodo(r.a.nome, [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2], r.a.uso ?? usoDe(r.a.nome)); return { ...c, ...(r.a.piso ? { piso: r.a.piso } : {}), ...(r.a.parede ? { parede: r.a.parede } : {}), ...(r.a.forro ? { forro: r.a.forro } : {}) }; });
  return sincronizar(n);
}
export function casaDeComodos(ambs: AmbienteSpec[], op: { title?: string; fora?: TipoParede; dentro?: TipoParede } = {}): Casa {
  const c = novaCasa(op.title);
  return { ...c, niveis: [nivelDeComodos(ambs, op)] };
}
/** Sobe um pavimento: copia o contorno da fachada, põe laje no de baixo e leva o telhado para cima. */
export function novoPavimento(casa: Casa): Casa {
  const topo = casa.niveis[casa.niveis.length - 1], k = casa.niveis.length;
  const n = novoNivel(k === 1 ? 'Superior' : `${k}º andar`);
  n.h = topo.h;
  for (const f of analisar(topo.paredes).fora) f.eixo.forEach((a, i) => { n.paredes.push({ id: novoId('p'), a, b: f.eixo[(i + 1) % f.eixo.length], tipo: 'bloco14' }); });
  n.telhados = topo.telhados;
  const novo = sincronizar(n);
  return { ...casa, niveis: [...casa.niveis.slice(0, -1), { ...topo, telhados: [], laje: topo.laje === 'nenhuma' ? 'trelicada' : topo.laje }, novo] };
}

/* ================= medidas da casa ================= */

/** Altura do piso de cada pavimento (m), a partir do terreno. */
export function basesDe(casa: Pick<Casa, 'niveis'>): number[] {
  let y = 0.15;
  return casa.niveis.map((n) => { const b = y; y += n.h + (ESP_LAJE[n.laje] || 0.02); return r2(b); });
}
/** Área construída (por fora das paredes) e útil (livre dentro dos cômodos). */
export function areasDoNivel(n: Pick<Nivel, 'paredes'>) {
  const a = analisar(n.paredes);
  return { construida: a.fora.reduce((s, f) => s + areaDe(f.poly), 0), util: a.faces.reduce((s, f) => s + f.area, 0) };
}
export function areasDaCasa(casa: Pick<Casa, 'niveis' | 'lote'>) {
  const ns = casa.niveis.map(areasDoNivel), chao = ns[0]?.construida ?? 0, lote = casa.lote ? casa.lote.w * casa.lote.d : 0;
  const construida = ns.reduce((s, n) => s + n.construida, 0), aberta = casa.niveis.reduce((s, n) => s + ambientes(n).filter((a) => a.c.uso === 'varanda' || a.c.uso === 'garagem').reduce((q, a) => q + a.f.area, 0), 0);
  return { construida, /** varanda e garagem pela metade, como o CUB conta (NBR 12721): só para comparar com ele */ equivalente: construida - aberta / 2, util: ns.reduce((s, n) => s + n.util, 0), chao, lote, ocupacao: lote ? chao / lote : 0 };
}
export function limites(n: Pick<Nivel, 'paredes' | 'telhados' | 'moveis' | 'pilares' | 'escadas'>, lote?: Lote) {
  const ps: Pt[] = [...n.paredes.flatMap((p) => [p.a, p.b]), ...n.pilares.map((p) => p.p), ...n.moveis.map((m) => m.p), ...n.escadas.map((e) => e.p), ...n.telhados.flatMap((t) => [[t.x, t.y], [t.x + t.w, t.y + t.d]] as Pt[]), ...(lote ? [[lote.x, lote.y], [lote.x + lote.w, lote.y + lote.d]] as Pt[] : [])];
  if (!ps.length) return { x0: 0, y0: 0, x1: 10, y1: 8, vazio: true };
  const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), vazio: false };
}

/* ================= escada ================= */

/** Degraus pela altura a vencer: espelho até 18 cm e 2 × espelho + piso perto de 63 cm (conforto). */
export function escadaMedidas(e: Pick<Escada, 'tipo' | 'w'>, altura: number) {
  const degraus = Math.max(2, Math.ceil(altura / 0.18 - 1e-6)), espelho = altura / degraus, piso = Math.max(0.25, Math.min(0.32, 0.63 - 2 * espelho));
  if (e.tipo === 'U') { const lance = Math.ceil((degraus - 2) / 2); return { degraus, espelho, piso, comp: lance * piso + e.w, larg: e.w * 2 + 0.1, lance }; }
  return { degraus, espelho, piso, comp: (degraus - 1) * piso, larg: e.w, lance: degraus - 1 };
}
export const alturaDaEscada = (casa: Pick<Casa, 'niveis'>, ni: number) => { const n = casa.niveis[ni]; return n.h + (ESP_LAJE[n.laje] || 0.12); };
/** Retângulo que a escada ocupa na planta (e o buraco na laje de cima). */
export function caixaDaEscada(e: Escada, altura: number): Pt[] {
  const m = escadaMedidas(e, altura);
  return caixaGirada(e.p, m.larg, m.comp, e.rot);
}
export function caixaGirada(p: Pt, w: number, d: number, rot: number): Pt[] {
  const a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return ([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] as Pt[]).map(([x, y]) => [p[0] + x * c - y * s, p[1] + x * s + y * c]);
}

/** Encosta as costas de um móvel na parede mais perto; null quando não há parede por perto. */
export function encostar(n: Pick<Nivel, 'paredes'>, p: Pt, w: number, d: number): { p: Pt; rot: number } | null {
  let m: { q: Parede; s: number; d: number } | null = null;
  for (const q of n.paredes) {
    if (q.tipo === 'aberto') continue;
    const k = noTrecho(p, q.a, q.b), L = compDe(q);
    if (k.d > espDe(q) / 2 + d / 2 + 0.45 || L < w * 0.6) continue;
    if (!m || k.d < m.d) m = { q, s: k.t * L, d: k.d };
  }
  if (!m) return null;
  const { q } = m, u = uni(q.a, q.b), lado = cruz(u, [p[0] - q.a[0], p[1] - q.a[1]]) >= 0 ? 1 : -1, nn: Pt = [-u[1] * lado, u[0] * lado], L = compDe(q), f = w / 2 + espDe(q) / 2 + 0.02;
  const s = L > f * 2 ? Math.max(f, Math.min(L - f, m.s)) : L / 2, c = mais(mais(q.a, u, s), nn, espDe(q) / 2 + d / 2 + 0.02);
  return { p: [r2(c[0]), r2(c[1])], rot: Math.round((Math.atan2(-nn[0], nn[1]) * 180) / Math.PI) };
}

/* ================= telhado ================= */

type Ret = { x: number; y: number; w: number; d: number };
/** Maior retângulo primeiro, até cobrir o contorno da casa (fora o que já tem um pavimento em cima). */
function retangulosDoContorno(polys: Pt[][], menos: Pt[][] = []): Ret[] {
  const xs = [...new Set([...polys, ...menos].flat().map((p) => r2(p[0])))].sort((a, b) => a - b), ys = [...new Set([...polys, ...menos].flat().map((p) => r2(p[1])))].sort((a, b) => a - b);
  const reto = polys.every((p) => p.every((a, i) => { const b = p[(i + 1) % p.length]; return Math.abs(a[0] - b[0]) < 0.01 || Math.abs(a[1] - b[1]) < 0.01; }));
  if (!reto || xs.length > 40 || ys.length > 40) return menos.length ? [] : polys.map((p) => { const x = p.map((q) => q[0]), y = p.map((q) => q[1]); return { x: Math.min(...x), y: Math.min(...y), w: Math.max(...x) - Math.min(...x), d: Math.max(...y) - Math.min(...y) }; });
  const livre = ys.slice(1).map((_, j) => xs.slice(1).map((_x, i) => { const c: Pt = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2]; return polys.some((p) => dentroDe(c, p)) && !menos.some((p) => dentroDe(c, p)); }));
  const out: Ret[] = [];
  for (;;) {
    let m: { i0: number; i1: number; j0: number; j1: number; a: number } | null = null;
    for (let j0 = 0; j0 < livre.length; j0++) for (let i0 = 0; i0 < livre[0].length; i0++) {
      let lim = livre[0].length;
      for (let j1 = j0; j1 < livre.length && livre[j1][i0]; j1++) {
        let i = i0; while (i < lim && livre[j1][i]) i++;
        lim = i;
        const a = (xs[lim] - xs[i0]) * (ys[j1 + 1] - ys[j0]);
        if (!m || a > m.a + 1e-9) m = { i0, i1: lim - 1, j0, j1, a };
      }
    }
    if (!m) break;
    for (let j = m.j0; j <= m.j1; j++) for (let i = m.i0; i <= m.i1; i++) livre[j][i] = false;
    const r = { x: xs[m.i0], y: ys[m.j0], w: xs[m.i1 + 1] - xs[m.i0], d: ys[m.j1 + 1] - ys[m.j0] };
    if (r.w > 0.4 && r.d > 0.4) out.push(r);
  }
  return out;
}
/** Partes do pavimento sem nada em cima: tudo no último; nos outros, o que passa do de cima (garagem, varanda). */
export const semTeto = (n: Pick<Nivel, 'paredes'>, acima?: Pick<Nivel, 'paredes'>) => retangulosDoContorno(analisar(n.paredes).fora.map((f) => f.poly), acima ? analisar(acima.paredes).fora.map((f) => f.poly) : []);
export type OpTelhado = { tipo: TipoTelhado; incl?: number; beiral?: number; telha?: Telha };
/** Cobre a casa inteira. Em casas em L ou T, os braços entram no corpo principal até a cumeeira. */
export function telhadoAutomatico(n: Nivel, op: OpTelhado, acima?: Nivel): Nivel {
  const rs = semTeto(n, acima);
  if (!rs.length) return acima ? { ...n, telhados: [] } : n;
  const telha = op.telha ?? 'ceramica', incl = op.incl ?? (op.tipo === 'laje' ? 2 : Math.max(TELHAS[telha].min, 10)), beiral = op.beiral ?? (op.tipo === 'laje' ? 0 : 0.6);
  const M = rs[0], perto = (a: number, b: number) => Math.abs(a - b) < 0.05;
  const ts = rs.map((r, i): Telhado => {
    let q = { ...r }, eixo: 'x' | 'y' = r.w >= r.d ? 'x' : 'y';
    if (i && op.tipo !== 'laje' && op.tipo !== 'uma') {
      const cx = M.x + M.w / 2, cy = M.y + M.d / 2;
      if (perto(r.y, M.y + M.d)) { q = { ...r, y: cy, d: r.y + r.d - cy }; eixo = 'y'; } else if (perto(r.y + r.d, M.y)) { q = { ...r, d: cy - r.y }; eixo = 'y'; }
      else if (perto(r.x, M.x + M.w)) { q = { ...r, x: cx, w: r.x + r.w - cx }; eixo = 'x'; } else if (perto(r.x + r.w, M.x)) { q = { ...r, w: cx - r.x }; eixo = 'x'; }
    }
    return { id: novoId('t'), x: r2(q.x), y: r2(q.y), w: r2(q.w), d: r2(q.d), tipo: op.tipo, eixo, incl, beiral, telha };
  });
  return { ...n, telhados: ts };
}
/* Telhado como o automático faria? Então ninguém o ajustou à mão e ele pode ser refeito quando as paredes mudam. */
const cacheAuto = new WeakMap<Nivel, { acima?: Nivel; op: OpTelhado | null }>();
function telhadoDaCasa(n: Nivel, acima: Nivel | undefined, coberta: boolean): OpTelhado | null {
  const g = cacheAuto.get(n);
  if (g && g.acima === acima) return g.op;
  const [t0, ...mais] = n.telhados;
  let op: OpTelhado | null = null;
  // Pavimento de baixo sem nada para cobrir: se sair um pedaço para fora, ele ganha laje, como numa casa nova.
  if (!t0) op = acima && coberta && n.paredes.length && !semTeto(n, acima).length ? { tipo: 'laje' } : null;
  else if (mais.every((t) => t.tipo === t0.tipo && t.telha === t0.telha && t.incl === t0.incl && t.beiral === t0.beiral)) {
    const o: OpTelhado = { tipo: t0.tipo, incl: t0.incl, beiral: t0.beiral, telha: t0.telha }, x = telhadoAutomatico(n, o, acima).telhados, ig = (a: number, b: number) => Math.abs(a - b) < 0.03;
    if (x.length === n.telhados.length && x.every((q, i) => { const t = n.telhados[i]; return ig(q.x, t.x) && ig(q.y, t.y) && ig(q.w, t.w) && ig(q.d, t.d) && q.eixo === t.eixo; })) op = o;
  }
  cacheAuto.set(n, { acima, op });
  return op;
}
/** Onde foi parar um ponto que estava numa parede. Se alguma parede dele ficou no lugar, ele fica. */
function levado(p: Pt, antes: Parede[], depois: Map<string, Parede>): Pt {
  let vai: Pt | null = null;
  for (const w of antes) {
    const k = noTrecho(p, w.a, w.b); if (k.d > 0.1) continue;
    const q = depois.get(w.id); if (!q) continue;
    const na = dist(p, w.a) < 0.1, nb = dist(p, w.b) < 0.1, L = compDe(w), L2 = compDe(q), s = k.t * L;
    const novo: Pt = na ? q.a : nb ? q.b : L2 < 1e-6 ? q.a : dist(q.a, w.a) < TOL ? mais(q.a, uni(q.a, q.b), s) : dist(q.b, w.b) < TOL ? mais(q.b, uni(q.b, q.a), L - s) : [q.a[0] + (q.b[0] - q.a[0]) * k.t, q.a[1] + (q.b[1] - q.a[1]) * k.t];
    const base: Pt = na ? w.a : nb ? w.b : p;
    if (dist(novo, base) < TOL) return p;
    vai ??= [r2(p[0] + novo[0] - base[0]), r2(p[1] + novo[1] - base[1])];
  }
  return vai ?? p;
}
/** Borda de telhado em cima de uma parede que andou: anda junto. */
function bordas(t: Telhado, antes: Parede[], depois: Map<string, Parede>): Telhado {
  const anda = (eixo: 0 | 1, em: number, de: number, ate: number) => {
    const o = (1 - eixo) as 0 | 1; let soma = 0, d = 0;
    for (const w of antes) {
      const q = depois.get(w.id);
      // A borda fica na face de fora da parede, meia espessura além do eixo.
      if (!q || Math.abs(w.a[eixo] - em) > 0.16 || Math.abs(w.b[eixo] - em) > 0.16 || Math.abs(q.a[eixo] - q.b[eixo]) > 0.01) continue;
      const k = q.a[eixo] - w.a[eixo], c = Math.min(ate, Math.max(w.a[o], w.b[o])) - Math.max(de, Math.min(w.a[o], w.b[o]));
      if (Math.abs(k) > TOL && c > 0) { soma += c; d = k; }
    }
    return soma >= (ate - de) * 0.5 ? em + d : em;
  };
  const x0 = anda(0, t.x, t.y, t.y + t.d), x1 = anda(0, t.x + t.w, t.y, t.y + t.d), y0 = anda(1, t.y, t.x, t.x + t.w), y1 = anda(1, t.y + t.d, t.x, t.x + t.w);
  if (x0 === t.x && x1 === t.x + t.w && y0 === t.y && y1 === t.y + t.d) return t;
  return x1 - x0 < 0.5 || y1 - y0 < 0.5 ? t : { ...t, x: r2(x0), y: r2(y0), w: r2(x1 - x0), d: r2(y1 - y0) };
}
/**
 * As paredes mudaram: o telhado, os pilares e as vigas vão atrás, e o custo deles também.
 * O que a pessoa ajustou à mão não é refeito, só acompanha a parede em que está apoiado.
 */
export function acompanhar(antes: Casa, depois: Casa): Casa {
  if (antes === depois || antes.niveis.length !== depois.niveis.length) return depois;
  const coberta = antes.niveis[antes.niveis.length - 1].telhados.length > 0;
  let igual = true;
  const niveis = depois.niveis.map((m, i) => {
    const a = antes.niveis[i], acA = antes.niveis[i + 1], acD = depois.niveis[i + 1];
    if (m.paredes === a.paredes && acA?.paredes === acD?.paredes) return m;
    let r = m;
    const por = new Map(m.paredes.map((p) => [p.id, p]));
    if (m.paredes !== a.paredes) {
      if (m.pilares === a.pilares && m.pilares.length) r = { ...r, pilares: m.pilares.map((p) => { const q = levado(p.p, a.paredes, por); return q === p.p ? p : { ...p, p: q }; }) };
      if (m.vigas === a.vigas && m.vigas.length) r = { ...r, vigas: m.vigas.map((v) => { const p = levado(v.a, a.paredes, por), q = levado(v.b, a.paredes, por); return p === v.a && q === v.b ? v : { ...v, a: p, b: q }; }).filter((v) => dist(v.a, v.b) > 0.05) };
    }
    if (m.telhados === a.telhados) {
      const op = telhadoDaCasa(a, acA, coberta);
      if (op) r = { ...r, telhados: telhadoAutomatico({ ...r, telhados: [] }, op, acD).telhados.map((t, k) => (a.telhados[k] ? { ...t, id: a.telhados[k].id } : t)) };
      else if (m.telhados.length) { const ts = m.telhados.map((t) => bordas(t, a.paredes, por)); if (ts.some((t, k) => t !== m.telhados[k])) r = { ...r, telhados: ts }; }
    }
    if (r !== m) igual = false;
    return r;
  });
  return igual ? depois : { ...depois, niveis };
}
export const comBeiral = (t: Telhado): Ret => ({ x: t.x - t.beiral, y: t.y - t.beiral, w: t.w + 2 * t.beiral, d: t.d + 2 * t.beiral });
/** Área em planta e inclinada. Onde duas peças se cruzam, conta uma vez só. */
export function areaTelhado(ts: Telhado[]): { planta: number; inclinada: number; porPeca: Map<string, { planta: number; inclinada: number }> } {
  const rs = ts.map(comBeiral), xs = [...new Set(rs.flatMap((r) => [r.x, r.x + r.w]))].sort((a, b) => a - b), ys = [...new Set(rs.flatMap((r) => [r.y, r.y + r.d]))].sort((a, b) => a - b);
  const por = new Map(ts.map((t) => [t.id, { planta: 0, inclinada: 0 }]));
  let planta = 0, inclinada = 0;
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2, k = rs.findIndex((r) => cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.d);
    if (k < 0) continue;
    const a = (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]), s = a * Math.hypot(1, ts[k].incl / 100), p = por.get(ts[k].id)!;
    planta += a; inclinada += s; p.planta += a; p.inclinada += s;
  }
  return { planta, inclinada, porPeca: por };
}
/** Altura do ponto mais alto sobre a base do telhado. */
export const alturaTelhado = (t: Telhado) => { const vao = t.eixo === 'x' ? t.d : t.w; return t.tipo === 'laje' ? 0.5 : ((t.tipo === 'uma' ? vao : vao / 2) * t.incl) / 100; };
/** Ponta da cumeeira que entra em outra peça do telhado não tem oitão nem beiral à vista. */
export function pontasLivres(t: Telhado, ts: Telhado[]): [boolean, boolean] {
  // Só conta como escondida a ponta que cabe inteira dentro da outra peça.
  const cob = (s: number) => ts.some((o) => {
    if (o.id === t.id) return false;
    const [s0, s1, c0, c1, m0, m1] = t.eixo === 'x' ? [o.x, o.x + o.w, o.y, o.y + o.d, t.y, t.y + t.d] : [o.y, o.y + o.d, o.x, o.x + o.w, t.x, t.x + t.w];
    return s > s0 + 0.02 && s < s1 - 0.02 && m0 >= c0 - 0.02 && m1 <= c1 + 0.02;
  });
  return t.eixo === 'x' ? [!cob(t.x), !cob(t.x + t.w)] : [!cob(t.y), !cob(t.y + t.d)];
}

/* ================= estrutura ================= */

/** Vão máximo entre pilares na sugestão (m). */
export const VAO_MAX = 4;
/**
 * Sugere pilares nos cantos, nos encontros e no máximo a cada 4 m, e uma viga em cima de cada parede e de cada limite aberto.
 * Serve para medir custo; não substitui o cálculo de um engenheiro. Refaz só o que ela mesma sugeriu antes.
 */
export function sugerirEstrutura(n: Nivel): Nivel {
  const base = n.paredes.filter((p) => ['bloco14', 'bloco9', 'macico', 'vidro', 'aberto'].includes(p.tipo) && compDe(p) > 0.3);
  const pilares: Pilar[] = n.pilares.filter((p) => !p.auto), vigas: Viga[] = n.vigas.filter((v) => !v.auto);
  const por = (p: Pt, min: number) => { if (!pilares.some((x) => dist(x.p, p) < min)) pilares.push({ id: novoId('i'), p: [r2(p[0]), r2(p[1])], w: 0.14, d: 0.26, auto: true }); };
  const an = analisar(n.paredes);
  an.fora.forEach((f) => f.eixo.forEach((p) => por(p, 0.8)));
  // Encontros de paredes que não estão em linha reta.
  const viz = an.nos.map(() => [] as Pt[]);
  const ids = n.paredes.filter((p) => p.tipo !== 'muro' && compDe(p) > 1e-6);
  an.arestas.forEach((e) => { if (ids[e.par].tipo === 'drywall') return; viz[e.u].push(uni(an.nos[e.u], an.nos[e.v])); viz[e.v].push(uni(an.nos[e.v], an.nos[e.u])); });
  an.nos.forEach((p, i) => { if (viz[i].length >= 2 && viz[i].some((u) => Math.abs(cruz(u, viz[i][0])) > 0.1)) por(p, 2.2); });
  for (const w of base) {
    const u = uni(w.a, w.b), L = compDe(w);
    const nela = pilares.map((p) => ({ t: esc([p.p[0] - w.a[0], p.p[1] - w.a[1]], u), d: noTrecho(p.p, w.a, w.b).d })).filter((x) => x.d < 0.2).map((x) => Math.max(0, Math.min(L, x.t))).sort((a, b) => a - b);
    const marcos = [...new Set([0, ...nela, L])];
    for (let i = 0; i + 1 < marcos.length; i++) {
      const vao = marcos[i + 1] - marcos[i], k = Math.ceil(vao / VAO_MAX - 1e-6);
      for (let j = 1; j < k; j++) { const t = marcos[i] + (vao * j) / k; por(mais(w.a, u, posicaoLivre(n, w.id, t, 0.2) ?? t), 0.8); }
    }
    if (!vigas.some((v) => (dist(v.a, w.a) < TOL && dist(v.b, w.b) < TOL) || (dist(v.a, w.b) < TOL && dist(v.b, w.a) < TOL))) vigas.push({ id: novoId('v'), a: w.a, b: w.b, h: 0.3, auto: true });
  }
  return { ...n, pilares, vigas };
}

/* ================= entrada de dados (arquivo, IA, versão antiga) ================= */

const num = (v: unknown, pad: number, lo = -1e4, hi = 1e4) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : pad; };
const ponto = (v: unknown): Pt | null => (Array.isArray(v) && Number.isFinite(Number(v[0])) && Number.isFinite(Number(v[1])) && v[0] != null && v[1] != null ? [Number(v[0]), Number(v[1])] : null);
const um = <T extends string>(v: unknown, em: Record<T, unknown>, pad: T): T => (typeof v === 'string' && Object.hasOwn(em, v) ? (v as T) : pad);
type Cru = Record<string, unknown>;
const lista = (v: unknown): Cru[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') as Cru[] : []);
const prontas = new WeakSet<object>();

/** Aceita qualquer coisa e devolve uma casa válida (a mesma referência quando já passou por aqui). */
export function normCasa(d0: unknown): Casa {
  const d = (d0 && typeof d0 === 'object' ? d0 : {}) as Cru;
  if (prontas.has(d)) return d as unknown as Casa;
  const b = novaCasa(), txt = (v: unknown, p: string) => (typeof v === 'string' && v.trim() ? v : p);
  const ids = new Set<string>(), id = (v: unknown, pre: string) => { let i = typeof v === 'string' && v ? v : novoId(pre); if (ids.has(i)) i = novoId(pre); ids.add(i); return i; };
  const niveis = lista(d.niveis).map((n, k): Nivel => {
    const paredes = lista(n.paredes).flatMap((p): Parede[] => { const a = ponto(p.a), e = ponto(p.b); return a && e && dist(a, e) >= 0.05 ? [{ id: id(p.id, 'p'), a, b: e, tipo: um(p.tipo, PAREDES, 'bloco14'), ...(p.h != null ? { h: num(p.h, 2.7, 0.1, 12) } : {}), ...(typeof p.cor === 'string' ? { cor: p.cor } : {}) }] : []; });
    const tem = new Set(paredes.map((p) => p.id));
    const nv: Nivel = {
      id: id(n.id, 'n'), nome: txt(n.nome, k ? `${k}º andar` : 'Térreo'), h: num(n.h, 2.7, 2, 8), laje: um(n.laje, LAJES, 'nenhuma'), paredes,
      aberturas: lista(n.aberturas).flatMap((o): Abertura[] => {
        if (!tem.has(String(o.parede))) return [];
        const jan = o.tipo === 'janela', mod = jan ? um(o.modelo, JANELAS, 'correr2') : um(o.modelo, PORTAS, 'interna'), m = jan ? JANELAS[mod as ModeloJanela] : PORTAS[mod as ModeloPorta];
        return [{ id: id(o.id, jan ? 'j' : 'o'), parede: String(o.parede), pos: num(o.pos, 0, 0), tipo: jan ? 'janela' : 'porta', modelo: mod, w: num(o.w, m.w, 0.3, 12), h: num(o.h, m.h, 0.3, 6), peit: num(o.peit, jan ? JANELAS[mod as ModeloJanela].peit : 0, 0, 4), ...(o.lado ? { lado: true } : {}), ...(o.inv ? { inv: true } : {}) }];
      }),
      comodos: lista(n.comodos).flatMap((c): Comodo[] => { const p = ponto(c.p); if (!p) return []; const nome = txt(c.nome, 'Cômodo'), uso = um(c.uso, USOS, usoDe(nome)); return [{ id: id(c.id, 'c'), p, nome, uso, piso: um(c.piso, PISOS, USOS[uso].piso), parede: um(c.parede, ACABAMENTOS, 'pintura'), forro: um(c.forro, FORROS, 'auto') }]; }),
      pilares: lista(n.pilares).flatMap((x): Pilar[] => { const p = ponto(x.p); return p ? [{ id: id(x.id, 'i'), p, w: num(x.w, 0.14, 0.1, 2), d: num(x.d, 0.26, 0.1, 2), ...(x.auto ? { auto: true } : {}) }] : []; }),
      vigas: lista(n.vigas).flatMap((x): Viga[] => { const a = ponto(x.a), e = ponto(x.b); return a && e && dist(a, e) > 0.05 ? [{ id: id(x.id, 'v'), a, b: e, h: num(x.h, 0.3, 0.1, 2), ...(x.auto ? { auto: true } : {}) }] : []; }),
      escadas: lista(n.escadas).flatMap((x): Escada[] => { const p = ponto(x.p); return p ? [{ id: id(x.id, 'e'), p, w: num(x.w, 0.9, 0.6, 4), tipo: x.tipo === 'U' ? 'U' : 'reta', rot: num(x.rot, 0, -360, 360) }] : []; }),
      moveis: lista(n.moveis).flatMap((x): Movel[] => { const p = ponto(x.p), t = um(x.tipo, MOVEIS, 'mesa'); return p ? [{ id: id(x.id, 'm'), tipo: t, p, w: num(x.w, MOVEIS[t].w, 0.2, 30), d: num(x.d, MOVEIS[t].d, 0.2, 30), rot: num(x.rot, 0, -360, 360) }] : []; }),
      telhados: lista(n.telhados).flatMap((x): Telhado[] => (num(x.w, 0) > 0.3 && num(x.d, 0) > 0.3 ? [{ id: id(x.id, 't'), x: num(x.x, 0), y: num(x.y, 0), w: num(x.w, 1), d: num(x.d, 1), tipo: um(x.tipo, TELHADOS, 'duas'), eixo: x.eixo === 'y' ? 'y' : 'x', incl: num(x.incl, 30, 0, 200), beiral: num(x.beiral, 0.6, 0, 3), telha: um(x.telha, TELHAS, 'ceramica') }] : [])),
    };
    return sincronizar(ajustarAberturas(nv));
  });
  const inc = (d.incl ?? {}) as Cru, rt = (d.rates ?? {}) as Cru, lt = d.lote as Cru | undefined;
  const out: Casa = {
    title: txt(d.title, b.title), niveis: niveis.length ? niveis : b.niveis, fundacao: um(d.fundacao, FUNDACOES, b.fundacao), padrao: um(d.padrao, PADROES, b.padrao), regiao: um(d.regiao, REGIOES, b.regiao),
    incl: { eletrica: inc.eletrica !== false, hidraulica: inc.hidraulica !== false, pintura: inc.pintura !== false, moveis: inc.moveis === true },
    labor: d.labor !== false, margin: num(d.margin, 0, 0, 200), currency: um<Currency>(d.currency, { BRL: 1, USD: 1, EUR: 1 }, 'BRL'), rates: { USD: num(rt.USD, 5.5, 0.01, 1e3), EUR: num(rt.EUR, 6, 0.01, 1e3) },
    ...(Number.isFinite(d.ratesAt) ? { ratesAt: d.ratesAt as number } : {}),
    ...(lt && num(lt.w, 0) > 1 && num(lt.d, 0) > 1 ? { lote: { x: num(lt.x, 0), y: num(lt.y, 0), w: num(lt.w, 10), d: num(lt.d, 20) } } : {}),
    ...(d.prices && typeof d.prices === 'object' ? { prices: Object.fromEntries(Object.entries(d.prices as Cru).filter(([, v]) => Number.isFinite(Number(v)) && Number(v) >= 0).map(([k, v]) => [k, Number(v)])) } : {}),
    ...(Array.isArray(d.extras) ? { extras: lista(d.extras).map((x) => ({ t: txt(x.t, 'Item'), qty: num(x.qty, 1, 0, 1e7), unit: txt(x.unit, 'un'), price: num(x.price, 0, 0, 1e9), ...(typeof x.cat === 'string' ? { cat: x.cat } : {}) })) } : {}),
    ...(typeof d.preview === 'string' ? { preview: d.preview } : {}),
  };
  prontas.add(out);
  return out;
}
/** Marca uma casa editada pelo estúdio (já válida) para não ser normalizada de novo a cada quadro. */
export const casaPronta = (c: Casa) => { prontas.add(c); return c; };
