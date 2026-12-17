import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ConnectionMode, ReactFlow, ReactFlowProvider, SelectionMode, ViewportPortal, useEdgesState, useNodesState, useOnSelectionChange, useOnViewportChange, useReactFlow, useViewportStore,
  type Connection, type FinalConnectionState, type OnConnectEnd, type Viewport,
} from '@xyflow/react';
import { useReducedMotion } from 'motion/react';
import { useTrama } from '../../data/store';
import { config } from '../../config';
import { KIND, type Attachment, type PhaseData, type StepData, type TramaEdge, type TramaNode } from '../../data/types';
import { Icon, PersonName, Toast } from '../../components/ui';
import { CanvasCtx, useCanvasUI } from './context';
import { nodeTypes } from './nodes';
import { EdgeMarkers, edgeTypes } from './edges';
import { Inspector, MapAndZoom, QuickMenu, StructurePanel, TopBar, Toolbar, type Tool, type View } from './Chrome';
import { AiPanel, type Turn } from './AiPanel';
import { Cronograma, TrilhaView, orderedPhases } from './views';
import { SearchPalette, ShareDialog } from './dialogs';
import { storeFile } from '../../platform';
import { applyDraft, isDraft, layoutMap, type AiMap } from '../../ai/map';
import { pdfPageCount } from './pdf';
import { FocusPanel, type Annotation, type Rect } from './FocusPanel';

export default function CanvasRoute() {
  const { id = '' } = useParams();
  return (
    <ReactFlowProvider key={id}>
      <CanvasScreen spaceId={id} />
    </ReactFlowProvider>
  );
}

type Snapshot = { nodes: TramaNode[]; edges: TramaEdge[] };
const EMPTY_BOARD = { nodes: [] as TramaNode[], edges: [] as TramaEdge[] };
const MATERIAL = new Set(['doc', 'image', 'media', 'link', 'checklist', 'note']);
const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

function CanvasScreen({ spaceId }: { spaceId: string }) {
  const space = useTrama((s) => s.spaces.find((x) => x.id === spaceId));
  const board = useTrama((s) => s.boards[spaceId]) ?? EMPTY_BOARD;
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
    setNodes(board.nodes);
    setEdges(board.edges);
  }, [board, setNodes, setEdges]);
  const [params, setParams] = useSearchParams();
  const view = (params.get('view') as View | null) ?? 'mapa';
  const setView = useCallback((v: View) => setParams((p) => { const n = new URLSearchParams(p); if (v === 'mapa') n.delete('view'); else n.set('view', v); n.delete('node'); return n; }, { replace: true }), [setParams]);
  const [aiOpen, setAiOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [review, setReview] = useState<{ batch?: string; ids: string[]; i: number } | null>(null);
  const [search, setSearch] = useState(false);
  const [share, setShare] = useState(false);
  const [present, setPresent] = useState<number | null>(null);
  const attachTo = useRef<string | null>(null);
  const rf = useReactFlow<TramaNode, TramaEdge>();
  const reduce = useReducedMotion();

  const [tool, setTool] = useState<Tool>('v');
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; flow: { x: number; y: number }; from: { node: string; handle: string } } | null>(null);
  const [toast, setToast] = useState<{ text: string; undo: boolean } | null>(null);
  const [focus, setFocus] = useState<{ id: string; stepId: string | null; from: Rect; prevViewport: Viewport; closing: boolean } | null>(null);
  const setHovered = useCanvasUI((s) => s.setHovered);
  const hovered = useCanvasUI((s) => s.hovered);
  const setEditing = useCanvasUI((s) => s.setEditing);
  const far = useViewportStore((s) => s.transform[2] < 0.4);
  const rootRef = useRef<HTMLDivElement>(null);
  // O zoom vai para uma variável CSS sem re-renderizar a tela (usada pela visão geral das fases).
  useOnViewportChange({ onChange: (v) => rootRef.current?.style.setProperty('--z', String(v.zoom)) });
  useEffect(() => { rootRef.current?.style.setProperty('--z', String(rf.getZoom())); }, [rf]);
  // Última etapa selecionada: clicar num material muda a seleção, mas o conteúdo deve abrir "a partir" da etapa.
  const lastStep = useRef<string | null>(null);
  useOnSelectionChange<TramaNode, TramaEdge>({ onChange: ({ nodes: sel }) => {
    if (sel.length === 1 && sel[0].type === 'step') lastStep.current = sel[0].id;
    else if (sel.length === 0) lastStep.current = null;
  } });

  /* ---------- Histórico (Desfazer) e salvamento ---------- */
  const history = useRef<Snapshot[]>([]);
  const live = useRef<Snapshot>({ nodes, edges });
  live.current = { nodes, edges };
  const checkpoint = useCallback(() => {
    history.current.push(structuredClone({ nodes: live.current.nodes.map(stripRuntime), edges: live.current.edges }));
    if (history.current.length > 60) history.current.shift();
  }, []);
  const undo = useCallback(() => {
    const snap = history.current.pop();
    if (!snap) return;
    setNodes(snap.nodes);
    setEdges(snap.edges);
    setToast(null);
  }, [setNodes, setEdges]);

  const toastTimer = useRef<number>(0);
  const say = useCallback((text: string, canUndo = true) => {
    setToast({ text, undo: canUndo });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    if (!space) return;
    const t = window.setTimeout(() => saveBoard(spaceId, { nodes: nodes.map(stripRuntime), edges, viewport: rf.getViewport() }), 400);
    return () => window.clearTimeout(t);
  }, [nodes, edges, spaceId, saveBoard, rf, space]);

  /* ---------- Criação de elementos ---------- */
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
      d = { n, title: 'Nova etapa', owner: useTrama.getState().me, minutes: 5, status: 'pending', attachments: [], ...d };
    }
    if (kind === 'decision') d = { title: 'Nova decisão?', ...d };
    if (kind === 'note') d = { text: '', ...d };
    if (kind === 'text') d = { text: '', ...d };
    return { id, type: kind, position: pos, data: d, ...(parent ? { parentId: parent.id } : {}) };
  }, [phaseAt]);

  const addNodes = useCallback((list: TramaNode[], newEdges: TramaEdge[] = [], select = true) => {
    checkpoint();
    setNodes((ns) => [...ns.map((n) => (select ? { ...n, selected: false } : n)), ...list.map((n, i) => ({ ...n, selected: select && i === list.length - 1 }))]);
    if (newEdges.length) setEdges((es) => [...es, ...newEdges]);
  }, [checkpoint, setNodes, setEdges]);

  const update = useCallback((id: string, patch: Record<string, unknown>) => {
    checkpoint();
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
  }, [checkpoint, setNodes]);

  /* ---------- Abrir conteúdo (câmera 380ms + expansão 520ms) ---------- */
  const open = useCallback(async (id: string, stepId?: string | null) => {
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
  }, [rf, reduce]);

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

  const onConnectEnd: OnConnectEnd = useCallback((event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
    if (state.isValid || !state.fromNode || !state.fromHandle) return;
    const pt = 'changedTouches' in event ? event.changedTouches[0] : event;
    const flow = rf.screenToFlowPosition({ x: pt.clientX, y: pt.clientY });
    setMenu({ x: pt.clientX + 8, y: pt.clientY - 14, flow, from: { node: state.fromNode.id, handle: state.fromHandle.id ?? 'r' } });
  }, [rf]);

  const createFromMenu = useCallback((kind: 'step' | 'decision' | 'note') => {
    if (!menu) return;
    const size = kind === 'decision' ? { w: 240, h: 84 } : { w: 280, h: 104 };
    const opposite: Record<string, string> = { r: 'l', l: 'r', t: 'b', b: 't' };
    const h = menu.from.handle;
    const at = { x: menu.flow.x - (h === 'l' ? size.w : h === 'r' ? 0 : size.w / 2), y: menu.flow.y - (h === 't' ? size.h : h === 'b' ? 0 : size.h / 2) };
    const n = makeNode(kind, at);
    addNodes([n], [{ id: uid(), source: menu.from.node, sourceHandle: h, target: n.id, targetHandle: opposite[h], type: 'flow', data: {} }]);
    setMenu(null);
    if (kind === 'note') setEditing(n.id);
    say('Elemento criado e ligado');
  }, [menu, makeNode, addNodes, say, setEditing]);

  /* ---------- Clique no vazio com ferramenta de criação ---------- */
  const onPaneClick = useCallback((e: React.MouseEvent) => {
    setMenu(null);
    const map: Partial<Record<Tool, TramaNode['type']>> = { e: 'step', d: 'decision', n: 'note', t: 'text', f: 'phase' };
    const kind = map[tool];
    if (!kind) return;
    const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    const n = makeNode(kind, kind === 'phase' ? p : { x: p.x - 20, y: p.y - 20 });
    addNodes([n]);
    if (kind === 'note' || kind === 'text') setEditing(n.id);
    setTool('v');
  }, [tool, rf, makeNode, addNodes, setEditing]);

  /* ---------- Colar e soltar arquivos ---------- */
  const mouse = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const fileInput = useRef<HTMLInputElement>(null);

  const ingest = useCallback(async (files: File[], texts: string[], screen?: { x: number; y: number }) => {
    const base = rf.screenToFlowPosition(screen ?? mouse.current);
    const made: TramaNode[] = [];
    const at = () => ({ x: base.x + made.length * 24, y: base.y + made.length * 24 });
    for (const f of files) {
      const name = f.name || (f.type.startsWith('image/') ? 'imagem-colada.png' : 'arquivo');
      const url = await storeFile(f, name);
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
      if (isTyping(e.target) || focus || view !== 'mapa') return;
      const files = Array.from(e.clipboardData?.files ?? []);
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (!files.length && !text) return;
      e.preventDefault();
      ingest(files, files.length ? [] : [text]);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [ingest, focus, view]);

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
  const startPresent = useCallback(() => {
    setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
    setAiOpen(false);
    document.documentElement.requestFullscreen?.().catch(() => {});
    window.setTimeout(() => goSlide(0), 120);
  }, [goSlide, setNodes]);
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
    const keys: Record<string, Tool> = { v: 'v', h: 'h', e: 'e', d: 'd', n: 'n', t: 't', f: 'f', c: 'c' };
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(true); return; }
      if (present != null) {
        if (e.key === 'Escape') stopPresent();
        if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); goSlide(present + 1); }
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); goSlide(present - 1); }
        return;
      }
      if (view !== 'mapa' || search || share) return;
      if (e.key === 'Escape') {
        if (focus) close();
        else if (menu) setMenu(null);
        else setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
        return;
      }
      if (focus) return;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if (mod && e.key.toLowerCase() === 'u') { e.preventDefault(); fileInput.current?.click(); return; }
      if (mod && e.key === '0') { e.preventDefault(); rf.zoomTo(1, { duration: 380 }); return; }
      if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); rf.zoomIn({ duration: 220 }); return; }
      if (mod && e.key === '-') { e.preventDefault(); rf.zoomOut({ duration: 220 }); return; }
      if (e.key === ' ' && !e.repeat) { e.preventDefault(); setSpaceHeld(true); return; }
      if (!mod && !e.altKey && keys[e.key.toLowerCase()]) setTool(keys[e.key.toLowerCase()]);
      if (e.key === 'Enter') {
        const sel = live.current.nodes.find((n) => n.selected);
        if (sel && ['doc', 'image', 'media'].includes(sel.type!)) open(sel.id);
        else if (sel) setEditing(sel.id);
      }
    };
    const up = (e: KeyboardEvent) => { if (e.key === ' ') setSpaceHeld(false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [focus, menu, close, undo, rf, setNodes, open, setEditing, present, view, search, share, goSlide, stopPresent]);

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

  const pick = (id: string) => {
    const internal = rf.getInternalNode(id);
    setNodes((ns) => ns.map((n) => ({ ...n, selected: n.id === id })));
    if (internal) {
      const { x, y } = internal.internals.positionAbsolute;
      rf.setCenter(x + (internal.measured.width ?? 280) / 2, y + (internal.measured.height ?? 100) / 2, { zoom: Math.max(rf.getZoom(), 0.86), duration: reduce ? 0 : 380 });
    }
  };

  // Links de outras telas: ?node=<id> abre o material ou centraliza o item.
  const deepLink = useRef(params.get('node'));
  useEffect(() => {
    const id = deepLink.current;
    if (!id) return;
    deepLink.current = null;
    const t = window.setTimeout(() => {
      const n = live.current.nodes.find((x) => x.id === id);
      if (!n) return;
      if (['doc', 'image', 'media'].includes(n.type!)) open(id);
      else pick(id);
    }, 250);
    return () => window.clearTimeout(t);
  });

  if (!space) {
    return (
      <div className="grid-bg canvas-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="row t2">Espaço não encontrado. <Link to="/" className="btn">Voltar para Espaços</Link></div>
      </div>
    );
  }

  const empty = nodes.length === 0;
  const create = tool !== 'v' && tool !== 'h' && tool !== 'c';
  const pan = tool === 'h' || spaceHeld;
  const drafts = nodes.filter((n) => isDraft(n));
  const pendingTurn = turns.some((t) => t.status === 'draft');
  const materials = nodes.filter((n) => MATERIAL.has(n.type!) && !isDraft(n));
  const showChrome = !empty || view !== 'mapa';

  return (
    <CanvasCtx.Provider value={{ open: (id) => open(id), update }}>
      <div
        ref={rootRef}
        className={`canvas-root grid-bg ui ${far ? 'z-far' : ''} ${pan ? 'space-pan' : ''} ${tool === 'h' ? 'tool-h' : ''} ${create ? 'tool-create' : ''} ${tool === 'c' ? 'show-ports' : ''} ${hovered && !focus ? 'dim-others' : ''} ${present != null ? 'presenting' : ''}`}
        onMouseMove={(e) => { mouse.current = { x: e.clientX, y: e.clientY }; }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (view === 'mapa') ingest(Array.from(e.dataTransfer.files), [], { x: e.clientX, y: e.clientY }); }}
      >
        <EdgeMarkers />
        <ReactFlow<TramaNode, TramaEdge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
          onBeforeDelete={async () => { checkpoint(); return true; }}
          onNodeDragStart={checkpoint}
          onNodeMouseEnter={(_, n) => n.type !== 'phase' && setHovered(n.id)}
          onNodeMouseLeave={() => setHovered(null)}
          onPaneClick={onPaneClick}
          onNodeClick={(e, n) => { if (n.type === 'phase') onPaneClick(e); }}
          connectionMode={ConnectionMode.Loose}
          defaultViewport={board.viewport ?? { x: 300, y: 76, zoom: 0.86 }}
          minZoom={0.1}
          maxZoom={3}
          panOnScroll
          zoomOnScroll={false}
          zoomOnPinch
          panOnDrag={pan ? true : [1]}
          selectionOnDrag={!pan && tool === 'v'}
          selectionMode={SelectionMode.Partial}
          nodesDraggable={!pan}
          deleteKeyCode={['Backspace', 'Delete']}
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
          {!empty && <MapAndZoom phases={nodes.filter((n) => n.type === 'phase').length} />}
        </ReactFlow>

        {empty && view === 'mapa' ? (
          <>
            <Link to="/" className="empty-act cv-float" style={{ left: 12, top: 12, height: 32, fontSize: 13 }}><Icon name="chev-r" style={{ transform: 'scaleX(-1)' }} />Espaços</Link>
            <div className="cv-float" style={{ left: '50%', top: '50%', transform: 'translate(-50%,-50%)', display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 760 }}>
              <button className="empty-act" onClick={() => fileInput.current?.click()}><Icon name="upload" />Colar ou soltar arquivos<span className="mono t3">⌘V</span></button>
              <button className="empty-act" onClick={() => {
                const c = rf.screenToFlowPosition({ x: window.innerWidth / 2 - 120, y: window.innerHeight / 2 - 40 });
                const n = makeNode('note', c); addNodes([n]); setEditing(n.id); say('Nota criada');
              }}><Icon name="note" />Criar nota<span className="mono t3">N</span></button>
              <button className="empty-act" onClick={() => fileInput.current?.click()}><Icon name="folder" />Começar a partir de materiais</button>
              <button className="empty-act" onClick={() => setAiOpen(true)}><Icon name="stack" />Montar com IA</button>
              <button className="empty-act" onClick={() => setView('trilha')}><Icon name="route" />Ver como trilha</button>
            </div>
          </>
        ) : null}

        {showChrome && (
          <TopBar space={space} onRename={(v) => renameSpace(space.id, v)}
            people={[...new Set([me, space.owner, ...(board.presence ?? []).map((c) => c.who)])]}
            online={(board.presence ?? []).map((c) => c.who)}
            view={view} setView={setView} onSearch={() => setSearch(true)} onPresent={() => { setView('mapa'); startPresent(); }} onShare={() => setShare(true)} />
        )}

        {view === 'mapa' && !empty && (
          <>
            <StructurePanel nodes={nodes} edges={edges} selectedId={selected[0]?.id ?? null} onPick={pick} onOpen={(id) => open(id)} />
            {selStep && !far && !aiOpen && (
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
            <Toolbar tool={tool} setTool={setTool} onUpload={() => fileInput.current?.click()} onClaude={() => setAiOpen((o) => !o)} aiOn={aiOpen} />
          </>
        )}

        {view === 'cronograma' && (
          <Cronograma space={space} nodes={nodes} edges={edges} onUpdate={update} onNewNote={newNote}
            onPick={(id) => { setView('mapa'); window.setTimeout(() => pick(id), 60); }} />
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
            <button className="btn" onClick={stopPresent}>Sair <span className="mono t3">ESC</span></button>
          </div>
        )}

        {menu && (
          <>
            <button aria-label="Fechar menu" onClick={() => setMenu(null)} style={{ position: 'absolute', inset: 0, background: 'transparent', border: 0, zIndex: 19 }} />
            <QuickMenu x={menu.x} y={menu.y} onPick={createFromMenu} />
          </>
        )}

        {toast && (
          <div className="cv-float" style={{ left: '50%', transform: 'translateX(-50%)', bottom: empty ? 24 : 76, zIndex: 50 }}>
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

        {search && <SearchPalette nodes={nodes} onPick={(id) => { setView('mapa'); window.setTimeout(() => (['doc', 'image', 'media'].includes(nodes.find((n) => n.id === id)?.type ?? '') ? open(id) : pick(id)), 60); }} onClose={() => setSearch(false)} />}
        {share && <ShareDialog space={space} nodes={nodes.map(stripRuntime)} edges={edges} onClose={() => setShare(false)} say={(t) => say(t, false)} />}

        <input ref={fileInput} type="file" multiple hidden onChange={(e) => { ingest(Array.from(e.target.files ?? []), []); e.target.value = ''; }} />
      </div>
    </CanvasCtx.Provider>
  );
}

/* ---------- utilidades ---------- */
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
