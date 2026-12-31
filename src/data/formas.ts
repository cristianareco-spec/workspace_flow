/** Contorno das formas e das setas livres, em pixels (0.48: saiu de sketch.tsx para a tela e o PDF usarem o mesmo desenho). Puro. */
import type { Arrowhead, LineShape, ShapeKind } from './types';

/** O bico das setas de fase. */
export const bico = (w: number, h: number) => Math.min(h * 0.32, w * 0.3);
/** Altura da linha de uma letra em pixels: a mesma conta do desenho da Jornada. */
export const altDaLetra = (tam: number) => Math.floor(tam * 1.3 + 0.4);
/** Contorno de cada forma em pixels (largura w, altura h). */
export function shapePath(kind: ShapeKind, w: number, h: number, edges?: 'sharp' | 'round'): { d: string; extra?: string } {
  const rr = (r: number) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    if (!r) return `M0 0 H${w} V${h} H0 Z`;
    return `M${r} 0 H${w - r} A${r} ${r} 0 0 1 ${w} ${r} V${h - r} A${r} ${r} 0 0 1 ${w - r} ${h} H${r} A${r} ${r} 0 0 1 0 ${h - r} V${r} A${r} ${r} 0 0 1 ${r} 0 Z`;
  };
  switch (kind) {
    case 'rect': return { d: rr(edges === 'round' ? 12 : 0) };
    case 'round': return { d: rr(edges === 'sharp' ? 0 : 18) };
    case 'pill': return { d: rr(h / 2) };
    case 'ellipse': return { d: `M0 ${h / 2} A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2} A${w / 2} ${h / 2} 0 1 1 0 ${h / 2} Z` };
    case 'diamond': return { d: `M${w / 2} 0 L${w} ${h / 2} L${w / 2} ${h} L0 ${h / 2} Z` };
    case 'hexagon': { const i = Math.min(w * 0.18, h * 0.5); return { d: `M${i} 0 L${w - i} 0 L${w} ${h / 2} L${w - i} ${h} L${i} ${h} L0 ${h / 2} Z` }; }
    case 'parallelogram': { const s = Math.min(w * 0.18, h); return { d: `M${s} 0 L${w} 0 L${w - s} ${h} L0 ${h} Z` }; }
    case 'cylinder': {
      const ry = Math.min(h * 0.12, w * 0.25);
      return { d: `M0 ${ry} A${w / 2} ${ry} 0 0 1 ${w} ${ry} V${h - ry} A${w / 2} ${ry} 0 0 1 0 ${h - ry} Z`, extra: `M0 ${ry} A${w / 2} ${ry} 0 0 0 ${w} ${ry}` };
    }
    // as setas das fases: a primeira tem a ponta, as outras também o recorte onde a de trás encaixa
    case 'seta': { const b = bico(w, h); return { d: `M0 0 L${w - b} 0 L${w} ${h / 2} L${w - b} ${h} L0 ${h} Z` }; }
    case 'divisa': { const b = bico(w, h); return { d: `M0 0 L${w - b} 0 L${w} ${h / 2} L${w - b} ${h} L0 ${h} L${b} ${h / 2} Z` }; }
    case 'document': return { d: `M0 0 H${w} V${h * 0.86} C${w * 0.75} ${h * 0.7} ${w * 0.25} ${h * 1.04} 0 ${h * 0.88} Z` };
    // forma que este trama não conhece (veio de fora) vira o cartão comum, em vez de derrubar o quadro
    default: return { d: rr(edges === 'sharp' ? 0 : 18) };
  }
}

/* ---------- Setas e linhas ---------- */
type Pt = [number, number];
const ang = (a: Pt, b: Pt) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/** Caminho da linha e a direção em cada ponta (para desenhar as pontas da seta). */
export function linePath(points: Pt[], shape: LineShape = 'straight') {
  const p = points;
  const a = p[0], b = p[p.length - 1];
  if (shape === 'elbow' && p.length >= 2) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dx) >= Math.abs(dy)) {
      const mx = a[0] + dx / 2;
      return { d: `M${a[0]} ${a[1]} H${mx} V${b[1]} H${b[0]}`, start: dx >= 0 ? Math.PI : 0, end: dx >= 0 ? 0 : Math.PI };
    }
    const my = a[1] + dy / 2;
    return { d: `M${a[0]} ${a[1]} V${my} H${b[0]} V${b[1]}`, start: dy >= 0 ? -Math.PI / 2 : Math.PI / 2, end: dy >= 0 ? Math.PI / 2 : -Math.PI / 2 };
  }
  if (shape === 'curve' && p.length > 2) {
    // Catmull-Rom → Bézier: a curva passa por todos os pontos.
    let d = `M${a[0]} ${a[1]}`;
    let s0 = 0, e0 = 0;
    for (let i = 0; i < p.length - 1; i++) {
      const p0 = p[i - 1] ?? p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] ?? p2;
      const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
      if (i === 0) s0 = ang(c1, p1);
      if (i === p.length - 2) e0 = ang(c2, p2);
    }
    return { d, start: s0, end: e0 };
  }
  return { d: `M${p.map((q) => `${q[0]} ${q[1]}`).join(' L')}`, start: ang(p[1], p[0]), end: ang(p[p.length - 2], b) };
}

/** Ponta de seta na posição `tip`, apontando na direção `dir` (radianos). */
export function headPath(kind: Arrowhead, tip: Pt, dir: number, sw: number): { d: string; filled: boolean } | null {
  if (kind === 'none') return null;
  const size = 9 + sw * 2.4;
  const at = (len: number, off: number): Pt => [tip[0] - Math.cos(dir + off) * len, tip[1] - Math.sin(dir + off) * len];
  const f = (q: Pt) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  switch (kind) {
    case 'arrow': return { d: `M${f(at(size, 0.45))} L${f(tip)} L${f(at(size, -0.45))}`, filled: false };
    case 'triangle': return { d: `M${f(at(size, 0.42))} L${f(tip)} L${f(at(size, -0.42))} Z`, filled: true };
    case 'bar': { const n = dir + Math.PI / 2, r = size * 0.55; return { d: `M${tip[0] + Math.cos(n) * r} ${tip[1] + Math.sin(n) * r} L${tip[0] - Math.cos(n) * r} ${tip[1] - Math.sin(n) * r}`, filled: false }; }
    case 'dot': { const r = size * 0.32, c = at(r, 0); return { d: `M${c[0] - r} ${c[1]} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0`, filled: true }; }
    case 'diamond': { const m = at(size * 0.55, 0); const back = at(size * 1.1, 0); const n = dir + Math.PI / 2, r = size * 0.32; return { d: `M${f(tip)} L${m[0] + Math.cos(n) * r} ${m[1] + Math.sin(n) * r} L${f(back)} L${m[0] - Math.cos(n) * r} ${m[1] - Math.sin(n) * r} Z`, filled: true }; }
  }
}

/* ---------- caminho preso às duas pontas (0.48) ---------- */
type LadoP = 't' | 'l' | 'b' | 'r';
const SAI: Record<LadoP, Pt> = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] };
/**
 * Recompõe o caminho guardado de uma ligação a partir dos encaixes de agora (o meio de cada lado). Quando uma peça muda de lugar,
 * as dobras seguem a saída e a última se alinha com a chegada. Se o caminho deixou de servir (vira ao contrário, a reta entorta),
 * devolve null, e quem chama usa a rota automática.
 */
export function caminhoPreso(pontos: unknown, s: Pt, t: Pt, ls: LadoP, lt: LadoP): Pt[] | null {
  if (!pontosOk(pontos)) return null;
  const n = pontos.length, p = pontos.map(([x, y], i): Pt => (i === n - 1 ? [t[0] + x, t[1] + y] : [s[0] + x, s[1] + y])), v = lt === 't' || lt === 'b';
  if (n > 2) p[n - 2] = v ? [p[n - 1][0], p[n - 2][1]] : [p[n - 2][0], p[n - 1][1]];
  for (let i = 1; i < n; i++) if (Math.abs(p[i][0] - p[i - 1][0]) > 1 && Math.abs(p[i][1] - p[i - 1][1]) > 1) return null;
  const anda = (a: Pt, b: Pt, d: Pt) => (b[0] - a[0]) * d[0] + (b[1] - a[1]) * d[1];
  return anda(p[0], p[1], SAI[ls]) >= 6 && anda(p[n - 1], p[n - 2], SAI[lt]) >= 6 ? p : null;
}
/** O que chega de fora: de 2 a 40 pontos, só número. */
export const pontosOk = (p: unknown): p is Pt[] => Array.isArray(p) && p.length > 1 && p.length <= 40 && p.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => typeof v === 'number' && Math.abs(v) <= 50_000));
/** O ponto a uma fração do comprimento do caminho. */
export function pontoEm(p: Pt[], em = 0.5): Pt {
  const c = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); let r = c.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, em));
  for (let i = 0; i < c.length; i++) { if (r <= c[i] && c[i]) { const k = r / c[i]; return [p[i][0] + (p[i + 1][0] - p[i][0]) * k, p[i][1] + (p[i + 1][1] - p[i][1]) * k]; } r -= c[i]; }
  return p[p.length - 1];
}
/** Caminho em ângulo reto com os cantos arredondados. */
export function dobrasRedondas(p: Pt[], r = 8): string {
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [px, py] = p[i - 1], [cx, cy] = p[i], [nx, ny] = p[i + 1], q = Math.min(r, Math.hypot(cx - px, cy - py) / 2, Math.hypot(nx - cx, ny - cy) / 2);
    d += ` L${cx - Math.sign(cx - px) * q} ${cy - Math.sign(cy - py) * q} Q${cx} ${cy} ${cx + Math.sign(nx - cx) * q} ${cy + Math.sign(ny - cy) * q}`;
  }
  return `${d} L${p[p.length - 1][0]} ${p[p.length - 1][1]}`;
}

/* ---------- ler um caminho SVG (para o PDF e o PowerPoint) ---------- */
export type Traco = ['M' | 'L', number, number] | ['C', number, number, number, number, number, number] | ['Z'];
/** Caminho SVG em retas e curvas simples: aceita M L H V C S Q T A Z, maiúsculas e minúsculas. O que não entende encerra a leitura. */
export function lerCaminho(d: string): Traco[] {
  const out: Traco[] = [], t = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  let i = 0, x = 0, y = 0, x0 = 0, y0 = 0, cx = 0, cy = 0, c = '', antes = '';
  const num = () => { const v = Number(t[i++]); return Number.isFinite(v) ? v : 0; }, temNum = () => i < t.length && !/^[a-zA-Z]$/.test(t[i]);
  const curva = (a: number, b: number, e: number, f: number, g: number, h: number) => { out.push(['C', a, b, e, f, g, h]); cx = e; cy = f; x = g; y = h; };
  while (i < t.length) {
    if (!temNum()) { c = t[i++]; if (c === 'Z' || c === 'z') { out.push(['Z']); x = x0; y = y0; antes = 'Z'; continue; } }
    if (!temNum()) break;
    const C = c.toUpperCase(), dx = c === C ? 0 : x, dy = c === C ? 0 : y;
    if (C === 'M') { x = num() + dx; y = num() + dy; x0 = x; y0 = y; out.push(['M', x, y]); c = c === 'M' ? 'L' : 'l'; }
    else if (C === 'L') { x = num() + dx; y = num() + dy; out.push(['L', x, y]); }
    else if (C === 'H') { x = num() + dx; out.push(['L', x, y]); }
    else if (C === 'V') { y = num() + dy; out.push(['L', x, y]); }
    else if (C === 'C') curva(num() + dx, num() + dy, num() + dx, num() + dy, num() + dx, num() + dy);
    else if (C === 'S') { const s = /[CS]/.test(antes), a = s ? 2 * x - cx : x, b = s ? 2 * y - cy : y; curva(a, b, num() + dx, num() + dy, num() + dx, num() + dy); }
    else if (C === 'Q' || C === 'T') {
      const s = /[QT]/.test(antes), qx = C === 'Q' ? num() + dx : s ? 2 * x - cx : x, qy = C === 'Q' ? num() + dy : s ? 2 * y - cy : y, fx = num() + dx, fy = num() + dy;
      curva(x + (qx - x) * 2 / 3, y + (qy - y) * 2 / 3, fx + (qx - fx) * 2 / 3, fy + (qy - fy) * 2 / 3, fx, fy); cx = qx; cy = qy;
    } else if (C === 'A') {
      let rx = Math.abs(num()), ry = Math.abs(num()); const giro = num() * Math.PI / 180, grande = num(), lado = num(), fx = num() + dx, fy = num() + dy;
      if (!rx || !ry || (fx === x && fy === y)) { x = fx; y = fy; out.push(['L', x, y]); }
      else {
        // da forma do SVG (pontas) para a do centro, e cada quarto de volta vira uma curva
        const co = Math.cos(giro), se = Math.sin(giro), px = (co * (x - fx) + se * (y - fy)) / 2, py = (-se * (x - fx) + co * (y - fy)) / 2, k = Math.sqrt(Math.max(1, (px / rx) ** 2 + (py / ry) ** 2)); rx *= k; ry *= k;
        const q = (grande === lado ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px) / (rx * rx * py * py + ry * ry * px * px))), ux = q * rx * py / ry, uy = -q * ry * px / rx, mx = co * ux - se * uy + (x + fx) / 2, my = se * ux + co * uy + (y + fy) / 2;
        let a = Math.atan2((py - uy) / ry, (px - ux) / rx), v = Math.atan2((-py - uy) / ry, (-px - ux) / rx) - a; if (lado && v < 0) v += 2 * Math.PI; if (!lado && v > 0) v -= 2 * Math.PI;
        const n = Math.max(1, Math.ceil(Math.abs(v) / (Math.PI / 2) - 1e-6)), p = v / n, f = 4 / 3 * Math.tan(p / 4), P = (e: number, g: number): [number, number] => [mx + co * rx * e - se * ry * g, my + se * rx * e + co * ry * g];
        for (let j = 0; j < n; j++, a += p) { const b = a + p, r1 = P(Math.cos(a) - f * Math.sin(a), Math.sin(a) + f * Math.cos(a)), r2 = P(Math.cos(b) + f * Math.sin(b), Math.sin(b) - f * Math.cos(b)), r3 = j === n - 1 ? [fx, fy] as [number, number] : P(Math.cos(b), Math.sin(b)); curva(...r1, ...r2, ...r3); }
      }
    } else break;
    antes = C;
  }
  return out;
}
