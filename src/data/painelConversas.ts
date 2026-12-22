/**
 * Largura do painel Conversas (0.41). A tela de conectar do WhatsApp tem 580 px de mínimo e corta o código no painel de
 * 440: o celular não lê código pela metade. Enquanto o código está na tela, o painel abre na largura que a página pede;
 * se não couber, a página encolhe. Conectou, volta ao tamanho que a pessoa escolheu.
 */
export const TRILHO = 58;
/** Barra de rolagem da página, para ela não comer a beirada do código. */
const FOLGA = 20;

export function larguraDoPainel({ escolhida, precisa, janela, direita, arrastou }: {
  /** A largura guardada da pessoa. */ escolhida: number;
  /** Quanto a página pede para mostrar o código inteiro. 0 = não há código na tela. */ precisa: number;
  janela: number; /** O que já está ocupado à direita (o chat aberto). */ direita: number;
  /** A pessoa puxou a borda agora: quem manda é ela. */ arrastou?: boolean;
}): { larg: number; zoom: number } {
  if (!precisa) return { larg: escolhida, zoom: 1 };
  const pede = precisa + FOLGA, cabe = Math.max(340, janela - direita - 12);
  const larg = arrastou ? escolhida : Math.min(Math.max(escolhida, pede + TRILHO), cabe);
  return { larg, zoom: Math.max(0.6, Math.min(1, +((larg - TRILHO) / pede).toFixed(3))) };
}
