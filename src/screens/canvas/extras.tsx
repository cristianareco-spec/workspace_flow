import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { getNodesBounds, getViewportForBounds } from '@xyflow/react';
import { toBlob, toSvg } from 'html-to-image';
import { Icon } from '../../components/ui';
import { useTrama, type LibItem } from '../../data/store';
import { desktop, type ProjectScan } from '../../platform';
import type { TramaEdge, TramaNode } from '../../data/types';
import { sizeOf, absOf } from './arrange';
import { useDesenharTudo } from './context';
import { mermaidFile, toDrawio, toPdf } from './exporters';
import { TEMPLATES, TEMPLATE_CATS, buildTemplate, type Template } from './templates';
import { projectTemplate } from '../../data/devProject';
import { importarProjeto } from '../../components/ProjetoLoader';
import { useFio } from './fio/estado';

/* ---------- Exportar imagem (PNG, SVG, copiar) ---------- */
type Scope = 'all' | 'sel';
/** Elementos de edição que não entram na imagem. */
const SKIP = ['react-flow__resize-control', 'react-flow__handle', 'line-pt', 'react-flow__node-toolbar', 'react-flow__nodesselection', 'lock-ic', 'remote-cursor'];

/** Tira a seleção da tela enquanto a imagem é gerada (a cor de destaque não entra na imagem). */
export type Unselect = () => () => void;
const frames = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

type RenderOpts = { scope: Scope; bg: boolean; scale: number; dark: boolean; unselect?: Unselect; /** onde o quadro cai na imagem (0.34) */ medida?: (m: { w: number; h: number; x: number; y: number; zoom: number }) => void };
/** Uma captura por vez: duas ao mesmo tempo trocariam o estilo e a seleção uma da outra. */
let filaRender: Promise<unknown> = Promise.resolve();
export function render(nodes: TramaNode[], edges: TramaEdge[], opts: RenderOpts, kind: 'png' | 'svg') {
  const vez = filaRender.then(() => renderAgora(nodes, edges, opts, kind));
  filaRender = vez.catch(() => {});
  return vez;
}

async function renderAgora(nodes: TramaNode[], edges: TramaEdge[], opts: RenderOpts, kind: 'png' | 'svg') {
  const pick = opts.scope === 'sel' ? nodes.filter((n) => n.selected) : nodes;
  const list = pick.length ? pick : nodes;
  const ids = new Set(list.map((n) => n.id));
  // Uma fase escolhida leva junto o que está dentro dela.
  nodes.forEach((n) => { if (n.parentId && ids.has(n.parentId)) ids.add(n.id); });
  const boxes = nodes.filter((n) => ids.has(n.id)).map((n) => ({ ...absOf(n, nodes), ...sizeOf(n) }));
  const b = boxes.length
    ? getNodesBounds(boxes.map((x, i) => ({ id: String(i), position: { x: x.x, y: x.y }, width: x.w, height: x.h, data: {} })))
    : { x: 0, y: 0, width: 100, height: 100 };
  const pad = 32;
  const w = Math.ceil(b.width + pad * 2), h = Math.ceil(b.height + pad * 2);
  const vp = getViewportForBounds(b, w, h, 0.05, 4, 0);
  opts.medida?.({ w, h, x: vp.x, y: vp.y, zoom: vp.zoom });
  const el = document.querySelector('.react-flow__viewport') as HTMLElement;
  const keepEdge = (id: string) => { const e = edges.find((x) => x.id === id); return !e || (ids.has(e.source) && ids.has(e.target)); };
  const filter = (node: HTMLElement) => {
    const cl = node.classList;
    if (!cl) return true;
    if (SKIP.some((c) => cl.contains(c))) return false;
    if (cl.contains('react-flow__node') && node.dataset.id && !ids.has(node.dataset.id)) return false;
    if (cl.contains('react-flow__edge') && node.dataset.id && !keepEdge(node.dataset.id)) return false;
    return true;
  };
  const common = {
    width: w, height: h, filter, pixelRatio: opts.scale,
    backgroundColor: opts.bg ? getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || (opts.dark ? '#111' : '#fff') : undefined,
    style: { width: `${w}px`, height: `${h}px`, transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})` },
  };
  const restore = opts.unselect?.();
  // 0.43: com o fio na mão, metade do quadro está apagada. Solta para a foto e devolve depois.
  const fio = useFio.getState();
  fio.soltar();
  // 0.40: o quadro só desenha o que aparece; para a foto, desenha tudo por um instante
  useDesenharTudo.setState({ on: true });
  await frames(); await frames();
  document.documentElement.classList.add('exporting');
  // Traços das ligações vêm do CSS (variáveis do tema); a cópia da imagem só leva o que está no próprio elemento.
  const inlined: [SVGElement, string | null][] = [];
  try {
    if (restore) await frames();
    el.querySelectorAll<SVGElement>('.react-flow__edge path, .react-flow__edge polyline, .react-flow__edges marker path').forEach((p) => {
      const cs = getComputedStyle(p);
      inlined.push([p, p.getAttribute('style')]);
      p.setAttribute('style', `${p.getAttribute('style') ?? ''};stroke:${cs.stroke};stroke-width:${cs.strokeWidth};fill:${cs.fill};stroke-dasharray:${cs.strokeDasharray};opacity:${cs.opacity}`);
    });
    // Gráficos e ícones dentro dos elementos também pintam pelo CSS (classes e variáveis): leva a cor calculada.
    // A planta da casa é desenhada em metros: sem dizer que o traço não cresce com ela, a parede sairia como um borrão.
    el.querySelectorAll<SVGElement>('.react-flow__node svg :is(path, circle, rect, line, polyline, polygon, ellipse, text, tspan)').forEach((p) => {
      const cs = getComputedStyle(p);
      inlined.push([p, p.getAttribute('style')]);
      const letra = /^t(ext|span)$/.test(p.tagName) ? `;font-family:${cs.fontFamily};font-size:${cs.fontSize};font-weight:${cs.fontWeight};letter-spacing:${cs.letterSpacing}` : '';
      p.setAttribute('style', `${p.getAttribute('style') ?? ''}${letra};fill:${cs.fill};fill-opacity:${cs.fillOpacity};stroke:${cs.stroke};stroke-width:${cs.strokeWidth};stroke-dasharray:${cs.strokeDasharray};stroke-dashoffset:${cs.strokeDashoffset};stroke-linecap:${cs.strokeLinecap};stroke-linejoin:${cs.strokeLinejoin};vector-effect:${cs.vectorEffect};paint-order:${cs.paintOrder};opacity:${cs.opacity}`);
    });
    if (kind === 'svg') return await toSvg(el, common);
    return await toBlob(el, common);
  } finally {
    useDesenharTudo.setState({ on: false });
    inlined.forEach(([p, st]) => (st == null ? p.removeAttribute('style') : p.setAttribute('style', st)));
    document.documentElement.classList.remove('exporting');
    restore?.();
    if (fio.modo && fio.quadro && !useFio.getState().modo) fio.entrar(fio.quadro, fio.modo);
  }
}

async function saveBytes(name: string, data: Blob | string) {
  if (desktop) {
    const bytes = typeof data === 'string' ? decodeURIComponent(data.slice(data.indexOf(',') + 1)) : new Uint8Array(await data.arrayBuffer());
    return desktop.app.exportFile(name, bytes);
  }
  const a = document.createElement('a');
  a.download = name;
  a.href = typeof data === 'string' ? data : URL.createObjectURL(data);
  a.click();
  if (typeof data !== 'string') window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return name;
}

/** Imagem do quadro inteiro que está na tela (para a capa do manual em HTML). */
export async function mapaPng(nodes: TramaNode[], edges: TramaEdge[]): Promise<Blob | null> {
  try { const b = await render(nodes, edges, { scope: 'all', bg: true, scale: 1, dark: false }, 'png'); return b instanceof Blob ? b : null; } catch { return null; }
}

export async function copyPng(nodes: TramaNode[], edges: TramaEdge[], scope: Scope, unselect?: Unselect) {
  const blob = await render(nodes, edges, { scope, bg: true, scale: 2, dark: document.documentElement.dataset.theme === 'dark', unselect }, 'png');
  if (!blob || !(blob instanceof Blob)) throw new Error('Não foi possível gerar a imagem');
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export function ExportDialog({ nodes: liveNodes, edges, name, onClose, say, unselect }: { nodes: TramaNode[]; edges: TramaEdge[]; name: string; onClose: () => void; say: (t: string) => void; unselect: Unselect }) {
  // A seleção é lida uma vez: durante a geração ela some da tela e volta depois.
  const [nodes] = useState(liveNodes);
  const hasSel = nodes.some((n) => n.selected);
  const [scope, setScope] = useState<Scope>(hasSel ? 'sel' : 'all');
  const [bg, setBg] = useState(true);
  const [scale, setScale] = useState(2);
  const [busy, setBusy] = useState('');
  const [preview, setPreview] = useState<string>('');
  const dark = document.documentElement.dataset.theme === 'dark';
  const slug = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quadro';

  useEffect(() => {
    let off = false;
    render(nodes, edges, { scope, bg, scale: 1, dark, unselect }, 'png').then((b) => { if (!off && b instanceof Blob) setPreview(URL.createObjectURL(b)); }).catch(() => {});
    return () => { off = true; };
  }, [scope, bg]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const picked = () => {
    if (scope !== 'sel') return nodes;
    const ids = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
    nodes.forEach((n) => { if (n.parentId && ids.has(n.parentId)) ids.add(n.id); });
    return nodes.filter((n) => ids.has(n.id));
  };
  const run = async (what: 'png' | 'svg' | 'copy' | 'pdf' | 'mmd' | 'drawio' | 'copymmd') => {
    setBusy(what);
    try {
      if (what === 'copy') { await copyPng(nodes, edges, scope, unselect); say('Imagem copiada. Cole onde quiser'); }
      else if (what === 'copymmd') { await navigator.clipboard.writeText(mermaidFile(picked(), edges).text); say('Mermaid copiado. Cole no GitHub, Notion ou num editor Mermaid'); }
      else if (what === 'mmd' || what === 'drawio') {
        const mm = what === 'mmd' ? mermaidFile(picked(), edges) : null;
        const text = mm ? mm.text : toDrawio(picked(), edges, name);
        const r = await saveBytes(`${slug}.${mm ? mm.ext : 'drawio'}`, new Blob([text], { type: 'text/plain;charset=utf-8' }));
        if (r) say(`Arquivo salvo: ${r}`);
      } else if (what === 'pdf') {
        const png = await render(nodes, edges, { scope, bg, scale: 2, dark, unselect }, 'png');
        if (!(png instanceof Blob)) throw new Error('vazio');
        const r = await saveBytes(`${slug}.pdf`, await toPdf(png, 2, name));
        if (r) say(`PDF salvo: ${r}`);
      }
      else {
        const out = await render(nodes, edges, { scope, bg, scale, dark, unselect }, what);
        if (!out) throw new Error('vazio');
        const r = await saveBytes(`${slug}.${what}`, out as Blob | string);
        if (r) say(`Imagem salva: ${r}`);
      }
      onClose();
    } catch (err) {
      say(`Não deu para exportar: ${String((err as Error)?.message ?? err)}`);
    } finally { setBusy(''); }
  };

  return (
    <div className="dialog-back" onMouseDown={onClose}>
      <div className="dialog float pop export-dlg" role="dialog" aria-label="Exportar imagem" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <span style={{ fontWeight: 600 }}>Exportar</span>
          <button className="btn g i" aria-label="Fechar" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div style={{ padding: 16, display: 'grid', gridTemplateColumns: '1fr 220px', gap: 16 }}>
          <div className={`export-prev${bg ? '' : ' checker'}`}>{preview ? <img src={preview} alt="Prévia da imagem" /> : <span className="t3">Gerando prévia…</span>}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div className="mono t3" style={{ marginBottom: 6 }}>O QUE EXPORTAR</div>
              <div className="seg">
                <button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>Quadro todo</button>
                <button className={scope === 'sel' ? 'on' : ''} disabled={!hasSel} onClick={() => setScope('sel')}>Seleção</button>
              </div>
            </div>
            <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={bg} onChange={(e) => setBg(e.target.checked)} /> Fundo do quadro
            </label>
            <div>
              <div className="mono t3" style={{ marginBottom: 6 }}>ESCALA</div>
              <div className="seg">
                {[1, 2, 3].map((s) => <button key={s} className={scale === s ? 'on' : ''} onClick={() => setScale(s)}>{s}×</button>)}
              </div>
            </div>
            <div style={{ flex: 1 }} />
            <button className="btn p" disabled={!!busy} onClick={() => run('png')}><Icon name="download" />{busy === 'png' ? 'Gerando…' : 'Salvar PNG'}</button>
            <button className="btn" disabled={!!busy} onClick={() => run('svg')}><Icon name="download" />{busy === 'svg' ? 'Gerando…' : 'Salvar SVG'}</button>
            <button className="btn" disabled={!!busy} onClick={() => run('pdf')}><Icon name="download" />{busy === 'pdf' ? 'Gerando…' : 'Salvar PDF'}</button>
            <button className="btn" disabled={!!busy} onClick={() => run('copy')}><Icon name="copy" />{busy === 'copy' ? 'Copiando…' : 'Copiar como PNG'}</button>
            <div className="mono t3" style={{ marginTop: 4 }}>PARA OUTRAS FERRAMENTAS</div>
            <button className="btn" disabled={!!busy} onClick={() => run('drawio')} title="Abre no draw.io / diagrams.net, editável"><Icon name="download" />draw.io (.drawio)</button>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn grow" disabled={!!busy} onClick={() => run('mmd')} title="Texto Mermaid: fluxograma e entidades"><Icon name="download" />Mermaid</button>
              <button className="btn" disabled={!!busy} onClick={() => run('copymmd')} aria-label="Copiar Mermaid"><Icon name="copy" />Copiar</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Biblioteca de elementos ---------- */
const S = (id: string, x: number, y: number, w: number, h: number, data: Record<string, unknown>): TramaNode => ({ id, type: 'shape', position: { x, y }, width: w, height: h, data: { color: 'branco', ...data } });
const L = (id: string, pts: [number, number][], data: Record<string, unknown> = {}): TramaNode => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) - 18, y0 = Math.min(...ys) - 18;
  return { id, type: 'line', position: { x: x0, y: y0 }, width: Math.max(...xs) - x0 + 18, height: Math.max(...ys) - y0 + 18, data: { points: pts.map(([x, y]) => [x - x0, y - y0]), end: 'arrow', ...data } };
};
const BUILTIN: Omit<LibItem, 'at'>[] = [
  { id: 'b-flow', name: 'Fluxo simples', nodes: [
    S('a', 0, 0, 150, 56, { shape: 'pill', text: 'Início', color: 'verde' }), L('l1', [[75, 56], [75, 110]]),
    S('b', -10, 110, 170, 80, { shape: 'round', text: 'Processo' }), L('l2', [[75, 190], [75, 240]]),
    S('c', 5, 240, 140, 110, { shape: 'diamond', text: 'Decisão?', color: 'amarelo' }),
  ], edges: [] },
  { id: 'b-yesno', name: 'Decisão sim/não', nodes: [
    S('d', 0, 0, 150, 110, { shape: 'diamond', text: 'Aprovado?', color: 'amarelo' }),
    L('l1', [[150, 55], [240, 55]], { label: 'Sim' }), S('y', 240, 20, 150, 70, { shape: 'round', text: 'Seguir', color: 'verde' }),
    L('l2', [[75, 110], [75, 190]], { label: 'Não' }), S('n', 0, 190, 150, 70, { shape: 'round', text: 'Corrigir', color: 'rosa' }),
  ], edges: [] },
  { id: 'b-system', name: 'Sistema e banco', nodes: [
    S('s', 0, 0, 170, 90, { shape: 'rect', text: 'Sistema', color: 'azul', edges: 'round' }),
    L('l', [[170, 45], [250, 45]], { start: 'arrow' }),
    S('db', 250, 0, 120, 100, { shape: 'cylinder', text: 'Banco', color: 'roxo' }),
  ], edges: [] },
  { id: 'b-doc', name: 'Documento e entrada', nodes: [
    S('i', 0, 0, 170, 80, { shape: 'parallelogram', text: 'Entrada', color: 'laranja' }),
    L('l', [[85, 80], [85, 140]]),
    S('d', 0, 140, 170, 90, { shape: 'document', text: 'Relatório', color: 'branco' }),
  ], edges: [] },
  { id: 'b-sketch', name: 'Rascunho à mão', nodes: [
    S('a', 0, 0, 170, 90, { shape: 'rect', text: 'Ideia', rough: 1, fill: 'hachure', color: 'amarelo', font: 'hand' }),
    L('l', [[170, 45], [260, 45]], { rough: 1, shape: 'curve' }),
    S('b', 260, 0, 170, 90, { shape: 'ellipse', text: 'Resultado', rough: 1, fill: 'cross-hatch', color: 'verde', font: 'hand' }),
  ], edges: [] },
  { id: 'b-callout', name: 'Destaque com seta', nodes: [
    { id: 't', type: 'text', position: { x: 0, y: 0 }, data: { text: 'Atenção aqui', size: 'l', ink: 'rosa', font: 'hand' } },
    L('l', [[60, 44], [40, 90], [110, 130]], { ink: 'rosa', shape: 'curve', rough: 1, strokeWidth: 2 }),
  ], edges: [] },
];

/** Miniatura do item: caixas e linhas simplificadas. */
export function Thumb({ nodes }: { nodes: TramaNode[] }) {
  const boxes = nodes.map((n) => ({ n, ...absOf(n, nodes), ...sizeOf(n) }));
  if (!boxes.length) return null;
  const x0 = Math.min(...boxes.map((b) => b.x)), y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w)), y1 = Math.max(...boxes.map((b) => b.y + b.h));
  const sw = Math.max(2, Math.max(x1 - x0, y1 - y0) / 110);
  return (
    <svg viewBox={`${x0 - 8} ${y0 - 8} ${x1 - x0 + 16} ${y1 - y0 + 16}`} width="100%" height="100%" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      {boxes.map(({ n, x, y, w, h }) => {
        const d = n.data as { shape?: string; color?: string; points?: [number, number][]; lanes?: string[]; fields?: unknown[]; floor?: string };
        const fill = d.color ? `var(--c-${d.color}-bg)` : 'none';
        const st = { stroke: 'var(--text-2)', strokeWidth: sw, fill };
        if (n.type === 'line' && d.points) return <polyline key={n.id} points={d.points.map(([px, py]) => `${px + x},${py + y}`).join(' ')} {...st} fill="none" />;
        if (n.type === 'text') return <rect key={n.id} x={x} y={y + h / 3} width={w * 0.8} height={h / 4} rx={2} fill="var(--text-3)" />;
        if (n.type === 'phase') return <rect key={n.id} x={x} y={y} width={w} height={h} rx={12} {...st} fill="none" strokeDasharray={`${sw * 3} ${sw * 2}`} />;
        if (n.type === 'lanes') {
          const k = d.lanes?.length || 1, lh = (h - 34) / k;
          return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={8} {...st} fill={fill === 'none' ? 'none' : fill} fillOpacity={0.35} />
            {Array.from({ length: k }, (_, i) => <line key={i} x1={x} x2={x + w} y1={y + 34 + lh * i} y2={y + 34 + lh * i} stroke="var(--text-3)" strokeWidth={sw} />)}
            <line x1={x + 40} x2={x + 40} y1={y + 34} y2={y + h} stroke="var(--text-3)" strokeWidth={sw} /></g>;
        }
        if (n.type === 'table') return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={6} {...st} fill="var(--surface)" /><rect x={x} y={y} width={w} height={34} rx={6} fill={fill} />
          {Array.from({ length: d.fields?.length ?? 0 }, (_, i) => <rect key={i} x={x + 12} y={y + 44 + i * 25} width={w * 0.55} height={8} rx={2} fill="var(--text-3)" />)}</g>;
        if (n.type === 'room') return <rect key={n.id} x={x} y={y} width={w} height={h} stroke="var(--text)" strokeWidth={sw * 2.2} fill={d.floor === 'grama' ? 'var(--c-verde-bg)' : d.floor === 'agua' ? 'var(--c-azul-bg)' : d.floor === 'madeira' ? 'var(--c-laranja-bg)' : 'var(--surface)'} />;
        if (n.type === 'opening') return <rect key={n.id} x={x} y={y} width={w} height={h} fill="var(--canvas)" stroke="var(--text-3)" strokeWidth={sw / 2} />;
        if (n.type === 'note') return <rect key={n.id} x={x} y={y} width={w} height={h} rx={3} {...st} fill={d.color ? fill : 'var(--c-amarelo-bg)'} />;
        const lnc = d.color && d.color !== 'acento' ? `var(--c-${d.color}-ln)` : 'var(--accent)';
        if (n.type === 'hub') { const r = Math.min(w, h - 30) / 2; return <g key={n.id}><circle cx={x + w / 2} cy={y + r} r={r} fill={lnc} fillOpacity={0.18} stroke={lnc} strokeWidth={sw} /><circle cx={x + w / 2} cy={y + r} r={r * 0.5} fill={lnc} /></g>; }
        if (n.type === 'pin') return <circle key={n.id} cx={x + w / 2} cy={y + h / 3} r={Math.max(6, Math.min(w / 2.4, 18))} fill={lnc} />; /* do tamanho do pino no quadro: com a largura do nome, vários viram uma mancha */
        if (n.type === 'app') return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={10} {...st} fill="var(--surface)" /><rect x={x} y={y} width={w} height={Math.min(34, h / 5)} rx={10} fill="var(--surface-2)" />
          {[0.35, 0.5, 0.65].map((f) => <rect key={f} x={x + w * 0.08} y={y + h * f} width={w * 0.7} height={Math.max(4, h / 28)} rx={2} fill="var(--text-3)" opacity={0.6} />)}</g>;
        if (n.type === 'build') return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={12} {...st} fill="var(--surface)" />
          <path d={`M${x + w * 0.18} ${y + h * 0.55}L${x + w * 0.5} ${y + h * 0.22}L${x + w * 0.82} ${y + h * 0.55}V${y + h * 0.7}H${x + w * 0.18}Z`} fill="var(--c-verde-bg)" stroke="var(--text-3)" strokeWidth={sw} /></g>;
        if (n.type === 'casa') return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={12} {...st} fill="var(--surface)" />
          <path d={`M${x + w * 0.2} ${y + h * 0.18}H${x + w * 0.8}V${y + h * 0.68}H${x + w * 0.2}ZM${x + w * 0.52} ${y + h * 0.18}V${y + h * 0.68}M${x + w * 0.52} ${y + h * 0.42}H${x + w * 0.8}`} fill="var(--c-laranja-bg)" stroke="var(--text-3)" strokeWidth={sw} /></g>;
        if (n.type === 'cena') {
          const sc = n.data as { accent?: string; style?: string; bg?: string };
          const ac = sc.accent ?? 'var(--accent)', dk = sc.style === 'neon' || sc.bg === 'escuro';
          const cx = x + w / 2, cy = y + h * 0.56, s2 = Math.min(w, h) * 0.3;
          const P = (dx: number, dy: number) => `${cx + dx * s2},${cy + dy * s2}`;
          return <g key={n.id}>{dk && <rect x={x} y={y} width={w} height={h} rx={14} fill="#0B111C" />}
            <polygon points={`${P(-1.5, 0.2)} ${P(0, -0.55)} ${P(1.5, 0.2)} ${P(0, 0.95)}`} fill={dk ? '#151D2C' : 'var(--surface-2, #eef1f4)'} stroke="var(--text-3)" strokeWidth={sw / 2} />
            <polygon points={`${P(-0.55, -0.15)} ${P(0, -0.42)} ${P(0, -1.3)} ${P(-0.55, -1.03)}`} fill={dk ? '#1C2638' : '#fff'} stroke="var(--text-3)" strokeWidth={sw / 2} />
            <polygon points={`${P(0, -0.42)} ${P(0.55, -0.15)} ${P(0.55, -1.03)} ${P(0, -1.3)}`} fill={dk ? '#121a28' : '#e3e7ec'} stroke="var(--text-3)" strokeWidth={sw / 2} />
            <polygon points={`${P(0.45, 0.35)} ${P(0.8, 0.17)} ${P(1.15, 0.35)} ${P(0.8, 0.53)}`} fill={ac} />
            <polygon points={`${P(-1.1, 0.25)} ${P(-0.8, 0.1)} ${P(-0.5, 0.25)} ${P(-0.8, 0.4)}`} fill={ac} opacity={0.6} /></g>;
        }
        if (n.type === 'dev') {
          const dv = n.data as { kind?: string; dark?: boolean; device?: string };
          if (dv.kind === 'tela') return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={dv.device === 'celular' ? 22 : 8} fill={dv.dark ? '#0F1118' : 'var(--surface)'} stroke="#1A1D24" strokeWidth={sw * 1.6} />
            {[0.14, 0.3, 0.46, 0.62].map((f) => <rect key={f} x={x + w * 0.12} y={y + h * f} width={w * 0.76} height={h * 0.1} rx={4} fill={dv.dark ? '#262B3A' : 'var(--text-3)'} opacity={0.35} />)}
            <rect x={x + w * 0.12} y={y + h * 0.8} width={w * 0.76} height={h * 0.07} rx={4} fill="var(--accent)" /></g>;
          return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={12} {...st} fill="var(--surface)" /><rect x={x + 12} y={y + 12} width={28} height={28} rx={8} fill={dv.kind === 'agente' ? 'var(--c-laranja-ln)' : 'var(--c-azul-ln)'} />
            <rect x={x + 50} y={y + 18} width={w * 0.45} height={9} rx={3} fill="var(--text-2)" /><rect x={x + 12} y={y + 56} width={w - 24} height={h * 0.3} rx={6} fill="var(--text-3)" opacity={0.2} /></g>;
        }
        if (n.type === 'card' || n.type === 'widget') return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={12} {...st} fill={(d as { dark?: boolean }).dark ? '#17171C' : 'var(--surface)'} />
          <rect x={x + 14} y={y + 16} width={w * 0.5} height={10} rx={3} fill={n.type === 'card' ? 'var(--text-2)' : lnc} /><rect x={x + 14} y={y + 38} width={w * 0.75} height={7} rx={3} fill="var(--text-3)" opacity={0.6} /></g>;
        if (n.type === 'group') return <g key={n.id}><rect x={x} y={y} width={w} height={h} rx={10} {...st} fill="var(--surface)" /><rect x={x} y={y} width={w} height={36} rx={10} fill={d.color ? `var(--c-${d.color}-bg)` : 'var(--c-azul-bg)'} />
          {Array.from({ length: (d as { rows?: unknown[] }).rows?.length ?? 0 }, (_, i) => <rect key={i} x={x + 12} y={y + 48 + i * 30} width={w * 0.6} height={8} rx={2} fill="var(--text-3)" />)}</g>;
        if (d.shape === 'ellipse') return <ellipse key={n.id} cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...st} />;
        if (d.shape === 'diamond') return <path key={n.id} d={`M${x + w / 2} ${y}L${x + w} ${y + h / 2}L${x + w / 2} ${y + h}L${x} ${y + h / 2}Z`} {...st} />;
        if (d.shape === 'pill') return <rect key={n.id} x={x} y={y} width={w} height={h} rx={h / 2} {...st} />;
        return <rect key={n.id} x={x} y={y} width={w} height={h} rx={d.shape === 'rect' ? 2 : 10} {...st} />;
      })}
    </svg>
  );
}

/* ---------- Modelos prontos ---------- */
/** Modo desenvolvedor: escolhe a pasta do projeto e desenha telas, rotas, APIs e tabelas do código real. */
function ProjectCard({ onInsert }: { onInsert: (t: Template) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // Só no modo de desenvolvimento do Vite: os testes entregam um projeto já lido.
  const fake = import.meta.env.DEV ? (window as unknown as { __tramaScan?: ProjectScan }).__tramaScan : undefined;
  const go = async () => {
    if (fake) { onInsert(projectTemplate(fake)); return; }
    setErr(''); setBusy(true);
    try { await importarProjeto(onInsert, setErr); } finally { setBusy(false); }
  };
  return (
    <button className="tpl-card tpl-proj" onClick={() => void go()} disabled={busy} aria-label="Mapear projeto de código de uma pasta">
      <span className="tpl-thumb tpl-proj-art"><Icon name="folder" size={26} /><code>src/app/page.tsx</code></span>
      <b>{busy ? 'Lendo o projeto…' : 'Mapear meu projeto de código'}</b>
      <span className="t3">{err || (desktop?.dev ? 'Escolha a pasta: o trama lê telas, rotas, links, APIs e tabelas (Next.js, React Router, Expo, SvelteKit, Nuxt, Prisma, SQL) e desenha o fluxo. Só leitura.' : 'Disponível no app de desktop.')}</span>
    </button>
  );
}

export function TemplatesDialog({ onInsert, onClose, onAsk }: { onInsert: (t: Template) => void; onClose: () => void; onAsk?: (text: string) => void }) {
  const [cat, setCat] = useState<string>('Processos');
  const [q, setQ] = useState('');
  const [prompt, setPrompt] = useState('');
  const built = useMemo(() => new Map(TEMPLATES.map((t) => { try { return [t.id, buildTemplate(t).nodes] as const; } catch { return [t.id, [] as TramaNode[]] as const; } })), []);
  const k = q.trim().toLowerCase();
  const list = TEMPLATES.filter((t) => (k ? (t.name + ' ' + t.desc + ' ' + t.cat).toLowerCase().includes(k) : t.cat === cat));
  const ideas = ['Arquitetura de um e-commerce com pagamentos e filas', 'Planta de apartamento 2 quartos com 60 m²', 'Processo de contratação com raias para RH, gestor e candidato', 'Modelo de banco de dados de uma clínica'];
  return (
    <div className="dialog-back" onMouseDown={onClose}>
      <div className="dialog float pop tpl-dlg" role="dialog" aria-label="Modelos prontos" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--border)', gap: 12 }}>
          <span className="row" style={{ fontWeight: 600, gap: 8 }}><Icon name="library" />Modelos prontos</span>
          <input className="field" placeholder="Buscar modelo" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 240, marginLeft: 'auto' }} autoFocus />
          <button className="btn g i" aria-label="Fechar" onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="tpl-body">
          <nav className="tpl-cats" aria-label="Categorias">
            {TEMPLATE_CATS.map((c) => (
              <button key={c} className={`btn g${!k && cat === c ? ' on' : ''}`} aria-pressed={!k && cat === c} onClick={() => { setCat(c); setQ(''); }}>{c}<span className="t3" style={{ marginLeft: 'auto', fontSize: 11 }}>{TEMPLATES.filter((t) => t.cat === c).length}</span></button>
            ))}
            {onAsk && (
              <div className="tpl-ai">
                <div className="mono t3" style={{ marginBottom: 6 }}>DESENHAR COM IA</div>
                <textarea className="field" rows={4} value={prompt} placeholder="Descreva o que quer desenhar…" onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && prompt.trim()) { onAsk(prompt.trim()); onClose(); } }} />
                <button className="btn p sm" disabled={!prompt.trim()} onClick={() => { onAsk(prompt.trim()); onClose(); }}><Icon name="spark" />Desenhar</button>
                <div className="tpl-ideas">{ideas.map((i) => <button key={i} className="chip" onClick={() => setPrompt(i)}>{i}</button>)}</div>
              </div>
            )}
          </nav>
          <div className="tpl-grid">
            {!k && cat === 'Dev e produto' && <ProjectCard onInsert={(t) => { onInsert(t); onClose(); }} />}
            {list.map((t) => (
              <button key={t.id} className="tpl-card" onClick={() => { onInsert(t); onClose(); }} aria-label={`Inserir modelo ${t.name}`}>
                <span className="tpl-thumb"><Thumb nodes={built.get(t.id) ?? []} /></span>
                <b>{t.name}</b>
                <span className="t3">{t.desc}</span>
              </button>
            ))}
            {!list.length && <p className="t3" style={{ padding: 12 }}>Nenhum modelo com esse nome. Descreva para a IA desenhar.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LibraryPanel({ onInsert, onAddSelection, canAdd, onClose }: { onInsert: (item: Pick<LibItem, 'nodes' | 'edges'>) => void; onAddSelection: () => void; canAdd: boolean; onClose: () => void }) {
  const mine = useTrama((s) => s.library);
  const remove = useTrama((s) => s.removeLibrary);
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    const f = (x: { name: string }) => !k || x.name.toLowerCase().includes(k);
    return { mine: mine.filter(f), builtin: BUILTIN.filter(f) };
  }, [mine, q]);
  const card = (it: Pick<LibItem, 'id' | 'name' | 'nodes' | 'edges'>, own: boolean) => (
    <div key={it.id} className="lib-card">
      <button className="lib-thumb" onClick={() => onInsert(it)} aria-label={`Inserir ${it.name}`} draggable={false}><Thumb nodes={it.nodes} /></button>
      <div className="row" style={{ gap: 4 }}>
        <span className="ell grow" style={{ fontSize: 12 }}>{it.name}</span>
        {own && <button className="btn g i sm" aria-label={`Remover ${it.name} da biblioteca`} onClick={() => remove(it.id)}><Icon name="trash" /></button>}
      </div>
    </div>
  );
  return (
    <motion.aside className="float lib-panel nodrag nopan" aria-label="Biblioteca"
      initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ type: 'spring', stiffness: 460, damping: 36 }}>
      <div className="row" style={{ justifyContent: 'space-between', padding: '10px 10px 6px 14px' }}>
        <span style={{ fontWeight: 600 }}>Biblioteca</span>
        <button className="btn g i" aria-label="Fechar biblioteca" onClick={onClose}><Icon name="x" /></button>
      </div>
      <div style={{ padding: '0 10px 8px' }}>
        <input className="field" placeholder="Buscar na biblioteca" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%' }} />
      </div>
      <div className="lib-scroll">
        <div className="row" style={{ justifyContent: 'space-between', padding: '4px 4px 6px' }}>
          <span className="mono t3">MEUS ITENS</span>
          <button className="btn sm" disabled={!canAdd} onClick={onAddSelection}><Icon name="plus" />Adicionar seleção</button>
        </div>
        {list.mine.length ? <div className="lib-grid">{list.mine.map((it) => card(it, true))}</div>
          : <p className="t3" style={{ fontSize: 12, margin: '2px 4px 12px' }}>Selecione elementos no quadro e use “Adicionar seleção” para guardar e reutilizar em qualquer espaço.</p>}
        <div className="mono t3" style={{ padding: '10px 4px 6px' }}>PRONTOS</div>
        <div className="lib-grid">{list.builtin.map((it) => card(it, false))}</div>
      </div>
    </motion.aside>
  );
}

/* ---------- Atalhos ---------- */
const SHORTCUTS: [string, [string, string][]][] = [
  ['Ferramentas', [
    ['Criar aqui (todas as opções)', '/'], ['Selecionar', 'V'], ['Mão (mover o quadro)', 'H ou Espaço'], ['Etapa', 'E'], ['Decisão', 'D'], ['Nota', 'N'], ['Texto', 'T'],
    ['Forma', 'R'], ['Seta', 'A'], ['Linha', 'L'], ['Rascunho à mão livre', 'P'], ['Borracha', 'X'], ['Laser (apontar)', 'K'],
    ['Fase', 'F'], ['Conector', 'C'], ['Manter a ferramenta ativa', 'Q'], ['Tela ao vivo (sistema real)', 'W'], ['Modelos prontos', 'M'],
  ]],
  ['Edição', [
    ['Desfazer', 'Ctrl+Z'], ['Refazer', 'Ctrl+Shift+Z ou Ctrl+Y'], ['Duplicar', 'Ctrl+D'], ['Selecionar tudo', 'Ctrl+A'], ['Excluir', 'Delete'],
    ['Copiar / colar', 'Ctrl+C / Ctrl+V'], ['Copiar / colar estilo', 'Ctrl+Alt+C / Ctrl+Alt+V'], ['Mover 1 px / 10 px', 'Setas / Shift+Setas'],
    ['Editar texto', 'Enter ou duplo clique'], ['Trava ângulo da seta', 'Shift ao arrastar ponta'],
    ['Novo card ligado (botões +)', 'Clique no +'], ['Repetir o mesmo tipo', 'Shift + clique no +'],
  ]],
  ['Organizar', [
    ['Agrupar / desagrupar', 'Ctrl+G / Ctrl+Shift+G'], ['Travar / destravar', 'Ctrl+Shift+L'], ['Trazer para frente', 'Ctrl+]'], ['Enviar para trás', 'Ctrl+['],
    ['Para frente de tudo', 'Ctrl+Shift+]'], ['Para trás de tudo', 'Ctrl+Shift+['], ['Espelhar horizontal / vertical', 'Shift+H / Shift+V'],
  ]],
  ['Visualizar', [
    ['Buscar', 'Ctrl+K'], ['Puxar o fio do elemento, ou contar o quadro', 'Shift+F'], ['Zoom 100%', 'Ctrl+0'], ['Aproximar / afastar', 'Ctrl+ / Ctrl−'], ['Encaixar na grade', "Ctrl+'"], ['Guias de alinhamento', 'Alt+S'],
    ['Modo zen', 'Alt+Z'], ['Biblioteca', 'Alt+B'], ['Exportar (PNG, SVG, PDF, draw.io, Mermaid)', 'Ctrl+Shift+E'], ['Copiar como PNG', 'Shift+Alt+C'], ['Vista 3D da planta', 'Shift+3'], ['Atalhos', '?'],
  ]],
];
export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="dialog-back" onMouseDown={onClose}>
      <div className="dialog float pop" role="dialog" aria-label="Atalhos do teclado" style={{ width: 760, maxWidth: 'calc(100vw - 40px)' }} onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="row" style={{ justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <span className="row" style={{ fontWeight: 600, gap: 8 }}><Icon name="keyboard" />Atalhos do teclado</span>
          <button className="btn g i" aria-label="Fechar" autoFocus onClick={onClose}><Icon name="x" /></button>
        </div>
        <div className="keys-grid">
          {SHORTCUTS.map(([title, rows]) => (
            <section key={title}>
              <div className="mono t3" style={{ marginBottom: 6 }}>{title.toUpperCase()}</div>
              {rows.map(([label, key]) => (
                <div key={label} className="keys-row"><span>{label}</span><span className="kbd">{key}</span></div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
