/** A Jornada em draw.io e Mermaid (0.48). Puro: recebe o dado e o desenho prontos do motor e devolve texto. */
import type { JornadaData, TipoLiga } from './jornada.ts';
import { PALETA_CLARA, type Desenho } from './jornadaDesenho.ts';
import { xml } from './pptx.ts';
import { formasDaJornada, limparPontos, type Forma } from './quadroFormas.ts';

const n = (v: number) => String(Math.round(v * 100) / 100), html = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const conteudo = (f: Forma) => (f.texto ?? []).map((p) => p.r.map((r) => { const t = `<font color="${r.cor}" style="font-size:${n(r.tam)}px">${html(r.t)}</font>`; return (r.peso ?? 400) > 400 ? `<b>${t}</b>` : t; }).join('')).join('<br>');
/** Células do draw.io: seta de fase, raia com os passos dentro (mover a raia leva os passos) e ligações presas, no mesmo caminho do desenho. */
export function drawioDaJornada(id: string, d: JornadaData, z: Desenho, ox = 0, oy = 0, e = 1): string[] {
  const pecas = formasDaJornada(d, z, ox, oy, e, `${id}/`), porId = new Map(pecas.map((p) => [p.id, p])), quem = new Map(d.passos.map((p) => [`${id}/passo:${p.id}`, `${id}/raia:${p.papel}`])), out: string[] = [], ligas = new Map(d.ligas.map((l) => [`${id}/fio:${l.id}`, l]));
  for (const p of pecas) {
    if (p.k === 'forma') {
      if (p.id.startsWith(`${id}/rotulo:`)) continue; // o rótulo vai na própria ligação
      const pai = quem.get(p.id) ?? (p.id.startsWith(`${id}/papel:`) ? p.id.replace('/papel:', '/raia:') : ''), base = porId.get(pai) as Forma | undefined, raio = ((p.aj?.[0] ?? 0) * Math.min(p.w, p.h)) / 100000, solto = !p.fundo;
      const jeito = p.geo === 'chevron' ? `shape=step;perimeter=stepPerimeter;fixedSize=1;size=${n(raio)};` : p.geo === 'homePlate' ? `shape=mxgraph.arrows2.arrow;dy=0;dx=${n(raio)};notch=0;` : solto ? 'text;' : `rounded=${raio ? 1 : 0};absoluteArcSize=1;arcSize=${n(raio * 2)};`, m = p.margem ?? [0, 0, 0, 0], al = p.texto?.[0]?.al === 'ctr' ? 'center' : 'left';
      const estilo = `${jeito}html=1;whiteSpace=wrap;fillColor=${p.fundo ?? 'none'};strokeColor=${p.traco ?? 'none'};${p.traco ? `strokeWidth=${n(p.esp ?? 1)};` : ''}fontFamily=Arial;align=${al};verticalAlign=${p.ancora === 't' ? 'top' : 'middle'};spacing=0;spacingLeft=${n(m[0])};spacingRight=${n(m[2])};${p.id.includes('/raia:') ? 'container=1;collapsible=0;recursiveResize=0;' : ''}`;
      out.push(`<mxCell id="${xml(p.id)}" value="${xml(conteudo(p))}" style="${estilo}" vertex="1" parent="${base ? xml(pai) : '1'}"><mxGeometry x="${n(p.x - (base?.x ?? 0))}" y="${n(p.y - (base?.y ?? 0))}" width="${n(p.w)}" height="${n(p.h)}" as="geometry"/></mxCell>`); continue;
    }
    const pts = limparPontos(p.pontos), a = pts[0], b = pts[pts.length - 1], fa = p.de && porId.get(p.de[0]) as Forma, fb = p.para && porId.get(p.para[0]) as Forma, l = ligas.get(p.id), rot = z.caixas.find((c) => c.tipo === 'rotulo' && c.de === l?.id);
    const frac = (f: Forma, q: [number, number]) => [(q[0] - f.x) / f.w, (q[1] - f.y) / f.h].map((v) => String(Math.round(v * 10000) / 10000));
    // o rótulo vai preso à linha: de -1 (saída) a 1 (chegada), pelo comprimento
    let onde = 0; if (rot) { const c = [ox + (rot.x + rot.w / 2) * e, oy + (rot.y + rot.h / 2) * e]; let anda = 0, total = 0, melhor = Infinity; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], comp = Math.hypot(x1 - x0, y1 - y0), t = Math.max(0, Math.min(1, ((c[0] - x0) * (x1 - x0) + (c[1] - y0) * (y1 - y0)) / (comp * comp || 1))), dist = Math.hypot(x0 + (x1 - x0) * t - c[0], y0 + (y1 - y0) * t - c[1]); if (dist < melhor - 0.01) { melhor = dist; anda = total + comp * t; } total += comp; } onde = (2 * anda) / (total || 1) - 1; }
    const estilo = `${fa ? 'edgeStyle=orthogonalEdgeStyle;' : ''}rounded=0;html=1;endArrow=${p.fim ? 'block' : 'none'};endFill=1;endSize=${n(7 * e)};strokeColor=${p.cor};strokeWidth=${n(p.esp)};${p.pontilhado ? `dashed=1;fixDash=1;dashPattern=${n(6 * e)} ${n(4 * e)};` : ''}fontFamily=Arial;fontSize=${n(11 * e)};fontColor=${l?.tipo === 'erro' ? PALETA_CLARA.erro : PALETA_CLARA.tinta};labelBackgroundColor=${PALETA_CLARA.folha};${fa ? (([x, y]) => `exitX=${x};exitY=${y};exitDx=0;exitDy=0;exitPerimeter=0;`)(frac(fa, a)) : ''}${fb ? (([x, y]) => `entryX=${x};entryY=${y};entryDx=0;entryDy=0;entryPerimeter=0;`)(frac(fb, b)) : ''}`;
    const meio = pts.slice(1, -1).map(([x, y]) => `<mxPoint x="${n(x)}" y="${n(y)}"/>`).join('');
    out.push(`<mxCell id="${xml(p.id)}" value="${xml(html(l?.rotulo ?? ''))}" style="${estilo}" edge="1" parent="1"${fa ? ` source="${xml(fa.id)}"` : ''}${fb ? ` target="${xml(fb.id)}"` : ''}><mxGeometry${rot ? ` x="${Math.round(onde * 10000) / 10000}"` : ''} relative="1" as="geometry"><mxPoint x="${n(a[0])}" y="${n(a[1])}" as="sourcePoint"/><mxPoint x="${n(b[0])}" y="${n(b[1])}" as="targetPoint"/>${meio ? `<Array as="points">${meio}</Array>` : ''}</mxGeometry></mxCell>`);
  }
  return out;
}

/* ---------- Mermaid ---------- */
/** Texto entre aspas do Mermaid: os sinais que ele lê como marcação viram código. */
export const textoMermaid = (t: string) => xml(t).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/[#"<>`*_\\&]/g, (c) => `#${c.charCodeAt(0)};`).replace(/\s*\n\s*/g, '<br/>') || ' ';
const SETA: Record<TipoLiga, string> = { principal: '-->', alternativo: '-.->', erro: '-.->' };
/** A Jornada como fluxograma: um grupo por papel, da esquerda para a direita, e a fase escrita em cada passo. O Mermaid não tem raia com coluna. */
export function mermaidDaJornada(d: JornadaData, z: Desenho): string {
  const id = new Map(d.passos.map((p, i) => [p.id, `p${i + 1}`])), out = ['---', `title: ${JSON.stringify(xml(d.titulo).replace(/&[^;]+;/g, ' ') || 'Jornada')}`, '---', 'flowchart LR'], T = textoMermaid, C = PALETA_CLARA;
  const nome = (k: number) => `${d.numeros === false ? '' : `${k + 1} · `}${d.fases[k].t}`;
  d.papeis.forEach((r, i) => {
    const meus = d.passos.filter((p) => p.papel === r.id).sort((a, b) => { const f = d.fases.findIndex((x) => x.id === a.fase) - d.fases.findIndex((x) => x.id === b.fase); return f || z.lugares[a.id].col - z.lugares[b.id].col || z.lugares[a.id].lin - z.lugares[b.id].lin; }); if (!meus.length) return;
    out.push(`  subgraph r${i + 1}["${T(r.t)}${r.sub ? ` · ${T(r.sub)}` : ''}"]`);
    for (const p of meus) { const t = [p.nome ? `<b>${T(p.nome)}</b>` : '', p.t ? T(p.t) : '', p.sub ? `<small>${T(p.sub)}</small>` : '', `<small>${T(nome(d.fases.findIndex((f) => f.id === p.fase)))}</small>`].filter(Boolean).join('<br/>'); out.push(`    ${id.get(p.id)}${p.tipo === 'fim' ? `(["${t}"])` : `["${t}"]`}${p.tipo === 'erro' ? ':::recusa' : p.tipo === 'fim' ? ':::final' : ':::passo'}`); }
    out.push('  end');
  });
  d.ligas.forEach((l) => out.push(`  ${id.get(l.de)} ${SETA[l.tipo ?? 'principal']}${l.rotulo ? `|"${T(l.rotulo)}"|` : ''} ${id.get(l.para)}`));
  out.push(`  classDef passo fill:${C.cartao},stroke:${C.fio},color:${C.tinta}`, `  classDef recusa fill:${C['erro.fraco']},stroke:${C['erro.borda']},color:${C.tinta}`, `  classDef final fill:${C['petroleo.forte']},stroke:${C['petroleo.forte']},color:${C.claro}`);
  d.papeis.forEach((r, i) => { if (!d.passos.some((p) => p.papel === r.id)) return; const c = z.caixas.find((q) => q.tipo === 'raia' && q.de === r.id); if (c) out.push(`  style r${i + 1} fill:${C[c.fundo]},stroke:${C[c.fundo]},color:${C.tinta}`); });
  const erros = d.ligas.flatMap((l, i) => (l.tipo === 'erro' ? [i] : [])); if (erros.length) out.push(`  linkStyle ${erros.join(',')} stroke:${C['erro.borda']}`);
  return out.join('\n') + '\n';
}
