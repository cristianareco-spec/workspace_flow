/**
 * Cursores dos novelos no quadro (ref. affectUI "Agent Cursors", recriada): enquanto um novelo trabalha,
 * um ponteiro com o nome dele (na cor do pelo) fica sobre o elemento que ele está mexendo, e o passo atual
 * aparece ao lado, digitado letra a letra, como um colega num editor ao vivo. As mudanças continuam na
 * prévia tracejada até você aprovar. Com "reduzir movimento", o texto aparece inteiro e o ponteiro não desliza.
 */
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ViewportPortal, useNodesStore, useViewportStore, type NodesStore, type ViewportStore } from '@xyflow/react';
import { useReducedMotion } from 'motion/react';
import { useTrama } from '../../data/store';
import { alvosDosCursores } from '../../data/painelNovelos';
import { corDe } from './comum';
import '../../styles/agentes-painel.css';

function Digitando({ texto }: { texto: string }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? texto.length : 0);
  useEffect(() => {
    if (reduce) { setN(texto.length); return; }
    setN(0);
    const t = window.setInterval(() => setN((x) => { if (x >= texto.length) { window.clearInterval(t); return x; } return x + 1; }), 28);
    return () => window.clearInterval(t);
  }, [texto, reduce]);
  return <>{texto.slice(0, n)}{n < texto.length && <i className="ag-cur-caret" aria-hidden="true" />}</>;
}

export function CursoresNovelos({ chave }: { chave: string }) {
  const trabalhos = useTrama((s) => s.trabalhos);
  const novelos = useTrama((s) => s.novelos);
  const alvos = useMemo(() => alvosDosCursores(trabalhos, chave), [trabalhos, chave]);
  const ids = alvos.map((a) => a.no).join(',');
  const sel = useCallback((s: NodesStore) => {
    if (!ids) return '';
    return ids.split(',').map((id) => {
      const n = s.nodeLookup.get(id);
      if (!n || n.hidden) return '';
      const p = n.internals.positionAbsolute;
      const w = n.measured?.width ?? n.width ?? 0;
      return `${id}|${Math.round(p.x + w * 0.72)}|${Math.round(p.y + 18)}`;
    }).join(';');
  }, [ids]);
  const pos = useNodesStore(sel);
  const zoom = useViewportStore((s: ViewportStore) => s.transform[2]);
  if (!pos) return null;
  const k = Math.min(1.8, Math.max(0.8, 1 / zoom));
  const mapa = new Map(pos.split(';').filter(Boolean).map((x) => { const [id, a, b] = x.split('|'); return [id, [Number(a), Number(b)]] as const; }));
  return (
    <ViewportPortal>
      {alvos.map((a) => {
        const p = mapa.get(a.no);
        if (!p) return null;
        const n = novelos.find((x) => x.id === a.novelo);
        return (
          <div key={a.trabalho} className="ag-cur" style={{ transform: `translate(${p[0]}px, ${p[1]}px) scale(${k})`, '--cor': corDe(n) } as CSSProperties} role="status" aria-label={`${n?.nome ?? 'Novelo'} está mexendo aqui: ${a.texto}`}>
            <svg className="ag-cur-seta" width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M1 1l15 7.5-6.5 2L7 18z" /></svg>
            <span className="ag-cur-nome">{n?.nome ?? 'Novelo'}</span>
            <span className="ag-cur-fala"><Digitando texto={a.texto.slice(0, 90)} /></span>
          </div>
        );
      })}
    </ViewportPortal>
  );
}
