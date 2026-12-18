import { useLayoutEffect, type RefObject } from 'react';

/**
 * Texto que acompanha o tamanho do elemento (como os post-its do Miro): procura o maior tamanho de
 * fonte em que o conteúdo ainda cabe na caixa e grava em `--fit` no próprio elemento.
 * Redimensionar a nota faz o texto crescer ou diminuir junto.
 */
export function useFitText(box: RefObject<HTMLElement | null>, enabled: boolean, deps: unknown[], opts: { min?: number; max?: number } = {}) {
  const min = opts.min ?? 12;
  const max = opts.max ?? 72;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (!enabled) { el.style.removeProperty('--fit'); return; }
    let raf = 0;
    // Mede o conteúdo (o filho), não a caixa: com o texto centralizado, o que transborda para cima
    // não entra no scrollHeight da caixa.
    const fits = () => {
      const c = (el.firstElementChild as HTMLElement | null) ?? el;
      return c.scrollHeight <= el.clientHeight + 1 && c.scrollWidth <= el.clientWidth + 1 && el.scrollWidth <= el.clientWidth + 1;
    };
    const fit = () => {
      if (!el.clientHeight || !el.clientWidth) return;
      // Nunca maior que um terço da altura: uma palavra sozinha não vira um letreiro.
      let lo = min, hi = Math.max(min, Math.min(max, Math.floor(el.clientHeight / 2.2)));
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        el.style.setProperty('--fit', `${mid}px`);
        if (fits()) lo = mid; else hi = mid - 1;
      }
      // Folga de 6%: o texto não encosta nas bordas.
      el.style.setProperty('--fit', `${Math.max(min, Math.floor(lo * 0.94))}px`);
    };
    fit();
    const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); });
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }, [enabled, min, max, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
}
