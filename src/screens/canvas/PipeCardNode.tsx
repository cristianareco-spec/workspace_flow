/**
 * Card de um pipe (0.34): elemento próprio, filho da fase. Fica solto (estica, move, liga com setas
 * a qualquer coisa) e abre num pop-up com tudo: propriedades, checklist, anotações, histórico.
 * Arrastar o card para outra fase muda a fase (com histórico e termômetro).
 */
import { memo, useMemo } from 'react';
import { useNodesStore } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { atrasado, diasNaFase, diasTxt, normCard, normPipe, parado, prazoDe, progressoPipe, valorDe, type PipeCardData, type PipeData, type PipeProp } from '../../data/pipes';
import { fmtNum } from '../../data/formula';
import { Ports, Resizer, useBorn, type P } from './nodes';
import { abrirCard, Opcao, Pessoas, useNomePessoa } from './PipeUI';

const dataBR = (s: string) => { const [a, m, d] = s.split('-'); return `${d}/${m}${a !== String(new Date().getFullYear()) ? '/' + a.slice(2) : ''}`; };

export const PipeCardNode = memo(function PipeCardNode({ id, data, selected, parentId }: P<Partial<PipeCardData>> & { parentId?: string }) {
  const born = useBorn(id);
  const c = useMemo(() => normCard(data as Record<string, unknown>), [data]);
  const faseJson = useNodesStore((s) => { const f = s.nodes.find((n) => n.id === parentId); return f ? JSON.stringify(f.data) : ''; });
  const f: PipeData | null = useMemo(() => (faseJson ? normPipe(JSON.parse(faseJson)) : null), [faseJson]);
  const sub = useNodesStore((s) => { if (!c.sub) return ''; const r = progressoPipe(s.nodes, c.sub); return `${r.feitos}/${r.total}`; });
  const nome = useNomePessoa();
  const agora = Date.now();
  const props: PipeProp[] = f?.props ?? [];
  const quem = Array.isArray(c.vals?.quem) ? (c.vals!.quem as string[]) : [];
  const tagsProp = props.find((p) => p.id === 'tags');
  const tags = tagsProp && Array.isArray(c.vals?.tags) ? (c.vals!.tags as string[]).map((t) => tagsProp.opcoes?.find((o) => o.id === t)).filter((o): o is NonNullable<typeof o> => !!o) : [];
  const prazo = prazoDe(c);
  const atr = !!f && !f.final && atrasado(c, agora);
  const par = !!f && parado(f, c, agora);
  const dias = diasNaFase(c, agora);
  const feitos = (c.check ?? []).filter((k) => k.done).length;
  // até duas propriedades extras com valor aparecem no card (as primeiras depois das de base)
  const extras = props.filter((p) => !['quem', 'prazo', 'tags'].includes(p.id)).map((p) => ({ p, v: valorDe(p, c, props, nome, agora) })).filter((x) => x.v != null && x.v !== '' && x.v !== false).slice(0, 2);
  const mostra = (p: PipeProp, v: unknown) => (p.tipo === 'moeda' && typeof v === 'number' ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : v === true ? 'Sim' : typeof v === 'number' ? fmtNum(v) : String(v));

  return (
    <div className={`ppc${born}${selected ? ' sel' : ''}${c.cor ? ` pc-${c.cor} tingido` : f?.cor ? ` pc-${f.cor}` : ' pc-azul'}${f?.estilo ? ` acc-${f.estilo}` : ''}`} onDoubleClick={() => abrirCard(id)}>
      <Resizer selected={selected} minWidth={200} minHeight={88} />
      <div className="ppc-top">
        {c.estado === 'problema' && <span className="ppc-est problema" title="Deu problema"><Icon name="alert" size={12} /> Problema</span>}
        {c.estado === 'atencao' && <span className="ppc-est atencao" title="Atenção"><Icon name="clock" size={12} /> Atenção</span>}
        {c.veio && <span className="ppc-veio" title={`Veio de ${c.veio}`}><Icon name="arrow" size={11} /> {c.veio.split(' · ')[0]}</span>}
        <button className="nodrag ppc-abrir" aria-label={`Abrir ${c.title}`} onClick={() => abrirCard(id)}><Icon name="expand" size={13} /></button>
      </div>
      <b className="ppc-t">{c.title}</b>
      {(tags.length > 0 || extras.length > 0) && (
        <div className="ppc-tags">
          {tags.slice(0, 3).map((o) => <Opcao key={o.id} o={o} />)}
          {extras.map(({ p, v }) => <span key={p.id} className="ppc-prop" title={p.nome}>{mostra(p, v)}</span>)}
        </div>
      )}
      <div className="ppc-pe">
        {prazo && <span className={`ppc-chip${atr ? ' ruim' : ''}`} title={atr ? 'Prazo vencido' : 'Prazo'}><Icon name="cal" size={12} />{dataBR(prazo)}</span>}
        <span className={`ppc-chip${par ? ' ruim' : ''}`} title={par ? `Parado: mais de ${f?.limite} dias nesta fase` : 'Tempo nesta fase'}><Icon name="clock" size={12} />{diasTxt(dias)}</span>
        {c.check?.length ? <span className="ppc-chip" title="Checklist"><Icon name="check" size={12} />{feitos}/{c.check.length}</span> : null}
        {sub && <span className="ppc-chip sub" title="Fluxo próprio: feitos / total"><Icon name="route" size={12} />{sub}</span>}
        {c.notas && <span className="ppc-chip" title="Tem anotações"><Icon name="note" size={12} /></span>}
        <Pessoas ids={quem} />
      </div>
      <Ports />
    </div>
  );
});
