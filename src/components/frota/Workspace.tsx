/**
 * Frota (0.41), modo Workspace: a teia viva. Projeto, tarefas e arquivos ligados por fios que se movem enquanto
 * o agente trabalha. Tudo o que o quadro faz também se faz aqui. A conta das posições fica em src/data/frotaTeia.ts.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Background, BackgroundVariant, ConnectionMode, Handle, Position, ReactFlow, ReactFlowProvider, getBezierPath, useReactFlow, useViewportStore, type EdgeProps, type NodeChange, type NodeProps, type OnNodesChange } from '@xyflow/react';
import type { TarefaFrota } from '../../platform';
import { montarTeia, SEM_LUGARES, type DadosFio, type NoTeia, type XY } from '../../data/frotaTeia';
import { situacao } from '../../data/frota';
import { useFrotaIA } from '../../data/frotaIA';
import { frotaReal } from '../../data/frotaStore';
import { Icon } from '../ui';
import { MotorLogo } from '../NoveloUI';
import { CartaoTarefa, Linhas } from './CartaoTarefa';
import { CartaoProposta } from './Proposta';
import { Comando } from './Comando';
import type { Rascunho } from './acoes';
import '../../styles/frota-teia.css';

type Acoes = { agora: number; aberta: string; abrir: (id: string, arquivo?: string) => void; nova: (r?: Rascunho) => void };
type No<K extends NoTeia['type']> = NodeProps & { data: Extract<NoTeia, { type: K }>['data'] & { acoes: Acoes } };
const Pontas = () => <><Handle id="e" type="source" position={Position.Left} isConnectable={false} className="tt-ponta" /><Handle id="d" type="source" position={Position.Right} isConnectable={false} className="tt-ponta" /></>;

const NoProjeto = memo(function NoProjeto({ data: d }: No<'projeto'>) {
  return (
    <section className="tt-projeto" aria-label={`Projeto ${d.nome}`}>
      <header><Icon name="folder" size={16} /><h2 className="ell" title={d.nome}>{d.nome}</h2></header>
      {d.ramo && <span className="tt-ramo ell"><Icon name="git-branch" size={12} />{d.ramo}</span>}
      <ul>
        {d.trabalhando > 0 && <li className="k-vivo"><i /><b>{d.trabalhando}</b> trabalhando</li>}
        {d.esperando > 0 && <li className="k-atencao"><i /><b>{d.esperando}</b> {d.esperando === 1 ? 'espera você' : 'esperam você'}</li>}
        {d.prontas > 0 && <li className="k-ok"><i /><b>{d.prontas}</b> no projeto</li>}
      </ul>
      {!!d.root && <button className="btn sm nodrag" disabled={!frotaReal} onClick={(e) => { e.stopPropagation(); d.acoes.nova({ root: d.root, pedido: '', agente: 'claude' }); }}><Icon name="plus" size={13} />Nova tarefa</button>}
      <Pontas />
    </section>
  );
});
const NoTarefa = memo(function NoTarefa({ data: { t, acoes } }: No<'tarefa'>) {
  return <div className="tt-tarefa"><Pontas /><CartaoTarefa t={t} agora={acoes.agora} projeto={false} ligado={acoes.aberta === t.id} onAbrir={() => acoes.abrir(t.id)} /></div>;
});
const NoProposta = memo(function NoProposta({ data: { p, acoes } }: No<'proposta'>) {
  return <div className="tt-tarefa"><Pontas /><CartaoProposta p={p} onAjustar={acoes.nova} /></div>;
});
const NoArquivo = memo(function NoArquivo({ data: d }: No<'arquivo'>) {
  const { acoes } = d;
  if (d.resto) return <div className="tt-arq tt-resto"><Pontas /><button className="nodrag" onClick={() => acoes.abrir(d.donas[0].id, '*')}>e mais {d.resto} {d.resto === 1 ? 'arquivo' : 'arquivos'}</button></div>;
  const i = d.arquivo.lastIndexOf('/') + 1, briga = d.donas.length > 1;
  return (
    <div className={`tt-arq${briga ? ' briga' : ''}${d.agora.length ? ' vivo' : ''}`} title={d.arquivo}>
      <Pontas />
      <button onClick={() => acoes.abrir(d.donas[0].id, d.arquivo)} aria-label={`Ver as mudanças em ${d.arquivo}`}>
        <span className="tt-nome"><small className="ell">{d.arquivo.slice(0, i)}</small><b className="ell">{d.arquivo.slice(i)}</b></span>
        {d.novo && <span className="tag">novo</span>}
        {!briga && <Linhas mais={d.mais} menos={d.menos} />}
      </button>
      {briga && <div className="tt-donas"><span>{d.donas.length} agentes aqui</span>{d.donas.map((t) => <button key={t.id} className="nodrag" onClick={() => acoes.abrir(t.id, d.arquivo)} title={`Ver o que “${t.titulo}” mudou aqui`} aria-label={`Ver o que “${t.titulo}” mudou aqui`}><MotorLogo a={t.agente} size={13} /></button>)}</div>}
    </div>
  );
});
const TIPOS = { projeto: NoProjeto, tarefa: NoTarefa, proposta: NoProposta, arquivo: NoArquivo };

/** Um fio. Vivo, ele se tece: a linha corre do projeto até a tarefa com o ponto coral na ponta, como no kit. */
const FioTeia = memo(function FioTeia(p: EdgeProps & { data?: DadosFio & { apagado?: boolean } }) {
  const [d] = getBezierPath({ sourceX: p.sourceX, sourceY: p.sourceY, sourcePosition: p.sourcePosition, targetX: p.targetX, targetY: p.targetY, targetPosition: p.targetPosition, curvature: 0.36 });
  const f = p.data!, ponto = { offsetPath: `path("${d}")` };
  return (
    <g className={`tt-fio j-${f.jeito}${f.vivo ? ' vivo' : ''}${f.apagado ? ' apagado' : ''}`}>
      <path d={d} className="tt-linha" />
      {f.vivo && f.jeito === 'corre' && <><path d={d} pathLength={1} className="tt-tece" /><circle r={4} className="tt-ponto" style={ponto} /></>}
      {f.vivo && f.jeito !== 'corre' && <path d={d} className="tt-passa" />}
      {f.pulso && f.vivo && f.jeito !== 'corre' ? <circle key={f.pulso} r={3.5} className="tt-pulso" style={ponto} /> : null}
    </g>
  );
});
const FIOS = { fio: FioTeia };

const CHAVE = 'trama.frota.teia';
const lerMovidos = (): Record<string, XY> => { try { const x = JSON.parse(localStorage.getItem(CHAVE) ?? '{}'); return x && typeof x === 'object' ? Object.fromEntries(Object.entries(x as Record<string, XY>).filter(([, v]) => Number.isFinite(v?.x) && Number.isFinite(v?.y))) : {}; } catch { return {}; } };
const guardarMovidos = (m: Record<string, XY>) => { try { if (Object.keys(m).length) localStorage.setItem(CHAVE, JSON.stringify(m)); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ } };
type Medida = { width: number; height: number };
type Props = { lista: TarefaFrota[]; agora: number; aberta: string; projeto: string; abrir: (id: string, arquivo?: string) => void; nova: (r?: Rascunho) => void };

export function Workspace(p: Props) { return <ReactFlowProvider><Teia {...p} /></ReactFlowProvider>; }

function Teia({ lista, agora, aberta, projeto, abrir, nova }: Props) {
  const rf = useReactFlow();
  const zoom = useViewportStore((s) => s.transform[2]);
  const propostas = useFrotaIA((s) => s.propostas);
  const [medidas, setMedidas] = useState<Map<string, Medida>>(() => new Map());
  const [movidos, setMovidos] = useState(lerMovidos);
  const [foco, setFoco] = useState('');
  const mexeu = useRef(false); // a pessoa já moveu a câmera: não tiramos ela do lugar
  const vez = useRef(0);
  const acoes = useMemo<Acoes>(() => ({ agora, aberta, abrir, nova }), [agora, aberta, abrir, nova]);
  const lugares = useRef(SEM_LUGARES); // onde cada cartão está: ninguém troca de lugar porque outro mudou
  const teia = useMemo(() => montarTeia(lista, { propostas, agora, alturas: new Map([...medidas].map(([id, m]) => [id, m.height])), movidos, lugares: lugares.current }), [lista, propostas, agora, medidas, movidos]);
  useEffect(() => { lugares.current = teia.lugares; }, [teia]);
  // posição guardada de cartão que não existe mais vai embora
  useEffect(() => { if (!lista.length) return; setMovidos((m) => { const v = new Set(teia.nos.map((n) => n.id)), n = Object.fromEntries(Object.entries(m).filter(([id]) => v.has(id))); if (Object.keys(n).length === Object.keys(m).length) return m; guardarMovidos(n); return n; }); }, [lista.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // passar o mouse (ou abrir a tarefa) acende só os fios dela
  const perto = useMemo(() => {
    const alvo = foco || (aberta ? `t:${aberta}` : '');
    if (!alvo || alvo.startsWith('r:')) return null;
    const s = new Set<string>();
    for (const f of teia.fios) if (f.source === alvo || f.target === alvo) { s.add(f.id); s.add(f.source); s.add(f.target); }
    return s.size ? s : null;
  }, [foco, aberta, teia]);
  const nos = useMemo(() => teia.nos.map((n) => ({ ...n, data: { ...n.data, acoes }, measured: medidas.get(n.id), className: `tt-no${perto && !perto.has(n.id) ? ' apagado' : ''}` })), [teia, acoes, medidas, perto]);
  const fios = useMemo(() => teia.fios.map((f) => ({ ...f, selectable: false, focusable: false, zIndex: f.data.vivo ? 1 : 0, data: { ...f.data, apagado: !!perto && !perto.has(f.id) } })), [teia, perto]);

  const enquadrar = useCallback((ms = 400) => { void rf.fitView({ duration: ms, padding: { top: '60px', bottom: '140px', left: '24px', right: '24px' }, maxZoom: 1, minZoom: 0.55 }); }, [rf]);
  // enquadra na abertura e quando a teia cresce, até a pessoa mexer na câmera
  const formato = teia.nos.map((n) => n.id).join();
  const medido = teia.nos.length > 0 && teia.nos.every((n) => medidas.has(n.id));
  const primeira = useRef(true);
  useEffect(() => {
    if (!medido || mexeu.current) return;
    const h = window.setTimeout(() => { enquadrar(primeira.current ? 0 : 400); primeira.current = false; }, 30);
    return () => window.clearTimeout(h);
  }, [formato, medido, enquadrar]);

  const mudar = useCallback((mudancas: Parameters<OnNodesChange>[0]) => {
    const l = mudancas.toArray() as NodeChange[];
    const tam = l.filter((c) => c.type === 'dimensions' && c.dimensions) as Extract<NodeChange, { type: 'dimensions' }>[];
    if (tam.length) setMedidas((m) => { const n = new Map(m); let mudou = false; for (const c of tam) { const a = n.get(c.id), b = c.dimensions!; if (a?.width !== b.width || a?.height !== b.height) { n.set(c.id, b); mudou = true; } } return mudou ? n : m; });
    const pos = l.filter((c) => c.type === 'position' && c.position) as Extract<NodeChange, { type: 'position' }>[];
    if (pos.length) setMovidos((m) => { const n = { ...m }; for (const c of pos) n[c.id] = { x: Math.round(c.position!.x), y: Math.round(c.position!.y) }; return n; });
  }, []);
  const arrumar = () => { lugares.current = SEM_LUGARES; setMovidos({}); setMedidas((m) => new Map(m)); guardarMovidos({}); mexeu.current = false; window.setTimeout(() => enquadrar(), 40); };
  const precisam = lista.filter((t) => { const s = situacao(t, agora); return s.precisa && !t.juntada; });
  const ir = () => { const t = precisam[vez.current++ % precisam.length]; mexeu.current = true; void rf.fitView({ nodes: [{ id: `t:${t.id}` }], duration: 400, maxZoom: 1.15, minZoom: 0.9, padding: 0.4 }); setFoco(`t:${t.id}`); window.setTimeout(() => setFoco(''), 1600); };

  return (
    <div className="fr-ws">
      <ReactFlow
        nodes={nos} edges={fios} nodeTypes={TIPOS as never} edgeTypes={FIOS as never} onNodesChange={mudar as never}
        onNodeDragStop={() => setMovidos((m) => { guardarMovidos(m); return m; })}
        onNodeMouseEnter={(_, n) => setFoco(n.id)} onNodeMouseLeave={() => setFoco('')}
        onMoveStart={(e) => { if (e) mexeu.current = true; }}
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
        {Object.keys(movidos).length > 0 && <button className="btn g sm" onClick={arrumar} title="Voltar cada cartão ao lugar automático">Arrumar</button>}
      </div>
      {precisam.length > 0 && <button className="float cv-float tt-ir" onClick={ir}><i />{precisam.length === 1 ? 'Ver quem espera você' : `Ver quem espera você (${precisam.length})`}<Icon name="arrow" size={13} /></button>}
      <Comando lista={lista} projeto={projeto} onAjustar={nova} onCriada={() => { mexeu.current = false; }} />
    </div>
  );
}
