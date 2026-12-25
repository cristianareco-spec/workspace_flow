/**
 * O palco dos workspaces da Frota: mede os cartões, abre a teia do centro para fora quando a pessoa entra,
 * e desliza cada um para o lugar novo quando algo muda. A câmera é de useCamera.ts. O que aparece vem de fora, em `montar`.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Background, BackgroundVariant, ConnectionMode, ReactFlow, ReactFlowProvider, useViewportStore, type Edge, type Node, type NodeChange, type NodeTypes } from '@xyflow/react';
import { esticando } from '../../data/frotaAbertos';
import { entrada } from '../../data/frotaFios';
import type { DadosFio, XY } from '../../data/frotaTeia';
import { Icon } from '../ui';
import { useQuieto } from '../useQuieto';
import { FioTeia, type DadosFioTela } from './Fio';
import { useCamera, type Camadas } from './useCamera';

export type NoPalco = { id: string; type: string; position: XY; data: Record<string, unknown> & { altura: number }; width?: number; height?: number; dragHandle?: string; zIndex?: number };
export type FioPalco = { id: string; source: string; target: string; sourceHandle: string; targetHandle: string; type: 'fio'; data: DadosFio };
type Props = {
  montar: (alturas: Map<string, number>) => { nos: NoPalco[]; fios: FioPalco[] };
  tipos: NodeTypes; larguras: (n: NoPalco) => number;
  /** Leva a câmera até este cartão (a chave muda a cada pedido). */ mostrar?: { id: string; vez: number } | null;
  /** Leva a câmera até um grupo. `so`: ninguém pediu, então não anda se a pessoa está usando o quadro. */ juntos?: { quais: Camadas; vez: number; so?: boolean } | null;
  /** Quando não cabe tudo ao lado da conversa com a IA: do que mais importa ao menos possível. */ camadas?: Camadas;
  /** Cartões que não podem passar despercebidos: avisa quais falta mostrar. */ vigia?: { ids: string[]; longe: (quais: string[]) => void };
  /** Quantos avisos estão no alto do quadro, quando quem os põe é outro. */ avisos?: number;
  /** Acende só os fios deste cartão. */ foco?: string;
  onArrastar?: (id: string, p: XY, fim: boolean) => void; movidos?: boolean; onArrumar?: () => void;
  tocarFio?: (alvo: string, tarefa: string, jeito: 'erro' | 'espera') => void;
  /** Alguém espera a decisão da pessoa: a câmera não sai do lugar sozinha, para o botão não fugir do cursor. */ parada?: boolean;
  /** Quando nem tudo cabe, o quadro começa do alto, à esquerda, como uma página. */ doAlto?: boolean;
  /** O menor zoom que a câmera escolhe sozinha. Mais baixo que 0,4 só para quem tem cartão que se lê de longe. */ menor?: number;
  children?: React.ReactNode;
};
const FIOS = { fio: FioTeia };
/** Abaixo disto a letra dos cartões não se lê. O quadro ganha a classe `de-longe`, e cada cartão decide o que mostrar maior. */
const DE_LONGE = 0.62;
const suaviza = (x: number) => 1 - (1 - x) ** 3;

export function Palco(p: Props) { return <ReactFlowProvider><Cena {...p} /></ReactFlowProvider>; }

function Cena({ montar, tipos, larguras, mostrar, juntos, camadas, vigia, avisos = 0, foco: aceso = '', onArrastar, movidos, onArrumar, tocarFio, parada = false, doAlto = false, menor, children }: Props) {
  const zoom = useViewportStore((s) => s.transform[2]), quieto = useQuieto();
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
    for (const [id, a] of ate) { const x = L.get(id); if (x && pronto && !quieto && pegando.current !== id && esticando.id !== id && Math.hypot(x.x - a.x, x.y - a.y) > 1) de.set(id, x); else L.set(id, a); }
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
  // aberto, vale o tamanho que ele vai ter; fechado, o que a tela mediu
  const { camera, vez, andando, cob } = useCamera(caixa, nos, (n) => (n.data.aberto ? undefined : medidas.get(n.id)) ?? { width: larguras(n), height: n.data.altura }, camadas, vigia?.ids, doAlto, menor);
  const primeira = useRef(true), enquadrado = useRef('');
  useEffect(() => {
    if (!pronto || camera.ocupada() || enquadrado.current === ids || (parada && !primeira.current)) return;
    const raizes = nos.filter((n) => !fios.some((f) => f.target === n.id)).map((n) => n.id), abre = primeira.current && !quieto;
    // chega perto do centro e se afasta enquanto a teia se abre
    if (abre && raizes.length) camera.perto(raizes[0]);
    const h = window.setTimeout(() => {
      if (camera.ocupada()) return; // nesse meio tempo a câmera foi até o cartão que a pessoa abriu
      camera.quadro(primeira.current ? 1300 : 420); primeira.current = false; enquadrado.current = ids;
    }, abre ? 60 : 30);
    return () => window.clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, pronto, camera, quieto, parada]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (mostrar && pronto) camera.levar(mostrar.id); }, [mostrar?.vez, mostrar?.id, pronto]);
  // um grupo que chegou agora: espera medir os cartões novos
  const juntado = useRef(0);
  useEffect(() => {
    if (!juntos || !pronto || !medido || juntado.current === juntos.vez) return;
    juntado.current = juntos.vez; if (!juntos.so || !camera.agoraNao()) camera.juntar(juntos.quais, juntos.so);
  }, [juntos, pronto, medido, camera]);
  // abriu um cartão no lugar: a câmera vai até ele
  const abertosAntes = useRef<Set<string> | null>(null), abertosAgora = nos.filter((n) => n.data.aberto).map((n) => n.id).join('\n');
  useEffect(() => {
    const s = new Set(abertosAgora.split('\n').filter(Boolean)), antes = abertosAntes.current; abertosAntes.current = s;
    const novo = antes && [...s].find((id) => !antes.has(id)); if (novo) camera.levar(novo);
  }, [abertosAgora, camera]);
  // esticou um cartão aberto: se uma beira dele saiu da vista, a câmera traz de volta
  const tamAntes = useRef<Map<string, string> | null>(null), tamAgora = nos.filter((n) => n.data.aberto).map((n) => `${n.id}\t${larguras(n)}x${n.data.altura}`).join('\n');
  useEffect(() => {
    const m = new Map(tamAgora.split('\n').filter(Boolean).map((l) => l.split('\t') as [string, string])), antes = tamAntes.current; tamAntes.current = m;
    const mudou = antes && [...m].find(([id, t]) => antes.has(id) && antes.get(id) !== t); if (mudou) camera.mostrar(mudou[0]);
  }, [tamAgora, camera]);
  useEffect(() => { camera.espaco(); }, [cob, camera]);
  useEffect(() => { if (pronto) camera.avisou(); }, [avisos, pronto, camera]);
  useEffect(() => {
    if (!vigia || !pronto) return;
    const fora = camera.longe(); if (!fora.length) { vigia.longe(fora); return; }
    const h = window.setTimeout(() => vigia.longe(fora), 600); return () => window.clearTimeout(h); // a câmera pode já estar a caminho
  }, [vigia, vez, cob, alvos, pronto, camera]);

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
    <div ref={caixa} className={`fr-ws${mexendo || andando ? ' mexendo' : ''}${zoom < DE_LONGE ? ' de-longe' : ''}`} style={{ '--e': Math.max(1, Math.min(2, 1 / zoom)).toFixed(2) } as React.CSSProperties} onFocus={camera.focou} onPointerDownCapture={(e) => camera.tocou(e.target as Element)}>
      <ReactFlow
        nodes={nosT} edges={fiosT} nodeTypes={tipos} edgeTypes={FIOS as never} onNodesChange={mudar as never} nodesDraggable={!!onArrastar}
        onNodeDragStart={(_, n) => { pegando.current = n.id; }} onNodeDragStop={(_, n) => { pegando.current = ''; camera.soltou(); onArrastar?.(n.id, { x: Math.round(n.position.x), y: Math.round(n.position.y) }, true); }}
        onNodeMouseEnter={(_, n) => setPassou(n.id)} onNodeMouseLeave={() => setPassou('')} onMoveStart={(e) => { if (e) camera.pegou(); }} onMoveEnd={(e) => { if (e) camera.soltou(); }}
        connectionMode={ConnectionMode.Loose} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false} elementsSelectable={false} nodeDragThreshold={4} deleteKeyCode={null}
        panOnScroll zoomOnScroll={false} zoomOnPinch zoomOnDoubleClick={false} minZoom={0.2} maxZoom={1.6} proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} />
      </ReactFlow>
      <div className="fr-livre">
        <div className="float row cv-float zoom-bar tt-zoom">
          <button className="btn g i" aria-label="Diminuir zoom" onClick={() => camera.zoom(1 / 1.2)}><Icon name="minus" /></button>
          <span className="mono">{Math.round(zoom * 100)}%</span>
          <button className="btn g i" aria-label="Aumentar zoom" onClick={() => camera.zoom(1.2)}><Icon name="plus" /></button>
          <button className="btn g i" aria-label="Ver tudo" title="Ver tudo" onClick={() => camera.quadro(420, true)}><Icon name="fit" /></button>
          {movidos && <button className="btn g sm" onClick={() => { onArrumar?.(); camera.devolver(); setMedidas((m) => new Map(m)); window.setTimeout(() => camera.quadro(), 420); }} title="Voltar cada cartão ao lugar automático">Arrumar</button>}
        </div>
        {children}
      </div>
    </div>
  );
}
