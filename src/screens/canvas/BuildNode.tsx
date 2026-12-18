/**
 * Estrutura 3D no quadro: prévia (imagem do estúdio ou desenho em arame calculado da geometria),
 * medidas, materiais e o total do orçamento. Duplo clique abre o estúdio 3D.
 */
import { memo, useMemo } from 'react';
import { Icon } from '../../components/ui';
import { BUILD_LABEL, COVERS, MAT_COLOR, PROFILES, budget, buildParts, money, normBuild, type BuildData, type Part, type V3 } from '../../data/build';
import { kindSummary, NEW_KINDS } from '../../data/buildKinds';

/** Envoltória convexa (monotone chain) dos pontos projetados. */
function hull(pts: (readonly [number, number])[]) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o: readonly [number, number], a: readonly [number, number], b: readonly [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: (readonly [number, number])[] = [], up: (readonly [number, number])[] = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...p].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
/** Cantos de uma caixa (com giro em y ou xyz). */
function boxCorners(c: V3, s: V3, ry = 0, rot?: V3): V3[] {
  const [rx, ryy, rz] = rot ?? [0, ry, 0];
  const out: V3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    let x = sx * s[0] / 2, y = sy * s[1] / 2, z = sz * s[2] / 2;
    // Euler XYZ: aplica X, depois Y, depois Z (matriz = Rx·Ry·Rz aplicada ao vetor na ordem Z, Y, X).
    let t = x * Math.cos(rz) - y * Math.sin(rz); y = x * Math.sin(rz) + y * Math.cos(rz); x = t;
    t = x * Math.cos(ryy) + z * Math.sin(ryy); z = -x * Math.sin(ryy) + z * Math.cos(ryy); x = t;
    t = y * Math.cos(rx) - z * Math.sin(rx); z = y * Math.sin(rx) + z * Math.cos(rx); y = t;
    out.push([c[0] + x, c[1] + y, c[2] + z]);
  }
  return out;
}
function cylPoints(c: V3, r: number, h: number, axis: 'x' | 'y' | 'z' = 'y', r2?: number): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, u = Math.cos(a), v = Math.sin(a);
    for (const [e, rr] of [[-h / 2, r2 ?? r], [h / 2, r]] as const) {
      if (axis === 'y') out.push([c[0] + u * rr, c[1] + e, c[2] + v * rr]);
      else if (axis === 'x') out.push([c[0] + e, c[1] + u * rr, c[2] + v * rr]);
      else out.push([c[0] + u * rr, c[1] + v * rr, c[2] + e]);
    }
  }
  return out;
}
import { useCanvasActions } from './context';
import { Ports, Resizer, styleOf, useBorn, type P } from './nodes';

export const openStudio = (id: string, tab: 'projeto' | 'orcamento' = 'projeto') => window.dispatchEvent(new CustomEvent('trama:build', { detail: { id, tab } }));

/** Desenho isométrico em arame (SVG) das peças. */
export type WireView = 'iso' | 'frente' | 'lado' | 'planta';
export function Wireframe({ parts, w, h, view = 'iso', dims }: { parts: Part[]; w: number; h: number; view?: WireView; dims?: boolean }) {
  const proj = (p: readonly [number, number, number]) => (view === 'frente' ? [p[0], -p[1]] : view === 'lado' ? [p[2], -p[1]] : view === 'planta' ? [p[0], p[2]] : [(p[0] - p[2]) * 0.866, (p[0] + p[2]) * 0.5 - p[1]]) as readonly [number, number];
  const depth = (c: readonly [number, number, number]) => (view === 'frente' ? c[2] : view === 'lado' ? c[0] : view === 'planta' ? c[1] : c[0] + c[2] + c[1] * 0.2);
  const items: { k: string; el: 'line' | 'poly' | 'dot' | 'rect' | 'solid'; pts: (readonly [number, number])[]; c?: string; z?: number }[] = [];
  let i = 0;
  for (const p of parts) {
    if (p.t === 'floor') { const hw = p.w / 2, hd = p.d / 2; items.push({ k: 'f', el: 'poly', pts: [proj([-hw, 0, -hd]), proj([hw, 0, -hd]), proj([hw, 0, hd]), proj([-hw, 0, hd])], c: 'floor' }); }
    else if (p.t === 'panel') items.push({ k: 'p' + i++, el: 'poly', pts: p.pts.map(proj), c: COVERS[p.cover].kind });
    else if (p.t === 'beam') items.push({ k: 'b' + i++, el: 'line', pts: [proj(p.a), proj(p.b)] });
    else if (p.t === 'plant') items.push({ k: 'g' + i++, el: 'dot', pts: [proj([p.p[0], p.p[1] + 0.3, p.p[2]])] });
    else if (p.t === 'box' || p.t === 'cyl' || p.t === 'ball') {
      const pts = p.t === 'box' ? boxCorners(p.c, p.s, p.ry, p.rot) : p.t === 'ball' ? boxCorners(p.c, p.s.map((v) => v * 0.8) as V3) : cylPoints(p.c, p.r, p.h, p.axis, p.r2);
      items.push({ k: 'x' + i++, el: 'solid', pts: hull(pts.map(proj)), c: p.mat + (p.t !== 'box' || p.wall ? '' : '|b'), z: depth(p.c) });
    }
    else if (p.t === 'wire') items.push({ k: 'w' + i++, el: 'line', pts: [proj(p.a), proj(p.b)] });
    else if (p.t === 'solar') { const c = Math.cos(p.rz ?? 0), s = Math.sin(p.rz ?? 0), a = p.w / 2, b = p.h / 2; items.push({ k: 's' + i++, el: 'poly', pts: [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, z]) => proj([p.p[0] + x * c, p.p[1] + x * s, p.p[2] + z])), c: 'solar' }); }
  }
  const all = items.flatMap((x) => x.pts);
  if (!all.length) return null;
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pad = dims ? 26 : 10, k = Math.min((w - pad * 2) / Math.max(0.1, maxX - minX), (h - pad * 2) / Math.max(0.1, maxY - minY));
  const ox = (w - (maxX - minX) * k) / 2 - minX * k, oy = (h - (maxY - minY) * k) / 2 - minY * k;
  const P = (p: readonly [number, number]) => `${(p[0] * k + ox).toFixed(1)},${(p[1] * k + oy).toFixed(1)}`;
  const fill: Record<string, string> = { floor: 'var(--bs-floor)', vidro: 'rgb(120 190 220 / .18)', poli: 'rgb(200 225 235 / .25)', filme: 'rgb(220 235 240 / .18)', telha: 'rgb(140 150 160 / .35)', lona: 'rgb(250 248 240 / .7)', tela: 'rgb(30 50 35 / .35)', solar: '#1D2C50' };
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="bs-wire" aria-hidden>
      {items.filter((x) => x.el === 'poly' && x.c === 'floor').map((x) => <polygon key={x.k} points={x.pts.map(P).join(' ')} fill={fill.floor} />)}
      {items.filter((x) => x.el === 'solid').sort((a, b) => (a.z ?? 0) - (b.z ?? 0)).map((x) => { const m = (x.c ?? '').split('|')[0] as keyof typeof MAT_COLOR; return <polygon key={x.k} points={x.pts.map(P).join(' ')} fill={MAT_COLOR[m] ?? '#999'} fillOpacity={m === 'vidro' || m === 'tanque' || m === 'agua' || m === 'tela' ? 0.3 : 0.85} stroke="rgb(0 0 0 / .25)" strokeWidth={0.4} />; })}
      {items.filter((x) => x.el === 'dot').map((x) => <circle key={x.k} cx={x.pts[0][0] * k + ox} cy={x.pts[0][1] * k + oy} r={Math.max(1.2, k * 0.12)} fill="#4E9A3A" />)}
      {items.filter((x) => x.el === 'line').map((x) => <line key={x.k} x1={x.pts[0][0] * k + ox} y1={x.pts[0][1] * k + oy} x2={x.pts[1][0] * k + ox} y2={x.pts[1][1] * k + oy} stroke="var(--bs-frame)" strokeWidth={1} strokeLinecap="round" />)}
      {items.filter((x) => x.el === 'poly' && x.c !== 'floor').map((x) => <polygon key={x.k} points={x.pts.map(P).join(' ')} fill={fill[x.c ?? ''] ?? 'none'} stroke={x.c === 'solar' ? '#8FA3C8' : 'var(--bs-edge)'} strokeWidth={0.6} />)}
      {dims && view !== 'iso' && (() => {
        // cotas em vermelho, como nas pranchas: largura embaixo e altura (ou fundo) à esquerda
        const x0 = minX * k + ox, x1 = maxX * k + ox, y0 = minY * k + oy, y1 = maxY * k + oy;
        const m = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m`;
        const by = y1 + 12, lx = x0 - 12;
        return (
          <g className="bs-dim">
            <path d={`M${x0} ${y1 + 4}V${by + 4}M${x1} ${y1 + 4}V${by + 4}M${x0} ${by}H${x1}M${x0 - 4} ${y0}H${lx - 4}M${x0 - 4} ${y1}H${lx - 4}M${lx} ${y0}V${y1}`} />
            <path d={`M${x0} ${by}l5 -3v6zM${x1} ${by}l-5 -3v6zM${lx} ${y0}l-3 5h6zM${lx} ${y1}l-3 -5h6z`} className="ar" />
            <text x={(x0 + x1) / 2} y={by + 11} textAnchor="middle">{m(maxX - minX)}</text>
            <text x={lx - 4} y={(y0 + y1) / 2} textAnchor="middle" transform={`rotate(-90 ${lx - 4} ${(y0 + y1) / 2})`}>{m(maxY - minY)}</text>
          </g>
        );
      })()}
    </svg>
  );
}

export const BuildNode = memo(function BuildNode({ id, data, selected, width, height }: P<BuildData>) {
  const born = useBorn(id);
  const { update } = useCanvasActions();
  const b = useMemo(() => normBuild(data), [data]);
  const parts = useMemo(() => buildParts(b), [b]);
  const r = useMemo(() => budget(b, parts), [b, parts]);
  const w = width || 340, h = height || 330;
  const imgH = Math.max(90, h - 150);
  const solar = parts.filter((p) => p.t === 'solar').length;
  const plants = parts.filter((p) => p.t === 'plant').length;
  const isNew = NEW_KINDS.has(b.kind);
  const info = useMemo(() => (isNew ? kindSummary(b, parts)[0] : ''), [isNew, b, parts]);
  return (
    <>
      <Resizer selected={selected && !data.locked} minWidth={240} minHeight={240} />
      <div className={`el bs-el sel-able${born}`} style={styleOf(data, { width: w, height: h })} onDoubleClick={(e) => { e.stopPropagation(); openStudio(id); }}>
        <Ports />
        <div className="bs-hd">
          <span className="bs-ic"><Icon name="cube" size={14} /></span>
          <span className="ell bs-t">{b.title}</span>
          <span className="bs-kind">{BUILD_LABEL[b.kind]}</span>
        </div>
        <div className={`bs-img${b.sheet ? ' bs-sheet' : ''}`} style={{ height: imgH }}>
          {b.sheet ? (
            <>
              <div className="bs-cell big"><small>01 · Perspectiva</small>{b.preview ? <img src={b.preview} alt="" draggable={false} /> : <Wireframe parts={parts} w={Math.round((w - 2) * 0.55)} h={imgH - 4} />}</div>
              {([['frente', '02 · Frente'], ['lado', '03 · Lateral'], ['planta', '04 · Planta (de cima)']] as const).map(([v, t]) => (
                <div key={v} className="bs-cell"><small>{t}</small><Wireframe parts={parts} w={Math.round((w - 2) * 0.45) - 2} h={Math.round((imgH - 8) / 3) - 14} view={v} dims /></div>
              ))}
            </>
          ) : b.preview ? <img src={b.preview} alt="" draggable={false} /> : <Wireframe parts={parts} w={w - 2} h={imgH} />}
          <button className="bs-open nodrag" onClick={(e) => { e.stopPropagation(); openStudio(id); }}><Icon name="cube" size={13} />Abrir em 3D</button>
        </div>
        <div className="bs-stats">
          <span><small>Área</small><b>{r.area.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m²</b></span>
          <span><small>{b.kind === 'solar' ? 'Placas' : 'Medidas'}</small><b>{b.kind === 'solar' ? `${solar} · ${r.kwp.toFixed(1).replace(".", ",")} kWp` : (b.kind === 'horta' || b.kind === 'composteira' ? `${b.w} × ${b.d} m` : `${b.w} × ${b.d} × ${b.h} m`).replace(/\./g, ',')}</b></span>
          {isNew ? <span className="ell" title={info}><small>Destaque</small><b className="ell">{info || COVERS[b.cover].label.split(' ').slice(0, 2).join(' ')}</b></span> : <span className="ell"><small>{b.kind === 'solar' ? 'Estrutura' : 'Cobertura'}</small><b className="ell">{b.kind === 'solar' ? PROFILES[b.frame].label.replace(/^Perfil de /, '').split(' ').slice(0, 2).join(' ') : COVERS[b.cover].label.split(' ').slice(0, 2).join(' ')}</b></span>}
        </div>
        <div className="bs-foot">
          <div className="bs-total"><small>Orçamento{plants ? ` · ${plants} plantas` : ''}{solar && b.kind !== 'solar' ? ` · ${r.kwp.toFixed(1).replace(".", ",")} kWp` : ''}</small><b>{money(b, r.total, 0)}</b></div>
          <div className="bs-cur nodrag" role="group" aria-label="Moeda">
            {(['BRL', 'USD', 'EUR'] as const).map((c) => <button key={c} className={b.currency === c ? 'on' : ''} onClick={(e) => { e.stopPropagation(); update(id, { currency: c }); }}>{c}</button>)}
          </div>
          <button className="btn sm nodrag" onClick={(e) => { e.stopPropagation(); openStudio(id, 'orcamento'); }}>Itens</button>
        </div>
      </div>
    </>
  );
});
