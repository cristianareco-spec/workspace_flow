/** A janela por cima da página, no jeito das outras do trama: foco preso, Esc fecha, e o fundo só fecha quando não há o que perder. */
import { useRef, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useTecladoPreso, voltaDoTab } from '../teclado';
import { Icon } from '../ui';
import { useQuieto } from '../useQuieto';

export function Janela({ nome, titulo, classe = '', onFechar, fundoFecha = false, lado, children }: { nome: string; titulo: ReactNode; classe?: string; onFechar: () => void; fundoFecha?: boolean; lado?: ReactNode; children: ReactNode }) {
  const jan = useRef<HTMLDivElement>(null), quieto = useQuieto(); useTecladoPreso(jan, onFechar);
  return (
    <motion.div className="nv-fundo" initial={quieto ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (fundoFecha && e.target === e.currentTarget) onFechar(); }}>
      <motion.div ref={jan} tabIndex={-1} className={`nv-jan nokey ${classe}`} role="dialog" aria-modal="true" aria-label={nome} initial={quieto ? false : { scale: 0.97, y: 8 }} animate={{ scale: 1, y: 0 }} exit={quieto ? { opacity: 0 } : { scale: 0.98, opacity: 0 }} onKeyDown={(e) => { e.stopPropagation(); voltaDoTab(e, e.currentTarget); if (e.key === 'Escape') onFechar(); }}>
        <header className="nv-jan-hd">{titulo}<div className="row" style={{ gap: 8 }}>{lado}<button type="button" className="btn g i" onClick={onFechar} aria-label="Fechar"><Icon name="x" size={14} /></button></div></header>
        {children}
      </motion.div>
    </motion.div>
  );
}
