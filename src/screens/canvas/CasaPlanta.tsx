/**
 * Planta baixa de um pavimento, em metros, a partir das peças. O mesmo desenho serve ao estúdio, ao card do
 * quadro e às miniaturas dos modelos. `k` é quantos pixels vale 1 metro: linhas e letras não mudam com o zoom.
 */
import { memo, type ReactNode } from 'react';
import {
  alturaDaEscada, ambientes, caixaDaEscada, caixaGirada, centroAbertura, comBeiral, compDe, contornoAcima, contornos, dentroDe, escadaMedidas, espDe, limites, USOS,
  type Abertura, type Casa, type Escada, type Parede, type Pt, type Telhado,
} from '../../data/casa';
import { linhasDe } from '../../data/casaCusto';
import { MovelPlanta } from './furnish';

export const pts = (ps: Pt[]) => ps.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).join(' ');
export const m2 = (v: number, d = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d });
export const metros = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uni = (a: Pt, b: Pt): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const grau = (p: { a: Pt; b: Pt }) => (Math.atan2(p.b[1] - p.a[1], p.b[0] - p.a[0]) * 180) / Math.PI;

/** Folha e arco da porta, ou caixilho da janela. Fica deitado: x ao longo da parede, y atravessando. */
export function SimboloAbertura({ o, esp }: { o: Abertura; esp: number }) {
  const w = o.w, e = Math.max(esp, 0.08), s = o.inv ? -1 : 1, l = o.lado ? -1 : 1;
  return (
    <g className="cp-ab">
      <rect className="cp-vao" x={-w / 2} y={-e / 2 - 0.004} width={w} height={e + 0.008} />
      <path className="cp-fio" d={`M${-w / 2} ${-e / 2}V${e / 2}M${w / 2} ${-e / 2}V${e / 2}`} />
      {o.tipo === 'janela' ? <path className="cp-jan" d={`M${-w / 2} ${-e / 2}H${w / 2}M${-w / 2} 0H${w / 2}M${-w / 2} ${e / 2}H${w / 2}`} />
        : o.modelo === 'vao' ? <path className="cp-tra" d={`M${-w / 2} 0H${w / 2}`} />
          : o.modelo === 'correr' ? <path className="cp-jan" d={`M${-w / 2} ${-e / 6}H${0.05}M${-0.05} ${e / 6}H${w / 2}`} />
            : o.modelo === 'portao' ? <path className="cp-tra" d={`M${-w / 2} 0H${w / 2}M${-w / 2} ${l * (e / 2)}V${l * (e / 2 + 0.5)}H${w / 2}V${l * (e / 2)}`} />
              : <><path className="cp-folha" d={`M${(-s * w) / 2} 0V${l * w}`} /><path className="cp-arco" d={`M${(-s * w) / 2} ${l * w}A${w} ${w} 0 0 ${s * l > 0 ? 0 : 1} ${(s * w) / 2} 0`} /></>}
    </g>
  );
}

export function EscadaPlanta({ e, H }: { e: Escada; H: number }) {
  const m = escadaMedidas(e, H), y1 = m.comp / 2, y0 = -m.comp / 2, L = m.larg / 2, d: string[] = [];
  if (e.tipo === 'reta') for (let i = 1; i < m.degraus - 1; i++) d.push(`M${-L} ${y1 - i * m.piso}H${L}`);
  else { for (let i = 0; i <= m.lance; i++) d.push(`M${-L} ${y1 - i * m.piso}H${-0.05}${i <= m.volta ? `M0.05 ${y1 - i * m.piso}H${L}` : ''}`); d.push(`M-0.05 ${y1}V${y0 + e.w}H0.05V${y1}`); }
  const seta = e.tipo === 'reta' ? `M0 ${y1 - 0.12}V${y0 + 0.2}m-0.12 0.18l0.12 -0.18l0.12 0.18` : `M${-(e.w + 0.1) / 2} ${y1 - 0.12}V${y0 + e.w / 2}H${(e.w + 0.1) / 2}V${y1 - 0.2}m-0.12 -0.18l0.12 0.18l0.12 -0.18`;
  return <g transform={`translate(${e.p[0]} ${e.p[1]}) rotate(${e.rot})`}><rect className="cp-esc" x={-L} y={y0} width={L * 2} height={m.comp} /><path className="cp-deg" d={d.join('')} /><path className="cp-seta" d={seta} /></g>;
}

/** Linhas do telhado: a cumeeira e os espigões que ficam à vista, como no 3D e na conta. Em uma água, a seta mostra para onde a chuva corre. */
function linhasDoTelhado(t: Telhado, todos: Telhado[], acima: Pt[][], r: { x: number; y: number; w: number; d: number }): string {
  if (t.tipo === 'uma') { const c: Pt = [t.x + t.w / 2, t.y + t.d / 2], s = Math.min(0.6, (t.eixo === 'x' ? t.d : t.w) / 4); return t.eixo === 'x' ? `M${c[0]} ${c[1] - s}V${c[1] + s}m-0.14 -0.2l0.14 0.2l0.14 -0.2` : `M${c[0] - s} ${c[1]}H${c[0] + s}m-0.2 -0.14l0.2 0.14l-0.2 0.14`; }
  const no = ([x, y]: Pt): Pt => [Math.max(r.x, Math.min(r.x + r.w, x)), Math.max(r.y, Math.min(r.y + r.d, y))];
  return linhasDe(t, todos, acima).capas.flatMap(({ a, b, trechos }) => { const p = no(a), q = no(b), em = (f: number) => `${(p[0] + (q[0] - p[0]) * f).toFixed(3)} ${(p[1] + (q[1] - p[1]) * f).toFixed(3)}`; return trechos.filter(([i, j]) => (j - i) * Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05).map(([i, j]) => `M${em(i)}L${em(j)}`); }).join('');
}

/** Cota: linha com tracinhos e o número em cima. */
export function Cota({ a, b, k, fora = 0, className = '' }: { a: Pt; b: Pt; k: number; fora?: number; className?: string }) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L * k < 26) return null;
  let g = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, inv = 1;
  if (g > 91 || g < -89) { g += 180; inv = -1; }
  const y = fora * inv, t = 5 / k;
  return (
    <g className={`cp-cota ${className}`} transform={`translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${g})`}>
      <path d={`M${-L / 2} ${y}H${L / 2}M${-L / 2} ${y - t}V${y + t}M${L / 2} ${y - t}V${y + t}`} />
      <text y={y - 5 / k} fontSize={11 / k} textAnchor="middle">{metros(L)}</text>
    </g>
  );
}

export type Mostra = { moveis?: boolean; /** 'cabe': no cartão pequeno, o nome só entra onde cabe inteiro */ nomes?: boolean | 'cabe'; cotas?: boolean; estrutura?: boolean; telhado?: boolean; abaixo?: boolean };
export const DesenhoPlanta = memo(function DesenhoPlanta({ casa, ni, k, mostra, sel, custo }: {
  casa: Casa; ni: number; k: number; mostra: Mostra; sel?: string | null; /** mapa de calor: quanto cada peça pesa, de 0 a 1 */ custo?: Map<string, number>;
}) {
  const n = casa.niveis[ni], cont = contornos(n.paredes), amb = ambientes(n), baixo = ni > 0 ? casa.niveis[ni - 1] : null, por = new Map(n.paredes.map((p) => [p.id, p]));
  const on = (id: string) => (sel === id ? ' on' : ''), calor = (id: string) => (custo ? { '--cp-calor': `${Math.round((custo.get(id) ?? 0) * 100)}%` } as React.CSSProperties : undefined);
  const ab = n.aberturas.flatMap((o) => { const p = por.get(o.parede); return p ? [{ o, p, c: centroAbertura(p, o) }] : []; });
  const ocupado = !mostra.moveis || !mostra.nomes ? [] : [...n.moveis.map((m) => caixaGirada(m.p, m.w, m.d, m.rot)), ...n.escadas.map((e) => caixaDaEscada(e, alturaDaEscada(casa, ni)))].map((q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const; });
  const cotas: ReactNode[] = [];
  if (mostra.cotas && n.paredes.length) {
    const b = limites({ paredes: n.paredes, telhados: [], moveis: [], pilares: [], escadas: [] }), f = 26 / k;
    cotas.push(<Cota key="cw" a={[b.x0, b.y0]} b={[b.x1, b.y0]} k={k} fora={-f - 0.1} className="ext" />, <Cota key="ch" a={[b.x0, b.y1]} b={[b.x0, b.y0]} k={k} fora={-f - 0.1} className="ext" />);
  }
  return (
    <g className={`cp${custo ? ' calor' : ''}`} style={{ '--k': k } as React.CSSProperties}>
      {casa.lote && <rect className="cp-lote" x={casa.lote.x} y={casa.lote.y} width={casa.lote.w} height={casa.lote.d} />}
      {mostra.abaixo && baixo && <g className="cp-baixo">{baixo.paredes.map((p) => { const c = contornos(baixo.paredes).get(p.id); return c && <polygon key={p.id} points={pts(c)} />; })}</g>}
      {amb.map(({ c, f }) => <path key={c.id} data-peca={c.id} className={`cp-amb${on(c.id)}`} style={{ '--cor': USOS[c.uso].cor, ...calor(c.id) } as React.CSSProperties} fillRule="evenodd" d={[f.poly, ...f.furos].map((q) => 'M' + q.map((p) => p.map((v) => v.toFixed(3)).join(' ')).join('L') + 'Z').join('')} />)}
      {/* Faixa invisível em volta da borda do telhado, que é fina e tracejada. Fica embaixo de móvel e parede: quem está na borda continua fácil de pegar. */}
      {n.telhados.filter((t) => mostra.telhado || t.id === sel).map((t) => { const r = t.tipo === 'laje' ? t : comBeiral(t, contornoAcima(casa, ni)); return <rect key={'b' + t.id} data-peca={t.id} className="cp-tel-borda" x={r.x} y={r.y} width={r.w} height={r.d} />; })}
      {baixo?.escadas.map((e) => { const q = caixaDaEscada(e, alturaDaEscada(casa, ni - 1)); return <g key={'v' + e.id} className="cp-furo"><polygon points={pts(q)} /><path d={`M${q[0].join(' ')}L${q[2].join(' ')}M${q[1].join(' ')}L${q[3].join(' ')}`} /></g>; })}
      {mostra.moveis && n.moveis.map((m) => <g key={m.id} data-peca={m.id} className={`cp-mov${on(m.id)}`} transform={`translate(${m.p[0]} ${m.p[1]}) rotate(${m.rot})`}><rect className="cp-pega" x={-m.w / 2} y={-m.d / 2} width={m.w} height={m.d} /><MovelPlanta tipo={m.tipo} w={m.w} d={m.d} /></g>)}
      {n.escadas.map((e) => <g key={e.id} data-peca={e.id} className={`cp-escg${on(e.id)}`}><EscadaPlanta e={e} H={alturaDaEscada(casa, ni)} /></g>)}
      {n.paredes.map((p) => <ParedePlanta key={p.id} p={p} poly={cont.get(p.id)} on={on(p.id)} calor={calor(p.id)} />)}
      {ab.map(({ o, p, c }) => <g key={o.id} data-peca={o.id} className={`cp-abg${on(o.id)}`} style={calor(o.id)} transform={`translate(${c[0]} ${c[1]}) rotate(${grau(p)})`}><rect className="cp-pega" x={-o.w / 2} y={-0.2} width={o.w} height={0.4} /><SimboloAbertura o={o} esp={espDe(p)} /></g>)}
      {mostra.estrutura && n.vigas.map((v) => <line key={v.id} data-peca={v.id} className={`cp-viga${on(v.id)}`} x1={v.a[0]} y1={v.a[1]} x2={v.b[0]} y2={v.b[1]} />)}
      {n.pilares.filter((p) => mostra.estrutura || !p.auto || sel === p.id).map((p) => <rect key={p.id} data-peca={p.id} className={`cp-pilar${on(p.id)}`} x={p.p[0] - p.w / 2} y={p.p[1] - p.d / 2} width={p.w} height={p.d} />)}
      {(mostra.telhado || n.telhados.some((t) => t.id === sel)) && n.telhados.filter((t) => mostra.telhado || t.id === sel).map((t) => {
        const acima = contornoAcima(casa, ni), r = t.tipo === 'laje' ? t : comBeiral(t, acima);
        return (
          <g key={t.id} data-peca={t.id} className={`cp-tel${on(t.id)}`}>
            <rect x={r.x} y={r.y} width={r.w} height={r.d} />
            {t.tipo !== 'laje' && <path d={linhasDoTelhado(t, n.telhados, acima, r)} />}
          </g>
        );
      })}
      {mostra.nomes && amb.map(({ c, f }) => {
        const xs = f.poly.map((p) => p[0]), larg = (Math.max(...xs) - Math.min(...xs)) * k; let fs = Math.max(8, Math.min(13, larg / Math.max(6, c.nome.length) / 0.6)), soNome = false;
        if (mostra.nomes === 'cabe') {
          // A casa inteira num cartão: um nome maior que o cômodo cairia por cima do vizinho. Primeiro a letra encolhe, depois sai a área, por fim o nome.
          const ys = f.poly.map((p) => p[1]), alt = (Math.max(...ys) - Math.min(...ys)) * k, no = (linhas: number) => Math.min(11, (larg - 4) / (c.nome.length * 0.56), (alt - 2) / (linhas === 2 ? 2.3 : 1.15));
          fs = no(2); if (fs < 7) { fs = no(1); soNome = true; if (fs < 6.5) return null; }
        } else if (larg < 34) return null;
        const q = mostra.moveis ? lugarDoNome(f.poly, f.c, (Math.max(c.nome.length * 0.56, 4.5) * fs) / k, (fs * 2.3) / k, sel === c.id ? [...ocupado, alca(f.poly, k)] : ocupado) : f.c;
        return <g key={'t' + c.id} className="cp-nome" transform={`translate(${q[0]} ${q[1]})`}><text fontSize={fs / k} y={(soNome ? fs * 0.35 : -1) / k} textAnchor="middle">{c.nome}</text>{!soNome && <text className="a" fontSize={(mostra.nomes === 'cabe' ? Math.min(fs, Math.max(6.5, fs - 2)) : Math.max(8, fs - 2)) / k} y={(fs + 1) / k} textAnchor="middle">{m2(f.area)} m²</text>}</g>;
      })}
      {cotas}
    </g>
  );
});
/** Canto do cômodo onde mora a alça de levar: o de cima, à esquerda. */
export const cantoDaAlca = (poly: Pt[]) => poly.reduce((m, p) => (p[0] + p[1] < m[0] + m[1] ? p : m));
const alca = (poly: Pt[], k: number) => { const [x, y] = cantoDaAlca(poly); return [x, y, x + 38 / k, y + 38 / k] as const; };
/** Onde escrever o nome do cômodo: o ponto livre de móveis mais perto do meio. Sem lugar livre, o que cobre menos. */
function lugarDoNome(poly: Pt[], meio: Pt, w: number, h: number, ocupado: (readonly [number, number, number, number])[]): Pt {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), N = 12;
  const nota = (p: Pt) => {
    let s = Math.hypot(p[0] - meio[0], p[1] - meio[1]) * 0.02;
    for (const [a, b, c, d] of ocupado) s += Math.max(0, Math.min(p[0] + w / 2, c) - Math.max(p[0] - w / 2, a)) * Math.max(0, Math.min(p[1] + h / 2, d) - Math.max(p[1] - h / 2, b));
    return s;
  };
  let bom = meio, melhor = nota(meio);
  if (melhor > 0) for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) {
    const p: Pt = [x0 + ((x1 - x0) * i) / N, y0 + ((y1 - y0) * j) / N];
    if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => dentroDe([p[0] + (a * w) / 2, p[1] + (b * h) / 2], poly))) continue;
    const s = nota(p);
    if (s < melhor) { melhor = s; bom = p; }
  }
  return bom;
}
function ParedePlanta({ p, poly, on, calor }: { p: Parede; poly?: Pt[]; on: string; calor?: React.CSSProperties }) {
  const u = uni(p.a, p.b), L = compDe(p), n: Pt = [-u[1] * 0.12, u[0] * 0.12];
  return (
    <g data-peca={p.id} className={`cp-par ${p.tipo}${on}`} style={calor}>
      <polygon className="cp-pega" points={pts([[p.a[0] + n[0], p.a[1] + n[1]], [p.b[0] + n[0], p.b[1] + n[1]], [p.b[0] - n[0], p.b[1] - n[1]], [p.a[0] - n[0], p.a[1] - n[1]]])} />
      {poly && L > 0 ? <polygon className="c" style={p.cor ? { stroke: p.cor } : undefined} points={pts(poly)} /> : <line className="c" x1={p.a[0]} y1={p.a[1]} x2={p.b[0]} y2={p.b[1]} />}
    </g>
  );
}

/** Emblema do projeto de casa, no traço da marca: linhas finas e o ponto coral, que cai no lugar da maçaneta. */
export function EmblemaCasa({ tam = 96 }: { tam?: number }) {
  return (
    <svg className="cs-emb" viewBox="0 0 160 160" width={tam} height={tam} aria-hidden>
      {['M14 136H146', 'M32 136V72L80 32L128 72V136', 'M62 136V94H98V136'].map((d, i) => <path key={d} d={d} pathLength={1} style={{ animationDelay: `${i * 140}ms` }} />)}
      <circle cx={88} cy={117} r={7} />
    </svg>
  );
}
/** Miniatura que se ajusta sozinha ao espaço (card, modelos prontos). */
export const PlantaMini = memo(function PlantaMini({ casa, ni = 0, w, h, nomes = true, moveis = true }: { casa: Casa; ni?: number; w: number; h: number; nomes?: boolean; moveis?: boolean }) {
  const b = limites({ ...casa.niveis[ni], telhados: [] }), f = 12, k = Math.min((w - f * 2) / Math.max(1, b.x1 - b.x0), (h - f * 2) / Math.max(1, b.y1 - b.y0));
  return (
    <svg className="cp-mini" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <g transform={`translate(${w / 2 - ((b.x0 + b.x1) / 2) * k} ${h / 2 - ((b.y0 + b.y1) / 2) * k}) scale(${k})`}><DesenhoPlanta casa={casa} ni={ni} k={k} mostra={{ moveis, nomes: nomes && 'cabe' }} /></g>
    </svg>
  );
});
