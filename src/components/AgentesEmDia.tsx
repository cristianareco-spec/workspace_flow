/**
 * Agentes em dia (0.41): o cartão no canto que conta que um agente instalado tem versão nova, atualiza com um clique e
 * mostra o andamento. Um fio liga os agentes, na ordem em que vão: tracejado no que falta, inteiro no que já foi.
 * Só existe no app para computador, e só para quem usa os agentes. Regras em src/data/versoes.ts.
 */
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import '../styles/agentes-em-dia.css';
import { useTemAcesso } from '../data/planos';
import { INFO, type Programa, type ProgramaId } from '../data/preparo';
import { preparoReal, usePreparo, verAgentes } from '../data/preparoStore';
import { andamento, dizerItem, ESTADO, faseDe, tituloDe, type Andamento, type Fase, type Item } from '../data/versoes';
import { anunciar, atualizarAgentes, dispensar, guardar, marcarVistas, procurarVersoes, temAviso, useEmDia } from '../data/versoesStore';
import { AgenteIcone, type IconeAgenteId } from './AgenteIcone';
import { notifyErro } from './Notice';
import { useRec } from './Recorder';
import { Titulo, type TomTitulo } from './Titulo';
import { Icon } from './ui';
import type { IconName } from './icons';
import { useQuieto } from './useQuieto';

/** Janelas, a primeira abertura, painéis da direita, outros avisos, telas que ocupam tudo dentro do quadro e quem está apresentando: o cartão espera a vez. */
const NA_FRENTE = '[aria-modal="true"], .abertura, .toast, .ag-faixa, .av-card, .transf-card, .chat-dock, .fr-painel, .cm-painel.pagina, .navd, .cv-com-pill, .presenting, .zen, .live[role="dialog"], .ms, .crm-st, .v3d, .dialog-back';
const cantoLivre = () => !document.hidden && useRec.getState().phase === 'idle' && !document.querySelector(NA_FRENTE);

const MARCA: Record<Fase, { tom: TomTitulo; icone: IconName }> = {
  novo: { tom: 'ia', icone: 'download' }, indo: { tom: 'ia', icone: 'download' }, falhou: { tom: 'erro', icone: 'alert' }, esperando: { tom: 'atencao', icone: 'pause' }, fim: { tom: 'ok', icone: 'ok' },
};
type Linha = { i: Item; id: ProgramaId; a: Andamento; p?: Programa };
const SELO: Partial<Record<Andamento, IconName>> = { pronto: 'ok', falhou: 'x', esperando: 'pause' };

/** O logo dentro do próprio andamento: tracejado espera, um arco girando está indo, fechado terminou. */
function Anel({ id, a }: { id: ProgramaId; a: Andamento }) {
  const selo = SELO[a];
  return (
    <span className="aed-ic">
      <svg viewBox="0 0 40 40" aria-hidden><circle className="aed-trilho" cx="20" cy="20" r="18.5" /><circle className="aed-fio" cx="20" cy="20" r="18.5" pathLength="100" /></svg>
      <AgenteIcone a={id as IconeAgenteId} size={20} mudo />
      {selo && <i className="aed-selo"><Icon name={selo} size={9} /></i>}
    </span>
  );
}
function Detalhe({ i, a, p }: Linha) {
  const diz = dizerItem(a, p, i);
  if (diz) return <span className="aed-d" title={diz}>{diz}</span>;
  return a === 'pronto' ? <span className="aed-d mono">{p?.versao}</span> : <span className="aed-d mono"><span className="sr">da versão </span>{i.de}<span aria-hidden> → </span><span className="sr"> para a </span><b>{i.para}</b></span>;
}

function Cartao() {
  const lista = usePreparo((s) => s.lista), naJanela = usePreparo((s) => s.aberto && s.passo === 'preparar'), { itens, guardado } = useEmDia(), quieto = useQuieto(), noQuadro = useLocation().pathname.startsWith('/espacos/');
  const caixa = useRef<HTMLElement>(null);
  const linhas = itens.flatMap((i): Linha[] => { const p = lista.find((x) => x.id === i.id), a = andamento(p, i); return a ? [{ i, id: i.id, a, p }] : []; });
  const fase = faseDe(linhas.map((l) => l.a)), faltam = linhas.filter((l) => l.a !== 'pronto').map((l) => l.id), aberto = linhas.length > 0 && !(guardado && fase === 'indo');

  // procura quando o app já abriu e, com ele aberto, de hora em hora. Quem garante uma vez por dia é o motor
  useEffect(() => { const t = window.setTimeout(() => void procurarVersoes(), 8000), h = window.setInterval(() => void procurarVersoes(), 3_600_000); return () => { window.clearTimeout(t); window.clearInterval(h); }; }, []);

  // aparece quando a tela está calma há um instante: no vão entre duas janelas, ainda não
  const ha = !itens.length && !naJanela && temAviso(lista);
  useEffect(() => {
    if (!ha) return;
    let calma = 0; const t = window.setInterval(() => { calma = cantoLivre() ? calma + 1 : 0; if (calma >= 3) anunciar(); }, 800);
    return () => window.clearInterval(t);
  }, [ha]);
  // viu por cinco segundos, com a janela na frente: não volta na próxima abertura, mesmo sem clicar em nada
  useEffect(() => {
    if (!aberto || fase !== 'novo') return;
    let visto = 0; const t = window.setInterval(() => {
      const r = caixa.current?.getBoundingClientRect(); if (!r || document.hidden || !document.hasFocus()) return;
      if (caixa.current!.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 12)) && ++visto >= 5) { marcarVistas(itens); window.clearInterval(t); }
    }, 1000);
    return () => window.clearInterval(t);
  }, [aberto, fase, itens]);
  // a janela Preparar os agentes conta a mesma coisa, com mais detalhe: aberta, ela é o aviso
  useEffect(() => { if (naJanela && fase !== 'indo') dispensar(true); }, [naJanela, fase, lista]);
  useEffect(() => { if (itens.length && !linhas.length) dispensar(); });
  // "Em dia" sai sozinho depois de seis segundos à vista: escondido numa apresentação ou numa gravação, espera ela acabar
  useEffect(() => {
    if (fase !== 'fim' || !linhas.length) return;
    let visto = 0; const t = window.setInterval(() => { if (caixa.current?.getClientRects().length && ++visto >= 6) dispensar(); }, 1000);
    return () => window.clearInterval(t);
  }, [fase, linhas.length]);

  // um agente só: o logo dele é a marca do título, e não há lista
  const { tom, icone } = MARCA[fase], titulo = tituloDe(fase, linhas), so = linhas.length === 1 ? linhas[0] : null;
  return (<>
    <div className="sr aed-fala" role="status">{aberto && titulo}</div>
    <AnimatePresence>
      {aberto && (
        <motion.aside className={`aed${noQuadro ? ' quadro' : ''}`} data-fase={fase} ref={caixa} aria-label="Versões novas dos agentes"
          initial={quieto ? false : { opacity: 0, y: 18, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={quieto ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 10, scale: .98 }} transition={quieto ? { duration: 0 } : { duration: .28, ease: [.2, 0, 0, 1] }}>
          {so ? <div data-programa={so.id} data-anda={so.a}><Titulo n={2} className="so" marca={<Anel id={so.id} a={so.a} />} dica={<Detalhe {...so} />}>{titulo}</Titulo></div>
            : <>
              <Titulo n={2} tom={tom} icone={icone}>{titulo}</Titulo>
              <ul>{linhas.map((l) => (
                <li key={l.id} data-programa={l.id} data-anda={l.a}>
                  <Anel id={l.id} a={l.a} /><span className="aed-tx"><b>{INFO[l.id].nome}</b><Detalhe {...l} /></span>
                  {ESTADO[l.a].texto && <span className={`aed-st t-${ESTADO[l.a].tom}`}>{ESTADO[l.a].texto}</span>}
                </li>
              ))}</ul>
            </>}
          {fase !== 'fim' && (
            <footer>
              {fase === 'novo' && <button type="button" className="btn p" onClick={() => void atualizarAgentes(faltam).catch((e) => notifyErro(e, 'atualizar'))}>{faltam.length > 1 ? 'Atualizar todos' : 'Atualizar'}</button>}
              <button type="button" className={`btn${fase === 'falhou' ? ' p' : ''}`} onClick={verAgentes}>{fase === 'falhou' ? 'Ver o motivo' : 'Ver'}</button>
              <button type="button" className="btn g" onClick={fase === 'indo' ? guardar : () => dispensar()}>{fase === 'novo' ? 'Agora não' : fase === 'indo' ? 'Esconder' : 'Fechar'}</button>
            </footer>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  </>);
}

export function AgentesEmDia() { const dev = useTemAcesso('dev'); return preparoReal && dev ? <Cartao /> : null; }
