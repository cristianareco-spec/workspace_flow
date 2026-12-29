import type { ReactNode } from 'react';
import { linkParaMostrar } from '../data/enderecos';

/** Markdown simples (títulos, listas, tabelas, blocos de código, links, negrito e itálico) sem HTML cru. */
export function Markdown({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const lines = text.replace(/\r/g, '').split('\n');
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  let codigo: string[] | null = null; // dentro de ``` tudo é código, até a marca de fim (ou o fim do texto, enquanto ele ainda chega)
  const flushCodigo = () => { if (codigo) { out.push(<pre key={out.length} tabIndex={0}><code>{codigo.join('\n')}</code></pre>); codigo = null; } };
  const flushPara = () => { if (para.length) { out.push(<p key={out.length}>{inline(para.join(' '))}</p>); para = []; } };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((t, i) => <li key={i}>{inline(t)}</li>);
    out.push(list.ordered ? <ol key={out.length}>{items}</ol> : <ul key={out.length}>{items}</ul>);
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    if (/^\s*(?:```|~~~)/.test(line)) { if (codigo) flushCodigo(); else { flushPara(); flushList(); codigo = []; } continue; }
    if (codigo) { codigo.push(lines[i]); continue; }
    // tabela: uma linha de títulos seguida da linha de traços
    if (/^\s*\|.*\|$/.test(line) && /^\s*\|(?:\s*:?-+:?\s*\|)+$/.test((lines[i + 1] ?? '').trimEnd())) {
      flushPara(); flushList(); const corpo: string[][] = []; let j = i + 2;
      for (; /^\s*\|.*\|$/.test((lines[j] ?? '').trimEnd()); j++) corpo.push(celulas(lines[j]));
      out.push(<div className="md-tab" key={out.length} tabIndex={0}><table><thead><tr>{celulas(line).map((c, k) => <th key={k}>{inline(c)}</th>)}</tr></thead><tbody>{corpo.map((l, k) => <tr key={k}>{l.map((c, n) => <td key={n}>{inline(c)}</td>)}</tr>)}</tbody></table></div>);
      i = j - 1; continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    const ul = line.match(/^\s*[-*•]\s+(?:\[( |x)\]\s+)?(.*)$/i);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if (h) { flushPara(); flushList(); const L = h[1].length; out.push(L <= 2 ? <h3 key={out.length}>{inline(h[2])}</h3> : <h4 key={out.length}>{inline(h[2])}</h4>); continue; }
    if (ul || ol) {
      flushPara();
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] }; }
      list.items.push(ol ? ol[1] : ul![2]);
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushPara(); flushList(); flushCodigo();
  return <div className="md">{out}</div>;
}
const celulas = (l: string) => l.trim().slice(1, -1).split('|').map((c) => c.trim());

function inline(s: string): ReactNode[] {
  const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`|!?\[[^\]]*\]\([^()\s]+\)|\*[^*]+\*|(?<!\w)_[^_]+_(?!\w))/g); // nome_de_arquivo não vira itálico
  return parts.map((p, i) => {
    const l = /^(!?)\[([^\]]*)\]\(([^()\s]+)\)$/.exec(p);
    if (l) {
      const d = linkParaMostrar(l[2], l[3]);
      // Imagem de fora nunca carrega: só pedir a imagem já contaria a alguém o que está no endereço dela.
      if (l[1]) return <code key={i} title={l[3]}>{`imagem: ${d?.texto || l[2] || l[3]}${d?.site ? ` (${d.site})` : ''}`}</code>;
      // Só endereço da internet vira link, e o site de verdade aparece junto; caminho de arquivo aparece como nome.
      return d ? <a key={i} href={d.href} title={d.href} target="_blank" rel="noreferrer">{d.texto}{d.site && <small> ({d.site})</small>}</a> : <code key={i} title={l[3]}>{l[2]}</code>;
    }
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(p)) return <code key={i}>{p.slice(1, -1)}</code>;
    if (/^(\*[^*]+\*|_[^_]+_)$/.test(p)) return <em key={i}>{p.slice(1, -1)}</em>;
    return p;
  });
}
