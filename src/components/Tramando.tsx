/**
 * "Tramando": o carregamento de quando algo pesado abre. Os fios da urdidura já estão esticados e o fio da trama
 * vai e volta com o ponto coral na ponta. Quando se sabe quanto falta, o tecido cresce na mesma medida.
 */
import { TextoAnimado } from './MarcaMotion';

const L = 208, H = 84, FIOS = 13, CARREIRAS = 6;
/** O caminho da agulha: passa por cima de um fio e por baixo do seguinte, carreira por carreira. */
const TRAMA = (() => {
  const px = L / (FIOS - 1), py = H / (CARREIRAS + 1); let d = '';
  for (let r = 0; r < CARREIRAS; r++) {
    const y = py * (r + 1), dir = r % 2 === 0;
    if (!r) d += `M0,${y}`; else d += ` C${dir ? -14 : L + 14},${y - py} ${dir ? -14 : L + 14},${y} ${dir ? 0 : L},${y}`;
    for (let i = 1; i < FIOS; i++) { const x0 = dir ? px * (i - 1) : L - px * (i - 1), x1 = dir ? px * i : L - px * i, o = (i + r) % 2 ? -4 : 4; d += ` Q${(x0 + x1) / 2},${y + o} ${x1},${y}`; }
  }
  return d;
})();

/** `parte`: de 0 a 1, quando dá para medir. Sem ela, a agulha vai e volta até terminar. */
export function Tramando({ texto, detalhe, parte }: { texto: string; detalhe?: string; parte?: number }) {
  const p = parte === undefined ? undefined : Math.max(0.02, Math.min(1, parte));
  return (
    <div className={`tram${p === undefined ? ' solto' : ''}`} role="status" aria-live="polite">
      <svg viewBox={`-20 -8 ${L + 40} ${H + 16}`} width={L + 40} height={H + 16} aria-hidden>
        {Array.from({ length: FIOS }, (_, i) => <path key={i} className="tram-u" d={`M${(L / (FIOS - 1)) * i},0V${H}`} />)}
        <path className="tram-t" d={TRAMA} pathLength={1} style={p === undefined ? undefined : { strokeDashoffset: 1 - p }} />
        <circle r={5} className="tram-p" style={{ offsetPath: `path("${TRAMA}")`, ...(p === undefined ? {} : { offsetDistance: `${p * 100}%` }) }} />
      </svg>
      <TextoAnimado as="b" className="tram-x" texto={texto} />
      {detalhe && <span className="tram-d">{detalhe}</span>}
    </div>
  );
}
