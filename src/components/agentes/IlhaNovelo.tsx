/**
 * Ilha do novelo (ref. affectUI "Agent Island", recriada): fica embaixo, no meio da tela, perto de onde a mão está e
 * longe dos botões da janela.
 * - Alguém precisa de você: um aviso grande, com a pelúcia, a pergunta inteira e os botões à vista. Fica até você
 *   responder ou deixar para depois.
 * - Uma entrega ficou pronta com o app aberto: o mesmo aviso, contente, para ver ou aprovar.
 * - No quadro aberto há mudanças tracejadas: uma barra que mostra cada uma, aprova ou desfaz tudo.
 * - Todos trabalhando: uma pílula que diz o passo de agora. Clicando, abre os últimos passos.
 * O que um card já mostra à vista (o do novelo, o do mutirão, a pilha da tela Novelos) não aparece de novo aqui.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui';
import { Ponto, TextoAnimado } from '../MarcaMotion';
import { NoveloAvatar, type HumorNovelo } from '../NoveloAvatar';
import { useTrama } from '../../data/store';
import { aprovar, avisoDesfazer, desfazerTrabalho, pararTrabalho, responder } from '../../ai/novelos';
import { familia, tipoDoPasso } from '../../data/painelNovelos';
import { botoesDaPergunta, idsPrevia, liberaAteOFim, resumir, type Novelo, type Trabalho } from '../../data/novelos';
import { juntar } from '../../data/tear';
import { notify } from '../Notice';
import { enderecoDoNo, irAoTrabalho } from '../tear/lugar';
import { chaveFaz, chavePede, estaAVista, useAVista, useQuadroAberto } from './aVista';
import { corDe, hora, ICONE_EVENTO, Mini } from './comum';
import '../../styles/agentes-painel.css';

type Ativo = { t: Trabalho; pede?: Trabalho };
/** Cada pergunta é uma: se o mesmo novelo perguntar outra coisa, o aviso volta mesmo que a anterior tenha ficado para depois. */
const daPergunta = (p: Trabalho) => `${p.id}:${p.passos.filter((x) => x.tipo === 'perguntou').at(-1)?.at ?? p.pergunta?.texto ?? ''}`;

export function IlhaNovelo() {
  const trabalhos = useTrama((s) => s.trabalhos), novelos = useTrama((s) => s.novelos), vistos = useAVista();
  const navigate = useNavigate(), calmo = useReducedMotion();
  const [aberta, setAberta] = useState(false), [depois, setDepois] = useState<string[]>([]);
  const lugar = useRef<HTMLDivElement>(null);
  // Cada entrega aparece uma vez; se alguém dela pergunta algo (até um ajudante), a pergunta vem para cá (0.42).
  const ativos = useMemo(() => {
    const vivos = trabalhos.filter((t) => t.status === 'rodando' || t.status === 'esperando');
    const pergunta = (id: string, fundo = 0): Trabalho | undefined => {
      const eu = vivos.find((x) => x.id === id);
      if (eu?.status === 'esperando') return eu;
      if (fundo < 6) for (const f of trabalhos) if (f.pai === id) { const p = pergunta(f.id, fundo + 1); if (p) return p; }
      return undefined;
    };
    return vivos.filter((t) => !t.pai).map((t): Ativo => ({ t, pede: pergunta(t.id) })).sort((a, b) => b.t.inicio - a.t.inicio);
  }, [trabalhos]);
  const fila = ativos.filter((x) => x.pede && !vistos[chavePede(x.pede.id)]).sort((a, b) => a.t.inicio - b.t.inicio);
  const daVez = fila.find((x) => !depois.includes(daPergunta(x.pede!)));
  const andando = ativos.filter((x) => !x.pede && !vistos[chaveFaz(x.t.id)]);

  // Entrega pronta para aprovar. Só a que terminou agora, com o app aberto e o card fora da vista: as outras já estão no sino e em Novelos.
  const [entregas, setEntregas] = useState<string[]>([]), antes = useRef(new Set<string>());
  useEffect(() => {
    const novas = trabalhos.filter((t) => t.status === 'revisao' && antes.current.has(t.id) && !estaAVista(chaveFaz(t.id))).map((t) => t.id);
    antes.current = new Set(ativos.map((x) => x.t.id));
    if (novas.length) setEntregas((e) => [...e, ...novas]);
  }, [trabalhos, ativos]);
  const tirar = (id: string) => setEntregas((e) => (e.includes(id) ? e.filter((x) => x !== id) : e));
  // Viu o card, está visto: não volta quando ele sair da tela.
  useEffect(() => { for (const id of entregas) if (vistos[chaveFaz(id)]) tirar(id); }, [entregas, vistos]);
  const entregue = entregas.map((id) => trabalhos.find((t) => t.id === id)).find((t) => t?.status === 'revisao');
  const quer = daVez ? 'pede' : entregue ? 'entrega' : fila.length ? 'depois' : andando.length ? 'faz' : 'nada';
  // O trabalho nasce um instante antes de o card avisar que está à vista. A pílula de andamento espera esse instante; sem isso ela pisca.
  const [firme, setFirme] = useState(false);
  useEffect(() => {
    if (quer !== 'faz') { setFirme(quer !== 'nada'); return; }
    const t = setTimeout(() => setFirme(true), 600);
    return () => clearTimeout(t);
  }, [quer]);
  const modo = quer === 'faz' && !firme ? 'nada' : quer;

  // Entregas com mudanças neste quadro, à espera do seu sim (a mais nova primeiro). Um cartão grande por vez: a barra espera ele sair.
  const quadro = useQuadroAberto((s) => s.chave), passou = useRef<Record<string, number>>({});
  const revisar = useMemo(() => (quadro ? trabalhos.filter((t) => t.status === 'revisao' && !t.pai).map((t) => ({ t, fam: familia(trabalhos, t.id).filter((x) => !x.fiscal) })).filter((x) => x.fam.some((y) => y.reg[quadro])).sort((a, b) => b.t.inicio - a.t.inicio) : []), [trabalhos, quadro]);
  const barra = modo === 'pede' || modo === 'entrega' ? undefined : revisar.find(({ t }) => !vistos[chaveFaz(t.id)] && !depois.includes(`r:${t.id}`));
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
    if (!el || vazio) { raiz.style.removeProperty('--ilha-topo'); return; }
    const medir = () => raiz.style.setProperty('--ilha-topo', `${Math.round(parseFloat(getComputedStyle(el).bottom) + el.offsetHeight)}px`);
    medir();
    const o = new ResizeObserver(medir); o.observe(el);
    return () => { o.disconnect(); raiz.style.removeProperty('--ilha-topo'); };
  }, [vazio]);

  const ver = (t: Trabalho) => { setAberta(false); navigate(irAoTrabalho(t)); };
  const nome = (id?: string) => novelos.find((n) => n.id === id);
  return (
    <div className="ag-ilha-lugar" ref={lugar}>
      <AnimatePresence initial={false}>
        {barra && <Revisar key={barra.t.id} {...barra} n={nome(barra.t.novelo)} de={revisar.length} passou={passou.current} ir={navigate} fechar={() => setDepois((d) => [...d.slice(-30), `r:${barra.t.id}`])} />}
      </AnimatePresence>
      <AnimatePresence mode="popLayout" initial={false}>
        {modo === 'pede' && <Chama key={daPergunta(daVez!.pede!)} x={daVez!} n={nome(daVez!.pede!.novelo)} lugar={fila.indexOf(daVez!) + 1} de={fila.length} ver={() => ver(daVez!.t)} paraDepois={() => setDepois((d) => [...d.slice(-30), daPergunta(daVez!.pede!)])} />}
        {modo === 'entrega' && <Entrega key={`e:${entregue!.id}`} t={entregue!} familia={familia(trabalhos, entregue!.id)} novelos={novelos} ver={() => { tirar(entregue!.id); ver(entregue!); }} fechar={() => tirar(entregue!.id)} />}
        {modo === 'depois' && (
          <motion.div key="depois" className="ag-ilha espera" initial={calmo ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
            <button className="ag-ilha-pilula" onClick={() => setDepois([])} aria-label={fila.length > 1 ? `${fila.length} perguntas esperando você. Abrir.` : `${nome(fila[0].pede!.novelo)?.nome ?? 'O novelo'} precisa de você. Abrir.`}>
              <Mini n={nome(fila[0].pede!.novelo)} tam={28} />
              <span className="ag-ilha-txt">{fila.length > 1 ? `${fila.length} perguntas esperando você` : `${nome(fila[0].pede!.novelo)?.nome ?? 'O novelo'} precisa de você`}</span>
              <Ponto jeito="pulsa" tam={9} />
            </button>
          </motion.div>
        )}
        {modo === 'faz' && <Andando key="faz" x={andando[0]} n={nome(andando[0].t.novelo)} trabalhos={trabalhos} mais={andando.length - 1} aberta={aberta} setAberta={setAberta} ver={() => ver(andando[0].t)} acompanhar={() => { setAberta(false); navigate('/novelos'); }} />}
      </AnimatePresence>
    </div>
  );
}

const curto = (x: string) => (x.length > 130 ? `${x.slice(0, 126).replace(/\s+\S*$/, '')}…` : x);

/** O cartão grande: a pelúcia, o que ela diz e os botões. */
type PropsCartao = { n?: Novelo; humor: HumorNovelo; diz: string; titulo: string; texto: string; detalhe?: string; /** Posição na fila de perguntas. */ fila?: [number, number]; fechar: () => void; fecharDiz: string; children: ReactNode };
function Cartao({ n, humor, diz, titulo, texto, detalhe, fila, fechar, fecharDiz, children }: PropsCartao) {
  const calmo = useReducedMotion(), mais = !!fila && fila[1] > 1;
  return (
    // Entra um instante depois: se o card dela já estiver à vista, este aviso nem chega a aparecer.
    <motion.section className={`ag-chama${mais ? ' mais' : ''}`} role="alertdialog" aria-label={diz} style={{ '--cor': corDe(n) } as CSSProperties}
      initial={calmo ? { opacity: 0 } : { y: 110, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={calmo ? { opacity: 0 } : { y: 60, opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
      transition={calmo ? { duration: 0, delay: 0.25 } : { type: 'spring', stiffness: 260, damping: 22, delay: 0.25 }}>
      {n && (
        <motion.span className="ag-chama-bicho" initial={calmo ? false : { y: 90, rotate: -18 }} animate={{ y: 0, rotate: 0 }} transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 11, delay: 0.42 }}>
          <NoveloAvatar a={n.avatar} tam={148} humor={humor} titulo={n.nome} />
        </motion.span>
      )}
      <div className="ag-chama-txt">
        <TextoAnimado as="b" className="ag-chama-tit" texto={titulo} atraso={0.3} />
        <p>{texto}</p>
        {detalhe && <pre>{detalhe}</pre>}
      </div>
      <div className="ag-chama-bt">{children}</div>
      {mais && <span className="ag-chama-n">{fila![0]} de {fila![1]}</span>}
      <button className="ag-chama-x" onClick={fechar} aria-label={fecharDiz} title={fecharDiz}><Icon name="chev-d" size={18} /></button>
    </motion.section>
  );
}

function Chama({ x, n, lugar, de, ver, paraDepois }: { x: Ativo; n?: Novelo; lugar: number; de: number; ver: () => void; paraDepois: () => void }) {
  const p = x.pede!, q = p.pergunta, m = p.mutirao, quem = n?.nome ?? 'O novelo';
  const b = botoesDaPergunta(q?.ferramenta ?? (m?.pausa ? 'continuar' : m?.fase === 'aprovar' ? 'aprovar_plano' : undefined));
  return (
    <Cartao n={n} humor="esperando" diz={`${quem} precisa da sua decisão`} titulo={q?.texto ?? `${quem} precisa de você.`} texto={curto(x.t.pedido)} detalhe={q?.ferramenta === 'aprovar_plano' ? undefined : q?.detalhe} fila={[lugar, de]} fechar={paraDepois} fecharDiz="Deixar para depois">
      <button className="btn p" onClick={() => responder(p.id, true)}>{b.sim}</button>
      {q && liberaAteOFim(q.ferramenta) && <button className="btn" onClick={() => responder(p.id, true, true)} title="Vale só para mudanças no quadro desta tarefa. Apagar e mexer em código continuam perguntando.">Permitir até o fim</button>}
      <button className="btn" onClick={() => responder(p.id, false)}>{b.nao}</button>
      <button className="btn ag-chama-ver" onClick={ver}>{b.ver}</button>
    </Cartao>
  );
}

const quantos = (k: number, um: string) => (k ? [`${um} ${k}`] : []);
/** Terminou e espera o seu sim. Ver vem primeiro: aprovar sem olhar é escolha da pessoa, não o caminho pronto. */
function Entrega({ t, familia: f, novelos, ver, fechar }: { t: Trabalho; familia: Trabalho[]; novelos: Novelo[]; ver: () => void; fechar: () => void }) {
  const n = novelos.find((x) => x.id === t.novelo), quem = n?.nome ?? 'O novelo', m = t.mutirao, r = f.map((x) => resumir(x.reg));
  const [c, k, a] = (['criados', 'mudados', 'apagados'] as const).map((q) => r.reduce((s, x) => s + x[q], 0));
  const fez = juntar([...quantos(c, 'Criou'), ...quantos(k, c ? 'mudou' : 'Mudou'), ...quantos(a, c || k ? 'apagou' : 'Apagou')]);
  const prontas = m?.tarefas.filter((x) => x.estado === 'pronta').length ?? 0, tudo = !m || prontas === m.tarefas.length;
  return (
    <Cartao n={n} humor={tudo ? 'feliz' : 'parado'} diz={`${m ? 'A turma' : quem} terminou`} titulo={!m ? `${quem} terminou.` : tudo ? 'A turma terminou.' : `A turma terminou ${prontas} de ${m.tarefas.length} tarefas.`} texto={`${curto(t.pedido)}${fez ? `${/[.…?!]$/.test(t.pedido) || t.pedido.length > 130 ? '' : '.'} ${fez} no quadro.` : ''}`} fechar={fechar} fecharDiz="Deixar para depois">
      <button className="btn p" onClick={ver}>Ver a entrega</button>
      <button className="btn" onClick={() => aprovar(t.id)}>Aprovar</button>
    </Cartao>
  );
}

const conta = (k: number, um: string, varios: string) => `${k} ${k === 1 ? um : varios}`;
/** O que está tracejado neste quadro espera o seu sim. "Ver" leva a cada mudança, uma por vez, até em outro quadro da mesma entrega. */
type PropsRevisar = { t: Trabalho; fam: Trabalho[]; n?: Novelo; de: number; passou: Record<string, number>; ir: (rota: string) => void; fechar: () => void };
function Revisar({ t, fam, n, de, passou, ir, fechar }: PropsRevisar) {
  const calmo = useReducedMotion(), quem = t.mutirao ? 'A turma' : n?.nome ?? 'O novelo', ajud = t.mutirao ? 0 : fam.length - 1;
  const r = fam.map((x) => resumir(x.reg)), soma = (q: 'criados' | 'mudados' | 'apagados' | 'setas') => r.reduce((s, x) => s + x[q], 0), k = soma('criados') + soma('mudados') + soma('apagados');
  const mudancas = () => {
    const b = useTrama.getState().boards, onde = new Map<string, string>();
    for (const x of fam) for (const q of Object.keys(x.reg)) for (const id of idsPrevia(x.reg, q)) if (b[q]?.nodes.some((no) => no.id === id)) onde.set(id, q);
    return [...onde];
  };
  const l = mudancas(), fez = l.length ? `deixou ${conta(k, 'mudança tracejada', 'mudanças tracejadas')}` : k ? `apagou ${conta(soma('apagados'), 'elemento', 'elementos')}` : `mudou ${conta(soma('setas'), 'ligação', 'ligações')}`;
  const ver = () => {
    const agora = mudancas(), i = (passou[t.id] ?? -1) + 1;
    if (!agora.length) return;
    passou[t.id] = i % agora.length;
    const [id, q] = agora[passou[t.id]];
    ir(`${enderecoDoNo(q, id)}&ver`);
  };
  return (
    <motion.div className="ag-revisa" role="region" aria-label="Entrega para revisar" initial={calmo ? { opacity: 0 } : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={calmo ? { opacity: 0 } : { opacity: 0, y: 30, transition: { duration: 0.16 } }}
      transition={calmo ? { duration: 0, delay: 0.25 } : { type: 'spring', stiffness: 300, damping: 24, delay: 0.25 }}>
      {n && <NoveloAvatar a={n.avatar} tam={64} humor="feliz" titulo={n.nome} />}
      <p><b>{quem}</b> {fez}{ajud > 0 ? ` (com ${conta(ajud, 'ajudante', 'ajudantes')})` : ''}.{de > 1 && <small>Mais {conta(de - 1, 'entrega espera', 'entregas esperam')} você neste quadro.</small>}</p>
      <span className="ag-revisa-bt">
        {l.length > 0 && <button className="btn" onClick={ver} title={l.length > 1 ? 'Vai até cada mudança, uma por vez' : 'Vai até a mudança'}>Ver</button>}
        <button className="btn" onClick={() => notify(avisoDesfazer(desfazerTrabalho(t.id)))}>Desfazer tudo</button>
        <button className="btn p" onClick={() => aprovar(t.id)}>Aprovar</button>
      </span>
      <button className="ag-chama-x" onClick={fechar} aria-label="Deixar para depois" title="Deixar para depois"><Icon name="chev-d" size={18} /></button>
    </motion.div>
  );
}

type PropsAndando = { x: Ativo; n?: Novelo; trabalhos: Trabalho[]; mais: number; aberta: boolean; setAberta: (f: (v: boolean) => boolean) => void; ver: () => void; acompanhar: () => void };
function Andando({ x: { t }, n, trabalhos, mais, aberta, setAberta, ver, acompanhar }: PropsAndando) {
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
        <Mini n={n} tam={26} />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={ultimo?.at ?? t.status} className="ag-ilha-txt ell" initial={calmo ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={calmo ? undefined : { opacity: 0, y: -8 }}>{frase}</motion.span>
        </AnimatePresence>
        {mais > 0 && <span className="ag-ilha-mais">+{mais}</span>}
        <i className="ag-ilha-luz" aria-hidden="true" />
      </motion.button>
    </motion.div>
  );
}
