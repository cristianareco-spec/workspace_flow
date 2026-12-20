/* Ambiente da Cena 3D: céu, sombra de contato e partículas.
   Tudo opcional. Sem nenhum dos três ligado, a cena fica exatamente como antes. */
import * as THREE from 'three';
import type { SceneData, SceneStyle } from '../data/scene';

type Luz = { hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; ground: THREE.Mesh };
export type Ambiente = { tick(t: number): void; dispose(): void };

/** Instante usado na foto parada (card e exportação), para as partículas aparecerem espalhadas. */
export const T_FOTO = 3.7;

const CEUS = {
  dia: { topo: '#4C9BE8', meio: '#A9D3F5', base: '#EAF4FC', piso: '#E4E9E4', sol: '#FFF6E0', ceuLuz: '#DCEBFF', chaoLuz: '#C9CFC6', fSol: 1.15, fHemi: 1, alt: 2.4 },
  tarde: { topo: '#3B4A86', meio: '#E58A62', base: '#FFD59A', piso: '#E2C3A2', sol: '#FFB070', ceuLuz: '#FFD2B0', chaoLuz: '#8A6F78', fSol: 1.2, fHemi: 0.75, alt: 0.85 },
  noite: { topo: '#03050C', meio: '#0A1126', base: '#18223F', piso: '#111828', sol: '#A9BCFF', ceuLuz: '#5B6C9A', chaoLuz: '#0A0D16', fSol: 0.4, fHemi: 0.42, alt: 2.0 },
} as const;

/** Número pseudoaleatório estável (a mesma cena sempre gera o mesmo céu e as mesmas partículas). */
function semente(n: number) { let s = n >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function texCeu(ceu: keyof typeof CEUS) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576;   // proporção de tela larga, para o sol sair redondo
  const g = c.getContext('2d')!, k = CEUS[ceu];
  const gr = g.createLinearGradient(0, 0, 0, 576);
  gr.addColorStop(0, k.topo); gr.addColorStop(0.55, k.meio); gr.addColorStop(1, k.base);
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 576);
  // sol ou lua, com halo
  const sx = ceu === 'tarde' ? 700 : 760, sy = ceu === 'tarde' ? 250 : 95, raio = ceu === 'noite' ? 20 : 30;
  const halo = g.createRadialGradient(sx, sy, raio * 0.6, sx, sy, raio * (ceu === 'tarde' ? 9 : 5));
  halo.addColorStop(0, ceu === 'noite' ? 'rgba(200,215,255,.35)' : 'rgba(255,244,214,.75)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = halo; g.fillRect(0, 0, 1024, 576);
  g.fillStyle = ceu === 'noite' ? '#E6ECFF' : ceu === 'tarde' ? '#FFE3B0' : '#FFFDF2';
  g.beginPath(); g.arc(sx, sy, raio, 0, Math.PI * 2); g.fill();
  if (ceu === 'noite') {
    const r = semente(7);
    for (let i = 0; i < 260; i++) { const y = r() * 450; g.globalAlpha = (0.25 + r() * 0.75) * (1 - y / 580); g.fillStyle = '#FFFFFF'; const s = r() < 0.12 ? 2 : 1; g.fillRect(r() * 1024, y, s, s); }
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Mancha redonda em tons de cinza para usar como máscara (alphaMap lê o brilho, não a transparência). */
function texRadial(paradas: [number, number][]) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [em, v] of paradas) { const n = Math.round(v * 255); gr.addColorStop(em, `rgb(${n},${n},${n})`); }
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const VERT = /* glsl */ `
uniform float uTime; uniform vec3 uMin; uniform vec3 uTam; uniform float uPx; uniform int uModo;
attribute float aSeed;
varying float vA;
void main() {
  vec3 p = position; float s = aSeed; float tam = 1.0; vA = 1.0;
  if (uModo == 0) {            // poeira: sobe devagar, balança
    p.y = fract(p.y + uTime * (0.012 + s * 0.02));
    p.x += sin(uTime * 0.3 + s * 40.0) * 0.03; p.z += cos(uTime * 0.25 + s * 31.0) * 0.03;
    tam = 2.0 + s * 3.0; vA = 0.25 + 0.5 * abs(sin(uTime * 0.5 + s * 20.0));
  } else if (uModo == 1) {     // chuva: cai rápido, levemente inclinada
    float f = fract(p.y + uTime * (0.9 + s * 0.5)); p.y = 1.0 - f; p.x += f * 0.06;
    tam = 9.0 + s * 6.0; vA = 0.55;
  } else if (uModo == 2) {     // neve: cai devagar, em vai e vem
    float f = fract(p.y + uTime * (0.05 + s * 0.05)); p.y = 1.0 - f;
    p.x += sin(uTime * 0.8 + s * 50.0) * 0.025; p.z += cos(uTime * 0.6 + s * 33.0) * 0.025;
    tam = 3.0 + s * 4.0; vA = 0.9;
  } else {                     // vagalumes: passeiam e piscam
    p.x += sin(uTime * 0.35 + s * 60.0) * 0.08; p.z += cos(uTime * 0.3 + s * 47.0) * 0.08;
    p.y = 0.08 + p.y * 0.5 + sin(uTime * 0.5 + s * 25.0) * 0.05;
    tam = 5.0 + s * 4.0; vA = 0.15 + 0.85 * pow(abs(sin(uTime * 1.3 + s * 90.0)), 3.0);
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(uMin + p * uTam, 1.0);
  gl_PointSize = tam * uPx;
}`;
const FRAG = /* glsl */ `
uniform vec3 uCor; uniform int uModo; uniform float uOp;
varying float vA;
void main() {
  vec2 q = gl_PointCoord - 0.5; float a;
  if (uModo == 1) a = (1.0 - smoothstep(0.03, 0.09, abs(q.x - q.y * 0.07))) * (1.0 - smoothstep(0.3, 0.5, abs(q.y)));
  else a = 1.0 - smoothstep(uModo == 3 ? 0.05 : 0.25, 0.5, length(q));
  if (a < 0.01) discard;
  gl_FragColor = vec4(uCor, a * vA * uOp);
}`;

const QTD = { poeira: 220, chuva: 520, neve: 320, vagalumes: 70 } as const;
const MODO = { poeira: 0, chuva: 1, neve: 2, vagalumes: 3 } as const;

/** Monta céu, sombras de contato e partículas na cena já construída. Chamar depois de `stage().fit`. */
export function criarAmbiente(
  scene: THREE.Scene, d: SceneData, pecas: Map<string, THREE.Object3D>, luz: Luz,
  centro: THREE.Vector3, R: number, bounds: THREE.Box3, px = 1,
): Ambiente {
  const lixo: { dispose(): void }[] = [];
  const style: SceneStyle = d.style;
  let pontos: THREE.ShaderMaterial | null = null;

  /* ---- céu: degradê com sol, luz da hora do dia e um piso que some nas bordas ---- */
  if (d.ceu && CEUS[d.ceu]) {
    const k = CEUS[d.ceu];
    const tex = texCeu(d.ceu); lixo.push(tex); scene.background = tex;
    luz.sun.color.set(k.sol); luz.sun.intensity *= k.fSol;
    luz.hemi.color.set(k.ceuLuz); luz.hemi.groundColor.set(k.chaoLuz); luz.hemi.intensity *= k.fHemi;
    luz.sun.position.set(centro.x + R * (d.ceu === 'tarde' ? 2.2 : 1.2), centro.y + R * k.alt, centro.z + R * 0.9);
    scene.environmentIntensity *= d.ceu === 'noite' ? 0.35 : 1;
    const pg = new THREE.CircleGeometry(Math.max(8, R * 1.55), 48); lixo.push(pg);
    const pt = texRadial([[0, 1], [0.5, 1], [0.8, 0.45], [1, 0]]); lixo.push(pt);
    const pm = new THREE.MeshStandardMaterial({ color: k.piso, roughness: 1, alphaMap: pt, transparent: true, depthWrite: false }); lixo.push(pm);
    const piso = new THREE.Mesh(pg, pm); piso.rotation.x = -Math.PI / 2; piso.position.set(centro.x, -0.004, centro.z);
    piso.receiveShadow = true; piso.raycast = () => {}; piso.renderOrder = -2; piso.userData.piso = true;
    scene.add(piso);
    luz.ground.visible = false;
  }

  /* ---- sombra de contato: mancha suave sob cada peça; é filha da peça, então anda e gira com ela ---- */
  if (d.contato) {
    const neon = style === 'neon';
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); lixo.push(g);
    const t = texRadial([[0, 1], [0.35, 0.7], [0.7, 0.2], [1, 0]]); lixo.push(t);
    const m = new THREE.MeshBasicMaterial({
      color: neon ? d.accent : '#000000', alphaMap: t, transparent: true, depthWrite: false,
      opacity: neon ? 0.45 : style === 'realista' ? 0.6 : 0.5, blending: neon ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
    }); lixo.push(m);
    const ids = new Set(d.items.map((i) => i.id));
    const caixa = new THREE.Box3(), tam = new THREE.Vector3(), meio = new THREE.Vector3();
    for (const [id, o] of pecas) {
      if (!ids.has(id)) continue;
      // caixa da peça sem o giro, para a mancha ter o formato da base
      const ry = o.rotation.y; o.rotation.y = 0; o.updateMatrixWorld(true);
      caixa.setFromObject(o); o.rotation.y = ry; o.updateMatrixWorld(true);
      if (caixa.isEmpty()) continue;
      caixa.getSize(tam); caixa.getCenter(meio);
      const s = new THREE.Mesh(g, m);
      s.scale.set(tam.x * 1.3 + 0.3, 1, tam.z * 1.3 + 0.3);
      s.position.set(meio.x - o.position.x, caixa.min.y - o.position.y + 0.012, meio.z - o.position.z);
      s.raycast = () => {}; s.renderOrder = -1; s.userData.contato = id;
      o.add(s);
    }
  }

  /* ---- partículas: posição calculada na placa de vídeo a partir do tempo ---- */
  if (d.particulas && d.particulas in QTD) {
    const n = QTD[d.particulas], r = semente(n * 31 + 5);
    const pos = new Float32Array(n * 3), sd = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = r(); pos[i * 3 + 1] = r(); pos[i * 3 + 2] = r(); sd[i] = r(); }
    const g = new THREE.BufferGeometry(); lixo.push(g);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
    const folga = Math.max(2, R * 0.35), alto = Math.max(6, (bounds.max.y - Math.min(0, bounds.min.y)) * 1.7);
    const min = new THREE.Vector3(bounds.min.x - folga, Math.min(0, bounds.min.y), bounds.min.z - folga);
    const tamV = new THREE.Vector3(bounds.max.x - bounds.min.x + folga * 2, alto, bounds.max.z - bounds.min.z + folga * 2);
    const escuro = style === 'neon' || d.bg === 'escuro' || d.ceu === 'noite';
    const cor = d.particulas === 'vagalumes' ? '#E6FF6A' : d.particulas === 'chuva' ? (escuro ? '#9DB8E8' : '#6F8CB8') : d.particulas === 'neve' ? (escuro || d.ceu ? '#FFFFFF' : '#B9C6D6') : escuro ? '#FFE9C4' : '#B8A88E';
    const aditivo = d.particulas === 'vagalumes' || (escuro && d.particulas !== 'chuva');
    pontos = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uTime: { value: T_FOTO }, uMin: { value: min }, uTam: { value: tamV }, uPx: { value: px }, uModo: { value: MODO[d.particulas] }, uCor: { value: new THREE.Color(cor) }, uOp: { value: 1 } },
    }); lixo.push(pontos);
    const p = new THREE.Points(g, pontos); p.frustumCulled = false; p.raycast = () => {}; p.renderOrder = 5; p.userData.particulas = d.particulas;
    scene.add(p);
  }

  return {
    tick(t) { if (pontos) pontos.uniforms.uTime.value = t; },
    dispose() { lixo.forEach((x) => x.dispose()); },
  };
}
