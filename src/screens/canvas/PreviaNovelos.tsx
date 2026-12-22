/**
 * Prévia dos novelos no quadro (0.35): o que um trabalho criou ou mudou aparece tracejado, com a cor
 * do pelo do novelo, até a pessoa aprovar ou desfazer. Vai por CSS sobre o atributo data-id dos nós:
 * os dados do quadro não mudam por causa da prévia. Quem oferece aprovar ou desfazer é o aviso, embaixo e no
 * meio da tela (IlhaNovelo): aqui só dizemos a ele qual quadro está aberto.
 */
import { useEffect, useMemo } from 'react';
import { useTrama } from '../../data/store';
import { idsPrevia } from '../../data/novelos';
import { useQuadroAberto } from '../../components/agentes/aVista';

const esc = (s: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, '\\$&'));

export function PreviaNovelos({ chave }: { chave: string }) {
  const trabalhos = useTrama((s) => s.trabalhos);
  const novelos = useTrama((s) => s.novelos);
  useEffect(() => {
    useQuadroAberto.setState({ chave });
    return () => { if (useQuadroAberto.getState().chave === chave) useQuadroAberto.setState({ chave: undefined }); };
  }, [chave]);
  const css = useMemo(() => trabalhos.filter((t) => (t.status === 'revisao' || t.status === 'rodando' || t.status === 'esperando') && t.reg[chave]).map((t) => {
    const ids = [...idsPrevia(t.reg, chave)];
    const pelo = novelos.find((n) => n.id === t.novelo)?.avatar.pelo ?? 'azul';
    if (!ids.length) return '';
    const sel = ids.map((id) => `.react-flow__node[data-id="${esc(id)}"]`).join(',');
    return `${sel}{outline:2px dashed var(--nv-${pelo}, var(--accent));outline-offset:4px;border-radius:10px}`;
  }).join('\n'), [trabalhos, chave, novelos]);
  return css ? <style data-novelos>{css}</style> : null;
}
