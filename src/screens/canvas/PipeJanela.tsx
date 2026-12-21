/**
 * Janela grande dos pipes (0.34): a mesma moldura do pop-up do card, para as regras da fase,
 * a tabela do pipe e a importação. Fundo escurecido, foco preso dentro, Esc fecha
 * (menos quando há uma caixinha aberta por cima), o foco volta para onde estava.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/ui';

export function PipeJanela({ rotulo, cor, largura, onClose, cabeca, children, className }: {
  rotulo: string; cor?: string; largura?: 'media' | 'larga'; onClose: () => void; cabeca: ReactNode; children: ReactNode; className?: string;
}) {
  const fechar = useRef(onClose);
  fechar.current = onClose;
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus({ preventScroll: true });
    return () => { if (antes?.isConnected) antes.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    // com o pop-up de um card aberto por cima, o Esc fecha só ele
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ppm-pop, .ppm-mencao, .tcal-pop, .ppm:not(.ppj)')) fechar.current(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);
  return (
    <div className="ppm-fundo" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-label={rotulo} className={`ppm ppj ${largura === 'larga' ? 'larga' : ''} pc-${cor ?? 'azul'} ${className ?? ''}`}
        onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation(); }}
        onKeyDownCapture={(e) => {
          // Tab fica dentro da janela: do último volta ao primeiro (e Shift+Tab ao contrário).
          // Na captura, porque editores dentro da janela param a tecla antes de ela subir.
          if (e.key === 'Tab' && caixa.current) {
            const f = [...caixa.current.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')].filter((x) => !(x as HTMLButtonElement).disabled && x.offsetParent !== null);
            if (!f.length) return;
            const i = f.indexOf(document.activeElement as HTMLElement);
            if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
            else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
          }
        }}
        initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}>
        <header className="ppm-hd">
          {cabeca}
          <div className="ppm-hd-acoes">
            <button className="ppm-ic" aria-label="Fechar" onClick={onClose}><Icon name="x" size={16} /></button>
          </div>
        </header>
        {children}
      </motion.div>
    </div>
  );
}

/** Abre uma janela do pipe pelo quadro (regras da fase, tabela do pipe, importar). */
export type JanelaPipe = { k: 'regras' | 'tabela' | 'importar' | 'processo'; id: string };
export const abrirJanela = (j: JanelaPipe) => window.dispatchEvent(new CustomEvent('trama:pipejanela', { detail: j }));
