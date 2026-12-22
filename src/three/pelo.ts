/**
 * O pelo do trama: tudo o que o guarda dos planos (guarda.ts) e os novelos (pelucia.ts) têm em comum.
 * Um lugar só para o pelo, os olhos de vidro e a luz: por isso todos parecem da mesma família.
 *
 * Pelo em cascas: o corpo é desenhado várias vezes, cada vez um pouco mais para fora. Cada fio vem de uma
 * textura gerada aqui e tem altura quase igual à dos vizinhos (nada de pontas soltas), se junta em mechas,
 * segue um penteado e reflete luz como fio, não como bola lisa. Sem modelo, imagem ou rede.
 */
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const { smoothstep: ss, lerp } = THREE.MathUtils;
export const amort = (a: number, b: number, dt: number, vel: number) => a + (b - a) * (1 - Math.exp(-vel * dt));
export const sorteio = (sem: number) => () => { sem = (sem + 0x6d2b79f5) | 0; let t = Math.imul(sem ^ (sem >>> 15), 1 | sem); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- Texturas do pelo ---------- */
/** R = até que altura existe fio neste ponto; G = tom do fio. Emenda nas bordas. */
function texFios(lado = 1024, fios = 104) {
  const r = sorteio(7), d = new Uint8Array(lado * lado * 4), cel = lado / fios, raio = cel * 0.92;
  for (let cy = 0; cy < fios; cy++) for (let cx = 0; cx < fios; cx++) {
    const x = (cx + 0.5 + (r() - 0.5) * 0.9) * cel, y = (cy + 0.5 + (r() - 0.5) * 0.9) * cel;
    const alt = 0.8 + 0.2 * r(), tom = r() * 255;
    for (let j = Math.floor(y - raio); j <= y + raio; j++) for (let i = Math.floor(x - raio); i <= x + raio; i++) {
      const k = Math.hypot(i - x, j - y) / raio;
      if (k >= 1) continue;
      const o = (((j + lado) % lado) * lado + ((i + lado) % lado)) * 4;
      const h = 255 * alt * (1 - k ** 1.7);
      if (h > d[o]) { d[o] = h; d[o + 1] = tom; }
      d[o + 3] = 255;
    }
  }
  return textura(d, lado);
}
/** RG = para que lado fica o centro da mecha; B = tom da mecha. */
function texMechas(lado = 256, n = 13) {
  const r = sorteio(21), d = new Uint8Array(lado * lado * 4), cel = lado / n;
  const c = Array.from({ length: n * n }, () => [r(), r(), r()]);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const gx = Math.floor(x / cel), gy = Math.floor(y / cel);
    let sx = 0, sy = 0, sb = 0, sw = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = c[((gy + j + n) % n) * n + ((gx + i + n) % n)];
      const dx = (gx + i + p[0]) * cel - x, dy = (gy + j + p[1]) * cel - y;
      const w = Math.exp(-(dx * dx + dy * dy) / (cel * cel * 0.16));
      sx += dx * w; sy += dy * w; sb += p[2] * w; sw += w;
    }
    d.set([128 + (sx / sw / cel) * 120, 128 + (sy / sw / cel) * 120, (sb / sw) * 255, 255], (y * lado + x) * 4);
  }
  return textura(d, lado);
}
function textura(d: Uint8Array<ArrayBuffer>, lado: number) {
  const t = new THREE.DataTexture(d, lado, lado, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** As duas texturas do pelo, geradas uma vez só e usadas por todos os personagens. Nunca são descartadas. */
let doPelo: { fios: THREE.Texture; mechas: THREE.Texture } | null = null;
export const texturasDoPelo = () => (doPelo ??= { fios: texFios(), mechas: texMechas() });

/* ---------- Shader do pelo ---------- */
export const VERT = /* glsl */ `
attribute vec3 dir, pente;
attribute float curto;
uniform float uN, uComp;
uniform vec3 uVento;
varying vec3 vDir, vFio, vNormal, vVista, vLocal;
varying float vH, vCurto;
void main(){
  float h = (float(gl_InstanceID) + 1.0) / uN;
  float L = uComp * curto;
  vec3 deita = pente * 0.85 + uVento;
  vec3 p = position + normal * L * h * (1.0 - 0.22 * h) + deita * L * h * h;
  vec3 fio = normal * (1.0 - 0.44 * h) + deita * 2.0 * h;
  vH = h; vCurto = curto; vDir = dir; vLocal = p;
  vFio = normalMatrix * fio; vNormal = normalMatrix * normal;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vVista = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
export const FRAG = /* glsl */ `
uniform sampler2D uFios, uMechas;
uniform vec3 uRaiz, uMeio, uPonta, uSol, uContra;
uniform float uRep, uMecha;
uniform vec4 uTapa[6];
#ifdef BARRIGA
uniform vec3 uClara[3];
#endif
varying vec3 vDir, vFio, vNormal, vVista, vLocal;
varying float vH, vCurto;
void main(){
  // Projeta em cubo com ângulo igual: os fios têm o mesmo tamanho no corpo todo.
  vec3 d = normalize(vDir), a = abs(d);
  vec2 uv; float face;
  if (a.z >= a.x && a.z >= a.y) { uv = d.xy / a.z; face = d.z > 0.0 ? 0.0 : 0.37; }
  else if (a.x >= a.y) { uv = d.zy / a.x; face = d.x > 0.0 ? 0.19 : 0.53; }
  else { uv = d.xz / a.y; face = d.y > 0.0 ? 0.71 : 0.87; }
  uv = (atan(uv) * 0.63662 + 0.5) * uRep + face;
#ifdef CACHO
  // Cacheado: mechas menores, e cada fio dá uma volta em torno do centro da sua.
  vec4 m = texture2D(uMechas, uv * 1.6);
  float vol = vH * 2.6, cs = cos(vol), sn = sin(vol);
  vec2 q2 = (m.rg - 0.5) * 0.625;
  uv += q2 * vH * 0.1 * uMecha + (mat2(cs, -sn, sn, cs) * q2 - q2) * 0.075 * uMecha;
#else
  vec4 m = texture2D(uMechas, uv);
  // As pontas se juntam no centro da mecha.
  uv += (m.rg - 0.5) * vH * vH * 0.055 * uMecha;
#endif
  vec2 f = texture2D(uFios, uv).rg;
  float alt = f.r * (0.86 + 0.14 * m.b);
  float al = 1.0;
  if (vH > 0.12) { al = smoothstep(vH - 0.05, vH + 0.09, alt); if (al < 0.03) discard; }

  vec3 N = normalize(vNormal), T = normalize(vFio), E = normalize(vVista);
  float ne = max(dot(N, E), 0.0);
  // Contorno macio: no limite as pontas somem aos poucos, sem fiapo solto.
  al *= 1.0 - 0.75 * smoothstep(0.55, 1.0, 1.0 - ne) * smoothstep(0.45, 1.0, vH);

  // Sombra que o cadeado, os braços e os pés fazem no pelo.
  float tapa = 1.0;
  for (int i = 0; i < 6; i++) { float q = length(vLocal - uTapa[i].xyz) / max(uTapa[i].w, 0.001); tapa *= 1.0 - 0.62 * (1.0 - smoothstep(0.72, 1.5, q)) * step(0.01, uTapa[i].w); }

  float tl = dot(T, uSol), nl = dot(N, uSol);
  float dif = mix(sqrt(max(0.0, 1.0 - tl * tl)) * smoothstep(-0.5, 0.6, nl), clamp((nl + 0.45) / 1.45, 0.0, 1.0), 0.62);
  vec3 H = normalize(uSol + E); float th = dot(T, H);
  float fio = pow(sqrt(max(0.0, 1.0 - th * th)), 26.0) * smoothstep(-0.1, 0.6, nl);
  float raiz = mix(1.0, 0.42 + 0.58 * smoothstep(0.05, 0.95, vH), smoothstep(0.1, 0.5, vCurto));
  float ceu = 0.5 + 0.5 * N.y;
  vec3 raizC = uRaiz, meioC = uMeio, pontaC = uPonta;
#ifdef BARRIGA
  float bar = smoothstep(0.7, 0.86, dot(d, vec3(0.0, -0.42, 0.9075)) + (m.b - 0.5) * 0.09);
  raizC = mix(raizC, uClara[0], bar); meioC = mix(meioC, uClara[1], bar); pontaC = mix(pontaC, uClara[2], bar);
#endif
  vec3 cor = mix(raizC, meioC, smoothstep(0.05, 0.62, vH));
  cor = mix(cor, pontaC, smoothstep(0.55, 1.0, vH) * 0.75);
  cor *= (0.84 + 0.3 * f.g) * (0.86 + 0.28 * m.b);
  vec3 luz = vec3(1.0, 0.965, 0.92) * dif * 1.12 + mix(vec3(0.26, 0.17, 0.16), vec3(0.40, 0.40, 0.45), ceu);
  vec3 c = cor * luz * raiz * tapa;
  c += mix(pontaC, vec3(1.0), 0.35) * fio * 0.16 * vH * tapa * (0.6 + 0.8 * f.g);
  // Luz de trás atravessando as pontas.
  float bd = pow(1.0 - ne, 3.0) * vH;
  c += pontaC * bd * (0.22 + 0.7 * max(dot(N, uContra), 0.0)) * tapa;
  gl_FragColor = vec4(c, al);
  #include <colorspace_fragment>
}`;

/* ---------- Formas cobertas de pelo ---------- */
export const perto = (d: THREE.Vector3, e: THREE.Vector3, larg: number) => Math.exp(-(Math.acos(Math.min(1, d.dot(e))) ** 2) / (larg * larg));
export type Comprimento = (d: THREE.Vector3) => number;
export type Pente = (d: THREE.Vector3, n: THREE.Vector3, o: THREE.Vector3) => void;
/** Esfera moldada, com normal da própria forma, comprimento do pelo e penteado por ponto. */
export function malha(molde: (d: THREE.Vector3, o: THREE.Vector3) => THREE.Vector3, segs: number, curto: Comprimento, pente: Pente) {
  const g = new THREE.SphereGeometry(1, segs, Math.round(segs * 0.75));
  const pos = g.attributes.position as THREE.BufferAttribute, nor = g.attributes.normal as THREE.BufferAttribute;
  const dir = new Float32Array(pos.array), pen = new Float32Array(pos.count * 3), cur = new Float32Array(pos.count);
  const d = V(), p = V(), a = V(), b = V(), t1 = V(), t2 = V(), q = V();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize(); molde(d, p);
    t1.set(d.z, 0, -d.x); if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0); t1.normalize(); t2.crossVectors(d, t1).normalize();
    molde(q.copy(d).addScaledVector(t1, 0.012).normalize(), a).sub(p);
    molde(q.copy(d).addScaledVector(t2, 0.012).normalize(), b).sub(p);
    a.cross(b).normalize(); if (a.dot(d) < 0) a.negate();
    pos.setXYZ(i, p.x, p.y, p.z); nor.setXYZ(i, a.x, a.y, a.z);
    pente(d, a, q); q.addScaledVector(a, -q.dot(a)); pen.set([q.x, q.y, q.z], i * 3); cur[i] = curto(d);
  }
  g.setAttribute('dir', new THREE.BufferAttribute(dir, 3)); g.setAttribute('pente', new THREE.BufferAttribute(pen, 3)); g.setAttribute('curto', new THREE.BufferAttribute(cur, 1));
  return g;
}
export const elipse = (x: number, y: number, z: number) => (d: THREE.Vector3, o: THREE.Vector3) => o.set(d.x * x, d.y * y, d.z * z);
export const cair: Pente = (_d, _n, o) => { o.set(0, -1.15, 0.1); };

/* ---------- Texturas dos olhos e da sombra ---------- */
export function pintar(lado: number, f: (g: CanvasRenderingContext2D) => void) {
  const c = Object.assign(document.createElement('canvas'), { width: lado, height: lado });
  f(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const texIris = () => pintar(256, (g) => {
  const r = sorteio(3), gr = g.createRadialGradient(128, 128, 30, 128, 128, 128);
  gr.addColorStop(0, '#c9752c'); gr.addColorStop(0.55, '#8a4315'); gr.addColorStop(0.86, '#4a1f0c'); gr.addColorStop(1, '#1a0b07');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill();
  for (let i = 0; i < 170; i++) { const a = r() * 6.283, i0 = 50 + r() * 14, i1 = 82 + r() * 32; g.strokeStyle = r() > 0.5 ? `rgba(255,186,110,${0.1 + r() * 0.25})` : `rgba(50,18,6,${0.1 + r() * 0.25})`; g.lineWidth = 1 + r() * 1.8; g.beginPath(); g.moveTo(128 + Math.cos(a) * i0, 128 + Math.sin(a) * i0); g.lineTo(128 + Math.cos(a + 0.04) * i1, 128 + Math.sin(a + 0.04) * i1); g.stroke(); }
});
export const texSombra = () => pintar(128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(34,18,14,.62)'); gr.addColorStop(0.5, 'rgba(34,18,14,.3)'); gr.addColorStop(1, 'rgba(34,18,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
export const texBochecha = () => pintar(64, (g) => { const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,150,150,.55)'); gr.addColorStop(1, 'rgba(255,150,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

/** Blending com alfa certo para copiar a figura num canvas transparente. */
export const MISTURA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const;

/* ---------- Luz ---------- */
export const SOL = V(-0.5, 0.72, 0.62).normalize(), CONTRA = V(0.62, 0.45, -0.64).normalize();
/** Sol e luz de trás. O resto vem do estúdio, refletido nos olhos e nos objetos. */
export function luzes(cena: THREE.Scene, env: THREE.Texture) {
  cena.environment = env; cena.environmentIntensity = 0.9;
  const sol = new THREE.DirectionalLight(0xfff4e8, 1.9); sol.position.copy(SOL); cena.add(sol);
  const contra = new THREE.DirectionalLight(0xffffff, 0.9); contra.position.copy(CONTRA); cena.add(contra);
}
/** Estúdio de luz: três painéis que aparecem refletidos nos olhos e nos objetos. Um por WebGL. */
export function estudio(r: THREE.WebGLRenderer) {
  const sala = new THREE.Scene(), cx = new THREE.BoxGeometry(1, 1, 1);
  const painel = (cor: number, forca: number, p: number[], e: number[]) => { const m = new THREE.Mesh(cx, new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca) })); m.position.set(p[0], p[1], p[2]); m.scale.set(e[0], e[1], e[2]); sala.add(m); };
  const casca = new THREE.Mesh(cx, new THREE.MeshBasicMaterial({ color: 0x5c5a5e, side: THREE.BackSide })); casca.scale.setScalar(20); sala.add(casca);
  painel(0xffffff, 9, [-5, 6, 6], [5, 4, 0.2]); painel(0xfff0e6, 4, [7, 2, 3], [0.2, 6, 4]); painel(0xffffff, 3, [0, 9.5, 0], [8, 0.2, 8]); painel(0xffc9b8, 0.8, [0, -9.5, 0], [18, 0.2, 18]);
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(sala, 0.03).texture; pm.dispose();
  return env;
}

/* ---------- Pelo pronto para usar ---------- */
export type Cores = [raiz: THREE.ColorRepresentation, meio: THREE.ColorRepresentation, ponta: THREE.ColorRepresentation];
export type Pelagem = { m: THREE.ShaderMaterial; x: THREE.InstancedMesh; n: number };
export const semTapa = () => Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0));
type Descarte = { dispose(): void }[];
/**
 * Miolo + cascas de pelo. rep = tamanho da peça perto do corpo (mantém o fio com a mesma grossura).
 * lixo recebe o que precisa ser descartado junto com o personagem (a forma, não: ela pode ser de todos).
 */
export function peludo(lixo: Descarte, g: THREE.BufferGeometry, o: { comp: number; cascas: number; rep: number; mecha: number; cores: Cores; ordem?: number; vento?: THREE.Vector3; tapa?: THREE.Vector4[]; cacho?: boolean; clara?: Cores }) {
  const T = texturasDoPelo(), [raiz, meio, ponta] = o.cores.map((c) => new THREE.Color(c));
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, ...MISTURA,
    defines: { ...(o.cacho ? { CACHO: 1 } : {}), ...(o.clara ? { BARRIGA: 1 } : {}) },
    uniforms: {
      uN: { value: o.cascas }, uComp: { value: o.comp }, uVento: { value: o.vento ?? V() }, uFios: { value: T.fios }, uMechas: { value: T.mechas }, uRep: { value: o.rep }, uMecha: { value: o.mecha },
      uRaiz: { value: raiz }, uMeio: { value: meio }, uPonta: { value: ponta }, uSol: { value: SOL.clone() }, uContra: { value: CONTRA.clone() }, uTapa: { value: o.tapa ?? semTapa() },
      ...(o.clara ? { uClara: { value: o.clara.map((c) => new THREE.Color(c)) } } : {}),
    } });
  const miolo = new THREE.MeshLambertMaterial({ color: raiz.clone().lerp(meio, 0.25) });
  const x = new THREE.InstancedMesh(g, m, o.cascas); x.frustumCulled = false; x.renderOrder = o.ordem ?? 3;
  lixo.push(m, miolo, x);
  const grupo = new THREE.Group(); grupo.add(new THREE.Mesh(g, miolo), x);
  return { grupo, pelo: { m, x, n: o.cascas } as Pelagem };
}
/** Menos cascas em computador lento: continua peludo, pesa menos. */
export function afinar(pelos: Pelagem[], k: number) { for (const p of pelos) { const n = Math.max(6, Math.round(p.n * k)); p.x.count = n; p.m.uniforms.uN.value = n; } }

/* ---------- Olho de vidro ---------- */
/** Calota encostada no globo: a íris e a pupila acompanham a curva do olho. */
const calota = (ang: number) => { const g = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, ang); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (p.getX(i) / Math.sin(ang)) * 0.5, 0.5 + (p.getZ(i) / Math.sin(ang)) * 0.5); g.rotateX(Math.PI / 2); return g; };
/** Materiais e formas dos olhos. Quem cria descarta com lixo. */
export function pecasDoOlho(lixo: Descarte) {
  const guarda = <X extends { dispose(): void }>(x: X) => { lixo.push(x); return x; };
  const ti = guarda(texIris());
  const branco = guarda(new THREE.MeshPhysicalMaterial({ color: 0xfffaf5, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03 }));
  const iris = guarda(new THREE.MeshPhysicalMaterial({ map: ti, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }));
  const preto = guarda(new THREE.MeshPhysicalMaterial({ color: 0x090607, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 }));
  const brilho = guarda(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const gIris = guarda(calota(0.66)), gPup = guarda(calota(0.42));
  const palpG = guarda(malha(elipse(1, 1, 1), 40, () => 1, (_d, _n, o) => { o.set(0, 0, 1.3); }));
  { const ix = palpG.index!, p = palpG.attributes.position, f: number[] = []; for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (t.every((k) => p.getY(k) > -0.03)) f.push(...t); } palpG.setIndex(f); }
  return { branco, iris, preto, brilho, gIris, gPup, palpG };
}
export type PecasDoOlho = ReturnType<typeof pecasDoOlho>;
/** Um olho: globo, íris que gira, pupila e dois reflexos. As pálpebras são de quem usa (têm o pelo do personagem). */
export function olhoDeVidro(P: PecasDoOlho, bola: THREE.BufferGeometry, pos: THREE.Vector3, d: THREE.Vector3, raio: number) {
  const raiz = new THREE.Group(); raiz.position.copy(pos).addScaledVector(d, -0.035);
  raiz.lookAt(raiz.position.clone().add(V(d.x * 0.35, 0.05, 1))); raiz.scale.setScalar(raio);
  raiz.add(new THREE.Mesh(bola, P.branco));
  const mira = new THREE.Group(); raiz.add(mira);
  const ir = new THREE.Mesh(P.gIris, P.iris); ir.scale.setScalar(1.012); mira.add(ir);
  const pup = new THREE.Mesh(P.gPup, P.preto); pup.scale.setScalar(1.022); mira.add(pup);
  const l1 = new THREE.Mesh(bola, P.brilho); l1.scale.set(0.13, 0.15, 0.03); l1.position.set(-0.27, 0.36, 0.93); l1.lookAt(l1.position.clone().multiplyScalar(2).add(raiz.position)); raiz.add(l1);
  const l2 = new THREE.Mesh(bola, P.brilho); l2.scale.setScalar(0.05); l2.position.set(0.25, -0.24, 0.965); raiz.add(l2);
  return { raiz, mira, pup, ir, l1, l2 };
}
/** Boca bordada: k > 0 sorri, k < 0 entristece. */
export function fioBoca(k: number, larg = 1) {
  const c = new THREE.QuadraticBezierCurve3(V(-0.1 * larg, 0.035 * k, -0.012), V(0, -0.075 * k, 0.012), V(0.1 * larg, 0.035 * k, -0.012));
  return new THREE.TubeGeometry(c, 20, 0.0125, 8);
}
