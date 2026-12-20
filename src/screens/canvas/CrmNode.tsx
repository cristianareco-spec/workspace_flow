/**
 * CRM vivo no quadro: o card mostra o que precisa ser feito hoje e quanto está em jogo.
 * Duplo clique (ou "Abrir") leva à tela cheia com Hoje, Funil, Tabela e Números.
 */
import { memo, useMemo } from 'react';
import { Icon } from '../../components/ui';
import { brl, hoje, normCrm, resumoCrm, rotuloMotivo, type CrmData } from '../../data/crm';
import { Ports, Resizer, useBorn, type P } from './nodes';

export const openCrm = (id: string) => window.dispatchEvent(new CustomEvent('trama:crm', { detail: { id } }));

export const CrmNode = memo(function CrmNode({ id, data, selected }: P<Partial<CrmData>>) {
  const born = useBorn(id);
  const d = useMemo(() => normCrm(data), [data]);
  const agora = Date.now();
  const r = resumoCrm(d, agora);
  const lista = hoje(d, agora).filter((t) => t.motivo !== 'amanha').slice(0, 4);
  const pct = r.nm.meta ? Math.min(100, Math.round((r.nm.ganhoMes / r.nm.meta) * 100)) : 0;
  return (
    <div className={`crm-el${born}${selected ? ' sel' : ''}`} onDoubleClick={() => openCrm(id)}>
      <Resizer selected={selected} minWidth={300} minHeight={240} />
      <div className="crm-el-top">
        <Icon name="target" size={15} />
        <b>{d.title}</b>
        <button className="nodrag" onClick={() => openCrm(id)}>Abrir</button>
      </div>
      {d.negocios.length === 0 ? (
        <div className="crm-el-vazio">Nenhum negócio ainda.<br />Abra para cadastrar o primeiro.</div>
      ) : (
        <>
          <div className="crm-el-hero">
            <div><strong>{r.fazer}</strong><span>{r.fazer === 1 ? 'coisa para fazer hoje' : 'coisas para fazer hoje'}{r.atrasados ? ` · ${r.atrasados} ${r.atrasados === 1 ? 'atrasada' : 'atrasadas'}` : ''}</span></div>
            <div><strong>{brl(r.nm.aberto)}</strong><span>em aberto · previsão {brl(r.nm.previsao)}</span></div>
          </div>
          {r.nm.meta > 0 && <div className="crm-meta" title={`${brl(r.nm.ganhoMes)} de ${brl(r.nm.meta)}`}><i style={{ width: `${pct}%` }} /><span>Meta do mês: {pct}%</span></div>}
          <ul className="crm-el-lista">
            {lista.map((t) => <li key={t.n.id}><em className={`crm-tag ${t.motivo}`}>{rotuloMotivo(t.motivo)}</em><b>{t.n.nome}</b><span>{brl(t.n.valor)}</span></li>)}
            {lista.length === 0 && <li className="ok"><Icon name="check" size={13} /> Tudo em dia por hoje</li>}
          </ul>
        </>
      )}
      <Ports />
    </div>
  );
});
