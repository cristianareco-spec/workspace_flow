/**
 * Navegador dentro do trama (0.32): links abrem num painel ao lado, sem sair do app.
 * Dá para expandir para a tela toda, colocar a página no quadro como Tela ao vivo,
 * ou mandar para a janela separada do navegador (como era antes).
 */
import { createElement, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import { Icon } from './ui';
import { levar } from '../data/paginaDentro';
import { comPlano } from '../data/planos';
import { desktop } from '../platform';
import { EsqueletoNavegador } from './agentes/Esqueleto';
import { FaixaNavegador, linksNaPagina, receberAviso } from './FaixaNavegador';

type Modo = 'lado' | 'cheio';
const LS = 'trama:nav:modo';
const modoSalvo = (): Modo => { try { return localStorage.getItem(LS) === 'cheio' ? 'cheio' : 'lado'; } catch { return 'lado'; } };

export const useNavDentro = create<{ url: string | null; modo: Modo; temQuadro: boolean; abrir: (url?: string) => void; fechar: () => void; setModo: (m: Modo) => void }>((set) => ({
  url: null, modo: modoSalvo(), temQuadro: false,
  abrir: (url) => set({ url: url || 'https://www.google.com' }),
  fechar: () => set({ url: null }),
  setModo: (modo) => { try { localStorage.setItem(LS, modo); } catch { /* sem armazenamento */ } set({ modo }); },
}));

const soWeb = (u: string) => /^https?:\/\//i.test(u);
/** Abre um link sem sair do trama (no app de desktop) ou em nova aba (na web). Só http e https. */
export function abrirLink(url?: string) {
  if (url && !soWeb(url)) return;
  if (desktop) useNavDentro.getState().abrir(url);
  else if (url) window.open(url, '_blank', 'noopener');
}
// O que cada página de dentro conta: a faixa dela, ou um link que pede outra aba (sem dono, abre aqui na gaveta).
desktop?.browser?.onPagina?.((a) => receberAviso(a, abrirLink));
function normUrl(s: string) {
  const t = s.trim();
  if (!t) return '';
  if (soWeb(t)) return t;
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/.test(t)) return `http://${t}`;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(t)) return `https://${t}`;
  return `https://www.google.com/search?q=${encodeURIComponent(t)}`;
}
type Wv = HTMLElement & { loadURL: (u: string) => Promise<void>; getURL: () => string; getTitle: () => string; goBack: () => void; goForward: () => void; reload: () => void; canGoBack: () => boolean; canGoForward: () => boolean; getWebContentsId: () => number };

export function NavDentro() {
  const { url, modo, temQuadro, fechar, setModo } = useNavDentro();
  const wv = useRef<Wv | null>(null), navigate = useNavigate();
  const primeira = useRef('');
  const [end, setEnd] = useState('');
  /** A pessoa está no campo do endereço: a página que termina de carregar não escreve por cima do que ela digita. */
  const digitando = useRef(false);
  const [st, setSt] = useState({ back: false, fwd: false, load: false, titulo: '' });
  // A primeira página já apareceu? Até lá, o esqueleto da página cobre o espaço em branco.
  const [abriu, setAbriu] = useState(false);
  /** O número da página, quando ela nasce: é por ele que os avisos dela chegam. */
  const [num, setNum] = useState<number | null>(null);
  useEffect(() => (num == null ? undefined : linksNaPagina(num, (u) => { if (wv.current) levar(wv.current, u); })), [num]);
  useEffect(() => {
    digitando.current = false; if (!url) { primeira.current = ''; setAbriu(false); setNum(null); return; }
    setEnd(url);
    if (!primeira.current) { primeira.current = url; return; }
    if (wv.current) levar(wv.current, url);
  }, [url]);
  useEffect(() => {
    if (!url) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !/INPUT|TEXTAREA/.test((e.target as HTMLElement)?.tagName ?? '')) { if (modo === 'cheio') setModo('lado'); else fechar(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [url, modo, setModo, fechar]);
  if (!url || !desktop) return null;
  const liga = (el: HTMLElement | null) => {
    if (!el || wv.current === el) return;
    const w = el as Wv; wv.current = w;
    const sync = () => { try { setNum(w.getWebContentsId()); if (!digitando.current) setEnd(w.getURL()); setSt((s) => ({ ...s, back: w.canGoBack(), fwd: w.canGoForward(), titulo: w.getTitle() })); } catch { /* carregando */ } };
    w.addEventListener('did-navigate', sync); w.addEventListener('did-navigate-in-page', sync); w.addEventListener('dom-ready', sync);
    w.addEventListener('did-start-loading', () => setSt((s) => ({ ...s, load: true })));
    w.addEventListener('did-stop-loading', () => { setSt((s) => ({ ...s, load: false })); setAbriu(true); sync(); });
  };
  const atual = () => { try { return wv.current?.getURL() || url; } catch { return url; } };
  const ir = (raw: string) => { digitando.current = false; const u = normUrl(raw); if (u) { setEnd(u); if (wv.current) levar(wv.current, u); } };
  const noQuadro = () => { window.dispatchEvent(new CustomEvent('trama:link-no-quadro', { detail: { url: atual(), titulo: st.titulo } })); fechar(); };
  /** A página aberta vai para o Debug pelo endereço, sem a busca dela, que pode trazer um código de acesso. A entrada daqui não vai junto. */
  const noDebug = () => { let u: URL; try { u = new URL(atual()); } catch { return; } comPlano('dev', () => { fechar(); navigate(`/debug?novo=${encodeURIComponent(u.origin + u.pathname)}`); }); };
  return (
    <aside className={`navd ${modo}`} role="dialog" aria-label="Navegador dentro do trama">
      <div className="navd-bar">
        <button className="btn i g sm" aria-label="Voltar" disabled={!st.back} onClick={() => wv.current?.goBack()}><Icon name="back" /></button>
        <button className="btn i g sm" aria-label="Avançar" disabled={!st.fwd} onClick={() => wv.current?.goForward()}><Icon name="fwd" /></button>
        <button className="btn i g sm" aria-label="Recarregar" onClick={() => wv.current?.reload()}><Icon name="reload" /></button>
        <form className="navd-end" onSubmit={(e) => { e.preventDefault(); ir(end); }}>
          <Icon name={end.startsWith('https:') ? 'lock' : 'globe'} />
          <input value={end} onChange={(e) => { digitando.current = true; setEnd(e.target.value); }} onFocus={(e) => { digitando.current = true; e.target.select(); }} onBlur={() => { if (digitando.current) { digitando.current = false; setEnd(atual()); } }} aria-label="Endereço" spellCheck={false} placeholder="Endereço ou pesquisa" />
          {st.load && <span className="esq-carga" role="status" aria-label="Carregando a página" />}
        </form>
        {temQuadro && <button className="btn g sm" onClick={noQuadro} title="Vira uma Tela ao vivo no quadro, com explicações e treinamento"><Icon name="monitor" />No quadro</button>}
        <button className="btn i g sm" aria-label="Caçar problemas neste sistema" title="Debug: abre cada tela deste sistema e procura o que está quebrado" onClick={noDebug}><Icon name="debug" /></button>
        <button className="btn i g sm" aria-label={modo === 'cheio' ? 'Encolher para o lado' : 'Expandir'} title={modo === 'cheio' ? 'Encolher para o lado' : 'Expandir para a tela toda'} onClick={() => setModo(modo === 'cheio' ? 'lado' : 'cheio')}><Icon name={modo === 'cheio' ? 'panel' : 'fit'} /></button>
        <button className="btn i g sm" aria-label="Abrir em janela separada" title="Abrir em janela separada" onClick={() => { void desktop!.browser.open(atual()); fechar(); }}><Icon name="open" /></button>
        <button className="btn i g sm" aria-label="Fechar navegador" onClick={fechar}><Icon name="x" /></button>
      </div>
      <div className="navd-corpo">
        {createElement('webview', { ref: liga, src: primeira.current || url, partition: 'persist:trama-navegador', className: 'navd-web' })}
        {st.load && !abriu && <EsqueletoNavegador sobre />}
        <FaixaNavegador id={num} />
      </div>
    </aside>
  );
}
