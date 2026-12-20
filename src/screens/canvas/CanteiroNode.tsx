/**
 * Canteiro no quadro: um canteiro elevado, vaso, calha, torre de ervas ou treliça com uma planta do catálogo.
 * Mostra o desenho isométrico (com as plantas no espaçamento certo), quantas mudas cabem, o ciclo,
 * a janela de colheita a partir da data de plantio, a rebrota, o vaso mínimo e o rendimento.
 * Nasce vazio: a pessoa escolhe a planta e o formato.
 */
import { memo, useMemo, type ReactElement } from 'react';
import { Icon } from '../../components/ui';
import type { BedForm, CanteiroData } from '../../data/types';
import {
  CROP_INFO, GROUP_LABEL, TRELLIS_LABEL, TRELLIS_TIP, fmtDate, harvestWindow, isCropKey, plantsIn, yieldText,
  type CropGroup, type CropInfo, type CropKey,
} from '../../data/crops';
import { useCanvasActions } from './context';
import { Ports, Resizer, styleOf, useBorn, type P } from './nodes';
import { CampoData } from '../../components/CampoData';

export const BED_FORMS: { v: BedForm; t: string }[] = [
  { v: 'canteiro', t: 'Canteiro' }, { v: 'vaso', t: 'Vaso' }, { v: 'calha', t: 'Calha' }, { v: 'torre', t: 'Torre' }, { v: 'trelica', t: 'Treliça' },
];
/** Medidas padrão de cada formato (cm). */
const SIZE: Record<BedForm, [number, number, number]> = { canteiro: [120, 240, 30], vaso: [30, 30, 30], calha: [100, 15, 12], torre: [60, 60, 90], trelica: [60, 180, 30] };
const STAGE: Record<string, string> = { muda: 'Muda', crescendo: 'Crescendo', pronto: 'Pronto para colher', 'sem data': 'Sem data de plantio' };

/** Medidas efetivas: vaso usa o volume indicado para a planta quando não há medida. */
export function bedDims(d: CanteiroData): { w: number; d: number; h: number; forma: BedForm } {
  const forma = d.forma ?? 'canteiro';
  const [w0, d0, h0] = SIZE[forma];
  return { forma, w: d.w || w0, d: d.d || d0, h: d.h || h0 };
}
/** Litros de terra: vaso redondo, calha em meia-cana, torre em três andares que encolhem. */
export function bedLiters(m: { forma: BedForm; w: number; d: number; h: number }): number {
  const v = m.forma === 'vaso' ? Math.PI * (m.w / 2) ** 2 * m.h : m.forma === 'calha' ? (Math.PI * (m.d / 2) ** 2 * m.w) / 2 : m.forma === 'torre' ? ((1 + 0.5625 + 0.25) * m.w * m.d * m.h) / 3 : m.w * m.d * m.h;
  return Math.round(v / 1000);
}
/** Quantas plantas cabem (por formato). */
export function bedPlants(k: CropKey, d: CanteiroData): number {
  const { forma, w, d: dd, h } = bedDims(d);
  const info = CROP_INFO[k];
  if (forma === 'vaso') {
    const L = (Math.PI * (w / 2) ** 2 * h) / 1000;
    return Math.max(1, Math.floor(L / Math.max(1, info.vaso)));
  }
  if (forma === 'torre') return Math.max(3, Math.round((w * Math.PI) / Math.max(15, info.esp)) * 3);
  if (forma === 'calha') return Math.max(1, Math.floor(w / Math.max(15, info.esp)));
  return plantsIn(k, w / 100, dd / 100).total;
}

/* ---------- Desenho isométrico ---------- */

const leafColor = (c: CropInfo, l = 38) => `hsl(${Math.round((c.folha ?? 0.3) * 360)} 45% ${l}%)`;

/** Uma planta desenhada no ponto (x, y) da tela (base no chão), no estilo da forma do catálogo. */
function Plant({ x, y, c, s = 1 }: { x: number; y: number; c: CropInfo; s?: number }) {
  const g = leafColor(c), g2 = leafColor(c, 50), k = Math.max(0.6, Math.min(1.6, s));
  const R = 7 * k;
  switch (c.forma) {
    case 'roseta': case 'cabeca': case 'folhagem':
      return <g>{[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return <ellipse key={i} cx={x + Math.cos(a) * R * 0.55} cy={y - R * 0.5 + Math.sin(a) * R * 0.3} rx={R * 0.6} ry={R * 0.42} fill={i % 2 ? g : g2} />; })}{c.forma === 'cabeca' ? <circle cx={x} cy={y - R * 0.6} r={R * 0.55} fill={c.cor} /> : <circle cx={x} cy={y - R * 0.6} r={R * 0.35} fill={c.forma === 'roseta' ? c.cor : g2} opacity={0.9} />}</g>;
    case 'tufo': case 'fios':
      return <g stroke={g} strokeWidth={1.6} strokeLinecap="round">{[-3, -1.5, 0, 1.5, 3].map((d, i) => <path key={i} d={`M${x} ${y} q${d} ${-R} ${d * 1.6} ${-R * (c.forma === 'fios' ? 2.2 : 1.6)}`} fill="none" stroke={i % 2 ? g : g2} />)}{c.forma === 'tufo' && <circle cx={x} cy={y - R * 1.3} r={R * 0.5} fill={g2} stroke="none" />}</g>;
    case 'raiz':
      return <g><path d={`M${x - 3} ${y - 1} L${x} ${y + 6 * k} L${x + 3} ${y - 1}Z`} fill={c.cor} /><g stroke={g} strokeWidth={1.5} strokeLinecap="round">{[-4, 0, 4].map((d) => <path key={d} d={`M${x} ${y - 1} q${d / 2} ${-R} ${d} ${-R * 1.5}`} fill="none" />)}</g></g>;
    case 'micro':
      return <g>{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={x + ((i % 3) - 1) * 4} cy={y - 3 - Math.floor(i / 3) * 3} r={2} fill={i % 2 ? g : g2} />)}</g>;
    case 'flor':
      return <g><path d={`M${x} ${y} v${-R * 1.4}`} stroke={g} strokeWidth={1.4} />{[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * Math.PI * 2; return <circle key={i} cx={x + Math.cos(a) * 3.2 * k} cy={y - R * 1.5 + Math.sin(a) * 3.2 * k} r={2.6 * k} fill={c.cor} />; })}<circle cx={x} cy={y - R * 1.5} r={1.8 * k} fill="#5A3A1A" /><ellipse cx={x - 3} cy={y - 3} rx={3.5} ry={2} fill={g} /></g>;
    case 'morango': case 'rasteira':
      return <g>{[0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI * 2 + 0.4; return <ellipse key={i} cx={x + Math.cos(a) * R * 0.7} cy={y - 3 + Math.sin(a) * R * 0.35} rx={R * 0.55} ry={R * 0.35} fill={i % 2 ? g : g2} />; })}<circle cx={x + R * 0.5} cy={y - 1} r={c.forma === 'rasteira' ? R * 0.55 : 2.6 * k} fill={c.cor} /></g>;
    case 'arbusto': case 'tomate': case 'trepadeira': {
      const tall = c.forma === 'arbusto' ? 1.3 : 2;
      return <g><path d={`M${x} ${y} v${-R * tall * 1.6}`} stroke="#6B5A3A" strokeWidth={1.2} />{[0, 1, 2].map((i) => <ellipse key={i} cx={x + (i % 2 ? 4 : -4) * k} cy={y - R * (0.5 + i * 0.6) * tall} rx={R * 0.6} ry={R * 0.42} fill={i % 2 ? g : g2} />)}{[0, 1, 2].map((i) => <circle key={'f' + i} cx={x + (i - 1) * 4 * k} cy={y - R * (0.8 + i * 0.5) * tall} r={(c.forma === 'trepadeira' ? 2 : 2.6) * k} fill={c.cor} />)}</g>;
    }
  }
}

/** Desenho isométrico do recipiente com as plantas. */
function BedArt({ data, crop, w, h }: { data: CanteiroData; crop?: CropKey; w: number; h: number }) {
  const { forma, w: bw, d: bd, h: bh } = bedDims(data);
  const info = crop ? CROP_INFO[crop] : undefined;
  // Projeção: x (largura) para a direita-baixo, z (comprimento) para a esquerda-baixo, y para cima.
  const span = Math.max(bw + bd, 60), k = Math.min((w - 30) / (span * 0.87), (h - 30) / (span * 0.5 + bh + (info ? info.alt * 60 : 30)));
  const ox = w / 2 + ((bd - bw) * 0.87 * k) / 2, oy = h - 16 - ((bw + bd) * 0.5 * k) / 1;
  const pr = (x: number, z: number, y: number) => [ox + (x - z) * 0.87 * k, oy + (x + z) * 0.5 * k - y * k] as const;
  const pts = (a: (readonly [number, number])[]) => a.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  const wood = '#B07A45', woodD = '#8A5A30', woodL = '#C9945C', soil = '#5A4030';
  const out: ReactElement[] = [];
  const plantAt = (x: number, z: number, y: number, key: string, s = 1) => { if (info) { const [px, py] = pr(x, z, y); out.push(<Plant key={key} x={px} y={py} c={info} s={s * k * 2.2} />); } };
  if (forma === 'vaso') {
    const r = bw / 2, [cx, cy] = pr(r, r, 0), [, ty] = pr(r, r, bh), rx = r * 0.87 * k * 1.41, ry = rx * 0.5;
    out.push(<path key="pot" d={`M${cx - rx} ${ty} L${cx - rx * 0.8} ${cy} A${rx * 0.8} ${ry * 0.8} 0 0 0 ${cx + rx * 0.8} ${cy} L${cx + rx} ${ty}Z`} fill="#B5653B" />);
    out.push(<ellipse key="rim" cx={cx} cy={ty} rx={rx} ry={ry} fill="#C9774A" />, <ellipse key="soil" cx={cx} cy={ty + 1} rx={rx * 0.86} ry={ry * 0.8} fill={soil} />);
    const n = crop ? Math.min(5, bedPlants(crop, data)) : 0;
    for (let i = 0; i < n; i++) { const a = (i / Math.max(1, n)) * Math.PI * 2; const d = n > 1 ? r * 0.45 : 0; plantAt(r + Math.cos(a) * d, r + Math.sin(a) * d, bh, 'p' + i, 1.1); }
  } else if (forma === 'calha') {
    // Calha suspensa: meia-cana branca presa em duas correntes.
    const y0 = Math.max(bh, 40);
    for (const x of [bw * 0.1, bw * 0.9]) { const [a, b] = pr(x, bd / 2, y0 + 40), [c, d] = pr(x, bd / 2, y0 + 4); out.push(<line key={'c' + x} x1={a} y1={b} x2={c} y2={d} stroke="#8A9096" strokeDasharray="2 2" />); }
    out.push(<polygon key="g1" points={pts([pr(0, 0, y0), pr(bw, 0, y0), pr(bw, bd, y0), pr(0, bd, y0)])} fill={soil} />);
    out.push(<polygon key="g2" points={pts([pr(0, bd, y0), pr(bw, bd, y0), pr(bw, bd / 2, y0 - bd / 2), pr(0, bd / 2, y0 - bd / 2)])} fill="#E8E8E2" stroke="#C9C9C2" strokeWidth={0.6} />);
    out.push(<polygon key="g3" points={pts([pr(bw, 0, y0), pr(bw, bd, y0), pr(bw, bd / 2, y0 - bd / 2)])} fill="#D9D9D2" />);
    const n = crop ? Math.min(10, bedPlants(crop, data)) : 0;
    for (let i = 0; i < n; i++) plantAt(((i + 0.5) / n) * bw, bd / 2, y0, 'p' + i, 0.9);
  } else if (forma === 'torre') {
    // Três vasos empilhados, cada um menor, com bolsos de ervas.
    const tiers = 3;
    for (let t = 0; t < tiers; t++) {
      const s = 1 - t * 0.25, ww = bw * s, off = (bw - ww) / 2, y0 = (bh / tiers) * t, y1 = y0 + bh / tiers;
      out.push(<polygon key={'l' + t} points={pts([pr(off, off + ww, y0), pr(off + ww, off + ww, y0), pr(off + ww, off + ww, y1), pr(off, off + ww, y1)])} fill={t % 2 ? woodL : wood} />);
      out.push(<polygon key={'r' + t} points={pts([pr(off + ww, off, y0), pr(off + ww, off + ww, y0), pr(off + ww, off + ww, y1), pr(off + ww, off, y1)])} fill={woodD} />);
      out.push(<polygon key={'t' + t} points={pts([pr(off, off, y1), pr(off + ww, off, y1), pr(off + ww, off + ww, y1), pr(off, off + ww, y1)])} fill={soil} />);
      if (info) for (const [x, z] of [[off + ww * 0.25, off + ww * 0.75], [off + ww * 0.75, off + ww * 0.75], [off + ww * 0.75, off + ww * 0.25]]) plantAt(x, z, y1, `p${t}${x}${z}`, 0.8);
    }
  } else {
    // Canteiro elevado de tábuas (e treliça, se for o caso).
    out.push(<polygon key="l" points={pts([pr(0, bd, 0), pr(bw, bd, 0), pr(bw, bd, bh), pr(0, bd, bh)])} fill={wood} />);
    out.push(<polygon key="r" points={pts([pr(bw, 0, 0), pr(bw, bd, 0), pr(bw, bd, bh), pr(bw, 0, bh)])} fill={woodD} />);
    for (let y = 10; y < bh; y += 10) { const [a, b] = pr(0, bd, y), [c, d] = pr(bw, bd, y), [e, f] = pr(bw, 0, y); out.push(<polyline key={'b' + y} points={`${a},${b} ${c},${d} ${e},${f}`} fill="none" stroke="rgb(0 0 0 / .18)" strokeWidth={0.7} />); }
    out.push(<polygon key="t" points={pts([pr(0, 0, bh), pr(bw, 0, bh), pr(bw, bd, bh), pr(0, bd, bh)])} fill={soil} stroke={woodL} strokeWidth={2.2} strokeLinejoin="round" />);
    const tre = forma === 'trelica' ? (data.trelica ?? info?.trelica?.[0] ?? 'fio') : undefined;
    if (tre) {
      const H = Math.max(120, (info?.alt ?? 1.5) * 100), st = '#7A5A35';
      if (tre === 'arco') {
        for (const x of [bw * 0.15, bw * 0.85]) { const a = pr(x, 0, bh), b = pr(x, bd, bh), m = pr(x, bd / 2, bh + H); out.push(<path key={'a' + x} d={`M${a[0]} ${a[1]} Q${m[0]} ${m[1] - H * 0.4 * k} ${b[0]} ${b[1]}`} fill="none" stroke="#8A9096" strokeWidth={1.6} />); }
      } else {
        const lean = tre === 'inclinada' ? bd * 0.4 : 0, z0 = tre === 'inclinada' ? bd * 0.1 : bd / 2;
        const top = (x: number) => pr(x, z0 + lean, bh + H * (tre === 'inclinada' ? 0.8 : 1)), bot = (x: number) => pr(x, z0, bh);
        for (const x of [0.05, 0.5, 0.95].map((f) => f * bw)) { const a = bot(x), b = top(x); out.push(<line key={'s' + x} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={st} strokeWidth={2} />); }
        const lines = tre === 'florida' ? 5 : tre === 'fio' ? 9 : 6;
        for (let i = 1; i <= lines; i++) {
          const f = i / (lines + 1);
          if (tre === 'fio') { const x = f * bw, a = bot(x), b = top(x); out.push(<line key={'f' + i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#D8CDB4" strokeWidth={0.8} />); }
          else { const a = pr(0.05 * bw, z0 + lean * f, bh + H * f * 0.85), b = pr(0.95 * bw, z0 + lean * f, bh + H * f * 0.85); out.push(<line key={'h' + i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={tre === 'florida' ? '#D8CDB4' : st} strokeWidth={tre === 'florida' ? 0.9 : 1.4} />); }
        }
      }
    }
    if (crop) {
      const { rows, per } = plantsIn(crop, bw / 100, bd / 100);
      const R = Math.min(rows, 6), C = Math.min(per, 10);
      for (let i = 0; i < R; i++) for (let j = C - 1; j >= 0; j--) plantAt(((i + 0.5) / R) * bw, ((j + 0.5) / C) * bd, bh, `p${i}-${j}`, Math.min(1.3, 0.7 + 30 / Math.max(rows, per) / 10));
    }
  }
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="cb-art" aria-hidden>{out}</svg>;
}

/* ---------- Elemento ---------- */

const cropGroups = (Object.keys(GROUP_LABEL) as CropGroup[]).map((g) => ({ g, items: (Object.keys(CROP_INFO) as CropKey[]).filter((k) => CROP_INFO[k].grupo === g) }));

export const CanteiroNode = memo(function CanteiroNode({ id, data, selected, width, height }: P<CanteiroData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const crop = isCropKey(data.crop) ? data.crop : undefined;
  const info = crop ? CROP_INFO[crop] : undefined;
  const dims = bedDims(data);
  const n = crop ? bedPlants(crop, data) : 0;
  const hv = useMemo(() => (crop ? harvestWindow(crop, data.plantado) : undefined), [crop, data.plantado]);
  const w = width || 300, h = height || 360;
  const artH = Math.max(110, Math.min(220, h - 200));
  const set = (p: Partial<CanteiroData>) => update(id, p);
  const formaLabel = BED_FORMS.find((f) => f.v === dims.forma)?.t ?? 'Canteiro';
  const vol = bedLiters(dims);
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={240} minHeight={260} />
      <div className={`el cb-el sel-able${born}`} style={styleOf(data, { width: w, height: h })}>
        <Ports />
        <div className="cb-hd">
          <span className="cb-ic"><Icon name="leaf" size={14} /></span>
          <span className="ell cb-t">{data.title || (info ? `${formaLabel} de ${info.nome.toLowerCase()}` : formaLabel)}</span>
          {info && <span className="cb-tag">{GROUP_LABEL[info.grupo]}</span>}
        </div>
        <div className="cb-art-wrap" style={{ height: artH }}>
          <BedArt data={data} crop={crop} w={w - 2} h={artH} />
          {!crop && <span className="cb-empty">Escolha a planta</span>}
        </div>
        {(selected || !crop) && (
          <div className="cb-edit nodrag" onPointerDown={(e) => e.stopPropagation()}>
            <select aria-label="Planta" value={crop ?? ''} onChange={(e) => set({ crop: e.target.value || undefined })}>
              <option value="">Planta…</option>
              {cropGroups.map(({ g, items }) => <optgroup key={g} label={GROUP_LABEL[g]}>{items.map((k) => <option key={k} value={k}>{CROP_INFO[k].nome}</option>)}</optgroup>)}
            </select>
            <div className="cb-forms" role="group" aria-label="Formato">
              {BED_FORMS.map((f) => <button key={f.v} className={dims.forma === f.v ? 'on' : ''} onClick={() => set({ forma: f.v, w: undefined, d: undefined, h: undefined })}>{f.t}</button>)}
            </div>
            {selected && dims.forma === 'trelica' && <div className="cb-forms" role="group" aria-label="Tipo de treliça">
              {(Object.keys(TRELLIS_LABEL) as (keyof typeof TRELLIS_LABEL)[]).map((t) => <button key={t} className={(data.trelica ?? info?.trelica?.[0] ?? 'fio') === t ? 'on' : ''} onClick={() => set({ trelica: t })}>{TRELLIS_LABEL[t]}</button>)}
            </div>}
            {selected && <div className="cb-dims">
              <label>{dims.forma === 'vaso' ? 'Diâm.' : 'Larg.'}<input type="number" min={10} max={600} value={dims.w} onChange={(e) => set({ w: Number(e.target.value) || undefined })} /></label>
              {dims.forma !== 'vaso' && <label>Comp.<input type="number" min={10} max={1200} value={dims.d} onChange={(e) => set({ d: Number(e.target.value) || undefined })} /></label>}
              <label>Alt.<input type="number" min={5} max={200} value={dims.h} onChange={(e) => set({ h: Number(e.target.value) || undefined })} /></label>
              <span className="t3">cm</span>
              <span className="cb-date">Plantio<CampoData rotulo="Data do plantio" valor={data.plantado ?? ''} onMudar={(v) => set({ plantado: v || undefined })} /></span>
            </div>}
          </div>
        )}
        {info && crop && (
          <div className="cb-info">
            <div className="cb-row"><span><small>Plantas</small><b>{n}</b></span><span><small>Espaço</small><b>{info.esp} cm</b></span><span><small>Ciclo</small><b>{info.ciclo[0]}–{info.ciclo[1]} d</b></span><span><small>{dims.forma === 'vaso' ? 'Volume' : 'Terra'}</small><b>{vol} L</b></span></div>
            <div className="cb-harvest">
              <div className="cb-bar" aria-label="Progresso até a colheita"><i style={{ width: `${Math.round((hv?.progress ?? 0) * 100)}%` }} /></div>
              <small>{hv?.stage === 'sem data' ? 'Informe a data de plantio para ver a colheita' : `${STAGE[hv!.stage]} · colheita ${fmtDate(hv!.from)}–${fmtDate(hv!.to)}`}</small>
            </div>
            <ul className="cb-facts">
              {info.rebrota && <li><b>Rebrota</b> em {info.rebrota[0]}{info.rebrota[1] !== info.rebrota[0] ? `–${info.rebrota[1]}` : ''} dias: corte acima de 5 cm e não arranque a raiz.</li>}
              <li><b>Vaso mínimo</b> {info.vaso} L por planta{dims.forma === 'vaso' && vol < info.vaso * 0.95 ? <em className="cb-warn"> · este vaso é pequeno</em> : null}.</li>
              {dims.forma === 'trelica' ? <li><b>{TRELLIS_LABEL[data.trelica ?? info.trelica?.[0] ?? 'fio']}</b> — {TRELLIS_TIP[data.trelica ?? info.trelica?.[0] ?? 'fio']}{info.trelica && data.trelica && !info.trelica.includes(data.trelica) ? <em className="cb-warn"> Para {info.nome.toLowerCase()}, prefira {TRELLIS_LABEL[info.trelica[0]].toLowerCase()}.</em> : null}</li>
                : info.trelica && <li><b>Treliça</b> {info.trelica.map((t) => TRELLIS_LABEL[t].toLowerCase()).join(' ou ')}.</li>}
              {yieldText(crop, n) && <li><b>Rende</b> {yieldText(crop, n)} por ciclo.</li>}
              <li className="cb-tip">{info.dica}</li>
            </ul>
          </div>
        )}
      </div>
    </>
  );
});
