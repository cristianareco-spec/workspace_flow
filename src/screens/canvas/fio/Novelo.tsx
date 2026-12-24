/**
 * O novelo que puxa o fio (0.43). Rolando é uma bola de lã, que diminui conforme o fio corre; parado é a pelúcia, sentada na
 * borda do elemento. A laçada é o mesmo fio dando a volta no elemento em que ele parou. Nada aqui recebe clique.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ViewportPortal } from '@xyflow/react';
import { NoveloAvatar } from '../../../components/NoveloAvatar';
import { macio, porcao } from '../../../data/puxarFio';
import type { Avatar } from '../../../data/novelos';
import { andou, useFio, type Trecho } from './estado';

export type Caixa = { x: number; y: number; w: number; h: number };
/** O novelo da marca: coral, sem objeto na mão. */
const GUIA: Avatar = { pelo: 'coral', comprimento: 2, olhos: 'brilho', acessorio: 'nenhum', topete: 'liso', bochecha: true, bicho: 'novelo', forma: 'bola', textura: 'pelucia', sobrancelha: 'doce', barriga: false };
const TAM = 54, RAIO = 15, ABRE = 200;
/** Senta na borda de cima, perto do canto direito; em elemento estreito, no meio. */
export const assento = (c: Caixa): [number, number] => [c.x + c.w - Math.min(30, c.w / 2), c.y + 3];

/** A bola de lã, com a luz parada e as voltas girando por dentro. */
export const Bola = ({ tam = 30 }: { tam?: number }) => (
  <span className="pf-bola" style={{ width: tam, height: tam }} aria-hidden>
    <svg className="pf-voltas" viewBox="-17 -17 34 34"><path d="M-17 -5C-8 -13 8 -13 17 -5M-17 2C-8 -6 8 -6 17 2M-15 9C-7 1 7 1 15 9" /><path d="M-7 -15C3 -8 5 6 -3 17M2 -17C12 -8 13 7 6 16" /></svg>
  </span>
);

type P = [number, number];
const entre = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Onde a bola está quando o desenho andou `p`. */
function noTrilho(l: Trecho[], p: number, achado: Map<string, SVGPathElement | null>): P {
  const t = l.find((x) => p <= x.faixa[1]) ?? l[l.length - 1], f = porcao(t.faixa, p);
  if (!t.lig) return entre(t.de, t.ate, f);
  if (!achado.has(t.lig)) achado.set(t.lig, document.querySelector<SVGPathElement>(`.pf-la[data-fio="${CSS.escape(t.lig)}"] .m`));
  const e = achado.get(t.lig);
  if (!e?.isConnected) return entre(t.de, t.ate, f);
  const q = e.getPointAtLength(e.getTotalLength() * (t.volta ? 1 - f : f));
  return [q.x, q.y];
}

export function Novelo({ caixa }: { caixa: (id: string) => Caixa | null }) {
  const plano = useFio((s) => s.plano), esc = useFio((s) => s.esc), corpo = useRef<HTMLDivElement>(null), voltas = useRef<{ em?: P; giro: number }>({ giro: 0 });
  const [rola, setRola] = useState(false), [chegou, setChegou] = useState(0);
  const feliz = !!plano && !rola && chegou === plano.vez && plano.trilho.length > 0;
  useLayoutEffect(() => {
    const e = corpo.current; if (!e || !plano) return;
    const alvo = caixa(plano.casa); if (!alvo) return;
    const fim = assento(alvo), de = voltas.current.em, anda = plano.trilho.length > 0, achado = new Map<string, SVGPathElement | null>();
    const poe = (p: P, tam: number, alto = 0) => { voltas.current.em = p; e.style.transform = `translate(${p[0]}px, ${p[1] - alto}px) scale(${tam})`; };
    const giraAte = (p: P) => { const a = voltas.current.em ?? p, dx = p[0] - a[0], dy = p[1] - a[1]; voltas.current.giro += (Math.hypot(dx, dy) / RAIO) * (Math.abs(dx) > Math.abs(dy) * 0.4 ? Math.sign(dx) : 1) * 57.3; e.style.setProperty('--giro', `${voltas.current.giro}deg`); };
    const pronto = () => { setRola(false); setChegou(plano.vez); poe(fim, 1); };
    if (plano.dura <= 0 || (!anda && (!de || Math.hypot(de[0] - fim[0], de[1] - fim[1]) < 2))) { pronto(); return; }
    setRola(true);
    const [b0, b1] = plano.bola, ponta = anda ? noTrilho(plano.trilho, 0, achado) : fim, inicio = de ?? ponta, salta = Math.min(90, Math.hypot(ponta[0] - inicio[0], ponta[1] - inicio[1]) * 0.35);
    let raf = 0, acabou = 0;
    const passo = () => {
      const agora = performance.now(), p = macio(andou(plano, agora));
      if (agora - plano.t0 < plano.pulo) { // pula do lugar onde estava até a ponta do fio
        const t = macio((agora - plano.t0) / plano.pulo), q = entre(inicio, ponta, t); giraAte(q); poe(q, b0, Math.sin(Math.PI * t) * salta);
      } else if (anda && p < 1) { const q = noTrilho(plano.trilho, p, achado); giraAte(q); poe(q, b0 + (b1 - b0) * p); } else { // sobe na borda e abre
        acabou ||= agora; const t = Math.min(1, (agora - acabou) / ABRE), daqui = anda ? noTrilho(plano.trilho, 1, achado) : fim;
        const q = entre(daqui, fim, macio(t)); giraAte(q); poe(q, b1, Math.sin(Math.PI * t) * 14);
        if (t >= 1) { pronto(); return; }
      }
      raf = requestAnimationFrame(passo);
    };
    passo();
    return () => cancelAnimationFrame(raf);
  }, [plano?.vez]); // eslint-disable-line react-hooks/exhaustive-deps
  // O elemento mudou de lugar ou de tamanho (a IA mexeu, a fase rolou): o novelo sentado vai junto.
  useEffect(() => { const e = corpo.current, c = plano && !rola ? caixa(plano.casa) : null; if (!e || !c || chegou !== plano!.vez) return; const p = assento(c); voltas.current.em = p; e.style.transform = `translate(${p[0]}px, ${p[1]}px) scale(1)`; });
  return (
    <ViewportPortal>
      <div ref={corpo} className="pf-novelo" data-rola={rola || undefined} style={{ '--e': esc, display: plano ? undefined : 'none' } as CSSProperties} aria-hidden>
        <span className="pf-pelucia" style={{ width: TAM, height: TAM }}><NoveloAvatar a={GUIA} tam={TAM} humor={feliz ? 'feliz' : 'parado'} /></span>
        <Bola tam={RAIO * 2} />
      </div>
    </ViewportPortal>
  );
}

/** O fio dá uma laçada no elemento. `depois`: espera a bola chegar. */
export function Laco({ c, esc, depois = 0 }: { c: Caixa; esc: number; depois?: number }) {
  const f = 7 * Math.max(1, esc * 0.8), x = c.x - f, y = c.y - f, w = c.w + f * 2, h = c.h + f * 2, r = Math.min(18, w / 2, h / 2);
  // Começa embaixo do novelo e dá a volta no sentido do relógio.
  const x0 = Math.max(x + r, Math.min(x + w - r, assento(c)[0]));
  const d = `M${x0} ${y}H${x + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${y + h - r}a${r} ${r} 0 0 1 ${-r} ${r}H${x + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  return (
    <ViewportPortal>
      <svg className="pf-laco" style={{ '--e': esc, '--depois': `${depois}ms` } as CSSProperties} aria-hidden>
        <g className="pf-la"><path className="b" d={d} pathLength={1} /><path className="m" d={d} pathLength={1} /><path className="t" d={d} /></g>
      </svg>
    </ViewportPortal>
  );
}
