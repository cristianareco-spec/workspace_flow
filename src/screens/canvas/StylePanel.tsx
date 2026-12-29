import { GradeEstilos } from '../../components/EstilosCard';
import { motion } from 'motion/react';
import { ROOM_USE_LABEL } from './furnish';
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useViewportStore } from '@xyflow/react';
import { Icon } from '../../components/ui';
import { Select } from '../../components/Select';
import type { IconName } from '../../components/icons';
import { ARROWHEADS, CORES_FORMA, COLOR_LABEL, FLOORS, WALLS, ROOM_SCALE, SHAPES, SHAPE_LABEL, type Arrowhead, type ColorName, type ShapeKind, type TramaNode, type WidgetData } from '../../data/types';
import { TECH_ICONS } from '../../data/techIcons';
import { roomArea } from './nodes';
import type { DrawDefaults } from '../../data/store';
import { ShapeGlyph } from './Chrome';
import { headPath } from './sketch';
import { RichFields } from './RichFields';
import { DataSourceRow } from './DataSourceRow';
import { LinhasJornada } from './JornadaPainel';

/** Que propriedades cada tipo aceita. */
const HAS = {
  ink: new Set(['shape', 'line', 'draw', 'text']),
  bg: new Set(['shape', 'note', 'table', 'lanes', 'room']),
  fill: new Set(['shape']),
  width: new Set(['shape', 'line', 'draw']),
  dash: new Set(['shape', 'line', 'draw']),
  rough: new Set(['shape', 'line']),
  edges: new Set(['shape']),
  arrow: new Set(['line']),
  size: new Set(['shape', 'text', 'line', 'note']),
  font: new Set(['shape', 'text', 'note', 'line']),
  align: new Set(['text', 'note']),
};
export const STYLEABLE = new Set(['shape', 'line', 'draw', 'text', 'note', 'table', 'lanes', 'jornada', 'room', 'opening', 'card', 'hub', 'app', 'group', 'pin', 'widget']);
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

const FLOOR_LABEL: Record<string, string> = { nenhum: 'Liso', piso: 'Cerâmica', madeira: 'Madeira', porcelanato: 'Porcelanato', marmore: 'Mármore', carpete: 'Carpete', cimento: 'Cimento queimado', grama: 'Grama', agua: 'Água / piscina' };
const WALL_LABEL: Record<string, string> = { solida: 'Alvenaria lisa', tijolo: 'Tijolo aparente', concreto: 'Concreto', vidro: 'Vidro', drywall: 'Drywall', sem: 'Sem parede (área aberta)' };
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

  const pop = usePopoverPlace(sel);
  return (
    <motion.aside ref={pop.ref} className="float style-panel pop nodrag nopan nowheel" aria-label="Propriedades"
      style={pop.style}
      initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ type: 'spring', stiffness: 520, damping: 38 }}
      onMouseDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <RichFields sel={sel} set={set} />
      {types.includes('shape') && sel.length <= 1 && (
        <Row label="Forma">
          <Select className="ghost sm" value={(v.shape as ShapeKind) ?? 'round'} label="Forma" minWidth={210} style={{ width: '100%' }}
            onChange={(k) => set({ shape: k })} options={SHAPES.map((k) => ({ value: k, label: SHAPE_LABEL[k], icon: <ShapeGlyph shape={k} size={16} /> }))} />
        </Row>
      )}
      {types.includes('shape') && sel.length <= 1 && (
        <>
          <Row label="Ícone">
            <Select className="ghost sm" value={(v.icon as string) || '-'} label="Ícone" minWidth={230} style={{ width: '100%' }}
              onChange={(k) => set({ icon: k === '-' ? undefined : k })}
              options={[{ value: '-', label: 'Sem ícone' }, ...Object.entries(TECH_ICONS).map(([k, t]) => ({ value: k, label: t.label, hint: t.group, icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: t.svg }} /> }))]} />
          </Row>
          {first && (
            <Row label="Detalhe (tecnologia, responsável…)">
              <input key={first.id} className="sp-input" defaultValue={(v.sub as string) ?? ''} placeholder="Ex.: PostgreSQL" onBlur={(e) => set({ sub: e.target.value.trim() || undefined })} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
            </Row>
          )}
        </>
      )}
      {types.includes('room') && (
        <>
          <Row label="Piso">
            {FLOORS.map((f) => (
              <Opt key={f} label={FLOOR_LABEL[f]} on={(v.floor ?? 'nenhum') === f} onClick={() => set({ floor: f })}>
                <span className={`sp-sw room-sw floor-${f}`} />
              </Opt>
            ))}
          </Row>
          <Row label="Móveis (planta humanizada)">
            <Opt label="Sem móveis" on={!v.furnish} onClick={() => set({ furnish: false })}><span className="sp-sw room-sw floor-piso" /></Opt>
            <Opt label="Mobiliado" on={!!v.furnish} onClick={() => set({ furnish: true })}><span className="sp-sw room-sw floor-madeira" /></Opt>
          </Row>
          {!!v.furnish && sel.length <= 1 && (
            <Row label="Tipo de cômodo">
              <Select className="ghost sm" value={(v.use as string) || '-'} label="Tipo de cômodo" minWidth={200} style={{ width: '100%' }}
                onChange={(k) => set({ use: k === '-' ? undefined : k })}
                options={[{ value: '-', label: 'Pelo nome do cômodo' }, ...Object.entries(ROOM_USE_LABEL).map(([k, t]) => ({ value: k, label: t }))]} />
            </Row>
          )}
          <Row label="Paredes">
            {WALLS.map((w) => (
              <Opt key={w} label={WALL_LABEL[w]} on={(v.wall ?? 'solida') === w} onClick={() => set({ wall: w })}>
                <span className={`sp-sw room-sw wall-sw wall-${w}`} />
              </Opt>
            ))}
          </Row>
          <Row label="Cor das paredes">
            {(['tinta', 'cinza', 'laranja', 'rosa', 'roxo', 'azul', 'verde', 'amarelo'] as const).map((c) => (
              <Opt key={c} label={c === 'tinta' ? 'Padrão' : COLOR_LABEL[c]} on={(v.wallColor ?? 'tinta') === c} onClick={() => set({ wallColor: c })}>
                <span className="sp-sw" style={{ background: c === 'tinta' ? 'var(--text)' : `var(--c-${c}-ln)` }} />
              </Opt>
            ))}
          </Row>
          <Row label={`Espessura da parede · ${(v.wallCm as number) ?? 15} cm`}>
            <input type="range" className="sp-range" min={5} max={40} step={1} value={(v.wallCm as number) ?? 15} aria-label="Espessura da parede" onChange={(e) => set({ wallCm: Number(e.target.value) })} />
          </Row>
          <Row label={`Pé-direito (vista 3D) · ${((v.height as number) ?? 2.7).toLocaleString('pt-BR')} m`}>
            <input type="range" className="sp-range" min={2.2} max={4.5} step={0.1} value={(v.height as number) ?? 2.7} aria-label="Pé-direito" onChange={(e) => set({ height: Number(e.target.value) })} />
          </Row>
          <Row label="Visualizar">
            <button className="sp-chip" onClick={() => window.dispatchEvent(new CustomEvent('trama:view3d'))}>Abrir vista 3D</button>
          </Row>
          <Row label={`Escala · ${(v.scale as number) || ROOM_SCALE} px = 1 m`}>
            <input type="range" className="sp-range" min={20} max={120} step={5} value={(v.scale as number) || ROOM_SCALE} aria-label="Escala" onChange={(e) => set({ scale: Number(e.target.value) })} />
          </Row>
          {(() => {
            const rooms = sel.filter((n) => n.type === 'room');
            const total = rooms.reduce((a, n) => a + roomArea(n.width ?? n.measured?.width ?? 200, n.height ?? n.measured?.height ?? 150, (n.data as { scale?: number }).scale || ROOM_SCALE), 0);
            return <Row label="Área"><span className="mono">{total.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m²{rooms.length > 1 ? ` em ${rooms.length} cômodos` : ''}</span></Row>;
          })()}
        </>
      )}
      {types.includes('opening') && (
        <>
          <Row label="Tipo">
            {(['porta', 'porta-dupla', 'correr', 'janela'] as const).map((k) => (
              <Opt key={k} label={{ porta: 'Porta', 'porta-dupla': 'Porta dupla', correr: 'Porta de correr', janela: 'Janela' }[k]} on={(v.kind ?? 'porta') === k} onClick={() => set({ kind: k })}>
                <G>{k === 'janela' ? <path d="M2 8h16M2 10h16M2 12h16" /> : k === 'correr' ? <path d="M2 12h9M9 15h9" /> : k === 'porta-dupla' ? <path d="M2 17V9M18 17V9M2 9a8 8 0 0 1 8 8M18 9a8 8 0 0 0-8 8" /> : <path d="M3 17V3M3 3a14 14 0 0 1 14 14" />}</G>
              </Opt>
            ))}
          </Row>
          <Row label="Direção">
            <Opt label="Girar 90°" onClick={() => set({ rot: ((((v.rot as number) ?? 0) + 90) % 360) })}><Icon name="reload" /></Opt>
            <Opt label="Inverter abertura" on={!!v.flip} onClick={() => set({ flip: !v.flip })}><Icon name="flip-h" /></Opt>
          </Row>
        </>
      )}
      {types.includes('widget') && sel.length === 1 && sel[0].type === 'widget' && (
        <Row label="Dados reais"><DataSourceRow id={sel[0].id} d={sel[0].data as unknown as WidgetData} /></Row>
      )}
      {types.includes('note') && !types.includes('card') && (
        <Row label="Estilo da nota">
          <GradeEstilos valor={v.accent as string | undefined} cor={(v.color as string | undefined) ?? 'amarelo'} sem={['lado']} onEscolher={(e) => set({ accent: e })} />
        </Row>
      )}
      {types.includes('card') && (
        <Row label="Estilo do card">
          <GradeEstilos valor={v.accent as string | undefined} cor={v.color as string | undefined} onEscolher={(e) => set({ accent: e, ...(!v.color && e ? { color: 'azul' } : {}) })} />
        </Row>
      )}
      {sel.length === 1 && types.includes('jornada') && <LinhasJornada id={sel[0].id} />}
      {types.includes('lanes') && (
        <Row label="Direção das raias">
          <Opt label="Horizontais" on={!v.vertical} onClick={() => set({ vertical: false })}><G><path d="M3 5h14M3 10h14M3 15h14" /></G></Opt>
          <Opt label="Verticais" on={!!v.vertical} onClick={() => set({ vertical: true })}><G><path d="M5 3v14M10 3v14M15 3v14" /></G></Opt>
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
          {CORES_FORMA.map((c) => (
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
          <Opt label="Cor cheia, letra branca" on={fill === 'forte'} onClick={() => set({ fill: 'forte', outline: undefined })}><G><rect x="3" y="3" width="14" height="14" rx="2" fill="currentColor" /><path d="M7 7.5h6M10 7.5V13" stroke="var(--surface)" strokeWidth="1.8" /></G></Opt>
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
          {types.includes('note') && (
            <Opt label="Automático: cresce com a nota" on={!v.size || v.size === 'auto'} onClick={() => set({ size: 'auto' })}><span className="sp-t">A</span></Opt>
          )}
          {(['s', 'm', 'l', 'xl'] as const).map((k, i) => (
            <Opt key={k} label={['Pequeno', 'Médio', 'Grande', 'Muito grande'][i]} on={(v.size ?? (first?.type === 'text' ? 'm' : first?.type === 'note' ? 'auto' : 's')) === k} onClick={() => set({ size: k })}><span className="sp-t">{['P', 'M', 'G', 'GG'][i]}</span></Opt>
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
            <Opt key={a} label={a === 'left' ? 'À esquerda' : a === 'center' ? 'Centralizado' : 'À direita'} on={(v.align ?? (first?.type === 'note' ? 'center' : 'left')) === a} onClick={() => set({ align: a })}>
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
            {!types.includes('jornada') && act('Espelhar na horizontal (Shift+H)', 'flip-h', 'flipx')}
            {!types.includes('jornada') && act('Espelhar na vertical (Shift+V)', 'flip-v', 'flipy')}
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

const COL = 232; // largura de uma coluna do painel
const GAP = 14; // distância do elemento
const EDGE = 10; // margem até a borda da tela
const BOTTOM = 84; // espaço da barra de ferramentas de baixo

/**
 * Posição do painel como pop-up ao lado da seleção: à direita se couber, senão à esquerda, senão
 * por cima. Nunca sai da tela: se o conteúdo for mais alto que a área visível, ele se divide em
 * colunas lado a lado em vez de criar barra de rolagem.
 */
function usePopoverPlace(sel: TramaNode[]) {
  const ref = useRef<HTMLElement>(null);
  const transform = useViewportStore((s) => s.transform);
  const ids = sel.map((n) => `${n.id}:${n.type}:${(n.data as { shape?: string }).shape ?? ''}`).join(',');
  const [style] = useState<CSSProperties>({ left: -9999, top: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.offsetParent as HTMLElement | null;
    if (!el || !host) return;
    const nodes = sel.filter((n) => n.type !== 'phase');
    const seen = new Set<HTMLElement>();
    const place = (pe = BOTTOM) => {
      const els = nodes.map((n) => document.querySelector<HTMLElement>(`.react-flow__node[data-id="${CSS.escape(n.id)}"]`)).filter((x): x is HTMLElement => !!x);
      for (const x of els) if (!seen.has(x)) { seen.add(x); ro.observe(x); mo.observe(x, { attributes: true, attributeFilter: ['style'] }); }
      const H = host.clientHeight, W = host.clientWidth;
      const avail = H - EDGE - pe;
      // Mede o conteúdo numa coluna só e decide quantas colunas precisa para caber na altura.
      el.style.columnCount = '1'; el.style.width = `${COL + 20}px`; el.style.maxHeight = 'none';
      const natural = el.scrollHeight;
      const cols = Math.min(3, Math.max(1, Math.ceil(natural / avail)));
      const width = cols * COL + (cols - 1) * 12 + 20;
      el.style.columnCount = String(cols); el.style.width = `${width}px`;
      const h = Math.min(el.scrollHeight, avail);
      el.style.maxHeight = `${avail}px`;
      const hb = host.getBoundingClientRect();
      // Caixa da seleção na tela, lida do próprio DOM (já considera zoom, rolagem e tamanho real).
      const rects = els.map((x) => x.getBoundingClientRect());
      let left = W - EDGE - width, top = 60;
      if (rects.length) {
        const x0 = Math.min(...rects.map((r) => r.left)) - hb.left, y0 = Math.min(...rects.map((r) => r.top)) - hb.top;
        const x1 = Math.max(...rects.map((r) => r.right)) - hb.left;
        if (x1 + GAP + width <= W - EDGE) left = x1 + GAP;
        else if (x0 - GAP - width >= EDGE) left = x0 - GAP - width;
        top = y0;
      }
      left = Math.max(EDGE, Math.min(W - EDGE - width, left));
      top = Math.max(EDGE, Math.min(H - pe - h, top));
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      // O aviso dos novelos mora embaixo, no meio: se o painel cair atrás dele, termina logo acima.
      const aviso = pe === BOTTOM ? document.querySelector('.ag-ilha-lugar')?.getBoundingClientRect() : undefined;
      if (aviso?.height && left + width > aviso.left - hb.left - EDGE && left < aviso.right - hb.left + EDGE && top + h > aviso.top - hb.top - EDGE) place(H - (aviso.top - hb.top) + EDGE);
    };
    let raf = 0;
    const again = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => place()); };
    const ro = new ResizeObserver(again);
    ro.observe(host);
    const mo = new MutationObserver(again);
    mo.observe(el, { childList: true, subtree: true });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    place();
    again();
    return () => { ro.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); };
  }, [ids, transform]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ref, style };
}
