/** Teclado de uma janela que cobre a tela: o Tab roda dentro dela e nada chega ao que está atrás. */
import { useEffect, useRef, type RefObject } from 'react';

type Tecla = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'preventDefault'>;
/** Do último volta ao primeiro, e com Shift ao contrário. */
export function voltaDoTab(e: Tecla, caixa: HTMLElement) {
  if (e.key !== 'Tab') return;
  const f = [...caixa.querySelectorAll<HTMLElement>('button, input, select, textarea, summary, a[href], [tabindex]:not([tabindex="-1"])')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null);
  if (!f.length) return;
  const i = f.indexOf(document.activeElement as HTMLElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
}
/** As janelas abertas, da primeira à de cima. Uma pode abrir a outra: só a de cima segura o teclado. */
const pilha: object[] = [];
/**
 * Segura o teclado na janela enquanto ela existe. Se o foco se perder (clique no fundo, botão que sumiu), as teclas
 * continuam sendo dela: sem isto, um Backspace apagava o card escolhido no quadro atrás. Ao fechar, o foco volta a quem abriu.
 */
export function useTecladoPreso(caixa: RefObject<HTMLElement | null>, aoFechar: () => void) {
  const fechar = useRef(aoFechar); fechar.current = aoFechar;
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, eu = {}; pilha.push(eu);
    const fora = (e: KeyboardEvent) => {
      const c = caixa.current; if (!c || pilha.at(-1) !== eu || c.contains(e.target as Node)) return;
      e.stopPropagation(); if (e.key === 'Escape') fechar.current(); else voltaDoTab(e, c);
    };
    window.addEventListener('keydown', fora, true);
    return () => { pilha.splice(pilha.indexOf(eu), 1); window.removeEventListener('keydown', fora, true); if (antes?.isConnected && (!document.activeElement || document.activeElement === document.body)) antes.focus({ preventScroll: true }); };
  }, [caixa]);
}
