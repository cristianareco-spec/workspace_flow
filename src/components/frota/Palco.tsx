/**
 * O palco dos workspaces da Frota: mede os cartões, abre a teia do centro para fora quando a pessoa entra,
 * desliza cada um para o lugar novo quando algo muda e cuida da câmera. O que aparece vem de fora, em `montar`.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Background, BackgroundVariant, ConnectionMode, ReactFlow, ReactFlowProvider, useReactFlow, useViewportStore, type Edge, type Node, type NodeChange, type NodeTypes } from '@xyflow/react';
import { entrada } from '../../data/frotaFios';
import type { DadosFio, XY } from '../../data/frotaTeia';
import { Icon } from '../ui';
import { useQuieto } from '../useQuieto';
import { FioTeia, type DadosFioTela } from './Fio';

export type NoPalco = { id: string; type: string; position: XY; data: Record<string, unknown> & { altura: number }; width?: number; height?: number; dragHandle?: string; zIndex?: number };
export type FioPalco = { id: string; source: string; target: string; sourceHandle: string; targetHandle: string; type: 'fio'; data: DadosFio };
type Props = {
  montar: (alturas: Map<string, number>) => { nos: NoPalco[]; fios: FioPalco[] };
  tipos: NodeTypes; larguras: (n: NoPalco) => number;
  /** Leva a câmera até este cartão (a chave muda a cada pedido). */ mostrar?: { id: string; vez: number } | null;
  /** Acende só os fios deste cartão. */ foco?: string;
  onArrastar?: (id: string, p: XY, fim: boolean) => void; movidos?: boolean; onArrumar?: () => void;
  tocarFio?: (alvo: string, tarefa: string, jeito: 'erro' | 'espera') => void;
  /** Alguém espera a decisão da pessoa: a câmera não sai do lugar sozinha, para o botão não fugir do cursor. */ parada?: boolean;
  children?: React.ReactNode;
};
const FIOS = { fio: FioTeia };
const suaviza = (x: number) => 1 - (1 - x) ** 3;

export function Palco(p: Props) { return <ReactFlowProvider><Cena {...p} /></ReactFlowProvider>; }

function Cena({ montar, tipos, larguras, mostrar, foco: aceso = '', onArrastar, movidos, onArrumar, tocarFio, parada = false, children }: Props) {
  const rf = useReactFlow(), zoom = useViewportStore((s) => s.transform[2]), quieto = useQuieto();
  const caixa = useRef<HTMLDivElement>(null);
  const [medidas, setMedidas] = useState<Map<string, { width: number; height: number }>>(() => new Map());
  const [passou, setPassou] = useState('');
  const { nos, fios } = useMemo(() => montar(new Map([...medidas].map(([id, m]) => [id, m.height]))), [montar, medidas]);
  const ids = nos.map((n) => n.id).sort().join('\n'); // em ordem fixa: só muda quando entra ou sai cartão
  const medido = nos.length > 0 && nos.every((n) => medidas.has(n.id));

  /* ---------- a entrada: a teia se abre do centro para fora; quem chega depois faz o mesmo ---------- */
  const [nasc, setNasc] = useState<Record<string, number>>({});
  const vistos = useRef<Set<string> | null>(null);
  const [pronto, setPronto] = useState(false), relogios = useRef(new Set<number>());
  useEffect(() => { const r = relogios.current; return () => { for (const h of r) window.clearTimeout(h); r.clear(); vistos.current = null; }; }, []);
  useLayoutEffect(() => {
    if (!medido) return;
    const antes = vistos.current, agora = nos.map((n) => n.id);
    vistos.current = new Set(agora); setPronto(true);
    if (quieto) return;
    const novos = antes ? Object.fromEntries(agora.filter((x) => !antes.has(x)).map((x, i) => [x, 260 + i * 60])) : entrada(agora, fios);
    if (!Object.keys(novos).length) return;
    setNasc((n) => ({ ...n, ...novos }));
    // cada leva termina sozinha: um cartão que chega no meio não prende os anteriores na entrada
    const h = window.setTimeout(() => { relogios.current.delete(h); setNasc((n) => Object.fromEntries(Object.entries(n).filter(([k]) => !(k in novos)))); }, Math.max(...Object.values(novos)) + 900);
    relogios.current.add(h);
    // só quando entra ou sai cartão
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, medido, quieto]);

  /* ---------- posições: cada cartão desliza para o lugar novo, e os fios vão junto ---------- */
  const lugar = useRef(new Map<string, XY>()), pegando = useRef('');
  const [pos, setPos] = useState<Map<string, XY>>(() => new Map());
  const [mexendo, setMexendo] = useState(false);
  const alvos = nos.map((n) => `${n.id}@${Math.round(n.position.x)},${Math.round(n.position.y)}`).join('\n');
  useLayoutEffect(() => {
    const de = new Map<string, XY>(), ate = new Map(nos.map((n) => [n.id, n.position])), L = lugar.current;
    for (const id of [...L.keys()]) if (!ate.has(id)) L.delete(id);
    for (const [id, a] of ate) { const x = L.get(id); if (x && pronto && !quieto && pegando.current !== id && Math.hypot(x.x - a.x, x.y - a.y) > 1) de.set(id, x); else L.set(id, a); }
    // quem interrompeu um deslize também libera os botões no fim
    let r = 0, solta = 0; const libera = () => { solta = window.setTimeout(() => setMexendo(false), 220); }, para = () => { cancelAnimationFrame(r); window.clearTimeout(solta); };
    if (!de.size) { setPos(new Map(L)); libera(); return para; }
    const t0 = performance.now(); setMexendo(true);
    const anda = (t: number) => {
      const k = Math.min(1, (t - t0) / 360), s = suaviza(k);
      for (const [id, a] of de) { const b = ate.get(id)!; L.set(id, k === 1 ? b : { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s }); }
      setPos(new Map(L));
      if (k < 1) r = requestAnimationFrame(anda); else libera();
    };
    r = requestAnimationFrame(anda);
    return para;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alvos, pronto, quieto]);

  /* ---------- câmera ---------- */
  const mexeu = useRef(false); // a pessoa já moveu a câmera: não tiramos ela do lugar
  const enquadrar = useCallback((ms = 420, quais?: string[]) => { void rf.fitView({ duration: ms, padding: { top: '64px', bottom: '140px', left: '28px', right: '28px' }, maxZoom: 1, minZoom: quais ? 0.7 : 0.4, ...(quais ? { nodes: quais.map((id) => ({ id })) } : {}) }); }, [rf]);
  const primeira = useRef(true), enquadrado = useRef('');
  useEffect(() => {
    if (!pronto || mexeu.current || enquadrado.current === ids || (parada && !primeira.current)) return;
    const raizes = nos.filter((n) => !fios.some((f) => f.target === n.id)).map((n) => n.id), abre = primeira.current && !quieto;
    // chega perto do centro e se afasta enquanto a teia se abre
    if (abre) enquadrar(0, raizes.slice(0, 1));
    const h = window.setTimeout(() => {
      if (mexeu.current) return; // nesse meio tempo a câmera foi até o cartão que a pessoa abriu
      enquadrar(quieto ? 0 : primeira.current ? 1300 : 420); primeira.current = false; enquadrado.current = ids;
    }, abre ? 60 : 30);
    return () => window.clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, pronto, enquadrar, quieto, parada]);
  const nosRef = useRef(nos); nosRef.current = nos;
  const levar = useCallback((id: string) => {
    const n = nosRef.current.find((x) => x.id === id), c = caixa.current?.getBoundingClientRect(); if (!n || !c) return;
    mexeu.current = true;
    const w = larguras(n), h = n.data.altura, z = Math.max(0.55, Math.min(1, (c.width - 80) / w, (c.height - 200) / h));
    void rf.setCenter(n.position.x + w / 2, n.position.y + h / 2 + 34 / z, { zoom: z, duration: quieto ? 0 : 420 });
  }, [rf, larguras, quieto]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (mostrar && pronto) levar(mostrar.id); }, [mostrar?.vez, mostrar?.id, pronto]);
  // abriu um cartão no lugar: a câmera vai até ele
  const abertosAntes = useRef<Set<string> | null>(null), abertosAgora = nos.filter((n) => n.data.aberto).map((n) => n.id).join('\n');
  useEffect(() => {
    const s = new Set(abertosAgora.split('\n').filter(Boolean)), antes = abertosAntes.current; abertosAntes.current = s;
    const novo = antes && [...s].find((id) => !antes.has(id)); if (novo) levar(novo);
  }, [abertosAgora, levar]);
  /** Pelo teclado, o cartão com foco vem para a vista (o quadro não rola sozinho). */
  const focou = (e: React.FocusEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.react-flow__node'), c = caixa.current?.getBoundingClientRect(); if (!el || !c || !(e.target as HTMLElement).matches(':focus-visible')) return;
    const r = (e.target as HTMLElement).getBoundingClientRect(); if (r.top >= c.top + 8 && r.bottom <= c.bottom - 130 && r.left >= c.left + 8 && r.right <= c.right - 8) return;
    caixa.current!.scrollTo(0, 0); el.closest('.react-flow')?.scrollTo(0, 0);
    mexeu.current = true; const v = rf.getViewport(); void rf.setViewport({ ...v, x: v.x + c.left + c.width / 2 - (r.left + r.right) / 2, y: v.y + c.top + (c.height - 120) / 2 - (r.top + r.bottom) / 2 }, { duration: quieto ? 0 : 260 });
  };

  /* ---------- o que vai para a tela ---------- */
  const perto = useMemo(() => {
    const alvo = passou || aceso; if (!alvo) return null;
    const s = new Set<string>(); for (const f of fios) if (f.source === alvo || f.target === alvo) { s.add(f.id); s.add(f.source); s.add(f.target); }
    return s.size && s.size < fios.length + nos.length ? s : null;
  }, [passou, aceso, fios, nos.length]);
  const nosT = useMemo(() => nos.map((n) => ({ ...n, position: pos.get(n.id) ?? n.position, measured: medidas.get(n.id), className: `tt-no${!pronto ? ' antes' : n.id in nasc ? ' nasce' : ''}${perto && !perto.has(n.id) ? ' apagado' : ''}${n.data.aberto ? ' aberto' : ''}`, zIndex: n.zIndex ?? (n.data.aberto ? 5 : 0), style: { '--d': `${nasc[n.id] ?? 0}ms` } as React.CSSProperties })) as Node[], [nos, pos, medidas, pronto, nasc, perto]);
  const fiosT = useMemo(() => fios.map((f) => ({ ...f, hidden: !pronto, selectable: false, focusable: false, zIndex: f.data.vivo ? 1 : 0, data: { ...f.data, tocar: tocarFio, apagado: !!perto && !perto.has(f.id), ...(f.target in nasc ? { nasce: Math.max(0, nasc[f.target] - 240) } : {}) } satisfies DadosFioTela })) as Edge[], [fios, pronto, nasc, perto, tocarFio]);
  const mudar = useCallback((mudancas: { toArray(): NodeChange[] }) => {
    const l = mudancas.toArray(), tam = l.filter((c) => c.type === 'dimensions' && c.dimensions) as Extract<NodeChange, { type: 'dimensions' }>[];
    if (tam.length) setMedidas((m) => { const n = new Map(m); let mudou = false; for (const c of tam) { const a = n.get(c.id), b = c.dimensions!; if (a?.width !== b.width || a?.height !== b.height) { n.set(c.id, b); mudou = true; } } return mudou ? n : m; });
    for (const c of l) if (c.type === 'position' && c.position && pegando.current === c.id) onArrastar?.(c.id, { x: Math.round(c.position.x), y: Math.round(c.position.y) }, false);
  }, [onArrastar]);

  return (
    <div ref={caixa} className={`fr-ws${mexendo ? ' mexendo' : ''}`} style={{ '--e': Math.max(1, Math.min(2, 1 / zoom)).toFixed(2) } as React.CSSProperties} onFocus={focou}>
      <ReactFlow
        nodes={nosT} edges={fiosT} nodeTypes={tipos} edgeTypes={FIOS as never} onNodesChange={mudar as never} nodesDraggable={!!onArrastar}
        onNodeDragStart={(_, n) => { pegando.current = n.id; }} onNodeDragStop={(_, n) => { pegando.current = ''; onArrastar?.(n.id, { x: Math.round(n.position.x), y: Math.round(n.position.y) }, true); }}
        onNodeMouseEnter={(_, n) => setPassou(n.id)} onNodeMouseLeave={() => setPassou('')} onMoveStart={(e) => { if (e) mexeu.current = true; }}
        connectionMode={ConnectionMode.Loose} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false} elementsSelectable={false} nodeDragThreshold={4} deleteKeyCode={null}
        panOnScroll zoomOnScroll={false} zoomOnPinch zoomOnDoubleClick={false} minZoom={0.2} maxZoom={1.6} proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} />
      </ReactFlow>
      <div className="float row cv-float zoom-bar tt-zoom">
        <button className="btn g i" aria-label="Diminuir zoom" onClick={() => { mexeu.current = true; void rf.zoomOut({ duration: 220 }); }}><Icon name="minus" /></button>
        <span className="mono">{Math.round(zoom * 100)}%</span>
        <button className="btn g i" aria-label="Aumentar zoom" onClick={() => { mexeu.current = true; void rf.zoomIn({ duration: 220 }); }}><Icon name="plus" /></button>
        <button className="btn g i" aria-label="Ver tudo" title="Ver tudo" onClick={() => { mexeu.current = false; enquadrar(); }}><Icon name="fit" /></button>
        {movidos && <button className="btn g sm" onClick={() => { onArrumar?.(); mexeu.current = false; setMedidas((m) => new Map(m)); window.setTimeout(() => enquadrar(), 420); }} title="Voltar cada cartão ao lugar automático">Arrumar</button>}
      </div>
      {children}
    </div>
  );
}
