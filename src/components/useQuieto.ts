import { useReducedMotion } from 'motion/react';
/** Movimento desligado no sistema ou no modo leve: nada desliza, cresce nem anda. */
export const useQuieto = () => { const r = useReducedMotion(); return !!r || document.documentElement.classList.contains('leve'); };
