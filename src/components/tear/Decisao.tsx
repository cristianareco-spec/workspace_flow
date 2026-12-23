/**
 * O rodapé do mutirão: o que precisa da pessoa agora. Quando não há nada, é uma linha calma. Quando há, a barra
 * escurece e o novelo que espera sai por cima da borda, com a pergunta inteira e os botões à vista.
 */
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../ui';
import { notify } from '../Notice';
import { TextoAnimado } from '../MarcaMotion';
import { NoveloAvatar, type HumorNovelo } from '../NoveloAvatar';
import { desktop, type AgentId } from '../../platform';
import { aprovar, avisoDesfazer, desfazerTrabalho, NOME_AGENTE, responder } from '../../ai/novelos';
import { mutiroes } from '../../ai/mutirao';
import { foiParada, maisUmTanto, nuncaRodou, ORCAMENTO, preverGasto, type Tarefa } from '../../data/mutirao';
import { liberaAteOFim, type Novelo, type Trabalho } from '../../data/novelos';
import { comoTerminou } from '../../data/painelNovelos';
import { emTokens, historicoDeGasto, juntar, numeroCurto, type SituacaoDoTear } from '../../data/tearMutirao';
import { HUMOR_DO_FECHO } from '../agentes/comum';
import { Trava } from '../agentes/Trava';
import { Bola } from './desenhos';

type Props = {
  raiz: Trabalho; trabalhos: Trabalho[]; novelos: Novelo[]; sit: SituacaoDoTear;
  abrir: (tarefa: string) => void; guardar: () => void; outro: (objetivo?: string) => void;
};

export function Decisao(p: Props) {
  const { raiz, sit } = p, m = raiz.mutirao!, calmo = useReducedMotion();
  const feitas = m.tarefas.filter((t) => t.estado === 'pronta').length;
  const ped = sit.pedidos[0], por = (id?: string) => p.novelos.find((n) => n.id === id);
  const quem = sit.momento === 'pergunta' ? por(ped?.novelo) : sit.momento === 'revisar' ? por(m.fiscal) ?? por(m.lider) : por(m.lider);
  const humor: HumorNovelo = sit.momento === 'pausado' ? (m.pausa?.motivo === 'limite' ? 'dormindo' : m.pausa?.motivo === 'conta' ? 'triste' : 'parado')
    : sit.momento === 'revisar' ? HUMOR_DO_FECHO[comoTerminou(raiz, p.novelos).tom] : sit.momento === 'falhou' ? 'triste' : sit.momento === 'aprovado' ? 'feliz' : 'esperando';
  const corpo = pedaco(p);
  if (!corpo) {
    return (
      <footer className="te-pe">
        <span>{sit.momento === 'conferindo' ? 'Falta só a conferência. Depois a decisão é sua.' : 'Nada para você agora.'}</span>
        {m.tarefas.length > 0 && <span className="te-pe-fim"><b>{feitas}</b> de {m.tarefas.length} {m.tarefas.length === 1 ? 'tarefa pronta' : 'tarefas prontas'}</span>}
      </footer>
    );
  }
  // Cada pergunta entra de novo: a pessoa percebe que a segunda não é a primeira, e um clique duplo não decide as duas.
  const chave = ped && sit.momento === 'pergunta' ? `${ped.trabalho}:${ped.em}` : `${sit.momento}:${raiz.pergunta?.em ?? ''}`;
  return (
    <motion.footer className="te-pe pede" role={sit.momento === 'pergunta' ? 'alertdialog' : 'group'} aria-label={sit.momento === 'pergunta' ? `${quem?.nome ?? 'O novelo'} precisa da sua decisão` : 'Sua decisão'}
      initial={calmo ? false : { y: 60, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 26 }}>
      <AnimatePresence mode="popLayout" initial={!calmo}>
        {quem && (
          <motion.div key={`${quem.id}:${chave}`} className="te-pe-novelo" initial={{ y: 110, rotate: -14 }} animate={{ y: 0, rotate: 0 }} exit={{ y: 120, transition: { duration: 0.18 } }} transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 230, damping: 13, delay: 0.12 }}>
            <NoveloAvatar a={quem.avatar} tam={118} humor={humor} titulo={quem.nome} />
          </motion.div>
        )}
      </AnimatePresence>
      <Trava key={chave} chave={chave}>{corpo}</Trava>
    </motion.footer>
  );
}

function pedaco(p: Props): ReactNode {
  const { raiz, sit } = p, m = raiz.mutirao!;
  switch (sit.momento) {
    case 'pergunta': return <Pergunta {...p} />;
    case 'aprovar': return <Aprovar {...p} />;
    case 'pausado': return <Pausado {...p} />;
    case 'revisar': return <Revisar {...p} />;
    case 'aprovado': return <Fim titulo="Aprovado. Está tudo no quadro." texto={m.receita ? 'Esta receita agora tem mais uma entrega aprovada.' : 'Se ficou bom, guarde como receita e repita quando quiser, sem montar o plano de novo.'} botoes={<>
      <button className={`btn${m.receita ? ' p' : ''} nodrag`} onClick={() => p.outro()}>Chamar de novo</button>
      {!m.receita && <button className="btn p nodrag" onClick={p.guardar}>Guardar como receita</button>}
    </>} />;
    case 'desfeito': return <Fim titulo="O quadro voltou ao que era." texto="O pedido continua aqui se você quiser tentar de outro jeito." botoes={<button className="btn p nodrag" onClick={() => p.outro(m.objetivo)}>Tentar de outro jeito</button>} />;
    case 'pronto': return <Fim titulo="A turma terminou." texto={(raiz.resposta ?? '').split('\n')[0] || 'Nada mudou no quadro desta vez.'} botoes={<button className="btn p nodrag" onClick={() => p.outro()}>Chamar de novo</button>} />;
    case 'falhou': case 'parado': {
      const quebrou = m.tarefas.find((t) => t.estado === 'falhou') ?? m.tarefas.find((t) => t.estado === 'pulada');
      return <Fim titulo={sit.momento === 'falhou' ? 'Dá para tentar de novo.' : 'Nada mudou no quadro.'} texto={quebrou?.motivo && !foiParada(quebrou) ? quebrou.motivo : 'O pedido continua aqui.'} botoes={<>
        <button className="btn nodrag" onClick={() => p.outro(m.objetivo)}>Mudar o pedido</button>
        {quebrou && <button className="btn p nodrag" onClick={() => { if (!mutiroes.repetirTarefa(raiz.id, quebrou.id)) notify('Agora não dá para repetir esta tarefa.', 'erro'); }}>{nuncaRodou(m) ? 'Ver o plano de novo' : 'Tentar de novo'}</button>}
      </>} />;
    }
    default: return null;
  }
}
function Fim({ titulo, texto, botoes }: { titulo: string; texto?: string; botoes: ReactNode }) {
  return <><div className="te-pe-txt"><TextoAnimado as="b" texto={titulo} />{texto && <p>{texto}</p>}</div><div className="te-pe-bt">{botoes}</div></>;
}

function Pergunta({ sit }: Props) {
  const q = sit.pedidos[0];
  return <>
    <div className="te-pe-txt">
      <TextoAnimado as="b" texto={q.texto} />
      {q.detalhe && <pre className="nowheel nodrag">{q.detalhe}</pre>}
    </div>
    <div className="te-pe-bt">
      {sit.pedidos.length > 1 && <span className="te-quantos">1 de {sit.pedidos.length}</span>}
      <button className="btn nodrag" onClick={() => responder(q.trabalho, false, false, q.em)}>Recusar</button>
      {liberaAteOFim(q.ferramenta) && <button className="btn nodrag" onClick={() => responder(q.trabalho, true, true, q.em)} title="Vale só para mudanças no quadro desta tarefa. Apagar e mexer em código continuam perguntando.">Permitir até o fim</button>}
      <button className="btn p nodrag" onClick={() => responder(q.trabalho, true, false, q.em)}>Permitir</button>
    </div>
  </>;
}

function Aprovar({ raiz, trabalhos, novelos, abrir }: Props) {
  const m = raiz.mutirao!, prev = preverGasto(m, historicoDeGasto(trabalhos)), teto = emTokens(m.orcamento), em = raiz.pergunta?.em;
  const nomes = juntar(prev.semBase.map((id) => novelos.find((n) => n.id === id)?.nome ?? '').filter(Boolean));
  return <>
    <div className="te-pe-txt">
      <TextoAnimado as="b" texto={m.leuDeFora ? 'Quem montou o plano leu conteúdo de fora. Leia os pedidos antes.' : 'Olhe o plano e dê o sinal.'} />
      <p>{prev.tokens != null ? `Deve gastar perto de ${numeroCurto(prev.tokens)} tokens. O trabalho para se chegar em ${teto}.` : `Ainda não dá para prever o gasto${nomes ? ` de ${nomes}` : ''}. O trabalho para se chegar em ${teto}.`}{' '}
        <button className="te-link nodrag" onClick={() => abrir(m.tarefas[0].id)}>Ler os pedidos</button></p>
    </div>
    <div className="te-pe-bt">
      <button className="btn nodrag" onClick={() => responder(raiz.id, false, false, em)}>Jogar fora</button>
      <button className="btn p nodrag" onClick={() => responder(raiz.id, true, false, em)}>Aprovar e começar</button>
    </div>
  </>;
}

/** Quanto fio dar a mais, em bolas de três tamanhos. */
const MAIS = [500_000, 1_500_000, 4_000_000];
function Pausado({ raiz, trabalhos, sit }: Props) {
  const m = raiz.mutirao!, motivo = m.pausa!.motivo, navegar = useNavigate();
  const falta = m.tarefas.filter((t) => t.estado === 'esperando').length;
  const seguir = <button className="btn p nodrag" onClick={() => mutiroes.continuar(raiz.id)}>{motivo === 'limite' ? 'Tentar agora' : motivo === 'conta' ? 'Já conectei' : motivo === 'fechou' ? 'Continuar de onde parou' : 'Continuar'}</button>;
  const resta = falta ? `${falta === 1 ? 'Falta 1 tarefa' : `Faltam ${falta} tarefas`}.` : '';
  if (motivo === 'orcamento') {
    // Perto do máximo do trama, só o que ainda cabe. No máximo, o único caminho é encerrar.
    const cheios = MAIS.filter((x) => m.usados + x <= ORCAMENTO.max), resto = maisUmTanto(m), cabem = cheios.length || !resto ? cheios : [resto];
    return <>
      <div className="te-pe-txt"><TextoAnimado as="b" texto={cabem.length ? 'Quanto fio dar a mais?' : 'Este mutirão chegou no máximo de gasto.'} /><p>{cabem.length ? `${resta} O que já ficou pronto continua no quadro.`.trim() : 'Encerre e decida o que fica do que já está pronto.'}</p></div>
      {cabem.length > 0 && <div className="te-mais-fio">{cabem.map((x, i) => <button key={x} className="nodrag" onClick={() => mutiroes.continuar(raiz.id, m.usados + x)}><Bola resto={[0.1, 0.4, 1][i]} tam={34} />{numeroCurto(x)}</button>)}</div>}
      <div className="te-pe-bt"><button className={`btn${cabem.length ? '' : ' p'} nodrag`} onClick={() => mutiroes.parar(raiz.id)}>Encerrar</button></div>
    </>;
  }
  const motor = [...trabalhos].sort((a, b) => b.inicio - a.inicio).find((t) => t.pai === raiz.id && t.motor)?.motor as AgentId | undefined;
  const agente = motor && motor in NOME_AGENTE && desktop?.agents ? motor : undefined;
  const texto = {
    voce: resta || 'Nada novo começa até você continuar.', fechou: `${resta} O que ficou pela metade recomeça limpo.`.trim(),
    limite: sit.texto ? 'Quando ela voltar, a turma segue sozinha. Deixe o trama aberto.' : 'Tente mais tarde ou continue agora se já voltou.',
    conta: agente ? `Entre de novo no ${NOME_AGENTE[agente]} e a turma segue de onde parou.` : 'Conecte a sua IA em Ajustes e a turma segue de onde parou.',
  }[motivo];
  return <>
    <div className="te-pe-txt"><TextoAnimado as="b" texto={{ voce: 'A turma espera por você.', limite: 'A turma foi descansar.', conta: 'Falta conectar a IA.', fechou: 'Quer seguir de onde parou?' }[motivo]} /><p>{texto}</p></div>
    <div className="te-pe-bt">
      <button className="btn nodrag" onClick={() => mutiroes.parar(raiz.id)}>Encerrar</button>
      {motivo === 'conta' && <button className="btn nodrag" onClick={() => { if (agente) { void desktop!.agents.login(agente); notify(`Abrimos a entrada do ${NOME_AGENTE[agente]} num terminal.`); } else navegar('/ajustes'); }}>{agente ? 'Entrar de novo' : 'Abrir Ajustes'}</button>}
      {seguir}
    </div>
  </>;
}

function Revisar({ raiz, abrir }: Props) {
  const m = raiz.mutirao!, a = raiz.parecer, [tudo, setTudo] = useState(false);
  const linhas = (a?.texto ?? '').split('\n').map((x) => x.trim()).filter(Boolean), ajustes = linhas.filter((x) => x.startsWith('- ')).map((x) => x.slice(2)), fala = linhas.filter((x) => !x.startsWith('- ')).join(' ');
  const caiu = m.tarefas.filter((t) => t.estado === 'falhou' || t.estado === 'pulada'), soltas = m.tarefas.filter((t) => t.ressalvas?.length && !caiu.includes(t));
  const lista = (diz: string, ts: Tarefa[]) => ts.length > 0 && <p>{diz} {ts.slice(0, 3).map((t, i) => <span key={t.id}>{i ? ', ' : ''}<button className="te-link nodrag" onClick={() => abrir(t.id)}>{t.titulo}</button></span>)}{ts.length > 3 ? ` e mais ${ts.length - 3}` : ''}.</p>;
  const longe = fala.length > 170;
  return <>
    <div className="te-pe-txt">
      <TextoAnimado as="b" texto={a ? (a.ok ? (caiu.length || soltas.length ? `${a.por} conferiu o que ficou pronto.` : `${a.por} conferiu e está tudo certo.`) : ajustes.length ? `${a.por} conferiu e pede ajuste.` : `${a.por} não fechou a conferência.`) : 'Olhe a entrega no quadro e decida.'} />
      {fala && <p>{tudo || !longe ? fala : `${fala.slice(0, 160).replace(/\s+\S*$/, '')}… `}{longe && !tudo && <button className="te-link nodrag" onClick={() => setTudo(true)}>Ler tudo</button>}</p>}
      {ajustes.length > 0 && <ul>{ajustes.slice(0, tudo ? 12 : 3).map((x) => <li key={x}>{x}</li>)}</ul>}
      {ajustes.length > 3 && !tudo && <button className="te-link nodrag" onClick={() => setTudo(true)}>Mais {ajustes.length - 3}</button>}
      {lista('Ficou faltando:', caiu)}
      {lista('Confira:', soltas)}
      {!a && !soltas.length && !caiu.length && <p>O que a turma criou está tracejado até você aprovar.</p>}
    </div>
    <div className="te-pe-bt">
      <button className="btn nodrag" onClick={() => notify(avisoDesfazer(desfazerTrabalho(raiz.id)))}><Icon name="undo" size={14} />Desfazer tudo</button>
      <button className="btn p nodrag" onClick={() => aprovar(raiz.id)}>Aprovar</button>
    </div>
  </>;
}
