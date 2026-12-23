/**
 * O que mudou no funcionamento (0.43): não são linhas de código, e sim telas, APIs, tabelas e ligações que entraram ou saíram
 * desde um ponto do git. Serve para revisar o trabalho de um agente sem abrir arquivo por arquivo.
 */
import { useMemo } from 'react';
import { Icon } from '../ui';
import { Estado } from '../MarcaMotion';
import { Titulo } from '../Titulo';
import { chaveDoFio, mapa, novidades, resumoDaMudanca, uniao, type Indice, type Leitura, type Traco } from '../../data/porDentro';
import { Mapa } from './Mapa';
import { Ligacao, LugarBtn, type Fazer } from './Ficha';
import { Frase } from './Percurso';

const haQuanto = (t: number) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} ${Math.round(m / 1440) === 1 ? 'dia' : 'dias'}`; };
/** De onde começar a comparar: o começo do ramo; sem ramo próprio, o commit anterior; senão, o último commit. */
export function desdePadrao(l: Leitura): string { const g = l.git, c = g?.commits ?? []; return g?.base && g.base !== c[0]?.sha ? g.base : c[1]?.sha ?? 'HEAD'; }

export function Mudou({ ix, leitura, desde, lendo, aoEscolher, aoCopiar, lig, aoTocarNo, fz, zoom, aoZoom }: { ix: Indice; leitura: Leitura; desde: string; lendo: boolean; aoEscolher: (sha: string) => void; aoCopiar: () => void; lig: Traco | null; aoTocarNo: (t: Traco | null) => void; fz: Fazer; zoom?: number | null; aoZoom?: (k: number | null) => void }) {
  const g = leitura.git, m = leitura.mudou && leitura.mudou.desde === desde ? leitura.mudou : null;
  const u = useMemo(() => (m ? uniao(ix, m) : null), [ix, m]), mp = useMemo(() => (u && u.so.size ? mapa(u.ix, { so: u.so }) : null), [u]), l = useMemo(() => (m ? novidades(ix, m) : []), [ix, m]);
  if (!g) return <div className="pd-vazio"><Estado tipo="vazio" titulo="Esta pasta não tem histórico do git." texto="Sem ele não dá para saber o que mudou. Depois do primeiro commit, esta aba compara o antes e o depois." /></div>;
  const doFio = (t: Traco) => { const s = new Set(t.fios.map((f) => u!.fios.get(chaveDoFio(f)))); return s.has('entrou') ? 'entrou' as const : s.has('saiu') && !s.has(undefined) ? 'saiu' as const : undefined; };
  return (
    <>
      {mp && mp.colunas.length ? <Mapa ix={u!.ix} m={mp} marcaDaPeca={(id) => u!.pecas.get(id)} marcaDoFio={doFio} aberta={lig?.id} aoTocarNo={(t) => aoTocarNo(lig?.id === t.id ? null : t)} aoVoltar={lig ? () => aoTocarNo(null) : undefined} aoTocar={(x) => { if (x.k === 'peca' && ix.peca.has(x.id)) fz.focar({ id: x.id }); }} zoom={zoom} aoZoom={aoZoom} />
        : <div className="pd-vazio">{lendo || !m ? <p>{lendo ? 'Comparando o antes e o depois.' : 'Escolha desde quando comparar.'}</p> : <Estado tipo="feito" titulo={m.arquivos ? 'O funcionamento continua igual.' : 'Nada mudou desde então.'} texto={m.arquivos ? `${resumoDaMudanca(ix, m)} Nenhuma tela, API, tabela ou ligação entrou ou saiu.` : 'Escolha um ponto mais antigo ao lado para ver o que mudou.'} />}</div>}
      <aside className="pd-lado nowheel" key={lig?.id ?? ''}>
        {lig && u ? <Ligacao ix={u.ix} t={lig} nome={(id) => mp?.colunas.flat().find((x) => x.id === id)?.nome ?? ''} aoFechar={() => aoTocarNo(null)} fz={fz} /> : <div className="pd-ficha">
          <header><Titulo tom="codigo" icone="history">O que mudou desde</Titulo>
            <label className="pd-desde"><select value={desde} aria-label="Comparar desde" onChange={(e) => aoEscolher(e.target.value)} disabled={lendo}>
              {g.base && g.base !== g.commits[0]?.sha && <option value={g.base}>o começo do ramo {g.ramo}</option>}
              <option value="HEAD">o último commit (só o que não foi guardado)</option>
              {g.commits.slice(1).filter((c) => c.sha !== g.base).map((c) => <option key={c.sha} value={c.sha}>{haQuanto(c.quando)}: {c.titulo}</option>)}
            </select><Icon name="chev-d" size={12} /></label>
          </header>
          {m && <p className="pd-frase">{resumoDaMudanca(ix, m)}</p>}
          {l.length > 0 && <div className="pd-atos"><button type="button" className="pd-bt" onClick={aoCopiar}><Icon name="copy" size={12} />Copiar resumo</button></div>}
          {l.length > 0 && <ul className="pd-novas">{l.map((n) => (
            <li key={n.id} className={`${n.k}${n.tom ? ` ${n.tom}` : ''}`}>
              <i aria-hidden="true">{n.tom === 'risco' ? '!' : n.k === 'entrou' ? '+' : n.k === 'saiu' ? '−' : '~'}</i>
              <div><p><Frase l={n.texto} fz={fz} /></p>{n.junto.length > 0 && <ul>{n.junto.slice(0, 6).map((t, i) => <li key={i}><Frase l={t.map((x) => (typeof x === 'string' ? x.replace(' agora ', ' ') : x)).slice(1)} fz={fz} /></li>)}{n.junto.length > 6 && <li>e mais {n.junto.length - 6}</li>}</ul>}{n.prova && <LugarBtn l={('via' in n.prova && n.prova.via?.[0]) || n.prova} abrir={fz.abrir} />}</div>
            </li>))}</ul>}
        </div>}
      </aside>
    </>
  );
}
