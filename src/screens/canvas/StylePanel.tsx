import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import type { IconName } from '../../components/icons';
import { ARROWHEADS, COLORS, COLOR_LABEL, SHAPES, SHAPE_LABEL, type Arrowhead, type ColorName, type ShapeKind, type TramaNode } from '../../data/types';
import type { DrawDefaults } from '../../data/store';
import { ShapeGlyph } from './Chrome';
import { headPath } from './sketch';

/** Que propriedades cada tipo aceita. */
const HAS = {
  ink: new Set(['shape', 'line', 'draw', 'text']),
  bg: new Set(['shape', 'note']),
  fill: new Set(['shape']),
  width: new Set(['shape', 'line', 'draw']),
  dash: new Set(['shape', 'line', 'draw']),
  rough: new Set(['shape', 'line']),
  edges: new Set(['shape']),
  arrow: new Set(['line']),
  size: new Set(['shape', 'text', 'line']),
  font: new Set(['shape', 'text', 'note', 'line']),
  align: new Set(['text', 'note']),
};
export const STYLEABLE = new Set(['shape', 'line', 'draw', 'text', 'note']);
const TOOL_TYPE: Record<string, string> = { r: 'shape', a: 'line', l: 'line', p: 'draw', t: 'text', n: 'note' };
export const panelTypes = (sel: TramaNode[], tool: string) =>
  sel.length ? [...new Set(sel.filter((n) => STYLEABLE.has(n.type!)).map((n) => n.type!))] : TOOL_TYPE[tool] ? [TOOL_TYPE[tool]] : [];

export type ArrangeAction =
  | 'front' | 'back' | 'forward' | 'backward' | 'al' | 'ach' | 'ar' | 'at' | 'acv' | 'ab' | 'dh' | 'dv'
  | 'group' | 'ungroup' | 'lock' | 'unlock' | 'flipx' | 'flipy' | 'duplicate' | 'delete' | 'copystyle' | 'pastestyle' | 'library';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="sp-row"><div className="sp-lb">{label}</div><div className="sp-ctl">{children}</div></div>;
}
function Opt({ on, label, onClick, children }: { on?: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <span className="tt">
      <button className={`sp-opt${on ? ' on' : ''}`} aria-label={label} aria-pressed={!!on} onClick={onClick}>{children}</button>
      <span className="tip" style={{ bottom: 'auto', top: 'calc(100% + 6px)' }}><span className="tipb">{label}</span></span>
    </span>
  );
}
const G = ({ children, w = 20 }: { children: ReactNode; w?: number }) => (
  <svg width={w} height={w} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
function HeadGlyph({ kind, start }: { kind: Arrowhead; start?: boolean }) {
  const hp = headPath(kind, start ? [3, 10] : [17, 10], start ? Math.PI : 0, 1);
  return (
    <G><path d={start ? 'M3 10 H18' : 'M2 10 H17'} />{hp && <path d={hp.d} fill={hp.filled ? 'currentColor' : 'none'} />}</G>
  );
}

const INKS = ['tinta', 'acento', 'azul', 'verde', 'vermelho', 'laranja', 'roxo', 'rosa', 'amarelo', 'cinza'] as const;
const inkSw = (c: string) => (c === 'tinta' ? 'var(--text)' : c === 'acento' ? 'var(--accent)' : `var(--c-${c === 'vermelho' ? 'rosa' : c}-fg)`);
const ARROW_LABEL: Record<Arrowhead, string> = { none: 'Sem ponta', arrow: 'Seta', triangle: 'Triângulo', dot: 'Ponto', bar: 'Barra', diamond: 'Losango' };

/**
 * Painel de propriedades: muda o estilo do que está selecionado e também o padrão dos próximos
 * elementos desenhados. Embaixo, organização: camadas, alinhar, distribuir, agrupar, travar e espelhar.
 */
export function StylePanel({ sel, tool, defaults, onStyle, onAct, hasStyleClip }: {
  sel: TramaNode[]; tool: string; defaults: DrawDefaults;
  onStyle: (patch: Record<string, unknown>) => void; onAct: (a: ArrangeAction) => void; hasStyleClip: boolean;
}) {
  const types = panelTypes(sel, tool);
  const has = (k: keyof typeof HAS) => types.some((t) => HAS[k].has(t));
  const first = sel.find((n) => STYLEABLE.has(n.type!));
  const v = { ...defaults, ...(first?.data as Record<string, unknown> | undefined) } as Record<string, unknown>;
  const ink = (v.ink ?? (first?.type === 'text' ? v.color : first?.type === 'draw' ? v.color : undefined) ?? 'tinta') as string;
  const fill = (v.fill ?? (v.outline ? 'none' : 'solid')) as string;
  const rough = (v.rough ?? (v.sketch ? 1 : 0)) as number;
  const width = (v.strokeWidth ?? (first?.type === 'line' || first?.type === 'draw' ? 2 : 1)) as number;
  const many = sel.length > 1;
  const locked = sel.length > 0 && sel.every((n) => (n.data as { locked?: boolean }).locked);
  const grouped = sel.length > 1 && sel.every((n) => (n.data as { group?: string }).group && (n.data as { group?: string }).group === (sel[0].data as { group?: string }).group);
  const set = (patch: Record<string, unknown>) => onStyle(patch);
  const act = (label: string, icon: IconName, a: ArrangeAction, danger?: boolean) => (
    <span className="tt" key={a}>
      <button className="sp-opt" aria-label={label} onClick={() => onAct(a)} style={danger ? { color: 'var(--crit)' } : undefined}><Icon name={icon} /></button>
      <span className="tip" style={{ bottom: 'auto', top: 'calc(100% + 6px)' }}><span className="tipb">{label}</span></span>
    </span>
  );

  return (
    <motion.aside className="float style-panel nodrag nopan" aria-label="Propriedades"
      initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ type: 'spring', stiffness: 460, damping: 36 }}
      onMouseDown={(e) => e.stopPropagation()}>
      {types.includes('shape') && sel.length <= 1 && (
        <Row label="Forma">
          <Select className="ghost sm" value={(v.shape as ShapeKind) ?? 'round'} label="Forma" minWidth={210} style={{ width: '100%' }}
            onChange={(k) => set({ shape: k })} options={SHAPES.map((k) => ({ value: k, label: SHAPE_LABEL[k], icon: <ShapeGlyph shape={k} size={16} /> }))} />
        </Row>
      )}
      {has('ink') && (
        <Row label="Traço">
          {INKS.map((c) => (
            <Opt key={c} label={c === 'tinta' ? 'Tinta' : c === 'acento' ? 'Destaque' : c === 'vermelho' ? 'Vermelho' : COLOR_LABEL[c as ColorName]} on={ink === (c === 'vermelho' ? 'rosa' : c)} onClick={() => set({ ink: c === 'vermelho' ? 'rosa' : c })}>
              <span className="sp-sw" style={{ background: inkSw(c) }} />
            </Opt>
          ))}
        </Row>
      )}
      {has('bg') && (
        <Row label="Fundo">
          {COLORS.map((c) => (
            <Opt key={c} label={COLOR_LABEL[c]} on={(v.color ?? (first?.type === 'note' ? 'amarelo' : 'branco')) === c} onClick={() => set({ color: c, ...(fill === 'none' && first?.type === 'shape' ? { fill: 'solid', outline: undefined } : {}) })}>
              <span className={`sp-sw c-${c}`} style={{ background: 'var(--cbg)', borderColor: 'var(--cbd)' }} />
            </Opt>
          ))}
        </Row>
      )}
      {has('fill') && (
        <Row label="Preenchimento">
          <Opt label="Sem fundo" on={fill === 'none'} onClick={() => set({ fill: 'none', outline: undefined })}><G><rect x="3" y="3" width="14" height="14" rx="2" strokeDasharray="2 2.4" /></G></Opt>
          <Opt label="Hachura" on={fill === 'hachure'} onClick={() => set({ fill: 'hachure', outline: undefined })}><G><rect x="3" y="3" width="14" height="14" rx="2" /><path d="M4 12 12 4M7 16 16 7M4 8l4-4M11 16l5-5" /></G></Opt>
          <Opt label="Hachura cruzada" on={fill === 'cross-hatch'} onClick={() => set({ fill: 'cross-hatch', outline: undefined })}><G><rect x="3" y="3" width="14" height="14" rx="2" /><path d="M4 12 12 4M7 16 16 7M8 4l8 8M4 8l8 8" /></G></Opt>
          <Opt label="Sólido" on={fill === 'solid'} onClick={() => set({ fill: 'solid', outline: undefined })}><G><rect x="3" y="3" width="14" height="14" rx="2" fill="currentColor" /></G></Opt>
          <Opt label="Pontos" on={fill === 'dots'} onClick={() => set({ fill: 'dots', outline: undefined })}><G><rect x="3" y="3" width="14" height="14" rx="2" /><path d="M7 7h.01M10 7h.01M13 7h.01M7 10h.01M10 10h.01M13 10h.01M7 13h.01M10 13h.01M13 13h.01" strokeWidth="2.2" /></G></Opt>
          <Opt label="Zigue-zague" on={fill === 'zigzag'} onClick={() => set({ fill: 'zigzag', outline: undefined })}><G><rect x="3" y="3" width="14" height="14" rx="2" /><path d="M5 8l2.5-3 2.5 3 2.5-3 2.5 3M5 14l2.5-3 2.5 3 2.5-3 2.5 3" /></G></Opt>
        </Row>
      )}
      {has('width') && (
        <Row label="Espessura">
          {([1, 2, 4] as const).map((w) => (
            <Opt key={w} label={w === 1 ? 'Fino' : w === 2 ? 'Médio' : 'Grosso'} on={width === w} onClick={() => set({ strokeWidth: w, stroke: undefined })}><G><path d="M3 10h14" strokeWidth={w === 1 ? 1.2 : w === 2 ? 2.4 : 4} /></G></Opt>
          ))}
        </Row>
      )}
      {has('dash') && (
        <Row label="Estilo do traço">
          <Opt label="Contínuo" on={(v.strokeStyle ?? 'solid') === 'solid'} onClick={() => set({ strokeStyle: 'solid' })}><G><path d="M3 10h14" /></G></Opt>
          <Opt label="Tracejado" on={v.strokeStyle === 'dashed'} onClick={() => set({ strokeStyle: 'dashed' })}><G><path d="M3 10h14" strokeDasharray="4 3" /></G></Opt>
          <Opt label="Pontilhado" on={v.strokeStyle === 'dotted'} onClick={() => set({ strokeStyle: 'dotted' })}><G><path d="M3 10h14" strokeDasharray="0.1 3.4" strokeWidth="2.2" /></G></Opt>
        </Row>
      )}
      {has('rough') && (
        <Row label="Traço à mão">
          <Opt label="Preciso (arquiteto)" on={rough === 0} onClick={() => set({ rough: 0, sketch: undefined })}><G><path d="M3 14c3-6 6-8 14-8" /></G></Opt>
          <Opt label="Rascunho (artista)" on={rough === 1} onClick={() => set({ rough: 1, sketch: undefined })}><G><path d="M3 14c3-5 6-8 14-8M3 13c3-6 7-7 14-8" /></G></Opt>
          <Opt label="Bem solto (cartunista)" on={rough === 2} onClick={() => set({ rough: 2, sketch: undefined })}><G><path d="M3 15c2-6 7-9 14-8M3 12c4-4 6-7 13-7M4 14c3-3 5-8 12-7" /></G></Opt>
        </Row>
      )}
      {has('edges') && (
        <Row label="Cantos">
          <Opt label="Retos" on={v.edges === 'sharp' || (v.edges == null && v.shape === 'rect')} onClick={() => set({ edges: 'sharp' })}><G><path d="M4 16V4h12" /></G></Opt>
          <Opt label="Arredondados" on={v.edges === 'round' || (v.edges == null && v.shape !== 'rect')} onClick={() => set({ edges: 'round' })}><G><path d="M4 16V10a6 6 0 0 1 6-6h6" /></G></Opt>
        </Row>
      )}
      {has('arrow') && (
        <>
          <Row label="Tipo de seta">
            <Opt label="Reta" on={(v.shape ?? v.lineShape ?? 'straight') === 'straight'} onClick={() => set({ shape: 'straight', lineShape: 'straight' })}><G><path d="M3 16 17 4" /></G></Opt>
            <Opt label="Curva" on={(v.shape ?? v.lineShape) === 'curve'} onClick={() => set({ shape: 'curve', lineShape: 'curve' })}><G><path d="M3 16C6 4 12 16 17 4" /></G></Opt>
            <Opt label="Cotovelo" on={(v.shape ?? v.lineShape) === 'elbow'} onClick={() => set({ shape: 'elbow', lineShape: 'elbow' })}><G><path d="M3 16h7V4h7" /></G></Opt>
          </Row>
          <Row label="Pontas">
            <div className="row" style={{ gap: 6, flexWrap: 'nowrap', width: '100%' }}>
              <Select className="ghost sm" label="Ponta inicial" value={(v.start as Arrowhead) ?? 'none'} minWidth={170} style={{ flex: 1 }}
                onChange={(k) => set({ start: k })} options={ARROWHEADS.map((k) => ({ value: k, label: ARROW_LABEL[k], icon: <HeadGlyph kind={k} start /> }))} />
              <Select className="ghost sm" label="Ponta final" value={(v.end as Arrowhead) ?? 'arrow'} minWidth={170} style={{ flex: 1 }}
                onChange={(k) => set({ end: k })} options={ARROWHEADS.map((k) => ({ value: k, label: ARROW_LABEL[k], icon: <HeadGlyph kind={k} /> }))} />
            </div>
          </Row>
        </>
      )}
      {has('size') && (
        <Row label="Tamanho do texto">
          {(['s', 'm', 'l', 'xl'] as const).map((k, i) => (
            <Opt key={k} label={['Pequeno', 'Médio', 'Grande', 'Muito grande'][i]} on={(v.size ?? (first?.type === 'text' ? 'm' : 's')) === k} onClick={() => set({ size: k })}><span className="sp-t">{['P', 'M', 'G', 'GG'][i]}</span></Opt>
          ))}
        </Row>
      )}
      {has('font') && (
        <Row label="Fonte">
          <Opt label="À mão" on={v.font === 'hand'} onClick={() => set({ font: 'hand' })}><span className="sp-t f-hand" style={{ fontSize: 15 }}>Aa</span></Opt>
          <Opt label="Normal" on={!v.font || v.font === 'sans'} onClick={() => set({ font: 'sans' })}><span className="sp-t">Aa</span></Opt>
          <Opt label="Código" on={v.font === 'mono'} onClick={() => set({ font: 'mono' })}><span className="sp-t f-mono">{'</>'}</span></Opt>
        </Row>
      )}
      {has('align') && (
        <Row label="Alinhamento">
          {(['left', 'center', 'right'] as const).map((a) => (
            <Opt key={a} label={a === 'left' ? 'À esquerda' : a === 'center' ? 'Centralizado' : 'À direita'} on={(v.align ?? 'left') === a} onClick={() => set({ align: a })}>
              <G>{a === 'left' ? <path d="M3 5h14M3 10h9M3 15h12" /> : a === 'center' ? <path d="M3 5h14M5.5 10h9M4 15h12" /> : <path d="M3 5h14M8 10h9M5 15h12" />}</G>
            </Opt>
          ))}
        </Row>
      )}
      {types.length > 0 && (
        <Row label={`Opacidade · ${Math.round((v.opacity as number | undefined) ?? 100)}`}>
          <input type="range" className="sp-range" min={10} max={100} step={5} value={(v.opacity as number | undefined) ?? 100} aria-label="Opacidade" onChange={(e) => set({ opacity: Number(e.target.value) })} />
        </Row>
      )}
      {sel.length > 0 && (
        <>
          <Row label="Camadas">
            {act('Enviar para trás de tudo', 'to-back', 'back')}
            {act('Enviar para trás', 'z-down', 'backward')}
            {act('Trazer para frente', 'z-up', 'forward')}
            {act('Trazer para frente de tudo', 'front', 'front')}
          </Row>
          {many && (
            <Row label="Alinhar">
              {act('Alinhar à esquerda', 'align-l', 'al')}{act('Centralizar na horizontal', 'align-ch', 'ach')}{act('Alinhar à direita', 'align-r', 'ar')}
              {act('Alinhar ao topo', 'align-t', 'at')}{act('Centralizar na vertical', 'align-cv', 'acv')}{act('Alinhar à base', 'align-b', 'ab')}
              {sel.length > 2 && <>{act('Distribuir na horizontal', 'dist-h', 'dh')}{act('Distribuir na vertical', 'dist-v', 'dv')}</>}
            </Row>
          )}
          <Row label="Ações">
            {act('Duplicar (Ctrl+D)', 'copy', 'duplicate')}
            {many && (grouped ? act('Desagrupar (Ctrl+Shift+G)', 'ungroup', 'ungroup') : act('Agrupar (Ctrl+G)', 'group', 'group'))}
            {locked ? act('Destravar (Ctrl+Shift+L)', 'unlock', 'unlock') : act('Travar (Ctrl+Shift+L)', 'lock', 'lock')}
            {act('Espelhar na horizontal (Shift+H)', 'flip-h', 'flipx')}
            {act('Espelhar na vertical (Shift+V)', 'flip-v', 'flipy')}
            {act('Copiar estilo (Ctrl+Alt+C)', 'palette', 'copystyle')}
            {hasStyleClip && act('Colar estilo (Ctrl+Alt+V)', 'check', 'pastestyle')}
            {act('Adicionar à biblioteca', 'library', 'library')}
            {act('Excluir', 'trash', 'delete', true)}
          </Row>
        </>
      )}
    </motion.aside>
  );
}
