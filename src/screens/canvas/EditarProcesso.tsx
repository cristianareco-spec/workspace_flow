/**
 * Editar processo (0.37): a janela do pipe com o mesmo cartão do montador. Renomeia, reordena,
 * acrescenta ou tira fases (fase com card não sai) e liga ou desliga este processo de outros do quadro.
 * Tudo vai de uma vez ao clicar em Salvar, com um ponto de Desfazer.
 */
import { useMemo, useState } from 'react';
import { Icon } from '../../components/ui';
import { CartaoProcesso } from '../../components/MontarProcessos';
import { rascunhoDoPipe, type LigPipe, type ProcRasc } from '../../data/processos';
import type { TramaEdge, TramaNode } from '../../data/types';
import { PipeJanela } from './PipeJanela';

export function EditarProcesso({ faseId, nodes, edges, onClose, aplicar }: {
  faseId: string; nodes: TramaNode[]; edges: TramaEdge[]; onClose: () => void;
  /** Aplica no quadro; devolve o erro (fase com card, processo vazio) ou null. */
  aplicar: (pipeId: string, proc: ProcRasc, ligs: LigPipe[]) => string | null;
}) {
  // lido uma vez, ao abrir: o que a pessoa ajusta aqui não briga com o quadro mudando atrás
  const base = useMemo(() => {
    const f = nodes.find((n) => n.id === faseId);
    const pipeId = String((f?.data as Record<string, unknown> | undefined)?.pipeId ?? '');
    return pipeId ? { pipeId, r: rascunhoDoPipe(nodes as never, edges as never, pipeId) } : null;
  }, [faseId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [proc, setProc] = useState<ProcRasc | null>(base?.r?.proc ?? null);
  const [ligs, setLigs] = useState<LigPipe[]>(base?.r?.ligs ?? []);
  const [erro, setErro] = useState('');
  if (!base?.r || !proc) return null;
  const { outros, cards } = base.r;
  const salvar = () => {
    const e = aplicar(base.pipeId, proc, ligs);
    if (e) setErro(e); else onClose();
  };
  return (
    <PipeJanela rotulo={`Editar processo ${proc.nome}`} cor={proc.cor} onClose={onClose}
      cabeca={<span className="ppm-crumb"><i />{base.r.proc.nome}<Icon name="chev-r" size={12} />Editar processo</span>}>
      <div className="pm-janela">
        <span className="t3" style={{ fontSize: 12 }}>Mude o nome, a ordem e as fases. Fase com card não sai: mova os cards antes. As setas que você desenhou continuam.</span>
        <CartaoProcesso proc={proc} onChange={(p) => { setProc(p); setErro(''); }} destinos={outros.map((o) => ({ id: o.pipeId, nome: o.nome }))} ligs={ligs} onLigs={(l) => { setLigs(l); setErro(''); }} cards={cards} />
        {!outros.length && <span className="t3" style={{ fontSize: 12 }}>Para passar card a outro processo, crie o outro processo neste quadro (Novo espaço → Processos, ou o botão de fase na barra).</span>}
        {erro && <div className="pm-erro" role="alert">{erro}</div>}
        <div className="pm-rodape">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn p" onClick={salvar}><Icon name="check" size={14} />Salvar processo</button>
        </div>
      </div>
    </PipeJanela>
  );
}
