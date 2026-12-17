import type { Edge, Node, Viewport } from '@xyflow/react';
import type { IconName } from '../components/icons';

/** Iniciais ou id da pessoa; nomes ficam no armazenamento (useTrama().people). */
export type PersonId = string;
export type Person = { name: string };

export type Health = 'No prazo' | 'Atenção' | 'Crítico';
export const HEALTH: Record<Health, { color: string; bg: string }> = {
  'No prazo': { color: 'var(--ok)', bg: 'var(--ok-bg)' },
  'Atenção': { color: 'var(--warn)', bg: 'var(--warn-bg)' },
  'Crítico': { color: 'var(--crit)', bg: 'var(--crit-bg)' },
};

/** Nome de fase. A lista padrão vem de config.phases e cada espaço pode ter as suas. */
export type PhaseName = string;

/** Tipos de elemento do canvas. A cor vai só no ícone e na tag. */
export type ElKind = 'phase' | 'step' | 'decision' | 'milestone' | 'note' | 'text' | 'doc' | 'image' | 'media' | 'link' | 'checklist';

export const KIND: Record<Exclude<ElKind, 'phase'>, { label: string; icon: IconName; color: string }> = {
  step: { label: 'Etapa', icon: 'step', color: 'var(--k-step)' },
  decision: { label: 'Decisão', icon: 'dec', color: 'var(--k-decision)' },
  milestone: { label: 'Marco', icon: 'flag', color: 'var(--k-milestone)' },
  note: { label: 'Nota', icon: 'note', color: 'var(--k-note)' },
  text: { label: 'Texto', icon: 'text', color: 'var(--text-2)' },
  doc: { label: 'Documento', icon: 'doc', color: 'var(--k-doc)' },
  image: { label: 'Imagem', icon: 'img', color: 'var(--k-image)' },
  media: { label: 'Mídia', icon: 'media', color: 'var(--k-media)' },
  link: { label: 'Link', icon: 'link', color: 'var(--k-link)' },
  checklist: { label: 'Checklist', icon: 'check', color: 'var(--k-checklist)' },
};

export type StepStatus = 'ok' | 'review' | 'pending';
export const STEP_STATUS: Record<StepStatus, string> = { ok: 'Pronta', review: 'Em revisão', pending: 'Pendente' };

export type PhaseState = 'done' | 'active' | 'next';

export type Attachment = { kind: 'doc' | 'image' | 'media' | 'note' | 'checklist'; title: string; meta: string; ref?: string };

export type PhaseData = { title: PhaseName; state: PhaseState; health?: Health; label: string; w: number; h: number; draft?: boolean; batch?: string };
export type StepData = {
  n: string; title: string; owner: PersonId; minutes: number; status: StepStatus;
  attachments: Attachment[]; trail?: string; draft?: boolean;
  /** Conteúdo pronto da etapa (Markdown), escrito à mão ou pela IA. */
  body?: string;
  /** Concluída na Trilha. */
  done?: boolean;
};
export type DecisionData = { title: string; draft?: boolean };
export type MilestoneData = { title: string; date: string; body?: string };
export type NoteData = { label?: string; text: string };
export type TextData = { text: string };
export type DocData = { title: string; pages: number; linked?: string; url?: string };
export type ImageData = { title: string; url?: string };
export type MediaData = { title: string; minutes: number; clip?: string; url?: string };
export type LinkData = { title: string; url: string };
export type ChecklistData = { title: string; items: { t: string; done: boolean }[] };

export type ElData =
  | PhaseData | StepData | DecisionData | MilestoneData | NoteData | TextData
  | DocData | ImageData | MediaData | LinkData | ChecklistData;

export type TramaNode = Node<Record<string, unknown>, ElKind>;
export type TramaEdge = Edge<{ label?: string; attach?: boolean; /** desvio vertical da rota de retorno, relativo ao destino */ via?: number; draft?: boolean; batch?: string }>;

export type SpaceKind = 'Implantação' | 'Trilha';
export type Space = {
  id: string;
  name: string;
  kind: SpaceKind;
  phase?: PhaseName;
  health?: Health;
  pct?: number;
  owner: PersonId;
  meta: string;
  sub: string;
  draft?: boolean;
  /** Proporções da miniatura (contagem de cards por fase ou etapas da trilha) */
  thumb: number[];
  current?: number;
};

/** Cursor de outra pessoa no quadro (coordenadas do canvas). Virá do tempo real do backend. */
export type Presence = { who: PersonId; x: number; y: number };
export type Board = { nodes: TramaNode[]; edges: TramaEdge[]; viewport?: Viewport; presence?: Presence[]; /** muda quando algo de fora (IA, MCP, importação) altera o quadro */ rev?: number };

export type Activity = { who: PersonId | 'claude'; label: string; what: string; obj: string; where: string; when: string };

export type AiLog = { at: number; provider: string; model: string; via: 'app' | 'mcp'; action: string; space: string; spaceId?: string; result: string };
