/**
 * O que os cards já mostram na tela agora. O aviso de aprovação e a pílula de andamento não repetem uma pergunta que
 * está à vista num card; quando o card sai da tela, fica pequeno demais para ler ou some atrás de outra coisa (outra
 * vista, uma janela, o 3D em tela cheia), o aviso volta.
 */
import { useEffect, useLayoutEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { create } from 'zustand';

const useCards = create<{ v: Record<string, number> }>(() => ({ v: {} }));
const soma = (chave: string, k: number) => useCards.setState((s) => {
  const n = (s.v[chave] ?? 0) + k, v = { ...s.v };
  if (n > 0) v[chave] = n; else delete v[chave];
  return { v };
});

/** A pergunta de um trabalho e o estado dele (andamento, entrega) têm chaves separadas: um pode estar à vista e o outro não. */
export const chavePede = (trabalho: string) => `pede:${trabalho}`;
export const chaveFaz = (trabalho: string) => `faz:${trabalho}`;
export const useAVista = () => useCards((s) => s.v);
export const estaAVista = (chave: string) => !!useCards.getState().v[chave];

/** O quadro aberto agora. Nele, o aviso oferece aprovar ou desfazer o que está tracejado, sem precisar do card. */
export const useQuadroAberto = create<{ chave?: string }>(() => ({}));

/** O que está por cima de tudo neste ponto. O próprio aviso não conta: ele nunca é motivo para aparecer de novo. */
const naFrente = (x: number, y: number) => document.elementsFromPoint(x, y).find((e) => !e.closest('.ag-ilha-lugar'));
/** Outra coisa está na frente? Olha três pontos da linha do meio; o que é do mesmo card (a ficha, um menu dele) não cobre. */
function coberto(el: HTMLElement) {
  const r = el.getBoundingClientRect(), dono = el.closest('.react-flow__node') ?? el;
  return [0.2, 0.5, 0.8].filter((k) => { const x = naFrente(r.left + r.width * k, r.top + r.height / 2); return !!x && !dono.contains(x) && !x.contains(el); }).length > 1;
}
const TOPO = 48, PE = 62, QUASE = 0.85;
/** Está quase inteiro na tela, medido agora? */
function cabe(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  let [x0, y0, x1, y1] = [Math.max(r.left, 0), Math.max(r.top, TOPO), Math.min(r.right, innerWidth), Math.min(r.bottom, innerHeight - PE)];
  // O que rola por dentro do card também corta.
  for (let p = el.parentElement; p && !p.classList.contains('react-flow__node'); p = p.parentElement) {
    if (getComputedStyle(p).overflow === 'visible') continue;
    const c = p.getBoundingClientRect();
    [x0, y0, x1, y1] = [Math.max(x0, c.left), Math.max(y0, c.top), Math.min(x1, c.right), Math.min(y1, c.bottom)];
  }
  return !!r.width && !!r.height && x1 > x0 && y1 > y0 && (x1 - x0) * (y1 - y0) > QUASE * r.width * r.height;
}
/**
 * O mesmo que `useMostra` conclui, só que medido na hora: se o card andou ou algo o cobriu, o aviso só fica sabendo um instante depois
 * (e bem depois, se a tela travar). Quem precisa decidir antes disso, como o novelo que anda pela tela, pergunta aqui.
 */
export const mostraAgora = (chave: string) => [...document.querySelectorAll<HTMLElement>(`[data-mostra~="${CSS.escape(chave)}"]`)].some((el) => cabe(el) && !coberto(el));
/** Enquanto `ativo`, confere de tempos em tempos: nenhuma camada do app avisa quando abre por cima do quadro. Trocou o `alvo`, confere o novo. */
function useOlhar(ativo: boolean, ve: () => boolean, alvo?: HTMLElement | null) {
  const [r, setR] = useState(true);
  useEffect(() => {
    if (!ativo) return;
    const olha = () => setR(ve());
    olha();
    const t = window.setInterval(olha, 700);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativo, alvo]);
  return ativo && r;
}
/** O quadro está na frente (sem outra vista, janela ou tela cheia no meio da tela)? */
export const useQuadroNaFrente = (ativo: boolean) => useOlhar(ativo, () => !!naFrente(innerWidth / 2, innerHeight / 2)?.closest('.react-flow'));

/**
 * O elemento que recebe esta `ref` mostra `chave` enquanto a pessoa o vê de fato: quase inteiro na tela (fora da barra de
 * cima e das ferramentas), legível e sem nada na frente. É ref de função porque ele pode surgir depois do card.
 *
 * Tudo aqui é `useLayoutEffect` para o recado sair no mesmo desenho em que o elemento surge. Com `useEffect`, a tela era pintada
 * antes: o card já mostrava a pergunta, o aviso ainda não sabia, e ele piscava (muito, em computador lento).
 */
export function useMostra(chave: string | string[] | undefined, legivel = true): Dispatch<SetStateAction<HTMLElement | null>> {
  const [el, setEl] = useState<HTMLElement | null>(null), [dentro, setDentro] = useState(false), chaves = Array.isArray(chave) ? chave.join('\n') : chave;
  useLayoutEffect(() => {
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const o = new IntersectionObserver((es) => setDentro(es[es.length - 1].intersectionRatio > QUASE), { threshold: [0, QUASE + 0.01, 1], rootMargin: `-${TOPO}px 0px -${PE}px 0px` });
    o.observe(el);
    // O navegador só responde alguns quadros depois.
    setDentro(cabe(el));
    return () => { o.disconnect(); setDentro(false); };
  }, [el]);
  useLayoutEffect(() => {
    if (!el || !legivel || !chaves) return;
    el.dataset.mostra = chaves.split('\n').join(' ');
    return () => { delete el.dataset.mostra; };
  }, [el, legivel, chaves]);
  const mostra = useOlhar(!!el && dentro && legivel && !!chaves, () => !!el && !coberto(el), el);
  useLayoutEffect(() => {
    if (!mostra || !chaves) return;
    const l = chaves.split('\n');
    l.forEach((k) => soma(k, 1));
    return () => l.forEach((k) => soma(k, -1));
  }, [mostra, chaves]);
  return setEl;
}
