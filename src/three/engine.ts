import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildGroup, type SceneSpec } from './models';
import { floorTex, skyTex } from './textures';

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
  view(preset: 'iso' | 'top' | 'front' | 'side'): void;
  setAutoRotate(on: boolean): void;
  snapshot(maxW?: number): string;
  dispose(): void;
};

export function createViewer(host: HTMLElement, opts: { dark?: boolean } = {}): Viewer {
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
  let hour = 10, lampLevel = 1, night = false, xray = false;
  const center = new THREE.Vector3();

  function disposeObj(o: THREE.Object3D) {
    o.traverse((x) => {
      const m = x as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }

  function applyLight() {
    // Sol: nasce no leste (+x) às 6h, se põe no oeste às 18h; inclinado para o norte.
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
    scene.background = skyTex(night, !!opts.dark && !night);
    scene.environmentIntensity = night ? 0.15 : 0.3 + elev * 0.25;
    (ground.material as THREE.MeshStandardMaterial).color.set(night ? '#5A6A58' : '#C9D8BE');
    const cam = sun.shadow.camera as THREE.OrthographicCamera;
    cam.left = cam.bottom = -radius * 1.4; cam.right = cam.top = radius * 1.4; cam.near = 0.5; cam.far = R * 3;
    cam.updateProjectionMatrix();
    applyLamps();
  }

  function applyLamps() {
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
    if (content) { scene.remove(content); disposeObj(content); }
    const built = buildGroup(spec);
    content = built.group; covers = built.covers; lamps = built.lamps;
    scene.add(content);
    // Enquadra a estrutura, não a paisagem ao redor.
    const box = new THREE.Box3();
    content.children.forEach((ch) => { if (!ch.userData.decor) box.expandByObject(ch); });
    if (box.isEmpty()) box.setFromObject(content);
    if (spec.site) { const s = spec.site; box.union(new THREE.Box3(new THREE.Vector3(-s.w / 2, 0, -s.d / 2), new THREE.Vector3(s.w / 2, 1, s.d / 2))); }
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const firstFrame = center.lengthSq() === 0 && radius === 10;
    center.set(c.x, Math.min(c.y, size.y * 0.35), c.z);
    radius = Math.max(2.5, Math.hypot(size.x, size.z) / 2, size.y * 0.9);
    controls.target.copy(center);
    controls.maxDistance = radius * 10;
    controls.minDistance = Math.max(0.6, radius * 0.15);
    setXray(xray);
    applyLight();
    if (firstFrame || !camera.userData.placed) { view('iso'); camera.userData.placed = true; }
  }

  function view(preset: 'iso' | 'top' | 'front' | 'side') {
    const d = radius * (preset === 'top' ? 2.4 : 2.05);
    const dir = preset === 'top' ? new THREE.Vector3(0.001, 1, 0.001) : preset === 'front' ? new THREE.Vector3(0, 0.35, 1) : preset === 'side' ? new THREE.Vector3(1, 0.35, 0) : new THREE.Vector3(1, 0.75, 1.1);
    camera.position.copy(center).add(dir.normalize().multiplyScalar(d));
    controls.target.copy(center);
    controls.update();
  }

  function setXray(on: boolean) {
    xray = on;
    covers.forEach((c) => { c.visible = !on; });
  }

  let raf = 0, alive = true;
  const resize = () => {
    const w = host.clientWidth || 800, h = host.clientHeight || 600;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  const loop = () => {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    controls.update();
    renderer.render(scene, camera);
  };
  loop();

  return {
    setScene,
    setTime(h) { hour = Math.max(0, Math.min(24, h)); applyLight(); },
    setXray,
    setLamps(level) { lampLevel = Math.max(0, Math.min(1, level)); applyLamps(); },
    setLampOn(i, on) { if (lamps[i]) { lamps[i].on = on; applyLamps(); } },
    view,
    setAutoRotate(on) { controls.autoRotate = on; controls.autoRotateSpeed = 0.8; },
    snapshot(maxW = 1600) {
      renderer.render(scene, camera);
      const src = renderer.domElement;
      const k = Math.min(1, maxW / src.width);
      const c = document.createElement('canvas');
      c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
      c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
      if (content) disposeObj(content);
      envTex.dispose(); pmrem.dispose(); renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
