import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rugTex } from './textures';

/**
 * Móveis feitos por código (sem arquivos de modelo): cada um nasce com a base no chão, centrado na origem,
 * ocupando largura w (x) × profundidade d (z), com a frente virada para +z (o encosto fica em −z).
 */
const M = new Map<string, THREE.Material>();
function mat(key: string, make: () => THREE.Material) { let m = M.get(key); if (!m) { m = make(); M.set(key, m); } return m; }
const std = (key: string, color: string, rough = 0.8, metal = 0) => mat(key, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
export const MAT = {
  tecido: () => std('tecido', '#D9D6D0', 0.95),
  tecidoEsc: () => std('tecidoEsc', '#8F96A0', 0.95),
  almofada: () => std('almofada', '#C9A27A', 0.95),
  branco: () => std('branco', '#F3F2EF', 0.55),
  lencol: () => std('lencol', '#FAFAF8', 0.9),
  manta: () => std('manta', '#B9AE9C', 0.95),
  madeira: () => std('madeira', '#B88A5E', 0.6),
  madeiraEsc: () => std('madeiraEsc', '#6E4E34', 0.6),
  metal: () => std('metal', '#C7CBD0', 0.3, 0.85),
  preto: () => std('preto', '#1E2024', 0.4, 0.2),
  pedra: () => std('pedra', '#E4E1DC', 0.35),
  ceramica: () => std('ceramica', '#FBFBFA', 0.15),
  verde: () => std('verde', '#4E7D3A', 0.8),
  vaso: () => std('vasoPlanta', '#E8E2D8', 0.7),
  tela: () => mat('tela', () => new THREE.MeshStandardMaterial({ color: '#0B0E14', roughness: 0.15, metalness: 0.4, emissive: '#16213A', emissiveIntensity: 0.6 })),
  vidro: () => mat('vidroMovel', () => new THREE.MeshPhysicalMaterial({ color: '#DCEFF5', roughness: 0.05, transmission: 0.85, thickness: 0.01, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })),
  agua: () => mat('aguaPiscina', () => new THREE.MeshPhysicalMaterial({ color: '#4FB3D9', roughness: 0.05, metalness: 0, transmission: 0.3, transparent: true, opacity: 0.85, clearcoat: 1 })),
};

const geoCache = new Map<string, THREE.BufferGeometry>();
function rbox(w: number, h: number, d: number, r = 0.03) {
  const k = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r}`;
  let g = geoCache.get(k);
  if (!g) { g = new RoundedBoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d), 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)); geoCache.set(k, g); }
  return g;
}
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
const unitSph = new THREE.SphereGeometry(0.5, 16, 12);

/** Adiciona uma peça com sombras. */
function add(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.y = ry;
  o.castShadow = true; o.receiveShadow = true;
  g.add(o);
  return o;
}
const box = (g: THREE.Object3D, m: THREE.Material, x: number, y0: number, z: number, w: number, h: number, d: number) => add(g, unitBox, m, x, y0 + h / 2, z, w, h, d);
const soft = (g: THREE.Object3D, m: THREE.Material, x: number, y0: number, z: number, w: number, h: number, d: number, r = 0.05) => add(g, rbox(w, h, d, r), m, x, y0 + h / 2, z);
const cyl = (g: THREE.Object3D, m: THREE.Material, x: number, y0: number, z: number, r: number, h: number) => add(g, unitCyl, m, x, y0 + h / 2, z, r * 2, h, r * 2);

function sofa(w: number, d: number) {
  const g = new THREE.Group();
  const fab = MAT.tecido(), arm = 0.18, seatH = 0.42, backD = 0.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, MAT.madeiraEsc(), sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.025, 0.08);
  soft(g, fab, 0, 0.08, 0, w, 0.22, d, 0.04);
  soft(g, fab, 0, 0.08, -d / 2 + backD / 2, w, 0.72, backD, 0.06);
  for (const sx of [-1, 1]) soft(g, fab, sx * (w / 2 - arm / 2), 0.08, 0.01, arm, 0.55, d - 0.02, 0.06);
  const inner = w - arm * 2, n = inner > 1.7 ? 3 : 2, cw = inner / n;
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5);
    soft(g, fab, x, 0.3, backD / 2 + 0.02, cw - 0.02, 0.14, d - backD - 0.04, 0.05);
    soft(g, fab, x, 0.44, -d / 2 + backD + 0.07, cw - 0.04, 0.42, 0.16, 0.07).rotation.x = -0.12;
  }
  for (const sx of [-1, 1]) soft(g, MAT.almofada(), sx * (inner / 2 - 0.22), 0.44, -d / 2 + backD + 0.2, 0.38, 0.36, 0.12, 0.06).rotation.set(-0.25, sx * 0.25, 0);
  void seatH;
  return g;
}

function bed(w: number, d: number) {
  const g = new THREE.Group();
  soft(g, MAT.tecidoEsc(), 0, 0.06, 0, w, 0.26, d, 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, MAT.madeiraEsc(), sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.03, 0.06);
  soft(g, MAT.lencol(), 0, 0.32, 0.02, w - 0.06, 0.22, d - 0.12, 0.07);
  soft(g, MAT.tecidoEsc(), 0, 0, -d / 2 - 0.03, w + 0.08, 1.05, 0.1, 0.04);
  const np = w >= 1.25 ? 2 : 1;
  for (let i = 0; i < np; i++) soft(g, MAT.lencol(), np === 1 ? 0 : (i ? 1 : -1) * w / 4, 0.52, -d / 2 + 0.28, w / np - 0.16, 0.14, 0.38, 0.07).rotation.x = -0.35;
  // manta dobrada no pé da cama, um pouco mais larga que o colchão
  soft(g, MAT.manta(), 0, 0.5, d / 2 - d * 0.22, w + 0.02, 0.06, d * 0.4, 0.03);
  return g;
}

function table(w: number, d: number) {
  const g = new THREE.Group();
  const H = 0.75;
  soft(g, MAT.madeira(), 0, H - 0.04, 0, w, 0.04, d, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, MAT.madeira(), sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.05, H - 0.04, 0.05);
  const long = w >= d, L = long ? w : d, n = Math.max(1, Math.floor((L - 0.1) / 0.6));
  for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
    const t = -L / 2 + (L / n) * (i + 0.5);
    const ch = chair();
    if (long) { ch.position.set(t, 0, side * (d / 2 + 0.12)); ch.rotation.y = side > 0 ? Math.PI : 0; }
    else { ch.position.set(side * (w / 2 + 0.12), 0, t); ch.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; }
    g.add(ch);
  }
  return g;
}

/** Cadeira com o encosto em −z (de frente para +z). */
function chair() {
  const g = new THREE.Group();
  soft(g, MAT.tecido(), 0, 0.42, 0.02, 0.44, 0.06, 0.42, 0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, MAT.madeira(), sx * 0.19, 0, sz * 0.18 + 0.02, 0.03, 0.42, 0.03);
  soft(g, MAT.tecido(), 0, 0.48, -0.19, 0.44, 0.42, 0.05, 0.02);
  g.rotation.y = 0;
  const wrap = new THREE.Group(); g.position.z = 0; wrap.add(g);
  return wrap;
}

function wardrobe(w: number, d: number, h = 2.1) {
  const g = new THREE.Group();
  box(g, MAT.branco(), 0, 0, 0, w, h, d);
  const doors = Math.max(2, Math.round(w / 0.5));
  for (let i = 1; i < doors; i++) box(g, MAT.preto(), -w / 2 + (w / doors) * i, 0.05, d / 2 + 0.001, 0.008, h - 0.1, 0.004);
  for (let i = 0; i < doors; i++) box(g, MAT.metal(), -w / 2 + (w / doors) * (i + (i % 2 ? 0.12 : 0.88)), h * 0.45, d / 2 + 0.015, 0.015, 0.3, 0.02);
  return g;
}

function fridge(w: number, d: number) {
  const g = new THREE.Group(); const h = 1.8;
  soft(g, MAT.metal(), 0, 0, 0, w, h, d, 0.03);
  box(g, MAT.preto(), 0, h * 0.62, d / 2 + 0.001, w - 0.02, 0.008, 0.004);
  for (const y of [h * 0.35, h * 0.8]) box(g, MAT.preto(), w / 2 - 0.08, y, d / 2 + 0.02, 0.02, 0.3, 0.02);
  return g;
}

function stove(w: number, d: number) {
  const g = new THREE.Group(); const h = 0.88;
  box(g, MAT.metal(), 0, 0, 0, w, h, d);
  box(g, MAT.preto(), 0, h, 0, w, 0.02, d);
  const ring = new THREE.TorusGeometry(0.07, 0.012, 6, 20);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, ring, MAT.metal(), sx * w / 4, h + 0.025, sz * d / 4, 1, 1, 1).rotation.x = Math.PI / 2;
  box(g, MAT.tela(), 0, 0.15, d / 2 + 0.001, w * 0.75, 0.4, 0.01);
  return g;
}

/** `janelas`: trechos da largura com janela atrás, onde o armário de cima não entra. */
function sink(w: number, d: number, janelas: [number, number][] = [], h = 0.88) {
  const g = new THREE.Group();
  box(g, MAT.branco(), 0, 0.08, 0, w, h - 0.11, d);
  box(g, MAT.preto(), 0, 0, 0.03, w, 0.08, d - 0.06);
  box(g, MAT.pedra(), 0, h - 0.03, 0.01, w + 0.02, 0.03, d + 0.02);
  const bw = Math.min(0.6, w * 0.4);
  box(g, MAT.metal(), 0, h - 0.025, 0.02, bw, 0.03, d * 0.55);
  cyl(g, MAT.metal(), 0, h, -d / 2 + 0.08, 0.015, 0.28);
  box(g, MAT.metal(), 0, h + 0.26, -d / 2 + 0.15, 0.025, 0.025, 0.16);
  const doors = Math.max(1, Math.round(w / 0.5));
  for (let i = 1; i < doors; i++) box(g, MAT.preto(), -w / 2 + (w / doors) * i, 0.12, d / 2 + 0.001, 0.006, h - 0.2, 0.004);
  if (w >= 1.5) {
    // armários superiores, só onde a parede de trás é cheia
    let x = -w / 2;
    for (const [a, b] of [...janelas.map(([p, q]) => [p - 0.05, q + 0.05]).sort((p, q) => p[0] - q[0]), [w / 2, w / 2]]) {
      const l = Math.min(a, w / 2) - x, n = Math.max(1, Math.round(l / 0.5));
      if (l >= 0.4) { box(g, MAT.branco(), x + l / 2, 1.5, -d / 2 + 0.18, l, 0.7, 0.35); for (let i = 1; i < n; i++) box(g, MAT.preto(), x + (l / n) * i, 1.52, -d / 2 + 0.355, 0.006, 0.66, 0.004); }
      x = Math.max(x, b);
    }
  }
  return g;
}

function toilet(w: number, d: number) {
  const g = new THREE.Group(); const c = MAT.ceramica();
  const s = Math.min(w, d * 0.7);
  add(g, unitCyl, c, 0, 0.2, d * 0.1, s * 0.6, 0.4, s * 0.8);
  add(g, unitCyl, c, 0, 0.41, d * 0.1, s * 0.75, 0.03, s * 0.95);
  soft(g, c, 0, 0.35, -d / 2 + 0.1, s * 0.9, 0.4, 0.18, 0.04);
  return g;
}

function shower(w: number, d: number) {
  const g = new THREE.Group();
  box(g, MAT.ceramica(), 0, 0, 0, w, 0.04, d);
  const gl = MAT.vidro();
  box(g, gl, 0, 0.04, d / 2, w, 1.95, 0.01);
  box(g, gl, w / 2, 0.04, 0, 0.01, 1.95, d);
  box(g, MAT.preto(), 0, 1.99, d / 2, w, 0.02, 0.02);
  cyl(g, MAT.metal(), 0, 0.9, -d / 2 + 0.04, 0.012, 1.2);
  add(g, unitCyl, MAT.metal(), 0, 2.1, -d / 2 + 0.15, 0.22, 0.02, 0.22);
  return g;
}

function tv(w: number, d: number) {
  const g = new THREE.Group();
  box(g, MAT.madeira(), 0, 0.05, 0, w, 0.4, d);
  for (const sx of [-1, 1]) box(g, MAT.preto(), sx * (w / 2 - 0.1), 0, 0, 0.04, 0.05, d * 0.8);
  const tw = Math.min(1.6, w * 0.85), th = tw * 0.57;
  box(g, MAT.preto(), 0, 0.45, -d / 2 + 0.12, 0.25, 0.04, 0.18);
  box(g, MAT.preto(), 0, 0.49, -d / 2 + 0.12, 0.04, 0.12, 0.04);
  const tvm = box(g, MAT.preto(), 0, 0.6, -d / 2 + 0.12, tw, th, 0.04);
  box(g, MAT.tela(), 0, 0.62, -d / 2 + 0.142, tw - 0.04, th - 0.04, 0.003);
  void tvm;
  plant(g, w / 2 - 0.15, 0.45, 0, 0.35);
  return g;
}

function car(w: number, d: number) {
  const g = new THREE.Group();
  const long = d >= w, L = long ? d : w, W = long ? w : d;
  const inner = new THREE.Group();
  const paint = mat('carPaint', () => new THREE.MeshPhysicalMaterial({ color: '#2F4A6B', roughness: 0.3, metalness: 0.6, clearcoat: 1 }));
  soft(inner, paint, 0, 0.25, 0, W * 0.92, 0.5, L * 0.95, 0.12);
  soft(inner, mat('carGlass', () => new THREE.MeshPhysicalMaterial({ color: '#1A2430', roughness: 0.05, metalness: 0.5 })), 0, 0.72, -L * 0.04, W * 0.8, 0.42, L * 0.5, 0.12);
  const wheel = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 20);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(inner, wheel, MAT.preto(), sx * W * 0.44, 0.3, sz * L * 0.32).rotation.z = Math.PI / 2;
  for (const sx of [-1, 1]) add(inner, unitSph, mat('farol', () => new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFF3D0', emissiveIntensity: 0.4 })), sx * W * 0.32, 0.5, L * 0.475, 0.16, 0.08, 0.04);
  if (!long) inner.rotation.y = Math.PI / 2;
  g.add(inner);
  return g;
}

function stairs(w: number, d: number, H = 2.7) {
  const g = new THREE.Group();
  const long = d >= w, L = long ? d : w, W = long ? w : d;
  const n = Math.max(4, Math.round(L / 0.28)), rise = H / n, run = L / n;
  const inner = new THREE.Group();
  for (let i = 0; i < n; i++) box(inner, MAT.pedra(), 0, 0, L / 2 - run * (i + 0.5), W, rise * (i + 1), run);
  // guarda-corpo de vidro
  const gl = MAT.vidro();
  const rail = add(inner, unitBox, gl, W / 2, 0, 0, 0.02, 1, L);
  rail.scale.set(0.02, 0.9, L); rail.position.set(W / 2, H / 2 + 0.45, 0); rail.rotation.x = Math.atan2(H, L);
  if (!long) inner.rotation.y = Math.PI / 2;
  g.add(inner);
  return g;
}

function pool(w: number, d: number) {
  const g = new THREE.Group();
  const c = 0.25;
  box(g, MAT.pedra(), 0, 0, -d / 2 + c / 2, w, 0.12, c);
  box(g, MAT.pedra(), 0, 0, d / 2 - c / 2, w, 0.12, c);
  box(g, MAT.pedra(), -w / 2 + c / 2, 0, 0, c, 0.12, d);
  box(g, MAT.pedra(), w / 2 - c / 2, 0, 0, c, 0.12, d);
  box(g, mat('azulejo', () => new THREE.MeshStandardMaterial({ color: '#8FD0E8', roughness: 0.3 })), 0, 0, 0, w - c * 2, 0.02, d - c * 2);
  box(g, MAT.agua(), 0, 0.03, 0, w - c * 2, 0.06, d - c * 2).castShadow = false;
  return g;
}

function tree(w: number, d: number, h = 3.2) {
  const g = new THREE.Group();
  const s = Math.min(w, d);
  cyl(g, mat('tronco', () => new THREE.MeshStandardMaterial({ color: '#6B4C33', roughness: 0.9 })), 0, 0, 0, s * 0.06, h * 0.55);
  const leaf = mat('copa', () => new THREE.MeshStandardMaterial({ color: '#4F7F35', roughness: 0.85, flatShading: true }));
  const ico = new THREE.IcosahedronGeometry(0.5, 1);
  [[0, 0.72, 0, 0.75], [0.18, 0.62, 0.1, 0.5], [-0.16, 0.6, -0.12, 0.5], [0.05, 0.86, -0.05, 0.45]].forEach(([x, y, z, k]) => add(g, ico, leaf, x * s, y * h, z * s, s * k, s * k * 0.9, s * k));
  return g;
}

/** Planta em vaso (também usada na decoração). */
export function plant(g: THREE.Object3D, x: number, y0: number, z: number, h = 0.9) {
  const p = new THREE.Group();
  cyl(p, MAT.vaso(), 0, 0, 0, h * 0.16, h * 0.32);
  const leaf = mat('folha', () => new THREE.MeshStandardMaterial({ color: '#3F7A34', roughness: 0.7, side: THREE.DoubleSide }));
  const blade = new THREE.PlaneGeometry(0.12, 0.42); blade.translate(0, 0.21, 0);
  for (let i = 0; i < 9; i++) {
    const m = add(p, blade, leaf, 0, h * 0.3, 0, h * 1.1, h * (0.9 + (i % 3) * 0.15), 1);
    m.rotation.set(-0.35 - (i % 3) * 0.15, (i / 9) * Math.PI * 2, 0, 'YXZ'); m.castShadow = false;
  }
  p.position.set(x, y0, z);
  g.add(p);
  return p;
}

export function rug(w: number, d: number, tone?: string) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: rugTex(tone), roughness: 1 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.035; m.receiveShadow = true;
  return m;
}

export function coffeeTable(w = 0.9, d = 0.55) {
  const g = new THREE.Group();
  soft(g, MAT.madeira(), 0, 0.36, 0, w, 0.05, d, 0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, MAT.madeira(), sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.04, 0.36, 0.04);
  add(g, unitCyl, MAT.ceramica(), 0.1, 0.43, 0, 0.18, 0.04, 0.18);
  return g;
}

export function pendant(drop = 0.8) {
  const g = new THREE.Group();
  cyl(g, MAT.preto(), 0, -drop, 0, 0.004, drop);
  const shade = new THREE.ConeGeometry(0.18, 0.2, 20, 1, true);
  add(g, shade, mat('cupula', () => new THREE.MeshStandardMaterial({ color: '#EDE6DA', roughness: 0.6, side: THREE.DoubleSide })), 0, -drop - 0.1, 0);
  return g;
}

/** Monta o móvel pelo ícone usado na planta. */
export function furniture(icon: string, w: number, d: number, H = 2.7, janelas: [number, number][] = []): THREE.Group {
  switch (icon) {
    case 'sofa': return sofa(w, d);
    case 'cama': return bed(w, d);
    case 'mesa': return table(w, d);
    case 'armario': return wardrobe(w, d);
    case 'geladeira': return fridge(w, d);
    case 'fogao': return stove(w, d);
    case 'pia': return sink(w, d, janelas);
    case 'vaso': return toilet(w, d);
    case 'chuveiro': return shower(w, d);
    case 'tv': return tv(w, d);
    case 'carro': return car(w, d);
    case 'escada': return stairs(w, d, H);
    case 'piscina': return pool(w, d);
    case 'arvore': return tree(w, d);
    default: { const g = new THREE.Group(); soft(g, MAT.branco(), 0, 0, 0, w, 0.7, d, 0.03); return g; }
  }
}
