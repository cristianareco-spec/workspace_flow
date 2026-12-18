/**
 * Geometria das estruturas de horta, sítio e construções de madeira. Cada função empurra peças (Part)
 * na lista: vigas, fechamentos, caixas sólidas, cilindros e plantas. O orçamento lê as mesmas peças.
 * Convenção destas estruturas: x = comprimento (frente larga), z = profundidade, frente voltada para +z.
 */
import type { BuildData, BuildKind, Cover, Crop, Mat, Part, V3 } from './build';
import { CROP_INFO, cropInfo, type Trellis } from './crops';

export const NEW_KINDS = new Set<BuildKind>(['horta', 'oficina', 'celeiro', 'atelie', 'conteiner', 'cisterna', 'galinheiro', 'composteira', 'lenheiro', 'adega', 'deposito', 'cabana']);

type P = Part[];
type Role = 'pilar' | 'viga' | 'tesoura' | 'terca' | 'travessa' | 'ripa' | 'suporte';
const beam = (P: P, a: V3, b: V3, role: Role = 'pilar') => { P.push({ t: 'beam', a, b, role }); };
const box = (P: P, c: V3, s: V3, mat: Mat, o: { ry?: number; rot?: V3; item?: string; q?: number; wall?: boolean } = {}) => { P.push({ t: 'box', c, s, mat, ...o }); };
const cyl = (P: P, c: V3, r: number, h: number, mat: Mat, o: { axis?: 'x' | 'y' | 'z'; r2?: number; seg?: number; half?: 'up' | 'down'; item?: string; q?: number; wall?: boolean } = {}) => { P.push({ t: 'cyl', c, r, h, mat, ...o }); };
const ball = (P: P, c: V3, s: V3, mat: Mat) => { P.push({ t: 'ball', c, s, mat }); };
const wire = (P: P, a: V3, b: V3, mat?: Mat) => { P.push({ t: 'wire', a, b, mat }); };
const quad = (P: P, pts: V3[], cover: Cover, role: 'cobertura' | 'lateral' = 'lateral') => { if (cover !== 'nenhuma') P.push({ t: 'panel', pts, cover, role }); };
const plant = (P: P, p: V3, crop: Crop, s = 1, climb?: number) => { P.push({ t: 'plant', p, crop, s, bed: true, ...(climb ? { climb } : {}) }); };
const light = (P: P, p: V3) => { P.push({ t: 'light', p }); };
const jitter = (i: number) => 0.85 + ((i * 37) % 10) / 33;

/* ---------- Paredes, aberturas e telhados ---------- */

type Hole = { a: number; w: number; y0: number; y1: number };
/** Parede plana em x (z fixo) ou em z (x fixo), recortada nas aberturas. */
function wall(P: P, axis: 'x' | 'z', fixed: number, u0: number, u1: number, h: number, cover: Cover, holes: Hole[] = [], base = 0) {
  const pt = (u: number, y: number): V3 => (axis === 'x' ? [u, base + y, fixed] : [fixed, base + y, u]);
  const rect = (a: number, b: number, y0: number, y1: number) => { if (b - a > 0.01 && y1 - y0 > 0.01) quad(P, [pt(a, y0), pt(b, y0), pt(b, y1), pt(a, y1)], cover); };
  let u = u0;
  for (const o of [...holes].sort((a, b) => a.a - b.a)) {
    const a = o.a - o.w / 2, b = o.a + o.w / 2;
    rect(u, a, 0, h); rect(a, b, 0, o.y0); rect(a, b, o.y1, h); u = b;
  }
  rect(u, u1, 0, h);
}
/** Oitão (triângulo do telhado de duas águas). */
function gableEnd(P: P, axis: 'x' | 'z', fixed: number, u0: number, u1: number, y0: number, y1: number, cover: Cover) {
  const pt = (u: number, y: number): V3 => (axis === 'x' ? [u, y, fixed] : [fixed, y, u]);
  quad(P, [pt(u0, y0), pt(u1, y0), pt((u0 + u1) / 2, y1)], cover);
}

/** Porta (simples ou dupla) com travessas em X; open abre as folhas (0 a 1). */
function door(P: P, axis: 'x' | 'z', fixed: number, a: number, w: number, h: number, o: { double?: boolean; glass?: boolean; open?: number; out?: 1 | -1; item?: string; mat?: Mat } = {}) {
  const out = o.out ?? 1, t = 0.05, mat = o.mat ?? 'madeira-clara';
  const leaves = o.double ? 2 : 1, lw = w / leaves;
  for (let i = 0; i < leaves; i++) {
    const hinge = a - w / 2 + (i === 0 ? 0 : w), dir = i === 0 ? 1 : -1;
    const ang = (o.open ?? 0) * 1.2 * dir * out;
    const cu = hinge + Math.cos(ang) * (lw / 2) * dir, cn = fixed + Math.sin(Math.abs(ang)) * (lw / 2) * out;
    const c: V3 = axis === 'x' ? [cu, h / 2, cn + out * t / 2] : [cn + out * t / 2, h / 2, cu];
    const ry = axis === 'x' ? -ang : ang + Math.PI / 2;
    box(P, c, [lw - 0.02, h, t], mat, { ry, item: i === 0 ? o.item ?? (o.double ? 'porta-celeiro' : 'porta-madeira') : undefined, q: 1 });
    // Moldura e travessa em X na face externa da folha (acompanha a folha aberta).
    const eu = dir * Math.cos(ang), en = out * Math.sin(Math.abs(ang)), k = out * dir;
    const nu = -en * k, nn = eu * k;
    const at = (sd: number, y: number, off: number): V3 => {
      const u = hinge + eu * sd + nu * off, n = fixed + en * sd + nn * off + out * t / 2;
      return axis === 'x' ? [u, y, n] : [n, y, u];
    };
    const off = t / 2 + 0.018;
    const fx = (sd: number, y: number, sz: V3, rz = 0) => box(P, at(sd, y, off), sz, 'madeira', { rot: [0, ry, rz] });
    const mid = lw / 2, top = o.glass ? h * 0.62 : h - 0.06;
    fx(mid, 0.06, [lw - 0.04, 0.1, 0.03]); fx(mid, top, [lw - 0.04, 0.1, 0.03]);
    const diag = Math.hypot(lw - 0.12, top - 0.1), ang2 = Math.atan2(top - 0.1, lw - 0.12);
    fx(mid, (top + 0.06) / 2, [diag, 0.08, 0.03], ang2); fx(mid, (top + 0.06) / 2, [diag, 0.08, 0.03], -ang2);
    if (o.glass) {
      const gy0 = h * 0.66, gy1 = h - 0.1, s0 = 0.08, s1 = lw - 0.08, g = t / 2 + 0.006;
      quad(P, [at(s0, gy0, g), at(s1, gy0, g), at(s1, gy1, g), at(s0, gy1, g)], 'vidro-8');
      fx(mid, (gy0 + gy1) / 2, [0.04, gy1 - gy0, 0.03]); fx(mid, (gy0 + gy1) / 2, [lw - 0.12, 0.04, 0.03]);
    }
  }
}
/** Janela com vidro, moldura e cruzeta. */
function windowAt(P: P, axis: 'x' | 'z', fixed: number, a: number, w: number, y0: number, y1: number, o: { out?: 1 | -1; grid?: number; mat?: Mat } = {}) {
  const out = o.out ?? 1, mat = o.mat ?? 'madeira-escura';
  const f = fixed + out * 0.01;
  quad(P, axis === 'x' ? [[a - w / 2, y0, f], [a + w / 2, y0, f], [a + w / 2, y1, f], [a - w / 2, y1, f]] : [[f, y0, a - w / 2], [f, y0, a + w / 2], [f, y1, a + w / 2], [f, y1, a - w / 2]], 'vidro-8');
  const B = (u: number, y: number, s: V3) => box(P, axis === 'x' ? [u, y, fixed + out * 0.03] : [fixed + out * 0.03, y, u], axis === 'x' ? s : [s[2], s[1], s[0]], mat);
  B(a, y0, [w + 0.1, 0.07, 0.06]); B(a, y1, [w + 0.1, 0.07, 0.06]); B(a - w / 2, (y0 + y1) / 2, [0.07, y1 - y0, 0.06]); B(a + w / 2, (y0 + y1) / 2, [0.07, y1 - y0, 0.06]);
  const n = o.grid ?? 2;
  for (let i = 1; i < n; i++) B(a - w / 2 + (i * w) / n, (y0 + y1) / 2, [0.035, y1 - y0, 0.04]);
  B(a, (y0 + y1) / 2, [w, 0.035, 0.04]);
  // A janela é contada uma vez (item na moldura de baixo).
  P.push({ t: 'box', c: axis === 'x' ? [a, y0 - 0.05, fixed + out * 0.05] : [fixed + out * 0.05, y0 - 0.05, a], s: axis === 'x' ? [w + 0.16, 0.04, 0.1] : [0.1, 0.04, w + 0.16], mat: 'madeira', item: 'janela-madeira', q: 1 });
}

/** Telhado de duas águas com cumeeira ao longo de x (beiral o). Devolve a altura do telhado em z. */
function gableX(P: P, x0: number, x1: number, z0: number, z1: number, h: number, rise: number, cover: Cover, o = 0.3, rafterStep = 0.6) {
  const zm = (z0 + z1) / 2, hd = (z1 - z0) / 2, s = rise / hd, ey = h - s * o, top = h + rise;
  quad(P, [[x0 - o, top + 0.05, zm], [x1 + o, top + 0.05, zm], [x1 + o, ey + 0.05, z1 + o], [x0 - o, ey + 0.05, z1 + o]], cover, 'cobertura');
  quad(P, [[x0 - o, ey + 0.05, z0 - o], [x1 + o, ey + 0.05, z0 - o], [x1 + o, top + 0.05, zm], [x0 - o, top + 0.05, zm]], cover, 'cobertura');
  beam(P, [x0 - o, top - 0.06, zm], [x1 + o, top - 0.06, zm], 'viga');
  const n = Math.max(2, Math.round((x1 - x0) / rafterStep));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    beam(P, [x, ey - 0.05, z1 + o * 0.9], [x, top - 0.08, zm], 'tesoura');
    beam(P, [x, ey - 0.05, z0 - o * 0.9], [x, top - 0.08, zm], 'tesoura');
  }
  return (z: number) => top - s * Math.abs(z - zm);
}
/** Duas águas com cumeeira ao longo de z (oitão na frente, como celeiros e casinhas). */
function gableZ(P: P, x0: number, x1: number, z0: number, z1: number, h: number, rise: number, cover: Cover, o = 0.3, rafterStep = 0.6) {
  const xm = (x0 + x1) / 2, hw = (x1 - x0) / 2, s = rise / hw, ey = h - s * o, top = h + rise;
  quad(P, [[xm, top + 0.05, z0 - o], [xm, top + 0.05, z1 + o], [x1 + o, ey + 0.05, z1 + o], [x1 + o, ey + 0.05, z0 - o]], cover, 'cobertura');
  quad(P, [[x0 - o, ey + 0.05, z0 - o], [x0 - o, ey + 0.05, z1 + o], [xm, top + 0.05, z1 + o], [xm, top + 0.05, z0 - o]], cover, 'cobertura');
  beam(P, [xm, top - 0.06, z0 - o], [xm, top - 0.06, z1 + o], 'viga');
  const n = Math.max(2, Math.round((z1 - z0) / rafterStep));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    beam(P, [x1 + o * 0.9, ey - 0.05, z], [xm, top - 0.08, z], 'tesoura');
    beam(P, [x0 - o * 0.9, ey - 0.05, z], [xm, top - 0.08, z], 'tesoura');
  }
  return (x: number) => top - s * Math.abs(x - xm);
}
/** Telhado de uma água: alto em z0, baixo em z1. */
function shedRoof(P: P, x0: number, x1: number, z0: number, z1: number, yHigh: number, yLow: number, cover: Cover, o = 0.25) {
  const s = (yHigh - yLow) / (z1 - z0);
  quad(P, [[x0 - o, yHigh + s * o + 0.05, z0 - o], [x1 + o, yHigh + s * o + 0.05, z0 - o], [x1 + o, yLow - s * o + 0.05, z1 + o], [x0 - o, yLow - s * o + 0.05, z1 + o]], cover, 'cobertura');
  const n = Math.max(2, Math.round((x1 - x0) / 0.6));
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; beam(P, [x, yHigh + s * o * 0.9 - 0.05, z0 - o * 0.9], [x, yLow - s * o * 0.9 - 0.05, z1 + o * 0.9], 'tesoura'); }
}
/** Poste com base: placa metálica + sapata, ou pilarete de pedra. */
function post(P: P, x: number, z: number, h: number, base: 'placa' | 'pedra' = 'placa', size = 0.15) {
  const y0 = base === 'pedra' ? 0.55 : 0;
  if (base === 'pedra') box(P, [x, 0.275, z], [size + 0.3, 0.55, size + 0.3], 'pedra', { item: 'base-pedra', q: 1 });
  else box(P, [x, 0.01, z], [size + 0.06, 0.02, size + 0.06], 'preto');
  box(P, [x, -0.2, z], [0.3, 0.4, 0.3], 'concreto', { item: 'sapata', q: 1 });
  beam(P, [x, y0, z], [x, h, z], 'pilar');
}
/** Mão-francesa entre poste e viga (no plano x ou z). */
function brace(P: P, x: number, z: number, h: number, dir: V3, len = 0.6) {
  beam(P, [x + dir[0] * 0.02, h - len, z + dir[2] * 0.02], [x + dir[0] * len, h - 0.05, z + dir[2] * len], 'travessa');
  box(P, [x, h - 0.12, z], [0.02, 0.02, 0.02], 'preto', { item: 'mao-francesa', q: 1 });
}

/* ---------- Plantio ---------- */

/** Planta uma cultura num retângulo (grade pelo espaçamento), no máximo max plantas. */
function sow(P: P, crop: Crop, x0: number, x1: number, z0: number, z1: number, y: number, max = 48, climb?: number) {
  const info = cropInfo(crop);
  let e = info ? info.esp / 100 : 0.4;
  if (info?.forma === 'micro') e = 0.06;
  let nx = Math.max(1, Math.floor((x1 - x0) / e)), nz = Math.max(1, Math.floor((z1 - z0) / e));
  while (nx * nz > max) { if (nx >= nz) nx--; else nz--; }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / nx, z = z0 + ((j + 0.5) * (z1 - z0)) / nz;
    plant(P, [x, y, z], crop, jitter(i * 7 + j * 3), climb);
  }
}
/** Planta numa linha (para treliças). */
function sowLine(P: P, crop: Crop, a: V3, b: V3, climb?: number, max = 14) {
  const info = cropInfo(crop), e = info ? info.esp / 100 : 0.4;
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(1, Math.min(max, Math.floor(len / e)));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; plant(P, [a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t], crop, jitter(i), climb); }
}

/** Treliça sobre um canteiro (x0..x1 × z0..z1, ao longo de z), apoiada em y. Devolve a linha e a altura de subida. */
function trellis(P: P, kind: Trellis, x0: number, x1: number, z0: number, z1: number, y: number): { a: V3; b: V3; h: number } {
  const cx = (x0 + x1) / 2, len = z1 - z0;
  const wood = (a: V3, b: V3) => beam(P, a, b, 'ripa');
  if (kind === 'fio') {
    const h = 1.8, xb = x0 + 0.08;
    for (const z of [z0 + 0.05, z1 - 0.05]) box(P, [xb, y + h / 2 - 0.1, z], [0.05, h + 0.2, 0.05], 'madeira');
    box(P, [xb, y + h, (z0 + z1) / 2], [0.05, 0.05, len], 'madeira', { item: 'trelica', q: len });
    for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.2) wire(P, [xb, y, z], [xb, y + h, z], 'palha');
    return { a: [xb + 0.06, y, z0 + 0.1], b: [xb + 0.06, y, z1 - 0.1], h };
  }
  if (kind === 'arco') {
    const h = 1.9, r = (x1 - x0) / 2 + 0.1, n = 10;
    for (let z = z0 + 0.05; z <= z1 + 0.01; z += 0.3) for (let i = 0; i < n; i++) {
      const a0 = (Math.PI * i) / n, a1 = (Math.PI * (i + 1)) / n;
      wire(P, [cx - Math.cos(a0) * r, y + Math.sin(a0) * h, z], [cx - Math.cos(a1) * r, y + Math.sin(a1) * h, z], 'tela');
    }
    for (let i = 0; i <= n; i++) { const a = (Math.PI * i) / n; wire(P, [cx - Math.cos(a) * r, y + Math.sin(a) * h, z0 + 0.05], [cx - Math.cos(a) * r, y + Math.sin(a) * h, z1], 'tela'); }
    box(P, [cx, y, (z0 + z1) / 2], [0.01, 0.01, 0.01], 'tela', { item: 'trelica', q: len * 2 });
    return { a: [x0 + 0.08, y, z0 + 0.1], b: [x0 + 0.08, y, z1 - 0.1], h };
  }
  if (kind === 'inclinada') {
    const h = 1.5, xb = x0 + 0.05, xt = x1 - 0.1;
    for (const z of [z0 + 0.05, z1 - 0.05]) { wood([xb, y, z], [xt, y + h, z]); box(P, [xt, y + h / 2, z], [0.05, h, 0.05], 'madeira'); }
    for (let k = 0; k <= 6; k++) { const t = k / 6; wood([xb + (xt - xb) * t, y + h * t, z0 + 0.05], [xb + (xt - xb) * t, y + h * t, z1 - 0.05]); }
    box(P, [cx, y, (z0 + z1) / 2], [0.01, 0.01, 0.01], 'madeira', { item: 'trelica', q: len });
    return { a: [xb + 0.1, y, z0 + 0.1], b: [xb + 0.1, y, z1 - 0.1], h };
  }
  // Trama entre estacas (florida weave): estacas a cada 1,2 m e barbante a cada 20 cm.
  const h = 1.3, n = Math.max(2, Math.round(len / 1.2) + 1);
  for (let i = 0; i < n; i++) box(P, [cx, y + h / 2 - 0.1, z0 + 0.05 + (i * (len - 0.1)) / (n - 1)], [0.04, h + 0.2, 0.04], 'madeira');
  for (let yy = 0.25; yy <= h; yy += 0.2) for (const dx of [-0.07, 0.07]) wire(P, [cx + dx, y + yy, z0 + 0.05], [cx + dx, y + yy, z1 - 0.05], 'palha');
  box(P, [cx, y, (z0 + z1) / 2], [0.01, 0.01, 0.01], 'madeira', { item: 'trelica', q: len });
  return { a: [cx, y, z0 + 0.15], b: [cx, y, z1 - 0.15], h };
}

/** Canteiro elevado de tábuas com terra e plantas. */
function raisedBed(P: P, crop: Crop, x0: number, x1: number, z0: number, z1: number, h: number, trel: 'auto' | 'nenhuma' | Trellis, irrigation: boolean) {
  const w = x1 - x0, d = z1 - z0, t = 0.04;
  box(P, [(x0 + x1) / 2, h / 2, z0 + t / 2], [w, h, t], 'madeira', { item: 'tabua-canteiro', q: 2 * (w + d) * h });
  box(P, [(x0 + x1) / 2, h / 2, z1 - t / 2], [w, h, t], 'madeira');
  box(P, [x0 + t / 2, h / 2, (z0 + z1) / 2], [t, h, d - 2 * t], 'madeira');
  box(P, [x1 - t / 2, h / 2, (z0 + z1) / 2], [t, h, d - 2 * t], 'madeira');
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) box(P, [x + (x < 0 ? 0 : 0) + (x === x0 ? t : -t), h / 2 + 0.02, z + (z === z0 ? t : -t)], [0.06, h + 0.04, 0.06], 'madeira-escura');
  const ys = h - 0.04;
  box(P, [(x0 + x1) / 2, ys / 2, (z0 + z1) / 2], [w - 2 * t, ys, d - 2 * t], 'terra', { item: 'terra-vegetal', q: Math.round((w - 2 * t) * (d - 2 * t) * (ys - 0.03) * 100) / 100 });
  const ix0 = x0 + 0.1, ix1 = x1 - 0.1, iz0 = z0 + 0.1, iz1 = z1 - 0.1;
  if (irrigation) { P.push({ t: 'pipe', a: [(x0 + x1) / 2 - 0.12, ys + 0.01, iz0], b: [(x0 + x1) / 2 - 0.12, ys + 0.01, iz1] }); P.push({ t: 'pipe', a: [(x0 + x1) / 2 + 0.12, ys + 0.01, iz0], b: [(x0 + x1) / 2 + 0.12, ys + 0.01, iz1] }); }
  if (crop === 'nenhuma') return;
  const info = cropInfo(crop);
  const kind: Trellis | null = trel === 'nenhuma' ? null : trel === 'auto' ? info?.trelica?.[0] ?? null : info?.trelica?.includes(trel) || info?.forma === 'trepadeira' || info?.forma === 'tomate' ? trel : null;
  if (kind) {
    const line = trellis(P, kind, x0, x1, z0, z1, ys);
    sowLine(P, crop, line.a, line.b, line.h);
    // Companheiras do tomate: manjericão na frente e tagetes nas pontas (afastam pragas).
    if (info?.forma === 'tomate') {
      const fx = kind === 'florida' ? x1 - 0.22 : (x0 + x1) / 2 + 0.15;
      sowLine(P, 'manjericao', [fx, ys, iz0 + 0.15], [fx, ys, iz1 - 0.15]);
      plant(P, [x1 - 0.14, ys, iz0], 'tagetes'); plant(P, [x1 - 0.14, ys, iz1], 'tagetes');
    } else if (kind !== 'arco') sow(P, info?.forma === 'trepadeira' ? 'alface' : crop, (x0 + x1) / 2 + 0.05, ix1, iz0, iz1, ys, 10);
    return;
  }
  sow(P, crop, ix0, ix1, iz0, iz1, ys);
}

/* ---------- Horta em canteiros (referências: horta urbana 2,4 × 2,4 m, horta isométrica, quintal autossuficiente) ---------- */

function horta(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2;
  const beds = b.beds ?? [];
  const bw = Math.min(b.bedW ?? 1, b.w - 0.6), bh = b.bedH ?? 0.3, path = 0.5, m = 0.3;
  const back = b.gutters ? 0.45 : 0, front = (b.pots ?? 0) > 0 || b.tower ? 0.7 : 0;
  const n = beds.length;
  if (n) {
    const cols = Math.max(1, Math.min(n, Math.floor((b.w - 2 * m + path) / (bw + path))));
    const rowsZ = Math.ceil(n / cols);
    const zTop = -hd + m + back, zBot = hd - m - front;
    const L = Math.max(0.5, (zBot - zTop - (rowsZ - 1) * path) / rowsZ);
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), c = i % cols;
      const totalW = inRow * bw + (inRow - 1) * path;
      const x0 = -totalW / 2 + c * (bw + path), z0 = zTop + r * (L + path);
      raisedBed(P, beds[i], x0, x0 + bw, z0, z0 + L, bh, b.trellis ?? 'auto', b.irrigation);
    }
  }
  // Cerca no fundo com calhas de morango penduradas.
  if (b.gutters) {
    const z = -hd + 0.08, fh = 1.6;
    for (let x = -hw + 0.05; x <= hw; x += Math.max(0.6, (b.w - 0.1) / Math.round(b.w / 1.2))) box(P, [x, fh / 2, z - 0.03], [0.08, fh, 0.08], 'madeira-escura');
    quad(P, [[-hw, 0, z - 0.07], [hw, 0, z - 0.07], [hw, fh, z - 0.07], [-hw, fh, z - 0.07]], 'tabua');
    box(P, [0, fh / 2, z - 0.1], [0.01, 0.01, 0.01], 'madeira', { item: 'cerca', q: Math.round(b.w * fh * 10) / 10 });
    const gl = Math.min(b.w - 0.6, 2.4);
    for (const y of [0.7, 1.15]) {
      cyl(P, [0, y, z + 0.12], 0.06, gl, 'pvc', { axis: 'x', half: 'down', item: 'calha-morango', q: gl });
      cyl(P, [-gl / 2, y + 0.45, z + 0.08], 0.006, 0.9, 'metal'); cyl(P, [gl / 2, y + 0.45, z + 0.08], 0.006, 0.9, 'metal');
      const k = Math.max(2, Math.floor(gl / 0.25));
      for (let i = 0; i < k; i++) plant(P, [-gl / 2 + (i + 0.5) * (gl / k), y + 0.03, z + 0.12], 'morango', 0.9);
    }
  }
  // Frente: torre de ervas no meio e vasos grandes com pimentão e berinjela.
  if (front) {
    const z = hd - m - 0.3;
    if (b.tower) {
      const lv = [[0.32, 0.26], [0.26, 0.24], [0.2, 0.22], [0.15, 0.2]];
      let y = 0; const herbs: Crop[] = ['salsa', 'manjericao', 'cebolinha', 'hortela', 'oregano', 'coentro'];
      lv.forEach(([r, hh], i) => {
        cyl(P, [0, y + hh / 2, z], r, hh, 'branco', { r2: r * 0.85, item: i === 0 ? 'torre-ervas' : undefined, q: 1 });
        const k = i === lv.length - 1 ? 1 : 4;
        for (let j = 0; j < k; j++) { const a = (j / k) * Math.PI * 2 + i; plant(P, [Math.cos(a) * r * (k === 1 ? 0 : 0.8), y + hh, z + Math.sin(a) * r * (k === 1 ? 0 : 0.8)], herbs[(i * 2 + j) % herbs.length], 0.75); }
        y += hh * 0.85;
      });
    }
    const pots = b.pots ?? 0, span = Math.min(b.w - 1.2, pots * 0.6);
    for (let i = 0; i < pots; i++) {
      const left = i % 2 === 0, k = Math.floor(i / 2), per = Math.ceil(pots / 2);
      const x = (left ? -1 : 1) * (0.7 + (k * Math.max(0.5, span / 2 - 0.5)) / Math.max(1, per - 1 || 1));
      if (Math.abs(x) > hw - 0.2) continue;
      cyl(P, [x, 0.17, z], 0.2, 0.34, i % 3 === 1 ? 'azul' : 'vaso', { r2: 0.15, item: 'vaso-grande', q: 1 });
      plant(P, [x, 0.34, z], i % 2 === 0 ? 'pimentao' : 'berinjela', 0.9);
    }
  }
  // Composteira e barril de chuva fora do quadrado, como na planta da horta urbana.
  if (b.compost) compostBin(P, -hw - 0.55, hd - 0.45, 0.8, true);
  if (b.barrel) {
    const x = hw + 0.45, z = hd - 0.55;
    box(P, [x, 0.15, z], [0.6, 0.3, 0.6], 'concreto');
    cyl(P, [x, 0.3 + 0.45, z], 0.3, 0.9, 'barril', { item: 'barril-chuva', q: 1 });
    cyl(P, [x, 1.22, z], 0.31, 0.04, 'preto');
    cyl(P, [x + 0.2, 2.1, z - 0.1], 0.05, 1.7, 'metal');
    cyl(P, [x, 0.45, z + 0.31], 0.025, 0.08, 'latao', { axis: 'z' });
  }
}

function compostBin(P: P, x: number, z: number, s: number, lid = false) {
  for (let i = 0; i < 6; i++) {
    const y = 0.06 + i * (s / 6);
    box(P, [x, y, z - s / 2], [s, s / 9, 0.03], 'verde'); box(P, [x, y, z + s / 2], [s, s / 9, 0.03], 'verde');
    box(P, [x - s / 2, y, z], [0.03, s / 9, s], 'verde'); box(P, [x + s / 2, y, z], [0.03, s / 9, s], 'verde');
  }
  box(P, [x, s * 0.45, z], [s - 0.06, s * 0.9, s - 0.06], 'composto', { item: 'composteira', q: 1 });
  if (lid) box(P, [x, s + 0.04, z - s * 0.2], [s + 0.06, 0.04, s * 0.65], 'verde', { rot: [-0.35, 0, 0] });
  for (let i = 0; i < 6; i++) ball(P, [x - s / 3 + (i % 3) * (s / 3), s * 0.92, z - 0.1 + Math.floor(i / 3) * 0.2], [0.06, 0.03, 0.05], i % 2 ? 'grama' : 'palha');
}

/* ---------- Oficina com área coberta (referência: oficina de quintal 24 × 14 pés) ---------- */

function oficina(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2, h = b.h, cov = b.covered ?? 4, xs = -hw + cov;
  const sides = b.sides, cover = b.cover;
  const roofAt = gableX(P, -hw, hw, -hd, hd, h, b.ridge, cover, 0.45);
  // Área coberta: postes 15 × 15 sobre pilaretes de pedra, mãos-francesas e vigas nos beirais.
  const nx = Math.max(1, Math.round(cov / 2.2));
  for (let i = 0; i <= nx; i++) for (const z of [-hd, hd]) {
    const x = -hw + (i * cov) / nx;
    if (i === nx) continue;
    post(P, x, z, h, 'pedra');
    if (i > 0) brace(P, x, z, h, [-1, 0, 0]);
    brace(P, x, z, h, [1, 0, 0]);
    box(P, [x, h - 0.15, z], [0.17, 0.25, 0.17], 'preto', { item: 'chapa-ligacao', q: 1 });
  }
  for (const z of [-hd, hd]) beam(P, [-hw - 0.4, h, z], [hw + 0.4, h, z], 'viga');
  // Oficina fechada: paredes de tábua, porta dupla com vidro, janelas e janela alta (bandeira).
  const ws = hw - xs;
  for (const [x, z] of [[xs, -hd], [xs, hd], [hw, -hd], [hw, hd]]) post(P, x, z, h, 'placa');
  const dc = (xs + hw) / 2;
  const dW = Math.min(1.9, ws * 0.55), tall = h > 2.8;
  wall(P, 'x', hd, xs, hw, h, sides, [{ a: dc, w: dW, y0: 0, y1: tall ? 2.75 : 2.2 }]);
  door(P, 'x', hd, dc, dW, 2.2, { double: true, glass: true, open: 0.55 });
  if (tall) { box(P, [dc, 2.28, hd + 0.03], [dW + 0.1, 0.16, 0.08], 'madeira'); windowAt(P, 'x', hd, dc, dW, 2.36, 2.75, { grid: 4 }); }
  wall(P, 'x', -hd, xs, hw, h, sides, [{ a: dc, w: 1.4, y0: 1.2, y1: 2.1 }]);
  windowAt(P, 'x', -hd, dc, 1.4, 1.2, 2.1, { out: -1 });
  wall(P, 'z', hw, -hd, hd, h, sides, [{ a: 0, w: 1, y0: 1.1, y1: 2 }]);
  windowAt(P, 'z', hw, 0, 1, 1.1, 2, { out: 1 });
  wall(P, 'z', xs, -hd, hd, h, sides, [{ a: -hd * 0.4, w: 0.9, y0: 0, y1: 2.1 }]);
  door(P, 'z', xs, -hd * 0.4, 0.9, 2.1, { out: -1, open: 0.3 });
  const top = roofAt(0);
  gableEnd(P, 'z', hw, -hd, hd, h, top, sides);
  gableEnd(P, 'z', xs, -hd, hd, h, top, sides);
  // Interior da oficina: bancada no fundo com painel de ferramentas, prateleiras, armários vermelhos.
  const bl = Math.min(ws - 0.6, 3);
  box(P, [dc, 0.9, -hd + 0.4], [bl, 0.06, 0.65], 'madeira-clara', { item: 'bancada-oficina', q: bl });
  for (const dx of [-bl / 2 + 0.1, bl / 2 - 0.1]) box(P, [dc + dx, 0.45, -hd + 0.4], [0.08, 0.9, 0.6], 'madeira');
  box(P, [dc, 1.55, -hd + 0.09], [bl, 0.9, 0.02], 'madeira-clara', { item: 'painel-ferramentas', q: 1 });
  for (let i = 0; i < 9; i++) box(P, [dc - bl / 2 + 0.2 + i * (bl - 0.4) / 8, 1.5 + (i % 3) * 0.12, -hd + 0.12], [0.04, 0.3 - (i % 3) * 0.06, 0.03], i % 4 === 0 ? 'vermelho' : i % 3 === 0 ? 'amarelo' : 'metal');
  for (let k = 0; k < 4; k++) box(P, [hw - 0.25, 0.4 + k * 0.45, -hd * 0.3], [0.35, 0.03, Math.min(1.6, b.d * 0.4)], 'madeira-clara', { item: k === 0 ? 'prateleira' : undefined, q: Math.min(1.6, b.d * 0.4) * 4 });
  for (let k = 0; k < 7; k++) box(P, [hw - 0.25, 0.48 + Math.floor(k / 2) * 0.45, -hd * 0.3 - 0.5 + (k % 3) * 0.4], [0.25, 0.14, 0.25], k % 3 === 0 ? 'vermelho' : k % 2 ? 'azul' : 'amarelo');
  box(P, [hw - 0.35, 0.5, hd * 0.45], [0.5, 1, 0.6], 'vermelho');
  // Área coberta: mesa grande, cavaletes, serra e pilha de madeira.
  const tx = -hw + cov / 2;
  box(P, [tx, 0.92, 0], [Math.min(2.4, cov * 0.6), 0.07, 1], 'madeira-clara', { item: 'bancada-oficina', q: Math.min(2.4, cov * 0.6) });
  for (const dx of [-1, 1]) box(P, [tx + dx * Math.min(1, cov * 0.25), 0.45, 0], [0.1, 0.9, 0.9], 'madeira');
  box(P, [tx + 0.3, 1.05, 0.1], [0.4, 0.2, 0.3], 'amarelo'); box(P, [tx + 0.3, 1.2, 0.1], [0.06, 0.25, 0.06], 'preto');
  for (let i = 0; i < 8; i++) box(P, [-hw + 0.25, 0.1 + (i % 4) * 0.1, -hd * 0.5 + Math.floor(i / 4) * 0.25], [0.15, 0.08, Math.min(2.6, b.d * 0.6)], 'madeira-clara');
  for (let i = 0; i < 3; i++) box(P, [-hw + cov * (0.3 + i * 0.2), 0.3, hd - 0.4], [0.35, 0.6, 0.35], 'vaso');
  for (let i = 0; i < 3; i++) plant(P, [-hw + cov * (0.3 + i * 0.2), 0.6, hd - 0.4], 'folhagem', 0.7);
  for (let i = 0; i < b.lights; i++) light(P, [-hw + ((i + 0.5) * cov) / Math.max(1, b.lights), h + b.ridge * 0.3, 0]);
}

/* ---------- Celeiro com mezanino e galpão lateral (referência: celeiro de madeira 24 × 24 pés) ---------- */

function celeiro(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2, h = b.h, knee = 0.6, eave = h + knee, shed = b.shed ?? 0;
  const roofAt = gableZ(P, -hw, hw, -hd, hd, eave, b.ridge, b.cover, 0.45);
  const top = roofAt(0);
  // Pórticos: postes nos cantos e no meio, viga do mezanino e tesoura aparente na frente.
  const zs = [-hd, -hd / 3, hd / 3, hd];
  for (const z of zs) for (const x of [-hw, hw]) { post(P, x, z, eave, 'placa'); box(P, [x, h - 0.1, z], [0.2, 0.3, 0.2], 'preto', { item: 'chapa-ligacao', q: 1 }); }
  for (const x of [-hw, hw]) beam(P, [x, eave, -hd - 0.3], [x, eave, hd + 0.3], 'viga');
  for (const z of zs) {
    beam(P, [-hw, h, z], [hw, h, z], 'viga');
    brace(P, -hw, z, h, [1, 0, 0], 0.8); brace(P, hw, z, h, [-1, 0, 0], 0.8);
  }
  // Tesoura do oitão: pendural e escoras (detalhe da referência).
  for (const z of [hd + 0.02]) {
    beam(P, [-hw, eave, z], [hw, eave, z], 'tesoura');
    beam(P, [0, eave, z], [0, top - 0.1, z], 'tesoura');
    beam(P, [0, eave + 0.1, z], [-hw * 0.5, roofAt(-hw * 0.5) - 0.1, z], 'tesoura');
    beam(P, [0, eave + 0.1, z], [hw * 0.5, roofAt(hw * 0.5) - 0.1, z], 'tesoura');
  }
  // Mezanino na metade da frente, guarda-corpo e varanda.
  if (b.loft !== false) {
    const lz0 = 0, lz1 = hd;
    box(P, [0, h + 0.06, (lz0 + lz1) / 2], [b.w - 0.1, 0.12, lz1 - lz0], 'madeira-clara', { item: 'piso-mezanino', q: Math.round(b.w * (lz1 - lz0) * 10) / 10 });
    // Guarda-corpo só onde cabe sob o telhado (perto do beiral o telhado é mais baixo que o corrimão).
    const rx = Math.max(0.3, Math.min(hw, hw * (1 - (h + 1.15 - eave) / Math.max(0.1, b.ridge))));
    const rail = (z: number) => { beam(P, [-rx, h + 1, z], [rx, h + 1, z], 'ripa'); };
    rail(lz0); rail(hd + 0.02);
    box(P, [0, h + 0.5, lz0], [0.01, 0.01, 0.01], 'madeira', { item: 'guarda-corpo', q: Math.round(rx * 4 * 10) / 10 });
    for (let x = -rx + 0.15; x < rx; x += 0.35) { box(P, [x, h + 0.55, lz0], [0.04, 0.9, 0.04], 'madeira'); box(P, [x, h + 0.55, hd + 0.02], [0.04, 0.9, 0.04], 'preto'); }
    // Escada de madeira ao longo da lateral direita, subindo para o mezanino.
    const steps = Math.round(h / 0.19), run = 0.25, sx = hw - 0.55;
    for (let i = 0; i < steps; i++) box(P, [sx, (i + 1) * (h / steps) - 0.03, lz0 - 0.15 - (steps - i) * run], [0.9, 0.05, 0.28], 'madeira-clara', { item: i === 0 ? 'escada-madeira' : undefined, q: 1 });
    for (const dx of [-0.47, 0.47]) beam(P, [sx + dx, 0, lz0 - 0.15 - steps * run], [sx + dx, h, lz0 - 0.15], 'ripa');
    // Oitão da frente fechado com a janela do mezanino.
    const wt = Math.min(eave + 1.5, roofAt(0.75) - 0.12);
    quad(P, [[-hw, eave, hd], [-0.75, eave, hd], [-0.75, roofAt(-0.75), hd]], b.sides);
    quad(P, [[0.75, eave, hd], [hw, eave, hd], [0.75, roofAt(0.75), hd]], b.sides);
    quad(P, [[-0.75, wt, hd], [0.75, wt, hd], [0.75, roofAt(0.75), hd], [0, top, hd], [-0.75, roofAt(-0.75), hd]], b.sides);
    windowAt(P, 'x', hd, 0, 1.5, eave + 0.05, wt, { grid: 3 });
  } else gableEnd(P, 'x', hd, -hw, hw, eave, top, b.sides);
  gableEnd(P, 'x', -hd, -hw, hw, eave, top, b.sides);
  // Paredes de tábua: frente com o portão duplo do celeiro, fundos e laterais com janelas, joelho até o beiral.
  const dw = Math.min(3, b.w * 0.42), dh = Math.min(2.7, h - 0.2);
  wall(P, 'x', hd, -hw, hw, h, b.sides, [{ a: 0, w: dw, y0: 0, y1: dh }]);
  door(P, 'x', hd, 0, dw, dh, { double: true, open: 0.55, item: 'porta-celeiro' });
  wall(P, 'x', -hd, -hw, hw, eave, b.sides, [{ a: -hw * 0.45, w: 1, y0: 1.1, y1: 2 }, { a: hw * 0.45, w: 1, y0: 1.1, y1: 2 }]);
  for (const a of [-hw * 0.45, hw * 0.45]) windowAt(P, 'x', -hd, a, 1, 1.1, 2, { out: -1 });
  wall(P, 'z', -hw, -hd, hd, eave, b.sides, [{ a: -hd * 0.5, w: 1, y0: 1.1, y1: 2 }, { a: hd * 0.5, w: 1, y0: 1.1, y1: 2 }]);
  for (const a of [-hd * 0.5, hd * 0.5]) windowAt(P, 'z', -hw, a, 1, 1.1, 2, { out: -1 });
  const sideHoles = shed > 0.5 ? [{ a: hd * 0.6, w: 1.4, y0: 0, y1: 2.2 }] : [{ a: hd * 0.5, w: 1, y0: 1.1, y1: 2 }];
  wall(P, 'z', hw, -hd, hd, eave, b.sides, sideHoles);
  if (shed <= 0.5) windowAt(P, 'z', hw, hd * 0.5, 1, 1.1, 2);
  // Janelas de ventilação no telhado (lucarna).
  const lx = hw * 0.5, ly = roofAt(lx) - 0.05;
  box(P, [lx, ly + 0.35, -hd * 0.3], [0.9, 0.7, 2.2], 'madeira', { item: 'janela-madeira', q: 2 });
  quad(P, [[lx - 0.55, ly + 0.8, -hd * 0.3 - 1.2], [lx + 0.6, ly + 0.55, -hd * 0.3 - 1.2], [lx + 0.6, ly + 0.55, -hd * 0.3 + 1.2], [lx - 0.55, ly + 0.8, -hd * 0.3 + 1.2]], b.cover, 'cobertura');
  for (const dz of [-0.6, 0, 0.6]) windowAt(P, 'z', lx + 0.46, -hd * 0.3 + dz, 0.45, ly + 0.15, ly + 0.6, { grid: 1 });
  // Galpão lateral de uma água, com porta de correr e lenha empilhada.
  if (shed > 0.5) {
    const sx0 = hw, sx1 = hw + shed, sh = h - 0.2, sl = Math.max(2.1, sh - 0.9);
    for (const z of [-hd, hd]) { post(P, sx1, z, sl, 'placa', 0.12); }
    quad(P, [[sx0, eave - 0.1, -hd - 0.3], [sx0, eave - 0.1, hd + 0.3], [sx1 + 0.3, sl - 0.1, hd + 0.3], [sx1 + 0.3, sl - 0.1, -hd - 0.3]], b.cover, 'cobertura');
    for (let z = -hd; z <= hd + 0.01; z += 0.6) beam(P, [sx0, eave - 0.2, z], [sx1 + 0.25, sl - 0.2, z], 'tesoura');
    const yAt = (x: number) => eave - 0.1 - ((eave - sl) * (x - sx0)) / shed;
    wall(P, 'z', sx1, -hd, hd, sl, b.sides, [{ a: hd * 0.35, w: 1.2, y0: 0, y1: 2 }]);
    door(P, 'z', sx1, hd * 0.35, 1.2, 2, { out: 1, item: 'porta-madeira' });
    quad(P, [[sx0, 0, -hd], [sx1, 0, -hd], [sx1, sl, -hd], [sx0, yAt(sx0), -hd]], b.sides);
    quad(P, [[sx0, 0, hd], [sx0 + shed * 0.25, 0, hd], [sx0 + shed * 0.25, yAt(sx0 + shed * 0.25), hd], [sx0, yAt(sx0), hd]], b.sides);
    // Lenha empilhada e prateleiras abertas na frente.
    const wz0 = -hd + 0.2, wx = sx1 - 0.4;
    for (let r = 0; r < 6; r++) for (let k = 0; k < Math.floor((b.d * 0.45) / 0.16); k++) cyl(P, [wx - (r % 2) * 0.02, 0.1 + r * 0.15, wz0 + k * 0.16], 0.075, 0.5, 'lenha', { axis: 'x', item: r === 0 && k === 0 ? 'lenha' : undefined, q: Math.round(b.d * 0.45 * 0.9 * 0.5 * 10) / 10 });
    for (let k = 0; k < 3; k++) box(P, [sx0 + shed * 0.6, 0.6 + k * 0.5, hd - 0.25], [shed * 0.6, 0.03, 0.4], 'madeira-clara', { item: k === 0 ? 'prateleira' : undefined, q: shed * 0.6 * 3 });
    for (let k = 0; k < 5; k++) box(P, [sx0 + shed * 0.4 + k * 0.3, 0.72 + (k % 3) * 0.5, hd - 0.25], [0.22, 0.2, 0.25], k % 2 ? 'saco' : 'madeira-clara');
  }
  for (let i = 0; i < b.lights; i++) light(P, [-hw * 0.5 + (i * b.w * 0.5) / Math.max(1, b.lights - 1), h - 0.35, -hd * 0.5]);
  box(P, [-hw * 0.4, 0.45, -hd * 0.55], [1.6, 0.06, 0.8], 'madeira-clara', { item: 'bancada-oficina', q: 1.6 });
  for (const dx of [-0.7, 0.7]) box(P, [-hw * 0.4 + dx, 0.22, -hd * 0.55], [0.08, 0.44, 0.7], 'madeira');
}

/* ---------- Ateliê com estufa anexa (referências: oficina + estufa e casinha de jardim com estufa) ---------- */

function atelie(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2, h = b.h, gh = b.gh ?? 2.4;
  // O conjunto inteiro (ateliê + estufa) fica centrado no terreno: o ateliê à esquerda.
  const ox = -gh / 2, x0 = ox - hw, x1 = ox + hw;
  const roofAt = gableZ(P, x0, x1, -hd, hd, h, b.ridge, b.cover, 0.4);
  const top = roofAt(ox);
  for (const [x, z] of [[x0, -hd], [x1, -hd], [x0, hd], [x1, hd]]) post(P, x, z, h, 'placa', 0.1);
  // Rodapé de pedra (como na referência) e paredes de tábua.
  const stone: [V3, V3][] = [[[ox - b.w * 0.3, 0.3, hd + 0.06], [b.w * 0.35, 0.6, 0.12]], [[ox + b.w * 0.36, 0.3, hd + 0.06], [b.w * 0.25, 0.6, 0.12]], [[ox, 0.3, -hd - 0.06], [b.w + 0.1, 0.6, 0.12]], [[x0 - 0.06, 0.3, 0], [0.12, 0.6, b.d + 0.1]]];
  for (const [c, sz] of stone) box(P, c, sz, 'pedra');
  box(P, [x0, 0.01, hd], [0.01, 0.01, 0.01], 'pedra', { item: 'pedra-rodape', q: Math.round((b.w * 2 + b.d) * 0.6 * 10) / 10 });
  const dw = Math.min(2.2, b.w * 0.6);
  wall(P, 'x', hd + 0.01, x0, x1, h, b.sides, [{ a: ox, w: dw, y0: 0, y1: 2.15 }]);
  door(P, 'x', hd + 0.01, ox, dw, 2.15, { double: true, open: 0.85, item: 'porta-celeiro' });
  wall(P, 'x', -hd, x0, x1, h, b.sides, [{ a: ox, w: 1.2, y0: 1.2, y1: 2 }]);
  windowAt(P, 'x', -hd, ox, 1.2, 1.2, 2, { out: -1 });
  wall(P, 'z', x0, -hd, hd, h, b.sides, [{ a: 0, w: 1, y0: 1.2, y1: 2 }]);
  windowAt(P, 'z', x0, 0, 1, 1.2, 2, { out: -1 });
  wall(P, 'z', x1, -hd, hd, h, b.sides, [{ a: hd * 0.3, w: 0.9, y0: 0, y1: 2.05 }]);
  gableEnd(P, 'x', hd + 0.01, x0, x1, h, top, b.sides);
  gableEnd(P, 'x', -hd, x0, x1, h, top, b.sides);
  // Veneziana de ventilação no oitão e luminárias de parede.
  for (let i = 0; i < 5; i++) box(P, [ox, h + 0.25 + i * 0.09, hd + 0.05], [0.5 - i * 0.07, 0.05, 0.04], 'madeira-escura', { rot: [-0.4, 0, 0] });
  for (const dx of [-dw / 2 - 0.3, dw / 2 + 0.3]) { box(P, [ox + dx, 2.2, hd + 0.1], [0.12, 0.2, 0.1], 'preto'); P.push({ t: 'light', p: [ox + dx, 2.05, hd + 0.18] }); }
  // Interior: bancada com ferramentas.
  box(P, [ox, 0.9, -hd + 0.4], [b.w - 0.6, 0.06, 0.6], 'madeira-clara', { item: 'bancada-oficina', q: b.w - 0.6 });
  box(P, [ox, 1.5, -hd + 0.06], [b.w - 0.6, 0.8, 0.02], 'madeira-clara', { item: 'painel-ferramentas', q: 1 });
  for (let i = 0; i < 7; i++) box(P, [x0 + 0.5 + i * (b.w - 1) / 6, 1.45, -hd + 0.09], [0.04, 0.28, 0.03], i % 3 ? 'metal' : 'vermelho');
  // Estufa anexa de uma água: caixilhos pretos, vidro, porta de vidro e prateleiras com plantas.
  const g0 = x1, g1 = x1 + gh, low = Math.max(2, h - 0.6), hi = h + 0.15;
  const yAt = (x: number) => hi - ((hi - low) * (x - g0)) / gh;
  const mullion = (a: V3, c: V3) => { const len = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); box(P, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], c[0] !== a[0] && c[1] !== a[1] ? [len, 0.05, 0.05] : [Math.abs(c[0] - a[0]) || 0.05, Math.abs(c[1] - a[1]) || 0.05, Math.abs(c[2] - a[2]) || 0.05], 'preto', { rot: c[0] !== a[0] && c[1] !== a[1] ? [0, 0, Math.atan2(c[1] - a[1], c[0] - a[0])] : undefined, item: 'perfil-estufa', q: len }); };
  box(P, [g0 + gh / 2, 0.2, 0], [gh, 0.4, b.d], 'pedra');
  quad(P, [[g0, hi + 0.04, -hd - 0.1], [g0, hi + 0.04, hd + 0.1], [g1 + 0.1, low + 0.02, hd + 0.1], [g1 + 0.1, low + 0.02, -hd - 0.1]], 'vidro-8', 'cobertura');
  quad(P, [[g1, 0.4, -hd], [g1, 0.4, hd], [g1, low, hd], [g1, low, -hd]], 'vidro-8');
  quad(P, [[g0, 0.4, -hd], [g1, 0.4, -hd], [g1, low, -hd], [g0, yAt(g0), -hd]], 'vidro-8');
  quad(P, [[g0, 0.4, hd], [g0 + gh * 0.35, 0.4, hd], [g0 + gh * 0.35, yAt(g0 + gh * 0.35), hd], [g0, yAt(g0), hd]], 'vidro-8');
  quad(P, [[g0 + gh * 0.85, 0.4, hd], [g1, 0.4, hd], [g1, low, hd], [g0 + gh * 0.85, yAt(g0 + gh * 0.85), hd]], 'vidro-8');
  quad(P, [[g0 + gh * 0.35, 2.15, hd], [g0 + gh * 0.85, 2.15, hd], [g0 + gh * 0.85, yAt(g0 + gh * 0.85), hd], [g0 + gh * 0.35, yAt(g0 + gh * 0.35), hd]], 'vidro-8');
  door(P, 'x', hd, g0 + gh * 0.6, gh * 0.5, 2.15, { open: 0.7, mat: 'preto', item: 'porta-vidro' });
  const nz = Math.max(3, Math.round(b.d / 0.7));
  for (let i = 0; i <= nz; i++) { const z = -hd + (i * b.d) / nz; mullion([g1, 0.4, z], [g1, low, z]); mullion([g0, hi, z], [g1, low, z]); }
  for (const z of [-hd, hd]) mullion([g0, 1.2, z], [g1, 1.2, z]);
  mullion([g1, 1.2, -hd], [g1, 1.2, hd]);
  // Bancadas em degraus com vasos e o cultivo escolhido.
  for (let k = 0; k < 3; k++) box(P, [g1 - 0.3, 0.75 + k * 0.4, -hd * 0.1], [0.4, 0.04, b.d * 0.7], 'madeira-clara', { item: k === 0 ? 'prateleira' : undefined, q: b.d * 0.7 * 3 });
  const crop: Crop = b.crop === 'nenhuma' ? 'folhagem' : b.crop;
  for (let k = 0; k < 3; k++) for (let i = 0; i < Math.floor(b.d * 0.7 / 0.35); i++) {
    const z = -hd * 0.1 - b.d * 0.35 + 0.17 + i * 0.35;
    cyl(P, [g1 - 0.3, 0.84 + k * 0.4, z], 0.09, 0.14, 'vaso', { r2: 0.07 });
    plant(P, [g1 - 0.3, 0.9 + k * 0.4, z], k === 0 ? crop : k === 1 ? 'manjericao' : 'alface', 0.6);
  }
  if (b.rows > 0) sow(P, crop, g0 + 0.2, g0 + gh * 0.5, -hd + 0.2, hd - 1.2, 0.42, 6);
  // Mesa de jardinagem ao lado da porta, com regador e vasos de barro empilhados.
  box(P, [x0 - 0.9, 0.85, hd * 0.2], [0.7, 0.05, 1.4], 'madeira-clara', { item: 'bancada-oficina', q: 1.4 });
  for (const dz of [-0.6, 0.6]) box(P, [x0 - 0.9, 0.42, hd * 0.2 + dz], [0.6, 0.84, 0.06], 'madeira');
  cyl(P, [x0 - 0.9, 0.98, hd * 0.2 - 0.3], 0.1, 0.2, 'metal');
  for (let i = 0; i < 4; i++) cyl(P, [x0 - 0.5, 0.08 + i * 0.1, hd + 0.4], 0.14, 0.14, 'vaso', { r2: 0.1 });
}

/* ---------- Contêiner de cultivo: fazenda vertical com LED ou estufa com lateral de vidro ---------- */

function conteiner(b: BuildData, P: P) {
  const L = b.w >= 9 ? 12.19 : 6.06, W = 2.44, H = 2.59, hl = L / 2, hw = W / 2, base = 0.12;
  box(P, [0, base / 2, 0], [L + 0.2, base, W + 0.2], 'concreto');
  box(P, [0, base + 0.01, 0], [0.01, 0.01, 0.01], 'chapa', { item: 'conteiner', q: 1 });
  const y0 = base, y1 = base + H;
  // Cantoneiras (castelos) e vigas da estrutura.
  for (const x of [-hl, hl]) for (const z of [-hw, hw]) for (const y of [y0 + 0.08, y1 - 0.08]) box(P, [x - Math.sign(x) * 0.09, y, z - Math.sign(z) * 0.09], [0.18, 0.16, 0.18], 'preto');
  for (const z of [-hw, hw]) for (const y of [y0 + 0.08, y1 - 0.08]) box(P, [0, y, z - Math.sign(z) * 0.06], [L, 0.14, 0.1], 'chapa');
  for (const x of [-hl, hl]) for (const z of [-hw, hw]) box(P, [x - Math.sign(x) * 0.06, (y0 + y1) / 2, z - Math.sign(z) * 0.06], [0.12, H, 0.12], 'chapa');
  const glass = b.variant === 'estufa';
  // Lateral do fundo e teto sempre em chapa; a frente vira vidro na versão estufa.
  quad(P, [[-hl, y0, -hw], [hl, y0, -hw], [hl, y1, -hw], [-hl, y1, -hw]], 'chapa');
  if (glass) {
    quad(P, [[-hl, y1, -hw], [hl, y1, -hw], [hl, y1, 0], [-hl, y1, 0]], 'chapa', 'cobertura');
    quad(P, [[-hl, y1, 0], [hl, y1, 0], [hl, y1 + 0.4, hw], [-hl, y1 + 0.4, hw]], 'vidro-8', 'cobertura');
    quad(P, [[-hl + 0.12, y0 + 0.2, hw], [hl - 0.12, y0 + 0.2, hw], [hl - 0.12, y1 + 0.4, hw], [-hl + 0.12, y1 + 0.4, hw]], 'vidro-8');
    const n = Math.round(L / 0.9);
    for (let i = 0; i <= n; i++) { const x = -hl + 0.12 + (i * (L - 0.24)) / n; box(P, [x, (y0 + y1 + 0.4) / 2, hw], [0.05, H + 0.4, 0.05], 'preto', { item: 'perfil-estufa', q: H + 0.4 }); box(P, [x, y1 + 0.2, hw / 2], [0.05, 0.05, Math.hypot(hw, 0.4)], 'preto', { rot: [-Math.atan2(0.4, hw), 0, 0] }); }
    box(P, [0, y0 + 1.05, hw], [L - 0.24, 0.05, 0.05], 'preto', { item: 'perfil-estufa', q: L });
    box(P, [0, y0 + 0.2, hw], [L - 0.24, 0.08, 0.08], 'preto');
    box(P, [0, y1 / 2, 0], [0.01, 0.01, 0.01], 'chapa', { item: 'adapt-conteiner', q: Math.round(L * H * 10) / 10 });
    // Porta de vidro na ponta e canteiros com tomates, folhas e ervas lá dentro.
    for (let k = 0; k < 2; k++) {
      const z = -hw + 0.45 + k * 0.85;
      box(P, [0.3, y0 + 0.25, z], [L - 1.6, 0.5, 0.6], 'madeira', { item: 'tabua-canteiro', q: (L - 1.6) * 0.5 * 2 });
      box(P, [0.3, y0 + 0.47, z], [L - 1.7, 0.04, 0.52], 'terra');
      const crops: Crop[] = k === 0 ? ['tomate', 'pepino'] : [b.crop === 'nenhuma' ? 'alface' : b.crop, 'manjericao'];
      sow(P, crops[0], -hl + 0.8, 0.3, z - 0.2, z + 0.2, y0 + 0.5, 8);
      sow(P, crops[1], 0.3, hl - 0.8, z - 0.2, z + 0.2, y0 + 0.5, 8);
    }
  } else {
    quad(P, [[-hl, y1, -hw], [hl, y1, -hw], [hl, y1, hw], [-hl, y1, hw]], 'chapa', 'cobertura');
    quad(P, [[-hl, y0, hw], [hl, y0, hw], [hl, y1, hw], [-hl, y1, hw]], 'chapa');
    // Fazenda vertical: duas estantes com níveis, LED rosa, corredor e painel de controle no fundo.
    const lv = b.shelves ?? 4, top = H - 0.35, step = (top - 0.25) / lv;
    for (const z of [-hw + 0.45, hw - 0.45]) {
      for (let k = 0; k < lv; k++) {
        const y = y0 + 0.25 + k * step;
        box(P, [0.2, y, z], [L - 1.4, 0.04, 0.6], 'branco', { item: 'estante-cultivo', q: L - 1.4 });
        box(P, [0.2, y + 0.05, z], [L - 1.45, 0.08, 0.55], 'branco');
        box(P, [0.2, y + step - 0.05, z], [L - 1.45, 0.025, 0.08], 'led', { item: 'led-cultivo', q: Math.ceil((L - 1.4) / 1.2) });
        sow(P, b.crop === 'nenhuma' ? 'alface' : b.crop, -hl + 0.8, hl - 0.4, z - 0.22, z + 0.22, y + 0.1, 30);
      }
      for (let x = -hl + 0.65; x <= hl - 0.25; x += (L - 0.9) / 4) box(P, [x, y0 + top / 2, z + Math.sign(z) * 0.3], [0.05, top, 0.05], 'metal');
    }
    box(P, [hl - 0.12, y0 + 1.4, 0], [0.12, 0.7, 0.5], 'branco', { item: 'controle-clima', q: 1 });
    box(P, [hl - 0.19, y0 + 1.62, 0], [0.02, 0.18, 0.28], 'tela-led');
    box(P, [hl - 0.25, y0 + 0.35, 0], [0.4, 0.6, 0.5], 'branco', { item: 'hidroponia', q: 1 });
    box(P, [0, y0 + 0.01, 0], [L - 0.3, 0.02, 0.7], 'metal');
    box(P, [0, y1 / 2, 0], [0.01, 0.01, 0.01], 'chapa', { item: 'adapt-conteiner', q: Math.round(L * H * 0.5 * 10) / 10 });
    for (let i = 0; i < Math.round(L / 1.5); i++) box(P, [-hl + 0.8 + i * 1.5, y1 - 0.06, 0], [0.9, 0.04, 0.12], 'led');
  }
  // Portas da ponta abertas (com barras de trava) e lanternas na entrada.
  for (const s of [-1, 1]) {
    // Folha aberta a 90°, encostada para fora a partir da dobradiça no canto.
    const cz = s * (hw + 0.05), cx = -hl - hw / 2;
    box(P, [cx, (y0 + y1) / 2, cz], [hw, H - 0.05, 0.06], 'chapa');
    for (const k of [-0.3, 0.2]) cyl(P, [cx + k, (y0 + y1) / 2, cz + s * 0.05], 0.02, H - 0.2, 'metal');
  }
  quad(P, [[hl, y0, -hw], [hl, y0, hw], [hl, y1, hw], [hl, y1, -hw]], 'chapa');
  for (const z of [-0.6, 0.6]) { cyl(P, [-hl - 0.9, 0.2, z], 0.1, 0.3, 'preto'); P.push({ t: 'light', p: [-hl - 0.9, 0.28, z] }); }
  box(P, [-hl - 1.2, 0.05, 0], [0.9, 0.1, 1.4], 'pedra');
}

/* ---------- Captação de chuva com tanques IBC (referência: 2 × 1.000 L em abrigo de madeira) ---------- */

function cisterna(b: BuildData, P: P) {
  const n = b.tanks ?? 2, stacks = Math.ceil(n / 2);
  const tw = 1.2, td = 1.0, th = 1.16, gap = 0.15;
  const W = Math.max(b.w, stacks * (tw + gap) + 0.3), D = Math.max(b.d, td + 0.3), hw = W / 2, hd = D / 2;
  const H = Math.max(b.h, (n > 1 ? 2 : 1) * (th + 0.15) + 0.4);
  box(P, [0, 0.1, 0], [W, 0.2, D], 'concreto', { item: 'sapata', q: 4 });
  // Abrigo de madeira: postes, travessas, prateleira do segundo nível e telhado de uma água.
  for (const x of [-hw, hw]) for (const z of [-hd, hd]) beam(P, [x, 0.2, z], [x, z < 0 ? H : H - b.ridge, z], 'pilar');
  for (const z of [-hd, hd]) beam(P, [-hw, 0.2 + th + 0.15, z], [hw, 0.2 + th + 0.15, z], 'viga');
  for (const x of [-hw, hw]) { beam(P, [x, 0.2 + th + 0.15, -hd], [x, 0.2 + th + 0.15, hd], 'viga'); beam(P, [x, H, -hd], [x, H - b.ridge, hd], 'viga'); }
  shedRoof(P, -hw, hw, -hd, hd, H, H - b.ridge, b.cover, 0.2);
  for (let k = 0; k < 4; k++) beam(P, [-hw, 0.6 + k * 0.5, -hd], [hw, 0.6 + k * 0.5, -hd], 'ripa');
  // Tanques: corpo translúcido, gaiola de arame, palete e registro.
  let k = 0;
  for (let s = 0; s < stacks; s++) for (let lv = 0; lv < 2 && k < n; lv++, k++) {
    const x = -hw + 0.15 + tw / 2 + s * (tw + gap), y = 0.2 + lv * (th + 0.15);
    box(P, [x, y + 0.07, 0], [tw, 0.14, td], 'madeira-clara');
    box(P, [x, y + 0.14 + (th - 0.14) / 2, 0], [tw - 0.04, th - 0.16, td - 0.04], 'tanque', { item: 'ibc', q: 1 });
    box(P, [x, y + 0.14 + (th - 0.14) * 0.35, 0], [tw - 0.08, (th - 0.16) * 0.7, td - 0.08], 'agua');
    for (let i = 0; i <= 5; i++) { const xx = x - tw / 2 + (i * tw) / 5; wire(P, [xx, y + 0.14, td / 2], [xx, y + th, td / 2], 'metal'); wire(P, [xx, y + th, -td / 2], [xx, y + th, td / 2], 'metal'); }
    for (let i = 0; i <= 3; i++) { const yy = y + 0.14 + (i * (th - 0.14)) / 3; wire(P, [x - tw / 2, yy, td / 2], [x + tw / 2, yy, td / 2], 'metal'); }
    cyl(P, [x, y + th + 0.03, 0], 0.08, 0.06, 'preto');
    cyl(P, [x, y + 0.24, td / 2 + 0.06], 0.04, 0.12, 'azul', { axis: 'z', item: 'registro', q: 1 });
    if (lv === 1) cyl(P, [x + tw / 2 - 0.1, y - 0.07, td / 2 + 0.1], 0.03, th * 0.4, 'pvc', { item: 'ladrao', q: 1 });
  }
  // Calha da casa → filtro → tanques → tubulação de PVC no chão → registro de latão → mangueira.
  const px = -hw - 0.35;
  cyl(P, [px, 2.2, -hd + 0.2], 0.05, 1.6, 'metal');
  cyl(P, [px - 0.4, 3.0, -hd + 0.2], 0.08, 0.8, 'metal', { axis: 'x' });
  cyl(P, [px, 1.35, -hd + 0.2], 0.09, 0.22, 'preto', { item: 'filtro-calha', q: 1 });
  cyl(P, [px, 0.85, -hd + 0.2], 0.05, 0.8, 'pvc', { item: 'tubo-pvc', q: W + 2 });
  const inX = -hw + 0.5;
  cyl(P, [(px + inX) / 2, 0.2 + (n > 1 ? 2 : 1) * (th + 0.15) - 0.05, -hd + 0.2], 0.05, inX - px, 'pvc', { axis: 'x' });
  cyl(P, [px, 0.2 + (n > 1 ? 2 : 1) * (th + 0.15) / 2 + 0.6, -hd + 0.2], 0.05, 0.01, 'pvc');
  cyl(P, [0, 0.27, hd + 0.18], 0.05, W + 0.5, 'pvc', { axis: 'x' });
  cyl(P, [hw + 0.25, 0.27, hd + 0.18], 0.05, 0.1, 'latao', { axis: 'x', item: 'registro', q: 1 });
  cyl(P, [hw + 0.4, 0.27, hd + 0.18], 0.035, 0.12, 'verde', { axis: 'x', item: 'engate', q: 1 });
  for (let i = 0; i < 8; i++) { const a = i * 0.8; cyl(P, [hw + 0.6 + Math.cos(a) * 0.18, 0.04, hd + 0.4 + Math.sin(a) * 0.18], 0.018, 0.12, 'verde', { axis: 'x' }); }
  box(P, [hw + 0.6, 0.02, hd + 0.4], [0.5, 0.03, 0.5], 'grama');
}

/* ---------- Galinheiro com casinha elevada, ninhos, rampa e cercado de tela ---------- */

function galinheiro(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2, hens = b.hens ?? 6;
  // Casinha: 0,3 m² por ave (mínimo 1,2 × 1,0 m), sobre pés de 0,6 m.
  const area = Math.max(1.2, hens * 0.3), cw = Math.min(b.w * 0.45, Math.max(1.2, Math.sqrt(area * 1.3))), cd = Math.min(b.d - 0.2, area / cw + 0.2);
  const cx0 = -hw, cx1 = -hw + cw, cz0 = -cd / 2, cz1 = cd / 2, fl = 0.6, ch = Math.max(1.1, b.h - 0.5);
  for (const [x, z] of [[cx0, cz0], [cx1, cz0], [cx0, cz1], [cx1, cz1]]) { beam(P, [x, 0, z], [x, fl + ch, z], 'pilar'); box(P, [x, -0.15, z], [0.25, 0.3, 0.25], 'concreto', { item: 'pilar-concreto', q: 1 }); }
  box(P, [(cx0 + cx1) / 2, fl, 0], [cw, 0.06, cd], 'madeira-clara', { item: 'piso-madeira', q: Math.round(cw * cd * 10) / 10 });
  const roofAt = gableX(P, cx0, cx1, cz0, cz1, fl + ch, b.ridge * 0.8, b.cover, 0.2, 0.5);
  wall(P, 'x', cz1, cx0, cx1, ch, b.sides, [{ a: cx1 - 0.3, w: 0.35, y0: 0, y1: 0.45 }, { a: cx0 + cw * 0.35, w: 0.45, y0: 0.45, y1: 0.85 }], fl);
  windowAt(P, 'x', cz1, cx0 + cw * 0.35, 0.45, fl + 0.45, fl + 0.85, { grid: 1 });
  wall(P, 'x', cz0, cx0, cx1, ch, b.sides, [], fl);
  wall(P, 'z', cx0, cz0, cz1, ch, b.sides, [], fl);
  wall(P, 'z', cx1, cz0, cz1, ch, b.sides, [{ a: 0, w: 0.5, y0: 0.7, y1: 1.0 }], fl);
  gableEnd(P, 'z', cx0, cz0, cz1, fl + ch, roofAt(0), b.sides);
  gableEnd(P, 'z', cx1, cz0, cz1, fl + ch, roofAt(0), b.sides);
  // Caixa de ninhos saliente na lateral, com tampa.
  const nests = Math.max(1, Math.ceil(hens / 4));
  box(P, [cx0 - 0.22, fl + 0.3, 0], [0.42, 0.5, Math.min(cd - 0.1, nests * 0.35)], 'madeira', { item: 'ninho', q: nests });
  box(P, [cx0 - 0.24, fl + 0.6, 0], [0.5, 0.04, Math.min(cd - 0.1, nests * 0.35) + 0.06], 'madeira-escura', { rot: [0, 0, -0.35] });
  // Rampa com ripas até a porta.
  const rl = Math.hypot(0.9, fl);
  box(P, [cx1 - 0.3, fl / 2, cz1 + 0.45], [0.3, 0.03, rl], 'madeira-clara', { rot: [Math.atan2(fl, 0.9), 0, 0], item: 'rampa', q: 1 });
  for (let i = 1; i < 6; i++) box(P, [cx1 - 0.3, (fl * i) / 6 + 0.025, cz1 + 0.9 - (0.9 * i) / 6], [0.3, 0.02, 0.025], 'madeira');
  // Poleiros lá dentro (com raio-X).
  for (let k = 0; k < 2; k++) box(P, [(cx0 + cx1) / 2, fl + 0.35 + k * 0.25, -cd / 4 + k * 0.15], [cw - 0.1, 0.04, 0.04], 'madeira', { item: 'poleiro', q: cw });
  // Cercado: montantes de madeira e tela de arame nas laterais e no teto.
  const rx0 = cx1, rx1 = hw, rh = Math.max(1.6, b.h);
  for (const x of [rx0 + 0.02, (rx0 + rx1) / 2, rx1]) for (const z of [-hd, hd]) beam(P, [x, 0, z], [x, rh, z], 'pilar');
  for (const z of [-hd, hd]) beam(P, [rx0, rh, z], [rx1, rh, z], 'viga');
  beam(P, [rx1, rh, -hd], [rx1, rh, hd], 'viga');
  wall(P, 'x', hd, rx0, rx1, rh, 'tela', [{ a: rx1 - 0.6, w: 0.8, y0: 0, y1: 1.8 }]);
  wall(P, 'x', -hd, rx0, rx1, rh, 'tela');
  wall(P, 'z', rx1, -hd, hd, rh, 'tela');
  quad(P, [[rx0, rh, -hd], [rx1, rh, -hd], [rx1, rh, hd], [rx0, rh, hd]], 'tela', 'cobertura');
  if (cz0 > -hd + 0.05) wall(P, 'z', rx0, -hd, cz0, rh, 'tela');
  if (cz1 < hd - 0.05) wall(P, 'z', rx0, cz1, hd, rh, 'tela');
  // Comedouro, bebedouro e as galinhas.
  cyl(P, [rx1 - 0.4, 0.2, -hd + 0.4], 0.16, 0.4, 'metal', { item: 'comedouro', q: 1 });
  cyl(P, [rx1 - 0.9, 0.15, -hd + 0.35], 0.14, 0.3, 'vermelho');
  for (let i = 0; i < hens; i++) {
    const x = rx0 + 0.4 + ((i * 0.61) % 1) * (rx1 - rx0 - 0.8), z = -hd + 0.35 + ((i * 0.37) % 1) * (b.d - 0.7), a = i * 1.7;
    const m: Mat = i % 3 === 0 ? 'galinha' : 'galinha2';
    ball(P, [x, 0.2, z], [0.15, 0.13, 0.11], m);
    ball(P, [x + Math.cos(a) * 0.12, 0.33, z + Math.sin(a) * 0.12], [0.06, 0.07, 0.06], m);
    ball(P, [x + Math.cos(a) * 0.15, 0.39, z + Math.sin(a) * 0.15], [0.02, 0.03, 0.03], 'vermelho');
    cyl(P, [x, 0.06, z], 0.012, 0.12, 'amarelo');
  }
  for (let i = 0; i < 4; i++) ball(P, [cx0 - 0.15 + i * 0.05, fl + 0.12, -0.05 + (i % 2) * 0.08], [0.025, 0.033, 0.025], 'branco');
  for (let i = 0; i < b.lights; i++) light(P, [(cx0 + cx1) / 2, fl + ch - 0.15, 0]);
}

/* ---------- Composteira em baias (fresco → curtindo → pronto) ---------- */

function composteira(b: BuildData, P: P) {
  const n = b.bins ?? 3, W = b.w, D = b.d, H = Math.max(0.8, Math.min(1.4, b.h)), hw = W / 2, hd = D / 2, bw = W / n;
  for (let i = 0; i <= n; i++) {
    const x = -hw + i * bw;
    for (let k = 0; k < 7; k++) box(P, [x, 0.08 + (k * H) / 7, 0], [0.04, H / 9, D], 'madeira', { item: k === 0 ? 'ripa' : undefined, q: D * H });
    for (const z of [-hd, hd]) box(P, [x, H / 2, z], [0.08, H + 0.05, 0.08], 'madeira-escura');
  }
  for (let k = 0; k < 7; k++) box(P, [0, 0.08 + (k * H) / 7, -hd], [W, H / 9, 0.04], 'madeira', { item: k === 0 ? 'ripa' : undefined, q: W * H });
  // Frente com tábuas removíveis: mais baixas para mostrar as camadas.
  for (let i = 0; i < n; i++) {
    const x = -hw + (i + 0.5) * bw, fill = [0.75, 0.6, 0.45, 0.65, 0.5][i % 5];
    for (let k = 0; k < Math.max(2, Math.round(7 * (0.5 - i * 0.08))); k++) box(P, [x, 0.08 + (k * H) / 7, hd], [bw - 0.06, H / 9, 0.04], 'madeira');
    const mat: Mat = i === 0 ? 'palha' : i === n - 1 ? 'terra' : 'composto';
    box(P, [x, (H * fill) / 2, 0], [bw - 0.1, H * fill, D - 0.1], mat, { item: i === 0 ? 'composteira' : undefined, q: 0 });
    if (i === 0) for (let k = 0; k < 10; k++) ball(P, [x - bw / 3 + (k % 4) * (bw / 5), H * fill + 0.02, -hd / 2 + Math.floor(k / 4) * 0.2], [0.07, 0.03, 0.05], k % 3 ? 'grama' : 'vermelho');
  }
  // Tampas articuladas e um forcado encostado.
  for (let i = 0; i < n; i++) box(P, [-hw + (i + 0.5) * bw, H + 0.12, -hd + 0.2], [bw - 0.04, 0.03, D * 0.45], 'madeira-clara', { rot: [-0.9, 0, 0] });
  box(P, [hw + 0.15, 0.7, hd - 0.1], [0.04, 1.4, 0.04], 'madeira-clara', { rot: [0, 0, 0.2] });
  for (let i = 0; i < 4; i++) box(P, [hw + 0.04 + i * 0.03, 0.08, hd - 0.1], [0.01, 0.2, 0.01], 'metal');
}

/* ---------- Lenheiro aberto, de uma água, com lenha empilhada ---------- */

function lenheiro(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2, h = b.h, low = h - b.ridge;
  for (const x of [-hw, 0, hw].filter((_, i) => i !== 1 || b.w > 2.4)) { post(P, x, -hd, h, 'placa', 0.1); post(P, x, hd, low, 'placa', 0.1); }
  for (const z of [-hd, hd]) beam(P, [-hw, z < 0 ? h : low, z], [hw, z < 0 ? h : low, z], 'viga');
  shedRoof(P, -hw, hw, -hd, hd, h, low, b.cover, 0.3);
  // Fundo e laterais em ripas espaçadas (deixam o vento secar a lenha).
  for (let k = 0; k < 8; k++) { const y = 0.25 + k * ((h - 0.4) / 8); box(P, [0, y, -hd - 0.03], [b.w, 0.1, 0.025], 'madeira', { item: k === 0 ? 'ripa' : undefined, q: b.w * h * 0.6 }); for (const x of [-hw - 0.03, hw + 0.03]) box(P, [x, y * (low / h), 0], [0.025, 0.1, b.d], 'madeira'); }
  // Piso elevado de paletes e lenha.
  box(P, [0, 0.07, 0], [b.w - 0.1, 0.12, b.d - 0.1], 'madeira-clara');
  const rows = Math.floor((low - 0.4) / 0.15), cols = Math.floor((b.w - 0.2) / 0.16);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = -hw + 0.18 + c * 0.16 + (r % 2) * 0.08;
    if (x > hw - 0.1) continue;
    cyl(P, [x, 0.2 + r * 0.14, 0], 0.07 + ((c * 7 + r) % 3) * 0.006, b.d * 0.8, 'lenha', { axis: 'z', item: r === 0 && c === 0 ? 'lenha' : undefined, q: Math.round(b.w * b.d * 0.8 * (low - 0.4) * 0.7 * 10) / 10 });
  }
  // Cepo com machado na frente.
  cyl(P, [hw * 0.4, 0.25, hd + 0.9], 0.25, 0.5, 'lenha', { item: 'cepo-machado', q: 1 });
  box(P, [hw * 0.4 + 0.05, 0.75, hd + 0.9], [0.04, 0.6, 0.04], 'madeira-clara', { rot: [0, 0, -0.5] });
  box(P, [hw * 0.4 - 0.06, 0.52, hd + 0.9], [0.14, 0.08, 0.02], 'metal', { rot: [0, 0, -0.5] });
  for (let i = 0; i < 6; i++) cyl(P, [hw * 0.4 + 0.5 + (i % 3) * 0.15, 0.06 + Math.floor(i / 3) * 0.1, hd + 0.8 + (i % 2) * 0.1], 0.05, 0.35, 'lenha', { axis: 'x' });
}

/* ---------- Adega de raízes semienterrada (arco de pedra, monte de terra com grama) ---------- */

function adega(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2, h = b.h;
  // Monte de terra em meia cúpula alongada, coberto de grama (fica oculto no raio-X).
  cyl(P, [0, 0, -0.2], hw + 0.9, b.d + 0.6, 'grama', { axis: 'z', half: 'up', seg: 24, wall: true, item: 'aterro-terra', q: Math.round((Math.PI * (hw + 0.9) ** 2 / 2) * b.d * 0.6 * 10) / 10 });
  // Fachada de pedra com arco, porta de madeira e respiro.
  const fz = hd + 0.1;
  box(P, [0, (h + 0.3) / 2, fz], [b.w + 0.8, h + 0.3, 0.35], 'pedra', { wall: true });
  cyl(P, [0, h - 0.1, fz + 0.02], 0.75, 0.4, 'pedra', { axis: 'z', half: 'up', seg: 16 });
  for (let i = 0; i < 9; i++) { const a = (Math.PI * i) / 8; box(P, [Math.cos(a) * 0.78, h - 0.1 + Math.sin(a) * 0.78, fz + 0.2], [0.18, 0.12, 0.08], 'pedra', { rot: [0, 0, a - Math.PI / 2] }); }
  box(P, [0, (h - 0.15) / 2, fz + 0.2], [1.1, h - 0.15, 0.06], 'madeira-escura', { item: 'porta-madeira', q: 1 });
  for (const y of [0.4, h * 0.5, h - 0.4]) box(P, [0, y, fz + 0.24], [1.0, 0.08, 0.02], 'madeira');
  cyl(P, [0.15, h * 0.5, fz + 0.27], 0.04, 0.03, 'metal', { axis: 'z' });
  cyl(P, [hw * 0.5, hw + 1.1, -hd * 0.4], 0.07, 1, 'metal');
  cyl(P, [hw * 0.5, hw + 1.62, -hd * 0.4], 0.1, 0.06, 'preto');
  // Degraus descendo e muretas laterais da entrada.
  for (let i = 0; i < 3; i++) box(P, [0, -0.08 - i * 0.12 + 0.12, fz + 0.5 + i * 0.3], [1.4, 0.08, 0.3], 'pedra');
  for (const x of [-0.95, 0.95]) box(P, [x, 0.3, fz + 0.8], [0.3, 0.6, 1.1], 'pedra');
  // Interior (visível com raio-X): prateleiras com potes de conserva, sacos e caixas de raízes.
  const shelves = Math.max(2, Math.floor((b.d - 1) / 1.2));
  for (const x of [-hw + 0.3, hw - 0.3]) for (let k = 0; k < 4; k++) {
    box(P, [x, 0.35 + k * 0.42, -0.2], [0.4, 0.03, b.d - 1], 'madeira-clara', { item: k === 0 ? 'prateleira' : undefined, q: (b.d - 1) * 8 });
    for (let j = 0; j < shelves * 4; j++) {
      const z = -0.2 - (b.d - 1) / 2 + 0.15 + (j * (b.d - 1.3)) / (shelves * 4);
      cyl(P, [x, 0.45 + k * 0.42, z], 0.05, 0.16, 'pote', { item: k === 0 && j === 0 && x < 0 ? 'potes-conserva' : undefined, q: shelves * 4 * 8 });
      cyl(P, [x, 0.535 + k * 0.42, z], 0.052, 0.015, ['vermelho', 'amarelo', 'verde', 'branco'][(j + k) % 4] as Mat);
    }
  }
  for (let i = 0; i < 4; i++) box(P, [-0.3 + (i % 2) * 0.6, 0.2, -hd + 0.6 + Math.floor(i / 2) * 0.5], [0.45, 0.4, 0.4], i % 2 ? 'saco' : 'madeira-clara');
  for (let i = 0; i < 6; i++) ball(P, [-0.42 + (i % 3) * 0.12, 0.43, -hd + 0.55 + Math.floor(i / 3) * 0.1], [0.05, 0.05, 0.05], i % 2 ? 'vaso' : 'amarelo');
  for (let i = 0; i < b.lights; i++) light(P, [0, h - 0.3, -0.5]);
}

/* ---------- Depósito de ferramentas (casinha com porta aberta e painel organizador) ---------- */

function deposito(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2, h = b.h;
  box(P, [0, 0.08, 0], [b.w, 0.16, b.d], 'madeira-clara', { item: 'piso-madeira', q: Math.round(b.w * b.d * 10) / 10 });
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) beam(P, [x, 0.16, z], [x, 0.16 + h, z], 'pilar');
  const roofAt = gableZ(P, -hw, hw, -hd, hd, 0.16 + h, b.ridge, b.cover, 0.2, 0.4);
  const dw = Math.min(0.95, b.w * 0.6);
  wall(P, 'x', hd, -hw, hw, h, b.sides, [{ a: 0, w: dw, y0: 0, y1: Math.min(1.95, h - 0.05) }], 0.16);
  wall(P, 'x', -hd, -hw, hw, h, b.sides, [], 0.16);
  wall(P, 'z', -hw, -hd, hd, h, b.sides, [{ a: 0, w: 0.5, y0: 0.9, y1: 1.5 }], 0.16);
  windowAt(P, 'z', -hw, 0, 0.5, 1.06, 1.66, { out: -1 });
  wall(P, 'z', hw, -hd, hd, h, b.sides, [], 0.16);
  gableEnd(P, 'x', hd, -hw, hw, 0.16 + h, roofAt(0), b.sides);
  gableEnd(P, 'x', -hd, -hw, hw, 0.16 + h, roofAt(0), b.sides);
  // Porta aberta com janelinha, floreira e ferramentas penduradas por dentro.
  const dh = Math.min(1.95, h - 0.05), dx = dw / 2 + 0.03, zc = hd + dw / 2 + 0.02;
  box(P, [dx, 0.16 + dh / 2, zc], [0.05, dh, dw], 'branco', { item: 'porta-madeira', q: 1 });
  quad(P, [[dx + 0.03, 0.16 + dh * 0.62, zc - dw / 2 + 0.12], [dx + 0.03, 0.16 + dh * 0.62, zc + dw / 2 - 0.12], [dx + 0.03, 0.16 + dh - 0.12, zc + dw / 2 - 0.12], [dx + 0.03, 0.16 + dh - 0.12, zc - dw / 2 + 0.12]], 'vidro-8');
  box(P, [dx + 0.1, 0.16 + dh * 0.5, zc], [0.16, 0.12, dw * 0.6], 'vermelho');
  for (let i = 0; i < 3; i++) plant(P, [dx + 0.12, 0.16 + dh * 0.5 + 0.06, zc - 0.15 + i * 0.15], 'flores', 0.5);
  for (let i = 0; i < 4; i++) { box(P, [dx - 0.06, 0.16 + dh * 0.32, zc - 0.3 + i * 0.2], [0.03, 0.5, 0.03], 'madeira-clara'); box(P, [dx - 0.06, 0.16 + dh * 0.12, zc - 0.3 + i * 0.2], [0.03, 0.18, 0.12], 'preto'); }
  box(P, [0, 0.16 + 1.2, -hd + 0.06], [b.w - 0.2, 1, 0.02], 'madeira-clara', { item: 'painel-ferramentas', q: 1 });
  for (let i = 0; i < 6; i++) { box(P, [-hw + 0.25 + i * (b.w - 0.5) / 5, 0.16 + 1.15, -hd + 0.1], [0.03, 0.9, 0.03], 'madeira-clara'); box(P, [-hw + 0.25 + i * (b.w - 0.5) / 5, 0.16 + 0.75, -hd + 0.1], [0.1, 0.16, 0.03], i % 2 ? 'metal' : 'vermelho'); }
  box(P, [0, 0.16 + h - 0.35, -hd + 0.2], [b.w - 0.2, 0.03, 0.3], 'madeira-clara', { item: 'prateleira', q: b.w - 0.2 });
  for (let i = 0; i < 4; i++) box(P, [-hw + 0.3 + i * 0.3, 0.16 + h - 0.25, -hd + 0.2], [0.18, 0.18, 0.2], i % 2 ? 'vermelho' : 'metal');
  // Cortador de grama e soprador.
  box(P, [-hw + 0.35, 0.16 + 0.2, hd - 0.4], [0.45, 0.2, 0.55], 'laranja');
  box(P, [-hw + 0.35, 0.16 + 0.32, hd - 0.4], [0.35, 0.08, 0.4], 'preto');
  for (const [dx, dz] of [[-0.2, -0.22], [0.2, -0.22], [-0.2, 0.22], [0.2, 0.22]]) cyl(P, [-hw + 0.35 + dx, 0.16 + 0.08, hd - 0.4 + dz], 0.08, 0.05, 'preto', { axis: 'x' });
  box(P, [hw - 0.3, 0.16 + 0.2, hd - 0.35], [0.3, 0.35, 0.4], 'vermelho');
  for (let i = 0; i < b.lights; i++) box(P, [0, 0.16 + h - 0.08, 0], [0.6, 0.04, 0.08], 'led');
}

/* ---------- Cabana principal (telhado verde, fachada de vidro, chaminé e placas solares) ---------- */

function cabana(b: BuildData, P: P) {
  const hw = b.w / 2, hd = b.d / 2, h = b.h;
  box(P, [0, 0.2, 0], [b.w + 1, 0.4, b.d + 1.6], 'madeira-clara', { item: 'piso-madeira', q: Math.round((b.w + 1) * (b.d + 1.6) * 10) / 10 });
  for (const [x, z] of [[-hw - 0.4, -hd - 0.7], [hw + 0.4, -hd - 0.7], [-hw - 0.4, hd + 0.7], [hw + 0.4, hd + 0.7]]) box(P, [x, 0.1, z], [0.25, 0.4, 0.25], 'concreto', { item: 'pilar-concreto', q: 1 });
  const y0 = 0.4;
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) beam(P, [x, y0, z], [x, y0 + h, z], 'pilar');
  const roofAt = gableZ(P, -hw, hw, -hd, hd, y0 + h, b.ridge, b.cover, 0.5);
  const top = roofAt(0);
  // Fachada da frente toda em vidro (oitão), com porta.
  quad(P, [[-hw, y0, hd], [hw, y0, hd], [hw, y0 + h, hd], [0, top, hd], [-hw, y0 + h, hd]], 'vidro-8');
  for (const x of [-hw * 0.5, 0, hw * 0.5]) box(P, [x, (y0 + roofAt(x)) / 2, hd + 0.03], [0.08, roofAt(x) - y0, 0.08], 'madeira-escura', { item: 'perfil-estufa', q: roofAt(x) - y0 });
  box(P, [0, y0 + h, hd + 0.03], [b.w, 0.08, 0.08], 'madeira-escura');
  box(P, [0, y0 + 2.1, hd + 0.03], [b.w, 0.06, 0.06], 'madeira-escura', { item: 'porta-vidro', q: 1 });
  wall(P, 'x', -hd, -hw, hw, h, b.sides, [{ a: -hw * 0.4, w: 1.2, y0: 1, y1: 2.1 }], y0);
  windowAt(P, 'x', -hd, -hw * 0.4, 1.2, y0 + 1, y0 + 2.1, { out: -1 });
  gableEnd(P, 'x', -hd, -hw, hw, y0 + h, top, b.sides);
  wall(P, 'z', -hw, -hd, hd, h, b.sides, [{ a: 0, w: 1.4, y0: 0.9, y1: 2.1 }], y0);
  windowAt(P, 'z', -hw, 0, 1.4, y0 + 0.9, y0 + 2.1, { out: -1, grid: 3 });
  wall(P, 'z', hw, -hd, hd, h, b.sides, [{ a: -hd * 0.3, w: 1, y0: 0.9, y1: 2.1 }], y0);
  windowAt(P, 'z', hw, -hd * 0.3, 1, y0 + 0.9, y0 + 2.1);
  // Chaminé de pedra com fogão a lenha.
  const cx = -hw * 0.55, cz = -hd * 0.4, chTop = roofAt(cx) + 0.9;
  box(P, [cx, (y0 + chTop) / 2, cz], [0.45, chTop - y0, 0.45], 'pedra', { item: 'chamine', q: 1 });
  box(P, [cx, chTop + 0.05, cz], [0.55, 0.1, 0.55], 'concreto');
  // Placas solares na água da direita do telhado.
  const n = b.panels;
  if (n > 0) {
    const ang = Math.atan2(b.ridge, hw), per = Math.max(1, Math.floor((b.d - 0.4) / 1.15)), c = Math.cos(ang), pl = 2.0;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / per), col = i % per;
      const x = 0.3 + (pl / 2) * c + row * (pl + 0.05) * c;
      if (x + (pl / 2) * c > hw) break;
      const y = roofAt(x) + 0.12, z = -hd + 0.4 + (col + 0.5) * ((b.d - 0.8) / per);
      P.push({ t: 'solar', p: [x, y, z], rx: 0, ry: 0, rz: -ang, w: pl, h: 1.1 });
    }
  }
  // Varanda com mesa, cadeiras, lenha e plantas.
  box(P, [hw * 0.4, y0 + 0.75, hd + 0.8], [0.9, 0.05, 0.6], 'madeira');
  for (const dx of [-0.6, 0.6]) box(P, [hw * 0.4 + dx, y0 + 0.45, hd + 0.8], [0.45, 0.05, 0.45], 'madeira-escura');
  for (let i = 0; i < 2; i++) { cyl(P, [-hw + 0.3 + i * 0.4, y0 + 0.2, hd + 0.4], 0.18, 0.4, 'vaso', { r2: 0.13 }); plant(P, [-hw + 0.3 + i * 0.4, y0 + 0.4, hd + 0.4], 'folhagem', 0.8); }
  // Interior: sofá, mesa e cama (com raio-X).
  box(P, [hw * 0.3, y0 + 0.25, hd * 0.3], [1.8, 0.45, 0.8], 'saco');
  box(P, [-hw * 0.3, y0 + 0.3, -hd * 0.55], [1.5, 0.45, 2], 'branco');
  for (let i = 0; i < b.lights; i++) light(P, [-hw * 0.4 + i * (b.w * 0.4) / Math.max(1, b.lights - 1), y0 + h - 0.3, 0]);
}

/** Monta as peças da estrutura nova (o piso já foi colocado). */
export function kindParts(b: BuildData, P: P): void {
  switch (b.kind) {
    case 'horta': return horta(b, P);
    case 'oficina': return oficina(b, P);
    case 'celeiro': return celeiro(b, P);
    case 'atelie': return atelie(b, P);
    case 'conteiner': return conteiner(b, P);
    case 'cisterna': return cisterna(b, P);
    case 'galinheiro': return galinheiro(b, P);
    case 'composteira': return composteira(b, P);
    case 'lenheiro': return lenheiro(b, P);
    case 'adega': return adega(b, P);
    case 'deposito': return deposito(b, P);
    case 'cabana': return cabana(b, P);
  }
}

/** Resumo para o estúdio e para a IA (capacidade, plantas, colheita). */
export function kindSummary(b: BuildData, parts: Part[]): string[] {
  const out: string[] = [];
  if (b.kind === 'cisterna') {
    const L = (b.tanks ?? 2) * 1000;
    out.push(`${L.toLocaleString('pt-BR')} L armazenados`);
    // 1 mm de chuva em 1 m² de telhado = 1 litro (com 80% de aproveitamento).
    out.push(`Enche com ${Math.ceil(L / (40 * 0.8))} mm de chuva num telhado de 40 m²`);
  }
  if (b.kind === 'galinheiro') out.push(`${b.hens} aves · ≈ ${Math.round((b.hens ?? 6) * 0.8 * 7)} ovos por semana`);
  if (b.kind === 'conteiner') out.push(b.variant === 'estufa' ? 'Lateral de vidro voltada para o sol' : `${b.shelves} níveis de cultivo por estante`);
  const plants = parts.filter((p): p is Extract<Part, { t: 'plant' }> => p.t === 'plant');
  if (plants.length && (b.kind === 'horta' || b.kind === 'conteiner')) {
    const by = new Map<string, number>();
    for (const p of plants) by.set(p.crop, (by.get(p.crop) ?? 0) + 1);
    const first = [...by.keys()].map((k) => cropInfo(k)).filter(Boolean).sort((a, c) => a!.ciclo[0] - c!.ciclo[0])[0];
    if (first) out.push(`Primeira colheita: ${first.nome.toLowerCase()} em ~${first.ciclo[0]} dias`);
  }
  return out;
}

export const kindHasCrops = (k: BuildKind) => k === 'horta' || k === 'atelie' || k === 'conteiner' || k === 'estufa' || k === 'pergolado' || k === 'cobertura' || k === 'tenda' || k === 'galpao';
export { CROP_INFO };
