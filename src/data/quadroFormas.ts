/**
 * O quadro em formas soltas (0.48): retângulos, setas de fase, textos e fios, com cor de verdade e em pixels. É o que o PowerPoint e o PDF
 * com letra leem. A Jornada vem pronta do motor (jornadaDesenho.ts); os outros elementos seguem o que o draw.io já cobria. Puro, sem tela.
 */
import { altDaLetra, bico, caminhoPreso, headPath, lerCaminho, linePath, pontoEm, shapePath } from './formas.ts';
import { CERTO_PADRAO, LIGA_NOME, type JornadaData } from './jornada.ts';
import { PALETA_CLARA, type Desenho, type Texto } from './jornadaDesenho.ts';
import { largura, quebrar, type Peso } from './jornadaLetra.ts';
import type { LineShape, ShapeKind } from './types';

export type Lado = 't' | 'l' | 'b' | 'r';
export type Trecho = { t: string; tam: number; cor: string; peso?: Peso; i?: boolean };
export type Paragrafo = { r: Trecho[]; al?: 'l' | 'ctr' | 'r'; /** Altura da linha. */ alt?: number };
export type Forma = {
  k: 'forma'; id: string; nome: string; /** Nome da forma no PowerPoint; 'livre' usa `d`. */ geo: string; aj?: number[]; x: number; y: number; w: number; h: number; giro?: number;
  /** Contorno em pixels, a partir do canto: o PDF desenha por ele. */ d?: string; /** Risco por cima, sem fundo (a boca do cilindro). */ risco?: string;
  fundo?: string; traco?: string; esp?: number; pontilhado?: 'dash' | 'sysDot'; op?: number;
  texto?: Paragrafo[]; ancora?: 't' | 'ctr' | 'b'; /** Folga do texto: esquerda, cima, direita, baixo. */ margem?: [number, number, number, number];
  /** Pontos de encaixe a mais, em fração da largura e da altura: onde um fio chega fora do meio do lado. */ portas?: [number, number, Lado][];
};
export type Ponta = 'triangle' | 'arrow' | 'oval' | 'diamond';
export type FioForma = { k: 'fio'; id: string; nome: string; pontos: [number, number][]; /** Forma e número do encaixe. */ de?: [string, number]; para?: [string, number]; curvo?: boolean; cor: string; esp: number; pontilhado?: 'dash' | 'sysDot'; ini?: Ponta; fim?: Ponta; op?: number };
export type Peca = Forma | FioForma | { k: 'jornada'; id: string; x: number; y: number; e: number; z: Desenho; d: JornadaData };
export type Folha = { x: number; y: number; w: number; h: number; pecas: Peca[]; /** Elementos que não viraram forma. */ fora: number };

/* ---------- encaixes ---------- */
const PADRAO: Record<Lado, number> = { t: 0, l: 1, b: 2, r: 3 };
/** Número do encaixe de cada lado, pela lista de cada forma no padrão do Office (presetShapeDefinitions). */
const ENCAIXE: Record<string, Partial<Record<Lado, number>>> = { ellipse: { t: 0, l: 2, b: 4, r: 6 }, can: { t: 1, l: 2, b: 3, r: 4 }, hexagon: { l: 3, r: 0 }, parallelogram: { t: 1, r: 2, b: 3, l: 5 }, livre: {} };
/** Prende uma ponta na forma. Fora do meio do lado, o cartão ganha um encaixe naquele ponto, e o fio fica onde está ao mover. */
function prender(f: Forma, x: number, y: number, lado: Lado): [string, number] | undefined {
  const fx = f.w ? (x - f.x) / f.w : 0.5, fy = f.h ? (y - f.y) / f.h : 0.5, meio = lado === 't' || lado === 'b' ? Math.abs(fx - 0.5) * f.w : Math.abs(fy - 0.5) * f.h;
  if (meio > 1 && f.geo === 'roundRect') {
    const l = (f.portas ??= []); let i = l.findIndex((p) => p[2] === lado && Math.abs(p[0] - fx) * f.w < 0.5 && Math.abs(p[1] - fy) * f.h < 0.5); if (i < 0) i = l.push([fx, fy, lado]) - 1;
    return [f.id, 4 + i];
  }
  const n = (ENCAIXE[f.geo] ?? PADRAO)[lado]; return n == null ? undefined : [f.id, n];
}
const ladoDe = ([x, y]: [number, number], [a, b]: [number, number]): Lado => (Math.abs(a - x) > Math.abs(b - y) ? (a > x ? 'r' : 'l') : b > y ? 'b' : 't');
/** Tira ponto repetido e ponto no meio de uma reta. */
export function limparPontos(p: [number, number][]): [number, number][] {
  const o: [number, number][] = [];
  for (const q of p) {
    const a = o[o.length - 1], b = o[o.length - 2]; if (a && Math.abs(a[0] - q[0]) < 0.05 && Math.abs(a[1] - q[1]) < 0.05) continue;
    if (a && b && ((Math.abs(b[0] - a[0]) < 0.05 && Math.abs(a[0] - q[0]) < 0.05 && (a[1] - b[1]) * (q[1] - a[1]) > 0) || (Math.abs(b[1] - a[1]) < 0.05 && Math.abs(a[1] - q[1]) < 0.05 && (a[0] - b[0]) * (q[0] - a[0]) > 0))) o.pop();
    o.push(q);
  }
  return o.length > 1 ? o : p.slice(0, 2);
}

/* ---------- a Jornada ---------- */
/** O texto inteiro, sem as quebras do desenho: no PowerPoint a caixa quebra sozinha, e a pessoa edita uma frase só. */
function inteiro(d: JornadaData, t: Texto): string {
  const id = t.de.slice(t.de.indexOf(':') + 1), junto = t.linhas.map((l) => l.t).join(' '), f = d.fases.findIndex((x) => x.id === id), p = d.passos.find((x) => x.id === id), r = d.papeis.find((x) => x.id === id);
  switch (t.campo) {
    case 'titulo': return d.titulo; case 'sub': return d.sub ?? junto; case 'certoNome': return d.certo ?? CERTO_PADRAO;
    case 'fase': return f < 0 ? junto : `${d.numeros === false ? '' : `${f + 1} · `}${d.fases[f].t}`; case 'certo': return d.fases[f]?.certo ?? junto;
    case 'papel': return r?.t ?? junto; case 'papelSub': return r?.sub ?? junto; case 'nome': return p?.nome ?? junto; case 't': return p?.t ?? junto; case 'passoSub': return p?.sub ?? junto;
    case 'rotulo': return d.ligas.find((x) => x.id === id)?.rotulo ?? junto; default: return junto;
  }
}
/** O que o próprio Office já recua o texto dos lados: o bico da seta e o canto redondo. */
const recuo = (f: Forma, r: number) => (f.geo === 'homePlate' ? 7 : f.geo === 'chevron' ? 14 : r * 0.29289);
const NOME_CAIXA = { fase: 'Fase', raia: 'Raia', papel: 'Papel', passo: 'Passo', certoNome: 'Está certo quando', certo: 'Certo', rotulo: 'Rótulo' } as const;
const FOLGA: Record<string, [number, number, number, number]> = { fase: [6, 2, 6, 2], papel: [8, 4, 8, 4], passo: [7, 4, 7, 4], certoNome: [8, 4, 8, 4], certo: [10, 4, 10, 4], rotulo: [2, 0, 2, 0] };
/** A jornada em formas: seta de fase, raias, cartões com o texto dentro e fios presos. `e` é a escala do card. */
export function formasDaJornada(d: JornadaData, z: Desenho, ox = 0, oy = 0, e = 1, pre = ''): (Forma | FioForma)[] {
  const C = PALETA_CLARA, out: (Forma | FioForma)[] = [], porId = new Map<string, Forma>();
  const par = (t: Texto): Paragrafo => ({ al: t.alinha === 'middle' ? 'ctr' : 'l', alt: t.alt * e, r: [{ t: inteiro(d, t), tam: t.tam * e, cor: C[t.cor], peso: t.peso }] });
  const textos = new Map<string, Texto[]>(); for (const t of z.textos) if (t.de) textos.set(t.de, [...(textos.get(t.de) ?? []), t]);
  const caixa = (c: Desenho['caixas'][number]) => {
    const ts = textos.get(c.id) ?? [], w = c.w * e, h = c.h * e, m = Math.min(w, h), f: Forma = {
      k: 'forma', id: pre + c.id, nome: `${NOME_CAIXA[c.tipo]}${ts.length && c.tipo !== 'certoNome' ? `: ${inteiro(d, ts[0])}` : ''}`, x: ox + c.x * e, y: oy + c.y * e, w, h,
      geo: c.pontos ? (c.pontos.length > 5 ? 'chevron' : 'homePlate') : c.r > 0 ? 'roundRect' : 'rect', aj: c.pontos ? [Math.round(((c.pontos[2][0] - c.pontos[1][0]) * e * 100000) / m)] : c.r > 0 ? [Math.min(50000, Math.round((c.r * e * 100000) / m))] : undefined,
      fundo: C[c.fundo], traco: c.borda && C[c.borda], esp: (c.esp ?? 1) * e, texto: ts.map(par), ancora: 'ctr', margem: (FOLGA[c.tipo] ?? [4, 2, 4, 2]).map((v) => v * e) as Forma['margem'],
    };
    // texto de duas linhas ou mais: a folga dos lados segue a linha mais larga, para o slide quebrar nos mesmos lugares do desenho
    if (ts.some((t) => t.linhas.length > 1)) { const larg = Math.max(...ts.flatMap((t) => t.linhas.map((l) => l.w))) + 5, lado = Math.max(e, ((c.w - larg) / 2 - recuo(f, c.r)) * e); f.margem = [lado, f.margem![1], lado, f.margem![3]]; }
    out.push(f); porId.set(c.id, f);
  };
  // título e subtítulo: caixas de texto do tamanho da folha
  for (const t of z.textos) if (t.campo === 'titulo' || t.campo === 'sub') out.push({ k: 'forma', id: `${pre}${t.campo}`, nome: t.campo === 'titulo' ? 'Título' : 'Subtítulo', geo: 'rect', x: ox + t.linhas[0].x * e, y: oy + (t.linhas[0].y - t.alt / 2 - t.tam * 0.364) * e, w: Math.max(80, z.w - 2 * t.linhas[0].x) * e, h: t.linhas.length * t.alt * e, texto: [par(t)], ancora: 't', margem: [0, 0, 0, 0] });
  z.caixas.filter((c) => c.tipo !== 'rotulo').forEach(caixa);
  for (const f of z.fios) {
    const p = f.pontos.map(([x, y]): [number, number] => [ox + x * e, oy + y * e]), n = p.length - 1, a = porId.get(`passo:${f.de}`), b = porId.get(`passo:${f.para}`), rot = d.ligas.find((l) => l.id === f.id)?.rotulo;
    out.push({ k: 'fio', id: `${pre}fio:${f.id}`, nome: `Ligação${rot ? `: ${rot}` : ''}`, pontos: p, de: a && prender(a, ...p[0], ladoDe(p[0], p[1])), para: b && prender(b, ...p[n], ladoDe(p[n], p[n - 1])), cor: C[f.cor], esp: f.esp * e, pontilhado: f.tracejado && 'dash', fim: 'triangle' });
  }
  z.caixas.filter((c) => c.tipo === 'rotulo').forEach(caixa);
  z.legenda.forEach((l, i) => out.push({ k: 'fio', id: `${pre}legenda:${i}`, nome: `Legenda: ${LIGA_NOME[l.tipo]}`, pontos: [[ox + l.x1 * e, oy + l.y1 * e], [ox + l.x2 * e, oy + l.y2 * e]], cor: C[l.cor], esp: l.esp * e, pontilhado: l.tracejado && 'dash' }));
  z.textos.filter((t) => t.campo === 'legenda').forEach((t, i) => { const l = t.linhas[0]; out.push({ k: 'forma', id: `${pre}legenda-nome:${i}`, nome: `Legenda: ${l.t}`, geo: 'rect', x: ox + l.x * e, y: oy + (l.y - t.tam * 0.364 - t.alt / 2) * e, w: (l.w + 10) * e, h: t.alt * e, texto: [par(t)], ancora: 'ctr', margem: [0, 0, 0, 0] }); });
  return out;
}

/* ---------- os outros elementos ---------- */
type D = Record<string, unknown>;
export type NoForma = { id: string; type?: string; data: D; x: number; y: number; w: number; h: number; zIndex?: number };
export type LigaForma = { id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null; data?: D };
/** Cores do tema claro: papel e slide são brancos. */
export type Cores = { cor: Record<string, { bg: string; bd: string; fg: string; ln: string; /** Cor cheia, para letra branca. */ forte: string }>; texto: string; suave: string; borda: string; linha: string; acento: string; folha: string };
export const CORES_CLARAS: Cores = {
  cor: {
    amarelo: { bg: '#FFF7DB', bd: '#E9D38C', fg: '#6B5300', ln: '#C99A06', forte: '#8A6500' }, laranja: { bg: '#FFEBDD', bd: '#F2B98F', fg: '#8A3A06', ln: '#E07020', forte: '#B45A00' }, rosa: { bg: '#FDE7EF', bd: '#EFB0C6', fg: '#8C1D47', ln: '#D6336C', forte: '#B8256E' }, roxo: { bg: '#EFEAFD', bd: '#C6B8F2', fg: '#4A2F9E', ln: '#7C5CE0', forte: '#6B3FB5' },
    azul: { bg: '#E6EEFD', bd: '#A9C0F2', fg: '#1F3F94', ln: '#3D6FE0', forte: '#1546E8' }, verde: { bg: '#E3F5EA', bd: '#A3D9B6', fg: '#0C5B32', ln: '#1F9D57', forte: '#1B7F46' }, cinza: { bg: '#F4F4F5', bd: '#CECECE', fg: '#0A0A0A', ln: '#8A8F98', forte: '#4B5568' }, branco: { bg: '#FFFFFF', bd: '#CECECE', fg: '#0A0A0A', ln: '#B5B9C0', forte: '#4B5568' },
    petroleo: { bg: '#DFF5FA', bd: '#97CEDA', fg: '#075566', ln: '#1A8295', forte: '#0B7285' },
  },
  texto: '#0A0A0A', suave: '#52525B', borda: '#E2E2E2', linha: '#A4A4A4', acento: '#D93A17', folha: '#FFFFFF',
};
/** Tabela sem herança: nome estranho vindo de fora ("constructor") não acha nada. */
export const tabela = <T extends object>(o: T): T => Object.assign(Object.create(null) as T, o);
/** Só cor que está mesmo na lista: "constructor" e parecidos não são cor. */
const corDe = (l: Cores['cor'], c: unknown) => (typeof c === 'string' && Object.hasOwn(l, c) ? l[c] : undefined);
const s = (v: unknown) => (v == null || typeof v === 'object' ? '' : String(v)), arr = <T>(v: unknown): T[] => (Array.isArray(v) ? v.filter((x) => x != null) : []) as T[];
export const TRACO_PX: Record<number, number> = tabela({ 1: 1.5, 2: 2.5, 4: 4.5 });
const LETRA_FORMA: Record<string, [number, number, Peso]> = tabela({ s: [14, 19, 400], m: [17, 23, 600], l: [22, 28, 600], xl: [30, 36, 600] }), LETRA_TEXTO: Record<string, [number, number, Peso]> = tabela({ s: [14, 20, 400], m: [20, 28, 600], l: [28, 36, 600], xl: [40, 46, 600] }), LETRA_LINHA: Record<string, [number, number, Peso]> = tabela({ s: [13, 18, 400], m: [16, 22, 600], l: [21, 27, 600], xl: [28, 34, 600] });
/** As linhas de um texto escrito pela pessoa, com as quebras dela e as da largura. */
export const linhasDe = (t: string, w: number, tam: number, peso: Peso = 400) => t.split('\n').flatMap((l) => (l.trim() ? quebrar(l, w, tam, peso, false) : ['']));
/** Traço de nota em Markdown vira texto limpo: marcador, título em negrito. */
const deNota = (t: string) => t.replace(/\r/g, '').split('\n').map((l) => { const h = /^\s*#{1,6}\s+(.*)$/.exec(l), u = /^\s*[-*]\s+(?:\[( |x)\]\s+)?(.*)$/i.exec(l); return { b: !!h, t: (h ? h[1] : u ? `${u[1] == null ? '•' : u[1] === ' ' ? '☐' : '☑'} ${u[2]}` : l.replace(/^>\s?/, '')).replace(/\*\*|__|`/g, '') }; });
const DOBRAS: Record<string, string> = tabela({ rect: 'rect', round: 'roundRect', pill: 'roundRect', ellipse: 'ellipse', diamond: 'diamond', hexagon: 'hexagon', parallelogram: 'parallelogram', cylinder: 'can', document: 'flowChartDocument', seta: 'homePlate', divisa: 'chevron' });

/** Rota de uma ligação: quem chama passa a do quadro, para o fio fazer o mesmo caminho. */
export type Rota = (a: [number, number], la: Lado, b: [number, number], lb: Lado) => [number, number][];
/** Resumo de elemento que tem conta própria (casa, estrutura): título e linhas. */
export type Resumo = (n: NoForma) => { titulo: string; linhas: string[] } | null;

/** O quadro inteiro (ou a escolha) em peças, na ordem de pintura. As medidas já chegam absolutas. */
export function formasDoQuadro(nos: NoForma[], ligas: LigaForma[], jornada: (n: NoForma) => { d: JornadaData; z: Desenho }, rota: Rota, cores: Cores = CORES_CLARAS, resumo: Resumo = () => null): Folha {
  const fundo: Peca[] = [], cima: Peca[] = [], fios: Peca[] = [], ponto = new Map<string, Forma>(), caixas = new Map(nos.map((n) => [n.id, n])); let fora = 0, extra = 0;
  const tom = (c: unknown) => corDe(cores.cor, c) ?? cores.cor.branco, tinta = (i: unknown) => (!i || i === 'tinta' ? cores.texto : i === 'acento' ? cores.acento : corDe(cores.cor, i)?.fg ?? cores.texto);
  const p = (t: string, tam: number, cor: string, peso: Peso = 400, al: Paragrafo['al'] = 'l', alt = Math.round(tam * 1.36)): Paragrafo => ({ al, alt, r: [{ t, tam, cor, peso }] });
  const caixas0 = [...nos].map((n, i) => ({ n, i })).sort((a, b) => (a.n.zIndex ?? 0) - (b.n.zIndex ?? 0) || a.i - b.i).map((q) => q.n);
  for (const n of caixas0) {
    const d = n.data, { id, x, y, w, h } = n, c = tom(d.color), op = typeof d.opacity === 'number' && d.opacity < 100 ? Math.max(0.05, d.opacity / 100) : undefined, tracejo = d.strokeStyle === 'dashed' ? 'dash' as const : d.strokeStyle === 'dotted' ? 'sysDot' as const : undefined;
    const r = (raio: number) => [Math.min(50000, Math.round((raio * 100000) / Math.max(1, Math.min(w, h))))], tit = s(d.title ?? d.name ?? d.text ?? d.label).trim();
    const cartao = (nome: string, texto: Paragrafo[], mais: Partial<Forma> = {}): Forma => ({ k: 'forma', id, nome, geo: 'roundRect', aj: r(10), x, y, w, h, fundo: cores.folha, traco: d.color ? c.bd : cores.borda, esp: 1.25, op, texto, ancora: 't', margem: [12, 9, 12, 9], ...mais });
    let f: Forma | undefined;
    switch (n.type) {
      case 'jornada': { const { d: dj, z } = jornada(n), e = Math.min(w / z.w, h / z.h); cima.push({ k: 'jornada', id, x, y, e, z, d: dj }); continue; }
      case 'phase': f = { ...cartao(`Fase: ${tit}`, [p(tit, 16, cores.texto, 600)], { aj: r(14), fundo: undefined, traco: cores.cor.branco.bd, esp: 1.5, pontilhado: 'dash', margem: [16, 12, 16, 8] }) }; fundo.push(f); ponto.set(id, f); continue;
      case 'lanes': {
        const l = arr<unknown>(d.lanes).map(s), vert = !!d.vertical, faixa = (vert ? w : h - 34) / (l.length || 1); f = cartao(`Raias: ${tit}`, [], { aj: r(8), fundo: undefined, traco: c.bd, esp: 1.5 });
        l.forEach((t, i) => {
          const q = vert ? { x: x + faixa * i, y: y + 34, w: faixa, h: h - 34 } : { x, y: y + 34 + faixa * i, w, h: faixa }, m = vert ? { ...q, h: 34 } : { ...q, w: 40 };
          fundo.push({ k: 'forma', id: `${id}-l${i}`, nome: `Raia: ${t}`, geo: 'rect', ...q, fundo: i % 2 ? cores.folha : c.bg, traco: c.bd, esp: 1, op });
          const nomeR: Forma = { k: 'forma', id: `${id}-n${i}`, nome: `Nome da raia: ${t}`, geo: 'rect', ...m, texto: [p(t, 13, c.fg, 600, 'ctr')], ancora: 'ctr', margem: [4, 2, 4, 2], op };
          // na raia deitada o nome fica em pé: a caixa gira em volta do próprio meio
          fundo.push(vert ? nomeR : { ...nomeR, x: x + 20 - faixa / 2, y: q.y + faixa / 2 - 20, w: faixa, h: 40, giro: -90 });
        });
        fundo.push({ k: 'forma', id: `${id}-t`, nome: `Título das raias: ${tit}`, geo: 'rect', x, y, w, h: 34, fundo: c.bg, traco: c.bd, esp: 1.5, texto: [p(tit, 14, c.fg, 600)], ancora: 'ctr', margem: [12, 2, 12, 2], op }); fundo.push(f); ponto.set(id, f); continue;
      }
      case 'room': {
        const sc = Number(d.scale) || 40, piso = d.floor === 'grama' ? '#E3F5EA' : d.floor === 'agua' ? '#DCEBFB' : d.floor === 'madeira' ? '#F5E7D6' : '#FFFFFF';
        f = { k: 'forma', id, nome: `Cômodo: ${tit}`, geo: 'rect', x, y, w, h, fundo: piso, traco: cores.texto, esp: 5, op, texto: [p(tit, 14, cores.texto, 600, 'ctr'), p(`${((w / sc) * (h / sc)).toFixed(2).replace('.', ',')} m²`, 12, cores.suave, 400, 'ctr')], ancora: 'ctr', margem: [8, 8, 8, 8] }; fundo.push(f); ponto.set(id, f); continue;
      }
      case 'opening': f = { k: 'forma', id, nome: 'Porta ou janela', geo: 'rect', x, y, w, h, giro: Number(d.rot) || undefined, fundo: '#FFFFFF', traco: cores.texto, esp: 1.5, op }; break;
      case 'line': {
        const pts = arr<[number, number]>(d.points).map(([a, b]): [number, number] => [a + x, b + y]); if (pts.length < 2) { fora++; continue; }
        const sw = TRACO_PX[Number(d.strokeWidth) || 2] ?? 2.5, cor = tinta(d.ink), forma = (s(d.shape) || 'straight') as LineShape, ini = d.start && d.start !== 'none' ? PONTA_LINHA[s(d.start)] : undefined, fimP = d.end === 'none' ? undefined : PONTA_LINHA[s(d.end) || 'arrow'] ?? 'arrow', a = pts[0], b = pts[pts.length - 1], comum = { k: 'fio' as const, id, nome: `Linha${d.label ? `: ${s(d.label)}` : ''}`, cor, esp: sw, pontilhado: tracejo, ini, fim: fimP, op };
        if (forma === 'elbow') { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; cima.push({ ...comum, pontos: limparPontos(Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [a, [mx, a[1]], [mx, b[1]], b] : [a, [a[0], my], [b[0], my], b]) }); }
        else if (pts.length === 2) cima.push({ ...comum, pontos: pts });
        else {
          // vários pontos: um traço livre só, com as pontas da seta desenhadas junto
          const p0 = pts.map(([q, k]): [number, number] => [q - x, k - y]), g = linePath(p0, forma);
          cima.push({ k: 'forma', id, nome: comum.nome, geo: 'livre', x, y, w, h, d: g.d, traco: cor, esp: sw, pontilhado: tracejo, op });
          for (const [pt, q, dir] of [[d.start, p0[0], g.start], [d.end ?? 'arrow', p0[p0.length - 1], g.end]] as const) { const hp = pt ? headPath(pt as 'arrow', q, dir, sw) : null; if (hp) cima.push({ k: 'forma', id: `${id}-p${extra++}`, nome: 'Ponta da linha', geo: 'livre', x, y, w, h, d: hp.d, traco: cor, esp: sw, fundo: hp.filled ? cor : undefined, op }); }
        }
        if (s(d.label).trim()) { const [tam, alt, peso] = LETRA_LINHA[s(d.size)] ?? LETRA_LINHA.s, m = pts.length % 2 ? pts[(pts.length - 1) / 2] : [(pts[pts.length / 2 - 1][0] + pts[pts.length / 2][0]) / 2, (pts[pts.length / 2 - 1][1] + pts[pts.length / 2][1]) / 2], ls = linhasDe(s(d.label), 248, tam, peso), lw = Math.max(...ls.map((q) => largura(q, tam, peso))) + 14; cima.push({ k: 'forma', id: `${id}-r`, nome: `Rótulo: ${s(d.label)}`, geo: 'rect', x: m[0] - lw / 2, y: m[1] - (ls.length * alt) / 2 - 2, w: lw, h: ls.length * alt + 4, fundo: cores.folha, texto: s(d.label).split('\n').map((q) => p(q, tam, cor, peso, 'ctr', alt)), ancora: 'ctr', margem: [2, 0, 2, 0], op }); }
        continue;
      }
      case 'draw': { const vw = Number(d.vw) || w, vh = Number(d.vh) || h; if (!s(d.d)) { fora++; continue; } f = { k: 'forma', id, nome: 'Desenho à mão', geo: 'livre', x, y, w, h, d: caminhoEscala(s(d.d), w / vw, h / vh), traco: tinta(d.ink ?? d.color), esp: TRACO_PX[Number(d.strokeWidth)] ?? (Number(d.stroke) || 2.5), pontilhado: tracejo, op }; break; }
      case 'text': { const [tam, alt, peso] = LETRA_TEXTO[s(d.size)] ?? LETRA_TEXTO.m; if (!s(d.text).trim()) { fora++; continue; } f = { k: 'forma', id, nome: `Texto: ${s(d.text).slice(0, 60)}`, geo: 'rect', x, y, w, h, op, texto: s(d.text).split('\n').map((q) => p(q, tam, tinta(d.ink ?? d.color), peso, d.align === 'center' ? 'ctr' : d.align === 'right' ? 'r' : 'l', alt)), ancora: 't', margem: [6, 4, 4, 0] }; break; }
      case 'note': {
        const l = deNota(s(d.text)), cn = tom(d.color ?? 'amarelo'), iw = w - 34, ih = h - 30 - (d.label ? 22 : 0), fixo = LETRA_NOTA[s(d.size)]; let tam = fixo ?? 40;
        while (!fixo && tam > 9 && l.reduce((q, z) => q + linhasDe(z.t, iw, tam * (z.b ? 1.2 : 1), z.b ? 700 : 400).length * tam * (z.b ? 1.6 : 1.34), 0) > ih) tam--;
        tam = fixo ?? Math.min(tam, Math.max(12, Math.floor(ih / 2.2))); const al = d.align === 'left' ? 'l' : d.align === 'right' ? 'r' : 'ctr';
        f = cartao(`Nota: ${tit.slice(0, 60)}`, [...(d.label ? [p(s(d.label).toUpperCase(), 11, cn.fg, 600)] : []), ...l.map((q) => p(q.t, q.b ? tam * 1.2 : tam, cn.fg, q.b ? 700 : 400, al, tam * (q.b ? 1.55 : 1.32)))], { aj: r(12), fundo: cn.bg, traco: cn.bd, ancora: 'ctr', margem: [14, 10, 14, 10] }); break;
      }
      case 'shape': {
        const kind = (DOBRAS[s(d.shape)] ? s(d.shape) : 'round') as ShapeKind, geo = DOBRAS[kind], L = typeof d.letra === 'number' && d.letra >= 4 && d.letra <= 200 ? d.letra : 0, [tam, alt, peso]: [number, number, Peso] = L ? [L, altDaLetra(L), d.negrito ? 700 : 400] : LETRA_FORMA[s(d.size)] ?? LETRA_FORMA.s, forte = d.fill === 'forte', vazio = (d.fill ?? (d.outline ? 'none' : 'solid')) === 'none', al = d.align === 'left' ? 'l' : d.align === 'right' ? 'r' : 'ctr', cf = forte ? '#FFFFFF' : d.ink ? tinta(d.ink) : c.fg, tamSub = L ? L * 0.846 : 11, m = Math.max(1, Math.min(w, h));
        const sub = s(d.sub) ? [p(s(d.sub), tamSub, cf, 400, al, L ? altDaLetra(tamSub) : 14)] : [], { d: dd, extra: linhaTopo } = shapePath(kind, w, h, d.edges as 'sharp' | undefined), raio = kind === 'pill' ? h / 2 : kind === 'round' ? (d.edges === 'sharp' ? 0 : 18) : kind === 'rect' && d.edges === 'round' ? 12 : 0;
        const dentro: [number, number, number, number] = kind === 'diamond' ? [2, 0, 2, 0] : kind === 'hexagon' || kind === 'parallelogram' ? [4, 2, 4, 2] : kind === 'seta' ? [L ? 23 : 14, 2, 16, 2] : kind === 'divisa' ? [10, 2, 10, 2] : L ? (kind === 'pill' ? [11, 4, 11, 4] : kind === 'round' ? [4, 4, 4, 4] : [9, 4, 9, 4]) : [12, 6, 12, 6];
        f = { k: 'forma', id, nome: `Forma: ${s(d.text).slice(0, 60) || s(d.icon) || kind}`, geo: geo === 'roundRect' && !raio ? 'rect' : geo === 'rect' && raio ? 'roundRect' : geo, d: dd, risco: linhaTopo, x, y, w, h, op, fundo: vazio ? undefined : forte ? c.forte : c.bg, traco: d.ink ? tinta(d.ink) : forte ? c.forte : vazio && !d.color ? cores.texto : c.bd, esp: TRACO_PX[Number(d.strokeWidth) || 1], pontilhado: tracejo,
          aj: raio ? r(raio) : kind === 'hexagon' ? [Math.round((Math.min(w * 0.18, h * 0.5) * 100000) / m), 115470] : kind === 'parallelogram' ? [Math.round((Math.min(w * 0.18, h) * 100000) / m)] : kind === 'seta' || kind === 'divisa' ? [Math.round((bico(w, h) * 100000) / m)] : kind === 'cylinder' ? [Math.min(50000, Math.round((Math.min(h * 0.12, w * 0.25) * 200000) / m))] : undefined, texto: [...(s(d.text) ? s(d.text).split('\n').map((q, i, l) => p(q, tam, cf, d.cabeca && !d.negrito && !i && l.length > 1 ? 700 : peso, al, alt)) : []), ...sub], ancora: 'ctr', margem: dentro };
        break;
      }
      case 'table': f = cartao(`Tabela: ${tit}`, [p(tit, 14, tom(d.color ?? 'azul').fg, 700), ...arr<D>(d.fields).map((q): Paragrafo => ({ al: 'l', alt: 20, r: [...(q.k ? [{ t: `${s(q.k).toUpperCase()}  `, tam: 11, cor: cores.acento, peso: 700 as Peso }] : []), { t: s(q.n), tam: 13, cor: cores.texto }, ...(q.t ? [{ t: `  ${s(q.t)}`, tam: 12, cor: cores.suave }] : [])] }))], { traco: tom(d.color ?? 'azul').bd }); break;
      case 'card': { const e = !!d.dark, txt = e ? '#F3F3F6' : cores.texto, sv = e ? '#B5B5BD' : cores.suave, meta = [d.status ? `● ${s(d.status)}` : '', arr<D>(d.tags).map((q) => s(q.t)).filter(Boolean).join(' · ')].filter(Boolean); f = cartao(`Card: ${tit}`, [p(tit, 14, txt, 600), ...(s(d.text) ? s(d.text).split('\n').map((q) => p(q, 13, sv)) : []), ...arr<D>(d.tasks).map((q) => p(`${q.done ? '☑' : '☐'} ${s(q.t)}`, 12, sv)), ...meta.map((q) => p(q, 11, sv, 600))], e ? { fundo: '#17171C', traco: '#17171C' } : {}); break; }
      case 'hub': { const ch = d.color && d.color !== 'acento' ? tom(d.color) : { ...tom('azul'), ln: cores.acento }; f = { ...cartao(`Fonte: ${tit}`, [p(tit, 14, cores.texto, 700, 'ctr'), ...(d.sub ? [p(s(d.sub), 12, cores.suave, 400, 'ctr')] : [])], { ancora: 'ctr' }), geo: d.shape === 'hexagono' ? 'hexagon' : d.shape === 'quadrado' ? 'roundRect' : 'ellipse', aj: d.shape === 'hexagono' ? [25000, 115470] : d.shape === 'quadrado' ? r(14) : undefined, fundo: ch.bg, traco: ch.ln, esp: 2, margem: [4, 4, 4, 4] }; break; }
      case 'app': f = cartao(`Aplicativo: ${tit}`, [p(tit, 14, cores.texto, 700), ...s(d.content).split('\n').slice(0, 14).map((q) => p(q, 12, cores.suave))]); break;
      case 'group': f = cartao(`Grupo: ${tit}`, [p(tit, 14, cores.texto, 700), ...arr<D>(d.rows).map((q): Paragrafo => ({ al: 'l', alt: 20, r: [{ t: s(q.t), tam: 13, cor: cores.texto }, ...(q.sub ? [{ t: `  ${s(q.sub)}`, tam: 12, cor: cores.suave }] : [])] }))]); break;
      case 'pin': { const lb = s(d.label), g = { k: 'forma' as const, id, nome: `Pin${lb ? `: ${lb}` : ''}`, geo: 'ellipse', x: x + w / 2 - 14, y, w: 28, h: 28, fundo: tom(d.color ?? 'roxo').ln, traco: '#FFFFFF', esp: 2, op }; f = g; if (lb) cima.push({ k: 'forma', id: `${id}-r`, nome: `Nome do pin: ${lb}`, geo: 'rect', x: x + w / 2 - 80, y: y + 30, w: 160, h: 20, texto: [p(lb, 12, cores.texto, 600, 'ctr')], ancora: 't', margem: [0, 0, 0, 0], op }); break; }
      case 'widget': {
        const k = s(d.kind) || 'metrica', nums = arr<number>(d.values), nomes = arr<unknown>(d.labels).map(s), v = `${s(d.value)}${s(d.unit) ? ` ${s(d.unit)}` : ''}`.trim(), itens = arr<D>(d.items).map((q) => [s(q.t), s(q.s), s(q.v)].filter(Boolean).join(' · '));
        const corpo = itens.length ? itens : k === 'interruptor' ? [d.on ? 'Ligado' : 'Desligado'] : d.value == null && nums.length ? nums.map((q, i) => `${nomes[i] ? `${nomes[i]}: ` : ''}${String(q).replace('.', ',')}`) : [];
        f = cartao(`Indicador: ${tit}`, [p(tit, 13, cores.suave, 600), ...(d.value != null && k !== 'interruptor' ? [p(v.replace('.', ','), 24, cores.texto, 700)] : []), ...(d.sub ? [p(s(d.sub), 12, cores.suave)] : []), ...corpo.map((q) => p(q, 12, cores.texto))]); break;
      }
      default: {
        const res = resumo(n), linhas = res?.linhas ?? (n.type === 'checklist' ? arr<D>(d.items).map((q) => `${q.done ? '☑' : '☐'} ${s(q.t)}`) : n.type === 'milestone' && d.date ? [s(d.date)] : n.type === 'step' && d.n ? [`Etapa ${s(d.n)}${d.minutes ? ` · ${s(d.minutes)} min` : ''}`] : n.type === 'link' && d.url ? [s(d.url)] : []), t = res?.titulo ?? tit;
        if (!t) { fora++; continue; } f = cartao(t, [p(t, 14, cores.texto, 600), ...linhas.map((q) => p(q, 12, cores.suave))], linhas.length ? {} : { ancora: 'ctr' });
      }
    }
    // o que não cabe na altura do elemento encolhe até caber: no quadro ele rola ou esconde, no slide não dá
    if (f.texto?.length && !['shape', 'text', 'note'].includes(s(n.type))) caber(f);
    cima.push(f); ponto.set(id, f);
  }
  for (const l of ligas) {
    const a = caixas.get(l.source), b = caixas.get(l.target), d = l.data ?? {}; if (!a || !b || d.attach) continue;
    const natural = (q: NoForma, o: NoForma): Lado => { const dx = o.x + o.w / 2 - q.x - q.w / 2, dy = o.y + o.h / 2 - q.y - q.h / 2; return Math.abs(dx) * (q.h + o.h) > Math.abs(dy) * (q.w + o.w) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'b' : 't'; };
    const lado = (v: unknown, q: NoForma, o: NoForma): Lado => (/^[tlbr]$/.test(s(v)) ? s(v) as Lado : natural(q, o)), la = lado(l.sourceHandle, a, b), lb = lado(l.targetHandle, b, a);
    const em = (q: NoForma, k: Lado): [number, number] => { const lat = q.type === 'step' ? Math.min(51, q.h / 2) : q.h / 2; return k === 't' ? [q.x + q.w / 2, q.y] : k === 'b' ? [q.x + q.w / 2, q.y + q.h] : k === 'l' ? [q.x, q.y + lat] : [q.x + q.w, q.y + lat]; };
    const p0 = em(a, la), p1 = em(b, lb), forma = s(d.shape) || 'smooth', via = typeof d.via === 'number' && forma === 'smooth' && (la === 'l' || la === 'r'), fora1 = p0[0] + (la === 'l' ? -20 : 20), preso = caminhoPreso(d.pontos, p0, p1, la, lb), pontos = preso ? limparPontos(preso) : forma === 'straight' ? [p0, p1] : via ? limparPontos([p0, [fora1, p0[1]], [fora1, p1[1] + Number(d.via)], [p1[0], p1[1] + Number(d.via)], p1]) : limparPontos(rota(p0, la, p1, lb));
    const fa = ponto.get(l.source), fb = ponto.get(l.target), cor = !d.color ? cores.linha : d.color === 'acento' ? cores.acento : corDe(cores.cor, d.color)?.ln ?? cores.linha, ponta = PONTA_LINHA[s(d.head) || 'arrow'] ?? 'arrow', rot = s(d.label).trim();
    fios.push({ k: 'fio', id: `liga:${l.id}`, nome: `Ligação${rot ? `: ${rot}` : ''}`, pontos, de: fa && prender(fa, ...pontos[0], la), para: fb && prender(fb, ...pontos[pontos.length - 1], lb), curvo: !preso && forma === 'curve', cor, esp: Number(d.width) || 1.5, pontilhado: d.dotted ? 'sysDot' : d.dashed ? 'dash' : undefined, ini: d.arrows === 'both' ? ponta : undefined, fim: d.arrows === 'none' ? undefined : ponta });
    // no caminho preso o rótulo é o do desenho: uma linha sobre o fio, sem borda
    if (rot && preso) { const tam = Number(d.letra) || 11, [mx, my] = pontoEm(preso, typeof d.em === 'number' ? d.em : 0.5), lw = largura(rot, tam, 400) + 14, lh = altDaLetra(tam) + 4; cima.push({ k: 'forma', id: `liga-r:${l.id}`, nome: `Rótulo: ${rot}`, geo: 'rect', x: mx - lw / 2, y: my - lh / 2, w: lw, h: lh, fundo: cores.folha, texto: [p(rot, tam, d.color && d.color !== 'acento' ? tinta(d.color) : cores.texto, 400, 'ctr', altDaLetra(tam))], ancora: 'ctr', margem: [2, 0, 2, 0] }); }
    else if (rot) { const [mx, my] = meioDe(pontos), lw = largura(rot, 11, 600) + 14; cima.push({ k: 'forma', id: `liga-r:${l.id}`, nome: `Rótulo: ${rot}`, geo: 'roundRect', aj: [50000], x: mx - lw / 2, y: my - 10, w: lw, h: 20, fundo: cores.folha, traco: d.color ? cor : cores.borda, esp: 1, texto: [p(rot, 11, d.color ? cor : cores.suave, 600, 'ctr', 15)], ancora: 'ctr', margem: [2, 0, 2, 0] }); }
  }
  const pecas = [...fundo, ...fios, ...cima], b = pecas.reduce((m, q) => {
    const l = q.k === 'fio' ? q.pontos : q.k === 'jornada' ? [[q.x, q.y], [q.x + q.z.w * q.e, q.y + q.z.h * q.e]] : [[q.x, q.y], [q.x + q.w, q.y + q.h]];
    // caixa girada de lado: o que vale é o retângulo que ela ocupa
    if (q.k === 'forma' && q.giro && Math.abs(q.giro) % 180 === 90) { const cx = q.x + q.w / 2, cy = q.y + q.h / 2; l[0] = [cx - q.h / 2, cy - q.w / 2]; l[1] = [cx + q.h / 2, cy + q.w / 2]; }
    for (const [x, y] of l) { m[0] = Math.min(m[0], x); m[1] = Math.min(m[1], y); m[2] = Math.max(m[2], x); m[3] = Math.max(m[3], y); } return m;
  }, [Infinity, Infinity, -Infinity, -Infinity]);
  const so = pecas.length === 1 && pecas[0].k === 'jornada' ? 0 : 32; // a jornada já traz a margem dela
  return pecas.length ? { x: b[0] - so, y: b[1] - so, w: b[2] - b[0] + 2 * so, h: b[3] - b[1] + 2 * so, pecas, fora } : { x: 0, y: 0, w: 960, h: 540, pecas, fora };
}
/** Dá para o PDF desenhar igual ao quadro, com letra de verdade? Só jornadas, textos, formas lisas, setas e as ligações entre eles; o resto segue como imagem. */
export function soVetor(nos: NoForma[], ligas: LigaForma[]): boolean {
  const lisa = (d: D) => (!d.font || d.font === 'sans') && !d.flipX && !d.flipY && !(Number(d.rough) > 0) && !(d.sketch && d.rough == null), ids = new Set(nos.map((n) => n.id));
  return nos.length > 0 && nos.every(({ type, data: d }) => type === 'jornada' || (type === 'text' && lisa(d)) || (type === 'line' && lisa(d) && d.start !== 'bar' && d.end !== 'bar') || (type === 'shape' && lisa(d) && !d.icon && (!d.fill || d.fill === 'solid' || d.fill === 'forte' || d.fill === 'none')))
    && ligas.filter((l) => ids.has(l.source) && ids.has(l.target)).every(({ data: d = {} }) => d.attach || (!d.dots && !d.tag && d.head !== 'bar' && (!!d.pontos || !/^\d{1,3}$/.test(s(d.label)))));
}
const LETRA_NOTA: Record<string, number | undefined> = tabela({ s: 13, m: 17, l: 23, xl: 32 });
const PONTA_LINHA: Record<string, Ponta> = tabela({ arrow: 'arrow', triangle: 'triangle', dot: 'oval', diamond: 'diamond', bar: 'arrow' });
/** O ponto do meio do fio, contado pelo comprimento. */
export const meioDe = (p: [number, number][]) => pontoEm(p, 0.5);
const alturaDe = (f: Forma, k: number) => (f.texto ?? []).reduce((q, t) => { const m = Math.max(...t.r.map((r) => r.tam)) * k, w = f.w - (f.margem?.[0] ?? 0) - (f.margem?.[2] ?? 0); return q + linhasDe(t.r.map((r) => r.t).join(''), Math.max(20, w), m, t.r.some((r) => (r.peso ?? 400) > 400) ? 700 : 400).length * (t.alt ?? m * 1.36) * (t.alt ? k : 1); }, 0);
function caber(f: Forma) {
  const cabe = f.h - (f.margem?.[1] ?? 0) - (f.margem?.[3] ?? 0); let k = 1; while (k > 0.5 && alturaDe(f, k) > cabe) k -= 0.05;
  if (k < 1) f.texto = f.texto!.map((t) => ({ ...t, alt: t.alt && t.alt * k, r: t.r.map((r) => ({ ...r, tam: r.tam * k })) }));
}
const caminhoEscala = (d: string, ex: number, ey: number) => (ex === 1 && ey === 1 ? d : escalar(d, ex, ey));
function escalar(d: string, ex: number, ey: number): string { return lerCaminho(d).map((c) => (c[0] === 'Z' ? 'Z' : c[0] + c.slice(1).map((v, i) => +((v as number) * (i % 2 ? ey : ex)).toFixed(2)).join(' '))).join(' '); }
