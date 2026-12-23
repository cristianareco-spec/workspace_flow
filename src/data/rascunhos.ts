/**
 * Textos que a pessoa começou a escrever na Frota (0.41). Ficam fora dos componentes: fechar o painel, trocar de
 * vista, recolher o cartão ou apertar Esc não apaga. O mesmo texto aparece em todo lugar que mostra o mesmo campo.
 */
import { useCallback } from 'react';
import { create } from 'zustand';

/** 'nova' (tarefa nova), 'barra' (barra de comando), 'proposta:id' e 'ajuste:id da tarefa'. */
export const useRascunhos = create<Record<string, string>>(() => ({}));
export const guardarRascunho = (chave: string, v: string | ((antes: string) => string), inicio = '') => useRascunhos.setState((s) => ({ [chave]: typeof v === 'function' ? v(s[chave] ?? inicio) : v }));
export const largarRascunho = (chave: string) => useRascunhos.setState((s) => { const n = { ...s }; delete n[chave]; return n; }, true);
/** Como useState, com o texto guardado fora. `inicio` vale enquanto a pessoa não mexeu. */
export function useRascunho(chave: string, inicio = '') {
  const x = useRascunhos((s) => s[chave]) ?? inicio;
  const por = useCallback((v: string | ((antes: string) => string)) => guardarRascunho(chave, v, inicio), [chave, inicio]);
  return [x, por] as const;
}
/** Foi enviado: limpa o campo, a não ser que a pessoa já tenha escrito outra coisa enquanto isso. */
export const enviado = (chave: string, texto: string) => guardarRascunho(chave, (y) => (y.trim() === texto.trim() ? '' : y));
