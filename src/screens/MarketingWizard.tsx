/**
 * Assistente de estratégia de marketing (0.16): poucas perguntas e o Trama monta o espaço inteiro,
 * com metas calculadas na hora (tudo no computador, sem servidor nem IA obrigatória).
 */
import { useMemo, useState } from 'react';
import { Icon } from '../components/ui';
import { BRIEF_PADRAO, CANAIS, EQUIPES, OBJETIVOS, SEGMENTOS, metas, type Brief, type Canal, type Equipe, type Objetivo, type Segmento } from '../data/marketing';

const brl = (n: number) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
const int = (n: number) => Math.round(n).toLocaleString('pt-BR');

export function MarketingWizard({ initialName, onBack, onDone }: { initialName?: string; onBack: () => void; onDone: (b: Brief) => void }) {
  const [b, setB] = useState<Brief>({ ...BRIEF_PADRAO, negocio: initialName || '', produto: '', publico: '' });
  const set = <K extends keyof Brief>(k: K, v: Brief[K]) => setB((o) => ({ ...o, [k]: v }));
  const full: Brief = { ...b, negocio: b.negocio.trim() || 'Minha empresa', produto: b.produto.trim() || 'Produto principal', publico: b.publico.trim() || 'Clientes ideais' };
  const m = useMemo(() => metas(full), [full.segmento, full.ticket, full.orcamento, full.canais.join(), full.equipe]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (c: Canal) => set('canais', b.canais.includes(c) ? b.canais.filter((x) => x !== c) : [...b.canais, c]);
  const money = (k: 'ticket' | 'orcamento') => (e: { target: { value: string } }) => set(k, Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0));
  const chips = <V extends string>(lbl: string, opts: Record<V, { t: string; s?: string }>, val: V, on: (v: V) => void) => (
    <div className="mw-f"><span className="mw-l">{lbl}</span>
      <div className="mw-chips" role="radiogroup" aria-label={lbl}>
        {(Object.keys(opts) as V[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={val === k} className={`mw-chip${val === k ? ' on' : ''}`} onClick={() => on(k)} title={opts[k].s}>{opts[k].t}</button>
        ))}
      </div>
    </div>
  );
  const seg = SEGMENTOS[full.segmento];
  return (
    <div className="mw">
      <div className="mw-form">
        <div className="row" style={{ gap: 8 }}>
          <button className="btn g i" aria-label="Voltar aos modelos" onClick={onBack}><Icon name="back" /></button>
          <span><b style={{ fontSize: 14 }}>Montar minha estratégia de marketing</b><span className="t3" style={{ display: 'block', fontSize: 12 }}>Responda e o Trama desenha tudo: metas, time, público, plano, calendário, automações e painel.</span></span>
        </div>
        <div className="mw-row3">
          <label className="mw-f"><span className="mw-l">Nome do negócio</span><input className="field" value={b.negocio} onChange={(e) => set('negocio', e.target.value)} placeholder="Studio Fit" autoFocus /></label>
          <label className="mw-f"><span className="mw-l">O que você vende</span><input className="field" value={b.produto} onChange={(e) => set('produto', e.target.value)} placeholder="Plano mensal de treino" /></label>
          <label className="mw-f"><span className="mw-l">Para quem</span><input className="field" value={b.publico} onChange={(e) => set('publico', e.target.value)} placeholder="Adultos de 25 a 45 anos do bairro" /></label>
        </div>
        {chips<Segmento>('Tipo de negócio', SEGMENTOS, b.segmento, (v) => set('segmento', v))}
        {chips<Objetivo>('Objetivo principal', OBJETIVOS, b.objetivo, (v) => set('objetivo', v))}
        <div className="mw-row3">
          <label className="mw-f"><span className="mw-l">Ticket médio (R$ por venda)</span><input className="field" inputMode="numeric" value={b.ticket ? int(b.ticket) : ''} onChange={money('ticket')} /></label>
          <label className="mw-f"><span className="mw-l">Orçamento de marketing (R$ por mês)</span><input className="field" inputMode="numeric" value={b.orcamento ? int(b.orcamento) : ''} onChange={money('orcamento')} /></label>
          {chips<Equipe>('Quem vai fazer', EQUIPES, b.equipe, (v) => set('equipe', v))}
        </div>
        <div className="mw-f"><span className="mw-l">Canais (escolha vários)</span>
          <div className="mw-chips" role="group" aria-label="Canais">
            {(Object.keys(CANAIS) as Canal[]).map((c) => (
              <button key={c} type="button" aria-pressed={b.canais.includes(c)} className={`mw-chip${b.canais.includes(c) ? ' on' : ''}`} onClick={() => toggle(c)}>{CANAIS[c].t}{CANAIS[c].pago && <small> · anúncio</small>}</button>
            ))}
          </div>
        </div>
      </div>
      <aside className="mw-prev" aria-label="Prévia das metas">
        <span className="mono t3" style={{ fontSize: 10 }}>PRÉVIA DO MÊS</span>
        <div className="mw-fn">
          {seg.etapas.map((e, i) => (
            <div key={e} className="mw-fn-r" style={{ width: `${100 - i * (60 / seg.etapas.length)}%`, opacity: 1 - i * 0.13 }}><b>{int(m.funil[i])}</b><span className="ell">{e}</span></div>
          ))}
        </div>
        <div className="mw-k"><span title={seg.vidaT}>Valor dos clientes</span><b>{brl(m.receita)}</b></div>
        <div className="mw-k"><span>Custo por cliente</span><b>{brl(m.cac)}</b></div>
        <div className="mw-k"><span>Retorno</span><b>{m.roas.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×</b></div>
        {m.roas < 2 && <span className="mw-warn"><Icon name="alert" size={13} />Retorno baixo: aumente o ticket, ajuste a oferta ou comece com menos verba.</span>}
        <button className="btn p" disabled={!b.canais.length || !b.orcamento} onClick={() => onDone(full)} style={{ marginTop: 'auto' }}><Icon name="spark" />Montar estratégia no quadro</button>
        <span className="t3" style={{ fontSize: 11 }}>Taxas médias do segmento. Depois troque pelos seus números reais.</span>
      </aside>
    </div>
  );
}
