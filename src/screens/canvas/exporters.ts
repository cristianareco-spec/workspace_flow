import { ambientes, normCasa } from '../../data/casa';
import { orcar } from '../../data/casaCusto';
import type { TramaEdge, TramaNode } from '../../data/types';
import { BUILD_LABEL, COVERS, budget, money, normBuild, type BuildData } from '../../data/build';
import { ROOM_SCALE } from '../../data/types';
import { absOf, sizeOf } from './arrange';
import { getSmoothStepPath, Position } from '@xyflow/react';
import { normJornada, type JornadaData } from '../../data/jornada';
import { desenhar, type Desenho } from '../../data/jornadaDesenho';
import { drawioDaJornada, mermaidDaJornada } from '../../data/jornadaSaida';
import { pptxDe, xml } from '../../data/pptx';
import { pdfDe, type Retrato } from '../../data/pdfVetor';
import { bico, caminhoPreso, lerCaminho } from '../../data/formas';
import { CORES_CLARAS, formasDoQuadro, limparPontos, soVetor, type Cores, type Folha, type Lado, type NoForma } from '../../data/quadroFormas';

/**
 * Exportações para outras ferramentas: Mermaid (texto), draw.io (XML do diagrams.net), PowerPoint e PDF.
 * O PDF sai com letra de verdade quando tudo dá para desenhar assim (`toPdfVetor`); senão, é a imagem do quadro numa página.
 */
type D = Record<string, unknown>;
/** As cores de cada nome, das mesmas do PowerPoint; cinza e branco têm borda mais forte no draw.io. */
const tomDe = (c: unknown) => (typeof c === 'string' && Object.hasOwn(CORES_CLARAS.cor, c) ? CORES_CLARAS.cor[c] : undefined);
const FILL = (c: unknown) => (c === 'cinza' ? '#F1F1EF' : tomDe(c)?.bg), STROKE = (c: unknown) => (c === 'cinza' || c === 'branco' ? '#9A9A96' : tomDe(c)?.bd);

/** Texto principal de um elemento. */
export function labelOf(n: TramaNode): string {
  const d = n.data as D;
  const s = (v: unknown) => (v == null ? '' : String(v));
  switch (n.type) {
    case 'note': return s(d.text).split('\n').map((l) => l.replace(/^[-*#>\s]+|\*\*/g, '')).filter(Boolean)[0] ?? s(d.label);
    case 'room': return s(d.name);
    case 'shape': case 'text': return s(d.text);
    case 'jornada': return s(d.titulo);
    default: return s(d.title ?? d.text ?? d.name ?? d.label);
  }
}
/** A jornada do card: dado limpo, desenho do motor e onde ele cai no quadro, na escala do card. */
export function jornadaDe(n: TramaNode, all: TramaNode[]): { d: JornadaData; z: Desenho; x: number; y: number; e: number } {
  const d = normJornada(n.data), z = desenhar(d), a = absOf(n, all), t = sizeOf(n), e = Math.min(t.w / z.w, t.h / z.h);
  return { d, z, x: a.x, y: a.y, e };
}
const inScope = (nodes: TramaNode[]) => nodes.filter((n) => !(n.data as D).draft);

/* ---------- Mermaid ---------- */
const SPLIT = '%%--trama-split--%%';
/** Mermaid aceita um diagrama por bloco: com entidades e fluxo juntos, sai Markdown com dois blocos. */
export function mermaidFile(all: TramaNode[], edges: TramaEdge[]): { text: string; ext: 'mmd' | 'md' } {
  const t = [toMermaid(all, edges), ...inScope(all).filter((n) => n.type === 'jornada').map((n) => { const { d, z } = jornadaDe(n, all); return mermaidDaJornada(d, z); })].filter((x) => x.trim()).join(SPLIT);
  if (!t.includes(SPLIT)) return { text: t, ext: 'mmd' };
  return { text: t.split(SPLIT).map((b) => '```mermaid\n' + b.trim() + '\n```\n').join('\n'), ext: 'md' };
}
const mq = (t: string) => `"${t.replace(/"/g, "'").replace(/\n/g, '<br/>') || ' '}"`;
const mid = (id: string) => 'n_' + id.replace(/[^a-zA-Z0-9_]/g, '_');
const word = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'x';

export function toMermaid(all: TramaNode[], edges: TramaEdge[]): string {
  const nodes = inScope(all);
  const tables = nodes.filter((n) => n.type === 'table');
  const flow = nodes.filter((n) => ['shape', 'step', 'decision', 'milestone', 'note', 'text', 'checklist', 'link', 'room', 'doc', 'image', 'media', 'web'].includes(n.type!) && labelOf(n).trim());
  const ids = new Set(nodes.map((n) => n.id));
  const links = edges.filter((e) => ids.has(e.source) && ids.has(e.target) && !e.data?.attach);
  const out: string[] = [];
  if (tables.length) {
    const tname = new Map(tables.map((t) => [t.id, word(labelOf(t))]));
    out.push('erDiagram');
    for (const t of tables) {
      const fields = ((t.data as D).fields as { n: string; t?: string; k?: string }[]) ?? [];
      out.push(`  ${tname.get(t.id)} {`);
      fields.forEach((f) => out.push(`    ${word(f.t || 'texto')} ${word(f.n)}${f.k ? ' ' + f.k.toUpperCase() : ''}`));
      out.push('  }');
    }
    links.filter((e) => tname.has(e.source) && tname.has(e.target)).forEach((e) => {
      const lb = String(e.data?.label ?? '').toUpperCase();
      const rel = lb.includes('N:N') ? '}o--o{' : lb.includes('1:1') ? '||--||' : '||--o{';
      out.push(`  ${tname.get(e.source)} ${rel} ${tname.get(e.target)} : "${lb || 'tem'}"`);
    });
    if (!flow.length) return out.join('\n') + '\n';
    out.push(SPLIT);
  }
  if (!flow.length) return out.join('\n') + '\n';
  // Direção: mais largo que alto → LR.
  const bx = flow.map((n) => ({ ...absOf(n, all), ...sizeOf(n) }));
  const w = Math.max(...bx.map((b) => b.x + b.w)) - Math.min(...bx.map((b) => b.x));
  const h = Math.max(...bx.map((b) => b.y + b.h)) - Math.min(...bx.map((b) => b.y));
  out.push(`flowchart ${w > h * 1.6 ? 'LR' : 'TD'}`);
  const shape = (n: TramaNode) => {
    const l = mq(labelOf(n) + ((n.data as D).sub ? `\n${String((n.data as D).sub)}` : ''));
    const k = n.type === 'decision' ? 'diamond' : n.type === 'milestone' ? 'pill' : String((n.data as D).shape ?? 'rect');
    switch (k) {
      case 'diamond': return `{${l}}`;
      case 'pill': return `([${l}])`;
      case 'ellipse': return `((${l}))`;
      case 'cylinder': return `[(${l})]`;
      case 'hexagon': return `{{${l}}}`;
      case 'parallelogram': return `[/${l}/]`;
      case 'round': return `(${l})`;
      default: return `[${l}]`;
    }
  };
  // Agrupamentos: fases e raias viram subgraph.
  const placed = new Set<string>();
  const decl = (n: TramaNode, pad: string) => { placed.add(n.id); out.push(`${pad}${mid(n.id)}${shape(n)}`); };
  for (const ph of nodes.filter((n) => n.type === 'phase')) {
    const kids = flow.filter((n) => n.parentId === ph.id);
    if (!kids.length) continue;
    out.push(`  subgraph ${mid(ph.id)}[${mq(labelOf(ph))}]`);
    kids.forEach((k) => decl(k, '    '));
    out.push('  end');
  }
  for (const ln of nodes.filter((n) => n.type === 'lanes')) {
    const a = absOf(ln, all), s = sizeOf(ln);
    const names = ((ln.data as D).lanes as string[]) ?? [];
    const vert = !!(ln.data as D).vertical;
    const band = (vert ? s.w : s.h - 34) / (names.length || 1);
    names.forEach((name, i) => {
      const kids = flow.filter((n) => {
        if (placed.has(n.id)) return false;
        const b = absOf(n, all), z = sizeOf(n), cx = b.x + z.w / 2, cy = b.y + z.h / 2;
        if (cx < a.x || cx > a.x + s.w || cy < a.y || cy > a.y + s.h) return false;
        const v = vert ? cx - a.x : cy - a.y - 34;
        return v >= band * i && v < band * (i + 1);
      });
      if (!kids.length) return;
      out.push(`  subgraph ${mid(ln.id)}_${i}[${mq(name)}]`);
      kids.forEach((k) => decl(k, '    '));
      out.push('  end');
    });
  }
  flow.filter((n) => !placed.has(n.id)).forEach((n) => decl(n, '  '));
  links.filter((e) => placed.has(e.source) && placed.has(e.target)).forEach((e) => {
    const lb = e.data?.label ? `|${mq(String(e.data.label))}|` : '';
    out.push(`  ${mid(e.source)} ${e.data?.dashed ? '-.->' : '-->'}${lb} ${mid(e.target)}`);
  });
  return out.join('\n') + '\n';
}

/* ---------- draw.io ---------- */
const x = xml;
const h = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

export function toDrawio(all: TramaNode[], edges: TramaEdge[], name: string): string {
  const nodes = inScope(all);
  const cells: string[] = [];
  const known = new Set<string>();
  const geo = (b: { x: number; y: number; w: number; h: number }) => `<mxGeometry x="${Math.round(b.x)}" y="${Math.round(b.y)}" width="${Math.round(b.w)}" height="${Math.round(b.h)}" as="geometry"/>`;
  const vertex = (id: string, value: string, style: string, b: { x: number; y: number; w: number; h: number }) => {
    known.add(id);
    cells.push(`<mxCell id="${x(id)}" value="${x(value)}" style="${style}" vertex="1" parent="1">${geo(b)}</mxCell>`);
  };
  const order = [...nodes].sort((a, b) => Number(b.type === 'phase' || b.type === 'lanes' || b.type === 'room') - Number(a.type === 'phase' || a.type === 'lanes' || a.type === 'room'));
  for (const n of order) {
    const d = n.data as D;
    const b = { ...absOf(n, all), ...sizeOf(n) };
    const c = String(d.color ?? 'branco');
    const fill = FILL(c) ?? '#FFFFFF', stroke = STROKE(c) ?? '#9A9A96';
    const base = `whiteSpace=wrap;html=1;fillColor=${fill};strokeColor=${stroke};fontColor=#1A1A18;`;
    const label = h(labelOf(n));
    switch (n.type) {
      case 'jornada': { const j = jornadaDe(n, all); cells.push(...drawioDaJornada(n.id, j.d, j.z, j.x, j.y, j.e)); break; }
      case 'line': {
        const pts = ((d.points as [number, number][]) ?? []).map(([px, py]) => [px + b.x, py + b.y]);
        if (pts.length < 2) break;
        const mid = pts.slice(1, -1).map(([px, py]) => `<mxPoint x="${Math.round(px)}" y="${Math.round(py)}"/>`).join('');
        const end = d.end === 'none' ? 'none' : 'classic', start = d.start && d.start !== 'none' ? 'classic' : 'none';
        cells.push(`<mxCell id="${x(n.id)}" value="${x(h(String(d.label ?? '')))}" style="html=1;endArrow=${end};startArrow=${start};${d.strokeStyle === 'dashed' || d.strokeStyle === 'dotted' ? 'dashed=1;' : ''}${d.shape === 'curve' ? 'curved=1;' : ''}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="${Math.round(pts[0][0])}" y="${Math.round(pts[0][1])}" as="sourcePoint"/><mxPoint x="${Math.round(pts[pts.length - 1][0])}" y="${Math.round(pts[pts.length - 1][1])}" as="targetPoint"/>${mid ? `<Array as="points">${mid}</Array>` : ''}</mxGeometry></mxCell>`);
        break;
      }
      case 'phase': vertex(n.id, `<b>${label}</b>`, `rounded=1;arcSize=2;dashed=1;verticalAlign=top;align=left;spacingLeft=12;spacingTop=6;${base}fillColor=none;`, b); break;
      case 'lanes': {
        const names = (d.lanes as string[]) ?? [];
        const vert = !!d.vertical;
        vertex(n.id, label, `swimlane;startSize=34;html=1;fillColor=${fill};strokeColor=${stroke};swimlaneFillColor=none;`, b);
        const band = (vert ? b.w : b.h - 34) / (names.length || 1);
        names.forEach((ln, i) => vertex(`${n.id}-l${i}`, h(ln), `swimlane;horizontal=${vert ? 1 : 0};startSize=${vert ? 30 : 40};html=1;fillColor=${fill};strokeColor=${stroke};swimlaneFillColor=none;`,
          vert ? { x: b.x + band * i, y: b.y + 34, w: band, h: b.h - 34 } : { x: b.x, y: b.y + 34 + band * i, w: b.w, h: band }));
        break;
      }
      case 'table': {
        const fields = (d.fields as { n: string; t?: string; k?: string }[]) ?? [];
        const rows = fields.map((f) => `${f.k ? `<b>${f.k.toUpperCase()}</b> ` : ''}${h(f.n)}${f.t ? ` <i>${h(f.t)}</i>` : ''}`).join('<br>');
        vertex(n.id, `<b>${label}</b><hr>${rows}`, `rounded=1;arcSize=4;align=left;verticalAlign=top;spacingLeft=8;spacingTop=4;${base}`, b); break;
      }
      case 'room': {
        const sc = Number(d.scale) || ROOM_SCALE;
        const area = ((b.w / sc) * (b.h / sc)).toFixed(2).replace('.', ',');
        const floor = d.floor === 'grama' ? '#E3F5EA' : d.floor === 'agua' ? '#DCEBFB' : d.floor === 'madeira' ? '#F5E7D6' : '#FFFFFF';
        vertex(n.id, `<b>${label}</b><br>${area} m²`, `whiteSpace=wrap;html=1;fillColor=${floor};strokeColor=#1A1A18;strokeWidth=5;`, b); break;
      }
      case 'opening': vertex(n.id, '', `shape=${d.kind === 'janela' ? 'mxgraph.floorplan.window' : d.kind === 'correr' ? 'mxgraph.floorplan.doorSlidingGlass' : d.kind === 'porta-dupla' ? 'mxgraph.floorplan.doorDouble' : 'mxgraph.floorplan.doorLeft'};html=1;rotation=${Number(d.rot) || 0};fillColor=#FFFFFF;strokeColor=#1A1A18;`, b); break;
      case 'note': vertex(n.id, `${d.label ? `<b>${h(String(d.label))}</b><br>` : ''}${h(String(d.text ?? ''))}`, `shape=note;size=14;align=left;verticalAlign=top;spacingLeft=8;spacingTop=4;${base}fillColor=${d.color ? fill : '#FFF7DB'};`, b); break;
      case 'text': vertex(n.id, label, 'text;html=1;whiteSpace=wrap;align=left;fontColor=#1A1A18;', b); break;
      case 'decision': vertex(n.id, label, `rhombus;${base}`, b); break;
      case 'shape': {
        const L = typeof d.letra === 'number' ? d.letra : 0, forte = d.fill === 'forte', sub = d.sub ? `<br><font style="font-size:${L ? Math.round(L * 0.846) : 10}px">${h(String(d.sub))}</font>` : '';
        const map: Record<string, string> = { ellipse: 'ellipse;', diamond: 'rhombus;', pill: 'rounded=1;arcSize=50;', round: 'rounded=1;', hexagon: 'shape=hexagon;perimeter=hexagonPerimeter2;', parallelogram: 'shape=parallelogram;', cylinder: 'shape=cylinder3;boundedLbl=1;size=10;', document: 'shape=document;boundedLbl=1;', rect: '', seta: `shape=step;perimeter=stepPerimeter;fixedSize=1;size=${Math.round(bico(b.w, b.h))};`, divisa: `shape=step;perimeter=stepPerimeter;fixedSize=1;size=${Math.round(bico(b.w, b.h))};` };
        const [cabeca, ...resto] = label.split('<br>'), escrito = d.negrito ? `<b>${label}</b>` : d.cabeca && resto.length ? `<b>${cabeca}</b><br>${resto.join('<br>')}` : label;
        vertex(n.id, `${d.icon ? `<i>[${h(String(d.icon))}]</i><br>` : ''}${escrito}${sub}`, `${(Object.hasOwn(map, String(d.shape)) && map[String(d.shape)]) || (d.shape === 'rect' ? '' : 'rounded=1;')}${base}${forte ? `fillColor=${tomDe(c)?.forte ?? '#4B5568'};strokeColor=${tomDe(c)?.forte ?? '#4B5568'};fontColor=#FFFFFF;` : ''}${L ? `fontSize=${L};spacing=0;` : ''}`, b); break;
      }
      case 'card': {
        const tags = ((d.tags as { t: string }[]) ?? []).map((g) => h(g.t)).join(' · ');
        const meta = [d.status ? `● ${h(String(d.status))}` : '', tags, ((d.people as string[]) ?? []).length ? `👤 ${h(((d.people as string[]) ?? []).join(', '))}` : ''].filter(Boolean).join('<br>');
        vertex(n.id, `<b>${label}</b>${d.text ? `<br><font color="#6B6B66">${h(String(d.text))}</font>` : ''}${meta ? `<br><font style="font-size:10px">${meta}</font>` : ''}`,
          `rounded=1;arcSize=6;align=left;verticalAlign=top;spacingLeft=10;spacingTop=6;whiteSpace=wrap;html=1;fillColor=${d.dark ? '#17171C' : '#FFFFFF'};strokeColor=${d.color ? stroke : '#D9D9D5'};fontColor=${d.dark ? '#F3F3F6' : '#1A1A18'};`, b);
        break;
      }
      case 'hub': vertex(n.id, `<b>${label}</b>${d.sub ? `<br>${h(String(d.sub))}` : ''}`, `${d.shape === 'hexagono' ? 'shape=hexagon;perimeter=hexagonPerimeter2;' : d.shape === 'quadrado' ? 'rounded=1;' : 'ellipse;'}whiteSpace=wrap;html=1;fillColor=#E6EBFF;strokeColor=#3D6FE0;strokeWidth=2;fontColor=#1A1A18;`, b); break;
      case 'app': vertex(n.id, `<b>${label}</b><hr><font style="font-size:10px">${h(String(d.content ?? '')).split('<br>').slice(0, 12).join('<br>')}</font>`, `rounded=1;arcSize=4;align=left;verticalAlign=top;spacingLeft=8;spacingTop=4;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#D9D9D5;fontColor=#1A1A18;`, b); break;
      case 'group': {
        const rows = ((d.rows as { t: string; sub?: string }[]) ?? []).map((r) => `${h(r.t)}${r.sub ? ` <font color="#6B6B66">${h(r.sub)}</font>` : ''}`).join('<br>');
        vertex(n.id, `<b>${label}</b><hr>${rows}`, `rounded=1;arcSize=6;align=left;verticalAlign=top;spacingLeft=8;spacingTop=4;${base}fillColor=#FFFFFF;`, b); break;
      }
      case 'pin': vertex(n.id, label, `ellipse;html=1;whiteSpace=wrap;fillColor=${STROKE(d.color ?? 'roxo') ?? '#7C5CE0'};strokeColor=#FFFFFF;fontColor=#1A1A18;labelPosition=center;verticalLabelPosition=bottom;verticalAlign=top;`, { ...b, w: 28, h: 28 }); break;
      case 'widget': {
        const k = String(d.kind ?? 'metrica');
        const val = k === 'status' ? ((d.items as { t: string; s?: string; v?: string }[]) ?? []).map((i) => `${h(i.t)} — ${h(i.s ?? '')} ${h(i.v ?? '')}`).join('<br>')
          : k === 'barras' || k === 'linha' ? ((d.values as number[]) ?? []).join(' · ') : k === 'interruptor' ? (d.on ? 'Ligado' : 'Desligado') : `<font style="font-size:20px"><b>${h(String(d.value ?? ''))}${h(String(d.unit ?? ''))}</b></font>`;
        vertex(n.id, `${label}<br>${val}`, `rounded=1;arcSize=8;align=left;verticalAlign=top;spacingLeft=10;spacingTop=6;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#D9D9D5;fontColor=#1A1A18;`, b); break;
      }
      case 'casa': {
        const c = normCasa(d), o = orcar(c);
        vertex(n.id, `<b>${h(c.title)}</b><br><font color="#6B6B66">${h(o.area.toLocaleString('pt-BR', { maximumFractionDigits: 1 }))} m² · ${c.niveis.reduce((s, x) => s + ambientes(x).length, 0)} cômodos</font><hr>${o.etapas.map((e) => `${h(e.etapa)}: ${h(money(c, e.total, 0))}`).join('<br>')}<br><b>Total ${h(money(c, o.total, 0))}</b>`,
          `rounded=1;arcSize=4;align=left;verticalAlign=top;spacingLeft=10;spacingTop=6;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#D9D9D5;fontColor=#1A1A18;`, b);
        break;
      }
      case 'build': {
        const bd = normBuild(d as Partial<BuildData>), r = budget(bd);
        vertex(n.id, `<b>${label}</b><br><font color="#6B6B66">${h(BUILD_LABEL[bd.kind])} · ${bd.w} × ${bd.d} × ${bd.h} m · ${h(COVERS[bd.cover].label)}</font><hr>${r.lines.slice(0, 14).map((l) => `${h(l.t)} — ${h(money(bd, l.total, 0))}`).join('<br>')}<br><b>Total ${h(money(bd, r.total, 0))}</b>`,
          `rounded=1;arcSize=4;align=left;verticalAlign=top;spacingLeft=10;spacingTop=6;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#D9D9D5;fontColor=#1A1A18;`, b);
        break;
      }
      default: if (label || ['step', 'milestone', 'checklist', 'link'].includes(n.type!)) vertex(n.id, label, `rounded=1;arcSize=8;${base}`, b);
    }
  }
  const caixa = new Map(noFormas(all).map((n) => [n.id, n]));
  edges.filter((e) => known.has(e.source) && known.has(e.target) && !e.data?.attach).forEach((e) => {
    const d = e.data ?? {}, a = caixa.get(e.source), b = caixa.get(e.target), la = (e.sourceHandle ?? 'r') as Lado, lb = (e.targetHandle ?? 'l') as Lado;
    const meio = (q: NoForma, l: Lado): [number, number] => (l === 't' ? [q.x + q.w / 2, q.y] : l === 'b' ? [q.x + q.w / 2, q.y + q.h] : l === 'l' ? [q.x, q.y + q.h / 2] : [q.x + q.w, q.y + q.h / 2]);
    // caminho preso: as pontas saem do ponto certo da borda e as dobras vão escritas
    const p = a && b && d.pontos && SAIDA.test(la) && SAIDA.test(lb) ? caminhoPreso(d.pontos, meio(a, la), meio(b, lb), la, lb) : null, f2 = (v: number) => +v.toFixed(4);
    const preso = p && a && b ? `exitX=${f2((p[0][0] - a.x) / a.w)};exitY=${f2((p[0][1] - a.y) / a.h)};exitPerimeter=0;entryX=${f2((p[p.length - 1][0] - b.x) / b.w)};entryY=${f2((p[p.length - 1][1] - b.y) / b.h)};entryPerimeter=0;labelBackgroundColor=#FFFFFF;fontSize=${Number(d.letra) || 11};` : '';
    const geom = p ? `<mxGeometry${d.label && typeof d.em === 'number' ? ` x="${f2(d.em * 2 - 1)}"` : ''} relative="1" as="geometry">${p.length > 2 ? `<Array as="points">${p.slice(1, -1).map(([q, r]) => `<mxPoint x="${f2(q)}" y="${f2(r)}"/>`).join('')}</Array>` : ''}</mxGeometry>` : '<mxGeometry relative="1" as="geometry"/>';
    cells.push(`<mxCell id="${x(e.id)}" value="${x(h(String(d.label ?? '')))}" style="${!p && d.shape === 'curve' ? 'curved=1;' : !p && d.shape === 'straight' ? '' : 'edgeStyle=orthogonalEdgeStyle;rounded=1;'}html=1;endArrow=${d.arrows === 'none' ? 'none' : 'classic'};startArrow=${d.arrows === 'both' ? 'classic' : 'none'};${d.dashed || d.dotted ? 'dashed=1;' : ''}${d.color && d.color !== 'acento' ? `strokeColor=${(p ? tomDe(d.color)?.ln : STROKE(d.color)) ?? '#1A1A18'};` : ''}${d.width ? `strokeWidth=${d.width};` : ''}${preso}" edge="1" parent="1" source="${x(e.source)}" target="${x(e.target)}">${geom}</mxCell>`);
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="trama" type="device"><diagram id="trama" name="${x(name)}"><mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel></diagram></mxfile>\n`;
}

const SAIDA = /^[tlbr]$/;

/* ---------- PowerPoint e PDF com letra ---------- */
const POS: Record<Lado, Position> = { t: Position.Top, r: Position.Right, b: Position.Bottom, l: Position.Left };
/** O mesmo caminho em ângulo reto que a ligação faz no quadro. */
const rota = (a: [number, number], la: Lado, b: [number, number], lb: Lado): [number, number][] => limparPontos(lerCaminho(getSmoothStepPath({ sourceX: a[0], sourceY: a[1], sourcePosition: POS[la], targetX: b[0], targetY: b[1], targetPosition: POS[lb], borderRadius: 0, offset: 20 })[0]).flatMap((c) => (c[0] === 'Z' ? [] : [[c[c.length - 2], c[c.length - 1]] as [number, number]])));
const noFormas = (all: TramaNode[]): NoForma[] => inScope(all).filter((n) => !n.hidden).map((n) => ({ id: n.id, type: n.type, data: n.data, zIndex: n.zIndex, ...absOf(n, all), ...sizeOf(n) }));
/** Casa e estrutura 3D viram o resumo da conta, como no draw.io. */
function resumo(n: NoForma) {
  if (n.type === 'casa') { const c = normCasa(n.data), o = orcar(c); return { titulo: c.title, linhas: [`${o.area.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m² · ${c.niveis.reduce((q, v) => q + ambientes(v).length, 0)} cômodos`, ...o.etapas.map((e) => `${e.etapa}: ${money(c, e.total, 0)}`), `Total ${money(c, o.total, 0)}`] }; }
  if (n.type === 'build') { const b = normBuild(n.data as Partial<BuildData>), r = budget(b); return { titulo: String(n.data.title ?? n.data.name ?? BUILD_LABEL[b.kind]), linhas: [`${BUILD_LABEL[b.kind]} · ${b.w} × ${b.d} × ${b.h} m · ${COVERS[b.cover].label}`, ...r.lines.slice(0, 14).map((l) => `${l.t}: ${money(b, l.total, 0)}`), `Total ${money(b, r.total, 0)}`] }; }
  return null;
}
/** O quadro (ou a escolha) em formas, no tema claro: slide e papel são brancos. */
export function folhaDe(all: TramaNode[], edges: TramaEdge[], cores: Cores = CORES_CLARAS): Folha {
  return formasDoQuadro(noFormas(all), edges, (n) => { const d = normJornada(n.data); return { d, z: desenhar(d) }; }, rota, cores, resumo);
}
/** Um slide editável do tamanho do quadro. `fora` conta o que não vira forma (tela ao vivo, elemento sem texto). */
export async function toPptx(all: TramaNode[], edges: TramaEdge[], name: string, cores?: Cores): Promise<{ blob: Blob; fora: number }> {
  const f = folhaDe(all, edges, cores); return { blob: new Blob([await pptxDe(f, name)], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }), fora: f.fora };
}
/** PDF com letra que se seleciona, ou null quando algum elemento só sai certo como imagem. */
export async function toPdfVetor(all: TramaNode[], edges: TramaEdge[], name: string, o: { retrato?: Retrato; cores?: Cores } = {}): Promise<Blob | null> {
  if (!soVetor(noFormas(all), edges)) return null;
  return new Blob([await pdfDe(folhaDe(all, edges, o.cores), name, { retrato: o.retrato })], { type: 'application/pdf' });
}

/* ---------- PDF (uma página com a imagem do quadro) ---------- */
async function toJpeg(png: Blob): Promise<{ bytes: Uint8Array; w: number; h: number }> {
  const bmp = await createImageBitmap(png);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0);
  const jpg = await new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('jpeg'))), 'image/jpeg', 0.92));
  return { bytes: new Uint8Array(await jpg.arrayBuffer()), w: bmp.width, h: bmp.height };
}

/** PDF de uma página do tamanho da imagem (escala: a imagem é gerada em 2×). */
export async function toPdf(png: Blob, scale = 2, title = 'trama'): Promise<Blob> {
  const img = await toJpeg(png);
  const pw = +(img.w / scale * 0.75).toFixed(2), ph = +(img.h / scale * 0.75).toFixed(2);
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  const push = (p: string | Uint8Array) => { const b = typeof p === 'string' ? enc.encode(p) : p; parts.push(b); len += b.length; };
  const obj = (n: number, body: string | (string | Uint8Array)[]) => { offsets[n] = len; push(`${n} 0 obj\n`); (Array.isArray(body) ? body : [body]).forEach(push); push('\nendobj\n'); };
  const safe = title.replace(/[()\\]/g, '').replace(/[^\x20-\x7e]/g, '?');
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
  const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  obj(4, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  obj(5, [`<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`, img.bytes, '\nendstream']);
  obj(6, `<< /Title (${safe}) /Producer (trama) >>`);
  const xref = len;
  push(`xref\n0 7\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
