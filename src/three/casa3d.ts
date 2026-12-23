import * as THREE from 'three';
import {
  ambientes, analisar, basesDe, beirais, caixaDaEscada, alturaDaEscada, centroAbertura, compDe, contornoAcima, contornos, dentroDe, escadaMedidas, espDe, ESP_LAJE, forroDe, ladosDaAbertura, noTrecho, PISOS, pontasLivres,
  voltas,
  type Abertura, type Casa, type Escada, type Nivel, type Pt, type Telhado,
} from '../data/casa';
import { bordasLivres } from '../data/casaCusto';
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
const liso = (cor: string, rough = 0.85, metal = 0) => mat(`${cor}|${rough}|${metal}`, () => new THREE.MeshStandardMaterial({ color: cor, roughness: rough, metalness: metal }));
const vidro = () => mat('vidro', () => new THREE.MeshStandardMaterial({ color: '#BFDDEA', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
const fantasma = () => mat('fantasma', () => new THREE.MeshStandardMaterial({ color: '#E9EDF2', roughness: 0.9, transparent: true, opacity: 0.16, depthWrite: false }));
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

/** Junta faces numa malha só, com normal certa e desenho em metros. */
class Malha {
  p: number[] = []; n: number[] = []; u: number[] = [];
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3, uv: (q: THREE.Vector3) => [number, number]) {
    const cr = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    for (const q of cr.dot(n) < 0 ? [a, c, b] : [a, b, c]) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.u.push(...uv(q)); }
  }
  /** Polígono plano qualquer (convexo): u na primeira aresta, v subindo. */
  face(ps: THREE.Vector3[], n: THREE.Vector3) {
    const u = new THREE.Vector3().subVectors(ps[1], ps[0]).normalize(), v = new THREE.Vector3().crossVectors(n, u);
    if (v.y < -1e-6) v.negate();
    const o = ps[0].clone(), uv = (q: THREE.Vector3): [number, number] => { const d = new THREE.Vector3().subVectors(q, o); return [d.dot(u), d.dot(v)]; };
    for (let i = 1; i + 1 < ps.length; i++) this.tri(ps[0], ps[i], ps[i + 1], n, uv);
  }
  /** Sobe um contorno da planta entre duas alturas. */
  prisma(poly: Pt[], y0: number, y1: number, op: { furos?: Pt[][]; /** lados que ficam escondidos */ pula?: (a: Pt, b: Pt) => boolean } = {}) {
    if (poly.length < 3 || y1 - y0 < 1e-4) return;
    const sinal = (r: Pt[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const paredes = (r: Pt[], fora: number) => {
      const s = Math.sign(sinal(r)) * fora;
      let corre = 0;
      r.forEach((a, i) => {
        const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 1e-5 || op.pula?.(a, b)) return;
        const n = new THREE.Vector3((s * (b[1] - a[1])) / L, 0, (-s * (b[0] - a[0])) / L), A = corre, V = (q: Pt, y: number) => new THREE.Vector3(q[0], y, q[1]);
        const uv = (q: THREE.Vector3): [number, number] => [A + Math.hypot(q.x - a[0], q.z - a[1]), q.y];
        this.tri(V(a, y0), V(b, y0), V(b, y1), n, uv); this.tri(V(a, y0), V(b, y1), V(a, y1), n, uv);
        corre += L;
      });
    };
    paredes(poly, 1);
    op.furos?.forEach((f) => paredes(f, -1));
    const v2 = (r: Pt[]) => r.map((q) => new THREE.Vector2(q[0], q[1])), todos = [...poly, ...(op.furos ?? []).flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(v2(poly), (op.furos ?? []).map(v2))) for (const [y, ny] of [[y1, 1], [y0, -1]] as const) {
      const [a, b, c] = t.map((i) => new THREE.Vector3(todos[i][0], y, todos[i][1]));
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
const solidaEm = (n: Nivel, p: Pt) => n.paredes.some((w) => espDe(w) > 0 && w.tipo !== 'vidro' && noTrecho(p, w.a, w.b).d < 0.12);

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
    const mac = new Malha(); mac.prisma([[s * (w - 0.12), -0.05], [s * (w - 0.04), -0.05], [s * (w - 0.04), 0.05], [s * (w - 0.12), 0.05]], 1, 1.03); folha.add(mac.mesh(MAT.metal()));
    folha.position.set((-s * w) / 2, 0, 0);
    folha.rotation.y = o.modelo === 'externa' ? 0 : -s * lado * 1.15;
    g.add(folha);
  }
  por.forEach((q, m) => g.add(q.mesh(m)));
  return g;
}

function telhado3D(t: Telhado, todos: Telhado[], y0: number, corParede: THREE.Material, acima: Pt[][]) {
  const g = new THREE.Group(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), k = t.incl / 100;
  if (t.tipo === 'laje') {
    // A mureta sobe só na borda livre, a mesma que a conta cobra: some onde encosta em outra laje ou na parede do andar de cima.
    const e = 0.15, h = 0.5, m = new Malha(), x1 = t.x + t.w, z1 = t.y + t.d, rufo = new Malha(), PARA_DENTRO: Pt[] = [[0, e], [-e, 0], [0, -e], [e, 0]];
    bordasLivres(t, todos, acima).forEach((ts, i) => ts.forEach(([a, b]) => {
      const [dx, dz] = PARA_DENTRO[i], xs = [a[0], b[0], a[0] + dx, b[0] + dx], zs = [a[1], b[1], a[1] + dz, b[1] + dz], [xa, xb, za, zb] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      const bloco = (q: Malha, s: number, de: number, ate: number) => q.prisma([[xa - s, za - s], [xb + s, za - s], [xb + s, zb + s], [xa - s, zb + s]], de, ate);
      bloco(m, 0, y0, y0 + h); bloco(rufo, 0.03, y0 + h, y0 + h + 0.035);
    }));
    if (m.p.length) { g.add(m.mesh(corParede)); g.add(rufo.mesh(liso('#4A4F57', 0.5, 0.4))); }
    const p = new Malha(); p.prisma([[t.x, t.y], [x1, t.y], [x1, z1], [t.x, z1]], y0, y0 + 0.03); g.add(p.mesh(liso('#B9BBB9', 0.95)));
    return g;
  }
  const telha = t.telha === 'ceramica' ? mat('t:cer', () => new THREE.MeshStandardMaterial({ map: tileTex(), roughness: 0.8 })) : t.telha === 'concreto' ? mat('t:con', () => new THREE.MeshStandardMaterial({ map: tileTex(), color: '#9AA0A6', roughness: 0.85 }))
    : t.telha === 'shingle' ? mat('t:shi', () => new THREE.MeshStandardMaterial({ map: shingleTex(), roughness: 0.9 })) : mat('t:' + t.telha, () => { const b = ribTex().clone(); b.needsUpdate = true; return new THREE.MeshStandardMaterial({ color: { fibrocimento: '#A9ABA6', metalica: '#5A6068', termica: '#E7E9EA' }[t.telha as 'fibrocimento'] ?? '#5A6068', metalness: t.telha === 'fibrocimento' ? 0 : 0.5, roughness: 0.5, bumpMap: b, bumpScale: 2 }); });
  const baixo = liso('#8A6A4C', 0.8), sup = new Malha(), inf = new Malha(), testa = new Malha(), par = new Malha(), E = 0.09;
  // Coordenadas do telhado: s ao longo da cumeeira, v atravessando.
  const X = t.eixo === 'x', S0 = X ? t.x : t.y, S1 = X ? t.x + t.w : t.y + t.d, C0 = X ? t.y : t.x, C1 = X ? t.y + t.d : t.x + t.w, vao = C1 - C0, b = t.beiral, [l0, l1] = pontasLivres(t, todos, acima), bs = beirais(t, acima), [b0, b1] = X ? [bs[0], bs[2]] : [bs[3], bs[1]];
  const P = (s: number, v: number, h: number) => (X ? V(s, y0 + h, v) : V(v, y0 + h, s));
  const agua = (ps: THREE.Vector3[]) => {
    const n = new THREE.Vector3().subVectors(ps[1], ps[0]).cross(new THREE.Vector3().subVectors(ps[2], ps[0])).normalize(); if (n.y < 0) n.negate();
    sup.face(ps, n);
    const de = ps.map((q) => V(q.x, q.y - E, q.z)); inf.face(de, n.clone().negate());
    ps.forEach((q, i) => { const r = ps[(i + 1) % ps.length], d = new THREE.Vector3().subVectors(r, q); if (d.lengthSq() < 1e-6) return; const nn = V(d.z, 0, -d.x).normalize(), c = ps.reduce((s, w) => s.add(w), V(0, 0, 0)).divideScalar(ps.length); if (nn.dot(new THREE.Vector3().subVectors(q, c)) < 0) nn.negate(); testa.face([q, r, de[(i + 1) % ps.length], de[i]], nn); });
  };
  const s0 = S0 - (l0 ? b : 0), s1 = S1 + (l1 ? b : 0);
  if (t.tipo === 'uma') {
    const alto = vao * k;
    agua([P(s0, C1 + b1, -b1 * k + E), P(s1, C1 + b1, -b1 * k + E), P(s1, C0 - b0, alto + b0 * k + E), P(s0, C0 - b0, alto + b0 * k + E)]);
    const e = 0.15; // parede alta e laterais em triângulo
    par.prisma(X ? [[S0, C0], [S1, C0], [S1, C0 + e], [S0, C0 + e]] : [[C0, S0], [C0 + e, S0], [C0 + e, S1], [C0, S1]], y0, y0 + alto);
    for (const [s, f] of [[S0, 1], [S1, -1]] as const) for (const d of [0, e * f]) { const n = X ? V(d ? f : -f, 0, 0) : V(0, 0, d ? f : -f); par.face([P(s + d, C0, 0), P(s + d, C1, 0), P(s + d, C0, alto)], n); }
  } else {
    const meio = (C0 + C1) / 2, H = (vao / 2) * k, hip = t.tipo === 'quatro', q = vao / 2 + b, topo = H + E;
    const r0 = hip && l0 ? Math.min(s0 + q, (s0 + s1) / 2) : s0, r1 = hip && l1 ? Math.max(s1 - q, (s0 + s1) / 2) : s1, y0b = -b0 * k + E, y1b = -b1 * k + E;
    agua([P(s0, C0 - b0, y0b), P(s1, C0 - b0, y0b), P(r1, meio, topo), P(r0, meio, topo)]);
    agua([P(s0, C1 + b1, y1b), P(s1, C1 + b1, y1b), P(r1, meio, topo), P(r0, meio, topo)]);
    if (hip && l0) agua([P(s0, C0 - b0, y0b), P(s0, C1 + b1, y1b), P(r0, meio, topo)]);
    if (hip && l1) agua([P(s1, C0 - b0, y0b), P(s1, C1 + b1, y1b), P(r1, meio, topo)]);
    if (!hip) for (const [s, livre, f] of [[S0, l0, 1], [S1, l1, -1]] as const) if (livre) for (const d of [0, 0.15 * f]) { const n = X ? V(d ? f : -f, 0, 0) : V(0, 0, d ? f : -f); par.face([P(s + d, C0, 0), P(s + d, C1, 0), P(s + d, meio, H)], n); }
    const cum = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, Math.max(0.05, r1 - r0), 8), t.telha === 'ceramica' ? liso('#8E4529', 0.8) : liso('#4A4F57', 0.6)); cum.castShadow = true;
    if (X) cum.rotation.z = Math.PI / 2; else cum.rotation.x = Math.PI / 2;
    cum.position.copy(P((r0 + r1) / 2, meio, topo)); g.add(cum);
  }
  g.add(sup.mesh(telha), inf.mesh(baixo), testa.mesh(liso('#5B4636', 0.7)));
  if (par.p.length) g.add(par.mesh(corParede));
  return g;
}

function escada3D(e: Escada, H: number) {
  const g = new THREE.Group(), m = escadaMedidas(e, H), c = new Malha(), p = new Malha(), gc = new Malha();
  // Sobe do lado de baixo da planta (+z) para o de cima (−z).
  const degrau = (x: number, z: number, h: number) => { c.prisma([[x - e.w / 2, z - m.piso / 2], [x + e.w / 2, z - m.piso / 2], [x + e.w / 2, z + m.piso / 2], [x - e.w / 2, z + m.piso / 2]], Math.max(0, h - m.espelho - 0.14), h - 0.03); p.prisma([[x - e.w / 2, z - m.piso / 2 - 0.02], [x + e.w / 2, z - m.piso / 2 - 0.02], [x + e.w / 2, z + m.piso / 2 + 0.02], [x - e.w / 2, z + m.piso / 2 + 0.02]], h - 0.03, h); };
  const barra = (x: number, z: number, h: number) => gc.prisma([[x - 0.015, z - 0.015], [x + 0.015, z - 0.015], [x + 0.015, z + 0.015], [x - 0.015, z + 0.015]], h, h + 0.9);
  if (e.tipo === 'reta') for (let i = 0; i < m.degraus - 1; i++) { const z = m.comp / 2 - m.piso * (i + 0.5), h = m.espelho * (i + 1); degrau(0, z, h); if (i % 2 === 0) barra(-e.w / 2 + 0.03, z, h); }
  else {
    const x = (e.w + 0.1) / 2, n = m.lance;
    for (let i = 0; i < n; i++) { const z = m.comp / 2 - m.piso * (i + 0.5); degrau(-x, z, m.espelho * (i + 1)); }
    const h = m.espelho * (n + 1), z = -m.comp / 2 + e.w / 2;
    c.prisma([[-m.larg / 2, z - e.w / 2], [m.larg / 2, z - e.w / 2], [m.larg / 2, z + e.w / 2], [-m.larg / 2, z + e.w / 2]], h - 0.17, h - 0.03); p.prisma([[-m.larg / 2, z - e.w / 2], [m.larg / 2, z - e.w / 2], [m.larg / 2, z + e.w / 2], [-m.larg / 2, z + e.w / 2]], h - 0.03, h);
    for (let i = 0; i < m.degraus - n - 2; i++) { const zz = -m.comp / 2 + e.w + m.piso * (i + 0.5); degrau(x, zz, h + m.espelho * (i + 1)); }
  }
  g.add(c.mesh(liso('#CFCBC4', 0.9)), p.mesh(MAT.pedra()));
  if (gc.p.length) g.add(gc.mesh(MAT.preto()));
  return g;
}

/** Buracos da escada no piso de cima: só a parte que cai dentro do contorno, com 2 mm de folga da borda. */
export function furosEm(poly: Pt[], buracos: Pt[][]): Pt[][] {
  const sinal = (r: Pt[]) => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  return buracos.flatMap((b) => {
    if (b.every((q) => dentroDe(q, poly))) return [b];
    const s = Math.sign(sinal(b));
    const r = b.reduce<Pt[]>((R, a, i) => {
      const c = b[(i + 1) % b.length], lado = (p: Pt) => s * ((c[0] - a[0]) * (p[1] - a[1]) - (c[1] - a[1]) * (p[0] - a[0]));
      return R.flatMap((p, k) => { const q = R[(k + 1) % R.length], x = lado(p), y = lado(q), t = x / (x - y), m: Pt = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; return x >= 0 ? (y >= 0 ? [q] : [m]) : y >= 0 ? [m, q] : []; });
    }, poly);
    if (r.length < 3 || Math.abs(sinal(r)) < 0.02) return [];
    const x = r.reduce((v, p) => v + p[0], 0) / r.length, y = r.reduce((v, p) => v + p[1], 0) / r.length;
    return [r.map((p): Pt => { const d = Math.hypot(p[0] - x, p[1] - y) || 1, k = Math.max(0, 1 - 0.003 / d); return [x + (p[0] - x) * k, y + (p[1] - y) * k]; })];
  });
}

export function montarCasa(casa: Casa, v: Vista) {
  const group = new THREE.Group(), lamps: { pos: THREE.Vector3; mesh: THREE.Mesh; color: string; on: boolean }[] = [], bases = basesDe(casa), topo = casa.niveis.length - 1;
  const marca = <T extends THREE.Object3D>(o: T, id: string) => { o.userData.peca = id; return o; };
  const fora = liso('#F0ECE4', 0.9), concreto = liso('#B7B4AE', 0.95), destaque = liso('#7F858C', 0.9);
  if (casa.lote) { const l = casa.lote, m = new Malha(); m.prisma([[l.x, l.y], [l.x + l.w, l.y], [l.x + l.w, l.y + l.d], [l.x, l.y + l.d]], 0, 0.012, {}); const o = m.mesh(mat('lote', () => new THREE.MeshStandardMaterial({ map: floorTex('grama'), color: '#DDE8CF', roughness: 1 })), false); o.userData.decor = true; group.add(o); }
  casa.niveis.forEach((n, ni) => {
    if (v.modo === 'so' && ni !== v.nivel) return;
    const G = new THREE.Group(), y0 = v.modo === 'so' ? 0.15 : bases[ni], cont = contornos(n.paredes), amb = ambientes(n), an = analisar(n.paredes), esp = ESP_LAJE[n.laje];
    G.position.y = v.modo === 'separado' ? ni * 2.6 : 0;
    // Buracos das escadas que chegam neste piso.
    const buracos = ni > 0 ? casa.niveis[ni - 1].escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni - 1))) : [];
    if (ni === 0 || v.modo === 'so') for (const f of an.fora) { const m = new Malha(); m.prisma(f.poly, 0, y0 - 0.005); G.add(marca(m.mesh(concreto), 'radier')); }

    /* pisos, azulejo e luz */
    for (const { c, f } of amb) {
      const m = new Malha();
      for (const r of voltas(f.poly, f.furos)) m.prisma(r.poly, y0 - 0.004, y0 + 0.012, { furos: [...r.furos, ...furosEm(r.poly, buracos)] });
      G.add(marca(m.mesh(piso(PISOS[c.piso].tex), false), c.id));
      if (c.parede !== 'pintura' && !v.estrutura) {
        const z = new Malha();
        for (const l of f.lados) {
          const p = n.paredes.find((x) => x.id === l.parede)!;
          if (espDe(p) === 0 || p.tipo === 'vidro' || l.len < 0.02) continue;
          const H = Math.min(n.h, p.h ?? n.h, c.parede === 'meia' ? 1.5 : 9), u = uni(l.a, l.b), nn = new THREE.Vector3(-u[1], 0, u[0]), t = (q: Pt) => (q[0] - l.a[0]) * u[0] + (q[1] - l.a[1]) * u[1];
          const vaos = n.aberturas.filter((o) => o.parede === p.id && ladosDaAbertura(n, o).includes(c.id)).map((o) => { const q = t(centroAbertura(p, o)); return { a: q - o.w / 2, b: q + o.w / 2, y0: o.peit, y1: o.peit + o.h }; }).filter((o) => o.b > 0 && o.a < l.len).sort((a, b) => a.a - b.a);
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
      const H = p.h ?? (p.tipo === 'muro' ? 2 : n.h), u = uni(p.a, p.b), L = compDe(p), m = new Malha();
      const vaos = n.aberturas.filter((o) => o.parede === p.id).sort((a, b) => a.pos - b.pos);
      let x = -9;
      // As faces entre um pedaço e outro ficam dentro da parede: não se desenham (só o batente do vão).
      const em = (q: Pt) => (q[0] - p.a[0]) * u[0] + (q[1] - p.a[1]) * u[1], cortes: number[] = vaos.flatMap((o) => [o.pos - o.w / 2, o.pos + o.w / 2]);
      const pula = (a: Pt, b: Pt) => { const ta = em(a), tb = em(b); return Math.abs(ta - tb) < 1e-6 && cortes.some((c) => Math.abs(c - ta) < 1e-6); };
      for (const o of vaos) {
        const a = o.pos - o.w / 2, b = o.pos + o.w / 2, alto = Math.min(H, o.peit + o.h), meia = espDe(p) / 2;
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
      const cor = p.tipo === 'vidro' ? vidro() : v.estrutura ? fantasma() : p.cor ? liso(p.cor, 0.9) : p.tipo === 'macico' ? tijolo() : p.tipo === 'muro' ? liso('#C9C5BD', 0.95) : fora;
      if (m.p.length) G.add(marca(m.mesh(cor), p.id));
      // Sem telhado, o topo da parede fica escuro, como na planta: dá para ler os cômodos de cima.
      if (!v.estrutura && p.tipo !== 'vidro' && p.tipo !== 'muro' && (v.modo === 'so' || (ni === topo ? !v.telhado : v.modo === 'separado'))) { const t = new Malha(); t.prisma(poly, y0 + H, y0 + H + 0.006); const o = t.mesh(liso('#4C525A', 0.9), false); o.userData.semContorno = true; G.add(marca(o, p.id)); }
      for (const o of vaos) {
        const g = abertura3D(o, espDe(p), casa.padrao === 'economico' ? '#D5D8DB' : '#2C2F34'), c = centroAbertura(p, o);
        g.position.set(c[0], y0 + o.peit, c[1]); g.rotation.y = -Math.atan2(u[1], u[0]);
        G.add(marca(g, o.id));
      }
    }

    /* estrutura: embutida nas paredes; aparece no modo estrutura ou onde não há parede */
    const mc = v.estrutura ? destaque : fora;
    for (const p of n.pilares) if (v.estrutura || !p.auto || !solidaEm(n, p.p)) { const m = new Malha(); m.prisma([[p.p[0] - p.w / 2, p.p[1] - p.d / 2], [p.p[0] + p.w / 2, p.p[1] - p.d / 2], [p.p[0] + p.w / 2, p.p[1] + p.d / 2], [p.p[0] - p.w / 2, p.p[1] + p.d / 2]], y0, y0 + n.h); G.add(marca(m.mesh(mc), p.id)); }
    for (const b of n.vigas) if (v.estrutura || !solidaEm(n, [(b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2])) { const u = uni(b.a, b.b), q: Pt = [-u[1] * 0.07, u[0] * 0.07], m = new Malha(); m.prisma([[b.a[0] + q[0], b.a[1] + q[1]], [b.b[0] + q[0], b.b[1] + q[1]], [b.b[0] - q[0], b.b[1] - q[1]], [b.a[0] - q[0], b.a[1] - q[1]]], y0 + n.h + esp - b.h - 0.002, y0 + n.h + esp - 0.002); G.add(marca(m.mesh(mc), b.id)); }
    for (const e of n.escadas) { const g = escada3D(e, alturaDaEscada(casa, ni)); g.position.set(e.p[0], y0, e.p[1]); g.rotation.y = (-e.rot * Math.PI) / 180; G.add(marca(g, e.id)); }
    if (v.moveis) for (const m of n.moveis) {
      const dentro = amb.some((a) => dentroDe(m.p, a.f.poly)), g = furniture(m.tipo === 'solteiro' ? 'cama' : m.tipo, m.w, m.d, n.h);
      g.position.set(m.p[0], dentro ? y0 + 0.012 : m.tipo === 'piscina' ? 0.01 : 0.012, m.p[1]); g.rotation.y = (-m.rot * Math.PI) / 180;
      G.add(marca(g, m.id));
    }

    /* tampa: laje e telhado */
    const T = new THREE.Group();
    T.position.y = v.modo === 'separado' ? 1.3 : 0;
    const mostraLaje = v.modo !== 'so' && (ni < topo || v.telhado) && !(v.estrutura && ni === topo && !v.telhado);
    if (esp > 0 && mostraLaje) for (const f of an.fora) { const m = new Malha(); m.prisma(f.poly, y0 + n.h, y0 + n.h + esp, { furos: furosEm(f.poly, n.escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni)))) }); T.add(marca(m.mesh(v.estrutura ? mat('laje-x', () => new THREE.MeshStandardMaterial({ color: '#7F858C', transparent: true, opacity: 0.4, depthWrite: false })) : liso('#E9E5DD', 0.9)), `laje:${n.id}`)); }
    if (v.telhado && v.modo !== 'so') { const acima = contornoAcima(casa, ni); for (const t of n.telhados) T.add(marca(telhado3D(t, n.telhados, y0 + n.h + esp, v.estrutura ? fantasma() : fora, acima), t.id)); }
    G.add(T);
    group.add(G);
  });
  return { group, lamps };
}
