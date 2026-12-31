/** O ícone do app como o celular mostra: a imagem inteira, ou as duas camadas do ícone adaptativo. Sem imagem, a primeira letra do nome. */
import { useState } from 'react';
import { desenhoDoIcone, nomeDoApp } from './leitura';
import type { ApkInfo } from './tipos';

export function IconeApp({ info }: { info: ApkInfo }) {
  const [ruim, setRuim] = useState(false), d = ruim ? null : desenhoDoIcone(info), falhou = () => setRuim(true);
  if (!d) return <span className="as-ic letra" aria-hidden>{[...nomeDoApp(info)][0]?.toUpperCase() ?? '?'}</span>;
  if ('inteiro' in d) return <span className="as-ic" aria-hidden><img src={d.inteiro} alt="" onError={falhou} /></span>;
  return <span className="as-ic camadas" aria-hidden style={{ background: d.fundo.cor || undefined }}>{d.fundo.img && <img src={d.fundo.img} alt="" onError={falhou} />}<img src={d.frente} alt="" onError={falhou} /></span>;
}
