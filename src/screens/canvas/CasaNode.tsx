/** Projeto de casa no quadro: a planta (ou a foto do 3D), a área, o preço por m² e o custo da obra. Duplo clique abre o projeto. */
import { memo, useMemo } from 'react';
import { Icon } from '../../components/ui';
import { money } from '../../data/build';
import { ambientes, areasDaCasa, normCasa, PADROES, type Casa } from '../../data/casa';
import { orcar } from '../../data/casaCusto';
import { EmblemaCasa, m2, PlantaMini } from './CasaPlanta';
import { Ports, Resizer, styleOf, useBorn, type P } from './nodes';

export const CASA_SIZE = { width: 380, height: 360 };
export const abrirCasa = (id: string, aba: 'planta' | '3d' | 'orcamento' = 'planta') => window.dispatchEvent(new CustomEvent('trama:casa', { detail: { id, aba } }));

export const CasaNode = memo(function CasaNode({ id, data, selected, width, height }: P<Casa>) {
  const born = useBorn(id), c = useMemo(() => normCasa(data), [data]), o = orcar(c), a = useMemo(() => areasDaCasa(c), [c]);
  const w = width || CASA_SIZE.width, h = height || CASA_SIZE.height, imgH = Math.max(100, h - 150), vazia = !a.construida;
  const comodos = c.niveis.reduce((s, n) => s + ambientes(n).length, 0);
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={280} minHeight={260} />
      <div className={`el bs-el cs-el sel-able${born}`} style={styleOf(data as Record<string, unknown>, { width: w, height: h })} onDoubleClick={(e) => { e.stopPropagation(); abrirCasa(id); }}>
        <Ports />
        <div className="bs-hd"><span className="bs-ic"><Icon name="casa" size={14} /></span><span className="ell bs-t">{c.title}</span><span className="bs-kind">{c.niveis.length > 1 ? `${c.niveis.length} pavimentos` : PADROES[c.padrao]}</span></div>
        <div className="bs-img" style={{ height: imgH }}>
          {c.preview ? <img src={c.preview} alt="" draggable={false} /> : vazia ? <div className="cs-el-vazio"><EmblemaCasa tam={84} /><span>Abra para desenhar o primeiro cômodo</span></div> : <PlantaMini casa={c} w={w - 18} h={imgH} />}
          <button className="bs-open nodrag" onClick={(e) => { e.stopPropagation(); abrirCasa(id); }}><Icon name="casa" size={13} />Abrir projeto</button>
        </div>
        <div className="bs-stats">
          <span><small>Área</small><b>{m2(a.construida)} m²</b></span><span><small>Cômodos</small><b>{comodos}</b></span><span><small>Por m²</small><b>{vazia ? '—' : money(c, o.m2, 0)}</b></span>
        </div>
        <div className="bs-foot">
          <div className="bs-total"><small>Custo estimado da obra</small><b className="cs-gr">{money(c, o.total, 0)}</b></div>
          <button className="btn sm nodrag" onClick={(e) => { e.stopPropagation(); abrirCasa(id, '3d'); }}>3D</button>
          <button className="btn sm nodrag" onClick={(e) => { e.stopPropagation(); abrirCasa(id, 'orcamento'); }}>Itens</button>
        </div>
      </div>
    </>
  );
});
