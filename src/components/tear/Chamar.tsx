/**
 * Chamar a turma: a pessoa diz o que quer pronto, toca em quem vai (eles pulam para cima do fio) e escolhe quanto fio
 * dar. As outras abas repetem o que já deu certo: receitas, rituais e o que já foi feito.
 */
import { useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { notify } from '../Notice';
import { NoveloAvatar } from '../NoveloAvatar';
import { useTrama } from '../../data/store';
import { ORCAMENTO, podeReceber } from '../../data/mutirao';
import { guiaDe, OFICIOS, oficio, type Novelo, type Trabalho } from '../../data/novelos';
import { linhasDoPano, numeroCurto, turmaInicial } from '../../data/tearMutirao';
import { chamarMutirao } from '../../ai/mutirao';
import { Amostra, Bola, corDoFio } from './desenhos';
import { Receitas } from './Receitas';
import { Rituais } from './Rituais';

export type Lugar = { espaco: string; /** De onde a turma foi chamada (o quadro de uma etapa, por exemplo). */ contexto: string };
type Aba = 'novo' | 'receitas' | 'rituais' | 'feitos';

export function Chamar({ lugar, abrir, inicial }: { lugar: Lugar; abrir: (trabalho: string) => void; inicial?: string }) {
  // Dois cards vazios podem estar no mesmo quadro: cada um com os próprios ids.
  const [aba, setAba] = useState<Aba>('novo'), calmo = useReducedMotion(), eu = useId();
  const trabalhos = useTrama((s) => s.trabalhos), ligados = useTrama((s) => s.rituais.filter((r) => r.espaco === lugar.espaco && r.ligado).length);
  const feitos = useMemo(() => trabalhos.filter((t) => t.mutirao && t.espaco === lugar.espaco).sort((a, b) => b.inicio - a.inicio), [trabalhos, lugar.espaco]);
  const abas: [Aba, string][] = [['novo', 'Novo'], ['receitas', 'Receitas'], ['rituais', ligados ? `Rituais (${ligados})` : 'Rituais'], ...(feitos.length ? [['feitos', 'Já feitos'] as [Aba, string]] : [])];
  return <>
    <div className="te-abas nodrag" role="tablist" aria-label="Como chamar a turma">
      {abas.map(([k, nome]) => <button key={k} role="tab" aria-selected={aba === k} onClick={() => setAba(k)}>{aba === k && <motion.i layoutId={`te-aba-${eu}`} transition={calmo ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }} />}<span>{nome}</span></button>)}
    </div>
    {aba === 'novo' && <Novo lugar={lugar} abrir={abrir} inicial={inicial} />}
    {aba === 'receitas' && <Receitas lugar={lugar} abrir={abrir} />}
    {aba === 'rituais' && <Rituais lugar={lugar} abrir={abrir} />}
    {aba === 'feitos' && <Feitos feitos={feitos} abrir={abrir} />}
  </>;
}

/* ---------- Um pedido novo ---------- */
const FIO: { valor: number; resto: number; tam: number }[] = [{ valor: 500_000, resto: 0.02, tam: 40 }, { valor: ORCAMENTO.padrao, resto: 0.34, tam: 44 }, { valor: 4_000_000, resto: 1, tam: 50 }];
function Novo({ lugar, abrir, inicial = '' }: { lugar: Lugar; abrir: (id: string) => void; inicial?: string }) {
  const novelos = useTrama((s) => s.novelos), faz = novelos.filter(podeReceber), fiscais = novelos.filter((n) => n.oficio === 'fiscal');
  const [ini] = useState(() => turmaInicial(novelos));
  const [texto, setTexto] = useState(inicial), [dentro, setDentro] = useState(ini.participantes), [lider, setLider] = useState(ini.lider), [fiscal, setFiscal] = useState(ini.fiscal), [fio, setFio] = useState(ORCAMENTO.padrao);
  const campo = useRef<HTMLTextAreaElement>(null), eu = useId();
  if (!faz.length) return <SemTurma />;
  const quem = dentro.filter((id) => faz.some((n) => n.id === id)), chefe = lider && quem.includes(lider) ? lider : quem[0];
  const troca = (id: string) => setDentro((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const montar = () => {
    if (!texto.trim()) { campo.current?.focus(); return; }
    const r = chamarMutirao({ objetivo: texto.trim(), espaco: lugar.espaco, contexto: lugar.contexto, lider: chefe!, participantes: quem, fiscal, orcamento: fio });
    if (r.ok) abrir(r.id); else notify(r.motivo, 'erro');
  };
  return (
    <div className="te-novo">
      <div className="te-pergunta nodrag">
        <label htmlFor={`te-obj-${eu}`}>O que a turma vai fazer?</label>
        <textarea ref={campo} id={`te-obj-${eu}`} className="nowheel" rows={2} value={texto} maxLength={4000} placeholder="Diga como fica quando estiver pronto. Por exemplo: o lançamento de verão planejado no quadro, com datas, textos e quem faz cada parte." onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); montar(); } }} />
      </div>
      <div className="te-turma nowheel">
        <div className="te-turma-in">
          <span className="te-varal" aria-hidden><i className="te-alinhavo" style={{ '--cor': 'var(--text-3)' } as CSSProperties} /></span>
          {faz.map((n) => <Chamado key={n.id} n={n} dentro={quem.includes(n.id)} tocar={() => troca(n.id)} papel={n.id === chefe ? 'Lidera' : quem.includes(n.id) ? 'Pôr para liderar' : undefined} noPapel={n.id !== chefe && quem.includes(n.id) ? () => setLider(n.id) : undefined} />)}
          {fiscais.map((n) => <Chamado key={n.id} n={n} dentro={fiscal === n.id} tocar={() => setFiscal(fiscal === n.id ? undefined : n.id)} papel={fiscal === n.id ? 'Confere no fim' : undefined} />)}
        </div>
      </div>
      <div className="te-montar nodrag">
        <div className="te-quanto" role="radiogroup" aria-label="Quanto a turma pode gastar">
          {FIO.map((f) => <button key={f.valor} role="radio" aria-checked={fio === f.valor} onClick={() => setFio(f.valor)}><Bola resto={f.resto} tam={f.tam} />{numeroCurto(f.valor)}</button>)}
        </div>
        <p>É o limite de gasto, em tokens de IA. Se acabar, a turma para e pergunta.<br />Primeiro vem o plano. Nada começa antes do seu sim.</p>
        <button className="btn p te-grande" onClick={montar} disabled={!quem.length}>Montar o plano</button>
      </div>
    </div>
  );
}

const BICHO = 128;
/** Um novelo que pode ser chamado: tocou, ele dá uma cambalhota para cima do fio e estende o pedaço dele. */
function Chamado({ n, dentro, tocar, papel, noPapel }: { n: Novelo; dentro: boolean; tocar: () => void; papel?: string; noPapel?: () => void }) {
  const calmo = useReducedMotion(), [vez, setVez] = useState(0);
  const pousa = dentro ? 20 : 74, pula = vez > 0 && !calmo;
  return (
    <div className="te-chamado-lugar" style={{ '--cor': corDoFio(n) } as CSSProperties}>
      <motion.span className="te-fio" aria-hidden initial={false} animate={{ clipPath: dentro ? 'inset(-3px 0% -3px 0%)' : 'inset(-3px 50% -3px 50%)' }} transition={calmo ? { duration: 0 } : { duration: 0.5, ease: [0.3, 0, 0.1, 1], delay: dentro ? 0.28 : 0 }}><i /></motion.span>
      <button type="button" className="te-chamado nodrag" aria-pressed={dentro} onClick={() => { setVez((v) => v + 1); tocar(); }}>
        <span className="te-bicho">
          <motion.span key={calmo ? 'c' : vez} initial={pula ? { y: dentro ? 74 : 20, scale: dentro ? 0.78 : 1, rotate: 0 } : false}
            animate={pula ? { y: dentro ? [74, -22, pousa] : [20, 2, pousa], scale: dentro ? 1 : 0.78, rotate: dentro ? 360 : 0 } : { y: pousa, scale: dentro ? 1 : 0.78 }}
            transition={calmo ? { duration: 0 } : { duration: 0.58, times: [0, 0.48, 1], ease: 'easeInOut' }}>
            <NoveloAvatar key={dentro ? 'v' : 'q'} a={n.avatar} tam={BICHO} titulo={n.nome} quieto={!dentro} humor="parado" />
          </motion.span>
        </span>
        <b>{n.nome}</b>
        <small>{n.oficio === 'proprio' ? guiaDe(n).nomeNivel : oficio(n.oficio)?.nome}</small>
      </button>
      {papel && (noPapel ? <button type="button" className="te-papel vazio nodrag" onClick={noPapel}>{papel}</button> : <span className="te-papel"><i />{papel}</span>)}
    </div>
  );
}

const DIZ: Record<string, string> = { garimpeiro: 'Procura', corretor: 'Escreve', despachante: 'Organiza' };
function SemTurma() {
  const gente = ['garimpeiro', 'corretor', 'despachante'].map((id) => OFICIOS.find((o) => o.id === id)!);
  return (
    <div className="te-novo">
      <div className="te-pergunta"><b className="te-convite">A turma começa com um novelo.</b><p>Crie quem procura, quem escreve ou quem organiza. Depois eles trabalham juntos aqui, no mesmo pedido.</p></div>
      <div className="te-turma">
        <div className="te-turma-in">
          <span className="te-varal" aria-hidden><i className="te-alinhavo" style={{ '--cor': 'var(--text-3)' } as CSSProperties} /></span>
          {gente.map((o) => <div key={o.id} className="te-chamado-lugar" style={{ '--cor': corDoFio(o) } as CSSProperties}><span className="te-fio" aria-hidden><i /></span><div className="te-chamado"><span className="te-bicho"><span style={{ transform: 'translateY(20px)' }}><NoveloAvatar a={o.avatar} tam={BICHO} titulo={o.nome} /></span></span><b>{o.nome}</b><small>{DIZ[o.id]}</small></div></div>)}
        </div>
      </div>
      <div className="te-montar"><p>Você escolhe o ofício, o jeito e o que cada um pode fazer.</p><Link className="btn p te-grande nodrag" to="/novelos">Criar um novelo</Link></div>
    </div>
  );
}

/* ---------- O que já foi feito ---------- */
const FIM: Record<Trabalho['status'], string> = { rodando: 'Trabalhando agora', esperando: 'Esperando você', revisao: 'Para revisar', aprovado: 'Aprovado', concluido: 'Pronto', desfeito: 'Desfeito', falhou: 'Não deu certo', parado: 'Parado' };
function Feitos({ feitos, abrir }: { feitos: Trabalho[]; abrir: (id: string) => void }) {
  const novelos = useTrama((s) => s.novelos), por = (id: string) => novelos.find((n) => n.id === id);
  return (
    <div className="te-lista nowheel">
      {feitos.slice(0, 40).map((t) => (
        <button key={t.id} className="te-cartao nodrag" onClick={() => abrir(t.id)}>
          <Amostra linhas={linhasDoPano(t.mutirao!.tarefas)} por={por} fim={t.status === 'desfeito' ? 'desfeito' : undefined} />
          <span className="te-cartao-txt"><b>{t.pedido.length > 90 ? `${t.pedido.slice(0, 88)}…` : t.pedido}</b><small>{FIM[t.status]}, {new Date(t.inicio).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}{t.mutirao!.usados ? `. Gastou ${numeroCurto(t.mutirao!.usados)}.` : '.'}</small></span>
        </button>
      ))}
    </div>
  );
}
