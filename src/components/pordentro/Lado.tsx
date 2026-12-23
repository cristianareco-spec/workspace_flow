/**
 * A ficha ao lado do mapa (0.43). A pessoa esconde e mostra; sem escolha dela, a explicação geral some em janela estreita
 * (por-dentro.css) e o mapa fica com a largura toda, mas a ficha do que ela tocou sempre aparece.
 */
import type { ReactNode } from 'react';
import { create } from 'zustand';
import { Icon } from '../ui';

export const useLado = create<{ escolha: 'auto' | 'sim' | 'nao' }>(() => ({ escolha: 'auto' }));
export function Lado({ geral, chave, children }: { /** Nada escolhido: é só a explicação geral. */ geral?: boolean; /** Trocou: a ficha volta ao começo. */ chave: string; children: ReactNode }) {
  return (
    <>
      <aside className={`pd-lado${geral ? ' geral' : ''}`} aria-label="Ficha">
        <div className="pd-lado-r" key={chave}>{children}</div>
        <button type="button" className="btn g i pd-lado-x" aria-label="Esconder a ficha" title="Esconder a ficha" onClick={() => useLado.setState({ escolha: 'nao' })}><Icon name="x" size={13} /></button>
      </aside>
      <button type="button" className="float pd-lado-b" onClick={() => useLado.setState({ escolha: 'sim' })}><Icon name="panel" size={14} />Ficha</button>
    </>
  );
}
