import type { ReactNode } from 'react';
import { useTemAcesso, type Recurso } from '../../data/planos';
import { Shell } from '../Shell';
import { ConteudoBloqueio } from './Bloqueio';

/** Tranca uma tela inteira, mantendo a barra lateral. Uso, em App.tsx:
 *  <Route path="/novelos" element={<TelaBloqueada recurso="novelos"><Novelos /></TelaBloqueada>} /> */
export function TelaBloqueada({ recurso, children, voltar }: { recurso: Recurso; children: ReactNode; voltar?: () => void }) {
  const pode = useTemAcesso(recurso);
  if (pode) return <>{children}</>;
  return <Shell><div className="kp-tela"><ConteudoBloqueio recurso={recurso} voltar={voltar} /></div></Shell>;
}
