/** A ficha do fio (0.43): de onde vem, aonde leva e o caminho até outro, em palavras. Cada nome puxa o fio dele. */
import { useMemo } from 'react';
import { Icon } from '../../../components/ui';
import { Rotulo, Titulo } from '../../../components/Titulo';
import { alcance, fraseDaRota, fraseDoAlcance, roteiroSugerido, rota, vizinhos, type Grafo, type Historia, type Lado } from '../../../data/puxarFio';
import type { TramaNode } from '../../../data/types';
import { kindLabel } from '../CardMenu';
import { useFio, type Modo } from './estado';
import { detalheDe } from './historias';
import { Bola } from './Novelo';
import { useFoco } from './useFoco';

type Puxar = Extract<Modo, { k: 'puxar' }>;
const LADOS: [Lado, string][] = [['vem', 'De onde vem'], ['dois', 'Os dois'], ['vai', 'Aonde leva']];

export function Ficha({ modo, g, porId, nome, guardadas, readOnly, deNovo, virar, contar }: {
  modo: Puxar; g: Grafo; porId: ReadonlyMap<string, TramaNode>; nome: (id: string) => string; guardadas: readonly Historia[]; readOnly: boolean;
  deNovo: () => void; virar: (ids: string[], nome: string, cortou: boolean) => void; contar: (x: { historia: string }) => void;
}) {
  const { mudar, soltar } = useFio.getState(), { de, lado, ate } = modo, foco = useFoco<HTMLElement>();
  const quantos = useMemo(() => ({ vem: alcance(g, de, 'vem'), vai: alcance(g, de, 'vai'), dois: alcance(g, de, 'dois') }), [g, de]), r = useMemo(() => (ate ? rota(g, de, ate) : null), [g, de, ate]);
  const v = useMemo(() => vizinhos(g, de), [g, de]), a = quantos[lado], pega = (id: string) => mudar({ de: id, ate: undefined }), n = porId.get(de);
  // Vira história na ordem do fio, do começo ao fim, mesmo quando a escolha está no meio.
  const ids = useMemo(() => (ate ? r?.nos ?? [] : roteiroSugerido(g, new Set(a.nos.keys()), undefined, de)), [g, a, r, ate, de]);
  const linha = (titulo: string, l: { id: string; rotulo: string }[], icone: 'chev-r' | 'chev-l') => l.length > 0 && (
    <section><Rotulo icone={icone}>{titulo}</Rotulo><div className="pf-nomes">{l.slice(0, 24).map((x) => <button key={x.id} type="button" onClick={() => pega(x.id)} title={`Puxar o fio de ${nome(x.id)}`}><span>{nome(x.id)}</span>{x.rotulo && <small>{x.rotulo}</small>}</button>)}</div></section>
  );
  return (
    <aside className="float cv-float pf-ficha" aria-label="Puxar o fio" ref={foco} tabIndex={-1}>
      <Titulo n={2} grande marca={<Bola tam={34} />} dica={ate ? 'O caminho mais curto' : detalheDe(n) || (n && kindLabel(n))} lado={<button type="button" className="btn g i" aria-label="Soltar o fio" title="Soltar o fio (Esc)" onClick={soltar}><Icon name="x" /></button>}>{ate ? `De ${nome(de)} a ${nome(ate)}` : nome(de)}</Titulo>
      {ate ? (
        <>
          <p className="pf-diz" aria-live="polite">{fraseDaRota(r, de, ate, nome)}</p>
          {r && <ol className="pf-fila">{r.nos.map((id, k) => <li key={id} style={{ animationDelay: `${k * 90}ms` }}>{k > 0 && r.fios[k - 1].rotulo && <small>{r.fios[k - 1].rotulo}</small>}<button type="button" onClick={() => pega(id)} title={`Puxar o fio de ${nome(id)}`}>{nome(id)}</button></li>)}</ol>}
          <button type="button" className="btn pf-volta" onClick={() => mudar({ ate: undefined })}><Icon name="back" />Voltar para {nome(de)}</button>
        </>
      ) : (
        <>
          <div className="seg pf-lados" role="group" aria-label="Para que lado puxar">{LADOS.map(([k, t]) => <button key={k} type="button" className={lado === k ? 'on' : ''} aria-pressed={lado === k} onClick={() => mudar({ lado: k })}>{t}<b>{quantos[k].quantos}</b></button>)}</div>
          <p className="pf-diz" aria-live="polite">{fraseDoAlcance(nome(de), lado, a)}</p>
          {lado !== 'vai' && linha('Chegam direto', v.vem, 'chev-r')}
          {lado !== 'vem' && linha('Saem direto', v.vai, 'chev-r')}
          <p className="pf-dica">Clique em outro elemento do quadro. O novelo rola até ele e mostra o caminho.</p>
        </>
      )}
      <footer>
        <button type="button" className="btn p" disabled={ids.length < 2} onClick={() => virar(ids, ate && r ? `De ${nome(r.nos[0])} a ${nome(r.nos[r.nos.length - 1])}` : nome(de), !ate && a.nos.size > ids.length)}><Icon name="play" />{readOnly ? 'Contar passo a passo' : 'Virar história'}</button>
        <button type="button" className="btn" disabled={ids.length < 2} onClick={deNovo}><Icon name="reload" />Rolar de novo</button>
      </footer>
      {guardadas.length > 0 && <section className="pf-guardadas"><Rotulo icone="book">Histórias deste quadro</Rotulo><div className="pf-nomes">{guardadas.map((h) => <button key={h.id} type="button" onClick={() => contar({ historia: h.id })} title="Contar esta história"><span>{h.nome}</span><small>{h.passos.length === 1 ? '1 passo' : `${h.passos.length} passos`}</small></button>)}</div></section>}
    </aside>
  );
}
