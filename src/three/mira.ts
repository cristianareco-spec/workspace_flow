import * as THREE from 'three';

/** Conta de câmera do projeto de casa: enquadrar a casa inteira e saber qual peça a pessoa viu no clique. Sem tela, dá para testar. */

/** Os oito cantos da caixa. */
export const cantos = (b: THREE.Box3) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));

/** Parte da tela que a casa pode ocupar, de −1 a 1 em cada direção. */
export type Janela = { x0: number; x1: number; y0: number; y1: number };
const JANELA: Janela = { x0: -0.93, x1: 0.93, y0: -0.92, y1: 0.8 };
/** Desconta os botões que ficam por cima do 3D: `topo` e `base` em pixels, numa tela com `alto` pixels. */
export const janelaDe = ({ topo, base }: { topo: number; base: number }, alto: number): Janela => ({ ...JANELA, y0: Math.min(-0.3, Math.max(-0.92, -1 + (2 * (base + 10)) / alto)), y1: Math.max(0.3, Math.min(0.9, 1 - (2 * (topo + 14)) / alto)) });

/** Onde pôr a câmera para a caixa inteira aparecer, olhando pela direção pedida, do maior tamanho que couber. */
export function enquadrar(caixa: THREE.Box3, dir: THREE.Vector3, cam: Pick<THREE.PerspectiveCamera, 'fov' | 'aspect' | 'up'>, J = JANELA): { alvo: THREE.Vector3; pos: THREE.Vector3 } {
  const d = dir.clone().normalize(), f = d.clone().negate(), r = new THREE.Vector3().crossVectors(f, cam.up).normalize(), u = new THREE.Vector3().crossVectors(r, f), ty = Math.tan((cam.fov * Math.PI) / 360), tx = ty * cam.aspect, qs = cantos(caixa), alvo = caixa.getCenter(new THREE.Vector3());
  let L = 0;
  for (let i = 0; i < 8; i++) {
    const vs = qs.map((q) => { const e = q.clone().sub(alvo); return { x: e.dot(r), y: e.dot(u), z: e.dot(f) }; });
    // Cada canto pede uma distância; vale a maior.
    L = Math.max(...vs.flatMap((v) => [v.x / (tx * J.x1), v.x / (tx * J.x0), v.y / (ty * J.y1), v.y / (ty * J.y0)].map((k) => k - v.z)));
    // Centra o que sobrou de espaço e tenta de novo, mais de perto.
    const xs = vs.map((v) => v.x / ((L + v.z) * tx)), ys = vs.map((v) => v.y / ((L + v.z) * ty)), meio = (a: number[], k0: number, k1: number) => (Math.min(...a) + Math.max(...a) - k0 - k1) / 2;
    alvo.addScaledVector(r, meio(xs, J.x0, J.x1) * L * tx).addScaledVector(u, meio(ys, J.y0, J.y1) * L * ty);
  }
  const vs = qs.map((q) => { const e = q.clone().sub(alvo); return { x: e.dot(r), y: e.dot(u), z: e.dot(f) }; });
  L = Math.max(...vs.flatMap((v) => [v.x / (tx * J.x1), v.x / (tx * J.x0), v.y / (ty * J.y1), v.y / (ty * J.y0)].map((k) => k - v.z)));
  return { alvo, pos: alvo.clone().addScaledVector(d, L) };
}

/** A caixa inteira aparece na câmera como ela está? */
export const cabe = (caixa: THREE.Box3, cam: THREE.PerspectiveCamera) => { cam.updateMatrixWorld(); return cantos(caixa).every((q) => { const p = q.project(cam); return p.z < 1 && Math.abs(p.x) <= 1.01 && Math.abs(p.y) <= 1.01; }); };

/** A alça que a mão pega, com tudo em pixels: das que ela toca, a que está desenhada por cima (`longe`: distância até a câmera). Sem nenhuma embaixo dela, a mais perto, até `folga`. */
export function alcaNaMao<T extends { x: number; y: number; raio: number; longe: number }>(alcas: T[], x: number, y: number, folga: number): T | null {
  const ds = alcas.map((a) => ({ a, d: Math.hypot(a.x - x, a.y - y) })), tocadas = ds.filter(({ a, d }) => d <= a.raio).sort((p, q) => p.a.longe - q.a.longe);
  return (tocadas[0] ?? ds.filter(({ d }) => d < folga).sort((p, q) => p.d - q.d)[0])?.a ?? null;
}

const some = (o: THREE.Object3D) => { for (let x: THREE.Object3D | null = o; x; x = x.parent) if (!x.visible) return true; return false; };
const fantasma = (o: THREE.Object3D) => [(o as THREE.Mesh).material].flat().some((m) => !!m?.userData?.fantasma);
/** O que a pessoa viu no clique: através da parede transparente, a peça de trás; se atrás só há chão, a própria parede. */
export function acertoVisto<T extends { object: THREE.Object3D }>(acertos: T[]): T | undefined {
  const hs = acertos.filter((h) => !some(h.object)), cheio = hs.find((h) => !fantasma(h.object));
  return cheio && !cheio.object.userData.fundo ? cheio : hs[0];
}
