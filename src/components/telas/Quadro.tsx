/**
 * A página do projeto dentro do Editor de telas (0.42). No app é um navegador de verdade no endereço do próprio
 * computador; na versão web é o exemplo. Ela abre na largura do aparelho escolhido e é reduzida para caber.
 */
import { createElement, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { desktop } from '../../platform';
import type { Sessao } from '../../data/telas/sessao';
import { levar } from '../../data/paginaDentro';
import { FaixaNavegador, useNumeroDaPagina } from '../FaixaNavegador';
import { enderecoLocal } from '../../data/telas/gente';
import { porExemplo } from './sessoes';

type Navegador = HTMLElement & { executeJavaScript: (c: string) => Promise<unknown>; getURL: () => string; getWebContentsId: () => number; reloadIgnoringCache: () => void; loadURL: (u: string) => Promise<void> };
const MARCA = '__TELAS__';

type Props = {
  s: Sessao; url: string; largura: number; altura: number; escala: number; /** A pessoa está puxando uma alça da página. */ puxando: boolean; aoTocar: () => void; aoFalhar: () => void;
  /** A pessoa foi para outra tela do projeto por dentro da página. */ aoNavegar: (url: string) => void; /** A página saiu do computador (um login, um link): o endereço de fora, ou vazio quando voltou. */ aoFora: (url: string) => void;
};
export function Quadro({ s, url, largura, altura, escala, puxando, aoTocar, aoFalhar, aoNavegar, aoFora }: Props) {
  const caixa = useRef<HTMLElement | null>(null), primeiro = useRef(url), abertura = useRef(url), fn = useRef({ aoTocar, aoFalhar, aoNavegar, aoFora }); fn.current = { aoTocar, aoFalhar, aoNavegar, aoFora };
  // só o endereço deste computador é tela do projeto: o de fora não é lembrado nem editado
  const foi = useCallback((u: string) => { if (!/^https?:/.test(u)) return; if (!enderecoLocal(u)) { fn.current.aoFora(u); return; } fn.current.aoFora(''); if (u === primeiro.current) return; primeiro.current = u; fn.current.aoNavegar(u); }, []);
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
  // o mesmo navegador vai para o endereço novo. O pedido pode chegar com a página ainda nascendo: ele espera por ela
  useEffect(() => { if (url === primeiro.current) return; primeiro.current = url; const w = caixa.current; if (!w) return; if (w instanceof HTMLIFrameElement) w.src = url; else levar(w as Navegador, url); }, [url]);

  useLayoutEffect(() => {
    const w = caixa.current as Navegador | null; if (!w || !desktop) return; let meu = 0;
    const aqui = () => { try { return !!enderecoLocal(w.getURL()); } catch { return false; } };
    const pronto = () => {
      // a página saiu do computador (um login, um link para fora): o editor não entra nela, e nada do que ela diz vale
      if (!aqui()) { s.ligar(null); return; }
      // Ctrl+S, Ctrl+Z e Ctrl+Y apertados dentro da página: quem conta é o trama, que vê o teclado antes dela
      try { const id = w.getWebContentsId(); if (id !== meu) { meu = id; void desktop?.live.teclas?.(id, true).catch(() => undefined); } } catch { /* a página ainda não tem número */ }
      // sem o cache: um servidor de arquivos simples não diz que o estilo mudou, e a tela mostraria o código de antes
      s.ligar({ rodar: (c) => (aqui() ? w.executeJavaScript(c) : Promise.resolve(null)), url: () => w.getURL(), recarregar: () => w.reloadIgnoringCache() }); void s.carregou();
    };
    const fala = (e: Event) => { const m = (e as Event & { message?: string }).message ?? ''; if (!m.startsWith(MARCA) || !aqui()) return; let o: unknown = null; try { o = JSON.parse(m.slice(MARCA.length)); } catch { /* não era nosso */ } s.aviso(o); };
    const falhou = (e: Event) => { const x = e as Event & { errorCode?: number; isMainFrame?: boolean }; if (x.isMainFrame && x.errorCode !== -3) fn.current.aoFalhar(); }, toca = () => fn.current.aoTocar();
    const andou = (e: Event) => { const x = e as Event & { url?: string; isMainFrame?: boolean }; if (x.isMainFrame === false) return; const u = x.url ?? ''; if (/^https?:/.test(u) && !enderecoLocal(u)) s.ligar(null); foi(u); };
    const semTeclas = desktop.live.aoTeclar?.((id, k) => { if (id === meu && aqui()) void s.atalho(k); });
    w.addEventListener('did-navigate', andou); w.addEventListener('did-navigate-in-page', andou); w.addEventListener('dom-ready', pronto); w.addEventListener('console-message', fala); w.addEventListener('did-fail-load', falhou); w.addEventListener('focus', toca);
    return () => { w.removeEventListener('did-navigate', andou); w.removeEventListener('did-navigate-in-page', andou); w.removeEventListener('dom-ready', pronto); w.removeEventListener('console-message', fala); w.removeEventListener('did-fail-load', falhou); w.removeEventListener('focus', toca); semTeclas?.(); if (meu) void desktop?.live.teclas?.(meu, false).catch(() => undefined); s.ligar(null); };
  }, [s, foi]);
  useLayoutEffect(() => {
    if (desktop) return; const f = caixa.current as HTMLIFrameElement | null; if (!f) return;
    const abriu = () => {
      // o exemplo mora neste mesmo endereço. Outra página aqui dentro não é a do trama: o editor não entra
      const w = f.contentWindow as (Window & { eval: (c: string) => unknown }) | null; let onde = ''; try { onde = w?.location.href ?? ''; } catch { /* página de outro lugar: nem o endereço dá para ler */ }
      if (!w || !onde || onde === 'about:blank') return; if (new URL(onde).origin !== window.location.origin) { s.ligar(null); return; }
      if (onde !== primeiro.current) { primeiro.current = onde; fn.current.aoNavegar(onde); } porExemplo(w); s.ligar({ rodar: async (c) => w.eval(c), url: () => w.location.href, recarregar: () => w.location.reload() }); void s.carregou();
    };
    const fala = (e: MessageEvent) => { if (e.source !== f.contentWindow || e.origin !== window.location.origin) return; const o = (e.data as { __telas?: { t?: unknown } } | null)?.__telas; if (!o) return; if (o.t === 'escolheu') fn.current.aoTocar(); s.aviso(o); };
    f.addEventListener('load', abriu); window.addEventListener('message', fala); if (f.contentDocument?.readyState === 'complete') abriu();
    return () => { f.removeEventListener('load', abriu); window.removeEventListener('message', fala); s.ligar(null); };
  }, [s]);

  const estilo = { width: largura, height: altura, transform: escala === 1 ? undefined : `scale(${escala})` }, num = useNumeroDaPagina(caixa);
  return desktop
    ? <>{createElement('webview', { ref: guardar, src: abertura.current, partition: 'persist:trama-local', className: 'tl-web', style: estilo, 'aria-label': 'A tela do projeto' })}<FaixaNavegador id={num} /></>
    : <iframe ref={guardar} className="tl-web" src={abertura.current} title="A tela de exemplo" style={estilo} />;
}
