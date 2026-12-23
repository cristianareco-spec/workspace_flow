/**
 * Linha do tempo de um trabalho de novelo (ref. affectUI "Agent Activity Log", recriada): tudo o que ele e a
 * equipe fizeram, em frases, com a ferramenta como etiqueta. Os ajudantes ganham uma faixa própria ao lado
 * da principal e voltam para ela quando devolvem o trabalho. A pergunta à espera tem Permitir / Recusar ali mesmo.
 */
import { useMemo, type CSSProperties } from 'react';
import { Icon } from '../ui';
import { botoesDaPergunta, type Novelo, type Trabalho } from '../../data/novelos';
import { emGrupos, linhaDoTempo, type Evento } from '../../data/painelNovelos';
import { corDe, hora, ICONE_EVENTO, Mini, VERBO_EVENTO } from './comum';
import { Trava } from './Trava';

export function LinhaDoTempo({ trabalhos, novelos, raiz, onResponder }: {
  trabalhos: Trabalho[]; novelos: Novelo[]; raiz: string;
  /** `em`: a qual pergunta a pessoa respondeu. */
  onResponder?: (trabalho: string, sim: boolean, em?: number) => void;
}) {
  const ev = useMemo(() => linhaDoTempo(trabalhos, raiz), [trabalhos, raiz]);
  const faixas = useMemo(() => [...new Set(ev.map((e) => e.faixa).filter(Boolean))] as string[], [ev]);
  const nome = (id: string) => novelos.find((n) => n.id === id);
  const t = trabalhos.find((x) => x.id === raiz);
  if (!t) return null;
  return (
    <section className="ag-log" aria-label="Linha do tempo do trabalho">
      <header className="ag-log-cab">
        <span className="ag-rot">Linha do tempo</span>
        <b className="ell">{t.pedido}</b>
        <span className="t3">{ev.length} eventos</span>
      </header>
      {!ev.length && <p className="t3 ag-vazio-txt">Ainda não há passos. Eles aparecem aqui conforme o novelo trabalha.</p>}
      <ol className="ag-log-lista" style={{ '--faixas': faixas.length } as CSSProperties}>
        {emGrupos(ev).map((g, gi) => (
          <li key={gi} className="ag-log-grupo">
            <span className="ag-log-gt">{g.grupo}</span>
            <ol>
              {g.eventos.map((e) => <Linha key={e.id} e={e} n={nome(e.novelo)} faixa={e.faixa ? faixas.indexOf(e.faixa) + 1 : 0} faixas={faixas} ev={ev} onResponder={onResponder} />)}
            </ol>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Linha({ e, n, faixa, faixas, ev, onResponder }: { e: Evento; n?: Novelo; faixa: number; faixas: string[]; ev: Evento[]; onResponder?: (t: string, sim: boolean, em?: number) => void }) {
  // Quais faixas de ajudantes estão abertas neste momento (para desenhar os trilhos ao lado).
  const abertas = faixas.map((f) => { const d = ev.filter((x) => x.faixa === f); return d.length > 0 && d[0].at <= e.at && d[d.length - 1].at >= e.at; });
  const pergunta = e.tipo === 'pergunta' && e.id.endsWith(':pergunta'), bt = botoesDaPergunta(e.ferramenta);
  return (
    <li className={`ag-ev k-${e.tipo}${faixa ? ' sub' : ''}`} style={{ '--cor': corDe(n), '--faixa': faixa } as CSSProperties}>
      <span className="ag-trilhos" aria-hidden="true">
        <i className="tr-main" />
        {abertas.map((a, i) => a && <i key={i} className={`tr-sub${e.junta && faixa === i + 1 ? ' junta' : ''}${ev.find((x) => x.faixa === faixas[i])?.id === e.id ? ' sai' : ''}`} style={{ '--i': i + 1 } as CSSProperties} />)}
        <b className="ag-ev-ponto"><Icon name={ICONE_EVENTO[e.tipo]} size={11} /></b>
      </span>
      <div className="ag-ev-corpo">
        <p>
          <span className="sr-only">{VERBO_EVENTO[e.tipo]}: </span>
          <Mini n={n} tam={18} /> <b>{n?.nome ?? 'Novelo'}</b> {e.texto}
          {e.ferramenta && <code className="ag-chip">{e.ferramenta.replace(/_/g, ' ')}</code>}
        </p>
        {pergunta && onResponder && (
          <Trava chave={`${e.trabalho}:${e.em}`}><div className="ag-ev-pergunta">
            <button className="btn p s" onClick={() => onResponder(e.trabalho, true, e.em)}><Icon name="check" size={13} />{bt.sim}</button>
            {bt.nao && <button className="btn s" onClick={() => onResponder(e.trabalho, false, e.em)}>{bt.nao}</button>}
          </div></Trava>
        )}
      </div>
      <time className="ag-ev-hora" dateTime={new Date(e.at).toISOString()}>{hora(e.at)}</time>
    </li>
  );
}
