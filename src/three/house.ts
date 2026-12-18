import * as THREE from 'three';
import { MAT, coffeeTable, furniture, pendant, plant, rug } from './furniture';
import { floorTex, ribTex, shingleTex, soilTex, tileTex } from './textures';

/**
 * Casa a partir da planta baixa, em camadas que podem ser separadas (vista explodida):
 * terreno › fundação (laje com armadura) › pavimento (pisos, paredes, portas, janelas, móveis)
 * › estrutura do telhado (forro e tesouras) › telhado › instalações (água, gás, elétrica, clima).
 * Coordenadas em metros, já centradas: x da planta → x, y da planta → z.
 */
export type HRoom = { id: string; x: number; y: number; w: number; d: number; name: string; floor: string; zone: string; outdoor: boolean };
export type HWall = { x0: number; y0: number; x1: number; y1: number; z0: number; z1: number; color: string; glass?: boolean; pane?: boolean };
export type HCut = { o: 'h' | 'v'; c: number; a: number; b: number; t: number; kind: string; side: number };
export type HFurn = { id: string; icon: string; x0: number; y0: number; x1: number; y1: number };
export type HPin = { id: string; x: number; y: number; cat: string; on: boolean; label: string; color: string };
export type RoofKind = 'nenhum' | 'laje' | 'duas-aguas' | 'quatro-aguas' | 'uma-agua';
export type RoofMat = 'ceramica' | 'shingle' | 'metalica' | 'concreto';
export type HouseSpec = {
  rooms: HRoom[]; walls: HWall[]; cuts: HCut[]; furniture: HFurn[]; pins: HPin[];
  H: number; roof: RoofKind; roofMat: RoofMat; skylight?: boolean;
  terrain: 'gramado' | 'bloco'; garden: boolean; decor: boolean;
};
export type Anchor = { id: string; kind: 'room' | 'pin'; label: string; sub?: string; color: string; obj: THREE.Object3D };
export type HouseBuild = { group: THREE.Group; lamps: { pos: THREE.Vector3; mesh: THREE.Mesh; color: string; on: boolean }[]; anchors: Anchor[]; bounds: { x0: number; z0: number; x1: number; z1: number } };

/** Deslocamento de cada camada na vista explodida (metros quando t = 1). */
export const EXPLODE: Record<string, number> = { terreno: 0, fundacao: 0, pavimento: 1.6, estrutura: 3.6, telhado: 5.6, instalacoes: 7.6, zonas: 1.6 };
export const UTIL = {
  agua: { label: 'Água', color: '#3BA7FF' },
  quente: { label: 'Água quente', color: '#FF5A4E' },
  gas: { label: 'Gás', color: '#FFB020' },
  eletrica: { label: 'Elétrica', color: '#FFD84A' },
  clima: { label: 'Clima', color: '#5BE3E3' },
} as const;
export type UtilKind = keyof typeof UTIL;

const tag = (o: THREE.Object3D, kind: string) => { o.traverse((x) => { if (!x.userData.kind) x.userData.kind = kind; }); return o; };
const unitBox = new THREE.BoxGeometry(1, 1, 1);
function boxMesh(m: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, shadow = true) {
  const o = new THREE.Mesh(unitBox, m);
  o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  o.scale.set(Math.max(0.001, x1 - x0), Math.max(0.001, y1 - y0), Math.max(0.001, z1 - z0));
  o.castShadow = shadow; o.receiveShadow = true;
  return o;
}
function layer(name: string) { const g = new THREE.Group(); g.name = name; g.userData.layer = name; g.userData.explode = EXPLODE[name] ?? 0; return g; }

/** Polígono plano → malha com UV em metros (u ao longo da primeira aresta, v subindo). */
function poly(pts: THREE.Vector3[], m: THREE.Material) {
  const n = new THREE.Vector3().crossVectors(pts[1].clone().sub(pts[0]), pts[2].clone().sub(pts[0])).normalize();
  const u = pts[1].clone().sub(pts[0]).normalize();
  const v = new THREE.Vector3().crossVectors(n, u).normalize();
  const pos: number[] = [], uv: number[] = [];
  for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(p.x, p.y, p.z); const q = p.clone().sub(pts[0]); uv.push(q.dot(u), q.dot(v)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true;
  return o;
}

const floorMats = new Map<string, THREE.Material>();
function floorMat(kind: string, tint: string) {
  const k = kind + tint;
  let m = floorMats.get(k);
  if (!m) {
    const tex = ['madeira', 'porcelanato', 'piso', 'marmore', 'carpete', 'cimento', 'grama', 'agua', 'concreto', 'deck'].includes(kind) ? floorTex(kind) : null;
    m = new THREE.MeshStandardMaterial({ map: tex ?? undefined, color: tex ? '#FFFFFF' : tint, roughness: kind === 'marmore' || kind === 'porcelanato' ? 0.35 : 0.8 });
    floorMats.set(k, m);
  }
  return m;
}
function texturedBox(m: THREE.MeshStandardMaterial, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  // Caixa com UV em metros no topo (o mapa repete a cada 1 m).
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0), uv.getY(i) * (z1 - z0));
  const o = new THREE.Mesh(g, m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  o.receiveShadow = true;
  return o;
}

/** Retângulos que cobrem a área dos cômodos internos (para o telhado). */
function coverRects(rooms: HRoom[]) {
  const inside = rooms.filter((r) => !r.outdoor);
  if (!inside.length) return [];
  const xs = [...new Set(inside.flatMap((r) => [r.x, r.x + r.w].map((v) => +v.toFixed(2))))].sort((a, b) => a - b);
  const ys = [...new Set(inside.flatMap((r) => [r.y, r.y + r.d].map((v) => +v.toFixed(2))))].sort((a, b) => a - b);
  const cov = (i: number, j: number) => { const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2; return inside.some((r) => cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.d); };
  const used = new Set<string>();
  const out: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    if (!cov(i, j) || used.has(i + ',' + j)) continue;
    let i1 = i; while (i1 + 1 < xs.length - 1 && cov(i1 + 1, j) && !used.has(i1 + 1 + ',' + j)) i1++;
    let j1 = j;
    const rowOk = (jj: number) => { for (let k = i; k <= i1; k++) if (!cov(k, jj) || used.has(k + ',' + jj)) return false; return true; };
    while (j1 + 1 < ys.length - 1 && rowOk(j1 + 1)) j1++;
    for (let jj = j; jj <= j1; jj++) for (let k = i; k <= i1; k++) used.add(k + ',' + jj);
    out.push({ x0: xs[i], y0: ys[j], x1: xs[i1 + 1], y1: ys[j1 + 1] });
  }
  // Os maiores primeiro (o principal define a cumeeira); descarta fiapos.
  return out.filter((r) => (r.x1 - r.x0) > 0.5 && (r.y1 - r.y0) > 0.5).sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
}

function roofMaterial(m: RoofMat) {
  if (m === 'ceramica') { const t = tileTex(); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, side: THREE.DoubleSide }); }
  if (m === 'shingle') { const t = shingleTex(); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }); }
  if (m === 'metalica') { const t = ribTex().clone(); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ color: '#5A6068', metalness: 0.6, roughness: 0.4, bumpMap: t, bumpScale: 2, side: THREE.DoubleSide }); }
  return new THREE.MeshStandardMaterial({ color: '#D9D7D2', roughness: 0.9, side: THREE.DoubleSide });
}

/** Telhado sobre um retângulo: devolve as águas (telhado) e as tesouras (estrutura). */
function roofOn(r: { x0: number; y0: number; x1: number; y1: number }, kind: RoofKind, H: number, mat: THREE.Material, wallMat: THREE.Material, roofG: THREE.Group, structG: THREE.Group, skylight: boolean) {
  const o = 0.45, base = H + 0.12;
  const X0 = r.x0 - o, X1 = r.x1 + o, Z0 = r.y0 - o, Z1 = r.y1 + o;
  const W = X1 - X0, D = Z1 - Z0;
  const wood = MAT.madeira(), fascia = MAT.preto();
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  if (kind === 'laje') {
    const slab = boxMesh(MAT.branco(), r.x0 - 0.12, H, r.y0 - 0.12, r.x1 + 0.12, H + 0.18, r.y1 + 0.12);
    structG.add(tag(slab, 'roof'));
    const p = 0.12, ph = 0.55;
    const white = MAT.branco();
    roofG.add(tag(boxMesh(white, r.x0 - 0.12, H + 0.18, r.y0 - 0.12, r.x1 + 0.12, H + 0.18 + ph, r.y0 - 0.12 + p), 'roof'));
    roofG.add(tag(boxMesh(white, r.x0 - 0.12, H + 0.18, r.y1 + 0.12 - p, r.x1 + 0.12, H + 0.18 + ph, r.y1 + 0.12), 'roof'));
    roofG.add(tag(boxMesh(white, r.x0 - 0.12, H + 0.18, r.y0 - 0.12, r.x0 - 0.12 + p, H + 0.18 + ph, r.y1 + 0.12), 'roof'));
    roofG.add(tag(boxMesh(white, r.x1 + 0.12 - p, H + 0.18, r.y0 - 0.12, r.x1 + 0.12, H + 0.18 + ph, r.y1 + 0.12), 'roof'));
    roofG.add(tag(boxMesh(mat, r.x0, H + 0.18, r.y0, r.x1, H + 0.2, r.y1, false), 'roof'));
    // rufo escuro na borda (como nas casas modernas)
    {
      const y0 = H + 0.18 + ph, y1 = y0 + 0.04, e = 0.14, q = p + 0.04;
      for (const [a0, b0, a1, b1] of [[r.x0 - e, r.y0 - e, r.x1 + e, r.y0 - e + q], [r.x0 - e, r.y1 + e - q, r.x1 + e, r.y1 + e], [r.x0 - e, r.y0 - e, r.x0 - e + q, r.y1 + e], [r.x1 + e - q, r.y0 - e, r.x1 + e, r.y1 + e]])
        roofG.add(tag(boxMesh(MAT.preto(), a0, y0, b0, a1, y1, b1, false), 'roof'));
    }
    if (skylight) {
      // claraboia em pirâmide de vidro
      const s = Math.min(3.2, (r.x1 - r.x0) * 0.35, (r.y1 - r.y0) * 0.35), cx = (r.x0 + r.x1) / 2, cz = (r.y0 + r.y1) / 2, y = H + 0.2, h = s * 0.55;
      const gl = MAT.vidro(), top = V(cx, y + h, cz);
      const c = [V(cx - s, y, cz - s), V(cx + s, y, cz - s), V(cx + s, y, cz + s), V(cx - s, y, cz + s)];
      for (let i = 0; i < 4; i++) roofG.add(tag(poly([c[i], c[(i + 1) % 4], top], gl), 'glass'));
      const frame = new THREE.CylinderGeometry(0.025, 0.025, 1, 6);
      const beam = (a: THREE.Vector3, b: THREE.Vector3) => { const m = new THREE.Mesh(frame, MAT.preto()); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); roofG.add(tag(m, 'roof')); };
      for (let i = 0; i < 4; i++) { beam(c[i], top); beam(c[i], c[(i + 1) % 4]); for (let k = 1; k < 3; k++) beam(c[i].clone().lerp(c[(i + 1) % 4], k / 3), top); }
    }
    return;
  }
  const alongX = W >= D;
  const span = alongX ? D : W, len = alongX ? W : D;
  const pitch = kind === 'uma-agua' ? 0.18 : 0.32;
  const rise = kind === 'uma-agua' ? span * pitch : (span / 2) * pitch;
  // Helpers em coordenadas (s = ao longo da cumeeira, t = através), convertidas para x/z.
  const P = (s: number, y: number, t: number) => alongX ? V(X0 + s, y, Z0 + t) : V(X0 + t, y, Z0 + s);
  // forro
  structG.add(tag(boxMesh(MAT.branco(), r.x0, H, r.y0, r.x1, H + 0.06, r.y1), 'roof'));
  if (kind === 'duas-aguas') {
    roofG.add(tag(poly([P(0, base, 0), P(len, base, 0), P(len, base + rise, span / 2), P(0, base + rise, span / 2)], mat), 'roof'));
    roofG.add(tag(poly([P(len, base, span), P(0, base, span), P(0, base + rise, span / 2), P(len, base + rise, span / 2)], mat), 'roof'));
    for (const s of [o, len - o]) roofG.add(tag(poly([P(s, H, o), P(s, H, span - o), P(s, base + rise - o * pitch, span / 2)], wallMat), 'wall'));
  } else if (kind === 'quatro-aguas') {
    const h2 = span / 2, rs = Math.min(h2, len / 2);
    const a = P(rs, base + rise, h2), b = P(len - rs, base + rise, h2);
    roofG.add(tag(poly([P(0, base, 0), P(len, base, 0), b, a], mat), 'roof'));
    roofG.add(tag(poly([P(len, base, span), P(0, base, span), a, b], mat), 'roof'));
    roofG.add(tag(poly([P(0, base, span), P(0, base, 0), a], mat), 'roof'));
    roofG.add(tag(poly([P(len, base, 0), P(len, base, span), b], mat), 'roof'));
  } else {
    // uma água: sobe de t = 0 até t = span
    roofG.add(tag(poly([P(0, base, 0), P(len, base, 0), P(len, base + rise, span), P(0, base + rise, span)], mat), 'roof'));
    for (const s of [o, len - o]) roofG.add(tag(poly([P(s, H, o), P(s, H, span - o), P(s, base + rise - o * pitch, span - o)], wallMat), 'wall'));
    roofG.add(tag(poly([P(o, H, span - o), P(len - o, H, span - o), P(len - o, base + rise - o * pitch, span - o), P(o, base + rise - o * pitch, span - o)], wallMat), 'wall'));
  }
  // testeira (borda escura dos beirais)
  const fy = base - 0.08;
  roofG.add(tag(boxMesh(fascia, X0 - 0.02, fy, Z0 - 0.02, X1 + 0.02, base + 0.02, Z0 + 0.03, false), 'roof'));
  roofG.add(tag(boxMesh(fascia, X0 - 0.02, fy, Z1 - 0.03, X1 + 0.02, base + 0.02, Z1 + 0.02, false), 'roof'));
  // tesouras de madeira a cada 0,8 m
  const n = Math.max(2, Math.floor((len - o * 2) / 0.8));
  const stick = (a: THREE.Vector3, b: THREE.Vector3, s = 0.06) => {
    const m = new THREE.Mesh(unitBox, wood);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.set(s, a.distanceTo(b), s);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.castShadow = true; structG.add(tag(m, 'roof'));
  };
  for (let i = 0; i <= n; i++) {
    const s = o + ((len - o * 2) * i) / n;
    let top = rise;
    if (kind === 'quatro-aguas') top = Math.min(rise, Math.min(s, len - s) * pitch * 0.999 + 0.0001, rise);
    const y0 = H + 0.06, y1 = base + top - 0.1;
    if (kind === 'uma-agua') { stick(P(s, y0, o), P(s, y0, span - o)); stick(P(s, y0 + 0.02, o), P(s, y1, span - o)); stick(P(s, y0, span - o), P(s, y1, span - o)); continue; }
    stick(P(s, y0, o), P(s, y0, span - o));
    stick(P(s, y0, o), P(s, y1, span / 2)); stick(P(s, y0, span - o), P(s, y1, span / 2));
    if (y1 - y0 > 0.2) { stick(P(s, y0, span / 2), P(s, y1, span / 2)); stick(P(s, y0, span / 4 + o / 2), P(s, (y0 + y1) / 2, span / 2)); stick(P(s, y0, (3 * span) / 4 - o / 2), P(s, (y0 + y1) / 2, span / 2)); }
  }
  if (kind === 'duas-aguas') stick(P(o, base + rise - 0.1, span / 2), P(len - o, base + rise - 0.1, span / 2), 0.08);
  if (kind === 'quatro-aguas') { const rs = Math.min(span / 2, len / 2); if (len - 2 * rs > 0.2) stick(P(rs + 0.1, base + rise - 0.12, span / 2), P(len - rs - 0.1, base + rise - 0.12, span / 2), 0.08); }
}

/** Tubo reto entre dois pontos. */
function pipe(g: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, m: THREE.Material, r = 0.028) {
  const len = a.distanceTo(b); if (len < 0.01) return;
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), m);
  o.position.copy(a).add(b).multiplyScalar(0.5); o.scale.y = len;
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.add(tag(o, 'pipe'));
}

export function buildHouse(h: HouseSpec): HouseBuild {
  const group = new THREE.Group(); group.name = 'casa';
  const L = { terreno: layer('terreno'), fundacao: layer('fundacao'), pavimento: layer('pavimento'), estrutura: layer('estrutura'), telhado: layer('telhado'), instalacoes: layer('instalacoes'), zonas: layer('zonas') };
  Object.values(L).forEach((g) => group.add(g));
  const lamps: HouseBuild['lamps'] = [];
  const anchors: Anchor[] = [];
  const H = h.H;
  const all = h.rooms;
  const bx0 = Math.min(...all.map((r) => r.x)), bz0 = Math.min(...all.map((r) => r.y)), bx1 = Math.max(...all.map((r) => r.x + r.w)), bz1 = Math.max(...all.map((r) => r.y + r.d));

  /* ---- terreno ---- */
  const m = 3.5;
  if (h.terrain === 'bloco') {
    const top = texturedBox(new THREE.MeshStandardMaterial({ map: floorTex('grama'), roughness: 1 }), bx0 - m, -0.32, bz0 - m, bx1 + m, -0.3, bz1 + m);
    L.terreno.add(tag(top, 'site'));
    const soil = soilTex();
    const depth = 1.3;
    const side = (a: THREE.Vector3, b: THREE.Vector3) => {
      const len = a.distanceTo(b);
      const g = new THREE.PlaneGeometry(len, depth);
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 1.3, uv.getY(i));
      const mm = new THREE.MeshStandardMaterial({ map: soil, roughness: 1 });
      const o = new THREE.Mesh(g, mm);
      o.position.copy(a).add(b).multiplyScalar(0.5); o.position.y = -0.31 - depth / 2;
      o.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
      L.terreno.add(tag(o, 'site'));
    };
    const c = [new THREE.Vector3(bx0 - m, 0, bz1 + m), new THREE.Vector3(bx1 + m, 0, bz1 + m), new THREE.Vector3(bx1 + m, 0, bz0 - m), new THREE.Vector3(bx0 - m, 0, bz0 - m)];
    for (let i = 0; i < 4; i++) side(c[i], c[(i + 1) % 4]);
    L.terreno.add(tag(boxMesh(new THREE.MeshStandardMaterial({ color: '#3E2E20' }), bx0 - m, -0.31 - depth, bz0 - m, bx1 + m, -0.31 - depth + 0.01, bz1 + m, false), 'site'));
  }

  /* ---- fundação: laje de concreto com armadura ---- */
  const conc = new THREE.MeshStandardMaterial({ map: floorTex('concreto'), color: '#D3D0CA', roughness: 0.95 });
  L.fundacao.add(tag(texturedBox(conc, bx0 - 0.15, -0.3, bz0 - 0.15, bx1 + 0.15, -0.02, bz1 + 0.15), 'slab'));
  {
    const steel = new THREE.MeshStandardMaterial({ color: '#7A6A5A', metalness: 0.6, roughness: 0.5 });
    const rods: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    for (let x = bx0; x <= bx1 + 1e-6; x += 0.3) rods.push(new THREE.Matrix4().compose(new THREE.Vector3(x, -0.01, (bz0 + bz1) / 2), q.clone().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(0.012, bz1 - bz0, 0.012)));
    for (let z = bz0; z <= bz1 + 1e-6; z += 0.3) rods.push(new THREE.Matrix4().compose(new THREE.Vector3((bx0 + bx1) / 2, 0.0, z), q.clone().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), new THREE.Vector3(0.012, bx1 - bx0, 0.012)));
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), steel, rods.length);
    rods.forEach((r, i) => im.setMatrixAt(i, r));
    im.userData.kind = 'rebar'; im.userData.onlyExploded = true; im.visible = false;
    L.fundacao.add(im);
  }

  /* ---- pisos ---- */
  for (const r of all) {
    const tint = r.floor === 'nenhum' ? '#ECEAE5' : '#DAD5CC';
    const fm = floorMat(r.floor === 'nenhum' ? 'piso' : r.floor, tint) as THREE.MeshStandardMaterial;
    if (r.floor === 'agua') {
      // piscina: borda de pedra e água, acima do piso do jardim que a contém
      const pool = furniture('piscina', r.w, r.d, H); pool.position.set(r.x + r.w / 2, 0.035, r.y + r.d / 2);
      L.pavimento.add(tag(pool, 'floor'));
      continue;
    }
    const f = texturedBox(fm, r.x, -0.02, r.y, r.x + r.w, 0.02, r.y + r.d);
    L.pavimento.add(tag(f, 'floor'));
  }

  /* ---- paredes ---- */
  const wallMats = new Map<string, THREE.Material>();
  const wm = (c: string) => { let x = wallMats.get(c); if (!x) { x = new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide }); wallMats.set(c, x); } return x; };
  const glassWall = MAT.vidro();
  const topZ = Math.max(...h.walls.map((w) => w.z1), 0);
  let mainWall = '#F2F2F4';
  for (const w of h.walls) {
    if (w.pane) continue; // vidro das janelas sai do caixilho
    const mesh = boxMesh(w.glass ? glassWall : wm(w.color), w.x0, w.z0, w.y0, w.x1, w.z1, w.y1, !w.glass);
    if (!w.glass) mainWall = w.color;
    L.pavimento.add(tag(mesh, w.glass ? 'glass' : 'wall'));
    if (!w.glass && w.z1 >= topZ - 0.01) {
      // capa do corte da parede (aparece forte nos estilos de planta)
      const cap = boxMesh(MAT.branco(), w.x0, w.z1, w.y0, w.x1, w.z1 + 0.01, w.y1, false);
      L.pavimento.add(tag(cap, 'cap'));
    }
  }

  /* ---- portas e janelas ---- */
  const frameM = new THREE.MeshStandardMaterial({ color: '#2A2D33', roughness: 0.4, metalness: 0.5 });
  const doorM = new THREE.MeshStandardMaterial({ color: '#B08560', roughness: 0.6 });
  for (const c of h.cuts) {
    const along = (a: number, b: number, z0: number, z1: number, t0: number, t1: number, mm: THREE.Material, kind: string) => {
      const o = c.o === 'h' ? boxMesh(mm, a, z0, c.c + t0, b, z1, c.c + t1) : boxMesh(mm, c.c + t0, z0, a, c.c + t1, z1, b);
      L.pavimento.add(tag(o, kind));
      return o;
    };
    const t = c.t / 2, f = 0.05;
    if (c.kind === 'janela') {
      const z0 = 1, z1 = Math.min(2.1, H);
      along(c.a, c.b, z0 - 0.04, z0, -t - 0.03, t + 0.03, MAT.pedra(), 'wall');
      along(c.a, c.a + f, z0, z1, -0.04, 0.04, frameM, 'frame'); along(c.b - f, c.b, z0, z1, -0.04, 0.04, frameM, 'frame');
      along(c.a, c.b, z1 - f, z1, -0.04, 0.04, frameM, 'frame'); along(c.a, c.b, z0, z0 + f, -0.04, 0.04, frameM, 'frame');
      const mid = (c.a + c.b) / 2; along(mid - 0.02, mid + 0.02, z0, z1, -0.035, 0.035, frameM, 'frame');
      along(c.a + f, c.b - f, z0 + f, z1 - f, -0.006, 0.006, MAT.vidro(), 'glass').castShadow = false;
    } else if (c.kind === 'correr') {
      const z1 = 2.1, mid = (c.a + c.b) / 2;
      along(c.a, c.b, z1 - f, z1, -0.05, 0.05, frameM, 'frame');
      along(c.a, c.b, 0, 0.03, -0.05, 0.05, frameM, 'frame');
      for (const [a, b, off] of [[c.a, mid + 0.05, -0.025], [mid - 0.05, c.b, 0.025]] as const) {
        along(a, a + f, 0, z1, off - 0.02, off + 0.02, frameM, 'frame'); along(b - f, b, 0, z1, off - 0.02, off + 0.02, frameM, 'frame');
        along(a + f, b - f, 0.03, z1 - f, off - 0.005, off + 0.005, MAT.vidro(), 'glass').castShadow = false;
      }
    } else {
      // porta de giro (ou dupla): batentes e folha entreaberta
      const z1 = 2.1;
      along(c.a - 0.04, c.a, 0, z1 + 0.04, -t - 0.01, t + 0.01, MAT.branco(), 'frame');
      along(c.b, c.b + 0.04, 0, z1 + 0.04, -t - 0.01, t + 0.01, MAT.branco(), 'frame');
      along(c.a - 0.04, c.b + 0.04, z1, z1 + 0.05, -t - 0.01, t + 0.01, MAT.branco(), 'frame');
      const leaves = c.kind === 'porta-dupla' ? [[c.a, (c.a + c.b) / 2, 1], [c.b, (c.a + c.b) / 2, -1]] : [[c.a, c.b, 1]];
      for (const [hinge, end, dir] of leaves) {
        const w = Math.abs(end - hinge) - 0.01;
        const pivot = new THREE.Group();
        if (c.o === 'h') pivot.position.set(hinge, 0, c.c); else pivot.position.set(c.c, 0, hinge);
        const leaf = new THREE.Mesh(unitBox, doorM); leaf.castShadow = true; leaf.receiveShadow = true;
        leaf.scale.set(w, z1 - 0.01, 0.04); leaf.position.set(dir * w / 2, (z1 - 0.01) / 2, 0);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), MAT.metal()); knob.position.set(dir * (w - 0.08), 1.05, 0.04);
        pivot.add(leaf, knob);
        // folha entreaberta (~50°) para o lado em que a porta abre
        pivot.rotation.y = c.o === 'h' ? -c.side * dir * 0.9 : -Math.PI / 2 + c.side * dir * 0.9;
        L.pavimento.add(tag(pivot, 'door'));
      }
    }
  }

  /* ---- móveis (virados de costas para a parede mais próxima) ---- */
  const roomOf = (x: number, y: number) => all.find((r) => x >= r.x - 0.05 && x <= r.x + r.w + 0.05 && y >= r.y - 0.05 && y <= r.y + r.d + 0.05);
  const SELF_ORIENT = new Set(['mesa', 'carro', 'escada', 'piscina', 'arvore', 'chuveiro']);
  const placed: { icon: string; x: number; y: number; w: number; d: number; ry: number; room?: HRoom }[] = [];
  for (const fu of h.furniture) {
    const w = fu.x1 - fu.x0, d = fu.y1 - fu.y0, cx = (fu.x0 + fu.x1) / 2, cy = (fu.y0 + fu.y1) / 2;
    const r = roomOf(cx, cy);
    let ry = 0;
    if (r && !SELF_ORIENT.has(fu.icon)) {
      const gaps = [[fu.y0 - r.y, 0], [r.y + r.d - fu.y1, Math.PI], [fu.x0 - r.x, Math.PI / 2], [r.x + r.w - fu.x1, -Math.PI / 2]] as const;
      ry = [...gaps].sort((a, b) => a[0] - b[0])[0][1];
    }
    const side = Math.abs(Math.sin(ry)) > 0.5;
    const obj = furniture(fu.icon, side ? d : w, side ? w : d, H);
    obj.position.set(cx, fu.icon === 'piscina' ? -0.06 : 0.02, cy); obj.rotation.y = ry;
    L.pavimento.add(tag(obj, 'furn'));
    placed.push({ icon: fu.icon, x: cx, y: cy, w, d, ry, room: r });
  }

  /* ---- decoração automática ---- */
  if (h.decor) {
    const fwd = (ry: number) => ({ x: Math.sin(ry), z: Math.cos(ry) });
    for (const p of placed) {
      if (p.icon === 'sofa') {
        const f = fwd(p.ry), side = Math.abs(Math.sin(p.ry)) > 0.5, len = side ? p.d : p.w;
        const dist = (side ? p.w : p.d) / 2 + 0.75;
        const rg = rug(len * 1.05, 1.7); rg.position.set(p.x + f.x * (dist - 0.1), 0.035, p.y + f.z * (dist - 0.1)); rg.rotation.z = -p.ry;
        L.pavimento.add(tag(rg, 'furn'));
        const ct = coffeeTable(Math.min(1.1, len * 0.5), 0.55); ct.position.set(p.x + f.x * dist, 0.02, p.y + f.z * dist); ct.rotation.y = p.ry;
        L.pavimento.add(tag(ct, 'furn'));
        // quadro na parede atrás do sofá
        const art = new THREE.Group();
        art.add(boxMesh(MAT.preto(), -0.45, 1.35, -0.015, 0.45, 1.95, 0.015));
        art.add(boxMesh(new THREE.MeshStandardMaterial({ color: '#E3D7C4', roughness: 1 }), -0.41, 1.39, 0.0, 0.41, 1.91, 0.02, false));
        art.position.set(p.x - f.x * ((side ? p.w : p.d) / 2 + 0.06), 0, p.y - f.z * ((side ? p.w : p.d) / 2 + 0.06)); art.rotation.y = p.ry;
        L.pavimento.add(tag(art, 'art'));
      }
      if (p.icon === 'cama') {
        const f = fwd(p.ry), side = Math.abs(Math.sin(p.ry)) > 0.5, bw = side ? p.d : p.w, bd = side ? p.w : p.d;
        const rg = rug(bw + 0.8, bd * 0.6, '#C9C2B5'); rg.position.set(p.x + f.x * bd * 0.25, 0.03, p.y + f.z * bd * 0.25); rg.rotation.z = -p.ry;
        L.pavimento.add(tag(rg, 'furn'));
        // criados-mudos com abajur, se couberem
        for (const s of [-1, 1]) {
          const lx = Math.cos(p.ry) * s, lz = -Math.sin(p.ry) * s;
          const nx = p.x + lx * (bw / 2 + 0.28) - f.x * (bd / 2 - 0.25), nz = p.y + lz * (bw / 2 + 0.28) - f.z * (bd / 2 - 0.25);
          const r = p.room; if (!r || nx < r.x + 0.2 || nx > r.x + r.w - 0.2 || nz < r.y + 0.2 || nz > r.y + r.d - 0.2) continue;
          const ns = new THREE.Group();
          ns.add(boxMesh(MAT.madeira(), -0.22, 0, -0.2, 0.22, 0.5, 0.2));
          ns.add(boxMesh(MAT.metal(), -0.01, 0.5, -0.01, 0.01, 0.75, 0.01));
          const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.16, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#F1E6D2', emissive: '#FFD9A0', emissiveIntensity: 0, side: THREE.DoubleSide }));
          shade.position.y = 0.78; ns.add(shade);
          ns.position.set(nx, 0.02, nz); ns.rotation.y = p.ry;
          L.pavimento.add(tag(ns, 'furn'));
          lamps.push({ pos: new THREE.Vector3(nx, 0.85, nz), mesh: shade, color: '#FFC98A', on: true });
        }
      }
      if (p.icon === 'mesa') { const pd = pendant(Math.max(0.6, H - 1.55)); pd.position.set(p.x, H, p.y); L.pavimento.add(tag(pd, 'pendant')); }
    }
    // planta num canto livre de cada cômodo interno
    for (const r of all) {
      if (r.outdoor || r.w < 2 || r.d < 2) continue;
      const corners = [[r.x + 0.35, r.y + 0.35], [r.x + r.w - 0.35, r.y + 0.35], [r.x + 0.35, r.y + r.d - 0.35], [r.x + r.w - 0.35, r.y + r.d - 0.35]];
      const free = corners.find(([x, y]) => !h.furniture.some((f) => x > f.x0 - 0.45 && x < f.x1 + 0.45 && y > f.y0 - 0.45 && y < f.y1 + 0.45) && !h.cuts.some((c) => c.kind !== 'janela' && (c.o === 'h' ? Math.abs(y - c.c) < 0.9 && x > c.a - 0.6 && x < c.b + 0.6 : Math.abs(x - c.c) < 0.9 && y > c.a - 0.6 && y < c.b + 0.6)));
      if (free) plant(L.pavimento, free[0], 0.02, free[1], 0.7 + (r.w * r.d > 12 ? 0.4 : 0));
    }
  }

  /* ---- luzes: pins de luz e uma luminária por cômodo sem pin ---- */
  const ceilM = () => new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFD9A0', emissiveIntensity: 0 });
  const disk = new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20);
  for (const r of all) {
    if (r.outdoor) continue;
    const pinLights = h.pins.filter((p) => p.cat === 'luz' && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.d);
    const spots = pinLights.length ? pinLights.map((p) => ({ x: p.x, y: p.y, on: p.on })) : [{ x: r.x + r.w / 2, y: r.y + r.d / 2, on: true }];
    for (const s of spots) {
      const mm = new THREE.Mesh(disk, ceilM()); mm.position.set(s.x, H - 0.02, s.y);
      L.pavimento.add(tag(mm, 'lamp'));
      lamps.push({ pos: new THREE.Vector3(s.x, H - 0.3, s.y), mesh: mm, color: '#FFD3A0', on: s.on });
    }
  }

  /* ---- telhado e estrutura ---- */
  if (h.roof !== 'nenhum') {
    const rm = roofMaterial(h.roof === 'laje' ? 'concreto' : h.roofMat);
    const rects = coverRects(all);
    rects.forEach((r, i) => roofOn(r, h.roof, H, rm, wm(mainWall), L.telhado, L.estrutura, !!h.skylight && i === 0));
  }

  /* ---- instalações (caminhos pelo forro até cada ponto) ---- */
  {
    const door = h.cuts.find((c) => c.kind !== 'janela' && (Math.abs(c.c - bx0) < 0.3 || Math.abs(c.c - bx1) < 0.3 || Math.abs(c.c - bz0) < 0.3 || Math.abs(c.c - bz1) < 0.3));
    const E = door ? (door.o === 'h' ? { x: door.a + 0.3, z: door.c } : { x: door.c, z: door.a + 0.3 }) : { x: bx0 + 0.3, z: bz0 + 0.3 };
    const groups: Record<UtilKind, THREE.Group> = { agua: new THREE.Group(), quente: new THREE.Group(), gas: new THREE.Group(), eletrica: new THREE.Group(), clima: new THREE.Group() };
    const yOf: Record<UtilKind, number> = { agua: H - 0.22, quente: H - 0.3, gas: H - 0.38, eletrica: H - 0.12, clima: H - 0.46 };
    const mats = Object.fromEntries(Object.entries(UTIL).map(([k, v]) => [k, new THREE.MeshStandardMaterial({ color: v.color, emissive: v.color, emissiveIntensity: 0.6, roughness: 0.4 })])) as Record<UtilKind, THREE.MeshStandardMaterial>;
    const dot = new THREE.SphereGeometry(0.07, 12, 8);
    const route = (k: UtilKind, x: number, z: number, yEnd: number) => {
      const y = yOf[k], g = groups[k];
      const a = new THREE.Vector3(E.x, y, E.z), b = new THREE.Vector3(x, y, E.z), c = new THREE.Vector3(x, y, z), d = new THREE.Vector3(x, yEnd, z);
      pipe(g, a, b, mats[k]); pipe(g, b, c, mats[k]); pipe(g, c, d, mats[k]);
      const p = new THREE.Mesh(dot, mats[k]); p.position.copy(d); g.add(tag(p, 'pipe'));
    };
    for (const p of placed) {
      if (p.icon === 'pia') { route('agua', p.x - 0.1, p.y, 0.9); route('quente', p.x + 0.1, p.y, 0.9); }
      if (p.icon === 'vaso') route('agua', p.x, p.y, 0.4);
      if (p.icon === 'chuveiro') { route('agua', p.x - 0.08, p.y, 2.1); route('quente', p.x + 0.08, p.y, 2.1); }
      if (p.icon === 'fogao') { route('gas', p.x, p.y, 0.6); route('eletrica', p.x + 0.2, p.y, 0.3); }
      if (p.icon === 'geladeira' || p.icon === 'tv') route('eletrica', p.x, p.y, 0.3);
    }
    for (const l of lamps) route('eletrica', l.pos.x, l.pos.z, H - 0.05);
    for (const p of h.pins) {
      if (p.cat === 'clima') route('clima', p.x, p.y, H - 0.4);
      if (p.cat === 'energia' || p.cat === 'camera' || p.cat === 'rede' || p.cat === 'seguranca') route('eletrica', p.x, p.y, 1.1);
      if (p.cat === 'agua') route('agua', p.x, p.y, 1.0);
    }
    // ar-condicionado nos quartos e salas sem pin de clima
    for (const r of all) {
      if (r.outdoor || !/quarto|su[ií]te|sala|escrit/i.test(r.name)) continue;
      if (h.pins.some((p) => p.cat === 'clima' && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.d)) continue;
      const ac = boxMesh(MAT.branco(), r.x + r.w / 2 - 0.45, H - 0.55, r.y + 0.08, r.x + r.w / 2 + 0.45, H - 0.25, r.y + 0.3);
      L.pavimento.add(tag(ac, 'ac'));
      route('clima', r.x + r.w / 2, r.y + 0.2, H - 0.25);
    }
    for (const [k, g] of Object.entries(groups)) { g.name = 'util:' + k; g.userData.util = k; L.instalacoes.add(g); }
    L.instalacoes.visible = false;
  }

  /* ---- zonas (volumes coloridos por cômodo) ---- */
  for (const r of all) {
    const c = new THREE.Color(r.zone);
    const vol = boxMesh(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }), r.x + 0.03, 0.03, r.y + 0.03, r.x + r.w - 0.03, H - 0.05, r.y + r.d - 0.03, false);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(r.w - 0.06, H - 0.08, r.d - 0.06)), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.95 }));
    edges.position.copy(vol.position);
    L.zonas.add(tag(vol, 'zone'), tag(edges, 'zone'));
  }
  L.zonas.visible = false;

  /* ---- jardim ---- */
  if (h.garden) {
    const hedge = new THREE.MeshStandardMaterial({ color: '#3F6B2C', roughness: 0.9 });
    const g = 2.2;
    const H2 = (x0: number, z0: number, x1: number, z1: number) => { const o = boxMesh(hedge, x0, -0.3, z0, x1, 0.75, z1); L.terreno.add(tag(o, 'site')); };
    H2(bx0 - g, bz0 - g, bx1 + g, bz0 - g + 0.5);
    H2(bx0 - g, bz0 - g, bx0 - g + 0.5, bz1 + g);
    H2(bx1 + g - 0.5, bz0 - g, bx1 + g, bz1 + g * 0.3);
    // caminho de pedras até a porta principal
    const door = h.cuts.find((c) => c.kind !== 'janela' && Math.abs(c.c - bz1) < 0.3) ?? h.cuts.find((c) => c.kind !== 'janela');
    const stone = new THREE.MeshStandardMaterial({ color: '#C9C4BA', roughness: 0.95 });
    if (door) {
      const px = door.o === 'h' ? (door.a + door.b) / 2 : door.c, pz = door.o === 'h' ? door.c : (door.a + door.b) / 2;
      for (let i = 0; i < 6; i++) { const z = pz + 0.6 + i * 0.7; if (z > bz1 + 3.4) break; const s = boxMesh(stone, px - 0.45, -0.31, z - 0.25, px + 0.45, -0.27, z + 0.25); L.terreno.add(tag(s, 'site')); }
    }
    // canteiros com flores junto às paredes
    const flowers: THREE.Matrix4[] = [], colors: THREE.Color[] = [];
    let seed = 7; const rr = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const bed = (x0: number, z0: number, x1: number, z1: number) => {
      L.terreno.add(tag(boxMesh(new THREE.MeshStandardMaterial({ color: '#4B3626', roughness: 1 }), x0, -0.31, z0, x1, -0.26, z1, false), 'site'));
      const n = Math.round((x1 - x0) * (z1 - z0) * 40);
      for (let i = 0; i < n; i++) {
        const leaf = rr() < 0.6, s = leaf ? 0.09 + rr() * 0.07 : 0.04 + rr() * 0.035;
        flowers.push(new THREE.Matrix4().compose(new THREE.Vector3(x0 + rr() * (x1 - x0), leaf ? -0.24 + s * 0.5 : -0.1 + rr() * 0.12, z0 + rr() * (z1 - z0)), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.8, s)));
        colors.push(leaf ? new THREE.Color().setHSL(0.28 + rr() * 0.06, 0.5, 0.24 + rr() * 0.08) : new THREE.Color().setHSL([0.97, 0.0, 0.13, 0.78, 0.6][Math.floor(rr() * 5)], 0.75, 0.6));
      }
    };
    bed(bx0 + 0.3, bz1 + 0.25, bx0 + Math.min(4, (bx1 - bx0) * 0.35), bz1 + 0.9);
    bed(bx1 - Math.min(4, (bx1 - bx0) * 0.35), bz1 + 0.25, bx1 - 0.3, bz1 + 0.9);
    bed(bx1 + 0.25, bz0 + 0.5, bx1 + 0.9, bz1 - 0.5);
    if (flowers.length) {
      const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8, flatShading: true }), flowers.length);
      flowers.forEach((f, i) => { im.setMatrixAt(i, f); im.setColorAt(i, colors[i]); });
      im.castShadow = true; im.userData.kind = 'site';
      L.terreno.add(im);
    }
    // árvores ao fundo (fora do quadrante da câmera)
    for (const [x, z, s] of [[bx0 - 1.5, bz0 - 1.4, 2.2], [bx1 + 1.3, bz0 - 1.5, 1.8], [bx0 - 1.6, (bz0 + bz1) / 2, 1.6]] as const) {
      const t = furniture('arvore', s, s, H); t.position.set(x, -0.3, z); L.terreno.add(tag(t, 'site'));
    }
    // balizadores (acendem à noite)
    const bol = new THREE.CylinderGeometry(0.06, 0.06, 0.45, 10);
    for (const [x, z] of [[bx0 - 0.6, bz1 + 1.6], [bx1 + 0.6, bz1 + 1.6], [bx0 - 0.6, bz0 - 0.6], [bx1 + 0.6, bz0 - 0.6]]) {
      const b = new THREE.Mesh(bol, new THREE.MeshStandardMaterial({ color: '#2A2D33', emissive: '#FFE1A8', emissiveIntensity: 0 }));
      b.position.set(x, -0.08, z); L.terreno.add(tag(b, 'lamp'));
      lamps.push({ pos: new THREE.Vector3(x, 0.3, z), mesh: b, color: '#FFE1A8', on: true });
    }
  }

  /* ---- âncoras para rótulos (cômodos e dispositivos) ---- */
  for (const r of all) {
    const a = new THREE.Object3D(); a.position.set(r.x + r.w / 2, 0.1, r.y + r.d / 2);
    L.pavimento.add(a);
    anchors.push({ id: r.id, kind: 'room', label: r.name, sub: `${(r.w * r.d).toFixed(1).replace('.', ',')} m²`, color: r.zone, obj: a });
  }
  for (const p of h.pins) {
    const a = new THREE.Object3D(); a.position.set(p.x, H * 0.75, p.y);
    L.pavimento.add(a);
    anchors.push({ id: p.id, kind: 'pin', label: p.label, sub: p.on ? 'Ligado' : 'Desligado', color: p.color, obj: a });
  }

  return { group, lamps, anchors, bounds: { x0: bx0, z0: bz0, x1: bx1, z1: bz1 } };
}
