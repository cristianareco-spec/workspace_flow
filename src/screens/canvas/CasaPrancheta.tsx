/**
 * Prancheta do projeto de casa: a planta viva. Desenha paredes e cômodos com encaixe, põe portas, janelas e móveis,
 * arrasta qualquer peça e aceita a medida digitada. Mouse, caneta e toque usam os mesmos gestos, com uma diferença:
 * no toque a ferramenta age quando o dedo sobe, para o zoom com dois dedos nunca pôr nem tirar peça.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as PE, type RefObject } from 'react';
import {
  acompanhar, acharPeca, alturaDaEscada, ambientes, apagarPeca, caixaDaEscada, centroAbertura, comGiro, compDe, dist, encostar, escadaMedidas, espDe, grudar, inserirParede, inserirRetangulo, JANELAS, limites, medidaLivre, MOVEIS, moverCanto, moverParede, moverPonto, mudarPeca, novaAbertura, novoId, noTrecho, PAREDES, PORTAS, posicaoLivre, TELHAS,
  type Abertura, type Casa, type Encaixe, type Escada, type ModeloJanela, type ModeloPorta, type Movel, type Nivel, type Parede, type Pilar, type Pt, type Telha, type Telhado, type TipoMovel, type TipoParede, type TipoTelhado,
} from '../../data/casa';
import { Icon } from '../../components/ui';
import type { IconName } from '../../components/icons';
import { apagarComodo, avisoDeJuncao, cantoPara, encaixeDoComodo, medidaAoDesenhar, moverComodo, porPronto, PRONTOS, type Pronto } from '../../data/casaComodo';
import { cantoDaAlca, Cota, DesenhoPlanta, m2, metros, SimboloAbertura, type Mostra } from './CasaPlanta';

export type Ferramenta = 'sel' | 'parede' | 'comodo' | 'porta' | 'janela' | 'pilar' | 'escada' | 'movel' | 'telhado' | 'medir' | 'apagar';
export const FERRAMENTAS: { id: Ferramenta; t: string; tecla: string; icon: IconName; dica: string }[] = [
  { id: 'sel', t: 'Selecionar', tecla: 'V', icon: 'cursor', dica: 'Clique numa peça para ver o custo. Arraste para mover. Shift entorta o canto.' },
  { id: 'comodo', t: 'Cômodo', tecla: 'C', icon: 'comodo', dica: 'Clique em dois cantos. Pode digitar a medida por dentro: 4x3 e Enter.' },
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
export type Opcoes = { parede: TipoParede; porta: ModeloPorta; janela: ModeloJanela; movel: TipoMovel; escada: 'reta' | 'U'; telhado: TipoTelhado; telha: Telha; /** cômodo pronto que está na mão */ pronto?: Pronto };

const r2 = (v: number) => Math.round(v * 100) / 100, r05 = (v: number) => Math.round(v * 20) / 20;
const uni = (a: Pt, b: Pt): Pt => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
type Vis = { x: number; y: number; k: number };
/** O que a mão pegou: a peça inteira, uma ponta da parede ou uma borda do telhado. */
type Pega = 'tudo' | 'a' | 'b' | 'n' | 's' | 'l' | 'o';
/** De quem é o gesto: o ponteiro, o botão que ele segura e onde encostou na tela (no 'pan', o último lugar). `andou`: já não é um clique. */
type Dono = { dedo: number; botao: number; x: number; y: number; andou?: boolean };
/** `fim`: o último lugar que valeu, a casa de que partiu e a que deu. */
type Mexe = Dono & { t: 'mexe'; id: string; /** o que um toque parado escolhe, quando não é a própria peça */ sel?: string | null; /** paredes perto do dedo, da mais próxima à mais longe: o rumo do dedo diz qual */ perto?: Parede[]; pega: Pega; ini: Pt; fim?: { p: Pt; solto: boolean; de: Casa; casa: Casa } };
type Gesto =
  | { t: 'pinca'; d: number; c: Pt; v: Vis } | Mexe
  | (Dono & { t: 'pan'; /** o que um clique parado escolhe; sem isto, nada */ sel?: string | null })
  | (Dono & { /** trecho novo: o primeiro canto nasceu neste gesto */ t: 'traco' })
  | (Dono & { /** dedo com ferramenta: age quando sobe */ t: 'toque'; id: string | null });
const alcas = (t: Telhado): Record<'n' | 's' | 'l' | 'o', Pt> => ({ n: [t.x + t.w / 2, t.y], s: [t.x + t.w / 2, t.y + t.d], o: [t.x, t.y + t.d / 2], l: [t.x + t.w, t.y + t.d / 2] });
/** Móveis que não procuram a parede. */
const SOLTOS: TipoMovel[] = ['mesa', 'carro', 'piscina', 'arvore'];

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
/** Parede mais perto do ponto onde a abertura cabe. `pego`: na parede dela, quanto a mão pegou fora do meio. */
function paredePara(n: Nivel, p: Pt, w: number, raio: number, menos?: string, pego?: { em: string; s: number }) {
  const ps = n.paredes.filter((q) => q.tipo !== 'aberto').map((q) => ({ q, k: noTrecho(p, q.a, q.b) })).filter((x) => x.k.d <= raio).sort((a, b) => a.k.d - b.k.d);
  for (const { q, k } of ps) { const pos = posicaoLivre(n, q.id, k.t * compDe(q) - (q.id === pego?.em ? pego.s : 0), w, menos); if (pos != null) return { q, pos }; }
  return null;
}
/** "4,5x3" → [4.5, 3]. Medida pela metade ("4x") ou zerada não vale. */
const lerMedidas = (t: string) => { const m = t.replace(/,/g, '.').split('x').map(Number); return m.every((v) => v > 0) ? m : []; };

export const OCUPADO = 'Esse lugar está ocupado. Solte fora da casa ou dentro de um cômodo maior.';
const TOQUE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** A dica fala do gesto que a pessoa tem na mão: toque no celular, clique no computador. */
export const dicaDe = (d: string) => (!TOQUE ? d : d.replace('Passe sobre uma parede e clique.', 'Toque numa parede.').replace(/^Arraste (.+), ou escolha e clique na planta/, 'Escolha e toque na planta, ou segure e arraste $1').replace('ou arraste', 'ou segure e arraste').replace(/Clique/g, 'Toque').replace(/clique/g, 'toque').replace(/ (Pode digitar a medida por dentro: 4x3 e Enter|Digite o comprimento e Enter\. Esc termina|R gira|Shift entorta o canto)\./g, ''));
type Ponto = { clientX: number; clientY: number };
export type ControlePrancheta = { /** peça vinda do catálogo passando por cima da planta */ passar: (e: Ponto) => void; /** diz se um cômodo pronto entrou na planta */ soltar: (e: Ponto) => boolean; tecla: (e: KeyboardEvent) => boolean; enquadrar: () => void; svg: () => SVGSVGElement | null };
export function Prancheta({ casa, ni, ferr: ferr0, op, sel, mostra, custo, controle, delta, soVer = false, onSel, onCasa, onRascunho, onDica }: {
  casa: Casa; ni: number; ferr: Ferramenta; op: Opcoes; sel: string | null; mostra: Mostra; custo?: Map<string, number>; controle: RefObject<ControlePrancheta | null>;
  /** quanto o arrasto em curso muda no custo, já escrito */ delta?: string; /** quem só lê escolhe peça, mede e anda pela planta */ soVer?: boolean; onRascunho: (c: Casa | null) => void;
  onSel: (id: string | null) => void; onCasa: (c: Casa) => void; onDica: (t: string) => void;
}) {
  const ferr = soVer && ferr0 !== 'medir' ? 'sel' : ferr0;
  const box = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), gesto = useRef<Gesto | null>(null), dedos = useRef(new Map<number, Pt>());
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [v, setV] = useState<Vis>({ x: 0, y: 0, k: 50 });
  const [rasc, setRasc0] = useState<Casa | null>(null), setRasc = (c: Casa | null) => { setRasc0(c); onRascunho(c); };
  const [ini, setIni] = useState<Pt | null>(null), primeiro = useRef<Pt | null>(null);
  const [cur, setCur] = useState<Encaixe | null>(null), [livre, setLivre] = useState<Pt | null>(null);
  const [txt, setTxt] = useState(''), [medida, setMedida] = useState<[Pt, Pt] | null>(null), [giro, setGiro] = useState(0), [espaco, setEspaco] = useState(false);
  const [sombra, setSombra] = useState<Pt | null>(null); // cômodo passando por um lugar ocupado
  const [cheio, setCheio] = useState<Pt | null>(null); // o mesmo, para cômodo pronto vindo do catálogo
  const c = rasc ?? casa, n = c.niveis[ni], raio = 12 / v.k;
  const poe = (m: Nivel) => { if (m !== casa.niveis[ni]) onCasa({ ...casa, niveis: casa.niveis.map((x, i) => (i === ni ? m : x)) }); };
  const troca = (base: Casa, k: number, m: Nivel): Casa => (m === base.niveis[k] ? base : acompanhar(base, { ...base, niveis: base.niveis.map((x, i) => (i === k ? m : x)) }));

  useLayoutEffect(() => {
    const e = box.current; if (!e) return;
    const ro = new ResizeObserver(() => setTam({ w: e.clientWidth, h: e.clientHeight }));
    ro.observe(e); setTam({ w: e.clientWidth, h: e.clientHeight });
    return () => ro.disconnect();
  }, []);
  const enquadrar = useCallback(() => {
    if (!tam.w || !tam.h) return;
    // À esquerda sobra lugar para o menu de pavimentos: ele não pode cobrir o canto que a pessoa quer puxar.
    const b = limites(casa.niveis[ni], casa.lote), baixa = tam.h < 400, esq = tam.w < 480 ? 40 : 134, dir = tam.w < 700 ? 40 : 70, topo = baixa ? 84 : tam.w < 700 ? 112 : 92, pe = baixa ? 16 : 64, k = Math.max(8, Math.min(140, Math.min((tam.w - esq - dir) / Math.max(1, b.x1 - b.x0), (tam.h - topo - pe) / Math.max(1, b.y1 - b.y0))));
    setV({ k, x: (tam.w + esq - dir) / 2 - ((b.x0 + b.x1) / 2) * k, y: topo + (tam.h - topo - pe) / 2 - ((b.y0 + b.y1) / 2) * k });
  }, [casa, ni, tam.w, tam.h]);
  // Enquadra ao abrir, ao trocar de pavimento e quando a área muda de tamanho; nunca no meio do desenho. Com a mão na planta, espera soltar:
  // o teclado do celular fecha bem quando a pessoa toca numa peça, e a planta que anda debaixo do dedo levaria a peça junto.
  const chave = `${ni}|${tam.w}|${tam.h}|${casa.niveis[ni].paredes.length ? 1 : 0}`, visto = useRef('');
  useLayoutEffect(() => { if (tam.w && visto.current !== chave && !gesto.current) { const vazio = visto.current.endsWith('|0') && visto.current.slice(0, -2) === chave.slice(0, -2) && ferr !== 'sel'; visto.current = chave; if (!vazio) enquadrar(); } });

  // A casa cresceu para fora da tela: enquadra de novo. Só quando ela cabia inteira antes, para não tirar ninguém de um detalhe.
  const antes = useRef(casa);
  useLayoutEffect(() => {
    const cabe = (c: Casa, f = 0) => { const x = c.niveis[ni]; if (!x) return false; const b = limites(x); return b.x0 * v.k + v.x > f && b.y0 * v.k + v.y > 40 + f && b.x1 * v.k + v.x < tam.w - f / 2 && b.y1 * v.k + v.y < tam.h - f / 2; };
    if (antes.current !== casa) { const cabia = cabe(antes.current); antes.current = casa; if (cabia && !cabe(casa, 36) && casa.niveis[ni].paredes.length && !gesto.current) enquadrar(); }
  }, [casa]); // eslint-disable-line react-hooks/exhaustive-deps

  const parar = () => { setIni(null); setTxt(''); primeiro.current = null; };
  const comecar = (q: Encaixe, t = '') => { setCur(q); setMedida(null); setIni(q.p); primeiro.current = q.p; setTxt(t); };
  /** Larga o gesto no meio: a casa volta a ser a de verdade. Devolve o canto que continua aberto: o que nasceu neste gesto some. */
  function cancela() {
    const fica = gesto.current?.t === 'traco' ? null : ini;
    gesto.current = null; setRasc(null); setSombra(null); setLivre(null); setCur(fica && { p: fica, tipo: 'grade' });
    if (!fica) parar();
    return fica;
  }
  useEffect(() => { cancela(); parar(); setMedida(null); setCur(null); setGiro(0); }, [ferr, ni]); // eslint-disable-line react-hooks/exhaustive-deps
  const larga = useRef(() => {});
  larga.current = () => { dedos.current.clear(); setEspaco(false); if (gesto.current) cancela(); };
  // Saiu da janela ou da aba com a mão na peça: o navegador não conta quando ela soltou.
  useEffect(() => {
    const f = () => larga.current(), h = () => { if (document.visibilityState === 'hidden') f(); };
    window.addEventListener('blur', f); document.addEventListener('visibilitychange', h);
    return () => { window.removeEventListener('blur', f); document.removeEventListener('visibilitychange', h); onRascunho(null); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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
  /** Onde o trecho termina: na medida digitada ou, sem ela, no cursor. */
  function ponta(): Pt | null {
    if (!ini) return null;
    const m = lerMedidas(txt), p = cur?.p ?? [ini[0] + 1, ini[1]];
    if (!m.length) return cur?.p ?? null;
    if (ferr === 'comodo' || ferr === 'telhado') { const sx = p[0] < ini[0] ? -1 : 1, sy = p[1] < ini[1] ? -1 : 1; if (ferr === 'comodo') return cantoPara(casa.niveis[ni], ini, [sx, sy], m[0], m[1] ?? m[0], op.parede); return [r2(ini[0] + sx * m[0]), r2(ini[1] + sy * (m[1] ?? m[0]))]; }
    const u = dist(ini, p) > 0.01 ? uni(ini, p) : ([1, 0] as Pt); return [r2(ini[0] + u[0] * m[0]), r2(ini[1] + u[1] * m[0])];
  }
  function digitado() {
    const p = ini && lerMedidas(txt).length ? ponta() : null;
    if (!ini || !p) { onDica('Não entendi a medida. Exemplo: 4,5 ou 4x3.'); return; }
    fechaTraco(ini, p); setTxt('');
  }
  // Quanto o que está sendo desenhado vai custar, antes de soltar.
  const alem = ini && (ferr === 'comodo' || ferr === 'parede') ? ponta() : null, previa = ini && alem ? [...ini, ...alem].join() : '';
  const feito = useMemo(() => { const b = casa.niveis[ni]; return !previa || !ini || !alem || dist(ini, alem) < 0.05 ? b : ferr === 'comodo' ? inserirRetangulo(b, ini, alem, op.parede) : inserirParede(b, ini, alem, op.parede); }, [previa, casa, ferr, op.parede]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!previa) return;
    onRascunho(feito === casa.niveis[ni] ? null : troca(casa, ni, feito));
    return () => onRascunho(null);
  }, [feito, previa]); // eslint-disable-line react-hooks/exhaustive-deps

  const movelEm = (p: Pt, solto: boolean): Movel => { const t = MOVEIS[op.movel], e = solto || SOLTOS.includes(op.movel) ? null : encostar(n, p, t.w, t.d), usa = e && dist(e.p, p) < 0.5; return { id: '', tipo: op.movel, w: t.w, d: t.d, p: usa ? e.p : [r05(p[0]), r05(p[1])], rot: usa ? e.rot : giro }; };
  const escadaEm = (p: Pt): Escada => { const e: Escada = { id: '', p, w: 0.9, tipo: op.escada, rot: giro }; return { ...e, p: colar(p, caixaDaEscada(e, alturaDaEscada(casa, ni)), n.paredes) }; };
  const modelo = ferr === 'janela' ? op.janela : op.porta, larg = ferr === 'janela' ? JANELAS[op.janela].w : PORTAS[op.porta].w;
  const alvo = livre && (ferr === 'porta' || ferr === 'janela') ? paredePara(n, livre, larg, Math.max(0.5, 26 / v.k)) : null;

  /** Mostra embaixo do ponteiro o que a ferramenta vai fazer ali. */
  const mira = (p: Pt, solto: boolean) => { setLivre(p); if (tracando) setCur(encaixe(p, solto)); };
  /** A ferramenta age no ponto: fecha o trecho aberto ou põe a peça. */
  function age(p: Pt, solto: boolean, id: string | null) {
    if (!tracando) { colocar(p, solto, id); return; }
    const q = encaixe(p, solto); setCur(q); if (ini) fechaTraco(ini, q.p, q.tipo);
  }
  function pinca() { const [a, b] = [...dedos.current.values()]; gesto.current = { t: 'pinca', d: dist(a, b), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], v }; }
  /** O dedo quase nunca cai no meio da parede: até 16 px dela, puxar estica. Em cômodo apertado a faixa encolhe, para sobrar por onde levar a tela. */
  function paredesDoDedo(p: Pt, comodo: string | null) {
    const f = comodo && ambientes(n).find((x) => x.c.id === comodo)?.f, L = f && medidaLivre(f), ate = Math.min(16 / v.k, L ? Math.min(L.w, L.d) * 0.3 : Infinity);
    return n.paredes.map((w) => ({ w, d: noTrecho(p, w.a, w.b).d - PAREDES[w.tipo].esp / 2 })).filter((x) => x.d <= ate).sort((a, b) => a.d - b.d).map((x) => x.w);
  }
  function desce(e: PE<SVGSVGElement>) {
    const p = mundo(e), alvoEl = e.target as Element, t = tela(e), toque = e.pointerType === 'touch', botao = [1, 4, 2][e.button];
    // Botão lateral do mouse, ou a mão apoiada na tela enquanto a caneta desenha.
    if (!botao || (toque && gesto.current && !dedos.current.size)) return;
    // Quem encosta primeiro começa do zero: um dedo que saiu sem avisar não pode contar como o segundo.
    if (e.isPrimary) dedos.current.clear();
    if (toque) dedos.current.set(e.pointerId, t);
    try { svg.current?.setPointerCapture(e.pointerId); } catch { /* ponteiro que já saiu da tela */ }
    const aberto = gesto.current ? cancela() : ini, dono: Dono = { dedo: e.pointerId, botao, x: t[0], y: t[1] };
    if (dedos.current.size > 1) { pinca(); return; }
    if (botao !== 1 || espaco) { if (botao === 2 && aberto) parar(); else gesto.current = { ...dono, t: 'pan' }; return; }
    const id = alvoEl.closest('[data-peca]')?.getAttribute('data-peca') ?? null, solto = e.shiftKey;
    if (ferr === 'sel') {
      const pega = alvoEl.closest('[data-pega]')?.getAttribute('data-pega') as Pega | undefined, a = acharPeca(casa, id);
      if (pega && sel) { gesto.current = { ...dono, t: 'mexe', id: sel, pega, ini: p }; return; }
      const perto = toque && !soVer && (!a || a.lista === 'comodos') ? paredesDoDedo(p, id) : [];
      if (perto.length) { gesto.current = { ...dono, t: 'mexe', id: perto[0].id, sel: id, perto, pega: 'tudo', ini: p }; return; }
      // Cômodo já escolhido: o mouse pega por dentro. No toque, só pela alça, para um dedo seguir arrastando a tela.
      if (!a || soVer || (a.lista === 'comodos' && (toque || id !== sel))) { gesto.current = { ...dono, t: 'pan', sel: id }; return; }
      if (!toque) onSel(id);
      gesto.current = { ...dono, t: 'mexe', id: id!, pega: 'tudo', ini: p };
      return;
    }
    if (tracando && !aberto) { comecar(encaixe(p, solto)); gesto.current = { ...dono, t: 'traco' }; return; }
    if (toque) { mira(p, solto); gesto.current = { ...dono, t: 'toque', id }; return; }
    age(p, solto, id);
  }
  /** Põe a peça da ferramenta atual no ponto. */
  function colocar(p: Pt, solto: boolean, id: string | null) {
    if (soVer) return;
    if (ferr === 'porta' || ferr === 'janela') {
      const a = paredePara(n, p, larg, Math.max(0.5, 26 / v.k));
      if (!a) { onDica(n.paredes.length ? 'Aqui não cabe. Escolha um trecho livre de parede.' : 'Desenhe as paredes primeiro.'); return; }
      const o = comGiro(casa.niveis[ni], novaAbertura(a.q.id, a.pos, modelo)); poe({ ...casa.niveis[ni], aberturas: [...casa.niveis[ni].aberturas, o] }); onSel(o.id); return;
    }
    if (ferr === 'pilar') { const o: Pilar = { id: novoId('c'), p: encaixe(p, solto).p, w: 0.14, d: 0.26 }; poe({ ...casa.niveis[ni], pilares: [...casa.niveis[ni].pilares, o] }); onSel(o.id); return; }
    if (ferr === 'escada') { const o = { ...escadaEm(p), id: novoId('e') }; poe({ ...casa.niveis[ni], escadas: [...casa.niveis[ni].escadas, o] }); onSel(o.id); return; }
    if (ferr === 'movel') { const o = { ...movelEm(p, solto), id: novoId('m') }; poe({ ...casa.niveis[ni], moveis: [...casa.niveis[ni].moveis, o] }); onSel(o.id); return; }
    if (ferr === 'apagar') { const a = acharPeca(casa, id); if (!a) return; const b = casa.niveis[ni], m = a.lista === 'comodos' ? apagarComodo(b, id!) : apagarPeca(b, id!), diz = a.lista === 'paredes' && avisoDeJuncao(b, m); poe(m); onSel(null); if (diz) onDica(diz); }
  }
  /**
   * A casa `base` com a peça do gesto levada até `p`, ou null se ali ela não cabe. O lugar de onde ela saiu também
   * atrai: devolver a peça dá a própria `base`, sem sobra de arredondamento.
   */
  function mexer(base: Casa, g: Mexe, p: Pt, solto: boolean): { casa: Casa; ima?: Encaixe; /** o cômodo não cabe ali: quanto ele andou, para mostrar a sombra */ sombra?: Pt } | null {
    const a = acharPeca(base, g.id); if (!a) return null;
    const bn = base.niveis[a.ni], d: Pt = [p[0] - g.ini[0], p[1] - g.ini[1]], levar = (q: Pt): Pt => [q[0] + d[0], q[1] + d[1]], volta = (de: Pt, q: Pt) => Math.hypot(...d) <= dist(levar(de), q) + 1e-6;
    let m: Nivel | null = null, ima: Encaixe | undefined;
    if (a.lista === 'comodos') {
      const q: Pt = solto ? [r2(d[0]), r2(d[1])] : encaixeDoComodo(bn, g.id, d, raio); m = Math.hypot(...d) <= dist(d, q) + 1e-6 ? bn : moverComodo(bn, g.id, q);
      if (!m) return { casa: base, sombra: q };
    } else if (a.lista === 'paredes' && g.pega === 'tudo') {
      const w = a.peca as Parede, u = uni(w.a, w.b), nn: Pt = [-u[1], u[0]], k = d[0] * nn[0] + d[1] * nn[1], em = w.a[0] * nn[0] + w.a[1] * nn[1];
      // Alinha com a linha de outra parede paralela; senão, anda de 5 em 5 cm.
      let q = solto ? r2(k) : r05(em + k) - em, md = raio * 0.6;
      if (!solto) for (const o of bn.paredes) if (o.id !== w.id) for (const e of [o.a, o.b]) { const f = e[0] * nn[0] + e[1] * nn[1] - em; if (Math.abs(f - k) < md && Math.abs(f) > 0.001) { md = Math.abs(f - k); q = f; } }
      if (Math.abs(k) <= Math.abs(q - k) + 1e-6) q = 0;
      m = moverParede(bn, w.id, [nn[0] * q, nn[1] * q]);
    } else if (a.lista === 'paredes') {
      const w = a.peca as Parede, de = g.pega === 'a' ? w.a : w.b, u = uni(w.a, w.b), acaba = (x: Parede) => dist(x.a, de) < 0.08 || dist(x.b, de) < 0.08, cos = (x: Parede) => { const q = uni(x.a, x.b); return Math.abs(u[0] * q[0] + u[1] * q[1]); };
      const ali = bn.paredes.filter((x) => x !== w && noTrecho(de, x.a, x.b).d < 0.08), emenda = ali.every((x) => cos(x) > 0.9998), encosta = ali.every((x) => !acaba(x) && cos(x) < 0.02);
      ima = grudar(levar(de), bn.paredes, { raio, livre: solto, menos: [w, ...ali.filter(acaba)].map((x) => x.id), ...(ali.length ? {} : { de: g.pega === 'a' ? w.b : w.a }) });
      if (volta(de, ima.p)) { ima = { p: de, tipo: 'grade' }; m = bn; }
      else if (solto) m = moverPonto(bn, de, ima.p);
      else if (!ali.length || (!emenda && !encosta)) m = moverCanto(bn, de, ima.p);
      else {
        // Aqui não há canto, e moverCanto entortaria: a ponta encosta no meio de outra parede ou emenda em linha reta. A parede anda de lado
        // inteira; no que falta, ao longo dela, a outra vai junto. Muro e casa não se empurram: só a ponta estica.
        const x = ima.p[0] - de[0], y = ima.p[1] - de[1], k = x * u[0] + y * u[1], junto = ali.find((q) => (q.tipo === 'muro') === (w.tipo === 'muro'));
        m = moverParede(bn, w.id, [x - u[0] * k, y - u[1] * k]);
        m = emenda ? moverCanto(m, [ima.p[0] - u[0] * k, ima.p[1] - u[1] * k], ima.p) : junto ? moverParede(m, junto.id, [u[0] * k, u[1] * k]) : mudarPeca(m, w.id, { [g.pega]: ima.p });
      }
    } else if (a.lista === 'telhados') {
      const t = a.peca as Telhado;
      if (g.pega === 'tudo') { const x = r05(d[0]), y = r05(d[1]); m = x || y ? mudarPeca(bn, t.id, { x: r2(t.x + x), y: r2(t.y + y) }) : bn; }
      else {
        const i = g.pega === 'n' || g.pega === 's' ? 1 : 0, [o, tam] = i ? (['y', 'd'] as const) : (['x', 'w'] as const), quer = levar(alcas(t)[g.pega as 'n']), q = grudar(quer, bn.paredes, { raio, livre: solto }).p[i], fim = t[o] + t[tam];
        if (Math.abs(d[i]) <= Math.abs(q - quer[i]) + 1e-6) m = bn;
        else m = mudarPeca(bn, t.id, g.pega === 'n' || g.pega === 'o' ? { [o]: r2(Math.min(q, fim - 0.5)), [tam]: r2(Math.max(0.5, fim - q)) } : { [tam]: r2(Math.max(0.5, q - t[o])) });
      }
    } else if (a.lista === 'aberturas') {
      const o = a.peca as Abertura, w = bn.paredes.find((x) => x.id === o.parede), em = (x: Pt) => (w ? noTrecho(x, w.a, w.b).t * compDe(w) : 0), s = em(g.ini) - o.pos, q = paredePara(bn, p, o.w, 0.9, o.id, { em: o.parede, s });
      if (q) m = q.q === w && Math.abs(em(p) - s - o.pos) <= Math.abs(em(p) - s - q.pos) + 1e-6 ? bn : mudarPeca(bn, o.id, { parede: q.q.id, pos: q.pos });
    } else if (a.lista !== 'vigas') {
      const o = a.peca as Pilar | Escada | Movel, q = levar(o.p); let vai: { p: Pt; rot?: number; auto?: undefined };
      if (a.lista === 'pilares') vai = { p: grudar(q, bn.paredes, { raio, livre: solto }).p, auto: undefined };
      else if (a.lista === 'escadas') vai = { p: solto ? [r2(q[0]), r2(q[1])] : colar(q, caixaDaEscada({ ...(o as Escada), p: q }, alturaDaEscada(base, a.ni)), bn.paredes) };
      else { const e = solto || SOLTOS.includes((o as Movel).tipo) ? null : encostar(bn, q, o.w, (o as Movel).d); vai = e && dist(e.p, q) < 0.35 ? { p: e.p, rot: e.rot } : { p: [r05(q[0]), r05(q[1])] }; }
      m = volta(o.p, vai.p) ? bn : mudarPeca(bn, o.id, vai);
    }
    return m && { casa: troca(base, a.ni, m), ima };
  }
  function anda(e: PE<SVGSVGElement>) {
    let g = gesto.current; const t = tela(e), p = mundo(e), solto = e.shiftKey, toque = e.pointerType === 'touch';
    if (toque) { if (!dedos.current.has(e.pointerId)) return; dedos.current.set(e.pointerId, t); }
    if (!g) { if (!toque) mira(p, solto); return; }
    if (g.t === 'pinca') {
      const [a, b] = [...dedos.current.values()]; if (!b) return;
      const k = Math.max(6, Math.min(400, (g.v.k * dist(a, b)) / Math.max(20, g.d))), m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      setV({ k, x: m[0] - ((g.c[0] - g.v.x) / g.v.k) * k, y: m[1] - ((g.c[1] - g.v.y) / g.v.k) * k }); return;
    }
    if (g.dedo !== e.pointerId) return;
    // O botão do gesto soltou com outro ainda apertado: nesse caso não vem pointerup.
    if (!(e.buttons & g.botao)) { termina(g, e); return; }
    if (!g.andou && Math.hypot(t[0] - g.x, t[1] - g.y) >= (toque ? 10 : 4)) {
      g.andou = true;
      if (g.t === 'mexe' && g.perto) {
        // Parede só anda de lado: vale a que o dedo empurra ou puxa. Correr ao longo dela é levar a tela.
        const d: Pt = [t[0] - g.x, t[1] - g.y], w = g.perto.find((x) => { const u = uni(x.a, x.b); return Math.abs(d[1] * u[0] - d[0] * u[1]) >= Math.abs(d[0] * u[0] + d[1] * u[1]); });
        g = gesto.current = w ? { ...g, id: w.id } : { t: 'pan', dedo: g.dedo, botao: g.botao, x: g.x, y: g.y, andou: true };
      }
      if (g.t === 'mexe') onSel(g.id);
    }
    if (g.t === 'traco' || g.t === 'toque') { mira(p, solto); return; }
    if (!g.andou) return;
    if (g.t === 'pan') { const x = t[0] - g.x, y = t[1] - g.y; g.x = t[0]; g.y = t[1]; setV((o) => ({ ...o, x: o.x + x, y: o.y + y })); return; }
    const r = mexer(casa, g, p, solto);
    if (r) { g.fim = { p, solto, de: casa, casa: r.casa }; setLivre(p); setCur(r.ima ?? null); setSombra(r.sombra ?? null); setRasc(r.casa === casa ? null : r.casa); } else if (!acharPeca(casa, g.id)) cancela();
  }
  /** Soltou: o que o gesto mostrou passa a valer. */
  function termina(g: Exclude<Gesto, { t: 'pinca' }>, e: PE<SVGSVGElement>) {
    const p = mundo(e), t = tela(e), solto = e.shiftKey;
    gesto.current = null;
    if (g.t === 'pan') { if (!g.andou && g.sel !== undefined) onSel(g.sel); return; }
    if (g.t === 'traco') { if (ini && Math.hypot(t[0] - g.x, t[1] - g.y) > 10) { const q = encaixe(p, solto); fechaTraco(ini, q.p, q.tipo, true); } return; }
    if (g.t === 'toque') { if (ferr === 'apagar' ? !g.andou : dentro(e)) age(p, solto, g.id); return; }
    if (!g.andou) { onSel(g.sel === undefined ? g.id : g.sel); return; }
    // A casa mudou por fora durante o gesto (a IA, outra pessoa): refaz o movimento sobre a de agora.
    const f = g.fim && (g.fim.de === casa ? g.fim.casa : mexer(casa, g, g.fim.p, g.fim.solto)?.casa);
    setRasc(null); setCur(null); setSombra(null);
    if (sombra) onDica(OCUPADO); else if (f && f !== casa) onCasa(f);
  }
  function sobe(e: PE<SVGSVGElement>) {
    const g = gesto.current;
    dedos.current.delete(e.pointerId);
    if (g?.t === 'pinca') { if (dedos.current.size > 1) pinca(); else if (!dedos.current.size) gesto.current = null; }
    else if (g?.dedo === e.pointerId) { if (e.type === 'pointercancel') cancela(); else termina(g, e); }
  }

  const dentro = (e: Ponto) => { const r = svg.current?.getBoundingClientRect(); return !!r && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
  const mao = useRef<Pick<ControlePrancheta, 'passar' | 'soltar'>>({ passar: () => {}, soltar: () => false });
  const pronto = (e: Ponto) => (op.pronto && dentro(e) ? porPronto(casa, ni, op.pronto, { parede: op.parede, p: mundo(e), raio }) : null);
  mao.current = {
    passar: (e) => { setLivre(dentro(e) ? mundo(e) : null); if (ferr === 'comodo') { const r = pronto(e); setRasc(r && troca(casa, ni, r.n)); setCheio(!r && op.pronto && dentro(e) ? mundo(e) : null); } },
    soltar: (e) => {
      if (ferr !== 'comodo') { if (dentro(e)) colocar(mundo(e), false, null); setLivre(null); return false; }
      const r = pronto(e); setRasc(null); setLivre(null); setCheio(null);
      if (r) { poe(r.n); onSel(r.id); } else if (dentro(e)) onDica(OCUPADO);
      return !!r;
    },
  };
  const teclaRef = useRef<ControlePrancheta['tecla']>(() => false);
  teclaRef.current = (e) => {
    if (e.type === 'keyup') { if (e.code === 'Space') setEspaco(false); return false; }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key === 'Escape' && (gesto.current || ini)) { if (gesto.current) cancela(); parar(); return true; }
    if (ini) {
      if (e.key === 'Enter') { if (txt) digitado(); else parar(); return true; }
      if (e.key === 'Backspace') { setTxt((s) => s.slice(0, -1)); return true; }
      if (/^[\d.,]$/.test(e.key) || (txt && /^[x×*]$/i.test(e.key))) { setTxt((s) => (s + e.key.replace(/[x×*]/i, 'x')).slice(0, 12)); return true; }
      if (txt && e.key.length === 1) return true; // espaço ou letra no meio da medida ("4.5 x 3", "4m") não troca de ferramenta
    } else if (tracando && /^[1-9]$/.test(e.key)) {
      // Digitou antes de clicar: o primeiro canto fica embaixo do ponteiro ou, fora da planta, no meio da tela.
      comecar(cur ?? encaixe([(tam.w / 2 - v.x) / v.k, (tam.h / 2 - v.y) / v.k], false), e.key);
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur(); // veio pelo teclado: o Enter ia apertar a ferramenta de novo
      return true;
    }
    if (e.code === 'Space') { setEspaco(true); return true; }
    if ((ferr === 'movel' || ferr === 'escada') && e.key.toLowerCase() === 'r') { setGiro((g) => (g + 90) % 360); return true; }
    if (/^[-+=0]$/.test(e.key)) {
      // Com a mão na planta a vista espera: a peça iria junto.
      if (!gesto.current) { if (e.key === '0') enquadrar(); else zoom(e.key === '-' ? 1 / 1.2 : 1.2); }
      return true;
    }
    return false;
  };
  useEffect(() => { const r = controle as { current: ControlePrancheta | null }; r.current = { passar: (e) => mao.current.passar(e), soltar: (e) => mao.current.soltar(e), tecla: (e) => teclaRef.current(e), enquadrar, svg: () => svg.current }; return () => { r.current = null; }; }, [controle, enquadrar]);

  const s = sel ? acharPeca(c, sel) : null, sp = s?.ni === ni && s.lista === 'paredes' ? (s.peca as Parede) : null, sa = s?.ni === ni && s.lista === 'aberturas' ? (s.peca as Abertura) : null, st = s?.ni === ni && s.lista === 'telhados' ? (s.peca as Telhado) : null, sc = ferr === 'sel' && !soVer && s?.ni === ni && s.lista === 'comodos' ? ambientes(n).find((x) => x.c.id === sel)?.f ?? null : null;
  // A alça fica no canto de cima do cômodo, longe do nome e dos móveis do meio.
  const alca = sc && !rasc && !sombra ? cantoDaAlca(sc.poly) : null;
  const passo = v.k >= 70 ? 0.5 : v.k >= 18 ? 1 : 5, g1 = passo * v.k, R = (TOQUE ? 12 : 6) / v.k, puxa = ferr === 'sel' && !soVer;
  const fim = cur?.p, ret = ini && fim && (ferr === 'comodo' || ferr === 'telhado') ? { x: Math.min(ini[0], fim[0]), y: Math.min(ini[1], fim[1]), w: Math.abs(ini[0] - fim[0]), d: Math.abs(ini[1] - fim[1]) } : null;
  // O balão diz a medida por dentro, a mesma do painel e dos cômodos prontos.
  const medido = ret && ferr === 'comodo' ? medidaAoDesenhar(casa.niveis[ni], ini!, fim!, op.parede, feito) ?? ((e) => ({ w: Math.max(0, ret.w - e), d: Math.max(0, ret.d - e), area: Math.max(0, ret.w - e) * Math.max(0, ret.d - e) }))(PAREDES[op.parede].esp) : ret && { ...ret, area: ret.w * ret.d };
  const balao = ini && fim ? (txt ? txt.replace('x', ' × ') + ' m' : medido ? `${metros(medido.w)} × ${metros(medido.d)} m · ${m2(medido.area)} m²` : `${metros(dist(ini, fim))} m`) + (previa && delta ? ` · ${delta}` : '') : null;
  const arrasta = (sombra || cheio || (rasc && delta)) && livre ? [livre[0] * v.k + v.x, livre[1] * v.k + v.y] : null;
  const [bx, by] = fim && !arrasta ? [fim[0] * v.k + v.x, fim[1] * v.k + v.y] : [0, 0];
  const fantMovel = livre && ferr === 'movel' ? movelEm(livre, false) : null, fantEsc = livre && ferr === 'escada' ? escadaEm(livre) : null, mEsc = fantEsc ? escadaMedidas(fantEsc, alturaDaEscada(casa, ni)) : null;
  return (
    <div ref={box} className="cs-prancheta">
      <svg ref={svg} className={`cs-svg f-${ferr}${espaco ? ' pan' : ''}`} width={tam.w} height={tam.h} role="application" aria-label={`Planta do pavimento ${n.nome}`} style={{ /* o navegador pisca um cinza fora do lugar ao tocar numa peça */ WebkitTapHighlightColor: 'transparent' }}
        onPointerDown={desce} onPointerMove={anda} onPointerUp={sobe} onPointerCancel={sobe} onPointerLeave={() => { if (!gesto.current) { setLivre(null); if (!ini) setCur(null); } }} onContextMenu={(e) => e.preventDefault()} onDoubleClick={() => { if (ini) parar(); }}>
        <defs><pattern id="cs-grade" width={g1} height={g1} patternUnits="userSpaceOnUse" x={v.x} y={v.y}><path className="cs-g1" d={`M${g1} 0H0V${g1}`} /></pattern><pattern id="cs-grade5" width={g1 * 5} height={g1 * 5} patternUnits="userSpaceOnUse" x={v.x} y={v.y}><path className="cs-g5" d={`M${g1 * 5} 0H0V${g1 * 5}`} /></pattern></defs>
        <g data-fundo><rect width={tam.w} height={tam.h} fill="url(#cs-grade)" /><rect width={tam.w} height={tam.h} fill="url(#cs-grade5)" /></g>
        <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
          <DesenhoPlanta casa={c} ni={ni} k={v.k} mostra={mostra} sel={sel} custo={custo} />
          <g data-guia style={{ '--k': v.k } as React.CSSProperties}>
            {sp && compDe(sp) * v.k > 30 && <><Cota a={sp.a} b={sp.b} k={v.k} fora={-(espDe(sp) / 2 + 12 / v.k)} className="viva" />{puxa && compDe(sp) > R * 5 && (['a', 'b'] as const).map((q) => <circle key={q} data-pega={q} className="cs-ponta" cx={sp[q][0]} cy={sp[q][1]} r={R} />)}</>}
            {sa && (() => { const w = n.paredes.find((q) => q.id === sa.parede); if (!w) return null; const o = centroAbertura(w, sa), u = uni(w.a, w.b), e = (k: number): Pt => [o[0] + (u[0] * sa.w * k) / 2, o[1] + (u[1] * sa.w * k) / 2], f = -(espDe(w) / 2 + 12 / v.k); return <><Cota a={w.a} b={e(-1)} k={v.k} fora={f} className="viva" /><Cota a={e(-1)} b={e(1)} k={v.k} fora={f} className="viva" /><Cota a={e(1)} b={w.b} k={v.k} fora={f} className="viva" /></>; })()}
            {st && puxa && Object.entries(alcas(st)).map(([l, [x, y]]) => <rect key={l} data-pega={l} className="cs-ponta" x={x - R} y={y - R} width={R * 2} height={R * 2} />)}
            {alca && <g data-pega="tudo" className="cs-alca" transform={`translate(${alca[0]} ${alca[1]}) scale(${1 / v.k}) translate(20 20)`}><title>Arraste para levar o cômodo</title><circle className="t" r={22} /><circle r={13} /><path d="M0 -7V7M-7 0H7M-2.5 -4.5 0 -7 2.5 -4.5M-2.5 4.5 0 7 2.5 4.5M-4.5 -2.5 -7 0 -4.5 2.5M4.5 -2.5 7 0 4.5 2.5" /></g>}
            {cheio && op.pronto && <rect className="cs-ret nao" x={cheio[0] - PRONTOS[op.pronto].w / 2} y={cheio[1] - PRONTOS[op.pronto].d / 2} width={PRONTOS[op.pronto].w} height={PRONTOS[op.pronto].d} />}
            {sombra && sc && <path className="cs-ret nao" transform={`translate(${sombra[0]} ${sombra[1]})`} d={`M${sc.poly.map((q) => q.join(' ')).join('L')}Z`} />}
            {medida && <Cota a={medida[0]} b={medida[1]} k={v.k} className="viva forte" />}
            {cur?.guias?.map(([a, b], i) => <line key={i} className="cs-guia" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />)}
            {ini && fim && ferr === 'parede' && <line className="cs-nova" x1={ini[0]} y1={ini[1]} x2={fim[0]} y2={fim[1]} style={{ strokeWidth: Math.max(PAREDES[op.parede].esp, 0.05) }} />}
            {ini && fim && ferr === 'medir' && <line className="cs-guia forte" x1={ini[0]} y1={ini[1]} x2={fim[0]} y2={fim[1]} />}
            {ret && <rect className="cs-ret" x={ret.x} y={ret.y} width={ret.w} height={ret.d} />}
            {alvo && (() => { const o = comGiro(n, novaAbertura(alvo.q.id, alvo.pos, modelo)), q = centroAbertura(alvo.q, o); return <g className="cs-fant" transform={`translate(${q[0]} ${q[1]}) rotate(${(Math.atan2(alvo.q.b[1] - alvo.q.a[1], alvo.q.b[0] - alvo.q.a[0]) * 180) / Math.PI})`}><SimboloAbertura o={o} esp={espDe(alvo.q)} /></g>; })()}
            {fantMovel && <rect className="cs-ret" x={-fantMovel.w / 2} y={-fantMovel.d / 2} width={fantMovel.w} height={fantMovel.d} transform={`translate(${fantMovel.p[0]} ${fantMovel.p[1]}) rotate(${fantMovel.rot})`} />}
            {fantEsc && mEsc && <g transform={`translate(${fantEsc.p[0]} ${fantEsc.p[1]}) rotate(${fantEsc.rot})`}><rect className="cs-ret" x={-mEsc.larg / 2} y={-mEsc.comp / 2} width={mEsc.larg} height={mEsc.comp} /><path className="cs-guia forte" d={`M0 ${mEsc.comp / 2 - 0.2}V${-mEsc.comp / 2 + 0.2}m-0.15 0.2l0.15 -0.2l0.15 0.2`} /></g>}
            {cur && <g className={`cs-ima ${cur.tipo}`} transform={`translate(${cur.p[0]} ${cur.p[1]}) scale(${1 / v.k})`}>{cur.tipo === 'ponta' ? <rect x={-6} y={-6} width={12} height={12} /> : cur.tipo === 'meio' ? <path d="M0 -7 7 5H-7Z" /> : cur.tipo === 'cruz' ? <path d="M-6 -6 6 6M6 -6-6 6" /> : <circle r={cur.tipo === 'parede' ? 6 : 3.5} />}</g>}
          </g>
        </g>
      </svg>
      {balao && <div className={`cs-balao${txt ? ' txt' : ''}`} style={{ left: Math.min(tam.w - 90, Math.max(90, bx)), top: by > 60 ? by - 40 : by + 18 }} aria-hidden="true">{balao}</div>}
      {arrasta && <div className="cs-balao txt" style={{ left: Math.min(tam.w - 90, Math.max(90, arrasta[0])), top: arrasta[1] > 70 ? arrasta[1] - 46 : arrasta[1] + 24 }}>{sombra || cheio ? 'Lugar ocupado' : delta}</div>}
      {ferr === 'comodo' && !ini && !livre && !rasc && !n.paredes.length && <Convite />}
      <div className="cs-zoom" role="group" aria-label="Zoom">
        <button onClick={() => zoom(1 / 1.25)} aria-label="Afastar" title="Afastar (−)"><Icon name="minus" size={15} /></button>
        <button onClick={() => zoom(1.25)} aria-label="Aproximar" title="Aproximar (+)"><Icon name="plus" size={15} /></button>
        <button onClick={enquadrar} aria-label="Enquadrar a casa" title="Enquadrar (0)"><Icon name="fit" size={15} /></button>
      </div>
    </div>
  );
}

/** Convite da prancheta vazia: mostra o gesto, em vez de explicar. */
function Convite() {
  return (
    <div className="cs-convite" aria-hidden>
      <svg width={220} height={150} viewBox="0 0 220 150"><rect x={20} y={15} width={180} height={120} pathLength={1} /><circle r={6} /></svg>
      <b>Arraste de um canto ao outro</b><span>O primeiro cômodo já mostra quanto custa.</span>
    </div>
  );
}
