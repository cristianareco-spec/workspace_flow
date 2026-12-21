/**
 * Tabela do pipe (0.34): todos os cards do pipe inteiro numa lista, como base de dados.
 * Busca, filtros (fase, estado, "meus cards"), ordenação por coluna, edição na linha com os mesmos
 * editores do pop-up, mudança de fase (passa pelas regras), soma das colunas de valor e CSV.
 */
import { memo, useDeferredValue, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui';
import { useTrama } from '../../data/store';
import type { TramaEdge, TramaNode } from '../../data/types';
import { TIPOS_PROP, diasNaFase, diasTxt, normPipe, parado, atrasado, type PipeProp } from '../../data/pipes';
import { csvDoPipe, filtrar, linhasDoPipe, ordenar, somas, type Coluna, type Filtro, type Linha } from '../../data/pipesTabela';
import { fmtNum } from '../../data/formula';
import { exportText } from '../../platform';
import { useCanvasActions } from './context';
import { Editor } from './PipeCardModal';
import { PipeJanela, abrirJanela } from './PipeJanela';
import { abrirCard, useNomePessoa } from './PipeUI';

const ESTADOS: { k: NonNullable<Filtro['estado']>; t: string }[] = [
  { k: 'todos', t: 'Todos' }, { k: 'ok', t: 'Tudo certo' }, { k: 'atencao', t: 'Atenção' }, { k: 'problema', t: 'Deu problema' }, { k: 'parados', t: 'Parados' }, { k: 'atrasados', t: 'Atrasados' },
];
const PASSO = 100;
const SELO: Record<string, string> = { ok: 'Tudo certo', atencao: 'Atenção', problema: 'Deu problema' };
const nomeArquivo = (s: string) => (s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'pipe').toLowerCase();

export function PipeTabela({ faseId, nodes, edges, onClose }: { faseId: string; nodes: TramaNode[]; edges: TramaEdge[]; onClose: () => void }) {
  const { update, pipe } = useCanvasActions();
  const me = useTrama((s) => s.me);
  const nome = useNomePessoa();
  const f0 = normPipe(nodes.find((n) => n.id === faseId)!.data as Record<string, unknown>);
  const { linhas, fases, props } = useMemo(() => linhasDoPipe(nodes, edges, f0.pipeId), [nodes, edges, f0.pipeId]);
  const [fl, setFl] = useState<Filtro>({ estado: 'todos' });
  const [col, setCol] = useState<Coluna | undefined>();
  const [dir, setDir] = useState<1 | -1>(1);
  const agora = Date.now();
  // a busca filtra "no fundo": a letra aparece na hora e a tabela acompanha logo depois
  const buscaAdiada = useDeferredValue(fl.busca); // só a digitação espera; cliques nos filtros valem na hora
  const flAdiado = useMemo(() => ({ ...fl, busca: buscaAdiada }), [fl, buscaAdiada]);
  const vis = useMemo(() => ordenar(filtrar(linhas, flAdiado, props, nome, agora), col, dir, props, nome, agora), [linhas, flAdiado, props, col, dir]); // eslint-disable-line react-hooks/exhaustive-deps
  // desenha aos poucos: 100 linhas e "Mostrar mais" (soma e CSV contam todas)
  const [limite, setLimite] = useState(PASSO);
  const mostradas = vis.length > limite ? vis.slice(0, limite) : vis;
  // ações mais novas para as linhas (que só redesenham quando o próprio card muda)
  const acoes = useRef({ update, pipe, setProps: (ps: PipeProp[]) => pipe({ k: 'props', fase: faseId, props: ps }) });
  acoes.current = { update, pipe, setProps: (ps: PipeProp[]) => pipe({ k: 'props', fase: faseId, props: ps }) };
  const chave = useMemo(() => JSON.stringify([fases, props, f0.cor]), [fases, props, f0.cor]);
  const dia = new Date(agora).toDateString();
  const soma = useMemo(() => somas(vis, props, agora), [vis, props]); // eslint-disable-line react-hooks/exhaustive-deps
  const ordem = (c: Coluna) => { if (col === c) { if (dir === 1) setDir(-1); else { setCol(undefined); setDir(1); } } else { setCol(c); setDir(1); } };
  const th = (c: Coluna, rotulo: string, extra?: string) => (
    <th scope="col" className={extra} aria-sort={col === c ? (dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button onClick={() => ordem(c)}>{rotulo}{col === c && <Icon name="chev-d" size={12} className={dir === 1 ? '' : 'cima'} />}</button>
    </th>
  );
  const fasesFiltro = fl.fases ?? fases.map((x) => x.id);
  const exportar = () => void exportText(`${nomeArquivo(f0.pipe)}.csv`, csvDoPipe(vis, props, nome, agora), 'text/csv;charset=utf-8');

  return (
    <PipeJanela rotulo={`Tabela do pipe ${f0.pipe}`} cor={f0.cor} largura="larga" onClose={onClose}
      cabeca={<span className="ppm-crumb"><i />{f0.pipe}<Icon name="chev-r" size={12} />Tabela</span>}>
      <div className="ppt">
        <div className="ppt-barra">
          <label className="ppt-busca"><Icon name="search" size={14} /><input aria-label="Buscar nos cards" placeholder="Buscar título, campos, anotações" value={fl.busca ?? ''} onChange={(e) => setFl({ ...fl, busca: e.target.value })} /></label>
          <div className="ppt-chips" role="group" aria-label="Fases">
            {fases.map((x) => {
              const on = fasesFiltro.includes(x.id);
              return <button key={x.id} aria-pressed={on} className={`ppt-chip pc-${x.cor ?? f0.cor ?? 'azul'}${on ? ' on' : ''}`} onClick={() => { const n = on ? fasesFiltro.filter((i) => i !== x.id) : [...fasesFiltro, x.id]; setFl({ ...fl, fases: n.length === fases.length ? undefined : n }); }}><i />{x.fase}</button>;
            })}
          </div>
          <div className="ppt-acoes">
            <button className="btn s g" onClick={() => { onClose(); abrirJanela({ k: 'importar', id: faseId }); }}><Icon name="upload" size={14} /> Importar</button>
            <button className="btn s" onClick={exportar} disabled={!vis.length}><Icon name="download" size={14} /> Exportar CSV</button>
          </div>
        </div>
        <div className="ppt-barra ppt-barra2">
          <div className="ppm-estados ppt-estados" role="radiogroup" aria-label="Estado">
            {ESTADOS.map((e) => <button key={e.k} role="radio" aria-checked={(fl.estado ?? 'todos') === e.k} className={(fl.estado ?? 'todos') === e.k ? 'on' : ''} onClick={() => setFl({ ...fl, estado: e.k })}>{e.t}</button>)}
          </div>
          <label className="pp-chave ppt-meus"><input type="checkbox" checked={fl.pessoa === me} onChange={(e) => setFl({ ...fl, pessoa: e.target.checked ? me : undefined })} /><span>Só meus cards</span></label>
          <span className="ppt-n" aria-live="polite">{vis.length === linhas.length ? `${linhas.length} ${linhas.length === 1 ? 'card' : 'cards'}` : `${vis.length} de ${linhas.length} cards`}</span>
        </div>
        <div className="ppt-rolo">
          <table className="ppt-tab">
            <thead>
              <tr>
                {th('card', 'Card', 'ppt-c-card')}
                {th('fase', 'Fase')}
                {th('estado', 'Estado')}
                {th('dias', 'Na fase')}
                {props.map((p) => <th key={p.id} scope="col" aria-sort={col === p.id ? (dir === 1 ? 'ascending' : 'descending') : 'none'}><button onClick={() => ordem(p.id)}><Icon name={TIPOS_PROP.find((t) => t.k === p.tipo)!.icone} size={12} />{p.nome}{col === p.id && <Icon name="chev-d" size={12} className={dir === 1 ? '' : 'cima'} />}</button></th>)}
              </tr>
            </thead>
            <tbody>
              {mostradas.map((l) => <LinhaTab key={l.id} l={l} fases={fases} props={props} cor={f0.cor} nome={nome} agora={agora} acoes={acoes} chave={chave} dia={dia} />)}
              {!vis.length && <tr><td className="ppt-vazio" colSpan={4 + props.length}>{linhas.length ? 'Nenhum card com esses filtros.' : 'Este pipe ainda não tem cards. Crie pelo "Novo card" da fase ou importe de uma planilha.'}</td></tr>}
            </tbody>
            {Object.keys(soma).length > 0 && (
              <tfoot>
                <tr>
                  <th scope="row" className="ppt-c-card">Soma</th><td /><td /><td />
                  {props.map((p) => <td key={p.id} className="ppt-soma">{soma[p.id] != null ? (p.tipo === 'moeda' ? soma[p.id].toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : fmtNum(soma[p.id])) : ''}</td>)}
                </tr>
              </tfoot>
            )}
          </table>
          {vis.length > mostradas.length && (
            <div className="ppt-mais">
              <span>Mostrando {mostradas.length} de {vis.length}</span>
              <button className="btn s" onClick={() => setLimite((n) => n + PASSO)}>Mostrar mais {Math.min(PASSO, vis.length - mostradas.length)}</button>
              <button className="btn s g" onClick={() => setLimite(vis.length)}>Mostrar todos</button>
            </div>
          )}
        </div>
      </div>
    </PipeJanela>
  );
}

type Acoes = { update: ReturnType<typeof useCanvasActions>['update']; pipe: ReturnType<typeof useCanvasActions>['pipe']; setProps: (ps: PipeProp[]) => void };
type PropsLinha = { l: Linha; fases: { id: string; fase: string; cor?: string; final: boolean }[]; props: PipeProp[]; cor?: string; nome: (id: string) => string; agora: number; acoes: { current: Acoes }; chave: string; dia: string };

/** Uma linha da tabela: só redesenha quando o card dela, a fase, as colunas ou o dia mudam. */
const LinhaTab = memo(function LinhaTab({ l, fases, props, cor, nome, agora, acoes }: PropsLinha) {
  const c = l.card;
  const ruim = parado(l.f, c, agora);
  return (
    <tr>
      <th scope="row" className="ppt-c-card"><button className="ppt-tit" onClick={() => abrirCard(l.id)} title="Abrir o card">{c.title}</button>{c.check?.length ? <span className="ppt-sub">{c.check.filter((k) => k.done).length}/{c.check.length}</span> : null}</th>
      <td>
        <span className={`ppt-fase pc-${fases.find((x) => x.id === l.faseId)?.cor ?? cor ?? 'azul'}`}><i />
          <select aria-label={`Fase de ${c.title}`} value={l.faseId} onChange={(e) => acoes.current.pipe({ k: 'mover', card: l.id, para: e.target.value })}>
            {fases.map((x) => <option key={x.id} value={x.id}>{x.fase}</option>)}
          </select>
        </span>
      </td>
      <td>
        <select className={`ppt-est e-${c.estado ?? 'ok'}`} aria-label={`Estado de ${c.title}`} value={c.estado ?? 'ok'} onChange={(e) => acoes.current.update(l.id, { estado: e.target.value === 'ok' ? undefined : e.target.value })}>
          {Object.entries(SELO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
      </td>
      <td className={`ppt-dias${ruim ? ' ruim' : ''}`}>{diasTxt(diasNaFase(c, agora))}</td>
      {props.map((p) => (
        <td key={p.id} className={`ppt-v t-${p.tipo}`}>
          <Editor p={p} v={c.vals?.[p.id]} c={c} props={props} nome={nome} atrasado={atrasado(c, agora) && !l.final}
            setVal={(v) => acoes.current.update(l.id, { vals: { ...(c.vals ?? {}), [p.id]: v } })}
            onProp={(patch) => acoes.current.setProps(props.map((x) => (x.id === p.id ? { ...x, ...patch } : x)))} />
        </td>
      ))}
    </tr>
  );
}, (a, b) => a.l.dado === b.l.dado && a.l.faseId === b.l.faseId && a.l.final === b.l.final && a.chave === b.chave && a.dia === b.dia && a.nome === b.nome);
