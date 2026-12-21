/**
 * Movimento da marca (kit complementar): as mesmas curvas e tempos da abertura do app.
 * - TextoAnimado: as palavras sobem como as letras de "trama" na intro (640 ms, ease-out, 40 ms entre elas).
 * - Ponto: o ponto coral do logo. "cai" (assenta quicando, como na intro), "pula" (carregando),
 *   "pulsa" (IA pensando) ou parado. Em erro, o ponto é rosa (#E11D48), nunca coral.
 * - Carregando: o ponto que pula + texto ("Abrindo a pasta…"), opcionalmente sobre a linha de
 *   progresso que o app já usa (a linha corre e o ponto quica na ponta dela).
 * - Estado: vazio, feito, pensando e erro com ilustração de linhas neutras e o ponto (src/styles/marca-estados.css).
 * Com "reduzir movimento" ligado no sistema, nada se mexe além de um piscar suave (regra do guia).
 */
import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import '../styles/marca-estados.css';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** Texto que entra palavra por palavra. `atraso` em segundos antes da primeira palavra. */
export function TextoAnimado({ texto, atraso = 0, className, as = 'span' }: { texto: string; atraso?: number; className?: string; as?: 'span' | 'b' | 'p' | 'small' }) {
  const reduz = useReducedMotion();
  const Tag = as;
  if (reduz) return <Tag className={className}>{texto}</Tag>;
  const palavras = texto.split(/(\s+)/);
  // Frases longas não demoram mais que ~0,5 s para aparecer inteiras.
  const passo = Math.min(0.04, 0.5 / Math.max(1, palavras.length / 2));
  let k = 0;
  return (
    <Tag className={`mt-texto${className ? ` ${className}` : ''}`} aria-label={texto}>
      {palavras.map((p, i) => /^\s+$/.test(p)
        ? <span key={i} aria-hidden> </span>
        : <motion.span key={i} aria-hidden className="mt-palavra" initial={{ y: '45%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.64, ease: EASE_OUT, delay: atraso + passo * k++ }}>{p}</motion.span>)}
    </Tag>
  );
}

export type JeitoPonto = 'cai' | 'pula' | 'pulsa' | 'parado';
/** O ponto da marca. tom "erro" fica rosa; "neutro" fica cinza (informação). */
export function Ponto({ jeito = 'parado', tom = 'marca', tam = 10 }: { jeito?: JeitoPonto; tom?: 'marca' | 'erro' | 'neutro' | 'ok'; tam?: number }) {
  return <i className={`mt-ponto mt-${jeito} mt-t-${tom}`} style={{ width: tam, height: tam }} aria-hidden />;
}

/** Carregando: o ponto pulando e o texto. Com `linha`, a linha de progresso corre e o ponto quica na ponta. */
export function Carregando({ texto, linha, tam = 'm', className }: { texto?: string; linha?: boolean; tam?: 'p' | 'm' | 'g'; className?: string }) {
  return (
    <span className={`mt-carregando mt-${tam}${linha ? ' com-linha' : ''}${className ? ` ${className}` : ''}`} role="status" aria-live="polite">
      {linha
        ? <span className="mt-trilho" aria-hidden><span className="mt-corre" /><Ponto jeito="pula" /></span>
        : <span className="mt-chao" aria-hidden><Ponto jeito="pula" tam={tam === 'g' ? 14 : tam === 'p' ? 7 : 10} /></span>}
      {texto && <TextoAnimado texto={texto} className="mt-carregando-txt" />}
    </span>
  );
}

export type TipoEstado = 'vazio' | 'feito' | 'pensando' | 'erro';
/** Estado de uma área (lista vazia, tudo feito, IA pensando, algo deu errado). Ilustração de linhas + ponto. */
export function Estado({ tipo, titulo, texto, acao, compacto }: { tipo: TipoEstado; titulo: string; texto?: string; acao?: ReactNode; compacto?: boolean }) {
  return (
    <div className={`mt-estado mt-e-${tipo}${compacto ? ' compacto' : ''}`} role={tipo === 'erro' ? 'alert' : 'status'}>
      <Ilustracao tipo={tipo} />
      <TextoAnimado as="b" texto={titulo} className="mt-estado-tit" />
      {texto && <TextoAnimado as="small" texto={texto} atraso={0.12} className="mt-estado-txt" />}
      {acao && <div className="mt-estado-acao">{acao}</div>}
    </div>
  );
}

/** Desenhos minimalistas do kit: só linhas neutras e o ponto (coral; rosa no erro). */
function Ilustracao({ tipo }: { tipo: TipoEstado }) {
  return (
    <svg className="mt-ilu" viewBox="0 0 120 84" aria-hidden>
      {tipo === 'vazio' && <>
        <rect x="22" y="14" width="76" height="56" rx="10" className="mt-traco" />
        <path d="M34 32h36M34 44h24" className="mt-traco fino" />
        <circle cx="86" cy="58" r="6" className="mt-ponto-svg mt-cai-svg" />
      </>}
      {tipo === 'feito' && <>
        <path d="M30 44l14 14 30-32" className="mt-traco mt-risca" />
        <path d="M18 72h84" className="mt-traco fino" />
        <circle cx="90" cy="66" r="6" className="mt-ponto-svg mt-cai-svg" />
      </>}
      {tipo === 'pensando' && <>
        <path d="M14 52c14-18 26 18 40 0s26 18 40 0" className="mt-traco mt-fio" />
        <circle cx="104" cy="52" r="6" className="mt-ponto-svg mt-pulsa-svg" />
      </>}
      {tipo === 'erro' && <>
        <path d="M20 40h28M72 40h28" className="mt-traco" />
        <path d="M48 40l6-6M66 46l6-6" className="mt-traco fino" />
        <circle cx="60" cy="58" r="6" className="mt-ponto-svg erro mt-cai-svg" />
      </>}
    </svg>
  );
}
