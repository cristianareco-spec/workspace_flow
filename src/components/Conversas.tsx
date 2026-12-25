/**
 * Painel Conversas: WhatsApp, Telegram, Slack, Discord, Gather, Google Chat, Teams e e-mail abertos
 * ao lado do quadro, logados, enquanto a pessoa monta o fluxo.
 *
 * - No app de desktop cada serviço é a página oficial (web.whatsapp.com, app.slack.com…) num
 *   <webview> do Chromium do trama. O login é o do próprio serviço (QR code no WhatsApp e no
 *   Telegram). O trama nunca vê senha nem lê as mensagens.
 * - As conversas usam uma sessão SEPARADA do navegador comum (persist:trama-conversas): cookies e
 *   dados do WhatsApp não se misturam com os outros sites abertos no trama.
 * - Cada página aberta continua carregada quando a pessoa troca de serviço ou fecha o painel:
 *   voltar é instantâneo e as notificações não se perdem.
 */
import { createElement, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from './ui';
import { desktop } from '../platform';
import { COM_SERVICES, partitionOf, serviceOf, type Service } from '../data/services';
import { FaixaNavegador, useNumeroDaPagina } from './FaixaNavegador';
import { ServiceGlyph } from '../screens/canvas/EmbedNode';
import { useChatUI } from './ChatDock';
import { insertNode } from '../ai/tools';
import { notify } from './Notice';
import { setAvisoOpener, useAvisos } from './Avisos';
import { useModoLeve } from '../data/modoLeve';
import { limiteAcordadas, quemFicaAcordada } from '../data/leveza';
import { larguraDoPainel } from '../data/painelConversas';
import { avaliarAvisoDoSite, avaliarContador, estadoInicial, gravarVistos, lerVistos, paginaCarregou, type EstadoFiltro } from '../data/avisosConversa';

type WebviewEl = HTMLElement & { reload: () => void; getURL: () => string; loadURL: (u: string) => Promise<void>; send: (ch: string, ...a: unknown[]) => void; setZoomFactor: (z: number) => void };
/** Páginas montadas, para repetir o clique do aviso dentro do site certo. */
const views = new Map<string, WebviewEl>();
/** Filtro dos avisos (src/data/avisosConversa.ts): carência na sincronização, sem repetição, lido no celular some. */
let filtro: EstadoFiltro = estadoInicial(lerVistos());

const saved = (() => { try { return JSON.parse(localStorage.getItem('trama.conversas') || '{}') as { active?: string; width?: number; opened?: string[] }; } catch { return {}; } })();
const keep = (s: { active: string; width: number; opened: string[] }) => { try { localStorage.setItem('trama.conversas', JSON.stringify(s)); } catch { /* sem espaço */ } };

export const useConversas = create<{
  open: boolean; active: string; width: number; opened: string[]; unread: Record<string, number>;
  /** 0.40: quando cada conversa foi vista pela última vez (as paradas dormem). */
  usadoEm: Record<string, number>;
  /** 0.41: a largura que a página pede enquanto mostra o código de conectar (0 = não está nessa tela). */
  precisa: Record<string, number>; pedir: (id: string, px: number) => void;
  toggle: (v?: boolean) => void; show: (id: string) => void; setWidth: (w: number) => void; setUnread: (id: string, n: number) => void;
  /** Deixa acordadas só estas (as outras saem da memória; o login fica guardado). */
  acordar: (ids: string[]) => void;
}>((set, get) => ({
  open: false,
  active: saved.active ?? 'whatsapp',
  width: saved.width ?? 440,
  opened: saved.opened ?? [],
  unread: {},
  precisa: {},
  pedir: (id, px) => set((s) => (s.precisa[id] === px ? s : { precisa: { ...s.precisa, [id]: px } })),
  usadoEm: Object.fromEntries((saved.opened ?? []).map((id) => [id, Date.now()])),
  toggle: (v) => set((s) => ({ open: v ?? !s.open, usadoEm: { ...s.usadoEm, [s.active]: Date.now() } })),
  show: (id) => {
    const opened = get().opened.includes(id) ? get().opened : [...get().opened, id];
    // a anterior também conta como usada agora (foi deixada agora, não quando foi aberta)
    const agora = Date.now();
    set({ open: true, active: id, opened, usadoEm: { ...get().usadoEm, ...(get().open && get().active ? { [get().active]: agora } : {}), [id]: agora } });
    keep({ active: id, width: get().width, opened });
  },
  acordar: (ids) => {
    if (ids.length === get().opened.length && ids.every((x, i) => x === get().opened[i])) return;
    set({ opened: ids });
    keep({ active: get().active, width: get().width, opened: ids });
  },
  setWidth: (w) => { set({ width: w }); keep({ active: get().active, width: w, opened: get().opened }); },
  setUnread: (id, n) => set((s) => (s.unread[id] === n ? s : { unread: { ...s.unread, [id]: n } })),
}));

/** "(3) WhatsApp" → 3. */
const countOf = (title: string) => { const m = /^\((\d+)\)|\((\d+)\)\s*$|^\*/.exec(title); return m ? Number(m[1] ?? m[2] ?? 1) : 0; };

function Page({ s, visible, zoom }: { s: Service; visible: boolean; zoom: number }) {
  const ref = useRef<WebviewEl | null>(null);
  // o zoom só muda enquanto o código está na tela e o painel não tem de onde tirar largura
  useEffect(() => { if (visible) try { ref.current?.setZoomFactor(zoom); } catch { /* página ainda abrindo: o próximo pedido acerta */ } }, [visible, zoom]);
  const setUnread = useConversas((x) => x.setUnread);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    views.set(s.id, el);
    let prev = 0;
    let espera = 0;
    // A página (re)começou a carregar: o serviço vai sincronizar com o celular. Nada vira aviso até a carência passar.
    const carregou = () => { filtro = paginaCarregou(filtro, s.id, Date.now()); useConversas.getState().pedir(s.id, 0); };
    const t = (e: Event) => {
      const n = countOf(String((e as Event & { title?: string }).title ?? ''));
      setUnread(s.id, n);
      const { tipo, avisar } = avaliarContador(filtro, s.id, prev, n, Date.now());
      // Contador caiu: a pessoa leu em outro lugar (no celular). Os cartões desse serviço saem da tela.
      if (tipo === 'caiu') { window.clearTimeout(espera); useAvisos.getState().lidosNoServico(s.id); }
      // O site não avisou, mas o contador subiu: mostra um aviso simples ("3 novas"), se ainda estiver sem ler.
      if (avisar) {
        const was = prev;
        window.clearTimeout(espera);
        espera = window.setTimeout(() => {
          if (useConversas.getState().unread[s.id] !== n) return;
          const last = useAvisos.getState().lastBySvc[s.id] ?? 0;
          if (Date.now() - last > 6000) useAvisos.getState().push({ svc: s.id, title: s.name, body: n - was === 1 ? 'Nova mensagem' : `${n} mensagens não lidas` });
        }, 2500);
      }
      prev = n;
    };
    // Aviso entregue pelo próprio site (ponte electron/com-preload.cjs).
    const m = (e: Event) => {
      const ev = e as Event & { channel?: string; args?: unknown[] };
      if (ev.channel === 'trama-largura') { useConversas.getState().pedir(s.id, Math.max(0, Math.min(1600, Number(ev.args?.[0]) || 0))); return; }
      if (ev.channel !== 'trama-aviso') return;
      const a = (ev.args?.[0] ?? {}) as { id?: string; title?: string; body?: string; icon?: string; tag?: string };
      if (!a.title && !a.body) return;
      const r = avaliarAvisoDoSite(filtro, { svc: s.id, title: a.title ?? '', body: a.body ?? '', tag: a.tag || undefined }, Date.now());
      filtro = r.estado;
      gravarVistos(filtro.vistos);
      if (!r.mostrar) return;
      useAvisos.getState().push({ svc: s.id, title: a.title || s.name, body: a.body ?? '', icon: a.icon || undefined, ref: a.id });
    };
    el.addEventListener('did-start-loading', carregou);
    el.addEventListener('page-title-updated', t);
    el.addEventListener('ipc-message', m);
    return () => { window.clearTimeout(espera); useConversas.getState().pedir(s.id, 0); el.removeEventListener('did-start-loading', carregou); el.removeEventListener('page-title-updated', t); el.removeEventListener('ipc-message', m); if (views.get(s.id) === el) views.delete(s.id); };
  }, [s.id, setUnread]);
  const num = useNumeroDaPagina(ref);
  return (
    <>
      {createElement('webview', {
        ref, src: s.home, partition: partitionOf(s), className: 'cv-com-view', 'data-svc': s.id,
        style: { visibility: visible ? 'visible' : 'hidden', zIndex: visible ? 1 : 0 },
      })}
      {visible && <FaixaNavegador id={num} />}
    </>
  );
}

/** No navegador comum (sem o app de desktop): explica como fica e como entrar. */
function Intro({ s }: { s: Service }) {
  const qr = s.id === 'whatsapp' || s.id === 'telegram';
  const steps = s.id === 'whatsapp'
    ? ['Abra o WhatsApp no celular', 'Toque em ⋮ ou Configurações → Aparelhos conectados', 'Aponte o celular para o QR code que aparece aqui']
    : s.id === 'telegram'
      ? ['Abra o Telegram no celular', 'Configurações → Dispositivos → Conectar dispositivo', 'Aponte para o QR code que aparece aqui']
      : [`Clique em Entrar na página oficial do ${s.name}`, 'Use sua conta de sempre (o trama não vê a senha)', 'Pronto: a sessão fica guardada só neste computador'];
  return (
    <div className="cv-com-intro" style={{ ['--svc' as string]: s.color }}>
      <div className="cv-com-hero">
        <span className="cv-com-big"><ServiceGlyph s={s} size={34} /></span>
        {qr && (
          <svg className="cv-com-qr" viewBox="0 0 21 21" aria-hidden="true">
            {Array.from({ length: 21 * 21 }, (_, i) => {
              const x = i % 21; const y = Math.floor(i / 21);
              const eye = (a: number, b: number) => x >= a && x < a + 7 && y >= b && y < b + 7 && (x === a || x === a + 6 || y === b || y === b + 6 || (x > a + 1 && x < a + 5 && y > b + 1 && y < b + 5));
              const inEye = (a: number, b: number) => x >= a && x < a + 7 && y >= b && y < b + 7;
              const on = inEye(0, 0) || inEye(14, 0) || inEye(0, 14) ? eye(0, 0) || eye(14, 0) || eye(0, 14) : ((x * 7 + y * 13 + x * y) % 5) < 2;
              return on ? <rect key={i} x={x} y={y} width="1" height="1" /> : null;
            })}
          </svg>
        )}
      </div>
      <b className="cv-com-h">{qr ? `Conecte o ${s.name} com o QR code` : `Entre no ${s.name}`}</b>
      <ol className="cv-com-steps">{steps.map((t, i) => <li key={i}><u>{i + 1}</u>{t}</li>)}</ol>
      <p className="cv-com-note"><Icon name="lock" size={13} />{desktop ? 'Sessão isolada só para conversas. O trama não lê suas mensagens.' : 'Disponível no app de desktop do trama. Aqui no navegador, abra a página em outra aba.'}</p>
      {!desktop && s.home && <a className="btn sm" href={s.home} target="_blank" rel="noreferrer"><Icon name="open" size={13} />Abrir {s.name}</a>}
    </div>
  );
}

function useJanela() {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => { const f = () => setW(window.innerWidth); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return w;
}

export function Conversas() {
  const { open, active, width, opened, unread, precisa, toggle, show, setWidth } = useConversas();
  const chatOpen = useChatUI((s) => s.open);
  const reduce = useReducedMotion();
  const list = COM_SERVICES();
  const cur = serviceOf(active);
  const [key, setKey] = useState<Record<string, number>>({});
  const [drag, setDrag] = useState(false);
  /** Serviço em que a pessoa puxou a borda enquanto o código estava na tela: dali em diante vale o tamanho dela. */
  const [arrastou, setArrastou] = useState('');
  const janela = useJanela(), { larg, zoom } = larguraDoPainel({ escolhida: width, precisa: precisa[active] ?? 0, janela, direita: chatOpen ? 444 : 12, arrastou: arrastou === active });

  // Atalho: Ctrl/⌘ + Shift + M abre e fecha.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'm') { e.preventDefault(); toggle(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [toggle]);
  // Ajustes → Contas → "Conectar WhatsApp" abre o painel nessa conta.
  useEffect(() => desktop?.accounts.onOpenCom?.((acc) => { const s = list.find((x) => x.account === acc); if (s) show(s.id); }), [list, show]);
  // "Responder" num aviso: abre o painel na conversa e repete o clique do aviso dentro do site.
  useEffect(() => {
    setAvisoOpener((svc, ref) => { show(svc); if (ref) window.setTimeout(() => { try { views.get(svc)?.send('trama-aviso-click', ref); } catch { /* página recarregando */ } }, 250); });
    return () => setAvisoOpener(null);
  }, [show]);
  // 0.40: conversas paradas dormem. A cada minuto (e ao abrir outra), fica acordada a que está na tela,
  // as que dão aviso e as usadas há pouco, até o limite (4; 2 no modo leve; 1 com memória alta).
  const leve = useModoLeve((s) => s.leve);
  const memAlta = useModoLeve((s) => s.memoriaAlta);
  const prefsAviso = useAvisos((s) => s.prefs);
  const idsServicos = list.map((x) => x.id).join();
  useEffect(() => {
    if (!desktop) return;
    const rever = () => {
      const st = useConversas.getState();
      const comAviso = new Set(prefsAviso.on ? list.map((x) => x.id).filter((x) => !prefsAviso.silencio.includes(x)) : []);
      st.acordar(quemFicaAcordada({ abertas: st.opened, usadoEm: st.usadoEm, comAviso, ativa: st.open ? st.active : null, agora: Date.now(), limite: limiteAcordadas(leve, memAlta) }));
    };
    rever();
    const t = window.setInterval(rever, 60_000);
    return () => window.clearInterval(t);
  }, [leve, memAlta, prefsAviso, idsServicos, opened.length, active, open]); // eslint-disable-line react-hooks/exhaustive-deps
  // Primeira abertura: já carrega o serviço ativo.
  useEffect(() => { if (open && !opened.includes(active)) show(active); }, [open, active, opened, show]);

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX; const w0 = larg;
    setDrag(true);
    const move = (ev: PointerEvent) => { setArrastou(active); setWidth(Math.max(340, Math.min(window.innerWidth - 160, w0 + (x0 - ev.clientX)))); };
    const up = () => { setDrag(false); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const toBoard = () => {
    const id = insertNode({ type: 'embed', width: 460, height: 620, data: { service: cur.id, url: cur.home, title: cur.name } });
    notify(id ? `${cur.name} colocado no quadro.` : 'Abra um espaço para colocar a conversa no quadro.');
  };
  const total = Object.values(unread).reduce((a, b) => a + b, 0);

  return (
    <>
      {/* As páginas ficam montadas mesmo com o painel fechado: a sessão e as notificações seguem vivas. */}
      <motion.aside className={`cv-com${open ? ' on' : ''}${drag ? ' drag' : ''}`} aria-label="Conversas" aria-hidden={!open}
        style={{ width: larg, right: chatOpen ? 444 : 12 }}
        initial={false}
        // No app, as páginas (webview) não acompanham bem um painel que desliza: piscam e chegam atrasadas.
        // Então o painel só esmaece no lugar e uma capa na cor do trama sai suave por cima da página.
        animate={open ? { x: 0, opacity: 1 } : desktop ? { x: 0, opacity: 0 } : { x: larg + 40, opacity: 0 }}
        transition={reduce ? { duration: 0 } : desktop ? { duration: 0.16, ease: [0.22, 1, 0.36, 1] } : { type: 'spring', stiffness: 420, damping: 38 }}>
        <div className="cv-com-grip" onPointerDown={startResize} title="Arraste para mudar a largura" />
        <nav className="cv-com-rail" aria-label="Serviços de conversa">
          {list.map((s) => (
            <button key={s.id} className={`cv-com-ic${s.id === active ? ' on' : ''}${opened.includes(s.id) ? ' live' : ''}`} style={{ ['--svc' as string]: s.color }}
              title={opened.includes(s.id) || !desktop ? s.name : `${s.name} · dormindo para poupar memória. Clique para acordar.`} aria-label={s.name} aria-pressed={s.id === active} onClick={() => show(s.id)}>
              <ServiceGlyph s={s} size={19} />
              {!!unread[s.id] && <i className="cv-com-badge">{unread[s.id] > 99 ? '99+' : unread[s.id]}</i>}
            </button>
          ))}
        </nav>
        <section className="cv-com-main">
          <header className="cv-com-hd" style={{ ['--svc' as string]: cur.color }}>
            <span className="cv-com-dot" />
            <span className="ell"><b>{cur.name}</b><small>{cur.partition ? 'sessão isolada · só neste computador' : 'conta conectada do navegador do trama'}</small></span>
            {desktop && <button className="btn g i sm" title="Recarregar" aria-label="Recarregar" onClick={() => setKey((k) => ({ ...k, [cur.id]: (k[cur.id] ?? 0) + 1 }))}><Icon name="reload" size={14} /></button>}
            <button className="btn g i sm" title="Colocar no quadro como card" aria-label="Colocar no quadro como card" onClick={toBoard}><Icon name="frame" size={14} /></button>
            {desktop && <button className="btn g i sm" title="Abrir no Chrome (navegador do computador)" aria-label="Abrir no Chrome" onClick={() => void desktop!.browser.external(cur.home).catch(() => undefined)}><Icon name="open" size={14} /></button>}
            <button className="btn g i sm" title="Fechar (Ctrl+Shift+M)" aria-label="Fechar conversas" onClick={() => toggle(false)}><Icon name="x" size={14} /></button>
          </header>
          <div className="cv-com-body">
            {desktop && <AnimatePresence>{open && !reduce && (
              <motion.div key={`capa-${active}`} className="cv-com-capa" aria-hidden initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.12, duration: 0.32, ease: [0.22, 1, 0.36, 1] }} />
            )}</AnimatePresence>}
            {desktop
              ? list.filter((s) => opened.includes(s.id)).map((s) => <Page key={`${s.id}-${key[s.id] ?? 0}`} s={s} visible={s.id === active} zoom={zoom} />)
              : null}
            {!desktop && <AnimatePresence mode="wait">
              <motion.div key={cur.id} className="cv-com-fill" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                <Intro s={cur} />
              </motion.div>
            </AnimatePresence>}
          </div>
        </section>
      </motion.aside>
      {!open && total > 0 && (
        <button className="cv-com-pill" onClick={() => toggle(true)}><Icon name="chat" size={14} />{total} nova{total > 1 ? 's' : ''}</button>
      )}
    </>
  );
}
