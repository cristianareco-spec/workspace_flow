/**
 * Uma tarefa aberta: a conversa com o agente, o resumo com as decisões, o que mudou e o terminal dele. É o mesmo conteúdo
 * no painel do quadro, no cartão aberto dentro do Workspace e na janela solta.
 * 0.42.1: com o agente trabalhando, abre na conversa (ou no terminal, para quem escolheu ele da última vez), e a letra
 * tem três tamanhos.
 */
import { createContext, lazy, Suspense, useContext, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { desktop, type AgenteFrota, type ArquivoFrota, type TarefaFrota } from '../../platform';
import { NOME_FROTA } from '../../data/agentesFrota';
import { prepararAgente } from '../../data/preparoStore';
import { useOutroPronto } from '../../data/quemFaz';
import { diffExemplo, linhasDoDiff, semLinhas, situacao, tempoCurto } from '../../data/frota';
import { abaInicial, pedeTerminal, type AbaTarefa } from '../../data/frotaFala';
import { useGosto } from '../../data/frotaGosto';
import { LETRAS, letraDoTerminal } from '../../data/frotaLetra';
import { enviado, useRascunho } from '../../data/rascunhos';
import { pedidoDe } from '../../data/frotaPorDentro';
import { fraseDoErro } from '../../data/voz';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../ui';
import type { IconName } from '../icons';
import { Rotulo, Titulo } from '../Titulo';
import { MotorLogo } from '../NoveloUI';
import { useQuieto } from '../useQuieto';
import { useCoberto } from './useCoberto';
import { Linhas, Mudou, Permissao, Sinal } from './CartaoTarefa';
import { conferir, Parecer, useLendo } from './Parecer';
import { ChaveConserto, Conferencia } from './Conferencia';
import { ConversaTarefa } from './ConversaTarefa';
import { SemPerguntar } from './SemPerguntar';
import { abrirPasta, acertar, continuar, descartar, juntar, mandar, parar, passar } from './acoes';
import { SeletorAgente, useParaQuem, type ParaQuem } from './QuemFaz';

const XTerm = lazy(() => import('../../screens/canvas/DevLive').then((m) => ({ default: m.XTerm })));
type Aba = AbaTarefa;
/** O que fazer no terminal de cada programa para entrar na conta. */
const COMO_ENTRAR: Partial<Record<AgenteFrota, string>> = {
  cursor: 'Aperte qualquer tecla aqui embaixo. O navegador abre para você entrar.',
  antigravity: 'Escolha como entrar com as setas e aperte Enter.',
  copilot: 'Escreva /login aqui embaixo e aperte Enter.',
};

/** No Workspace, o arquivo também abre sozinho, numa janela. No quadro não há janelas. */
export const AbrirArquivo = createContext<((t: TarefaFrota, arquivo: string) => void) | null>(null);

/** Painel lateral do quadro. */
export function PainelTarefa({ t, agora, arquivo = '', onFechar }: { t: TarefaFrota; agora: number; arquivo?: string; onFechar: () => void }) {
  const reduce = useQuieto(), caixa = useRef<HTMLElement>(null), cob = useCoberto('janela'); // fica ao lado da conversa com a IA, e não embaixo dela
  useEffect(() => { caixa.current?.focus(); }, []);
  return (
    <motion.aside ref={caixa} tabIndex={-1} className={`fr-painel${cob.dir ? ' solto' : ''}`} style={{ '--cob-e': `${cob.esq}px`, '--cob-d': `${cob.dir}px`, ...(reduce ? { transition: 'none' } : {}) } as React.CSSProperties} role="dialog" aria-label={`Tarefa: ${t.titulo}`} initial={reduce ? false : { x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { x: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 40 }}
      onKeyDown={(e) => { if (e.key === 'Escape' && !(e.target as HTMLElement).closest('.term-host')) onFechar(); }}>
      <TarefaAberta t={t} agora={agora} arquivo={arquivo} ferramentas={<button className="btn g i" onClick={onFechar} aria-label="Fechar"><Icon name="x" size={15} /></button>} />
    </motion.aside>
  );
}

/** `arquivo`: já abre nas mudanças dele ('*' = na lista). `semTitulo`: a janela já mostra o nome na barra dela. */
export function TarefaAberta({ t, agora, arquivo = '', ferramentas, semTitulo }: { t: TarefaFrota; agora: number; arquivo?: string; ferramentas?: React.ReactNode; semTitulo?: boolean }) {
  const s = situacao(t, agora), navigate = useNavigate();
  const precisaTerminal = pedeTerminal(s), gosto = useGosto((g) => g.acompanhar), letra = useGosto((g) => g.letra), quem = useParaQuem(t);
  // sem conta, ou com o limite do plano no fim, outra assinatura pode continuar
  const outro = useOutroPronto(t.agente, !t.exemplo && (s.id === 'conta' || (s.id === 'falhou' && !!t.limite)));
  const [aba, setAba] = useState<Aba>(() => abaInicial(t, s, gosto, arquivo));
  const [indo, setIndo] = useState(false), [ver, setVer] = useState(''); // `ver`: o arquivo que a conferência mandou olhar
  useEffect(() => { if (arquivo) setAba('mudancas'); else if (precisaTerminal) setAba('terminal'); }, [precisaTerminal, arquivo]);
  const fazer = async (fn: (t: TarefaFrota) => Promise<unknown>) => { setIndo(true); await fn(t); setIndo(false); };
  const trava = indo || !!t.exemplo;
  const seguirCom = outro && <button className="btn p" disabled={indo} onClick={() => void fazer((x) => passar(x, outro))}><MotorLogo a={outro} size={15} mudo />Continuar com o {NOME_FROTA[outro]}</button>;
  const abas: [Aba, string, IconName?][] = [['conversa', 'Conversa', 'chat'], ['resumo', 'Resumo'], ['mudancas', t.mudou.arquivos ? `Mudanças (${t.mudou.arquivos})` : 'Mudanças'], ...(t.juntada || t.exemplo ? [] : [['terminal', 'Terminal', 'terminal'] as [Aba, string, IconName]])];
  const vista = abas.some(([a]) => a === aba) ? aba : 'resumo';
  const trabalhando = t.viva && !s.precisa && s.id !== 'conferencia'; // conferindo, o agente está parado, e quem roda é o trama
  // a conversa ou o terminal: por onde a pessoa escolhe acompanhar fica guardado para as próximas tarefas
  const escolher = (a: Aba) => { setAba(a); setVer(''); if (a === 'conversa' || a === 'terminal') useGosto.getState().porAcompanhar(a); };
  return (
    <>
      <header className="fr-ph">
        {!semTitulo && <div className="fr-ph-t"><Titulo n={2} grande tom="agente" marca={<MotorLogo a={t.agente} size={19} />}>{t.titulo}</Titulo>{ferramentas}</div>}
        <div className="fr-ph-i"><Sinal s={s} /><Mudou t={t} /><Letra /></div>
        <div className="seg fr-abas" role="tablist" aria-label="Partes da tarefa">{abas.map(([a, n, ic]) => <button key={a} role="tab" aria-selected={vista === a} className={vista === a ? 'on' : ''} onClick={() => escolher(a)}>{ic && <Icon name={ic} size={13} />}{n}</button>)}</div>
      </header>
      {vista === 'resumo' && <div className="fr-corpo nowheel nodrag">
        {s.id === 'permissao' && <section className="fr-decide"><Titulo tom="atencao" icone="lock">{NOME_FROTA[t.agente]} pede para {t.permissao?.oque}</Titulo><Permissao t={t} /></section>}
        {s.id === 'conflito' && <section className="fr-decide"><Titulo tom="atencao" icone="git-merge">Bateu com outra mudança</Titulo><p>O projeto mudou nos mesmos lugares enquanto o agente trabalhava. Ele pode juntar as duas versões na cópia, e você revisa de novo.</p><ul className="fr-arqs-min">{t.conflito?.map((a) => <li key={a}><code>{a}</code></li>)}</ul><div className="fr-botoes"><button className="btn p" disabled={trava} onClick={() => void fazer(acertar)}>Pedir para o agente acertar</button></div></section>}
        {(s.id === 'parou' || s.id === 'falhou' || s.id === 'interrompida') && <section className="fr-decide"><Titulo tom={s.id === 'falhou' ? 'erro' : 'atencao'} icone={s.id === 'falhou' ? 'alert' : 'pause'}>{s.texto}</Titulo><p>{s.nota ?? `${s.id === 'interrompida' ? 'O agente parou no meio e espera uma nova ordem' : 'O agente fechou antes de terminar'}. O que ele já fez está guardado na cópia.`}{outro && ` Se não quiser esperar, o ${NOME_FROTA[outro]} continua daqui, com a sua outra assinatura.`}</p><div className="fr-botoes">{seguirCom}<button className={`btn${outro ? '' : ' p'}`} disabled={trava} onClick={() => void fazer(continuar)}><Icon name="play" size={13} />{outro ? 'Tentar de novo' : 'Continuar de onde parou'}</button>{t.limite && !outro && !t.exemplo && <button className="btn" onClick={prepararAgente}>Preparar outro agente</button>}</div></section>}
        {t.sobrou && <section className="fr-decide"><Titulo tom="atencao" icone="folder">A cópia ficou no computador</Titulo>
          {t.sobrou.guardados.length ? <><p>O trabalho já está no projeto. Estes arquivos não entraram e existem só na cópia. Guarde o que precisar antes de tirar a tarefa do quadro.</p><ul className="fr-arqs-min">{t.sobrou.guardados.map((a) => <li key={a}><code>{a}</code></li>)}</ul></> : <p>O trabalho já está no projeto. {t.sobrou.motivo}</p>}
          <div className="fr-botoes"><button className="btn" onClick={() => void abrirPasta(t)}><Icon name="folder" size={13} />Abrir a cópia</button></div></section>}
        <Conferencia t={t} indo={indo} fazer={fazer} onVer={(a) => { setVer(a); setAba('mudancas'); }} />
        <Parecer t={t} />
        {t.resposta && <section><Titulo tom="agente" marca={<MotorLogo a={t.agente} size={14} />}>O que o agente respondeu</Titulo><div className="fr-resposta">{t.resposta}</div></section>}
        <section><Titulo tom="voce" icone="user">O pedido</Titulo><div className="fr-pedido">{t.pedido}</div></section>
        <dl className="fr-ficha">
          <div><Rotulo como="dt" icone="terminal">Agente</Rotulo><dd><MotorLogo a={t.agente} size={14} mudo />{NOME_FROTA[t.agente]}</dd>{!!t.jaFez?.length && <dd className="fr-antes" title={`Antes: ${t.jaFez.map((a) => NOME_FROTA[a]).join(', ')}`}><small>Antes</small>{t.jaFez.map((a) => <MotorLogo key={a} a={a} size={13} />)}</dd>}</div>
          <div><Rotulo como="dt" icone="folder">Projeto</Rotulo><dd>{t.projeto}</dd></div>
          <div><Rotulo como="dt" icone="git-branch">{t.juntada ? 'Juntada em' : 'Vai para'}</Rotulo><dd>{t.base}</dd></div>
          <div><Rotulo como="dt" icone="clock">Criada</Rotulo><dd>{tempoCurto(agora - t.criada) === 'agora' ? 'agora' : `há ${tempoCurto(agora - t.criada)}`}</dd></div>
        </dl>
        {!t.juntada && <ChaveConserto raiz={t.raiz} exemplo={t.exemplo} marca={t.confere?.estado} />}
        {!t.exemplo && <SemPerguntar raiz={t.raiz} marca={t.permissao?.id ?? ''} />}
        <div className="fr-botoes fr-abrir">
          {!t.juntada && !t.exemplo && <button className="btn sm g" onClick={() => void abrirPasta(t)}><Icon name="folder" size={13} />Abrir a cópia no computador</button>}
          {(s.id === 'revisar' || s.id === 'quebrou') && <button className="btn sm g" onClick={() => navigate('/ajuda#jeito-conferir')}><Icon name="route" size={13} />Como conferir sem programar</button>}
        </div>
      </div>}
      {vista === 'conversa' && <ConversaTarefa key={t.id} t={t} agora={agora} quem={quem} onTerminal={abas.some(([a]) => a === 'terminal') ? () => setAba('terminal') : undefined} />}
      {vista === 'mudancas' && <Mudancas t={t} inicial={ver || (arquivo === '*' ? '' : arquivo)} />}
      {vista === 'terminal' && <div className="fr-term nodrag">
        {s.id === 'confianca' && <p className="fr-aviso">Responda aqui se você confia nesta pasta: setas para escolher, Enter para confirmar. {t.agente === 'codex' ? 'O Codex pergunta também sobre os avisos que ele manda ao trama (“hooks”). ' : ''}É só na primeira vez deste projeto.</p>}
        {s.id === 'conta' && <div className="fr-aviso"><p><b>{s.texto} do {NOME_FROTA[t.agente]}.</b> {COMO_ENTRAR[t.agente] ?? 'Entre aqui embaixo.'} É só uma vez.</p>{seguirCom}</div>}
        {(s.id === 'ferramentas' || s.id === 'comeco') && <p className="fr-aviso">{s.nota}</p>}
        {s.id === 'pergunta' && <p className="fr-aviso">{t.pergunta || 'O agente fez uma pergunta.'} Responda aqui no terminal.</p>}
        <div className="term-box fr-xterm"><Suspense fallback={null}><XTerm id={`frota-${t.id}`} fontSize={letraDoTerminal(letra)} /></Suspense></div>
      </div>}
      {!t.exemplo && <Rodape t={t} trabalhando={trabalhando} revisar={s.id === 'revisar' || (/^(?:interrompida|conferencia|quebrou)$/.test(s.id) && t.mudou.arquivos > 0)} meio={s.id !== 'revisar'} fala={!t.juntada && s.coluna === 'revisao' && vista !== 'conversa'} quem={quem} indo={indo} fazer={fazer} />}
    </>
  );
}

/** O tamanho da letra dos cartões de tarefa: três tamanhos, e a escolha vale para todos. */
function Letra() {
  const letra = useGosto((g) => g.letra), por = useGosto((g) => g.porLetra);
  return <div className="fr-letra nodrag" role="group" aria-label="Tamanho da letra">{LETRAS.map((x) => <button key={x.id} type="button" className={letra === x.id ? 'on' : ''} aria-pressed={letra === x.id} aria-label={`Letra ${x.nome.toLowerCase()}`} title={`Letra ${x.nome.toLowerCase()}`} data-letra={x.id} onClick={() => por(x.id)}>A</button>)}</div>;
}

/** `meio`: o agente parou no meio, ou a conferência não terminou ou falhou. Dá para juntar o que há, mas o caminho em destaque é outro. `fala`: com o campo de ajuste (na conversa, quem fala é o campo dela). */
function Rodape({ t, trabalhando, revisar, meio, fala, quem, indo, fazer }: { t: TarefaFrota; trabalhando: boolean; revisar: boolean; meio: boolean; fala: boolean; quem: ParaQuem; indo: boolean; fazer: (fn: (t: TarefaFrota) => Promise<unknown>) => Promise<void> }) {
  const chave = `ajuste:${t.id}`, [texto, setTexto] = useRascunho(chave);
  const lendo = useLendo(t), { para, setPara, passa } = quem;
  const enviar = () => { const x = pedidoDe(texto); if (x || passa) void fazer(async (y) => { if (await (passa ? passar(y, para, x) : mandar(y, x))) enviado(chave, texto); }); };
  return (
    <footer className="fr-rodape nodrag">
      {fala && <div className="fr-ajuste">
        <textarea className="field" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={passa ? `O ${NOME_FROTA[para]} lê o pedido e o que já foi feito. Quer dizer mais alguma coisa?` : 'Quer algum ajuste? Escreva aqui.'} aria-label="Pedir ajuste ao agente" onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); enviar(); } }} />
        <div className="fr-para">
          <SeletorAgente agente={para} onEscolher={setPara} label="Quem continua a tarefa" disabled={indo} />
          <button className={`btn${passa ? ' p' : ''}`} disabled={indo || !(passa || pedidoDe(texto))} onClick={enviar}><Icon name={passa ? 'arrow' : 'send'} size={13} />{passa ? 'Passar tarefa' : 'Pedir ajuste'}</button>
        </div>
      </div>}
      <div className="fr-botoes">
        {t.juntada ? <button className="btn g" disabled={indo} onClick={() => void fazer(descartar)}>Tirar do quadro</button> : <>
          <button className="btn g perigo" disabled={indo} onClick={() => void fazer(descartar)}><Icon name="trash" size={13} />Descartar</button>
          {t.viva && <button className="btn" disabled={indo} onClick={() => void fazer(parar)}><Icon name="stop" size={12} />{trabalhando ? 'Parar' : 'Fechar agente'}</button>}
          {revisar && <button className="btn" disabled={indo || lendo} onClick={() => conferir(t)}><Icon name="spark" size={13} />{lendo ? 'IA conferindo…' : 'Conferir com a IA'}</button>}
          {revisar && <button className={`btn${meio || passa ? '' : ' p'}`} disabled={indo} onClick={() => void fazer(juntar)}><Icon name="git-merge" size={14} />{indo ? 'Um instante…' : 'Juntar ao projeto'}</button>}
        </>}
      </div>
    </footer>
  );
}

/**
 * O que mudou num arquivo, relido a cada mudança do agente. A leitura nova troca a antiga no lugar: a tela só volta a
 * "Abrindo…" quando muda o arquivo ou a tarefa, senão quem está lendo perderia a linha a cada passo do agente.
 */
export function useDiff(t: TarefaFrota | undefined, arquivo: string, parado = false): { texto: string | null; erro: string } {
  const de = `${t?.id}|${arquivo}`, marca = `${t?.retrato ?? ''}-${t?.juntada?.commit ?? ''}`, id = t?.id, exemplo = t?.exemplo;
  const [x, setX] = useState<{ de: string; texto: string | null; erro: string }>({ de: '', texto: null, erro: '' });
  useEffect(() => {
    if (!id || exemplo || !arquivo || parado) return;
    let vale = true;
    desktop?.frota?.diff(id, arquivo).then((texto) => { if (vale) setX({ de, texto, erro: '' }); }, (e) => { if (vale) setX({ de, texto: null, erro: fraseDoErro(e, 'ler este arquivo') }); });
    return () => { vale = false; };
  }, [id, exemplo, arquivo, de, marca, parado]);
  return x.de === de ? x : { texto: null, erro: '' };
}
/** As linhas que mudaram. `exemplo`: o arquivo da demonstração, que não existe de verdade. */
export function Diff({ texto, erro, exemplo }: { texto: string | null; erro?: string; exemplo?: string }) {
  const x = exemplo ? diffExemplo(exemplo) : texto;
  if (erro) return <span className="d" role="alert">{erro}</span>;
  if (x == null) return <span>Abrindo…</span>;
  const l = linhasDoDiff(x);
  return l.length ? <>{l.map((y, i) => <span key={i} className={y.tipo}>{y.texto || ' '}</span>)}</> : <span>{semLinhas(x)}</span>;
}

function Mudancas({ t, inicial }: { t: TarefaFrota; inicial: string }) {
  const [l, setL] = useState<ArquivoFrota[] | null>(null);
  const [aberto, setAberto] = useState(inicial);
  useEffect(() => { if (inicial) setAberto(inicial); }, [inicial]);
  const [erro, setErro] = useState(''), lido = useDiff(t, aberto);
  const abrirSo = useContext(AbrirArquivo);
  const chave = `${t.retrato ?? ''}-${t.juntada?.commit ?? ''}`;
  useEffect(() => {
    if (t.exemplo || !desktop?.frota) { setL(t.arquivos ?? []); return; }
    let vale = true;
    desktop.frota.arquivos(t.id).then((x) => { if (vale) { setL(x); setErro(''); } }, (e) => { if (vale) { setL([]); setErro(fraseDoErro(e, 'ler as mudanças')); } });
    return () => { vale = false; };
  }, [t.id, t.exemplo, t.arquivos, chave]);
  return (
    <div className="fr-corpo nowheel nodrag">
      {erro && <p className="fr-erro" role="alert">{erro}</p>}
      {t.exemplo ? <p className="fr-dica">No app para computador, tocar no arquivo mostra cada linha que mudou.</p> : l && !l.length && !erro ? <p className="fr-dica">Nenhum arquivo mudou até agora.</p> : null}
      <ul className="fr-arqs">
        {l?.map((a) => (
          <li key={a.arquivo}>
            <button aria-expanded={aberto === a.arquivo} onClick={() => setAberto(aberto === a.arquivo ? '' : a.arquivo)}><Icon name={aberto === a.arquivo ? 'chev-d' : 'chev-r'} size={13} /><code className="ell" title={a.arquivo}>{a.arquivo}</code>{a.novo && <span className="tag">novo</span>}<Linhas mais={a.mais} menos={a.menos} /></button>
            {abrirSo && <button className="btn g i fr-so" onClick={() => abrirSo(t, a.arquivo)} aria-label={`Abrir ${a.arquivo} numa janela`} title="Abrir numa janela"><Icon name="open" size={13} /></button>}
            {aberto === a.arquivo && <pre className="fr-diff nowheel" tabIndex={0}><Diff exemplo={t.exemplo ? a.arquivo : ''} {...lido} /></pre>}
          </li>
        ))}
      </ul>
    </div>
  );
}
