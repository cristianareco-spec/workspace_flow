import * as THREE from 'three';

/** Texturas geradas por código (sem arquivos externos): pisos, telha, painel solar, céu. */
const cache = new Map<string, THREE.Texture>();

function rnd(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function canvasTex(key: string, size: number, draw: (g: CanvasRenderingContext2D, n: number) => void, repeat = true): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit as THREE.CanvasTexture;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

function noise(g: CanvasRenderingContext2D, n: number, base: string, dots: string[], count: number, rmin: number, rmax: number, seed: number) {
  g.fillStyle = base; g.fillRect(0, 0, n, n);
  const r = rnd(seed);
  for (let i = 0; i < count; i++) {
    g.fillStyle = dots[Math.floor(r() * dots.length)];
    g.globalAlpha = 0.25 + r() * 0.5;
    const s = rmin + r() * (rmax - rmin);
    g.beginPath(); g.arc(r() * n, r() * n, s, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

/** Textura de 1 m × 1 m (repetir pelo tamanho em metros). */
export function floorTex(kind: string): THREE.CanvasTexture {
  switch (kind) {
    case 'grama': return canvasTex('grama', 256, (g, n) => {
      noise(g, n, '#5F8F3A', ['#4E7C2E', '#74A447', '#3F6B26', '#86B356'], 2600, 0.6, 2.2, 3);
    });
    case 'brita': return canvasTex('brita', 256, (g, n) => noise(g, n, '#A9A49B', ['#8C877E', '#C4BFB6', '#77736C', '#D6D2CA'], 1800, 1.5, 4.5, 5));
    case 'concreto': return canvasTex('concreto', 256, (g, n) => {
      noise(g, n, '#BDBAB4', ['#A9A6A0', '#CFCCC6', '#B3B0AA'], 1400, 0.5, 2.5, 7);
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; g.strokeRect(1, 1, n - 2, n - 2);
    });
    case 'deck': return canvasTex('deck', 256, (g, n) => {
      const r = rnd(9);
      for (let i = 0; i < 6; i++) {
        const y = (i * n) / 6;
        g.fillStyle = ['#9A6A43', '#8E6039', '#A5744B'][i % 3]; g.fillRect(0, y, n, n / 6);
        for (let k = 0; k < 30; k++) { g.strokeStyle = `rgba(60,35,15,${0.08 + r() * 0.12})`; g.beginPath(); const yy = y + r() * (n / 6); g.moveTo(0, yy); g.lineTo(n, yy + (r() - 0.5) * 6); g.stroke(); }
        g.fillStyle = 'rgba(40,25,10,.55)'; g.fillRect(0, y + n / 6 - 2, n, 2);
      }
    });
    case 'agua': return canvasTex('agua', 128, (g, n) => noise(g, n, '#4FA3C7', ['#6CC0E0', '#3B8DB3'], 300, 2, 6, 2));
    default: return canvasTex('terra', 256, (g, n) => noise(g, n, '#7A5A3E', ['#6A4C33', '#8A694B', '#5B402A', '#94765A'], 2400, 0.6, 2.6, 11));
  }
}

/** Telha trapezoidal: faixas a cada 25 cm (mapa de relevo). */
export function ribTex(): THREE.CanvasTexture {
  return canvasTex('rib', 128, (g, n) => {
    const grd = g.createLinearGradient(0, 0, n, 0);
    for (let i = 0; i <= 4; i++) { grd.addColorStop(i / 4, '#000'); if (i < 4) { grd.addColorStop(i / 4 + 0.04, '#fff'); grd.addColorStop(i / 4 + 0.2, '#fff'); grd.addColorStop(i / 4 + 0.24, '#000'); } }
    g.fillStyle = grd; g.fillRect(0, 0, n, n);
  });
}

/** Lona: trama leve. */
export function fabricTex(): THREE.CanvasTexture {
  return canvasTex('fabric', 128, (g, n) => {
    g.fillStyle = '#F4F2EC'; g.fillRect(0, 0, n, n);
    g.strokeStyle = 'rgba(0,0,0,.04)';
    for (let i = 0; i < n; i += 3) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, n); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(n, i); g.stroke(); }
  });
}

/** Painel solar: 6 × 12 células azul-escuras com barramentos prateados. */
export function solarTex(): THREE.CanvasTexture {
  return canvasTex('solar', 512, (g, n) => {
    g.fillStyle = '#D9DDE2'; g.fillRect(0, 0, n, n);
    const cols = 6, rows = 12, pad = 10, gap = 3;
    const cw = (n - pad * 2 - gap * (cols - 1)) / cols, ch = (n - pad * 2 - gap * (rows - 1)) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = pad + i * (cw + gap), y = pad + j * (ch + gap);
      const grd = g.createLinearGradient(x, y, x + cw, y + ch);
      grd.addColorStop(0, '#1B2B4F'); grd.addColorStop(1, '#0F1A33');
      g.fillStyle = grd; g.fillRect(x, y, cw, ch);
      g.fillStyle = 'rgba(200,210,225,.35)';
      for (let b = 1; b <= 3; b++) g.fillRect(x + (b * cw) / 4 - 0.6, y, 1.2, ch);
    }
  }, false);
}

/** Céu em degradê (dia ou noite). */
export function skyTex(night: boolean, dark: boolean): THREE.CanvasTexture {
  const key = `sky-${night}-${dark}`;
  return canvasTex(key, 256, (g, n) => {
    const grd = g.createLinearGradient(0, 0, 0, n);
    if (night) { grd.addColorStop(0, '#060A18'); grd.addColorStop(0.6, '#111A33'); grd.addColorStop(1, '#1B2440'); }
    else if (dark) { grd.addColorStop(0, '#2B3A55'); grd.addColorStop(0.65, '#5B6B85'); grd.addColorStop(1, '#8794A8'); }
    else { grd.addColorStop(0, '#9CC3E6'); grd.addColorStop(0.6, '#DCEAF5'); grd.addColorStop(1, '#F6F8FA'); }
    g.fillStyle = grd; g.fillRect(0, 0, n, n);
    if (night) { const r = rnd(4); g.fillStyle = '#fff'; for (let i = 0; i < 160; i++) { g.globalAlpha = r() * 0.8; g.fillRect(r() * n, r() * n * 0.6, 1, 1); } g.globalAlpha = 1; }
  }, false);
}

export function disposeTextures() {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}
