/**
 * Pelo de pelúcia: o que é comum a todos os personagens do trama (o guarda dos planos e os novelos).
 * Texturas, shader, malhas, olhos de vidro, luzes e o palco. Tudo feito em código, sem modelo, imagem ou rede.
 *
 * Pelo: cascas (a peça é desenhada várias vezes, cada vez um pouco mais para fora). Cada fio vem de uma
 * textura gerada aqui, tem altura quase igual à dos vizinhos (nada de pontas soltas), se junta em mechas,
 * segue um penteado e reflete luz como fio, não como bola lisa.
 *
 * Palco: um WebGL só para a página inteira. Cada personagem é um <canvas> 2D que recebe a cópia do seu quadro
 * (o navegador derruba os WebGL depois de uns 16).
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
/** Pelo cacheado, no mesmo formato dos fios: mechas em redemoinho, umas por cima das outras, cada uma com os seus fios finos. */
function texCachos(lado = 512, n = 12) {
  const r = sorteio(33), d = new Uint8Array(lado * lado * 4), alt = new Float32Array(lado * lado), tom = new Float32Array(lado * lado), cel = lado / n, volta = Math.PI * 2;
  const ruido = (v: number[], a: number) => { const x = ((((a / volta) % 1) + 1) % 1) * v.length, i = Math.floor(x), k = x - i; return lerp(v[i], v[(i + 1) % v.length], k * k * (3 - 2 * k)); };
  // Da mecha de cima para a do fundo: o que já está coberto nem é calculado.
  for (let k = n * n * 3 - 1; k >= 0; k--) {
    const cx = Math.round(((k % n) + r()) * cel), cy = Math.round(((Math.floor(k / n) % n) + r()) * cel), raio = cel * (0.6 + 0.24 * r()), gira = r() * volta, chato = 0.74 + 0.26 * r(), lado1 = r() > 0.5 ? 1 : -1, clara = r();
    const sobe = 0.66 + 0.34 * Math.min(1, k / (n * n * 2)) * (0.8 + 0.2 * r()), grossos = Array.from({ length: 9 }, r), finos = Array.from({ length: 34 }, r);
    const c = Math.cos(gira), s = Math.sin(gira), R = Math.ceil(raio);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const x = i * c + j * s, y = (j * c - i * s) / chato, qq = (x * x + y * y) / (raio * raio); if (qq >= 1) continue;
      const o = ((cy + j + lado) % lado) * lado + ((cx + i + lado) % lado), teto = sobe * (1 - 0.6 * qq); if (teto <= alt[o]) continue;
      const a = lado1 * Math.atan2(y, x) + 2.6 * Math.log(Math.sqrt(qq) + 0.12), fio = 0.45 * ruido(grossos, a) + 0.55 * ruido(finos, a), h = teto * (0.6 + 0.4 * fio);
      if (h > alt[o]) { alt[o] = h; tom[o] = 0.25 * clara + 0.75 * ss(fio, 0.12, 0.88); }
    }
  }
  for (let i = 0; i < alt.length; i++) d.set([255 * Math.max(0.4, Math.min(1, alt[i] * 1.16)), 255 * tom[i], 0, 255], i * 4);
  return textura(d, lado);
}
function textura(d: Uint8Array<ArrayBuffer>, lado: number) {
  const t = new THREE.DataTexture(d, lado, lado, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
function pintar(lado: number, f: (g: CanvasRenderingContext2D) => void) {
  const c = Object.assign(document.createElement('canvas'), { width: lado, height: lado });
  f(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const texIris = () => pintar(256, (g) => {
  const r = sorteio(3), gr = g.createRadialGradient(128, 128, 30, 128, 128, 128);
  gr.addColorStop(0, '#c9752c'); gr.addColorStop(0.55, '#8a4315'); gr.addColorStop(0.86, '#4a1f0c'); gr.addColorStop(1, '#1a0b07');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill();
  for (let i = 0; i < 170; i++) { const a = r() * 6.283, i0 = 50 + r() * 14, i1 = 82 + r() * 32; g.strokeStyle = r() > 0.5 ? `rgba(255,186,110,${0.1 + r() * 0.25})` : `rgba(50,18,6,${0.1 + r() * 0.25})`; g.lineWidth = 1 + r() * 1.8; g.beginPath(); g.moveTo(128 + Math.cos(a) * i0, 128 + Math.sin(a) * i0); g.lineTo(128 + Math.cos(a + 0.04) * i1, 128 + Math.sin(a + 0.04) * i1); g.stroke(); }
});
const texSombra = () => pintar(128, (g) => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(34,18,14,.62)'); gr.addColorStop(0.5, 'rgba(34,18,14,.3)'); gr.addColorStop(1, 'rgba(34,18,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
const texBochecha = () => pintar(64, (g) => { const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,150,150,.55)'); gr.addColorStop(1, 'rgba(255,150,150,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

/** Guarda o que é feito uma vez só e serve a todos os personagens (por isso ninguém solta estas peças). */
const uma = <X>(f: () => X) => { let x: X | undefined; return () => (x ??= f()); };
export const TEX = { fios: uma(texFios), mechas: uma(texMechas), cachos: uma(texCachos), iris: uma(texIris), sombra: uma(texSombra), bochecha: uma(texBochecha) };

/* ---------- Shader do pelo ---------- */
const VERT = /* glsl */ `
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
const FRAG = /* glsl */ `
uniform sampler2D uFios, uMechas;
uniform vec3 uRaiz, uMeio, uPonta, uSol, uContra;
uniform float uRep, uMecha;
#ifdef TAPA
uniform vec4 uTapa[6];
#endif
#ifdef JEITO
uniform float uN;
uniform vec3 uJeito, uBarriga[3]; // cacheado, comprido e barriga de outra cor: ligado ou não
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
  #ifdef JEITO
  face *= 1.0 - uJeito.x; // sem deslocar as faces do cubo, os cachos se encontram espelhados e não aparece emenda
  #endif
  uv = (atan(uv) * 0.63662 + 0.5) * uRep + face;
  vec4 m = texture2D(uMechas, uv);
  // As pontas se juntam no centro da mecha.
  uv += (m.rg - 0.5) * vH * vH * 0.055 * uMecha;
  vec2 f = texture2D(uFios, uv).rg;
  float alt = f.r * (0.86 + 0.14 * m.b);
  float al = 1.0, fundo = 0.12;
  #ifdef JEITO
  fundo = max(fundo, 1.01 / uN); // a primeira casca é sempre cheia: peça sem miolo não fica furada
  #endif
  if (vH > fundo) { al = smoothstep(vH - 0.05, vH + 0.09, alt); if (al < 0.03) discard; }

  vec3 N = normalize(vNormal), T = normalize(vFio), E = normalize(vVista);
  float ne = max(dot(N, E), 0.0);
  // Contorno macio: no limite as pontas somem aos poucos, sem fiapo solto.
  float some = 0.75 * smoothstep(0.55, 1.0, 1.0 - ne) * smoothstep(0.45, 1.0, vH);
  #ifdef JEITO
  some = mix(some, 0.97 * smoothstep(0.34, 0.92, 1.0 - ne) * smoothstep(0.34, 0.96, vH), uJeito.y); // o fio comprido faria mechas pontudas aqui
  #endif
  al *= 1.0 - some;

  // Sombra que o objeto, os braços e os pés fazem no pelo.
  float tapa = 1.0;
  #ifdef TAPA
  for (int i = 0; i < 6; i++) { float q = length(vLocal - uTapa[i].xyz) / max(uTapa[i].w, 0.001); tapa *= 1.0 - 0.62 * (1.0 - smoothstep(0.72, 1.5, q)) * step(0.01, uTapa[i].w); }
  #endif

  float tl = dot(T, uSol), nl = dot(N, uSol);
  float dif = mix(sqrt(max(0.0, 1.0 - tl * tl)) * smoothstep(-0.5, 0.6, nl), clamp((nl + 0.45) / 1.45, 0.0, 1.0), 0.62);
  vec3 H = normalize(uSol + E); float th = dot(T, H);
  float fio = pow(sqrt(max(0.0, 1.0 - th * th)), 26.0) * smoothstep(-0.1, 0.6, nl);
  float raiz = mix(1.0, 0.42 + 0.58 * smoothstep(0.05, 0.95, vH), smoothstep(0.1, 0.5, vCurto));
  float ceu = 0.5 + 0.5 * N.y;
  vec3 cRaiz = uRaiz, cMeio = uMeio, cPonta = uPonta;
  #ifdef JEITO
  float bar = uJeito.z * smoothstep(0.64, 0.8, dot(d, vec3(0.0, -0.3497, 0.9369)) + (m.b - 0.5) * 0.12 + (f.g - 0.5) * 0.05);
  cRaiz = mix(cRaiz, uBarriga[0], bar); cMeio = mix(cMeio, uBarriga[1], bar); cPonta = mix(cPonta, uBarriga[2], bar);
  #endif
  vec3 cor = mix(cRaiz, cMeio, smoothstep(0.05, 0.62, vH));
  cor = mix(cor, cPonta, smoothstep(0.55, 1.0, vH) * 0.75);
  cor *= (0.84 + 0.3 * f.g) * (0.86 + 0.28 * m.b);
  vec3 luz = vec3(1.0, 0.965, 0.92) * dif * 1.12 + mix(vec3(0.26, 0.17, 0.16), vec3(0.40, 0.40, 0.45), ceu);
  vec3 c = cor * luz * raiz * tapa;
  c += mix(cPonta, vec3(1.0), 0.35) * fio * 0.16 * vH * tapa * (0.6 + 0.8 * f.g);
  // Luz de trás atravessando as pontas.
  float bd = pow(1.0 - ne, 3.0) * vH;
  c += cPonta * bd * (0.22 + 0.7 * max(dot(N, uContra), 0.0)) * tapa;
  gl_FragColor = vec4(c, al);
  #include <colorspace_fragment>
}`;

/** Blending com alfa certo para copiar a figura num canvas transparente. */
export const MISTURA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const;

/* ---------- Malhas ---------- */
export type Comprimento = (d: THREE.Vector3) => number;
export type Pente = (d: THREE.Vector3, n: THREE.Vector3, o: THREE.Vector3) => void;
type Molde = (d: THREE.Vector3, o: THREE.Vector3) => THREE.Vector3;
export const perto = (d: THREE.Vector3, e: THREE.Vector3, larg: number) => Math.exp(-(Math.acos(Math.min(1, d.dot(e))) ** 2) / (larg * larg));
/** Esfera moldada, com normal da própria forma, comprimento do pelo e penteado por ponto. */
export function malha(molde: Molde, segs: number, curto: Comprimento, pente: Pente) {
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
export const elipse = (x: number, y: number, z: number): Molde => (d, o) => o.set(d.x * x, d.y * y, d.z * z);
export const cair: Pente = (_d, _n, o) => { o.set(0, -1.15, 0.1); };

/* ---------- Pelo numa malha ---------- */
/** Raiz (bem mais escura), meio e ponta. */
export type Tons = readonly [number, number, number];
const SOL = V(-0.5, 0.72, 0.62).normalize(), CONTRA = V(0.62, 0.45, -0.64).normalize();
export const semTapa = () => Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0));
export type Pelagem = { m: THREE.ShaderMaterial; x: THREE.InstancedMesh; n: number };
export type OpcoesPelo = {
  /** Altura do pelo e quantas cascas. */
  comp: number; cascas: number;
  /** Tamanho da peça perto do corpo (mantém o fio com a mesma grossura). */
  rep: number;
  /** Quanto as pontas se juntam em mechas. */
  mecha: number;
  tons: Tons; ordem: number;
  /** Só dos novelos: pelo cacheado, pelo comprido (o contorno some mais cedo, para não ficar espetado) e barriga de outra cor. */
  jeito?: { cachos?: boolean; longo?: boolean; barriga?: Tons };
  /** Sem miolo (só com `jeito`): peça pequena, encostada em outra, que não esconde nada atrás dela. É um desenho a menos. */
  oco?: boolean;
  /** O pelo que atrasa quando o corpo se mexe e as sombras que caem nele (só o corpo tem). */
  vento?: THREE.Vector3; tapa?: THREE.Vector4[];
};
/** A placa esquece o programa do pelo quando o último material sai. O primeiro de cada tipo fica, para a próxima miniatura não compilar tudo de novo. */
const tipos = new Set<string>(), miolos = new Map<number, THREE.MeshLambertMaterial>();
/** Miolo + cascas de pelo. Quem chama guarda `pelo` para trocar a qualidade e solta o que está em `lixo`. */
export function peludo(g: THREE.BufferGeometry, o: OpcoesPelo) {
  const cores = (t: Tons) => t.map((c) => new THREE.Color(c)), [raiz, meio, ponta] = cores(o.tons), j = o.jeito;
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, ...MISTURA, defines: { ...(j ? { JEITO: '' } : {}), ...(o.tapa ? { TAPA: '' } : {}) }, uniforms: {
    uN: { value: o.cascas }, uComp: { value: o.comp }, uVento: { value: o.vento ?? V() }, uFios: { value: j?.cachos ? TEX.cachos() : TEX.fios() }, uMechas: { value: TEX.mechas() }, uRep: { value: o.rep }, uMecha: { value: o.mecha },
    uRaiz: { value: raiz }, uMeio: { value: meio }, uPonta: { value: ponta }, uSol: { value: SOL }, uContra: { value: CONTRA }, ...(o.tapa ? { uTapa: { value: o.tapa } } : {}),
    ...(j ? { uJeito: { value: V(+!!j.cachos, +!!j.longo, +!!j.barriga) }, uBarriga: { value: cores(j.barriga ?? o.tons) } } : {}),
  } });
  const cor = raiz.clone().lerp(meio, 0.25), k = cor.getHex(), miolo = miolos.get(k) ?? new THREE.MeshLambertMaterial({ color: cor }); miolos.set(k, miolo);
  const x = new THREE.InstancedMesh(g, m, o.cascas); x.frustumCulled = false; x.renderOrder = o.ordem;
  const grupo = new THREE.Group(); if (!o.oco) grupo.add(new THREE.Mesh(g, miolo)); grupo.add(x);
  const tipo = `${!!j}${!!o.tapa}`, novo = !tipos.has(tipo); tipos.add(tipo);
  return { grupo, pelo: { m, x, n: o.cascas } as Pelagem, lixo: (novo ? [x] : [m, x]) as { dispose(): void }[] };
}
/** Menos cascas em computador lento: continua peludo, pesa menos. */
export function qualidadeDoPelo(pelos: Pelagem[], k: number) { for (const p of pelos) { const n = Math.max(6, Math.round(p.n * k)); p.x.count = n; p.m.uniforms.uN.value = n; } }

/* ---------- Olhos de vidro ---------- */
/** Calota encostada no globo: a íris e a pupila acompanham a curva do olho. */
const calota = (ang: number) => { const g = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, ang); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (p.getX(i) / Math.sin(ang)) * 0.5, 0.5 + (p.getZ(i) / Math.sin(ang)) * 0.5); g.rotateX(Math.PI / 2); return g; };
/** Meia bola peluda, com o corte reto na frente: abre e fecha girando. */
const palpebra = () => {
  const g = malha(elipse(1, 1, 1), 40, () => 1, (_d, _n, o) => { o.set(0, 0, 1.3); });
  const ix = g.index!, p = g.attributes.position, f: number[] = []; for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (t.every((k) => p.getY(k) > -0.03)) f.push(...t); } g.setIndex(f);
  return g;
};
export const OLHO = {
  branco: uma(() => new THREE.MeshPhysicalMaterial({ color: 0xfffaf5, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03 })),
  iris: uma(() => new THREE.MeshPhysicalMaterial({ map: TEX.iris(), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 })),
  preto: uma(() => new THREE.MeshPhysicalMaterial({ color: 0x090607, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 })),
  brilho: uma(() => new THREE.MeshBasicMaterial({ color: 0xffffff })),
  gIris: uma(() => calota(0.66)), gPupila: uma(() => calota(0.42)), gPalpebra: uma(palpebra),
};
export const FORMA = { bola: uma(() => new THREE.SphereGeometry(1, 48, 36)), circulo: uma(() => new THREE.CircleGeometry(1, 40)) };

/* ---------- Luz ---------- */
export function luzes(cena: THREE.Scene, env: THREE.Texture) {
  cena.environment = env; cena.environmentIntensity = 0.9;
  const sol = new THREE.DirectionalLight(0xfff4e8, 1.9); sol.position.copy(SOL); cena.add(sol);
  const contra = new THREE.DirectionalLight(0xffffff, 0.9); contra.position.copy(CONTRA); cena.add(contra);
}
/** Estúdio de luz: três painéis que aparecem refletidos nos olhos e nos objetos. */
function estudio(r: THREE.WebGLRenderer) {
  const sala = new THREE.Scene(), cx = new THREE.BoxGeometry(1, 1, 1);
  const painel = (cor: number, forca: number, p: number[], e: number[]) => { const m = new THREE.Mesh(cx, new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca) })); m.position.set(p[0], p[1], p[2]); m.scale.set(e[0], e[1], e[2]); sala.add(m); };
  const casca = new THREE.Mesh(cx, new THREE.MeshBasicMaterial({ color: 0x5c5a5e, side: THREE.BackSide })); casca.scale.setScalar(20); sala.add(casca);
  painel(0xffffff, 9, [-5, 6, 6], [5, 4, 0.2]); painel(0xfff0e6, 4, [7, 2, 3], [0.2, 6, 4]); painel(0xffffff, 3, [0, 9.5, 0], [8, 0.2, 8]); painel(0xffc9b8, 0.8, [0, -9.5, 0], [18, 0.2, 18]);
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(sala, 0.03).texture; pm.dispose();
  return env;
}

/* ---------- Palco: um WebGL só para todos os personagens ---------- */
/** Maior quadro que o palco desenha. Ele começa pequeno e cresce até aqui só quando alguém precisa. */
export const MAX_PALCO = 1200;
type Palco = { r: THREE.WebGLRenderer; env: THREE.Texture; lado: number };
let palco: Palco | null | undefined;
const aoDesligarPalco = new Set<(e?: unknown) => void>();
/** Avisa quem desenha quando a placa de vídeo falha: cada um troca para o desenho parado. */
export const quandoDesligar = (f: (e?: unknown) => void) => { aoDesligarPalco.add(f); };
export function desligarPalco(e?: unknown) {
  if (palco === null) return;
  try { palco?.r.dispose(); } catch { /* a placa já caiu */ }
  palco = null;
  for (const f of aoDesligarPalco) f(e);
}
export function abrirPalco(): Palco | null {
  if (palco !== undefined) return palco;
  try {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true });
    r.setPixelRatio(1); r.setSize(256, 256, false); r.setClearColor(0, 0);
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); desligarPalco('contexto do WebGL perdido'); });
    // Montar o estúdio já desenha: a placa que aceita criar o contexto e falha ao desenhar cai aqui.
    palco = { r, env: estudio(r), lado: 256 };
  } catch { palco = null; }
  return palco;
}
/** Um quadro para desenhar: a cena, a câmera, o tamanho em que é desenhada e o canvas que recebe a cópia. */
export type Quadro = { cena: THREE.Scene; cam: THREE.Camera; px: number; g: CanvasRenderingContext2D };
/**
 * Desenha vários quadros lado a lado no palco e só depois copia cada um para o seu canvas. Copiar é a parte
 * cara (a placa precisa terminar o palco inteiro), então ela acontece uma vez por leva, não uma por personagem.
 */
export function desenharQuadros(qs: Quadro[]) {
  const p = palco; if (!p || !qs.length) return;
  const maior = Math.max(...qs.map((q) => q.px)), area = qs.reduce((s, q) => s + (q.px + 2) ** 2, 0);
  const quer = Math.min(MAX_PALCO, Math.max(maior, Math.ceil(Math.sqrt(area) / 128) * 128));
  if (quer > p.lado) { p.lado = quer; p.r.setSize(quer, quer, false); }
  p.r.setScissorTest(true);
  let x = 0, y = 0, alta = 0, leva: { q: Quadro; x: number; y: number }[] = [];
  const copiar = () => {
    for (const { q, x, y } of leva) { const { width: w, height: h } = q.g.canvas; q.g.clearRect(0, 0, w, h); q.g.imageSmoothingQuality = 'high'; q.g.drawImage(p.r.domElement, x, p.lado - y - q.px, q.px, q.px, 0, 0, w, h); }
    leva = []; x = y = alta = 0;
  };
  for (const q of qs) {
    if (x + q.px > p.lado) { x = 0; y += alta + 2; alta = 0; }
    if (y + q.px > p.lado) copiar();
    p.r.setViewport(x, y, q.px, q.px); p.r.setScissor(x, y, q.px, q.px); p.r.clear(); p.r.render(q.cena, q.cam);
    leva.push({ q, x, y }); x += q.px + 2; alta = Math.max(alta, q.px);
  }
  copiar();
}

/** Quem pediu menos movimento no sistema (pode mudar com o app aberto). */
const menos = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const calmo = () => !!menos?.matches;
export const quandoMudarCalma = (f: () => void) => { menos?.addEventListener('change', f); };
/** Onde está o mouse, para os olhos seguirem. */
export const mouse = { x: 0, y: 0, at: -1e9 };
if (typeof addEventListener === 'function') addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.at = performance.now(); }, { passive: true });
