import {
  abertosDe, abrirAutomatico, ambientes, analisar, caixaGirada, centroAbertura, compDe, comodosDe, comUso, dentroDe, dist, espDe, fechar, inserirRetangulo, ladosDaAbertura, medidaLivre, moverParede, naParede, noTrecho, novoComodo, novoId, PAREDES, PASSAGEM, PORTAS_DA_RUA, posicaoLivre, seCruzam, sobra, USOS,
  type Abertura, type Ambiente, type Casa, type Comodo, type Escada, type Face, type ModeloPorta, type Movel, type Nivel, type Parede, type Pt, type TipoParede, type Uso,
} from './casa';
import { desviarMoveis, mobiliar } from './casaModelos';
export { medidaLivre } from './casa';

/**
 * O cômodo como peça: pegar, levar, girar, copiar, apagar e medir por dentro.
 * A parede que só ele usa vai junto. A que ele divide fica com o vizinho, e ele leva uma igual.
 * Porta, janela, móvel e escada de dentro acompanham.
 */
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const dir = (w: { a: Pt; b: Pt }): Pt => { const l = dist(w.a, w.b) || 1; return [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l]; };
const em = (w: Parede, p: Pt) => { const u = dir(w); return (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1]; };
const ponto = (w: Parede, t: number): Pt => { const u = dir(w); return [r3(w.a[0] + u[0] * t), r3(w.a[1] + u[1] * t)]; };
type Faixa = [number, number];
const tira = (de: Faixa[], fora: Faixa[]) => fora.reduce((r, [x, y]) => (r.flatMap(([a, b]) => (y <= a || x >= b ? [[a, b]] : [[a, Math.min(b, x)], [Math.max(a, y), b]])) as Faixa[]).filter(([a, b]) => b - a > 0.05), de);

/** Volta de fora do cômodo, no eixo das paredes: que trecho de cada parede ele usa. */
function anel(n: Nivel, f: Face): Map<Parede, Faixa[]> {
  const por = new Map(n.paredes.map((p) => [p.id, p])), out = new Map<Parede, Faixa[]>();
  const borda = f.lados.filter((l) => { const m: Pt = [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2]; return por.has(l.parede) && f.poly.some((p, i) => noTrecho(m, p, f.poly[(i + 1) % f.poly.length]).d < 2e-3); });
  borda.forEach((l, i) => {
    const w = por.get(l.parede)!, u = dir(w), L = compDe(w);
    // O canto fica onde as linhas das duas paredes se cruzam, não na face.
    const ate = (viz: Parede, p: Pt) => { const v = dir(viz), k = u[0] * v[1] - u[1] * v[0]; if (Math.abs(k) < 0.05) return em(w, p); const t = ((viz.a[0] - w.a[0]) * v[1] - (viz.a[1] - w.a[1]) * v[0]) / k; return Math.abs(t - em(w, p)) < 0.6 ? t : em(w, p); };
    // A ponta da parede pode parar a poucos centímetros do canto, dentro da outra. O lado vai até o canto mesmo assim: sem isso, cada passo da seta abriria mais a quina.
    const t = [ate(por.get(borda[(i - 1 + borda.length) % borda.length].parede)!, l.a), ate(por.get(borda[(i + 1) % borda.length].parede)!, l.b)].map((x) => Math.max(-0.15, Math.min(L + 0.15, x))).sort((a, b) => a - b) as Faixa;
    const ja = out.get(w) ?? [], cola = ja.find(([a, b]) => t[0] <= b + 0.02 && t[1] >= a - 0.02);
    if (cola) { cola[0] = Math.min(cola[0], t[0]); cola[1] = Math.max(cola[1], t[1]); } else out.set(w, [...ja, t]);
  });
  return out;
}

/** O vizinho dono das divisas `m` abraça o cômodo: numa quina dele que aponta para fora, os dois lados são divididos com esse vizinho. */
function abraca({ poly }: Face, m: Map<Parede, Faixa[]>) {
  const N = poly.length, gira = Math.sign(poly.reduce((s, p, i) => s + p[0] * poly[(i + 1) % N][1] - p[1] * poly[(i + 1) % N][0], 0));
  const divide = (p: Pt, q: Pt) => { const u = dir({ a: p, b: q }), s = Math.min(0.2, dist(p, q) / 2), x: Pt = [p[0] + u[0] * s, p[1] + u[1] * s]; return [...m].some(([w, fx]) => { const v = dir(w), t = em(w, x); return Math.abs(u[0] * v[1] - u[1] * v[0]) < 0.05 && noTrecho(x, w.a, w.b).d < espDe(w) / 2 + 0.03 && fx.some(([a, b]) => t > a - 0.1 && t < b + 0.1); }); };
  return poly.some((p, i) => { const a = poly[(i - 1 + N) % N], b = poly[(i + 1) % N], u = dir({ a, b: p }), v = dir({ a: p, b }); return (u[0] * v[1] - u[1] * v[0]) * gira > 0.3 && divide(p, a) && divide(p, b); });
}
type Pega = { n: Nivel; /** a planta sem ele */ resto?: Nivel; amb: Ambiente; anel: Map<Parede, Faixa[]>; /** trechos que saem com ele */ so: Map<Parede, Faixa[]>; /** o maior trecho dividido com um vizinho */ divisa?: Map<Parede, Faixa[]>; /** paredes soltas e ilhas lá dentro */ dentro: Parede[]; comodos: Comodo[]; /** vãos encostados nele, que somem quando ele sai */ vaos: Comodo[]; /** nomes à espera da parede que os separava (dois cômodos que viraram um) */ guardados: Comodo[]; moveis: Movel[]; escadas: Escada[]; aberturas: Abertura[] };
const cache = new WeakMap<Nivel, Map<string, Pega | null>>();
const reserva = (n: Nivel, id: string) => { const o = n.comodos.find((k) => k.id === id); return !o || o.uso === 'varanda' ? -1 : PASSAGEM[o.uso]; };
const temOutraPorta = (n: Nivel, id: string, menos: Abertura) => n.aberturas.some((o) => o !== menos && o.tipo === 'porta' && ladosDaAbertura(n, o).includes(id));
function pega(n: Nivel, id: string): Pega | null {
  const g = cache.get(n) ?? new Map<string, Pega | null>(); if (!cache.has(n)) cache.set(n, g);
  if (g.has(id)) return g.get(id)!;
  const amb = ambientes(n).find((a) => a.c.id === id); g.set(id, null);
  if (!amb) return null;
  const { f, c } = amb, meu = anel(n, f), so = new Map<Parede, Faixa[]>(), livres = ambientes(n).filter((a) => a.c.sobra && a.f !== f), outros = comodosDe(n.paredes).filter((o) => o !== f && !livres.some((a) => a.f === o)), vizinhos = outros.map((o) => anel(n, o));
  // O que os dois usam, por vizinho. O vizinho maior que o abraça fica com o espaço dele: aí saem as paredes entre os dois.
  const juntos = vizinhos.map((v, i) => { const m = new Map<Parede, Faixa[]>(); let len = 0; meu.forEach((fx, w) => { const j = tira(fx, tira(fx, v.get(w) ?? [])); if (j.length) { m.set(w, j); len += j.reduce((s, [a, b]) => s + b - a, 0); } }); return { m, len, area: outros[i].area }; }).filter((x) => x.len > 0.1).sort((a, b) => b.len - a.len);
  const dono = juntos.find((j) => j.area > f.area && abraca(f, j.m));
  if (dono) dono.m.forEach((j, w) => so.set(w, j));
  else meu.forEach((fx, w) => { const s = tira(fx, vizinhos.flatMap((v) => v.get(w) ?? [])); if (s.length) so.set(w, s); });
  const la = (p: Pt) => dentroDe(p, f.poly), perto = (p: Pt) => la(p) || f.poly.some((a, i) => noTrecho(p, a, f.poly[(i + 1) % f.poly.length]).d < 0.2);
  const dentro = n.paredes.filter((w) => !meu.has(w) && la([(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]) && perto(w.a) && perto(w.b));
  // Porta entre dois cômodos é do mais reservado: a do quarto vai com o quarto, a da sala para a varanda fica com a sala.
  // Entre iguais (dois banheiros), fica com quem só tem aquela. A porta da rua que ele tampou é de quem já estava lá.
  const ids = new Set(dentro.map((w) => w.id));
  const aberturas = n.aberturas.filter((o) => {
    if (ids.has(o.parede)) return true;
    const w = n.paredes.find((x) => x.id === o.parede); if (!w || !meu.has(w)) return false;
    if (so.get(w)?.some(([a, b]) => o.pos > a && o.pos < b)) return true;
    if (!meu.get(w)!.some(([a, b]) => o.pos > a && o.pos < b)) return false;
    const [x, y] = ladosDaAbertura(n, o), outro = x === c.id ? y : y === c.id ? x : null;
    if (outro == null || (outro !== 'fora' && ['externa', 'portao'].includes(o.modelo))) return false;
    const eu = reserva(n, c.id), ele = reserva(n, outro);
    return eu > ele || (eu === ele && o.tipo === 'porta' && temOutraPorta(n, outro, o));
  });
  const r: Pega = { n, amb, anel: meu, so, divisa: juntos[0]?.m, dentro, aberturas, vaos: livres.filter((a) => { const v = anel(n, a.f); return [...meu].some(([w, fx]) => tira(fx, tira(fx, v.get(w) ?? [])).length); }).map((a) => a.c), guardados: n.comodos.filter((k) => noVao(k.p, f) && k !== c), comodos: n.comodos.filter((k) => k.id === c.id || (la(k.p) && k !== c && f.furos.some((h) => dentroDe(k.p, h)))), moveis: n.moveis.filter((m) => la(m.p)), escadas: n.escadas.filter((e) => la(e.p)) };
  g.set(id, r);
  return r;
}
/** A planta sem o cômodo: tira os trechos só dele e o que está lá dentro. */
function semEle(q: Pega): Nivel {
  if (q.resto) return q.resto;
  const n = q.n;
  const vao = new Set<{ id: string }>([...q.dentro, ...q.aberturas, ...q.moveis, ...q.escadas, ...q.comodos, ...q.vaos, ...q.guardados]), paredes: Parede[] = [];
  let aberturas = n.aberturas.filter((o) => !vao.has(o));
  for (const w of n.paredes) {
    if (vao.has(w)) continue;
    const s = q.so.get(w); if (!s) { paredes.push(w); continue; }
    tira([[0, compDe(w)]], s).forEach(([a, b], i) => {
      const p = { ...w, id: i ? novoId('p') : w.id, a: ponto(w, a), b: ponto(w, b) }; paredes.push(p);
      if (i) aberturas = aberturas.map((o) => (o.parede === w.id && o.pos > a && o.pos < b ? { ...o, parede: p.id, pos: r3(o.pos - a) } : o));
    });
  }
  return q.resto = { ...n, paredes, aberturas, moveis: n.moveis.filter((m) => !vao.has(m)), escadas: n.escadas.filter((e) => !vao.has(e)), comodos: n.comodos.filter((c) => !vao.has(c)) };
}
const noVao = (p: Pt, f: Face) => dentroDe(p, f.poly) && !f.furos.some((h) => dentroDe(p, h));
type Vai = { p: (q: Pt) => Pt; rot: number };
const leva = (d: Pt): Vai => ({ p: ([x, y]) => [r3(x + d[0]), r3(y + d[1])], rot: 0 });
/** Pontos de prova do cômodo: uma malha que começa a 8 cm da borda, para achar até uma sobreposição estreita. */
function prova({ poly }: Face): Pt[] {
  const regua = (k: 0 | 1) => { const v = poly.map((p) => p[k]), lo = Math.min(...v) + 0.08, hi = Math.max(...v) - 0.08; return Array.from({ length: 9 }, (_, i) => lo + ((hi - lo) * i) / 8); };
  return regua(0).flatMap((x) => regua(1).map((y): Pt => [x, y])).filter((p) => dentroDe(p, poly));
}
/** Lugar livre: do lado de fora da casa, ou inteiro dentro de um cômodo maior. Atravessado em parede, não. */
function cabe(q: Pega, base: Nivel, vai: Vai, soFora = false) {
  const { faces, fora } = analisar(base.paredes);
  const onde = (p: Pt) => { const i = faces.findIndex((f) => noVao(p, f)); return i >= 0 ? i : fora.some((f) => dentroDe(p, f.poly)) ? -2 : -1; };
  const r = new Set(prova(q.amb.f).map((p) => onde(vai.p(p)))), [em] = r;
  // Dentro de outro cômodo, precisa sobrar cômodo: menos de 1 m² de resto apagaria quem estava lá. O vão que alguém deixou é lugar livre.
  const vago = () => { const a = ambientes(base).find((x) => x.f === faces[em]); return !a || a.c.sobra; };
  return r.size === 1 && em !== -2 && (em < 0 || (!soFora && (faces[em].area - q.amb.f.area >= 1 || vago()))) && !colada(q, base, vai);
}
/** Parede nova quase em cima de outra, sem ser a mesma: as duas ocupariam o mesmo lugar. O limite aberto não tem corpo, mas uma tira de poucos centímetros entre dois limites também não é lugar de nada. */
function colada(q: Pega, base: Nivel, vai: Vai) {
  const corpo = (p: Parede) => (p.tipo === 'aberto' ? 0.15 : espDe(p));
  for (const [w, fx] of q.anel) for (const [x, y] of fx) {
    const a = vai.p(ponto(w, x)), b = vai.p(ponto(w, y)), u = dir({ a, b }), L = dist(a, b);
    for (const p of base.paredes) {
      const v = dir(p); if (Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.02) continue;
      const d = Math.abs((p.a[0] - a[0]) * u[1] - (p.a[1] - a[1]) * u[0]), t = [p.a, p.b].map((e) => (e[0] - a[0]) * u[0] + (e[1] - a[1]) * u[1]).sort((m, n) => m - n);
      if (d > 0.03 && d < (corpo(w) + corpo(p)) / 2 - 0.01 && Math.min(L, t[1]) - Math.max(0, t[0]) > 0.1) return true;
    }
  }
  return false;
}
/** Trechos seguidos na mesma linha, cada grupo é um lado do cômodo. */
function lados(ps: Parede[]): Parede[][] {
  const out: Parede[][] = [];
  for (const p of ps) {
    const u = dir(p), junto = out.filter((g) => g.some((o) => { const v = dir(o); return Math.abs(u[0] * v[1] - u[1] * v[0]) < 0.01 && Math.abs((p.a[0] - o.a[0]) * v[1] - (p.a[1] - o.a[1]) * v[0]) < 0.02 && [p.a, p.b].some((e) => dist(e, o.a) < 0.02 || dist(e, o.b) < 0.02); }));
    out.push([p, ...junto.flat()]); junto.forEach((g) => out.splice(out.indexOf(g), 1));
  }
  return out;
}
/** Põe o cômodo no lugar novo. Onde já existe parede, vale a que está lá. */
function pousa(base: Nivel, q: Pega, vai: Vai, copia?: Map<string, string>): Nivel {
  const n = q.n, novo = (id: string, pre: string) => { if (!copia) return id; const x = novoId(pre); copia.set(id, x); return x; };
  const ficou = new Set(base.paredes.map((w) => w.id)), volta: Parede[] = [], dentro = q.dentro.map((w) => ({ ...w, id: novo(w.id, 'p'), a: vai.p(w.a), b: vai.p(w.b) }));
  q.anel.forEach((fx, w) => fx.forEach(([a, b], i) => volta.push({ ...w, id: i || copia || ficou.has(w.id) ? novoId('p') : w.id, a: vai.p(ponto(w, a)), b: vai.p(ponto(w, b)) })));
  let paredes = base.paredes; const novas: Parede[] = [];
  for (const w of [...volta, ...dentro]) if (w.tipo !== 'aberto') paredes = paredes.flatMap((p) => { if (p.tipo !== 'aberto') return [p]; const s = sobra(p.a, p.b, [w]); return s.length === 1 && Math.abs(dist(...s[0]) - compDe(p)) < 1e-6 ? [p] : s.map(([a, b], i) => ({ ...p, id: i ? novoId('p') : p.id, a, b })); });
  // Cada lado entra inteiro, mesmo feito de vários trechos. Trecho a trecho, a sobra de poucos centímetros no meio do lado sumiria e a volta abriria.
  for (const lado of [...lados(volta), ...dentro.map((w) => [w])]) {
    const w = lado[0], u = dir(w), ts = lado.map((p) => ({ p, t: [em(w, p.a), em(w, p.b)].sort((x, y) => x - y) as Faixa })).sort((x, y) => x.t[0] - y.t[0]), usado = new Set<string>();
    // Como no desenho: o muro não faz as vezes da parede do cômodo.
    for (const [a, b] of sobra(ponto(w, ts[0].t[0]), ponto(w, ts[ts.length - 1].t[1]), [...paredes, ...novas].filter((p) => p.tipo !== (w.tipo === 'muro' ? 'aberto' : 'muro')))) {
      const [x, y] = [a, b].map((p) => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1]), partes = ts.map(({ p, t }) => ({ p, t: [Math.max(x, t[0]), Math.min(y, t[1])] as Faixa })).filter(({ t }) => t[1] - t[0] > 0.05);
      if (!partes.length) partes.push({ p: ts.reduce((m, z) => (Math.min(y, z.t[1]) - Math.max(x, z.t[0]) > Math.min(y, m.t[1]) - Math.max(x, m.t[0]) ? z : m)).p, t: [x, y] });
      partes.forEach(({ p, t }, i) => { const de = i ? partes[i - 1].t[1] : x, ate = i < partes.length - 1 ? t[1] : y; novas.push({ ...p, id: usado.has(p.id) ? novoId('p') : p.id, a: ponto(w, de), b: ponto(w, ate) }); usado.add(p.id); });
    }
  }
  const todas = [...paredes, ...novas], faces = comodosDe(todas), minhaF = faces.find((f) => noVao(vai.p(q.amb.f.c), f));
  // Quem tinha o nome bem onde o cômodo pousou fica com o que sobrou da área dele.
  const outros = ambientes(base).map(({ c, f }) => { const resto = faces.some((x) => x !== minhaF && noVao(c.p, x)) ? undefined : faces.filter((x) => x !== minhaF && dentroDe(x.c, f.poly)).sort((a, b) => b.area - a.area)[0]; return resto ? { ...c, p: resto.c } : c; }), guardados = base.comodos.filter((c) => !outros.some((x) => x.id === c.id));
  const por = new Map(n.paredes.map((w) => [w.id, w])), eram = new Set(q.comodos.map((c) => c.id));
  let m: Nivel = { ...base, paredes: todas, moveis: [...base.moveis, ...q.moveis.map((x) => ({ ...x, id: novo(x.id, 'm'), p: vai.p(x.p), rot: (x.rot + vai.rot) % 360 }))], escadas: [...base.escadas, ...q.escadas.map((x) => ({ ...x, id: novo(x.id, 'e'), p: vai.p(x.p), rot: (x.rot + vai.rot) % 360 }))], comodos: [...outros, ...q.comodos.map((x) => { const c: Comodo = { ...x, id: novo(x.id, 'c'), p: vai.p(x.p) }; delete c.sobra; return c; }), ...(copia ? [] : q.guardados.map((x) => ({ ...x, p: vai.p(x.p) }))), ...guardados] };
  const pedidos = new Set(m.comodos.map((c) => c.id));
  // Só quem tinha cômodo antes conta: um nome guardado não toma o lugar de quem anda.
  m = fechar(m, { ...n, comodos: ambientes(n).map((a) => a.c).filter((c) => copia || !eram.has(c.id)) });
  if (m.comodos.some((c) => !pedidos.has(c.id))) { const as = ambientes(m); m = { ...m, comodos: m.comodos.map((c) => (pedidos.has(c.id) ? c : { ...c, sobra: true as const, nome: (as.find((a) => a.c === c)?.f.area ?? 9) < 2 ? 'Vão' : c.nome })) }; }
  const minha = new Set(novas.map((w) => w.id)), eu = copia?.get(q.amb.c.id) ?? q.amb.c.id, minhaFace = ambientes(m).find((a) => a.c.id === eu)?.f, roda = minhaFace ? anel(m, minhaFace) : new Map<Parede, Faixa[]>();
  for (const o of q.aberturas) {
    const w0 = por.get(o.parede)!, c = vai.p(centroAbertura(w0, o)), u0 = dir(w0), g = (vai.rot * Math.PI) / 180, u: Pt = [u0[0] * Math.cos(g) - u0[1] * Math.sin(g), u0[0] * Math.sin(g) + u0[1] * Math.cos(g)];
    const nova = (w: Parede, pos: number) => ({ ...naParede(o, { ...w0, a: [0, 0], b: u }, w, pos), id: o.id }), dava = ladosDaAbertura(n, o), para = dava[0] === q.amb.c.id ? dava[1] : dava[1] === q.amb.c.id ? dava[0] : null;
    // Primeiro no mesmo ponto. Sem parede inteira ali, corre pelo mesmo lado do cômodo até onde couber, de preferência dando para o mesmo lugar de antes.
    const vagas = m.paredes.filter((w) => w.tipo !== 'aberto' && Math.abs(u[0] * dir(w)[1] - u[1] * dir(w)[0]) < 0.05 && Math.abs((c[0] - w.a[0]) * dir(w)[1] - (c[1] - w.a[1]) * dir(w)[0]) < 0.05).flatMap((w) => {
      const t = em(w, c), aqui = noTrecho(c, w.a, w.b).d < 0.05 ? [posicaoLivre(m, w.id, t, o.w)].filter((p) => p != null && Math.abs(p - t) <= 0.3) : [], lado = (roda.get(w) ?? []).map(([a, b]) => posicaoLivre(m, w.id, Math.max(a, Math.min(b, t)), o.w, undefined, a, b));
      return [...aqui, ...lado].flatMap((pos) => {
        if (pos == null) return [];
        const com = { ...m, aberturas: [...m.aberturas, nova(w, pos)] }, lados = ladosDaAbertura(com, com.aberturas[com.aberturas.length - 1]);
        // Janela que ficou entre dois cômodos não faz sentido: a parede que já estava lá continua inteira.
        if (o.tipo === 'janela' && !minha.has(w.id) && !lados.includes('fora')) return [];
        const longe = Math.abs(pos - t); return [{ w, pos, nota: longe + (longe > 0.3 && para != null && !lados.includes(para) ? 100 : 0) + (minha.has(w.id) ? 0 : 0.01) }];
      });
    }).sort((a, b) => a.nota - b.nota)[0];
    if (vagas) m = { ...m, aberturas: [...m.aberturas, { ...nova(vagas.w, vagas.pos), id: novo(o.id, o.tipo === 'janela' ? 'j' : 'o') }] };
  }
  return m;
}
/** Leva o cômodo. Devolve `null` quando o lugar está ocupado. */
export function moverComodo(n: Nivel, id: string, d: Pt): Nivel | null {
  const q = pega(n, id);
  if (!q || (Math.abs(d[0]) < 1e-6 && Math.abs(d[1]) < 1e-6)) return n;
  const base = semEle(q), v = leva(d);
  return cabe(q, base, v) ? pousa(base, q, v) : null;
}
const caixa = (q: Pega) => { const ps = [...q.anel].flatMap(([w, fx]) => fx.flatMap(([a, b]) => [ponto(w, a), ponto(w, b)])), xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
/** Um quarto de volta, apoiado no canto que couber. Devolve `null` quando não cabe girado ali. */
export function girarComodo(n: Nivel, id: string): Nivel | null {
  const q = pega(n, id); if (!q) return n;
  const b = caixa(q), W = b.x1 - b.x0, D = b.y1 - b.y0, base = semEle(q);
  for (const [x, y] of [[b.x0, b.y0], [b.x1 - D, b.y0], [b.x0, b.y1 - W], [b.x1 - D, b.y1 - W]] as Pt[]) {
    const v: Vai = { p: (p) => [r3(x + (b.y1 - p[1])), r3(y + (p[0] - b.x0))], rot: 90 };
    if (cabe(q, base, v)) return pousa(base, q, v);
  }
  return null;
}
const juntos = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}` : xs[0]);
/**
 * O que dizer quando uma mudança nas paredes faz um cômodo sumir: virou parte de outro, abriu ou ficou de fora. Ele sai da conta, com a hidráulica e o acabamento.
 * `tirado`: o que a pessoa tirou de propósito.
 */
export function avisoDeJuncao(antes: Nivel, depois: Nivel, tirado?: string): string | null {
  if (antes.paredes === depois.paredes) return null;
  const agora = ambientes(depois), ids = new Set(agora.map((a) => a.c.id)), foram = ambientes(antes).map((a) => a.c).filter((c) => !ids.has(c.id) && c.id !== tirado); if (!foram.length) return null;
  const abertos = new Set(abertosDe(depois, agora).map((c) => c.id)), parte = new Map<string, string[]>(), abriu: string[] = [], fora: string[] = [];
  for (const c of foram) { const em = agora.find((a) => dentroDe(c.p, a.f.poly)); if (em) parte.set(em.c.nome, [...(parte.get(em.c.nome) ?? []), c.nome]); else (abertos.has(c.id) ? abriu : fora).push(c.nome); }
  const diz = [...[...parte].map(([em, xs]) => `${juntos(xs)} ${xs.length > 1 ? 'viraram' : 'virou'} parte de ${em}.`), ...(abriu.length ? [`${juntos(abriu)} ${abriu.length > 1 ? 'perderam uma parede e saíram' : 'perdeu uma parede e saiu'} da conta.`] : []), ...(fora.length ? [`${juntos(fora)} ${fora.length > 1 ? 'saíram' : 'saiu'} da planta.`] : [])];
  // Parede levada para outro lugar: é só desfazer. Parede que saiu dali: o limite aberto integra sem perder o cômodo.
  const andou = depois.paredes.some((q) => sobra(q.a, q.b, antes.paredes).length > 0);
  return `${diz.join(' ')} ${andou || !parte.size || abriu.length ? 'Desfazer traz de volta.' : foram.length > 1 ? 'Para abrir só um trecho, desfaça e desenhe um Limite aberto por cima da parede.' : 'Para só integrar, desfaça e troque a parede por Limite aberto.'}`;
}
/** Outro uso escolhido na lista. O nome acompanha enquanto for um que o app pôs ("Cômodo 3", "Banheiro 2"); o que a pessoa escreveu fica. */
export function trocarUso(c: Comodo, uso: Uso, outros: string[]): Comodo {
  const doApp = (['Cômodo', USOS[c.uso].label] as string[]).includes(c.nome.replace(/\s+\d+$/, '')), nome = USOS[uso].label, ja = new Set(outros);
  return { ...comUso(c, uso), ...(doApp && uso !== 'outro' ? { nome: ja.has(nome) ? proximoNome(nome, ja) : nome } : {}) };
}
/** Tira o cômodo inteiro. Se todas as paredes são também dos vizinhos, o espaço fica com o vizinho de divisa maior. */
export function apagarComodo(n: Nivel, id: string): Nivel {
  const q = pega(n, id);
  if (!q) return n;
  // Porta interna que dava para ele some, a não ser que o vizinho fique sem nenhuma. A de fora continua: volta a dar para a rua.
  const sobram = n.aberturas.filter((o) => { if (o.tipo !== 'porta' || PORTAS_DA_RUA.includes(o.modelo as ModeloPorta) || q.aberturas.includes(o)) return false; const [x, y] = ladosDaAbertura(n, o), outro = x === id ? y : y === id ? x : null; return outro != null && outro !== 'fora' && reserva(n, outro) >= 0 && temOutraPorta(n, outro, o); });
  return fechar(semEle({ ...q, aberturas: [...q.aberturas, ...sobram], ...(q.so.size || !q.divisa ? {} : { so: q.divisa }), resto: undefined }), n);
}
const proximoNome = (nome: string, nomes: Set<string>) => { const [, base, num] = /^(.*?)(?:\s+(\d+))?$/.exec(nome)!; let k = Math.max(2, Number(num || 1) + 1); while (nomes.has(`${base} ${k}`)) k++; return `${base} ${k}`; };
/** Copia o cômodo com tudo o que tem dentro, para o primeiro lado livre; sem lado livre, encosta no fim da casa. */
export function copiarComodo(n: Nivel, id: string): { n: Nivel; id: string } | null {
  const q = pega(n, id); if (!q) return null;
  const b = caixa(q), W = b.x1 - b.x0, D = b.y1 - b.y0, casa = analisar(n.paredes).fora, fim = Math.max(...n.paredes.flatMap((w) => [w.a[0], w.b[0]]));
  const livres = ([[W, 0], [-W, 0], [0, D], [0, -D]] as Pt[]).filter((x) => prova(q.amb.f).every((p) => !casa.some((f) => dentroDe(leva(x).p(p), f.poly))));
  // Entre os lados livres, o que deixa mais janelas dando para a rua.
  const poe = (d: Pt) => { const ids = new Map<string, string>(), m = pousa(n, q, leva(d), ids); return { ids, m, luz: m.aberturas.filter((o) => o.tipo === 'janela' && ladosDaAbertura(m, o).includes('fora')).length }; };
  const { ids, m } = livres.map(poe).sort((x, y) => y.luz - x.luz)[0] ?? poe([fim - b.x0, 0]), eu = ids.get(id)!, nomes = new Set(n.comodos.map((c) => c.nome)), meus = new Set(ids.values());
  return { n: { ...m, comodos: m.comodos.map((c) => { if (!meus.has(c.id)) return c; const nome = proximoNome(c.nome, nomes); nomes.add(nome); return { ...c, nome }; }) }, id: eu };
}
const linhas = (ws: Iterable<Parede>, k: 0 | 1) => [...new Set([...ws].filter((w) => Math.abs(w.a[k] - w.b[k]) < 1e-3 && compDe(w) > 0.3).map((w) => w.a[k]))];
/** Encaixe do cômodo que anda: volta ao lugar, encosta na parede de outro, alinha com ela ou vai de 5 em 5 cm. Encostar ganha de alinhar: alinhado a um palmo da casa, ele deixaria uma fresta. */
const encaixa = (q: Pega, fica: Parede[], d: Pt, raio: number, volta: boolean) => {
  const b = caixa(q), ini: Pt = [b.x0, b.y0], fim: Pt = [b.x1, b.y1];
  return ([0, 1] as const).map((k) => {
    const o = k ? 0 : 1, defronte = fica.filter((w) => Math.min(Math.max(w.a[o], w.b[o]), fim[o] + d[o]) - Math.max(Math.min(w.a[o], w.b[o]), ini[o] + d[o]) > 0.3);
    let r = Math.round(d[k] * 20) / 20, m = raio;
    const puxa = (meus: number[], outros: number[]) => { let sim = false; for (const x of meus) for (const y of outros) if (Math.abs(y - x - d[k]) < m) { m = Math.abs(y - x - d[k]); r = r3(y - x); sim = true; } return sim; };
    if (volta && Math.abs(d[k]) < m) { m = Math.abs(d[k]); r = 0; }
    if (!puxa([ini[k], fim[k]], linhas(defronte, k))) puxa(linhas(q.anel.keys(), k), linhas(fica, k));
    return r;
  }) as Pt;
};
/** O lugar pedido, se estiver livre; senão, o livre mais perto encostado numa parede, sem o cômodo sair de debaixo da mão. */
function pousoPerto(q: Pega, base: Nivel, d: Pt): Pt | null {
  if (cabe(q, base, leva(d))) return d;
  const b = caixa(q), ws = base.paredes.filter((w) => w.tipo !== 'muro'), eixo = (k: 0 | 1) => {
    const [i, f] = k ? [b.y0, b.y1] : [b.x0, b.x1], ate = (f - i) / 2 + 0.3;
    return [d[k], ...new Set(linhas(ws, k).flatMap((v) => [r3(v - i), r3(v - f)]).filter((v) => Math.abs(v - d[k]) <= ate))];
  };
  // Por conta própria, só entra num cômodo que continue grande depois; comer a sala inteira, não.
  const { faces } = analisar(base.paredes), folga = (o: Pt) => { const c = leva(o).p(q.amb.f.c), f = faces.find((x) => noVao(c, x)); return !f || f.area > q.amb.f.area * 2.5; };
  const xs = eixo(0), ys = eixo(1);
  return xs.flatMap((x) => ys.map((y): Pt => [x, y])).sort((m, n) => dist(m, d) - dist(n, d)).slice(1, 40).find((o) => folga(o) && cabe(q, base, leva(o))) ?? null;
}
/** Quanto o cômodo anda de verdade quando a mão pede `d`. Onde nada cabe por perto, devolve o pedido, e `moverComodo` responde que está ocupado. */
export function encaixeDoComodo(n: Nivel, id: string, d: Pt, raio: number): Pt {
  const q = pega(n, id); if (!q) return d;
  const base = semEle(q), e = encaixa(q, base.paredes, d, raio, true);
  return pousoPerto(q, base, e) ?? e;
}
/** Um passo do teclado. Pula o trecho em que as paredes ficariam uma dentro da outra. */
export function empurrarComodo(n: Nivel, id: string, d: Pt): Nivel | null {
  for (let k = 1; k <= 6; k++) { const m = moverComodo(n, id, [r3(d[0] * k), r3(d[1] * k)]); if (m) return m; }
  return null;
}
/** Muda a medida de dentro. Anda a parede que dá para a rua; se nenhuma dá, a da direita ou a de baixo. */
export function medirComodo(n: Nivel, id: string, m: { w?: number; d?: number }): Nivel {
  let r = n;
  for (const k of [0, 1] as const) {
    const quer = k ? m.d : m.w, q = pega(r, id), tem = q && medidaLivre(q.amb.f); if (!q || !tem || !quer || quer < 0.5) continue;
    const anda = quer - (k ? tem.d : tem.w); if (Math.abs(anda) < 5e-4) continue;
    const lado = [...q.anel.keys()].filter((w) => Math.abs(w.a[k] - w.b[k]) < 1e-3), meio = lado.reduce((s, w) => s + w.a[k], 0) / (lado.length || 1), fim = lado.filter((w) => w.a[k] > meio), ini = lado.filter((w) => w.a[k] <= meio), rua = (ws: Parede[]) => ws.length > 0 && ws.every((w) => q.so.has(w));
    const usa = !rua(fim) && rua(ini) ? ini : fim, d: Pt = [0, 0]; d[k] = r3(usa === ini ? -anda : anda);
    for (const w of usa) r = moverParede(r, w.id, d);
  }
  return r;
}

/* ================= cômodos prontos ================= */

/** Medidas de dentro, em metros: o tamanho que costuma funcionar em casa brasileira. */
export const PRONTOS = {
  quarto: { label: 'Quarto', uso: 'quarto', w: 3, d: 3 }, casal: { label: 'Quarto de casal', uso: 'quarto', w: 3.5, d: 3.5 },
  sala: { label: 'Sala', uso: 'sala', w: 4, d: 4 }, cozinha: { label: 'Cozinha', uso: 'cozinha', w: 3, d: 3 },
  banheiro: { label: 'Banheiro', uso: 'banheiro', w: 1.5, d: 2.5 }, servico: { label: 'Área de serviço', uso: 'servico', w: 2, d: 2 },
  corredor: { label: 'Corredor', uso: 'circulacao', w: 3, d: 1.1 }, escritorio: { label: 'Escritório', uso: 'escritorio', w: 3, d: 2.5 },
  varanda: { label: 'Varanda', uso: 'varanda', w: 4, d: 2 }, garagem: { label: 'Garagem', uso: 'garagem', w: 3, d: 5.5 },
} as const satisfies Record<string, { label: string; uso: Uso; w: number; d: number }>;
export type Pronto = keyof typeof PRONTOS;
const moldes = new Map<string, Pega>();
function molde(t: Pronto, parede: TipoParede): Pega {
  const x = PRONTOS[t], tipo = t === 'varanda' ? 'aberto' : parede === 'aberto' || parede === 'muro' ? 'bloco14' : parede, ch = `${t}|${tipo}`, ja = moldes.get(ch); if (ja) return ja;
  const e = PAREDES[tipo].esp, v: Nivel = { id: 'molde', nome: '', h: 2.7, laje: 'nenhuma', paredes: [], aberturas: [], comodos: [], pilares: [], vigas: [], escadas: [], moveis: [], telhados: [] };
  const n = inserirRetangulo(v, [0, 0], [r3(x.w + e), r3(x.d + e)], tipo), m = { ...n, comodos: [novoComodo(x.label, n.comodos[0].p, x.uso)] }, q = pega(m, m.comodos[0].id)!;
  moldes.set(ch, q); return q;
}
/** Medida por dentro do cômodo que nasce de dois cantos, com as paredes que ele encontra no lugar. Nulo quando ali não fecha um cômodo inteiro. */
export function medidaAoDesenhar(n: Nivel, a: Pt, b: Pt, tipo: TipoParede, feito = inserirRetangulo(n, a, b, tipo)): { w: number; d: number; area: number } | null {
  const W = Math.abs(a[0] - b[0]), D = Math.abs(a[1] - b[1]), f = feito === n ? undefined : ambientes(feito).find((x) => dentroDe([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], x.f.poly))?.f, m = f && medidaLivre(f);
  return m && Math.abs(W - m.w) < 0.3 && Math.abs(D - m.d) < 0.3 ? { ...m, area: f.area } : null;
}
/** O canto oposto a `a`, na direção `s`, para o cômodo ter `w` × `d` por dentro. */
export function cantoPara(n: Nivel, a: Pt, s: Pt, w: number, d: number, tipo: TipoParede): Pt {
  const e = PAREDES[tipo].esp; let b: Pt = [r3(a[0] + s[0] * (w + e)), r3(a[1] + s[1] * (d + e))];
  // Encostado numa parede mais grossa ou mais fina, falta ou sobra a diferença.
  for (let k = 0; k < 2; k++) { const m = medidaAoDesenhar(n, a, b, tipo); if (!m || Math.hypot(w - m.w, d - m.d) < 0.002) break; b = [r3(b[0] + s[0] * (w - m.w)), r3(b[1] + s[1] * (d - m.d))]; }
  return b;
}
/**
 * Onde encostar sem ninguém dizer: colado na casa, com parede para uma porta, sem tapar janela, no lado que deixa a casa mais compacta.
 * Com o terreno marcado (`lote`), dentro dele vem primeiro, desde que não se entre por um quarto ou banheiro.
 */
function encosto(n: Nivel, q: Pega, lote?: Casa['lote']): Pt | null {
  const b = caixa(q), W = b.x1 - b.x0, D = b.y1 - b.y0, ps = n.paredes.filter((w) => w.tipo !== 'muro'); if (!ps.length) return [r3(-W / 2), r3(-D / 2)];
  const xs = ps.flatMap((w) => [w.a[0], w.b[0]]), ys = ps.flatMap((w) => [w.a[1], w.b[1]]), X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys), vistos = new Set<string>(), op: { d: Pt; s: number; lados: [Pt, Pt][] }[] = [];
  const as = ambientes(n), janelas = n.aberturas.filter((o) => ladosDaAbertura(n, o).includes('fora')).map((o) => ({ o, c: centroAbertura(n.paredes.find((w) => w.id === o.parede)!, o) }));
  // Piscina, mesa e carro do quintal: nenhum cômodo cai em cima.
  const quintal = n.moveis.filter((m) => m.tipo !== 'arvore' && !as.some((a) => dentroDe(m.p, a.f.poly))).map((m) => caixaGirada(m.p, m.w, m.d, m.rot));
  for (const x of linhas(ps, 0).flatMap((v) => [v, v - W])) for (const y of linhas(ps, 1).flatMap((v) => [v, v - D])) {
    const ch = `${x.toFixed(2)}|${y.toFixed(2)}`; if (vistos.has(ch)) continue; vistos.add(ch);
    const lados: [Pt, Pt][] = [[[x, y], [x + W, y]], [[x + W, y], [x + W, y + D]], [[x, y + D], [x + W, y + D]], [[x, y], [x, y + D]]];
    let junto = 0;
    for (const [a, c] of lados) junto += dist(a, c) - sobra(a, c, ps.filter((w) => w.tipo !== 'aberto')).reduce((s, [e, f]) => s + dist(e, f), 0);
    if (junto < 0.95) continue;
    const tapa = janelas.reduce((s, { o, c }) => s + (lados.some(([a, e]) => noTrecho(c, a, e).d < 0.05) ? (o.tipo === 'janela' ? 45 : 70) : 0), 0);
    const w = Math.max(X1, x + W) - Math.min(X0, x), d = Math.max(Y1, y + D) - Math.min(Y0, y);
    // Vão de menos de 90 cm entre duas paredes: sujeira e umidade, ninguém usa.
    const vao = ps.some((p) => [0, 1].some((e) => {
      const f = 1 - e, ini = e ? y : x, fim = ini + (e ? D : W), lado = e ? x : y, tam = e ? W : D; if (p.tipo === 'aberto' || Math.abs(p.a[e] - p.b[e]) > 0.01) return false;
      const g = Math.max(ini - p.a[e], p.a[e] - fim); return g > 0.05 && g < 0.95 && Math.min(Math.max(p.a[f], p.b[f]), lado + tam) - Math.max(Math.min(p.a[f], p.b[f]), lado) > 0.3;
    }));
    op.push({ lados, d: [r3(x - b.x0), r3(y - b.y0)], s: (quintal.some((c) => seCruzam(c, [[x, y], [x + W, y], [x + W, y + D], [x, y + D]])) ? 1000 : 0) + w * d + (vao ? 60 : 0) + Math.max(w / d, d / w) * 6 + tapa - junto * 2 + Math.hypot(x + W / 2 - (X0 + X1) / 2, y + D / 2 - (Y0 + Y1) / 2) * 0.5 });
  }
  // Melhor dar para a sala ou o corredor do que para um quarto ou a garagem.
  const porta = ({ lados }: { lados: [Pt, Pt][] }) => {
    const m = new Map<Uso, number>();
    lados.forEach(([a, c], i) => { const L = dist(a, c), fora: Pt = [[0, -0.2], [0.2, 0], [0, 0.2], [-0.2, 0]][i] as Pt; for (let t = 0.25; t < L; t += 0.25) { const p: Pt = [a[0] + ((c[0] - a[0]) * t) / L + fora[0], a[1] + ((c[1] - a[1]) * t) / L + fora[1]], u = as.find((x) => noVao(p, x.f))?.c.uso; if (u) m.set(u, (m.get(u) ?? 0) + 0.25); } });
    return Math.min(12, ...[...m].filter(([, v]) => v >= 0.9).map(([u]) => (u === 'varanda' ? 8 : PASSAGEM[u])));
  };
  if (lote) for (const o of op) {
    const [x, y] = [b.x0 + o.d[0], b.y0 + o.d[1]], passa = Math.max(lote.x - x, lote.y - y, x + W - lote.x - lote.w, y + D - lote.y - lote.d) > 0.1;
    o.s += passa ? 300 : !['garagem', 'varanda'].includes(q.amb.c.uso) && porta(o) > 6 ? 600 : 0;
  }
  const bons = op.sort((a, c) => a.s - c.s).slice(0, 240).filter((o) => cabe(q, n, leva(o.d), true)).slice(0, 24).map((o) => ({ ...o, s: o.s + porta(o) * 4 })).sort((a, c) => a.s - c.s);
  // Sem fechar um vão entre as paredes: ele viraria um cômodo que ninguém pediu.
  const quantos = comodosDe(n.paredes).length, limpo = bons.slice(0, 10).find((o) => comodosDe([...n.paredes, ...o.lados.map(([a, c], i) => ({ id: `x${i}`, a, b: c, tipo: 'bloco14' as const }))]).length === quantos + 1);
  return (limpo ?? bons[0])?.d ?? [r3(X1 - b.x0 + 1), r3(Y0 - b.y0)];
}
/** Põe um cômodo pronto: no ponto `p` (o meio dele) ou, sem ponto, encostado na casa. Já vem com porta, janela e móveis. */
export function porPronto(casa: Casa, ni: number, t: Pronto, op: { parede?: TipoParede; p?: Pt; raio?: number } = {}): { n: Nivel; id: string } | null {
  const n = casa.niveis[ni], q = molde(t, op.parede ?? 'bloco14'), b = caixa(q);
  const d = op.p ? pousoPerto(q, n, encaixa(q, n.paredes, [op.p[0] - (b.x0 + b.x1) / 2, op.p[1] - (b.y0 + b.y1) / 2], op.raio ?? 0.3, false)) : encosto(n, q, ni ? undefined : casa.lote);
  if (!d) return null;
  const ids = new Map<string, string>(), m = pousa(n, q, leva(d), ids), id = ids.get(q.amb.c.id)!, nomes = new Set(n.comodos.map((c) => c.nome)), nome = PRONTOS[t].label;
  const com = (x: Nivel): Casa => ({ ...casa, niveis: casa.niveis.map((y, i) => (i === ni ? x : y)) });
  let r: Nivel = { ...m, comodos: m.comodos.map((c) => (c.id === id && nomes.has(nome) ? { ...c, nome: proximoNome(nome, nomes) } : c)) };
  // Só o que é deste cômodo: o resto da casa fica como a pessoa deixou.
  const tem = new Set(r.aberturas.map((o) => o.id)), base = r, abre = (tudo: boolean): Nivel => { const a = abrirAutomatico(com(base), tudo).niveis[ni]; return { ...base, aberturas: a.aberturas.filter((o) => tem.has(o.id) || ladosDaAbertura(a, o).includes(id)) }; };
  r = desviarMoveis(com(abre(false)), ni) ?? abre(true);
  const f = ambientes(r).find((a) => a.c.id === id)?.f, ja = new Set(r.moveis);
  return { n: f ? { ...r, moveis: mobiliar(com(r), ni).moveis.filter((x) => ja.has(x) || dentroDe(x.p, f.poly)) } : r, id };
}
