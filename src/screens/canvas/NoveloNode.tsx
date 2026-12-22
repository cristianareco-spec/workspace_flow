/**
 * Card do novelo no quadro (0.35): o bot mora aqui. Você pede um trabalho, acompanha os passos,
 * responde quando ele pergunta (apagar, código, mudança depois de ler conteúdo de fora) e,
 * no fim, aprova ou desfaz tudo o que ele fez. O card só guarda qual novelo é; o resto fica no store.
 */
import { memo, useMemo, useState, type CSSProperties, type HTMLAttributes } from 'react';
import { useReactFlow, useViewportStore, type ViewportStore } from '@xyflow/react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/ui';
import { Ponto } from '../../components/MarcaMotion';
import { VOZ } from '../../data/voz';
import { NoveloAvatar, type HumorNovelo } from '../../components/NoveloAvatar';
import { MotorLogo } from '../../components/NoveloUI';
import { notify } from '../../components/Notice';
import { useTrama } from '../../data/store';
import { botoesDaPergunta, CONFERINDO, MARCA_BOT, oficio, resumir, type Novelo, type Trabalho, poderesDe, poder, guiaDe } from '../../data/novelos';
import { aprovar, comecar, avisoDesfazer, desfazerTrabalho, NOME_AGENTE, pararTrabalho, responder, useFalaNovelo } from '../../ai/novelos';
import { desktop, type AgentId } from '../../platform';
import { useCanvasActions } from './context';
import { Ports, Resizer, useBorn, type P } from './nodes';
import { abasDoTrabalho, abaValida, NOME_ABA, TAMANHO_ABA, trabalhoDoNavegador, type AbaNovelo } from '../../data/abasNovelo';
import { chaveFaz, chavePede, useMostra } from '../../components/agentes/aVista';
import { Trava } from '../../components/agentes/Trava';
import { corDe } from '../../components/agentes/comum';
import { useVago } from '../../components/passeio/loja';
import { LinhaDoTempo } from '../../components/agentes/LinhaDoTempo';
import { NavegadorDoTrabalho } from '../../components/agentes/AgenteNavegador';
import { ArvoreTrabalho, Repasses } from '../../components/agentes/Equipe';
import { Cascata, TabelaDecisao } from '../../components/agentes/Tempo';
import '../../styles/agentes-painel.css';

const HUMOR: Record<Trabalho['status'], HumorNovelo> = { rodando: 'trabalhando', esperando: 'esperando', revisao: 'feliz', aprovado: 'feliz', concluido: 'feliz', desfeito: 'parado', falhou: 'triste', parado: 'parado' };
const ROTULO: Record<Trabalho['status'], string> = { rodando: 'Trabalhando…', esperando: 'Precisa de você', revisao: 'Pronto para revisar', aprovado: 'Aprovado', concluido: 'Pronto', desfeito: 'Desfeito', falhou: 'Não deu certo', parado: 'Parado' };
const ICONE: Record<string, 'check' | 'alert' | 'x' | 'spark' | 'lock'> = { ferramenta: 'check', erro: 'alert', negado: 'lock', recusado: 'x', perguntou: 'alert', pensou: 'spark', revisao: 'check' };

export const NoveloNode = memo(function NoveloNode({ id, data, selected }: P<{ novelo?: string }>) {
  const born = useBorn(id);
  const { spaceId, boardKey, update, checkpoint } = useCanvasActions();
  const rf = useReactFlow();
  const [aba0, setAba] = useState<AbaNovelo>('trabalho');
  const novelos = useTrama((s) => s.novelos);
  const n = novelos.find((x) => x.id === data.novelo);
  const trabalhos = useTrama((s) => s.trabalhos);
  // A conferência do Fiscal aparece no trabalho que ele confere, não como trabalho do card do Fiscal.
  const meus = useMemo(() => trabalhos.filter((t) => t.novelo === n?.id && !t.fiscal), [trabalhos, n?.id]);
  const atual = meus[0];
  // Quem está trabalhando para este trabalho (ajudantes da equipe, em qualquer nível).
  const equipe = useMemo(() => {
    if (!atual) return [] as Trabalho[];
    const out: Trabalho[] = [];
    const ir = (id: string, k: number) => { if (k > 6) return; for (const t of trabalhos) if (t.pai === id && !t.fiscal) { out.push(t); ir(t.id, k + 1); } };
    ir(atual.id, 0);
    return out.sort((a, b) => a.inicio - b.inicio);
  }, [trabalhos, atual]);
  // Abas: cada vista só aparece quando o trabalho tem o que mostrar (src/data/abasNovelo.ts).
  const abas = useMemo(() => abasDoTrabalho(trabalhos, atual), [trabalhos, atual]);
  const aba = abaValida(abas, aba0);
  const abrirAba = (a: AbaNovelo) => {
    setAba(a);
    // Vista larga: o card cresce ali mesmo no quadro (nunca encolhe o que a pessoa aumentou).
    const t = TAMANHO_ABA[a];
    const nd = rf.getNode(id);
    if (!t || !nd) return;
    const w = Number(nd.width ?? nd.measured?.width ?? 0), h = Number(nd.height ?? nd.measured?.height ?? 0);
    if (w < t.w || h < t.h) { checkpoint(); rf.updateNode(id, { width: Math.max(w, t.w), height: Math.max(h, t.h) }); }
  };
  const fala = useFalaNovelo((s) => (atual ? s.fala[atual.id] : ''));
  const [pedido, setPedido] = useState('');
  // Enquanto o card está à vista, a ilha não repete o andamento dele.
  const leio = useViewportStore((s: ViewportStore) => s.transform[2] >= 0.6), cartao = useMostra(atual && atual.status !== 'revisao' ? chaveFaz(atual.id) : undefined, leio);
  // Enquanto ele anda pela tela, o lugar dele no card fica vago.
  const vago = useVago(n?.id);
  const step = boardKey.includes('~') ? boardKey.split('~')[1] : '';
  const stepTitle = useTrama((s) => (step ? String((s.boards[spaceId]?.nodes.find((x) => x.id === step)?.data as { title?: string })?.title ?? '') : ''));

  if (!n) {
    return (
      <div className={`nv-el${born}${selected ? ' sel' : ''}`}>
        <Resizer selected={selected} minWidth={300} minHeight={260} />
        <div className="nv-el-vazio">
          <b>Qual {MARCA_BOT.um} trabalha aqui?</b>
          {novelos.length ? novelos.map((x) => <button key={x.id} className="nv-escolher nodrag" onClick={() => update(id, { novelo: x.id })}><NoveloAvatar a={x.avatar} tam={34} />{x.nome}</button>)
            : <Link className="btn p s nodrag" to="/novelos">Contratar um {MARCA_BOT.um}</Link>}
        </div>
        <Ports />
      </div>
    );
  }
  const o = oficio(n.oficio)!;
  const ocupado = atual && (atual.status === 'rodando' || atual.status === 'esperando');
  // O resumo conta a entrega inteira: o que ele fez e o que a equipe fez para ele.
  const r = atual ? [atual, ...equipe].map((x) => resumir(x.reg)).reduce((a, x) => ({ criados: a.criados + x.criados, mudados: a.mudados + x.mudados, apagados: a.apagados + x.apagados, setas: a.setas + x.setas })) : null;
  const mudou = r ? r.criados + r.mudados + r.apagados : 0;
  const humor: HumorNovelo = atual ? HUMOR[atual.status] : 'parado';
  const motor = atual?.motor as AgentId | undefined;
  const enviar = () => {
    const t = pedido.trim();
    if (!t || ocupado) return;
    const contexto = step ? `[Você foi chamado dentro do workspace da etapa "${stepTitle}" (espaco_id ${spaceId}, etapa_id ${step}). Trabalhe nesse workspace, a menos que o pedido diga outro lugar.]` : `[Você foi chamado no mapa principal do espaço (espaco_id ${spaceId}).]`;
    comecar({ novelo: n.id, espaco: spaceId, pedido: t, contexto });
    setPedido('');
  };

  return (
    <div className={`nv-el${born}${selected ? ' sel' : ''}${ocupado ? ' ocupado' : ''}`}>
      <Resizer selected={selected} minWidth={300} minHeight={300} />
      <header className="nv-el-hd" ref={cartao}>
        <span className={`nv-el-casa${vago ? ' ps-vago' : ''}`} data-casa={n.id} style={{ '--cor': corDe(n) } as CSSProperties}><NoveloAvatar a={n.avatar} tam={58} humor={humor} titulo={n.nome} /></span>
        <div className="nv-el-nome">
          <b className="ell">{n.nome}</b>
          <span className="t3">{o.id === 'proprio' ? guiaDe(n).nomeNivel : o.nome}</span>
          {atual && <span className={`nv-st st-${atual.status}`}>{ROTULO[atual.status]}</span>}
        </div>
        {motor && (motor === 'claude' || motor === 'codex' || motor === 'gemini') && <span className="nv-el-motor" title={`Rodando com ${NOME_AGENTE[motor]} (sua assinatura)`}><MotorLogo a={motor} size={16} /></span>}
      </header>

      {abas.length > 1 && (
        <div className="nv-el-abas nodrag" role="tablist" aria-label={`Vistas do trabalho de ${n.nome}`}>
          {abas.map((a) => <button key={a} role="tab" aria-selected={aba === a} className={aba === a ? 'on' : ''} onClick={() => abrirAba(a)}>{NOME_ABA[a]}</button>)}
        </div>
      )}

      {atual && aba !== 'trabalho' && <div className="nv-el-corpo nv-el-vista nowheel nodrag" role="tabpanel" aria-label={NOME_ABA[aba]}>
        {aba === 'linha' && <LinhaDoTempo trabalhos={trabalhos} novelos={novelos} raiz={atual.id} onResponder={(id, sim, em) => responder(id, sim, false, em)} />}
        {aba === 'navegador' && <NavegadorDoTrabalho trabalhoId={trabalhoDoNavegador(trabalhos, atual).id} />}
        {aba === 'equipe' && <div className="ag-col"><ArvoreTrabalho trabalhos={trabalhos} novelos={novelos} raiz={atual.id} onAbrir={() => {}} /><Repasses trabalhos={trabalhos} novelos={novelos} raiz={atual.id} /></div>}
        {aba === 'tempo' && <Cascata trabalhos={trabalhos} novelos={novelos} raiz={atual.id} />}
        {aba === 'trava' && <TabelaDecisao n={n} espaco={spaceId} />}
      </div>}

      <div className="nv-el-corpo nowheel" hidden={!!atual && aba !== 'trabalho'}>
        {!atual && <div className="nv-el-dica">
          <p>Peça um trabalho completo. Eu leio o quadro, faço em passos e deixo tudo tracejado para você aprovar.</p>
          {(o.exemplos.length ? o.exemplos : poderesDe(n).map((id) => poder(id)!.exemplos[0]).filter((e, i) => i > 0 && e).slice(0, 2).concat(poderesDe(n).length <= 1 ? [poder('ler')!.exemplos[0]] : [])).map((e) => <button key={e} className="nv-ex nodrag" onClick={() => setPedido(e)}>{e}</button>)}
        </div>}
        {atual && <>
          <p className="nv-el-pedido">“{atual.pedido}”</p>
          {/* Na revisão, o que você precisa decidir vem primeiro; o plano e a equipe ficam logo abaixo. */}
          {atual.parecer && <Parecer p={atual.parecer} />}
          {atual.pai && !ocupado && <p className="t3 nv-parte">Parte de um trabalho maior: aprove ou desfaça no card de quem passou.</p>}
          {atual.status === 'revisao' && !atual.pai && (
            <AVistaAqui chave={chaveFaz(atual.id)} className="row nv-revisar">
              <button className="btn s nodrag" onClick={() => { const x = desfazerTrabalho(atual.id); notify(avisoDesfazer(x)); }}><Icon name="undo" size={13} />Desfazer tudo</button>
              <button className="btn p s nodrag" onClick={() => aprovar(atual.id)}><Icon name="check" size={13} />Aprovar</button>
            </AVistaAqui>
          )}
          {!!atual.plano?.length && (
            <div className="nv-plano" aria-label="Plano do trabalho">
              <span className="nv-sec">Plano <small>{atual.plano.filter((x) => x.feito).length}/{atual.plano.length}</small></span>
              <ol>{atual.plano.map((p, i) => <li key={i} className={p.feito ? 'feito' : ''}><i aria-hidden>{p.feito ? <Icon name="check" size={11} /> : i + 1}</i><span>{p.texto}</span></li>)}</ol>
            </div>
          )}
          {equipe.length > 0 && (
            <div className="nv-equipe-trab" aria-label="Equipe neste trabalho">
              <span className="nv-sec">Equipe</span>
              {equipe.map((t) => <Ajudante key={t.id} t={t} n={novelos.find((x) => x.id === t.novelo)} />)}
            </div>
          )}
          <ol className="nv-passos">
            {atual.passos.filter((p) => p.tipo !== 'pensou').slice(-6).map((p, i) => <li key={i} className={`p-${p.tipo}`}><Icon name={ICONE[p.tipo] ?? 'check'} size={12} /><span>{p.texto}</span></li>)}
            {ocupado && atual.status === 'rodando' && <li className="p-agora"><Ponto jeito="pulsa" tam={8} /><span>{fala ? fala.slice(-160) : `${VOZ.pensando}…`}</span></li>}
          </ol>
          {atual.status === 'esperando' && atual.pergunta && <PerguntaAqui t={atual} diz="O novelo precisa da sua decisão" />}
          {!ocupado && atual.resposta && !(atual.status === 'falhou' && atual.passos.some((p) => p.texto === atual.resposta)) && <div className="nv-relatorio">{atual.resposta}</div>}
          {/* 0.40.1: a sessão do Claude, Codex ou Gemini venceu: o botão que o aviso pede fica aqui mesmo. */}
          {!ocupado && atual.status === 'falhou' && (motor === 'claude' || motor === 'codex' || motor === 'gemini') && desktop?.agents && [atual.resposta ?? '', ...atual.passos.map((p) => p.texto)].some((x) => /Entrar de novo/.test(x)) && (
            <button className="btn s nodrag nv-entrar" onClick={() => { void desktop!.agents.login(motor); notify(`Abrimos a entrada do ${NOME_AGENTE[motor]} num terminal. Depois de entrar, mande o pedido de novo.`); }}><Icon name="user" size={13} />Entrar de novo</button>
          )}
          {r && mudou > 0 && <p className="nv-resumo t3">{r.criados} criados · {r.mudados} mudados · {r.apagados} apagados{r.setas ? ` · ${r.setas} ligações` : ''}</p>}
        </>}
      </div>

      <footer className="nv-el-pe">
        {ocupado
          ? <button className="btn s nodrag" onClick={() => pararTrabalho(atual!.id)}><Icon name="stop" size={13} />Parar</button>
          : <>
            <textarea className="nodrag nowheel" rows={2} placeholder={`O que ${n.nome} deve fazer?`} value={pedido} maxLength={4000}
              onChange={(e) => setPedido(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } }} aria-label={`Pedido para ${n.nome}`} />
            <button className="btn p s nodrag" onClick={enviar} disabled={!pedido.trim()} aria-label="Mandar o trabalho"><Icon name="send" size={14} /></button>
          </>}
      </footer>
      <Ports />
    </div>
  );
});

/** A pergunta aberta (ou a entrega para aprovar) no card. À vista e legível, o aviso da tela não repete a mesma coisa. */
function AVistaAqui({ chave, ...resto }: { chave: string } & HTMLAttributes<HTMLDivElement>) {
  const leio = useViewportStore((s: ViewportStore) => s.transform[2] >= 0.6), ref = useMostra(chave, leio);
  return <div ref={ref} {...resto} />;
}
/** A pergunta com os botões. Cada pergunta entra de novo (`em`): o clique que sobra da anterior não responde esta. */
function PerguntaAqui({ t, diz }: { t: Trabalho; diz: string }) {
  const q = t.pergunta!, b = botoesDaPergunta(q.ferramenta), chave = `${t.id}:${q.em}`;
  return (
    <AVistaAqui key={chave} chave={chavePede(t.id)} className="nv-pergunta" role="alertdialog" aria-label={diz}>
      <b>{q.texto}</b>
      {q.detalhe && <small className="nowheel">{q.detalhe}</small>}
      <Trava chave={chave}><div className="row nv-pergunta-bt">
        {b.nao && <button className="btn s nodrag" onClick={() => responder(t.id, false, false, q.em)}>{b.nao}</button>}
        <button className="btn p s nodrag" onClick={() => responder(t.id, true, false, q.em)}>{b.sim}</button>
      </div></Trava>
    </AVistaAqui>
  );
}

/** Um ajudante da equipe trabalhando neste trabalho: o que faz agora e, se ele perguntar, os botões. */
function Ajudante({ t, n }: { t: Trabalho; n?: Novelo }) {
  const ult = t.passos.filter((p) => p.tipo !== 'pensou').slice(-1)[0];
  const r = resumir(t.reg);
  return (
    <div className={`nv-ajud st-${t.status}`}>
      <div className="nv-ajud-hd">
        {n && <NoveloAvatar a={n.avatar} tam={28} humor={HUMOR[t.status]} titulo={n.nome} quieto />}
        <b className="ell">{n?.nome ?? MARCA_BOT.Um}</b>
        <span className={`nv-st st-${t.status}`}>{ROTULO[t.status]}</span>
      </div>
      <small className="t3 ell">{t.status === 'rodando' ? (ult?.texto ?? 'Começando…') : `${r.criados} criados · ${r.mudados} mudados · ${r.apagados} apagados`}</small>
      {t.status === 'esperando' && t.pergunta && <PerguntaAqui t={t} diz={`${n?.nome ?? MARCA_BOT.Um} precisa da sua decisão`} />}
    </div>
  );
}

/** Parecer do Fiscal: só informa. Quem aprova ou desfaz continua sendo você. */
function Parecer({ p }: { p: NonNullable<Trabalho['parecer']> }) {
  const conferindo = p.texto === CONFERINDO;
  return (
    <div className={`nv-parecer ${conferindo ? 'conf' : p.ok ? 'ok' : 'ajustar'}`} role="status">
      <span className="nv-sec"><Icon name={conferindo ? 'search' : p.ok ? 'check' : 'alert'} size={12} />{conferindo ? `${p.por} está conferindo…` : p.ok ? `${p.por} aprovou` : `${p.por} pede ajuste`}</span>
      {!conferindo && <p>{p.texto}</p>}
    </div>
  );
}
