/**
 * Planta humanizada: móveis vistos de cima dentro de cada cômodo (sofá, tapete, cama, mesa de jantar,
 * bancada da cozinha, louças do banheiro, carro na garagem, árvores no jardim). Tudo em metros e
 * escolhido pelo nome do cômodo. Referências: planta do penthouse e a casa japonesa em corte.
 */
import { memo, type ReactNode } from 'react';

export type RoomUse = 'sala' | 'jantar' | 'salaJantar' | 'quarto' | 'suite' | 'cozinha' | 'banho' | 'servico' | 'escritorio' | 'closet' | 'garagem' | 'jardim' | 'varanda' | 'hall';
export const ROOM_USE_LABEL: Record<RoomUse, string> = {
  sala: 'Sala de estar', jantar: 'Jantar', salaJantar: 'Estar e jantar', quarto: 'Quarto', suite: 'Suíte', cozinha: 'Cozinha', banho: 'Banheiro',
  servico: 'Área de serviço', escritorio: 'Escritório', closet: 'Closet', garagem: 'Garagem', jardim: 'Jardim', varanda: 'Varanda', hall: 'Hall e circulação',
};

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Descobre o uso do cômodo pelo nome (português e inglês). */
export function roomUse(name: string): RoomUse | undefined {
  const n = norm(name);
  if (/banh|lavabo|\bwc\b|bath|toilet|sanit/.test(n)) return 'banho';
  if (/varanda|sacada|terraco|balc|deck|gourmet/.test(n)) return 'varanda';
  if (/estar e jantar|living.*dining|sala.*jantar/.test(n)) return 'salaJantar';
  if (/cozinha|kitchen/.test(n)) return 'cozinha';
  if (/jantar|dining/.test(n)) return 'jantar';
  if (/suite|master/.test(n)) return 'suite';
  if (/quarto|dormit|bedroom|crianca/.test(n)) return 'quarto';
  if (/servico|lavander|utility|laundry/.test(n)) return 'servico';
  if (/escritorio|office|estudo|biblioteca/.test(n)) return 'escritorio';
  if (/closet|rouparia|walk-in/.test(n)) return 'closet';
  if (/garag/.test(n)) return 'garagem';
  if (/jardim|quintal|garden|patio/.test(n)) return 'jardim';
  if (/sala|living|estar|\btv\b|lounge/.test(n)) return 'sala';
  if (/hall|entrada|foyer|circula|corredor/.test(n)) return 'hall';
  return undefined;
}

/* ---------- peças (metros, encosto/cabeceira para cima) ---------- */
const LN = 'rgb(40 34 28 / .28)';
const SW = 0.02;
const FAB = '#D9D4CC', FAB2 = '#E8E4DD', WOOD = '#A97B52', WOOD2 = '#C49A6C', WHITE = '#F7F6F3', STONE = '#E9E8E4', DARK = '#3B3936', STEEL = '#C9CED3';
const r = (x: number, y: number, w: number, h: number, fill: string, rx = 0.04, k?: string | number) => <rect key={k} x={x} y={y} width={w} height={h} rx={rx} fill={fill} stroke={LN} strokeWidth={SW} />;

function Plant({ x, y, s = 0.5 }: { x: number; y: number; s?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={s * 0.55} fill="#5E8C4F" stroke={LN} strokeWidth={SW} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = (i / 7) * Math.PI * 2; return <ellipse key={i} cx={x + Math.cos(a) * s * 0.3} cy={y + Math.sin(a) * s * 0.3} rx={s * 0.24} ry={s * 0.12} transform={`rotate(${(a * 180) / Math.PI} ${x + Math.cos(a) * s * 0.3} ${y + Math.sin(a) * s * 0.3})`} fill={i % 2 ? '#7FAE68' : '#97C27E'} />; })}
      <circle cx={x} cy={y} r={s * 0.12} fill="#4F7A42" />
    </g>
  );
}
function Sofa({ x, y, w, d = 0.9 }: { x: number; y: number; w: number; d?: number }) {
  const arm = 0.2, n = w > 2.2 ? 3 : 2, cw = (w - arm * 2) / n;
  return (
    <g>
      {r(x, y, w, d, FAB, 0.1)}
      {r(x + arm, y, w - arm * 2, 0.22, FAB2, 0.06)}
      {Array.from({ length: n }, (_, i) => r(x + arm + i * cw + 0.02, y + 0.24, cw - 0.04, d - 0.3, FAB2, 0.06, i))}
    </g>
  );
}
function Armchair({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) {
  return <g transform={`rotate(${rot} ${x + 0.4} ${y + 0.4})`}>{r(x, y, 0.8, 0.8, FAB, 0.12)}{r(x + 0.14, y + 0.2, 0.52, 0.5, FAB2, 0.08)}</g>;
}
function Rug({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return <g>{r(x, y, w, h, '#CFC6B8', 0.02)}<rect x={x + 0.12} y={y + 0.12} width={w - 0.24} height={h - 0.24} fill="none" stroke="#B6AB99" strokeWidth={0.03} /></g>;
}
function Chair({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) {
  return <g transform={`rotate(${rot} ${x + 0.22} ${y + 0.22})`}>{r(x, y, 0.44, 0.44, WOOD2, 0.08)}{r(x, y, 0.44, 0.1, WOOD, 0.04)}</g>;
}
function DiningTable({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const per = Math.max(1, Math.floor(w / 0.62)), out: ReactNode[] = [];
  for (let i = 0; i < per; i++) {
    const cx = x + (w / per) * (i + 0.5) - 0.22;
    out.push(<Chair key={`t${i}`} x={cx} y={y - 0.5} />, <Chair key={`b${i}`} x={cx} y={y + h + 0.06} rot={180} />);
  }
  if (w >= 1.5) out.push(<Chair key="l" x={x - 0.5} y={y + h / 2 - 0.22} rot={-90} />, <Chair key="r" x={x + w + 0.06} y={y + h / 2 - 0.22} rot={90} />);
  return <g>{out}{r(x, y, w, h, WOOD, 0.06)}<circle cx={x + w / 2} cy={y + h / 2} r={0.13} fill="#E9E2D4" stroke={LN} strokeWidth={SW} /><Plant x={x + w / 2} y={y + h / 2} s={0.22} /></g>;
}
function Bed({ x, y, w, l = 2 }: { x: number; y: number; w: number; l?: number }) {
  const pw = w > 1.2 ? (w - 0.3) / 2 : w - 0.2;
  return (
    <g>
      {r(x, y, w, l, '#E3DED6', 0.06)}
      {r(x - 0.04, y - 0.06, w + 0.08, 0.12, WOOD, 0.03)}
      {r(x + 0.05, y + 0.08, w - 0.1, l - 0.14, WHITE, 0.05)}
      {r(x + 0.1, y + 0.14, pw, 0.42, '#FFFFFF', 0.1)}
      {w > 1.2 && r(x + 0.2 + pw, y + 0.14, pw, 0.42, '#FFFFFF', 0.1)}
      <path d={`M${x + 0.05} ${y + 0.72}H${x + w - 0.05}`} stroke={LN} strokeWidth={0.03} />
      {r(x + 0.02, y + l - 0.55, w - 0.04, 0.42, '#8E9AA8', 0.04)}
    </g>
  );
}
function Nightstand({ x, y }: { x: number; y: number }) {
  return <g>{r(x, y, 0.45, 0.42, WOOD2, 0.04)}<circle cx={x + 0.225} cy={y + 0.2} r={0.11} fill="#F4E7C8" stroke={LN} strokeWidth={SW} /></g>;
}
function Wardrobe({ x, y, w, d = 0.6, rot = 0 }: { x: number; y: number; w: number; d?: number; rot?: number }) {
  const n = Math.max(2, Math.round(w / 0.5));
  return (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      {r(x, y, w, d, '#CDB79C', 0.02)}
      {Array.from({ length: n - 1 }, (_, i) => <path key={i} d={`M${x + (w / n) * (i + 1)} ${y}V${y + d}`} stroke={LN} strokeWidth={0.02} />)}
      <path d={`M${x} ${y + d * 0.5}H${x + w}`} stroke={LN} strokeWidth={0.015} strokeDasharray="0.06 0.06" />
    </g>
  );
}
function Counter({ x, y, w, d = 0.62, sink, cook }: { x: number; y: number; w: number; d?: number; sink?: number; cook?: number }) {
  return (
    <g>
      {r(x, y, w, d, STONE, 0.01)}
      {sink != null && <g>{r(x + sink, y + 0.1, 0.36, 0.4, STEEL, 0.06)}{r(x + sink + 0.4, y + 0.1, 0.3, 0.4, STEEL, 0.06)}<circle cx={x + sink + 0.38} cy={y + 0.06} r={0.03} fill={DARK} /></g>}
      {cook != null && <g>{r(x + cook, y + 0.06, 0.6, 0.5, DARK, 0.03)}{[[0.15, 0.15], [0.45, 0.15], [0.15, 0.37], [0.45, 0.37]].map(([a, b], i) => <circle key={i} cx={x + cook + a} cy={y + 0.06 + b} r={0.09} fill="none" stroke="#8A8A8A" strokeWidth={0.02} />)}</g>}
    </g>
  );
}
function Stool({ x, y }: { x: number; y: number }) { return <circle cx={x} cy={y} r={0.17} fill={WOOD2} stroke={LN} strokeWidth={SW} />; }
function Toilet({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) {
  return <g transform={`rotate(${rot} ${x + 0.2} ${y + 0.35})`}>{r(x, y, 0.4, 0.18, WHITE, 0.04)}<ellipse cx={x + 0.2} cy={y + 0.42} rx={0.18} ry={0.25} fill={WHITE} stroke={LN} strokeWidth={SW} /><ellipse cx={x + 0.2} cy={y + 0.44} rx={0.1} ry={0.15} fill="none" stroke={LN} strokeWidth={0.015} /></g>;
}
function Vanity({ x, y, w = 0.9 }: { x: number; y: number; w?: number }) {
  return <g>{r(x, y, w, 0.5, STONE, 0.02)}<ellipse cx={x + w / 2} cy={y + 0.26} rx={Math.min(0.24, w / 3)} ry={0.16} fill={WHITE} stroke={LN} strokeWidth={SW} /></g>;
}
function Shower({ x, y, s = 0.9 }: { x: number; y: number; s?: number }) {
  return <g>{r(x, y, s, s, '#DDE7EC', 0.02)}<path d={`M${x} ${y}L${x + s} ${y + s}M${x + s} ${y}L${x} ${y + s}`} stroke={LN} strokeWidth={0.012} /><circle cx={x + s / 2} cy={y + s / 2} r={0.05} fill={STEEL} stroke={LN} strokeWidth={SW} /><path d={`M${x} ${y + s}H${x + s}`} stroke="#7FA9C2" strokeWidth={0.04} /></g>;
}
function Tub({ x, y, w = 1.7, h = 0.75 }: { x: number; y: number; w?: number; h?: number }) {
  return <g>{r(x, y, w, h, WHITE, 0.08)}<rect x={x + 0.1} y={y + 0.1} width={w - 0.2} height={h - 0.2} rx={h * 0.35} fill="#EEF3F5" stroke={LN} strokeWidth={SW} /><circle cx={x + w - 0.3} cy={y + h / 2} r={0.03} fill={STEEL} /></g>;
}
function Washer({ x, y }: { x: number; y: number }) {
  return <g>{r(x, y, 0.6, 0.6, WHITE, 0.04)}<circle cx={x + 0.3} cy={y + 0.32} r={0.2} fill="#DCE3E8" stroke={LN} strokeWidth={SW} /></g>;
}
function Desk({ x, y, w = 1.4 }: { x: number; y: number; w?: number }) {
  return <g>{r(x, y, w, 0.7, WOOD2, 0.03)}{r(x + w / 2 - 0.3, y + 0.06, 0.6, 0.08, DARK, 0.02)}{r(x + w / 2 - 0.22, y + 0.3, 0.44, 0.18, '#D0D3D6', 0.02)}<circle cx={x + w / 2} cy={y + 1.05} r={0.26} fill={DARK} stroke={LN} strokeWidth={SW} /></g>;
}
function Shelf({ x, y, w, d = 0.35, rot = 0 }: { x: number; y: number; w: number; d?: number; rot?: number }) {
  const cols = ['#B45F4B', '#4E6E8E', '#D0A75A', '#6B8F5E', '#8D6E99'];
  const n = Math.max(3, Math.floor(w / 0.12));
  return <g transform={`rotate(${rot} ${x} ${y})`}>{r(x, y, w, d, WOOD2, 0.01)}{Array.from({ length: n }, (_, i) => <rect key={i} x={x + 0.04 + (i * (w - 0.08)) / n} y={y + 0.05} width={(w - 0.08) / n - 0.015} height={d - 0.1} fill={cols[(i * 7) % cols.length]} opacity={0.75} />)}</g>;
}
function Car({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) {
  return (
    <g transform={`rotate(${rot} ${x + 0.9} ${y + 2.2})`}>
      {r(x, y, 1.8, 4.4, '#9AA5B1', 0.4)}
      {r(x + 0.18, y + 1.0, 1.44, 0.7, '#3F4B57', 0.2)}{r(x + 0.22, y + 3.0, 1.36, 0.5, '#3F4B57', 0.2)}
      {r(x + 0.25, y + 1.75, 1.3, 1.2, '#B3BCC6', 0.1)}
      <circle cx={x + 0.3} cy={y + 0.12} r={0.08} fill="#F4E7C8" /><circle cx={x + 1.5} cy={y + 0.12} r={0.08} fill="#F4E7C8" />
    </g>
  );
}
function Tree({ x, y, s = 1.4 }: { x: number; y: number; s?: number }) {
  return <g><circle cx={x + s * 0.12} cy={y + s * 0.12} r={s / 2} fill="rgb(0 0 0 / .12)" /><circle cx={x} cy={y} r={s / 2} fill="#6E9F57" stroke="#4F7A42" strokeWidth={0.03} /><circle cx={x - s * 0.12} cy={y - s * 0.12} r={s * 0.28} fill="#8DBB70" /></g>;
}
function Lounger({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) {
  return <g transform={`rotate(${rot} ${x + 0.35} ${y + 0.95})`}>{r(x, y, 0.7, 1.9, '#E7E2D8', 0.08)}{r(x + 0.06, y + 0.06, 0.58, 0.5, '#F6F3ED', 0.08)}</g>;
}

/* ---------- arranjo por cômodo ---------- */
/** Canto de leitura: duas poltronas, mesa redonda, estante e plantas (salas grandes). */
function lounge(w: number, h: number): ReactNode {
  const cx = w / 2, cy = h / 2;
  return (
    <g>
      {w > 1.6 && <Shelf x={0.3} y={0.08} w={Math.min(2.4, w - 0.6)} />}
      {w > 2 && h > 2.4 && <g><Rug x={cx - 1.2} y={cy - 0.9} w={2.4} h={1.8} /><Armchair x={cx - 1.15} y={cy - 0.4} rot={90} /><Armchair x={cx + 0.35} y={cy - 0.4} rot={-90} /><circle cx={cx} cy={cy} r={0.3} fill={WOOD} stroke={LN} strokeWidth={SW} /></g>}
      {h > 3 && <Plant x={w - 0.45} y={h - 0.5} s={0.55} />}
      {h > 3 && <Plant x={0.45} y={h - 0.5} s={0.42} />}
    </g>
  );
}

function layout(use: RoomUse, w: number, h: number): ReactNode {
  const fits = (a: number, b: number) => w >= a && h >= b;
  switch (use) {
    case 'sala': {
      if (w >= 7.5) { const a = Math.min(w * 0.62, 6.2); return <g>{layout('sala', a, h)}<g transform={`translate(${a} 0)`}>{lounge(w - a, h)}</g></g>; }
      const sw = Math.min(2.8, w - 0.8), sx = (w - sw) / 2;
      const rw = Math.min(w - 0.6, sw + 0.4), rh = Math.min(h - 1.6, 2.2);
      return (
        <g>
          {rh > 0.8 && <Rug x={(w - rw) / 2} y={0.6} w={rw} h={rh} />}
          {sw > 1.2 && <Sofa x={sx} y={0.12} w={sw} />}
          {h > 2.6 && r(w / 2 - 0.55, 1.45, 1.1, 0.6, WOOD, 0.08)}
          {fits(3.6, 3.4) && <Armchair x={0.2} y={1.5} rot={90} />}
          {fits(3.6, 3.4) && <Armchair x={w - 1} y={1.5} rot={-90} />}
          {h > 3 && r(w / 2 - Math.min(1, w / 2 - 0.4), h - 0.45, Math.min(2, w - 0.8), 0.4, DARK, 0.02)}
          {fits(2.6, 2.6) && <Plant x={0.4} y={h - 0.45} />}
          {fits(2.6, 2.6) && <Plant x={w - 0.4} y={0.4} s={0.4} />}
        </g>
      );
    }
    case 'jantar': {
      const tw = Math.min(2.2, w - 1.4), th = Math.min(1, h - 1.4);
      return tw > 0.7 && th > 0.6 ? <DiningTable x={(w - tw) / 2} y={(h - th) / 2} w={tw} h={th} /> : null;
    }
    case 'salaJantar': {
      if (w >= h) { const a = w * 0.6; return <g>{layout('sala', a, h)}<g transform={`translate(${a} 0)`}>{layout('jantar', w - a, h)}</g></g>; }
      const a = h * 0.6; return <g>{layout('sala', w, a)}<g transform={`translate(0 ${a})`}>{layout('jantar', w, h - a)}</g></g>;
    }
    case 'suite': case 'quarto': {
      const bw = use === 'suite' || w >= 3.3 ? Math.min(1.8, w - 1.2) : w >= 2.6 ? 1.4 : Math.min(0.9, w - 0.4);
      const bl = Math.min(2, h - 0.4), bx = (w - bw) / 2;
      const ward = h - bl - 0.2 >= 1.4;
      return (
        <g>
          {bw > 0.6 && bl > 1.4 && <Rug x={bx - 0.4} y={0.9} w={bw + 0.8} h={Math.min(bl + 0.2, h - 1)} />}
          {bw > 0.6 && bl > 1.4 && <Bed x={bx} y={0.12} w={bw} l={bl} />}
          {bx >= 0.55 && <Nightstand x={bx - 0.5} y={0.1} />}
          {bx >= 0.55 && <Nightstand x={bx + bw + 0.05} y={0.1} />}
          {ward ? <Wardrobe x={0.15} y={h - 0.65} w={Math.min(2.6, w - 0.3)} /> : w - (bx + bw) >= 1.1 ? <Wardrobe x={w - 0.08} y={bl + 0.25 > h - 0.4 ? 0.1 : bl + 0.25} w={Math.min(1.8, h - bl - 0.4) > 0.9 ? Math.min(1.8, h - bl - 0.4) : 0} rot={90} /> : null}
          {fits(3, 3) && <Plant x={w - 0.35} y={h - (ward ? 0.95 : 0.4)} s={0.4} />}
          {use === 'suite' && fits(3.6, 3.8) && <Armchair x={0.25} y={h - (ward ? 1.75 : 1.1)} rot={45} />}
        </g>
      );
    }
    case 'cozinha': {
      const left = h > 2.4;
      return (
        <g>
          {r(0.05, 0.05, 0.72, 0.68, '#D6DCE1', 0.04)}
          <Counter x={0.8} y={0.05} w={Math.max(0.6, w - 0.85)} sink={Math.max(0, (w - 0.85) * 0.25)} cook={w - 0.85 > 1.8 ? (w - 0.85) * 0.62 : undefined} />
          {left && <Counter x={0.05} y={0.78} w={0.62} d={Math.max(0.6, Math.min(h - 1.2, 2.4))} />}
          {fits(3.2, 3.2) && <g>{r(w / 2 - 0.9 + 0.3, h * 0.55, 1.8, 0.9, '#F1EEE9', 0.03)}<Stool x={w / 2 - 0.3} y={h * 0.55 + 1.15} /><Stool x={w / 2 + 0.3} y={h * 0.55 + 1.15} /><Stool x={w / 2 + 0.9} y={h * 0.55 + 1.15} /></g>}
        </g>
      );
    }
    case 'banho': {
      const tub = fits(2.2, 2.2);
      return (
        <g>
          <Vanity x={0.1} y={0.08} w={Math.min(1.2, w * 0.45)} />
          {w > 1.3 && <Toilet x={w - 0.55} y={0.08} />}
          {tub ? <Tub x={0.1} y={h - 0.85} w={Math.min(1.8, w - 1.2)} /> : null}
          {h > 1.6 && <Shower x={w - (tub ? 1.0 : Math.min(0.9, w - 0.2) + 0.08)} y={h - Math.min(0.9, w - 0.2) - 0.08} s={tub ? 0.92 : Math.min(0.9, w - 0.2)} />}
        </g>
      );
    }
    case 'servico': return <g><Washer x={0.1} y={0.08} />{w > 1.4 && <Washer x={0.75} y={0.08} />}{w > 2.1 && r(1.4, 0.08, Math.min(0.6, w - 1.5), 0.55, STONE, 0.04)}{h > 1.6 && r(0.08, h - 0.5, Math.min(1.6, w - 0.2), 0.4, WOOD2, 0.02)}</g>;
    case 'escritorio': {
      const dw = Math.min(1.6, w - 0.8);
      return <g>{dw > 0.8 && <Desk x={(w - dw) / 2} y={0.1} w={dw} />}{h > 2 && <Shelf x={0.08} y={h - 0.42} w={Math.min(2.4, w - 0.2)} />}{fits(2.4, 2.4) && <Armchair x={w - 1} y={h - 1.4} rot={-135} />}{fits(2, 2.2) && <Plant x={0.4} y={0.45} s={0.45} />}</g>;
    }
    case 'closet': return <g><Wardrobe x={0.05} y={0.05} w={Math.max(0.5, w - 0.1)} d={0.55} />{h > 1.6 && <Wardrobe x={0.05} y={h - 0.6} w={Math.max(0.5, w - 0.1)} d={0.55} />}{fits(1.8, 2.6) && r(w / 2 - 0.4, h / 2 - 0.3, 0.8, 0.6, WOOD2, 0.06)}</g>;
    case 'garagem': {
      const vert = h >= w;
      if (vert ? fits(2.2, 4.8) : fits(4.8, 2.2)) return <Car x={vert ? w / 2 - 0.9 : w / 2 - 0.9} y={vert ? h / 2 - 2.2 : h / 2 - 2.2} rot={vert ? 0 : 90} />;
      return null;
    }
    case 'jardim': {
      const out: ReactNode[] = []; let k = 0;
      for (let x = 1; x < w - 0.6; x += 2.6) for (const y of h > 2.6 ? [0.9, h - 0.9] : [h / 2]) out.push(<Tree key={k++} x={x + ((k * 37) % 7) * 0.08} y={y} s={1.1 + ((k * 13) % 5) * 0.1} />);
      return <g>{out}</g>;
    }
    case 'varanda': {
      return <g>{fits(1.6, 2) && <Lounger x={0.2} y={0.15} />}{fits(2.6, 2) && <Lounger x={1.05} y={0.15} />}{fits(3.4, 1.4) && <circle cx={w - 1} cy={h / 2} r={0.32} fill={WOOD} stroke={LN} strokeWidth={SW} />}<Plant x={w - 0.4} y={0.4} s={0.45} />{w > 2.4 && <Plant x={w - 0.4} y={h - 0.4} s={0.4} />}</g>;
    }
    case 'hall': return <g>{w > 1.6 && h > 1.2 && r(0.08, 0.08, Math.min(1.2, w - 0.4), 0.35, WOOD2, 0.03)}{w > 1.2 && h > 1.2 && <Plant x={w - 0.35} y={h - 0.35} s={0.4} />}</g>;
  }
}

/** Camada de móveis por cima do piso do cômodo (não captura cliques). */
export const RoomFurniture = memo(function RoomFurniture({ name, w, h, use }: { name: string; w: number; h: number; use?: RoomUse }) {
  const u = use ?? roomUse(name);
  if (!u || w < 0.8 || h < 0.8) return null;
  return (
    <svg className="room-furn" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      {layout(u, w, h)}
    </svg>
  );
});

/** Um móvel do projeto de casa visto de cima, centrado em (0, 0), com as costas para cima. */
export const MovelPlanta = memo(function MovelPlanta({ tipo, w, d }: { tipo: string; w: number; d: number }) {
  const x = -w / 2, y = -d / 2;
  switch (tipo) {
    case 'cama': case 'solteiro': return <Bed x={x} y={y} w={w} l={d} />;
    case 'sofa': return <Sofa x={x} y={y} w={w} d={d} />;
    case 'tv': return <g>{r(x, y, w, d, WOOD2, 0.02)}{r(x + w * 0.15, y + d * 0.3, w * 0.7, 0.07, DARK, 0.02)}</g>;
    case 'mesa': return <DiningTable x={x} y={y} w={w} h={d} />;
    case 'armario': return <Wardrobe x={x} y={y} w={w} d={d} />;
    case 'geladeira': return <g>{r(x, y, w, d, STEEL, 0.04)}<path d={`M${x + 0.06} ${y + d - 0.06}H${x + w - 0.06}`} stroke={DARK} strokeWidth={0.03} /></g>;
    case 'fogao': return <g>{r(x, y, w, d, DARK, 0.03)}{[[0.27, 0.3], [0.73, 0.3], [0.27, 0.72], [0.73, 0.72]].map(([a, b], i) => <circle key={i} cx={x + w * a} cy={y + d * b} r={Math.min(w, d) * 0.14} fill="none" stroke="#BDBDBD" strokeWidth={0.02} />)}</g>;
    case 'pia': return w > 1 ? <Counter x={x} y={y} w={w} d={d} sink={w / 2 - 0.38} /> : <g>{r(x, y, w, d, STONE, 0.02)}<ellipse cx={0} cy={y + d * 0.52} rx={Math.min(0.24, w / 3)} ry={Math.min(0.16, d / 3)} fill={WHITE} stroke={LN} strokeWidth={SW} /></g>;
    case 'vaso': return <g>{r(x, y, w, d * 0.28, WHITE, 0.04)}<ellipse cx={0} cy={y + d * 0.64} rx={w * 0.45} ry={d * 0.36} fill={WHITE} stroke={LN} strokeWidth={SW} /></g>;
    case 'chuveiro': return <g transform={`scale(${w / 0.9} ${d / 0.9})`}><Shower x={-0.45} y={-0.45} /></g>;
    case 'carro': return <g transform={`scale(${w / 1.8} ${d / 4.4})`}><Car x={-0.9} y={-2.2} rot={180} /></g>;
    case 'piscina': return <g>{r(x, y, w, d, '#E9E4D8', 0.1)}{r(x + 0.2, y + 0.2, w - 0.4, d - 0.4, '#8CCDE0', 0.08)}</g>;
    case 'arvore': return <Tree x={0} y={0} s={Math.min(w, d)} />;
    default: return r(x, y, w, d, FAB);
  }
});
