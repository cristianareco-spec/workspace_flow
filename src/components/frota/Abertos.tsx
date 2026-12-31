/**
 * O que se abre no Workspace da Frota: um arquivo que o agente mudou, um passo dele e os cards de código do trama
 * (editor, pastas, terminal, interface) em cima da cópia do agente. E as janelas soltas em que tudo isso cabe.
 */
import { createContext, lazy, Suspense, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ReactFlowProvider } from '@xyflow/react';
import { AnimatePresence, motion } from 'motion/react';
import { desktop, type TarefaFrota } from '../../platform';
import type { DevData } from '../../data/dev';
import type { TramaNode } from '../../data/types';
import { tempoCurto } from '../../data/frota';
import { dizPasso, recadoDoErro } from '../../data/frotaDentro';
import { encaixarCodigo, useAbertos, type Conteudo, type DadoCard, type Janela } from '../../data/frotaAbertos';
import { podeFechar } from '../../data/porSalvar';
import { CanvasCtx, useCanvasActions, type CanvasActions } from '../../screens/canvas/context';
import { Carregando } from '../MarcaMotion';
import { MotorLogo } from '../NoveloUI';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui';
import { Rotulo, Titulo } from '../Titulo';
import type { IconName } from '../icons';
import { mandar } from './acoes';
import { Diff, TarefaAberta, useDiff } from './PainelTarefa';
import { useQuieto } from '../useQuieto';
import { CobertoCtx } from './useCoberto';

const Codigo = lazy(() => import('../../screens/canvas/CodeCards').then((m) => ({ default: m.CodigoBody })));
const Pastas = lazy(() => import('../../screens/canvas/CodeCards').then((m) => ({ default: m.ArquivosBody })));
const Terminal = lazy(() => import('../../screens/canvas/DevLive').then((m) => ({ default: m.TerminalBody })));
const Pagina = lazy(() => import('../../screens/canvas/EmbedNode').then((m) => ({ default: m.Frame })));
const Telas = lazy(() => import('../telas/Telas').then((m) => ({ default: m.Telas })));
const CodigoSolto = lazy(() => import('../telas/Telas').then((m) => ({ default: m.CodigoSolto })));

/** O endereço que os cards de código entendem para a cópia de uma tarefa. */
export const copiaDe = (id: string) => `frota:${id}`;
export type Ir = { /** Na teia das tarefas, onde um cartão pode ficar preso no quadro. */ naTeia: boolean; dentroTarefa: (id: string) => void; dentroProjeto: (root: string) => void; /** O que a cópia desta tarefa mudou no funcionamento do projeto. */ mudou: (t: TarefaFrota) => void; /** As telas deste projeto, cada uma num cartão. Só existe dentro da Frota. */ telas?: (root: string) => void };
export const IrCtx = createContext<Ir>({ naTeia: true, dentroTarefa: () => {}, dentroProjeto: () => {}, mudou: () => {} });

/** Três jeitos de abrir: aqui mesmo, numa janela ou por dentro. */
export function Barrinha({ id, c, dentro, aberto }: { id: string; c?: Conteudo; dentro?: () => void; aberto?: boolean }) {
  const { abrirAqui, janela } = useAbertos.getState(), para = (f: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); f(); };
  return (
    <span className="tt-barra nodrag nopan">
      {dentro && <button onClick={para(dentro)} aria-label="Ver por dentro" title="Ver por dentro, passo a passo"><Icon name="route" size={13} /></button>}
      {c && <button onClick={para(() => janela(c, id))} aria-label="Abrir numa janela" title="Abrir numa janela"><Icon name="open" size={13} /></button>}
      <button onClick={para(() => abrirAqui(id, !aberto))} aria-label={aberto ? 'Recolher' : 'Abrir aqui'} title={aberto ? 'Recolher' : 'Abrir aqui'}><Icon name={aberto ? 'shrink' : 'expand'} size={13} /></button>
    </span>
  );
}

/* ---------- cards de código do trama, na cópia do agente ou no projeto ---------- */
function CardTrama({ id, d, de, mudar, fechar }: { id: string; d: DadoCard; de: string; mudar: (x: Partial<DadoCard>) => void; fechar: () => void }) {
  const vazio = useCanvasActions();
  const acoes = useMemo<CanvasActions>(() => ({
    ...vazio,
    update: (i, x) => (i === id ? mudar(x as Partial<DadoCard>) : useAbertos.getState().mudarCard(i, x as Partial<DadoCard>)),
    remove: (i) => (i === id ? fechar() : useAbertos.getState().fechar(i)),
    insert: (l: TramaNode[]) => { for (const n of l) abrirCard(n, de); },
  }), [vazio, id, de, mudar, fechar]);
  const nada = () => undefined;
  return (
    <CanvasCtx.Provider value={acoes}>
      <div className={`el dv-el dv-${d.kind} dark jn-card nodrag nopan nowheel`}>
        <Suspense fallback={<Carregando texto="Abrindo" />}>
          {d.kind === 'codigo' ? <Codigo id={id} d={d as DevData} /> : d.kind === 'arquivos' ? <Pastas id={id} d={d as DevData} /> : d.kind === 'terminal' ? <Terminal id={id} d={d as DevData} onLive={nada} /> : d.url ? <Pagina url={d.url} live big partition="persist:trama-local" /> : null}
        </Suspense>
      </div>
    </CanvasCtx.Provider>
  );
}
/** O que um card de código quer pôr no quadro vira janela aqui. Arquivo da mesma pasta entra no editor já aberto. */
function abrirCard(n: TramaNode, de: string) {
  const st = useAbertos.getState(), url = (n.data as { url?: string }).url, d = (n.type === 'embed' ? { kind: 'interface', title: 'Interface', url } : n.data) as DadoCard;
  if (n.type !== 'dev' && n.type !== 'embed') return;
  const ja = st.janelas.find((j) => j.c.k === 'card' && j.c.d.kind === d.kind && (d.kind === 'interface' ? j.c.d.url === d.url : j.c.d.root === d.root && d.kind !== 'terminal'));
  if (ja && ja.c.k === 'card') { const tabs = ja.c.d.tabs ?? []; if (d.file) st.mudarCard(ja.id, { file: d.file, line: d.line, tabs: tabs.includes(d.file) ? tabs : [...tabs, d.file] }); st.frente(ja.id); return; }
  st.janela({ k: 'card', de, d });
}
export const abrirEditor = (root: string, file: string, de: string, line?: number) => abrirCard({ id: '', type: 'dev', position: { x: 0, y: 0 }, data: { kind: 'codigo', title: file.split('/').pop() ?? file, root, file, line, tabs: [file] } } as unknown as TramaNode, de);
export const abrirPastas = (root: string, de: string) => abrirCard({ id: '', type: 'dev', position: { x: 0, y: 0 }, data: { kind: 'arquivos', title: 'Arquivos', root } } as unknown as TramaNode, de);
/** `usar: 'bibliotecas'`: o terminal já abre instalando de novo o que o projeto usa. */
export const abrirTerminal = (root: string, de: string, usar?: 'bibliotecas') => abrirCard({ id: '', type: 'dev', position: { x: 0, y: 0 }, data: { kind: 'terminal', title: usar ? 'Instalar as bibliotecas' : 'Terminal', preset: 'shell', root, auto: true, ...(usar ? { usar } : {}) } } as unknown as TramaNode, de);

/* ---------- um arquivo que o agente mudou ---------- */
const idEditor = (tarefa: string, arquivo: string) => `ed-${tarefa}-${arquivo.replace(/[^\w]/g, '_')}`;
/** As tarefas que mexeram neste arquivo: a pedida e as outras do projeto ainda abertas. */
const donasDe = (lista: TarefaFrota[], t: TarefaFrota, arquivo: string) => lista.filter((x) => x.root === t.root && (x.id === t.id || (!x.juntada && x.arquivos?.some((a) => a.arquivo === arquivo))));
export function ArquivoAberto({ donas, id, arquivo, ferramentas, semTitulo }: { donas: TarefaFrota[]; id: string; arquivo: string; ferramentas?: React.ReactNode; semTitulo?: boolean }) {
  const [quem, setQuem] = useState(id), t = donas.find((x) => x.id === quem) ?? donas[0], navigate = useNavigate();
  const [editar, setEditar] = useState(false), lido = useDiff(t, arquivo, editar);
  const [d, setD] = useState<DadoCard>(() => ({ kind: 'codigo', title: arquivo.split('/').pop() ?? arquivo, file: arquivo, tabs: [arquivo] }));
  useEffect(() => { setQuem(id); }, [id, arquivo]);
  const mudar = useMemo(() => (x: Partial<DadoCard>) => setD((y) => ({ ...y, ...x })), []), fechar = useMemo(() => () => setEditar(false), []);
  if (!t) return null;
  const i = arquivo.lastIndexOf('/') + 1, dado = { ...d, root: copiaDe(t.id) };
  return (
    <>
      <header className="fr-ph ar-hd">
        {!semTitulo && <div className="fr-ph-t"><Titulo n={2} grande tom="codigo" icone="doc" title={arquivo} dica={arquivo.slice(0, i)}>{arquivo.slice(i)}</Titulo>{ferramentas}</div>}
        <div className="ar-ops">
          {!t.juntada && <div className="seg" role="tablist" aria-label="Jeito de ver">{([['Mudanças', false], ['Editar', true]] as const).map(([n, v]) => <button key={n} role="tab" aria-selected={editar === v} className={editar === v ? 'on' : ''} disabled={v && !!t.exemplo} onClick={() => setEditar(v)}>{n}</button>)}</div>}
          {donas.length > 1 && <div className="seg" role="tablist" aria-label="De qual agente">{donas.map((x) => <button key={x.id} role="tab" aria-selected={x.id === t.id} className={x.id === t.id ? 'on' : ''} title={x.titulo} onClick={() => setQuem(x.id)}><MotorLogo a={x.agente} size={14} /><span className="ell">{x.titulo}</span></button>)}</div>}
          {donas.length > 1 && <button className="btn g sm" onClick={() => navigate('/ajuda#jeito-agentes-juntos')}><Icon name="route" size={13} />Como evitar a briga</button>}
          {editar && <span className="ar-nota">{t.viva && t.atividade !== 'parado' ? 'O agente trabalha nesta mesma cópia. Seu texto só vale depois de salvar.' : 'Você edita a cópia do agente. O projeto não muda.'}</span>}
        </div>
      </header>
      {editar ? <CardTrama key={t.id} id={idEditor(t.id, arquivo)} d={dado} de={t.titulo} mudar={mudar} fechar={fechar} />
        : <pre className="fr-diff so nowheel nodrag nopan" tabIndex={0}><Diff exemplo={t.exemplo ? arquivo : ''} {...lido} /></pre>}
    </>
  );
}

/* ---------- um passo do agente ---------- */
function PassoAberto({ t, n }: { t: TarefaFrota; n: number }) {
  const p = t.passos?.find((x) => x.n === n), [indo, setIndo] = useState(false);
  if (!p) return <div className="fr-corpo"><p className="fr-dica">Este passo já saiu da lista. O trama guarda os últimos 80.</p></div>;
  const falhou = p.ok === false, livre = t.atividade === 'parado' && !t.juntada && !t.exemplo;
  return (
    <div className="fr-corpo nowheel">
      <dl className="fr-ficha">
        <div><Rotulo como="dt" icone="clock">Quando</Rotulo><dd>{new Date(p.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</dd></div>
        <div><Rotulo como="dt" icone="history">Durou</Rotulo><dd>{p.fim ? (p.fim - p.em < 1000 ? 'menos de 1 s' : p.fim - p.em < 60_000 ? `${Math.round((p.fim - p.em) / 1000)} s` : tempoCurto(p.fim - p.em)) : 'não informado'}</dd></div>
      </dl>
      {p.alvo && <section><Titulo tom="codigo" icone={p.tipo === 'rodou' || p.tipo === 'conferiu' ? 'terminal' : 'doc'}>{p.tipo === 'rodou' || p.tipo === 'conferiu' ? 'O comando' : 'Onde'}</Titulo><pre className="ps-txt">{p.alvo}</pre></section>}
      {falhou && <section><Titulo tom="erro" icone="alert">O que deu errado</Titulo><pre className="ps-txt erro" tabIndex={0}>{p.erro || 'O agente não informou a mensagem.'}</pre></section>}
      {falhou && !t.juntada && <div className="fr-botoes"><button className="btn p" disabled={!livre || indo} onClick={() => { setIndo(true); void mandar(t, recadoDoErro(p)).then(() => setIndo(false)); }}><Icon name="send" size={13} />Pedir o conserto</button>{!livre && <span className="fr-dica">{t.exemplo ? 'Exemplo: funciona no app para computador.' : 'O agente ainda está trabalhando. Ele costuma consertar sozinho.'}</span>}</div>}
    </div>
  );
}

/* ---------- janelas ---------- */
const ICONE_CARD: Record<string, IconName> = { codigo: 'doc', arquivos: 'folder', terminal: 'terminal', interface: 'monitor', telas: 'monitor', 'telas-codigo': 'doc' };
const NOME_CARD: Record<string, string> = { codigo: 'Editor', arquivos: 'Pastas', terminal: 'Terminal', interface: 'Interface', telas: 'Telas', 'telas-codigo': 'Código' };
export function Janelas({ lista, agora, area }: { lista: TarefaFrota[]; agora: number; area: HTMLElement | null }) {
  const janelas = useAbertos((s) => s.janelas), topo = Math.max(0, ...janelas.filter((j) => !j.fundo).map((j) => j.z));
  const cob = useContext(CobertoCtx);
  useLayoutEffect(() => {
    if (!area) return;
    const mede = () => { const r = area.getBoundingClientRect(); useAbertos.getState().medir({ w: r.width, h: r.height, ...cob }); };
    mede(); const o = new ResizeObserver(mede); o.observe(area); return () => o.disconnect();
  }, [area, cob]);
  if (!area) return null;
  // os cards de código procuram um quadro em volta: aqui ele existe e fica vazio
  return createPortal(<ReactFlowProvider><AnimatePresence>{janelas.map((j) => <UmaJanela key={j.id} j={j} lista={lista} agora={agora} frente={j.z === topo && !j.fundo} />)}</AnimatePresence></ReactFlowProvider>, area);
}
function UmaJanela({ j, lista, agora, frente }: { j: Janela; lista: TarefaFrota[]; agora: number; frente: boolean }) {
  const st = useAbertos.getState(), ir = useContext(IrCtx), quieto = useQuieto(), caixa = useRef<HTMLElement>(null), antes = useRef<Partial<Janela> | null>(null);
  const c = j.c, t = lista.find((x) => c.k !== 'card' && x.id === c.id), p = c.k === 'passo' ? t?.passos?.find((x) => x.n === c.n) : undefined;
  const titulo = c.k === 'card' ? (c.d.remoto ? 'Telas ao vivo' : `${NOME_CARD[c.d.kind] ?? c.d.title}`) : c.k === 'arquivo' ? c.arquivo : c.k === 'passo' ? (p ? dizPasso(p) : 'Passo') : t?.titulo ?? 'Tarefa';
  const de = c.k === 'card' ? c.de : c.k === 'tarefa' ? '' : t?.titulo ?? '';
  const mudar = useMemo(() => (x: Partial<DadoCard>) => useAbertos.getState().mudarCard(j.id, x), [j.id]);
  const donas = c.k === 'arquivo' && t ? donasDe(lista, t, c.arquivo) : [], editores = useRef<string[]>([]);
  useEffect(() => { editores.current = c.k === 'arquivo' ? donas.map((x) => idEditor(x.id, c.arquivo)) : [j.id]; });
  const fechar = useMemo(() => async () => {
    // o código solto não se perde ao fechar: volta para o lado da tela dele
    if (c.k === 'card' && c.d.kind === 'telas-codigo') { encaixarCodigo(j.id); return; }
    if (!(await podeFechar(editores.current))) return;
    if (c.k === 'card' && c.d.kind === 'telas' && c.d.par) useAbertos.getState().fechar(c.d.par);
    if (c.k === 'card' && c.d.kind === 'terminal') void desktop?.term?.stop(j.id);
    useAbertos.getState().fechar(j.id);
  }, [j.id, c]);
  /** Arrastar pela barra ou esticar pelo canto. */
  const pegar = (jeito: 'mover' | 'medir') => (e: React.PointerEvent) => {
    if (e.button || (e.target as HTMLElement).closest('button')) return;
    e.preventDefault(); st.frente(j.id); antes.current = null;
    const x0 = e.clientX, y0 = e.clientY, a = { ...j }, el = e.currentTarget as HTMLElement; el.setPointerCapture(e.pointerId);
    const anda = (m: PointerEvent) => st.por(j.id, jeito === 'mover' ? { x: a.x + m.clientX - x0, y: a.y + m.clientY - y0 } : { w: a.w + m.clientX - x0, h: a.h + m.clientY - y0 });
    const solta = () => { el.removeEventListener('pointermove', anda); el.removeEventListener('pointerup', solta); el.removeEventListener('pointercancel', solta); };
    el.addEventListener('pointermove', anda); el.addEventListener('pointerup', solta); el.addEventListener('pointercancel', solta);
  };
  const encher = () => { if (antes.current) { st.por(j.id, antes.current, true); antes.current = null; } else { antes.current = { x: j.x, y: j.y, w: j.w, h: j.h }; st.por(j.id, { x: 0, y: 0, w: 9999, h: 9999 }, true); } };
  useEffect(() => { caixa.current?.focus({ preventScroll: true }); }, []);
  return (
    <motion.section ref={caixa} tabIndex={-1} className={`jn${frente ? ' frente' : ''}${j.fundo ? ' fundo' : ''}`} role="dialog" aria-label={titulo} style={{ left: j.x, top: j.y, width: j.w, height: j.h, zIndex: 20 + j.z }}
      initial={quieto ? false : { opacity: 0, scale: 0.94, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: quieto ? 1 : 0.96 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}
      onPointerDownCapture={() => st.frente(j.id)} onKeyDown={(e) => { if (e.key === 'Escape' && !(e.target as HTMLElement).closest('.term-host,.cm-editor,input,textarea')) void fechar(); }}>
      <header className="jn-barra" onPointerDown={pegar('mover')} onDoubleClick={encher}>
        {t ? <MotorLogo a={t.agente} size={14} /> : c.k === 'card' && <Icon name={c.d.remoto && 'serial' in c.d.remoto ? 'phone' : ICONE_CARD[c.d.kind] ?? 'doc'} size={14} />}<b className="ell" title={titulo}>{titulo}</b>{de && <span className="ell" title={de}>{de}</span>}
        <span className="grow" />
        {c.k === 'tarefa' && <button onClick={() => ir.dentroTarefa(c.id)} aria-label="Ver por dentro" title="Ver por dentro, passo a passo"><Icon name="route" size={13} /></button>}
        {c.k === 'tarefa' && ir.naTeia && <button onClick={() => st.abrirAqui(j.id)} aria-label="Prender no quadro" title="Prender no quadro"><Icon name="back" size={13} /></button>}
        <button onClick={encher} aria-label="Tela cheia" title="Tela cheia, ou volta ao tamanho de antes"><Icon name="expand" size={13} /></button>
        <button onClick={() => void fechar()} aria-label="Fechar janela" title="Fechar"><Icon name="x" size={14} /></button>
      </header>
      <div className="jn-corpo">
        {c.k === 'card' && (c.d.kind === 'telas' || c.d.kind === 'telas-codigo') ? <Suspense fallback={<Carregando texto="Abrindo" />}>{c.d.kind === 'telas' ? <Telas id={j.id} d={c.d} de={c.de} mudar={mudar} /> : <CodigoSolto id={j.id} d={c.d} de={c.de} />}</Suspense>
          : c.k === 'card' ? <CardTrama id={j.id} d={c.d} de={c.de} mudar={mudar} fechar={fechar} />
          : !t ? <p className="fr-dica">Esta tarefa saiu da frota.</p>
            : c.k === 'tarefa' ? <TarefaAberta t={t} agora={agora} arquivo={c.arquivo} semTitulo />
              : c.k === 'arquivo' ? <ArquivoAberto donas={donas} id={c.id} arquivo={c.arquivo} semTitulo />
                : <PassoAberto t={t} n={c.n} />}
      </div>
      <i className="jn-canto" onPointerDown={pegar('medir')} aria-hidden />
    </motion.section>
  );
}
