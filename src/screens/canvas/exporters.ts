import { ambientes, normCasa } from '../../data/casa';
import { orcar } from '../../data/casaCusto';
import type { TramaEdge, TramaNode } from '../../data/types';
import { BUILD_LABEL, COVERS, budget, money, normBuild, type BuildData } from '../../data/build';
import { ROOM_SCALE } from '../../data/types';
import { absOf, sizeOf } from './arrange';

/**
 * Exportações para outras ferramentas: Mermaid (texto), draw.io (XML do diagrams.net) e PDF (imagem numa página).
 */
type D = Record<string, unknown>;
const FILL: Record<string, string> = { amarelo: '#FFF7DB', laranja: '#FFEBDD', rosa: '#FDE7EF', roxo: '#EFEAFD', azul: '#E6EEFD', verde: '#E3F5EA', cinza: '#F1F1EF', branco: '#FFFFFF' };
const STROKE: Record<string, string> = { amarelo: '#E9D38C', laranja: '#F2B98F', rosa: '#EFB0C6', roxo: '#C6B8F2', azul: '#A9C0F2', verde: '#A3D9B6', cinza: '#9A9A96', branco: '#9A9A96' };

/** Texto principal de um elemento. */
export function labelOf(n: TramaNode): string {
  const d = n.data as D;
  const s = (v: unknown) => (v == null ? '' : String(v));
  switch (n.type) {
    case 'note': return s(d.text).split('\n').map((l) => l.replace(/^[-*#>\s]+|\*\*/g, '')).filter(Boolean)[0] ?? s(d.label);
    case 'room': return s(d.name);
    case 'shape': case 'text': return s(d.text);
    default: return s(d.title ?? d.text ?? d.name ?? d.label);
  }
}
const inScope = (nodes: TramaNode[]) => nodes.filter((n) => !(n.data as D).draft);

/* ---------- Mermaid ---------- */
const SPLIT = '%%--trama-split--%%';
/** Mermaid aceita um diagrama por bloco: com entidades e fluxo juntos, sai Markdown com dois blocos. */
export function mermaidFile(all: TramaNode[], edges: TramaEdge[]): { text: string; ext: 'mmd' | 'md' } {
  const t = toMermaid(all, edges);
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
const x = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
    const fill = FILL[c] ?? '#FFFFFF', stroke = STROKE[c] ?? '#9A9A96';
    const base = `whiteSpace=wrap;html=1;fillColor=${fill};strokeColor=${stroke};fontColor=#1A1A18;`;
    const label = h(labelOf(n));
    switch (n.type) {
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
        const sub = d.sub ? `<br><font style="font-size:10px">${h(String(d.sub))}</font>` : '';
        const map: Record<string, string> = { ellipse: 'ellipse;', diamond: 'rhombus;', pill: 'rounded=1;arcSize=50;', round: 'rounded=1;', hexagon: 'shape=hexagon;perimeter=hexagonPerimeter2;', parallelogram: 'shape=parallelogram;', cylinder: 'shape=cylinder3;boundedLbl=1;size=10;', document: 'shape=document;boundedLbl=1;', rect: '' };
        vertex(n.id, `${d.icon ? `<i>[${h(String(d.icon))}]</i><br>` : ''}${label}${sub}`, `${map[String(d.shape)] ?? 'rounded=1;'}${base}`, b); break;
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
      case 'pin': vertex(n.id, label, `ellipse;html=1;whiteSpace=wrap;fillColor=${STROKE[String(d.color ?? 'roxo')] ?? '#7C5CE0'};strokeColor=#FFFFFF;fontColor=#1A1A18;labelPosition=center;verticalLabelPosition=bottom;verticalAlign=top;`, { ...b, w: 28, h: 28 }); break;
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
  edges.filter((e) => known.has(e.source) && known.has(e.target) && !e.data?.attach).forEach((e) => {
    cells.push(`<mxCell id="${x(e.id)}" value="${x(h(String(e.data?.label ?? '')))}" style="${e.data?.shape === 'curve' ? 'curved=1;' : e.data?.shape === 'straight' ? '' : 'edgeStyle=orthogonalEdgeStyle;rounded=1;'}html=1;endArrow=${e.data?.arrows === 'none' ? 'none' : 'classic'};startArrow=${e.data?.arrows === 'both' ? 'classic' : 'none'};${e.data?.dashed || e.data?.dotted ? 'dashed=1;' : ''}${e.data?.color && e.data.color !== 'acento' ? `strokeColor=${STROKE[e.data.color] ?? '#1A1A18'};` : ''}${e.data?.width ? `strokeWidth=${e.data.width};` : ''}" edge="1" parent="1" source="${x(e.source)}" target="${x(e.target)}"><mxGeometry relative="1" as="geometry"/></mxCell>`);
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="trama" type="device"><diagram id="trama" name="${x(name)}"><mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel></diagram></mxfile>\n`;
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
