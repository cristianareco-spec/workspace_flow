import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { atalho } from '../../data/atalho';
import { pegarEstrategia } from '../../data/marketing';
import { editarPipe, pegarMontado, type LigPipe, type ProcRasc } from '../../data/processos';
import { EditarProcesso } from './EditarProcesso';
import { canEdit, podeVer, useMyRole } from '../../data/account';
import { Link, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom';
import {
  ConnectionMode, NodeToolbar, Position, ReactFlow, ReactFlowProvider, SelectionMode, ViewportPortal, useEdgesState, useNodesState, useOnSelectionChange, useReactFlow, useViewportStore,
  type Connection, type FinalConnectionState, type NodeProps, type NodeTypes, type OnConnectEnd, type Viewport,
} from '@xyflow/react';
import { Protecao } from '../../components/Protecao';
import { AnimatePresence, useReducedMotion } from 'motion/react';
import { useTrama, type DrawDefaults } from '../../data/store';
import { gravarPendentes } from '../../data/gravacao';
import { config } from '../../config';
import { KIND, type Attachment, type Ink, type PhaseData, type ShapeKind, type StepData, type TramaEdge, type TramaNode } from '../../data/types';
import { Icon, PersonName, Toast } from '../../components/ui';
import { CanvasCtx, stepBoardKey, useCanvasUI, useDesenharTudo, useRolagemFases, type PhaseAction, type PipeOp } from './context';
import { PipeNode } from './PipeNode';
import { GAP, fasesDoPipe, CARD_H, CARD_W, CORES_PIPE, TOPO, aplicarRegras, lugarLivre, normCard, normPipe, novoCard, processoDoCard, type PipeData, type RegraAviso } from '../../data/pipes';
import { PipeRegras } from './PipeRegras';
import { LIMITE_CARDS, juntarNoPipe, type PipeImportado } from '../../data/pipesImport';
import { PipeTabela } from './PipeTabela';
import { PipeImportar } from './PipeImportar';
import type { JanelaPipe } from './PipeJanela';
import { PipeCardNode } from './PipeCardNode';
import { PipeCardModal } from './PipeCardModal';
type Rec0 = Record<string, unknown>;
/** Fase do pipe selecionada leva os cards dela junto (copiar, duplicar). */
const comCardsDasFases = (ns: TramaNode[], ids: Set<string>) => {
  const fases = new Set(ns.filter((n) => ids.has(n.id) && n.type === 'pipe').map((n) => n.id));
  if (fases.size) for (const n of ns) if (n.parentId && fases.has(n.parentId)) ids.add(n.id);
  return ids;
};
import { SelectionBar } from './SelectionBar';
import { PuxarFio } from './fio/PuxarFio';
import { useFio } from './fio/estado';
import { paraApresentar, puxar } from './fio/historias';
import { LINE_PAD, nodeTypes as nodeTypes1 } from './nodes';
import { nodeTypes2 } from './nodes2';
import { EmbedNode } from './EmbedNode';
import { CrmNode } from './CrmNode';
import { NoveloNode } from './NoveloNode';
import { MutiraoNode } from './MutiraoNode';
import { TAM_MUTIRAO } from '../../components/tear/lugar';
import { PreviaNovelos } from './PreviaNovelos';
import { CrmStudio } from './CrmStudio';
import { novoCrm, type CrmData } from '../../data/crm';
import { jornadaNova, WIDGET_EMPTY, WIDGET_SIZE } from './defaults';
import { JORNADA_PADRAO, normJornada } from '../../data/jornada';
import { JornadaNode } from './JornadaNode';
import { PainelJornada } from './JornadaPainel';
import { escolher, parteEm, sair as sairDaJornada, useJornadaUI } from './jornadaEstado';
import { aplicarRolagem, deslocMax, deslocParaVer, prender, PASSO, type InfoRolagem } from '../../data/rolagemFase';

const CARTOES = { ...nodeTypes1, ...nodeTypes2, build: BuildNode, casa: CasaNode, embed: EmbedNode, canteiro: CanteiroNode, cena: CenaNode, dev: DevNode, crm: CrmNode, pipe: PipeNode, pipecard: PipeCardNode, novelo: NoveloNode, mutirao: MutiraoNode, jornada: JornadaNode };
/** Um quadro recebido pode trazer um card num formato que ninguém previu: só ele deixa de aparecer, e o quadro continua. */
const comDefeito = <div className="el" role="note" style={{ padding: 12, borderRadius: 10, border: '1px dashed var(--border)', background: 'var(--surface-2)', color: 'var(--text-2)', fontSize: 12.5 }}>Este card veio com defeito. Você pode excluir.</div>;
const nodeTypes = Object.fromEntries(Object.entries(CARTOES as unknown as NodeTypes).map(([tipo, Card]) => [tipo, (p: NodeProps) => <Protecao chave={p.data} senao={comDefeito}><Card {...p} /></Protecao>])) as NodeTypes;
/** Elementos que mostram os botões + para nascer outro elemento já ligado. */
const SPAWNABLE = new Set(['novelo', 'mutirao', 'crm', 'build', 'casa', 'canteiro', 'cena', 'dev', 'step', 'decision', 'milestone', 'note', 'text', 'shape', 'table', 'card', 'hub', 'app', 'group', 'widget', 'doc', 'image', 'link', 'checklist', 'web', 'media']);
const sameQuick = (n: TramaNode): string => {
  const d = n.data as { app?: string; kind?: string; shape?: string };
  if (n.type === 'app') return `app-${d.app ?? 'documento'}`;
  if (n.type === 'widget') return `w-${d.kind ?? 'metrica'}`;
  if (n.type === 'shape') return d.shape === 'diamond' ? 'diamond' : d.shape === 'pill' ? 'pill' : 'shape';
  if (n.type === 'hub') return 'card';
  return ['step', 'decision', 'note', 'text', 'card', 'group', 'table'].includes(n.type!) ? n.type! : 'card';
};
import { StylePanel, STYLEABLE, panelTypes, type ArrangeAction } from './StylePanel';
import { cabe, calcMover, darAvisos } from './pipesMover';
import { align, distribute, empilharAoSoltar, flip, lineGeom, paraFrenteAoPegar, setGroup, setLock, snapToObjects, zorder, type Guides } from './arrange';
import { ExportDialog, LibraryPanel, ShortcutsDialog, copyPng } from './extras';
import { TemplatesDialog } from './Modelos';
import { TEMPLATES, buildTemplate, type Template } from './templates';
import { importarProjeto } from '../../components/ProjetoLoader';
import { cardsLiberados, liberado, recursoDoCard } from '../../data/travas';
import { acompanhar, tamanho } from '../../components/Transferencias';
import { View3D } from './View3D';
import { BuildNode } from './BuildNode';
import { CanteiroNode } from './CanteiroNode';
import { BuildStudio } from './BuildStudio';
import { abrirCasa, CasaNode, CASA_SIZE } from './CasaNode';
import { CasaStudio, type AbaCasa } from './CasaStudio';
import { casaDoQuadro } from './casaDoQuadro';
import { novaCasa, type Casa } from '../../data/casa';
import { CenaStudio } from './CenaStudio';
import { CenaNode } from './CenaNode';
import { DevNode } from './DevNode';
import { PulsosDaFrota } from './FrotaCard';
import { DEV_SIZE, DEVICE_SIZE, newDev, type DevKind } from '../../data/dev';
import { isN8nJson, n8nToBoard, newStep, stepByType } from '../../data/n8n';
import { newScene, type SceneData } from '../../data/scene';
import { newBuild, type BuildData, type BuildKind } from '../../data/build';
import { inkVar } from './sketch';
import { EdgeMarkers, edgeTypes } from './edges';
import { TIPOS_DAQUI } from '../../components/TrocaEspaco';
import { higienizar, semRodar } from '../../data/manualHtml';
import { RedeView } from './Rede';
import { Inspector, MapAndZoom, margemLivre, StructurePanel, TopBar, Toolbar, type Tool, type View } from './Chrome';
import { FORA, FantasmaCriar, MenuCriar, naMao, tamDoMenu } from './MenuCriar';
import { QUICK, lugarDoBotao, lugarLigado, type Caixa, type QuickKind } from '../../data/criar';
import { AiPanel, type Turn } from './AiPanel';
import { Cronograma, TrilhaView, orderedPhases } from './views';
import { SearchPalette, ShareDialog } from './dialogs';
import { desktop, storeFile } from '../../platform';
import { useRec } from '../../components/Recorder';
import { applyDraft, handles, isDraft, layoutMap, type AiMap } from '../../ai/map';
import { pdfPageCount } from './pdf';
import { live as aiLive } from '../../ai/live';
import { ramos, temasDe } from '../../data/ramos';
import { useChatUI } from '../../components/ChatDock';
import { FocusPanel, type Annotation, type Rect } from './FocusPanel';
import { LiveScreen } from './LiveScreen';
import { ConfigPop, CtxMenu, kindLabel, nodeTitle, type CtxAction } from './CardMenu';
import { useDedoParado } from './dedoParado';
import { PainelComentarios } from '../../components/agentes/PainelComentarios';
import { MarcasComentarios } from '../../components/agentes/MarcasComentarios';
import { EsqueletoQuadro, useDadosProntos } from '../../components/agentes/Esqueleto';
import { useComentariosUI } from '../../data/comentariosStore';
import { canGoLive, imageToWeb, newTab, useLiveView } from './web';
import { abrirLink, useNavDentro } from '../../components/NavDentro';
/** Testes que contam elementos fora da tela ligam isto (localStorage trama-sem-corte = 1). */
const SEM_CORTE = typeof localStorage !== 'undefined' && localStorage.getItem('trama-sem-corte') === '1';

/** Chaves de estilo copiáveis entre elementos e usadas como padrão do próximo desenho. */
const STYLE_KEYS = ['ink', 'color', 'fill', 'strokeWidth', 'strokeStyle', 'rough', 'edges', 'opacity', 'font', 'align', 'size', 'start', 'end'] as const;
const LINE_SHAPES = new Set(['straight', 'curve', 'elbow']);
/** Só as chaves que fazem sentido para o tipo do elemento. */
function stylePatchFor(type: string | undefined, patch: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k === 'lineShape') { if (type === 'line') out.shape = v; continue; }
    if (k === 'shape') { if (type === 'line' ? LINE_SHAPES.has(String(v)) : type === 'shape' && !LINE_SHAPES.has(String(v))) out.shape = v; continue; }
    if ((k === 'start' || k === 'end') && type !== 'line') continue;
    if (k === 'fill' && type !== 'shape') continue;
    if ((k === 'color') && !(type === 'shape' || type === 'note')) continue;
    if (k === 'ink' && type === 'note') continue;
    if ((k === 'edges') && type !== 'shape') continue;
    out[k] = v;
  }
  // Escolheu um tamanho: a letra exata das peças de uma jornada sai de cena.
  if ('size' in out && type === 'shape') Object.assign(out, { letra: undefined, negrito: undefined, cabeca: undefined });
  // Mudou a cor do traço: o campo antigo de cor do texto/rascunho deixa de valer.
  if ('ink' in out && (type === 'text' || type === 'draw')) out.color = undefined;
  return out;
}
/** Estilo padrão aplicado ao criar um elemento. */
function defaultsFor(type: string, d: DrawDefaults): Record<string, unknown> {
  const pick = (keys: string[]) => Object.fromEntries(keys.filter((k) => (d as Record<string, unknown>)[k] !== undefined).map((k) => [k, (d as Record<string, unknown>)[k]]));
  if (type === 'shape') return pick(['ink', 'color', 'fill', 'strokeWidth', 'strokeStyle', 'rough', 'edges', 'opacity', 'font']);
  if (type === 'line') return { ...pick(['ink', 'strokeWidth', 'strokeStyle', 'rough', 'opacity', 'font', 'start', 'end']), ...(d.lineShape ? { shape: d.lineShape } : {}) };
  if (type === 'draw') return pick(['ink', 'strokeWidth', 'strokeStyle', 'opacity']);
  if (type === 'text') return pick(['ink', 'font', 'align', 'opacity']);
  if (type === 'note') return pick(['font', 'align', 'opacity']);
  return {};
}

export default function CanvasRoute() {
  const { id = '', step } = useParams();
  const key = step ? stepBoardKey(id, step) : id;
  const sp = useTrama((s) => s.spaces.find((x) => x.id === id));
  const eu = useTrama((s) => s.me);
  const papel = useMyRole();
  const pronto = useDadosProntos();
  // Dados ainda chegando do disco: o formato do quadro no lugar de "Espaço não encontrado".
  if (!pronto) return <div className="grid-bg canvas-root"><EsqueletoQuadro /></div>;
  if (sp && !podeVer(sp, eu, papel)) return (
    <div className="grid-bg canvas-root reservado-tela">
      <Icon name="lock" className="lg" />
      <b>Este espaço é reservado</b>
      <span className="t2">Só quem cuida dele, o Dono e os Admins podem abrir. Peça acesso a quem administra a equipe.</span>
      <Link className="btn p" to="/">Voltar aos espaços</Link>
    </div>
  );
  return (
    <ReactFlowProvider key={key}>
      <CanvasScreen spaceId={id} stepId={step ?? null} />
    </ReactFlowProvider>
  );
}

type Snapshot = { nodes: TramaNode[]; edges: TramaEdge[] };
const EMPTY_BOARD = { nodes: [] as TramaNode[], edges: [] as TramaEdge[] };
const MATERIAL = new Set(['doc', 'image', 'media', 'link', 'checklist', 'note']);
/** Tipos que já nascem em edição: a pessoa escreve o título na hora (nada de texto de exemplo). */
/** Tamanho comum de um card, para escolher de que lado o menu "Criar aqui" abre. */
const COMUM = { w: 320, h: 130 };
const EDIT_ON_CREATE = new Set<string>(['note', 'text', 'shape', 'step', 'decision', 'card', 'hub', 'group', 'table', 'pin', 'app', 'widget', 'room']);
const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
/** Janelas que tampam o quadro inteiro (card do pipe, novelo, projeto de casa): com uma aberta, tecla nenhuma é do quadro. */
const POR_CIMA = '.ppm-fundo, .nv-fundo, .v3d.cs';

function CanvasScreen({ spaceId, stepId }: { spaceId: string; stepId: string | null }) {
  const space = useTrama((s) => s.spaces.find((x) => x.id === spaceId));
  const boardKey = stepId ? stepBoardKey(spaceId, stepId) : spaceId;
  const board = useTrama((s) => s.boards[boardKey]) ?? EMPTY_BOARD;
  const parentStep = useTrama((s) => (stepId ? s.boards[spaceId]?.nodes.find((n) => n.id === stepId) : undefined));
  const navigate = useNavigate();
  const updateAiLog = useTrama((s) => s.updateAiLog);
  const saveBoard = useTrama((s) => s.saveBoard);
  const renameSpace = useTrama((s) => s.renameSpace);
  const me = useTrama((s) => s.me);

  const [nodes, setNodes, onNodesChange] = useNodesState<TramaNode>(board.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<TramaEdge>(board.edges);
  // Mudanças vindas de fora da tela (IA pelo MCP, restauração de backup): recarrega o quadro.
  const seenRev = useRef(board.rev ?? 0);
  useEffect(() => {
    if ((board.rev ?? 0) === seenRev.current) return;
    seenRev.current = board.rev ?? 0;
    // A mudança veio de fora (IA, MCP): guarda o estado atual para poder desfazer.
    history.current.push(structuredClone({ nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges }));
    // O que a pessoa escolheu continua escolhido: o painel aberto, com o que ela está escrevendo, não fecha porque outra coisa mudou.
    setNodes((l) => manterEscolha(l, board.nodes));
    setEdges((l) => manterEscolha(l, board.edges));
  }, [board, setNodes, setEdges]);
  const [params, setParams] = useSearchParams();
  const view = (params.get('view') as View | null) ?? 'mapa';
  const setView = useCallback((v: View) => setParams((p) => { const n = new URLSearchParams(p); if (v === 'mapa') n.delete('view'); else n.set('view', v); n.delete('node'); return n; }, { replace: true }), [setParams]);
  const [aiOpen, setAiOpen] = useState(false);
  const chatOpen = useChatUI((s) => s.open);
  const pecaJornada = useJornadaUI((s) => !!s.peca), jornadaTexto = useJornadaUI((s) => s.texto?.id ?? null);
  const comentariosUI = useComentariosUI();
  const legacy = useChatUI((s) => s.legacy);
  const legacySeen = useRef(legacy);
  useEffect(() => { if (legacy !== legacySeen.current) { legacySeen.current = legacy; setAiOpen(true); } }, [legacy]);
  const openClaude = useCallback((prompt?: string) => {
    setAiOpen(false);
    if (prompt) useChatUI.getState().ask(prompt); else useChatUI.getState().toggle();
  }, []);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [review, setReview] = useState<{ batch?: string; ids: string[]; i: number } | null>(null);
  const [search, setSearch] = useState(false);
  const [share, setShare] = useState(false);
  const [present, setPresent] = useState<number | null>(null);
  /** Papel Leitor: vê o quadro, sem editar. */
  const readOnly = !canEdit(useMyRole());
  const attachTo = useRef<string | null>(null);
  const rf = useReactFlow<TramaNode, TramaEdge>();
  const reduce = useReducedMotion();

  const [tool, setToolRaw] = useState<Tool>('v');
  const [toolLock, setToolLock] = useState(false);
  const setTool = useCallback((t: Tool) => { setToolRaw(t); setMenu(null); }, []);
  /** Depois de criar algo: volta para a seleção, a não ser que a ferramenta esteja travada. */
  const doneTool = useCallback(() => { if (!toolLockRef.current) setToolRaw('v'); }, []);
  const toolLockRef = useRef(false);
  toolLockRef.current = toolLock;
  const settings = useTrama((s) => s.settings);
  const setSettings = useTrama((s) => s.setSettings);
  const drawDefaults = useMemo(() => settings.draw ?? {}, [settings.draw]);
  const grid = !!settings.grid;
  const objSnap = settings.objSnap !== false;
  const [zen, setZen] = useState(false);
  const [libOpen, setLibOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [view3d, setView3d] = useState(false);
  const [studio, setStudio] = useState<{ id: string; tab: 'projeto' | 'orcamento' } | null>(null);
  useEffect(() => {
    const open = (e: Event) => { const d = (e as CustomEvent<{ id: string; tab?: 'projeto' | 'orcamento' }>).detail; if (d?.id) setStudio({ id: d.id, tab: d.tab ?? 'projeto' }); };
    window.addEventListener('trama:build', open);
    return () => window.removeEventListener('trama:build', open);
  }, []);
  const [casaAberta, setCasaAberta] = useState<{ id: string; aba: AbaCasa } | null>(null);
  useEffect(() => {
    const open = (e: Event) => { const d = (e as CustomEvent<{ id: string; aba?: AbaCasa }>).detail; if (d?.id) { setCasaAberta({ id: d.id, aba: d.aba ?? 'planta' }); setToast(null); } };
    window.addEventListener('trama:casa', open);
    return () => window.removeEventListener('trama:casa', open);
  }, []);
  const [crmId, setCrmId] = useState<string | null>(null);
  useEffect(() => {
    const open = (e: Event) => { const d = (e as CustomEvent<{ id: string }>).detail; if (d?.id) setCrmId(d.id); };
    window.addEventListener('trama:crm', open);
    return () => window.removeEventListener('trama:crm', open);
  }, []);
  const [cenaId, setCenaId] = useState<string | null>(null);
  useEffect(() => {
    const open = (e: Event) => { const d = (e as CustomEvent<{ id: string }>).detail; if (d?.id) setCenaId(d.id); };
    window.addEventListener('trama:cena', open);
    return () => window.removeEventListener('trama:cena', open);
  }, []);
  useEffect(() => {
    const open3d = () => setView3d(true);
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector(POR_CIMA)) return;
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.code === 'Digit3') { e.preventDefault(); setView3d(true); }
    };
    window.addEventListener('trama:view3d', open3d);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('trama:view3d', open3d); window.removeEventListener('keydown', key); };
  }, []);
  const [keysOpen, setKeysOpen] = useState(false);
  const [guides, setGuides] = useState<Guides | null>(null);
  const [styleClip, setStyleClip] = useState<Record<string, unknown> | null>(null);
  const [lineDraft, setLineDraft] = useState<{ a: { x: number; y: number }; b: { x: number; y: number } } | null>(null);
  const [laser, setLaser] = useState<{ x: number; y: number; t: number }[]>([]);
  const erasing = useRef<Set<string>>(new Set());
  const [shapeKind, setShapeKind] = useState<ShapeKind>('round');
  const [stroke, setStroke] = useState<{ pts: { x: number; y: number }[] } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  /** Menu "Criar aqui" aberto: o ponto do quadro onde o card nasce e, se vem de uma linha, de qual card. `avoid`: entra na fila sem cobrir os irmãos. */
  const [menu, setMenu] = useState<{ flow: { x: number; y: number }; from?: { node: string; handle: string }; avoid?: boolean } | null>(null);
  /** Menu do botão direito (sobre um card ou no vazio) e janela Configurar. */
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; id: string | null } | null>(null);
  const dedoParado = useDedoParado();
  const [cfg, setCfg] = useState<{ id: string; x: number; y: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; undo: boolean } | null>(null);
  const [focus, setFocus] = useState<{ id: string; stepId: string | null; from: Rect; prevViewport: Viewport; closing: boolean } | null>(null);
  const setHovered = useCanvasUI((s) => s.setHovered);
  const hovered = useCanvasUI((s) => s.hovered);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const zoomedOut = useViewportStore((s) => s.transform[2] < 0.4);
  // Visão de longe (só fases) apenas em quadros com fases; sem elas, os elementos continuam visíveis.
  const hasPhases = useMemo(() => nodes.some((n) => n.type === 'phase'), [nodes]);
  const far = zoomedOut && hasPhases;
  const rootRef = useRef<HTMLDivElement>(null);
  /** Deslocamento de cada fase com rolagem (da tela): converte a posição mostrada na real ao arrastar. */
  const rolagemRef = useRef<Record<string, number>>({});
  const infoRolagemRef = useRef<Record<string, InfoRolagem>>({});
  const rodaAcum = useRef(0);
  const rodaUltima = useRef(0);
  /** Roda do mouse sobre uma fase com rolagem (ou sobre um card dela): rola a coluna, não o quadro. */
  const rodaNaFase = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) return; // Ctrl + roda continua sendo zoom
    const el = (e.target as Element).closest?.('.react-flow__node-pipecard, .react-flow__node-pipe');
    if (!el) return;
    const nid = el.getAttribute('data-id') ?? '';
    const fase = el.classList.contains('react-flow__node-pipe') ? nid : live.current.nodes.find((n) => n.id === nid)?.parentId;
    const info = fase ? infoRolagemRef.current[fase] : undefined;
    if (!fase || !info) return;
    if ((e.target as Element).closest('.nowheel, textarea, .pipe-opcoes')) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // de lado: move o quadro
    // no fim, o quadro só segue num gesto novo: o mesmo giro que rolou a fase não empurra o quadro (QA 0.40.1)
    const agoraRoda = performance.now(), seguido = agoraRoda - rodaUltima.current < 450;
    if ((e.deltaY < 0 && info.desloc <= 0) || (e.deltaY > 0 && info.desloc >= info.max)) { if (seguido) { rodaUltima.current = agoraRoda; e.stopPropagation(); } return; }
    rodaUltima.current = agoraRoda;
    if (live.current.nodes.some((n) => n.dragging)) { e.stopPropagation(); return; } // arrastando: não rola
    e.stopPropagation();
    // roda de mouse: cada "clique" da roda rola um card (até um toque curto); trackpad soma de 40 em 40 px
    let passos: number;
    if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50) { passos = Math.sign(e.deltaY); rodaAcum.current = 0; }
    else {
      rodaAcum.current += e.deltaY;
      if (Math.abs(rodaAcum.current) < 40) return;
      passos = Math.trunc(rodaAcum.current / 40);
      rodaAcum.current -= passos * 40;
    }
    useRolagemFases.getState().ir(fase, prender(info.desloc + passos * PASSO, info.max));
  }, []);
  // Última etapa selecionada: clicar num material muda a seleção, mas o conteúdo deve abrir "a partir" da etapa.
  const lastStep = useRef<string | null>(null);
  useOnSelectionChange<TramaNode, TramaEdge>({ onChange: ({ nodes: sel }) => {
    if (sel.length === 1 && sel[0].type === 'step') lastStep.current = sel[0].id;
    else if (sel.length === 0) lastStep.current = null;
  } });

  /* ---------- Histórico (Desfazer) e salvamento ---------- */
  const history = useRef<Snapshot[]>([]);
  const future = useRef<Snapshot[]>([]);
  const live = useRef<Snapshot>({ nodes, edges });
  live.current = { nodes, edges };
  const checkpoint = useCallback(() => {
    history.current.push(structuredClone({ nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges }));
    if (history.current.length > 80) history.current.shift();
    future.current = [];
  }, []);
  // Abrir o estúdio 3D cria um ponto de desfazer (as mudanças dentro dele voltam de uma vez).
  const studioId = studio?.id;
  useEffect(() => { if (studioId) checkpoint(); }, [studioId, checkpoint]);
  // O projeto de casa cria o ponto na primeira mudança: abrir só para olhar não apaga o refazer.
  const casaMexida = useRef(false);
  useEffect(() => { casaMexida.current = false; }, [casaAberta?.id]);
  useEffect(() => { if (cenaId) checkpoint(); }, [cenaId, checkpoint]);
  useEffect(() => { if (crmId) checkpoint(); }, [crmId, checkpoint]);
  const undo = useCallback(() => {
    // Pula pontos de restauração iguais ao que já está na tela (ex.: clique sem arrastar).
    const sig = (x: Snapshot) => JSON.stringify([x.nodes.map((n) => [n.id, Math.round(n.position.x), Math.round(n.position.y), n.parentId, n.data, n.width, n.height]), x.edges.map((e) => [e.id, e.source, e.target, e.data])]);
    const now = sig(live.current);
    let snap = history.current.pop();
    while (snap && sig(snap) === now) snap = history.current.pop();
    if (!snap) return;
    future.current.push(structuredClone({ nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges }));
    // mexendo por dentro de uma jornada, o card continua escolhido: dá para desfazer várias vezes sem clicar de novo
    setNodes(useJornadaUI.getState().dentro ? manterEscolha(live.current.nodes, snap.nodes) : snap.nodes);
    setEdges(snap.edges);
    setToast(null);
  }, [setNodes, setEdges]);
  const redo = useCallback(() => {
    const snap = future.current.pop();
    if (!snap) return;
    history.current.push(structuredClone({ nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges }));
    // mexendo por dentro de uma jornada, o card continua escolhido: dá para desfazer várias vezes sem clicar de novo
    setNodes(useJornadaUI.getState().dentro ? manterEscolha(live.current.nodes, snap.nodes) : snap.nodes);
    setEdges(snap.edges);
  }, [setNodes, setEdges]);

  const toastTimer = useRef<number>(0);
  const say = useCallback((text: string, canUndo = true) => {
    setToast({ text, undo: canUndo });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const aGravar = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!space) return;
    const grava = () => { aGravar.current = null; saveBoard(boardKey, { nodes: nodes.map(stripRuntime), edges, viewport: rf.getViewport() }); }, t = window.setTimeout(grava, 400);
    aGravar.current = grava;
    return () => window.clearTimeout(t);
  }, [nodes, edges, boardKey, saveBoard, rf, space]);
  // Fechou, recarregou ou trocou de aba antes desse instante: grava já. Sem nada esperando, não escreve por cima do que outra aba gravou.
  useEffect(() => {
    const sai = () => { if (!aGravar.current) return; aGravar.current(); gravarPendentes(); }, esconde = () => { if (document.visibilityState === 'hidden') sai(); };
    window.addEventListener('pagehide', sai); window.addEventListener('beforeunload', sai); document.addEventListener('visibilitychange', esconde);
    return () => { window.removeEventListener('pagehide', sai); window.removeEventListener('beforeunload', sai); document.removeEventListener('visibilitychange', esconde); };
  }, []);
  // Ao sair da tela, grava na hora o que estiver pendente.
  // A IA (chat e MCP) grava direto no armazenamento: antes, o que está na tela é salvo.
  useEffect(() => {
    aiLive.flush.set(boardKey, () => saveBoard(boardKey, { nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges, viewport: rf.getViewport() }));
    aiLive.ui.spaceId = spaceId;
    aiLive.ui.stepId = stepId ?? null;
    aiLive.center = () => {
      const el = document.querySelector('.react-flow') as HTMLElement | null;
      const r = el?.getBoundingClientRect();
      return rf.screenToFlowPosition(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 });
    };
    return () => {
      aiLive.center = null;
      aiLive.flush.delete(boardKey);
      if (aiLive.ui.spaceId === spaceId) Object.assign(aiLive.ui, { spaceId: null, stepId: null, selected: [] });
    };
  }, [boardKey, spaceId, stepId, saveBoard, rf]);
  useEffect(() => { aiLive.ui.selected = nodes.filter((n) => n.selected).map((n) => n.id); }, [nodes]);
  useEffect(() => () => { if (useTrama.getState().spaces.some((x) => x.id === spaceId)) saveBoard(boardKey, { nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges }); }, [saveBoard, boardKey, spaceId]);

  /* ---------- Criação de elementos ---------- */
  const drawRef = useRef<DrawDefaults>(drawDefaults);
  drawRef.current = drawDefaults;
  const phaseAt = useCallback((p: { x: number; y: number }) => {
    return live.current.nodes.find((n) => {
      if (n.type !== 'phase') return false;
      const d = n.data as PhaseData;
      return p.x >= n.position.x && p.x <= n.position.x + d.w && p.y >= n.position.y && p.y <= n.position.y + d.h;
    });
  }, []);

  const makeNode = useCallback((kind: TramaNode['type'], at: { x: number; y: number }, data?: Record<string, unknown>): TramaNode => {
    const id = uid();
    if (kind === 'phase') {
      const used = new Set(live.current.nodes.filter((n) => n.type === 'phase').map((n) => (n.data as PhaseData).title));
      const title = config.phases.find((p) => !used.has(p)) ?? 'Nova fase';
      return { id, type: 'phase', position: at, data: { title, state: 'next', label: 'SEM DATA', w: 1000, h: 880 }, style: { width: 1000, height: 880 }, dragHandle: '.phase-hd', selectable: false, zIndex: -1 };
    }
    const parent = phaseAt(at);
    const pos = parent ? { x: at.x - parent.position.x, y: at.y - parent.position.y } : at;
    let d: Record<string, unknown> = data ?? {};
    if (kind === 'step') {
      const siblings = live.current.nodes.filter((n) => n.type === 'step' && n.parentId === parent?.id);
      const n = String(siblings.reduce((m, s) => Math.max(m, Number((s.data as StepData).n) || 0), 0) + 1).padStart(2, '0');
      d = { n, title: '', owner: useTrama.getState().me, minutes: 5, status: 'pending', attachments: [], ...d };
    }
    if (kind === 'decision') d = { title: '', ...d };
    // 0.22: card de dev novo herda a pasta do projeto que já está aberta neste quadro (não pede de novo).
    if (kind === 'dev' && !d.root && ['arquivos', 'codigo', 'terminal', 'raiox', 'aovivo', 'sessoes', 'agentes', 'frota'].includes(String(d.kind))) {
      const pasta = (live.current.nodes.find((n) => n.type === 'dev' && !!(n.data as { root?: string }).root)?.data as { root?: string } | undefined)?.root;
      if (pasta && !pasta.startsWith('github:')) d = { ...d, root: pasta, ...(d.kind === 'aovivo' ? { watching: true } : {}) };
    }
    if (kind === 'checklist') d = { title: 'Checklist', items: [], full: true, ...d };
    if (kind === 'note') d = { text: '', ...defaultsFor('note', drawRef.current), ...d };
    if (kind === 'text') d = { text: '', ...defaultsFor('text', drawRef.current), ...d };
    let size: { width: number; height: number } | undefined;
    if (kind === 'note') size = { width: 240, height: 160 };
    if (kind === 'shape') {
      d = { shape: 'round', text: '', color: 'branco', ...defaultsFor('shape', drawRef.current), ...d };
      const sk = d.shape as ShapeKind;
      size = sk === 'diamond' ? { width: 160, height: 120 } : sk === 'ellipse' ? { width: 150, height: 100 } : sk === 'pill' ? { width: 170, height: 60 } : { width: 170, height: 88 };
    }
    if (kind === 'table') d = { title: '', fields: [], color: 'azul', ...d };
    if (kind === 'room') { d = { name: '', floor: 'piso', ...d }; size = size ?? { width: 200, height: 150 }; }
    if (kind === 'opening') { d = { kind: 'porta', rot: 0, ...d }; size = (d.kind === 'janela' ? { width: 60, height: 12 } : d.kind === 'porta-dupla' ? { width: 80, height: 40 } : { width: 40, height: 40 }); }
    if (kind === 'card') d = { title: '', text: '', icon: 'ideia', tags: [], comments: 0, files: 0, people: [], ...d };
    if (kind === 'hub') { d = { title: '', icon: 'robo', color: 'acento', shape: 'circulo', ...d }; size = { width: 150, height: 170 }; }
    if (kind === 'app') {
      const app = (d.app as string) ?? 'documento';
      d = { app, title: '', content: '', ...d };
      size = app === 'kanban' ? { width: 420, height: 250 } : app === 'planilha' ? { width: 380, height: 230 } : app === 'painel' ? { width: 360, height: 200 } : { width: 340, height: 240 };
    }
    if (kind === 'group') d = { title: '', icon: 'servidor', color: 'azul', rows: [], ...d };
    if (kind === 'pin') d = { label: '', cat: 'luz', on: true, ...d };
    if (kind === 'widget') {
      const wk = (d.kind as string) ?? 'metrica';
      d = { kind: wk, ...WIDGET_EMPTY[wk], ...d };
      size = WIDGET_SIZE[wk] ?? { width: 220, height: 150 };
    }
    if (kind === 'embed') size = { width: 620, height: 440 };
    if (kind === 'canteiro') size = { width: 300, height: 380 };
    if (kind === 'cena') { d = { ...newScene(), ...d }; size = { width: 640, height: 460 }; }
    if (kind === 'jornada') { const j = jornadaNova(Object.keys(d).length ? normJornada({ ...JORNADA_PADRAO, ...d }) : undefined); d = { ...j.data }; size = { width: j.width, height: j.height }; }
    if (kind === 'crm') { d = { ...novoCrm(), ...d }; size = { width: 380, height: 320 }; }
    if (kind === 'novelo') { d = { novelo: useTrama.getState().novelos[0]?.id, ...d }; size = { width: 360, height: 460 }; }
    if (kind === 'mutirao') size = { width: TAM_MUTIRAO.w, height: TAM_MUTIRAO.h };
    if (kind === 'pipe') { d = { ...normPipe({ pipe: 'Novo processo', fase: 'Entrada', ...d, pipeId: (d.pipeId as string) || uid() }) }; return { id, type: 'pipe', position: pos, data: d, width: 300, height: 420, dragHandle: '.pipe-hd', ...(parent ? { parentId: parent.id } : {}) }; }
    if (kind === 'dev') {
      const dk = (d.kind as DevKind) ?? 'tela';
      if (dk === 'passo' && typeof d.stepKey === 'string') { const sk = d.stepKey; delete d.stepKey; d = { ...newStep(sk), ...d, kind: 'passo' }; }
      d = { ...newDev(dk), ...d };
      const sz = dk === 'tela' ? DEVICE_SIZE[(d.device as keyof typeof DEVICE_SIZE) ?? 'celular'] : DEV_SIZE[dk];
      size = { width: sz.w, height: sz.h };
    }
    if (kind === 'casa') { d = { ...novaCasa(), ...d }; size = { ...CASA_SIZE }; }
    if (kind === 'build') { d = { ...newBuild((d.kind as BuildKind) ?? 'estufa'), ...d }; size = { width: 340, height: 330 }; }
    if (kind === 'lanes') {
      d = { title: '', lanes: ['', '', ''], color: 'cinza', ...d };
      return { id, type: 'lanes', position: at, data: d, width: 960, height: 120 + 140 * (d.lanes as string[]).length, zIndex: -1, dragHandle: '.lanes-hd' };
    }
    return { id, type: kind, position: pos, data: d, ...(size ?? {}), ...(parent ? { parentId: parent.id } : {}) };
  }, [phaseAt]);

  const addNodes = useCallback((list: TramaNode[], newEdges: TramaEdge[] = [], select = true) => {
    checkpoint();
    setNodes((ns) => [...ns.map((n) => (select ? { ...n, selected: false } : n)), ...list.map((n, i) => ({ ...n, selected: select && i === list.length - 1 }))]);
    if (newEdges.length) setEdges((es) => [...es, ...newEdges]);
  }, [checkpoint, setNodes, setEdges]);

  const update = useCallback((id: string, patch: Record<string, unknown>) => {
    checkpoint();
    // quem mexeu por último e quando: fica no próprio elemento (aparece na barra dele)
    const ed = { por: useTrama.getState().me, em: Date.now() };
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch, ed } } : n)));
  }, [checkpoint, setNodes]);

  /* ---------- Pipes: mover card, card novo, próxima fase, processo do card, nome, cor e propriedades ---------- */
  const [cardAberto, setCardAberto] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => setCardAberto((e as CustomEvent<{ id: string }>).detail.id);
    window.addEventListener('trama:pipecard', on);
    return () => window.removeEventListener('trama:pipecard', on);
  }, []);
  // regras da fase, tabela do pipe e importação: janelas grandes por cima do quadro
  const [janela, setJanela] = useState<JanelaPipe | null>(null);
  useEffect(() => {
    const on = (e: Event) => setJanela((e as CustomEvent<JanelaPipe>).detail);
    window.addEventListener('trama:pipejanela', on);
    return () => window.removeEventListener('trama:pipejanela', on);
  }, []);
  useEffect(() => { if (janela && janela.k !== 'importar' && !nodes.some((n) => n.id === janela.id)) setJanela(null); }, [janela, nodes]);
  // card apagado ou desfeito com o pop-up (ou o projeto de casa) aberto: fecha de vez, não volta sozinho num refazer
  useEffect(() => {
    if (cardAberto && !nodes.some((n) => n.id === cardAberto)) setCardAberto(null);
    if (casaAberta && !nodes.some((n) => n.id === casaAberta.id)) setCasaAberta(null);
  }, [cardAberto, casaAberta, nodes]);
  /** A fase cresce para caber os cards (nunca encolhe sozinha). */
  /** Faltam campos para entrar: avisa o que falta e abre o card para preencher. */
  const bloqueado = (b: { card: string; titulo: string; fase: string; faltam: string[] }) => {
    say(`Para entrar em ${b.fase}, "${b.titulo}" precisa de: ${b.faltam.join(', ')}`, false);
    setCardAberto(b.card);
  };
  const pipeOp = useCallback((op: PipeOp) => {
    const ns = live.current.nodes, es = live.current.edges;
    const st = useTrama.getState();
    const por = st.people[st.me]?.name;
    const agora = Date.now();
    const caixa = (n: TramaNode) => ({ x: n.position.x, y: n.position.y, w: n.width ?? n.measured?.width ?? CARD_W, h: n.height ?? n.measured?.height ?? CARD_H });
    if (op.k === 'mover') {
      const r = calcMover(ns, es, op.card, op.para, op.onde, agora, por);
      if (!r) return;
      if (r.bloqueio) { bloqueado(r.bloqueio); return; }
      checkpoint();
      setNodes(r.lista);
      say(r.msg);
      darAvisos(r.avisos);
      return;
    }
    if (op.k === 'processo') {
      const card = ns.find((n) => n.id === op.card);
      const fase = card?.parentId ? ns.find((n) => n.id === card.parentId) : undefined;
      if (!card || !fase) return;
      const cd = normCard(card.data as Rec0, agora);
      if (cd.sub) return;
      const fd = normPipe(fase.data as Rec0);
      const r = processoDoCard(card.id, cd, { id: fase.id, ...caixa(fase) }, CORES_PIPE.find((c) => c !== (fd.cor ?? 'azul') && c !== 'tinta' && c !== 'cinza')!, agora);
      const ids = new Map<string, string>();
      const fases = r.fases.map((f) => { const id = uid(); ids.set(f.id, id); return { ...f, id, dragHandle: '.pipe-hd', ...(fase.parentId ? { parentId: fase.parentId } : {}) } as unknown as TramaNode; });
      const cards = r.cards.map((c) => ({ ...c, id: uid(), parentId: ids.get(c.parentId)! }) as unknown as TramaNode);
      const edges = r.edges.map((e, i) => ({ ...e, id: uid(), source: ids.get(e.source) ?? e.source, target: ids.get(e.target) ?? e.target, sourceHandle: i === 0 ? 'b' : 'r', targetHandle: i === 0 ? 't' : 'l' })) as TramaEdge[];
      checkpoint();
      setNodes((cur) => [...cur.map((n) => (n.id === card.id ? { ...n, data: { ...cd, sub: r.pipeId } as unknown as TramaNode['data'] } : { ...n, selected: false })), ...fases, ...cards]);
      setEdges((cur) => [...cur, ...edges]);
      say(`"${cd.title}" ganhou um fluxo próprio, logo abaixo`);
      return;
    }
    if (op.k === 'importar') { importarPipe(op.nome, op.imp, op.em); return; }
    const fase = ns.find((n) => n.id === op.fase);
    if (!fase || fase.type !== 'pipe') return;
    const fd = normPipe(fase.data as Rec0);
    if (op.k === 'novo') {
      const irmaos = ns.filter((n) => n.type === 'pipecard' && n.parentId === fase.id);
      const id = uid();
      // card criado direto na fase também passa pelas regras de entrada (sem "exigir": ele nasce ali)
      const rr = aplicarRegras(fd, 'entrar', novoCard(op.titulo ?? 'Novo card', agora), agora);
      darAvisos(rr.avisos.map((a) => ({ a, titulo: rr.card.title, onde: `${fd.pipe} · ${fd.fase}` })));
      const novo: TramaNode = { id, type: 'pipecard', parentId: fase.id, position: lugarLivre(irmaos.map(caixa), fase.width ?? fase.measured?.width ?? 300), width: CARD_W, height: CARD_H, selected: true, data: rr.card as unknown as TramaNode['data'] };
      checkpoint();
      setNodes((cur) => { const lista = [...cur.map((n) => ({ ...n, selected: false })), novo]; return lista.map((n) => (n.id === fase.id ? cabe(n, lista.filter((c) => c.parentId === fase.id)) : n)); });
      setCardAberto(id);
      // fase com rolagem: mostra o card novo
      const { position: pos } = novo;
      const filhos = [...irmaos, novo];
      useRolagemFases.getState().ir(fase.id, deslocParaVer(pos.y, useRolagemFases.getState().desloc[fase.id] ?? 0, deslocMax(filhos)));
      return;
    }
    if (op.k === 'fase') {
      const w = fase.width ?? fase.measured?.width ?? 300, h = fase.height ?? fase.measured?.height ?? 380;
      const novo: TramaNode = { id: uid(), type: 'pipe', dragHandle: '.pipe-hd', position: { x: fase.position.x + w + 120, y: fase.position.y }, width: w, height: h, data: { pipe: fd.pipe, pipeId: fd.pipeId, fase: 'Nova fase', ...(fd.cor ? { cor: fd.cor } : {}), ...(fd.estilo ? { estilo: fd.estilo } : {}), props: fd.props } as unknown as TramaNode['data'], ...(fase.parentId ? { parentId: fase.parentId } : {}) };
      addNodes([novo], [{ id: uid(), source: fase.id, target: novo.id, sourceHandle: 'r', targetHandle: 'l' } as TramaEdge]);
      return;
    }
    checkpoint();
    setNodes((cur) => cur.map((n) => (n.type === 'pipe' && (n.data as PipeData).pipeId === fd.pipeId
      ? { ...n, data: { ...n.data, ...(op.k === 'pipe' ? { ...(op.nome ? { pipe: op.nome } : {}), ...(op.cor ? { cor: op.cor } : {}), ...(op.estilo !== undefined ? { estilo: op.estilo || undefined } : {}) } : { props: op.props }) } }
      : n)));
  }, [checkpoint, setNodes, setEdges, addNodes, say]);

  /** Editar processo: nome, fases, ordem e ligações, de uma vez (um ponto de Desfazer). */
  const editarProcesso = (pipeId: string, proc: ProcRasc, ligs: LigPipe[]): string | null => {
    const r = editarPipe(live.current.nodes as never, live.current.edges as never, pipeId, proc, ligs, uid);
    if ('erro' in r) return r.erro;
    checkpoint();
    setNodes(r.nodes as unknown as TramaNode[]);
    setEdges(r.edges as unknown as TramaEdge[]);
    say(`Processo "${proc.nome}" atualizado`);
    return null;
  };

  /** Importação: fases lado a lado ligadas por setas e os cards em coluna; ou juntando num pipe que já está no quadro
   *  (fases de mesmo nome recebem os cards, as que faltam entram depois da última). Um desfazer só. */
  const importarPipe = (nome: string, imp0: PipeImportado, em?: string) => {
    const ns = live.current.nodes, es = live.current.edges;
    const W = 300, PASSO = 420;
    const altura = (n: number) => Math.max(400, TOPO + n * (CARD_H + GAP) + 64);
    const base = em ? ns.find((n) => n.id === em && n.type === 'pipe') : undefined;
    // A trava é para pipe novo. Num pipe que já existe, importar é editar.
    if (!base && !liberado('pipes')) return;
    const fb = base ? normPipe(base.data as Rec0) : undefined;
    const { props, cards } = fb ? juntarNoPipe(fb.props ?? [], imp0) : { props: imp0.props, cards: imp0.cards };
    const pipeId = fb?.pipeId ?? uid();
    const cor = fb?.cor ?? CORES_PIPE[(ns.filter((n) => n.type === 'pipe').length + 2) % CORES_PIPE.length];
    const existentes = fb ? fasesDoPipe(ns, es, pipeId) as TramaNode[] : [];
    const novasFases: TramaNode[] = [], novasSetas: TramaEdge[] = [];
    // onde começa: à direita da última fase do pipe, ou no meio da tela
    const ult = existentes[existentes.length - 1];
    const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    // pipe novo: abaixo de tudo o que já está no quadro (nunca por cima), alinhado à esquerda do conteúdo
    const soltos = ns.filter((n) => !n.parentId);
    const fundo = soltos.length ? Math.max(...soltos.map((n) => n.position.y + (n.height ?? n.measured?.height ?? 200))) : undefined;
    const esq = soltos.length ? Math.min(...soltos.map((n) => n.position.x)) : undefined;
    let x = ult ? ult.position.x + (ult.width ?? ult.measured?.width ?? W) + 120 : esq ?? Math.round(c.x - (Math.min(imp0.fases.length, 3) * PASSO) / 2);
    const y = ult ? ult.position.y : fundo != null ? Math.round(fundo + 200) : Math.round(c.y - 200);
    let anterior = ult?.id;
    const idDaFase = imp0.fases.map((f) => {
      const ja = existentes.find((n) => normPipe(n.data as Rec0).fase.toLowerCase() === f.nome.toLowerCase());
      if (ja) return ja.id;
      // arquivo sem coluna de fase, juntando num pipe: tudo entra na fase de onde se importou
      if (base && imp0.semFase) return base.id;
      const id = uid();
      const n = cards.filter((k) => imp0.fases[k.fase] === f).length;
      novasFases.push({ id, type: 'pipe', dragHandle: '.pipe-hd', position: { x, y }, width: W, height: altura(n),
        data: { pipe: fb?.pipe ?? nome, pipeId, fase: f.nome, cor, ...(f.final ? { final: true } : {}), props } as unknown as TramaNode['data'], ...(ult?.parentId ? { parentId: ult.parentId } : {}) });
      if (anterior) novasSetas.push({ id: uid(), source: anterior, target: id, sourceHandle: 'r', targetHandle: 'l' } as TramaEdge);
      anterior = id; x += PASSO;
      return id;
    });
    let lista: TramaNode[] = [...ns.map((n) => ({ ...n, selected: false })), ...novasFases].map((n) => (n.type === 'pipe' && (n.data as PipeData).pipeId === pipeId ? { ...n, data: { ...(n.data as object), props } as TramaNode['data'] } : n));
    const novosCards: TramaNode[] = [];
    for (const k of cards) {
      const faseId = idDaFase[k.fase];
      const f = lista.find((n) => n.id === faseId)!;
      const irmaos = [...lista, ...novosCards].filter((n) => n.type === 'pipecard' && n.parentId === faseId);
      const pos = lugarLivre(irmaos.map((n) => ({ x: n.position.x, y: n.position.y, w: n.width ?? n.measured?.width ?? CARD_W, h: n.height ?? n.measured?.height ?? CARD_H })), f.width ?? f.measured?.width ?? W);
      novosCards.push({ id: uid(), type: 'pipecard', parentId: faseId, position: pos, width: CARD_W, height: CARD_H, data: k.card as unknown as TramaNode['data'] });
    }
    lista = [...lista, ...novosCards];
    const tocadas = new Set(idDaFase);
    lista = lista.map((n) => (tocadas.has(n.id) ? cabe(n, lista.filter((k) => k.parentId === n.id)) : n));
    checkpoint();
    setNodes(lista);
    if (novasSetas.length) setEdges((cur) => [...cur, ...novasSetas]);
    say(`${cards.length} ${cards.length === 1 ? 'card importado' : 'cards importados'} em ${new Set(idDaFase).size} ${new Set(idDaFase).size === 1 ? 'fase' : 'fases'}${imp0.cortados ? ` (${imp0.cortados} ficaram de fora: até ${LIMITE_CARDS} por vez)` : ''}`);
    window.setTimeout(() => rf.fitView({ nodes: [...new Set(idDaFase)].map((id) => ({ id })), padding: 0.15, duration: 500, maxZoom: 1 }), 60);
  };

  /** Card solto sobre outra fase do mesmo pipe: muda de fase ali mesmo. Solto fora, ou sobre outro pipe:
   *  volta para dentro da fase dele. Vários cards soltos juntos andam numa passada só (um desfazer só,
   *  o do começo do arraste). */
  const pipeSoltou = useCallback((soltos: TramaNode[], segurado?: TramaNode) => {
    const st = useTrama.getState();
    const por = st.people[st.me]?.name;
    const agora = Date.now();
    let ns = live.current.nodes;
    const es = live.current.edges;
    const msgs: string[] = [];
    let mudou = false, outroPipe = false;
    let bloqueio: { card: string; titulo: string; fase: string; faltam: string[] } | undefined;
    const avisos: { a: RegraAviso; titulo: string; onde: string }[] = [];
    // a fase sob o card que a pessoa segura vale para todos os cards arrastados juntos
    const faseSob = (id: string) => {
      const it = rf.getInternalNode(id);
      if (!it) return undefined;
      const cx = it.internals.positionAbsolute.x + (it.measured.width ?? CARD_W) / 2, cy = it.internals.positionAbsolute.y + (it.measured.height ?? CARD_H) / 2;
      return ns.filter((f) => f.type === 'pipe').map((f) => ({ f, i: rf.getInternalNode(f.id) })).filter(({ i }) => i && cx >= i.internals.positionAbsolute.x && cx <= i.internals.positionAbsolute.x + (i.measured.width ?? 0) && cy >= i.internals.positionAbsolute.y && cy <= i.internals.positionAbsolute.y + (i.measured.height ?? 0))
        .sort((a, b) => (a.i!.measured.width ?? 0) * (a.i!.measured.height ?? 0) - (b.i!.measured.width ?? 0) * (b.i!.measured.height ?? 0))[0];
    };
    const varios = soltos.filter((x) => x.type === 'pipecard').length > 1;
    const sobSegurado = varios && segurado?.type === 'pipecard' ? faseSob(segurado.id) : undefined;
    // o card segurado vai primeiro (no lugar exato); os outros procuram lugar livre em volta dele
    for (const n0 of [...soltos].sort((a, b) => (b.id === segurado?.id ? 1 : 0) - (a.id === segurado?.id ? 1 : 0))) {
      if (n0.type !== 'pipecard') continue;
      const n = ns.find((x) => x.id === n0.id);
      const it = rf.getInternalNode(n0.id);
      if (!n || !it) continue;
      const w = it.measured.width ?? CARD_W, h = it.measured.height ?? CARD_H;
      const ax = it.internals.positionAbsolute.x, ay = it.internals.positionAbsolute.y;
      const sob = sobSegurado ?? faseSob(n0.id);
      const exato = !sobSegurado || n0.id === segurado?.id; // os outros cards do grupo vão para o primeiro lugar livre
      const pai = n.parentId ? ns.find((x) => x.id === n.parentId && x.type === 'pipe') : undefined;
      const mesmoPipe = !pai || !sob || (pai.data as PipeData).pipeId === (sob.f.data as PipeData).pipeId;
      if (sob && sob.f.id !== n.parentId && mesmoPipe) {
        const pa = sob.i!.internals.positionAbsolute;
        const r = calcMover(ns, es, n.id, sob.f.id, exato ? { x: Math.max(12, Math.min((sob.i!.measured.width ?? 300) - w - 12, Math.round(ax - pa.x))), y: Math.max(TOPO - 8, Math.round(ay - pa.y)) + (rolagemRef.current[sob.f.id] ?? 0) } : undefined, agora, por);
        if (r?.bloqueio) bloqueio = r.bloqueio;
        else if (r) { ns = r.lista; msgs.push(r.msg); avisos.push(...r.avisos); mudou = true; continue; }
      }
      if (sob && !mesmoPipe) outroPipe = true;
      // continua na fase dele: volta para dentro dela (sem ficar meio para fora) e a fase cresce se precisar
      const pi = pai ? rf.getInternalNode(pai.id) : undefined;
      if (!pai || !pi) continue;
      const pw = pi.measured.width ?? 300;
      const x = Math.max(12, Math.min(pw - w - 12, Math.round(n.position.x))), y = Math.max(TOPO - 8, Math.round(n.position.y));
      if (x === n.position.x && y === n.position.y && y + h + 72 <= (pai.height ?? pi.measured.height ?? 0)) continue;
      ns = ns.map((c) => (c.id === n.id ? { ...c, position: { x, y } } : c));
      ns = ns.map((c) => (c.id === pai.id ? cabe(c, ns.filter((k) => k.parentId === c.id)) : c));
      mudou = true;
    }
    if (mudou) setNodes(ns);
    darAvisos(avisos);
    if (bloqueio && !msgs.length) bloqueado(bloqueio);
    else if (bloqueio) say(`${msgs.length === 1 ? msgs[0] : `${msgs.length} cards mudaram de fase`}. "${bloqueio.titulo}" ficou: faltam ${bloqueio.faltam.join(', ')}`);
    else if (outroPipe) say('Este card é de outro pipe. Para ele seguir para lá, ligue as fases por seta: nasce um card no outro pipe.');
    else if (msgs.length === 1) say(msgs[0]);
    else if (msgs.length > 1) say(`${msgs.length} cards mudaram de fase`);
  }, [rf, setNodes, say]);

  /* ---------- Abrir conteúdo (câmera 380ms + expansão 520ms) ---------- */
  /** Tela ao vivo: abre o sistema real; um print do navegador vira tela ao vivo (o print fica de miniatura). */
  const goLive = useCallback((id: string) => {
    const n = live.current.nodes.find((x) => x.id === id);
    if (!n) return false;
    if (canGoLive(n)) {
      checkpoint();
      setNodes((ns) => ns.map((x) => (x.id === id ? { ...imageToWeb(x), selected: x.selected } : x)));
    } else if (n.type !== 'web') return false;
    setMenu(null);
    useLiveView.getState().show(id, (n.data as { active?: number }).active ?? 0);
    return true;
  }, [checkpoint, setNodes]);
  const newLive = useCallback(() => {
    const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    const n = makeNode('web', { x: c.x - 220, y: c.y - 160 }, { title: 'Tela ao vivo', tabs: [newTab('', 'Nova aba')], active: 0 });
    addNodes([{ ...n, width: 440 }]);
    window.setTimeout(() => useLiveView.getState().show(n.id, 0), 30);
  }, [rf, makeNode, addNodes]);
  // Navegador dentro do trama: "No quadro" vira uma Tela ao vivo com a página que estava aberta.
  useEffect(() => {
    useNavDentro.setState({ temQuadro: true });
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ url: string; titulo?: string }>).detail;
      if (!d?.url || !/^https?:\/\//i.test(d.url)) return;
      const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
      const n = makeNode('web', { x: c.x - 220, y: c.y - 160 }, { title: (d.titulo || 'Tela ao vivo').slice(0, 60), tabs: [newTab(d.url, (d.titulo || '').slice(0, 60))], active: 0 });
      addNodes([{ ...n, width: 440 }]);
    };
    window.addEventListener('trama:link-no-quadro', h);
    return () => { window.removeEventListener('trama:link-no-quadro', h); useNavDentro.setState({ temQuadro: false }); };
  }, [rf, makeNode, addNodes]);
  /** Arquivo conectado (Google, Microsoft, Notion…) no centro da tela, já pedindo o arquivo. */
  const newEmbed = useCallback((service?: string, url?: string) => {
    const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    const n = makeNode('embed', { x: c.x - 310, y: c.y - 220 }, service ? { service, url } : {});
    addNodes([n]);
    say(url ? 'Arquivo conectado' : 'Escolha o arquivo para conectar');
  }, [rf, makeNode, addNodes, say]);
  const newEmbedRef = useRef(newEmbed);
  newEmbedRef.current = newEmbed;
  const newLiveRef = useRef(newLive);
  newLiveRef.current = newLive;
  useEffect(() => () => useLiveView.getState().hide(), []);
  const liveOpen = useLiveView((s) => s.open);

  const open = useCallback(async (id: string, stepId?: string | null) => {
    if (goLive(id)) return;
    const internal = rf.getInternalNode(id);
    if (!internal) return;
    const prevViewport = rf.getViewport();
    const w = internal.measured.width ?? 280;
    const h = internal.measured.height ?? 120;
    const { x, y } = internal.internals.positionAbsolute;
    const zoom = Math.max(prevViewport.zoom, 1);
    await rf.setCenter(x + w / 2, y + h / 2, { zoom, duration: reduce ? 0 : 380 });
    const tl = rf.flowToScreenPosition({ x, y });
    // Etapa de origem: a selecionada, se ela usa este material; senão a primeira etapa que usa.
    const users = live.current.nodes.filter((n) => n.type === 'step' && (n.data as StepData).attachments.some((a) => a.ref === id));
    const sel = users.find((u) => u.id === lastStep.current);
    const step = stepId !== undefined ? stepId : (sel ? sel.id : users[0]?.id ?? null);
    setMenu(null);
    setFocus({ id, stepId: step, from: { x: tl.x, y: tl.y, w: w * zoom, h: h * zoom }, prevViewport, closing: false });
  }, [rf, reduce, goLive]);

  const close = useCallback(() => {
    setFocus((f) => (f ? { ...f, closing: true } : f));
    window.setTimeout(() => {
      setFocus((f) => {
        if (f) rf.setViewport(f.prevViewport, { duration: reduce ? 0 : 380 });
        return null;
      });
    }, reduce ? 120 : 380);
  }, [rf, reduce]);

  /* ---------- Conexões ---------- */
  const onConnect = useCallback((c: Connection) => {
    if (c.source === c.target) return;
    checkpoint();
    setEdges((es) => [...es, { id: uid(), source: c.source, target: c.target, sourceHandle: c.sourceHandle, targetHandle: c.targetHandle, type: 'flow', data: {} }]);
  }, [checkpoint, setEdges]);

  /* 0.21: com o Conector ativo, arrastar do corpo de um card até outro cria a seta
     (antes só as bolinhas da borda ligavam, e arrastar do meio movia o card). */
  const [fio, setFio] = useState<{ de: string; x1: number; y1: number; x2: number; y2: number } | null>(null);
  const noEm = (el: Element | null) => (el?.closest('.react-flow__node') as HTMLElement | null)?.dataset.id ?? null;
  const fioDown = (e: React.PointerEvent) => {
    if (tool !== 'c' || readOnly || e.button !== 0) return;
    const t = e.target as Element;
    if (t.closest('.react-flow__handle')) return;
    const de = noEm(t);
    if (!de) return;
    e.stopPropagation();
    e.preventDefault();
    setFio({ de, x1: e.clientX, y1: e.clientY, x2: e.clientX, y2: e.clientY });
  };
  useEffect(() => {
    if (!fio) return;
    const de = fio.de;
    const move = (e: PointerEvent) => setFio((f) => (f ? { ...f, x2: e.clientX, y2: e.clientY } : f));
    const up = (e: PointerEvent) => {
      setFio(null);
      const para = noEm(document.elementFromPoint(e.clientX, e.clientY));
      if (!para || para === de || live.current.nodes.find((n) => n.id === para)?.type === 'phase') return;
      const caixa = (id: string) => {
        const n = rf.getInternalNode(id);
        if (!n) return null;
        return { x: n.internals.positionAbsolute.x, y: n.internals.positionAbsolute.y, w: n.measured?.width ?? 200, h: n.measured?.height ?? 100 };
      };
      const a = caixa(de), b = caixa(para);
      if (!a || !b) return;
      const [sh, th] = handles(a, b);
      onConnect({ source: de, target: para, sourceHandle: sh, targetHandle: th });
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setFio(null); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('keydown', esc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fio?.de]);

  const colou = useRef({ x: -1, y: -1, n: 0 });
  const onConnectEnd: OnConnectEnd = useCallback((event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
    if (state.isValid || !state.fromNode || !state.fromHandle) return;
    const pt = 'changedTouches' in event ? event.changedTouches[0] : event;
    // 0.21: soltar em cima de um card (fora da bolinha) liga nele, em vez de abrir o menu de criar.
    const alvo = noEm(document.elementFromPoint(pt.clientX, pt.clientY));
    if (alvo && alvo !== state.fromNode.id && live.current.nodes.find((n) => n.id === alvo)?.type !== 'phase') {
      const cx = (id: string) => { const n = rf.getInternalNode(id); return n ? { x: n.internals.positionAbsolute.x, y: n.internals.positionAbsolute.y, w: n.measured?.width ?? 200, h: n.measured?.height ?? 100 } : null; };
      const a = cx(state.fromNode.id), b = cx(alvo);
      if (a && b) { onConnect({ source: state.fromNode.id, target: alvo, sourceHandle: state.fromHandle.id ?? 'r', targetHandle: handles(a, b)[1] }); return; }
    }
    const flow = rf.screenToFlowPosition({ x: pt.clientX, y: pt.clientY });
    setMenu({ flow, from: { node: state.fromNode.id, handle: state.fromHandle.id ?? 'r' } });
  }, [rf, onConnect]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Os cards que ocupam lugar no quadro: quem nasce não pode cobrir nenhum. */
  const ocupados = useCallback((): Caixa[] => live.current.nodes.filter((n) => !n.hidden && n.type !== 'phase' && n.type !== 'lanes' && n.type !== 'room').map((n) => {
    const a = rf.getInternalNode(n.id)?.internals.positionAbsolute ?? n.position;
    return { x: a.x, y: a.y, w: n.measured?.width ?? n.width ?? 200, h: n.measured?.height ?? n.height ?? 100 };
  }), [rf]);
  /** A tela anda o necessário para o card novo aparecer inteiro. */
  const trazer = useCallback((n: TramaNode, spec: { w: number; h: number }) => {
    const box = rootRef.current?.getBoundingClientRect(); if (!box) return;
    const vp = rf.getViewport(), tela = rf.flowToScreenPosition(n.position), w = (n.width ?? spec.w) * vp.zoom, h = (n.height ?? spec.h) * vp.zoom;
    const dx = Math.max(Math.min(0, box.right - 24 - (tela.x + w)), box.left + 24 - tela.x), dy = Math.max(Math.min(0, box.bottom - 96 - (tela.y + h)), box.top + 70 - tela.y);
    if (tela.x < box.left + 24 || tela.y < box.top + 70 || dx < 0 || dy < 0) void rf.setViewport({ x: vp.x + dx, y: vp.y + dy, zoom: vp.zoom }, { duration: reduce ? 0 : 320 });
  }, [rf, reduce]);

  /** Cria um elemento do menu ligado a outro, saindo pelo lado `from.handle`. `solto`: o lugar que a pessoa escolheu arrastando. */
  const createQuick = useCallback((q: QuickKind, from: { node: string; handle: string }, flow: { x: number; y: number }, avoid = false, solto?: { x: number; y: number }) => {
    const spec = QUICK[q];
    if (!spec) return;
    if (!liberado(recursoDoCard(spec.kind, spec.extra?.kind))) { setMenu(null); return; }
    const opposite: Record<string, string> = { r: 'l', l: 'r', t: 'b', b: 't' };
    let h = ['t', 'r', 'b', 'l'].includes(from.handle) ? from.handle : 'r', chega = opposite[h];
    const at = solto ?? lugarLigado(spec, h, flow, avoid ? ocupados() : []);
    const de = rf.getInternalNode(from.node);
    // no lugar escolhido à mão, a linha sai e chega pelos lados que ficaram de frente um para o outro
    if (solto && de) [h, chega] = handles({ ...de.internals.positionAbsolute, w: de.measured?.width ?? 200, h: de.measured?.height ?? 100 }, { ...at, w: spec.w, h: spec.h });
    const n = makeNode(spec.kind, at, spec.extra ? { ...spec.extra } : undefined);
    const srcType = live.current.nodes.find((x) => x.id === from.node)?.type;
    // Do hub saem conexões curvas com pontos nas pontas (como fios de um agente).
    const edata: NonNullable<TramaEdge['data']> = srcType === 'hub' ? { shape: 'curve', dots: true } : {};
    addNodes([n], [{ id: uid(), source: from.node, sourceHandle: h, target: n.id, targetHandle: chega, type: 'flow', data: edata }]);
    setMenu(null);
    if (EDIT_ON_CREATE.has(spec.kind!)) setEditing(n.id);
    say(`Criado e ligado: ${spec.label}`); trazer(n, spec);
  }, [makeNode, addNodes, say, setEditing, rf, ocupados, trazer]);

  /** Cria a escolha do menu. Sem origem, o card nasce solto, com o canto no ponto do clique (ou onde foi largado). */
  const createFromMenu = useCallback((q: QuickKind, solto?: { x: number; y: number }) => {
    if (!menu) return;
    if (menu.from) { createQuick(q, menu.from, menu.flow, !!menu.avoid, solto); return; }
    const spec = QUICK[q];
    if (!liberado(recursoDoCard(spec.kind, spec.extra?.kind))) { setMenu(null); return; }
    const n = makeNode(spec.kind, { ...(solto ?? menu.flow) }, spec.extra ? { ...spec.extra } : undefined);
    addNodes([n]); setMenu(null);
    if (EDIT_ON_CREATE.has(spec.kind!)) setEditing(n.id);
    say(`Criado: ${spec.label}`); trazer(n, spec);
  }, [menu, createQuick, makeNode, addNodes, setEditing, say, trazer]);
  /** Onde o card apontado no menu vai nascer: o contorno no quadro usa a mesma conta da criação. */
  const ondeNasce = useCallback((q: QuickKind) => (!menu ? { x: 0, y: 0 } : menu.from ? lugarLigado(QUICK[q], menu.from.handle, menu.flow, menu.avoid ? ocupados() : []) : menu.flow), [menu, ocupados]);
  /** O item arrastado do menu foi largado em (x, y) da tela. Fora do quadro, nada nasce e o menu volta. */
  const largarDoMenu = useCallback((q: QuickKind, x: number, y: number) => {
    const box = rootRef.current?.getBoundingClientRect();
    if (!box || x < box.left || x > box.right || y < box.top || y > box.bottom) return;
    createFromMenu(q, naMao(q, rf.screenToFlowPosition({ x, y })));
  }, [createFromMenu, rf]);
  /** Botão Criar e tecla /. Com o mouse no quadro, o card nasce onde ele está; senão, num lugar livre onde o menu e ele cabem lado a lado. */
  const abrirCriar = useCallback((noMouse?: boolean) => {
    const box = rootRef.current?.getBoundingClientRect(); if (!box) return;
    const m = mouse.current, dentro = noMouse && m.x > box.left && m.x < box.right && m.y > box.top + 60 && m.y < box.bottom - 70 && !document.elementFromPoint(m.x, m.y)?.closest('.float, [role="dialog"]');
    if (dentro) { setMenu({ flow: rf.screenToFlowPosition(m) }); return; }
    const z = rf.getZoom(), area = { w: box.width, h: box.height }, p = lugarDoBotao({ w: COMUM.w * z, h: COMUM.h * z }, tamDoMenu(area), area, 16, FORA), flow = rf.screenToFlowPosition({ x: box.left + p.x, y: box.top + p.y });
    setMenu({ flow: lugarLigado(COMUM, 'r', { x: flow.x, y: flow.y + COMUM.h / 2 }, ocupados()) }); // desce até achar vaga
  }, [rf, ocupados]);

  const abrirCriarRef = useRef(abrirCriar); abrirCriarRef.current = abrirCriar;
  const fecharMenu = useCallback(() => setMenu(null), []);
  /** As duas janelas de criar levam uma à outra: Peças (um card por vez) e Modelos (vários cards já ligados). */
  const irAosModelos = useCallback(() => { setMenu(null); setTplOpen(true); }, []);
  const irAsPecas = useCallback(() => { setTplOpen(false); abrirCriar(); }, [abrirCriar]);
  /** O pedaço da tela onde o card nasce, num tamanho comum: o menu abre ao lado dele. */
  const menuNasce = useMemo<Caixa>(() => {
    const box = rootRef.current?.getBoundingClientRect(), tam = COMUM; if (!menu || !box) return { x: 0, y: 0, ...tam };
    const p = menu.from ? lugarLigado(tam, menu.from.handle, menu.flow, menu.avoid ? ocupados() : []) : menu.flow, t = rf.flowToScreenPosition(p), z = rf.getZoom();
    return { x: t.x - box.left, y: t.y - box.top, w: tam.w * z, h: tam.h * z };
  }, [menu, rf, ocupados]);
  const menuOrigem = useMemo(() => {
    const n = menu?.from && live.current.nodes.find((x) => x.id === menu.from!.node); if (!n) return undefined;
    const d = n.data as { kind?: string; step?: { type?: string } };
    return { tipo: n.type, sub: d.kind, passo: d.step?.type ? stepByType(d.step.type)?.key : undefined, nome: nodeTitle(n) || kindLabel(n) };
  }, [menu]);

  /** Botões + e menu ⋯: o novo elemento nasce ao lado, já ligado. */
  const spawn = useCallback((id: string, side: 't' | 'r' | 'b' | 'l', quick?: string) => {
    const n = rf.getInternalNode(id);
    if (!n) return;
    const { x, y } = n.internals.positionAbsolute;
    const w = n.measured.width ?? 200, h = n.measured.height ?? 100;
    const gap = 90;
    const flow = side === 'r' ? { x: x + w + gap, y: y + h / 2 } : side === 'l' ? { x: x - gap, y: y + h / 2 } : side === 'b' ? { x: x + w / 2, y: y + h + gap } : { x: x + w / 2, y: y - gap };
    if (quick && quick in QUICK) { createQuick(quick as QuickKind, { node: id, handle: side }, flow, true); return; }
    setMenu({ flow, from: { node: id, handle: side }, avoid: true });
  }, [rf, createQuick]);

  const removeOne = useCallback((id: string) => {
    checkpoint();
    setNodes((ns) => ns.filter((n) => n.id !== id && n.parentId !== id));
    setEdges((es) => es.filter((e) => e.source !== id && e.target !== id));
    say('Excluído');
  }, [checkpoint, setNodes, setEdges, say]);

  const toggleBranch = useCallback((id: string) => {
    const n = live.current.nodes.find((x) => x.id === id);
    if (!n) return;
    const was = !!(n.data as { collapsed?: boolean }).collapsed;
    update(id, { collapsed: !was });
    say(was ? 'Ramo expandido' : 'Ramo recolhido');
  }, [update, say]);

  /* ---------- Ramos: contagem de descendentes e elementos ocultos por ramos recolhidos ---------- */
  const branchRoots = temasDe(nodes).map((t) => `${t.id}${t.fechado ? '*' : ''}`).join(',');
  const { abaixo: branch, escondidos: hiddenIds } = useMemo(() => {
    const temas = branchRoots ? branchRoots.split(',').map((x) => ({ id: x.replace(/\*$/, ''), fechado: x.endsWith('*') })) : [];
    return ramos(edges, temas);
  }, [edges, branchRoots]);
  useEffect(() => {
    const cur = useCanvasUI.getState().branch;
    const same = Object.keys(cur).length === Object.keys(branch).length && Object.keys(branch).every((k) => cur[k] === branch[k]);
    if (!same) useCanvasUI.setState({ branch });
  }, [branch]);
  // 0.40: fases com muitos cards rolam por dentro e só desenham os cards da janela visível.
  const pedidosRolagem = useRolagemFases((s) => s.desloc);
  const desenharTudo = useDesenharTudo((s) => s.on);
  const rolagem = useMemo(() => (desenharTudo ? { lista: nodes, info: {} as Record<string, InfoRolagem>, desloc: {} as Record<string, number> } : aplicarRolagem(nodes, pedidosRolagem)), [nodes, pedidosRolagem, desenharTudo]);
  // card escondido pela rolagem não fica selecionado de verdade (senão Delete apagaria o que não se vê)
  useEffect(() => {
    const esc = new Set(rolagem.lista.filter((n) => n.hidden && n.type === 'pipecard').map((n) => n.id));
    if (!esc.size || !nodes.some((n) => n.selected && esc.has(n.id))) return;
    setNodes((ns) => ns.map((n) => (n.selected && esc.has(n.id) ? { ...n, selected: false } : n)));
  }, [rolagem, nodes, setNodes]);
  rolagemRef.current = rolagem.desloc;
  infoRolagemRef.current = rolagem.info;
  const shownNodes = useMemo(() => (hiddenIds.size ? rolagem.lista.map((n) => (hiddenIds.has(n.id) ? { ...n, hidden: true, selected: false } : n)) : rolagem.lista), [rolagem, hiddenIds]);
  const aVista = useRef(shownNodes);
  aVista.current = shownNodes;

  /* ---------- Clique no vazio com ferramenta de criação ---------- */
  const onPaneClick = useCallback((e: React.MouseEvent) => {
    setMenu(null);
    const map: Partial<Record<Tool, TramaNode['type']>> = { e: 'step', d: 'decision', n: 'note', t: 'text', f: 'phase', r: 'shape' };
    const kind = map[tool];
    if (!kind) return;
    const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const n = makeNode(kind, kind === 'phase' ? p : kind === 'shape' ? { x: p.x - 85, y: p.y - 44 } : { x: p.x - 20, y: p.y - 20 }, kind === 'shape' ? { shape: shapeKind } : undefined);
    addNodes([n]);
    if (EDIT_ON_CREATE.has(kind)) setEditing(n.id);
    doneTool();
  }, [tool, rf, makeNode, addNodes, setEditing, shapeKind, doneTool]);

  /* ---------- Rascunho à mão livre ---------- */
  const finishStroke = useCallback((pts: { x: number; y: number }[]) => {
    if (pts.length < 2) return;
    const flow = pts.map((q) => rf.screenToFlowPosition(q));
    const xs = flow.map((q) => q.x), ys = flow.map((q) => q.y);
    const pad = 4;
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
    const w = Math.max(12, Math.max(...xs) - x0 + pad), h = Math.max(12, Math.max(...ys) - y0 + pad);
    const d = smoothPath(flow.map((q) => ({ x: +(q.x - x0).toFixed(1), y: +(q.y - y0).toFixed(1) })));
    const dd = defaultsFor('draw', drawRef.current);
    const n = makeNode('draw', { x: x0, y: y0 }, { d, vw: +w.toFixed(1), vh: +h.toFixed(1), ...(dd.ink ? {} : { color: 'tinta' }), ...(dd.strokeWidth ? {} : { stroke: 2.5 }), ...dd });
    addNodes([{ ...n, width: w, height: h }], [], false);
  }, [rf, makeNode, addNodes]);

  /* ---------- Setas e linhas ---------- */
  const finishLine = useCallback((a: { x: number; y: number }, b: { x: number; y: number }, arrow: boolean) => {
    const fa = rf.screenToFlowPosition(a);
    let fb = rf.screenToFlowPosition(b);
    // Clique sem arrastar: seta padrão para a direita.
    if (Math.hypot(b.x - a.x, b.y - a.y) < 6) fb = { x: fa.x + 160, y: fa.y };
    const g = lineGeom([[fa.x, fa.y], [fb.x, fb.y]], LINE_PAD);
    const parent = phaseAt(g.position);
    const pos = parent ? { x: g.position.x - parent.position.x, y: g.position.y - parent.position.y } : g.position;
    const d = { points: g.points, ...defaultsFor('line', drawRef.current), ...(arrow ? {} : { start: 'none', end: 'none' }) };
    if (arrow && !('end' in d)) Object.assign(d, { end: 'arrow' });
    const n: TramaNode = { id: uid(), type: 'line', position: pos, width: g.width, height: g.height, data: d, ...(parent ? { parentId: parent.id } : {}) };
    addNodes([n]);
    doneTool();
  }, [rf, phaseAt, addNodes, doneTool]);

  /** Novo desenho de uma seta a partir dos pontos absolutos (pontas arrastadas, pontos inseridos). */
  const reshape = useCallback((id: string, abs: [number, number][]) => {
    const g = lineGeom(abs, LINE_PAD);
    checkpoint();
    setNodes((ns) => ns.map((n) => {
      if (n.id !== id) return n;
      const parent = n.parentId ? ns.find((q) => q.id === n.parentId) : undefined;
      return { ...n, position: { x: g.position.x - (parent?.position.x ?? 0), y: g.position.y - (parent?.position.y ?? 0) }, width: g.width, height: g.height, data: { ...n.data, points: g.points } };
    }));
  }, [checkpoint, setNodes]);

  /* ---------- Borracha ---------- */
  const eraseAt = useCallback((x: number, y: number) => {
    const hit = document.elementsFromPoint(x, y).map((el) => (el as HTMLElement).closest?.('.react-flow__node') as HTMLElement | null).find((el) => el && !el.classList.contains('react-flow__node-phase'));
    const id = hit?.dataset.id;
    if (!id || erasing.current.has(id)) return;
    const n = live.current.nodes.find((q) => q.id === id);
    if (!n || (n.data as { locked?: boolean }).locked) return;
    erasing.current.add(id);
    hit!.classList.add('erasing');
  }, []);
  const finishErase = useCallback(() => {
    const gone = new Set(erasing.current);
    erasing.current = new Set();
    document.querySelectorAll('.react-flow__node.erasing').forEach((el) => el.classList.remove('erasing'));
    if (!gone.size) return;
    checkpoint();
    setNodes((ns) => ns.filter((n) => !gone.has(n.id)));
    setEdges((es) => es.filter((e) => !gone.has(e.source) && !gone.has(e.target)));
    say(gone.size === 1 ? 'Apagado' : `${gone.size} elementos apagados`);
  }, [checkpoint, setNodes, setEdges]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Laser: rastro que some sozinho ---------- */
  useEffect(() => {
    if (!laser.length) return;
    const t = window.setTimeout(() => setLaser((l) => l.filter((p) => Date.now() - p.t < 700)), 40);
    return () => window.clearTimeout(t);
  }, [laser]);

  /* ---------- Estilo (painel de propriedades) ---------- */
  const applyStyle = useCallback((patch: Record<string, unknown>) => {
    const sel = live.current.nodes.filter((n) => n.selected && STYLEABLE.has(n.type!));
    // O padrão dos próximos elementos acompanha a última escolha (como no Excalidraw).
    const def: Record<string, unknown> = { ...(useTrama.getState().settings.draw ?? {}) };
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'shape') { if (LINE_SHAPES.has(String(v))) def.lineShape = v; continue; }
      if (k === 'stroke' || k === 'sketch' || k === 'outline') continue;
      def[k] = v;
    }
    setSettings({ draw: def as DrawDefaults });
    if (!sel.length) return;
    checkpoint();
    const ids = new Set(sel.map((n) => n.id));
    setNodes((ns) => ns.map((n) => {
      if (!ids.has(n.id)) return n;
      const p = stylePatchFor(n.type, patch);
      for (const k of ['stroke', 'sketch', 'outline']) if (k in patch) p[k] = undefined;
      if (n.type === 'shape' && typeof p.shape === 'string' && p.shape !== (n.data as { shape?: string }).shape) {
        return { ...n, data: { ...n.data, ...p } };
      }
      return { ...n, data: { ...n.data, ...p } };
    }));
  }, [checkpoint, setNodes, setSettings]);

  const copyStyle = useCallback(() => {
    const n = live.current.nodes.find((q) => q.selected && STYLEABLE.has(q.type!));
    if (!n) return;
    const d = n.data as Record<string, unknown>;
    const clip = Object.fromEntries(STYLE_KEYS.filter((k) => d[k] !== undefined).map((k) => [k, d[k]]));
    if (n.type === 'line' && d.shape) clip.lineShape = d.shape;
    if (!clip.ink && d.color && (n.type === 'text' || n.type === 'draw')) clip.ink = d.color as Ink;
    setStyleClip(clip);
    say('Estilo copiado', false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pasteStyle = useCallback(() => {
    if (!styleClip) return;
    applyStyle(styleClip);
    say('Estilo colado');
  }, [styleClip, applyStyle]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Seleção: duplicar, excluir, copiar e colar elementos ---------- */
  const duplicate = useCallback((ids?: string[]) => {
    const pick = comCardsDasFases(live.current.nodes, new Set(ids ?? live.current.nodes.filter((n) => n.selected && n.type !== 'phase').map((n) => n.id)));
    if (!pick.size) return;
    const map = new Map<string, string>();
    for (const n of live.current.nodes) if (pick.has(n.id)) map.set(n.id, uid());
    // filho cujo pai também foi copiado vai para o pai novo, no mesmo lugar dentro dele
    const copies = live.current.nodes.filter((n) => pick.has(n.id)).map((n) => {
      const paiNovo = n.parentId ? map.get(n.parentId) : undefined;
      return { ...stripRuntime(n), id: map.get(n.id)!, ...(paiNovo ? { parentId: paiNovo } : {}), position: paiNovo ? n.position : { x: n.position.x + 32, y: n.position.y + 32 }, data: structuredClone(semRodar(n).data) } as TramaNode;
    });
    const es = live.current.edges.filter((e) => map.has(e.source) && map.has(e.target)).map((e) => ({ ...e, id: uid(), source: map.get(e.source)!, target: map.get(e.target)!, selected: false }));
    checkpoint();
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), ...copies.map((c) => ({ ...c, selected: true }))]);
    if (es.length) setEdges((x) => [...x, ...es]);
    say(copies.length === 1 ? 'Elemento duplicado' : `${copies.length} elementos duplicados`);
  }, [checkpoint, setNodes, setEdges, say]);

  const removeSelected = useCallback(() => {
    const gone = new Set(live.current.nodes.filter((n) => n.selected).map((n) => n.id));
    const edgeGone = new Set(live.current.edges.filter((e) => e.selected).map((e) => e.id));
    if (!gone.size && !edgeGone.size) return;
    checkpoint();
    setNodes((ns) => ns.filter((n) => !gone.has(n.id)));
    setEdges((es) => es.filter((e) => !edgeGone.has(e.id) && !gone.has(e.source) && !gone.has(e.target)));
    say(gone.size + edgeGone.size === 1 ? 'Excluído' : `${gone.size + edgeGone.size} itens excluídos`);
  }, [checkpoint, setNodes, setEdges, say]);

  /* ---------- Organizar: camadas, alinhar, distribuir, agrupar, travar, espelhar ---------- */
  const addToLibrary = useCallback(() => {
    const sel = live.current.nodes.filter((n) => n.selected && n.type !== 'phase');
    if (!sel.length) return;
    const ids = new Set(sel.map((n) => n.id));
    const abs = sel.map((n) => {
      const p = n.parentId ? live.current.nodes.find((q) => q.id === n.parentId) : undefined;
      return { ...stripRuntime(n), parentId: undefined, position: { x: n.position.x + (p?.position.x ?? 0), y: n.position.y + (p?.position.y ?? 0) }, width: n.measured?.width ?? n.width, height: n.measured?.height ?? n.height } as TramaNode;
    });
    const first = sel[0].data as { text?: string; title?: string };
    const name = String(first.title ?? first.text ?? KIND[sel[0].type as keyof typeof KIND]?.label ?? 'Item').split('\n')[0].slice(0, 40) || 'Item';
    useTrama.getState().addLibrary({ name: sel.length > 1 ? `${name} + ${sel.length - 1}` : name, nodes: abs, edges: live.current.edges.filter((e) => ids.has(e.source) && ids.has(e.target)).map((e) => ({ ...e, selected: false })) });
    setLibOpen(true);
    say('Adicionado à biblioteca', false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const insertLibrary = useCallback((item: { nodes: TramaNode[]; edges: TramaEdge[] }) => {
    if (!item.nodes.length) return;
    const el = document.querySelector('.react-flow') as HTMLElement | null;
    const r = el?.getBoundingClientRect();
    const c = rf.screenToFlowPosition(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 });
    const x0 = Math.min(...item.nodes.map((n) => n.position.x)), y0 = Math.min(...item.nodes.map((n) => n.position.y));
    const x1 = Math.max(...item.nodes.map((n) => n.position.x + (n.width ?? 160))), y1 = Math.max(...item.nodes.map((n) => n.position.y + (n.height ?? 60)));
    const map = new Map<string, string>();
    const group = item.nodes.length > 1 ? 'g-' + Math.random().toString(36).slice(2, 8) : undefined;
    const ns = item.nodes.map((n) => {
      const id = uid();
      map.set(n.id, id);
      return { ...structuredClone(n), id, parentId: undefined, position: { x: c.x - (x1 - x0) / 2 + n.position.x - x0, y: c.y - (y1 - y0) / 2 + n.position.y - y0 }, data: { ...structuredClone(semRodar(n).data), ...(group ? { group } : {}) } } as TramaNode;
    });
    const es = item.edges.filter((e) => map.has(e.source) && map.has(e.target)).map((e) => ({ ...e, id: uid(), source: map.get(e.source)!, target: map.get(e.target)! }));
    checkpoint();
    setNodes((all) => [...all.map((n) => ({ ...n, selected: false })), ...ns.map((n) => ({ ...n, selected: true }))]);
    if (es.length) setEdges((x) => [...x, ...es]);
    say(ns.length === 1 ? 'Item inserido' : `${ns.length} elementos inseridos (agrupados)`);
  }, [rf, checkpoint, setNodes, setEdges]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Modelo pronto: entra no centro da tela, já selecionado, e a câmera enquadra. */
  const insertTemplate = useCallback((tp: Template) => {
    const { nodes: ns, edges: es } = buildTemplate(tp);
    if (!ns.length || !cardsLiberados(ns)) return;
    const el = document.querySelector('.react-flow') as HTMLElement | null;
    const r = el?.getBoundingClientRect();
    const c = rf.screenToFlowPosition(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 });
    const top = ns.filter((n) => !n.parentId);
    const box = (n: TramaNode) => ({ w: n.type === 'phase' ? Number((n.data as { w?: number }).w) || 1000 : n.measured?.width ?? n.width ?? 240, h: n.type === 'phase' ? Number((n.data as { h?: number }).h) || 880 : n.measured?.height ?? n.height ?? 80 });
    const x1 = Math.max(...top.map((n) => n.position.x + box(n).w)), y1 = Math.max(...top.map((n) => n.position.y + box(n).h));
    let dx = Math.round(c.x - x1 / 2), dy = Math.round(c.y - y1 / 2);
    // Se o centro da tela já tem coisas, o modelo vai para a direita de tudo (a câmera vai junto).
    const others = live.current.nodes.filter((n) => !n.parentId).map((n) => ({ ...n.position, ...box(n) }));
    if (others.some((o) => dx < o.x + o.w + 40 && dx + x1 + 40 > o.x && dy < o.y + o.h + 40 && dy + y1 + 40 > o.y)) {
      dx = Math.round(Math.max(...others.map((o) => o.x + o.w)) + 160);
      dy = Math.round(Math.min(...others.map((o) => o.y)));
    }
    const placed = ns.map((n) => (n.parentId ? n : { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } }));
    checkpoint();
    setNodes((all) => [...all.map((n) => ({ ...n, selected: false })), ...placed]);
    if (es.length) setEdges((x) => [...x, ...es]);
    window.setTimeout(() => {
      const r2 = (document.querySelector('.react-flow') as HTMLElement | null)?.getBoundingClientRect();
      const zoom = Math.min(1.1, ((r2?.width ?? innerWidth) * 0.72) / x1, ((r2?.height ?? innerHeight) * 0.72) / y1);
      rf.setCenter(dx + x1 / 2, dy + y1 / 2, { zoom, duration: reduce ? 0 : 420 });
    }, 60);
    say(`Modelo “${tp.name}” inserido`);
  }, [rf, checkpoint, setNodes, setEdges, reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const fecharModelos = useCallback(() => setTplOpen(false), []);
  const mapearProjeto = useCallback(() => { void importarProjeto(insertTemplate, say); }, [insertTemplate, say]);
  // Novo espaço com modelo recomendado (?modelo=id) ou com o projeto de código (?modelo=projeto).
  const modelo = params.get('modelo');
  useEffect(() => {
    if (!modelo) return;
    const t = window.setTimeout(async () => {
      setParams((p) => { const n = new URLSearchParams(p); n.delete('modelo'); return n; }, { replace: true });
      if (modelo === 'projeto') {
        await importarProjeto(insertTemplate, say);
        return;
      }
      const tp = TEMPLATES.find((x) => x.id === modelo);
      if (tp) insertTemplate(tp);
      else if (modelo.startsWith('mk-gerada-')) { const g = pegarEstrategia(modelo); if (g) insertTemplate({ id: modelo, cat: 'Marketing', ...g }); }
      else if (modelo.startsWith('pp-montado-')) { const g = pegarMontado(modelo); if (g) insertTemplate({ id: modelo, cat: 'Processos', ...g }); }
    }, 250);
    return () => window.clearTimeout(t);
  }, [modelo]); // eslint-disable-line react-hooks/exhaustive-deps

  const arrange = useCallback((a: ArrangeAction) => {
    const sel = live.current.nodes.filter((n) => n.selected && n.type !== 'phase');
    if (a === 'duplicate') { duplicate(); return; }
    if (a === 'delete') { removeSelected(); return; }
    if (a === 'copystyle') { copyStyle(); return; }
    if (a === 'pastestyle') { pasteStyle(); return; }
    if (a === 'library') { addToLibrary(); return; }
    if (!sel.length) return;
    const ids = new Set(sel.map((n) => n.id));
    const all = live.current.nodes;
    const msg: Partial<Record<ArrangeAction, string>> = { group: 'Agrupado', ungroup: 'Desagrupado', lock: 'Travado: não se move por engano', unlock: 'Destravado' };
    const next =
      a === 'front' || a === 'back' || a === 'forward' || a === 'backward' ? zorder(all, ids, a)
      : a === 'al' || a === 'ach' || a === 'ar' || a === 'at' || a === 'acv' || a === 'ab' ? align(all, ids, ({ al: 'l', ach: 'ch', ar: 'r', at: 't', acv: 'cv', ab: 'b' } as const)[a])
      : a === 'dh' || a === 'dv' ? distribute(all, ids, a === 'dh' ? 'h' : 'v')
      : a === 'group' || a === 'ungroup' ? setGroup(all, ids, a === 'group')
      : a === 'lock' || a === 'unlock' ? setLock(all, ids, a === 'lock')
      : flip(all, ids, a === 'flipx' ? 'x' : 'y');
    checkpoint();
    setNodes(next);
    if (msg[a]) say(msg[a]!);
  }, [checkpoint, setNodes]); // eslint-disable-line react-hooks/exhaustive-deps

  const unselect = useCallback(() => {
    const ids = new Set(live.current.nodes.filter((n) => n.selected).map((n) => n.id));
    if (!ids.size) return () => {};
    setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
    return () => setNodes((ns) => ns.map((n) => (ids.has(n.id) ? { ...n, selected: true } : n)));
  }, [setNodes]);

  /** Clicar num elemento agrupado seleciona o grupo inteiro. */
  const selectGroup = useCallback((n: TramaNode, additive: boolean) => {
    const g = (n.data as { group?: string }).group;
    if (!g) return;
    setNodes((ns) => ns.map((q) => ((q.data as { group?: string }).group === g ? { ...q, selected: true } : additive ? q : q.selected && q.id !== n.id ? { ...q, selected: false } : q)));
  }, [setNodes]);

  /** Arrastar com guias: encaixa nas bordas e centros dos outros elementos. */
  const handleNodesChange = useCallback((changes: Parameters<typeof onNodesChange>[0]) => {
    if (objSnap) {
      const list = changes.toArray();
      const drags = list.filter((c) => c.type === 'position' && c.dragging && c.position);
      if (drags.length === 1 && !grid) {
        const c = drags[0] as { id: string; position: { x: number; y: number } };
        const n = live.current.nodes.find((x) => x.id === c.id);
        if (n && n.type !== 'phase' && !(n.parentId && rolagemRef.current[n.parentId] !== undefined)) {
          const r = snapToObjects(n, c.position, live.current.nodes, rf.getZoom());
          c.position = { x: r.x, y: r.y };
          setGuides(r.guides.v.length || r.guides.h.length ? r.guides : null);
        }
      } else if (list.some((c) => c.type === 'position' && c.dragging === false)) setGuides(null);
    }
    // card de fase com rolagem: o quadro mostra a posição deslocada; guarda a real
    const desl = rolagemRef.current;
    if (Object.keys(desl).length) {
      // fase rolada: puxar a borda muda a largura, a altura real (de todos os cards) fica
      for (const c of changes.toArray() as unknown as { type: string; id?: string; dimensions?: { width: number; height: number }; setAttributes?: unknown }[]) {
        if (c.type !== 'dimensions' || !c.id || desl[c.id] === undefined || !c.dimensions || !c.setAttributes) continue;
        const real = live.current.nodes.find((n) => n.id === c.id);
        const h = real?.height ?? real?.measured?.height;
        if (h) c.dimensions = { width: c.dimensions.width, height: h };
      }
      const pais = new Map(live.current.nodes.filter((n) => n.type === 'pipecard' && n.parentId && desl[n.parentId]).map((n) => [n.id, desl[n.parentId!]]));
      for (const c of changes.toArray() as unknown as { type: string; id?: string; position?: { x: number; y: number } }[]) {
        const d = c.type === 'position' && c.id ? pais.get(c.id) : undefined;
        if (d && c.position) c.position = { x: c.position.x, y: c.position.y + d };
      }
    }
    onNodesChange(changes);
  }, [objSnap, grid, onNodesChange, rf]);

  const patchSelected = useCallback((patch: Record<string, unknown>) => {
    checkpoint();
    setNodes((ns) => ns.map((n) => (n.selected ? { ...n, data: { ...n.data, ...patch } } : n)));
  }, [checkpoint, setNodes]);

  /* ---------- Fases: renomear, excluir, redimensionar ---------- */
  const resized = useCallback((id: string, w: number, h: number) => {
    setNodes((ns) => ns.map((n) => (n.id === id && n.type === 'phase' ? { ...n, style: { ...n.style, width: w, height: h }, data: { ...n.data, w: Math.round(w), h: Math.round(h) } } : n)));
  }, [setNodes]);

  /** O conteúdo da casa é o projeto inteiro: em vez de editar dentro do card, abre. */
  const editar = useCallback((n: { id: string; type?: string }) => { if (n.type === 'casa') abrirCasa(n.id); else setEditing(n.id); }, [setEditing]);

  const phaseAction = useCallback((id: string, a: PhaseAction) => {
    if (a === 'rename') { setEditing(id); return; }
    const ph = live.current.nodes.find((n) => n.id === id);
    if (!ph) return;
    checkpoint();
    if (a === 'delete-all') {
      const gone = new Set([id, ...live.current.nodes.filter((n) => n.parentId === id).map((n) => n.id)]);
      setNodes((ns) => ns.filter((n) => !gone.has(n.id)));
      setEdges((es) => es.filter((e) => !gone.has(e.source) && !gone.has(e.target)));
      say('Fase e itens excluídos');
    } else {
      // Os itens ficam no mesmo lugar, soltos no quadro.
      setNodes((ns) => ns.filter((n) => n.id !== id).map((n) => (n.parentId === id ? { ...n, parentId: undefined, position: { x: n.position.x + ph.position.x, y: n.position.y + ph.position.y } } : n)));
      say('Moldura da fase excluída; os itens continuam no quadro');
    }
  }, [checkpoint, setNodes, setEdges, say, setEditing]);

  /* ---------- Workspace da etapa ---------- */
  const openStep = useCallback(async (id: string) => {
    if (stepId) return;
    const st = live.current.nodes.find((n) => n.id === id);
    if (!st) return;
    const key = stepBoardKey(spaceId, id);
    if (!useTrama.getState().boards[key]) useTrama.getState().saveBoard(key, seedStepBoard(st, live.current.nodes));
    saveBoard(boardKey, { nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges, viewport: rf.getViewport() });
    const internal = rf.getInternalNode(id);
    if (internal && !reduce) {
      const { x, y } = internal.internals.positionAbsolute;
      setLeaving(true);
      await rf.setCenter(x + (internal.measured.width ?? 280) / 2, y + (internal.measured.height ?? 100) / 2, { zoom: 2.4, duration: 340 });
    }
    navigate(`/espacos/${spaceId}/etapa/${id}`);
  }, [stepId, spaceId, boardKey, rf, reduce, navigate, saveBoard]);

  const backToParent = useCallback(() => {
    if (!stepId) return;
    saveBoard(boardKey, { nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges, viewport: rf.getViewport() });
    navigate(`/espacos/${spaceId}?node=${stepId}`);
  }, [stepId, spaceId, boardKey, rf, navigate, saveBoard]);

  /* ---------- Colar e soltar arquivos ---------- */
  const mouse = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const fileInput = useRef<HTMLInputElement>(null);

  const ingest = useCallback(async (files: File[], texts: string[], screen?: { x: number; y: number }) => {
    const base = rf.screenToFlowPosition(screen ?? mouse.current);
    const made: TramaNode[] = [];
    const at = () => ({ x: base.x + made.length * 24, y: base.y + made.length * 24 });
    for (const f of files) {
      const name = f.name || (f.type.startsWith('image/') ? 'imagem-colada.png' : 'arquivo');
      const tr = acompanhar(name, 'envio', f.size);
      let url: string;
      try { url = await storeFile(f, name, (lido, total) => tr.passo(lido, lido >= total ? 'Guardando' : 'Lendo o arquivo', total)); tr.fim(`${tamanho(f.size)} guardado neste computador`); }
      catch (e) { tr.erro(String((e as Error)?.message ?? e)); continue; }
      if (f.type.startsWith('image/')) {
        made.push(makeNode('image', at(), { title: name, url }));
      } else if (f.type === 'application/pdf') {
        made.push(makeNode('doc', at(), { title: name, pages: await pdfPageCount(url).catch(() => 1), url }));
      } else if (f.type.startsWith('video/') || f.type.startsWith('audio/')) {
        made.push(makeNode('media', at(), { title: name, minutes: Math.max(1, Math.round((await mediaDuration(url)) / 60)), url }));
      } else if (/^text\/|json|markdown/.test(f.type) || /\.(md|txt)$/i.test(name)) {
        made.push(makeNode('doc', at(), { title: name, pages: 1, body: await f.text() }));
      } else {
        made.push(makeNode('doc', at(), { title: name, pages: 1, url }));
      }
    }
    for (const t of texts) {
      const s = t.trim();
      if (!s) continue;
      if (/^https?:\/\/\S+$/.test(s)) made.push(makeNode('link', at(), { title: prettyUrl(s), url: s }));
      else made.push(makeNode('note', at(), { text: s }));
    }
    if (!made.length) return;
    const stepId = attachTo.current;
    attachTo.current = null;
    const step = stepId ? live.current.nodes.find((n) => n.id === stepId) : undefined;
    if (step) {
      // Enviado pelo "Anexar" do inspetor: o material vai para a fase da etapa, logo abaixo dela, já ligado.
      const placed = made.map((m, i) => ({ ...m, parentId: step.parentId, position: { x: step.position.x + i * 24, y: step.position.y + 150 + i * 24 } }));
      addNodes(placed, placed.map((m) => ({ id: uid(), source: m.id, target: step.id, sourceHandle: 't', targetHandle: 'b', type: 'flow', data: { attach: true } })), false);
      setNodes((ns) => ns.map((n) => (n.id === step.id ? { ...n, data: { ...n.data, attachments: [...(n.data as StepData).attachments, ...placed.map(attachmentOf)] } } : n)));
      say(placed.length === 1 ? 'Arquivo anexado à etapa' : `${placed.length} arquivos anexados`);
      return;
    }
    addNodes(made);
    say(made.length === 1 ? '1 item colado' : `${made.length} itens colados`);
  }, [rf, makeNode, addNodes, say, setNodes]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (readOnly || isTyping(e.target) || focus || view !== 'mapa' || document.querySelector('.v3d.cs')) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (!files.length && !text) return;
      e.preventDefault();
      if (text.startsWith(CLIP)) { pasteNodes(text); return; }
      // Nós ou fluxo copiados do n8n (Ctrl+C no editor do n8n): viram passos de automação ligados.
      if (/^\s*\{/.test(text) && /"nodes"/.test(text)) {
        try {
          const wf = JSON.parse(text);
          if (isN8nJson(wf)) {
            const r = n8nToBoard({ ...wf, connections: wf.connections ?? {} }, rf.screenToFlowPosition(mouse.current));
            if (r.nodes.length) { addNodes(r.nodes, r.edges); say(`${r.nodes.length} passos do n8n colados`); return; }
          }
        } catch { /* não é JSON do n8n */ }
      }
      ingest(files, files.length ? [] : [text]);
    };
    const onCopy = (e: ClipboardEvent) => {
      if (isTyping(e.target) || focus || view !== 'mapa' || document.querySelector('.v3d.cs')) return;
      const ids = comCardsDasFases(live.current.nodes, new Set(live.current.nodes.filter((n) => n.selected && n.type !== 'phase').map((n) => n.id)));
      if (!ids.size || window.getSelection()?.toString()) return;
      // pai copiado junto: o filho guarda o pai e a posição dentro dele; sem o pai: posição no quadro
      const sel = live.current.nodes.filter((n) => ids.has(n.id)).map((n) => {
        if (!n.parentId || ids.has(n.parentId)) return stripRuntime(n);
        const pai = live.current.nodes.find((q) => q.id === n.parentId);
        return { ...stripRuntime(n), parentId: undefined, position: { x: n.position.x + (pai?.position.x ?? 0), y: n.position.y + (pai?.position.y ?? 0) } } as TramaNode;
      });
      e.preventDefault();
      ultimaCopia = CLIP + JSON.stringify({ nodes: sel, edges: live.current.edges.filter((x) => ids.has(x.source) && ids.has(x.target)) });
      e.clipboardData?.setData('text/plain', ultimaCopia);
      say(sel.length === 1 ? 'Copiado' : `${sel.length} itens copiados`, false);
    };
    const pasteNodes = (text: string) => {
      try {
        const lido: unknown = JSON.parse(text.slice(CLIP.length));
        // Qualquer página pode pôr este texto na área de transferência. Só o que acabou de ser copiado aqui entra inteiro.
        const clip = (text === ultimaCopia ? lido : higienizar(lido, TIPOS_DAQUI, 'tudo')) as { nodes: TramaNode[]; edges: TramaEdge[] };
        const vieram = (lido as { nodes?: unknown[] } | null)?.nodes, faltou = Array.isArray(vieram) ? vieram.length - clip.nodes.length : 0;
        if (!clip.nodes.length) { say('Nada do que foi copiado pôde entrar no quadro.', false); return; }
        // 0.21: colar várias vezes sem mexer o mouse desloca cada cópia, em vez de empilhar.
        const mesmo = colou.current.x === mouse.current.x && colou.current.y === mouse.current.y;
        colou.current = { x: mouse.current.x, y: mouse.current.y, n: mesmo ? colou.current.n + 1 : 0 };
        const base = rf.screenToFlowPosition(mouse.current);
        const at = { x: base.x + colou.current.n * 16, y: base.y + colou.current.n * 16 };
        const map = new Map<string, string>();
        for (const n of clip.nodes) map.set(n.id, uid());
        const dentro = (n: TramaNode) => !!n.parentId && map.has(n.parentId);
        const topo = clip.nodes.filter((n) => !dentro(n));
        const x0 = Math.min(...topo.map((n) => n.position.x)), y0 = Math.min(...topo.map((n) => n.position.y));
        const ns = clip.nodes.map(semRodar).map((n) => (dentro(n)
          ? { ...n, id: map.get(n.id)!, parentId: map.get(n.parentId!)! }
          : { ...n, id: map.get(n.id)!, parentId: undefined, position: { x: at.x + n.position.x - x0, y: at.y + n.position.y - y0 } }) as TramaNode);
        const es = clip.edges.map((x) => ({ ...x, id: uid(), source: map.get(x.source)!, target: map.get(x.target)! }));
        addNodes(ns, es);
        say((ns.length === 1 ? 'Colado' : `${ns.length} itens colados`) + (faltou > 0 ? `. ${faltou === 1 ? '1 item não pôde entrar' : `${faltou} itens não puderam entrar`}.` : ''));
      } catch { /* conteúdo inválido */ }
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('copy', onCopy);
    return () => { window.removeEventListener('paste', onPaste); window.removeEventListener('copy', onCopy); };
  }, [ingest, focus, view, rf, addNodes, say, readOnly]);

  /* ---------- IA: rascunhos, aplicar, revisar, descartar ---------- */
  const onMap = useCallback((map: AiMap) => {
    const batch = 'ia-' + Date.now().toString(36);
    const out = layoutMap(map, live.current.nodes, useTrama.getState().me, { batch, activeFirst: !live.current.nodes.some((n) => n.type === 'phase') });
    addNodes(out.nodes, out.edges, false);
    const minutes = out.nodes.reduce((m, n) => m + (n.type === 'step' ? Number((n.data as StepData).minutes) || 0 : 0), 0);
    window.setTimeout(() => {
      const ph = out.nodes.filter((n) => n.type === 'phase');
      if (!ph.length) return;
      const x0 = Math.min(...ph.map((n) => n.position.x));
      const y0 = Math.min(...ph.map((n) => n.position.y));
      const x1 = Math.max(...ph.map((n) => n.position.x + (n.data as PhaseData).w));
      const y1 = Math.max(...ph.map((n) => n.position.y + (n.data as PhaseData).h));
      rf.fitBounds({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, { padding: 0.15, duration: reduce ? 0 : 520 });
    }, 60);
    return { batch, count: out.count, minutes };
  }, [addNodes, rf, reduce]);

  const settle = useCallback((batch: string | undefined, result: 'applied' | 'discarded') => {
    setTurns((t) => t.map((x) => {
      if (batch && x.batch !== batch) return x;
      if (x.status !== 'draft') return x;
      if (x.logAt) updateAiLog(x.logAt, result === 'applied' ? 'Aplicado' : 'Descartado');
      return { ...x, status: result };
    }));
    if (!batch || batch.startsWith('mcp-')) {
      useTrama.getState().aiLog.filter((l) => l.spaceId === spaceId && l.result === 'Aguardando revisão').forEach((l) => updateAiLog(l.at, result === 'applied' ? 'Aplicado' : 'Descartado'));
    }
  }, [updateAiLog, spaceId]);

  const applyBatch = useCallback((batch?: string) => {
    checkpoint();
    setNodes((ns) => ns.map((n) => applyDraft(n, batch)));
    setEdges((es) => es.map((e) => applyDraft(e, batch)));
    settle(batch, 'applied');
    setReview(null);
    say('Rascunhos aplicados');
  }, [checkpoint, setNodes, setEdges, settle, say]);

  const discardBatch = useCallback((batch?: string) => {
    checkpoint();
    const gone = new Set(live.current.nodes.filter((n) => isDraft(n, batch)).map((n) => n.id));
    setNodes((ns) => ns.filter((n) => !gone.has(n.id)));
    setEdges((es) => es.filter((e) => !isDraft(e, batch) && !gone.has(e.source) && !gone.has(e.target)));
    settle(batch, 'discarded');
    setReview(null);
    say('Rascunhos descartados');
  }, [checkpoint, setNodes, setEdges, settle, say]);

  const reviewItem = useCallback((r: { ids: string[]; i: number }) => {
    const id = r.ids[r.i];
    const internal = id ? rf.getInternalNode(id) : undefined;
    setNodes((ns) => ns.map((n) => ({ ...n, className: isDraft(n) ? (n.id === id ? 'draft-node review-focus' : 'draft-node') : n.className })));
    if (internal) {
      const { x, y } = internal.internals.positionAbsolute;
      rf.setCenter(x + (internal.measured.width ?? 280) / 2, y + (internal.measured.height ?? 100) / 2, { zoom: Math.max(rf.getZoom(), 0.9), duration: reduce ? 0 : 380 });
    }
  }, [rf, reduce, setNodes]);

  const startReview = useCallback((batch?: string) => {
    const ids = live.current.nodes.filter((n) => isDraft(n, batch) && n.type !== 'phase').map((n) => n.id);
    if (!ids.length) { applyBatch(batch); return; }
    const r = { batch, ids, i: 0 };
    setReview(r);
    setAiOpen(false);
    reviewItem(r);
  }, [applyBatch, reviewItem]);

  const reviewStep = useCallback((keep: boolean) => {
    if (!review) return;
    const id = review.ids[review.i];
    checkpoint();
    if (keep) setNodes((ns) => ns.map((n) => (n.id === id ? applyDraft(n) : n)));
    else {
      setNodes((ns) => ns.filter((n) => n.id !== id));
      setEdges((es) => es.filter((e) => e.source !== id && e.target !== id));
    }
    const next = { ...review, i: review.i + 1 };
    if (next.i >= review.ids.length) {
      // Fim da revisão: fases e ligações que sobraram viram definitivas.
      window.setTimeout(() => applyBatch(review.batch), 0);
      return;
    }
    setReview(next);
    window.setTimeout(() => reviewItem(next), 0);
  }, [review, checkpoint, setNodes, setEdges, applyBatch, reviewItem]);

  /* ---------- Apresentar: fase a fase, em tela cheia ---------- */
  const slides = useMemo(() => {
    const ph = orderedPhases(nodes);
    return ph.length ? ph.map((p) => ({ id: p.id, title: (p.data as PhaseData).title, rect: { x: p.position.x, y: p.position.y, width: (p.data as PhaseData).w, height: (p.data as PhaseData).h } })) : [];
  }, [nodes]);
  const goSlide = useCallback((i: number) => {
    if (!slides.length) { rf.fitView({ padding: 0.1, duration: reduce ? 0 : 520 }); setPresent(0); return; }
    const k = Math.max(0, Math.min(slides.length - 1, i));
    setPresent(k);
    rf.fitBounds(slides[k].rect, { padding: 0.08, duration: reduce ? 0 : 520 });
  }, [slides, rf, reduce]);
  /* ---------- Puxar o fio (0.43): explorar e contar o quadro. Tudo mora em ./fio ---------- */
  const modoFio = useFio((s) => (s.quadro === boardKey ? s.modo?.k : undefined)), contando = modoFio === 'contar';
  const puxarFio = useCallback((id: string | null) => {
    const aviso = puxar(boardKey, id, aVista.current, live.current.edges, useTrama.getState().boards[boardKey]?.historias ?? []);
    if (aviso) { say(aviso, false); return; }
    setNodes((l) => l.map((n) => (n.selected ? { ...n, selected: false } : n))); setEdges((l) => l.map((e) => (e.selected ? { ...e, selected: false } : e)));
    setAiOpen(false); setHovered(null); setMenu(null); setCfg(null); setTool('v');
  }, [boardKey, say, setNodes, setEdges]);
  const startPresent = useCallback(() => {
    const historia = paraApresentar(aVista.current, live.current.edges, useTrama.getState().boards[boardKey]?.historias ?? [], slides.length > 0);
    setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
    setAiOpen(false);
    document.documentElement.requestFullscreen?.().catch(() => {});
    if (historia) { setPresent(null); useFio.getState().entrar(boardKey, historia); return; }
    useFio.getState().soltar();
    window.setTimeout(() => goSlide(0), 120);
  }, [goSlide, setNodes, boardKey, slides]);
  const stopPresent = useCallback(() => {
    setPresent(null);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);
  useEffect(() => {
    const h = () => { if (!document.fullscreenElement) setPresent(null); };
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, []);

  /* ---------- Inspetor: anexar, duplicar, excluir ---------- */
  const attach = useCallback((stepId: string, ref: string) => {
    const m = live.current.nodes.find((n) => n.id === ref);
    if (!m) return;
    checkpoint();
    setNodes((ns) => ns.map((n) => (n.id === stepId ? { ...n, data: { ...n.data, attachments: [...(n.data as StepData).attachments, attachmentOf(m)] } } : n)));
    setEdges((es) => [...es, { id: uid(), source: ref, target: stepId, sourceHandle: 't', targetHandle: 'b', type: 'flow', data: { attach: true } }]);
    say('Material anexado à etapa');
  }, [checkpoint, setNodes, setEdges, say]);

  const stepAction = useCallback((stepId: string, a: 'duplicate' | 'delete' | 'trail') => {
    const st = live.current.nodes.find((n) => n.id === stepId);
    if (!st) return;
    if (a === 'trail') { setView('trilha'); return; }
    checkpoint();
    if (a === 'delete') {
      setNodes((ns) => ns.filter((n) => n.id !== stepId));
      setEdges((es) => es.filter((e) => e.source !== stepId && e.target !== stepId));
      say('Etapa excluída');
      return;
    }
    const siblings = live.current.nodes.filter((n) => n.type === 'step' && n.parentId === st.parentId);
    const nn = String(siblings.reduce((m, x) => Math.max(m, Number((x.data as StepData).n) || 0), 0) + 1).padStart(2, '0');
    const copy: TramaNode = { ...stripRuntime(st), id: uid(), position: { x: st.position.x + 40, y: st.position.y + 140 }, data: { ...structuredClone(st.data), n: nn, title: `${(st.data as StepData).title} (cópia)` }, selected: true };
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), copy]);
    say('Etapa duplicada');
  }, [checkpoint, setNodes, setEdges, say, setView]);

  const newNote = useCallback((text: string) => {
    const vp = rf.getViewport();
    const c = rf.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    void vp;
    const n = makeNode('note', { x: c.x - 120, y: c.y - 60 }, { label: 'PENDÊNCIA', text });
    addNodes([n], [], false);
    say('Pendência criada como nota no mapa');
  }, [rf, makeNode, addNodes, say]);

  /* ---------- Atalhos ---------- */
  useEffect(() => {
    const keys: Record<string, Tool> = { v: 'v', h: 'h', e: 'e', d: 'd', n: 'n', t: 't', r: 'r', a: 'a', l: 'l', p: 'p', x: 'x', k: 'k', f: 'f', c: 'c' };
    const down = (e: KeyboardEvent) => {
      // pop-up do card ou projeto de casa aberto: nenhuma tecla vale para o quadro
      if (isTyping(e.target) || useLiveView.getState().open || document.querySelector(POR_CIMA)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); return; }
      // Terminal selecionado: o que a pessoa digita vai para o terminal, não vira atalho nem nota (0.27).
      if (present == null && view === 'mapa' && !mod && !e.altKey && (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')) {
        const sel = live.current.nodes.filter((n) => n.selected);
        if (sel.length === 1 && sel[0].type === 'dev' && (sel[0].data as { kind?: string }).kind === 'terminal') {
          const campo = document.querySelector<HTMLTextAreaElement>(`.react-flow__node[data-id="${sel[0].id}"] .xterm-helper-textarea`);
          if (campo) { e.preventDefault(); campo.focus(); desktop?.term?.write(sel[0].id, e.key === 'Enter' ? '\r' : e.key === 'Backspace' ? '\x7f' : e.key); return; }
        }
      }
      if (present != null) {
        if (e.key === 'Escape') stopPresent();
        if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); goSlide(present + 1); }
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); goSlide(present - 1); }
        return;
      }
      if (view !== 'mapa' || search || share || exportOpen || keysOpen) return;
      if (e.key === 'Escape') {
        if (focus) close();
        else if (menu) setMenu(null);
        else if (tool !== 'v') setTool('v');
        else if (stepId && !live.current.nodes.some((n) => n.selected)) backToParent();
        else setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
        return;
      }
      if (focus) return;
      if (e.shiftKey && !mod && !e.altKey && e.code === 'KeyF') { e.preventDefault(); const sel = live.current.nodes.filter((n) => n.selected && n.type !== 'phase'); puxarFio(sel.length === 1 ? sel[0].id : null); return; }
      // Leitor: só navega (Shift+número para enquadrar), sem atalhos que editam.
      if (readOnly && !(e.shiftKey && /^Digit[0-9]$/.test(e.code))) return;
      if (mod && e.key.toLowerCase() === 'z' && e.shiftKey) { e.preventDefault(); redo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if (mod && e.altKey && e.code === 'KeyC') { e.preventDefault(); copyStyle(); return; }
      if (mod && e.altKey && e.code === 'KeyV') { e.preventDefault(); pasteStyle(); return; }
      if (e.shiftKey && e.altKey && !mod && e.code === 'KeyC') { e.preventDefault(); copyPng(live.current.nodes, live.current.edges, live.current.nodes.some((n) => n.selected) ? 'sel' : 'all', unselect).then(() => say('Imagem copiada. Cole onde quiser', false), (err) => say(`Não deu para copiar a imagem: ${err?.message ?? err}`, false)); return; }
      if (mod && e.shiftKey && e.code === 'KeyE') { e.preventDefault(); setExportOpen(true); return; }
      if (mod && e.code === 'KeyG') { e.preventDefault(); arrange(e.shiftKey ? 'ungroup' : 'group'); return; }
      if (mod && e.shiftKey && e.code === 'KeyL') {
        e.preventDefault();
        const sel = live.current.nodes.filter((n) => n.selected);
        arrange(sel.length && sel.every((n) => (n.data as { locked?: boolean }).locked) ? 'unlock' : 'lock');
        return;
      }
      if (mod && e.code === 'BracketRight') { e.preventDefault(); arrange(e.shiftKey ? 'front' : 'forward'); return; }
      if (mod && e.code === 'BracketLeft') { e.preventDefault(); arrange(e.shiftKey ? 'back' : 'backward'); return; }
      if (mod && e.code === 'Quote') { e.preventDefault(); setSettings({ grid: !grid }); say(grid ? 'Grade desligada' : 'Encaixe na grade ligado', false); return; }
      if (e.altKey && !mod && e.code === 'KeyS') { e.preventDefault(); setSettings({ objSnap: !objSnap }); say(objSnap ? 'Guias de alinhamento desligadas' : 'Guias de alinhamento ligadas', false); return; }
      if (e.altKey && !mod && e.code === 'KeyZ') { e.preventDefault(); setZen((z) => !z); return; }
      if (e.altKey && !mod && e.code === 'KeyB') { e.preventDefault(); setLibOpen((o) => !o); return; }
      if (e.shiftKey && !mod && !e.altKey && (e.code === 'KeyH' || e.code === 'KeyV')) {
        if (live.current.nodes.some((n) => n.selected && n.type !== 'phase')) { e.preventDefault(); arrange(e.code === 'KeyH' ? 'flipx' : 'flipy'); return; }
      }
      if (e.key === '?' && !mod) { e.preventDefault(); setKeysOpen(true); return; }
      if (e.key === '/' && !mod && !e.altKey && !readOnly) { e.preventDefault(); abrirCriarRef.current(true); return; }
      if (!mod && !e.altKey && e.key.toLowerCase() === 'q') { setToolLock((l) => !l); return; }
      if (!mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'w') { newLiveRef.current(); return; }
      if (!mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'g') { newEmbedRef.current(); return; }
      if (!mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'i' && !readOnly) { const c = rf.screenToFlowPosition(mouse.current.x ? mouse.current : { x: innerWidth / 2, y: innerHeight / 2 }); addNodes([makeNode('checklist', { x: c.x - 140, y: c.y - 40 })]); say('Checklist criado'); return; }
      if (!mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'm') { e.preventDefault(); setTplOpen(true); return; }
      if (!mod && !e.altKey && e.key.startsWith('Arrow')) {
        const sel = live.current.nodes.filter((n) => n.selected && n.type !== 'phase' && !(n.data as { locked?: boolean }).locked);
        if (sel.length) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          if (!e.repeat) checkpoint();
          const ids = new Set(sel.map((n) => n.id));
          setNodes((ns) => ns.map((n) => (ids.has(n.id) ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } } : n)));
          return;
        }
      }
      if (mod && e.key.toLowerCase() === 'u') { e.preventDefault(); fileInput.current?.click(); return; }
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
      if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); setNodes((ns) => ns.map((n) => ({ ...n, selected: n.type !== 'phase' }))); return; }
      if (mod && e.key === '0') { e.preventDefault(); rf.zoomTo(1, { duration: 380 }); return; }
      if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); rf.zoomIn({ duration: 220 }); return; }
      if (mod && e.key === '-') { e.preventDefault(); rf.zoomOut({ duration: 220 }); return; }
      if (e.key === ' ' && !e.repeat) { e.preventDefault(); setSpaceHeld(true); return; }
      if (!mod && !e.altKey && !e.shiftKey && keys[e.key.toLowerCase()]) setTool(keys[e.key.toLowerCase()]);
      if (e.key === 'Enter') {
        const sel = live.current.nodes.find((n) => n.selected);
        if (sel && ['doc', 'image', 'media', 'web'].includes(sel.type!)) open(sel.id);
        else if (sel?.type === 'step' && !stepId && !e.shiftKey) openStep(sel.id);
        else if (sel) editar(sel);
        else { const ed = live.current.edges.find((x) => x.selected); if (ed) setEditing(ed.id); }
      }
    };
    const up = (e: KeyboardEvent) => { if (e.key === ' ') setSpaceHeld(false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [focus, menu, close, undo, redo, rf, setNodes, open, setEditing, present, view, search, share, goSlide, stopPresent, tool, stepId, backToParent, duplicate, openStep, copyStyle, pasteStyle, arrange, grid, objSnap, setSettings, exportOpen, keysOpen, checkpoint, say, setTool, readOnly]);

  /* ---------- Derivados ---------- */
  const selected = nodes.filter((n) => n.selected);
  const selStep = selected.length === 1 && selected[0].type === 'step' ? selected[0] : null;
  const titleOf = useCallback((id: string, handle?: string | null) => {
    const n = nodes.find((x) => x.id === id);
    if (!n) return '';
    const d = n.data as Record<string, unknown>;
    if (n.type === 'decision') return `${d.title}${handle ? '' : ''}`;
    if (n.type === 'milestone') return `Marco: ${d.title} · ${String(d.date).toLowerCase()}`;
    return String(d.title ?? d.text ?? '');
  }, [nodes]);

  const flowText = (id: string, dir: 'in' | 'out') => {
    const list = edges.filter((e) => !e.data?.attach && (dir === 'in' ? e.target === id : e.source === id));
    if (!list.length) return dir === 'in' ? 'Início da fase' : 'Fim da fase';
    return list.map((e) => {
      const other = dir === 'in' ? e.source : e.target;
      const t = titleOf(other);
      if (dir === 'in' && e.data?.label && e.data.label !== 'VOLTA') return `${t.replace(/\?$/, '')}? (${e.data.label})`.replace('??', '?');
      if (dir === 'out' && e.data?.label === 'VOLTA') return `Volta para ${t}`;
      return t;
    }).join(' · ');
  };

  const flowSteps = useMemo(() => {
    if (!focus) return [];
    const st = nodes.find((n) => n.id === focus.stepId);
    const parent = st?.parentId;
    return nodes.filter((n) => n.type === 'step' && n.parentId === parent).sort((a, b) => Number((a.data as StepData).n) - Number((b.data as StepData).n));
  }, [focus, nodes]);

  const focusNode = focus ? nodes.find((n) => n.id === focus.id) : null;
  const usedIn = focusNode
    ? nodes.filter((n) => n.type === 'step').flatMap((s) => {
      const a = (s.data as StepData).attachments.find((x) => x.ref === focusNode.id);
      return a ? [{ step: s, meta: a.meta }] : [];
    }).sort((a, b) => Number((a.step.data as StepData).n) - Number((b.step.data as StepData).n))
    : [];

  const onCrop = (page: number) => {
    if (!focusNode) return;
    const stepId = focus?.stepId;
    const pos = { x: focusNode.position.x + 300, y: focusNode.position.y + 20 };
    const n: TramaNode = { id: uid(), type: 'image', position: pos, parentId: focusNode.parentId, data: { title: `Figura ${page} · Não se aplica`, sourceDoc: focusNode.id, sourcePage: page } };
    const es: TramaEdge[] = stepId ? [{ id: uid(), source: n.id, target: stepId, sourceHandle: 't', targetHandle: 'b', type: 'flow', data: { attach: true } }] : [];
    addNodes([n], es, false);
    if (stepId) {
      setNodes((ns) => ns.map((x) => (x.id === stepId ? { ...x, data: { ...x.data, attachments: [...(x.data as StepData).attachments, { kind: 'image', title: `Figura ${page} · Não se aplica`, meta: `ORIGEM PÁG. ${page}`, ref: n.id }] } } : x)));
    }
    say(`Card de imagem criado e ligado à pág. ${page}`);
  };

  const onCropImage = async (dataUrl: string, page: number) => {
    if (!focusNode) return;
    const stepId = focus?.stepId;
    const blob = await (await fetch(dataUrl)).blob();
    const title = `Recorte pág. ${page} · ${String((focusNode.data as { title?: string }).title ?? '').replace(/\.pdf$/i, '')}`;
    const url = await storeFile(blob, `recorte-pag-${page}.png`);
    const n: TramaNode = { id: uid(), type: 'image', position: { x: focusNode.position.x + 300, y: focusNode.position.y + 20 }, parentId: focusNode.parentId, data: { title, url, sourceDoc: focusNode.id, sourcePage: page } };
    const es: TramaEdge[] = stepId ? [{ id: uid(), source: n.id, target: stepId, sourceHandle: 't', targetHandle: 'b', type: 'flow', data: { attach: true } }] : [];
    addNodes([n], es, false);
    if (stepId) setNodes((ns) => ns.map((x) => (x.id === stepId ? { ...x, data: { ...x.data, attachments: [...(x.data as StepData).attachments, { kind: 'image', title, meta: `ORIGEM PÁG. ${page}`, ref: n.id }] } } : x)));
    say(`Card de imagem criado a partir da pág. ${page}`);
  };

  const onAnnotate = (a: Annotation) => {
    if (!focusNode) return;
    update(focusNode.id, { notes: [...(((focusNode.data as { notes?: Annotation[] }).notes) ?? []), a] });
  };

  const pick = (id: string, marcar = true) => {
    if (modoFio === 'puxar') { useFio.getState().mudar({ de: id, ate: undefined }); return; } // buscou com o fio na mão: puxa o dele
    const internal = rf.getInternalNode(id);
    if (marcar) setNodes((ns) => ns.map((n) => ({ ...n, selected: n.id === id })));
    if (internal) {
      const { x, y } = internal.internals.positionAbsolute, w = internal.measured.width ?? (Number(internal.width) || 280), h = internal.measured.height ?? (Number(internal.height) || 100);
      if (internal.type === 'mutirao') {
        // A decisão fica no pé do mutirão: ele entra inteiro no espaço livre, sem o minimapa nem os painéis por cima.
        const direita = (sel: string) => { const el = document.querySelector<HTMLElement>(sel); return el?.offsetParent ? el.getBoundingClientRect().right : 0; };
        const esq = Math.max(24, direita('.structure-panel') + 12, direita('.react-flow__minimap') + 12), dir = window.innerWidth - 24;
        const zoom = Math.max(0.6, Math.min(1, Math.max(rf.getZoom(), 0.86), (dir - esq) / w, (window.innerHeight - 142) / h));
        const meio = w * zoom <= dir - esq + 1 ? (esq + dir - window.innerWidth) / 2 : 0;
        // Turma grande não cabe inteira: fica à vista o pé, que é onde a pessoa decide.
        const alto = h * zoom > window.innerHeight - 141 ? y + h - (window.innerHeight / 2 - 78) / zoom : y + h / 2 + 7 / zoom;
        rf.setCenter(x + w / 2 - meio / zoom, alto, { zoom, duration: reduce ? 0 : 380 });
      } else rf.setCenter(x + w / 2, y + h / 2, { zoom: Math.max(rf.getZoom(), 0.86), duration: reduce ? 0 : 380 });
    }
  };

  /** Quem pediu para ver um elemento quer o quadro, não a janela ou a tela cheia que estava na frente. O endereço já troca a vista. */
  const soMapa = () => {
    setView3d(false); setCrmId(null); setCenaId(null); setStudio(null); setCardAberto(null); setJanela(null); setFocus(null); setSearch(false);
    useLiveView.getState().hide();
    window.dispatchEvent(new Event('trama:recolher'));
  };

  // Links de outras telas: ?node=<id> abre o material ou centraliza o item. Com &ver, só leva até ele: nada é marcado nem
  // aberto, e o tracejado respira para mostrar qual é.
  const deepLink = useRef(params.get('node'));
  // O mesmo vale para quem já está neste quadro (o aviso de um novelo, a busca). Trocar só um filtro da tela não conta.
  const { key: ida } = useLocation(), jeito = useNavigationType();
  useEffect(() => { const n = params.get('node'); if (n && jeito === 'PUSH') deepLink.current = n; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ida]);
  useEffect(() => {
    const id = deepLink.current;
    if (!id) return;
    // Só esquece o pedido quando ele acontece: um redesenho neste meio tempo refaz a espera em vez de cancelar a ida.
    const t = window.setTimeout(() => {
      deepLink.current = null;
      const n = live.current.nodes.find((x) => x.id === id);
      if (!n) return;
      soMapa();
      if (params.has('ver')) {
        pick(id, false);
        if (!reduce) window.setTimeout(() => document.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"]`)?.animate([{ outlineOffset: '4px' }, { outlineOffset: '16px' }, { outlineOffset: '4px' }], { duration: 620, iterations: 2, easing: 'ease-in-out' }), 420);
      } else if (['doc', 'image', 'media'].includes(n.type!)) open(id);
      else pick(id);
    }, 250);
    return () => window.clearTimeout(t);
  });

  if (!space || (stepId && !parentStep)) {
    return (
      <div className="grid-bg canvas-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="row t2">Espaço não encontrado. <Link to="/" className="btn">Voltar para Espaços</Link></div>
      </div>
    );
  }

  const empty = nodes.length === 0;
  const daFrota = nodes.filter((n) => n.type === 'dev' && (n.data as { kind?: string }).kind === 'frota'), cardsFrota = daFrota.length ? JSON.stringify(daFrota.map((n) => [n.id, (n.data as { root?: string }).root ?? ''])) : '';
  const create = tool !== 'v' && tool !== 'h' && tool !== 'c' && tool !== 'x' && tool !== 'k';
  const styleTypes = panelTypes(selected, tool);
  const showStyle = view === 'mapa' && !pecaJornada && !jornadaTexto && !empty && !zen && present == null && !focus && !aiOpen && !libOpen && styleTypes.length > 0 && !(selStep && selected.length === 1);
  const pan = tool === 'h' || spaceHeld;
  const drafts = nodes.filter((n) => isDraft(n));
  const pendingTurn = turns.some((t) => t.status === 'draft');
  const materials = nodes.filter((n) => MATERIAL.has(n.type!) && !isDraft(n));
  // 0.21: a barra de cima, as ferramentas e a Estrutura aparecem desde o quadro vazio.
  const showChrome = true;
  const convert = (id: string, type: string, data: Record<string, unknown>, size?: { width: number; height: number }) => {
    checkpoint();
    setNodes((ns) => ns.map((x) => (x.id === id ? { ...x, type: type as TramaNode['type'], data, ...(size ?? {}) } : x)));
  };
  const trocar = (id: string, novos: TramaNode[], ligas: TramaEdge[]) => {
    checkpoint();
    setNodes((ns) => ns.flatMap((x) => (x.id === id ? novos.map((n) => ({ ...n, selected: true })) : [x.selected ? { ...x, selected: false } : x])));
    setEdges((es) => [...es.filter((e) => e.source !== id && e.target !== id), ...ligas]);
  };
  const openCtx = (e: { preventDefault: () => void; clientX: number; clientY: number }, n?: TramaNode) => {
    e.preventDefault();
    if (view !== 'mapa' || present != null || focus) return;
    setMenu(null); setCfg(null);
    if (n && n.type !== 'phase') {
      // Botão direito num card fora da seleção: seleciona só ele.
      if (!n.selected) setNodes((ns) => ns.map((q) => (q.selected === (q.id === n.id) ? q : { ...q, selected: q.id === n.id })));
      // numa parte da jornada, o menu começa pelas ações dela; no fundo do card, é do card
      if (n.type === 'jornada' && !readOnly) { const p = parteEm((e as { target?: EventTarget | null }).target); if (p) escolher(n.id, p); else sairDaJornada(); }
      setCtxMenu({ x: e.clientX, y: e.clientY, id: n.id });
    } else setCtxMenu({ x: e.clientX, y: e.clientY, id: null });
  };
  const comentariosAqui = comentariosUI.aberto && comentariosUI.espaco === spaceId;
  const ctxAct = (a: CtxAction) => {
    const at = ctxMenu ?? cfg;
    const id = ctxMenu?.id ?? cfg?.id ?? null;
    if (a === 'config' && id && ctxMenu) { setCfg({ id, x: ctxMenu.x, y: ctxMenu.y }); setCtxMenu(null); }
    else if (a === 'edit' && id) { const n = nodes.find((x) => x.id === id); if (n) editar(n); else setEditing(id); }
    else if (a === 'open' && id) { const n = nodes.find((x) => x.id === id); if (n?.type === 'step') void openStep(id); else void open(id); }
    else if (a === 'fio' && id) puxarFio(id);
    else if (a === 'ai') useChatUI.getState().toggle(true);
    else if (a === 'comment' && id) useComentariosUI.getState().abrir(spaceId, { tipo: 'elemento', id, espaco: spaceId });
    else if (a === 'duplicate') duplicate();
    else if (a === 'copy') document.execCommand('copy');
    else if (a === 'library' || a === 'front' || a === 'back' || a === 'lock' || a === 'unlock' || a === 'delete') arrange(a);
    else if (a === 'all') setNodes((ns) => ns.map((n) => ({ ...n, selected: n.type !== 'phase' })));
    else if (a === 'fit') rf.fitView({ padding: margemLivre(), duration: reduce ? 0 : 520 });
    else if (a === 'templates') setTplOpen(true);
    else if (at && (a === 'create' || a === 'note')) {
      const flow = rf.screenToFlowPosition({ x: at.x, y: at.y });
      if (a === 'note') { const n = makeNode('note', { x: flow.x - 20, y: flow.y - 20 }); addNodes([n]); setEditing(n.id); }
      else setMenu({ flow });
    } else if (a === 'paste') {
      void navigator.clipboard?.readText().then((text) => {
        if (!text) { say('Nada para colar', false); return; }
        const dt = new DataTransfer(); dt.setData('text/plain', text);
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt }));
      }).catch(() => say('Use Ctrl+V para colar', false));
    }
  };
  const ctx = { presenting: present != null || contando, open: (id: string) => { open(id); }, update, checkpoint, resized, openStep, phaseAction, reshape, spaceId, boardKey, spawn, duplicate: (id: string) => duplicate([id]), remove: removeOne, toggleBranch, convert, trocar, insert: (ns: TramaNode[], es: TramaEdge[] = []) => addNodes(ns, es, false), pipe: pipeOp };

  return (
    <CanvasCtx.Provider value={ctx}>
      <div
        ref={rootRef}
        className={`canvas-root grid-bg ui ${stepId ? 'enter-zoom' : ''} ${leaving ? 'leaving' : ''} ${far ? 'z-far' : ''} ${zoomedOut ? 'z-longe' : ''} ${pan ? 'space-pan' : ''} ${tool === 'h' ? 'tool-h' : ''} ${create ? 'tool-create' : ''} ${tool === 'c' ? 'show-ports' : ''} ${hovered && !focus && !modoFio ? 'dim-others' : ''} ${present != null || contando ? 'presenting' : ''} ${modoFio ? 'puxando' : ''} ${contando ? 'contando' : ''} ${modoFio === 'escrever' ? 'escrevendo' : ''} ${zen ? 'zen' : ''} ${readOnly ? 'read-only' : ''} ${grid ? 'snap-grid' : ''} tool-${tool}`}
        onMouseMove={(e) => { mouse.current = { x: e.clientX, y: e.clientY }; }}
        onPointerDownCapture={fioDown}
        onWheelCapture={rodaNaFase}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (view === 'mapa') ingest(Array.from(e.dataTransfer.files), [], { x: e.clientX, y: e.clientY }); }}
      >
        <EdgeMarkers />
        <PreviaNovelos chave={boardKey} />
        {readOnly && <div className="ro-banner">Somente leitura · seu papel é Leitor</div>}
        <ReactFlow<TramaNode, TramaEdge>
          nodes={shownNodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={handleNodesChange}
          snapToGrid={grid}
          snapGrid={[20, 20]}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
          onBeforeDelete={async ({ nodes: dn, edges: de }) => { checkpoint(); const q = dn.length + de.length; if (q) say(q === 1 ? 'Apagado' : `${q} itens apagados`); return true; }}
          elevateNodesOnSelect={false}
          onNodeDragStart={(_, __, pegos) => { checkpoint(); const ids = new Set(pegos.map((n) => n.id)); setNodes((ns) => paraFrenteAoPegar(ns, ids)); }}
          onNodeDragStop={(_, segurado, soltos) => {
            pipeSoltou(soltos, segurado);
            // o menor sempre por cima de um maior em que encosta: nada some debaixo de outro card
            const ids = new Set(soltos.map((n) => n.id));
            setNodes((ns) => empilharAoSoltar(ns, ids, (n) => {
              const i = rf.getInternalNode(n.id);
              return { x: i?.internals.positionAbsolute.x ?? n.position.x, y: i?.internals.positionAbsolute.y ?? n.position.y, w: i?.measured.width ?? n.measured?.width ?? n.width ?? 240, h: i?.measured.height ?? n.measured?.height ?? n.height ?? 80 };
            }));
          }}
          onNodeMouseEnter={(_, n) => n.type !== 'phase' && setHovered(n.id)}
          onNodeMouseLeave={() => setHovered(null)}
          onPaneClick={onPaneClick}
          onNodeContextMenu={(e, n) => openCtx(e, n)}
          onPaneContextMenu={(e) => openCtx(e as React.MouseEvent)}
          onSelectionContextMenu={(e, ns) => openCtx(e, ns[0])}
          {...dedoParado(openCtx)}
          onDoubleClick={(e) => {
            if (readOnly) return;
            // Duplo clique no vazio cria uma nota já em edição.
            const t = e.target as HTMLElement;
            const onPane = t.classList.contains('react-flow__pane') || (t.classList.contains('phase-frame') && !t.closest('.phase-hd'));
            if (tool !== 'v' || !onPane) return;
            const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
            const n = makeNode('note', { x: p.x - 140, y: p.y - 36 });
            addNodes([n]);
            setEditing(n.id);
          }}
          zoomOnDoubleClick={false}
          onNodeClick={(e, n) => { if (n.type === 'phase') onPaneClick(e); else selectGroup(n, e.shiftKey); }}
          connectionMode={ConnectionMode.Loose}
          defaultViewport={board.viewport ?? { x: 300, y: 76, zoom: 0.86 }}
          minZoom={0.1}
          proOptions={{ hideAttribution: true }}
          // 0.40: só desenha o que está na tela (espaço grande custa quase o mesmo que um pequeno)
          onlyRenderVisibleElements={!desenharTudo && !SEM_CORTE}
          maxZoom={3}
          panOnScroll
          zoomOnScroll={false}
          zoomOnPinch
          panOnDrag={pan || modoFio ? true : [1]}
          selectionOnDrag={!pan && !modoFio && tool === 'v'}
          elementsSelectable={!modoFio}
          selectionMode={SelectionMode.Partial}
          nodesDraggable={!pan && !modoFio && !readOnly && tool !== 'c'}
          nodesConnectable={!readOnly && !modoFio}
          deleteKeyCode={readOnly || modoFio || cardAberto || janela || casaAberta ? null : ['Backspace', 'Delete']}
          multiSelectionKeyCode="Shift"
          connectionLineStyle={{ stroke: 'var(--accent-line)', strokeWidth: 1.5 }}
        >
          {!empty && board.presence?.map((c) => (
            <ViewportPortal key={c.who}>
              <div className="remote-cursor" style={{ transform: `translate(${c.x}px, ${c.y}px)` }}>
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 4 7 17 2.5-7.5L21 11z" fill="var(--ink)" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></svg>
                <span className="name"><PersonName id={c.who} /></span>
              </div>
            </ViewportPortal>
          ))}
          {guides && (
            <ViewportPortal>
              {guides.v.map((x) => <div key={'v' + x} className="snap-guide v" style={{ transform: `translate(${x}px, -100000px)` }} />)}
              {guides.h.map((y) => <div key={'h' + y} className="snap-guide h" style={{ transform: `translate(-100000px, ${y}px)` }} />)}
            </ViewportPortal>
          )}
          {!empty && !zen && <MapAndZoom phases={nodes.filter((n) => n.type === 'phase').length} />}
          {menu && <FantasmaCriar onde={ondeNasce} de={menu.from} />}
          {cardsFrota && <PulsosDaFrota cards={cardsFrota} />}
          {view === 'mapa' && present == null && !focus && <MarcasComentarios espaco={spaceId} onAbrir={(id) => useComentariosUI.getState().abrir(spaceId, { tipo: 'elemento', id, espaco: spaceId })} />}
          {view === 'mapa' && present == null && !focus && selected.length > 0 && !pecaJornada && !selected.some((n) => n.dragging || n.id === jornadaTexto) && (
            <NodeToolbar nodeId={selected.map((n) => n.id)} position={Position.Top} offset={14} isVisible>
              <SelectionBar nodes={selected} onPatch={patchSelected} onDuplicate={() => duplicate()} onDelete={removeSelected}
                onOpen={() => open(selected[0].id)} onLive={() => goLive(selected[0].id)} onOpenStep={() => openStep(selected[0].id)} onEdit={() => editar(selected[0])}
                onFio={selected.length === 1 && edges.some((e) => e.source === selected[0].id || e.target === selected[0].id) ? () => puxarFio(selected[0].id) : undefined} />
            </NodeToolbar>
          )}
          {view === 'mapa' && present == null && !focus && selected.length === 1 && !selected[0].dragging && SPAWNABLE.has(selected[0].type!) && !(selected[0].data as { locked?: boolean }).locked && (
            (['r', 'b', 'l'] as const).map((side) => (
              <NodeToolbar key={side} nodeId={selected[0].id} position={side === 'r' ? Position.Right : side === 'b' ? Position.Bottom : Position.Left} offset={side === 'b' ? 16 : 14} isVisible>
                <button className="spawn-btn" aria-label="Criar elemento ligado" title="Criar elemento ligado (clique) · mesmo tipo (Shift+clique)"
                  onClick={(e) => spawn(selected[0].id, side, e.shiftKey ? sameQuick(selected[0]) : undefined)}><Icon name="plus" size={14} /></button>
              </NodeToolbar>
            ))
          )}
        </ReactFlow>
        {view === 'mapa' && <PuxarFio nodes={shownNodes} edges={edges} quadro={boardKey} readOnly={readOnly} pedirIA={openClaude} dizer={(t) => say(t, false)} porFases={slides.length ? () => { useFio.getState().soltar(); goSlide(0); } : undefined} />}
        {fio && (
          <svg className="fio-conector" aria-hidden>
            <line x1={fio.x1} y1={fio.y1} x2={fio.x2} y2={fio.y2} />
            <circle cx={fio.x2} cy={fio.y2} r={5} />
          </svg>
        )}

        {empty && view === 'mapa' ? (
          <>
            <div className="cv-float" style={{ left: '50%', top: '50%', transform: 'translate(-50%,-50%)', display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 760 }}>
              <button className="empty-act" onClick={() => fileInput.current?.click()}><Icon name="upload" />Colar ou soltar arquivos<span className="mono t3">{atalho('V')}</span></button>
              <button className="empty-act" onClick={() => {
                const c = rf.screenToFlowPosition({ x: window.innerWidth / 2 - 120, y: window.innerHeight / 2 - 40 });
                const n = makeNode('note', c); addNodes([n]); setEditing(n.id); say('Nota criada');
              }}><Icon name="note" />Criar nota<span className="mono t3">N</span></button>
              <button className="empty-act" onClick={() => fileInput.current?.click()}><Icon name="folder" />Começar a partir de materiais</button>
              <button className="empty-act" onClick={() => openClaude(stepId ? 'Prepare este workspace da etapa com roteiro, conteúdo pronto, checklist e materiais de apoio' : 'Monte o mapa completo deste espaço, com fases, etapas e conteúdo pronto')}><Icon name="spark" />Montar com IA</button>
              <button className="empty-act" onClick={() => setView('trilha')}><Icon name="route" />Ver como trilha</button>
            </div>
          </>
        ) : null}

        {showChrome && (
          <TopBar space={space} onRename={(v) => renameSpace(space.id, v)}
            step={parentStep ? { title: String((parentStep.data as StepData).title), n: String((parentStep.data as StepData).n ?? ''), onBack: backToParent } : undefined}
            people={[...new Set([me, space.owner, ...(board.presence ?? []).map((c) => c.who)])]}
            online={(board.presence ?? []).map((c) => c.who)}
            view={view} setView={setView} onSearch={() => setSearch(true)} onPresent={() => { setView('mapa'); startPresent(); }} onShare={() => setShare(true)} />
        )}

        {comentariosAqui && present == null && (
          <PainelComentarios espaco={spaceId}
            nomeAlvo={(a) => { if (a.tipo !== 'elemento') return undefined; const n = nodes.find((x) => x.id === a.id); return n ? nodeTitle(n) || kindLabel(n) : 'Elemento apagado'; }}
            onIr={(a) => { if (a.tipo === 'elemento' && nodes.some((x) => x.id === a.id)) { setView('mapa'); pick(a.id); } }} />
        )}

        {view === 'mapa' && (
          <>
            {!zen && <StructurePanel nodes={nodes} edges={edges} selectedId={selected[0]?.id ?? null} onPick={pick} onOpen={(id) => open(id)} />}
            {selStep && !far && !aiOpen && !chatOpen && !zen && (
              <Inspector
                key={selStep.id}
                node={selStep}
                phase={selStep.parentId ? String((nodes.find((n) => n.id === selStep.parentId)?.data as PhaseData | undefined)?.title ?? '') : undefined}
                space={space.name}
                flowIn={flowText(selStep.id, 'in')}
                flowOut={flowText(selStep.id, 'out')}
                materials={materials}
                onClose={() => setNodes((ns) => ns.map((n) => ({ ...n, selected: false })))}
                onOpen={(ref) => (['doc', 'image', 'media'].includes(nodes.find((n) => n.id === ref)?.type ?? '') ? open(ref, selStep.id) : pick(ref))}
                onOpenBody={() => open(selStep.id, selStep.id)}
                onUpdate={(patch) => update(selStep.id, patch)}
                onAttach={(ref) => attach(selStep.id, ref)}
                onUpload={() => { attachTo.current = selStep.id; fileInput.current?.click(); }}
                onAction={(a) => stepAction(selStep.id, a)}
              />
            )}
            {!readOnly && <Toolbar onCriar={() => abrirCriar()} criando={!!menu} tool={tool} setTool={setTool} shape={shapeKind} setShape={setShapeKind} onUpload={() => fileInput.current?.click()} onClaude={() => openClaude()} aiOn={aiOpen || chatOpen}
              onBrowse={desktop ? () => abrirLink() : undefined} onLive={newLive} onConnect={() => newEmbed()} onRecord={desktop ? () => useRec.getState().start() : undefined}
              locked={toolLock} onLock={() => setToolLock((l) => !l)} onLibrary={() => setLibOpen((o) => !o)} libOn={libOpen} onExport={() => setExportOpen(true)} onKeys={() => setKeysOpen(true)} onTemplates={() => setTplOpen(true)} />}
            <AnimatePresence>
              {showStyle && !readOnly && (
                <StylePanel key="style" sel={selected} tool={tool} defaults={drawDefaults} onStyle={applyStyle} onAct={arrange} hasStyleClip={!!styleClip} />
              )}
              {libOpen && !zen && (
                <LibraryPanel key="lib" onInsert={insertLibrary} onAddSelection={addToLibrary} canAdd={selected.some((n) => n.type !== 'phase')} onClose={() => setLibOpen(false)} />
              )}
            </AnimatePresence>
            {jornadaTexto && !readOnly && !zen && present == null && <PainelJornada />}
            {(tool === 'a' || tool === 'l') && (
              <div className="draw-layer line-layer"
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const p = { x: e.clientX, y: e.clientY }; setLineDraft({ a: p, b: p }); }}
                onPointerMove={(e) => {
                  if (!lineDraft) return;
                  let b = { x: e.clientX, y: e.clientY };
                  if (e.shiftKey) {
                    const ang = Math.round(Math.atan2(b.y - lineDraft.a.y, b.x - lineDraft.a.x) / (Math.PI / 12)) * (Math.PI / 12);
                    const len = Math.hypot(b.x - lineDraft.a.x, b.y - lineDraft.a.y);
                    b = { x: lineDraft.a.x + Math.cos(ang) * len, y: lineDraft.a.y + Math.sin(ang) * len };
                  }
                  setLineDraft({ ...lineDraft, b });
                }}
                onPointerUp={() => { if (lineDraft) finishLine(lineDraft.a, lineDraft.b, tool === 'a'); setLineDraft(null); }}>
                <svg aria-hidden="true">
                  {lineDraft && <line x1={lineDraft.a.x} y1={lineDraft.a.y} x2={lineDraft.b.x} y2={lineDraft.b.y} stroke={inkVar(drawDefaults.ink)} strokeWidth={2 * rf.getZoom()} strokeLinecap="round" />}
                </svg>
              </div>
            )}
            {tool === 'x' && (
              <div className="draw-layer eraser-layer"
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); eraseAt(e.clientX, e.clientY); }}
                onPointerMove={(e) => { if (e.buttons & 1) eraseAt(e.clientX, e.clientY); }}
                onPointerUp={finishErase} />
            )}
            {tool === 'k' && (
              <div className="draw-layer laser-layer"
                onPointerMove={(e) => { if (e.buttons & 1) { const p = { x: e.clientX, y: e.clientY, t: Date.now() }; setLaser((l) => [...l.filter((q) => p.t - q.t < 700), p]); } }}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setLaser((l) => [...l, { x: e.clientX, y: e.clientY, t: Date.now() }]); }}>
                <svg aria-hidden="true">
                  {laser.slice(1).map((p, i) => {
                    const q = laser[i];
                    if (p.t - q.t > 120) return null;
                    const age = Math.min(1, (Date.now() - p.t) / 700);
                    return <line key={p.t + ':' + i} x1={q.x} y1={q.y} x2={p.x} y2={p.y} stroke="#ff3b30" strokeOpacity={1 - age} strokeWidth={6 * (1 - age) + 1.5} strokeLinecap="round" />;
                  })}
                </svg>
              </div>
            )}
            {tool === 'p' && (
              <div className="draw-layer"
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setStroke({ pts: [{ x: e.clientX, y: e.clientY }] }); }}
                onPointerMove={(e) => { if (stroke) setStroke({ pts: [...stroke.pts, { x: e.clientX, y: e.clientY }] }); }}
                onPointerUp={() => { if (stroke) finishStroke(stroke.pts); setStroke(null); }}>
                <svg aria-hidden="true">{stroke && <path d={smoothPath(stroke.pts)} fill="none" stroke={inkVar(drawDefaults.ink)} strokeWidth={(drawDefaults.strokeWidth === 1 ? 1.5 : drawDefaults.strokeWidth === 4 ? 4.5 : 2.5) * rf.getZoom()} strokeLinecap="round" strokeLinejoin="round" />}</svg>
              </div>
            )}
          </>
        )}

        {view === 'cronograma' && (
          <Cronograma space={space} nodes={nodes} edges={edges} onUpdate={update} onNewNote={newNote}
            onPick={(id) => { setView('mapa'); window.setTimeout(() => pick(id), 60); }} />
        )}
        {view === 'rede' && (
          <RedeView spaceId={spaceId} onAbrir={(esp, quadro, ref) => {
            if (quadro === (stepId ? `${spaceId}~${stepId}` : spaceId)) { setView('mapa'); if (ref) window.setTimeout(() => pick(ref), 80); return; }
            const sub = quadro.includes('~') ? `/etapa/${quadro.slice(quadro.indexOf('~') + 1)}` : '';
            navigate(`/espacos/${esp}${sub}${ref ? `?node=${encodeURIComponent(ref)}` : ''}`);
          }} />
        )}
        {view === 'trilha' && (
          <TrilhaView key={spaceId} space={space} nodes={nodes} onUpdate={update} onMap={() => setView('mapa')}
            onOpen={(ref, stepId) => { setView('mapa'); window.setTimeout(() => open(ref, stepId), 80); }} />
        )}

        {aiOpen && view === 'mapa' && (
          <AiPanel spaceName={space.name} nodes={nodes} turns={turns} setTurns={setTurns} onMap={onMap}
            onApply={applyBatch} onDiscard={discardBatch} onReview={startReview} onClose={() => setAiOpen(false)} />
        )}

        {view === 'mapa' && drafts.length > 0 && !aiOpen && !review && !pendingTurn && present == null && (
          <div className="float pop row cv-float" style={{ left: '50%', transform: 'translateX(-50%)', top: 60, padding: '6px 6px 6px 14px', borderRadius: 12, gap: 8, zIndex: 9 }}>
            <Icon name="stack" /><span><b>{drafts.length}</b> rascunhos da IA aguardando revisão</span>
            <button className="btn p" onClick={() => applyBatch()}>Aplicar todos</button>
            <button className="btn" onClick={() => startReview()}>Revisar um a um</button>
            <button className="btn g" onClick={() => discardBatch()}>Descartar</button>
          </div>
        )}

        {review && (() => {
          const cur = nodes.find((n) => n.id === review.ids[review.i]);
          const d = (cur?.data ?? {}) as Record<string, unknown>;
          return (
            <div className="float pop row cv-float" style={{ left: '50%', transform: 'translateX(-50%)', top: 60, padding: '6px 6px 6px 14px', borderRadius: 12, gap: 8, zIndex: 9 }}>
              <span className="mono t3">ITEM {review.i + 1} DE {review.ids.length}</span>
              <span className="ell" style={{ maxWidth: 320, fontWeight: 500 }}>{String(d.title ?? d.text ?? '')}</span>
              <button className="btn p" onClick={() => reviewStep(true)}>Manter</button>
              <button className="btn" onClick={() => reviewStep(false)}>Descartar item</button>
              <button className="btn g" onClick={() => applyBatch(review.batch)}>Aplicar o resto</button>
            </div>
          );
        })()}

        {present != null && (
          <div className="float row cv-float present-bar">
            <button className="btn g i" aria-label="Fase anterior" disabled={present === 0} onClick={() => goSlide(present - 1)}><Icon name="chev-r" style={{ transform: 'scaleX(-1)' }} /></button>
            <span className="mono" style={{ padding: '0 6px' }}>{slides.length ? `FASE ${present + 1} DE ${slides.length} · ${slides[present]?.title.toUpperCase()}` : 'VISÃO GERAL'}</span>
            <button className="btn g i" aria-label="Próxima fase" disabled={present >= slides.length - 1} onClick={() => goSlide(present + 1)}><Icon name="chev-r" /></button>
            {!!board.historias?.length && <button className="btn" onClick={startPresent}><Icon name="play" />Contar a história</button>}
            <button className="btn" onClick={stopPresent}>Sair <span className="mono t3">ESC</span></button>
          </div>
        )}

        {menu && (
          <>
            <button aria-label="Fechar menu" onClick={() => setMenu(null)} style={{ position: 'absolute', inset: 0, background: 'transparent', border: 0, zIndex: 19 }} />
            <MenuCriar nasce={menuNasce} origem={menuOrigem} primeiro={nodes.some((n) => n.type === 'dev') ? 'Dev' : undefined} aoCriar={createFromMenu} aoSoltar={largarDoMenu} aoFechar={fecharMenu} aoModelos={irAosModelos} />
          </>
        )}

        <AnimatePresence>
          {ctxMenu && (
            <CtxMenu key="ctx" x={ctxMenu.x} y={ctxMenu.y} node={ctxMenu.id ? nodes.find((n) => n.id === ctxMenu.id) ?? null : null} count={selected.length} readOnly={readOnly}
              onAct={ctxAct} onColor={(c) => { patchSelected({ color: c }); setCtxMenu(null); }} onClose={() => setCtxMenu(null)} />
          )}
          {cfg && nodes.some((n) => n.id === cfg.id) && (
            <ConfigPop key="cfg" node={nodes.find((n) => n.id === cfg.id)!} x={cfg.x} y={cfg.y} onUpdate={(p) => update(cfg.id, p)} onAct={ctxAct} onClose={() => setCfg(null)} />
          )}
        </AnimatePresence>

        {toast && (
          <div className="cv-float" style={{ left: '50%', transform: 'translateX(-50%)', bottom: 'calc(var(--ilha-base, 74px) + var(--ilha-alto, 0px) + 2px)', zIndex: 1400 }}>
            <Toast text={toast.text} onUndo={toast.undo ? undo : undefined} />
          </div>
        )}

        {focus && focusNode && (
          <FocusPanel
            node={focusNode}
            from={focus.from}
            closing={focus.closing}
            step={nodes.find((n) => n.id === focus.stepId) ?? null}
            flowSteps={flowSteps}
            usedIn={usedIn}
            phaseName={String((nodes.find((n) => n.id === nodes.find((s) => s.id === focus.stepId)?.parentId)?.data as PhaseData | undefined)?.title ?? '')}
            onClose={close}
            onStep={(id) => {
              if (focusNode.type === 'step') { setFocus((f) => (f ? { ...f, stepId: id, id } : f)); return; }
              const s = nodes.find((n) => n.id === id);
              const att = s && (s.data as StepData).attachments.find((a) => a.ref && ['doc', 'image', 'media'].includes(nodes.find((n) => n.id === a.ref)?.type ?? ''));
              setFocus((f) => (f ? { ...f, stepId: id, id: att?.ref && att.ref !== f.id && !(s!.data as StepData).attachments.some((a) => a.ref === f.id) ? att.ref : f.id } : f));
            }}
            onCrop={onCrop}
            onAnnotate={onAnnotate}
            onUpdate={(patch) => update(focusNode.id, patch)}
            onCropImage={onCropImage}
          />
        )}

        {liveOpen && (() => {
          const ln = nodes.find((n) => n.id === liveOpen.id && n.type === 'web');
          return ln ? (
            <LiveScreen key={ln.id} node={ln} tab={liveOpen.tab} spaceId={spaceId} stepId={stepId ?? undefined}
              onChange={(patch) => update(ln.id, patch as Record<string, unknown>)}
              onClose={() => useLiveView.getState().hide()} onAskAI={(p) => openClaude(p)} />
          ) : null;
        })()}

        {search && <SearchPalette nodes={nodes} onPick={(id) => { setView('mapa'); window.setTimeout(() => (['doc', 'image', 'media'].includes(nodes.find((n) => n.id === id)?.type ?? '') ? open(id) : pick(id)), 60); }} onClose={() => setSearch(false)} />}
        <AnimatePresence>
          {view3d && (
            <View3D nodes={nodes} onClose={() => setView3d(false)} onUpdate={update}
              onCasa={() => {
                if (readOnly) { say('Quem só lê não cria projeto no quadro', false); return; }
                const c = casaDoQuadro(nodes, nodes.find((n) => n.type === 'room') ? 'Projeto da planta' : undefined); if (!c) return;
                const all = live.current.nodes.map((n) => { const a = rf.getInternalNode(n.id)?.internals.positionAbsolute ?? n.position; return { x: a.x + (n.measured?.width ?? n.width ?? 200), y: a.y }; });
                const n = makeNode('casa', { x: Math.max(...all.map((p) => p.x)) + 120, y: Math.min(...all.map((p) => p.y)) }, { ...c });
                addNodes([n]); setView3d(false); setCasaAberta({ id: n.id, aba: 'planta' }); setToast(null);
              }}
              onInsert={async (png, w, h) => {
                const url = await storeFile(png, 'vista-3d.png');
                const all = live.current.nodes.filter((n) => n.type !== 'phase');
                const right = all.length ? Math.max(...all.map((n) => { const a = rf.getInternalNode(n.id)?.internals.positionAbsolute ?? n.position; return a.x + (n.measured?.width ?? n.width ?? 200); })) : 0;
                const top = all.length ? Math.min(...all.map((n) => (rf.getInternalNode(n.id)?.internals.positionAbsolute ?? n.position).y)) : 0;
                const n = makeNode('image', { x: right + 120, y: top }, { title: 'Vista 3D', url });
                addNodes([{ ...n, width: Math.round(w * 0.6), height: Math.round(h * 0.6) }]);
                setView3d(false);
                say('Imagem da vista 3D inserida no quadro');
              }} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {crmId && (() => {
            const cn = nodes.find((n) => n.id === crmId && n.type === 'crm');
            if (!cn) return null;
            return <CrmStudio key={cn.id} data={cn.data as Partial<CrmData>} onClose={() => setCrmId(null)}
              onChange={(nd) => setNodes((ns) => ns.map((n) => (n.id === cn.id ? { ...n, data: { ...nd } } : n)))} />;
          })()}
        </AnimatePresence>
        <AnimatePresence>
          {janela?.k === 'tabela' && nodes.some((n) => n.id === janela.id && n.type === 'pipe') && <PipeTabela key={'t' + janela.id} faseId={janela.id} nodes={nodes} edges={edges} onClose={() => setJanela(null)} />}
          {janela?.k === 'importar' && <PipeImportar key="imp" faseId={janela.id || undefined} nodes={nodes} onClose={() => setJanela(null)} />}
          {janela?.k === 'processo' && nodes.some((n) => n.id === janela.id && n.type === 'pipe') && <EditarProcesso key={'p' + janela.id} faseId={janela.id} nodes={nodes} edges={edges} onClose={() => setJanela(null)} aplicar={editarProcesso} />}
          {janela?.k === 'regras' && nodes.some((n) => n.id === janela.id && n.type === 'pipe') && <PipeRegras key={'r' + janela.id} faseId={janela.id} nodes={nodes} onClose={() => setJanela(null)} />}
          {cardAberto && (() => {
            const cn = nodes.find((n) => n.id === cardAberto && n.type === 'pipecard');
            if (!cn) return null;
            return <PipeCardModal key={cn.id} id={cn.id} nodes={nodes} edges={edges} onClose={() => setCardAberto(null)} />;
          })()}
        </AnimatePresence>
        <AnimatePresence>
          {cenaId && (() => {
            const cn = nodes.find((n) => n.id === cenaId && n.type === 'cena');
            if (!cn) return null;
            const quiet = (patch: Partial<SceneData>) => setNodes((ns) => ns.map((n) => (n.id === cn.id ? { ...n, data: { ...n.data, ...patch } } : n)));
            return (
              <CenaStudio key={cn.id} data={cn.data as Partial<SceneData>} nodes={nodes} onChange={quiet} onClose={() => setCenaId(null)}
                onInsertImage={async (png) => {
                  const blob = await (await fetch(png)).blob();
                  const url = await storeFile(blob, 'cena-3d.png');
                  const a = rf.getInternalNode(cn.id)?.internals.positionAbsolute ?? cn.position;
                  const n = makeNode('image', { x: a.x + (cn.measured?.width ?? 640) + 80, y: a.y }, { title: `${(cn.data as SceneData).title} · 3D`, url });
                  addNodes([{ ...n, width: 640, height: 400 }]);
                  say('Imagem da cena 3D inserida ao lado');
                }} />
            );
          })()}
        </AnimatePresence>
        <AnimatePresence>
          {casaAberta && (() => {
            const cn = nodes.find((n) => n.id === casaAberta.id && n.type === 'casa');
            if (!cn) return null;
            const quiet = (patch: Partial<Casa>) => { if (!casaMexida.current) { casaMexida.current = true; checkpoint(); } setNodes((ns) => ns.map((n) => (n.id === cn.id ? { ...n, data: { ...n.data, ...patch } } : n))); };
            const aoLado = () => { const a = rf.getInternalNode(cn.id)?.internals.positionAbsolute ?? cn.position; return { x: a.x + (cn.measured?.width ?? cn.width ?? CASA_SIZE.width) + 80, y: a.y }; };
            return (
              <CasaStudio key={cn.id} data={cn.data as Partial<Casa>} abaInicial={casaAberta.aba} escuro={document.documentElement.dataset.theme === 'dark'} soVer={readOnly} doQuadro={() => casaDoQuadro(nodes, (cn.data as Casa).title)} say={(t) => say(t, false)}
                onChange={quiet}
                onClose={async (foto) => {
                  setCasaAberta(null);
                  if (!foto) return;
                  // Guardar demora: se a casa mudou nesse meio tempo, a foto já não é dela.
                  const url = await storeFile(await (await fetch(foto)).blob(), 'casa-3d.jpg');
                  setNodes((ns) => ns.map((n) => (n.id === cn.id && n.data === cn.data ? { ...n, data: { ...n.data, preview: url } } : n)));
                }}
                onImagem={async (png, title) => {
                  // A moldura nasce na proporção da imagem (6 px de borda em volta e 32 do título): cortada, a planta perderia um lado da casa.
                  const blob = await (await fetch(png)).blob(), im = await createImageBitmap(blob), alto = Math.round((628 * im.height) / im.width) + 44; im.close();
                  const url = await storeFile(blob, 'casa.png'), n = makeNode('image', aoLado(), { title, url });
                  addNodes([{ ...n, width: 640, height: alto }]);
                  say('Imagem do projeto posta ao lado');
                }}
                onPlanilha={(content, title) => {
                  const at = aoLado(), n = makeNode('app', { x: at.x, y: at.y + 420 }, { app: 'planilha', title, content });
                  addNodes([{ ...n, width: 640, height: Math.min(900, 80 + content.split('\n').length * 26) }], [{ id: uid(), source: cn.id, target: n.id, type: 'flow', data: { label: 'ORÇAMENTO', shape: 'curve', dots: true } } as TramaEdge]);
                  setCasaAberta(null);
                  say('Planilha do orçamento posta e ligada ao projeto');
                }} />
            );
          })()}
        </AnimatePresence>
        <AnimatePresence>
          {studio && (() => {
            const bn = nodes.find((n) => n.id === studio.id && n.type === 'build');
            if (!bn) return null;
            // Edições no estúdio não criam um ponto de desfazer por movimento de controle: um só ao abrir.
            const quiet = (patch: Partial<BuildData>) => setNodes((ns) => ns.map((n) => (n.id === bn.id ? { ...n, data: { ...n.data, ...patch } } : n)));
            const rightOf = (w: number) => { const a = rf.getInternalNode(bn.id)?.internals.positionAbsolute ?? bn.position; return { x: a.x + (bn.measured?.width ?? bn.width ?? 340) + 80, y: a.y, w }; };
            return (
              <BuildStudio key={bn.id} data={bn.data as Partial<BuildData>} startTab={studio.tab} dark={document.documentElement.dataset.theme === 'dark'}
                onChange={quiet}
                onClose={async (shot) => {
                  setStudio(null);
                  if (shot) { const blob = await (await fetch(shot)).blob(); const url = await storeFile(blob, 'estrutura-3d.png'); quiet({ preview: url }); }
                }}
                onInsertImage={async (png) => {
                  const blob = await (await fetch(png)).blob();
                  const url = await storeFile(blob, 'estrutura-3d.png');
                  const at = rightOf(640);
                  const n = makeNode('image', { x: at.x, y: at.y }, { title: `${(bn.data as BuildData).title} · 3D`, url });
                  addNodes([{ ...n, width: 640, height: 400 }]);
                  say('Imagem do projeto 3D inserida ao lado');
                }}
                onInsertBudget={(content, title) => {
                  const at = rightOf(520);
                  const n = makeNode('app', { x: at.x, y: at.y + 420 }, { app: 'planilha', title, content });
                  const rows = content.split('\n').length;
                  addNodes([{ ...n, width: 560, height: Math.min(900, 80 + rows * 26) }], [{ id: uid(), source: bn.id, target: n.id, type: 'flow', data: { label: 'ORÇAMENTO', shape: 'curve', dots: true } } as TramaEdge]);
                  setStudio(null);
                  say('Planilha do orçamento inserida e ligada ao projeto');
                }} />
            );
          })()}
        </AnimatePresence>
        {tplOpen && <TemplatesDialog onInsert={insertTemplate} onClose={fecharModelos} aoPecas={readOnly ? undefined : irAsPecas} aoProjeto={mapearProjeto} onAsk={desktop ? (t) => { setAiOpen(false); useChatUI.getState().ask(t, true); } : undefined} />}
        {exportOpen && <ExportDialog nodes={nodes} edges={edges} name={space.name} onClose={() => setExportOpen(false)} say={(t) => say(t, false)} unselect={unselect} />}
        {keysOpen && <ShortcutsDialog onClose={() => setKeysOpen(false)} />}
        {share && <ShareDialog space={space} nodes={nodes.map(stripRuntime)} vivos={nodes} unselect={unselect} edges={edges} historias={board.historias} raiz={!stepId} onClose={() => setShare(false)} say={(t) => say(t, false)} />}

        <input ref={fileInput} type="file" multiple hidden onChange={(e) => { ingest(Array.from(e.target.files ?? []), []); e.target.value = ''; }} />
      </div>
    </CanvasCtx.Provider>
  );
}

/* ---------- utilidades ---------- */
const CLIP = 'trama-elementos:';

/** Curva suave pelos pontos do traço (pontos médios + curvas quadráticas). */
function smoothPath(pts: { x: number; y: number }[]) {
  if (!pts.length) return '';
  if (pts.length < 3) return `M${pts[0].x} ${pts[0].y}` + pts.slice(1).map((q) => ` L${q.x} ${q.y}`).join('');
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q${pts[i].x} ${pts[i].y} ${+mx.toFixed(1)} ${+my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  return d + ` L${last.x} ${last.y}`;
}

/** Primeiro conteúdo do workspace de uma etapa: título, conteúdo escrito e cópias dos materiais anexados. */
function seedStepBoard(step: TramaNode, all: TramaNode[]): { nodes: TramaNode[]; edges: TramaEdge[] } {
  const d = step.data as StepData;
  if (step.type === 'pipecard') {
    // workspace de um card do pipe: começa com o título e um lugar para trabalhar
    const fase = all.find((n) => n.id === step.parentId);
    const pd = fase ? normPipe(fase.data as Rec0) : undefined;
    return { nodes: [
      { id: uid(), type: 'text', position: { x: 0, y: 0 }, data: { text: String((step.data as { title?: string }).title ?? 'Card'), size: 'l' } },
      { id: uid(), type: 'text', position: { x: 0, y: 46 }, data: { text: pd ? `Card do pipe ${pd.pipe} · ${pd.fase}` : 'Card do pipe', size: 's', color: 'cinza' } },
      { id: uid(), type: 'note', position: { x: 0, y: 100 }, width: 420, height: 220, data: { label: 'WORKSPACE DO CARD', text: 'Tudo o que este card precisa: fluxos, documentos, telas, outro pipe…\n\n- Duplo clique no vazio cria uma nota\n- Esc volta para o quadro', color: 'amarelo' } },
    ] as TramaNode[], edges: [] };
  }
  const nodes: TramaNode[] = [
    { id: uid(), type: 'text', position: { x: 0, y: 0 }, data: { text: d.title, size: 'l' } },
    { id: uid(), type: 'text', position: { x: 0, y: 46 }, data: { text: `Etapa ${d.n} · ${d.minutes} min`, size: 's', color: 'cinza' } },
  ];
  if (d.body) nodes.push({ id: uid(), type: 'note', position: { x: 0, y: 100 }, width: 460, height: 360, data: { label: 'CONTEÚDO DA ETAPA', text: d.body, color: 'branco' } });
  const mats = d.attachments.map((a) => all.find((n) => n.id === a.ref)).filter((n): n is TramaNode => !!n);
  mats.forEach((m, i) => nodes.push({ ...stripRuntime(m), id: uid(), parentId: undefined, position: { x: 520 + (i % 2) * 300, y: 100 + Math.floor(i / 2) * 220 }, data: structuredClone(m.data) }));
  if (!d.body && !mats.length) nodes.push({ id: uid(), type: 'note', position: { x: 0, y: 100 }, data: { label: 'COMECE AQUI', text: 'Anote, desenhe e traga materiais desta etapa.\n\n- Duplo clique no vazio cria uma nota\n- R cria formas de fluxograma, P desenha à mão\n- Esc volta para o mapa', color: 'amarelo' } });
  return { nodes, edges: [] };
}

/** A lista nova, com o que já estava escolhido ainda escolhido. */
function manterEscolha<T extends { id: string; selected?: boolean }>(antes: T[], agora: T[]): T[] {
  const s = new Set(antes.filter((x) => x.selected).map((x) => x.id));
  return s.size ? agora.map((x) => (s.has(x.id) ? { ...x, selected: true } : x)) : agora;
}
/** O texto da última cópia feita neste quadro ou em outro, só na memória. Uma marca dentro do texto poderia ser copiada por quem o lê. */
let ultimaCopia = '';
function stripRuntime(n: TramaNode): TramaNode {
  const { selected, dragging, measured, ...rest } = n as TramaNode & { measured?: unknown };
  void selected; void dragging; void measured;
  return rest as TramaNode;
}
function attachmentOf(m: TramaNode): Attachment {
  const d = m.data as Record<string, unknown>;
  const kind: Attachment['kind'] = m.type === 'doc' || m.type === 'link' ? 'doc' : m.type === 'image' ? 'image' : m.type === 'media' ? 'media' : m.type === 'checklist' ? 'checklist' : 'note';
  const meta = m.type === 'doc' ? `${d.pages ?? 1} PÁG.` : m.type === 'media' ? `${d.minutes ?? 1} MIN` : m.type === 'checklist' ? `${(d.items as unknown[] | undefined)?.length ?? 0} ITENS` : (KIND[m.type as keyof typeof KIND]?.label ?? '').toUpperCase();
  return { kind, title: String(d.title ?? (d.text ? String(d.text).slice(0, 40) : 'Material')), meta, ref: m.id };
}
function mediaDuration(url: string) {
  return new Promise<number>((res) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => res(isFinite(v.duration) ? v.duration : 60);
    v.onerror = () => res(60);
    v.src = url;
  });
}
function prettyUrl(s: string) {
  try {
    const u = new URL(s);
    const last = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() ?? '').replace(/\.[a-z0-9]+$/i, '');
    return last.length > 6 && /[a-z]/i.test(last) ? last.replace(/[-_]+/g, ' ') : u.host.replace(/^www\./, '');
  } catch { return s; }
}
