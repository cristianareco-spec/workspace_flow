/**
 * O palco do mutirão (0.42): cada novelo rola e desenrola o próprio fio até a tarefa, a tarefa pronta vira um nó, e o
 * ponto da marca leva esse nó até a malha da entrega. Tudo que se mexe aqui aconteceu de verdade: o desenho sai do
 * estado do trabalho (data/tearMutirao.ts), e o que já estava feito quando a tela abriu aparece feito, sem encenar de novo.
 */
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { NoveloAvatar, type HumorNovelo } from '../NoveloAvatar';
import { Ponto } from '../MarcaMotion';
import { guiaDe, oficio, type Novelo, type Trabalho } from '../../data/novelos';
import { foiParada, type Tarefa } from '../../data/mutirao';
import { caminhoDo, desenharTear, linhaDaTarefa, linhasDoPano, lugarDoNovelo, TEAR, torcao, type Desenho, type Ponto as P2, type SituacaoDoTear } from '../../data/tearMutirao';
import { useVago } from '../passeio/loja';
import { corDoFio, Malha, No, type ComoNo } from './desenhos';

const ROLA = { duration: 1.1, ease: [0.4, 0, 0.2, 1] as [number, number, number, number] };
const X0 = 24;
/** A pelúcia tem 72 px e a base dela fica a 88% da altura: assim ela pisa no fio. */
const PELUCIA = 72, PISA = 67;

/* ---------- O novelo rolando ---------- */
/** Uma volta inteira a cada tanto que anda: ele sempre para de pé. */
const voltas = (dx: number) => (Math.abs(dx) < 30 ? 0 : Math.sign(dx) * 360 * Math.max(1, Math.round(Math.abs(dx) / (Math.PI * PELUCIA))));
function NoveloNoFio({ n, x, onde, y, humor, vivo, entra }: { n?: Novelo; x: number; onde: string; y: number; humor: HumorNovelo; vivo: boolean; entra?: number }) {
  const calmo = useReducedMotion();
  // Só rola quando muda de lugar no trabalho. Mudou só a largura do card: vai direto, sem girar.
  const [r, setR] = useState({ x, onde, giro: 0, rola: false });
  if (r.x !== x || r.onde !== onde) setR({ x, onde, giro: r.giro + (r.onde === onde ? 0 : voltas(x - r.x)), rola: r.onde !== onde });
  const t = calmo || !r.rola ? { duration: 0 } : ROLA, vago = useVago(n?.id);
  if (!n) return null;
  return (
    <motion.div className={`te-novelo${vago ? ' ps-vago' : ''}`} data-casa={n.id} style={{ top: y - PISA, '--cor': corDoFio(n) } as CSSProperties} initial={entra == null || calmo ? false : { x: x - 220, opacity: 0 }} animate={{ x: x - PELUCIA / 2, opacity: 1 }} transition={entra == null ? t : { ...ROLA, delay: entra }}>
      <motion.div initial={entra == null || calmo ? false : { rotate: -360 }} animate={{ rotate: r.giro }} transition={entra == null ? t : { ...ROLA, delay: entra }}>
        <NoveloAvatar key={vivo ? 'v' : 'q'} a={n.avatar} tam={PELUCIA} humor={humor} titulo={n.nome} quieto={!vivo} />
      </motion.div>
      {humor === 'esperando' && <span className="te-balao" aria-hidden><Ponto jeito="pula" tam={9} /></span>}
      {humor === 'dormindo' && <em className="te-zzz" aria-hidden><i>z</i><i>z</i><i>z</i></em>}
    </motion.div>
  );
}

/* ---------- Os fios que passam de um para outro ---------- */
/** Afasta a saída e a chegada do fio da faixa, para os dois correrem lado a lado em vez de um em cima do outro. */
function aoLado(p: P2[], k: number): P2[] {
  const sobe = p[p.length - 1][1] < p[0][1] ? -1 : 1, q = p.map((x) => [...x] as P2);
  q[0][1] += sobe * 6; q[1][1] += sobe * 6;
  const fim = -sobe * (6 + k * 8);
  q[q.length - 1][1] += fim; q[q.length - 2][1] += fim;
  q[q.length - 1][0] -= 13;
  return q;
}
const Ramais = memo(function Ramais({ d, ts, cor }: { d: Desenho; ts: Tarefa[]; cor: (id: string) => string }) {
  const calmo = useReducedMotion(), uid = useId().replace(/:/g, '');
  const prontas = new Set(ts.filter((t) => t.estado === 'pronta').map((t) => t.id));
  const [antes] = useState(prontas);
  const chegadas = new Map<string, number>();
  return (
    <svg className="te-ramais" width={d.largura} height={d.altura} aria-hidden>
      {d.ramais.map((r, i) => {
        const lado = `${r.para}${d.estacoes[r.de].y < d.estacoes[r.para].y ? 'c' : 'b'}`, k = chegadas.get(lado) ?? 0;
        chegadas.set(lado, k + 1);
        const p = aoLado(r.pontos, k), c = caminhoDo(p), chegou = prontas.has(r.de), nasce = chegou && !antes.has(r.de) && !calmo;
        return (
          <g key={r.id} style={{ '--cor': cor(r.novelo) } as CSSProperties}>
            <path className="te-r-plano" d={c} />
            {chegou && <>
              {nasce && <mask id={`${uid}m${i}`} maskUnits="userSpaceOnUse" x="0" y="-20" width={d.largura} height={d.altura + 40}>
                <motion.path d={c} fill="none" stroke="#fff" strokeWidth="16" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: [0.5, 0, 0.2, 1], delay: 0.15 }} />
              </mask>}
              <g mask={nasce ? `url(#${uid}m${i})` : undefined}>
                <path className="te-r-borda" d={c} /><path className="te-r-miolo" d={c} /><path className="te-r-torce" d={torcao(p)} />
              </g>
            </>}
          </g>
        );
      })}
    </svg>
  );
});

/* ---------- O palco inteiro ---------- */
/** Marca de que lado o tear continua, para a borda esmaecer em vez de cortar seco. */
function beirada(r: HTMLElement) {
  r.dataset.esq = r.scrollLeft > 6 ? 's' : 'n';
  r.dataset.dir = r.scrollWidth - r.clientWidth - r.scrollLeft > 6 ? 's' : 'n';
}
const comoNo = (t: Tarefa, naVez: boolean): ComoNo => (t.estado === 'pronta' ? (t.ressalvas?.length ? 'frouxo' : 'dado') : foiParada(t) ? 'vago' : t.estado === 'falhou' ? 'partido' : t.estado === 'pulada' ? 'fora' : t.estado === 'fazendo' || naVez ? 'vez' : 'vago');

type Voo = { id: string; de: [number, number]; ate: [number, number] };
type Props = {
  raiz: Trabalho; trabalhos: Trabalho[]; novelos: Novelo[]; sit: SituacaoDoTear; agora: number;
  aberta?: string; abrir: (id: string) => void;
  /** O plano acabou de chegar com a tela aberta: os fios aparecem um a um. */
  estreia: boolean;
};
export function Palco({ raiz, trabalhos, novelos, sit, agora, aberta, abrir, estreia }: Props) {
  const calmo = useReducedMotion(), m = raiz.mutirao!, ts = m.tarefas;
  const rola = useRef<HTMLDivElement>(null), tear = useRef<HTMLDivElement>(null), entrega = useRef<HTMLDivElement>(null), palco = useRef<HTMLDivElement>(null);
  const [larg, setLarg] = useState(0), [alt, setAlt] = useState(0), [aceso, setAceso] = useState<string>();
  useLayoutEffect(() => {
    const el = rola.current!;
    const medir = () => { setLarg(el.clientWidth); setAlt(el.clientHeight); beirada(el); };
    medir();
    const o = new ResizeObserver(medir); o.observe(el);
    return () => o.disconnect();
  }, []);
  const d = useMemo(() => desenharTear(ts, m.participantes, Math.max(560, larg)), [ts, m.participantes, larg]);
  const por = useMemo(() => new Map(novelos.map((n) => [n.id, n])), [novelos]);
  const cor = useMemo(() => (id: string) => corDoFio(por.get(id)), [por]);
  const linhas = useMemo(() => linhasDoPano(ts), [ts]);

  // Card pequeno, o tear não cabe inteiro: ele anda até quem pediu algo ou está trabalhando. Com a mão em cima, quem manda é a pessoa.
  const foco = sit.pedidos[0]?.tarefa ?? ts.find((t) => t.estado === 'fazendo')?.id;
  useEffect(() => {
    const r = rola.current, a = tear.current, e = foco ? d.estacoes[foco] : undefined;
    if (!r || !a) return;
    beirada(r);
    if (!e || r.matches(':hover')) return;
    const x = e.x - r.scrollLeft, y = a.offsetTop + e.y - r.scrollTop;
    if (x > 90 && x < r.clientWidth - 100 && y > 80 && y < r.clientHeight - 96) return;
    r.scrollTo({ left: e.x - r.clientWidth / 2, top: a.offsetTop + e.y - r.clientHeight / 2, behavior: calmo ? 'auto' : 'smooth' });
  }, [foco, d, larg, alt, calmo]);

  // O ponto que leva a tarefa pronta até a malha. Só para o que fica pronto com a tela aberta e à vista.
  const prontas = ts.filter((t) => t.estado === 'pronta').map((t) => t.id).join(',');
  const viu = useRef(prontas);
  const [voos, setVoos] = useState<Voo[]>([]);
  const noAr = useMemo(() => voos.map((v) => v.id), [voos]);
  useLayoutEffect(() => {
    if (viu.current === prontas) return;
    const antes = new Set(viu.current.split(',')), novas = prontas.split(',').filter((id) => id && !antes.has(id));
    viu.current = prontas;
    const a = tear.current, b = entrega.current, r = rola.current, c = palco.current;
    if (calmo || document.hidden || !a || !b || !r || !c) return;
    const saiu = novas.flatMap((id): Voo[] => {
      const e = d.estacoes[id], fila = b.querySelector<HTMLElement>(`[data-carreira="${CSS.escape(id)}"]`);
      if (!e || !fila) return [];
      const caixa = fila.closest<HTMLElement>('.te-malha')!;
      return [{ id, de: [e.x - r.scrollLeft, a.offsetTop + e.y - r.scrollTop], ate: [b.offsetLeft + caixa.offsetLeft, b.offsetTop + caixa.offsetTop + fila.offsetTop + fila.offsetHeight / 2 + 6] }];
    });
    if (saiu.length) setVoos((v) => [...v, ...saiu]);
  }, [prontas, calmo, d]);
  const pousou = (id: string) => setVoos((v) => v.filter((x) => x.id !== id));
  // Aba escondida no meio do voo: a animação para e a carreira não pode ficar esperando.
  useEffect(() => {
    if (!voos.length) return;
    const t = window.setTimeout(() => setVoos([]), 2600);
    return () => window.clearTimeout(t);
  }, [voos]);

  const pede = new Map(sit.pedidos.map((p) => [p.tarefa, p]));
  const dormindo = sit.momento === 'pausado' && m.pausa?.motivo === 'limite', acabou = m.fase === 'fim';
  const vivos = d.faixas.length <= 4;
  const humorDe = (id: string, suas: Tarefa[]): HumorNovelo => {
    if (suas.some((t) => pede.has(t.id)) || sit.pedidos.some((p) => p.novelo === id)) return 'esperando';
    if (suas.some((t) => t.estado === 'fazendo')) return 'trabalhando';
    if (dormindo) return 'dormindo';
    if (sit.momento === 'pausado' && m.pausa?.motivo === 'conta') return 'triste';
    if (sit.momento === 'aprovado') return 'feliz';
    if (sit.momento === 'desfeito') return 'parado';
    if (suas.some((t) => t.estado === 'falhou' && !foiParada(t))) return 'triste';
    return suas.length > 0 && suas.every((t) => t.estado === 'pronta') && !acabou ? 'feliz' : 'parado';
  };
  // Quem está na vez: pode começar assim que houver lugar.
  const naVez = new Set(m.fase === 'rodando' ? ts.filter((t) => t.estado === 'esperando' && t.depende.every((x) => ts.find((y) => y.id === x)?.estado === 'pronta')).map((t) => t.id) : []);
  const largura = Math.min(d.passo - 22, TEAR.nome);
  const fim = sit.momento === 'aprovado' ? 'aprovado' : sit.momento === 'desfeito' ? 'desfeito' : undefined;
  const desfeito = fim === 'desfeito';
  const caminhoDoFiscal = m.fase === 'conferindo' && !m.pausa && m.fiscal ? por.get(m.fiscal) : undefined, fiscalVago = useVago(caminhoDoFiscal?.id);

  return (
    <div className="te-meio" ref={palco}>
      <div className="te-rola nowheel" ref={rola} onScroll={(e) => beirada(e.currentTarget)}>
        <div className="te-centro">
          <div className="te-tear" ref={tear} style={{ width: d.largura, height: d.altura }}>
            <Ramais d={d} ts={desfeito ? VAZIO : ts} cor={cor} />
            {d.faixas.map((f, i) => {
              const n = por.get(f.novelo), suas = ts.filter((t) => t.novelo === f.novelo), l = lugarDoNovelo(d, desfeito ? suas.map((t) => ({ ...t, estado: 'esperando' as const })) : ts, f.novelo);
              const corre = suas.some((t) => t.estado === 'fazendo') && !pede.size, atraso = estreia ? 0.15 + i * 0.18 : undefined;
              return (
                <div key={f.novelo}>
                  <div className="te-faixa" style={{ top: f.y, '--cor': cor(f.novelo) } as CSSProperties}>
                    <i className="te-pino" />
                    <motion.i className="te-alinhavo" style={{ width: d.fim - X0 }} initial={estreia && !calmo ? { clipPath: 'inset(0% 100% 0% 0%)' } : false} animate={{ clipPath: 'inset(0% 0% 0% 0%)' }} transition={{ duration: 1, ease: [0.4, 0, 0.2, 1], delay: atraso ?? 0 }} />
                    <FioDeLa largura={d.fim - X0} ate={l.ate - X0} corre={corre} onde={`${l.tarefa}`} />
                    <div className="te-quem"><b>{n?.nome ?? 'Dispensado'}</b><small>{n ? (n.oficio === 'proprio' ? guiaDe(n).nomeNivel : oficio(n.oficio)?.nome) : 'Saiu da equipe'}</small></div>
                  </div>
                  <NoveloNoFio n={n} x={l.x} onde={`${l.tarefa}`} y={f.y} humor={humorDe(f.novelo, suas)} vivo={vivos || suas.some((t) => t.estado === 'fazendo')} entra={atraso} />
                </div>
              );
            })}
            {ts.map((t) => {
              const e = d.estacoes[t.id], l = linhaDaTarefa(m, t, trabalhos, novelos, agora), p = pede.get(t.id);
              const tom = desfeito ? 'calmo' : p ? 'pede' : l.tom;
              return (
                <motion.button key={t.id} type="button" className={`te-estacao nodrag t-${tom}${aberta === t.id ? ' on' : ''}${desfeito ? ' apagada' : ''}`} data-tarefa={t.id}
                  style={{ left: e.x - largura / 2, top: e.y - 26, width: largura, '--cor': cor(t.novelo) } as CSSProperties}
                  initial={estreia && !calmo ? { opacity: 0, scale: 0.7, y: 14 } : false} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 20, delay: estreia ? 0.5 + e.faixa * 0.18 + e.col * 0.16 : 0 }}
                  onClick={() => abrir(t.id)} onPointerEnter={() => setAceso(t.id)} onPointerLeave={() => setAceso(undefined)} aria-label={`${t.titulo}. ${por.get(t.novelo)?.nome ?? ''}. ${p ? 'Esperando você' : l.texto}`}>
                  <No como={desfeito ? 'fora' : comoNo(t, naVez.has(t.id))} cor={cor(t.novelo)} />
                  <b>{t.titulo}</b>
                  <small title={l.texto}>{desfeito ? 'Desfeita' : p ? 'Esperando você' : m.fase === 'aprovar' && t.depende.length === 0 ? 'Começa primeiro' : l.texto}</small>
                </motion.button>
              );
            })}
            <span className="te-pente" style={{ left: d.fim + 8 }} aria-hidden>{d.faixas.map((f) => <i key={f.novelo} style={{ top: f.y - 14 }} />)}</span>
          </div>
        </div>
      </div>
      <motion.aside className="te-entrega" ref={entrega} aria-label={`Entrega: ${ts.filter((t) => t.estado === 'pronta').length} de ${ts.length} tarefas prontas`}
        initial={false} animate={fim === 'aprovado' && !calmo ? { rotate: [0, -2.4, 1.8, -1, 0.5, 0] } : { rotate: 0 }} transition={{ duration: 1.6, delay: 0.25 }} style={{ transformOrigin: '50% 20%' }}>
        <Malha linhas={linhas} cor={cor} cabe={Math.max(120, (alt || 400) - 124)} fim={fim} noAr={noAr} aceso={aceso} abrir={abrir} emCima={caminhoDoFiscal && (
          // O Fiscal anda na agulha de uma ponta à outra e para um pouco em cada lado para olhar.
          <motion.div className={`te-novelo te-fiscal${fiscalVago ? ' ps-vago' : ''}`} data-casa={caminhoDoFiscal.id} style={{ '--cor': corDoFio(caminhoDoFiscal) } as CSSProperties} initial={calmo ? false : { x: 58, y: -46, opacity: 0 }} animate={calmo ? { x: 58 } : { x: [58, 122, 122, -6, -6, 58], y: 0, opacity: 1 }} transition={calmo ? { duration: 0 } : { x: { duration: 7.5, times: [0, 0.18, 0.34, 0.68, 0.84, 1], repeat: Infinity, ease: 'easeInOut' }, default: { type: 'spring', stiffness: 240, damping: 14 } }}>
            <motion.div style={{ transformOrigin: '50% 92%' }} initial={false} animate={calmo ? { rotate: 0 } : { rotate: [0, 7, 0, -7, 0] }} transition={calmo ? { duration: 0 } : { duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}>
              <NoveloAvatar a={caminhoDoFiscal.avatar} tam={PELUCIA} humor="trabalhando" titulo={caminhoDoFiscal.nome} />
            </motion.div>
          </motion.div>
        )} />
      </motion.aside>
      {voos.map((v) => <Lancadeira key={v.id} voo={v} pousou={pousou} />)}
    </div>
  );
}
const VAZIO: Tarefa[] = [];

/** O fio de lã de uma faixa, até onde o novelo já chegou. */
function FioDeLa({ largura, ate, corre, onde }: { largura: number; ate: number; corre: boolean; onde: string }) {
  const calmo = useReducedMotion();
  const [r, setR] = useState({ largura, onde, anda: false });
  if (r.largura !== largura || r.onde !== onde) setR({ largura, onde, anda: r.onde !== onde });
  return (
    <motion.span className={`te-fio${corre ? ' corre' : ''}`} style={{ width: largura }} initial={false} animate={{ clipPath: `inset(-3px ${Math.max(0, largura - ate)}px -3px 0px)` }} transition={calmo || !r.anda ? { duration: 0 } : ROLA}>
      <i />
    </motion.span>
  );
}

/** O ponto coral sai do nó, pula alto e cai na malha. */
function Lancadeira({ voo, pousou }: { voo: Voo; pousou: (id: string) => void }) {
  const [x0, y0] = voo.de, [x1, y1] = voo.ate, topo = Math.max(24, Math.min(y0, y1) - 78);
  return (
    <motion.i className="te-lanca" aria-hidden initial={{ x: x0, y: y0, scale: 0 }}
      animate={{ x: [x0, x0, x1], y: [y0, topo, y1], scale: [0, 1.25, 1] }}
      transition={{ delay: 0.35, x: { duration: 0.95, times: [0, 0.18, 1], ease: ['linear', [0.3, 0, 0.7, 1]], delay: 0.35 }, y: { duration: 0.95, times: [0, 0.48, 1], ease: [[0.2, 0.7, 0.4, 1], [0.6, 0, 0.9, 0.5]], delay: 0.35 }, scale: { duration: 0.95, times: [0, 0.2, 1], delay: 0.35 } }}
      onAnimationComplete={() => pousou(voo.id)} />
  );
}
