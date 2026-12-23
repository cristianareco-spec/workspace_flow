/** Dedo parado no fundo do quadro vale como o botão direito: iPhone e iPad não mandam esse evento. */
import { useEffect, useRef, type PointerEvent, type TouchEvent } from 'react';

type Abrir = (e: { preventDefault: () => void; clientX: number; clientY: number }) => void;
/** Meio segundo sem andar 8 px. Um segundo dedo, um arrasto ou soltar antes disso cancela. */
export function useDedoParado(): (abrir: Abrir) => object {
  const dedo = useRef<{ t: number; x: number; y: number } | null>(null), segurou = useRef(false);
  const larga = () => { if (dedo.current) clearTimeout(dedo.current.t); dedo.current = null; };
  useEffect(() => larga, []);
  return (abrir) => ({
    onPointerDown: (e: PointerEvent) => {
      const outro = dedo.current; larga(); segurou.current = false;
      if (outro || e.pointerType !== 'touch' || !e.isPrimary || !(e.target as HTMLElement).classList.contains('react-flow__pane')) return;
      const { clientX, clientY } = e;
      dedo.current = { x: clientX, y: clientY, t: window.setTimeout(() => { dedo.current = null; segurou.current = true; abrir({ preventDefault: () => {}, clientX, clientY }); }, 500) };
    },
    onPointerMove: (e: PointerEvent) => { const d = dedo.current; if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) larga(); },
    onPointerUp: larga, onPointerCancel: larga,
    // Sem isto, soltar o dedo vira um clique em cima do menu que acabou de abrir. Na descida (Capture), porque o zoom do quadro para o evento na subida.
    onTouchEndCapture: (e: TouchEvent) => { if (segurou.current) { segurou.current = false; e.preventDefault(); } },
  });
}
