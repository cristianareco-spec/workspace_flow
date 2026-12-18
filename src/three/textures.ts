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
    case 'madeira': return canvasTex('madeira', 512, (g, n) => {
      // Piso de madeira clara (tábuas de 16 cm, emendas desencontradas).
      const r = rnd(21), rows = 6;
      for (let i = 0; i < rows; i++) {
        const y = (i * n) / rows, hh = n / rows;
        let x = -r() * n * 0.6;
        while (x < n) {
          const len = n * (0.45 + r() * 0.5);
          const tone = ['#C9A27A', '#D2AE88', '#BF956C', '#D8B793', '#C49A70'][Math.floor(r() * 5)];
          g.fillStyle = tone; g.fillRect(x, y, len, hh);
          for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(110,70,35,${0.05 + r() * 0.1})`; g.lineWidth = 1; g.beginPath(); const yy = y + r() * hh; g.moveTo(x, yy); g.bezierCurveTo(x + len / 3, yy + (r() - 0.5) * 4, x + (2 * len) / 3, yy + (r() - 0.5) * 4, x + len, yy + (r() - 0.5) * 3); g.stroke(); }
          g.fillStyle = 'rgba(70,40,20,.35)'; g.fillRect(x + len - 1, y, 1.5, hh);
          x += len;
        }
        g.fillStyle = 'rgba(70,40,20,.4)'; g.fillRect(0, y + hh - 1.5, n, 1.5);
      }
    });
    case 'porcelanato': return canvasTex('porcelanato', 256, (g, n) => {
      noise(g, n, '#E7E4DE', ['#DCD8D1', '#F1EEE9'], 500, 1, 6, 13);
      g.strokeStyle = 'rgba(120,110,100,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, n, n);
    });
    case 'piso': return canvasTex('piso', 256, (g, n) => {
      noise(g, n, '#DCD6CC', ['#D0C9BE', '#E6E1D8'], 600, 1, 4, 17);
      g.strokeStyle = 'rgba(110,100,90,.4)'; g.lineWidth = 2;
      for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo((i * n) / 2, 0); g.lineTo((i * n) / 2, n); g.stroke(); g.beginPath(); g.moveTo(0, (i * n) / 2); g.lineTo(n, (i * n) / 2); g.stroke(); }
    });
    case 'marmore': return canvasTex('marmore', 512, (g, n) => {
      g.fillStyle = '#F2EFEA'; g.fillRect(0, 0, n, n);
      const r = rnd(29);
      for (let k = 0; k < 9; k++) {
        g.strokeStyle = `rgba(150,140,130,${0.15 + r() * 0.25})`; g.lineWidth = 0.6 + r() * 1.6;
        g.beginPath(); let x = r() * n, y = 0; g.moveTo(x, y);
        while (y < n) { x += (r() - 0.5) * 60; y += 20 + r() * 40; g.lineTo(x, y); }
        g.stroke();
      }
      g.strokeStyle = 'rgba(160,150,140,.3)'; g.lineWidth = 2; g.strokeRect(0, 0, n, n);
    });
    case 'carpete': return canvasTex('carpete', 128, (g, n) => noise(g, n, '#9AA2B2', ['#8C95A6', '#A9B0BE'], 1800, 0.4, 1.2, 19));
    case 'cimento': return floorTex('concreto');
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

/** Telha cerâmica (fileiras com sombra): u ao longo do beiral, v subindo a água. 1 m × 1 m. */
export function tileTex(): THREE.CanvasTexture {
  return canvasTex('telha-ceramica', 256, (g, n) => {
    const r = rnd(31), rows = 4, cols = 5;
    g.fillStyle = '#9C4A2B'; g.fillRect(0, 0, n, n);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = (i * n) / cols + (j % 2 ? n / cols / 2 : 0), y = (j * n) / rows, w = n / cols, h = n / rows;
      const grd = g.createLinearGradient(x, 0, x + w, 0);
      const base = [0.0, 0.05, -0.04][Math.floor(r() * 3)];
      const c = (l: number) => `hsl(${16 + base * 40}, 52%, ${l}%)`;
      grd.addColorStop(0, c(30)); grd.addColorStop(0.5, c(44)); grd.addColorStop(1, c(30));
      g.fillStyle = grd; g.fillRect(x, y, w, h); g.fillRect(x - n, y, w, h);
      g.fillStyle = 'rgba(30,10,5,.45)'; g.fillRect(x - n, y + h - 4, n * 2, 4);
    }
  });
}

/** Telha shingle (asfáltica) em tom grafite. 1 m × 1 m. */
export function shingleTex(tone = '#4A4D52'): THREE.CanvasTexture {
  return canvasTex('shingle' + tone, 256, (g, n) => {
    const r = rnd(37), rows = 6;
    g.fillStyle = tone; g.fillRect(0, 0, n, n);
    for (let j = 0; j < rows; j++) {
      const y = (j * n) / rows, h = n / rows;
      let x = j % 2 ? -n / 12 : 0;
      while (x < n) {
        const w = n / 6 + (r() - 0.5) * 8;
        g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.04 + r() * 0.08})`; g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 1.5, y, 1.5, h);
        x += w;
      }
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y + h - 3, n, 3);
    }
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.08})`; g.fillRect(r() * n, r() * n, 1, 1); }
  });
}

/** Tábuas verticais com mata-junta (1 m × 1 m): madeira natural ou pintada. */
export function sidingTex(tone = '#B07A48'): THREE.CanvasTexture {
  return canvasTex('siding' + tone, 256, (g, n) => {
    const r = rnd(53), boards = 5, bw = n / boards;
    g.fillStyle = tone; g.fillRect(0, 0, n, n);
    for (let i = 0; i < boards; i++) {
      const x = i * bw;
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.07})`; g.fillRect(x, 0, bw, n);
      for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(60,35,15,${0.06 + r() * 0.1})`; g.lineWidth = 0.6 + r(); const xx = x + 4 + r() * (bw - 8); g.beginPath(); g.moveTo(xx, 0); g.bezierCurveTo(xx + (r() - 0.5) * 6, n * 0.3, xx + (r() - 0.5) * 6, n * 0.7, xx + (r() - 0.5) * 4, n); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(x, 0, 2, n);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 2, 0, 1.5, n);
    }
  });
}

/** Alvenaria de pedra irregular (1 m × 1 m). */
export function stoneTex(): THREE.CanvasTexture {
  return canvasTex('pedra', 256, (g, n) => {
    const r = rnd(61);
    // Alvenaria de pedra: blocos irregulares de cantos arredondados com rejunte claro.
    g.fillStyle = '#7A746B'; g.fillRect(0, 0, n, n);
    let y = 0;
    while (y < n) {
      const h = 22 + r() * 16; let x = -r() * 30;
      while (x < n) {
        const w = 30 + r() * 34, t = 105 + Math.floor(r() * 75), j = () => (r() - 0.5) * 5;
        g.fillStyle = `rgb(${t},${t - 4 - r() * 10},${t - 12 - r() * 14})`;
        g.beginPath();
        g.moveTo(x + 4 + j(), y + 3 + j()); g.lineTo(x + w - 4 + j(), y + 3 + j()); g.lineTo(x + w - 2 + j(), y + h - 4 + j()); g.lineTo(x + 3 + j(), y + h - 3 + j());
        g.closePath(); g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = g.fillStyle; g.stroke(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 6, y + 5, w * 0.5, 3);
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 5, y + h - 6, w - 10, 2);
        x += w;
      }
      y += h;
    }
  });
}

/** Tela de arame (alfa): quadriculado fino sobre transparente. */
export function meshTex(): THREE.CanvasTexture {
  return canvasTex('tela', 128, (g, n) => {
    g.clearRect(0, 0, n, n);
    // Tela hexagonal de galinheiro (linhas grossas para não sumirem de longe).
    g.strokeStyle = 'rgba(175,182,190,1)'; g.lineWidth = 3.2; g.lineJoin = 'round';
    const k = 4, s = n / k;
    for (let r = 0; r <= k; r++) for (let c = 0; c <= k; c++) {
      const x = c * s + (r % 2 ? s / 2 : 0), y = r * s;
      g.beginPath(); g.moveTo(x - s / 2, y); g.lineTo(x - s / 4, y - s / 2); g.lineTo(x + s / 4, y - s / 2); g.lineTo(x + s / 2, y); g.lineTo(x + s / 4, y + s / 2); g.lineTo(x - s / 4, y + s / 2); g.closePath(); g.stroke();
    }
  });
}

/** Chapa ondulada de contêiner (nervuras verticais). */
export function corrugTex(tone = '#2F4A3A'): THREE.CanvasTexture {
  return canvasTex('chapa' + tone, 128, (g, n) => {
    g.fillStyle = tone; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 8; i++) {
      const x = (i * n) / 8;
      const grd = g.createLinearGradient(x, 0, x + n / 8, 0);
      grd.addColorStop(0, 'rgba(0,0,0,.25)'); grd.addColorStop(0.35, 'rgba(255,255,255,.12)'); grd.addColorStop(0.7, 'rgba(0,0,0,.05)'); grd.addColorStop(1, 'rgba(0,0,0,.3)');
      g.fillStyle = grd; g.fillRect(x, 0, n / 8, n);
    }
  });
}

/** Corte do terreno: grama no topo, terra com pedras e camadas (lado do bloco). u em metros, v = 0 no topo. */
export function soilTex(): THREE.CanvasTexture {
  return canvasTex('solo', 256, (g, n) => {
    const grd = g.createLinearGradient(0, 0, 0, n);
    grd.addColorStop(0, '#5E4630'); grd.addColorStop(0.45, '#6E5238'); grd.addColorStop(1, '#4E3B29');
    g.fillStyle = grd; g.fillRect(0, 0, n, n);
    const r = rnd(41);
    for (let i = 0; i < 900; i++) { g.fillStyle = ['#7D6247', '#4A3624', '#8C7458', '#3E2E20'][Math.floor(r() * 4)]; g.globalAlpha = 0.3 + r() * 0.5; g.beginPath(); g.arc(r() * n, r() * n, 0.5 + r() * 2, 0, 7); g.fill(); }
    for (let i = 0; i < 30; i++) { g.fillStyle = ['#9A928A', '#7E776F', '#B1A9A0'][Math.floor(r() * 3)]; g.globalAlpha = 0.9; g.beginPath(); g.ellipse(r() * n, n * 0.3 + r() * n * 0.7, 2 + r() * 5, 1.5 + r() * 3, r() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    g.fillStyle = '#4F7A2E'; g.fillRect(0, 0, n, 7);
    for (let x = 0; x < n; x += 2) { g.fillStyle = r() < 0.5 ? '#5E8C36' : '#3F6526'; g.fillRect(x, 6, 2, 2 + r() * 5); }
  });
}

/** Tapete: base clara com borda e trama. */
export function rugTex(tone = '#D9D4CB'): THREE.CanvasTexture {
  return canvasTex('rug' + tone, 256, (g, n) => {
    noise(g, n, tone, ['rgba(0,0,0,.25)', 'rgba(255,255,255,.4)'], 3000, 0.3, 1, 43);
    g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 8; g.strokeRect(10, 10, n - 20, n - 20);
  }, false);
}

/** Folha de desenho técnico sob a casa: grade, linhas da planta, cotas e textos (papel claro ou planta azul). */
export type PlanSheet = {
  w: number; d: number; margin: number;
  rooms: { x: number; y: number; w: number; d: number; name: string }[];
  walls: { x0: number; y0: number; x1: number; y1: number }[];
};
export function sheetTex(p: PlanSheet, mode: 'papel' | 'azul'): THREE.CanvasTexture {
  const W = p.w + p.margin * 2, D = p.d + p.margin * 2;
  const ppm = Math.min(96, 2048 / Math.max(W, D));
  const c = document.createElement('canvas');
  c.width = Math.round(W * ppm); c.height = Math.round(D * ppm);
  const g = c.getContext('2d')!;
  const bg = mode === 'azul' ? '#1D3557' : '#F4F4F2', ink = mode === 'azul' ? 'rgba(235,242,255,' : 'rgba(40,44,52,';
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  const X = (m: number) => (m + p.margin) * ppm, Y = (m: number) => (m + p.margin) * ppm;
  // grade de 1 m
  g.strokeStyle = ink + (mode === 'azul' ? '0.08)' : '0.06)'); g.lineWidth = 1;
  for (let i = 0; i <= W; i++) { g.beginPath(); g.moveTo(i * ppm, 0); g.lineTo(i * ppm, c.height); g.stroke(); }
  for (let j = 0; j <= D; j++) { g.beginPath(); g.moveTo(0, j * ppm); g.lineTo(c.width, j * ppm); g.stroke(); }
  // linhas de construção que passam das paredes (como no desenho técnico)
  g.strokeStyle = ink + '0.35)'; g.lineWidth = 1.2;
  const xs = new Set<number>(), ys = new Set<number>();
  p.rooms.forEach((r) => { xs.add(+r.x.toFixed(2)); xs.add(+(r.x + r.w).toFixed(2)); ys.add(+r.y.toFixed(2)); ys.add(+(r.y + r.d).toFixed(2)); });
  xs.forEach((x) => { g.beginPath(); g.moveTo(X(x), Y(-p.margin * 0.75)); g.lineTo(X(x), Y(p.d + p.margin * 0.75)); g.stroke(); });
  ys.forEach((y) => { g.beginPath(); g.moveTo(X(-p.margin * 0.75), Y(y)); g.lineTo(X(p.w + p.margin * 0.75), Y(y)); g.stroke(); });
  // paredes (traço forte)
  g.strokeStyle = ink + '0.9)'; g.lineWidth = Math.max(2, ppm * 0.05);
  p.walls.forEach((w) => { g.beginPath(); g.moveTo(X(w.x0), Y(w.y0)); g.lineTo(X(w.x1), Y(w.y1)); g.stroke(); });
  // cotas
  const fmt = (v: number) => v.toFixed(2).replace('.', ',');
  const font = Math.max(12, ppm * 0.28);
  g.font = `500 ${font}px Inter, system-ui, sans-serif`; g.fillStyle = ink + '0.85)'; g.textAlign = 'center'; g.textBaseline = 'bottom';
  const dimH = (x0: number, x1: number, y: number) => {
    g.strokeStyle = ink + '0.8)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(X(x0), Y(y)); g.lineTo(X(x1), Y(y)); g.stroke();
    for (const x of [x0, x1]) { g.beginPath(); g.moveTo(X(x) - 6, Y(y) + 6); g.lineTo(X(x) + 6, Y(y) - 6); g.stroke(); g.beginPath(); g.moveTo(X(x), Y(y) - 10); g.lineTo(X(x), Y(y) + 10); g.stroke(); }
    if (x1 - x0 > 0.6) g.fillText(fmt(x1 - x0), (X(x0) + X(x1)) / 2, Y(y) - 4);
  };
  const dimV = (y0: number, y1: number, x: number) => {
    g.save(); g.translate(X(x), (Y(y0) + Y(y1)) / 2); g.rotate(-Math.PI / 2);
    g.strokeStyle = ink + '0.8)'; g.lineWidth = 1.4;
    const L = (y1 - y0) * ppm;
    g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke();
    for (const s of [-L / 2, L / 2]) { g.beginPath(); g.moveTo(s - 6, 6); g.lineTo(s + 6, -6); g.stroke(); g.beginPath(); g.moveTo(s, -10); g.lineTo(s, 10); g.stroke(); }
    if (y1 - y0 > 0.6) g.fillText(fmt(y1 - y0), 0, -4);
    g.restore();
  };
  const sx = [...xs].sort((a, b) => a - b), sy = [...ys].sort((a, b) => a - b);
  for (let i = 1; i < sx.length; i++) dimH(sx[i - 1], sx[i], -p.margin * 0.4);
  dimH(sx[0], sx[sx.length - 1], -p.margin * 0.7);
  for (let i = 1; i < sy.length; i++) dimV(sy[i - 1], sy[i], -p.margin * 0.4);
  dimV(sy[0], sy[sy.length - 1], -p.margin * 0.7);
  for (let i = 1; i < sx.length; i++) dimH(sx[i - 1], sx[i], p.d + p.margin * 0.5);
  // marcas circulares nos eixos (como nas pranchas)
  g.fillStyle = mode === 'azul' ? '#F4A261' : '#E07A4F';
  sx.forEach((x) => { g.beginPath(); g.arc(X(x), Y(p.d + p.margin * 0.85), Math.max(4, ppm * 0.09), 0, 7); g.fill(); });
  sy.forEach((y) => { g.beginPath(); g.arc(X(p.w + p.margin * 0.85), Y(y), Math.max(4, ppm * 0.09), 0, 7); g.fill(); });
  // carimbo
  g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = `600 ${font * 0.9}px Inter, system-ui, sans-serif`; g.fillStyle = ink + '0.7)';
  g.fillText('PLANTA BAIXA · ESC. 1:50', c.width - ppm * 0.4, c.height - ppm * 0.3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function disposeTextures() {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}
