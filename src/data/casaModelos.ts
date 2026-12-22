/**
 * Casas prontas para começar, mobília automática e a casa descrita em texto (IA).
 * Todas nascem do mesmo jeito: retângulos dos cômodos → paredes → portas e janelas → estrutura → telhado → móveis.
 */
import {
  abrirAutomatico, ambientes, caixaGirada, caixaDaEscada, compDe, novaCasa, alturaDaEscada, casaDeComodos, casaPronta, dentroDe, JANELAS, ladosDaAbertura, MOVEIS, nivelDeComodos, novaAbertura, novoId, noTrecho, posicaoLivre, PORTAS, sincronizar, sugerirEstrutura, telhadoAutomatico, usoDe,
  ACABAMENTOS, FUNDACOES, PADROES, PISOS, REGIOES, TELHADOS, TELHAS, USOS,
  type AmbienteSpec, type Casa, type LadoCom, type ModeloJanela, type ModeloPorta, type Movel, type Nivel, type OpTelhado, type Piso, type Pt, type TipoMovel, type Uso,
} from './casa';

/* ================= mobília automática ================= */

const POR_USO: Partial<Record<Uso, TipoMovel[]>> = {
  quarto: ['cama', 'armario'], sala: ['sofa', 'tv', 'mesa'], cozinha: ['pia', 'fogao', 'geladeira'], banheiro: ['vaso', 'pia', 'chuveiro'], servico: ['pia'], escritorio: ['mesa'], garagem: ['carro'], varanda: ['mesa'],
};
type Caixa = { x0: number; y0: number; x1: number; y1: number };
const caixa = (ps: Pt[]): Caixa => ({ x0: Math.min(...ps.map((p) => p[0])), y0: Math.min(...ps.map((p) => p[1])), x1: Math.max(...ps.map((p) => p[0])), y1: Math.max(...ps.map((p) => p[1])) });
const bate = (a: Caixa, b: Caixa, f = 0.02) => a.x0 < b.x1 - f && a.x1 > b.x0 + f && a.y0 < b.y1 - f && a.y1 > b.y0 + f;
/** Coloca os móveis básicos de cada cômodo encostados na parede, sem tapar porta nem subir em outro móvel. */
export function mobiliar(casa: Casa, ni: number): Nivel {
  const n = casa.niveis[ni], por = new Map(n.paredes.map((p) => [p.id, p])), moveis: Movel[] = [...n.moveis];
  const ocup: Caixa[] = [...moveis.map((m) => caixa(caixaGirada(m.p, m.w, m.d, m.rot))), ...n.escadas.map((e) => caixa(caixaDaEscada(e, alturaDaEscada(casa, ni))))];
  if (ni > 0) casa.niveis[ni - 1].escadas.forEach((e) => ocup.push(caixa(caixaDaEscada(e, alturaDaEscada(casa, ni - 1)))));
  // Espaço para abrir e passar na frente das portas, dos dois lados.
  const passagem = n.aberturas.filter((o) => o.tipo === 'porta').map((o) => { const p = por.get(o.parede)!, L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), u: Pt = [(p.b[0] - p.a[0]) / L, (p.b[1] - p.a[1]) / L], c: Pt = [p.a[0] + u[0] * o.pos, p.a[1] + u[1] * o.pos], k = 0.85; return caixa([-1, 1].flatMap((s) => [-1, 1].map((r): Pt => [c[0] + (u[0] * s * o.w) / 2 - u[1] * r * k, c[1] + (u[1] * s * o.w) / 2 + u[0] * r * k]))); });
  for (const { c, f } of ambientes(n)) {
    if (moveis.some((m) => dentroDe(m.p, f.poly))) continue;
    const lista = [...(POR_USO[c.uso] ?? [])];
    if (c.uso === 'quarto' && f.area < 7.5) lista[0] = 'solteiro';
    if (c.uso === 'banheiro' && f.area < 2.2) lista.splice(2, 1);
    for (const t of lista) {
      let { w, d } = MOVEIS[t] as { w: number; d: number };
      if (t === 'pia' && c.uso === 'cozinha') w = 1.6; if (t === 'pia' && c.uso === 'banheiro') { w = 0.8; d = 0.45; } if (t === 'pia' && c.uso === 'servico') w = 0.7;
      if (t === 'sofa' && f.area < 12) w = 1.8; if (t === 'armario' && f.area < 9) w = 1.4; if (t === 'mesa' && c.uso === 'escritorio') { w = 1.3; d = 0.6; }
      let melhor: { p: Pt; rot: number; s: number; cx: Caixa } | null = null;
      const tenta = (p: Pt, rot: number, s: number) => {
        const cs = caixaGirada(p, w, d, rot), cx = caixa(cs);
        if (melhor && s <= melhor.s) return;
        if (!cs.every(([x, y]) => dentroDe([x + (p[0] - x) * 0.03, y + (p[1] - y) * 0.03], f.poly))) return;
        if (ocup.some((o) => bate(cx, o)) || passagem.some((o) => bate(cx, o))) return;
        melhor = { p: [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000], rot, s, cx };
      };
      if (t === 'mesa' || t === 'carro') {
        for (const rot of [0, 90]) for (let i = 1; i < 12; i++) for (let k = 1; k < 12; k++) { const b = caixa(f.poly), p: Pt = [b.x0 + ((b.x1 - b.x0) * i) / 12, b.y0 + ((b.y1 - b.y0) * k) / 12]; const folga = Math.min(...f.poly.map((a, j) => noTrecho(p, a, f.poly[(j + 1) % f.poly.length]).d), ...ocup.map((o) => Math.hypot(Math.max(o.x0 - p[0], 0, p[0] - o.x1), Math.max(o.y0 - p[1], 0, p[1] - o.y1)))); tenta(p, rot, folga); }
      } else for (const l of f.lados) {
        if (l.len < w + 0.05 || por.get(l.parede)?.tipo === 'aberto') continue;
        const L = l.len, u: Pt = [(l.b[0] - l.a[0]) / L, (l.b[1] - l.a[1]) / L], nn: Pt = [-u[1], u[0]], rot = Math.round((Math.atan2(-nn[0], nn[1]) * 180) / Math.PI);
        const alto = ['armario', 'geladeira', 'chuveiro'].includes(t), jan = n.aberturas.filter((o) => o.parede === l.parede && o.tipo === 'janela').map((o) => { const p = por.get(o.parede)!, q = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]); const x: Pt = [p.a[0] + ((p.b[0] - p.a[0]) * o.pos) / q, p.a[1] + ((p.b[1] - p.a[1]) * o.pos) / q]; return { t: (x[0] - l.a[0]) * u[0] + (x[1] - l.a[1]) * u[1], w: o.w }; });
        for (let i = 0; i <= 10; i++) {
          const s = 0.03 + w / 2 + ((L - w - 0.06) * i) / 10, canto = Math.min(i, 10 - i) === 0, meio = i === 5;
          const tapa = jan.some((j) => Math.abs(j.t - s) < (j.w + w) / 2);
          let nota = L * 0.1;
          if (t === 'cama' || t === 'sofa') nota += meio ? 1 : canto ? 0.4 : 0.5; else if (t === 'solteiro' || canto) nota += canto ? 1 : 0;
          if (tapa) nota += alto ? -5 : t === 'pia' && c.uso === 'cozinha' ? 1.2 : t === 'tv' ? -2 : -0.3;
          if (t === 'pia' && meio) nota += 0.4;
          const outro = moveis[moveis.length - 1];
          const p: Pt = [l.a[0] + u[0] * s + nn[0] * (d / 2 + 0.02), l.a[1] + u[1] * s + nn[1] * (d / 2 + 0.02)];
          // TV de frente para o sofá; fogão e geladeira perto da pia.
          if (t === 'tv' && outro?.tipo === 'sofa') nota += Math.abs((((outro.rot - rot) % 360) + 360) % 360 - 180) < 5 ? 3 - Math.hypot(p[0] - outro.p[0], p[1] - outro.p[1]) * 0.2 : -1;
          if ((t === 'fogao' || t === 'geladeira') && outro) nota += 3 - Math.hypot(p[0] - outro.p[0], p[1] - outro.p[1]);
          tenta(p, rot, nota);
        }
      }
      const m = melhor as { p: Pt; rot: number; cx: Caixa } | null;
      if (m) { moveis.push({ id: novoId('m'), tipo: t, p: m.p, w, d, rot: m.rot }); ocup.push(m.cx); }
    }
  }
  return { ...n, moveis };
}

/** Fecha uma casa nova: portas, janelas, pilares, vigas, telhado no último pavimento e móveis. */
export function completar(c0: Casa, op: { telhado?: OpTelhado | null; moveis?: boolean; estrutura?: boolean } = {}): Casa {
  let c = abrirAutomatico(c0);
  const topo = c.niveis.length - 1;
  c = { ...c, niveis: c.niveis.map((n, i) => {
    let m = i < topo && n.laje === 'nenhuma' ? { ...n, laje: 'trelicada' as const } : n;
    if (i === topo && op.telhado !== null) { const t = op.telhado ?? { tipo: 'duas' as const }; m = telhadoAutomatico(t.tipo === 'laje' && m.laje === 'nenhuma' ? { ...m, laje: 'trelicada' } : m, t); }
    else if (i < topo) m = telhadoAutomatico(m, { tipo: 'laje' }, c.niveis[i + 1]);
    return op.estrutura === false ? m : sugerirEstrutura(m);
  }) };
  if (op.moveis !== false) c = { ...c, niveis: c.niveis.map((_, i) => mobiliar(c, i)) };
  return casaPronta(c);
}

/* ================= casas prontas ================= */

export type ModeloCasa = { id: string; nome: string; desc: string; faz: () => Casa };
const base = (c: Casa, x: Partial<Casa>): Casa => ({ ...c, ...x });
export const MODELOS_CASA: ModeloCasa[] = [
  {
    id: 'kitnet', nome: 'Kitnet ou edícula', desc: '1 ambiente, cozinha e banheiro',
    faz: () => completar(base(casaDeComodos([
      { nome: 'Quarto e sala', x: 0, y: 0, w: 4, d: 4.4, uso: 'quarto', piso: 'ceramica', junto: ['Cozinha'] }, { nome: 'Cozinha', x: 4, y: 0, w: 2.4, d: 2.5 }, { nome: 'Banheiro', x: 4, y: 2.5, w: 2.4, d: 1.9 },
    ], { title: 'Kitnet' }), { padrao: 'economico' }), { telhado: { tipo: 'uma', telha: 'fibrocimento', incl: 12, beiral: 0.4 } }),
  },
  {
    id: 'dois', nome: 'Casa de 2 quartos', desc: 'Térrea, com varanda na frente',
    faz: () => completar(casaDeComodos([
      { nome: 'Quarto 1', x: 0, y: 0, w: 3.2, d: 3.2 }, { nome: 'Banheiro', x: 3.2, y: 0, w: 1.5, d: 3.2 }, { nome: 'Quarto 2', x: 4.7, y: 0, w: 3, d: 3.2 },
      { nome: 'Circulação', x: 0, y: 3.2, w: 7.7, d: 1.1 },
      { nome: 'Sala', x: 0, y: 4.3, w: 4.3, d: 3.8, junto: ['Cozinha'] }, { nome: 'Cozinha', x: 4.3, y: 4.3, w: 3.4, d: 2.3 }, { nome: 'Área de serviço', x: 4.3, y: 6.6, w: 3.4, d: 1.5 },
      { nome: 'Varanda', x: 0, y: 8.1, w: 4.3, d: 1.6, aberto: ['s', 'l', 'o'] },
    ], { title: 'Casa de 2 quartos' })),
  },
  {
    id: 'tres', nome: 'Casa de 3 quartos com suíte', desc: 'Térrea, com garagem e varanda gourmet',
    faz: () => completar(casaDeComodos([
      { nome: 'Suíte', x: 0, y: 0, w: 3.9, d: 3.6 }, { nome: 'Banheiro da suíte', x: 3.9, y: 0, w: 1.5, d: 3.6 }, { nome: 'Quarto 2', x: 5.4, y: 0, w: 3.2, d: 3.6 }, { nome: 'Quarto 3', x: 8.6, y: 0, w: 3.2, d: 3.6 },
      { nome: 'Circulação', x: 0, y: 3.6, w: 8.6, d: 1.2 }, { nome: 'Banheiro social', x: 8.6, y: 3.6, w: 3.2, d: 1.6 },
      { nome: 'Sala', x: 0, y: 4.8, w: 5.4, d: 4.6, junto: ['Cozinha'] }, { nome: 'Cozinha', x: 5.4, y: 4.8, w: 3.2, d: 4.6 }, { nome: 'Área de serviço', x: 8.6, y: 5.2, w: 3.2, d: 1.8 },
      { nome: 'Garagem', x: 8.6, y: 7, w: 3.2, d: 5.2, aberto: ['s'] }, { nome: 'Varanda gourmet', x: 0, y: 9.4, w: 5.4, d: 2.8, aberto: ['s', 'l', 'o'] },
    ], { title: 'Casa de 3 quartos' }), { telhado: { tipo: 'quatro' } }),
  },
  {
    id: 'sobrado', nome: 'Sobrado de 3 quartos', desc: 'Dois pavimentos, escada e laje',
    faz: () => {
      const c = casaDeComodos([
        { nome: 'Cozinha', x: 0, y: 0, w: 3.9, d: 3.3, junto: ['Sala'] }, { nome: 'Área de serviço', x: 3.9, y: 0, w: 2, d: 3.3 }, { nome: 'Lavabo', x: 5.9, y: 0, w: 1.9, d: 1.6 },
        { nome: 'Circulação', x: 5.9, y: 1.6, w: 1.9, d: 6.4, junto: ['Sala'] }, { nome: 'Sala', x: 0, y: 3.3, w: 5.9, d: 4.7 },
        { nome: 'Garagem', x: 0, y: 8, w: 7.8, d: 4.8, aberto: ['s', 'l', 'o'] },
      ], { title: 'Sobrado' });
      const cima = nivelDeComodos([
        { nome: 'Quarto 2', x: 0, y: 0, w: 3.2, d: 3.3 }, { nome: 'Banheiro', x: 3.2, y: 0, w: 1.6, d: 3.3 }, { nome: 'Quarto 3', x: 4.8, y: 0, w: 3, d: 3.3 },
        { nome: 'Circulação', x: 4.3, y: 3.3, w: 3.5, d: 4.7 }, { nome: 'Suíte', x: 0, y: 3.3, w: 4.3, d: 3.2 }, { nome: 'Banheiro da suíte', x: 0, y: 6.5, w: 4.3, d: 1.5 },
      ], { nome: 'Superior' });
      const terreo: Nivel = { ...c.niveis[0], laje: 'trelicada', escadas: [{ id: novoId('e'), p: [7.24, 5.7], w: 0.9, tipo: 'reta', rot: 0 }] };
      return completar({ ...c, niveis: [terreo, { ...cima, laje: 'trelicada' }] }, { telhado: { tipo: 'laje' } });
    },
  },
  {
    id: 'ele', nome: 'Casa em L com piscina', desc: 'Suíte separada, sala ampla e área gourmet',
    faz: () => {
      const c = completar(casaDeComodos([
        { nome: 'Quarto 2', x: 0, y: 0, w: 3.5, d: 3.4 }, { nome: 'Banheiro', x: 3.5, y: 0, w: 1.7, d: 3.4 }, { nome: 'Cozinha', x: 5.2, y: 0, w: 3.2, d: 6, junto: ['Sala'] }, { nome: 'Sala', x: 8.4, y: 0, w: 5, d: 6, piso: 'cimento' },
        { nome: 'Circulação', x: 0, y: 3.4, w: 5.2, d: 1.2 }, { nome: 'Suíte', x: 0, y: 4.6, w: 5.2, d: 4 }, { nome: 'Banheiro da suíte', x: 0, y: 8.6, w: 5.2, d: 1.8 },
        { nome: 'Varanda gourmet', x: 5.2, y: 6, w: 8.2, d: 2.8, piso: 'deck', aberto: ['s', 'l'] },
      ], { title: 'Casa em L' }), { telhado: { tipo: 'duas', telha: 'metalica', incl: 12, beiral: 0.7 } });
      const n = c.niveis[0];
      return casaPronta({ ...c, padrao: 'alto', lote: { x: -1.8, y: -2, w: 17, d: 18 }, niveis: [{ ...n, moveis: [...n.moveis, { id: novoId('m'), tipo: 'piscina', p: [10, 12.2], w: 6, d: 3, rot: 0 }, { id: novoId('m'), tipo: 'arvore', p: [2.4, 13.4], w: 2.2, d: 2.2, rot: 0 }] }] });
    },
  },
];

/* ================= casa descrita (IA e planta do quadro) ================= */

type Rec = Record<string, unknown>;
const num = (v: unknown) => { const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v); return v == null || v === '' || !Number.isFinite(n) ? undefined : n; };
const sem = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** Aceita a chave ou o nome em português ("Quatro águas" → quatro). */
const achar = <T extends string>(v: unknown, em: Record<T, string | { label: string }>): T | undefined => {
  const s = sem(v); if (!s) return undefined;
  const ks = Object.keys(em) as T[], nome = (k: T) => sem(typeof em[k] === 'string' ? em[k] : (em[k] as { label: string }).label);
  return ks.find((k) => sem(k) === s) ?? ks.find((k) => nome(k) === s) ?? ks.find((k) => nome(k).startsWith(s) || s.startsWith(nome(k)));
};
const LADO: Record<string, LadoCom> = { n: 'n', norte: 'n', cima: 'n', topo: 'n', fundos: 'n', s: 's', sul: 's', baixo: 's', frente: 's', l: 'l', leste: 'l', direita: 'l', o: 'o', oeste: 'o', esquerda: 'o' };
const lados = (v: unknown) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\s]+/) : []).map((x) => LADO[sem(x)]).filter(Boolean);
const TIPO_TELHADO: Record<string, keyof typeof TELHADOS> = { 'duas-aguas': 'duas', 'quatro-aguas': 'quatro', 'uma-agua': 'uma' };

export type AberturaSpec = { ni?: number; comodo: string; lado: LadoCom; modelo: ModeloPorta | ModeloJanela; larg?: number; /** 0 a 1 ao longo do lado */ em?: number };
/** Põe uma abertura no lado pedido de um cômodo. */
export function abrirNoLado(n: Nivel, a: AberturaSpec): Nivel {
  const amb = ambientes(n).find((x) => sem(x.c.nome) === sem(a.comodo));
  if (!amb) return n;
  const alvo: Record<LadoCom, Pt> = { n: [0, 1], s: [0, -1], l: [-1, 0], o: [1, 0] };
  const o = novaAbertura('', 0, a.modelo); if (a.larg) o.w = Math.max(0.4, Math.min(8, a.larg));
  const ls = amb.f.lados.filter((l) => { const L = l.len || 1, nn: Pt = [-(l.b[1] - l.a[1]) / L, (l.b[0] - l.a[0]) / L]; return nn[0] * alvo[a.lado][0] + nn[1] * alvo[a.lado][1] > 0.7; }).sort((p, q) => q.len - p.len);
  for (const l of ls) {
    const p = n.paredes.find((x) => x.id === l.parede)!, L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), u: Pt = [(p.b[0] - p.a[0]) / L, (p.b[1] - p.a[1]) / L], t = (q: Pt) => (q[0] - p.a[0]) * u[0] + (q[1] - p.a[1]) * u[1];
    const [de, ate] = [t(l.a), t(l.b)].sort((x, y) => x - y), w = Math.min(o.w, ate - de - 0.12);
    if (w < 0.4) continue;
    const pos = posicaoLivre(n, p.id, de + (ate - de) * Math.max(0, Math.min(1, a.em ?? 0.5)), w, undefined, de, ate);
    if (pos != null) return { ...n, aberturas: [...n.aberturas, { ...o, parede: p.id, w, pos }] };
  }
  return n;
}
const MODELO_ABERTURA: [RegExp, ModeloPorta | ModeloJanela][] = [[/portao|garagem/, 'portao'], [/correr.*vidro|porta.*correr|porta.?janela/, 'correr'], [/vao/, 'vao'], [/entrada|externa|principal/, 'externa'], [/maxim|basculante/, 'maximar'], [/fixo/, 'fixo'], [/janela.*(grande|4|larga)/, 'correr4'], [/janela/, 'correr2'], [/porta/, 'interna']];
export const modeloDe = (s: unknown): ModeloPorta | ModeloJanela => { const t = sem(s); return (t in PORTAS || t in JANELAS ? t : MODELO_ABERTURA.find(([r]) => r.test(t))?.[1] ?? 'interna') as ModeloPorta | ModeloJanela; };

/** Lê uma lista de cômodos com x, y, largura e fundo (metros). */
function lerComodos(v: unknown): AmbienteSpec[] {
  if (!Array.isArray(v)) return [];
  return (v as Rec[]).filter((c) => c && typeof c === 'object').flatMap((c): AmbienteSpec[] => {
    const w = num(c.largura_m ?? c.largura ?? c.w), d = num(c.fundo_m ?? c.fundo ?? c.altura_m ?? c.comprimento_m ?? c.d), nome = String(c.nome ?? c.texto ?? 'Cômodo').slice(0, 60);
    if (!w || !d || w < 0.6 || d < 0.6 || w > 60 || d > 60) return [];
    const uso = achar(c.uso, USOS), piso = achar(c.piso, PISOS), par = achar(c.paredes ?? c.parede, ACABAMENTOS), junto = (Array.isArray(c.junto ?? c.integrado) ? ((c.junto ?? c.integrado) as unknown[]) : c.junto ?? c.integrado ? [c.junto ?? c.integrado] : []).map(String);
    return [{ nome, x: num(c.x_m ?? c.x) ?? 0, y: num(c.y_m ?? c.y) ?? 0, w, d, ...(uso ? { uso } : {}), ...(piso ? { piso } : {}), ...(par ? { parede: par } : {}), ...(lados(c.aberto).length ? { aberto: lados(c.aberto) } : (uso ?? usoDe(nome)) === 'varanda' && c.aberto === undefined ? { aberto: ['s' as const] } : {}), ...(junto.length ? { junto } : {}) }];
  });
}
/**
 * Casa a partir de uma descrição simples (a que a IA escreve). Com `comodos`, refaz a casa; sem eles, muda só o que veio.
 * O que não for dito é completado: portas, janelas, pilares, vigas, telhado e móveis.
 */
export function casaDeSpec(p: Rec, atual?: Casa): Casa {
  const pavs = Array.isArray(p.pavimentos) ? (p.pavimentos as Rec[]).filter((x) => x && typeof x === 'object') : [], um = lerComodos(p.comodos);
  const telha = achar(p.telha, TELHAS), tipoT = TIPO_TELHADO[sem(p.telhado)] ?? achar(p.telhado, TELHADOS), semTelhado = ['nenhum', 'sem'].includes(sem(p.telhado));
  const opT: OpTelhado = { tipo: tipoT ?? 'duas', ...(telha ? { telha } : {}), ...(num(p.inclinacao) != null ? { incl: Math.max(0, Math.min(120, num(p.inclinacao)!)) } : {}) };
  const modelo = MODELOS_CASA.find((m) => m.id === sem(p.modelo_casa ?? p.modelo) || sem(m.nome) === sem(p.modelo_casa ?? p.modelo));
  let c: Casa;
  const partes = pavs.map((x, i) => ({ nome: String(x.nome ?? (i ? (i === 1 ? 'Superior' : `${i + 1}º andar`) : 'Térreo')), ambs: lerComodos(x.comodos), ab: x.aberturas, h: num(x.pe_direito) })).filter((x) => x.ambs.length);
  if (!partes.length && um.length) partes.push({ nome: 'Térreo', ambs: um, ab: p.aberturas, h: undefined });
  if (partes.length) {
    const b = atual ?? casaDeComodos([]);
    c = { ...b, niveis: partes.map((x) => {
      let n: Nivel = { ...nivelDeComodos(x.ambs, { nome: x.nome }), ...(x.h ? { h: Math.max(2.2, Math.min(6, x.h)) } : {}) };
      for (const a of Array.isArray(x.ab) ? (x.ab as Rec[]) : []) { const l = LADO[sem(a?.lado)]; if (a && l) n = abrirNoLado(n, { comodo: String(a.comodo ?? ''), lado: l, modelo: modeloDe(a.tipo ?? a.modelo), ...(num(a.largura_m ?? a.largura) ? { larg: num(a.largura_m ?? a.largura) } : {}), ...(num(a.posicao) != null ? { em: num(a.posicao) } : {}) }); }
      return n;
    }) };
    // Escada automática: na circulação de cada pavimento que tem outro em cima.
    c = { ...c, niveis: c.niveis.map((n, i) => (i < c.niveis.length - 1 ? porEscada(c, i) : n)) };
    c = completar(c, { telhado: semTelhado ? null : opT, moveis: p.mobiliada !== false });
  } else if (modelo) c = modelo.faz();
  else {
    c = atual ?? casaDeComodos([]);
    if (tipoT || telha || p.inclinacao != null || semTelhado) { const i = c.niveis.length - 1, n = c.niveis[i], t0 = n.telhados[0]; c = { ...c, niveis: c.niveis.map((x, k) => (k !== i ? x : semTelhado ? { ...x, telhados: [] } : telhadoAutomatico(tipoT === 'laje' && x.laje === 'nenhuma' ? { ...x, laje: 'trelicada' } : x, { tipo: tipoT ?? t0?.tipo ?? 'duas', telha: telha ?? t0?.telha, beiral: tipoT ? undefined : t0?.beiral, ...(opT.incl != null ? { incl: opT.incl } : {}) }))) }; }
  }
  const titulo = typeof (p.titulo ?? p.texto) === 'string' ? String(p.titulo ?? p.texto).trim() : '';
  const h = num(p.pe_direito), mg = num(p.margem), lw = num(p.lote_largura_m), ld = num(p.lote_fundo_m), precos = p.precos && typeof p.precos === 'object' ? Object.fromEntries(Object.entries(p.precos as Rec).filter(([, v]) => num(v) != null && num(v)! >= 0).map(([k, v]) => [k, num(v)!])) : null;
  const xs = c.niveis[0]?.paredes.flatMap((q) => [q.a, q.b]) ?? [], cx = xs.length ? (Math.min(...xs.map((q) => q[0])) + Math.max(...xs.map((q) => q[0]))) / 2 : 0, y0 = xs.length ? Math.min(...xs.map((q) => q[1])) : 0;
  const out: Casa = {
    ...c, ...(titulo ? { title: titulo } : {}), ...(h ? { niveis: c.niveis.map((n) => ({ ...n, h: Math.max(2.2, Math.min(6, h)) })) } : {}),
    padrao: achar(p.padrao, PADROES) ?? c.padrao, regiao: achar(p.regiao, REGIOES) ?? c.regiao, fundacao: achar(p.fundacao, FUNDACOES) ?? c.fundacao,
    ...(mg != null ? { margin: Math.max(0, Math.min(200, mg)) } : {}), ...(p.mao_de_obra !== undefined ? { labor: !!p.mao_de_obra } : {}), ...(['BRL', 'USD', 'EUR'].includes(String(p.moeda)) ? { currency: p.moeda as Casa['currency'] } : {}),
    ...(lw && ld ? { lote: { x: Math.round((cx - lw / 2) * 100) / 100, y: Math.round((y0 - 2) * 100) / 100, w: lw, d: ld } } : {}),
    ...(precos ? { prices: { ...(c.prices ?? {}), ...precos } } : {}),
    ...(Array.isArray(p.extras) ? { extras: (p.extras as Rec[]).map((x) => ({ t: String(x.nome ?? x.texto ?? 'Item'), qty: num(x.qtd) ?? 1, unit: String(x.unidade ?? 'un'), price: num(x.preco) ?? 0 })) } : {}),
  };
  delete out.preview;
  return casaPronta({ ...out, niveis: out.niveis.map((n) => sincronizar(n)) });
}
/** Planta desenhada no quadro (em metros): retângulos de cômodos, aberturas pelo centro e móveis pelo centro. */
export type PlantaQuadro = {
  comodos: { nome: string; x: number; y: number; w: number; d: number; aberto?: boolean; piso?: Piso }[];
  aberturas: { tipo: 'porta' | 'janela' | 'correr' | 'dupla'; x: number; y: number; w: number }[];
  moveis: { tipo: string; x: number; y: number; w: number; d: number; rot: number }[];
  /** jardim e piscina: ficam no terreno, não entram na obra */ fora?: { tipo: 'jardim' | 'piscina'; x: number; y: number; w: number; d: number }[];
};
export function casaDaPlanta(pl: PlantaQuadro, title?: string): Casa {
  if (!pl.comodos.length) return novaCasa(title);
  const x0 = Math.min(...pl.comodos.map((c) => c.x)), y0 = Math.min(...pl.comodos.map((c) => c.y));
  const c = casaDeComodos(pl.comodos.map((r) => ({ nome: r.nome, x: r.x - x0, y: r.y - y0, w: r.w, d: r.d, ...(r.piso ? { piso: r.piso } : {}), ...(r.aberto ? { aberto: ['n', 's', 'l', 'o'] as LadoCom[] } : {}) })), { title });
  let n = c.niveis[0];
  // Varanda aberta: do lado da casa continua parede; só o lado da rua fica aberto.
  const amb = ambientes(n), nomesAbertos = new Set(pl.comodos.filter((r) => r.aberto).map((r) => r.nome));
  n = { ...n, paredes: n.paredes.map((p) => { const donos = amb.filter((a) => a.f.lados.some((l) => l.parede === p.id)); return p.tipo === 'aberto' && donos.length === 2 && donos.some((a) => !nomesAbertos.has(a.c.nome)) ? { ...p, tipo: 'bloco14' as const } : p; }) };
  for (const o of pl.aberturas) {
    const q: Pt = [o.x - x0, o.y - y0];
    const perto = n.paredes.filter((p) => p.tipo !== 'aberto').map((p) => ({ p, k: noTrecho(q, p.a, p.b) })).sort((a, b) => a.k.d - b.k.d)[0];
    if (!perto || perto.k.d > 0.6) continue;
    const nova = novaAbertura(perto.p.id, 0, o.tipo === 'janela' ? (o.w > 1.6 ? 'correr4' : 'correr2') : o.tipo === 'correr' ? 'correr' : 'interna');
    const w = Math.max(0.5, Math.min(6, o.w)), pos = posicaoLivre(n, perto.p.id, perto.k.t * compDe(perto.p), w);
    if (pos == null) continue;
    const posta = { ...nova, w, pos };
    // Porta que dá para a rua é a de entrada.
    const rua = posta.tipo === 'porta' && posta.modelo === 'interna' && ladosDaAbertura({ ...n, aberturas: [...n.aberturas, posta] }, posta).includes('fora');
    n = { ...n, aberturas: [...n.aberturas, rua ? { ...posta, modelo: 'externa' } : posta] };
  }
  n = { ...n, moveis: pl.moveis.filter((m) => Object.hasOwn(MOVEIS, m.tipo)).map((m) => ({ id: novoId('m'), tipo: m.tipo as TipoMovel, p: [Math.round((m.x - x0) * 100) / 100, Math.round((m.y - y0) * 100) / 100] as Pt, w: m.w, d: m.d, rot: m.rot })) };
  const fora = pl.fora ?? [], r2 = (v: number) => Math.round(v * 100) / 100;
  if (!fora.length) return { ...c, niveis: [n] };
  n = { ...n, moveis: [...n.moveis, ...fora.filter((f) => f.tipo === 'piscina').map((f) => ({ id: novoId('m'), tipo: 'piscina' as TipoMovel, p: [r2(f.x + f.w / 2 - x0), r2(f.y + f.d / 2 - y0)] as Pt, w: r2(f.w), d: r2(f.d), rot: 0 }))] };
  const tudo = [...pl.comodos, ...fora], lx = Math.min(...tudo.map((f) => f.x)), ly = Math.min(...tudo.map((f) => f.y));
  return { ...c, niveis: [n], lote: { x: r2(lx - x0), y: r2(ly - y0), w: r2(Math.max(...tudo.map((f) => f.x + f.w)) - lx), d: r2(Math.max(...tudo.map((f) => f.y + f.d)) - ly) } };
}

/** Escada na circulação (ou no maior cômodo de passagem) do pavimento. */
export function porEscada(casa: Casa, ni: number): Nivel {
  const n = casa.niveis[ni];
  if (n.escadas.length) return n;
  const amb = [...ambientes(n)].sort((a, b) => Number(b.c.uso === 'circulacao') - Number(a.c.uso === 'circulacao') || Number(b.c.uso === 'sala') - Number(a.c.uso === 'sala') || b.f.area - a.f.area), H = alturaDaEscada(casa, ni);
  for (const tipo of ['reta', 'U'] as const) for (const a of amb) {
    for (const l of a.f.lados) {
      const L = l.len, u: Pt = [(l.b[0] - l.a[0]) / L, (l.b[1] - l.a[1]) / L], nn: Pt = [-u[1], u[0]];
      const e = { id: novoId('e'), p: [0, 0] as Pt, w: 0.9, tipo, rot: Math.round((Math.atan2(u[1], u[0]) * 180) / Math.PI) - 90 }, cx = caixaDaEscada({ ...e, rot: 0 }, H), larg = Math.abs(cx[1][0] - cx[0][0]), comp = Math.abs(cx[2][1] - cx[1][1]);
      if (L < comp + 0.1) continue;
      const s = comp / 2 + 0.05; e.p = [l.a[0] + u[0] * s + nn[0] * (larg / 2 + 0.02), l.a[1] + u[1] * s + nn[1] * (larg / 2 + 0.02)];
      if (caixaDaEscada(e, H).every(([x, y]) => dentroDe([x + (e.p[0] - x) * 0.03, y + (e.p[1] - y) * 0.03], a.f.poly))) return { ...n, escadas: [{ ...e, p: [Math.round(e.p[0] * 100) / 100, Math.round(e.p[1] * 100) / 100] }] };
    }
  }
  return n;
}
/** A casa contada de volta para a IA: cômodos com medidas e o resumo do que existe. */
export function specDaCasa(c: Casa) {
  const r = (v: number) => Math.round(v * 100) / 100;
  return {
    titulo: c.title, padrao: c.padrao, regiao: c.regiao, fundacao: c.fundacao, margem: c.margin, mao_de_obra: c.labor, moeda: c.currency,
    telhado: c.niveis[c.niveis.length - 1].telhados[0]?.tipo ?? 'nenhum', telha: c.niveis[c.niveis.length - 1].telhados[0]?.telha,
    ...(c.lote ? { lote_largura_m: c.lote.w, lote_fundo_m: c.lote.d } : {}),
    pavimentos: c.niveis.map((n) => ({
      nome: n.nome, pe_direito: n.h,
      comodos: ambientes(n).map(({ c: q, f }) => { const b = caixa(f.poly); return { nome: q.nome, uso: q.uso, x_m: r(b.x0), y_m: r(b.y0), largura_m: r(b.x1 - b.x0), fundo_m: r(b.y1 - b.y0), area_m2: r(f.area), piso: q.piso, portas: n.aberturas.filter((o) => o.tipo === 'porta' && ladosDaAbertura(n, o).includes(q.id)).length, janelas: n.aberturas.filter((o) => o.tipo === 'janela' && ladosDaAbertura(n, o).includes(q.id)).length }; }),
      paredes: n.paredes.filter((p) => p.tipo !== 'aberto').length, pilares: n.pilares.length, vigas: n.vigas.length, escadas: n.escadas.length,
    })),
  };
}
