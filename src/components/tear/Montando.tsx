/** Montando o plano: quem lidera costura e os outros assistem. O movimento é contínuo de propósito: não dá para saber quanto falta. */
import type { CSSProperties } from 'react';
import { NoveloAvatar } from '../NoveloAvatar';
import type { Novelo, Trabalho } from '../../data/novelos';
import type { SituacaoDoTear } from '../../data/tearMutirao';
import { useVago } from '../passeio/loja';
import { corDoFio } from './desenhos';

export function Montando({ raiz, novelos, sit }: { raiz: Trabalho; novelos: Novelo[]; sit: SituacaoDoTear }) {
  const m = raiz.mutirao!, por = (id: string) => novelos.find((n) => n.id === id), lider = por(m.lider), outros = m.participantes.filter((id) => id !== m.lider).map(por).filter((n): n is Novelo => !!n).slice(0, 7);
  const anda = sit.momento === 'planejando', vago = useVago(m.lider);
  return (
    <div className="te-meio">
      <div className="te-cena" style={{ '--cor': corDoFio(lider) } as CSSProperties}>
        <div className="te-costura" aria-hidden>
          <span className="te-linha"><span className={`te-fio${anda ? ' corre' : ''}`}><i /></span></span>
          <span className={`te-risco${anda ? '' : ' parado'}`} />
          <span className={`te-lider${vago ? ' ps-vago' : ''}`} data-casa={m.lider}>{lider && <NoveloAvatar key={anda ? 'v' : 'p'} a={lider.avatar} tam={140} titulo={lider.nome} humor={anda ? 'trabalhando' : sit.momento === 'pausado' ? (m.pausa?.motivo === 'limite' ? 'dormindo' : 'parado') : sit.momento === 'falhou' ? 'triste' : 'parado'} />}</span>
        </div>
        {outros.length > 0 && <div className="te-plateia">{outros.map((n) => <span key={n.id}><NoveloAvatar a={n.avatar} tam={72} titulo={n.nome} />{n.nome}</span>)}</div>}
      </div>
    </div>
  );
}
