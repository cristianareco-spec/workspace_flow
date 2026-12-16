import { createContext, useContext } from 'react';
import { create } from 'zustand';

export type CanvasActions = {
  /** Abre o conteúdo de um card no painel de foco (câmera + expansão). */
  open: (id: string) => void;
  /** Atualiza os dados de um elemento (com histórico para Desfazer). */
  update: (id: string, patch: Record<string, unknown>) => void;
};

export const CanvasCtx = createContext<CanvasActions>({ open: () => {}, update: () => {} });
export const useCanvasActions = () => useContext(CanvasCtx);

/** Estado efêmero da interface do canvas, lido pelos nós e conexões. */
export const useCanvasUI = create<{ hovered: string | null; editing: string | null; setHovered: (id: string | null) => void; setEditing: (id: string | null) => void }>((set) => ({
  hovered: null,
  editing: null,
  setHovered: (hovered) => set({ hovered }),
  setEditing: (editing) => set({ editing }),
}));
