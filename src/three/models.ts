import * as THREE from 'three';
import { COVERS, MAT_COLOR, FRAME_COLORS, PROFILES, type Cover, type FrameColor, type Mat, type Part, type Profile, type V3 } from '../data/build';
import { cropInfo } from '../data/crops';
import { corrugTex, fabricTex, floorTex, meshTex, ribTex, shingleTex, sidingTex, solarTex, stoneTex } from './textures';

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
  else if (k === 'madeira') m = new THREE.MeshStandardMaterial({ map: sidingTex(c === 'tabua-verde' ? '#5F6E5C' : c === 'tabua-cinza' ? '#B8B4AA' : '#A9733F'), roughness: 0.8, side: THREE.DoubleSide });
  else if (k === 'shingle') { const t = shingleTex('#3F4448').clone(); t.needsUpdate = true; t.repeat.set(2, 2); m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide }); }
  else if (k === 'grama') { const t = floorTex('grama').clone(); t.needsUpdate = true; t.repeat.set(1, 1); m = new THREE.MeshStandardMaterial({ map: t, color: '#CFE3B5', roughness: 0.95, side: THREE.DoubleSide }); }
  else if (k === 'pedra') m = new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 0.95, side: THREE.DoubleSide });
  else if (k === 'grade') { const t = meshTex().clone(); t.needsUpdate = true; t.repeat.set(4, 4); m = new THREE.MeshStandardMaterial({ map: t, color: '#C9CED3', metalness: 0.6, roughness: 0.4, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }); }
  else if (k === 'chapa') { const t = corrugTex().clone(); t.needsUpdate = true; t.repeat.set(3, 1); m = new THREE.MeshStandardMaterial({ map: t, metalness: 0.45, roughness: 0.55, side: THREE.DoubleSide }); }
  else m = new THREE.MeshStandardMaterial({ color: '#1F2C22', roughness: 0.9, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
  coverMats.set(c, m);
  return m;
}

function frameMaterial(fc: FrameColor, prof: Profile): THREE.MeshStandardMaterial {
  const wood = !PROFILES[prof].metal || fc === 'madeira';
  return new THREE.MeshStandardMaterial({ color: FRAME_COLORS[fc], metalness: wood ? 0 : fc === 'galvanizado' ? 0.85 : 0.5, roughness: wood ? 0.75 : fc === 'galvanizado' ? 0.32 : 0.45 });
}

/** Materiais das peças sólidas. */
const SOLID = MAT_COLOR;
const solidMats = new Map<string, THREE.Material>();
function solidMaterial(m: Mat): THREE.Material {
  const hit = solidMats.get(m);
  if (hit) return hit;
  const c = SOLID[m] ?? '#999999';
  let mat: THREE.Material;
  if (m === 'tanque') mat = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, transmission: 0.35, transparent: true, opacity: 0.62, depthWrite: false });
  else if (m === 'agua') mat = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false });
  else if (m === 'vidro' || m === 'pote') mat = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, transmission: 0.8, transparent: true, opacity: 0.5, depthWrite: false });
  else if (m === 'led' || m === 'tela-led') mat = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6, roughness: 0.4 });
  else if (m === 'pedra') { const tx = stoneTex().clone(); tx.needsUpdate = true; tx.repeat.set(2, 2); mat = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.95 }); }
  else if (m === 'grama') { const t = floorTex('grama').clone(); t.needsUpdate = true; t.repeat.set(4, 4); mat = new THREE.MeshStandardMaterial({ map: t, color: '#D8EBC2', roughness: 0.95 }); }
  else if (m === 'chapa') { const t = corrugTex().clone(); t.needsUpdate = true; mat = new THREE.MeshStandardMaterial({ map: t, metalness: 0.45, roughness: 0.55 }); }
  else {
    const metal = m === 'metal' || m === 'latao' || m === 'preto';
    mat = new THREE.MeshStandardMaterial({ color: c, roughness: metal ? 0.4 : m === 'barril' || m === 'pvc' || m === 'vermelho' || m === 'amarelo' || m === 'azul' ? 0.5 : 0.85, metalness: m === 'metal' || m === 'latao' ? 0.7 : m === 'preto' ? 0.3 : 0 });
  }
  solidMats.set(m, mat);
  return mat;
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

type Acc = { leaves: THREE.Matrix4[]; leafC: THREE.Color[]; fruit: THREE.Matrix4[]; fruitC: THREE.Color[]; stem: THREE.Matrix4[]; stemC?: THREE.Color[]; stake: THREE.Matrix4[]; pot: THREE.Matrix4[] };

function addLeaf(acc: Acc, base: THREE.Vector3, yaw: number, pitch: number, size: number, color: THREE.Color) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + pitch, yaw, 0, 'YXZ'));
  acc.leaves.push(new THREE.Matrix4().compose(base, q, new THREE.Vector3(size, size, size)));
  acc.leafC.push(color);
}

function fruitAt(acc: Acc, pos: THREE.Vector3, size: THREE.Vector3, color: THREE.Color, q?: THREE.Quaternion) {
  acc.fruit.push(new THREE.Matrix4().compose(pos, q ?? new THREE.Quaternion(), size));
  acc.fruitC.push(color);
}

/** Uma planta: tomate, folhas, ervas, bulbos, raízes, arbustos com frutos, trepadeiras, rasteiras, morango, flores. */
function plant(acc: Acc, p: V3, crop: string, s: number, r: () => number, bed = false, climb?: number) {
  const o = new THREE.Vector3(...p);
  const info = cropInfo(crop);
  const hue = info?.folha ?? 0.27;
  const green = (l: number) => new THREE.Color().setHSL(hue + r() * 0.05, 0.55 + r() * 0.15, l + r() * 0.06);
  const main = new THREE.Color(info?.cor ?? '#4C8A2E');
  const up = (y: number) => o.clone().add(new THREE.Vector3(0, y, 0));
  const form = info?.forma ?? (crop === 'flores' ? 'flor' : 'folhagem');
  const H = (info?.alt ?? 0.3) * s;

  if (form === 'tomate') {
    const h = Math.min(climb ?? 1.6, info?.alt ?? 1.5) * s;
    if (!climb) acc.stake.push(new THREE.Matrix4().compose(up(0.9), new THREE.Quaternion(), new THREE.Vector3(0.025, 1.8, 0.025)).premultiply(new THREE.Matrix4().makeTranslation(0.05, 0, 0)));
    acc.stem.push(new THREE.Matrix4().compose(up(h / 2), new THREE.Quaternion(), new THREE.Vector3(0.025, h, 0.025)));
    for (let i = 0; i < 16; i++) { const y = 0.15 + (i / 16) * h; addLeaf(acc, up(y), i * 2.4 + r(), 0.5 + r() * 0.4, 0.22 * (1.1 - i / 32), green(0.25)); }
    const cherry = crop === 'tomatecereja', n = cherry ? 12 : 7;
    for (let i = 0; i < n; i++) {
      const y = 0.4 + r() * h * 0.6, a = r() * Math.PI * 2, k = cherry ? 0.025 : 0.045;
      fruitAt(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * 0.12, y, Math.sin(a) * 0.12)), new THREE.Vector3(k, k * 0.9, k), r() < 0.25 ? new THREE.Color('#7CB342') : main.clone().offsetHSL(r() * 0.02, 0, 0));
    }
  } else if (form === 'roseta') {
    const n = 12 + Math.floor(r() * 4), big = (info?.alt ?? 0.25) * 0.55 * s;
    const stems = crop === 'acelga';
    for (let i = 0; i < n; i++) {
      const a = i * 2.2 + r(), pitch = 1.05 - i * 0.05;
      addLeaf(acc, up(0.02 + i * 0.006), a, pitch, big * (1.2 - i / 30), green(crop === 'alface' ? 0.45 : crop === 'couve' ? 0.22 : 0.3));
      if (stems && i % 2 === 0) acc.stem.push(new THREE.Matrix4().compose(o.clone().add(new THREE.Vector3(Math.cos(a) * 0.04, big * 0.3, Math.sin(a) * 0.04)), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4)), new THREE.Vector3(0.02, big * 0.6, 0.02)));
    }
    if (stems) for (let i = 0; i < 4; i++) fruitAt(acc, up(0.05 + i * 0.03), new THREE.Vector3(0.012, 0.06, 0.012), main.clone());
  } else if (form === 'cabeca') {
    for (let i = 0; i < 9; i++) addLeaf(acc, up(0.03), i * 0.7 + r(), 0.85 + r() * 0.3, 0.2 * s, green(0.3));
    const k = 0.09 * s;
    fruitAt(acc, up(0.08 + k * 0.6), new THREE.Vector3(k, k * 0.8, k), main.clone());
    if (crop === 'brocolis') for (let i = 0; i < 6; i++) { const a = i; fruitAt(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * k * 0.6, 0.1 + k, Math.sin(a) * k * 0.6)), new THREE.Vector3(k * 0.45, k * 0.4, k * 0.45), main.clone().offsetHSL(0, 0, -0.04)); }
  } else if (form === 'tufo') {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, rr = r() * 0.06 * s, y = 0.03 + r() * H * 0.8;
      addLeaf(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr)), a, 0.3 + r() * 0.6, (0.06 + r() * 0.05) * (crop === 'manjericao' || crop === 'hortela' ? 1.3 : 1) * s, green(0.3));
    }
    acc.stem.push(new THREE.Matrix4().compose(up(H * 0.35), new THREE.Quaternion(), new THREE.Vector3(0.012, H * 0.7, 0.012)));
  } else if (form === 'fios') {
    const n = crop === 'cebolinha' ? 14 : 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r(), lean = 0.08 + r() * 0.18, h = H * (0.7 + r() * 0.3);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * lean, 0, -Math.cos(a) * lean));
      acc.stem.push(new THREE.Matrix4().compose(up(h / 2), q, new THREE.Vector3(crop === 'alhoporo' ? 0.03 : 0.012, h, crop === 'alhoporo' ? 0.012 : 0.012)));
    }
    if (crop === 'cebola' || crop === 'alho') fruitAt(acc, up(0.03), new THREE.Vector3(0.05 * s, 0.04 * s, 0.05 * s), main.clone());
    if (crop === 'alhoporo') fruitAt(acc, up(0.08), new THREE.Vector3(0.035, 0.1, 0.035), main.clone());
    if (crop === 'cebolinha' && r() < 0.5) for (let i = 0; i < 3; i++) fruitAt(acc, o.clone().add(new THREE.Vector3((r() - 0.5) * 0.08, H, (r() - 0.5) * 0.08)), new THREE.Vector3(0.025, 0.025, 0.025), main.clone());
  } else if (form === 'raiz') {
    for (let i = 0; i < 9; i++) addLeaf(acc, up(0.03), i * 0.7 + r(), 0.25 + r() * 0.3, (crop === 'cenoura' ? 0.12 : 0.1) * s, green(crop === 'beterraba' ? 0.24 : 0.32));
    const k = crop === 'rabanete' ? 0.03 : crop === 'beterraba' ? 0.045 : 0.025;
    fruitAt(acc, up(0.01), new THREE.Vector3(k, crop === 'cenoura' ? 0.05 : k, k), main.clone());
  } else if (form === 'arbusto') {
    const h = H;
    acc.stem.push(new THREE.Matrix4().compose(up(h / 2), new THREE.Quaternion(), new THREE.Vector3(0.02, h, 0.02)));
    for (let i = 0; i < 22; i++) { const a = r() * Math.PI * 2, y = h * (0.3 + r() * 0.7), rr = 0.05 + r() * 0.12 * s; addLeaf(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr)), a, 0.4 + r() * 0.5, 0.11 * s, green(0.26)); }
    if (crop !== 'batata') {
      const n = crop === 'pimenta' ? 10 : crop === 'quiabo' ? 6 : 5;
      const colors = crop === 'pimentao' ? ['#D32F2F', '#2E7D32', '#F9A825', '#E65100'] : [info?.cor ?? '#C62828'];
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, y = h * (0.3 + r() * 0.5), rr = 0.08 + r() * 0.06;
        const size = crop === 'pimenta' ? new THREE.Vector3(0.012, 0.04, 0.012) : crop === 'berinjela' ? new THREE.Vector3(0.035, 0.08, 0.035) : crop === 'quiabo' ? new THREE.Vector3(0.012, 0.05, 0.012) : new THREE.Vector3(0.04, 0.045, 0.04);
        fruitAt(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr)), size, new THREE.Color(colors[i % colors.length]), new THREE.Quaternion().setFromEuler(new THREE.Euler(crop === 'quiabo' ? 0 : Math.PI * 0.08, 0, 0)));
      }
    }
  } else if (form === 'trepadeira') {
    // Sobe pela treliça (climb) ou fica numa estaca curta.
    const h = Math.min(climb ?? 1, info?.alt ?? 1.5) * s;
    acc.stem.push(new THREE.Matrix4().compose(up(h / 2), new THREE.Quaternion(), new THREE.Vector3(0.015, h, 0.015)));
    for (let i = 0; i < 18; i++) { const y = 0.1 + (i / 18) * h, a = i * 2.3 + r(); addLeaf(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * 0.05, y, Math.sin(a) * 0.05)), a, 0.1 + r() * 0.4, (crop === 'ervilha' || crop === 'vagem' ? 0.08 : 0.16) * s, green(0.28)); }
    const big = crop === 'abobora' || crop === 'melao' || crop === 'cabaca';
    const n = big ? 2 : crop === 'pepino' ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const y = h * (0.3 + r() * 0.6), a = r() * Math.PI * 2;
      const size = crop === 'abobora' ? new THREE.Vector3(0.1, 0.08, 0.1) : crop === 'melao' ? new THREE.Vector3(0.08, 0.08, 0.08) : crop === 'cabaca' ? new THREE.Vector3(0.06, 0.1, 0.06) : crop === 'pepino' || crop === 'bucha' ? new THREE.Vector3(0.025, 0.1, 0.025) : new THREE.Vector3(0.008, 0.06, 0.008);
      fruitAt(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * 0.1, y - size.y, Math.sin(a) * 0.1)), size, main.clone().offsetHSL(0, 0, (r() - 0.5) * 0.08));
    }
    if (crop === 'pepino' || crop === 'abobora' || crop === 'melao') for (let i = 0; i < 3; i++) fruitAt(acc, o.clone().add(new THREE.Vector3((r() - 0.5) * 0.15, h * r(), (r() - 0.5) * 0.15)), new THREE.Vector3(0.02, 0.012, 0.02), new THREE.Color('#F9D648'));
  } else if (form === 'rasteira') {
    for (let i = 0; i < 12; i++) { const a = r() * Math.PI * 2, rr = r() * 0.35 * s; addLeaf(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * rr, 0.05 + r() * 0.15, Math.sin(a) * rr)), a, 0.9 + r() * 0.3, 0.2 * s, green(0.27)); }
    const size = crop === 'melancia' ? new THREE.Vector3(0.14, 0.12, 0.2) : new THREE.Vector3(0.04, 0.04, 0.16);
    fruitAt(acc, o.clone().add(new THREE.Vector3(0.15, size.y, 0.1)), size, main.clone());
  } else if (form === 'micro') {
    for (let i = 0; i < 26; i++) addLeaf(acc, o.clone().add(new THREE.Vector3((r() - 0.5) * 0.1, 0.03 + r() * 0.04, (r() - 0.5) * 0.1)), r() * 6.3, 0.4 + r() * 0.5, 0.03, green(0.38));
  } else if (form === 'morango') {
    if (!bed) acc.pot.push(new THREE.Matrix4().compose(up(0.08), new THREE.Quaternion(), new THREE.Vector3(0.16, 0.16, 0.16)));
    const base = bed ? 0.02 : 0.17;
    for (let i = 0; i < 9; i++) addLeaf(acc, up(base), i * 0.7 + r(), 0.9, 0.09 * s, green(0.3));
    for (let i = 0; i < 4; i++) { const a = r() * 6.28; fruitAt(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * 0.1, base - 0.04, Math.sin(a) * 0.1)), new THREE.Vector3(0.022, 0.028, 0.022), new THREE.Color(i === 3 ? '#F2F2E6' : '#C8202E')); }
  } else if (form === 'flor') {
    if (!bed) acc.pot.push(new THREE.Matrix4().compose(up(0.12), new THREE.Quaternion(), new THREE.Vector3(0.24, 0.24, 0.24)));
    const base = bed ? 0.02 : 0.25, fh = info ? info.alt * s : 0.3;
    const fhue = info ? new THREE.Color(info.cor) : new THREE.Color().setHSL([0.92, 0.12, 0.78, 0.0, 0.58][Math.floor(r() * 5)], 0.75, 0.6);
    for (let i = 0; i < 8; i++) addLeaf(acc, up(base), i * 0.8, 0.6, 0.12 * s, green(0.28));
    for (let i = 0; i < 7; i++) { const a = r() * 6.28, rr = r() * 0.1; fruitAt(acc, o.clone().add(new THREE.Vector3(Math.cos(a) * rr, base + fh * 0.4 + r() * fh * 0.5, Math.sin(a) * rr)), new THREE.Vector3(0.04, 0.03, 0.04), fhue.clone().offsetHSL(r() * 0.04, 0, 0)); }
  } else {
    // Folhagens em vaso de barro.
    if (!bed) acc.pot.push(new THREE.Matrix4().compose(up(0.15), new THREE.Quaternion(), new THREE.Vector3(0.3, 0.3, 0.3)));
    for (let i = 0; i < 9; i++) addLeaf(acc, up(bed ? 0.02 : 0.3), i * 0.7 + r(), 0.15 + r() * 0.45, 0.42 * s, green(0.22));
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
  for (const p of parts) if (p.t === 'plant') plant(acc, [p.p[0], p.p[1] + (p.bed ? 0 : 0.06), p.p[2]], p.crop, p.s, r, p.bed, p.climb);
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

  // Peças sólidas das estruturas de madeira, horta e sítio (instanciadas por material).
  const solid = new Map<string, { geo: THREE.BufferGeometry; mat: Mat; wall: boolean; m: THREE.Matrix4[] }>();
  const put = (key: string, geo: () => THREE.BufferGeometry, mat: Mat, wall: boolean, m: THREE.Matrix4) => {
    let g = solid.get(key);
    if (!g) { g = { geo: geo(), mat, wall, m: [] }; solid.set(key, g); }
    g.m.push(m);
  };
  const qAxis = (axis?: 'x' | 'y' | 'z') => axis === 'x' ? new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)) : axis === 'z' ? new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)) : new THREE.Quaternion();
  for (const p of parts) {
    if (p.t === 'box') {
      const q = new THREE.Quaternion().setFromEuler(p.rot ? new THREE.Euler(...p.rot) : new THREE.Euler(0, p.ry ?? 0, 0));
      put(`b:${p.mat}:${p.wall ? 1 : 0}`, () => new THREE.BoxGeometry(1, 1, 1), p.mat, !!p.wall, new THREE.Matrix4().compose(new THREE.Vector3(...p.c), q, new THREE.Vector3(...p.s)));
    } else if (p.t === 'cyl') {
      const ratio = Math.round(((p.r2 ?? p.r) / p.r) * 20) / 20, seg = p.seg ?? 14;
      const start = p.half ? (p.axis === 'z' ? (p.half === 'up' ? Math.PI / 2 : Math.PI * 1.5) : (p.half === 'up' ? 0 : Math.PI)) : 0;
      put(`c:${p.mat}:${ratio}:${seg}:${p.half ?? ''}:${p.axis ?? 'y'}:${p.wall ? 1 : 0}`, () => new THREE.CylinderGeometry(ratio, 1, 1, seg, 1, false, start, p.half ? Math.PI : Math.PI * 2), p.mat, !!p.wall,
        new THREE.Matrix4().compose(new THREE.Vector3(...p.c), qAxis(p.axis), new THREE.Vector3(p.r, p.h, p.r)));
    } else if (p.t === 'ball') put(`s:${p.mat}`, () => new THREE.SphereGeometry(1, 12, 9), p.mat, false, new THREE.Matrix4().compose(new THREE.Vector3(...p.c), new THREE.Quaternion(), new THREE.Vector3(...p.s)));
    else if (p.t === 'wire') { const m = beamMatrix(p.a, p.b, 0.008); if (m) put(`w:${p.mat ?? 'metal'}`, () => new THREE.CylinderGeometry(0.5, 0.5, 1, 4), p.mat ?? 'metal', false, m); }
  }
  for (const g of solid.values()) {
    const mesh = instanced(g.geo, solidMaterial(g.mat), g.m, undefined, g.mat !== 'tanque' && g.mat !== 'agua' && g.mat !== 'vidro' && g.mat !== 'led');
    if (!mesh) continue;
    if (g.mat === 'tanque' || g.mat === 'agua' || g.mat === 'vidro' || g.mat === 'pote') mesh.renderOrder = 3;
    group.add(mesh);
    if (g.wall) covers.push(mesh);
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
