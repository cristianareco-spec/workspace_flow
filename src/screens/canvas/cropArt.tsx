/**
 * Ilustração de verduras, ervas, raízes e frutos vistos de lado (como nos cartazes de horta):
 * folhas com nervura, frutos com brilho, raízes aparecendo no corte da terra. Caixa 100 × 100.
 */
import { memo, type ReactNode } from 'react';
import { CROP_INFO, type CropInfo, type CropKey } from '../../data/crops';

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h * 360)} ${s}% ${l}%)`;
const ROUND_ROOT = new Set(['rabanete', 'beterraba', 'nabo', 'batata']);

/** Folha em gota com nervura central, saindo de (x, y) no ângulo a (graus, 0 = para cima). */
function Leaf({ x, y, len, wid, a, fill, vein, k }: { x: number; y: number; len: number; wid: number; a: number; fill: string; vein: string; k?: string | number }) {
  return (
    <g key={k} transform={`translate(${x} ${y}) rotate(${a})`}>
      <path d={`M0 0 C${-wid} ${-len * 0.3} ${-wid * 0.8} ${-len * 0.85} 0 ${-len} C${wid * 0.8} ${-len * 0.85} ${wid} ${-len * 0.3} 0 0Z`} fill={fill} />
      <path d={`M0 -1 L0 ${-len * 0.92}`} stroke={vein} strokeWidth={0.9} fill="none" />
      {[0.35, 0.55, 0.75].map((t) => <path key={t} d={`M0 ${-len * t} l${-wid * 0.45} ${-len * 0.1} M0 ${-len * t} l${wid * 0.45} ${-len * 0.1}`} stroke={vein} strokeWidth={0.5} opacity={0.7} />)}
    </g>
  );
}
/** Folha crespa (alface): borda ondulada. */
function Frilly({ x, y, len, wid, a, fill, edge }: { x: number; y: number; len: number; wid: number; a: number; fill: string; edge: string }) {
  const pts: string[] = [];
  const N = 9;
  for (let i = 0; i <= N; i++) { const t = i / N, ang = Math.PI * t; pts.push(`${(-Math.cos(ang) * wid).toFixed(1)} ${(-len * 0.35 - Math.sin(ang) * len * 0.65 + (i % 2 ? 2 : 0)).toFixed(1)}`); }
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <path d={`M0 0 L${-wid * 0.9} ${-len * 0.3} L${pts.join(' L')} L${wid * 0.9} ${-len * 0.3}Z`} fill={fill} stroke={edge} strokeWidth={0.8} strokeLinejoin="round" />
      <path d={`M0 0 L0 ${-len * 0.8}`} stroke="#F3F7E6" strokeWidth={1.4} opacity={0.75} />
    </g>
  );
}
function Fruit({ x, y, r, fill, calyx = '#3E7A2E' }: { x: number; y: number; r: number; fill: string; calyx?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={fill} />
      <ellipse cx={x - r * 0.35} cy={y - r * 0.4} rx={r * 0.3} ry={r * 0.18} fill="#fff" opacity={0.45} />
      <path d={`M${x - r * 0.45} ${y - r * 0.85} L${x} ${y - r * 0.6} L${x + r * 0.45} ${y - r * 0.85} M${x} ${y - r * 0.6} L${x} ${y - r * 1.05}`} stroke={calyx} strokeWidth={1.6} strokeLinecap="round" fill="none" />
    </g>
  );
}
function Soil() {
  return (
    <g>
      <ellipse cx={50} cy={84} rx={40} ry={9} fill="#4A3424" />
      <ellipse cx={50} cy={82} rx={36} ry={6.5} fill="#5E4430" />
      {[[30, 82], [44, 84], [58, 81], [70, 83], [38, 80], [63, 85]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1} fill="#3A281B" />)}
    </g>
  );
}

function art(k: CropKey, c: CropInfo): ReactNode {
  const h = c.folha ?? 0.3, g1 = hsl(h, 48, 34), g2 = hsl(h, 50, 46), g3 = hsl(h, 55, 58), vein = hsl(h, 40, 72);
  const base = 80;
  switch (c.forma) {
    case 'roseta': case 'folhagem': {
      const crespa = k === 'alface';
      const stem = k === 'acelga' ? c.cor : undefined;
      const fan = [-62, -40, -20, 0, 20, 40, 62];
      return (
        <g>
          {fan.map((a, i) => crespa
            ? <Frilly key={i} x={50} y={base} len={i % 2 ? 40 : 46} wid={i % 2 ? 15 : 17} a={a} fill={i % 2 ? g2 : g3} edge={g1} />
            : <g key={i}>{stem && <path d={`M50 ${base} l${Math.sin((a * Math.PI) / 180) * 18} ${-Math.cos((a * Math.PI) / 180) * 18}`} stroke={stem} strokeWidth={3} strokeLinecap="round" />}<Leaf x={50 + Math.sin((a * Math.PI) / 180) * (stem ? 14 : 2)} y={base - Math.cos((a * Math.PI) / 180) * (stem ? 14 : 2)} len={i % 2 ? 36 : 44} wid={k === 'rucula' ? 7 : 12} a={a} fill={i % 2 ? g1 : g2} vein={stem ? '#F4C7D8' : vein} /></g>)}
          {crespa && <circle cx={50} cy={base - 18} r={11} fill={g3} stroke={g2} strokeWidth={1} />}
        </g>
      );
    }
    case 'cabeca': {
      const head = k === 'brocolis'
        ? <g>{[[50, 44, 13], [38, 50, 10], [62, 50, 10], [44, 38, 9], [57, 37, 9]].map(([x, y, r], i) => <g key={i}><circle cx={x} cy={y} r={r} fill={c.cor} />{[0, 1, 2, 3].map((j) => <circle key={j} cx={x + Math.cos(j * 1.6) * r * 0.5} cy={y + Math.sin(j * 1.6) * r * 0.5} r={r * 0.35} fill={hsl(h, 45, 28)} opacity={0.5} />)}</g>)}<path d="M46 70 L48 56 M54 70 L52 56" stroke={g3} strokeWidth={4} /></g>
        : k === 'couveflor'
          ? <g>{[[50, 50, 15], [38, 55, 10], [62, 55, 10], [44, 44, 10], [57, 43, 10]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={c.cor} stroke="#E2D9BE" strokeWidth={0.8} />)}</g>
          : <g><circle cx={50} cy={54} r={20} fill={g3} /><path d="M32 54 Q50 30 68 54 M36 62 Q50 44 64 62" stroke={g2} strokeWidth={1.5} fill="none" /><ellipse cx={44} cy={46} rx={6} ry={3.5} fill="#fff" opacity={0.3} /></g>;
      return <g>{[-70, -45, 45, 70].map((a, i) => <Leaf key={i} x={50} y={base} len={34} wid={15} a={a} fill={i % 2 ? g1 : g2} vein={vein} />)}{head}</g>;
    }
    case 'tufo': {
      const stems = [-38, -24, -10, 4, 18, 32, 44];
      const fine = k === 'coentro' || k === 'salsa' || k === 'aipo' || k === 'agriao';
      return (
        <g>
          {stems.map((a, i) => {
            const L = 34 + (i % 3) * 6, rad = (a * Math.PI) / 180, tx = 50 + Math.sin(rad) * L, ty = base - Math.cos(rad) * L;
            return (
              <g key={i}>
                <path d={`M50 ${base} Q${50 + Math.sin(rad) * L * 0.4} ${base - L * 0.6} ${tx} ${ty}`} stroke={k === 'aipo' ? g3 : g1} strokeWidth={k === 'aipo' ? 4 : 1.4} fill="none" strokeLinecap="round" />
                {fine
                  ? [0, 1, 2].map((j) => <circle key={j} cx={tx + Math.cos(j * 2.1) * 4} cy={ty + Math.sin(j * 2.1) * 4} r={4.2} fill={j % 2 ? g2 : g3} />)
                  : [-35, 35, 0].map((b, j) => <Leaf key={j} x={tx} y={ty + (j === 2 ? 0 : 5)} len={k === 'manjericao' ? 13 : 10} wid={k === 'manjericao' ? 7 : 5} a={a + b} fill={j % 2 ? g2 : g3} vein={vein} />)}
              </g>
            );
          })}
        </g>
      );
    }
    case 'fios': {
      const bulb = c.grupo === 'bulbos';
      return (
        <g>
          {[-16, -10, -4, 2, 8, 14].map((a, i) => <path key={i} d={`M50 ${bulb ? 66 : base} Q${50 + a * 0.6} ${40} ${50 + a * 1.4} ${18 + (i % 2) * 8}`} stroke={i % 2 ? g2 : g1} strokeWidth={k === 'alhoporo' ? 5 : 2.6} fill="none" strokeLinecap="round" />)}
          {k === 'alhoporo' && <rect x={44} y={58} width={12} height={24} rx={4} fill="#F1F3E4" />}
          {bulb && k !== 'alhoporo' && <g><path d="M50 62 C36 66 36 84 50 88 C64 84 64 66 50 62Z" fill={c.cor} stroke="#C9B48E" strokeWidth={0.8} /><path d="M50 64 L50 87 M44 68 Q42 78 47 86 M56 68 Q58 78 53 86" stroke="#C9B48E" strokeWidth={0.6} fill="none" /></g>}
        </g>
      );
    }
    case 'raiz': {
      const round = ROUND_ROOT.has(k);
      return (
        <g>
          {[-30, -12, 6, 24].map((a, i) => <Leaf key={i} x={50} y={round ? 66 : 62} len={30} wid={k === 'cenoura' ? 5 : 9} a={a} fill={i % 2 ? g1 : g2} vein={k === 'beterraba' ? '#C2185B' : vein} />)}
          {round
            ? <g><circle cx={50} cy={76} r={12} fill={c.cor} /><path d="M50 88 L50 96" stroke={c.cor} strokeWidth={1.5} /><ellipse cx={45} cy={71} rx={3.5} ry={2} fill="#fff" opacity={0.35} /></g>
            : <g><path d="M42 62 C44 80 48 92 50 98 C52 92 56 80 58 62Z" fill={c.cor} />{[68, 75, 82].map((y) => <path key={y} d={`M${45 + (y - 62) * 0.1} ${y} l4 1`} stroke="#00000033" strokeWidth={0.8} />)}</g>}
        </g>
      );
    }
    case 'micro':
      return <g><rect x={18} y={70} width={64} height={14} rx={3} fill="#2D2A26" />{Array.from({ length: 22 }, (_, i) => { const x = 22 + (i % 11) * 5.6, y = 70 - (i > 10 ? 8 : 0); return <g key={i}><path d={`M${x} 70 L${x} ${y - 6}`} stroke="#DDE8C8" strokeWidth={0.9} /><ellipse cx={x - 2} cy={y - 7} rx={2.6} ry={1.4} fill={g3} /><ellipse cx={x + 2} cy={y - 7} rx={2.6} ry={1.4} fill={g2} /></g>; })}</g>;
    case 'flor':
      return <g>{[-40, 0, 40].map((a, i) => <Leaf key={i} x={50} y={base} len={24} wid={11} a={a} fill={g2} vein={vein} />)}{[[38, 42], [60, 36], [50, 26]].map(([x, y], i) => <g key={i}><path d={`M50 ${base} Q${x} ${y + 20} ${x} ${y}`} stroke={g1} strokeWidth={1.4} fill="none" />{[0, 1, 2, 3, 4, 5].map((j) => <ellipse key={j} cx={x + Math.cos(j * 1.05) * 5} cy={y + Math.sin(j * 1.05) * 5} rx={4.5} ry={3} transform={`rotate(${j * 60} ${x + Math.cos(j * 1.05) * 5} ${y + Math.sin(j * 1.05) * 5})`} fill={c.cor} />)}<circle cx={x} cy={y} r={3} fill="#6A3E12" /></g>)}</g>;
    case 'morango':
      return <g>{[-50, -15, 20, 55].map((a, i) => <g key={i}>{[-14, 0, 14].map((b) => <Leaf key={b} x={50 + Math.sin((a * Math.PI) / 180) * 18} y={base - Math.cos((a * Math.PI) / 180) * 18 + 6} len={14} wid={8} a={a + b} fill={i % 2 ? g1 : g2} vein={vein} />)}<path d={`M50 ${base} L${50 + Math.sin((a * Math.PI) / 180) * 18} ${base - Math.cos((a * Math.PI) / 180) * 18 + 6}`} stroke={g1} strokeWidth={1.2} /></g>)}{[[34, 76], [64, 74], [52, 79]].map(([x, y], i) => <g key={i}><path d={`M${x - 6} ${y - 5} Q${x} ${y + 12} ${x + 6} ${y - 5}Z`} fill={c.cor} />{[0, 1, 2, 3].map((j) => <circle key={j} cx={x - 3 + (j % 2) * 5} cy={y - 2 + Math.floor(j / 2) * 4} r={0.6} fill="#FCE58A" />)}<path d={`M${x - 5} ${y - 5} L${x} ${y - 2} L${x + 5} ${y - 5}`} stroke="#3E7A2E" strokeWidth={1.6} fill="none" /></g>)}</g>;
    case 'rasteira': {
      const big = k === 'melancia' || k === 'abobora';
      return <g><Leaf x={50} y={base} len={34} wid={18} a={-40} fill={g1} vein={vein} /><Leaf x={50} y={base} len={30} wid={16} a={35} fill={g2} vein={vein} />{big ? <g><ellipse cx={52} cy={70} rx={22} ry={15} fill={k === 'melancia' ? '#2E6B2A' : c.cor} />{k === 'melancia' ? [-12, -4, 4, 12].map((d) => <path key={d} d={`M${52 + d} 56 Q${52 + d * 1.3} 70 ${52 + d} 84`} stroke="#7DB64F" strokeWidth={2} fill="none" />) : [-10, 0, 10].map((d) => <path key={d} d={`M${52 + d} 56 Q${52 + d * 1.6} 70 ${52 + d} 84`} stroke="#00000022" strokeWidth={1.2} fill="none" />)}<ellipse cx={44} cy={63} rx={6} ry={3} fill="#fff" opacity={0.25} /></g> : <g><rect x={30} y={66} width={44} height={11} rx={5.5} fill={c.cor} transform="rotate(-12 52 72)" /><ellipse cx={42} cy={67} rx={8} ry={2} fill="#fff" opacity={0.3} transform="rotate(-12 52 72)" /></g>}</g>;
    }
    case 'tomate':
      return (
        <g>
          <path d="M50 82 L50 14" stroke="#5E7A3A" strokeWidth={2.4} />
          {[[24, -55], [34, 50], [44, -50], [56, 55], [66, -45]].map(([y, a], i) => <Leaf key={i} x={50} y={base - y * 0.9} len={20} wid={9} a={a} fill={i % 2 ? g1 : g2} vein={vein} />)}
          {(k === 'tomatecereja' ? [[42, 38, 5], [56, 44, 5], [46, 52, 5], [58, 58, 5], [40, 62, 5], [52, 66, 5]] : [[40, 46, 9], [60, 52, 9], [46, 66, 10]]).map(([x, y, r], i) => <Fruit key={i} x={x} y={y} r={r} fill={c.cor} />)}
        </g>
      );
    case 'arbusto': {
      const fr = k === 'pimentao' ? 'pimentao' : k === 'berinjela' ? 'berinjela' : k === 'quiabo' ? 'quiabo' : k === 'batata' ? 'batata' : 'pimenta';
      return (
        <g>
          <path d="M50 82 L50 34 M50 60 L36 44 M50 52 L64 38" stroke="#6B5A3A" strokeWidth={2} fill="none" />
          {[[36, 40, -40], [64, 34, 40], [50, 28, 0], [42, 56, -60], [60, 52, 60], [30, 50, -80], [70, 46, 80]].map(([x, y, a], i) => <Leaf key={i} x={x} y={y + 10} len={16} wid={8} a={a} fill={i % 2 ? g1 : g2} vein={vein} />)}
          {fr === 'pimentao' && [[40, 60], [60, 56]].map(([x, y], i) => <g key={i}><path d={`M${x - 7} ${y} Q${x - 8} ${y + 15} ${x} ${y + 15} Q${x + 8} ${y + 15} ${x + 7} ${y}Z`} fill={i ? c.cor : '#E9A23B'} /><path d={`M${x} ${y} L${x} ${y - 4}`} stroke="#3E7A2E" strokeWidth={2} /></g>)}
          {fr === 'pimenta' && [[38, 58], [48, 62], [60, 58], [55, 50], [43, 48]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q-2 9 2 14 q-1 -8 2 -14z`} fill={c.cor} />)}
          {fr === 'berinjela' && [[40, 58], [60, 60]].map(([x, y], i) => <g key={i}><ellipse cx={x} cy={y + 8} rx={6} ry={11} fill={c.cor} /><path d={`M${x - 4} ${y - 2} L${x} ${y + 1} L${x + 4} ${y - 2}`} stroke="#3E7A2E" strokeWidth={2} fill="none" /><ellipse cx={x - 2} cy={y + 4} rx={1.5} ry={4} fill="#fff" opacity={0.3} /></g>)}
          {fr === 'quiabo' && [[42, 50], [52, 54], [60, 48]].map(([x, y], i) => <path key={i} d={`M${x - 2.5} ${y} L${x} ${y + 18} L${x + 2.5} ${y}Z`} fill={c.cor} />)}
          {fr === 'batata' && [[38, 90], [52, 93], [64, 89]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y - 6} rx={7} ry={5} fill={c.cor} />)}
        </g>
      );
    }
    case 'trepadeira': {
      const fruit = k === 'pepino' ? 'long' : k === 'vagem' || k === 'ervilha' ? 'pod' : 'ball';
      return (
        <g>
          <path d="M28 82 L28 12 M72 82 L72 12 M28 20 L72 20 M28 40 L72 40 M28 60 L72 60" stroke="#B08A5A" strokeWidth={1.6} />
          <path d="M50 82 C40 70 60 60 46 48 C36 38 58 30 50 16" stroke={g1} strokeWidth={2} fill="none" />
          {[[44, 70, -50], [56, 58, 50], [42, 44, -45], [56, 32, 50], [46, 20, -30]].map(([x, y, a], i) => <Leaf key={i} x={x} y={y} len={15} wid={10} a={a} fill={i % 2 ? g1 : g2} vein={vein} />)}
          {fruit === 'long' && [[58, 46], [40, 60]].map(([x, y], i) => <g key={i}><rect x={x - 3.5} y={y} width={7} height={22} rx={3.5} fill={c.cor} />{[4, 10, 16].map((d) => <circle key={d} cx={x - 1} cy={y + d} r={0.7} fill="#CFE3A8" />)}</g>)}
          {fruit === 'pod' && [[58, 40], [42, 52], [56, 62]].map(([x, y], i) => <path key={i} d={`M${x} ${y} q4 9 0 18 q-3 -9 0 -18z`} fill={c.cor} />)}
          {fruit === 'ball' && <g><ellipse cx={58} cy={66} rx={10} ry={8} fill={c.cor} /><ellipse cx={55} cy={63} rx={3} ry={1.6} fill="#fff" opacity={0.35} /></g>}
        </g>
      );
    }
  }
}

/** Desenho da planta com o monte de terra. */
export const CropArt = memo(function CropArt({ k, size = 96, soil = true }: { k: CropKey; size?: number; soil?: boolean }) {
  const c = CROP_INFO[k];
  if (!c) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="crop-art">
      {soil && <Soil />}
      {art(k, c)}
    </svg>
  );
});
