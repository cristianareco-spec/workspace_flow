/** Frota (0.41): o que os agentes estão fazendo, para as ligações de um card da Frota acenderem em qualquer espaço. */
import { create } from 'zustand';
import type { TarefaFrota } from '../platform';
import { emAndamento, situacao, travada } from './frota.ts';

export type Pulso = { /** Hora do último sinal: muda a cada ação de verdade. */ em: number; jeito: 'corre' | 'espera' | 'erro' | 'parado' };
/** Card (id do nó) → o que passa nele agora. */
export const usePulsos = create<Record<string, Pulso>>(() => ({}));

/** As tarefas de uma pasta (ou de todas), primeiro quem precisa da pessoa, depois quem trabalha. As que já entraram no projeto ficam de fora. */
export function tarefasDoCard(lista: TarefaFrota[], root: string | undefined, agora: number) {
  const peso = (t: TarefaFrota) => { const s = situacao(t, agora); return s.precisa ? 0 : emAndamento(t) ? 1 : 2; };
  const l = lista.filter((t) => !root || t.raiz === root || t.root === root || t.root.startsWith(root + '/') || t.root.startsWith(root + '\\'));
  return { abertas: l.filter((t) => !t.juntada).sort((a, b) => peso(a) - peso(b) || b.criada - a.criada), prontas: l.filter((t) => t.juntada).length };
}
export function pulsoDe(abertas: TarefaFrota[], agora: number): Pulso {
  const s = abertas.map((t) => situacao(t, agora));
  return { em: Math.max(0, ...abertas.map((t) => t.ultimoSinal ?? 0)), jeito: s.some((x) => x.tom === 'erro') ? 'erro' : s.some(travada) ? 'espera' : abertas.some(emAndamento) ? 'corre' : 'parado' };
}
