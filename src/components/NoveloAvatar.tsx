/**
 * Avatar do novelo (0.35): um novelo de pelo com olhos, desenhado em SVG (nada de imagem de fora).
 * Cor só da paleta da marca (classes pc-*). Estados: parado (respira e pisca), trabalhando (pula de leve
 * e o pelo balança), feliz (dá um pulinho), esperando (olha para o lado). Sem animação quando a pessoa pede menos movimento.
 */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { montarPelucia as MontarPelucia } from '../three/pelucia';

// O 3D (three.js) só carrega quando o primeiro novelo aparece na tela: a abertura do app fica leve.
type Pelucia = typeof import('../three/pelucia');
let pelucia: Pelucia | null = null;
let carregando: Promise<Pelucia | null> | null = null;
const carregarPelucia = () => (carregando ??= import('../three/pelucia').then((m) => (pelucia = m)).catch(() => null));
import type { Avatar } from '../data/novelos';
import { useModoLeve } from '../data/modoLeve';

export type HumorNovelo = 'parado' | 'trabalhando' | 'feliz' | 'esperando' | 'triste';

/** Fios do pelo: posições fixas (o mesmo novelo desenha sempre igual). */
function fios(qtd: number, r0: number, comp: number, torcao: number, fase = 0) {
  const out: string[] = [];
  for (let i = 0; i < qtd; i++) {
    const a = ((i + fase) / qtd) * Math.PI * 2;
    const jit = ((i * 37) % 11) / 11; // variação estável
    const L = comp * (0.7 + jit * 0.6);
    const x0 = Math.cos(a) * r0, y0 = Math.sin(a) * r0;
    const x1 = Math.cos(a) * (r0 + L), y1 = Math.sin(a) * (r0 + L);
    const ca = a + torcao * (jit - 0.5);
    const cx = Math.cos(ca) * (r0 + L * 0.6), cy = Math.sin(ca) * (r0 + L * 0.6);
    out.push(`M${x0.toFixed(1)} ${y0.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`);
  }
  return out.join('');
}

function Topete({ t }: { t: Avatar['topete'] }) {
  if (t === 'arrepiado') return <path className="nv-fio" d="M-10 -34L-14 -50M-4 -36L-5 -54M3 -36L5 -55M9 -34L14 -50M-16 -30L-24 -44M15 -30L23 -43" />;
  if (t === 'cacho') return <g className="nv-fio" fill="none"><circle cx="-8" cy="-42" r="6" /><circle cx="4" cy="-45" r="7" /><circle cx="14" cy="-39" r="5" /></g>;
  if (t === 'franja') return <path className="nv-fio" d="M-20 -26Q-14 -14 -16 -8M-12 -30Q-6 -16 -8 -10M-4 -32Q2 -18 0 -11M4 -32Q9 -18 7 -11M12 -30Q16 -16 14 -9M19 -26Q22 -16 20 -10" />;
  return <path className="nv-fio" d="M-6 -34Q-2 -48 12 -50M0 -35Q6 -46 18 -45" />;
}

function Olhos({ o, humor }: { o: Avatar['olhos']; humor: HumorNovelo }) {
  const lado = humor === 'esperando' ? 3 : 0;
  if (humor === 'feliz') return <g className="nv-olhos"><path className="nv-tampa" d="M-17 -4Q-12 -10 -7 -4M7 -4Q12 -10 17 -4" /></g>;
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

function Acessorio({ a }: { a: Avatar['acessorio'] }) {
  switch (a) {
    case 'oculos': return <g className="nv-ac-linha" fill="none"><circle cx="-12" cy="-3" r="9" /><circle cx="12" cy="-3" r="9" /><path d="M-3 -4Q0 -6 3 -4M-21 -4L-30 -7M21 -4L30 -7" /></g>;
    case 'bone': return <g><path className="nv-ac" d="M-24 -26Q-22 -48 0 -48Q22 -48 24 -26Z" /><path className="nv-ac-escuro" d="M8 -27Q30 -30 40 -24Q30 -21 8 -24Z" /><circle className="nv-ac-escuro" cx="0" cy="-48" r="2.5" /></g>;
    case 'gravata': return <g><path className="nv-ac" d="M-4 26L4 26L6 30L2 33L7 46L0 52L-7 46L-2 33L-6 30Z" /></g>;
    case 'fone': return <g><path className="nv-ac-linha" fill="none" strokeWidth="4" d="M-30 -6Q-32 -46 0 -46Q32 -46 30 -6" /><rect className="nv-ac" x="-38" y="-12" width="10" height="16" rx="4" /><rect className="nv-ac" x="28" y="-12" width="10" height="16" rx="4" /><path className="nv-ac-linha" fill="none" d="M-33 4Q-30 18 -12 20" /><circle className="nv-ac-escuro" cx="-11" cy="20" r="2.4" /></g>;
    case 'capacete': return <g><path className="nv-ac-amarelo" d="M-27 -24Q-26 -50 0 -50Q26 -50 27 -24Z" /><rect className="nv-ac-amarelo" x="-32" y="-26" width="64" height="6" rx="3" /><path className="nv-ac-escuro" d="M-2 -50L-2 -26M2 -50L2 -26" opacity=".25" /></g>;
    case 'lupa': return <g className="nv-lupa"><path className="nv-ac-escuro" strokeWidth="5" d="M46 30L56 42" stroke="currentColor" /><circle className="nv-vidro" cx="40" cy="22" r="10" /></g>;
    case 'cracha': return <g><path className="nv-ac-linha" fill="none" d="M-10 22L0 30L10 22" /><rect className="nv-cracha" x="-9" y="29" width="18" height="22" rx="3" /><rect className="nv-ac" x="-5" y="33" width="10" height="7" rx="2" /><path className="nv-ac-linha" d="M-5 44H5M-5 47H2" /></g>;
    default: return null;
  }
}

/** Desenho em SVG: usado quando não há WebGL (e nas miniaturas de impressão). */
export const NoveloAvatarSvg = memo(function NoveloAvatarSvg({ a, tam = 64, humor = 'parado', titulo }: { a: Avatar; tam?: number; humor?: HumorNovelo; titulo?: string }) {
  const comp = [6, 9, 13][a.comprimento - 1];
  const pelo = useMemo(() => ({ fundo: fios(54, 26, comp + 3, 1.4), frente: fios(46, 22, comp, 1.8, 0.5), brilho: fios(14, 14, comp * 0.6, 1.2, 0.25) }), [comp]);
  return (
    <svg className={`nv-av pc-${a.pelo} h-${humor}`} width={tam} height={tam} viewBox="-60 -62 120 124" role="img" aria-label={titulo ?? 'Novelo'}>
      <ellipse className="nv-sombra" cx="0" cy="54" rx="26" ry="4" />
      <g className="nv-corpo">
        <ellipse className="nv-pe" cx="-12" cy="43" rx="8" ry="5" /><ellipse className="nv-pe" cx="12" cy="43" rx="8" ry="5" />
        <path className="nv-fio nv-fio-fundo" d={pelo.fundo} />
        <circle className="nv-bola" r="31" />
        <path className="nv-fio nv-fio-frente" d={pelo.frente} />
        <path className="nv-fio nv-fio-brilho" d={pelo.brilho} transform="translate(-8 -10)" />
        <Topete t={a.topete} />
        {a.bochecha && <><ellipse className="nv-bochecha" cx="-20" cy="8" rx="5" ry="3" /><ellipse className="nv-bochecha" cx="20" cy="8" rx="5" ry="3" /></>}
        <Olhos o={a.olhos} humor={humor} />
        <path className="nv-boca" d={humor === 'triste' ? 'M-5 13Q0 9 5 13' : humor === 'feliz' ? 'M-7 9Q0 18 7 9Z' : 'M-5 10Q0 14 5 10'} />
        <Acessorio a={a.acessorio} />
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
  const chave = `${a.pelo}|${a.comprimento}|${a.olhos}|${a.acessorio}|${a.topete}|${a.bochecha}|${a.bicho}|${a.forma}|${a.textura}|${a.sobrancelha}|${a.barriga}|${tam}`;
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
