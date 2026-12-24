/**
 * O mapa de "Por dentro" (0.43): o sistema da esquerda para a direita, com um nó em cada ligação que existe no código.
 * Rolagem e animação mexem direto nos elementos, a cada quadro; o React só entra quando muda o que está no mapa.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../ui';
import { TIPO, caminho, rotulo, verboDoTraco, type Fio, type Foco, type Indice, type Linha, type Mapa as TMapa, type Marca, type Traco } from '../../data/porDentro';
import type { NaPeca } from '../../data/frotaPorDentro';
import { useModoLeve } from '../../data/modoLeve';
import { MotorLogo } from '../NoveloUI';
import { desenha, dobra, meio, planta, rolagemEm, rolagemPara, trajeto, type Desenho, type Planta, type Rota } from './planta';

export type PassoNoMapa = { fio: Fio; cena?: string; /** Muda a cada passo, para o fio se desenhar de novo. */ n: number };
type Props = {
  ix: Indice; m: TMapa; foco?: Foco; passo?: PassoNoMapa; passados?: Fio[];
  marcaDaPeca?: (id: string) => Marca | undefined; marcaDoFio?: (t: Traco) => 'entrou' | 'saiu' | undefined; /** O que a ligação faz, em palavras. Quem compara o antes e o depois diz também no passado. */ verbo?: (t: Traco) => string;
  /** Os agentes que estão mexendo em cada peça. */ quem?: ReadonlyMap<string, NaPeca[]>;
  /** Uma linha acesa por fora (a ficha aponta para ela). */ aceso?: string;
  /** A ligação aberta na ficha. */ aberta?: string; /** Tocar num nó mostra a prova daquela ligação. */ aoTocarNo?: (t: Traco) => void;
  aoTocar: (l: Linha) => void; aoVoltar?: () => void;
  /** O tamanho de tudo. Sem escolha da pessoa (null), ele acompanha o tamanho da tela. */ zoom: number | null; aoZoom: (k: number | null) => void;
};
/** Quantos logos de agente cabem numa linha; os outros viram "+2". */
const LOGOS = 2;
/** Quem mexe no que esta linha representa. Num grupo fechado, em qualquer peça dele. */
function naLinha(l: Linha, quem?: Props['quem']): NaPeca[] {
  if (!quem?.size || l.k === 'titulo' || l.k === 'cena' || l.aberto) return [];
  const v = new Map<string, NaPeca>(); for (const id of l.ids) for (const q of quem.get(id) ?? []) if (!v.has(q.id) || q.vivo) v.set(q.id, q);
  return [...v.values()].sort((a, b) => Number(b.vivo) - Number(a.vivo));
}
/** O que vai no fim da linha, além do nome: precisa caber na conta da coluna. */
const noFim = (l: Linha, marca: boolean, quem?: Props['quem']) => { const n = naLinha(l, quem).length; return (marca ? 54 : 0) + (n ? 8 + Math.min(n, LOGOS) * 18 + (n > LOGOS ? 18 : 0) : 0); };

const PAPEIS = ['fio', 'talvez', 'vazado', 'cheio', 'ponto'] as const;
const menosMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const suave = (t: number) => 1 - Math.pow(1 - t, 3.2);
const DURA = 420;
export const ZOOM = [0.7, 2] as const;
const noLimite = (k: number) => Math.min(ZOOM[1], Math.max(ZOOM[0], Math.round(k * 100) / 100));
/** O tamanho que combina com a tela: numa tela grande, letra maior em vez de mais vazio. */
const zoomDaTela = (w: number, h: number) => Math.min(1.25, Math.max(1, Math.round(Math.min(w / 940, h / 560) * 20) / 20));

let regua: CanvasRenderingContext2D | null = null;
/** Mede o texto com a letra de verdade, para nenhuma coluna ficar maior nem menor do que precisa. */
const mede = (texto: string, mono: boolean, leve?: boolean) => {
  regua ??= document.createElement('canvas').getContext('2d');
  if (!regua) return texto.length * (mono ? 6.9 : 6.4);
  const raiz = getComputedStyle(document.documentElement), f = mono ? `450 11.5px ${raiz.getPropertyValue('--mono')}` : `${leve ? '400 12px' : '500 12.5px'} ${raiz.getPropertyValue('--font')}`;
  if (regua.font !== f) regua.font = f;
  return regua.measureText(texto).width + 2;
};

export function Mapa({ ix, m, foco, passo, passados, marcaDaPeca, marcaDoFio, verbo = verboDoTraco, quem, aceso, aberta, aoTocarNo, aoTocar, aoVoltar, zoom, aoZoom }: Props) {
  const rola = useRef<HTMLDivElement>(null), base = useRef<SVGGElement>(null), luz = useRef<SVGGElement>(null), novo = useRef<SVGGElement>(null), velho = useRef<SVGGElement>(null), vai = useRef<SVGPathElement>(null), chega = useRef<SVGCircleElement>(null);
  const els = useRef(new Map<string, HTMLElement>()), vivo = useRef<{ pl?: Planta; s: number; antes: Map<string, number>; e: number; t0: number; raf: number; ancora?: { id: string; y: number }; guardada: number; eraFoco: boolean }>({ s: 0, antes: new Map(), e: 1, t0: 0, raf: 0, guardada: 0, eraFoco: false });
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null), [letra, setLetra] = useState(0), [quente, setQuente] = useState<string | null>(null), [no, setNo] = useState<{ r: Rota; x: number; y: number } | null>(null), leve = useModoLeve((s) => s.leve);

  useLayoutEffect(() => {
    const el = rola.current!, ve = () => setTam((t) => (t && t.w === el.clientWidth && t.h === el.clientHeight ? t : el.clientWidth > 80 && el.clientHeight > 60 ? { w: el.clientWidth, h: el.clientHeight } : t)), o = new ResizeObserver(ve);
    ve(); o.observe(el);
    void document.fonts?.ready.then(() => setLetra((x) => x + 1));
    return () => o.disconnect();
  }, []);
  const k = zoom ?? (tam ? zoomDaTela(tam.w, tam.h) : 1), kAgora = useRef(k); kAgora.current = k;
  // A primeira medida pode sair antes de a letra chegar: `letra` refaz a conta uma vez.
  // As tarefas mudam a cada sinal dos agentes; a planta só refaz a conta quando muda o espaço que os logos pedem.
  const vagas = m.colunas.flat().map((l) => noFim(l, !!marcaDaPeca?.(l.id), quem)).join();
  const pl = useMemo(() => (tam ? planta(m, tam.w / k, tam.h / k, mede, (l) => noFim(l, !!marcaDaPeca?.(l.id), quem)) : undefined), [m, tam, letra, k, vagas]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- o que está aceso ---------- */
  const alvo = quente ?? aceso ?? null;
  const rotasDe = useMemo(() => { const por = new Map<Fio, Rota[]>(); for (const r of pl?.rotas ?? []) for (const f of r.t.fios) { const l = por.get(f); if (l) l.push(r); else por.set(f, [r]); } return por; }, [pl]);
  const acesas = useMemo(() => {
    if (passo || !pl) return null;
    if (no) return new Set([no.r.t.id]);
    if (!alvo) return aberta && pl.rotas.some((r) => r.t.id === aberta) ? new Set([aberta]) : null;
    const l = pl.postos.get(alvo)?.l, fios = new Set<Fio>();
    if (!l || l.k === 'titulo') return null;
    if (l.k === 'cena') for (const f of caminho(ix, l.ids[0], l.id.slice(5)).fios) fios.add(f); else for (const id of l.ids) for (const f of caminho(ix, id).fios) fios.add(f);
    const out = new Set<string>();
    for (const f of fios) for (const r of rotasDe.get(f) ?? []) if (l.k !== 'cena' || !r.t.de.startsWith('cena:') || r.t.de === l.id) out.add(r.t.id);
    return out;
  }, [aberta, alvo, ix, no, passo, pl, rotasDe]);
  /** A rota do passo de agora e as que já passaram. */
  const doPasso = useMemo(() => { if (!passo) return undefined; const l = rotasDe.get(passo.fio) ?? []; return l.find((r) => passo.cena !== undefined && r.t.de === `cena:${passo.cena}`) ?? l[0]; }, [passo, rotasDe]);
  const jaForam = useMemo(() => { const s = new Set<string>(); if (passo) for (const f of passados ?? []) for (const r of rotasDe.get(f) ?? []) s.add(r.t.id); return s; }, [passo, passados, rotasDe]);
  const linhasAcesas = useMemo(() => {
    if (!pl || (!acesas && !passo)) return null;
    const s = new Set<string>(), poe = (t: Traco) => { s.add(t.de); s.add(t.para); if (t.de.startsWith('cena:') && foco) s.add(foco.id); };
    if (alvo && !passo && !no) { s.add(alvo); const l = pl.postos.get(alvo)?.l; if (l?.k === 'cena') s.add(l.ids[0]); }
    for (const r of pl.rotas) if (passo ? r === doPasso || jaForam.has(r.t.id) : acesas!.has(r.t.id)) poe(r.t);
    return s;
  }, [acesas, alvo, doPasso, foco, jaForam, no, passo, pl]);

  /* ---------- desenhar ---------- */
  const pinta = () => {
    const v = vivo.current, p = v.pl; if (!p) return;
    // Há mais mapa para algum lado: a borda esmaece em vez de cortar.
    if (rola.current) { const el = rola.current, a = v.s * p.rola, x = el.scrollLeft, tem = { cima: a > 1, baixo: p.rola - a > 1, esq: x > 1, dir: p.larg * kAgora.current - el.clientWidth - x > 1 }; for (const [n, sim] of Object.entries(tem)) if (sim) el.dataset[n] = ''; else delete el.dataset[n]; }
    const onde = (id: string) => { const y = meio(p, id, v.s); if (y === undefined || v.e >= 1) return y; const de = v.antes.get(id); return de === undefined ? y : y + (de - y) * (1 - v.e); };
    for (const [id, el] of els.current) {
      const q = p.postos.get(id), y = onde(id); if (!q || y === undefined) continue;
      const cima = y - q.h / 2 - p.topo;
      el.style.translate = `0 ${Math.round(cima * 10) / 10}px`; el.style.visibility = cima + q.h < 4 || cima > p.alt - p.topo - 4 ? 'hidden' : '';
    }
    const poe = (g: SVGGElement | null, d: Desenho) => { if (g) PAPEIS.forEach((k, i) => g.children[i].setAttribute('d', d[k])); }, nada: Desenho = { fio: '', talvez: '', vazado: '', cheio: '', ponto: '' };
    poe(base.current, desenha(p, onde, marcaDoFio ? (r) => !marcaDoFio(r.t) : undefined));
    poe(novo.current, marcaDoFio ? desenha(p, onde, (r) => marcaDoFio(r.t) === 'entrou') : nada);
    poe(velho.current, marcaDoFio ? desenha(p, onde, (r) => marcaDoFio(r.t) === 'saiu') : nada);
    poe(luz.current, passo ? desenha(p, onde, (r) => jaForam.has(r.t.id) && r !== doPasso) : acesas ? desenha(p, onde, (r) => acesas.has(r.t.id)) : nada);
    const t = doPasso && trajeto(p, doPasso, onde);
    vai.current?.setAttribute('d', t ? dobra(t.pts, t.no) : '');
    if (chega.current) { chega.current.style.display = t?.no ? '' : 'none'; if (t?.no) { chega.current.setAttribute('cx', String(t.no.x)); chega.current.setAttribute('cy', String(t.no.y)); } }
  };
  const pintar = useRef(pinta); pintar.current = pinta;
  const anima = () => { const v = vivo.current; cancelAnimationFrame(v.raf); v.t0 = performance.now(); v.e = 0; const anda = () => { v.e = suave(Math.min(1, (performance.now() - v.t0) / DURA)); if (performance.now() - v.t0 >= DURA) v.e = 1; pintar.current(); if (v.e < 1) v.raf = requestAnimationFrame(anda); }; anda(); };
  useEffect(() => () => cancelAnimationFrame(vivo.current.raf), []);

  // O que está no mapa mudou: cada linha que continua desliza do lugar antigo para o novo, e os fios se tecem de novo.
  const chave = foco ? `${foco.id}|${foco.cena ?? ''}` : '', chaveAntes = useRef(chave), mAntes = useRef(m);
  useLayoutEffect(() => {
    const v = vivo.current, el = rola.current; if (!pl || !el) return;
    const p0 = v.pl, trocou = mAntes.current !== m, antes = new Map<string, number>();
    if (p0 && trocou) for (const id of p0.postos.keys()) { const y = meio(p0, id, v.s)!; if (y > -80 && y < p0.alt + 80) antes.set(id, y); }
    if (chaveAntes.current !== chave) {
      if (!chaveAntes.current) v.guardada = v.s;
      v.s = chave ? rolagemPara(pl, [foco!.id], 0) : v.guardada;
    } else if (v.ancora) v.s = rolagemEm(pl, v.ancora.id, v.ancora.y);
    v.ancora = undefined; mAntes.current = m; v.pl = pl; v.antes = antes;
    el.scrollTop = v.s * pl.rola * k; if (chave && chaveAntes.current !== chave) aoLado([foco!.id]); chaveAntes.current = chave;
    if (p0 && trocou && !leve && !menosMovimento()) { for (const g of [base, luz, novo, velho]) g.current?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, {}], { duration: DURA + 120, easing: 'ease-out' }); anima(); } else { cancelAnimationFrame(v.raf); v.e = 1; pintar.current(); }
  }, [pl]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { pintar.current(); });
  const rolou = () => { const v = vivo.current, el = rola.current!; if (!v.pl) return; if (no) setNo(null); if (v.pl.rola) v.s = Math.min(1, el.scrollTop / (v.pl.rola * k)); pintar.current(); };
  /** Anda para o lado até estas linhas aparecerem, mexendo o mínimo. */
  const aoLado = (ids: string[], behavior: ScrollBehavior = 'auto') => {
    const el = rola.current; if (!pl || !el || pl.larg * k <= el.clientWidth + 1) return;
    const c = ids.map((id) => pl.postos.get(id)).filter((p) => !!p).map((p) => pl.colunas[p.col]); if (!c.length) return;
    const a = Math.min(...c.map((x) => x.x)) * k - 8, b = Math.max(...c.map((x) => x.x + x.w)) * k + 8, x = el.scrollLeft, w = el.clientWidth, fim = c[c.length - 1];
    const vai = b - a > w ? (fim.x + fim.w) * k + 8 - w : x > a ? a : x + w < b ? b - w : x; if (Math.abs(vai - x) > 1) el.scrollTo({ left: Math.max(0, vai), behavior });
  };

  // Passo a passo: rola até as duas pontas, o fio se desenha e o nó acende na chegada.
  useEffect(() => {
    if (!doPasso || !pl || !rola.current) return;
    const s = rolagemPara(pl, [doPasso.t.de, doPasso.t.para], vivo.current.s, 44), quieto = leve || menosMovimento();
    if (Math.abs(s - vivo.current.s) > 0.002) rola.current.scrollTo({ top: s * pl.rola * k, behavior: quieto ? 'auto' : 'smooth' });
    aoLado([doPasso.t.de, doPasso.t.para], quieto ? 'auto' : 'smooth');
    const p = vai.current; if (!p || quieto) return;
    const l = p.getTotalLength(), a = p.animate([{ strokeDasharray: `${l} ${l}`, strokeDashoffset: l }, { strokeDasharray: `${l} ${l}`, strokeDashoffset: 0 }], { duration: Math.min(900, 380 + l * 1.1), easing: 'cubic-bezier(.4,0,.2,1)' });
    const b = chega.current?.animate([{ transform: 'scale(0)' }, { transform: 'scale(0)', offset: 0.7 }, { transform: 'scale(1.5)', offset: 0.88 }, { transform: 'scale(1)' }], { duration: Math.min(900, 380 + l * 1.1) + 160 });
    return () => { a.cancel(); b?.cancel(); };
  }, [passo?.n, doPasso]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cada nó é uma ligação de verdade: passar o mouse diz qual, tocar mostra o código que a prova.
  const noEm = (e: React.PointerEvent | React.MouseEvent) => {
    const v = vivo.current, c = rola.current?.querySelector('.pd-folha'); if (!aoTocarNo || !v.pl || v.e < 1 || !c || (e.target as HTMLElement).closest('.pd-l')) return null;
    const b = c.getBoundingClientRect(), r = v.pl.larg / b.width, x = (e.clientX - b.left) * r, y = (e.clientY - b.top) * r; let perto = 8, achou: { r: Rota; x: number; y: number } | null = null;
    for (const r of v.pl.rotas) { const n = trajeto(v.pl, r, (id) => meio(v.pl!, id, v.s))?.no; if (!n) continue; const d = Math.hypot(n.x - x, n.y - y); if (d < perto) { perto = d; achou = { r, x: n.x, y: n.y }; } }
    return achou;
  };
  // Ctrl e a roda (ou a pinça do touchpad) mudam o tamanho, e a linha debaixo do ponteiro fica onde está.
  const muda = (nk: number | null, y?: number) => {
    const v = vivo.current, novo = nk === null ? null : noLimite(nk); if (novo === zoom) return;
    if (v.pl && novo) { const em = (y ?? v.pl.alt * k / 2) / k, perto = [...v.pl.postos.keys()].map((id) => ({ id, d: Math.abs(meio(v.pl!, id, v.s)! - em) })).sort((a, b) => a.d - b.d)[0]; if (perto) v.ancora = { id: perto.id, y: (meio(v.pl, perto.id, v.s)! * k) / novo }; }
    setNo(null); aoZoom(novo);
  };
  const mudar = useRef(muda); mudar.current = muda;
  useEffect(() => {
    const el = rola.current; if (!el) return;
    const roda = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); e.stopPropagation(); mudar.current(kAgora.current * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), e.clientY - el.getBoundingClientRect().top); };
    // Só quando a pessoa está aqui: com o foco numa janela ou na conversa, o atalho é de lá.
    const tecla = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (!(e.ctrlKey || e.metaKey) || e.altKey || (t !== document.body && !t.closest?.('.pd'))) return; const n = e.key === '0' ? null : e.key === '-' ? kAgora.current - 0.1 : e.key === '=' || e.key === '+' ? kAgora.current + 0.1 : undefined; if (n === undefined) return; e.preventDefault(); e.stopImmediatePropagation(); mudar.current(n); };
    el.addEventListener('wheel', roda, { passive: false }); window.addEventListener('keydown', tecla, true);
    return () => { el.removeEventListener('wheel', roda); window.removeEventListener('keydown', tecla, true); };
  }, []);
  // Arrastar o fundo leva o mapa junto, como nas pastas. Só quando há mapa fora da vista.
  const mao = useRef<{ x: number; y: number; l: number; t: number; anda: boolean } | null>(null), arrastou = useRef(false);
  const pegou = (e: React.PointerEvent) => { const el = rola.current!; arrastou.current = false; if (e.button || (e.target as HTMLElement).closest('.pd-l') || (el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)) return; mao.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, anda: false }; };
  const largou = () => { arrastou.current = !!mao.current?.anda; mao.current = null; delete rola.current?.dataset.arrasta; };
  const passou = (e: React.PointerEvent) => {
    const a = mao.current, el = rola.current!;
    if (a) { const dx = e.clientX - a.x, dy = e.clientY - a.y; if (!a.anda && Math.hypot(dx, dy) < 4) return; if (!a.anda) { a.anda = true; el.setPointerCapture(e.pointerId); el.dataset.arrasta = ''; setNo(null); } el.scrollLeft = a.l - dx; el.scrollTop = a.t - dy; return; }
    const n = noEm(e); if (n?.r !== no?.r) setNo(n);
  };

  /* ---------- tocar e andar pelo teclado ---------- */
  const toca = (l: Linha) => { if (l.k === 'grupo' && pl) { const y = meio(pl, l.id, vivo.current.s); if (y !== undefined) vivo.current.ancora = { id: l.id, y }; } setQuente(null); aoTocar(l); };
  const tecla = (e: React.KeyboardEvent) => {
    const id = (document.activeElement as HTMLElement | null)?.dataset.linha; if (!pl || !id || !/^Arrow/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const p = pl.postos.get(id)!, perto = (l: string[]) => l.map((x) => ({ x, d: Math.abs(meio(pl, x, vivo.current.s)! - meio(pl, id, vivo.current.s)!) })).sort((a, b) => a.d - b.d)[0]?.x;
    const col = [...pl.postos.values()].filter((x) => x.col === p.col && x.l.k !== 'titulo').sort((a, b) => a.y - b.y), i = col.indexOf(p);
    const vaiPara = e.key === 'ArrowDown' ? col[i + 1]?.l.id : e.key === 'ArrowUp' ? col[i - 1]?.l.id : e.key === 'ArrowRight' ? perto(pl.rotas.filter((r) => r.t.de === id).map((r) => r.t.para)) : perto(pl.rotas.filter((r) => r.t.para === id).map((r) => r.t.de));
    if (!vaiPara) return;
    vivo.current.s = rolagemPara(pl, [vaiPara], vivo.current.s); if (rola.current) rola.current.scrollTop = vivo.current.s * pl.rola * k;
    aoLado([vaiPara]); pintar.current(); els.current.get(vaiPara)?.focus({ preventScroll: true });
  };

  const linhas = pl ? [...pl.postos.values()] : [];
  const tela = (
    <div className={`pd-mapa${acesas || passo ? ' tem-luz' : ''}${foco ? ' em-foco' : ''}`} ref={rola} onScroll={rolou} onKeyDown={tecla} onPointerDown={pegou} onPointerMove={passou} onPointerUp={largou} onPointerCancel={largou} onPointerLeave={() => { setQuente(null); setNo(null); }} style={no ? { cursor: 'pointer' } : undefined}
      onClick={(e) => { if (arrastou.current || (e.target as HTMLElement).closest('.pd-l')) return; const n = noEm(e); if (n) aoTocarNo?.(n.r.t); else aoVoltar?.(); }}>
      {pl && <div className="pd-rolo" style={{ height: (pl.alt + pl.rola) * k, width: pl.larg * k }}>
        <div className="pd-cena" style={{ height: pl.alt * k }}>
          <div className="pd-folha" style={{ width: pl.larg, height: pl.alt, ...(k === 1 ? {} : { transform: `scale(${k})` }) }}>
            {pl.topo > pl.cima && <span className="pd-direto" style={{ top: pl.cima + 3, left: pl.colunas[1].x + pl.colunas[1].w / 2 }}>direto, sem passar pelo servidor</span>}
            {pl.colunas.map((c, i) => <i key={i} className={`pd-faixa${pl.topo ? '' : ' rente'}`} style={{ left: c.x, width: c.w, top: pl.topo, height: Math.min(pl.alt - pl.topo, c.alt) }} />)}
            <svg className="pd-fios" width={pl.larg} height={pl.alt} aria-hidden="true">
              {([[base, 'pd-base'], [novo, 'pd-novo'], [velho, 'pd-velho'], [luz, 'pd-luz']] as const).map(([r, c]) => <g key={c} ref={r} className={c}>{PAPEIS.map((p) => <path key={p} className={p} />)}</g>)}
              <path ref={vai} className="pd-vai" /><circle ref={chega} className="pd-chega" r="4.5" />
            </svg>
            <div className="pd-linhas" style={{ top: pl.topo, height: pl.alt - pl.topo }}>
              {linhas.map((p) => <LinhaDoMapa key={p.l.id} l={p.l} estilo={{ left: pl.colunas[p.col].x, width: pl.colunas[p.col].w, height: p.h }} duas={p.nome} seco={p.seco} estado={linhasAcesas ? (linhasAcesas.has(p.l.id) ? 'aceso' : p.l.k === 'titulo' ? '' : 'apagado') : ''} foco={foco?.id === p.l.id} marca={marcaDaPeca?.(p.l.id)} quem={naLinha(p.l, quem)}
                guarda={(el) => { if (el) els.current.set(p.l.id, el); else els.current.delete(p.l.id); }} aoTocar={toca} aoPassar={setQuente} />)}
            </div>
            {no && <DicaDoNo ix={ix} t={no.r.t} x={no.x} y={no.y} larg={pl.larg} alt={pl.alt} nome={(id) => pl.postos.get(id)?.l.nome ?? ''} verbo={verbo} />}
          </div>
        </div>
      </div>}
    </div>
  );
  return (
    <div className="pd-mapa-w">
      {tela}
      <div className="float row cv-float zoom-bar tt-zoom">
        <button type="button" className="btn g i" aria-label="Diminuir" title="Diminuir (Ctrl −)" disabled={k <= ZOOM[0]} onClick={() => muda(k - 0.1)}><Icon name="minus" /></button>
        <span className="mono">{Math.round(k * 100)}%</span>
        <button type="button" className="btn g i" aria-label="Aumentar" title="Aumentar (Ctrl +)" disabled={k >= ZOOM[1]} onClick={() => muda(k + 0.1)}><Icon name="plus" /></button>
        <button type="button" className="btn g i" aria-label="Voltar ao tamanho da tela" title="Voltar ao tamanho da tela (Ctrl 0)" onClick={() => muda(null)}><Icon name="fit" /></button>
      </div>
    </div>
  );
}

/** O que este nó liga, em uma linha, e onde está a prova. */
function DicaDoNo({ ix, t, x, y, larg, alt, nome, verbo }: { ix: Indice; t: Traco; x: number; y: number; larg: number; alt: number; nome: (id: string) => string; verbo: (t: Traco) => string }) {
  const f = t.fios[0], um = t.fios.length === 1, p = f.provas[0], direita = x > larg * 0.55, de = um ? ix.peca.get(f.de)?.nome : nome(t.de), para = um ? ix.peca.get(f.para)?.nome : nome(t.para);
  return <div className="pd-dica" style={{ top: y > alt - 60 ? y - 54 : y + 12, ...(direita ? { right: larg - x - 6 } : { left: x - 6 }) }}><p><b>{de}</b> {verbo(t)} <b>{para}</b></p><small>{um ? (p ? `${p.arquivo.split('/').pop()}:${p.linha}` : '') : `${t.fios.length} ligações`}</small></div>;
}

/** O nome vai para duas linhas antes de ser cortado (planta.ts). O fim do endereço diz mais que o começo: o corte, se houver, é no meio. */
function Nome({ nome, duas }: { nome: string; duas?: [string, string] }) {
  if (duas) return <span className="pd-nome duas">{duas.map((t, k) => <span key={k}>{t}</span>)}</span>;
  const i = nome.lastIndexOf('/');
  return i > 0 ? <span className="pd-nome"><span>{nome.slice(0, i)}</span><b>{nome.slice(i)}</b></span> : <span className="pd-nome"><span>{nome}</span></span>;
}
const DIZ: Record<Marca, string> = { entrou: 'Entrou', saiu: 'Saiu', mudou: 'Mudou', conferir: 'Conferir' };
function LinhaDoMapa({ l, estilo, duas, seco, estado, foco, marca, quem, guarda, aoTocar, aoPassar }: { l: Linha; estilo: React.CSSProperties; duas?: [string, string]; seco?: boolean; estado: string; foco: boolean; marca?: Marca; quem: NaPeca[]; guarda: (el: HTMLElement | null) => void; aoTocar: (l: Linha) => void; aoPassar: (id: string | null) => void }) {
  if (l.k === 'titulo') return <div className="pd-tit" ref={guarda} style={estilo}><span>{l.nome}</span>{!!l.n && <em>{l.n}</em>}</div>;
  const r = l.peca ? rotulo(l.peca) : { nome: l.nome, mono: l.k === 'grupo', metodo: undefined }, p = l.peca;
  const dica = p ? `${TIPO[p.tipo][0].charAt(0).toUpperCase()}${TIPO[p.tipo][0].slice(1)}: ${p.nome}${p.rota && p.tipo === 'tela' && !p.suposta ? ` ${p.rota}` : ''}${p.arquivo ? `\n${p.arquivo}:${p.linha ?? 1}` : ''}${p.guarda ? `\nConfere ${p.guarda.jeito === 'login' ? 'o login' : 'uma chave secreta'}` : ''}` : l.k === 'grupo' ? `${l.n} em ${l.nome}` : l.nome;
  return (
    <button type="button" className={`pd-l ${l.k}${r.mono ? ' pd-mono' : ''}${l.dentro ? ' dentro' : ''}${estado ? ` ${estado}` : ''}${foco ? ' alvo' : ''}${marca ? ` m-${marca}` : ''}`} data-linha={l.id} ref={guarda} style={estilo} title={dica} aria-expanded={l.k === 'grupo' ? !!l.aberto : undefined}
      onPointerEnter={() => aoPassar(l.id)} onFocus={(e) => { if (e.target.matches(':focus-visible')) aoPassar(l.id); }} onBlur={() => aoPassar(null)} onClick={(e) => { e.stopPropagation(); aoTocar(l); }}>
      {l.k === 'grupo' && <Icon name={l.aberto ? 'chev-d' : 'chev-r'} size={11} />}
      {r.metodo && <i className={`pd-met${/^(?:GET|LÊ|CANAL|TODOS)$/.test(r.metodo) ? '' : ' forte'}`}>{r.metodo}</i>}
      <span className="pd-txt"><Nome nome={r.nome} duas={duas} />{l.nota && !seco && <small className={/:\d+$/.test(l.nota) ? 'pd-mono' : ''}>{l.nota}</small>}</span>
      {p?.guarda && <Icon name="lock" size={10} className="pd-trava" />}
      {l.k === 'grupo' && <em>{l.n}</em>}
      {marca && <u>{DIZ[marca]}</u>}
      {quem.length > 0 && <span className="pd-quem" title={quem.map((q) => `${q.vivo ? 'Editando agora' : 'Mexeu aqui'}: ${q.titulo}`).join('\n')}>{quem.slice(0, LOGOS).map((q) => <i key={q.id} className={q.vivo ? 'vivo' : ''}><MotorLogo a={q.agente} size={13} /></i>)}{quem.length > LOGOS && <em>+{quem.length - LOGOS}</em>}</span>}
    </button>
  );
}
