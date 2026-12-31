/**
 * Abre a edição ao vivo de uma tela (APK Star). A tela mostra o app; o código dele está numa pasta deste computador, e só a
 * pessoa sabe qual. Ela escolhe (EscolherPasta.tsx) e o Editor de telas abre na Frota, com a tela de lá dentro dele.
 */
import { create } from 'zustand';
import { abrirTelaAoVivo, telaAoVivo } from '../../data/frotaAbertos';
import { verFrota } from '../../data/frotaStore';
import { chaveRemota, type OndeRemoto } from '../../data/telas/espelho';

/** A tela que espera a pasta. */
export const useAoVivo = create<{ onde: OndeRemoto | null }>(() => ({ onde: null }));
export const abrirAoVivo = (onde: OndeRemoto) => useAoVivo.setState({ onde });
export const largarAoVivo = () => useAoVivo.setState({ onde: null });
export { telaAoVivo };

/** A pasta escolhida da última vez para este app: da próxima ela vem primeiro. */
const PASTAS = 'trama.star.pastas', ler = (): Record<string, string> => { try { const x = JSON.parse(localStorage.getItem(PASTAS) ?? '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
const quem = (o: OndeRemoto) => ('porta' in o ? 'chrome' : o.pacote || chaveRemota(o));
export const pastaDaVez = (o: OndeRemoto): string => { const x = ler()[quem(o)]; return typeof x === 'string' ? x : ''; };
function lembrarPasta(o: OndeRemoto, root: string) { try { const { [quem(o)]: _antes, ...resto } = ler(), l = Object.entries(resto).slice(-49); localStorage.setItem(PASTAS, JSON.stringify({ ...Object.fromEntries(l), [quem(o)]: root })); } catch { /* sem armazenamento: escolhe de novo */ } }

/** Abre a janela na Frota e diz o endereço dela no trama. */
export function abrirNaFrota(onde: OndeRemoto, root: string, nome: string): string {
  if (!telaAoVivo(onde)) lembrarPasta(onde, root); abrirTelaAoVivo(onde, root, nome); verFrota('workspace'); largarAoVivo(); return `/frota?dentro=${encodeURIComponent(`p:${telaAoVivo(onde)?.root || root}`)}`;
}
