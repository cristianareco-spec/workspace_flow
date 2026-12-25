/** A faixa no alto do quadro: de que sistema é, em que pé está a caça e o botão do próximo passo. Um só, e sempre no mesmo lugar. */
import { haQuanto } from '../../data/central';
import { naFila, vistas } from '../../data/debug/passada';
import type { TelaPronta } from '../../data/debug/saude';
import type { Sistema } from '../../data/debug/tipos';
import type { IconName } from '../icons';
import { Icon } from '../ui';
import { Bicho } from './Bicho';
import { EXEMPLO } from './motorExemplo';
import type { Corrida } from './corrida';
import { SeloAmbiente, vezes } from './partes';

type Props = { s: Sistema; c: Corrida; telas: TelaPronta[]; agora: number; /** Telas com o conserto já no projeto, sem conferir. */ prontas: string[]; voltar: () => void; cacar: (o?: { mais?: number }) => void; parar: () => void; entrar?: () => void; conferir: (chaves: string[]) => void };
export function Faixa({ s, c, telas, agora, prontas, voltar, cacar, parar, entrar, conferir }: Props) {
  const p = c.passada, v = p ? vistas(p) : 0, fila = p ? naFila(p) : 0, aviso = c.aviso;
  const [frase, botao, tom]: [string, { t: string; i: IconName; f: () => void } | null, '' | 'erro' | 'atencao'] = c.andando === 'passada' ? [telas.length ? `Tramando: abri ${v} de ${vezes(telas.length, 'tela', 'telas')}` : 'Abrindo o sistema', { t: 'Parar', i: 'stop', f: parar }, '']
    : c.andando === 'conferindo' ? [`Conferindo de novo ${vezes(c.refazendo.length || 1, 'tela', 'telas')}`, { t: 'Parar', i: 'stop', f: parar }, '']
      : aviso?.tipo === 'entrar' ? [aviso.diz, entrar ? { t: 'Entrar', i: 'lock', f: entrar } : null, 'atencao'] : aviso ? [aviso.diz, { t: 'Tentar de novo', i: 'reload', f: () => cacar() }, 'erro']
        : prontas.length ? [`${vezes(prontas.length, 'tela', 'telas')} para conferir`, { t: 'Conferir de novo', i: 'reload', f: () => conferir(prontas) }, 'atencao']
          : !p ? ['Pronto para caçar', { t: 'Caçar problemas', i: 'debug', f: () => cacar() }, ''] : p.fim === 'limite' && fila ? [`Parei em ${vezes(v, 'tela', 'telas')}. Faltam ${fila}.`, { t: `Ver mais ${Math.min(fila, s.limite)}`, i: 'plus', f: () => cacar({ mais: s.limite }) }, '']
            : p.fim !== 'completa' && fila ? [`Parei antes do fim. ${fila === 1 ? 'Falta 1 tela' : `Faltam ${fila} telas`}.`, { t: 'Continuar', i: 'play', f: () => cacar({ mais: 0 }) }, ''] : [`${vezes(v, 'tela vista', 'telas vistas')} ${haQuanto(p.acabou ?? p.comecou, agora)}`, { t: 'Caçar de novo', i: 'reload', f: () => cacar() }, ''];
  const andando = !!c.andando;
  return (
    <div className="float dg-faixa" data-faixa-do-alto="28" role="group" aria-label="A caça">
      <button className="btn g i sm" onClick={voltar} aria-label="Voltar para a lista de sistemas" title="Todos os sistemas"><Icon name="back" size={14} /></button>
      <b className="dg-faixa-n ell" title={s.url}>{s.nome}</b>{s.id === EXEMPLO ? <span className="tag dg-selo">Exemplo</span> : <SeloAmbiente a={s.ambiente} />}
      <span className={`dg-faixa-t ${tom}`}><Bicho size={19} vivo={andando} /><span role="status">{frase}</span></span>
      {andando && c.andando === 'passada' && telas.length > 0 && <i className="dg-anda" aria-hidden><i style={{ width: `${Math.round((v / telas.length) * 100)}%` }} /></i>}
      {botao && <button className={`btn sm${andando || (!tom && p?.fim === 'completa') ? '' : ' p'}`} onClick={botao.f}><Icon name={botao.i} size={13} />{botao.t}</button>}
      {entrar && !andando && !tom && (p ? <button className="btn g i sm" onClick={entrar} aria-label="Entrar de novo" title="Entrar de novo: abre a página de entrada do sistema."><Icon name="lock" size={14} /></button> : <button className="btn g sm" onClick={entrar} title="Abre a página de entrada do sistema."><Icon name="lock" size={13} />Entrar</button>)}
    </div>
  );
}
