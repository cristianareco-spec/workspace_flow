/**
 * Puxar o fio (0.43): escolha um elemento e o quadro mostra de onde ele vem e aonde leva; escolha outro e o novelo rola até
 * lá pelo caminho mais curto; junte os passos e isso vira uma história. As regras são de data/puxarFio.ts.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useReactFlow, useViewportStore } from '@xyflow/react';
import { useReducedMotion } from 'motion/react';
import { useTrama } from '../../../data/store';
import type { TramaEdge, TramaNode } from '../../../data/types';
import { alcance, chegada, duraFio, emFila, MAX_PASSOS, montarGrafo, novoId, passosVivos, rota, tempoDoPasso, textoSugerido, type Faixa, type Fio, type Historia } from '../../../data/puxarFio';
import { useFio, type Modo, type Plano, type Trecho } from './estado';
import { detalheDe, historiaDe, nomeDe } from './historias';
import { Laco, Novelo, type Caixa } from './Novelo';
import { Ficha } from './Ficha';
import { Contar, Escrever } from './ContarEscrever';

type Props = { nodes: TramaNode[]; edges: TramaEdge[]; quadro: string; readOnly: boolean; pedirIA: (t: string) => void; dizer: (t: string) => void; /** Quadro com fases: troca a história pelas fases. */ porFases?: () => void };
const NADA: Historia[] = [];

export function PuxarFio(p: Props) {
  const modo = useFio((s) => (s.quadro === p.quadro ? s.modo : null));
  useEffect(() => () => { if (useFio.getState().quadro === p.quadro) useFio.getState().soltar(); }, [p.quadro]);
  return modo ? <Aberto {...p} modo={modo} /> : null;
}

/** O que está à vista: quem fica aceso, por onde o fio passa e onde o novelo pousa. */
type Cena = { fios: (Fio & { salto?: number })[]; passados: Fio[]; fortes: string[]; fracos: string[]; casa: string; rola: boolean; lacos: string[]; saltos: number; bola: Faixa };
const FICHA = 360, LEGENDA = 232, MUITO = 60;

function Aberto({ nodes, edges, quadro, readOnly, pedirIA, dizer, porFases, modo }: Props & { modo: Modo }) {
  const rf = useReactFlow<TramaNode, TramaEdge>(), calmo = !!useReducedMotion(), { mudar, soltar } = useFio.getState();
  const esc = useViewportStore((s) => Math.round(Math.max(1, Math.min(2.4, 0.8 / s.transform[2])) * 5) / 5);
  useEffect(() => { useFio.setState({ esc }); }, [esc]);
  const g = useMemo(() => montarGrafo(nodes, edges), [nodes, edges]), porId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const nome = useCallback((id: string) => nomeDe(porId.get(id)), [porId]);
  const caixa = useCallback((id: string): Caixa | null => {
    const n = rf.getInternalNode(id); if (!n) return null;
    const { x, y } = n.internals.positionAbsolute; return { x, y, w: n.measured.width ?? n.width ?? 240, h: n.measured.height ?? n.height ?? 80 };
  }, [rf]);

  /* ---------- As histórias deste quadro ---------- */
  const guardadas = useTrama((s) => s.boards[quadro]?.historias) ?? NADA;
  const h = modo.k === 'puxar' ? undefined : modo.rascunho ?? guardadas.find((x) => x.id === modo.historia);
  const vivos = useMemo(() => (h ? passosVivos(g, h.passos) : []), [g, h]), achado = modo.k === 'puxar' ? 0 : vivos.findIndex((p) => p.id === modo.passo);
  // O elemento do passo aberto sumiu: segue dali, sem voltar ao começo.
  const ultimo = useRef(0), i = achado >= 0 ? achado : modo.k !== 'puxar' && modo.passo ? Math.max(0, Math.min(ultimo.current, vivos.length - 1)) : 0;
  useEffect(() => { ultimo.current = i; }, [i]);
  /** Mexeu, guardou: a sugestão deixa de ser rascunho na primeira mudança. */
  const guardar = useCallback((nova: Historia) => {
    const l = useTrama.getState().boards[quadro]?.historias ?? NADA;
    useTrama.getState().guardarHistorias(quadro, l.some((x) => x.id === nova.id) ? l.map((x) => (x.id === nova.id ? nova : x)) : [...l, nova]);
    mudar({ historia: nova.id, rascunho: undefined });
  }, [quadro, mudar]);

  /* ---------- O que acender ---------- */
  const cena = useMemo((): Cena | null => {
    if (modo.k === 'puxar') {
      const { de, lado, ate } = modo; if (!g.sai.has(de)) return null;
      const base = { passados: [], fracos: [], saltos: 1, bola: [1, 0.74] as Faixa };
      if (ate && g.sai.has(ate)) {
        const r = rota(g, de, ate);
        return r ? { ...base, fios: r.fios, fortes: r.nos, casa: r.nos[r.nos.length - 1], rola: true, lacos: [de, ate] } : { ...base, fios: [], fortes: [de, ate], casa: de, rola: false, lacos: [de, ate] };
      }
      const a = alcance(g, de, lado);
      return { ...base, fios: a.fios, fortes: [...a.nos.keys()], casa: de, rola: false, lacos: [de], saltos: Math.max(1, ...a.fios.map((f) => f.salto)) };
    }
    const cur = vivos[i]; if (!cur) return null;
    const ch = chegada(g, vivos, i), agora = new Set(ch.fios.map((f) => f.lig)), passados = new Map<string, Fio>();
    for (let j = 1; j < i; j++) for (const f of chegada(g, vivos, j).fios) if (!agora.has(f.lig)) passados.set(f.lig, f);
    const tam = (k: number) => 1.16 - 0.5 * (k / Math.max(1, vivos.length - 1));
    return { fios: ch.fios, passados: [...passados.values()], fortes: [...new Set([cur.alvo, ...ch.fios.flatMap((f) => [f.de, f.para])])], fracos: vivos.slice(0, i).map((p) => p.alvo), casa: cur.alvo, rola: ch.fios.length > 0, lacos: [cur.alvo], saltos: 1, bola: [tam(Math.max(0, i - 1)), tam(i)] };
  }, [g, modo, vivos, i]);
  // O elemento sumiu, ou a história ficou sem nenhum passo à vista: não há o que mostrar.
  useEffect(() => { if (!cena && modo.k !== 'escrever') soltar(); }, [cena, modo.k, soltar]);

  /* ---------- A câmera ---------- */
  const antes = useRef<ReturnType<typeof rf.getViewport> | null>(null);
  const enquadrar = useCallback((ids: string[], k: Modo['k']): number => {
    const el = document.querySelector<HTMLElement>('.canvas-root .react-flow'), l = ids.map(caixa).filter((c) => !!c); if (!el || !l.length) return 0;
    const x0 = Math.min(...l.map((c) => c.x)) - 14, y0 = Math.min(...l.map((c) => c.y)) - 46, x1 = Math.max(...l.map((c) => c.x + c.w)) + 14, y1 = Math.max(...l.map((c) => c.y + c.h)) + 14;
    const W = el.clientWidth, H = el.clientHeight, m = k === 'contar' ? { top: 32, bottom: Math.min(LEGENDA, H * 0.36), left: 48, right: 48 } : { top: 72, bottom: 40, left: 40, right: Math.min(FICHA + 32, W * 0.42) };
    const v = rf.getViewport(), dentro = x0 * v.zoom + v.x >= m.left - 8 && y0 * v.zoom + v.y >= m.top - 24 && x1 * v.zoom + v.x <= W - m.right + 8 && y1 * v.zoom + v.y <= H - m.bottom + 8;
    if (dentro && v.zoom >= 0.55 && k !== 'contar') return 0;
    // No meio do espaço que a ficha ou a legenda deixam livre.
    const lw = W - m.left - m.right, lh = H - m.top - m.bottom, zoom = Math.max(0.12, Math.min(k === 'contar' ? 1.2 : Math.max(0.7, Math.min(1, v.zoom)), lw / (x1 - x0), lh / (y1 - y0)));
    const novo = { zoom, x: m.left + lw / 2 - ((x0 + x1) / 2) * zoom, y: m.top + lh / 2 - ((y0 + y1) / 2) * zoom };
    if (Math.hypot(novo.x - v.x, novo.y - v.y) < 6 && Math.abs(novo.zoom - v.zoom) < 0.02) return 0;
    const duration = calmo ? 0 : 560; void rf.setViewport(novo, { duration, interpolate: 'linear' });
    return duration;
  }, [caixa, rf, calmo]);
  useEffect(() => { if (modo.k === 'contar' && !antes.current) antes.current = rf.getViewport(); }, [modo.k, rf]);

  /* ---------- O desenho ---------- */
  const assinatura = cena && [modo.k === 'contar', modo.k === 'puxar' ? `${modo.de} ${modo.lado} ${modo.ate ?? ''}` : vivos[i].id, cena.casa, ...cena.fios.map((f) => `${f.lig}${f.volta ? '<' : '>'}`)].join('|');
  useLayoutEffect(() => {
    if (!cena) return;
    const acesos: Record<string, { volta?: boolean; passado?: boolean }> = {};
    for (const f of cena.passados) acesos[f.lig] = { volta: f.volta, passado: true };
    for (const f of cena.fios) acesos[f.lig] = { volta: f.volta };
    // O novelo fica onde está até o caminho novo ser medido; o fio espera enrolado.
    useFio.setState((s) => ({ acesos, plano: s.plano && { ...s.plano, faixas: {} } }));
    let vale = true;
    const espera = enquadrar(modo.k === 'puxar' ? cena.fortes : [...new Set([cena.casa, ...cena.fortes])], modo.k);
    // Mede depois da câmera: antes disso, uma ligação fora da tela ainda não existe no desenho.
    const t = window.setTimeout(() => requestAnimationFrame(() => { if (vale) useFio.setState((s) => ({ plano: planejar(cena, s.plano, caixa, rf.getZoom(), calmo) })); }), espera * 0.86);
    return () => { vale = false; window.clearTimeout(t); };
  }, [assinatura]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Andar pela história ---------- */
  const ir = useCallback((k: number, toca = false) => { const p = vivos[Math.max(0, Math.min(vivos.length - 1, k))]; if (p) mudar({ passo: p.id, toca }); }, [vivos, mudar]);
  const sair = useCallback(() => {
    if (modo.k !== 'puxar' && modo.volta) { mudar({ k: 'escrever', volta: undefined, toca: false }); return; }
    if (antes.current && modo.k === 'contar') void rf.setViewport(antes.current, { duration: calmo ? 0 : 420 });
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    soltar();
  }, [modo, mudar, soltar, rf, calmo]);
  const contar = (x: { historia: string; rascunho?: Historia; passo?: string; volta?: boolean }) => useFio.getState().entrar(quadro, { k: 'contar', ...x });
  const plano = useFio((s) => s.plano), toca = modo.k === 'contar' && !!modo.toca, atual = vivos[i];
  useEffect(() => {
    if (!toca || !atual) return;
    const fim = i >= vivos.length - 1, t = window.setTimeout(() => (fim ? mudar({ toca: false }) : ir(i + 1, true)), (plano ? plano.pulo + plano.dura : 0) + tempoDoPasso(atual));
    return () => window.clearTimeout(t);
  }, [toca, i, atual?.id, plano?.vez]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Clique e teclado ---------- */
  const noQuadro = (id: string | null, dois = false) => {
    if (modo.k === 'contar') { if (i < vivos.length - 1) ir(i + 1); return; }
    if (modo.k === 'escrever') {
      if (!id || dois || !h || readOnly || !g.sai.has(id)) return;
      if (h.passos.length >= MAX_PASSOS) { dizer(`Uma história vai até ${MAX_PASSOS} passos. Tire um para pôr outro.`); return; }
      const novo = { id: novoId(), alvo: id, titulo: '', texto: textoSugerido(g, id, nome, detalheDe(porId.get(id))) }, onde = atual ? h.passos.findIndex((p) => p.id === atual.id) + 1 : h.passos.length;
      guardar({ ...h, passos: [...h.passos.slice(0, onde), novo, ...h.passos.slice(onde)] }); mudar({ passo: novo.id });
      return;
    }
    if (modo.k !== 'puxar') return;
    if (!id) { if (modo.ate) mudar({ ate: undefined }); else soltar(); } else mudar({ ate: id === modo.de || !g.sai.has(id) ? undefined : id });
  };
  const teclas = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null, digita = t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if (t?.closest?.('.dialog-back, .cd-win')) return;
    if (digita) { if (e.key === 'Escape' && t.closest('.pf-ficha')) { t.blur(); e.stopPropagation(); } return; }
    // Buscar e o zoom continuam valendo; o que edita o quadro, não.
    if (e.ctrlKey || e.metaKey || e.altKey) { if (!(modo.k === 'puxar' && e.key.toLowerCase() === 'k') && !'0=+-'.includes(e.key)) e.stopPropagation(); return; }
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); if (modo.k === 'puxar' && modo.ate) mudar({ ate: undefined }); else sair(); return; }
    const alvo = e.key === 'Enter' && modo.k !== 'contar' && t?.classList.contains('react-flow__node') && !t.classList.contains('react-flow__node-phase') ? (t as HTMLElement).dataset.id : undefined;
    if (alvo) { e.preventDefault(); noQuadro(alvo); return; }
    const botao = t?.closest?.('button'), vai = e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !botao), volta = e.key === 'ArrowLeft' || e.key === 'PageUp';
    if (modo.k === 'puxar' || !(vai || volta || e.key.toLowerCase() === 'p')) return;
    e.preventDefault();
    if (e.key.toLowerCase() === 'p') { if (modo.k === 'contar') mudar({ toca: !modo.toca }); } else if (vai ? i < vivos.length - 1 : i > 0) ir(i + (vai ? 1 : -1));
  };
  const vivo = useRef({ noQuadro, teclas, sair }); vivo.current = { noQuadro, teclas, sair };
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('.canvas-root .react-flow');
    // Com o fio na mão, o quadro é para olhar: o clique escolhe o elemento e não chega no que há dentro dele.
    const clique = (e: MouseEvent) => {
      const t = e.target as Element; if (!t.closest('.react-flow__renderer')) return;
      e.preventDefault(); e.stopPropagation(); if (e.type !== 'click' || t.closest('.react-flow__edge')) return;
      const n = t.closest<HTMLElement>('.react-flow__node'); vivo.current.noQuadro(n && !n.classList.contains('react-flow__node-phase') ? n.dataset.id ?? null : null, e.detail > 1);
    };
    const colar = (e: Event) => { const t = e.target; if (!(t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName)))) e.stopPropagation(); };
    const tecla = (e: KeyboardEvent) => vivo.current.teclas(e), cheia = () => {
      const k = useFio.getState().modo?.k;
      if (!document.fullscreenElement) { if (k === 'contar') vivo.current.sair(); } else if (k === 'escrever') document.exitFullscreen().catch(() => {}); // foi editar antes de a tela cheia terminar de entrar
    };
    for (const x of ['click', 'dblclick', 'contextmenu'] as const) el?.addEventListener(x, clique, true);
    window.addEventListener('keydown', tecla, true); for (const x of ['paste', 'cut'] as const) window.addEventListener(x, colar, true); document.addEventListener('fullscreenchange', cheia);
    return () => { for (const x of ['click', 'dblclick', 'contextmenu'] as const) el?.removeEventListener(x, clique, true); window.removeEventListener('keydown', tecla, true); for (const x of ['paste', 'cut'] as const) window.removeEventListener(x, colar, true); document.removeEventListener('fullscreenchange', cheia); };
  }, []);

  /* ---------- Na tela ---------- */
  const lista = (ids: string[], attr = 'data-id') => ids.map((id) => `[${attr}="${CSS.escape(id)}"]`).join(',') || '[data-nada]';
  const luz = cena && `.puxando .react-flow__node:is(${lista(cena.fracos)}){opacity:.62}.puxando .react-flow__node:is(${lista(cena.fortes)}){opacity:1}.puxando .edge-label:is(${lista(cena.fios.map((f) => f.lig), 'data-lig')}){opacity:1}.puxando .edge-label:is(${lista(cena.passados.map((f) => f.lig), 'data-lig')}){opacity:.6}`;
  const chega = cena?.rola && plano ? plano.pulo + plano.dura + 120 : 0;
  const virar = (ids: string[], titulo: string, cortou: boolean) => { const nova = historiaDe(g, porId, ids.slice(0, MAX_PASSOS), titulo); useFio.getState().entrar(quadro, { k: readOnly ? 'contar' : 'escrever', historia: nova.id, rascunho: nova }); if (cortou) dizer(`A história ficou com os ${ids.length} elementos mais ligados`); };
  return (
    <>
      {luz && <style>{luz}</style>}
      <Novelo caixa={caixa} />
      {cena?.lacos.map((id) => { const c = caixa(id); return c && <Laco key={`${id}${plano?.vez ?? 0}`} c={c} esc={esc} depois={calmo ? 0 : id === cena.casa && cena.rola ? chega : 0} />; })}
      {modo.k === 'puxar' && cena && <Ficha modo={modo} g={g} porId={porId} nome={nome} guardadas={guardadas} readOnly={readOnly}
        deNovo={() => useFio.setState((s) => ({ plano: planejar(cena, s.plano, caixa, rf.getZoom(), calmo) }))} virar={virar} contar={contar} />}
      {modo.k === 'contar' && h && atual && <Contar h={h} vivos={vivos} i={i} nome={nome} toca={toca} dura={(plano ? plano.pulo + plano.dura : 0) + tempoDoPasso(atual)} ir={ir} sair={sair} porFases={modo.volta ? undefined : porFases}
        escrever={readOnly || modo.volta ? undefined : () => { if (modo.rascunho) guardar(modo.rascunho); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); antes.current = null; mudar({ k: 'escrever', toca: false, passo: atual.id }); }} />}
      {modo.k === 'escrever' && <Escrever h={h} guardadas={guardadas} rascunho={!!modo.rascunho} atual={atual?.id} vivos={vivos} existe={(id) => porId.has(id)} nome={nome} readOnly={readOnly} guardar={guardar} ir={(id) => mudar({ passo: id })} sair={sair}
        contar={() => h && contar({ historia: h.id, rascunho: modo.rascunho, passo: vivos[0]?.id, volta: true })}
        abrir={(id) => useFio.getState().entrar(quadro, { k: 'escrever', historia: id })}
        apagar={(id) => { const l = guardadas.filter((x) => x.id !== id); useTrama.getState().guardarHistorias(quadro, l); dizer('História apagada'); if (l[0]) useFio.getState().entrar(quadro, { k: 'escrever', historia: l[0].id }); else soltar(); }}
        pedirIA={() => { if (!h) return; if (modo.rascunho) guardar(h); pedirIA(`Reescreva os textos da história “${h.nome}” deste quadro para quem nunca viu isto. Uma ideia por passo, frases curtas, sem inventar nada que não esteja no quadro.`); }} />}
    </>
  );
}

/** Mede o caminho no desenho de verdade e marca a hora de cada trecho. `de`: onde o novelo estava. */
function planejar(cena: Cena, de: Plano | null, caixa: (id: string) => Caixa | null, zoom: number, reduz: boolean): Plano {
  // Fio demais ao mesmo tempo engasga e não conta nada: aparece pronto.
  const calmo = reduz || cena.fios.length > MUITO;
  const vez = (de?.vez ?? 0) + 1, sai = de?.casa, t0 = performance.now(), faixas: Record<string, Faixa> = {}, base = { vez, t0, casa: cena.casa, sai, bola: cena.bola };
  if (!cena.rola) {
    for (const f of cena.fios) { const s = f.salto ?? 1; faixas[f.lig] = [(s - 1) / cena.saltos, s / cena.saltos]; }
    return { ...base, faixas, trilho: [], pulo: calmo || !sai || sai === cena.casa ? 0 : 420, dura: calmo || !cena.fios.length ? 0 : Math.min(2200, 200 + 360 * cena.saltos) };
  }
  const meio = (id: string): [number, number] => { const c = caixa(id); return c ? [c.x + c.w / 2, c.y + c.h / 2] : [0, 0]; }, longe = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const partes: (Omit<Trecho, 'faixa'> & { px: number })[] = [];
  for (const f of cena.fios) {
    const e = document.querySelector<SVGPathElement>(`.pf-la[data-fio="${CSS.escape(f.lig)}"] .m`), L = e?.getTotalLength() ?? 0;
    const ponta = (x: number): [number, number] => { const q = e!.getPointAtLength(x); return [q.x, q.y]; };
    const a = e ? ponta(f.volta ? L : 0) : meio(f.de), b = e ? ponta(f.volta ? 0 : L) : meio(f.para), ant = partes[partes.length - 1];
    if (ant && longe(ant.ate, a) > 1) partes.push({ de: ant.ate, ate: a, px: longe(ant.ate, a) }); // passa por trás do card
    partes.push({ lig: f.lig, volta: f.volta, de: a, ate: b, px: e ? L : longe(a, b) });
  }
  const l = emFila(partes.map((p) => p.px)), trilho = partes.map(({ px: _, ...p }, k): Trecho => ({ ...p, faixa: l[k] }));
  for (const t of trilho) if (t.lig) faixas[t.lig] = t.faixa;
  return { ...base, faixas, trilho, pulo: calmo || !sai ? 0 : sai === cena.fios[0].de ? 240 : 440, dura: calmo ? 0 : duraFio(partes.reduce((s, p) => s + p.px, 0) * Math.min(1.2, Math.max(0.5, zoom))) };
}
