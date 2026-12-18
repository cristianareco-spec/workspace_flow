import * as THREE from 'three';
import { COVERS, FRAME_COLORS, PROFILES, type Cover, type FrameColor, type Part, type Profile, type V3 } from '../data/build';
import { fabricTex, floorTex, ribTex, solarTex } from './textures';

/** Caixa genérica (paredes, móveis, pisos de plantas baixas). */
export type Box3D = { c: V3; s: V3; color: string; mat?: 'parede' | 'vidro' | 'madeira' | 'metal' | 'tecido' | 'piso'; floor?: string; opacity?: number; ry?: number; noShadow?: boolean };
export type Glow3D = { p: V3; color: string; on: boolean; r?: number };
export type SceneSpec = {
  parts?: Part[];
  boxes?: Box3D[];
  glows?: Glow3D[];
  frame?: Profile; frameColor?: FrameColor;
  landscape?: boolean;
  /** Tamanho do terreno ao redor (m). */
  site?: { w: number; d: number };
};

function rnd(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpD = new THREE.Vector3();

/** Matriz de uma peça linear de a até b (geometria unitária ao longo de Y). */
function beamMatrix(a: V3, b: V3, size: number): THREE.Matrix4 | null {
  tmpD.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = tmpD.length();
  if (len < 1e-4) return null;
  tmpQ.setFromUnitVectors(UP, tmpD.clone().normalize());
  tmpP.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  tmpS.set(size, len, size);
  return tmpM.compose(tmpP, tmpQ, tmpS).clone();
}

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], mats: THREE.Matrix4[], colors?: THREE.Color[], shadow = true): THREE.InstancedMesh | null {
  if (!mats.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, mats.length);
  mats.forEach((x, i) => { m.setMatrixAt(i, x); if (colors) m.setColorAt(i, colors[i]); });
  m.castShadow = shadow; m.receiveShadow = true;
  m.instanceMatrix.needsUpdate = true;
  return m;
}

/** Polígono plano 3D → malha (triangulação em leque; UV em metros no plano). */
function polyGeometry(pts: V3[]): THREE.BufferGeometry {
  const v = pts.map((p) => new THREE.Vector3(...p));
  const n = new THREE.Vector3();
  for (let i = 0; i < v.length; i++) { const a = v[i], c = v[(i + 1) % v.length]; n.x += (a.y - c.y) * (a.z + c.z); n.y += (a.z - c.z) * (a.x + c.x); n.z += (a.x - c.x) * (a.y + c.y); }
  n.normalize();
  const u = Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(UP, n).normalize();
  const w = new THREE.Vector3().crossVectors(n, u).normalize();
  const pos: number[] = [], uv: number[] = [];
  for (let i = 1; i < v.length - 1; i++) for (const p of [v[0], v[i], v[i + 1]]) { pos.push(p.x, p.y, p.z); uv.push(p.dot(u), p.dot(w)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

const coverMats = new Map<string, THREE.Material>();
export function coverMaterial(c: Cover): THREE.Material {
  const hit = coverMats.get(c);
  if (hit) return hit;
  const k = COVERS[c].kind;
  let m: THREE.Material;
  if (k === 'vidro') m = new THREE.MeshPhysicalMaterial({ color: c === 'vidro-laminado' ? '#D8ECEB' : '#E6F2F6', metalness: 0, roughness: 0.04, transmission: 0.9, thickness: 0.02, ior: 1.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide, envMapIntensity: 1.2, depthWrite: false });
  else if (k === 'poli') m = new THREE.MeshPhysicalMaterial({ color: '#EAF2F5', roughness: 0.35, transmission: 0.55, thickness: 0.01, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  else if (k === 'filme') m = new THREE.MeshStandardMaterial({ color: '#F4F8F9', roughness: 0.5, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  else if (k === 'telha') { const t = ribTex().clone(); t.needsUpdate = true; t.repeat.set(4, 1); m = new THREE.MeshStandardMaterial({ color: c === 'telha-termica' ? '#C9CED4' : '#9EA6AE', metalness: 0.55, roughness: 0.42, bumpMap: t, bumpScale: 2, side: THREE.DoubleSide }); }
  else if (k === 'lona') m = new THREE.MeshStandardMaterial({ map: fabricTex(), color: '#FFFFFF', roughness: 0.88, side: THREE.DoubleSide });
  else m = new THREE.MeshStandardMaterial({ color: '#1F2C22', roughness: 0.9, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
  coverMats.set(c, m);
  return m;
}

function frameMaterial(fc: FrameColor, prof: Profile): THREE.MeshStandardMaterial {
  const wood = !PROFILES[prof].metal || fc === 'madeira';
  return new THREE.MeshStandardMaterial({ color: FRAME_COLORS[fc], metalness: wood ? 0 : fc === 'galvanizado' ? 0.85 : 0.5, roughness: wood ? 0.75 : fc === 'galvanizado' ? 0.32 : 0.45 });
}

/* ---------- Plantas (instanciadas: folhas, frutos, caules, tutores e vasos) ---------- */

let leafGeo: THREE.BufferGeometry | null = null;
function leafGeometry(): THREE.BufferGeometry {
  if (leafGeo) return leafGeo;
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(0.35, 0.25, 0.3, 0.75, 0, 1); s.bezierCurveTo(-0.3, 0.75, -0.35, 0.25, 0, 0);
  const g = new THREE.ShapeGeometry(s, 6);
  // Curvatura leve da folha.
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setZ(i, -0.18 * y * y + 0.12 * x * x); }
  g.computeVertexNormals();
  leafGeo = g;
  return g;
}

type Acc = { leaves: THREE.Matrix4[]; leafC: THREE.Color[]; fruit: THREE.Matrix4[]; fruitC: THREE.Color[]; stem: THREE.Matrix4[]; stake: THREE.Matrix4[]; pot: THREE.Matrix4[] };

function addLeaf(acc: Acc, base: THREE.Vector3, yaw: number, pitch: number, size: number, color: THREE.Color) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + pitch, yaw, 0, 'YXZ'));
  acc.leaves.push(new THREE.Matrix4().compose(base, q, new THREE.Vector3(size, size, size)));
  acc.leafC.push(color);
}

function plant(acc: Acc, p: V3, crop: string, s: number, r: () => number) {
  const o = new THREE.Vector3(...p);
  const green = (l: number) => new THREE.Color().setHSL(0.27 + r() * 0.06, 0.55 + r() * 0.15, l + r() * 0.06);
  if (crop === 'tomate') {
    const h = 1.5 * s;
    acc.stake.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(0.05, 0.9, 0)), new THREE.Quaternion(), new THREE.Vector3(0.025, 1.8, 0.025)));
    acc.stem.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(0, h / 2, 0)), new THREE.Quaternion(), new THREE.Vector3(0.025, h, 0.025)));
    for (let i = 0; i < 16; i++) { const y = 0.15 + (i / 16) * h; addLeaf(acc, o.clone().add(new THREE.Vector3(0, y, 0)), i * 2.4 + r(), 0.5 + r() * 0.4, 0.22 * (1.1 - i / 32), green(0.25)); }
    for (let i = 0; i < 7; i++) {
      const y = 0.4 + r() * h * 0.6, a = r() * Math.PI * 2;
      acc.fruit.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(Math.cos(a) * 0.12, y, Math.sin(a) * 0.12)), new THREE.Quaternion(), new THREE.Vector3(0.045, 0.04, 0.045)));
      acc.fruitC.push(new THREE.Color().setHSL(r() < 0.25 ? 0.25 : 0.0 + r() * 0.03, 0.8, 0.42));
    }
  } else if (crop === 'alface') {
    for (let i = 0; i < 14; i++) addLeaf(acc, o.clone().add(new THREE.Vector3(0, 0.02 + i * 0.006, 0)), i * 2.2 + r(), 1.05 - i * 0.05, 0.13 * s * (1.2 - i / 30), new THREE.Color().setHSL(0.24 + r() * 0.04, 0.6, 0.45 + r() * 0.1));
  } else if (crop === 'morango') {
    acc.pot.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(0, 0.08, 0)), new THREE.Quaternion(), new THREE.Vector3(0.16, 0.16, 0.16)));
    for (let i = 0; i < 9; i++) addLeaf(acc, o.clone().add(new THREE.Vector3(0, 0.17, 0)), i * 0.7 + r(), 0.9, 0.09 * s, green(0.3));
    for (let i = 0; i < 4; i++) { const a = r() * 6.28; acc.fruit.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(Math.cos(a) * 0.1, 0.12, Math.sin(a) * 0.1)), new THREE.Quaternion(), new THREE.Vector3(0.022, 0.028, 0.022))); acc.fruitC.push(new THREE.Color('#C8202E')); }
  } else if (crop === 'flores') {
    acc.pot.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(0, 0.12, 0)), new THREE.Quaternion(), new THREE.Vector3(0.24, 0.24, 0.24)));
    const hue = [0.92, 0.12, 0.78, 0.0, 0.58][Math.floor(r() * 5)];
    for (let i = 0; i < 8; i++) addLeaf(acc, o.clone().add(new THREE.Vector3(0, 0.25, 0)), i * 0.8, 0.6, 0.12 * s, green(0.28));
    for (let i = 0; i < 7; i++) { const a = r() * 6.28, rr = r() * 0.1; acc.fruit.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(Math.cos(a) * rr, 0.38 + r() * 0.15, Math.sin(a) * rr)), new THREE.Quaternion(), new THREE.Vector3(0.04, 0.03, 0.04))); acc.fruitC.push(new THREE.Color().setHSL(hue + r() * 0.04, 0.75, 0.6)); }
  } else {
    // Folhagens em vaso de barro.
    acc.pot.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(0, 0.15, 0)), new THREE.Quaternion(), new THREE.Vector3(0.3, 0.3, 0.3)));
    for (let i = 0; i < 9; i++) addLeaf(acc, o.clone().add(new THREE.Vector3(0, 0.3, 0)), i * 0.7 + r(), 0.15 + r() * 0.45, 0.42 * s, green(0.22));
  }
}

let potGeo: THREE.BufferGeometry | null = null;
const potGeometry = () => (potGeo ??= new THREE.CylinderGeometry(0.5, 0.36, 1, 16));

/** Árvores e arbustos ao redor do terreno (paisagem). */
function landscape(group: THREE.Group, w: number, d: number) {
  const r = rnd(42);
  const trunkM: THREE.Matrix4[] = [], leafM: THREE.Matrix4[] = [], leafC: THREE.Color[] = [];
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.3;
    const rad = Math.max(w, d) / 2 + 3 + r() * 6;
    const x = Math.cos(a) * rad * (w / Math.max(w, d) * 0.5 + 0.6), z = Math.sin(a) * rad * (d / Math.max(w, d) * 0.5 + 0.6);
    const h = 2.5 + r() * 3.5, autumn = r() < 0.3;
    // Nada entre a câmera isométrica (+x, +z) e a estrutura.
    if (Math.cos(a) > -0.15 && Math.sin(a) > -0.15) continue;
    trunkM.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h * 0.35, z), new THREE.Quaternion(), new THREE.Vector3(0.18 + h * 0.02, h * 0.7, 0.18 + h * 0.02)));
    for (let k = 0; k < 5; k++) {
      const s = h * (0.28 + r() * 0.14);
      leafM.push(new THREE.Matrix4().compose(new THREE.Vector3(x + (r() - 0.5) * h * 0.35, h * (0.65 + r() * 0.3), z + (r() - 0.5) * h * 0.35), new THREE.Quaternion().setFromEuler(new THREE.Euler(r(), r(), r())), new THREE.Vector3(s, s * 0.9, s)));
      leafC.push(autumn ? new THREE.Color().setHSL(0.08 + r() * 0.05, 0.75, 0.34) : new THREE.Color().setHSL(0.27 + r() * 0.07, 0.6, 0.16 + r() * 0.08));
    }
  }
  const t = instanced(new THREE.CylinderGeometry(0.4, 0.5, 1, 7), new THREE.MeshStandardMaterial({ color: '#5B4330', roughness: 0.9 }), trunkM);
  const l = instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85, flatShading: true }), leafM, leafC);
  for (const m of [t, l]) if (m) { m.userData.decor = true; group.add(m); }
}

/** Monta a cena da estrutura (ou de uma planta baixa) a partir das peças. */
export function buildGroup(spec: SceneSpec): { group: THREE.Group; covers: THREE.Object3D[]; lamps: { pos: THREE.Vector3; mesh: THREE.Mesh; color: string; on: boolean }[] } {
  const group = new THREE.Group();
  const covers: THREE.Object3D[] = [];
  const lamps: { pos: THREE.Vector3; mesh: THREE.Mesh; color: string; on: boolean }[] = [];
  const parts = spec.parts ?? [];
  const prof = spec.frame ?? 'metalon-50';
  const pf = PROFILES[prof];
  const fmat = frameMaterial(spec.frameColor ?? 'galvanizado', prof);

  // Estrutura (instanciada por tipo de seção).
  const beams: THREE.Matrix4[] = [], slim: THREE.Matrix4[] = [];
  for (const p of parts) if (p.t === 'beam') {
    const m = beamMatrix(p.a, p.b, p.role === 'ripa' ? pf.size * 0.6 : p.role === 'suporte' ? 0.05 : pf.size);
    if (m) (p.role === 'terca' || p.role === 'ripa' ? slim : beams).push(m);
  }
  const geo = pf.round ? new THREE.CylinderGeometry(0.5, 0.5, 1, 12) : new THREE.BoxGeometry(1, 1, 1);
  for (const list of [beams, slim]) { const m = instanced(geo, fmat, list); if (m) group.add(m); }

  // Fechamentos.
  for (const p of parts) if (p.t === 'panel') {
    const mesh = new THREE.Mesh(polyGeometry(p.pts), coverMaterial(p.cover));
    const k = COVERS[p.cover].kind;
    mesh.castShadow = k === 'telha' || k === 'lona' || k === 'tela';
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    group.add(mesh); covers.push(mesh);
  }

  // Piso.
  for (const p of parts) if (p.t === 'floor') {
    const t = floorTex(p.floor).clone(); t.needsUpdate = true; t.repeat.set(p.w / (p.floor === 'deck' ? 1.2 : 1), p.d / (p.floor === 'deck' ? 1.2 : 1));
    const m = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.3, 0.06, p.d + 0.3), new THREE.MeshStandardMaterial({ map: t, roughness: p.floor === 'concreto' ? 0.8 : 0.95 }));
    m.position.y = 0.03; m.receiveShadow = true;
    group.add(m);
  }

  // Plantas.
  const r = rnd(7);
  const acc: Acc = { leaves: [], leafC: [], fruit: [], fruitC: [], stem: [], stake: [], pot: [] };
  for (const p of parts) if (p.t === 'plant') plant(acc, [p.p[0], p.p[1] + 0.06, p.p[2]], p.crop, p.s, r);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.65, side: THREE.DoubleSide });
  for (const m of [
    instanced(leafGeometry(), leafMat, acc.leaves, acc.leafC),
    instanced(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.35 }), acc.fruit, acc.fruitC),
    instanced(new THREE.CylinderGeometry(0.5, 0.5, 1, 6), new THREE.MeshStandardMaterial({ color: '#4C7A2B', roughness: 0.8 }), acc.stem),
    instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#A58157', roughness: 0.9 }), acc.stake),
    instanced(potGeometry(), new THREE.MeshStandardMaterial({ color: '#B5653B', roughness: 0.85 }), acc.pot),
  ]) if (m) group.add(m);

  // Bancadas (tampo + pés).
  const benchM: THREE.Matrix4[] = [], legM: THREE.Matrix4[] = [];
  for (const p of parts) if (p.t === 'bench') {
    benchM.push(new THREE.Matrix4().compose(new THREE.Vector3(p.p[0], p.h - 0.03, p.p[2]), new THREE.Quaternion(), new THREE.Vector3(p.w, 0.06, p.d)));
    const n = Math.max(2, Math.ceil(p.d / 1.5) + 1);
    for (let i = 0; i < n; i++) for (const sx of [-1, 1]) legM.push(new THREE.Matrix4().compose(new THREE.Vector3(p.p[0] + sx * (p.w / 2 - 0.04), (p.h - 0.06) / 2, p.p[2] - p.d / 2 + (i * p.d) / (n - 1)), new THREE.Quaternion(), new THREE.Vector3(0.04, p.h - 0.06, 0.04)));
  }
  for (const m of [instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#8E9AA6', metalness: 0.6, roughness: 0.4 }), benchM), instanced(new THREE.BoxGeometry(1, 1, 1), fmat, legM)]) if (m) group.add(m);

  // Tubos de irrigação.
  const pipeM: THREE.Matrix4[] = [];
  for (const p of parts) if (p.t === 'pipe') { const m = beamMatrix(p.a, p.b, 0.02); if (m) pipeM.push(m); }
  const pipes = instanced(new THREE.CylinderGeometry(0.5, 0.5, 1, 6), new THREE.MeshStandardMaterial({ color: '#1E1E1E', roughness: 0.6 }), pipeM, undefined, false);
  if (pipes) group.add(pipes);

  // Placas solares.
  const solarM: THREE.Matrix4[] = [];
  for (const p of parts) if (p.t === 'solar') solarM.push(new THREE.Matrix4().compose(new THREE.Vector3(...p.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx, p.ry, p.rz ?? 0, 'ZYX')), new THREE.Vector3(p.w, 0.04, p.h)));
  if (solarM.length) {
    const top = new THREE.MeshPhysicalMaterial({ map: solarTex(), metalness: 0.25, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
    const side = new THREE.MeshStandardMaterial({ color: '#C3C8CE', metalness: 0.85, roughness: 0.3 });
    const m = instanced(new THREE.BoxGeometry(1, 1, 1), [side, side, top, side, side, side], solarM);
    if (m) group.add(m);
  }

  // Luminárias.
  const shade = new THREE.MeshStandardMaterial({ color: '#2B2D31', metalness: 0.4, roughness: 0.5 });
  for (const p of parts) if (p.t === 'light') {
    const g = new THREE.Group(); g.position.set(...p.p);
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 16, 1, true), shade); s.position.y = 0.05; g.add(s);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: '#FFF3D6', emissive: '#FFD9A0', emissiveIntensity: 0 }));
    g.add(bulb); group.add(g);
    lamps.push({ pos: new THREE.Vector3(...p.p), mesh: bulb, color: '#FFD9A0', on: true });
  }

  // Caixas genéricas (plantas baixas).
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const boxMats = new Map<string, THREE.Material>();
  for (const b of spec.boxes ?? []) {
    const key = `${b.mat}-${b.color}-${b.opacity ?? 1}-${b.floor ?? ''}`;
    let mat = boxMats.get(key);
    if (!mat) {
      if (b.mat === 'vidro') mat = new THREE.MeshPhysicalMaterial({ color: '#DCEFF5', roughness: 0.05, transmission: 0.85, thickness: 0.02, transparent: true, opacity: 0.5, depthWrite: false });
      else if (b.floor) { const t = floorTex(b.floor).clone(); t.needsUpdate = true; t.repeat.set(b.s[0], b.s[2]); mat = new THREE.MeshStandardMaterial({ map: t, color: b.color, roughness: 0.85 }); }
      else mat = new THREE.MeshStandardMaterial({ color: b.color, roughness: b.mat === 'metal' ? 0.35 : b.mat === 'madeira' ? 0.7 : 0.85, metalness: b.mat === 'metal' ? 0.7 : 0, transparent: (b.opacity ?? 1) < 1, opacity: b.opacity ?? 1 });
      boxMats.set(key, mat);
    }
    const m = new THREE.Mesh(boxGeo, mat);
    m.position.set(...b.c); m.scale.set(...b.s); if (b.ry) m.rotation.y = b.ry;
    m.castShadow = !b.noShadow && b.mat !== 'vidro'; m.receiveShadow = true;
    if (b.mat === 'parede' || b.mat === 'vidro') covers.push(m);
    group.add(m);
  }
  for (const gl of spec.glows ?? []) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(gl.r ?? 0.08, 12, 8), new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: gl.color, emissiveIntensity: 0 }));
    bulb.position.set(...gl.p); group.add(bulb);
    lamps.push({ pos: new THREE.Vector3(...gl.p), mesh: bulb, color: gl.color, on: gl.on });
  }

  if (spec.landscape && spec.site) landscape(group, spec.site.w, spec.site.d);
  return { group, covers, lamps };
}
