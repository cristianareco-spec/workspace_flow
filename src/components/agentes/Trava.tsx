/**
 * Uma pergunta aparece no mesmo lugar da anterior. O segundo clique de um clique duplo decidiria o que a pessoa ainda
 * nem leu, então os botões de uma pergunta nova esperam um instante antes de aceitar clique. Isto protege a mão; a
 * resposta que chega atrasada de uma tela antiga é barrada pela identidade da pergunta (`em`).
 */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

/** Um clique duplo do Windows vai até 500 ms. */
export const ESPERA_DO_CLIQUE = 600;
/**
 * `presa`: verdade enquanto `chave` é nova, já no desenho em que ela muda. `segura` (na captura do clique) é o que garante:
 * com o computador engasgado, o clique chega bem depois de dado, e aí vale a hora em que a mão clicou, não a da chegada.
 */
export function useTrava(chave: string, ms = ESPERA_DO_CLIQUE) {
  const [livre, setLivre] = useState<string>(), desde = useRef(Infinity);
  useEffect(() => {
    let t = 0;
    desde.current = Infinity;
    // Conta do primeiro quadro desenhado: é quando a pessoa pode ter visto.
    const q = requestAnimationFrame(() => { desde.current = performance.now() + ms; t = window.setTimeout(() => setLivre(chave), ms); });
    return () => { cancelAnimationFrame(q); window.clearTimeout(t); };
  }, [chave, ms]);
  return { presa: livre !== chave, segura: (e: MouseEvent) => { if (e.timeStamp < desde.current) { e.preventDefault(); e.stopPropagation(); } } };
}
/** Não ocupa lugar na tela: só segura o clique do que está dentro. */
export function Trava({ chave, children }: { chave: string; children: ReactNode }) {
  const { presa, segura } = useTrava(chave);
  return <div style={{ display: 'contents', pointerEvents: presa ? 'none' : undefined }} onClickCapture={segura}>{children}</div>;
}

/**
 * O aviso some no primeiro clique. O segundo, de um clique duplo, cairia no que estava atrás dele (no quadro, criaria uma
 * nota). Devolve o que anotar a cada clique no aviso; o que vier logo depois, no mesmo lugar, não chega a ninguém.
 */
export function useSemEco(aviso: { current: HTMLElement | null }) {
  const ultimo = useRef<{ em: number; r: DOMRect }>(undefined);
  useEffect(() => {
    let eco = false;
    const ve = (e: globalThis.MouseEvent) => {
      const u = ultimo.current;
      if (e.type === 'pointerdown') eco = !!u && e.timeStamp - u.em < ESPERA_DO_CLIQUE && e.clientX >= u.r.left && e.clientX <= u.r.right && e.clientY >= u.r.top && e.clientY <= u.r.bottom && !aviso.current?.contains(e.target as Node);
      if (eco) { e.preventDefault(); e.stopPropagation(); }
    };
    const tipos = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick'] as const;
    tipos.forEach((t) => window.addEventListener(t, ve, true));
    return () => tipos.forEach((t) => window.removeEventListener(t, ve, true));
  }, [aviso]);
  return (em: number, r: DOMRect | undefined) => { ultimo.current = r && { em, r }; };
}
