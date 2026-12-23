/**
 * O guarda dos planos: um novelo de pelúcia sentado, abraçado num cadeado. Tudo em 3D e feito em código
 * (sem modelo, imagem ou rede). O pelo, os olhos, as luzes e o palco são os mesmos dos novelos (pelo.ts);
 * aqui ficam só o corpo dele, o cadeado e o jeito de se mexer.
 *
 * Vida: respira, pisca, olha para o mouse, confere o cadeado, dá tapinhas nele, aperta quando alguém tenta
 * abrir e comemora com os braços quando destranca.
 */
import * as THREE from 'three';
import { abrirPalco, amort, cair, calmo, desenharQuadros, desligarPalco, elipse, FORMA, lerp, luzes, malha, MAX_PALCO, MISTURA, mouse, OLHO, peludo, perto, quandoDesligar, qualidadeDoPelo, semTapa, ss, TEX, V, type Comprimento, type Pelagem, type Pente, type Tons } from './pelo';

export type EstadoGuarda = 'fechado' | 'negando' | 'aberto';

/* ---------- Corpo ---------- */
const OLHOS = [V(-0.3, 0.46, 0.86).normalize(), V(0.3, 0.46, 0.86).normalize()];
const BOCA = V(0, 0.2, 0.98).normalize();
const BOCHECHAS = [V(-0.55, 0.24, 0.8).normalize(), V(0.55, 0.24, 0.8).normalize()];
const R_OLHO = 0.225;
/** Gordinho embaixo, cabeça redonda, bochechas cheias, assentado no chão. */
function corpo(d: THREE.Vector3, o = V()) {
  const w = 1.0 - 0.15 * ss(d.y, -0.35, 0.75) - 0.025 * Math.exp(-(((d.y - 0.02) / 0.18) ** 2));
  let y = d.y * 1.12;
  if (y < -0.72) y = -0.72 + (y + 0.72) * 0.6;
  o.set(d.x * w, y, d.z * w * 0.94);
  const boch = 0.055 * (perto(d, BOCHECHAS[0], 0.32) + perto(d, BOCHECHAS[1], 0.32));
  const orbita = -0.05 * (perto(d, OLHOS[0], 0.2) + perto(d, OLHOS[1], 0.2));
  return o.addScaledVector(d, boch + orbita);
}

/* ---------- A cena ---------- */
const CHAO = -0.955, CORAL = 0xff5a36, CORES: Tons = [0x8f1c08, 0xff4a26, 0xff8f6b];
const BAIXO = V(0, -1, 0);
const MAOS = { abraca: V(0.375, -0.47, 1.2), aperta: V(0.36, -0.42, 1.18), tapa: V(0.3, -0.16, 1.1), festa: V(1.12, 0.62, 0.42), solta: V(0.62, -0.5, 1.0) };

class Cena {
  cena = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(22, 1, 0.1, 40);
  estado: EstadoGuarda = 'fechado';
  desde = 0;
  private corpo = new THREE.Group();
  private pelos: Pelagem[] = [];
  private tapa = semTapa();
  private olhos: { raiz: THREE.Group; mira: THREE.Group; pup: THREE.Mesh; cima: THREE.Group; baixo: THREE.Group; sobr: THREE.Group; lado: number }[] = [];
  private bracos: { g: THREE.Group; ombro: THREE.Vector3; mao: THREE.Vector3; lado: number }[] = [];
  private pes: THREE.Group[] = [];
  private boca: THREE.Mesh; private sorriso = 0.6; private bocaAberta: THREE.Group;
  private cad = new THREE.Group(); private haste = new THREE.Group(); private ponto: THREE.Mesh; private sombra: THREE.Mesh; private sombraPonto: THREE.Mesh;
  private matCad: THREE.MeshPhysicalMaterial; private matFuro: THREE.MeshStandardMaterial;
  private lixo: { dispose(): void }[] = [];
  private olhar = new THREE.Vector2(); private cabeca = new THREE.Vector2(); private alvo = new THREE.Vector2();
  private pisca = 2.2; private piscaT = 1; private abre = 1; private passeio = 0; private passeioAlvo = new THREE.Vector2();
  private gesto = 5; private tapinha = 9; private amassa = 0; private amassaV = 0; private vento = V(); private ventoV = V(); private rotAnt = 0; private yAnt = 0;
  private festa = 0; private aperto = 0; private hasteK = 0; private aberto = 0;

  constructor(env: THREE.Texture, cascas: number) {
    const guarda = <X extends { dispose(): void }>(x: X) => { this.lixo.push(x); return x; };
    const cena = this.cena;
    luzes(cena, env);
    this.cam.position.set(0, 0.5, 8.4); this.cam.lookAt(0, 0.07, 0.2);

    const bola = FORMA.bola(), circ = FORMA.circulo();
    const sm = () => guarda(new THREE.MeshBasicMaterial({ map: TEX.sombra(), ...MISTURA }));
    this.sombra = new THREE.Mesh(circ, sm()); this.sombra.rotation.x = -Math.PI / 2; this.sombra.position.set(0, CHAO - 0.03, 0.35); cena.add(this.sombra);
    this.sombraPonto = new THREE.Mesh(circ, sm()); this.sombraPonto.rotation.x = -Math.PI / 2; this.sombraPonto.position.y = CHAO - 0.025; cena.add(this.sombraPonto);

    /* corpo */
    cena.add(this.corpo); this.corpo.position.y = CHAO;
    const dentro = new THREE.Group(); dentro.position.y = -CHAO; this.corpo.add(dentro);
    const curto: Comprimento = (d) => {
      const o = Math.max(perto(d, OLHOS[0], 0.21), perto(d, OLHOS[1], 0.21));
      const focinho = 0.45 * perto(d, BOCA, 0.3), topo = 0.12 * ss(d.y, 0.7, 1);
      return Math.max(0.12, (1 - 0.86 * Math.min(1, o * 1.15)) * (1 - focinho) * (1 - topo));
    };
    const centro = V(0, 0.36, 0.93).normalize();
    const pente: Pente = (d, _n, o) => {
      // Sai do rosto para fora, cai com o peso e tem redemoinhos leves. No alto da cabeça assenta para trás.
      o.copy(d).sub(centro).normalize().multiplyScalar(0.55 * ss(d.z, -0.3, 0.6));
      o.y -= 0.62 * (1 - ss(d.y, 0.55, 0.95)); o.z -= 0.6 * ss(d.y, 0.6, 1);
      o.x += 0.22 * Math.sin(d.y * 9 + d.z * 4); o.y += 0.14 * Math.sin(d.x * 8 + 1.3); o.z += 0.16 * Math.sin(d.x * 6 - d.y * 5);
    };
    dentro.add(this.peludo(malha(corpo, 112, curto, pente), 0.17, cascas, 1, 1, true));

    /* olhos */
    const branco = OLHO.branco(), iris = OLHO.iris(), preto = OLHO.preto(), brilho = OLHO.brilho();
    const gIris = OLHO.gIris(), gPup = OLHO.gPupila(), palpG = OLHO.gPalpebra();
    for (const [i, d] of OLHOS.entries()) {
      const lado = i ? 1 : -1, raiz = new THREE.Group(); raiz.position.copy(corpo(d)).addScaledVector(d, -0.035);
      raiz.lookAt(raiz.position.clone().add(V(d.x * 0.35, 0.05, 1))); raiz.scale.setScalar(R_OLHO);
      raiz.add(new THREE.Mesh(bola, branco));
      const mira = new THREE.Group(); raiz.add(mira);
      const ir = new THREE.Mesh(gIris, iris); ir.scale.setScalar(1.012); mira.add(ir);
      const pup = new THREE.Mesh(gPup, preto); pup.scale.setScalar(1.022); mira.add(pup);
      const l1 = new THREE.Mesh(bola, brilho); l1.scale.set(0.13, 0.15, 0.03); l1.position.set(-0.27, 0.36, 0.93); l1.lookAt(l1.position.clone().multiplyScalar(2).add(raiz.position)); raiz.add(l1);
      const l2 = new THREE.Mesh(bola, brilho); l2.scale.setScalar(0.05); l2.position.set(0.25, -0.24, 0.965); raiz.add(l2);
      const palpebra = () => { const g = new THREE.Group(); g.add(this.peludo(palpG, 0.16, 12, 0.3, 0.4)); g.scale.setScalar(1.05); raiz.add(g); return g; };
      const cima = palpebra(), baixo = palpebra();
      const sobr = new THREE.Group(); sobr.add(this.peludo(malha(elipse(0.5, 0.12, 0.12), 24, (q) => 0.4 + 0.6 * Math.abs(q.y), (_d, _n, o) => { o.set(lado * 0.9, 0.2, 0); }), 0.2, 14, 0.28, 0.5, false, [0x5e1408, 0xa32c12, 0xd9482a])); raiz.add(sobr);
      dentro.add(raiz); this.olhos.push({ raiz, mira, pup, cima, baixo, sobr, lado });
    }
    const bm = guarda(new THREE.MeshBasicMaterial({ map: TEX.bochecha(), ...MISTURA }));
    for (const d of BOCHECHAS) { const m = new THREE.Mesh(circ, bm); m.position.copy(corpo(d)).addScaledVector(d, 0.15); m.lookAt(m.position.clone().add(d)); m.scale.set(0.19, 0.14, 1); m.renderOrder = 5; dentro.add(m); }

    /* boca bordada */
    const linha = guarda(new THREE.MeshStandardMaterial({ color: 0x3a0d07, roughness: 0.85 }));
    const boca = new THREE.Group(); boca.position.copy(corpo(BOCA)).addScaledVector(BOCA, 0.088); boca.lookAt(boca.position.clone().add(V(0, 0.08, 1))); dentro.add(boca);
    this.boca = new THREE.Mesh(this.fioBoca(0.6), linha); this.boca.renderOrder = 6; boca.add(this.boca);
    this.bocaAberta = new THREE.Group(); boca.add(this.bocaAberta);
    const fundo = new THREE.Mesh(bola, guarda(new THREE.MeshStandardMaterial({ color: 0x4a0f0a, roughness: 0.9 }))); fundo.scale.set(0.105, 0.085, 0.022);
    const lingua = new THREE.Mesh(bola, guarda(new THREE.MeshStandardMaterial({ color: 0xff8f86, roughness: 0.7 }))); lingua.scale.set(0.062, 0.042, 0.018); lingua.position.set(0, -0.036, 0.014);
    this.bocaAberta.add(fundo, lingua);

    /* braços: esticam do ombro até a mão */
    const gb = malha((d, o) => { const k = d.y * 0.5 + 0.5; const r = lerp(0.178, 0.15, k); return o.set(d.x * r, d.y * 0.42 - 0.36, d.z * r); }, 48, () => 1, cair);
    for (const lado of [-1, 1]) {
      const g = new THREE.Group(); g.add(this.peludo(gb, 0.11, Math.round(cascas * 0.6), 0.42, 0.7)); cena.add(g);
      this.bracos.push({ g, ombro: V(lado * 0.74, -0.06, 0.42), mao: MAOS.abraca.clone().multiply(V(lado, 1, 1)), lado });
    }

    /* pés com almofadinha */
    const gp = malha(elipse(0.235, 0.265, 0.25), 48, (d) => 1 - 0.75 * ss(d.z, 0.55, 0.85), (_d, _n, o) => { o.set(0, -0.3, -0.5); });
    const ga = malha(elipse(0.145, 0.17, 0.05), 32, () => 1, cair), gd = malha(elipse(0.045, 0.05, 0.03), 20, () => 1, cair);
    const claro: [number, number, number] = [0xea9f8b, 0xffbfac, 0xffdccf];
    for (const lado of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(lado * 0.7, CHAO + 0.235, 0.82); g.rotation.set(-0.16, lado * 0.3, lado * -0.2);
      g.add(this.peludo(gp, 0.1, Math.round(cascas * 0.6), 0.36, 0.7));
      const a = this.peludo(ga, 0.03, 10, 0.3, 0.2, false, claro); a.position.set(0, -0.035, 0.235); g.add(a);
      for (const x of [-1, 0, 1]) { const b = this.peludo(gd, 0.022, 8, 0.14, 0.2, false, claro); b.position.set(x * 0.092, 0.168 - Math.abs(x) * 0.03, 0.205); g.add(b); }
      cena.add(g); this.pes.push(g);
    }

    /* cadeado de vinil, com o ponto na fechadura */
    this.matCad = guarda(new THREE.MeshPhysicalMaterial({ color: 0x111113, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.22 }));
    this.matFuro = guarda(new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.9 }));
    const L = 0.34, A = 0.265, R = 0.13, f = new THREE.Shape();
    f.moveTo(-L + R, -A); f.lineTo(L - R, -A); f.quadraticCurveTo(L, -A, L, -A + R); f.lineTo(L, A - R); f.quadraticCurveTo(L, A, L - R, A); f.lineTo(-L + R, A); f.quadraticCurveTo(-L, A, -L, A - R); f.lineTo(-L, -A + R); f.quadraticCurveTo(-L, -A, -L + R, -A);
    const gc = guarda(new THREE.ExtrudeGeometry(f, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.05, bevelSegments: 8, curveSegments: 14 })); gc.translate(0, 0, -0.08);
    this.cad.add(new THREE.Mesh(gc, this.matCad));
    const arco = new THREE.CurvePath<THREE.Vector3>();
    const hx = 0.215, ht = 0.24;
    arco.add(new THREE.LineCurve3(V(0, 0, 0), V(0, ht, 0)));
    arco.add(new THREE.CubicBezierCurve3(V(0, ht, 0), V(0, ht + hx * 1.33, 0), V(hx * 2, ht + hx * 1.33, 0), V(hx * 2, ht, 0)));
    arco.add(new THREE.LineCurve3(V(hx * 2, ht, 0), V(hx * 2, 0.02, 0)));
    const hm = new THREE.Mesh(guarda(new THREE.TubeGeometry(arco, 60, 0.066, 18)), this.matCad); this.haste.add(hm);
    const pontaH = new THREE.Mesh(bola, this.matCad); pontaH.scale.setScalar(0.066); pontaH.position.set(hx * 2, 0.02, 0); this.haste.add(pontaH);
    this.haste.position.set(-hx, A - 0.02, 0); this.cad.add(this.haste);
    const furo = new THREE.Mesh(circ, this.matFuro); furo.scale.setScalar(0.112); furo.position.set(0, -0.02, 0.1365); this.cad.add(furo);
    this.cad.position.set(0, CHAO + 0.28, 1.2); this.cad.rotation.x = -0.06; this.cad.scale.setScalar(0.88); cena.add(this.cad);
    this.ponto = new THREE.Mesh(bola, guarda(new THREE.MeshPhysicalMaterial({ color: CORAL, emissive: CORAL, emissiveIntensity: 0.18, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }))); cena.add(this.ponto);
    this.passo(0, 0, null); this.passo(0.016, 0.5, null);
  }

  /** Peça com pelo, na cor do guarda. As malhas compartilhadas (pálpebra) não são soltas com ele. */
  private peludo(g: THREE.BufferGeometry, comp: number, cascas: number, rep: number, mecha: number, corpo = false, tons: Tons = CORES) {
    if (g !== OLHO.gPalpebra() && !this.lixo.includes(g)) this.lixo.push(g);
    const p = peludo(g, { comp, cascas, rep, mecha, tons, ordem: corpo ? 1 : 3, ...(corpo ? { vento: this.vento, tapa: this.tapa } : {}) });
    this.lixo.push(...p.lixo); this.pelos.push(p.pelo);
    return p.grupo;
  }

  private fioBoca(k: number) {
    const c = new THREE.QuadraticBezierCurve3(V(-0.1, 0.035 * k, -0.012), V(0, -0.075 * k, 0.012), V(0.1, 0.035 * k, -0.012));
    return new THREE.TubeGeometry(c, 20, 0.0125, 8);
  }

  /** Menos cascas em computador lento: continua peludo, pesa menos. */
  qualidade(k: number) { qualidadeDoPelo(this.pelos, k); }
  tema(claro: boolean) { this.matCad.color.set(claro ? 0xf6f5f3 : 0x111113); this.matFuro.color.set(claro ? 0xc4c1bd : 0x2c2c30); }
  muda(e: EstadoGuarda) { if (e === this.estado) return; this.estado = e; this.desde = 0; if (e !== 'fechado') this.amassaV = e === 'aberto' ? 3.4 : -2.2; }
  cutuca() { this.amassaV -= 2.6; this.pisca = 0; }
  /** Pose final do estado, para quem pede menos movimento. */
  pousa() { this.desde = 5; for (let i = 0; i < 40; i++) this.passo(0.4, 0.05, null, true); }

  passo(t: number, dt: number, mouse: THREE.Vector2 | null, quieto = false) {
    this.desde += dt;
    const e = this.estado, s = this.desde;
    const nega = e === 'negando' ? Math.max(0, 1 - s / 0.62) : 0;
    const pula = e === 'aberto' && s > 0.25 && s < 1.75;
    this.festa = amort(this.festa, pula ? 1 : 0, dt, 11);
    this.aberto = amort(this.aberto, e === 'aberto' ? 1 : 0, dt, 8);
    this.aperto = amort(this.aperto, e === 'negando' ? 1 : 0, dt, 16);

    /* para onde olha */
    this.passeio -= dt; this.gesto -= dt;
    if (this.passeio <= 0) { this.passeio = 0.9 + Math.random() * 2.4; this.passeioAlvo.set((Math.random() - 0.5) * 1.3, (Math.random() - 0.4) * 0.7); }
    if (this.gesto <= 0) { this.gesto = 5 + Math.random() * 5; this.tapinha = 0; }
    this.tapinha += dt;
    const confere = e === 'fechado' && this.tapinha < 1.7;
    if (quieto) this.alvo.set(0, 0); else if (confere) this.alvo.set(0.1, -1); else this.alvo.copy(mouse ?? this.passeioAlvo);
    if (pula && s < 1) this.alvo.set(0.75, -0.35);
    this.olhar.set(amort(this.olhar.x, this.alvo.x, dt, 16), amort(this.olhar.y, this.alvo.y, dt, 16));
    this.cabeca.set(amort(this.cabeca.x, this.alvo.x, dt, 4.5), amort(this.cabeca.y, this.alvo.y, dt, 4.5));

    /* corpo: respira, amassa como espuma e volta */
    this.amassaV += (-this.amassa * 170 - this.amassaV * 9) * Math.min(dt, 0.04); this.amassa += this.amassaV * Math.min(dt, 0.04);
    const resp = quieto ? 0 : Math.sin(t * 1.9), salto = pula ? Math.abs(Math.sin((s - 0.25) * Math.PI * 2)) * this.festa : 0;
    const y = salto * 0.2, sy = 1 + resp * 0.014 + this.amassa * 0.5 + (salto - 0.4) * 0.09 * this.festa - this.aperto * 0.05, sx = 1 + (1 - sy) * 0.6;
    this.corpo.position.y = CHAO + y; this.corpo.scale.set(sx, sy, sx);
    const naoNao = Math.sin(s * 24) * nega * 0.2, ry = this.cabeca.x * 0.24 + naoNao;
    this.corpo.rotation.set(-this.cabeca.y * 0.075 + this.aperto * 0.05, ry, (quieto ? 0 : Math.sin(t * 0.8) * 0.018) - this.cabeca.x * 0.035);
    // O pelo chega depois do corpo.
    if (dt > 0) { const ax = -(ry - this.rotAnt) / dt * 0.16, ay = -(y - this.yAnt) / dt * 0.16; this.rotAnt = ry; this.yAnt = y; this.ventoV.x += ((ax - this.vento.x) * 90 - this.ventoV.x * 9) * Math.min(dt, 0.04); this.ventoV.y += ((ay - this.vento.y) * 90 - this.ventoV.y * 9) * Math.min(dt, 0.04); this.vento.addScaledVector(this.ventoV, Math.min(dt, 0.04)).clampScalar(-0.5, 0.5); }

    /* rosto */
    this.pisca -= dt; this.piscaT += dt;
    if (this.pisca <= 0) { this.piscaT = 0; this.pisca = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3.6; }
    const alvoAbre = !quieto && this.piscaT < 0.12 ? 0 : e === 'negando' ? 0.42 : pula ? 0.98 : confere ? 0.8 : 0.9;
    this.abre = amort(this.abre, alvoAbre, dt, alvoAbre === 0 ? 44 : 20);
    const pupila = 1 + 0.16 * this.festa - 0.12 * this.aperto + (mouse ? 0.05 : 0);
    for (const o of this.olhos) {
      o.mira.rotation.set(-this.olhar.y * 0.4, this.olhar.x * 0.48 - o.lado * 0.05, 0);
      o.pup.scale.set(1.022 * pupila, 1.022 * pupila, 1.022);
      // Pálpebra: para trás (aberta) até cobrir a frente (fechada). A de baixo sobe quando ri.
      o.cima.rotation.x = lerp(1.15, -0.92, this.abre);
      o.baixo.rotation.set(lerp(1.02, 0.62, Math.max(this.festa, this.aperto * 0.6)), 0, Math.PI);
      o.sobr.position.set(o.lado * 0.08, 1.24 + this.festa * 0.2 + (confere ? 0.06 : 0) - this.aperto * 0.2, 0.62);
      o.sobr.rotation.set(-0.2, o.lado * 0.25, o.lado * (-0.14 + this.aperto * 0.5 - this.festa * 0.1));
    }
    const riso = e === 'negando' ? -0.7 : e === 'aberto' ? 1.15 : 0.75, ant = this.sorriso;
    this.sorriso = amort(this.sorriso, riso, dt, 12);
    if (Math.abs(ant - this.sorriso) > 0.002) { this.boca.geometry.dispose(); this.boca.geometry = this.fioBoca(this.sorriso); }
    this.bocaAberta.scale.setScalar(Math.max(0.001, ss(this.festa, 0.2, 0.9))); this.bocaAberta.visible = this.festa > 0.2; this.boca.visible = !this.bocaAberta.visible;

    /* cadeado e ponto */
    const treme = Math.sin(s * 34) * nega;
    this.cad.position.x = treme * 0.045; this.cad.rotation.z = treme * 0.09; this.cad.rotation.y = this.cabeca.x * 0.06;
    const mola = e === 'aberto' ? Math.max(0, s - 0.12) : 0;
    this.hasteK = e === 'aberto' ? 1 - Math.exp(-mola * 7) * Math.cos(mola * 15) : amort(this.hasteK, 0, dt, 14);
    this.haste.position.y = 0.245 + this.hasteK * 0.17; this.haste.rotation.set(0, -this.hasteK * 0.7, this.hasteK * 0.05);
    this.cad.updateMatrixWorld();
    const casa = V(0, -0.02, 0.135).applyMatrix4(this.cad.matrixWorld), fim = V(0.93, CHAO + 0.1, 1.5);
    const u = e === 'aberto' ? Math.max(0, s - 0.2) : 0, r = 0.1;
    let ex = 1, ey = 1;
    if (e === 'aberto' && u > 0) {
      const v = Math.min(1, u / 0.62), p = this.ponto.position.lerpVectors(casa, fim, v);
      p.z = lerp(casa.z, fim.z, Math.min(1, v * 3)) + Math.sin(v * Math.PI) * 0.7;
      p.y = lerp(casa.y, fim.y, v * v) + Math.sin(v * Math.PI) * 0.72;
      if (v === 1) { const q = u - 0.62; const qk = [[0, 0.34, 0.2], [0.34, 0.22, 0.07], [0.56, 0.14, 0.02]].find(([i, d]) => q >= i && q < i + d); if (qk) p.y += Math.sin(((q - qk[0]) / qk[1]) * Math.PI) * qk[2]; const imp = Math.exp(-q * 11) * Math.cos(q * 26) * 0.3; ey = 1 - imp; ex = 1 + imp * 0.6; p.y -= r * (1 - ey); }
      this.ponto.scale.set(r * ex, r * ey, r * ex);
      this.sombraPonto.visible = true; this.sombraPonto.position.set(p.x, CHAO - 0.025, p.z); const alto = p.y - fim.y; this.sombraPonto.scale.setScalar(0.19 + alto * 0.12); (this.sombraPonto.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - alto * 1.3);
    } else {
      this.ponto.position.copy(casa); this.ponto.quaternion.copy(this.cad.quaternion); this.ponto.scale.set(r, r, r * 0.45); this.sombraPonto.visible = false;
    }

    /* braços e pés */
    for (const [i, b] of this.bracos.entries()) {
      const alvo = MAOS.abraca.clone();
      if (e === 'negando') alvo.copy(MAOS.aperta); else alvo.lerp(MAOS.solta, this.aberto);
      if (i === 1 && confere) { const k = Math.sin(Math.min(1, this.tapinha / 1.7) * Math.PI); alvo.lerp(MAOS.tapa, Math.min(1, k * 1.6)); alvo.y += Math.abs(Math.sin(this.tapinha * 8)) * 0.13 * k; }
      alvo.lerp(MAOS.festa, this.festa); alvo.y += this.festa * (Math.sin(s * 17 + i) * 0.09 + y);
      alvo.x *= b.lado; if (e === 'negando') alvo.x += treme * 0.045;
      b.mao.lerp(alvo, 1 - Math.exp(-dt * 15));
      const o = b.ombro.clone(); o.y += y + (sy - 1) * 0.8; o.x *= sx; o.applyAxisAngle(V(0, 1, 0), ry * 0.7);
      const d = b.mao.clone().sub(o), comp = d.length();
      b.g.position.copy(o); b.g.quaternion.setFromUnitVectors(BAIXO, d.normalize()); b.g.scale.set(1, comp / 0.7, 1);
    }
    for (const [i, g] of this.pes.entries()) { const l = i ? 1 : -1; g.position.y = CHAO + 0.235 + y * 0.8; g.rotation.z = l * (-0.2 - this.festa * 0.2) + (quieto ? 0 : Math.max(0, Math.sin(t * 0.7 + i * 2.2) - 0.86) * Math.sin(t * 11) * 0.9); g.rotation.x = -0.16 - this.festa * 0.25; }

    /* sombras no pelo da barriga (coordenadas do corpo) */
    this.corpo.updateMatrixWorld();
    const poe = (k: number, x: number, yy: number, z: number, raio: number) => { const p = this.corpo.worldToLocal(V(x, yy, z)); this.tapa[k].set(p.x, p.y + CHAO, p.z, raio); };
    poe(0, this.cad.position.x, this.cad.position.y, 1.06, 0.4); poe(1, 0, this.cad.position.y + 0.42, 1.06, 0.24);
    // Voando, o ponto faz sombra na barriga: coral sobre coral precisa disso para aparecer.
    if (u > 0 && u < 0.62) poe(1, this.ponto.position.x + 0.05, this.ponto.position.y - 0.06, 0.95, 0.24);
    for (const [i, b] of this.bracos.entries()) poe(2 + i, lerp(b.g.position.x, b.mao.x, 0.55), lerp(b.g.position.y, b.mao.y, 0.55) - 0.05, lerp(b.g.position.z, b.mao.z, 0.55), 0.27);
    for (const [i, g] of this.pes.entries()) poe(4 + i, g.position.x, g.position.y, g.position.z - 0.05, 0.34);
    this.sombra.scale.set(1.5 - y * 0.8, 0.95 - y * 0.5, 1); (this.sombra.material as THREE.MeshBasicMaterial).opacity = 1 - y * 1.6;
  }
  dispose() { this.boca.geometry.dispose(); for (const d of this.lixo) d.dispose(); }
}

/* ---------- Os guardas da tela (o palco é o de pelo.ts) ---------- */
type Vista = { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; c: Cena; px: number; visivel: boolean };
const vistas = new Set<Vista>(), aoFalhar = new Set<() => void>();
let raf = 0, ultimo = 0, custo = 0, quadros = 0, qual = 1, lentos = 0, pesado = false;
const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((es) => { for (const e of es) for (const v of vistas) if (v.cv === e.target) v.visivel = e.isIntersecting; acordar(); });
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) acordar(); });

function largar() { if (raf) cancelAnimationFrame(raf); raf = 0; vistas.clear(); for (const f of [...aoFalhar]) f(); }
quandoDesligar(largar);
/** Sem placa de vídeo cada quadro prende a janela, e quem veio escolher um plano não consegue nem clicar. Fica a foto, e os próximos já nascem nela. */
function ficarNaFoto() { pesado = true; for (const v of vistas) { io?.unobserve(v.cv); v.c.dispose(); } largar(); aoFalhar.clear(); }
function desenhar(v: Vista) {
  desenharQuadros([{ cena: v.c.cena, cam: v.c.cam, g: v.g, px: Math.min(MAX_PALCO, Math.round(v.px * (qual < 0.7 ? 1 : v.px < 500 ? 2 : 1.5))) }]);
}
function quadro(agora: number) {
  raf = 0;
  if (calmo() || document.hidden || ![...vistas].some((v) => v.visivel)) return;
  raf = requestAnimationFrame(quadro);
  if (agora - ultimo < 15) return;
  const real = agora - ultimo, dt = Math.min(0.05, real / 1000); ultimo = agora;
  try {
    for (const v of vistas) {
      if (!v.visivel) continue;
      const b = v.cv.getBoundingClientRect(), k = Math.max(200, innerHeight * 0.45), lim = (n: number) => Math.max(-1, Math.min(1, n));
      const m = agora - mouse.at < 3500 ? new THREE.Vector2(lim((mouse.x - b.left - b.width / 2) / k), lim((b.top + b.height * 0.38 - mouse.y) / k)) : null;
      v.c.passo(agora / 1000, dt, m); desenhar(v);
    }
  } catch (e) { desligarPalco(e); return; }
  // Quatro quadros seguidos acima de 250 ms não é engasgo: é um computador sem placa de vídeo.
  if (real >= 250) { if (++lentos >= 4) ficarNaFoto(); return; }
  lentos = 0;
  // Mede o ritmo de verdade; se passar de 26 ms por quadro, tira cascas de pelo.
  { custo += real; if (++quadros === 40) { const med = custo / quadros; custo = quadros = 0; if (med > 26 && qual > 0.45) { qual = Math.max(0.45, qual - 0.2); for (const v of vistas) v.c.qualidade(qual); } } }
}
function acordar() { if (!raf && vistas.size) { ultimo = performance.now(); raf = requestAnimationFrame(quadro); } }

/** Liga um canvas ao guarda. Devolve null quando não há WebGL. */
export function montarGuarda(cv: HTMLCanvasElement, tam: number, estado: EstadoGuarda, cadeadoClaro: boolean, falhou: () => void) {
  const p = pesado ? null : abrirPalco(), g = cv.getContext('2d');
  if (!p || !g) return null;
  const px = Math.round(tam * Math.min(2, devicePixelRatio || 1)); cv.width = cv.height = px;
  const c = new Cena(p.env, tam >= 180 ? 56 : 40);
  c.qualidade(qual); c.tema(cadeadoClaro);
  const v: Vista = { cv, g, c, px, visivel: true };
  const mostrar = () => { try { if (calmo()) c.pousa(); desenhar(v); } catch (e) { desligarPalco(e); } };
  aoFalhar.add(falhou); vistas.add(v); io?.observe(cv);
  c.muda(estado); mostrar();
  // Falhou logo no primeiro desenho: quem chamou fica com a foto.
  if (!abrirPalco()) { aoFalhar.delete(falhou); io?.unobserve(cv); c.dispose(); return null; }
  acordar();
  let relogio = 0;
  return {
    estado(e: EstadoGuarda) { c.muda(e); if (calmo()) mostrar(); else acordar(); },
    tema(claro: boolean) { c.tema(claro); mostrar(); },
    cutuca() { c.cutuca(); },
    /** Adianta a animação e desenha só o último quadro (testes e prints). */
    avanca(ms: number) { for (let i = 0; i < ms; i += 20) { relogio += 0.02; c.passo(relogio, 0.02, null); } desenhar(v); },
    soltar() { vistas.delete(v); aoFalhar.delete(falhou); io?.unobserve(cv); c.dispose(); },
  };
}
