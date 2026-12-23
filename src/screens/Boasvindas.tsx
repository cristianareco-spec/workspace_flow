/**
 * Boas-vindas (primeira abertura): uma pergunta (organizar o trabalho ou criar software com agentes) e o caminho dela.
 * Organizar segue por 4 passos (seu espaço, conectar ferramentas, convidar pessoas, primeiro Novelo); criar software abre
 * a preparação dos agentes (Preparo.tsx). O que faltar fica na lista "Primeiros passos", para pular e retomar depois.
 * Autossuficiente: <Boasvindas /> decide sozinho se aparece (depois do login, na primeira vez ou sem espaços).
 * Reabrir: abrirBoasvindas() de ./boasvindasLoja (botão "Primeiros passos" na Ajuda). Regras em src/data/boasvindas.ts.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Icon } from '../components/ui';
import { useTrama } from '../data/store';
import { desktop } from '../platform';
import { AgenteIcone, COR_AGENTE, NOME_ICONE, type IconeAgenteId } from '../components/AgenteIcone';
import { FerramentaIcone } from '../components/FerramentaIcone';
import { LigarFerramenta } from '../components/LigarFerramenta';
import { Tear, type FioTear } from '../components/Tear';
import { Titulo } from '../components/Titulo';
import { NoveloAvatarSvg } from '../components/NoveloAvatar';
import { LogoDev } from '../components/LogoDev';
import { TramaLogo } from '../components/TramaLogo';
import { marcaPadrao } from '../config';
import { CriarNovelo } from '../components/CriarNovelo';
import { notify } from '../components/Notice';
import { VeuPlano } from '../components/plano';
import { comEspaco } from '../data/travas';
import { ferramenta, ferramentasPara, type FerramentaId } from '../data/ferramentas';
import { ligacaoReal, useConferirFerramentas, useFerramentas } from '../data/ferramentasStore';
import { abrirPreparo } from '../data/preparoStore';
import { OFICIOS, type OficioId } from '../data/novelos';
import { PASSOS_BV, concluir, deveAbrir, escolherCaminho, esconderLista, mostraLista, perguntaCaminho, progresso, pular, pularTudo, retomar, sincronizar, type CaminhoBV, type EstadoBV, type PassoBV } from '../data/boasvindas';
import { abrirBoasvindas, gravar, useBoasvindas } from './boasvindasLoja';
import { useQuieto } from '../components/useQuieto';
import { ListaFerramentas, Parede } from './Integrar';

const uid = () => 'nv-' + Math.random().toString(36).slice(2, 10);

function PassoEspaco({ feito }: { feito: () => void }) {
  const espacos = useTrama((s) => s.spaces.filter((x) => !x.arquivado).length);
  const criar = useTrama((s) => s.createSpace);
  const [nome, setNome] = useState('');
  const salvar = () => { const n = nome.trim(); if (!n) return; comEspaco(espacos, () => { criar(n); notify(`Espaço "${n}" criado.`); feito(); }); };
  return (
    <div className="bv-corpo">
      <Titulo n={2} grande tom="voce" icone="grid"><span id="bv-titulo">Como se chama o seu espaço?</span></Titulo>
      <p className="bv-lead">Um espaço é o quadro de um projeto, cliente ou time. Dá para criar outros depois.</p>
      <label className="bv-campo">
        <span>Nome do espaço</span>
        <input className="field" autoFocus value={nome} maxLength={60} placeholder="Ex.: Loja da Ana, Implantação Acme" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') salvar(); }} />
      </label>
      <div className="bv-linha">
        <button type="button" className="btn p" disabled={!nome.trim()} onClick={salvar}><Icon name="plus" size={14} />Criar espaço</button>
        {espacos > 0 && <button type="button" className="btn" onClick={feito}>Já tenho {espacos === 1 ? 'um espaço' : `${espacos} espaços`}</button>}
      </div>
    </div>
  );
}

/**
 * A mesma tela de Integrações: o tear à esquerda e a lista à direita. Aqui só entra o que serve para o dia a dia; o que é
 * de desenvolvimento fica na preparação do tramapify. dev. Os quatro passos viram uma linha no alto para o tear caber.
 */
const DO_DIA = ferramentasPara('trabalho');
function TelaFerramentas({ e, mudar, sair }: { e: EstadoBV; mudar: (f: (x: EstadoBV) => EstadoBV) => void; sair: () => void }) {
  const { ligadas, lidas } = useFerramentas(), quieto = useQuieto(), n = DO_DIA.filter((f) => ligadas[f.id]).length;
  const [qual, setQual] = useState<FerramentaId | null>(null), [apontada, setApontada] = useState({ id: '', n: 0 });
  const apontar = useCallback((id: string) => setApontada((a) => ({ id, n: a.n + 1 })), []), ir = (atual: PassoBV) => mudar((x) => ({ ...x, atual }));
  useConferirFerramentas(true);
  useEffect(() => { if (!qual) return; const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); setQual(null); } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); }, [qual]);
  return (
    <>
      <motion.aside className="itg-wall" initial={quieto ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: quieto ? 0 : 0.25 }}>
        <Parede lista={DO_DIA} ligadas={ligadas} lidas={lidas} apontada={apontada} abrir={setQual} />
        <div className="itg-conta" aria-live="polite">
          {!ligacaoReal && <span className="tag">Exemplo</span>}
          <b>{lidas ? `${n} de ${DO_DIA.length} conectadas` : 'Conferindo o que já está conectado'}</b>
          <span>{n ? 'Fio esticado está conectado. Fio solto, ainda não.' : 'Conecte uma e veja o fio dela esticar.'}</span>
        </div>
      </motion.aside>
      <section className="itg-main">
        <header className="pr-hd"><ol className="pr-passos">{PASSOS_BV.map((p) => <li key={p.id} className={p.id === 'ferramentas' ? 'on' : e.concluidos.includes(p.id) ? 'ok' : ''}><button type="button" aria-current={p.id === 'ferramentas' ? 'step' : undefined} onClick={() => ir(p.id)}><i>{p.id !== 'ferramentas' && e.concluidos.includes(p.id) && <Icon name="ok" size={10} />}</i>{p.curto}</button></li>)}</ol></header>
        <div className="pr-corpo">
          <Titulo n={2} grande tom="ia" icone="plug" dica="Antes de conectar, você vê o que o trama pode e o que nunca faz."><span id="bv-titulo">Conecte o que você já usa</span></Titulo>
          {!ligacaoReal && <div className="itg-note"><Icon name="lock" size={15} />Isto é uma demonstração. As conexões funcionam no app para computador.</div>}
          <ListaFerramentas lista={DO_DIA} ligadas={ligadas} abrir={setQual} apontar={apontar} />
        </div>
        <footer className="itg-ft pr-pe">
          <button type="button" className="btn g" onClick={() => mudar(pularTudo)} title="Fecha agora; a lista Primeiros passos fica no canto para continuar depois">Continuar depois</button>
          <span className="grow" />
          <button type="button" className="btn g" onClick={() => ir('espaco')}><Icon name="back" size={13} />Voltar</button>
          <button type="button" className={`btn${n ? ' p' : ''}`} onClick={() => mudar((x) => (n ? concluir : pular)(x, 'ferramentas'))}>{n ? 'Continuar' : 'Pular este passo'}</button>
        </footer>
      </section>
      <AnimatePresence>{qual && <LigarFerramenta key={qual} f={ferramenta(qual)} ligada={!!ligadas[qual]} fechar={() => setQual(null)} sair={sair} />}</AnimatePresence>
    </>
  );
}

/** Um pedaço de tear para cada caminho: o que a pessoa vai juntar ali. */
const AGENTES_BV: IconeAgenteId[] = ['claude', 'codex', 'cursor', 'antigravity'], FERR_BV: FerramentaId[] = ['notion', 'google', 'whatsapp', 'slack'];
function Amostra({ que, n }: { que: CaminhoBV; n: number }) {
  const fios = useMemo<FioTear[]>(() => (que === 'software' ? AGENTES_BV : FERR_BV).map((id, i) => ({
    id, x: 52 + i * 65, y: 30 + (i % 2) * 14, jeito: 'firme', toque: n, nome: que === 'software' ? NOME_ICONE[id as IconeAgenteId] : ferramenta(id as FerramentaId).nome, cor: que === 'software' ? COR_AGENTE[id as IconeAgenteId] : ferramenta(id as FerramentaId).fio,
    icone: que === 'software' ? <AgenteIcone a={id as IconeAgenteId} size={24} mudo /> : <FerramentaIcone f={id as FerramentaId} size={24} mudo />,
  })), [que, n]);
  return <Tear larg={300} alt={166} pente={104} tam={42} fios={fios} faixas={[{ id: 'trama', y: 126, vezes: 4, vao: 9, jeito: 'firme' }]} />;
}
function Caminho({ escolher, depois }: { escolher: (c: CaminhoBV) => void; depois: () => void }) {
  const [toque, setToque] = useState({ trabalho: 0, software: 0 });
  const op: { id: CaminhoBV; nome: string; texto: string }[] = [
    { id: 'trabalho', nome: 'Organizar o trabalho', texto: 'Quadros, tarefas e conversas no mesmo lugar, com as suas ferramentas ligadas.' },
    { id: 'software', nome: 'Criar software com agentes', texto: 'Claude Code, Codex, Cursor e outros, trabalhando juntos no seu projeto.' },
  ];
  return (
    <div className="bv-caminho">
      <Titulo n={2} grande tom="ia" icone="route" dica="O trama faz os dois. Você escolhe por onde começa."><span id="bv-titulo">O que você quer fazer primeiro?</span></Titulo>
      <div className="bv-dois">{op.map((o) => (
        <button key={o.id} type="button" className="ld-zona trama-hover-zone" data-caminho={o.id} onClick={() => escolher(o.id)} onPointerEnter={() => setToque((t) => ({ ...t, [o.id]: t[o.id] + 1 }))}>
          <Amostra que={o.id} n={toque[o.id]} /><b>{o.nome}</b><small>{o.texto}</small>
          {marcaPadrao && <span className="bv-plano">{o.id === 'software' ? <LogoDev altura={19} /> : <TramaLogo height={15} />}</span>}
        </button>
      ))}</div>
      <button type="button" className="btn g" onClick={depois}>Continuar depois</button>
    </div>
  );
}

function PassoPessoas({ feito, ir }: { feito: () => void; ir: (rota: string) => void }) {
  const people = useTrama((s) => s.people);
  const me = useTrama((s) => s.me);
  const add = useTrama((s) => s.addPerson);
  const [nome, setNome] = useState('');
  const lista = Object.entries(people);
  const salvar = () => { const n = nome.trim(); if (!n) return; add(n); setNome(''); notify(`${n} entrou na equipe.`); };
  return (
    <div className="bv-corpo">
      <Titulo n={2} grande tom="voce" icone="users"><span id="bv-titulo">Quem trabalha com você?</span></Titulo>
      <p className="bv-lead">As pessoas daqui aparecem nos espaços, nas tarefas e nas conversas. Por enquanto ninguém recebe convite: o trama só registra a equipe neste computador.</p>
      <ul className="bv-pessoas">
        {lista.slice(0, 8).map(([id, p]) => (
          <li key={id}>
            <span className="bv-av" aria-hidden="true">{p.foto ? <img src={p.foto} alt="" /> : (p.name || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()}</span>
            <span className="bv-p-t"><b className="ell">{p.name}{id === me && <em>você</em>}</b>{(p.cargo || p.role) && <small className="ell">{p.cargo || p.role}</small>}</span>
          </li>
        ))}
        {lista.length > 8 && <li className="bv-mais">e mais {lista.length - 8}</li>}
      </ul>
      <div className="bv-linha">
        <input className="field" value={nome} maxLength={60} placeholder="Nome de quem vai entrar" aria-label="Nome da pessoa" onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') salvar(); }} />
        <button type="button" className="btn" disabled={!nome.trim()} onClick={salvar}><Icon name="plus" size={14} />Adicionar</button>
      </div>
      <div className="bv-linha">
        <button type="button" className="btn p" onClick={feito}><Icon name="ok" size={14} />Continuar</button>
        <button type="button" className="btn g" onClick={() => ir('/pessoas')}>Abrir Pessoas</button>
      </div>
    </div>
  );
}

function PassoNovelo({ feito }: { feito: () => void }) {
  const salvarNovelo = useTrama((s) => s.salvarNovelo);
  const [escolha, setEscolha] = useState<{ modelo: OficioId; id: string } | null>(null);
  const oficios = OFICIOS.filter((o) => o.pronto && o.id !== 'fiscal');
  return (
    <div className="bv-corpo">
      <Titulo n={2} grande tom="ia" icone="spark"><span id="bv-titulo">Contrate seu primeiro Novelo</span></Titulo>
      <p className="bv-lead">Um Novelo é um ajudante de IA com um ofício. Ele só faz o que você liberar, e tudo que mexe aparece para você aprovar.</p>
      <VeuPlano recurso="novelos"><div className="bv-oficios" role="list">
        {oficios.map((o) => (
          <button key={o.id} type="button" role="listitem" className="bv-oficio" onClick={() => setEscolha({ modelo: o.id, id: uid() })}>
            <NoveloAvatarSvg a={o.avatar} tam={44} />
            <b>{o.nome}</b>
            <small>{o.faz}</small>
          </button>
        ))}
      </div></VeuPlano>
      {escolha && <CriarNovelo inicial={escolha} onClose={() => setEscolha(null)} onSave={(n) => { salvarNovelo(n); setEscolha(null); notify(`${n.nome} nasceu e está na equipe.`); feito(); }} />}
    </div>
  );
}

/** Lista "Primeiros passos": fica no canto até tudo estar feito; cada item reabre o passo. */
function Lista({ e }: { e: EstadoBV }) {
  const [aberta, setAberta] = useState(false);
  const mudar = useBoasvindas((s) => s.mudar);
  const pr = progresso(e);
  const R = 9, C = 2 * Math.PI * R;
  return (
    <div className={`bv-lista${aberta ? ' aberta' : ''}`}>
      <button type="button" className="bv-lista-b" title="Primeiros passos" aria-label={`Primeiros passos, ${pr.feitos} de ${pr.total}`} aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r={R} className="trk" /><circle cx="12" cy="12" r={R} className="val" style={{ strokeDasharray: `${(pr.feitos / pr.total) * C} ${C}` }} transform="rotate(-90 12 12)" /></svg>
        <span>Primeiros passos</span><small>{pr.feitos}/{pr.total}</small>
      </button>
      {aberta && (
        <div className="bv-lista-p" role="region" aria-label="Primeiros passos">
          <ol>
            {PASSOS_BV.map((p) => {
              const ok = e.concluidos.includes(p.id);
              return (
                <li key={p.id} className={ok ? 'ok' : ''}>
                  <button type="button" onClick={() => abrirBoasvindas(p.id)} disabled={ok}>
                    <span className="bv-chk">{ok ? <Icon name="ok" size={11} /> : <Icon name={p.icone} size={11} />}</span>
                    <span className="bv-l-t"><b>{p.titulo}</b><small>{ok ? 'Feito' : p.resumo}</small></span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="bv-lista-ft">
            <button type="button" className="btn sm p" onClick={() => abrirBoasvindas()}>Continuar</button>
            <button type="button" className="btn sm g" onClick={() => { mudar(esconderLista); notify('Lista escondida. Ela volta em Ajuda → Primeiros passos.'); }}>Esconder</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Boasvindas() {
  const logado = useTrama((s) => !(s.signedOut || (!!desktop && !s.welcomed && !s.owner)));
  const espacos = useTrama((s) => s.spaces.filter((x) => !x.arquivado).length);
  const pessoas = useTrama((s) => Object.keys(s.people).length);
  const novelos = useTrama((s) => s.novelos.length);
  const { estado, aberto, mudar, fechar } = useBoasvindas();
  const navigate = useNavigate();
  const reduzir = useReducedMotion();
  const decidiu = useRef(false);
  // primeira abertura depois do login: decide uma vez só
  useEffect(() => {
    if (!logado || decidiu.current) return;
    decidiu.current = true;
    if (deveAbrir(estado, { logado, espacos })) { const e = sincronizar(retomar(estado), { espacos, pessoas, novelos }); gravar(e); useBoasvindas.setState({ estado: e, aberto: !e.terminado }); }
  }, [logado]); // eslint-disable-line react-hooks/exhaustive-deps
  // o que a pessoa fez fora do fluxo conta como feito
  const ferramentas = useFerramentas((s) => ligacaoReal && s.lidas && Object.values(s.ligadas).some(Boolean));
  useEffect(() => { if (estado) { const n = sincronizar(estado, { espacos, pessoas, novelos, ferramentas: ferramentas && !aberto }); if (n !== estado) mudar(() => n); } }, [espacos, pessoas, novelos, ferramentas, aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  // Esc: sai do fluxo e deixa a lista
  useEffect(() => {
    if (!aberto) return;
    const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape' && !document.querySelector('.nv-fundo, .itg-pback')) { ev.stopPropagation(); mudar(pularTudo); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [aberto, mudar]);
  if (!logado) return null;
  const e = estado;
  const ir = (rota: string) => { fechar(); navigate(rota); };
  const passo = e?.atual ?? 'espaco';
  const idx = PASSOS_BV.findIndex((p) => p.id === passo);
  const feito = () => mudar((x) => concluir(x, passo)), pergunta = !!e && perguntaCaminho(e), tear = !pergunta && passo === 'ferramentas';
  return (
    <>
      <AnimatePresence>
        {aberto && e && (
          <motion.div className="bv-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduzir ? 0 : 0.2 }}>
            <motion.div className={`bv${pergunta ? ' pergunta' : tear ? ' parede' : ''}`} role="dialog" aria-modal="true" aria-labelledby="bv-titulo"
              initial={reduzir ? false : { opacity: 0, y: 14, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduzir ? { opacity: 0 } : { opacity: 0, y: 8 }} transition={{ duration: reduzir ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}>
              {pergunta ? <Caminho depois={() => mudar(pularTudo)} escolher={(c) => { mudar((x) => escolherCaminho(x, c)); if (c === 'software') abrirPreparo(); }} /> : tear ? <TelaFerramentas e={e} mudar={mudar} sair={fechar} /> : <>
              <aside className="bv-lado">
                <span className="bv-marca">Boas-vindas ao trama</span>
                <ol className="bv-passos">
                  {PASSOS_BV.map((p, i) => {
                    const ok = e.concluidos.includes(p.id), on = p.id === passo;
                    return (
                      <li key={p.id} className={`${ok ? 'ok' : ''}${on ? ' on' : ''}${e.pulados.includes(p.id) ? ' pulou' : ''}`}>
                        <button type="button" onClick={() => mudar((x) => ({ ...x, atual: p.id }))} aria-current={on ? 'step' : undefined}>
                          <span className="bv-n">{ok ? <Icon name="ok" size={12} /> : i + 1}</span>
                          <span className="bv-p"><b>{p.titulo}</b><small>{e.pulados.includes(p.id) && !ok && p.id !== e.atual ? 'Pulado, dá para voltar' : p.resumo}</small></span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                <div className="bv-prog" aria-hidden="true"><i style={{ width: `${progresso(e).pct}%` }} /></div>
              </aside>
              <div className="bv-main">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={passo} className="bv-anim" initial={reduzir ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={reduzir ? { opacity: 0 } : { opacity: 0, x: -12 }} transition={{ duration: reduzir ? 0 : 0.2 }}>
                    <span className="bv-etapa mono">PASSO {idx + 1} DE {PASSOS_BV.length}</span>
                    {passo === 'espaco' && <PassoEspaco feito={feito} />}
                    {passo === 'pessoas' && <PassoPessoas feito={feito} ir={ir} />}
                    {passo === 'novelo' && <PassoNovelo feito={feito} />}
                  </motion.div>
                </AnimatePresence>
                <div className="bv-ft">
                  <button type="button" className="btn g" onClick={() => mudar(pularTudo)} title="Fecha agora; a lista Primeiros passos fica no canto para continuar depois">Continuar depois</button>
                  <span className="grow" />
                  {idx > 0 && <button type="button" className="btn g" onClick={() => mudar((x) => ({ ...x, atual: PASSOS_BV[idx - 1].id }))}>Voltar</button>}
                  <button type="button" className="btn" onClick={() => mudar((x) => pular(x, passo))}>{idx === PASSOS_BV.length - 1 ? 'Pular e terminar' : 'Pular este passo'}</button>
                </div>
              </div></>}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {e && mostraLista(e, aberto) && <Lista e={e} />}
    </>
  );
}

export default Boasvindas;
