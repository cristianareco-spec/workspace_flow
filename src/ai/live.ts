/** Ligações entre a tela aberta e quem trabalha por fora dela (chat da IA, MCP). */
export const live = {
  /** Grava na hora o quadro aberto (antes de uma ferramenta ler ou mudar o quadro). */
  flush: new Map<string, () => void>(),
  /** O que a pessoa está vendo agora. */
  ui: { spaceId: null as string | null, stepId: null as string | null, selected: [] as string[] },
  /** Navegação do app, para a IA mostrar o que fez. */
  navigate: null as ((to: string) => void) | null,
  /** Centro da área visível do canvas aberto (coordenadas do quadro). */
  center: null as (() => { x: number; y: number }) | null,
};

/** Grava na hora o que está aberto na tela. Quem lê ou muda um quadro por fora dela chama isto antes: a tela só grava sozinha depois de uma pausa curta. */
export function gravarAbertos() { live.flush.forEach((f) => { try { f(); } catch { /* um quadro que não gravou não trava os outros */ } }); }
