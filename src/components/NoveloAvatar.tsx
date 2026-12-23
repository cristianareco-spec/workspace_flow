/**
 * Avatar do novelo: a pelúcia em 3D (0.41, a mesma família do guarda dos planos) e o desenho simples dela em SVG
 * (nada de imagem de fora). Os dois leem as cores e o objeto de data/peloNovelo.ts. Estados: parado, trabalhando,
 * esperando, feliz (um pulinho, uma vez), triste e dormindo (olhos fechados, respira fundo). Sem animação quando a pessoa pede menos movimento.
 */
import { memo, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { montarPelucia as MontarPelucia } from '../three/pelucia';

// O 3D (three.js) só carrega quando o primeiro novelo aparece na tela: a abertura do app fica leve.
type Pelucia = typeof import('../three/pelucia');
let pelucia: Pelucia | null = null;
let carregando: Promise<Pelucia | null> | null = null;
const carregarPelucia = () => (carregando ??= import('../three/pelucia').then((m) => (pelucia = m)).catch(() => null));
import type { Avatar } from '../data/novelos';
import { corDoObjeto, hexCss, TONS, tonsClaros, tonsDoBico, tonsSobrancelha } from '../data/peloNovelo';
import { useModoLeve } from '../data/modoLeve';

export type HumorNovelo = 'parado' | 'trabalhando' | 'feliz' | 'esperando' | 'triste' | 'dormindo';

/* ---------- Desenho simples (SVG) ---------- */
type Forma = Avatar['forma'];
/** Medidas de cada forma: meia largura, topo da cabeça, quanto afina em cima, quão quadrada, altura dos olhos, onde nasce a orelha e a largura na altura do fone. */
const CORPO: Record<Forma, { l: number; topo: number; afina: number; quadra: number; olho: number; ox: number; oy: number; lado: number }> = {
  bola: { l: 43, topo: -35, afina: 0.05, quadra: 2.1, olho: -7, ox: 26, oy: -23, lado: 42 }, pera: { l: 43, topo: -38, afina: 0.33, quadra: 2.5, olho: -9, ox: 20, oy: -28, lado: 33 },
  ovo: { l: 39, topo: -41, afina: 0.19, quadra: 2.25, olho: -10, ox: 21, oy: -29, lado: 35 }, almofada: { l: 40, topo: -33, afina: 0, quadra: 4.2, olho: -7, ox: 28, oy: -26, lado: 41 },
};
const LADOS = [-1, 1] as const, CHAO = 46, r1 = (n: number) => Math.round(n * 10) / 10;
/** Contorno fechado e macio: a borda ondula de leve (mais no cacheado) e nunca tem fio para fora. */
const contornos = new Map<string, string>();
function contorno(f: Forma, t: Avatar['textura']) {
  const chave = f + t, pronto = contornos.get(chave);
  if (pronto) return pronto;
  const { l, topo, afina, quadra: q } = CORPO[f], [n, onda] = { pelucia: [40, 0.45], longo: [32, 0.75], cacheado: [20, 1.3] }[t], cy = (topo + CHAO) / 2;
  const ps = Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** q + Math.abs(s) ** q) ** (-1 / q), r = 1 + (i % 2 ? onda : -onda) / 40;
    const alto = Math.min(1, Math.max(0, (0.4 - s) / 0.95)), larg = l * (1 - afina * alto * alto * (3 - 2 * alto));
    // Embaixo ele assenta: a curva achata perto do chão.
    const y = s > 0.7 ? 0.7 + (s - 0.7) * 0.5 : s;
    return [r1(c * k * larg * r), r1(cy + (s > 0 ? (y * k * (CHAO - cy)) / 0.85 : s * k * (cy - topo)) * r)];
  });
  const meio = (a: number[], b: number[]) => `${r1((a[0] + b[0]) / 2)} ${r1((a[1] + b[1]) / 2)}`;
  const d = `M${meio(ps[ps.length - 1], ps[0])}${ps.map((v, i) => `Q${v[0]} ${v[1]} ${meio(v, ps[(i + 1) % ps.length])}`).join('')}Z`;
  contornos.set(chave, d);
  return d;
}

function Orelhas({ a }: { a: Avatar }) {
  const { ox, oy } = CORPO[a.forma];
  if (a.bicho !== 'gato' && a.bicho !== 'urso') return null;
  return <>{LADOS.map((x) => (
    <g key={x} transform={`translate(${x * ox} ${oy}) scale(${x} 1)`}>
      {a.bicho === 'gato'
        ? <><path className="nv-pata" d="M-14 3Q-4 -13 3 -18.5Q6 -20.4 7.2 -16.6Q11 -3 9.5 12Z" /><path className="nv-rosa" d="M-6 0Q-1 -8.5 3.2 -12.2Q5.6 -4 5 6Z" /></>
        : <><circle className="nv-pata" cx="2" cy="-4" r="10.5" /><circle className="nv-claro" cx="2" cy="-4" r="6.2" /></>}
    </g>
  ))}</>;
}

function Olhos({ a, humor, y }: { a: Avatar; humor: HumorNovelo; y: number }) {
  const o = a.olhos, baixo = humor === 'trabalhando' || humor === 'triste' ? 2.6 : 0, r = o === 'brilho' ? 9.6 : 9;
  const fecha = o === 'sono' ? 0.5 : humor === 'triste' ? 2.4 : humor === 'trabalhando' ? 4.8 : 0, sob = a.sobrancelha, ys = y - (a.acessorio === 'oculos' ? 13.5 : 12.2);
  return (
    <>
      <g className="nv-olhos">
        {LADOS.map((x) => {
          const cx = x * 10.8;
          if (humor === 'dormindo' || (o === 'piscando' && x === 1)) return <path key={x} className="nv-tampa" d={`M${cx - 6.5} ${y}Q${cx} ${y + 6} ${cx + 6.5} ${y}`} />;
          return (
            <g key={x}>
              <circle className="nv-branco" cx={cx} cy={y} r={r} />
              <circle className="nv-iris" cx={cx - x * 0.4} cy={y + baixo} r={o === 'brilho' ? 7 : 6.2} />
              <circle className="nv-pupila" cx={cx - x * 0.4} cy={y + baixo} r={o === 'brilho' ? 5.6 : 4.2} />
              <circle className="nv-luz" cx={cx - 2.8} cy={y - 3} r={o === 'brilho' ? 2.1 : 1.7} />
              {o === 'brilho' && <circle className="nv-luz" cx={cx + 2.6} cy={y + 2.8} r="1" />}
              {fecha > 0 && <path className="nv-pata" d={`M${cx - r - 0.6} ${y - fecha}A${r + 0.6} ${r + 0.6} 0 0 1 ${cx + r + 0.6} ${y - fecha}Z`} transform={humor === 'triste' ? `rotate(${x * 14} ${cx} ${y})` : undefined} />}
            </g>
          );
        })}
      </g>
      {sob !== 'nenhuma' && LADOS.map((x) => {
        const gira = humor === 'triste' ? -4 : sob === 'brava' ? 4 : sob === 'doce' ? -2.4 : -0.8;
        return <path key={x} className="nv-sobr" strokeWidth={sob === 'grossa' ? 4.8 : sob === 'brava' ? 3.6 : 2.6} d={`M${x * 6.8} ${ys + gira / 2}Q${x * 11} ${ys - 2.4} ${x * 15.2} ${ys - gira / 2}`} />;
      })}
    </>
  );
}

function Boca({ a, humor, y }: { a: Avatar; humor: HumorNovelo; y: number }) {
  const triste = humor === 'triste', feliz = humor === 'feliz', serio = a.sobrancelha === 'brava' && !feliz;
  if (a.bicho === 'pato') return (
    <g transform={`translate(0 ${y - 1.5})`}>
      <path className="nv-bico-baixo" d={feliz ? 'M-8.5 2Q0 18.5 8.5 2Z' : 'M-8.5 2Q0 13.5 8.5 2Z'} />
      <path className="nv-bico" d="M-11 2.2Q-10 -6.5 0 -7Q10 -6.5 11 2.2Q5.5 6.2 0 5.6Q-5.5 6.2 -11 2.2Z" />
      <circle className="nv-pupila" cx="-2.4" cy="-3.6" r=".8" /><circle className="nv-pupila" cx="2.4" cy="-3.6" r=".8" />
    </g>
  );
  const risco = triste ? 'M-4.2 2.4Q0 -1.6 4.2 2.4' : feliz ? 'M-4.6 0Q0 8.5 4.6 0Z' : serio ? 'M-4.2 .6Q0 2 4.2 .6' : a.bicho === 'gato' ? 'M-5 0Q-2.6 3.8 0 .8Q2.6 3.8 5 0' : 'M-4.6 0Q0 4.2 4.6 0';
  const linha = <path className={`nv-boca${feliz ? ' aberta' : ''}${a.pelo === 'tinta' && a.bicho !== 'urso' ? ' clara' : ''}`} d={risco} />;
  if (a.bicho === 'urso') return <g transform={`translate(0 ${y})`}><ellipse className="nv-claro" cy="-1.5" rx="11.5" ry="8.8" /><path className="nv-boca" d="M0 -4V.4" /><ellipse className="nv-pupila" cy="-5.6" rx="3.8" ry="2.6" /><g transform="translate(0 .4)">{linha}</g></g>;
  return <g transform={`translate(0 ${y})`}>{a.bicho === 'gato' && <ellipse className="nv-nariz" cy="-3" rx="2.8" ry="2" />}{linha}</g>;
}

/** Os objetos que ficam presos no corpo (a lupa fica na mão, ver abaixo). */
function Acessorio({ a }: { a: Avatar }) {
  const { topo, olho: y, lado } = CORPO[a.forma], b = topo + 9, coral = corDoObjeto(a) === 0xff5a36;
  switch (a.acessorio) {
    case 'oculos': return <g className={`nv-aro${a.pelo === 'tinta' || a.pelo === 'marrom' ? ' ouro' : ''}`}><circle cx="-10.8" cy={y} r="10.2" /><circle cx="10.8" cy={y} r="10.2" /><path d={`M-21 ${y - 2}l-4.5 -1M21 ${y - 2}l4.5 -1`} /><circle className="nv-ponto" cx="-21" cy={y - 2} r="1.7" /><circle className="nv-ponto" cx="21" cy={y - 2} r="1.7" /></g>;
    case 'bone': return <g><path className="nv-obj" d={`M-20 ${b}Q-20 ${b - 18} 0 ${b - 18}Q20 ${b - 18} 20 ${b}Z`} /><path className="nv-obj nv-dobra" d={`M-20 ${b - 1}Q0 ${b + 13} 20 ${b - 1}Q0 ${b + 2} -20 ${b - 1}Z`} /><circle className={coral ? 'nv-papel' : 'nv-ponto'} cy={b - 9} r="3.2" /></g>;
    case 'capacete': return <g><path className="nv-obj" d={`M-21 ${b}Q-21 ${b - 18} 0 ${b - 18}Q21 ${b - 18} 21 ${b}Z`} /><path className="nv-nervura" d={`M-9 ${b - 3}Q-9.5 ${b - 13} -7 ${b - 17}M9 ${b - 3}Q9.5 ${b - 13} 7 ${b - 17}`} /><rect className="nv-obj nv-dobra" x="-25" y={b - 2.4} width="50" height="4.8" rx="2.4" /><circle className="nv-ponto" cy={b - 8} r="3.2" /></g>;
    case 'gravata': return <g><path className="nv-papel" d="M-1 11.5L-10 9L-8.5 17.5Z M1 11.5L10 9L8.5 17.5Z" /><path className="nv-obj" d="M-4 11h8l-1.6 5.6h-4.8Z M-2.6 17.2h5.2L6 31L0 36.5L-6 31Z" /><circle className={coral ? 'nv-papel' : 'nv-ponto'} cy="26" r="1.6" /></g>;
    case 'fone': return <g><path className="nv-arco" d={`M${-lado} ${y}A${lado} ${y - topo + 1} 0 0 1 ${lado} ${y}`} />{LADOS.map((x) => <rect key={x} className="nv-obj" x={x * (lado + 2) - 4.5} y={y - 7} width="9" height="17" rx="4" />)}</g>;
    case 'cracha': return <g><path className="nv-fita" d={`M${2 - lado} 1Q-18 6 0 13Q18 6 ${lado - 2} 1`} /><rect className="nv-papel" x="-8.5" y="13" width="17" height="21.5" rx="2.8" /><path className="nv-tarja" d="M-8.5 18V15.8Q-8.5 13 -5.7 13H5.7Q8.5 13 8.5 15.8V18Z" /><circle className="nv-ponto" cy="24" r="3.4" /><path className="nv-linhas" d="M-4 30H4" /></g>;
    default: return null;
  }
}

/** Desenho em SVG do mesmo novelo (cor, forma, bicho e objeto): no modo leve, sem WebGL, enquanto o 3D carrega e nas miniaturas. */
export const NoveloAvatarSvg = memo(function NoveloAvatarSvg({ a, tam = 64, humor = 'parado', titulo }: { a: Avatar; tam?: number; humor?: HumorNovelo; titulo?: string }) {
  const { olho: y, topo, l, afina } = CORPO[a.forma], lc = l * (1 - afina), d = contorno(a.forma, a.textura), [raiz, meio, ponta] = TONS[a.pelo], pato = a.bicho === 'pato', rico = tam >= 40, inclina = humor === 'esperando' ? 'rotate(-6 0 46)' : undefined;
  // Cada desenho começa a respirar e a piscar num ponto diferente: nunca dois juntos.
  const id = useId(), fase = useMemo(() => [...id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) / 100, [id]);
  const cores = { '--nv-raiz': hexCss(raiz), '--nv-meio': hexCss(meio), '--nv-ponta': hexCss(ponta), '--nv-claro': hexCss(tonsClaros(a.pelo)[1]), '--nv-sobr': hexCss(tonsSobrancelha(a.pelo)[1]), '--nv-obj': hexCss(corDoObjeto(a)), '--nv-bico': hexCss(tonsDoBico(a.pelo).cima[1]), '--nv-fase': `${-fase}s` } as CSSProperties;
  return (
    <svg className={`nv-av pc-${a.pelo} h-${humor}`} style={cores} width={tam} height={tam} viewBox="-60 -62 120 124" role="img" aria-label={titulo ?? 'Novelo'}>
      <ellipse className="nv-sombra" cy="50" rx="42" ry="6" />
      <g className="nv-corpo"><g transform={inclina}>
        <Orelhas a={a} />
        {rico && <path className="nv-pata" d={d} />}
        <path className="nv-pelo" d={d} transform={rico ? 'translate(-1.2 -1.4) scale(.962)' : undefined} />
        <ellipse className="nv-brilho" cx={-lc * 0.2} cy={topo + 15} rx={lc * 0.42} ry="8.5" transform={`rotate(-14 ${-lc * 0.2} ${topo + 15})`} />
        {a.barriga && <ellipse className="nv-barriga" cy="20" rx="26" ry="23.5" />}
        {a.bochecha && LADOS.map((x) => <ellipse key={x} className="nv-bochecha" cx={x * 24} cy={y + 12} rx="5.2" ry="3.6" />)}
        <Olhos a={a} humor={humor} y={y} />
        <Boca a={a} humor={humor} y={y + (a.acessorio === 'oculos' ? 15.5 : 13.5)} />
        <Acessorio a={a} />
      </g></g>
      {LADOS.map((x) => (
        <g key={x} className="nv-pe">
          <ellipse className={pato ? 'nv-bico' : 'nv-pata'} cx={x * 27} cy="40" rx="11" ry="12" transform={`rotate(${x * 12} ${x * 27} 40)`} />
          <ellipse className={pato ? 'nv-sola-pato' : 'nv-claro'} cx={x * 27.5} cy="42" rx="5.8" ry="6.8" transform={`rotate(${x * 12} ${x * 27} 40)`} />
          {rico && <path className={pato ? 'nv-dedos pato' : 'nv-dedos'} d={`M${x * 27.5 - 4} 33.7h.01M${x * 27.5} 32.3h.01M${x * 27.5 + 4} 33.7h.01`} transform={`rotate(${x * 12} ${x * 27} 40)`} />}
        </g>
      ))}
      <g transform={inclina}>{LADOS.map((x) => (
        <g key={x} className={`nv-mao${x === 1 ? ' d' : ''}`}>
          <ellipse className="nv-pata" cx={x * 27} cy={humor === 'triste' ? 18 : 14} rx="7.2" ry="14" transform={`rotate(${x * (humor === 'triste' ? 12 : 30)} ${x * 27} 14)`} />
          {x === 1 && a.acessorio === 'lupa' && <><path className="nv-cabo" d="M37.5 11.5L33.5 23" /><circle className="nv-vidro" cx="41" cy="2" r="9" /><circle className="nv-ponto" cx="33" cy="24.5" r="2.2" /></>}
        </g>
      ))}</g>
    </svg>
  );
});

/** quieto: miniatura parada (um quadro só), para listas com muitos bichinhos não pesarem. */
type Props = { a: Avatar; tam?: number; humor?: HumorNovelo; titulo?: string; quieto?: boolean };
/**
 * O novelo de pelúcia em 3D (pelo de verdade, olhos que seguem o mouse, pisca e muda de humor).
 * Sem WebGL, cai para o desenho em SVG. As classes nv-av e pc-{pelo} ficam iguais nos dois.
 */
export const NoveloAvatar = memo(function NoveloAvatar({ a, tam = 64, humor = 'parado', titulo, quieto = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const viva = useRef<ReturnType<typeof MontarPelucia>>(null);
  // Enquanto o 3D carrega, mostra o desenho (o mesmo novelo, em SVG). Sem WebGL, fica no desenho.
  const [svg0, setSvg] = useState(() => !pelucia || !pelucia.temPelucia());
  // 0.40: no modo leve o novelo fica no desenho simples (o 3D nem carrega)
  const leve = useModoLeve((s) => s.leve);
  const svg = svg0 || leve;
  useEffect(() => {
    if (leve) return;
    if (pelucia) { if (pelucia.temPelucia()) setSvg(false); return; }
    let vivo = true;
    void carregarPelucia().then((m) => { if (vivo && m?.temPelucia()) setSvg(false); });
    return () => { vivo = false; };
  }, [leve]);
  const chave = `${a.pelo}|${a.comprimento}|${a.olhos}|${a.acessorio}|${a.bochecha}|${a.bicho}|${a.forma}|${a.textura}|${a.sobrancelha}|${a.barriga}|${tam}`;
  // Se o 3D desligar (falha da placa de vídeo), troca para o desenho simples sem derrubar a tela.
  useEffect(() => (svg || !pelucia ? undefined : pelucia.aoDesligar(() => { viva.current = null; setSvg(true); })), [svg]);
  useEffect(() => {
    if (svg || !ref.current || !pelucia) return;
    let v: ReturnType<typeof MontarPelucia> = null;
    try { v = pelucia.montarPelucia(ref.current, a, tam, humor, quieto); } catch { v = null; }
    if (!v) { setSvg(true); return; }
    viva.current = v;
    return () => { v.soltar(); viva.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, svg]);
  useEffect(() => { viva.current?.humor(humor); }, [humor]);
  if (svg) return <NoveloAvatarSvg a={a} tam={tam} humor={humor} titulo={titulo} />;
  return (
    <canvas ref={ref} className={`nv-av nv-pelucia pc-${a.pelo} h-${humor}`} style={{ width: tam, height: tam }}
      role="img" aria-label={titulo ?? 'Novelo'} onPointerEnter={() => viva.current?.oi()} />
  );
});
