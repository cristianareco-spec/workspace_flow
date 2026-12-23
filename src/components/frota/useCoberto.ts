/**
 * A conversa com a IA divide a tela com a Frota. Aqui se mede quanto ela cobre, só depois que ela para e que a pessoa
 * solta o mouse, e as peças que flutuam deslizam do lugar de antes para o novo. As contas são de src/data/frotaEspaco.ts.
 */
import { createContext, useLayoutEffect, useRef, useState } from 'react';
import { coberto, NADA, type Coberto } from '../../data/frotaEspaco';
import { useChatUI } from '../ChatDock';
import { useQuieto } from '../useQuieto';

export const CobertoCtx = createContext<Coberto>(NADA);
/** Com o botão do mouse apertado, nada sai do lugar embaixo da mão da pessoa. */
export const mao = { apertada: false };
const PECAS = '.fr-comando, .pd-percurso, .tt-onde, .com-abas > :not(.tt-onde), .tt-zoom, .tt-avisos, .pd-lado, .pd-lado-b, .jn', ASSENTA = 340, PASSO = 50; // ms

/** Quanto a conversa cobre deste pedaço da tela, ou da janela inteira. */
export function useCoberto(alvo: HTMLElement | 'janela' | null): Coberto {
  const [c, setC] = useState(NADA), quieto = useQuieto(), ref = useRef({ c, quieto, foto: null as Map<Element, DOMRect> | null });
  ref.current.quieto = quieto;
  useLayoutEffect(() => {
    if (!alvo) return;
    const r = ref.current; let relogio = 0, prazo = 0, abre = 0, espera = false, antes: DOMRect | undefined;
    const mede = (chegou = false) => {
      if (mao.apertada) { espera = true; return; }
      const palco = alvo === 'janela' ? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight } : alvo.getBoundingClientRect(), aberta = useChatUI.getState().open, conversa = aberta ? document.querySelector('.chat-dock')?.getBoundingClientRect() : undefined;
      // num computador lento a mola dela demora mais: só vale o lugar em que ela já parou
      const parou = !aberta || (!!conversa && !!antes && Math.abs(conversa.left - antes.left) + Math.abs(conversa.right - antes.right) < 0.5); antes = conversa;
      if (!parou && !chegou) { daqui(PASSO); return; }
      const n = coberto(palco, conversa);
      if (Math.abs(n.esq - r.c.esq) < 4 && Math.abs(n.dir - r.c.dir) < 4) return;
      if (!chegou) {
        if (alvo !== 'janela' && !r.quieto) r.foto = new Map([...alvo.querySelectorAll(PECAS)].map((e) => [e, e.getBoundingClientRect()]));
        // as peças passam por baixo do cursor: o segundo clique de um clique duplo não pode cair em outro botão
        document.body.setAttribute('data-abrindo', ''); window.clearTimeout(abre); abre = window.setTimeout(() => document.body.removeAttribute('data-abrindo'), 500);
      }
      setC(r.c = n);
    };
    const daqui = (ms: number) => { prazo = Math.max(prazo, performance.now() + ms); window.clearTimeout(relogio); relogio = window.setTimeout(mede, prazo - performance.now()); };
    const larga = () => { mao.apertada = false; if (espera) { espera = false; daqui(60); } };
    const ouve: [string, (e: Event) => void][] = [['pointerdown', () => { mao.apertada = true; }], ['pointerup', larga], ['pointercancel', larga], ['blur', (e) => { if (e.target === window) larga(); }], ['resize', () => daqui(180)],
      // soltou fora da janela ou na barra de rolagem: ninguém avisa, e o próximo movimento já vem sem botão
      ['pointermove', (e) => { if (mao.apertada && !(e as PointerEvent).buttons) larga(); }]];
    mede(true);
    for (const [n, f] of ouve) window.addEventListener(n, f, true);
    const tira = useChatUI.subscribe((s, a) => { if (s.open !== a.open || s.lugar !== a.lugar) daqui(s.open ? ASSENTA - PASSO : ASSENTA); }), o = new ResizeObserver(() => daqui(180)); if (alvo !== 'janela') o.observe(alvo);
    return () => { for (const [n, f] of ouve) window.removeEventListener(n, f, true); tira(); o.disconnect(); window.clearTimeout(relogio); window.clearTimeout(abre); document.body.removeAttribute('data-abrindo'); mao.apertada = false; };
  }, [alvo]);

  // com tudo no lugar novo, as janelas também, cada peça parte de onde estava; a barra, que é presa pelo meio, muda também de largura
  useLayoutEffect(() => {
    const f = ref.current.foto; ref.current.foto = null; if (!f) return;
    let l: Animation[] = [];
    const h = requestAnimationFrame(() => {
      l = [...f].flatMap(([e, a]) => {
        const b = e.getBoundingClientRect(), barra = e.matches('.fr-comando'), x = barra ? (a.left + a.right - b.left - b.right) / 2 : a.left - b.left, y = a.top - b.top, largo = (w: number) => (barra ? { width: `${w}px`, minWidth: 0 } : {});
        return b.width && Math.hypot(x, y) > 1 ? [e.animate([{ translate: `${x}px ${y}px`, ...largo(a.width) }, { translate: '0 0', ...largo(b.width) }], { duration: 320, easing: 'cubic-bezier(.3, 0, .1, 1)' })] : [];
      });
    });
    return () => { cancelAnimationFrame(h); for (const a of l) a.cancel(); };
  }, [c]);
  return c;
}
