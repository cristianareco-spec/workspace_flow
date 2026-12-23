/**
 * Primeira abertura (0.41), em três passos: os agentes, as ferramentas e o projeto. À esquerda, o tear conta como está
 * o computador: cada agente é um fio, e o Git, o GitHub e o projeto são a trama que prende os que estão prontos.
 * Abre na primeira vez, em "Novo projeto", pela Ajuda e para quem assinar o plano de desenvolvimento (abrirPreparo).
 * Regras em src/data/preparo.ts e comecar.ts; o que está acontecendo agora, em src/data/preparoStore.ts.
 */
import { LogoDev } from '../components/LogoDev';
import { marcaPadrao } from '../config';
import { abrirPlanoDev } from '../data/planos';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { desktop } from '../platform';
import { AgenteIcone, COR_AGENTE, temIcone, type IconeAgenteId } from '../components/AgenteIcone';
import { EsqueletoLista } from '../components/agentes/Esqueleto';
import { FerramentaIcone } from '../components/FerramentaIcone';
import { LigarFerramenta } from '../components/LigarFerramenta';
import { BotaoCarregando } from '../components/plano';
import { Tear, type FaixaTear, type FioTear } from '../components/Tear';
import { Rotulo, Titulo } from '../components/Titulo';
import { Icon } from '../components/ui';
import type { IconName } from '../components/icons';
import { notify } from '../components/Notice';
import { useTecladoPreso, voltaDoTab } from '../components/teclado';
import { useQuieto } from '../components/useQuieto';
import { dizerConhecido, dizerFase, mesmaPasta, nomeDePasta, nomeDoEndereco, parteDoClone, tempoClone, type ProjetoConhecido, type RepoAchado } from '../data/comecar';
import { FERRAMENTAS, ferramenta, GRUPOS, type FerramentaId } from '../data/ferramentas';
import { ligacaoReal, useConferirFerramentas, useFerramentas } from '../data/ferramentasStore';
import { frotaReal, lembrarProjetos, useAgora, verFrota } from '../data/frotaStore';
import { acaoDe, avisoFrota, dizer, falta, fases, INFO, PASSOS, tearAgentes, trocaDe, vistos, type Programa, type ProgramaId } from '../data/preparo';
import { atualizarAgentes } from '../data/versoesStore';
import { cancelarClone, clonarProjeto, conferirProgramas, criarHistorico, escolherProjeto, fecharPreparo, irPasso, lerMarca, pararPrograma, pausarPreparo, preparoReal, rodarPrograma, soltarProjeto, terminarPreparo, usePreparo } from '../data/preparoStore';
import { fraseDoErro } from '../data/voz';
import { LinhaFerramenta, Parede } from './Integrar';
import '../styles/preparo.css';

const XTerm = lazy(() => import('./canvas/DevLive').then((m) => ({ default: m.XTerm })));
type Apontada = { id: string; n: number };
const NADA: Apontada = { id: '', n: 0 };

/** O logo do Git é do Jason Long (CC BY 3.0). Desenho do Simple Icons. */
const GIT = 'M13.09 23.549a1.54 1.54 0 0 1-2.18 0L.451 13.089a1.54 1.54 0 0 1 0-2.179l7.191-7.19 2.733 2.733a1.85 1.85 0 0 0 .964 2.326v6.66a1.849 1.849 0 1 0 1.54 0V8.957l2.508 2.508a1.85 1.85 0 1 0 1.09-1.09l-2.634-2.634a1.85 1.85 0 0 0-2.378-2.377L8.73 2.63 10.91.451a1.54 1.54 0 0 1 2.179 0l10.459 10.46a1.54 1.54 0 0 1 0 2.179z';
function Logo({ id, size = 24 }: { id: ProgramaId; size?: number }) {
  if (id === 'git') return <svg className="ic-ferramenta" data-programa="git" width={size} height={size} viewBox="0 0 24 24" aria-hidden><path d={GIT} fill="#F05032" /></svg>;
  if (id === 'gh') return <FerramentaIcone f="github" size={size} mudo />;
  return <AgenteIcone a={id as IconeAgenteId} size={size} mudo />;
}

/* ---------- o tear ---------- */
const LARG = 440, ALT = 446, ESQ = 112, PENTE = 256, FAIXA = { git: 288, gh: 340, projeto: 392 } as const;
function TearDosAgentes({ apontada, tocar }: { apontada: Apontada; tocar: (id: string) => void }) {
  const { lista, escolhidos, clone } = usePreparo(), indo = clone?.estado === 'indo' ? clone : null, parte = indo ? parteDoClone(indo.fase, indo.pct) : 0;
  const t = useMemo(() => tearAgentes(lista, { larg: LARG, esq: ESQ, topo: 44, degrau: 64, projetos: escolhidos.filter((x) => x.pronto !== false).map((x) => x.nome), pendente: escolhidos.find((x) => x.pronto === false)?.nome, clone: indo ? { nome: indo.nome, parte } : undefined }), [lista, escolhidos, indo, parte]);
  const fios = useMemo<FioTear[]>(() => t.fios.map((f) => ({ ...f, nome: INFO[f.id].nome, cor: COR_AGENTE[f.id as IconeAgenteId], toque: apontada.id === f.id ? apontada.n : 0, icone: <AgenteIcone a={f.id as IconeAgenteId} size={26} mudo /> })), [t, apontada]);
  const faixas = t.faixas.map((f): FaixaTear => ({ ...f, y: FAIXA[f.id], vezes: 4, vao: 9 }));
  return <Tear larg={LARG} alt={ALT} esq={ESQ} pente={PENTE} fios={fios} faixas={faixas} tam={46} aoTocar={tocar} dica={(f) => `${f.nome}: ${dizer(lista.find((p) => p.id === f.id)!).texto.toLowerCase()}`} />;
}
function Legenda({ n }: { n: number }) {
  const { passo, escolhidos, clone } = usePreparo(), agora = useAgora(1000), indo = clone?.estado === 'indo' ? clone : null;
  const [b, s] = indo ? [`${indo.nome}, ${Math.round(parteDoClone(indo.fase, indo.pct) * 100)}%`, `${dizerFase(indo.fase)}. ${tempoClone(Math.max(0, agora - indo.comecou))}`]
    : passo === 'comecar' ? (escolhidos.length && escolhidos.every((x) => x.pronto === false) ? [`${escolhidos[0].nome} ainda não tem histórico`, 'Crie o histórico e a última faixa fecha.'] : escolhidos.length ? [escolhidos.length === 1 ? `${escolhidos[0].nome} entrou na trama` : `${escolhidos.length} projetos na trama`, n ? 'A última faixa prende os agentes que estão prontos.' : 'Falta um agente pronto para trabalhar nele.'] : ['Falta o projeto', 'Escolha um e veja a última faixa fechar.'])
    : n ? [n === 1 ? '1 agente pronto' : `${n} agentes prontos`, 'Fio esticado está pronto. Fio solto, ainda não.'] : ['Nenhum agente pronto ainda', 'Ligue um e veja o fio dele esticar.'];
  return <div className="itg-conta" aria-live={indo ? 'off' : 'polite'}>{!preparoReal && <span className="tag">Exemplo</span>}<b>{b}</b><span>{s}</span></div>;
}

/* ---------- passo 1: os agentes ---------- */
function Programa({ p, apontar, base }: { p: Programa; apontar?: (id: string) => void; /** Git e GitHub: a mesma linha, menor. */ base?: boolean }) {
  const i = INFO[p.id], d = dizer(p), a = acaoDe(p), t = trocaDe(p), r = p.rodando, vivo = !!r && r.saiu === undefined, troca = r?.acao === 'atualizar', [erro, setErro] = useState(''), linha = useRef<HTMLDivElement>(null);
  const atualizar = async () => { setErro(''); try { await atualizarAgentes([p.id]); } catch (e) { setErro(fraseDoErro(e, 'atualizar')); } };
  const agir = async () => { setErro(''); try { if (a!.acao === 'site') await desktop?.preparo?.site(p.precisa === 'node' ? 'node' : p.id); else await rodarPrograma(p.id, a!.acao); } catch (e) { setErro(fraseDoErro(e, a!.acao === 'instalar' ? 'instalar' : 'entrar na conta')); } };
  // o terminal abre embaixo da linha e cresce enquanto carrega: a linha acompanha até ele aparecer inteiro
  useEffect(() => {
    const l = linha.current; if (!r?.terminal || !l) return;
    const o = new ResizeObserver(() => l.scrollIntoView({ block: 'nearest' })), fim = window.setTimeout(() => o.disconnect(), 2500); o.observe(l);
    return () => { o.disconnect(); window.clearTimeout(fim); };
  }, [r?.terminal]);
  return (
    <div className={`pr-prog e-${p.estado}${vivo ? ' vivo' : ''}${base ? ' base' : ''}`} ref={linha} data-programa={p.id} data-estado={vivo ? r!.acao : p.estado} onPointerEnter={() => apontar?.(p.id)}>
      <div className="pr-linha fi-toca">
        <span className="itg-ic"><Logo id={p.id} size={base ? 20 : 24} /></span>
        <span className="itg-rt"><b>{i.nome}</b><small className={`t-${d.tom}`} title={d.texto} role={vivo ? 'status' : undefined}>{d.texto}</small></span>
        {p.estado === 'pronto' && !vivo && !p.fila && !troca && <span className="itg-chip on"><i />Pronto</span>}
        {t && <button type="button" className={`btn sm${a ? ' g' : ''}`} disabled={!t.livre} aria-label={`${t.texto}: ${i.nome}, da versão ${p.versao} para a ${p.nova}`} onClick={() => void atualizar()}>{t.texto}</button>}
        {vivo || p.fila ? <button type="button" className="btn sm" onClick={() => void pararPrograma(p.id)}>{vivo ? 'Parar' : 'Tirar da fila'}</button>
          : a && <button type="button" className={`btn sm${p.estado === 'instalado' ? ' g' : ''}`} aria-label={`${a.texto}: ${i.nome}`} onClick={() => void agir()}>{a.acao === 'site' && <Icon name="open" size={13} />}{base && a.acao === 'entrar' ? 'Entrar' : a.texto}</button>}
      </div>
      {erro && <p className="pr-erro" role="alert">{erro}</p>}
      {r?.terminal && (
        <div className="pr-term nokey">
          <header><Rotulo icone="terminal">{r.acao === 'instalar' ? `Instalador oficial do ${i.nome}` : troca ? `Atualização oficial do ${i.nome}` : `${i.nome}, abrindo a sua conta`}</Rotulo>
            <button type="button" className="itg-lk" onClick={() => void desktop?.preparo?.site(p.id)}>Página oficial</button>
            {!vivo && <button type="button" className="btn g i sm" aria-label="Fechar o terminal" onClick={() => void pararPrograma(p.id)}><Icon name="x" size={12} /></button>}</header>
          <Suspense fallback={null}><XTerm key={r.terminal} id={r.terminal} fontSize={12} /></Suspense>
          {r.acao === 'entrar' && vivo && <small>A página oficial abre no navegador. Se ela der um código, cole aqui. O trama não vê a sua senha.</small>}
        </div>
      )}
    </div>
  );
}

function PassoAgentes({ apontar }: { apontar: (id: string) => void }) {
  const lista = usePreparo((s) => s.lista), [todos, setTodos] = useState(!preparoReal), ag = vistos(lista, todos), resto = lista.filter((p) => INFO[p.id].papel === 'agente').length - ag.length, aviso = avisoFrota(lista);
  const procurando = lista.some((p) => p.estado === 'procurando'), novos = ag.filter((p) => trocaDe(p)?.livre).map((p) => p.id);
  return (
    <>
      <Titulo n={2} grande tom="ia" icone="terminal" dica="Ligue quantos quiser. Cada um usa a sua própria conta, e dá para ter vários trabalhando juntos.">Que agentes você usa?</Titulo>
      {!preparoReal && <div className="itg-note"><Icon name="lock" size={15} />Isto é uma demonstração. No app para computador, o trama acha e instala os agentes de verdade.</div>}
      <section aria-label="O que eles precisam">
        <Titulo n={3} icone="git-branch" className="itg-g" dica="Com o Git, cada agente trabalha na própria cópia.">O que eles precisam</Titulo>
        <div className="pr-base">{lista.filter((p) => INFO[p.id].papel === 'base').map((p) => <Programa key={p.id} p={p} base />)}</div>
      </section>
      <section aria-label="Agentes">
        <Titulo n={3} icone="terminal" className="itg-g" lado={<>{novos.length > 1 && <button type="button" className="btn sm" onClick={() => void atualizarAgentes(novos).catch((e) => notify(fraseDoErro(e, 'atualizar'), 'erro'))}>Atualizar os {novos.length}</button>}{preparoReal && <BotaoCarregando className="btn g sm" carregando={procurando} onClick={() => void conferirProgramas(true)}>Procurar de novo</BotaoCarregando>}</>}>Agentes</Titulo>
        {ag.map((p) => <Programa key={p.id} p={p} apontar={apontar} />)}
        {resto > 0 && <button type="button" className="btn g pr-mais" onClick={() => setTodos(true)}><Icon name="plus" size={13} />Ver mais {resto} agentes</button>}
      </section>
      {aviso && <p className="itg-note"><Icon name="alert" size={15} />{aviso}</p>}
    </>
  );
}

/* ---------- passo 2: as ferramentas ---------- */
function PassoFerramentas({ abrir, apontar }: { abrir: (id: FerramentaId) => void; apontar: (id: string) => void }) {
  const { ligadas } = useFerramentas();
  return (
    <>
      <Titulo n={2} grande tom="ia" icone="plug" dica="É opcional. Antes de conectar, você vê o que o trama pode e o que nunca faz.">Que ferramentas você já usa?</Titulo>
      {!ligacaoReal && <div className="itg-note"><Icon name="lock" size={15} />Isto é uma demonstração. As conexões funcionam no app para computador.</div>}
      {GRUPOS.map((g) => (
        <section key={g} aria-label={g}>
          <Titulo n={3} icone="plug" className="itg-g">{g}</Titulo>
          {FERRAMENTAS.filter((f) => f.grupo === g).map((f, i) => <LinhaFerramenta key={f.id} f={f} i={i} ligada={!!ligadas[f.id]} abrir={() => abrir(f.id)} apontar={() => apontar(f.id)} />)}
        </section>
      ))}
    </>
  );
}

/* ---------- passo 3: o projeto ---------- */
type Modo = '' | 'clonar' | 'zero' | 'varios';
const EXEMPLOS: ProjetoConhecido[] = [{ root: 'exemplo', nome: 'loja', conversas: 12, ultima: Date.now() - 3_600_000, agentes: ['claude', 'codex'], git: true }, { root: 'exemplo-site', nome: 'site-da-ana', conversas: 4, ultima: Date.now() - 2 * 86_400_000, agentes: ['codex'], git: true }];

/** Onde os projetos novos ficam. */
function useLugar() {
  const [l, setL] = useState({ pasta: '', curta: '~/Projetos' });
  useEffect(() => { void desktop?.comecar?.onde().then(setL, () => {}); }, []);
  const trocar = async () => { const x = await desktop?.comecar?.trocar(); if (x) setL(x); };
  return { curta: l.curta, trocar };
}
function Lugar({ nome, lugar }: { nome: string; lugar: ReturnType<typeof useLugar> }) {
  return <div className="pr-lugar"><Icon name="folder" size={14} /><span className="ell" title={`${lugar.curta}/${nome || '…'}`}>{lugar.curta}/<b>{nome || '…'}</b></span>{preparoReal && <button type="button" className="itg-lk" onClick={() => void lugar.trocar()}>Trocar</button>}</div>;
}
function Formulario({ titulo, icone, dica, voltar, children }: { titulo: string; icone: IconName; dica: string; voltar: () => void; children: ReactNode }) {
  return <section className="pr-form" aria-label={titulo}><Titulo n={3} tom="voce" icone={icone} dica={dica} lado={<button type="button" className="btn g sm" onClick={voltar}><Icon name="back" size={13} />Outras opções</button>}>{titulo}</Titulo>{children}</section>;
}

function Clonar({ voltar }: { voltar: () => void }) {
  const { clone, lista } = usePreparo(), [url, setUrl] = useState(''), [erro, setErro] = useState(''), lugar = useLugar(), agora = useAgora(1000);
  const nome = nomeDoEndereco(url), indo = clone?.estado === 'indo' ? clone : null, ruim = clone?.estado === 'erro' ? clone : null, gh = lista.find((p) => p.id === 'gh'), pct = indo ? Math.round(parteDoClone(indo.fase, indo.pct) * 100) : 0;
  const ir = async () => { if (!nome || indo) return; setErro(''); try { await clonarProjeto(url); } catch (e) { setErro(fraseDoErro(e, 'clonar')); } };
  // quem saiu do passo e voltou no meio também vê o fim
  const baixava = useRef(!!indo);
  useEffect(() => { if (indo) baixava.current = true; else if (baixava.current && clone?.estado === 'pronto') voltar(); }, [indo, clone]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Formulario titulo="Clonar um repositório" icone="download" dica="Baixa o projeto inteiro, com o histórico." voltar={voltar}>
      <form onSubmit={(e) => { e.preventDefault(); void ir(); }}>
        <label className="pr-campo"><Rotulo icone="link">Endereço do repositório</Rotulo><input className="field" autoFocus value={url} disabled={!!indo} spellCheck={false} onChange={(e) => setUrl(e.target.value)} placeholder="https://github.com/voce/projeto" /></label>
        {url.trim() && !nome ? <p className="pr-dica">Cole o endereço que aparece no botão Code do GitHub. Ele começa com https.</p> : <Lugar nome={indo?.nome ?? nome} lugar={lugar} />}
        {indo ? (
          <div className="pr-anda" role="progressbar" aria-label={`Baixando ${indo.nome}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <i><b style={{ width: `${pct}%` }} /></i><span>{dizerFase(indo.fase)} <b>{pct}%</b> · {tempoClone(Math.max(0, agora - indo.comecou))}{indo.peso && ` · ${indo.peso}`}</span>
            <button type="button" className="btn sm" onClick={cancelarClone}>Cancelar</button>
          </div>
        ) : <>
          {(erro || ruim?.erro) && <p className="pr-erro" role="alert">{erro || ruim!.erro}</p>}
          {ruim?.fechado && gh && <Programa p={gh} base />}
          <div className="pr-acoes"><button className="btn p" disabled={!nome}>{ruim ? 'Tentar de novo' : 'Clonar'}</button></div>
        </>}
      </form>
    </Formulario>
  );
}

function DoZero({ voltar }: { voltar: () => void }) {
  const [nome, setNome] = useState(''), [erro, setErro] = useState(''), [indo, setIndo] = useState(false), lugar = useLugar(), pasta = nomeDePasta(nome);
  const criar = async () => { if (!pasta || indo) return; setIndo(true); setErro(''); try { escolherProjeto(desktop?.comecar ? await desktop.comecar.novo(nome) : `exemplo:${pasta}`, desktop?.comecar ? undefined : pasta); voltar(); } catch (e) { setErro(fraseDoErro(e, 'criar o projeto')); setIndo(false); } };
  return (
    <Formulario titulo="Começar do zero" icone="plus" dica="Uma pasta nova, com histórico desde o primeiro dia." voltar={voltar}>
      <form onSubmit={(e) => { e.preventDefault(); void criar(); }}>
        <label className="pr-campo"><Rotulo icone="pen">Nome do projeto</Rotulo><input className="field" autoFocus value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} placeholder="Loja da Ana" /></label>
        <Lugar nome={pasta} lugar={lugar} />
        {erro && <p className="pr-erro" role="alert">{erro}</p>}
        <div className="pr-acoes"><BotaoCarregando carregando={indo} disabled={!pasta}>Criar projeto</BotaoCarregando></div>
      </form>
    </Formulario>
  );
}

function Varios({ achados, voltar }: { achados: { pasta: string; repos: RepoAchado[] }; voltar: () => void }) {
  const [fora, setFora] = useState<Set<string>>(new Set()), bons = achados.repos.filter((r) => !fora.has(r.root));
  const trazer = async () => { for (const r of await desktop!.comecar!.trazer(bons.map((x) => x.root))) escolherProjeto(r); voltar(); };
  return (
    <Formulario titulo="Vários de uma vez" icone="group" dica={achados.repos.length ? `${achados.repos.length === 1 ? 'Achei 1 projeto' : `Achei ${achados.repos.length} projetos`} em ${achados.pasta}` : `Não achei projetos com histórico em ${achados.pasta}`} voltar={voltar}>
      <ul className="pr-lista">{achados.repos.map((r) => <li key={r.root}><label className="pr-marca" title={r.root}><input type="checkbox" checked={!fora.has(r.root)} onChange={() => setFora((f) => { const n = new Set(f); if (!n.delete(r.root)) n.add(r.root); return n; })} /><span className="itg-rt"><b className="ell">{r.nome}</b>{r.ramo && <small>ramo {r.ramo}</small>}</span></label></li>)}</ul>
      {achados.repos.length > 0 && <div className="pr-acoes"><button type="button" className="btn p" disabled={!bons.length} onClick={() => void trazer()}>{bons.length === 1 ? 'Trazer 1 projeto' : `Trazer ${bons.length} projetos`}</button></div>}
    </Formulario>
  );
}

function PassoProjeto({ conhecidos, solto }: { conhecidos: ProjetoConhecido[] | null; solto: () => void }) {
  const { escolhidos, clone } = usePreparo(), [modo, setModo] = useState<Modo>(clone?.estado === 'indo' ? 'clonar' : ''), [todos, setTodos] = useState(false), [erro, setErro] = useState('');
  const [achados, setAchados] = useState<{ pasta: string; repos: RepoAchado[] } | null>(null), voltar = () => setModo(''), agora = Date.now();
  const tentar = async (f: () => Promise<void>) => { setErro(''); try { await f(); } catch (e) { setErro(fraseDoErro(e, 'abrir a pasta')); } };
  const pasta = () => tentar(async () => { const r = desktop?.proj ? await desktop.proj.pick() : 'exemplo:pasta'; if (r) escolherProjeto(r, desktop?.proj ? undefined : 'meu-projeto'); });
  const varios = () => tentar(async () => { const r = await desktop?.comecar?.varios(); if (!r) return; if (r.unico) escolherProjeto(r.unico); else { setAchados(r); setModo('varios'); } });
  const tem = (root: string) => escolhidos.some((x) => mesmaPasta(x.root, root)), mostra = todos ? conhecidos ?? [] : (conhecidos ?? []).slice(0, 4), deFora = escolhidos.filter((x) => !conhecidos?.some((c) => mesmaPasta(c.root, x.root)));
  const jeitos: { id: string; icone: ReactNode; nome: string; texto: string; ir: () => void; so?: boolean }[] = [
    { id: 'clonar', icone: <FerramentaIcone f="github" size={22} mudo />, nome: 'Clonar um repositório', texto: 'Do GitHub, do GitLab ou de outro endereço.', ir: () => setModo('clonar') },
    { id: 'pasta', icone: <Icon name="folder" size={20} />, nome: 'Abrir uma pasta', texto: 'Um projeto que já está neste computador.', ir: () => void pasta() },
    { id: 'varios', icone: <Icon name="group" size={20} />, nome: 'Vários de uma vez', texto: 'Escolha a pasta que guarda os projetos.', ir: () => void varios(), so: true },
    { id: 'zero', icone: <Icon name="plus" size={20} />, nome: 'Começar do zero', texto: 'Uma pasta nova, com histórico desde o começo.', ir: () => setModo('zero') },
    { id: 'solto', icone: <Icon name="terminal" size={20} />, nome: 'Agente solto', texto: 'Sem projeto. Ele usa uma pasta de rascunhos.', ir: solto },
  ];
  return (
    <>
      <Titulo n={2} grande tom="voce" icone="folder" dica="Cada agente trabalha numa cópia. Nada entra no projeto sem a sua aprovação.">Em que projeto eles vão trabalhar?</Titulo>
      {deFora.length > 0 && (
        <section aria-label="Escolhidos">
          <Titulo n={3} tom="ok" icone="ok" className="itg-g">{deFora.length === 1 ? 'Na trama' : `Na trama, ${deFora.length}`}</Titulo>
          <ul className="pr-lista">{deFora.map((x) => (
            <li key={x.root} data-escolhido={x.nome}><span className="itg-ic"><Icon name="folder" size={18} /></span><span className="itg-rt"><b className="ell">{x.nome}</b><small className={x.pronto === false ? 't-atencao' : 'ell'} title={x.root}>{x.pronto === false ? 'Ainda sem histórico de versões. A Frota precisa dele' : preparoReal ? x.root : 'Exemplo'}</small></span>
              {x.pronto === false && <button type="button" className="btn sm" onClick={() => void criarHistorico(x.root)}>Criar histórico</button>}
              <button type="button" className="btn g i sm" aria-label={`Tirar ${x.nome}`} onClick={() => soltarProjeto(x.root)}><Icon name="x" size={12} /></button></li>
          ))}</ul>
        </section>
      )}
      {modo === 'clonar' ? <Clonar voltar={voltar} /> : modo === 'zero' ? <DoZero voltar={voltar} /> : modo === 'varios' && achados ? <Varios achados={achados} voltar={voltar} /> : (
        <section aria-label="Trazer um projeto">
          <Titulo n={3} icone="plus" className="itg-g">{escolhidos.length ? 'Trazer mais um' : 'Trazer um projeto'}</Titulo>
          <div className="pr-jeitos">{jeitos.map((j) => <button key={j.id} type="button" data-jeito={j.id} disabled={j.so && !preparoReal} title={j.so && !preparoReal ? 'Funciona no app para computador' : undefined} onClick={j.ir}><span className="itg-ic">{j.icone}</span><span className="itg-rt"><b>{j.nome}</b><small>{j.texto}</small></span></button>)}</div>
          {erro && <p className="pr-erro" role="alert">{erro}</p>}
        </section>
      )}
      {!modo && (conhecidos === null ? <EsqueletoLista n={3} compacto rotulo="Procurando projetos em que você já usou agentes" /> : conhecidos.length > 0 && (
        <section aria-label="Projetos em que você já usou agentes">
          <Titulo n={3} tom="agente" icone="history" className="itg-g" dica="Achei pelas conversas que os agentes guardam neste computador.">Você já usou agentes aqui</Titulo>
          <ul className="pr-lista">{mostra.map((c) => (
            <li key={c.root}><label className="pr-marca" title={c.root}><input type="checkbox" checked={tem(c.root)} onChange={() => (tem(c.root) ? soltarProjeto(c.root) : escolherProjeto(c.root, c.nome, true))} />
              <span className="itg-rt"><b className="ell">{c.nome}</b><small>{dizerConhecido(c, agora)}</small></span><span className="pr-quem">{c.agentes.filter(temIcone).map((a) => <AgenteIcone key={a} a={a} size={16} />)}</span></label></li>
          ))}</ul>
          {conhecidos.length > mostra.length && <button type="button" className="btn g pr-mais" onClick={() => setTodos(true)}><Icon name="plus" size={13} />Ver mais {conhecidos.length - mostra.length}</button>}
        </section>
      ))}
    </>
  );
}

/* ---------- a janela ---------- */
export function Preparo() {
  const { aberto, pausado } = usePreparo();
  return <><AnimatePresence>{aberto && <Janela key="preparo" />}</AnimatePresence>{pausado && !aberto && <button className="pr-volta" onClick={() => usePreparo.setState({ aberto: true, pausado: false })}><Icon name="back" size={14} />Voltar à preparação</button>}</>;
}

function Janela() {
  const { passo, lista, escolhidos, clone, soAgentes } = usePreparo(), quieto = useQuieto(), navigate = useNavigate(), caixa = useRef<HTMLDivElement>(null), corpo = useRef<HTMLDivElement>(null);
  const [apontada, setApontada] = useState(NADA), [qual, setQual] = useState<FerramentaId | null>(null), [conhecidos, setConhecidos] = useState<ProjetoConhecido[] | null>(preparoReal ? null : EXEMPLOS), [indo, setIndo] = useState(false);
  const { ligadas, lidas } = useFerramentas(), nLigadas = FERRAMENTAS.filter((f) => ligadas[f.id]).length, { atual } = fases(passo), motivo = falta(lista), prontos = lista.filter((p) => INFO[p.id].papel === 'agente' && ['pronto', 'instalado'].includes(p.estado)).length;
  useConferirFerramentas(passo === 'ferramentas');
  const apontar = useCallback((id: string) => setApontada((a) => ({ id, n: a.n + 1 })), []);
  const sair = useCallback(() => { if (!usePreparo.getState().soAgentes && !lerMarca().feito && usePreparo.getState().clone?.estado !== 'indo') notify('Você volta aqui em Ajuda, em Preparar os agentes.'); fecharPreparo(); }, []);
  useTecladoPreso(caixa, sair);
  useEffect(() => { caixa.current?.focus({ preventScroll: true }); const f = () => void conferirProgramas(); window.addEventListener('focus', f); return () => window.removeEventListener('focus', f); }, []);
  useEffect(() => { corpo.current?.scrollTo({ top: 0 }); setApontada(NADA); }, [passo]);
  // procurar as conversas antigas pode demorar em quem tem muitas: começa antes de a pessoa chegar lá
  useEffect(() => { let vivo = true; void desktop?.comecar?.conhecidos().then((l) => { if (vivo) setConhecidos(l); }, () => { if (vivo) setConhecidos([]); }); return () => { vivo = false; }; }, []);
  const tocar = (id: string) => corpo.current?.querySelector(`[data-programa="${id}"], [data-ligar="${id}"]`)?.scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
  const passar = (d: 1 | -1) => irPasso(PASSOS[atual + d].id);

  const abrir = async () => {
    setIndo(true);
    try {
      // os que vieram das conversas antigas pedem licença uma vez, todos juntos
      const pede = escolhidos.filter((x) => x.pedir).map((x) => x.root), veio = pede.length && desktop?.comecar ? await desktop.comecar.trazer(pede) : pede;
      const l = escolhidos.filter((x) => !x.pedir || veio.includes(x.root)).map((x) => x.root);
      if (!l.length) { setIndo(false); return; }
      if (frotaReal) lembrarProjetos(l);
      // no navegador, só a loja de exemplo tem o que mostrar por dentro
      const um = l.length === 1 && (frotaReal || l[0] === 'exemplo');
      verFrota('workspace'); terminarPreparo(); navigate(um ? `/frota?dentro=${encodeURIComponent(`p:${l[0]}`)}` : '/frota');
    } catch (e) { notify(fraseDoErro(e, 'abrir o projeto')); setIndo(false); }
  };
  const solto = async () => {
    if (!desktop?.comecar) { terminarPreparo(); navigate('/frota'); return; }
    try { const r = await desktop.comecar.solto(); lembrarProjetos([r]); terminarPreparo(); navigate(`/frota?projeto=${encodeURIComponent(r)}`); } catch (e) { notify(fraseDoErro(e, 'preparar a pasta de rascunhos')); }
  };
  const anda = quieto ? { duration: 0 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };
  return (
    <motion.div className="itg-back pr-fundo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: quieto ? 0 : 0.18 }}>
      <motion.div className="itg pr nokey" ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Preparar os agentes"
        onKeyDown={(e) => { e.stopPropagation(); voltaDoTab(e, e.currentTarget); if (e.key === 'Escape' && !(e.target as HTMLElement).closest('.term-host')) { if (qual) setQual(null); else sair(); } }}
        initial={quieto ? false : { opacity: 0, y: 28, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 16, scale: 0.98, transition: { duration: quieto ? 0 : 0.18 } }} transition={quieto ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30 }}>
        <aside className="itg-wall">
          {marcaPadrao && <button type="button" className="pr-marca" onClick={abrirPlanoDev} title="Ver tudo o que o plano inclui"><LogoDev altura={26} abre /></button>}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={passo === 'ferramentas' ? 'f' : 'a'} className="pr-parede" initial={quieto ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={anda}>
              {passo === 'ferramentas' ? <><Parede ligadas={ligadas} lidas={lidas} apontada={apontada} abrir={setQual} /><div className="itg-conta" aria-live="polite">{!ligacaoReal && <span className="tag">Exemplo</span>}<b>{lidas ? `${nLigadas} de ${FERRAMENTAS.length} conectadas` : 'Conferindo o que já está conectado'}</b><span>Os agentes e a IA do trama usam o que você ligar.</span></div></>
                : <><TearDosAgentes apontada={apontada} tocar={tocar} /><Legenda n={prontos} /></>}
            </motion.div>
          </AnimatePresence>
        </aside>
        <section className="itg-main">
          <header className="pr-hd">
            {soAgentes ? <span className="grow" /> : <ol className="pr-passos">{PASSOS.map((x, i) => <li key={x.id} className={i === atual ? 'on' : i < atual ? 'ok' : ''}><button type="button" aria-current={i === atual ? 'step' : undefined} onClick={() => irPasso(x.id)}><i>{i < atual && <Icon name="ok" size={10} />}</i>{x.nome}</button></li>)}</ol>}
            <button className="btn g i" onClick={sair} aria-label="Fechar"><Icon name="x" /></button>
          </header>
          <div className="pr-corpo" ref={corpo}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={passo} initial={quieto ? false : { opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: quieto ? 0 : -12 }} transition={anda}>
                {passo === 'preparar' ? <PassoAgentes apontar={apontar} /> : passo === 'ferramentas' ? <PassoFerramentas abrir={setQual} apontar={apontar} /> : <PassoProjeto conhecidos={conhecidos} solto={() => void solto()} />}
              </motion.div>
            </AnimatePresence>
          </div>
          <footer className="itg-ft pr-pe">
            {soAgentes ? <><span className="grow" /><button type="button" className={`btn${soAgentes === 'tarefa' ? ' p' : ''}`} onClick={sair}>{soAgentes === 'tarefa' ? 'Voltar à tarefa' : 'Fechar'}</button></> : <>
            {atual > 0 ? <button type="button" className="btn g" onClick={() => passar(-1)}><Icon name="back" size={13} />Voltar</button> : <button type="button" className="btn g" onClick={sair}>Continuar depois</button>}
            <span className="grow" />
            {passo === 'preparar' && <>{motivo && <span className="pr-motivo" role="status">{motivo}</span>}<button type="button" className={`btn${motivo ? '' : ' p'}`} onClick={() => passar(1)}>{motivo ? 'Pular este passo' : 'Continuar'}</button></>}
            {passo === 'ferramentas' && <button type="button" className={`btn${nLigadas ? ' p' : ''}`} onClick={() => passar(1)}>{nLigadas ? 'Continuar' : 'Pular este passo'}</button>}
            {passo === 'comecar' && (escolhidos.length ? <BotaoCarregando type="button" carregando={indo} onClick={() => void abrir()}>{escolhidos.length === 1 ? 'Abrir na Frota' : `Abrir ${escolhidos.length} projetos na Frota`}</BotaoCarregando> : <button type="button" className="btn" onClick={terminarPreparo}>{clone?.estado === 'indo' ? 'Deixar baixando' : 'Terminar sem projeto'}</button>)}
            </>}
          </footer>
        </section>
        <AnimatePresence>{qual && <LigarFerramenta key={qual} f={ferramenta(qual)} ligada={!!ligadas[qual]} fechar={() => setQual(null)} sair={pausarPreparo} />}</AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
