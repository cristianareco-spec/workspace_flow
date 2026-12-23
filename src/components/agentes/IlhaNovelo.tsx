/**
 * Ilha do novelo (ref. affectUI "Agent Island", recriada): fica embaixo, no meio da tela, perto de onde a mão está e
 * longe dos botões da janela.
 * - Alguém precisa de você: uma faixa fina, com a pergunta numa frase e dois botões. Quem quiser mais abre; quem não quer
 *   agora deixa para depois, e ela vira uma pílula. Uma pergunta por vez, na ordem em que chegaram.
 * - Uma entrega ficou pronta com o app aberto: a mesma faixa, que conta como terminou, para ver ou aprovar.
 * - No quadro aberto há mudanças tracejadas: a faixa mostra cada uma, aprova ou desfaz tudo.
 * - Todos trabalhando: uma pílula que diz o passo de agora. Clicando, abre os últimos passos.
 * O que um card já mostra à vista (o do novelo, o do mutirão, a pilha da tela Novelos) não aparece de novo aqui.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui';
import { Ponto, TextoAnimado } from '../MarcaMotion';
import { NoveloAvatar, type HumorNovelo } from '../NoveloAvatar';
import { useTrama } from '../../data/store';
import { aprovar, avisoDesfazer, desfazerTrabalho, pararTrabalho, responder } from '../../ai/novelos';
import { comoTerminou, familia, perguntasAbertas, resumoDoFecho, tipoDoPasso, type PerguntaAberta } from '../../data/painelNovelos';
import { botoesDaPergunta, idsPrevia, liberaAteOFim, resumir, type Novelo, type Trabalho } from '../../data/novelos';
import { faixaDaEntrega, faixaDaPergunta, type Mais } from '../../data/faixa';
import { juntar } from '../../data/tearMutirao';
import { notify } from '../Notice';
import { usePasseio, useVago } from '../passeio/loja';
import { enderecoDoNo, irAoTrabalho } from '../tear/lugar';
import { chaveFaz, chavePede, estaAVista, useAVista, useQuadroAberto, useQuadroNaFrente } from './aVista';
import { corDe, hora, HUMOR_DO_FECHO, ICONE_EVENTO, Mini } from './comum';
import { useSemEco, useTrava } from './Trava';
import '../../styles/agentes-painel.css';

/** Cada pergunta é uma: se o mesmo novelo perguntar outra coisa, o aviso volta mesmo que a anterior tenha ficado para depois. */
const chaveDa = (p: PerguntaAberta) => `${p.t.id}:${p.em}`;

export function IlhaNovelo() {
  const trabalhos = useTrama((s) => s.trabalhos), novelos = useTrama((s) => s.novelos), vistos = useAVista();
  const navigate = useNavigate(), calmo = useReducedMotion();
  const [aberta, setAberta] = useState(false), [depois, setDepois] = useState<string[]>([]);
  const lugar = useRef<HTMLDivElement>(null);
  const abertas = useMemo(() => perguntasAbertas(trabalhos), [trabalhos]);
  const vivos = useMemo(() => trabalhos.filter((t) => !t.pai && (t.status === 'rodando' || t.status === 'esperando')).sort((a, b) => b.inicio - a.inicio), [trabalhos]);
  const fila = abertas.filter((p) => !vistos[chavePede(p.t.id)]), daVez = fila.find((p) => !depois.includes(chaveDa(p)));
  const andando = vivos.filter((t) => !vistos[chaveFaz(t.id)] && !abertas.some((p) => p.raiz.id === t.id));

  // Entrega pronta para aprovar. Só a que terminou agora, com o app aberto e o card fora da vista: as outras já estão no sino e em Novelos.
  const [entregas, setEntregas] = useState<string[]>([]), antes = useRef(new Set<string>());
  useEffect(() => {
    const novas = trabalhos.filter((t) => t.status === 'revisao' && antes.current.has(t.id) && !estaAVista(chaveFaz(t.id))).map((t) => t.id);
    antes.current = new Set(vivos.map((t) => t.id));
    if (novas.length) setEntregas((e) => [...e, ...novas]);
  }, [trabalhos, vivos]);
  const tirar = (id: string) => setEntregas((e) => (e.includes(id) ? e.filter((x) => x !== id) : e));
  // Viu o card, está visto: não volta quando ele sair da tela.
  useEffect(() => { for (const id of entregas) if (vistos[chaveFaz(id)]) tirar(id); }, [entregas, vistos]);
  const entregue = entregas.map((id) => trabalhos.find((t) => t.id === id)).find((t) => t?.status === 'revisao' && !vistos[chaveFaz(t.id)]);
  const quer = daVez ? 'pede' : entregue ? 'entrega' : fila.length ? 'depois' : andando.length ? 'faz' : 'nada';
  // O trabalho nasce um instante antes de o card avisar que está à vista. A pílula de andamento espera esse instante; sem isso ela pisca.
  const [firme, setFirme] = useState(false);
  useEffect(() => {
    if (quer !== 'faz') { setFirme(quer !== 'nada'); return; }
    const t = setTimeout(() => setFirme(true), 600);
    return () => clearTimeout(t);
  }, [quer]);
  const modo = quer === 'faz' && !firme ? 'nada' : quer;

  // Entregas com mudanças neste quadro, à espera do seu sim (a mais nova primeiro). Uma faixa por vez: esta espera a outra sair.
  const quadro = useQuadroAberto((s) => s.chave), passou = useRef<Record<string, number>>({});
  const revisar = useMemo(() => (quadro ? trabalhos.filter((t) => t.status === 'revisao' && !t.pai).map((t) => ({ t, fam: familia(trabalhos, t.id).filter((x) => !x.fiscal) })).filter((x) => x.fam.some((y) => y.reg[quadro])).sort((a, b) => b.t.inicio - a.t.inicio) : []), [trabalhos, quadro]);
  // A barra fala do que está tracejado: só faz sentido com o quadro à vista.
  const naFrente = useQuadroNaFrente(revisar.length > 0);
  const barra = modo === 'pede' || modo === 'entrega' || !naFrente ? undefined : revisar.find(({ t }) => !vistos[chaveFaz(t.id)] && !depois.includes(`r:${t.id}`));
  // "Deixar para depois" vale até abrir o quadro de novo.
  useEffect(() => setDepois((d) => (d.some((x) => x.startsWith('r:')) ? d.filter((x) => !x.startsWith('r:')) : d)), [quadro]);

  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => { if (!lugar.current?.contains(e.target as Node)) setAberta(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberta(false); };
    window.addEventListener('pointerdown', fora); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fora); window.removeEventListener('keydown', esc); };
  }, [aberta]);
  // Os avisos curtos também moram embaixo: eles sobem para não ficar atrás da ilha.
  const vazio = modo === 'nada' && !barra;
  useLayoutEffect(() => {
    const el = lugar.current, raiz = document.documentElement;
    if (!el || vazio) return;
    const medir = () => raiz.style.setProperty('--ilha-alto', `${el.offsetHeight + 10}px`);
    medir();
    const o = new ResizeObserver(medir); o.observe(el);
    return () => { o.disconnect(); raiz.style.removeProperty('--ilha-alto'); };
  }, [vazio]);
  const clicou = useSemEco(lugar);

  const ver = (t: Trabalho) => { setAberta(false); navigate(irAoTrabalho(t)); };
  const nome = (id?: string) => novelos.find((n) => n.id === id);
  const chamado = fila.length > 1 ? `${fila.length} perguntas esperando você` : `${nome(fila[0]?.t.novelo)?.nome ?? 'O novelo'} precisa de você`;
  const pausa = (chave: string) => setDepois((d) => [...d.slice(-30), chave]);
  return (
    <div className="ag-ilha-lugar" ref={lugar} onClickCapture={(e) => clicou(e.timeStamp, (e.target as HTMLElement).closest('.ag-chama, .ag-revisa, .ag-ilha')?.getBoundingClientRect())}>
      <AnimatePresence initial={false}>
        {barra && <Revisar key={barra.t.id} {...barra} novelos={novelos} de={revisar.length} passou={passou.current} ir={navigate} fechar={() => pausa(`r:${barra.t.id}`)} />}
      </AnimatePresence>
      <AnimatePresence mode="popLayout" initial={false}>
        {modo === 'pede' && <Chama key={chaveDa(daVez!)} p={daVez!} n={nome(daVez!.t.novelo)} lugar={fila.indexOf(daVez!) + 1} de={fila.length} ver={() => ver(daVez!.raiz)} paraDepois={() => pausa(chaveDa(daVez!))} />}
        {modo === 'entrega' && <Entrega key={`e:${entregue!.id}`} t={entregue!} familia={familia(trabalhos, entregue!.id)} novelos={novelos} ver={() => { tirar(entregue!.id); ver(entregue!); }} fechar={() => tirar(entregue!.id)} />}
        {modo === 'depois' && (
          <motion.div key="depois" className="ag-ilha espera" initial={calmo ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
            <button className="ag-ilha-pilula" onClick={() => setDepois([])} aria-label={`${chamado}. Abrir.`}>
              <NaPilula n={nome(fila[0].t.novelo)} tam={28} />
              <span className="ag-ilha-txt">{chamado}</span>
              <Ponto jeito="pulsa" tam={9} />
            </button>
          </motion.div>
        )}
        {modo === 'faz' && <Andando key="faz" t={andando[0]} n={nome(andando[0].novelo)} trabalhos={trabalhos} mais={andando.length - 1} aberta={aberta} setAberta={setAberta} ver={() => ver(andando[0])} acompanhar={() => { setAberta(false); navigate('/novelos'); }} />}
      </AnimatePresence>
    </div>
  );
}
/** O clique só vale no aviso que a pessoa está vendo: nem enquanto ele sobe, quase invisível, nem depois que ela decidiu. */
function useClique() {
  const { presa, segura } = useTrava(''), fica = useIsPresent();
  return { onClickCapture: segura, pointerEvents: presa || !fica ? 'none' as const : 'auto' as const, fica };
}

/**
 * A forma de todo aviso: uma faixa fina, com quem chama espiando por cima da borda, o que é e no máximo dois botões.
 * Quem quiser saber mais toca no texto: o resto abre para cima e os botões não saem do lugar.
 */
type PropsFaixa = {
  jeito: 'ag-chama' | 'ag-revisa'; /** O trabalho de que este aviso fala: quem anda pela tela só corre até o aviso do que está fazendo. */ de: string; n?: Novelo; humor: HumorNovelo; /** O nome do aviso para quem usa leitor de tela. */ diz: string;
  titulo: string; sub?: string; /** Só aparece para quem abrir: o que falta ler vem antes do pedido. */ mais: Mais[]; pedido: string; /** Botões que só fazem sentido depois de ler. */ acoes?: ReactNode; /** Posição na fila de perguntas. */ fila?: [number, number];
  fechar: () => void; /** Até dois, o principal por último. */ children: ReactNode;
};
function Faixa({ jeito, de, n, humor, diz, titulo, sub, mais, pedido, acoes, fila, fechar, children }: PropsFaixa) {
  const calmo = useReducedMotion(), pilha = !!fila && fila[1] > 1, { onClickCapture, pointerEvents, fica } = useClique();
  // Ele pode estar vindo pela tela até aqui: a pelúcia do aviso espera ele chegar, senão seriam dois.
  const vem = usePasseio((s) => !!n && !!s.vem[n.id]), vago = useVago(n?.id);
  const [aberta, setAberta] = useState(false), eu = useId();
  return (
    // Entra um instante depois: se o card dela já estiver à vista, este aviso nem chega a aparecer.
    <motion.section className={`ag-faixa ${jeito}${pilha ? ' mais' : ''}${aberta ? ' aberta' : ''}`} role={jeito === 'ag-chama' ? 'alertdialog' : 'region'} aria-label={diz} style={{ '--cor': corDe(n), pointerEvents } as CSSProperties} onClickCapture={onClickCapture}
      onKeyDown={(e) => { if (e.key === 'Escape' && aberta) { e.stopPropagation(); setAberta(false); } }}
      initial={calmo ? { opacity: 0 } : { y: 56, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={calmo ? { opacity: 0, transition: { duration: 0 } } : { y: 40, opacity: 0, scale: 0.97, transition: { duration: 0.16 } }}
      transition={calmo ? { duration: 0, delay: 0.25 } : { type: 'spring', stiffness: 300, damping: 24, delay: 0.25 }}>
      <AnimatePresence initial={false}>
        {aberta && (
          <motion.div id={eu} className="ag-faixa-mais" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={calmo ? { duration: 0 } : { duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}>
            <div>
              {mais.map((x, i) => (x.jeito === 'texto' ? <p key={i}>{x.texto}</p> : <pre key={i} className={x.jeito === 'codigo' ? 'cod' : undefined}>{x.texto}</pre>))}
              <p className="ag-faixa-pedido"><b>O pedido</b>{pedido}</p>
              {acoes && <span className="ag-faixa-bt">{acoes}</span>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="ag-faixa-linha">
        {n && (
          <motion.span className={`ag-faixa-bicho${vem ? ' ps-espera' : vago ? ' ps-vago' : ''}`} data-aviso-de={n.id} data-aviso-do={de} data-indo={fica ? undefined : ''} initial={calmo ? false : { y: 46, rotate: -18 }} animate={{ y: 0, rotate: 0 }} transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 240, damping: 12, delay: 0.38 }}>
            <NoveloAvatar a={n.avatar} tam={BICHO} humor={humor} titulo={n.nome} />
          </motion.span>
        )}
        <button type="button" className="ag-faixa-diz" aria-expanded={aberta} aria-controls={aberta ? eu : undefined} title={aberta ? 'Mostrar menos' : 'Mostrar mais'} onClick={(e) => { if (e.detail < 2) setAberta((v) => !v); }}>
          <span className="ag-faixa-tit"><TextoAnimado as="b" texto={titulo} atraso={0.25} /><Icon name="chev-d" size={14} /></span>
          {(sub || pilha) && <small>{sub && <span>{sub}</span>}{pilha && <i>{fila![0]} de {fila![1]}</i>}</small>}
        </button>
        <span className="ag-faixa-bt">{children}</span>
        <button type="button" className="ag-faixa-x" onClick={fechar} aria-label="Deixar para depois" title="Deixar para depois"><Icon name="minus" size={16} /></button>
      </div>
    </motion.section>
  );
}
/** Do tamanho de quem anda pela tela, um pouco maior: aqui ele fala com você. */
const BICHO = 82;

function Chama({ p: { t, raiz, em }, n, lugar, de, ver, paraDepois }: { p: PerguntaAberta; n?: Novelo; lugar: number; de: number; ver: () => void; paraDepois: () => void }) {
  const q = t.pergunta!, quem = n?.nome ?? 'O novelo', b = botoesDaPergunta(q.ferramenta), plano = q.ferramenta === 'aprovar_plano', f = faixaDaPergunta({ t, raiz });
  const ateOFim = liberaAteOFim(q.ferramenta);
  const sim = <button className={`btn${plano ? '' : ' p'}`} onClick={() => responder(t.id, true, false, em)}>{b.sim}</button>, nao = b.nao && <button className="btn" onClick={() => responder(t.id, false, false, em)}>{b.nao}</button>;
  const olhar = <button className={`btn${plano ? ' p' : ''}`} onClick={ver}>{b.ver}</button>;
  return (
    <Faixa jeito="ag-chama" de={raiz.id} n={n} humor="esperando" diz={`${quem} precisa da sua decisão`} titulo={f.titulo} sub={f.sub} fila={[lugar, de]} fechar={paraDepois} mais={f.mais} pedido={raiz.pedido}
      // Aprovar um plano sem ler é escolha da pessoa, não o caminho pronto: por isso fica aqui dentro.
      acoes={plano ? <>{nao}{sim}</> : (ateOFim || nao) && <>
        {ateOFim && <button className="btn" onClick={() => responder(t.id, true, true, em)} title="Vale só para mudanças no quadro desta tarefa. Apagar e mexer em código continuam perguntando.">Permitir até o fim</button>}
        {nao && olhar}
      </>}>
      {plano ? olhar : <>{nao || olhar}{sim}</>}
    </Faixa>
  );
}

/** Acabou e espera o seu sim. Conta como terminou de verdade; ver vem primeiro, aprovar sem olhar é escolha da pessoa. */
function Entrega({ t, familia: f, novelos, ver, fechar }: { t: Trabalho; familia: Trabalho[]; novelos: Novelo[]; ver: () => void; fechar: () => void }) {
  const x = faixaDaEntrega(t, f, novelos);
  return (
    <Faixa jeito="ag-chama" de={t.id} n={novelos.find((y) => y.id === t.novelo)} humor={HUMOR_DO_FECHO[x.tom]} diz={x.titulo} titulo={x.titulo} sub={x.sub} fechar={fechar} mais={x.mais} pedido={t.pedido}>
      <button className="btn" onClick={() => aprovar(t.id)}>Aprovar</button>
      <button className="btn p" onClick={ver}>Ver a entrega</button>
    </Faixa>
  );
}

const conta = (k: number, um: string, varios: string) => `${k} ${k === 1 ? um : varios}`;
/** O que está tracejado neste quadro espera o seu sim. "Ver" leva a cada mudança, uma por vez, até em outro quadro da mesma entrega. */
type PropsRevisar = { t: Trabalho; fam: Trabalho[]; novelos: Novelo[]; de: number; passou: Record<string, number>; ir: (rota: string) => void; fechar: () => void };
function Revisar({ t, fam, novelos, de, passou, ir, fechar }: PropsRevisar) {
  const n = novelos.find((x) => x.id === t.novelo), fim = comoTerminou(t, novelos), avisa = resumoDoFecho(fim);
  const quem = t.mutirao ? 'A turma' : n?.nome ?? 'O novelo', ajud = t.mutirao ? 0 : fam.length - 1;
  const r = fam.map((x) => resumir(x.reg)), soma = (q: 'criados' | 'mudados' | 'apagados' | 'setas') => r.reduce((s, x) => s + x[q], 0);
  const mudancas = () => {
    const b = useTrama.getState().boards, onde = new Map<string, string>();
    for (const x of fam) for (const q of Object.keys(x.reg)) for (const id of idsPrevia(x.reg, q)) if (b[q]?.nodes.some((no) => no.id === id)) onde.set(id, q);
    return [...onde];
  };
  // Conta o que ainda está tracejado no quadro: o que ele apagou não dá para ver, e o que você já apagou não espera mais nada.
  const l = mudancas(), foi = soma('apagados'), fez = juntar([...(l.length ? [`deixou ${conta(l.length, 'mudança tracejada', 'mudanças tracejadas')}`] : []), ...(foi ? [`apagou ${conta(foi, 'elemento', 'elementos')}`] : [])]) || (soma('setas') ? `mudou ${conta(soma('setas'), 'ligação', 'ligações')}` : 'terminou, e nada do que fez continua no quadro');
  const ver = () => {
    const agora = mudancas(), i = (passou[t.id] ?? -1) + 1;
    if (!agora.length) return;
    passou[t.id] = i % agora.length;
    const [id, q] = agora[passou[t.id]];
    ir(`${enderecoDoNo(q, id)}&ver`);
  };
  const espera = de > 1 ? `Mais ${conta(de - 1, 'entrega espera', 'entregas esperam')} você neste quadro.` : undefined, desfazer = <button className="btn" onClick={() => notify(avisoDesfazer(desfazerTrabalho(t.id)))}>Desfazer tudo</button>;
  return (
    <Faixa jeito="ag-revisa" de={t.id} n={n} humor={HUMOR_DO_FECHO[fim.tom]} diz="Entrega para revisar" titulo={`${quem} ${fez}${ajud > 0 ? ` (com ${conta(ajud, 'ajudante', 'ajudantes')})` : ''}.`} sub={avisa ?? espera} fechar={fechar} mais={avisa && espera ? [{ jeito: 'texto', texto: espera }] : []} pedido={t.pedido} acoes={l.length > 0 && desfazer}>
      {l.length > 0 ? <button className="btn" onClick={ver} title={l.length > 1 ? 'Vai até cada mudança, uma por vez' : 'Vai até a mudança'}>Ver</button> : desfazer}
      <button className="btn p" onClick={() => aprovar(t.id)}>Aprovar</button>
    </Faixa>
  );
}

/** A miniatura dele na pílula. Se ele saiu andando pela tela, fica só o lugar. */
function NaPilula({ n, tam }: { n?: Novelo; tam: number }) {
  const vago = useVago(n?.id);
  return <span className={`ag-ilha-mini${vago ? ' ps-vago' : ''}`} data-mini-de={n?.id} style={{ width: tam, height: tam, '--cor': corDe(n) } as CSSProperties}><Mini n={n} tam={tam} /></span>;
}

type PropsAndando = { t: Trabalho; n?: Novelo; trabalhos: Trabalho[]; mais: number; aberta: boolean; setAberta: (f: (v: boolean) => boolean) => void; ver: () => void; acompanhar: () => void };
function Andando({ t, n, trabalhos, mais, aberta, setAberta, ver, acompanhar }: PropsAndando) {
  const calmo = useReducedMotion();
  const passos = useMemo(() => trabalhos.filter((x) => x.id === t.id || x.pai === t.id).flatMap((x) => x.passos).sort((a, b) => b.at - a.at), [trabalhos, t.id]);
  const ultimo = passos[0], frase = ultimo?.texto ?? 'começando';
  return (
    <motion.div layout transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }} className={`ag-ilha${aberta ? ' aberta' : ''}`} style={{ '--cor': corDe(n) } as CSSProperties} initial={calmo ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
      {aberta && (
        <motion.div className="ag-ilha-painel" initial={calmo ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
          <p className="ag-ilha-pedido"><b>{n?.nome ?? 'Novelo'}</b> · {t.pedido}</p>
          <ol className="ag-ilha-passos">
            {passos.slice(0, 5).map((p, i) => <li key={i}><Icon name={ICONE_EVENTO[tipoDoPasso(p)]} size={13} /><span className="ell">{p.texto}</span><time>{hora(p.at)}</time></li>)}
            {!passos.length && <li className="t3">Nenhum passo ainda.</li>}
          </ol>
          <div className="ag-ilha-acoes">
            <button className="btn s" onClick={ver}>Ver no quadro</button>
            <button className="btn s ghost" onClick={acompanhar}>Acompanhar</button>
            <button className="btn s ghost" onClick={() => { pararTrabalho(t.id); setAberta(() => false); }}><Icon name="stop" size={13} />Parar</button>
          </div>
        </motion.div>
      )}
      <motion.button layout="position" className="ag-ilha-pilula" onClick={() => setAberta((v) => !v)} aria-expanded={aberta} aria-label={`${n?.nome ?? 'Novelo'}: ${frase}`}>
        <NaPilula n={n} tam={26} />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={ultimo?.at ?? t.status} className="ag-ilha-txt ell" initial={calmo ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={calmo ? undefined : { opacity: 0, y: -8 }}>{frase}</motion.span>
        </AnimatePresence>
        {mais > 0 && <span className="ag-ilha-mais">+{mais}</span>}
        <i className="ag-ilha-luz" aria-hidden="true" />
      </motion.button>
    </motion.div>
  );
}
