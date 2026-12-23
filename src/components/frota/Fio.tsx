/** Um fio da teia. O desenho diz em que pé está a ligação: cada luz que passa é uma ação que o agente acabou de fazer. */
import { memo } from 'react';
import { EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import type { DadosFio } from '../../data/frotaTeia';
import { caminho, vaoNoMeio, voltaDeCarreira, type Ponta } from '../../data/frotaFios';
import { Icon } from '../ui';
import '../../styles/luz.css';

export type DadosFioTela = DadosFio & { apagado?: boolean; /** Atraso da entrada (ms); sem valor, o fio já está na tela. */ nasce?: number; tocar?: (alvo: string, tarefa: string, jeito: 'erro' | 'espera') => void };
const LADO = { right: 'd', left: 'e', bottom: 'b', top: 'c' } as const;
const FOLGA = { parado: 34, proposta: 18, passou: 0 } as Record<string, number>;

export const FioTeia = memo(function FioTeia(p: EdgeProps & { data?: DadosFioTela }) {
  const f = p.data!, de: Ponta = LADO[p.sourcePosition], para: Ponta = LADO[p.targetPosition];
  // fio frouxo só cai quando corre na horizontal: na vertical ele já está pendurado
  const deitado = Math.abs(p.targetX - p.sourceX) > Math.abs(p.targetY - p.sourceY);
  const volta = f.jeito !== 'usa' && de === 'd' && para === 'e' && p.targetX < p.sourceX && p.targetY > p.sourceY;
  const { d, meio } = volta ? voltaDeCarreira(p.sourceX, p.sourceY, p.targetX, p.targetY) : caminho(p.sourceX, p.sourceY, p.targetX, p.targetY, de, para, { folga: deitado ? FOLGA[f.jeito] ?? 0 : 0, ate: f.ate });
  // sinal velho não acende nada: a luz é só para o que acabou de acontecer
  const novo = !!f.pulso && Date.now() - f.pulso < 6000, nasce = f.nasce !== undefined, espera = f.jeito === 'espera', erro = f.jeito === 'erro';
  return (
    <>
      <g className={`tt-fio j-${f.jeito}${f.vivo ? ' vivo' : ''}${f.longe ? ' longe' : ''}${f.apagado ? ' apagado' : ''}${nasce ? ' nasce' : ''}`} style={{ '--d': `${f.nasce ?? 0}ms`, ...(f.peso ? { '--peso': f.peso } : {}) } as React.CSSProperties}>
        {nasce && <path d={d} pathLength={1} className="tt-nasce" />}
        <g className="tt-corpo">
          <path d={d} pathLength={erro || espera ? 1 : undefined} className="tt-linha" style={erro || espera ? { strokeDasharray: vaoNoMeio(p.sourceX, p.sourceY, p.targetX, p.targetY, volta, erro ? 34 : 18) } : undefined} />
          {f.jeito === 'disputa' && <path d={caminho(p.sourceX, p.sourceY, p.targetX, p.targetY, de, para, { solta: 0.95 }).d} className="tt-linha tt-outro" />}
          {erro && <g className="tt-pontas" transform={`translate(${meio.x} ${meio.y})`} aria-hidden><path d="M-15,-1 l5,-5 M-15,1 l6,4 M15,-1 l-5,-5 M15,1 l-6,4" /></g>}
          {f.jeito === 'remendo' && <g className="tt-pontas" transform={`translate(${meio.x} ${meio.y})`} aria-hidden><path d="M-7,-5 L-1,5 M-1,-5 L-7,5 M1,-5 L7,5 M7,-5 L1,5" /></g>}
          {/* a chave muda a cada ação de verdade: uma luz por ação, nunca um laço */}
          {novo && !erro && !nasce && <path key={f.pulso} d={d} pathLength={1} className={`tt-luz${f.volta ? ' volta' : ''}${espera ? ' para' : ''}`} />}
        </g>
      </g>
      {(erro || espera) && !nasce && (
        <EdgeLabelRenderer>
          <button className={`tt-no-fio nodrag nopan ${f.jeito}${f.apagado ? ' apagado' : ''}`} style={{ transform: `translate(-50%,-50%) translate(${meio.x}px,${meio.y}px)` }} disabled={!f.tarefa || !f.tocar} onClick={(e) => { e.stopPropagation(); f.tocar?.(p.target, f.tarefa!, f.jeito as 'erro' | 'espera'); }}
            title={erro ? 'O fio arrebentou aqui. Toque para ver e consertar.' : 'Parou aqui, esperando você. Toque para responder.'} aria-label={erro ? 'Ver e consertar' : 'Responder'}>{erro ? <Icon name="alert" size={12} /> : <i />}</button>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
