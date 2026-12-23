/**
 * Os novelos em pelúcia (0.41): a mesma família do guarda dos planos. O pelo, os olhos de vidro, as luzes e o
 * palco vêm de pelo.ts; aqui ficam o corpo de cada forma, o bicho (orelhas, focinho, bico), o rosto e o jeito
 * de se mexer. As cores e os tamanhos saem de data/peloNovelo.ts; os objetos, de objetos.ts.
 *
 * Vida: cada um respira, pisca e olha em volta no próprio ritmo, e só um por vez mexe no objeto.
 *
 * Um WebGL só desenha todos (ver o palco em pelo.ts): cada avatar é um <canvas> 2D que recebe a cópia do seu
 * quadro. Fora da tela não desenha, miniatura desenha um quadro só e, com "reduzir movimento", todos ficam parados.
 */
import * as THREE from 'three';
import type { Avatar } from '../data/novelos';
import { alturaDoPelo, camadasDe, misturar, movimentoDe, TONS, TONS_BARRIGA, TONS_ORELHA_GATO, tonsClaros, tonsDoBico, tonsSobrancelha, type Movimento, type Tons } from '../data/peloNovelo';
import { montarObjeto, type Objeto } from './objetos';
import { abrirPalco, amort, cair, calmo, desenharQuadros, desligarPalco, elipse, FORMA, lerp, luzes, malha, MAX_PALCO, MISTURA, mouse, OLHO, peludo, perto, quandoDesligar, qualidadeDoPelo, quandoMudarCalma, semTapa, ss, TEX, V, type Comprimento, type OpcoesPelo, type Pelagem, type Pente } from './pelo';

export type HumorPelucia = 'parado' | 'trabalhando' | 'feliz' | 'esperando' | 'triste' | 'dormindo';
type Forma = Avatar['forma'];
type Bicho = Avatar['bicho'];

/* ---------- Corpo ---------- */
const CHAO = -0.955, BAIXO = V(0, -1, 0), EIXO_Y = V(0, 1, 0), R_OLHO = 0.225;
/** Cabeça estreita pede olhos mais abertos: assim eles ficam na mesma distância em todas as formas. */
const OLHO_X: Record<Forma, number> = { bola: 0.325, pera: 0.395, ovo: 0.355, almofada: 0.315 };
const BOCA = V(0, 0.2, 0.98).normalize(), BOCA_OCULOS = V(0, 0.115, 0.98).normalize(), BOCHECHAS = [V(-0.58, 0.22, 0.78).normalize(), V(0.58, 0.22, 0.78).normalize()];
const olhosDe = (f: Forma) => [-1, 1].map((l) => V(l * OLHO_X[f], 0.46, 0.86).normalize());

function silhueta(forma: Forma, d: THREE.Vector3, o: THREE.Vector3) {
  const pescoco = Math.exp(-(((d.y - 0.02) / 0.18) ** 2));
  if (forma === 'almofada') { const n = 3.4, k = (Math.abs(d.x) ** n + Math.abs(d.y) ** n + Math.abs(d.z) ** n) ** (-1 / n); return o.set(d.x * k * 0.95, d.y * k * 0.96, d.z * k * 0.8); }
  if (forma === 'pera') { const w = 1.06 - 0.32 * ss(d.y, -0.5, 0.6) - 0.02 * pescoco; return o.set(d.x * w, d.y * 1.13, d.z * w * 0.95); }
  if (forma === 'ovo') { const w = 0.93 - 0.17 * ss(d.y, -0.25, 0.92) - 0.02 * pescoco; return o.set(d.x * w, d.y * 1.2, d.z * w * 0.95); }
  const w = 1.04 - 0.08 * ss(d.y, -0.2, 0.9) - 0.025 * pescoco; return o.set(d.x * w, d.y * 1.04, d.z * w * 0.94);
}
/** Gordinho, de bochecha cheia e assentado no chão, como o guarda, na forma que a pessoa escolheu. */
function moldar(forma: Forma, d: THREE.Vector3, o = V()) {
  const fundo = silhueta(forma, BAIXO, o).y;
  silhueta(forma, d, o);
  if (o.y < -0.72) o.y = -0.72 + (o.y + 0.72) * ((CHAO + 0.72) / (fundo + 0.72));
  const olhos = olhosDe(forma);
  return o.addScaledVector(d, 0.055 * (perto(d, BOCHECHAS[0], 0.32) + perto(d, BOCHECHAS[1], 0.32)) - 0.05 * (perto(d, olhos[0], 0.2) + perto(d, olhos[1], 0.2)));
}

/* ---------- Malhas guardadas ---------- */
/** As malhas servem a vários novelos. As que ninguém usa ficam guardadas um pouco, para reabrir na hora. */
const malhas = new Map<string, { g: THREE.BufferGeometry; n: number }>();
function pegar(chave: string, fazer: () => THREE.BufferGeometry) {
  let m = malhas.get(chave);
  if (m) malhas.delete(chave); else m = { g: fazer(), n: 0 };
  m.n++; malhas.set(chave, m);
  return { g: m.g, largar: () => { m.n--; for (const [k, x] of malhas) { if (malhas.size <= 72) break; if (!x.n) { x.g.dispose(); malhas.delete(k); } } } };
}
const tubo = (pontos: THREE.Vector3[], r: number) => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(pontos[0], pontos[1], pontos[2]), 20, r, 8);
/** Várias malhas numa só: um desenho em vez de vários. */
function juntar(gs: THREE.BufferGeometry[]) {
  const g = new THREE.BufferGeometry(), ix: number[] = []; let base = 0;
  for (const x of gs) { for (const i of x.index!.array) ix.push(i + base); base += x.attributes.position.count; }
  for (const k of Object.keys(gs[0].attributes)) g.setAttribute(k, new THREE.Float32BufferAttribute(gs.flatMap((x) => Array.from(x.attributes[k].array)), gs[0].attributes[k].itemSize));
  for (const x of gs) x.dispose();
  g.setIndex(ix); return g;
}
/** Almofadinha do pé: a sola e os três dedos. Nos dedos o desenho do pelo encolhe, para o fio ficar da mesma grossura. */
function almofadinha() {
  const dedo = (x: number) => {
    const g = malha(elipse(0.045, 0.05, 0.03), 18, () => 0.75, cair), d = g.attributes.dir, k = (a: number, b: number) => Math.tan(0.47 * Math.min(1.6, Math.abs(Math.atan2(a, b))) * Math.sign(a));
    for (let i = 0; i < d.count; i++) d.setXYZ(i, k(d.getX(i), d.getZ(i)), k(d.getY(i), d.getZ(i)), 1);
    return g.translate(x * 0.092, 0.203 - Math.abs(x) * 0.03, -0.03);
  };
  return juntar([malha(elipse(0.145, 0.17, 0.05), 28, () => 1, cair), dedo(-1), dedo(0), dedo(1)]);
}
/** Os brilhos do olho: discos deitados no vidro. */
function brilhos(brilha: boolean) {
  const disco = (x: number, y: number, z: number, sx: number, sy = sx) => { const g = new THREE.SphereGeometry(1, 16, 10), o = new THREE.Object3D(); o.scale.set(sx, sy, 0.03); o.position.set(x, y, z); o.lookAt(2 * x, 2 * y, 2 * z); o.updateMatrix(); return g.applyMatrix4(o.matrix); };
  return juntar([disco(-0.27, 0.36, 0.93, brilha ? 0.17 : 0.13, brilha ? 0.19 : 0.15), disco(0.25, -0.24, 0.965, brilha ? 0.085 : 0.05), ...(brilha ? [disco(0.3, 0.22, 0.95, 0.055)] : [])]);
}
/** Boca bordada: arco do guarda; no gato, em "w"; no urso, com o fio que desce do nariz. k: do triste (-1) ao sorriso (1). */
const bocas = new Map<string, THREE.BufferGeometry>();
function fioBoca(b: Bicho, k: number) {
  const q = Math.round(k * 20) / 20, chave = b + q;
  let g = bocas.get(chave);
  if (!g) {
    const r = 0.0125;
    if (b === 'gato' && q > 0) g = juntar([-1, 1].map((l) => tubo([V(l * 0.112, 0.03 * q, -0.012), V(l * 0.062, -0.075 * q, 0.012), V(0, 0.022 * q, 0.008)], r)));
    else if (b === 'urso') g = juntar([tubo([V(-0.085, 0.03 * q, -0.014), V(0, -0.06 * q, 0.012), V(0.085, 0.03 * q, -0.014)], r), tubo([V(0, 0.07, -0.004), V(0, 0.03, 0.004), V(0, -0.014 * q, 0.002)], r)]);
    else g = tubo([V(-0.1, 0.035 * q, -0.012), V(0, -0.075 * q, 0.012), V(0.1, 0.035 * q, -0.012)], r);
    bocas.set(chave, g);
  }
  return g;
}

const costura = () => { let g = bocas.get('olho'); if (!g) bocas.set('olho', g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-0.72, 0.02, 0.86), V(0, -0.52, 1.52), V(0.72, 0.02, 0.86)), 24, 0.05, 8)); return g; };

/* ---------- Materiais que servem a todos ---------- */
const mats = new Map<string, THREE.Material>();
const material = <M extends THREE.Material>(k: string, f: () => M) => { if (!mats.has(k)) mats.set(k, f()); return mats.get(k) as M; };
/** Linha da boca: escura, menos no grafite, onde ela sumiria. */
const linhaBoca = (clara: boolean) => material('boca' + clara, () => new THREE.MeshStandardMaterial({ color: clara ? 0xd6d0da : 0x2a0f0b, roughness: 0.85 }));
const verniz = (cor: number) => material('verniz' + cor, () => new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12 }));

/* ---------- Um novelo ---------- */
type Olho = { raiz: THREE.Group; mira: THREE.Group; pup: THREE.Mesh; cima: THREE.Group; baixo: THREE.Group; risco: THREE.Mesh; sobr?: THREE.Group; lado: number; abre: number };
type Maos = Record<'descansa' | 'trabalha' | 'festa' | 'acena' | 'junta' | 'caida', THREE.Vector3>;
/** Um de cada vez: quem está num gesto, ou acabou de piscar, segura a vez dos outros. */
const vez = { gesto: 0, pisca: 0 };

export class Pelucia {
  private a: Avatar;
  cena = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(20.8, 1, 0.1, 40);
  humor: HumorPelucia = 'parado';
  private corpo = new THREE.Group(); private dentro = new THREE.Group(); private rosto = new THREE.Group();
  private pelos: Pelagem[] = []; private tapa = semTapa(); private lixo: { dispose(): void }[] = [];
  private olhos: Olho[] = []; private orelhas: { g: THREE.Group; lado: number }[] = [];
  private bracos: { g: THREE.Group; ombro: THREE.Vector3; mao: THREE.Vector3; lado: number }[] = []; private pes: { g: THREE.Group; x: number }[] = [];
  private maos: Maos; private boca = new THREE.Mesh(); private bocaAberta = new THREE.Group(); private bicoBaixo?: THREE.Group; private sorriso = 0.7; private sorrisoFeito = NaN;
  private objeto: Objeto | null; private sombra: THREE.Mesh; private claro = 1;
  /* Cada um no seu ritmo: nunca dois se mexem juntos. */
  private fase = Math.random() * 60; private ritmo = 0.86 + Math.random() * 0.28; private torto = Math.random() < 0.5 ? -1 : 1;
  private olhar = new THREE.Vector2(); private cabeca = new THREE.Vector2(); private alvo = new THREE.Vector2();
  private pisca = 1 + Math.random() * 3.5; private piscaT = 9; private passeio = 0; private passeioAlvo = new THREE.Vector2(); private piscadela = 3 + Math.random() * 5; private piscadelaT = 9;
  private gesto = 3 + Math.random() * 9; private gestoT = 99; private gestoQual: 'objeto' | 'acena' | 'curioso' = 'objeto'; private orelhaT = 99; private orelhaProx = 2 + Math.random() * 6; private orelhaLado = 1;
  private puloT = 99; private puloForte = 1; private acenoT = 99; private festa = 0; private acena = 0; private triste = 0; private foco = 0; private espera = 0; private dorme = 0; private mexe = 0; private curioso = 0;
  private amassa = 0; private amassaV = 0; private vento = V(); private ventoV = V(); private rotAnt = 0; private yAnt = 0; private balanco = 0; private balancoV = 0; private rzAnt = 0;

  constructor(a: Avatar, env: THREE.Texture, tam: number) {
    this.a = a;
    const cena = this.cena, { forma, bicho } = a, cascas = camadasDe(tam), segs = tam >= 180 ? 112 : tam >= 100 ? 92 : tam >= 70 ? 72 : 52, P = alturaDoPelo(a), tons = TONS[a.pelo];
    const leve = tam < 100, f = cascas * 0.6, cachos = a.textura === 'cacheado', longo = a.textura === 'longo';
    luzes(cena, env);
    this.cam.position.set(0, 0.7, 8.4); this.cam.lookAt(0, 0.27, 0.2);
    const circ = FORMA.circulo(), sup = (x: number, y: number, z: number) => moldar(forma, V(x, y, z).normalize());
    const chao = material('chao', () => new THREE.MeshBasicMaterial({ map: TEX.sombra(), ...MISTURA }));
    this.sombra = new THREE.Mesh(circ, chao); this.sombra.onBeforeRender = () => { chao.opacity = this.claro; }; this.sombra.rotation.x = -Math.PI / 2; this.sombra.position.set(0, CHAO - 0.03, 0.35); cena.add(this.sombra);
    cena.add(this.corpo); this.corpo.position.y = CHAO; this.dentro.position.y = -CHAO; this.corpo.add(this.dentro);
    const dentro = this.dentro; dentro.add(this.rosto);

    /* Onde o objeto encosta, o pelo baixa: nada afunda nem fica com fio atravessado na frente. */
    const OLHOS = olhosDe(forma), orelha = bicho === 'gato' ? V(0.55, 0.82, 0.04).normalize() : V(0.66, 0.74, 0.02).normalize();
    const temOrelha = bicho === 'gato' || bicho === 'urso', chapeu = a.acessorio === 'capacete' || a.acessorio === 'bone', noPeito = a.acessorio === 'cracha' || a.acessorio === 'gravata';
    // O chapéu assenta onde a cabeça tem a largura dele: por dentro o pelo amassa, em volta ele sobe um pouco.
    const aba = { y: 0, z: -0.02, r: forma === 'almofada' ? 0.6 : temOrelha ? 0.46 : 0.52, alto: 0.42 };
    for (let i = 0; i < 40 && !aba.y; i++) { const p = sup(Math.sin(i * 0.03), Math.cos(i * 0.03), 0); if (p.x >= aba.r * 0.96) aba.y = p.y + P * 0.16 - (forma === 'almofada' ? 0.05 : 0.01); }
    const PEITO = V(0, -0.3, 0.95).normalize(), ENTRE = V(0, 0.45, 0.89).normalize(), LADO = [V(-1, 0.3, 0.02).normalize(), V(1, 0.3, 0.02).normalize()], pp = V();
    const boca = a.acessorio === 'oculos' && bicho !== 'urso' ? BOCA_OCULOS : BOCA;
    const curto: Comprimento = (d) => {
      const o = Math.max(perto(d, OLHOS[0], longo ? 0.25 : 0.215), perto(d, OLHOS[1], longo ? 0.25 : 0.215));
      let k = (1 - 0.86 * Math.min(1, o * 1.15)) * (1 - (longo ? 0.62 : 0.5) * perto(d, boca, 0.32)) * (1 - 0.12 * ss(d.y, 0.7, 1)) * (1 - (longo ? 0.72 : 0.35) * ss(-d.y, longo ? 0.3 : 0.55, 0.8));
      if (longo) k *= 1 - 0.45 * perto(d, ENTRE, 0.17);
      if (temOrelha) k *= 1 - 0.55 * Math.max(perto(d, orelha, 0.26), perto(d, pp.copy(orelha).setX(-orelha.x), 0.26));
      if (noPeito) k *= 1 - 0.45 * perto(d, PEITO, 0.36);
      if (a.acessorio === 'fone') k *= (1 - 0.6 * Math.max(perto(d, LADO[0], 0.3), perto(d, LADO[1], 0.3))) * (1 - 0.42 * Math.exp(-(((d.z + 0.1) / 0.13) ** 2)) * ss(d.y, 0.2, 0.4));
      if (chapeu) { moldar(forma, d, pp); k *= 1 - 0.84 * ss(pp.y, 0.3, 0.5) * (1 - ss(Math.hypot(pp.x, pp.z - aba.z), aba.r * 0.98, aba.r * 1.42)); }
      return Math.max(0.1, k);
    };
    /* Penteado do guarda: sai do rosto, cai com o peso e assenta para trás no alto. O longo cai mais; o cacheado quase não cai. */
    const centro = V(0, 0.36, 0.93).normalize(), queda = longo ? 1.15 : cachos ? 0.28 : 0.62;
    const pente: Pente = (d, _n, o) => {
      o.copy(d).sub(centro).normalize().multiplyScalar((cachos ? 0.3 : 0.55) * ss(d.z, -0.3, 0.6));
      const alto = ss(d.y, 0.55, 0.95);
      o.y -= queda * (1 - alto) * (1 - 0.95 * ss(-d.y, longo ? 0.05 : 0.35, longo ? 0.55 : 0.75)); o.z -= 0.6 * ss(d.y, 0.6, 1);
      if (longo) o.x += d.x * 1.1 * alto;
      if (cachos) return;
      o.x += 0.22 * Math.sin(d.y * 9 + d.z * 4); o.y += 0.14 * Math.sin(d.x * 8 + 1.3); o.z += 0.16 * Math.sin(d.x * 6 - d.y * 5);
    };
    const chaveCorpo = ['corpo', forma, a.textura, temOrelha ? bicho : '', noPeito ? 'peito' : chapeu ? 'chapeu' : a.acessorio === 'fone' || a.acessorio === 'oculos' ? a.acessorio : '', segs].join('|');
    dentro.add(this.peludo(chaveCorpo, () => malha((d, o) => moldar(forma, d, o), segs, curto, pente), { comp: P, cascas, rep: tam < 70 ? 0.8 : 1, mecha: cachos ? 0.5 : 1, ordem: 1, tons, jeito: { cachos, longo, barriga: a.barriga ? TONS_BARRIGA : undefined }, vento: this.vento, tapa: this.tapa }));
    /* Altura do pelo num ponto do rosto: a boca e o nariz ficam na ponta dele, nem afundados nem voando. */
    const naPonta = (d: THREE.Vector3, k = 0.94) => moldar(forma, d).addScaledVector(d, P * curto(d) * k);

    this.bicho(bicho, tons, cachos, f, leve, sup, orelha, P);
    this.rostoDe(OLHOS, boca, sup, naPonta, tons, tam);

    /* braços: esticam do ombro até a mão */
    const fr = sup(0.5, -0.42, 0.75), om = sup(0.88, -0.06, 0.47);
    this.maos = {
      descansa: V(0.44, -0.42, sup(0.4, -0.38, 0.84).z + 0.25), trabalha: V(0.3, -0.42, sup(0.28, -0.4, 0.88).z + 0.3), junta: V(0.31, -0.44, sup(0.28, -0.4, 0.88).z + 0.27),
      festa: V(om.x + 0.36, 0.62, 0.42), acena: V(om.x + 0.34, 0.5, 0.62), caida: V(fr.x + 0.06, -0.6, fr.z + 0.3),
    };
    const compBraco = cachos ? 0.1 : longo ? 0.13 : 0.11, sBraco = leve ? 30 : 48;
    for (const l of [-1, 1]) {
      const g = new THREE.Group(); cena.add(g);
      g.add(this.peludo('braco' + sBraco, () => malha((d, o) => { const k = d.y * 0.5 + 0.5, r = lerp(0.178, 0.15, k); return o.set(d.x * r, d.y * 0.42 - 0.36, d.z * r); }, sBraco, () => 1, cair), { comp: compBraco, cascas: f, rep: 0.42, mecha: cachos ? 0.3 : 0.7, ordem: 3, tons, jeito: { cachos } }));
      this.bracos.push({ g, ombro: V(l * om.x * 0.86, -0.06, om.z * 0.88), mao: this.maos.descansa.clone().multiply(V(l, 1, 1)), lado: l });
    }

    /* pés com almofadinha (os do pato são da cor do bico) */
    const bico = tonsDoBico(a.pelo), pe = bicho === 'pato' ? bico.cima : tons, sola = bicho === 'pato' ? bico.sola : tonsClaros(a.pelo), px = forma === 'ovo' ? 0.64 : forma === 'pera' ? 0.72 : 0.69;
    for (const l of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(l * px, CHAO + 0.235, 0.82); g.rotation.set(-0.16, l * 0.3, l * -0.2); cena.add(g); this.pes.push({ g, x: l * px });
      g.add(this.peludo('pe' + sBraco, () => malha(elipse(0.235, 0.265, 0.25), sBraco, (d) => 1 - 0.75 * ss(d.z, 0.55, 0.85), (_d, _n, o) => { o.set(0, -0.3, -0.5); }), { comp: bicho === 'pato' ? 0.07 : 0.1, cascas: f, rep: 0.36, mecha: cachos ? 0.3 : 0.7, ordem: 3, tons: pe, jeito: { cachos: cachos && bicho !== 'pato' } }));
      const s = this.peludo('sola', almofadinha, { comp: 0.03, cascas: leve ? 6 : 10, rep: 0.3, mecha: 0.2, ordem: 3, tons: sola, oco: true }); s.position.set(0, -0.035, 0.235); g.add(s);
    }

    /* objeto */
    this.objeto = montarObjeto(a, { sup, pelo: P, olhos: this.olhos.map((o) => ({ p: o.raiz.position, r: o.raiz.scale.x })), chapeu: aba });
    if (this.objeto) { this.lixo.push(...this.objeto.lixo); if (this.objeto.naMao) cena.add(this.objeto.grupo); else dentro.add(this.objeto.grupo); }
    this.pousa();
  }

  /** Malha guardada + pelo. O que é só deste novelo (material, cascas) sai com ele. */
  private peludo(chave: string, fazer: () => THREE.BufferGeometry, o: OpcoesPelo) {
    const m = pegar(chave, fazer), p = peludo(m.g, { jeito: {}, ...o, cascas: Math.max(6, Math.round(o.cascas)) });
    this.lixo.push(...p.lixo, { dispose: m.largar }); this.pelos.push(p.pelo);
    return p.grupo;
  }

  /** O que faz de um novelo um urso, um gato ou um pato. Desenhos nossos, sem copiar personagem de ninguém. */
  private bicho(b: Bicho, tons: Tons, cachos: boolean, f: number, leve: boolean, sup: (x: number, y: number, z: number) => THREE.Vector3, e: THREE.Vector3, P: number) {
    const s = leve ? 28 : 44, sobe: Pente = (_d, _n, o) => { o.set(0, 0.7, -0.2); }, claros = tonsClaros(this.a.pelo), bola = FORMA.bola();
    if (b === 'gato' || b === 'urso') for (const l of [-1, 1]) {
      const g = new THREE.Group(), base = sup(e.x * l, e.y, e.z); g.position.copy(base).multiplyScalar(b === 'gato' ? 0.93 : 1); this.dentro.add(g);
      if (b === 'gato') {
        // Gota pontuda, com a ponta redondinha. O miolo é rosado e fica para dentro.
        const gota = (w: number, a: number, z: number) => (d: THREE.Vector3, o: THREE.Vector3) => { const r = w * (1.06 - 0.82 * ss(d.y, -0.9, 1.15)); return o.set(d.x * r, d.y > 0 ? d.y * a : d.y * a * 0.5, d.z * z * (1 - 0.35 * ss(d.y, 0, 1))); };
        g.add(this.peludo('gato' + s, () => malha(gota(0.41, 0.47, 0.12), s, () => 1, sobe), { comp: 0.055 + P * 0.1, cascas: f * 0.7, rep: 0.34, mecha: 0.5, ordem: 0, tons }));
        const m = this.peludo('gatom', () => malha(gota(0.25, 0.31, 0.05), 24, () => 1, sobe), { comp: 0.03, cascas: leve ? 6 : 9, rep: 0.24, mecha: 0.2, ordem: 0.5, tons: TONS_ORELHA_GATO, oco: true }); m.position.set(0, 0.055, 0.105); g.add(m);
      } else {
        g.add(this.peludo('urso' + s, () => malha((d, o) => o.set(d.x * 0.235, d.y * 0.225 + 0.09, d.z * 0.13), s, () => 1, sobe), { comp: 0.05 + P * 0.12, cascas: f * 0.7, rep: 0.32, mecha: 0.5, ordem: 0, tons, jeito: { cachos } }));
        const m = this.peludo('ursom', () => malha(elipse(0.135, 0.13, 0.05), 24, () => 1, sobe), { comp: 0.03, cascas: leve ? 6 : 9, rep: 0.2, mecha: 0.2, ordem: 0.5, tons: claros, oco: true }); m.position.set(0, 0.1, 0.115); g.add(m);
      }
      this.orelhas.push({ g, lado: l });
    }
    if (b === 'urso') {
      const g = new THREE.Group(); g.position.copy(sup(0, 0.17, 0.985)); this.rosto.add(g);
      g.add(this.peludo('focinho' + s, () => malha(elipse(0.255, 0.19, 0.17), s, (d) => 1 - 0.45 * ss(d.z, 0.5, 0.95), (d, _n, o) => { o.set(d.x * 0.6, d.y * 0.3 - 0.4, -0.2); }), { comp: 0.05, cascas: Math.min(f, 18), rep: 0.34, mecha: 0.4, ordem: 3, tons: claros }));
      const n = new THREE.Mesh(bola, verniz(0x1a1416)); n.scale.set(0.082, 0.056, 0.055); n.position.set(0, 0.085, 0.175); g.add(n);
    }
    if (b === 'pato') {
      // Bico largo de feltro, inclinado para a frente (dá para ver a parte de cima), com a ponta virada: a dobra é o sorriso.
      const g = new THREE.Group(); g.position.copy(sup(0, 0.24, 0.97)).add(V(0, 0.012, P * 0.2)); g.rotation.x = 0.54; this.rosto.add(g);
      const bico = tonsDoBico(this.a.pelo), curva = (d: THREE.Vector3) => 0.085 * ss(d.z, 0.2, 1) + 0.05 * d.x * d.x, feltro = { comp: 0.18, cascas: leve ? 7 : 12, rep: 0.3, mecha: 0.2, ordem: 3, tons: bico.cima }, reto: Pente = (_d, _n, o) => { o.set(0, 0, 0.5); };
      const cima = this.peludo('bicoc' + s, () => malha((d, o) => o.set(d.x * (0.205 + 0.055 * ss(d.z, -0.3, 0.8)), d.y * (d.y > 0 ? 0.085 - 0.03 * ss(d.z, 0, 1) : 0.03) + curva(d), d.z * 0.27), s, () => 0.13, reto), feltro); cima.position.set(0, 0.03, 0.13); g.add(cima);
      for (const l of [-1, 1]) { const n = new THREE.Mesh(FORMA.bola(), verniz(0x7a3208)); n.scale.set(0.015, 0.012, 0.024); n.position.set(l * 0.055, 0.13, 0.07); n.rotation.set(0.1, l * 0.3, 0); g.add(n); }
      const baixo = new THREE.Group(); baixo.position.set(0, 0.005, 0.02); g.add(baixo); this.bicoBaixo = baixo;
      const bb = this.peludo('bicob' + s, () => malha((d, o) => o.set(d.x * (0.17 + 0.045 * ss(d.z, -0.3, 0.8)), d.y * (d.y > 0 ? 0.03 : 0.07) + curva(d) * 0.7, d.z * 0.225), s, () => 0.13, reto), { ...feltro, tons: bico.baixo }); bb.position.set(0, -0.022, 0.13); baixo.add(bb);
    }
  }

  /** Olhos de vidro do guarda, com pálpebra de pelo; sobrancelha, bochecha e boca conforme a escolha. */
  private rostoDe(dirs: THREE.Vector3[], bocaEm: THREE.Vector3, sup: (x: number, y: number, z: number) => THREE.Vector3, naPonta: (d: THREE.Vector3, k?: number) => THREE.Vector3, tons: Tons, tam: number) {
    const a = this.a, bola = FORMA.bola(), circ = FORMA.circulo(), brilha = a.olhos === 'brilho', R = R_OLHO * (brilha ? 1.07 : 1), pequeno = tam < 100;
    for (const [i, d] of dirs.entries()) {
      const lado = i ? 1 : -1, raiz = new THREE.Group(); raiz.position.copy(sup(d.x, d.y, d.z)).addScaledVector(d, -0.035);
      raiz.lookAt(raiz.position.clone().add(V(d.x * 0.35, 0.05, 1))); raiz.scale.setScalar(R); raiz.add(new THREE.Mesh(bola, OLHO.branco()));
      const mira = new THREE.Group(); raiz.add(mira);
      const ir = new THREE.Mesh(OLHO.gIris(), OLHO.iris()); ir.scale.set(brilha ? 1.1 : 1.012, brilha ? 1.1 : 1.012, 1.012); mira.add(ir);
      const pup = new THREE.Mesh(OLHO.gPupila(), OLHO.preto()); pup.scale.setScalar(1.022); mira.add(pup);
      const luz = pegar('brilhos' + brilha, () => brilhos(brilha)); this.lixo.push({ dispose: luz.largar }); raiz.add(new THREE.Mesh(luz.g, OLHO.brilho()));
      // Raiz mais clara que a do corpo: o pelo daqui é curtinho e, fechado, ficaria uma mancha escura no rosto.
      const tonsP: Tons = [misturar(tons[0], tons[1], 0.5), misturar(tons[1], tons[2], 0.12), tons[2]], cachos = a.textura === 'cacheado';
      const palpebra = () => { const m = peludo(OLHO.gPalpebra(), { comp: 0.16, cascas: pequeno ? 8 : 12, rep: cachos ? 0.42 : 0.3, mecha: 0.4, ordem: 3, tons: tonsP, jeito: { cachos }, oco: true }), g = new THREE.Group(); this.lixo.push(...m.lixo); this.pelos.push(m.pelo); g.add(m.grupo); g.scale.setScalar(1.05); raiz.add(g); return g; };
      const cima = palpebra(), baixo = palpebra();
      // Olho fechado: a costura entre as duas pálpebras.
      const risco = new THREE.Mesh(costura(), linhaBoca(a.pelo === 'tinta')); risco.visible = false; raiz.add(risco);
      let sobr: THREE.Group | undefined;
      if (a.sobrancelha !== 'nenhuma') {
        const [w, h] = { doce: [0.42, 0.08], brava: [0.52, 0.125], grossa: [0.56, 0.17] }[a.sobrancelha];
        sobr = new THREE.Group(); sobr.add(this.peludo(`sobr${a.sobrancelha}${lado}`, () => malha(elipse(w, h, 0.12), 24, (q) => 0.4 + 0.6 * Math.abs(q.y), (_d, _n, o) => { o.set(lado * 0.9, 0.2, 0); }), { comp: a.sobrancelha === 'doce' ? 0.13 : 0.2, cascas: pequeno ? 9 : 14, rep: 0.28, mecha: 0.5, ordem: 3, tons: tonsSobrancelha(a.pelo), oco: true })); raiz.add(sobr);
      }
      this.rosto.add(raiz); this.olhos.push({ raiz, mira, pup, cima, baixo, risco, sobr, lado, abre: 0.9 });
    }
    if (a.bochecha) {
      const m = material('bochecha', () => new THREE.MeshBasicMaterial({ map: TEX.bochecha(), ...MISTURA }));
      for (const d of BOCHECHAS) { const b = new THREE.Mesh(circ, m); b.position.copy(naPonta(d, 0.9)); b.lookAt(b.position.clone().add(d)); b.scale.set(0.19, 0.14, 1); b.renderOrder = 5; this.rosto.add(b); }
    }
    if (a.bicho === 'pato') return;
    const g = new THREE.Group(); this.rosto.add(g);
    if (a.bicho === 'urso') { g.position.copy(sup(0, 0.17, 0.985)).add(V(0, -0.045, 0.2)); g.rotation.x = 0.28; }
    else { g.position.copy(naPonta(bocaEm)); g.lookAt(g.position.clone().add(V(0, 0.08, 1))); }
    if (a.bicho === 'gato') { const n = new THREE.Mesh(bola, verniz(0xf08c9c)); n.scale.set(0.058, 0.04, 0.04); n.position.set(0, 0.075, 0.02); g.add(n); g.position.y -= 0.02; }
    this.boca.material = linhaBoca(a.pelo === 'tinta' && a.bicho !== 'urso'); g.add(this.boca, this.bocaAberta);
    const fundo = new THREE.Mesh(bola, material('fundo', () => new THREE.MeshStandardMaterial({ color: 0x4a0f0a, roughness: 0.9 }))); fundo.scale.set(0.105, 0.085, 0.022);
    const lingua = new THREE.Mesh(bola, material('lingua', () => new THREE.MeshStandardMaterial({ color: 0xff8f86, roughness: 0.7 }))); lingua.scale.set(0.062, 0.042, 0.018); lingua.position.set(0, -0.036, 0.014);
    this.bocaAberta.add(fundo, lingua); this.bocaAberta.position.y = -0.03;
  }

  /** Menos cascas em computador lento: continua peludo, pesa menos. */
  qualidade(k: number) { qualidadeDoPelo(this.pelos, k); }
  /** Troca o humor. "Feliz" começa com um pulinho, uma vez só. */
  muda(h: HumorPelucia) { if (h === this.humor) return; this.humor = h; if (h === 'feliz') this.pula(1); }
  private pula(forte: number) { this.puloT = 0; this.puloForte = forte; this.amassaV -= 1.5 * forte; }
  /** O mouse chegou: ele nota a pessoa, dá um pulinho e acena. */
  oi(acena: boolean) { if (this.humor === 'dormindo') return; this.pula(0.45); if (acena) { this.acenoT = 0; this.gestoT = 99; } }
  /** Pose parada do humor de agora, para a miniatura e para quem pede menos movimento. */
  pousa() { this.puloT = this.acenoT = this.gestoT = 99; for (let i = 0; i < 40; i++) this.passo(0.4, 0.05, null, false, true); }

  passo(t0: number, dt: number, mouse: THREE.Vector2 | null, perto: boolean, quieto = false, leve = false) {
    const t = (t0 + this.fase) * this.ritmo, h = this.humor, ac = this.a.acessorio, R = Math.random;
    this.puloT += dt; this.acenoT += dt; this.gestoT += dt; this.piscaT += dt; this.piscadelaT += dt; this.orelhaT += dt;
    const trab = h === 'trabalhando', livre = h === 'parado' || h === 'feliz';

    /* um gesto por vez, e só de um novelo */
    this.gesto -= dt;
    const dura = this.gestoQual === 'objeto' ? this.objeto?.dura ?? 2 : this.gestoQual === 'acena' ? 1.7 : 2.6;
    if (this.gesto <= 0 && !quieto && !leve) {
      if (t0 < vez.gesto || !livre || this.acenoT < 2 || this.puloT < 2) this.gesto = 0.5 + R() * 2;
      else {
        this.gestoQual = !this.objeto ? 'curioso' : ac === 'gravata' && R() < 0.6 ? 'acena' : 'objeto'; this.gestoT = 0; this.gesto = 8 + R() * 9;
        vez.gesto = t0 + (this.gestoQual === 'objeto' ? this.objeto!.dura : this.gestoQual === 'acena' ? 1.7 : 2.6) + 0.6;
        if (this.gestoQual === 'acena') this.acenoT = 0;
      }
    }
    const gs = this.gestoT, kg = livre && gs < dura ? ss(gs, 0, 0.4) * (1 - ss(gs, dura - 0.45, dura)) : 0, noObjeto = this.gestoQual === 'objeto' ? kg : 0;
    this.mexe = amort(this.mexe, noObjeto, dt, 16); this.curioso = amort(this.curioso, this.gestoQual === 'curioso' ? kg : 0, dt, 6);
    const pulo = this.puloT < 1.15, salto = this.puloT > 0.16 && this.puloT < 0.7 ? Math.sin(((this.puloT - 0.16) / 0.54) * Math.PI) * this.puloForte : 0;
    this.festa = amort(this.festa, pulo && this.puloForte === 1 ? 1 : 0, dt, 12);
    this.acena = amort(this.acena, this.acenoT < 1.6 ? 1 : 0, dt, 10);
    this.triste = amort(this.triste, h === 'triste' ? 1 : 0, dt, 5); this.foco = amort(this.foco, trab ? 1 : 0, dt, 7); this.espera = amort(this.espera, h === 'esperando' ? 1 : 0, dt, 5); this.dorme = amort(this.dorme, h === 'dormindo' ? 1 : 0, dt, 3);

    /* para onde olha: os olhos chegam primeiro, a cabeça vai atrás */
    this.passeio -= dt;
    if (this.passeio <= 0) { this.passeio = 1 + R() * 2.8; this.passeioAlvo.set((R() - 0.5) * 1.3, (R() - 0.42) * 0.7); }
    if (quieto) this.alvo.set(0, 0); else this.alvo.copy(mouse ?? this.passeioAlvo);
    if (trab && !perto) this.alvo.set(quieto ? 0.05 : Math.sin(t * 0.9) * 0.28, -0.92);
    if (h === 'esperando') this.alvo.copy(mouse ?? new THREE.Vector2(0, 0.06));
    if (h === 'triste') this.alvo.set(this.alvo.x * 0.2 + 0.12 * this.torto, -0.95);
    if (h === 'dormindo') this.alvo.set(0.1 * this.torto, -0.7);
    if (noObjeto > 0.3) { if (ac === 'cracha' || ac === 'gravata') this.alvo.set(0.08, -1); else if (ac === 'capacete' || ac === 'bone') this.alvo.set(0.3, 0.75); else if (ac === 'fone') this.alvo.set(0, -0.15); else this.alvo.set(0.12, 0.05); }
    if (this.acena > 0.4) this.alvo.copy(mouse ?? new THREE.Vector2(0, 0.05));
    if (this.curioso > 0.2) this.alvo.set(0.55 * this.torto, 0.12);
    this.olhar.set(amort(this.olhar.x, this.alvo.x, dt, 16), amort(this.olhar.y, this.alvo.y, dt, 16));
    this.cabeca.set(amort(this.cabeca.x, this.alvo.x, dt, 4.2), amort(this.cabeca.y, this.alvo.y, dt, 4.2));

    /* corpo: respira, amassa como espuma e volta */
    const passo = Math.min(dt, 0.04);
    if (this.puloT - dt < 0.7 && this.puloT >= 0.7) this.amassaV -= 2.4 * this.puloForte;
    this.amassaV += (-this.amassa * 170 - this.amassaV * 9) * passo; this.amassa += this.amassaV * passo;
    const resp = quieto ? 0 : lerp(Math.sin(t * 1.85), Math.sin(t * 1.2) * 2.3, this.dorme), musica = ac === 'fone' && !quieto ? Math.sin(t * 1.5) * (0.035 + 0.05 * this.mexe) * (1 - this.triste) * (1 - this.dorme) : 0;
    const y = salto * 0.22, sy = 1 + resp * 0.014 + this.amassa * 0.5 + salto * 0.05 - this.triste * 0.055 - this.dorme * 0.035 - this.foco * 0.012, sx = 1 + (1 - sy) * 0.6;
    const ry = this.cabeca.x * 0.24, rz = (quieto ? 0 : Math.sin(t * 0.8) * 0.016) - this.cabeca.x * 0.035 + musica + this.torto * (this.espera * 0.115 + this.curioso * 0.13 + this.dorme * 0.06) - this.acena * 0.05;
    this.corpo.position.y = CHAO + y; this.corpo.scale.set(sx, sy, sx);
    this.corpo.rotation.set(-this.cabeca.y * 0.07 + this.triste * 0.06 + this.curioso * 0.05 + this.foco * 0.03, ry, rz);
    // O pelo e o que está pendurado chegam depois do corpo.
    if (dt > 0) {
      const ax = -(ry - this.rotAnt) / dt * 0.16 - (rz - this.rzAnt) / dt * 0.12, ay = -(y - this.yAnt) / dt * 0.16; this.rotAnt = ry; this.yAnt = y;
      this.balancoV += (-(rz - this.rzAnt) / dt * 9 - this.balanco * 60 - this.balancoV * 5) * passo; this.balanco = THREE.MathUtils.clamp(this.balanco + this.balancoV * passo, -0.4, 0.4); this.rzAnt = rz;
      this.ventoV.x += ((ax - this.vento.x) * 90 - this.ventoV.x * 9) * passo; this.ventoV.y += ((ay - this.vento.y) * 90 - this.ventoV.y * 9) * passo; this.vento.addScaledVector(this.ventoV, passo).clampScalar(-0.5, 0.5);
    }

    /* rosto */
    this.pisca -= dt; this.piscadela -= dt;
    if (this.pisca <= 0) { if (pulo || t0 < vez.pisca) this.pisca = 0.12 + R() * 0.3; else { this.piscaT = 0; vez.pisca = t0 + 0.28; this.pisca = R() < 0.18 ? 0.3 : 2.2 + R() * 3.8; } }
    if (this.piscadela <= 0) { this.piscadelaT = 0; this.piscadela = 5 + R() * 6; }
    const sono = this.a.olhos === 'sono', base = sono ? 0.64 : 0.97, alegre = Math.max(this.festa, this.acena * 0.5);
    const aberto = h === 'dormindo' || (!quieto && this.piscaT < 0.12) ? 0 : lerp(base, sono ? 0.72 : 0.99, Math.max(alegre, perto ? 0.7 : 0, this.curioso)) - this.triste * (sono ? 0.12 : 0.26) - this.foco * (sono ? 0.06 : 0.16) + this.espera * 0.05 + (sono ? noObjeto * (ac === 'fone' ? -0.7 : 0.12) : 0);
    const pupila = (this.a.olhos === 'brilho' ? 1.24 : 1) * (1 + 0.14 * this.festa + (perto ? 0.07 : 0) + 0.06 * this.espera + 0.08 * this.curioso);
    // O canto da pálpebra acompanha a sobrancelha: o doce cai para fora, o bravo cai para dentro.
    const jeito = { nenhuma: -0.09, doce: -0.13, brava: 0.12, grossa: 0 }[this.a.sobrancelha];
    for (const o of this.olhos) {
      const fecha = this.a.olhos === 'piscando' && o.lado === 1 && (quieto || this.piscadelaT < 0.75) && !pulo;
      o.abre = amort(o.abre, fecha ? 0 : aberto, dt, aberto === 0 ? 44 : 20);
      // Na piscadela o olho murcha um pouco, senão vira uma bola de pelo.
      const murcha = fecha || (this.a.olhos === 'piscando' && o.lado === 1) ? 1 - Math.min(1, o.abre / 0.9) : 0, r = R_OLHO * (this.a.olhos === 'brilho' ? 1.07 : 1) * (ac === 'lupa' && o.lado === 1 ? 1 + 0.2 * this.mexe : 1);
      o.raiz.scale.set(r, r * (1 - 0.18 * murcha), r * (1 - 0.5 * murcha)); o.risco.visible = o.abre < 0.16;
      o.mira.rotation.set(-this.olhar.y * 0.4, this.olhar.x * 0.48 - o.lado * 0.05, 0);
      o.pup.scale.set(1.022 * pupila, 1.022 * pupila, 1.022);
      // Pálpebra: para trás (aberta) até cobrir a frente (fechada). A de baixo sobe quando ri.
      o.cima.rotation.set(lerp(1.15, -0.92, o.abre), 0, o.lado * (jeito * (1 - this.triste) - this.triste * 0.4));
      o.baixo.rotation.set(lerp(1.02, 0.62, Math.max(this.festa, this.acena * 0.5, fecha ? 0.9 : 0, sono ? 0.25 : 0)), 0, Math.PI);
      if (o.sobr) {
        const s = this.a.sobrancelha, gira = s === 'brava' ? 0.34 : s === 'doce' ? -0.24 : -0.08, sobe = s === 'brava' ? -0.12 : s === 'doce' ? 0.05 : 0;
        o.sobr.position.set(o.lado * 0.08, 1.25 + (ac === 'oculos' ? 0.24 : 0) + sobe + alegre * 0.2 + this.curioso * (o.lado === this.torto ? 0.24 : 0.04) + this.triste * 0.02 - this.foco * 0.08 + (perto ? 0.06 : 0) + noObjeto * 0.05, 0.62);
        o.sobr.rotation.set(-0.2, o.lado * 0.25, o.lado * (gira * (1 - this.triste) - this.triste * 0.42 + this.foco * 0.16 - alegre * 0.1));
      }
    }
    const serio = { nenhuma: 0.75, doce: 0.8, brava: 0.3, grossa: 0.55 }[this.a.sobrancelha], riso = h === 'triste' ? -0.75 : h === 'dormindo' ? 0.35 : trab ? serio * 0.5 : h === 'feliz' ? 1.15 : serio;
    this.sorriso = amort(this.sorriso, Math.max(riso, this.acena > 0.3 ? 1.1 : -9), dt, 12);
    const abreBoca = this.festa > 0.2;
    if (this.bicoBaixo) this.bicoBaixo.rotation.x = Math.max(this.festa, this.acena * 0.55) * 0.42;
    else {
      const q = Math.round(this.sorriso * 20) / 20; if (q !== this.sorrisoFeito) { this.sorrisoFeito = q; this.boca.geometry = fioBoca(this.a.bicho, q); }
      this.bocaAberta.scale.setScalar(Math.max(0.001, ss(this.festa, 0.2, 0.9)) * (this.a.bicho === 'novelo' ? 1 : 0.8)); this.bocaAberta.visible = abreBoca; this.boca.visible = !abreBoca;
    }

    /* orelhas: caem na tristeza e dão uma mexidinha de vez em quando */
    this.orelhaProx -= dt; if (this.orelhaProx <= 0) { this.orelhaProx = 4 + R() * 8; this.orelhaT = 0; this.orelhaLado = R() < 0.5 ? -1 : 1; }
    const gato = this.a.bicho === 'gato';
    for (const o of this.orelhas) {
      const treme = !quieto && o.lado === this.orelhaLado && this.orelhaT < 0.45 ? Math.sin(this.orelhaT * 28) * Math.exp(-this.orelhaT * 6) * 0.2 : 0;
      o.g.rotation.set((gato ? -0.05 : -0.08) - this.triste * 0.12 + this.vento.y * 0.3, o.lado * 0.2, o.lado * (-(gato ? 0.3 : 0.5) - this.triste * (gato ? 0.5 : 0.22) - this.dorme * (gato ? 0.28 : 0.12) + this.foco * 0.05 + this.festa * 0.06) + treme + this.balanco * 0.12);
    }

    /* braços e pés */
    this.objeto?.mexer(this.mexe, gs, this.balanco);
    this.corpo.updateMatrixWorld();
    const lupa = this.objeto?.naMao ? this.objeto : null;
    for (const [i, b] of this.bracos.entries()) {
      const M = this.maos, direita = b.lado === 1, alvo = M.descansa.clone();
      if (this.espera > 0.01) alvo.lerp(M.junta, this.espera);
      if (this.foco > 0.01) { const r = quieto ? 0 : ss(Math.sin(t * 0.85), -0.45, 0.05); alvo.lerp(M.trabalha, this.foco * (lupa && direita ? 0.35 : 1)); alvo.y += this.foco * Math.sin(t * 8.5 + i * Math.PI) * 0.05 * r; alvo.x += this.foco * Math.sin(t * 4.2 + i * 2) * 0.02 * r; }
      if (this.triste > 0.01) alvo.lerp(M.caida, this.triste);
      if (lupa && direita) alvo.add(V(0.24 * (1 - this.foco * 0.5), 0.2 * (1 - this.triste), 0));
      if (this.mexe > 0.01 && this.objeto && (direita || this.objeto.esquerda)) { const p = (direita ? this.objeto.direita : this.objeto.esquerda!).clone(); p.y -= CHAO; this.corpo.localToWorld(p); p.x *= b.lado; if (ac === 'capacete') p.y += Math.max(0, Math.sin(gs * 13)) * 0.09 * this.mexe; alvo.lerp(p, this.mexe); }
      if (this.acena > 0.01 && direita) { alvo.lerp(M.acena, this.acena); alvo.x += Math.sin(this.acenoT * 12.5) * 0.12 * this.acena; }
      if (this.festa > 0.01) { alvo.lerp(M.festa, this.festa); alvo.y += this.festa * (Math.sin(this.puloT * 17 + i) * 0.07 + y); if (lupa && direita) alvo.x -= 0.24 * this.festa; }
      alvo.x *= b.lado;
      b.mao.lerp(alvo, 1 - Math.exp(-dt * (this.foco > 0.5 ? 22 : 13)));
      const o = b.ombro.clone(); o.y += y + (sy - 1) * 0.8 - this.triste * 0.075; o.x *= sx; o.applyAxisAngle(EIXO_Y, ry * 0.7);
      const d = b.mao.clone().sub(o), comp = d.length();
      b.g.position.copy(o); b.g.quaternion.setFromUnitVectors(BAIXO, d.normalize()); b.g.scale.set(1, comp / 0.7, 1);
      // Com o braço para cima a lupa vira para dentro, para caber no quadro.
      if (lupa && direita) { lupa.grupo.position.copy(b.mao).add(V(0, 0.03, 0.13)); lupa.grupo.rotation.z = lerp(lupa.grupo.rotation.z, 0.42, Math.max(this.festa, this.acena)); }
    }
    for (const [i, p] of this.pes.entries()) {
      const l = i ? 1 : -1; p.g.position.y = CHAO + 0.235 + y * 0.8;
      p.g.rotation.z = l * (-0.2 - this.festa * 0.2 + this.triste * 0.1) + (quieto || leve ? 0 : Math.max(0, Math.sin(t * 0.7 + i * 2.2) - 0.86) * Math.sin(t * 11) * 0.9) + (ac === 'fone' && i && !quieto ? Math.max(0, Math.sin(t * 3)) * -0.09 : 0);
      p.g.rotation.x = -0.16 - this.festa * 0.25;
    }

    /* sombras no pelo da barriga (coordenadas do corpo) */
    const poe = (k: number, x: number, yy: number, z: number, raio: number) => { const p = this.corpo.worldToLocal(V(x, yy, z)); this.tapa[k].set(p.x, p.y + CHAO, p.z, raio); };
    for (const k of [0, 1]) { const s = this.objeto?.sombra?.[k]; if (s) this.tapa[k].set(s.p.x, s.p.y, s.p.z, s.r); }
    for (const [i, b] of this.bracos.entries()) poe(2 + i, lerp(b.g.position.x, b.mao.x, 0.55), lerp(b.g.position.y, b.mao.y, 0.55) - 0.05, lerp(b.g.position.z, b.mao.z, 0.55), 0.27);
    for (const [i, { g }] of this.pes.entries()) poe(4 + i, g.position.x, g.position.y, g.position.z - 0.05, 0.34);
    this.sombra.scale.set(1.5 - y * 0.8, 0.95 - y * 0.5, 1); this.claro = 1 - y * 1.6;
  }
  dispose() { for (const d of this.lixo) d.dispose(); this.lixo = []; }
}

/* ---------- Os novelos da tela (o palco é o de pelo.ts) ---------- */
type Vista = { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; a: Avatar; tam: number; px: number; mov: Movimento; p: Pelucia | null; humor: HumorPelucia; visivel: boolean; feito: boolean; prox: number; ult: number };
const vistas = new Set<Vista>(), desligados = new Set<() => void>();
let raf = 0, ultimo = 0, custo = 0, pior = 0, quadros = 0, qual = 1, folga = 1, cansado = false, rolou = -1e9, leva = 0, rajada = 0, rajadaEm = -1e9;
/** Ninguém se mexe: a pessoa pediu menos movimento, ou o computador não dá conta nem com o pelo mais leve. */
const imoveis = () => cansado || calmo();
const repousar = () => { for (const v of vistas) if (v.mov !== 'parado') v.feito = false; };
const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((es) => { for (const e of es) for (const v of vistas) if (v.cv === e.target) v.visivel = e.isIntersecting; acordar(); });
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) acordar(); });
  addEventListener('scroll', () => { rolou = performance.now(); }, { capture: true, passive: true });
}

/**
 * Se a placa de vídeo falhar (erro ao desenhar ou contexto perdido, comum em alguns Windows), o 3D desliga
 * para o app inteiro e cada avatar troca para o desenho em SVG. Nunca deixa a tela em branco.
 */
export function aoDesligar(f: () => void) { desligados.add(f); return () => { desligados.delete(f); }; }
quandoDesligar((e) => {
  if (e) console.warn('Pelúcia 3D desligada, usando o desenho simples:', e);
  if (raf) cancelAnimationFrame(raf); raf = 0;
  for (const v of vistas) { try { v.p?.dispose(); } catch { /* a placa já caiu */ } }
  vistas.clear(); guardadas.clear(); pontos = 0;
  for (const f of [...desligados]) { try { f(); } catch { /* um avatar não derruba os outros */ } }
});
/** Ligou ou desligou "reduzir movimento": todos voltam para a pose parada, e só depois seguem (ou não) se mexendo. */
quandoMudarCalma(() => { repousar(); acordar(); });
/** Há WebGL? Sem ele o app usa o novelo desenhado em SVG. */
export const temPelucia = () => abrirPalco() !== null;

/** Desenha maior e reduz ao copiar: o pelo fica macio, sem chuvisco, até nos avatares pequenos. */
const quadroDe = (v: Vista) => ({ cena: v.p!.cena, cam: v.p!.cam, g: v.g, px: Math.min(MAX_PALCO, Math.round(v.px * (qual < 0.7 ? 1 : v.px / v.tam >= 1.5 ? 1.4 : 2))) });
/**
 * Sem placa de vídeo, desenhar um só já leva centenas de ms, e doze se mexendo prendem a página por segundos. Dá para
 * saber antes de começar: se nem o mais rápido dos primeiros desenhos ficou abaixo de 120 ms, todos já nascem parados.
 */
let aquecido = false, medidos = 0, menor = Infinity;
function medirPrimeiro(ms: number) {
  if (!aquecido) { aquecido = true; return; } // o primeiro de todos também prepara a placa: não serve de medida
  medidos++; menor = Math.min(menor, ms); if (medidos >= 2 && menor > 120) cansado = true;
}
/**
 * Parado, o mesmo bicho na mesma expressão é sempre a mesma imagem: fica guardada. Sem placa de vídeo cada desenho passa
 * de 100 ms, e um novelo andando pelo quadro troca de expressão a toda hora. O teto é em pontos (2 milhões: uns 8 MB).
 */
const TETO = 2e6, guardadas = new Map<string, HTMLCanvasElement>();
let pontos = 0;
function guardar(k: string, v: Vista) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), n = v.px * v.px;
  if (!g || n > TETO / 4) return;
  c.width = c.height = v.px; g.drawImage(v.cv, 0, 0); guardadas.set(k, c); pontos += n;
  for (const [velha, x] of guardadas) { if (pontos <= TETO) break; guardadas.delete(velha); pontos -= x.width * x.width; }
}
/** Primeiro quadro, na pose parada. A miniatura fica nele e já devolve o que usou. */
function primeiro(v: Vista) {
  const k = v.mov === 'parado' || imoveis() ? JSON.stringify([v.a, v.tam, v.px, v.humor, qual]) : '', ja = guardadas.get(k);
  if (ja) { guardadas.delete(k); guardadas.set(k, ja); v.g.clearRect(0, 0, v.px, v.px); v.g.drawImage(ja, 0, 0); v.feito = true; return; } // volta para o fim da fila: a mais antiga sai primeiro
  const p = v.p ??= new Pelucia(v.a, abrirPalco()!.env, v.tam);
  p.humor = v.humor; p.qualidade(qual); p.pousa(); const ini = performance.now(); desenharQuadros([quadroDe(v)]); v.feito = true; if (v.mov !== 'parado') medirPrimeiro(performance.now() - ini);
  if (v.mov === 'parado') { p.dispose(); v.p = null; }
  if (k) guardar(k, v);
}
function quadro(agora: number) {
  raf = 0;
  if (document.hidden) return;
  const parados = imoveis(), real = agora - ultimo; ultimo = agora;
  let falta = false, vivos = false;
  try {
    // Os que acabaram de entrar na tela: primeiro os visíveis, alguns por quadro, para a página não travar.
    const fila = [...vistas].filter((v) => !v.feito).sort((a, b) => +b.visivel - +a.visivel), ini = performance.now();
    for (const v of fila) { if (performance.now() - ini > 10) { falta = true; break; } primeiro(v); }
    // Só começam a se mexer quando todos já apareceram. Se desenhar pesa, a página rola primeiro e eles esperam.
    const muitos = [...vistas].filter((v) => v.visivel && v.mov !== 'parado').length > 6;
    const agoraMesmo: Vista[] = [], rolando = agora - rolou < 140 && (qual < 1 || folga > 1 || leva > 24);
    if (!parados && !falta) for (const v of vistas) {
      if (!v.visivel || !v.feito || v.mov === 'parado') continue;
      vivos = true;
      if (agora < v.prox || rolando) continue;
      const cada = (v.tam >= 120 ? 15 : v.mov === 'leve' ? 48 : muitos ? 40 : 31) * folga; v.prox = Math.max(v.prox + cada, agora + cada * 0.5);
      const dt = Math.min(0.4, (agora - v.ult) / 1000); v.ult = agora;
      let m: THREE.Vector2 | null = null, perto = false;
      if (agora - mouse.at < 3500) {
        const b = v.cv.getBoundingClientRect(), k = Math.max(200, innerHeight * 0.45), lim = (n: number) => Math.max(-1, Math.min(1, n));
        m = new THREE.Vector2(lim((mouse.x - b.left - b.width / 2) / k), lim((b.top + b.height * 0.4 - mouse.y) / k)); perto = mouse.x >= b.left && mouse.x <= b.right && mouse.y >= b.top && mouse.y <= b.bottom;
      }
      v.p!.passo(agora / 1000, dt, m, perto, false, v.mov === 'leve'); agoraMesmo.push(v);
    }
    if (agoraMesmo.length) { const i = performance.now(); desenharQuadros(agoraMesmo.map(quadroDe)); leva = performance.now() - i; }
  } catch (e) { desligarPalco(e); return; }
  if (!vistas.size || !(falta || vivos)) { custo = pior = quadros = 0; return; }
  raf = requestAnimationFrame(quadro);
  // Mede o ritmo de verdade; se passar de 26 ms por quadro, tira cascas de pelo, depois desenha menos vezes. Sem placa de vídeo, todos descansam.
  if (falta) return;
  // O pior quadro não conta: pode ser só a máquina voltando de uma pausa.
  custo += real; pior = Math.max(pior, real); quadros++;
  if (quadros < 40 && custo - pior < 1600) return;
  const med = (custo - pior) / (quadros - 1); custo = pior = quadros = 0;
  if (med > 26) {
    if (med > 400 || (med > 160 && qual <= 0.45)) { cansado = true; repousar(); }
    else if (qual > 0.45) { qual = Math.max(0.45, qual - (med > 80 ? 0.55 : 0.2)); for (const v of vistas) v.p?.qualidade(qual); }
    else folga = Math.min(12, folga * 1.6);
  }
  else if (med < 19 && folga > 1) folga = Math.max(1, folga / 1.3);
}
function acordar() { if (!raf && vistas.size) { ultimo = performance.now(); raf = requestAnimationFrame(quadro); } }

/** Liga um <canvas> a um novelo. Devolve quem troca o humor e quem solta (ou null sem WebGL). */
export function montarPelucia(cv: HTMLCanvasElement, a: Avatar, tam: number, humor: HumorPelucia, quieto = false) {
  const g = cv.getContext('2d');
  if (!g || !abrirPalco()) return null;
  const px = Math.round(tam * Math.min(2, devicePixelRatio || 1)), agora = performance.now();
  if (cv.width !== px || cv.height !== px) cv.width = cv.height = px;
  const v: Vista = { cv, g, a, tam, px, mov: movimentoDe(tam, quieto), p: null, humor, visivel: true, feito: false, prox: agora + Math.random() * 60, ult: agora };
  vistas.add(v); io?.observe(cv);
  // Poucos: aparecem na hora. Muitos de uma vez: os primeiros na hora e o resto nos quadros seguintes.
  if (agora - rajadaEm > 60) { rajada = 0; rajadaEm = agora; }
  if (rajada < 45) { try { primeiro(v); } catch (e) { desligarPalco(e); return null; } const fim = performance.now(); rajada += fim - agora; rajadaEm = fim; }
  acordar();
  return {
    humor(h: HumorPelucia) {
      if (v.humor === h || !vistas.has(v)) return;
      v.humor = h;
      if (v.mov === 'parado' || imoveis()) v.feito = false; else v.p?.muda(h);
      acordar();
    },
    /** O mouse chegou: ele nota você, dá um pulinho e acena. */
    oi() { if (v.mov === 'parado' || imoveis()) return; v.p?.oi(v.mov === 'completo'); v.prox = 0; acordar(); },
    soltar() { vistas.delete(v); io?.unobserve(cv); v.p?.dispose(); v.p = null; if (!vistas.size) { cansado = false; medidos = 0; menor = Infinity; } },
  };
}
