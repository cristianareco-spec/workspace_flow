/**
 * 0.40: fase do pipe com rolagem própria. Fase com muitos cards fica com altura fixa e só os cards
 * da janela visível são desenhados; os outros ficam escondidos (fora do DOM). Os cards guardam a posição
 * real dentro da fase: aqui só se calcula como mostrar (deslocamento e o que esconder). Puro, sem React.
 */
export const CARD_H = 136, GAP = 16, TOPO = 104, RODAPE = 64;
/** Passo da rolagem: uma linha de card (nunca mostra card cortado ao meio). */
export const PASSO = CARD_H + GAP;
/** Cards visíveis por fase antes de a rolagem ligar. */
export const VISIVEIS = 6;
/** Altura da fase com rolagem: topo, 6 linhas de card e o rodapé ("Novo card"). */
export const ALT_ROLAGEM = TOPO + VISIVEIS * PASSO + RODAPE;

type No = { id: string; type?: string; parentId?: string; position: { x: number; y: number }; width?: number; height?: number; hidden?: boolean; measured?: { width?: number; height?: number }; dragging?: boolean; data: unknown };
export type InfoRolagem = { acima: number; abaixo: number; desloc: number; max: number };

const alturaDe = (n: No) => n.height ?? n.measured?.height ?? 0;

/** Maior deslocamento possível, em passos inteiros, para o último card caber na janela. */
export function deslocMax(cards: No[]) {
  const fundo = cards.reduce((m, c) => Math.max(m, c.position.y + (c.height ?? CARD_H)), 0);
  const janela = ALT_ROLAGEM - RODAPE;
  return fundo <= janela ? 0 : Math.ceil((fundo - janela) / PASSO) * PASSO;
}

/** Ajusta um deslocamento pedido: múltiplo do passo, entre 0 e o máximo. */
export function prender(desloc: number, max: number) {
  return Math.max(0, Math.min(max, Math.round(desloc / PASSO) * PASSO));
}

/**
 * Como mostrar o quadro: fases altas ficam com ALT_ROLAGEM e os cards delas são deslocados e,
 * fora da janela, escondidos. Devolve a lista nova (os mesmos objetos onde nada muda), as informações
 * de cada fase com rolagem e o deslocamento usado por fase (para converter de volta ao arrastar).
 */
export function aplicarRolagem<T extends No>(nodes: T[], pedidos: Record<string, number>): { lista: T[]; info: Record<string, InfoRolagem>; desloc: Record<string, number> } {
  const filhos = new Map<string, T[]>();
  for (const n of nodes) if (n.type === 'pipecard' && n.parentId) { const l = filhos.get(n.parentId); if (l) l.push(n); else filhos.set(n.parentId, [n]); }
  const info: Record<string, InfoRolagem> = {};
  const desloc: Record<string, number> = {};
  for (const n of nodes) {
    if (n.type !== 'pipe' || alturaDe(n) <= ALT_ROLAGEM) continue;
    const cards = filhos.get(n.id) ?? [];
    const max = deslocMax(cards);
    if (!max) continue;
    const d = prender(pedidos[n.id] ?? 0, max);
    desloc[n.id] = d;
    let acima = 0, abaixo = 0;
    for (const c of cards) { const y = c.position.y - d; if (y < TOPO - 8) acima++; else if (y + (c.height ?? CARD_H) > ALT_ROLAGEM - RODAPE + 8) abaixo++; }
    info[n.id] = { acima, abaixo, desloc: d, max };
  }
  if (!Object.keys(info).length) return { lista: nodes, info, desloc };
  const lista = nodes.map((n) => {
    if (n.type === 'pipe' && info[n.id]) return { ...n, height: ALT_ROLAGEM, data: { ...(n.data as object), __rolagem: info[n.id] } };
    if (n.type === 'pipecard' && n.parentId && desloc[n.parentId] !== undefined) {
      const d = desloc[n.parentId];
      const y = n.position.y - d;
      // o card que está sendo arrastado continua visível mesmo saindo da janela
      const fora = !n.dragging && (y < TOPO - 8 || y + (n.height ?? CARD_H) > ALT_ROLAGEM - RODAPE + 8);
      return { ...n, position: { x: n.position.x, y }, ...(fora ? { hidden: true, selected: false } : {}) };
    }
    return n;
  });
  return { lista, info, desloc };
}

/** Deslocamento que mostra um card (para "Novo card" e para abrir um card que está fora da janela). */
export function deslocParaVer(yCard: number, atual: number, max: number) {
  const janela = ALT_ROLAGEM - RODAPE;
  if (yCard - atual >= TOPO - 8 && yCard - atual + CARD_H <= janela + 8) return atual;
  return prender(yCard - TOPO, max);
}
