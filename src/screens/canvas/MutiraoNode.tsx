/**
 * O mutirão no quadro (0.42): a pessoa diz o que quer pronto, vê o plano antes de começar e acompanha a turma
 * trabalhando. Cada novelo desenrola o próprio fio, cada tarefa é um nó e a entrega é uma malha tecida por todos.
 * O card só guarda qual trabalho mostra: apagar o card não apaga nem para o trabalho.
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReactFlow, useViewportStore, type ViewportStore } from '@xyflow/react';
import { AnimatePresence } from 'motion/react';
import { Icon } from '../../components/ui';
import { TextoAnimado } from '../../components/MarcaMotion';
import { NoveloAvatar } from '../../components/NoveloAvatar';
import { useAgora } from '../../components/agentes/comum';
import { chaveFaz, chavePede, useMostra } from '../../components/agentes/aVista';
import { enderecoDoNo } from '../../components/tear/lugar';
import { Bola } from '../../components/tear/desenhos';
import { Chamar, type Lugar } from '../../components/tear/Chamar';
import { Decisao } from '../../components/tear/Decisao';
import { Ficha } from '../../components/tear/Ficha';
import { GuardarReceita } from '../../components/tear/Receitas';
import { Palco } from '../../components/tear/Palco';
import { Montando } from '../../components/tear/Montando';
import { FiosNoQuadro } from '../../components/tear/FiosNoQuadro';
import { useTrama } from '../../data/store';
import { desenharTear, duracao, numeroCurto, situacaoDo } from '../../data/tearMutirao';
import { familia } from '../../data/painelNovelos';
import { guardarRascunho, mutiroes, useRascunho } from '../../ai/mutirao';
import { notify } from '../../components/Notice';
import type { Trabalho } from '../../data/novelos';
import { useCanvasActions } from './context';
import { Ports, Resizer, useBorn, type P } from './nodes';
import '../../styles/tear-mutirao.css';

/** Topo, rodapé e respiro, fora das faixas; e a coluna da malha, fora do tear. */
const FORA = 246, MALHA = 236;

/** Abaixo deste zoom a pergunta fica pequena demais para ler, e o aviso da tela assume. */
const daParaLer = (s: ViewportStore) => s.transform[2] >= 0.6;

export const MutiraoNode = memo(function MutiraoNode({ id, data, selected }: P<{ trabalho?: string; /** Para qual plano o card já cresceu. */ coube?: string }>) {
  const born = useBorn(id), rf = useReactFlow(), navegar = useNavigate();
  const { spaceId, boardKey, update } = useCanvasActions();
  const trabalhos = useTrama((s) => s.trabalhos), novelos = useTrama((s) => s.novelos);
  const raiz = trabalhos.find((t) => t.id === data.trabalho && t.mutirao);
  const etapa = boardKey.includes('~') ? boardKey.split('~')[1] : '';
  const nomeEtapa = useTrama((s) => (etapa ? String((s.boards[spaceId]?.nodes.find((x) => x.id === etapa)?.data as { title?: string })?.title ?? '') : ''));
  const lugar = useMemo<Lugar>(() => ({ espaco: spaceId, contexto: etapa ? `A turma foi chamada dentro do workspace da etapa "${nomeEtapa}" (espaco_id ${spaceId}, etapa_id ${etapa}). Trabalhe nesse workspace, a menos que o pedido diga outro lugar.` : '' }), [spaceId, etapa, nomeEtapa]);
  // Voltou para um card com um pedido pela metade: a ficha dele abre de novo, do jeito que estava.
  const [aberta, setAberta] = useState<string | undefined>(() => useRascunho.getState().de[data.trabalho ?? '']?.tarefa), [guarda, setGuarda] = useState(false), [inicial, setInicial] = useState('');
  const abrirTrabalho = (t: string) => { setInicial(''); setAberta(undefined); setGuarda(false); update(id, { trabalho: t }); };
  const outro = (objetivo = '') => { setInicial(objetivo); setAberta(undefined); setGuarda(false); update(id, { trabalho: undefined }); };
  // Já tem uma turma trabalhando neste espaço sem card: oferece mostrar aqui.
  const solta = useMemo(() => (raiz ? undefined : trabalhos.find((t) => t.mutirao && t.espaco === spaceId && t.mutirao.fase !== 'fim')), [raiz, trabalhos, spaceId]);

  // Mais gente, mais faixas: o card cresce para ninguém ficar espremido (nunca encolhe o que a pessoa aumentou).
  const m = raiz?.mutirao, plano = m?.tarefas.map((t) => `${t.novelo} ${t.titulo}`).join('\n') ?? '', coube = plano ? `${raiz!.id}:${m!.tarefas.length}:${plano.length}` : '';
  useEffect(() => {
    const n = coube && coube !== data.coube ? rf.getNode(id) : undefined, w = Number(n?.width ?? n?.measured?.width ?? 0), h = Number(n?.height ?? n?.measured?.height ?? 0);
    if (!n || !w || !h) return;
    const precisa = desenharTear(m!.tarefas, m!.participantes, w - MALHA).altura + FORA;
    // Uma vez por plano, e fica anotado no card: se a pessoa diminuir depois, continua do jeito dela e o tear rola.
    rf.updateNode(id, { ...(h < precisa ? { height: precisa } : {}), data: { ...n.data, coube } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coube, id]);

  const ver = (ids: string[]) => {
    const st = useTrama.getState(), aqui = ids.filter((x) => rf.getNode(x));
    if (aqui.length) { void rf.fitView({ nodes: aqui.map((x) => ({ id: x })), duration: 700, padding: 0.3, maxZoom: 1.1 }); return; }
    const k = Object.keys(st.boards).find((b) => st.boards[b]?.nodes.some((n) => ids.includes(n.id))), alvo = k && ids.find((x) => st.boards[k]!.nodes.some((n) => n.id === x));
    if (k && alvo) navegar(enderecoDoNo(k, alvo));
  };

  return (
    <div className={`te-el${born}${selected ? ' te-sel' : ''}`}>
      <Resizer selected={selected} minWidth={820} minHeight={560} />
      <div className="te-corpo">
        {raiz ? <Andamento key={raiz.id} raiz={raiz} aberta={aberta} setAberta={setAberta} guarda={guarda} setGuarda={setGuarda} outro={outro} ver={ver} expandir={() => void rf.fitView({ nodes: [{ id }], duration: 600, padding: 0.05, maxZoom: 1.6 })} /> : <>
          {solta && <button type="button" className="te-solta nodrag" onClick={() => abrirTrabalho(solta.id)}><NoveloDe id={solta.mutirao!.lider} /><span>A turma já está trabalhando neste espaço: {solta.pedido.length > 90 ? `${solta.pedido.slice(0, 88)}…` : solta.pedido}</span><b>Mostrar aqui</b></button>}
          <Chamar key={inicial} lugar={lugar} abrir={abrirTrabalho} inicial={inicial} />
        </>}
      </div>
      {raiz && <FiosNoQuadro card={id} raiz={raiz.id} trabalhos={trabalhos} novelos={novelos} chave={boardKey} />}
      <Ports />
    </div>
  );
});
function NoveloDe({ id }: { id: string }) { const n = useTrama((s) => s.novelos.find((x) => x.id === id)); return n ? <NoveloAvatar a={n.avatar} tam={44} titulo={n.nome} /> : null; }

type PropsAndamento = { raiz: Trabalho; aberta?: string; setAberta: (id?: string) => void; guarda: boolean; setGuarda: (v: boolean) => void; outro: (objetivo?: string) => void; ver: (ids: string[]) => void; expandir: () => void };
function Andamento({ raiz, aberta, setAberta, guarda, setGuarda, outro, ver, expandir }: PropsAndamento) {
  const todos = useTrama((s) => s.trabalhos), novelos = useTrama((s) => s.novelos), m = raiz.mutirao!, vivo = m.fase !== 'fim';
  const agora = useAgora(vivo, 5000);
  const trabalhos = useMemo(() => familia(todos, raiz.id), [raiz.id, todos]);
  const sit = situacaoDo(raiz, trabalhos, novelos, agora), tarefa = m.tarefas.find((t) => t.id === aberta);
  // O plano acabou de chegar com a tela aberta: os fios entram um a um. Quem abriu depois vê tudo no lugar.
  const planejava = useRef(m.fase === 'planejando'), [estreia, setEstreia] = useState(false);
  useEffect(() => {
    if (m.fase === 'planejando') { planejava.current = true; return; }
    if (!planejava.current) return;
    planejava.current = false; setEstreia(true);
    const t = window.setTimeout(() => setEstreia(false), 4000);
    return () => window.clearTimeout(t);
  }, [m.fase]);
  // Enquanto o topo e o rodapé estão à vista, a ilha não repete o andamento, a pergunta nem a entrega (que se aprova no rodapé).
  // Com mais de uma pergunta, o rodapé conta quantas são: nenhuma delas vira aviso enquanto ele está à vista.
  const leio = useViewportStore(daParaLer), revisa = raiz.status === 'revisao';
  const topo = useMostra(revisa ? undefined : chaveFaz(raiz.id), leio);
  const pe = useMostra(revisa ? chaveFaz(raiz.id) : [...sit.pedidos.map((x) => x.trabalho), ...(raiz.status === 'esperando' ? [raiz.id] : [])].map(chavePede), leio);
  // Fechar a ficha ou trocar de tarefa guarda o que foi escrito. O que ainda não vale fica aberto, com o motivo.
  const abrir = (id?: string) => {
    const r = guardarRascunho(raiz.id);
    if (r.ok && r.mudou) notify('Plano mudado.');
    setAberta(r.ok ? id : useRascunho.getState().de[raiz.id]?.tarefa);
  };
  const chegou = estreia || (planejava.current && m.fase !== 'planejando');
  const resto = m.orcamento ? 1 - m.usados / m.orcamento : 0, tempo = (raiz.fim ?? agora) - raiz.inicio;
  // O gasto de quem está trabalhando agora ainda não entrou na conta da raiz.
  const agoraGasta = trabalhos.filter((t) => t.pai === raiz.id && (t.status === 'rodando' || t.status === 'esperando')).reduce((s, t) => s + t.usados.tokens, 0), gasto = m.usados + (vivo ? agoraGasta : 0);
  // A ficha abre por cima do tear, nunca do rodapé: a decisão fica sempre à vista.
  return <>
    <div className="te-cima">
    <header className="te-topo" ref={topo}>
      <div className="te-diz">
        <p className="te-objetivo" title={raiz.pedido}><Icon name="users" size={14} />{raiz.pedido}</p>
        <h3 className="te-frase" aria-live="polite"><TextoAnimado key={sit.titulo} texto={sit.titulo} /></h3>
        {sit.momento !== 'pergunta' && sit.texto && <p className="te-detalhe">{sit.texto}</p>}
      </div>
      <div className="te-lado">
        <div className="te-gasto" title={`${gasto.toLocaleString('pt-BR')} de ${m.orcamento.toLocaleString('pt-BR')} tokens de IA`}>
          <Bola resto={vivo ? 1 - gasto / m.orcamento : resto} tam={54} />
          <span><b>{gasto ? numeroCurto(gasto) : 'Nada gasto'}</b>de até {numeroCurto(m.orcamento)}<br />{vivo && m.fase === 'aprovar' ? 'esperando o seu sim' : duracao(tempo)}</span>
        </div>
        <div className="te-botoes nodrag">
          {vivo && m.fase !== 'aprovar' && !m.pausa && <button className="btn i" onClick={() => mutiroes.pausar(raiz.id)} aria-label="Pausar" title="Pausar: quem está trabalhando termina, e nada novo começa"><Icon name="pause" size={15} /></button>}
          {vivo && m.fase !== 'aprovar' && <button className="btn i" onClick={() => mutiroes.parar(raiz.id)} aria-label="Parar tudo" title="Parar tudo: o que ficou pronto continua para você decidir"><Icon name="stop" size={15} /></button>}
          {!vivo && <button className="btn i" onClick={() => outro()} aria-label="Chamar de novo" title="Chamar de novo"><Icon name="plus" size={15} /></button>}
          <button className="btn i" onClick={expandir} aria-label="Ver grande" title="Ver grande"><Icon name="fit" size={15} /></button>
        </div>
      </div>
    </header>
    {m.tarefas.length ? <Palco raiz={raiz} trabalhos={trabalhos} novelos={novelos} sit={sit} agora={agora} aberta={aberta} abrir={(id) => abrir(aberta === id ? undefined : id)} estreia={chegou} /> : <Montando raiz={raiz} novelos={novelos} sit={sit} />}
    <AnimatePresence>
      {tarefa && <Ficha key="ficha" raiz={raiz} tarefa={tarefa} trabalhos={trabalhos} novelos={novelos} fechar={() => abrir(undefined)} abrir={abrir} ver={ver} />}
      {guarda && !tarefa && <GuardarReceita key="guardar" raiz={raiz} fechar={() => setGuarda(false)} />}
    </AnimatePresence>
    </div>
    <div className="te-pe-lugar" ref={pe}><Decisao raiz={raiz} trabalhos={todos} novelos={novelos} sit={sit} abrir={abrir} guardar={() => { setAberta(undefined); setGuarda(true); }} outro={outro} /></div>
  </>;
}
