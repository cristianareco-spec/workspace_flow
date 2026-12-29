import type { EstiloCard } from './estilosCard';
import type { JornadaData } from './jornada';
import type { DataSrc } from '../platform';
import type { Historia } from './puxarFio';
import type { Edge, Node, Viewport } from '@xyflow/react';
import type { IconName } from '../components/icons';

/** Iniciais ou id da pessoa; nomes ficam no armazenamento (useTrama().people). */
export type PersonId = string;
/** Papéis da equipe (tudo neste computador, sem servidor). O dono tem acesso total. */
export type Role = 'dono' | 'admin' | 'editor' | 'leitor';
export const ROLE_LABEL: Record<Role, string> = { dono: 'Dono', admin: 'Admin', editor: 'Editor', leitor: 'Leitor' };
export const ROLE_HINT: Record<Role, string> = {
  dono: 'Acesso total a tudo, sem limites. Não pode ser removido.',
  admin: 'Edita tudo e gerencia a equipe (menos o dono).',
  editor: 'Cria e edita espaços; não mexe na equipe.',
  leitor: 'Só vê os espaços, sem editar.',
};
/** PIN guardado embaralhado (PBKDF2): o trama nunca guarda o PIN em texto. */
export type PinHash = { h: string; s: string };
export type Person = {
  name: string; role?: Role; pin?: PinHash;
  /** Login da empresa (0.33): e-mail conferido pelo provedor da empresa e qual provedor. */
  email?: string; sso?: string; ssoId?: string;
  /** Perfil (0.24): cargo, uma linha sobre a pessoa, marcadores e por onde falar com ela (id de um serviço de Conversas). */
  cargo?: string; sobre?: string; tags?: string[]; canal?: string;
  /** Foto de perfil (0.34): JPEG 128×128 em data URL, só neste computador. */
  foto?: string;
};

export type Health = 'No prazo' | 'Atenção' | 'Crítico';
export const HEALTH: Record<Health, { color: string; bg: string }> = {
  'No prazo': { color: 'var(--ok)', bg: 'var(--ok-bg)' },
  'Atenção': { color: 'var(--warn)', bg: 'var(--warn-bg)' },
  'Crítico': { color: 'var(--crit)', bg: 'var(--crit-bg)' },
};

/** Nome de fase. A lista padrão vem de config.phases e cada espaço pode ter as suas. */
export type PhaseName = string;

/** Tipos de elemento do canvas. A cor vai só no ícone e na tag. */
export type ElKind = 'phase' | 'step' | 'decision' | 'milestone' | 'note' | 'text' | 'doc' | 'image' | 'media' | 'link' | 'checklist' | 'shape' | 'draw' | 'line' | 'web' | 'table' | 'lanes' | 'jornada' | 'room' | 'opening' | 'card' | 'hub' | 'app' | 'group' | 'pin' | 'widget' | 'build' | 'casa' | 'embed' | 'canteiro' | 'cena' | 'dev' | 'crm' | 'pipe' | 'pipecard' | 'novelo' | 'mutirao';

export const KIND: Record<Exclude<ElKind, 'phase'>, { label: string; icon: IconName; color: string }> = {
  step: { label: 'Etapa', icon: 'step', color: 'var(--k-step)' },
  decision: { label: 'Decisão', icon: 'dec', color: 'var(--k-decision)' },
  milestone: { label: 'Marco', icon: 'flag', color: 'var(--k-milestone)' },
  note: { label: 'Nota', icon: 'note', color: 'var(--k-note)' },
  text: { label: 'Texto', icon: 'text', color: 'var(--text-2)' },
  doc: { label: 'Documento', icon: 'doc', color: 'var(--k-doc)' },
  embed: { label: 'Arquivo conectado', icon: 'link', color: 'var(--k-link)' },
  image: { label: 'Imagem', icon: 'img', color: 'var(--k-image)' },
  media: { label: 'Mídia', icon: 'media', color: 'var(--k-media)' },
  link: { label: 'Link', icon: 'link', color: 'var(--k-link)' },
  checklist: { label: 'Checklist', icon: 'check', color: 'var(--k-checklist)' },
  shape: { label: 'Forma', icon: 'shape', color: 'var(--text-2)' },
  draw: { label: 'Rascunho', icon: 'pen', color: 'var(--text-2)' },
  line: { label: 'Seta', icon: 'arrow', color: 'var(--text-2)' },
  web: { label: 'Tela ao vivo', icon: 'monitor', color: 'var(--k-image)' },
  table: { label: 'Tabela / entidade', icon: 'grid', color: 'var(--text-2)' },
  lanes: { label: 'Raias', icon: 'stack', color: 'var(--text-2)' },
  jornada: { label: 'Jornada', icon: 'route', color: 'var(--accent)' },
  room: { label: 'Cômodo', icon: 'frame', color: 'var(--text-2)' },
  opening: { label: 'Porta / janela', icon: 'route', color: 'var(--text-2)' },
  card: { label: 'Card', icon: 'panel', color: 'var(--k-step)' },
  hub: { label: 'Hub / fonte', icon: 'spark', color: 'var(--accent)' },
  app: { label: 'Janela de app', icon: 'monitor', color: 'var(--k-link)' },
  group: { label: 'Grupo de serviços', icon: 'stack', color: 'var(--k-checklist)' },
  pin: { label: 'Pin / dispositivo', icon: 'target', color: 'var(--crit)' },
  widget: { label: 'Widget', icon: 'grid', color: 'var(--k-media)' },
  build: { label: 'Estrutura 3D', icon: 'cube', color: 'var(--k-checklist)' },
  casa: { label: 'Projeto de casa', icon: 'casa', color: 'var(--k-decision)' },
  canteiro: { label: 'Canteiro / vaso', icon: 'leaf', color: 'var(--ok, #3F8F4E)' },
  cena: { label: 'Cena 3D', icon: 'cube', color: 'var(--accent)' },
  crm: { label: 'CRM', icon: 'target', color: 'var(--accent)' },
  pipe: { label: 'Fase do pipe', icon: 'route', color: 'var(--k-step)' },
  pipecard: { label: 'Card do pipe', icon: 'panel', color: 'var(--k-step)' },
  novelo: { label: 'Novelo', icon: 'spark', color: 'var(--accent)' },
  mutirao: { label: 'Mutirão', icon: 'users', color: 'var(--accent)' },
  dev: { label: 'Elemento de dev', icon: 'monitor', color: 'var(--k-link)' },
};

/** Cores livres de notas, formas e rascunhos (cada uma tem fundo, borda e texto nos dois temas). */
export const COLORS = ['amarelo', 'laranja', 'rosa', 'roxo', 'azul', 'verde', 'cinza', 'branco'] as const;
/** As cores das formas: as de sempre e o petróleo (0.48). Fica fora de COLORS, que também sorteia a cor de avatar e etiqueta. */
export const CORES_FORMA = [...COLORS, 'petroleo'] as const;
export type ColorName = (typeof CORES_FORMA)[number];
export const COLOR_LABEL: Record<ColorName, string> = { amarelo: 'Amarelo', laranja: 'Laranja', rosa: 'Rosa', roxo: 'Roxo', azul: 'Azul', verde: 'Verde', cinza: 'Cinza', branco: 'Branco', petroleo: 'Petróleo' };

/** Formas de fluxograma. */
export const SHAPES = ['rect', 'round', 'pill', 'ellipse', 'diamond', 'hexagon', 'parallelogram', 'cylinder', 'document', 'seta', 'divisa'] as const;
export type ShapeKind = (typeof SHAPES)[number];
export const SHAPE_LABEL: Record<ShapeKind, string> = {
  rect: 'Retângulo', round: 'Cartão', pill: 'Início / fim', ellipse: 'Elipse', diamond: 'Decisão (losango)',
  hexagon: 'Preparação', parallelogram: 'Entrada / saída', cylinder: 'Banco de dados', document: 'Documento', seta: 'Seta de fase', divisa: 'Fase seguinte',
};
export type TextSize = 's' | 'm' | 'l' | 'xl';

/**
 * Estilo livre dos elementos de desenho (formas, setas, rascunhos, textos e notas), no espírito do Excalidraw.
 * `color` é o fundo; `ink`, o traço. Tudo opcional: o padrão de cada tipo vale quando falta.
 */
export type Ink = ColorName | 'tinta' | 'acento';
/** `forte`: a cor cheia, com letra branca (0.48). */
export const FILLS = ['none', 'solid', 'forte', 'hachure', 'cross-hatch', 'dots', 'zigzag'] as const;
export type FillStyle = (typeof FILLS)[number];
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type Sloppiness = 0 | 1 | 2;
export type FontKind = 'sans' | 'hand' | 'mono';
export type Align = 'left' | 'center' | 'right';
export const ARROWHEADS = ['none', 'arrow', 'triangle', 'dot', 'bar', 'diamond'] as const;
export type Arrowhead = (typeof ARROWHEADS)[number];
export type LineShape = 'straight' | 'curve' | 'elbow';
export type ElStyle = {
  ink?: Ink; fill?: FillStyle; strokeWidth?: 1 | 2 | 4; strokeStyle?: StrokeStyle; rough?: Sloppiness;
  edges?: 'sharp' | 'round'; opacity?: number; font?: FontKind; align?: Align;
  /** Travado: não move nem redimensiona. */
  locked?: boolean;
  /** Elementos com o mesmo grupo são selecionados juntos. */
  group?: string;
  flipX?: boolean; flipY?: boolean;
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
export type NoteData = { label?: string; text: string; color?: ColorName; size?: TextSize | 'auto'; /** Estilo (0.37), o mesmo do card; sem a faixa lateral. */ accent?: EstiloCard } & ElStyle;
export type TextData = { text: string; size?: TextSize; color?: ColorName } & ElStyle;
export type ShapeData = { shape: ShapeKind; text: string; color?: ColorName; sketch?: boolean; size?: TextSize; outline?: boolean; icon?: string; sub?: string;
  /** Tamanho exato da letra, em pixels, no lugar de `size` (peças de uma jornada, 0.48). */ letra?: number; negrito?: boolean; /** Só a primeira linha em negrito. */ cabeca?: boolean } & ElStyle;
/** Tabela de banco / entidade / classe: título e campos (nome, tipo, chave). */
export type TableField = { n: string; t?: string; k?: 'pk' | 'fk' | 'uk' };
export type TableData = { title: string; fields: TableField[]; color?: ColorName; note?: string } & ElStyle;
/** Raias de um processo (quem faz o quê): faixas com o nome de cada área. */
export type LanesData = { title: string; lanes: string[]; vertical?: boolean; color?: ColorName } & ElStyle;
/** Cômodo de planta baixa: tamanho em metros pela escala (px por metro). */
export const FLOORS = ['nenhum', 'piso', 'madeira', 'porcelanato', 'marmore', 'carpete', 'cimento', 'grama', 'agua'] as const;
export type FloorKind = (typeof FLOORS)[number];
export const WALLS = ['solida', 'tijolo', 'concreto', 'vidro', 'drywall', 'sem'] as const;
export type WallKind = (typeof WALLS)[number];
export type RoomData = {
  name: string; scale?: number; floor?: FloorKind; color?: ColorName; showArea?: boolean;
  /** Parede: material, espessura (cm) e cor (cor livre ou tinta). */
  wall?: WallKind; wallCm?: number; wallColor?: ColorName | 'tinta';
  /** Altura do pé-direito em metros (vista 3D). */
  height?: number;
  /** Planta humanizada: móveis vistos de cima; o uso vem do nome, ou fixado aqui. */
  furnish?: boolean; use?: string;
} & ElStyle;
export const ROOM_SCALE = 50;
export type OpeningKind = 'porta' | 'porta-dupla' | 'correr' | 'janela';
export type OpeningData = { kind: OpeningKind; rot?: 0 | 90 | 180 | 270; flip?: boolean } & ElStyle;
/** Card rico (projetos, tarefas, ideias): descrição, etiquetas, status, pessoas e contadores. */
export type CardTag = { t: string; c?: ColorName };
export type CardData = {
  title: string; text?: string; icon?: string; tags?: CardTag[]; status?: string; statusColor?: ColorName;
  /** Subtarefas marcáveis dentro do card (0.24). */
  tasks?: { t: string; done?: boolean }[];
  people?: string[]; comments?: number; files?: number; priority?: 'alta' | 'media' | 'baixa'; color?: ColorName; dark?: boolean; collapsed?: boolean;
  /** Estilo do card (0.37): contorno, pilha, ingresso, vidro… (sem: simples, com um fio de cor). Ver data/estilosCard. */
  accent?: EstiloCard;
} & ElStyle;
/** Hub: a fonte de onde nascem as ligações (agente, serviço central, gateway). */
export type HubData = { title: string; sub?: string; icon?: string; color?: ColorName | 'acento'; shape?: 'circulo' | 'hexagono' | 'quadrado'; glow?: boolean; collapsed?: boolean } & ElStyle;
/** Janela de aplicativo: o conteúdo (texto) é desenhado conforme o tipo. */
export const APP_KINDS = ['email', 'planilha', 'documento', 'chat', 'kanban', 'navegador', 'codigo', 'terminal', 'painel'] as const;
export type AppKind = (typeof APP_KINDS)[number];
export type AppData = { title: string; app: AppKind; content: string; color?: ColorName } & ElStyle;
/** Grupo de serviços: contêiner com linhas, e cada linha tem as próprias portas de ligação. */
export type GroupRow = { t: string; sub?: string; icon?: string; c?: ColorName };
export type GroupData = { title: string; icon?: string; rows: GroupRow[]; color?: ColorName; collapsed?: boolean } & ElStyle;
/** Pin / dispositivo sobre plantas e mapas. */
export const PIN_CATS = ['geral', 'luz', 'clima', 'seguranca', 'energia', 'camera', 'som', 'agua', 'limpeza', 'rede'] as const;
export type PinCat = (typeof PIN_CATS)[number];
export type PinData = { label?: string; icon?: string; cat?: PinCat; color?: ColorName | 'tinta'; status?: string; on?: boolean } & ElStyle;
/** Widget de painel: métrica, gráficos, medidor, interruptor, nível e lista de status. */
export const WIDGET_KINDS = ['metrica', 'barras', 'linha', 'medidor', 'interruptor', 'nivel', 'status', 'anel', 'ranking', 'pessoa', 'cartaz', 'midia', 'cultivos', 'funil', 'persona', 'calendario', 'rosca', 'agenda', 'habito', 'mes', 'dia', 'operacao'] as const;
export type WidgetKind = (typeof WIDGET_KINDS)[number];
export type WidgetData = {
  kind: WidgetKind; title: string; sub?: string; icon?: string; value?: number; unit?: string; min?: number; max?: number;
  values?: number[]; labels?: string[]; on?: boolean; trend?: string; items?: { t: string; s?: string; v?: string }[]; color?: ColorName | 'acento';
  /** Painel escuro (HUD). */ dark?: boolean;
  /** Foto de fundo (cartaz). */ img?: string;
  /** Fonte de dados reais (Meta Ads, Google Ads, ClickUp, planilha) e a hora da última busca. */
  src?: DataSrc; live?: { fonte: string; at: number };
} & ElStyle;
/** Traço à mão livre: caminho SVG nas coordenadas da caixa original (vw × vh), esticado ao redimensionar. */
export type DrawData = { d: string; vw: number; vh: number; color?: Ink; stroke?: number } & ElStyle;
/** Seta ou linha livre: pontos em pixels, relativos ao canto do elemento. */
export type LineData = { points: [number, number][]; shape?: LineShape; start?: Arrowhead; end?: Arrowhead; label?: string; size?: TextSize } & ElStyle;
export type DocData = { title: string; pages: number; linked?: string; url?: string };
export type ImageData = { title: string; url?: string };
export type MediaData = { title: string; minutes: number; seconds?: number; clip?: string; url?: string };
export type LinkData = { title: string; url: string };
export type ChecklistData = { title: string; items: { t: string; done: boolean }[]; /** Mostra todos os itens (não só 2 + 2). */ full?: boolean };

/** Explicação presa a um ponto da tela ao vivo: ao elemento com esse nome (target) ou à posição (x, y de 0 a 1). */
export type Hotspot = {
  id: string; title: string; text: string; target?: string; x?: number; y?: number; side?: 'left' | 'right';
  /** Nome real do elemento na última conferência em que estava certo (para perceber quando o sistema mudar). */
  ref?: string;
  /** Aviso da conferência: o botão mudou de nome (sug = nome novo) ou sumiu da tela. Sem isto, está em dia. */
  chk?: { st: 'mudou' | 'sumiu'; em: number; sug?: string };
  /** Fica escondido (dentro de um menu, por exemplo): não entra na conferência. */
  oculto?: boolean;
  /** No treinamento: clicar (padrão), preencher, apontar sem clicar, ou só ler. */
  acao?: 'clicar' | 'preencher' | 'apontar' | 'ver';
};
/** Resultado de um treinamento feito por uma pessoa numa aba da tela ao vivo. Fica no quadro, neste computador. */
export type Treino = { id: string; quem: string; aba: string; em: number; seg: number; passos: number; certos: number; erros: number; pulados: number; ajuda: number; modo: 'guiado' | 'prova' };
/** Um elemento da tela levantado pelo mapa do sistema (posição em fração da foto inteira). */
export type MapaItem = { id: string; nome: string; tipo: 'secao' | 'indicador' | 'filtro' | 'campo' | 'aba' | 'link' | 'opcao' | 'botao'; regiao: string; texto: string; x: number; y: number; w: number; h: number;
  /** Para qual tela mapeada este link leva (id da aba). */ leva?: string; obrigatorio?: boolean; /** A pessoa já revisou o texto. */ rev?: boolean };
/** Levantamento completo de uma tela: foto de cima a baixo e tudo o que existe nela. */
export type MapaTela = { em: number; foto: string; fw: number; fh: number; resumo?: string; quem?: string; passos?: string; itens: MapaItem[]; cortada?: boolean };
/** Uma aba da tela ao vivo: endereço, miniatura e explicações. */
export type WebTab = { id: string; title: string; url: string; thumb?: string; notes: Hotspot[]; /** Última conferência do manual nesta aba. */ conf?: { em: number; inc?: boolean };
  /** Nomes de tudo que era clicável na última conferência (para perceber o que o sistema ganhou de novo). */ vistos?: string[];
  /** Botões que apareceram no sistema depois e ainda não têm explicação. */ novos?: string[] };
/** Uma tela do sistema levantada pelo mapa (não é uma aba aberta: é o registro que vira manual). */
export type TelaSis = { id: string; title: string; url: string; mapa: MapaTela; /** Quando o levantamento completo deixou de encontrar esta tela (ela saiu do sistema). */ fora?: number };
/** Tamanho da página dentro da tela ao vivo (largura x altura em pixels; 0 = ocupa a área toda). */
export const WEB_SIZES = [[1280, 720], [1366, 768], [1920, 1080], [390, 844], [0, 0]] as const;
export type WebData = { title: string; tabs: WebTab[]; active: number; vw?: number; vh?: number; treinos?: Treino[]; /** Telas levantadas pelo mapa do sistema. */ telas?: TelaSis[]; /** Nome do sistema no manual exportado. */ sistema?: string;
  /** Mapa de antes da atualização do sistema: o boletim compara com ele. */ base?: { em: number; telas: TelaSis[] };
  /** Ajustes do instrutor no boletim: recado, mudanças dispensadas e textos reescritos. */ bol?: { recado?: string; fora?: string[]; notas?: Record<string, string> } };

/** Arquivo ou sistema da web conectado ao canvas (Google Docs, Excel, Power BI, Notion…), editável no próprio card. */
/** Canteiro, vaso, calha, torre ou treliça com uma cultura do catálogo (medidas em cm, plantio em aaaa-mm-dd). */
export type BedForm = 'canteiro' | 'vaso' | 'calha' | 'torre' | 'trelica';
export type CanteiroData = { crop?: string; forma?: BedForm; trelica?: 'fio' | 'arco' | 'inclinada' | 'florida'; w?: number; d?: number; h?: number; plantado?: string; title?: string; nota?: string } & ElStyle;
export type EmbedData = { service?: string; url?: string; title?: string; zoom?: number; /** pasta do projeto (para a edição visual salvar no código) */ root?: string; /** prévia publicada de um ramo do próprio projeto: a edição visual pode ligar e grava no ramo */ visual?: boolean;
  /** Sessões dos agentes (0.33): card criado pelo card de sessões (id dele) e rota da tela no fluxograma. */
  sessao?: string; tela?: string } & ElStyle;

export type ElData =
  | PhaseData | StepData | DecisionData | MilestoneData | NoteData | TextData
  | DocData | ImageData | MediaData | LinkData | ChecklistData | ShapeData | DrawData | LineData | WebData | TableData | LanesData | RoomData | OpeningData | CardData | HubData | AppData | GroupData | PinData | WidgetData | EmbedData | CanteiroData | JornadaData;

export type TramaNode = Node<Record<string, unknown>, ElKind>;
/** Estilo das ligações: formato da rota, cor, espessura, traço, pontas e fluxo animado. */
export const EDGE_SHAPES = ['smooth', 'elbow', 'curve', 'straight'] as const;
export type EdgeShape = (typeof EDGE_SHAPES)[number];
export const EDGE_HEADS = ['arrow', 'triangle', 'dot', 'diamond', 'bar'] as const;
export type EdgeHead = (typeof EDGE_HEADS)[number];
export type EdgeStyle = {
  shape?: EdgeShape; color?: ColorName | 'acento'; width?: 1 | 2 | 3; dotted?: boolean;
  head?: EdgeHead; dots?: boolean; animated?: boolean;
  /** Rótulo como pílula cheia (TAP, Alias) ou número em círculo; números sozinhos viram círculo. */
  tag?: 'pill' | 'badge';
  /** Caminho preso (0.48): primeiro e último ponto contados do encaixe de cada ponta, os do meio contados do encaixe de saída. Ver `caminhoPreso`. */ pontos?: [number, number][];
  /** Onde o rótulo fica no caminho preso, de 0 a 1. */ em?: number; /** Letra do rótulo no caminho preso, em pixels. */ letra?: number;
};
export type TramaEdge = Edge<{ label?: string; attach?: boolean; dashed?: boolean; arrows?: 'end' | 'both' | 'none'; /** desvio vertical da rota de retorno, relativo ao destino */ via?: number; draft?: boolean; batch?: string; /** saída do passo de automação (n8n: 0 = sim/principal, 1 = não…) */ port?: number } & EdgeStyle>;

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
  /** Tipo escolhido ao criar (Desenvolvimento, Marketing…): é o rótulo do card na tela inicial. */
  tipo?: string;
  /** Arquivado (data ISO): sai da tela inicial, mas continua guardado e pode voltar. */
  arquivado?: string;
  /** Reservado: só o dono do espaço, o Dono e os Admins veem e abrem. É organização neste computador, não criptografia. */
  reservado?: boolean;
  /** Cores próprias deste espaço (destaque, setas e cada tipo de elemento). Vazio = paleta do trama. */
  cores?: import('./cores').CoresEspaco;
  /** Veio dos dados de demonstração. */
  exemplo?: boolean;
  /** Proporções da miniatura (contagem de cards por fase ou etapas da trilha) */
  thumb: number[];
  current?: number;
};

/** Cursor de outra pessoa no quadro (coordenadas do canvas). Virá do tempo real do backend. */
export type Presence = { who: PersonId; x: number; y: number };
export type Board = { nodes: TramaNode[]; edges: TramaEdge[]; viewport?: Viewport; presence?: Presence[]; /** muda quando algo de fora (IA, MCP, importação) altera o quadro */ rev?: number; /** Puxar o fio: as histórias contadas passo a passo neste quadro. */ historias?: Historia[] };

export type Activity = { who: PersonId | 'claude'; label: string; what: string; obj: string; where: string; when: string };

export type AiLog = { at: number; provider: string; model: string; via: 'app' | 'mcp'; action: string; space: string; spaceId?: string; result: string };
