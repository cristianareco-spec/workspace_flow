/**
 * O fio de lã por cima de uma ligação (0.43): três traços, como o fio que os novelos deixam quando andam (styles/passeio.css).
 * Cada ligação cuida do próprio pedaço e olha o mesmo relógio (o plano): assim o fio e a bola andam juntos, e uma ligação
 * que entra na tela no meio do desenho já aparece no ponto certo.
 */
import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { macio, porcao } from '../../../data/puxarFio';
import { andou, useFio } from './estado';
import '../../../styles/puxar-fio.css';

/** O passo da torção da lã, em px. */
const FIBRA = 1.1, VAO = 3.3;

export const FioDeLa = memo(function FioDeLa({ id, d }: { id: string; d: string }) {
  const a = useFio((s) => s.acesos[id]);
  return a ? <La id={id} d={d} volta={!!a.volta} passado={!!a.passado} /> : null;
});

function La({ id, d, volta, passado }: { id: string; d: string; volta: boolean; passado: boolean }) {
  const g = useRef<SVGGElement>(null), faixa = useFio((s) => s.plano?.faixas[id]), vez = useFio((s) => s.plano?.vez), esc = useFio((s) => s.esc);
  useLayoutEffect(() => {
    const e = g.current; if (!e) return;
    const [b, m, t] = [...e.children] as SVGPathElement[], u = FIBRA * esc, v = VAO * esc;
    let medida = 0; const comprimento = () => (medida ||= m.getTotalLength()); // medir custa: só enquanto o fio corre
    /** Mostra só a fração `f` do caminho, contada da ponta de onde o fio sai. */
    const mostra = (f: number) => {
      e.style.display = f <= 0 ? 'none' : '';
      if (f <= 0) return;
      const inteiro = f >= 1, resto = 1 - f;
      for (const p of [b, m]) { p.style.strokeDasharray = inteiro ? 'none' : `${f} 1.01`; p.style.strokeDashoffset = !inteiro && volta ? String(-resto) : '0'; }
      t.style.strokeDasharray = inteiro ? `${u} ${v}` : `${`${u} ${v} `.repeat(Math.max(1, Math.floor((f * comprimento()) / (u + v))))}0 ${comprimento() + 9}`;
      t.style.strokeDashoffset = !inteiro && volta ? String(-resto * comprimento()) : '0';
    };
    if (passado) { mostra(1); return; }
    const p = useFio.getState().plano;
    // Ainda medindo o caminho: o fio espera enrolado.
    if (!faixa || !p) { mostra(0); return; }
    let raf = 0;
    const passo = () => { const f = porcao(faixa, macio(andou(p))); mostra(f); if (f < 1) raf = requestAnimationFrame(passo); };
    passo();
    return () => cancelAnimationFrame(raf);
  }, [faixa, vez, esc, volta, passado, d]);
  return (
    <g ref={g} className={`pf-la${passado ? ' passado' : ''}`} data-fio={id} style={{ '--e': esc } as CSSProperties} aria-hidden>
      <path className="b" d={d} pathLength={1} /><path className="m" d={d} pathLength={1} /><path className="t" d={d} />
    </g>
  );
}
