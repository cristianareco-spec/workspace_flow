/** Rituais: a turma começa sozinha quando algo acontece. Cada um é uma frase; criar é completar a frase. */
import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../ui';
import { notify } from '../Notice';
import { NoveloAvatar } from '../NoveloAvatar';
import { useTrama } from '../../data/store';
import { normPipe } from '../../data/pipes';
import { todasAsReceitas, type Receita } from '../../data/receitas';
import { comecaSozinho, MAX_RITUAIS, POR_DIA, problemaDo, proximaVez, type Gatilho, type Ritual } from '../../data/rituais';
import { OFICIOS } from '../../data/novelos';
import { juntar } from '../../data/tearMutirao';
import { useRituais } from '../../ai/rituais';
import { useAgora } from '../agentes/comum';
import { AmostraDaReceita } from './Receitas';
import type { Lugar } from './Chamar';

const CURTO = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const quando = (g: Gatilho, novelos: { id: string; nome: string }[]) => {
  if (g.tipo === 'card') return `Quando um card entrar em ${g.nome || 'uma fase'}`;
  if (g.tipo === 'plantao') return `Quando ${novelos.find((n) => n.id === g.novelo)?.nome ?? 'o Plantonista'} achar novidade na ronda`;
  const d = [...g.dias].sort(), h = g.hora.replace(':00', 'h').replace(/^0/, '').replace(':', 'h');
  const dias = d.length === 7 ? 'Todo dia' : d.join() === '1,2,3,4,5' ? 'De segunda a sexta' : `${d[0] === 0 || d[0] === 6 ? 'Todo' : 'Toda'} ${juntar(d.map((x) => DIA[x]))}`;
  return `${dias}, às ${h}`;
};
const daqui = (t: number) => { const d = new Date(t), hoje = new Date(), am = new Date(Date.now() + 86_400_000); return `${d.toDateString() === hoje.toDateString() ? 'hoje' : d.toDateString() === am.toDateString() ? 'amanhã' : DIA[d.getDay()]}, às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; };

export function Rituais({ lugar, abrir }: { lugar: Lugar; abrir: (id: string) => void }) {
  const todos = useTrama((s) => s.rituais), novelos = useTrama((s) => s.novelos), boards = useTrama((s) => s.boards), spaces = useTrama((s) => s.spaces), guardadas = useTrama((s) => s.receitas);
  const salvar = useTrama((s) => s.salvarRitual), apagar = useTrama((s) => s.apagarRitual), esperando = useRituais((s) => s.esperando), calmo = useReducedMotion();
  const agora = useAgora(true, 30_000), receitas = useMemo(() => todasAsReceitas(guardadas), [guardadas]);
  const [criando, setCriando] = useState(false), meus = todos.filter((r) => r.espaco === lugar.espaco);
  const mundo = { boards: boards as never, espacos: spaces.filter((s) => !s.arquivado).map((s) => s.id), novelos, receitas };
  const plantonista = OFICIOS.find((o) => o.id === 'plantonista')!;
  if (criando) return <NovoRitual lugar={lugar} receitas={receitas} voltar={() => setCriando(false)} cheio={todos.length >= MAX_RITUAIS} />;
  return (
    <div className="te-lista nowheel">
      {!meus.length && <div className="te-vazio">
        <NoveloAvatar a={plantonista.avatar} tam={120} titulo="Plantonista" humor="dormindo" />
        <h4>Nenhum ritual por aqui ainda.</h4>
        <p>Escolha quando a turma começa sozinha: um card que chega, um dia e hora, ou uma novidade na ronda.</p>
        <button className="btn p te-grande nodrag" onClick={() => setCriando(true)}>Criar um ritual</button>
      </div>}
      <AnimatePresence initial={false}>
        {meus.map((r) => {
          const receita = 'receita' in r.faz ? receitas.find((x) => x.id === (r.faz as { receita: string }).receita) : undefined, prob = problemaDo(r, mundo), prox = r.gatilho.tipo === 'hora' ? proximaVez(r.gatilho, agora) : null, ult = r.historico[r.historico.length - 1];
          const estado = prob ?? (!r.ligado ? 'Desligado.' : esperando[r.id] ? `Esperando. ${esperando[r.id]}` : prox ? `Próxima vez: ${daqui(prox)}.` : 'Ligado e olhando.');
          return (
            <motion.div key={r.id} layout={!calmo} className={`te-ritual${r.ligado ? '' : ' desligado'}`} exit={calmo ? undefined : { opacity: 0, x: 60 }}>
              <button type="button" role="switch" aria-checked={r.ligado} aria-label={`${r.ligado ? 'Desligar' : 'Ligar'} ${r.nome}`} className="te-chave nodrag" onClick={() => salvar({ ...r, ligado: !r.ligado })}><i /></button>
              <div className="te-ritual-txt">
                <b>{quando(r.gatilho, novelos)}, {receita ? `fazer ${receita.nome}` : 'chamar a turma'}.</b>
                <small className={prob ? 'te-erro' : undefined}>{estado}{r.ligado && !prob ? (comecaSozinho(r, receitas) ? ' Começa sem perguntar, porque você já aprovou esta receita.' : ' O plano espera o seu sim.') : ''}</small>
                {ult && <small>Última vez: {ult.o === 'começou' ? 'rodou' : ult.o}, {new Date(ult.em).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}. {ult.o !== 'começou' && ult.texto} {ult.trabalho && <button className="te-link-t nodrag" onClick={() => abrir(ult.trabalho!)}>Abrir</button>}</small>}
              </div>
              {receita && <AmostraDaReceita r={receita} novelos={novelos} />}
              <button type="button" className="btn g i nodrag" aria-label={`Apagar ${r.nome}`} onClick={() => { apagar(r.id); notify('Ritual apagado.'); }}><Icon name="trash" size={14} /></button>
            </motion.div>
          );
        })}
      </AnimatePresence>
      {meus.length > 0 && <div className="te-acoes te-larga"><button className="btn p nodrag" onClick={() => setCriando(true)}>Criar um ritual</button><p>Os rituais rodam enquanto o trama está aberto.</p></div>}
    </div>
  );
}

type Tipo = Gatilho['tipo'];
function NovoRitual({ lugar, receitas, voltar, cheio }: { lugar: Lugar; receitas: Receita[]; voltar: () => void; cheio: boolean }) {
  const boards = useTrama((s) => s.boards), novelos = useTrama((s) => s.novelos), salvar = useTrama((s) => s.salvarRitual);
  const fases = useMemo(() => Object.entries(boards).filter(([k]) => k === lugar.espaco || k.startsWith(`${lugar.espaco}~`)).flatMap(([quadro, b]) => (b?.nodes ?? []).filter((n) => n.type === 'pipe').map((n) => { const p = normPipe(n.data as Record<string, unknown>); return { id: `${quadro}|${n.id}`, quadro, fase: n.id, nome: p.fase, pipe: p.pipe }; })), [boards, lugar.espaco]);
  const plantao = novelos.filter((n) => n.oficio === 'plantonista');
  const [tipo, setTipo] = useState<Tipo>('hora'), [dias, setDias] = useState([1]), [hora, setHora] = useState('09:00'), [fase, setFase] = useState(fases[0]?.id ?? ''), [quem, setQuem] = useState(plantao[0]?.id ?? ''), [rec, setRec] = useState(receitas[0]?.id ?? ''), [v, setV] = useState<Record<string, string>>({});
  const r = receitas.find((x) => x.id === rec), f = fases.find((x) => x.id === fase);
  // Num ritual de card, o primeiro campo já vem com o nome do card que chegou.
  const valor = (k: string, i: number) => v[`${rec}:${k}`] ?? (tipo === 'card' && i === 0 ? '{{card}}' : '');
  const falta = r?.campos.some((c, i) => !c.opcional && !valor(c.chave, i).trim());
  const gatilho: Gatilho | null = tipo === 'hora' ? (dias.length && hora ? { tipo, dias: [...dias].sort(), hora, atraso: 60 } : null) : tipo === 'card' ? (f ? { tipo, quadro: f.quadro, fase: f.fase, nome: f.nome } : null) : quem ? { tipo, novelo: quem } : null;
  const ir = (e: FormEvent) => {
    e.preventDefault();
    if (!gatilho || !r) return;
    const novo: Ritual = { id: `rt-${Math.random().toString(36).slice(2, 10)}`, nome: r.nome, ligado: true, espaco: lugar.espaco, gatilho, faz: { receita: r.id, valores: Object.fromEntries(r.campos.map((c, i) => [c.chave, valor(c.chave, i).trim()]).filter(([, x]) => x)) }, porDia: POR_DIA.padrao, desde: Date.now(), feitos: [], historico: [] };
    salvar(novo); notify('Ritual ligado.', 'ok'); voltar();
  };
  return (
    <form className="te-form te-form-1 nowheel nodrag" onSubmit={ir}>
      <div className="te-frase-lugar"><div className="te-frase-ritual">
        <select aria-label="Quando começar" value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)}><option value="hora">Num dia e hora</option><option value="card" disabled={!fases.length}>Quando um card entrar</option><option value="plantao" disabled={!plantao.length}>Quando a ronda achar novidade</option></select>
        {tipo === 'hora' && <>, toda <span className="te-dias" role="group" aria-label="Dias da semana">{CURTO.map((d, i) => <button key={i} type="button" aria-pressed={dias.includes(i)} aria-label={DIA[i]} onClick={() => setDias(dias.includes(i) ? dias.filter((x) => x !== i) : [...dias, i])}>{d}</button>)}</span> às <input type="time" aria-label="Hora" value={hora} onChange={(e) => setHora(e.target.value)} /></>}
        {tipo === 'card' && <> em <select aria-label="Fase" value={fase} onChange={(e) => setFase(e.target.value)}>{fases.map((x) => <option key={x.id} value={x.id}>{x.nome}{fases.some((y) => y.pipe !== x.pipe) ? ` (${x.pipe})` : ''}</option>)}</select></>}
        {tipo === 'plantao' && plantao.length > 1 && <> de <select aria-label="Plantonista" value={quem} onChange={(e) => setQuem(e.target.value)}>{plantao.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></>}
        , fazer <select aria-label="Receita" value={rec} onChange={(e) => setRec(e.target.value)}>{receitas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>.
      </div>{r && <AmostraDaReceita key={r.id} r={r} novelos={novelos} />}</div>
      {!!r?.campos.length && <div className="te-form-campos">{r.campos.map((c, i) => <label key={c.chave}>{c.nome}<input value={valor(c.chave, i)} maxLength={500} placeholder={c.exemplo ? `Por exemplo: ${c.exemplo}` : undefined} onChange={(e) => setV({ ...v, [`${rec}:${c.chave}`]: e.target.value })} /></label>)}{tipo === 'card' && <p>{'{{card}}'} vira o nome do card que chegou.</p>}</div>}
      <p>{r && r.aprovadas > 0 ? 'Você já aprovou esta receita, então ela começa sem perguntar. A entrega ainda passa por você.' : 'Na primeira vez, o plano espera o seu sim. Depois de aprovada uma vez, a receita começa sozinha.'} Os rituais rodam enquanto o trama está aberto.</p>
      <div className="te-acoes"><button type="button" className="btn" onClick={voltar}>Voltar</button><button className="btn p" disabled={!gatilho || !r || falta || cheio}>Ligar este ritual</button>{cheio && <span className="t3">São até {MAX_RITUAIS} rituais.</span>}</div>
    </form>
  );
}
