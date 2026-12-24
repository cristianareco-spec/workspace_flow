/**
 * Central de notificações: o sino do alto de cada tela (0.42.1: saiu da barra lateral) abre uma pilha de cartões (um em
 * cima, os outros empilhados atrás), com setas e passagem automática que para ao passar o mouse, ao focar
 * e com "reduzir movimento". Junta o histórico de avisos (últimos 50) e os trabalhos de Novelos
 * que esperam a pessoa (só leitura). Regras de tipo, prioridade e ordem em src/data/central.ts.
 * Comportamento inspirado no agent-issue-stack do affectUI; código próprio.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { create } from 'zustand';
import { Icon } from '../ui';
import { Estado } from '../MarcaMotion';
import type { IconName } from '../icons';
import { useTrama } from '../../data/store';
import { nomeDoServico, openAviso, useAvisos } from '../Avisos';
import { ROTULO_PRIORIDADE, ROTULO_TIPO, anterior, haQuanto, montarCentral, proximo, type ItemCentral, type TipoItem } from '../../data/central';

export const useCentral = create<{ aberta: boolean; alternar: (v?: boolean) => void }>((set) => ({
  aberta: false,
  alternar: (v) => set((s) => ({ aberta: v ?? !s.aberta })),
}));

/** O último número que o sino mostrou. Fica fora do componente: trocar de tela não faz o sino tocar de novo. */
let visto = -1;

/**
 * O sino do alto, igual em toda tela (telas do trama e o quadro). Tem mais presença que os botões vizinhos: é por ele
 * que o trabalho chama a pessoa. Quando chega novidade, balança uma vez e solta uma onda.
 */
export function BotaoNotificacoes() {
  const n = useContagemCentral();
  const on = useCentral((s) => s.aberta);
  const [toque, setToque] = useState(0);
  useEffect(() => { if (n > 0 && n > visto) setToque((t) => t + 1); visto = n; }, [n]);
  return (
    <button type="button" data-central-sino className={`btn i ct-sino${n ? ' tem' : ''}${on ? ' on' : ''}`} aria-pressed={on} aria-label={`Notificações${n ? `, ${n} ${n === 1 ? 'nova' : 'novas'}` : ''}`}
      data-dica={n ? `Notificações: ${n} ${n === 1 ? 'nova' : 'novas'}` : 'Notificações'} onClick={() => useCentral.getState().alternar()}>
      {toque > 0 && <span key={`o${toque}`} className="ct-sino-onda" aria-hidden />}
      <span key={toque} className={`ct-sino-i${toque ? ' toca' : ''}`}><Icon name="bell" /></span>
      {n > 0 && <span className="cm-botao-n ct-sino-n">{n > 99 ? '99+' : n}</span>}
    </button>
  );
}

const ICONE: Record<TipoItem, IconName> = { mensagem: 'chat', deploy: 'cpu', automacao: 'conn', lembrete: 'clock', crm: 'flag', pergunta: 'alert', revisao: 'ok' };
const PASSO_MS = 6000;

/** Itens da central (avisos + trabalhos que esperam a pessoa), já em ordem. */
export function useItensCentral() {
  const historico = useAvisos((s) => s.historico);
  const trabalhos = useTrama((s) => s.trabalhos);
  const novelos = useTrama((s) => s.novelos);
  return useMemo(() => montarCentral({
    avisos: historico,
    trabalhos: trabalhos.filter((t) => t.status === 'esperando' || t.status === 'revisao'),
    nomeNovelo: (id) => novelos.find((n) => n.id === id)?.nome,
    nomeServico: nomeDoServico,
  }), [historico, trabalhos, novelos]);
}

/** Número do sino: o que chegou desde a última vez que a central foi aberta, mais as perguntas pendentes. */
export function useContagemCentral() {
  const itens = useItensCentral();
  const vistoEm = useAvisos((s) => s.vistoEm);
  return itens.filter((i) => i.tipo === 'pergunta' || i.em > vistoEm).length;
}

function Cartao({ it, agora, onAgir, onDispensar }: { it: ItemCentral; agora: number; onAgir: () => void; onDispensar?: () => void }) {
  return (
    <div className={`ct-card p-${it.prioridade}${it.tom ? ` t-${it.tom}` : ''}`}>
      <div className="ct-top">
        <span className="ct-tipo"><Icon name={ICONE[it.tipo]} size={12} />{ROTULO_TIPO[it.tipo]}</span>
        <span className="ct-orig ell">{it.origem}</span>
        <span className={`ct-prio p-${it.prioridade}`} title={`Prioridade ${ROTULO_PRIORIDADE[it.prioridade].toLowerCase()}`}>{ROTULO_PRIORIDADE[it.prioridade]}</span>
      </div>
      <b className="ct-titulo">{it.titulo}</b>
      <p className="ct-texto">{it.texto}</p>
      <div className="ct-pe">
        <time className="ct-tempo" dateTime={new Date(it.em).toISOString()}>{haQuanto(it.em, agora)}</time>
        <span className="grow" />
        {onDispensar && <button className="btn g sm" onClick={onDispensar}>Dispensar</button>}
        <button className="btn p sm" onClick={onAgir}>{it.acao.rotulo}<Icon name="arrow" size={12} /></button>
      </div>
    </div>
  );
}

/** Painel da central (pilha de cartões). Renderize uma vez; abre pelo sino (useCentral). */
export function CentralNotificacoes() {
  const aberta = useCentral((s) => s.aberta);
  const alternar = useCentral((s) => s.alternar);
  // O painel abre embaixo do sino, onde quer que ele esteja (cabeçalho das telas, barra do quadro, janela larga ou estreita).
  const [lugar, setLugar] = useState<{ top: number; right: number }>();
  useLayoutEffect(() => {
    if (!aberta) return;
    const medir = () => {
      const r = document.querySelector('[data-central-sino]')?.getBoundingClientRect();
      setLugar(r && r.width ? { top: Math.round(r.bottom + 10), right: Math.max(12, Math.round(window.innerWidth - r.right - 4)) } : undefined);
    };
    medir(); window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [aberta]);
  const itens = useItensCentral();
  const historico = useAvisos((s) => s.historico);
  const esquecer = useAvisos((s) => s.esquecer);
  const limpar = useAvisos((s) => s.limparHistorico);
  const marcarVisto = useAvisos((s) => s.marcarVisto);
  const reduce = !!useReducedMotion();
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [pausa, setPausa] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const caixa = useRef<HTMLDivElement>(null);
  const n = itens.length;
  const idx = n ? Math.min(i, n - 1) : 0;

  // Abriu: começa do mais importante, marca como visto e põe o foco na central.
  useEffect(() => {
    if (!aberta) return;
    setI(0); setAgora(Date.now()); marcarVisto();
    window.setTimeout(() => caixa.current?.focus(), 30);
  }, [aberta, marcarVisto]);
  useEffect(() => { if (!aberta) return; const t = window.setInterval(() => setAgora(Date.now()), 30_000); return () => window.clearInterval(t); }, [aberta]);
  // Passagem automática (parada com mouse em cima, foco dentro ou reduzir movimento).
  const anda = aberta && !pausa && !reduce && n > 1;
  useEffect(() => {
    if (!anda) return;
    const t = window.setTimeout(() => { setDir(1); setI((x) => proximo(Math.min(x, n - 1), n)); }, PASSO_MS);
    return () => window.clearTimeout(t);
  }, [anda, idx, n]);
  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!caixa.current?.contains(t) && !t.closest?.('[data-central-sino]')) alternar(false);
    };
    // Esc fecha mesmo com o foco fora do painel (no quadro o foco fica no canvas).
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !caixa.current?.contains(e.target as Node)) alternar(false); };
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fora, true); window.removeEventListener('keydown', esc); };
  }, [aberta, alternar]);

  const vai = (d: 1 | -1) => { setDir(d); setI((x) => (d === 1 ? proximo(Math.min(x, n - 1), n) : anterior(Math.min(x, n - 1), n))); };
  const agir = (it: ItemCentral) => {
    const av = it.acao.aviso ? historico.find((a) => a.id === it.acao.aviso) : undefined;
    alternar(false);
    if (av) openAviso(av);
    else if (it.acao.rota) navigate(it.acao.rota);
  };
  const atras = [1, 2].filter((k) => k < n).map((k) => itens[(idx + k) % n]);
  const topo = itens[idx];

  return (
    <AnimatePresence>
      {aberta && (
        <motion.div ref={caixa} className="ct-painel float" style={lugar} role="dialog" aria-label="Central de notificações" tabIndex={-1}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
          onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)}
          onFocus={(e) => { if (e.target !== caixa.current) setPausa(true); }} onBlur={() => setPausa(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.stopPropagation(); alternar(false); }
            else if (e.key === 'ArrowRight' && n > 1) { e.preventDefault(); vai(1); }
            else if (e.key === 'ArrowLeft' && n > 1) { e.preventDefault(); vai(-1); }
          }}>
          <header className="ct-hd">
            <Icon name="bell" size={15} />
            <b className="grow">Notificações</b>
            {n > 0 && <span className="ct-pos" aria-live="polite">{idx + 1} de {n}</span>}
            <button className="btn g i sm" onClick={() => alternar(false)} aria-label="Fechar notificações" title="Fechar (Esc)"><Icon name="x" size={14} /></button>
          </header>
          {n === 0 ? (
            <Estado tipo="feito" titulo="Tudo em dia." texto="Aproveite o respiro. Mensagens, deploys, automações e novelos que precisam de você aparecem aqui." />
          ) : (
            <>
              <div className="ct-pilha" style={{ ['--atras' as string]: atras.length }}>
                {atras.slice().reverse().map((it, j) => {
                  const k = atras.length - j;
                  return <div key={`atras-${it.id}`} className={`ct-card ct-atras p-${it.prioridade}`} aria-hidden="true" style={{ transform: `translateY(${k * 9}px) scale(${1 - k * 0.05})`, opacity: 1 - k * 0.28, zIndex: 3 - k }} />;
                })}
                <AnimatePresence initial={false} custom={dir} mode="popLayout">
                  <motion.div key={topo.id} className="ct-topo" style={{ zIndex: 4 }} custom={dir}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 40, rotate: dir * 1.5 }}
                    animate={{ opacity: 1, x: 0, rotate: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -40, rotate: dir * -1.5, transition: { duration: 0.16 } }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
                    <Cartao it={topo} agora={agora} onAgir={() => agir(topo)} onDispensar={topo.acao.aviso ? () => esquecer(topo.acao.aviso!) : undefined} />
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="ct-ctrl">
                <button className="btn g i sm" onClick={() => vai(-1)} disabled={n < 2} aria-label="Notificação anterior" title="Anterior (←)"><Icon name="chev-l" size={14} /></button>
                <span className="ct-trilho" aria-hidden="true">
                  {anda ? <i key={`${idx}-${topo.id}`} style={{ animationDuration: `${PASSO_MS}ms` }} /> : <i className="parado" />}
                </span>
                <small className="ct-estado">{n < 2 ? '' : reduce ? 'Passagem automática desligada' : pausa ? 'Pausado' : 'Passando sozinho'}</small>
                <button className="btn g i sm" onClick={() => vai(1)} disabled={n < 2} aria-label="Próxima notificação" title="Próxima (→)"><Icon name="chev-r" size={14} /></button>
              </div>
              {historico.length > 0 && <button className="ct-limpar" onClick={limpar}>Limpar histórico de avisos</button>}
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
