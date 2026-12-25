/** Tarefa que a IA propôs e que ainda não começou: a pessoa começa, ajusta ou dispensa. */
import { frotaReal } from '../../data/frotaStore';
import { pedidoCabe, useFrotaIA, type PropostaFrota } from '../../data/frotaIA';
import { NOME_FROTA } from '../../data/agentesFrota';
import { useQuemFaz } from '../../data/quemFaz';
import { Icon } from '../ui';
import { MotorLogo } from '../NoveloUI';
import { comecar, propostaVirou, type Rascunho } from './acoes';

export function CartaoProposta({ p, onAjustar }: { p: PropostaFrota; onAjustar: (r: Rascunho) => void }) {
  const { dispensar, comecando } = useFrotaIA.getState();
  const indo = useFrotaIA((s) => !!s.indo[p.id]); // fica guardado fora do cartão: trocar de tela não libera um segundo clique
  // a sugestão da IA vale se o agente estiver pronto aqui; senão, faz o que a pessoa costuma usar
  const quem = useQuemFaz({ sugerido: p.agente });
  const ajustar = () => onAjustar({ root: p.root, pedido: p.pedido, sugerido: p.agente, proposta: p.id, escolher: !p.root });
  const cabe = pedidoCabe(p.pedido);
  // sem projeto conhecido, ou com pedido comprido, a pessoa escolhe e lê na janela da tarefa
  const ir = async () => { if (indo) return; if (!p.root || !cabe) return ajustar(); comecando(p.id, true); const id = await comecar({ root: p.root, pedido: p.pedido, agente: quem, sugerido: p.agente }); if (id) propostaVirou(p.id, id); comecando(p.id, false); };
  return (
    <article className="fr-cartao fr-proposta">
      <span className="fr-origem"><Icon name="spark" size={12} />Proposta da IA</span>
      <header>{quem ? <MotorLogo a={quem} size={16} /> : <Icon name="terminal" size={15} />}<b className="fr-titulo" title={p.titulo}>{p.titulo}</b></header>
      <p className="fr-pedido-min">{p.pedido}</p>
      <div className="fr-botoes">
        <button className="btn sm p" disabled={indo || !frotaReal} onClick={() => void ir()} title={quem ? `Começar com o ${NOME_FROTA[quem]}` : 'Começar'}>{indo ? 'Preparando…' : !cabe ? 'Ler e começar' : p.root ? 'Começar' : 'Escolher projeto'}</button>
        <button className="btn sm" disabled={indo || !frotaReal} onClick={ajustar}>Ajustar</button>
        <button className="btn sm g" disabled={indo} onClick={() => dispensar(p.id)}>Dispensar</button>
      </div>
    </article>
  );
}
