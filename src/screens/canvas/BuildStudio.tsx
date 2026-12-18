/**
 * Estúdio 3D da Estrutura: parâmetros (tipo, medidas, telhado, perfil, cores, fechamentos, piso, plantio,
 * energia solar, luzes), vista 3D realista com hora do dia e raio-X, e orçamento peça a peça em BRL/USD/EUR.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import {
  BUILD_KINDS, BUILD_LABEL, BUILD_PRESETS, COVERS, CROPS, CURRENCIES, FLOORS3D, FRAME_COLORS, PROFILES, ROOFS, ROOF_LABEL,
  budget, budgetCSV, buildParts, conv, fetchRates, money, normBuild,
  type BudgetExtra, type BuildData, type BuildKind, type Cover, type Crop, type Currency, type Floor3D, type FrameColor, type Profile, type Roof,
} from '../../data/build';
import type { Viewer } from '../../three/engine';

type Tab = 'projeto' | 'orcamento';
const FRAME_COLOR_LABEL: Record<FrameColor, string> = { galvanizado: 'Galvanizado', preto: 'Preto', branco: 'Branco', grafite: 'Grafite', verde: 'Verde', madeira: 'Madeira' };
const hh = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

function Num({ label, value, unit, min, max, step = 0.1, onChange }: { label: string; value: number; unit: string; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  const [txt, setTxt] = useState(String(value));
  useEffect(() => setTxt(String(value)), [value]);
  return (
    <div className="bs-num">
      <span className="v3-lb">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="bs-num-v">
        <input value={txt} aria-label={`${label} (${unit})`} onChange={(e) => setTxt(e.target.value)}
          onBlur={() => { const n = Number(txt.replace(',', '.')); if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n))); else setTxt(String(value)); }}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
        <small>{unit}</small>
      </span>
    </div>
  );
}

function Chips<V extends string>({ value, options, onChange, label }: { value: V; options: { v: V; t: string }[]; onChange: (v: V) => void; label: string }) {
  return (
    <div className="v3-ctl" role="radiogroup" aria-label={label}>
      {options.map((o) => <button key={o.v} role="radio" aria-checked={value === o.v} className={`sp-chip${value === o.v ? ' on' : ''}`} onClick={() => onChange(o.v)}>{o.t}</button>)}
    </div>
  );
}

function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return <button className={`sp-tg${on ? ' on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}><i />{label}</button>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <div className="bs-sec"><div className="v3-h">{title}</div>{children}</div>;
}

export function BuildStudio({ data, startTab = 'projeto', dark, onChange, onClose, onInsertImage, onInsertBudget }: {
  data: Partial<BuildData>; startTab?: Tab; dark: boolean;
  onChange: (patch: Partial<BuildData>) => void;
  onClose: (preview?: string) => void;
  onInsertImage: (png: string) => void;
  onInsertBudget: (content: string, title: string) => void;
}) {
  const b = useMemo(() => normBuild(data), [data]);
  const parts = useMemo(() => buildParts(b), [b]);
  const r = useMemo(() => budget(b, parts), [b, parts]);
  const [tab, setTab] = useState<Tab>(startTab);
  const [hour, setHour] = useState(10.5);
  const [xray, setXray] = useState(false);
  const [lamp, setLamp] = useState(80);
  const [spin, setSpin] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [ready, setReady] = useState(false);
  const set = (patch: Partial<BuildData>) => onChange({ ...patch, preview: undefined });

  // Motor 3D carregado sob demanda (Three.js fica num pacote separado).
  useEffect(() => {
    let dead = false;
    import('../../three/engine').then(({ createViewer }) => {
      if (dead || !host.current) return;
      try { viewer.current = createViewer(host.current, { dark }); setReady(true); }
      catch (e) { setErr('Não foi possível iniciar o 3D neste computador (WebGL indisponível). ' + (e as Error).message); }
    });
    return () => { dead = true; viewer.current?.dispose(); viewer.current = null; };
  }, [dark]);
  useEffect(() => {
    if (!ready || !viewer.current) return;
    viewer.current.setScene({ parts, frame: b.frame, frameColor: b.frameColor, landscape: b.landscape !== false, site: { w: b.w + 8, d: b.d + 8 } });
  }, [ready, parts, b.frame, b.frameColor, b.landscape, b.w, b.d]);
  useEffect(() => { viewer.current?.setTime(hour); }, [hour, ready, parts]);
  useEffect(() => { viewer.current?.setXray(xray); }, [xray, ready, parts]);
  useEffect(() => { viewer.current?.setLamps(lamp / 100); }, [lamp, ready, parts]);
  useEffect(() => { viewer.current?.setAutoRotate(spin); }, [spin, ready]);

  const close = () => onClose(viewer.current?.snapshot(760));
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of r.lines) m.set(l.cat, (m.get(l.cat) ?? 0) + l.total);
    return [...m.entries()].sort((a, c) => c[1] - a[1]);
  }, [r]);
  const beams = parts.filter((p) => p.t === 'beam').length;
  const plants = parts.filter((p) => p.t === 'plant').length;
  const solar = parts.filter((p) => p.t === 'solar').length;
  const lights = parts.filter((p) => p.t === 'light').length;
  const short = b.panels > solar;

  const updRates = async () => {
    setBusy(true); setErr('');
    try { const rates = await fetchRates(); onChange({ rates, ratesAt: new Date().toLocaleString('pt-BR') }); }
    catch (e) { setErr((e as Error).message + ' Edite os valores à mão.'); }
    finally { setBusy(false); }
  };
  const csv = () => {
    const blob = new Blob(['\ufeff' + budgetCSV(b)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `orcamento-${b.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`; a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const budgetSheet = () => {
    const f = (n: number) => conv(b, n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const rows = ['Item;Qtd;Unid.;Unit.;Total', ...r.lines.map((l) => `${l.t};${String(l.qty).replace('.', ',')};${l.unit};${f(l.price)};${f(l.total)}`),
      `Margem ${b.margin}%;;;;${f(r.margin)}`, `*Total (${b.currency});;;;*${f(r.total)}`];
    onInsertBudget(rows.join('\n'), `Orçamento · ${b.title}`);
  };
  const extras = b.extras ?? [];
  const setExtra = (i: number, patch: Partial<BudgetExtra>) => onChange({ extras: extras.map((e, j) => (j === i ? { ...e, ...patch } : e)) });

  return (
    <motion.div className="v3d bs-studio" role="dialog" aria-label="Estúdio 3D" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
      <div className="v3-top">
        <div className="v3-title">
          <input className="bs-title" value={b.title} aria-label="Nome do projeto" onChange={(e) => onChange({ title: e.target.value })} onKeyDown={(e) => e.stopPropagation()} />
          <span>{BUILD_LABEL[b.kind]} · {b.w} × {b.d} m · {r.area.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m²</span>
        </div>
        <div className="v3-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'projeto'} className={tab === 'projeto' ? 'on' : ''} onClick={() => setTab('projeto')}><Icon name="cube" size={14} />Projeto 3D</button>
          <button role="tab" aria-selected={tab === 'orcamento'} className={tab === 'orcamento' ? 'on' : ''} onClick={() => setTab('orcamento')}><Icon name="list" size={14} />Orçamento</button>
        </div>
        <div className="v3-acts">
          {tab === 'projeto' && <>
            <label className="bs-time" title="Hora do dia (sol e sombras)"><Icon name="sun" size={14} /><input type="range" min={5} max={22} step={0.25} value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label="Hora do dia" /><span className="mono">{hh(hour)}</span></label>
            <button className={`btn g ${xray ? 'on' : ''}`} aria-label="Raio-X" aria-pressed={xray} onClick={() => setXray((v) => !v)} title="Esconde coberturas e fechamentos para ver a estrutura"><Icon name="xray" size={14} /><span className="lbl">Raio-X</span></button>
            <button className={`btn g ${spin ? 'on' : ''}`} aria-label="Girar" title="Girar" aria-pressed={spin} onClick={() => setSpin((v) => !v)}><Icon name="reload" /><span className="lbl">Girar</span></button>
            <div className="v3-mode" role="group" aria-label="Vista">
              <button onClick={() => viewer.current?.view('iso')} title="Vista isométrica">Iso</button>
              <button onClick={() => viewer.current?.view('front')} title="Vista de frente">Frente</button>
              <button onClick={() => viewer.current?.view('top')} title="Vista de cima">Cima</button>
            </div>
            <button className="btn" aria-label="Inserir imagem no quadro" title="Inserir imagem no quadro" disabled={!ready} onClick={() => { const d = viewer.current?.snapshot(1600); if (d) onInsertImage(d); }}><Icon name="img" /><span className="lbl">Inserir imagem</span></button>
          </>}
          <button className="btn g i" aria-label="Fechar estúdio" title="Fechar (Esc)" onClick={close}><Icon name="x" /></button>
        </div>
      </div>

      <div className="v3-stage bs-stage">
        <div ref={host} className="bs-gl" />
        {err && <div className="bs-err" role="alert">{err}</div>}

        <aside className="v3-panel left bs-params" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
          <Section title="Tipo">
            <Chips label="Tipo" value={b.kind} onChange={(k: BuildKind) => set({ ...BUILD_PRESETS[k], kind: k, title: b.title === BUILD_LABEL[b.kind] ? BUILD_LABEL[k] : b.title })}
              options={BUILD_KINDS.map((k) => ({ v: k, t: BUILD_LABEL[k] }))} />
          </Section>
          <Section title="Medidas">
            <Num label="Largura" unit="m" value={b.w} min={1} max={60} step={0.5} onChange={(v) => set({ w: v })} />
            <Num label="Comprimento" unit="m" value={b.d} min={1} max={120} step={0.5} onChange={(v) => set({ d: v })} />
            {b.kind !== 'solar' && <>
              <Num label="Pé-direito" unit="m" value={b.h} min={1.8} max={12} step={0.1} onChange={(v) => set({ h: v })} />
              <Num label="Altura do telhado" unit="m" value={b.ridge} min={0} max={6} step={0.1} onChange={(v) => set({ ridge: v })} />
              <Num label="Vão entre pórticos" unit="m" value={b.bay} min={1} max={8} step={0.5} onChange={(v) => set({ bay: v })} />
            </>}
          </Section>
          {b.kind !== 'solar' && <Section title="Telhado">
            <Chips label="Telhado" value={b.roof} onChange={(v: Roof) => set({ roof: v })} options={ROOFS.map((v) => ({ v, t: ROOF_LABEL[v] }))} />
          </Section>}
          <Section title="Estrutura">
            <Select label="Perfil" value={b.frame} minWidth={220} onChange={(v: Profile) => set({ frame: v, ...(v === 'madeira-10' ? { frameColor: 'madeira' as FrameColor } : b.frameColor === 'madeira' ? { frameColor: 'galvanizado' as FrameColor } : {}) })}
              options={(Object.keys(PROFILES) as Profile[]).map((k) => ({ value: k, label: PROFILES[k].label }))} />
            <div className="v3-ctl" role="radiogroup" aria-label="Cor da estrutura">
              {(Object.keys(FRAME_COLORS) as FrameColor[]).map((c) => (
                <button key={c} role="radio" aria-checked={b.frameColor === c} title={FRAME_COLOR_LABEL[c]} aria-label={FRAME_COLOR_LABEL[c]} className={`wall-sw${b.frameColor === c ? ' on' : ''}`} style={{ background: FRAME_COLORS[c] }} onClick={() => set({ frameColor: c })} />
              ))}
            </div>
          </Section>
          {b.kind !== 'solar' && <Section title="Fechamentos">
            <span className="v3-lb">Cobertura</span>
            <Select label="Cobertura" value={b.cover} minWidth={220} onChange={(v: Cover) => set({ cover: v })} options={(Object.keys(COVERS) as Cover[]).map((k) => ({ value: k, label: `${COVERS[k].label}${COVERS[k].price ? ` · R$ ${COVERS[k].price}/m²` : ''}` }))} />
            <span className="v3-lb">Laterais</span>
            <Select label="Laterais" value={b.sides} minWidth={220} onChange={(v: Cover) => set({ sides: v })} options={(Object.keys(COVERS) as Cover[]).map((k) => ({ value: k, label: COVERS[k].label }))} />
            <div className="v3-ctl">
              <button className={`sp-chip${COVERS[b.cover].kind === 'vidro' ? ' on' : ''}`} onClick={() => set({ cover: COVERS[b.cover].kind === 'vidro' ? 'policarbonato' : 'vidro-8' })}>Vidro {COVERS[b.cover].kind === 'vidro' ? 'sim' : 'não'}</button>
            </div>
          </Section>}
          <Section title="Piso">
            <Chips label="Piso" value={b.floor} onChange={(v: Floor3D) => set({ floor: v })} options={(Object.keys(FLOORS3D) as Floor3D[]).map((v) => ({ v, t: FLOORS3D[v] }))} />
          </Section>
          {b.kind !== 'solar' && <Section title="Plantio">
            <Select label="Cultura" value={b.crop} minWidth={200} onChange={(v: Crop) => set({ crop: v, rows: v !== 'nenhuma' && !b.rows ? 3 : b.rows })} options={(Object.keys(CROPS) as Crop[]).map((k) => ({ value: k, label: CROPS[k] }))} />
            {b.crop !== 'nenhuma' && <>
              <Num label="Fileiras" unit="" value={b.rows} min={0} max={20} step={1} onChange={(v) => set({ rows: Math.round(v) })} />
              <Num label="Espaçamento" unit="m" value={b.spacing} min={0.15} max={2} step={0.05} onChange={(v) => set({ spacing: v })} />
              <div className="v3-ctl"><Toggle on={b.benches} label="Bancadas" onChange={(v) => set({ benches: v })} /><Toggle on={b.irrigation} label="Irrigação" onChange={(v) => set({ irrigation: v })} /></div>
            </>}
          </Section>}
          <Section title="Energia e luz">
            <Num label="Placas solares" unit="un" value={b.panels} min={0} max={b.kind === 'solar' ? 400 : 120} step={1} onChange={(v) => set({ panels: Math.round(v) })} />
            {b.panels > 0 && <Num label="Potência da placa" unit="W" value={b.watts} min={300} max={700} step={5} onChange={(v) => set({ watts: v })} />}
            {short && <div className="v3-note">Cabem {solar} placas neste telhado; aumente o comprimento ou a largura.</div>}
            {b.kind !== 'solar' && <Num label="Luminárias" unit="un" value={b.lights} min={0} max={60} step={1} onChange={(v) => set({ lights: Math.round(v) })} />}
            <div className="v3-ctl"><Toggle on={b.landscape !== false} label="Paisagem ao redor" onChange={(v) => set({ landscape: v })} /></div>
          </Section>
        </aside>

        {tab === 'projeto' ? (
          <aside className="v3-panel right" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
            <div className="v3-card">
              <div className="v3-card-hd"><span>Orçamento</span><div className="bs-cur" role="group" aria-label="Moeda">{(Object.keys(CURRENCIES) as Currency[]).map((c) => <button key={c} className={b.currency === c ? 'on' : ''} onClick={() => onChange({ currency: c })}>{c}</button>)}</div></div>
              <b className="bs-big">{money(b, r.total, 0)}</b>
              <small>{r.lines.length} itens · margem {b.margin}%{b.currency !== 'BRL' ? ` · 1 ${b.currency} = R$ ${b.rates[b.currency].toFixed(2).replace(".", ",")}` : ''}</small>
              <div className="bs-cats">
                {byCat.map(([c, v]) => (
                  <div key={c} className="bs-cat"><span className="ell">{c}</span><b>{money(b, v, 0)}</b><i><em style={{ width: `${(100 * v) / Math.max(1, r.subtotal)}%` }} /></i></div>
                ))}
              </div>
              <button className="btn sm" onClick={() => setTab('orcamento')}>Ver itens e preços</button>
            </div>
            <div className="v3-card">
              <div className="v3-card-hd"><span>Iluminação</span><b>{lamp}%</b></div>
              <input type="range" min={0} max={100} value={lamp} onChange={(e) => setLamp(Number(e.target.value))} aria-label="Iluminação" />
              <small>{lights} luminárias · acendem ao entardecer (arraste a hora)</small>
              <div className="v3-ctl"><button className="sp-chip" onClick={() => setHour(12)}>Meio-dia</button><button className="sp-chip" onClick={() => setHour(17.6)}>Pôr do sol</button><button className="sp-chip" onClick={() => setHour(20)}>Noite</button></div>
            </div>
          </aside>
        ) : (
          <section className="bs-budget" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
            <div className="bs-bud-hd">
              <div><b>Orçamento peça a peça</b><small>Preços de referência (R$). Clique num preço para ajustar ao seu fornecedor; tudo é recalculado.</small></div>
              <div className="bs-cur" role="group" aria-label="Moeda">{(Object.keys(CURRENCIES) as Currency[]).map((c) => <button key={c} className={b.currency === c ? 'on' : ''} onClick={() => onChange({ currency: c })}>{CURRENCIES[c].label}</button>)}</div>
            </div>
            <div className="bs-table" role="table">
              <div className="bs-tr bs-th" role="row"><span>Item</span><span>Qtd</span><span>Unid.</span><span>Preço unit. (R$)</span><span>Total ({b.currency})</span><span /></div>
              {r.lines.map((l, i) => (
                <div key={l.id + i} className={`bs-tr${i === 0 || r.lines[i - 1].cat !== l.cat ? ' first' : ''}`} role="row">
                  {(i === 0 || r.lines[i - 1].cat !== l.cat) && <div className="bs-catrow">{l.cat}</div>}
                  {l.manual ? (
                    <>
                      <input className="bs-in" value={extras[Number(l.id.split(':')[1])]?.t ?? ''} aria-label="Item" onChange={(e) => setExtra(Number(l.id.split(':')[1]), { t: e.target.value })} onKeyDown={(e) => e.stopPropagation()} />
                      <input className="bs-in num" value={l.qty} aria-label="Quantidade" onChange={(e) => setExtra(Number(l.id.split(':')[1]), { qty: Number(e.target.value.replace(',', '.')) || 0 })} onKeyDown={(e) => e.stopPropagation()} />
                      <input className="bs-in" value={l.unit} aria-label="Unidade" onChange={(e) => setExtra(Number(l.id.split(':')[1]), { unit: e.target.value })} onKeyDown={(e) => e.stopPropagation()} />
                      <input className="bs-in num" value={l.price} aria-label="Preço unitário" onChange={(e) => setExtra(Number(l.id.split(':')[1]), { price: Number(e.target.value.replace(',', '.')) || 0 })} onKeyDown={(e) => e.stopPropagation()} />
                      <span className="num">{money(b, l.total)}</span>
                      <button className="btn g i sm" aria-label="Remover item" onClick={() => onChange({ extras: extras.filter((_, j) => j !== Number(l.id.split(':')[1])) })}><Icon name="trash" size={13} /></button>
                    </>
                  ) : (
                    <>
                      <span className="bs-item"><b className="ell">{l.t}</b>{l.spec && <small className="ell">{l.spec}</small>}</span>
                      <span className="num">{l.qty.toLocaleString('pt-BR')}</span>
                      <span>{l.unit}</span>
                      <PriceIn value={l.price} changed={b.prices?.[l.id] != null} onChange={(v) => onChange({ prices: { ...(b.prices ?? {}), [l.id]: v } })} onReset={() => { const p = { ...(b.prices ?? {}) }; delete p[l.id]; onChange({ prices: p }); }} />
                      <span className="num">{money(b, l.total)}</span>
                      <span />
                    </>
                  )}
                </div>
              ))}
              <button className="btn g sm bs-add" onClick={() => onChange({ extras: [...extras, { t: 'Novo item', qty: 1, unit: 'un', price: 0 }] })}><Icon name="plus" size={13} />Adicionar item</button>
            </div>
            <div className="bs-sum">
              <div className="bs-sum-l">
                <label className="bs-inline">Margem / BDI <input className="bs-in num" value={b.margin} onChange={(e) => onChange({ margin: Number(e.target.value.replace(',', '.')) || 0 })} onKeyDown={(e) => e.stopPropagation()} aria-label="Margem em %" /> %</label>
                <Toggle on={b.labor} label="Incluir mão de obra" onChange={(v) => onChange({ labor: v })} />
                <label className="bs-inline">1 USD = R$ <input className="bs-in num" value={b.rates.USD} onChange={(e) => onChange({ rates: { ...b.rates, USD: Number(e.target.value.replace(',', '.')) || b.rates.USD } })} onKeyDown={(e) => e.stopPropagation()} aria-label="Cotação do dólar" /></label>
                <label className="bs-inline">1 EUR = R$ <input className="bs-in num" value={b.rates.EUR} onChange={(e) => onChange({ rates: { ...b.rates, EUR: Number(e.target.value.replace(',', '.')) || b.rates.EUR } })} onKeyDown={(e) => e.stopPropagation()} aria-label="Cotação do euro" /></label>
                <button className="btn g sm" disabled={busy} onClick={updRates}><Icon name="reload" size={13} />{busy ? 'Buscando…' : 'Cotação do dia'}</button>
                {b.ratesAt && <small className="t3">Atualizada em {b.ratesAt}</small>}
              </div>
              <div className="bs-sum-r">
                <span>Subtotal <b>{money(b, r.subtotal)}</b></span>
                <span>Margem ({b.margin}%) <b>{money(b, r.margin)}</b></span>
                <span className="tot">Total <b>{money(b, r.total)}</b></span>
                <div className="v3-ctl" style={{ justifyContent: 'flex-end' }}>
                  <button className="btn g sm" onClick={csv}><Icon name="download" size={13} />Planilha (CSV)</button>
                  <button className="btn sm" onClick={budgetSheet}><Icon name="grid" size={13} />Inserir no quadro</button>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      <div className="v3-bar">
        <span><i className="v3-dot" />Ao vivo</span>
        <span>{beams} peças de estrutura</span>
        {plants > 0 && <span>{plants} plantas</span>}
        {solar > 0 && <span>{solar} placas · {r.kwp.toFixed(2).replace(".", ",")} kWp</span>}
        {lights > 0 && <span>{lights} luminárias</span>}
        <span className="t3">Arraste para girar · botão direito move · roda do mouse aproxima</span>
      </div>
    </motion.div>
  );
}

function PriceIn({ value, changed, onChange, onReset }: { value: number; changed: boolean; onChange: (v: number) => void; onReset: () => void }) {
  const [txt, setTxt] = useState(value.toFixed(2).replace('.', ','));
  useEffect(() => setTxt(value.toFixed(2).replace('.', ',')), [value]);
  return (
    <span className="bs-price">
      <input className={`bs-in num${changed ? ' changed' : ''}`} value={txt} aria-label="Preço unitário em reais" onChange={(e) => setTxt(e.target.value)}
        onBlur={() => { const n = Number(txt.replace(/\./g, '').replace(',', '.')); if (Number.isFinite(n) && n >= 0) { if (n !== value) onChange(n); } else setTxt(value.toFixed(2).replace('.', ',')); }}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
      {changed && <button className="bs-reset" title="Voltar ao preço de referência" aria-label="Voltar ao preço de referência" onClick={onReset}>↺</button>}
    </span>
  );
}
