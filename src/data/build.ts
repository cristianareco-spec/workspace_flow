/**
 * Estrutura 3D (estufa, cobertura, pergolado, tenda, galpão, usina solar): parâmetros, geometria peça a peça
 * e orçamento. O 3D e a lista de materiais saem da MESMA geometria, então o que se vê é o que se orça.
 * Unidades: metros; x = largura, z = profundidade, y = altura; origem no centro do piso.
 */

export const BUILD_KINDS = ['estufa', 'cobertura', 'pergolado', 'tenda', 'galpao', 'solar'] as const;
export type BuildKind = (typeof BUILD_KINDS)[number];
export const BUILD_LABEL: Record<BuildKind, string> = {
  estufa: 'Estufa', cobertura: 'Cobertura', pergolado: 'Pergolado', tenda: 'Tenda / barraca', galpao: 'Galpão', solar: 'Usina solar no solo',
};

export const ROOFS = ['duas-aguas', 'arco', 'uma-agua', 'plano'] as const;
export type Roof = (typeof ROOFS)[number];
export const ROOF_LABEL: Record<Roof, string> = { 'duas-aguas': 'Duas águas', arco: 'Arco', 'uma-agua': 'Uma água', plano: 'Plano' };

/** Perfis da estrutura: preço por barra de 6 m (referência, editável no orçamento). */
export const PROFILES = {
  'metalon-30': { label: 'Metalon 30×30 mm (#18)', size: 0.03, round: false, metal: true, price: 78 },
  'metalon-50': { label: 'Metalon 50×50 mm (#16)', size: 0.05, round: false, metal: true, price: 165 },
  'metalon-50x100': { label: 'Metalon 50×100 mm (#14)', size: 0.075, round: false, metal: true, price: 360 },
  'tubo-galv-40': { label: 'Tubo galvanizado Ø 1½″', size: 0.048, round: true, metal: true, price: 210 },
  'tubo-galv-60': { label: 'Tubo galvanizado Ø 2″', size: 0.06, round: true, metal: true, price: 290 },
  'cantoneira-38': { label: 'Cantoneira 1½″ × ⅛″', size: 0.038, round: false, metal: true, price: 95 },
  'aluminio-40': { label: 'Perfil de alumínio 40×40 mm', size: 0.04, round: false, metal: true, price: 240 },
  'madeira-10': { label: 'Viga de madeira 10×10 cm (eucalipto tratado)', size: 0.1, round: false, metal: false, price: 145 },
} as const;
export type Profile = keyof typeof PROFILES;

/** Fechamentos (cobertura e laterais): preço por m². */
export const COVERS = {
  'vidro-8': { label: 'Vidro temperado 8 mm', kind: 'vidro', price: 260 },
  'vidro-laminado': { label: 'Vidro laminado 8 mm', kind: 'vidro', price: 330 },
  policarbonato: { label: 'Policarbonato alveolar 6 mm', kind: 'poli', price: 95 },
  'telha-metalica': { label: 'Telha metálica trapezoidal', kind: 'telha', price: 72 },
  'telha-termica': { label: 'Telha térmica (sanduíche)', kind: 'telha', price: 165 },
  lona: { label: 'Lona PVC 500 g/m²', kind: 'lona', price: 48 },
  'filme-estufa': { label: 'Filme agrícola 150 µm', kind: 'filme', price: 6 },
  sombrite: { label: 'Tela sombrite 50%', kind: 'tela', price: 9 },
  nenhuma: { label: 'Aberto / sem fechamento', kind: 'nenhuma', price: 0 },
} as const;
export type Cover = keyof typeof COVERS;

export const FRAME_COLORS = { galvanizado: '#B8BEC6', preto: '#26282C', branco: '#EEF0F2', grafite: '#4A4F57', verde: '#2F5E3A', madeira: '#8B5E3C' } as const;
export type FrameColor = keyof typeof FRAME_COLORS;

export const FLOORS3D = { terra: 'Terra', grama: 'Grama', brita: 'Brita', concreto: 'Concreto', deck: 'Deck de madeira' } as const;
export type Floor3D = keyof typeof FLOORS3D;

export const CROPS = { tomate: 'Tomate', alface: 'Alface', morango: 'Morango', folhagem: 'Folhagens', flores: 'Flores', nenhuma: 'Sem plantio' } as const;
export type Crop = keyof typeof CROPS;

export const CURRENCIES = { BRL: { sym: 'R$', label: 'Real' }, USD: { sym: 'US$', label: 'Dólar' }, EUR: { sym: '€', label: 'Euro' } } as const;
export type Currency = keyof typeof CURRENCIES;

export type BudgetExtra = { t: string; qty: number; unit: string; price: number; cat?: string };

export type BuildData = {
  title: string;
  kind: BuildKind;
  w: number; d: number; h: number; ridge: number; bay: number;
  roof: Roof;
  frame: Profile; frameColor: FrameColor;
  cover: Cover; sides: Cover;
  floor: Floor3D;
  crop: Crop; rows: number; spacing: number; benches: boolean; irrigation: boolean;
  panels: number; watts: number;
  lights: number;
  currency: Currency; rates: { USD: number; EUR: number }; ratesAt?: string;
  margin: number; labor: boolean;
  prices?: Record<string, number>;
  extras?: BudgetExtra[];
  preview?: string;
  landscape?: boolean;
  locked?: boolean;
};

export const DEFAULT_RATES = { USD: 5.5, EUR: 6.0 };

export const BUILD_PRESETS: Record<BuildKind, Partial<BuildData>> = {
  estufa: { w: 8, d: 16, h: 3, ridge: 1.6, bay: 2.5, roof: 'arco', frame: 'tubo-galv-40', frameColor: 'galvanizado', cover: 'filme-estufa', sides: 'filme-estufa', floor: 'terra', crop: 'tomate', rows: 4, spacing: 0.5, benches: false, irrigation: true, panels: 0, lights: 6 },
  cobertura: { w: 6, d: 8, h: 2.8, ridge: 0.5, bay: 2.5, roof: 'uma-agua', frame: 'metalon-50x100', frameColor: 'preto', cover: 'vidro-laminado', sides: 'nenhuma', floor: 'concreto', crop: 'nenhuma', rows: 0, spacing: 0.5, benches: false, irrigation: false, panels: 0, lights: 4 },
  pergolado: { w: 4, d: 5, h: 2.6, ridge: 0, bay: 2.5, roof: 'plano', frame: 'madeira-10', frameColor: 'madeira', cover: 'vidro-8', sides: 'nenhuma', floor: 'deck', crop: 'flores', rows: 2, spacing: 0.6, benches: false, irrigation: false, panels: 0, lights: 3 },
  tenda: { w: 10, d: 15, h: 3, ridge: 2.2, bay: 5, roof: 'duas-aguas', frame: 'aluminio-40', frameColor: 'branco', cover: 'lona', sides: 'lona', floor: 'grama', crop: 'nenhuma', rows: 0, spacing: 0.5, benches: false, irrigation: false, panels: 0, lights: 8 },
  galpao: { w: 15, d: 25, h: 6, ridge: 1.8, bay: 5, roof: 'duas-aguas', frame: 'metalon-50x100', frameColor: 'grafite', cover: 'telha-termica', sides: 'telha-metalica', floor: 'concreto', crop: 'nenhuma', rows: 0, spacing: 0.5, benches: false, irrigation: false, panels: 24, watts: 550, lights: 12 },
  solar: { w: 14, d: 10, h: 0, ridge: 0, bay: 3, roof: 'plano', frame: 'aluminio-40', frameColor: 'galvanizado', cover: 'nenhuma', sides: 'nenhuma', floor: 'brita', crop: 'nenhuma', rows: 0, spacing: 0.5, benches: false, irrigation: false, panels: 20, watts: 550, lights: 0 },
};

export function newBuild(kind: BuildKind = 'estufa', title?: string): BuildData {
  return {
    title: title ?? BUILD_LABEL[kind], kind,
    w: 8, d: 12, h: 3, ridge: 1.5, bay: 2.5, roof: 'duas-aguas', frame: 'metalon-50', frameColor: 'galvanizado', cover: 'policarbonato', sides: 'policarbonato',
    floor: 'terra', crop: 'nenhuma', rows: 0, spacing: 0.5, benches: false, irrigation: false, panels: 0, watts: 550, lights: 4,
    currency: 'BRL', rates: { ...DEFAULT_RATES }, margin: 20, labor: true, landscape: true,
    ...BUILD_PRESETS[kind],
  };
}

/** Garante números válidos e limites (dados vindos da IA ou de versões antigas). */
export function normBuild(d: Partial<BuildData>): BuildData {
  const k = (BUILD_KINDS as readonly string[]).includes(String(d.kind)) ? (d.kind as BuildKind) : 'estufa';
  const b = { ...newBuild(k), ...d, kind: k } as BuildData;
  const cl = (v: unknown, a: number, z: number, def: number) => { const n = Number(v); return Number.isFinite(n) ? Math.max(a, Math.min(z, n)) : def; };
  b.w = cl(b.w, 1, 80, 8); b.d = cl(b.d, 1, 150, 12); b.h = cl(b.h, k === 'solar' ? 0 : 1.8, 15, 3); b.ridge = cl(b.ridge, 0, 8, 1);
  b.bay = cl(b.bay, 1, 8, 2.5); b.rows = Math.round(cl(b.rows, 0, 40, 0)); b.spacing = cl(b.spacing, 0.15, 3, 0.5);
  b.panels = Math.round(cl(b.panels, 0, 2000, 0)); b.watts = cl(b.watts, 100, 800, 550); b.lights = Math.round(cl(b.lights, 0, 200, 0));
  b.margin = cl(b.margin, 0, 300, 20);
  if (!(ROOFS as readonly string[]).includes(b.roof)) b.roof = 'duas-aguas';
  if (!(b.frame in PROFILES)) b.frame = 'metalon-50';
  if (!(b.cover in COVERS)) b.cover = 'policarbonato';
  if (!(b.sides in COVERS)) b.sides = 'nenhuma';
  if (!(b.frameColor in FRAME_COLORS)) b.frameColor = 'galvanizado';
  if (!(b.floor in FLOORS3D)) b.floor = 'terra';
  if (!(b.crop in CROPS)) b.crop = 'nenhuma';
  if (!(b.currency in CURRENCIES)) b.currency = 'BRL';
  b.rates = { USD: cl(b.rates?.USD, 0.01, 1000, DEFAULT_RATES.USD), EUR: cl(b.rates?.EUR, 0.01, 1000, DEFAULT_RATES.EUR) };
  return b;
}

/* ---------------- Geometria ---------------- */

export type V3 = [number, number, number];
export type Part =
  | { t: 'beam'; a: V3; b: V3; role: 'pilar' | 'viga' | 'tesoura' | 'terca' | 'travessa' | 'ripa' | 'suporte' }
  | { t: 'panel'; pts: V3[]; cover: Cover; role: 'cobertura' | 'lateral' }
  | { t: 'plant'; p: V3; crop: Crop; s: number }
  | { t: 'bench'; p: V3; w: number; d: number; h: number }
  | { t: 'solar'; p: V3; rx: number; ry: number; rz?: number; w: number; h: number }
  | { t: 'light'; p: V3 }
  | { t: 'pipe'; a: V3; b: V3 }
  | { t: 'floor'; w: number; d: number; floor: Floor3D };

export const PANEL_W = 2.28, PANEL_H = 1.13;

/** Altura do telhado no ponto x (−w/2..w/2), acima do chão. */
export function roofY(b: BuildData, x: number): number {
  const hw = b.w / 2, u = Math.max(-1, Math.min(1, x / hw));
  if (b.roof === 'duas-aguas') return b.h + b.ridge * (1 - Math.abs(u));
  if (b.roof === 'arco') return b.h + b.ridge * Math.sqrt(Math.max(0, 1 - u * u));
  if (b.roof === 'uma-agua') return b.h + b.ridge * (1 - u) / 2;
  return b.h;
}

/** Pontos do perfil do telhado (de x = −w/2 a +w/2). */
function roofProfile(b: BuildData): number[] {
  const hw = b.w / 2;
  if (b.roof === 'duas-aguas') return [-hw, 0, hw];
  if (b.roof === 'arco') { const n = Math.max(6, Math.round(b.w / 0.9)); return Array.from({ length: n + 1 }, (_, i) => -hw * Math.cos((Math.PI * i) / n)); }
  return [-hw, hw];
}

export function buildParts(b0: Partial<BuildData>): Part[] {
  const b = normBuild(b0);
  const parts: Part[] = [];
  const hw = b.w / 2, hd = b.d / 2;
  parts.push({ t: 'floor', w: b.w, d: b.d, floor: b.floor });

  if (b.kind === 'solar') {
    // Mesas de painéis no solo, em fileiras com inclinação de 20°.
    const per = Math.max(1, Math.floor(b.w / (PANEL_H + 0.02)));
    const rowsN = Math.ceil(b.panels / per);
    const tilt = (20 * Math.PI) / 180, depth = PANEL_W * Math.cos(tilt), gap = 1.6;
    const total = rowsN * depth + (rowsN - 1) * gap;
    let k = 0;
    for (let r = 0; r < rowsN; r++) {
      const z0 = -total / 2 + r * (depth + gap);
      const n = Math.min(per, b.panels - k);
      const width = n * (PANEL_H + 0.02);
      for (let i = 0; i < n; i++, k++) {
        const x = -width / 2 + (i + 0.5) * (PANEL_H + 0.02);
        parts.push({ t: 'solar', p: [x, 0.6 + Math.sin(tilt) * PANEL_W / 2, z0 + depth / 2], rx: -tilt, ry: 0, w: PANEL_H, h: PANEL_W });
      }
      // Estrutura da mesa: pés (dianteiro baixo, traseiro alto) a cada 3 m e longarinas.
      const legs = Math.max(2, Math.ceil(width / 3) + 1);
      for (let j = 0; j < legs; j++) {
        const x = -width / 2 + (j * width) / (legs - 1);
        parts.push({ t: 'beam', a: [x, 0, z0 + depth], b: [x, 0.6, z0 + depth], role: 'suporte' });
        parts.push({ t: 'beam', a: [x, 0, z0], b: [x, 0.6 + Math.sin(tilt) * PANEL_W, z0], role: 'suporte' });
        parts.push({ t: 'beam', a: [x, 0.6, z0 + depth], b: [x, 0.6 + Math.sin(tilt) * PANEL_W, z0], role: 'viga' });
      }
      for (const f of [0.2, 0.8]) {
        const y = 0.6 + Math.sin(tilt) * PANEL_W * (1 - f), z = z0 + depth * f;
        parts.push({ t: 'beam', a: [-width / 2, y, z], b: [width / 2, y, z], role: 'terca' });
      }
    }
    return parts;
  }

  // Pórticos ao longo da profundidade.
  const nb = Math.max(1, Math.ceil(b.d / b.bay));
  const zs = Array.from({ length: nb + 1 }, (_, i) => -hd + (i * b.d) / nb);
  const prof = roofProfile(b);
  const pergola = b.kind === 'pergolado';
  for (const z of zs) {
    parts.push({ t: 'beam', a: [-hw, 0, z], b: [-hw, roofY(b, -hw), z], role: 'pilar' });
    parts.push({ t: 'beam', a: [hw, 0, z], b: [hw, roofY(b, hw), z], role: 'pilar' });
    for (let i = 0; i < prof.length - 1; i++) parts.push({ t: 'beam', a: [prof[i], roofY(b, prof[i]), z], b: [prof[i + 1], roofY(b, prof[i + 1]), z], role: 'tesoura' });
    // Tirante horizontal nos pórticos de galpão e telhados altos.
    if (b.roof !== 'plano' && b.ridge > 0.8 && b.kind !== 'tenda') parts.push({ t: 'beam', a: [-hw, b.h, z], b: [hw, b.h, z], role: 'travessa' });
  }
  // Terças (longitudinais) ao longo do telhado: nos pontos do perfil e a cada ~1,2 m.
  const along: number[] = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const x0 = prof[i], x1 = prof[i + 1];
    const len = Math.hypot(x1 - x0, roofY(b, x1) - roofY(b, x0));
    const n = Math.max(1, Math.ceil(len / 1.2));
    for (let j = 0; j < n; j++) along.push(x0 + ((x1 - x0) * j) / n);
  }
  along.push(hw);
  for (const x of along) parts.push({ t: 'beam', a: [x, roofY(b, x), -hd], b: [x, roofY(b, x), hd], role: 'terca' });
  // Pergolado: ripas transversais a cada 0,4 m sobre as vigas.
  if (pergola) {
    const n = Math.max(2, Math.round(b.d / 0.4));
    for (let i = 0; i <= n; i++) { const z = -hd + (i * b.d) / n; parts.push({ t: 'beam', a: [-hw - 0.15, b.h + 0.1, z], b: [hw + 0.15, b.h + 0.1, z], role: 'ripa' }); }
  }
  // Travessas laterais (meia altura) quando há fechamento lateral.
  if (b.sides !== 'nenhuma') {
    for (const x of [-hw, hw]) parts.push({ t: 'beam', a: [x, b.h / 2, -hd], b: [x, b.h / 2, hd], role: 'travessa' });
    // Montantes nos oitões (frente e fundo) a cada ~1,5 m.
    const n = Math.max(1, Math.round(b.w / 1.5));
    for (const z of [-hd, hd]) for (let i = 1; i < n; i++) { const x = -hw + (i * b.w) / n; if (Math.abs(x) < 0.7 && z === hd) continue; parts.push({ t: 'beam', a: [x, 0, z], b: [x, roofY(b, x), z], role: 'pilar' }); }
  }

  // Cobertura: um painel por trecho do perfil × comprimento.
  if (b.cover !== 'nenhuma') {
    const o = 0.12; // beiral
    for (let i = 0; i < prof.length - 1; i++) {
      const x0 = prof[i] - (i === 0 ? o : 0), x1 = prof[i + 1] + (i === prof.length - 2 ? o : 0);
      const y0 = roofY(b, prof[i]) + 0.04, y1 = roofY(b, prof[i + 1]) + 0.04;
      parts.push({ t: 'panel', pts: [[x0, y0, -hd - o], [x1, y1, -hd - o], [x1, y1, hd + o], [x0, y0, hd + o]], cover: b.cover, role: 'cobertura' });
    }
  }
  // Fechamentos laterais (laterais compridas e oitões; porta de 1,4 m na frente).
  if (b.sides !== 'nenhuma') {
    for (const x of [-hw, hw]) {
      const top = roofY(b, x);
      parts.push({ t: 'panel', pts: [[x, 0, -hd], [x, 0, hd], [x, top, hd], [x, top, -hd]], cover: b.sides, role: 'lateral' });
    }
    // Fundo: polígono do oitão inteiro.
    const back: V3[] = [[-hw, 0, -hd], [hw, 0, -hd], ...[...prof].reverse().map((x) => [x, roofY(b, x), -hd] as V3)];
    parts.push({ t: 'panel', pts: back, cover: b.sides, role: 'lateral' });
    // Frente: dois lados da porta + bandeira acima dela.
    const door = Math.min(1.4, b.w * 0.4) / 2, dh = Math.min(2.2, b.h * 0.85);
    parts.push({ t: 'panel', pts: [[-hw, 0, hd], [-door, 0, hd], [-door, roofY(b, -door), hd], ...prof.filter((x) => x < -door).reverse().map((x) => [x, roofY(b, x), hd] as V3)], cover: b.sides, role: 'lateral' });
    parts.push({ t: 'panel', pts: [[door, 0, hd], [hw, 0, hd], ...[...prof].reverse().filter((x) => x > door).map((x) => [x, roofY(b, x), hd] as V3), [door, roofY(b, door), hd]], cover: b.sides, role: 'lateral' });
    parts.push({ t: 'panel', pts: [[-door, dh, hd], [door, dh, hd], [door, roofY(b, door), hd], ...prof.filter((x) => x > -door && x < door).reverse().map((x) => [x, roofY(b, x), hd] as V3), [-door, roofY(b, -door), hd]], cover: b.sides, role: 'lateral' });
  }

  // Plantio: fileiras ao longo da profundidade (com ou sem bancadas).
  if (b.crop !== 'nenhuma' && b.rows > 0) {
    const inner = b.w - 1.2;
    const step = b.rows > 1 ? inner / (b.rows - 1) : 0;
    const len = b.d - 1.6;
    const per = Math.max(1, Math.floor(len / b.spacing) + 1);
    const benchH = b.benches ? 0.8 : 0;
    for (let r = 0; r < b.rows; r++) {
      const x = b.rows > 1 ? -inner / 2 + r * step : 0;
      if (b.benches) parts.push({ t: 'bench', p: [x, 0, 0], w: Math.min(1, Math.max(0.5, step * 0.7 || 1)), d: len + 0.3, h: benchH });
      for (let i = 0; i < per; i++) parts.push({ t: 'plant', p: [x, benchH, -len / 2 + (per > 1 ? (i * len) / (per - 1) : len / 2)], crop: b.crop, s: 0.85 + ((r * 7 + i * 13) % 10) / 33 });
      if (b.irrigation) parts.push({ t: 'pipe', a: [x + 0.08, benchH + 0.02, -len / 2 - 0.2], b: [x + 0.08, benchH + 0.02, len / 2 + 0.2] });
    }
    if (b.irrigation) parts.push({ t: 'pipe', a: [-inner / 2, benchH + 0.02, -len / 2 - 0.2], b: [inner / 2, benchH + 0.02, -len / 2 - 0.2] });
  }

  // Placas solares sobre o telhado (lado que recebe sol, +x), em grade.
  if (b.panels > 0) {
    const segs: [number, number][] = [];
    for (let i = 0; i < prof.length - 1; i++) if (prof[i + 1] > 0.01 || b.roof === 'plano' || b.roof === 'uma-agua') segs.push([prof[i], prof[i + 1]]);
    let k = 0;
    for (const [x0, x1] of segs) {
      if (k >= b.panels) break;
      const y0 = roofY(b, x0), y1 = roofY(b, x1);
      const len = Math.hypot(x1 - x0, y1 - y0);
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const across = Math.max(0, Math.floor((len - 0.3) / (PANEL_H + 0.03)));
      const alongN = Math.max(0, Math.floor((b.d - 0.4) / (PANEL_W + 0.03)));
      for (let i = 0; i < across && k < b.panels; i++) for (let j = 0; j < alongN && k < b.panels; j++, k++) {
        const t = (0.15 + (i + 0.5) * (PANEL_H + 0.03)) / len;
        const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + 0.12;
        const z = -((alongN * (PANEL_W + 0.03)) / 2) + (j + 0.5) * (PANEL_W + 0.03);
        parts.push({ t: 'solar', p: [x, y, z], rx: 0, ry: 0, rz: ang, w: PANEL_H, h: PANEL_W });
      }
    }
  }

  // Luminárias penduradas na cumeeira (ou no centro).
  for (let i = 0; i < b.lights; i++) {
    const z = -hd + ((i + 0.5) * b.d) / b.lights;
    parts.push({ t: 'light', p: [0, Math.max(2.2, roofY(b, 0) - 0.5), z] });
  }
  return parts;
}

/** Quantos painéis cabem (para avisar quando o pedido passa do telhado). */
export const solarCount = (parts: Part[]) => parts.filter((p) => p.t === 'solar').length;

/* ---------------- Orçamento ---------------- */

export type BudgetLine = { id: string; cat: string; t: string; spec?: string; qty: number; unit: string; price: number; total: number; manual?: boolean };

const len3 = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
/** Área de um polígono plano 3D. */
function area3(pts: V3[]): number {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length];
    x += a[1] * c[2] - a[2] * c[1]; y += a[2] * c[0] - a[0] * c[2]; z += a[0] * c[1] - a[1] * c[0];
  }
  return Math.hypot(x, y, z) / 2;
}

/** Preços de referência (R$) dos demais itens. */
export const CATALOG: Record<string, { t: string; unit: string; price: number; cat: string; spec?: string }> = {
  base: { t: 'Base de pilar com chumbadores', unit: 'un', price: 38, cat: 'Estrutura' },
  fix: { t: 'Kit de parafusos e conexões (50 pç)', unit: 'kit', price: 65, cat: 'Estrutura' },
  pintura: { t: 'Tinta esmalte sintético', unit: 'L', price: 52, cat: 'Estrutura', spec: 'Com fundo anticorrosivo' },
  vedacao: { t: 'Perfis de vedação e silicone', unit: 'm', price: 9, cat: 'Fechamento' },
  'piso-concreto': { t: 'Piso de concreto 8 cm', unit: 'm²', price: 95, cat: 'Piso' },
  'piso-brita': { t: 'Brita nº 1 sobre manta', unit: 'm²', price: 28, cat: 'Piso' },
  'piso-grama': { t: 'Grama esmeralda em placas', unit: 'm²', price: 18, cat: 'Piso' },
  'piso-deck': { t: 'Deck de madeira tratada', unit: 'm²', price: 240, cat: 'Piso' },
  'piso-terra': { t: 'Preparo do solo e nivelamento', unit: 'm²', price: 6, cat: 'Piso' },
  muda: { t: 'Mudas', unit: 'un', price: 2.5, cat: 'Plantio' },
  vaso: { t: 'Vaso / saco de cultivo', unit: 'un', price: 4.5, cat: 'Plantio' },
  substrato: { t: 'Substrato', unit: 'L', price: 0.9, cat: 'Plantio' },
  bancada: { t: 'Bancada de cultivo (metro linear)', unit: 'm', price: 120, cat: 'Plantio' },
  gotejo: { t: 'Mangueira gotejadora', unit: 'm', price: 2.2, cat: 'Irrigação' },
  'irrig-kit': { t: 'Kit irrigação (filtro, válvula, timer)', unit: 'kit', price: 480, cat: 'Irrigação' },
  painel: { t: 'Painel solar', unit: 'un', price: 720, cat: 'Energia solar' },
  inversor: { t: 'Inversor on-grid', unit: 'kW', price: 950, cat: 'Energia solar', spec: 'Dimensionado pela potência' },
  'fix-solar': { t: 'Estrutura de fixação por painel', unit: 'un', price: 140, cat: 'Energia solar' },
  'cabo-solar': { t: 'Cabo solar 6 mm²', unit: 'm', price: 8.5, cat: 'Energia solar' },
  stringbox: { t: 'String box / proteção CC', unit: 'un', price: 690, cat: 'Energia solar' },
  luminaria: { t: 'Luminária LED 50 W', unit: 'un', price: 120, cat: 'Elétrica' },
  'cabo-eletrico': { t: 'Cabo elétrico 2,5 mm²', unit: 'm', price: 4.2, cat: 'Elétrica' },
  'mo-estrutura': { t: 'Montagem da estrutura e fechamento', unit: 'm²', price: 85, cat: 'Mão de obra' },
  'mo-solar': { t: 'Instalação solar e homologação', unit: 'kWp', price: 650, cat: 'Mão de obra' },
  'mo-eletrica': { t: 'Instalação elétrica', unit: 'ponto', price: 90, cat: 'Mão de obra' },
};

export function budget(b0: Partial<BuildData>, parts = buildParts(b0)): { lines: BudgetLine[]; subtotal: number; margin: number; total: number; area: number; kwp: number } {
  const b = normBuild(b0);
  const P = (id: string, def: number) => b.prices?.[id] ?? def;
  const lines: BudgetLine[] = [];
  const add = (id: string, qty: number, over: Partial<BudgetLine> = {}) => {
    if (!(qty > 0)) return;
    const c = CATALOG[id];
    const price = P(id, over.price ?? c?.price ?? 0);
    const q = Math.round(qty * 100) / 100;
    lines.push({ id, cat: over.cat ?? c?.cat ?? 'Outros', t: over.t ?? c?.t ?? id, spec: over.spec ?? c?.spec, qty: q, unit: over.unit ?? c?.unit ?? 'un', price, total: q * price });
  };
  const beams = parts.filter((p): p is Extract<Part, { t: 'beam' }> => p.t === 'beam');
  const meters = beams.reduce((s, p) => s + len3(p.a, p.b), 0);
  const pf = PROFILES[b.frame];
  const bars = Math.ceil((meters * 1.08) / 6);
  add('perfil:' + b.frame, bars, { cat: 'Estrutura', t: pf.label, spec: `${meters.toFixed(1)} m de peças + 8% de perda, barras de 6 m`, unit: 'barra', price: pf.price });
  const pilares = beams.filter((p) => p.role === 'pilar' || (p.role === 'suporte' && p.a[1] === 0)).length;
  add('base', pilares);
  add('fix', Math.ceil((beams.length * 2) / 50));
  if (pf.metal && b.frameColor !== 'galvanizado') add('pintura', Math.ceil((meters * (pf.round ? Math.PI * pf.size : 4 * pf.size)) / 8));
  // Fechamentos por material (com 10% de perda).
  const byCover = new Map<Cover, number>();
  for (const p of parts) if (p.t === 'panel') byCover.set(p.cover, (byCover.get(p.cover) ?? 0) + area3(p.pts));
  for (const [c, a] of byCover) {
    const cv = COVERS[c];
    add('cobertura:' + c, a * 1.1, { cat: 'Fechamento', t: cv.label, spec: `${a.toFixed(1)} m² + 10% de perda`, unit: 'm²', price: cv.price });
    if (cv.kind === 'vidro' || cv.kind === 'poli') add('vedacao', a * 1.2);
  }
  const area = b.w * b.d;
  add('piso-' + b.floor, area);
  const plants = parts.filter((p) => p.t === 'plant').length;
  if (plants) {
    add('muda', plants, { t: `Mudas de ${CROPS[b.crop].toLowerCase()}` });
    if (b.benches || b.crop === 'morango' || b.crop === 'flores') add('vaso', plants);
    add('substrato', plants * (b.crop === 'tomate' ? 8 : 3));
  }
  for (const p of parts) if (p.t === 'bench') add('bancada', p.d);
  const pipes = parts.filter((p): p is Extract<Part, { t: 'pipe' }> => p.t === 'pipe').reduce((s, p) => s + len3(p.a, p.b), 0);
  if (pipes) { add('gotejo', pipes * 1.05); add('irrig-kit', 1); }
  const panels = solarCount(parts);
  const kwp = (panels * b.watts) / 1000;
  if (panels) {
    add('painel', panels, { t: `Painel solar ${b.watts} W`, spec: `${kwp.toFixed(2)} kWp no total` });
    add('inversor', Math.ceil(kwp * 0.9));
    add('fix-solar', panels);
    add('cabo-solar', panels * 6 + 20);
    add('stringbox', Math.ceil(panels / 20));
  }
  const lights = parts.filter((p) => p.t === 'light').length;
  if (lights) { add('luminaria', lights); add('cabo-eletrico', b.d + lights * 4 + 15); }
  if (b.labor) {
    const covered = b.kind === 'solar' ? 0 : area;
    add('mo-estrutura', covered);
    if (panels) add('mo-solar', kwp);
    if (lights) add('mo-eletrica', lights);
  }
  for (const [i, e] of (b.extras ?? []).entries()) {
    const q = Number(e.qty) || 0, pr = Number(e.price) || 0;
    if (e.t) lines.push({ id: 'extra:' + i, cat: e.cat || 'Itens adicionais', t: e.t, qty: q, unit: e.unit || 'un', price: pr, total: q * pr, manual: true });
  }
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const margin = (subtotal * b.margin) / 100;
  return { lines, subtotal, margin, total: subtotal + margin, area, kwp };
}

/** Converte de reais para a moeda do projeto. */
export function conv(b: Pick<BuildData, 'currency' | 'rates'>, brl: number): number {
  return b.currency === 'BRL' ? brl : brl / (b.rates?.[b.currency] || 1);
}
export function money(b: Pick<BuildData, 'currency' | 'rates'>, brl: number, digits = 2): string {
  const v = conv(b, brl);
  const loc = b.currency === 'USD' ? 'en-US' : b.currency === 'EUR' ? 'de-DE' : 'pt-BR';
  return v.toLocaleString(loc, { style: 'currency', currency: b.currency, minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Cotação do dia (reais por dólar e por euro). */
export async function fetchRates(): Promise<{ USD: number; EUR: number }> {
  const r = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL');
  if (!r.ok) throw new Error('Cotação indisponível agora.');
  const j = await r.json();
  const usd = Number(j?.USDBRL?.bid), eur = Number(j?.EURBRL?.bid);
  if (!(usd > 0 && eur > 0)) throw new Error('Cotação inválida.');
  return { USD: usd, EUR: eur };
}

/** CSV do orçamento (separador ;, para Excel em português). */
export function budgetCSV(b0: Partial<BuildData>): string {
  const b = normBuild(b0);
  const r = budget(b);
  const f = (n: number) => conv(b, n).toFixed(2).replace('.', ',');
  const rows = [['Categoria', 'Item', 'Especificação', 'Qtd', 'Unidade', `Preço unit. (${b.currency})`, `Total (${b.currency})`]];
  for (const l of r.lines) rows.push([l.cat, l.t, l.spec ?? '', String(l.qty).replace('.', ','), l.unit, f(l.price), f(l.total)]);
  rows.push([], ['', 'Subtotal', '', '', '', '', f(r.subtotal)], ['', `Margem (${b.margin}%)`, '', '', '', '', f(r.margin)], ['', 'Total', '', '', '', '', f(r.total)]);
  return rows.map((row) => row.map((c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(';')).join('\n');
}
