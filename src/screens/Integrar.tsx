/**
 * Conecte suas ferramentas. À esquerda, a parede: cada ferramenta com o logo de verdade e um fio. A conectada desce
 * esticada e entra no tecido; a que falta fica pendurada. À direita, a lista. As duas metades se apontam.
 * Abre pela barra lateral, em Integrações. A primeira abertura e a preparação do tramapify. dev usam a mesma parede e a
 * mesma lista, cada uma com o que faz sentido ali (ferramentasPara).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '../components/ui';
import type { IconName } from '../components/icons';
import { FerramentaIcone } from '../components/FerramentaIcone';
import { LigarFerramenta } from '../components/LigarFerramenta';
import { SeloPlano } from '../components/plano';
import { Tear, type FioTear } from '../components/Tear';
import { Titulo } from '../components/Titulo';
import { useQuieto } from '../components/useQuieto';
import { useVez } from '../components/useVez';
import { FERRAMENTAS, GRUPOS, buscarFerramentas, ferramenta, gaiola, porGrupo, type Ferramenta, type FerramentaId } from '../data/ferramentas';
import { temAcesso, useAssinatura } from '../data/planos';
import { ligacaoReal, useConferirFerramentas, useFerramentas, useIntegrar, type Ligadas } from '../data/ferramentasStore';
import { ConexoesIA } from './ConexoesIA';
import '../styles/integrar.css';

const ICONE: Record<(typeof GRUPOS)[number], IconName> = { 'Vendas e CRM': 'coin', Marketing: 'target', Trabalho: 'folder', Conversas: 'chat', 'IA e automação': 'spark', Desenvolvimento: 'terminal' };
const LARG = 440, ALT = 488, PENTE = 398;

export function Parede({ lista = FERRAMENTAS, ligadas, lidas, apontada, abrir }: { lista?: Ferramenta[]; ligadas: Ligadas; lidas: boolean; apontada: { id: string; n: number }; abrir: (id: FerramentaId) => void }) {
  const quieto = useQuieto(), vez = useVez(!quieto, lista.length), n = lista.filter((f) => ligadas[f.id]).length;
  const fios = useMemo<FioTear[]>(() => gaiola(ligadas, { larg: LARG, topo: 46, passo: 82, margem: 32 }, lista).map((p, i) => ({
    id: p.id, nome: ferramenta(p.id).nome, x: p.x, y: p.y, cor: ferramenta(p.id).fio, jeito: p.ligada ? 'firme' : lidas ? 'solto' : 'procurando',
    toque: apontada.id === p.id ? apontada.n : 0,
    // cada logo se mexe uma vez ao entrar, de novo quando é a vez dele e quando a lista aponta para ele
    icone: <FerramentaIcone f={p.id} size={28} mudo anda={quieto ? undefined : 1 + (vez.i === i ? vez.n : 0) + (apontada.id === p.id ? apontada.n * 1000 : 0)} />,
  })), [lista, ligadas, lidas, apontada, vez, quieto]);
  return <Tear larg={LARG} alt={ALT} pente={PENTE} fios={fios} tam={48} aoTocar={(id) => abrir(id as FerramentaId)} dica={(f) => `${f.nome}: ${f.jeito === 'firme' ? 'conectado' : 'conectar'}`}
    faixas={[{ id: 'trama', y: PENTE + 26, vezes: 5, vao: 9, jeito: n ? 'firme' : 'solto' }]} />;
}

/** Uma ferramenta da lista: o logo se mexe ao passar o mouse e o fio dela, na parede, vibra junto. */
export function LinhaFerramenta({ f, ligada, i, abrir, apontar }: { f: Ferramenta; ligada: boolean; i: number; abrir: () => void; apontar?: () => void }) {
  const quieto = useQuieto(), travada = useAssinatura((s) => !!f.recurso && !temAcesso(f.recurso, s));
  return (
    <motion.button type="button" className={`itg-row fi-toca${ligada ? ' on' : ''}`} onClick={abrir} onPointerEnter={apontar} onFocus={apontar} data-ligar={f.id}
      initial={quieto ? false : { opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: quieto ? 0 : 0.25, delay: quieto ? 0 : 0.05 + i * 0.03 }}>
      <span className="itg-ic"><FerramentaIcone f={f.id} size={24} mudo /></span>
      <span className="itg-rt"><b>{f.nome}</b><small>{f.faz}</small></span>
      {travada && !ligada ? <SeloPlano recurso={f.recurso!} /> : <span className={`itg-chip${ligada ? ' on' : ''}`}>{ligada ? <><i />Conectado</> : 'Conectar'}</span>}
    </motion.button>
  );
}

/** A lista ao lado da parede, em grupos. */
export function ListaFerramentas({ lista, ligadas, abrir, apontar }: { lista: Ferramenta[]; ligadas: Ligadas; abrir: (id: FerramentaId) => void; apontar: (id: string) => void }) {
  return porGrupo(lista).map(([g, itens]) => (
    <section key={g} aria-label={g}>
      <Titulo n={3} icone={ICONE[g]} className="itg-g">{g}</Titulo>
      {itens.map((f, i) => <LinhaFerramenta key={f.id} f={f} i={i} ligada={!!ligadas[f.id]} abrir={() => abrir(f.id)} apontar={() => apontar(f.id)} />)}
    </section>
  ));
}

export function Integrar() {
  const open = useIntegrar((s) => s.open);
  return <AnimatePresence>{open && <Dialogo />}</AnimatePresence>;
}

function Dialogo() {
  const hide = useIntegrar((s) => s.hide), aba = useIntegrar((s) => s.aba), quieto = useQuieto(), ia = aba === 'ia';
  const { ligadas, lidas } = useFerramentas();
  useConferirFerramentas(true);
  const [qual, setQual] = useState<FerramentaId | null>(null), [q, setQ] = useState(''), [apontada, setApontada] = useState({ id: '', n: 0 });
  const n = FERRAMENTAS.filter((f) => ligadas[f.id]).length, lista = buscarFerramentas(q);
  const apontar = useCallback((id: string) => setApontada((a) => ({ id, n: a.n + 1 })), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.cx-jan')) { e.stopPropagation(); if (qual) setQual(null); else hide(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [qual, hide]);
  return (
    <motion.div className="itg-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onMouseDown={(e) => { if (e.target === e.currentTarget) hide(); }}>
      <motion.div className="itg" role="dialog" aria-modal="true" aria-label="Conecte suas ferramentas"
        initial={quieto ? false : { opacity: 0, y: 28, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98, transition: { duration: quieto ? 0 : 0.18 } }} transition={quieto ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}>
        {!ia && <aside className="itg-wall">
          <Parede ligadas={ligadas} lidas={lidas} apontada={apontada} abrir={setQual} />
          <div className="itg-conta" aria-live="polite">
            {!ligacaoReal && <span className="tag">Exemplo</span>}
            <b>{lidas ? `${n} de ${FERRAMENTAS.length} conectadas` : 'Conferindo o que já está conectado'}</b>
            <span>{n ? 'Fio esticado está conectado. Fio solto, ainda não.' : 'Conecte uma e veja o fio dela esticar.'}</span>
          </div>
        </aside>}
        <section className="itg-main">
          <header className="itg-hd">
            <Titulo n={2} grande tom="ia" icone="plug" dica={ia ? 'A IA consulta e trabalha nelas por você, no nível que você escolher.' : 'Antes de conectar, você vê o que o trama pode e o que nunca faz.'} lado={<button className="btn g i" onClick={hide} aria-label="Fechar"><Icon name="x" /></button>}>Conecte suas ferramentas</Titulo>
            <div className="seg itg-abas" role="tablist" aria-label="O que conectar">{([['ferramentas', 'Ferramentas'], ['ia', 'Conexões da IA']] as const).map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => { setQ(''); useIntegrar.setState({ aba: k }); }}>{t}</button>)}</div>
            <label className="itg-search"><Icon name="search" size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar ferramenta" aria-label="Buscar ferramenta" /></label>
          </header>
          {ia ? <ConexoesIA q={q} sair={hide} /> : <div className="itg-list">
            {!ligacaoReal && <div className="itg-note"><Icon name="lock" size={15} />Isto é uma demonstração. As conexões funcionam no app para computador.</div>}
            <ListaFerramentas lista={lista} ligadas={ligadas} abrir={setQual} apontar={apontar} />
            {!lista.length && <div className="itg-note">Nada encontrado aqui. Veja na aba Conexões da IA.</div>}
          </div>}
          <footer className="itg-ft"><span className="t3">Você volta aqui pela barra lateral, em Integrações.</span><button className="btn p" onClick={hide}>Pronto</button></footer>
        </section>
        <AnimatePresence>{qual && <LigarFerramenta key={qual} f={ferramenta(qual)} ligada={!!ligadas[qual]} fechar={() => setQual(null)} sair={hide} />}</AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
