/** Um cartão do quadro da frota: quem faz, em que pé está e, se precisar da pessoa, a decisão ali mesmo. */
import { useLayoutEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import type { RespostaFrota, TarefaFrota } from '../../platform';
import { NOME_FROTA } from '../../data/agentesFrota';
import { dizAndamento } from '../../data/conserto';
import { situacao, tempoCurto, type Situacao } from '../../data/frota';
import { useOutroPronto } from '../../data/quemFaz';
import { Icon } from '../ui';
import { MotorLogo } from '../NoveloUI';
import { acertar, continuar, juntar, passar, pedirConserto, responder } from './acoes';
import { SeloConferencia } from './Conferencia';
import { SeloParecer } from './Parecer';

export const Linhas = ({ mais, menos }: { mais: number; menos: number }) => <>{mais > 0 && <b className="mais">+{mais}</b>}{menos > 0 && <b className="menos">−{menos}</b>}</>;
export function Mudou({ t }: { t: TarefaFrota }) {
  const m = t.mudou;
  if (!m.arquivos) return null;
  return <span className="fr-mudou" title={`${m.arquivos} ${m.arquivos === 1 ? 'arquivo mudado' : 'arquivos mudados'}: ${m.mais} linhas a mais, ${m.menos} a menos`}><span>{m.arquivos} {m.arquivos === 1 ? 'arquivo' : 'arquivos'}</span><Linhas mais={m.mais} menos={m.menos} /></span>;
}
export const Sinal = ({ s }: { s: Situacao }) => <span className={`fr-sinal k-${s.tom}${s.tom === 'vivo' && !s.precisa ? ' pulsa' : ''}`}><i />{s.texto}</span>;

/**
 * Quando um pedido entra ou sai, os cartões mudam de lugar e outro pedido pode cair debaixo do cursor. Por meio segundo
 * os botões de todos os pedidos ficam apagados: ninguém aprova o que não leu.
 */
const useCalma = create(() => ({ agora: false }));
let relogio = 0, ultimo = { em: -9999, x: 0, y: 0 };
const calar = () => { window.clearTimeout(relogio); useCalma.setState({ agora: true }); relogio = window.setTimeout(() => useCalma.setState({ agora: false }), 500); };
/** O segundo clique de um clique duplo não vale: é no mesmo ponto e logo em seguida. */
const vale = (e: React.MouseEvent) => {
  const t = performance.now(); if (t - ultimo.em < 900 && Math.hypot(e.clientX - ultimo.x, e.clientY - ultimo.y) < 24) return false;
  ultimo = { em: t, x: e.clientX, y: e.clientY }; return true;
};
/** Pedido de permissão: o comando exato, o risco em palavras simples e a decisão. */
export const Permissao = ({ t }: { t: TarefaFrota }) => (t.permissao ? <Pedido key={t.permissao.id} t={t} p={t.permissao} /> : null);
function Pedido({ t, p }: { t: TarefaFrota; p: NonNullable<TarefaFrota['permissao']> }) {
  const [indo, setIndo] = useState(false), calma = useCalma((s) => s.agora), trava = indo || calma || !!t.exemplo;
  useLayoutEffect(() => { calar(); return calar; }, []);
  // comando maior que a caixa: "Permitir" só libera depois de a pessoa chegar ao fim dele
  const caixa = useRef<HTMLElement>(null), [lido, setLido] = useState(false);
  // altura zero é caixa escondida: ninguém leu nada; quando ela aparece ou muda de tamanho, confere de novo
  const visto = () => { const c = caixa.current; if (c?.clientHeight && c.scrollTop + c.clientHeight >= c.scrollHeight - 6) setLido(true); };
  useLayoutEffect(() => { visto(); const o = new ResizeObserver(visto); if (caixa.current) o.observe(caixa.current); return () => o.disconnect(); }, []);
  const ir = (r: RespostaFrota) => async (e: React.MouseEvent) => { if (!vale(e)) return; setIndo(true); await responder(t, r); setIndo(false); };
  return (
    <div className={`fr-perm${p.perigo ? ' perigo' : ''}`} onClick={(e) => e.stopPropagation()}>
      <code className="nowheel nodrag nopan" tabIndex={-1} ref={caixa} onScroll={visto}>{p.texto}</code>
      {!lido && <button className="btn sm g fr-mais-texto" onClick={() => caixa.current?.scrollBy({ top: 110, behavior: 'smooth' })}><Icon name="chev-d" size={12} />Tem mais texto. Leia até o fim para permitir.</button>}
      {p.motivo && <p>{p.motivo}</p>}
      {p.perigo && <p className="fr-risco"><Icon name="alert" size={14} />{p.perigo}</p>}
      {p.mudou && <p className="fr-mudou"><Icon name="reload" size={14} /><span>Você já liberou este comando, mas <b>{p.mudou}</b> mudou depois. Confira de novo.</span></p>}
      {p.cortado && <p className="fr-risco"><Icon name="alert" size={14} />Este pedido é grande demais para mostrar inteiro. Negue e peça para o agente dividir.</p>}
      <div className="fr-botoes">
        <button className={`btn sm${p.perigo ? '' : ' p'}`} disabled={trava || p.cortado || !lido} onClick={ir('sim')}>Permitir</button>
        <button className="btn sm" disabled={trava} onClick={ir('nao')}>Negar</button>
        {p.sempre && <button className="btn sm g fr-sempre" disabled={trava || !lido} onClick={ir('sempre')} title="Libera este mesmo comando até o fim da tarefa">Sempre nesta tarefa</button>}
        {p.sempre && <button className="btn sm g fr-sempre" disabled={trava || !lido} onClick={ir('projeto')} title="Libera este mesmo comando nas próximas tarefas deste projeto também">Sempre neste projeto</button>}
      </div>
    </div>
  );
}

export function CartaoTarefa({ t, agora, projeto, ligado, onAbrir }: { t: TarefaFrota; agora: number; projeto: boolean; ligado: boolean; onAbrir: () => void }) {
  const s = situacao(t, agora);
  const [indo, setIndo] = useState(false);
  const fazer = (fn: (t: TarefaFrota) => Promise<unknown>) => async (e: React.MouseEvent) => { e.stopPropagation(); setIndo(true); await fn(t); setIndo(false); };
  // o limite de um plano acabou: quem tem outra assinatura não precisa esperar
  const outro = useOutroPronto(t.agente, s.id === 'falhou' && !!t.limite && !t.exemplo);
  const acao = outro ? <button className="btn sm p" disabled={indo} onClick={fazer((x) => passar(x, outro))}><MotorLogo a={outro} size={13} mudo />Continuar com o {NOME_FROTA[outro]}</button> : s.id === 'revisar' ? <button className="btn sm" onClick={onAbrir}>Revisar</button>
    // o trama já insistiu e parou: agora é a pessoa que olha
    : s.id === 'quebrou' ? <><button className={`btn sm${t.confere?.estado === 'desistiu' ? ' p' : ''}`} onClick={onAbrir}>Ver a falha</button><button className={`btn sm${t.confere?.estado === 'desistiu' ? '' : ' p'}`} disabled={indo || !!t.exemplo} onClick={fazer(pedirConserto)}>Pedir o conserto</button></>
    : s.id === 'conflito' ? <button className="btn sm p" disabled={indo} onClick={fazer(acertar)}>Pedir para acertar</button>
      : s.id === 'parou' || s.id === 'falhou' || s.id === 'interrompida' ? <button className="btn sm" disabled={indo} onClick={fazer(continuar)}><Icon name="play" size={12} />Continuar</button>
        : s.id === 'conta' ? <button className="btn sm p" onClick={onAbrir}><Icon name="user" size={13} />Entrar na conta</button>
          : s.id === 'pergunta' || s.id === 'confianca' || s.id === 'sem_sinal' || s.id === 'ferramentas' || s.id === 'comeco' ? <button className="btn sm" onClick={onAbrir}><Icon name="terminal" size={13} />Responder</button> : null;
  const fazendo = s.id === 'conferencia' ? dizAndamento(t.confere!) : s.precisa ? '' : t.fazendo;
  return (
    <article className={`fr-cartao t-${s.tom}${s.precisa ? ' precisa' : ''}${ligado ? ' ligado' : ''}`} onClick={onAbrir}>
      <header>
        <MotorLogo a={t.agente} size={16} />
        <button className="fr-titulo" onClick={(e) => { e.stopPropagation(); onAbrir(); }} title={t.titulo}>{t.titulo}</button>
      </header>
      {projeto && <span className="fr-proj ell"><Icon name="folder" size={12} />{t.projeto}</span>}
      <Sinal s={s} />
      {fazendo && <p className="fr-fazendo ell" title={fazendo}>{fazendo}</p>}
      {s.nota && <p className="fr-nota">{s.nota}</p>}
      {s.id === 'revisar' && <><SeloConferencia t={t} /><SeloParecer t={t} /></>}
      {s.id === 'permissao' && <Permissao t={t} />}
      {acao && <div className="fr-botoes" onClick={(e) => e.stopPropagation()}>{acao}{s.id === 'revisar' && !t.exemplo && <button className="btn sm p" disabled={indo} onClick={fazer(juntar)}>Juntar</button>}</div>}
      <footer><Mudou t={t} /><time dateTime={new Date(t.desde).toISOString()}>{tempoCurto(agora - (t.juntada?.em ?? t.criada))}</time></footer>
    </article>
  );
}
