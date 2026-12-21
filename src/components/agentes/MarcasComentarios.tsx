/**
 * Bolinha com o número de comentários abertos no canto de cada elemento do quadro.
 * Fica por cima do canvas (ViewportPortal) e lê as posições do React Flow, então funciona com
 * qualquer tipo de elemento sem mexer em cada nó. Clicar abre a conversa daquele elemento.
 */
import { useCallback, useMemo } from 'react';
import { ViewportPortal, useNodesStore, useViewportStore, type NodesStore, type ViewportStore } from '@xyflow/react';
import { useComentarios } from '../../data/comentariosStore';
import { doEspaco } from '../../data/comentarios';

export function MarcasComentarios({ espaco, onAbrir }: { espaco: string; onAbrir: (id: string) => void }) {
  const lista = useComentarios((s) => s.lista);
  const por = useMemo(() => {
    const out: Record<string, number> = {};
    for (const c of doEspaco(lista, espaco)) if (!c.resolvido && c.alvo.tipo === 'elemento') out[c.alvo.id] = (out[c.alvo.id] ?? 0) + 1;
    return out;
  }, [lista, espaco]);
  const chave = Object.keys(por).join(',');
  // Uma string com id|x|y de cada elemento comentado: só redesenha quando alguma posição muda.
  const sel = useCallback((s: NodesStore) => {
    if (!chave) return '';
    return chave.split(',').map((id) => {
      const n = s.nodeLookup.get(id);
      if (!n || n.hidden) return '';
      const p = n.internals.positionAbsolute;
      const w = n.measured?.width ?? n.width ?? 0;
      return `${id}|${Math.round(p.x + w)}|${Math.round(p.y)}`;
    }).filter(Boolean).join(';');
  }, [chave]);
  const pos = useNodesStore(sel);
  const zoom = useViewportStore((s: ViewportStore) => s.transform[2]);
  if (!pos) return null;
  // Mantém a bolinha legível em qualquer zoom (cresce um pouco ao aproximar, nunca some ao afastar).
  const k = Math.min(1.6, Math.max(0.9, 1 / zoom));
  return (
    <ViewportPortal>
      {pos.split(';').map((t: string) => {
        const [id, x, y] = t.split('|');
        const n = por[id] ?? 0;
        return (
          <button key={id} data-cm-gatilho className="cm-marca nodrag nopan" style={{ transform: `translate(${Number(x)}px, ${Number(y)}px) translate(-55%, -45%) scale(${k})` }}
            onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onAbrir(id); }}
            aria-label={`${n} ${n === 1 ? 'comentário aberto' : 'comentários abertos'}: abrir`} title={`${n} ${n === 1 ? 'comentário aberto' : 'comentários abertos'}`}>
            {n > 9 ? '9+' : n}
          </button>
        );
      })}
    </ViewportPortal>
  );
}
