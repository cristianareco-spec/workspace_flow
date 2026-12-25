/** Um problema por dentro, na tela ou na API: o que aconteceu, o que isso quer dizer e a prova para quem vai consertar. */
import type { ReactNode } from 'react';
import { lugarCurto } from '../../data/debug/achados';
import type { Achado, Peso } from '../../data/debug/tipos';
import type { IconName } from '../icons';
import { Titulo, type TomTitulo } from '../Titulo';
import { Icon } from '../ui';

export const PESOS: Record<Peso, { tom: TomTitulo; icone: IconName; nome: string }> = { quebra: { tom: 'erro', icone: 'alert', nome: 'Quebrado' }, atencao: { tom: 'atencao', icone: 'eye', nome: 'Atenção' }, dica: { tom: 'neutro', icone: 'spark', nome: 'Pode melhorar' } };
export const Bloco = ({ titulo, dica, tom, icone, children }: { titulo: string; dica?: string; tom: TomTitulo; icone: IconName; children: ReactNode }) => <section className="dg-bloco"><Titulo tom={tom} icone={icone} dica={dica}>{titulo}</Titulo>{children}</section>;

/** `naFoto`: mostra o número deste problema em cima da foto. Na API não há foto. */
export function UmAchado({ a, n, novo, naFoto }: { a: Achado; n: number; novo: boolean; naFoto?: () => void }) {
  const itens = a.itens.filter((i) => i.t && (naFoto || i.t !== a.api)), temLugar = !!naFoto && a.itens.some((i) => i.onde);
  return (
    <li className={`dg-achado p-${a.peso}`}>
      <Titulo tom={PESOS[a.peso].tom} marca={<b className="dg-num">{n}</b>} lado={novo ? <span className="tag">novo</span> : undefined}>{a.titulo}</Titulo>
      {a.efeito && <p className="dg-efeito"><Icon name="eye" size={13} />{a.efeito}</p>}
      <p>{a.diz}</p>
      {itens.length > 0 && <ul className="dg-itens">{itens.slice(0, 5).map((i, k) => <li key={k}>{i.t}</li>)}{itens.length > 5 && <li className="fraco">e mais {itens.length - 5}</li>}</ul>}
      {(a.prova.length > 0 || temLugar) && <div className="dg-achado-pe">
        {temLugar && <button className="btn sm" onClick={naFoto}><Icon name="target" size={13} />Ver na foto</button>}
        {a.prova.length > 0 && <details><summary>Para quem vai consertar</summary>{a.lugar && <p className="dg-lugar"><Icon name="doc" size={12} /><code>{lugarCurto(a.lugar)}</code></p>}<pre tabIndex={0}>{a.prova.join('\n')}</pre></details>}
      </div>}
    </li>
  );
}
