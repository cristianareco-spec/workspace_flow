/**
 * Título de um bloco com conteúdo embaixo. Regra do dono (22/12/2026): ele nunca vem pelado. A marca diz de quem é o
 * conteúdo antes da leitura, e a cor repete o sentido. Cor nunca fala sozinha: o ícone e o texto dizem o mesmo.
 */
import type { ReactNode } from 'react';
import '../styles/titulo.css';
import { Icon } from './ui';
import type { IconName } from './icons';

/**
 * voce: o que a pessoa pediu ou é dela (tinta cheia) · agente: o que o agente disse (o logo dele) · ia: a IA do trama
 * (coral) · codigo: arquivos e mudanças (azul) · atencao: espera a pessoa · erro · ok · neutro.
 */
export type TomTitulo = 'voce' | 'agente' | 'ia' | 'codigo' | 'atencao' | 'erro' | 'ok' | 'neutro';
type Props = {
  /** Nível do título na página. */ n?: 2 | 3 | 4; tom?: TomTitulo; icone?: IconName; /** No lugar do ícone (o logo de um agente). */ marca?: ReactNode;
  /** Linha curta embaixo do título. */ dica?: ReactNode; /** Contagem ou botões, à direita. */ lado?: ReactNode; /** Cabeçalho de painel ou janela. */ grande?: boolean; title?: string; className?: string; children: ReactNode;
};
export function Titulo({ n = 3, tom = 'neutro', icone, marca, dica, lado, grande, title, className = '', children }: Props) {
  const H = `h${n}` as 'h2' | 'h3' | 'h4';
  return (
    <div className={`tit t-${tom}${grande ? ' g' : ''}${className ? ` ${className}` : ''}`}>
      <span className="tit-m" aria-hidden>{marca ?? (icone && <Icon name={icone} />)}</span>
      <div className="tit-tx"><H title={title}>{children}</H>{dica && <small>{dica}</small>}</div>
      {lado && <div className="tit-l">{lado}</div>}
    </div>
  );
}

/** Rótulo pequeno em cima de um valor ou de um campo: a mesma regra, em tamanho de legenda. */
export function Rotulo({ como: C = 'span', icone, children }: { como?: 'span' | 'dt' | 'legend'; icone: IconName; children: ReactNode }) {
  return <C className="rot"><Icon name={icone} size={13} />{children}</C>;
}
