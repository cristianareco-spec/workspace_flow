/**
 * Prancheta do projeto de casa: a planta viva. Desenha paredes e cômodos com encaixe, põe portas, janelas e móveis,
 * arrasta qualquer peça e aceita a medida digitada. Mouse, caneta e toque usam os mesmos gestos.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PE, type RefObject } from 'react';
import {
  acompanhar, acharPeca, alturaDaEscada, apagarPeca, caixaDaEscada, centroAbertura, compDe, dist, encostar, escadaMedidas, espDe, grudar, inserirParede, inserirRetangulo, JANELAS, limites, MOVEIS, moverParede, moverPonto, mudarPeca, novaAbertura, novoId, noTrecho, PAREDES, PORTAS, posicaoLivre, TELHAS,
  type Abertura, type Casa, type Encaixe, type Escada, type ModeloJanela, type ModeloPorta, type Movel, type Nivel, type Parede, type Pilar, type Pt, type Telha, type Telhado, type TipoMovel, type TipoParede, type TipoTelhado,
} from '../../data/casa';
import { Icon } from '../../components/ui';
import type { IconName } from '../../components/icons';
import { Cota, DesenhoPlanta, m2, metros, SimboloAbertura, type Mostra } from './CasaPlanta';

export type Ferramenta = 'sel' | 'parede' | 'comodo' | 'porta' | 'janela' | 'pilar' | 'escada' | 'movel' | 'telhado' | 'medir' | 'apagar';
export const FERRAMENTAS: { id: Ferramenta; t: string; tecla: string; icon: IconName; dica: string }[] = [
  { id: 'sel', t: 'Selecionar', tecla: 'V', icon: 'cursor', dica: 'Clique numa peça para ver o custo. Arraste para mover.' },
  { id: 'comodo', t: 'Cômodo', tecla: 'C', icon: 'comodo', dica: 'Clique em dois cantos. Pode digitar a medida: 4x3 e Enter.' },
  { id: 'parede', t: 'Parede', tecla: 'P', icon: 'parede', dica: 'Clique ponto a ponto. Digite o comprimento e Enter. Esc termina.' },
  { id: 'porta', t: 'Porta', tecla: 'O', icon: 'porta', dica: 'Passe sobre uma parede e clique.' },
  { id: 'janela', t: 'Janela', tecla: 'J', icon: 'janela', dica: 'Passe sobre uma parede e clique.' },
  { id: 'escada', t: 'Escada', tecla: 'E', icon: 'escada', dica: 'Clique para colocar. R gira.' },
  { id: 'pilar', t: 'Pilar', tecla: 'I', icon: 'pilar', dica: 'Clique para colocar um pilar.' },
  { id: 'telhado', t: 'Telhado', tecla: 'T', icon: 'telhado', dica: 'Clique em dois cantos para cobrir uma parte.' },
  { id: 'movel', t: 'Móvel', tecla: 'M', icon: 'movel', dica: 'Clique para colocar. Perto da parede ele encosta. R gira.' },
  { id: 'medir', t: 'Medir', tecla: 'G', icon: 'regua', dica: 'Clique em dois pontos para medir.' },
  { id: 'apagar', t: 'Apagar', tecla: 'X', icon: 'eraser', dica: 'Clique na peça que sai.' },
];
export type Opcoes = { parede: TipoParede; porta: ModeloPorta; janela: ModeloJanela; movel: TipoMovel; escada: 'reta' | 'U'; telhado: TipoTelhado; telha: Telha };

const r2 = (v: number) => Math.round(v * 100) / 100, r05 = (v: number) => Math.round(v * 20) / 20;
const uni = (a: Pt, b: Pt): Pt => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
type Vis = { x: number; y: number; k: number };
type Gesto =
  | { t: 'pan'; x: number; y: number; v: Vis; solta?: boolean; sel?: string | null }
  | { t: 'peca'; id: string; ini: Pt; sx: number; sy: number; base: Casa; moveu: boolean }
  | { t: 'ponta'; de: Pt; base: Casa } | { t: 'borda'; id: string; lado: 'n' | 's' | 'l' | 'o'; base: Casa }
  | { t: 'traco'; sx: number; sy: number } | { t: 'pinca'; d: number; c: Pt; v: Vis };

/** Encosta uma caixa sem giro torto (escada) nas faces das paredes em volta. */
function colar(p: Pt, caixa: Pt[], paredes: Parede[]): Pt {
  const xs = caixa.map((q) => q[0]), ys = caixa.map((q) => q[1]), b = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let dx = 0, dy = 0, mx = 0.2, my = 0.2;
  for (const w of paredes) {
    const e = espDe(w) / 2, u = uni(w.a, w.b);
    if (Math.abs(u[0]) < 0.01 && Math.max(w.a[1], w.b[1]) > b[2] && Math.min(w.a[1], w.b[1]) < b[3]) for (const [lado, face] of [[b[0], w.a[0] + e], [b[1], w.a[0] - e]] as const) { const d = face - lado; if (Math.abs(d) < mx) { mx = Math.abs(d); dx = d; } }
    if (Math.abs(u[1]) < 0.01 && Math.max(w.a[0], w.b[0]) > b[0] && Math.min(w.a[0], w.b[0]) < b[1]) for (const [lado, face] of [[b[2], w.a[1] + e], [b[3], w.a[1] - e]] as const) { const d = face - lado; if (Math.abs(d) < my) { my = Math.abs(d); dy = d; } }
  }
  return [mx < 0.2 ? r2(p[0] + dx) : r05(p[0]), my < 0.2 ? r2(p[1] + dy) : r05(p[1])];
}
/** Parede mais perto do ponto onde a abertura cabe. */
function paredePara(n: Nivel, p: Pt, w: number, raio: number, menos?: string) {
  const ps = n.paredes.filter((q) => q.tipo !== 'aberto').map((q) => ({ q, k: noTrecho(p, q.a, q.b) })).filter((x) => x.k.d <= raio).sort((a, b) => a.k.d - b.k.d);
  for (const { q, k } of ps) { const pos = posicaoLivre(n, q.id, k.t * compDe(q), w, menos); if (pos != null) return { q, pos }; }
  return null;
}
const lerMedidas = (t: string) => t.replace(/,/g, '.').split(/[x×*]/i).map((v) => Number(v.trim())).filter((v) => Number.isFinite(v) && v > 0);

const TOQUE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** A dica fala do gesto que a pessoa tem na mão: toque no celular, clique no computador. */
export const dicaDe = (d: string) => (!TOQUE ? d : d.replace('Passe sobre uma parede e clique.', 'Toque numa parede.').replace(/Clique/g, 'Toque').replace(/clique/g, 'toque').replace(/ (Pode digitar a medida: 4x3 e Enter|Digite o comprimento e Enter\. Esc termina|R gira)\./g, ''));
type Ponto = { clientX: number; clientY: number };
export type ControlePrancheta = { /** peça vinda do catálogo passando por cima da planta */ passar: (e: Ponto) => void; soltar: (e: Ponto) => void; tecla: (e: KeyboardEvent) => boolean; enquadrar: () => void; svg: () => SVGSVGElement | null };
export function Prancheta({ casa, ni, ferr, op, sel, mostra, custo, controle, delta, onSel, onCasa, onRascunho, onDica }: {
  casa: Casa; ni: number; ferr: Ferramenta; op: Opcoes; sel: string | null; mostra: Mostra; custo?: Map<string, number>; controle: RefObject<ControlePrancheta | null>;
  /** quanto o arrasto em curso muda no custo, já escrito */ delta?: string; onRascunho: (c: Casa | null) => void;
  onSel: (id: string | null) => void; onCasa: (c: Casa) => void; onDica: (t: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), gesto = useRef<Gesto | null>(null), dedos = useRef(new Map<number, Pt>());
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [v, setV] = useState<Vis>({ x: 0, y: 0, k: 50 });
  const [rasc, setRasc0] = useState<Casa | null>(null), setRasc = (c: Casa | null) => { setRasc0(c); onRascunho(c); };
  const [ini, setIni] = useState<Pt | null>(null), primeiro = useRef<Pt | null>(null);
  const [cur, setCur] = useState<Encaixe | null>(null), [livre, setLivre] = useState<Pt | null>(null);
  const [txt, setTxt] = useState(''), [medida, setMedida] = useState<[Pt, Pt] | null>(null), [giro, setGiro] = useState(0), [espaco, setEspaco] = useState(false);
  const c = rasc ?? casa, n = c.niveis[ni], raio = 12 / v.k;
  const poe = (m: Nivel) => { if (m !== casa.niveis[ni]) onCasa({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? m : x)) }); };
  const troca = (base: Casa, m: Nivel): Casa => acompanhar(base, { ...base, niveis: base.niveis.map((x, i) => (i === ni ? m : x)) });

  useLayoutEffect(() => {
    const e = box.current; if (!e) return;
    const ro = new ResizeObserver(() => setTam({ w: e.clientWidth, h: e.clientHeight }));
    ro.observe(e); setTam({ w: e.clientWidth, h: e.clientHeight });
    return () => ro.disconnect();
  }, []);
  const enquadrar = useCallback(() => {
    if (!tam.w || !tam.h) return;
    const b = limites(casa.niveis[ni], casa.lote), baixa = tam.h < 340, fx = tam.w < 700 ? 40 : 70, topo = baixa ? 76 : tam.w < 700 ? 112 : 78, pe = baixa ? 16 : 64, k = Math.max(8, Math.min(140, Math.min((tam.w - fx * 2) / Math.max(1, b.x1 - b.x0), (tam.h - topo - pe) / Math.max(1, b.y1 - b.y0))));
    setV({ k, x: tam.w / 2 - ((b.x0 + b.x1) / 2) * k, y: topo + (tam.h - topo - pe) / 2 - ((b.y0 + b.y1) / 2) * k });
  }, [casa, ni, tam.w, tam.h]);
  // Enquadra ao abrir, ao trocar de pavimento e quando a área muda de tamanho; nunca no meio do desenho.
  const chave = `${ni}|${tam.w}|${tam.h}|${casa.niveis[ni].paredes.length ? 1 : 0}`, visto = useRef('');
  useLayoutEffect(() => { if (tam.w && visto.current !== chave) { const vazio = visto.current.endsWith('|0') && visto.current.slice(0, -2) === chave.slice(0, -2) && ferr !== 'sel'; visto.current = chave; if (!vazio) enquadrar(); } }, [chave, enquadrar, tam.w, ferr]);

  // A casa cresceu para fora da tela: enquadra de novo. Só quando ela cabia inteira antes, para não tirar ninguém de um detalhe.
  const antes = useRef(casa);
  useEffect(() => {
    const cabe = (c: Casa) => { const x = c.niveis[ni]; if (!x) return false; const b = limites(x); return b.x0 * v.k + v.x > 0 && b.y0 * v.k + v.y > 40 && b.x1 * v.k + v.x < tam.w && b.y1 * v.k + v.y < tam.h; };
    if (antes.current !== casa) { const cabia = cabe(antes.current); antes.current = casa; if (cabia && !cabe(casa) && casa.niveis[ni].paredes.length) enquadrar(); }
  }, [casa]); // eslint-disable-line react-hooks/exhaustive-deps

  const parar = () => { setIni(null); setTxt(''); primeiro.current = null; };
  useEffect(() => { parar(); setMedida(null); setCur(null); setGiro(0); }, [ferr, ni]);

  const tela = (e: { clientX: number; clientY: number }): Pt => { const r = svg.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const mundo = (e: { clientX: number; clientY: number }): Pt => { const [x, y] = tela(e); return [(x - v.x) / v.k, (y - v.y) / v.k]; };
  const zoom = (f: number, em?: Pt) => setV((o) => { const [cx, cy] = em ?? [tam.w / 2, tam.h / 2], k = Math.max(6, Math.min(400, o.k * f)); return { k, x: cx - ((cx - o.x) / o.k) * k, y: cy - ((cy - o.y) / o.k) * k }; });
  useEffect(() => {
    const e = svg.current; if (!e) return;
    const w = (ev: WheelEvent) => { ev.preventDefault(); const r = e.getBoundingClientRect(); zoom(Math.exp(-Math.max(-60, Math.min(60, ev.deltaY)) * 0.004), [ev.clientX - r.left, ev.clientY - r.top]); };
    e.addEventListener('wheel', w, { passive: false });
    return () => e.removeEventListener('wheel', w);
  });

  const tracando = ferr === 'parede' || ferr === 'comodo' || ferr === 'telhado' || ferr === 'medir';
  const encaixe = (p: Pt, solto: boolean) => grudar(p, n.paredes, { raio, ...(ini && ferr !== 'comodo' && ferr !== 'telhado' ? { de: ini } : {}), livre: solto });

  /** Fecha o trecho entre dois pontos com a ferramenta atual. */
  function fechaTraco(a: Pt, b: Pt, tipo?: Encaixe['tipo'], arrastou = false) {
    if (dist(a, b) < 0.05) return;
    if (ferr === 'medir') { setMedida([a, b]); parar(); return; }
    if (ferr === 'parede') {
      poe(inserirParede(casa.niveis[ni], a, b, op.parede));
      // A sequência acaba quando fecha a volta ou encosta em outra parede.
      if (arrastou || (tipo && tipo !== 'grade') || (primeiro.current && dist(primeiro.current, b) < 0.05)) parar(); else { setIni(b); setTxt(''); }
      return;
    }
    if (ferr === 'comodo') { const m = inserirRetangulo(casa.niveis[ni], a, b, op.parede); if (m === casa.niveis[ni]) onDica('O cômodo precisa ter pelo menos 30 cm de cada lado.'); poe(m); parar(); return; }
    const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(a[0] - b[0]), d = Math.abs(a[1] - b[1]);
    if (w < 0.5 || d < 0.5) { onDica('O telhado precisa ter pelo menos 50 cm de cada lado.'); return; }
    const laje = op.telhado === 'laje', t: Telhado = { id: novoId('t'), x: r2(x), y: r2(y), w: r2(w), d: r2(d), tipo: op.telhado, eixo: w >= d ? 'x' : 'y', incl: laje ? 2 : Math.max(TELHAS[op.telha].min, op.telha === 'ceramica' || op.telha === 'concreto' ? 35 : 10), beiral: laje ? 0 : 0.6, telha: op.telha };
    poe({ ...casa.niveis[ni], telhados: [...casa.niveis[ni].telhados, t] }); onSel(t.id); parar();
  }
  function digitado() {
    if (!ini) return;
    const m = lerMedidas(txt), p = cur?.p ?? [ini[0] + 1, ini[1]];
    if (!m.length) return;
    if (ferr === 'comodo' || ferr === 'telhado') { const sx = p[0] < ini[0] ? -1 : 1, sy = p[1] < ini[1] ? -1 : 1; fechaTraco(ini, [r2(ini[0] + sx * m[0]), r2(ini[1] + sy * (m[1] ?? m[0]))]); }
    else { const u = dist(ini, p) > 0.01 ? uni(ini, p) : ([1, 0] as Pt); fechaTraco(ini, [r2(ini[0] + u[0] * m[0]), r2(ini[1] + u[1] * m[0])]); }
    setTxt('');
  }

  const movelEm = (p: Pt, solto: boolean): Movel => { const t = MOVEIS[op.movel], e = solto || op.movel === 'mesa' || op.movel === 'carro' || op.movel === 'piscina' || op.movel === 'arvore' ? null : encostar(n, p, t.w, t.d), usa = e && dist(e.p, p) < 0.5; return { id: '', tipo: op.movel, w: t.w, d: t.d, p: usa ? e.p : [r05(p[0]), r05(p[1])], rot: usa ? e.rot : giro }; };
  const escadaEm = (p: Pt): Escada => { const e: Escada = { id: '', p, w: 0.9, tipo: op.escada, rot: giro }; return { ...e, p: colar(p, caixaDaEscada(e, alturaDaEscada(casa, ni)), n.paredes) }; };
  const modelo = ferr === 'janela' ? op.janela : op.porta, larg = ferr === 'janela' ? JANELAS[op.janela].w : PORTAS[op.porta].w;
  const alvo = livre && (ferr === 'porta' || ferr === 'janela') ? paredePara(n, livre, larg, Math.max(0.5, 26 / v.k)) : null;

  function desce(e: PE<SVGSVGElement>) {
    const p = mundo(e), alvoEl = e.target as Element, t = tela(e);
    dedos.current.set(e.pointerId, t);
    try { svg.current?.setPointerCapture(e.pointerId); } catch { /* ponteiro que já saiu da tela */ }
    if (dedos.current.size === 2) { const [a, b] = [...dedos.current.values()]; gesto.current = { t: 'pinca', d: dist(a, b), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], v }; setRasc(null); if (ini && !primeiro.current) parar(); return; }
    if (e.button === 1 || e.button === 2 || espaco) { if (e.button === 2 && ini) { parar(); return; } gesto.current = { t: 'pan', x: t[0], y: t[1], v }; return; }
    const id = alvoEl.closest('[data-peca]')?.getAttribute('data-peca') ?? null, solto = e.shiftKey;
    if (ferr === 'sel') {
      const ponta = alvoEl.closest('[data-ponta]')?.getAttribute('data-ponta'), borda = alvoEl.closest('[data-borda]')?.getAttribute('data-borda');
      const s = sel ? acharPeca(casa, sel) : null;
      if (ponta && s?.lista === 'paredes') { gesto.current = { t: 'ponta', de: ponta === 'a' ? (s.peca as Parede).a : (s.peca as Parede).b, base: casa }; return; }
      if (borda && sel) { gesto.current = { t: 'borda', id: sel, lado: borda as 'n', base: casa }; return; }
      const a = acharPeca(casa, id);
      if (!a || a.lista === 'comodos') { gesto.current = { t: 'pan', x: t[0], y: t[1], v, solta: true, sel: id }; return; }
      onSel(id); gesto.current = { t: 'peca', id: id!, ini: p, sx: t[0], sy: t[1], base: casa, moveu: false };
      return;
    }
    if (tracando) {
      const q = encaixe(p, solto); setCur(q); setMedida(null);
      if (!ini) { setIni(q.p); primeiro.current = q.p; setTxt(''); gesto.current = { t: 'traco', sx: t[0], sy: t[1] }; } else fechaTraco(ini, q.p, q.tipo);
      return;
    }
    colocar(p, solto, id);
  }
  /** Põe a peça da ferramenta atual no ponto. */
  function colocar(p: Pt, solto: boolean, id: string | null) {
    if (ferr === 'porta' || ferr === 'janela') {
      const a = paredePara(n, p, larg, Math.max(0.5, 26 / v.k));
      if (!a) { onDica(n.paredes.length ? 'Aqui não cabe. Escolha um trecho livre de parede.' : 'Desenhe as paredes primeiro.'); return; }
      const o = novaAbertura(a.q.id, a.pos, modelo); poe({ ...casa.niveis[ni], aberturas: [...casa.niveis[ni].aberturas, o] }); onSel(o.id); return;
    }
    if (ferr === 'pilar') { const o: Pilar = { id: novoId('c'), p: encaixe(p, solto).p, w: 0.14, d: 0.26 }; poe({ ...casa.niveis[ni], pilares: [...casa.niveis[ni].pilares, o] }); onSel(o.id); return; }
    if (ferr === 'escada') { const o = { ...escadaEm(p), id: novoId('e') }; poe({ ...casa.niveis[ni], escadas: [...casa.niveis[ni].escadas, o] }); onSel(o.id); return; }
    if (ferr === 'movel') { const o = { ...movelEm(p, solto), id: novoId('m') }; poe({ ...casa.niveis[ni], moveis: [...casa.niveis[ni].moveis, o] }); onSel(o.id); return; }
    if (ferr === 'apagar') { const a = acharPeca(casa, id); if (!a) return; if (a.lista === 'comodos') { onDica('O cômodo some quando uma parede dele sai. Clique na parede.'); return; } poe(apagarPeca(casa.niveis[ni], id!)); onSel(null); }
  }
  function anda(e: PE<SVGSVGElement>) {
    const t = tela(e), p = mundo(e), g = gesto.current, solto = e.shiftKey;
    if (dedos.current.has(e.pointerId)) dedos.current.set(e.pointerId, t);
    setLivre(p);
    if (g?.t === 'pinca') {
      const [a, b] = [...dedos.current.values()]; if (!b) return;
      const k = Math.max(6, Math.min(400, (g.v.k * dist(a, b)) / Math.max(20, g.d))), m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      setV({ k, x: m[0] - ((g.c[0] - g.v.x) / g.v.k) * k, y: m[1] - ((g.c[1] - g.v.y) / g.v.k) * k }); return;
    }
    if (g?.t === 'pan') { if (Math.hypot(t[0] - g.x, t[1] - g.y) > 3) { g.solta = false; setV({ ...g.v, x: g.v.x + t[0] - g.x, y: g.v.y + t[1] - g.y }); } return; }
    if (g?.t === 'ponta') {
      const bn = g.base.niveis[ni], presas = bn.paredes.filter((w) => dist(w.a, g.de) < 0.03 || dist(w.b, g.de) < 0.03), so = presas.length === 1 ? presas[0] : null, q = grudar(p, bn.paredes, { raio, livre: solto, menos: presas.map((w) => w.id), ...(so ? { de: dist(so.a, g.de) < 0.03 ? so.b : so.a } : {}) });
      setCur(q); setRasc(troca(g.base, moverPonto(bn, g.de, q.p))); return;
    }
    if (g?.t === 'borda') {
      const bn = g.base.niveis[ni], o = bn.telhados.find((x) => x.id === g.id); if (!o) return;
      const q = grudar(p, bn.paredes, { raio, livre: solto }).p, x1 = o.x + o.w, y1 = o.y + o.d;
      const r = g.lado === 'o' ? { x: Math.min(q[0], x1 - 0.5), w: Math.max(0.5, x1 - q[0]) } : g.lado === 'l' ? { w: Math.max(0.5, q[0] - o.x) } : g.lado === 'n' ? { y: Math.min(q[1], y1 - 0.5), d: Math.max(0.5, y1 - q[1]) } : { d: Math.max(0.5, q[1] - o.y) };
      setRasc(troca(g.base, mudarPeca(bn, g.id, Object.fromEntries(Object.entries(r).map(([a, b]) => [a, r2(b)]))))); return;
    }
    if (g?.t === 'peca') {
      if (!g.moveu && Math.hypot(t[0] - g.sx, t[1] - g.sy) < 4) return;
      g.moveu = true;
      const bn = g.base.niveis[ni], a = acharPeca(g.base, g.id); if (!a) return;
      const d: Pt = [p[0] - g.ini[0], p[1] - g.ini[1]]; let m: Nivel | null = null;
      if (a.lista === 'paredes') {
        const w = a.peca as Parede, u = uni(w.a, w.b), nn: Pt = [-u[1], u[0]], k = d[0] * nn[0] + d[1] * nn[1], base = w.a[0] * nn[0] + w.a[1] * nn[1];
        // Alinha com a linha de outra parede paralela; senão, anda de 5 em 5 cm.
        let q = solto ? r2(k) : r05(base + k) - base, md = raio * 0.6;
        if (!solto) for (const o of bn.paredes) if (o.id !== w.id) for (const e of [o.a, o.b]) { const f = e[0] * nn[0] + e[1] * nn[1] - base; if (Math.abs(f - k) < md && Math.abs(f) > 0.001) { md = Math.abs(f - k); q = f; } }
        m = moverParede(bn, w.id, [nn[0] * q, nn[1] * q]);
      } else if (a.lista === 'aberturas') { const o = a.peca as Abertura, w = paredePara(bn, p, o.w, 0.9, o.id); if (w) m = mudarPeca(bn, o.id, { parede: w.q.id, pos: w.pos }); }
      else if (a.lista === 'pilares') m = mudarPeca(bn, g.id, { p: grudar(p, bn.paredes, { raio, livre: solto }).p, auto: undefined });
      else if (a.lista === 'moveis') { const o = a.peca as Movel, q: Pt = [o.p[0] + d[0], o.p[1] + d[1]], e = solto || ['mesa', 'carro', 'piscina', 'arvore'].includes(o.tipo) ? null : encostar(bn, q, o.w, o.d); m = mudarPeca(bn, g.id, e && dist(e.p, q) < 0.35 ? { p: e.p, rot: e.rot } : { p: [r05(q[0]), r05(q[1])] }); }
      else if (a.lista === 'escadas') { const o = a.peca as Escada, q: Pt = [o.p[0] + d[0], o.p[1] + d[1]]; m = mudarPeca(bn, g.id, { p: solto ? [r2(q[0]), r2(q[1])] : colar(q, caixaDaEscada({ ...o, p: q }, alturaDaEscada(g.base, ni)), bn.paredes) }); }
      else if (a.lista === 'telhados') { const o = a.peca as Telhado; m = mudarPeca(bn, g.id, { x: r05(o.x + d[0]), y: r05(o.y + d[1]) }); }
      if (m) setRasc(troca(g.base, m));
      return;
    }
    if (tracando) setCur(encaixe(p, solto));
  }
  function sobe(e: PE<SVGSVGElement>) {
    const g = gesto.current, t = tela(e);
    dedos.current.delete(e.pointerId);
    if (g?.t === 'pinca') { if (dedos.current.size === 0) gesto.current = null; return; }
    gesto.current = null;
    if (g?.t === 'pan') { if (g.solta) onSel(g.sel ?? null); return; }
    if (g?.t === 'traco' && ini && Math.hypot(t[0] - g.sx, t[1] - g.sy) > 10) { const q = encaixe(mundo(e), e.shiftKey); fechaTraco(ini, q.p, q.tipo, true); return; }
    if (rasc && g && g.t !== 'traco') { onCasa(rasc); setRasc(null); if (g.t !== 'peca') setCur(null); }
  }
  function cancela() { gesto.current = null; dedos.current.clear(); setRasc(null); }

  const dentro = (e: Ponto) => { const r = svg.current?.getBoundingClientRect(); return !!r && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
  const mao = useRef<Pick<ControlePrancheta, 'passar' | 'soltar'>>({ passar: () => {}, soltar: () => {} });
  mao.current = { passar: (e) => setLivre(dentro(e) ? mundo(e) : null), soltar: (e) => { if (dentro(e)) colocar(mundo(e), false, null); } };
  const teclaRef = useRef<ControlePrancheta['tecla']>(() => false);
  teclaRef.current = (e) => {
    if (e.type === 'keyup') { if (e.code === 'Space') setEspaco(false); return false; }
    if (e.code === 'Space') { setEspaco(true); return true; }
    if (ini) {
      if (e.key === 'Escape') { parar(); return true; }
      if (e.key === 'Enter') { if (txt) digitado(); else parar(); return true; }
      if (e.key === 'Backspace') { setTxt((s) => s.slice(0, -1)); return true; }
      if (/^[0-9.,xX×*]$/.test(e.key) && !e.ctrlKey && !e.metaKey) { setTxt((s) => (s + e.key.toLowerCase().replace('*', 'x')).slice(0, 12)); return true; }
    }
    if (gesto.current && e.key === 'Escape') { cancela(); return true; }
    if ((ferr === 'movel' || ferr === 'escada') && e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) { setGiro((g) => (g + 90) % 360); return true; }
    if (e.key === '+' || e.key === '=') { zoom(1.2); return true; }
    if (e.key === '-') { zoom(1 / 1.2); return true; }
    if (e.key === '0') { enquadrar(); return true; }
    return false;
  };
  useEffect(() => { const r = controle as { current: ControlePrancheta | null }; r.current = { passar: (e) => mao.current.passar(e), soltar: (e) => mao.current.soltar(e), tecla: (e) => teclaRef.current(e), enquadrar, svg: () => svg.current }; return () => { r.current = null; }; }, [controle, enquadrar]);

  const s = sel ? acharPeca(c, sel) : null, sp = s?.ni === ni && s.lista === 'paredes' ? (s.peca as Parede) : null, sa = s?.ni === ni && s.lista === 'aberturas' ? (s.peca as Abertura) : null, st = s?.ni === ni && s.lista === 'telhados' ? (s.peca as Telhado) : null;
  const passo = v.k >= 70 ? 0.5 : v.k >= 18 ? 1 : 5, g1 = passo * v.k, R = 6 / v.k;
  const fim = cur?.p, ret = ini && fim && (ferr === 'comodo' || ferr === 'telhado') ? { x: Math.min(ini[0], fim[0]), y: Math.min(ini[1], fim[1]), w: Math.abs(ini[0] - fim[0]), d: Math.abs(ini[1] - fim[1]) } : null;
  const balao = ini && fim ? (txt ? txt.replace('x', ' × ') + ' m' : ret ? `${metros(ret.w)} × ${metros(ret.d)} m · ${m2(ret.w * ret.d)} m²` : `${metros(dist(ini, fim))} m`) : null;
  const arrasta = rasc && delta && livre ? [livre[0] * v.k + v.x, livre[1] * v.k + v.y] : null;
  const [bx, by] = fim && !arrasta ? [fim[0] * v.k + v.x, fim[1] * v.k + v.y] : [0, 0];
  const fantMovel = livre && ferr === 'movel' ? movelEm(livre, false) : null, fantEsc = livre && ferr === 'escada' ? escadaEm(livre) : null, mEsc = fantEsc ? escadaMedidas(fantEsc, alturaDaEscada(casa, ni)) : null;
  return (
    <div ref={box} className="cs-prancheta">
      <svg ref={svg} className={`cs-svg f-${ferr}${espaco ? ' pan' : ''}`} width={tam.w} height={tam.h} role="application" aria-label={`Planta do pavimento ${n.nome}`}
        onPointerDown={desce} onPointerMove={anda} onPointerUp={sobe} onPointerCancel={cancela} onPointerLeave={() => { if (!gesto.current) { setLivre(null); if (!ini) setCur(null); } }} onContextMenu={(e) => e.preventDefault()} onDoubleClick={() => { if (ini) parar(); }}>
        <defs><pattern id="cs-grade" width={g1} height={g1} patternUnits="userSpaceOnUse" x={v.x} y={v.y}><path className="cs-g1" d={`M${g1} 0H0V${g1}`} /></pattern><pattern id="cs-grade5" width={g1 * 5} height={g1 * 5} patternUnits="userSpaceOnUse" x={v.x} y={v.y}><path className="cs-g5" d={`M${g1 * 5} 0H0V${g1 * 5}`} /></pattern></defs>
        <g data-fundo><rect width={tam.w} height={tam.h} fill="url(#cs-grade)" /><rect width={tam.w} height={tam.h} fill="url(#cs-grade5)" /></g>
        <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
          <DesenhoPlanta casa={c} ni={ni} k={v.k} mostra={mostra} sel={sel} custo={custo} />
          <g data-guia style={{ '--k': v.k } as React.CSSProperties}>
            {sp && compDe(sp) * v.k > 30 && <><Cota a={sp.a} b={sp.b} k={v.k} fora={-(espDe(sp) / 2 + 12 / v.k)} className="viva" />{ferr === 'sel' && (['a', 'b'] as const).map((q) => <circle key={q} data-ponta={q} className="cs-ponta" cx={sp[q][0]} cy={sp[q][1]} r={R} />)}</>}
            {sa && (() => { const w = n.paredes.find((q) => q.id === sa.parede); if (!w) return null; const o = centroAbertura(w, sa), u = uni(w.a, w.b), e = (k: number): Pt => [o[0] + (u[0] * sa.w * k) / 2, o[1] + (u[1] * sa.w * k) / 2], f = -(espDe(w) / 2 + 12 / v.k); return <><Cota a={w.a} b={e(-1)} k={v.k} fora={f} className="viva" /><Cota a={e(-1)} b={e(1)} k={v.k} fora={f} className="viva" /><Cota a={e(1)} b={w.b} k={v.k} fora={f} className="viva" /></>; })()}
            {st && ferr === 'sel' && ([['n', st.x + st.w / 2, st.y], ['s', st.x + st.w / 2, st.y + st.d], ['o', st.x, st.y + st.d / 2], ['l', st.x + st.w, st.y + st.d / 2]] as const).map(([l, x, y]) => <rect key={l} data-borda={l} className="cs-ponta" x={x - R} y={y - R} width={R * 2} height={R * 2} />)}
            {medida && <Cota a={medida[0]} b={medida[1]} k={v.k} className="viva forte" />}
            {cur?.guias?.map(([a, b], i) => <line key={i} className="cs-guia" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)}
            {ini && fim && ferr === 'parede' && <line className="cs-nova" x1={ini[0]} y1={ini[1]} x2={fim[0]} y2={fim[1]} style={{ strokeWidth: Math.max(PAREDES[op.parede].esp, 0.05) }} />}
            {ini && fim && ferr === 'medir' && <line className="cs-guia forte" x1={ini[0]} y1={ini[1]} x2={fim[0]} y2={fim[1]} />}
            {ret && <rect className="cs-ret" x={ret.x} y={ret.y} width={ret.w} height={ret.d} />}
            {alvo && (() => { const o = novaAbertura(alvo.q.id, alvo.pos, modelo), q = centroAbertura(alvo.q, o); return <g className="cs-fant" transform={`translate(${q[0]} ${q[1]}) rotate(${(Math.atan2(alvo.q.b[1] - alvo.q.a[1], alvo.q.b[0] - alvo.q.a[0]) * 180) / Math.PI})`}><SimboloAbertura o={o} esp={espDe(alvo.q)} /></g>; })()}
            {fantMovel && <rect className="cs-ret" x={-fantMovel.w / 2} y={-fantMovel.d / 2} width={fantMovel.w} height={fantMovel.d} transform={`translate(${fantMovel.p[0]} ${fantMovel.p[1]}) rotate(${fantMovel.rot})`} />}
            {fantEsc && mEsc && <g transform={`translate(${fantEsc.p[0]} ${fantEsc.p[1]}) rotate(${fantEsc.rot})`}><rect className="cs-ret" x={-mEsc.larg / 2} y={-mEsc.comp / 2} width={mEsc.larg} height={mEsc.comp} /><path className="cs-guia forte" d={`M0 ${mEsc.comp / 2 - 0.2}V${-mEsc.comp / 2 + 0.2}m-0.15 0.2l0.15 -0.2l0.15 0.2`} /></g>}
            {cur && (tracando || gesto.current?.t === 'ponta') && <g className={`cs-ima ${cur.tipo}`} transform={`translate(${cur.p[0]} ${cur.p[1]}) scale(${1 / v.k})`}>{cur.tipo === 'ponta' ? <rect x={-6} y={-6} width={12} height={12} /> : cur.tipo === 'meio' ? <path d="M0 -7 7 5H-7Z" /> : cur.tipo === 'cruz' ? <path d="M-6 -6 6 6M6 -6-6 6" /> : <circle r={cur.tipo === 'parede' ? 6 : 3.5} />}</g>}
          </g>
        </g>
      </svg>
      {balao && <div className={`cs-balao${txt ? ' txt' : ''}`} style={{ left: Math.min(tam.w - 90, Math.max(90, bx)), top: by > 60 ? by - 40 : by + 18 }} aria-live="polite">{balao}</div>}
      {arrasta && <div className="cs-balao txt" style={{ left: Math.min(tam.w - 90, Math.max(90, arrasta[0])), top: arrasta[1] > 70 ? arrasta[1] - 46 : arrasta[1] + 24 }}>{delta}</div>}
      <div className="cs-zoom" role="group" aria-label="Zoom">
        <button onClick={() => zoom(1 / 1.25)} aria-label="Afastar" title="Afastar (−)"><Icon name="minus" size={15} /></button>
        <button onClick={() => zoom(1.25)} aria-label="Aproximar" title="Aproximar (+)"><Icon name="plus" size={15} /></button>
        <button onClick={enquadrar} aria-label="Enquadrar a casa" title="Enquadrar (0)"><Icon name="fit" size={15} /></button>
      </div>
    </div>
  );
}
