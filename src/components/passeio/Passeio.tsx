/**
 * Os novelos andando pelo trama (0.42): cada um sai do próprio card, rola até o que está lendo ou mudando, conta o que
 * fez e volta. Quando precisa de você, corre até o aviso. Aqui ficam só os desenhos; quem anda é ator.ts e quem decide
 * aonde ir é data/passeio.ts. Nada aqui recebe clique.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useLocation } from 'react-router-dom';
import { NoveloAvatar } from '../NoveloAvatar';
import { corDe } from '../agentes/comum';
import { useTrama } from '../../data/store';
import { useModoLeve } from '../../data/modoLeve';
import type { Alvo, Novelo } from '../../data/novelos';
import { quemAnda, type Cena } from '../../data/passeio';
import { criarPalco, type Cara, type Palco } from './ator';
import { TAM } from './cena';
import { usePasseio } from './loja';
import '../../styles/passeio.css';

const telaDe = (rota: string, busca: string): Cena['tela'] => (rota === '/' ? 'espacos' : rota === '/novelos' ? 'novelos' : rota.startsWith('/espacos/') && (new URLSearchParams(busca).get('view') ?? 'mapa') === 'mapa' ? 'quadro' : 'outra');

export default function Passeio() {
  const trabalhos = useTrama((s) => s.trabalhos), novelos = useTrama((s) => s.novelos), leve = useModoLeve((s) => s.leve), fora = usePasseio((s) => s.fora), { pathname, search } = useLocation();
  const [ids, setIds] = useState<string[]>([]), [palco] = useState(() => criarPalco(setIds)), tela = telaDe(pathname, search);
  const andam = useMemo(() => quemAnda(trabalhos, leve ? 2 : 4, fora), [trabalhos, leve, fora]);
  useEffect(() => palco.liga(), [palco]);
  useEffect(() => palco.abriu(tela), [palco, tela]);
  useEffect(() => palco.dados(andam, useTrama.getState().trabalhos), [palco, andam]);
  return <>{ids.map((id) => { const n = novelos.find((x) => x.id === id); return n && <Corpo key={id} n={n} palco={palco} />; })}</>;
}

const Corpo = memo(function Corpo({ n, palco }: { n: Novelo; palco: Palco }) {
  const corpo = useRef<HTMLDivElement>(null), fio = useRef<SVGSVGElement>(null), alvo = useRef<HTMLDivElement>(null);
  const [c, setC] = useState<Cara>({ humor: 'trabalhando', fala: '' });
  useLayoutEffect(() => {
    const e = corpo.current!, q = (s: string) => e.querySelector<HTMLElement>(s)!;
    return palco.entra(n.id, { corpo: e, bicho: q('.ps-bicho'), bola: q('.ps-bola'), volta: q('.ps-volta'), seta: q('.ps-seta'), alvo: alvo.current!, fio: fio.current!, mostra: setC });
  }, [palco, n.id]);
  const cor = { '--cor': corDe(n) } as CSSProperties;
  return (
    <>
      <div className="ps-alvo" ref={alvo} style={{ ...cor, display: 'none' }} aria-hidden="true">{c.toque && <Toque key={c.toque.vez} fez={c.toque.fez} />}</div>
      <svg className="ps-fio" ref={fio} style={{ ...cor, display: 'none' }} aria-hidden="true"><path className="b" /><path className="m" /><path className="t" /></svg>
      <div className="ps-corpo" ref={corpo} data-novelo={n.id} style={{ ...cor, display: 'none' }} aria-hidden="true">
        <span className="ps-fala"><b>{n.nome}</b><span className="ps-frase"><span><span>{c.fala}</span></span></span></span>
        <span className="ps-seta"><svg width="13" height="16" viewBox="0 0 13 16"><path d="M2 2l9 6-9 6z" /></svg></span>
        <span className="ps-bicho" style={{ width: TAM, height: TAM }}><NoveloAvatar a={n.avatar} tam={TAM} humor={c.humor} /></span>
        <span className="ps-bola"><svg className="ps-volta" viewBox="-17 -17 34 34" width="34" height="34"><path d="M-17 -5C-8 -13 8 -13 17 -5M-17 2C-8 -6 8 -6 17 2M-15 9C-7 1 7 1 15 9" /><path d="M-7 -15C3 -8 5 6 -3 17M2 -17C12 -8 13 7 6 16" /></svg></span>
      </div>
    </>
  );
});

/** A resposta do elemento, por cima dele e sem mexer nele: uma luz que passa (leu) ou um anel que se abre (criou, mudou, ligou). */
const Toque = ({ fez }: { fez: Alvo['fez'] }) => <i className={`ps-toque ${fez === 'leu' || fez === 'mostrou' ? 'leu' : 'mudou'}`} />;
