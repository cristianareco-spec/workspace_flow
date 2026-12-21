/**
 * Pelúcia dos novelos (0.35): um bichinho de pelo de verdade, em 3D, desenhado no próprio app (sem rede e sem imagem de fora).
 *
 * Como o pelo é feito: "cascas" (shell texturing). A mesma esfera é desenhada N vezes, cada cópia um pouco
 * mais para fora; em cada casca só sobram os pontinhos onde passa um fio. Empilhadas, as cascas viram fios
 * com raiz escura e ponta clara, que balançam com o movimento e caem com a gravidade.
 *
 * Um único WebGL desenha todos os novelos da tela (o navegador só aguenta poucos contextos WebGL):
 * cada avatar é um <canvas> 2D que recebe a cópia do seu quadro. Fora da tela não desenha, e
 * com "menos movimento" ligado desenha um quadro só, parado.
 */
import * as THREE from 'three';
import type { Avatar } from '../data/novelos';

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
uniform float uN, uComp, uTop, uTempo;
uniform vec3 uVento, uOlhoE, uOlhoD, uBoca;
varying vec3 vBase, vNormal, vVista;
varying float vH;
${RUIDO}
void main(){
  float h = (float(gl_InstanceID) + 1.0) / uN;
  vec3 n = normalize(normal);
  float m = 0.85 + 0.3 * vnoise(n * 4.0);
  vec3 desvio = vec3(0.0);
  float semPeso = 0.0;
  // Topete
  if (uTop < 0.5) { float up = smoothstep(0.72, 0.95, n.y); m += up * 0.9; desvio += vec3(0.25, 0.0, 0.9) * up * h * h * 1.4; }
  else if (uTop < 1.5) { float up = smoothstep(0.55, 0.88, n.y); float esp = step(0.52, vnoise(n * 9.0)); m += up * (0.8 + 2.6 * esp); semPeso = up; }
  else if (uTop < 2.5) { float up = smoothstep(0.6, 0.9, n.y); m += up * 1.4; desvio += vec3(sin(h * 9.0 + n.x * 14.0), 0.3, cos(h * 9.0 + n.z * 14.0)) * up * h * 0.9; }
  else { float f = smoothstep(0.3, 0.62, n.y) * smoothstep(0.05, 0.5, n.z) * (1.0 - smoothstep(0.9, 1.0, n.y)); m += f * 1.5; desvio += vec3(0.0, -1.0, 0.35) * f * h * h * 2.0; }
  // Rosto: o pelo baixa em volta dos olhos e da boca, como numa pelúcia costurada.
  m *= mix(1.0, 0.12, smoothstep(0.915, 0.972, dot(n, uOlhoE)));
  m *= mix(1.0, 0.12, smoothstep(0.915, 0.972, dot(n, uOlhoD)));
  m *= mix(1.0, 0.18, smoothstep(0.94, 0.985, dot(n, uBoca)));
  float len = uComp * m;
  vec3 fofo = (vec3(vnoise(n * 5.0 + 1.3), vnoise(n * 5.0 + 7.1), vnoise(n * 5.0 + 3.7)) - 0.5) * 0.42;
  vec3 p = position + n * len * h;
  p += (fofo + desvio) * len * h;
  p += (vec3(0.0, -0.32, 0.0) * (1.0 - semPeso) + uVento) * len * h * h;
  vH = h; vBase = n;
  vNormal = normalize(normalMatrix * normalize(n + fofo * 0.5 * h));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vVista = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uCor, uLuz;
uniform float uDens;
varying vec3 vBase, vNormal, vVista;
varying float vH;
${RUIDO}
void main(){
  vec3 q = vBase * uDens;
  vec3 c = floor(q);
  vec3 f = fract(q) - 0.5;
  vec3 j = vec3(hash3(c), hash3(c + 7.1), hash3(c + 3.3)) - 0.5;
  vec3 d3 = f - j * 0.55;
  d3 -= vBase * dot(d3, vBase);
  float d = length(d3);
  float rnd = hash3(c + 1.7);
  float alto = 0.62 + 0.38 * rnd;
  if (vH > alto) discard;
  float raio = 0.78 * (1.0 - pow(vH / alto, 1.6)) + 0.1;
  float a = 1.0 - smoothstep(raio * 0.7, raio, d);
  if (vH > 0.06 && a < 0.02) discard;
  vec3 N = normalize(vNormal), V = normalize(vVista), L = normalize(uLuz);
  float dif = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
  float ao = 0.42 + 0.58 * pow(vH, 0.7);
  float borda = pow(1.0 - max(dot(N, V), 0.0), 2.2) * 0.3 * vH;
  float brilho = pow(max(dot(reflect(-L, N), V), 0.0), 10.0) * 0.18 * vH;
  vec3 cor = uCor * (0.9 + 0.2 * rnd) * (0.88 + 0.24 * vnoise(vBase * 7.0));
  vec3 col = cor * (0.5 + 0.75 * dif) * ao + (borda + brilho) * mix(cor, vec3(1.0), 0.3);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(lum), col, 1.3), 0.0);
  gl_FragColor = vec4(col, vH > 0.06 ? a : 1.0);
  #include <colorspace_fragment>
}`;

/* ---------- Cores da marca (lidas do tema, nunca escritas aqui) ---------- */
const sonda = (() => {
  let cv: HTMLCanvasElement | null = null;
  return (css: string, classe = '') => {
    const el = document.createElement('span');
    el.className = classe;
    el.style.cssText = `position:absolute;visibility:hidden;color:${css}`;
    document.body.appendChild(el);
    const cor = getComputedStyle(el).color;
    el.remove();
    cv ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    g.clearRect(0, 0, 1, 1); g.fillStyle = '#888'; g.fillStyle = cor; g.fillRect(0, 0, 1, 1);
    const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
    return new THREE.Color(`rgb(${r},${gg},${b})`);
  };
})();
const corPelo = (pelo: Avatar['pelo']) =>
  pelo === 'tinta' ? sonda('color-mix(in srgb, var(--text) 85%, var(--surface))') : pelo === 'coral' ? sonda('var(--accent)')
  // Amarelo e laranja da paleta escurecem para texto; para o pelo, o meio-termo com a borda fica vivo sem virar mostarda.
  : pelo === 'amarelo' || pelo === 'laranja' ? sonda('color-mix(in srgb, var(--pc) 45%, var(--pc-bd))', `pc-${pelo}`)
  : sonda('var(--pc)', `pc-${pelo}`);

/* ---------- Peças compartilhadas ---------- */
let G: Record<string, THREE.BufferGeometry> | null = null;
function geos() {
  if (G) return G;
  const arco = (r: number, t: number, ang: number) => new THREE.TorusGeometry(r, t, 10, 28, ang);
  G = {
    corpo: new THREE.SphereGeometry(1, 72, 54),
    bola: new THREE.SphereGeometry(1, 32, 24),
    meia: new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    disco: new THREE.CylinderGeometry(1, 1, 1, 40),
    anel: new THREE.TorusGeometry(1, 0.12, 12, 40),
    sorriso: arco(0.16, 0.028, Math.PI * 0.75),
    risada: arco(0.1, 0.03, Math.PI),
    circ: new THREE.CircleGeometry(1, 32),
    cone: new THREE.ConeGeometry(1, 1, 24),
    caixa: new THREE.BoxGeometry(1, 1, 1),
  };
  return G;
}

const OLHO_E = new THREE.Vector3(-0.4, 0.16, 0.9).normalize();
const OLHO_D = new THREE.Vector3(0.4, 0.16, 0.9).normalize();
const BOCA = new THREE.Vector3(0, -0.2, 0.98).normalize();
const COMP = { 1: 0.16, 2: 0.23, 3: 0.32 } as const;

type Olho = { raiz: THREE.Group; pupila: THREE.Group; palpebra?: THREE.Mesh; feliz: THREE.Mesh };

/** Um novelo montado: corpo de pelo, olhos, boca, bochechas, pezinhos e acessório. */
export class Pelucia {
  cena = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  corpo = new THREE.Group();
  pelo: THREE.ShaderMaterial;
  olhos: Olho[] = [];
  boca: THREE.Mesh; bocaO: THREE.Mesh; bocaTriste: THREE.Mesh;
  humor: HumorPelucia = 'parado';
  alvo = new THREE.Vector2();
  olhar = new THREE.Vector2();
  piscaAte = 0; proxPisca = 1.5 + Math.random() * 2;
  sacada = 0; sacadaAlvo = new THREE.Vector2();
  oba = 0;
  private descartar: { dispose(): void }[] = [];

  a: Avatar;
  constructor(a: Avatar, shells: number) {
    this.a = a;
    const g = geos();
    const base = corPelo(a.pelo);
    this.cam.position.set(0, 0.1, 6.4);
    this.cam.lookAt(0, 0.02, 0);
    this.cena.add(new THREE.HemisphereLight(0xffffff, 0x6b5f55, 1.5));
    const sol = new THREE.DirectionalLight(0xffffff, 2.2); sol.position.set(-2.2, 3, 4); this.cena.add(sol);
    this.cena.add(this.corpo);

    const mat = <T extends THREE.Material>(m: T) => { this.descartar.push(m); return m; };
    // Miolo escuro (aparece entre os fios) + cascas de pelo
    const miolo = new THREE.Mesh(g.corpo, mat(new THREE.MeshLambertMaterial({ color: base.clone().multiplyScalar(0.45) })));
    this.corpo.add(miolo);
    this.pelo = mat(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, alphaToCoverage: true,
      uniforms: {
        uN: { value: shells }, uComp: { value: COMP[a.comprimento] }, uTop: { value: ['liso', 'arrepiado', 'cacho', 'franja'].indexOf(a.topete) },
        uTempo: { value: 0 }, uVento: { value: new THREE.Vector3() }, uOlhoE: { value: OLHO_E }, uOlhoD: { value: OLHO_D }, uBoca: { value: BOCA },
        uCor: { value: base }, uLuz: { value: new THREE.Vector3(-0.45, 0.6, 0.75) }, uDens: { value: shells >= 40 ? 62 : shells >= 30 ? 48 : 36 },
      },
    }));
    const cascas = new THREE.InstancedMesh(g.corpo, this.pelo, shells);
    cascas.frustumCulled = false;
    this.corpo.add(cascas);

    // Pezinhos
    const pe = mat(new THREE.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.55), roughness: 0.95 }));
    for (const x of [-0.42, 0.42]) { const m = new THREE.Mesh(g.bola, pe); m.scale.set(0.26, 0.15, 0.3); m.position.set(x, -1.02, 0.35); this.corpo.add(m); }

    // Olhos de pelúcia: base branca, íris brilhante que segue o mouse, pálpebra de pelo e o "^" de feliz.
    const branco = mat(new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.35 }));
    const iris = mat(new THREE.MeshPhysicalMaterial({ color: 0x17151c, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
    const luzOlho = mat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const linha = mat(new THREE.MeshStandardMaterial({ color: 0x17151c, roughness: 0.5 }));
    const palp = mat(new THREE.MeshStandardMaterial({ color: base.clone().multiplyScalar(0.85), roughness: 0.9 }));
    const grande = a.olhos === 'brilho' ? 1.18 : 1;
    for (const [i, dir] of [OLHO_E, OLHO_D].entries()) {
      const raiz = new THREE.Group();
      raiz.position.copy(dir).multiplyScalar(0.98);
      raiz.lookAt(dir.clone().multiplyScalar(5));
      const s = new THREE.Mesh(g.bola, branco); s.scale.set(0.27 * grande, 0.29 * grande, 0.15); raiz.add(s);
      const pupila = new THREE.Group(); raiz.add(pupila);
      const ir = new THREE.Mesh(g.bola, iris); ir.scale.set(0.18 * grande, 0.2 * grande, 0.09); ir.position.z = 0.085; pupila.add(ir);
      const l1 = new THREE.Mesh(g.bola, luzOlho); l1.scale.setScalar(0.05 * grande); l1.position.set(-0.06, 0.08, 0.17); pupila.add(l1);
      if (a.olhos === 'brilho') { const l2 = new THREE.Mesh(g.bola, luzOlho); l2.scale.setScalar(0.018); l2.position.set(0.06, -0.06, 0.17); pupila.add(l2); }
      let palpebra: THREE.Mesh | undefined;
      if (a.olhos === 'sono') { palpebra = new THREE.Mesh(g.meia, palp); palpebra.scale.set(0.285, 0.305, 0.17); palpebra.rotation.x = -0.25; raiz.add(palpebra); }
      const feliz = new THREE.Mesh(g.risada, linha); feliz.position.z = 0.08; feliz.scale.setScalar(1.25); feliz.visible = false; raiz.add(feliz);
      // Piscando: o olho direito fica fechadinho (piscadela).
      if (a.olhos === 'piscando' && i === 1) { s.visible = false; pupila.visible = false; feliz.visible = true; feliz.rotation.z = Math.PI; }
      this.corpo.add(raiz);
      this.olhos.push({ raiz, pupila, palpebra, feliz });
    }

    // Boca (sorriso, "o" de espera e tristinha)
    const bocaRaiz = new THREE.Group(); bocaRaiz.position.copy(BOCA).multiplyScalar(1.03 + COMP[a.comprimento] * 0.2); bocaRaiz.lookAt(BOCA.clone().multiplyScalar(5)); this.corpo.add(bocaRaiz);
    this.boca = new THREE.Mesh(g.sorriso, linha); this.boca.rotation.z = Math.PI + Math.PI * 0.125; bocaRaiz.add(this.boca);
    this.bocaTriste = new THREE.Mesh(g.sorriso, linha); this.bocaTriste.rotation.z = Math.PI * 0.125; this.bocaTriste.position.y = -0.12; this.bocaTriste.scale.setScalar(0.7); bocaRaiz.add(this.bocaTriste);
    this.bocaO = new THREE.Mesh(g.anel, linha); this.bocaO.scale.setScalar(0.06); bocaRaiz.add(this.bocaO);

    // Bochechas rosadas
    if (a.bochecha) {
      const tex = bochechaTex(); this.descartar.push(tex);
      const bm = mat(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      for (const x of [-1, 1]) {
        const dir = new THREE.Vector3(0.6 * x, -0.12, 0.8).normalize();
        const m = new THREE.Mesh(g.circ, bm); m.scale.setScalar(0.17); m.position.copy(dir).multiplyScalar(1.0 + COMP[a.comprimento] * 0.35);
        m.lookAt(dir.clone().multiplyScalar(5)); this.corpo.add(m);
      }
    }
    this.acessorio(a, mat);
  }

  private acessorio(a: Avatar, mat: <T extends THREE.Material>(m: T) => T) {
    const g = geos();
    const R = 1 + COMP[a.comprimento] * 0.75;
    const cor = (css: string, classe = '') => sonda(css, classe);
    const peca = (geo: THREE.BufferGeometry, m: THREE.Material, pos: number[], esc: number[], rot: number[] = [0, 0, 0], pai: THREE.Object3D = this.corpo) => {
      const x = new THREE.Mesh(geo, m); x.position.set(pos[0], pos[1], pos[2]); x.scale.set(esc[0], esc[1], esc[2]); x.rotation.set(rot[0], rot[1], rot[2]); pai.add(x); return x;
    };
    const escuro = mat(new THREE.MeshStandardMaterial({ color: 0x2a2830, roughness: 0.35, metalness: 0.4 }));
    switch (a.acessorio) {
      case 'oculos': {
        const vidro = mat(new THREE.MeshPhysicalMaterial({ color: 0xdfeefa, transparent: true, opacity: 0.22, roughness: 0.05 }));
        for (const dir of [OLHO_E, OLHO_D]) {
          const p = dir.clone().multiplyScalar(R * 0.98 + 0.04);
          const g2 = new THREE.Group(); g2.position.copy(p); g2.lookAt(p.clone().multiplyScalar(3)); this.corpo.add(g2);
          peca(g.anel, escuro, [0, 0, 0], [0.31, 0.31, 0.31], [0, 0, 0], g2);
          peca(g.circ, vidro, [0, 0, 0.01], [0.3, 0.3, 1], [0, 0, 0], g2);
        }
        peca(g.disco, escuro, [0, OLHO_E.y * R + 0.03, R * 0.96 + 0.06], [0.02, 0.16, 0.02], [0, 0, Math.PI / 2]);
        break;
      }
      case 'bone': case 'capacete': {
        const c = a.acessorio === 'bone' ? cor('var(--accent)') : corPelo('amarelo');
        const m = mat(new THREE.MeshStandardMaterial({ color: c, roughness: a.acessorio === 'bone' ? 0.85 : 0.3 }));
        const topo = new THREE.Group(); topo.position.set(0, R * 0.52, 0); topo.rotation.set(-0.18, 0, 0.05); this.corpo.add(topo);
        peca(g.meia, m, [0, 0, 0], [R * 0.78, R * 0.62, R * 0.78]);
        topo.add(this.corpo.children[this.corpo.children.length - 1]);
        if (a.acessorio === 'bone') peca(g.disco, m, [0, 0.02, R * 0.72], [R * 0.45, 0.04, R * 0.38], [0.1, 0, 0], topo);
        else { peca(g.disco, m, [0, 0.02, 0], [R * 0.9, 0.04, R * 0.9], [0, 0, 0], topo); }
        break;
      }
      case 'gravata': {
        const m = mat(new THREE.MeshStandardMaterial({ color: cor('var(--pc)', 'pc-azul'), roughness: 0.6 }));
        peca(g.caixa, m, [0, -0.48, R * 0.93], [0.17, 0.13, 0.08], [0.35, 0, 0]);
        peca(g.cone, m, [0, -0.8, R * 0.85], [0.17, 0.5, 0.04], [Math.PI + 0.45, 0, 0]);
        break;
      }
      case 'fone': {
        const almofada = mat(new THREE.MeshStandardMaterial({ color: cor('var(--accent)'), roughness: 0.7 }));
        const arco = new THREE.Mesh(new THREE.TorusGeometry(R * 1.0, 0.05, 10, 40, Math.PI), escuro); this.descartar.push(arco.geometry);
        arco.position.y = 0.05; this.corpo.add(arco);
        for (const x of [-1, 1]) peca(g.disco, almofada, [x * R * 1.0, 0.05, 0], [0.24, 0.14, 0.24], [0, 0, Math.PI / 2]);
        break;
      }
      case 'lupa': {
        const vidro = mat(new THREE.MeshPhysicalMaterial({ color: 0xdfeefa, transparent: true, opacity: 0.3, roughness: 0.05 }));
        const ouro = mat(new THREE.MeshStandardMaterial({ color: corPelo('amarelo'), roughness: 0.3, metalness: 0.6 }));
        const lupa = new THREE.Group(); lupa.position.set(R * 0.95, -0.25, R * 0.45); lupa.rotation.set(0, -0.5, -0.5); this.corpo.add(lupa);
        peca(g.anel, ouro, [0, 0.25, 0], [0.24, 0.24, 0.24], [0, 0, 0], lupa);
        peca(g.circ, vidro, [0, 0.25, 0], [0.23, 0.23, 1], [0, 0, 0], lupa);
        peca(g.disco, escuro, [0, -0.12, 0], [0.04, 0.34, 0.04], [0, 0, 0], lupa);
        break;
      }
      case 'cracha': {
        const papel = mat(new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.8 }));
        const faixa = mat(new THREE.MeshStandardMaterial({ color: cor('var(--accent)'), roughness: 0.7 }));
        const c = new THREE.Group(); c.position.set(0.34, -0.55, R * 0.86); c.rotation.set(-0.35, 0.3, 0.06); this.corpo.add(c);
        peca(g.caixa, papel, [0, 0, 0], [0.42, 0.52, 0.03], [0, 0, 0], c);
        peca(g.caixa, faixa, [0, 0.17, 0.018], [0.42, 0.13, 0.01], [0, 0, 0], c);
        peca(g.caixa, escuro, [0, -0.06, 0.018], [0.26, 0.035, 0.01], [0, 0, 0], c);
        peca(g.caixa, escuro, [0, -0.13, 0.018], [0.18, 0.035, 0.01], [0, 0, 0], c);
        break;
      }
    }
  }

  /** Avança a animação: t em segundos, dt do quadro, olhar (-1..1) para onde o mouse está. */
  passo(t: number, dt: number, mouse: THREE.Vector2 | null, perto: boolean) {
    const h = this.humor;
    // Para onde olhar: o mouse; sem mouse recente, olhadinhas pela sala (sacadas).
    if (mouse) this.alvo.copy(mouse);
    else {
      this.sacada -= dt;
      if (this.sacada <= 0) { this.sacada = 0.6 + Math.random() * 1.8; this.sacadaAlvo.set((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.8); }
      this.alvo.copy(this.sacadaAlvo);
    }
    if (h === 'trabalhando' && !mouse) this.alvo.set(Math.sin(t * 2.3) * 0.7, -0.35 + Math.sin(t * 1.1) * 0.15);
    if (h === 'esperando') this.alvo.set(0.75, 0.25);
    if (h === 'triste') this.alvo.set(this.alvo.x * 0.3, -0.6);
    const k = 1 - Math.pow(0.0005, dt);
    this.olhar.lerp(this.alvo, k);

    // Corpo: respira, pula trabalhando, pulinho feliz, cabeça inclinada esperando, murcho triste.
    let y = 0, sy = 1 + Math.sin(t * 2.1) * 0.018, rz = 0, vel = 0;
    if (h === 'trabalhando') { const b = Math.abs(Math.sin(t * 5.2)); y = b * 0.12; sy = 1 - (1 - b) * 0.05; vel = Math.cos(t * 5.2) * Math.sign(Math.sin(t * 5.2)); }
    if (h === 'feliz' || this.oba > 0) { const b = Math.abs(Math.sin(t * 6.5)); y = b * 0.16; sy = 1 + (b - 0.5) * 0.08; vel = Math.cos(t * 6.5) * Math.sign(Math.sin(t * 6.5)) * 1.3; }
    if (h === 'esperando') rz = Math.sin(t * 1.3) * 0.04 - 0.12;
    if (h === 'triste') { y = -0.06; sy = 0.95; }
    if (perto) sy *= 1 + Math.sin(t * 9) * 0.012;
    this.oba = Math.max(0, this.oba - dt);
    this.corpo.position.y = y;
    this.corpo.scale.set(1 + (1 - sy) * 0.6, sy * 0.96, 1 + (1 - sy) * 0.6);
    this.corpo.rotation.set(-this.olhar.y * 0.12, this.olhar.x * 0.32, rz + Math.sin(t * 0.9) * 0.025);
    // O pelo atrasa em relação ao corpo (balança).
    const u = this.pelo.uniforms;
    (u.uVento.value as THREE.Vector3).set(-this.olhar.x * 0.25 + Math.sin(t * 1.7) * 0.06, -vel * 0.35, 0);
    u.uTempo.value = t;

    // Olhos: seguem o alvo, piscam sozinhos, viram "^" quando feliz.
    this.proxPisca -= dt;
    if (this.proxPisca <= 0) { this.piscaAte = t + 0.13; this.proxPisca = 2 + Math.random() * 3.5; }
    const fecha = t < this.piscaAte ? 0.08 : 1;
    const feliz = h === 'feliz' || this.oba > 0;
    for (const [i, o] of this.olhos.entries()) {
      const piscadela = this.a.olhos === 'piscando' && i === 1;
      o.pupila.position.set(this.olhar.x * 0.085, this.olhar.y * 0.08, 0);
      o.pupila.rotation.set(-this.olhar.y * 0.35, this.olhar.x * 0.45, 0);
      if (!piscadela) {
        o.raiz.children[0].visible = !feliz; o.pupila.visible = !feliz; o.feliz.visible = feliz;
        if (o.palpebra) o.palpebra.visible = !feliz;
        o.raiz.scale.set(1, feliz ? 1 : fecha * (h === 'triste' ? 0.8 : 1), 1);
      }
    }
    this.boca.visible = h !== 'esperando' && h !== 'triste';
    this.boca.scale.setScalar(feliz ? 1.35 : 1);
    this.bocaO.visible = h === 'esperando';
    this.bocaTriste.visible = h === 'triste';
  }

  dispose() { for (const d of this.descartar) d.dispose(); }
}

let BTEX: THREE.CanvasTexture | null = null;
function bochechaTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(240,120,140,0.75)'); gr.addColorStop(1, 'rgba(240,120,140,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  BTEX = new THREE.CanvasTexture(c); BTEX.colorSpace = THREE.SRGBColorSpace;
  return BTEX;
}

/* ---------- Palco único: um WebGL para todos os novelos da tela ---------- */
type Vista = { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; p: Pelucia; px: number; visivel: boolean; sujo: boolean; perto: boolean };
const MAX = 480;
let renderer: THREE.WebGLRenderer | null | undefined;
const vistas = new Set<Vista>();
let raf = 0, ultimo = 0;
const mouse = { x: 0, y: 0, at: -1e9 };
const calmo = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let io: IntersectionObserver | null = null;

function palco(): THREE.WebGLRenderer | null {
  if (renderer !== undefined) return renderer;
  try {
    const cv = document.createElement('canvas');
    const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, premultipliedAlpha: false });
    r.setPixelRatio(1); r.setSize(MAX, MAX, false); r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    renderer = r;
    addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.at = performance.now(); }, { passive: true });
  } catch { renderer = null; }
  return renderer;
}

/** Há WebGL? Sem ele o app usa o novelo desenhado em SVG. */
export const temPelucia = () => palco() !== null;

function desenhar(v: Vista) {
  const r = renderer!;
  const px = Math.min(v.px, MAX);
  r.setViewport(0, 0, px, px); r.setScissor(0, 0, px, px); r.setScissorTest(true);
  r.clear();
  r.render(v.p.cena, v.p.cam);
  v.g.clearRect(0, 0, v.cv.width, v.cv.height);
  v.g.drawImage(r.domElement, 0, MAX - px, px, px, 0, 0, v.cv.width, v.cv.height);
  v.sujo = false;
}

const t0 = performance.now();
function quadro(agora: number) {
  raf = vistas.size && !calmo() ? requestAnimationFrame(quadro) : 0;
  const dt = Math.min(0.1, (agora - ultimo) / 1000);
  if (raf && agora - ultimo < 30) return;
  ultimo = agora;
  const t = (agora - t0) / 1000;
  const recente = agora - mouse.at < 2500;
  for (const v of vistas) {
    if (!v.visivel) continue;
    let alvo: THREE.Vector2 | null = null;
    if (recente) {
      const b = v.cv.getBoundingClientRect();
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const esc = Math.max(160, Math.min(innerWidth, innerHeight) * 0.45);
      alvo = new THREE.Vector2(Math.max(-1, Math.min(1, (mouse.x - cx) / esc)), Math.max(-1, Math.min(1, (cy - mouse.y) / esc)));
      v.perto = Math.abs(mouse.x - cx) < b.width / 2 && Math.abs(mouse.y - cy) < b.height / 2;
    }
    v.p.passo(calmo() ? 0 : t, calmo() ? 0 : dt, calmo() ? new THREE.Vector2() : alvo, v.perto);
    desenhar(v);
  }
}
function acordar() { if (!raf) raf = requestAnimationFrame(quadro); }

/** Liga um <canvas> a um novelo. Devolve quem troca o humor e quem solta (ou null sem WebGL). */
export function montarPelucia(cv: HTMLCanvasElement, a: Avatar, tam: number, humor: HumorPelucia) {
  if (!palco()) return null;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const px = Math.round(tam * dpr);
  cv.width = px; cv.height = px;
  const g = cv.getContext('2d');
  if (!g) return null;
  const p = new Pelucia(a, tam >= 100 ? 52 : tam >= 50 ? 36 : 22);
  p.humor = humor;
  const v: Vista = { cv, g, p, px, visivel: true, sujo: true, perto: false };
  io ??= new IntersectionObserver((es) => { for (const e of es) for (const x of vistas) if (x.cv === e.target) { x.visivel = e.isIntersecting; if (x.visivel) acordar(); } });
  io.observe(cv);
  vistas.add(v);
  p.passo(0, 0, new THREE.Vector2(), false);
  desenhar(v);
  acordar();
  return {
    humor(h: HumorPelucia) { if (p.humor !== h) { if (h === 'feliz') p.oba = 1.2; p.humor = h; if (calmo()) { p.passo(0, 0, new THREE.Vector2(), false); desenhar(v); } } },
    oba() { p.oba = 0.9; acordar(); },
    soltar() { vistas.delete(v); io?.unobserve(cv); p.dispose(); },
  };
}
