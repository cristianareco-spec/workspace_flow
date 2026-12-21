/**
 * Pelúcia dos novelos (0.35): bichinhos de pelo de verdade, em 3D, desenhados no próprio app
 * (tudo em código: sem rede, sem modelo 3D de fora e sem imagem de fora).
 *
 * Pelo: "cascas" (shell texturing). O corpo é desenhado N vezes, cada cópia um pouco mais para fora;
 * em cada casca só sobram os pontos onde passa um fio. Empilhadas, viram fios com raiz escura e ponta
 * clara, que caem com a gravidade e atrasam quando o corpo se mexe. Três texturas: pelúcia curta,
 * pelo longo e cacheado (bouclé, como toalha felpuda).
 *
 * Rosto: olhos brilhantes em peças separadas (globo, pupila que segue o mouse, pálpebras de cima e
 * de baixo) e sobrancelhas de pelo. Bichos: novelo, urso, gato e pato (orelhas, focinho, bico).
 *
 * Um único WebGL desenha todos os novelos da tela (o navegador só aguenta poucos contextos WebGL):
 * cada avatar é um <canvas> 2D que recebe a cópia do seu quadro. Fora da tela não desenha, e
 * com "menos movimento" ligado desenha um quadro só, parado.
 */
import * as THREE from 'three';
import { PELO_COR, type Avatar } from '../data/novelos';

export type HumorPelucia = 'parado' | 'trabalhando' | 'feliz' | 'esperando' | 'triste';

/* ---------- Shader do pelo ---------- */
const RUIDO = /* glsl */ `
float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

const VERT = /* glsl */ `
attribute vec3 dir;
uniform float uN, uComp, uTop, uCacho, uRosto, uChapeu, uLongo, uOrelhas, uPiso;
uniform vec3 uVento, uOlhoE, uOlhoD, uBoca;
varying vec3 vDir, vNormal, vVista;
varying float vH, vTopo;
${RUIDO}
void main(){
  float h = (float(gl_InstanceID) + 1.0) / uN;
  vec3 n = normalize(normal);
  vec3 d = normalize(dir);
  float m = 0.85 + 0.3 * vnoise(d * 4.0);
  vec3 desvio = vec3(0.0);
  float semPeso = 0.0;
  // Topete (só no corpo)
  if (uTop > -0.5 && uChapeu < 0.5) {
    float tk = 1.0 - 0.55 * uLongo;
    if (uTop < 0.5) { float up = smoothstep(0.78, 0.97, d.y); m += up * 0.4 * tk; desvio += vec3(0.2, 0.0, 0.8) * up * h * h * 0.7 * tk; }
    else if (uTop < 1.5) { float up = smoothstep(0.6, 0.9, d.y); float esp = step(0.5, vnoise(d * 9.0)); m += up * (0.7 + 2.2 * esp) * tk; semPeso = up; }
    else if (uTop < 2.5) { float up = smoothstep(0.66, 0.92, d.y); m += up * 1.3 * tk; desvio += vec3(sin(h * 9.0 + d.x * 14.0), 0.3, cos(h * 9.0 + d.z * 14.0)) * up * h * 0.9 * tk; }
    else { float f = smoothstep(0.42, 0.7, d.y) * smoothstep(0.05, 0.5, d.z) * (1.0 - smoothstep(0.92, 1.0, d.y)); m += f * 1.3 * tk; desvio += vec3(0.0, -1.0, 0.35) * f * h * h * 1.8; }
  }
  // Rosto: o pelo baixa em volta dos olhos e da boca, como numa pelúcia costurada.
  m *= mix(1.0, 0.1, uRosto * smoothstep(0.95, 0.985, dot(d, uOlhoE)));
  m *= mix(1.0, 0.1, uRosto * smoothstep(0.95, 0.985, dot(d, uOlhoD)));
  m *= mix(1.0, 0.25, uRosto * smoothstep(0.975, 0.995, dot(d, uBoca)));
  // Nas orelhas o pelo é mais curto, para a ponta aparecer.
  m *= mix(1.0, 0.14, uOrelhas * smoothstep(0.9, 0.98, max(dot(d, vec3(-0.5247, 0.8476, 0.0605)), dot(d, vec3(0.5247, 0.8476, 0.0605)))));
  // Debaixo do chapéu o pelo fica baixinho.
  m *= mix(1.0, 0.04, uChapeu * smoothstep(0.36, 0.5, d.y));
  float len = uComp * m;
  vec3 fofo = (vec3(vnoise(d * 5.0 + 1.3), vnoise(d * 5.0 + 7.1), vnoise(d * 5.0 + 3.7)) - 0.5) * 0.42;
  // Cacheado: a superfície ganha gominhos e cada fio enrola em espiral.
  float gomo = uCacho * 0.085 * smoothstep(0.3, 0.72, vnoise(d * 9.5));
  vec3 t1 = normalize(cross(n, vec3(0.03, 1.0, 0.02)));
  vec3 t2 = cross(n, t1);
  float fase = vnoise(d * 13.0) * 12.566;
  vec3 cacho = (t1 * sin(h * 8.0 + fase) + t2 * cos(h * 8.0 + fase)) * uCacho * 0.5;
  vec3 p = position + n * (gomo + len * h);
  p += (fofo * (1.0 - uCacho * 0.6) + desvio + cacho) * len * h;
  p += (vec3(0.0, -0.36 - 0.22 * uLongo, 0.0) * (1.0 - semPeso) * (1.0 - uCacho * 0.75) + uVento) * len * h * h;
  p.y = max(p.y, uPiso);
  vH = h; vDir = d; vTopo = n.y;
  vNormal = normalize(normalMatrix * normalize(n + (fofo + cacho * 0.6) * 0.6 * h));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vVista = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uCor, uCor2, uPonta, uLuz;
uniform float uDens, uCacho, uBarriga, uFino;
varying vec3 vDir, vNormal, vVista;
varying float vH, vTopo;
${RUIDO}
void main(){
  vec3 b = normalize(vDir);
  vec3 q = b * uDens;
  vec3 c = floor(q);
  vec3 f = fract(q) - 0.5;
  vec3 j = vec3(hash3(c), hash3(c + 7.1), hash3(c + 3.3)) - 0.5;
  vec3 d3 = f - j * 0.55;
  d3 -= b * dot(d3, b);
  float d = length(d3);
  float rnd = hash3(c + 1.7);
  // A maioria dos fios para um pouco antes; uns poucos vão até o fim e quebram o contorno.
  float alto = hash3(c + 5.9) > 0.99 ? 0.8 : 0.6 + 0.3 * rnd;
  float a = 1.0;
  if (vH > 0.22) {
    if (vH > alto) discard;
    float raio = (0.74 * (1.0 - pow(vH / alto, 1.7)) + 0.1) * uFino;
    a = (1.0 - smoothstep(raio * 0.45, raio, d)) * (1.0 - 0.5 * vH * vH);
    if (a < 0.02) discard;
  }
  vec3 N = normalize(vNormal), V = normalize(vVista), L = normalize(uLuz);
  // No contorno as pontas somem aos poucos: borda macia em vez de pontinhos soltos.
  a *= 1.0 - 0.9 * smoothstep(0.5, 1.0, 1.0 - abs(dot(N, V))) * smoothstep(0.25, 1.0, vH);
  if (a < 0.02) discard;
  float dif = clamp((dot(N, L) + 0.7) / 1.7, 0.0, 1.0);
  float ao = 0.5 + 0.5 * pow(vH, 0.7);
  float chao = 0.66 + 0.34 * smoothstep(-0.9, 0.6, vTopo);
  float borda = pow(1.0 - max(dot(N, V), 0.0), 2.4) * 0.34 * vH;
  float brilho = pow(max(dot(reflect(-L, N), V), 0.0), 9.0) * 0.14 * vH;
  float bz = dot(b, vec3(0.0, -0.3497, 0.9369)) + (vnoise(b * 6.0) - 0.5) * 0.1;
  float mk = uBarriga * smoothstep(0.6, 0.8, bz);
  vec3 base = mix(uCor, uCor2, mk);
  vec3 ponta = mix(uPonta, mix(uCor2, vec3(1.0), 0.3), mk);
  vec3 cor = mix(base * 0.72, ponta, smoothstep(0.1, 1.0, vH)) * (0.82 + 0.36 * rnd) * (0.9 + 0.2 * vnoise(b * 7.0));
  vec3 col = cor * (0.6 + 0.62 * dif) * ao * chao + (borda + brilho) * mix(cor, vec3(1.0), 0.25);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(lum), col, 1.4), 0.0);
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

/* ---------- Cores ---------- */
const CREME = 0xf4efe6, ESCURO = 0x1b1920;
const corPelo = (pelo: Avatar['pelo']) => new THREE.Color(PELO_COR[pelo].hex);

/* ---------- Formas do corpo ---------- */
type Forma = Avatar['forma'];
/** Leva um ponto da esfera para a forma do corpo (gordinho, com a base assentada no chão). */
const ORELHA = [new THREE.Vector3(-0.52, 0.84, 0.06).normalize(), new THREE.Vector3(0.52, 0.84, 0.06).normalize()];
function moldar(forma: Forma, d: THREE.Vector3, out = new THREE.Vector3(), bicho: Avatar['bicho'] = 'novelo') {
  let x = d.x, y = d.y, z = d.z;
  if (forma === 'almofada') { const k = 0.9 / Math.pow(x ** 4 + y ** 4 + z ** 4, 0.25); x *= k; y *= k; z *= k; }
  else if (forma === 'pera') { const w = 1.1 - 0.36 * THREE.MathUtils.smoothstep(y, -0.5, 1); x *= w; z *= w; y *= 1.1; }
  else if (forma === 'ovo') { const w = 1.1 - 0.26 * THREE.MathUtils.smoothstep(y, -0.3, 1); x *= w; z *= w; y *= 1.16; }
  else { x *= 1.08; z *= 1.08; y *= 1.02; }
  if (y < -0.62) y = -0.62 + (y + 0.62) * 0.7;
  // Orelhas nascem do próprio corpo (o pelo continua por cima): pontudas no gato, redondas no urso.
  if (bicho === 'gato' || bicho === 'urso') for (const e of ORELHA) {
    const k = d.dot(e);
    const b = bicho === 'gato' ? 0.64 * Math.pow(Math.max(0, 1 - Math.acos(Math.min(1, k)) / 0.34), 1.25) : 0.2 * THREE.MathUtils.smoothstep(k, 0.9, 0.99);
    x += e.x * b; y += e.y * b; z += e.z * b;
  }
  return out.set(x, y, z);
}
const corpos = new Map<string, THREE.BufferGeometry>();
function corpoDe(forma: Forma, bicho: Avatar['bicho']) {
  let g = corpos.get(forma + bicho);
  if (g) return g;
  g = new THREE.SphereGeometry(1, 80, 60);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const dir = new Float32Array(pos.array as Float32Array);
  const nor = g.attributes.normal as THREE.BufferAttribute;
  const d = new THREE.Vector3(), p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    moldar(forma, d, p, bicho);
    // Normal pela inclinação da própria forma (sem emenda na costura da esfera).
    t1.set(d.z, 0, -d.x); if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0); t1.normalize();
    t2.crossVectors(d, t1).normalize();
    moldar(forma, a.copy(d).addScaledVector(t1, 0.01).normalize(), a, bicho).sub(p);
    moldar(forma, b.copy(d).addScaledVector(t2, 0.01).normalize(), b, bicho).sub(p);
    a.cross(b).normalize(); if (a.dot(d) < 0) a.negate();
    pos.setXYZ(i, p.x, p.y, p.z); nor.setXYZ(i, a.x, a.y, a.z);
  }
  g.setAttribute('dir', new THREE.BufferAttribute(dir, 3));
  corpos.set(forma + bicho, g);
  return g;
}

/* ---------- Peças compartilhadas ---------- */
let G: Record<string, THREE.BufferGeometry> | null = null;
function geos() {
  if (G) return G;
  const comDir = <T extends THREE.BufferGeometry>(g: T) => {
    const p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
    const dir = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); dir.set([v.x, v.y, v.z], i * 3); }
    g.setAttribute('dir', new THREE.BufferAttribute(dir, 3));
    return g;
  };
  const arco = (r: number, t: number, ang: number) => new THREE.TorusGeometry(r, t, 10, 28, ang);
  // Orelha de gato: uma gota pontuda (esfera puxada para cima).
  const gota = new THREE.SphereGeometry(1, 28, 20);
  { const p = gota.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 - 0.75 * THREE.MathUtils.smoothstep(y, -0.2, 1); p.setXYZ(i, p.getX(i) * k, y > 0 ? y * 1.5 : y * 0.6, p.getZ(i) * k * 0.55); } gota.computeVertexNormals(); }
  G = {
    tufo: comDir(new THREE.SphereGeometry(1, 28, 20)),
    gota: comDir(gota),
    bola: new THREE.SphereGeometry(1, 36, 28),
    meia: new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    disco: new THREE.CylinderGeometry(1, 1, 1, 40),
    anel: new THREE.TorusGeometry(1, 0.12, 12, 40),
    sorriso: arco(0.15, 0.026, Math.PI * 0.75),
    circ: new THREE.CircleGeometry(1, 32),
    cone: new THREE.ConeGeometry(1, 1, 24),
    caixa: new THREE.BoxGeometry(1, 1, 1),
  };
  return G;
}

const OLHO_E = new THREE.Vector3(-0.205, 0.45, 0.88).normalize();
const OLHO_D = new THREE.Vector3(0.205, 0.45, 0.88).normalize();
const BOCA = new THREE.Vector3(0, 0.2, 0.98).normalize();
// Vetor nulo: o produto escalar dá 0 e nenhuma zona do rosto é ligada (um vetor "longe" ligava meio corpo).
const LONGE = new THREE.Vector3(0, 0, 0);
const COMP = { pelucia: [0.13, 0.19, 0.26], longo: [0.3, 0.42, 0.56], cacheado: [0.1, 0.14, 0.18] } as const;
const R_OLHO = 0.19;

type Olho = { raiz: THREE.Group; mira: THREE.Group; cima: THREE.Mesh; baixo: THREE.Mesh; sobr?: THREE.Object3D; lado: number; fechado: boolean };
const amort = (atual: number, alvo: number, dt: number, vel = 12) => atual + (alvo - atual) * (1 - Math.exp(-vel * dt));

/** Um novelo montado: corpo de pelo, rosto, bicho (orelhas, focinho, bico) e acessório. */
export class Pelucia {
  cena = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  corpo = new THREE.Group();
  a: Avatar;
  comp: number;
  pelos: THREE.ShaderMaterial[] = [];
  olhos: Olho[] = [];
  boca: THREE.Mesh; bocaO: THREE.Mesh; bocaTriste: THREE.Mesh;
  bicoBaixo?: THREE.Object3D;
  braco: THREE.Group;
  sombra: THREE.Mesh;
  humor: HumorPelucia = 'parado';
  alvo = new THREE.Vector2(); olhar = new THREE.Vector2(); cabeca = new THREE.Vector2();
  // Cada novelo tem o seu ritmo: nunca dois se mexem juntos.
  semente = Math.random() * 100;
  piscaAte = 0; proxPisca = 1 + Math.random() * 4; duplo = false;
  sacada = 0; sacadaAlvo = new THREE.Vector2();
  oba = 0; aceno = 0;
  abre = 1; aperta = 0; sob = 0; sobGiro = 0;
  private piso = -1;
  private shells: number;
  private descartar: { dispose(): void }[] = [];
  private mat = <T extends THREE.Material>(m: T) => { this.descartar.push(m); return m; };

  constructor(a: Avatar, shells: number) {
    this.a = a; this.shells = shells;
    const g = geos();
    const base = corPelo(a.pelo);
    const comp = this.comp = COMP[a.textura][a.comprimento - 1];
    this.piso = this.sup(new THREE.Vector3(0, -1, 0)).y - 0.05;
    this.cam.position.set(0, 0.42, 7.5);
    this.cam.lookAt(0, 0.16, 0);
    this.cena.add(new THREE.HemisphereLight(0xffffff, 0x8a7f78, 1.6));
    const sol = new THREE.DirectionalLight(0xffffff, 2.4); sol.position.set(-2.4, 3.2, 4); this.cena.add(sol);
    const contra = new THREE.DirectionalLight(0xffffff, 1.1); contra.position.set(2.5, 2, -3); this.cena.add(contra);
    this.cena.add(this.corpo);
    const mat = this.mat;

    // Sombra de contato no chão
    const st = sombraTex(); this.descartar.push(st);
    this.sombra = new THREE.Mesh(g.circ, mat(new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor })));
    this.sombra.rotation.x = -Math.PI / 2; this.sombra.position.y = this.sup(new THREE.Vector3(0, -1, 0)).y - 0.06; this.sombra.scale.setScalar(1.45);
    this.cena.add(this.sombra);

    // Corpo: miolo na cor da raiz + cascas de pelo
    const geo = corpoDe(a.forma, a.bicho);
    this.corpo.add(new THREE.Mesh(geo, mat(new THREE.MeshLambertMaterial({ color: base.clone().multiplyScalar(0.5) }))));
    this.corpo.add(this.peludo(geo, base, comp, shells, { rosto: 1, top: ['liso', 'arrepiado', 'cacho', 'franja'].indexOf(a.topete), cacho: a.textura === 'cacheado' ? 1 : 0, dens: a.textura === 'longo' ? 1.2 : a.textura === 'cacheado' ? 0.8 : 1.25 }));

    this.fiapos(geo, base, comp);

    // Pezinhos
    const pe = mat(new THREE.MeshStandardMaterial({ color: a.bicho === 'pato' ? corPelo('laranja') : base.clone().multiplyScalar(0.6), roughness: 0.95 }));
    const chao = this.sup(new THREE.Vector3(0, -1, 0)).y;
    for (const x of [-0.4, 0.4]) { const m = new THREE.Mesh(g.bola, pe); m.scale.set(0.12, 0.06, 0.17); m.position.set(x * 0.62, chao + 0.01, 0.62); this.corpo.add(m); }

    // Olhos: globo branco brilhante, pupila que gira lá dentro, brilho fixo e pálpebras na cor do pelo.
    const branco = mat(new THREE.MeshPhysicalMaterial({ color: 0xfdfcfa, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }));
    const iris = mat(new THREE.MeshPhysicalMaterial({ color: ESCURO, roughness: 0.1, clearcoat: 1 }));
    const irisCor = mat(new THREE.MeshPhysicalMaterial({ color: 0x9c5a1e, roughness: 0.25, clearcoat: 1 }));
    const luz = mat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const linha = mat(new THREE.MeshStandardMaterial({ color: ESCURO, roughness: 0.5 }));
    const palp = mat(new THREE.MeshLambertMaterial({ color: base.clone().multiplyScalar(0.8) }));
    // Sobrancelha no tom escuro do próprio pelo (não um risco preto solto).
    const sobCor = a.pelo === 'tinta' ? new THREE.Color(0x8d8a93) : base.clone().multiplyScalar(0.34);
    const sobMat = mat(new THREE.MeshStandardMaterial({ color: sobCor, roughness: 1 }));
    const grande = a.olhos === 'brilho' ? 1.14 : 1;
    const r = R_OLHO * grande;
    for (const [i, dir] of [OLHO_E, OLHO_D].entries()) {
      const raiz = new THREE.Group();
      raiz.position.copy(this.sup(dir)).multiplyScalar(1.0);
      raiz.lookAt(raiz.position.clone().add(new THREE.Vector3(dir.x * 0.3, dir.y * 0.25, 1)));
      const globo = new THREE.Mesh(g.bola, branco); globo.scale.setScalar(r); raiz.add(globo);
      const mira = new THREE.Group(); raiz.add(mira);
      const pup = new THREE.Mesh(g.bola, iris); pup.scale.set(r * (a.olhos === 'brilho' ? 0.44 : 0.34), r * (a.olhos === 'brilho' ? 0.47 : 0.37), r * 0.1); pup.position.z = r * 0.93; mira.add(pup);
      const iri = new THREE.Mesh(g.bola, irisCor); iri.scale.set(pup.scale.x * 1.42, pup.scale.y * 1.42, r * 0.1); iri.position.z = r * 0.885; mira.add(iri);
      const l1 = new THREE.Mesh(g.bola, luz); l1.scale.setScalar(r * 0.1); l1.position.set(-r * 0.28, r * 0.34, r * 0.92); raiz.add(l1);
      if (a.olhos === 'brilho') { const l2 = new THREE.Mesh(g.bola, luz); l2.scale.setScalar(r * 0.07); l2.position.set(r * 0.26, -r * 0.2, r * 1.0); raiz.add(l2); }
      const cima = new THREE.Mesh(g.meia, palp); cima.scale.setScalar(r * 1.07); raiz.add(cima);
      const baixo = new THREE.Mesh(g.meia, palp); baixo.scale.setScalar(r * 1.07); raiz.add(baixo);
      let sobr: THREE.Object3D | undefined;
      if (a.sobrancelha !== 'nenhuma') {
        const grossa = a.sobrancelha === 'grossa';
        sobr = new THREE.Group();
        const fio = this.peludo(g.tufo, sobCor, grossa ? 0.5 : 0.3, 12, { dens: 0.55 });
        fio.scale.set(r * (grossa ? 0.8 : 0.72), r * (grossa ? 0.2 : 0.1), r * 0.2);
        const miolo = new THREE.Mesh(g.bola, sobMat); miolo.scale.copy(fio.scale);
        sobr.add(miolo, fio); raiz.add(sobr);
      }
      this.corpo.add(raiz);
      this.olhos.push({ raiz, mira, cima, baixo, sobr, lado: i ? 1 : -1, fechado: a.olhos === 'piscando' && i === 1 });
    }

    // Boca (sorriso, "o" de espera e tristinha)
    const frente = a.bicho === 'urso' ? 0.17 : 0.03 + comp * 0.3;
    const bocaRaiz = new THREE.Group(); bocaRaiz.position.copy(this.sup(BOCA)).addScaledVector(BOCA, frente); bocaRaiz.lookAt(bocaRaiz.position.clone().add(BOCA)); this.corpo.add(bocaRaiz);
    bocaRaiz.scale.setScalar(0.5);
    this.boca = new THREE.Mesh(g.sorriso, linha); this.boca.rotation.z = Math.PI + Math.PI * 0.125; bocaRaiz.add(this.boca);
    this.bocaTriste = new THREE.Mesh(g.sorriso, linha); this.bocaTriste.rotation.z = Math.PI * 0.125; this.bocaTriste.position.y = -0.12; this.bocaTriste.scale.setScalar(0.7); bocaRaiz.add(this.bocaTriste);
    this.bocaO = new THREE.Mesh(g.anel, linha); this.bocaO.scale.setScalar(0.055); bocaRaiz.add(this.bocaO);
    if (a.bicho === 'pato') bocaRaiz.visible = false;

    // Bochechas rosadas
    if (a.bochecha) {
      const tex = bochechaTex(); this.descartar.push(tex);
      const bm = mat(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      for (const x of [-1, 1]) {
        const dir = new THREE.Vector3(0.42 * x, 0.24, 0.87).normalize();
        const m = new THREE.Mesh(g.circ, bm); m.scale.setScalar(0.11); m.position.copy(this.sup(dir)).addScaledVector(dir, comp * 0.6 + 0.02);
        m.lookAt(m.position.clone().add(dir)); this.corpo.add(m);
      }
    }

    // Bracinho que acena (cresce do lado quando dá oi)
    this.braco = new THREE.Group();
    const ombro = new THREE.Vector3(0.93, -0.08, 0.3).normalize();
    this.braco.position.copy(this.sup(ombro)).multiplyScalar(0.92);
    const mao = this.peludo(g.tufo, base, comp * 2.2, 14, { dens: 0.6, cacho: a.textura === 'cacheado' ? 1 : 0 });
    mao.scale.set(0.16, 0.34, 0.16); mao.position.y = 0.3;
    const maoMiolo = new THREE.Mesh(g.bola, mat(new THREE.MeshLambertMaterial({ color: base.clone().multiplyScalar(0.6) }))); maoMiolo.scale.copy(mao.scale); maoMiolo.position.copy(mao.position);
    this.braco.add(maoMiolo, mao); this.braco.scale.setScalar(0.001); this.corpo.add(this.braco);

    this.bicho(a, base);
    this.acessorio(a);
  }

  /** Ponto na superfície do corpo, na direção dada. */
  sup(dir: THREE.Vector3) { return moldar(this.a.forma, dir.clone().normalize(), new THREE.Vector3(), this.a.bicho); }

  /** Fiapos soltos: fios finos de verdade que passam do contorno e dão o ar macio de pelúcia. */
  private fiapos(geo: THREE.BufferGeometry, cor: THREE.Color, comp: number) {
    const a = this.a;
    if (this.shells < 50 || a.textura === 'cacheado') return;
    const pos = geo.attributes.position as THREE.BufferAttribute, nor = geo.attributes.normal as THREE.BufferAttribute, dir = geo.attributes.dir as THREE.BufferAttribute;
    const longo = a.textura === 'longo' ? 1 : 0;
    const N = longo ? 520 : 300, SEG = 4;
    const P = new Float32Array(N * SEG * 6), C = new Float32Array(N * SEG * 8);
    // Sorteio com semente fixa: o mesmo novelo tem sempre os mesmos fiapos.
    let sem = 1234567;
    const rnd = () => { sem |= 0; sem = (sem + 0x6d2b79f5) | 0; let t = Math.imul(sem ^ (sem >>> 15), 1 | sem); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const p = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
    const ponta = cor.clone().lerp(new THREE.Color(0xffffff), 0.3), creme = new THREE.Color(CREME).lerp(new THREE.Color(0xffffff), 0.4);
    const BAR = new THREE.Vector3(0, -0.3497, 0.9369), queda = 0.36 + 0.22 * longo;
    let k = 0;
    for (let tent = 0; k < N && tent < N * 12; tent++) {
      const i = Math.floor(rnd() * pos.count);
      d.fromBufferAttribute(dir, i);
      if (rnd() > Math.sqrt(Math.max(0, 1 - d.y * d.y)) + 0.08) continue;
      if (d.y < -0.4 || d.dot(OLHO_E) > 0.93 || d.dot(OLHO_D) > 0.93 || (d.z > 0.8 && d.y > 0.05 && d.y < 0.6 && Math.abs(d.x) < 0.45)) continue;
      p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
      n.x += (rnd() - 0.5) * 0.25; n.y += (rnd() - 0.5) * 0.25; n.z += (rnd() - 0.5) * 0.25; n.normalize();
      const len = comp * (0.8 + 0.3 * rnd());
      const c = a.barriga && d.dot(BAR) > 0.72 ? creme : ponta;
      const forca = 0.22 + 0.2 * rnd();
      for (let j = 0; j < SEG; j++) for (let e = 0; e < 2; e++) {
        const u = (j + e) / SEG, t = 0.45 + 0.55 * u;
        q.copy(p).addScaledVector(n, len * t); q.y -= queda * len * t * t; if (q.y < this.piso) q.y = this.piso;
        const o = (k * SEG + j) * 2 + e;
        P.set([q.x, q.y, q.z], o * 3);
        C.set([c.r, c.g, c.b, forca * Math.pow(1 - u, 1.3)], o * 4);
      }
      k++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 4));
    g.setDrawRange(0, k * SEG * 2);
    this.descartar.push(g);
    const m = this.mat(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
    const l = new THREE.LineSegments(g, m); l.renderOrder = 3; l.frustumCulled = false;
    this.corpo.add(l);
  }

  /** Malha coberta de pelo (as cascas). */
  private peludo(geo: THREE.BufferGeometry, cor: THREE.Color, comp: number, shells: number, o: { rosto?: number; top?: number; cacho?: number; dens?: number } = {}) {
    const m = this.mat(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uN: { value: shells }, uComp: { value: comp }, uTop: { value: o.top ?? -1 }, uChapeu: { value: o.rosto && (this.a.acessorio === 'bone' || this.a.acessorio === 'capacete') ? 1 : 0 }, uLongo: { value: this.a.textura === 'longo' ? 1 : 0 }, uOrelhas: { value: o.rosto && (this.a.bicho === 'gato' || this.a.bicho === 'urso') ? 1 : 0 }, uCacho: { value: o.cacho ?? 0 }, uRosto: { value: o.rosto ?? 0 },
        uVento: { value: new THREE.Vector3() }, uOlhoE: { value: o.rosto ? OLHO_E : LONGE }, uOlhoD: { value: o.rosto ? OLHO_D : LONGE }, uBoca: { value: o.rosto && this.a.bicho === 'novelo' ? BOCA : LONGE },
        uCor: { value: cor }, uCor2: { value: new THREE.Color(CREME) }, uBarriga: { value: o.rosto && this.a.barriga ? 1 : 0 }, uFino: { value: this.a.textura === 'longo' ? 0.6 : 1 },
        uPiso: { value: o.rosto ? this.piso : -99 },
        uPonta: { value: cor.clone().lerp(new THREE.Color(0xffffff), this.a.textura === 'longo' ? 0.16 : 0.08) }, uLuz: { value: new THREE.Vector3(-0.45, 0.62, 0.72) },
        uDens: { value: (this.shells >= 72 ? 84 : this.shells >= 48 ? 68 : this.shells >= 30 ? 50 : 38) * (o.dens ?? 1) },
      },
    }));
    this.pelos.push(m);
    const x = new THREE.InstancedMesh(geo, m, shells);
    x.frustumCulled = false;
    this.descartar.push(x);
    return x;
  }

  /** O que faz de um novelo um urso, um gato ou um pato. Desenhos nossos, sem copiar personagem de ninguém. */
  private bicho(a: Avatar, base: THREE.Color) {
    const g = geos(), mat = this.mat;
    const claro = base.clone().lerp(new THREE.Color(CREME), 0.78);
    const rosa = mat(new THREE.MeshStandardMaterial({ color: 0xf0a0ac, roughness: 0.8 }));
    const escuro = mat(new THREE.MeshStandardMaterial({ color: ESCURO, roughness: 0.35 }));
    const miolo = (cor: THREE.Color) => mat(new THREE.MeshLambertMaterial({ color: cor.clone().multiplyScalar(0.6) }));
    const cacho = a.textura === 'cacheado' ? 1 : 0;
    if (a.bicho === 'urso') {
      const f = new THREE.Group(); const dir = new THREE.Vector3(0, 0.25, 0.97).normalize();
      f.position.copy(this.sup(dir)).multiplyScalar(0.96); this.corpo.add(f);
      const fur = this.peludo(g.tufo, claro, 0.3, 16, { dens: 0.6, cacho }); fur.scale.set(0.24, 0.17, 0.15);
      const m = new THREE.Mesh(g.bola, miolo(claro)); m.scale.copy(fur.scale);
      const nariz = new THREE.Mesh(g.bola, escuro); nariz.scale.set(0.08, 0.055, 0.05); nariz.position.set(0, 0.08, 0.18);
      f.add(m, fur, nariz);
    } else if (a.bicho === 'gato') {
      const dir = new THREE.Vector3(0, 0.33, 0.94).normalize();
      const p = this.sup(dir).addScaledVector(dir, this.comp * 0.55 + 0.02);
      const nariz = new THREE.Mesh(g.bola, rosa); nariz.scale.set(0.055, 0.038, 0.04); nariz.position.copy(p); this.corpo.add(nariz);
      // Miolo rosado das orelhas, como nos gatinhos de pelúcia.
      const Y = new THREE.Vector3(0, 1, 0);
      for (const e of ORELHA) {
        const m = new THREE.Mesh(g.cone, rosa);
        m.scale.set(0.11, 0.34, 0.02);
        m.position.copy(this.sup(e)).addScaledVector(e, -0.36).add(new THREE.Vector3(0, 0, 0.15 + this.comp * 0.12));
        m.quaternion.setFromUnitVectors(Y, e);
        this.corpo.add(m);
      }
    } else if (a.bicho === 'pato') {
      const lar = mat(new THREE.MeshStandardMaterial({ color: corPelo('laranja'), roughness: 0.45 }));
      const dir = new THREE.Vector3(0, 0.27, 0.96).normalize();
      const b = new THREE.Group(); b.scale.setScalar(0.62); b.position.copy(this.sup(dir)).multiplyScalar(0.99); this.corpo.add(b);
      const cima = new THREE.Mesh(g.bola, lar); cima.scale.set(0.27, 0.085, 0.3); cima.position.set(0, 0.03, 0.14);
      const baixo = new THREE.Group(); const bm = new THREE.Mesh(g.bola, lar); bm.scale.set(0.21, 0.06, 0.23); bm.position.set(0, -0.045, 0.12); baixo.add(bm);
      b.add(cima, baixo); this.bicoBaixo = baixo;
    }
  }

  private acessorio(a: Avatar) {
    const g = geos(), mat = this.mat;
    const R = 1.03 + this.comp * 0.7;
    const topo = this.sup(new THREE.Vector3(0, 1, 0)).y;
    const peca = (geo: THREE.BufferGeometry, m: THREE.Material, pos: number[], esc: number[], rot: number[] = [0, 0, 0], pai: THREE.Object3D = this.corpo) => {
      const x = new THREE.Mesh(geo, m); x.position.set(pos[0], pos[1], pos[2]); x.scale.set(esc[0], esc[1], esc[2]); x.rotation.set(rot[0], rot[1], rot[2]); pai.add(x); return x;
    };
    const escuro = mat(new THREE.MeshStandardMaterial({ color: 0x2a2830, roughness: 0.35, metalness: 0.4 }));
    switch (a.acessorio) {
      case 'oculos': {
        const vidro = mat(new THREE.MeshPhysicalMaterial({ color: 0xdfeefa, transparent: true, opacity: 0.18, roughness: 0.05 }));
        for (const o of this.olhos) {
          peca(g.anel, escuro, [0, 0, R_OLHO * 0.75], [R_OLHO * 1.25, R_OLHO * 1.25, R_OLHO * 1.25], [0, 0, 0], o.raiz);
          peca(g.circ, vidro, [0, 0, R_OLHO * 0.76], [R_OLHO * 1.2, R_OLHO * 1.2, 1], [0, 0, 0], o.raiz);
        }
        break;
      }
      case 'bone': case 'capacete': {
        const bone = a.acessorio === 'bone';
        const m = mat(new THREE.MeshStandardMaterial({ color: bone ? corPelo('coral') : corPelo('amarelo'), roughness: bone ? 0.85 : 0.3 }));
        const t = new THREE.Group(); t.position.set(0, topo * 0.56, 0); t.rotation.set(-0.16, 0, 0.05); this.corpo.add(t);
        const larg = this.sup(new THREE.Vector3(1, 0.75, 0)).x + this.comp * 0.7 + 0.12;
        peca(g.meia, m, [0, 0, 0], [larg, topo * 0.56 + this.comp * 0.6, larg], [0, 0, 0], t);
        if (bone) peca(g.disco, m, [0, 0.02, larg * 0.95], [larg * 0.6, 0.04, larg * 0.5], [0.1, 0, 0], t);
        else peca(g.disco, m, [0, 0.02, 0], [larg * 1.16, 0.04, larg * 1.16], [0, 0, 0], t);
        break;
      }
      case 'gravata': {
        const m = mat(new THREE.MeshStandardMaterial({ color: corPelo('azul'), roughness: 0.6 }));
        const p = this.sup(new THREE.Vector3(0, -0.62, 0.78));
        peca(g.caixa, m, [0, p.y + 0.14, p.z + this.comp * 0.8 + 0.06], [0.17, 0.13, 0.08], [0.4, 0, 0]);
        peca(g.cone, m, [0, p.y - 0.16, p.z + this.comp * 0.8], [0.16, 0.48, 0.04], [Math.PI + 0.5, 0, 0]);
        break;
      }
      case 'fone': {
        const almofada = mat(new THREE.MeshStandardMaterial({ color: corPelo('coral'), roughness: 0.7 }));
        const lado = this.sup(new THREE.Vector3(1, 0.1, 0)).x + this.comp * 0.6;
        const arco = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 10, 40, Math.PI), escuro); this.descartar.push(arco.geometry);
        arco.scale.set(lado, topo + this.comp * 0.7 - 0.1, 1); arco.position.y = 0.1; this.corpo.add(arco);
        for (const x of [-1, 1]) peca(g.disco, almofada, [x * lado, 0.1, 0], [0.26, 0.14, 0.26], [0, 0, Math.PI / 2]);
        break;
      }
      case 'lupa': {
        const vidro = mat(new THREE.MeshPhysicalMaterial({ color: 0xdfeefa, transparent: true, opacity: 0.3, roughness: 0.05 }));
        const ouro = mat(new THREE.MeshStandardMaterial({ color: corPelo('amarelo'), roughness: 0.3, metalness: 0.6 }));
        const lupa = new THREE.Group(); lupa.position.set(R * 0.98, -0.3, R * 0.45); lupa.rotation.set(0, -0.5, -0.5); this.corpo.add(lupa);
        peca(g.anel, ouro, [0, 0.25, 0], [0.24, 0.24, 0.24], [0, 0, 0], lupa);
        peca(g.circ, vidro, [0, 0.25, 0], [0.23, 0.23, 1], [0, 0, 0], lupa);
        peca(g.disco, escuro, [0, -0.12, 0], [0.04, 0.34, 0.04], [0, 0, 0], lupa);
        break;
      }
      case 'cracha': {
        const papel = mat(new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.8 }));
        const faixa = mat(new THREE.MeshStandardMaterial({ color: corPelo('coral'), roughness: 0.7 }));
        const p = this.sup(new THREE.Vector3(0.36, -0.6, 0.72));
        const c = new THREE.Group(); c.position.set(p.x, p.y, p.z + this.comp * 0.9 + 0.06); c.rotation.set(-0.3, 0.3, 0.06); this.corpo.add(c);
        peca(g.caixa, papel, [0, 0, 0], [0.4, 0.5, 0.03], [0, 0, 0], c);
        peca(g.caixa, faixa, [0, 0.16, 0.018], [0.4, 0.13, 0.01], [0, 0, 0], c);
        peca(g.caixa, escuro, [0, -0.06, 0.018], [0.25, 0.035, 0.01], [0, 0, 0], c);
        peca(g.caixa, escuro, [0, -0.13, 0.018], [0.17, 0.035, 0.01], [0, 0, 0], c);
        break;
      }
    }
  }

  /** Avança a animação: t em segundos, dt do quadro, mouse (-1..1) e se o mouse está em cima. */
  passo(t0: number, dt: number, mouse: THREE.Vector2 | null, perto: boolean) {
    const t = t0 + this.semente;
    const h = this.humor;
    const feliz = h === 'feliz' || this.oba > 0;
    // Para onde olhar: o mouse; parado há um tempo, olhadinhas pela sala.
    if (mouse) this.alvo.copy(mouse);
    else {
      this.sacada -= dt;
      if (this.sacada <= 0) { this.sacada = 0.7 + Math.random() * 2.2; this.sacadaAlvo.set((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 0.8); }
      this.alvo.copy(this.sacadaAlvo);
    }
    if (h === 'trabalhando' && !perto) this.alvo.set(Math.sin(t * 2.3) * 0.6, -0.55 + Math.sin(t * 1.1) * 0.1);
    if (h === 'esperando') this.alvo.set(0.75, 0.3);
    if (h === 'triste') this.alvo.set(this.alvo.x * 0.3, -0.7);
    // Os olhos chegam primeiro; a cabeça vai atrás, mais devagar.
    this.olhar.set(amort(this.olhar.x, this.alvo.x, dt, 14), amort(this.olhar.y, this.alvo.y, dt, 14));
    this.cabeca.set(amort(this.cabeca.x, this.alvo.x, dt, 4), amort(this.cabeca.y, this.alvo.y, dt, 4));

    // Corpo: respira sempre; pula trabalhando e feliz; afunda triste.
    const resp = Math.sin(t * 1.8);
    let y = 0, sy = 1 + resp * 0.02, rz = 0, vel = 0;
    if (h === 'trabalhando') { const b = Math.abs(Math.sin(t * 5.2)); y = b * 0.09; sy *= 1 - (1 - b) * 0.04; vel = Math.cos(t * 5.2) * Math.sign(Math.sin(t * 5.2)); }
    if (feliz) { const b = Math.abs(Math.sin(t * 6.5)); y = b * 0.2; sy *= 1 + (b - 0.5) * 0.1; vel = Math.cos(t * 6.5) * Math.sign(Math.sin(t * 6.5)) * 1.3; }
    if (h === 'esperando') rz = Math.sin(t * 1.3) * 0.04 - 0.1;
    if (h === 'triste') { y = -0.05; sy *= 0.94 + Math.sin(t * 0.7) * 0.012; }
    this.oba = Math.max(0, this.oba - dt);
    this.aceno = Math.max(0, this.aceno - dt);
    const sxz = 1 + (1 - sy) * 0.55;
    this.corpo.position.y = y;
    this.corpo.scale.set(sxz, sy, sxz);
    this.corpo.rotation.set(-this.cabeca.y * 0.14, this.cabeca.x * 0.3, rz + Math.sin(t * 0.9) * 0.02 + (this.aceno > 0 ? -0.08 : 0));
    this.sombra.scale.setScalar(1.7 - y * 1.2);
    (this.sombra.material as THREE.MeshBasicMaterial).opacity = 1 - y * 1.5;
    // O pelo atrasa em relação ao corpo (balança).
    for (const m of this.pelos) (m.uniforms.uVento.value as THREE.Vector3).set(-(this.alvo.x - this.cabeca.x) * 0.5 + Math.sin(t * 1.7) * 0.05, -vel * 0.4, 0);

    // Bracinho: cresce, acena três vezes, some.
    const acenando = this.aceno > 0;
    const sb = amort(this.braco.scale.x, acenando ? 1 : 0.001, dt, 10);
    this.braco.scale.setScalar(sb);
    this.braco.rotation.z = -0.9 + (acenando ? Math.sin(t0 * 13) * 0.45 : 0);

    // Pálpebras e sobrancelhas por humor, tudo amortecido (nada dá tranco).
    this.proxPisca -= dt;
    if (this.proxPisca <= 0) {
      this.piscaAte = t0 + 0.14;
      this.proxPisca = !this.duplo && Math.random() < 0.18 ? 0.26 : 2 + Math.random() * 4;
      this.duplo = this.proxPisca < 1;
    }
    const piscando = t0 < this.piscaAte;
    const sono = this.a.olhos === 'sono' ? 0.3 : 0;
    const base = { parado: 0.96, trabalhando: 0.68, feliz: 0.9, esperando: 1.05, triste: 0.5 }[h];
    const alvoAbre = piscando ? 0 : (feliz ? 0.9 : perto ? 1.12 : base) - sono;
    this.abre = amort(this.abre, alvoAbre, dt, piscando ? 45 : 22);
    this.aperta = amort(this.aperta, feliz ? 1 : 0, dt, 12);
    const brava = this.a.sobrancelha === 'brava' ? 0.42 : this.a.sobrancelha === 'doce' ? -0.12 : 0;
    this.sob = amort(this.sob, feliz || perto ? 0.07 : h === 'triste' ? 0.03 : h === 'trabalhando' ? -0.035 : 0, dt, 10);
    this.sobGiro = amort(this.sobGiro, h === 'triste' ? -0.45 : h === 'trabalhando' ? 0.25 + brava * 0.4 : feliz ? brava * 0.3 - 0.1 : brava, dt, 10);
    const r = R_OLHO * (this.a.olhos === 'brilho' ? 1.14 : 1);
    for (const o of this.olhos) {
      // Piscadinha: de vez em quando um olho só fecha, devagar.
      const pisc = o.fechado && dt > 0 && Math.sin(t * 0.9) > 0.86;
      const ab = pisc ? 0.05 : this.abre;
      o.mira.rotation.set(-this.olhar.y * 0.42, this.olhar.x * 0.5, 0);
      // Pálpebra de cima: deitada para trás (aberta) até cobrir a frente (fechada).
      o.cima.rotation.x = amort(o.cima.rotation.x, THREE.MathUtils.lerp(1.5, -0.7, Math.min(1.15, ab)), dt || 1, 30);
      o.baixo.rotation.set(THREE.MathUtils.lerp(1.0, 0.6, this.aperta), 0, Math.PI);
      if (o.sobr) {
        o.sobr.position.set(o.lado * 0.03, r * 1.0 + 0.035 + this.sob, r * 0.72);
        o.sobr.rotation.set(-0.3, 0, o.lado * this.sobGiro);
      }
    }
    this.boca.visible = h !== 'esperando' && h !== 'triste';
    this.boca.scale.setScalar(amort(this.boca.scale.x, feliz ? 1.4 : 1, dt, 12));
    this.bocaO.visible = h === 'esperando';
    this.bocaTriste.visible = h === 'triste';
    if (this.bicoBaixo) this.bicoBaixo.rotation.x = amort(this.bicoBaixo.rotation.x, feliz || acenando ? 0.42 : h === 'esperando' ? 0.18 : 0, dt, 12);
  }

  dispose() { for (const d of this.descartar) d.dispose(); }
}

function degrade(cor: string) {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, `rgba(${cor},0.7)`); gr.addColorStop(0.55, `rgba(${cor},0.28)`); gr.addColorStop(1, `rgba(${cor},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const bochechaTex = () => degrade('240,120,140');
const sombraTex = () => degrade('40,34,30');

/* ---------- Palco único: um WebGL para todos os novelos da tela ---------- */
type Vista = { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; p: Pelucia; px: number; visivel: boolean; perto: boolean; vez: number; quieto: boolean };
const MAX = 640;
let renderer: THREE.WebGLRenderer | null | undefined;
const vistas = new Set<Vista>();
let raf = 0, ultimo = 0, folga = 0;
const mouse = { x: 0, y: 0, at: -1e9 };
const calmo = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let io: IntersectionObserver | null = null;

/**
 * Se a placa de vídeo falhar (erro ao desenhar ou contexto perdido, comum em alguns Windows), o 3D desliga
 * para o app inteiro e cada avatar troca para o desenho em SVG. Nunca deixa a tela em branco.
 */
const desligados = new Set<() => void>();
export function aoDesligar(f: () => void) { desligados.add(f); return () => { desligados.delete(f); }; }
function desligar(e?: unknown) {
  if (renderer === null) return;
  if (e) console.warn('Pelúcia 3D desligada, usando o desenho simples:', e);
  try { renderer?.dispose(); } catch { /* */ }
  renderer = null;
  if (raf) { cancelAnimationFrame(raf); raf = 0; }
  for (const v of vistas) { try { v.p.dispose(); } catch { /* */ } }
  vistas.clear();
  for (const f of [...desligados]) { try { f(); } catch { /* */ } }
}

function palco(): THREE.WebGLRenderer | null {
  if (renderer !== undefined) return renderer;
  try {
    const cv = document.createElement('canvas');
    const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    r.setPixelRatio(1); r.setSize(MAX, MAX, false); r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); desligar('contexto do WebGL perdido'); });
    // Primeiro desenho de teste: placa que aceita criar o contexto mas falha ao desenhar cai aqui.
    r.render(new THREE.Scene(), new THREE.PerspectiveCamera());
    renderer = r;
    addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.at = performance.now(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) acordar(); });
  } catch { renderer = null; }
  return renderer;
}

/** Há WebGL? Sem ele o app usa o novelo desenhado em SVG. */
export const temPelucia = () => palco() !== null;

function desenhar(v: Vista) {
  const r = renderer!;
  // Desenha maior e reduz ao copiar: o pelo fica macio, sem chuvisco, até nos avatares pequenos.
  const px = Math.min(MAX, v.px * (v.px <= 320 ? 2 : 1));
  r.setViewport(0, 0, px, px); r.setScissor(0, 0, px, px); r.setScissorTest(true);
  r.clear();
  r.render(v.p.cena, v.p.cam);
  v.g.clearRect(0, 0, v.cv.width, v.cv.height);
  v.g.imageSmoothingQuality = 'high';
  v.g.drawImage(r.domElement, 0, MAX - px, px, px, 0, 0, v.cv.width, v.cv.height);
}

const t0 = performance.now();
const ZERO = new THREE.Vector2();
function quadro(agora: number) {
  // Movimento reduzido: o quadro parado já foi desenhado; nada de animar (nem pegar uma piscadela no meio).
  if (calmo()) { raf = 0; return; }
  raf = vistas.size && !document.hidden ? requestAnimationFrame(quadro) : 0;
  if (raf && agora - ultimo < 30 + folga) return;
  const dt = Math.min(0.1, (agora - ultimo) / 1000);
  ultimo = agora;
  const t = (agora - t0) / 1000;
  const recente = agora - mouse.at < 4000;
  const ini = performance.now();
  for (const v of vistas) {
    if (!v.visivel || v.quieto) continue;
    // Os pequenos desenham quadro sim, quadro não (o mouse em cima acorda na hora).
    v.vez++;
    if (v.px < 130 && !v.perto && v.vez % 2) continue;
    const passo = v.px < 130 && !v.perto ? dt * 2 : dt;
    let alvo: THREE.Vector2 | null = null;
    const b = v.cv.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    if (recente) {
      const esc = Math.max(180, Math.min(innerWidth, innerHeight) * 0.5);
      alvo = new THREE.Vector2(Math.max(-1, Math.min(1, (mouse.x - cx) / esc)), Math.max(-1, Math.min(1, (cy - mouse.y) / esc)));
    }
    v.perto = recente && Math.abs(mouse.x - cx) < b.width / 2 && Math.abs(mouse.y - cy) < b.height / 2;
    try { v.p.passo(t, Math.min(0.1, passo), alvo, v.perto); desenhar(v); } catch (e) { desligar(e); return; }
  }
  // Computador lento: desenha menos vezes em vez de travar o app.
  const custo = performance.now() - ini;
  folga = custo > 24 ? Math.min(170, custo * 2) : Math.max(0, folga - 4);
}
function acordar() { if (!raf && vistas.size) raf = requestAnimationFrame(quadro); }

/** Liga um <canvas> a um novelo. Devolve quem troca o humor e quem solta (ou null sem WebGL). */
export function montarPelucia(cv: HTMLCanvasElement, a: Avatar, tam: number, humor: HumorPelucia, quieto = false) {
  if (!palco()) return null;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const px = Math.round(tam * dpr);
  cv.width = px; cv.height = px;
  const g = cv.getContext('2d');
  if (!g) return null;
  let p: Pelucia;
  try { p = new Pelucia(a, tam >= 150 ? 84 : tam >= 100 ? 56 : tam >= 50 ? 36 : 24); } catch (e) { desligar(e); return null; }
  p.humor = humor;
  const v: Vista = { cv, g, p, px, visivel: true, perto: false, vez: 0, quieto };
  io ??= new IntersectionObserver((es) => { for (const e of es) for (const x of vistas) if (x.cv === e.target) { x.visivel = e.isIntersecting; if (x.visivel) acordar(); } });
  io.observe(cv);
  vistas.add(v);
  const parado = () => { try { p.proxPisca = 9; p.passo(0, 0.5, ZERO, false); p.passo(0, 0.5, ZERO, false); desenhar(v); } catch (e) { desligar(e); } };
  parado();
  if (renderer === null) return null;
  acordar();
  return {
    humor(h: HumorPelucia) { if (renderer && p.humor !== h) { if (h === 'feliz') p.oba = 1.2; p.humor = h; if (calmo() || quieto) parado(); } },
    /** O mouse chegou: ele nota você, dá um pulinho e acena. */
    oi() { if (quieto) return; p.oba = 0.7; p.aceno = 1.5; acordar(); },
    soltar() { vistas.delete(v); io?.unobserve(cv); p.dispose(); },
  };
}
