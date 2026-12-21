import { createContext, useContext } from 'react';
import { create } from 'zustand';
import type { TramaEdge, TramaNode } from '../../data/types';

export type PhaseAction = 'rename' | 'delete-frame' | 'delete-all';

/** Pipes no quadro: mover card, criar a próxima fase, virar fluxo próprio, renomear/colorir o pipe inteiro. */
export type PipeOp =
  /** Leva o card para a fase (no próximo lugar livre, ou onde foi solto). */
  | { k: 'mover'; card: string; para: string; onde?: { x: number; y: number } }
  /** Card novo na fase (abre o pop-up). */
  | { k: 'novo'; fase: string; titulo?: string }
  /** Próxima fase do mesmo pipe, à direita, ligada por seta. */
  | { k: 'fase'; fase: string }
  /** O card ganha um pipe só dele, ligado a ele. */
  | { k: 'processo'; card: string }
  /** Nome ou cor do pipe inteiro. */
  | { k: 'pipe'; fase: string; nome?: string; cor?: string; estilo?: string | null }
  /** Propriedades do pipe (valem para todas as fases). */
  | { k: 'props'; fase: string; props: import('../../data/pipes').PipeProp[] }
  /** Cards vindos de uma planilha (Pipefy, Jira, Notion…): num pipe novo ou juntando no pipe da fase `em`. */
  | { k: 'importar'; nome: string; imp: import('../../data/pipesImport').PipeImportado; em?: string };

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
  /** Abre o menu para criar um elemento já ligado a este, saindo pelo lado indicado. */
  spawn: (id: string, side: 't' | 'r' | 'b' | 'l', quick?: string) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  /** Recolhe ou expande o ramo que sai deste elemento. */
  toggleBranch: (id: string) => void;
  /** Troca o tipo de um elemento mantendo lugar e ligações (ex.: documento escrito → arquivo conectado). */
  convert: (id: string, type: string, data: Record<string, unknown>, size?: { width: number; height: number }) => void;
  /** Põe elementos e ligações novos no quadro sem mudar a seleção (cards ao vivo, GitHub). */
  insert: (nodes: TramaNode[], edges?: TramaEdge[]) => void;
  pipe: (op: PipeOp) => void;
};

const noop = () => {};
export const CanvasCtx = createContext<CanvasActions>({ open: noop, update: noop, checkpoint: noop, resized: noop, openStep: noop, phaseAction: noop, reshape: noop, spawn: noop, duplicate: noop, remove: noop, toggleBranch: noop, convert: noop, insert: noop, pipe: noop, spaceId: '', boardKey: '' });
export const useCanvasActions = () => useContext(CanvasCtx);

/** Chave do quadro interno de uma etapa. */
export const stepBoardKey = (spaceId: string, stepId: string) => `${spaceId}~${stepId}`;

/** Estado efêmero da interface do canvas, lido pelos nós e conexões. */
export const useCanvasUI = create<{
  hovered: string | null; editing: string | null; setHovered: (id: string | null) => void; setEditing: (id: string | null) => void;
  /** Quantos elementos descendem de cada elemento (pelas ligações que saem dele). */
  branch: Record<string, number>;
}>((set) => ({
  hovered: null,
  editing: null,
  branch: {},
  setHovered: (hovered) => set({ hovered }),
  setEditing: (editing) => set({ editing }),
}));
