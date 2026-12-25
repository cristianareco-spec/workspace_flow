/**
 * A conversa de uma tarefa na tela (0.41). O texto vem do motor (electron/frota-conversa.cjs); aqui fica só o que é regra:
 * o que o agente está fazendo agora, a conversa dos exemplos e a hora de cada fala.
 */
import type { FalaFrota, PassoFrota, TarefaFrota } from '../platform';

const MARCO = /^(?:voce|conserta|segue|terminou|falhou|interrompeu|caiu|passou)$/;
/** O que o agente fez desde a última mensagem. */
export function vezAberta(passos: PassoFrota[] = [], acabou = false): PassoFrota[] {
  const l = acabou && MARCO.test(passos.at(-1)?.tipo ?? '') ? passos.slice(0, -1) : passos;
  return l.slice(l.findLastIndex((p) => MARCO.test(p.tipo)) + 1);
}
/** A tarefa está no meio de uma vez: a conversa mostra o que ele faz enquanto a resposta não vem. */
export const naVez = (t: Pick<TarefaFrota, 'viva' | 'atividade'>) => t.viva && /^(?:abrindo|trabalhando|conferindo|permissao|pergunta)$/.test(t.atividade);
/** Os exemplos do site não têm arquivo: a conversa sai do que a própria tarefa mostra. */
export function falasDoExemplo(t: TarefaFrota): FalaFrota[] {
  const c = t.confere, oque = c?.estado === 'passou' ? 'conferiu' as const : c?.estado === 'antes' ? 'antes' as const : null;
  return [{ em: t.criada, de: 'voce', texto: t.pedido }, ...(t.resposta && !naVez(t) ? [{ em: t.desde, de: 'agente' as const, quem: t.agente, texto: t.resposta, passos: vezAberta(t.passos, true), fim: 'terminou' as const }, ...(c && oque ? [{ em: c.em, de: 'trama' as const, oque, vez: c.vez, texto: '' }] : [])] : [])];
}
/** "14:30" hoje, "ontem, 14:30" e "12 de dez., 14:30" antes disso. */
export function quando(em: number, agora: number): string {
  const d = new Date(em), h = new Date(agora), hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((dia(h) - dia(d)) / 86_400_000);
  return dias <= 0 ? hora : dias === 1 ? `ontem, ${hora}` : `${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(d.getFullYear() === h.getFullYear() ? {} : { year: 'numeric' }) })}, ${hora}`;
}
/** Por que a vez acabou sem resposta, em palavras simples. */
export const FIM: Record<Exclude<NonNullable<FalaFrota['fim']>, 'terminou'>, string> = { segue: 'Os ajudantes continuaram o trabalho.', interrompeu: 'Você interrompeu.', caiu: 'O agente fechou antes de terminar.', falhou: 'Parou por um erro.' };
