/**
 * Desenhos do kit de planos. Uma ideia só: o ponto do trama é o segredo do cadeado.
 * Fechado, ele mora na fechadura. Aberto, ele pula para fora e pousa ao lado, como o ponto final de "trama."
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { useModoLeve } from '../../data/modoLeve';
import type { PlanoId } from '../../data/planos';
import { ICONES_PLANO, type NomeIconePlano } from './icones';
import fechado from './guarda-fechado.webp';
import fechadoClaro from './guarda-fechado-claro.webp';
import aberto from './guarda-aberto.webp';
import abertoClaro from './guarda-aberto-claro.webp';
import '../../styles/plano.css';

export function IconePlano({ nome, tam = 20, className = '' }: { nome: NomeIconePlano; tam?: number; className?: string }) {
  const { t, p } = ICONES_PLANO[nome];
  return (
    <svg className={`kp-ic ${className}`} viewBox="0 0 24 24" width={tam} height={tam} aria-hidden>
      <g dangerouslySetInnerHTML={{ __html: t }} />
      <circle className="kp-ic-ponto" cx={p[0]} cy={p[1]} r={p[2]} />
    </svg>
  );
}

export type EstadoCadeado = 'fechado' | 'negando' | 'aberto';
/** Cadeado animado. fechado: o ponto cai na fechadura e respira. negando: balança. aberto: a haste sobe e o ponto pula para fora. */
export function Cadeado({ estado = 'fechado', tam = 96, titulo }: { estado?: EstadoCadeado; tam?: number; titulo?: string }) {
  return (
    <svg className={`kp-cadeado kp-c-${estado}`} viewBox="0 0 120 120" width={tam} height={tam} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
      <g className="kp-c-tudo">
        <path className="kp-c-haste" d="M38 58V38a22 22 0 0 1 44 0v20" />
        <rect className="kp-c-corpo" x="18" y="50" width="84" height="64" rx="20" />
        <circle className="kp-c-furo" cx="60" cy="82" r="11" />
      </g>
      <g className="kp-c-voo"><circle className="kp-c-ponto" cx="60" cy="82" r="11" /></g>
    </svg>
  );
}

/** Foto do próprio guarda: aparece enquanto o 3D carrega, no modo leve e sem placa de vídeo. O CSS escolhe a do tema. */
const FOTO = { fechado: [fechado, fechadoClaro], aberto: [aberto, abertoClaro] };
type Guarda3D = NonNullable<ReturnType<typeof import('../../three/guarda').montarGuarda>>;
/** O guarda: um novelo de pelúcia abraçado no cadeado. Olha para o mouse, confere o cadeado e comemora quando abre. */
export function Guarda({ estado = 'fechado', tam = 200 }: { estado?: EstadoCadeado; tam?: number }) {
  const cv = useRef<HTMLCanvasElement>(null), vivo = useRef<Guarda3D>(null), atual = useRef(estado);
  const [pronto, setPronto] = useState(false);
  const leve = useModoLeve((s) => s.leve);
  useEffect(() => { atual.current = estado; vivo.current?.estado(estado); }, [estado]);
  useEffect(() => {
    if (leve) return;
    let fora = false;
    // Cadeado claro no fundo escuro e escuro no claro, conforme o tema em volta.
    const claro = () => !!cv.current?.closest('[data-theme]')?.matches('[data-theme="dark"]');
    const muda = new MutationObserver(() => vivo.current?.tema(claro()));
    void import('../../three/guarda').then((m) => {
      if (fora || !cv.current) return;
      vivo.current = m.montarGuarda(cv.current, tam, atual.current, claro(), () => { vivo.current = null; setPronto(false); });
      setPronto(!!vivo.current);
      muda.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }).catch(() => undefined);
    return () => { fora = true; muda.disconnect(); vivo.current?.soltar(); vivo.current = null; setPronto(false); };
  }, [tam, leve]);
  return (
    <div className={`kp-guarda kp-g-${estado}${pronto ? ' em3d' : ''}`} style={{ width: tam, height: tam }} aria-hidden>
      <canvas ref={cv} style={{ width: tam, height: tam }} onPointerDown={() => vivo.current?.cutuca()} />
      {!pronto && FOTO[estado === 'aberto' ? 'aberto' : 'fechado'].map((f, i) => <img key={i} className={i ? 'claro' : 'escuro'} src={f} alt="" width={tam} height={tam} draggable={false} />)}
    </div>
  );
}

/* ---------- Tecendo: carregamento ---------- */
const FIO = 'M8 22H92A9 9 0 0 1 92 40H28A9 9 0 0 0 28 58H92A9 9 0 0 1 92 76H8';
const URDUME = [40, 54, 68, 82];
const LINHAS = [22, 40, 58, 76];
/** O ponto puxa um fio e tece a trama. Sem `progresso`, repete; com `progresso` (0 a 1), mostra quanto falta. */
export function Tecendo({ progresso, tam = 120 }: { progresso?: number; tam?: number }) {
  const reduz = useReducedMotion();
  const fio = useRef<SVGPathElement>(null);
  const ponto = useRef<SVGCircleElement>(null);
  const medido = progresso != null || !!reduz;
  const k = progresso != null ? Math.min(1, Math.max(0, progresso)) : 1;
  useLayoutEffect(() => {
    if (!medido || !fio.current || !ponto.current) return;
    const p = fio.current.getPointAtLength(fio.current.getTotalLength() * k);
    ponto.current.style.transform = `translate(${p.x}px, ${p.y}px)`;
  }, [k, medido]);
  const tempos = { dur: '3.2s', repeatCount: 'indefinite', calcMode: 'linear', keyTimes: '0;0.72;0.86;1' } as const;
  return (
    <svg className={`kp-tecendo${medido ? ' medido' : ''}`} viewBox="0 0 120 98" width={tam} height={tam * (98 / 120)} aria-hidden>
      {URDUME.map((x) => <path key={x} className="kp-t-urdume" d={`M${x} 8V90`} />)}
      <path ref={fio} className="kp-t-fio" d={FIO} pathLength={1} strokeDasharray="1 1" strokeDashoffset={medido ? 1 - k : 1}>
        {!medido && <animate attributeName="stroke-dashoffset" values="1;0;0;-1" {...tempos} />}
      </path>
      {/* Onde o fio passa por baixo, o urdume volta por cima. */}
      {URDUME.flatMap((x, i) => LINHAS.filter((_, j) => (i + j) % 2 === 0).map((y) => <path key={`${x}-${y}`} className="kp-t-urdume cima" d={`M${x} ${y - 6}V${y + 6}`} />))}
      <circle ref={ponto} className="kp-t-ponto" r="7">
        {!medido && <animateMotion path={FIO} keyPoints="0;1;1;1" {...tempos} />}
        {!medido && <animate attributeName="r" values="7;7;5;0" {...tempos} />}
      </circle>
    </svg>
  );
}

/* ---------- Emblemas dos planos ---------- */
export function Emblema({ plano, tam = 120 }: { plano: PlanoId; tam?: number }) {
  const m = useId();
  const linha = (d: string, i = 0) => <path key={d} className="kp-e-fio" d={d} pathLength={1} style={{ animationDelay: `${i * 70}ms` }} />;
  return (
    <svg className={`kp-emblema kp-e-${plano}`} viewBox="0 0 160 160" width={tam} height={tam} aria-hidden>
      {plano === 'semente' && <>
        {linha('M16 96H144')}{linha('M80 96V62', 2)}{linha('M80 62C80 40 94 26 120 26C120 50 106 62 80 62Z', 4)}{linha('M80 74C80 58 68 48 48 48C48 66 60 74 80 74Z', 5)}
        <circle className="kp-e-ponto" cx="80" cy="122" r="11" />
      </>}
      {plano === 'trama' && <>
        <mask id={m}><rect width="160" height="160" fill="#fff" />
          {[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].map((j) => (i + j) % 2 ? <rect key={`${i}${j}`} x={32 + i * 32 - 10} y={32 + j * 32 - 5} width="20" height="10" fill="#000" /> : null))}</mask>
        <mask id={`${m}v`}><rect width="160" height="160" fill="#fff" />
          {[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].map((j) => (i + j) % 2 ? null : <rect key={`${i}${j}`} x={32 + i * 32 - 5} y={32 + j * 32 - 10} width="10" height="20" fill="#000" />))}</mask>
        <g mask={`url(#${m}v)`}>{[0, 1, 2, 3].map((i) => linha(`M${32 + i * 32} 10V${i === 3 ? 112 : 150}`, i))}</g>
        <g mask={`url(#${m})`}>{[0, 1, 2, 3].map((i) => linha(`M10 ${32 + i * 32}H${i === 3 ? 112 : 150}`, i + 3))}</g>
        <circle className="kp-e-ponto" cx="132" cy="132" r="13" />
      </>}
      {plano === 'teia' && <>
        {[0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 4; const x = Math.cos(a) * 72, y = Math.sin(a) * 72; return linha(`M${(80 - x).toFixed(1)} ${(80 - y).toFixed(1)}L${(80 + x).toFixed(1)} ${(80 + y).toFixed(1)}`, i); })}
        {[28, 46, 64].map((r, n) => linha(Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4, b = a + Math.PI / 8, c = a + Math.PI / 4;
          const P = (q: number, k: number) => `${(80 + Math.cos(q) * k).toFixed(1)} ${(80 + Math.sin(q) * k).toFixed(1)}`;
          return `${i ? '' : `M${P(a, r)}`}Q${P(b, r * 0.8)} ${P(c, r)}`;
        }).join(''), n * 2 + 4))}
        <circle className="kp-e-ponto" cx="80" cy="80" r="11" />
      </>}
    </svg>
  );
}
