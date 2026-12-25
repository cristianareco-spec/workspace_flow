/**
 * Debug (0.44): a pessoa entra num sistema (neste computador ou de teste), e o trama abre cada tela dele, uma aba para cada,
 * dizendo o que está quebrado, onde e por quê. Dali o problema vai para um agente na Frota, e a mesma tela é conferida depois.
 * Quem abre as telas é electron/debug.cjs, e as conclusões são de src/data/debug; aqui só se mostra e se decide.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import '../styles/frota.css';
import '../styles/frota-teia.css';
import '../styles/debug.css';
import { PageHeader, Shell } from '../components/Shell';
import { LINK_DOWNLOAD } from '../components/Compartilhar';
import { Carregando, Estado } from '../components/MarcaMotion';
import { Icon } from '../components/ui';
import { notify, notifyErro } from '../components/Notice';
import { abrirDebug, anotarConserto, cacar, conferir, debugReal, depoisDeEntrar, lerCorrida, pararCaca, useCorrida, useDebug, useSistema, useTelas } from '../components/debug/corrida';
import { TAREFA_EXEMPLO, useConsertos } from '../components/debug/consertos';
import { Faixa } from '../components/debug/Faixa';
import { FotoGrande } from '../components/debug/Foto';
import { FormSistema } from '../components/debug/FormSistema';
import { JanelaSistema } from '../components/debug/JanelaSistema';
import { origemDe } from '../components/debug/ir';
import { consertarExemplo, EXEMPLO } from '../components/debug/motorExemplo';
import { PainelDebug } from '../components/debug/PainelDebug';
import { pedirPalavra } from '../components/debug/partes';
import { Quadro } from '../components/debug/Quadro';
import { Seguranca } from '../components/debug/Seguranca';
import { Sistemas } from '../components/debug/Sistemas';
import { NovaTarefa } from '../components/frota/NovaTarefa';
import { useCoberto } from '../components/frota/useCoberto';
import { propostaVirou, type Rascunho } from '../components/frota/acoes';
import { problemas, type Problema } from '../data/debug/saude';
import { pedidoConserto } from '../data/debug/texto';
import type { Sistema } from '../data/debug/tipos';
import { useAgora } from '../data/frotaStore';
import { comPlano } from '../data/planos';

/** O exemplo é livre para ver. Olhar um sistema de verdade é do tramapify. dev. */
const doPlano = (id: string, f: () => void) => (id === EXEMPLO ? f() : comPlano('dev', f));
const comPalavra = async (s: Sistema, f: (palavra: boolean) => void) => { if (await pedirPalavra(s)) f(s.ambiente === 'producao'); };
const comecar = (s: Sistema, o: { mais?: number; deFora?: boolean } = {}) => doPlano(s.id, () => void comPalavra(s, (palavra) => void cacar(s.id, { palavra, ...o })));

export default function Debug() {
  const [params, setParams] = useSearchParams(), id = params.get('s') ?? '', pedido = params.get('novo') ?? '', s = useSistema(id), { lida, erro, sistemas } = useDebug(), navigate = useNavigate();
  const [form, setForm] = useState<{ antes?: Sistema; endereco?: string } | null>(null), [seguranca, setSeguranca] = useState(false);
  useEffect(() => { void abrirDebug(); }, []);
  const abrir = useCallback((x: string, mais: Record<string, string> = {}) => navigate(x ? `/debug?${new URLSearchParams({ s: x, ...mais })}` : '/debug'), [navigate]), novo = (endereco?: string) => doPlano('', () => setForm({ endereco }));
  // veio do navegador do trama com um endereço: o sistema que já está na lista abre, e um novo começa pelo formulário
  useEffect(() => { if (!lida || !pedido) return; const ja = debugReal ? sistemas.find((x) => x.id !== EXEMPLO && origemDe(x.url) === origemDe(pedido)) : undefined; navigate(ja ? `/debug?s=${ja.id}` : '/debug', { replace: true }); if (!ja && debugReal && !erro) novo(pedido); }, [lida, pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const semMais = useCallback(() => setParams((p) => { p.delete('entrar'); return p; }, { replace: true }), [setParams]);
  return (
    <Shell>
      <PageHeader title="Debug" icon="debug" actions={<>
        {s && s.id !== EXEMPLO && <button className="btn" onClick={() => setForm({ antes: s })}><Icon name="cog" size={14} />Configurar</button>}
        <button className="btn" onClick={() => setSeguranca(true)}><Icon name="lock" size={14} />Segurança</button>
        {debugReal && <button className={`btn${s ? '' : ' p'}`} onClick={() => novo()}><Icon name="plus" size={14} />Novo sistema</button>}
      </>} />
      <div className="dg-pg">
        {!debugReal && <div className="fr-exemplo" role="note"><span className="tag">Exemplo</span><span>Uma loja inventada. Olhar o seu sistema é no app para computador.</span>{LINK_DOWNLOAD && <a className="btn sm" href={LINK_DOWNLOAD} target="_blank" rel="noreferrer"><Icon name="download" size={13} />Baixar o app</a>}</div>}
        {!lida ? <Carregando texto="Abrindo o Debug" /> : s ? <UmSistema key={s.id} s={s} entrar={params.has('entrar')} semMais={semMais} voltar={() => abrir('')} />
          : id && !erro ? <div className="fr-vazio"><Estado tipo="vazio" titulo="Este sistema não está mais aqui." texto="Ele saiu da lista, ou foi apagado." acao={<button className="btn p" onClick={() => abrir('')}>Ver os sistemas</button>} /></div>
            : <Sistemas abrir={abrir} novo={novo} editar={(x) => setForm({ antes: x })} cacar={(x) => { abrir(x.id); comecar(x); }} />}
      </div>
      <AnimatePresence>{seguranca && <Seguranca key="seg" onFechar={() => setSeguranca(false)} />}</AnimatePresence>
      <AnimatePresence>{form && <FormSistema key="form" antes={form.antes} endereco={form.endereco} onFechar={() => setForm(null)} onPronto={(x, ehNovo) => { setForm(null); if (ehNovo) abrir(x.id, { entrar: '1' }); }} />}</AnimatePresence>
    </Shell>
  );
}

function UmSistema({ s, entrar, semMais, voltar }: { s: Sistema; entrar: boolean; semMais: () => void; voltar: () => void }) {
  const c = useCorrida(s.id), telas = useTelas(s, c), agora = useAgora(20_000), consertos = useConsertos(s.id), prontas = [...consertos.telas].filter(([, x]) => x.estado === 'pronto').map(([k]) => k), exemplo = s.id === EXEMPLO;
  const [alvo, setAlvo] = useState(''), [vez, setVez] = useState(0), [foto, setFoto] = useState<{ chave: string; n?: number } | null>(null), [nova, setNova] = useState<{ r: Rascunho; telas: string[]; quais: string[] } | null>(null), [web, setWeb] = useState<{ modo: 'entrar' | 'ver'; url?: string } | null>(entrar && !exemplo ? { modo: 'entrar' } : null);
  const [corpo, setCorpo] = useState<HTMLElement | null>(null), cob = useCoberto(corpo), comecou = useRef(false);
  useEffect(() => { void lerCorrida(s.id); }, [s.id]);
  // o exemplo começa sozinho: a graça dele é ver as abas se abrindo
  useEffect(() => { if (exemplo && c.lida && !c.passada && !c.andando && !comecou.current) { comecou.current = true; void cacar(s.id); } }, [exemplo, c.lida, c.passada, c.andando, s.id]);
  // o sistema pediu a entrada no meio da caça: a página de entrar abre sozinha, uma vez
  const pediu = c.aviso?.tipo === 'entrar' ? c.aviso : null, jaPediu = useRef(pediu);
  useEffect(() => { if (pediu && jaPediu.current !== pediu && !exemplo) setWeb({ modo: 'entrar' }); jaPediu.current = pediu; }, [pediu, exemplo]);
  const ver = useCallback((k: string) => { setAlvo(k); setVez((n) => n + 1); }, []), conferirTelas = useCallback((k: string[]) => doPlano(s.id, () => void comPalavra(s, (palavra) => void conferir(s.id, k, { palavra }))), [s]), conferirUma = useCallback((k: string) => conferirTelas([k]), [conferirTelas]);
  const consertar = useCallback((quais: Problema[]) => {
    const l = [...new Set(quais.flatMap((x) => x.telas))], ids = quais.map((x) => x.id); if (!l.length) return;
    if (exemplo) { void consertarExemplo(telas.flatMap((t) => (l.includes(t.chave) ? [t.url] : []))).then(() => anotarConserto(s.id, `${TAREFA_EXEMPLO}${Date.now()}`, l, ids), (e) => notifyErro(e, 'mandar consertar')); return; }
    doPlano(s.id, () => setNova({ r: { root: s.root ?? '', escolher: !s.root, pedido: pedidoConserto(s, telas, quais), chave: `debug:${s.id}` }, telas: l, quais: ids }));
  }, [s, telas, exemplo]), consertarTela = useCallback((k: string) => consertar(problemas(telas.filter((t) => t.chave === k)).filter((x) => x.achado.peso !== 'dica')), [consertar, telas]);
  const pedirEntrada = useCallback(() => setWeb({ modo: 'entrar' }), []), fecharWeb = useCallback(() => { setWeb(null); semMais(); }, [semMais]);
  const entrou = useCallback(() => { fecharWeb(); doPlano(s.id, () => void comPalavra(s, (palavra) => void depoisDeEntrar(s.id, palavra))); }, [fecharWeb, s]);
  const daFoto = foto && telas.find((t) => t.chave === foto.chave);
  return (<>
    <div className="dg-corpo" ref={setCorpo} style={cob.esq || cob.dir ? { paddingLeft: cob.esq, paddingRight: cob.dir } : undefined} onKeyDown={(e) => { if (e.key === 'Escape' && alvo) { e.stopPropagation(); ver(''); } }}>
      {!c.lida ? <Carregando texto="Lendo o que ficou da última vez" /> : <div className="dg-grade">
        <Quadro s={s} c={c} telas={telas} alvo={alvo} vez={vez} ver={ver} conferir={conferirUma} consertar={consertarTela} entrar={exemplo ? undefined : pedirEntrada}>
          <Faixa s={s} c={c} telas={telas} agora={agora} prontas={prontas} voltar={voltar} cacar={(o) => comecar(s, o)} parar={() => pararCaca(s.id)} entrar={exemplo ? undefined : pedirEntrada} conferir={conferirTelas} />
          {!telas.length && !c.andando && <div className="dg-meio"><Estado tipo={c.aviso ? 'erro' : 'vazio'} titulo={c.aviso ? c.aviso.diz : 'Nenhuma tela aberta ainda.'} texto={c.aviso ? undefined : 'O trama abre cada tela do sistema e diz o que está quebrado.'} /></div>}
        </Quadro>
        {telas.length > 0 && <PainelDebug s={s} c={c} telas={telas} alvo={alvo} agora={agora} ver={ver} conferir={conferirTelas} consertar={consertar} foto={(chave, n) => setFoto({ chave, n })} proposta={(r) => doPlano(s.id, () => setNova({ r, telas: [], quais: [] }))} aoVivo={exemplo ? undefined : (url) => setWeb({ modo: 'ver', url })} />}
      </div>}
    </div>
    <AnimatePresence>{daFoto && <FotoGrande key="foto" id={s.id} t={daFoto} c={c} n={foto.n} onFechar={() => setFoto(null)} />}</AnimatePresence>
    <AnimatePresence>{web && <JanelaSistema key={web.modo} s={s} modo={web.modo} url={web.url} onFechar={fecharWeb} onEntrou={entrou} onSemEntrar={() => { fecharWeb(); comecar(s, { deFora: true }); }} />}</AnimatePresence>
    <AnimatePresence>{nova && <NovaTarefa key="nova" inicial={nova.r} onFechar={() => setNova(null)} onCriada={(t) => { if (nova.r.proposta) propostaVirou(nova.r.proposta, t); else anotarConserto(s.id, t, nova.telas, nova.quais); setNova(null); notify('O agente começou. Acompanhe por aqui ou na Frota.', 'ok'); }} />}</AnimatePresence>
  </>);
}
