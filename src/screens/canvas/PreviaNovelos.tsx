/**
 * Prévia dos novelos no quadro (0.35): o que um trabalho criou ou mudou aparece tracejado, com a cor
 * do pelo do novelo, até a pessoa aprovar ou desfazer. Vai por CSS sobre o atributo data-id dos nós:
 * os dados do quadro não mudam por causa da prévia.
 */
import { useMemo } from 'react';
import { useTrama } from '../../data/store';
import { idsPrevia, resumir } from '../../data/novelos';
import { aprovar, desfazerTrabalho } from '../../ai/novelos';
import { NoveloAvatar } from '../../components/NoveloAvatar';
import { notify } from '../../components/Notice';
import { Icon } from '../../components/ui';

const esc = (s: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, '\\$&'));

export function PreviaNovelos({ chave }: { chave: string }) {
  const trabalhos = useTrama((s) => s.trabalhos);
  const novelos = useTrama((s) => s.novelos);
  const abertos = useMemo(() => trabalhos.filter((t) => (t.status === 'revisao' || t.status === 'rodando' || t.status === 'esperando') && t.reg[chave]), [trabalhos, chave]);
  const css = useMemo(() => abertos.map((t) => {
    const ids = [...idsPrevia(t.reg, chave)];
    const pelo = novelos.find((n) => n.id === t.novelo)?.avatar.pelo ?? 'azul';
    if (!ids.length) return '';
    const sel = ids.map((id) => `.react-flow__node[data-id="${esc(id)}"]`).join(',');
    return `${sel}{outline:2px dashed var(--nv-${pelo}, var(--accent));outline-offset:4px;border-radius:10px}`;
  }).join('\n'), [abertos, chave, novelos]);
  const revisar = abertos.filter((t) => t.status === 'revisao');
  return (
    <>
      {css && <style data-novelos>{css}</style>}
      {revisar.length > 0 && (
        <div className="nv-barra" role="region" aria-label="Trabalhos dos novelos para revisar">
          {revisar.slice(0, 3).map((t) => {
            const n = novelos.find((x) => x.id === t.novelo);
            const r = resumir(t.reg);
            const k = r.criados + r.mudados + r.apagados;
            return (
              <div key={t.id} className="nv-barra-it">
                {n && <NoveloAvatar a={n.avatar} tam={30} humor="feliz" />}
                <span><b>{n?.nome ?? 'Novelo'}</b> deixou {k} {k === 1 ? 'mudança tracejada' : 'mudanças tracejadas'}</span>
                <button className="btn s" onClick={() => { const x = desfazerTrabalho(t.id); notify(x.mantidos ? `Desfeito. ${x.mantidos} itens que você mexeu depois ficaram como estão.` : 'Trabalho desfeito.'); }}><Icon name="undo" size={13} />Desfazer tudo</button>
                <button className="btn p s" onClick={() => aprovar(t.id)}><Icon name="check" size={13} />Aprovar</button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
