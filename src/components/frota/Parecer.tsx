/** O que a IA achou do trabalho de um agente. É um conselho: quem junta ou manda ajustar é a pessoa. */
import { useState } from 'react';
import type { TarefaFrota } from '../../platform';
import { parecerVale, useFrotaIA } from '../../data/frotaIA';
import { useChatUI } from '../ChatDock';
import { Icon } from '../ui';
import { mandar } from './acoes';

export const useParecer = (t: TarefaFrota) => useFrotaIA((s) => { const p = s.pareceres[t.id]; return parecerVale(p, t) ? p : undefined; });
export const useLendo = (t: TarefaFrota) => useFrotaIA((s) => !!s.lendo[t.id]);
/** Abre o chat e pede a conferência. A IA lê o que mudou e deixa o parecer na tarefa. */
export const conferir = (t: TarefaFrota) => useChatUI.getState().ask(`Confira o trabalho da tarefa “${t.titulo}” da Frota (id ${t.id}). Leia o que mudou, compare com o pedido e deixe o seu parecer na tarefa.`, true);

/** Selo curto, para o cartão. */
export function SeloParecer({ t }: { t: TarefaFrota }) {
  const p = useParecer(t), lendo = useLendo(t);
  if (lendo) return <span className="fr-ia lendo"><Icon name="spark" size={12} />IA conferindo…</span>;
  if (!p) return null;
  return <span className={`fr-ia ${p.veredito}`}><Icon name="spark" size={12} />{p.veredito === 'aprovado' ? 'IA conferiu: tudo certo' : `IA pede ${p.pontos.length > 1 ? `${p.pontos.length} ajustes` : 'um ajuste'}`}</span>;
}

/** O parecer inteiro, no detalhe da tarefa. */
export function Parecer({ t }: { t: TarefaFrota }) {
  const p = useParecer(t), lendo = useLendo(t);
  const [indo, setIndo] = useState(false);
  if (!p) return lendo ? <section className="fr-parecer"><h3><Icon name="spark" size={14} />A IA está conferindo</h3><p>O parecer aparece aqui.</p></section> : null;
  return (
    <section className={`fr-parecer ${p.veredito}`}>
      <h3><Icon name="spark" size={14} />{p.veredito === 'aprovado' ? 'A IA conferiu: tudo certo' : 'A IA pede ajuste'}</h3>
      <p>{p.resumo}</p>
      {p.pontos.length > 0 && <ul>{p.pontos.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      {p.recado && !t.juntada && <>
        <blockquote>{p.recado}</blockquote>
        <div className="fr-botoes"><button className="btn sm" disabled={indo || t.exemplo} onClick={() => { setIndo(true); void mandar(t, p.recado!).then(() => setIndo(false)); }}><Icon name="send" size={12} />Mandar este ajuste</button></div>
      </>}
    </section>
  );
}
