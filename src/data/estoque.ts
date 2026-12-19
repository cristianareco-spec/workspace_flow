/**
 * Estoque na cena: liga a quantidade de uma peça (palete, caixas, estante) a dados de verdade do quadro.
 * Regra pura, sem tela: dado o quadro, devolve a cena com as quantidades já resolvidas.
 */
import { rowsOf } from './boardData';
import { ESTOQUE, nivelEstoque, type FonteEstoque, type SceneData, type SceneItem } from './scene';
import type { TramaNode } from './types';

const num = (s: string) => { const n = Number(String(s ?? '').replace(/[R$%\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : NaN; };

/** O número que a fonte dá agora. null = a fonte sumiu ou não tem esse dado (a peça diz isso, não inventa). */
export function valorDaFonte(nodes: TramaNode[], f: FonteEstoque): number | null {
  const b = rowsOf(nodes, f.conta);
  if (!b) return null;
  if (f.modo === 'contar') return b.rows.length;
  const campo = f.campo && b.cols.includes(f.campo) ? f.campo : b.numeric[0];
  if (!campo) return null;
  if (f.modo === 'somar') return b.rows.reduce((a, r) => a + (Number.isNaN(num(r[campo])) ? 0 : num(r[campo])), 0);
  const linha = b.rows.find((r) => r[b.title] === f.linha);
  if (!linha) return null;
  const v = num(linha[campo]);
  return Number.isNaN(v) ? null : v;
}

export const fmtQtd = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

/** Texto do rótulo: "12 de 40 caixas · repor". */
export function textoEstoque(i: SceneItem): string {
  const n = nivelEstoque(i);
  if (!n) return '';
  return `${fmtQtd(n.qtd)}${i.cap ? ` de ${fmtQtd(n.cap)}` : ''} ${n.un}${n.baixo ? ' · repor' : ''}`;
}

/** Ids dos elementos do quadro de que a cena depende (para redesenhar quando eles mudam). */
export const fontesDaCena = (d: Pick<SceneData, 'items'>) => [...new Set(d.items.filter((i) => ESTOQUE[i.t] && i.fonte).map((i) => i.fonte!.conta))];

/**
 * Devolve a cena pronta para desenhar: quantidade vinda da fonte, rótulo com o número e destaque quando falta.
 * Fonte que sumiu: a peça fica sem número e o rótulo avisa "sem dados".
 */
export function comEstoque<T extends Pick<SceneData, 'items'>>(d: T, nodes: TramaNode[]): T {
  if (!d.items.some((i) => ESTOQUE[i.t] && (i.qtd != null || i.fonte))) return d;
  return { ...d, items: d.items.map((i) => {
    if (!ESTOQUE[i.t] || (i.qtd == null && !i.fonte)) return i;
    let x = i;
    if (i.fonte) {
      const v = valorDaFonte(nodes, i.fonte);
      if (v == null) return { ...i, qtd: undefined, sub: [i.sub, 'sem dados da fonte'].filter(Boolean).join(' · ') };
      x = { ...i, qtd: v };
    }
    const n = nivelEstoque(x);
    if (!n) return x;
    return { ...x, sub: [x.sub, textoEstoque(x)].filter(Boolean).join(' · '), hi: x.hi || n.baixo, label: x.label ?? (n.baixo ? 'Repor' : undefined) };
  }) };
}
