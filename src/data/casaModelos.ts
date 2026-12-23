/**
 * Casas prontas para começar, mobília automática e a casa descrita em texto (IA).
 * Todas nascem do mesmo jeito: retângulos dos cômodos → paredes → portas e janelas → estrutura → telhado → móveis.
 */
import {
  abrirAutomatico, acompanhar, ambientes, analisar, caixaGirada, caixaDaEscada, centroAbertura, comodosDe, compDe, novaCasa, alturaDaEscada, casaDeComodos, casaPronta, daParaAndar, dentroDe, dist, divisas, fechaCaminho, integrados, escadaMedidas, inserirParede, JANELAS, ladosDaAbertura, medidaLivre, MOVEIS, moverParede, naFace, noCaminho, nivelDeComodos, novaAbertura, novoComodo, novoId, noTrecho, posicaoLivre, PORTAS, semCobertura, semTeto, seCruzam, sincronizar, sugerirEstrutura, telhadoAutomatico, temEstrutura, usoDe, comGiro, patamaresDaEscada, usos, vagoEm,
  ACABAMENTOS, FORROS, FUNDACOES, PADROES, PRECO_MAX, PISOS, REGIOES, TELHADOS, TELHAS, USOS,
  type Abertura, type Acabamento, type Ambiente, type Casa, type Comodo, type Escada, type Face, type Forro, type LadoCom, type Lote, type ModeloJanela, type ModeloPorta, type Movel, type Nivel, type OpTelhado, type Parede, type Piso, type Pilar, type Pt, type Telhado, type TipoMovel, type TipoParede, type Uso, type Viga,
} from './casa';

/* ================= mobília automática ================= */

const POR_USO: Partial<Record<Uso, TipoMovel[]>> = {
  quarto: ['cama', 'armario'], sala: ['sofa', 'tv', 'mesa'], cozinha: ['pia', 'fogao', 'geladeira'], banheiro: ['vaso', 'pia', 'chuveiro'], servico: ['pia'], escritorio: ['mesa'], garagem: ['carro'], varanda: ['mesa'],
};
type Caixa = { x0: number; y0: number; x1: number; y1: number };
const caixa = (ps: Pt[]): Caixa => ({ x0: Math.min(...ps.map((p) => p[0])), y0: Math.min(...ps.map((p) => p[1])), x1: Math.max(...ps.map((p) => p[0])), y1: Math.max(...ps.map((p) => p[1])) });
const bate = (a: Caixa, b: Caixa, f = 0.02) => a.x0 < b.x1 - f && a.x1 > b.x0 + f && a.y0 < b.y1 - f && a.y1 > b.y0 + f;
/** Cabe inteiro no cômodo. As pontas podem encostar na parede, com folga de até 2 cm: nada do que é comprido, como o carro, entra nela. */
const cabeEm = (cs: Pt[], f: Face) => { const x0 = (cs[0][0] + cs[2][0]) / 2, y0 = (cs[0][1] + cs[2][1]) / 2, k = Math.min(0.03, 0.02 / Math.hypot(cs[0][0] - x0, cs[0][1] - y0)); return cs.every(([x, y]) => naFace([x + (x0 - x) * k, y + (y0 - y) * k], f)); };
/** Direção de a para b. */
const rumo = (p: { a: Pt; b: Pt }): Pt => { const L = compDe(p) || 1; return [(p.b[0] - p.a[0]) / L, (p.b[1] - p.a[1]) / L]; };
/** Espaço para abrir e passar na frente de uma porta, dos dois lados. */
const passo = (p: Parede, o: Abertura) => { const u = rumo(p), c = centroAbertura(p, o), k = 0.85; return caixa([-1, 1].flatMap((s) => [-1, 1].map((r): Pt => [c[0] + (u[0] * s * o.w) / 2 - u[1] * r * k, c[1] + (u[1] * s * o.w) / 2 + u[0] * r * k]))); };
/** O que as escadas ocupam num pavimento: a que sai dele, com o lugar de começar a subir, e a que chega do de baixo, com o lugar de chegar. */
const dasEscadas = (casa: Casa, ni: number) => [0, 1].flatMap((k) => (casa.niveis[ni - k]?.escadas ?? []).flatMap((e) => { const H = alturaDaEscada(casa, ni - k), { pe, chega } = patamaresDaEscada(e, H); return [caixaDaEscada(e, H), k ? chega : pe].map((q) => ({ id: e.id, cx: caixa(q) })); }));
/** O que já ocupa um pavimento (móveis, escadas e a passagem das portas) e a busca de um lugar livre para mais um móvel. */
function vagas(casa: Casa, ni: number, moveis: Movel[]) {
  const n = casa.niveis[ni], por = new Map(n.paredes.map((p) => [p.id, p]));
  const ocup: Caixa[] = [...moveis.map((m) => caixa(caixaGirada(m.p, m.w, m.d, m.rot))), ...dasEscadas(casa, ni).map((o) => o.cx)];
  const passagem = n.aberturas.filter((o) => o.tipo === 'porta').map((o) => ({ id: o.id, cx: passo(por.get(o.parede)!, o) }));
  const livre = (cx: Caixa) => !ocup.some((o) => bate(cx, o)) && !passagem.some((o) => bate(cx, o.cx));
  /** Por onde o carro entra num cômodo: os portões e, da frente aberta mais larga para a mais estreita, os vãos entre pilares. Cada um com o rumo para dentro. */
  const entradas = ({ c, f }: Ambiente) => {
    const portoes = n.aberturas.filter((o) => o.modelo === 'portao' && ladosDaAbertura(n, o).includes(c.id)).map((o) => ({ w: por.get(o.parede)!, de: o.pos - o.w / 2, ate: o.pos + o.w / 2, id: o.id }));
    const abertas = divisas(n, 1).filter((q) => q.w.tipo === 'aberto' && [q.x, q.y].includes(c.id) && [q.x, q.y].includes('fora')).sort((p, q) => q.ate - q.de - (p.ate - p.de)).flatMap(({ w, de, ate }) => {
      const u = rumo(w), ms = [de, ...n.pilares.filter((p) => noTrecho(p.p, w.a, w.b).d < 0.25).map((p) => (p.p[0] - w.a[0]) * u[0] + (p.p[1] - w.a[1]) * u[1]).filter((x) => x > de + 0.3 && x < ate - 0.3).sort((a, b) => a - b), ate];
      return ms.slice(1).map((b, i) => ({ w, de: ms[i], ate: b, id: '' }));
    });
    return [...portoes, ...abertas].map((e) => { const u = rumo(e.w), m = (e.de + e.ate) / 2, k = naFace([e.w.a[0] + u[0] * m - u[1] * 0.2, e.w.a[1] + u[1] * m + u[0] * 0.2], f) ? 1 : -1; return { ...e, u, nn: [-u[1] * k, u[0] * k] as Pt }; });
  };
  /** O carro na vaga: de frente para a rua, no meio do vão por onde entra. Vão de 5 m ou mais são duas vagas. */
  const naVaga = (a: Ambiente, w: number, d: number, pesa?: (cs: Pt[]) => number) => {
    for (const { w: p, de, ate, id, u, nn } of entradas(a)) for (let L = ate - de, q = Math.max(1, Math.floor((L - 0.1) / 2.45)), i = 0; i < q && L >= w + 0.2; i++) {
      const s = de + (L * (i + 0.5)) / q, rot = Math.round((Math.atan2(nn[0], -nn[1]) * 180) / Math.PI), cabe: { p: Pt; cx: Caixa }[] = [];
      for (let k = d / 2; k < d / 2 + 8; k += 0.05) {
        const c: Pt = [Math.round((p.a[0] + u[0] * s + nn[0] * k) * 1000) / 1000, Math.round((p.a[1] + u[1] * s + nn[1] * k) * 1000) / 1000], cs = caixaGirada(c, w, d, rot), cx = caixa(cs);
        if (cabeEm(cs, a.f) && !ocup.some((o) => bate(cx, o)) && !passagem.some((o) => o.id !== id && bate(cx, o.cx)) && pesa?.(cs) !== Infinity) cabe.push({ p: c, cx });
      }
      if (cabe.length) return { ...cabe[cabe.length >> 1], rot };
    }
    return null;
  };
  /** Melhor lugar no cômodo: encostado na parede, sem tapar porta nem subir em outro móvel. `outro` é o móvel posto antes dele; `pesa`, quanto tirar da nota do lugar (Infinity: não serve). */
  const procura = ({ c, f }: Ambiente, t: TipoMovel, w: number, d: number, outro?: Movel, pesa?: (cs: Pt[]) => number) => {
    let melhor: { p: Pt; rot: number; s: number; cx: Caixa } | null = null;
    if (t === 'carro') { const v = naVaga({ c, f }, w, d, pesa); if (v) return v; }
    // A mesa ocupa também o lugar das cadeiras, meio metro de cada lado.
    const cad = t === 'mesa' ? [w >= 1.5 ? 1.12 : 0, 1.12] : [0, 0];
    const tenta = (p: Pt, rot: number, s: number) => {
      const cs = caixaGirada(p, w + cad[0], d + cad[1], rot), cx = caixa(cs);
      if ((melhor && s <= melhor.s) || !cabeEm(cs, f) || !livre(cx)) return;
      if (pesa) { s -= pesa(caixaGirada(p, w, d, rot)); if (s === -Infinity || (melhor && s <= melhor.s)) return; }
      melhor = { p: [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000], rot, s, cx };
    };
    if (t === 'mesa' || t === 'carro') {
      const q = caixa(f.poly), meio: Pt = [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2];
      const grade = (nx: number, ny: number) => { for (const rot of [0, 90]) for (let i = 1; i < nx; i++) for (let k = 1; k < ny; k++) { const p: Pt = [q.x0 + ((q.x1 - q.x0) * i) / nx, q.y0 + ((q.y1 - q.y0) * k) / ny], folga = Math.min(...f.poly.map((a, j) => noTrecho(p, a, f.poly[(j + 1) % f.poly.length]).d), ...ocup.map((o) => Math.hypot(Math.max(o.x0 - p[0], 0, p[0] - o.x1), Math.max(o.y0 - p[1], 0, p[1] - o.y1)))); tenta(p, rot, folga - Math.hypot(p[0] - meio[0], p[1] - meio[1]) * 0.02); } };
      grade(12, 12); if (!melhor) grade(Math.ceil((q.x1 - q.x0) / 0.1), Math.ceil((q.y1 - q.y0) / 0.1)); // cômodo cheio: procura palmo a palmo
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
        const p: Pt = [l.a[0] + u[0] * s + nn[0] * (d / 2 + 0.02), l.a[1] + u[1] * s + nn[1] * (d / 2 + 0.02)];
        // TV de frente para o sofá; fogão e geladeira perto da pia.
        if (t === 'tv' && outro?.tipo === 'sofa') nota += Math.abs((((outro.rot - rot) % 360) + 360) % 360 - 180) < 5 ? 3 - Math.hypot(p[0] - outro.p[0], p[1] - outro.p[1]) * 0.2 : -1;
        if ((t === 'fogao' || t === 'geladeira') && outro) nota += 3 - Math.hypot(p[0] - outro.p[0], p[1] - outro.p[1]);
        tenta(p, rot, nota);
      }
    }
    return melhor as { p: Pt; rot: number; cx: Caixa } | null;
  };
  return { ocup, passagem, livre, procura };
}
/** O tamanho menor de cada móvel, para onde o normal não cabe. */
const MENOR: Partial<Record<TipoMovel, [number, number]>> = { sofa: [1.8, 0.9], armario: [1.4, 0.6], mesa: [1.2, 0.8] };
/** Coloca os móveis básicos de cada cômodo vazio. `menos` são os cômodos que devem continuar vazios. */
export function mobiliar(casa: Casa, ni: number, menos?: Set<string>): Nivel {
  const n = casa.niveis[ni], moveis: Movel[] = [...n.moveis], { ocup, procura } = vagas(casa, ni, moveis), escadas = [0, 1].flatMap((k) => (casa.niveis[ni - k]?.escadas ?? []).map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni - k))));
  for (const a of ambientes(n)) {
    const { c, f } = a;
    if (menos?.has(c.id) || moveis.some((m) => dentroDe(m.p, f.poly))) continue;
    const lista = [...(POR_USO[c.uso] ?? [])];
    if (c.uso === 'quarto' && f.area < 7.5) lista[0] = 'solteiro';
    if (c.uso === 'banheiro' && (f.area < 2.2 || /lavabo/i.test(c.nome))) lista.splice(2, 1);
    for (const t of lista) {
      let { w, d } = MOVEIS[t] as { w: number; d: number };
      if (t === 'pia' && c.uso === 'cozinha') w = 1.6; if (t === 'pia' && c.uso === 'banheiro') { w = 0.8; d = 0.45; } if (t === 'pia' && c.uso === 'servico') w = 0.7;
      if (t === 'sofa' && f.area < 12) w = 1.8; if (t === 'armario' && f.area < 9) w = 1.4; if (t === 'mesa' && c.uso === 'escritorio') { w = 1.3; d = 0.6; }
      const antes = moveis[moveis.length - 1];
      // Fechar o caminho entre as portas pesa contra o lugar, menos que tapar janela com móvel alto. Garagem e varanda têm um lado inteiro aberto.
      const passa = ['garagem', 'varanda'].includes(c.uso) ? undefined : (cs: Pt[]) => (daParaAndar(n, c.id, [...escadas, ...moveis.map((x) => caixaGirada(x.p, x.w, x.d, x.rot)), cs]) ? 0 : 3);
      let m = procura(a, t, w, d, antes, passa);
      if (!m && MENOR[t] && w > MENOR[t][0] && c.uso !== 'escritorio') { [w, d] = MENOR[t]; m = procura(a, t, w, d, antes, passa); }
      if (m) { moveis.push({ id: novoId('m'), tipo: t, p: m.p, w, d, rot: m.rot, auto: true }); ocup.push(m.cx); }
    }
  }
  return { ...n, moveis };
}

/**
 * Porta ou escada nova em cima de um móvel que o trama pôs: o cômodo se arruma de novo em volta dela. Quando isso não resolve (a pessoa
 * já mexeu ali, ou algum móvel ficaria sem lugar), a porta recebe nulo e procura outro ponto; embaixo da escada, só aquele cômodo fica como está.
 */
export function desviarMoveis(casa: Casa, ni: number, de: 'porta' | 'escada' = 'porta'): Nivel | null {
  let n = casa.niveis[ni]; const amb = ambientes(n), portas = n.aberturas.filter((o) => o.tipo === 'porta').map((o) => ({ o, w: n.paredes.find((p) => p.id === o.parede)!, de: ladosDaAbertura(n, o) })), degraus = [0, 1].flatMap((k) => (casa.niveis[ni - k]?.escadas ?? []).map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni - k))));
  for (const { c, f } of amb) {
    const dele = n.moveis.filter((m) => naFace(m.p, f)), dela = portas.filter((p) => p.de.includes(c.id));
    if (!dele.some((m) => { const cx = caixaGirada(m.p, m.w, m.d, m.rot); return m.auto && (de === 'porta' ? dela.some(({ o, w }) => noCaminho(w, o.pos, o.w, cx)) : degraus.some((q) => seCruzam(q, cx))); })) continue;
    const resto = n.moveis.filter((m) => !dele.includes(m)), novos = dele.some((m) => !m.auto) ? [] : mobiliar({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? { ...n, moveis: resto } : x)) }, ni, new Set(amb.filter((a) => a.c !== c).map((a) => a.c.id))).moveis.slice(resto.length);
    // Cada peça continua sendo a mesma, só muda de lugar.
    const vai = new Map(dele.map((m) => { const k = novos.findIndex((x) => x.tipo === m.tipo); return [m, k < 0 ? null : { ...novos.splice(k, 1)[0], id: m.id }] as const; }));
    // O carro entra de frente: de lado na garagem não é outro lugar para ele.
    if ([...vai].some(([m, x]) => !x || (m.tipo === 'carro' && (m.rot - x.rot) % 180 !== 0))) { if (de === 'porta') return null; continue; }
    n = { ...n, moveis: n.moveis.map((m) => vai.get(m) ?? m) };
  }
  return n;
}
/** Escada nova: os móveis que o trama pôs saem de baixo dela e do vão que ela abre em cima. No cômodo em que a pessoa já mexeu, ou sem outro lugar para eles, tudo fica como está e o aviso aparece. */
export const darLugarNaEscada = (casa: Casa, ni: number): Casa => ({ ...casa, niveis: casa.niveis.map((n, i) => (i === ni || i === ni + 1 ? desviarMoveis(casa, i, 'escada') ?? n : n)) });
/** As portas e janelas que faltam, com o caminho livre: móvel que o trama pôs dá lugar à porta; do que a pessoa pôs, é a porta que foge. */
export function abrirTudo(casa: Casa): Casa {
  const a = abrirAutomatico(casa), ns = a.niveis.map((n, i) => (n === casa.niveis[i] ? n : desviarMoveis(a, i)));
  return { ...a, niveis: ns.every((n) => n) ? (ns as Nivel[]) : ((b) => ns.map((n, i) => n ?? b.niveis[i]))(abrirAutomatico(casa, true)) };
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
/** Terreno que vem junto com a casa pronta de piscina. Não é o da pessoa: sai com ela. */
const LOTE_PRONTO: Lote = { x: -1.8, y: -2, w: 17, d: 18 };
const meu = (l?: Lote) => (l && !(['x', 'y', 'w', 'd'] as const).every((k) => l[k] === LOTE_PRONTO[k]) ? l : undefined);
/** Canto da frente, à esquerda: é dele que se medem os recuos. */
const frente = (c: Casa): Pt | null => { const ps = c.niveis[0].paredes.filter((p) => p.tipo !== 'muro').flatMap((p) => [p.a, p.b]); return ps.length ? [Math.min(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[1]))] : null; };
/** Outra planta no lugar da atual: região, preços, margem, moeda, itens à parte, nome e terreno (com os recuos) continuam os da pessoa. O padrão também, se foi ela que escolheu. */
export function trocarPlanta(de: Casa, para: Casa): Casa {
  const { regiao, incl, labor, margin, currency, rates, ratesAt, prices, extras, title } = de, dela = meu(de.lote), a = dela && frente(de), b = dela && frente(para);
  const lote = meu(para.lote) ?? (dela && a && b ? { ...dela, x: mil(dela.x + b[0] - a[0]), y: mil(dela.y + b[1] - a[1]) } : dela) ?? para.lote;
  return { ...para, ...(de.padraoMeu ? { padrao: de.padrao, padraoMeu: true } : {}), regiao, incl, labor, margin, currency, rates, ...(ratesAt ? { ratesAt } : {}), ...(prices ? { prices } : {}), ...(extras ? { extras } : {}), ...(lote ? { lote } : {}), ...(title && title !== novaCasa().title && !TITULOS_PRONTOS.has(title) ? { title } : {}) };
}
/** O nome com que cada modelo nasce: ninguém digitou, então dá lugar ao do modelo novo. */
const TITULOS_PRONTOS = new Set(['Kitnet', 'Casa de 2 quartos', 'Casa de 3 quartos', 'Sobrado', 'Casa em L']);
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
      { nome: 'Circulação', x: 0, y: 3.6, w: 11.8, d: 1.2 }, { nome: 'Banheiro social', x: 8.6, y: 4.8, w: 3.2, d: 1.6 },
      { nome: 'Sala', x: 0, y: 4.8, w: 5.4, d: 4.6, junto: ['Cozinha'] }, { nome: 'Cozinha', x: 5.4, y: 4.8, w: 3.2, d: 4.6 }, { nome: 'Área de serviço', x: 8.6, y: 6.4, w: 3.2, d: 1.6 },
      { nome: 'Garagem', x: 8.6, y: 8, w: 3.2, d: 5, aberto: ['s'] }, { nome: 'Varanda gourmet', x: 0, y: 9.4, w: 5.4, d: 2.8, aberto: ['s', 'l', 'o'] },
    ], { title: 'Casa de 3 quartos' }), { telhado: { tipo: 'quatro' } }),
  },
  {
    id: 'sobrado', nome: 'Sobrado de 3 quartos', desc: 'Dois pavimentos, escada e laje',
    faz: () => {
      const c = casaDeComodos([
        { nome: 'Cozinha', x: 0, y: 0, w: 3.8, d: 3.3, junto: ['Sala'] }, { nome: 'Área de serviço', x: 3.8, y: 0, w: 1.9, d: 3.3 }, { nome: 'Lavabo', x: 5.7, y: 0, w: 2.1, d: 1.5 },
        { nome: 'Circulação', x: 5.7, y: 1.5, w: 2.1, d: 6.5, junto: ['Sala'] }, { nome: 'Sala', x: 0, y: 3.3, w: 5.7, d: 4.7 },
        { nome: 'Garagem', x: 0, y: 8, w: 7.8, d: 4.8, aberto: ['s', 'l', 'o'] },
      ], { title: 'Sobrado' });
      const cima = nivelDeComodos([
        { nome: 'Quarto 2', x: 0, y: 0, w: 3.1, d: 3.3 }, { nome: 'Banheiro', x: 3.1, y: 0, w: 1.6, d: 3.3 }, { nome: 'Quarto 3', x: 4.7, y: 0, w: 3.1, d: 3.3 },
        { nome: 'Circulação', x: 0, y: 3.3, w: 7.8, d: 1.1, junto: ['Hall'] }, { nome: 'Hall', x: 5.7, y: 4.4, w: 2.1, d: 3.6, uso: 'circulacao' }, { nome: 'Suíte', x: 0, y: 4.4, w: 4.1, d: 3.6 }, { nome: 'Banheiro da suíte', x: 4.1, y: 4.4, w: 1.6, d: 3.6 },
      ], { nome: 'Superior' });
      // Escada em U no fundo do hall: começa e termina do lado do corredor.
      const terreo: Nivel = { ...c.niveis[0], laje: 'trelicada', escadas: [{ id: novoId('e'), p: [6.75, 6.5], w: 0.9, tipo: 'U', rot: 180 }] };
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
      return casaPronta({ ...c, padrao: 'alto', lote: { ...LOTE_PRONTO }, niveis: [{ ...n, moveis: [...n.moveis, { id: novoId('m'), tipo: 'piscina', p: [10, 12.2], w: 6, d: 3, rot: 0 }, { id: novoId('m'), tipo: 'arvore', p: [2.4, 13.4], w: 2.2, d: 2.2, rot: 0 }] }] });
    },
  },
];

/* ================= casa descrita (IA e planta do quadro) ================= */

type Rec = Record<string, unknown>;
const ehObj = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
const itens = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter(ehObj) : []);
const texto = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');
/** Número, ou texto com um número ("3,5"). Nulo, vazio e o resto não contam: vale o padrão de quem pergunta. */
const num = (v: unknown): number | undefined => {
  const s = typeof v === 'string' ? v.trim() : '', n = typeof v === 'number' ? v : s ? Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s) : NaN;
  return Number.isFinite(n) ? n : undefined;
};
const prende = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
/** Medida acima de zero, presa na faixa. */
const medida = (v: unknown, lo: number, hi: number) => { const n = num(v); return n != null && n > 0 ? prende(n, lo, hi) : undefined; };
/** Medida que só vale dentro da faixa: fora dela é engano, não pedido. */
const entre = (v: unknown, lo: number, hi: number) => { const n = num(v); return n != null && n >= lo && n <= hi ? n : undefined; };
const sem = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const logico = (v: unknown) => (typeof v === 'boolean' ? v : ['sim', 'true'].includes(sem(v)) ? true : ['nao', 'false'].includes(sem(v)) ? false : undefined);
/** Aceita a chave ou o nome em português ("Quatro águas" → quatro). */
const achar = <T extends string>(v: unknown, em: Record<T, string | { label: string }>): T | undefined => {
  const s = sem(v); if (!s) return undefined;
  const ks = Object.keys(em) as T[], nome = (k: T) => sem(typeof em[k] === 'string' ? em[k] : (em[k] as { label: string }).label);
  return ks.find((k) => sem(k) === s) ?? ks.find((k) => nome(k) === s) ?? ks.find((k) => nome(k).startsWith(s) || s.startsWith(nome(k)));
};
const LADO: Record<string, LadoCom> = { n: 'n', norte: 'n', cima: 'n', topo: 'n', fundos: 'n', s: 's', sul: 's', baixo: 's', frente: 's', l: 'l', leste: 'l', direita: 'l', o: 'o', oeste: 'o', esquerda: 'o' };
const lado = (v: unknown) => { const s = sem(v); return Object.hasOwn(LADO, s) ? LADO[s] : undefined; };
/** Lista do pedido: vazia quer dizer "nenhum"; ausente ou só com lixo, "não falei disso". */
const lista = <T>(v: unknown, corte: RegExp, le: (x: unknown) => T | undefined): T[] | undefined => {
  const xs = Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? v.split(corte) : null, r = (xs ?? []).map(le).filter((x): x is T & {} => !!x);
  return xs && (r.length || !xs.length) ? r : undefined;
};

/* ---- cada parede e quem mora de cada lado dela ---- */

const RUA = 'fora', LADOS: LadoCom[] = ['n', 's', 'l', 'o'], NOME_LADO = { n: 'norte', s: 'sul', l: 'leste', o: 'oeste' } as const;
const mil = (v: number) => Math.round(v * 1000) / 1000;
const meio = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const quemEm = (n: Nivel) => { const amb = ambientes(n); return (q: Pt) => amb.find((a) => naFace(q, a.f))?.c.id ?? RUA; };
/** Trecho de parede entre dois encontros, sempre de oeste para leste ou de norte para sul. `antes` é quem fica ao norte (ou a oeste) dele; `depois`, ao sul (ou a leste). */
type Linha = { a: Pt; b: Pt; hor: boolean };
type Trecho = Linha & { p: Parede; antes: string; depois: string };
function trechos(n: Nivel): Trecho[] {
  const { nos } = analisar(n.paredes), por = new Map(n.paredes.map((p) => [p.id, p])), faces = new Map<string, { id: string; em: number; lado: number }[]>();
  // De quem é cada face da parede sai do contorno dos cômodos, e vale até no pedaço mais curto que a espessura dela.
  for (const { c, f } of ambientes(n)) for (const l of f.lados) {
    const p = por.get(l.parede)!, [x, y] = rumo(p), m = meio(l.a, l.b), d: Pt = [m[0] - p.a[0], m[1] - p.a[1]], k = x * d[1] - y * d[0];
    faces.set(p.id, [...(faces.get(p.id) ?? []), { id: c.id, em: x * d[0] + y * d[1], lado: Math.abs(k) > 1e-4 ? k : x * (l.b[0] - l.a[0]) + y * (l.b[1] - l.a[1]) }]);
  }
  return n.paredes.filter((p) => p.tipo !== 'muro' && compDe(p) > 1e-6).flatMap((p) => {
    const L = compDe(p), [x, y] = rumo(p), hor = Math.abs(x) >= Math.abs(y), frente = hor ? x > 0 : y > 0, pt = (t: number): Pt => [mil(p.a[0] + x * t), mil(p.a[1] + y * t)];
    const ts = [0, L, ...nos.flatMap((q) => { const t = noTrecho(q, p.a, p.b); return t.d <= 0.08 ? [t.t * L] : []; })].sort((a, b) => a - b).filter((t, i, v) => !i || t - v[i - 1] > 0.02);
    return ts.slice(1).map((t, i): Trecho => {
      const [a, b] = frente ? [pt(ts[i]), pt(t)] : [pt(t), pt(ts[i])], de = (sinal: number) => faces.get(p.id)?.find((q) => q.lado * sinal > 0 && q.em > ts[i] - 0.01 && q.em < t + 0.01)?.id ?? RUA, s = hor === frente ? 1 : -1;
      return { p, a, b, hor, antes: de(-s), depois: de(s) };
    });
  });
}
const ladoEm = (t: Trecho, id: string): LadoCom | undefined => (t.antes === t.depois ? undefined : t.antes === id ? (t.hor ? 's' : 'l') : t.depois === id ? (t.hor ? 'n' : 'o') : undefined);
const outro = (t: Trecho, id: string) => (t.antes === id ? t.depois : t.antes);
const naRua = (t: Trecho) => t.antes === RUA || t.depois === RUA;
/** O meio do trecho `t` cai em cima do trecho `v`. */
const sobre = (t: Linha, v: Linha) => { const q = noTrecho(meio(t.a, t.b), v.a, v.b); return v.hor === t.hor && q.d <= 0.05 && q.t > 0 && q.t < 1; };
/** Cômodo como a IA lê e escreve: o retângulo de eixo a eixo que o contém (`reto` quando ele é esse retângulo), os lados sem parede para a rua e os vizinhos com quem é um ambiente só. */
type Retrato = { c: Comodo; f: Face; ts: Trecho[]; x: number; y: number; w: number; d: number; reto: boolean; aberto: LadoCom[]; junto: string[] };
function retratos(n: Nivel): Retrato[] {
  const todos = trechos(n), soma = (ts: Trecho[]) => ts.reduce((s, t) => s + dist(t.a, t.b), 0);
  const livre = (ts: Trecho[]) => { const o = soma(ts.filter((t) => t.p.tipo === 'aberto')); return o > 0.3 && o >= soma(ts) / 2; };
  return ambientes(n).map(({ c, f }) => {
    const ts = todos.filter((t) => ladoEm(t, c.id)), b = caixa(ts.length ? ts.flatMap((t) => [t.a, t.b]) : f.poly);
    const reto = !f.furos.length && ts.every((t) => (t.hor ? [b.y0, b.y1] : [b.x0, b.x1]).some((v) => [t.a, t.b].every((p) => Math.abs(p[t.hor ? 1 : 0] - v) < 0.05)));
    return {
      c, f, ts, x: mil(b.x0), y: mil(b.y0), w: mil(b.x1 - b.x0), d: mil(b.y1 - b.y0), reto,
      aberto: LADOS.filter((l) => livre(ts.filter((t) => outro(t, c.id) === RUA && ladoEm(t, c.id) === l))),
      junto: [...new Set(ts.map((t) => outro(t, c.id)))].filter((q) => q !== RUA && livre(ts.filter((t) => outro(t, c.id) === q))),
    };
  });
}
type Ret = { x: number; y: number; w: number; d: number };
/** Junta coordenadas a menos de `folga` uma da outra: vale a menor. */
const juntar = (vs: number[], folga: number) => { const m = new Map<number, number>(); let base = -Infinity; for (const v of [...new Set(vs)].sort((a, b) => a - b)) { if (v - base > folga) base = v; m.set(v, base); } return m; };
/** Cômodo em L, T ou U repartido em retângulos, pelo eixo das paredes dele. Parede inclinada vira degrau. */
function pedacos(ts: Trecho[]): Ret[] {
  const [mx, my] = ([0, 1] as const).map((k) => juntar(ts.flatMap((t) => [t.a[k], t.b[k]]), 0.08)), xs = [...new Set(mx.values())], ys = [...new Set(my.values())], de = ts.map((t) => [t.a, t.b].map((p): Pt => [mx.get(p[0])!, my.get(p[1])!]));
  const dentro = (x: number, y: number) => de.filter(([a, b]) => a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])).length % 2 === 1;
  return xs.slice(1).flatMap((x, i) => ys.slice(1).flatMap((y, j) => (dentro((xs[i] + x) / 2, (ys[j] + y) / 2) ? [{ x: xs[i], y: ys[j], w: x - xs[i], d: y - ys[j] }] : [])));
}
/** O tipo de parede que mais aparece na fachada e nas divisórias. */
function comuns(niveis: Nivel[]): { fora: TipoParede; dentro: TipoParede } {
  const ts = niveis.flatMap((n) => trechos(n)).filter((t) => t.p.tipo !== 'aberto' && t.antes !== t.depois);
  const maior = (xs: Trecho[], pad: TipoParede) => { const m = new Map<TipoParede, number>(); xs.forEach((t) => m.set(t.p.tipo, (m.get(t.p.tipo) ?? 0) + dist(t.a, t.b))); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] ?? pad; };
  return { fora: maior(ts.filter(naRua), 'bloco14'), dentro: maior(ts.filter((t) => !naRua(t)), 'bloco9') };
}

/* ---- da lista de cômodos às paredes ---- */

type Estilo = Pick<Parede, 'tipo' | 'h' | 'cor'>;
/** Área de um cômodo na planta: um retângulo, ou vários quando ele é em L ou T. `fixo`: já existe assim, então as paredes dele não se juntam a outras. */
type Area = { rs: Ret[]; fixo?: boolean; faz: (p: Pt) => Comodo };
/**
 * Paredes de um pavimento a partir das áreas dos cômodos. Onde duas se cobrem, a menor recorta a maior; paredes novas a menos de 16 cm de outra viram uma só.
 * `como` escolhe a parede de cada trecho: recebe o número do cômodo ao norte (ou a oeste) e ao sul (ou a leste); sem número é a rua. `cortes` são pontos onde a parede pode mudar.
 */
function planta(cs: Area[], como: (t: Linha, antes?: number, depois?: number) => Estilo, cortes: Pt[] = []): Nivel {
  const eixo = (de: (r: Ret) => [number, number]) => {
    const vs = (fixo: boolean) => cs.filter((c) => !!c.fixo === fixo).flatMap((c) => c.rs.flatMap(de)).map(mil), m = juntar(vs(true), 0.08), fixas = [...m.keys()], perto = (v: number) => fixas.reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p), Infinity);
    const livres = vs(false).filter((v) => { const f = perto(v), cola = Math.abs(f - v) <= 0.16; if (cola) m.set(v, m.get(f)!); return !cola; });
    juntar(livres, 0.16).forEach((v, k) => m.set(k, v));
    return (r: Ret) => de(r).map((v) => m.get(mil(v))!);
  };
  const fx = eixo((r) => [r.x, r.x + r.w]), fy = eixo((r) => [r.y, r.y + r.d]), larg = (v: number[]) => v[1] - v[0], total = cs.map((c) => c.rs.reduce((s, r) => s + r.w * r.d, 0));
  const rs = cs.flatMap((c, i) => c.rs.map((r) => ({ i, x: fx(r), y: fy(r) })).filter((r) => Math.min(larg(r.x), larg(r.y)) > (c.fixo ? 0.02 : 0.3))).sort((p, q) => total[p.i] - total[q.i]);
  const dono = (x: number, y: number) => rs.find((r) => x >= r.x[0] && x <= r.x[1] && y >= r.y[0] && y <= r.y[1])?.i, linhas = (k: 'x' | 'y') => [...new Set(rs.flatMap((r) => r[k]))].sort((a, b) => a - b), paredes: Parede[] = [];
  for (const hor of [true, false]) for (const l of linhas(hor ? 'y' : 'x')) {
    const lados = (v: number) => [-0.01, 0.01].map((s) => (hor ? dono(v, l + s) : dono(l + s, v))), ks = linhas(hor ? 'x' : 'y').filter((v) => { const [p, q] = [lados(v - 0.01), lados(v + 0.01)]; return p[0] !== q[0] || p[1] !== q[1]; });
    for (const c of cortes) { const v = c[hor ? 0 : 1]; if (Math.abs(c[hor ? 1 : 0] - l) <= 0.05 && ks.every((z) => Math.abs(z - v) > 0.1)) ks.push(v); }
    ks.sort((a, b) => a - b).slice(1).forEach((v, i) => {
      const [x, y] = lados((ks[i] + v) / 2); if (x === y) return;
      const [a, b]: Pt[] = hor ? [[ks[i], l], [v, l]] : [[l, ks[i]], [l, v]], e = como({ a, b, hor }, x, y), u = paredes[paredes.length - 1];
      // Trechos seguidos e iguais, na mesma linha, são uma parede só.
      if (u && dist(u.b, a) < 1e-6 && u.a[hor ? 1 : 0] === l && u.tipo === e.tipo && u.h === e.h && u.cor === e.cor) u.b = b; else paredes.push({ id: novoId('p'), a, b, ...e });
    });
  }
  const ja = new Set<number>();
  return sincronizar({ ...novaCasa().niveis[0], paredes, comodos: comodosDe(paredes).flatMap((f) => { const i = dono(...f.c); if (i == null) return []; const c = cs[i].faz(f.c), outra = ja.has(i); ja.add(i); return [outra ? { ...c, id: novoId('c'), nome: `${c.nome} 2` } : c]; }) });
}

export type AberturaSpec = { comodo: string; lado: LadoCom; modelo: ModeloPorta | ModeloJanela; larg?: number; /** 0 a 1 ao longo do lado */ em?: number; pavimento?: string };
/** Põe uma abertura no lado pedido de um cômodo. Se a parede já está cheia, ela sai um pouco menor. */
export function abrirNoLado(n: Nivel, a: AberturaSpec): Nivel {
  const alvo: Record<LadoCom, Pt> = { n: [0, 1], s: [0, -1], l: [-1, 0], o: [1, 0] };
  const o = novaAbertura('', 0, a.modelo); if (a.larg) o.w = prende(a.larg, 0.4, 8);
  const ls = ambientes(n).filter((x) => sem(x.c.nome) === sem(a.comodo)).flatMap((amb) => amb.f.lados.filter((l) => { const L = l.len || 1, nn: Pt = [-(l.b[1] - l.a[1]) / L, (l.b[0] - l.a[0]) / L]; return nn[0] * alvo[a.lado][0] + nn[1] * alvo[a.lado][1] > 0.7; }).sort((p, q) => q.len - p.len));
  for (const k of [1, 0.8, 0.6]) for (const l of ls) {
    const p = n.paredes.find((x) => x.id === l.parede)!, L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), u: Pt = [(p.b[0] - p.a[0]) / L, (p.b[1] - p.a[1]) / L], t = (q: Pt) => (q[0] - p.a[0]) * u[0] + (q[1] - p.a[1]) * u[1];
    const [de, ate] = [t(l.a), t(l.b)].sort((x, y) => x - y), w = mil(Math.min(o.w * k, ate - de - 0.12));
    if (w < 0.4) continue;
    const pos = posicaoLivre(n, p.id, de + (ate - de) * prende(a.em ?? 0.5, 0, 1), w, undefined, de, ate);
    if (pos != null) return { ...n, aberturas: [...n.aberturas, comGiro(n, { ...o, parede: p.id, w, pos })] };
  }
  return n;
}
const MODELO_ABERTURA: [RegExp, ModeloPorta | ModeloJanela][] = [[/portao|garagem/, 'portao'], [/correr.*vidro|porta.*correr|porta.?janela/, 'correr'], [/vao/, 'vao'], [/entrada|externa|principal/, 'externa'], [/maxim|basculante/, 'maximar'], [/fixo/, 'fixo'], [/janela.*(grande|4|larga)/, 'correr4'], [/janela/, 'correr2'], [/porta/, 'interna']];
export const modeloDe = (s: unknown): ModeloPorta | ModeloJanela => { const t = sem(s); return (Object.hasOwn(PORTAS, t) || Object.hasOwn(JANELAS, t) ? t : MODELO_ABERTURA.find(([r]) => r.test(t))?.[1] ?? 'interna') as ModeloPorta | ModeloJanela; };

/* ---- o que a planta nova recebe da antiga ---- */

/** Onde fica, entre `c` e `d`, o que estava em `v` entre `a` e `b`: à mesma distância da ponta mais perto; no meio, continua no meio. */
const preso = (v: number, a: number, b: number, c: number, d: number) => (Math.abs(2 * v - a - b) < 0.2 ? v + (c - a + d - b) / 2 : 2 * v < a + b ? v + c - a : v + d - b);
/** Põe a abertura perto do ponto `c` do trecho; se não cabe, sai menor, até `min`. Com `desvio`, só serve inteira e quase sem sair do lugar. */
function pousar(n: Nivel, o: Abertura, de: Parede, t: Trecho, c: Pt, min = 0.4, desvio?: number): Nivel | null {
  const p = t.p, em = (q: Pt) => noTrecho(q, p.a, p.b).t * compDe(p), s = em(c), [x, y] = desvio == null ? [em(t.a), em(t.b)].sort((a, b) => a - b) : [0, compDe(p)], [u, v] = [rumo(de), rumo(p)], vira = u[0] * v[0] + u[1] * v[1] < 0;
  for (let w = Math.min(o.w, mil(y - x - 0.1)); w >= (desvio == null ? Math.min(min, o.w) : o.w); w = mil(w - 0.05)) {
    const pos = posicaoLivre(n, p.id, s, w, o.id, x, y); if (pos == null || (desvio != null && Math.abs(pos - s) > desvio)) continue;
    // Parede desenhada no outro sentido: a folha continua abrindo para o mesmo lado do mundo.
    return { ...n, aberturas: [...n.aberturas.filter((z) => z.id !== o.id), { ...o, parede: p.id, pos, w, ...(vira ? { lado: !o.lado || undefined, inv: !o.inv || undefined } : {}) }] };
  }
  return null;
}
/**
 * Portas e janelas de `antes` na planta `n`: no mesmo ponto do chão, se ainda há parede ali; senão, na divisa dos mesmos dois cômodos.
 * Com `andou` (as paredes são as mesmas, só mudaram de lugar), a divisa vem primeiro e, na falta dela, serve outra parede do cômodo.
 */
function levarAberturas(antes: Nivel, n: Nivel, andou = false): Nivel {
  const velhos = trechos(antes), novos = trechos(n).filter((t) => t.p.tipo !== 'aberto'), tem = new Set(n.aberturas.map((o) => o.id));
  const arejado = (m: Nivel) => { const u = new Map(ambientes(m).map((a) => [a.c.id, a.c.uso])); return (t: Trecho) => [t.antes, t.depois].some((q) => q === RUA || ['varanda', 'garagem'].includes(u.get(q)!)); }, ar0 = arejado(antes), ar1 = arejado(n);
  const casos = antes.aberturas.filter((o) => !tem.has(o.id)).flatMap((o) => {
    const ts = velhos.filter((t) => t.p.id === o.parede), c = ts.length ? centroAbertura(ts[0].p, o) : null; if (!c) return [];
    const perto = (x: Trecho, y: Trecho) => noTrecho(c, x.a, x.b).d - noTrecho(c, y.a, y.b).d, t0 = ts.sort(perto)[0], k = t0.hor ? 0 : 1, retos = novos.filter((x) => x.hor === t0.hor).sort(perto);
    // Janela que dava para a rua não vai parar entre dois quartos, nem porta de dentro na fachada.
    const serve = (t: Trecho) => (o.tipo === 'janela' || o.modelo === 'portao' ? !ar0(t0) || ar1(t) : ar0(t0) || !naRua(t)), igual = (t: Trecho) => t.antes === t0.antes && t.depois === t0.depois;
    const em = (ts: Trecho[], onde: (t: Trecho) => Pt, desvio?: number) => (m: Nivel, min: number) => { for (const t of ts) { const r = pousar(m, o, t0.p, t, onde(t), o.tipo === 'porta' ? min : 0.4, desvio); if (r) return r; } return null; };
    const parado = em(retos.filter((t) => t.p.id === o.parede && igual(t) && dist(t.a, t0.a) < 1e-6 && dist(t.b, t0.b) < 1e-6), () => c, 0.01), lugar = em(retos.filter((t) => serve(t) && noTrecho(c, t.a, t.b).d <= 0.2), () => c, 0.2);
    const divisa = em(retos.filter(igual), (t) => { const v = preso(c[k], t0.a[k], t0.b[k], t.a[k], t.b[k]); return k ? [t.a[0], v] : [v, t.a[1]]; });
    // Os dois cômodos se separaram: a porta fica com o que perderia a única passagem.
    const vizinha = (m: Nivel, min: number) => { const dela = [t0.antes, t0.depois].filter((q) => q !== RUA), tem = new Set(m.aberturas.filter((x) => x.tipo === o.tipo).flatMap((x) => ladosDaAbertura(m, x))), falta = (t: Trecho) => Number(!dela.some((q) => !tem.has(q) && ladoEm(t, q))); return em(novos.filter((t) => serve(t) && dela.some((q) => ladoEm(t, q))).sort((x, y) => falta(x) - falta(y) || perto(x, y)), () => c)(m, min); };
    return [!andou ? [lugar, divisa] : o.tipo === 'janela' ? [parado, divisa, vizinha, lugar] : [parado, (m: Nivel, min: number) => divisa(m, min) ?? lugar(m, min), vizinha]];
  });
  // Quem pode ficar onde estava é atendido antes de quem precisa de lugar novo; porta de menos de 60 cm, só se não há outro.
  let m = n, falta = casos; for (const min of [0.6, 0.4]) for (let i = 0; i < 4; i++) falta = falta.filter((fs) => { const r = fs[i]?.(m, min); m = r ?? m; return !r; });
  const ordem = new Map(antes.aberturas.map((o, i) => [o.id, i])); return m === n ? n : { ...m, aberturas: [...m.aberturas].sort((x, y) => (ordem.get(x.id) ?? 1e6) - (ordem.get(y.id) ?? 1e6)) };
}
/** Uma parede que anda puxa o lado sem parede da varanda, que pode passar por onde havia parede de outro cômodo: nesse pedaço a parede volta. */
function reporParedes(antes: Nivel, n: Nivel): Nivel {
  const velhos = trechos(antes).filter((t) => t.antes !== t.depois), ts = trechos(n), tipos = comuns([antes]), chave = (t: Trecho) => `${t.hor} ${t.antes} ${t.depois}`, abertos = velhos.filter((t) => t.p.tipo === 'aberto'), eram = new Set(abertos.map(chave));
  const rua = new Set(abertos.filter(naRua).map((t) => { const q = outro(t, RUA); return q + ladoEm(t, q); })), nele = (t: Trecho, v: Trecho) => v.p.tipo !== 'aberto' && sobre(t, v);
  const tipo = (t: Trecho): TipoParede | null => {
    if (ts.some((v) => nele(t, v))) return null;
    return t.antes === t.depois || eram.has(chave(t)) || [t.antes, t.depois].every((q) => q === RUA || rua.has(q + ladoEm(t, q))) ? 'aberto' : velhos.find((v) => nele(t, v))?.p.tipo ?? tipos[naRua(t) ? 'fora' : 'dentro'];
  };
  const paredes = n.paredes.flatMap((p) => {
    const meus = p.tipo === 'aberto' ? ts.filter((t) => t.p === p).map((t) => ({ ...t, tipo: tipo(t) })) : []; if (meus.every((t) => t.tipo === 'aberto')) return [p];
    const r: Parede[] = []; for (const t of meus) if (t.tipo) r.push({ ...p, id: r.some((x) => x.id === p.id) || t.tipo !== 'aberto' ? novoId('p') : p.id, a: t.a, b: t.b, tipo: t.tipo });
    return r;
  });
  return paredes.length === n.paredes.length && paredes.every((p, i) => p === n.paredes[i]) ? n : { ...n, paredes };
}
/** Nomes dos cômodos da casa, para a IA acertar da próxima vez. */
const osQueHa = (ns: Nivel[]) => { const l = [...new Set(ns.flatMap((n) => ambientes(n).map((a) => a.c.nome)))]; return l.length ? `Há: ${l.join(', ')}.` : 'A casa ainda não tem cômodo.'; };
const porqueNaoAbriu = (ns: Nivel[], a: AberturaSpec) => {
  const nome = PORTAS[a.modelo as ModeloPorta]?.label ?? JANELAS[a.modelo as ModeloJanela].label;
  return ns.some((n) => (!a.pavimento || sem(a.pavimento) === sem(n.nome)) && ambientes(n).some((x) => sem(x.c.nome) === sem(a.comodo))) ? `${nome}: não há lugar no lado ${NOME_LADO[a.lado]} de ${a.comodo}.` : `${nome}: não há cômodo ${a.comodo}${a.pavimento ? ` em ${a.pavimento}` : ''}. ${osQueHa(ns)}`;
};
/** Portas e janelas do pedido numa planta refeita. A que já havia no mesmo lado do cômodo é a mesma, só muda de modelo e medida. */
function abrirPedidas(n: Nivel, pedidas: AberturaSpec[], naoDeu: string[]): Nivel {
  let m = n; const prontas = new Set<string>();
  for (const a of pedidas) {
    const c = ambientes(m).find((x) => sem(x.c.nome) === sem(a.comodo))?.c, nova = novaAbertura('', 0, a.modelo), antes = new Set(m.aberturas), ts = c ? trechos(m).filter((t) => ladoEm(t, c.id) === a.lado) : [];
    const troca = m.aberturas.filter((o) => o.tipo === nova.tipo && !prontas.has(o.id)).map((o) => ({ o, t: ts.find((t) => t.p.id === o.parede && noTrecho(centroAbertura(t.p, o), t.a, t.b).d < 0.05) })).find((x) => x.t), { o, t } = troca ?? {};
    m = (o && t && pousar(m, { ...(o.modelo === a.modelo ? o : { ...nova, id: o.id, lado: o.lado, inv: o.inv }), ...(a.larg ? { w: prende(a.larg, 0.4, 8) } : {}) }, t.p, t, centroAbertura(t.p, o))) || abrirNoLado(m, a);
    if (m.aberturas.every((x) => antes.has(x))) naoDeu.push(porqueNaoAbriu([m], a)); else m.aberturas.forEach((x) => { if (!antes.has(x)) prontas.add(x.id); });
  }
  return m;
}
/** Quem chega a quem por porta ou lado aberto, a rua inclusive: a mesma resposta é o mesmo grupo. */
function grupos(ns: Nivel[]): (q: string) => string {
  const g = new Map<string, string>(), de = (q: string): string => { const x = g.get(q); return x && x !== q ? de(x) : q; }, une = (a: string, b: string) => { g.set(de(a), de(b)); };
  for (const n of ns) { trechos(n).filter((t) => t.p.tipo === 'aberto').forEach((t) => une(t.antes, t.depois)); n.aberturas.filter((o) => o.tipo === 'porta').forEach((o) => une(...ladosDaAbertura(n, o))); }
  return de;
}
/**
 * O que já faltava na planta de antes continua faltando: a pessoa tirou. Completa-se o cômodo novo e o que o redesenho tirou de um antigo.
 * Casa que ainda não tinha porta nem janela é completada inteira.
 */
function sentiuFalta(antes: Casa): (n: Nivel, o: Abertura) => boolean {
  if (!antes.niveis.some((n) => n.aberturas.length)) return () => true;
  const havia = new Set(antes.niveis.flatMap((n) => ambientes(n).map((a) => a.c.id))), de = grupos(antes.niveis), sem = new Set<string>(), chave = (o: Abertura) => (o.tipo === 'janela' ? 'janela' : o.modelo === 'portao' ? 'portao' : '');
  abrirAutomatico(antes).niveis.forEach((n, i) => { const eram = new Set(antes.niveis[i].aberturas.map((o) => o.id)); n.aberturas.filter((o) => chave(o) && !eram.has(o.id)).forEach((o) => ladosDaAbertura(n, o).forEach((q) => sem.add(chave(o) + q))); });
  return (n, o) => { const [a, b] = ladosDaAbertura(n, o), velhos = [a, b].filter((q) => q !== RUA); return velhos.some((q) => !havia.has(q)) || (chave(o) ? !velhos.some((q) => sem.has(chave(o) + q)) : de(a) === de(b)); };
}
/** Completa as portas e janelas que `falta` aceita: sem segunda entrada onde já se chegava e, se a divisa deixa, sem abrir em cima de um móvel ou da escada que já estavam ali. */
function abrirQueFalta(c: Casa, moveis: Movel[][], falta: (n: Nivel, o: Abertura) => boolean): Casa {
  const r = abrirAutomatico(c);
  return { ...r, niveis: r.niveis.map((n, i) => {
    const n0 = c.niveis[i], eram = new Set(n0.aberturas.map((o) => o.id)), de = grupos([n0]), novas = n.aberturas.filter((o) => !eram.has(o.id));
    const portas = novas.filter((o) => o.tipo === 'porta' && o.modelo !== 'portao'), sobra = new Set([...novas.filter((o) => !falta(n, o)), ...portas.filter((o) => { const [a, b] = ladosDaAbertura(n, o); return de(a) === de(b); })]);
    const cxs = [...moveis[i].map((m) => caixa(caixaGirada(m.p, m.w, m.d, m.rot))), ...n0.escadas.map((e) => caixa(caixaDaEscada(e, alturaDaEscada(c, i))))], livre = (p: Parede, o: Abertura) => !cxs.some((x) => bate(passo(p, o), x));
    return portas.reduce((m, o) => {
      const t = sobra.has(o) ? undefined : trechos(m).find((x) => x.p.id === o.parede && noTrecho(centroAbertura(x.p, o), x.a, x.b).d < 0.05); if (!t || livre(t.p, o)) return m;
      const [x, y] = [t.a, t.b].map((q) => noTrecho(q, t.p.a, t.p.b).t * compDe(t.p)).sort((a, b) => a - b), vez = Array.from({ length: Math.ceil((y - x) / 0.1) }, (_, k) => x + k * 0.1).sort((a, b) => Math.abs(a - o.pos) - Math.abs(b - o.pos));
      for (const v of vez) { const pos = posicaoLivre(m, o.parede, v, o.w, o.id, x, y); if (pos != null && livre(t.p, { ...o, pos })) return { ...m, aberturas: m.aberturas.map((z) => (z === o ? { ...o, pos } : z)) }; }
      return m;
    }, { ...n, aberturas: n.aberturas.filter((o) => !sobra.has(o)) });
  }) };
}
/** Muro, meia parede e o resto que não fecha cômodo continua onde está (e com ele o portão), se o lugar é o mesmo e não passa outra parede ali. De um desenho que nem fechou um cômodo, só o muro. */
function comSoltas(antes: Nivel, n: Nivel): Nivel {
  const presas = new Set(trechos(antes).filter((t) => t.antes !== t.depois).map((t) => t.p.id)), era = quemEm(antes), agora = quemEm(n), quantos = comodosDe(n.paredes).length;
  const coberta = (p: Parede, q: Pt) => n.paredes.some((w) => { const [u, v] = [rumo(p), rumo(w)], x = noTrecho(q, w.a, w.b); return Math.abs(u[0] * v[1] - u[1] * v[0]) < 0.05 && x.d < 0.08 && x.t > 0 && x.t < 1; });
  const soltas = antes.paredes.filter((p) => !presas.has(p.id) && [0.05, 0.25, 0.5, 0.75, 0.95].every((k) => { const q: Pt = [p.a[0] + (p.b[0] - p.a[0]) * k, p.a[1] + (p.b[1] - p.a[1]) * k]; return era(q) === agora(q) && (p.tipo === 'muro' || (presas.size > 0 && !coberta(p, q))); }));
  const paredes = soltas.reduce((ps, p) => (comodosDe([...ps, p]).length === quantos ? [...ps, p] : ps), n.paredes);
  return { ...n, paredes, aberturas: antes.aberturas.filter((o) => paredes.some((p) => p.id === o.parede)) };
}
/** Para onde vai uma peça quando o cômodo dela muda: à mesma distância da parede mais perto, sem atravessar a outra. */
function acompanhaComodo(p: Pt, cx: Caixa, f0: Face, f1: Face): Pt {
  const a = caixa(f0.poly), b = caixa(f1.poly), eixo = (v: number, x0: number, x1: number, y0: number, y1: number, m: number) => mil(y1 - y0 < 2 * m ? (y0 + y1) / 2 : prende(preso(v, x0, x1, y0, y1), y0 + m, y1 - m));
  return [eixo(p[0], a.x0, a.x1, b.x0, b.x1, (cx.x1 - cx.x0) / 2), eixo(p[1], a.y0, a.y1, b.y0, b.y1, (cx.y1 - cx.y0) / 2)];
}
const mesmaFace = (a: Face, b: Face) => { const x = caixa(a.poly), y = caixa(b.poly); return Math.abs(a.area - b.area) < 1e-6 && (Object.keys(x) as (keyof Caixa)[]).every((k) => Math.abs(x[k] - y[k]) < 1e-6); };
/** Escadas de `antes` na planta `n`. `anda`: as paredes só andaram, então a escada vai com o cômodo dela e nunca some. */
function levarEscadas(antes: Nivel, n: Nivel, anda = false) {
  const H = alturaDaEscada({ niveis: [n] }, 0), de = ambientes(antes), para = ambientes(n), era = quemEm(antes);
  return antes.escadas.flatMap((e) => {
    const f0 = de.find((a) => a.c.id === era(e.p))?.f, f1 = para.find((a) => a.c.id === era(e.p))?.f, cx = caixaDaEscada(e, H), cabe = para.some((a) => cabeEm(cx, a.f));
    if (!f0 || !f1 || (cabe && (!anda || mesmaFace(f0, f1)))) return cabe || anda ? [e] : [];
    const p = acompanhaComodo(e.p, caixa(cx), f0, f1);
    return cabeEm(caixaDaEscada({ ...e, p }, H), f1) ? [{ ...e, p }] : cabe || anda ? [e] : [];
  });
}
/**
 * Móveis de `antes` na planta de agora: quem ainda cabe no cômodo dele fica onde estava; quem não cabe acompanha a parede ou procura outro canto.
 * `anda`: as paredes só andaram, então o móvel vai com a parede dele e nunca some. `tinha`: as escadas que já existiam.
 */
function levarMoveis(casa: Casa, ni: number, antes: Nivel, anda = false, tinha = casa.niveis[ni - 1]?.escadas ?? []): Movel[] {
  const n = casa.niveis[ni], de = ambientes(antes), para = ambientes(n), era = quemEm(antes), agora = quemEm(n), pes = (m: Movel) => caixaGirada(m.p, m.w, m.d, m.rot);
  const havia = new Set([...antes.aberturas, ...antes.escadas, ...tinha].map((o) => o.id)), novas = [...vagas(casa, ni, []).passagem, ...dasEscadas(casa, ni)].filter((o) => !havia.has(o.id)), pronto = new Map<string, Movel>(), mudam: { m: Movel; a: Ambiente; novo: Movel; senao?: Movel }[] = [];
  for (const m of antes.moveis) {
    const q = era(m.p), f0 = de.find((a) => a.c.id === q)?.f, a = para.find((x) => x.c.id === q), cx = caixa(pes(m)), aqui = para.find((x) => x.c.id === agora(m.p));
    // De fora da casa, ou de um cômodo que não existe mais: fica se a rua continua rua ou se cabe no cômodo que está ali.
    if (!f0 || !a) { if (anda || (q === RUA && !aqui) || (aqui && !['piscina', 'arvore'].includes(m.tipo) && cabeEm(pes(m), aqui.f))) pronto.set(m.id, m); continue; }
    const mesma = mesmaFace(f0, a.f), cabe = mesma || (!anda && cabeEm(pes(m), a.f));
    if (cabe && !novas.some((o) => bate(cx, o.cx))) pronto.set(m.id, m);
    else { const novo = { ...m, p: acompanhaComodo(m.p, cx, f0, a.f) }; mudam.push({ m, a, novo, senao: anda ? novo : cabe ? m : undefined }); }
  }
  // Escada nova: o móvel que sai do caminho dela não vai fechar outro.
  const sobe = [0, 1].flatMap((k) => (casa.niveis[ni - k]?.escadas ?? []).filter((e) => !havia.has(e.id)).map((e) => { const H = alturaDaEscada(casa, ni - k), { pe, chega } = patamaresDaEscada(e, H); return { cx: caixaDaEscada(e, H), de: k ? chega : pe }; }));
  for (const { m, a, novo, senao } of mudam) {
    const { livre, procura } = vagas(casa, ni, [...pronto.values()]), postos = [...pronto.values()].map(pes), passa = (cs: Pt[]) => (sobe.some((e) => fechaCaminho(n, e.cx, e.de, [...postos, cs])) ? Infinity : 0);
    const menor = anda ? undefined : MENOR[m.tipo], tam: [number, number][] = [[m.w, m.d], ...(menor && menor[0] < m.w ? [menor] : [])], junto = sobe.length ? integrados(n, a.c.id) : null;
    const vaga = (onde: Ambiente[], pesa?: typeof passa) => { for (const [w, d] of tam) for (const q of onde) { const l = procura(q, m.tipo, w, d, undefined, pesa); if (l) return { ...m, p: l.p, rot: l.rot, w, d }; } return undefined; };
    const fica = cabeEm(pes(novo), a.f) && livre(caixa(pes(novo))) && !passa(pes(novo)) ? novo : undefined, fim = fica ?? (junto ? vaga([a, ...para.filter((q) => q !== a && junto.has(q.c.id))], passa) : undefined) ?? vaga([a]) ?? senao;
    if (fim) pronto.set(m.id, fim);
  }
  return antes.moveis.flatMap((m) => pronto.get(m.id) ?? []);
}

/* ---- telhado ---- */

const maior = (ts: Telhado[]) => [...ts].sort((a, b) => b.w * b.d - a.w * a.d)[0] as Telhado | undefined;
/** O telhado pedido por cima do que já havia: o que não foi dito continua. Laje e telha não trocam inclinação nem beiral entre si. */
function opTelhado(t0: Telhado | undefined, q: Partial<OpTelhado>): OpTelhado {
  const tipo = q.tipo ?? t0?.tipo ?? 'duas', de = t0 && (t0.tipo === 'laje') === (tipo === 'laje') ? t0 : undefined, telha = q.telha ?? de?.telha;
  return { tipo, telha, incl: q.incl ?? (de && q.telha && tipo !== 'laje' ? Math.max(de.incl, TELHAS[q.telha].min) : de?.incl), beiral: de?.beiral };
}
/** Refaz o telhado do pavimento. A platibanda pede a laje: sem ela, o forro de gesso continuaria na conta embaixo de uma laje. Quem volta para a telha volta para o valor de antes: a laje que veio com a platibanda sai junto, menos quando é o piso do pavimento de cima. */
export const cobrir = (n: Nivel, op: OpTelhado, acima?: Nivel) => telhadoAutomatico({ ...n, telhados: [], ...(op.tipo === 'laje' ? (n.laje === 'nenhuma' ? { laje: 'trelicada' as const, lajeAuto: true } : {}) : n.lajeAuto && !acima ? { laje: 'nenhuma' as const, lajeAuto: undefined } : {}) }, op, acima);
/** Muda o telhado do último pavimento (nulo tira). Trocar só a telha ou a inclinação não refaz as peças que a pessoa ajustou. */
function trocarTelhado(c: Casa, q: Partial<OpTelhado> | null): Casa {
  const i = c.niveis.length - 1, n = c.niveis[i], ts = n.telhados, mesmo = q && ts.length && ts.every((t) => t.tipo === (q.tipo ?? t.tipo));
  const novo = !q ? { ...n, telhados: [] } : mesmo ? { ...n, telhados: ts.map((t) => { const o = opTelhado(t, q); return { ...t, telha: o.telha!, incl: o.incl! }; }) } : cobrir(n, opTelhado(maior(ts), q));
  return { ...c, niveis: [...c.niveis.slice(0, i), novo] };
}

/** Telhado de uma casa redesenhada (`de` diz que pavimento de `antes` cada um era): do jeito que era, com o que o pedido trocar; se o que ele cobre não mudou, são as mesmas peças. */
function recobrir(antes: Casa, c: Casa, de: (number | undefined)[], pedido: Partial<OpTelhado> | null): Casa {
  const topo0 = antes.niveis.length - 1, topo = c.niveis.length - 1, tinha = antes.niveis.some((n) => ambientes(n).length > 0);
  return { ...c, niveis: c.niveis.map((n, i) => {
    // O do topo segue o que era do topo; o de um andar de baixo, o que cobria a parte dele que sobra para fora.
    const ni = i === topo ? topo0 : de[i], v = tinha && ni != null && (i === topo || ni < topo0) ? antes.niveis[ni] : undefined, pede = i === topo ? pedido : {}; if (!pede) return { ...n, telhados: [] };
    const t0 = v && maior(v.telhados), era = v ? semTeto(v, i === topo ? undefined : antes.niveis[ni! + 1]) : [], op = i === topo || t0 ? opTelhado(t0, pede) : { tipo: 'laje' as const };
    // Casa que estava sem telhado continua sem, até alguém pedir.
    if (v && !t0 && era.length && !pede.tipo && !pede.telha && pede.incl == null) return { ...n, telhados: [] };
    const cobre = semTeto(n, c.niveis[i + 1]), igual = t0 && op.tipo === t0.tipo && op.telha === t0.telha && op.incl === t0.incl && era.length === cobre.length && era.every((r, k) => (['x', 'y', 'w', 'd'] as const).every((z) => Math.abs(r[z] - cobre[k][z]) < 0.03));
    if (igual) return { ...n, telhados: v!.telhados };
    // O pedaço de onde a pessoa tirou o telhado continua descoberto: sai a peça que só serve para cobrir aquilo.
    const cima = c.niveis[i + 1], nu = v && t0 ? semCobertura(v, i === topo ? undefined : antes.niveis[ni! + 1]) : [], vao = (a: number, b: number, x: number, y: number) => Math.max(0, Math.min(a + b, x + y) - Math.max(a, x)), m = cobrir(n, op, cima);
    return nu.length ? m.telhados.reduce((z, t) => {
      const resto = { ...z, telhados: z.telhados.filter((x) => x !== t) }, dela = semCobertura(resto, cima), area = dela.reduce((s, r) => s + r.w * r.d, 0), nua = dela.reduce((s, r) => s + nu.reduce((q, u) => q + vao(r.x, r.w, u.x, u.w) * vao(r.y, r.d, u.y, u.d), 0), 0);
      return area && nua > area * 0.8 ? resto : z;
    }, m) : m;
  }) };
}

/* ---- pedido de cômodos ---- */

type Acabado = { uso?: Uso; piso?: Piso; parede?: Acabamento; forro?: Forro };
const acabado = (c: Rec): Acabado => ({ uso: achar(c.uso, USOS), piso: achar(c.piso, PISOS), parede: achar(c.paredes ?? c.parede, ACABAMENTOS), forro: achar(c.teto ?? c.forro, FORROS) });
/** Muda só o que foi dito. O uso segue o nome novo, e uso novo traz o acabamento dele, menos no que a pessoa já tinha escolhido. */
function vestir(c: Comodo, m: Acabado & { nome?: string }): Comodo {
  const nome = m.nome || c.nome, uso = m.uso ?? (c.uso === usoDe(c.nome) && usoDe(nome) !== 'outro' ? usoDe(nome) : c.uso), era = novoComodo(nome, c.p, c.uso), vira = novoComodo(nome, c.p, uso);
  return { ...c, nome, uso, piso: m.piso ?? (c.piso === era.piso ? vira.piso : c.piso), parede: m.parede ?? (c.parede === era.parede ? vira.parede : c.parede), forro: m.forro ?? (c.forro === era.forro ? vira.forro : c.forro) };
}
/** Cômodo como veio no pedido (metros, de eixo a eixo). O que não foi dito fica de fora. */
type Lido = Acabado & { nome: string; x?: number; y?: number; w?: number; d?: number; aberto?: LadoCom[]; junto?: string[] };
const lerComodos = (v: unknown): Lido[] => itens(v).map((c) => ({
  nome: texto(c.nome ?? c.texto).slice(0, 60) || 'Cômodo', x: entre(c.x_m ?? c.x, -500, 500), y: entre(c.y_m ?? c.y, -500, 500), w: entre(c.largura_m ?? c.largura ?? c.w, 0.6, 60), d: entre(c.fundo_m ?? c.fundo ?? c.altura_m ?? c.comprimento_m ?? c.d, 0.6, 60),
  ...acabado(c), aberto: lista(c.aberto, /[,\s]+/, lado), junto: lista(c.junto ?? c.integrado, /\s*[,;]\s*/, (x) => texto(x) || undefined),
}));
const lerAberturas = (v: unknown): AberturaSpec[] => itens(v).flatMap((a) => { const l = lado(a.lado), larg = num(a.largura_m ?? a.largura), em = num(a.posicao); return l ? [{ comodo: texto(a.comodo), lado: l, modelo: modeloDe(a.tipo ?? a.modelo), pavimento: texto(a.pavimento), ...(larg && larg > 0 ? { larg } : {}), ...(em != null ? { em } : {}) }] : []; });
/** Pavimento do pedido. `ni` é o que ele era na casa atual; sem cômodos, continua como está. */
type Pedido = { ni?: number; nome: string; ambs: Lido[]; ab: AberturaSpec[]; h?: number };
/** Andar que o nome diz, contando do térreo: "1º andar" e "segundo pavimento" são o primeiro em cima dele; "superior", o último que há. */
const andarDe = (nome: string, topo: number) => {
  const s = sem(nome), k = Number(/\d/.exec(s)?.[0] ?? ['primeir', 'segund', 'terceir'].findIndex((x) => s.includes(x)) + 1);
  return k ? k - (s.includes('andar') ? 0 : 1) : /super|cima|cobertura|mezanino|sotao/.test(s) ? Math.max(1, topo) : 0;
};
/** Liga cada pavimento do pedido ao que já existe: pelo nome ou, sem nome igual, pela ordem. O que fica embaixo do primeiro continua: pedir só um andar de cima não tira a casa de baixo dele. */
function ligarPavimentos(ps: Pedido[], casa: Casa): Pedido[] {
  if (!ps.length) return [];
  const pego = new Set<number>(), pega = (k: number) => { if (!casa.niveis[k] || pego.has(k)) return undefined; pego.add(k); return k; };
  const nomes = ps.map((q) => pega(casa.niveis.findIndex((n, k) => !!q.nome && !pego.has(k) && sem(n.nome) === sem(q.nome)))), base = nomes[0] ?? andarDe(ps[0].nome, casa.niveis.length - 1);
  const r = ps.map((q, i) => ({ ...q, ni: nomes[i] ?? pega(base + i) })).filter((q) => q.ambs.length || q.ni != null);
  if ((nomes[ps.length - 1] ?? base) < base) r.reverse(); // veio de cima para baixo
  return [...casa.niveis.slice(0, base).flatMap((n, k) => (pego.has(k) || !(n.paredes.length + n.pilares.length) ? [] : [{ ni: k, nome: '', ambs: [], ab: [] }])), ...r];
}

type Velho = Retrato & { ni: number };
/** Reconhece os cômodos que já existiam: o mesmo nome, no mesmo andar e mais perto primeiro; sem nome igual, o que ocupa o mesmo lugar. */
function casar(novos: { a: Lido; ni?: number }[], velhos: Velho[]): Map<Lido, Velho> {
  const par = new Map<Lido, Velho>(), pego = new Set<Velho>(), longe = (a: Lido, v: Velho) => Math.hypot((a.x ?? v.x) + (a.w ?? v.w) / 2 - v.x - v.w / 2, (a.y ?? v.y) + (a.d ?? v.d) / 2 - v.y - v.d / 2);
  const junta = (serve: (a: Lido, v: Velho, ni?: number) => boolean) => novos.flatMap(({ a, ni }) => velhos.filter((v) => serve(a, v, ni)).map((v) => ({ a, v, s: longe(a, v) + (ni === v.ni ? 0 : 1e4) }))).sort((p, q) => p.s - q.s).forEach(({ a, v }) => { if (!par.has(a) && !pego.has(v)) { par.set(a, v); pego.add(v); } });
  junta((a, v) => sem(a.nome) === sem(v.c.nome));
  junta((a, v, ni) => ni === v.ni && (['x', 'y', 'w', 'd'] as const).every((k) => Math.abs((a[k] ?? 1e9) - v[k]) <= 0.2));
  return par;
}
/** Planta que recomeça em 0,0 com quase todos os cômodos deslocados por igual: quanto ela deve andar para a casa continuar no mesmo lugar do terreno. */
function recomeco(novos: Lido[], velhos: Velho[]): Pt {
  const zero = (k: 'x' | 'y') => Math.abs(Math.min(...novos.map((a) => a[k] ?? Infinity))) < 0.05, votos = new Map<string, { d: Pt; q: number }>();
  if (!zero('x') || !zero('y')) return [0, 0];
  const pares = novos.flatMap((a) => velhos.filter((v) => a.x != null && a.y != null && sem(a.nome) === sem(v.c.nome)).map((v) => ({ a, d: [v.x - a.x!, v.y - a.y!] as Pt })));
  for (const { d } of pares) { const k = d.map((z) => Math.round(z * 20)).join(), v = votos.get(k); votos.set(k, { d: v?.d ?? d, q: (v?.q ?? 0) + 1 }); }
  const [m] = [...votos.values()].sort((p, q) => q.q - p.q || Math.hypot(...p.d) - Math.hypot(...q.d));
  return m && m.q * 2 > new Set(pares.map((x) => x.a)).size ? m.d : [0, 0];
}
/** Pilares e vigas da planta nova. O lugar que já existia e estava vazio continua vazio: a pessoa tirou. Andar que não tinha estrutura nenhuma ganha a dele inteira. */
function estruturar(n: Nivel, v?: Nivel): Nivel {
  const r = sugerirEstrutura(n); if (!v || !temEstrutura(v)) return r;
  const quer = sugerirEstrutura(v), perto = (a: Pilar, b: Pilar) => dist(a.p, b.p) < 0.3, junto = (p: Pt, q: Pt) => dist(p, q) < 0.1, igual = (a: Viga, b: Viga) => (junto(a.a, b.a) && junto(a.b, b.b)) || (junto(a.a, b.b) && junto(a.b, b.a));
  const semP = quer.pilares.filter((p) => !v.pilares.some((x) => perto(x, p))), semV = quer.vigas.filter((p) => !v.vigas.some((x) => igual(x, p)));
  return { ...r, pilares: r.pilares.filter((p) => !p.auto || !semP.some((x) => perto(x, p))), vigas: r.vigas.filter((p) => !p.auto || !semV.some((x) => igual(x, p))) };
}
/**
 * Refaz a planta dos pavimentos pedidos. O que a pessoa já tinha e o pedido não menciona continua: cômodo de mesmo nome mantém uso e acabamento,
 * parede no mesmo lugar mantém o material, portas, janelas, escadas e móveis voltam para onde estavam, e o telhado é do mesmo jeito. O que faltar é completado.
 */
function redesenhar(casa: Casa, pedidos0: Pedido[], op: { telhado: Partial<OpTelhado> | null; moveis?: boolean }, naoDeu: string[]): Casa {
  const topo0 = casa.niveis.length - 1, ult = pedidos0.length - 1, tinha = casa.niveis.some((n) => ambientes(n).length > 0), tipos = comuns(casa.niveis);
  const velhos = casa.niveis.flatMap((n, ni) => (pedidos0.some((q) => q.ni === ni && !q.ambs.length) ? [] : retratos(n).map((r): Velho => ({ ...r, ni }))));
  const [dx, dy] = recomeco(pedidos0.flatMap((q) => q.ambs), velhos), pedidos = pedidos0.map((q) => ({ ...q, ambs: q.ambs.map((a) => ({ ...a, x: a.x == null ? a.x : mil(a.x + dx), y: a.y == null ? a.y : mil(a.y + dy) })) }));
  const par = casar(pedidos.flatMap((q) => q.ambs.map((a) => ({ a, ni: q.ni }))), velhos), especial = (t: Trecho) => t.p.h != null || !!t.p.cor || t.p.tipo !== (naRua(t) ? tipos.fora : tipos.dentro);
  const postos = pedidos.map((q, i): Nivel => {
    const velho = q.ni == null ? undefined : casa.niveis[q.ni], base = { h: q.h ?? velho?.h ?? casa.niveis[topo0].h, laje: i === ult ? casa.niveis[topo0].laje : velho?.laje ?? 'nenhuma' };
    let fim = Math.max(0, ...q.ambs.map((a) => { const v = par.get(a); return (a.x ?? v?.x ?? 0) + (a.w ?? v?.w ?? 0); }));
    const cs = q.ambs.flatMap((a) => {
      const v = par.get(a), w = a.w ?? v?.w, d = a.d ?? v?.d; if (!w || !d) return [];
      // Sem lugar dito, o cômodo novo entra à direita do resto, não em cima de outro.
      let x = a.x ?? v?.x; if (x == null) { x = fim; fim += w; }
      const y = a.y ?? v?.y ?? 0, c = vestir(v?.c ?? novoComodo(a.nome, [0, 0]), a), fixo = !!v && v.ni === q.ni && [x - v.x, y - v.y, w - v.w, d - v.d].every((k) => Math.abs(k) < 0.05);
      // Cômodo em L ou T devolvido sem mexer entra pelos retângulos que o formam, não pelo que o contém.
      return [{ a, v, c, aberto: a.aberto ?? v?.aberto ?? (c.uso === 'varanda' ? ['s'] : []) as LadoCom[], fixo, rs: !fixo ? [{ x, y, w, d }] : v.reto ? [v] : pedacos(v.ts), faz: (p: Pt) => ({ ...c, p }) }];
    });
    if (!cs.length) return { ...(velho ?? novaCasa().niveis[0]), ...base };
    const antigos = velho ? trechos(velho) : [], id = (k?: number) => (k == null ? RUA : cs[k].v?.c.id), rua = (k: number) => ['varanda', 'garagem'].includes(cs[k].c.uso), eram = (x: number, y: number) => !!cs[x].v?.junto.includes(id(y) ?? '');
    // Os dois lados dizem se são um ambiente só: vale quem mudou de ideia, não quem só repetiu o que leu.
    const juntos = (x: number, y: number) => [[x, y], [y, x]].map(([k, o]) => cs[k].a.junto?.some((s) => sem(s) === sem(cs[o].a.nome))).find((v) => v !== undefined && v !== eram(x, y)) ?? eram(x, y);
    // Varanda e garagem são abertas para a rua: a parede da casa continua. Sala aberta para o vizinho é aberta mesmo.
    const semParede = (t: Linha, x: number | undefined, y: number | undefined, abre: (k: number) => LadoCom[] | undefined, junto: typeof eram) => {
      const [ax, ay] = ([[x, t.hor ? 's' : 'l'], [y, t.hor ? 'n' : 'o']] as const).map(([k, l]) => k != null && !!abre(k)?.includes(l));
      return x == null || y == null ? ax || ay : junto(x, y) || (ax && (ay || !rua(x))) || (ay && !rua(y));
    };
    const como = (t: Linha, x?: number, y?: number): Estilo => {
      const w = antigos.find((z) => sobre(t, z)), dentro = x != null && y != null, livre = semParede(t, x, y, (k) => cs[k].aberto, juntos), mudou = livre !== semParede(t, x, y, (k) => cs[k].v?.aberto, eram);
      if (w && !mudou && id(x) === w.antes && id(y) === w.depois ? w.p.tipo === 'aberto' : livre) return { tipo: 'aberto' };
      // Material que a pessoa deu só a este pedaço fica; o resto segue o que mais aparece na casa.
      return w && w.p.tipo !== 'aberto' && especial(w) && (dentro || naRua(w)) ? { tipo: w.p.tipo, ...(w.p.h != null ? { h: w.p.h } : {}), ...(w.p.cor ? { cor: w.p.cor } : {}) } : { tipo: dentro ? tipos.dentro : tipos.fora };
    };
    // Escada só onde há andar em cima; a que a pessoa pôs no último continua.
    const sobe = i < ult || q.ni === topo0, nome = q.nome || velho?.nome || (i > 1 ? `${i}º andar` : i ? 'Superior' : 'Térreo'), qual = (id: string) => { const k = cs.findIndex((c) => c.v?.c.id === id); return k < 0 ? undefined : k; };
    // Mesmos cômodos, no mesmo lugar: as paredes são as que estavam, até as inclinadas, que retângulo nenhum descreve.
    if (velho && cs.every((c) => c.fixo) && cs.length === ambientes(velho).length && antigos.every((t) => t.antes === t.depois || como(t, qual(t.antes), qual(t.depois)).tipo === t.p.tipo)) return abrirPedidas({ ...velho, ...base, nome, comodos: velho.comodos.map((c) => cs.find((k) => k.c.id === c.id)?.c ?? c), escadas: sobe ? velho.escadas : [] }, q.ab, naoDeu);
    let n: Nivel = { ...planta(cs, como, antigos.filter((t) => t.p.tipo === 'aberto' || especial(t)).flatMap((t) => [t.a, t.b])), id: velho?.id ?? novoId('n'), nome, ...base };
    if (velho) n = levarAberturas(velho, comSoltas(velho, n));
    n = abrirPedidas(n, q.ab, naoDeu);
    if (!velho) return n;
    const onde = (z: Nivel) => { const quem = quemEm(z); return (p: Pt) => (z.paredes.some((w) => w.tipo !== 'muro' && noTrecho(p, w.a, w.b).d <= 0.2) ? 'parede' : quem(p) === RUA ? RUA : 'dentro'); }, era = onde(velho), agora = onde(n), fica = (p: Pt) => era(p) === agora(p);
    return { ...n, escadas: sobe ? levarEscadas(velho, n) : [], pilares: velho.pilares.filter((p) => !p.auto && fica(p.p)), vigas: velho.vigas.filter((v) => !v.auto && fica(v.a) && fica(v.b)) };
  });
  let c: Casa = { ...casa, niveis: postos };
  // A escada foge das portas; escolhido o lugar dela, as portas novas fogem da escada.
  const moveis = pedidos.map((q) => (q.ni == null ? [] : casa.niveis[q.ni].moveis)), falta = sentiuFalta(casa), aberta = abrirQueFalta(c, moveis, falta);
  c = abrirQueFalta({ ...c, niveis: c.niveis.map((n, i) => (i < ult ? { ...n, escadas: porEscada(aberta, i, moveis[i]).escadas } : n)) }, moveis, falta);
  // Casa sem móvel nenhum, ou cômodo que a pessoa deixou vazio, não ganha mobília sozinho.
  const temMovel = (v: Velho) => casa.niveis[v.ni].moveis.some((m) => naFace(m.p, v.f)), mobilia = op.moveis ?? (!tinha || casa.niveis.some((n) => { const quem = quemEm(n); return n.moveis.some((m) => quem(m.p) !== RUA); })), vazios = new Set(velhos.filter((v) => !temMovel(v)).map((v) => v.c.id));
  c = { ...c, niveis: c.niveis.map((n, i) => { const q = pedidos[i], v = q.ni == null ? undefined : casa.niveis[q.ni], quem = quemEm(n); return v ? { ...n, moveis: levarMoveis(c, i, v, false, casa.niveis.flatMap((x) => x.escadas)).filter((m) => mobilia || quem(m.p) === RUA) } : n; }) };
  // Paredes iguais às de antes: a estrutura é a que estava, com o que a pessoa tirou ou pôs.
  const traco = (n: Nivel) => trechos(n).map((t) => [...t.a, ...t.b].join()).sort().join(' ');
  c = { ...c, niveis: c.niveis.map((n, i): Nivel => {
    const { ni, ambs } = pedidos[i], v = ni == null ? undefined : casa.niveis[ni], laje = i < ult && n.laje === 'nenhuma' ? 'trelicada' : n.laje;
    return !ambs.length ? { ...postos[i], laje, escadas: n.escadas, moveis: n.moveis } : v && traco(v) === traco(n) && usos(v) === usos(n) ? { ...n, laje, pilares: v.pilares, vigas: v.vigas } : estruturar({ ...n, laje }, v);
  }) };
  if (mobilia) c = { ...c, niveis: c.niveis.map((n, i) => (pedidos[i].ambs.length ? mobiliar(c, i, op.moveis ? undefined : vazios) : n)) };
  return recobrir(casa, c, pedidos.map((q) => q.ni), op.telhado);
}

/* ---- mudar um cômodo sem redesenhar ---- */

/** Menor medida de eixo a eixo em que cada uso ainda funciona. O vizinho que ficaria abaixo dela não encolhe: anda junto. */
const MINIMO: Record<Uso, number> = { circulacao: 1, banheiro: 1.3, servico: 1.3, varanda: 1.2, outro: 1.2, cozinha: 1.8, escritorio: 2, quarto: 2.4, sala: 2.4, garagem: 2.6 };
/** As paredes são as mesmas, só andaram: cada cômodo é reconhecido pelas que tem de cada lado, não por onde está. Nulo se algum sumiu ou se dividiu. */
function reconhecer(antes: Nivel, n: Nivel): Nivel | null {
  const lados = (m: Nivel) => { const ts = trechos(m); return ambientes(m).map(({ c }) => ({ c, s: new Set(ts.flatMap((t) => { const l = ladoEm(t, c.id); return l ? [l + t.p.id] : []; })) })); };
  const m = sincronizar({ ...n, comodos: [] }), eram = lados(antes), sao = lados(m), de = new Map<string, Comodo>(), pego = new Set<string>();
  const pares = sao.flatMap((x) => eram.map((y) => { const q = [...x.s].filter((k) => y.s.has(k)).length; return { x, y, s: q / (x.s.size + y.s.size - q || 1) }; })).filter((p) => p.s > 0).sort((p, q) => q.s - p.s);
  for (const { x, y } of pares) if (!de.has(x.c.id) && !pego.has(y.c.id)) { de.set(x.c.id, { ...y.c, p: x.c.p }); pego.add(y.c.id); }
  return sao.length === eram.length && de.size === sao.length ? { ...m, comodos: [...m.comodos.map((c) => de.get(c.id)!), ...antes.comodos.filter((c) => !pego.has(c.id))] } : null;
}
/** Leva a parede do leste (largura) ou do sul (fundo) de um cômodo até a medida pedida. Portas, janelas, móveis e escadas vão com as paredes deles. */
function medirComodo(casa: Casa, ni: number, id: string, fundo: boolean, alvo: number): Nivel {
  const n = casa.niveis[ni], r = retratos(n).find((x) => x.c.id === id); if (!r || Math.abs(alvo - (fundo ? r.d : r.w)) < 0.005) return n;
  const k = fundo ? 1 : 0, o = fundo ? 0 : 1, ts = trechos(n).filter((t) => t.hor === fundo), uso = new Map(n.comodos.map((c) => [c.id, c.uso])), andam = new Set<Parede>();
  let d = mil(alvo - (fundo ? r.d : r.w));
  // As paredes do outro lado do cômodo ficam: é a medida entre elas que foi pedida.
  const em = (v: number, t: Trecho) => Math.abs(t.a[k] - v) < 0.05, fila = ts.filter((t) => t.antes === id && em(fundo ? r.y + r.d : r.x + r.w, t)).map((t) => t.p), presas = new Set(ts.filter((t) => t.depois === id && em(fundo ? r.y : r.x, t)).map((t) => t.p));
  for (let p = fila.pop(); p; p = fila.pop()) {
    if (andam.has(p) || presas.has(p)) continue;
    andam.add(p);
    for (const t of ts.filter((x) => x.p === p)) {
      // O mesmo lado de um cômodo anda inteiro, ou o cômodo deixaria de ser retangular.
      for (const l of ['antes', 'depois'] as const) if (t[l] !== RUA) fila.push(...ts.filter((x) => x[l] === t[l] && em(t.a[k], x)).map((x) => x.p));
      const q = d > 0 ? t.depois : t.antes; if (q === RUA || q === id) continue;
      const atras = ts.filter((z) => (d > 0 ? z.antes : z.depois) === q && Math.min(z.b[o], t.b[o]) - Math.max(z.a[o], t.a[o]) > 0.05), folga = Math.min(...atras.map((x) => Math.abs(x.a[k] - t.a[k])));
      if (folga - Math.abs(d) < Math.min(folga, MINIMO[uso.get(q)!]) && !atras.some((x) => presas.has(x.p))) fila.push(...atras.map((x) => x.p));
    }
  }
  // Parede que pararia a poucos centímetros da ponta de outra se alinha com ela.
  const pontas = (anda: boolean) => ts.filter((t) => andam.has(t.p) === anda).flatMap((t) => [t.a, t.b]), paradas = pontas(false);
  const sobra = pontas(true).flatMap((p) => paradas.filter((q) => Math.abs(q[o] - p[o]) <= 0.08).map((q) => q[k] - p[k] - d)).filter((v) => Math.abs(v) <= 0.08).sort((x, y) => Math.abs(x) - Math.abs(y))[0];
  d = mil(d + (sobra ?? 0));
  // De longe para perto: nenhum cômodo some no meio do caminho.
  let m = n; for (const p of [...andam].sort((x, y) => (y.a[k] - x.a[k]) * Math.sign(d))) m = moverParede(m, p.id, fundo ? [0, d] : [d, 0]);
  // Ponta que encostava em outra parede e ficou solta no ar: a divisa continua até ela.
  const era = new Map(n.paredes.map((p) => [p.id, p])), foi = new Set([...andam].map((p) => p.id)), solta = (x: Nivel, id: string, q: Pt) => !x.paredes.some((w) => w.id !== id && noTrecho(q, w.a, w.b).d <= 0.05);
  for (const p of m.paredes) for (const l of ['a', 'b'] as const) { const q = p[l], v = era.get(p.id), s = foi.has(p.id) ? -d : d; if (v && !solta(n, p.id, v[l]) && solta(m, p.id, q)) m = inserirParede(m, q, fundo ? [q[0], mil(q[1] + s)] : [mil(q[0] + s), q[1]], 'aberto'); }
  const c = reconhecer(n, m); if (!c) return n;
  const muros = new Set(n.paredes.filter((p) => p.tipo === 'muro').map((p) => p.id));
  m = reporParedes(n, c); m = levarAberturas(n, { ...m, aberturas: m.aberturas.filter((q) => muros.has(q.parede)) }, true); m = { ...m, escadas: levarEscadas(n, m, true) };
  return { ...m, moveis: levarMoveis({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? m : x)) }, ni, n, true) };
}
/** Muda cômodos pelo nome, um a um. Nomes repetidos são atendidos na ordem; o que não existe ou não cabe vai para `naoDeu`. */
function mudarComodos(casa: Casa, v: unknown, naoDeu: string[]): Casa {
  const todos = casa.niveis.flatMap((n, ni) => ambientes(n).map((a) => ({ ni, andar: sem(n.nome), nome: sem(a.c.nome), nome0: a.c.nome, id: a.c.id }))), vez = new Map<string, number>();
  let c = casa;
  for (const q of itens(v)) {
    const nome = sem(texto(q.nome)), andar = sem(texto(q.pavimento)), xs = todos.filter((x) => nome && x.nome === nome && (!andar || x.andar === andar)), i = vez.get(andar + nome) ?? 0, x = xs[Math.min(i, xs.length - 1)];
    if (!x) { naoDeu.push(`Não há cômodo ${texto(q.nome) || 'sem nome'}${andar ? ` em ${texto(q.pavimento)}` : ''}. ${osQueHa(casa.niveis)}`); continue; }
    vez.set(andar + nome, i + 1);
    const troca = (n: Nivel) => { c = { ...c, niveis: c.niveis.map((z, k) => (k === x.ni ? n : z)) }; }, n = c.niveis[x.ni];
    troca({ ...n, comodos: n.comodos.map((z) => (z.id === x.id ? vestir(z, { ...acabado(q), nome: texto(q.novo_nome).slice(0, 60) }) : z)) });
    // Por dentro é a medida que a pessoa vê na tela; de eixo a eixo é a do desenho. A diferença entre as duas é a espessura das paredes.
    for (const [campo, livre, fundo] of [[q.largura_m ?? q.largura, q.largura_livre_m, false], [q.fundo_m ?? q.fundo, q.fundo_livre_m, true]] as const) {
      const ver = () => retratos(c.niveis[x.ni]).find((z) => z.c.id === x.id), r = ver(), L = r && medidaLivre(r.f), a = entre(livre, 0.5, 60), m = a && L ? a + (fundo ? r.d - L.d : r.w - L.w) : a ?? entre(campo, 0.6, 60);
      if (m) troca(medirComodo(c, x.ni, x.id, fundo, m));
      // Conta para a IA quando a medida pedida não é a que ficou.
      const pedida = num(livre) ?? num(campo), f = ver(), porDentro = num(livre) != null && f ? medidaLivre(f.f) : null, ficou = f && (porDentro ? (fundo ? porDentro.d : porDentro.w) : fundo ? f.d : f.w), br = (z: number) => String(Math.round(z * 100) / 100).replace('.', ',');
      if (pedida != null && ficou != null && Math.abs(ficou - (porDentro || !m ? pedida : m)) > 0.02) naoDeu.push(`${x.nome0}: não deu para ter ${br(pedida)} m de ${fundo ? 'fundo' : 'largura'}. Ficou com ${br(ficou)} m.`);
    }
  }
  return acompanhar(casa, c);
}
/** Acrescenta portas e janelas à casa como está, no pavimento que tem o cômodo. */
const abrirMais = (casa: Casa, pedidas: AberturaSpec[], naoDeu: string[]) => pedidas.reduce((c, a) => { for (let i = 0; i < c.niveis.length; i++) { const n = c.niveis[i], m = a.pavimento && sem(a.pavimento) !== sem(n.nome) ? n : abrirNoLado(n, a); if (m !== n) return { ...c, niveis: c.niveis.map((x, k) => (k === i ? m : x)) }; } naoDeu.push(porqueNaoAbriu(c.niveis, a)); return c; }, casa);

/**
 * Casa a partir de uma descrição simples (a que a IA escreve). Com `comodos` ou `pavimentos`, refaz a planta e mantém o que o pedido não menciona;
 * com `mudar_comodos` e `aberturas`, mexe só ali; com o resto, muda só o que veio. O que faltar numa planta nova é completado: portas, janelas, pilares, vigas, telhado e móveis.
 */
export function casaDeSpec(p0: unknown, atual?: Casa, /** recebe, em frases, o que foi pedido e não deu para fazer */ naoDeu: string[] = []): Casa {
  const p = ehObj(p0) ? p0 : {}, h = medida(p.pe_direito, 2, 8), comAltura = (x: Casa): Casa => (h ? { ...x, niveis: x.niveis.map((n) => ({ ...n, h })) } : x);
  const b = comAltura(atual ?? casaDeComodos([])), nomes = new Set(b.niveis.flatMap((n) => n.comodos.map((c) => sem(c.nome))));
  // Só entra na planta o cômodo que dá para desenhar: com medida, ou com o nome de um que já existe.
  const ler = (v: unknown) => lerComodos(v).filter((a) => (a.w && a.d) || nomes.has(sem(a.nome)) || !naoDeu.push(`${a.nome || 'Cômodo sem nome'}: falta largura e fundo, ficou de fora.`)), um = ler(p.comodos), soltas = lerAberturas(p.aberturas);
  const pavs = ligarPavimentos(itens(p.pavimentos).map((x) => ({ nome: texto(x.nome).slice(0, 40), ambs: ler(x.comodos), ab: lerAberturas(x.aberturas), h: medida(x.pe_direito, 2, 8) })), b), doTerreo = !pavs.some((q) => q.ambs.length) && um.length > 0;
  const pedidos: Pedido[] = doTerreo ? [{ ni: 0, nome: '', ambs: um, ab: soltas }, ...b.niveis.slice(1).map((_, k) => ({ ni: k + 1, nome: '', ambs: [], ab: [] }))] : pavs;
  const tipo = achar(texto(p.telhado).replace(/-/g, ' '), TELHADOS), telha = achar(p.telha, TELHAS), incl = num(p.inclinacao), semTelhado = ['nenhum', 'sem', 'sem telhado'].includes(sem(p.telhado));
  const telhado = semTelhado ? null : { tipo, telha, ...(incl != null && incl >= 0 ? { incl: Math.min(200, incl) } : {}) }, mobiliada = logico(p.mobiliada);
  const modelo = MODELOS_CASA.find((m) => [m.id, sem(m.nome)].includes(sem(p.modelo_casa ?? p.modelo)));
  let c = b;
  if (pedidos.some((q) => q.ambs.length)) c = redesenhar(b, pedidos, { telhado, moveis: mobiliada }, naoDeu);
  else {
    if (modelo) {
      // Casa pronta no lugar da atual: a planta é a do modelo; as contas e o terreno continuam os da pessoa.
      const m = comAltura(modelo.faz()); c = atual ? trocarPlanta(atual, m) : m;
    }
    if (semTelhado || tipo || telha || telhado?.incl != null) c = trocarTelhado(c, telhado);
    if (mobiliada != null) c = { ...c, niveis: c.niveis.map((n, i) => { const quem = quemEm(n); return mobiliada ? mobiliar(c, i) : { ...n, moveis: n.moveis.filter((m) => quem(m.p) === RUA) }; }) };
    for (const q of pedidos) if (q.ni != null && !modelo) c = abrirMais({ ...c, niveis: c.niveis.map((n, i) => (i === q.ni && q.h ? { ...n, h: q.h } : n)) }, q.ab.map((a) => ({ ...a, pavimento: c.niveis[q.ni!].nome })), naoDeu);
  }
  if (p.mudar_comodos) c = mudarComodos(c, p.mudar_comodos, naoDeu);
  if (!doTerreo) c = abrirMais(c, soltas, naoDeu);
  const titulo = texto(p.titulo ?? p.texto), mg = num(p.margem), mo = logico(p.mao_de_obra), lw = medida(p.lote_largura_m, 1.5, 2000) ?? c.lote?.w, ld = medida(p.lote_fundo_m, 1.5, 2000) ?? c.lote?.d;
  const precos = ehObj(p.precos) ? Object.fromEntries(Object.entries(p.precos).flatMap(([k, v]) => { const n = num(v), vale = n != null && n >= 0 && n <= PRECO_MAX; if (n != null && !vale) naoDeu.push(`Preço de ${k}: ${n} está fora do possível, ficou como estava.`); return vale ? [[k, n]] : []; })) : {};
  const extras = itens(p.extras).flatMap((x) => {
    const t = texto(x.nome ?? x.texto), era = c.extras?.find((e) => sem(e.t) === sem(t)), preco = num(x.preco), qtd = num(x.qtd), cat = texto(x.categoria) || era?.cat;
    return t || preco != null ? [{ t: t || 'Item', qty: qtd != null && qtd >= 0 ? qtd : era?.qty ?? 1, unit: texto(x.unidade) || era?.unit || 'un', price: preco != null && preco >= 0 ? preco : era?.price ?? 0, ...(cat ? { cat } : {}) }] : [];
  });
  const xs = c.niveis[0]?.paredes.flatMap((q) => [q.a, q.b]) ?? [], cx = caixa(xs.length ? xs : [[0, 0]]);
  const lote = lw && ld && (lw !== c.lote?.w || ld !== c.lote?.d) ? { w: lw, d: ld, ...(c.lote ? { x: mil(c.lote.x - (lw - c.lote.w) / 2), y: c.lote.y } : { x: mil((cx.x0 + cx.x1 - lw) / 2), y: mil(cx.y0 - 2) }) } : undefined;
  const out: Casa = {
    ...c, ...(titulo ? { title: titulo } : {}), niveis: c.niveis.map((n) => sincronizar(n)),
    padrao: achar(p.padrao, PADROES) ?? c.padrao, ...(achar(p.padrao, PADROES) ? { padraoMeu: true } : {}), regiao: achar(p.regiao, REGIOES) ?? c.regiao, fundacao: achar(p.fundacao, FUNDACOES) ?? c.fundacao,
    ...(mg != null ? { margin: prende(mg, 0, 200) } : {}), ...(mo != null ? { labor: mo } : {}), ...(['BRL', 'USD', 'EUR'].includes(String(p.moeda)) ? { currency: p.moeda as Casa['currency'] } : {}),
    ...(lote ? { lote } : {}), ...(Object.keys(precos).length ? { prices: { ...(c.prices ?? {}), ...precos } } : {}), ...(Array.isArray(p.extras) && (extras.length || !p.extras.length) ? { extras } : {}),
  };
  delete out.preview;
  return casaPronta(out);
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
  const x0 = Math.min(...pl.comodos.map((c) => c.x)), y0 = Math.min(...pl.comodos.map((c) => c.y)), c = novaCasa(title), aberto = (i?: number) => i == null || !!pl.comodos[i].aberto;
  // Varanda aberta: do lado da casa continua parede; só fica sem parede onde os dois lados são abertos (a rua sempre é).
  let n = planta(pl.comodos.map((r) => ({ rs: [{ x: r.x - x0, y: r.y - y0, w: r.w, d: r.d }], faz: (p: Pt) => ({ ...novoComodo(r.nome, p), ...(r.piso ? { piso: r.piso } : {}) }) })), (_, x, y) => ({ tipo: aberto(x) && aberto(y) ? 'aberto' : aberto(x) || aberto(y) ? 'bloco14' : 'bloco9' }));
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
    n = { ...n, aberturas: [...n.aberturas, comGiro(n, rua ? { ...posta, modelo: 'externa' } : posta)] };
  }
  n = { ...n, moveis: pl.moveis.filter((m) => Object.hasOwn(MOVEIS, m.tipo)).map((m) => ({ id: novoId('m'), tipo: m.tipo as TipoMovel, p: [Math.round((m.x - x0) * 100) / 100, Math.round((m.y - y0) * 100) / 100] as Pt, w: m.w, d: m.d, rot: m.rot })) };
  const fora = pl.fora ?? [], r2 = (v: number) => Math.round(v * 100) / 100;
  if (!fora.length) return { ...c, niveis: [n] };
  n = { ...n, moveis: [...n.moveis, ...fora.filter((f) => f.tipo === 'piscina').map((f) => ({ id: novoId('m'), tipo: 'piscina' as TipoMovel, p: [r2(f.x + f.w / 2 - x0), r2(f.y + f.d / 2 - y0)] as Pt, w: r2(f.w), d: r2(f.d), rot: 0 }))] };
  const tudo = [...pl.comodos, ...fora], lx = Math.min(...tudo.map((f) => f.x)), ly = Math.min(...tudo.map((f) => f.y));
  return { ...c, niveis: [n], lote: { x: r2(lx - x0), y: r2(ly - y0), w: r2(Math.max(...tudo.map((f) => f.x + f.w)) - lx), d: r2(Math.max(...tudo.map((f) => f.y + f.d)) - ly) } };
}

/** Por onde a escada sai, do melhor ao pior: circulação, sala, os outros e, por último, quarto, banheiro, varanda e garagem. */
const SAIDA = (u: Uso) => (u === 'circulacao' ? 0 : u === 'sala' ? 1 : ['quarto', 'banheiro', 'varanda', 'garagem'].includes(u) ? 3 : 2);
/** Escada onde dá para subir: espaço livre para começar e para chegar, sem tapar porta nem fechar o caminho até uma e, se der, longe dos móveis. Sem um lugar assim, serve o que atrapalha menos. */
export function porEscada(casa: Casa, ni: number, moveis: Movel[] = casa.niveis[ni].moveis): Nivel {
  const n = casa.niveis[ni], cima = casa.niveis[ni + 1] as Nivel | undefined, acima = cima ? ambientes(cima) : [], H = alturaDaEscada(casa, ni); if (n.escadas.length) return n;
  const portas = [n, cima].flatMap((z, i) => (z ? vagas(casa, ni + i, []).passagem : [])), cxs = moveis.map((m) => caixa(caixaGirada(m.p, m.w, m.d, m.rot))), abertas = new Set(n.paredes.filter((p) => p.tipo === 'aberto').map((p) => p.id));
  let melhor: Escada | null = null, nota = Infinity;
  for (const { c, f } of ambientes(n)) for (const tipo of ['reta', 'U'] as const) for (const w of [0.9, 0.8]) for (const l of f.lados.filter((x) => !abertas.has(x.parede))) {
    const { comp, larg } = escadaMedidas({ tipo, w }, H), u = rumo(l), k = larg / 2 + 0.02, folga = l.len - comp - 0.1, r0 = Math.round((Math.atan2(u[1], u[0]) * 180) / Math.PI) - 90;
    for (let i = 0, q = Math.ceil(folga / 0.1); i <= q; i++) for (const vira of [0, 180]) {
      // Quanto cada coisa atrapalha, conferida da mais rápida para a mais demorada, para largar cedo quem já perdeu.
      let s = SAIDA(c.uso) * 1000 + (tipo === 'U' ? 50 : 0) + (w < 0.9 ? 20 : 0) + (i && i < q ? 10 : 0) - f.area / 100; if (s >= nota) continue;
      const t = comp / 2 + 0.05 + (q ? (folga * i) / q : 0), e: Escada = { id: '', p: [l.a[0] + u[0] * t - u[1] * k, l.a[1] + u[1] * t + u[0] * k].map((v) => Math.round(v * 100) / 100) as Pt, w, tipo, rot: (r0 + vira + 360) % 360 }, cs = caixaDaEscada(e, H), cx = caixa(cs); if (!cabeEm(cs, f)) continue;
      const { pe, chega } = patamaresDaEscada(e, H), pes = caixa(pe);
      s += (cxs.some((o) => bate(cx, o) || bate(pes, o)) ? 1500 : 0) + (portas.some((o) => bate(cx, o.cx)) ? 3e4 : 0); if (s >= nota) continue;
      s += vagoEm(n, pe) ? 0 : 1e5; if (s >= nota) continue;
      if (cima && acima.length) { const m: Pt = [(chega[0][0] + chega[2][0]) / 2, (chega[0][1] + chega[2][1]) / 2]; s += (vagoEm(cima, cs) ? 0 : 5e4) + (vagoEm(cima, chega) ? 0 : 5e4) + (SAIDA(acima.find((a) => dentroDe(m, a.f.poly))?.c.uso ?? 'quarto') > 2 ? 2e4 : 0); if (s >= nota) continue; }
      s += fechaCaminho(n, cs, pe) ? 6e4 : 0; if (s >= nota) continue;
      s += cima && acima.length && fechaCaminho(cima, cs, chega) ? 6e4 : 0; if (s >= nota) continue;
      s += fechaCaminho(n, cs, pe, moveis.filter((_, i) => !bate(cx, cxs[i]) && !bate(pes, cxs[i])).map((m) => caixaGirada(m.p, m.w, m.d, m.rot))) ? 1500 : 0;
      if (s < nota) { nota = s; melhor = e; }
    }
  }
  return melhor ? { ...n, escadas: [{ ...(melhor as Escada), id: novoId('e') }] } : n;
}
/** A casa contada de volta para a IA, com as mesmas medidas e os mesmos campos que ela escreve: devolvida sem mexer, dá a mesma casa. */
export function specDaCasa(c: Casa) {
  const t0 = maior(c.niveis[c.niveis.length - 1].telhados);
  return {
    titulo: c.title, padrao: c.padrao, regiao: c.regiao, fundacao: c.fundacao, margem: c.margin, mao_de_obra: c.labor, moeda: c.currency,
    telhado: t0?.tipo ?? 'nenhum', ...(t0 && t0.tipo !== 'laje' ? { telha: t0.telha, inclinacao: t0.incl } : {}),
    ...(c.lote ? { lote_largura_m: c.lote.w, lote_fundo_m: c.lote.d } : {}),
    ...(c.extras?.length ? { extras: c.extras.map((x) => ({ nome: x.t, qtd: x.qty, unidade: x.unit, preco: x.price, ...(x.cat ? { categoria: x.cat } : {}) })) } : {}),
    pavimentos: c.niveis.map((n) => {
      const rs = retratos(n), unico = (r: Retrato) => rs.every((x) => x === r || sem(x.c.nome) !== sem(r.c.nome)), tem = (r: Retrato, tipo: Abertura['tipo']) => n.aberturas.filter((o) => o.tipo === tipo && ladosDaAbertura(n, o).includes(r.c.id)).length;
      return {
        nome: n.nome, pe_direito: n.h,
        comodos: rs.map((r) => {
          // Entre nomes repetidos, quem conta a integração é o vizinho de nome único.
          const L = medidaLivre(r.f), junto = rs.filter((x) => r.junto.includes(x.c.id) && (unico(x) || !unico(r))).map((x) => x.c.nome);
          return {
            nome: r.c.nome, uso: r.c.uso, x_m: r.x, y_m: r.y, largura_m: r.w, fundo_m: r.d, ...(L ? { largura_livre_m: Math.round(L.w * 100) / 100, fundo_livre_m: Math.round(L.d * 100) / 100 } : {}), ...(r.reto ? {} : { formato: 'irregular' }), area_m2: Math.round(r.f.area * 100) / 100, piso: r.c.piso, paredes: r.c.parede, ...(r.c.forro !== 'auto' ? { teto: r.c.forro } : {}),
            ...(r.aberto.length ? { aberto: r.aberto.map((l) => NOME_LADO[l]) } : {}), ...(junto.length ? { junto } : {}), portas: tem(r, 'porta'), janelas: tem(r, 'janela'),
          };
        }),
        paredes: n.paredes.filter((p) => p.tipo !== 'aberto').length, pilares: n.pilares.length, vigas: n.vigas.length, escadas: n.escadas.length,
      };
    }),
  };
}
