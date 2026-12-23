/** Passo a passo (0.43): uma frase por ligação, com a linha do código que a prova. O mapa desenha o fio ao mesmo tempo. */
import { useEffect } from 'react';
import { Icon } from '../ui';
import { deCodigo, semFichas, type Parada, type Token } from '../../data/porDentro';
import { LugarBtn, type Fazer } from './Ficha';

export function Frase({ l, fz }: { l: Token[]; fz?: Fazer }) {
  return <>{l.map((t, i) => (typeof t === 'string' ? t : fz && !t.fora ? <button key={i} type="button" className={`pd-ficha-b${deCodigo(t.tipo) ? ' pd-mono' : ''}`} onClick={() => fz.focar({ id: t.id })} onPointerEnter={() => fz.apontar(t.id)} onPointerLeave={() => fz.apontar(undefined)}>{t.nome}</button> : <b key={i} className={deCodigo(t.tipo) ? 'pd-mono' : ''}>{t.nome}</b>))}</>;
}
/** Tempo para ler a frase e ver o fio chegar. */
export const tempoDe = (p: Parada) => 1700 + semFichas(p.texto).length * 38;

export function Percurso({ l, i, toca, ir, tocar, sair, abrir, mede }: { l: Parada[]; i: number; toca: boolean; ir: (i: number) => void; tocar: (v: boolean) => void; sair: () => void; abrir: Fazer['abrir']; /** Diz aos avisos da tela até onde esta caixa vai. */ mede?: React.Ref<HTMLDivElement> }) {
  const p = l[i], fim = i >= l.length - 1, dura = tempoDe(p);
  useEffect(() => { if (!toca) return; const t = window.setTimeout(() => (fim ? tocar(false) : ir(i + 1)), dura); return () => window.clearTimeout(t); }, [toca, i, fim, dura]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={mede} className="float cv-float pd-percurso" role="group" aria-label="Passo a passo">
      <div className="pd-per-linha"><i key={`${i}${toca}`} className={toca ? 'anda' : ''} style={{ ['--de' as string]: `${(i / l.length) * 100}%`, ['--ate' as string]: `${((i + 1) / l.length) * 100}%`, ['--dura' as string]: `${dura}ms` }} /></div>
      <p aria-live="polite"><Frase l={p.texto} /></p>
      <div className="pd-per-prova"><code>{p.prova?.trecho}</code>{p.prova && <LugarBtn l={p.prova} abrir={abrir} />}</div>
      <div className="pd-per-c">
        <button type="button" aria-label="Passo anterior" title="Anterior (←)" disabled={!i} onClick={() => { tocar(false); ir(i - 1); }}><Icon name="chev-l" size={14} /></button>
        <button type="button" className="toca" aria-label={toca ? 'Pausar' : fim ? 'Ver de novo' : 'Continuar'} title={`${toca ? 'Pausar' : fim ? 'Ver de novo' : 'Continuar'} (espaço)`} onClick={() => { if (toca) tocar(false); else { if (fim) ir(0); tocar(true); } }}><Icon name={toca ? 'pause' : fim ? 'reload' : 'play'} size={13} /></button>
        <button type="button" aria-label="Próximo passo" title="Próximo (→)" disabled={fim} onClick={() => { tocar(false); ir(i + 1); }}><Icon name="chev-r" size={14} /></button>
        <span>{i + 1} de {l.length}</span>
        <button type="button" className="sai" title="Sair do passo a passo (Esc)" onClick={sair}>Sair</button>
      </div>
    </div>
  );
}
