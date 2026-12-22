/**
 * Ilha do novelo (ref. affectUI "Agent Island", recriada): uma pílula no topo do app que diz o que o novelo
 * está fazendo agora e muda de forma a cada passo. Clicando, abre um painel com os últimos passos,
 * Parar e Ver no quadro. Só aparece com trabalho rodando ou esperando você.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui';
import { useTrama } from '../../data/store';
import { pararTrabalho, responder } from '../../ai/novelos';
import { tipoDoPasso } from '../../data/painelNovelos';
import type { Trabalho } from '../../data/novelos';
import { corDe, hora, ICONE_EVENTO, Mini } from './comum';
import '../../styles/agentes-painel.css';

export function IlhaNovelo() {
  const trabalhos = useTrama((s) => s.trabalhos);
  const novelos = useTrama((s) => s.novelos);
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [aberta, setAberta] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  // Cada entrega aparece uma vez; se alguém dela pergunta algo (até um ajudante), a pergunta vem para a ilha (0.42).
  const ativos = useMemo(() => {
    const vivos = trabalhos.filter((t) => t.status === 'rodando' || t.status === 'esperando');
    const pergunta = (id: string, fundo = 0): Trabalho | undefined => {
      const eu = vivos.find((x) => x.id === id);
      if (eu?.status === 'esperando') return eu;
      if (fundo < 6) for (const f of trabalhos) if (f.pai === id) { const p = pergunta(f.id, fundo + 1); if (p) return p; }
      return undefined;
    };
    return vivos.filter((t) => !t.pai).map((t) => ({ t, pede: pergunta(t.id) })).sort((a, b) => Number(!!b.pede) - Number(!!a.pede) || b.t.inicio - a.t.inicio);
  }, [trabalhos]);
  const t = ativos[0]?.t, pede = ativos[0]?.pede;
  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberta(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberta(false); };
    window.addEventListener('pointerdown', fora); window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fora); window.removeEventListener('keydown', esc); };
  }, [aberta]);
  if (!t) return null;
  const n = novelos.find((x) => x.id === (pede ?? t).novelo);
  const passos = [...trabalhos.filter((x) => x.id === t.id || x.pai === t.id).flatMap((x) => x.passos)].sort((a, b) => b.at - a.at);
  const ultimo = passos[0];
  const frase = pede ? (pede.pergunta?.texto ?? 'esperando você') : ultimo?.texto ?? 'começando';
  const mola = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 420, damping: 34 };
  return (
    <div className="ag-ilha-lugar" ref={raiz}>
      <motion.div layout transition={mola} className={`ag-ilha${aberta ? ' aberta' : ''}${pede ? ' espera' : ''}`} style={{ '--cor': corDe(n) } as CSSProperties}>
        <motion.button layout="position" className="ag-ilha-pilula" onClick={() => setAberta((x) => !x)} aria-expanded={aberta} aria-label={`${n?.nome ?? 'Novelo'}: ${frase}`}>
          <Mini n={n} tam={20} />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={pede ? `p${pede.id}` : ultimo?.at ?? t.status} className="ag-ilha-txt ell" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -8 }}>{frase}</motion.span>
          </AnimatePresence>
          {ativos.length > 1 && <span className="ag-ilha-mais">+{ativos.length - 1}</span>}
          <i className="ag-ilha-luz" aria-hidden="true" />
        </motion.button>
        {aberta && (
          <motion.div className="ag-ilha-painel" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
            <p className="ag-ilha-pedido"><b>{n?.nome ?? 'Novelo'}</b> · {t.pedido}</p>
            <ol className="ag-ilha-passos">
              {passos.slice(0, 5).map((p, i) => <li key={i}><Icon name={ICONE_EVENTO[tipoDoPasso(p)]} size={12} /><span className="ell">{p.texto}</span><time>{hora(p.at)}</time></li>)}
              {!passos.length && <li className="t3">Nenhum passo ainda.</li>}
            </ol>
            <div className="ag-ilha-acoes">
              {pede && <>
                <button className="btn p s" onClick={() => responder(pede.id, true)}><Icon name="check" size={13} />Deixar</button>
                <button className="btn s" onClick={() => responder(pede.id, false)}>Não deixar</button>
              </>}
              <button className="btn s" onClick={() => { pararTrabalho(t.id); setAberta(false); }}><Icon name="stop" size={13} />Parar</button>
              <button className="btn s ghost" onClick={() => { navigate(`/espacos/${t.espaco}`); setAberta(false); }}>Ver no quadro</button>
              <button className="btn s ghost" onClick={() => { navigate('/novelos'); setAberta(false); }}>Acompanhar</button>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
