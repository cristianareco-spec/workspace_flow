import { createElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import { desktop, type PageBox, type PageItem } from '../../platform';
import { WEB_SIZES, type Hotspot, type TramaNode, type WebData, type WebTab } from '../../data/types';
import { newNote, newTab, sameScreen, shortUrl } from './web';

/** A parte do <webview> que usamos (o elemento do Electron). */
type WebviewEl = HTMLElement & {
  loadURL: (u: string) => Promise<void>; getURL: () => string; getTitle: () => string;
  goBack: () => void; goForward: () => void; reload: () => void; canGoBack: () => boolean; canGoForward: () => boolean;
  getWebContentsId: () => number;
};
type Live = { el: WebviewEl | null; wc: number | null; url: string; loading: boolean; back: boolean; fwd: boolean };
type Line = { id: string; d: string; on: boolean };

const KIND_LABEL: Record<PageItem['tipo'], string> = { secao: 'Seção', indicador: 'Indicador', filtro: 'Filtro', campo: 'Campo', aba: 'Aba', link: 'Link', opcao: 'Opção', botao: 'Botão' };
const SIZE_OPTS = WEB_SIZES.map(([w, h]) => ({ value: `${w}x${h}`, label: w ? `${w} × ${h}${w < 600 ? ' (celular)' : ''}` : 'Ajustar à janela' }));
const FRAME_PAD = 24;

function normUrl(s: string) {
  const t = s.trim();
  if (!t) return '';
  if (/^(https?|about|data):/i.test(t)) return t;
  if (/^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:\d+)?(\/.*)?$/.test(t)) return `http://${t}`;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(t)) return `https://${t}`;
  return `https://www.google.com/search?q=${encodeURIComponent(t)}`;
}
const descreve = (it: PageItem) => {
  const base: Record<PageItem['tipo'], string> = {
    botao: 'Botão que executa uma ação nesta tela.', link: 'Leva para outra página ou seção.', aba: 'Aba: troca o conteúdo mostrado abaixo.',
    filtro: 'Filtro: restringe o que aparece na lista.', campo: 'Campo para preencher.', opcao: 'Opção que liga ou desliga um comportamento.',
    indicador: 'Indicador com um número ou estado importante.', secao: 'Bloco da tela com informações relacionadas.',
  };
  return base[it.tipo] + (it.valor ? ` Valor atual: ${it.valor}.` : '') + (it.regiao ? ` Fica em ${it.regiao}.` : '');
};

/**
 * Tela ao vivo: o sistema real dentro do Trama, com explicações à esquerda e à direita
 * ligadas por linhas a cada botão. Lê a página com o leitor do Copiloto (fusão do bot).
 */
export function LiveScreen({ node, tab: tab0, spaceId, stepId, onChange, onClose, onAskAI }: {
  node: TramaNode; tab?: number; spaceId: string; stepId?: string;
  onChange: (patch: Partial<WebData>) => void; onClose: () => void; onAskAI: (prompt: string) => void;
}) {
  const data = node.data as unknown as WebData;
  const tabs = useMemo(() => (data.tabs?.length ? data.tabs : [newTab('')]), [data.tabs]);
  const [active, setActive] = useState(() => Math.min(Math.max(0, tab0 ?? data.active ?? 0), tabs.length - 1));
  const tab = tabs[Math.min(active, tabs.length - 1)];
  const notes = useMemo(() => tab?.notes ?? [], [tab]);
  const [mode, setMode] = useState<'explicar' | 'navegar'>('explicar');
  const [sel, setSel] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [hover, setHover] = useState<(PageBox & { rotulo: string }) | null>(null);
  const [items, setItems] = useState<PageItem[] | null>(null);
  const [reading, setReading] = useState(false);
  const [boxes, setBoxes] = useState<Record<string, PageBox | null>>({});
  const [page, setPage] = useState({ w: 0, h: 0 });
  const [omni, setOmni] = useState(tab?.url ?? '');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [, force] = useState(0);
  const lives = useRef(new Map<string, Live>());
  const bound = useRef(new WeakSet<HTMLElement>());
  const srcs = useRef(new Map<string, string>());
  const omniRef = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const [lines, setLines] = useState<Line[]>([]);
  const [area, setArea] = useState({ w: 800, h: 600 });

  const cur = tab ? lives.current.get(tab.id) : undefined;
  const liveUrl = cur?.url || tab?.url || '';

  /* ---------- Gravar mudanças nas abas ---------- */
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const setTabs = useCallback((next: WebTab[], act?: number) => onChange({ tabs: next, ...(act != null ? { active: act } : {}) }), [onChange]);
  const patchTab = useCallback((id: string, p: Partial<WebTab>) => setTabs(tabsRef.current.map((t) => (t.id === id ? { ...t, ...p } : t))), [setTabs]);
  const setNotes = useCallback((list: Hotspot[]) => { if (tab) patchTab(tab.id, { notes: list }); }, [tab, patchTab]);
  const patchNote = useCallback((nid: string, p: Partial<Hotspot>) => setNotes(notes.map((n) => (n.id === nid ? { ...n, ...p } : n))), [notes, setNotes]);

  useEffect(() => { if (!data.tabs?.length) setTabs(tabs, 0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setOmni(liveUrl); }, [tab?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setItems(null); setSel(null); setBoxes({}); setPicking(false); }, [tab?.id]);

  /* ---------- Tamanho da tela (como o DevTools: 1280×720, celular, ajustar) ---------- */
  const size = `${data.vw ?? 0}x${data.vh ?? 0}`;
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setArea({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  const availW = Math.max(200, area.w - FRAME_PAD * 2), availH = Math.max(200, area.h - FRAME_PAD * 2 - 44);
  const vw = data.vw || availW, vh = data.vh || availH;
  const zoom = data.vw ? Math.min(availW / vw, availH / vh, 1.25) : 1;
  const fw = Math.round(vw * zoom), fh = Math.round(vh * zoom);

  /* ---------- Webviews: um por aba, todos vivos (trocar de aba não recarrega) ---------- */
  const bind = useCallback((t: WebTab) => (el: HTMLElement | null) => {
    const prev = lives.current.get(t.id);
    if (!el) return;
    const w = el as WebviewEl;
    const st: Live = prev ?? { el: w, wc: null, url: t.url, loading: true, back: false, fwd: false };
    st.el = w;
    lives.current.set(t.id, st);
    if (bound.current.has(el)) return;
    bound.current.add(el);
    const sync = () => {
      try { st.url = w.getURL(); st.back = w.canGoBack(); st.fwd = w.canGoForward(); } catch { /* ainda carregando */ }
      force((x) => x + 1);
    };
    w.addEventListener('dom-ready', () => { try { st.wc = w.getWebContentsId(); } catch { /* */ } sync(); });
    w.addEventListener('did-navigate', sync);
    w.addEventListener('did-navigate-in-page', sync);
    w.addEventListener('did-start-loading', () => { st.loading = true; force((x) => x + 1); });
    w.addEventListener('did-stop-loading', () => { st.loading = false; sync(); });
    w.addEventListener('page-title-updated', ((e: Event & { title: string }) => {
      const tt = tabsRef.current.find((x) => x.id === t.id);
      if (tt && (!tt.title || tt.title === 'Nova aba' || /^[\w.-]+\.\w+$/.test(tt.title)) && e.title) patchTab(t.id, { title: e.title.slice(0, 60) });
    }) as EventListener);
  }, [patchTab]);

  const go = (raw: string) => {
    const u = normUrl(raw);
    if (!u || !tab) return;
    const st = lives.current.get(tab.id);
    if (!tab.url) patchTab(tab.id, { url: u, title: tab.title === 'Nova aba' ? '' : tab.title });
    if (st?.el) st.el.loadURL(u).catch(() => {});
    else srcs.current.set(tab.id, u);
    setOmni(u);
  };

  /* ---------- Onde está cada explicação na página (lido ao vivo, ~0,7 s) ---------- */
  const wc = cur?.wc ?? null;
  const targets = useMemo(() => notes.map((n) => n.target || ''), [notes]);
  const lastFoco = useRef('');
  useEffect(() => {
    if (!desktop || wc == null) return;
    let alive = true;
    const tick = async () => {
      try {
        const want = targets.filter(Boolean);
        const r = await desktop!.live.find(wc, want.length ? targets.map((t) => t || '\u0000') : []);
        if (!alive || !r) return;
        setPage((p) => (p.w === r.largura && p.h === r.altura ? p : { w: r.largura, h: r.altura }));
        const next: Record<string, PageBox | null> = {};
        notes.forEach((n, i) => { next[n.id] = n.target ? r.caixas[i] ?? null : null; });
        setBoxes((b) => (JSON.stringify(b) === JSON.stringify(next) ? b : next));
        // Clicou num botão explicado? A explicação dele acende (explicação ao vivo).
        if (r.foco && r.foco !== lastFoco.current) {
          const f = r.foco.toLowerCase();
          const hit = notes.find((n) => (n.target || n.title).toLowerCase() === f) ?? notes.find((n) => n.target && f.startsWith(n.target.toLowerCase()));
          if (hit) setSel(hit.id);
        }
        lastFoco.current = r.foco;
      } catch { /* página trocando */ }
    };
    tick();
    const t = window.setInterval(tick, 700);
    return () => { alive = false; window.clearInterval(t); };
  }, [wc, targets, notes]);

  /** Caixa de cada explicação no quadro (px do quadro); sem alvo, usa a posição guardada (fração). */
  const pw = page.w || vw, ph = page.h || vh;
  const markOf = useCallback((n: Hotspot): PageBox | null => {
    const b = boxes[n.id];
    const s = fw / pw;
    if (b && b.w > 0 && b.y + b.h > 0 && b.y < ph && b.x < pw) return { x: b.x * s, y: b.y * s, w: b.w * s, h: b.h * s };
    if (n.x != null && n.y != null && !(n.target && wc != null && desktop)) return { x: n.x * fw - 14, y: n.y * fh - 14, w: 28, h: 28 };
    return null;
  }, [boxes, fw, fh, pw, ph, wc]);
  const sideOf = useCallback((n: Hotspot, i: number): 'left' | 'right' => {
    if (n.side) return n.side;
    const m = markOf(n);
    if (m) return m.x + m.w / 2 < fw / 2 ? 'left' : 'right';
    if (n.x != null) return n.x < 0.5 ? 'left' : 'right';
    return i % 2 ? 'right' : 'left';
  }, [markOf, fw]);
  const left = notes.map((n, i) => ({ n, i })).filter(({ n, i }) => sideOf(n, i) === 'left');
  const right = notes.map((n, i) => ({ n, i })).filter(({ n, i }) => sideOf(n, i) === 'right');

  /* ---------- Linhas: do cartão até o botão ---------- */
  const relayout = useCallback(() => {
    const b = body.current?.getBoundingClientRect();
    const f = frame.current?.getBoundingClientRect();
    if (!b || !f) return;
    const out: Line[] = [];
    notes.forEach((n, i) => {
      const card = cards.current.get(n.id)?.getBoundingClientRect();
      const m = markOf(n);
      if (!card || !m) return;
      const onLeft = sideOf(n, i) === 'left';
      if (card.bottom < b.top || card.top > b.bottom) return;
      const x1 = (onLeft ? card.right : card.left) - b.left;
      const y1 = Math.min(Math.max(card.top + 20, b.top + 4), b.bottom - 4) - b.top;
      const mx = f.left - b.left + m.x, my = f.top - b.top + m.y;
      const x2 = onLeft ? mx : mx + m.w;
      const y2 = my + Math.min(m.h / 2, 18);
      const c = Math.max(30, Math.abs(x2 - x1) * 0.45);
      out.push({ id: n.id, d: `M${x1},${y1} C${x1 + (onLeft ? c : -c)},${y1} ${x2 + (onLeft ? -c : c)},${y2} ${x2},${y2}`, on: sel === n.id });
    });
    setLines((l) => (JSON.stringify(l) === JSON.stringify(out) ? l : out));
  }, [notes, markOf, sideOf, sel]);
  useLayoutEffect(() => { relayout(); });
  useEffect(() => {
    const h = () => relayout();
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, [relayout]);

  /* ---------- Passo a passo ---------- */
  const idx = notes.findIndex((n) => n.id === sel);
  const select = useCallback((n: Hotspot | undefined) => {
    if (!n) return;
    setSel(n.id);
    cards.current.get(n.id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (n.target && wc != null && desktop) {
      const b = boxes[n.id];
      if (!b || b.y < 0 || b.y + b.h > (page.h || vh)) desktop.live.scrollTo(wc, n.target).catch(() => {});
    }
  }, [wc, boxes, page.h, vh]);

  /* ---------- Marcar um ponto da página como explicação ---------- */
  const at = useRef(0);
  const onPickMove = (e: React.MouseEvent) => {
    if (!desktop || wc == null) return;
    const r = frame.current!.getBoundingClientRect();
    const s = pw / fw;
    const x = (e.clientX - r.left) * s, y = (e.clientY - r.top) * s;
    const seq = ++at.current;
    desktop.live.at(wc, x, y).then((h) => { if (seq === at.current) setHover(h); }).catch(() => {});
  };
  const onPick = (e: React.MouseEvent) => {
    const r = frame.current!.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    const h = hover;
    const n = newNote({ title: h?.rotulo || 'Nova explicação', target: h?.rotulo || undefined, x: +(h ? (h.x + h.w / 2) / pw : fx).toFixed(4), y: +(h ? (h.y + h.h / 2) / ph : fy).toFixed(4) });
    setNotes([...notes, n]);
    setPicking(false);
    setHover(null);
    setSel(n.id);
    setEditing(n.id);
  };

  const read = async () => {
    if (!desktop || wc == null) return;
    setReading(true);
    try { setItems((await desktop.live.read(wc, { limite: 80 })).itens); } finally { setReading(false); }
  };
  const addItem = (it: PageItem) => {
    if (notes.some((n) => n.target === it.rotulo)) return;
    setNotes([...notes, newNote({ title: it.rotulo, target: it.rotulo, text: descreve(it), x: +((it.x + it.w / 2) / (pw || 1)).toFixed(4), y: +((it.y + it.h / 2) / (ph || 1)).toFixed(4) })]);
  };

  /* ---------- Miniatura e posições guardadas (o cartão no canvas mostra os números) ---------- */
  const snapshot = useCallback(async (fix = false) => {
    if (!desktop || !tab) return;
    const st = lives.current.get(tab.id);
    if (st?.wc == null) return;
    try {
      const shot = await desktop.live.capture(st.wc);
      const list = notes.map((n) => {
        const b = boxes[n.id];
        return b && page.w ? { ...n, x: +((b.x + b.w / 2) / page.w).toFixed(4), y: +((b.y + b.h / 2) / page.h).toFixed(4) } : n;
      });
      patchTab(tab.id, { thumb: shot.file, notes: list, ...(fix ? { url: st.url || tab.url, title: st.el?.getTitle?.() || tab.title } : {}) });
    } catch { /* sem captura */ }
  }, [tab, notes, boxes, page, patchTab]);

  const close = useCallback(async () => {
    await snapshot(false);
    onClose();
  }, [snapshot, onClose]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA/.test((e.target as HTMLElement)?.tagName ?? '');
      if (e.key === 'Escape') { if (picking) setPicking(false); else if (editing) setEditing(null); else if (!typing) close(); return; }
      if (typing) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); select(notes[Math.min(notes.length - 1, idx + 1)] ?? notes[0]); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); select(notes[Math.max(0, idx - 1)]); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') { e.preventDefault(); omniRef.current?.select(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [picking, editing, close, select, notes, idx]);

  const addTab = () => {
    const t = newTab('', 'Nova aba');
    setTabs([...tabs, t], tabs.length);
    setActive(tabs.length);
    window.setTimeout(() => omniRef.current?.focus(), 60);
  };
  const closeTab = (i: number) => {
    if (tabs.length === 1) { setTabs([newTab('', 'Nova aba')], 0); setActive(0); return; }
    const id = tabs[i].id;
    lives.current.delete(id);
    const next = tabs.filter((_, j) => j !== i);
    const a = Math.min(active > i ? active - 1 : active, next.length - 1);
    setTabs(next, a);
    setActive(a);
  };
  const switchTab = (i: number) => { setActive(i); onChange({ active: i }); };

  const away = !!(tab?.url && liveUrl && !sameScreen(liveUrl, tab.url));
  const explain = mode === 'explicar';
  const sizeOk = SIZE_OPTS.some((o) => o.value === size) ? size : '0x0';

  const card = (n: Hotspot, i: number) => {
    const on = sel === n.id;
    const ed = editing === n.id;
    const found = !n.target || !desktop || wc == null || !!boxes[n.id];
    return (
      <div key={n.id} ref={(el) => { if (el) cards.current.set(n.id, el); else cards.current.delete(n.id); }} className={`note-card${on ? ' on' : ''}`} role="button" tabIndex={0}
        onClick={() => select(n)} onDoubleClick={() => setEditing(n.id)} aria-label={`Explicação ${i + 1}: ${n.title}`}>
        {ed ? (
          <div onClick={(e) => e.stopPropagation()}>
            <div className="hd"><span className="n">{i + 1}</span><input autoFocus defaultValue={n.title} placeholder="Título" onBlur={(e) => patchNote(n.id, { title: e.target.value })} /></div>
            <textarea defaultValue={n.text} placeholder="O que este botão faz, quando usar…" onBlur={(e) => patchNote(n.id, { text: e.target.value })} />
            <input style={{ marginTop: 6, fontSize: 12 }} defaultValue={n.target ?? ''} placeholder="Texto do botão na tela (para achar ao vivo)" onBlur={(e) => patchNote(n.id, { target: e.target.value.trim() || undefined })} />
            <div className="acts">
              <button className="btn sm" onClick={() => setEditing(null)}><Icon name="check" />Pronto</button>
              <button className="btn g sm" onClick={() => patchNote(n.id, { side: sideOf(n, i) === 'left' ? 'right' : 'left' })}><Icon name="arrows2" />Lado</button>
              <button className="btn g sm" style={{ color: 'var(--crit)', marginLeft: 'auto' }} onClick={() => { setNotes(notes.filter((x) => x.id !== n.id)); setEditing(null); }}><Icon name="trash" /></button>
            </div>
          </div>
        ) : (
          <>
            <div className="hd"><span className="n">{i + 1}</span><span className="ell">{n.title || 'Sem título'}</span>
              <button className="btn i g sm" style={{ marginLeft: 'auto' }} aria-label="Editar explicação" onClick={(e) => { e.stopPropagation(); setEditing(n.id); }}><Icon name="type" /></button>
            </div>
            {n.text && <p>{n.text}</p>}
            {!found && <div className="miss">Não está visível agora — clique para procurar na página.</div>}
          </>
        )}
      </div>
    );
  };

  const column = (list: { n: Hotspot; i: number }[], side: 'left' | 'right') => (
    <div className="live-col" onScroll={relayout} aria-label={side === 'left' ? 'Explicações à esquerda' : 'Explicações à direita'}>
      {side === 'left' && <h4>Explicações</h4>}
      {side === 'right' && items && (
        <>
          <h4 className="row" style={{ justifyContent: 'space-between' }}>Elementos da tela <button className="btn g sm" onClick={() => setItems(null)}><Icon name="x" /></button></h4>
          <div className="live-items">
            {items.filter((it) => it.tipo !== 'secao' || it.rotulo.length < 40).slice(0, 60).map((it, k) => (
              <button key={k} className="live-item" onClick={() => addItem(it)} title="Adicionar como explicação" disabled={notes.some((n) => n.target === it.rotulo)}>
                <span className="k">{KIND_LABEL[it.tipo]}</span><span className="ell">{it.rotulo}</span><Icon name={notes.some((n) => n.target === it.rotulo) ? 'check' : 'plus'} />
              </button>
            ))}
          </div>
          <h4>Explicações</h4>
        </>
      )}
      {list.map(({ n, i }) => card(n, i))}
      {side === 'left' && notes.length === 0 && (
        <div className="live-empty">
          Nenhuma explicação ainda. Use <b>+ Explicação</b> e clique num botão da tela, <b>Ler tela</b> para listar os elementos reais, ou <b>Explicar com IA</b>.
        </div>
      )}
    </div>
  );

  return (
    <div className="live" role="dialog" aria-label={`Tela ao vivo: ${data.title}`}>
      <div className="live-hd">
        <button className="btn i g" aria-label="Fechar (Esc)" onClick={close}><Icon name="x" /></button>
        <Icon name="monitor" />
        <span className="ttl ell">{data.title || 'Tela ao vivo'}</span>
        <div className="live-tabs" role="tablist">
          {tabs.map((t, i) => (
            <div key={t.id} role="tab" aria-selected={i === active} className={`live-tab${i === active ? ' on' : ''}`} onClick={() => switchTab(i)} onDoubleClick={() => setRenaming(t.id)} title={t.url}>
              <Icon name="globe" />
              {renaming === t.id ? (
                <input autoFocus defaultValue={t.title} onClick={(e) => e.stopPropagation()} onBlur={(e) => { patchTab(t.id, { title: e.target.value || t.title }); setRenaming(null); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
              ) : <span className="ell">{t.title || 'Nova aba'}</span>}
              {t.notes.length > 0 && <span className="web-count">{t.notes.length}</span>}
              <button className="x" aria-label={`Fechar aba ${t.title}`} onClick={(e) => { e.stopPropagation(); closeTab(i); }}><Icon name="x" /></button>
            </div>
          ))}
          <button className="btn i g" aria-label="Nova aba" onClick={addTab} style={{ alignSelf: 'center' }}><Icon name="plus" /></button>
        </div>
        <div className="seg" role="group" aria-label="Modo">
          <button className={explain ? 'on' : ''} onClick={() => setMode('explicar')}><Icon name="note" />Explicar</button>
          <button className={!explain ? 'on' : ''} onClick={() => setMode('navegar')}><Icon name="globe" />Navegar</button>
        </div>
        <button className="btn" onClick={() => onAskAI(`Explique a tela ao vivo "${data.title || tab?.title || 'Tela'}" (espaco_id "${spaceId}"${stepId ? `, etapa_id "${stepId}"` : ''}, id "${node.id}", aba ${active}${tab?.url ? `, endereço ${tab.url}` : ''}). Use ler_tela para ler os elementos reais e explicar_tela para escrever uma explicação curta, em português, de cada botão, aba, filtro e indicador importante.`)}><Icon name="spark" />Explicar com IA</button>
      </div>

      <div className="live-bar">
        <button className="btn i g" aria-label="Voltar" disabled={!cur?.back} onClick={() => cur?.el?.goBack()}><Icon name="back" /></button>
        <button className="btn i g" aria-label="Avançar" disabled={!cur?.fwd} onClick={() => cur?.el?.goForward()}><Icon name="fwd" /></button>
        <button className="btn i g" aria-label="Recarregar" onClick={() => cur?.el?.reload()}><Icon name="reload" /></button>
        <form className="live-omni" onSubmit={(e) => { e.preventDefault(); go(omni); omniRef.current?.blur(); }}>
          <Icon name={liveUrl.startsWith('https:') ? 'lock' : 'globe'} />
          <input ref={omniRef} value={omni} onChange={(e) => setOmni(e.target.value)} onFocus={(e) => e.target.select()} placeholder="Digite o endereço do sistema ou pesquise" aria-label="Endereço" spellCheck={false} />
          {cur?.loading && <span className="t3" style={{ fontSize: 11 }}>carregando…</span>}
        </form>
        {explain && (
          <>
            <button className={`btn ${picking ? 'on' : 'g'}`} disabled={!desktop || wc == null} onClick={() => setPicking((p) => !p)}><Icon name="target" />+ Explicação</button>
            <button className="btn g" disabled={!desktop || wc == null || reading} onClick={read}><Icon name="list" />{reading ? 'Lendo…' : 'Ler tela'}</button>
          </>
        )}
        {!explain && <button className="btn g" disabled={!desktop || wc == null} onClick={() => snapshot(true)} title="Esta passa a ser a tela explicada desta aba"><Icon name="flag" />Fixar esta tela</button>}
        <Select label="Tamanho da tela" value={sizeOk} options={SIZE_OPTS} minWidth={150} onChange={(v) => { const [w, h] = v.split('x').map(Number); onChange({ vw: w || undefined, vh: h || undefined }); }} />
      </div>

      <div className="live-body" ref={body}>
        {column(explain ? left : [], 'left')}
        <div className="live-stage" ref={stage}>
          <div className="live-frame" ref={frame} style={{ width: fw, height: fh }}>
            {desktop ? tabs.map((t) => {
              if (!srcs.current.has(t.id)) srcs.current.set(t.id, t.url || 'about:blank');
              const on = t.id === tab?.id;
              return createElement('webview', {
                key: t.id, ref: bind(t), src: srcs.current.get(t.id), partition: 'persist:trama-navegador',
                style: { width: vw, height: vh, transform: `scale(${zoom})`, transformOrigin: '0 0', visibility: on ? 'visible' : 'hidden', zIndex: on ? 1 : 0 },
              });
            }) : tab?.thumb ? <img src={tab.thumb} alt={tab.title} /> : (
              <div className="web-empty"><Icon name="monitor" className="lg" /><span>A tela ao vivo funciona no app de desktop do Trama.</span></div>
            )}
            {explain && notes.map((n, i) => {
              const m = markOf(n);
              return m ? <div key={n.id} className={`live-mark${sel === n.id ? ' on' : ''}`} style={{ left: m.x - 3, top: m.y - 3, width: m.w + 6, height: m.h + 6, zIndex: 3 }}><b>{i + 1}</b></div> : null;
            })}
            {picking && <div className="live-pick" onMouseMove={onPickMove} onClick={onPick} onMouseLeave={() => setHover(null)} aria-label="Clique no elemento que quer explicar" />}
            {picking && hover && hover.w > 0 && <div className="live-hover" style={{ left: (hover.x * fw) / pw, top: (hover.y * fw) / pw, width: (hover.w * fw) / pw, height: (hover.h * fw) / pw }} />}
          </div>
          {!desktop && <div className="float live-banner">Abra no app de desktop para navegar no sistema real.</div>}
          {desktop && away && (
            <div className="float live-banner">
              {explain ? 'Você saiu da tela explicada.' : 'Navegando fora da tela explicada.'}
              <button className="btn sm" onClick={() => go(tab!.url)}><Icon name="back" />Voltar para a tela</button>
              {!explain && <button className="btn g sm" onClick={() => snapshot(true)}>Usar esta</button>}
            </div>
          )}
          {picking && <div className="float live-banner">Clique no botão, aba ou campo que quer explicar <button className="btn g sm" onClick={() => setPicking(false)}>Cancelar</button></div>}
          {explain && notes.length > 0 && (
            <div className="float live-steps" role="group" aria-label="Passo a passo">
              <button className="btn i g" aria-label="Anterior" onClick={() => select(notes[Math.max(0, idx - 1)])} disabled={idx <= 0}><Icon name="back" /></button>
              <span className="mono t3" style={{ minWidth: 54, textAlign: 'center' }}>{idx >= 0 ? idx + 1 : '–'} / {notes.length}</span>
              <button className="btn i g" aria-label="Próximo" onClick={() => select(notes[idx < 0 ? 0 : Math.min(notes.length - 1, idx + 1)])} disabled={idx >= notes.length - 1}><Icon name="fwd" /></button>
            </div>
          )}
        </div>
        {column(explain ? right : [], 'right')}
        {explain && (
          <svg className="live-lines" aria-hidden="true">
            {lines.map((l) => <path key={l.id} d={l.d} className={l.on ? 'on' : ''} />)}
          </svg>
        )}
      </div>
      <span hidden>{shortUrl(liveUrl)}</span>
    </div>
  );
}
