/**
 * Grade de estilos do card (0.37): miniaturas feitas com o próprio card, na cor dele.
 * Usada no painel do card de projeto e no menu da fase do pipe (que esconde a faixa lateral).
 */
import { ESTILOS_CARD, type EstiloCard } from '../data/estilosCard';

export function GradeEstilos({ valor, cor, onEscolher, sem = [] }: { valor?: string; cor?: string; onEscolher: (e: EstiloCard | undefined) => void; sem?: string[] }) {
  const atual = ESTILOS_CARD.find((e) => e.id === (valor ?? '')) ?? ESTILOS_CARD[0];
  return (
    <div>
      <div className="estilos-grade" role="radiogroup" aria-label="Estilo do card">
        {ESTILOS_CARD.filter((e) => !sem.includes(e.id)).map((e) => {
          const on = (valor ?? '') === e.id;
          return (
            <span key={e.id || 'simples'} className="tt">
              <button type="button" role="radio" aria-checked={on} className={`sp-opt nodrag${on ? ' on' : ''}`} aria-label={`${e.nome}: ${e.dica}`} onClick={() => onEscolher((e.id || undefined) as EstiloCard | undefined)}>
                <span className="estilos-mini" aria-hidden>
                  <span className={`xcard c-${cor || 'azul'}${e.id ? ` acc-${e.id}` : ''}`}>{!e.id && <span className="xcard-stripe" />}<span className="xcard-hd"><span className="mini-l" /></span><span className="mini-l curta" /></span>
                </span>
              </button>
              <span className="tip" style={{ bottom: 'auto', top: 'calc(100% + 6px)' }}><span className="tipb">{e.nome}: {e.dica}</span></span>
            </span>
          );
        })}
      </div>
      <div className="estilos-nome" aria-live="polite">{atual.nome} · {atual.dica}</div>
    </div>
  );
}
