/**
 * A conversa de uma tarefa (0.41): o que a pessoa pediu, o que cada agente fez e o que ele respondeu, em balões. O que ele
 * fez fica num fio, com um nó por passo. Quem guarda é o trama: fechar o app, trocar de agente e juntar não apagam nada.
 * 0.42.1: dá para falar com o agente por aqui. Com ele parado, o recado vai na hora. Com ele trabalhando, espera numa
 * fila e vai sozinho quando a vez acaba (as regras estão em src/data/frotaFala.ts). Quem trabalha aparece se mexendo.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { desktop, type AgenteFrota, type FalaFrota, type PassoFrota, type TarefaFrota } from '../../platform';
import { NOME_FROTA } from '../../data/agentesFrota';
import { conferindoAgora } from '../../data/conserto';
import { situacao } from '../../data/frota';
import { dizPasso } from '../../data/frotaDentro';
import { falasDoExemplo, FIM, naVez, quando, vezAberta } from '../../data/frotaConversa';
import { MAX_FILA, MAX_RECADO, ondeVai, type OndeVai } from '../../data/frotaFala';
import { entregarFila, porNaFila, tirarDaFila, useEntregue, useFilaDe, useFilaIndo, viuEntregue } from '../../data/frotaFilaStore';
import { pedidoDe } from '../../data/frotaPorDentro';
import { enviado, useRascunho } from '../../data/rascunhos';
import { fraseDoErro } from '../../data/voz';
import { Icon } from '../ui';
import { Markdown } from '../Markdown';
import { Carregando, Ponto } from '../MarcaMotion';
import { MotorLogo } from '../NoveloUI';
import { AgenteVivo } from '../AgenteVivo';
import { EsqueletoConversa } from '../agentes/Esqueleto';
import { Titulo } from '../Titulo';
import { Permissao } from './CartaoTarefa';
import { LinhaDoTrama, TramaAgora } from './Conferencia';
import { useAltura } from './Comando';
import { passar } from './acoes';
import { ICONE_PASSO } from './passos';
import { SeletorAgente, type ParaQuem } from './QuemFaz';
import '../../styles/frota-conversa.css';

const A_VISTA = 6;
/** O que o agente fez, um nó por passo. Muitos passos ficam dobrados. */
function Fez({ passos, vivo }: { passos: PassoFrota[]; vivo?: boolean }) {
  const [tudo, setTudo] = useState(false);
  if (!passos.length) return null;
  const l = tudo || passos.length <= A_VISTA + 1 ? passos : passos.slice(-A_VISTA), fora = passos.length - l.length;
  return (
    <ul className={`fcv-fez${vivo ? ' vivo' : ''}`} aria-label="O que o agente fez">
      {fora > 0 && <li className="mais"><button onClick={() => setTudo(true)}>Mais {fora} passos antes</button></li>}
      {l.map((p, i) => {
        const ruim = p.ok === false, agora = vivo && i === l.length - 1, nome = p.alvo.slice(p.tipo === 'leu' || p.tipo === 'editou' ? p.alvo.lastIndexOf('/') + 1 : 0);
        return <li key={i} className={`${ruim ? 'ruim' : ''}${agora ? ' agora' : ''}`} title={p.alvo || undefined}><i><Icon name={ruim ? 'alert' : ICONE_PASSO[p.tipo]} size={11} /></i><b>{dizPasso(p, agora)}</b>{nome && <code className="ell">{nome}</code>}</li>;
      })}
    </ul>
  );
}
/** `vivo`: é a vez dele agora, e o ícone se mexe. `novo`: chegou com a conversa aberta, e entra devagar. */
function Agente({ quem, hora, vivo, novo, children }: { quem: AgenteFrota; hora?: string; vivo?: boolean; novo?: boolean; children: React.ReactNode }) {
  return <li className={`fcv-fala agente${vivo ? ' viva' : ''}${novo ? ' fcv-novo' : ''}`}><span className="fcv-logo">{vivo ? <AgenteVivo a={quem} size={20} /> : <MotorLogo a={quem} size={17} mudo />}</span><div><header><b>{NOME_FROTA[quem] ?? quem}</b>{hora && <time>{hora}</time>}</header>{children}</div></li>;
}
/** Um balão da pessoa que ainda não é da conversa guardada: na fila, a caminho ou recém-entregue. `calado`: o motivo é o mesmo do balão de cima, e não se repete. */
function Meu({ texto, estado, erro, calado, children }: { texto: string; estado: string; erro?: string; calado?: boolean; children?: React.ReactNode }) {
  return (
    <li className={`fcv-fala voce fcv-novo${estado === 'agora' ? '' : ' espera'}${erro ? ' ruim' : ''}`}>
      <div>
        <header><b>Você</b><time>{estado === 'enviando' ? <><Ponto jeito="pula" tam={6} />enviando</> : estado}</time>{children}</header>
        <div className="fcv-balao">{texto}</div>
        {erro && !calado && <p className="fcv-fim ruim" role="alert"><Icon name="alert" size={13} />{erro}</p>}
      </div>
    </li>
  );
}

const NOTA: Partial<Record<OndeVai, (nome: string) => string>> = {
  fila: (n) => `Vai quando o ${n} terminar a vez.`,
  terminal: (n) => `O ${n} espera uma resposta no terminal.`,
  exemplo: () => 'No app para computador, você conversa com o agente por aqui.',
};
/** O campo de recado. Enter manda, Shift+Enter quebra a linha. O rascunho é o mesmo do "Pedir ajuste" do rodapé. */
function Compor({ t, onde, quem, onTerminal }: { t: TarefaFrota; onde: OndeVai; quem: ParaQuem; onTerminal?: () => void }) {
  const chave = `ajuste:${t.id}`, [texto, setTexto] = useRascunho(chave), campo = useAltura(texto);
  const { para, setPara } = quem, passa = quem.passa && onde === 'agora', nome = NOME_FROTA[t.agente] ?? t.agente;
  const indo = useFilaIndo(t.id), naFila = useFilaDe(t.id), cheia = naFila.length >= MAX_FILA, falhou = naFila.some((r) => r.erro);
  const [ocupado, setOcupado] = useState(false), [aviso, setAviso] = useState('');
  useEffect(() => { setAviso(''); }, [onde, t.id]);
  const x = pedidoDe(texto), fala = onde === 'agora' || onde === 'fila', trava = ocupado || !!indo;
  // quem mandou pelo botão continua escrevendo: o foco volta ao campo, a não ser que a pessoa já esteja em outro lugar
  const aoCampo = () => { const c = campo.current, em = document.activeElement; if (c && (!em || em === document.body || c.form?.contains(em))) c.focus(); };
  const enviar = async () => {
    if (trava || !fala) return;
    setAviso('');
    try {
      // quem assume lê também o que estava esperando na fila (acoes.ts)
      if (passa) { setOcupado(true); if (await passar(t, para, x)) enviado(chave, texto); setOcupado(false); return; }
      if (!x) return;
      if (onde === 'fila') { if (porNaFila(t.id, x)) enviado(chave, texto); else setAviso(`A fila já tem ${MAX_FILA} recados. Tire um, ou espere o agente ler.`); return; }
      // parado: vai agora, junto com o que ficou esperando. O recado aparece na conversa na mesma hora.
      const entrou = porNaFila(t.id, x); if (entrou) enviado(chave, texto);
      setOcupado(true); const r = await entregarFila(t.id, entrou ? '' : x); setOcupado(false);
      if (r.ok) { if (!entrou && r.novo !== 'fora') enviado(chave, texto); } else if (r.erro && !entrou) setAviso(r.erro);
    } finally { aoCampo(); }
  };
  const nota = aviso || (onde === 'fila' ? (cheia ? `A fila está cheia (${MAX_FILA} recados).` : falhou ? `Um recado não foi entregue. Mande de novo quando o ${nome} terminar a vez.` : '') : '') || NOTA[onde]?.(nome) || (onde === 'agora' && conferindoAgora(t) ? 'Enviar agora interrompe a conferência.' : '');
  return (
    <form className="fcv-compor nodrag nowheel" data-onde={onde} data-caixa-foco onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
      <textarea ref={campo} rows={1} value={texto} maxLength={MAX_RECADO} disabled={!fala} onChange={(e) => setTexto(e.target.value)} aria-label="Escrever para o agente"
        placeholder={passa ? `O ${NOME_FROTA[para]} lê o pedido e o que já foi feito. Quer dizer mais alguma coisa?` : onde === 'fila' ? 'Escreva o próximo recado…' : `Escreva para o ${nome}…`}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar(); } }} />
      <div className="fcv-compor-barra">
        {onde === 'agora' && <SeletorAgente agente={para} onEscolher={setPara} label="Quem continua a tarefa" disabled={trava} />}
        {nota ? <p className={`fcv-compor-nota${aviso ? ' ruim' : ''}`} role={aviso ? 'alert' : undefined}>{nota}</p> : <span className="grow" />}
        {onde === 'terminal' && onTerminal && <button type="button" className="btn sm" onClick={onTerminal}><Icon name="terminal" size={13} />Abrir o terminal</button>}
        {onde === 'fila' && <button type="submit" className="btn sm" disabled={!x || cheia}><Icon name="clock" size={13} />Pôr na fila</button>}
        {onde === 'agora' && (passa
          ? <button type="submit" className="btn p sm" disabled={trava}><Icon name="arrow" size={13} />Passar tarefa</button>
          : <button type="submit" className="btn p i fcv-envia" disabled={trava || !x} aria-label="Enviar" title="Enviar (Enter)"><Icon name="send" size={15} /></button>)}
      </div>
    </form>
  );
}

/** `quem`: para quem vai o recado (o agente da tarefa, ou outro que assume). `onTerminal`: abre o terminal da tarefa, quando há. */
export function ConversaTarefa({ t, agora, quem, onTerminal }: { t: TarefaFrota; agora: number; quem: ParaQuem; onTerminal?: () => void }) {
  const [l, setL] = useState<FalaFrota[] | null>(t.exemplo ? falasDoExemplo(t) : null), [erro, setErro] = useState(''), [demora, setDemora] = useState(false);
  useEffect(() => {
    if (t.exemplo || !desktop?.frota) { setL(falasDoExemplo(t)); return; }
    let vale = true;
    desktop.frota.conversa(t.id).then((x) => { if (vale) { setL(x); setErro(''); } }, (e) => { if (vale) setErro(fraseDoErro(e, 'abrir a conversa')); });
    return () => { vale = false; };
  }, [t.id, t.falas, t.exemplo, t.resposta, t.exemplo && t.confere]); // eslint-disable-line react-hooks/exhaustive-deps -- no exemplo, o fim da conferência também é uma fala
  // só mostra que está abrindo se demorar: uma conversa que chega logo não pisca
  useEffect(() => { const h = window.setTimeout(() => setDemora(true), 260); return () => window.clearTimeout(h); }, []);
  const s = situacao(t, agora), onde = ondeVai(t, s), nome = NOME_FROTA[t.agente] ?? t.agente;
  // o ícone só se mexe com o agente trabalhando de fato: esperando a pessoa (permissão, pergunta no terminal), ele fica parado
  const trabalha = onde === 'fila' && !t.permissao;
  // o passo que espera a permissão aparece no próprio pedido, e não duas vezes
  const vez = naVez(t), passos = vez ? vezAberta(t.passos).filter((p) => !(t.permissao && p.pediu && p.ok === undefined)) : [], caixa = useRef<HTMLDivElement>(null), noFim = useRef(true);
  /* ---------- o que a pessoa escreveu e a conversa guardada ainda não mostra ---------- */
  const fila = useFilaDe(t.id), indo = useFilaIndo(t.id), entregue = useEntregue(t.id);
  // o balão de verdade chegou quando a conversa tem uma fala da pessoa feita depois de o recado sair
  const chegou = !!entregue && (agora - entregue.em > 20_000 || !!l?.some((f) => f.de === 'voce' && f.em >= entregue.em - 2000));
  useEffect(() => { if (chegou) viuEntregue(t.id); }, [chegou, t.id]);
  const esperando = fila.filter((r) => !indo?.ns.includes(r.n));
  const [mandando, setMandando] = useState(false);
  const mandarFila = async () => { setMandando(true); await entregarFila(t.id); setMandando(false); };
  // tirado pelo teclado, o botão some: o foco vai para o campo de recado (ou para a conversa, se não há campo), e não para o vazio
  const tirar = (n: number) => { tirarDaFila(t.id, n); const c = caixa.current; (c?.parentElement?.querySelector<HTMLTextAreaElement>('.fcv-compor textarea:not(:disabled)') ?? c)?.focus(); };
  // tarefa que já está no projeto não tem mais para quem mandar
  const espera = onde === 'pronta' ? 'não enviado' : 'na fila';
  /* ---------- quem chega com a conversa aberta entra devagar ---------- */
  const [desde, setDesde] = useState<number | null>(null);
  useEffect(() => { if (l) setDesde((d) => d ?? l.length); }, [l]);
  const novo = (i: number) => desde !== null && i >= desde;
  // quem está no fim acompanha a conversa; quem subiu para reler não é puxado de volta
  const [subiu, setSubiu] = useState(false), medido = useRef({ h: 0, c: 0 });
  const rolou = (c: HTMLDivElement) => {
    const fim = c.scrollHeight - c.scrollTop - c.clientHeight < 60;
    // o tamanho mudou e a conta de baixo ainda não rodou: longe do fim agora não é a pessoa subindo para reler
    if (!fim && (c.scrollHeight !== medido.current.h || c.clientHeight !== medido.current.c)) return;
    noFim.current = fim; if (fim === subiu) setSubiu(!fim);
  };
  const aoFim = () => { const c = caixa.current; if (c) { c.scrollTop = c.scrollHeight; noFim.current = true; setSubiu(false); } };
  useLayoutEffect(() => { const c = caixa.current; if (c && noFim.current) c.scrollTop = c.scrollHeight; }, [l, passos.length, t.atividade, fila.length, indo, entregue]);
  // o botão de voltar ao fim e o aviso de erro são desta conversa e podem mudar a altura sem o olho de baixo ver: a medida acompanha. Sem isso, a rolagem
  // seguinte da pessoa parecia mudança de tamanho, e quem subia para reler era puxado de volta. Só nessas duas horas: com o cartão sendo esticado, quem mede é o olho
  useLayoutEffect(() => { const c = caixa.current; if (c) medido.current = { h: c.scrollHeight, c: c.clientHeight }; }, [subiu, erro]);
  // o cartão esticou, a letra mudou ou o campo de recado cresceu: quem estava no fim continua no fim
  useEffect(() => {
    const c = caixa.current; if (!c || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { if (noFim.current) c.scrollTop = c.scrollHeight; medido.current = { h: c.scrollHeight, c: c.clientHeight }; }), dentro = c.querySelector('ol');
    ro.observe(c); if (dentro) ro.observe(dentro);
    return () => ro.disconnect();
  }, []);
  return (
    <>
      <div className="fr-corpo fcv nowheel nodrag" ref={caixa} tabIndex={0} onScroll={(e) => rolou(e.currentTarget)}>
        {erro && <p className="fr-erro" role="alert">{erro}</p>}
        {!l && !erro && demora && <EsqueletoConversa n={3} />}
        <ol aria-label="Conversa da tarefa">
          {l?.map((f, i) => (f.de === 'trama' && f.oque && f.oque !== 'passou' ? <LinhaDoTrama key={i} f={f} t={t} hora={quando(f.em, agora)} novo={novo(i)} /> : f.de === 'trama'
            ? <li key={i} className={`fcv-passou${novo(i) ? ' fcv-novo' : ''}`}><MotorLogo a={f.quem ?? t.agente} size={14} mudo /><span>O {NOME_FROTA[f.quem ?? t.agente]} assumiu a tarefa</span></li>
            : f.de === 'voce'
              ? <li key={i} className={`fcv-fala voce${novo(i) ? ' fcv-novo' : ''}`}><div><header><b>Você</b><time>{quando(f.em, agora)}</time></header><div className="fcv-balao">{f.texto}</div></div></li>
              : <Agente key={i} quem={f.quem ?? t.agente} hora={quando(f.em, agora)} novo={novo(i)}>
                <Fez passos={(f.passos ?? []) as PassoFrota[]} />
                {f.texto && <div className="fcv-balao"><Markdown text={f.texto} /></div>}
                {f.fim && f.fim !== 'terminou' && <p className={`fcv-fim${f.fim === 'falhou' ? ' ruim' : ''}`}><Icon name={f.fim === 'falhou' ? 'alert' : 'pause'} size={13} />{f.motivo || FIM[f.fim]}</p>}
              </Agente>))}
          {l && <TramaAgora t={t} />}
          {entregue && !chegou && <Meu texto={entregue.texto} estado="agora" />}
          {vez && l && <Agente quem={t.agente} vivo={trabalha}><Fez passos={passos} vivo={!t.permissao} />{t.permissao ? <section className="fcv-pede"><Titulo tom="atencao" icone="lock">Pede para {t.permissao.oque}</Titulo><Permissao t={t} /></section> : !passos.length && <p className="fcv-fim fcv-pensa"><Carregando tam="p" texto={t.atividade === 'abrindo' ? 'Abrindo…' : t.passos?.at(-1)?.tipo === 'segue' ? `${t.fazendo || 'Esperando os ajudantes'}…` : 'Pensando…'} /></p>}</Agente>}
          {indo && <Meu texto={indo.texto} estado="enviando" />}
          {esperando.map((r, i) => (
            <Meu key={r.n} texto={r.texto} estado={espera} erro={r.erro} calado={!!r.erro && esperando[i - 1]?.erro === r.erro}>
              {onde === 'agora' && i === 0 && !indo && <button type="button" className="fcv-acao" disabled={mandando} onClick={() => void mandarFila()}>Mandar agora</button>}
              <button type="button" className="fcv-acao" disabled={mandando} onClick={() => tirar(r.n)} aria-label={`Tirar da fila: ${r.texto.slice(0, 40)}`}>Tirar</button>
            </Meu>))}
        </ol>
        {subiu && <button type="button" className="fcv-desce" onClick={aoFim}><Icon name="chev-d" size={13} />Ir para o fim</button>}
      </div>
      {onde !== 'pronta' && <Compor key={t.id} t={t} onde={onde} quem={quem} onTerminal={onTerminal} />}
      <span className="fcv-sr" role="status">{!esperando.length ? '' : onde === 'pronta' ? (esperando.length === 1 ? '1 recado não foi enviado.' : `${esperando.length} recados não foram enviados.`) : `${esperando.length} ${esperando.length === 1 ? 'recado' : 'recados'} na fila para o ${nome}.`}</span>
    </>
  );
}
