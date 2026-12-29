/**
 * Menu "Criar aqui" (refeito na 0.41): tudo o que dá para criar, com o retrato de cada card.
 *
 * À esquerda, os grupos; à direita, uma lista só, com um título marcado em cada grupo. A busca entende palavra do dia a
 * dia. Enquanto a pessoa escolhe, o contorno do card aparece no quadro, no tamanho e no lugar em que ele vai nascer
 * (FantasmaCriar). Clicar cria ali; arrastar leva para outro lugar. Os dados e as contas estão em src/data/criar.ts.
 */
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ViewportPortal, useReactFlow, useViewport } from '@xyflow/react';
import { motion } from 'motion/react';
import { create } from 'zustand';
import { useChatUI } from '../../components/ChatDock';
import type { IconName } from '../../components/icons';
import { MiniCard } from '../../components/MiniCard';
import { SeloPlano } from '../../components/plano';
import { LogoDev } from '../../components/LogoDev';
import { marcaPadrao } from '../../config';
import { useTemAcesso } from '../../data/planos';
import { Titulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import { useQuieto } from '../../components/useQuieto';
import { GRUPOS, NA_LINHA, QUICK, buscarCriar, combina, grupoDe, lugarDoMenu, vizinho, type Caixa, type GrupoCriar, type OrigemCriar, type QuickKind } from '../../data/criar';
import type { Recurso } from '../../data/planos';
import type { ColorName } from '../../data/types';
import '../../styles/menu-criar.css';

/** O que está apontado no menu e, no arraste, onde está a mão. Fora do React Flow, para o quadro não redesenhar a cada item. */
export const useFantasma = create<{ k: QuickKind | null; mao: { x: number; y: number } | null }>(() => ({ k: null, mao: null }));

const GUARDA = 'trama.criar.recentes';
const lerRecentes = (): QuickKind[] => { try { const l: unknown = JSON.parse(localStorage.getItem(GUARDA) || '[]'); return Array.isArray(l) ? l.filter((k): k is QuickKind => typeof k === 'string' && k in QUICK) : []; } catch { return []; } };
const guardarRecente = (k: QuickKind) => { try { localStorage.setItem(GUARDA, JSON.stringify([k, ...lerRecentes().filter((r) => r !== k)].slice(0, 6))); } catch { /* sem armazenamento */ } };

type Secao = { id: string; nome: string; diz: string; icone: IconName; cor: ColorName | 'acento'; pago?: Recurso; itens: QuickKind[] };
const tinta = (c: ColorName | 'acento') => ({ '--g': c === 'acento' ? 'var(--accent)' : `var(--c-${c}-ln)`, '--gb': c === 'acento' ? 'var(--accent-bg)' : `var(--c-${c}-bg)` }) as CSSProperties;
const daLista = (g: GrupoCriar, itens: QuickKind[]): Secao => { const x = grupoDe(g); return { ...x, id: x.nome, itens }; };
/** Tamanho do menu numa área: encolhe em janela pequena. O topo do espaço e a barra de ferramentas ficam livres quando há altura. */
export const tamDoMenu = (area: { w: number; h: number }) => ({ w: Math.min(684, area.w - 16), h: Math.min(560, area.h - 16) });
export const FORA = { topo: 56, pe: 72 };

const Item = memo(function Item({ id, k, viva, aoApontar, aoPegar, aoClicar }: { id: string; k: QuickKind; viva: boolean; aoApontar: (id: string) => void; aoPegar: (e: React.PointerEvent, id: string, k: QuickKind) => void; aoClicar: (k: QuickKind) => void }) {
  const q = QUICK[k];
  return (
    <button type="button" id={id} role="option" aria-selected={viva} aria-label={`${q.label}. ${q.diz}`} tabIndex={-1} data-k={k} className={`qm-i fi-toca${viva ? ' viva' : ''}`}
      onPointerMove={() => { if (!viva) aoApontar(id); }} onPointerDown={(e) => aoPegar(e, id, k)} onClick={() => aoClicar(k)}>
      <span className="qm-r"><MiniCard k={k} />{q.key && <span className="kbd">{q.key}</span>}</span>
      <span className="qm-n">{q.label}</span>
    </button>
  );
});

/** Troca entre as duas janelas de criar: Peças (um card por vez, este menu) e Modelos (vários cards já ligados, Modelos.tsx). */
export function TrocaCriar({ aqui, aoTrocar }: { aqui: 'pecas' | 'modelos'; aoTrocar: () => void }) {
  return (
    <div className="seg mcr-troca" role="group" aria-label="O que criar" onMouseDown={(e) => e.preventDefault()}>
      <button type="button" className={aqui === 'pecas' ? 'on' : ''} aria-pressed={aqui === 'pecas'} title="Um card por vez" onClick={aqui === 'pecas' ? undefined : aoTrocar}>Peças</button>
      <button type="button" className={aqui === 'modelos' ? 'on' : ''} aria-pressed={aqui === 'modelos'} title="Vários cards já ligados" onClick={aqui === 'modelos' ? undefined : aoTrocar}>Modelos</button>
    </div>
  );
}

type Props = {
  /** Onde o card nasce, na área do quadro: o menu abre ao lado. */ nasce: Caixa;
  /** De onde a linha saiu, quando o card nasce ligado. */ origem?: OrigemCriar & { nome: string };
  /** Grupo que vem primeiro (num quadro de código, o Dev). */ primeiro?: GrupoCriar;
  aoCriar: (k: QuickKind) => void; /** Soltou o item arrastado em (x, y) da tela. */ aoSoltar: (k: QuickKind, x: number, y: number) => void; aoFechar: () => void;
  /** Troca para os modelos prontos (some quando o card nasce ligado: modelo não nasce ligado). */ aoModelos?: () => void;
};
export function MenuCriar({ nasce, origem, primeiro, aoCriar, aoSoltar, aoFechar, aoModelos }: Props) {
  const quieto = useQuieto(), temDev = useTemAcesso('dev'), painel = useRef<HTMLDivElement>(null), lista = useRef<HTMLDivElement>(null), busca = useRef<HTMLInputElement>(null), trilhoEl = useRef<HTMLElement>(null);
  const [q, setQ] = useState(''), [apontado, setApontado] = useState<string | null>(null), [atual, setAtual] = useState(''), [arrasta, setArrasta] = useState(false);
  const [recentes] = useState(() => lerRecentes().slice(0, NA_LINHA)), termo = q.trim();

  /* ---------- lugar: ao lado de onde o card nasce, sempre inteiro na área do quadro ---------- */
  const [lugar, setLugar] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const por = () => {
      const pai = painel.current?.offsetParent as HTMLElement | null, area = { w: pai?.clientWidth ?? innerWidth, h: pai?.clientHeight ?? innerHeight };
      const tam = tamDoMenu(area);
      setLugar({ ...lugarDoMenu(nasce, tam, area, 16, FORA), ...tam });
    };
    por(); window.addEventListener('resize', por);
    return () => window.removeEventListener('resize', por);
  }, [nasce]);
  // O foco só pega depois que o menu fica visível (ele nasce escondido para medir a área).
  const pronto = !!lugar;
  useLayoutEffect(() => { if (pronto) busca.current?.focus({ preventScroll: true }); }, [pronto]);

  /* ---------- o que aparece ---------- */
  const tipo = origem?.tipo, sub = origem?.sub, passo = origem?.passo, ligado = !!origem;
  const secoes = useMemo<Secao[]>(() => {
    if (termo) {
      const por = new Map<GrupoCriar, QuickKind[]>();
      for (const k of buscarCriar(termo)) { const g = QUICK[k].group; por.set(g, [...(por.get(g) ?? []), k]); }
      return [...por].map(([g, itens]) => daLista(g, itens)); // o grupo do melhor resultado vem primeiro
    }
    const l: Secao[] = [], todos = Object.keys(QUICK) as QuickKind[];
    if (ligado) l.push({ id: 'continua', nome: 'Continua daqui', diz: 'o que costuma vir depois', icone: 'conn', cor: 'acento', itens: combina({ tipo, sub, passo }) });
    if (recentes.length) l.push({ id: 'recentes', nome: 'Recentes', diz: 'o que você criou por último', icone: 'history', cor: 'cinza', itens: recentes });
    const ordem = primeiro && !ligado ? [grupoDe(primeiro), ...GRUPOS.filter((g) => g.nome !== primeiro)] : GRUPOS;
    return [...l, ...ordem.map((g) => daLista(g.nome, todos.filter((k) => QUICK[k].group === g.nome)))];
  }, [termo, ligado, tipo, sub, passo, recentes, primeiro]);
  const itens = useMemo(() => secoes.flatMap((s) => s.itens.map((k) => ({ id: `mcr-${s.id.replace(/\W/g, '')}-${k}`, k, s: s.id }))), [secoes]);
  const vivo = itens.find((i) => i.id === apontado) ?? itens[0], grupoAtual = secoes.some((s) => s.id === atual) ? atual : secoes[0]?.id;

  useEffect(() => { useFantasma.setState({ k: vivo?.k ?? null }); }, [vivo?.k]);
  useEffect(() => () => useFantasma.setState({ k: null, mao: null }), []);
  useEffect(() => { lista.current?.scrollTo({ top: 0 }); }, [termo]);

  const criar = useCallback((k: QuickKind) => { guardarRecente(k); aoCriar(k); }, [aoCriar]);

  /* ---------- trilho dos grupos: segue a rolagem, e o toque leva até o grupo ---------- */
  const travado = useRef(0);
  const secaoEl = (id: string) => [...(lista.current?.children ?? [])].find((e) => (e as HTMLElement).dataset.g === id) as HTMLElement | undefined;
  const rolou = () => {
    const el = lista.current; if (!el || performance.now() < travado.current) return;
    const fim = el.scrollTop + el.clientHeight >= el.scrollHeight - 2, l = [...el.children] as HTMLElement[];
    const s = fim ? l[l.length - 1] : l.filter((x) => x.offsetTop <= el.scrollTop + 40).pop() ?? l[0];
    if (s?.dataset.g) setAtual(s.dataset.g);
  };
  const irAoGrupo = (id: string) => {
    const el = secaoEl(id), s = secoes.find((x) => x.id === id); if (!el || !s) return;
    travado.current = performance.now() + (quieto ? 80 : 650); setAtual(id); setApontado(itens.find((i) => i.s === id)?.id ?? null);
    const l = lista.current!, falta = el.offsetTop - l.scrollTop;
    if (Math.abs(falta) > 700) l.scrollTop = el.offsetTop - Math.sign(falta) * 420; // grupo distante: chega perto de uma vez e desliza só o fim
    l.scrollTo({ top: el.offsetTop, behavior: quieto ? 'auto' : 'smooth' });
  };

  /* ---------- teclado: o foco fica na busca, as setas andam na grade ---------- */
  const andou = useRef(false);
  const levar = (i: number) => {
    const it = itens[i]; if (!it) return;
    andou.current = true; travado.current = performance.now() + 120; setApontado(it.id); setAtual(it.s);
    document.getElementById(it.id)?.scrollIntoView({ block: 'nearest' });
  };
  const tecla = (e: React.KeyboardEvent<HTMLElement>) => {
    e.stopPropagation(); // nenhuma tecla do menu é atalho do quadro
    const i = vivo ? itens.indexOf(vivo) : -1, lado = !q || andou.current;
    const para = e.key === 'ArrowDown' ? 'baixo' : e.key === 'ArrowUp' ? 'cima' : lado && e.key === 'ArrowRight' ? 'direita' : lado && e.key === 'ArrowLeft' ? 'esquerda' : null;
    if (e.key === 'Escape') { e.preventDefault(); aoFechar(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (vivo) criar(vivo.k); else pedir(); }
    else if (e.key === 'Tab') e.preventDefault(); // o foco não sai do menu aberto
    else if (para && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      levar(vizinho(itens.map((x) => { const el = document.getElementById(x.id); return el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : { x: 0, y: 0, w: 0, h: 0 }; }), i, para));
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault(); const s = secoes.findIndex((x) => x.id === (vivo?.s ?? grupoAtual)) + (e.key === 'PageDown' ? 1 : -1), alvo = secoes[Math.max(0, Math.min(secoes.length - 1, s))];
      if (alvo) { andou.current = true; irAoGrupo(alvo.id); }
    }
  };
  const pedir = () => { if (!termo) return; aoFechar(); useChatUI.getState().ask(`Crie no quadro: ${termo}`, false, undefined, termo); };

  /* ---------- arrastar para escolher o lugar ---------- */
  const pegou = useRef<(() => void) | null>(null), arrastou = useRef(false);
  useEffect(() => () => pegou.current?.(), []);
  const pegar = useCallback((e: React.PointerEvent, id: string, k: QuickKind) => {
    arrastou.current = false;
    if (e.button !== 0 || e.pointerType === 'touch') return; // no toque, arrastar rola a lista
    e.preventDefault(); setApontado(id); // sem isso, o botão rouba o foco da busca
    const x0 = e.clientX, y0 = e.clientY;
    const move = (m: PointerEvent) => {
      if (!arrastou.current && Math.hypot(m.clientX - x0, m.clientY - y0) < 7) return;
      if (!arrastou.current) { arrastou.current = true; setArrasta(true); }
      useFantasma.setState({ k, mao: { x: m.clientX, y: m.clientY } });
    };
    const larga = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', solta); window.removeEventListener('pointercancel', cancela); window.removeEventListener('keydown', esc, true); pegou.current = null; };
    const cancela = () => { larga(); setArrasta(false); useFantasma.setState({ mao: null }); };
    const solta = (m: PointerEvent) => { larga(); if (!arrastou.current) return; setArrasta(false); guardarRecente(k); aoSoltar(k, m.clientX, m.clientY); };
    const esc = (t: KeyboardEvent) => { if (t.key !== 'Escape' || !arrastou.current) return; t.stopPropagation(); t.preventDefault(); cancela(); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', solta); window.addEventListener('pointercancel', cancela); window.addEventListener('keydown', esc, true); pegou.current = larga;
  }, [aoSoltar]);
  const clicar = useCallback((k: QuickKind) => { if (arrastou.current) { arrastou.current = false; return; } criar(k); }, [criar]);

  const trilho = termo ? GRUPOS.map((g) => ({ ...g, id: g.nome as string, n: secoes.find((s) => s.id === g.nome)?.itens.length ?? 0 })) : secoes.map((s) => ({ ...s, n: s.itens.length }));
  const nesse = Math.max(0, trilho.findIndex((g) => g.id === grupoAtual));
  useEffect(() => { trilhoEl.current?.children[nesse]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [nesse]); // em janela baixa ou estreita, o trilho rola junto
  return (
    <motion.div ref={painel} className="float qmenu mcr" role="dialog" aria-label={origem ? `Criar ligado a ${origem.nome}` : 'Criar aqui'} data-arrasta={arrasta || undefined}
      style={{ left: lugar?.x ?? 0, top: lugar?.y ?? 0, width: lugar?.w, height: lugar?.h, visibility: lugar ? 'visible' : 'hidden', transformOrigin: lugar ? `${nasce.x + nasce.w / 2 - lugar.x}px ${nasce.y + nasce.h / 2 - lugar.y}px` : undefined }}
      initial={quieto ? { opacity: 0 } : { opacity: 0, scale: 0.94 }} animate={{ opacity: arrasta ? 0 : 1, scale: 1 }} transition={{ duration: quieto ? 0.01 : 0.16, ease: [0.2, 0, 0, 1] }} onKeyDown={tecla}>
      <header className="mcr-topo">
        <Titulo n={2} tom="voce" icone={origem ? 'conn' : 'plus'} title={origem?.nome} dica={origem ? 'O card novo já nasce ligado.' : aoModelos ? 'Clique para criar, ou arraste.' : 'Clique para criar. Arraste para escolher o lugar.'}>{origem ? <>Criar ligado a <em>{origem.nome}</em></> : 'Criar aqui'}</Titulo>
        {aoModelos && !origem && <TrocaCriar aqui="pecas" aoTrocar={aoModelos} />}
        <div className="mcr-busca">
          <Icon name="search" />
          <input ref={busca} className="qmenu-busca" value={q} placeholder="Buscar: nota, gráfico, zap…" aria-label="Buscar elemento para criar" spellCheck={false} autoComplete="off"
            role="combobox" aria-expanded aria-autocomplete="list" aria-controls="mcr-lista" aria-activedescendant={vivo?.id} onChange={(e) => { andou.current = false; setApontado(null); setAtual(''); setQ(e.target.value); }} />
          {q && <button type="button" className="btn g i" aria-label="Limpar busca" tabIndex={-1} onClick={() => { setQ(''); setApontado(null); busca.current?.focus(); }}><Icon name="x" /></button>}
        </div>
      </header>
      <div className="mcr-corpo">
        <nav className="mcr-trilho" aria-label="Grupos" ref={trilhoEl} style={{ '--i': nesse, '--n': trilho.length, '--alt': `${Math.min(32, Math.floor(440 / trilho.length))}px` } as CSSProperties} onMouseDown={(e) => e.preventDefault()}>
          {trilho.map((g) => (
            <button key={g.id} type="button" tabIndex={-1} className="mcr-t" style={tinta(g.cor)} aria-current={g.id === grupoAtual || undefined} disabled={!g.n} onClick={() => irAoGrupo(g.id)}>
              <span className="mcr-m"><Icon name={g.icone} /></span><span className="mcr-tn">{g.nome}</span>{termo && g.n > 0 && <i>{g.n}</i>}
            </button>
          ))}
        </nav>
        <div ref={lista} className="mcr-lista" role="listbox" id="mcr-lista" aria-label="O que criar" onScroll={rolou}>
          {secoes.map((s) => (
            <section key={s.id} data-g={s.id} role="group" aria-label={s.nome} className={s.id === 'recentes' ? 'qmenu-rec' : undefined} style={tinta(s.cor)}>
              <div className="qmenu-h"><span className="mcr-m"><Icon name={s.icone} /></span><h3>{s.nome}</h3><small>{s.diz}</small>{s.pago && <SeloPlano recurso={s.pago} />}{s.pago === 'dev' && temDev && marcaPadrao && <LogoDev altura={18} />}</div>
              <div className="mcr-grade">{s.itens.map((k) => { const id = `mcr-${s.id.replace(/\W/g, '')}-${k}`; return <Item key={k} id={id} k={k} viva={vivo?.id === id} aoApontar={setApontado} aoPegar={pegar} aoClicar={clicar} />; })}</div>
            </section>
          ))}
          {!itens.length && (
            <div className="mcr-nada">
              <Titulo tom="ia" icone="spark" dica="Descreva do seu jeito e ela monta no quadro.">Nada com “{termo}”</Titulo>
              <button type="button" className="btn p" onClick={pedir}><Icon name="spark" />Pedir para a IA do trama</button>
            </div>
          )}
        </div>
      </div>
      <footer className="mcr-pe">
        <p>{vivo && <><b>{QUICK[vivo.k].label}</b>{QUICK[vivo.k].diz}</>}</p>
        <span aria-hidden="true"><span className="kbd">Enter</span>cria<span className="kbd">Setas</span>escolhem</span>
      </footer>
    </motion.div>
  );
}

/* ---------- o contorno no quadro ---------- */
const LADO: Record<string, [number, number]> = { t: [0, -1], r: [1, 0], b: [0, 1], l: [-1, 0] }, OPOSTO: Record<string, string> = { t: 'b', b: 't', l: 'r', r: 'l' };
const ponta = (c: Caixa, h: string) => ({ x: c.x + (h === 'l' ? 0 : h === 'r' ? c.w : c.w / 2), y: c.y + (h === 't' ? 0 : h === 'b' ? c.h : c.h / 2) });
/** O canto de cima do card quando ele está na mão: o ponteiro segura pelo meio, perto do topo. */
export const naMao = (k: QuickKind, p: { x: number; y: number }) => ({ x: p.x - QUICK[k].w / 2, y: p.y - Math.min(QUICK[k].h / 2, 48) });

/** Mostra, no quadro, o tamanho e o lugar do card apontado no menu. Com origem, mostra também o fio que vai nascer. */
export function FantasmaCriar({ onde, de }: { onde: (k: QuickKind) => { x: number; y: number }; de?: { node: string; handle: string } }) {
  const { k, mao } = useFantasma(), rf = useReactFlow(), { zoom } = useViewport();
  if (!k) return null;
  const q = QUICK[k], p = mao ? naMao(k, rf.screenToFlowPosition(mao)) : onde(k), eu = { ...p, w: q.w, h: q.h };
  const n = de && rf.getInternalNode(de.node), h = de && LADO[de.handle] ? de.handle : 'r';
  let fio = '';
  if (n) {
    const o = ponta({ ...n.internals.positionAbsolute, w: n.measured?.width ?? 200, h: n.measured?.height ?? 100 }, h), f = ponta(eu, OPOSTO[h]), [dx, dy] = LADO[h], d = Math.max(30, Math.hypot(f.x - o.x, f.y - o.y) * 0.4);
    fio = `M${o.x} ${o.y}C${o.x + dx * d} ${o.y + dy * d} ${f.x - dx * d} ${f.y - dy * d} ${f.x} ${f.y}`;
  }
  const forma = q.kind === 'shape' ? String(q.extra?.shape) : q.kind === 'hub' || q.kind === 'pin' ? 'redondo' : undefined;
  return (
    <ViewportPortal>
      {fio && <svg className="mcr-fio" aria-hidden="true"><path d={fio} style={{ strokeWidth: 1.8 / zoom, strokeDasharray: `${6 / zoom} ${5 / zoom}` }} /></svg>}
      <div className="mcr-fantasma" aria-hidden="true" data-k={k} data-forma={forma} data-mao={mao ? '' : undefined} style={{ width: q.w, height: q.h, transform: `translate(${p.x}px, ${p.y}px)`, '--z': 1 / zoom } as CSSProperties}><i>{q.label}</i></div>
    </ViewportPortal>
  );
}
