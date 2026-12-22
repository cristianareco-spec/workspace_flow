/**
 * Fios que saem do card do mutirão e vão até o que cada novelo está fazendo no quadro, agora. A cor é a de quem mexe.
 * Só existem enquanto alguém trabalha, e só até três de uma vez: é para achar onde a turma está, não para enfeitar.
 */
import { useCallback, useMemo, type CSSProperties } from 'react';
import { useNodesStore, ViewportPortal, type NodesStore } from '@xyflow/react';
import { motion, useReducedMotion } from 'motion/react';
import { useModoLeve } from '../../data/modoLeve';
import { alvosDosCursores } from '../../data/painelNovelos';
import type { Novelo, Trabalho } from '../../data/novelos';
import { corDoFio } from './desenhos';

export function FiosNoQuadro({ card, raiz, trabalhos, novelos, chave }: { card: string; raiz: string; trabalhos: Trabalho[]; novelos: Novelo[]; chave: string }) {
  const calmo = useReducedMotion(), leve = useModoLeve((s) => s.leve);
  const alvos = useMemo(() => {
    const por = new Map(trabalhos.map((t) => [t.id, t]));
    const daqui = (id: string) => { let t = por.get(id); for (let i = 0; i < 8 && t; i++) { if (t.id === raiz) return true; t = t.pai ? por.get(t.pai) : undefined; } return false; };
    return alvosDosCursores(trabalhos, chave).filter((a) => a.no !== card && daqui(a.trabalho)).slice(0, 3);
  }, [trabalhos, chave, raiz, card]);
  const ids = leve ? '' : alvos.map((a) => a.no).join(',');
  const sel = useCallback((s: NodesStore) => {
    if (!ids) return '';
    const caixa = (id: string) => { const n = s.nodeLookup.get(id); return n && !n.hidden ? [Math.round(n.internals.positionAbsolute.x), Math.round(n.internals.positionAbsolute.y), n.measured?.width ?? n.width ?? 0, n.measured?.height ?? n.height ?? 0] : null; };
    const c = caixa(card);
    return c ? [c, ...ids.split(',').map(caixa)].map((x) => (x ? x.join(' ') : '')).join('|') : '';
  }, [ids, card]);
  const pos = useNodesStore(sel);
  if (!pos) return null;
  const [c, ...caixas] = pos.split('|').map((x) => (x ? x.split(' ').map(Number) : null));
  return (
    <ViewportPortal>
      <svg className="te-alcance" width="1" height="1" aria-hidden>
        {alvos.map((a, i) => {
          const b = caixas[i];
          if (!c || !b) return null;
          const d = curva(c, b, i), cor = corDoFio(novelos.find((n) => n.id === a.novelo));
          return (
            <motion.g key={`${a.trabalho}:${a.no}`} style={{ '--cor': cor } as CSSProperties} initial={calmo ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
              <path className="te-al-b" d={d} /><path className="te-al-c" d={d} /><path className={`te-al-t${calmo ? '' : ' corre'}`} d={d} />
            </motion.g>
          );
        })}
      </svg>
    </ViewportPortal>
  );
}
/** Sai do lado do card que olha para o elemento e chega no lado mais perto dele. */
function curva(c: number[], b: number[], i: number): string {
  const cx = c[0] + c[2] / 2, cy = c[1] + c[3] / 2, bx = b[0] + b[2] / 2, by = b[1] + b[3] / 2, desvio = (i - 1) * 26;
  if (Math.abs(bx - cx) / (c[2] + b[2]) >= Math.abs(by - cy) / (c[3] + b[3])) {
    const d = bx > cx, x0 = d ? c[0] + c[2] : c[0], x1 = d ? b[0] : b[0] + b[2], k = Math.max(60, Math.abs(x1 - x0) / 2) * (d ? 1 : -1);
    return `M${x0} ${cy + desvio}C${x0 + k} ${cy + desvio} ${x1 - k} ${by} ${x1} ${by}`;
  }
  const d = by > cy, y0 = d ? c[1] + c[3] : c[1], y1 = d ? b[1] : b[1] + b[3], k = Math.max(60, Math.abs(y1 - y0) / 2) * (d ? 1 : -1);
  return `M${cx + desvio} ${y0}C${cx + desvio} ${y0 + k} ${bx} ${y1 - k} ${bx} ${y1}`;
}
