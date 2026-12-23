/**
 * Aprovações dos novelos.
 * - PilhaAprovacoes (ref. affectUI "Approval Gates", recriada): os pedidos de licença e as entregas para
 *   revisar numa pilha de cartões; o de cima é o da vez, com o detalhe, Permitir/Recusar ou Aprovar/Desfazer;
 *   embaixo, o histórico do que já foi decidido.
 * - ArvoreDecisao (ref. "Decision Tree"): quando o novelo para numa pergunta, os caminhos e o que cada um muda;
 *   o caminho que o novelo prefere vem marcado, os arriscados em vermelho.
 * - EsperandoVoce (ref. "Blocked on You"): faixas do dia de cada novelo, com cada espera pela sua resposta
 *   como um trecho rosa que cresce até você responder.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../ui';
import { botoesDaPergunta, resumir, type Novelo, type Trabalho } from '../../data/novelos';
import { arvoreDecisao, duracao, esperas, perguntasAbertas, STATUS_TXT } from '../../data/painelNovelos';
import { corDe, haQuanto, hora, Mini, useAgora } from './comum';
import { chaveFaz, chavePede, useMostra } from './aVista';
import { Trava } from './Trava';

export type AcoesNovelo = {
  /** `em`: a qual pergunta a pessoa respondeu. */
  responder: (trabalho: string, sim: boolean, em?: number) => void;
  aprovar: (trabalho: string) => void;
  desfazer: (trabalho: string) => void;
  abrir?: (trabalho: string) => void;
};

/** O que precisa de você: perguntas abertas e entregas para revisar (só os trabalhos que a pessoa pediu). */
export const pendentes = (ts: Trabalho[]) => [...perguntasAbertas(ts).map((p) => p.t), ...ts.filter((t) => t.status === 'revisao' && !t.pai).sort((a, b) => a.inicio - b.inicio)];
/** O pedido de cima muda quando a pessoa decide: cada um é um cartão, até duas perguntas do mesmo novelo. */
const chaveDoCartao = (t: Trabalho) => `${t.id}:${t.pergunta?.em ?? t.status}`;

export function PilhaAprovacoes({ trabalhos, novelos, acoes }: { trabalhos: Trabalho[]; novelos: Novelo[]; acoes: AcoesNovelo }) {
  const fila = useMemo(() => pendentes(trabalhos), [trabalhos]);
  const decididos = useMemo(() => trabalhos.filter((t) => !t.pai && (t.status === 'aprovado' || t.status === 'desfeito')).slice(0, 5), [trabalhos]);
  const reduce = useReducedMotion();
  const [aberto, setAberto] = useState(true);
  const topo = fila[0];
  // Com a pilha à vista, o aviso da tela não repete nenhum destes pedidos.
  const pilha = useMostra(fila.flatMap((t) => [chavePede(t.id), chaveFaz(t.id)]));
  const n = (id: string) => novelos.find((x) => x.id === id);
  return (
    <section className="ag-gates" aria-label="Pedidos e entregas esperando você">
      <header className="ag-sec-cab">
        <span className="ag-rot">Esperando você</span>
        <b>{fila.length ? `${fila.length} ${fila.length === 1 ? 'pedido' : 'pedidos'}` : 'Nada agora'}</b>
      </header>
      {!topo && <p className="t3 ag-vazio-txt">Quando um novelo pedir licença ou terminar uma entrega, ela aparece aqui.</p>}
      <div className="ag-gates-pilha" ref={pilha} style={{ '--n': Math.min(3, fila.length) } as CSSProperties}>
        <AnimatePresence initial={false}>
          {fila.slice(0, 3).map((t, i) => (
            <motion.article key={chaveDoCartao(t)} className={`ag-gate${i ? ' atras' : ''}`} style={{ zIndex: 10 - i, '--i': i } as CSSProperties}
              initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: i ? 1 - i * 0.25 : 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, x: 60 }} aria-hidden={i > 0}>
              <Cartao t={t} n={n(t.novelo)} acoes={acoes} ativo={i === 0} todos={trabalhos} />
            </motion.article>
          ))}
        </AnimatePresence>
      </div>
      {decididos.length > 0 && (
        <div className="ag-gates-hist">
          <button className="ag-link" onClick={() => setAberto((x) => !x)} aria-expanded={aberto}><Icon name={aberto ? 'chev-d' : 'chev-r'} size={12} />Já decididos</button>
          {aberto && <ul>{decididos.map((t) => <li key={t.id}><Mini n={n(t.novelo)} tam={16} /><span className="ell">{t.pedido}</span><span className={`ag-tag st-${t.status}`}>{STATUS_TXT[t.status]}</span></li>)}</ul>}
        </div>
      )}
    </section>
  );
}

function Cartao({ t, n, acoes, ativo, todos }: { t: Trabalho; n?: Novelo; acoes: AcoesNovelo; ativo: boolean; todos: Trabalho[] }) {
  const fam = todos.filter((x) => x.id === t.id || x.pai === t.id);
  const r = fam.reduce((s, x) => { const q = resumir(x.reg); return { c: s.c + q.criados, m: s.m + q.mudados, a: s.a + q.apagados }; }, { c: 0, m: 0, a: 0 });
  const pergunta = t.status === 'esperando' && t.pergunta, bt = botoesDaPergunta(t.pergunta?.ferramenta);
  return (
    <>
      <div className="ag-gate-cab" style={{ '--cor': corDe(n) } as CSSProperties}>
        <Mini n={n} tam={26} />
        <span><b>{n?.nome ?? 'Novelo'}</b><small className="t3">{pergunta ? 'pede licença' : 'terminou e quer sua revisão'} · {haQuanto(t.inicio)}</small></span>
        <span className={`ag-tag ${pergunta ? 'quente' : ''}`}>{pergunta ? t.pergunta!.ferramenta.replace(/_/g, ' ') : 'entrega'}</span>
      </div>
      <p className="ag-gate-o-que">{pergunta ? t.pergunta!.texto : t.pedido}</p>
      {pergunta && t.pergunta!.detalhe && <pre className="ag-gate-det">{t.pergunta!.detalhe}</pre>}
      {!pergunta && (
        <div className="ag-diff" aria-label="O que mudou">
          <span className="mais">+{r.c} criados</span><span className="muda">~{r.m} mudados</span><span className="menos">−{r.a} apagados</span>
          {t.parecer && <span className={`ag-parecer ${t.parecer.ok ? 'ok' : 'ajuste'}`}><Icon name={t.parecer.ok ? 'ok' : 'alert'} size={12} />{t.parecer.por}: {t.parecer.texto.slice(0, 90)}</span>}
        </div>
      )}
      {ativo && (
        <Trava chave={chaveDoCartao(t)}><div className="ag-gate-acoes">
          {pergunta ? <>
            <button className="btn p s" onClick={() => acoes.responder(t.id, true, t.pergunta!.em)}><Icon name="check" size={13} />{bt.sim}</button>
            {bt.nao && <button className="btn s" onClick={() => acoes.responder(t.id, false, t.pergunta!.em)}>{bt.nao}</button>}
          </> : <>
            <button className="btn p s" onClick={() => acoes.aprovar(t.id)}><Icon name="check" size={13} />Aprovar</button>
            <button className="btn s" onClick={() => acoes.desfazer(t.id)}><Icon name="undo" size={13} />Desfazer tudo</button>
          </>}
          {acoes.abrir && <button className="btn s ghost" onClick={() => acoes.abrir!(t.id)}>{pergunta ? bt.ver : 'Ver no quadro'}</button>}
        </div></Trava>
      )}
    </>
  );
}

export function ArvoreDecisao({ t, n, acoes }: { t: Trabalho; n?: Novelo; acoes: AcoesNovelo }) {
  const ramos = arvoreDecisao(t);
  if (!ramos.length) return <p className="t3 ag-vazio-txt">Nenhuma pergunta aberta neste trabalho. Quando o novelo travar numa decisão, os caminhos aparecem aqui.</p>;
  const em = t.pergunta?.em, fazer = (id: string) => (id === 'sim' ? acoes.responder(t.id, true, em) : id === 'nao' ? acoes.responder(t.id, false, em) : (acoes.responder(t.id, false, em), acoes.desfazer(t.id)));
  return (
    <section className="ag-dtree" aria-label="Caminhos da decisão">
      <div className="ag-dtree-raiz" style={{ '--cor': corDe(n) } as CSSProperties}><Mini n={n} tam={22} /><span><small className="t3">{n?.nome ?? 'Novelo'} quer saber</small><b>{t.pergunta!.texto}</b></span></div>
      <svg className="ag-dtree-fios" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true">
        {ramos.map((_, i) => <path key={i} d={`M150 0 C150 22, ${50 + i * 100} 18, ${50 + i * 100} 40`} />)}
      </svg>
      <div className="ag-dtree-ramos">
        {ramos.map((r) => (
          <article key={r.id} className={`ag-dtree-ramo${r.arriscado ? ' risco' : ''}${r.escolhaDoNovelo ? ' escolha' : ''}`}>
            <header><b>{r.titulo}</b>{r.escolhaDoNovelo && <span className="ag-tag">o novelo prefere</span>}{r.arriscado && <span className="ag-tag quente">arriscado</span>}</header>
            <ul>{r.consequencias.map((c, i) => <li key={i}>{c}</li>)}</ul>
            <button className={`btn s${r.escolhaDoNovelo ? ' p' : ''}`} onClick={() => fazer(r.id)}>Escolher</button>
          </article>
        ))}
      </div>
    </section>
  );
}

export function EsperandoVoce({ trabalhos, novelos, horas = 8 }: { trabalhos: Trabalho[]; novelos: Novelo[]; horas?: number }) {
  const vivo = trabalhos.some((t) => t.status === 'esperando');
  const agora = useAgora(vivo, 1000);
  const ini = agora - horas * 3600_000;
  const es = useMemo(() => esperas(trabalhos, agora).filter((e) => e.fim >= ini), [trabalhos, agora, ini]);
  const porNovelo = novelos.map((n) => ({ n, es: es.filter((e) => e.novelo === n.id), ts: trabalhos.filter((t) => t.novelo === n.id && (t.fim ?? agora) >= ini) })).filter((x) => x.ts.length);
  const total = es.reduce((s, e) => s + (e.fim - Math.max(e.ini, ini)), 0);
  const x = (t: number) => `${Math.max(0, Math.min(100, ((t - ini) / (agora - ini)) * 100))}%`;
  const largura = (a: number, b: number) => `${Math.max(0.4, ((Math.min(b, agora) - Math.max(a, ini)) / (agora - ini)) * 100)}%`;
  return (
    <section className="ag-bloq" aria-label="Quanto os novelos esperaram por você">
      <header className="ag-sec-cab"><span className="ag-rot">Esperando você</span><b>{duracao(total)} parados por você nas últimas {horas} h</b></header>
      {!porNovelo.length && <p className="t3 ag-vazio-txt">Nenhum trabalho nas últimas {horas} horas.</p>}
      <div className="ag-bloq-faixas">
        {porNovelo.map(({ n, es: e2, ts }) => (
          <div key={n.id} className="ag-bloq-faixa">
            <span className="ag-bloq-nome"><Mini n={n} tam={18} /><span className="ell">{n.nome}</span></span>
            <div className="ag-bloq-trilho">
              {ts.map((t) => <i key={t.id} className="ag-bloq-trab" style={{ left: x(t.inicio), width: largura(t.inicio, t.fim ?? agora), background: corDe(n) }} title={t.pedido} />)}
              {e2.map((e, i) => <i key={i} className={`ag-bloq-espera${e.aberta ? ' aberta' : ''}`} style={{ left: x(e.ini), width: largura(e.ini, e.fim) }} title={`${e.texto} · ${duracao(e.fim - e.ini)}`} />)}
            </div>
          </div>
        ))}
      </div>
      {porNovelo.length > 0 && <div className="ag-eixo"><span>{hora(ini)}</span><span>{hora(ini + (agora - ini) / 2)}</span><span>agora</span></div>}
    </section>
  );
}
