/** A cara de cada estado. A cor nunca fala sozinha: o ícone e a palavra dizem o mesmo. */
import type { Saude } from '../../data/debug/saude';
import type { IconName } from '../icons';
import type { TomTitulo } from '../Titulo';

export const MARCA_SAUDE: Record<Saude, { tom: TomTitulo; icone: IconName }> = {
  quebrada: { tom: 'erro', icone: 'alert' }, atencao: { tom: 'atencao', icone: 'eye' }, boa: { tom: 'ok', icone: 'ok' }, fila: { tom: 'neutro', icone: 'clock' }, vendo: { tom: 'ia', icone: 'debug' },
  fora: { tom: 'neutro', icone: 'arrow' }, entrada: { tom: 'atencao', icone: 'lock' }, pulada: { tom: 'neutro', icone: 'minus' },
};
