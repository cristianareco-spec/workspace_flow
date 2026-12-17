import { createContext, useContext } from 'react';
import { create } from 'zustand';

export type PhaseAction = 'rename' | 'delete-frame' | 'delete-all';

export type CanvasActions = {
  /** Abre o conteúdo de um card no painel de foco (câmera + expansão). */
  open: (id: string) => void;
  /** Atualiza os dados de um elemento (com histórico para Desfazer). */
  update: (id: string, patch: Record<string, unknown>) => void;
  /** Guarda um ponto de Desfazer (antes de redimensionar, por exemplo). */
  checkpoint: () => void;
  /** Fim do redimensionamento: fases guardam a nova medida nos dados. */
  resized: (id: string, w: number, h: number) => void;
  /** Entra no workspace da etapa. */
  openStep: (id: string) => void;
  phaseAction: (id: string, a: PhaseAction) => void;
  /** Novos pontos (absolutos) de uma seta/linha: recalcula a caixa. */
  reshape: (id: string, points: [number, number][]) => void;
  /** Espaço e quadro abertos (o quadro de uma etapa é `espaço~etapa`). */
  spaceId: string;
  boardKey: string;
  presenting?: boolean;
};

const noop = () => {};
export const CanvasCtx = createContext<CanvasActions>({ open: noop, update: noop, checkpoint: noop, resized: noop, openStep: noop, phaseAction: noop, reshape: noop, spaceId: '', boardKey: '' });
export const useCanvasActions = () => useContext(CanvasCtx);

/** Chave do quadro interno de uma etapa. */
export const stepBoardKey = (spaceId: string, stepId: string) => `${spaceId}~${stepId}`;

/** Estado efêmero da interface do canvas, lido pelos nós e conexões. */
export const useCanvasUI = create<{ hovered: string | null; editing: string | null; setHovered: (id: string | null) => void; setEditing: (id: string | null) => void }>((set) => ({
  hovered: null,
  editing: null,
  setHovered: (hovered) => set({ hovered }),
  setEditing: (editing) => set({ editing }),
}));
