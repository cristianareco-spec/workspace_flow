/**
 * Novelos (0.35): contratar, personalizar e acompanhar os bots de IA do trama.
 * Cada novelo tem ofício, avatar, motor (a assinatura logada no computador ou a chave do app),
 * alcance (onde pode trabalhar), permissões e orçamento. O trabalho em si acontece no card do quadro.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { PageHeader, Shell } from '../components/Shell';
import { Rotulo, Titulo } from '../components/Titulo';
import { Icon } from '../components/ui';
import { NoveloAvatar } from '../components/NoveloAvatar';
import { FaixaMotores, MOTOR_TXT, MotorLogo } from '../components/NoveloUI';
import { CriarNovelo } from '../components/CriarNovelo';
import { notify } from '../components/Notice';
import { useTrama } from '../data/store';
import { ficha, guiaDe, MARCA_BOT, oficio, OFICIOS, resumir, TODO_TRAMA, type Novelo, type OficioId } from '../data/novelos';
import { aprovar, avisoDesfazer, desfazerTrabalho, responder } from '../ai/novelos';
import { PilhaAprovacoes, pendentes } from '../components/agentes/Aprovacoes';
import { enderecoDoNo, irAoTrabalho, porMutirao } from '../components/tear/lugar';
import { podeReceber } from '../data/mutirao';
import { perguntar } from '../data/pergunta';
import { familia, raizDe } from '../data/painelNovelos';
import '../styles/agentes-painel.css';
import { fazerRonda } from '../ai/plantao';
import { NOME_ACHADO } from '../data/plantao';
import { nomeDoModelo } from '../data/modelosIA';
import type { TramaNode } from '../data/types';

/** No lugar do id de um novelo: a turma inteira, num card de mutirão. */
const TURMA = 'turma';
const uid = () => 'nv-' + Math.random().toString(36).slice(2, 9);
const STATUS: Record<string, string> = { rodando: 'Trabalhando', esperando: 'Esperando você', revisao: 'Para revisar', aprovado: 'Aprovado', desfeito: 'Desfeito', concluido: 'Concluído', falhou: 'Não deu certo', parado: 'Parado' };

/** Põe o card do novelo num espaço, à direita do que já existe, e abre o espaço. */
export function porNoQuadro(espaco: string, novelo: string): string {
  const st = useTrama.getState();
  const b = st.boards[espaco] ?? { nodes: [], edges: [] };
  const ja = b.nodes.find((n) => n.type === 'novelo' && (n.data as { novelo?: string }).novelo === novelo);
  if (ja) return ja.id;
  const soltos = b.nodes.filter((n) => !n.parentId);
  const x = soltos.length ? Math.max(...soltos.map((n) => n.position.x + (Number(n.width) || 300))) + 80 : 0;
  const y = soltos.length ? Math.min(...soltos.map((n) => n.position.y)) : 0;
  const id = 'n-' + Math.random().toString(36).slice(2, 8);
  const node = { id, type: 'novelo', position: { x, y }, width: 360, height: 460, data: { novelo } } as unknown as TramaNode;
  st.replaceBoard(espaco, { nodes: [...b.nodes, node], edges: b.edges });
  return id;
}

export default function Novelos() {
  const novelos = useTrama((s) => s.novelos);
  const trabalhos = useTrama((s) => s.trabalhos);
  const spaces = useTrama((s) => s.spaces);
  const salvar = useTrama((s) => s.salvarNovelo);
  const demitir = useTrama((s) => s.demitirNovelo);
  const [edit, setEdit] = useState<Novelo | { modelo?: OficioId; id: string } | null>(null);
  const [levar, setLevar] = useState<string | null>(null);
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  // as rondas do plantão têm lugar próprio, no cartão do Plantonista
  const recentes = useMemo(() => {
    // O mutirão aparece uma vez, com o que a turma toda fez; as tarefas dele ficam no card.
    const tarefas = new Set(trabalhos.filter((t) => t.mutirao).flatMap((t) => familia(trabalhos, t.id).slice(1).map((x) => x.id)));
    return trabalhos.filter((t) => !t.plantao && !tarefas.has(t.id)).slice(0, 12);
  }, [trabalhos]);
  const temTurma = novelos.some(podeReceber);

  const novo = (modelo?: OficioId) => setEdit({ id: uid(), modelo });
  const vazia = novelos.length === 0 && recentes.length === 0;
  const galeria = (
        <div className="nv-oficios">
          <motion.article className="nv-oficio nv-zero" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <NoveloAvatar a={oficio('proprio')!.avatar} tam={88} humor="feliz" titulo={`${MARCA_BOT.Um} do zero`} />
            <b>Do zero</b>
            <p>Escolha a aparência, a função e cada poder. O guia mostra o que ele pode fazer no seu workspace.</p>
            <button className="btn p s" onClick={() => novo()}>Criar do zero</button>
          </motion.article>
          {OFICIOS.filter((o) => o.id !== 'proprio' && o.pronto).map((o, i) => (
            <motion.article key={o.id} className={`nv-oficio${o.pronto ? '' : ' breve'}`} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 * i }}>
              <NoveloAvatar a={o.avatar} tam={88} humor={o.pronto ? 'parado' : 'esperando'} titulo={`${MARCA_BOT.Um} ${o.nome}`} />
              <b>{MARCA_BOT.Um} {o.nome}</b>
              <p>{o.faz}</p>
              {o.pronto ? <button className="btn s" onClick={() => novo(o.id)} aria-label={`Usar o modelo ${o.nome}`}>Usar modelo</button> : <span className="tag mono">EM BREVE</span>}
            </motion.article>
          ))}
        </div>
  );

  return (
    <Shell>
      <PageHeader title={MARCA_BOT.Uns} icon="spark" actions={<>
        {temTurma && <button className="btn" onClick={() => setLevar(TURMA)} title="Vários novelos no mesmo pedido, com um plano que você aprova antes"><Icon name="users" size={14} />Chamar a turma</button>}
        <button className="btn p" onClick={() => novo()}><Icon name="plus" size={14} />Criar {MARCA_BOT.um}</button>
      </>} />
      <div className="nv-pg">
        <p className="nv-intro">Bichinhos de IA que você cria do zero e que trabalham no trama com a sua assinatura do Claude, do Codex ou do Gemini. Tudo o que um {MARCA_BOT.um} muda aparece tracejado no quadro, e você aprova ou desfaz o trabalho inteiro.</p>
        <FaixaMotores />

        {/* Só o que é de verdade: pedidos que esperam você. O acompanhamento de cada trabalho fica no card do novelo, no quadro. */}
        {pendentes(trabalhos).length > 0 && <section className="nv-sec-pend">
          <PilhaAprovacoes trabalhos={trabalhos} novelos={novelos} acoes={{
            responder: (id, sim, em) => responder(id, sim, false, em),
            aprovar: (id) => { aprovar(id); notify('Trabalho aprovado.'); },
            desfazer: (id) => { const x = desfazerTrabalho(id); notify(avisoDesfazer(x)); },
            abrir: (id) => { const raiz = raizDe(trabalhos, id); if (raiz) navigate(irAoTrabalho(raiz)); },
          }} />
        </section>}

        {vazia ? <>
          {/* Equipe vazia: os três passos numa faixa e os modelos na largura toda (sem coluna sobrando). */}
          <ol className="nv-comece" aria-label="Como funciona">
            <li><i>1</i><span><b>Crie um {MARCA_BOT.um}</b><small>Do zero ou a partir de um modelo.</small></span></li>
            <li><i>2</i><span><b>Chame num espaço</b><small>Ele vira um card no quadro, onde você faz o pedido.</small></span></li>
            <li><i>3</i><span><b>Acompanhe no card</b><small>O que ele muda aparece tracejado. Você aprova ou desfaz.</small></span></li>
          </ol>
          <Titulo n={2} tom="ia" icone="plus">Comece por um {MARCA_BOT.um}</Titulo>
          {galeria}
        </> : <div className="nv-cols">
        <div className="nv-principal">
        {novelos.length > 0 && <>
          <Titulo n={2} tom="voce" icone="users">Sua equipe</Titulo>
          <div className="nv-equipe">
            {novelos.map((n) => {
              const f = ficha(trabalhos, n.id);
              const o = oficio(n.oficio)!;
              const ativo = trabalhos.find((t) => t.novelo === n.id && (t.status === 'rodando' || t.status === 'esperando'));
              return (
                <article key={n.id} className="nv-membro">
                  <NoveloAvatar a={n.avatar} tam={76} humor={ativo ? 'trabalhando' : 'parado'} titulo={n.nome} />
                  <div className="nv-membro-txt">
                    <b>{n.nome}</b>
                    <span className="t3">{n.funcao ? n.funcao : o.nome} · {guiaDe(n).nomeNivel} · {n.espacos.includes(TODO_TRAMA) || (n.oficio === 'plantonista' && !n.espacos.length) ? (n.oficio === 'plantonista' ? 'vigia todo o trama' : 'todo o trama') : n.espacos.length ? `${n.espacos.length} ${n.oficio === 'plantonista' ? 'espaços vigiados' : 'espaços liberados'}` : 'onde for chamado'}</span>
                    <span className="nv-motor-mini"><MotorLogo a={n.motor === 'auto' ? 'claude' : n.motor} size={13} />{MOTOR_TXT[n.motor]} · <i className="nv-modelo-nome">{nomeDoModelo(n.modelo)}</i></span>
                    {n.oficio !== 'fiscal' && ((n.equipe?.length ?? 0) > 0 || n.revisor) && <span className="nv-membro-eq t3">
                      {(n.equipe ?? []).map((id) => novelos.find((x) => x.id === id)).filter(Boolean).map((x) => <NoveloAvatar key={x!.id} a={x!.avatar} tam={20} quieto titulo={x!.nome} />)}
                      {(n.equipe?.length ?? 0) > 0 && <span>equipe de {n.equipe!.length}</span>}
                      {n.revisor && novelos.find((x) => x.id === n.revisor) && <span>· revisor: {novelos.find((x) => x.id === n.revisor)!.nome}</span>}
                    </span>}
                    {ativo && <span className="nv-ativo"><i />{STATUS[ativo.status]}</span>}
                    {n.oficio === 'plantonista' && (() => {
                      const r = trabalhos.filter((t) => t.novelo === n.id && t.plantao).sort((a, b) => b.inicio - a.inicio)[0];
                      if (!r) return <span className="nv-plantao t3">Primeira ronda em instantes. Depois, a cada 30 minutos com o trama aberto.</span>;
                      return (
                        <div className="nv-plantao" aria-label={`Última ronda de ${n.nome}`}>
                          <span className="nv-plantao-hd"><b>Última ronda</b><span className="t3">{new Date(r.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · {r.passos[0]?.texto}</span></span>
                          {(r.plantao ?? []).slice(0, 5).map((x) => (
                            <button key={x.card} className={`nv-achado a-${x.tipo}`} onClick={() => navigate(`/espacos/${x.espaco}`)} title={`Abrir ${x.espacoNome}`}>
                              <i>{NOME_ACHADO[x.tipo]}</i><b>{x.titulo}</b><span className="t3">{x.pipe} › {x.fase} · {x.detalhe}</span>
                            </button>
                          ))}
                          {(r.plantao?.length ?? 0) > 5 && <span className="t3" style={{ fontSize: 11.5 }}>e mais {r.plantao!.length - 5}</span>}
                        </div>
                      );
                    })()}
                  </div>
                  {/* Números na largura toda do card (na coluna do texto eles vazavam). */}
                  <dl className="nv-ficha">
                    <div><Rotulo como="dt" icone="list">Trabalhos</Rotulo><dd>{f.trabalhos}</dd></div>
                    <div><Rotulo como="dt" icone="ok">Aprovados</Rotulo><dd>{f.taxa == null ? '–' : `${f.taxa}%`}</dd></div>
                    <div><Rotulo como="dt" icone="pen">Mudanças</Rotulo><dd>{f.mudancas}</dd></div>
                    <div><Rotulo como="dt" icone="coin">Tokens</Rotulo><dd>{f.tokens ? `${Math.round(f.tokens / 1000)} mil` : '–'}</dd></div>
                  </dl>
                  {(f.passou + f.recebeu + f.conferiu + f.pareceres.ok + f.pareceres.ajustar) > 0 && <dl className="nv-ficha nv-ficha2">
                    {n.oficio === 'fiscal' ? <div><Rotulo como="dt" icone="search">Conferiu</Rotulo><dd>{f.conferiu}</dd></div> : <>
                      <div><Rotulo como="dt" icone="send">Passou</Rotulo><dd>{f.passou}</dd></div>
                      <div><Rotulo como="dt" icone="download">Recebeu</Rotulo><dd>{f.recebeu}</dd></div>
                      <div><Rotulo como="dt" icone="check">Fiscal ok</Rotulo><dd>{f.pareceres.ok}</dd></div>
                      <div><Rotulo como="dt" icone="reload">Ajustes</Rotulo><dd>{f.pareceres.ajustar}</dd></div></>}
                  </dl>}
                  <div className="nv-membro-acoes">
                    {n.oficio === 'plantonista'
                      ? <button className="btn p s" onClick={() => { const t = fazerRonda(n.id); if (t) notify(`Ronda feita: ${t.passos[0]?.texto ?? ''}`); }}><Icon name="reload" size={13} />Fazer ronda agora</button>
                      : <button className="btn p s" onClick={() => setLevar(n.id)}><Icon name="plus" size={13} />Chamar num espaço</button>}
                    <button className="btn s" onClick={() => setEdit(n)}><Icon name="palette" size={13} />Personalizar</button>
                    <button className="btn s ghost" onClick={() => { void perguntar({ titulo: `Dispensar ${n.nome}?`, detalhe: 'O histórico dos trabalhos fica guardado.', botao: 'Dispensar', icone: 'user' }).then((sim) => { if (sim) demitir(n.id); }); }}>Dispensar</button>
                  </div>
                </article>
              );
            })}
          </div>
        </>}

        {recentes.length > 0 && <>
          <Titulo n={2} icone="history">Últimos trabalhos</Titulo>
          <div className="card nv-trabs">
            {recentes.map((t) => {
              const n = novelos.find((x) => x.id === t.novelo);
              const fez = t.mutirao ? familia(trabalhos, t.id).map((x) => resumir(x.reg)) : [resumir(t.reg)], soma = (k: 'criados' | 'mudados' | 'apagados') => fez.reduce((s, x) => s + x[k], 0);
              const r = { criados: soma('criados'), mudados: soma('mudados'), apagados: soma('apagados') };
              const sp = spaces.find((s) => s.id === t.espaco), outros = (t.mutirao?.participantes ?? []).filter((x) => x !== t.novelo).length;
              const podeDesfazer = !t.pai && !t.fiscal && (t.status === 'revisao' || t.status === 'aprovado') && r.criados + r.mudados + r.apagados > 0;
              return (
                <div key={t.id} className="nv-trab">
                  {n ? <NoveloAvatar a={n.avatar} tam={30} /> : <span style={{ width: 30 }} />}
                  <span className="nv-trab-txt"><b className="ell">{t.pedido}</b><small className="t3">{n?.nome ?? 'Dispensado'}{outros ? ` e mais ${outros}` : ''} · {sp?.name ?? 'espaço removido'} · {r.criados} criados, {r.mudados} mudados, {r.apagados} apagados</small></span>
                  <span className={`nv-st st-${t.status}`}>{STATUS[t.status]}</span>
                  {sp && <button className="btn s ghost" onClick={() => navigate(irAoTrabalho(raizDe(trabalhos, t.id) ?? t))}>Abrir</button>}
                  {podeDesfazer && <button className="btn s" onClick={() => { const x = desfazerTrabalho(t.id); notify(avisoDesfazer(x)); }}><Icon name="undo" size={13} />Desfazer</button>}
                </div>
              );
            })}
          </div>
        </>}
        </div>
        <aside className="nv-lado">
        <Titulo n={2} tom="ia" icone="plus">Criar</Titulo>
        {galeria}
        </aside>
        </div>}
      </div>

      {/* no body: a janela escurece também o menu lateral (dentro da tela, o fundo parava no conteúdo) */}
      {createPortal(<AnimatePresence>
        {edit && <CriarNovelo key={edit.id} inicial={edit} onClose={() => setEdit(null)} onSave={(n) => { const novoMesmo = !novelos.some((x) => x.id === n.id); salvar(n); setEdit(null); notify(novoMesmo ? `${n.nome} nasceu e está na equipe.` : `${n.nome} foi atualizado.`); }} />}
        {levar && (
          <motion.div className="nv-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setLevar(null)}>
            <motion.div className="nv-jan pequena" role="dialog" aria-modal="true" aria-label="Escolher o espaço" initial={{ scale: 0.96 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') setLevar(null); }}>
              <Titulo icone="grid">{levar === TURMA ? 'Onde a turma vai trabalhar?' : 'Em qual espaço?'}</Titulo>
              <div className="nv-lista-esp">
                {spaces.filter((s) => !(s as { arquivado?: boolean }).arquivado).map((s) => <button key={s.id} className="nv-esp" onClick={() => { const ir = levar === TURMA ? porMutirao(s.id) : enderecoDoNo(s.id, porNoQuadro(s.id, levar)); setLevar(null); navigate(ir); }}>{s.name}</button>)}
                {!spaces.length && <p className="t3">Crie um espaço primeiro.</p>}
              </div>
              <div className="nv-jan-pe"><button className="btn s" onClick={() => setLevar(null)}>Cancelar</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </Shell>
  );
}
