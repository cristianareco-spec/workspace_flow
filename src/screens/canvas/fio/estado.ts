/** Puxar o fio (0.43): o que está aceso no quadro agora. Vive só na tela; o que fica guardado é a história (Board.historias). */
import { create } from 'zustand';
import type { Faixa, Historia, Lado } from '../../../data/puxarFio';

export type Modo =
  /** Explorar: o alcance de um elemento ou, com `ate`, o caminho até outro. */
  | { k: 'puxar'; de: string; lado: Lado; ate?: string }
  /** Uma história: `contar` é para quem assiste, `escrever` é para quem monta. `rascunho`: sugestão que ainda não foi guardada. */
  | { k: 'contar' | 'escrever'; historia: string; passo?: string; rascunho?: Historia; toca?: boolean; /** Ao sair, volta para a escrita. */ volta?: boolean };

/** Um trecho por onde a bola passa: por cima de uma ligação ou, entre duas, por trás do card. */
export type Trecho = { lig?: string; volta?: boolean; faixa: Faixa; de: [number, number]; ate: [number, number] };
export type Plano = {
  /** Cada desenho é uma vez: recomeça do zero. */ vez: number; t0: number; /** Quanto a bola leva para pular até a ponta do fio. */ pulo: number; dura: number;
  /** Quando cada ligação aparece dentro do desenho inteiro. */ faixas: Record<string, Faixa>;
  trilho: Trecho[]; /** Onde o novelo pousa. */ casa: string; /** De onde ele sai. */ sai?: string;
  /** Tamanho da bola ao sair e ao chegar: ela diminui enquanto o fio corre. */ bola: Faixa;
};
type Aceso = { volta?: boolean; /** Já foi contado: fica no quadro, mais quieto. */ passado?: boolean };
type Estado = {
  quadro: string | null; modo: Modo | null; acesos: Record<string, Aceso>; plano: Plano | null;
  /** O zoom afina o traço; isto devolve a espessura para ele não sumir de longe. */ esc: number;
  entrar: (quadro: string, modo: Modo) => void; mudar: (p: Partial<Extract<Modo, { k: 'puxar' }>> | Partial<Extract<Modo, { k: 'contar' | 'escrever' }>>) => void; soltar: () => void;
};
export const useFio = create<Estado>((set) => ({
  quadro: null, modo: null, acesos: {}, plano: null, esc: 1,
  entrar: (quadro, modo) => set((s) => ({ quadro, modo, ...(s.quadro === quadro ? {} : { acesos: {}, plano: null }) })),
  mudar: (p) => set((s) => (s.modo ? { modo: { ...s.modo, ...p } as Modo } : s)),
  soltar: () => set((s) => (s.modo || s.quadro ? { quadro: null, modo: null, acesos: {}, plano: null } : s)),
}));
/** Quanto do desenho já andou, de 0 a 1 (sem a curva). */
export const andou = (p: Pick<Plano, 't0' | 'pulo' | 'dura'>, agora = performance.now()) => (p.dura <= 0 ? 1 : Math.max(0, Math.min(1, (agora - p.t0 - p.pulo) / p.dura)));
