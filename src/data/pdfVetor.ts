/**
 * PDF com letra de verdade (0.48), escrito à mão: uma página do tamanho do desenho, traço em vetor e texto que dá para selecionar, buscar e copiar.
 * O Inter vai dentro do arquivo (pdfLetra.ts). O que ele não tem, como emoji, entra como uma letra feita de imagem, que também se copia.
 * Puro, igual no Node e no navegador; a imagem dessas letras vem de quem chama (`Retrato`).
 */
import { apertar, deBase64, juntar } from './compactar.ts';
import { headPath, lerCaminho } from './formas.ts';
import { INTER_PDF, LETRAS_PDF } from './pdfLetra.ts';
import { PALETA_CLARA, type CorRef, type Desenho } from './jornadaDesenho.ts';
import type { Peso } from './jornadaLetra.ts';
import { limparPontos, linhasDe, type FioForma, type Folha, type Forma, type Ponta } from './quadroFormas.ts';

/** Uma letra que a fonte não tem, em pontos de imagem: cor e transparência. `larg` em relação ao tamanho da letra. */
export type Retratada = { w: number; h: number; rgb: Uint8Array; alfa: Uint8Array; larg: number; /** Quanto a imagem sobe e desce da linha de base, em relação ao tamanho. */ sobe: number; desce: number };
export type Retrato = (letra: string, cor: string, peso: Peso) => Retratada | null;

const ONDE = new Map([...LETRAS_PDF].map((c, i) => [c, i + 1])), LARG = Object.fromEntries(([400, 600, 700] as Peso[]).map((p) => [p, Array.from({ length: INTER_PDF[p].larg.length / 2 }, (_, i) => parseInt(INTER_PDF[p].larg.slice(i * 2, i * 2 + 2), 36))])) as Record<Peso, number[]>;
const n = (v: number) => { const r = Math.round(v * 1000) / 1000; return Object.is(r, -0) ? '0' : String(Math.abs(r) < 1e-6 ? 0 : r); };
const hex4 = (v: number) => v.toString(16).toUpperCase().padStart(4, '0'), utf16 = (t: string) => [...Array(t.length).keys()].map((i) => hex4(t.charCodeAt(i))).join('');
const textoPdf = (t: string) => `<FEFF${utf16(t)}>`;
/** Letras como a pessoa vê: emoji composto e bandeira contam uma só. */
const partir = (t: string): string[] => (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }).segment(t)].map((s) => s.segment) : [...t]);

class Folheto {
  ops: string[] = []; usadas = new Map<Peso, Set<number>>(); transp = new Map<number, string>();
  retratos = new Map<string, { i: number; r: Retratada | null; letra: string }>(); private retrato?: Retrato;
  constructor(retrato?: Retrato) { this.retrato = retrato; }
  op(...p: (string | number)[]) { this.ops.push(p.map((v) => (typeof v === 'number' ? n(v) : v)).join(' ')); }
  cor(c: string, traco = false) { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); this.op(...v, traco ? 'RG' : 'rg'); }
  alfa(a?: number) { if (a == null) return; const k = Math.round(a * 100); if (!this.transp.has(k)) this.transp.set(k, `G${k}`); this.op(`/G${k} gs`); }
  caminho(d: string, x = 0, y = 0, e = 1) { for (const c of lerCaminho(d)) if (c[0] === 'Z') this.op('h'); else { const v = c.slice(1).map((q, i) => (i % 2 ? y : x) + (q as number) * e); this.op(...v, c[0] === 'M' ? 'm' : c[0] === 'L' ? 'l' : 'c'); } }
  pontos(p: [number, number][], fecha = false) { p.forEach(([x, y], i) => this.op(x, y, i ? 'l' : 'm')); if (fecha) this.op('h'); }
  ret(x: number, y: number, w: number, h: number, r = 0) {
    r = Math.min(r, w / 2, h / 2); if (r <= 0) { this.op(x, y, w, h, 're'); return; } const k = r * 0.44772;
    this.op(x + r, y, 'm'); this.op(x + w - r, y, 'l'); this.op(x + w - k, y, x + w, y + k, x + w, y + r, 'c'); this.op(x + w, y + h - r, 'l'); this.op(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h, 'c'); this.op(x + r, y + h, 'l'); this.op(x + k, y + h, x, y + h - k, x, y + h - r, 'c'); this.op(x, y + r, 'l'); this.op(x, y + k, x + k, y, x + r, y, 'c'); this.op('h');
  }
  /** Pinta o caminho aberto: fundo, traço ou os dois. */
  pintar(fundo?: string, traco?: string, esp = 1, tracejo?: number[], ponta = 0) {
    if (fundo) this.cor(fundo); if (traco) { this.cor(traco, true); this.op(esp, 'w'); this.op(ponta, 'J 1 j'); this.op(`[${(tracejo ?? []).map(n).join(' ')}] 0 d`); }
    this.op(fundo && traco ? 'B' : fundo ? 'f' : traco ? 'S' : 'n');
  }
  private letras(t: string, cor: string, peso: Peso): { f: string; cod: string; larg: number }[] {
    return partir(t.normalize('NFC')).flatMap((g) => {
      const i = ONDE.get(g); if (i) { this.usadas.set(peso, (this.usadas.get(peso) ?? new Set()).add(i)); return [{ f: `F${peso}`, cod: hex4(i), larg: LARG[peso][i - 1] }]; }
      if (/^[\p{Cf}\p{Variation_Selector}\s]*$/u.test(g)) { this.usadas.set(peso, (this.usadas.get(peso) ?? new Set()).add(1)); return /\s/.test(g) ? [{ f: `F${peso}`, cod: hex4(1), larg: LARG[peso][0] }] : []; }
      const ch = `${g}|${cor}|${peso}`; let r = this.retratos.get(ch); if (!r) this.retratos.set(ch, r = { i: this.retratos.size, r: this.retrato?.(g, cor, peso) ?? null, letra: g });
      return [{ f: `R${Math.floor(r.i / 200)}`, cod: ((r.i % 200) + 32).toString(16).toUpperCase().padStart(2, '0'), larg: Math.round((r.r?.larg ?? 0.9) * 1000) }];
    });
  }
  /** Uma linha de texto. `x` é o começo, o meio ou o fim, conforme `al`; `y`, a linha de base. */
  texto(t: string, x: number, y: number, tam: number, cor: string, peso: Peso = 400, al: 'l' | 'ctr' | 'r' = 'l') {
    const l = this.letras(t, cor, peso); if (!l.length) return; const larg = (l.reduce((s, q) => s + q.larg, 0) * tam) / 1000;
    this.cor(cor); this.op('BT'); this.op(1, 0, 0, -1, al === 'ctr' ? x - larg / 2 : al === 'r' ? x - larg : x, y, 'Tm');
    for (let i = 0; i < l.length;) { let j = i; while (j < l.length && l[j].f === l[i].f) j++; this.op(`/${l[i].f}`, tam, 'Tf'); this.op(`<${l.slice(i, j).map((q) => q.cod).join('')}>`, 'Tj'); i = j; }
    this.op('ET');
  }
}

/* ---------- pintar ---------- */
function jornada(p: Folheto, z: Desenho, x: number, y: number, e: number) {
  const C = (c: CorRef) => PALETA_CLARA[c]; p.op('q'); p.op(e, 0, 0, e, x, y, 'cm');
  const caixa = (c: Desenho['caixas'][number]) => { if (c.pontos) p.pontos(c.pontos, true); else p.ret(c.x, c.y, c.w, c.h, c.r); p.pintar(C(c.fundo), c.borda && C(c.borda), c.esp ?? 1); };
  z.caixas.filter((c) => c.tipo !== 'rotulo').forEach(caixa);
  for (const f of z.fios) { const q = [...f.pontos], [, a, b] = f.seta; q[q.length - 1] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; p.pontos(q); p.pintar(undefined, C(f.cor), f.esp, f.tracejado); p.pontos(f.seta, true); p.pintar(C(f.cor)); }
  z.caixas.filter((c) => c.tipo === 'rotulo').forEach(caixa);
  for (const l of z.legenda) { p.pontos([[l.x1, l.y1], [l.x2, l.y2]]); p.pintar(undefined, C(l.cor), l.esp, l.tracejado); }
  for (const t of z.textos) for (const l of t.linhas) p.texto(l.t, l.x, l.y, t.tam, C(t.cor), t.peso, t.alinha === 'middle' ? 'ctr' : 'l');
  p.op('Q');
}
const tracejoDe = (t: 'dash' | 'sysDot' | undefined, e: number) => (t === 'dash' ? [e * 4, e * 3] : t ? [0.1, e * 2.6] : undefined);
function forma(p: Folheto, f: Forma) {
  p.op('q'); p.alfa(f.op); p.op(1, 0, 0, 1, f.x, f.y, 'cm');
  if (f.giro) { const a = (f.giro * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), cx = f.w / 2, cy = f.h / 2; p.op(c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy, 'cm'); }
  if (f.fundo || f.traco) { if (f.d) p.caminho(f.d); else if (f.geo === 'ellipse') p.caminho(`M0 ${f.h / 2} A${f.w / 2} ${f.h / 2} 0 1 1 ${f.w} ${f.h / 2} A${f.w / 2} ${f.h / 2} 0 1 1 0 ${f.h / 2} Z`); else p.ret(0, 0, f.w, f.h, f.geo === 'roundRect' ? ((f.aj?.[0] ?? 0) * Math.min(f.w, f.h)) / 100000 : 0); p.pintar(f.fundo, f.traco, f.esp, tracejoDe(f.pontilhado, f.esp ?? 1), f.pontilhado === 'sysDot' || f.geo === 'livre' ? 1 : 0); if (f.risco) { p.caminho(f.risco); p.pintar(undefined, f.traco, f.esp, tracejoDe(f.pontilhado, f.esp ?? 1)); } }
  if (f.texto?.length) {
    const m = f.margem ?? [0, 0, 0, 0], canto = f.geo === 'diamond' ? [f.w * 0.22, 0] : f.geo === 'hexagon' || f.geo === 'parallelogram' ? [f.w * 0.2 - 4, 0] : [0, 0], w = f.w - m[0] - m[2] - 2 * canto[0], h = f.h - m[1] - m[3] - 2 * canto[1];
    const ls = f.texto.flatMap((t) => { const r = t.r[0], alt = t.alt ?? r.tam * 1.36; return linhasDe(t.r.map((q) => q.t).join(''), Math.max(8, w), r.tam, r.peso).map((l) => ({ l, r, alt, al: t.al ?? 'l' as const })); }), alto = ls.reduce((s, q) => s + q.alt, 0);
    let y = m[1] + canto[1] + (f.ancora === 't' ? 0 : f.ancora === 'b' ? h - alto : (h - alto) / 2);
    for (const q of ls) { p.texto(q.l, m[0] + canto[0] + (q.al === 'ctr' ? w / 2 : q.al === 'r' ? w : 0), y + q.alt / 2 + q.r.tam * 0.364, q.r.tam, q.r.cor, q.r.peso, q.al); y += q.alt; }
  }
  p.op('Q');
}
const CABECA: Record<Ponta, 'arrow' | 'triangle' | 'dot' | 'diamond'> = { arrow: 'arrow', triangle: 'triangle', oval: 'dot', diamond: 'diamond' };
function fio(p: Folheto, f: FioForma) {
  p.op('q'); p.alfa(f.op); const q = limparPontos(f.pontos), u = q.length - 1;
  if (f.curvo && u > 1) { const a = q[0], b = q[u], [c, d] = [q[1], q[u - 1]]; p.op(...a, 'm'); p.op(...c, ...d, ...b, 'c'); } else p.pontos(q);
  p.pintar(undefined, f.cor, f.esp, tracejoDe(f.pontilhado, f.esp), f.pontilhado === 'sysDot' ? 1 : 0);
  for (const [t, at, de] of [[f.ini, q[0], q[1]], [f.fim, q[u], q[u - 1]]] as const) { const hp = t && headPath(CABECA[t], at, Math.atan2(at[1] - de[1], at[0] - de[0]), f.esp * 0.6); if (hp) { p.caminho(hp.d); p.pintar(hp.filled ? f.cor : undefined, f.cor, f.esp, undefined, 1); } }
  p.op('Q');
}

/* ---------- o arquivo ---------- */
/** PDF de uma página. Um pixel do quadro vale 0,75 ponto; página maior que o limite do formato encolhe inteira. */
export async function pdfDe(folha: Folha, titulo = 'trama', o: { retrato?: Retrato; fundo?: string; em?: Date } = {}): Promise<Uint8Array<ArrayBuffer>> {
  const k = Math.min(0.75, 14400 / folha.w, 14400 / folha.h), W = folha.w * k, H = folha.h * k, p = new Folheto(o.retrato), enc = new TextEncoder();
  if (o.fundo) { p.op(0, 0, W, H, 're'); p.pintar(o.fundo); }
  // o eixo do PDF sobe; o do quadro desce
  p.op(k, 0, 0, -k, -folha.x * k, H + folha.y * k, 'cm');
  for (const q of folha.pecas) if (q.k === 'jornada') jornada(p, q.z, q.x, q.y, q.e); else if (q.k === 'fio') fio(p, q); else forma(p, q);

  const partes: Uint8Array[] = [], onde: number[] = []; let pos = 0, livre = 1;
  const por = (...b: (string | Uint8Array)[]) => { for (const q of b) { const c = typeof q === 'string' ? enc.encode(q) : q; partes.push(c); pos += c.length; } }, novo = () => livre++;
  const obj = (i: number, ...b: (string | Uint8Array)[]) => { onde[i] = pos; por(`${i} 0 obj\n`, ...b, '\nendobj\n'); }, fluxo = async (i: number, dado: Uint8Array | string, mais = '') => { const z = await apertar(typeof dado === 'string' ? enc.encode(dado) : dado); obj(i, `<< ${mais} /Filter /FlateDecode /Length ${z.length} >>\nstream\n`, z, '\nendstream'); };
  const mapa = (l: [string, string][], larg: number) => { const b: string[] = []; for (let i = 0; i < l.length; i += 100) b.push(`${Math.min(100, l.length - i)} beginbfchar\n${l.slice(i, i + 100).map(([c, t]) => `<${c}> <${utf16(t)}>`).join('\n')}\nendbfchar`); return `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<${'0'.repeat(larg)}> <${'F'.repeat(larg)}>\nendcodespacerange\n${b.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`; };
  por('%PDF-1.7\n%', new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3]), '\n');
  const [cat, pags, pag, cont, info] = [novo(), novo(), novo(), novo(), novo()], fontes: string[] = [], letras = [...LETRAS_PDF];
  for (const [peso, us] of p.usadas) {
    const F = INTER_PDF[peso], [f, cid, desc, arq, uni] = [novo(), novo(), novo(), novo(), novo()], nome = `TRAMAA+Inter-${peso === 400 ? 'Regular' : peso === 600 ? 'SemiBold' : 'Bold'}`, l = [...us].sort((a, b) => a - b), z = deBase64(F.z); fontes.push(`/F${peso} ${f} 0 R`);
    obj(f, `<< /Type /Font /Subtype /Type0 /BaseFont /${nome} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${uni} 0 R >>`);
    obj(cid, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${nome} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${desc} 0 R /CIDToGIDMap /Identity /DW 600 /W [${l.map((i) => `${i} [${LARG[peso][i - 1]}]`).join(' ')}] >>`);
    obj(desc, `<< /Type /FontDescriptor /FontName /${nome} /Flags 32 /FontBBox [${F.caixa.join(' ')}] /ItalicAngle 0 /Ascent ${F.sobe} /Descent ${F.desce} /CapHeight ${F.alta} /StemV ${peso === 400 ? 88 : 140} /FontFile2 ${arq} 0 R >>`);
    obj(arq, `<< /Length ${z.length} /Length1 ${F.n} /Filter /FlateDecode >>\nstream\n`, z, '\nendstream'); await fluxo(uni, mapa(l.map((i) => [hex4(i), letras[i - 1]]), 4));
  }
  const ret = [...p.retratos.values()];
  for (let g = 0; g * 200 < ret.length; g++) {
    const l = ret.slice(g * 200, g * 200 + 200), [f, uni] = [novo(), novo()], proc: string[] = [], figs: string[] = [], larg: number[] = []; fontes.push(`/R${g} ${f} 0 R`);
    for (const { i, r } of l) {
      const c = novo(), nome = `c${i}`, w = Math.round((r?.larg ?? 0.9) * 1000); proc.push(`/${nome} ${c} 0 R`); larg.push(w);
      if (r) { const [im, sm] = [novo(), novo()]; figs.push(`/I${i} ${im} 0 R`); await fluxo(im, r.rgb, `/Type /XObject /Subtype /Image /Width ${r.w} /Height ${r.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask ${sm} 0 R`); await fluxo(sm, r.alfa, `/Type /XObject /Subtype /Image /Width ${r.w} /Height ${r.h} /ColorSpace /DeviceGray /BitsPerComponent 8`); await fluxo(c, `${w} 0 d0 q ${w} 0 0 ${n((r.sobe + r.desce) * 1000)} 0 ${n(-r.desce * 1000)} cm /I${i} Do Q`); }
      // sem imagem da letra: um quadrinho no lugar, e o texto copiado continua certo
      else await fluxo(c, `${w} 0 d0 50 w 100 0 ${w - 200} 700 re S`);
    }
    await fluxo(uni, mapa(l.map(({ i, letra }) => [((i % 200) + 32).toString(16).toUpperCase().padStart(2, '0'), letra]), 2));
    obj(f, `<< /Type /Font /Subtype /Type3 /Name /R${g} /FontBBox [0 -300 1500 1200] /FontMatrix [0.001 0 0 0.001 0 0] /FirstChar 32 /LastChar ${31 + l.length} /Widths [${larg.join(' ')}] /Encoding << /Type /Encoding /Differences [32 ${l.map(({ i }) => `/c${i}`).join(' ')}] >> /CharProcs << ${proc.join(' ')} >> /Resources << /XObject << ${figs.join(' ')} >> >> /ToUnicode ${uni} 0 R >>`);
  }
  await fluxo(cont, p.ops.join('\n'));
  obj(cat, `<< /Type /Catalog /Pages ${pags} 0 R /Lang (pt-BR) /ViewerPreferences << /DisplayDocTitle true >> >>`); obj(pags, `<< /Type /Pages /Kids [${pag} 0 R] /Count 1 >>`);
  obj(pag, `<< /Type /Page /Parent ${pags} 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /Contents ${cont} 0 R /Resources << /Font << ${fontes.join(' ')} >> /ExtGState << ${[...p.transp].map(([v, g]) => `/${g} << /ca ${v / 100} /CA ${v / 100} >>`).join(' ')} >> >> >>`);
  const q = o.em ?? new Date(), dd = (v: number) => String(v).padStart(2, '0'); obj(info, `<< /Title ${textoPdf(titulo)} /Producer (trama) /CreationDate (D:${q.getUTCFullYear()}${dd(q.getUTCMonth() + 1)}${dd(q.getUTCDate())}${dd(q.getUTCHours())}${dd(q.getUTCMinutes())}${dd(q.getUTCSeconds())}Z) >>`);
  const xref = pos; por(`xref\n0 ${livre}\n0000000000 65535 f \n${Array.from({ length: livre - 1 }, (_, i) => `${String(onde[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${livre} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return juntar(partes);
}
