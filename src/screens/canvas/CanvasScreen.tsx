import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ConnectionMode, ReactFlow, ReactFlowProvider, SelectionMode, ViewportPortal, useEdgesState, useNodesState, useOnSelectionChange, useOnViewportChange, useReactFlow, useViewportStore,
  type Connection, type FinalConnectionState, type OnConnectEnd, type Viewport,
} from '@xyflow/react';
import { useReducedMotion } from 'motion/react';
import { useTrama } from '../../data/store';
import { config } from '../../config';
import { type PhaseData, type StepData, type TramaEdge, type TramaNode } from '../../data/types';
import { Icon, PersonName, Toast } from '../../components/ui';
import { CanvasCtx, useCanvasUI } from './context';
import { nodeTypes } from './nodes';
import { EdgeMarkers, edgeTypes } from './edges';
import { Inspector, MapAndZoom, QuickMenu, StructurePanel, TopBar, Toolbar, type Tool } from './Chrome';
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
const uid = () => 'n-' + Math.random().toString(36).slice(2, 9);
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

function CanvasScreen({ spaceId }: { spaceId: string }) {
  const space = useTrama((s) => s.spaces.find((x) => x.id === spaceId));
  const board = useTrama((s) => s.boards[spaceId]);
  const saveBoard = useTrama((s) => s.saveBoard);
  const renameSpace = useTrama((s) => s.renameSpace);
  const me = useTrama((s) => s.me);

  const [nodes, setNodes, onNodesChange] = useNodesState<TramaNode>(board?.nodes ?? []);
  const [edges, setEdges, onEdgesChange] = useEdgesState<TramaEdge>(board?.edges ?? []);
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
    const t = window.setTimeout(() => saveBoard(spaceId, { nodes: nodes.map(stripRuntime), edges, viewport: rf.getViewport() }), 400);
    return () => window.clearTimeout(t);
  }, [nodes, edges, spaceId, saveBoard, rf]);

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
      const url = URL.createObjectURL(f);
      if (f.type.startsWith('image/')) {
        const persistent = f.size < 1_500_000 ? await toDataUrl(f) : url;
        made.push(makeNode('image', at(), { title: f.name || 'imagem-colada.png', url: persistent }));
      } else if (f.type === 'application/pdf') {
        made.push(makeNode('doc', at(), { title: f.name, pages: await countPdfPages(f), url }));
      } else if (f.type.startsWith('video/') || f.type.startsWith('audio/')) {
        made.push(makeNode('media', at(), { title: f.name, minutes: Math.max(1, Math.round((await mediaDuration(url)) / 60)), url }));
      } else {
        made.push(makeNode('doc', at(), { title: f.name, pages: 1 }));
      }
    }
    for (const t of texts) {
      const s = t.trim();
      if (!s) continue;
      if (/^https?:\/\/\S+$/.test(s)) made.push(makeNode('link', at(), { title: prettyUrl(s), url: s }));
      else made.push(makeNode('note', at(), { text: s }));
    }
    if (!made.length) return;
    addNodes(made);
    say(made.length === 1 ? '1 item colado' : `${made.length} itens colados`);
  }, [rf, makeNode, addNodes, say]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTyping(e.target) || focus) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (!files.length && !text) return;
      e.preventDefault();
      ingest(files, files.length ? [] : [text]);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [ingest, focus]);

  /* ---------- Atalhos ---------- */
  useEffect(() => {
    const keys: Record<string, Tool> = { v: 'v', h: 'h', e: 'e', d: 'd', n: 'n', t: 't', f: 'f', c: 'c' };
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const mod = e.metaKey || e.ctrlKey;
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
  }, [focus, menu, close, undo, rf, setNodes, open, setEditing]);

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

  if (!space || !board) {
    return (
      <div className="grid-bg canvas-root" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="row t2">Espaço não encontrado. <Link to="/" className="btn">Voltar para Espaços</Link></div>
      </div>
    );
  }

  const empty = nodes.length === 0;
  const create = tool !== 'v' && tool !== 'h' && tool !== 'c';
  const pan = tool === 'h' || spaceHeld;

  return (
    <CanvasCtx.Provider value={{ open: (id) => open(id), update }}>
      <div
        ref={rootRef}
        className={`canvas-root grid-bg ui ${far ? 'z-far' : ''} ${pan ? 'space-pan' : ''} ${tool === 'h' ? 'tool-h' : ''} ${create ? 'tool-create' : ''} ${tool === 'c' ? 'show-ports' : ''} ${hovered && !focus ? 'dim-others' : ''}`}
        onMouseMove={(e) => { mouse.current = { x: e.clientX, y: e.clientY }; }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); ingest(Array.from(e.dataTransfer.files), [], { x: e.clientX, y: e.clientY }); }}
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

        {empty ? (
          <>
            <Link to="/" className="empty-act cv-float" style={{ left: 12, top: 12, height: 32, fontSize: 13 }}><Icon name="chev-r" style={{ transform: 'scaleX(-1)' }} />Espaços</Link>
            <div className="cv-float" style={{ left: '50%', top: '50%', transform: 'translate(-50%,-50%)', display: 'flex', gap: 4 }}>
              <button className="empty-act" onClick={() => fileInput.current?.click()}><Icon name="upload" />Colar ou soltar arquivos<span className="mono t3">⌘V</span></button>
              <button className="empty-act" onClick={() => {
                const c = rf.screenToFlowPosition({ x: window.innerWidth / 2 - 120, y: window.innerHeight / 2 - 40 });
                const n = makeNode('note', c); addNodes([n]); setEditing(n.id); say('Nota criada');
              }}><Icon name="note" />Criar nota<span className="mono t3">N</span></button>
              <button className="empty-act" onClick={() => fileInput.current?.click()}><Icon name="folder" />Começar a partir de materiais</button>
            </div>
          </>
        ) : (
          <>
            <TopBar space={space} onRename={(v) => renameSpace(space.id, v)}
              people={[...new Set([me, space.owner, ...(board.presence ?? []).map((c) => c.who)])]}
              online={(board.presence ?? []).map((c) => c.who)} />
            <StructurePanel nodes={nodes} edges={edges} selectedId={selected[0]?.id ?? null} onPick={pick} onOpen={(id) => open(id)} />
            {selStep && !far && (
              <Inspector
                key={selStep.id}
                node={selStep}
                phase={selStep.parentId ? String((nodes.find((n) => n.id === selStep.parentId)?.data as PhaseData | undefined)?.title ?? '') : undefined}
                space={space.name}
                flowIn={flowText(selStep.id, 'in')}
                flowOut={flowText(selStep.id, 'out')}
                onClose={() => setNodes((ns) => ns.map((n) => ({ ...n, selected: false })))}
                onOpen={(ref) => (['doc', 'image', 'media'].includes(nodes.find((n) => n.id === ref)?.type ?? '') ? open(ref, selStep.id) : pick(ref))}
                onUpdate={(patch) => update(selStep.id, patch)}
              />
            )}
            <Toolbar tool={tool} setTool={setTool} onUpload={() => fileInput.current?.click()} onClaude={() => say('O painel do Claude entra na próxima etapa da construção', false)} />
          </>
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
              const s = nodes.find((n) => n.id === id);
              const att = s && (s.data as StepData).attachments.find((a) => a.ref && ['doc', 'image', 'media'].includes(nodes.find((n) => n.id === a.ref)?.type ?? ''));
              setFocus((f) => (f ? { ...f, stepId: id, id: att?.ref && att.ref !== f.id && !(s!.data as StepData).attachments.some((a) => a.ref === f.id) ? att.ref : f.id } : f));
            }}
            onCrop={onCrop}
            onAnnotate={onAnnotate}
          />
        )}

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
function toDataUrl(f: File) {
  return new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(f); });
}
async function countPdfPages(f: File) {
  // Contagem rápida pelo dicionário de páginas; o leitor completo (pdf.js) entra na etapa de PDFs.
  const text = await f.slice(0, Math.min(f.size, 8_000_000)).text();
  const m = text.match(/\/Type\s*\/Page[^s]/g);
  return m ? m.length : 1;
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
