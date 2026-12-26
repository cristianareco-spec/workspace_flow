/**
 * Debug (0.44): a pessoa entra num sistema (neste computador ou de teste), e o trama abre cada tela dele, uma aba para cada,
 * dizendo o que está quebrado, onde e por quê. Dali o problema vai para um agente na Frota, e a mesma tela é conferida depois.
 * Quem abre as telas é electron/debug.cjs, e as conclusões são de src/data/debug; aqui só se mostra e se decide.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { abrirDebug, anotarConserto, cacar, conferir, corridaDe, debugReal, depoisDeEntrar, lerCorrida, pararTudo, sistemaDe, useCorrida, useDebug, useSistema, useTelas } from '../components/debug/corrida';
import { TAREFA_EXEMPLO, useConsertos } from '../components/debug/consertos';
import { Faixa } from '../components/debug/Faixa';
import { FotoGrande } from '../components/debug/Foto';
import { FormSistema } from '../components/debug/FormSistema';
import { JanelaSistema } from '../components/debug/JanelaSistema';
import { origemDe } from '../components/debug/ir';
import { LigarApi } from '../components/debug/LigarApi';
import { consertarExemplo, EXEMPLO } from '../components/debug/motorExemplo';
import { PainelDebug } from '../components/debug/PainelDebug';
import { pedirPalavra } from '../components/debug/partes';
import { Quadro } from '../components/debug/Quadro';
import { Seguranca } from '../components/debug/Seguranca';
import { Sistemas } from '../components/debug/Sistemas';
import { juntaExemplo } from '../components/debug/vigia';
import { NovaTarefa } from '../components/frota/NovaTarefa';
import { useCoberto } from '../components/frota/useCoberto';
import { propostaVirou, type Rascunho } from '../components/frota/acoes';
import { alvosDoConserto, jaTentaram, type Alvos } from '../data/debug/conserto';
import { chaveLinha, juntarApis, linhaDe, problemas, problemasDaTela, type Problema } from '../data/debug/saude';
import { deVerdade } from '../data/debug/sistema';
import { chaveDoPedido, pedidoConserto } from '../data/debug/texto';
import type { Sistema } from '../data/debug/tipos';
import { useAgora, useFrota } from '../data/frotaStore';
import { comPlano } from '../data/planos';

/** O exemplo é livre para ver. Olhar um sistema de verdade é do tramapify. dev. */
const doPlano = (id: string, f: () => void) => (id === EXEMPLO ? f() : comPlano('dev', f));
/** Lê o sistema na hora: ligar uma API de verdade muda o que se pergunta, e a pessoa acabou de fazer isso. */
const comPalavra = async (id: string, f: (palavra: boolean) => void) => { const s = sistemaDe(id); if (s && await pedirPalavra(s)) f(deVerdade(s)); };
const comecar = (id: string, o: { mais?: number; deFora?: boolean } = {}) => doPlano(id, () => void comPalavra(id, (palavra) => void cacar(id, { palavra, ...o })));
const NENHUMA: string[] = [];

export default function Debug() {
  const [params, setParams] = useSearchParams(), id = params.get('s') ?? '', pedido = params.get('novo') ?? '', s = useSistema(id), { lida, erro, sistemas } = useDebug(), navigate = useNavigate();
  const [form, setForm] = useState<{ antes?: Sistema; endereco?: string } | null>(null), [seguranca, setSeguranca] = useState(false), [ligando, setLigando] = useState(false);
  useEffect(() => { void abrirDebug(); }, []);
  const abrir = useCallback((x: string, mais: Record<string, string> = {}) => navigate(x ? `/debug?${new URLSearchParams({ s: x, ...mais })}` : '/debug'), [navigate]), novo = (endereco?: string) => doPlano('', () => setForm({ endereco }));
  // veio do navegador do trama com um endereço: o sistema que já está na lista abre, e um novo começa pelo formulário
  useEffect(() => { if (!lida || !pedido) return; const ja = debugReal ? sistemas.find((x) => x.id !== EXEMPLO && origemDe(x.url) === origemDe(pedido)) : undefined; navigate(ja ? `/debug?s=${ja.id}` : '/debug', { replace: true }); if (!ja && debugReal && !erro) novo(pedido); }, [lida, pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const semMais = useCallback(() => setParams((p) => { p.delete('entrar'); return p; }, { replace: true }), [setParams]);
  return (
    <Shell>
      <PageHeader title="Debug" icon="debug" actions={<>
        {s && <button className="btn" onClick={() => doPlano(s.id, () => setLigando(true))} title={s.api ? 'Endereço, chave e descrição da API' : 'O trama confere cada chamada da API deste sistema.'}><Icon name="plug" size={14} />{s.api ? 'API' : 'Ligar a API'}</button>}
        {s && s.id !== EXEMPLO && <button className="btn" onClick={() => setForm({ antes: s })}><Icon name="cog" size={14} />Configurar</button>}
        <button className="btn" onClick={() => setSeguranca(true)}><Icon name="lock" size={14} />Segurança</button>
        {debugReal && <button className={`btn${s ? '' : ' p'}`} onClick={() => novo()}><Icon name="plus" size={14} />Novo sistema</button>}
      </>} />
      <div className="dg-pg">
        {!debugReal && <div className="fr-exemplo" role="note"><span className="tag">Exemplo</span><span>Uma loja inventada. Olhar o seu sistema é no app para computador.</span>{LINK_DOWNLOAD && <a className="btn sm" href={LINK_DOWNLOAD} target="_blank" rel="noreferrer"><Icon name="download" size={13} />Baixar o app</a>}</div>}
        {!lida ? <Carregando texto="Abrindo o Debug" /> : s ? <UmSistema key={s.id} s={s} entrar={params.has('entrar')} semMais={semMais} voltar={() => abrir('')} ligando={ligando} ligar={setLigando} />
          : id && !erro ? <div className="fr-vazio"><Estado tipo="vazio" titulo="Este sistema não está mais aqui." texto="Ele saiu da lista, ou foi apagado." acao={<button className="btn p" onClick={() => abrir('')}>Ver os sistemas</button>} /></div>
            : <Sistemas abrir={abrir} novo={novo} editar={(x) => setForm({ antes: x })} cacar={(x) => { abrir(x.id); comecar(x.id); }} />}
      </div>
      <AnimatePresence>{seguranca && <Seguranca key="seg" onFechar={() => setSeguranca(false)} />}</AnimatePresence>
      <AnimatePresence>{form && <FormSistema key="form" antes={form.antes} endereco={form.endereco} onFechar={() => setForm(null)} onPronto={(x, ehNovo) => { setForm(null); if (ehNovo) abrir(x.id, { entrar: '1' }); }} />}</AnimatePresence>
    </Shell>
  );
}

function UmSistema({ s, entrar, semMais, voltar, ligando, ligar }: { s: Sistema; entrar: boolean; semMais: () => void; voltar: () => void; /** A folha da API está aberta. */ ligando: boolean; ligar: (v: boolean) => void }) {
  const c = useCorrida(s.id), telas = useTelas(s, c), linhas = useMemo(() => juntarApis(telas, c.api), [telas, c.api]), agora = useAgora(20_000), consertos = useConsertos(s.id), prontos = (m: typeof consertos.telas) => [...m].flatMap(([k, x]) => (x.estado === 'pronto' ? [k] : [])), prontas = { telas: prontos(consertos.telas), apis: prontos(consertos.apis), fora: [...consertos.telas.values(), ...consertos.apis.values()].filter((x) => x.estado === 'pronto' && x.fora).length }, exemplo = s.id === EXEMPLO;
  // o que está aberto no painel: uma tela, ou uma chamada da API e a tela de onde se veio até ela. `vez` sobe a cada pedido: a câmera anda de novo
  const [{ tela: alvo, api, veio, vez }, setAberto] = useState({ tela: '', api: '', veio: '', vez: 0 }), usam = useMemo(() => linhaDe(linhas, api)?.telas ?? NENHUMA, [linhas, api]);
  const [foto, setFoto] = useState<{ chave: string; n?: number } | null>(null), [nova, setNova] = useState<{ r: Rascunho; alvos?: Alvos } | null>(null), [web, setWeb] = useState<{ modo: 'entrar' | 'ver'; url?: string } | null>(entrar && !exemplo ? { modo: 'entrar' } : null);
  const [corpo, setCorpo] = useState<HTMLElement | null>(null), cob = useCoberto(corpo), comecou = useRef(false);
  useEffect(() => { void lerCorrida(s.id); }, [s.id]);
  // o exemplo começa sozinho: a graça dele é ver as abas se abrindo
  useEffect(() => { if (exemplo && c.lida && !c.passada && !c.andando && !comecou.current) { comecou.current = true; void cacar(s.id); } }, [exemplo, c.lida, c.passada, c.andando, s.id]);
  // o sistema pediu a entrada no meio da caça: a página de entrar abre sozinha, uma vez
  const pediu = c.aviso?.tipo === 'entrar' ? c.aviso : null, jaPediu = useRef(pediu);
  useEffect(() => { if (pediu && !pediu.sozinho && jaPediu.current !== pediu && !exemplo) setWeb({ modo: 'entrar' }); jaPediu.current = pediu; }, [pediu, exemplo]);
  const ver = useCallback((tela: string) => setAberto((x) => ({ tela, api: '', veio: '', vez: x.vez + 1 })), []), verApi = useCallback((linha: string, de = '') => setAberto((x) => ({ tela: '', api: linha, veio: de, vez: x.vez + 1 })), []);
  const olhar = useCallback((k: string[], apis: string[] | 'todas' = NENHUMA) => doPlano(s.id, () => void comPalavra(s.id, (palavra) => void conferir(s.id, k, { palavra, apis }))), [s.id]), conferirUma = useCallback((k: string) => olhar([k]), [olhar]), abrirLigar = useCallback(() => doPlano(s.id, () => ligar(true)), [s.id, ligar]);
  // ligou: confere as chamadas. Sem nenhuma tela aberta ainda, a caça começa por elas, e a API vem junto
  const ligada = useCallback(() => { ligar(false); if (corridaDe(s.id).passada) olhar([], 'todas'); else comecar(s.id); }, [s.id, ligar, olhar]);
  const consertar = useCallback((quais: Problema[]) => {
    if (!quais.length) return; const alvos = alvosDoConserto(quais);
    if (exemplo) { const tarefa = `${TAREFA_EXEMPLO}${Date.now()}`; void consertarExemplo([...telas.flatMap((t) => (alvos.telas.includes(t.chave) ? [t.url] : [])), ...alvos.apis.flatMap((n) => c.api?.respostas[n]?.url ?? [])]).then(() => anotarConserto(s.id, tarefa, alvos)).then(() => juntaExemplo(s.id, tarefa), (e) => notifyErro(e, 'mandar consertar')); return; }
    const antes = jaTentaram(c.consertos, quais, telas, c.api, useFrota.getState().lista); doPlano(s.id, () => setNova({ r: { root: s.root ?? '', escolher: !s.root, pedido: pedidoConserto(s, telas, quais, antes), chave: chaveDoPedido(s.id, quais, antes) }, alvos }));
  }, [s, telas, c.api, c.consertos, exemplo]), consertarTela = useCallback((k: string) => consertar(problemasDaTela(telas, c.api, k)), [consertar, telas, c.api]);
  const pedirEntrada = useCallback(() => setWeb({ modo: 'entrar' }), []), fecharWeb = useCallback(() => { setWeb(null); semMais(); }, [semMais]);
  const entrou = useCallback(() => { fecharWeb(); doPlano(s.id, () => void comPalavra(s.id, (palavra) => void depoisDeEntrar(s.id, palavra))); }, [fecharWeb, s.id]);
  // o que continua depois do conserto (e, para olhar outra vez, o que espera a publicação e o que ninguém conferiu), e o que apareceu no lugar
  const resta = (mais: string[] = []) => { const k = new Set([...(c.veredito?.ficaram ?? []), ...mais]); return problemas(telas, c.api).filter((x) => k.has(x.id)); }, olharResto = () => { const a = alvosDoConserto(resta(c.veredito?.deFora)); olhar([...new Set([...a.telas, ...prontas.telas])], [...new Set([...a.apis, ...prontas.apis])]); }, verUm = (k: string) => { const x = problemas(telas, c.api).find((y) => y.id === k); if (x) { if (x.soApi) verApi(chaveLinha(x.api!, true)); else ver(x.telas[0]); } };
  const daFoto = foto && telas.find((t) => t.chave === foto.chave);
  return (<>
    <div className="dg-corpo" ref={setCorpo} style={cob.esq || cob.dir ? { paddingLeft: cob.esq, paddingRight: cob.dir } : undefined} onKeyDown={(e) => { if (e.key === 'Escape' && (alvo || api)) { e.stopPropagation(); ver(veio); } }}>
      {!c.lida ? <Carregando texto="Lendo o que ficou da última vez" /> : <div className="dg-grade">
        <Quadro s={s} c={c} telas={telas} alvo={alvo} api={api} usam={usam} vez={vez} ver={ver} conferir={conferirUma} consertar={consertarTela} entrar={exemplo ? undefined : pedirEntrada}>
          <Faixa s={s} c={c} telas={telas} linhas={linhas} agora={agora} prontas={prontas} voltar={voltar} cacar={(o) => comecar(s.id, o)} parar={() => pararTudo(s.id)} entrar={exemplo ? undefined : pedirEntrada} ligar={abrirLigar} conferir={olhar} verUm={verUm} resta={{ mandar: () => consertar(resta()), olhar: olharResto }} />
          {!telas.length && !c.andando && <div className="dg-meio"><Estado tipo={c.aviso ? 'erro' : 'vazio'} titulo={c.aviso ? c.aviso.diz : 'Nenhuma tela aberta ainda.'} texto={c.aviso ? undefined : 'O trama abre cada tela do sistema e diz o que está quebrado.'} /></div>}
        </Quadro>
        {telas.length > 0 && <PainelDebug s={s} c={c} telas={telas} linhas={linhas} alvo={alvo} api={api} veio={veio} agora={agora} ver={ver} verApi={verApi} ligar={abrirLigar} entrar={exemplo ? undefined : pedirEntrada} conferir={olhar} conferirApi={(quais) => olhar(NENHUMA, quais)} consertar={consertar} foto={(chave, n) => setFoto({ chave, n })} proposta={(r) => doPlano(s.id, () => setNova({ r }))} aoVivo={exemplo ? undefined : (url) => setWeb({ modo: 'ver', url })} />}
      </div>}
    </div>
    <AnimatePresence>{daFoto && <FotoGrande key="foto" id={s.id} t={daFoto} c={c} n={foto.n} onFechar={() => setFoto(null)} />}</AnimatePresence>
    <AnimatePresence>{web && <JanelaSistema key={web.modo} s={s} modo={web.modo} url={web.url} onFechar={fecharWeb} onEntrou={entrou} onSemEntrar={() => { fecharWeb(); comecar(s.id, { deFora: true }); }} />}</AnimatePresence>
    <AnimatePresence>{ligando && c.lida && <LigarApi key="api" s={s} c={c} telas={telas} onFechar={() => ligar(false)} onLigada={ligada} />}</AnimatePresence>
    <AnimatePresence>{nova && <NovaTarefa key="nova" inicial={nova.r} onFechar={() => setNova(null)} onCriada={(t) => { if (nova.r.proposta) propostaVirou(nova.r.proposta, t); else if (nova.alvos) void anotarConserto(s.id, t, nova.alvos); setNova(null); notify('O agente começou. Acompanhe por aqui ou na Frota.', 'ok'); }} />}</AnimatePresence>
  </>);
}
