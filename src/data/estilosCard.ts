/**
 * Estilos do card de projeto (0.37). Cada um é só CSS (classe `acc-<id>` no `.xcard`), sem mudar os dados do card:
 * trocar de estilo nunca perde título, tarefas, etiquetas nem ligações.
 * A ordem é a do painel: dos mais discretos aos mais chamativos.
 */
export const ESTILOS_CARD = [
  { id: '', nome: 'Simples', dica: 'Limpo, com um fio de cor' },
  { id: 'contorno', nome: 'Contorno', dica: 'Borda na cor, leve e focado' },
  { id: 'topo', nome: 'Cor no topo', dica: 'Faixa e degradê no alto' },
  { id: 'dividido', nome: 'Dividido', dica: 'Cabeçalho colorido, corpo limpo' },
  { id: 'pilha', nome: 'Pilha', dica: 'Mostra que há mais coisa dentro' },
  { id: 'sombra', nome: 'Flutuante', dica: 'Sombra colorida embaixo' },
  { id: 'brilho', nome: 'Brilho', dica: 'Contorno que acende' },
  { id: 'deslocado', nome: 'Deslocado', dica: 'Sombra sólida, dá profundidade' },
  { id: 'dobra', nome: 'Dobra', dica: 'Canto dobrado, toque criativo' },
  { id: 'ingresso', nome: 'Ingresso', dica: 'Para eventos, ofertas e cupons' },
  { id: 'tracejado', nome: 'Tracejado', dica: 'Rascunho, ainda em aberto' },
  { id: 'chanfro', nome: 'Chanfrado', dica: 'Cantos cortados, geométrico' },
  { id: 'vidro', nome: 'Vidro', dica: 'Camada fosca e suave' },
  { id: 'gradiente', nome: 'Gradiente', dica: 'Energia e movimento' },
  { id: 'embutido', nome: 'Embutido', dica: 'Afundado no quadro' },
  { id: 'lado', nome: 'Cor na lateral', dica: 'Faixa na lateral (estilo antigo)' },
] as const;

export type EstiloCard = Exclude<(typeof ESTILOS_CARD)[number]['id'], ''>;
const IDS = new Set<string>(ESTILOS_CARD.map((e) => e.id).filter(Boolean));

/** Aceita o id ou o nome (do jeito que a IA ou um modelo escrever); o resto vira o simples (undefined). */
export function normEstiloCard(v: unknown): EstiloCard | undefined {
  const s = String(v ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!s) return undefined;
  if (IDS.has(s)) return s as EstiloCard;
  const sem = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const achou = ESTILOS_CARD.find((e) => e.id && sem(e.nome) === s);
  if (achou) return achou.id as EstiloCard;
  const apelidos: Record<string, EstiloCard> = { outline: 'contorno', borda: 'contorno', stacked: 'pilha', empilhado: 'pilha', floating: 'sombra', glow: 'brilho', offset: 'deslocado', fold: 'dobra', ticket: 'ingresso', cupom: 'ingresso', dashed: 'tracejado', 'cut corner': 'chanfro', chanfrado: 'chanfro', glass: 'vidro', gradient: 'gradiente', inset: 'embutido', split: 'dividido', accent: 'lado', lateral: 'lado' };
  return apelidos[s];
}
