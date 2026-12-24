/** Quem usa o teclado ou o leitor de tela entra no painel que abriu e, ao fechar, volta para onde estava. */
import { useLayoutEffect, useRef } from 'react';

export function useFoco<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const e = ref.current, antes = document.activeElement; e?.focus({ preventScroll: true });
    return () => { const a = document.activeElement; if (antes instanceof HTMLElement && antes !== document.body && antes.isConnected && (!a || a === document.body || e?.contains(a))) antes.focus({ preventScroll: true }); };
  }, []);
  return ref;
}
