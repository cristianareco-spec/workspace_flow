/**
 * Cena 3D: monta plataformas, peças e ligações; materiais por estilo (maquete branca, realista,
 * escuro neon, traço) e cor de destaque; câmera isométrica (ortográfica) ou em perspectiva de qualquer
 * ângulo; fluxo animado nas ligações; turbinas girando.
 *
 * Dois usos:
 *  - renderSceneImage: foto da cena (fundo transparente) para o card no quadro, com a posição de cada
 *    rótulo na imagem — um só contexto WebGL para todos os cards;
 *  - createSceneViewer: estúdio interativo (girar, aproximar, escolher e arrastar peças).
 */
import * as THREE from 'three';
import { criarAmbiente, T_FOTO, type Ambiente } from './ambiente';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { platTop, type SceneData, type SceneItem, type SceneLink, type ScenePlat, type SceneStyle } from '../data/scene';
import { buildProp, type MatKey } from './props';
import { solarTex } from './textures';

export type SceneAnchor = { id: string; kind: 'item' | 'plat'; label?: string; sub?: string; hi?: boolean; n: number; x: number; y: number; visible: boolean };

/* ---------------- materiais ---------------- */
const screenTexCache = new Map<string, THREE.CanvasTexture>();
function screenTex(kind: string, accent: string, dark: boolean) {
  const key = `${kind}|${accent}|${dark}`;
  let t = screenTexCache.get(key);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const g = c.getContext('2d')!;
  const bg = dark ? '#0E1420' : '#F7F9FB', ink = dark ? '#3A4A63' : '#D5DCE5', soft = dark ? '#1C2638' : '#E9EEF3';
  g.fillStyle = bg; g.fillRect(0, 0, 256, 160);
  if (kind === 'doc') {
    g.fillStyle = ink; for (let i = 0; i < 9; i++) g.fillRect(16, 16 + i * 15, i % 3 === 2 ? 140 : 220, 6);
    g.fillStyle = accent; g.fillRect(16, 16, 90, 8);
  } else if (kind === 'app') {
    g.fillStyle = accent; g.fillRect(0, 0, 256, 26);
    g.fillStyle = soft; for (let i = 0; i < 4; i++) g.fillRect(14, 38 + i * 30, 228, 22);
    g.fillStyle = accent; for (let i = 0; i < 4; i++) g.fillRect(20, 44 + i * 30, 10, 10);
  } else if (kind === 'code') {
    const cols = [accent, '#7AA2F7', '#E0AF68', ink];
    for (let i = 0; i < 9; i++) { g.fillStyle = cols[i % 4]; g.fillRect(16 + (i % 3) * 14, 14 + i * 15, 60 + ((i * 37) % 120), 6); }
  } else {
    // painel: cartões, barras e linha
    g.fillStyle = soft; g.fillRect(10, 10, 74, 40); g.fillRect(91, 10, 74, 40); g.fillRect(172, 10, 74, 40);
    g.fillStyle = accent; g.fillRect(16, 34, 40, 8); g.fillStyle = ink; g.fillRect(97, 34, 50, 8); g.fillRect(178, 34, 30, 8);
    g.fillStyle = soft; g.fillRect(10, 58, 150, 92); g.fillRect(168, 58, 78, 92);
    const vals = kind === 'chart' ? [30, 55, 42, 70, 60, 82, 74] : [40, 62, 50, 78, 66, 88, 72];
    vals.forEach((v, i) => { g.fillStyle = i === 5 ? accent : ink; g.fillRect(20 + i * 19, 142 - v, 11, v); });
    g.strokeStyle = accent; g.lineWidth = 3; g.beginPath();
    g.arc(207, 104, 26, -Math.PI / 2, Math.PI * 0.9); g.stroke();
    g.strokeStyle = ink; g.beginPath(); g.arc(207, 104, 26, Math.PI * 0.9, Math.PI * 1.5); g.stroke();
  }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  screenTexCache.set(key, t);
  return t;
}

type Mats = { get(m: MatKey, scr?: string): THREE.Material; line: THREE.LineBasicMaterial | null; dispose(): void };
function makeMats(style: SceneStyle, accent: string): Mats {
  const all: THREE.Material[] = [];
  const std = (o: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial(o); all.push(m); return m; };
  const phys = (o: THREE.MeshPhysicalMaterialParameters) => { const m = new THREE.MeshPhysicalMaterial(o); all.push(m); return m; };
  const acc = new THREE.Color(accent);
  const dark = style === 'neon';
  let map: Record<string, THREE.Material>;
  if (style === 'realista') {
    const sol = solarTex();
    map = {
      body: std({ color: '#E9ECEF', roughness: 0.5, metalness: 0.05 }), body2: std({ color: '#B9C0C8', roughness: 0.55, metalness: 0.2 }),
      dark: std({ color: '#2B3038', roughness: 0.45, metalness: 0.3 }), metal: std({ color: '#A7AFB8', roughness: 0.35, metalness: 0.8 }),
      glass: phys({ color: '#9FC6DA', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.38, transmission: 0.2 }),
      accent: std({ color: acc, roughness: 0.4, metalness: 0.1 }), led: std({ color: acc, emissive: acc, emissiveIntensity: 1.6 }),
      solar: phys({ map: sol, metalness: 0.3, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }),
      wood: std({ color: '#B98A5A', roughness: 0.85 }), card: std({ color: '#C79A62', roughness: 0.9 }), tire: std({ color: '#1C1E22', roughness: 0.9 }),
      skin: std({ color: '#E2B48F', roughness: 0.7 }), shirt: std({ color: acc, roughness: 0.75 }), pants: std({ color: '#2E3440', roughness: 0.8 }), hair: std({ color: '#3B2A20', roughness: 0.8 }),
      leaf: std({ color: '#5E9A48', roughness: 0.85, flatShading: true }), trunk: std({ color: '#7A5A3C', roughness: 0.9 }), road: std({ color: '#5B6068', roughness: 0.95 }),
      concrete: std({ color: '#C9CBC8', roughness: 0.92 }), window: std({ color: '#7FA7C2', roughness: 0.15, metalness: 0.4, emissive: '#2A4155', emissiveIntensity: 0.2 }),
      water: phys({ color: '#4E9CC8', roughness: 0.05, transparent: true, opacity: 0.8 }), roof: std({ color: '#8C4B3A', roughness: 0.8 }),
      red: std({ color: '#D7392F', roughness: 0.6 }), line: std({ color: '#7D858F', roughness: 0.8 }), grass: std({ color: '#86B06A', roughness: 1 }), stripe: std({ color: acc, roughness: 0.5 }),
    };
  } else if (dark) {
    const base = std({ color: '#121A2A', roughness: 0.6, metalness: 0.2 });
    const base2 = std({ color: '#1A2438', roughness: 0.6, metalness: 0.2 });
    const glow = std({ color: acc, emissive: acc, emissiveIntensity: 1.2 });
    map = {
      body: base, body2: base2, dark: std({ color: '#0A0F18', roughness: 0.6 }), metal: base2, glass: std({ color: acc, transparent: true, opacity: 0.08, emissive: acc, emissiveIntensity: 0.3, depthWrite: false }),
      accent: glow, led: glow, solar: std({ color: '#0F1F3A', emissive: acc, emissiveIntensity: 0.15, roughness: 0.3 }), wood: base2, card: base2, tire: base, skin: base2, shirt: glow, pants: base, hair: base,
      leaf: std({ color: '#12301F', emissive: acc, emissiveIntensity: 0.12, flatShading: true }), trunk: base2, road: base, concrete: base, window: std({ color: '#1B2A44', emissive: acc, emissiveIntensity: 0.35 }),
      water: std({ color: '#0E2A45', emissive: acc, emissiveIntensity: 0.15 }), roof: base2, red: glow, line: base2, grass: base, stripe: glow,
    };
  } else {
    // maquete branca e traço: branco com um só destaque (referências da arquitetura de dados e da comunidade solar)
    const tr = style === 'traco';
    const white = std({ color: '#FFFFFF', roughness: 0.75 });
    const soft = std({ color: tr ? '#FFFFFF' : '#E8EBEF', roughness: 0.8 });
    const mid = std({ color: tr ? '#FFFFFF' : '#C9CED6', roughness: 0.7 });
    const darkM = std({ color: tr ? '#2A2E35' : '#4A5160', roughness: 0.6 });
    const accM = std({ color: acc, roughness: 0.55 });
    const ledM = std({ color: acc, emissive: acc, emissiveIntensity: 0.9 });
    const sol = solarTex();
    map = {
      body: white, body2: soft, dark: darkM, metal: mid, glass: std({ color: tr ? '#9CC3E6' : '#DCE6EE', transparent: true, opacity: tr ? 0.42 : 0.45, roughness: 0.1, depthWrite: false }),
      accent: accM, led: ledM, solar: tr ? std({ color: '#9AA3AE', roughness: 0.4 }) : phys({ map: sol, color: '#C9D4E6', roughness: 0.25, clearcoat: 0.6 }),
      wood: soft, card: tr ? white : std({ color: '#E7DCCB', roughness: 0.85 }), tire: darkM, skin: soft, shirt: accM, pants: mid, hair: darkM,
      leaf: tr ? white : std({ color: '#F1F3F0', roughness: 0.9, flatShading: true }), trunk: mid, road: soft, concrete: soft, window: tr ? white : std({ color: '#CFD8E2', roughness: 0.3 }),
      water: std({ color: tr ? '#FFFFFF' : '#D6E6F2', roughness: 0.2 }), roof: soft, red: std({ color: tr ? acc : '#E04A3A', roughness: 0.6 }), line: mid, grass: soft, stripe: accM,
    };
  }
  const scr = new Map<string, THREE.Material>();
  const line = style === 'traco' ? new THREE.LineBasicMaterial({ color: '#23262D' }) : dark ? new THREE.LineBasicMaterial({ color: acc, transparent: true, opacity: 0.85 }) : null;
  return {
    get(m, s) {
      if (m === 'screen') {
        const k = s ?? 'dash';
        let mm = scr.get(k);
        if (!mm) { mm = new THREE.MeshBasicMaterial({ map: screenTex(k, accent, dark || style === 'realista' ? true : false), toneMapped: false }); all.push(mm); scr.set(k, mm); }
        return mm;
      }
      return map[m] ?? map.body;
    },
    line,
    dispose() { all.forEach((m) => m.dispose()); line?.dispose(); },
  };
}

/* ---------------- montagem ---------------- */
const BG: Record<SceneStyle, string> = { clean: '#F3F5F7', realista: '#E7EDF2', neon: '#070B14', traco: '#FFFFFF' };
/** Cor de fundo da cena: fundo escuro vale para qualquer estilo. */
function bgOf(d: SceneData) { return d.style === 'neon' ? BG.neon : d.bg === 'escuro' ? '#0B111C' : d.bg === 'claro' ? '#FFFFFF' : BG[d.style]; }
const LINK_R: Record<string, number> = { dados: 0.05, energia: 0.06, cabo: 0.04, tubo: 0.14, agua: 0.09, rota: 0.02 };

type Built = {
  group: THREE.Group; anchors: (Omit<SceneAnchor, 'x' | 'y' | 'visible'> & { obj: THREE.Object3D })[];
  /** caixas que andam na esteira e veículos que percorrem as rotas (cena viva) */
  belts: THREE.Object3D[]; movers: { id: string; obj: THREE.Object3D; curve: THREE.Curve<THREE.Vector3>; base: THREE.Vector3; ry: number; inv: boolean }[];
  spin: THREE.Object3D[]; flows: { curve: THREE.Curve<THREE.Vector3>; dots: THREE.Mesh[] }[];
  pick: Map<string, THREE.Object3D>; disposables: { dispose(): void }[];
  bounds: THREE.Box3;
};

const VEICULOS = new Set<SceneItem['t']>(['van', 'caminhao', 'empilhadeira', 'carro']);
function linkEnds(l: SceneLink, items: Map<string, SceneItem>, plats: Map<string, ScenePlat>, objs: Map<string, THREE.Object3D>) {
  const at = (id: string): THREE.Vector3 => {
    const it = items.get(id);
    if (it) { const p = plats.get(it.p ?? ''); return new THREE.Vector3(it.x, platTop(p) + (it.y ?? 0) + 0.06, it.z); }
    const p = plats.get(id)!; return new THREE.Vector3(p.x, platTop(p) + 0.06, p.z);
  };
  void objs;
  return [at(l.a), at(l.b)] as const;
}

/** Rota em cotovelo (como as linhas das referências), descendo quando as alturas mudam. */
function elbow(a: THREE.Vector3, b: THREE.Vector3) {
  const pts: THREE.Vector3[] = [a.clone()];
  const dx = b.x - a.x, dz = b.z - a.z;
  if (Math.abs(a.y - b.y) > 0.1) {
    // sai pela borda, desce/sobe e segue
    const mid = new THREE.Vector3(a.x + dx / 2, a.y, a.z + dz / 2);
    pts.push(new THREE.Vector3(mid.x, a.y, a.z), new THREE.Vector3(mid.x, b.y, a.z), new THREE.Vector3(mid.x, b.y, b.z));
  } else if (Math.abs(dx) > 0.05 && Math.abs(dz) > 0.05) {
    pts.push(Math.abs(dx) >= Math.abs(dz) ? new THREE.Vector3(b.x, a.y, a.z) : new THREE.Vector3(a.x, a.y, b.z));
  }
  pts.push(b.clone());
  // cantos arredondados
  const path = new THREE.CurvePath<THREE.Vector3>();
  const R = 0.5;
  let cur = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i], next = pts[i + 1];
    if (!next) { path.add(new THREE.LineCurve3(cur, p)); break; }
    const d1 = p.clone().sub(cur), d2 = next.clone().sub(p);
    const r = Math.min(R, d1.length() / 2, d2.length() / 2);
    const p1 = p.clone().sub(d1.normalize().multiplyScalar(r)), p2 = p.clone().add(d2.normalize().multiplyScalar(r));
    if (cur.distanceTo(p1) > 1e-3) path.add(new THREE.LineCurve3(cur, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, p, p2));
    cur = p2;
  }
  return path;
}

export function buildScene(d: SceneData, mats: Mats, opts: { animated?: boolean } = {}): Built {
  const group = new THREE.Group();
  const anchors: Built['anchors'] = [];
  const spin: THREE.Object3D[] = [];
  const flows: Built['flows'] = [];
  const belts: Built['belts'] = [];
  const movers: Built['movers'] = [];
  const pick = new Map<string, THREE.Object3D>();
  const disposables: { dispose(): void }[] = [];
  const plats = new Map(d.plats.map((p) => [p.id, p]));
  const items = new Map(d.items.map((i) => [i.id, i]));
  const objs = new Map<string, THREE.Object3D>();
  let num = 0;

  // plataformas
  const tone = (t: ScenePlat['tone']): MatKey => (t === 'destaque' ? 'accent' : t === 'escuro' ? 'dark' : t === 'grama' ? 'grass' : t === 'asfalto' ? 'road' : t === 'vidro' ? 'glass' : 'body');
  for (const p of d.plats) {
    const y0 = p.y ?? 0;
    const g = new RoundedBoxGeometry(p.w, 0.3, p.d, 3, Math.min(0.35, p.w / 4, p.d / 4)); disposables.push(g);
    const m = new THREE.Mesh(g, mats.get(tone(p.tone))); m.position.set(p.x, y0 + 0.15, p.z);
    m.castShadow = true; m.receiveShadow = true; m.userData.m = tone(p.tone); m.userData.plat = p.id;
    group.add(m); objs.set(p.id, m); pick.set(p.id, m);
    // pilares quando a plataforma flutua (andares como no infográfico do data center)
    if (y0 > 0.5) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const cg = new THREE.CylinderGeometry(0.05, 0.05, y0, 6); disposables.push(cg);
      const c = new THREE.Mesh(cg, mats.get('metal')); c.position.set(p.x + sx * (p.w / 2 - 0.3), y0 / 2, p.z + sz * (p.d / 2 - 0.3)); c.userData.m = 'metal';
      group.add(c);
    }
    if (p.label) {
      const a = new THREE.Object3D(); a.position.set(p.x - p.w / 2 + 0.6, y0 + 0.3, p.z + p.d / 2 - 0.4); group.add(a);
      anchors.push({ id: p.id, kind: 'plat', label: p.label, sub: p.sub, n: ++num, obj: a });
    }
  }
  // peças
  for (const it of d.items) {
    const g = buildProp(it);
    const p = plats.get(it.p ?? '');
    g.position.set(it.x, platTop(p) + (it.y ?? 0), it.z);
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = mats.get(o.userData.m ?? 'body', o.userData.scr); if (o.userData.spin) spin.push(o); if (o.userData.belt) belts.push(o); });
    group.add(g); objs.set(it.id, g); pick.set(it.id, g);
    const a = new THREE.Object3D(); a.position.set(it.x, platTop(p) + (it.y ?? 0) + g.userData.top + 0.15, it.z); group.add(a);
    anchors.push({ id: it.id, kind: 'item', label: it.label, sub: it.sub, hi: it.hi, n: it.label ? ++num : 0, obj: a });
  }
  // ligações
  const wireMat = mats.get('dark');
  for (const l of d.links) {
    const A = items.get(l.a), Bi = items.get(l.b);
    const kind = l.kind ?? 'dados';
    // fios entre torres e postes: três cabos com catenária
    if (A && Bi && /^(torre|poste)$/.test(A.t) && /^(torre|poste)$/.test(Bi.t)) {
      const top = (i: SceneItem) => (i.t === 'torre' ? [14.4, 12.2, 10] : [6.55]);
      const arms = (i: SceneItem) => (i.t === 'torre' ? [4.4, 3.2, 2] : [0.75]);
      const ta = top(A), tb = top(Bi), aa = arms(A), ab = arms(Bi);
      const n = Math.min(ta.length, tb.length);
      for (let j = 0; j < n; j++) for (const side of [-1, 1]) {
        const pa = new THREE.Vector3(A.x + side * aa[j] * Math.cos(((A.ry ?? 0) * Math.PI) / 180), ta[j] * (A.s ?? 1), A.z - side * aa[j] * Math.sin(((A.ry ?? 0) * Math.PI) / 180));
        const pb = new THREE.Vector3(Bi.x + side * ab[j] * Math.cos(((Bi.ry ?? 0) * Math.PI) / 180), tb[j] * (Bi.s ?? 1), Bi.z - side * ab[j] * Math.sin(((Bi.ry ?? 0) * Math.PI) / 180));
        const mid = pa.clone().lerp(pb, 0.5); mid.y -= pa.distanceTo(pb) * 0.06;
        const c = new THREE.QuadraticBezierCurve3(pa, mid, pb);
        const tg = new THREE.TubeGeometry(c, 24, 0.025, 4, false); disposables.push(tg);
        const m = new THREE.Mesh(tg, l.hi ? mats.get('led') : wireMat); m.userData.m = l.hi ? 'led' : 'dark'; group.add(m);
      }
      continue;
    }
    const [a, b] = linkEnds(l, items, plats, objs);
    if (kind === 'faixa') {
      // fita larga de cabos paralelos (andares do data center): vários fios lado a lado + fita translúcida
      const dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z);
      if (dir.lengthSq() < 1e-4) dir.set(1, 0, 0);
      const side = new THREE.Vector3().crossVectors(dir.normalize(), new THREE.Vector3(0, 1, 0)).normalize();
      const N = 11, W = 3;
      for (let j = 0; j < N; j++) {
        const o = (j / (N - 1) - 0.5) * W;
        const pa = a.clone().addScaledVector(side, o), pb = b.clone().addScaledVector(side, o);
        const path = elbow(pa, pb);
        const k: MatKey = l.hi && j % 3 === 1 ? 'led' : j % 4 === 1 ? 'accent' : 'body2';
        const tg = new THREE.TubeGeometry(path, Math.max(16, Math.round(path.getLength() * 5)), 0.1, 6, false); disposables.push(tg);
        const m = new THREE.Mesh(tg, mats.get(k)); m.userData.m = k; m.castShadow = true; group.add(m);
      }
      for (const p of [a, b]) {
        const bg = new THREE.BoxGeometry(0.35, 0.12, W + 0.5); disposables.push(bg);
        const clamp = new THREE.Mesh(bg, mats.get('metal')); clamp.position.copy(p).add(new THREE.Vector3(0, 0.05, 0));
        clamp.rotation.y = Math.atan2(side.x, side.z); clamp.userData.m = 'metal'; group.add(clamp);
      }
      if (l.label) {
        const mid = elbow(a, b).getPointAt(0.5);
        const a2 = new THREE.Object3D(); a2.position.copy(mid).add(new THREE.Vector3(0, 0.3, 0)); group.add(a2);
        anchors.push({ id: l.id, kind: 'item', label: l.label, n: 0, obj: a2 });
      }
      continue;
    }
    const path = elbow(a, b);
    const r = LINK_R[kind] ?? 0.04;
    const matK: MatKey = l.hi || kind === 'dados' || kind === 'energia' ? 'led' : kind === 'agua' ? 'water' : kind === 'tubo' ? 'body2' : 'dark';
    if (kind === 'rota') {
      // setas no chão (fluxo de pessoas e mercadorias, como no armazém)
      const L = path.getLength(), n = Math.max(2, Math.floor(L / 1.6));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n, p = path.getPointAt(t), tan = path.getTangentAt(t);
        const sh = new THREE.Shape([new THREE.Vector2(-0.3, -0.25), new THREE.Vector2(0.35, 0), new THREE.Vector2(-0.3, 0.25), new THREE.Vector2(-0.12, 0)]);
        const sg = new THREE.ShapeGeometry(sh); disposables.push(sg);
        const m = new THREE.Mesh(sg, mats.get('red')); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(-tan.z, tan.x);
        m.position.set(p.x, p.y + 0.02, p.z); m.userData.m = 'red'; group.add(m);
      }
      // veículo numa das pontas de uma rota: com a cena animada, ele vai e volta por ela
      const dono = A && VEICULOS.has(A.t) ? A : Bi && VEICULOS.has(Bi.t) ? Bi : null;
      const vo = dono ? objs.get(dono.id) : null;
      if (opts.animated && dono && vo && l.flow !== false && !movers.some((mv) => mv.id === dono.id)) movers.push({ id: dono.id, obj: vo, curve: path, base: vo.position.clone(), ry: vo.rotation.y, inv: dono !== A });
      continue;
    }
    const tg = new THREE.TubeGeometry(path, Math.max(16, Math.round(path.getLength() * 6)), r, 8, false); disposables.push(tg);
    const tube = new THREE.Mesh(tg, mats.get(matK)); tube.userData.m = matK; tube.castShadow = kind === 'tubo'; group.add(tube);
    // pontas: anel e bolinha (como os conectores da referência)
    for (const p of [a, b]) {
      const rg = new THREE.CylinderGeometry(r * 3.2, r * 3.2, 0.04, 20); disposables.push(rg);
      const ring = new THREE.Mesh(rg, mats.get('body')); ring.position.copy(p); ring.userData.m = 'body'; group.add(ring);
      const dg = new THREE.CylinderGeometry(r * 1.8, r * 1.8, 0.05, 16); disposables.push(dg);
      const dot = new THREE.Mesh(dg, mats.get(matK)); dot.position.copy(p).add(new THREE.Vector3(0, 0.01, 0)); dot.userData.m = matK; group.add(dot);
    }
    // fluxo: bolinhas que correm pela ligação
    if (l.flow !== false && (kind === 'dados' || kind === 'energia' || kind === 'agua')) {
      const L = path.getLength(), n = Math.max(1, Math.floor(L / 2.2));
      const sg = new THREE.SphereGeometry(r * 2.1, 12, 8); disposables.push(sg);
      const dots: THREE.Mesh[] = [];
      for (let j = 0; j < n; j++) { const m = new THREE.Mesh(sg, mats.get('led')); m.userData.m = 'led'; m.userData.t0 = j / n; m.position.copy(path.getPointAt((j + 0.5) / n)); group.add(m); dots.push(m); }
      if (opts.animated) flows.push({ curve: path, dots });
    }
    if (l.label) {
      const mid = path.getPointAt(0.5);
      const a2 = new THREE.Object3D(); a2.position.copy(mid).add(new THREE.Vector3(0, 0.3, 0)); group.add(a2);
      anchors.push({ id: l.id, kind: 'item', label: l.label, n: 0, obj: a2 });
    }
  }
  // arestas (traço e neon)
  if (mats.line) {
    const lm = mats.line;
    const cache = new Map<string, THREE.EdgesGeometry>();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o.userData.edge || ['led', 'screen', 'line', 'glass', 'water', 'leaf'].includes(o.userData.m)) return;
      if (m.geometry.type === 'TubeGeometry' || m.geometry.type === 'ShapeGeometry') return;
      let eg = cache.get(m.geometry.uuid);
      if (!eg) { eg = new THREE.EdgesGeometry(m.geometry, 28); cache.set(m.geometry.uuid, eg); disposables.push(eg); }
      const ls = new THREE.LineSegments(eg, lm); ls.userData.edge = true; ls.raycast = () => {};
      m.add(ls);
    });
  }
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  group.children.forEach((c) => { if (!(c.userData.edge)) bounds.expandByObject(c); });
  if (bounds.isEmpty()) bounds.set(new THREE.Vector3(-4, 0, -4), new THREE.Vector3(4, 2, 4));
  return { group, anchors, spin, flows, belts, movers, pick, disposables, bounds };
}

/* ---------------- luz, chão e câmera ---------------- */
function stage(scene: THREE.Scene, style: SceneStyle, transparent: boolean, accent: string) {
  const hemi = new THREE.HemisphereLight(style === 'neon' ? '#33405A' : '#FFFFFF', style === 'neon' ? '#05070C' : '#C8CFD8', style === 'realista' ? 0.9 : style === 'neon' ? 0.6 : 1.35);
  const sun = new THREE.DirectionalLight('#FFFFFF', style === 'realista' ? 2.4 : style === 'neon' ? 0.5 : 1.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
  scene.add(hemi, sun, sun.target);
  // chão que só recebe sombra (o card fica transparente) ou piso de cor
  const gg = new THREE.PlaneGeometry(800, 800);
  const gm = transparent || style !== 'neon' ? new THREE.ShadowMaterial({ opacity: style === 'realista' ? 0.22 : 0.14 }) : new THREE.MeshStandardMaterial({ color: '#070B14', roughness: 1 });
  const ground = new THREE.Mesh(gg, gm); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.002; ground.receiveShadow = true; ground.userData.ground = true;
  scene.add(ground);
  let grid: THREE.GridHelper | null = null;
  if (style === 'neon') { grid = new THREE.GridHelper(200, 200, new THREE.Color(accent).multiplyScalar(0.35), new THREE.Color('#141D2E')); grid.position.y = 0.001; scene.add(grid); }
  return {
    hemi, sun, ground, grid,
    fit(center: THREE.Vector3, R: number) {
      sun.position.set(center.x + R * 1.2, center.y + R * 2.4, center.z + R * 0.9); sun.target.position.copy(center);
      const c = sun.shadow.camera as THREE.OrthographicCamera; c.left = c.bottom = -R * 1.6; c.right = c.top = R * 1.6; c.near = 0.5; c.far = R * 8; c.updateProjectionMatrix();
    },
    dispose() { gg.dispose(); (gm as THREE.Material).dispose(); grid?.geometry.dispose(); },
  };
}
function dirOf(az: number, el: number) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}
function frame(bounds: THREE.Box3) {
  const c = bounds.getCenter(new THREE.Vector3()), s = bounds.getSize(new THREE.Vector3());
  const R = Math.max(2, Math.hypot(s.x, s.y * 0.9, s.z) / 2);
  c.y = Math.min(c.y, s.y * 0.45);
  return { c, R };
}

/* ---------------- foto para o card ---------------- */
let offR: THREE.WebGLRenderer | null = null;
let envTex: THREE.Texture | null = null;
function off() {
  if (!offR) {
    offR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    offR.shadowMap.enabled = true; offR.shadowMap.type = THREE.PCFSoftShadowMap;
    offR.toneMapping = THREE.ACESFilmicToneMapping; offR.outputColorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(offR); envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  }
  return offR;
}
/** Cena desenhada numa imagem do tamanho do card, com a posição de cada rótulo (0..1). */
export function renderSceneImage(d: SceneData, w: number, h: number, dpr = 2): { url: string; anchors: SceneAnchor[] } {
  const r = off();
  const W = Math.max(64, Math.round(w * dpr)), H = Math.max(64, Math.round(h * dpr));
  r.setSize(W, H, false);
  const transparent = d.ceu ? false : d.bgImg ? true : d.bg !== 'escuro' && d.style !== 'neon' ? d.bg !== 'claro' : false;
  r.setClearColor(bgOf(d), transparent ? 0 : 1);
  r.toneMappingExposure = d.style === 'realista' ? 0.95 : d.style === 'neon' ? 1.1 : 1.08;
  const scene = new THREE.Scene(); scene.environment = envTex; scene.environmentIntensity = d.style === 'neon' ? 0.15 : 0.45;
  if (!transparent) scene.background = new THREE.Color(bgOf(d));
  const mats = makeMats(d.style, d.accent);
  const built = buildScene(d, mats);
  scene.add(built.group);
  const st = stage(scene, d.style, transparent, d.accent);
  const { c, R } = frame(built.bounds);
  st.fit(c, R);
  const amb = criarAmbiente(scene, d, built.pick, st, c, R, built.bounds, dpr * Math.min(1, Math.max(0.35, h / 700)));
  const cam = makeCamera(d, W / H, c, R, built.bounds);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  const v = new THREE.Vector3();
  const anchors = built.anchors.map((a) => {
    a.obj.getWorldPosition(v); v.project(cam);
    return { id: a.id, kind: a.kind, label: a.label, sub: a.sub, hi: a.hi, n: a.n, x: (v.x + 1) / 2, y: (1 - v.y) / 2, visible: v.z < 1 && Math.abs(v.x) <= 1.02 && Math.abs(v.y) <= 1.02 };
  });
  built.disposables.forEach((x) => x.dispose()); mats.dispose(); st.dispose(); amb.dispose();
  return { url, anchors };
}
function makeCamera(d: SceneData, aspect: number, c: THREE.Vector3, R: number, box?: THREE.Box3) {
  const dir = dirOf(d.az ?? 45, d.el ?? 35), zoom = d.zoom ?? 1;
  // extensão da cena vista desta direção (cantos da caixa no espaço da câmera)
  const probe = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, R * 40);
  probe.position.copy(c).add(dir.clone().multiplyScalar(R * 6)); probe.lookAt(c); probe.updateMatrixWorld(true);
  let ex = R, ey = R, ox = 0, oy = 0;
  if (box && !box.isEmpty()) {
    const inv = probe.matrixWorldInverse, v = new THREE.Vector3();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const X of [box.min.x, box.max.x]) for (const Y of [box.min.y, box.max.y]) for (const Z of [box.min.z, box.max.z]) {
      v.set(X, Y, Z).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    ex = (x1 - x0) / 2; ey = (y1 - y0) / 2; ox = (x0 + x1) / 2; oy = (y0 + y1) / 2;
  }
  // margem para os rótulos acima das peças
  const m = 1.08, top = 0.16;
  const halfH = Math.max(ey * m * (1 + top), (ex * m) / aspect);
  const right = new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 1);
  const target = c.clone().add(right.multiplyScalar(ox)).add(up.multiplyScalar(oy + ey * top * 0.9));
  if (d.persp) {
    const fov = 32, cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, R * 60);
    const dist = halfH / Math.tan(((fov / 2) * Math.PI) / 180) / zoom + R * 0.6;
    cam.position.copy(target).add(dir.multiplyScalar(dist)); cam.lookAt(target); cam.updateProjectionMatrix();
    cam.userData.target = target;
    return cam;
  }
  const h = halfH / zoom, w = h * aspect;
  const cam = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, R * 40);
  cam.position.copy(target).add(dir.multiplyScalar(R * 6)); cam.lookAt(target); cam.updateProjectionMatrix();
  cam.userData.target = target; cam.userData.halfH = halfH;
  return cam;
}

/* ---------------- estúdio interativo ---------------- */
export type SceneViewer = {
  set(d: SceneData): void;
  select(id: string | null): void;
  onPick(cb: (id: string | null) => void): void;
  /** arrastar uma peça (ou plataforma) pelo chão */
  onMove(cb: (id: string, x: number, z: number, done: boolean) => void): void;
  onView(cb: (v: { az: number; el: number; zoom: number }) => void): void;
  view(az: number, el: number): void;
  setAnimate(on: boolean): void;
  snapshot(maxW?: number): string;
  /** ponto do chão sob o centro da tela (para colocar peças novas) */
  centerPoint(): { x: number; z: number };
  dispose(): void;
};
export function createSceneViewer(host: HTMLElement): SceneViewer {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement); renderer.domElement.style.display = 'block';
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const overlay = document.createElement('div'); overlay.className = 'sc-overlay'; host.appendChild(overlay);
  const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();

  let scene = new THREE.Scene();
  let cam: THREE.OrthographicCamera | THREE.PerspectiveCamera = new THREE.OrthographicCamera();
  let controls: OrbitControls | null = null;
  let built: Built | null = null, mats: Mats | null = null, st: ReturnType<typeof stage> | null = null;
  let data: SceneData | null = null;
  let center = new THREE.Vector3(), R = 8;
  let pickCb: ((id: string | null) => void) | null = null, moveCb: ((id: string, x: number, z: number, done: boolean) => void) | null = null, viewCb: ((v: { az: number; el: number; zoom: number }) => void) | null = null;
  let selected: string | null = null, animate = true;
  let amb: Ambiente | null = null;
  // O contorno do que está escolhido usa a cor de destaque do trama (sem a luz da cena mudar a cor), como no projeto de casa.
  const tinta = getComputedStyle(host).getPropertyValue('--accent').trim();
  const selBox = new THREE.Box3Helper(new THREE.Box3(), new THREE.Color(/^(#|rgb|hsl)/.test(tinta) ? tinta : '#D93A17')); selBox.visible = false;
  (selBox.material as THREE.LineBasicMaterial).toneMapped = false;
  let labels: { el: HTMLElement; a: Built['anchors'][number] }[] = [];
  let lastKey = '';

  const sizeOf = () => ({ w: host.clientWidth || 800, h: host.clientHeight || 600 });
  function makeCam(d: SceneData) {
    const { w, h } = sizeOf();
    const old = controls ? { t: controls.target.clone(), p: cam.position.clone(), z: (cam as THREE.OrthographicCamera).zoom } : null;
    controls?.dispose();
    cam = makeCamera({ ...d, zoom: 1 }, w / h, center, R, built?.bounds);
    controls = new OrbitControls(cam, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.1; controls.screenSpacePanning = true; controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.target.copy(cam.userData.target ?? center);
    if (old && lastKey === camKey(d)) { controls.target.copy(old.t); cam.position.copy(old.p); if ((cam as THREE.OrthographicCamera).isOrthographicCamera) (cam as THREE.OrthographicCamera).zoom = old.z; cam.updateProjectionMatrix(); }
    else if ((cam as THREE.OrthographicCamera).isOrthographicCamera) { (cam as THREE.OrthographicCamera).zoom = d.zoom ?? 1; cam.updateProjectionMatrix(); }
    controls.addEventListener('end', () => viewCb?.(currentView()));
    controls.update();
  }
  const camKey = (d: SceneData) => `${d.persp ? 1 : 0}`;
  function currentView() {
    const v = cam.position.clone().sub(controls!.target).normalize();
    const el = (Math.asin(Math.max(-1, Math.min(1, v.y))) * 180) / Math.PI;
    const az = ((Math.atan2(v.x, v.z) * 180) / Math.PI + 360) % 360;
    const zoom = (cam as THREE.OrthographicCamera).isOrthographicCamera ? (cam as THREE.OrthographicCamera).zoom : 1;
    return { az: Math.round(az), el: Math.round(el), zoom: +zoom.toFixed(2) };
  }
  function rebuild(d: SceneData) {
    const prevKey = lastKey;
    if (built) { scene.remove(built.group); built.disposables.forEach((x) => x.dispose()); }
    mats?.dispose(); st?.dispose(); amb?.dispose();
    scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = d.style === 'neon' ? 0.15 : 0.45;
    scene.background = new THREE.Color(d.bg === 'escuro' ? bgOf(d) : BG[d.style]);
    renderer.toneMappingExposure = d.style === 'realista' ? 0.95 : d.style === 'neon' ? 1.1 : 1.08;
    mats = makeMats(d.style, d.accent);
    built = buildScene(d, mats, { animated: true });
    scene.add(built.group, selBox);
    st = stage(scene, d.style, false, d.accent);
    const f = frame(built.bounds);
    const first = !data;
    if (first || prevKey !== camKey(d)) { center = f.c; R = f.R; }
    st.fit(f.c, f.R);
    amb = criarAmbiente(scene, d, built.pick, st, f.c, f.R, built.bounds, renderer.getPixelRatio());
    data = d;
    if (first || prevKey !== camKey(d)) { lastKey = ''; makeCam(d); }
    lastKey = camKey(d);
    buildLabels(); select(selected);
  }
  function buildLabels() {
    overlay.textContent = ''; labels = [];
    if (!built || !data || data.labels === 'off') return;
    for (const a of built.anchors) {
      if (!a.label && !(data.labels === 'numeros' && a.n)) continue;
      if (data.labels === 'numeros' && a.kind === 'item' && !a.n) continue;
      const el = document.createElement('div');
      el.className = `sc-lab${data.style === 'neon' || data.bg === 'escuro' || data.ceu === 'noite' ? ' dark' : ''}${a.hi ? ' hi' : ''}${data.labels === 'numeros' ? ' num' : ''}`;
      el.style.setProperty('--acc', data.accent);
      if (data.labels === 'numeros') el.innerHTML = `<u>${a.n}</u>`;
      else { const b = document.createElement('div'); const t = document.createElement('b'); t.textContent = a.label ?? ''; b.appendChild(t); if (a.sub) { const s = document.createElement('span'); s.textContent = a.sub; b.appendChild(s); } el.append(document.createElement('i'), b); }
      overlay.appendChild(el); labels.push({ el, a });
    }
  }
  const tmp = new THREE.Vector3();
  function placeLabels() {
    const { w, h } = sizeOf();
    for (const { el, a } of labels) {
      a.obj.getWorldPosition(tmp); tmp.project(cam);
      if (tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05) { el.style.display = 'none'; continue; }
      el.style.display = ''; el.style.transform = `translate(${((tmp.x + 1) / 2) * w}px,${((1 - tmp.y) / 2) * h}px)`;
    }
  }
  function select(id: string | null) {
    selected = id;
    const o = id ? built?.pick.get(id) : null;
    if (o) { selBox.box.setFromObject(o); selBox.box.expandByScalar(0.08); selBox.visible = true; } else selBox.visible = false;
  }

  // escolher e arrastar
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let drag: { id: string; plane: THREE.Plane; off: THREE.Vector3; moved: boolean; x0: number; y0: number } | null = null;
  const hitAt = (e: PointerEvent) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
  };
  const findId = (o: THREE.Object3D | null) => { while (o) { if (o.userData.id) return o.userData.id as string; if (o.userData.plat) return o.userData.plat as string; o = o.parent; } return null; };
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !built) return;
    hitAt(e);
    const hits = ray.intersectObjects(built.group.children, true).filter((h) => !h.object.userData.edge);
    const id = hits.length ? findId(hits[0].object) : null;
    const isItem = !!id && !!data?.items.find((i) => i.id === id);
    const isPlat = !!id && !!data?.plats.find((p) => p.id === id);
    if (id && id === selected && (isItem || isPlat)) {
      const base = isItem ? data!.items.find((i) => i.id === id)! : data!.plats.find((p) => p.id === id)!;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(hits[0].point.y));
      const p = new THREE.Vector3(); ray.ray.intersectPlane(plane, p);
      drag = { id, plane, off: new THREE.Vector3(base.x - p.x, 0, base.z - p.z), moved: false, x0: e.clientX, y0: e.clientY };
      controls!.enabled = false;
      renderer.domElement.setPointerCapture(e.pointerId);
    } else {
      (renderer.domElement as HTMLElement).dataset.downAt = `${e.clientX},${e.clientY}`;
      (renderer.domElement as HTMLElement).dataset.downId = id ?? '';
    }
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return;
    drag.moved = true;
    hitAt(e);
    const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(drag.plane, p)) return;
    const snap = (v: number) => Math.round(v * 4) / 4;
    const x = snap(p.x + drag.off.x), z = snap(p.z + drag.off.z);
    const o = built?.pick.get(drag.id);
    if (o) {
      const it = data?.items.find((i) => i.id === drag!.id);
      if (it) { o.position.x = x; o.position.z = z; } else { const pl = data?.plats.find((q) => q.id === drag!.id); if (pl) { o.position.x = x; o.position.z = z; } }
      select(drag.id);
    }
    moveCb?.(drag.id, x, z, false);
  };
  const up = (e: PointerEvent) => {
    if (drag) {
      const d0 = drag; drag = null; controls!.enabled = true;
      try { renderer.domElement.releasePointerCapture(e.pointerId); } catch { /* */ }
      if (d0.moved) { const o = built?.pick.get(d0.id); if (o) moveCb?.(d0.id, o.position.x, o.position.z, true); }
      return;
    }
    const at = (renderer.domElement as HTMLElement).dataset.downAt;
    if (!at) return;
    const [x, y] = at.split(',').map(Number);
    delete (renderer.domElement as HTMLElement).dataset.downAt;
    if (Math.hypot(e.clientX - x, e.clientY - y) > 5) return; // foi um giro da câmera
    const id = (renderer.domElement as HTMLElement).dataset.downId || null;
    select(id); pickCb?.(id);
  };
  renderer.domElement.addEventListener('pointerdown', down);
  renderer.domElement.addEventListener('pointermove', move);
  renderer.domElement.addEventListener('pointerup', up);

  const resize = () => {
    const { w, h } = sizeOf();
    renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    const a = w / h;
    if ((cam as THREE.PerspectiveCamera).isPerspectiveCamera) (cam as THREE.PerspectiveCamera).aspect = a;
    else { const o = cam as THREE.OrthographicCamera, half = (o.userData.halfH as number) ?? R; o.left = -half * a; o.right = half * a; o.top = half; o.bottom = -half; }
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(host);
  let raf = 0, alive = true, t0 = performance.now(), parado = true;
  const loop = () => {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    const t = (performance.now() - t0) / 1000;
    if (built && animate) {
      for (const s of built.spin) s.rotation.z = t * 1.4 * (s.userData.spin || 0);
      for (const f of built.flows) for (const dt of f.dots) dt.position.copy(f.curve.getPointAt((((dt.userData.t0 as number) + t * 0.12) % 1 + 1) % 1));
      // esteiras: as caixas andam e voltam ao começo
      for (const o of built.belts) { const { L, x0 } = o.userData.belt as { L: number; x0: number }; const faixa = Math.max(0.5, L - 1); o.position.x = -L / 2 + 0.5 + (((x0 + L / 2 - 0.5 + t * 0.7) % faixa) + faixa) % faixa; }
      // veículos: vão até o fim da rota, viram e voltam (a peça escolhida fica parada para dar para arrastar)
      for (const mv of built.movers) {
        if (mv.id === selected) continue;
        const L = Math.max(1, mv.curve.getLength()), ciclo = (2 * L) / 2.4, f = (t % ciclo) / ciclo, indo = f < 0.5;
        const u0 = Math.min(0.999, Math.max(0.001, indo ? f * 2 : 2 - f * 2)), u = mv.inv ? 1 - u0 : u0;
        const p = mv.curve.getPointAt(u), tan = mv.curve.getTangentAt(u);
        mv.obj.position.set(p.x, mv.base.y, p.z);
        mv.obj.rotation.y = Math.atan2(tan.x, tan.z) + (indo !== mv.inv ? 0 : Math.PI);
      }
      parado = false;
    } else if (built && !parado) {
      // animação desligada: tudo volta ao lugar onde foi posto
      for (const o of built.belts) o.position.x = (o.userData.belt as { x0: number }).x0;
      for (const mv of built.movers) { mv.obj.position.copy(mv.base); mv.obj.rotation.y = mv.ry; }
      parado = true;
    }
    amb?.tick(animate ? t : T_FOTO);
    controls?.update();
    renderer.render(scene, cam);
    placeLabels();
  };
  loop();

  return {
    set(d) { rebuild(d); resize(); },
    select,
    onPick(cb) { pickCb = cb; },
    onMove(cb) { moveCb = cb; },
    onView(cb) { viewCb = cb; },
    view(az, el) {
      if (!controls) return;
      const dist = cam.position.distanceTo(controls.target);
      cam.position.copy(controls.target).add(dirOf(az, el).multiplyScalar(dist));
      cam.lookAt(controls.target); controls.update(); viewCb?.(currentView());
    },
    setAnimate(on) { animate = on; },
    snapshot(maxW = 1400) {
      renderer.render(scene, cam);
      const src = renderer.domElement, k = Math.min(1, maxW / src.width);
      const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
      c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    },
    centerPoint() {
      const t = controls?.target ?? center;
      return { x: Math.round(t.x * 2) / 2, z: Math.round(t.z * 2) / 2 };
    },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls?.dispose();
      renderer.domElement.removeEventListener('pointerdown', down);
      renderer.domElement.removeEventListener('pointermove', move);
      renderer.domElement.removeEventListener('pointerup', up);
      if (built) built.disposables.forEach((x) => x.dispose());
      mats?.dispose(); st?.dispose(); amb?.dispose(); env.dispose(); renderer.dispose();
      renderer.domElement.remove(); overlay.remove();
    },
  };
}
