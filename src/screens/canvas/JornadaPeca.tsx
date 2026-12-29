/**
 * A barra e o campo de escrever da parte escolhida numa Jornada (0.48). Os dois ficam no tamanho da tela, e não no do quadro:
 * numa jornada grande, vista de longe, a pessoa ainda lê e escreve.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useOptionsStore, useViewportStore } from '@xyflow/react';
import { Rotulo } from '../../components/Titulo';
import { Icon } from '../../components/ui';
import type { IconName } from '../../components/icons';
import { acrescentarFase, acrescentarPapel, acrescentarPasso, COR_JORNADA_NOME, CORES_JORNADA, CERTO_PADRAO, corDoPapel, editar, inserirNaLiga, LIGA_NOME, normJornada, reordenar, soltarLugar, TAMANHO, TETO, type JornadaData, type TipoLiga, type TipoPasso } from '../../data/jornada';
import { gravarPendentes } from '../../data/gravacao';
import type { Desenho } from '../../data/jornadaDesenho';
import { useCanvasActions } from './context';
import { corVar, escolher, escrever, gravarNoGuardado, quadroAberto, retDe, retTitulo, useJornada, useJornadaUI, type Escrita, type Peca, type Ret, type TipoPeca } from './jornadaEstado';

type Base = { x: number; y: number; k: number };
/** Põe o conteúdo junto de um pedaço do card, no tamanho da tela e sempre inteiro à vista. */
export function NaTela({ base, ret, z: desenho, onde, className, children, rotulo }: { base: Base; ret: Ret; z: Desenho; onde: 'cima' | 'lado'; className: string; children: ReactNode; rotulo: string }) {
  const tela = useOptionsStore((s) => s.domNode?.querySelector('.react-flow__renderer')), [tx, ty, z] = useViewportStore((s) => s.transform), W = useViewportStore((s) => s.width), H = useViewportStore((s) => s.height), ref = useRef<HTMLDivElement>(null), [t, setT] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => { const e = ref.current; if (!e) return; const f = () => setT((a) => (a.w === e.offsetWidth && a.h === e.offsetHeight ? a : { w: e.offsetWidth, h: e.offsetHeight })); f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect(); }, [tela]);
  if (!tela) return null;
  const e = base.k * z, x = base.x * z + tx + ret.x * e, y = base.y * z + ty + ret.y * e, w = ret.w * e, h = ret.h * e, TOPO = 58, PE = 78;
  /** O lugar que tampa menos: do lado da parte, sem ficar em cima dela, do botão Estrutura nem do resto da jornada. */
  function lugarLivre(): [number, number] {
    const V = onde === 'cima' ? 24 : 16, cx = x + w / 2 - t.w / 2, cy = y + h / 2 - t.h / 2, tr = tela!.getBoundingClientRect(), topo = base.y * z + ty, pe = topo + desenho.h * e;
    const fixos = [...document.querySelectorAll('.struct-btn, .structure-panel')].map((q) => q.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: r.left - tr.left, y: r.top - tr.top, w: r.width, h: r.height }));
    const partes = [...desenho.caixas.filter((c) => c.tipo !== 'raia'), retTitulo(desenho)].flatMap((c) => (c ? [{ x: base.x * z + tx + c.x * e, y: base.y * z + ty + c.y * e, w: c.w * e, h: c.h * e }] : []));
    const junto = (a: number, b: number, q: Ret, f = 0) => Math.max(0, Math.min(a + t.w, q.x + q.w + f) - Math.max(a, q.x - f)) * Math.max(0, Math.min(b + t.h, q.y + q.h + f) - Math.max(b, q.y - f));
    const nomes: [number, number][] = onde === 'cima' ? [[cx, y - t.h - V], [cx, y + h + V], [cx, topo - t.h - 10], [cx, pe + 10]] : [[x + w + V, cy], [x - t.w - V, cy], [cx, y + h + V], [cx, y - t.h - V], [cx, topo - t.h - 10], [cx, pe + 10]];
    let melhor: [number, number] = [8, TOPO], conta = Infinity;
    for (const [a, b] of nomes) {
      let X = Math.max(8, Math.min(W - t.w - 8, a)); const Y = Math.max(TOPO, Math.min(H - t.h - PE, b));
      for (const f of fixos) if (junto(X, Y, f, 6) && f.x + f.w + 8 + t.w <= W - 8) X = f.x + f.w + 8;
      const c = 6 * junto(X, Y, { x, y, w, h }, 4) / (t.w * t.h || 1) + partes.reduce((s, q) => s + junto(X, Y, q), 0) / (t.w * t.h || 1) + (Math.abs(X - a) + Math.abs(Y - b)) / 900 + Math.hypot(Math.max(0, x - X - t.w, X - x - w), Math.max(0, y - Y - t.h, Y - y - h)) / 300 + fixos.reduce((s, q) => s + junto(X, Y, q), 0) / 500;
      if (c < conta - 0.05) { conta = c; melhor = [X, Y]; }
    }
    return melhor;
  }
  // o pedaço saiu da tela: a barra não fica apontando para o nada
  if (onde === 'cima' && (x > W || x + w < 0 || y > H || y + h < 0)) return null;
  const [px, py] = lugarLivre();
  return createPortal(<div ref={ref} className={`float jn-tela nodrag nopan nowheel ${className}`} role={onde === 'cima' ? 'toolbar' : 'group'} aria-label={rotulo} style={{ transform: `translate(${Math.round(px)}px, ${Math.round(py)}px)`, visibility: t.w ? 'visible' : 'hidden' }}
    onPointerDown={(q) => q.stopPropagation()} onMouseDown={(q) => { q.stopPropagation(); if (onde === 'cima') q.preventDefault(); /* o teclado continua na parte, e não no botão clicado */ }} onClick={(q) => q.stopPropagation()} onDoubleClick={(q) => q.stopPropagation()} onContextMenu={(q) => q.stopPropagation()}>{children}</div>, tela);
}

const TIPO_PASSO: [TipoPasso, string][] = [['passo', 'Passo'], ['erro', 'Recusa ou erro'], ['fim', 'Fim']], TIPO_LIGA: TipoLiga[] = ['principal', 'alternativo', 'erro'];
const Cores = ({ valor, onde }: { valor: string; onde: (c: (typeof CORES_JORNADA)[number]) => void }) => <span className="jn-cores" role="group" aria-label="Cor">{CORES_JORNADA.map((c) => <button key={c} type="button" className={valor === c ? 'on' : ''} aria-label={COR_JORNADA_NOME[c]} aria-pressed={valor === c} title={COR_JORNADA_NOME[c]} style={{ background: corVar(`${c}.forte`) }} onClick={() => onde(c)} />)}</span>;
export { Cores as CoresJornada };

export function BarraDaPeca({ id, d, z, peca, ret, base, acoes }: { id: string; d: JornadaData; z: Desenho; peca: Peca; ret: Ret; base: Base; acoes: { apagar: (p: Peca) => void; repetir: (p: Peca) => void; novoDepois: (de: string) => void; nova: (r: { dados: JornadaData; id: string }, tipo: TipoPeca, oque: string) => void } }) {
  const { gravar } = useJornada(id), { tipo } = peca;
  const b = (nome: string, icone: IconName, faz: () => void, extra: { texto?: string; off?: boolean; perigo?: boolean } = {}) => <button type="button" className={`btn g${extra.texto ? '' : ' i'}`} aria-label={nome} title={nome} disabled={extra.off} onClick={faz} style={extra.perigo ? { color: 'var(--crit)' } : undefined}><Icon name={icone} />{extra.texto}</button>;
  const risco = <span className="divider-v" />, fora = (nome: string, off = false) => b(nome, 'trash', () => acoes.apagar(peca), { perigo: true, off });
  const escreve = (texto?: string) => b('Escrever (Enter)', 'type', () => escrever(id, { peca }), { texto }), passos = `${TETO.passos} passos`;
  let corpo: ReactNode = null;
  if (tipo === 'passo') {
    const p = d.passos.find((x) => x.id === peca.id); if (!p) return null; const t = p.tipo ?? 'passo';
    corpo = <>{escreve()}<span className="seg">{TIPO_PASSO.map(([v, nome]) => <button key={v} type="button" className={t === v ? 'on' : ''} aria-pressed={t === v} onClick={() => gravar(editar(d, 'passos', p.id, { tipo: v === 'passo' ? undefined : v }))}>{nome}</button>)}</span>{risco}
      {b('Próximo passo, já ligado (Tab)', 'plus', () => acoes.novoDepois(p.id), { texto: 'Próximo' })}{b('Duplicar o passo (Ctrl+D)', 'copy', () => acoes.repetir(peca))}
      {(p.col !== undefined || p.lin !== undefined) && b('Voltar ao lugar automático', 'magnet', () => gravar(soltarLugar(d, p.id)), { texto: 'Lugar automático' })}{risco}{fora('Excluir o passo (Delete)')}</>;
  } else if (tipo === 'liga') {
    const l = d.ligas.find((x) => x.id === peca.id); if (!l) return null; const t = l.tipo ?? 'principal';
    corpo = <>{escreve('Rótulo')}<span className="seg">{TIPO_LIGA.map((v) => <button key={v} type="button" className={t === v ? 'on' : ''} aria-pressed={t === v} title={LIGA_NOME[v]} onClick={() => gravar(editar(d, 'ligas', l.id, { tipo: v === 'principal' ? undefined : v }))}><svg width="22" height="8" aria-hidden><line x1="1" y1="4" x2="21" y2="4" stroke={v === 'erro' ? corVar('erro.borda') : 'currentColor'} strokeWidth="2" strokeDasharray={v === 'principal' ? undefined : '5 3'} /></svg>{v === 'principal' ? 'Principal' : v === 'erro' ? 'Recusa' : 'Alternativo'}</button>)}</span>{risco}
      {b('Inverter o sentido', 'arrows2', () => gravar(editar(d, 'ligas', l.id, { de: l.para, para: l.de })))}{b('Pôr um passo no meio', 'plus', () => acoes.nova(inserirNaLiga(d, l.id), 'passo', passos), { texto: 'Passo no meio' })}{risco}{fora('Excluir a ligação (Delete)')}</>;
  } else if (tipo === 'fase' || tipo === 'papel') {
    const fase = tipo === 'fase', lista = fase ? 'fases' as const : 'papeis' as const, i = d[lista].findIndex((x) => x.id === peca.id), n = d[lista].length; if (i < 0) return null;
    corpo = <>{escreve()}{b(fase ? 'Levar para a esquerda (Ctrl+←)' : 'Levar para cima (Ctrl+↑)', fase ? 'back' : 'align-t', () => gravar(reordenar(d, lista, peca.id, i - 1)), { off: !i })}{b(fase ? 'Levar para a direita (Ctrl+→)' : 'Levar para baixo (Ctrl+↓)', fase ? 'fwd' : 'align-b', () => gravar(reordenar(d, lista, peca.id, i + 1)), { off: i === n - 1 })}{risco}
      {!fase && <><Cores valor={corDoPapel(d.papeis[i], i)} onde={(cor) => gravar(editar(d, 'papeis', peca.id, { cor }))} />{risco}</>}
      {b(fase ? 'Passo novo nesta fase' : 'Passo novo deste papel', 'plus', () => acoes.nova(acrescentarPasso(d, fase ? { fase: peca.id, papel: d.papeis[0].id } : { papel: peca.id, fase: d.fases[0].id }), 'passo', passos), { texto: 'Passo' })}
      {fase ? b('Fase nova depois desta', 'plus', () => acoes.nova(acrescentarFase(d, undefined, peca.id), 'fase', `${TETO.fases} fases`), { texto: 'Fase' }) : b('Papel novo depois deste', 'plus', () => acoes.nova(acrescentarPapel(d, undefined, peca.id), 'papel', `${TETO.papeis} papéis`), { texto: 'Papel' })}{risco}
      {fora(n === 1 ? `A jornada precisa de ${fase ? 'uma fase' : 'um papel'}` : `Excluir ${fase ? 'a fase' : 'o papel'}; os passos vão para ${fase ? 'a fase' : 'o papel'} ao lado`, n === 1)}</>;
  } else corpo = <>{escreve('Escrever')}{tipo === 'certo' && fora('Limpar (Delete)')}</>;
  return <NaTela base={base} ret={ret} z={z} onde="cima" className="sel-bar jn-acoes" rotulo="Ações da parte escolhida">{corpo}</NaTela>;
}

/* ---------- escrever ---------- */
type Campo = { k: string; nome: string; icone: IconName; valor: string; max: number; dica: string; alto?: boolean };
function camposDe(d: JornadaData, p: Peca): Campo[] {
  if (p.tipo === 'passo') { const x = d.passos.find((q) => q.id === p.id); return [{ k: 'nome', nome: 'Título', icone: 'type', valor: x?.nome ?? '', max: TAMANHO.nome, dica: 'Em negrito, se quiser' }, { k: 't', nome: 'Texto', icone: 'text', valor: x?.t ?? '', max: TAMANHO.t, dica: 'O que a pessoa faz', alto: true }, { k: 'sub', nome: 'Letra miúda', icone: 'note', valor: x?.sub ?? '', max: TAMANHO.passoSub, dica: 'Onde, com o quê, uma observação' }]; }
  if (p.tipo === 'papel') { const x = d.papeis.find((q) => q.id === p.id); return [{ k: 't', nome: 'Papel', icone: 'user', valor: x?.t ?? '', max: TAMANHO.papel, dica: 'Quem faz' }, { k: 'sub', nome: 'Detalhe', icone: 'note', valor: x?.sub ?? '', max: TAMANHO.papelSub, dica: 'Área, sistema ou onde trabalha' }]; }
  if (p.tipo === 'liga') return [{ k: 'rotulo', nome: 'Rótulo da ligação', icone: 'conn', valor: d.ligas.find((q) => q.id === p.id)?.rotulo ?? '', max: TAMANHO.rotulo, dica: 'Ex.: não tem' }];
  if (p.tipo === 'titulo') return [{ k: 'titulo', nome: 'Título', icone: 'type', valor: d.titulo, max: TAMANHO.titulo, dica: 'Nome da jornada' }, { k: 'sub', nome: 'Subtítulo', icone: 'text', valor: d.sub ?? '', max: TAMANHO.sub, dica: 'Uma linha de contexto' }];
  if (p.tipo === 'certoNome') return [{ k: 'certo', nome: 'Nome da linha', icone: 'check', valor: d.certo ?? CERTO_PADRAO, max: TAMANHO.nomeCerto, dica: 'Vazio esconde a linha' }];
  const f = d.fases.find((q) => q.id === p.id), certo: Campo = { k: 'certo', nome: d.certo || CERTO_PADRAO, icone: 'check', valor: f?.certo ?? '', max: TAMANHO.certo, dica: 'Como saber que deu certo', alto: true };
  return p.tipo === 'certo' ? [certo] : [{ k: 't', nome: 'Fase', icone: 'flag', valor: f?.t ?? '', max: TAMANHO.fase, dica: 'Nome da fase' }, certo];
}
function comCampos(d: JornadaData, p: Peca, v: Record<string, string>): JornadaData {
  return p.tipo === 'titulo' || p.tipo === 'certoNome' ? normJornada({ ...d, ...v }) : editar(d, p.tipo === 'passo' ? 'passos' : p.tipo === 'papel' ? 'papeis' : p.tipo === 'liga' ? 'ligas' : 'fases', p.id, v);
}
const DO_TEXTO: Record<string, string> = { nome: 'nome', t: 't', passoSub: 'sub', papel: 't', papelSub: 'sub', fase: 't', titulo: 'titulo', sub: 'sub', certo: 'certo', certoNome: 'certo', rotulo: 'rotulo' };

/** Escreve ao lado da própria parte, com o desenho mudando junto. Enter ou clicar fora grava; Esc volta ao que era. */
export function Escritor({ id, d, z, escrita, base }: { id: string; d: JornadaData; z: Desenho; escrita: Escrita; base: Base }) {
  const { agora, gravar } = useJornada(id), { boardKey } = useCanvasActions(), { peca } = escrita, [z0] = useState(z), [de] = useState(() => escrita.base ?? d), [campos] = useState(() => camposDe(de, peca)), [ret] = useState(() => retDe(z, peca)!);
  // a parte nova nasce com um nome de exemplo: ele fica só como dica, para a pessoa escrever direto
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(campos.map((c) => [c.k, escrita.base && c.k === 't' ? '' : c.valor]))), ref = useRef<HTMLFormElement>(null), fim = useRef(false), tocou = useRef(false);
  const cheios = (x: Record<string, string>) => Object.fromEntries(Object.entries(x).map(([k, t]) => [k, !t.trim() && k === 't' && !(x.nome ?? '').trim() ? campos.find((c) => c.k === k)!.valor : t]));
  const quadroJa = useRef(0), mudar = (k: string, t: string) => {
    const n = { ...v, [k]: t }; tocou.current = true; setV(n); cancelAnimationFrame(quadroJa.current); // no máximo um desenho por quadro da tela
    quadroJa.current = requestAnimationFrame(() => { if (!fim.current) useJornadaUI.setState({ previa: { id, dados: comCampos(de, peca, cheios(n)) } }); });
  };
  const pronto = () => (tocou.current ? comCampos(de, peca, cheios(v)) : null), noGuardado = useRef(false);
  const acabar = (vale: boolean) => {
    if (fim.current) return; fim.current = true;
    if (!vale && noGuardado.current && quadroAberto(boardKey)) gravarNoGuardado(boardKey, id, agora()?.d ?? de); // desistiu: o que já tinha sido guardado volta
    if (!vale || !agora()) { useJornadaUI.setState({ escrita: null, previa: null, ...(escrita.base ? { peca: null } : {}) }); return; }
    const dados = tocou.current || escrita.base ? comCampos(de, peca, cheios(v)) : de; gravar(dados); if (useJornadaUI.getState().escrita === escrita) escolher(id, peca);
  };
  const ult = useRef({ acabar, pronto }); ult.current = { acabar, pronto };
  useEffect(() => {
    const quer = DO_TEXTO[escrita.campo ?? ''] ?? (campos.some((c) => c.k === 't') ? 't' : campos[0].k), el = ref.current?.querySelector<HTMLInputElement>(`[name="${campos.some((c) => c.k === quer) ? quer : campos[0].k}"]`);
    // o campo só recebe o foco quando já está no lugar: antes disso a tela rolaria até ele
    const t = requestAnimationFrame(() => { el?.focus({ preventScroll: true }); el?.select(); });
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) ult.current.acabar(true); };
    // fechar ou recarregar no meio da frase: o que foi escrito vai junto, e a pessoa ainda pode desistir com Esc
    const guardar = () => { const x = ult.current.pronto(); if (x && !fim.current) { noGuardado.current = true; gravarNoGuardado(boardKey, id, x); } }, fechando = () => { if (tocou.current && !fim.current) { guardar(); gravarPendentes(); } };
    window.addEventListener('trama:gravar', guardar, true); window.addEventListener('pagehide', fechando); window.addEventListener('beforeunload', fechando);
    window.addEventListener('pointerdown', fora, true); return () => { cancelAnimationFrame(t); window.removeEventListener('pointerdown', fora, true); window.removeEventListener('trama:gravar', guardar, true); window.removeEventListener('pagehide', fechando); window.removeEventListener('beforeunload', fechando); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // o card saiu da tela ou o quadro fechou no meio da frase: o que foi escrito fica
  useEffect(() => () => { queueMicrotask(() => {
    if (ref.current || fim.current) return; if (quadroAberto(boardKey)) { ult.current.acabar(true); return; }
    // o quadro inteiro saiu (voltar do navegador, outro espaço): grava no espaço de onde veio, depois da última gravação dele
    const x = ult.current.pronto(); fim.current = true; useJornadaUI.setState({ dentro: null, peca: null, escrita: null, previa: null }); if (x) gravarNoGuardado(boardKey, id, x);
  }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <NaTela base={base} ret={ret} z={z0} onde="lado" className="jn-escritor" rotulo="Escrever">
      <form ref={ref} onSubmit={(e) => { e.preventDefault(); acabar(true); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); acabar(false); } else if (e.key === 'Enter' && !e.nativeEvent.isComposing && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); acabar(true); } }}>
        {campos.map((c) => <label key={c.k}><Rotulo icone={c.icone}>{c.nome}</Rotulo>{c.alto
          ? <textarea name={c.k} rows={3} value={v[c.k]} maxLength={c.max} placeholder={c.dica} onChange={(e) => mudar(c.k, e.target.value.replace(/\n/g, ' '))} />
          : <input name={c.k} value={v[c.k]} maxLength={c.max} placeholder={c.dica} onChange={(e) => mudar(c.k, e.target.value)} />}</label>)}
        <div className="jn-escritor-pe"><small>Enter grava, Esc desfaz</small><button type="button" className="btn sm" onClick={() => acabar(false)}>Cancelar</button><button type="submit" className="btn sm p">Pronto</button></div>
      </form>
    </NaTela>
  );
}
