/**
 * Peças da Cena 3D feitas por código (sem modelos baixados): cada uma é um grupo de malhas com um
 * "papel" de material (corpo, tela, vidro, destaque, LED...). O visualizador escolhe o material de
 * cada papel conforme o estilo (maquete branca, realista, escuro neon, traço).
 *
 * Origem no centro da base, frente para +z, medidas em metros.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { kitDims, nivelEstoque, PROPS, type KitMat, type SceneItem } from '../data/scene';

export type MatKey =
  | 'body' | 'body2' | 'dark' | 'metal' | 'glass' | 'screen' | 'accent' | 'led' | 'solar' | 'wood' | 'card' | 'tire'
  | 'skin' | 'shirt' | 'pants' | 'hair' | 'leaf' | 'trunk' | 'road' | 'concrete' | 'window' | 'water' | 'roof' | 'red' | 'line' | 'grass' | 'stripe';
type V3 = [number, number, number];
type Opt = { r?: number; rx?: number; ry?: number; rz?: number; scr?: 'dash' | 'app' | 'doc' | 'chart' | 'code'; flat?: boolean };

const gcache = new Map<string, THREE.BufferGeometry>();
const geo = (k: string, make: () => THREE.BufferGeometry) => { let g = gcache.get(k); if (!g) { g = make(); gcache.set(k, g); } return g; };
const q = (n: number) => Math.round(n * 1000) / 1000;
const PLACEHOLDER = new THREE.MeshStandardMaterial({ color: '#ccc' });

/** Ajuda a montar: caixas (retas ou arredondadas), cilindros, esferas e hastes entre dois pontos. */
export class Kit {
  g: THREE.Object3D;
  constructor(g: THREE.Object3D) { this.g = g; }
  private put(geom: THREE.BufferGeometry, m: MatKey, x: number, y: number, z: number, o: Opt = {}) {
    const mesh = new THREE.Mesh(geom, PLACEHOLDER);
    mesh.position.set(x, y, z);
    mesh.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
    mesh.userData.m = m; if (o.scr) mesh.userData.scr = o.scr;
    mesh.castShadow = m !== 'glass' && m !== 'water' && m !== 'line';
    mesh.receiveShadow = true;
    this.g.add(mesh);
    return mesh;
  }
  /** Caixa com a base em y0. */
  box(w: number, h: number, d: number, x: number, y0: number, z: number, m: MatKey, o: Opt = {}) {
    const r = o.r ? Math.min(o.r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001) : 0;
    const g = r > 0.004 ? geo(`rb${q(w)},${q(h)},${q(d)},${q(r)}`, () => new RoundedBoxGeometry(w, h, d, 2, r)) : geo(`b${q(w)},${q(h)},${q(d)}`, () => new THREE.BoxGeometry(w, h, d));
    return this.put(g, m, x, y0 + h / 2, z, o);
  }
  /** Cilindro em pé (ou deitado em x/z) com a base em y0. */
  cyl(r: number, h: number, x: number, y0: number, z: number, m: MatKey, o: Opt & { r2?: number; seg?: number; axis?: 'x' | 'y' | 'z' } = {}) {
    const seg = o.seg ?? 20;
    const g = geo(`c${q(r)},${q(o.r2 ?? r)},${q(h)},${seg}`, () => new THREE.CylinderGeometry(r, o.r2 ?? r, h, seg));
    if (o.axis === 'x') return this.put(g, m, x, y0, z, { ...o, rz: Math.PI / 2 });
    if (o.axis === 'z') return this.put(g, m, x, y0, z, { ...o, rx: Math.PI / 2 });
    return this.put(g, m, x, y0 + h / 2, z, o);
  }
  ball(r: number, x: number, y: number, z: number, m: MatKey, s: V3 = [1, 1, 1], detail = 1) {
    const g = geo(`s${q(r)},${detail}`, () => (detail < 1 ? new THREE.IcosahedronGeometry(r, 1) : new THREE.SphereGeometry(r, 18, 12)));
    const mesh = this.put(g, m, x, y, z); mesh.scale.set(...s); return mesh;
  }
  /** Haste (cilindro) de a até b. */
  rod(a: V3, b: V3, r: number, m: MatKey) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
    if (len < 1e-4) return;
    const g = geo(`r${q(r)},${q(len)}`, () => new THREE.CylinderGeometry(r, r, len, 6));
    const mesh = this.put(g, m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
    mesh.castShadow = true;
  }
  /** Prisma de duas águas (telhado) ao longo de x. */
  gable(w: number, d: number, h: number, x: number, y0: number, z: number, m: MatKey, over = 0.25) {
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2 - over, 0), new THREE.Vector2(d / 2 + over, 0), new THREE.Vector2(0, h)]);
    const g = geo(`g${q(w)},${q(d)},${q(h)},${q(over)}`, () => { const e = new THREE.ExtrudeGeometry(shape, { depth: w + over * 2, bevelEnabled: false }); e.translate(0, 0, -(w + over * 2) / 2); e.rotateY(Math.PI / 2); return e; });
    return this.put(g, m, x, y0, z);
  }
  /** Painel solar (placa) inclinado, centro em (x, y, z). */
  panel(w: number, d: number, x: number, y: number, z: number, tilt: number, ry = 0) {
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.set(0, ry, 0, 'YXZ');
    const inner = new THREE.Group(); inner.rotation.x = tilt; grp.add(inner);
    const k = new Kit(inner);
    k.box(w, 0.05, d, 0, -0.025, 0, 'metal');
    const top = k.box(w - 0.04, 0.012, d - 0.04, 0, 0.022, 0, 'solar'); top.userData.uv = [w, d];
    this.g.add(grp);
    return grp;
  }
  sub(x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; this.g.add(g); return new Kit(g); }
}

/* ---------------- pessoas e móveis ---------------- */
function person(k: Kit, x: number, z: number, ry = 0, sit = false, tone = 0) {
  const p = k.sub(x, 0, z, ry);
  const skin: MatKey = 'skin';
  if (sit) {
    p.box(0.36, 0.14, 0.46, 0, 0.44, 0.05, 'pants', { r: 0.05 });
    p.box(0.14, 0.44, 0.14, -0.1, 0, 0.26, 'pants', { r: 0.04 }); p.box(0.14, 0.44, 0.14, 0.1, 0, 0.26, 'pants', { r: 0.04 });
    p.box(0.4, 0.55, 0.24, 0, 0.56, -0.12, 'shirt', { r: 0.09 });
    p.box(0.1, 0.4, 0.12, -0.24, 0.7, 0.02, 'shirt', { r: 0.04, rx: -1.1 }); p.box(0.1, 0.4, 0.12, 0.24, 0.7, 0.02, 'shirt', { r: 0.04, rx: -1.1 });
    p.ball(0.12, 0, 1.28, -0.1, skin);
    p.ball(0.125, 0, 1.33, -0.13, 'hair', [1, 0.75, 1]);
  } else {
    p.box(0.15, 0.82, 0.18, -0.1, 0, 0, 'pants', { r: 0.05 }); p.box(0.15, 0.82, 0.18, 0.1, 0, 0, 'pants', { r: 0.05 });
    p.box(0.44, 0.62, 0.26, 0, 0.8, 0, 'shirt', { r: 0.1 });
    p.box(0.11, 0.58, 0.13, -0.29, 0.82, 0, 'shirt', { r: 0.05 }); p.box(0.11, 0.58, 0.13, 0.29, 0.82, 0, 'shirt', { r: 0.05 });
    p.ball(0.13, 0, 1.58, 0, skin);
    p.ball(0.135, 0, 1.63, -0.02, 'hair', [1, 0.72, 1]);
  }
  p.g.userData.tone = tone;
  return p;
}
function chair(k: Kit, x: number, z: number, ry = 0) {
  const c = k.sub(x, 0, z, ry);
  c.cyl(0.03, 0.4, 0, 0.05, 0, 'metal'); c.cyl(0.28, 0.04, 0, 0.02, 0, 'dark', { seg: 5 });
  c.box(0.5, 0.08, 0.48, 0, 0.44, 0, 'dark', { r: 0.03 });
  c.box(0.48, 0.55, 0.07, 0, 0.55, -0.24, 'dark', { r: 0.03 });
}
function screenOn(k: Kit, w: number, h: number, x: number, y0: number, z: number, ry = 0, scr: Opt['scr'] = 'dash') {
  const s = k.sub(x, y0, z, ry);
  s.box(w, h, 0.04, 0, 0, 0, 'dark', { r: 0.015 });
  s.box(w - 0.05, h - 0.05, 0.01, 0, 0.025, 0.022, 'screen', { scr });
  return s;
}
function desk(k: Kit, x: number, z: number, ry = 0, monitors = 2, who = true) {
  const d = k.sub(x, 0, z, ry);
  d.box(1.5, 0.05, 0.75, 0, 0.72, 0, 'body', { r: 0.01 });
  for (const sx of [-0.68, 0.68]) d.box(0.05, 0.72, 0.66, sx, 0, 0, 'body2');
  const mw = monitors > 2 ? 0.46 : 0.56;
  for (let i = 0; i < monitors; i++) {
    const off = (i - (monitors - 1) / 2) * (mw + 0.04);
    d.cyl(0.02, 0.22, off, 0.77, -0.22, 'metal');
    screenOn(d, mw, 0.34, off, 0.92, -0.22, monitors > 1 ? -off * 0.5 : 0, i % 2 ? 'chart' : 'dash');
  }
  d.box(0.5, 0.02, 0.16, 0, 0.77, 0.08, 'dark', { r: 0.008 });
  chair(d, 0, 0.62, Math.PI);
  if (who) person(d, 0, 0.6, Math.PI, true);
  return d;
}
function tree(k: Kit, x: number, z: number, s = 1) {
  const t = k.sub(x, 0, z);
  t.cyl(0.12 * s, 1.6 * s, 0, 0, 0, 'trunk', { r2: 0.16 * s, seg: 8 });
  t.ball(1.1 * s, 0, 2.5 * s, 0, 'leaf', [1, 1.05, 1], 0);
  t.ball(0.8 * s, 0.5 * s, 3.2 * s, 0.2 * s, 'leaf', [1, 1, 1], 0);
  t.ball(0.75 * s, -0.45 * s, 3.05 * s, -0.25 * s, 'leaf', [1, 1, 1], 0);
}
function pottedPlant(k: Kit, x: number, z: number, s = 1) {
  const p = k.sub(x, 0, z);
  p.cyl(0.22 * s, 0.4 * s, 0, 0, 0, 'body', { r2: 0.17 * s, seg: 14 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; p.ball(0.2 * s, Math.cos(a) * 0.14 * s, 0.62 * s + (i % 2) * 0.12 * s, Math.sin(a) * 0.14 * s, 'leaf', [0.7, 1.3, 0.7], 0); }
  p.ball(0.24 * s, 0, 0.82 * s, 0, 'leaf', [1, 1.2, 1], 0);
}
function wheel(k: Kit, x: number, y: number, z: number, r = 0.38, w = 0.26) {
  k.cyl(r, w, x, y, z, 'tire', { axis: 'x', seg: 18 });
  k.cyl(r * 0.55, w + 0.02, x, y, z, 'metal', { axis: 'x', seg: 14 });
}
function box3(k: Kit, w: number, h: number, d: number, x: number, y0: number, z: number) {
  k.box(w, h, d, x, y0, z, 'card', { r: 0.01 });
  k.box(w + 0.004, 0.06, d * 0.3, x, y0 + h - 0.055, z, 'stripe');
}
/** Palete. `caixas` (estoque) desenha exatamente esse número; sem ele, camadas cheias. */
function pallet(k: Kit, x: number, z: number, layers = 3, ry = 0, caixas?: number) {
  const p = k.sub(x, 0, z, ry);
  for (const sz of [-0.42, 0, 0.42]) p.box(1.2, 0.1, 0.12, 0, 0.0, sz, 'wood');
  p.box(1.2, 0.03, 1, 0, 0.1, 0, 'wood');
  const total = caixas ?? layers * 4;
  for (let c = 0; c < total; c++) { const l = Math.floor(c / 4), i = c % 2, j = Math.floor((c % 4) / 2); box3(p, 0.56, 0.36, 0.46, -0.29 + i * 0.58, 0.13 + l * 0.37, -0.24 + j * 0.48); }
  return p;
}
/** Pilha de caixas (estoque): 3 por 3 em cada camada, de baixo para cima. */
function pilha(k: Kit, total: number, w: number, h: number, d: number) {
  for (let c = 0; c < total; c++) { const l = Math.floor(c / 9), i = c % 3, j = Math.floor((c % 9) / 3); box3(k, w, h, d, (i - 1) * (w + 0.03), l * (h + 0.01), (j - 1) * (d + 0.03)); }
}
function windowsBand(k: Kit, w: number, y0: number, h: number, z: number, count: number, x0 = 0) {
  const gap = w / count;
  for (let i = 0; i < count; i++) k.box(gap * 0.62, h, 0.06, x0 - w / 2 + gap * (i + 0.5), y0, z, 'window');
}
function roofSolar(k: Kit, w: number, d: number, y: number, rows: number) {
  if (!rows) return;
  const cols = Math.max(1, Math.floor((w - 0.6) / 1.1));
  const rr = Math.min(rows, Math.max(1, Math.floor((d - 0.6) / 1.4)));
  for (let r = 0; r < rr; r++) for (let c = 0; c < cols; c++) k.panel(1.0, 1.2, -w / 2 + 0.55 + (c + 0.5) * ((w - 1.1) / cols), y + 0.22, -d / 2 + 0.8 + r * ((d - 1.2) / rr) + 0.4, 0.22);
}

/* ---------------- peças ---------------- */
type Build = (k: Kit, i: SceneItem) => void;
const B: Record<SceneItem['t'], Build> = {
  servidor(k, i) {
    const n = Math.max(1, Math.min(6, i.n ?? 3)), m: MatKey = i.hi ? 'accent' : 'body';
    for (let j = 0; j < n; j++) {
      const y = j * 0.5;
      k.box(1.1, 0.44, 1.1, 0, y, 0, m, { r: 0.05 });
      k.box(0.98, 0.3, 0.02, 0, y + 0.07, 0.551, j % 2 ? 'body2' : 'dark', { r: 0.01 });
      for (let l = 0; l < 4; l++) k.box(0.06, 0.04, 0.02, -0.4 + l * 0.1, y + 0.3, 0.566, 'led');
      for (let s = 0; s < 6; s++) k.box(0.5, 0.012, 0.02, 0.15, y + 0.11 + s * 0.035, 0.566, 'line');
    }
  },
  rack(k, i) {
    const n = Math.max(1, Math.min(12, i.n ?? 1));
    for (let j = 0; j < n; j++) {
      const x = (j - (n - 1) / 2) * 0.82, m: MatKey = i.hi ? 'accent' : 'dark';
      k.box(0.78, 2.1, 1.05, x, 0, 0, m, { r: 0.02 });
      k.box(0.66, 1.9, 0.02, x, 0.1, 0.53, 'glass');
      for (let u = 0; u < 14; u++) {
        k.box(0.6, 0.08, 0.02, x, 0.18 + u * 0.13, 0.515, 'body2');
        k.box(0.035, 0.025, 0.02, x - 0.24 + ((u * 7 + j * 3) % 5) * 0.03, 0.21 + u * 0.13, 0.53, 'led');
        k.box(0.035, 0.025, 0.02, x + 0.2, 0.21 + u * 0.13, 0.53, 'led');
      }
    }
  },
  datalake(k, i) {
    const m: MatKey = i.hi ? 'accent' : 'body';
    k.box(1.5, 0.12, 1.5, 0, 0, 0, 'body2', { r: 0.04 });
    for (let j = 0; j < 3; j++) {
      k.cyl(0.62, 0.32, 0, 0.16 + j * 0.38, 0, m, { seg: 32 });
      k.cyl(0.625, 0.05, 0, 0.16 + j * 0.38 + 0.26, 0, j === 1 ? 'accent' : 'body2', { seg: 32 });
    }
    k.cyl(0.18, 0.02, 0, 1.3, 0, 'accent', { seg: 24 });
    for (let a = 0; a < 6; a++) k.box(0.05, 0.05, 0.02, Math.cos(a) * 0.4, 0.3 + (a % 3) * 0.38, 0.63, 'led');
  },
  chip_ia(k, i) {
    const m: MatKey = i.hi === false ? 'body' : 'accent';
    k.box(1.8, 0.14, 1.8, 0, 0, 0, 'body', { r: 0.05 });
    for (let s = 0; s < 9; s++) for (const side of [-1, 1]) { k.box(0.06, 0.04, 0.16, -0.8 + s * 0.2, 0.06, side * 0.96, 'metal'); k.box(0.16, 0.04, 0.06, side * 0.96, 0.06, -0.8 + s * 0.2, 'metal'); }
    k.box(1.2, 0.5, 1.2, 0, 0.14, 0, 'body2', { r: 0.03 });
    for (let f = 0; f < 9; f++) k.box(0.05, 0.4, 1.0, -0.48 + f * 0.12, 0.64, 0, m);
    k.box(1.1, 0.04, 1.1, 0, 1.04, 0, 'body', { r: 0.02 });
    k.cyl(0.26, 0.06, 0, 1.08, 0, 'dark', { seg: 28 });
    k.cyl(0.2, 0.07, 0, 1.08, 0, 'body', { seg: 28 });
    k.box(0.04, 0.08, 0.3, 0, 1.08, 0, 'dark', { ry: 0.6 });
  },
  banco(k, i) {
    const m: MatKey = i.hi ? 'accent' : 'body';
    for (let j = 0; j < 3; j++) { k.cyl(0.55, 0.38, 0, j * 0.46, 0, m, { seg: 32 }); k.cyl(0.555, 0.04, 0, j * 0.46 + 0.38, 0, 'body2', { seg: 32 }); }
    for (let j = 0; j < 3; j++) k.box(0.06, 0.06, 0.02, 0.32, 0.17 + j * 0.46, 0.46, 'led');
  },
  nuvem(k, i) {
    const m: MatKey = i.hi ? 'accent' : 'body';
    k.ball(0.55, 0, 0.75, 0, m, [1.1, 0.95, 0.8]);
    k.ball(0.42, -0.62, 0.55, 0.05, m, [1, 0.9, 0.85]);
    k.ball(0.45, 0.62, 0.58, 0, m, [1, 0.9, 0.85]);
    k.box(2, 0.4, 0.9, 0, 0.16, 0, m, { r: 0.2 });
  },
  laptop(k) {
    k.box(1.5, 0.06, 1.0, 0, 0, 0.1, 'body', { r: 0.03 });
    k.box(1.2, 0.01, 0.55, 0, 0.06, 0.12, 'body2');
    k.box(0.4, 0.008, 0.22, 0, 0.06, 0.45, 'body2');
    const s = k.sub(0, 0.06, -0.4); s.g.rotation.x = -0.22;
    s.box(1.5, 0.98, 0.05, 0, 0, 0, 'body', { r: 0.03 });
    s.box(1.36, 0.82, 0.01, 0, 0.08, 0.03, 'screen', { scr: 'chart' });
  },
  monitor(k) { k.box(0.5, 0.03, 0.36, 0, 0, 0, 'body2', { r: 0.02 }); k.cyl(0.035, 0.42, 0, 0.03, 0, 'metal'); screenOn(k, 1.3, 0.8, 0, 0.42, 0.04, 0, 'dash'); },
  celular(k) { const s = k.sub(0, 0, 0); s.box(0.36, 0.03, 0.24, 0, 0, 0, 'body2', { r: 0.01 }); const p = s.sub(0, 0.02, 0); p.g.rotation.x = -0.15; p.box(0.5, 1.0, 0.05, 0, 0, 0, 'dark', { r: 0.05 }); p.box(0.44, 0.9, 0.01, 0, 0.05, 0.03, 'screen', { scr: 'app' }); },
  telao(k) { for (const x of [-0.9, 0.9]) k.cyl(0.05, 0.7, x, 0, 0, 'metal'); k.box(2.2, 0.06, 0.5, 0, 0, 0, 'body2', { r: 0.02 }); screenOn(k, 2.6, 1.4, 0, 0.6, 0.02, 0, 'dash'); },
  roteador(k, i) { k.box(1, 0.22, 0.7, 0, 0, 0, i.hi ? 'accent' : 'body', { r: 0.06 }); for (let l = 0; l < 5; l++) k.box(0.05, 0.04, 0.02, -0.3 + l * 0.12, 0.09, 0.355, 'led'); for (const x of [-0.35, 0.35]) k.cyl(0.025, 0.4, x, 0.22, -0.28, 'dark'); },
  documentos(k) { for (let j = 0; j < 4; j++) { const s = k.sub(j * 0.06, 0.02 + j * 0.12, -j * 0.05, j * 0.06); s.box(0.9, 0.02, 0.68, 0, 0, 0, 'body', { r: 0.005 }); s.box(0.8, 0.004, 0.6, 0, 0.02, 0, 'screen', { scr: 'doc' }); } },
  sala_servidores(k, i) {
    const n = Math.max(2, Math.min(8, i.n ?? 5)), W = n * 0.82 + 1.4, D = 4;
    k.box(W, 0.12, D, 0, 0, 0, 'dark', { r: 0.03 });
    k.box(W, 2.6, 0.12, 0, 0.12, -D / 2 + 0.06, 'dark'); k.box(0.12, 2.6, D, -W / 2 + 0.06, 0.12, 0, 'dark'); k.box(0.12, 2.6, D, W / 2 - 0.06, 0.12, 0, 'dark');
    k.box(0.9, 2.1, 0.02, W / 2 - 0.05, 0.12, 0.8, 'body2', { ry: Math.PI / 2 }); k.box(0.3, 0.18, 0.02, W / 2 + 0.01, 2.0, 0.8, 'glass', { ry: Math.PI / 2 });
    for (const z of [-0.9, 0.9]) { const r = k.sub(0, 0.12, z); B.rack(r, { ...i, n, hi: false }); }
  },
  mesa(k, i) { desk(k, 0, 0, 0, Math.max(1, Math.min(3, i.n ?? 2))); },
  mesa_equipe(k, i) {
    const n = Math.max(2, Math.min(8, i.n ?? 4)), pairs = Math.ceil(n / 2);
    for (let p = 0; p < pairs; p++) {
      const x = (p - (pairs - 1) / 2) * 1.6;
      desk(k, x, -0.72, 0, 2);
      if (p * 2 + 1 < n) desk(k, x, 0.72, Math.PI, 2);
    }
    k.box(pairs * 1.6, 0.45, 0.04, 0, 0.75, 0, 'glass');
  },
  pessoa(k) { person(k, 0, 0, 0, false); },
  atendente(k) {
    k.box(2.2, 1.05, 0.6, 0, 0, 0.3, 'body', { r: 0.04 }); k.box(2.3, 0.05, 0.75, 0, 1.05, 0.25, 'accent', { r: 0.02 });
    screenOn(k, 0.5, 0.32, -0.4, 1.12, 0.05, Math.PI, 'dash'); person(k, 0, -0.5, 0, false);
  },
  van(k, i) {
    const m: MatKey = i.hi ? 'accent' : 'body';
    k.box(2.0, 2.0, 3.6, 0, 0.35, -0.6, m, { r: 0.18 });
    k.box(2.0, 1.3, 1.3, 0, 0.35, 1.7, m, { r: 0.22 });
    const ws = k.sub(0, 1.25, 1.55); ws.g.rotation.x = -0.55; ws.box(1.8, 0.95, 0.04, 0, 0, 0, 'glass');
    k.box(0.04, 0.55, 0.8, -1.01, 1.12, 1.15, 'glass'); k.box(0.04, 0.55, 0.8, 1.01, 1.12, 1.15, 'glass');
    k.box(2.02, 0.12, 4.9, 0, 0.3, 0, 'dark', { r: 0.05 });
    k.box(1.6, 0.18, 0.05, 0, 0.55, 2.36, 'dark'); for (const x of [-0.75, 0.75]) k.box(0.3, 0.12, 0.04, x, 0.85, 2.36, 'led');
    for (const z of [1.5, -1.6]) for (const x of [-0.92, 0.92]) wheel(k, x, 0.38, z);
  },
  caminhao(k, i) {
    const m: MatKey = i.hi ? 'accent' : 'body';
    k.box(2.4, 2.5, 2.2, 0, 0.6, 4.3, 'body', { r: 0.18 });
    const ws = k.sub(0, 1.7, 5.38); ws.box(2.1, 1.0, 0.05, 0, 0, 0, 'glass');
    k.box(2.5, 3.0, 7.8, 0, 0.9, -0.9, m, { r: 0.06 });
    k.box(2.52, 0.12, 7.6, 0, 0.75, -0.9, 'dark');
    k.box(2.54, 0.4, 3, 0, 2.6, -0.4, 'stripe');
    for (const z of [4.5, -2.6, -3.9]) for (const x of [-1.05, 1.05]) wheel(k, x, 0.48, z, 0.48, 0.36);
    for (const x of [-0.9, 0.9]) k.box(0.3, 0.14, 0.04, x, 1.0, 5.41, 'led');
  },
  empilhadeira(k, i) {
    const m: MatKey = i.hi === false ? 'body' : 'accent';
    k.box(1.1, 0.8, 1.6, 0, 0.25, -0.3, m, { r: 0.1 });
    k.box(1.0, 0.5, 0.5, 0, 0.6, -1.0, 'dark', { r: 0.1 });
    for (const [x, z] of [[-0.5, 0.6], [0.5, 0.6], [-0.5, -0.8], [0.5, -0.8]]) k.rod([x, 1.0, z], [x * 0.95, 2.1, z * 0.9], 0.035, 'dark');
    k.box(1.05, 0.05, 1.5, 0, 2.1, -0.1, 'dark');
    k.box(0.08, 2.2, 0.1, -0.35, 0, 0.65, 'metal'); k.box(0.08, 2.2, 0.1, 0.35, 0, 0.65, 'metal');
    k.box(0.12, 0.06, 1.1, -0.25, 0.12, 1.2, 'metal'); k.box(0.12, 0.06, 1.1, 0.25, 0.12, 1.2, 'metal');
    chair(k, 0, -0.35, 0); person(k, 0, -0.35, 0, true);
    for (const z of [0.45, -0.85]) for (const x of [-0.5, 0.5]) wheel(k, x, 0.25, z, 0.25, 0.2);
  },
  palete(k, i) { const e = nivelEstoque(i); pallet(k, 0, 0, Math.max(1, Math.min(4, i.n ?? 3)), 0, e ? e.desenhadas : undefined); },
  caixas(k, i) {
    const e = nivelEstoque(i);
    if (e) { pilha(k, e.desenhadas, 0.46, 0.42, 0.42); return; }
    const n = Math.max(1, Math.min(6, i.n ?? 3));
    const pos: V3[] = [[0, 0, 0], [0.5, 0, 0.05], [0.25, 0.42, 0], [-0.4, 0, 0.1], [-0.15, 0.42, 0.05], [0.05, 0.84, 0.02]];
    for (let j = 0; j < n; j++) box3(k, 0.46, 0.42, 0.42, pos[j][0], pos[j][1], pos[j][2]);
  },
  estante(k, i) {
    const lv = Math.max(2, Math.min(5, i.n ?? 3)), H = 0.6 + lv * 1.2, bays = 2;
    for (let b = 0; b <= bays; b++) for (const z of [-0.5, 0.5]) k.box(0.09, H, 0.09, -2.7 + b * 2.7, 0, z, i.hi ? 'accent' : 'body2');
    for (let b = 0; b <= bays; b++) for (let y = 0.4; y < H; y += 0.8) k.rod([-2.7 + b * 2.7, y, -0.5], [-2.7 + b * 2.7, y + 0.6, 0.5], 0.02, 'body2');
    const e = nivelEstoque(i);
    let vaga = 0; // estoque: enche de baixo para cima, uma vaga de palete por vez
    for (let l = 0; l < lv; l++) {
      const y = 0.15 + l * 1.2;
      for (const z of [-0.52, 0.52]) k.box(5.4, 0.12, 0.06, 0, y, z, 'red');
      for (let b = 0; b < bays; b++) {
        const p = k.sub(-1.35 + b * 2.7, y + 0.12, 0);
        if (e) { for (const px of [-0.62, 0.62]) if (vaga++ < e.desenhadas) pallet(p, px, 0, 2); }
        else { pallet(p, -0.62, 0, 2); pallet(p, 0.62, 0, l % 2 ? 1 : 2); }
      }
    }
  },
  esteira(k, i) {
    const L = Math.max(2, Math.min(12, i.n ?? 6));
    k.box(L, 0.12, 0.9, 0, 0.78, 0, 'body2', { r: 0.03 }); k.box(L - 0.1, 0.03, 0.7, 0, 0.9, 0, 'dark');
    for (let x = -L / 2 + 0.4; x < L / 2; x += 1.2) for (const z of [-0.38, 0.38]) k.box(0.07, 0.78, 0.07, x, 0, z, 'metal');
    // cada caixa fica num grupo próprio: com a cena animada, elas andam pela esteira
    for (let x = -L / 2 + 0.6; x < L / 2 - 0.4; x += 1.4) { const c = k.sub(x, 0.93, 0); box3(c, 0.5, 0.36, 0.42, 0, 0, 0); if (i.on !== false) c.g.userData.belt = { L, x0: x }; }
  },
  doca(k, i) {
    k.box(4, 4.6, 0.4, 0, 0, -0.4, 'body', { r: 0.02 });
    k.box(3, 3.2, 0.06, 0, 0.9, -0.17, 'body2');
    for (let s = 0; s < 14; s++) k.box(3, 0.02, 0.08, 0, 0.95 + s * 0.22, -0.13, 'line');
    k.box(3.6, 0.9, 1.4, 0, 0, 0.5, 'concrete'); k.box(3.0, 0.04, 1.0, 0, 0.9, 0.5, i.hi ? 'accent' : 'stripe');
    for (const x of [-1.6, 1.6]) k.box(0.25, 0.35, 0.18, x, 0.5, 1.2, 'dark');
    k.box(0.5, 0.3, 0.06, 0, 4.2, -0.15, 'led');
  },
  balanca(k) { k.box(0.5, 1.05, 0.4, 0, 0, 0, 'body', { r: 0.05 }); const s = k.sub(0, 1.05, 0); s.g.rotation.x = -0.4; s.box(0.48, 0.34, 0.05, 0, 0, 0, 'dark', { r: 0.02 }); s.box(0.42, 0.28, 0.01, 0, 0.03, 0.03, 'screen', { scr: 'app' }); },
  painel_solar(k, i) {
    const rows = Math.max(1, Math.min(8, i.n ?? 3)), cols = 6;
    for (let r = 0; r < rows; r++) {
      const z = -((rows - 1) * 1.5) / 2 + r * 1.5;
      for (let c = 0; c < cols; c++) {
        const x = -((cols - 1) * 1.08) / 2 + c * 1.08;
        k.panel(1.04, 1.6, x, 1.05, z, 0.42);
      }
      for (const x of [-2.6, 0, 2.6]) { k.box(0.07, 1.25, 0.07, x, 0, z - 0.45, 'metal'); k.box(0.07, 0.6, 0.07, x, 0, z + 0.45, 'metal'); }
    }
  },
  tracker(k) {
    k.cyl(0.12, 1.9, 0, 0, 0, 'metal'); k.cyl(0.35, 0.12, 0, 0, 0, 'concrete');
    k.box(0.3, 0.3, 0.3, 0, 1.85, 0, 'dark');
    for (let c = 0; c < 3; c++) for (let r = 0; r < 2; r++) k.panel(1.18, 1.0, -1.22 + c * 1.22, 2.2 + r * 0.5 - 0.25, -0.5 + r * 1.0, 0.55);
  },
  carport(k, i) {
    const bays = Math.max(1, Math.min(6, i.n ?? 3)), W = bays * 2.7;
    for (let b = 0; b <= bays; b += Math.max(1, Math.floor(bays / 2))) k.box(0.2, 3.1, 0.2, -W / 2 + b * 2.7, 0, -1.6, 'metal');
    k.box(0.2, 3.1, 0.2, W / 2, 0, -1.6, 'metal');
    const roof = k.sub(0, 3.2, -0.2); roof.g.rotation.x = 0.1;
    roof.box(W + 0.4, 0.12, 5.2, 0, -0.12, 0, i.hi ? 'accent' : 'metal');
    for (let c = 0; c < Math.round(W / 1.05); c++) for (let r = 0; r < 3; r++) roof.panel(1.0, 1.6, -W / 2 + 0.53 + c * 1.05, 0.02, -1.7 + r * 1.7, 0);
    for (let b = 0; b <= bays; b++) k.box(0.08, 0.01, 4.6, -W / 2 + b * 2.7, 0, 0.4, 'line');
    for (let b = 0; b < bays; b++) { if (b % 2 === 0) { const c = k.sub(-W / 2 + 1.35 + b * 2.7, 0, 0.6); B.carro(c, { id: '', t: 'carro', x: 0, z: 0 }); } const ch = k.sub(-W / 2 + 0.55 + b * 2.7, 0, -1.2); B.carregador(ch, { id: '', t: 'carregador', x: 0, z: 0, hi: true }); }
  },
  inversor(k, i) { k.box(0.1, 1.0, 0.1, -0.25, 0, -0.1, 'metal'); k.box(0.1, 1.0, 0.1, 0.25, 0, -0.1, 'metal'); k.box(0.75, 0.9, 0.35, 0, 0.3, 0.05, 'body', { r: 0.05 }); k.box(0.75, 0.12, 0.36, 0, 0.95, 0.05, i.hi === false ? 'body2' : 'accent', { r: 0.03 }); k.box(0.22, 0.14, 0.02, 0, 0.7, 0.23, 'screen', { scr: 'app' }); for (let l = 0; l < 3; l++) k.box(0.04, 0.04, 0.02, -0.08 + l * 0.08, 0.55, 0.23, 'led'); },
  bateria(k, i) {
    const m: MatKey = i.hi ? 'accent' : 'body';
    k.box(6.06, 2.6, 2.44, 0, 0.2, 0, m, { r: 0.04 });
    for (let r = 0; r < 22; r++) { k.box(0.06, 2.3, 0.03, -2.8 + r * 0.27, 0.35, 1.23, 'body2'); k.box(0.06, 2.3, 0.03, -2.8 + r * 0.27, 0.35, -1.23, 'body2'); }
    for (let d = 0; d < 4; d++) { k.box(1.2, 2.2, 0.04, -2.2 + d * 1.45, 0.4, 1.25, 'body', { r: 0.02 }); k.box(0.04, 1.9, 0.05, -2.2 + d * 1.45, 0.55, 1.27, 'dark'); k.box(0.36, 0.24, 0.02, -2.5 + d * 1.45, 1.9, 1.28, 'led'); }
    k.box(0.9, 0.9, 0.04, 2.55, 1.0, -1.25, 'accent', { r: 0.06 });
    for (const x of [-2.6, 2.6]) k.box(0.4, 0.2, 2.3, x, 0, 0, 'concrete');
    k.box(1.2, 0.35, 1.2, 1.6, 2.8, 0, 'body2', { r: 0.04 }); k.cyl(0.4, 0.04, 1.6, 3.15, 0, 'dark');
  },
  torre(k) {
    const H = 15, legs: [number, number][] = [[-1.6, -1.2], [1.6, -1.2], [1.6, 1.2], [-1.6, 1.2]];
    const at = (j: number, y: number): V3 => { const t = y / H, s = 1 - t * 0.78; return [legs[j][0] * s, y, legs[j][1] * s]; };
    for (let j = 0; j < 4; j++) k.rod(at(j, 0), at(j, H), 0.07, 'metal');
    for (let y = 0; y < H - 1; y += 1.6) for (let j = 0; j < 4; j++) { k.rod(at(j, y), at((j + 1) % 4, y + 1.6), 0.03, 'metal'); k.rod(at((j + 1) % 4, y), at(j, y + 1.6), 0.03, 'metal'); k.rod(at(j, y + 1.6), at((j + 1) % 4, y + 1.6), 0.035, 'metal'); }
    for (const [y, w] of [[H - 5, 4.6], [H - 2.6, 3.4], [H - 0.4, 2.2]] as const) {
      k.rod([-w, y, 0], [w, y, 0], 0.06, 'metal');
      for (const x of [-w + 0.2, w - 0.2]) { k.cyl(0.08, 0.7, x, y - 0.75, 0, 'body2', { seg: 8 }); }
    }
    for (const [x, z] of legs) k.box(0.9, 0.3, 0.9, x, 0, z, 'concrete');
  },
  poste(k) { k.cyl(0.13, 7, 0, 0, 0, 'wood', { r2: 0.17, seg: 10 }); k.box(1.8, 0.12, 0.12, 0, 6.4, 0, 'wood'); for (const x of [-0.75, 0, 0.75]) k.cyl(0.05, 0.25, x, 6.52, 0, 'body2', { seg: 8 }); k.cyl(0.3, 0.6, 0.35, 5.2, 0.25, 'body2', { seg: 12 }); },
  turbina(k, i) {
    k.cyl(0.32, 20, 0, 0, 0, 'body', { r2: 0.6, seg: 24 });
    k.box(0.9, 0.9, 2.6, 0, 20, -0.3, 'body', { r: 0.25 });
    const rot = k.sub(0, 20.45, 1.15); rot.g.userData.spin = i.on !== false ? 1 : 0;
    rot.ball(0.42, 0, 0, 0.1, 'body', [1, 1, 1.4]);
    for (let b = 0; b < 3; b++) {
      const bl = rot.sub(); bl.g.rotation.z = (b / 3) * Math.PI * 2;
      bl.box(0.42, 8.4, 0.12, 0, 0.3, 0, 'body', { r: 0.05 });
      bl.box(0.36, 1.6, 0.13, 0, 7.1, 0, i.hi === false ? 'body' : 'accent', { r: 0.05 });
    }
    k.cyl(1.4, 0.3, 0, 0, 0, 'concrete', { seg: 20 });
  },
  carregador(k, i) {
    k.box(0.6, 0.12, 0.45, 0, 0, 0, 'concrete', { r: 0.03 });
    k.box(0.42, 1.55, 0.28, 0, 0.1, 0, i.hi === false ? 'body' : 'accent', { r: 0.08 });
    k.box(0.3, 0.22, 0.02, 0, 1.2, 0.145, 'screen', { scr: 'app' });
    k.box(0.3, 0.4, 0.04, 0, 0.55, 0.15, 'body', { r: 0.04 });
    k.cyl(0.03, 0.5, 0.25, 0.6, 0.1, 'dark', { axis: 'x' });
  },
  transformador(k, i) {
    k.box(2.2, 0.2, 1.8, 0, 0, 0, 'concrete');
    k.box(1.6, 1.4, 1.1, 0, 0.2, 0, i.hi ? 'accent' : 'body2', { r: 0.04 });
    for (let f = 0; f < 8; f++) { k.box(0.04, 1.1, 0.3, -0.7 + f * 0.2, 0.35, 0.68, 'metal'); k.box(0.04, 1.1, 0.3, -0.7 + f * 0.2, 0.35, -0.68, 'metal'); }
    for (const x of [-0.45, 0, 0.45]) { k.cyl(0.07, 0.5, x, 1.6, 0, 'body', { seg: 8 }); k.cyl(0.11, 0.06, x, 1.8, 0, 'body', { seg: 8 }); }
  },
  medidor(k) { k.cyl(0.06, 0.9, 0, 0, 0, 'metal'); k.box(0.6, 0.7, 0.3, 0, 0.6, 0, 'body', { r: 0.04 }); k.box(0.28, 0.16, 0.02, 0, 0.95, 0.16, 'screen', { scr: 'app' }); k.box(0.06, 0.06, 0.02, 0.18, 0.75, 0.16, 'led'); },
  predio(k, i) {
    const n = Math.max(2, Math.min(20, i.n ?? 7)), fh = 3, W = 9, D = 8;
    for (let f = 0; f < n; f++) {
      const y = f * fh;
      k.box(W, 0.3, D, 0, y, 0, 'body');
      k.box(W - 0.3, fh - 0.3, D - 0.3, 0, y + 0.3, 0, 'glass');
      for (const z of [D / 2 - 0.1, -D / 2 + 0.1]) windowsBand(k, W - 0.4, y + 0.7, 1.7, z, 6);
      for (let c = 0; c < 4; c++) { k.box(0.25, fh - 0.3, 0.25, -W / 2 + 0.15 + c * ((W - 0.3) / 3), y + 0.3, D / 2 - 0.15, 'body'); k.box(0.25, fh - 0.3, 0.25, -W / 2 + 0.15 + c * ((W - 0.3) / 3), y + 0.3, -D / 2 + 0.15, 'body'); }
    }
    k.box(W, 0.4, D, 0, n * fh, 0, 'body', { r: 0.04 });
    k.box(2.4, 1.6, 2, 2, n * fh + 0.4, -1.5, 'body2', { r: 0.05 });
    roofSolar(k, W - 4, D - 1, n * fh + 0.4, i.solar ?? 0);
    k.box(3, 2.4, 0.3, 0, 0, D / 2 + 0.1, 'glass');
  },
  torre_vidro(k, i) {
    // Referência: torre em corte com núcleo de concreto em grelha, pele de vidro azul, andares de baixo abertos e praça com escadaria.
    const n = Math.max(4, Math.min(24, i.n ?? 10)), fh = 3.2, W = 12, D = 10, base = 1.0;
    k.box(26, base, 22, 0, 0, 2, 'concrete');
    for (let s = 0; s < 8; s++) k.box(10, 0.125, 0.45, 4, base - (s + 1) * 0.125, 11 + s * 0.45, 'concrete');
    for (const [x, z, sc] of [[-10, 9, 0.8], [10.5, 10, 0.7], [-11, -6, 0.75], [11, -5, 0.6]] as const) tree(k, x, z, sc);
    for (let b = 0; b < 3; b++) k.box(2.2, 0.45, 0.6, -6 + b * 3.4, base, 9.5, 'wood');
    const H = base + n * fh;
    // bloco A: concreto em grelha (lado esquerdo)
    const ax = -W / 2 + 2.6;
    for (let f = 0; f < n; f++) {
      const y = base + f * fh;
      k.box(5.2, 0.4, D, ax, y, 0, 'concrete');
      if (f < 2) continue;
      for (const z of [D / 2, -D / 2]) for (let c = 0; c < 3; c++) k.box(1.2, fh - 0.8, 0.08, ax - 1.6 + c * 1.6, y + 0.6, z, 'window');
      for (let c = 0; c < 4; c++) k.box(0.32, fh - 0.4, 0.32, ax - 2.45 + c * 1.63, y + 0.4, D / 2 - 0.1, 'concrete');
      for (let c = 0; c < 5; c++) k.box(0.08, fh - 0.8, 1.6, ax - 2.6, y + 0.6, -D / 2 + 1 + c * 2, 'window');
      k.box(5.2, 0.4, 0.3, ax, y + fh - 0.4, D / 2 - 0.05, 'concrete');
    }
    // bloco B: vidro azul com montantes, mais alto; alguns andares cortados mostrando o interior
    const bx = W / 2 - 3.2, bn = n + 2;
    for (let f = 0; f < bn; f++) {
      const y = base + f * fh, cut = f >= 1 && f <= 2 || f === Math.floor(bn * 0.55);
      k.box(6.4, 0.32, D, bx, y, 0, 'concrete');
      if (cut) {
        desk(k.sub(bx - 1, y + 0.32, 1.5), 0, 0, 0, 2);
        desk(k.sub(bx + 1.4, y + 0.32, -1.5), 0, 0, Math.PI, 1);
        pottedPlant(k.sub(bx + 2.6, y + 0.32, 3.6), 0, 0, 1.2);
        for (let c = 0; c < 4; c++) k.box(0.22, fh - 0.32, 0.22, bx - 2.9 + c * 1.95, y + 0.32, D / 2 - 0.2, 'concrete');
        continue;
      }
      k.box(6.3, fh - 0.32, 0.06, bx, y + 0.32, D / 2, 'glass');
      k.box(0.06, fh - 0.32, D, bx + 3.2, y + 0.32, 0, 'glass');
      for (let c = 0; c <= 5; c++) k.box(0.07, fh - 0.32, 0.1, bx - 3.15 + c * 1.26, y + 0.32, D / 2 + 0.02, 'metal');
      for (let c = 0; c <= 7; c++) k.box(0.1, fh - 0.32, 0.07, bx + 3.22, y + 0.32, -D / 2 + c * (D / 7), 'metal');
      k.box(6.4, 0.08, 0.12, bx, y + fh * 0.5, D / 2 + 0.03, 'metal');
    }
    k.box(6.6, 0.5, D + 0.2, bx, base + bn * fh, 0, 'concrete');
    k.box(5.4, 0.5, D + 0.2, ax, H, 0, 'concrete');
    k.box(2.2, 1.6, 2.4, bx - 1, base + bn * fh + 0.5, -2, 'body2'); k.box(1.4, 1.2, 1.4, ax, H + 0.5, 2, 'body2');
    // térreo aberto: pilotis e recepção de vidro
    for (let c = 0; c < 5; c++) k.cyl(0.25, fh * 2 - 0.4, -W / 2 + 0.6 + c * 2.7, base, D / 2 + 1.2, 'concrete', { seg: 12 });
    k.box(10, fh - 0.4, 0.06, 0, base, D / 2 - 0.6, 'glass');
    // cotas vermelhas (linhas de projeto)
    const top = base + bn * fh;
    k.rod([W / 2 + 2.5, base, D / 2 + 1], [W / 2 + 2.5, top, D / 2 + 1], 0.04, 'red');
    for (const y of [base, base + fh * 2, top]) k.rod([W / 2 + 1.8, y, D / 2 + 1], [W / 2 + 3.2, y, D / 2 + 1], 0.04, 'red');
    k.rod([-W / 2 - 3, base, -D / 2 - 2], [-W / 2 - 3, base, D / 2 + 6], 0.03, 'red');
    k.rod([-W / 2 - 3, base + 0.02, D / 2 + 6], [W / 2 + 4, base + 0.02, D / 2 + 6], 0.03, 'red');
  },
  hospital(k, i) {
    k.box(12, 9, 7, 0, 0, -1, 'body', { r: 0.05 });
    for (let f = 0; f < 3; f++) { windowsBand(k, 11, 1 + f * 2.8, 1.4, 2.52, 8); windowsBand(k, 11, 1 + f * 2.8, 1.4, -4.52, 8); }
    k.box(5, 5, 4, 3, 0, 4, 'body', { r: 0.05 }); windowsBand(k, 4.5, 1.6, 1.4, 6.02, 3, 3);
    k.box(4, 0.25, 2.4, -3, 2.6, 4, 'body2'); for (const x of [-4.6, -1.4]) k.cyl(0.1, 2.6, x, 0, 5, 'metal');
    k.box(2.4, 0.5, 0.6, 3, 5, 6.1, 'red');
    k.box(1.6, 1.6, 0.25, 3, 5.4, 6.1, 'red'); k.box(0.5, 1.6, 0.3, 3, 5.4, 6.1, 'body'); k.box(1.6, 0.5, 0.3, 3, 5.95, 6.1, 'body');
    k.box(2.6, 1.4, 1.8, -3, 9, -2, i.hi ? 'accent' : 'body2', { r: 0.05 });
    roofSolar(k, 7, 5, 9, i.solar ?? 0);
  },
  casa(k, i) {
    k.box(7, 3, 6, 0, 0, 0, 'body', { r: 0.03 });
    k.gable(7, 6, 2.4, 0, 3, 0, 'roof', 0.35);
    k.box(1, 2.1, 0.08, -1.6, 0, 3.02, 'body2'); k.box(1.4, 1.1, 0.08, 1.4, 1.2, 3.02, 'window');
    k.box(1.2, 1.0, 0.08, -1.6, 1.4, -3.02, 'window'); k.box(1.2, 1.0, 0.08, 1.6, 1.4, -3.02, 'window');
    k.box(0.6, 1.4, 0.6, 2.2, 4.2, -1, 'body2');
    k.box(3.6, 0.15, 1.6, 1.2, 0, 3.8, 'concrete');
    if (i.solar) { const r = k.sub(0, 3, 0); for (let c = 0; c < 4; c++) r.panel(1.0, 1.6, -2 + c * 1.2, 1.3, 1.6, 0.68); }
  },
  casa_moderna(k, i) {
    k.box(10, 0.3, 9, 0, 0, 0, 'concrete');
    k.box(8, 3, 6, -0.5, 0.3, -0.8, 'body', { r: 0.02 });
    k.box(7.8, 2.6, 0.06, -0.5, 0.4, 2.23, 'glass');
    k.box(9, 0.3, 7, 0.3, 3.3, -0.3, 'body');
    k.box(6.5, 2.7, 5.4, 0.8, 3.6, -1.1, 'body', { r: 0.02 });
    k.box(6.3, 2.4, 0.06, 0.8, 3.7, 1.62, 'glass');
    k.box(9, 1.0, 0.06, 0.3, 3.6, 3.15, 'glass');
    for (let c = 0; c <= 5; c++) k.box(0.07, 2.6, 0.09, -4.4 + c * 1.56, 0.4, 2.26, 'dark');
    for (let c = 0; c <= 4; c++) k.box(0.07, 2.4, 0.09, -2.35 + c * 1.57, 3.7, 1.65, 'dark');
    k.box(7.8, 0.08, 0.1, -0.5, 2.95, 2.27, 'dark'); k.box(6.3, 0.08, 0.1, 0.8, 6.05, 1.66, 'dark');
    k.box(0.3, 2.7, 5.4, 4.2, 3.6, -1.1, 'dark');
    k.box(7.2, 0.35, 6.2, 0.8, 6.3, -1.1, 'body');
    const rows = i.solar ?? 3; for (let r = 0; r < Math.min(3, rows); r++) for (let c = 0; c < 4; c++) k.panel(1.4, 1.2, -1.5 + c * 1.5, 6.95, -3.2 + r * 1.5, 0.12);
    k.box(2.6, 0.5, 0.9, -3.4, 0.3, 3.6, 'concrete'); pottedPlant(k, -3.4, 3.6, 1.4);
    tree(k, 3.8, 3.2, 0.7);
    for (let s = 0; s < 3; s++) k.box(2, 0.15, 0.35, -4.4, 0.15 * s, 4.2 + s * 0.35, 'concrete');
  },
  fabrica(k, i) {
    k.box(14, 5, 10, 0, 0, 0, 'body', { r: 0.03 });
    for (let t = 0; t < 4; t++) {
      const x = -7 + 1.75 + t * 3.5;
      const s = k.sub(x, 5, 0);
      const shape = new THREE.Shape([new THREE.Vector2(-1.75, 0), new THREE.Vector2(1.75, 0), new THREE.Vector2(1.75, 2.4)]);
      const g = new THREE.ExtrudeGeometry(shape, { depth: 10, bevelEnabled: false }); g.translate(0, 0, -5);
      const m = new THREE.Mesh(g, PLACEHOLDER); m.userData.m = 'body'; m.castShadow = m.receiveShadow = true; s.g.add(m);
      s.box(0.06, 2.2, 9.6, 1.72, 0, 0, 'glass');
    }
    k.box(3.2, 3.6, 0.1, -3, 0, 5.02, 'red'); for (let s = 0; s < 10; s++) k.box(3.2, 0.02, 0.12, -3, 0.2 + s * 0.34, 5.04, 'line');
    k.box(1, 2.1, 0.1, 2.5, 0, 5.02, 'red');
    windowsBand(k, 6, 3.3, 0.9, 5.02, 5, 3.5);
    k.cyl(0.5, 4, 5.5, 5, -3, 'body2');
    roofSolar(k, 6, 8, 7.4, i.solar ?? 0);
  },
  armazem(k, i) {
    const W = 24, D = 14, H = 7;
    k.box(W, H, D, 0, 0, 0, 'body', { r: 0.04 });
    k.box(W + 0.2, 0.5, D + 0.2, 0, H, 0, 'body2', { r: 0.04 });
    for (let d = 0; d < 5; d++) { k.box(3, 3.6, 0.1, -9 + d * 4.5, 0, D / 2 + 0.02, i.hi ? 'accent' : 'body2'); for (let s = 0; s < 10; s++) k.box(3, 0.02, 0.12, -9 + d * 4.5, 0.2 + s * 0.34, D / 2 + 0.04, 'line'); k.box(3.4, 1.0, 1.4, -9 + d * 4.5, 0, D / 2 + 0.7, 'concrete'); }
    windowsBand(k, W - 2, 5, 1, D / 2 + 0.02, 12); windowsBand(k, W - 2, 5, 1, -D / 2 - 0.02, 12);
    roofSolar(k, W - 1, D - 1, H + 0.5, i.solar ?? 0);
  },
  loja(k, i) {
    k.box(10, 4.2, 8, 0, 0, 0, 'body', { r: 0.03 });
    k.box(8, 2.8, 0.06, 0, 0.2, 4.02, 'glass'); k.box(10.4, 0.8, 1.8, 0, 3.4, 4.6, i.hi ? 'accent' : 'body2');
    k.box(4, 0.6, 0.1, 0, 4.25, 4.05, 'accent');
    roofSolar(k, 9, 7, 4.2, i.solar ?? 0);
  },
  carro(k, i) {
    const m: MatKey = i.hi ? 'accent' : 'body2';
    k.box(1.8, 0.65, 4.3, 0, 0.3, 0, m, { r: 0.2 });
    k.box(1.6, 0.55, 2.2, 0, 0.85, -0.2, 'glass', { r: 0.2 });
    k.box(1.62, 0.08, 1.9, 0, 1.35, -0.25, m, { r: 0.04 });
    for (const z of [1.35, -1.35]) for (const x of [-0.82, 0.82]) wheel(k, x, 0.33, z, 0.33, 0.22);
  },
  arvore(k, i) { tree(k, 0, 0, i.s ? 1 : 1); },
  planta(k) { pottedPlant(k, 0, 0, 1.3); },
  lago(k) { k.box(6, 0.2, 4, 0, 0, 0, 'concrete', { r: 0.1 }); k.box(5.6, 0.06, 3.6, 0, 0.18, 0, 'water', { r: 0.03 }); },
  celulas(k, i) {
    const n = Math.max(1, Math.min(6, i.n ?? 3));
    k.box(n * 0.75 + 0.3, 0.12, 1.1, 0, 0, 0, 'body2', { r: 0.04 });
    for (let c = 0; c < n; c++) {
      const x = -((n - 1) * 0.75) / 2 + c * 0.75;
      k.cyl(0.32, 1.7, x, 0.12, 0, i.hi === false ? 'body' : 'accent', { seg: 28 });
      k.cyl(0.33, 0.1, x, 0.12, 0, 'body', { seg: 28 });
      k.cyl(0.33, 0.12, x, 1.7, 0, 'body', { seg: 28 });
      k.cyl(0.12, 0.12, x, 1.82, 0, 'metal', { seg: 14 });
      k.box(0.12, 0.5, 0.02, x, 0.8, 0.32, 'body');
    }
  },
  selo(k, i) {
    const h = Math.max(2, Math.min(12, i.n ?? 5));
    k.cyl(0.03, h - 0.9, 0, 0, 0, 'line', { seg: 6 });
    k.cyl(0.18, 0.02, 0, 0, 0, 'accent', { seg: 18 });
    const b = k.sub(0, h, 0);
    b.cyl(0.95, 0.16, 0, 0, 0, i.hi === false ? 'body2' : 'accent', { axis: 'z', seg: 40 });
    b.cyl(0.72, 0.18, 0, 0, 0.01, 'body', { axis: 'z', seg: 40 });
    b.cyl(0.6, 0.2, 0, 0, 0.02, i.hi === false ? 'body2' : 'accent', { axis: 'z', seg: 40 });
    // raio no meio
    b.box(0.16, 0.55, 0.06, 0.05, -0.05, 0.12, 'body', { rz: -0.5 });
    b.box(0.16, 0.55, 0.06, -0.05, -0.45, 0.12, 'body', { rz: -0.5 });
    b.box(0.34, 0.12, 0.06, 0, -0.18, 0.12, 'body');
  },
  /* ---- peças de construção: cada uma com a sua medida, para montar parte por parte ---- */
  bloco(k, i) { const { w, h, d } = kitDims(i); k.box(w, h, d, 0, 0, 0, kmat(i, 'parede'), { r: 0.006 }); },
  caixa(k, i) { const { w, h, d } = kitDims(i); const e = nivelEstoque(i); if (e) pilha(k, e.desenhadas, w, h, d); else box3(k, w, h, d, 0, 0, 0); },
  parede(k, i) { const { w, h, d } = kitDims(i); k.box(w, h, d, 0, 0, 0, kmat(i, 'parede')); },
  parede_porta(k, i) {
    const { w, h, d } = kitDims(i), m = kmat(i, 'parede');
    const pw = Math.min(0.9, w * 0.5), ph = Math.min(2.1, h * 0.8), lado = (w - pw) / 2;
    if (lado > 0.01) { k.box(lado, h, d, -w / 2 + lado / 2, 0, 0, m); k.box(lado, h, d, w / 2 - lado / 2, 0, 0, m); }
    if (h - ph > 0.01) k.box(pw, h - ph, d, 0, ph, 0, m);
    k.box(pw - 0.06, ph - 0.03, Math.min(0.05, d * 0.5), 0, 0, 0, 'wood');
  },
  parede_janela(k, i) {
    const { w, h, d } = kitDims(i), m = kmat(i, 'parede');
    const jw = Math.min(1.6, w * 0.5), base = Math.min(0.95, h * 0.35), jh = Math.min(1.2, h * 0.42), lado = (w - jw) / 2;
    if (lado > 0.01) { k.box(lado, h, d, -w / 2 + lado / 2, 0, 0, m); k.box(lado, h, d, w / 2 - lado / 2, 0, 0, m); }
    k.box(jw, base, d, 0, 0, 0, m);
    if (h - base - jh > 0.01) k.box(jw, h - base - jh, d, 0, base + jh, 0, m);
    k.box(jw, jh, Math.min(0.03, d * 0.4), 0, base, 0, 'window');
  },
  piso(k, i) { const { w, h, d } = kitDims(i); k.box(w, h, d, 0, 0, 0, kmat(i, 'concreto')); },
  telhado(k, i) { const { w, h, d } = kitDims(i); k.gable(w, d, h, 0, 0, 0, kmat(i, 'telha'), 0); },
  telhado_agua(k, i) {
    const { w, h, d } = kitDims(i);
    const g = geo(`ta${q(w)},${q(d)},${q(h)}`, () => {
      const e = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(-d / 2, h)]), { depth: w, bevelEnabled: false });
      e.translate(0, 0, -w / 2); e.rotateY(Math.PI / 2); return e;
    });
    const mesh = new THREE.Mesh(g, PLACEHOLDER); mesh.userData.m = kmat(i, 'telha'); mesh.castShadow = true; mesh.receiveShadow = true; k.g.add(mesh);
  },
  pilar(k, i) { const { w, h, d } = kitDims(i); k.box(w, h, d, 0, 0, 0, kmat(i, 'concreto')); },
  viga(k, i) { const { w, h, d } = kitDims(i); k.box(w, h, d, 0, 0, 0, kmat(i, 'concreto')); },
  escada(k, i) {
    const { w, h, d } = kitDims(i), n = Math.max(2, Math.min(30, Math.round(h / 0.18))), hs = h / n, ds = d / n, m = kmat(i, 'concreto');
    for (let j = 0; j < n; j++) k.box(w, hs * (j + 1), ds, 0, 0, d / 2 - ds * (j + 0.5), m);
  },
  placa_solar(k, i) {
    const { w, d } = kitDims(i), tilt = (Math.max(0, Math.min(80, i.inc ?? 15)) * Math.PI) / 180;
    k.panel(w, d, 0, Math.sin(tilt) * d / 2 + 0.04, 0, tilt);
  },
};

const KMAT: Record<KitMat, MatKey> = { parede: 'body', concreto: 'concrete', madeira: 'wood', metal: 'metal', vidro: 'glass', telha: 'roof', destaque: 'accent', escuro: 'dark' };
/** Material de uma peça de construção: o escolhido, a cor de destaque quando em destaque, ou o padrão da peça. */
function kmat(i: SceneItem, padrao: KitMat): MatKey { return i.hi ? 'accent' : KMAT[i.mat ?? padrao] ?? 'body'; }

/** Monta uma peça. O grupo traz userData.id e userData.top (altura do rótulo). */
export function buildProp(i: SceneItem): THREE.Group {
  const g = new THREE.Group();
  const k = new Kit(g);
  try { B[i.t](k, i); } catch { k.box(1, 1, 1, 0, 0, 0, 'body'); }
  g.rotation.y = ((i.ry ?? 0) * Math.PI) / 180;
  const s = i.s ?? 1; g.scale.setScalar(s);
  g.userData.id = i.id;
  const box = new THREE.Box3().setFromObject(g);
  g.userData.top = PROPS[i.t].kit ? box.max.y : Math.max(PROPS[i.t].h * s * 0.6, box.max.y);
  return g;
}
