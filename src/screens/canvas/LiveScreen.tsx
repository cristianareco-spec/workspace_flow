import { createElement, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import { desktop, type PageBox, type PageItem } from '../../platform';
import { WEB_SIZES, type Hotspot, type TramaNode, type WebData, type WebTab } from '../../data/types';
import { newNote, newTab, sameScreen, shortUrl, wid } from './web';
import { levar } from '../../data/paginaDentro';
import { pessoaAbriu } from '../../data/abertos';
import { useTrama } from '../../data/store';
import { ACOES, acaoDe, aceitar, aplicar, avaliar, avancar, comecar, conferiveis, dentroDe, desatualizadas, errou, fechar, guardar, haQuanto, ignorar, mostraOnde, novidades, passou, porPessoa, tempo, type Andamento } from '../../data/conferir';
import type { Treino } from '../../data/types';
import { chaveTela, contagem, escolherLinks, guardarTela, ligarTelas, NOME_REGIAO, pareceLogin, perigoso, type Leitura } from '../../data/mapear';
import { ManualSistema } from './ManualSistema';
import { Boletim } from './Boletim';
import { compararSistema, concluir, marcarFora, quemSaiu, referencia, resumoBoletim, vazio, type Conferida } from '../../data/boletim';
import type { TelaSis } from '../../data/types';
import { EsqueletoNavegador } from '../../components/agentes/Esqueleto';
import { CampoEndereco } from '../../components/CampoEndereco';
import { FaixaNavegador, linksNaPagina, useFaixas } from '../../components/FaixaNavegador';

/** Nome do sistema para o manual: o nome que a pessoa deu ao elemento ou, se não deu, o endereço do sistema. */
const nomeSistema = (titulo: string, telas: TelaSis[]) => { if (titulo && titulo !== 'Tela ao vivo') return titulo; try { return new URL(telas[0]?.url ?? '').hostname.replace(/^www\./, ''); } catch { return 'Sistema'; } };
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
  return base[it.tipo] + (it.valor ? ` Valor atual: ${it.valor}.` : '') + (it.regiao ? ` Fica em ${NOME_REGIAO[it.regiao] ?? 'Conteúdo'}.` : '');
};

/**
 * Tela ao vivo: o sistema real dentro do trama, com explicações à esquerda e à direita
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
  const [mode, setMode] = useState<'explicar' | 'navegar' | 'treinar'>('explicar');
  /* conferência do manual e treinamento guiado (0.32) */
  const [checking, setChecking] = useState(false);
  const [confMsg, setConfMsg] = useState('');
  const [repick, setRepick] = useState<string | null>(null);
  const meuNome = useTrama((st) => st.people[st.me]?.name ?? '');
  const [quem, setQuem] = useState(meuNome);
  const [trModo, setTrModo] = useState<Treino['modo']>('guiado');
  const [tr, setTr] = useState<Andamento | null>(null);
  const [trFim, setTrFim] = useState<Treino | null>(null);
  const [trMsg, setTrMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [trFeito, setTrFeito] = useState(false);
  const [trSem, setTrSem] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [hover, setHover] = useState<(PageBox & { rotulo: string }) | null>(null);
  const [items, setItems] = useState<PageItem[] | null>(null);
  const [reading, setReading] = useState(false);
  const [boxes, setBoxes] = useState<Record<string, PageBox | null>>({});
  const [page, setPage] = useState({ w: 0, h: 0 });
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
  /** Link que pede outra aba abre numa aba daqui, e a página em que a pessoa estava fica como estava. No treinamento ele abre na mesma, que é a que está sendo conferida. */
  const soltar = useRef(new Map<string, () => void>());
  const abrirLink = useRef<(w: WebviewEl, u: string) => void>(() => undefined);
  abrirLink.current = (w, u) => { if (mode === 'treinar') { levar(w, u); return; } const l = tabsRef.current; setTabs([...l, newTab(u)], l.length); setActive(l.length); };
  useEffect(() => { const s = soltar.current; return () => { for (const f of s.values()) f(); s.clear(); }; }, []);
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
      try { st.url = w.getURL(); pessoaAbriu(st.url); st.back = w.canGoBack(); st.fwd = w.canGoForward(); } catch { /* ainda carregando */ }
      force((x) => x + 1);
    };
    w.addEventListener('dom-ready', () => { try { st.wc = w.getWebContentsId(); soltar.current.get(t.id)?.(); soltar.current.set(t.id, linksNaPagina(st.wc, (u) => abrirLink.current(w, u))); } catch { /* */ } sync(); });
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
    if (!u || !tab) return '';
    pessoaAbriu(u);
    const st = lives.current.get(tab.id);
    if (!tab.url) patchTab(tab.id, { url: u, title: tab.title === 'Nova aba' ? '' : tab.title });
    if (st?.el) levar(st.el, u);
    else srcs.current.set(tab.id, u);
    return u;
  };

  /* ---------- Onde está cada explicação na página (lido ao vivo, ~0,7 s) ---------- */
  const wc = cur?.wc ?? null, faixa = useFaixas((s) => (wc == null ? undefined : s.faixas[wc]));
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
    const px = +(h ? (h.x + h.w / 2) / pw : fx).toFixed(4), py = +(h ? (h.y + h.h / 2) / ph : fy).toFixed(4);
    if (repick) {
      // marcar de novo: a explicação desatualizada passa a apontar para o elemento clicado
      setNotes(notes.map((x) => { if (x.id !== repick) return x; const { chk: _c, oculto: _o, ...r0 } = x; void _c; void _o; return { ...r0, target: h?.rotulo || undefined, ref: h?.rotulo || undefined, x: px, y: py }; }));
      setPicking(false); setHover(null); setSel(repick); setRepick(null);
      return;
    }
    const n = newNote({ title: h?.rotulo || 'Nova explicação', target: h?.rotulo || undefined, ref: h?.rotulo || undefined, x: px, y: py });
    setNotes([...notes, n]);
    setPicking(false);
    setHover(null);
    setSel(n.id);
    setEditing(n.id);
  };

  /* ---------- Mapa do sistema: percorre as telas e levanta tudo. Só leitura: muda de tela pelo endereço, nunca clica. ---------- */
  const telas = useMemo(() => data.telas ?? [], [data.telas]);
  const [mapMenu, setMapMenu] = useState(false);
  const [mapa, setMapa] = useState<{ feitas: number; fila: number; nome: string } | null>(null);
  const [manual, setManual] = useState(false);
  const [boletim, setBoletim] = useState(false);
  const bolAtual = useMemo(() => (data.base ? compararSistema(data.base, telas, data.bol) : null), [data.base, data.bol, telas]);
  const pararMapa = useRef(false);
  const LIMITE_TELAS = 40;
  const mapear = async (tudo: boolean) => {
    const st = tab ? lives.current.get(tab.id) : undefined;
    if (!desktop?.live.mapa || !desktop.live.ir || st?.wc == null || mapa) return;
    setMapMenu(false); setConfMsg(''); pararMapa.current = false;
    const id = st.wc, inicio = st.url;
    let lista: TelaSis[] = data.telas ?? [];
    const antes = lista;
    const hrefs = new Map<string, Map<string, string>>();
    const vistas = new Set<string>(); const fila: { nome: string; href: string; chave: string }[] = [];
    let novas = 0, refeitas = 0, puladas = 0, aviso = '';
    setMapa({ feitas: 0, fila: 0, nome: 'esta tela' });
    try {
      // Sistema inteiro: pede a tela inicial de novo, para levantar o que está no ar agora e não o que ficou aberto.
      if (tudo && inicio && /^https?:/i.test(inicio)) {
        let r: { url: string; mesma: boolean } | null = null;
        try { r = await desktop.live.ir(id, inicio, { recarregar: true }); } catch { /* endereço que o trama não recarrega: segue com a tela como está */ }
        // Se o sistema devolveu outra tela (quase sempre o login, com a sessão vencida), para aqui: levantar assim estragaria o mapa.
        if (r && (!r.mesma || chaveTela(r.url) !== chaveTela(inicio))) { setConfMsg('Não deu para levantar: ao recarregar, o sistema abriu outra tela (pode ter pedido login de novo). Entre no sistema, volte à tela inicial e mande mapear outra vez. Nada foi alterado.'); return; }
      }
      for (let n = 0; n < (tudo ? LIMITE_TELAS : 1); n += 1) {
        if (pararMapa.current) { aviso = ' Você parou o levantamento.'; break; }
        const l = await desktop.live.mapa(id);
        const ch = chaveTela(l.url);
        if (!vistas.has(ch)) {
          vistas.add(ch);
          const g = guardarTela(lista, l as unknown as Leitura, Date.now(), hrefs);
          lista = g.telas; if (g.nova) novas += 1; else refeitas += 1;
          onChange({ telas: lista });
          if (tudo) fila.push(...escolherLinks(l.links, inicio, new Set([...vistas, ...fila.map((f) => f.chave)])));
        }
        if (!tudo) break;
        // próxima tela ainda não vista
        let foi = false;
        while (fila.length && !foi && !pararMapa.current) {
          const prox = fila.shift()!;
          if (vistas.has(prox.chave)) continue;
          setMapa({ feitas: vistas.size, fila: fila.length, nome: prox.nome || 'próxima tela' });
          try {
            const r = await desktop.live.ir(id, prox.href);
            if (!r.mesma || (pareceLogin(r.url) && !pareceLogin(prox.href))) { aviso = ' O sistema pediu login de novo: entre outra vez e continue o levantamento.'; fila.length = 0; break; }
            if (vistas.has(chaveTela(r.url))) { vistas.add(prox.chave); continue; }
            foi = true;
          } catch { puladas += 1; vistas.add(prox.chave); }
        }
        if (!foi) break;
        if (n === LIMITE_TELAS - 1 && fila.length) aviso = ` Parei em ${LIMITE_TELAS} telas; ainda havia ${fila.length} na fila. Abra uma delas e mapeie de novo para continuar.`;
      }
      // Telas que já estavam no mapa e o menu não levou até elas: confere uma a uma pelo endereço.
      // Se o sistema não abre mais (erro ou desvio para outra tela), ela saiu do sistema e entra no boletim.
      if (tudo && !aviso && !pararMapa.current) {
        const conf: Conferida[] = [];
        for (const t of lista) {
          const ch = chaveTela(t.url);
          if (vistas.has(ch) || pararMapa.current) continue;
          if (perigoso(t.title, t.url)) continue;
          setMapa({ feitas: vistas.size, fila: 0, nome: t.title });
          try {
            const r = await desktop.live.ir(id, t.url);
            if (!r.mesma) { aviso = ' O sistema pediu login de novo: entre outra vez e continue o levantamento.'; break; }
            if ((r.codigo ?? 0) >= 400 || chaveTela(r.url) !== ch) { conf.push({ id: t.id, chave: ch, codigo: r.codigo ?? 0, destino: r.url }); continue; }
            const l = await desktop.live.mapa(id);
            if (chaveTela(l.url) !== ch) { conf.push({ id: t.id, chave: ch, codigo: 0, destino: l.url }); continue; }
            vistas.add(ch); lista = guardarTela(lista, l as unknown as Leitura, Date.now(), hrefs).telas; refeitas += 1;
          } catch { /* endereço recusado por segurança ou fora do ar: fica como estava */ }
        }
        if (!aviso && !pararMapa.current) {
          // Na dúvida, não marca: tela marcada como saída deixa o manual quando o boletim é concluído.
          const s = quemSaiu(conf, lista.length);
          const naoConferidas = new Set(conf.filter((c) => !s.fora.has(c.id)).map((c) => c.id));
          lista = marcarFora(lista, s.fora, Date.now()).map((t) => (naoConferidas.has(t.id) ? lista.find((x) => x.id === t.id)! : t));
          if (s.duvida) aviso = ` ${s.duvida} ${s.duvida === 1 ? 'tela do mapa não abriu' : 'telas do mapa não abriram'} como antes (sessão vencida, registro apagado ou sem permissão). Na dúvida, ${s.duvida === 1 ? 'ficou' : 'ficaram'} no manual como ${s.duvida === 1 ? 'estava' : 'estavam'}: se ${s.duvida === 1 ? 'saiu' : 'saíram'} mesmo do sistema, tire pelo Manual.`;
        }
      }
      lista = ligarTelas(lista, hrefs);
      const base = referencia(data.base, antes, lista);
      onChange(base && base !== data.base ? { telas: lista, base } : { telas: lista });
      const bol = base ? compararSistema(base, lista, data.bol) : null;
      if (tudo && inicio && lives.current.get(tab!.id)?.url !== inicio) { try { await desktop.live.ir(id, inicio); } catch { /* fica onde parou */ } }
      const c = contagem(lista);
      setConfMsg(`${novas ? `${novas} ${novas === 1 ? 'tela nova levantada' : 'telas novas levantadas'}` : ''}${novas && refeitas ? ' e ' : ''}${refeitas ? `${refeitas} ${refeitas === 1 ? 'atualizada' : 'atualizadas'}` : ''}${!novas && !refeitas ? 'Nenhuma tela nova' : ''}. O manual tem ${c.telas} ${c.telas === 1 ? 'tela' : 'telas'} e ${c.itens} elementos.${puladas ? ` ${puladas} ${puladas === 1 ? 'endereço foi pulado' : 'endereços foram pulados'} por segurança.` : ''}${tudo && novas + refeitas === 1 && !aviso ? ' Não achei links para outras telas: este sistema troca de tela por botões. Abra cada tela e use “Só esta tela”.' : ''}${aviso}${bol && !vazio(bol) ? ` O sistema mudou desde o último levantamento: ${resumoBoletim(bol)} Abra o Boletim.` : ''}`);
    } catch (e) { setConfMsg(`Não deu para levantar: ${String((e as Error)?.message ?? e)}`); } finally { setMapa(null); }
  };

  const read = async () => {
    if (!desktop || wc == null) return;
    setReading(true);
    try { setItems((await desktop.live.read(wc, { limite: 80 })).itens); } finally { setReading(false); }
  };
  /* ---------- Conferir o manual: cada explicação ainda aponta para algo que existe na tela? ---------- */
  const conferidas = useRef(new Set<string>());
  const conferir = useCallback(async (so?: string) => {
    if (!desktop?.live.check) return;
    setChecking(true); setConfMsg('');
    try {
      let ok = 0, mudou = 0, sumiu = 0, fora = 0, inc = '';
      // os resultados são aplicados no fim, sobre as abas como estiverem (a leitura demora e a pessoa pode editar no meio)
      const res = new Map<string, { c?: ReturnType<typeof avaliar>; alvoDe?: Map<string, string | undefined>; nomes?: string[]; inc?: boolean }>();
      for (const t of tabsRef.current) {
        const st = lives.current.get(t.id);
        const lista = conferiveis(t.notes);
        if ((so && t.id !== so) || !lista.length || st?.wc == null) continue;
        if (st.loading || (t.url && st.url && !sameScreen(st.url, t.url))) { fora += 1; continue; }
        conferidas.current.add(t.id);
        const alvos = lista.map((n) => n.target!);
        let l = await desktop.live.check(st.wc, alvos);
        if (l.achados.some((a) => !a)) {
          // segunda olhada: telas que montam aos poucos
          await new Promise((r) => window.setTimeout(r, 1200));
          const l2 = await desktop.live.check(st.wc, alvos);
          l = { url: l2.url, achados: l.achados.map((a, i) => a || l2.achados[i] || ''), nomes: l2.nomes.length >= l.nomes.length ? l2.nomes : l.nomes };
        }
        const c = avaliar(t.notes, l);
        if (c.inconclusivo) { inc = c.motivo ?? ''; res.set(t.id, { inc: true }); continue; }
        ok += c.ok; mudou += c.mudou; sumiu += c.sumiu;
        // só vale para a explicação que continua apontando para o mesmo alvo de quando a leitura começou
        const alvoDe = new Map(t.notes.map((n) => [n.id, n.target]));
        res.set(t.id, { c, alvoDe, nomes: l.nomes });
      }
      const agora = Date.now();
      if (res.size) setTabs(tabsRef.current.map((t) => { const r = res.get(t.id); return !r ? t : r.c ? { ...t, notes: aplicar(t.notes, { ...r.c, itens: r.c.itens.filter((x) => t.notes.find((n) => n.id === x.id)?.target === r.alvoDe?.get(x.id)) }, agora), conf: { em: agora }, vistos: (r.nomes ?? []).slice(0, 400), novos: novidades(t.vistos, r.nomes ?? [], t.notes, t.novos) } : { ...t, conf: { em: t.conf?.em ?? 0, inc: true } }; }));
      const total = ok + mudou + sumiu;
      const nNovos = tabsRef.current.reduce((n, t) => { const r = res.get(t.id); return n + (r?.c ? novidades(t.vistos, r.nomes ?? [], t.notes, t.novos).length : 0); }, 0);
      const partes = [mudou ? `${mudou} ${mudou === 1 ? 'mudou de nome' : 'mudaram de nome'}` : '', sumiu ? `${sumiu} ${sumiu === 1 ? 'sumiu' : 'sumiram'}` : ''].filter(Boolean).join(' e ');
      setConfMsg(inc && !total ? `Não deu para conferir. ${inc}` : !total ? (fora ? 'Volte para a tela explicada para conferir.' : 'Nada para conferir: marque as explicações em botões da tela.') : partes ? `${mudou + sumiu} de ${total} ${mudou + sumiu === 1 ? 'explicação desatualizada' : 'explicações desatualizadas'}: ${partes}.` : `Manual em dia: ${total} ${total === 1 ? 'explicação conferida' : 'explicações conferidas'}.${nNovos ? ` O sistema ganhou ${nNovos} ${nNovos === 1 ? 'botão novo' : 'botões novos'}.` : ''}`);
    } catch { setConfMsg('Não deu para ler a tela agora. Tente de novo.'); } finally { setChecking(false); }
  }, [setTabs]);
  // Confere sozinho uma vez por aba, quando a tela termina de carregar.
  const carregando = !!cur?.loading;
  useEffect(() => {
    if (!desktop?.live.check || wc == null || carregando || !tab || mode === 'treinar' || conferidas.current.has(tab.id)) return;
    if (!conferiveis(tab.notes).length || (tab.url && liveUrl && !sameScreen(liveUrl, tab.url))) return;
    const id = tab.id;
    const t = window.setTimeout(() => { if (!conferidas.current.has(id)) void conferir(id); }, 2500);
    return () => window.clearTimeout(t);
  }, [wc, carregando, tab, liveUrl, mode, conferir]);
  useEffect(() => { if (!confMsg) return; const t = window.setTimeout(() => setConfMsg(''), 9000); return () => window.clearTimeout(t); }, [confMsg]);

  /* ---------- Treinamento guiado: um passo por vez; só avança quando a pessoa acerta o lugar ---------- */
  const passo = tr ? notes[tr.i] : undefined;
  const acao = passo ? acaoDe(passo) : 'ver';
  const caixaDoPasso = useCallback((n: Hotspot): PageBox | null => {
    const b = boxes[n.id];
    if (b && b.w > 0) return b;
    if (!n.target && n.x != null && n.y != null) return { x: n.x * pw - 18, y: n.y * ph - 18, w: 36, h: 36 };
    return null;
  }, [boxes, pw, ph]);
  const comecarTreino = () => { setTrFim(null); setTrMsg(null); setTrFeito(false); setTr(comecar(Date.now())); };
  const pararTreino = () => { setTr(null); setTrMsg(null); setTrFeito(false); };
  const seguir = useCallback((como: 'certo' | 'pulou') => {
    setTrFeito(false); setTrSem(false);
    setTr((a) => {
      if (!a) return a;
      const b = avancar(a, como, trModo);
      if (b.i < notes.length) return b;
      const fim = fechar(b, notes.length, quem.trim() || 'Sem nome', tab?.id ?? '', trModo, Date.now(), wid('tr'));
      setTrFim(fim);
      onChange({ treinos: guardar((node.data as unknown as WebData).treinos, fim) });
      return null;
    });
  }, [trModo, notes.length, quem, tab?.id, onChange, node.data]);
  // ao entrar no passo: rola até o elemento; se ele não aparece em 4 s, oferece pular
  useEffect(() => {
    if (!tr || !passo) return;
    setTrSem(false);
    if (passo.target && wc != null && desktop) desktop.live.scrollTo(wc, passo.target).catch(() => {});
  }, [tr?.i, passo?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const temCaixa = !!(passo && caixaDoPasso(passo));
  useEffect(() => {
    if (!tr || !passo || acao === 'ver' || temCaixa) { setTrSem(false); return; }
    const t = window.setTimeout(() => setTrSem(true), 4000);
    return () => window.clearTimeout(t);
  }, [tr?.i, passo?.id, acao, temCaixa]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!trMsg) return; const t = window.setTimeout(() => setTrMsg(null), 2200); return () => window.clearTimeout(t); }, [trMsg]);
  const onShield = async (e: React.MouseEvent) => {
    if (!tr || !passo || trFeito) return;
    if (acao === 'ver') { setTrMsg({ t: 'Leia a explicação e clique em Próximo.', ok: true }); return; }
    const r = frame.current!.getBoundingClientRect();
    const k = pw / fw;
    const pt = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    if (!dentroDe(pt, caixaDoPasso(passo))) { setTr(errou(tr)); setTrMsg({ t: trModo === 'prova' && tr.errosNoPasso + 1 >= 2 ? 'Não é aqui. Veja a marca na tela.' : 'Não é aqui. Tente de novo.', ok: false }); return; }
    setTrFeito(true);
    if (acao === 'apontar') { setTrMsg({ t: 'Certo! Aqui o trama não clica de verdade.', ok: true }); window.setTimeout(() => seguir('certo'), 900); return; }
    try { if (wc != null) await desktop?.live.click?.(wc, pt.x, pt.y); } catch { /* a página pode ter trocado */ }
    if (acao === 'preencher') { cur?.el?.focus(); setTrMsg({ t: 'Certo! Digite no campo e clique em Próximo.', ok: true }); return; }
    setTrMsg({ t: 'Certo.', ok: true });
    window.setTimeout(() => seguir('certo'), 800);
  };
  const feitos = useMemo(() => porPessoa(data.treinos ?? [], tab?.id), [data.treinos, tab?.id]);
  useEffect(() => { if (mode !== 'treinar') { setTr(null); setTrFim(null); setTrFeito(false); } }, [mode]);
  useEffect(() => { setTr(null); setTrFim(null); }, [tab?.id]);

  const addItem = (it: PageItem) => {
    if (notes.some((n) => n.target === it.rotulo)) return;
    setNotes([...notes, newNote({ title: it.rotulo, target: it.rotulo, ref: it.rotulo, text: descreve(it), x: +((it.x + it.w / 2) / (pw || 1)).toFixed(4), y: +((it.y + it.h / 2) / (ph || 1)).toFixed(4) })]);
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
      if (e.key === 'Escape') { if (picking) { setPicking(false); setRepick(null); } else if (editing) setEditing(null); else if (!typing) close(); return; }
      if (typing || mode === 'treinar') return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); select(notes[Math.min(notes.length - 1, idx + 1)] ?? notes[0]); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); select(notes[Math.max(0, idx - 1)]); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') { e.preventDefault(); omniRef.current?.focus(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [picking, editing, close, select, notes, idx, mode]);

  const addTab = () => {
    const t = newTab('', 'Nova aba');
    setTabs([...tabs, t], tabs.length);
    setActive(tabs.length);
    window.setTimeout(() => omniRef.current?.focus(), 60);
  };
  const closeTab = (i: number) => {
    const { id } = tabs[i]; soltar.current.get(id)?.(); soltar.current.delete(id); lives.current.delete(id);
    if (tabs.length === 1) { setTabs([newTab('', 'Nova aba')], 0); setActive(0); return; }
    const next = tabs.filter((_, j) => j !== i);
    const a = Math.min(active > i ? active - 1 : active, next.length - 1);
    setTabs(next, a);
    setActive(a);
  };
  const switchTab = (i: number) => { setActive(i); onChange({ active: i }); };

  const away = !!(tab?.url && liveUrl && !sameScreen(liveUrl, tab.url));
  const explain = mode === 'explicar';
  const treinar = mode === 'treinar';
  const ruins = tab ? desatualizadas(tab) : 0;
  const sizeOk = SIZE_OPTS.some((o) => o.value === size) ? size : '0x0';

  const card = (n: Hotspot, i: number) => {
    const on = sel === n.id;
    const ed = editing === n.id;
    const found = !n.target || !desktop || wc == null || !!boxes[n.id];
    return (
      <div key={n.id} ref={(el) => { if (el) cards.current.set(n.id, el); else cards.current.delete(n.id); }} className={`note-card${on ? ' on' : ''}${n.chk && !n.oculto ? ' stale' : ''}`} role="button" tabIndex={0}
        onClick={() => select(n)} onDoubleClick={() => setEditing(n.id)} aria-label={`Explicação ${i + 1}: ${n.title}`}>
        {ed ? (
          <div onClick={(e) => e.stopPropagation()}>
            <div className="hd"><span className="n">{i + 1}</span><input autoFocus defaultValue={n.title} placeholder="Título" onBlur={(e) => patchNote(n.id, { title: e.target.value })} /></div>
            <textarea defaultValue={n.text} placeholder="O que este botão faz, quando usar…" onBlur={(e) => patchNote(n.id, { text: e.target.value })} />
            <input style={{ marginTop: 6, fontSize: 12 }} defaultValue={n.target ?? ''} placeholder="Texto do botão na tela (para achar ao vivo)" onBlur={(e) => patchNote(n.id, { target: e.target.value.trim() || undefined })} />
            <label className="note-acao">No treinamento
              <select value={acaoDe(n)} onChange={(e) => patchNote(n.id, { acao: e.target.value as Hotspot['acao'] })} title={ACOES.find((a) => a.v === acaoDe(n))?.d}>
                {ACOES.map((a) => <option key={a.v} value={a.v}>{a.t}</option>)}
              </select>
            </label>
            {n.oculto && <button className="btn g sm" style={{ marginTop: 6 }} onClick={() => patchNote(n.id, { oculto: undefined })}>Voltar a conferir esta explicação</button>}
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
            {n.chk && !n.oculto ? (
              <div className="stale-box" onClick={(e) => e.stopPropagation()}>
                <b><Icon name="alert" />Desatualizada</b>
                {n.chk.st === 'mudou' && n.chk.sug
                  ? <span className="de-para"><s>{n.target}</s><Icon name="arrow" /><b>{n.chk.sug}</b></span>
                  : <span className="de-para"><s>{n.target}</s><Icon name="arrow" /><em>não existe mais</em></span>}
                <span>{n.chk.st === 'mudou' && n.chk.sug ? 'O botão parece ter mudado de nome no sistema.' : 'Este botão saiu desta tela.'} Visto em {new Date(n.chk.em).toLocaleDateString('pt-BR')}.</span>
                <div className="acts">
                  {n.chk.sug && <button className="btn sm" onClick={() => setNotes(notes.map((x) => (x.id === n.id ? aceitar(x) : x)))}><Icon name="check" />Usar “{n.chk.sug.slice(0, 22)}”</button>}
                  <button className="btn g sm" onClick={() => { setRepick(n.id); setPicking(true); }}><Icon name="target" />Marcar de novo</button>
                  <button className="btn g sm" onClick={() => setNotes(notes.map((x) => (x.id === n.id ? ignorar(x) : x)))} title="O botão existe, mas fica escondido (num menu, por exemplo). Não conferir mais.">Fica escondido</button>
                </div>
              </div>
            ) : !found && <div className="miss">Não está visível agora — clique para procurar na página.</div>}
          </>
        )}
      </div>
    );
  };

  const column = (list: { n: Hotspot; i: number }[], side: 'left' | 'right') => (
    <div className="live-col" onScroll={relayout} aria-label={side === 'left' ? 'Explicações à esquerda' : 'Explicações à direita'}>
      {side === 'left' && (tab?.novos?.length ?? 0) > 0 && (
        <div className="nov-box" aria-label="Novidades do sistema">
          <b><Icon name="spark" />O sistema mudou</b>
          <span>{tab!.novos!.length === 1 ? 'Apareceu 1 botão novo' : `Apareceram ${tab!.novos!.length} botões novos`} nesta tela desde a última conferência. Ainda sem explicação.</span>
          <div className="nov-lista">
            {tab!.novos!.slice(0, 8).map((nome) => (
              <button key={nome} className="nov-chip" title="Criar uma explicação para este botão" onClick={() => tab && patchTab(tab.id, { notes: [...notes, newNote({ title: nome, target: nome, ref: nome })], novos: (tab.novos ?? []).filter((x) => x !== nome) })}><Icon name="plus" /><span className="ell">{nome}</span></button>
            ))}
          </div>
          <button className="btn g sm" onClick={() => tab && patchTab(tab.id, { novos: [] })}>Dispensar</button>
        </div>
      )}
      {side === 'left' && <Titulo n={4} icone="note">Explicações</Titulo>}
      {side === 'right' && items && (
        <>
          <Titulo n={4} icone="list" lado={<button className="btn g sm" onClick={() => setItems(null)}><Icon name="x" /></button>}>Elementos da tela</Titulo>
          <div className="live-items">
            {items.filter((it) => it.tipo !== 'secao' || it.rotulo.length < 40).slice(0, 60).map((it, k) => (
              <button key={k} className="live-item" onClick={() => addItem(it)} title="Adicionar como explicação" disabled={notes.some((n) => n.target === it.rotulo)}>
                <span className="k">{KIND_LABEL[it.tipo]}</span><span className="ell">{it.rotulo}</span><Icon name={notes.some((n) => n.target === it.rotulo) ? 'check' : 'plus'} />
              </button>
            ))}
          </div>
          <Titulo n={4} icone="note">Explicações</Titulo>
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

  const INSTR = { clicar: 'Clique em', preencher: 'Clique no campo', apontar: 'Mostre onde fica', ver: '' } as const;
  const painelTreino = () => (
    <div className="live-col tr-col" aria-label="Treinamento guiado">
      <Titulo n={4} icone="flag">Treinamento guiado</Titulo>
      {tr && passo ? (
        <div className="tr-card">
          <div className="tr-prog" aria-label={`Passo ${tr.i + 1} de ${notes.length}`}><i style={{ width: `${(tr.i / notes.length) * 100}%` }} /></div>
          <span className="mono t3">PASSO {tr.i + 1} DE {notes.length}</span>
          <b>{passo.title || 'Sem título'}</b>
          {passo.text && <p>{passo.text}</p>}
          {acao !== 'ver' && <div className="tr-faca"><Icon name="target" />{INSTR[acao]} <b>“{passo.target || passo.title}”</b>{acao === 'apontar' ? ' (o trama não clica de verdade)' : ''}</div>}
          {trSem && <div className="miss">Não achei este botão na tela agora. Ele pode estar em outra tela ou dentro de um menu.</div>}
          <div className="acts">
            {(acao === 'ver' || (acao === 'preencher' && trFeito)) && <button className="btn sm" onClick={() => seguir('certo')}><Icon name="fwd" />Próximo</button>}
            <button className="btn g sm" onClick={() => seguir('pulou')}>Pular</button>
            <button className="btn g sm" style={{ marginLeft: 'auto' }} onClick={pararTreino}>Parar</button>
          </div>
          <small className="t3">{tr.certos} certos · {tr.erros} {tr.erros === 1 ? 'erro' : 'erros'}{tr.pulados ? ` · ${tr.pulados} pulados` : ''}</small>
        </div>
      ) : trFim ? (
        <div className={`tr-card fim${passou(trFim) ? ' ok' : ''}`}>
          <span className="mono t3">{trFim.modo === 'prova' ? 'PROVA' : 'TREINO GUIADO'}</span>
          <b>{passou(trFim) ? (trFim.modo === 'prova' ? 'Aprovado' : 'Treino concluído') : 'Ainda não foi desta vez'}</b>
          <div className="tr-nums"><span><b>{trFim.certos}/{trFim.passos}</b>passos</span><span><b>{trFim.erros}</b>{trFim.erros === 1 ? 'erro' : 'erros'}</span><span><b>{tempo(trFim.seg)}</b>tempo</span></div>
          {trFim.pulados > 0 && <p>{trFim.pulados} {trFim.pulados === 1 ? 'passo pulado' : 'passos pulados'}. Para concluir, faça todos.</p>}
          {trFim.ajuda > 0 && <p>{trFim.ajuda} {trFim.ajuda === 1 ? 'passo precisou' : 'passos precisaram'} da marca na tela.</p>}
          <div className="acts">
            <button className="btn sm" onClick={comecarTreino}><Icon name="reload" />De novo</button>
            {trFim.modo === 'guiado' && passou(trFim) && <button className="btn g sm" onClick={() => { setTrModo('prova'); comecarTreino(); }}>Fazer a prova</button>}
            <button className="btn g sm" onClick={() => setMode('explicar')}>Voltar</button>
          </div>
        </div>
      ) : (
        <div className="tr-card">
          <b>{tab?.title || 'Esta tela'}: {notes.length} {notes.length === 1 ? 'passo' : 'passos'}</b>
          <label className="tr-campo">Quem vai treinar<input value={quem} onChange={(e) => setQuem(e.target.value)} placeholder="Nome" maxLength={60} /></label>
          <div className="seg" role="group" aria-label="Tipo de treino">
            <button className={trModo === 'guiado' ? 'on' : ''} onClick={() => setTrModo('guiado')} title="Mostra onde clicar em cada passo">Guiado</button>
            <button className={trModo === 'prova' ? 'on' : ''} onClick={() => setTrModo('prova')} title="Não mostra onde clicar: a pessoa precisa saber">Prova</button>
          </div>
          <p>{trModo === 'guiado' ? 'O trama mostra onde clicar. Só avança quando a pessoa acerta o lugar.' : 'Sem marcas na tela: a pessoa lê o passo e precisa achar o botão sozinha.'}</p>
          <div className="tr-aviso"><Icon name="alert" />Os cliques certos valem no sistema de verdade. Passos marcados como Apontar não clicam.</div>
          <div className="acts"><button className="btn sm" disabled={!desktop || wc == null || !notes.length} onClick={comecarTreino}><Icon name="play" />Começar</button></div>
          {!desktop && <div className="miss">O treinamento funciona no app de desktop do trama.</div>}
        </div>
      )}
      {feitos.length > 0 && (
        <>
          <Titulo n={4} icone="users">Quem já treinou esta tela</Titulo>
          <div className="tr-lista">
            {feitos.slice(0, 12).map((t) => (
              <div key={t.id} className={`tr-linha${passou(t) ? ' ok' : ''}`} title={`${t.certos}/${t.passos} passos · ${t.erros} erros · ${tempo(t.seg)}`}>
                <Icon name={passou(t) ? 'check' : 'clock'} /><span className="ell">{t.quem}</span>
                <small>{t.modo === 'prova' ? 'prova' : 'guiado'} · {t.certos}/{t.passos} · {new Date(t.em).toLocaleDateString('pt-BR')}</small>
              </div>
            ))}
          </div>
          <small className="t3">Os resultados ficam neste quadro, neste computador.</small>
        </>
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
              {desatualizadas(t) > 0 && <span className="web-warn" title={`${desatualizadas(t)} desatualizada(s)`}>!{desatualizadas(t)}</span>}
              <button className="x" aria-label={`Fechar aba ${t.title}`} onClick={(e) => { e.stopPropagation(); closeTab(i); }}><Icon name="x" /></button>
            </div>
          ))}
          <button className="btn i g" aria-label="Nova aba" onClick={addTab} style={{ alignSelf: 'center' }}><Icon name="plus" /></button>
        </div>
        <div className="seg" role="group" aria-label="Modo">
          <button className={explain ? 'on' : ''} onClick={() => setMode('explicar')}><Icon name="note" />Explicar</button>
          <button className={mode === 'navegar' ? 'on' : ''} onClick={() => setMode('navegar')}><Icon name="globe" />Navegar</button>
          <button className={treinar ? 'on' : ''} disabled={!notes.length} title={notes.length ? 'Treinamento guiado: um passo por vez' : 'Crie explicações primeiro'} onClick={() => setMode('treinar')}><Icon name="flag" />Treinar</button>
        </div>
        <button className="btn" onClick={() => onAskAI(`Explique a tela ao vivo "${data.title || tab?.title || 'Tela'}" (espaco_id "${spaceId}"${stepId ? `, etapa_id "${stepId}"` : ''}, id "${node.id}", aba ${active}${tab?.url ? `, endereço ${tab.url}` : ''}). Use ler_tela para ler os elementos reais e explicar_tela para escrever uma explicação curta, em português, de cada botão, aba, filtro e indicador importante.`)}><Icon name="spark" />Explicar com IA</button>
      </div>

      <div className="live-bar">
        <button className="btn i g" aria-label="Voltar" disabled={!cur?.back} onClick={() => cur?.el?.goBack()}><Icon name="back" /></button>
        <button className="btn i g" aria-label="Avançar" disabled={!cur?.fwd} onClick={() => cur?.el?.goForward()}><Icon name="fwd" /></button>
        <button className="btn i g" aria-label="Recarregar" onClick={() => cur?.el?.reload()}><Icon name="reload" /></button>
        <CampoEndereco key={tab?.id} className="live-omni" campo={omniRef} url={liveUrl} carregando={!!cur?.loading} placeholder="Digite o endereço do sistema ou pesquise" ir={go} />
        {explain && (
          <>
            <button className={`btn ${picking ? 'on' : 'g'}`} disabled={!desktop || wc == null} onClick={() => setPicking((p) => !p)}><Icon name="target" />+ Explicação</button>
            <button className="btn g" disabled={!desktop || wc == null || reading} onClick={read}><Icon name="list" />{reading ? 'Lendo…' : 'Ler tela'}</button>
            <span className="map-wrap">
              <button className={`btn ${mapMenu ? 'on' : 'g'}`} disabled={!desktop?.live.mapa || wc == null || !!mapa} aria-expanded={mapMenu} onClick={() => setMapMenu((v) => !v)} title="Levanta tudo o que existe nas telas do sistema para virar manual. Só lê: não clica em nada."><Icon name="route" />{mapa ? 'Levantando…' : 'Mapear sistema'}</button>
              {mapMenu && (
                <div className="float map-menu" role="menu">
                  <button role="menuitem" onClick={() => void mapear(true)}><b>O sistema inteiro</b><span>Percorre o menu e as telas ligadas (até {LIMITE_TELAS}). Só navega pelos endereços: não clica em botões, não preenche nada e pula “sair”, “excluir” e downloads.</span></button>
                  <button role="menuitem" onClick={() => void mapear(false)}><b>Só esta tela</b><span>Para telas que abrem por botão. Abra a tela e levante uma por vez.</span></button>
                </div>
              )}
            </span>
            {data.base && bolAtual && <button className="btn g live-bol" disabled={!!mapa} onClick={() => setBoletim(true)} title="O que mudou no sistema desde o levantamento anterior: só as telas que mudaram, com antes e depois, e uma prova rápida para a equipe"><Icon name="flag" />Boletim{bolAtual.telas.length ? ` (${bolAtual.telas.length})` : ''}</button>}
            {telas.length > 0 && <button className="btn g" onClick={() => setManual(true)} title="Revisar os textos e exportar em HTML, PDF ou Word"><Icon name="book" />Manual ({telas.length})</button>}
            <button className={`btn ${ruins ? 'warn' : 'g'}`} disabled={!desktop?.live.check || wc == null || checking} onClick={() => conferir()} title={`Confere se cada explicação ainda aponta para um botão que existe. ${haQuanto(tab?.conf?.em ?? 0, Date.now())}.`}><Icon name="check" />{checking ? 'Conferindo…' : ruins ? `Conferir (${ruins})` : 'Conferir'}</button>
          </>
        )}
        {mode === 'navegar' && <button className="btn g" disabled={!desktop || wc == null} onClick={() => snapshot(true)} title="Esta passa a ser a tela explicada desta aba"><Icon name="flag" />Fixar esta tela</button>}
        <Select label="Tamanho da tela" value={sizeOk} options={SIZE_OPTS} minWidth={150} onChange={(v) => { const [w, h] = v.split('x').map(Number); onChange({ vw: w || undefined, vh: h || undefined }); }} />
      </div>

      <div className="live-body" ref={body}>
        {treinar ? painelTreino() : column(explain ? left : [], 'left')}
        <div className="live-stage" ref={stage}>
          <div className={`live-frame${treinar ? ' treino' : ''}`} ref={frame} style={{ width: fw, height: fh }}>
            {desktop ? tabs.map((t) => {
              if (!srcs.current.has(t.id)) srcs.current.set(t.id, t.url || 'about:blank');
              const on = t.id === tab?.id;
              return createElement('webview', {
                key: t.id, ref: bind(t), src: srcs.current.get(t.id), partition: 'persist:trama-navegador',
                style: { width: vw, height: vh, transform: `scale(${zoom})`, transformOrigin: '0 0', visibility: on ? 'visible' : 'hidden', zIndex: on ? 1 : 0 },
              });
            }) : tab?.thumb ? <img src={tab.thumb} alt={tab.title} /> : (
              <div className="web-empty"><Icon name="monitor" className="lg" /><span>A tela ao vivo funciona no app de desktop do trama.</span></div>
            )}
            {desktop && cur?.loading && cur.wc == null && <EsqueletoNavegador sobre style={{ zIndex: 2 }} />}
            {explain && notes.map((n, i) => {
              const m = markOf(n);
              return m ? <div key={n.id} className={`live-mark${sel === n.id ? ' on' : ''}`} style={{ left: m.x - 3, top: m.y - 3, width: m.w + 6, height: m.h + 6, zIndex: 3 }}><b>{i + 1}</b></div> : null;
            })}
            {treinar && tr && passo && (() => {
              const m = mostraOnde(trModo, tr) ? markOf(passo) : null;
              return <>
                {m && <div className="live-mark on spot" style={{ left: m.x - 3, top: m.y - 3, width: m.w + 6, height: m.h + 6, zIndex: 3 }}><b>{tr.i + 1}</b></div>}
                {!(trFeito && acao === 'preencher') && <div className="live-shield" onClick={onShield} aria-label="Clique no lugar certo da tela" />}
              </>;
            })()}
            {treinar && !tr && <div className="live-shield off" />}
            {picking && <div className="live-pick" onMouseMove={onPickMove} onClick={onPick} onMouseLeave={() => setHover(null)} aria-label="Clique no elemento que quer explicar" />}
            {picking && hover && hover.w > 0 && <div className="live-hover" style={{ left: (hover.x * fw) / pw, top: (hover.y * fw) / pw, width: (hover.w * fw) / pw, height: (hover.h * fw) / pw }} />}
          </div>
          {!desktop && <div className="float live-banner">Abra no app de desktop para navegar no sistema real.</div>}
          <FaixaNavegador id={wc} />
          {desktop && away && !faixa && (
            <div className="float live-banner">
              {treinar ? 'O sistema foi para outra tela.' : explain ? 'Você saiu da tela explicada.' : 'Navegando fora da tela explicada.'}
              <button className="btn sm" onClick={() => go(tab!.url)}><Icon name="back" />Voltar para a tela</button>
              {!explain && <button className="btn g sm" onClick={() => snapshot(true)}>Usar esta</button>}
            </div>
          )}
          {picking && <div className="float live-banner">{repick ? 'Clique no botão certo para esta explicação' : 'Clique no botão, aba ou campo que quer explicar'} <button className="btn g sm" onClick={() => { setPicking(false); setRepick(null); }}>Cancelar</button></div>}
          {confMsg && !picking && !treinar && <div className={`float live-banner conf${/desatualizad|Não deu/.test(confMsg) ? ' warn' : ''}`} role="status">{confMsg}<button className="btn i g sm" aria-label="Fechar aviso" onClick={() => setConfMsg('')}><Icon name="x" /></button></div>}
          {mapa && <div className="float live-banner mapa" role="status"><span className="map-pulso" />Levantando {mapa.nome}… {mapa.feitas} {mapa.feitas === 1 ? 'tela pronta' : 'telas prontas'}{mapa.fila ? `, ${mapa.fila} na fila` : ''}. Não mexa na página agora.<button className="btn g sm" onClick={() => { pararMapa.current = true; }}>Parar</button></div>}
          {trMsg && <div className={`float live-banner tr-msg ${trMsg.ok ? 'ok' : 'no'}`} role="status">{trMsg.t}</div>}
          {explain && notes.length > 0 && (
            <div className="float live-steps" role="group" aria-label="Passo a passo">
              <button className="btn i g" aria-label="Anterior" onClick={() => select(notes[Math.max(0, idx - 1)])} disabled={idx <= 0}><Icon name="back" /></button>
              <span className="mono t3" style={{ minWidth: 54, textAlign: 'center' }}>{idx >= 0 ? idx + 1 : '–'} / {notes.length}</span>
              <button className="btn i g" aria-label="Próximo" onClick={() => select(notes[idx < 0 ? 0 : Math.min(notes.length - 1, idx + 1)])} disabled={idx >= notes.length - 1}><Icon name="fwd" /></button>
            </div>
          )}
        </div>
        {treinar ? <div className="live-col" /> : column(explain ? right : [], 'right')}
        {explain && (
          <svg className="live-lines" aria-hidden="true">
            {lines.map((l) => <path key={l.id} d={l.d} className={l.on ? 'on' : ''} />)}
          </svg>
        )}
      </div>
      {boletim && data.base && <Boletim nome={data.sistema ?? nomeSistema(data.title, telas)} base={data.base} telas={telas} ajustes={data.bol ?? {}} autor={meuNome || undefined}
        onAjustes={(bol) => onChange({ bol })} onConcluir={() => { onChange({ telas: concluir(telas), base: undefined, bol: undefined }); setBoletim(false); setConfMsg('Boletim concluído. O mapa de agora passa a ser a referência para a próxima atualização.'); }} onClose={() => setBoletim(false)} />}
      {manual && telas.length > 0 && <ManualSistema nome={data.sistema ?? nomeSistema(data.title, telas)} onNome={(n) => onChange({ sistema: n })} telas={telas} tabs={tabs} autor={meuNome || undefined} onChange={(t) => onChange({ telas: t })} onClose={() => setManual(false)} />}
      <span hidden>{shortUrl(liveUrl)}</span>
    </div>
  );
}
