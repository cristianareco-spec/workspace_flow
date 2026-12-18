/**
 * Painéis do modo Realista da vista 3D: minimapa da planta (clique leva a câmera ao cômodo),
 * ficha do imóvel (áreas, quartos, banheiros, vagas), custo estimado da obra por padrão de acabamento
 * e simulador de financiamento (Price e SAC), em reais, dólares ou euros.
 */
import { useState } from 'react';
import { CURRENCIES, DEFAULT_RATES, conv, fetchRates, money, type Currency } from '../../data/build';
import type { RoofKind, RoofMat } from '../../three/house';
import type { Style3D } from '../../three/engine';

export type House3D = {
  style: Style3D; roof: RoofKind; roofMat: RoofMat; skylight: boolean;
  terrain: 'gramado' | 'bloco'; garden: boolean; decor: boolean;
  padrao: 'baixo' | 'normal' | 'alto'; cub?: number; currency: Currency; rates?: { USD: number; EUR: number };
};
export const HOUSE3D_DEFAULT: House3D = { style: 'realista', roof: 'laje', roofMat: 'ceramica', skylight: true, terrain: 'gramado', garden: true, decor: true, padrao: 'normal', currency: 'BRL' };
export const ROOF_KINDS: { k: RoofKind; label: string }[] = [
  { k: 'nenhum', label: 'Sem' }, { k: 'laje', label: 'Laje' }, { k: 'duas-aguas', label: 'Duas águas' }, { k: 'quatro-aguas', label: 'Quatro águas' }, { k: 'uma-agua', label: 'Uma água' },
];
export const ROOF_MATS: { k: RoofMat; label: string }[] = [{ k: 'ceramica', label: 'Cerâmica' }, { k: 'shingle', label: 'Shingle' }, { k: 'metalica', label: 'Metálica' }];
export const STYLES_3D: { k: Style3D; label: string }[] = [
  { k: 'realista', label: 'Realista' }, { k: 'maquete', label: 'Maquete' }, { k: 'traco', label: 'Traço' }, { k: 'azul', label: 'Planta azul' }, { k: 'zonas', label: 'Zonas' },
];
/** Custo médio de construção por m² (referência tipo CUB, em reais). Editável. */
export const CUB: Record<House3D['padrao'], number> = { baixo: 2300, normal: 2900, alto: 3800 };
const PADRAO_LABEL: Record<House3D['padrao'], string> = { baixo: 'Baixo', normal: 'Normal', alto: 'Alto' };

export type SideRoom = { id: string; x: number; y: number; w: number; h: number; name: string; zone: string; outdoor: boolean };
export const isOutdoor = (name: string, floor: string) => floor === 'grama' || floor === 'agua' || /quintal|jardim|piscina|varanda|externa|deck|terra[çc]o|gourmet/i.test(name);
const ZONE_RULES: [RegExp, string][] = [
  [/sala|estar|living|tv/i, '#F5A524'], [/quarto|su[ií]te|dormit/i, '#8B6CFF'], [/cozinha|copa|gourmet/i, '#22C1A6'],
  [/banh|lavabo|wc/i, '#3DA0FF'], [/servi[çc]o|lavand/i, '#5BC8E8'], [/garag/i, '#9AA3B2'], [/escrit|home|estudo/i, '#E5527A'],
  [/jardim|quintal|piscina|varanda|externa|deck/i, '#4CC26E'], [/hall|circula|corredor|entrada/i, '#C9A27A'],
];
const ZONE_CYCLE = ['#F5A524', '#8B6CFF', '#22C1A6', '#3DA0FF', '#E5527A', '#4CC26E', '#FF7A45'];
export const zoneColor = (name: string, i: number) => ZONE_RULES.find(([re]) => re.test(name))?.[1] ?? ZONE_CYCLE[i % ZONE_CYCLE.length];

export function propertyFacts(rooms: SideRoom[], icons: string[]) {
  const built = rooms.filter((r) => !r.outdoor).reduce((a, r) => a + r.w * r.h, 0);
  const total = rooms.reduce((a, r) => a + r.w * r.h, 0);
  const quartos = rooms.filter((r) => /quarto|su[ií]te|dormit/i.test(r.name)).length;
  const suites = rooms.filter((r) => /su[ií]te/i.test(r.name)).length;
  const banheiros = rooms.filter((r) => /banh|lavabo|wc/i.test(r.name)).length;
  const cars = icons.filter((i) => i === 'carro').length;
  const vagas = cars || rooms.filter((r) => /garag/i.test(r.name)).length;
  return { built, total, quartos, suites, banheiros, vagas };
}

const nf = (v: number, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

export function HouseSide({ rooms, icons, h3, onH3, focusId, onFocus }: {
  rooms: SideRoom[]; icons: string[]; h3: House3D; onH3: (p: Partial<House3D>) => void;
  focusId?: string; onFocus: (r: SideRoom) => void;
}) {
  const f = propertyFacts(rooms, icons);
  const cub = h3.cub ?? CUB[h3.padrao];
  const cost = f.built * cub + (f.total - f.built) * cub * 0.25;
  const cur = { currency: h3.currency, rates: h3.rates ?? DEFAULT_RATES };
  const [fin, setFin] = useState<{ valor?: number; entrada: number; anos: number; taxa: number }>({ entrada: 20, anos: 30, taxa: 10.5 });
  const [rateMsg, setRateMsg] = useState('');
  const valor = fin.valor ?? cost;
  const pv = valor * (1 - fin.entrada / 100), n = fin.anos * 12, i = Math.pow(1 + fin.taxa / 100, 1 / 12) - 1;
  const price = i > 0 ? (pv * i) / (1 - Math.pow(1 + i, -n)) : pv / n;
  const sac1 = pv / n + pv * i;
  // minimapa
  const x0 = Math.min(...rooms.map((r) => r.x)), y0 = Math.min(...rooms.map((r) => r.y));
  const x1 = Math.max(...rooms.map((r) => r.x + r.w)), y1 = Math.max(...rooms.map((r) => r.y + r.h));
  const pad = 0.4;

  return (
    <>
      <div className="v3-card hs-map">
        <div className="v3-card-hd"><span>Planta</span><small>clique num cômodo</small></div>
        <svg viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2}`} role="group" aria-label="Minimapa da planta">
          {rooms.map((r) => (
            <g key={r.id} role="button" tabIndex={0} aria-label={`Ir para ${r.name}`} className={focusId === r.id ? 'on' : ''}
              onClick={() => onFocus(r)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onFocus(r); } }}>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={r.zone} fillOpacity={focusId === r.id ? 0.55 : 0.22} stroke={r.zone} strokeWidth={0.06} />
              {r.w > 1.6 && r.h > 1 && <text x={r.x + r.w / 2} y={r.y + r.h / 2} fontSize={Math.min(0.5, r.w / 7)} textAnchor="middle" dominantBaseline="middle">{r.name}</text>}
            </g>
          ))}
        </svg>
      </div>

      <div className="v3-card">
        <div className="v3-card-hd"><span>Imóvel</span><b>{nf(f.built, 1)} m²</b></div>
        <div className="hs-facts">
          <span><b>{f.quartos}</b>{f.quartos === 1 ? 'quarto' : 'quartos'}{f.suites ? ` · ${f.suites} suíte${f.suites > 1 ? 's' : ''}` : ''}</span>
          <span><b>{f.banheiros}</b>{f.banheiros === 1 ? 'banheiro' : 'banheiros'}</span>
          <span><b>{f.vagas}</b>{f.vagas === 1 ? 'vaga' : 'vagas'}</span>
        </div>
        <small>{nf(f.total, 1)} m² no total · {nf(f.built, 1)} m² construídos</small>
      </div>

      <div className="v3-card">
        <div className="v3-card-hd"><span>Custo da obra</span><b>{money(cur, cost, 0)}</b></div>
        <div className="v3-ctl" role="radiogroup" aria-label="Padrão de acabamento">
          {(['baixo', 'normal', 'alto'] as const).map((p) => <button key={p} role="radio" aria-checked={h3.padrao === p} className={`sp-chip${h3.padrao === p ? ' on' : ''}`} onClick={() => onH3({ padrao: p, cub: undefined })}>{PADRAO_LABEL[p]}</button>)}
        </div>
        <label className="hs-in"><span>R$ por m²</span><input type="number" min={500} step={50} value={Math.round(cub)} onChange={(e) => onH3({ cub: Math.max(0, Number(e.target.value) || 0) })} aria-label="Custo por metro quadrado em reais" /></label>
        <div className="v3-ctl" role="radiogroup" aria-label="Moeda">
          {(Object.keys(CURRENCIES) as Currency[]).map((c) => <button key={c} role="radio" aria-checked={h3.currency === c} className={`sp-chip${h3.currency === c ? ' on' : ''}`} onClick={() => onH3({ currency: c })}>{CURRENCIES[c].sym}</button>)}
          <button className="sp-chip" title="Buscar a cotação do dia" onClick={async () => { setRateMsg('Buscando…'); try { const r = await fetchRates(); onH3({ rates: r }); setRateMsg(`US$ 1 = R$ ${nf(r.USD, 2)} · € 1 = R$ ${nf(r.EUR, 2)}`); } catch (e) { setRateMsg((e as Error).message); } }}>Cotação</button>
        </div>
        <small>{rateMsg || `Estimativa: ${nf(f.built, 1)} m² × R$ ${nf(cub)} (áreas externas a 25%).`}</small>
      </div>

      <div className="v3-card">
        <div className="v3-card-hd"><span>Financiamento</span><b>{money(cur, price, 0)}<small>/mês</small></b></div>
        <label className="hs-in"><span>Valor do imóvel</span><input type="number" min={0} step={1000} value={Math.round(conv(cur, valor))} onChange={(e) => { const v = Number(e.target.value) || 0; setFin((s) => ({ ...s, valor: h3.currency === 'BRL' ? v : v * (cur.rates[h3.currency as 'USD' | 'EUR'] || 1) })); }} aria-label="Valor do imóvel" /></label>
        <label className="hs-rg"><span>Entrada · {fin.entrada}% ({money(cur, valor * fin.entrada / 100, 0)})</span><input type="range" className="sp-range" min={0} max={80} step={5} value={fin.entrada} onChange={(e) => setFin((s) => ({ ...s, entrada: Number(e.target.value) }))} aria-label="Entrada em porcentagem" /></label>
        <label className="hs-rg"><span>Prazo · {fin.anos} anos</span><input type="range" className="sp-range" min={5} max={35} step={1} value={fin.anos} onChange={(e) => setFin((s) => ({ ...s, anos: Number(e.target.value) }))} aria-label="Prazo em anos" /></label>
        <label className="hs-rg"><span>Juros · {nf(fin.taxa, 1)}% ao ano</span><input type="range" className="sp-range" min={4} max={16} step={0.1} value={fin.taxa} onChange={(e) => setFin((s) => ({ ...s, taxa: Number(e.target.value) }))} aria-label="Juros ao ano" /></label>
        <div className="hs-fin">
          <span>Price<b>{money(cur, price, 0)}</b></span>
          <span>SAC (1ª)<b>{money(cur, sac1, 0)}</b></span>
          <span>Total pago<b>{money(cur, price * n + valor * fin.entrada / 100, 0)}</b></span>
        </div>
        <small>Simulação sem seguros e taxas. Confirme com o banco.</small>
      </div>
    </>
  );
}
