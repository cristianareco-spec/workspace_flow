/**
 * Jornada no quadro (0.48). O desenho vem pronto do motor (data/jornadaDesenho.ts): aqui ele só é copiado para a tela, e
 * por cima ficam os alvos de clicar, puxar e arrastar.
 *
 * - Um clique numa parte escolhe a parte; um clique no fundo escolhe o card inteiro, que arrasta como qualquer outro.
 * - Com uma parte escolhida, as setas, Enter, Tab, Delete e Esc são dela. O resto do teclado continua sendo do quadro.
 * - Arrastar mostra a prévia: a jornada se refaz ao vivo e só é gravada ao soltar, com um ponto de Desfazer.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNodesStore, useReactFlow, useViewportStore } from '@xyflow/react';
import '../../styles/jornada.css';
import { canEdit, useMyRole } from '../../data/account';
import { acrescentarFase, acrescentarPapel, acrescentarPasso, editar, ligar, moverPasso, reordenar, TETO, tirar, type JornadaData, type Passo } from '../../data/jornada';
import { celulaEm, desenhoSvg, type Desenho } from '../../data/jornadaDesenho';
import { notify } from '../../components/Notice';
import { useCanvasActions, useCanvasUI } from './context';
import { BarraDaPeca, Escritor } from './JornadaPeca';
import { caixaDe, cheio, CORES_VAR, desenhoDe, escalaDe, escolher, escrever, existe, lerCard, mesmaPeca, naPeca, nomeDa, parteEm, retDe, retTitulo, sair, useJornada, useJornadaUI, type AcaoDaPeca, type Peca, type Ret, type TipoPeca } from './jornadaEstado';
import { Ports, Resizer, styleOf, useBorn, type P } from './nodes';

const FONTE = 'var(--font)';
/** O desenho inteiro, igual ao que sai no PDF e na imagem. O texto já vem escapado pelo motor. */
const Desenhado = memo(function Desenhado({ z, w, h, nome }: { z: Desenho; w: number; h: number; nome: string }) {
  const svg = useMemo(() => desenhoSvg(z, CORES_VAR, FONTE, true).replace(/^<svg /, '<svg preserveAspectRatio="xMinYMin meet" aria-hidden="true" '), [z]);
  return <div className="jn-desenho" role="img" aria-label={nome} style={{ width: w, height: h }} dangerouslySetInnerHTML={{ __html: svg }} />;
});

const alvo = (p: Peca) => `${p.tipo}:${p.id}`;
/** Um passo copiado ou recortado aqui dentro. O texto dele vai para a área de transferência; colar numa jornada devolve o passo inteiro. */
let copiado: { texto: string; passo: Omit<Passo, 'id' | 'fase' | 'papel' | 'col' | 'lin'> } | null = null;
/**
 * Os alvos: um retângulo invisível por parte e uma linha grossa por ligação. Com o card solto, arrastar leva o card; com ele escolhido,
 * o passo já se arrasta sozinho; dentro dele, a fase e o papel também.
 */
const Alvos = memo(function Alvos({ z, dentro, pega }: { z: Desenho; dentro: boolean; pega: boolean }) {
  const cl = dentro ? 'jn-alvo nodrag nopan' : 'jn-alvo', t = retTitulo(z);
  const rets = (tipo: TipoPeca) => z.caixas.filter((c) => c.tipo === tipo).map((c) => <rect key={c.id} data-peca={`${tipo}:${c.de}`} className={`${tipo === 'passo' && pega ? 'jn-alvo nodrag nopan' : cl} de-${tipo}`} x={c.x} y={c.y} width={c.w} height={c.h} rx={Math.min(c.r, c.h / 2)}>{tipo === 'passo' && !pega && <title>Clique no passo para mexer nele</title>}</rect>);
  return (
    <g>
      {t && <rect data-peca="titulo:titulo" className={cl} x={t.x} y={t.y} width={t.w} height={t.h} rx={4} />}
      {rets('fase')}{rets('papel')}{rets('certoNome')}{rets('certo')}
      {z.fios.map((f) => <polyline key={f.id} data-peca={`liga:${f.id}`} className={`${cl} de-liga`} points={f.pontos.map((p) => p.join(',')).join(' ')} />)}
      {rets('passo')}
      {z.caixas.filter((c) => c.tipo === 'rotulo').map((c) => <rect key={c.id} data-peca={`liga:${c.de}`} className={cl} x={c.x} y={c.y} width={c.w} height={c.h} rx={4} />)}
    </g>
  );
});

type Lado = 'r' | 'l' | 't' | 'b';
const LADOS: Lado[] = ['r', 'b', 'l', 't'], meioDo = (r: Ret, l: Lado): [number, number] => [l === 'r' ? r.x + r.w : l === 'l' ? r.x : r.x + r.w / 2, l === 'b' ? r.y + r.h : l === 't' ? r.y : r.y + r.h / 2];
/** O que a mão está fazendo: mover uma parte, puxar uma ligação de um passo ou trocar a ponta de uma ligação. */
type Gesto = { faz: 'mover' | 'puxar' | 'ponta'; peca: Peca; ponta?: 'de' | 'para'; de?: [number, number]; pega: [number, number]; mao: [number, number]; andou: boolean; chave: string; alvo?: string | null; nova?: JornadaData | null };

export const JornadaNode = memo(function JornadaNode({ id, data, selected, dragging, positionAbsoluteX, positionAbsoluteY }: P<Record<string, unknown>>) {
  const born = useBorn(id), rf = useReactFlow(), { presenting } = useCanvasActions(), leitor = !canEdit(useMyRole());
  const d = useMemo(() => lerCard(data), [data]), z = desenhoDe(d);
  const previa = useJornadaUI((s) => (s.previa?.id === id ? s.previa.dados : null)), dentro = useJornadaUI((s) => s.dentro === id), peca = useJornadaUI((s) => (s.dentro === id ? s.peca : null));
  const escrita = useJornadaUI((s) => (s.dentro === id ? s.escrita : null)), noTexto = useJornadaUI((s) => s.texto?.id === id);
  const vista = previa ?? d, zv = desenhoDe(vista), mexe = !leitor && !presenting && !data.locked;
  const so = useNodesStore((s) => { let n = 0; if (!selected) return false; for (const x of s.nodes) if (x.selected && ++n > 1) return false; return true; });
  // o tamanho gravado no card, e não o medido, que chega um quadro depois
  const tam = useNodesStore((s) => { const u = s.nodeLookup.get(id)?.internals.userNode; return `${u?.width ?? ''}|${u?.height ?? ''}`; }), [cw, ch] = tam.split('|').map((v) => Number(v) || undefined);
  const zoom = useViewportStore((s) => (selected ? s.transform[2] : 1));
  // quanto o card passou da borda esquerda da tela: o + dos papéis fica do lado de dentro
  const passou = useViewportStore((s) => (selected ? Math.min(56, Math.max(0, Math.round(32 - (positionAbsoluteX * s.transform[2] + s.transform[0])))) : 0));

  /* ---------- tamanho do card: sempre o do desenho, vezes a escala que a pessoa deu ---------- */
  const escala = useRef(0), prop = cw && ch ? Math.abs(cw / z.w - ch / z.h) * Math.max(z.w, z.h) : 0;
  if (!escala.current || prop <= 1.5) escala.current = escalaDe(cw, ch, z);
  const k = escala.current;
  useEffect(() => {
    // quem mudou o dado foi a IA, um Desfazer ou outro computador: o card acompanha o desenho
    if (prop > 1.5 || !cw || !ch) rf.updateNode(id, { width: z.w * k, height: z.h * k });
  }, [prop, cw, ch, z, k, id, rf]);

  const { gravar } = useJornada(id);
  const [gesto, setGesto] = useState<Gesto | null>(null), g = useRef<Gesto | null>(null), clicou = useRef(true);
  const por = (v: Gesto | null) => { g.current = v; setGesto(v); };
  const pt = useCallback((x: number, y: number): [number, number] => { const f = rf.screenToFlowPosition({ x, y }, { snapToGrid: false }); return [(f.x - positionAbsoluteX) / k, (f.y - positionAbsoluteY) / k]; }, [rf, positionAbsoluteX, positionAbsoluteY, k]);
  const vivo = useRef({ d, z, pt, gravar, peca, k, escrita }); vivo.current = { d, z, pt, gravar, peca, k, escrita };

  /* ---------- entrar e sair ---------- */
  const editando = useCanvasUI((s) => s.editing === id), setEditing = useCanvasUI((s) => s.setEditing);
  useEffect(() => { // Enter ou "Editar conteúdo" no card
    if (!editando) return; setEditing(null); if (!mexe) return;
    const p = vivo.current.d.passos[0]; if (p) escolher(id, { tipo: 'passo', id: p.id }); else escrever(id, { peca: { tipo: 'titulo', id: 'titulo' } });
  }, [editando, setEditing, id, mexe]);
  const foi = useRef(false); // o clique escolhe a parte antes de o quadro marcar o card: só sai quando a marca existiu e acabou
  useEffect(() => { if (!dentro) foi.current = false; else if (!mexe || (foi.current && !so)) sair(); else if (so) foi.current = true; }, [dentro, so, mexe]);
  const viu = useRef(''); // a parte nova é escolhida um instante antes de o dado dela chegar: só solta a que existia e sumiu
  useEffect(() => { if (!dentro || !peca || escrita) return; const q = alvo(peca); if (existe(d, peca)) viu.current = q; else if (viu.current === q) escolher(id, null); }, [dentro, peca, escrita, d, id]);
  useEffect(() => () => { if (useJornadaUI.getState().dentro === id) sair(); }, [id]);

  /* ---------- arrastar ---------- */
  /** Onde o passo cai: a casa debaixo do ponteiro, ou uma coluna nova quando ele passa da última da fase. */
  const casa = (x: number, y: number) => {
    const c = celulaEm(vivo.current.z, x, y), cols = vivo.current.z.colunas.filter((q) => q.fase === c.fase), u = cols[cols.length - 1];
    return u && x > u.x + u.w + 4 && c.col === u.col ? { ...c, col: Math.min(TETO.lugar, u.col + 1) } : c;
  };
  const passoEm = (x: number, y: number) => vivo.current.z.caixas.find((c) => c.tipo === 'passo' && x >= c.x - 4 && x <= c.x + c.w + 4 && y >= c.y - 4 && y <= c.y + c.h + 4)?.de;
  const calcular = (v: Gesto, x: number, y: number): Pick<Gesto, 'chave' | 'alvo' | 'nova'> => {
    const { d: D, z: Z } = vivo.current;
    if (v.faz === 'mover') {
      if (v.peca.tipo === 'passo') {
        const c = casa(x, y), l = Z.lugares[v.peca.id], chave = `${c.fase}|${c.papel}|${c.col}|${c.lin}`; if (chave === v.chave) return v;
        return { chave, nova: l.fase === c.fase && l.papel === c.papel && l.col === c.col && l.lin === c.lin ? null : moverPasso(D, v.peca.id, c) };
      }
      const fase = v.peca.tipo === 'fase', l = Z.caixas.filter((c) => c.tipo === v.peca.tipo), i = l.reduce((m, c, j) => ((fase ? x > c.x : y > c.y) ? j : m), 0), lista = fase ? 'fases' as const : 'papeis' as const;
      return { chave: String(i), nova: D[lista][i].id === v.peca.id ? null : reordenar(D, lista, v.peca.id, i) };
    }
    const q = passoEm(x, y) ?? null; if (v.chave === String(q)) return v;
    if (v.faz === 'puxar') return { chave: String(q), alvo: q !== v.peca.id ? q : null, nova: q && q !== v.peca.id && !D.ligas.some((l) => l.de === v.peca.id && l.para === q) ? ligar(D, v.peca.id, q).dados : null };
    const l = D.ligas.find((o) => o.id === v.peca.id)!, outra = v.ponta === 'de' ? l.para : l.de, vale = q && q !== outra && q !== l[v.ponta!] && !D.ligas.some((o) => (v.ponta === 'de' ? o.de === q && o.para === outra : o.para === q && o.de === outra));
    return { chave: String(q), alvo: q !== outra ? q : null, nova: vale ? editar(D, 'ligas', l.id, { [v.ponta!]: q }) : null };
  };
  const andar = (cx: number, cy: number) => {
    const v = g.current; if (!v) return; const [x, y] = vivo.current.pt(cx, cy);
    if (!v.andou && Math.hypot(x - v.pega[0], y - v.pega[1]) * vivo.current.k * rf.getZoom() < 4) return;
    const n = { ...v, ...calcular(v, x, y), andou: true, mao: [x, y] as [number, number] };
    if (n.nova !== v.nova) useJornadaUI.setState({ previa: n.nova ? { id, dados: n.nova } : null });
    por(n);
  };
  const largar = (vale: boolean) => {
    const v = g.current; por(null); if (!v) return; const { d: D, gravar: grava } = vivo.current;
    if (!vale || !v.andou) { useJornadaUI.setState({ previa: null }); if (vale && v.faz === 'puxar') novoDepois(v.peca.id); return; }
    if (v.nova) { grava(v.nova); if (v.faz === 'puxar') { const l = v.nova.ligas.find((x) => x.de === v.peca.id && x.para === v.alvo); if (l) escolher(id, { tipo: 'liga', id: l.id }); } return; }
    useJornadaUI.setState({ previa: null });
    // soltou a ligação no vazio: nasce um passo ali, já ligado
    if (v.faz === 'puxar' && !v.alvo && v.mao[0] > 0 && v.mao[1] > 0 && v.mao[0] < vivo.current.z.w && v.mao[1] < vivo.current.z.h && !passoEm(...v.mao)) novoEm(v.mao, v.peca.id);
    else if (v.faz === 'puxar' && v.alvo) { const l = D.ligas.find((x) => x.de === v.peca.id && x.para === v.alvo); if (l) escolher(id, { tipo: 'liga', id: l.id }); }
  };
  const mao = useRef({ andar, largar }); mao.current = { andar, largar };
  const pegar = (e: React.PointerEvent, v: Pick<Gesto, 'faz' | 'peca'> & Partial<Gesto>) => {
    const p = vivo.current.pt(e.clientX, e.clientY); por({ pega: p, mao: p, andou: false, chave: '-', ...v });
    let x = e.clientX, y = e.clientY, quadro = 0, andou = false; const tela = (e.currentTarget as Element).closest('.react-flow')?.getBoundingClientRect(), pid = e.pointerId;
    // perto da borda da tela, o quadro anda junto
    const rolar = () => {
      quadro = requestAnimationFrame(rolar); if (andou) { andou = false; mao.current.andar(x, y); } if (!tela || !g.current?.andou) return; const B = 44, v1 = (a: number, i: number, f: number) => (a < i + B ? Math.min(14, (i + B - a) / 3) : a > f - B ? -Math.min(14, (a - f + B) / 3) : 0), dx = v1(x, tela.left, tela.right), dy = v1(y, tela.top, tela.bottom);
      if (dx || dy) { const vp = rf.getViewport(); void rf.setViewport({ ...vp, x: vp.x + dx, y: vp.y + dy }); mao.current.andar(x, y); }
    };
    const move = (q: PointerEvent) => { if (q.pointerId === pid) { x = q.clientX; y = q.clientY; andou = true; } }; // a prévia se refaz no máximo uma vez por quadro da tela
    const fim = (vale: boolean) => { cancelAnimationFrame(quadro); if (andou && vale) mao.current.andar(x, y); for (const [n, f] of ouve) window.removeEventListener(n, f as EventListener, true); clicou.current = !g.current?.andou; mao.current.largar(vale); };
    const ouve: [string, (q: never) => void][] = [['pointermove', move], ['pointerup', (q: PointerEvent) => { if (q.pointerId === pid) fim(true); }], ['pointercancel', () => fim(false)], ['blur', () => fim(false)],
      ['keydown', (q: KeyboardEvent) => { q.stopImmediatePropagation(); if (q.key === 'Escape') { q.preventDefault(); fim(false); } }]];
    for (const [n, f] of ouve) window.addEventListener(n, f as EventListener, true); rolar();
  };

  /* ---------- criar ---------- */
  const nova = (r: { dados: JornadaData; id: string }, tipo: TipoPeca, oque: string) => { if (!r.id) { cheio(oque); return; } escrever(id, { peca: { tipo, id: r.id }, base: r.dados }); };
  const novoDepois = (de: string) => nova(acrescentarPasso(vivo.current.d, {}, de), 'passo', `${TETO.passos} passos`);
  const novoEm = ([x, y]: [number, number], de?: string) => {
    const c = casa(x, y), r = acrescentarPasso(vivo.current.d, { fase: c.fase, papel: c.papel }, de); if (!r.id) { cheio(`${TETO.passos} passos`); return; }
    // o motor escolhe o lugar; só fixa quando ele poria o passo longe de onde a pessoa apontou
    const l = desenhoDe(r.dados).lugares[r.id]; nova(l.col === c.col && l.lin === c.lin ? r : { id: r.id, dados: moverPasso(r.dados, r.id, c) }, 'passo', '');
  };

  /* ---------- mouse ---------- */
  const caminho = (e: React.MouseEvent) => (e.currentTarget as Element).closest('.space-pan, .tool-h, .tool-create, .show-ports, .puxando, .presenting') ? undefined : parteEm(e.target);
  const aoApertar = (e: React.PointerEvent) => {
    clicou.current = true; if (e.button !== 0 || !(dentro || selected && so) || !mexe || previa || e.shiftKey || e.ctrlKey || e.metaKey) return; const p = caminho(e); if (!p || !dentro && p.tipo !== 'passo') return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (!mesmaPeca(p, peca)) escolher(id, p);
    if (p.tipo === 'passo' || p.tipo === 'fase' || p.tipo === 'papel') pegar(e, { faz: 'mover', peca: p });
  };
  const aoClicar = (e: React.MouseEvent) => {
    if (!mexe || noTexto && previa || escrita || e.shiftKey || e.ctrlKey || e.metaKey || !clicou.current || (e.target as Element).closest('.jn-mais, .jn-ponta')) return;
    const p = caminho(e); if (p === undefined) return; if (p) { if (!mesmaPeca(p, peca) || !dentro) escolher(id, p); } else if (dentro) sair();
  };
  const aoDuplo = (e: React.MouseEvent) => {
    e.stopPropagation(); if (!mexe || noTexto && previa || escrita || (e.target as Element).closest('.jn-mais, .jn-ponta')) return; const p = caminho(e); if (p === undefined) return;
    const [x, y] = pt(e.clientX, e.clientY); if (!p) { const r = z.caixas.some((c) => c.tipo === 'raia' && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h); if (r) novoEm([x, y]); return; }
    // começa pelo texto em que a pessoa clicou
    const cx = caixaDe(z, p), campo = z.textos.filter((t) => t.de === (cx?.id ?? '')).find((t) => t.linhas.some((l) => y > l.y - t.tam && y < l.y + t.alt - t.tam + 3))?.campo; escrever(id, { peca: p, campo });
  };

  /* ---------- teclado, só com uma parte escolhida ---------- */
  const tecla = (e: KeyboardEvent) => {
    if (g.current) return; // com a mão ocupada, quem ouve é o próprio arrasto
    const em = e.target as HTMLElement | null; if (em?.closest?.('input, textarea, select, [contenteditable=true], [role=dialog], [role=menu]') || document.querySelector('.ctx-menu, .cfg-pop, .ppm-fundo')) return;
    const { d: D, z: Z, peca: p } = vivo.current, mod = e.ctrlKey || e.metaKey, toma = () => { e.preventDefault(); e.stopImmediatePropagation(); }, noBotao = !!em?.closest?.('button, a');
    if (e.key === 'Escape') { toma(); if (escrita) return; sair(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !mod) { toma(); if (p) apagar(p); return; }
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'd' && p) { toma(); repetir(p); return; }
    if (noBotao && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) { if (e.key !== 'Tab') e.stopImmediatePropagation(); return; }
    if ((e.key === 'Enter' || e.key === 'F2') && !mod) { toma(); if (p) escrever(id, { peca: p }); return; }
    if (e.key === 'Tab' && !mod && !e.altKey && !e.shiftKey && p?.tipo === 'passo') { toma(); novoDepois(p.id); return; }
    if (!e.key.startsWith('Arrow') || e.altKey) return; toma(); const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    const n = mod && p ? empurrar(D, Z, p, dx, dy) : null; if (n) { gravar(n); return; } if (mod) return;
    const q = p ? vizinha(D, Z, p, dx, dy) : D.passos[0] && { tipo: 'passo' as const, id: D.passos[0].id }; if (q) { escolher(id, q); mostrar(q); }
  };
  const naPecaVivo = useRef<(a: AcaoDaPeca) => void>(() => {});
  const apagar = (p: Peca) => {
    if (p.tipo === 'titulo' || p.tipo === 'certoNome') return; const lista = p.tipo === 'passo' ? 'passos' : p.tipo === 'papel' ? 'papeis' : p.tipo === 'liga' ? 'ligas' : 'fases';
    gravar(p.tipo === 'certo' ? editar(d, 'fases', p.id, { certo: '' }) : tirar(d, lista, p.id));
  };
  const repetir = (p: Peca) => {
    const x = p.tipo === 'passo' && d.passos.find((q) => q.id === p.id); if (!x) return; const { id: _, col, lin, ...resto } = x; void _; void col; void lin;
    porDepois(x, resto);
  };
  const porDepois = (x: Passo, novo: Partial<Passo>) => {
    const r = acrescentarPasso(d, novo); if (!r.id) { cheio(`${TETO.passos} passos`); return; } gravar(reordenar(r.dados, 'passos', r.id, d.passos.indexOf(x) + 1)); escolher(id, { tipo: 'passo', id: r.id });
  };
  naPecaVivo.current = (a) => { const p = peca; if (!p) return; if (a === 'escrever') escrever(id, { peca: p }); else if (a === 'proximo') novoDepois(p.id); else if (a === 'duplicar') repetir(p); else apagar(p); };

  /* ---------- copiar, recortar e colar a parte, e não o card ---------- */
  const transferir = (e: ClipboardEvent) => {
    const { peca: p, d: D } = vivo.current, em = e.target as HTMLElement | null; if (!p || !mexe || useJornadaUI.getState().peca === null || em?.closest?.('input, textarea, select, [contenteditable=true], [role=dialog]')) return;
    const x = p.tipo === 'passo' ? D.passos.find((q) => q.id === p.id) : undefined, toma = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.type === 'paste') {
      if (!copiado || (e.clipboardData?.getData('text/plain') ?? '').replace(/\r/g, '') !== copiado.texto) return; toma(); // o que não é um passo daqui continua indo para o quadro
      const l = D.ligas.find((q) => q.id === p.id), depois = x ?? D.passos.find((q) => q.id === l?.de) ?? D.passos.filter((q) => (p.tipo === 'papel' ? q.papel === p.id : q.fase === p.id)).at(-1) ?? D.passos.at(-1);
      const onde = { fase: p.tipo === 'fase' || p.tipo === 'certo' ? p.id : depois?.fase ?? D.fases[0].id, papel: p.tipo === 'papel' ? p.id : depois?.papel ?? D.papeis[0].id };
      if (depois) porDepois(depois, { ...copiado.passo, ...onde }); else { const r = acrescentarPasso(D, { ...copiado.passo, ...onde }); gravar(r.dados); escolher(id, { tipo: 'passo', id: r.id }); } return;
    }
    if (window.getSelection()?.toString()) return; toma();
    const f = D.fases.find((q) => q.id === p.id), r = D.papeis.find((q) => q.id === p.id), l = D.ligas.find((q) => q.id === p.id);
    const texto = (x ? [x.nome, x.t, x.sub] : p.tipo === 'papel' ? [r?.t, r?.sub] : p.tipo === 'fase' ? [f?.t] : p.tipo === 'certo' ? [f?.certo] : p.tipo === 'liga' ? [l?.rotulo] : p.tipo === 'titulo' ? [D.titulo, D.sub] : [D.certo]).filter(Boolean).join('\n');
    if (texto) e.clipboardData?.setData('text/plain', texto);
    if (!x) { if (texto) notify('Texto copiado.'); return; }
    const { id: _i, fase: _f, papel: _p, col: _c, lin: _l, ...passo } = x; void _i; void _f; void _p; void _c; void _l; copiado = { texto, passo };
    if (e.type === 'cut') { apagar(p); notify('Passo recortado. Ctrl+V cola numa jornada.'); } else notify('Passo copiado. Ctrl+V cola logo depois do passo escolhido.');
  };
  /** A parte escolhida pelo teclado precisa estar à vista. */
  const mostrar = (p: Peca) => {
    const r = retDe(z, p), tela = raiz.current?.closest('.react-flow')?.getBoundingClientRect(); if (!r || !tela) return; const vp = rf.getViewport(), Z = vp.zoom * k, x = positionAbsoluteX * vp.zoom + vp.x + r.x * Z, y = positionAbsoluteY * vp.zoom + vp.y + r.y * Z;
    const dx = Math.max(Math.min(0, tela.width - 40 - x - r.w * Z), 40 - x), dy = Math.max(Math.min(0, tela.height - 110 - y - r.h * Z), 120 - y); if (dx < 0 || dy < 0 || x < 40 || y < 120) void rf.setViewport({ ...vp, x: vp.x + dx, y: vp.y + dy }, { duration: 160 });
  };
  const teclar = useRef({ tecla, transferir }); teclar.current = { tecla, transferir };
  useEffect(() => {
    if (!dentro) return; const f = (e: KeyboardEvent) => teclar.current.tecla(e), t = (e: Event) => teclar.current.transferir(e as ClipboardEvent), faz = (a: AcaoDaPeca) => naPecaVivo.current(a), area = ['copy', 'cut', 'paste'];
    window.addEventListener('keydown', f, true); for (const n of area) window.addEventListener(n, t, true); naPeca.fazer = faz;
    return () => { window.removeEventListener('keydown', f, true); for (const n of area) window.removeEventListener(n, t, true); if (naPeca.fazer === faz) naPeca.fazer = null; };
  }, [dentro]);

  /* ---------- tela ---------- */
  const raiz = useRef<HTMLDivElement>(null), w = zv.w * k, h = zv.h * k, u = 1 / (zoom * k), r = peca && !gesto?.andou ? retDe(zv, peca) : null, caixa = peca ? caixaDe(zv, peca) : undefined;
  const fio = peca?.tipo === 'liga' ? zv.fios.find((f) => f.id === peca.id) : undefined, calmo = selected && so && mexe && !dragging && !gesto?.andou && !escrita && !previa;
  const fantasma = useMemo(() => {
    if (gesto?.faz !== 'mover' || !gesto.andou) return ''; const cid = `${gesto.peca.tipo}:${gesto.peca.id}`;
    return desenhoSvg({ ...z, caixas: z.caixas.filter((c) => c.id === cid), textos: z.textos.filter((t) => t.de === cid), fios: [], legenda: [] }, CORES_VAR, FONTE, false);
  }, [gesto?.faz, gesto?.andou, gesto?.peca, z]);
  // o destaque passa por baixo do rótulo da ligação
  const rotulo = useMemo(() => { const cid = fio && `rotulo:${fio.id}`; return cid && zv.caixas.some((c) => c.id === cid) ? desenhoSvg({ ...zv, caixas: zv.caixas.filter((c) => c.id === cid), textos: zv.textos.filter((t) => t.de === cid), fios: [], legenda: [] }, CORES_VAR, FONTE, false) : ''; }, [zv, fio]);
  const ultF = zv.caixas.filter((c) => c.tipo === 'fase').at(-1)!, ultP = zv.caixas.filter((c) => c.tipo === 'papel').at(-1)!;
  const mais = (x: number, y: number, nome: string, faz: () => void) => (
    <g className="jn-mais nodrag nopan" role="button" tabIndex={0} aria-label={nome} transform={`translate(${x} ${y}) scale(${u})`} onClick={(e) => { e.stopPropagation(); faz(); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); faz(); } }}>
      <title>{nome}</title><circle r={12} /><path d="M-5 0H5M0-5V5" />
    </g>
  );
  const ponta = (x: number, y: number, nome: string, v: Parameters<typeof pegar>[1]) => <g key={nome} className="jn-ponta nodrag nopan" transform={`translate(${x} ${y}) scale(${u})`} onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); pegar(e, v); }}><title>{nome}</title><circle r={11} className="jn-ponta-area" /><circle r={5.5} /></g>;

  return (
    <>
      <Resizer selected={selected && !data.locked && !peca && !previa} minWidth={z.w * 0.15} minHeight={z.h * 0.15} keep />
      <div ref={raiz} className={`el jn-el${born}${selected ? ' on' : ''}${dentro ? ' dentro' : ''}${gesto?.andou ? ' na-mao' : ''}${previa ? ' previa' : ''}`} style={styleOf(d, { width: '100%', height: '100%' })} onDoubleClick={aoDuplo}>
        <Ports />
        <Desenhado z={zv} w={w} h={h} nome={`Jornada: ${d.titulo || 'sem título'}. ${d.fases.length} fases, ${d.papeis.length} papéis e ${d.passos.length} passos.`} />
        <svg className="jn-mao" width={w} height={h} viewBox={`0 0 ${zv.w} ${zv.h}`} onPointerDown={aoApertar} onClick={aoClicar}>
          {mexe && !noTexto && !gesto?.andou && <Alvos z={zv} dentro={dentro} pega={dentro || !!selected && so} />}
          {fio && <polyline className="jn-fio-on" points={fio.pontos.map((p) => p.join(',')).join(' ')} strokeWidth={Math.max(3, 2.5 * u)} />}
          {rotulo && <g style={{ pointerEvents: 'none' }} dangerouslySetInnerHTML={{ __html: rotulo }} />}
          {caixa && !(gesto?.andou && gesto.faz === 'puxar') && peca?.tipo !== 'liga' && <rect className={`jn-on${gesto?.andou ? ' cai' : ''}`} x={caixa.x - 3} y={caixa.y - 3} width={caixa.w + 6} height={caixa.h + 6} rx={Math.min(caixa.r, caixa.h / 2) + 3} strokeWidth={2 * u} />}
          {peca?.tipo === 'titulo' && r && <rect className="jn-on" x={r.x} y={r.y} width={r.w} height={r.h} rx={4} strokeWidth={2 * u} />}
          {gesto?.andou && gesto.faz !== 'mover' && gesto.alvo && caixaDe(zv, { tipo: 'passo', id: gesto.alvo }) && (() => { const c = caixaDe(zv, { tipo: 'passo', id: gesto.alvo })!; return <rect className="jn-on cai" x={c.x - 3} y={c.y - 3} width={c.w + 6} height={c.h + 6} rx={c.r + 3} strokeWidth={2 * u} />; })()}
          {fantasma && <g className="jn-fantasma" transform={`translate(${gesto!.mao[0] - gesto!.pega[0]} ${gesto!.mao[1] - gesto!.pega[1]})`} dangerouslySetInnerHTML={{ __html: fantasma }} />}
          {gesto?.andou && gesto.faz !== 'mover' && !gesto.nova && gesto.de && <line className="jn-puxa" x1={gesto.de[0]} y1={gesto.de[1]} x2={gesto.mao[0]} y2={gesto.mao[1]} strokeWidth={2 * u} strokeDasharray={`${6 * u} ${4 * u}`} />}
          {calmo && peca?.tipo === 'passo' && r && LADOS.map((l) => { const [x, y] = meioDo(r, l), f = 9 * u; return ponta(x + (l === 'r' ? f : l === 'l' ? -f : 0), y + (l === 'b' ? f : l === 't' ? -f : 0), { r: 'Puxar ligação pela direita', l: 'Puxar ligação pela esquerda', t: 'Puxar ligação por cima', b: 'Puxar ligação por baixo' }[l], { faz: 'puxar', peca, de: [x, y] }); })}
          {calmo && fio && ([['de', fio.pontos[0], fio.pontos[fio.pontos.length - 1]], ['para', fio.pontos[fio.pontos.length - 1], fio.pontos[0]]] as const).map(([q, p, o]) => ponta(p[0], p[1], q === 'de' ? 'Trocar de onde sai' : 'Trocar aonde chega', { faz: 'ponta', peca: peca!, ponta: q, de: o }))}
          {calmo && !noTexto && mais(ultF.x + ultF.w + 16 * u, ultF.y + ultF.h / 2, 'Acrescentar fase', () => nova(acrescentarFase(d), 'fase', `${TETO.fases} fases`))}
          {calmo && !noTexto && mais(ultP.x + (passou - 16) * u, ultP.y + ultP.h - 12 * u, 'Acrescentar papel', () => nova(acrescentarPapel(d), 'papel', `${TETO.papeis} papéis`))}
        </svg>
        <span className="jn-voz" aria-live="polite">{peca ? nomeDa(vista, peca) : ''}</span>
      </div>
      {dentro && peca && !gesto?.andou && !dragging && !presenting && r && (escrita
        ? <Escritor key={`${alvo(peca)}`} id={id} d={vista} z={zv} escrita={escrita} base={{ x: positionAbsoluteX, y: positionAbsoluteY, k }} />
        : !previa && <BarraDaPeca id={id} d={d} z={zv} peca={peca} ret={r} base={{ x: positionAbsoluteX, y: positionAbsoluteY, k }} acoes={{ apagar, repetir, novoDepois, nova }} />)}
    </>
  );
});

/** Ctrl com seta: o passo anda uma casa (ou passa para a fase ou raia ao lado); fase e papel trocam de ordem. */
function empurrar(d: JornadaData, z: Desenho, p: Peca, dx: number, dy: number): JornadaData | null {
  if (p.tipo === 'fase' && dx) return reordenar(d, 'fases', p.id, Math.max(0, d.fases.findIndex((f) => f.id === p.id) + dx));
  if (p.tipo === 'papel' && dy) return reordenar(d, 'papeis', p.id, Math.max(0, d.papeis.findIndex((f) => f.id === p.id) + dy));
  if (p.tipo !== 'passo') return null; const l = z.lugares[p.id];
  if (dx) { const i = z.colunas.findIndex((c) => c.fase === l.fase && c.col === l.col), c = z.colunas[i + dx]; return c ? moverPasso(d, p.id, { fase: c.fase, papel: l.papel, col: c.col, lin: l.lin }) : null; }
  const i = z.linhas.findIndex((c) => c.papel === l.papel && c.lin === l.lin), c = z.linhas[i + dy]; return c ? moverPasso(d, p.id, { fase: l.fase, papel: c.papel, col: l.col, lin: c.lin }) : null;
}
/** Setas: a parte mais perto naquela direção. Da borda, passa para o papel ou para a fase. */
function vizinha(d: JornadaData, z: Desenho, p: Peca, dx: number, dy: number): Peca | null {
  if (p.tipo === 'liga') { const l = d.ligas.find((x) => x.id === p.id); return l ? { tipo: 'passo', id: dx + dy < 0 ? l.de : l.para } : null; }
  const r = retDe(z, p); if (!r) return null; const cx = r.x + r.w / 2, cy = r.y + r.h / 2; let m: Peca | null = null, v = Infinity;
  for (const c of z.caixas) {
    if (c.tipo === 'rotulo' || c.tipo === 'raia' || c.tipo === p.tipo && c.de === p.id && p.tipo !== 'certoNome') continue; const X = c.x + c.w / 2 - cx, Y = c.y + c.h / 2 - cy, frente = dx ? dx * X : dy * Y, lado = Math.abs(dx ? Y : X); if (frente < 8) continue;
    // entre passos, o alinhado ganha; cabeçalho só quando não há passo naquele rumo
    const longe = c.tipo === 'passo' ? 0 : p.tipo === c.tipo ? 0 : 4000, g = frente + lado * 2.5 + (lado > frente * 2 ? 1500 : 0) + longe; if (g < v) { v = g; m = { tipo: c.tipo as TipoPeca, id: c.de }; }
  }
  return m;
}
