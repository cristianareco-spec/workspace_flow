/**
 * Os objetos dos novelos: crachá, gravata, lupa, capacete, boné, óculos e fone. Vinil brilhante, como o cadeado
 * do guarda (que é só dele), e todos levam um detalhe redondo coral: o ponto do trama.
 *
 * Cada objeto diz onde a mão encosta quando o novelo mexe nele e como ele responde ao toque.
 */
import * as THREE from 'three';
import { corDoObjeto } from '../data/peloNovelo';
import type { Avatar } from '../data/novelos';
import { FORMA, lerp, MISTURA, V } from './pelo';

const CORAL = 0xff5a36, TINTA = 0x17171b, BRANCO = 0xf6f5f3;
type Solta = { dispose(): void };

/** O que o objeto precisa saber do corpo em que vai: superfície, altura do pelo, olhos e onde assenta um chapéu. */
export type Lugar = {
  sup(x: number, y: number, z: number): THREE.Vector3;
  pelo: number;
  olhos: { p: THREE.Vector3; r: number }[];
  chapeu: { y: number; z: number; r: number; alto: number };
};
export type Objeto = {
  /** Preso ao corpo, ou na mão direita (só a lupa). */
  grupo: THREE.Group; naMao?: boolean;
  /** Onde cada mão encosta durante o gesto (sem mão esquerda, ela descansa). */
  direita: THREE.Vector3; esquerda?: THREE.Vector3;
  /** Quanto dura o gesto, em segundos. */
  dura: number;
  /** k: quanto está mexendo (0 a 1). s: segundos desde o começo do gesto. balanco: sobra de movimento do corpo. */
  mexer(k: number, s: number, balanco: number): void;
  /** Sombra que o objeto faz no pelo (posição no corpo e raio). */
  sombra?: { p: THREE.Vector3; r: number }[];
  lixo: Solta[];
};

const mats = new Map<string, THREE.Material>();
/** O mesmo vinil do cadeado, em qualquer cor. Um material por cor para o app inteiro. */
function vinil(cor: number, brilho = 0.7) {
  const k = `${cor}/${brilho}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.34, clearcoat: brilho, clearcoatRoughness: 0.22 }));
  return mats.get(k)!;
}
const pontoCoral = () => { if (!mats.has('ponto')) mats.set('ponto', new THREE.MeshPhysicalMaterial({ color: CORAL, emissive: CORAL, emissiveIntensity: 0.18, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 })); return mats.get('ponto')!; };
const vidro = () => { if (!mats.has('vidro')) mats.set('vidro', new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, opacity: 0.07, ...MISTURA })); return mats.get('vidro')!; };

/** Placa de cantos redondos com a borda macia. */
function placa(pontos: THREE.Shape, fundo: number, borda: number) {
  const g = new THREE.ExtrudeGeometry(pontos, { depth: fundo, bevelEnabled: true, bevelThickness: borda, bevelSize: borda, bevelSegments: 5, curveSegments: 28 });
  g.translate(0, 0, -fundo / 2); return g;
}
function retangulo(l: number, a: number, r: number) {
  const f = new THREE.Shape(); f.moveTo(-l + r, -a); f.lineTo(l - r, -a); f.quadraticCurveTo(l, -a, l, -a + r); f.lineTo(l, a - r); f.quadraticCurveTo(l, a, l - r, a); f.lineTo(-l + r, a); f.quadraticCurveTo(-l, a, -l, a - r); f.lineTo(-l, -a + r); f.quadraticCurveTo(-l, -a, -l + r, -a); return f;
}

export function montarObjeto(a: Avatar, L: Lugar): Objeto | null {
  const lixo: Solta[] = [], grupo = new THREE.Group(), bola = FORMA.bola(), cor = corDoObjeto(a), P = L.pelo;
  const geo = <G extends THREE.BufferGeometry>(g: G) => { lixo.push(g); return g; };
  const poe = (g: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3, pai: THREE.Object3D = grupo) => { const x = new THREE.Mesh(g, m); x.position.copy(p); pai.add(x); return x; };
  const ponto = (p: THREE.Vector3, r: number, pai: THREE.Object3D = grupo, m = pontoCoral()) => { const x = poe(bola, m, p, pai); x.scale.set(r, r, r * 0.5); return x; };
  const tubo = (ps: THREE.Vector3[], r: number, m: THREE.Material, pai: THREE.Object3D = grupo) => poe(geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps), 28, r, 10)), m, V(), pai);
  /** Balanço que morre aos poucos depois do toque. */
  const mola = (s: number, ini: number) => (s > ini ? Math.exp(-(s - ini) * 5) * Math.sin((s - ini) * 17) : 0);

  switch (a.acessorio) {
    case 'cracha': {
      const peito = L.sup(0, -0.12, 1), z = peito.z + P * 0.62 + 0.05, topo = peito.y + 0.02;
      const carta = new THREE.Group(); carta.position.set(0, topo, z); grupo.add(carta);
      poe(geo(placa(retangulo(0.2, 0.25, 0.05), 0.03, 0.018)), vinil(BRANCO, 0.5), V(0, -0.29, 0), carta);
      poe(geo(placa(retangulo(0.2, 0.045, 0.02), 0.02, 0.012)), vinil(TINTA), V(0, -0.1, 0.02), carta);
      ponto(V(0, -0.29, 0.032), 0.088, carta);
      for (const [y, l] of [[-0.435, 0.12], [-0.49, 0.075]]) poe(geo(placa(retangulo(l, 0.014, 0.012), 0.006, 0.004)), vinil(0x8d8a92, 0.2), V(0, y, 0.034), carta);
      // Cordão: sai de trás das bochechas e desce até a carta.
      const faixa = vinil(['coral', 'vermelho', 'laranja'].includes(a.pelo) ? TINTA : CORAL, 0.3);
      for (const l of [-1, 1]) { const ps = [V(0, topo - 0.02, z)]; for (const [x, y, zz, k] of [[0.26, 0, 0.97, 0.8], [0.52, 0.08, 0.85, 0.76], [0.76, 0.15, 0.62, 0.66], [0.95, 0.2, 0.3, 0.4], [1, 0.22, -0.06, 0.1]]) { const p = L.sup(l * x, y, zz), n = p.clone().setY(0).normalize(); ps.push(p.addScaledVector(n, P * k + 0.012)); } tubo(ps, 0.02, faixa); }
      poe(bola, vinil(TINTA), V(0, topo - 0.02, z + 0.01)).scale.set(0.035, 0.045, 0.03);
      return { grupo, lixo, direita: V(0.2, topo - 0.52, z + 0.1), dura: 2.4, sombra: [{ p: V(0, topo - 0.3, z - 0.14), r: 0.32 }],
        mexer: (k, s, b) => { carta.rotation.set(-0.06 - k * 0.62, 0, b * 0.5 + mola(s, 2.2) * 0.1); } };
    }
    case 'gravata': {
      const peito = L.sup(0, -0.04, 1), z = peito.z + P * 0.66 + 0.05, y = peito.y;
      const no = new THREE.Shape(); no.moveTo(-0.1, 0.065); no.lineTo(0.1, 0.065); no.lineTo(0.066, -0.075); no.lineTo(-0.066, -0.075); no.closePath();
      const folha = new THREE.Shape(); folha.moveTo(-0.058, 0); folha.lineTo(0.058, 0); folha.lineTo(0.135, -0.43); folha.lineTo(0, -0.57); folha.lineTo(-0.135, -0.43); folha.closePath();
      const pano = vinil(cor, 0.35), pende = new THREE.Group(); pende.position.set(0, y - 0.03, z); grupo.add(pende);
      poe(geo(placa(no, 0.06, 0.03)), pano, V(0, y + 0.03, z + 0.02));
      poe(geo(placa(folha, 0.025, 0.02)), pano, V(0, -0.03, 0), pende);
      ponto(V(0, -0.27, 0.034), 0.04, pende, cor === CORAL ? vinil(BRANCO) : pontoCoral());
      // Colarinho branco: separa a gravata do pelo e deixa claro o que ela é.
      for (const x of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(x * 0.02, 0.075); f.lineTo(x * 0.25, 0.115); f.lineTo(x * 0.2, -0.085); f.closePath(); const m = poe(geo(placa(f, 0.02, 0.02)), vinil(BRANCO, 0.3), V(0, y + 0.03, z - 0.015)); m.rotation.y = x * 0.35; }
      return { grupo, lixo, direita: V(0.1, y - 0.02, z + 0.13), dura: 1.9, sombra: [{ p: V(0, y - 0.24, z - 0.14), r: 0.26 }, { p: V(0, y + 0.02, z - 0.12), r: 0.22 }],
        mexer: (k, s, b) => { pende.rotation.set(-0.05, 0, b * 0.6 + k * Math.sin(s * 11) * 0.05 + mola(s, 1.6) * 0.12); } };
    }
    case 'lupa': {
      const escuro = vinil(a.pelo === 'tinta' ? 0xe9e6df : TINTA), aro = new THREE.Group(); aro.position.y = 0.44; grupo.add(aro);
      poe(geo(new THREE.TorusGeometry(0.2, 0.038, 14, 44)), vinil(cor, 0.8), V(), aro);
      const v = poe(FORMA.circulo(), vidro(), V(0, 0, 0.004), aro); v.scale.setScalar(0.192); v.renderOrder = 8;
      const cabo = poe(geo(new THREE.CapsuleGeometry(0.046, 0.26, 6, 16)), escuro, V(0, 0.06, 0)); cabo.scale.z = 0.9;
      const p = poe(bola, pontoCoral(), V(0, -0.13, 0)); p.scale.setScalar(0.056);
      const olho = L.olhos[1].p;
      // Na mão, a lupa sobe até o olho direito e fica entre ele e a pessoa.
      return { grupo, lixo, naMao: true, direita: V(olho.x + 0.1, olho.y - 0.43, olho.z + 0.46), dura: 3.2, mexer: (k) => { grupo.rotation.set(0, lerp(-0.35, 0, k), lerp(-0.3, 0.22, k)); } };
    }
    case 'capacete': case 'bone': {
      const { y, z, r, alto } = L.chapeu, bone = a.acessorio === 'bone', m = vinil(cor, bone ? 0.25 : 0.8), t = new THREE.Group(); t.position.set(0, y, z); grupo.add(t);
      const copa = poe(geo(new THREE.SphereGeometry(1, 44, 22, 0, Math.PI * 2, 0, Math.PI / 2)), m, V(), t); copa.scale.set(r, alto, r * 1.02);
      const gomo = (x: number, g: number, ini: number, mat: THREE.Material) => { const k = Math.sqrt(1 - x * x), ps = Array.from({ length: 17 }, (_, i) => { const u = ((i / 16) * (0.93 - ini) + ini) * Math.PI; return V(x * r, Math.sin(u) * alto * k + 0.004, Math.cos(u) * r * 1.02 * k); }); tubo(ps, g, mat, t); };
      if (bone) {
        // Aba em meia-lua, inclinada para baixo: de frente dá para ver que é boné. Um ponto no alto e outro na testa.
        const perfil = [[0.9, 0.012], [1.25, 0.018], [1.6, 0.004], [1.63, -0.012], [1.6, -0.028], [1.25, -0.016], [0.9, -0.02], [0.9, 0.012]].map(([x, yy]) => new THREE.Vector2(x * r, yy));
        const ga = geo(new THREE.LatheGeometry(perfil, 48, -1.15, 2.3)), p = ga.attributes.position;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), zz = p.getZ(i), q = Math.hypot(x, zz), ang = Math.atan2(x, zz) / 1.15, fora = (q - r * 0.9) * Math.sqrt(Math.max(0, 1 - ang * ang)), n = r * 0.9 + fora; p.setXYZ(i, (x / q) * n, p.getY(i) - fora * 0.42 - 0.05 * ang * ang * (fora / r), (zz / q) * n); }
        ga.computeVertexNormals(); poe(ga, m, V(0, 0.02, 0), t);
        gomo(0, 0.01, 0.2, m); gomo(-0.55, 0.01, 0.05, m); gomo(0.55, 0.01, 0.05, m);
        const claro = cor === CORAL ? vinil(BRANCO) : pontoCoral();
        ponto(V(0, alto + 0.008, 0), 0.055, t, claro).rotation.x = Math.PI / 2; ponto(V(0, alto * 0.52, r * 0.885), 0.09, t, claro).rotation.x = -0.6;
      } else {
        // Aba com a borda arredondada, mais comprida na frente, e as três nervuras de capacete de obra.
        const perfil = [[0.94, -0.012], [1.16, -0.03], [1.2, -0.012], [1.16, 0.022], [0.96, 0.05]].map(([x, yy]) => new THREE.Vector2(x * r, yy));
        const ga = geo(new THREE.LatheGeometry(perfil, 56)), p = ga.attributes.position; for (let i = 0; i < p.count; i++) { const f = Math.max(0, p.getZ(i) / (r * 1.2)); p.setZ(i, p.getZ(i) * (1 + 0.16 * f)); p.setY(i, p.getY(i) - 0.03 * f); } ga.computeVertexNormals(); poe(ga, m, V(), t);
        gomo(0, 0.055, 0.27, m); gomo(-0.42, 0.034, 0.07, m); gomo(0.42, 0.034, 0.07, m);
        ponto(V(0, alto * 0.34, r * 0.975), 0.082, t).rotation.x = -0.4;
      }
      const reto = bone && a.forma === 'almofada'; // na cabeça reta, a aba sobe para não entrar no pelo
      return { grupo, lixo, direita: V(r * 0.94 + 0.07, y + 0.16, z + 0.5), dura: 1.7,
        // Duas batidinhas: o chapéu afunda um nada e volta.
        mexer: (k, s, b) => { const toc = k * Math.max(0, Math.sin(s * 13)) * 0.02; t.position.y = y - toc + (reto ? 0.035 : 0); t.rotation.set((reto ? -0.26 : -0.1) + b * 0.1, 0, 0.05 + b * 0.35 - toc * 1.6); } };
    }
    case 'oculos': {
      const m = vinil(a.pelo === 'tinta' || a.pelo === 'marrom' ? 0xffb22e : TINTA, 1), [e, d] = L.olhos, R = Math.min(e.r * 1.15, d.p.x - 0.012), z = e.r * 1.12;
      for (const o of L.olhos) {
        const p = V(o.p.x, o.p.y + 0.012, o.p.z + z); poe(geo(new THREE.TorusGeometry(R, 0.03, 14, 48)), m, p).rotation.y = o.p.x * 0.35;
        const v = poe(FORMA.circulo(), vidro(), p); v.scale.setScalar(R); v.rotation.y = o.p.x * 0.35; v.renderOrder = 8;
        // A haste entra no pelo logo atrás do aro, como se fosse até a orelha.
        const l = Math.sign(o.p.x), canto = V(o.p.x + l * R * 0.97, o.p.y + 0.05, p.z - 0.03);
        tubo([canto, V(canto.x + l * 0.07, canto.y, canto.z - 0.14), V(canto.x + l * 0.1, canto.y - 0.01, canto.z - 0.5)], 0.024, m);
        ponto(V(canto.x, canto.y, canto.z + 0.03), 0.036);
      }
      tubo([V(e.p.x + R * 0.86, e.p.y + R * 0.5, e.p.z + z + 0.01), V(0, e.p.y + R * 0.66, e.p.z + z + 0.05), V(d.p.x - R * 0.86, d.p.y + R * 0.5, d.p.z + z + 0.01)], 0.026, m);
      return { grupo, lixo, direita: V(d.p.x + R + 0.1, d.p.y - 0.1, d.p.z + z + 0.06), dura: 1.6, mexer: (k, s) => { grupo.position.y = k * 0.03 * (0.6 + 0.4 * Math.sin(s * 9)); grupo.rotation.x = -k * 0.02; } };
    }
    case 'fone': {
      const m = vinil(cor, 0.8), escuro = vinil(a.pelo === 'tinta' ? 0xe9e6df : 0x33333c), arco: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) { const u = (i / 18) * Math.PI * 0.86 + 0.07 * Math.PI, p = L.sup(Math.cos(u), Math.sin(u), -0.1), n = p.clone().setZ(0).normalize(); arco.push(p.addScaledVector(n, P * 0.42 + 0.035)); }
      const faixa = tubo(arco, 0.05, escuro); faixa.renderOrder = 4;
      for (const l of [-1, 1]) {
        const p = L.sup(l, 0.3, 0.02), c = new THREE.Group(); c.position.set(p.x + l * (P * 0.5 + 0.05), p.y, p.z); c.rotation.y = l * Math.PI / 2; grupo.add(c);
        const gc = geo(placa(new THREE.Shape().absarc(0, 0, 0.17, 0, Math.PI * 2, false) as THREE.Shape, 0.07, 0.05)); poe(gc, m, V(0, 0, 0.06), c);
        const esp = poe(bola, escuro, V(0, 0, -0.03), c); esp.scale.set(0.225, 0.225, 0.075);
        ponto(V(0, 0, 0.145), 0.075, c, cor === CORAL ? vinil(BRANCO) : pontoCoral());
      }
      const lado = L.sup(1, 0.3, 0.02);
      return { grupo, lixo, direita: V(lado.x + P * 0.5 + 0.1, lado.y - 0.1, lado.z + 0.26), dura: 4.6, mexer: (_k, _s, b) => { grupo.rotation.z = b * 0.12; } };
    }
    default: return null;
  }
}
