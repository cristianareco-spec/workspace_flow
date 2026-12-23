import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildGroup, type SceneSpec } from './models';
import { buildHouse, type Anchor, type HouseSpec } from './house';
import { acertoVisto, alcaNaMao, cabe, enquadrar, janelaDe } from './mira';
import { floorTex, sheetTex, skyTex } from './textures';

export type Style3D = 'realista' | 'maquete' | 'traco' | 'azul' | 'zonas';
export type LabelMode = 'off' | 'rooms' | 'pins' | 'all';

/**
 * Visualizador 3D realista: luz do sol pela hora do dia, sombras suaves, reflexos (ambiente de estúdio gerado
 * por código), noite com luminárias acesas, raio-X (esconde fechamentos) e captura em PNG.
 */
export type Viewer = {
  setScene(spec: SceneSpec): void;
  setTime(hour: number): void;
  setXray(on: boolean): void;
  setLamps(level: number): void;
  setLampOn(index: number, on: boolean): void;
  view(preset: 'iso' | 'top' | 'front' | 'side' | 'planta'): void;
  setAutoRotate(on: boolean): void;
  /** `foto`: JPEG, umas dez vezes mais leve que o PNG. É a que fica guardada no card. */
  snapshot(maxW?: number, foto?: boolean): string;
  dispose(): void;
  /** Casa em camadas a partir da planta. */
  setHouse(h: HouseSpec): void;
  setStyle(s: Style3D): void;
  setExplode(t: number): void;
  setLayer(name: string, visible: boolean): void;
  setCut(on: boolean): void;
  setLabels(mode: LabelMode): void;
  focus(x: number, z: number, r?: number): void;
  onPick(cb: ((id: string) => void) | null): void;
  /** Cena pronta, montada fora (projeto de casa). Depois do primeiro enquadramento a câmera só anda se a casa inteira aparecia e deixaria de aparecer, ou se a vista (`quadro`) mudou. */
  setGrupo(g: GrupoPronto): void;
  /** Clique numa peça da cena pronta: o id vem de `userData.peca`; null quando o clique cai fora. */
  onPeca(cb: ((id: string | null) => void) | null): void;
  /** Contorna a peça escolhida. */
  destacar(id: string | null): void;
  /** Deixa puxar a peça escolhida com a mão. Fora dela, arrastar continua girando a câmera. */
  onArrasto(cb: Arrasto | null): void;
  /** Larga a peça que está na mão, sem valer. Diz se havia uma. */
  largar(): boolean;
};
/** Quem recebe a mão no 3D. Os lugares vêm em metros do chão: `x` e `z` da cena são o `x` e o `y` da planta. */
export type Arrasto = {
  /** A peça sai do lugar puxada por ela mesma, só pelas alças, ou não sai? */ pode: (id: string) => 'peca' | 'alca' | null;
  /** Porta e janela correm no plano da parede: devolve a parede em que a peça está ou, com `outra`, essa, se a peça puder ir para lá. `u`: o rumo dela na planta. */
  parede: (id: string, outra?: string) => { id: string; u: [number, number] } | null;
  /** `ini`: onde a mão pegou; `sobe`: quantos metros ela subiu; `na`: a parede que está debaixo dela; `p`: onde está agora; `raio`: quantos metros valem 12 pixels ali; `tela`: o ponteiro dentro do 3D. */
  anda: (g: { id: string; pega: string; ini: [number, number]; sobe: number; na?: string }, p: [number, number], op: { solto: boolean; raio: number; tela: [number, number] }) => void;
  /** Largou. `valeu` é falso quando a pessoa desistiu no meio. */ fim: (valeu: boolean) => void;
};
export type GrupoPronto = { group: THREE.Group; lamps: { pos: THREE.Vector3; mesh: THREE.Mesh; color: string; on: boolean }[]; /** empilhada, separada, só um pavimento */ quadro?: string; /** peça ainda na mão: a câmera espera soltar para enquadrar de novo */ rascunho?: boolean };

/** Materiais e texturas que um pedaço da cena usa, contando os que o estilo trocou por outros. */
function usadosEm(o: THREE.Object3D | null) {
  const s = new Set<THREE.Material | THREE.Texture>();
  o?.traverse((x) => {
    for (const m of [(x as THREE.Mesh).material, (x.userData.orig as { mat?: THREE.Material } | undefined)?.mat].flat()) {
      if (!m || s.has(m)) continue;
      s.add(m); for (const v of Object.values(m)) if (v instanceof THREE.Texture) s.add(v);
    }
  });
  return s;
}

/** Disco de puxar, igual ao da planta: liso estica, com setas leva a peça inteira. */
function disco(cor: string, leva: boolean) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = 96;
  g.beginPath(); g.arc(48, 48, 41, 0, 7); g.fillStyle = '#FFFFFF'; g.fill(); g.lineWidth = leva ? 6 : 12; g.strokeStyle = cor; g.stroke();
  if (leva) { g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (const [x, y] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const p = (a: number, b: number): [number, number] => [48 + x * a - y * b, 48 + y * a + x * b]; g.moveTo(48, 48); g.lineTo(...p(24, 0)); g.moveTo(...p(15, 9)); g.lineTo(...p(24, 0)); g.lineTo(...p(15, -9)); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createViewer(host: HTMLElement, opts: { dark?: boolean; /** pixels tapados pelos botões em cima e embaixo, na hora de enquadrar */ margem?: () => { topo: number; base: number } } = {}): Viewer {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.screenSpacePanning = true;

  const hemi = new THREE.HemisphereLight('#DCEBFF', '#6B5A44', 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF4E0', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  // Chão ao redor (grama).
  const gt = floorTex('grama').clone(); gt.needsUpdate = true; gt.repeat.set(120, 120);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(240, 64), new THREE.MeshStandardMaterial({ map: gt, roughness: 1, color: '#C9D8BE' }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);

  let content: THREE.Group | null = null;
  let covers: THREE.Object3D[] = [];
  let lamps: { pos: THREE.Vector3; mesh: THREE.Mesh; color: string; on: boolean }[] = [];
  const pointLights: THREE.PointLight[] = [];
  let radius = 10;
  let hourSet = 10, lampLevel = 1, night = false, xray = false;
  let style: Style3D = 'realista';
  const center = new THREE.Vector3();

  const sobras = new Set<THREE.Material | THREE.Texture>();
  /** Tira da cena o conteúdo de agora e põe o novo. */
  function trocar<G extends THREE.Group | null>(novo: G): G {
    usadosEm(content).forEach((m) => sobras.add(m));
    content?.traverse((x) => (x as THREE.Mesh).geometry?.dispose());
    content?.removeFromParent();
    if (novo) scene.add(novo);
    return novo;
  }
  /**
   * Material e textura são de uso comum (ficam guardados de uma vista para outra) e cada renderizador deixa um ouvinte neles:
   * sem soltar tudo no fim, a vista fechada nunca sai da memória. Enquanto está aberta, o que saiu de cena fica de reserva,
   * porque costuma voltar (telhado, móveis, pavimento) e compilar de novo trava a tela. Outra vista aberta que use o mesmo
   * material sobe a cópia dela de novo.
   */
  function limpar(reserva = 0) {
    if (sobras.size <= reserva) return;
    const fica = usadosEm(content);
    sobras.forEach((m) => { if (!fica.has(m)) m.dispose(); }); sobras.clear();
  }

  function applyLight() {
    // Sol: nasce no leste (+x) às 6h, se põe no oeste às 18h; inclinado para o norte.
    // Nos estilos de prancha (maquete, traço, azul, zonas) a luz é sempre a de fim de manhã.
    const hour = style === 'realista' ? hourSet : 10.5;
    const t = (hour - 6) / 12;
    const elev = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    night = hour < 6.2 || hour > 17.8;
    const az = Math.PI * t;
    const R = radius * 3;
    sun.position.set(center.x + Math.cos(az) * R, center.y + Math.max(0.05, elev) * R, center.z - R * 0.35);
    sun.target.position.copy(center);
    const golden = Math.max(0, 1 - elev * 2.2);
    sun.color.setRGB(1, 0.93 - golden * 0.25, 0.85 - golden * 0.45);
    sun.intensity = night ? 0 : 0.6 + elev * 2.6;
    sun.castShadow = !night;
    hemi.intensity = night ? 0.12 : 0.25 + elev * 0.4;
    hemi.color.set(night ? '#2A3A66' : '#DCEBFF');
    renderer.toneMappingExposure = night ? 1.25 : 0.92;
    const ceu = style === 'realista' ? skyTex(night, !!opts.dark && !night) : null;
    if (ceu) sobras.add(ceu);
    scene.background = ceu ?? new THREE.Color(BG[style]);
    scene.environmentIntensity = night ? 0.15 : 0.3 + elev * 0.25;
    (ground.material as THREE.MeshStandardMaterial).color.set(night ? '#5A6A58' : '#C9D8BE');
    if (style === 'traco') { hemi.intensity = 1.1; scene.environmentIntensity = 0.6; sun.intensity = 1.2; renderer.toneMappingExposure = 1; }
    if (style === 'maquete' || style === 'azul') { renderer.toneMappingExposure = 0.78; hemi.intensity = 0.55; sun.intensity = 1.7; }
    if (style === 'zonas') { hemi.intensity = 0.35; scene.environmentIntensity = 0.2; sun.intensity = 0.9; }
    const cam = sun.shadow.camera as THREE.OrthographicCamera;
    cam.left = cam.bottom = -radius * 1.4; cam.right = cam.top = radius * 1.4; cam.near = 0.5; cam.far = R * 3;
    cam.updateProjectionMatrix();
    applyLamps();
  }

  function applyLamps() {
    const hour = style === 'realista' ? hourSet : 10.5;
    const lit = night || hour < 7.5 || hour > 16.5;
    const k = lit ? lampLevel : 0;
    lamps.forEach((l) => {
      const m = l.mesh.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = l.on ? k * 3.2 : 0;
    });
    // Até 10 luzes reais (as demais só brilham), escolhidas espalhadas.
    const on = lamps.filter((l) => l.on);
    const step = Math.max(1, Math.ceil(on.length / 10));
    const chosen = on.filter((_, i) => i % step === 0).slice(0, 10);
    pointLights.forEach((p, i) => {
      const l = chosen[i];
      p.visible = !!l && k > 0;
      if (l) { p.position.copy(l.pos).add(new THREE.Vector3(0, -0.15, 0)); p.color.set(l.color); p.intensity = k * 14 * step; p.distance = Math.max(6, radius * 0.9); }
    });
  }

  for (let i = 0; i < 10; i++) { const p = new THREE.PointLight('#FFD9A0', 0, 10, 1.6); p.visible = false; pointLights.push(p); scene.add(p); }

  function setScene(spec: SceneSpec) {
    leaveHouse(); style = 'realista';
    const built = buildGroup(spec);
    content = trocar(built.group); covers = built.covers; lamps = built.lamps;
    // Enquadra a estrutura, não a paisagem ao redor.
    const box = new THREE.Box3();
    content.children.forEach((ch) => { if (!ch.userData.decor) box.expandByObject(ch); });
    if (box.isEmpty()) box.setFromObject(content);
    if (spec.site) { const s = spec.site; box.union(new THREE.Box3(new THREE.Vector3(-s.w / 2, 0, -s.d / 2), new THREE.Vector3(s.w / 2, 1, s.d / 2))); }
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const firstFrame = center.lengthSq() === 0 && radius === 10;
    const prev = radius;
    center.set(c.x, Math.min(c.y, size.y * 0.35), c.z);
    radius = Math.max(2.5, Math.hypot(size.x, size.z) / 2, size.y * 0.9);
    // Mudou muito de tamanho (outro tipo de estrutura): reenquadra.
    if (Math.abs(radius - prev) / prev > 0.35) camera.userData.placed = false;
    controls.target.copy(center);
    controls.maxDistance = radius * 10;
    controls.minDistance = Math.max(0.6, radius * 0.15);
    setXray(xray);
    applyLight();
    if (firstFrame || !camera.userData.placed) { view('iso'); camera.userData.placed = true; }
  }

  /* ---------- cena pronta (projeto de casa): clique na peça e contorno ---------- */
  let pecaCb: ((id: string | null) => void) | null = null, destaque: string | null = null;
  // A mesma cor de escolha da planta. `toneMapped`: a luz da cena não muda a cor da marca.
  const tinta = getComputedStyle(host).getPropertyValue('--accent').trim(), viva = /^(#|rgb|hsl)/.test(tinta) ? tinta : '#D93A17';
  const contorno = new THREE.LineBasicMaterial({ color: viva, depthTest: false, transparent: true, opacity: 0.95, toneMapped: false });
  const pecaDe = (o: THREE.Object3D | null): string | null => { for (let x = o; x; x = x.parent) if (x.userData.peca) return x.userData.peca as string; return null; };
  function contornar() {
    const velhos: THREE.Object3D[] = []; porAlcas([]);
    content?.traverse((o) => { if (o.userData.contorno) velhos.push(o); });
    velhos.forEach((o) => { o.removeFromParent(); (o as THREE.LineSegments).geometry.dispose(); });
    if (!destaque || !content) return;
    const alvos: THREE.Object3D[] = [];
    content.traverse((o) => { if (o.userData.peca === destaque) alvos.push(o); });
    for (const o of alvos) {
      const ms: THREE.Mesh[] = [];
      o.traverse((x) => { if ((x as THREE.Mesh).isMesh && !x.userData.semContorno) ms.push(x as THREE.Mesh); });
      // Peça de uma malha só: arestas de verdade. Móvel com muitas partes: a caixa dele.
      if (ms.length === 1) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(ms[0].geometry, 30), contorno); l.userData.contorno = true; l.renderOrder = 20; l.raycast = () => {}; ms[0].add(l); }
      else if (ms.length) {
        const inv = o.matrixWorld.clone().invert(), box = new THREE.Box3(), b1 = new THREE.Box3();
        ms.forEach((m) => { m.geometry.computeBoundingBox(); b1.copy(m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); box.union(b1); });
        const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s.x, s.y, s.z)), contorno);
        l.position.copy(c); l.userData.contorno = true; l.renderOrder = 20; l.raycast = () => {}; o.add(l);
      }
    }
    if (arrasto?.pode(destaque)) porAlcas(alvos.flatMap((o) => Object.entries((o.userData.alcas ?? {}) as Record<string, [number, number, number]>).map(([pega, p]) => ({ pega, em: new THREE.Vector3(...p).applyMatrix4(o.parent!.matrixWorld) }))));
  }

  /* ---------- puxar a peça escolhida ---------- */
  let arrasto: Arrasto | null = null, mao: { de: PointerEvent; ult: PointerEvent; novo: boolean; andou: boolean; id: string; pega: string; ini: [number, number]; /** onde a mão pegou: a altura na tela, a altura na casa, a parede e o plano dela */ saiu: { y: number; alto: number; na?: string; plano: THREE.Plane }; /** de onde a subida se conta agora */ linha: { y: number; alto: number }; na?: { id: string; caixa: THREE.Box3 }; plano: THREE.Plane; raio: number } | null = null;
  const tela = renderer.domElement, alcasG = new THREE.Group(), alcas: { pega: string; s: THREE.Sprite }[] = [], discos = [false, true].map((leva) => new THREE.SpriteMaterial({ map: disco(viva, leva), depthTest: false, depthWrite: false, toneMapped: false, sizeAttenuation: false })), dedoGrosso = matchMedia('(pointer: coarse)').matches;
  scene.add(alcasG);
  /** Metros por pixel a 1 metro da câmera. As alças têm sempre o mesmo tamanho na tela. */
  const porPixel = () => (2 * Math.tan((camera.fov * Math.PI) / 360)) / (host.clientHeight || 600);
  const discoDe = (pega: string) => (pega === 'tudo' ? 30 : 19) * (dedoGrosso ? 1.4 : 1);
  const medirAlcas = () => alcas.forEach(({ pega, s }) => s.scale.setScalar(porPixel() * discoDe(pega)));
  function porAlcas(ps: { pega: string; em: THREE.Vector3 }[]) {
    alcasG.clear(); alcas.length = 0;
    for (const { pega, em } of ps) { const s = new THREE.Sprite(discos[pega === 'tudo' ? 1 : 0]); s.position.copy(em); s.renderOrder = 21; alcasG.add(s); alcas.push({ pega, s }); }
    medirAlcas();
  }
  const raioDe = (e: { clientX: number; clientY: number }) => { const r = tela.getBoundingClientRect(), raio = new THREE.Raycaster(); raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera); return raio; };
  /** O que a mão pega naquele ponto: uma alça ou a própria peça escolhida. */
  function sobMao(e: PointerEvent): { pega: string; em: THREE.Vector3 } | null {
    const pode = destaque && content ? arrasto?.pode(destaque) : null; if (!pode) return null;
    const r = tela.getBoundingClientRect(), naTela = alcas.flatMap(({ pega, s }) => { const q = s.position.clone().project(camera); return q.z < 1 ? [{ pega, em: s.position.clone(), x: ((q.x + 1) / 2) * r.width + r.left, y: ((1 - q.y) / 2) * r.height + r.top, raio: discoDe(pega) / 2, longe: s.position.distanceTo(camera.position) }] : []; });
    const alca = alcaNaMao(naTela, e.clientX, e.clientY, e.pointerType === 'touch' ? 26 : 14);
    if (alca || pode === 'alca') return alca;
    // O azulejo é do cômodo e cobre a parede: com a parede escolhida, pegar no azulejo é pegar nela.
    const hs = raioDe(e).intersectObject(content!, true), visto = acertoVisto(hs), hit = visto && hs.find((h) => h.distance < visto.distance + 0.06 && pecaDe(h.object) === destaque);
    return hit ? { pega: 'tudo', em: hit.point } : null;
  }
  const planoDa = (u: [number, number], p: THREE.Vector3) => new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(-u[1], 0, u[0]), p);
  /**
   * O plano onde a mão corre. Porta e janela correm no plano da parede, a não ser que ela esteja de quina ou que a casa seja vista de cima:
   * de cima a altura não aparece, e a peça só corre de lado, como na planta. O resto corre no plano do chão, na altura em que a mão pegou.
   * Com a câmera quase deitada esse plano some: a peça corre de lado, de frente para quem olha.
   */
  function planoDaMao(raio: THREE.Ray, em: THREE.Vector3, u?: [number, number]): THREE.Plane {
    const olha = camera.getWorldDirection(new THREE.Vector3()), desce = Math.abs(raio.direction.y), deCima = Math.abs(olha.y) > 0.87 || desce > 0.94, parede = u && !deCima && planoDa(u, em);
    if (parede && Math.abs(raio.direction.dot(parede.normal)) > 0.12) return parede;
    return new THREE.Plane().setFromNormalAndCoplanarPoint(desce < 0.12 ? olha.setY(0).normalize() : new THREE.Vector3(0, 1, 0), em);
  }
  /** Onde a parede está na cena, com uma folga para a mão que passa um pouco da borda. */
  const caixaDaParede = (id: string) => { const b = new THREE.Box3(); content?.traverse((o) => { if ((o as THREE.Mesh).isMesh && pecaDe(o) === id) b.expandByObject(o); }); return b.expandByScalar(0.25); };
  const aoPegar = (e: PointerEvent) => {
    if (mao) {
      if (e.pointerType !== 'touch') return;
      // Segundo dedo: a pessoa quer o zoom. A peça volta para o lugar, e a câmera recebe também o primeiro dedo, que não tinha visto.
      const { pointerId, pointerType, isPrimary, clientX, clientY } = mao.ult; largar();
      devolvendo = true; tela.dispatchEvent(new PointerEvent('pointerdown', { pointerId, pointerType, isPrimary, clientX, clientY, button: 0, buttons: 1, bubbles: true })); devolvendo = false;
      return;
    }
    if (devolvendo || e.button !== 0 || !e.isPrimary) return;
    const g = sobMao(e); if (!g) return;
    const raio = raioDe(e).ray, w = g.pega === 'tudo' ? arrasto!.parede(destaque!) : null, plano = planoDaMao(raio, g.em, w?.u), q = raio.intersectPlane(plano, new THREE.Vector3());
    if (!q) return;
    const saiu = { y: e.clientY, alto: q.y, na: w?.id, plano };
    mao = { de: e, ult: e, novo: false, andou: false, id: destaque!, pega: g.pega, ini: [q.x, q.z], saiu, linha: saiu, ...(w ? { na: { id: w.id, caixa: caixaDaParede(w.id) } } : {}), plano, raio: Math.min(0.6, Math.max(0.04, 12 * porPixel() * camera.position.distanceTo(g.em))) };
    controls.enabled = false; tela.setPointerCapture(e.pointerId);
  };
  let devolvendo = false;
  /** A mão está no ponto em que pegou, ou tremeu ali. */
  const noInicio = (e: PointerEvent) => Math.hypot(e.clientX - mao!.de.clientX, e.clientY - mao!.de.clientY) < (e.pointerType === 'touch' ? 10 : 4);
  const aoMover = (e: PointerEvent) => {
    if (!mao) { if (e.pointerType === 'mouse' && !e.buttons && arrasto) tela.style.cursor = sobMao(e) ? 'move' : ''; return; }
    if (e.pointerId !== mao.de.pointerId) return;
    // O botão soltou onde o navegador não viu: não vem pointerup.
    if (!(e.buttons & 1)) { soltar(mao.andou); return; }
    if (!mao.andou && noInicio(e)) return;
    mao.andou = mao.novo = true; mao.ult = e; tela.style.cursor = 'grabbing';
  };
  /** A altura, no plano em que a mão corre, de quem estivesse na mesma coluna da tela, em `y`. */
  const alturaEm = (e: PointerEvent, y: number) => raioDe({ clientX: e.clientX, clientY: y }).ray.intersectPlane(mao!.plano, new THREE.Vector3())?.y;
  /** Quanto a mão subiu. Vista de canto, a parede corre inclinada na tela, e a mão na horizontal passaria por subida: só conta o que passa da horizontal ou da linha da parede. */
  function subida(e: PointerEvent, q: THREE.Vector3): number {
    const { y, alto } = mao!.linha, deLado = (alturaEm(e, y) ?? alto) - alto, foi = q.y - alto;
    return foi * deLado > 0 ? Math.sign(foi) * Math.max(0, Math.abs(foi) - Math.abs(deLado)) : foi;
  }
  /**
   * A mão passou para outra parede. Na de onde saiu, ou em linha com ela, o plano é o mesmo: quem volta ao ponto de partida devolve a peça
   * ao lugar. Depois da esquina, a altura continua contada de lá. Numa parede longe na tela (a de trás, vista por cima), ela recomeça dali.
   */
  function outraParede(e: PointerEvent, raio: THREE.Ray, h: THREE.Vector3, w: { id: string; u: [number, number] }): THREE.Vector3 {
    const m = mao!, { saiu } = m, plano = planoDaMao(raio, h, w.u), mesmo = w.id === saiu.na || (Math.abs(plano.normal.dot(saiu.plano.normal)) > 0.999 && (plano.normal.y > 0.5 || Math.abs(saiu.plano.distanceToPoint(h)) < 0.2));
    m.na = { id: w.id, caixa: caixaDaParede(w.id) }; m.plano = mesmo ? saiu.plano : plano;
    const q = (mesmo && raio.intersectPlane(m.plano, new THREE.Vector3())) || h, la = alturaEm(e, saiu.y);
    m.linha = mesmo || (la !== undefined && Math.abs(q.y - la) < 1.5) ? saiu : { y: e.clientY, alto: q.y };
    return q;
  }
  /** Uma vez por quadro: conta onde a mão está. */
  function andar() {
    if (!mao?.novo) return;
    mao.novo = false;
    const { ult: e, plano, id, pega, ini, raio } = mao, raia = raioDe(e), r = tela.getBoundingClientRect(); let q = raia.ray.intersectPlane(plano, new THREE.Vector3());
    if (mao.na) {
      // A porta ou a janela só troca de parede quando a mão está mesmo por cima de outra, e não atrás da de agora: pelo vão de uma porta também se vê a de trás.
      const { na, saiu } = mao, hs = raia.intersectObject(content!, true), visto = acertoVisto(hs), outra = visto && hs.flatMap((h) => { const p = h.distance < visto.distance + 0.06 ? pecaDe(h.object) : null, w = p && arrasto?.parede(id, p); return w && w.id !== na.id ? [{ h, w }] : []; })[0];
      // No ponto de partida vale a parede de onde a peça saiu, mesmo com outra encostada nela.
      if (na.id !== saiu.na && noInicio(e)) { mao.na = { id: saiu.na!, caixa: caixaDaParede(saiu.na!) }; mao.plano = saiu.plano; mao.linha = saiu; q = raia.ray.intersectPlane(saiu.plano, new THREE.Vector3()); }
      else if (outra && !(q && na.caixa.containsPoint(q) && raia.ray.origin.distanceTo(q) < outra.h.distance + 0.3)) q = outraParede(e, raia.ray, outra.h.point.clone(), outra.w);
    }
    if (q && q.distanceTo(center) < radius * 8) arrasto?.anda({ id, pega, ini, sobe: subida(e, q), ...(mao.na ? { na: mao.na.id } : {}) }, [q.x, q.z], { solto: e.shiftKey, raio, tela: [e.clientX - r.left, e.clientY - r.top] });
  }
  function soltar(valeu: boolean) {
    if (!mao) return;
    if (valeu) andar();
    // Largar uma alça sem puxar não é clicar no que está atrás dela.
    if (mao.andou || mao.pega !== 'tudo') desceu = null;
    const andou = mao.andou; mao = null; controls.enabled = true; tela.style.cursor = '';
    if (andou) arrasto?.fim(valeu);
  }
  const aoLargar = (e: PointerEvent) => { if (mao && e.pointerId === mao.de.pointerId) soltar(mao.andou && e.type === 'pointerup'); };
  function largar() { const tinha = !!mao; soltar(false); return tinha; }
  // Saiu da janela ou da aba com a peça na mão: ninguém conta quando ela soltou.
  const aoSair = () => { largar(); }, aoEsconder = () => { if (document.hidden) largar(); };
  // Na descida, antes da câmera: quem pega a peça não gira a casa.
  host.addEventListener('pointerdown', aoPegar, true); host.addEventListener('pointerup', aoLargar, true); host.addEventListener('pointercancel', aoLargar, true);
  tela.addEventListener('pointermove', aoMover); window.addEventListener('blur', aoSair); document.addEventListener('visibilitychange', aoEsconder);

  /** Caixa da casa, sem o que está em volta. */
  const caixa = new THREE.Box3();
  let quadro = '', cabiaAntes: boolean | null = null;
  /** Põe a casa inteira na tela, olhando do mesmo lado de agora ou da direção pedida. */
  function mirar(dir = camera.position.clone().sub(controls.target), anda = false) {
    const { alvo, pos } = enquadrar(caixa, dir, camera, opts.margem && janelaDe(opts.margem(), host.clientHeight || 600));
    if (anda && !matchMedia('(prefers-reduced-motion: reduce)').matches) { tween = { t0: controls.target.clone(), t1: alvo, p0: camera.position.clone(), p1: pos, k: 0 }; return; }
    tween = null; controls.target.copy(alvo); camera.position.copy(pos); controls.update();
  }
  // Quem pega a câmera no meio do caminho fica com ela.
  controls.addEventListener('start', () => { if (camera.userData.grupo) tween = null; });
  function setGrupo(g: GrupoPronto) {
    // Com a câmera ainda andando, vale o lugar aonde ela vai.
    if (tween && camera.userData.grupo) { controls.target.copy(tween.t1); camera.position.copy(tween.p1); tween = null; controls.update(); }
    const cabia = cabiaAntes ?? (!!camera.userData.grupo && cabe(caixa, camera)), outra = quadro !== (g.quadro ?? ''); quadro = g.quadro ?? '';
    // Com a peça na mão a câmera fica parada: se ela andasse, a peça andaria junto. Enquadra ao soltar, se a casa cabia antes.
    cabiaAntes = g.rascunho ? cabia : null;
    leaveHouse(); style = 'realista';
    content = trocar(g.group); covers = []; lamps = g.lamps;
    content.updateMatrixWorld(true);
    caixa.makeEmpty();
    content.children.forEach((ch) => { if (!ch.userData.decor) caixa.expandByObject(ch); });
    if (caixa.isEmpty()) caixa.set(new THREE.Vector3(-4, 0, -4), new THREE.Vector3(4, 2, 4));
    const size = caixa.getSize(new THREE.Vector3()), c = caixa.getCenter(new THREE.Vector3());
    center.set(c.x, size.y * 0.35, c.z);
    radius = Math.max(4, Math.hypot(size.x, size.z) / 2, size.y * 0.9);
    controls.maxDistance = radius * 12; controls.minDistance = 1;
    if (!camera.userData.grupo) { camera.userData.grupo = true; view('iso'); camera.userData.placed = true; }
    else if (!g.rascunho && cabia && (outra || !cabe(caixa, camera))) mirar(undefined, true);
    applyLight(); contornar();
  }
  let desceu: { x: number; y: number } | null = null;
  const aoDescer = (e: PointerEvent) => { desceu = e.button === 0 ? { x: e.clientX, y: e.clientY } : null; };
  const aoSubir = (e: PointerEvent) => {
    if (!pecaCb || !desceu || !content || Math.hypot(e.clientX - desceu.x, e.clientY - desceu.y) > 5) return;
    const hit = acertoVisto(raioDe(e).intersectObject(content, true));
    pecaCb(hit ? pecaDe(hit.object) : null);
  };
  renderer.domElement.addEventListener('pointerdown', aoDescer);
  renderer.domElement.addEventListener('pointerup', aoSubir);

  function view(preset: 'iso' | 'top' | 'front' | 'side' | 'planta') {
    const d = radius * (preset === 'top' || preset === 'planta' ? 2.5 : 2.3);
    // 'planta' olha de cima com o norte para cima, igual ao desenho 2D.
    const dir = preset === 'planta' ? new THREE.Vector3(0, 1, 0.001) : preset === 'top' ? new THREE.Vector3(0.001, 1, 0.001) : preset === 'front' ? new THREE.Vector3(0, 0.35, 1) : preset === 'side' ? new THREE.Vector3(1, 0.35, 0) : new THREE.Vector3(1, 0.75, 1.1);
    if (camera.userData.grupo) { mirar(dir); return; }
    camera.position.copy(center).add(dir.normalize().multiplyScalar(d));
    controls.target.copy(center);
    controls.update();
  }

  function setXray(on: boolean) {
    xray = on;
    covers.forEach((c) => { c.visible = !on; });
  }

  /* ================= casa em camadas ================= */
  const BG: Record<Style3D, string> = { realista: '#DDE7F0', maquete: '#EEF0F2', traco: '#FAFAF8', azul: '#1D3557', zonas: '#0A0F1C' };
  let house: ReturnType<typeof buildHouse> | null = null;
  let houseSpec: HouseSpec | null = null;
  let sheets: Partial<Record<'papel' | 'azul', THREE.Texture>> = {};
  let sheet: THREE.Mesh | null = null;
  let explodeT = 0, explodeCur = 0, cut = false;
  const layerVis: Record<string, boolean> = { terreno: true, fundacao: true, pavimento: true, estrutura: true, telhado: true, instalacoes: false, zonas: false };
  let labelMode: LabelMode = 'off';
  let pickCb: ((id: string) => void) | null = null;
  let tween: { t0: THREE.Vector3; t1: THREE.Vector3; p0: THREE.Vector3; p1: THREE.Vector3; k: number } | null = null;
  const CUT_H = 1.2;

  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2';
  host.appendChild(overlay);
  if (!document.getElementById('v3-lab-css')) {
    const st = document.createElement('style'); st.id = 'v3-lab-css';
    st.textContent = `.v3-lab{position:absolute;left:0;top:0;will-change:transform}
.v3-lab i{position:absolute;left:-1px;bottom:0;width:2px;height:42px;background:linear-gradient(var(--c),transparent);opacity:.9}
.v3-lab u{position:absolute;left:-5px;bottom:-5px;width:10px;height:10px;border-radius:50%;background:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 30%,transparent),0 0 14px var(--c)}
.v3-lab div{position:absolute;bottom:42px;left:0;transform:translateX(-50%);pointer-events:auto;cursor:pointer;white-space:nowrap;padding:5px 10px 6px;border-radius:9px;background:rgba(14,18,28,.82);color:#F2F5FA;font:600 11.5px/1.2 Inter,system-ui,sans-serif;backdrop-filter:blur(6px);border:1px solid color-mix(in srgb,var(--c) 55%,transparent);box-shadow:0 6px 18px rgba(0,0,0,.25)}
.v3-lab div b{display:flex;align-items:center;gap:6px;font-weight:650}
.v3-lab div b:before{content:'';width:7px;height:7px;border-radius:50%;background:var(--c)}
.v3-lab div span{display:block;font-weight:500;font-size:10.5px;opacity:.72;margin-top:2px}
.v3-lab.light div{background:rgba(255,255,255,.92);color:#1E2430;border-color:rgba(0,0,0,.08)}`;
    document.head.appendChild(st);
  }
  const labelEls = new Map<string, { el: HTMLElement; a: Anchor }>();
  function buildLabels() {
    overlay.textContent = ''; labelEls.clear();
    if (!house || labelMode === 'off') return;
    for (const a of house.anchors) {
      if (labelMode === 'rooms' && a.kind !== 'room') continue;
      if (labelMode === 'pins' && a.kind !== 'pin') continue;
      const el = document.createElement('div'); el.className = 'v3-lab' + (style === 'realista' || style === 'maquete' || style === 'traco' ? ' light' : '');
      el.style.setProperty('--c', a.color);
      const card = document.createElement('div');
      const b = document.createElement('b'); b.textContent = a.label; card.appendChild(b);
      if (a.sub) { const sp = document.createElement('span'); sp.textContent = a.sub; card.appendChild(sp); }
      card.addEventListener('click', () => pickCb?.(a.id));
      el.append(document.createElement('i'), document.createElement('u'), card);
      overlay.appendChild(el); labelEls.set(a.id, { el, a });
    }
  }
  const tmpV = new THREE.Vector3();
  function placeLabels() {
    const w = overlay.clientWidth, h = overlay.clientHeight;
    labelEls.forEach(({ el, a }) => {
      a.obj.getWorldPosition(tmpV);
      const roofOn = a.kind === 'room' && explodeCur < 0.05 && !!house?.group.children.find((g) => g.userData.layer === 'telhado' && g.visible && g.children.length);
      const vis = a.obj.parent?.visible !== false && !roofOn;
      tmpV.project(camera);
      if (!vis || tmpV.z > 1 || Math.abs(tmpV.x) > 1.05 || Math.abs(tmpV.y) > 1.05) { el.style.display = 'none'; return; }
      el.style.display = '';
      el.style.transform = `translate(${((tmpV.x + 1) / 2) * w}px,${((1 - tmpV.y) / 2) * h}px)`;
    });
  }

  type Orig = { mat: THREE.Material | THREE.Material[]; sy: number; py: number };
  const orig = (o: THREE.Object3D) => o.userData.orig as Orig | undefined;
  const clayM = new THREE.MeshStandardMaterial({ color: '#F6F4F0', roughness: 0.92 });
  const inkM = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 1, emissive: '#FFFFFF', emissiveIntensity: 0.25 });
  const lineM = new THREE.LineBasicMaterial({ color: '#23262D', transparent: true, opacity: 0.85 });
  const zWall = new THREE.MeshStandardMaterial({ color: '#33405A', roughness: 0.5, transparent: true, opacity: 0.38, depthWrite: false });
  const zSolid = new THREE.MeshStandardMaterial({ color: '#2A3347', roughness: 0.7 });
  const zFloor = new THREE.MeshStandardMaterial({ color: '#121A2A', roughness: 0.8 });
  const zCap = new THREE.MeshStandardMaterial({ color: '#7F95BD', emissive: '#4A6CB0', emissiveIntensity: 0.5 });
  const edgeCache = new Map<string, THREE.EdgesGeometry>();
  let edgesBuilt = false;

  function forMeshes(cb: (m: THREE.Mesh, kind: string) => void) {
    content?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(o as THREE.Object3D).userData.edge) cb(m, o.userData.kind ?? ''); });
  }
  function applyStyle() {
    if (!house) { applyLight(); return; }
    const isTr = (m: THREE.Mesh) => { const om = orig(m)?.mat; return !Array.isArray(om) && !!om && (om as THREE.Material).transparent; };
    if (style === 'traco' && !edgesBuilt) {
      edgesBuilt = true;
      forMeshes((m, k) => {
        if ((m as THREE.InstancedMesh).isInstancedMesh || isTr(m) || !['wall', 'cap', 'frame', 'door', 'furn', 'roof', 'slab', 'floor', 'lamp', 'ac', 'art', 'pendant'].includes(k)) return;
        let eg = edgeCache.get(m.geometry.uuid);
        if (!eg) { eg = new THREE.EdgesGeometry(m.geometry, 35); edgeCache.set(m.geometry.uuid, eg); }
        const ls = new THREE.LineSegments(eg, lineM); ls.userData.edge = true; ls.raycast = () => {};
        m.add(ls);
      });
    }
    content?.traverse((o) => { if (o.userData.edge) o.visible = style === 'traco'; });
    forMeshes((m, k) => {
      const o = orig(m); if (!o) return;
      if (style === 'realista' || k === 'zone' || k === 'pipe' || k === 'lamp' || isTr(m)) { m.material = o.mat; return; }
      if (style === 'zonas') m.material = k === 'floor' || k === 'slab' ? zFloor : k === 'wall' || k === 'glass' ? zWall : k === 'cap' ? zCap : zSolid;
      else if (style === 'traco') m.material = inkM;
      else m.material = k === 'floor' || k === 'site' ? o.mat : clayM; // maquete e azul mantêm os pisos
    });
    // folha da planta sob a casa
    if (sheet) {
      const mode = style === 'azul' ? 'azul' : 'papel';
      (sheet.material as THREE.MeshBasicMaterial).map = sheets[mode] ?? null;
      (sheet.material as THREE.MeshBasicMaterial).needsUpdate = true;
      sheet.visible = style === 'maquete' || style === 'traco' || style === 'azul';
    }
    ground.visible = style === 'realista' && houseSpec?.terrain !== 'bloco';
    applyLayers();
    buildLabels();
  }
  function applyLayers() {
    if (!house) return;
    house.group.children.forEach((g) => {
      const n = g.userData.layer as string;
      let v = layerVis[n] ?? true;
      if (n === 'terreno') v = v && style === 'realista';
      if (n === 'telhado' || n === 'estrutura') v = v && !cut && (style === 'realista' || explodeT > 0) && style !== 'zonas' && !(layerVis.instalacoes && explodeT === 0);
      if (n === 'zonas') v = v || style === 'zonas';
      g.visible = v;
    });
    house.group.traverse((o) => { if (o.userData.util) o.visible = layerVis['util:' + o.userData.util] ?? true; });
  }
  function applyCut() {
    forMeshes((m, k) => {
      const o = orig(m); if (!o) return;
      if (k === 'wall' || k === 'glass' || k === 'frame') {
        const y0 = o.py - o.sy / 2, y1 = o.py + o.sy / 2;
        if (!cut) { m.visible = true; m.scale.y = o.sy; m.position.y = o.py; return; }
        if (y0 >= CUT_H) { m.visible = false; return; }
        const top = Math.min(y1, CUT_H); m.visible = true; m.scale.y = Math.max(0.001, top - y0); m.position.y = (y0 + top) / 2;
      } else if (k === 'cap') {
        m.position.y = cut ? CUT_H + 0.005 : o.py;
      }
    });
    house?.group.traverse((x) => {
      const k = x.userData.kind;
      if ((k === 'lamp' && x.parent?.userData.layer === 'pavimento') || k === 'ac' || k === 'art' || k === 'pendant') x.visible = !cut;
      if (k === 'door' && x.parent?.userData.layer === 'pavimento') x.scale.y = cut ? CUT_H / 2.15 : 1;
    });
  }
  function leaveHouse() {
    house = null; houseSpec = null;
    if (sheet) { scene.remove(sheet); sheet.geometry.dispose(); (sheet.material as THREE.Material).dispose(); sheet = null; }
    Object.values(sheets).forEach((t) => t?.dispose()); sheets = {};
    ground.position.y = 0; ground.visible = true;
    overlay.textContent = ''; labelEls.clear();
    edgesBuilt = false; edgeCache.forEach((g) => g.dispose()); edgeCache.clear();
  }
  function setHouse(h: HouseSpec) {
    leaveHouse();
    const built = buildHouse(h);
    house = built; houseSpec = h;
    content = trocar(built.group); covers = []; lamps = built.lamps;
    content.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) o.userData.orig = { mat: m.material, sy: m.scale.y, py: m.position.y } as Orig; });
    // folha de desenho sob a casa
    const b = built.bounds, W = b.x1 - b.x0, D = b.z1 - b.z0, margin = 3;
    const ps = {
      w: W, d: D, margin,
      rooms: h.rooms.map((r) => ({ x: r.x - b.x0, y: r.y - b.z0, w: r.w, d: r.d, name: r.name })),
      walls: h.walls.filter((w) => !w.glass && !w.pane).map((w) => (w.x1 - w.x0 >= w.y1 - w.y0
        ? { x0: w.x0 - b.x0, y0: (w.y0 + w.y1) / 2 - b.z0, x1: w.x1 - b.x0, y1: (w.y0 + w.y1) / 2 - b.z0 }
        : { x0: (w.x0 + w.x1) / 2 - b.x0, y0: w.y0 - b.z0, x1: (w.x0 + w.x1) / 2 - b.x0, y1: w.y1 - b.z0 })),
    };
    sheets = { papel: sheetTex(ps, 'papel'), azul: sheetTex(ps, 'azul') };
    sheet = new THREE.Mesh(new THREE.PlaneGeometry(W + margin * 2, D + margin * 2), new THREE.MeshBasicMaterial({ map: sheets.papel ?? null }));
    sheet.rotation.x = -Math.PI / 2; sheet.position.set(b.x0 + W / 2, -0.305, b.z0 + D / 2);
    scene.add(sheet);
    ground.position.y = -0.31;
    // enquadramento
    const firstFrame = !camera.userData.house;
    center.set((b.x0 + b.x1) / 2, h.H * 0.3, (b.z0 + b.z1) / 2);
    radius = Math.max(5, Math.hypot(W, D) * 0.62 + 2);
    controls.target.copy(center);
    controls.maxDistance = radius * 10; controls.minDistance = 1.2;
    explodeCur = explodeT;
    applyStyle(); applyCut(); applyLight();
    if (firstFrame) { view('iso'); camera.userData.house = true; camera.userData.placed = true; }
  }
  function stepHouse() {
    if (tween) {
      tween.k = Math.min(1, tween.k + 0.045);
      const e = 1 - Math.pow(1 - tween.k, 3);
      controls.target.lerpVectors(tween.t0, tween.t1, e);
      camera.position.lerpVectors(tween.p0, tween.p1, e);
      if (tween.k >= 1) tween = null;
    }
    if (!house) return;
    if (Math.abs(explodeT - explodeCur) > 0.001) {
      explodeCur += (explodeT - explodeCur) * 0.12;
      if (Math.abs(explodeT - explodeCur) < 0.002) explodeCur = explodeT;
      house.group.children.forEach((g) => { g.position.y = (g.userData.explode ?? 0) * explodeCur; });
      house.group.traverse((o) => { if (o.userData.onlyExploded) o.visible = explodeCur > 0.05; });
      applyLayers();
    }
  }

  let raf = 0, alive = true;
  const resize = () => {
    const w = host.clientWidth || 800, h = host.clientHeight || 600, cabia = !!camera.userData.grupo && cabe(caixa, camera);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix(); medirAlcas();
    // Celular que vira, painel que abre: a casa que aparecia inteira continua inteira.
    if (cabia && !cabe(caixa, camera)) mirar();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  const loop = () => {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    andar(); stepHouse();
    controls.update();
    renderer.render(scene, camera); limpar(400);
    if (labelMode !== 'off' && house) placeLabels();
  };
  loop();

  return {
    setScene,
    setTime(h) { hourSet = Math.max(0, Math.min(24, h)); applyLight(); },
    setXray,
    setLamps(level) { lampLevel = Math.max(0, Math.min(1, level)); applyLamps(); },
    setLampOn(i, on) { if (lamps[i]) { lamps[i].on = on; applyLamps(); } },
    view,
    setAutoRotate(on) { controls.autoRotate = on; controls.autoRotateSpeed = 0.8; },
    snapshot(maxW = 1600, foto = false) {
      renderer.render(scene, camera);
      const src = renderer.domElement;
      const k = Math.min(1, maxW / src.width);
      const c = document.createElement('canvas');
      c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
      c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
      return foto ? c.toDataURL('image/jpeg', 0.85) : c.toDataURL('image/png');
    },
    setHouse,
    setStyle(st) { style = st; applyStyle(); applyLight(); },
    setExplode(t) {
      const nt = Math.max(0, Math.min(1, t));
      if (house && Math.abs(nt - explodeT) > 0.01) {
        // afasta e sobe a câmera para caber as camadas separadas
        const to = center.clone().add(new THREE.Vector3(0, 3.6 * nt, 0));
        const dir = camera.position.clone().sub(controls.target).normalize();
        tween = { t0: controls.target.clone(), t1: to, p0: camera.position.clone(), p1: to.clone().add(dir.multiplyScalar(radius * 2.05 * (1 + 0.55 * nt))), k: 0 };
      }
      explodeT = nt;
    },
    setLayer(name, v) { layerVis[name] = v; applyLayers(); },
    setCut(on) { cut = on; applyCut(); applyLayers(); },
    setLabels(mode) { labelMode = mode; buildLabels(); },
    focus(x, z, r = 3) {
      const to = new THREE.Vector3(x, 0.6, z);
      const dir = camera.position.clone().sub(controls.target).normalize();
      tween = { t0: controls.target.clone(), t1: to, p0: camera.position.clone(), p1: to.clone().add(dir.multiplyScalar(Math.max(4, r * 2.6))), k: 0 };
    },
    onPick(cb) { pickCb = cb; },
    setGrupo,
    onPeca(cb) { pecaCb = cb; },
    destacar(id) { if (id !== destaque) { destaque = id; contornar(); } },
    onArrasto(cb) { arrasto = cb; contornar(); },
    largar,
    dispose() {
      alive = false; overlay.remove(); cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', aoDescer); renderer.domElement.removeEventListener('pointerup', aoSubir);
      arrasto = null; host.removeEventListener('pointerdown', aoPegar, true); host.removeEventListener('pointerup', aoLargar, true); host.removeEventListener('pointercancel', aoLargar, true);
      tela.removeEventListener('pointermove', aoMover); window.removeEventListener('blur', aoSair); document.removeEventListener('visibilitychange', aoEsconder); discos.forEach((m) => { m.map?.dispose(); m.dispose(); });
      leaveHouse(); content = trocar(null); limpar();
      envTex.dispose(); pmrem.dispose(); renderer.dispose();
      // O navegador só aguenta uns 16 contextos e mata o mais antigo, que pode ser o de outra tela 3D: devolve este já.
      renderer.forceContextLoss(); renderer.domElement.remove();
    },
  };
}
