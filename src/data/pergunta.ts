/**
 * A pergunta do trama (0.42.1, pedido do dono): o que abria como caixa do Windows aparece no visual do app.
 * Aqui fica só a fila; quem desenha é src/components/Pergunta.tsx. Uma pergunta por vez, na ordem em que chegaram.
 */
import { create } from 'zustand';
import type { IconName } from '../components/icons';

export type Pergunta = {
  titulo: string; detalhe?: string;
  /** O botão que confirma. Sem ele: "Confirmar", ou "Entendi" num aviso. */ botao?: string;
  /** Apaga ou perde algo: a cor avisa e o foco começa em Cancelar. */ perigo?: boolean;
  /** Um botão só: é para ler, não para escolher. */ aviso?: boolean;
  icone?: IconName;
};
export type NaFila = Pergunta & { id: number; /** Veio do processo principal (electron/pergunta.cjs), com este número. */ fora?: number; responder: (sim: boolean) => void };

export const usePerguntas = create<{ fila: NaFila[] }>(() => ({ fila: [] }));
let seq = 0;

/** Pergunta e espera. Devolve true só quando a pessoa confirmou. */
export function perguntar(p: Pergunta, fora?: number): Promise<boolean> {
  return new Promise((res) => usePerguntas.setState((s) => ({ fila: [...s.fila, { ...p, id: ++seq, fora, responder: res }] })));
}

/** A pessoa respondeu: sai da fila e quem perguntou recebe a resposta. */
export function responder(id: number, sim: boolean) {
  const p = usePerguntas.getState().fila.find((x) => x.id === id); if (!p) return;
  usePerguntas.setState((s) => ({ fila: s.fila.filter((x) => x.id !== id) })); p.responder(sim);
}

/** O processo principal desistiu de perguntar pela tela (foi para a caixa do sistema): a pergunta some sem resposta. */
export function retirar(fora: number) {
  for (const p of usePerguntas.getState().fila.filter((x) => x.fora === fora)) responder(p.id, false);
}
