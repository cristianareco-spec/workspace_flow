/**
 * A conversa de uma tarefa (0.41): o que a pessoa pediu, o que cada agente fez e o que ele respondeu, em balões. O que ele
 * fez fica num fio, com um nó por passo. Quem guarda é o trama: fechar o app, trocar de agente e juntar não apagam nada.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { desktop, type AgenteFrota, type FalaFrota, type PassoFrota, type TarefaFrota } from '../../platform';
import { NOME_FROTA } from '../../data/agentesFrota';
import { dizPasso } from '../../data/frotaDentro';
import { falasDoExemplo, FIM, naVez, quando, vezAberta } from '../../data/frotaConversa';
import { fraseDoErro } from '../../data/voz';
import { Icon } from '../ui';
import { Markdown } from '../Markdown';
import { MotorLogo } from '../NoveloUI';
import { Titulo } from '../Titulo';
import { Permissao } from './CartaoTarefa';
import { ICONE_PASSO } from './passos';
import '../../styles/frota-conversa.css';

const A_VISTA = 6;
/** O que o agente fez, um nó por passo. Muitos passos ficam dobrados. */
function Fez({ passos, vivo }: { passos: PassoFrota[]; vivo?: boolean }) {
  const [tudo, setTudo] = useState(false);
  if (!passos.length) return null;
  const l = tudo || passos.length <= A_VISTA + 1 ? passos : passos.slice(-A_VISTA), fora = passos.length - l.length;
  return (
    <ul className={`fcv-fez${vivo ? ' vivo' : ''}`} aria-label="O que o agente fez">
      {fora > 0 && <li className="mais"><button onClick={() => setTudo(true)}>Mais {fora} passos antes</button></li>}
      {l.map((p, i) => {
        const ruim = p.ok === false, agora = vivo && i === l.length - 1, nome = p.alvo.slice(p.tipo === 'leu' || p.tipo === 'editou' ? p.alvo.lastIndexOf('/') + 1 : 0);
        return <li key={i} className={`${ruim ? 'ruim' : ''}${agora ? ' agora' : ''}`} title={p.alvo || undefined}><i><Icon name={ruim ? 'alert' : ICONE_PASSO[p.tipo]} size={11} /></i><b>{dizPasso(p, agora)}</b>{nome && <code className="ell">{nome}</code>}</li>;
      })}
    </ul>
  );
}
function Agente({ quem, hora, children }: { quem: AgenteFrota; hora?: string; children: React.ReactNode }) {
  return <li className="fcv-fala agente"><span className="fcv-logo"><MotorLogo a={quem} size={17} mudo /></span><div><header><b>{NOME_FROTA[quem] ?? quem}</b>{hora && <time>{hora}</time>}</header>{children}</div></li>;
}

export function ConversaTarefa({ t, agora }: { t: TarefaFrota; agora: number }) {
  const [l, setL] = useState<FalaFrota[] | null>(t.exemplo ? falasDoExemplo(t) : null), [erro, setErro] = useState('');
  useEffect(() => {
    if (t.exemplo || !desktop?.frota) { setL(falasDoExemplo(t)); return; }
    let vale = true;
    desktop.frota.conversa(t.id).then((x) => { if (vale) { setL(x); setErro(''); } }, (e) => { if (vale) setErro(fraseDoErro(e, 'abrir a conversa')); });
    return () => { vale = false; };
  }, [t.id, t.falas, t.exemplo, t.resposta]); // eslint-disable-line react-hooks/exhaustive-deps
  // o passo que espera a permissão aparece no próprio pedido, e não duas vezes
  const vez = naVez(t), passos = vez ? vezAberta(t.passos).filter((p) => !(t.permissao && p.pediu && p.ok === undefined)) : [], caixa = useRef<HTMLDivElement>(null), noFim = useRef(true);
  // quem está no fim acompanha a conversa; quem subiu para reler não é puxado de volta
  useLayoutEffect(() => { const c = caixa.current; if (c && noFim.current) c.scrollTop = c.scrollHeight; }, [l, passos.length, t.atividade]);
  return (
    <div className="fr-corpo fcv nowheel nodrag" ref={caixa} tabIndex={0} onScroll={(e) => { const c = e.currentTarget; noFim.current = c.scrollHeight - c.scrollTop - c.clientHeight < 60; }}>
      {erro && <p className="fr-erro" role="alert">{erro}</p>}
      <ol aria-label="Conversa da tarefa">
        {l?.map((f, i) => (f.de === 'trama'
          ? <li key={i} className="fcv-passou"><MotorLogo a={f.quem ?? t.agente} size={14} mudo /><span>O {NOME_FROTA[f.quem ?? t.agente]} assumiu a tarefa</span></li>
          : f.de === 'voce'
            ? <li key={i} className="fcv-fala voce"><div><header><b>Você</b><time>{quando(f.em, agora)}</time></header><div className="fcv-balao">{f.texto}</div></div></li>
            : <Agente key={i} quem={f.quem ?? t.agente} hora={quando(f.em, agora)}>
              <Fez passos={(f.passos ?? []) as PassoFrota[]} />
              {f.texto && <div className="fcv-balao"><Markdown text={f.texto} /></div>}
              {f.fim && f.fim !== 'terminou' && <p className={`fcv-fim${f.fim === 'falhou' ? ' ruim' : ''}`}><Icon name={f.fim === 'falhou' ? 'alert' : 'pause'} size={13} />{f.motivo || FIM[f.fim]}</p>}
            </Agente>))}
        {vez && l && <Agente quem={t.agente}><Fez passos={passos} vivo={!t.permissao} />{t.permissao ? <section className="fcv-pede"><Titulo tom="atencao" icone="lock">Pede para {t.permissao.oque}</Titulo><Permissao t={t} /></section> : !passos.length && <p className="fcv-fim">{t.atividade === 'abrindo' ? 'Abrindo…' : t.passos?.at(-1)?.tipo === 'segue' ? `${t.fazendo || 'Esperando os ajudantes'}…` : 'Pensando…'}</p>}</Agente>}
      </ol>
    </div>
  );
}
