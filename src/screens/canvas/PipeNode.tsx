/**
 * Fase de um pipe (0.34): uma área solta no quadro onde os cards do processo ficam.
 * O topo mostra o pipe, a fase, quantos cards e o termômetro (onde trava, onde dá problema).
 * Os cards são elementos próprios (PipeCardNode), filhos desta fase.
 */
import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useEdgesStore, useNodesStore } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { fasesDoPipe, mediaTxt, normCard, normPipe, termometro, type PipeData } from '../../data/pipes';
import { Ports, Resizer, useBorn, type P } from './nodes';
import { useCanvasActions, useRolagemFases } from './context';
import { PASSO, prender, type InfoRolagem } from '../../data/rolagemFase';
import { Paleta } from './PipeUI';
import { abrirJanela } from './PipeJanela';
import { GradeEstilos } from '../../components/EstilosCard';

/** Texto que só grava ao sair ou com Enter (um ponto de Desfazer por edição, não por tecla). */
export function Campo({ valor, onSalvar, ph, area, rotulo, tipo, lista, className, autoFocus }: { valor: string; onSalvar: (v: string) => void; ph?: string; area?: boolean; rotulo: string; tipo?: string; lista?: string; className?: string; autoFocus?: boolean }) {
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  // Esc desiste: o blur que vem logo depois não grava o que foi digitado
  const cancelado = useRef(false);
  const fim = () => { if (cancelado.current) { cancelado.current = false; return; } if (v !== valor) onSalvar(v); };
  const tecla = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Enter' && !area) (e.target as HTMLElement).blur(); if (e.key === 'Escape') { cancelado.current = true; setV(valor); (e.target as HTMLElement).blur(); } };
  return area
    ? <textarea className={`nodrag nowheel ${className ?? ''}`} aria-label={rotulo} value={v} placeholder={ph} autoFocus={autoFocus} onChange={(e) => setV(e.target.value)} onBlur={fim} onKeyDown={tecla} rows={4} />
    : <input className={`nodrag ${className ?? ''}`} aria-label={rotulo} list={lista} type={tipo ?? 'text'} value={v} placeholder={ph} autoFocus={autoFocus} onChange={(e) => setV(e.target.value)} onBlur={fim} onKeyDown={tecla} />;
}

export const PipeNode = memo(function PipeNode({ id, data, selected }: P<Partial<PipeData>>) {
  const born = useBorn(id);
  const { update, pipe } = useCanvasActions();
  const d = useMemo(() => normPipe(data), [data]);
  // só o que o termômetro precisa dos cards desta fase (evita redesenhar a cada movimento)
  const resumo = useNodesStore((s) => JSON.stringify(s.nodes.filter((n) => n.type === 'pipecard' && n.parentId === id).map((n) => { const c = n.data as Record<string, unknown>; return [c.desde, c.estado, (c.vals as Record<string, unknown> | undefined)?.prazo]; })));
  // um card do pipe sendo arrastado por cima desta fase (vindo de outra)
  const alvo = useNodesStore((s) => {
    const me = s.nodeLookup.get(id);
    if (!me) return false;
    for (const n of s.nodes) {
      if (n.type !== 'pipecard' || !n.dragging || n.parentId === id) continue;
      const it = s.nodeLookup.get(n.id);
      if (!it) continue;
      const cx = it.internals.positionAbsolute.x + (it.measured.width ?? 0) / 2, cy = it.internals.positionAbsolute.y + (it.measured.height ?? 0) / 2;
      const p = me.internals.positionAbsolute;
      if (cx >= p.x && cx <= p.x + (me.measured.width ?? 0) && cy >= p.y && cy <= p.y + (me.measured.height ?? 0)) return true;
    }
    return false;
  });
  const cards = useMemo(() => (JSON.parse(resumo) as [number, string, string][]).map(([desde, estado, prazo]) => normCard({ desde, estado, vals: prazo ? { prazo } : {} })), [resumo]);
  const t = termometro(d, cards);
  // o nome do processo aparece só na primeira fase (a que não recebe seta de outra fase do mesmo processo)
  // o nome do processo aparece só na primeira fase, pela ordem do processo (seta de volta não engana)
  const irmas = useNodesStore((s) => s.nodes.filter((n) => n.type === 'pipe' && (n.data as Partial<PipeData>).pipeId === d.pipeId).map((n) => n.id).join(','));
  const setas = useEdgesStore((s) => { const ids = new Set(irmas.split(',')); return s.edges.filter((e) => ids.has(e.source) && ids.has(e.target)).map((e) => `${e.source}>${e.target}`).join(','); });
  const primeira = useMemo(() => {
    const ns = irmas.split(',').filter(Boolean).map((i) => ({ id: i, type: 'pipe', data: { pipeId: d.pipeId } }));
    const es = setas.split(',').filter(Boolean).map((x) => { const [source, target] = x.split('>'); return { id: x, source, target }; });
    return (fasesDoPipe(ns as never, es as never, String(d.pipeId)) as unknown as { id: string }[])[0]?.id === id;
  }, [irmas, setas, d.pipeId, id]);
  const [menu, setMenu] = useState(false);
  const [renomear, setRenomear] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const fora = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.pipe-menu-bt')) setMenu(false); };
    window.addEventListener('pointerdown', fora, true);
    return () => window.removeEventListener('pointerdown', fora, true);
  }, [menu]);
  const salvar = (patch: Partial<PipeData>) => update(id, patch as Record<string, unknown>);
  // 0.40: fase com muitos cards rola por dentro (o quadro só desenha os da janela)
  const rol = (data as { __rolagem?: InfoRolagem }).__rolagem;
  // a roda do mouse sobre a fase ou sobre um card dela é tratada no quadro (CanvasScreen)
  const irPara = (px: number) => { if (rol) useRolagemFases.getState().ir(id, prender(px, rol.max)); };
  const cor = d.cor ?? 'azul';
  const nRegras = (d.regras ?? []).filter((r) => !r.off).length;
  const dica = `Agora: média de ${mediaTxt(t.mediaAgora)} nesta fase${t.passaram ? ` · já passaram ${t.passaram}, média de ${mediaTxt(t.mediaPassaram)}, ${t.pctProblema}% deu problema` : ''}${d.limite ? ` · limite de ${d.limite} ${d.limite === 1 ? 'dia' : 'dias'}` : ''}`;

  return (
    <div className={`pipe-el pc-${cor}${born}${selected ? ' sel' : ''}${alvo ? ' alvo' : ''} t-${t.nivel}${d.final ? ' final' : ''}${rol ? ' rola' : ''}`}>
      <Resizer selected={selected} minWidth={260} minHeight={220} />
      <div className="pipe-hd" title="Arraste por aqui para mover a fase com os cards">
        <div className="pipe-linha1">
          {primeira ? <span className="pipe-nome"><i />{d.pipe}</span> : <span className="pipe-nome so-cor" title={d.pipe} aria-label={`Processo ${d.pipe}`}><i /></span>}
          <button className="nodrag pipe-menu-bt" aria-label="Configurar fase" aria-expanded={menu} onClick={() => setMenu((v) => !v)}><Icon name="more" size={15} /></button>
        </div>
        <div className="pipe-fase">
          {renomear
            ? <Campo autoFocus rotulo="Nome da fase" valor={d.fase} className="pipe-fase-in" onSalvar={(v) => { setRenomear(false); if (v.trim()) salvar({ fase: v.trim() }); }} />
            : <b onDoubleClick={() => setRenomear(true)} title="Duplo clique para renomear">{d.final && <Icon name="check" size={14} />}{d.fase}</b>}
          {nRegras > 0 && <button className="nodrag pipe-regras" onClick={() => abrirJanela({ k: 'regras', id })} title="Regras automáticas desta fase" aria-label={`${nRegras} ${nRegras === 1 ? 'regra automática' : 'regras automáticas'}`}><Icon name="spark" size={12} />{nRegras}</button>}
          <span className="pipe-n" aria-label={`${t.n} ${t.n === 1 ? 'card' : 'cards'}`}>{t.n}</span>
        </div>
        <div className={`pipe-termo n-${t.nivel}`} title={dica}>
          <span className="pipe-termo-bar" aria-hidden><i /><i /><i /></span>
          <span>{t.resumo}</span>
        </div>
      </div>
      {menu && (
        <div ref={menuRef} className="pipe-opcoes nodrag nowheel" role="dialog" aria-label="Configurar fase" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') setMenu(false); }}>
          <span className="pp-sec">Fase</span>
          <label>Nome<Campo rotulo="Nome da fase" valor={d.fase} onSalvar={(v) => v.trim() && salvar({ fase: v.trim() })} /></label>
          <label>Card parado depois de<span className="pp-com-un"><Campo rotulo="Limite de dias" tipo="number" valor={d.limite ? String(d.limite) : ''} ph="sem limite" onSalvar={(v) => salvar({ limite: Math.max(0, Math.round(Number(v))) || undefined })} /><em>dias</em></span></label>
          <label className="pp-chave"><input type="checkbox" checked={!!d.final} onChange={(e) => salvar({ final: e.target.checked || undefined })} /><span><b>Fase de conclusão</b><small>O que chega aqui conta como feito.</small></span></label>
          <button className="pipe-op-bt" onClick={() => { setMenu(false); abrirJanela({ k: 'regras', id }); }}><Icon name="spark" size={14} /><span><b>Regras automáticas</b><small>{nRegras ? `${nRegras} ${nRegras === 1 ? 'regra ligada' : 'regras ligadas'}` : 'Ao entrar ou sair: prazo, responsável, avisos…'}</small></span></button>
          <span className="pp-sec">Pipe inteiro</span>
          <button className="pipe-op-bt" onClick={() => { setMenu(false); abrirJanela({ k: 'processo', id }); }}><Icon name="route" size={14} /><span><b>Editar processo</b><small>Fases, ordem e ligação com outros processos</small></span></button>
          <button className="pipe-op-bt" onClick={() => { setMenu(false); abrirJanela({ k: 'tabela', id }); }}><Icon name="grid" size={14} /><span><b>Ver em tabela</b><small>Todos os cards, busca, filtros e CSV</small></span></button>
          <button className="pipe-op-bt" onClick={() => { setMenu(false); abrirJanela({ k: 'importar', id }); }}><Icon name="upload" size={14} /><span><b>Importar cards</b><small>Pipefy, Jira, Notion ou planilha</small></span></button>
          <label>Nome do pipe<Campo rotulo="Nome do pipe" valor={d.pipe} onSalvar={(v) => v.trim() && pipe({ k: 'pipe', fase: id, nome: v.trim() })} /></label>
          <Paleta rotulo="Cor do pipe" valor={cor} onEscolher={(c) => pipe({ k: 'pipe', fase: id, cor: c })} />
          <span className="pp-rot">Estilo dos cards</span>
          <GradeEstilos valor={d.estilo} cor={['coral', 'tinta', 'cinza'].includes(cor) ? 'cinza' : cor} sem={['lado']} onEscolher={(e) => pipe({ k: 'pipe', fase: id, estilo: e ?? null })} />
          <button className="btn s" onClick={() => { setMenu(false); pipe({ k: 'fase', fase: id }); }}><Icon name="plus" size={13} /> Próxima fase</button>
        </div>
      )}
      {rol && (
        <>
          <button className="nodrag pipe-rol cima" disabled={!rol.acima} onClick={() => irPara(rol.desloc - 6 * PASSO)} aria-label={`Ver os cards de cima (${rol.acima})`} title={rol.acima ? `${rol.acima} acima` : 'Início da fase'}><Icon name="chev-r" size={12} />{rol.acima || ''}</button>
          <span className="pipe-rol-trilho" aria-hidden><i style={{ top: `${(rol.desloc / Math.max(1, rol.max)) * 100}%` }} /></span>
          <button className="nodrag pipe-rol baixo" disabled={!rol.abaixo} onClick={() => irPara(rol.desloc + 6 * PASSO)} aria-label={`Ver os cards de baixo (${rol.abaixo})`} title={rol.abaixo ? `${rol.abaixo} abaixo` : 'Fim da fase'}><Icon name="chev-r" size={12} />{rol.abaixo || ''}</button>
        </>
      )}
      {t.n === 0 && <div className="pipe-vazio">{d.final ? 'O que terminar chega aqui.' : 'Arraste cards para cá ou crie um abaixo.'}</div>}
      <button className="nodrag pipe-novo" onClick={() => pipe({ k: 'novo', fase: id })}><Icon name="plus" size={14} /> Novo card</button>
      <Ports />
    </div>
  );
});
