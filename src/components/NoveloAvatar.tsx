/**
 * Avatar do novelo: a pelúcia em 3D (three/pelucia.ts) e o mesmo bichinho em desenho simples (SVG),
 * para o modo leve, o carregamento, a falta de WebGL e as listas longas. Nada de imagem de fora.
 * Cor só da paleta da marca (classes pc-*). Estados: parado (respira e pisca), trabalhando (pula de leve
 * e o pelo balança), feliz (dá um pulinho), esperando (olha para o lado), triste e dormindo (olhos fechados, respira fundo).
 * Sem animação quando a pessoa pede menos movimento.
 */
import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { montarPelucia as MontarPelucia } from '../three/pelucia';

// O 3D (three.js) só carrega quando o primeiro novelo aparece na tela: a abertura do app fica leve.
type Pelucia = typeof import('../three/pelucia');
let pelucia: Pelucia | null = null;
let carregando: Promise<Pelucia | null> | null = null;
const carregarPelucia = () => (carregando ??= import('../three/pelucia').then((m) => (pelucia = m)).catch(() => null));
import { PELO_COR, type Avatar } from '../data/novelos';
import { useModoLeve } from '../data/modoLeve';

export type HumorNovelo = 'parado' | 'trabalhando' | 'feliz' | 'esperando' | 'triste' | 'dormindo';

/** Contorno do corpo por forma: fechado e macio, com a base assentada. Nada de fio para fora. */
const CORPO: Record<Avatar['forma'], string> = {
  bola: 'M0 -36C21 -36 36 -20 36 4C36 27 24 45 0 45C-24 45 -36 27 -36 4C-36 -20 -21 -36 0 -36Z',
  pera: 'M0 -42C14 -42 21 -30 25 -14C28 -2 37 8 37 23C37 39 24 45 0 45C-24 45 -37 39 -37 23C-37 8 -28 -2 -25 -14C-21 -30 -14 -42 0 -42Z',
  ovo: 'M0 -45C17 -45 28 -24 32 -4C38 26 26 45 0 45C-26 45 -38 26 -32 -4C-28 -24 -17 -45 0 -45Z',
  almofada: 'M-20 -36C-8 -39 8 -39 20 -36C31 -34 34 -28 35 -16C37 -2 37 12 36 28C35 41 30 44 20 45C8 46 -8 46 -20 45C-30 44 -35 41 -36 28C-37 12 -37 -2 -35 -16C-34 -28 -31 -34 -20 -36Z',
};
/** Mechas por dentro do pelo: dão textura sem quebrar o contorno. */
const MECHAS: Record<Avatar['textura'], string> = {
  pelucia: 'M-24 20Q-22 25 -18 26M-8 28Q-4 32 1 31M14 27Q19 28 22 23M-27 4Q-27 9 -24 12M27 3Q28 8 25 12M-14 -24Q-10 -28 -5 -28M8 -29Q13 -28 16 -24',
  longo: 'M-25 14Q-26 24 -22 32M-13 24Q-13 32 -9 38M0 26Q-1 34 2 40M13 24Q14 32 10 38M25 14Q26 24 22 32M-16 -20Q-21 -14 -23 -6M16 -20Q21 -14 23 -6',
  cacheado: 'M-25 18a4 4 0 1 1 5 4M-10 28a4 4 0 1 1 5 4M8 28a4 4 0 1 1 5 4M22 16a4 4 0 1 1 5 4M-14 -22a4 4 0 1 1 5 -3M8 -26a4 4 0 1 1 5 3M-28 0a3 3 0 1 1 4 3',
};
/** Orelhas do urso e do gato, atrás do corpo. */
function Orelhas({ b }: { b: Avatar['bicho'] }) {
  if (b === 'urso') return <><circle className="nv-pelo" cx="-23" cy="-31" r="11" /><circle className="nv-pelo" cx="23" cy="-31" r="11" /><circle className="nv-claro" cx="-23" cy="-31" r="6" /><circle className="nv-claro" cx="23" cy="-31" r="6" /></>;
  if (b === 'gato') return <><path className="nv-pelo" d="M-31 -14Q-34 -42 -27 -47Q-22 -48 -8 -31Z M31 -14Q34 -42 27 -47Q22 -48 8 -31Z" /><path className="nv-miolo" d="M-26 -23Q-28 -37 -25 -40Q-22 -40 -15 -31Z M26 -23Q28 -37 25 -40Q22 -40 15 -31Z" /></>;
  return null;
}

function Olhos({ o, humor }: { o: Avatar['olhos']; humor: HumorNovelo }) {
  const lado = humor === 'esperando' ? 3 : 0;
  if (humor === 'feliz') return <g className="nv-olhos"><path className="nv-tampa" d="M-17 -4Q-12 -10 -7 -4M7 -4Q12 -10 17 -4" /></g>;
  if (humor === 'dormindo') return <g className="nv-olhos"><path className="nv-tampa" d="M-17 -4Q-12 1 -7 -4M7 -4Q12 1 17 -4" /></g>;
  if (o === 'sono') return (
    <g className="nv-olhos">
      <ellipse className="nv-branco" cx="-12" cy="-3" rx="6.5" ry="5" /><ellipse className="nv-branco" cx="12" cy="-3" rx="6.5" ry="5" />
      <circle className="nv-pupila" cx={-12 + lado} cy="-1.5" r="3" /><circle className="nv-pupila" cx={12 + lado} cy="-1.5" r="3" />
      <path className="nv-palpebra" d="M-19 -4Q-12 -10 -5 -4Z M5 -4Q12 -10 19 -4Z" />
    </g>
  );
  if (o === 'piscando') return (
    <g className="nv-olhos">
      <ellipse className="nv-branco" cx="-12" cy="-3" rx="6.5" ry="7.5" /><circle className="nv-pupila" cx={-12 + lado} cy="-2" r="3.6" /><circle className="nv-luz" cx={-10.5 + lado} cy="-4" r="1.2" />
      <path className="nv-tampa" d="M6 -3Q12 2 18 -3" />
    </g>
  );
  return (
    <g className="nv-olhos">
      <ellipse className="nv-branco" cx="-12" cy="-3" rx="6.5" ry="7.5" /><ellipse className="nv-branco" cx="12" cy="-3" rx="6.5" ry="7.5" />
      <circle className="nv-pupila" cx={-12 + lado} cy="-2" r={o === 'brilho' ? 4.2 : 3.6} /><circle className="nv-pupila" cx={12 + lado} cy="-2" r={o === 'brilho' ? 4.2 : 3.6} />
      <circle className="nv-luz" cx={-10.5 + lado} cy="-4" r={o === 'brilho' ? 1.6 : 1.2} /><circle className="nv-luz" cx={13.5 + lado} cy="-4" r={o === 'brilho' ? 1.6 : 1.2} />
      {o === 'brilho' && <><circle className="nv-luz" cx={-13.5 + lado} cy="0" r=".7" /><circle className="nv-luz" cx={10.5 + lado} cy="0" r=".7" /></>}
    </g>
  );
}

/** Os mesmos objetos da pelúcia, com as cores deles: não mudam com o tema do app. */
const TINTA = '#17171B', CORAL = '#FF5A36', AZUL = '#2A56D8', OURO = '#F2B632';
function Acessorio({ a, escuro }: { a: Avatar['acessorio']; escuro: boolean }) {
  const linha = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (a) {
    case 'oculos': return <g {...linha} stroke={escuro ? '#F1E7D8' : TINTA} strokeWidth="2.2"><circle cx="-12" cy="-3" r="9.4" /><circle cx="12" cy="-3" r="9.4" /><path d="M-3 -4.4Q0 -6.4 3 -4.4M-21.2 -4L-30 -6M21.2 -4L30 -6" /></g>;
    case 'bone': return <g strokeWidth="1.2" stroke="#C93A1C" strokeLinejoin="round"><path fill={CORAL} d="M-25 -24Q-24 -49 0 -49Q24 -49 25 -24Q0 -29 -25 -24Z" /><path fill="#C93A1C" d="M2 -27.5Q26 -31 42 -22Q30 -18.5 4 -22.5Z" /><circle fill={CORAL} cx="0" cy="-49" r="2.6" /></g>;
    case 'gravata': return <g><path {...linha} stroke={AZUL} strokeWidth="3" d="M-30 8Q-16 20 0 20.500Q16 20 30 8" /><path fill={AZUL} stroke="#1F42AA" strokeWidth="1" strokeLinejoin="round" d="M-4.5 18H4.500L3.5 23.500L7 39L0 45.500L-7 39L-3.5 23.500Z" /></g>;
    case 'fone': return <g><path {...linha} stroke="#33323C" strokeWidth="4.2" d="M-31 -4Q-33 -49 0 -49Q33 -49 31 -4" /><rect fill="#33323C" x="-38" y="-13" width="11" height="19" rx="5" /><rect fill="#33323C" x="27" y="-13" width="11" height="19" rx="5" /><rect fill={CORAL} x="-40" y="-9" width="4.5" height="11" rx="2.2" /><rect fill={CORAL} x="35.5" y="-9" width="4.5" height="11" rx="2.2" /></g>;
    case 'capacete': return <g stroke="#C98A00" strokeWidth="1.2" strokeLinejoin="round"><path fill="#FFC21A" d="M-27 -23Q-26 -51 0 -51Q26 -51 27 -23Z" /><rect fill="#FFC21A" x="-33" y="-26" width="66" height="6.5" rx="3.2" /><path fill="none" strokeLinecap="round" d="M-9 -47Q-10.5 -37 -10 -28M0 -49V-28M9 -47Q10.5 -37 10 -28" opacity=".55" /></g>;
    case 'lupa': return <g className="nv-lupa"><path {...linha} stroke={TINTA} strokeWidth="5.5" d="M33 33L38.5 25.5" /><circle className="nv-vidro" cx="45" cy="15" r="10.5" /><circle fill="none" stroke={OURO} strokeWidth="3.6" cx="45" cy="15" r="10.5" /><path {...linha} stroke="#fff" strokeWidth="1.8" opacity=".8" d="M39.5 13Q40.5 9.5 44 8.8" /></g>;
    case 'cracha': return <g><path {...linha} stroke={CORAL} strokeWidth="2.2" d="M-30 6Q-16 20 0 22Q16 20 30 6" /><rect fill="#FDFBF7" stroke="rgb(23 23 27 / .25)" strokeWidth=".8" x="-9" y="21" width="18" height="22" rx="3" /><path fill={CORAL} d="M-9 27V24A3 3 0 0 1 -6 21H6A3 3 0 0 1 9 24V27Z" /><circle fill={TINTA} cx="0" cy="31.5" r="2.5" /><path {...linha} stroke={TINTA} strokeWidth="1.5" d="M-4.5 37H4.500M-3 40H3" /></g>;
    default: return null;
  }
}

/** Desenho em SVG: usado quando não há WebGL (e nas miniaturas de impressão). */
export const NoveloAvatarSvg = memo(function NoveloAvatarSvg({ a, tam = 64, humor = 'parado', titulo }: { a: Avatar; tam?: number; humor?: HumorNovelo; titulo?: string }) {
  const boca = a.bicho === 'urso' ? 13 : 9;
  return (
    <svg className={`nv-av pc-${a.pelo} h-${humor}`} width={tam} height={tam} viewBox="-60 -62 120 124" role="img" aria-label={titulo ?? 'Novelo'} style={{ '--nv-cor': PELO_COR[a.pelo].hex } as CSSProperties}>
      <ellipse className="nv-sombra" cx="0" cy="54" rx="36" ry="4.5" />
      <g className="nv-corpo">
        <Orelhas b={a.bicho} />
        <path className={`nv-pelo nv-c${a.comprimento}`} d={CORPO[a.forma]} />
        <path className="nv-brilho" d="M-22 -4C-22 -20 -12 -29 2 -30" />
        {a.barriga && <ellipse className="nv-barriga" cx="0" cy="26" rx="19" ry="16" />}
        <path className="nv-mecha" d={MECHAS[a.textura]} />
        <path className="nv-braco" d="M-31 6C-37 14 -36 27 -29 33M31 6C37 14 36 27 29 33" />
        <g className={a.bicho === 'pato' ? 'nv-pe-pato' : undefined}>
          <ellipse className="nv-pe" cx="-23" cy="43" rx="10.5" ry="11.5" transform="rotate(14 -23 43)" /><ellipse className="nv-pe" cx="23" cy="43" rx="10.5" ry="11.5" transform="rotate(-14 23 43)" />
          <ellipse className="nv-claro" cx="-23" cy="44.5" rx="5.6" ry="6.6" transform="rotate(14 -23 44.5)" /><ellipse className="nv-claro" cx="23" cy="44.5" rx="5.6" ry="6.6" transform="rotate(-14 23 44.5)" />
        </g>
        {a.bochecha && <><ellipse className="nv-bochecha" cx="-23" cy="8" rx="5.5" ry="3.4" /><ellipse className="nv-bochecha" cx="23" cy="8" rx="5.5" ry="3.4" /></>}
        {a.bicho === 'urso' && <><ellipse className="nv-claro" cx="0" cy="10.5" rx="11" ry="8" /><ellipse className="nv-nariz" cx="0" cy="6.4" rx="3.8" ry="2.7" /></>}
        {a.bicho === 'gato' && <ellipse className="nv-miolo" cx="0" cy="5.4" rx="2.8" ry="1.9" />}
        <Olhos o={a.olhos} humor={humor} />
        {a.sobrancelha !== 'nenhuma' && <path className={`nv-sobr ${a.sobrancelha === 'grossa' ? 'g' : ''}`} d={a.sobrancelha === 'brava' ? 'M-19 -16L-8 -12.5M19 -16L8 -12.5' : a.sobrancelha === 'doce' ? 'M-19 -13.5Q-14 -17 -8 -16.5M19 -13.5Q14 -17 8 -16.5' : 'M-19 -14.5Q-13 -18 -7.5 -14.5M19 -14.5Q13 -18 7.5 -14.5'} />}
        {a.bicho === 'pato'
          ? <path className="nv-bico" d={humor === 'feliz' ? 'M-11 7Q0 2 11 7Q9 11 0 11.4Q-9 11 -11 7ZM-7 11Q0 20 7 11Q0 13 -7 11Z' : 'M-11 8Q0 2 11 8Q9 13 0 13.4Q-9 13 -11 8Z'} />
          : <path className="nv-boca" transform={`translate(0 ${boca - 9})`} d={humor === 'triste' ? 'M-5 13Q0 9 5 13' : humor === 'feliz' ? 'M-6 9.5Q0 18 6 9.5Z' : 'M-5 10Q0 14 5 10'} />}
        <Acessorio a={a.acessorio} escuro={a.pelo === 'tinta'} />
      </g>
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
