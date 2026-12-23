/**
 * A página do projeto dentro do Editor de telas (0.42). No app é um navegador de verdade no endereço do próprio
 * computador; na versão web é o exemplo. Ela abre na largura do aparelho escolhido e é reduzida para caber.
 */
import { createElement, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { desktop } from '../../platform';
import type { Sessao } from '../../data/telas/sessao';
import type { Aviso } from '../../data/telas/pagina';
import { porExemplo } from './sessoes';

type Navegador = HTMLElement & { executeJavaScript: (c: string) => Promise<unknown>; getURL: () => string; reloadIgnoringCache: () => void; loadURL: (u: string) => Promise<void> };
const MARCA = '__TELAS__';

type Props = { s: Sessao; url: string; largura: number; altura: number; escala: number; /** A pessoa está puxando uma alça da página. */ puxando: boolean; aoTocar: () => void; aoFalhar: () => void; /** A pessoa foi para outra tela por dentro da página. */ aoNavegar: (url: string) => void };
export function Quadro({ s, url, largura, altura, escala, puxando, aoTocar, aoFalhar, aoNavegar }: Props) {
  const caixa = useRef<HTMLElement | null>(null), primeiro = useRef(url), abertura = useRef(url), fn = useRef({ aoTocar, aoFalhar, aoNavegar }); fn.current = { aoTocar, aoFalhar, aoNavegar };
  const foi = useCallback((u: string) => { if (!/^https?:/.test(u) || u === primeiro.current) return; primeiro.current = u; fn.current.aoNavegar(u); }, []);
  const guardar = useCallback((e: HTMLElement | null) => { caixa.current = e; }, []);
  useEffect(() => { s.escala(escala); }, [s, escala]);
  // puxou para fora da página, por cima do painel ou do código: lá quem vê o mouse é o trama, e ele continua o puxão
  useEffect(() => {
    if (!puxando) return; let quadro = 0, u: PointerEvent | null = null;
    const manda = (fim: boolean) => { const r = caixa.current?.getBoundingClientRect(); if (r && u) s.arrasta((u.clientX - r.left) / escala, (u.clientY - r.top) / escala, u.altKey, u.shiftKey, fim); };
    const anda = (e: PointerEvent) => { u = e; if (!e.buttons) { cancelAnimationFrame(quadro); manda(true); } else if (!quadro) quadro = requestAnimationFrame(() => { quadro = 0; manda(false); }); };
    window.addEventListener('pointermove', anda, true); window.addEventListener('pointerup', anda, true);
    return () => { cancelAnimationFrame(quadro); window.removeEventListener('pointermove', anda, true); window.removeEventListener('pointerup', anda, true); };
  }, [puxando, s, escala]);
  // o mesmo navegador vai para o endereço novo
  useEffect(() => { if (url === primeiro.current) return; primeiro.current = url; const w = caixa.current; if (!w) return; if (w instanceof HTMLIFrameElement) w.src = url; else void (w as Navegador).loadURL(url).catch(() => undefined); }, [url]);

  useLayoutEffect(() => {
    const w = caixa.current as Navegador | null; if (!w || !desktop) return;
    // sem o cache: um servidor de arquivos simples não diz que o estilo mudou, e a tela mostraria o código de antes
    const pronto = () => { s.ligar({ rodar: (c) => w.executeJavaScript(c), url: () => w.getURL(), recarregar: () => w.reloadIgnoringCache() }); void s.carregou(); };
    const fala = (e: Event) => { const m = (e as Event & { message?: string }).message ?? ''; if (m.startsWith(MARCA)) try { s.aviso(JSON.parse(m.slice(MARCA.length)) as Aviso); } catch { /* não era nosso */ } };
    const falhou = (e: Event) => { const x = e as Event & { errorCode?: number; isMainFrame?: boolean }; if (x.isMainFrame && x.errorCode !== -3) fn.current.aoFalhar(); }, toca = () => fn.current.aoTocar(), andou = (e: Event) => { const x = e as Event & { url?: string; isMainFrame?: boolean }; if (x.isMainFrame !== false) foi(x.url ?? ''); };
    w.addEventListener('did-navigate', andou); w.addEventListener('did-navigate-in-page', andou); w.addEventListener('dom-ready', pronto); w.addEventListener('console-message', fala); w.addEventListener('did-fail-load', falhou); w.addEventListener('focus', toca);
    return () => { w.removeEventListener('did-navigate', andou); w.removeEventListener('did-navigate-in-page', andou); w.removeEventListener('dom-ready', pronto); w.removeEventListener('console-message', fala); w.removeEventListener('did-fail-load', falhou); w.removeEventListener('focus', toca); s.ligar(null); };
  }, [s, foi]);
  useLayoutEffect(() => {
    if (desktop) return; const f = caixa.current as HTMLIFrameElement | null; if (!f) return;
    const abriu = () => {
      const w = f.contentWindow as (Window & { eval: (c: string) => unknown }) | null; if (!w || w.location.href === 'about:blank') return;
      foi(w.location.href); porExemplo(w); s.ligar({ rodar: async (c) => w.eval(c), url: () => w.location.href, recarregar: () => w.location.reload() }); void s.carregou();
    };
    const fala = (e: MessageEvent) => { const o = (e.data as { __telas?: Aviso } | null)?.__telas; if (o && e.source === f.contentWindow) { if (o.t === 'escolheu') fn.current.aoTocar(); s.aviso(o); } };
    f.addEventListener('load', abriu); window.addEventListener('message', fala); if (f.contentDocument?.readyState === 'complete') abriu();
    return () => { f.removeEventListener('load', abriu); window.removeEventListener('message', fala); s.ligar(null); };
  }, [s, foi]);

  const estilo = { width: largura, height: altura, transform: escala === 1 ? undefined : `scale(${escala})` };
  return desktop
    ? createElement('webview', { ref: guardar, src: abertura.current, partition: 'persist:trama-local', className: 'tl-web', style: estilo, 'aria-label': 'A tela do projeto' })
    : <iframe ref={guardar} className="tl-web" src={abertura.current} title="A tela de exemplo" style={estilo} />;
}
