/** Estado das boas-vindas (localStorage `trama-boasvindas`) e o atalho para reabrir o fluxo. Regras em src/data/boasvindas.ts. */
import { create } from 'zustand';
import { CHAVE_BOASVINDAS, gravarEstado, lerEstado, novoEstado, retomar, type EstadoBV, type PassoBV } from '../data/boasvindas';

export const ler = (): EstadoBV | null => { try { return lerEstado(localStorage.getItem(CHAVE_BOASVINDAS)); } catch { return null; } };
export const gravar = (e: EstadoBV) => { try { localStorage.setItem(CHAVE_BOASVINDAS, gravarEstado(e)); } catch { /* sem armazenamento */ } };

type Loja = { estado: EstadoBV | null; aberto: boolean; mudar: (f: (e: EstadoBV) => EstadoBV) => void; abrir: (passo?: PassoBV) => void; fechar: () => void };
export const useBoasvindas = create<Loja>((set, get) => ({
  estado: ler(),
  aberto: false,
  mudar: (f) => { const e = f(get().estado ?? novoEstado()); gravar(e); set({ estado: e, aberto: get().aberto && !e.terminado }); },
  abrir: (passo) => { const e = retomar(get().estado, passo); gravar(e); set({ estado: e, aberto: true }); },
  fechar: () => set({ aberto: false }),
}));
/** Reabre o fluxo de boas-vindas (de Ajuda, por exemplo), no passo que falta ou no passo pedido. */
export const abrirBoasvindas = (passo?: PassoBV) => useBoasvindas.getState().abrir(passo);

