import * as THREE from 'three';
import {
  alturaDe, ambientes, analisar, apoioDaEmpena, basesDe, beirais, caixaDaEscada, alturaDaEscada, centroAbertura, comBeiral, compDe, contornoAcima, contornos, dentroDe, emBalanco, escadaMedidas, espDe, ESP_LAJE, forroDe, noTrecho, PISOS, pontasComBeiral, pontasLivres, semAba, semVao, subidas, vaosDe, voltas,
  type Abertura, type Casa, type Escada, type Movel, type Nivel, type Parede, type Pt, type Subida, type Telhado,
} from '../data/casa';
import { bordasLivres, linhasDe } from '../data/casaCusto';
import { bordasDoTelhado } from '../data/casaMao';
import { MAT, furniture } from './furniture';
import { floorTex, ribTex, shingleTex, tileTex } from './textures';

/**
 * A casa em 3D, montada das mesmas peças da planta. Cada objeto leva `userData.peca` com o id da peça,
 * então o clique no 3D acha a parede, a porta ou o telhado certo. As paredes já nascem recortadas nos vãos.
 */
export type Vista = {
  /** todos empilhados, separados na altura ou só o pavimento escolhido */ modo: 'pilha' | 'separado' | 'so';
  nivel: number; telhado: boolean; /** deixa as paredes claras e mostra concreto */ estrutura: boolean; moveis: boolean;
};

const mats = new Map<string, THREE.Material>();
function mat<T extends THREE.Material>(k: string, faz: () => T): T { let m = mats.get(k); if (!m) { m = faz(); mats.set(k, m); } return m as T; }
/** Parede de dentro: vista exatamente de lado, a profundidade dela sai errada e riscava a laje ou a fachada que a escondem. O recuo, que só cresce nessa posição, a segura atrás. */
const recuada = (m: THREE.Material) => (m.transparent ? m : mat('recuo:' + m.uuid, () => { const r = m.clone(); r.polygonOffset = true; r.polygonOffsetFactor = 1; return r; }));
const liso = (cor: string, rough = 0.85, metal = 0) => mat(`${cor}|${rough}|${metal}`, () => new THREE.MeshStandardMaterial({ color: cor, roughness: rough, metalness: metal }));
const vidro = () => mat('vidro', () => new THREE.MeshStandardMaterial({ color: '#BFDDEA', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
/** Peça que deixa ver o que está atrás: o clique passa por ela (veja `acertoVisto`). */
const some = (m: THREE.MeshStandardMaterial) => { m.userData.fantasma = true; return m; };
const fantasma = () => mat('fantasma', () => some(new THREE.MeshStandardMaterial({ color: '#E9EDF2', roughness: 0.9, transparent: true, opacity: 0.16, depthWrite: false })));
const piso = (tex: string) => mat('piso:' + tex, () => new THREE.MeshStandardMaterial({ map: floorTex(tex), roughness: tex === 'marmore' || tex === 'porcelanato' ? 0.35 : 0.8 }));
/** Desenho repetido a cada 1 m, feito por código. */
function quadro(k: string, faz: (g: CanvasRenderingContext2D, n: number) => void, rough = 0.8) {
  return mat('q:' + k, () => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    faz(c.getContext('2d')!, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: t, roughness: rough });
  });
}
const azulejo = () => quadro('azulejo', (g, n) => { g.fillStyle = '#EEF3F4'; g.fillRect(0, 0, n, n); g.strokeStyle = '#C6D2D5'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo((i * n) / 4, 0); g.lineTo((i * n) / 4, n); g.moveTo(0, (i * n) / 4); g.lineTo(n, (i * n) / 4); g.stroke(); } }, 0.25);
const tijolo = () => quadro('tijolo', (g, n) => { g.fillStyle = '#C9B7A6'; g.fillRect(0, 0, n, n); const h = n / 16, w = n / 5; for (let j = 0; j < 16; j++) for (let i = -1; i < 5; i++) { g.fillStyle = ['#A9583C', '#B4633F', '#9C4F36', '#AF6A4A'][(i * 7 + j * 3 + 8) % 4]; g.fillRect(i * w + (j % 2 ? w / 2 : 0) + 1.5, j * h + 1.5, w - 3, h - 3); } });

/** Onde o trecho de `a` a `b` cruza o de `c` a `d`, de 0 a 1. */
const cruzam = (a: Pt, b: Pt, c: Pt, d: Pt): number[] => {
  const u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], k = u[0] * v[1] - u[1] * v[0]; if (Math.abs(k) < 1e-9) return [];
  const x = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / k, y = ((c[0] - a[0]) * u[1] - (c[1] - a[1]) * u[0]) / k; return x > 0 && x < 1 && y >= -1e-9 && y <= 1 + 1e-9 ? [x] : [];
};
/** Dois contornos que não se cruzam nem se encostam. */
const longe = (p: Pt[], q: Pt[]) => p.every((a, i) => { const b = p[(i + 1) % p.length]; return q.every((c, j) => { const d = q[(j + 1) % q.length]; return noTrecho(a, c, d).d > 2e-3 && noTrecho(c, a, b).d > 2e-3 && !cruzam(a, b, c, d).length; }); });

/** Junta faces numa malha só, com normal certa e desenho em metros. */
class Malha {
  p: number[] = []; n: number[] = []; u: number[] = [];
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3, uv: (q: THREE.Vector3) => [number, number]) {
    const cr = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    for (const q of cr.dot(n) < 0 ? [a, c, b] : [a, b, c]) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.u.push(...uv(q)); }
  }
  /** Polígono plano qualquer (convexo): u na primeira aresta, v subindo, se ninguém disser outra coisa. */
  face(ps: THREE.Vector3[], n: THREE.Vector3, desenho?: (q: THREE.Vector3) => [number, number]) {
    const u = new THREE.Vector3().subVectors(ps[1], ps[0]).normalize(), v = new THREE.Vector3().crossVectors(n, u);
    if (v.y < -1e-6) v.negate();
    const o = ps[0].clone(), uv = desenho ?? ((q: THREE.Vector3): [number, number] => { const d = new THREE.Vector3().subVectors(q, o); return [d.dot(u), d.dot(v)]; });
    for (let i = 1; i + 1 < ps.length; i++) this.tri(ps[0], ps[i], ps[i + 1], n, uv);
  }
  /** Sobe um contorno da planta entre duas alturas. Furo que passa da borda, ou por cima de outro, abre só a parte que pega. */
  prisma(poly: Pt[], y0: number, y1: number, op: { furos?: Pt[][]; /** lados que ficam escondidos */ pula?: (a: Pt, b: Pt) => boolean } = {}) {
    if (poly.length < 3 || y1 - y0 < 1e-4) return;
    const sinal = (r: Pt[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const furos = (op.furos ?? []).filter((f) => Math.abs(sinal(f)) > 1e-4), solto = (f: Pt[]) => dentroDe(f[0], poly) && longe(f, poly) && furos.every((g) => g === f || (longe(f, g) && !dentroDe(f[0], g) && !dentroDe(g[0], f)));
    const inteiros = furos.filter(solto), presos = furos.filter((f) => !solto(f));
    /** Trechos de uma aresta onde existe piso de um lado só: é ali que aparece a espessura. */
    const vistos = (a: Pt, b: Pt, dono: Pt[]): [Pt, Pt][] => {
      const em = (k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], cs = [0, 1, ...[poly, ...presos].filter((r) => r !== dono).flatMap((r) => r.flatMap((c, i) => cruzam(a, b, c, r[(i + 1) % r.length])))].sort((x, y) => x - y);
      return cs.slice(1).flatMap((k, i): [Pt, Pt][] => { const q = em((k + cs[i]) / 2); return (k - cs[i]) * Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-3 && (dono === poly || dentroDe(q, poly)) && !presos.some((r) => r !== dono && dentroDe(q, r)) ? [[em(cs[i]), em(k)]] : []; });
    };
    const paredes = (r: Pt[], fora: number) => {
      const s = Math.sign(sinal(r)) * fora;
      let corre = 0;
      (presos.length ? r.flatMap((a, i) => vistos(a, r[(i + 1) % r.length], r)) : r.map((a, i): [Pt, Pt] => [a, r[(i + 1) % r.length]])).forEach(([a, b]) => {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 1e-5 || op.pula?.(a, b)) return;
        const n = new THREE.Vector3((s * (b[1] - a[1])) / L, 0, (-s * (b[0] - a[0])) / L), A = corre, V = (q: Pt, y: number) => new THREE.Vector3(q[0], y, q[1]);
        const uv = (q: THREE.Vector3): [number, number] => [A + Math.hypot(q.x - a[0], q.z - a[1]), q.y];
        this.tri(V(a, y0), V(b, y0), V(b, y1), n, uv); this.tri(V(a, y0), V(b, y1), V(a, y1), n, uv);
        corre += L;
      });
    };
    paredes(poly, 1);
    furos.forEach((f) => paredes(f, -1));
    const v2 = (r: Pt[]) => r.map((q) => new THREE.Vector2(q[0], q[1])), partes = (r: Pt[], fs: Pt[][] = []): Pt[][] => { const todos = [...r, ...fs.flat()]; return THREE.ShapeUtils.triangulateShape(v2(r), fs.map(v2)).map((t) => t.map((i) => todos[i])); };
    for (const t of presos.flatMap((f) => partes(f)).reduce((r, v) => semVao(r, v), partes(poly, inteiros))) for (const [y, ny] of [[y1, 1], [y0, -1]] as const) for (let i = 1; i + 1 < t.length; i++) {
      const [a, b, c] = [t[0], t[i], t[i + 1]].map((q) => new THREE.Vector3(q[0], y, q[1]));
      this.tri(a, b, c, new THREE.Vector3(0, ny, 0), (q) => [q.x, q.z]);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    return g;
  }
  mesh(m: THREE.Material, sombra = true) { const o = new THREE.Mesh(this.geo(), m); o.castShadow = sombra && !m.transparent; o.receiveShadow = true; return o; }
}
/** Corta um contorno pelo intervalo [t0, t1] ao longo da parede. */
function fatia(poly: Pt[], a: Pt, u: Pt, t0: number, t1: number): Pt[] {
  const corta = (ps: Pt[], lim: number, s: number) => {
    const out: Pt[] = [], d = (q: Pt) => s * ((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1] - lim);
    ps.forEach((p, i) => { const q = ps[(i + 1) % ps.length], x = d(p), y = d(q); if (x >= 0) out.push(p); if (x >= 0 !== y >= 0) { const k = x / (x - y); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } });
    return out;
  };
  return corta(corta(poly, t0, 1), t1, -1);
}
const uni = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
/** Há parede até o alto neste ponto: pilar e viga ficam dentro dela. Mureta e muro não escondem. */
const solidaEm = (n: Nivel, p: Pt) => n.paredes.some((w) => espDe(w) > 0 && w.tipo !== 'vidro' && alturaDe(n, w) > n.h - 0.1 && noTrecho(p, w.a, w.b).d < 0.12);

/** Folha, batente e vidros: nascem de frente (x ao longo da parede) e giram junto com ela. */
function abertura3D(o: Abertura, esp: number, corEsq: string) {
  const g = new THREE.Group(), por = new Map<THREE.Material, Malha>();
  const cx = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) => { let q = por.get(m); if (!q) { q = new Malha(); por.set(m, q); } q.prisma([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], y, y + h); };
  const alu = liso(corEsq, 0.45, 0.3), W = o.w, H = o.h, f = 0.05, e = esp + 0.02;
  if (o.modelo === 'vao') return g;
  const batente = o.modelo === 'interna' || o.modelo === 'banheiro' ? liso('#EDE7DC', 0.6) : o.modelo === 'externa' ? MAT.madeiraEsc() : alu;
  cx(batente, -W / 2 + f / 2, 0, 0, f, H, e); cx(batente, W / 2 - f / 2, 0, 0, f, H, e); cx(batente, 0, H - f, 0, W - f * 2, f, e);
  if (o.tipo === 'janela' || o.modelo === 'correr') {
    const n = o.modelo === 'correr4' ? 4 : o.modelo === 'correr2' || o.modelo === 'correr' ? 2 : 1, w = (W - f * 2) / n;
    if (o.tipo === 'janela') { cx(alu, 0, 0, 0, W - f * 2, f, e); cx(MAT.pedra(), 0, -0.03, 0, W + 0.08, 0.03, e + 0.08); }
    for (let i = 0; i < n; i++) { const x = -W / 2 + f + w * (i + 0.5), z = i % 2 ? 0.02 : -0.02; cx(vidro(), x, f, z, w, H - f * 2, 0.008); if (i) cx(alu, x - w / 2, f, 0, 0.04, H - f * 2, 0.06); }
  } else if (o.modelo === 'portao') { for (let i = 0; i < 9; i++) cx(liso('#D9DBDD', 0.5, 0.4), 0, (i * (H - f)) / 9 + 0.008, 0, W - f * 2, (H - f) / 9 - 0.016, 0.05); }
  else {
    // Folha entreaberta (a da rua fica fechada), girando na dobradiça.
    const folha = new THREE.Group(), w = W - f * 2, m = o.modelo === 'externa' ? MAT.madeiraEsc() : o.modelo === 'aluminio' ? alu : liso('#E8E0D2', 0.55), q = new Malha(), s = o.inv ? -1 : 1, lado = o.lado ? -1 : 1;
    q.prisma([[0, -0.02], [s * w, -0.02], [s * w, 0.02], [0, 0.02]], 0.01, H - f - 0.01);
    folha.add(q.mesh(m));
    const mac = new Malha(); mac.prisma([[s * (w - 0.12), -0.05], [s * (w - 0.04), -0.05], [s * (w - 0.04), 0.05], [s * (w - 0.12), 0.05]], Math.min(1, H * 0.48), Math.min(1, H * 0.48) + 0.03); folha.add(mac.mesh(MAT.metal()));
    folha.position.set((-s * w) / 2, 0, 0);
    folha.rotation.y = o.modelo === 'externa' ? 0 : -s * lado * 1.15;
    g.add(folha);
  }
  por.forEach((q, m) => g.add(q.mesh(m)));
  return g;
}

function telhado3D(t: Telhado, n: Nivel, y0: number, corParede: THREE.Material, acima: Pt[][], sobe: Subida[]) {
  const g = new THREE.Group(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), k = t.incl / 100, todos = n.telhados;
  if (t.tipo === 'laje') {
    // A mureta sobe só na borda livre, a mesma que a conta cobra: some onde encosta em outra laje ou na parede do andar de cima.
    const e = 0.15, h = 0.5, m = new Malha(), r = comBeiral(t, acima), x1 = r.x + r.w, z1 = r.y + r.d, rufo = new Malha(), PARA_DENTRO: Pt[] = [[0, e], [-e, 0], [0, -e], [e, 0]], livres = bordasLivres(t, todos, acima);
    livres.forEach((ts, i) => ts.forEach(([a, b]) => {
      const [dx, dz] = PARA_DENTRO[i], xs = [a[0], b[0], a[0] + dx, b[0] + dx], zs = [a[1], b[1], a[1] + dz, b[1] + dz], [xa, xb, za, zb] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      const bloco = (q: Malha, s: number, de: number, ate: number) => q.prisma([[xa - s, za - s], [xb + s, za - s], [xb + s, zb + s], [xa - s, zb + s]], de, ate);
      bloco(m, 0, y0, y0 + h); bloco(rufo, 0.03, y0 + h, y0 + h + 0.035);
    }));
    if (m.p.length) { g.add(m.mesh(corParede)); g.add(rufo.mesh(liso('#4A4F57', 0.5, 0.4))); }
    // Atrás da mureta, a lateral do contrapiso ficaria no mesmo plano dela e piscaria: ali ela não se desenha.
    const quinas: Pt[] = [[r.x, r.y], [x1, r.y], [x1, z1], [r.x, z1]], volta = quinas.flatMap((c, i) => { const d = (q: Pt) => Math.hypot(q[0] - c[0], q[1] - c[1]), L = d(quinas[(i + 1) % 4]); return [c, ...livres[i].flat().filter((q) => d(q) > 0.005 && d(q) < L - 0.005).sort((a, b) => d(a) - d(b))]; });
    const p = new Malha(); p.prisma(volta, y0, y0 + 0.03, { pula: (a, b) => livres.some((ts) => ts.some(([c, d]) => noTrecho([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c, d).d < 0.005)) }); g.add(p.mesh(liso('#B9BBB9', 0.95)));
    return g;
  }
  const telha = t.telha === 'ceramica' ? mat('t:cer', () => new THREE.MeshStandardMaterial({ map: tileTex(), roughness: 0.8 })) : t.telha === 'concreto' ? mat('t:con', () => new THREE.MeshStandardMaterial({ map: tileTex(), color: '#9AA0A6', roughness: 0.85 }))
    : t.telha === 'shingle' ? mat('t:shi', () => new THREE.MeshStandardMaterial({ map: shingleTex(), roughness: 0.9 })) : mat('t:' + t.telha, () => { const b = ribTex().clone(); b.needsUpdate = true; return new THREE.MeshStandardMaterial({ color: { fibrocimento: '#A9ABA6', metalica: '#5A6068', termica: '#E7E9EA' }[t.telha as 'fibrocimento'] ?? '#5A6068', metalness: t.telha === 'fibrocimento' ? 0 : 0.5, roughness: 0.5, bumpMap: b, bumpScale: 2 }); });
  const baixo = liso('#8A6A4C', 0.8), sup = new Malha(), inf = new Malha(), testa = new Malha(), par = new Malha(), E = 0.09;
  // Coordenadas do telhado: s ao longo da cumeeira, v atravessando.
  const X = t.eixo === 'x', S0 = X ? t.x : t.y, S1 = X ? t.x + t.w : t.y + t.d, C0 = X ? t.y : t.x, C1 = X ? t.y + t.d : t.x + t.w, vao = C1 - C0, b = t.beiral, [l0, l1] = pontasLivres(t, todos, acima), bs = beirais(t, acima), [b0, b1] = X ? [bs[0], bs[2]] : [bs[3], bs[1]];
  // Duas peças podem cair no mesmo plano (o braço rente à ponta de quatro águas). Cada uma nasce 5 mm abaixo da anterior, senão a telha pisca quando a câmera anda.
  const baixa = Math.max(0, todos.filter((o) => o.tipo !== 'laje').indexOf(t)) * 0.005, P = (s: number, v: number, h: number) => (X ? V(s, y0 - baixa + h, v) : V(v, y0 - baixa + h, s));
  /** Uma água: contorno na planta (ao longo da cumeeira, atravessando), altura de cada ponto e, para a telha, a distância até o beiral. `emenda`: borda que continua em outro pedaço, sem testeira. */
  const agua = (pl: Pt[], h: (s: number, v: number) => number, doBeiral: (s: number, v: number) => Pt, emenda: (a: Pt, b: Pt) => boolean = () => false) => {
    const o = h(0, 0), hs = h(1, 0) - o, hv = h(0, 1) - o, n = (X ? V(-hs, 1, -hv) : V(-hv, 1, -hs)).normalize(), ps = pl.map(([s, v]) => P(s, v, h(s, v))), de = ps.map((q) => V(q.x, q.y - E, q.z));
    const uv = (q: THREE.Vector3): [number, number] => { const [l, d] = X ? doBeiral(q.x, q.z) : doBeiral(q.z, q.x); return [l, d * Math.hypot(1, hs, hv)]; };
    sup.face(ps, n, uv); inf.face(de, n.clone().negate(), uv);
    const c = ps.reduce((s, w) => s.add(w), V(0, 0, 0)).divideScalar(ps.length);
    ps.forEach((q, i) => { const j = (i + 1) % ps.length, r = ps[j], d = new THREE.Vector3().subVectors(r, q); if (d.lengthSq() < 1e-6 || emenda(pl[i], pl[j])) return; const nn = V(d.z, 0, -d.x).normalize(); if (nn.dot(new THREE.Vector3().subVectors(q, c)) < 0) nn.negate(); testa.face([q, r, de[j], de[i]], nn); });
  };
  const [e0, e1] = pontasComBeiral(t, todos, acima), s0 = S0 - (e0 ? b : 0), s1 = S1 + (e1 ? b : 0);
  /** Lado da água, do beiral até o meio. Onde ele corre por dentro de outra peça a telha para na parede: a aba atravessaria a empena da outra. */
  const lado = (borda: number, parede: number, para: 1 | -1, meio: number, r0: number, r1: number, h: (s: number, v: number) => number, doBeiral: (s: number, v: number) => Pt) => {
    const dentro = semAba(t, todos, para).map(([a, d]): Pt => [Math.max(a, s0), Math.min(d, s1)]).filter(([a, d]) => d - a >= 0.02).sort((a, b) => a[0] - b[0]);
    const base: Pt[] = [[s0, borda], [s1, borda], [r1, meio], [r0, meio]], noMeio = (a: Pt, b: Pt) => a[1] === meio && b[1] === meio;
    if (!dentro.length) { agua(base, h, doBeiral, noMeio); return; }
    const abas: Pt[] = []; let x = s0; for (const [a, d] of dentro) { if (a - x > 0.02) abas.push([x, a]); x = Math.max(x, d); } if (s1 - x > 0.02) abas.push([x, s1]);
    const v = parede + para * 0.02, f = (v - borda) / (meio - borda), a = s0 + (r0 - s0) * f, d = s1 + (r1 - s1) * f, naParede = (p: Pt, q: Pt) => noMeio(p, q) || (Math.abs(p[1] - v) < 1e-6 && Math.abs(q[1] - v) < 1e-6);
    agua([[r0, meio], [a, v], ...abas.flat().filter((q) => q > a + 1e-3 && q < d - 1e-3).map((q): Pt => [q, v]), [d, v], [r1, meio]], h, doBeiral, naParede);
    for (const [p, q] of abas) { const r = fatia([[s0, borda], [s1, borda], [d, v], [a, v]], [0, 0], [1, 0], p, q); if (r.length > 2) agua(r, h, doBeiral, naParede); }
  };
  /** Triângulo de alvenaria na ponta do telhado (contorno: atravessando, altura), só onde há parede ou viga embaixo. */
  const empena = (em: number, f: 1 | -1, perfil: Pt[]) => {
    for (const [a, d] of apoioDaEmpena(n, X ? 0 : 1, em, C0, C1)) {
      const q = fatia(perfil, [0, 0], [1, 0], a, d); if (q.length < 3) continue;
      for (const e of [0, 0.15 * f]) par.face(q.map(([v, h]) => P(em + e, v, h)), X ? V(e ? f : -f, 0, 0) : V(0, 0, e ? f : -f));
      for (const [v, l] of [[a, -1], [d, 1]] as const) if (v > C0 + 0.01 && v < C1 - 0.01) { const hs = q.filter((p) => Math.abs(p[0] - v) < 1e-6).map((p) => p[1]), h0 = Math.min(...hs), h1 = Math.max(...hs); if (h1 - h0 > 0.005) par.face([P(em, v, h0), P(em + 0.15 * f, v, h0), P(em + 0.15 * f, v, h1), P(em, v, h1)], X ? V(0, 0, l) : V(l, 0, 0)); }
    }
  };
  /** Capa de cumeeira ou espigão, só nos trechos à vista. Onde a linha entra em outra peça a capa mergulha até sumir: a ponta cortada ficaria à mostra. A de uma água acaba com a aba, sem mergulho. */
  const capa = (a: THREE.Vector3, z: THREE.Vector3, trechos: [number, number][]) => {
    const d = z.clone().sub(a), L = d.length(), mais = L && t.tipo !== 'uma' ? 0.07 / Math.max(k, 0.05) / L : 0;
    for (const [p, q] of trechos) {
      const de = p > 0 ? Math.max(0, p - mais) : 0, ate = q < 1 ? Math.min(1, q + mais) : 1; if ((q - p) * L < 0.05) continue;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, (ate - de) * L, 8), liso({ ceramica: '#8E4529', concreto: '#7C8288', fibrocimento: '#8C8E89', termica: '#BCC0C3' }[t.telha as 'ceramica'] ?? '#4A4F57', 0.7)); m.castShadow = true;
      m.position.copy(a).addScaledVector(d, (de + ate) / 2); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); g.add(m);
    }
  };
  if (t.tipo === 'uma') {
    const alto = vao * k, h = (_: number, v: number) => (C1 - v) * k + E, doBeiral = (s: number, v: number): Pt => [s, C1 + b1 - v], meio = (C0 + C1) / 2;
    lado(C1 + b1, C1, -1, meio, s0, s1, h, doBeiral); lado(C0 - b0, C0, 1, meio, s0, s1, h, doBeiral);
    const e = 0.15; // parede alta e laterais em triângulo
    for (const [a, d] of apoioDaEmpena(n, X ? 1 : 0, C0, S0, S1)) par.prisma(X ? [[a, C0], [d, C0], [d, C0 + e], [a, C0 + e]] : [[C0, a], [C0 + e, a], [C0 + e, d], [C0, d]], y0, y0 - baixa + alto);
    if (l0) empena(S0, 1, [[C0, baixa], [C1, baixa], [C0, alto]]); if (l1) empena(S1, -1, [[C0, baixa], [C1, baixa], [C0, alto]]); capa(P(s0, C0 - b0, h(0, C0 - b0)), P(s1, C0 - b0, h(0, C0 - b0)), linhasDe(t, todos, acima).capas[0].trechos);
  } else {
    const meio = (C0 + C1) / 2, H = (vao / 2) * k, hip = t.tipo === 'quatro', q = vao / 2 + b, topo = H + E;
    const r0 = hip && l0 ? Math.min(s0 + q, (s0 + s1) / 2) : s0, r1 = hip && l1 ? Math.max(s1 - q, (s0 + s1) / 2) : s1, y0b = -b0 * k + E, y1b = -b1 * k + E;
    lado(C0 - b0, C0, 1, meio, r0, r1, (_, v) => (v - C0) * k + E, (s, v) => [s, v - C0 + b0]); lado(C1 + b1, C1, -1, meio, r0, r1, (_, v) => (C1 - v) * k + E, (s, v) => [s, C1 + b1 - v]);
    // Ponta de quatro águas: o plano que passa pelos dois cantos do beiral e pelo fim da cumeeira.
    if (hip) for (const [em, r, livre] of [[s0, r0, l0], [s1, r1, l1]] as const) if (livre) { const dv = (y1b - y0b) / (C1 + b1 - C0 + b0), ds = (topo - y0b - dv * (meio - C0 + b0)) / (r - em); agua([[em, C0 - b0], [em, C1 + b1], [r, meio]], (s, v) => y0b + dv * (v - C0 + b0) + ds * (s - em), (s, v) => [v, Math.abs(s - em)]); }
    if (!hip) { if (l0) empena(S0, 1, [[C0, baixa], [C1, baixa], [meio, H]]); if (l1) empena(S1, -1, [[C0, baixa], [C1, baixa], [meio, H]]); }
    const ponto = (p: Pt) => { const v = Math.max(C0 - b0, Math.min(C1 + b1, p[X ? 1 : 0])); return P(p[X ? 0 : 1], v, Math.min(v - C0, C1 - v) * k + E); };
    for (const l of linhasDe(t, todos, acima).capas) capa(ponto(l.a), ponto(l.b), l.trechos);
  }
  // A parede inclinada, ou para dentro da borda da peça, sobe até encostar na telha.
  for (const { id, a, b: z, ha, hb, fora } of sobe) if (id === t.id) for (const e of [0, 0.15]) { const q = (p: Pt, h: number) => V(p[0] - fora[0] * e, y0 + Math.max(0, h), p[1] - fora[1] * e), f = e ? -1 : 1; par.face([q(a, 0), q(z, 0), q(z, hb - baixa), q(a, ha - baixa)], V(fora[0] * f, 0, fora[1] * f)); }
  g.add(sup.mesh(telha), inf.mesh(baixo), testa.mesh(liso('#5B4636', 0.7)));
  if (par.p.length) g.add(par.mesh(corParede));
  return g;
}

/** `chao`: até onde o pé desce, contando do piso. No térreo é a grama, para a escada do quintal não ficar no ar. */
function escada3D(e: Escada, H: number, chao = 0) {
  const g = new THREE.Group(), m = escadaMedidas(e, H), c = new Malha(), p = new Malha(), gc = new Malha();
  // Sobe do lado de baixo da planta (+z) para o de cima (−z).
  const degrau = (x: number, z: number, h: number) => { c.prisma([[x - e.w / 2, z - m.piso / 2], [x + e.w / 2, z - m.piso / 2], [x + e.w / 2, z + m.piso / 2], [x - e.w / 2, z + m.piso / 2]], Math.max(chao, h - m.espelho - 0.14), h - 0.03); p.prisma([[x - e.w / 2, z - m.piso / 2 - 0.02], [x + e.w / 2, z - m.piso / 2 - 0.02], [x + e.w / 2, z + m.piso / 2 + 0.02], [x - e.w / 2, z + m.piso / 2 + 0.02]], h - 0.03, h); };
  const barra = (x: number, z: number, h: number) => gc.prisma([[x - 0.015, z - 0.015], [x + 0.015, z - 0.015], [x + 0.015, z + 0.015], [x - 0.015, z + 0.015]], h, h + 0.9);
  if (e.tipo === 'reta') for (let i = 0; i < m.degraus - 1; i++) { const z = m.comp / 2 - m.piso * (i + 0.5), h = m.espelho * (i + 1); degrau(0, z, h); if (i % 2 === 0) barra(-e.w / 2 + 0.03, z, h); }
  else {
    const x = (e.w + 0.1) / 2, n = m.lance;
    for (let i = 0; i < n; i++) { const z = m.comp / 2 - m.piso * (i + 0.5); degrau(-x, z, m.espelho * (i + 1)); }
    // Quando a volta tem um degrau a menos, o patamar cresce desse lado e o último degrau encosta no piso de cima.
    const h = m.espelho * (n + 1), z0 = -m.comp / 2, volta = m.volta, z1 = z0 + e.w + (n - volta) * m.piso, L = m.larg / 2, pat: Pt[] = [[-L, z0], [L, z0], [L, z1], [0.05, z1], [0.05, z0 + e.w], [-L, z0 + e.w]];
    c.prisma(pat, h - 0.17, h - 0.03); p.prisma(pat, h - 0.03, h);
    for (let i = 0; i < volta; i++) degrau(x, z1 + m.piso * (i + 0.5), h + m.espelho * (i + 1));
  }
  g.add(c.mesh(liso('#CFCBC4', 0.9)), p.mesh(MAT.pedra()));
  if (gc.p.length) g.add(gc.mesh(MAT.preto()));
  return g;
}


/** Janelas na parede de trás da bancada: trechos da largura dela, a partir do meio. O armário de cima não entra neles. */
function janelasAtras(n: Nivel, m: Movel): Pt[] {
  const g = (m.rot * Math.PI) / 180, c = Math.cos(g), s = Math.sin(g);
  return n.aberturas.flatMap((o): Pt[] => {
    const p = n.paredes.find((w) => w.id === o.parede); if (o.tipo !== 'janela' || !p || o.peit > 2.2 || o.peit + o.h < 1.5) return [];
    const q = centroAbertura(p, o), u = uni(p.a, p.b), dx = q[0] - m.p[0], dy = q[1] - m.p[1], x = dx * c + dy * s, y = dy * c - dx * s;
    return Math.abs(u[0] * c + u[1] * s) > 0.9 && y < 0 && y > -m.d / 2 - 0.35 && Math.abs(x) < (m.w + o.w) / 2 ? [[x - o.w / 2, x + o.w / 2]] : [];
  });
}

export function montarCasa(casa: Casa, v: Vista) {
  const group = new THREE.Group(), lamps: { pos: THREE.Vector3; mesh: THREE.Mesh; color: string; on: boolean }[] = [], bases = basesDe(casa), topo = casa.niveis.length - 1;
  const marca = <T extends THREE.Object3D>(o: T, id: string) => { o.userData.peca = id; return o; };
  /** Por onde a mão estica ou leva a peça (os nomes são os de data/casaMao), no espaço de quem a segura. */
  const comAlcas = <T extends THREE.Object3D>(o: T, alcas: Record<string, [number, number, number]>) => { o.userData.alcas = alcas; return o; };
  const fora = liso('#F0ECE4', 0.9), concreto = liso('#B7B4AE', 0.95), destaque = liso('#7F858C', 0.9);
  // `fundo`: chão. Num clique através da parede transparente, quem vale é a parede, não o chão atrás dela.
  const deFundo = <T extends THREE.Object3D>(o: T) => { o.userData.fundo = true; return o; };
  if (casa.lote) { const l = casa.lote, m = new Malha(); m.prisma([[l.x, l.y], [l.x + l.w, l.y], [l.x + l.w, l.y + l.d], [l.x, l.y + l.d]], 0, 0.012, {}); const o = m.mesh(mat('lote', () => new THREE.MeshStandardMaterial({ map: floorTex('grama'), color: '#DDE8CF', roughness: 1 })), false); o.userData.decor = true; group.add(deFundo(o)); }
  casa.niveis.forEach((n, ni) => {
    if (v.modo === 'so' && ni !== v.nivel) return;
    const G = new THREE.Group(), base = v.modo === 'so' ? 0.15 : bases[ni], y0 = base, cont = contornos(n.paredes), amb = ambientes(n), an = analisar(n.paredes), esp = ESP_LAJE[n.laje];
    G.position.y = v.modo === 'separado' ? ni * 2.6 : 0;
    // No pavimento do chão, o que passa do piso de concreto desce até a grama: muro, ponta de parede, pilar da varanda, escada do quintal.
    const terreo = ni === 0 || v.modo === 'so', solo = an.fora.map((f) => f.poly), noPiso = (q: Pt) => solo.some((r) => dentroDe(q, r)), naRua = new Set(an.fora.flatMap((f) => f.lados.map((l) => l.parede)));
    const semPiso = (p: Parede): Pt[] => {
      const L = compDe(p), u = uni(p.a, p.b), em = (t: number): Pt => [p.a[0] + u[0] * t, p.a[1] + u[1] * t], ts = [0, L];
      for (const r of solo) r.forEach((a, i) => { const b = r[(i + 1) % r.length], x = u[0] * (a[1] - p.a[1]) - u[1] * (a[0] - p.a[0]), y = u[0] * (b[1] - p.a[1]) - u[1] * (b[0] - p.a[0]); if (x > 0 === y > 0) return; const k = x / (x - y), t = (a[0] + (b[0] - a[0]) * k - p.a[0]) * u[0] + (a[1] + (b[1] - a[1]) * k - p.a[1]) * u[1]; if (t > 0 && t < L) ts.push(t); });
      return ts.sort((a, b) => a - b).slice(1).flatMap((t, i): Pt[] => (t - ts[i] > 0.02 && !noPiso(em((t + ts[i]) / 2)) ? [[ts[i] === 0 ? -9 : ts[i], t === L ? L + 9 : t]] : []));
    };
    // Buracos das escadas que chegam neste piso.
    const buracos = ni > 0 ? casa.niveis[ni - 1].escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni - 1))) : [];
    if (terreo) for (const r of solo) { const m = new Malha(); m.prisma(r, 0, y0 - 0.005); G.add(marca(deFundo(m.mesh(concreto)), 'radier')); }

    /* pisos, azulejo e luz */
    for (const { c, f } of amb) {
      const m = new Malha();
      for (const r of voltas(f.poly, f.furos)) m.prisma(r.poly, y0 - 0.004, y0 + 0.012, { furos: [...r.furos, ...buracos] });
      G.add(comAlcas(marca(deFundo(m.mesh(piso(PISOS[c.piso].tex), false)), c.id), { tudo: [f.c[0], y0 + 0.02, f.c[1]] }));
      if (c.parede !== 'pintura' && !v.estrutura) {
        const z = new Malha();
        for (const l of f.lados) {
          const p = n.paredes.find((x) => x.id === l.parede)!;
          if (espDe(p) === 0 || p.tipo === 'vidro' || l.len < 0.02) continue;
          const H = Math.min(n.h, p.h ?? n.h, c.parede === 'meia' ? 1.5 : 9), u = uni(l.a, l.b), nn = new THREE.Vector3(-u[1], 0, u[0]), t = (q: Pt) => (q[0] - l.a[0]) * u[0] + (q[1] - l.a[1]) * u[1];
          const vaos = vaosDe(n, p).map((o) => { const q = t(centroAbertura(p, o)); return { a: q - o.w / 2, b: q + o.w / 2, y0: o.peit, y1: o.peit + o.h }; }).filter((o) => o.b > 0 && o.a < l.len).sort((a, b) => a.a - b.a);
          const em = (s: number, y: number) => new THREE.Vector3(l.a[0] + u[0] * s + nn.x * 0.006, y0 + y, l.a[1] + u[1] * s + nn.z * 0.006);
          const ret = (a: number, b: number, c0: number, c1: number) => { if (b - a > 0.005 && c1 - c0 > 0.005) { const uv = (q: THREE.Vector3): [number, number] => [(q.x - l.a[0]) * u[0] + (q.z - l.a[1]) * u[1], q.y - y0]; z.tri(em(a, c0), em(b, c0), em(b, c1), nn, uv); z.tri(em(a, c0), em(b, c1), em(a, c1), nn, uv); } };
          let x = 0;
          for (const o of vaos) { ret(x, Math.max(x, o.a), 0, H); ret(Math.max(0, o.a), Math.min(l.len, o.b), 0, Math.min(H, o.y0)); ret(Math.max(0, o.a), Math.min(l.len, o.b), Math.min(H, o.y1), H); x = Math.max(x, o.b); }
          ret(x, l.len, 0, H);
        }
        if (z.p.length) G.add(marca(z.mesh(azulejo(), false), c.id));
      }
      if (forroDe(n, c) !== 'nenhum') {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 16), new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFD9A0', emissiveIntensity: 0 }));
        b.position.set(f.c[0], y0 + n.h - 0.02, f.c[1]); b.userData.semContorno = true; b.visible = v.telhado && v.modo !== 'so'; G.add(b);
        lamps.push({ pos: new THREE.Vector3(f.c[0], y0 + n.h - 0.1 + G.position.y, f.c[1]), mesh: b, color: '#FFD9A0', on: true });
      }
    }

    /* paredes, já recortadas */
    for (const p of n.paredes) {
      const poly = cont.get(p.id);
      if (!poly) continue;
      const y0 = terreo && p.tipo === 'muro' ? 0 : base, H = p.h ?? (p.tipo === 'muro' ? 2 : n.h), u = uni(p.a, p.b), L = compDe(p), m = new Malha();
      const vaos = vaosDe(n, p).filter((o) => o.pos + o.w / 2 > 1e-3 && o.pos - o.w / 2 < L - 1e-3).sort((a, b) => a.pos - b.pos);
      let x = -9;
      // As faces entre um pedaço e outro ficam dentro da parede: não se desenham (só o batente do vão).
      const em = (q: Pt) => (q[0] - p.a[0]) * u[0] + (q[1] - p.a[1]) * u[1], cortes: number[] = vaos.flatMap((o) => [o.pos - o.w / 2, o.pos + o.w / 2]);
      const pula = (a: Pt, b: Pt) => { const ta = em(a), tb = em(b); return Math.abs(ta - tb) < 1e-6 && cortes.some((c) => Math.abs(c - ta) < 1e-6); };
      for (const o of vaos) {
        const a = Math.max(x, o.pos - o.w / 2), b = o.pos + o.w / 2, alto = Math.min(H, o.peit + o.h), meia = espDe(p) / 2; if (b - a < 1e-3) continue;
        m.prisma(fatia(poly, p.a, u, x, a), y0, y0 + H, { pula });
        const c = fatia(poly, p.a, u, a, b);
        if (o.peit > 0.01) m.prisma(c, y0, y0 + Math.min(H, o.peit), { pula });
        if (alto < H) m.prisma(c, y0 + alto, y0 + H, { pula });
        for (const [t, s] of [[a, 1], [b, -1]] as const) {
          const V = (k: number, y: number) => new THREE.Vector3(p.a[0] + u[0] * t - u[1] * k, y0 + y, p.a[1] + u[1] * t + u[0] * k);
          if (alto > o.peit) m.face([V(-meia, o.peit), V(meia, o.peit), V(meia, alto), V(-meia, alto)], new THREE.Vector3(u[0] * s, 0, u[1] * s));
        }
        x = b;
      }
      m.prisma(fatia(poly, p.a, u, x, L + 9), y0, y0 + H, { pula });
      if (terreo && y0 > 0) for (const [a, b] of semPiso(p)) m.prisma(fatia(poly, p.a, u, a, b), 0, y0);
      const cor = p.tipo === 'vidro' ? vidro() : v.estrutura ? fantasma() : p.cor ? liso(p.cor, 0.9) : p.tipo === 'macico' ? tijolo() : p.tipo === 'muro' ? liso('#C9C5BD', 0.95) : fora;
      if (m.p.length) G.add(comAlcas(marca(m.mesh(naRua.has(p.id) ? cor : recuada(cor)), p.id), L > 0.4 ? { a: [p.a[0], y0 + H, p.a[1]], b: [p.b[0], y0 + H, p.b[1]] } : {}));
      // Sem telhado, o topo da parede fica escuro, como na planta: dá para ler os cômodos de cima.
      if (!v.estrutura && p.tipo !== 'vidro' && p.tipo !== 'muro' && (v.modo === 'so' || (ni === topo ? !v.telhado : v.modo === 'separado'))) { const t = new Malha(); t.prisma(poly, y0 + H, y0 + H + 0.006); const o = t.mesh(liso('#4C525A', 0.9), false); o.userData.semContorno = true; G.add(marca(o, p.id)); }
      for (const o of n.aberturas.filter((x) => x.parede === p.id)) {
        const g = abertura3D(o, espDe(p), casa.padrao === 'economico' ? '#D5D8DB' : '#2C2F34'), c = centroAbertura(p, o);
        g.position.set(c[0], y0 + o.peit, c[1]); g.rotation.y = -Math.atan2(u[1], u[0]);
        G.add(marca(g, o.id));
      }
    }

    /* estrutura: embutida nas paredes; aparece no modo estrutura ou onde não há parede */
    const mc = v.estrutura ? destaque : fora;
    // Pilar e viga têm a largura da parede. Desenhados 2 e 4 mm mais finos, não dividem o mesmo plano com ela nem um com o outro.
    for (const p of n.pilares) if (v.estrutura || !p.auto || !solidaEm(n, p.p)) { const m = new Malha(), w = p.w / 2 - 0.002, d = p.d / 2 - 0.002, q: Pt[] = [[p.p[0] - w, p.p[1] - d], [p.p[0] + w, p.p[1] - d], [p.p[0] + w, p.p[1] + d], [p.p[0] - w, p.p[1] + d]]; m.prisma(q, terreo && !q.every(noPiso) ? 0 : y0, y0 + n.h - 0.002); G.add(marca(m.mesh(mc), p.id)); }
    for (const b of n.vigas) if (v.estrutura || !solidaEm(n, [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2])) { const u = uni(b.a, b.b), q: Pt = [-u[1] * 0.066, u[0] * 0.066], m = new Malha(); m.prisma([[b.a[0] + q[0], b.a[1] + q[1]], [b.b[0] + q[0], b.b[1] + q[1]], [b.b[0] - q[0], b.b[1] - q[1]], [b.a[0] - q[0], b.a[1] - q[1]]], y0 + n.h + esp - b.h - 0.002, y0 + n.h + esp - 0.002); G.add(marca(m.mesh(mc), b.id)); }
    for (const e of n.escadas) { const g = escada3D(e, alturaDaEscada(casa, ni), terreo ? -y0 : 0); g.position.set(e.p[0], y0, e.p[1]); g.rotation.y = (-e.rot * Math.PI) / 180; G.add(marca(g, e.id)); }
    if (v.moveis) for (const m of n.moveis) {
      const dentro = amb.some((a) => dentroDe(m.p, a.f.poly)), g = furniture(m.tipo === 'solteiro' ? 'cama' : m.tipo, m.w, m.d, n.h, m.tipo === 'pia' ? janelasAtras(n, m) : []);
      g.position.set(m.p[0], dentro ? y0 + 0.012 : m.tipo === 'piscina' ? 0.01 : 0.012, m.p[1]); g.rotation.y = (-m.rot * Math.PI) / 180;
      G.add(marca(g, m.id));
    }

    /* tampa: laje e telhado */
    const T = new THREE.Group();
    T.position.y = v.modo === 'separado' ? 1.3 : 0;
    const mostraLaje = v.modo !== 'so' && (ni < topo || v.telhado) && !(v.estrutura && ni === topo && !v.telhado);
    const vaosDaLaje = n.escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni))), naBorda = (a: Pt, b: Pt) => solo.some((r) => r.some((p, i) => noTrecho([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p, r[(i + 1) % r.length]).d < 0.002));
    // O andar de cima que passa deste leva a laje junto.
    const lajes = [...an.fora.map((f) => ({ poly: f.poly, op: { furos: vaosDaLaje } })), ...(emBalanco(casa, ni) ? contornoAcima(casa, ni).map((poly) => ({ poly, op: { furos: [...solo, ...vaosDaLaje], pula: naBorda } })) : [])];
    if (esp > 0 && mostraLaje) for (const f of lajes) { const m = new Malha(); m.prisma(f.poly, y0 + n.h, y0 + n.h + esp, f.op); T.add(marca(m.mesh(v.estrutura ? mat('laje-x', () => some(new THREE.MeshStandardMaterial({ color: '#7F858C', transparent: true, opacity: 0.4, depthWrite: false }))) : liso('#E9E5DD', 0.9)), `laje:${n.id}`)); }
    if (v.telhado && v.modo !== 'so') { const acima = contornoAcima(casa, ni), sobe = subidas(n, acima); for (const t of n.telhados) { const g = telhado3D(t, n, y0 + n.h + esp, v.estrutura ? fantasma() : fora, acima, sobe); T.add(comAlcas(marca(g, t.id), { tudo: [t.x + t.w / 2, new THREE.Box3().setFromObject(g).max.y, t.y + t.d / 2], ...Object.fromEntries(Object.entries(bordasDoTelhado(t)).map(([k, q]) => [k, [q[0], y0 + n.h + esp, q[1]]])) })); } }
    G.add(T);
    group.add(G);
  });
  return { group, lamps, quadro: v.modo === 'so' ? `so:${v.nivel}` : v.modo };
}
