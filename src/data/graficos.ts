/**
 * Gráficos do Trama (área, linhas, barras, rosca e radial): contas puras de escala, marcas do eixo, caminhos
 * SVG e fatias. Sem tela, sem React: usado por src/components/agentes/Graficos.tsx e testado em tests/graficos-dados.mjs.
 */

export type Ponto = { x: number; y: number };

/** Paleta padrão das séries e fatias (tokens da paleta do quadro). */
export const PALETA = ['var(--accent)', 'var(--c-azul-ln)', 'var(--c-verde-ln)', 'var(--c-amarelo-ln)', 'var(--c-rosa-ln)', 'var(--c-roxo-ln)', 'var(--c-laranja-ln)', 'var(--c-cinza-ln)'];
/** Tipos de widget do quadro que GraficoDoWidget (src/components/agentes/Graficos.tsx) desenha. */
export const KINDS_GRAFICO = ['metrica', 'barras', 'linha', 'rosca', 'anel'] as const;

/** Escala linear do domínio [d0, d1] para a faixa [r0, r1]. Domínio sem largura cai no meio da faixa. */
export function escala(d0: number, d1: number, r0: number, r1: number) {
  const span = d1 - d0;
  return (v: number) => (span === 0 ? (r0 + r1) / 2 : r0 + ((v - d0) / span) * (r1 - r0));
}

/** Passo "bonito" (1, 2, 2,5, 5 × 10ⁿ) para cobrir `span` em cerca de `n` marcas. */
export function passoBonito(span: number, n = 4): number {
  if (!(span > 0) || !Number.isFinite(span)) return 1;
  const bruto = span / Math.max(1, n);
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const f = bruto / pot;
  const m = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return m * pot;
}

/** Marcas do eixo que cobrem [min, max] com números redondos. `zero`: o eixo começa no zero quando os dados são positivos. */
export function marcas(min: number, max: number, n = 4, zero = true): number[] {
  let a = Number.isFinite(min) ? min : 0, b = Number.isFinite(max) ? max : 0;
  if (zero) { if (a > 0) a = 0; if (b < 0) b = 0; }
  if (a === b) { if (a === 0) b = 1; else if (a > 0) { b = a; a = zero ? 0 : a * 0.9; } else { a = b * 1.1; } }
  const p = passoBonito(b - a, n);
  const ini = Math.floor(a / p + 1e-9) * p, fim = Math.ceil(b / p - 1e-9) * p;
  const out: number[] = [];
  for (let v = ini, i = 0; v <= fim + p / 2 && i < 50; v += p, i++) out.push(Number(v.toFixed(10)));
  return out;
}

/** Número curto em português: 950, 1,2 mil, 3,4 mi, 2,5 bi. */
export function numeroCurto(v: number, casas = 1): string {
  if (!Number.isFinite(v)) return '';
  const a = Math.abs(v);
  const f = (x: number, c = casas) => x.toLocaleString('pt-BR', { maximumFractionDigits: c });
  if (a >= 1e9) return `${f(v / 1e9)} bi`;
  if (a >= 1e6) return `${f(v / 1e6)} mi`;
  if (a >= 1e4) return `${f(v / 1e3)} mil`;
  return f(v, a >= 100 ? 0 : casas);
}

/** Pontos de uma série num retângulo (x espaçado por igual, y pela escala dada). */
export function pontosDaSerie(valores: number[], largura: number, y: (v: number) => number, pad = 0): Ponto[] {
  const n = valores.length;
  const passo = n > 1 ? (largura - pad * 2) / (n - 1) : 0;
  return valores.map((v, i) => ({ x: n > 1 ? pad + i * passo : largura / 2, y: y(v) }));
}

const fx = (v: number) => Number(v.toFixed(2));
/** Linha suave que não passa do valor (monotônica, Fritsch–Carlson). `suave=false` liga com retas. */
export function caminhoLinha(p: Ponto[], suave = true): string {
  if (!p.length) return '';
  if (p.length === 1) return `M${fx(p[0].x)} ${fx(p[0].y)}`;
  if (!suave || p.length === 2) return p.map((q, i) => `${i ? 'L' : 'M'}${fx(q.x)} ${fx(q.y)}`).join(' ');
  const n = p.length;
  const dx: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) { dx.push(p[i + 1].x - p[i].x); m.push(dx[i] === 0 ? 0 : (p[i + 1].y - p[i].y) / dx[i]); }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${fx(p[0].x)} ${fx(p[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${fx(p[i].x + h)} ${fx(p[i].y + t[i] * h)} ${fx(p[i + 1].x - h)} ${fx(p[i + 1].y - t[i + 1] * h)} ${fx(p[i + 1].x)} ${fx(p[i + 1].y)}`;
  }
  return d;
}

/** Área: a linha fechada até a base (y do zero ou do fundo). */
export function caminhoArea(p: Ponto[], base: number, suave = true): string {
  if (p.length < 2) return '';
  return `${caminhoLinha(p, suave)} L${fx(p[p.length - 1].x)} ${fx(base)} L${fx(p[0].x)} ${fx(base)} Z`;
}

/** Índice do ponto mais perto de x (para a dica ao passar o mouse). */
export function maisPerto(p: Ponto[], x: number): number {
  let melhor = -1, dist = Infinity;
  p.forEach((q, i) => { const d = Math.abs(q.x - x); if (d < dist) { dist = d; melhor = i; } });
  return melhor;
}

/** Barras: posição e largura de cada uma, com folga entre elas (0 a 0,9 da largura de cada vaga). */
export function barras(n: number, largura: number, folga = 0.28): { x: number; w: number }[] {
  if (n <= 0 || largura <= 0) return [];
  const vaga = largura / n, w = Math.max(1, vaga * (1 - Math.min(0.9, Math.max(0, folga))));
  return Array.from({ length: n }, (_, i) => ({ x: i * vaga + (vaga - w) / 2, w }));
}

export type Fatia = { i: number; valor: number; parte: number; a0: number; a1: number };
/** Fatias da rosca em radianos, começando no topo (−π/2), em sentido horário. Valores negativos contam como zero. */
export function fatias(valores: number[], vao = 0): Fatia[] {
  const vs = valores.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const tot = vs.reduce((a, b) => a + b, 0);
  if (!tot) return [];
  let a = -Math.PI / 2;
  return vs.map((v, i) => {
    const parte = v / tot, ang = parte * Math.PI * 2;
    const f = { i, valor: v, parte, a0: a + (v ? vao / 2 : 0), a1: a + ang - (v ? vao / 2 : 0) };
    a += ang;
    if (f.a1 < f.a0) f.a1 = f.a0;
    return f;
  });
}

/** Arco de anel (rosca e radial) entre os ângulos a0 e a1, de raio interno ri a externo re. */
export function caminhoArco(cx: number, cy: number, ri: number, re: number, a0: number, a1: number): string {
  const vol = a1 - a0;
  if (vol <= 0) return '';
  if (vol >= Math.PI * 2 - 1e-6) {
    // círculo completo: duas metades (um arco só de 360° não desenha)
    const m = a0 + Math.PI;
    return `${caminhoArco(cx, cy, ri, re, a0, m)} ${caminhoArco(cx, cy, ri, re, m, a0 + Math.PI * 2 - 1e-6)}`;
  }
  const g = vol > Math.PI ? 1 : 0;
  const P = (r: number, a: number) => `${fx(cx + r * Math.cos(a))} ${fx(cy + r * Math.sin(a))}`;
  return `M${P(re, a0)} A${fx(re)} ${fx(re)} 0 ${g} 1 ${P(re, a1)} L${P(ri, a1)} A${fx(ri)} ${fx(ri)} 0 ${g} 0 ${P(ri, a0)} Z`;
}

/** Fração de um valor entre min e max, presa em [0, 1]. */
export function fracao(v: number, min = 0, max = 100): number {
  if (!Number.isFinite(v) || max === min) return 0;
  return Math.min(1, Math.max(0, (v - min) / (max - min)));
}

/** Rótulos do eixo x sem amontoar: mostra no máximo `max`, sempre o primeiro e o último. */
export function rotulosVisiveis(n: number, max: number): number[] {
  if (n <= 0) return [];
  if (n <= max) return Array.from({ length: n }, (_, i) => i);
  if (max < 2) return [0];
  const passo = (n - 1) / (max - 1);
  return [...new Set(Array.from({ length: max }, (_, i) => Math.round(i * passo)))];
}
