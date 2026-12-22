/**
 * O que está na tela agora, para o passeio dos novelos (0.42): a parte livre do quadro, onde está cada elemento, a casa de
 * cada um, o aviso e a pílula. Só lê a tela; quem decide para onde ir é data/passeio.ts.
 */
import { useTrama } from '../../data/store';
import type { TramaNode } from '../../data/types';
import { assento, type Caixa, type Destino, type P } from '../../data/passeio';

/** Tamanho do novelo quando anda, em px de tela: o mesmo com o quadro perto ou longe. */
export const TAM = 62;
/** Os pés da pelúcia ficam a 88% da altura do desenho. */
export const PES = 0.88;

export const caixaDe = (el: Element): Caixa => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

/** Painéis que flutuam por cima do quadro, dos lados. */
const PAINEIS = '.structure-panel, .ai-panel, .chat-dock, .focus-panel, .style-panel, .lib-panel';
/** A parte da tela em que dá para sentar: sem a barra de cima, as ferramentas e os painéis abertos. */
export function areaLivre(): Caixa {
  const W = window.innerWidth, H = window.innerHeight, quadro = !!document.querySelector('.canvas-root');
  let x0 = 6, x1 = W - 6;
  if (quadro) for (const el of document.querySelectorAll(PAINEIS)) {
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 120) continue;
    if (r.left > W * 0.45) x1 = Math.min(x1, r.left - 6); else if (r.right < W * 0.55) x0 = Math.max(x0, r.right + 6);
  }
  if (x1 - x0 < 260) { x0 = 6; x1 = W - 6; }
  const y0 = quadro ? 52 : 6;
  return { x: x0, y: y0, w: x1 - x0, h: H - y0 - (quadro ? 66 : 6) };
}

const seletor = (id: string) => CSS.escape(id);
const noNaTela = (id: string) => document.querySelector<HTMLElement>(`.canvas-root .react-flow__node[data-id="${seletor(id)}"]`);

/** Posição de quem o quadro nem desenhou, por estar fora da vista: sai do que está guardado. */
let indice: { nos: TramaNode[]; por: Map<string, TramaNode> } | undefined;
function guardado(quadro: string, id: string): Caixa | undefined {
  const nos = useTrama.getState().boards[quadro]?.nodes;
  if (!nos) return undefined;
  if (indice?.nos !== nos) indice = { nos, por: new Map(nos.map((n) => [n.id, n])) };
  const n = indice.por.get(id);
  if (!n || n.hidden) return undefined;
  let { x, y } = n.position;
  for (let p = n.parentId, i = 0; p && i < 8; i++) { const q = indice.por.get(p); if (!q) break; if (q.hidden) return undefined; x += q.position.x; y += q.position.y; p = q.parentId; }
  const v = document.querySelector<HTMLElement>('.canvas-root .react-flow__viewport'), m = v?.style.transform.match(/translate\(\s*(-?[\d.e+-]+)px[,\s]+(-?[\d.e+-]+)px\s*\)\s*scale\(\s*([\d.e+-]+)/);
  if (!m) return undefined;
  const [vx, vy, z] = m.slice(1).map(Number);
  return { x: vx + x * z, y: vy + y * z, w: (n.width ?? n.measured?.width ?? 200) * z, h: (n.height ?? n.measured?.height ?? 120) * z };
}
export function caixaDoNo(quadro: string, id: string): Caixa | undefined { const el = noNaTela(id); return el ? caixaDe(el) : guardado(quadro, id); }
export const elementoDoNo = noNaTela;

const cruza = (a: Caixa, b: Caixa) => [Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)] as const;
/** Está na parte do quadro que se vê? Um pedacinho na beirada não conta. */
export function veNo(quadro: string, id: string, area: Caixa): 'dentro' | 'fora' | undefined {
  const c = caixaDoNo(quadro, id);
  if (!c || (!c.w && !c.h)) return undefined;
  const [w, h] = cruza(c, area);
  return w >= Math.min(34, c.w * 0.6) && h >= Math.min(22, c.h * 0.6) ? 'dentro' : 'fora';
}

/** A casa que está à vista: o lugar dele no card do mutirão ou no card dele. Dentro do tear, só vale o que a rolagem mostra. */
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
export const avisoDe = (id: string) => document.querySelector<HTMLElement>(`.ag-ilha-lugar [data-aviso-de="${seletor(id)}"]`) ?? undefined;
const pilula = () => document.querySelector<HTMLElement>('.ag-ilha-lugar .ag-chama, .ag-ilha-lugar .ag-ilha') ?? undefined;
export const cardDoEspaco = (id: string) => document.querySelector<HTMLElement>(`[data-espaco="${seletor(id)}"]`) ?? undefined;
export function veEspaco(id: string, area: Caixa): boolean { const el = cardDoEspaco(id); if (!el) return false; const c = caixaDe(el), [w, h] = cruza(c, area); return w > c.w * 0.5 && h > c.h * 0.4; }

/** O quadro está na frente, sem janela nem tela cheia por cima? */
export function quadroNaFrente(): boolean {
  const r = document.querySelector('.canvas-root');
  if (!r || r.querySelector('.presenting') || r.closest('.presenting')) return false;
  const quem = document.elementsFromPoint(window.innerWidth / 2, window.innerHeight / 2).find((e) => !e.closest('.ag-ilha-lugar'));
  return !!quem?.closest('.react-flow');
}

export type Lugar = {
  /** Os pés dele, em px de tela. */
  p: P; esc: number; lado: 'd' | 'e'; fora?: number;
  /** O que ele encosta. */
  caixa?: Caixa; el?: HTMLElement;
};
/** Transforma o destino em um ponto da tela. Sem ponto (a coisa sumiu), ele fica onde está até decidir de novo. */
export function lugarDe(d: Destino, id: string, quadro: string, i: number, area: Caixa): Lugar | undefined {
  const inteiro = (el?: HTMLElement): Lugar | undefined => {
    if (!el) return undefined;
    const c = caixaDe(el);
    return { p: [c.x + c.w / 2, c.y + c.h * PES], esc: c.w / TAM, lado: 'd', el };
  };
  const em = (c: Caixa | undefined, el?: HTMLElement): Lugar | undefined => (c ? { ...assento(c, area, i, TAM), esc: 1, caixa: c, el } : undefined);
  switch (d.em) {
    case 'casa': return inteiro(casaDe(id, area));
    case 'aviso': return inteiro(avisoDe(id));
    case 'no': return em(caixaDoNo(quadro, d.no), noNaTela(d.no) ?? undefined);
    case 'espaco': { const el = cardDoEspaco(d.id); return em(el && caixaDe(el), el); }
    case 'pilula': {
      const el = pilula();
      if (!el) return undefined;
      // Na borda de cima da pílula ou do aviso, à direita, um ao lado do outro.
      const c = caixaDe(el), x = c.x + c.w - 30 - i * TAM * 0.7;
      return { p: [Math.max(c.x + 26, x), c.y + 7], esc: 0.86, lado: 'd', el };
    }
    default: return undefined;
  }
}
