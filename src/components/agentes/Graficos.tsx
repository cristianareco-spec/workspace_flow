/**
 * Gráficos do Trama (inspirados no visual do EvilCharts, MIT, recriados em SVG próprio, sem Recharts):
 * área com gradiente, linhas brilhantes, barras (com listras opcionais), rosca e radial.
 * Todos com dica ao passar o mouse (ou foco pelo teclado), legenda e animação de entrada, que fica parada
 * com "reduzir movimento" ligado no sistema. Contas puras em src/data/graficos.ts.
 *
 * Cores: passe qualquer cor CSS, de preferência token (var(--c-azul-ln), var(--accent)). Funciona no tema
 * claro e no escuro porque o texto, a grade e o fundo da dica vêm dos tokens.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { PALETA, barras as posBarras, caminhoArco, caminhoArea, caminhoLinha, escala, fatias, fracao, maisPerto, marcas, numeroCurto, pontosDaSerie, rotulosVisiveis } from '../../data/graficos';
import type { WidgetData } from '../../data/types';

const corDe = (i: number, c?: string) => c || PALETA[i % PALETA.length];
const limpaId = (s: string) => 'gf' + s.replace(/[^a-zA-Z0-9_-]/g, '');
const EASE = [0.22, 1, 0.36, 1] as const;

/** Largura do contêiner (o gráfico se ajusta ao card). */
function useLargura<T extends HTMLElement>(inicial = 300) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(inicial);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const medir = () => { const x = el.clientWidth; if (x > 0) setW(x); }; // o tamanho do card, sem o zoom do quadro
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(medir); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export type ItemLegenda = { nome: string; cor: string; valor?: string; oculto?: boolean };
/** Legenda: bolinha, nome e (opcional) valor. Com `alternar`, cada item liga e desliga a série. */
export function Legenda({ itens, alternar, vertical }: { itens: ItemLegenda[]; alternar?: (i: number) => void; vertical?: boolean }) {
  return (
    <ul className={`gf-leg${vertical ? ' v' : ''}`}>
      {itens.map((it, i) => (
        <li key={i} className={it.oculto ? 'off' : ''}>
          {alternar ? (
            <button type="button" className="nodrag" aria-pressed={!it.oculto} onClick={() => alternar(i)} title={it.oculto ? 'Mostrar' : 'Esconder'}>
              <i style={{ background: it.cor }} /><span className="ell">{it.nome}</span>{it.valor && <b>{it.valor}</b>}
            </button>
          ) : (<><i style={{ background: it.cor }} /><span className="ell">{it.nome}</span>{it.valor && <b>{it.valor}</b>}</>)}
        </li>
      ))}
    </ul>
  );
}

/** Dica do gráfico: título e uma linha por série. Posição em px dentro do gráfico. */
function Dica({ x, y, largura, titulo, linhas }: { x: number; y: number; largura: number; titulo?: string; linhas: { nome: string; valor: string; cor: string }[] }) {
  const esquerda = x > largura * 0.6;
  return (
    <div className="gf-dica" role="status" style={{ left: x, top: y, transform: `translate(${esquerda ? 'calc(-100% - 10px)' : '10px'}, -50%)` }}>
      {titulo && <b className="gf-dica-t">{titulo}</b>}
      {linhas.map((l, i) => <span key={i} className="gf-dica-l"><i style={{ background: l.cor }} /><span>{l.nome}</span><em>{l.valor}</em></span>)}
    </div>
  );
}

const fmtV = (v: number, unidade?: string) => `${numeroCurto(v)}${unidade ? ` ${unidade}` : ''}`;

export type Serie = { nome: string; valores: number[]; cor?: string };
type PropsCartesiano = {
  series: Serie[]; rotulos?: string[]; altura?: number; unidade?: string;
  /** Mostra os números do eixo y. */ eixo?: boolean; /** Linhas da grade. */ grade?: boolean; legenda?: boolean;
  /** Sem eixo, sem grade e sem rótulos (sparkline). */ compacto?: boolean; suave?: boolean; zero?: boolean; titulo?: string;
};

/** Área com gradiente (`area`) ou linhas brilhantes (`brilho`). */
function Cartesiano({ series, rotulos, altura = 160, unidade, eixo = true, grade = true, legenda, compacto, suave = true, zero = true, titulo, area, brilho }: PropsCartesiano & { area: boolean; brilho: boolean }) {
  const [ref, W] = useLargura<HTMLDivElement>();
  const uid = limpaId(useId());
  const reduzir = useReducedMotion();
  const [ocultas, setOcultas] = useState<number[]>([]);
  const [foco, setFoco] = useState(-1);
  const vis = series.map((s, i) => ({ ...s, i, cor: corDe(i, s.cor) })).filter((s) => !ocultas.includes(s.i) && s.valores.length);
  const todos = vis.flatMap((s) => s.valores).filter(Number.isFinite);
  const tk = marcas(todos.length ? Math.min(...todos) : 0, todos.length ? Math.max(...todos) : 1, compacto ? 2 : 4, zero && area);
  const n = Math.max(0, ...series.map((s) => s.valores.length));
  const mostraRot = !compacto && !!rotulos?.length;
  const padL = !compacto && eixo ? Math.min(46, 10 + Math.max(...tk.map((t) => numeroCurto(t).length)) * 6.2) : 2;
  const padR = compacto ? 2 : 8, padT = compacto ? 3 : 8, padB = mostraRot ? 20 : compacto ? 3 : 6;
  const cw = Math.max(10, W - padL - padR), ch = Math.max(10, altura - padT - padB);
  const y = escala(tk[0], tk[tk.length - 1], ch, 0);
  const base = y(Math.max(tk[0], Math.min(0, tk[tk.length - 1])));
  const pts = vis.map((s) => pontosDaSerie(s.valores, cw, y));
  const xs = pontosDaSerie(Array.from({ length: n }, () => 0), cw, () => 0);
  const mover = (cx: number) => setFoco(maisPerto(xs, cx - padL));
  const tecla = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); setFoco((f) => Math.max(0, Math.min(n - 1, (f < 0 ? 0 : f) + (e.key === 'ArrowRight' ? 1 : -1)))); }
    if (e.key === 'Escape') setFoco(-1);
  };
  const rotIdx = mostraRot ? rotulosVisiveis(n, Math.max(2, Math.floor(cw / 46))) : [];
  const resumo = titulo ?? (vis.length ? `${vis.map((s) => `${s.nome}: ${s.valores.map((v) => fmtV(v, unidade)).join(', ')}`).join('; ')}` : 'Sem dados');
  return (
    <div className={`gf gf-cart${compacto ? ' compacto' : ''}`} ref={ref}>
      <div className="gf-area nodrag" style={{ height: altura }} tabIndex={compacto ? -1 : 0} role="img" aria-label={resumo}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mover(((e.clientX - r.left) * e.currentTarget.clientWidth) / (r.width || 1)); }} onPointerLeave={() => setFoco(-1)} onKeyDown={tecla} onBlur={() => setFoco(-1)}>
        <svg width={W} height={altura} viewBox={`0 0 ${W} ${altura}`} aria-hidden="true">
          <defs>
            {vis.map((s) => (
              <linearGradient key={s.i} id={`${uid}-g${s.i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: s.cor, stopOpacity: brilho ? 0.22 : 0.42 }} />
                <stop offset="0.7" style={{ stopColor: s.cor, stopOpacity: brilho ? 0.04 : 0.1 }} />
                <stop offset="1" style={{ stopColor: s.cor, stopOpacity: 0 }} />
              </linearGradient>
            ))}
            <filter id={`${uid}-brilho`} x="-10%" y="-40%" width="120%" height="180%">
              <feGaussianBlur stdDeviation={brilho ? 3.2 : 2} result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <clipPath id={`${uid}-clip`}><motion.rect x={0} y={-10} height={ch + 20} initial={{ width: reduzir ? cw + 10 : 0 }} animate={{ width: cw + 10 }} transition={{ duration: reduzir ? 0 : 0.9, ease: EASE }} /></clipPath>
          </defs>
          <g transform={`translate(${padL} ${padT})`}>
            {grade && !compacto && tk.map((t) => <line key={t} className="gf-grade" x1={0} x2={cw} y1={y(t)} y2={y(t)} />)}
            {eixo && !compacto && tk.map((t) => <text key={t} className="gf-eixo" x={-6} y={y(t)} textAnchor="end" dominantBaseline="middle">{numeroCurto(t)}</text>)}
            <g clipPath={`url(#${uid}-clip)`}>
              {vis.map((s, k) => (
                <g key={s.i}>
                  {(area || brilho) && pts[k].length > 1 && <path d={caminhoArea(pts[k], base, suave)} fill={`url(#${uid}-g${s.i})`} />}
                  <path className={`gf-linha${brilho ? ' brilha' : ''}`} d={caminhoLinha(pts[k], suave)} style={{ stroke: s.cor }} filter={`url(#${uid}-brilho)`} />
                </g>
              ))}
            </g>
            {foco >= 0 && xs[foco] && (
              <g className="gf-mira">
                <line x1={xs[foco].x} x2={xs[foco].x} y1={0} y2={ch} />
                {vis.map((s, k) => pts[k][foco] && <circle key={s.i} cx={pts[k][foco].x} cy={pts[k][foco].y} r={4} style={{ stroke: s.cor }} />)}
              </g>
            )}
            {mostraRot && rotIdx.map((i) => xs[i] && <text key={i} className="gf-eixo" x={xs[i].x} y={ch + 14} textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}>{rotulos![i] ?? ''}</text>)}
          </g>
        </svg>
        {foco >= 0 && xs[foco] && !compacto && (
          <Dica x={padL + xs[foco].x} y={padT + Math.min(...vis.map((_s, k) => pts[k][foco]?.y ?? ch))} largura={W} titulo={rotulos?.[foco]}
            linhas={vis.filter((s) => s.valores[foco] != null).map((s) => ({ nome: s.nome, valor: fmtV(s.valores[foco], unidade), cor: s.cor }))} />
        )}
      </div>
      {legenda && series.length > 1 && <Legenda itens={series.map((s, i) => ({ nome: s.nome, cor: corDe(i, s.cor), oculto: ocultas.includes(i) }))} alternar={(i) => setOcultas((o) => (o.includes(i) ? o.filter((x) => x !== i) : o.length + 1 < series.length ? [...o, i] : o))} />}
    </div>
  );
}

/** Área com gradiente. */
export function GraficoArea(p: PropsCartesiano) { return <Cartesiano {...p} area brilho={false} />; }
/** Linhas brilhantes (com um véu de gradiente bem leve embaixo). */
export function GraficoLinhas(p: PropsCartesiano) { return <Cartesiano {...p} area={false} brilho />; }

/** Barras verticais, com gradiente ou listras (`listrado`). */
export function GraficoBarras({ valores, rotulos, cor = 'var(--accent)', cores, listrado, unidade, altura = 160, mostrarValores = true, eixo = false, titulo }: {
  valores: number[]; rotulos?: string[]; cor?: string; /** cor por barra */ cores?: string[]; listrado?: boolean; unidade?: string; altura?: number; mostrarValores?: boolean; eixo?: boolean; titulo?: string;
}) {
  const [ref, W] = useLargura<HTMLDivElement>();
  const uid = limpaId(useId());
  const reduzir = useReducedMotion();
  const [foco, setFoco] = useState(-1);
  const tk = marcas(Math.min(0, ...valores), Math.max(0, ...valores), 4, true);
  const padL = eixo ? 34 : 2, padT = mostrarValores ? 16 : 6, padB = rotulos?.length ? 20 : 4;
  const cw = Math.max(10, W - padL - 4), ch = Math.max(10, altura - padT - padB);
  const y = escala(tk[0], tk[tk.length - 1], ch, 0);
  const y0 = y(0);
  const pos = posBarras(valores.length, cw, valores.length > 12 ? 0.18 : 0.3);
  const rotIdx = rotulos?.length ? rotulosVisiveis(valores.length, Math.max(2, Math.floor(cw / 40))) : [];
  const cBar = (i: number) => cores?.[i] ?? cor;
  return (
    <div className="gf gf-barras" ref={ref}>
      <div className="gf-area nodrag" style={{ height: altura }} tabIndex={0} role="img" aria-label={titulo ?? valores.map((v, i) => `${rotulos?.[i] ?? i + 1}: ${fmtV(v, unidade)}`).join(', ')}
        onPointerLeave={() => setFoco(-1)} onBlur={() => setFoco(-1)}
        onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); setFoco((f) => Math.max(0, Math.min(valores.length - 1, (f < 0 ? 0 : f) + (e.key === 'ArrowRight' ? 1 : -1)))); } }}>
        <svg width={W} height={altura} viewBox={`0 0 ${W} ${altura}`} aria-hidden="true">
          <defs>
            {valores.map((_, i) => (cores || i === 0) && (
              <linearGradient key={i} id={`${uid}-g${cores ? i : 0}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: cBar(i), stopOpacity: 1 }} />
                <stop offset="1" style={{ stopColor: cBar(i), stopOpacity: 0.55 }} />
              </linearGradient>
            ))}
            <pattern id={`${uid}-listra`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" className="gf-listra-fundo" />
              <line x1="0" y1="0" x2="0" y2="6" className="gf-listra" />
            </pattern>
          </defs>
          <g transform={`translate(${padL} ${padT})`}>
            {eixo && tk.map((t) => <g key={t}><line className="gf-grade" x1={0} x2={cw} y1={y(t)} y2={y(t)} /><text className="gf-eixo" x={-6} y={y(t)} textAnchor="end" dominantBaseline="middle">{numeroCurto(t)}</text></g>)}
            {valores.map((v, i) => {
              const top = Math.min(y(v), y0), h = Math.max(1, Math.abs(y(v) - y0));
              const p = pos[i];
              const rx = Math.min(5, p.w / 3);
              return (
                <g key={i} className={`gf-barra${foco === i ? ' on' : foco >= 0 ? ' apaga' : ''}`} onPointerEnter={() => setFoco(i)}>
                  <rect x={p.x - 2} y={0} width={p.w + 4} height={ch} fill="transparent" />
                  <motion.rect x={p.x} width={p.w} rx={rx} fill={`url(#${uid}-g${cores ? i : 0})`} style={{ stroke: cBar(i) }} className="gf-barra-r"
                    initial={reduzir ? { y: top, height: h } : { y: y0, height: 0 }} animate={{ y: top, height: h }} transition={{ duration: reduzir ? 0 : 0.6, delay: reduzir ? 0 : Math.min(i, 20) * 0.035, ease: EASE }} />
                  {listrado && <motion.rect x={p.x} width={p.w} rx={rx} fill={`url(#${uid}-listra)`} className="gf-barra-l" initial={reduzir ? { y: top, height: h } : { y: y0, height: 0 }} animate={{ y: top, height: h }} transition={{ duration: reduzir ? 0 : 0.6, delay: reduzir ? 0 : Math.min(i, 20) * 0.035, ease: EASE }} />}
                  {mostraValor(mostrarValores, p.w) && <text className="gf-valor" x={p.x + p.w / 2} y={top - 4} textAnchor="middle">{numeroCurto(v)}</text>}
                </g>
              );
            })}
            {rotIdx.map((i) => pos[i] && <text key={i} className="gf-eixo" x={pos[i].x + pos[i].w / 2} y={ch + 14} textAnchor="middle">{(rotulos![i] ?? '').slice(0, 10)}</text>)}
          </g>
        </svg>
        {foco >= 0 && pos[foco] && <Dica x={padL + pos[foco].x + pos[foco].w / 2} y={padT + Math.min(y(valores[foco]), y0)} largura={W} titulo={rotulos?.[foco]} linhas={[{ nome: titulo ?? 'Valor', valor: fmtV(valores[foco], unidade), cor: cBar(foco) }]} />}
      </div>
    </div>
  );
}
const mostraValor = (sim: boolean, w: number) => sim && w >= 16;

export type ItemRosca = { nome: string; valor: number; cor?: string };
/** Rosca: fatias com vão, a do mouse cresce, total no meio e legenda com a parte de cada uma. */
export function GraficoRosca({ itens, tamanho = 150, espessura, centro, unidade, legenda = true, titulo }: {
  itens: ItemRosca[]; tamanho?: number; espessura?: number; centro?: { valor: string; rotulo?: string }; unidade?: string; legenda?: boolean; titulo?: string;
}) {
  const uid = limpaId(useId());
  const reduzir = useReducedMotion();
  const [foco, setFoco] = useState(-1);
  const S = Math.max(60, tamanho), re = S / 2 - 6, ri = re - (espessura ?? Math.max(10, S * 0.13));
  const fs = fatias(itens.map((x) => x.valor), itens.length > 1 ? 0.035 : 0);
  const tot = itens.reduce((a, x) => a + (x.valor > 0 ? x.valor : 0), 0);
  const C = 2 * Math.PI * ((re + ri) / 2);
  const f = foco >= 0 ? fs[foco] : null;
  return (
    <div className="gf gf-rosca">
      <div className="gf-rosca-c nodrag" style={{ width: S, height: S }} tabIndex={0} role="img" aria-label={titulo ?? itens.map((x) => `${x.nome}: ${fmtV(x.valor, unidade)}`).join(', ')}
        onPointerLeave={() => setFoco(-1)} onBlur={() => setFoco(-1)}
        onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); setFoco((x) => ((x < 0 ? -1 : x) + (e.key === 'ArrowRight' ? 1 : itens.length - 1)) % Math.max(1, itens.length)); } }}>
        <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} aria-hidden="true">
          <defs>
            <mask id={`${uid}-varre`}>
              <motion.circle cx={S / 2} cy={S / 2} r={(re + ri) / 2 + 2} fill="none" stroke="#fff" strokeWidth={re - ri + 12} strokeDasharray={C + 20} transform={`rotate(-90 ${S / 2} ${S / 2})`}
                initial={{ strokeDashoffset: reduzir ? 0 : C + 20 }} animate={{ strokeDashoffset: 0 }} transition={{ duration: reduzir ? 0 : 0.9, ease: EASE }} />
            </mask>
          </defs>
          <path className="gf-trilho" d={caminhoArco(S / 2, S / 2, ri, re, 0, Math.PI * 2)} />
          <g mask={`url(#${uid}-varre)`}>
            {fs.map((x) => (
              <path key={x.i} className={`gf-fatia${foco === x.i ? ' on' : foco >= 0 ? ' apaga' : ''}`} d={caminhoArco(S / 2, S / 2, ri, foco === x.i ? re + 4 : re, x.a0, x.a1)} style={{ fill: corDe(x.i, itens[x.i].cor) }} onPointerEnter={() => setFoco(x.i)} />
            ))}
          </g>
        </svg>
        <div className="gf-rosca-v">
          <b>{f ? `${Math.round(f.parte * 100)}%` : centro?.valor ?? numeroCurto(tot)}</b>
          <small className="ell">{f ? itens[f.i].nome : centro?.rotulo ?? unidade ?? 'total'}</small>
        </div>
      </div>
      {legenda && <Legenda vertical itens={itens.map((x, i) => ({ nome: x.nome, cor: corDe(i, x.cor), valor: tot ? `${Math.round(((x.valor > 0 ? x.valor : 0) / tot) * 100)}%` : '0%' }))} />}
    </div>
  );
}

/** Radial: um valor entre mínimo e máximo, arco com brilho e marcas finas em volta. */
export function GraficoRadial({ valor, min = 0, max = 100, cor = 'var(--accent)', tamanho = 150, unidade, rotulo, marcasFinas = true }: {
  valor: number; min?: number; max?: number; cor?: string; tamanho?: number; unidade?: string; rotulo?: string; marcasFinas?: boolean;
}) {
  const uid = limpaId(useId());
  const reduzir = useReducedMotion();
  const S = Math.max(60, tamanho), R = S / 2 - 10, t = fracao(valor, min, max);
  const esp = Math.max(8, S * 0.075);
  return (
    <div className="gf gf-radial" style={{ width: S, height: S }} role="img" aria-label={`${rotulo ? rotulo + ': ' : ''}${fmtV(valor, unidade)} de ${fmtV(max, unidade)}`}>
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} aria-hidden="true">
        <defs>
          <filter id={`${uid}-brilho`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <circle className="gf-trilho-r" cx={S / 2} cy={S / 2} r={R} style={{ strokeWidth: esp }} />
        {marcasFinas && Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2 - Math.PI / 2, r1 = R - esp / 2 - 4, r2 = r1 - (i % 4 ? 3 : 6); return <line key={i} className={`gf-tique${i / 48 <= t ? ' on' : ''}`} x1={S / 2 + Math.cos(a) * r1} y1={S / 2 + Math.sin(a) * r1} x2={S / 2 + Math.cos(a) * r2} y2={S / 2 + Math.sin(a) * r2} style={i / 48 <= t ? { stroke: cor } : undefined} />; })}
        {t > 0.001 && (
          <motion.circle cx={S / 2} cy={S / 2} r={R} fill="none" pathLength={1} transform={`rotate(-90 ${S / 2} ${S / 2})`} style={{ stroke: cor, strokeWidth: esp, strokeLinecap: 'round' }} filter={`url(#${uid}-brilho)`}
            initial={{ strokeDasharray: reduzir ? `${t} 1` : '0 1' }} animate={{ strokeDasharray: `${t} 1` }} transition={{ duration: reduzir ? 0 : 1, ease: EASE }} />
        )}
      </svg>
      <div className="gf-radial-v"><b>{numeroCurto(valor)}<small>{unidade}</small></b>{rotulo && <span className="ell">{rotulo}</span>}</div>
    </div>
  );
}

/* ---------- ponte com os gráficos do quadro (WidgetNode) ---------- */
/** Número escrito como texto (12.000, 1,5 mil, 30%), como nos widgets. */
const numDe = (v?: string) => { const t = String(v ?? '').toLowerCase().replace(/\s/g, ''); const m = parseFloat(t.replace(/\.(?=\d{3})/g, '').replace(',', '.')) || 0; return /mil/.test(t) ? m * 1000 : /mi/.test(t) ? m * 1e6 : m; };
const PAL_WIDGET = ['acento', 'azul', 'verde', 'amarelo', 'rosa', 'roxo', 'laranja', 'cinza'] as const;
const corWidget = (c?: string) => (!c || c === 'acento' ? 'var(--accent)' : `var(--c-${c}-ln)`);
const fmtW = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }));

/**
 * Corpo do gráfico de um widget do quadro, com os mesmos dados e opções de hoje (valores, rótulos, unidade,
 * tendência, itens da rosca, mínimo e máximo do anel, cor). Devolve null para os tipos que não desenha.
 */
export function GraficoDoWidget({ data, w, h }: { data: WidgetData; w: number; h: number }): ReactNode {
  const k = data.kind ?? 'metrica';
  const cor = corWidget(data.color);
  const values = data.values ?? [];
  const value = data.value ?? 0;
  const tendencia = (t?: string) => t && <i className={`wg-trend ${/^-/.test(t.trim()) ? 'dn' : 'up'}`}>{t}</i>;
  if (k === 'metrica') return (
    <>
      <div className="wg-big"><b>{fmtW(value)}</b>{data.unit && <span>{data.unit}</span>}{tendencia(data.trend)}</div>
      {values.length > 1 && <div className="gf-spark"><GraficoArea compacto series={[{ nome: data.title || 'Valor', valores: values, cor }]} altura={36} unidade={data.unit} zero={false} /></div>}
    </>
  );
  if (k === 'barras') return <GraficoBarras valores={values} rotulos={data.labels} cor={cor} unidade={data.unit} altura={Math.max(60, h - 62)} titulo={data.title} />;
  if (k === 'linha') return (
    <>
      <div className="wg-big sm"><b>{fmtW(values[values.length - 1] ?? value)}</b>{data.unit && <span>{data.unit}</span>}{tendencia(data.trend)}</div>
      <GraficoLinhas series={[{ nome: data.title || 'Valor', valores: values, cor }]} rotulos={data.labels} unidade={data.unit} altura={Math.max(50, h - 86)} eixo={w >= 260} zero={false} />
    </>
  );
  if (k === 'rosca') {
    const items = data.items ?? [];
    const S = Math.max(70, Math.min(h - 52, (w - 24) * 0.46));
    return <GraficoRosca tamanho={S} unidade={data.unit || 'total'} centro={{ valor: fmtW(items.reduce((a, it) => a + numDe(it.v), 0)), rotulo: data.unit || 'total' }} itens={items.map((it, i) => ({ nome: it.t, valor: numDe(it.v), cor: corWidget(PAL_WIDGET[i % PAL_WIDGET.length]) }))} titulo={data.title} />;
  }
  if (k === 'anel') {
    const S = Math.max(70, Math.min(w - 40, h - 64));
    return <div className="gf-centro"><GraficoRadial valor={value} min={data.min ?? 0} max={data.max ?? 100} cor={cor} tamanho={S} unidade={data.unit} rotulo={data.sub} /></div>;
  }
  return null;
}
