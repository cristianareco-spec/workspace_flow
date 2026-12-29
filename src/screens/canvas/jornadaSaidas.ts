/**
 * Exportar só uma jornada (0.48), sem passar pela foto da tela: imagem, PDF com letra, PowerPoint, draw.io e Mermaid saem do desenho do motor,
 * no tamanho natural dele, que é largo. Aqui também mora o que as saídas precisam da tela: salvar, ler as cores e desenhar emoji.
 */
import { abrir, deBase64, paraBase64 } from '../../data/compactar';
import { normJornada } from '../../data/jornada';
import { desenhoSvg, desenhar, PALETA_CLARA, PALETA_ESCURA, type Desenho } from '../../data/jornadaDesenho';
import { INTER_PDF } from '../../data/pdfLetra';
import type { Retrato } from '../../data/pdfVetor';
import { CORES_CLARAS, type Cores } from '../../data/quadroFormas';
import type { TramaEdge, TramaNode } from '../../data/types';
import { desktop } from '../../platform';
import { jornadaDe, mermaidFile, toDrawio, toPdfVetor, toPptx } from './exporters';

export async function saveBytes(name: string, data: Blob | string): Promise<string | null> {
  if (desktop) {
    const bytes = typeof data === 'string' ? decodeURIComponent(data.slice(data.indexOf(',') + 1)) : new Uint8Array(await data.arrayBuffer());
    return desktop.app.exportFile(name, bytes);
  }
  const a = document.createElement('a');
  a.download = name;
  a.href = typeof data === 'string' ? data : URL.createObjectURL(data);
  a.click();
  if (typeof data !== 'string') window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return name;
}

/* ---------- imagem ---------- */
/** As jornadas a exportar, quando não há mais nada na escolha (nem ligação entre elas). Senão, null: o quadro é fotografado. */
export function soJornadas(nodes: TramaNode[], edges: TramaEdge[], scope: 'all' | 'sel'): TramaNode[] | null {
  const sel = scope === 'sel' ? nodes.filter((n) => n.selected) : [], l = (sel.length ? sel : nodes).filter((n) => !n.hidden), ids = new Set(l.map((n) => n.id));
  return l.length && l.every((n) => n.type === 'jornada') && !edges.some((e) => ids.has(e.source) && ids.has(e.target)) ? l : null;
}
let letra: Promise<string> | null = null;
/** O Inter dentro do SVG: a imagem abre igual em computador que não tem a fonte. */
const letraCss = () => (letra ??= Promise.all(([400, 700] as const).map(async (p) => `@font-face{font-family:'Inter Trama';font-weight:${p};src:url(data:font/ttf;base64,${paraBase64(await abrir(deBase64(INTER_PDF[p].z)))}) format('truetype')}`)).then((l) => l.join('')));
type Colocada = { z: Desenho; x: number; y: number; e: number };
async function svgDe(l: Colocada[], o: { fundo: boolean; escuro: boolean }): Promise<{ svg: string; w: number; h: number }> {
  // uma jornada só sai no tamanho natural do desenho; várias, na posição e na escala que têm no quadro
  const uma = l.length === 1, pal = o.escuro ? PALETA_ESCURA : PALETA_CLARA, m = uma ? 0 : 32, q = uma ? [{ z: l[0].z, x: 0, y: 0, e: 1 }] : l, x0 = Math.min(...q.map((j) => j.x)) - m, y0 = Math.min(...q.map((j) => j.y)) - m;
  const w = Math.ceil(Math.max(...q.map((j) => j.x + j.z.w * j.e)) - x0 + m), h = Math.ceil(Math.max(...q.map((j) => j.y + j.z.h * j.e)) - y0 + m);
  const partes = q.map((j) => desenhoSvg(j.z, pal, "'Inter Trama', Inter, 'Segoe UI', Arial, sans-serif", false).replace(/^<svg [^>]*?width="[^"]*" height="[^"]*"/, `<svg x="${j.x - x0}" y="${j.y - y0}" width="${j.z.w * j.e}" height="${j.z.h * j.e}"`));
  return { w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>${await letraCss()}</style>${o.fundo ? `<rect width="${w}" height="${h}" fill="${pal.folha}"/>` : ''}${partes.join('')}</svg>` };
}
async function imagem(l: Colocada[], o: { fundo: boolean; escuro: boolean; escala: number }, tipo: 'png' | 'svg'): Promise<Blob | string> {
  const { svg, w, h } = await svgDe(l, o), url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; if (tipo === 'svg') return url;
  const img = new Image(); img.src = url; await img.decode();
  // o navegador não desenha imagem com mais de 16384 pontos de lado
  const k = Math.min(o.escala, 16000 / w, 16000 / h), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('A imagem ficou grande demais. Tente uma escala menor.'))), 'image/png'));
}
export const imagemDasJornadas = (l: TramaNode[], todos: TramaNode[], o: { fundo: boolean; escuro: boolean; escala: number }, tipo: 'png' | 'svg') => imagem(l.map((n) => jornadaDe(n, todos)), o, tipo);

/* ---------- o que o PDF e o PowerPoint leem da tela ---------- */
/** Emoji e letra que o Inter do arquivo não tem, desenhados pelo sistema em pontos de imagem. */
export const retratar: Retrato = (t, cor, peso) => {
  const T = 128, c = document.createElement('canvas'), fonte = `${peso} ${T}px 'Inter Variable', Inter, 'Segoe UI', 'Segoe UI Emoji', sans-serif`; let g = c.getContext('2d', { willReadFrequently: true })!; g.font = fonte;
  const larg = Math.max(1, Math.ceil(g.measureText(t).width)); if (larg > T * 8) return null;
  c.width = larg; c.height = Math.round(T * 1.4); g = c.getContext('2d', { willReadFrequently: true })!; g.font = fonte; g.fillStyle = cor; g.fillText(t, 0, T * 1.05);
  const p = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, rgb = new Uint8Array(n * 3), alfa = new Uint8Array(n); for (let i = 0; i < n; i++) { rgb[i * 3] = p[i * 4]; rgb[i * 3 + 1] = p[i * 4 + 1]; rgb[i * 3 + 2] = p[i * 4 + 2]; alfa[i] = p[i * 4 + 3]; }
  return { w: c.width, h: c.height, rgb, alfa, larg: larg / T, sobe: 1.05, desce: c.height / T - 1.05 };
};
/** As cores do espaço no tema claro, com as trocas que a pessoa fez. No escuro valem as claras de sempre: slide e papel são brancos. */
export function coresDaTela(): Cores {
  if (document.documentElement.dataset.theme === 'dark') return CORES_CLARAS;
  const raiz = document.querySelector('.react-flow') ?? document.documentElement, el = document.createElement('i'), c = document.createElement('canvas'); c.width = c.height = 1; el.style.display = 'none'; raiz.append(el); const g = c.getContext('2d', { willReadFrequently: true })!;
  const ler = (v: string, padrao: string) => { el.style.color = ''; el.style.color = `var(${v}, ${padrao})`; g.fillStyle = '#fff'; g.fillRect(0, 0, 1, 1); g.fillStyle = padrao; g.fillStyle = getComputedStyle(el).color; g.fillRect(0, 0, 1, 1); return `#${[...g.getImageData(0, 0, 1, 1).data].slice(0, 3).map((q) => q.toString(16).padStart(2, '0')).join('')}`; };
  const P = CORES_CLARAS, out: Cores = { texto: ler('--text', P.texto), suave: ler('--text-2', P.suave), borda: ler('--border', P.borda), linha: ler('--line', P.linha), acento: ler('--accent', P.acento), folha: '#ffffff', cor: Object.fromEntries(Object.entries(P.cor).map(([n, q]) => [n, { bg: ler(`--c-${n}-bg`, q.bg), bd: ler(`--c-${n}-bd`, q.bd), fg: ler(`--c-${n}-fg`, q.fg), ln: ler(`--c-${n}-ln`, q.ln), forte: ler(`--c-${n}-forte`, q.forte) }])) };
  el.remove(); return out;
}

/* ---------- uma jornada, direto ---------- */
export type FormatoJornada = 'pptx' | 'pdf' | 'png' | 'svg' | 'drawio' | 'mmd' | 'copiar' | 'copiartexto';
export const FORMATOS_JORNADA: { id: FormatoJornada; nome: string; dica: string }[] = [
  { id: 'pptx', nome: 'PowerPoint', dica: 'Um slide com formas e textos que você edita' },
  { id: 'pdf', nome: 'PDF', dica: 'Texto nítido, que dá para copiar' },
  { id: 'png', nome: 'Imagem PNG', dica: 'Pronta para colar em qualquer lugar' },
  { id: 'svg', nome: 'Imagem SVG', dica: 'Nítida em qualquer tamanho' },
  { id: 'drawio', nome: 'draw.io', dica: 'Abre editável no diagrams.net' },
  { id: 'mmd', nome: 'Mermaid', dica: 'O fluxo em texto' },
  { id: 'copiar', nome: 'Copiar como imagem', dica: 'Cole numa conversa ou num documento' },
  { id: 'copiartexto', nome: 'Copiar em Mermaid', dica: 'Cole no GitHub ou no Notion' },
];
/**
 * Exporta só esta jornada, no tamanho natural dela. Devolve a frase do aviso, ou null se a pessoa cancelou o "Salvar como".
 * Imagem e SVG seguem o tema da tela; PDF, PowerPoint e draw.io saem no claro.
 */
export async function exportarJornada(dados: unknown, formato: FormatoJornada, nome?: string): Promise<string | null> {
  const d = normJornada(dados), z = desenhar(d), titulo = (nome ?? d.titulo).trim() || 'Jornada', arq = titulo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '') || 'jornada';
  const n = { id: 'jornada', type: 'jornada', position: { x: 0, y: 0 }, width: z.w, height: z.h, data: d } as unknown as TramaNode, o = { fundo: true, escuro: document.documentElement.dataset.theme === 'dark', escala: 2 }, uma = [{ z, x: 0, y: 0, e: 1 }];
  const salvar = async (b: Blob | string | null, ext: string, oQue: string) => { if (!b) throw new Error('Não deu para montar o arquivo.'); const r = await saveBytes(`${arq}.${ext}`, b); return r && `${oQue}: ${r}`; };
  switch (formato) {
    case 'pptx': return salvar((await toPptx([n], [], titulo)).blob, 'pptx', 'PowerPoint salvo');
    case 'pdf': return salvar(await toPdfVetor([n], [], titulo, { retrato: retratar }), 'pdf', 'PDF salvo');
    case 'png': case 'svg': return salvar(await imagem(uma, o, formato), formato, 'Imagem salva');
    case 'drawio': return salvar(new Blob([toDrawio([n], [], titulo)], { type: 'text/plain;charset=utf-8' }), 'drawio', 'Arquivo salvo');
    case 'mmd': return salvar(new Blob([mermaidFile([n], []).text], { type: 'text/plain;charset=utf-8' }), 'mmd', 'Arquivo salvo');
    case 'copiartexto': await navigator.clipboard.writeText(mermaidFile([n], []).text); return 'Mermaid copiado. Cole no GitHub ou no Notion.';
    case 'copiar': { const b = await imagem(uma, o, 'png'); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b as Blob })]); return 'Imagem copiada. Cole onde quiser.'; }
  }
}
