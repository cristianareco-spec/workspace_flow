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
/** Portas feitas para dar para fora: aguentam chuva e têm fechadura de rua. */
export const PORTAS_DA_RUA: ModeloPorta[] = ['externa', 'aluminio', 'correr', 'portao'];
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

/** Pilares de concreto armado, em metros. O primeiro some dentro da parede de bloco de 14 cm. Medida de estudo: quem dimensiona é o engenheiro. */
export const PILARES = {
  p14x26: { label: 'Pilar 14 × 26 cm', w: 0.14, d: 0.26 }, p14x40: { label: 'Pilar 14 × 40 cm', w: 0.14, d: 0.4 }, p20x20: { label: 'Pilar 20 × 20 cm', w: 0.2, d: 0.2 },
  p20x40: { label: 'Pilar 20 × 40 cm', w: 0.2, d: 0.4 }, p30x30: { label: 'Pilar 30 × 30 cm', w: 0.3, d: 0.3 },
} as const;
export type ModeloPilar = keyof typeof PILARES;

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
  /** largura de antes de uma parede encolher o vão: volta a ela assim que couber */ quer?: number;
  /** altura e peitoril do modelo, numa parede mais baixa que ele: volta a eles quando a parede subir */ alta?: [number, number];
};
export type Comodo = { id: string; /** ponto dentro do cômodo: é o que liga nome e acabamento à área */ p: Pt; nome: string; uso: Uso; piso: Piso; parede: Acabamento; forro: Forro; /** vão que um cômodo deixou para trás ao mudar de lugar: cede o espaço até alguém mexer nele */ sobra?: true };
export type Pilar = { id: string; p: Pt; w: number; d: number; auto?: boolean };
export type Viga = { id: string; a: Pt; b: Pt; h: number; auto?: boolean };
export type Escada = { id: string; p: Pt; w: number; tipo: 'reta' | 'U'; rot: number };
export type Movel = { id: string; tipo: TipoMovel; p: Pt; w: number; d: number; rot: number; /** posto pelo trama e ainda não mexido: sai do caminho de uma porta nova */ auto?: boolean };
export type Telhado = { id: string; x: number; y: number; w: number; d: number; tipo: TipoTelhado; /** direção da cumeeira */ eixo: 'x' | 'y'; /** inclinação em % */ incl: number; beiral: number; telha: Telha };
export type Nivel = {
  id: string; nome: string; /** pé-direito: do piso ao teto (m) */ h: number; /** laje em cima deste pavimento */ laje: Laje; /** a laje veio com a platibanda e sai com ela */ lajeAuto?: boolean;
  paredes: Parede[]; aberturas: Abertura[]; comodos: Comodo[]; pilares: Pilar[]; vigas: Viga[]; escadas: Escada[]; moveis: Movel[]; telhados: Telhado[];
};
export type Lote = { x: number; y: number; w: number; d: number };
export type Casa = {
  title: string; niveis: Nivel[]; fundacao: Fundacao; padrao: Padrao; regiao: Regiao; lote?: Lote;
  /** a pessoa escolheu o padrão: trocar de modelo não muda */
  padraoMeu?: boolean;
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
/** Duas direções que se afastam menos que isto contam como a mesma reta. */
const RETA = 0.02;
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const compDe = (p: { a: Pt; b: Pt }) => dist(p.a, p.b);
const uni = (a: Pt, b: Pt): Pt => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const cruz = (u: Pt, v: Pt) => u[0] * v[1] - u[1] * v[0];
const esc = (u: Pt, v: Pt) => u[0] * v[0] + u[1] * v[1];
const mais = (p: Pt, u: Pt, k = 1): Pt => [p[0] + u[0] * k, p[1] + u[1] * k];
const menos = (p: Pt, q: Pt): Pt => [p[0] - q[0], p[1] - q[1]];
const rumo = (p: { a: Pt; b: Pt }) => uni(p.a, p.b);
const r2 = (v: number) => Math.round(v * 1000) / 1000;
const ponto1 = (p: Pt): Pt => [r2(p[0]), r2(p[1])];
export const espDe = (p: Parede) => PAREDES[p.tipo].esp;
type Reta = { a: Pt; b: Pt };
/** Um ponto visto de uma parede: metros ao longo dela e metros para o lado. */
export const visto = ({ a, b }: Reta) => { const u = uni(a, b); return (p: Pt): Pt => { const x = p[0] - a[0], y = p[1] - a[1]; return [x * u[0] + y * u[1], u[0] * y - u[1] * x]; }; };
/** Está na mesma linha, com folga de 10 cm? */
export const naLinha = (r: Reta) => { const ver = visto(r); return (q: Reta) => Math.abs(ver(q.a)[1]) < 0.1 && Math.abs(ver(q.b)[1]) < 0.1; };
/** Vãos que cortam uma parede, com `pos` medida nela: os dela e os de outra na mesma linha, emendada ou desenhada em cima. */
export function vaosDe(n: Nivel, p: Parede): Abertura[] {
  const ver = visto(p), junto = naLinha(p);
  return n.aberturas.flatMap((o) => { if (o.parede === p.id) return [o]; const q = n.paredes.find((x) => x.id === o.parede); return q && junto(q) ? [{ ...o, pos: ver(centroAbertura(q, o))[0] }] : []; });
}
/** Altura de uma parede em pé: a dela, ou até o teto; muro nasce com 2 m. */
export const alturaDe = (n: Pick<Nivel, 'h'>, p: Pick<Parede, 'h' | 'tipo'>) => p.h ?? (p.tipo === 'muro' ? 2 : n.h);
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
/** A parte de um contorno que fica de um lado da reta de `a` a `b`: `s` 1 é o lado de dentro de um contorno anti-horário. */
const doLado = (R: Pt[], a: Pt, b: Pt, s: number): Pt[] => {
  const lado = (p: Pt) => s * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
  return R.flatMap((p, k) => { const q = R[(k + 1) % R.length], x = lado(p), y = lado(q), t = x / (x - y), m: Pt = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; return x >= 0 ? (y >= 0 ? [q] : [m]) : y >= 0 ? [m, q] : []; });
};
/** A parte de um contorno que cai dentro de um polígono convexo: um vão de escada, um retângulo. */
export function recorte(poly: Pt[], convexo: Pt[]): Pt[] { const s = Math.sign(areaSinal(convexo)); return convexo.reduce<Pt[]>((R, a, i) => doLado(R, a, convexo[(i + 1) % convexo.length], s), poly); }
/** Área que dois contornos de qualquer forma têm em comum: cada um vira um leque de triângulos com sinal. */
export function areaComum(p: Pt[], q: Pt[]): number {
  const leque = (r: Pt[]) => { const s = Math.sign(areaSinal(r)); return r.slice(1, -1).map((b, i) => { const t = [r[0], b, r[i + 2]]; return { t, s: s * Math.sign(areaSinal(t)) }; }).filter((x) => x.s); }, B = leque(q);
  return leque(p).reduce((m, a) => m + B.reduce((k, b) => k + a.s * b.s * areaDe(recorte(a.t, b.t)), 0), 0);
}
/** O que sobra de peças convexas quando se tira delas um vão convexo: também peças convexas, sem sobrepor. */
export function semVao(pecas: Pt[][], vao: Pt[]): Pt[][] {
  // Vão sem área (três pontos na mesma reta) não tira nada.
  const s = Math.sign(areaSinal(vao)); if (Math.abs(areaSinal(vao)) < 1e-7) return pecas;
  return pecas.flatMap((r) => {
    if (Math.abs(areaSinal(recorte(r, vao))) < 1e-7) return [r];
    const fora: Pt[][] = []; let resto = r;
    vao.forEach((a, i) => { const b = vao[(i + 1) % vao.length], x = doLado(resto, a, b, -s); if (Math.abs(areaSinal(x)) > 1e-7) fora.push(x); resto = doLado(resto, a, b, s); });
    return fora;
  });
}
/**
 * Contorno que se cruza, em voltas simples. Duas paredes mais juntas do que a espessura delas viram o contorno do cômodo
 * do avesso naquele trecho; essa volta sai, e fica só o que é dele. Se ela cai dentro do cômodo, é um buraco nele.
 */
export function voltas(poly: Pt[], furos: Pt[][] = []): { poly: Pt[]; furos: Pt[][] }[] {
  const s = Math.sign(areaSinal(poly)), limpa = (r: Pt[]) => r.filter((p, i) => dist(p, r[(i + 1) % r.length]) > 1e-6), fila = [limpa(poly)], cheias: Pt[][] = [], vazias = [...furos];
  proxima: for (let r = fila.pop(); r; r = fila.pop()) {
    const N = r.length;
    for (let i = 0; i < N; i++) for (let j = i + 2; j < N - (i ? 0 : 1); j++) {
      const a = r[i], b = r[(i + 1) % N], c = r[j], d = r[(j + 1) % N], u: Pt = [b[0] - a[0], b[1] - a[1]], v: Pt = [d[0] - c[0], d[1] - c[1]], k = cruz(u, v), q: Pt = [c[0] - a[0], c[1] - a[1]];
      if (Math.abs(k) < 1e-9) continue;
      const x = cruz(q, v) / k, y = cruz(q, u) / k; if (x < -1e-6 || x > 1 + 1e-6 || y < -1e-6 || y > 1 + 1e-6) continue;
      const m: Pt = [a[0] + u[0] * x, a[1] + u[1] * x]; fila.push(limpa([...r.slice(0, i + 1), m, ...r.slice(j + 1)]), limpa([m, ...r.slice(i + 1, j + 1)])); continue proxima;
    }
    if (N > 2 && Math.abs(areaSinal(r)) > 1e-4) (s * areaSinal(r) > 0 ? cheias : vazias).push(r);
  }
  const meio = (r: Pt[]): Pt => [r.reduce((v, q) => v + q[0], 0) / r.length, r.reduce((v, q) => v + q[1], 0) / r.length];
  return cheias.map((r) => ({ poly: r, furos: vazias.filter((b) => dentroDe(meio(b), r)) }));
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
  const fecha = (g: Ponta[], passam: Ponta[], c: Pt) => {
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
  };
  const encosta: { q: Ponta; em: string[] }[] = [], ehMuro = (q: Ponta) => q.p.tipo === 'muro';
  for (const g of grupos) {
    const c = g[0].em;
    // Paredes que passam direto por aqui (encontro em T): entram nos dois sentidos e não mudam.
    const passam: Ponta[] = solidas.filter((p) => !g.some((q) => q.p.id === p.id)).flatMap((p) => {
      const k = noTrecho(c, p.a, p.b);
      if (k.d > TOL || dist(c, p.a) <= TOL || dist(c, p.b) <= TOL) return [];
      const u = uni(p.a, p.b), m = espDe(p) / 2;
      return [{ p, fim: 0 as const, em: k.q, u, m, passa: true }, { p, fim: 1 as const, em: k.q, u: [-u[0], -u[1]] as Pt, m, passa: true }];
    });
    // O muro é mais baixo que a casa: as paredes fecham o canto sem ele, até o topo, e a ponta do muro encosta nelas.
    const casa = g.filter((q) => !ehMuro(q)), muros = g.filter(ehMuro);
    if (!casa.length || !muros.length) { fecha(g, passam, c); continue; }
    if (casa.length === 1 && !passam.length) {
      const [q] = casa, t = (p: Pt) => (p[0] - q.em[0]) * q.u[0] + (p[1] - q.em[1]) * q.u[1];
      fecha(g, [], c); const ate = Math.max(-Math.max(...muros.map((w) => w.m)), Math.min(0, t(q.esq!), t(q.dir!))), n: Pt = [-q.u[1], q.u[0]], fim = mais(q.em, q.u, ate); q.esq = mais(fim, n, q.m); q.dir = mais(fim, n, -q.m); q.meio = undefined;
    } else fecha(casa, passam.filter((q) => !ehMuro(q)), c);
    muros.forEach((q) => { q.meio = undefined; encosta.push({ q, em: [...casa, ...passam].filter((x) => !ehMuro(x)).map((x) => x.p.id) }); });
  }
  const out = new Map<string, Pt[]>();
  const poe = (i: number) => { const a = pontas[i], b = pontas[i + 1]; out.set(a.p.id, [a.dir!, b.esq!, ...(b.meio ? [b.meio] : []), b.dir!, a.esq!, ...(a.meio ? [a.meio] : [])]); };
  for (let i = 0; i < pontas.length; i += 2) if (!ehMuro(pontas[i])) poe(i);
  for (const { q, em } of encosta) {
    // Cada lado do muro começa onde a linha dele sai das paredes da casa.
    const n: Pt = [-q.u[1], q.u[0]], sai = (k: number): Pt => {
      const o = mais(q.em, n, k), de = mais(q.em, n, k * 0.98), faixas = em.flatMap((id) => { const r = out.get(id)!, ts = r.flatMap((a, i) => { const b = r[(i + 1) % r.length], x = cruz(q.u, [a[0] - de[0], a[1] - de[1]]), y = cruz(q.u, [b[0] - de[0], b[1] - de[1]]); if (x > 0 === y > 0) return []; const s = x / (x - y); return [(a[0] + (b[0] - a[0]) * s - de[0]) * q.u[0] + (a[1] + (b[1] - a[1]) * s - de[1]) * q.u[1]]; }).sort((a, b) => a - b); return ts.flatMap((t, i) => (i % 2 ? [] : [[t, ts[i + 1] ?? t]])); }).sort((a, b) => a[0] - b[0]);
      let t = 0; for (const [a, b] of faixas) if (a <= t + 0.05 && b > t) t = b;
      return mais(o, q.u, t);
    };
    q.esq = sai(q.m); q.dir = sai(-q.m);
  }
  for (let i = 0; i < pontas.length; i += 2) if (ehMuro(pontas[i])) poe(i);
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
  const no = (p: Pt) => { let m = -1, md = TOL_NO; for (let i = 0; i < nos.length; i++) { if (Math.abs(nos[i][0] - p[0]) > md || Math.abs(nos[i][1] - p[1]) > md) continue; const d = dist(p, nos[i]); if (d <= md) { m = i; md = d; } } if (m < 0) { nos.push(p); m = nos.length - 1; } return m; };
  const pontas = paredes.map((p) => [no(p.a), no(p.b)]);
  // Divide cada parede onde outra encosta ou cruza. O encontro é o mesmo nó para as duas, senão o cômodo não fecha.
  const cortes = pontas.map(([a, b]): [number, number][] => [[0, a], [1, b]]), cx = paredes.map((p) => [Math.min(p.a[0], p.b[0]), Math.max(p.a[0], p.b[0]), Math.min(p.a[1], p.b[1]), Math.max(p.a[1], p.b[1])]);
  for (let i = 0; i < paredes.length; i++) for (let j = 0; j < paredes.length; j++) {
    const e = cx[i], f = cx[j];
    if (i === j || e[1] + TOL_NO < f[0] || f[1] + TOL_NO < e[0] || e[3] + TOL_NO < f[2] || f[3] + TOL_NO < e[2]) continue;
    const p = paredes[i], q = paredes[j];
    [q.a, q.b].forEach((x, k) => { const c = noTrecho(x, p.a, p.b); if (c.d <= TOL_NO) cortes[i].push([c.t, pontas[j][k]]); });
    if (j > i) {
      const x = cruzaRetas(p.a, uni(p.a, p.b), q.a, uni(q.a, q.b));
      if (x) { const k = noTrecho(x, p.a, p.b), m = noTrecho(x, q.a, q.b); if (k.d < 1e-6 && m.d < 1e-6) { const v = no(x); cortes[i].push([k.t, v]); cortes[j].push([m.t, v]); } }
    }
  }
  const arestas: Analise['arestas'] = [], ja = new Map<string, number>();
  cortes.forEach((cs, i) => {
    // Encontro de outras a poucos centímetros também corta esta: duas paredes coladas têm de passar pelos mesmos nós.
    const p = paredes[i], [x0, x1, y0, y1] = cx[i];
    nos.forEach((e, v) => { if (e[0] < x0 - TOL_NO || e[0] > x1 + TOL_NO || e[1] < y0 - TOL_NO || e[1] > y1 + TOL_NO || cs.some((c) => c[1] === v)) return; const c = noTrecho(e, p.a, p.b); if (c.d <= TOL_NO) cs.push([c.t, v]); });
    const ids = cs.sort((a, b) => a[0] - b[0]).map((c) => c[1]);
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
  type Volta = { g: number; eixo: Pt[]; poly: Pt[]; lados: Lado[]; s: number; /** está fora das paredes desta volta? */ livre: (p: Pt) => boolean };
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
    // Vale a linha da própria parede: o nó junta pontas a até 8 cm e entortaria o lado.
    const L = volta.map((e) => {
      const p = paredes[arestas[e.k].par], w = uni(p.a, p.b), v = uni(nos[e.de], nos[e.para]), d = esc(w, v) < 0 ? ([-w[0], -w[1]] as Pt) : w, pe = (q: Pt) => mais(p.a, w, esc([q[0] - p.a[0], q[1] - p.a[1]], w));
      return { a: pe(nos[e.de]), b: pe(nos[e.para]), d, n: [-d[1], d[0]] as Pt, m: espDe(p) / 2, id: p.id };
    });
    const ini: Pt[] = [], fim: Pt[] = [];
    L.forEach((e, i) => {
      const ant = (i - 1 + L.length) % L.length, w = L[ant];
      const x = cruzaRetas(mais(w.a, w.n, w.m), w.d, mais(e.a, e.n, e.m), e.d);
      // Quase em linha reta e de espessuras diferentes, as faces só se cruzariam lá longe: fica um degrau no encontro.
      if (x && (esc(w.d, e.d) < 0 || dist(x, e.a) <= 4 * Math.max(w.m, e.m))) { fim[ant] = x; ini[i] = x; } else { fim[ant] = mais(e.a, w.n, w.m); ini[i] = mais(e.a, e.n, e.m); }
    });
    const poly: Pt[] = [], lados: Lado[] = [];
    L.forEach((e, i) => {
      if (!poly.length || dist(poly[poly.length - 1], ini[i]) > 1e-6) poly.push(ini[i]);
      if (dist(ini[i], fim[i]) > 1e-6) poly.push(fim[i]);
      lados.push({ parede: e.id, a: ini[i], b: fim[i], len: dist(ini[i], fim[i]) });
    });
    if (poly.length > 1 && dist(poly[0], poly[poly.length - 1]) < 1e-6) poly.pop();
    voltas.push({ g: grupo.get(u0)!, eixo: volta.map((e) => nos[e.de]), poly: semColineares(poly), lados, s: areaSinal(volta.map((e) => nos[e.de])), livre: (p) => L.every((e) => noTrecho(p, e.a, e.b).d > e.m - 0.02) });
  }
  const dentroV = voltas.filter((v) => v.s > 0), foraV = voltas.filter((v) => v.s < 0);
  const faces: (Face & { g: number; bruta: Pt[]; livre: Volta['livre'] })[] = dentroV.map((v) => ({ g: v.g, bruta: v.eixo, livre: v.livre, poly: v.poly, furos: [], area: areaSinal(v.poly), per: perDe(v.poly), lados: v.lados, c: [0, 0] as Pt }));
  const fora: Analise['fora'] = [];
  for (const v of foraV) {
    const mae = faces.filter((f) => f.g !== v.g && dentroDe(v.eixo[0], f.bruta)).sort((a, b) => a.area - b.area)[0];
    if (mae) { mae.furos.push(v.poly); mae.area -= areaDe(v.poly); mae.per += perDe(v.poly); mae.lados = [...mae.lados, ...v.lados]; } else fora.push({ poly: v.poly, eixo: semColineares(v.eixo, 0.01), lados: v.lados });
  }
  // Onde as paredes ocupam o lugar todo, o contorno recuado vira do avesso ou sai para fora delas: não é cômodo.
  const boas: Face[] = faces.filter((f) => f.area >= 0.25).map((f) => ({ ...f, c: miolo(f.poly, f.furos) })).filter((f) => dentroDe(f.c, f.bruta) && f.livre(f.c)).map(({ poly, furos, area, per, lados, c }) => ({ poly, furos, area, per, lados, c }))
    .sort((a, b) => (Math.abs(a.c[1] - b.c[1]) > 0.5 ? a.c[1] - b.c[1] : a.c[0] - b.c[0]));
  const out: Analise = { faces: boas, fora, nos, arestas };
  cacheAnalise.set(todas, out);
  return out;
}
/** Tira os pontos que seguem em linha reta. `folga`: quanto o encontro no meio de uma parede inclinada pode sair da reta por arredondamento. */
function semColineares(p: Pt[], folga = 0) {
  const o = p.filter((q, i) => { const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length]; return dist(a, q) > 1e-6 && Math.abs(cruz(uni(a, q), uni(q, b))) > 1e-4 && noTrecho(q, a, b).d >= folga; });
  return o.length >= 3 ? o : p;
}
/** Ponto confortável dentro do contorno (centro, ou o mais longe das bordas quando o centro cai fora). */
function miolo(poly: Pt[], furos: Pt[][]): Pt {
  const bordas = [poly, ...furos].flatMap((r) => r.map((a, i): [Pt, Pt] => [a, r[(i + 1) % r.length]]));
  let cx = 0, cy = 0, s = 0;
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], k = a[0] * b[1] - b[0] * a[1]; s += k; cx += (a[0] + b[0]) * k; cy += (a[1] + b[1]) * k; });
  let melhor: Pt = [r2(cx / (3 * s || 1)), r2(cy / (3 * s || 1))], mf = 0;
  const prova = (p: Pt, peso = 1) => {
    if (!dentroDe(p, poly) || furos.some((f) => dentroDe(p, f))) return;
    let d = Infinity;
    for (const [a, b] of bordas) { d = Math.min(d, noTrecho(p, a, b).d * peso); if (d <= mf + 1e-6) return; }
    mf = d; melhor = p;
  };
  // Sem canto para dentro, o centro sempre ganha.
  prova(melhor, 1.6);
  if (mf && !furos.length && poly.every((p, i) => cruz(menos(poly[(i + 1) % poly.length], p), menos(poly[(i + 2) % poly.length], poly[(i + 1) % poly.length])) * s >= -1e-9)) return melhor;
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) prova([r2(x0 + ((x1 - x0) * i) / 14), r2(y0 + ((y1 - y0) * j) / 14)]);
  // Anel e corredor estreitos passam entre os pontos da grade: de cada lado, vai reto para dentro e para no meio do caminho até a borda da frente.
  if (!mf) for (const [a, b] of bordas) for (const k of [0.5, 0.2, 0.8, 0.03, 0.97]) {
    const u = uni(a, b), v: Pt = [-u[1], u[0]], e = mais(a, u, dist(a, b) * k);
    const longe = Math.min(...bordas.map(([c, d]) => { const x = cruzaRetas(e, v, c, uni(c, d)), t = x && noTrecho(x, c, d).d < 1e-6 ? esc(menos(x, e), v) : 0; return t > 1e-6 ? t : Infinity; }));
    if (longe < Infinity) prova(ponto1(mais(e, v, longe / 2)));
  }
  return melhor;
}
export const comodosDe = (paredes: Parede[]) => analisar(paredes).faces;
/** O ponto está no chão do cômodo, fora das ilhas dele. */
export const naFace = (p: Pt, f: Face) => dentroDe(p, f.poly) && !f.furos.some((h) => dentroDe(p, h));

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

/** Cômodo que se abriu: perdeu uma parede e saiu da conta, mas ainda tem parede nos outros lados. O que virou parte de outro, ou foi tirado, não entra. */
export function abertosDe(n: Nivel, amb = ambientes(n)): Comodo[] {
  const vivos = new Set(amb.map((a) => a.c.id)), lados = (p: Pt) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([x, y]) => n.paredes.some((w) => {
    if (w.tipo === 'muro') return false;
    const e = x ? 1 : 0, f = 1 - e, a = w.a[e] - p[e], b = w.b[e] - p[e]; if (a * b > 0 || a === b) return false;
    const d = (w.a[f] + ((w.b[f] - w.a[f]) * a) / (a - b) - p[f]) * (x + y); return d > 0 && d < 12;
  })).length;
  return n.comodos.filter((c) => !vivos.has(c.id) && !amb.some((a) => dentroDe(c.p, a.f.poly)) && lados(c.p) > 2);
}

const RE_USO: [RegExp, Uso][] = [
  [/banh|lavabo|wc|toalete/i, 'banheiro'], [/su[ií]te|quarto|dorm/i, 'quarto'], [/cozinha|copa/i, 'cozinha'], [/servi[cç]o|lavander|despensa|dep[oó]sito/i, 'servico'],
  [/circula|corredor|hall|escada/i, 'circulacao'], [/escrit|home ?office|est[uú]dio|ateli/i, 'escritorio'], [/garag|carro/i, 'garagem'],
  [/varanda|sacada|gourmet|alpendre|deck|terra[cç]o|pergolado/i, 'varanda'], [/sala|estar|jantar|living|tv/i, 'sala'],
];
export const usoDe = (nome: string): Uso => RE_USO.find(([r]) => r.test(nome))?.[1] ?? 'outro';
/** Piso, parede e teto com que cada uso começa. */
const acabamentoDe = (uso: Uso): Pick<Comodo, 'piso' | 'parede' | 'forro'> => ({ piso: USOS[uso].piso, parede: uso === 'banheiro' ? 'azulejo' : uso === 'cozinha' || uso === 'servico' ? 'meia' : 'pintura', forro: uso === 'garagem' ? 'nenhum' : 'auto' });
export const novoComodo = (nome: string, p: Pt, uso: Uso = usoDe(nome)): Comodo => ({ id: novoId('c'), p, nome, uso, ...acabamentoDe(uso) });
/** Outro uso para o cômodo. O acabamento acompanha, menos o que a pessoa já tinha escolhido. */
export function comUso(c: Comodo, uso: Uso): Comodo {
  const era = acabamentoDe(c.uso), x = acabamentoDe(uso);
  return { ...c, uso, piso: c.piso === era.piso ? x.piso : c.piso, parede: c.parede === era.parede ? x.parede : c.parede, forro: c.forro === era.forro ? x.forro : c.forro };
}
/** O nome diz o uso até a pessoa dizer outro: "Quarto 2" que vira "Banheiro" passa a ter azulejo e hidráulica. */
export const comNome = (c: Comodo, nome: string): Comodo => { const u = usoDe(nome); return { ...(u !== 'outro' && (c.uso === 'outro' || usoDe(c.nome) === c.uso) ? comUso(c, u) : c), nome }; };
export const forroDe = (n: Pick<Nivel, 'laje'>, c: Comodo): Exclude<Forro, 'auto'> => (c.forro === 'auto' ? (n.laje === 'nenhuma' ? 'gesso' : 'laje') : c.forro === 'laje' && n.laje === 'nenhuma' ? 'gesso' : c.forro);

/**
 * Depois de mexer nas paredes: cada cômodo reencontra o seu nome. Conta quais paredes ele tinha antes e onde
 * estava o ponto de dentro. Nomes sem cômodo ficam guardados no fim da lista e voltam se a parede voltar.
 */
export function sincronizar(n: Nivel, antes?: Nivel): Nivel {
  const faces = comodosDe(n.paredes);
  const velhas = new Map((antes ? ambientes(antes) : []).map((a) => [a.c.id, { ps: new Set(a.f.lados.map((l) => l.parede)), area: a.f.area }]));
  const pares: { i: number; c: Comodo; s: number }[] = [];
  faces.forEach((f, i) => {
    const meu = new Set(f.lados.map((l) => l.parede));
    n.comodos.forEach((c, k) => {
      const v = velhas.get(c.id);
      let igual = 0, tam = 0;
      if (v) { let com = 0; v.ps.forEach((x) => { if (meu.has(x)) com++; }); igual = com / (v.ps.size + meu.size - com || 1); tam = Math.min(v.area, f.area) / Math.max(v.area, f.area); }
      const dentro = naFace(c.p, f);
      if (dentro || igual >= 0.5) pares.push({ i, c, s: igual * 2 + tam * 0.4 + (dentro ? 0.7 : 0) - k * 1e-6 });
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

/** Portas e janelas continuam no mesmo lugar do mundo quando a ponta da parede anda. As de uma parede que andou inteira vão com ela. */
function seguirParede(n: Nivel, antes: Nivel, junto?: Map<string, Pt>): Nivel {
  if (!n.aberturas.length || n.paredes === antes.paredes) return n;
  const por = new Map(n.paredes.map((p) => [p.id, p])), era = new Map(antes.paredes.map((p) => [p.id, p]));
  return { ...n, aberturas: n.aberturas.map((o) => {
    const p = por.get(o.parede), v = era.get(o.parede);
    if (!p || !v || p === v) return o;
    const pos = r2(esc(menos(mais(mais(v.a, rumo(v), o.pos), junto?.get(p.id) ?? [0, 0]), p.a), rumo(p)));
    return Math.abs(pos - o.pos) < 1e-3 ? o : { ...o, pos };
  }) };
}
/** Duas paredes no mesmo lugar viram uma. A de verdade vence o limite aberto, a mais grossa vence a mais fina e, no empate, fica a mais comprida; da outra resta só o que sobra. */
function juntar(n: Nivel): Nivel {
  // O muro não fecha cômodo: perde para as paredes da casa e divide o lugar com o limite aberto, que fecha.
  const forca = (p: Parede) => (p.tipo === 'aberto' ? 0 : p.tipo === 'muro' ? 0.01 : espDe(p));
  const fs = n.paredes.map((p, i) => ({ p, i, u: rumo(p), L: compDe(p), f: forca(p) })).sort((x, y) => y.f - x.f || y.L - x.L || x.i - y.i);
  const ficam: typeof fs = [], vira = new Map<string, { p: Parede; de: number }[]>();
  for (const x of fs) {
    let livres: Faixa[] = [[0, x.L]];
    for (const o of ficam) {
      if (x.f === 0 && o.p.tipo === 'muro') continue;
      const t = faixaEm(x.p.a, x.u, x.L, o.p);
      if (t && t[1] - t[0] > 0.051) livres = tira(livres, t);
    }
    if (livres.length === 1 && livres[0][1] - livres[0][0] === x.L) { ficam.push(x); continue; }
    const ps = livres.map(([de, ate], k) => ({ de, p: { ...x.p, id: k ? novoId('p') : x.p.id, a: de ? ponto1(mais(x.p.a, x.u, de)) : x.p.a, b: ate < x.L ? ponto1(mais(x.p.a, x.u, ate)) : x.p.b } }));
    vira.set(x.p.id, ps); ps.forEach(({ p }) => ficam.push({ ...x, p, L: compDe(p) }));
  }
  if (!vira.size) return n;
  let m: Nivel = { ...n, paredes: n.paredes.flatMap((p) => vira.get(p.id)?.map((x) => x.p) ?? [p]), aberturas: n.aberturas.filter((o) => !vira.has(o.parede)) };
  for (const o of n.aberturas) {
    const ps = vira.get(o.parede); if (!ps) continue;
    const era = n.paredes.find((p) => p.id === o.parede)!, c = mais(era.a, rumo(era), o.pos), dela = ps.find((x) => o.pos - o.w / 2 > x.de - 0.01 && o.pos + o.w / 2 < x.de + compDe(x.p) + 0.01);
    const q = dela?.p ?? m.paredes.find((p) => p.tipo !== 'aberto' && faixaEm(era.a, rumo(era), compDe(era), p) && noTrecho(c, p.a, p.b).d <= TOL);
    const s = q ? esc(menos(c, q.a), rumo(q)) : 0, pos = dela ? r2(s) : q ? posicaoLivre(m, q.id, s, o.w) : null;
    if (q && pos != null) m = { ...m, aberturas: [...m.aberturas, naParede(o, era, q, pos)] };
  }
  return m;
}
/** Menor largura de uma porta ou janela (m). */
const VAO_MIN = 0.4;
/** Cada abertura dentro da sua parede e sem outra por cima, nem parede encostada no meio dela. Quando duas disputam o lugar, fica a que a pessoa acabou de mudar; a outra vai para o lugar livre mais perto, encolhe ou sai. */
function acertarAberturas(n: Nivel, antes?: Nivel): Nivel {
  if (!n.aberturas.length) return n;
  if (antes) n = crescerNaAltura(n);
  const por = new Map(n.paredes.map((p) => [p.id, p])), era = new Map((antes?.aberturas ?? []).map((o) => [o.id, o]));
  let mudou = false;
  const na = new Map<string, { o: Abertura; i: number; s: number; w0: number }[]>();
  n.aberturas.forEach((o, i) => {
    const p = por.get(o.parede), L = p && p.tipo !== 'aberto' ? compDe(p) : 0;
    if (L < 0.5) { mudou = true; return; }
    const [pa, pb] = pontasDe(n, p!).map((x) => Math.max(0.05, x)), w = Math.min(o.w, r2(L - pa - pb));
    // Canto entortado pode deixar a parede sem lugar para o vão: menor que 40 cm não é porta nem janela.
    if (w < Math.min(o.w, VAO_MIN)) { mudou = true; return; }
    const pos = Math.max(w / 2 + pa, Math.min(L - w / 2 - pb, o.pos)), igual = Math.abs(pos - o.pos) < 1e-3 && w === o.w, v = era.get(o.id);
    if (!igual) mudou = true;
    const x = { o: igual ? o : { ...o, pos: r2(pos), w }, i, w0: o.w, s: v && (v.w !== o.w || v.parede !== o.parede) ? 2 : igual ? 1 : 0 }, g = na.get(o.parede);
    if (g) g.push(x); else na.set(o.parede, [x]);
  });
  const lista: { o: Abertura; i: number }[] = [];
  for (const [id, g] of na) {
    const ficam: typeof g = [], encostam = ocupado({ paredes: n.paredes, aberturas: [] }, id);
    for (const x of g.length > 1 ? g.sort((a, b) => b.s - a.s || a.i - b.i) : g) {
      if (ficam.some((y) => Math.abs(y.o.pos - x.o.pos) < (y.o.w + x.o.w) / 2 - 0.01) || encostam.some(([a, b]) => a < x.o.pos + x.o.w / 2 - 0.01 && b > x.o.pos - x.o.w / 2 + 0.01)) {
        mudou = true;
        const aqui = { paredes: n.paredes, aberturas: ficam.map((y) => y.o) };
        let w = x.o.w, pos = posicaoLivre(aqui, x.o.parede, x.o.pos, w);
        while (pos == null && w > VAO_MIN) { w = Math.max(VAO_MIN, r2(w - 0.05)); pos = posicaoLivre(aqui, x.o.parede, x.o.pos, w); }
        if (pos == null) continue;
        x.o = { ...x.o, pos, w };
      }
      if (x.w0 - x.o.w > 0.005) x.o = { ...x.o, quer: Math.max(x.w0, x.o.quer ?? 0) };
      ficam.push(x);
    }
    // A parede que estreitou uma porta saiu da frente: ela volta à largura de antes, ali mesmo. Abrir o projeto não muda nada.
    if (antes) for (const x of ficam) {
      const o = x.o, q = o.quer; if (!q || q <= o.w) continue;
      const aqui = { paredes: n.paredes, aberturas: ficam.filter((y) => y !== x).map((y) => y.o) };
      for (let w = q; w > o.w + 0.005; w = r2(w - 0.05)) {
        const pos = posicaoLivre(aqui, id, o.pos, w); if (pos == null || Math.abs(pos - o.pos) > (w - o.w) / 2 + o.w * 0.2) continue;
        x.o = { ...o, pos, w }; if (w >= q) delete x.o.quer; mudou = true; break;
      }
    }
    lista.push(...ficam);
  }
  return mudou ? { ...n, aberturas: lista.sort((a, b) => a.i - b.i).map((x) => x.o) } : n;
}
/** Fecha uma edição: tira paredes que sumiram, junta as que se sobrepõem, acerta as aberturas e religa os cômodos. `junto`: quanto andou cada parede que se moveu inteira. */
export function fechar(n: Nivel, antes?: Nivel, junto?: Map<string, Pt>): Nivel {
  const ps = n.paredes.filter((p) => compDe(p) >= 0.05), m = ps.length === n.paredes.length ? n : { ...n, paredes: ps };
  return sincronizar(acertarAberturas(juntar(antes ? seguirParede(m, antes, junto) : m), antes), antes);
}

type Faixa = [number, number];
/** O que resta de vários trechos depois de tirar um; pedaço de até 5 cm não conta. */
const tira = (ts: Faixa[], [de, ate]: Faixa): Faixa[] => ts.flatMap(([x, y]): Faixa[] => (ate <= x || de >= y ? [[x, y]] : [[x, Math.min(y, de)], [Math.max(x, ate), y]])).filter(([x, y]) => y - x > 0.05);
/** Pedaço do trecho que sai de `a` na direção `u`, com comprimento `L`, onde a parede `q` está na mesma reta. */
function faixaEm(a: Pt, u: Pt, L: number, q: { a: Pt; b: Pt }, tol = TOL): Faixa | null {
  const p = menos(q.a, a), r = menos(q.b, a), tp = esc(p, u), tr = esc(r, u), sp = cruz(u, p), sr = cruz(u, r), de = Math.max(0, Math.min(tp, tr)), ate = Math.min(L, Math.max(tp, tr));
  if (ate <= de) return null;
  const s = (t: number) => Math.abs(sp + ((sr - sp) * (t - tp)) / (tr - tp));
  return s(de) <= tol && s(ate) <= tol ? [de, ate] : null;
}
/** Tira de um trecho o que já está coberto por paredes na mesma linha. */
export function sobra(a: Pt, b: Pt, outras: { a: Pt; b: Pt }[], tol = TOL): [Pt, Pt][] {
  const u = uni(a, b), L = dist(a, b);
  return outras.reduce((ts, q) => { const t = faixaEm(a, u, L, q, tol); return t ? tira(ts, t) : ts; }, [[0, L]] as Faixa[]).map(([x, y]) => [mais(a, u, x), mais(a, u, y)]);
}
export function inserirParede(n: Nivel, a: Pt, b: Pt, tipo: TipoParede = 'bloco14'): Nivel {
  if (dist(a, b) < 0.05) return n;
  let base = n.paredes;
  const casa = tipo !== 'aberto' && tipo !== 'muro';
  // Parede de verdade por cima de um limite aberto: fica a parede.
  if (casa) base = base.flatMap((p) => {
    if (p.tipo !== 'aberto') return [p];
    const s = sobra(p.a, p.b, [{ a, b }]);
    return s.length === 1 && Math.abs(dist(...s[0]) - compDe(p)) < 1e-6 ? [p] : s.map(([x, y], i) => ({ ...p, id: i ? novoId('p') : p.id, a: ponto1(x), b: ponto1(y) }));
  });
  const novas = sobra(a, b, base.filter((p) => p.tipo !== (tipo === 'muro' ? 'aberto' : 'muro'))).map(([x, y]) => ({ id: novoId('p'), a: ponto1(x), b: ponto1(y), tipo }));
  if (!novas.length && base === n.paredes) return n;
  return fechar({ ...n, paredes: [...base, ...novas] }, n);
}
/** Abre só um trecho das paredes que passam por ali: ele vira limite aberto, sem porta nem janela. O resto da parede fica como era, com as aberturas no lugar. */
export function abrirTrecho(n: Nivel, a: Pt, b: Pt): Nivel {
  const u = uni(a, b), L = dist(a, b), paredes: Parede[] = []; let { aberturas } = n, mudou = false;
  for (const p of n.paredes) {
    const t = p.tipo === 'aberto' || p.tipo === 'muro' || L < 0.05 ? null : faixaEm(a, u, L, p); if (!t || t[1] - t[0] < 0.05) { paredes.push(p); continue; }
    const v = rumo(p), C = compDe(p), [x, y] = t.map((k) => esc(menos(mais(a, u, k), p.a), v)).sort((i, j) => i - j), x0 = x < 0.05 ? 0 : x, x1 = y > C - 0.05 ? C : y;
    // A parede que sobra guarda o nome dela. Se nada sobra, é o limite aberto que guarda.
    const partes = ([[0, x0, false], [x0, x1, true], [x1, C, false]] as [number, number, boolean][]).filter(([i, j]) => j - i > 0.01), dona = partes.find((q) => !q[2]) ?? partes[0];
    const novas = partes.map((q) => ({ i: q[0], j: q[1], livre: q[2], p: { ...(q[2] ? { tipo: 'aberto' as const } : p), id: q === dona ? p.id : novoId('p'), a: q[0] ? ponto1(mais(p.a, v, q[0])) : p.a, b: q[1] < C ? ponto1(mais(p.a, v, q[1])) : p.b } }));
    paredes.push(...novas.map((q) => q.p)); mudou = true;
    // Na parte que guarda o nome, quem conta a abertura a partir do começo novo é `seguirParede`, dentro de `fechar`.
    aberturas = aberturas.flatMap((o) => { if (o.parede !== p.id) return [o]; const q = novas.find((k) => o.pos >= k.i && o.pos <= k.j); return q && !q.livre ? [q.p.id === p.id ? o : { ...o, parede: q.p.id, pos: o.pos - q.i }] : []; });
  }
  return mudou ? fechar({ ...n, paredes, aberturas }, n) : n;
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

/* ---------- mover ---------- */

type Fim = 'a' | 'b';
type Virada = { era: Parede; p: Parede };
const FINS: Fim[] = ['a', 'b'];
const outro = (f: Fim): Fim => (f === 'a' ? 'b' : 'a');
/** Ponta da parede que está neste encontro (a mais perto, se as duas estiverem). */
const naPonta = (p: Parede, e: Pt): Fim | null => { const a = dist(p.a, e), b = dist(p.b, e); return Math.min(a, b) > TOL_NO ? null : a <= b ? 'a' : 'b'; };
const toca = (e: Pt, p: { a: Pt; b: Pt }) => noTrecho(e, p.a, p.b).d <= TOL_NO;
/** O ponto trazido para a reta da parede. */
const naReta = (q: Parede, p: Pt) => mais(q.a, rumo(q), esc(menos(p, q.a), rumo(q)));
/** Parede no prumo da planta: horizontal ou vertical. */
const aprumada = (p: { a: Pt; b: Pt }) => Math.abs(p.a[0] - p.b[0]) < 0.002 || Math.abs(p.a[1] - p.b[1]) < 0.002;
/** Muda a ponta da parede de lugar, sem tirar do prumo a que é aprumada. */
function comPonta(q: Parede, f: Fim, p: Pt): Parede {
  const o = q[outro(f)], x = r2(p[0]), y = r2(p[1]);
  return { ...q, [f]: Math.abs(q.a[0] - q.b[0]) < 0.002 && Math.abs(x - o[0]) < 0.003 ? [o[0], y] : Math.abs(q.a[1] - q.b[1]) < 0.002 && Math.abs(y - o[1]) < 0.003 ? [x, o[1]] : [x, y] };
}
/** Onde uma parede encosta num trecho: pela ponta, passando pelo começo dele ou cruzando. */
function encontroCom(q: Parede, a: Pt, b: Pt): Pt | null {
  for (const f of FINS) if (toca(q[f], { a, b })) return q[f];
  const k = noTrecho(a, q.a, q.b); if (k.d <= TOL_NO) return k.q;
  const x = cruzaRetas(a, uni(a, b), q.a, rumo(q));
  return x && noTrecho(x, a, b).d < 1e-6 && noTrecho(x, q.a, q.b).d < 1e-6 ? x : null;
}
/**
 * Leva as paredes `ids`, que estão na mesma reta, para o lado: vale só a parte de `d` no esquadro delas. Quem encosta nelas pela ponta
 * vai junto, esticando ou encolhendo na própria direção. Quem continua em linha reta fica no lugar, e o caminho dela até a parede que
 * andou ganha o pedaço que faltar, para nenhum cômodo se abrir. `presas` vão junto de qualquer jeito; `firme` é o ponto exato em que a primeira delas termina.
 */
function andar(ps: Parede[], ids: string[], d: Pt, presas: string[] = [], firme?: Pt): Parede[] {
  const grupo = ps.filter((p) => ids.includes(p.id)), fora = ps.filter((p) => !ids.includes(p.id));
  if (!grupo.length) return ps;
  const u = rumo(grupo[0]), nn: Pt = [-u[1], u[0]], k = esc(d, nn), muro = grupo[0].tipo === 'muro', anda = (p: Pt) => mais(p, nn, k);
  const pts = grupo.flatMap((w) => FINS.map((f) => ({ w, f, t: esc(w[f], u) }))).sort((x, y) => x.t - y.t), ini = pts[0], fim = pts[pts.length - 1], W = { a: ini.w[ini.f], b: fim.w[fim.f] };
  // Solta de tudo: anda livre, para qualquer lado.
  if (!fora.some((q) => encontroCom(q, W.a, W.b) || toca(W.b, q))) return ps.map((p) => (ids.includes(p.id) ? { ...p, a: ponto1(mais(p.a, d)), b: ponto1(mais(p.b, d)) } : p));

  const abre = (q: Parede) => Math.abs(cruz(u, rumo(q))), daCasa = (q: Parede) => q.tipo !== 'muro', leva = (q: Parede) => !muro || !daCasa(q) || presas.includes(q.id), exata = (q?: Parede) => !!firme && q?.id === presas[0];
  // A quase paralela esticaria demais para continuar reta: fica, como a que segue em linha.
  const segue = (q: Parede) => leva(q) && (abre(q) >= 0.5 || exata(q));
  // Emendas podem ter um degrau de centímetros: cada parede do grupo segue na sua própria linha.
  const dona = (p: Pt) => (grupo.length < 2 ? grupo[0] : grupo.reduce((m, w) => (noTrecho(p, w.a, w.b).d < noTrecho(p, m.a, m.b).d ? w : m)));
  const pe = (p: Pt) => anda(naReta(dona(p), p)), alvo = (q: Parede, e: Pt): Pt => (exata(q) ? firme! : cruzaRetas(anda(dona(e).a), rumo(dona(e)), q.a, rumo(q)) ?? pe(e));
  const puxa: { q: Parede; f: Fim; p: Pt; /** a parede que andou toma o lugar dela */ some?: boolean }[] = [], liga: { a: Pt; b: Pt; tipo: TipoParede }[] = [], cobre: Pt[] = [], trilhos: { a: Pt; b: Pt }[] = [], doMeio: { q: Parede; f: Fim; p: Pt }[] = [];
  // Presa numa paralela que não anda, a centímetros daqui: em vez de encolher, é atravessada.
  const deOutra = (q: Parede, f: Fim) => !presas.includes(q.id) && esc(menos(q[outro(f)], q[f]), nn) * k > 0 && fora.some((o) => o !== q && abre(o) < RETA && noTrecho(q[f], o.a, o.b).d < noTrecho(q[f], dona(q[f]).a, dona(q[f]).b).d - 0.005);
  // Puxa a vizinha até a linha nova. A parede que andou tem de chegar até ela.
  const vem = ({ q, f }: { q: Parede; f: Fim }) => { const p = alvo(q, q[f]); puxa.push({ q, f, p }); cobre.push(p); };
  const vemNoMeio = (q: Parede, f: Fim) => { const x = { q, f, p: alvo(q, q[f]) }; puxa.push(x); doMeio.push(x); };

  const ponta = ({ w, f }: (typeof pts)[number], s: 1 | -1): Pt => {
    const e = w[f], sai: Pt = [u[0] * s, u[1] * s], nota = (q: Parede) => (exata(q) ? 8 : 0) + (daCasa(q) ? 4 : 0) + (aprumada(q) ? 2 : 0) + abre(q);
    const aqui = fora.flatMap((q) => { const g = exata(q) && dist(q.b, e) <= TOL_NO ? 'b' : naPonta(q, e); return g && segue(q) && !deOutra(q, g) ? [{ q, f: g }] : []; }).sort((x, y) => nota(y.q) - nota(x.q));
    const passa = fora.find((q) => abre(q) >= 0.5 && (muro || daCasa(q)) && toca(e, q) && !aqui.some((x) => x.q === q));
    const atras = ({ q, f: g }: (typeof aqui)[number]) => esc(menos(q[outro(g)], e), nn) * k < 0, cruzada = (x: (typeof aqui)[number]) => abre(x.q) >= 0.5;
    // O trilho por onde a ponta corre, de E até X: a parede em que ela encosta, de preferência a do lado para onde anda, ou o esquadro.
    const guia = passa ?? (aqui.find((x) => cruzada(x) && daCasa(x.q) && !atras(x)) ?? aqui.find(cruzada))?.q, v = guia ? rumo(guia) : nn, naLinha = (q: Parede) => Math.abs(cruz(v, rumo(q))) < RETA;
    const E = (guia && cruzaRetas(e, u, guia.a, v)) || e, X = cruzaRetas(anda(e), u, E, v) ?? anda(e), D = uni(E, X), L = dist(E, X), em = (p: Pt) => esc(menos(p, E), D);
    trilhos.push({ a: E, b: X });
    if (passa) {
      const fim0 = em(passa.a) > em(passa.b) ? passa.a : passa.b;
      // Depois do fim dela, a mesma parede continua. O limite aberto não vira parede nem o contrário, se ali já é um canto.
      liga.push({ a: E, b: X, tipo: (w.tipo === 'aberto' || passa.tipo === 'aberto') && fora.some((q) => q !== passa && toca(fim0, q)) ? w.tipo : passa.tipo });
      aqui.filter((x) => presas.includes(x.q.id)).forEach(vem);
      return X;
    }
    const trilho = fora.filter((q) => segue(q) && naLinha(q) && Math.abs(cruz(D, menos(q.a, E))) <= TOL_NO).map((q) => { const g: Fim = em(q.a) < em(q.b) ? 'a' : 'b'; return { q, f: g, de: em(q[g]), ate: em(q[outro(g)]) }; }).sort((x, y) => x.de - y.de);
    const alcance = trilho.reduce((r, x) => (x.de <= r + TOL_NO ? Math.max(r, x.ate) : r), 0) + TOL_NO;
    // Quem fica parado e estava ligado a esta ponta: a que segue em linha reta e as que encostam no trilho pelo lado de fora. O trilho pode começar uns centímetros antes dela.
    const E0 = mais(E, D, Math.min(0, ...trilho.filter((x) => Math.abs(x.de) <= TOL_NO).map((x) => x.de))), param = fora.flatMap((q) => {
      const c = naLinha(q) || aqui.some((x) => x.q === q) ? null : encontroCom(q, E0, X); if (!c || em(c) > Math.min(alcance, L - 1e-6)) return [];
      const paraFora = Math.max(esc(menos(q.a, c), sai), esc(menos(q.b, c), sai)) > TOL_NO;
      return naPonta(q, E) || (paraFora && (muro || daCasa(q))) ? [{ q, s: em(c), paraFora }] : [];
    }).sort((x, y) => x.s - y.s), dela = param.filter((x) => muro || daCasa(x.q)), c = dela.find((x) => x.paraFora && x.s <= dela[0].s + TOL_NO) ?? dela[0];
    for (const x of param) if (x !== c && !daCasa(x.q)) liga.push({ a: mais(E, D, x.s), b: X, tipo: 'muro' });
    // Do lado para onde a parede anda, cada vizinha encolhe na própria reta. Do lado de trás uma se estica, e as outras continuam presas nela.
    const estica = aqui.find(atras);
    if (!c) { aqui.filter((x) => !atras(x) || Math.abs(cruz(rumo(x.q), rumo(estica!.q))) < RETA).forEach(vem); return X; }
    // De P em diante o trilho separa o que ficou para trás da parede e o lado de lá de quem ficou.
    const p0 = aqui.some((x) => atras(x) && !naLinha(x.q)) ? Math.min(0, c.s) : c.s, sc = Math.max(0, p0), P = mais(E, D, p0), vai = (q: Parede, p: Pt) => (exata(q) ? firme! : naReta(q, p));
    // Muro e limite aberto podem dividir o lugar: vale o que fecha cômodo.
    const chega = trilho.filter((x) => x.de < -TOL_NO && Math.abs(x.ate) <= TOL_NO), melhor = (xs: typeof trilho) => [...xs].sort((x, y) => nota(y.q) - nota(x.q))[0] as (typeof trilho)[number] | undefined;
    const frente = melhor(trilho.filter((x) => x.de <= sc + TOL_NO && x.ate > sc + TOL_NO)), tras = melhor(chega);
    // Limite aberto (ou nada) não separa: vale o tipo de quem já separava os mesmos dois lados.
    const nada = (x?: { q: Parede }) => !x || x.q.tipo === 'aberto' || !daCasa(x.q), tipo = muro ? 'muro' : frente?.q.tipo === 'aberto' && c.q.tipo === 'aberto' && nada(tras) ? 'aberto' : nada(frente) ? w.tipo : w.tipo === 'aberto' ? frente!.q.tipo : nada(tras) ? c.q.tipo : c.q.tipo === 'aberto' ? tras!.q.tipo : frente!.q.tipo;
    const serve = (x?: { q: Parede }) => !!x && (x.q.tipo === 'aberto') === (tipo === 'aberto') && daCasa(x.q) !== muro, fica = serve(frente) && !exata(frente!.q) && !exata(tras?.q), inteira = !!tras && (exata(tras.q) || (!fica && serve(tras)));
    for (const x of chega) if ((inteira && x === tras) || sc > TOL_NO) puxa.push({ q: x.q, f: outro(x.f), p: vai(x.q, inteira && x === tras ? X : P) });
    for (const x of trilho) if ((Math.abs(x.de) <= TOL_NO || Math.abs(x.de - sc) <= TOL_NO) && !(fica && x === frente && Math.abs(x.de - sc) <= TOL_NO)) puxa.push({ q: x.q, f: x.f, p: vai(x.q, fica && x === frente ? P : X), some: true });
    aqui.filter((x) => !naLinha(x.q) && (sc > TOL_NO || exata(x.q))).forEach(vem);
    liga.push({ a: P, b: X, tipo });
    return X;
  };
  const XA = ponta(ini, -1), XB = ponta(fim, 1), L0 = esc(menos(W.b, W.a), u), L1 = esc(menos(XB, XA), u);
  // As duas vizinhas se encontram antes de a parede chegar: ela acaba no encontro (o canto cortado puxado até o fim vira canto reto).
  if (L1 < -0.01 && L0 > TOL_NO) { const q = (k * L0) / (L0 - L1); return andar(ps, ids, [nn[0] * q, nn[1] * q], presas); }
  cobre.push(XA, XB);
  const perto = (q: Parede) => [...FINS].sort((f, g) => noTrecho(q[f], W.a, W.b).d - noTrecho(q[g], W.a, W.b).d)[0];
  for (const q of fora) {
    if (abre(q) < RETA) continue;
    const f = exata(q) ? 'b' : perto(q), e = q[f], noMeio = toca(e, dona(e)) && dist(e, W.a) > TOL_NO && dist(e, W.b) > TOL_NO;
    if (noMeio && deOutra(q, f)) continue;
    if (noMeio && segue(q)) vemNoMeio(q, f);
    else if (noMeio && leva(q) && daCasa(q) !== muro) {
      // Fica parada, a não ser que outra se estique por cima deste mesmo encontro.
      if (!fora.some((o) => { const g = segue(o) && (muro || daCasa(o)) && naPonta(o, e); return g && esc(menos(o[outro(g)], e), nn) * k < 0; })) liga.push({ a: e, b: pe(e), tipo: grupo[0].tipo });
    } else if (!noMeio && abre(q) >= 0.5) {
      // Cruza a parede com a ponta livre do outro lado: continua cruzando.
      const x = encontroCom(q, W.a, W.b), p = x && !naPonta(q, x) && !toca(W.a, q) && !toca(W.b, q) ? alvo(q, x) : null;
      if (x && p && dist(x, p) > 1e-6) { const D = uni(x, p), v0 = esc(menos(q.a, x), D) > 0 ? q.a : q.b; if (esc(menos(p, v0), D) > 0 && !fora.some((o) => o !== q && toca(v0, o))) liga.push({ a: x, b: p, tipo: q.tipo }); }
    }
  }

  // Quem encostava no pedaço que uma vizinha perdeu passa a encostar na parede que andou.
  for (const { q, f, p } of [...puxa]) if (esc(menos(p, q[f]), menos(q[outro(f)], q[f])) > 0) for (const o of fora) for (const g of FINS) if (o !== q && segue(o) && Math.abs(cruz(rumo(o), rumo(q))) >= RETA && noTrecho(o[g], q[f], p).d <= TOL_NO && !toca(o[g], W) && dist(o[g], p) > TOL_NO && !puxa.some((x) => x.q === o)) vemNoMeio(o, g);

  let out = fora;
  const virou = ({ q, f, p }: (typeof puxa)[number]) => esc(menos(q[f], q[outro(f)]), menos(p, q[outro(f)])) <= 0;
  for (const x of [...puxa].sort((a, b) => Number(virou(a)) - Number(virou(b)))) {
    const q = out.find((o) => o.id === x.q.id), o = q?.[outro(x.f)];
    if (!q || !o) continue;
    // Passou da outra ponta: fica do outro lado, só onde não há parede.
    const s = !virou(x) ? [[o, x.p]] : x.some ? [] : sobra(o, x.p, out.filter((r) => r !== q), TOL_NO);
    const r = s.length ? comPonta(comPonta(q, x.f, s[0][1]), outro(x.f), s[0][0]) : null;
    // Encolheu até caber num encontro só: não separa mais nada.
    out = r && (compDe(r) > TOL_NO || compDe(q) <= TOL_NO) ? out.map((y) => (y === q ? r : y)) : out.filter((y) => y !== q);
  }
  // Vão menor que isto cabe no próprio encontro. Um centímetro a menos que TOL_NO, para passos miúdos não perderem o contato antes de a ligação nascer.
  const vao = TOL_NO - 0.01;
  for (const x of liga) for (const [a, b] of dist(x.a, x.b) > vao ? sobra(x.a, x.b, x.tipo === 'muro' ? out : out.filter(daCasa), TOL_NO) : []) {
    if (dist(a, b) <= vao) continue;
    // Continua a parede que termina ali na mesma reta; sem nenhuma igual, nasce uma ligação.
    const v = uni(a, b), q = out.find((o) => o.tipo === x.tipo && Math.abs(cruz(rumo(o), v)) < 1e-3 && FINS.some((f) => dist(o[f], a) <= TOL && esc(menos(o[f], o[outro(f)]), v) > 0));
    out = q ? out.map((o) => (o === q ? comPonta(q, naPonta(q, a)!, naReta(q, b)) : o)) : [...out, { id: novoId('p'), a: ponto1(a), b: ponto1(b), tipo: x.tipo }];
  }
  // Entre duas paredes que não são paralelas, a que andou muda de largura, e a vizinha do meio pode passar da ponta dela: aí ela para na parede
  // que fecha aquele lado. Sem nenhuma no caminho, a que andou estica até ela.
  const largura = cobre.map((p) => esc(p, u)), de = Math.min(...largura) - TOL_NO, ate0 = Math.max(...largura) + TOL_NO;
  for (const { q, f, p } of doMeio) {
    if (esc(p, u) >= de && esc(p, u) <= ate0) continue;
    const eu = out.find((o) => o.id === q.id), c = trilhos.map((r) => cruzaRetas(q.a, rumo(q), r.a, uni(r.a, r.b))).find((x) => x && noTrecho(x, q[f], p).d < TOL && trilhos.some((r) => noTrecho(x, r.a, r.b).d < TOL) && out.some((o) => o !== eu && (muro || daCasa(o)) && toca(x, o)));
    if (eu && c) out = out.map((o) => (o === eu ? comPonta(eu, f, c) : o)); else cobre.push(p);
  }
  const por = new Map(out.map((p) => [p.id, p])), velhas = new Set(ps.map((p) => p.id)), ate = cobre.map((p) => esc(p, u)), A = mais(anda(W.a), u, Math.min(...ate) - esc(W.a, u)), B = mais(anda(W.b), u, Math.max(...ate) - esc(W.b, u));
  return [...ps.flatMap((p) => {
    if (!ids.includes(p.id)) return por.get(p.id) ?? [];
    let q: Parede = { ...p, a: ponto1(anda(p.a)), b: ponto1(anda(p.b)) };
    for (const [x, P] of [[ini, A], [fim, B]] as const) if (p === x.w) q = comPonta(q, x.f, mais(q.a, rumo(p), esc(menos(P, q.a), rumo(p))));
    return q;
  }), ...out.filter((p) => !velhas.has(p.id))];
}
/** A parede e as que continuam em linha reta com ela, emendadas ponta com ponta. */
function emLinha(ps: Parede[], w: Parede): string[] {
  const ids = [w.id], fila = [w];
  for (let q = fila.pop(); q; q = fila.pop()) for (const o of ps) if (!ids.includes(o.id) && (o.tipo === 'muro') === (w.tipo === 'muro') && Math.abs(cruz(rumo(q), rumo(o))) < RETA && (naPonta(o, q.a) || naPonta(o, q.b))) { ids.push(o.id); fila.push(o); }
  return ids;
}
const comIds = (ids: string[], d: Pt) => new Map(ids.map((id) => [id, d]));

/**
 * O limite aberto entre dois cômodos estica junto com a parede que anda, e o pedaço novo pode dar para a rua ou para a varanda.
 * Cômodo de dentro que não abria para fora continua fechado: ali entra parede, da mais grossa que encosta no pedaço.
 */
function semVaoNovo(n: Nivel, antes: Nivel): Nivel {
  const vaos = (z: Nivel) => { const uso = new Map(ambientes(z).map((a) => [a.c.id, a.c.uso])), rua = (q: string) => q === 'fora' || uso.get(q) === 'varanda' || uso.get(q) === 'garagem'; return divisas(z, 0.02).filter((d) => d.w.tipo === 'aberto' && rua(d.x) !== rua(d.y)).map((d) => ({ ...d, q: rua(d.x) ? d.y : d.x })); };
  const abria = new Set(vaos(antes).map((d) => d.q));
  return vaos(n).filter((d) => !abria.has(d.q)).reduce((z, { w, de, ate }) => {
    // A divisa vai de face a face; a parede, de encontro a encontro.
    const u = rumo(w), L = compDe(w), nos = [0, L, ...z.paredes.flatMap((p) => (p.id === w.id ? [] : [p.a, p.b])).flatMap((e) => { const c = noTrecho(e, w.a, w.b); return c.d <= TOL_NO ? [c.t * L] : []; })], no = (t: number) => nos.reduce((m, x) => (Math.abs(x - t) < Math.abs(m - t) ? x : m), Infinity);
    const a = mais(w.a, u, no(de)), b = mais(w.a, u, no(ate)), vizinhas = z.paredes.filter((p) => p.tipo !== 'aberto' && p.tipo !== 'muro' && (naPonta(p, a) || naPonta(p, b))).sort((p, q) => PAREDES[q.tipo].esp - PAREDES[p.tipo].esp);
    return inserirParede(z, a, b, vizinhas[0]?.tipo ?? 'bloco14');
  }, n);
}
/** Dois limites abertos em linha reta que voltaram a se encontrar, porque a parede entre eles sumiu, são um só de novo. */
function emendaAbertos(n: Nivel, antes: Nivel): Nivel {
  const ab = n.paredes.filter((p) => p.tipo === 'aberto'), era = new Map(antes.paredes.map((p) => [p.id, p]));
  for (const p of ab) for (const q of ab) {
    if (p === q || Math.abs(cruz(rumo(p), rumo(q))) >= RETA) continue;
    const f = FINS.find((x) => naPonta(q, p[x])), g = f && naPonta(q, p[f]), p0 = era.get(p.id), q0 = era.get(q.id);
    if (!f || !g || !p0 || !q0 || esc(menos(p[outro(f)], p[f]), menos(q[outro(g)], q[g])) >= 0 || FINS.some((x) => naPonta(q0, p0[x]))) continue;
    return emendaAbertos({ ...n, paredes: n.paredes.flatMap((x) => (x === p ? comPonta(p, f, q[outro(g)]) : x === q ? [] : x)) }, antes);
  }
  return n;
}
const daObra = (p: Parede) => p.tipo !== 'aberto' && p.tipo !== 'muro';
/** Acabamento de quem leva parede de verdade: nenhum cômodo passa a abrir para fora, e o limite aberto que ficou em dois volta a ser um. */
function semBuraco(m: Nivel, n: Nivel): Nivel {
  if (!n.paredes.some((p) => p.tipo === 'aberto')) return m;
  const v = semVaoNovo(m, n), z = emendaAbertos(v, n);
  return z === v ? v : fechar(z, v);
}
/** Anda com a parede. As vizinhas esticam junto; vizinha em linha reta fica onde está e ganha uma ligação. */
export function moverParede(n: Nivel, id: string, d: Pt): Nivel {
  const w = n.paredes.find((p) => p.id === id);
  if (!w || !(d[0] || d[1])) return n;
  const m = fechar({ ...n, paredes: andar(n.paredes, [id], d) }, n, comIds([id], d));
  return daObra(w) ? semBuraco(m, n) : m;
}
/** Leva um encontro para outro lugar, entortando: todas as paredes que terminam ali vão junto, e quem encosta no meio delas corre na própria direção até encostar de novo. */
export function moverPonto(n: Nivel, de: Pt, para: Pt): Nivel {
  const fim = ponto1(para), viram = new Map(n.paredes.flatMap((p): [string, Virada][] => { const a = dist(p.a, de) <= TOL_NO, b = dist(p.b, de) <= TOL_NO; return a || b ? [[p.id, { era: p, p: { ...p, a: a ? fim : p.a, b: b ? fim : p.b } }]] : []; }));
  if (!viram.size || dist(fim, de) < 1e-6) return n;
  const extra: Parede[] = [], feito = new Set<string>();
  // Quem não consegue encostar sem girar também leva junto quem encosta nela.
  for (let roda = [...viram.values()]; roda.length;) {
    const muda = new Map<Parede, Parede>();
    for (const { era, p } of roda) {
      const u = rumo(p), L = compDe(p), apoios = n.paredes.flatMap((q) => (viram.has(q.id) || (era.tipo === 'muro' && q.tipo !== 'muro') || Math.abs(cruz(rumo(era), rumo(q))) < RETA ? [] : FINS.filter((f) => toca(q[f], era)).map((f) => ({ q, f })))).sort((a, b) => Number(aprumada(b.q)) - Number(aprumada(a.q)));
      for (const x of apoios) {
        const e = x.q[x.f], juntos = apoios.filter((y) => !feito.has(y.q.id + y.f) && dist(y.q[y.f], e) <= TOL_NO); let y0: Pt | null = null;
        if (!juntos.includes(x)) continue;
        juntos.forEach((y) => feito.add(y.q.id + y.f));
        // Puxada na própria reta: quem encosta fica onde está, e o que a parede deixou de cobrir continua de pé.
        if (Math.abs(cruz(rumo(era), u)) < 1e-3) { if (!toca(e, p)) extra.push({ ...era, id: novoId('p'), a: fim, b: e }); continue; }
        for (const { q, f } of juntos) {
          const v = rumo(q), c = Math.abs(cruz(u, v)) >= 0.3 ? cruzaRetas(p.a, u, q.a, v) : null, t = c ? esc(menos(c, p.a), u) : noTrecho(e, era.a, era.b).t * L, cabe = c && t >= 0 && t <= L;
          // Quem divide o mesmo encontro continua junto; a aprumada só não sai do prumo.
          const y: Pt = y0 && !(cabe && aprumada(q)) ? y0 : mais(p.a, u, Math.max(0, Math.min(L, t)));
          y0 ??= y;
          // Encolheria, mas está presa mais de perto em outra que não anda: fica.
          if (esc(menos(y, q[f]), menos(q[outro(f)], q[f])) > 0 && n.paredes.some((o) => o !== q && !viram.has(o.id) && !juntos.some((j) => j.q === o) && toca(e, o))) continue;
          muda.set(q, comPonta(muda.get(q) ?? q, f, y));
        }
      }
    }
    roda = [...muda].map(([era, p]) => ({ era, p }));
    roda.forEach((x) => viram.set(x.era.id, x));
    roda = roda.filter((x) => Math.abs(cruz(rumo(x.era), rumo(x.p))) > 1e-3);
  }
  return fechar({ ...n, paredes: [...n.paredes.map((p) => viram.get(p.id)?.p ?? p), ...extra] }, n);
}
/** Puxa um canto sem entortar: quando ali só se encontram paredes no esquadro, cada direção anda para o seu lado. Fora disso, é o mesmo que moverPonto. */
export function moverCanto(n: Nivel, de: Pt, para: Pt): Nivel {
  const d = menos(para, de), aqui = n.paredes.filter((p) => naPonta(p, de)), daCasa = aqui.filter((p) => p.tipo !== 'muro'), passam = n.paredes.filter((p) => p.tipo !== 'muro' && !naPonta(p, de) && toca(de, p));
  // O canto da casa anda sem levar o muro que encosta nele; canto de muro anda com tudo.
  for (const ws of [daCasa, aqui]) {
    if (ws.length < 2) continue;
    const u = rumo(ws[0]), us = [...ws, ...passam].filter((p) => Math.abs(cruz(u, rumo(p))) < RETA), vs = [...ws, ...passam].filter((p) => Math.abs(esc(u, rumo(p))) < RETA);
    if (!vs.length || ws.some((p) => !us.includes(p) && !vs.includes(p))) continue;
    let ps = n.paredes; const junto = new Map<string, Pt>();
    for (const g of [us, vs]) { const v = rumo(g[0]), k = cruz(v, d), dg: Pt = [-v[1] * k, v[0] * k], ids = g.map((p) => p.id); if (Math.abs(k) > 5e-4) { ps = andar(ps, ids, dg, ws.map((p) => p.id)); ids.forEach((id) => junto.set(id, dg)); } }
    const m = fechar({ ...n, paredes: ps }, n, junto);
    return ws.some(daObra) ? semBuraco(m, n) : m;
  }
  return moverPonto(n, de, para);
}
/** Muda o comprimento de uma parede pela ponta `b`. O que está preso nessa ponta anda junto, reto. */
export function medirParede(n: Nivel, id: string, len: number): Nivel {
  const p = n.paredes.find((x) => x.id === id);
  if (!p || !(len >= 0.2)) return n;
  const v = rumo(p), fim = mais(p.a, v, len), abre = (q: Parede) => Math.abs(cruz(v, rumo(q))), daCasa = (q: Parede) => q.tipo !== 'muro';
  // O muro encosta na casa, não a empurra.
  const outras = n.paredes.filter((q) => q !== p && (daCasa(p) || !daCasa(q))), nesta = outras.filter((q) => noTrecho(p.b, q.a, q.b).d <= noTrecho(p.a, q.a, q.b).d + 1e-9);
  const presas = nesta.filter((q) => abre(q) >= (aprumada(q) ? RETA : 0.5) && (naPonta(q, p.b) || (daCasa(q) === daCasa(p) && toca(p.b, q)))), nota = (q: Parede) => (daCasa(q) ? 4 : 0) + (naPonta(q, p.b) ? 2 : 0) + abre(q) - noTrecho(p.b, q.a, q.b).d, w = presas.sort((x, y) => nota(y) - nota(x))[0];
  // O que a parede passou a ocupar deixa de ser de outra na mesma reta.
  const fim1 = (ps: Parede[], junto?: Map<string, Pt>) => fechar({ ...n, paredes: len <= compDe(p) ? ps : ps.flatMap((q) => (q.id === id || daCasa(q) !== daCasa(p) || !faixaEm(p.b, v, dist(p.b, fim), q) ? [q] : sobra(q.a, q.b, [{ a: p.b, b: fim }]).map(([a, b], i) => ({ ...q, id: i ? novoId('p') : q.id, a: ponto1(a), b: ponto1(b) })))) }, n, junto);
  // Ponta livre ou emendada em linha reta: a parede cresce ou encolhe sozinha. O que ela deixou de cobrir e segurava outra continua de pé.
  if (!w) {
    const d = menos(fim, p.b), emendas = nesta.filter((q) => naPonta(q, p.b));
    const ps = n.paredes.flatMap((q) => { if (q === p) return comPonta(p, 'b', fim); const f = emendas.includes(q) && naPonta(q, p.b); if (!f) return q; const reta = mais(q[f], rumo(q), esc(d, rumo(q))), e = aprumada(q) && dist(reta, fim) < TOL_NO - 0.01 ? reta : mais(q[f], d), o = q[outro(f)]; return esc(menos(q[f], o), menos(e, o)) <= 0 ? [] : comPonta(q, f, e); });
    const preso = len < compDe(p) ? Math.max(len, ...outras.flatMap((q) => { const e = !emendas.includes(q) && abre(q) >= RETA && encontroCom(q, p.a, p.b); return e ? esc(menos(e, p.a), v) : []; })) : len;
    return fim1([...ps, ...(preso > len + 0.06 ? sobra(fim, mais(p.a, v, preso), ps, TOL_NO) : []).map(([a, b]) => ({ ...p, id: novoId('p'), a: ponto1(a), b: ponto1(b) }))]);
  }
  const u = rumo(w), k = cruz(u, menos(fim, w.a)), d: Pt = [-u[1] * k, u[0] * k], ids = [...new Set(presas.filter((q) => Math.abs(cruz(u, rumo(q))) < RETA).flatMap((q) => emLinha(n.paredes, q)))];
  const m = fim1(andar(n.paredes, ids, d, [id, ...nesta.filter((q) => naPonta(q, p.b)).map((q) => q.id)], fim), comIds(ids, d));
  return daObra(w) ? semBuraco(m, n) : m;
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
    const m = { ...n, [l]: (n[l] as { id: string }[]).map((x) => (x.id === id ? { ...x, ...(l === 'comodos' ? { sobra: undefined } : l === 'moveis' ? { auto: undefined } : l === 'aberturas' ? { ...('w' in patch ? { quer: undefined } : {}), ...('h' in patch || 'peit' in patch ? { alta: undefined } : {}) } : {}), ...patch } : x)) } as Nivel;
    // Outro modelo escolhido nasce do tamanho que a parede deixa, como o que vem do catálogo.
    if (l === 'aberturas' && 'modelo' in patch) m.aberturas = m.aberturas.map((o) => { const p = o.id === id && m.paredes.find((x) => x.id === o.parede); return p ? naAltura(m, p, o) : o; });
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
/** Quanto as paredes das pontas ocupam desta: a abertura começa na face delas, não no eixo. */
function pontasDe(n: Pick<Nivel, 'paredes'>, p: Parede): [number, number] {
  const u = uni(p.a, p.b), meia = (e: Pt) => n.paredes.reduce((m, q) => {
    if (q.id === p.id || q.tipo === 'aberto') return m;
    const s = Math.abs(cruz(u, uni(q.a, q.b))); return s > 0.1 && noTrecho(e, q.a, q.b).d <= TOL_NO ? Math.max(m, espDe(q) / 2 / s) : m;
  }, 0);
  return [meia(p.a), meia(p.b)];
}
/** Posição livre mais perto da pedida para uma abertura de largura `w`; null quando não cabe. */
export function posicaoLivre(n: Pick<Nivel, 'paredes' | 'aberturas'>, id: string, pos: number, w: number, menos?: string, de = 0, ate = Infinity): number | null {
  const p = n.paredes.find((x) => x.id === id);
  if (!p || p.tipo === 'aberto') return null;
  const f = 0.05, [pa, pb] = pontasDe(n, p), lo = Math.max(pa, de) + f + w / 2, hi = Math.min(compDe(p) - pb, ate) - f - w / 2;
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
export function divisas(n: Nivel, minimo = 0.3) {
  const amb = ambientes(n), por = new Map(n.paredes.map((p) => [p.id, p]));
  const faixa = (l: Lado) => { const p = por.get(l.parede)!, u = uni(p.a, p.b); return [esc([l.a[0] - p.a[0], l.a[1] - p.a[1]], u), esc([l.b[0] - p.a[0], l.b[1] - p.a[1]], u)].sort((a, b) => a - b) as [number, number]; };
  const todos = [...amb.flatMap((a) => a.f.lados.map((l) => ({ q: a.c.id, w: l.parede, s: lado(l), i: faixa(l) }))), ...analisar(n.paredes).fora.flatMap((f) => f.lados.map((l) => ({ q: 'fora', w: l.parede, s: lado(l), i: faixa(l) })))];
  function lado(l: Lado) { const p = por.get(l.parede)!; return esc(uni(l.a, l.b), uni(p.a, p.b)) > 0; }
  const out: { x: string; y: string; w: Parede; de: number; ate: number }[] = [];
  for (let i = 0; i < todos.length; i++) for (let k = i + 1; k < todos.length; k++) {
    const a = todos[i], b = todos[k];
    if (a.w !== b.w || a.s === b.s || a.q === b.q) continue;
    const de = Math.max(a.i[0], b.i[0]), ate = Math.min(a.i[1], b.i[1]);
    if (ate - de > minimo) out.push({ x: a.q, y: b.q, w: por.get(a.w)!, de, ate });
  }
  return out;
}

/** Medida livre por dentro, de parede a parede. Degrau de até 16 cm é troca de espessura na parede, não outro canto. Cômodo em L ou torto não tem uma medida só. */
export function medidaLivre(f: Face): { w: number; d: number } | null {
  if (f.furos.length) return null;
  const F = 0.16, cx = ([0, 1] as const).map((k) => { const v = f.poly.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }), m = [[-Infinity, Infinity], [-Infinity, Infinity]];
  for (let i = 0; i < f.poly.length; i++) {
    const p = f.poly[i], q = f.poly[(i + 1) % f.poly.length], k = Math.abs(p[0] - q[0]) <= 1e-3 ? 0 : Math.abs(p[1] - q[1]) <= 1e-3 ? 1 : -1;
    if (k === -1) return null;
    if (Math.abs(p[1 - k] - q[1 - k]) <= F) continue;
    if (p[k] - cx[k][0] <= F) m[k][0] = Math.max(m[k][0], p[k]); else if (cx[k][1] - p[k] <= F) m[k][1] = Math.min(m[k][1], p[k]); else return null;
  }
  const [w, d] = m.map((x) => r2(x[1] - x[0]));
  return Number.isFinite(w) && Number.isFinite(d) ? { w, d } : null;
}
/** Muda a abertura de parede sem mexer no que se vê: na parede desenhada ao contrário, o lado e a dobradiça se invertem. */
export function naParede(o: Abertura, de: Parede, para: Parede, pos: number): Abertura {
  const { lado, inv, ...r } = o, vira = esc(uni(de.a, de.b), uni(para.a, para.b)) < 0;
  return { ...r, parede: para.id, pos, ...(!!lado !== vira ? { lado: true } : {}), ...(!!inv !== vira ? { inv: true } : {}) };
}
/** A abertura cabe na altura da parede: portão no muro, janela na meia-parede. O que ela perdeu fica guardado para quando a parede subir. */
function naAltura(n: Pick<Nivel, 'h'>, p: Parede, o: Abertura): Abertura {
  const { alta, ...r } = o, H = alturaDe(n, p), [h0, p0] = alta ?? [o.h, o.peit];
  if (p0 + h0 <= H + 1e-6) return alta ? { ...r, h: h0, peit: p0 } : o;
  const h = r2(Math.max(0.3, Math.min(h0, H - p0))), peit = r2(Math.min(p0, Math.max(0, H - h)));
  return alta && h === o.h && peit === o.peit ? o : { ...r, h, peit, alta: [h0, p0] };
}
/** Porta e janela que nasceram baixas numa parede baixa crescem até onde a de agora deixa. */
function crescerNaAltura(n: Nivel): Nivel {
  if (!n.aberturas.some((o) => o.alta)) return n;
  const os = n.aberturas.map((o) => { const p = o.alta && n.paredes.find((x) => x.id === o.parede); return p ? naAltura(n, p, o) : o; });
  return os.some((o, i) => o !== n.aberturas[i]) ? { ...n, aberturas: os } : n;
}
/** Abertura nova pronta para a parede: cabe na altura dela, e a porta abre da rua para dentro e da passagem para dentro do cômodo, com a dobradiça do lado da parede mais perto. */
export function comGiro(n: Nivel, nova: Abertura): Abertura {
  const p = n.paredes.find((x) => x.id === nova.parede), o = p ? naAltura(n, p, nova) : nova;
  if (!p || o.tipo !== 'porta' || o.modelo === 'correr' || o.modelo === 'portao' || o.modelo === 'vao') return o;
  const amb = ambientes(n), qs = ladosDaAbertura(n, o).map((q) => amb.find((a) => a.c.id === q)), posto = (a?: Ambiente) => (!a ? -3 : a.c.uso === 'varanda' ? -2 : a.c.uso === 'garagem' ? -1 : PASSAGEM[a.c.uso]);
  const d = posto(qs[1]) - posto(qs[0]), lado = d > 0 || (d === 0 && (qs[1]?.f.area ?? 0) > (qs[0]?.f.area ?? 0) + 0.5), f = qs[lado ? 1 : 0]?.f;
  // Da porta até o fim da parede, para cada lado, por dentro do cômodo.
  const u = uni(p.a, p.b), k = espDe(p) / 2, daPonta = (q: Pt): Pt => [q[0] - p.a[0], q[1] - p.a[1]], t = (q: Pt) => esc(daPonta(q), u);
  const trechos = (f?.poly ?? []).map((a, i): [Pt, Pt] => [a, f!.poly[(i + 1) % f!.poly.length]]).filter((l) => l.every((q) => Math.abs(cruz(u, daPonta(q)) - (lado ? -k : k)) < 0.03)).map((l) => [Math.min(...l.map(t)), Math.max(...l.map(t))] as [number, number]).sort((a, b) => a[0] - b[0]);
  let [de, ate] = [o.pos, o.pos];
  for (let v = 0; v < 2; v++) for (const [a, b] of trechos) if (a < ate + 0.05 && b > de - 0.05) { de = Math.min(de, a); ate = Math.max(ate, b); }
  const r = { ...o }; delete r.lado; delete r.inv;
  const inv = ate - o.pos < o.pos - de - 0.05, giro = (i: boolean): Abertura => ({ ...r, ...(lado ? { lado: true } : {}), ...(i ? { inv: true } : {}) });
  // A folha aberta não fica na frente de outra porta, se a dobradiça do outro lado resolve.
  const outras = n.aberturas.filter((x) => x.id !== o.id && x.tipo === 'porta').map((x) => ({ x, w: n.paredes.find((q) => q.id === x.parede)! })), tampa = (i: boolean) => { const fl = folha(p, giro(i)); return outras.some(({ x, w }) => noCaminho(w, x.pos, x.w, fl, 0.25)); };
  return giro(outras.length && tampa(inv) && !tampa(!inv) ? !inv : inv);
}
/** O chão que a folha da porta varre ao abrir. Vazio nas que correm ou não têm folha. */
function folha(p: Parede, o: Abertura): Pt[] {
  if (o.tipo !== 'porta' || o.modelo === 'correr' || o.modelo === 'portao' || o.modelo === 'vao') return [];
  const u = uni(p.a, p.b), s = o.inv ? -1 : 1, l = o.lado ? -1 : 1, em = (x: number, y: number): Pt => [p.a[0] + u[0] * (o.pos + x) - u[1] * y, p.a[1] + u[1] * (o.pos + x) + u[0] * y];
  return [em((-s * o.w) / 2, 0), ...[0, 30, 60, 90].map((g) => { const a = (g * Math.PI) / 180; return em(-s * (o.w / 2 - o.w * Math.cos(a)), l * o.w * Math.sin(a)); })];
}
/** O contorno `q` pega o chão de quem passa por esta porta, até `fundo` metros de cada lado? */
export function noCaminho(w: Parede, pos: number, larg: number, q: Pt[], fundo = 0.7): boolean {
  if (q.length < 3) return false;
  const u = uni(w.a, w.b), e = espDe(w) / 2, ks = [0.05, 0.25, 0.45, fundo].filter((k) => k <= fundo).map((k) => e + k);
  return ks.some((k) => [k, -k].some((y) => [-0.46, -0.23, 0, 0.23, 0.46].some((s) => dentroDe([w.a[0] + u[0] * (pos + s * larg) - u[1] * y, w.a[1] + u[1] * (pos + s * larg) + u[0] * y], q))));
}
/** Ajuste por destino: quarto e banheiro fogem da varanda, da garagem e da cozinha; a área de serviço prefere a cozinha. */
const DESVIO: Partial<Record<Uso, Partial<Record<Uso, number>>>> = { quarto: { varanda: 7, garagem: 5, cozinha: 2 }, banheiro: { varanda: 9, garagem: 5, cozinha: 3 }, servico: { cozinha: -3, sala: 3 } };
/** Banheiro da suíte e closet: só o quarto deles entra. */
export const daSuite = (c: Pick<Comodo, 'uso' | 'nome'>) => (c.uso === 'banheiro' && /su[ií]te|casal/i.test(c.nome)) || /closet|vestir/i.test(c.nome);
/** Quem distribui a casa: menor passa primeiro. Quarto e banheiro só servem de passagem se não houver outro jeito. */
export const PASSAGEM: Record<Uso, number> = { circulacao: 0, sala: 1, varanda: 3, cozinha: 3, escritorio: 7, servico: 6, garagem: 6, outro: 4, quarto: 9, banheiro: 20 };
const ENTRADA: Uso[] = ['sala', 'circulacao', 'cozinha', 'outro', 'escritorio', 'servico', 'garagem', 'varanda', 'quarto', 'banheiro'];
const JANELA_DO_USO: Partial<Record<Uso, ModeloJanela>> = { sala: 'correr4', quarto: 'correr2', cozinha: 'correr2', banheiro: 'maximar', servico: 'correr2', escritorio: 'correr2', outro: 'correr2', circulacao: 'fixo' };

/**
 * Por onde se chega em cada cômodo: da rua, no térreo; da escada, nos de cima. Até os `presos` não há porta;
 * em `atras` só se entra atravessando um quarto ou banheiro. O que é da suíte e a varanda do quarto não contam.
 */
export function acessoDosComodos(casa: Casa, ni: number): { entrada: boolean; presos: Comodo[]; /** há presos ligados entre si */ ilha: boolean; atras: { c: Comodo; por: Comodo }[] } {
  const n = casa.niveis[ni], amb = ambientes(n), de = new Map(amb.map((a) => [a.c.id, a.c])), liga = new Map<string, Set<string>>();
  const junta = (a: string, b: string) => { for (const [x, y] of [[a, b], [b, a]]) { if (!liga.has(x)) liga.set(x, new Set()); liga.get(x)!.add(y); } };
  n.aberturas.filter((o) => o.tipo === 'porta').forEach((o) => junta(...ladosDaAbertura(n, o)));
  divisas(n).filter((d) => d.w.tipo === 'aberto').forEach((d) => junta(d.x, d.y));
  const meio = (q: Pt[]): Pt => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], em = (p: Pt) => amb.find((a) => dentroDe(p, a.f.poly))?.c.id;
  const sobem = ni ? casa.niveis[ni - 1].escadas.flatMap((e) => em(meio(patamaresDaEscada(e, alturaDaEscada(casa, ni - 1)).chega)) ?? em(e.p) ?? []) : [], raiz = ni ? sobem : ['fora'];
  const reservado = (q?: Comodo) => q?.uso === 'quarto' || q?.uso === 'banheiro', veio = new Map<string, string>(), anda = (livre: boolean) => { const v = new Set(raiz), f = [...raiz]; while (f.length) { const q = f.shift()!; if (!livre && reservado(de.get(q))) continue; for (const x of liga.get(q) ?? []) if (!v.has(x)) { v.add(x); if (livre) veio.set(x, q); f.push(x); } } return v; };
  const todos = anda(true), bons = anda(false), comEscada = new Set([...sobem, ...n.escadas.flatMap((e) => em(e.p) ?? [])]);
  const atras = amb.filter(({ c }) => todos.has(c.id) && !bons.has(c.id) && c.uso !== 'banheiro' && c.uso !== 'varanda' && !daSuite(c)).flatMap(({ c }) => { let q = veio.get(c.id); while (q && !reservado(de.get(q))) q = veio.get(q); const por = q && de.get(q); return por ? [{ c, por }] : []; });
  // Chegar só à varanda não é entrar na casa. Com entrada (ou escada), está preso quem não se alcança por ela, mesmo que tenha porta para outro preso.
  const dentro = amb.filter((a) => a.c.uso !== 'varanda' && a.c.uso !== 'garagem'), entrada = ni > 0 || !dentro.length || dentro.some((a) => todos.has(a.c.id)), segue = ni ? sobem.length > 0 : entrada && dentro.length > 0;
  const presos = amb.filter((a) => !comEscada.has(a.c.id) && (segue ? !todos.has(a.c.id) && a.c.uso !== 'varanda' : dentro.length > 0 && !liga.get(a.c.id)?.size)).map((a) => a.c);
  return { entrada, presos, ilha: presos.some((c) => liga.get(c.id)?.size), atras };
}
/** Janela, ou porta de correr de vidro. */
const deVidro = (o: Abertura) => o.tipo === 'janela' || o.modelo === 'correr';
/**
 * Sala, quarto, cozinha e escritório sem janela nem vidro. Cômodo aberto para outro usa a janela dele.
 * `cabe`: há parede para fora com lugar para uma, então "Pôr as que faltam" resolve.
 */
export function semJanela(n: Nivel): { c: Comodo; cabe: boolean }[] {
  const amb = ambientes(n), uso = new Map(amb.map((a) => [a.c.id, a.c.uso])), div = divisas(n), fora = (q: string) => q === 'fora' || ['varanda', 'garagem'].includes(uso.get(q) ?? '');
  const luz = new Set([...n.aberturas.filter(deVidro).flatMap((o) => ladosDaAbertura(n, o)), ...div.filter((d) => ['vidro', 'aberto'].includes(d.w.tipo) && (fora(d.x) || fora(d.y))).flatMap((d) => [d.x, d.y])].filter((q) => q !== 'fora'));
  const abertos = [...div.filter((d) => d.w.tipo === 'aberto').map((d) => [d.x, d.y]), ...n.aberturas.filter((o) => o.modelo === 'vao').map((o) => ladosDaAbertura(n, o))].filter((l) => !l.includes('fora'));
  for (let mudou = true; mudou;) { mudou = false; for (const l of abertos) if (luz.has(l[0]) !== luz.has(l[1])) { luz.add(l[0]).add(l[1]); mudou = true; } }
  return amb.filter((a) => ['sala', 'quarto', 'cozinha', 'escritorio'].includes(a.c.uso) && !luz.has(a.c.id)).map(({ c }) => ({
    c, cabe: div.some((d) => { const w = Math.min(JANELAS[JANELA_DO_USO[c.uso]!].w, d.ate - d.de - 0.12); return d.w.tipo !== 'aberto' && ((d.x === c.id && fora(d.y)) || (d.y === c.id && fora(d.x))) && w >= 0.4 && posicaoLivre(n, d.w.id, (d.de + d.ate) / 2, w, undefined, d.de, d.ate) != null; }),
  }));
}
/** Põe as portas e janelas que faltam: uma entrada, um caminho até cada cômodo e luz em quem tem fachada. As portas fogem dos móveis que a pessoa pôs ou mexeu; com `tudo`, de qualquer móvel. */
export function abrirAutomatico(casa: Casa, tudo = false): Casa {
  return { ...casa, niveis: casa.niveis.map((n0, ni) => {
    let n = n0;
    const amb = ambientes(n), uso = new Map(amb.map((a) => [a.c.id, a.c.uso]));
    if (!amb.length) return n;
    const div = divisas(n);
    // A escada (ou o buraco dela, no andar de cima) não deixa passar pela lateral.
    const escadas = [...n.escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni))), ...(ni ? casa.niveis[ni - 1].escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni - 1))) : [])];
    const tampada = (w: Parede, pos: number, larg: number) => { const u = uni(w.a, w.b); return escadas.some((q) => [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75].some((k) => [-0.4, 0, 0.4].some((s) => dentroDe([w.a[0] + u[0] * (pos + s * larg) - u[1] * k, w.a[1] + u[1] * (pos + s * larg) + u[0] * k], q)))); };
    const moveis = n.moveis.filter((m) => m.tipo !== 'arvore' && (tudo || !m.auto)).map((m) => caixaGirada(m.p, m.w, m.d, m.rot));
    const noMovel = (w: Parede, pos: number, larg: number) => moveis.some((q) => noCaminho(w, pos, larg, q));
    const por = (d: { w: Parede; de: number; ate: number }, m: ModeloPorta | ModeloJanela, canto: boolean, larg?: number, longe = false) => {
      const o = novaAbertura(d.w.id, 0, m); o.w = Math.min(larg ?? o.w, d.ate - d.de - 0.12);
      if (o.w < 0.4) return false;
      const quer = canto ? d.de + 0.1 + o.w / 2 : (d.de + d.ate) / 2, alvos = [quer, ...((escadas.length || moveis.length) && o.tipo === 'porta' ? [d.ate - 0.1 - o.w / 2, ...Array.from({ length: Math.ceil((d.ate - d.de) / 0.25) }, (_, i) => d.de + i * 0.25)] : [])];
      const cabem = alvos.map((x) => posicaoLivre(n, d.w.id, x, o.w, undefined, d.de, d.ate)).filter((x) => x != null && !(o.tipo === 'porta' && tampada(d.w, x, o.w))) as number[];
      const pos = o.tipo === 'porta' && moveis.length ? cabem.find((x) => !noMovel(d.w, x, o.w)) ?? (longe ? undefined : cabem[0]) : cabem[0];
      if (pos == null) return false;
      n = { ...n, aberturas: [...n.aberturas, comGiro(n, { ...o, pos })] };
      return true;
    };
    /** A primeira parede que aceita a porta. Entre as de mesma preferência (`grupo`), vem antes a que não tem móvel no caminho. */
    const escolhe = <T>(xs: T[], grupo: (x: T) => number, tenta: (x: T, longe: boolean) => boolean): T | undefined => {
      for (let i = 0, j = 0; i < xs.length; i = j) { while (j < xs.length && grupo(xs[j]) === grupo(xs[i])) j++; const g = xs.slice(i, j), r = (moveis.length ? g.find((x) => tenta(x, true)) : undefined) ?? g.find((x) => tenta(x, false)); if (r) return r; }
      return undefined;
    };
    // Caminho que já existe: portas postas e limites abertos.
    const liga = new Map<string, Set<string>>();
    const junta = (a: string, b: string) => { if (!liga.has(a)) liga.set(a, new Set()); if (!liga.has(b)) liga.set(b, new Set()); liga.get(a)!.add(b); liga.get(b)!.add(a); };
    n.aberturas.filter((o) => o.tipo === 'porta').forEach((o) => junta(...ladosDaAbertura(n, o)));
    div.filter((d) => d.w.tipo === 'aberto').forEach((d) => junta(d.x, d.y));
    const alcance = (de: string) => { const v = new Set([de]), f = [de]; while (f.length) for (const x of liga.get(f.pop()!) ?? []) if (!v.has(x)) { v.add(x); f.push(x); } return v; };
    const rua = div.filter((d) => (d.x === 'fora') !== (d.y === 'fora') && d.w.tipo !== 'aberto').map((d) => ({ ...d, q: d.x === 'fora' ? d.y : d.x }));
    const chega = (e: string) => [...alcance(e)].filter((x) => x !== 'fora');
    // Garagem: portão primeiro, na frente em que o carro entra de comprido. Com ele, ela dispensa porta para quarto ou banheiro.
    const comPortao = new Set<string>();
    for (const a of amb) if (a.c.uso === 'garagem' && !div.some((d) => d.w.tipo === 'aberto' && (d.x === a.c.id || d.y === a.c.id)) && !n.aberturas.some((o) => o.modelo === 'portao' && ladosDaAbertura(n, o).includes(a.c.id))) {
      const fundo = (w: Parede) => { const u = uni(w.a, w.b), t = a.f.poly.map((p) => p[1] * u[0] - p[0] * u[1]); return Math.max(...t) - Math.min(...t); };
      const frentes = rua.filter((x) => x.q === a.c.id && x.ate - x.de >= 2.4).sort((p, q) => Number(fundo(q.w) >= 4.5) - Number(fundo(p.w) >= 4.5) || q.ate - q.de - (p.ate - p.de));
      if (frentes.some((d) => por(d, 'portao', false, Math.min(5, Math.max(2.4, d.ate - d.de - 0.5))))) comPortao.add(a.c.id);
    }
    // No térreo a pessoa entra pela rua; em cima, pela escada (o cômodo maior de passagem serve de chegada).
    if (ni === 0) {
      // Varanda e garagem sem parede na frente são caminho: a porta delas para a sala já é a entrada. Portão fechado não.
      const abertos = new Set(div.filter((d) => d.w.tipo === 'aberto' && (d.x === 'fora' || d.y === 'fora')).flatMap((d) => [d.x, d.y]).filter((q) => ['varanda', 'garagem'].includes(uso.get(q) ?? '')));
      const temEntrada = [...(liga.get('fora') ?? [])].some((q) => !['varanda', 'garagem', 'banheiro'].includes(uso.get(q) ?? '')) || [...abertos].some((v) => [...(liga.get(v) ?? [])].some((q) => ['sala', 'circulacao', 'cozinha'].includes(uso.get(q) ?? '')));
      if (!temEntrada) {
        // Entra pela varanda quando a sala dá para ela; senão, direto da rua.
        const varandas = new Set(chega('fora'));
        const frente = div.filter((d) => d.w.tipo !== 'aberto' && d.x !== 'fora' && d.y !== 'fora' && (varandas.has(d.x) !== varandas.has(d.y))).map((d) => ({ ...d, q: varandas.has(d.x) ? d.y : d.x })).filter((d) => ['sala', 'circulacao', 'cozinha'].includes(uso.get(d.q) ?? ''));
        const nota = (d: { q: string; de: number; ate: number }) => ENTRADA.indexOf(uso.get(d.q) ?? 'outro') * 100 - (d.ate - d.de);
        const d = escolhe([...frente, ...rua].filter((x) => x.ate - x.de >= 1.05 && !comPortao.has(x.q)).sort((a, b) => nota(a) - nota(b)), (x) => Math.ceil(nota(x) / 100), (x, longe) => por(x, uso.get(x.q) === 'sala' && x.ate - x.de > 3.2 && frente.includes(x as never) ? 'correr' : 'externa', true, undefined, longe));
        if (d) junta(d.x, d.y);
      }
    }
    // Quem é da suíte espera o quarto dele ter entrada.
    const nomes = new Map(amb.map((a) => [a.c.id, a.c.nome])), donas = new Map(amb.filter((a) => daSuite(a.c)).map((a) => [a.c.id, new Set(div.filter((d) => d.w.tipo !== 'aberto' && d.ate - d.de >= 0.75 && (d.x === a.c.id || d.y === a.c.id)).map((d) => (d.x === a.c.id ? d.y : d.x)).filter((q) => uso.get(q) === 'quarto'))] as const).filter(([, v]) => v.size));
    const raiz = ni === 0 ? 'fora' : [...amb].sort((a, b) => PASSAGEM[a.c.uso] - PASSAGEM[b.c.uso] || b.f.area - a.f.area)[0].c.id;
    for (let volta = 0; volta < 60; volta++) {
      const v = alcance(raiz), falta = amb.filter((a) => !v.has(a.c.id));
      if (!falta.length) break;
      const cand = div.filter((d) => d.w.tipo !== 'aberto' && d.x !== 'fora' && d.y !== 'fora' && v.has(d.x) !== v.has(d.y) && d.ate - d.de >= 0.75)
        .map((d) => { const de = v.has(d.x) ? d.x : d.y, para = v.has(d.x) ? d.y : d.x; const u = uso.get(de)!, dona = donas.get(para); return { d, para, s: dona ? (dona.has(de) ? (/su[ií]te|casal/i.test(nomes.get(de)!) ? 0 : 5) : 1000) : (PASSAGEM[u] + (DESVIO[uso.get(para)!]?.[u] ?? 0)) * 10 - Math.min(3, d.ate - d.de), intimo: comPortao.has(para) && PASSAGEM[uso.get(de)!] >= PASSAGEM.quarto }; }).filter((c) => !c.intimo).sort((a, b) => a.s - b.s);
      const vai = escolhe(cand, (c) => Math.ceil(c.s / 10), (c, longe) => { const u = uso.get(c.para)!; return por(c.d, u === 'banheiro' ? 'banheiro' : u === 'servico' || u === 'garagem' ? 'aluminio' : 'interna', true, undefined, longe); });
      if (vai) { junta(vai.d.x, vai.d.y); continue; }
      // Sem vizinho alcançável (edícula, garagem solta): abre para a rua.
      const s = escolhe(rua.filter((d) => !comPortao.has(d.q) && falta.some((a) => a.c.id === d.q)).sort((a, b) => b.ate - b.de - (a.ate - a.de)), () => 0, (d, longe) => por(d, 'externa', true, undefined, longe));
      if (s) { junta(s.x, s.y); continue; }
      // Quem ficou atrás da garagem entra por ela.
      const g = [...comPortao].find((x) => !v.has(x));
      if (!g) break;
      junta('fora', g);
    }
    // Varanda: uma saída da casa para ela, de preferência pela sala.
    for (const a of amb) if (a.c.uso === 'varanda' && ![...(liga.get(a.c.id) ?? [])].some((q) => q !== 'fora' && uso.get(q) !== 'varanda')) {
      const saidas = div.filter((d) => d.w.tipo !== 'aberto' && d.ate - d.de >= 1 && (d.x === a.c.id || d.y === a.c.id)).map((d) => ({ d, u: uso.get(d.x === a.c.id ? d.y : d.x) })).filter((x) => x.u && !['varanda', 'garagem', 'banheiro'].includes(x.u)).sort((p, q) => ENTRADA.indexOf(p.u!) - ENTRADA.indexOf(q.u!) || q.d.ate - q.d.de - (p.d.ate - p.d.de));
      const sai = escolhe(saidas, (x) => ENTRADA.indexOf(x.u!), ({ d, u }, longe) => ((u === 'sala' || u === 'quarto') && d.ate - d.de > 1.8 && por(d, 'correr', true, undefined, longe)) || por(d, 'externa', true, undefined, longe));
      if (sai) junta(sai.d.x, sai.d.y);
    }
    for (const a of amb) {
      const m = JANELA_DO_USO[a.c.uso];
      if (!m || (a.c.uso === 'circulacao' && a.f.area < 9) || n.aberturas.some((o) => deVidro(o) && ladosDaAbertura(n, o).includes(a.c.id))) continue;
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
/** Sobe um pavimento: copia o contorno da fachada, põe laje no de baixo e leva para cima o telhado, o tipo de laje e a estrutura sugerida. */
export function novoPavimento(casa: Casa): Casa {
  const topo = casa.niveis[casa.niveis.length - 1], k = casa.niveis.length, op = telhadoDaCasa(topo, undefined, true);
  const n = novoNivel(k === 1 ? 'Superior' : `${k}º andar`);
  n.h = topo.h; n.laje = topo.laje;
  const lados = analisar(topo.paredes).fora.flatMap((f) => f.eixo.map((a, i) => ({ a, b: f.eixo[(i + 1) % f.eixo.length] })));
  // Parede com rua dos dois lados não é fachada: aparece na ida e na volta do contorno.
  n.paredes = lados.flatMap((l) => sobra(l.a, l.b, lados.filter((q) => esc(rumo(l), rumo(q)) < 0)).map(([a, b]) => ({ id: novoId('p'), a: ponto1(a), b: ponto1(b), tipo: 'bloco14' })));
  let novo = sincronizar(n);
  if ([...topo.pilares, ...topo.vigas].some((x) => x.auto)) novo = sugerirEstrutura(novo);
  // O limite aberto da varanda virou parede: o telhado automático se ajusta ao contorno novo.
  novo = op ? telhadoAutomatico(novo, op) : { ...novo, telhados: topo.telhados };
  return { ...casa, niveis: [...casa.niveis.slice(0, -1), { ...topo, telhados: [], laje: topo.laje === 'nenhuma' ? 'trelicada' : topo.laje, lajeAuto: undefined }, { ...novo, lajeAuto: topo.lajeAuto }] };
}
/** A laje que a pessoa escolheu: deixa de ser a que veio com a platibanda. */
export const comLaje = (n: Nivel, laje: Laje): Nivel => ({ ...n, laje, lajeAuto: undefined });
/** Tira o último pavimento. O telhado e a laje dele descem para o de baixo, que volta a ser o último. */
export function removerPavimento(casa: Casa): Casa {
  const k = casa.niveis.length - 1;
  if (k < 1) return casa;
  const sai = casa.niveis[k], fica: Nivel = { ...casa.niveis[k - 1], laje: sai.laje, lajeAuto: sai.lajeAuto }, op = telhadoDaCasa(sai, undefined, true);
  const desce = op ? telhadoAutomatico({ ...fica, telhados: [] }, op).telhados : sai.telhados;
  // As peças que o de baixo já tinha continuam, menos as que ficaram debaixo do telhado que desceu.
  const vista = areaTelhado([...desce, ...fica.telhados].map((t) => ({ ...t, beiral: 0 }))).porPeca;
  return { ...casa, niveis: [...casa.niveis.slice(0, k - 1), { ...fica, telhados: [...desce, ...fica.telhados.filter((t) => vista.get(t.id)!.planta > t.w * t.d * 0.05)] }] };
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
const caixaDas = (ps: Pt[]) => ({ x0: Math.min(...ps.map((p) => p[0])), y0: Math.min(...ps.map((p) => p[1])), x1: Math.max(...ps.map((p) => p[0])), y1: Math.max(...ps.map((p) => p[1])) });
const pontas = (n: Pick<Nivel, 'paredes'>, muro: boolean) => n.paredes.filter((p) => (p.tipo === 'muro') === muro).flatMap((p) => [p.a, p.b]);
/** Terreno para começar: o que os muros já cercam ou um lote de 10 × 25 m, maior se a casa pedir, com 4 m na frente e 1,5 m dos lados. */
export function loteDaCasa(n: Pick<Nivel, 'paredes'>): Lote {
  const ps = pontas(n, false), ms = pontas(n, true), c = ps.length ? caixaDas(ps) : { x0: 0, y0: 0, x1: 0, y1: 8 }, m = ms.length > 2 ? caixaDas(ms) : null;
  if (m && m.x1 - m.x0 > 2 && m.y1 - m.y0 > 2 && (!ps.length || (m.x0 <= c.x0 + 0.1 && m.y0 <= c.y0 + 0.1 && m.x1 >= c.x1 - 0.1 && m.y1 >= c.y1 - 0.1))) return { x: r2(m.x0), y: r2(m.y0), w: r2(m.x1 - m.x0), d: r2(m.y1 - m.y0) };
  const meio = (v: number) => Math.ceil(v * 2 - 1e-6) / 2, w = Math.max(10, meio(c.x1 - c.x0 + 3)), d = Math.max(25, meio(c.y1 - c.y0 + 7));
  return { x: r2(c.x0 - 1.5), y: r2(c.y1 + 4 - d), w, d };
}
/** Quanto a casa passa do terreno, em metros. O muro não conta. */
export function foraDoLote(casa: Pick<Casa, 'niveis' | 'lote'>): number {
  const l = casa.lote, ps = l ? casa.niveis.flatMap((n) => pontas(n, false)) : []; if (!l || !ps.length) return 0;
  const c = caixaDas(ps); return Math.max(0, l.x - c.x0, l.y - c.y0, c.x1 - l.x - l.w, c.y1 - l.y - l.d);
}
/** Móvel com uma parede passando por dentro dele. */
export function atravessado(n: Pick<Nivel, 'paredes'>, m: Movel): boolean {
  if (m.tipo === 'arvore') return false;
  const g = (-m.rot * Math.PI) / 180, c = Math.cos(g), s = Math.sin(g), leva = (p: Pt): Pt => { const x = p[0] - m.p[0], y = p[1] - m.p[1]; return [x * c - y * s, x * s + y * c]; };
  return n.paredes.some((w) => {
    if (w.tipo === 'aberto') return false;
    // Trecho do eixo dentro do móvel alargado com meia parede, menos 5 cm de folga para quem só encosta.
    const a = leva(w.a), b = leva(w.b), e = espDe(w) / 2 - 0.05; let t0 = 0, t1 = 1;
    for (const [k, meio] of [[0, m.w / 2 + e], [1, m.d / 2 + e]] as const) { const d = b[k] - a[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(a[k]) >= meio) return false; continue; } const x = (-meio - a[k]) / d, y = (meio - a[k]) / d; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); }
    return (t1 - t0) * dist(a, b) > 0.05;
  });
}
export function limites(n: Pick<Nivel, 'paredes' | 'telhados' | 'moveis' | 'pilares' | 'escadas'>, lote?: Lote) {
  const ps: Pt[] = [...n.paredes.flatMap((p) => [p.a, p.b]), ...n.pilares.map((p) => p.p), ...n.moveis.map((m) => m.p), ...n.escadas.map((e) => e.p), ...n.telhados.flatMap((t) => [[t.x, t.y], [t.x + t.w, t.y + t.d]] as Pt[]), ...(lote ? [[lote.x, lote.y], [lote.x + lote.w, lote.y + lote.d]] as Pt[] : [])];
  if (!ps.length) return { x0: 0, y0: 0, x1: 10, y1: 8, vazio: true };
  const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), vazio: false };
}

/* ================= escada ================= */

/** Degraus pela altura a vencer: espelho até 18 cm e 2 × espelho + piso perto de 63 cm (conforto). `volta`: degraus do segundo lance da escada em U; com número ímpar, um a menos que o primeiro. */
export function escadaMedidas(e: Pick<Escada, 'tipo' | 'w'>, altura: number) {
  const degraus = Math.max(2, Math.ceil(altura / 0.18 - 1e-6)), espelho = altura / degraus, piso = Math.max(0.25, Math.min(0.32, 0.63 - 2 * espelho));
  if (e.tipo === 'U') { const lance = Math.ceil((degraus - 2) / 2); return { degraus, espelho, piso, comp: lance * piso + e.w, larg: e.w * 2 + 0.1, lance, volta: degraus - lance - 2 }; }
  return { degraus, espelho, piso, comp: (degraus - 1) * piso, larg: e.w, lance: degraus - 1, volta: 0 };
}
export const alturaDaEscada = (casa: Pick<Casa, 'niveis'>, ni: number) => { const n = casa.niveis[ni]; return n.h + (ESP_LAJE[n.laje] || 0.12); };
/** Retângulo que a escada ocupa na planta (e o buraco na laje de cima). */
export function caixaDaEscada(e: Escada, altura: number): Pt[] {
  const m = escadaMedidas(e, altura);
  return caixaGirada(e.p, m.larg, m.comp, e.rot);
}
/** Espaço para começar a subir (neste pavimento) e para chegar (no de cima). */
export function patamaresDaEscada(e: Escada, altura: number, fundo = 0.8): { pe: Pt[]; chega: Pt[] } {
  const m = escadaMedidas(e, altura), g = (e.rot * Math.PI) / 180, y = m.comp / 2, x0 = -m.larg / 2, x1 = e.tipo === 'U' ? -0.05 : m.larg / 2;
  const caixa = (sx: number, sy: number) => ([[x0, y], [x1, y], [x1, y + fundo], [x0, y + fundo]] as Pt[]).map(([a, b]): Pt => [e.p[0] + a * sx * Math.cos(g) - b * sy * Math.sin(g), e.p[1] + a * sx * Math.sin(g) + b * sy * Math.cos(g)]);
  return { pe: caixa(1, 1), chega: e.tipo === 'U' ? caixa(-1, 1) : caixa(1, -1) };
}
/** O retângulo está dentro da casa e nenhuma parede passa por ele. */
export function vagoEm(n: Nivel, q: Pt[]): boolean {
  const c: Pt = [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length], amb = ambientes(n), dentro = q.map(([x, y]): Pt => [x + (c[0] - x) * 0.08, y + (c[1] - y) * 0.08]);
  if (!dentro.every((p) => amb.some((a) => dentroDe(p, a.f.poly)))) return false;
  return !n.paredes.some((w) => { if (w.tipo === 'aberto') return false; const L = compDe(w), u = uni(w.a, w.b); for (let s = 0; s <= L; s += 0.08) if (dentroDe([w.a[0] + u[0] * s, w.a[1] + u[1] * s], dentro)) return true; return false; });
}
/** O cômodo e os que se juntam a ele por limite aberto: para quem anda, um lugar só. */
export function integrados(n: Nivel, id: string): Set<string> {
  const ids = new Set([id]), abre = divisas(n).filter((d) => d.w.tipo === 'aberto' && d.x !== 'fora' && d.y !== 'fora');
  for (let era = 0; era < ids.size;) { era = ids.size; for (const d of abre) if (ids.has(d.x) !== ids.has(d.y)) ids.add(d.x).add(d.y); }
  return ids;
}
const PASSO = 0.15, CORPO = 0.28;
type Malha = { x0: number; y0: number; nx: number; ny: number; livre: Uint8Array; vaos: { a: Pt; b: Pt }[] };
const malhas = new WeakMap<Nivel, Map<string, Malha>>();
/** O chão do lugar (o cômodo e os integrados a ele) em quadros de 15 cm, com 1 onde uma pessoa cabe sem encostar em parede, e as portas dele. */
function malhaDe(n: Nivel, id: string): Malha {
  const do_ = malhas.get(n) ?? new Map<string, Malha>(), pronta = do_.get(id); malhas.set(n, do_); if (pronta) return pronta;
  const ids = integrados(n, id), fs = ambientes(n).filter((a) => ids.has(a.c.id)).map((a) => a.f), abertas = new Set(n.paredes.filter((p) => p.tipo === 'aberto').map((p) => p.id)), fechados = fs.flatMap((f) => f.lados.filter((l) => !abertas.has(l.parede))), vaos: Malha['vaos'] = [];
  for (const d of divisas(n)) if (ids.has(d.x) || ids.has(d.y)) {
    const u = rumo(d.w), trecho = (x: number, y: number) => { const m = (x + y) / 2, k = Math.max(0.01, (y - x) / 2 - CORPO); vaos.push({ a: mais(d.w.a, u, m - k), b: mais(d.w.a, u, m + k) }); };
    if (d.w.tipo === 'aberto') { if (d.x === 'fora' || d.y === 'fora') trecho(d.de, d.ate); } else for (const o of n.aberturas) if (o.tipo === 'porta' && o.parede === d.w.id && o.pos > d.de && o.pos < d.ate) trecho(o.pos - o.w / 2, o.pos + o.w / 2);
  }
  const ps = fs.flatMap((f) => f.poly), x0 = Math.min(...ps.map((p) => p[0])), y0 = Math.min(...ps.map((p) => p[1])), nx = Math.ceil((Math.max(...ps.map((p) => p[0])) - x0) / PASSO), ny = Math.ceil((Math.max(...ps.map((p) => p[1])) - y0) / PASSO), livre = new Uint8Array(nx * ny);
  for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) { const p: Pt = [x0 + (i + 0.5) * PASSO, y0 + (k + 0.5) * PASSO]; if (fs.some((f) => naFace(p, f)) && !fechados.some((l) => noTrecho(p, l.a, l.b).d < CORPO)) livre[i * ny + k] = 1; }
  const m = { x0, y0, nx, ny, livre, vaos }; do_.set(id, m); return m;
}
/** Dá para ir a todas as portas do lugar sem atravessar as `barras`, saindo de `de` ou, sem ele, da primeira porta? null: já não há espaço no ponto de partida. */
export function daParaAndar(n: Nivel, id: string, barras: Pt[][], de?: Pt): boolean | null {
  if (!ambientes(n).some((a) => a.c.id === id)) return true;
  const { x0, y0, nx, ny, livre, vaos } = malhaDe(n, id); if (!de && vaos.length < 2) return true;
  const L = livre.slice(), P = (i: number, k: number): Pt => [x0 + (i + 0.5) * PASSO, y0 + (k + 0.5) * PASSO], em = (v: number, o: number) => Math.floor((v - o) / PASSO);
  /** Passa pelos quadros a até `r` da caixa dos pontos. */
  const cada = (q: Pt[], r: number, faz: (p: Pt, c: number) => void) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); for (let i = Math.max(0, em(Math.min(...xs) - r, x0)); i <= Math.min(nx - 1, em(Math.max(...xs) + r, x0)); i++) for (let k = Math.max(0, em(Math.min(...ys) - r, y0)); k <= Math.min(ny - 1, em(Math.max(...ys) + r, y0)); k++) faz(P(i, k), i * ny + k); };
  for (const b of barras) cada(b, CORPO, (p, c) => { if (L[c] && (dentroDe(p, b) || b.some((q, i) => noTrecho(p, q, b[(i + 1) % b.length]).d < CORPO))) L[c] = 0; });
  const alcance = CORPO + 0.25, perto = (v: { a: Pt; b: Pt }) => { const r: { c: number; d: number }[] = []; cada([v.a, v.b], alcance, (p, c) => { const d = L[c] ? noTrecho(p, v.a, v.b).d : 9; if (d < alcance) r.push({ c, d }); }); return r; };
  const portas = vaos.map(perto), saida = (de ? perto({ a: de, b: de }) : portas[0]).sort((a, b) => a.d - b.d)[0]; if (!saida) return null;
  const fila = [saida.c]; L[saida.c] = 2;
  while (fila.length) { const c = fila.pop()!, k = c % ny; for (const v of [c + ny, c - ny, k < ny - 1 ? c + 1 : -1, k ? c - 1 : -1]) if (v >= 0 && L[v] === 1) { L[v] = 2; fila.push(v); } }
  return portas.every((q) => q.some((x) => L[x.c] === 2));
}
/** A escada (ou o buraco dela, no andar de cima) deixa alguma porta sem caminho a partir do pé ou da chegada? Sem espaço ali é outro aviso. */
export function fechaCaminho(n: Nivel, cx: Pt[], pe: Pt[], barras: Pt[][] = []): boolean {
  const meio = (q: Pt[]): Pt => [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], c = meio(cx), dono = ambientes(n).find((a) => naFace(c, a.f));
  return !!dono && daParaAndar(n, dono.c.id, [cx, ...barras], meio(pe)) === false;
}
/** Dois retângulos girados se cruzam por mais de `folga` metros? */
export const seCruzam = (a: Pt[], b: Pt[], folga = 0.05) => [a, b].flatMap((q): Pt[] => [[q[1][0] - q[0][0], q[1][1] - q[0][1]], [q[3][0] - q[0][0], q[3][1] - q[0][1]]]).every(([x, y]) => {
  const L = Math.hypot(x, y) || 1, [A, B] = [a, b].map((q) => q.map((p) => (p[0] * x + p[1] * y) / L));
  return Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)) > folga;
});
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
  // Linhas a menos de 3 cm são a mesma; por fora vale a de fora.
  const linhas = (k: 0 | 1) => { const u = [...polys, ...menos].flat().map((p) => r2(p[k])).sort((a, b) => a - b), o = u.slice(0, 1); for (const v of u) if (v - o[o.length - 1] > TOL) o.push(v); if (o.length > 1) o[o.length - 1] = u[u.length - 1]; return o; };
  const xs = linhas(0), ys = linhas(1);
  if (xs.length > 40 || ys.length > 40) return menos.length ? [] : polys.map((p) => { const x = p.map((q) => q[0]), y = p.map((q) => q[1]); return { x: Math.min(...x), y: Math.min(...y), w: Math.max(...x) - Math.min(...x), d: Math.max(...y) - Math.min(...y) }; });
  // Parede torta corta o quadro no meio: ele entra inteiro, para o telhado cobrir até a ponta dela.
  const reto = [...polys, ...menos].every((p) => p.every((a, i) => { const b = p[(i + 1) % p.length]; return Math.abs(a[0] - b[0]) < 0.01 || Math.abs(a[1] - b[1]) < 0.01; })), onde = reto ? [0.5] : [0.1, 0.5, 0.9];
  const livre = ys.slice(1).map((_, j) => xs.slice(1).map((_x, i) => onde.flatMap((s) => onde.map((t): Pt => [xs[i] + (xs[i + 1] - xs[i]) * s, ys[j] + (ys[j + 1] - ys[j]) * t])).filter((c) => polys.some((p) => dentroDe(c, p)) && !menos.some((p) => dentroDe(c, p))).length > (reto || !menos.length ? 0 : 2)));
  type Bloco = { i0: number; i1: number; j0: number; j1: number };
  const casa = livre.map((l) => [...l]), out: Bloco[] = [], finas: Bloco[] = [];
  for (;;) {
    let m: (Bloco & { a: number }) | null = null;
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
    (xs[m.i1 + 1] - xs[m.i0] > 0.4 && ys[m.j1 + 1] - ys[m.j0] > 0.4 ? out : finas).push(m);
  }
  // Faixa fina que sobra (a espessura da parede que passa da outra parte da casa): quem encosta nela cresce até lá, sem sair da casa.
  const cheio = (i0: number, i1: number, j0: number, j1: number) => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!casa[j][i]) return false; return true; };
  for (const f of finas) for (const r of out) {
    if (f.i0 >= r.i0 && f.i1 <= r.i1 && (f.j0 === r.j1 + 1 || f.j1 === r.j0 - 1) && cheio(r.i0, r.i1, f.j0, f.j1)) { r.j0 = Math.min(r.j0, f.j0); r.j1 = Math.max(r.j1, f.j1); break; }
    if (f.j0 >= r.j0 && f.j1 <= r.j1 && (f.i0 === r.i1 + 1 || f.i1 === r.i0 - 1) && cheio(f.i0, f.i1, r.j0, r.j1)) { r.i0 = Math.min(r.i0, f.i0); r.i1 = Math.max(r.i1, f.i1); break; }
  }
  return out.map((r) => ({ x: xs[r.i0], y: ys[r.j0], w: xs[r.i1 + 1] - xs[r.i0], d: ys[r.j1 + 1] - ys[r.j0] }));
}
/** Partes do pavimento sem nada em cima: tudo no último; nos outros, o que passa do de cima (garagem, varanda). */
export const semTeto = (n: Pick<Nivel, 'paredes'>, acima?: Pick<Nivel, 'paredes'>) => retangulosDoContorno(analisar(n.paredes).fora.map((f) => f.poly), acima ? analisar(acima.paredes).fora.map((f) => f.poly) : []);
/** Partes do pavimento sem nada em cima, nem telhado: o que ficaria na chuva. Sobra menor que 60 cm é beira de parede. */
export function semCobertura(n: Nivel, acima?: Nivel): Ret[] {
  const tira = (r: Ret, t: Ret): Ret[] => {
    const x0 = Math.max(r.x, t.x), x1 = Math.min(r.x + r.w, t.x + t.w), y0 = Math.max(r.y, t.y), y1 = Math.min(r.y + r.d, t.y + t.d);
    if (x1 <= x0 || y1 <= y0) return [r];
    return [{ x: r.x, y: r.y, w: r.w, d: y0 - r.y }, { x: r.x, y: y1, w: r.w, d: r.y + r.d - y1 }, { x: r.x, y: y0, w: x0 - r.x, d: y1 - y0 }, { x: x1, y: y0, w: r.x + r.w - x1, d: y1 - y0 }];
  };
  return n.telhados.reduce((rs, t) => rs.flatMap((r) => tira(r, comBeiral(t))), semTeto(n, acima)).filter((r) => r.w > 0.6 && r.d > 0.6 && r.w * r.d > 1);
}
/** Cobre o que falta. Telhado de um jeito só é refeito inteiro, para a casa ficar com uma cobertura; com peças diferentes, as que existem ficam e as novas seguem a maior. */
export function completarTelhado(n: Nivel, acima?: Nivel): Nivel {
  const t = [...n.telhados].sort((a, b) => b.w * b.d - a.w * a.d)[0]; if (!t) return n;
  const { tipo, incl, beiral, telha } = t, iguais = n.telhados.every((x) => x.tipo === tipo && x.telha === telha && x.incl === incl && x.beiral === beiral);
  if (iguais) return telhadoAutomatico({ ...n, telhados: [] }, { tipo, incl, beiral, telha }, acima);
  return { ...n, telhados: [...n.telhados, ...semCobertura(n, acima).map((r): Telhado => ({ id: novoId('t'), x: r2(r.x), y: r2(r.y), w: r2(r.w), d: r2(r.d), tipo, eixo: r.w >= r.d ? 'x' : 'y', incl, beiral, telha }))] };
}
export type OpTelhado = { tipo: TipoTelhado; incl?: number; beiral?: number; telha?: Telha };
/** Cobre a casa inteira. Em casas em L ou T, os braços entram no corpo principal até a cumeeira. O braço mais largo que o corpo é mais alto que ele: atravessa até a outra fachada, para a ponta não ficar aberta. */
export function telhadoAutomatico(n: Nivel, op: OpTelhado, acima?: Nivel): Nivel {
  const rs = semTeto(n, acima);
  if (!rs.length) return acima ? { ...n, telhados: [] } : n;
  const telha = op.telha ?? 'ceramica', incl = op.incl ?? (op.tipo === 'laje' ? 2 : Math.max(TELHAS[telha].min, 10)), beiral = op.beiral ?? (op.tipo === 'laje' ? 0 : 0.6);
  const M = rs[0], perto = (a: number, b: number) => Math.abs(a - b) < 0.05;
  const ts = rs.map((r, i): Telhado => {
    let q = { ...r }, eixo: 'x' | 'y' = r.w >= r.d ? 'x' : 'y';
    if (i && op.tipo !== 'laje' && op.tipo !== 'uma') {
      // k: a direção em que o braço entra no corpo; j: a outra, onde o lado dele precisa caber no lado do corpo. Encostado só em parte, cobriria o jardim: fica com o próprio telhado.
      const o = [M.x, M.y], T = [M.w, M.d], p = [r.x, r.y], t = [r.w, r.d], k = [1, 0].find((e) => perto(p[e], o[e] + T[e]) || perto(p[e] + t[e], o[e])), j = 1 - (k ?? 0);
      if (k != null && p[j] > o[j] - 0.05 && p[j] + t[j] < o[j] + T[j] + 0.05) {
        const antes = perto(p[k] + t[k], o[k]), passa = T[j] >= T[k] && t[j] > T[k] + 0.05, ate = passa ? (antes ? o[k] + T[k] : o[k]) : o[k] + T[k] / 2, de = antes ? p[k] : p[k] + t[k], ini = Math.min(de, ate), tam = Math.abs(de - ate);
        q = k ? { ...r, y: ini, d: tam } : { ...r, x: ini, w: tam }; eixo = k ? 'y' : 'x';
      }
    }
    return { id: novoId('t'), x: r2(q.x), y: r2(q.y), w: r2(q.w), d: r2(q.d), tipo: op.tipo, eixo, incl, beiral, telha };
  });
  return { ...n, telhados: ts };
}
/* Telhado como o automático faria? Então ninguém o ajustou à mão e ele pode ser refeito quando as paredes mudam. */
/** Paredes que ficam embaixo desta peça do telhado. */
const apoios = (t: Telhado, ps: Parede[]) => ps.filter((p) => daObra(p) && [p.a, p.b].every((q) => q[0] > t.x - 0.3 && q[0] < t.x + t.w + 0.3 && q[1] > t.y - 0.3 && q[1] < t.y + t.d + 0.3)).length;
const cacheAuto = new WeakMap<Nivel, { acima?: Nivel; op: OpTelhado | null }>();
function telhadoDaCasa(n: Nivel, acima: Nivel | undefined, coberta: boolean): OpTelhado | null {
  const g = cacheAuto.get(n);
  if (g && g.acima === acima) return g.op;
  const [t0, ...mais] = n.telhados;
  let op: OpTelhado | null = null;
  // Pavimento de baixo sem nada para cobrir: se sair um pedaço para fora, ele ganha laje, como numa casa nova.
  if (!t0) op = acima && coberta && n.paredes.length && !semTeto(n, acima).length ? { tipo: 'laje' } : null;
  // Com a casa aberta não dá para saber: o que está ali fica.
  else if (analisar(n.paredes).fora.length && mais.every((t) => t.tipo === t0.tipo && t.telha === t0.telha && t.incl === t0.incl && t.beiral === t0.beiral)) {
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
/** Liga cada lugar de `xs` ao mais perto de `ys`, um para um, até a distância `ate`: devolve o índice em `ys`, ou -1. */
function casar(xs: number[][], ys: number[][], ate: number): number[] {
  const out = xs.map(() => -1), usado = new Set<number>(), ks: [number, number, number][] = [];
  xs.forEach((x, i) => ys.forEach((y, j) => { let d = 0; for (let k = 0; k < x.length && d <= ate; k++) d = Math.max(d, Math.abs(x[k] - y[k])); if (d <= ate) ks.push([i, j, d]); }));
  for (const [i, j] of ks.sort((p, q) => p[2] - q[2])) if (out[i] < 0 && !usado.has(j)) { out[i] = j; usado.add(j); }
  return out;
}
/** O uso dos cômodos muda onde um pilar atrapalha: garagem e varanda não são iguais. */
export const usos = (n: Pick<Nivel, 'comodos'>) => n.comodos.map((c) => c.uso).join();
const cacheSug = new WeakMap<Nivel, Nivel>();
const sugestao = (n: Nivel) => { let s = cacheSug.get(n); if (!s) cacheSug.set(n, (s = sugerirEstrutura(n))); return s; };
/**
 * Pilares e vigas atrás das paredes. A peça feita ou ajustada à mão acompanha a parede em que está. A sugerida é refeita
 * para a planta nova, e a que a pessoa apagou não volta: é a que a sugestão poria na planta de antes e não estava lá.
 */
function estrutura(a: Nivel, m: Nivel, por: Map<string, Parede>): Nivel {
  const vai = (p: Pt) => levado(p, a.paredes, por), auto = <T extends { auto?: boolean }>(xs: T[]) => xs.filter((x) => x.auto);
  const pilar = (x: Pilar) => { const p = vai(x.p); return p === x.p ? x : { ...x, p }; }, viga = (x: Viga) => { const p = vai(x.a), q = vai(x.b); return p === x.a && q === x.b ? x : { ...x, a: p, b: q }; };
  const temAuto = [...a.pilares, ...a.vigas].some((x) => x.auto);
  // Redesenho: a estrutura já veio com as paredes. Porta e janela só tiram do lugar o pilar sugerido.
  if (temAuto ? m.pilares !== a.pilares || m.vigas !== a.vigas : m.paredes === a.paredes) return m;
  const mao = { pilares: a.pilares.filter((x) => !temAuto || !x.auto).map(pilar), vigas: a.vigas.filter((x) => !temAuto || !x.auto).map(viga).filter((v) => dist(v.a, v.b) > 0.05) };
  if (!temAuto) return { ...m, ...(m.pilares === a.pilares && m.pilares.length ? { pilares: mao.pilares } : {}), ...(m.vigas === a.vigas && m.vigas.length ? { vigas: mao.vigas } : {}) };

  const s0 = sugestao(a), s1 = sugerirEstrutura({ ...m, ...mao }), p0 = auto(s0.pilares), p1 = auto(s1.pilares), pa = auto(a.pilares), v0 = auto(s0.vigas), va = auto(a.vigas);
  // O pilar no meio da parede muda um pouco de lugar conforme o vão e as janelas: continua sendo o mesmo.
  const era = casar(p1.map((x) => x.p), pa.map((x) => vai(x.p)), 1.5), tem = casar(p0.map((x) => x.p), pa.map((x) => x.p), 1.5), fora = new Set<number>();
  p0.forEach((x, i) => {
    if (tem[i] >= 0) return;
    const q = vai(x.p), dele = a.paredes.filter((w) => noTrecho(x.p, w.a, w.b).d < 0.1), w = dele.length === 1 && !naPonta(dele[0], x.p) ? por.get(dele[0].id) : undefined;
    const k = p1.map((y, j) => ({ j, d: dist(y.p, q) })).filter(({ j, d }) => era[j] < 0 && !fora.has(j) && (d <= 0.1 || (w && d <= 2 && noTrecho(p1[j].p, w.a, w.b).d < 0.1))).sort((y, z) => y.d - z.d)[0];
    if (k) fora.add(k.j);
  });
  // A viga é da parede: `null` quando a pessoa tirou a de lá.
  const vao = (v: Viga) => [v.a, v.b].sort((p, q) => p[0] - q[0] || p[1] - q[1]).flat(), dela = casar(v0.map(vao), va.map(vao), 0.1), parede = (ps: Parede[], v: Viga) => ps.find((w) => w.a === v.a && w.b === v.b)!.id;
  const daParede = new Map(v0.map((v, i) => [parede(a.paredes, v), va[dela[i]] ?? null]));
  // Continua com a medida dele e deita ou levanta conforme a parede em que ficou.
  const poe = (v: Pilar, x: Pilar): Pilar => { const gira = v.w !== v.d && v.w > v.d !== x.w > x.d; return !gira && dist(v.p, x.p) < 1e-6 ? v : { ...v, p: x.p, ...(gira ? { w: v.d, d: v.w } : {}) }; };
  const pilares = [...mao.pilares, ...p1.flatMap((x, i) => { const v = pa[era[i]]; return fora.has(i) ? [] : [v ? poe(v, x) : x]; })];
  const vigas = [...mao.vigas, ...auto(s1.vigas).flatMap((x) => { const v = daParede.get(parede(m.paredes, x)); return v === null ? [] : v ? [dist(v.a, x.a) + dist(v.b, x.b) < 1e-6 && v.h === x.h ? v : { ...v, a: x.a, b: x.b, h: x.h }] : [x]; })];
  // Mesma ordem de antes; as novas no fim.
  const ordem = <T extends { id: string }>(xs: T[], antes: T[]) => { const o = new Map(antes.map((x, i) => [x.id, i])); xs.sort((x, y) => (o.get(x.id) ?? 1e9) - (o.get(y.id) ?? 1e9)); return xs.length === antes.length && xs.every((x, i) => x === antes[i]); };
  const mesmos = ordem(pilares, a.pilares), mesmas = ordem(vigas, a.vigas);
  return mesmos && mesmas ? m : { ...m, pilares, vigas };
}
/** Móvel de costas para uma parede que andou de lado: vai junto com ela. */
function moveisJunto(a: Nivel, por: Map<string, Parede>): Movel[] {
  const andou = a.paredes.flatMap((w) => { const q = por.get(w.id), u = rumo(w), k = q ? cruz(u, menos(q.a, w.a)) : 0; return q && Math.abs(k) > 1e-3 && Math.abs(cruz(u, rumo(q))) < 1e-3 ? [{ w, d: [-u[1] * k, u[0] * k] as Pt }] : []; });
  let mudou = false;
  const ms = a.moveis.map((m) => {
    if (['piscina', 'arvore', 'carro', 'mesa'].includes(m.tipo)) return m;
    const g = (m.rot * Math.PI) / 180, nn: Pt = [-Math.sin(g), Math.cos(g)], c = mais(m.p, nn, -m.d / 2);
    const x = andou.find(({ w }) => { const k = noTrecho(c, w.a, w.b); return Math.abs(esc(rumo(w), nn)) < 0.1 && k.t > 0 && k.t < 1 && esc(menos(c, k.q), nn) > 0 && Math.abs(k.d - espDe(w) / 2) <= 0.06; });
    if (!x) return m;
    mudou = true; return { ...m, p: ponto1(mais(m.p, x.d)) };
  });
  return mudou ? ms : a.moveis;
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
 * As paredes mudaram: o telhado, os pilares, as vigas e os móveis encostados vão atrás, e o custo deles também.
 * O que a pessoa ajustou à mão não é refeito, só acompanha a parede em que está apoiado.
 */
export function acompanhar(antes: Casa, depois: Casa): Casa {
  if (antes === depois || antes.niveis.length !== depois.niveis.length) return depois;
  const coberta = antes.niveis[antes.niveis.length - 1].telhados.length > 0;
  let igual = true;
  const niveis = depois.niveis.map((m, i) => {
    const a = antes.niveis[i], acA = antes.niveis[i + 1], acD = depois.niveis[i + 1];
    const apoio = m.paredes !== a.paredes || m.aberturas !== a.aberturas || m.h !== a.h || usos(m) !== usos(a);
    if (!apoio && acA?.paredes === acD?.paredes) return m;
    let r = m;
    const por = new Map(m.paredes.map((p) => [p.id, p]));
    if (apoio) r = estrutura(a, r, por);
    if (m.h !== a.h) r = crescerNaAltura(r);
    if (m.paredes !== a.paredes && m.moveis === a.moveis) { const ms = moveisJunto(a, por); if (ms !== a.moveis) r = { ...r, moveis: ms }; }
    if (m.paredes === a.paredes && acA?.paredes === acD?.paredes) { if (r !== m) igual = false; return r; }
    if (m.telhados === a.telhados) {
      // Casa aberta por um instante, sem contorno: não há o que cobrir. O telhado espera onde está enquanto tiver duas paredes embaixo, e volta a se ajustar quando ela fecha.
      const op = telhadoDaCasa(a, acA, coberta), espera = op && m.telhados.some((t) => apoios(t, m.paredes) > 1) && !analisar(m.paredes).fora.length;
      if (espera) cacheAuto.set(r === m ? (r = { ...m }) : r, { acima: acD, op });
      else if (op) r = { ...r, telhados: telhadoAutomatico({ ...r, telhados: [] }, op, acD).telhados.map((t, k) => (a.telhados[k] ? { ...t, id: a.telhados[k].id } : t)) };
      else if (m.telhados.length) { const ts = m.telhados.map((t) => bordas(t, a.paredes, por)); if (ts.some((t, k) => t !== m.telhados[k])) r = { ...r, telhados: ts }; }
    }
    if (r !== m) igual = false;
    return r;
  });
  return igual ? depois : { ...depois, niveis };
}
/** Contorno do pavimento de cima, em que o telhado deste encosta. */
export const contornoAcima = (casa: Pick<Casa, 'niveis'>, ni: number): Pt[][] => { const n = casa.niveis[ni + 1]; return n ? analisar(n.paredes).fora.map((f) => f.poly) : []; };
/** Chão do pavimento de cima que passa do contorno deste (m²), já sem o vão da escada: a laje vai até lá, no 3D e na conta. */
export function emBalanco(casa: Pick<Casa, 'niveis'>, ni: number): number {
  const n = casa.niveis[ni], baixo = analisar(n.paredes).fora.map((f) => f.poly), fora = (r: Pt[]) => areaDe(r) - baixo.reduce((m, b) => m + areaComum(r, b), 0);
  const vaos = n.escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni))).flatMap((q, i, qs) => qs.slice(0, i).reduce((r, x) => semVao(r, x), [q]));
  const a = contornoAcima(casa, ni).reduce((s, c) => s + fora(c) - vaos.reduce((m, v) => m + fora(recorte(c, v)), 0), 0);
  return a > 0.05 ? a : 0;
}
/** Beiral de cada lado da peça: cima, direita, baixo e esquerda. O lado que encosta no pavimento de cima (`acima`, o contorno dele) termina na parede, sem beiral. */
export function beirais(t: Telhado, acima: Pt[][] = []): [number, number, number, number] {
  const q: Pt[] = [[t.x, t.y], [t.x + t.w, t.y], [t.x + t.w, t.y + t.d], [t.x, t.y + t.d]];
  return q.map((a, i) => { const b = q[(i + 1) % 4], em = (k: number): Pt => { const u = uni(a, b), s = dist(a, b) * k; return [a[0] + u[0] * s + u[1] * 0.15, a[1] + u[1] * s - u[0] * 0.15]; }; return [0.1, 0.3, 0.5, 0.7, 0.9].filter((k) => acima.some((c) => dentroDe(em(k), c))).length > 2 ? 0 : t.beiral; }) as [number, number, number, number];
}
export const comBeiral = (t: Telhado, acima?: Pt[][]): Ret => { const [n, l, s, o] = beirais(t, acima); return { x: t.x - o, y: t.y - n, w: t.w + o + l, d: t.d + n + s }; };
/** Trechos da ponta do telhado (linha reta em x, ou em y se `em` for 1) em que a empena sobe: em cima de parede ou viga, e por dentro da casa, onde uma parte é mais alta que a outra. Num canto cortado ela ficaria no ar. Sem casa fechada embaixo, vale a linha toda. */
export function apoioDaEmpena(n: Pick<Nivel, 'paredes' | 'vigas'>, em: 0 | 1, linha: number, de: number, ate: number): [number, number][] {
  const e = 1 - em, casa = analisar(n.paredes).fora.map((f) => f.poly), fs = [...n.paredes.filter((p) => p.tipo !== 'muro').map((p) => ({ a: p.a, b: p.b, m: espDe(p) / 2 })), ...n.vigas.map((v) => ({ a: v.a, b: v.b, m: 0.07 }))].flatMap(({ a, b, m }): [number, number][] => {
    // Só o pedaço da parede que corre junto da linha.
    const k = m + 0.05, x = a[em] - linha, y = b[em] - linha, em2 = (lim: number) => (x === y ? 0 : (lim - x) / (y - x)), t0 = x === y ? 0 : Math.max(0, Math.min(em2(-k), em2(k))), t1 = x === y ? 1 : Math.min(1, Math.max(em2(-k), em2(k)));
    if (t0 >= t1 || (x === y && Math.abs(x) > k)) return [];
    const p = a[e] + (b[e] - a[e]) * t0, q = a[e] + (b[e] - a[e]) * t1;
    return Math.abs(p - q) < 0.2 ? [] : [[Math.min(p, q) - m, Math.max(p, q) + m]];
  }), cs = [de, ate];
  for (const r of casa) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; for (const k of [-0.1, 0.1]) { const x = a[em] - linha - k, y = b[em] - linha - k; if (x > 0 !== y > 0) cs.push(Math.max(de, Math.min(ate, a[e] + ((b[e] - a[e]) * x) / (x - y)))); } });
  cs.sort((a, b) => a - b).slice(1).forEach((b, i) => { const m = (cs[i] + b) / 2; if (b - cs[i] > 0.02 && [-0.1, 0.1].every((k) => casa.some((r) => dentroDe(em ? [m, linha + k] : [linha + k, m], r)))) fs.push([cs[i], b]); });
  fs.sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [a, b] of fs) { const u = out[out.length - 1]; if (u && a < u[1] + 0.2) u[1] = Math.max(u[1], b); else out.push([a, b]); }
  const r = out.map(([a, b]): [number, number] => [a < de + 0.1 ? de : a, b > ate - 0.1 ? ate : b]).filter(([a, b]) => b - a > 0.05);
  return r.length || casa.length ? r : [[de, ate]];
}
/** A peça `o` vista pela cumeeira de `t`: onde começa e acaba ao longo dela, e onde começa e acaba atravessando. */
const noRumo = (t: Telhado, o: Telhado): [number, number, number, number] => (t.eixo === 'x' ? [o.x, o.x + o.w, o.y, o.y + o.d] : [o.y, o.y + o.d, o.x, o.x + o.w]);
/** Trechos, ao longo da cumeeira, em que o lado `para` (1: o de menor coordenada) corre por dentro de outra peça e fica sem aba: ela atravessaria a empena da outra. Com o mesmo rumo e a borda na mesma linha, a aba é uma só: fica na que vem antes. */
export function semAba(t: Telhado, ts: Telhado[], para: 1 | -1): [number, number][] {
  const [, , C0, C1] = noRumo(t, t), parede = para > 0 ? C0 : C1, c = parede + para * 0.05;
  return ts.flatMap((o): [number, number][] => { const [a, d, v0, v1] = noRumo(t, o); return o === t || o.tipo === 'laje' || c < v0 || c > v1 || (o.eixo === t.eixo && Math.abs((para > 0 ? v0 : v1) - parede) < 0.051 && ts.indexOf(o) > ts.indexOf(t)) ? [] : [[a, d]]; });
}
/** As águas de uma peça: quanto a telha passa do topo da parede em cada ponto da planta. Vale a mais baixa. */
export function aguasDe(t: Telhado, ts: Telhado[], acima: Pt[][], livre = pontasLivres(t, ts, acima)): ((p: Pt) => number)[] {
  const X = t.eixo === 'x', k = t.incl / 100, [S0, S1, C0, C1] = noRumo(t, t), plano = (h: (s: number, v: number) => number) => (p: Pt) => (X ? h(p[0], p[1]) : h(p[1], p[0]));
  if (t.tipo === 'uma') return [plano((_, v) => (C1 - v) * k)];
  const out = [plano((_, v) => (v - C0) * k), plano((_, v) => (C1 - v) * k)]; if (t.tipo !== 'quatro') return out;
  // Ponta de quatro águas: o plano passa pelos dois cantos do beiral e pelo fim da cumeeira, como no 3D.
  const bs = beirais(t, acima), [b0, b1] = X ? [bs[0], bs[2]] : [bs[3], bs[1]], b = t.beiral, q = (C1 - C0) / 2 + b, s0 = S0 - (livre[0] ? b : 0), s1 = S1 + (livre[1] ? b : 0), m = (s0 + s1) / 2, dv = ((b0 - b1) * k) / (C1 + b1 - C0 + b0);
  for (const [i, e, r] of [[0, s0, Math.min(s0 + q, m)], [1, s1, Math.max(s1 - q, m)]] as const) if (livre[i]) { const ds = (((C1 - C0) / 2 + b0) * k - dv * ((C1 - C0) / 2 + b0)) / (r - e); out.push(plano((s, v) => dv * (v - C0 + b0) - b0 * k + ds * (s - e))); }
  return out;
}
/** Pedaço da parede de fora que sobe do topo dela até a telha da peça `id`: na face de fora (a → b), com a altura de cada ponta. `fora` aponta para a rua. */
export type Subida = { id: string; a: Pt; b: Pt; ha: number; hb: number; fora: Pt };
/**
 * Onde a telha passa por cima da parede de fora, a parede sobe até ela: a parede inclinada, a que ficou para dentro da borda da peça, a ponta torta de quatro águas.
 * Na linha das pontas e do lado alto quem fecha é a empena (`apoioDaEmpena`). O 3D desenha e a conta cobra daqui.
 */
export function subidas(n: Nivel, acima: Pt[][] = []): Subida[] {
  const ps = n.telhados.filter((t) => t.tipo !== 'laje').map((t) => ({ t, hs: aguasDe(t, n.telhados, acima) })), out: Subida[] = []; if (!ps.length) return out;
  const naLinha = (t: Telhado, a: Pt, b: Pt) => { const e = t.eixo === 'x' ? 0 : 1, [S0, S1, C0] = noRumo(t, t), perto = (i: number, l: number, s: 1 | -1) => [a, b].every((p) => (p[i] - l) * s < 0.05 + 1e-6); return t.tipo !== 'quatro' && (perto(e, S0, 1) || perto(e, S1, -1) || (t.tipo === 'uma' && perto(1 - e, C0, 1))); };
  for (const { poly } of analisar(n.paredes).fora) { const giro = Math.sign(areaSinal(poly)); poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], L = dist(a, b), u = uni(a, b), antes = out.length, em = (k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; if (L < 0.02) return;
    // Corta a parede onde ela entra ou sai de uma peça ou do andar de cima, e onde uma água passa a outra: entre dois cortes a telha é um plano só.
    const cs = [0, 1], zera = (x: number, y: number) => { if (x > 0 !== y > 0) cs.push(x / (x - y)); }, hs = ps.flatMap((p) => p.hs.map((h): Pt => [h(a), h(b)]));
    for (const { t } of ps) { zera(a[0] - t.x, b[0] - t.x); zera(a[0] - t.x - t.w, b[0] - t.x - t.w); zera(a[1] - t.y, b[1] - t.y); zera(a[1] - t.y - t.d, b[1] - t.y - t.d); }
    hs.forEach((x, j) => hs.slice(j + 1).forEach((y) => zera(x[0] - y[0], x[1] - y[1])));
    for (const c of acima) c.forEach((p, j) => { const v = uni(p, c[(j + 1) % c.length]); zera(cruz(v, menos(a, p)), cruz(v, menos(b, p))); });
    cs.sort((x, y) => x - y).slice(1).forEach((q, j) => {
      const p = cs[j], m = em((p + q) / 2); if ((q - p) * L < 0.01 || acima.some((c) => dentroDe(m, c))) return;
      const alto = ps.filter(({ t }) => m[0] > t.x - 0.02 && m[0] < t.x + t.w + 0.02 && m[1] > t.y - 0.02 && m[1] < t.y + t.d + 0.02).map((x) => { const h = (k: Pt) => Math.min(...x.hs.map((f) => f(k))); return { t: x.t, h, m: h(m) }; }).sort((x, y) => y.m - x.m)[0];
      if (!alto || alto.m < 0.02 || naLinha(alto.t, a, b)) return;
      const ha = Math.max(0, alto.h(em(p))), hb = Math.max(0, alto.h(em(q))), v = out.length > antes ? out[out.length - 1] : undefined;
      if (v && v.id === alto.t.id && dist(v.b, em(p)) < 1e-6 && Math.abs(v.hb - ha) < 1e-6 && Math.abs((v.hb - v.ha) / dist(v.a, v.b) - (hb - ha) / ((q - p) * L)) < 1e-6) { v.b = em(q); v.hb = hb; } else out.push({ id: alto.t.id, a: em(p), b: em(q), ha, hb, fora: [u[1] * giro, -u[0] * giro] });
    });
  }); }
  return out;
}
/** Área em planta e inclinada. Onde duas peças se cruzam, conta uma vez só. A aba que o 3D corta também não entra. */
export function areaTelhado(ts: Telhado[], acima: Pt[][] = []): { planta: number; inclinada: number; porPeca: Map<string, { planta: number; inclinada: number }> } {
  const rs = ts.map((t) => comBeiral(t, acima)), xs = [...new Set([...rs, ...ts].flatMap((r) => [r.x, r.x + r.w]))].sort((a, b) => a - b), ys = [...new Set([...rs, ...ts].flatMap((r) => [r.y, r.y + r.d]))].sort((a, b) => a - b);
  const abas = ts.map((t) => { const [, , C0, C1] = noRumo(t, t), cortes = t.tipo === 'laje' ? [] : ([1, -1] as const).map((p) => semAba(t, ts, p)); return (x: number, y: number) => { const [s, v] = t.eixo === 'x' ? [x, y] : [y, x]; return !!cortes[v < C0 ? 0 : v > C1 ? 1 : 2]?.some(([a, d]) => s > a && s < d); }; });
  const por = new Map(ts.map((t) => [t.id, { planta: 0, inclinada: 0 }]));
  let planta = 0, inclinada = 0;
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2, k = rs.findIndex((r, m) => cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.d && !abas[m](cx, cy));
    if (k < 0) continue;
    const a = (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]), s = a * Math.hypot(1, ts[k].incl / 100), p = por.get(ts[k].id)!;
    planta += a; inclinada += s; p.planta += a; p.inclinada += s;
  }
  return { planta, inclinada, porPeca: por };
}
/** Altura do ponto mais alto sobre a base do telhado. */
export const alturaTelhado = (t: Telhado) => { const vao = t.eixo === 'x' ? t.d : t.w; return t.tipo === 'laje' ? 0.5 : ((t.tipo === 'uma' ? vao : vao / 2) * t.incl) / 100; };
/** Ponta que cai, na planta, dentro da peça `o`: inteira, sem sobrar largura. */
const entraEm = (t: Telhado, o: Telhado, s: number) => { const [, , C0, C1] = noRumo(t, t), [s0, s1, c0, c1] = noRumo(t, o); return o !== t && o.id !== t.id && s > s0 + 0.02 && s < s1 - 0.02 && C0 >= c0 - 0.02 && C1 <= c1 + 0.02; };
/** Pontas da cumeeira que não encostam no pavimento de cima e em que `vale` também diz sim. */
const pontasQue = (t: Telhado, acima: Pt[][], vale: (em: number) => boolean): [boolean, boolean] => { const [S0, S1] = noRumo(t, t), [n, l, s, o] = beirais({ ...t, beiral: 1 }, acima), [a, b] = t.eixo === 'x' ? [o, l] : [n, s]; return [a > 0 && vale(S0), b > 0 && vale(S1)]; };
/** Pontas da cumeeira que, na planta, não entram em outra peça nem encostam no pavimento de cima. */
export const pontasNaPlanta = (t: Telhado, ts: Telhado[], acima: Pt[][] = []) => pontasQue(t, acima, (em) => !ts.some((x) => entraEm(t, x, em)));
/** Ponta da cumeeira que entra em outra peça do telhado, ou encosta no pavimento de cima, não tem oitão nem beiral à vista. Se a ponta passa por cima da telha da outra, ela aparece: sem fechar ali, o telhado ficaria com um buraco. */
export function pontasLivres(t: Telhado, ts: Telhado[], acima: Pt[][] = []): [boolean, boolean] {
  const [, , C0, C1] = noRumo(t, t), perfil = (v: number) => (t.tipo === 'laje' ? 0 : (Math.min(C1 - v, t.tipo === 'uma' ? Infinity : v - C0) * t.incl) / 100);
  return pontasQue(t, acima, (em) => {
    const os = ts.filter((o) => entraEm(t, o, em)).map((o) => (o.tipo === 'laje' ? [() => 0] : aguasDe(o, ts, acima, pontasNaPlanta(o, ts, acima))));
    return !os.length || [0, 1, 2, 3, 4, 5, 6, 7, 8].some((i) => { const v = C0 + ((C1 - C0) * i) / 8, p: Pt = t.eixo === 'x' ? [em, v] : [v, em]; return perfil(v) > Math.max(...os.map((hs) => Math.min(...hs.map((h) => h(p))))) + 0.03; });
  });
}
/** Ponta à vista com beiral. A que só encosta em outra peça de telha, e cabe na largura dela, sobe a empena mas não ganha aba: ela furaria a telha da outra. Em quatro águas a ponta é água, e o beiral põe o espigão no lugar. */
export function pontasComBeiral(t: Telhado, ts: Telhado[], acima: Pt[][] = []): [boolean, boolean] {
  const [S0, S1, C0, C1] = noRumo(t, t), [l0, l1] = pontasLivres(t, ts, acima);
  // Encosta por fora (a outra acaba onde esta começa) ou sai por cima da telha dela. Peça que nasce na mesma borda da outra dá para a rua.
  const encosta = (s: number, i: 0 | 1) => t.tipo !== 'quatro' && ts.some((o) => { const r = noRumo(t, o); return o !== t && o.tipo !== 'laje' && ((Math.abs(r[i] - s) < 0.03 && C0 >= r[2] - 0.02 && C1 <= r[3] + 0.02) || entraEm(t, o, s)); });
  return [l0 && !encosta(S0, 1), l1 && !encosta(S1, 0)];
}
/** Quanto o telhado, sem o beiral, passa do contorno das paredes (m²). A peça é reta na planta: em volta de uma casa inclinada, ela cobre o retângulo inteiro. */
export function sobraDoTelhado(n: Nivel, acima: Pt[][] = []): number {
  const casa = [...analisar(n.paredes).fora.map((f) => f.poly), ...acima], xs = [...new Set(n.telhados.flatMap((t) => [t.x, t.x + t.w]))].sort((a, b) => a - b), ys = [...new Set(n.telhados.flatMap((t) => [t.y, t.y + t.d]))].sort((a, b) => a - b);
  let s = 0;
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const [x0, x1, y0, y1] = [xs[i], xs[i + 1], ys[j], ys[j + 1]], x = (x0 + x1) / 2, y = (y0 + y1) / 2; if (!n.telhados.some((t) => x > t.x && x < t.x + t.w && y > t.y && y < t.y + t.d)) continue;
    s += Math.max(0, (x1 - x0) * (y1 - y0) - casa.reduce((m, p) => m + areaDe(recorte(p, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])), 0));
  }
  return s;
}

/* ================= estrutura ================= */

/** Vão máximo entre pilares na sugestão (m). O segundo é o do lugar em que um pilar no meio atrapalha: a sala aberta para a cozinha e a entrada do carro. */
export const VAO_MAX = 4, VAO_LIVRE = 6;
/** Altura da viga pelo vão que ela vence: 30 cm até 4 m; daí em diante, um décimo do vão, de 5 em 5 cm. */
const alturaDaViga = (vao: number) => (vao <= VAO_MAX + 0.005 ? 0.3 : Math.ceil(vao * 2 - 0.01) / 20);
/**
 * Sugere pilares nos cantos, nos encontros e no máximo a cada 4 m, e uma viga em cima de cada parede e de cada limite aberto.
 * No limite aberto entre dois cômodos e na entrada da garagem o vão vai até 6 m, com viga mais alta, se ela deixar 2,10 m livres embaixo.
 * Serve para medir custo; não substitui o cálculo de um engenheiro. Refaz só o que ela mesma sugeriu antes.
 */
export function sugerirEstrutura(n: Nivel): Nivel {
  const base = n.paredes.filter((p) => ['bloco14', 'bloco9', 'macico', 'vidro', 'aberto'].includes(p.tipo) && compDe(p) > 0.3);
  const pilares: Pilar[] = n.pilares.filter((p) => !p.auto), vigas: Viga[] = n.vigas.filter((v) => !v.auto);
  // Folga de milímetros: o arredondamento da ponta de uma parede não põe nem tira pilar.
  const por = (p: Pt, min: number) => { if (!pilares.some((x) => dist(x.p, p) < min - 0.005)) pilares.push({ id: novoId('i'), p: [r2(p[0]), r2(p[1])], w: 0.14, d: 0.26, auto: true }); };
  const an = analisar(n.paredes);
  // Um degrau de até 6 cm no contorno é a mesma parede: não ganha pilar de cada lado.
  an.fora.forEach((f) => semColineares(f.eixo, 0.06).forEach((p) => por(p, 0.8)));
  // Encontros de paredes que não estão em linha reta.
  const viz = an.nos.map(() => [] as Pt[]);
  const ids = n.paredes.filter((p) => p.tipo !== 'muro' && compDe(p) > 1e-6);
  an.arestas.forEach((e) => { if (ids[e.par].tipo === 'drywall') return; viz[e.u].push(uni(an.nos[e.u], an.nos[e.v])); viz[e.v].push(uni(an.nos[e.v], an.nos[e.u])); });
  an.nos.forEach((p, i) => { if (viz[i].length >= 2 && viz[i].some((u) => Math.abs(cruz(u, viz[i][0])) > 0.1)) por(p, 2.2); });
  const livre = Math.max(VAO_MAX, Math.min(VAO_LIVRE, (n.h - 2.1) * 10)), uso = (q: Pt) => ambientes(n).find((a) => naFace(q, a.f))?.c.uso;
  const vence = (w: Parede, u: Pt, t: number) => { if (w.tipo !== 'aberto') return VAO_MAX; const c = mais(w.a, u, t), x = uso(mais(c, [-u[1], u[0]], 0.1)), y = uso(mais(c, [-u[1], u[0]], -0.1)); return (x && y) || x === 'garagem' || y === 'garagem' ? livre : VAO_MAX; };
  for (const w of base) {
    const u = uni(w.a, w.b), L = compDe(w);
    const marcar = () => [...new Set([0, ...pilares.filter((p) => noTrecho(p.p, w.a, w.b).d < 0.2).map((p) => Math.max(0, Math.min(L, esc(menos(p.p, w.a), u)))).sort((a, b) => a - b), L])], marcos = marcar();
    for (let i = 0; i + 1 < marcos.length; i++) {
      const vao = marcos[i + 1] - marcos[i], k = Math.ceil((vao - 0.005) / vence(w, u, (marcos[i] + marcos[i + 1]) / 2));
      // Portão que toma a parede inteira não deixa lugar para pilar.
      for (let j = 1; j < k; j++) { const t = marcos[i] + (vao * j) / k, q = w.tipo === 'aberto' ? t : posicaoLivre(n, w.id, t, 0.2); if (q != null) por(mais(w.a, u, q), 0.8); }
    }
    // A viga vence o maior vão sem apoio: entre pilares no limite aberto, ou em cima da maior abertura da parede, sem entrar nela.
    const daqui = n.aberturas.filter((o) => o.parede === w.id), vaos = w.tipo === 'aberto' ? marcar().flatMap((x, i, ms) => (i ? [x - ms[i - 1]] : [])) : daqui.map((o) => o.w);
    const h = Math.max(0.2, Math.min(alturaDaViga(Math.max(0, ...vaos)), ...daqui.map((o) => r2(n.h + ESP_LAJE[n.laje] - o.peit - o.h))));
    if (!vigas.some((v) => (dist(v.a, w.a) < TOL && dist(v.b, w.b) < TOL) || (dist(v.a, w.b) < TOL && dist(v.b, w.a) < TOL))) vigas.push({ id: novoId('v'), a: w.a, b: w.b, h, auto: true });
  }
  return { ...n, pilares: pilares.map((p) => (p.auto ? aoLongo(n, p) : p)), vigas };
}
/** A estrutura já entrou neste pavimento, mesmo que a pessoa tenha tirado parte dela. Pilar solto, posto à mão, não conta: as vigas e os outros pilares ainda faltam. */
export const temEstrutura = (n: Pick<Nivel, 'pilares' | 'vigas'>) => n.vigas.length > 0 || n.pilares.some((p) => p.auto);
/** Quantos lados de um pilar a parede cobre, deitado e em pé. Onde há porta ou janela, ela não cobre. */
export function ladosCobertos(n: Pick<Nivel, 'paredes' | 'aberturas'>, p: Pt, comprido: number, muro = false): [number, number] {
  const cobre = (u: Pt) => [comprido / 2, -comprido / 2].filter((s) => { const q = mais(p, u, s); return n.paredes.some((w) => { if (w.tipo === 'aberto' || (w.tipo === 'muro' && !muro)) return false; const k = noTrecho(q, w.a, w.b), t = k.t * compDe(w); return k.d < 0.02 && !n.aberturas.some((o) => o.parede === w.id && Math.abs(t - o.pos) < o.w / 2); }); }).length;
  return [cobre([1, 0]), cobre([0, 1])];
}
/** O pilar sugerido corre ao longo da parede que passa dos dois lados dele, e some dentro dela. No canto, fica em pé. */
function aoLongo(n: Nivel, p: Pilar): Pilar {
  const comprido = Math.max(p.w, p.d), [deitado, empe] = ladosCobertos(n, p.p, comprido);
  return deitado > empe ? { ...p, w: comprido, d: Math.min(p.w, p.d) } : p;
}

/* ================= entrada de dados (arquivo, IA, versão antiga) ================= */

/** Número de verdade ou escrito como texto. Vazio, nulo e sim/não não são zero: são falta de valor. */
/** Teto de um preço. Acima disso é erro de digitação, e o total viraria uma fila de zeros. */
export const PRECO_MAX = 1e9;
const numero = (v: unknown) => { const x = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN; return Number.isFinite(x) ? x : null; };
const num = (v: unknown, pad: number, lo = -1e4, hi = 1e4) => { const x = numero(v); return x == null ? pad : Math.max(lo, Math.min(hi, x)); };
const ponto = (v: unknown): Pt | null => { const x = Array.isArray(v) ? numero(v[0]) : null, y = Array.isArray(v) ? numero(v[1]) : null; return x == null || y == null ? null : [x, y]; };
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
    const paredes = lista(n.paredes).flatMap((p): Parede[] => { const a = ponto(p.a), e = ponto(p.b); return a && e && dist(a, e) >= 0.05 ? [{ id: id(p.id, 'p'), a, b: e, tipo: um(p.tipo, PAREDES, 'bloco14'), ...(numero(p.h) != null ? { h: num(p.h, 2.7, 0.1, 12) } : {}), ...(typeof p.cor === 'string' ? { cor: p.cor } : {}) }] : []; });
    const tem = new Set(paredes.map((p) => p.id));
    const nv: Nivel = {
      id: id(n.id, 'n'), nome: txt(n.nome, k ? `${k}º andar` : 'Térreo'), h: num(n.h, 2.7, 2, 8), laje: um(n.laje, LAJES, 'nenhuma'), ...(n.lajeAuto === true && n.laje === 'trelicada' ? { lajeAuto: true } : {}), paredes,
      aberturas: lista(n.aberturas).flatMap((o): Abertura[] => {
        if (!tem.has(String(o.parede))) return [];
        const jan = o.tipo === 'janela', mod = jan ? um(o.modelo, JANELAS, 'correr2') : um(o.modelo, PORTAS, 'interna'), m = jan ? JANELAS[mod as ModeloJanela] : PORTAS[mod as ModeloPorta];
        return [{ id: id(o.id, jan ? 'j' : 'o'), parede: String(o.parede), pos: num(o.pos, 0, 0), tipo: jan ? 'janela' : 'porta', modelo: mod, w: num(o.w, m.w, 0.3, 12), h: num(o.h, m.h, 0.3, 6), peit: num(o.peit, jan ? JANELAS[mod as ModeloJanela].peit : 0, 0, 4), ...(o.lado ? { lado: true } : {}), ...(o.inv ? { inv: true } : {}), ...(numero(o.quer) != null && numero(o.quer)! > num(o.w, m.w, 0.3, 12) ? { quer: num(o.quer, m.w, 0.3, 12) } : {}), ...(Array.isArray(o.alta) && numero(o.alta[0]) != null && numero(o.alta[1]) != null ? { alta: [num(o.alta[0], m.h, 0.3, 6), num(o.alta[1], 0, 0, 4)] as [number, number] } : {}) }];
      }),
      comodos: lista(n.comodos).flatMap((c): Comodo[] => { const p = ponto(c.p); if (!p) return []; const nome = txt(c.nome, 'Cômodo'), uso = um(c.uso, USOS, usoDe(nome)); return [{ id: id(c.id, 'c'), p, nome, uso, piso: um(c.piso, PISOS, USOS[uso].piso), parede: um(c.parede, ACABAMENTOS, 'pintura'), forro: um(c.forro, FORROS, 'auto'), ...(c.sobra === true ? { sobra: true as const } : {}) }]; }),
      pilares: lista(n.pilares).flatMap((x): Pilar[] => { const p = ponto(x.p); return p ? [{ id: id(x.id, 'i'), p, w: num(x.w, 0.14, 0.1, 2), d: num(x.d, 0.26, 0.1, 2), ...(x.auto ? { auto: true } : {}) }] : []; }),
      vigas: lista(n.vigas).flatMap((x): Viga[] => { const a = ponto(x.a), e = ponto(x.b); return a && e && dist(a, e) > 0.05 ? [{ id: id(x.id, 'v'), a, b: e, h: num(x.h, 0.3, 0.1, 2), ...(x.auto ? { auto: true } : {}) }] : []; }),
      escadas: lista(n.escadas).flatMap((x): Escada[] => { const p = ponto(x.p); return p ? [{ id: id(x.id, 'e'), p, w: num(x.w, 0.9, 0.6, 4), tipo: x.tipo === 'U' ? 'U' : 'reta', rot: num(x.rot, 0, -360, 360) }] : []; }),
      moveis: lista(n.moveis).flatMap((x): Movel[] => { const p = ponto(x.p), t = um(x.tipo, MOVEIS, 'mesa'); return p ? [{ id: id(x.id, 'm'), tipo: t, p, w: num(x.w, MOVEIS[t].w, 0.2, 30), d: num(x.d, MOVEIS[t].d, 0.2, 30), rot: num(x.rot, 0, -360, 360), ...(x.auto ? { auto: true } : {}) }] : []; }),
      telhados: lista(n.telhados).flatMap((x): Telhado[] => (num(x.w, 0) > 0.3 && num(x.d, 0) > 0.3 ? [{ id: id(x.id, 't'), x: num(x.x, 0), y: num(x.y, 0), w: num(x.w, 1), d: num(x.d, 1), tipo: um(x.tipo, TELHADOS, 'duas'), eixo: x.eixo === 'y' ? 'y' : 'x', incl: num(x.incl, 30, 0, 200), beiral: num(x.beiral, 0.6, 0, 3), telha: um(x.telha, TELHAS, 'ceramica') }] : [])),
    };
    return sincronizar(acertarAberturas(juntar(nv)));
  });
  const inc = (d.incl ?? {}) as Cru, rt = (d.rates ?? {}) as Cru, lt = d.lote as Cru | undefined;
  const out: Casa = {
    title: txt(d.title, b.title), niveis: niveis.length ? niveis : b.niveis, fundacao: um(d.fundacao, FUNDACOES, b.fundacao), padrao: um(d.padrao, PADROES, b.padrao), regiao: um(d.regiao, REGIOES, b.regiao),
    incl: { eletrica: inc.eletrica !== false, hidraulica: inc.hidraulica !== false, pintura: inc.pintura !== false, moveis: inc.moveis === true },
    labor: d.labor !== false, margin: num(d.margin, 0, 0, 200), currency: um<Currency>(d.currency, { BRL: 1, USD: 1, EUR: 1 }, 'BRL'), rates: { USD: num(rt.USD, 5.5, 0.01, 1e3), EUR: num(rt.EUR, 6, 0.01, 1e3) },
    ...(d.padraoMeu === true ? { padraoMeu: true } : {}), ...(Number.isFinite(d.ratesAt) ? { ratesAt: d.ratesAt as number } : {}),
    ...(lt && num(lt.w, 0) > 1 && num(lt.d, 0) > 1 ? { lote: { x: num(lt.x, 0), y: num(lt.y, 0), w: num(lt.w, 10), d: num(lt.d, 20) } } : {}),
    ...(d.prices && typeof d.prices === 'object' ? { prices: Object.fromEntries(Object.entries(d.prices as Cru).map(([k, v]): [string, number] => [k, numero(v) ?? -1]).filter(([, v]) => v >= 0 && v <= PRECO_MAX)) } : {}),
    ...(Array.isArray(d.extras) ? { extras: lista(d.extras).map((x) => ({ t: txt(x.t, 'Item'), qty: num(x.qty, 1, 0, 1e7), unit: txt(x.unit, 'un'), price: num(x.price, 0, 0, PRECO_MAX), ...(typeof x.cat === 'string' ? { cat: x.cat } : {}) })) } : {}),
    ...(typeof d.preview === 'string' ? { preview: d.preview } : {}),
  };
  prontas.add(out);
  return out;
}
/** Marca uma casa editada pelo estúdio (já válida) para não ser normalizada de novo a cada quadro. */
export const casaPronta = (c: Casa) => { prontas.add(c); return c; };
