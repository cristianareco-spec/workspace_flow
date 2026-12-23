/**
 * O fio entre o que a pessoa mexe na tela e a linha do código que muda (0.42). Ele acompanha a página rolando, a janela
 * andando e o código trocando, e a luz da marca passa a cada mudança.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { Sessao } from '../../data/telas/sessao';
import { useAbertos } from '../../data/frotaAbertos';
import { useQuieto } from '../useQuieto';

type Props = { /** A janela Telas. */ id: string; s: Sessao; /** A página já reduzida, na janela. */ folha: RefObject<HTMLElement | null>; /** O que corta a página: a parte da janela em que ela aparece. */ palco: RefObject<HTMLElement | null>; escala: number; pulso: number; mudou: boolean; /** Onde o fio é desenhado quando o código está solto. */ area: HTMLElement | null; z: number };
export function Fio({ id, s, folha, palco, escala, pulso, mudou, area, z }: Props) {
  const svg = useRef<SVGSVGElement>(null), ultimo = useRef(''), quieto = useQuieto(), e = useRef(escala); e.current = escala;
  useEffect(() => {
    let quadro = 0, ate = 0;
    const desenha = () => {
      const g = svg.current, caixa = s.vista().el?.caixa, alvo = document.querySelector(`[data-codigo-de="${id}"] [data-fio]`), lista = alvo?.closest('.tc-linhas'), f = folha.current?.getBoundingClientRect(), p = palco.current?.getBoundingClientRect(), b = g?.parentElement?.getBoundingClientRect(); if (!g) return;
      const nao = () => { if (ultimo.current) { ultimo.current = ''; g.classList.remove('v'); } }; if (!caixa || !alvo || !lista || !f || !p || !b) { nao(); return; }
      const c = { x: f.left + caixa.x * e.current, y: f.top + caixa.y * e.current, w: caixa.w * e.current, h: caixa.h * e.current }, l = lista.getBoundingClientRect(), r = alvo.getBoundingClientRect(), x = (n: number) => Math.max(p.left + 6, Math.min(p.right - 6, n));
      // rolou para fora: não há de onde o fio sair
      if (c.y + c.h < p.top || c.y > p.bottom || c.x + c.w < p.left || c.x > p.right) { nao(); return; }
      const aEsquerda = l.left + l.width / 2 < c.x + c.w / 2, x1 = x(aEsquerda ? c.x - 5 : c.x + c.w + 5) - b.left, y1 = Math.max(p.top + 6, Math.min(p.bottom - 6, c.y + c.h / 2)) - b.top, y = r.top + r.height / 2, y2 = Math.max(l.top + 8, Math.min(l.bottom - 8, y)) - b.top, x2 = (aEsquerda ? l.right - 6 : l.left + 7) - b.left;
      // a janela do código está em cima do elemento: um fio aqui só cortaria a leitura
      const j = area && alvo.closest('.jn')?.getBoundingClientRect(); if (j && x1 + b.left > j.left - 4 && x1 + b.left < j.right + 4 && y1 + b.top > j.top - 4 && y1 + b.top < j.bottom + 4) { nao(); return; }
      const lado = aEsquerda ? -1 : 1, d = Math.max(26, Math.min(170, Math.abs(x2 - x1) * 0.55)), n = (v: number) => v.toFixed(1), t = `M${n(x1)} ${n(y1)}C${n(x1 + d * lado)} ${n(y1)} ${n(x2 - d * lado)} ${n(y2)} ${n(x2)} ${n(y2)}`; if (t === ultimo.current) return; ultimo.current = t;
      for (const i of g.querySelectorAll('path')) i.setAttribute('d', t); const q = g.querySelector('circle')!; q.setAttribute('cx', n(x2)); q.setAttribute('cy', n(y2)); g.classList.add('v'); g.classList.toggle('longe', Math.abs(y - b.top - y2) > 12);
    };
    // desenha só enquanto alguma coisa se move: parado, não gasta nada
    const laco = () => { desenha(); quadro = performance.now() < ate ? requestAnimationFrame(laco) : 0; }, mexe = () => { ate = performance.now() + 480; if (!quadro) quadro = requestAnimationFrame(laco); }, arrasta = (m: PointerEvent) => { if (m.buttons) mexe(); };
    const sai = [s.assinar(mexe), useAbertos.subscribe(mexe)], o = new ResizeObserver(mexe); if (palco.current) o.observe(palco.current); if (folha.current) o.observe(folha.current);
    window.addEventListener('scroll', mexe, true); window.addEventListener('resize', mexe); window.addEventListener('pointermove', arrasta); mexe();
    return () => { cancelAnimationFrame(quadro); ultimo.current = ''; for (const f of sai) f(); o.disconnect(); window.removeEventListener('scroll', mexe, true); window.removeEventListener('resize', mexe); window.removeEventListener('pointermove', arrasta); };
  }, [id, s, folha, palco, area]);
  const desenho = (
    <svg ref={svg} className={`tl-fio${mudou ? ' mudou' : ''}`} style={area ? { zIndex: z } : undefined} aria-hidden>
      <path />{!quieto && pulso > 0 && <path key={pulso} className="tt-luz" pathLength={1} ref={(p) => p?.setAttribute('d', ultimo.current)} />}<circle r="5" />
    </svg>
  );
  return area ? createPortal(desenho, area) : desenho;
}
