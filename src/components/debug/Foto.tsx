/** A foto de uma tela com os problemas numerados em cima. A pequena fica no painel; a grande abre a página inteira. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { marcasDe } from '../../data/debug/quadro';
import type { TelaPronta } from '../../data/debug/saude';
import { useTecladoPreso, voltaDoTab } from '../teclado';
import { Tecendo } from '../plano/desenhos';
import { Titulo } from '../Titulo';
import { Icon } from '../ui';
import { useQuieto } from '../useQuieto';
import { fotoInteira, type Corrida } from './corrida';
import { MARCA_SAUDE } from './saudes';

const ALTO_MINI = 800;
export function Foto({ t, c, abrir }: { t: TelaPronta; c: Corrida; abrir: (n?: number) => void }) {
  const u = c.fotos[t.prova?.foto ?? ''], marcas = useMemo(() => marcasDe(t, ALTO_MINI), [t]), fora = new Set(marcasDe(t).map((m) => m.n)).size - new Set(marcas.map((m) => m.n)).size;
  if (!u) return <p className="dg-foto-n"><Icon name="camera" size={15} />Esta tela ficou sem foto.</p>;
  return (
    <div className="dg-foto-p">
      <img src={u} alt={`Foto da tela ${t.nome}`} />
      {marcas.map((m, i) => <button key={i} className={`dg-n p-${m.peso}`} style={{ left: `${m.x}%`, top: `${m.y}%` }} onClick={() => abrir(m.n)} aria-label={`Problema ${m.n}: ${m.titulo}. Ver na foto grande.`} title={m.titulo}>{m.n}</button>)}
      <button className="btn sm dg-amplia" onClick={() => abrir()}><Icon name="expand" size={13} />{fora > 0 ? 'Ver a página inteira' : 'Ampliar'}</button>
    </div>
  );
}

/** A página inteira, com uma moldura em cada problema. Depois de um conserto, dá para trocar entre o antes e o agora. */
export function FotoGrande({ id, t, c, n, onFechar }: { id: string; t: TelaPronta; c: Corrida; n?: number; onFechar: () => void }) {
  const jan = useRef<HTMLDivElement>(null), quieto = useQuieto(), k = t.prova?.foto ?? '', antes = c.deAntes[t.chave]?.inteira, [qual, setQual] = useState<'agora' | 'antes'>('agora'), [u, setU] = useState(''), [falta, setFalta] = useState(false);
  useTecladoPreso(jan, onFechar);
  useEffect(() => { let vale = true; jan.current?.focus(); void fotoInteira(id, k).then((x) => { if (vale) { setU(x || c.fotos[k] || ''); setFalta(!x); } }); return () => { vale = false; }; }, [id, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const marcas = useMemo(() => marcasDe(t), [t]), mostra = qual === 'antes' ? antes : u, leva = () => jan.current?.querySelector(`[data-n="${n ?? marcas[0]?.n ?? 0}"]`)?.scrollIntoView({ block: 'center' });
  return (
    <motion.div className="nv-fundo" initial={quieto ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <motion.div ref={jan} tabIndex={-1} className="nv-jan dg-grande" role="dialog" aria-modal="true" aria-label={`Foto da tela ${t.nome}`} initial={quieto ? false : { scale: 0.97, y: 8 }} animate={{ scale: 1, y: 0 }} exit={quieto ? { opacity: 0 } : { scale: 0.98, opacity: 0 }} onKeyDown={(e) => { e.stopPropagation(); voltaDoTab(e, e.currentTarget); if (e.key === 'Escape') onFechar(); }}>
        <header className="nv-jan-hd">
          <Titulo n={2} {...MARCA_SAUDE[t.saude]} title={t.nome}>{t.nome}</Titulo>
          <div className="row" style={{ gap: 8 }}>
            {antes && <div className="seg" role="radiogroup" aria-label="Qual foto">{([['antes', 'Antes'], ['agora', 'Agora']] as const).map(([v, r]) => <button key={v} role="radio" aria-checked={qual === v} className={qual === v ? 'on' : ''} onClick={() => setQual(v)}>{r}</button>)}</div>}
            <button className="btn g i" onClick={onFechar} aria-label="Fechar"><Icon name="x" size={14} /></button>
          </div>
        </header>
        <div className="dg-pagina">
          {mostra ? <figure><img src={mostra} alt={`${qual === 'antes' ? 'Como estava antes' : 'Como está agora'}: ${t.nome}`} onLoad={() => { if (qual === 'agora' && marcas.length) leva(); }} />
            {qual === 'agora' && !falta && marcas.map((m, i) => <span key={i} data-n={m.n} className={`dg-moldura p-${m.peso}${m.n === n ? ' on' : ''}`} style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }}><b title={m.titulo}>{m.n}</b></span>)}</figure>
            : <div className="dg-tramando"><Tecendo tam={96} /><b>Tramando</b></div>}
        </div>
      </motion.div>
    </motion.div>
  );
}
