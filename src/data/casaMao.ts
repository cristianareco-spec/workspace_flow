/**
 * O que a mão faz com uma peça do projeto de casa: levar, esticar pela ponta, encostar na parede. A mesma conta serve
 * à planta e ao 3D: entra a casa de antes, a peça, onde ela foi pega e onde a mão está agora; sai a casa como fica.
 */
import {
  acompanhar, acharPeca, alturaDaEscada, alturaDe, caixaDaEscada, compDe, dist, encostar, espDe, grudar, ladosCobertos, moverCanto, moverParede, moverPonto, mudarPeca, noTrecho, posicaoLivre,
  type Abertura, type Casa, type Encaixe, type Escada, type Movel, type Nivel, type Parede, type Pilar, type Pt, type Telhado, type TipoMovel,
} from './casa';
import { encaixeDoComodo, moverComodo } from './casaComodo';

const r2 = (v: number) => Math.round(v * 100) / 100, r05 = (v: number) => Math.round(v * 20) / 20;
const uni = (a: Pt, b: Pt): Pt => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };

/** O que a mão pegou: a peça inteira, uma ponta da parede ou uma borda do telhado. */
export type Pega = 'tudo' | 'a' | 'b' | 'n' | 's' | 'l' | 'o';
/** A peça que está na mão e onde a mão encostou, em metros da planta. No 3D a mão também sobe: `sobe` diz quanto, em metros, e `na`, a parede que está debaixo dela. */
export type Pegada = { id: string; pega: Pega; ini: Pt; sobe?: number; na?: string };
/** O meio de cada borda do telhado, por onde ele estica. */
export const bordasDoTelhado = (t: Pick<Telhado, 'x' | 'y' | 'w' | 'd'>): Record<'n' | 's' | 'l' | 'o', Pt> => ({ n: [t.x + t.w / 2, t.y], s: [t.x + t.w / 2, t.y + t.d], o: [t.x, t.y + t.d / 2], l: [t.x + t.w, t.y + t.d / 2] });
/** Móveis que não procuram a parede. */
export const SOLTOS: TipoMovel[] = ['mesa', 'carro', 'piscina', 'arvore'];

/** Encosta uma caixa sem giro torto (escada) nas faces das paredes em volta. */
export function colar(p: Pt, caixa: Pt[], paredes: Parede[]): Pt {
  const xs = caixa.map((q) => q[0]), ys = caixa.map((q) => q[1]), b = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let dx = 0, dy = 0, mx = 0.2, my = 0.2;
  for (const w of paredes) {
    const e = espDe(w) / 2, u = uni(w.a, w.b);
    if (Math.abs(u[0]) < 0.01 && Math.max(w.a[1], w.b[1]) > b[2] && Math.min(w.a[1], w.b[1]) < b[3]) for (const [lado, face] of [[b[0], w.a[0] + e], [b[1], w.a[0] - e]] as const) { const d = face - lado; if (Math.abs(d) < mx) { mx = Math.abs(d); dx = d; } }
    if (Math.abs(u[1]) < 0.01 && Math.max(w.a[0], w.b[0]) > b[0] && Math.min(w.a[0], w.b[0]) < b[1]) for (const [lado, face] of [[b[2], w.a[1] + e], [b[3], w.a[1] - e]] as const) { const d = face - lado; if (Math.abs(d) < my) { my = Math.abs(d); dy = d; } }
  }
  return [mx < 0.2 ? r2(p[0] + dx) : r05(p[0]), my < 0.2 ? r2(p[1] + dy) : r05(p[1])];
}
/** Parede mais perto do ponto onde a abertura cabe. `pego`: na parede dela, quanto a mão pegou fora do meio. `na`: só esta parede serve, e a ponta dela é o fim da linha. */
export function paredePara(n: Nivel, p: Pt, w: number, raio: number, menos?: string, pego?: { em: string; s: number }, na?: string) {
  const ps = n.paredes.filter((q) => (na ? q.id === na : true) && q.tipo !== 'aberto').map((q) => ({ q, k: noTrecho(p, q.a, q.b) })).filter((x) => na || x.k.d <= raio).sort((a, b) => a.k.d - b.k.d);
  for (const { q, k } of ps) { const pos = posicaoLivre(n, q.id, k.t * compDe(q) - (q.id === pego?.em ? pego.s : 0), w, menos); if (pos != null) return { q, pos }; }
  return null;
}
/** Onde o pilar fica. Rente a uma parede, entra nela com o lado comprido ao longo; no encontro de duas, segue a que passa dos dois lados; longe de todas, fica virado como está. */
export function pilarEm(n: Nivel, p: Pt, t: Pick<Pilar, 'w' | 'd'>, raio: number, solto: boolean): Pick<Pilar, 'p' | 'w' | 'd'> {
  const cheias = n.paredes.filter((x) => x.tipo !== 'aberto'), fino = Math.min(t.w, t.d), comprido = Math.max(t.w, t.d);
  const rente = solto ? undefined : cheias.map((x) => ({ ...noTrecho(p, x.a, x.b), alcance: (espDe(x) + fino) / 2 })).filter((x) => x.d < x.alcance).sort((a, b) => a.d - b.d)[0];
  const q = grudar(rente?.q ?? p, n.paredes, { raio, livre: solto }).p, ps = cheias.filter((x) => noTrecho(q, x.a, x.b).d < 0.02);
  if (!ps.length) return { p: q, w: t.w, d: t.d };
  const [deitado, empe] = ladosCobertos(n, q, comprido, true);
  return { p: q, ...((deitado === empe ? ps.every((x) => Math.abs(x.b[0] - x.a[0]) > Math.abs(x.b[1] - x.a[1])) : deitado > empe) ? { w: comprido, d: fino } : { w: fino, d: comprido }) };
}
/** A casa com o pavimento `k` trocado e o que depende dele acertado. Sem mudança, devolve a mesma casa. */
export const comNivel = (base: Casa, k: number, m: Nivel): Casa => (m === base.niveis[k] ? base : acompanhar(base, { ...base, niveis: base.niveis.map((x, i) => (i === k ? m : x)) }));

/**
 * A casa `base` com a peça levada até `p`, ou null se ali ela não cabe. O lugar de onde ela saiu também atrai: devolver
 * a peça dá a própria `base`, sem sobra de arredondamento. `solto` desliga os encaixes; `raio` é o alcance deles, em metros.
 */
export function levarPeca(base: Casa, g: Pegada, p: Pt, solto: boolean, raio: number): { casa: Casa; ima?: Encaixe; /** o cômodo não cabe ali: quanto ele andou, para mostrar a sombra */ sombra?: Pt } | null {
  const a = acharPeca(base, g.id); if (!a) return null;
  const bn = base.niveis[a.ni], d: Pt = [p[0] - g.ini[0], p[1] - g.ini[1]], levar = (q: Pt): Pt => [q[0] + d[0], q[1] + d[1]], volta = (de: Pt, q: Pt) => Math.hypot(...d) <= dist(levar(de), q) + 1e-6;
  let m: Nivel | null = null, ima: Encaixe | undefined;
  if (a.lista === 'comodos') {
    const q: Pt = solto ? [r2(d[0]), r2(d[1])] : encaixeDoComodo(bn, g.id, d, raio); m = Math.hypot(...d) <= dist(d, q) + 1e-6 ? bn : moverComodo(bn, g.id, q);
    if (!m) return { casa: base, sombra: q };
  } else if (a.lista === 'paredes' && g.pega === 'tudo') {
    const w = a.peca as Parede, u = uni(w.a, w.b), nn: Pt = [-u[1], u[0]], k = d[0] * nn[0] + d[1] * nn[1], em = w.a[0] * nn[0] + w.a[1] * nn[1];
    // Alinha com a linha de outra parede paralela; senão, anda de 5 em 5 cm.
    let q = solto ? r2(k) : r05(em + k) - em, md = raio * 0.6;
    if (!solto) for (const o of bn.paredes) if (o.id !== w.id) for (const e of [o.a, o.b]) { const f = e[0] * nn[0] + e[1] * nn[1] - em; if (Math.abs(f - k) < md && Math.abs(f) > 0.001) { md = Math.abs(f - k); q = f; } }
    if (Math.abs(k) <= Math.abs(q - k) + 1e-6) q = 0;
    m = moverParede(bn, w.id, [nn[0] * q, nn[1] * q]);
  } else if (a.lista === 'paredes') {
    const w = a.peca as Parede, de = g.pega === 'a' ? w.a : w.b, u = uni(w.a, w.b), acaba = (x: Parede) => dist(x.a, de) < 0.08 || dist(x.b, de) < 0.08, cos = (x: Parede) => { const q = uni(x.a, x.b); return Math.abs(u[0] * q[0] + u[1] * q[1]); };
    const ali = bn.paredes.filter((x) => x !== w && noTrecho(de, x.a, x.b).d < 0.08), emenda = ali.every((x) => cos(x) > 0.9998), encosta = ali.every((x) => !acaba(x) && cos(x) < 0.02);
    ima = grudar(levar(de), bn.paredes, { raio, livre: solto, menos: [w, ...ali.filter(acaba)].map((x) => x.id), ...(ali.length ? {} : { de: g.pega === 'a' ? w.b : w.a }) });
    if (volta(de, ima.p)) { ima = { p: de, tipo: 'grade' }; m = bn; }
    else if (solto) m = moverPonto(bn, de, ima.p);
    else if (!ali.length || (!emenda && !encosta)) m = moverCanto(bn, de, ima.p);
    else {
      // Aqui não há canto, e moverCanto entortaria: a ponta encosta no meio de outra parede ou emenda em linha reta. A parede anda de lado
      // inteira; no que falta, ao longo dela, a outra vai junto. Muro e casa não se empurram: só a ponta estica.
      const x = ima.p[0] - de[0], y = ima.p[1] - de[1], k = x * u[0] + y * u[1], junto = ali.find((q) => (q.tipo === 'muro') === (w.tipo === 'muro'));
      m = moverParede(bn, w.id, [x - u[0] * k, y - u[1] * k]);
      m = emenda ? moverCanto(m, [ima.p[0] - u[0] * k, ima.p[1] - u[1] * k], ima.p) : junto ? moverParede(m, junto.id, [u[0] * k, u[1] * k]) : mudarPeca(m, w.id, { [g.pega]: ima.p });
    }
  } else if (a.lista === 'telhados') {
    const t = a.peca as Telhado;
    if (g.pega === 'tudo') { const x = r05(d[0]), y = r05(d[1]); m = x || y ? mudarPeca(bn, t.id, { x: r2(t.x + x), y: r2(t.y + y) }) : bn; }
    else {
      const i = g.pega === 'n' || g.pega === 's' ? 1 : 0, [o, tam] = i ? (['y', 'd'] as const) : (['x', 'w'] as const), quer = levar(bordasDoTelhado(t)[g.pega as 'n']), q = grudar(quer, bn.paredes, { raio, livre: solto }).p[i], fim = t[o] + t[tam];
      if (Math.abs(d[i]) <= Math.abs(q - quer[i]) + 1e-6) m = bn;
      else m = mudarPeca(bn, t.id, g.pega === 'n' || g.pega === 'o' ? { [o]: r2(Math.min(q, fim - 0.5)), [tam]: r2(Math.max(0.5, fim - q)) } : { [tam]: r2(Math.max(0.5, q - t[o])) });
    }
  } else if (a.lista === 'aberturas') {
    const o = a.peca as Abertura, w = bn.paredes.find((x) => x.id === o.parede), em = (x: Pt) => (w ? noTrecho(x, w.a, w.b).t * compDe(w) : 0), s = em(g.ini) - o.pos;
    // Na planta, vale a parede mais perto. No 3D, a que está debaixo da mão.
    const q = paredePara(bn, p, o.w, 0.9, o.id, { em: o.parede, s }, g.na);
    if (q) {
      // Correndo de lado, a altura de antes segura a janela: um tremor da mão não a tira da linha da fachada. Porta não sai do chão.
      const sobe = o.tipo === 'janela' ? g.sobe ?? 0 : 0, segura = solto ? 0 : Math.max(0.08, Math.min(0.3, Math.max(raio * 0.6, Math.hypot(...d) * 0.5))), teto = Math.max(0, alturaDe(bn, q.q) - o.h);
      const peit = Math.abs(sobe) <= segura ? o.peit : Math.max(0, Math.min(teto, solto ? r2(o.peit + sobe) : r05(o.peit + sobe)));
      // O lugar de antes também segura quem sobe quase reto.
      const lado = Math.abs(em(p) - s - o.pos), fica = q.q.id === w?.id && (lado <= Math.abs(em(p) - s - q.pos) + 1e-6 || (!solto && peit !== o.peit && lado <= Math.max(0.05, Math.abs(sobe) * 0.3)));
      m = fica && peit === o.peit ? bn : mudarPeca(bn, o.id, { ...(fica ? {} : { parede: q.q.id, pos: q.pos }), ...(peit === o.peit ? {} : { peit }) });
    }
  } else if (a.lista !== 'vigas') {
    const o = a.peca as Pilar | Escada | Movel, q = levar(o.p); let vai: { p: Pt; rot?: number; w?: number; d?: number; auto?: undefined };
    if (a.lista === 'pilares') vai = { ...pilarEm(bn, q, o as Pilar, raio, solto), auto: undefined };
    else if (a.lista === 'escadas') vai = { p: solto ? [r2(q[0]), r2(q[1])] : colar(q, caixaDaEscada({ ...(o as Escada), p: q }, alturaDaEscada(base, a.ni)), bn.paredes) };
    else { const e = solto || SOLTOS.includes((o as Movel).tipo) ? null : encostar(bn, q, o.w, (o as Movel).d); vai = e && dist(e.p, q) < 0.35 ? { p: e.p, rot: e.rot } : { p: [r05(q[0]), r05(q[1])] }; }
    m = volta(o.p, vai.p) ? bn : mudarPeca(bn, o.id, vai);
  }
  return m && { casa: comNivel(base, a.ni, m), ima };
}
