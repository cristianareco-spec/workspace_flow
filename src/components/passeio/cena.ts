/**
 * O que está na tela agora, para o passeio dos novelos (0.42): a parte livre do quadro, onde está cada elemento, a casa de
 * cada um, o aviso e a pílula. Só lê a tela; quem decide para onde ir é data/passeio.ts.
 */
import { live } from '../../ai/live';
import { ramos, temasDe } from '../../data/ramos';
import { useTrama } from '../../data/store';
import type { TramaEdge, TramaNode } from '../../data/types';
import { assento, type Andante, type Caixa, type Destino, type P } from '../../data/passeio';

/** Tamanho do novelo quando anda, em px de tela: o mesmo com o quadro perto ou longe. */
export const TAM = 62;
/** Os pés da pelúcia ficam a 88% da altura do desenho. */
export const PES = 0.88;

export const caixaDe = (el: Element): Caixa => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

/** Painéis que flutuam por cima do quadro, dos lados. O de propriedades só encosta na direita sem nada escolhido; com um elemento escolhido, ele abre ao lado do elemento. */
const PAINEIS = '.structure-panel, .ai-panel, .chat-dock, .focus-panel, .lib-panel, .cm-painel, .cv-inspetor';
const paineis = () => (live.ui.selected.length ? PAINEIS : `${PAINEIS}, .style-panel`);
/** A parte da tela em que dá para sentar: sem a barra de cima, as ferramentas e os painéis abertos. */
export function areaLivre(): Caixa {
  const W = window.innerWidth, H = window.innerHeight, quadro = !!document.querySelector('.canvas-root');
  let x0 = 6, x1 = W - 6;
  if (quadro) for (const el of document.querySelectorAll(paineis())) {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 120) continue;
    if (r.left > W * 0.45) x1 = Math.min(x1, r.left - 6); else if (r.right < W * 0.55) x0 = Math.max(x0, r.right + 6);
  }
  if (x1 - x0 < 260) { x0 = 6; x1 = W - 6; }
  const y0 = quadro ? 52 : 6;
  return { x: x0, y: y0, w: x1 - x0, h: H - y0 - (quadro ? 66 : 6) };
}

/** O minimapa e o zoom, embaixo à esquerda, quando nenhum painel os cobre. */
export function cantoDe(area: Caixa): Caixa | undefined {
  let topo = Infinity, dir = 0;
  for (const el of document.querySelectorAll('.canvas-root :is(.react-flow__minimap, .zoom-bar)')) { const r = el.getBoundingClientRect(); if (r.width && r.right > area.x) { topo = Math.min(topo, r.top - 6); dir = Math.max(dir, r.right + 6); } }
  return dir ? { x: 0, y: topo, w: dir, h: window.innerHeight - topo } : undefined;
}

/* ---------- O quadro ---------- */
/** Como o quadro está agora: quanto andou e o zoom. */
export type Vista = { x: number; y: number; z: number };
/** O texto muda quando a pessoa anda ou dá zoom: comparar é de graça, medir a tela não é. */
export const textoDaVista = () => document.querySelector<HTMLElement>('.canvas-root .react-flow__viewport')?.style.transform ?? '';
export function vistaDe(texto: string): Vista | undefined {
  const m = texto.match(/translate\(\s*(-?[\d.e+-]+)px[,\s]+(-?[\d.e+-]+)px\s*\)\s*scale\(\s*([\d.e+-]+)/);
  return m ? { x: Number(m[1]), y: Number(m[2]), z: Number(m[3]) } : undefined;
}
/** O mesmo lugar do quadro, depois que a pessoa andou ou deu zoom. */
export const leva = (p: P, a: Vista, b: Vista): P => [((p[0] - a.x) / a.z) * b.z + b.x, ((p[1] - a.y) / a.z) * b.z + b.y];

/** Tamanho dele conforme o zoom: inteiro de perto, um quarto menor quando o quadro inteiro cabe na tela. */
const porte = () => { const z = vistaDe(textoDaVista())?.z ?? 1; return Math.min(1, Math.max(0.74, 0.62 + z * 0.6)); };

/** O card de um novelo e o da turma são a casa deles, não um lugar para visitar. */
const CASA = /react-flow__node-(novelo|mutirao)\b/;
const seletor = (id: string) => CSS.escape(id);
const noNaTela = (id: string) => document.querySelector<HTMLElement>(`.canvas-root .react-flow__node[data-id="${seletor(id)}"]`);

/** O que está guardado do quadro: cada elemento e o que um ramo fechado esconde. */
let indice: { nos: TramaNode[]; setas: TramaEdge[]; por: Map<string, TramaNode>; some: Set<string> } | undefined;
function dados(quadro: string) {
  const q = useTrama.getState().boards[quadro];
  if (!q) return undefined;
  if (indice?.nos !== q.nodes || indice.setas !== q.edges) indice = { nos: q.nodes, setas: q.edges, por: new Map(q.nodes.map((n) => [n.id, n])), some: ramos(q.edges, temasDe(q.nodes)).escondidos };
  return indice;
}
/** Um card de fase tem lugar certo só enquanto a rolagem dela o mostra: escondido, a posição guardada cai em cima de outro. */
const faseDe = (n: TramaNode, por: Map<string, TramaNode>) => { const p = n.parentId ? por.get(n.parentId) : undefined; return p?.type === 'pipe' ? p : undefined; };
/** Em que elemento ele senta para chegar neste: nele mesmo ou, se a rolagem o escondeu, na fase que o guarda. Apagado ou num ramo fechado: em nenhum. */
export function ondeSenta(quadro: string, id: string): string | undefined {
  if (noNaTela(id)) return id;
  const q = dados(quadro), n = q?.por.get(id);
  if (!q || !n || n.hidden || q.some.has(id)) return undefined;
  const fase = faseDe(n, q.por);
  return fase ? (q.some.has(fase.id) ? undefined : fase.id) : id;
}
/** Posição de quem o quadro nem desenhou, por estar fora da vista: sai do que está guardado. */
function guardado(quadro: string, id: string): Caixa | undefined {
  const q = dados(quadro), n = q?.por.get(id);
  if (!q || !n || n.hidden || q.some.has(id) || CASA.test(`react-flow__node-${n.type}`) || faseDe(n, q.por)) return undefined;
  let { x, y } = n.position;
  for (let p = n.parentId, i = 0; p && i < 8; i++) { const a = q.por.get(p); if (!a) break; if (a.hidden) return undefined; x += a.position.x; y += a.position.y; p = a.parentId; }
  const v = vistaDe(textoDaVista());
  return v && { x: v.x + x * v.z, y: v.y + y * v.z, w: (n.width ?? n.measured?.width ?? 200) * v.z, h: (n.height ?? n.measured?.height ?? 120) * v.z };
}
export function caixaDoNo(quadro: string, id: string): Caixa | undefined { const el = noNaTela(id); return el ? (CASA.test(el.className) ? undefined : caixaDe(el)) : guardado(quadro, id); }

const cruza = (a: Caixa, b: Caixa) => [Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)] as const;
/** Está na parte do quadro que se vê? Um pedacinho na beirada não conta. */
export function veNo(quadro: string, id: string, area: Caixa): 'dentro' | 'fora' | undefined {
  const c = caixaDoNo(quadro, id);
  if (!c || (!c.w && !c.h)) return undefined;
  const [w, h] = cruza(c, area);
  return w >= Math.min(34, c.w * 0.6) && h >= Math.min(22, c.h * 0.6) ? 'dentro' : 'fora';
}
/** Com uma ferramenta de desenho na mão, uma camada transparente cobre o quadro: ainda é o quadro. */
const QUADRO = ':is(.react-flow, .draw-layer)';
/** Um card aberto na tela inteira cobre o quadro todo, mesmo morando dentro dele. */
export const telaCheia = () => document.body.classList.contains('cd-max');
/** O quadro está na frente, sem janela, outra vista, card na tela inteira ou apresentação por cima? */
export function quadroNaFrente(): boolean {
  if (telaCheia() || document.querySelector('.presenting')) return false;
  const quem = document.elementsFromPoint(window.innerWidth / 2, window.innerHeight / 2).find((e) => !e.closest('.ag-ilha-lugar'));
  return !!quem?.closest(`.canvas-root ${QUADRO}`);
}

/* ---------- Casa, aviso, pílula e espaços ---------- */
/** A casa que está à vista: o lugar dele no card da turma ou no card dele. Dentro do tear, só vale o que a rolagem mostra. */
export function casaDe(id: string, area: Caixa): HTMLElement | undefined {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-casa="${seletor(id)}"]`)) {
    const c = caixaDe(el);
    if (c.w < 14) continue;
    const janela = el.closest('.te-rola'), livre = janela ? caixaDe(janela) : undefined;
    const quase = (b: Caixa) => { const [w, h] = cruza(c, b); return w > c.w * 0.6 && h > c.h * 0.6; };
    if (quase(area) && (!livre || quase(livre))) return el;
  }
  return undefined;
}
/** O lugar dele no aviso do que ele está fazendo, embaixo da tela. O aviso de outro trabalho dele não vale, e um que está indo embora não chama mais ninguém. */
export const avisoDe = (a: Andante) => document.querySelector<HTMLElement>(`.ag-ilha-lugar [data-aviso-de="${seletor(a.novelo)}"][data-aviso-do="${seletor(a.raiz)}"]:not([data-indo])`) ?? undefined;
/** O aviso já apareceu? Com o card à vista ele nasce, ainda invisível, e some logo: esse não chama ninguém. */
export const jaSeVe = (el: HTMLElement) => Number(getComputedStyle(el.closest('.ag-faixa') ?? el).opacity) > 0.4;
const miniDe = (id: string) => document.querySelector<HTMLElement>(`.ag-ilha-lugar [data-mini-de="${seletor(id)}"]`) ?? undefined;
export const cardDoEspaco = (id: string) => document.querySelector<HTMLElement>(`[data-espaco="${seletor(id)}"]`) ?? undefined;
export function veEspaco(id: string, area: Caixa): boolean { const el = cardDoEspaco(id); if (!el) return false; const c = caixaDe(el), [w, h] = cruza(c, area); return w > c.w * 0.5 && h > c.h * 0.4; }

export type Lugar = {
  /** Os pés dele, em px de tela. */
  p: P; esc: number; fora?: number;
  /** O que ele encosta. */
  caixa?: Caixa; el?: HTMLElement;
};
/** Quem espera na beira de baixo fica acima da pílula ou do aviso, nunca atrás. */
function acimaDaIlha(l: Lugar): Lugar {
  const el = l.fora == null ? null : document.querySelector('.ag-ilha-lugar'), c = el && caixaDe(el), meio = (TAM * l.esc) / 2;
  return c?.h && l.p[0] > c.x - meio && l.p[0] < c.x + c.w + meio ? { ...l, p: [l.p[0], Math.min(l.p[1], c.y - 10)] } : l;
}
/** Transforma o destino em um ponto da tela. Sem ponto (a coisa sumiu), ele fica onde está até decidir de novo. `i` e `n`: a vez dele na fila de quem divide o lugar. */
export function lugarDe(d: Destino, a: Andante, quadro: string | undefined, area: Caixa, i = 0, n = 1): Lugar | undefined {
  const inteiro = (el?: HTMLElement): Lugar | undefined => {
    if (!el) return undefined;
    const c = caixaDe(el);
    return c.w ? { p: [c.x + c.w / 2, c.y + c.h * PES], esc: c.w / TAM, el } : undefined;
  };
  // Quadro visto de longe: ele encolhe um pouco, para não cobrir os vizinhos do elemento.
  const em = (c: Caixa | undefined, el?: HTMLElement): Lugar | undefined => { const esc = c ? porte() : 1; return c && acimaDaIlha({ ...assento(c, area, i, TAM * esc, n), esc, caixa: c, el }); };
  switch (d.em) {
    case 'casa': return inteiro(casaDe(a.novelo, area));
    case 'aviso': return inteiro(avisoDe(a));
    case 'no': return quadro ? em(caixaDoNo(quadro, d.no), noNaTela(d.no) ?? undefined) : undefined;
    case 'espaco': {
      // Na lista ele fica dentro do card do espaço, em pé na beirada da miniatura: não tapa os filtros nem o card do lado.
      const el = cardDoEspaco(d.id), b = el && caixaDe(el.querySelector('.mini') ?? el);
      return b && { p: [b.x + b.w - 14 - TAM / 2 - i * TAM * 0.74, b.y + b.h + 5], esc: 1, caixa: b, el };
    }
    case 'pilula': {
      // Quem a pílula mostra entra no lugar da própria miniatura; os outros entram pela ponta, onde fica o "+2".
      const eu = inteiro(miniDe(a.novelo));
      if (eu) return eu;
      const el = document.querySelector<HTMLElement>('.ag-ilha-lugar .ag-ilha');
      if (!el) return undefined;
      const c = caixaDe(el);
      return { p: [c.x + c.w - 26, c.y + c.h - 9], esc: 26 / TAM, el };
    }
    default: return undefined;
  }
}
/** Há uma janela, um menu ou uma barra por cima de onde ele está? Então ele fica atrás dela. */
export function tapado(l: Lugar, d: Destino): boolean {
  const e = document.elementFromPoint(l.p[0], l.p[1] + 2);
  if (!e) return false;
  // Na lista, o menu do card abre bem onde ele está.
  if (d.em === 'espaco') return !l.el || !!l.el.querySelector('.sp-menu') || !(l.el.contains(e) || e.contains(l.el));
  if (telaCheia()) return !l.el || e.closest('.react-flow__node') !== l.el;
  return !e.closest(QUADRO) || !!e.closest('.react-flow__minimap');
}
