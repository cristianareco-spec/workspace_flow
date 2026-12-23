/** Logo do tramapify. dev (kit de marca v2, logo 5): a palavra sobe, o ponto cai e o "dev" se escreve pixel por pixel.
 *  A abertura (`abre`) é da tela do plano e da primeira preparação. Nos outros lugares ela fica parada e só responde ao mouse. */
import { useState, type CSSProperties } from 'react';
import { LADO_PIXEL, PIXELS_DEV, TRAMAPIFY } from './logoDevPaths';
import '../styles/tramapify-dev.css';

export function LogoDev({ altura = 22, coral, abre, className = '' }: {
  /** Altura em px; a largura acompanha. Abaixo de 18 os pixels se misturam. */ altura?: number;
  /** Em cima do coral da marca: palavra branca, ponto e "dev" em tinta. Sem isto, segue a cor do texto em volta. */ coral?: boolean;
  abre?: boolean; className?: string;
}) {
  // terminou de abrir: sai o "abre", senão a entrada recomeçaria cada vez que o mouse sai de cima
  const [abrindo, setAbrindo] = useState(!!abre);
  return (
    <svg className={`ld${coral ? ' coral' : ''}${abrindo ? ' abre' : abre ? ' viva' : ''}${className ? ` ${className}` : ''}`} viewBox="22 14 662 104" height={altura} width={altura * (662 / 104)} role="img" aria-label="tramapify. dev">
      <g className="ld-palavra">{TRAMAPIFY.map((d, i) => <path key={i} d={d} />)}</g>
      <circle className="ld-ponto" cx="442" cy="87" r="11" />
      <g className="ld-dev">{PIXELS_DEV.map((p, i) => <rect key={i} x={p.x} y={p.y} width={LADO_PIXEL} height={LADO_PIXEL} rx={LADO_PIXEL * 0.1} style={{ '--pi': i } as CSSProperties} onAnimationEnd={abrindo && i === PIXELS_DEV.length - 1 ? () => setAbrindo(false) : undefined} />)}</g>
      <rect className="ld-cursor" x="668" y="37" width="11" height="61" rx="2" />
    </svg>
  );
}
