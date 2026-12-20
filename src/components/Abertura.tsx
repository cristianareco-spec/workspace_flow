/** Abertura do app: o logo trama entra no meio da tela (letras sobem, o ponto cai e quica) e a tela some sozinha.
 *  Não bloqueia cliques e respeita "reduzir movimento" (aí só aparece e some). */
import { useEffect, useState } from 'react';
import { TramaLogo } from './TramaLogo';

/** A abertura conta a partir da carga do app: entrar na conta depois não repete a animação. */
const INICIO = performance.now();
/** A tela de entrada já faz o papel de abertura: se ela apareceu nesta carga, a abertura não toca de novo. */
export const palco = { visto: false };
const SAI = 1500;
const FIM = 1950;

export function Abertura() {
  const [fase, setFase] = useState<'entra' | 'sai' | 'fim'>(() => (palco.visto || performance.now() - INICIO > FIM ? 'fim' : 'entra'));
  useEffect(() => {
    const ja = performance.now() - INICIO;
    if (palco.visto || ja > FIM) return;
    const a = window.setTimeout(() => setFase('sai'), Math.max(0, SAI - ja));
    const b = window.setTimeout(() => setFase('fim'), FIM - ja);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, []);
  if (fase === 'fim') return null;
  return (
    <div className={`abertura${fase === 'sai' ? ' trama-fade-out' : ''}`} aria-hidden="true" data-fase={fase}>
      <TramaLogo anim="intro" height={76} />
    </div>
  );
}
