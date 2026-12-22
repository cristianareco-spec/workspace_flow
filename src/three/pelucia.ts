/**
 * Pelúcia dos novelos: bichinhos de pelo em 3D, desenhados no próprio app (tudo em código: sem rede,
 * sem modelo 3D e sem imagem de fora). O pelo, os olhos de vidro e a luz são os mesmos do guarda dos planos
 * e moram em pelo.ts: por isso todos parecem da mesma família.
 *
 * O que muda de um para o outro vem do avatar: cor (três tons), comprimento e textura do pelo, forma do corpo,
 * bicho (orelhas, focinho ou bico), olhos, sobrancelha, bochecha, barriga e o objeto do ofício, que é dele:
 * o jeito de mexer também vem do objeto (espia pela lupa, bate no capacete, ajeita os óculos).
 *
 * Um único WebGL desenha todos os novelos da tela (o navegador só aguenta poucos contextos WebGL):
 * cada avatar é um <canvas> 2D que recebe a cópia do seu quadro. Fora da tela não desenha, e
 * com "menos movimento" ligado desenha um quadro só, parado.
 */
import * as THREE from 'three';
import { PELO_COR, type Avatar } from '../data/novelos';
import { MISTURA, V, afinar, amort, cair, elipse, estudio, fioBoca, lerp, luzes, malha, olhoDeVidro, pecasDoOlho, peludo, perto, semTapa, ss, texBochecha, texSombra, type Cores, type Pelagem, type Pente } from './pelo';

export type HumorPelucia = 'parado' | 'trabalhando' | 'feliz' | 'esperando' | 'triste' | 'dormindo';

/* ---------- Cores ---------- */
const CREME: Cores = [0xd6c3aa, 0xfbf3e6, 0xfffcf6];
const LARANJA: Cores = [0x9c3d02, 0xff8a14, 0xffb765];
const corPelo = (pelo: Avatar['pelo']) => new THREE.Color(PELO_COR[pelo].hex);
/** Três tons por cor: raiz bem mais escura, meio e ponta mais clara. É isso que dá fundo ao pelo. */
function tons(pelo: Avatar['pelo']): Cores {
  if (pelo === 'creme') return CREME;
  if (pelo === 'coral') return [0x8f1c08, 0xff4a26, 0xff8f6b];
  if (pelo === 'tinta') return [0x101015, 0x3d3b47, 0x8d8a99];
  const c = corPelo(pelo), h = { h: 0, s: 0, l: 0 }; c.getHSL(h);
  // Amarelo e laranja escurecem para o âmbar, não para o verde.
  const raiz = new THREE.Color().setHSL((h.h - (h.h > 0.05 && h.h < 0.2 ? 0.035 : 0) + 1) % 1, Math.min(1, h.s * 1.05), h.l * 0.52);
  return [raiz, c.clone().multiplyScalar(1.16), c.clone().lerp(new THREE.Color(0xffffff), 0.36)];
}
const TINTA = 0x17171b, CORAL = 0xff5a36;

/* ---------- Corpo ---------- */
const CHAO = -0.955;
const OLHOS = [V(-0.3, 0.46, 0.86).normalize(), V(0.3, 0.46, 0.86).normalize()];
const BOCHECHAS = [V(-0.55, 0.24, 0.8).normalize(), V(0.55, 0.24, 0.8).normalize()];
const BOCA = V(0, 0.2, 0.98).normalize(), R_OLHO = 0.225;
type Forma = Avatar['forma'];
/** Leva um ponto da esfera para a forma do corpo: gordinho, bochechas cheias, assentado no chão. */
function moldar(forma: Forma, d: THREE.Vector3, o = V()) {
  let { x, y, z } = d;
  if (forma === 'almofada') { const k = 0.93 / (x ** 4 + y ** 4 + z ** 4) ** 0.25; x *= k * 1.04; y *= k * 1.02; z *= k * 0.94; }
  else {
    const w = forma === 'pera' ? 1.07 - 0.32 * ss(y, -0.4, 0.7) - 0.03 * Math.exp(-(((y - 0.05) / 0.2) ** 2)) : forma === 'ovo' ? 0.97 - 0.2 * ss(y, -0.1, 0.95) : 1.05 - 0.06 * ss(y, 0, 1);
    x *= w; z *= w * 0.95; y *= forma === 'pera' ? 1.13 : forma === 'ovo' ? 1.2 : 1.02;
  }
  if (y < -0.72) y = -0.72 + (y + 0.72) * 0.6;
  o.set(x, y, z);
  const boch = 0.055 * (perto(d, BOCHECHAS[0], 0.32) + perto(d, BOCHECHAS[1], 0.32));
  const orbita = -0.05 * (perto(d, OLHOS[0], 0.2) + perto(d, OLHOS[1], 0.2));
  return o.addScaledVector(d, boch + orbita);
}
const COMP = { pelucia: [0.11, 0.15, 0.19], longo: [0.17, 0.225, 0.28], cacheado: [0.1, 0.135, 0.17] } as const;
/** Quanto detalhe cabe no tamanho: os grandes têm fio fino e muitas camadas; os pequenos, fio grosso e poucas. */
const nivelDe = (tam: number) => tam >= 150 ? { cascas: 48, segs: 100, rep: 1, dedos: true } : tam >= 100 ? { cascas: 38, segs: 80, rep: 0.8, dedos: true } : tam >= 70 ? { cascas: 24, segs: 56, rep: 0.62, dedos: false } : tam >= 50 ? { cascas: 18, segs: 44, rep: 0.5, dedos: false } : { cascas: 14, segs: 34, rep: 0.42, dedos: false };
type Nivel = ReturnType<typeof nivelDe>;

/* ---------- Formas compartilhadas ---------- */
/**
 * A mesma forma serve a todos os novelos iguais: doze Despachantes na tela usam um corpo só.
 * As que ninguém usa ficam guardadas até o limite, para o editor trocar de forma sem refazer tudo.
 */
const formas = new Map<string, { g: THREE.BufferGeometry; usos: number }>();
function forma(chave: string, fazer: () => THREE.BufferGeometry) {
  let f = formas.get(chave);
  if (!f) { f = { g: fazer(), usos: 0 }; formas.set(chave, f); }
  f.usos++; const eu = f;
  return { g: eu.g, dispose() { eu.usos--; if (formas.size > 60) for (const [k, x] of formas) if (!x.usos) { x.g.dispose(); formas.delete(k); if (formas.size <= 60) break; } } };
}
/** O que é igual em todo novelo: esfera, disco, olhos e materiais que não dependem da cor. Criado uma vez. */
function criarComum() {
  const lixo: { dispose(): void }[] = [];
  const guarda = <X extends { dispose(): void }>(x: X) => { lixo.push(x); return x; };
  return {
    bola: guarda(new THREE.SphereGeometry(1, 40, 30)), circ: guarda(new THREE.CircleGeometry(1, 40)), meia: guarda(new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2)), tubo: guarda(new THREE.CylinderGeometry(1, 1, 1, 28)),
    olho: pecasDoOlho(lixo),
    bochecha: guarda(new THREE.MeshBasicMaterial({ map: guarda(texBochecha()), ...MISTURA })), sombra: guarda(texSombra()),
    linha: guarda(new THREE.MeshStandardMaterial({ color: 0x2a0d0a, roughness: 0.85 })),
    fundoBoca: guarda(new THREE.MeshStandardMaterial({ color: 0x4a0f0a, roughness: 0.9 })), lingua: guarda(new THREE.MeshStandardMaterial({ color: 0xff8f86, roughness: 0.7 })),
    vinil: (cor: THREE.ColorRepresentation, aspero = 0.32) => new THREE.MeshPhysicalMaterial({ color: cor, roughness: aspero, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    dispose() { for (const l of lixo) l.dispose(); },
  };
}
type Comum = ReturnType<typeof criarComum>;
let comum: Comum | null = null;
/** Placa de cantos macios, com quina arredondada: crachá, laço da gravata. */
function placa(l: number, a: number, r: number, fundo: number) {
  const f = new THREE.Shape(); f.moveTo(-l + r, -a); f.lineTo(l - r, -a); f.quadraticCurveTo(l, -a, l, -a + r); f.lineTo(l, a - r); f.quadraticCurveTo(l, a, l - r, a); f.lineTo(-l + r, a); f.quadraticCurveTo(-l, a, -l, a - r); f.lineTo(-l, -a + r); f.quadraticCurveTo(-l, -a, -l + r, -a);
  return new THREE.ExtrudeGeometry(f, { depth: fundo, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 4, curveSegments: 10 });
}

/* ---------- Mãos e gestos ---------- */
/** Onde fica a mão em cada pose (lado direito; o esquerdo espelha). */
const MAOS = {
  repouso: V(0.6, -0.52, 1.0), digita: V(0.34, -0.42, 1.14), festa: V(1.12, 0.62, 0.42), acena: V(1.14, 0.42, 0.5), triste: V(0.7, -0.66, 0.84),
  cracha: V(0.3, -0.4, 1.2), gravata: V(0.2, -0.2, 1.16), oculos: V(0.8, 0.3, 0.86), capacete: V(0.72, 0.86, 0.62), fone: V(0.98, 0.16, 0.36), bone: V(0.36, 0.84, 1.04), lupa: V(0.76, -0.34, 1.06), espia: V(0.52, 0.06, 1.3), nenhum: V(0.4, -0.1, 1.14),
};
const BAIXO = V(0, -1, 0), CIMA = V(0, 1, 0);
const DURA = 2.2;
/** Um gesto por vez no app inteiro: nunca dois novelos mexendo juntos. */
let vezDe: Pelucia | null = null;

/** Um novelo montado: corpo de pelo, rosto, bicho e objeto. */
export class Pelucia {
  cena = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(22, 1, 0.1, 40);
  humor: HumorPelucia = 'parado';
  a: Avatar;
  /** Faz gestos com o objeto (só nos tamanhos grandes; nos pequenos, respira, pisca e olha). */
  gestos: boolean;
  proxPisca = 1 + Math.random() * 4;
  private corpo = new THREE.Group(); private dentro = new THREE.Group();
  private pelos: Pelagem[] = []; private tapa = semTapa(); private tons: Cores; private comp: number; private nivel: Nivel;
  private olhos: { raiz: THREE.Group; mira: THREE.Group; pup: THREE.Mesh; cima: THREE.Group; baixo: THREE.Group; sobr?: THREE.Group; lado: number }[] = [];
  private bracos: { g: THREE.Group; ombro: THREE.Vector3; mao: THREE.Vector3; lado: number }[] = []; private pes: THREE.Group[] = [];
  private boca: THREE.Mesh; private bocaAberta = new THREE.Group(); private bocaRaiz = new THREE.Group(); private sorriso = 0.7; private bicoBaixo?: THREE.Group;
  private orelhas: THREE.Object3D[] = [];
  private objeto?: THREE.Object3D; private objBase = V(); private objGiro = new THREE.Euler();
  private sombra: THREE.Mesh; private base: number; private ombroY: number; private ombroX: number;
  private lixo: { dispose(): void }[] = [];
  private C: Comum;
  // Cada novelo tem o seu ritmo.
  private semente = Math.random() * 100;
  private alvo = new THREE.Vector2(); private olhar = new THREE.Vector2(); private cabeca = new THREE.Vector2(); private passeio = 0; private passeioAlvo = new THREE.Vector2();
  private piscaT = 1; private piscadela = 6 + Math.random() * 6; private abre = 0.9; private amassa = 0; private amassaV = 0; private vento = V(); private ventoV = V(); private rotAnt = 0; private yAnt = 0; private inclina = 0;
  private festaT = 9; private festa = 0; private acenoT = 9; private aceno = 0; private gestoEm = 3 + Math.random() * 7; private gestoT = 9; private gesto = 0; private baixa = 0;

  constructor(a: Avatar, tam: number, env: THREE.Texture) {
    this.a = a; const C: Comum = this.C = (comum ??= criarComum()), N = this.nivel = nivelDe(tam); this.gestos = tam >= 70;
    const T = this.tons = tons(a.pelo), comp = this.comp = COMP[a.textura][a.comprimento - 1], cacho = a.textura === 'cacheado', longo = a.textura === 'longo';
    const cena = this.cena; luzes(cena, env);
    this.cam.position.set(0, 0.5, 8.4); this.cam.lookAt(0, 0.12, 0.2);
    this.base = CHAO - moldar(a.forma, V(0, -1, 0)).y;

    this.sombra = new THREE.Mesh(C.circ, this.guarda(new THREE.MeshBasicMaterial({ map: C.sombra, ...MISTURA })));
    this.sombra.rotation.x = -Math.PI / 2; this.sombra.position.set(0, CHAO - 0.03, 0.35); cena.add(this.sombra);

    /* corpo */
    cena.add(this.corpo); this.corpo.position.y = CHAO; const dentro = this.dentro; dentro.position.y = -CHAO; this.corpo.add(dentro);
    const chapeu = a.acessorio === 'capacete' || a.acessorio === 'bone', aba = this.aba();
    const corpoG = this.pega(`corpo|${a.forma}|${a.textura}|${chapeu}|${N.segs}`, () => {
      const centro = V(0, 0.36, 0.93).normalize(), p = V();
      const curto = (d: THREE.Vector3) => {
        const o = Math.max(perto(d, OLHOS[0], 0.21), perto(d, OLHOS[1], 0.21)), focinho = (longo ? 0.6 : 0.45) * perto(d, BOCA, 0.3), topo = (longo ? 0.4 : 0.12) * ss(d.y, 0.7, 1);
        // Pelo longo cai do rosto para baixo: na testa ele é mais curto, senão tampa os olhos.
        const testa = longo ? 0.45 * ss(d.y, 0.3, 0.6) * ss(d.z, 0.2, 0.7) : 0;
        const sobChapeu = chapeu ? 1 - 0.9 * ss(moldar(a.forma, d, p).y + this.base, aba - 0.1, aba + 0.05) : 1;
        return Math.max(0.1, (1 - 0.86 * Math.min(1, o * 1.15)) * (1 - focinho) * (1 - topo) * (1 - testa) * sobChapeu);
      };
      const pente: Pente = (d, _n, o) => {
        // Sai do rosto para fora, cai com o peso e tem redemoinhos leves. No alto da cabeça assenta para trás.
        o.copy(d).sub(centro).normalize().multiplyScalar((longo ? 0.4 : 0.55) * ss(d.z, -0.3, 0.6));
        o.y -= (longo ? 1.15 : 0.62) * (1 - ss(d.y, 0.55, 0.95)); o.z -= 0.6 * ss(d.y, 0.6, 1);
        o.x += 0.22 * Math.sin(d.y * 9 + d.z * 4); o.y += 0.14 * Math.sin(d.x * 8 + 1.3); o.z += 0.16 * Math.sin(d.x * 6 - d.y * 5);
        if (cacho) o.multiplyScalar(0.35);
      };
      return malha((d, o) => { moldar(a.forma, d, o); o.y += this.base; return o; }, N.segs, curto, pente);
    });
    dentro.add(this.pelagem(corpoG, comp, N.cascas, 1, longo ? 1.5 : cacho ? 1.7 : 1, { corpo: true, clara: a.barriga ? CREME : undefined }));

    /* braços e pés: encurtam junto com o corpo mais estreito */
    const lado = this.sup(V(1, -0.05, 0.35)); this.ombroX = Math.min(0.8, Math.hypot(lado.x) * 0.84); this.ombroY = a.forma === 'almofada' ? -0.02 : -0.08;
    const compP = Math.min(0.15, comp * 0.7), Np = Math.round(N.cascas * 0.6), segs = Math.round(N.segs * 0.45);
    const gb = this.pega(`braco|${segs}`, () => malha((d, o) => { const r = lerp(0.178, 0.15, d.y * 0.5 + 0.5); return o.set(d.x * r, d.y * 0.42 - 0.36, d.z * r); }, segs, () => 1, cair));
    const corPe = a.bicho === 'pato' ? LARANJA : T;
    for (const l of [-1, 1]) {
      const g = new THREE.Group(); g.add(this.pelagem(gb, compP, Np, 0.42, 0.7)); cena.add(g);
      this.bracos.push({ g, ombro: V(l * this.ombroX, this.ombroY, 0.42), mao: MAOS.repouso.clone().multiply(V(l, 1, 1)), lado: l });
    }
    const gp = this.pega(`pe|${segs}`, () => malha(elipse(0.235, 0.265, 0.25), segs, (d) => 1 - 0.75 * ss(d.z, 0.55, 0.85), (_d, _n, o) => { o.set(0, -0.3, -0.5); }));
    const ga = this.pega(`palma|${N.dedos}`, () => malha(elipse(0.145, 0.17, 0.05), N.dedos ? 32 : 18, () => 1, cair)), gd = this.pega('dedo', () => malha(elipse(0.045, 0.05, 0.03), 18, () => 1, cair));
    const palma = this.palma(corPe), largPe = Math.min(0.72, this.sup(V(1, -0.75, 0.4)).x * 0.82 + 0.12);
    for (const l of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(l * largPe, CHAO + 0.235, 0.8); g.rotation.set(-0.16, l * 0.3, l * -0.2);
      g.add(this.pelagem(gp, Math.min(0.12, compP), Np, 0.36, 0.7, { cores: corPe }));
      const s = this.pelagem(ga, 0.03, N.dedos ? 10 : 6, 0.3, 0.2, { cores: palma, liso: true }); s.position.set(0, -0.035, 0.235); g.add(s);
      if (N.dedos) for (const x of [-1, 0, 1]) { const b = this.pelagem(gd, 0.022, 7, 0.14, 0.2, { cores: palma, liso: true }); b.position.set(x * 0.092, 0.168 - Math.abs(x) * 0.03, 0.205); g.add(b); }
      cena.add(g); this.pes.push(g);
    }

    /* olhos de vidro, com pálpebra do mesmo pelo */
    const raio = R_OLHO * (a.olhos === 'brilho' ? 1.08 : 1);
    const sobCor: Cores = a.pelo === 'tinta' ? [0x6d6a76, 0xb7b3bf, 0xe2dfe8] : T.map((c, i) => new THREE.Color(c).multiplyScalar([0.5, 0.42, 0.62][i])) as Cores;
    for (const [i, d] of OLHOS.entries()) {
      const l = i ? 1 : -1, o = olhoDeVidro(C.olho, C.bola, this.sup(d), d, raio);
      if (a.olhos === 'brilho') { o.ir.scale.set(1.16, 1.16, 1.02); o.l1.scale.multiplyScalar(1.35); o.l2.scale.multiplyScalar(1.7); }
      const palpebra = () => { const g = new THREE.Group(); g.add(this.pelagem(C.olho.palpG, 0.16, N.dedos ? 12 : 7, 0.3, 0.4, { ordem: 3 })); g.scale.setScalar(1.05); o.raiz.add(g); return g; };
      const cima = palpebra(), baixo = palpebra(); let sobr: THREE.Group | undefined;
      if (a.sobrancelha !== 'nenhuma') {
        const grossa = a.sobrancelha === 'grossa';
        const gs = this.pega(`sobr|${l}|${grossa}`, () => malha(elipse(grossa ? 0.62 : 0.5, grossa ? 0.17 : 0.11, 0.12), 24, (q) => 0.4 + 0.6 * Math.abs(q.y), (_d, _n, v) => { v.set(l * 0.9, 0.2, 0); }));
        sobr = new THREE.Group(); sobr.add(this.pelagem(gs, 0.2, N.dedos ? 14 : 7, 0.28, 0.5, { cores: sobCor, liso: true })); o.raiz.add(sobr);
      }
      dentro.add(o.raiz); this.olhos.push({ raiz: o.raiz, mira: o.mira, pup: o.pup, cima, baixo, sobr, lado: l });
    }
    if (a.bochecha) for (const d of BOCHECHAS) { const m = new THREE.Mesh(C.circ, C.bochecha); m.position.copy(this.sup(d)).addScaledVector(d, comp * 0.85 + 0.02); m.lookAt(m.position.clone().add(d)); m.scale.set(0.2, 0.15, 1); m.renderOrder = 5; dentro.add(m); }

    /* boca bordada */
    const boca = this.bocaRaiz; boca.position.copy(this.sup(BOCA)).addScaledVector(BOCA, comp * 0.42 + 0.02); boca.lookAt(boca.position.clone().add(V(0, 0.08, 1))); dentro.add(boca);
    this.boca = new THREE.Mesh(fioBoca(0.7), a.pelo === 'tinta' ? this.guarda(new THREE.MeshStandardMaterial({ color: 0xc9c5d0, roughness: 0.85 })) : C.linha); this.boca.renderOrder = 6; boca.add(this.boca);
    const fundo = new THREE.Mesh(C.bola, C.fundoBoca); fundo.scale.set(0.105, 0.085, 0.022); const lingua = new THREE.Mesh(C.bola, C.lingua); lingua.scale.set(0.062, 0.042, 0.018); lingua.position.set(0, -0.036, 0.014);
    this.bocaAberta.add(fundo, lingua); boca.add(this.bocaAberta);

    this.bicho(); this.acessorio();
  }

  private guarda<X extends { dispose(): void }>(x: X) { this.lixo.push(x); return x; }
  private pega(chave: string, f: () => THREE.BufferGeometry) { return this.guarda(forma(chave, f)).g; }
  /** Ponto na superfície do corpo, na direção dada. */
  private sup(d: THREE.Vector3) { const o = moldar(this.a.forma, d.clone().normalize()); o.y += this.base; return o; }
  /** Ponto da frente do corpo em (x, y), já por cima do pelo: onde um objeto encosta. */
  private frente(x: number, y: number, folga = 0.8) {
    const d = V(x, y, 0.9).normalize(); let p = this.sup(d);
    for (let i = 0; i < 9; i++) { d.x += (x - p.x) * 0.8; d.y += (y - p.y) * 0.8; d.z = Math.max(0.2, d.z); d.normalize(); p = this.sup(d); }
    return p.setZ(p.z + this.comp * folga);
  }
  /** Altura em que o chapéu apoia: logo acima das sobrancelhas. */
  private aba() { return this.sup(V(0, 0.8, 0.6)).y - 0.02; }
  private palma(c: Cores): Cores { const [, m] = c.map((x) => new THREE.Color(x)), b = new THREE.Color(0xfff1e6); if (c === CREME) return [0xc98d7c, 0xf3c3b2, 0xffe0d4]; return [m.clone().lerp(b, 0.35).multiplyScalar(0.86), m.clone().lerp(b, 0.62), m.clone().lerp(b, 0.8)]; }
  private pelagem(g: THREE.BufferGeometry, comp: number, cascas: number, rep: number, mecha: number, o: { corpo?: boolean; clara?: Cores; cores?: Cores; liso?: boolean; ordem?: number } = {}) {
    const { grupo, pelo } = peludo(this.lixo, g, { comp, cascas, rep: rep * this.nivel.rep, mecha, cores: o.cores ?? this.tons, ordem: o.ordem ?? (o.corpo ? 1 : 3), cacho: !o.liso && this.a.textura === 'cacheado', clara: o.clara, ...(o.corpo ? { vento: this.vento, tapa: this.tapa } : {}) });
    this.pelos.push(pelo); return grupo;
  }

  /** O que faz de um novelo um urso, um gato ou um pato. Desenhos nossos, sem copiar personagem de ninguém. */
  private bicho() {
    const { a, C, dentro, nivel: N } = this, segs = Math.round(N.segs * 0.4), Np = Math.round(N.cascas * 0.55), chapeu = a.acessorio === 'capacete' || a.acessorio === 'bone';
    const curtinho = Math.min(0.09, this.comp * 0.5), claro = this.palma(this.tons);
    if (a.bicho === 'urso' || a.bicho === 'gato') {
      const gato = a.bicho === 'gato';
      // Com chapéu, a orelha sai pelo lado dele.
      const dir = chapeu ? V(0.84, 0.56, 0.02) : gato ? V(0.6, 0.8, 0.12) : V(0.66, 0.74, 0.02);
      const cone = (l: number, h: number, f: number) => (d: THREE.Vector3, o: THREE.Vector3) => { const k = d.y * 0.5 + 0.5, r = Math.sin(Math.PI * (k * 0.8 + 0.2)) ** 0.85 * (1 - 0.3 * k), m = Math.max(1e-3, Math.hypot(d.x, d.z)); return o.set((d.x / m) * r * l * Math.min(1, m * 8), k * h - 0.12, (d.z / m) * r * f * Math.min(1, m * 8)); };
      const go = gato ? this.pega(`orelhaG|${segs}`, () => malha(cone(0.29, 0.6, 0.13), segs, () => 0.8, (_d, _n, o) => { o.set(0, 0.7, 0); })) : this.pega(`orelhaU|${segs}`, () => malha(elipse(0.27, 0.27, 0.14), segs, () => 1, (_d, _n, o) => { o.set(0, 0.1, -0.4); }));
      const gi = gato ? this.pega('orelhaGi', () => malha(cone(0.17, 0.42, 0.05), 20, () => 0.6, (_d, _n, o) => { o.set(0, 0.7, 0); })) : this.pega('orelhaUi', () => malha(elipse(0.165, 0.165, 0.06), 20, () => 1, cair));
      for (const l of [-1, 1]) {
        const g = new THREE.Group(), d = dir.clone().multiply(V(l, 1, 1)).normalize(); g.position.copy(this.sup(d)).addScaledVector(d, gato ? -0.05 : 0.08);
        g.rotation.set(gato ? 0.1 : 0, l * 0.18, -l * (chapeu ? 0.7 : gato ? 0.34 : 0.3));
        const fora = new THREE.Group(); fora.add(this.pelagem(go, curtinho, Np, 0.4, 0.6)); g.add(fora);
        const dentroO = this.pelagem(gi, 0.03, 7, 0.25, 0.2, { cores: gato ? [0xb55e62, 0xf7a7a5, 0xffd3cd] : claro, liso: true }); dentroO.position.set(0, gato ? 0.02 : -0.02, gato ? 0.12 : 0.12); g.add(dentroO);
        dentro.add(g); this.orelhas.push(g);
      }
      if (gato) {
        const f = new THREE.Mesh(C.bola, this.guarda(C.vinil(0xf28f94, 0.45))), p = this.frente(0, this.bocaRaiz.position.y + 0.085, 0.4); f.scale.set(0.055, 0.036, 0.035); f.position.copy(p); f.renderOrder = 6; dentro.add(f);
      } else {
        // Focinho claro, com nariz de vinil e a boca em cima dele.
        const g = new THREE.Group(), p = this.sup(V(0, 0.24, 0.97)); g.position.set(0, p.y, p.z - 0.01); dentro.add(g);
        g.add(this.pelagem(this.pega(`focinho|${segs}`, () => malha(elipse(0.235, 0.17, 0.14), segs, () => 1, (_d, _n, o) => { o.set(0, -0.3, 0); })), 0.05, Np, 0.36, 0.4, { cores: claro }));
        const n = new THREE.Mesh(C.bola, this.guarda(C.vinil(TINTA, 0.25))); n.scale.set(0.078, 0.054, 0.05); n.position.set(0, 0.085, 0.165); n.renderOrder = 6; g.add(n);
        this.bocaRaiz.position.set(0, p.y - 0.045, p.z + 0.192); this.bocaRaiz.rotation.set(0.12, 0, 0); this.bocaRaiz.scale.setScalar(0.85);
      }
    } else if (a.bicho === 'pato') {
      const g = new THREE.Group(), p = this.sup(V(0, 0.24, 0.97)); g.position.set(0, p.y, p.z - 0.02); dentro.add(g);
      const bico = (l: number, h: number, f: number, k: string) => this.pega(`bico${k}|${segs}`, () => malha((d, o) => o.set(d.x * l * (1 - 0.1 * d.z), d.y * h, d.z * f), segs, () => 1, (_d, _n, o) => { o.set(0, 0, 0.6); }));
      const cima = this.pelagem(bico(0.25, 0.085, 0.27, 'C'), 0.022, 9, 0.36, 0.3, { cores: LARANJA, liso: true }); cima.position.set(0, 0.035, 0.1); cima.rotation.x = 0.1;
      const baixo = new THREE.Group(), b = this.pelagem(bico(0.19, 0.055, 0.2, 'B'), 0.02, 7, 0.3, 0.3, { cores: LARANJA, liso: true }); b.position.set(0, -0.045, 0.1); baixo.add(b);
      g.add(baixo, cima); this.bicoBaixo = baixo; this.bocaRaiz.visible = false;
    }
  }

  /** O objeto do ofício. Quem manda é o acessório: se a pessoa trocar no editor, vale a escolha dela. */
  private acessorio() {
    const { a, C, dentro, comp } = this;
    const peca = (g: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], esc: [number, number, number] = [1, 1, 1], pai: THREE.Object3D = dentro) => { const x = new THREE.Mesh(g, m); x.position.set(...pos); x.scale.set(...esc); x.renderOrder = 6; pai.add(x); return x; };
    const mat = (cor: THREE.ColorRepresentation, aspero?: number) => this.guarda(C.vinil(cor, aspero));
    /** Fita que dá a volta no corpo, por cima do pelo. */
    const fita = (atras: number, frente: number, r: number, m: THREE.Material) => {
      const pts = Array.from({ length: 36 }, (_, i) => { const t = (i / 36) * Math.PI * 2, c = Math.cos(t), d = V(Math.sin(t), lerp(atras, frente, (0.5 + 0.5 * c) ** 1.6), c).normalize(); return this.sup(d).addScaledVector(V(d.x, 0, d.z).normalize(), comp * lerp(0.02, 0.62, ss(c, 0.1, 0.75))); });
      return peca(this.guarda(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 90, r, 8, true)), m, [0, 0, 0]);
    };
    const prende = (o: THREE.Object3D) => { this.objeto = o; this.objBase.copy(o.position); this.objGiro.copy(o.rotation); };
    const topo = this.sup(V(0, 1, 0)).y;
    switch (a.acessorio) {
      case 'oculos': {
        // Armação escura some no pelo escuro: ali ela é clara.
        const m = mat(a.pelo === 'tinta' ? 0xf1e7d8 : TINTA, 0.25), g = new THREE.Group(); g.position.z = 0.045 + Math.max(0, comp - 0.13) * 0.4; dentro.add(g);
        const vidro = this.guarda(new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.02, clearcoat: 1, depthWrite: false }));
        const aro = this.guarda(new THREE.TorusGeometry(1.26, 0.115, 12, 48));
        for (const o of this.olhos) {
          const l = new THREE.Group(); l.position.copy(o.raiz.position); l.quaternion.copy(o.raiz.quaternion); l.scale.copy(o.raiz.scale); g.add(l);
          peca(aro, m, [0, 0, 0.82], [1, 0.96, 1], l); const v = peca(C.circ, vidro, [0, 0, 0.84], [1.22, 1.17, 1], l); v.renderOrder = 7;
        }
        const [e, d] = this.olhos.map((o) => o.raiz.position), z = Math.max(e.z, d.z) + 0.2;
        const curva = (p: THREE.Vector3[]) => this.guarda(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 20, 0.026, 8));
        const xi = d.x - R_OLHO * 1.24; if (xi > 0.012) peca(curva([V(-xi - 0.02, e.y + 0.05, z), V(0, e.y + 0.085, z + 0.02), V(xi + 0.02, e.y + 0.05, z)]), m, [0, 0, 0], [1, 1, 1], g);
        for (const l of [-1, 1]) { const f = this.sup(V(l * 0.95, 0.42, 0.25)); peca(curva([V(l * (d.x + R_OLHO * 1.24), d.y + 0.03, z - 0.1), V(l * lerp(d.x + R_OLHO * 1.24, f.x, 0.75), d.y + 0.05, z - 0.26), V(l * f.x * 0.96, d.y + 0.03, 0.12)]), m, [0, 0, 0], [1, 1, 1], g); }
        prende(g); break;
      }
      case 'capacete': case 'bone': {
        const y = this.aba(), bone = a.acessorio === 'bone', g = new THREE.Group(); g.position.set(0, y + (bone ? 0.05 : 0), -0.02); g.rotation.set(-0.09, bone ? 0.62 : 0, bone ? 0.06 : 0); dentro.add(g);
        // Largura do corpo nessa altura, com folga para o pelo baixinho.
        let r = 0; for (let i = 0; i < 40; i++) { const p = this.sup(V(1, i / 20, 0)); if (Math.abs(p.y - y) < 0.09) r = Math.max(r, p.x); }
        r = Math.max(0.5, r) + 0.07; const h = Math.max(bone ? 0.46 : 0.5, topo - y + 0.15), m = mat(bone ? CORAL : 0xffc21a, bone ? 0.75 : 0.26);
        if (bone) m.clearcoat = 0;
        peca(C.meia, m, [0, 0, 0], [r, h, r * 0.98], g);
        if (bone) {
          const visor = this.guarda(new THREE.CylinderGeometry(1, 1, 0.05, 48, 1, false)); const aba2 = mat(0xc93a1c, 0.7); aba2.clearcoat = 0; peca(visor, aba2, [0, -0.05, r * 1.02], [r * 0.72, 1, r * 0.86], g).rotation.x = 0.3;
          peca(C.bola, m, [0, h, 0], [0.07, 0.045, 0.07], g);
        } else {
          peca(this.guarda(new THREE.TorusGeometry(1, 0.055, 12, 56)), m, [0, 0.01, 0.03], [r * 1.04, r * 1.08, 0.8], g).rotation.x = Math.PI / 2;
          const pala = this.guarda(new THREE.CylinderGeometry(1, 1, 0.045, 48)); peca(pala, m, [0, 0.0, r * 0.4], [r * 0.86, 1, r * 0.86], g).rotation.x = 0.1;
          for (const x of [-0.24, 0, 0.24]) { const k = Math.sqrt(1 - x * x); const arco = this.guarda(new THREE.TorusGeometry(1, 0.05, 8, 40, Math.PI)); const t = peca(arco, m, [x * r, 0, 0], [r * k * 1.0, h * k * 1.01, 1], g); t.rotation.y = Math.PI / 2; }
        }
        prende(g); break;
      }
      case 'gravata': {
        const m = mat(0x2a56d8, 0.6); m.clearcoat = 0.15; fita(0.42, -0.2, 0.034, m);
        const g = new THREE.Group(), y = this.sup(V(0, -0.2, 0.98)).y, no = this.frente(0, y); g.position.copy(no); dentro.add(g);
        const n = peca(this.guarda(placa(0.075, 0.06, 0.035, 0.05)), m, [0, 0, 0.0], [1, 1, 1], g); n.rotation.x = -0.1;
        // A gravata acompanha a barriga.
        const lam = this.guarda(new THREE.BoxGeometry(2, 1, 0.035, 8, 22, 1)), p = lam.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const k = 0.5 - p.getY(i), x = p.getX(i), l = k < 0.76 ? lerp(0.05, 0.135, k / 0.76) : lerp(0.135, 0.004, (k - 0.76) / 0.24), yy = -k * 0.54, q = this.frente(x * l, no.y - 0.05 + yy, 0.95);
          p.setXYZ(i, x * l, yy, q.z - no.z + p.getZ(i));
        }
        lam.computeVertexNormals();
        peca(lam, m, [0, -0.05, 0], [1, 1, 1], g); prende(g); break;
      }
      case 'cracha': {
        const cor = mat(CORAL, 0.5), papel = mat(0xfdfbf7, 0.4), tinta = mat(TINTA, 0.5); fita(0.5, -0.36, 0.026, cor);
        const g = new THREE.Group(), p = this.frente(0, this.sup(V(0, -0.4, 0.92)).y - 0.12, 1); g.position.copy(p); g.rotation.x = -0.12; dentro.add(g);
        peca(this.guarda(placa(0.17, 0.215, 0.05, 0.03)), papel, [0, 0, 0], [1, 1, 1], g);
        peca(this.guarda(placa(0.165, 0.05, 0.03, 0.012)), cor, [0, 0.155, 0.032], [1, 1, 1], g);
        peca(C.bola, tinta, [0, 0.03, 0.05], [0.055, 0.055, 0.012], g); for (const [yy, l] of [[-0.075, 0.1], [-0.135, 0.065]]) peca(C.bola, tinta, [0, yy, 0.05], [l, 0.016, 0.01], g);
        prende(g); break;
      }
      case 'fone': {
        const m = mat(TINTA, 0.3), cor = mat(CORAL, 0.5), g = new THREE.Group(); dentro.add(g);
        const pts = Array.from({ length: 15 }, (_, i) => { const t = lerp(0.3, Math.PI - 0.3, i / 14), d = V(Math.cos(t), Math.sin(t), 0.02); return this.sup(d).addScaledVector(d.normalize(), comp * 0.5 + 0.035); });
        peca(this.guarda(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.05, 12)), m, [0, 0, 0], [1, 1, 1], g);
        for (const l of [-1, 1]) {
          const p = pts[l > 0 ? 0 : 14], c = new THREE.Group(); c.position.set(p.x - l * 0.01, p.y - 0.1, 0.05); c.rotation.z = l * 0.12; g.add(c);
          const concha = peca(C.tubo, m, [l * 0.03, 0, 0], [0.2, 0.1, 0.2], c); concha.rotation.z = Math.PI / 2; const alm = peca(C.bola, cor, [l * 0.085, 0, 0], [0.05, 0.165, 0.165], c); alm.renderOrder = 6;
          peca(C.bola, m, [-l * 0.04, 0, 0], [0.09, 0.22, 0.22], c);
        }
        prende(g); break;
      }
      case 'lupa': {
        // Fica na mão direita: quem posiciona é o passo.
        const ouro = this.guarda(new THREE.MeshPhysicalMaterial({ color: 0xf2b632, roughness: 0.22, metalness: 0.75, clearcoat: 0.6 })), cabo = mat(TINTA, 0.35), g = new THREE.Group(); this.cena.add(g);
        const vidro = this.guarda(new THREE.MeshPhysicalMaterial({ color: 0xe6f3ff, transparent: true, opacity: 0.2, roughness: 0.03, clearcoat: 1, depthWrite: false }));
        peca(this.guarda(new THREE.TorusGeometry(0.23, 0.036, 14, 48)), ouro, [0, 0.44, 0], [1, 1, 1], g); const v = peca(C.circ, vidro, [0, 0.44, 0], [0.22, 0.22, 1], g); v.renderOrder = 8;
        peca(C.tubo, cabo, [0, 0.04, 0], [0.042, 0.34, 0.042], g); peca(C.tubo, ouro, [0, 0.2, 0], [0.034, 0.06, 0.034], g); peca(C.bola, cabo, [0, -0.13, 0], [0.045, 0.045, 0.045], g);
        this.objeto = g; break;
      }
    }
  }

  qualidade(k: number) { afinar(this.pelos, k); }
  mudaHumor(h: HumorPelucia) { if (h === this.humor) return; this.humor = h; if (h === 'feliz') { this.festaT = 0; this.amassaV = -1.6; } if (h === 'triste') this.amassaV = -1.4; }
  /** O mouse chegou: ele nota você, dá um pulinho e acena. */
  oi() { this.acenoT = 0; this.amassaV = 2.2; }
  festaDeNovo() { this.festaT = 0; }
  /** Faz o gesto do objeto agora (testes e prints). */
  gesticula() { this.gestoT = 0; }
  /** Saiu da tela no meio do gesto: passa a vez, senão ninguém mais faz gesto. */
  passaVez() { if (vezDe === this) { vezDe = null; this.gestoT = 9; } }
  /** Pose final do humor, para miniatura e para quem pede menos movimento. */
  pousa() { this.festaT = this.acenoT = this.gestoT = 9; this.proxPisca = 9; for (let i = 0; i < 24; i++) this.passo(0.4, 0.06, V2ZERO, false, true); }

  /** Avança a animação: t em segundos, dt do quadro, mouse (-1..1) e se o mouse está em cima. */
  passo(t0: number, dt: number, mouse: THREE.Vector2 | null, emCima: boolean, quieto = false) {
    const t = t0 + this.semente, h = this.humor, a = this.a, dm = Math.min(dt, 0.04);
    this.festaT += dt; this.acenoT += dt; this.gestoT += dt;
    const pula = this.festaT < 1.5;
    this.festa = amort(this.festa, pula ? 1 : 0, dt, 11); this.aceno = amort(this.aceno, this.acenoT < 1.5 && !pula ? 1 : 0, dt, 12); this.baixa = amort(this.baixa, h === 'triste' ? 1 : h === 'dormindo' ? 0.7 : 0, dt, 5);

    /* gesto do objeto: um novelo por vez, no ritmo de cada um */
    if (!quieto && this.gestos) {
      this.gestoEm -= dt;
      if (this.gestoEm <= 0) {
        if (h === 'parado' && !vezDe) { vezDe = this; this.gestoT = 0; this.gestoEm = 7 + Math.random() * 8; } else this.gestoEm = 1 + Math.random() * 3;
      }
      if (vezDe === this && (this.gestoT > DURA || h !== 'parado')) { vezDe = null; if (h !== 'parado') this.gestoT = 9; }
    }
    const gk = this.gestoT < DURA ? Math.min(1, Math.sin((this.gestoT / DURA) * Math.PI) * 1.9) : 0;
    this.gesto = amort(this.gesto, gk, dt, 14); const G = this.gesto, gt = this.gestoT;

    /* para onde olha: os olhos chegam primeiro, a cabeça vai atrás */
    this.passeio -= dt;
    if (this.passeio <= 0) { this.passeio = 0.9 + Math.random() * 2.6; this.passeioAlvo.set((Math.random() - 0.5) * 1.3, (Math.random() - 0.4) * 0.7); }
    if (quieto) this.alvo.set(0, 0); else this.alvo.copy(mouse ?? this.passeioAlvo);
    if (h === 'trabalhando' && !emCima) this.alvo.set(quieto ? 0 : Math.sin(t * 1.7) * 0.35, -0.85);
    if (h === 'esperando' && !mouse) this.alvo.set(0, 0.06);
    if (h === 'triste') this.alvo.set(this.alvo.x * 0.25, -0.75);
    if (h === 'dormindo') this.alvo.set(0, -0.6);
    if (G > 0.2) { if (a.acessorio === 'cracha' || a.acessorio === 'gravata') this.alvo.set(0.05, -1); else if (a.acessorio === 'lupa' && mouse === null) this.alvo.set(0.35, 0); else if (a.acessorio === 'capacete' || a.acessorio === 'bone') this.alvo.set(0.5, 0.75); }
    this.olhar.set(amort(this.olhar.x, this.alvo.x, dt, 16), amort(this.olhar.y, this.alvo.y, dt, 16));
    this.cabeca.set(amort(this.cabeca.x, this.alvo.x, dt, 4.5), amort(this.cabeca.y, this.alvo.y, dt, 4.5));

    /* corpo: respira, amassa como espuma e volta */
    this.amassaV += (-this.amassa * 170 - this.amassaV * 9) * dm; this.amassa += this.amassaV * dm;
    const resp = quieto ? 0 : h === 'dormindo' ? Math.sin(t * 1.25) * 2.4 : Math.sin(t * (h === 'triste' ? 1.1 : 1.9)), salto = pula && !quieto ? Math.abs(Math.sin(this.festaT * Math.PI * 1.34)) * this.festa * (this.festaT < 0.75 ? 1 : 0.35) : 0;
    const digita = h === 'trabalhando' && !quieto ? Math.sin(t * 9) : 0;
    const danca = a.acessorio === 'fone' ? G * Math.sin(gt * 5.7) : 0;
    const y = salto * 0.22, sy = 1 + resp * 0.014 + this.amassa * 0.5 + (salto - 0.35) * 0.09 * this.festa - this.baixa * 0.055 + Math.abs(digita) * 0.006, sx = 1 + (1 - sy) * 0.6;
    this.corpo.position.y = CHAO + y; this.corpo.scale.set(sx, sy, sx);
    // Curioso, sem objeto: inclina a cabeça e chega mais perto. Esperando: cabeça de lado, olhando para você.
    this.inclina = amort(this.inclina, h === 'esperando' ? -0.11 : a.acessorio === 'nenhum' ? -0.13 * G : danca * 0.09, dt, 7);
    const ry = this.cabeca.x * 0.24;
    this.corpo.rotation.set(-this.cabeca.y * 0.075 + this.baixa * 0.05 + (a.acessorio === 'nenhum' ? G * 0.07 : 0), ry, (quieto ? 0 : Math.sin(t * 0.8) * 0.018) - this.cabeca.x * 0.035 + this.inclina);
    if (dt > 0) { const ax = -(ry - this.rotAnt) / dt * 0.16 - danca * 0.1, ay = -(y - this.yAnt) / dt * 0.16; this.rotAnt = ry; this.yAnt = y; this.ventoV.x += ((ax - this.vento.x) * 90 - this.ventoV.x * 9) * dm; this.ventoV.y += ((ay - this.vento.y) * 90 - this.ventoV.y * 9) * dm; this.vento.addScaledVector(this.ventoV, dm).clampScalar(-0.5, 0.5); }

    /* rosto */
    this.proxPisca -= dt; this.piscaT += dt; this.piscadela -= dt;
    if (this.proxPisca <= 0) { this.piscaT = 0; this.proxPisca = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3.6; }
    if (this.piscadela < -0.5) this.piscadela = 6 + Math.random() * 7;
    const sono = a.olhos === 'sono' ? 0.24 : 0, riso = Math.max(this.festa, h === 'feliz' ? 0.75 : 0);
    const alvoAbre = h === 'dormindo' || (!quieto && this.piscaT < 0.12) ? 0 : (h === 'trabalhando' ? 0.7 : h === 'triste' ? 0.7 : emCima ? 1 : 0.9) - sono * (this.festa > 0.4 || emCima ? 0.3 : 1);
    this.abre = amort(this.abre, alvoAbre, dt, alvoAbre === 0 ? 44 : 20);
    const pupila = 1 + 0.16 * this.festa + (emCima ? 0.08 : 0) + (a.olhos === 'brilho' ? 0.2 : 0), sob = { nenhuma: 0, fina: -0.1, grossa: 0.05, doce: -0.22, brava: 0.42 }[a.sobrancelha];
    for (const o of this.olhos) {
      // Piscadinha: um olho só, de vez em quando. Parado (miniatura), ele fica piscando: é a marca dele.
      const pisca = a.olhos === 'piscando' && o.lado > 0 && (quieto || this.piscadela < 0);
      o.mira.rotation.set(-this.olhar.y * 0.4, this.olhar.x * 0.48 - o.lado * 0.05, 0);
      o.pup.scale.set(1.022 * pupila, 1.022 * pupila, 1.022 + (pupila - 1) * 0.12);
      o.cima.rotation.x = lerp(1.15, -0.92, pisca ? 0.02 : this.abre);
      // Triste: a pálpebra cai para o lado de fora (reta, pareceria brava).
      o.cima.rotation.z = -o.lado * 0.42 * this.baixa;
      o.baixo.rotation.set(lerp(1.02, 0.6, Math.max(riso, pisca ? 0.8 : 0)), 0, Math.PI);
      if (o.sobr) { o.sobr.position.set(o.lado * 0.08, (a.acessorio === 'oculos' ? 1.52 : 1.24) + this.festa * 0.2 + (emCima ? 0.08 : 0) - (h === 'trabalhando' ? 0.07 : 0), 0.62 + Math.max(0, this.comp - 0.15) * 3.2); o.sobr.rotation.set(-0.2, o.lado * 0.25, o.lado * (sob + (h === 'triste' ? -0.42 : h === 'trabalhando' ? 0.12 : 0) - this.festa * 0.1)); }
      // Pela lupa, o olho fica maior.
      if (a.acessorio === 'lupa' && o.lado > 0) o.raiz.scale.setScalar(R_OLHO * (a.olhos === 'brilho' ? 1.08 : 1) * (1 + 0.24 * G));
    }
    const alvoRiso = h === 'triste' ? -0.75 : h === 'dormindo' ? 0.35 : h === 'feliz' ? 1.25 : h === 'trabalhando' ? 0.4 : h === 'esperando' ? 0.55 : 0.8, ant = this.sorriso;
    this.sorriso = amort(this.sorriso, alvoRiso, dt, 12);
    if (Math.abs(ant - this.sorriso) > 0.002) { this.boca.geometry.dispose(); this.boca.geometry = fioBoca(this.sorriso); }
    const aberta = Math.max(this.festa, this.aceno * 0.8); this.bocaAberta.scale.setScalar(Math.max(0.001, ss(aberta, 0.2, 0.9))); this.bocaAberta.visible = aberta > 0.2; this.boca.visible = !this.bocaAberta.visible;
    if (this.bicoBaixo) this.bicoBaixo.rotation.x = 0.04 + aberta * 0.4 + (h === 'esperando' ? 0.1 : 0) + (h === 'triste' ? -0.03 : 0);
    for (const [i, o] of this.orelhas.entries()) { o.rotation.x = (a.bicho === 'gato' ? 0.1 : 0) - this.vento.y * 0.5 - this.baixa * 0.2 + (quieto ? 0 : Math.max(0, Math.sin(t * 0.63 + i * 1.7) - 0.93) * Math.sin(t * 22) * 2.2); }

    /* braços */
    for (const [i, b] of this.bracos.entries()) {
      const alvo = MAOS.repouso.clone(), dir = i === 1; if (this.ombroX < 0.7) alvo.x *= 0.94;
      if (h === 'trabalhando') { alvo.copy(MAOS.digita); alvo.y += (dir ? digita : -digita) * 0.045; }
      if (dir && a.acessorio === 'lupa') alvo.copy(MAOS.lupa);
      alvo.lerp(MAOS.triste, this.baixa * (dir && a.acessorio === 'lupa' ? 0.4 : 1));
      if (dir && G > 0.001) {
        const p = (a.acessorio === 'lupa' ? MAOS.espia : MAOS[a.acessorio]).clone();
        if (a.acessorio === 'capacete') { const k = Math.max(0, Math.sin(gt * 13)); p.y += k * 0.12; p.x += k * 0.1; }
        if (a.acessorio === 'cracha') p.y += Math.sin(gt * 6) * 0.04;
        if (a.acessorio === 'oculos' || a.acessorio === 'bone') p.y += Math.max(0, Math.sin(gt * 7)) * 0.05;
        if (a.acessorio === 'fone') p.x = this.ombroX * 0.4 + this.sup(V(1, 0.3, 0)).x * 0.62;
        alvo.lerp(p, G);
      }
      // A gravata é de quem acena: ela arruma e dá oi.
      if (dir) { alvo.lerp(MAOS.acena, this.aceno); alvo.y += this.aceno * 0.05; alvo.x += this.aceno * Math.sin(t0 * 14) * 0.13; }
      alvo.lerp(MAOS.festa, this.festa * (quieto ? 0 : 1)); if (dir && a.acessorio === 'lupa') alvo.x -= 0.26 * this.festa; alvo.y += this.festa * (Math.sin(this.festaT * 17 + i) * 0.09 + y);
      alvo.x *= b.lado; b.mao.lerp(alvo, 1 - Math.exp(-dt * 15));
      const o = b.ombro.clone(); o.y += y + (sy - 1) * 0.8 - this.baixa * 0.05; o.x *= sx; o.applyAxisAngle(CIMA, ry * 0.7);
      const d = b.mao.clone().sub(o), c = d.length(); b.g.position.copy(o); b.g.quaternion.setFromUnitVectors(BAIXO, d.normalize()); b.g.scale.set(1, c / 0.7, 1);
    }
    for (const [i, g] of this.pes.entries()) { const l = i ? 1 : -1; g.position.y = CHAO + 0.235 + y * 0.8; g.rotation.z = l * (-0.2 - this.festa * 0.2) + (quieto ? 0 : Math.max(0, Math.sin(t * 0.7 + i * 2.2) - 0.86) * Math.sin(t * 11) * 0.9) + danca * 0.12; g.rotation.x = -0.16 - this.festa * 0.25 - (danca !== 0 && i ? Math.abs(danca) * 0.2 : 0); }

    /* objeto */
    const o = this.objeto;
    if (o && a.acessorio === 'lupa') { const m = this.bracos[1].mao; o.position.set(m.x + 0.02, m.y + 0.06, m.z + 0.19); o.rotation.set(-0.08, -0.12 - G * 0.1, lerp(-0.42, 0.12, G) + this.festa * 0.4); }
    else if (o) {
      const bate = a.acessorio === 'capacete' ? Math.max(0, -Math.sin(gt * 13)) * G : 0, ajeita = a.acessorio === 'oculos' || a.acessorio === 'bone' ? G * Math.max(0, Math.sin(gt * 7)) : 0;
      const solto = a.acessorio === 'cracha' || a.acessorio === 'gravata' ? this.vento.x * 0.5 + G * Math.sin(gt * 6) * 0.06 : 0;
      o.position.set(this.objBase.x, this.objBase.y - bate * 0.025 + ajeita * 0.03 + (a.acessorio === 'capacete' || a.acessorio === 'bone' ? salto * 0.05 : 0) - (a.acessorio === 'oculos' ? this.baixa * 0.03 : 0), this.objBase.z);
      o.rotation.set(this.objGiro.x + bate * 0.02 + (a.acessorio === 'cracha' ? -G * 0.25 : 0), this.objGiro.y, this.objGiro.z + solto);
    }

    /* sombras de contato no pelo (coordenadas do corpo) */
    this.corpo.updateMatrixWorld();
    const poe = (k: number, x: number, yy: number, z: number, raio: number) => { const p = this.corpo.worldToLocal(V(x, yy, z)); this.tapa[k].set(p.x, p.y + CHAO, p.z, raio); };
    for (const [i, b] of this.bracos.entries()) poe(i, lerp(b.g.position.x, b.mao.x, 0.55), lerp(b.g.position.y, b.mao.y, 0.55) - 0.05, lerp(b.g.position.z, b.mao.z, 0.55), 0.27);
    for (const [i, g] of this.pes.entries()) poe(2 + i, g.position.x, g.position.y, g.position.z - 0.05, 0.34);
    if (o && (a.acessorio === 'cracha' || a.acessorio === 'gravata')) this.tapa[4].set(this.objBase.x, this.objBase.y - (a.acessorio === 'gravata' ? 0.26 : 0.03), this.objBase.z - 0.06, 0.26);
    this.sombra.scale.set(1.5 - y * 0.8, 0.95 - y * 0.5, 1); (this.sombra.material as THREE.MeshBasicMaterial).opacity = 1 - y * 1.6;
  }

  dispose() { if (vezDe === this) vezDe = null; this.boca.geometry.dispose(); for (const d of this.lixo) d.dispose(); }
}
const V2ZERO = new THREE.Vector2();

/* ---------- Palco único: um WebGL para todos os novelos da tela ---------- */
type Vista = { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; p: Pelucia; px: number; visivel: boolean; perto: boolean; vez: number; quieto: boolean };
let luz: THREE.Texture;
const MAX = 640;
let renderer: THREE.WebGLRenderer | null | undefined;
const vistas = new Set<Vista>();
let raf = 0, ultimo = 0, folga = 0, pesado = 0, qual = 1, lentos = 0, travou = 0;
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
  for (const f of formas.values()) f.g.dispose(); formas.clear(); comum?.dispose(); comum = null; vezDe = null;
  for (const f of [...desligados]) { try { f(); } catch { /* */ } }
}

function palco(): THREE.WebGLRenderer | null {
  if (renderer !== undefined) return renderer;
  try {
    const cv = document.createElement('canvas');
    const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, premultipliedAlpha: true });
    r.setPixelRatio(1); r.setSize(MAX, MAX, false); r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); desligar('contexto do WebGL perdido'); });
    // Primeiro desenho de teste: placa que aceita criar o contexto mas falha ao desenhar cai aqui.
    r.render(new THREE.Scene(), new THREE.PerspectiveCamera());
    luz = estudio(r);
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
  const px = Math.min(MAX, Math.round(v.px * (v.px > 320 || qual < 0.6 ? 1 : v.px >= 150 ? 1.5 : 2)));
  r.setViewport(0, 0, px, px); r.setScissor(0, 0, px, px); r.setScissorTest(true);
  r.clear();
  r.render(v.p.cena, v.p.cam);
  v.g.clearRect(0, 0, v.cv.width, v.cv.height);
  v.g.imageSmoothingQuality = 'high';
  v.g.drawImage(r.domElement, 0, MAX - px, px, px, 0, 0, v.cv.width, v.cv.height);
}

const t0 = performance.now();
function quadro(agora: number) {
  // Movimento reduzido: o quadro parado já foi desenhado; nada de animar (nem pegar uma piscadela no meio).
  if (calmo()) { raf = 0; return; }
  // Ninguém à vista (ou só retratos parados): não roda à toa. Quem aparece acorda a animação.
  raf = !document.hidden && [...vistas].some((v) => v.visivel && !v.quieto) ? requestAnimationFrame(quadro) : 0;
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
  // Computador lento: primeiro tira camadas de pelo, depois desenha menos vezes. Nunca trava o app.
  const custo = performance.now() - ini;
  // Três quadros seguidos acima de 200 ms: vai direto ao mínimo. Um engasgo solto (outro programa abrindo) não conta.
  travou = custo > 200 ? travou + 1 : 0;
  pesado = custo > 14 ? pesado + 1 : Math.max(0, pesado - 1);
  if ((pesado > 12 || travou >= 3) && qual > 0.45) { pesado = 0; qual = travou >= 3 ? 0.45 : Math.max(0.45, qual - 0.2); for (const v of vistas) v.p.qualidade(qual); }
  folga = custo > 24 ? Math.min(170, custo * 2) : Math.max(0, folga - 4);
  // Cinco quadros seguidos acima de 350 ms já com poucas camadas: não há placa de vídeo. Fica o desenho simples.
  lentos = custo > 350 && qual <= 0.45 ? lentos + 1 : 0;
  if (lentos > 5) desligar('computador sem placa de vídeo');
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
  try { p = new Pelucia(a, tam, luz); p.qualidade(qual); } catch (e) { desligar(e); return null; }
  p.mudaHumor(humor);
  const v: Vista = { cv, g, p, px, visivel: true, perto: false, vez: 0, quieto };
  io ??= new IntersectionObserver((es) => { for (const e of es) for (const x of vistas) if (x.cv === e.target) { x.visivel = e.isIntersecting; if (x.visivel) acordar(); else x.p.passaVez(); } });
  io.observe(cv);
  vistas.add(v);
  const parado = () => { try { p.pousa(); desenhar(v); } catch (e) { desligar(e); } };
  parado();
  if (humor === 'feliz' && !quieto && !calmo()) p.festaDeNovo();
  if (renderer === null) return null;
  acordar();
  return {
    humor(h: HumorPelucia) { if (renderer && p.humor !== h) { p.mudaHumor(h); if (calmo() || quieto) parado(); else acordar(); } },
    /** O mouse chegou: ele nota você, dá um pulinho e acena. */
    oi() { if (quieto || calmo()) return; p.oi(); acordar(); },
    /** Adianta a animação e desenha só o último quadro (testes e prints). */
    avanca(ms: number, gesto?: 'objeto' | 'festa' | 'aceno') { if (gesto === 'objeto') p.gesticula(); if (gesto === 'festa') p.festaDeNovo(); if (gesto === 'aceno') p.oi(); for (let i = 0; i < ms; i += 20) p.passo(1 + i / 1000, 0.02, null, false); desenhar(v); },
    soltar() { vistas.delete(v); io?.unobserve(cv); p.dispose(); },
  };
}
