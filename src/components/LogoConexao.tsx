/**
 * O logo de verdade de cada conexão da IA. As que o trama já liga por outra tela usam o mesmo desenho dela (FerramentaIcone).
 * Os outros vêm de gilbarbara/logos e Simple Icons (CC0) e do Devicon (MIT), sem mudar a forma: THIRD_PARTY_NOTICES.md.
 */
import LOGOS from '../data/logosConexoes.json' with { type: 'json' };
import { temFerramenta } from '../data/ferramentas';
import { FerramentaIcone } from './FerramentaIcone';
import { Icon } from './ui';

export function LogoConexao({ id, size = 24 }: { id: string; size?: number }) {
  if (temFerramenta(id)) return <FerramentaIcone f={id} size={size} mudo />;
  const l = (LOGOS as unknown as Record<string, [string, string]>)[id]; if (!l) return <Icon name="plug" size={size} />;
  // o desenho é fixo e vem junto do app: nada da internet entra aqui
  return <svg width={size} height={size} viewBox={l[0]} fill="currentColor" aria-hidden dangerouslySetInnerHTML={{ __html: l[1] }} />;
}
