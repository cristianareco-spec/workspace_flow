/**
 * O que mudou no funcionamento (0.43): não são linhas de código, e sim telas, APIs, tabelas e ligações que entraram ou saíram
 * desde um ponto do git. Serve para revisar o trabalho de um agente sem abrir arquivo por arquivo.
 */
import { useMemo } from 'react';
import { Icon } from '../ui';
import { Estado } from '../MarcaMotion';
import { Titulo } from '../Titulo';
import { aindaChama, chaveDoFio, mapa, marcaDoTraco, novidades, resumoDaMudanca, uniao, verboDoTraco, type Indice, type Leitura, type Novidade, type Traco } from '../../data/porDentro';
import { Mapa } from './Mapa';
import { Ligacao, LugarBtn, type Compara, type Fazer } from './Ficha';
import { Frase } from './Percurso';
import { Lado } from './Lado';
import type { NaPeca } from '../../data/frotaPorDentro';

const haQuanto = (t: number) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} ${Math.round(m / 1440) === 1 ? 'dia' : 'dias'}`; };

/** A lista do que mudou, com o lugar que prova cada frase. */
export function Novas({ l, fz }: { l: Novidade[]; fz: Fazer }) {
  return (
    <ul className="pd-novas">{l.map((n) => (
      <li key={n.id} className={`${n.k}${n.tom ? ` ${n.tom}` : ''}`}>
        <i aria-hidden="true">{n.tom === 'risco' || n.tom === 'atencao' ? '!' : n.k === 'entrou' ? '+' : n.k === 'saiu' ? '−' : '~'}</i>
        <div><p><Frase l={n.texto} fz={fz} /></p>{n.junto.length > 0 && <ul>{n.junto.slice(0, 6).map((t, i) => <li key={i}><Frase l={n.k === 'entrou' ? t.map((x) => (typeof x === 'string' ? x.replace(' agora ', ' ') : x)).slice(1) : t} fz={fz} /></li>)}{n.junto.length > 6 && <li>e mais {n.junto.length - 6}</li>}</ul>}{n.prova && (n.k === 'saiu' ? <small className="pd-estava">estava em <LugarBtn l={n.prova} abrir={undefined} /></small> : <LugarBtn l={n.prova} abrir={fz.abrir} />)}</div>
      </li>))}</ul>
  );
}

type Props = {
  ix: Indice; leitura: Leitura; desde: string; lendo: boolean; aoEscolher: (sha: string) => void; aoCopiar: () => void;
  /** Vendo a cópia de um agente: a comparação é sempre com o ponto de onde ela saiu. */ copia?: { agente: string; abrir: () => void };
  quem?: ReadonlyMap<string, NaPeca[]>; /** A ligação aberta na ficha. */ aberta?: string; aoTocarNo: (id: string | null) => void; fz: Fazer; zoom: number | null; aoZoom: (k: number | null) => void;
};
export function Mudou({ ix, leitura, desde, lendo, aoEscolher, aoCopiar, copia, quem, aberta, aoTocarNo, fz, zoom, aoZoom }: Props) {
  const g = leitura.git, m = leitura.mudou && leitura.mudou.desde === desde ? leitura.mudou : null;
  const u = useMemo(() => (m ? uniao(ix, m) : null), [ix, m]), mp = useMemo(() => (u && u.so.size ? mapa(u.ix, { so: u.so }) : null), [u]), l = useMemo(() => (m ? novidades(ix, m) : []), [ix, m]);
  const compara = useMemo((): Compara | undefined => {
    if (!m || !u) return undefined;
    const ainda = aindaChama(m), fio: Compara['fio'] = (f) => ainda(f) ?? u.fios.get(chaveDoFio(f));
    // Uma ligação que saiu é dita no passado. Se quem saiu foi o destino, a tela ainda chama.
    return { ix, fio, verbo: (t: Traco) => { const l = t.fios.map(fio); return l.every((x) => typeof x === 'object') ? `ainda ${verboDoTraco(t)}` : verboDoTraco(t, l.every((x) => x === 'saiu')); } };
  }, [ix, m, u]);
  if (!g) return <div className="pd-vazio"><Estado tipo="vazio" titulo="Esta pasta não tem histórico do git." texto="Sem ele não dá para saber o que mudou. Depois do primeiro commit, esta aba compara o antes e o depois." /></div>;
  const lig = aberta ? mp?.tracos.find((t) => t.id === aberta) : undefined;
  return (
    <>
      {mp && mp.colunas.length ? <Mapa ix={u!.ix} m={mp} marcaDaPeca={(id) => u!.pecas.get(id)} marcaDoFio={(t) => marcaDoTraco(t, u!.fios)} verbo={compara?.verbo} quem={quem} aberta={lig?.id} aoTocarNo={(t) => aoTocarNo(lig?.id === t.id ? null : t.id)} aoVoltar={lig ? () => aoTocarNo(null) : undefined} aoTocar={(x) => { if (x.k === 'peca' && ix.peca.has(x.id)) fz.focar({ id: x.id }); }} zoom={zoom} aoZoom={aoZoom} />
        : <div className="pd-vazio">{lendo || !m ? <p>{lendo ? 'Comparando o antes e o depois.' : 'Escolha desde quando comparar.'}</p> : <Estado tipo="feito" titulo={m.arquivos ? 'O funcionamento continua igual.' : 'Nada mudou desde então.'} texto={m.arquivos ? `${resumoDaMudanca(ix, m)} Nenhuma tela, API, tabela ou ligação entrou ou saiu.` : copia ? 'O agente ainda não mudou nenhum arquivo.' : g.commits.length > 1 || g.base ? 'Escolha um ponto mais antigo na ficha para ver o que mudou.' : 'Quando um agente mexer no projeto, escolha a cópia dele no alto para ver o que ela muda.'} />}</div>}
      <Lado chave={lig?.id ?? ''}>
        {lig && u ? <Ligacao ix={u.ix} t={lig} nome={(id) => mp?.colunas.flat().find((x) => x.id === id)?.nome ?? ''} aoFechar={() => aoTocarNo(null)} fz={fz} compara={compara} /> : <div className="pd-ficha">
          {copia ? <header><Titulo tom="codigo" icone="history" dica={`Na cópia do ${copia.agente}, desde que ela saiu do projeto`}>O que mudou</Titulo></header>
            : <header><Titulo tom="codigo" icone="history">O que mudou desde</Titulo>
              <label className="pd-desde"><select value={desde} aria-label="Comparar desde" onChange={(e) => aoEscolher(e.target.value)} disabled={lendo}>
                {g.base && g.base !== g.commits[0]?.sha && <option value={g.base}>o começo do ramo {g.ramo}</option>}
                <option value="HEAD">o último commit (só o que não foi guardado)</option>
                {g.commits.slice(1).filter((c) => c.sha !== g.base).map((c) => <option key={c.sha} value={c.sha}>{haQuanto(c.quando)}: {c.titulo}</option>)}
              </select><Icon name="chev-d" size={12} /></label>
            </header>}
          {m && <p className="pd-frase">{resumoDaMudanca(ix, m)}</p>}
          {(l.length > 0 || copia) && <div className="pd-atos">{copia && <button type="button" className="pd-bt forte" onClick={copia.abrir}><Icon name="route" size={12} />Ver a tarefa</button>}{l.length > 0 && <button type="button" className="pd-bt" onClick={aoCopiar}><Icon name="copy" size={12} />Copiar resumo</button>}</div>}
          {l.length > 0 && <Novas l={l} fz={fz} />}
        </div>}
      </Lado>
    </>
  );
}
