/**
 * Menu do botão direito e janela "Configurar" de qualquer card do quadro.
 * O menu reúne as ações do card (configurar, editar, cor, camadas, travar, excluir); a janela
 * mostra os campos do card em linhas (nome, tipo, ligações, dados conectados, status, pessoas,
 * etiquetas, cor) para preencher sem abrir painéis.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useReactFlow } from '@xyflow/react';
import { Icon } from '../../components/ui';
import type { IconName } from '../../components/icons';
import { COLORS, COLOR_LABEL, KIND, STEP_STATUS, type CardTag, type ColorName, type TramaNode, type WidgetData } from '../../data/types';
import { useTrama } from '../../data/store';
import { providerOf } from '../../data/liveData';
import { DataSourceRow } from './DataSourceRow';
import { abrirTexto, naPeca, nomeDa, sair, useJornada, useJornadaUI, type AcaoDaPeca } from './jornadaEstado';

const SPRING = { type: 'spring', stiffness: 520, damping: 34, mass: 0.7 } as const;

/** Onde fica o texto principal de cada tipo. */
export const titleKey = (type?: string) => (type === 'note' || type === 'text' || type === 'shape' ? 'text' : type === 'room' ? 'name' : type === 'pin' ? 'label' : type === 'jornada' ? 'titulo' : 'title');
export const nodeTitle = (n: TramaNode) => String((n.data as Record<string, unknown>)[titleKey(n.type)] ?? '').split('\n')[0].slice(0, 80);
const DEV_LABEL: Record<string, string> = { tela: 'Tela de app', agente: 'Agente IA', dado: 'Dado', terminal: 'Terminal', aovivo: 'Projeto ao vivo', github: 'GitHub', pr: 'Pull request', notion: 'Base do Notion', clickup: 'Lista do ClickUp', crm: 'CRM de vendas', passo: 'Passo de automação', n8n: 'Fluxo do n8n', codigo: 'Editor de código', arquivos: 'Arquivos do projeto', ambientes: 'Ambientes', banco: 'Base de dados', sessoes: 'Sessões na nuvem', agentes: 'Sessões dos agentes', frota: 'Frota' };
const WIDGET_LABEL: Record<string, string> = { operacao: 'Painel de operação', metrica: 'Métrica', barras: 'Gráfico de barras', linha: 'Gráfico de linha', medidor: 'Medidor', interruptor: 'Interruptor', nivel: 'Nível', status: 'Lista de status', anel: 'Anel de meta', ranking: 'Ranking', pessoa: 'Pessoa', cartaz: 'Cartaz', midia: 'Mídia', cultivos: 'Cultivos', funil: 'Funil', persona: 'Persona', calendario: 'Calendário de conteúdo', rosca: 'Rosca', agenda: 'Tarefas e eventos', habito: 'Hábito', mes: 'Calendário do mês', dia: 'Resumo do dia' };
export function kindLabel(n: TramaNode) {
  const d = n.data as { kind?: string };
  if (n.type === 'dev') return DEV_LABEL[d.kind ?? ''] ?? 'Elemento de dev';
  if (n.type === 'widget') return WIDGET_LABEL[d.kind ?? ''] ?? 'Widget';
  return (KIND as Record<string, { label: string }>)[n.type ?? '']?.label ?? 'Elemento';
}
const kindIcon = (n: TramaNode): IconName => (KIND as Record<string, { icon: IconName }>)[n.type ?? '']?.icon ?? (n.type === 'widget' ? 'panel' : n.type === 'card' ? 'note' : 'shape');

/** Mantém o menu dentro da janela. */
function usePlace(x: number, y: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y, ox: 'left', oy: 'top' });
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    const flipX = x + w > window.innerWidth - 8, flipY = y + h > window.innerHeight - 8;
    setPos({ left: Math.max(8, flipX ? x - w : x), top: Math.max(8, flipY ? Math.max(8, window.innerHeight - h - 8) : y), ox: flipX ? 'right' : 'left', oy: flipY ? 'bottom' : 'top' });
  }, [x, y]);
  return { ref, pos };
}

export type CtxAction =
  | 'config' | 'edit' | 'open' | 'fio' | 'ai' | 'comment' | 'duplicate' | 'copy' | 'front' | 'back' | 'lock' | 'unlock' | 'library' | 'delete'
  | 'peca-escrever' | 'peca-proximo' | 'peca-duplicar' | 'peca-excluir'
  | 'jornada-texto' | 'jornada-ia' | 'jornada-arrumar' | 'jornada-pecas'
  | 'create' | 'note' | 'paste' | 'templates' | 'all' | 'fit';
type Item = { a: CtxAction; label: string; icon: IconName; kbd?: string; danger?: boolean } | 'sep';

/** Menu do botão direito: sobre um card (ações do card) ou no vazio (criar, colar, enquadrar). */
export function CtxMenu({ x, y, node, count, readOnly, onAct, onColor, onClose }: {
  x: number; y: number; node: TramaNode | null; count: number; readOnly?: boolean;
  onAct: (a: CtxAction) => void; onColor: (c: ColorName) => void; onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const { ref, pos } = usePlace(x, y);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  const locked = !!(node?.data as { locked?: boolean } | undefined)?.locked;
  const many = count > 1;
  const jornada = useJornada(node?.id ?? ''), naJornada: Partial<Record<CtxAction, () => void>> = { 'jornada-texto': () => abrirTexto(node!.id), 'jornada-ia': () => abrirTexto(node!.id, 'ia'), 'jornada-arrumar': jornada.arrumar, 'jornada-pecas': jornada.pecas };
  // com uma parte da jornada escolhida, as ações dela vêm primeiro e as do card dizem que são da jornada inteira
  const parte = useJornadaUI((s) => (node?.type === 'jornada' && s.dentro === node.id && !readOnly && !many ? s.peca : null)), dJ = parte ? jornada.agora()?.d : undefined, inteira = parte ? ' a jornada' : '';
  const daParte: Item[] = [];
  if (parte && dJ) {
    const t = parte.tipo, faz = (a: AcaoDaPeca, label: string, icon: IconName, kbd?: string, danger?: boolean) => { daParte.push({ a: `peca-${a}`, label, icon, kbd, danger }); naJornada[`peca-${a}`] = () => naPeca.fazer?.(a); };
    faz('escrever', t === 'passo' ? 'Escrever no passo' : t === 'liga' ? 'Escrever o rótulo' : 'Escrever', 'type', 'Enter');
    if (t === 'passo') { faz('proximo', 'Próximo passo, já ligado', 'plus', 'Tab'); faz('duplicar', 'Duplicar o passo', 'copy', 'Ctrl D'); }
    const o = { passo: 'o passo', liga: 'a ligação', fase: dJ.fases.length > 1 ? 'a fase' : '', papel: dJ.papeis.length > 1 ? 'o papel' : '', certo: 'o que está escrito', certoNome: '', titulo: '' }[t]; if (o) faz('excluir', `${t === 'certo' ? 'Limpar' : 'Excluir'} ${o}`, 'trash', 'Del', true);
    daParte.push('sep');
    for (const a of ['duplicate', 'copy', 'delete'] as const) naJornada[a] = () => { sair(); onAct(a); };
  }
  const items: Item[] = node
    ? readOnly ? [...(!many && node.type !== 'phase' ? [{ a: 'fio', label: 'Puxar o fio daqui', icon: 'laser', kbd: '⇧ F' } as Item] : []), { a: 'copy', label: 'Copiar', icon: 'copy', kbd: 'Ctrl C' }]
      : [
        ...daParte,
        ...(!many ? [{ a: 'config', label: 'Configurar card…', icon: 'cog' } as Item, ...(parte ? [] : [{ a: 'edit', label: 'Editar conteúdo', icon: 'type', kbd: 'Enter' } as Item])] : []),
        ...(!many && ['step', 'doc', 'image', 'media', 'web'].includes(node.type!) ? [{ a: 'open', label: node.type === 'step' ? 'Abrir o workspace da etapa' : 'Abrir', icon: 'open' } as Item] : []),
        ...(!many && node.type === 'jornada' && !locked ? [{ a: 'jornada-texto', label: 'Ver como texto', icon: 'list' } as Item, { a: 'jornada-ia', label: 'Montar com IA', icon: 'spark' } as Item, { a: 'jornada-arrumar', label: 'Tudo no lugar automático', icon: 'magnet' } as Item, { a: 'jornada-pecas', label: 'Soltar em peças', icon: 'ungroup' } as Item, 'sep' as Item] : []),
        ...(!many ? [{ a: 'fio', label: 'Puxar o fio daqui', icon: 'laser', kbd: '⇧ F' } as Item] : []),
        { a: 'ai', label: many ? `Pedir à IA sobre os ${count} itens` : 'Pedir à IA sobre este card', icon: 'spark', kbd: 'Ctrl J' },
        ...(!many ? [{ a: 'comment', label: 'Comentar', icon: 'comment' } as Item] : []),
        'sep',
        { a: 'duplicate', label: many ? `Duplicar ${count} itens` : `Duplicar${inteira}`, icon: 'copy', kbd: parte ? undefined : 'Ctrl D' },
        { a: 'copy', label: `Copiar${inteira}`, icon: 'stack', kbd: parte ? undefined : 'Ctrl C' },
        { a: 'library', label: 'Guardar na biblioteca', icon: 'library' },
        'sep',
        { a: 'front', label: 'Trazer para a frente', icon: 'front', kbd: 'Ctrl ⇧ ]' },
        { a: 'back', label: 'Enviar para trás', icon: 'to-back', kbd: 'Ctrl ⇧ [' },
        { a: locked ? 'unlock' : 'lock', label: locked ? 'Destravar' : 'Travar no lugar', icon: locked ? 'unlock' : 'lock', kbd: 'Ctrl ⇧ L' },
        'sep',
        { a: 'delete', label: many ? `Excluir ${count} itens` : `Excluir${inteira}`, icon: 'trash', kbd: parte ? undefined : 'Del', danger: true },
      ]
    : [
      ...(readOnly ? [] : [
        { a: 'create', label: 'Criar aqui…', icon: 'plus' } as Item,
        { a: 'note', label: 'Nota rápida aqui', icon: 'note', kbd: 'N' } as Item,
        { a: 'paste', label: 'Colar', icon: 'stack', kbd: 'Ctrl V' } as Item,
        { a: 'templates', label: 'Modelos prontos', icon: 'grid', kbd: 'M' } as Item,
        'sep' as Item,
      ]),
      { a: 'ai', label: 'Pedir à IA', icon: 'spark', kbd: 'Ctrl J' },
      { a: 'all', label: 'Selecionar tudo', icon: 'frame', kbd: 'Ctrl A' },
      { a: 'fit', label: 'Enquadrar o quadro', icon: 'fit' },
    ];
  let i = 0;
  return (
    <>
      <div className="ctx-veil" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <motion.div ref={ref} className="ctx-menu" role="menu" aria-label={node ? 'Ações do card' : 'Ações do quadro'}
        style={{ left: pos.left, top: pos.top, transformOrigin: `${pos.oy} ${pos.ox}` }}
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={SPRING}
        onContextMenu={(e) => e.preventDefault()}>
        {node && (
          <div className="ctx-hd">
            <span className="ctx-ic"><Icon name={kindIcon(node)} size={13} /></span>
            <span className="ell"><b className="ell">{many ? `${count} itens selecionados` : parte && dJ ? nomeDa(dJ, parte) : nodeTitle(node) || kindLabel(node)}</b>{!many && <small>{kindLabel(node)}</small>}</span>
          </div>
        )}
        {items.map((it, k) => it === 'sep' ? <i key={k} className="ctx-sep" /> : (
          <motion.button key={it.a} role="menuitem" className={`ctx-it${it.danger ? ' danger' : ''}`} onClick={() => { (naJornada[it.a] ?? (() => onAct(it.a)))(); if (it.a !== 'config') onClose(); }}
            initial={reduce ? false : { opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.012 * i++, duration: 0.16 }}>
            <Icon name={it.icon} size={15} /><span className="grow">{it.label}</span>{it.kbd && <kbd>{it.kbd}</kbd>}
          </motion.button>
        ))}
        {node && node.type !== 'jornada' && !readOnly && (
          <div className="ctx-colors" role="group" aria-label="Cor">
            {COLORS.map((c) => <button key={c} title={COLOR_LABEL[c]} aria-label={COLOR_LABEL[c]} className={(node.data as { color?: string }).color === c ? 'on' : ''} style={{ background: `var(--c-${c}-ln)` }} onClick={() => onColor(c)} />)}
          </div>
        )}
      </motion.div>
    </>
  );
}

/* ---------- Janela Configurar ---------- */
const TAG_COLORS: ColorName[] = ['azul', 'verde', 'amarelo', 'rosa', 'roxo', 'laranja', 'cinza'];
function Field({ icon, label, children, wide }: { icon: IconName; label: string; children: React.ReactNode; wide?: boolean }) {
  return <div className={`cfg-row${wide ? ' wide' : ''}`}><span className="cfg-k"><Icon name={icon} size={14} />{label}</span><div className="cfg-v">{children}</div></div>;
}

export function ConfigPop({ node, x, y, onUpdate, onAct, onClose }: {
  node: TramaNode; x: number; y: number; onUpdate: (patch: Record<string, unknown>) => void; onAct: (a: CtxAction) => void; onClose: () => void;
}) {
  const reduce = useReducedMotion();
  const rf = useReactFlow();
  const { ref, pos } = usePlace(x, y);
  const people = useTrama((s) => s.people);
  const d = node.data as Record<string, unknown>;
  const tk = titleKey(node.type);
  const [tag, setTag] = useState('');
  const stop = (e: React.KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') onClose(); };
  const edges = rf.getEdges().filter((e) => e.source === node.id || e.target === node.id);
  const links = edges.map((e) => ({ out: e.source === node.id, n: rf.getNode(e.source === node.id ? e.target : e.source) as TramaNode | undefined })).filter((l) => l.n);
  const src = node.type === 'widget' ? (d as WidgetData).src : undefined;
  const prov = providerOf(src?.p);
  const dk = node.type === 'dev' ? String(d.kind) : '';
  const service = dk === 'notion' ? 'Notion' : dk === 'clickup' ? 'ClickUp' : dk === 'crm' ? (d.crmP === 'pipedrive' ? 'Pipedrive' : 'HubSpot') : dk === 'n8n' ? 'n8n' : dk === 'github' || dk === 'pr' ? 'GitHub' : '';
  const serviceOn = dk === 'n8n' ? !!d.wfId : dk === 'github' ? !!d.repo : !!(d.nt as { id?: string } | undefined)?.id;
  const tags = (d.tags as CardTag[] | undefined) ?? [];
  const hasColor = !['image', 'doc', 'media', 'web', 'link', 'draw', 'line', 'phase', 'dev', 'build', 'casa', 'cena', 'canteiro', 'crm', 'novelo', 'mutirao', 'jornada'].includes(node.type!);
  const addTag = () => { const t = tag.trim(); if (!t) return; onUpdate({ tags: [...tags, { t, c: TAG_COLORS[tags.length % TAG_COLORS.length] }] }); setTag(''); };
  return (
    <>
      <div className="ctx-veil" onMouseDown={onClose} />
      <motion.div ref={ref} className="cfg-pop nowheel" role="dialog" aria-label="Configurar card"
        style={{ left: pos.left, top: pos.top, transformOrigin: `${pos.oy} ${pos.ox}` }}
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 6 }} transition={SPRING}>
        <header className="cfg-hd">
          <span className="cfg-ic"><Icon name={kindIcon(node)} size={18} /></span>
          <input className="cfg-title" defaultValue={String(d[tk] ?? '')} placeholder="Nome do card" aria-label="Nome" onKeyDown={stop}
            onBlur={(e) => { if (e.target.value !== String(d[tk] ?? '')) onUpdate({ [tk]: e.target.value }); }} />
          <button className="btn g i" aria-label="Fechar" onClick={onClose}><Icon name="x" /></button>
        </header>
        <div className="cfgp-sec">Campos <span>{3 + (node.type === 'card' ? 4 : 0) + (node.type === 'step' ? 3 : 0)}</span></div>
        <div className="cfg-body">
          <Field icon="shape" label="Tipo"><span className="cfg-chip c-roxo">{kindLabel(node)}</span></Field>
          {service && (
            <Field icon="plug" label="Conectado a">
              <span className={`cfg-chip ${serviceOn ? 'c-verde' : 'c-cinza'}`}><i />{service}</span>
              <small className="t3">{serviceOn ? String((d.nt as { title?: string } | undefined)?.title ?? d.wfName ?? d.repo ?? 'conectado') : 'ainda não conectado: configure no próprio card'}</small>
            </Field>
          )}
          {node.type === 'widget' && (
            <Field icon="plug" label="Dados" wide>
              {prov && <span className="cfg-chip c-verde" style={{ marginBottom: 6 }}><i />{prov.label}{src?.contaNome ? ` · ${src.contaNome}` : ''}</span>}
              <DataSourceRow id={node.id} d={d as unknown as WidgetData} />
            </Field>
          )}
          <Field icon="conn" label="Ligações">
            {links.length ? links.slice(0, 6).map((l, i) => (
              <button key={i} className={`cfg-chip link ${l.out ? 'c-azul' : 'c-laranja'}`} title={l.out ? 'Sai deste card' : 'Chega neste card'}
                onClick={() => { const n = l.n!; rf.setCenter(n.position.x + (n.measured?.width ?? 200) / 2, n.position.y + (n.measured?.height ?? 100) / 2, { zoom: rf.getZoom(), duration: 380 }); }}>
                {l.out ? '→' : '←'} {nodeTitle(l.n!) || kindLabel(l.n!)}
              </button>
            )) : <small className="t3">Nenhuma. Arraste da borda do card até outro para ligar.</small>}
            {links.length > 6 && <small className="t3">+{links.length - 6}</small>}
          </Field>
          {node.type === 'card' && (
            <>
              <Field icon="flag" label="Status"><input className="cfg-in" defaultValue={String(d.status ?? '')} placeholder="Ex.: Em andamento" list="cfg-status" onKeyDown={stop} onBlur={(e) => onUpdate({ status: e.target.value.trim() || undefined })} />
                <datalist id="cfg-status">{['A fazer', 'Em andamento', 'Em revisão', 'Proposta', 'Negociação', 'Concluído', 'Bloqueado'].map((s) => <option key={s} value={s} />)}</datalist></Field>
              <Field icon="alert" label="Prioridade">
                <div className="cfg-seg">{(['alta', 'media', 'baixa'] as const).map((p) => <button key={p} className={d.priority === p ? 'on' : ''} onClick={() => onUpdate({ priority: d.priority === p ? undefined : p })}>{p === 'media' ? 'Média' : p === 'alta' ? 'Alta' : 'Baixa'}</button>)}</div>
              </Field>
              <Field icon="users" label="Pessoas"><input className="cfg-in" defaultValue={((d.people as string[] | undefined) ?? []).join(', ')} placeholder="Ana, Bruno" onKeyDown={stop} onBlur={(e) => onUpdate({ people: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} /></Field>
              <Field icon="note" label="Etiquetas">
                {tags.map((t, i) => <button key={i} className={`cfg-chip c-${t.c ?? 'cinza'}`} title="Clique para remover" onClick={() => onUpdate({ tags: tags.filter((_, j) => j !== i) })}>{t.t}<span aria-hidden> ×</span></button>)}
                <input className="cfg-in sm" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="+ etiqueta" aria-label="Nova etiqueta" onKeyDown={(e) => { stop(e); if (e.key === 'Enter') addTag(); }} onBlur={addTag} />
              </Field>
            </>
          )}
          {node.type === 'step' && (
            <>
              <Field icon="flag" label="Situação">
                <div className="cfg-seg">{(Object.keys(STEP_STATUS) as (keyof typeof STEP_STATUS)[]).map((s) => <button key={s} className={d.status === s ? 'on' : ''} onClick={() => onUpdate({ status: s })}>{STEP_STATUS[s]}</button>)}</div>
              </Field>
              <Field icon="users" label="Responsável">
                <select className="cfg-in" value={String(d.owner ?? '')} onChange={(e) => onUpdate({ owner: e.target.value })} onKeyDown={stop}>{Object.entries(people).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}</select>
              </Field>
              <Field icon="clock" label="Duração"><input className="cfg-in sm" type="number" min={0} defaultValue={Number(d.minutes ?? 0)} onKeyDown={stop} onBlur={(e) => onUpdate({ minutes: Math.max(0, Number(e.target.value) || 0) })} /><small className="t3">minutos</small></Field>
            </>
          )}
          {hasColor && (
            <Field icon="palette" label="Cor">
              <div className="cfg-colors">{COLORS.map((c) => <button key={c} title={COLOR_LABEL[c]} aria-label={COLOR_LABEL[c]} className={d.color === c ? 'on' : ''} style={{ background: `var(--c-${c}-ln)` }} onClick={() => onUpdate({ color: c })} />)}</div>
            </Field>
          )}
          <Field icon="lock" label="Travar">
            <button className={`cfg-sw${d.locked ? ' on' : ''}`} role="switch" aria-checked={!!d.locked} aria-label="Travar no lugar" onClick={() => onUpdate({ locked: !d.locked || undefined })}><i /></button>
            <small className="t3">{d.locked ? 'Não se move por engano' : 'Livre para mover'}</small>
          </Field>
        </div>
        <footer className="cfg-ft">
          <button className="btn sm" onClick={() => { onAct('edit'); onClose(); }}><Icon name="type" size={13} />Editar conteúdo</button>
          <button className="btn sm" onClick={() => { onAct('ai'); onClose(); }}><Icon name="spark" size={13} />Pedir à IA</button>
          <button className="btn sm p" style={{ marginLeft: 'auto' }} onClick={onClose}>Pronto</button>
        </footer>
      </motion.div>
    </>
  );
}
