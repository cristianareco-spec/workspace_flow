/**
 * Frota (0.41): vários agentes ao mesmo tempo, cada um na sua cópia do projeto. Dois jeitos de ver e de fazer
 * as mesmas coisas: o quadro, em quatro colunas, e o Workspace, em que tudo aparece ligado por fios ao vivo.
 * A pessoa descreve a tarefa, acompanha, responde às permissões e junta o que aprovar.
 * O trabalho acontece em electron/frota.cjs; aqui só se mostra e se decide.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { PageHeader, Shell } from '../components/Shell';
import { Icon } from '../components/ui';
import type { IconName } from '../components/icons';
import { Titulo, type TomTitulo } from '../components/Titulo';
import { Carregando, Estado } from '../components/MarcaMotion';
import { CarregandoTrama } from '../components/plano';
import { useQuieto } from '../components/useQuieto';
import { LINK_DOWNLOAD } from '../components/Compartilhar';
import { contar, porColuna, type ColunaId } from '../data/frota';
import { useFrotaIA } from '../data/frotaIA';
import { escreverOlhar, lerOlhar, type Olhar } from '../data/frotaPorDentro';
import { frotaReal, useAgora, useFrota, useModoFrota, useProjetosFrota, verFrota } from '../data/frotaStore';
import { comPlano, temAcesso } from '../data/planos';
import { deveAbrirPreparo } from '../data/preparo';
import { abrirPreparo, lerMarca, preparoReal } from '../data/preparoStore';
import { useBoasvindas } from './boasvindasLoja';
import { CartaoTarefa } from '../components/frota/CartaoTarefa';
import { NovaTarefa } from '../components/frota/NovaTarefa';
import { PainelTarefa } from '../components/frota/PainelTarefa';
import { CartaoProposta } from '../components/frota/Proposta';
import { useCoberto } from '../components/frota/useCoberto';
import { propostaVirou, type Rascunho } from '../components/frota/acoes';
import '../styles/frota.css';

/** A cor de cada coluna diz de quem é a vez: âmbar é a pessoa, verde já entrou no projeto. */
const MARCA_COLUNA: Record<ColunaId, { tom: TomTitulo; icone: IconName }> = { construindo: { tom: 'ia', icone: 'pen' }, validando: { tom: 'codigo', icone: 'check' }, revisao: { tom: 'atencao', icone: 'user' }, pronto: { tom: 'ok', icone: 'ok' } };

const Workspace = lazy(() => import('../components/frota/Workspace').then((m) => ({ default: m.Workspace })));
const SPRING = { type: 'spring', stiffness: 380, damping: 36 } as const;

export default function Frota() {
  const { lista, lida } = useFrota();
  const agora = useAgora();
  const reduce = useQuieto(), [quadro, setQuadro] = useState<HTMLElement | null>(null), cob = useCoberto(quadro); // as colunas ficam ao lado da conversa com a IA, e não embaixo dela
  const [params, setParams] = useSearchParams();
  const projeto = params.get('projeto') ?? '', pediram = !!projeto || params.has('nova'), navigate = useNavigate();
  const [nova, setNova] = useState<Rascunho | null>(pediram && frotaReal && temAcesso('dev') ? { root: projeto, pedido: '' } : null);
  const modo = useModoFrota((s) => s.modo), projetos = useProjetosFrota();
  const propostas = useFrotaIA((s) => s.propostas), { limpar } = useFrotaIA.getState();
  const aberta = lista.find((t) => t.id === params.get('tarefa'));
  const abrir = useCallback((id: string | null, arquivo?: string) => setParams(id ? { tarefa: id, ...(arquivo ? { arquivo } : {}) } : {}, { replace: true }), [setParams]);
  // no Workspace, por dentro de uma tarefa ou de um projeto (o botão voltar do sistema também volta). `olhar`: o que se vê do projeto
  const irPara = useCallback((dentro: string, olhar: Olhar = {}, troca = false) => setParams(dentro ? { dentro, ...escreverOlhar(olhar) } : {}, { replace: troca }), [setParams]), olhar = useMemo(() => lerOlhar(params), [params]);
  const esquecer = useCallback(() => setParams((p) => { p.delete('tarefa'); p.delete('arquivo'); return p; }, { replace: true }), [setParams]);
  const criar = useCallback((r?: Rascunho) => comPlano('dev', () => setNova(r ?? { root: '', pedido: '' })), []);
  // "Agente solto", Jeitos de trabalhar e outros atalhos chegam pelo endereço, com a tela já aberta ou não
  useEffect(() => { if (pediram && frotaReal && temAcesso('dev')) setNova({ root: projeto, pedido: '' }); }, [projeto, pediram]);
  // um aviso do sino abre o projeto por dentro, e isso só existe no Workspace
  const pedeModo = params.get('modo'); useEffect(() => { if (!pedeModo) return; if (pedeModo === 'workspace') verFrota('workspace'); setParams((p) => { p.delete('modo'); return p; }, { replace: true }); }, [pedeModo, setParams]);
  // primeira vez aqui, sem nenhuma tarefa: a tela que prepara os agentes vem antes
  useEffect(() => { if (!pediram && !useBoasvindas.getState().aberto && deveAbrirPreparo(lerMarca(), { real: preparoReal && frotaReal, lida, tarefas: lista.length })) abrirPreparo(); }, [lida]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (lida && frotaReal) limpar(lista.map((t) => t.id)); }, [lista, lida, limpar]);
  const teia = modo === 'workspace' && lida;
  const c = contar(lista, agora);
  const variosProjetos = new Set(lista.map((t) => t.raiz)).size > 1;
  const resumo = [
    c.precisam && { n: c.precisam, t: c.precisam === 1 ? 'precisa de você' : 'precisam de você', k: 'atencao' },
    c.revisar && { n: c.revisar, t: 'para revisar', k: 'vivo' },
    c.trabalhando && { n: c.trabalhando, t: 'trabalhando', k: 'neutro' },
    c.prontas && { n: c.prontas, t: 'no projeto', k: 'ok' },
  ].filter(Boolean) as { n: number; t: string; k: string }[];

  return (
    <Shell>
      <PageHeader title="Frota" icon="terminal" actions={<>
        <div className="seg" role="tablist" aria-label="Jeito de ver">{([['quadro', 'Quadro', 'grid'], ['workspace', 'Workspace', 'rede']] as const).map(([m, n, i]) => <button key={m} role="tab" aria-selected={modo === m} className={modo === m ? 'on' : ''} onClick={() => verFrota(m)}><Icon name={i} size={13} />{n}</button>)}</div>
        <button className="btn" onClick={() => abrirPreparo('comecar')}><Icon name="folder" size={14} />Novo projeto</button>
        <button className="btn p" disabled={!frotaReal} onClick={() => criar()}><Icon name="plus" size={14} />Nova tarefa</button>
      </>} />
      <div className={`fr-pg${teia ? ' teia' : ''}`}>
        <div className="fr-topo">
          {!teia && <p>Cada tarefa vai para um agente, que trabalha numa cópia do seu projeto. Nada entra no projeto sem a sua aprovação.</p>}
          {resumo.length > 0 && <ul className="fr-resumo" aria-label="Resumo da frota">{resumo.map((r) => <li key={r.t} className={`k-${r.k}`}><i /><b>{r.n}</b> {r.t}</li>)}</ul>}
        </div>
        {!frotaReal && <div className="fr-exemplo" role="note">
          <span className="tag">Exemplo</span>
          <span><span className="fr-ex-mais">Tarefas de demonstração. </span>Os agentes rodam no app para computador.</span>
          {LINK_DOWNLOAD && <a className="btn sm" href={LINK_DOWNLOAD} target="_blank" rel="noreferrer"><Icon name="download" size={13} />Baixar o app</a>}
        </div>}
        {!lida ? <Carregando texto="Abrindo a frota" /> : teia ? (
          <Suspense fallback={<div className="fr-vazio"><CarregandoTrama /></div>}><Workspace lista={lista} agora={agora} aberta={aberta?.id ?? ''} arquivo={params.get('arquivo') ?? ''} dentro={params.get('dentro') ?? ''} olhar={olhar} irPara={irPara} esquecer={esquecer} nova={criar} /></Suspense>
        ) : lista.length === 0 && propostas.length === 0 ? (
          <div className="fr-vazio"><Estado tipo="vazio" titulo={projetos.length === 1 ? `${projetos[0][1]} está pronto.` : projetos.length ? `${projetos.length} projetos prontos.` : 'Nenhuma tarefa ainda.'} texto="Descreva o que você quer no projeto. Dá para ter vários agentes trabalhando ao mesmo tempo, sem um atrapalhar o outro." acao={<div className="fr-botoes">{projetos.length > 0 && <button className="btn" onClick={() => verFrota('workspace')}><Icon name="share" size={14} />Ver no Workspace</button>}{!projetos.length && <button className="btn" onClick={() => abrirPreparo('comecar')}><Icon name="folder" size={14} />Trazer um projeto</button>}<button className="btn" onClick={() => navigate('/ajuda#jeito-primeira-tarefa')}><Icon name="route" size={14} />Como começar</button><button className="btn p" onClick={() => criar()}><Icon name="plus" size={14} />Criar a primeira tarefa</button></div>} /></div>
        ) : (<>
          {propostas.length > 0 && <section className="fr-propostas" aria-label={`Propostas da IA: ${propostas.length}`}>{propostas.map((p) => <CartaoProposta key={p.id} p={p} onAjustar={criar} />)}</section>}
          <LayoutGroup id="frota">
            <div className="fr-quadro" ref={setQuadro} style={cob.esq || cob.dir ? { paddingLeft: cob.esq && cob.esq + 12, paddingRight: cob.dir && cob.dir + 12 } : undefined}>
              {porColuna(lista, agora).map((col) => (
                <section key={col.id} className={`fr-col c-${col.id}`} aria-label={`${col.nome}: ${col.tarefas.length}`}>
                  <header><Titulo n={2} {...MARCA_COLUNA[col.id]} dica={col.dica} lado={<span className="fr-n">{col.tarefas.length}</span>}>{col.nome}</Titulo></header>
                  <div className="fr-lista">
                    <AnimatePresence initial={false} mode="popLayout">
                      {col.tarefas.map((t) => (
                        <motion.div key={t.id} layout={!reduce} layoutId={reduce ? undefined : t.id} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING}>
                          <CartaoTarefa t={t} agora={agora} projeto={variosProjetos} ligado={aberta?.id === t.id} onAbrir={() => abrir(t.id)} />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                    {col.tarefas.length === 0 && <p className="fr-nada">{col.vazio}</p>}
                  </div>
                </section>
              ))}
            </div>
          </LayoutGroup>
        </>)}
      </div>
      <AnimatePresence>{aberta && !teia && <PainelTarefa key={aberta.id} t={aberta} agora={agora} arquivo={params.get('arquivo') ?? ''} onFechar={() => abrir(null)} />}</AnimatePresence>
      <AnimatePresence>{nova && <NovaTarefa key="nova" inicial={nova} onFechar={() => { setNova(null); if (pediram) setParams({}, { replace: true }); }} onCriada={(id) => { if (nova.proposta) propostaVirou(nova.proposta, id); setNova(null); abrir(id); }} />}</AnimatePresence>
    </Shell>
  );
}
