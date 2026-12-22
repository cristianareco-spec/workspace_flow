/**
 * Card da Frota em qualquer espaço (0.41): os agentes de um projeto ao vivo, com as decisões ali mesmo. As ligações
 * que chegam nele acendem a cada ação de verdade de um agente (src/data/frotaPulso.ts e edges.tsx).
 */
import { lazy, memo, Suspense, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { desktop } from '../../platform';
import type { DevData } from '../../data/dev';
import { nomesDeProjeto } from '../../data/frota';
import { frotaReal, projetosDaFrota, useAgora, useFrota } from '../../data/frotaStore';
import { pulsoDe, tarefasDoCard, usePulsos, type Pulso } from '../../data/frotaPulso';
import { CartaoTarefa } from '../../components/frota/CartaoTarefa';
import { Icon } from '../../components/ui';
import { useCanvasActions } from './context';
import '../../styles/frota.css';

const NovaTarefa = lazy(() => import('../../components/frota/NovaTarefa').then((m) => ({ default: m.NovaTarefa })));

/**
 * O que passa agora em cada card da Frota do espaço. Fica no quadro e não no card: longe da tela o card nem é
 * desenhado, e o fio que sai dele continua dizendo se alguém espera a pessoa. `cards`: [id, pasta] em texto, para só
 * refazer a conta quando um card entra, sai ou troca de projeto.
 */
export const PulsosDaFrota = memo(function PulsosDaFrota({ cards }: { cards: string }) {
  const lista = useFrota((s) => s.lista), agora = useAgora();
  useEffect(() => {
    const antes = usePulsos.getState(), novo: Record<string, Pulso> = {};
    for (const [id, root] of JSON.parse(cards) as [string, string][]) { const p = pulsoDe(tarefasDoCard(lista, frotaReal && root ? root : undefined, agora).abertas, agora), a = antes[id]; novo[id] = a?.em === p.em && a.jeito === p.jeito ? a : p; }
    if (Object.keys(antes).length !== Object.keys(novo).length || Object.keys(novo).some((k) => antes[k] !== novo[k])) usePulsos.setState(novo, true);
  }, [cards, lista, agora]);
  useEffect(() => () => usePulsos.setState({}, true), []);
  return null;
});

export function FrotaBody({ id, d }: { id: string; d: DevData }) {
  const lista = useFrota((s) => s.lista), agora = useAgora(), { update } = useCanvasActions(), ir = useNavigate(), [nova, setNova] = useState(false);
  const { abertas, prontas } = tarefasDoCard(lista, frotaReal ? d.root : undefined, agora);
  const projetos = nomesDeProjeto(projetosDaFrota()), tem = !d.root || projetos.some(([r]) => r === d.root);
  const abrir = (dentro: string) => { try { localStorage.setItem('trama.frota.modo', 'workspace'); } catch { /* sem armazenamento */ } void ir(`/frota${dentro ? `?dentro=${encodeURIComponent(dentro)}` : ''}`); };
  const escolher = async (v: string) => { if (v !== '+') { update(id, { root: v || undefined }); return; } const r = await desktop?.proj?.pick(); if (r) update(id, { root: r }); };
  return (
    <div className="fc" onDoubleClick={(e) => e.stopPropagation()}>
      <header className="fc-hd">
        <Icon name="terminal" size={15} /><b>Frota</b>
        <select className="nodrag" value={d.root ?? ''} disabled={!frotaReal} onChange={(e) => void escolher(e.target.value)} aria-label="Projeto deste card">
          <option value="">Todos os projetos</option>
          {projetos.map(([r, n]) => <option key={r} value={r}>{n}</option>)}
          {!tem && <option value={d.root}>{d.root!.split(/[\\/]/).filter(Boolean).pop()}</option>}
          <option value="+">Escolher uma pasta…</option>
        </select>
        <button className="btn g i nodrag" onClick={() => abrir(d.root ? `p:${d.root}` : '')} aria-label="Abrir na Frota" title="Abrir na Frota"><Icon name="open" size={14} /></button>
      </header>
      <div className="fc-lista nowheel nodrag">
        {!abertas.length && <p className="fr-dica">{prontas ? 'Nada em andamento. O que os agentes terminaram já está no projeto.' : 'Nenhum agente trabalhando aqui. Descreva a primeira tarefa.'}</p>}
        {abertas.map((t) => <CartaoTarefa key={t.id} t={t} agora={agora} projeto={!d.root} ligado={false} onAbrir={() => abrir(`t:${t.id}`)} />)}
      </div>
      <footer className="fc-pe"><span className="fr-dica">{frotaReal ? (prontas ? `${prontas} já no projeto` : '') : 'Exemplo: os agentes rodam no app.'}</span><button className="btn sm p nodrag" disabled={!frotaReal} onClick={() => setNova(true)}><Icon name="plus" size={13} />Nova tarefa</button></footer>
      {nova && createPortal(<Suspense fallback={null}><NovaTarefa inicial={{ root: d.root ?? '', pedido: '', agente: 'claude' }} onFechar={() => setNova(false)} onCriada={() => setNova(false)} /></Suspense>, document.body)}
    </div>
  );
}
