/** A cara de cada estado. A cor nunca fala sozinha: o ícone e a palavra dizem o mesmo. */
import type { Saude } from '../../data/debug/saude';
import type { IconName } from '../icons';
import type { TomTitulo } from '../Titulo';

export const MARCA_SAUDE: Record<Saude, { tom: TomTitulo; icone: IconName }> = {
  quebrada: { tom: 'erro', icone: 'alert' }, atencao: { tom: 'atencao', icone: 'eye' }, boa: { tom: 'ok', icone: 'ok' }, fila: { tom: 'neutro', icone: 'clock' }, vendo: { tom: 'ia', icone: 'debug' },
  fora: { tom: 'neutro', icone: 'arrow' }, entrada: { tom: 'atencao', icone: 'lock' }, pulada: { tom: 'neutro', icone: 'minus' },
};
/** Uma chamada da API que não foi conferida, e por quê. */
export const MARCA_NAO: Record<'fila' | 'falta' | 'grava' | 'acao', { icone: IconName; diz: string; porque: string }> = {
  fila: { icone: 'clock', diz: 'Na fila', porque: 'O trama ainda não conferiu esta chamada.' }, falta: { icone: 'dash', diz: 'Falta um valor', porque: 'Falta um valor para chamar, e o trama não inventa um.' },
  grava: { icone: 'hand', diz: 'Grava dados', porque: 'Esta chamada muda dados: cria, altera ou apaga. O trama só olha, então ela não é feita.' }, acao: { icone: 'hand', diz: 'Executa uma ação', porque: 'Pelo nome, esta chamada apaga, envia, aprova, baixa um arquivo ou encerra a sua entrada. O trama só olha, então ela não é feita.' },
};
