/**
 * Quem mexe em quê (0.43): cada linha é um dado, cada coluna uma tela (ou uma área de APIs, quando nenhuma tela chega no dado).
 * O nó vazado lê; o cheio grava. Tocar num cruzamento mostra por onde passa.
 */
import { memo, useMemo, useState } from 'react';
import { VERBO, deCodigo, matriz, naMatriz, rotulo, type Indice, type Peca } from '../../data/porDentro';
import { Estado } from '../MarcaMotion';
import { Titulo } from '../Titulo';
import { LugarBtn, ProvaDe, type Fazer } from './Ficha';

export function No({ le, grava }: { le?: boolean; grava?: boolean }) {
  return <svg className="pd-no" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">{grava && !le && <circle cx="6" cy="6" r="3.6" className="cheio" />}{le && <circle cx="6" cy="6" r={grava ? 4.4 : 3.2} className="vazado" />}{le && grava && <circle cx="6" cy="6" r="2" className="cheio" />}</svg>;
}
const Nome = ({ p }: { p: Peca }) => <b className={deCodigo(p.tipo) ? 'pd-mono' : ''}>{p.nome}</b>;
export function Dados({ ix, fz }: { ix: Indice; fz: Fazer }) {
  const m = useMemo(() => matriz(ix), [ix]), [cel, setCel] = useState<{ l: string; c: string } | null>(null), porArea = m.colunas.some((c) => c.id.startsWith('grupo:'));
  const c = cel && m.celula.get(naMatriz(cel.l, cel.c)), linha = cel && ix.peca.get(cel.l), col = cel && m.colunas.find((x) => x.id === cel.c);
  if (!m.linhas.length) return <div className="pd-vazio"><Estado tipo="vazio" titulo="Nenhum dado para cruzar." texto="Não achei telas nem APIs que leiam ou gravem numa tabela deste projeto." /></div>;
  return (
    <>
      <Grade m={m} cel={cel} aoTocar={setCel} fz={fz} />
      <aside className="pd-lado nowheel">
        {c && linha && col ? (
          <div className="pd-ficha">
            <header><button type="button" className="pd-volta" onClick={() => setCel(null)}>Fechar</button><Titulo tom="codigo" icone="conn" dica={c.le && c.grava ? 'Lê e grava' : c.grava ? 'Grava' : 'Só lê'}>{col.nome}</Titulo><div className="pd-sub"><button type="button" className={`pd-ficha-b${deCodigo(linha.tipo) ? ' pd-mono' : ''}`} onClick={() => fz.focar({ id: linha.id })}>{linha.nome}</button></div></header>
            <section className="pd-sec"><Titulo n={4} icone="route">Por onde passa<span className="tit-n">{c.rotas.length}</span></Titulo>
              {c.rotas.map((r, i) => { const fim = r[r.length - 1], p = fim.provas[0]; return (
                <div key={i} className="pd-rota">
                  <p>{r.map((f, j) => <span key={j}>{j === 0 && <Nome p={ix.peca.get(f.de)!} />} {VERBO[f.tipo]} <Nome p={ix.peca.get(f.para)!} /></span>)}</p>
                  {p && <>{!p.via?.length && <LugarBtn l={p} abrir={fz.abrir} />}<ProvaDe p={p} abrir={fz.abrir} /></>}
                </div>); })}
            </section>
          </div>
        ) : (
          <div className="pd-ficha">
            <header><Titulo tom="codigo" icone="grid" dica={`${m.linhas.length} ${m.linhas.length === 1 ? 'dado' : 'dados'} e ${m.colunas.length} ${porArea ? (m.colunas.length === 1 ? 'área de APIs' : 'áreas de APIs') : m.colunas.length === 1 ? 'tela' : 'telas'}`}>Quem mexe em quê</Titulo></header>
            <p className="pd-frase fraca">{porArea ? 'Nenhuma tela chega direto nos dados, então as colunas são as áreas das APIs.' : 'Cada coluna é uma tela.'} Toque num nó para ver por onde passa.</p>
            <ul className="pd-legenda"><li><No le />lê</li><li><No grava />grava</li><li><No le grava />lê e grava</li></ul>
          </div>
        )}
      </aside>
    </>
  );
}
const Grade = memo(function Grade({ m, cel, aoTocar, fz }: { m: ReturnType<typeof matriz>; cel: { l: string; c: string } | null; aoTocar: (c: { l: string; c: string } | null) => void; fz: Fazer }) {
  const [mira, setMira] = useState<{ l?: string; c?: string }>({});
  const soma = (l: string) => m.colunas.filter((c) => m.celula.has(naMatriz(l, c.id))).length;
  // O cabeçalho tem a altura do nome mais comprido, para nenhum aparecer cortado.
  const alto = Math.min(190, Math.max(64, ...m.colunas.map((c) => c.nome.length * 6.9 + 18)));
  return (
    <div className="pd-grade nowheel" style={{ ['--alto' as string]: `${Math.round(alto)}px` }} onPointerLeave={() => setMira({})}>
      <table>
        <thead><tr><th className="canto" />{m.colunas.map((c) => <th key={c.id} className={mira.c === c.id || cel?.c === c.id ? 'na' : ''} onPointerEnter={() => setMira({ c: c.id })}><button type="button" title={c.nome} onClick={() => { if (!c.id.startsWith('grupo:')) fz.focar({ id: c.id }); }}><span>{c.nome}</span></button></th>)}<th className="fim" /></tr></thead>
        <tbody>{m.linhas.map((p) => (
          <tr key={p.id} className={mira.l === p.id || cel?.l === p.id ? 'na' : ''}>
            <th onPointerEnter={() => setMira({ l: p.id })}><button type="button" className={rotulo(p).mono ? 'pd-mono' : ''} title={p.nome} onClick={() => fz.focar({ id: p.id })}>{p.nome}</button></th>
            {m.colunas.map((c) => { const v = m.celula.get(naMatriz(p.id, c.id)), on = cel?.l === p.id && cel?.c === c.id; return (
              <td key={c.id} className={mira.c === c.id || cel?.c === c.id ? 'na' : ''} onPointerEnter={() => setMira({ l: p.id, c: c.id })}>
                {v && <button type="button" className={on ? 'on' : ''} aria-label={`${c.nome} ${v.le && v.grava ? 'lê e grava' : v.grava ? 'grava' : 'lê'} ${p.nome}`} onClick={() => aoTocar(on ? null : { l: p.id, c: c.id })}><No le={v.le} grava={v.grava} /></button>}
              </td>); })}
            <td className="fim">{soma(p.id)}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
});
