/**
 * Chão de gradiente (ref. affectUI "Gradient Floor", recriado com código próprio): um brilho de cor
 * que sobe da borda de baixo, em duas camadas que derivam e mudam de forma devagar.
 * As camadas são decorativas (aria-hidden); o conteúdo vai por cima. Com "reduzir movimento", fica parado.
 * A mesma aparência existe em CSS puro no index.html (#carga), para a tela de carga antes do React.
 */
import type { CSSProperties, ReactNode } from 'react';

/** Cores da marca, da crista para baixo. */
export const CORES_CHAO: [string, string, string] = ['#FF8A14', '#FF5A36', '#FF4F9E'];

export function GradienteChao({ cores = CORES_CHAO, velocidade = 7, className = '', children }: {
  cores?: [string, string, string];
  /** Segundos por volta da mudança de forma; 0 deixa parado. */
  velocidade?: number;
  className?: string;
  children?: ReactNode;
}) {
  // A fase das camadas segue o relógio da página: a troca da tela de carga para esta não dá pulo.
  const atraso = -((performance.now() / 1000) % Math.max(1, velocidade * 2));
  const estilo = { '--gch-a': cores[0], '--gch-b': cores[1], '--gch-c': cores[2], '--gch-vel': `${velocidade || 1}s`, '--gch-atraso': `${atraso}s` } as CSSProperties;
  return (
    <div className={`gch${velocidade === 0 ? ' gch-parado' : ''} ${className}`} style={estilo}>
      <div className="gch-camada gch-1" aria-hidden="true" />
      <div className="gch-camada gch-2" aria-hidden="true" />
      {children != null && <div className="gch-conteudo">{children}</div>}
    </div>
  );
}
