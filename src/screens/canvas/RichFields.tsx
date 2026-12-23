/** Campos do painel de propriedades para os cards ricos (card, hub, app, grupo, pin e widget). */
import type { ReactNode } from 'react';
import { Select } from '../../components/Select';
import { APP_KINDS, COLORS, COLOR_LABEL, PIN_CATS, WIDGET_KINDS, type CardTag, type ColorName, type TramaNode } from '../../data/types';
import { TECH_ICONS } from '../../data/techIcons';
import { PIN_LABEL, appMeta, rowsText, parseRows } from './nodes2';

export const RICH = new Set(['card', 'hub', 'app', 'group', 'pin', 'widget']);

const APP_LABEL: Record<string, string> = { email: 'E-mail', planilha: 'Planilha', documento: 'Documento', chat: 'Chat', kanban: 'Kanban', navegador: 'Navegador', codigo: 'Código', terminal: 'Terminal', painel: 'Painel de KPIs' };
const WIDGET_LABEL: Record<string, string> = { operacao: 'Painel de operação', metrica: 'Métrica', barras: 'Barras', linha: 'Linha', medidor: 'Medidor', interruptor: 'Interruptor', nivel: 'Nível (controle deslizante)', status: 'Lista de status', anel: 'Anel de meta', ranking: 'Ranking', pessoa: 'Cartão de pessoa', cartaz: 'Cartaz', midia: 'Mídia', cultivos: 'Cultivos', funil: 'Funil', persona: 'Persona', calendario: 'Calendário', rosca: 'Rosca (partes do todo)', agenda: 'Tarefas e eventos', habito: 'Hábito da semana', mes: 'Calendário do mês', dia: 'Resumo do dia' };

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="sp-row"><div className="sp-lb">{label}</div><div className="sp-ctl">{children}</div></div>;
}
function Txt({ id, value, placeholder, onDone, area, rows = 3 }: { id: string; value: string; placeholder?: string; onDone: (v: string) => void; area?: boolean; rows?: number }) {
  const common = {
    className: 'sp-input', defaultValue: value, placeholder,
    onBlur: (e: { target: { value: string } }) => { if (e.target.value !== value) onDone(e.target.value); },
  };
  return area
    ? <textarea key={id + value} {...common} rows={rows} style={{ height: 'auto', padding: '6px 8px', resize: 'vertical', fontFamily: 'var(--mono)', lineHeight: '16px' }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.target as HTMLTextAreaElement).blur(); }} />
    : <input key={id + value} {...common} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />;
}
const iconOptions = (none = 'Sem ícone') => [{ value: '-', label: none }, ...Object.entries(TECH_ICONS).map(([k, t]) => ({
  value: k, label: t.label, hint: t.group,
  icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: t.svg }} />,
}))];
function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button className={`sp-tg${on ? ' on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}><i />{label}</button>
  );
}
/** Paleta de cores de destaque (linha); `extra` acrescenta acento ou "sem cor". */
function Swatches({ value, onPick, extra }: { value?: string; onPick: (c: string | undefined) => void; extra?: 'acento' | 'none' }) {
  return (
    <>
      {extra === 'acento' && <button className={`sp-opt${!value || value === 'acento' ? ' on' : ''}`} aria-label="Destaque" title="Destaque" onClick={() => onPick('acento')}><span className="sp-sw" style={{ background: 'var(--accent)' }} /></button>}
      {extra === 'none' && <button className={`sp-opt${!value ? ' on' : ''}`} aria-label="Sem cor" title="Sem cor" onClick={() => onPick(undefined)}><span className="sp-sw" style={{ background: 'var(--surface)', backgroundImage: 'linear-gradient(135deg, transparent 45%, var(--crit) 45%, var(--crit) 55%, transparent 55%)' }} /></button>}
      {COLORS.filter((c) => c !== 'branco').map((c) => (
        <button key={c} className={`sp-opt${value === c ? ' on' : ''}`} aria-label={COLOR_LABEL[c]} title={COLOR_LABEL[c]} onClick={() => onPick(c)}><span className="sp-sw" style={{ background: `var(--c-${c}-ln)` }} /></button>
      ))}
    </>
  );
}
const TAG_COLORS = COLORS.filter((c) => c !== 'branco');
const hashC = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return TAG_COLORS[Math.abs(h) % TAG_COLORS.length]; };
/** "UX:roxo, Backend" → etiquetas; sem cor, mantém a anterior ou escolhe uma pela palavra. */
export function parseTags(txt: string, prev: CardTag[] = []): CardTag[] {
  return txt.split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
    const [t, c] = x.split(':').map((y) => y.trim());
    const col = (COLORS as readonly string[]).includes(c ?? '') ? (c as ColorName) : prev.find((p) => p.t === t)?.c ?? hashC(t);
    return { t, c: col };
  });
}
const nums = (s: string) => s.split(/[;,\s]+/).map((x) => Number(x.replace(',', '.'))).filter((n) => Number.isFinite(n));
const num = (s: string) => { const n = Number(s.replace(',', '.')); return Number.isFinite(n) && s.trim() !== '' ? n : undefined; };

export function RichFields({ sel, set }: { sel: TramaNode[]; set: (patch: Record<string, unknown>) => void }) {
  const first = sel.find((n) => RICH.has(n.type!));
  if (!first) return null;
  const kinds = new Set(sel.filter((n) => RICH.has(n.type!)).map((n) => n.type));
  if (kinds.size > 1) {
    // Tipos diferentes: só a cor vale para todos.
    return <Row label="Cor"><Swatches value={(first.data as { color?: string }).color} onPick={(c) => set({ color: c })} extra="none" /></Row>;
  }
  const one = sel.length === 1;
  const v = first.data as Record<string, unknown>;
  const id = first.id;
  const t = first.type;
  const icon = (label = 'Ícone', none?: string) => (
    <Row label={label}>
      <Select className="ghost sm" value={(v.icon as string) || '-'} label={label} minWidth={230} style={{ width: '100%' }} onChange={(k) => set({ icon: k === '-' ? undefined : k })} options={iconOptions(none)} />
    </Row>
  );
  if (t === 'card') {
    return (
      <>
        {one && <Row label="Título"><Txt id={id} value={(v.title as string) ?? ''} onDone={(x) => set({ title: x.trim() || 'Card' })} /></Row>}
        {one && <Row label="Descrição"><Txt id={id} area value={(v.text as string) ?? ''} placeholder="Objetivo, escopo, próxima ação…" onDone={(x) => set({ text: x || undefined })} /></Row>}
        {icon()}
        <Row label="Cor"><Swatches value={v.color as string} onPick={(c) => set({ color: c })} extra="none" /></Row>
        <Row label="Aparência">
          <Toggle on={!!v.dark} label="Escuro" onChange={(x) => set({ dark: x || undefined })} />
        </Row>
        {one && <Row label="Status"><Txt id={id} value={(v.status as string) ?? ''} placeholder="Em andamento" onDone={(x) => set({ status: x.trim() || undefined })} /></Row>}
        {!!v.status && <Row label="Cor do status"><Swatches value={(v.statusColor as string) ?? 'verde'} onPick={(c) => set({ statusColor: c })} /></Row>}
        {one && <Row label="Etiquetas (vírgula · nome:cor)"><Txt id={id} value={((v.tags as CardTag[]) ?? []).map((g) => g.t).join(', ')} placeholder="UX, Backend:azul" onDone={(x) => set({ tags: parseTags(x, (v.tags as CardTag[]) ?? []) })} /></Row>}
        {one && <Row label="Pessoas (vírgula)"><Txt id={id} value={((v.people as string[]) ?? []).join(', ')} placeholder="Ana Souza, Bruno" onDone={(x) => set({ people: x.split(',').map((y) => y.trim()).filter(Boolean) })} /></Row>}
        <Row label="Prioridade">
          {(['-', 'baixa', 'media', 'alta'] as const).map((p) => (
            <button key={p} className={`sp-chip${(v.priority ?? '-') === p ? ' on' : ''}`} onClick={() => set({ priority: p === '-' ? undefined : p })}>{{ '-': 'Nenhuma', baixa: 'Baixa', media: 'Média', alta: 'Alta' }[p]}</button>
          ))}
        </Row>
        {one && (
          <Row label="Comentários · anexos">
            <div className="row" style={{ gap: 6, flexWrap: 'nowrap', width: '100%' }}>
              <Txt id={id + 'c'} value={String(v.comments ?? 0)} onDone={(x) => set({ comments: Math.max(0, Math.round(num(x) ?? 0)) })} />
              <Txt id={id + 'f'} value={String(v.files ?? 0)} onDone={(x) => set({ files: Math.max(0, Math.round(num(x) ?? 0)) })} />
            </div>
          </Row>
        )}
      </>
    );
  }
  if (t === 'hub') {
    return (
      <>
        {one && <Row label="Título"><Txt id={id} value={(v.title as string) ?? ''} onDone={(x) => set({ title: x.trim() || 'Hub' })} /></Row>}
        {one && <Row label="Subtítulo"><Txt id={id} value={(v.sub as string) ?? ''} onDone={(x) => set({ sub: x.trim() || undefined })} /></Row>}
        {icon()}
        <Row label="Cor"><Swatches value={v.color as string} onPick={(c) => set({ color: c })} extra="acento" /></Row>
        <Row label="Formato">
          {(['circulo', 'hexagono', 'quadrado'] as const).map((s) => (
            <button key={s} className={`sp-chip${(v.shape ?? 'circulo') === s ? ' on' : ''}`} onClick={() => set({ shape: s })}>{{ circulo: 'Círculo', hexagono: 'Hexágono', quadrado: 'Quadrado' }[s]}</button>
          ))}
        </Row>
        <Row label="Efeito"><Toggle on={v.glow !== false} label="Brilho" onChange={(x) => set({ glow: x })} /></Row>
      </>
    );
  }
  if (t === 'app') {
    return (
      <>
        <Row label="Aplicativo">
          <Select className="ghost sm" value={(v.app as string) ?? 'documento'} label="Aplicativo" minWidth={200} style={{ width: '100%' }}
            onChange={(k) => set({ app: k })} options={APP_KINDS.map((k) => ({ value: k, label: APP_LABEL[k] }))} />
        </Row>
        {one && <Row label="Título da janela"><Txt id={id} value={(v.title as string) ?? ''} onDone={(x) => set({ title: x.trim() || appMeta(v.app as string).label })} /></Row>}
        {one && <Row label="Conteúdo (duplo clique no card também edita)"><Txt id={id} area rows={6} value={(v.content as string) ?? ''} onDone={(x) => set({ content: x })} /></Row>}
        <Row label="Cor de destaque"><Swatches value={v.color as string} onPick={(c) => set({ color: c })} extra="none" /></Row>
      </>
    );
  }
  if (t === 'group') {
    return (
      <>
        {one && <Row label="Título"><Txt id={id} value={(v.title as string) ?? ''} onDone={(x) => set({ title: x.trim() || 'Grupo' })} /></Row>}
        {icon()}
        <Row label="Cor"><Swatches value={(v.color as string) ?? 'azul'} onPick={(c) => set({ color: c })} /></Row>
        {one && <Row label="Itens (nome | detalhe)"><Txt id={id} area rows={5} value={rowsText((v.rows as never) ?? [])} onDone={(x) => set({ rows: parseRows(x) })} /></Row>}
        <Row label="Exibição"><Toggle on={!v.collapsed} label="Mostrar itens" onChange={(x) => set({ collapsed: !x || undefined })} /></Row>
      </>
    );
  }
  if (t === 'pin') {
    return (
      <>
        {one && <Row label="Nome"><Txt id={id} value={(v.label as string) ?? ''} placeholder="Luz da sala" onDone={(x) => set({ label: x.trim() || undefined })} /></Row>}
        <Row label="Categoria">
          <Select className="ghost sm" value={(v.cat as string) ?? 'geral'} label="Categoria" minWidth={180} style={{ width: '100%' }}
            onChange={(k) => set({ cat: k, color: undefined })} options={PIN_CATS.map((k) => ({ value: k, label: PIN_LABEL[k] }))} />
        </Row>
        {icon('Ícone', 'Da categoria')}
        <Row label="Cor"><Swatches value={v.color as string} onPick={(c) => set({ color: c })} extra="none" /></Row>
        {one && <Row label="Estado"><Txt id={id} value={(v.status as string) ?? ''} placeholder="64% · 22°C · trancada" onDone={(x) => set({ status: x.trim() || undefined })} /></Row>}
        <Row label="Ligado"><Toggle on={v.on !== false} label={v.on !== false ? 'Ligado' : 'Desligado'} onChange={(x) => set({ on: x })} /></Row>
      </>
    );
  }
  // widget
  const k = (v.kind as string) ?? 'metrica';
  return (
    <>
      <Row label="Tipo de widget">
        <Select className="ghost sm" value={k} label="Tipo de widget" minWidth={210} style={{ width: '100%' }}
          onChange={(x) => set({ kind: x })} options={WIDGET_KINDS.map((x) => ({ value: x, label: WIDGET_LABEL[x] }))} />
      </Row>
      {one && <Row label="Título"><Txt id={id} value={(v.title as string) ?? ''} onDone={(x) => set({ title: x.trim() || 'Widget' })} /></Row>}
      {icon()}
      <Row label="Cor"><Swatches value={v.color as string} onPick={(c) => set({ color: c })} extra="acento" /></Row>
      {one && (k === 'metrica' || k === 'medidor' || k === 'nivel') && (
        <Row label="Valor · unidade">
          <div className="row" style={{ gap: 6, flexWrap: 'nowrap', width: '100%' }}>
            <Txt id={id + 'v'} value={String(v.value ?? '')} onDone={(x) => set({ value: num(x) ?? 0 })} />
            <Txt id={id + 'u'} value={(v.unit as string) ?? ''} placeholder="%, °C, kWh" onDone={(x) => set({ unit: x.trim() || undefined })} />
          </div>
        </Row>
      )}
      {one && (k === 'medidor' || k === 'nivel') && (
        <Row label="Mínimo · máximo">
          <div className="row" style={{ gap: 6, flexWrap: 'nowrap', width: '100%' }}>
            <Txt id={id + 'a'} value={String(v.min ?? 0)} onDone={(x) => set({ min: num(x) ?? 0 })} />
            <Txt id={id + 'b'} value={String(v.max ?? 100)} onDone={(x) => set({ max: num(x) ?? 100 })} />
          </div>
        </Row>
      )}
      {one && (k === 'metrica' || k === 'barras' || k === 'linha') && <Row label="Série de valores"><Txt id={id} value={((v.values as number[]) ?? []).join(', ')} placeholder="12, 18, 15, 30" onDone={(x) => set({ values: nums(x) })} /></Row>}
      {one && (k === 'barras' || k === 'linha') && <Row label="Rótulos (vírgula)"><Txt id={id} value={((v.labels as string[]) ?? []).join(', ')} placeholder="Seg, Ter, Qua" onDone={(x) => set({ labels: x.split(',').map((y) => y.trim()).filter(Boolean) })} /></Row>}
      {one && (k === 'metrica' || k === 'linha') && <Row label="Variação"><Txt id={id} value={(v.trend as string) ?? ''} placeholder="+12%" onDone={(x) => set({ trend: x.trim() || undefined })} /></Row>}
      {one && (k === 'medidor' || k === 'interruptor' || k === 'metrica') && <Row label="Legenda"><Txt id={id} value={(v.sub as string) ?? ''} onDone={(x) => set({ sub: x.trim() || undefined })} /></Row>}
      {k === 'interruptor' && <Row label="Estado"><Toggle on={!!v.on} label={v.on ? 'Ligado' : 'Desligado'} onChange={(x) => set({ on: x })} /></Row>}
      {one && k === 'status' && (
        <Row label="Itens (nome | valor | status)">
          <Txt id={id} area rows={5} placeholder="checkout-api | 980 ms | Alerta" value={((v.items as { t: string; s?: string; v?: string }[]) ?? []).map((i) => [i.t, i.v ?? '', i.s ?? ''].join(' | ').replace(/( \| )+$/, '')).join('\n')}
            onDone={(x) => set({ items: x.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [a, b, c] = l.split('|').map((y) => y.trim()); return { t: a, ...(b ? { v: b } : {}), ...(c ? { s: c } : {}) }; }) })} />
        </Row>
      )}
    </>
  );
}
