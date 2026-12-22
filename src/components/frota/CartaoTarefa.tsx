/** Um cartão do quadro da frota: quem faz, em que pé está e, se precisar da pessoa, a decisão ali mesmo. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { TarefaFrota } from '../../platform';
import { situacao, tempoCurto, type Situacao } from '../../data/frota';
import { Icon } from '../ui';
import { MotorLogo } from '../NoveloUI';
import { acertar, continuar, juntar, responder } from './acoes';
import { SeloParecer } from './Parecer';

export const Linhas = ({ mais, menos }: { mais: number; menos: number }) => <>{mais > 0 && <b className="mais">+{mais}</b>}{menos > 0 && <b className="menos">−{menos}</b>}</>;
export function Mudou({ t }: { t: TarefaFrota }) {
  const m = t.mudou;
  if (!m.arquivos) return null;
  return <span className="fr-mudou" title={`${m.arquivos} ${m.arquivos === 1 ? 'arquivo mudado' : 'arquivos mudados'}: ${m.mais} linhas a mais, ${m.menos} a menos`}><span>{m.arquivos} {m.arquivos === 1 ? 'arquivo' : 'arquivos'}</span><Linhas mais={m.mais} menos={m.menos} /></span>;
}
export const Sinal = ({ s }: { s: Situacao }) => <span className={`fr-sinal k-${s.tom}${s.tom === 'vivo' && !s.precisa ? ' pulsa' : ''}`}><i />{s.texto}</span>;

/** Pedido de permissão: o comando exato, o risco em palavras simples e a decisão. */
export const Permissao = ({ t }: { t: TarefaFrota }) => (t.permissao ? <Pedido key={t.permissao.id} t={t} p={t.permissao} /> : null);
function Pedido({ t, p }: { t: TarefaFrota; p: NonNullable<TarefaFrota['permissao']> }) {
  // o pedido seguinte entra no mesmo lugar: um clique duplo não pode aprovar o que a pessoa ainda não leu
  const [indo, setIndo] = useState(true);
  useEffect(() => { const h = window.setTimeout(() => setIndo(false), 500); return () => window.clearTimeout(h); }, []);
  // comando maior que a caixa: "Permitir" só libera depois de a pessoa chegar ao fim dele
  const caixa = useRef<HTMLElement>(null), [lido, setLido] = useState(false);
  // altura zero é caixa escondida: ninguém leu nada; quando ela aparece ou muda de tamanho, confere de novo
  const visto = () => { const c = caixa.current; if (c?.clientHeight && c.scrollTop + c.clientHeight >= c.scrollHeight - 6) setLido(true); };
  useLayoutEffect(() => { visto(); const o = new ResizeObserver(visto); if (caixa.current) o.observe(caixa.current); return () => o.disconnect(); }, []);
  const ir = async (r: 'sim' | 'nao' | 'sempre') => { setIndo(true); await responder(t, r); setIndo(false); };
  return (
    <div className={`fr-perm${p.perigo ? ' perigo' : ''}`} onClick={(e) => e.stopPropagation()}>
      <code className="nowheel nodrag nopan" tabIndex={-1} ref={caixa} onScroll={visto}>{p.texto}</code>
      {!lido && <button className="btn sm g fr-mais-texto" onClick={() => caixa.current?.scrollBy({ top: 110, behavior: 'smooth' })}><Icon name="chev-d" size={12} />Tem mais texto. Leia até o fim para permitir.</button>}
      {p.motivo && <p>{p.motivo}</p>}
      {p.perigo && <p className="fr-risco"><Icon name="alert" size={14} />{p.perigo}</p>}
      {p.cortado && <p className="fr-risco"><Icon name="alert" size={14} />Este pedido é grande demais para mostrar inteiro. Negue e peça para o agente dividir.</p>}
      <div className="fr-botoes">
        <button className={`btn sm${p.perigo ? '' : ' p'}`} disabled={indo || t.exemplo || p.cortado || !lido} onClick={() => void ir('sim')}>Permitir</button>
        <button className="btn sm" disabled={indo || t.exemplo} onClick={() => void ir('nao')}>Negar</button>
        {p.sempre && <button className="btn sm g fr-sempre" disabled={indo || t.exemplo || !lido} onClick={() => void ir('sempre')} title="Libera este mesmo comando até o fim da tarefa">Sempre nesta tarefa</button>}
      </div>
    </div>
  );
}

export function CartaoTarefa({ t, agora, projeto, ligado, onAbrir }: { t: TarefaFrota; agora: number; projeto: boolean; ligado: boolean; onAbrir: () => void }) {
  const s = situacao(t, agora);
  const [indo, setIndo] = useState(false);
  const fazer = (fn: (t: TarefaFrota) => Promise<unknown>) => async (e: React.MouseEvent) => { e.stopPropagation(); setIndo(true); await fn(t); setIndo(false); };
  const acao = s.id === 'revisar' ? <button className="btn sm" onClick={onAbrir}>Revisar</button>
    : s.id === 'conflito' ? <button className="btn sm p" disabled={indo} onClick={fazer(acertar)}>Pedir para acertar</button>
      : s.id === 'parou' || s.id === 'falhou' || s.id === 'interrompida' ? <button className="btn sm" disabled={indo} onClick={fazer(continuar)}><Icon name="play" size={12} />Continuar</button>
        : s.id === 'pergunta' || s.id === 'confianca' || s.id === 'sem_sinal' ? <button className="btn sm" onClick={onAbrir}><Icon name="terminal" size={13} />Responder</button> : null;
  return (
    <article className={`fr-cartao t-${s.tom}${s.precisa ? ' precisa' : ''}${ligado ? ' ligado' : ''}`} onClick={onAbrir}>
      <header>
        <MotorLogo a={t.agente} size={16} />
        <button className="fr-titulo" onClick={(e) => { e.stopPropagation(); onAbrir(); }} title={t.titulo}>{t.titulo}</button>
      </header>
      {projeto && <span className="fr-proj ell"><Icon name="folder" size={12} />{t.projeto}</span>}
      <Sinal s={s} />
      {t.fazendo && !s.precisa && <p className="fr-fazendo ell" title={t.fazendo}>{t.fazendo}</p>}
      {s.nota && <p className="fr-nota">{s.nota}</p>}
      {s.id === 'revisar' && <SeloParecer t={t} />}
      {s.id === 'permissao' && <Permissao t={t} />}
      {acao && <div className="fr-botoes" onClick={(e) => e.stopPropagation()}>{acao}{s.id === 'revisar' && !t.exemplo && <button className="btn sm p" disabled={indo} onClick={fazer(juntar)}>Juntar</button>}</div>}
      <footer><Mudou t={t} /><time dateTime={new Date(t.desde).toISOString()}>{tempoCurto(agora - (t.juntada?.em ?? t.criada))}</time></footer>
    </article>
  );
}
