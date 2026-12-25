/** Os cartões dos três workspaces da Frota: a teia das tarefas, uma tarefa por dentro e um projeto por dentro. */
import { createContext, lazy, memo, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react';
import { desktop, type ProjEntry, type TarefaFrota } from '../../platform';
import { caberAberto, tamanhoAberto, type NoTeia, type Tam } from '../../data/frotaTeia';
import { dizPasso, NA_RAIZ, PASTA_ABERTA, type NoDentro } from '../../data/frotaDentro';
import { ORIGEM } from '../../data/frotaPorDentro';
import { useModoLeve } from '../../data/modoLeve';
import { novidades, semFichas } from '../../data/porDentro';
import { ICONE_PASSO } from './passos';
import { abrirTelas, esticando, useAbertos } from '../../data/frotaAbertos';
import { dizConferencia } from '../../data/conserto';
import { situacao, tempoCurto } from '../../data/frota';
import { esquecerProjeto, frotaReal } from '../../data/frotaStore';
import { fioSolto } from '../../data/tear';
import { fraseDoErro } from '../../data/voz';
import { AGENTES } from '../../screens/canvas/agentesInfo';
import { Icon } from '../ui';
import { Rotulo, Titulo } from '../Titulo';
import { Carregando } from '../MarcaMotion';
import { MotorLogo } from '../NoveloUI';
import { abrirEditor, abrirPastas, abrirTerminal, ArquivoAberto, Barrinha, copiaDe, IrCtx } from './Abertos';
import { CartaoTarefa, Linhas, Sinal } from './CartaoTarefa';
import { AcoesConferencia, Passos, TOM_CONFERENCIA } from './Conferencia';
import { useLido } from './lido';
import { TarefaAberta } from './PainelTarefa';
import { CartaoProposta } from './Proposta';
import type { Rascunho } from './acoes';

const XTerm = lazy(() => import('../../screens/canvas/DevLive').then((m) => ({ default: m.XTerm })));

/** O que muda o tempo todo não entra nos dados do cartão: assim só redesenha quem mudou. */
export type Cena = { agora: number; lista: TarefaFrota[]; nova: (r?: Rascunho) => void; tudo: () => void };
export const CenaCtx = createContext<Cena>({ agora: 0, lista: [], nova: () => {}, tudo: () => {} });
type P<N extends { type: string; data: unknown }, K extends N['type']> = NodeProps & { data: Extract<N, { type: K }>['data'] };
export const Pontas = () => <>{([['e', Position.Left], ['d', Position.Right], ['c', Position.Top], ['b', Position.Bottom]] as const).map(([id, p]) => <Handle key={id} id={id} type="source" position={p} isConnectable={false} className="tt-ponta" />)}</>;
const mil = (n: number) => n.toLocaleString('pt-BR');
/** Um cartão aberto no quadro. Recebe o foco, Esc recolhe e o foco volta ao cartão pequeno de onde a pessoa abriu. */
function Aberto({ id, nome, w, h, children, canto }: { id: string; nome: string; w: number; h: number; children: React.ReactNode; /** O canto de esticar, quando o cartão estica. */ canto?: React.ReactNode }) {
  const caixa = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = caixa.current!, no = el.closest('.react-flow__node'), a = document.activeElement;
    // quem está escrevendo em outro lugar não perde o foco
    if (!a || a === document.body || no?.contains(a)) el.focus({ preventScroll: true });
    return () => { if (el.contains(document.activeElement)) requestAnimationFrame(() => no?.querySelector<HTMLElement>('.fr-titulo, .tt-arq > button, .dt-pasta > button')?.focus({ preventScroll: true })); };
  }, []);
  return <section ref={caixa} tabIndex={-1} className="tt-aberto" style={{ width: w, height: h }} aria-label={nome} onKeyDown={(e) => { if (e.key === 'Escape' && !(e.target as HTMLElement).closest('.term-host,.cm-editor')) { e.stopPropagation(); useAbertos.getState().abrirAqui(id, false); } }}><Pontas />{children}{canto}</section>;
}
const PASSO = 24;
/**
 * Um cartão aberto que estica pelo canto (0.42.1). Enquanto a pessoa arrasta, só ele muda; ao soltar, o tamanho fica guardado
 * e a teia abre espaço para ele. `paraEsq`: do lado esquerdo do projeto ele cresce para a esquerda, e o canto fica ali.
 * `x`: onde o quadro pôs o cartão. Do lado esquerdo, o lugar muda quando a largura muda, e só então o arrasto acaba de vez.
 */
function Estica({ id, nome, paraEsq, x, children }: { id: string; nome: string; paraEsq?: boolean; x: number; children: React.ReactNode }) {
  const guardado = useAbertos((s) => s.tam[id]), base = tamanhoAberto(id, guardado ? { [id]: guardado } : {}), flow = useReactFlow();
  const [vivo, setVivo] = useState<{ tam: Tam; de: Tam } | null>(null), solto = useRef(0), tam = vivo?.tam ?? base;
  const acaba = () => { window.clearTimeout(solto.current); solto.current = 0; setVivo(null); if (esticando.id === id) esticando.id = ''; };
  // o quadro já pôs o cartão no lugar novo: daqui em diante vale só o tamanho guardado
  useLayoutEffect(() => { if (solto.current) acaba(); }, [x]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { window.clearTimeout(solto.current); if (esticando.id === id) esticando.id = ''; }, [id]);
  /**
   * Guarda o tamanho novo (`null`: o de sempre). Do lado esquerdo o cartão ainda vai mudar de lugar: até o quadro pôr ele
   * lá, vale o tamanho de agora com a margem que segura a beira direita, e o cartão não desliza (o quadro olha `esticando`).
   */
  const guardar = (novo: Tam | null, de: Tam) => {
    const para = novo ?? tamanhoAberto(id, {});
    if (para.w === de.w && para.h === de.h) return acaba();
    useAbertos.getState().esticar(id, novo);
    if (!paraEsq || para.w === de.w) return acaba();
    esticando.id = id; setVivo({ tam: para, de }); window.clearTimeout(solto.current); solto.current = window.setTimeout(acaba, 400);
  };
  const pegar = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const alvo = e.currentTarget, z = flow.getZoom() || 1, x0 = e.clientX, y0 = e.clientY, de = base, lado = paraEsq ? -1 : 1;
    let ultimo = de;
    alvo.setPointerCapture(e.pointerId); esticando.id = id; window.clearTimeout(solto.current); solto.current = 0;
    const anda = (ev: PointerEvent) => { ultimo = caberAberto({ w: Math.round(de.w + (lado * (ev.clientX - x0)) / z), h: Math.round(de.h + (ev.clientY - y0) / z) }, id); setVivo({ tam: ultimo, de }); };
    const solta = () => {
      alvo.removeEventListener('pointermove', anda); alvo.removeEventListener('pointerup', solta); alvo.removeEventListener('pointercancel', solta);
      guardar(ultimo, de);
    };
    alvo.addEventListener('pointermove', anda); alvo.addEventListener('pointerup', solta); alvo.addEventListener('pointercancel', solta);
  };
  const tecla = (e: React.KeyboardEvent) => {
    const d = e.shiftKey ? PASSO * 3 : PASSO, m: Record<string, [number, number]> = { ArrowRight: [paraEsq ? -d : d, 0], ArrowLeft: [paraEsq ? d : -d, 0], ArrowDown: [0, d], ArrowUp: [0, -d] }, por = m[e.key];
    if (!por) return;
    e.preventDefault(); e.stopPropagation(); guardar(caberAberto({ w: base.w + por[0], h: base.h + por[1] }, id), base);
  };
  const canto = <button type="button" className={`tt-canto nodrag nopan${paraEsq ? ' esq' : ''}${vivo ? ' pego' : ''}`} onPointerDown={pegar} onKeyDown={tecla} onDoubleClick={() => guardar(null, base)} aria-label={`Esticar o cartão. Agora com ${tam.w} por ${tam.h}.`} title="Arraste para esticar. As setas também esticam, e dois cliques voltam ao tamanho de sempre." />;
  return <div className="tt-estica" data-esticando={vivo ? '' : undefined} style={paraEsq && vivo ? { marginLeft: vivo.de.w - vivo.tam.w } : undefined}><Aberto id={id} nome={nome} {...tam} canto={canto}>{children}</Aberto></div>;
}

/* ---------- a teia ---------- */
const NoProjeto = memo(function NoProjeto({ data: d }: P<NoTeia, 'projeto'>) {
  const { nova } = useContext(CenaCtx), ir = useContext(IrCtx);
  return (
    <section className="tt-projeto" aria-label={`Projeto ${d.nome}`}>
      <Titulo n={2} tom="voce" icone="folder" title={d.nome} lado={d.vazio && <button className="btn g i sm nodrag" onClick={() => esquecerProjeto(d.root)} title="Tirar da Frota. A pasta não é tocada." aria-label={`Tirar ${d.nome} da Frota`}><Icon name="x" size={12} /></button>}>{d.nome}</Titulo>
      {d.ramo && <span className="tt-ramo ell"><Icon name="git-branch" size={12} />{d.ramo}</span>}
      {d.vazio && <p className="tt-sem">Nenhuma tarefa ainda.</p>}
      <ul>
        {d.trabalhando > 0 && <li className="k-vivo"><i /><b>{d.trabalhando}</b> trabalhando</li>}
        {d.esperando > 0 && <li className="k-atencao"><i /><b>{d.esperando}</b> {d.esperando === 1 ? 'espera você' : 'esperam você'}</li>}
        {d.prontas > 0 && <li className="k-ok"><i /><b>{d.prontas}</b> no projeto</li>}
      </ul>
      {!!d.root && <div className="fr-botoes nodrag">
        <button className="btn sm" onClick={() => ir.dentroProjeto(d.root)}><Icon name="route" size={13} />Ver por dentro</button>
        <button className="btn sm" onClick={() => abrirTelas(d.root, d.nome)} title="Abrir a tela do projeto, mexer nela e ver o código mudar"><Icon name="monitor" size={13} />Telas</button>
        <button className="btn sm" disabled={!frotaReal} onClick={() => nova({ root: d.root, pedido: '' })}><Icon name="plus" size={13} />Nova tarefa</button>
      </div>}
      {/* sem tarefa, o fio do projeto está solto: a primeira estica ele */}
      {d.vazio && <svg className="tt-solto" width="40" height="64" viewBox="-20 0 40 64" aria-hidden><path d={fioSolto(0, 0, 46)} /></svg>}
      <Pontas />
    </section>
  );
});
const NoTarefa = memo(function NoTarefa({ id, positionAbsoluteX: x, data: { t, aberto, paraEsq } }: P<NoTeia, 'tarefa'>) {
  const { agora } = useContext(CenaCtx), ir = useContext(IrCtx), c = { k: 'tarefa', id: t.id } as const, dentro = () => ir.dentroTarefa(t.id);
  const barra = <Barrinha id={id} c={c} dentro={dentro} aberto={aberto} />;
  if (aberto) return <Estica id={id} nome={`Tarefa: ${t.titulo}`} paraEsq={paraEsq} x={x}><TarefaAberta t={t} agora={agora} ferramentas={barra} /></Estica>;
  return <div className="tt-tarefa tem-barra" onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest('button, .fr-perm')) dentro(); }}><Pontas />{barra}<CartaoTarefa t={t} agora={agora} projeto={false} ligado={false} onAbrir={() => useAbertos.getState().abrirAqui(id)} /></div>;
});
const NoProposta = memo(function NoProposta({ data: { p } }: P<NoTeia, 'proposta'>) {
  const { nova } = useContext(CenaCtx);
  return <div className="tt-tarefa"><Pontas /><CartaoProposta p={p} onAjustar={nova} /></div>;
});
const NoArquivo = memo(function NoArquivo({ id, positionAbsoluteX: x, data: d }: P<NoTeia, 'arquivo'>) {
  const { abrirAqui, janela } = useAbertos.getState();
  if (d.resto) return <div className="tt-arq tt-resto"><Pontas /><button className="nodrag" onClick={() => janela({ k: 'tarefa', id: d.donas[0].id, arquivo: '*' })}>e mais {d.resto} {d.resto === 1 ? 'arquivo' : 'arquivos'}{!!d.brigas && <b>{d.brigas} em disputa</b>}</button></div>;
  const i = d.arquivo.lastIndexOf('/') + 1, briga = d.donas.length > 1, barra = <Barrinha id={id} c={{ k: 'arquivo', id: d.donas[0].id, arquivo: d.arquivo }} aberto={d.aberto} />;
  if (d.aberto) return <Estica id={id} nome={d.arquivo} paraEsq={d.paraEsq} x={x}><ArquivoAberto donas={d.donas} id={d.donas[0].id} arquivo={d.arquivo} ferramentas={barra} /></Estica>;
  return (
    <div className={`tt-arq tem-barra${briga ? ' briga' : ''}${d.agora.length ? ' vivo' : ''}`} title={d.arquivo}>
      <Pontas />{barra}
      <button onClick={() => abrirAqui(id)} aria-label={`Ver as mudanças em ${d.arquivo}`}>
        <span className="tt-nome"><small className="ell">{d.arquivo.slice(0, i)}</small><b className="ell">{d.arquivo.slice(i)}</b></span>
        {d.novo && <span className="tag">novo</span>}
        {!briga && <Linhas mais={d.mais} menos={d.menos} />}
      </button>
      {briga && <div className="tt-donas"><span>{d.donas.length} agentes aqui</span>{d.donas.map((t) => <button key={t.id} className="nodrag" onClick={() => janela({ k: 'arquivo', id: t.id, arquivo: d.arquivo })} title={`Ver o que “${t.titulo}” mudou aqui`} aria-label={`Ver o que “${t.titulo}” mudou aqui`}><MotorLogo a={t.agente} size={13} /></button>)}</div>}
    </div>
  );
});

/* ---------- a tarefa por dentro ---------- */
const NoPedido = memo(function NoPedido({ data: { t } }: P<NoDentro, 'pedido'>) {
  const fora = t.juntada || t.exemplo;
  return (
    <section className="dt-card" aria-label="O pedido">
      <Pontas /><Titulo tom="voce" icone="user">O pedido</Titulo>
      <div className="dt-pedido nowheel">{t.pedido}</div>
      {!fora && <div className="fr-botoes nodrag">
        <button className="btn sm" onClick={() => abrirTelas(copiaDe(t.id), t.titulo)} title="Ver a tela que o agente fez e ajustar com o mouse"><Icon name="monitor" size={13} />Telas</button>
        <button className="btn sm" onClick={() => abrirPastas(copiaDe(t.id), t.titulo)}><Icon name="folder" size={13} />Arquivos</button>
        <button className="btn sm" onClick={() => abrirTerminal(copiaDe(t.id), t.titulo)}><Icon name="terminal" size={13} />Terminal</button>
      </div>}
    </section>
  );
});
const NoPasso = memo(function NoPasso({ data: { t, p, vivo, remendo } }: P<NoDentro, 'passo'>) {
  const ruim = (p.ok === false && !remendo) || p.tipo === 'falhou' || p.tipo === 'caiu', arquivo = p.tipo === 'editou' || p.tipo === 'leu', i = arquivo ? p.alvo.lastIndexOf('/') + 1 : 0;
  const abrir = () => {
    const st = useAbertos.getState();
    if (p.tipo === 'editou' && t.arquivos?.some((a) => a.arquivo === p.alvo)) st.janela({ k: 'arquivo', id: t.id, arquivo: p.alvo });
    else if (arquivo && p.ok !== false && !t.juntada && !t.exemplo && p.alvo && !/^([/~]|[A-Za-z]:|…)/.test(p.alvo)) abrirEditor(copiaDe(t.id), p.alvo, t.titulo);
    else st.janela({ k: 'passo', id: t.id, n: p.n });
  };
  return (
    <button className={`dt-passo t-${p.tipo}${ruim ? ' ruim' : ''}${vivo ? ' vivo' : ''}${p.ok ? ' bom' : ''}`} onClick={abrir} title={p.alvo || undefined}>
      <Pontas /><span className="dt-ic"><Icon name={ruim ? 'alert' : ICONE_PASSO[p.tipo]} size={14} /></span>
      <span className="dt-tx"><b className="ell">{dizPasso(p, vivo)}</b>{remendo ? <small className="dt-rem">arrumado depois</small> : p.alvo && <small className="ell">{p.alvo.slice(i)}</small>}</span>
      {p.ok && p.tipo === 'conferiu' && <span className="dt-ok" aria-label="Passou"><Icon name="ok" size={12} /></span>}
    </button>
  );
});
const NoAntes = memo(function NoAntes({ data: { n } }: P<NoDentro, 'antes'>) {
  const { tudo } = useContext(CenaCtx);
  return <button className="dt-passo antes" onClick={tudo}><Pontas /><span className="dt-tx"><b>Mais {n} {n === 1 ? 'passo' : 'passos'} antes</b><small>Mostrar todos</small></span></button>;
});
const NoMudou = memo(function NoMudou({ data: { t } }: P<NoDentro, 'mudou'>) {
  const l = t.arquivos ?? [], { janela } = useAbertos.getState(), mais = Math.max(l.length, t.mudou.arquivos) - Math.min(l.length, 60);
  return (
    <section className="dt-card" aria-label="O que mudou">
      <Pontas /><Titulo tom="codigo" icone="git-commit" lado={l.length > 0 && <Linhas mais={t.mudou.mais} menos={t.mudou.menos} />}>O que mudou</Titulo>
      {!l.length ? <p className="fr-dica">Nenhum arquivo mudou até agora.</p> : <ul className="dt-arqs nowheel nodrag">{l.slice(0, 60).map((a) => { const i = a.arquivo.lastIndexOf('/') + 1; return <li key={a.arquivo}><button onClick={() => janela({ k: 'arquivo', id: t.id, arquivo: a.arquivo })} title={a.arquivo}><code className="ell"><small>{a.arquivo.slice(0, i)}</small>{a.arquivo.slice(i)}</code><Linhas mais={a.mais} menos={a.menos} /></button></li>; })}{mais > 0 && <li><button className="dt-mais" onClick={() => janela({ k: 'tarefa', id: t.id, arquivo: '*' })}>E mais {mais} {mais === 1 ? 'arquivo' : 'arquivos'}</button></li>}</ul>}
      {l.length > 0 && !t.juntada && <NoFuncionamento t={t} />}
    </section>
  );
});
const SINAL = { entrou: '+', saiu: '−', mudou: '~' };
/** O que estes arquivos mudam no funcionamento: que tela, API ou tabela entrou ou saiu. Lê a cópia do agente, e se refaz quando ele mexe. */
function NoFuncionamento({ t }: { t: TarefaFrota }) {
  const ir = useContext(IrCtx), leve = useModoLeve((s) => s.leve), e = useLido(copiaDe(t.id), t.retrato ?? '', ORIGEM, !leve), { ix, leitura } = e ?? {};
  const novas = ix && leitura?.mudou ? novidades(ix, leitura.mudou) : undefined, lido = !!novas && leitura?.sistema.modo === 'sistema';
  return (
    <div className="dt-func">
      <Rotulo icone="rede">No funcionamento</Rotulo>
      {lido && !novas.length && <p className="fr-dica">Continua igual: nenhuma tela, API ou tabela entrou ou saiu.</p>}
      {lido && novas.length > 0 && <ul>{novas.slice(0, 3).map((n) => <li key={n.id} className={`${n.k}${n.tom ? ` ${n.tom}` : ''}`}><i aria-hidden="true">{n.tom === 'risco' || n.tom === 'atencao' ? '!' : SINAL[n.k]}</i>{semFichas(n.texto)}</li>)}</ul>}
      {!lido && e?.lendo && <p className="fr-dica">Lendo a cópia do agente.</p>}
      <button type="button" className="dt-mapa nodrag" onClick={() => ir.mudou(t)}>{lido && novas.length > 3 ? `Ver no mapa, com mais ${novas.length - 3}` : 'Ver no mapa'}<Icon name="arrow" size={12} /></button>
    </div>
  );
}
/** O que o trama conferiu neste trabalho, ao vivo, com o próximo passo. */
const NoConfere = memo(function NoConfere({ data: { t } }: P<NoDentro, 'confere'>) {
  const [indo, setIndo] = useState(false), d = dizConferencia(t, AGENTES[t.agente].nome); if (!d) return null;
  return (
    <section className={`dt-card dt-confere t-${d.tom}`} aria-label="Conferência do trama">
      <Pontas /><Titulo tom={TOM_CONFERENCIA[d.tom]} icone={d.icone}>{d.titulo}</Titulo>
      <p>{d.texto}</p>
      <Passos passos={t.confere!.passos} curto />
      <div className="nodrag"><AcoesConferencia t={t} indo={indo} fazer={async (fn) => { setIndo(true); await fn(t); setIndo(false); }} perto /></div>
    </section>
  );
});
const NoEntrega = memo(function NoEntrega({ data: { t } }: P<NoDentro, 'entrega'>) {
  const { agora } = useContext(CenaCtx);
  return <div className="tt-tarefa"><Pontas /><CartaoTarefa t={t} agora={agora} projeto={false} ligado={false} onAbrir={() => useAbertos.getState().janela({ k: 'tarefa', id: t.id })} /></div>;
});
const NoTerminal = memo(function NoTerminal({ data: { t } }: P<NoDentro, 'terminal'>) {
  return (
    <section className="dt-term" aria-label="Terminal do agente">
      <Pontas /><Titulo tom="agente" marca={<MotorLogo a={t.agente} size={14} />}>Terminal do {AGENTES[t.agente].nome}</Titulo>
      <div className="term-box fr-xterm nodrag nowheel nopan">{t.exemplo ? <p className="dt-demo">No app para computador, o terminal do agente aparece aqui, ao vivo, e você escreve nele.</p> : <Suspense fallback={<Carregando texto="Abrindo o terminal" />}><XTerm id={`frota-${t.id}`} fontSize={12} /></Suspense>}</div>
    </section>
  );
});

/* ---------- o projeto por dentro ---------- */
const NoNumeros = memo(function NoNumeros({ data: { ix, root } }: P<NoDentro, 'numeros'>) {
  const { nova } = useContext(CenaCtx), lings = ix.linguagens.filter((l) => l.linhas > 0), total = Math.max(1, lings.reduce((s, l) => s + l.linhas, 0)), demo = !desktop?.proj;
  return (
    <section className="dt-card dt-num" aria-label={`Projeto ${ix.name}`}>
      <Pontas /><Titulo tom="voce" icone="folder" title={ix.name}>{ix.name}</Titulo>
      <p className="dt-linhas"><b>{mil(ix.linhas)}</b> linhas de código</p>
      <div className="dt-lings" aria-hidden>{lings.slice(0, 6).map((l) => <i key={l.nome} style={{ flexGrow: l.linhas / total, background: l.cor }} />)}</div>
      <ul className="dt-legenda">{lings.slice(0, 4).map((l) => <li key={l.nome}><i style={{ background: l.cor }} /><span className="ell">{l.nome}</span><b>{Math.max(1, Math.round((l.linhas / total) * 100))}%</b></li>)}</ul>
      <dl className="dt-dados"><div><Rotulo como="dt" icone="doc">Arquivos</Rotulo><dd>{mil(ix.arquivos)}</dd></div><div><Rotulo como="dt" icone="check">Testes</Rotulo><dd>{mil(ix.testes)}</dd></div><div><Rotulo como="dt" icone="flag">Pendências</Rotulo><dd>{mil(ix.todos)}</dd></div></dl>
      {ix.cortado && <p className="fr-dica">Projeto muito grande: o trama leu uma parte.</p>}
      <div className="fr-botoes nodrag">
        <button className="btn sm" onClick={() => abrirTelas(root, ix.name)} title="Abrir a tela do projeto, mexer nela e ver o código mudar"><Icon name="monitor" size={13} />Telas</button>
        <button className="btn sm" disabled={demo} onClick={() => abrirPastas(root, ix.name)}><Icon name="folder" size={13} />Arquivos</button>
        <button className="btn sm" disabled={demo} onClick={() => abrirTerminal(root, ix.name)}><Icon name="terminal" size={13} />Terminal</button>
        <button className="btn sm" disabled={!frotaReal} onClick={() => nova({ root, pedido: '' })}><Icon name="plus" size={13} />Nova tarefa</button>
      </div>
    </section>
  );
});
const NoPasta = memo(function NoPasta({ id, data: d }: P<NoDentro, 'pasta'>) {
  const { abrirAqui } = useAbertos.getState();
  const quem = d.donas.length > 0 && <span className="dt-quem">{d.donas.slice(0, 4).map((t) => <span key={t.id} title={t.titulo}><MotorLogo a={t.agente} size={13} /></span>)}</span>;
  if (d.aberto) return <Aberto id={id} nome={`Pasta ${d.nome}`} {...PASTA_ABERTA}><header className="fr-ph"><div className="fr-ph-t"><Titulo n={2} grande tom="codigo" icone="folder">{d.nome === NA_RAIZ ? 'Arquivos soltos' : d.nome}</Titulo><Barrinha id={id} aberto /></div><div className="fr-ph-i"><span>{mil(d.linhas)} linhas em {mil(d.arquivos)} {d.arquivos === 1 ? 'arquivo' : 'arquivos'}</span>{quem}</div></header><Dentro root={d.root} pasta={d.nome === NA_RAIZ ? '' : d.nome} /></Aberto>;
  return (
    <div className={`dt-pasta tem-barra${d.agora.length ? ' vivo' : ''}`} title={d.nome}>
      <Pontas /><Barrinha id={id} />
      <button onClick={() => abrirAqui(id)} aria-label={`Abrir a pasta ${d.nome}`}><b><Icon name="folder" size={14} /><span className="ell">{d.nome === NA_RAIZ ? 'Arquivos soltos' : d.nome}</span></b><span>{mil(d.linhas)} linhas{quem}</span><i style={{ width: `${Math.max(3, d.parte * 100)}%` }} /></button>
    </div>
  );
});
/** As pastas e os arquivos de uma pasta do projeto. Tocar no arquivo abre o editor. */
function Dentro({ root, pasta }: { root: string; pasta: string }) {
  const [aqui, setAqui] = useState(pasta), [l, setL] = useState<ProjEntry[] | null>(null), [erro, setErro] = useState('');
  useEffect(() => {
    if (!desktop?.proj) { setL([]); return; }
    let vale = true; setL(null); setErro('');
    desktop.proj.list(root, aqui).then((x) => { if (vale) setL(x); }, (e) => { if (vale) { setL([]); setErro(fraseDoErro(e, 'abrir a pasta')); } });
    return () => { vale = false; };
  }, [root, aqui]);
  if (!desktop?.proj) return <div className="fr-corpo"><p className="fr-dica">No app para computador, os arquivos desta pasta aparecem aqui e abrem no editor.</p></div>;
  return (
    <div className="dt-lista nowheel nodrag">
      {aqui !== pasta && <button onClick={() => setAqui(aqui.split('/').slice(0, -1).join('/'))}><Icon name="back" size={13} /><span className="ell">Voltar de {aqui.split('/').pop()}</span></button>}
      {erro && <p className="fr-erro" role="alert">{erro}</p>}
      {!l ? <Carregando texto="Abrindo a pasta" tam="p" /> : l.map((x) => <button key={x.caminho} onClick={() => (x.pasta ? setAqui(x.caminho) : abrirEditor(root, x.caminho, root.split(/[\\/]/).pop() ?? ''))}><Icon name={x.pasta ? 'folder' : 'doc'} size={13} /><span className="ell">{x.nome}</span>{!x.pasta && x.linguagem && <small>{x.linguagem}</small>}</button>)}
    </div>
  );
}
const NoAgente = memo(function NoAgente({ data: { t } }: P<NoDentro, 'agente'>) {
  const { agora } = useContext(CenaCtx), ir = useContext(IrCtx);
  return <button className="dt-agente" onClick={() => ir.dentroTarefa(t.id)} title="Ver esta tarefa por dentro"><Pontas /><span><MotorLogo a={t.agente} size={15} /><b className="ell">{t.titulo}</b></span><Sinal s={situacao(t, agora)} />{t.ultimoSinal && t.viva && <small>{tempoCurto(agora - t.ultimoSinal) === 'agora' ? 'agora' : `há ${tempoCurto(agora - t.ultimoSinal)}`}</small>}</button>;
});

export const TIPOS_TEIA = { projeto: NoProjeto, tarefa: NoTarefa, proposta: NoProposta, arquivo: NoArquivo };
export const TIPOS_DENTRO = { pedido: NoPedido, passo: NoPasso, antes: NoAntes, mudou: NoMudou, confere: NoConfere, entrega: NoEntrega, terminal: NoTerminal, numeros: NoNumeros, pasta: NoPasta, agente: NoAgente };
