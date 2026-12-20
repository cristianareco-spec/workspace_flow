/** Logo do trama, desenhado em SVG para poder animar o ponto e as letras (guia da marca).
 *  wordmark = "trama." por extenso; symbol = o "t." dentro do quadrado (ícone, avatar, barra recolhida).
 *  As letras usam a cor do texto em volta (currentColor); o ponto é sempre coral. */
import { LETRAS, T_SIMBOLO } from './tramaPaths';

export type TramaAnim = 'intro' | 'loader' | 'pulse' | 'hover' | 'none';

export function TramaLogo({ variant = 'wordmark', anim = 'none', height = 28, tone = 'auto', className = '', label = 'trama' }: {
  variant?: 'wordmark' | 'symbol';
  anim?: TramaAnim;
  /** Altura em px. A largura acompanha a proporção do desenho. */
  height?: number;
  /** Só para o símbolo: quadrado escuro, claro, ou seguindo o tema. */
  tone?: 'auto' | 'dark' | 'light';
  className?: string;
  label?: string;
}) {
  const cls = `trama-logo${anim !== 'none' ? ` trama-${anim}` : ''}${className ? ` ${className}` : ''}`;
  if (variant === 'symbol') {
    return (
      <svg className={`${cls} trama-symbol tone-${tone}`} viewBox="0 0 512 512" width={height} height={height} role="img" aria-label={label}>
        <rect className="trama-tile" width="512" height="512" rx="116" />
        <g transform="translate(110.83 394.99) scale(1.6890)">
          <path className="trama-t" d={T_SIMBOLO} />
          <circle className="trama-dot" cx="146.76" cy="-28" r="28" fill="#FF5A36" />
        </g>
      </svg>
    );
  }
  return (
    <svg className={cls} viewBox="-3.30 -193.20 881.70 196.50" height={height} width={height * (881.7 / 196.5)} role="img" aria-label={label} style={{ overflow: 'visible' }}>
      <g fill="currentColor">
        {LETRAS.map((d, i) => <path key={i} className="trama-letter" d={d} />)}
      </g>
      <circle className="trama-dot" cx="846.40" cy="-32.00" r="32" fill="#FF5A36" />
    </svg>
  );
}
