/**
 * O tear (0.41): os fios que descem são o que a pessoa tem, e a trama que passa deitada prende os que estão prontos.
 * O desenho é o estado de verdade: fio esticado está ligado, fio pendurado falta, vão no meio espera a pessoa.
 * A luz só corre quando alguma coisa está acontecendo. Contas em src/data/tear.ts.
 */
import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { carreiras, cruzamentos, fioFirme, fioSolto, type JeitoTear } from '../data/tear';
import { useQuieto } from './useQuieto';
import '../styles/tear.css';

export type FioTear = { id: string; nome: string; x: number; /** Centro do logo. */ y: number; jeito: JeitoTear; /** Sem cor, usa a do texto. */ cor?: string; icone: ReactNode; /** Muda a cada vez que a outra metade da tela aponta para ele. */ toque?: number };
export type FaixaTear = { id: string; nome?: string; y: number; vezes: number; vao: number; cor?: string; jeito: JeitoTear; icone?: ReactNode; /** De 0 a 1: a trama cresce junto com o trabalho de verdade (um repositório baixando). */ parte?: number };

const MOLA = { type: 'spring', stiffness: 170, damping: 13, mass: 0.7 } as const;
const SOLTO = 46;

function Fio({ f, i, fim, pente, tam, quieto }: { f: FioTear; i: number; fim: number; pente: number; tam: number; quieto: boolean }) {
  const y = f.y + tam / 2, firme = f.jeito === 'firme', desce = firme || f.jeito === 'puxando' || f.jeito === 'procurando';
  const ate = firme ? fim : pente, meio = y + (pente - y) * 0.55;
  const d = f.jeito === 'meio' ? fioFirme(f.x, y, meio - 9) : desce ? fioFirme(f.x, y, ate) : fioSolto(f.x, y, SOLTO + (i % 3) * 7, i);
  // tocado, o fio firme vibra e para: é corda esticada
  const vibra = !quieto && firme && f.toque ? [3.4, -2.4, 1.4, -0.7, 0].map((b) => fioFirme(f.x, y, ate, b)) : null;
  return (
    <g className={`tr-fio j-${f.jeito}`} style={{ '--c': f.cor, '--k': `${(i * 0.37) % 2.4}s`, transformOrigin: `${f.x}px ${y}px` } as React.CSSProperties} data-fio={f.id} data-jeito={f.jeito}>
      <motion.path className="tr-linha" initial={quieto ? false : { d: fioSolto(f.x, y, SOLTO, i), opacity: 0 }} animate={{ d: vibra ?? d, opacity: 1 }}
        transition={quieto ? { duration: 0 } : vibra ? { duration: 0.6, ease: 'easeOut' } : { d: { ...MOLA, delay: 0.2 + i * 0.045 }, opacity: { duration: 0.2, delay: i * 0.03 } }} />
      {f.jeito === 'meio' && <><path className="tr-linha resto" d={fioFirme(f.x, meio + 9, pente)} /><circle className="tr-vao" cx={f.x} cy={meio} r="4.5" /></>}
      {/* uma luz quando o fio fica pronto; correndo sem parar, só enquanto instala ou entra na conta */}
      {firme && !quieto && <path key={`l${f.toque ?? 0}`} className="tr-luz uma" pathLength={1} d={fioFirme(f.x, y, ate)} style={f.toque ? { animationDelay: '0s' } : undefined} />}
      {f.jeito === 'puxando' && !quieto && <path className="tr-luz" pathLength={1} d={fioFirme(f.x, y, ate)} />}
    </g>
  );
}

export function Tear({ larg, alt, fios, faixas, pente, esq = 0, tam = 48, aoTocar, dica }: {
  larg: number; alt: number; fios: FioTear[]; faixas: FaixaTear[];
  /** Altura do pente: por onde os fios passam antes de virar pano. */ pente: number;
  /** Onde a trama começa (à esquerda ficam os nomes das faixas). */ esq?: number;
  tam?: number; aoTocar?: (id: string) => void; dica?: (f: FioTear) => string;
}) {
  const quieto = useQuieto(), [no, setNo] = useState({ id: '', n: 0 });
  const firmes = fios.filter((f) => f.jeito === 'firme'), ult = faixas.at(-1), fim = ult ? ult.y + (ult.vezes - 1) * ult.vao + 16 : alt;
  const dir = larg - 16, dentes = fios.map((f) => f.x).sort((a, b) => a - b);
  return (
    <div className="tr" style={{ width: larg, height: alt }}>
      <svg width={larg} height={alt} viewBox={`0 0 ${larg} ${alt}`} aria-hidden>
        <g className="tr-pente"><path d={`M${esq + 16},${pente - 7}H${dir}M${esq + 16},${pente + 7}H${dir}`} /><path className="dentes" d={dentes.flatMap((x, i) => { const p = dentes[i + 1]; return [`M${x - 4},${pente - 7}v14M${x + 4},${pente - 7}v14`, ...(p && p - x > 20 ? [`M${(x + p) / 2},${pente - 7}v14`] : [])]; }).join('')} /></g>
        {fios.map((f, i) => <Fio key={f.id} f={no.id === f.id ? { ...f, toque: (f.toque ?? 0) + no.n } : f} i={i} fim={fim} pente={pente} tam={tam} quieto={quieto} />)}
        {faixas.map((t, k) => {
          const d = carreiras(esq + 16, dir, t.y, t.vao, t.vezes), tece = t.jeito === 'firme' || t.parte !== undefined;
          const cruza = t.jeito === 'firme' ? cruzamentos(firmes.map((f) => f.x), t.y, t.vao, t.vezes, faixas.slice(0, k).reduce((s, x) => s + x.vezes, 0)).filter((c) => c.cima) : [];
          return (
            <g key={t.id} className={`tr-faixa j-${t.jeito}`} style={{ '--c': t.cor } as React.CSSProperties} data-faixa={t.id} data-jeito={t.jeito}>
              <path className="tr-guia" d={d} />
              {tece && <motion.path className="tr-trama" d={d} pathLength={1} initial={quieto ? false : { strokeDasharray: '0 1' }} animate={{ strokeDasharray: `${t.parte ?? 1} 1` }} transition={quieto ? { duration: 0 } : t.parte !== undefined ? { duration: 0.5, ease: 'linear' } : { duration: 1.5, delay: 0.7, ease: [0.4, 0, 0.2, 1] }} />}
              {!tece && <path className="tr-ponta" d={`M${esq + 16},${t.y}h16c9,0 11,9 4,10c-5,.5 -6,-6 -1,-7`} />}
              {cruza.map((c) => <motion.path key={`${c.x}-${c.y}`} className="tr-cima" style={{ '--c': firmes.find((f) => f.x === c.x)?.cor ?? 'var(--text)' } as React.CSSProperties} d={`M${c.x},${c.y - t.vao / 2 + 0.6}v${t.vao - 1.2}`} initial={quieto ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15, delay: quieto ? 0 : 0.8 + (c.x / larg) * 0.9 }} />)}
            </g>
          );
        })}
      </svg>
      {faixas.filter((t) => t.nome).map((t) => <span key={t.id} className={`tr-nome j-${t.jeito}`} style={{ top: t.y + ((t.vezes - 1) * t.vao) / 2, width: esq - 4 }}>{t.icone}<b className="ell">{t.nome}</b></span>)}
      {fios.map((f, i) => {
        const P = aoTocar ? motion.button : motion.span;
        return (
          <P key={f.id} className={`tr-pino fi-toca j-${f.jeito}`} data-pino={f.id} title={dica?.(f) ?? f.nome} {...(aoTocar ? { type: 'button', tabIndex: -1, onClick: () => aoTocar(f.id) } : {})} aria-hidden
            style={{ left: f.x - tam / 2, top: f.y - tam / 2, width: tam, height: tam }} onPointerEnter={() => setNo((n) => ({ id: f.id, n: n.n + 1 }))}
            initial={quieto ? false : { opacity: 0, y: -14, scale: 0.7 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={quieto ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 19, delay: i * 0.045 }}>
            {f.icone}{f.jeito === 'firme' && <i className="tr-ok" />}{f.jeito === 'meio' && <i className="tr-ok espera" />}
          </P>
        );
      })}
    </div>
  );
}
