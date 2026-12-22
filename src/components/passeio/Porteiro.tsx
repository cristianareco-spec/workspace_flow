/** Carrega o passeio dos novelos só quando um deles começa a trabalhar. Depois fica: sem ninguém andando, não custa nada. */
import { lazy, Suspense, useState } from 'react';
import { useTrama } from '../../data/store';

const Passeio = lazy(() => import('./Passeio'));
export function PasseioNovelos() {
  const ha = useTrama((s) => s.trabalhos.some((t) => t.status === 'rodando' || t.status === 'esperando')), [ligado, setLigado] = useState(ha);
  if (ha && !ligado) setLigado(true);
  return ligado ? <Suspense fallback={null}><Passeio /></Suspense> : null;
}
