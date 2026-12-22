/** O que a IA achou do trabalho de um agente. É um conselho: quem junta ou manda ajustar é a pessoa. */
import { useEffect, useState } from 'react';
import type { TarefaFrota } from '../../platform';
import { parecerVale, useFrotaIA, type ParecerFrota } from '../../data/frotaIA';
import { useChatUI } from '../ChatDock';
import { Icon } from '../ui';
import { Titulo } from '../Titulo';
import { mandar } from './acoes';

export const useParecer = (t: TarefaFrota) => useFrotaIA((s) => { const p = s.pareceres[t.id]; return parecerVale(p, t) ? p : undefined; });
export const useLendo = (t: TarefaFrota) => useFrotaIA((s) => !!s.lendo[t.id]);
/** Abre o chat e pede a conferência. A IA lê o que mudou e deixa o parecer na tarefa. */
export const conferir = (t: TarefaFrota) => useChatUI.getState().ask(`Confira o trabalho da tarefa “${t.titulo}” da Frota (id ${t.id}). Leia o que mudou, compare com o pedido e deixe o seu parecer na tarefa.`, true);

const parcial = (p: ParecerFrota) => !!p.leu && p.leu[0] < p.leu[1];
/** Selo curto, para o cartão. */
export function SeloParecer({ t }: { t: TarefaFrota }) {
  const p = useParecer(t), lendo = useLendo(t);
  if (lendo) return <span className="fr-ia lendo"><Icon name="spark" size={12} />IA conferindo…</span>;
  if (!p) return null;
  return <span className={`fr-ia ${p.veredito}`}><Icon name="spark" size={12} />{p.veredito === 'aprovado' ? (parcial(p) ? 'IA conferiu uma parte' : 'IA conferiu: tudo certo') : `IA pede ${p.pontos.length > 1 ? `${p.pontos.length} ajustes` : 'um ajuste'}`}</span>;
}

/** O parecer inteiro, no detalhe da tarefa. */
export function Parecer({ t }: { t: TarefaFrota }) {
  const p = useParecer(t), lendo = useLendo(t);
  if (!p) return lendo ? <section className="fr-parecer"><Titulo tom="ia" icone="spark">A IA está conferindo</Titulo><p>O parecer aparece aqui.</p></section> : null;
  return (
    <section className={`fr-parecer ${p.veredito}`}>
      <Titulo tom={p.veredito === 'aprovado' ? 'ok' : 'atencao'} icone="spark">{p.veredito === 'aprovado' ? (parcial(p) ? 'A IA conferiu uma parte' : 'A IA conferiu: tudo certo') : 'A IA pede ajuste'}</Titulo>
      {parcial(p) && <p className="fr-dica">Leu {p.leu![0]} de {p.leu![1]} arquivos. O resto é com você.</p>}
      <p>{p.resumo}</p>
      {p.pontos.length > 0 && <ul>{p.pontos.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      {p.recado && !t.juntada && <Ajuste key={p.em} t={t} recado={p.recado} />}
    </section>
  );
}

function Ajuste({ t, recado }: { t: TarefaFrota; recado: string }) {
  // um parecer novo entra no mesmo lugar: meio segundo antes de o botão valer
  const [indo, setIndo] = useState(true);
  useEffect(() => { const h = window.setTimeout(() => setIndo(false), 500); return () => window.clearTimeout(h); }, []);
  return <>
    <blockquote>{recado}</blockquote>
    <div className="fr-botoes"><button className="btn sm" disabled={indo || t.exemplo} onClick={() => { setIndo(true); void mandar(t, recado).then(() => setIndo(false)); }}><Icon name="send" size={12} />Mandar este ajuste</button></div>
  </>;
}
