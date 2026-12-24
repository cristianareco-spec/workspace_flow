/**
 * O agente trabalhando (0.42.1): o ícone real dele (AgenteIcone.tsx), mexendo-se enquanto a vez dura. O Claude anda no
 * lugar e pisca, o Codex pisca o cursor, o Antigravity flutua, o Gemini cintila e os outros balançam. É só enfeite de quem
 * está vivo: o nome do agente está escrito ao lado. Com "reduzir movimento" ou o modo leve, o ícone fica parado.
 */
import { useId } from 'react';
import { AgenteIcone, Desenho, temIcone } from './AgenteIcone';
import '../styles/agente-vivo.css';

/** O desenho do Claude Code em partes (as mesmas medidas do ícone inteiro), para as pernas e os braços se mexerem. */
function Claude({ size }: { size: number }) {
  return (
    <svg className="ic-agente agv-claude" data-agente="claude" viewBox="0 0 24 24" width={size} height={size} fill="#D97757" aria-hidden>
      {[4.487, 7.488, 15, 18].map((x, i) => <rect key={x} className={`agv-perna p${i % 2}`} x={x} y="17.079" width="1.513" height="2.921" />)}
      <g className="agv-tronco">
        <rect className="agv-braco e" x="0" y="10.95" width="3" height="3.1" /><rect className="agv-braco d" x="21" y="10.949" width="3" height="3.102" />
        <path fillRule="evenodd" clipRule="evenodd" d="M3 5h17.998v12.079H3V5zm3 5.949h1.488V8.102H6v2.847zm10.51 0H18V8.102h-1.49v2.847z" />
        {[6, 16.51].map((x) => <rect key={x} className="agv-palpebra" x={x} y="8.102" width="1.49" height="2.847" />)}
      </g>
    </svg>
  );
}

/**
 * O Codex com o traço do ">_" piscando: uma tampa do mesmo degradê do desenho, no mesmo lugar do traço, dentro do mesmo
 * `svg` (assim ela acompanha o desenho quando ele respira e não sobra cor diferente em volta).
 */
function Codex({ size }: { size: number }) {
  const g = useId().replace(/[^A-Za-z0-9]/g, '');
  return (
    <svg className="ic-agente" data-agente="codex" viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <Desenho a="codex" g={g} />
      <path className="agv-tecla" d="M12.546 13.909a.637.637 0 000 1.272h3.636a.637.637 0 100-1.272h-3.636z" fill={`url(#${g}a)`} stroke={`url(#${g}a)`} strokeWidth=".34" />
    </svg>
  );
}

export function AgenteVivo({ a, size = 17 }: { a: string; size?: number }) {
  if (!temIcone(a)) return null;
  return (
    <span className={`agv agv-${a}`} data-vivo={a} aria-hidden>
      {a === 'claude' ? <Claude size={size} /> : a === 'codex' ? <Codex size={size} /> : <AgenteIcone a={a} size={size} mudo />}
    </span>
  );
}
