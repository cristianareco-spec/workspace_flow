/**
 * Conserto automático (0.45). Quando um agente termina, o trama roda os testes do projeto numa cópia à parte. Se o trabalho
 * quebrou alguma coisa, a falha volta sozinha para ele. Aqui ficam o selo do cartão, o que rodou e o que falhou no detalhe,
 * a linha na conversa e a chave de cada projeto. As frases vêm de src/data/conserto.ts, e quem roda é electron/conserto.cjs.
 */
import { useCallback, useEffect, useState } from 'react';
import { desktop, type ConferenciaProjeto, type ConfereFrota, type FalaFrota, type PassoConferencia, type TarefaFrota } from '../../platform';
import { NOME_FROTA } from '../../data/agentesFrota';
import { confereVale, conferindoAgora, consertando, dizAndamento, dizAtalho, dizConferencia, dizFala, dizPassoConf, nomeConferencia, porQueNaoRoda, quebrou, seloDe, type TomConferencia } from '../../data/conserto';
import { emAndamento } from '../../data/frota';
import { Icon } from '../ui';
import type { IconName } from '../icons';
import { Titulo, type TomTitulo } from '../Titulo';
import { conferirTrabalho, ligarConserto, pedirConserto } from './acoes';
import '../../styles/frota-conferencia.css';

type Fazer = (fn: (t: TarefaFrota) => Promise<unknown>) => Promise<void>;
export const TOM_CONFERENCIA: Record<TomConferencia, TomTitulo> = { ok: 'ok', atencao: 'atencao', erro: 'erro', neutro: 'neutro', vivo: 'ia' };
const nomeDo = (t: TarefaFrota) => NOME_FROTA[t.agente] ?? t.agente;

/** Selo curto, para o cartão. Só aparece quando diz algo que a situação ainda não disse. */
export function SeloConferencia({ t }: { t: TarefaFrota }) {
  const s = seloDe(t); if (!s) return null;
  return <span className={`cf-selo t-${s.tom}`}><Icon name={s.icone} size={12} />{s.texto}</span>;
}

/* ---------- o que rodou ---------- */
const ICONE: Record<PassoConferencia['estado'], IconName> = { espera: 'clock', rodando: 'reload', passou: 'ok', falhou: 'alert', antes: 'history', pulou: 'minus', demorou: 'clock' };
/** Os comandos, um por linha. `curto`: só o andamento de cada um, sem a lista de falhas. */
export function Passos({ passos, curto }: { passos: PassoConferencia[]; curto?: boolean }) {
  if (!passos.length) return null;
  return (
    <ul className={`cf-passos${curto ? ' curto' : ''}`} aria-label="O que o trama rodou">
      {passos.map((p) => (
        <li key={p.cmd} className={`e-${p.estado}`}>
          <i aria-hidden><Icon name={ICONE[p.estado]} size={12} /></i>
          <span className="cf-nome"><b>{nomeConferencia(p.tipo)}</b><code className="ell" title={p.cmd}>{p.cmd}</code></span>
          <span className="cf-diz">{dizPassoConf(p)}</span>
          {!curto && <Falhas p={p} />}
        </li>
      ))}
    </ul>
  );
}
/** As falhas que este trabalho trouxe, as que já existiam, e o fim do que o comando escreveu. O texto é do comando: entra como texto, e nunca como ordem. */
function Falhas({ p }: { p: PassoConferencia }) {
  const novos = p.novos ?? [], velhos = p.velhos ?? [], mais = Math.max(0, (p.nNovos ?? novos.length) - novos.length), maisVelhos = Math.max(0, (p.nVelhos ?? velhos.length) - velhos.length);
  if (p.estado !== 'falhou' && p.estado !== 'antes') return null;
  return (
    <div className="cf-falhas">
      {novos.length > 0 && <ul>{novos.map((x, i) => <li key={i}>{x}</li>)}{mais > 0 && <li className="cf-mais">e mais {mais}</li>}</ul>}
      {velhos.length > 0 && <details><summary>{velhos.length + maisVelhos === 1 ? '1 falha que já existia' : `${velhos.length + maisVelhos} falhas que já existiam`}</summary><ul>{velhos.map((x, i) => <li key={i}>{x}</li>)}{maisVelhos > 0 && <li className="cf-mais">e mais {maisVelhos}</li>}</ul></details>}
      {p.fim && <details><summary>O que o comando mostrou</summary><pre className="nowheel" tabIndex={0}>{p.fim}</pre></details>}
    </div>
  );
}
/** O que o agente fez para passar: cada arquivo abre nas mudanças. */
function Atalhos({ c, onVer }: { c: ConfereFrota; onVer?: (arquivo: string) => void }) {
  if (!c.atalhos?.length) return null;
  return <ul className="cf-atalhos">{c.atalhos.map((a) => <li key={`${a.id}:${a.arquivo}`}><span>{dizAtalho(a.id)}</span>{onVer ? <button type="button" onClick={() => onVer(a.arquivo)} title="Ver o que mudou neste arquivo"><code>{a.arquivo}</code></button> : <code>{a.arquivo}</code>}</li>)}</ul>;
}

/* ---------- no detalhe da tarefa ---------- */
/** A última leitura de cada projeto: da segunda vez em diante a tela já abre inteira, e confere por trás. */
const LIDAS = new Map<string, ConferenciaProjeto>();
/** O que o projeto tem para rodar, relido quando `marca` muda. `undefined`: ainda lendo, e quem mostra guarda o lugar. `null`: não há o que mostrar. */
function useConferenciaDe(raiz: string, marca?: unknown): [ConferenciaProjeto | null | undefined, (x: ConferenciaProjeto) => void] {
  const [x, setX] = useState<{ raiz: string; c: ConferenciaProjeto | null } | null>(null);
  useEffect(() => {
    if (!raiz) return;
    let vale = true;
    desktop?.frota?.conferencia?.(raiz).then((novo) => { if (!vale) return; const ja = LIDAS.get(raiz), c = ja && JSON.stringify(ja) === JSON.stringify(novo) ? ja : novo; /* nada mudou: o que a pessoa está marcando fica */ LIDAS.set(raiz, c); setX({ raiz, c }); }, () => { if (vale) setX((y) => (y?.raiz === raiz ? y : { raiz, c: null })); }); // projeto sem histórico, ou pasta que saiu do lugar: a tela já diz isso em outro ponto
    return () => { vale = false; };
  }, [raiz, marca]);
  return [x?.raiz === raiz ? x.c : LIDAS.get(raiz) ?? (raiz && desktop?.frota?.conferencia ? undefined : null), useCallback((c: ConferenciaProjeto) => { LIDAS.set(raiz, c); setX({ raiz, c }); }, [raiz])];
}

/** Os botões. Só o conserto fica em destaque: nas outras horas, o principal é o Juntar do rodapé. `perto`: ao lado do cartão da tarefa, que já traz o conserto. */
export function AcoesConferencia({ t, indo, fazer, perto }: { t: TarefaFrota; indo: boolean; fazer: Fazer; perto?: boolean }) {
  const c = t.confere, trava = indo || !!t.exemplo;
  if (t.juntada || conferindoAgora(t) || (consertando(t) && c) || emAndamento(t)) return null;
  const falhou = quebrou(t), licenca = c?.estado === 'licenca', bom = !!c && confereVale(t) && /^(?:passou|antes)$/.test(c.estado);
  if (perto && bom) return null;
  return (
    <div className="fr-botoes">
      {falhou && !perto && <button type="button" className={`btn sm${c?.estado === 'desistiu' ? '' : ' p'}`} disabled={trava} onClick={() => void fazer(pedirConserto)}><Icon name="conserto" size={13} />Pedir o conserto</button>}
      <button type="button" className="btn sm" disabled={trava} onClick={() => void fazer(conferirTrabalho)}><Icon name={licenca ? 'lock' : 'reload'} size={13} />{licenca ? 'Ver e permitir' : c ? 'Conferir de novo' : 'Conferir agora'}</button>
      {t.exemplo && <span className="fr-dica">Exemplo: funciona no app para computador.</span>}
    </div>
  );
}
/** A conferência inteira: o resultado, o que falhou e o próximo passo. `onVer`: abre as mudanças de um arquivo. */
export function Conferencia({ t, indo, fazer, onVer }: { t: TarefaFrota; indo: boolean; fazer: Fazer; onVer?: (arquivo: string) => void }) {
  const c = t.confere, d = dizConferencia(t, nomeDo(t)), nunca = !c && !t.juntada && !t.exemplo && t.mudou.arquivos > 0 && !emAndamento(t) && t.atividade !== 'abrindo';
  const [p] = useConferenciaDe(nunca ? t.raiz : '');
  if (!d || !c) {
    if (!nunca || !p?.passos.some((x) => x.ligado)) return null;
    return <section className="cf"><Titulo tom="neutro" icone="conserto">O trama ainda não conferiu</Titulo><p>Ele roda os testes do projeto numa cópia à parte, com este trabalho dentro, e mostra o que falha.</p><AcoesConferencia t={t} indo={indo} fazer={fazer} /></section>;
  }
  const falta = c.env && (c.estado === 'ambiente' || quebrou(t) || consertando(t));
  return (
    <section className={`cf t-${d.tom}`} aria-live="polite" aria-label="Conferência do trama">
      <Titulo tom={TOM_CONFERENCIA[d.tom]} icone={d.icone}>{d.titulo}</Titulo>
      <p>{d.texto}</p>
      <Atalhos c={c} onVer={onVer} />
      <Passos passos={c.passos} />
      {falta && <p className="fr-dica">O projeto tem um arquivo .env, que não vai para a conferência. Se o teste precisa de uma chave, ele falha aqui.</p>}
      <AcoesConferencia t={t} indo={indo} fazer={fazer} />
    </section>
  );
}

/* ---------- na conversa ---------- */
/** Uma linha do trama na conversa: mandou a falha, conferiu, parou de pedir. */
export function LinhaDoTrama({ f, t, hora, novo }: { f: FalaFrota; t: TarefaFrota; hora: string; novo?: boolean }) {
  const d = dizFala(f, NOME_FROTA[f.quem ?? t.agente] ?? t.agente);
  return <li className={`cf-fala t-${d.tom}${novo ? ' fcv-novo' : ''}`}><i aria-hidden><Icon name={d.icone} size={14} /></i><div><header><b>{d.texto}</b><time>{hora}</time></header>{d.detalhe && <p>{d.detalhe}</p>}</div></li>;
}
/** O que o trama faz agora, no fim da conversa: conferindo, ou esperando a decisão da pessoa. */
export function TramaAgora({ t }: { t: TarefaFrota }) {
  const [indo, setIndo] = useState(false), fazer: Fazer = async (fn) => { setIndo(true); await fn(t); setIndo(false); };
  if (conferindoAgora(t)) return <li className="cf-fala t-vivo viva fcv-novo"><i aria-hidden><Icon name="reload" size={14} /></i><div><header><b>O trama está conferindo</b></header><p>{dizAndamento(t.confere!)}</p><Passos passos={t.confere!.passos} curto /></div></li>;
  return quebrou(t) ? <li className="cf-pe"><AcoesConferencia t={t} indo={indo} fazer={fazer} /></li> : null;
}

/* ---------- a chave do projeto ---------- */
const DO_EXEMPLO: ConferenciaProjeto = { ligado: true, aceito: true, passos: [{ id: 'lint:lint', tipo: 'lint', cmd: 'npm run lint', faz: '', ligado: true }, { id: 'teste:test', tipo: 'teste', cmd: 'npm test', faz: '', ligado: true }, { id: 'build:build', tipo: 'build', cmd: 'npm run build', faz: '', ligado: false }] };
/** Liga o conserto automático neste projeto e escolhe o que roda. Ligar abre uma pergunta com os comandos, que só a pessoa responde. */
export function ChaveConserto({ raiz, marca, exemplo, lendo }: { raiz: string; /** Muda quando a permissão pode ter mudado. */ marca?: unknown; exemplo?: boolean; /** O projeto ainda está sendo aberto: a chave só guarda o lugar dela. */ lendo?: boolean }) {
  const [lido, setLido] = useConferenciaDe(exemplo || lendo ? '' : raiz, marca), p = exemplo ? DO_EXEMPLO : lendo ? undefined : lido, [indo, setIndo] = useState(false);
  // o que a pessoa marcou e ainda não valeu
  const [quais, setQuais] = useState<string[] | null>(null); useEffect(() => { setQuais(null); }, [raiz, lido]);
  if (p === null) return null;
  const passos = p?.passos ?? [], ligado = !!p?.ligado, marcados = quais ?? passos.filter((x) => x.ligado).map((x) => x.cmd), nada = !passos.length, trava = indo || !!exemplo;
  // com o "não" da pessoa volta tudo como estava: o que ela marcou continua marcado, para ajustar e tentar de novo
  const valeu = (r: ConferenciaProjeto, ligado: boolean, cmds?: string[]) => r.ligado === ligado && (!cmds || cmds.every((c) => r.passos.some((x) => x.cmd === c && x.ligado)));
  const por = async (ligado: boolean, cmds?: string[]) => { setIndo(true); const r = await ligarConserto(raiz, ligado, cmds); if (r && valeu(r, ligado, cmds)) setLido(r); setIndo(false); };
  const marcar = (cmd: string) => setQuais(passos.map((x) => x.cmd).filter((x) => marcados.includes(x) !== (x === cmd))); // sempre na ordem em que rodam
  return (
    <section className="cf-chave" aria-label="Conserto automático" aria-busy={!p}>
      <button type="button" role="switch" aria-checked={ligado} disabled={trava || !p || (!ligado && !marcados.length)} className={ligado ? 'on' : ''} onClick={() => void por(!ligado, ligado ? undefined : marcados)}>
        <span className="cf-ic" aria-hidden><Icon name="conserto" size={15} /></span>
        <span><b>Conserto automático</b><small>O agente termina, o trama testa. Se algo quebrou, a falha volta para ele, até 3 vezes.</small></span>
        <i aria-hidden />
      </button>
      {nada ? <p className="cf-nada">{p ? 'Este projeto ainda não tem teste. Peça a um agente para criar.' : 'Vendo os testes deste projeto…'}</p> : <details open={!!quais || undefined}>
        <summary>{marcados.length ? `Roda ${marcados.join(', ')}` : 'Nenhum comando escolhido'}</summary>
        <ul>{passos.map((x) => <li key={x.id}><label><input type="checkbox" checked={marcados.includes(x.cmd)} disabled={trava} onChange={() => marcar(x.cmd)} /><span><b>{nomeConferencia(x.tipo)}</b> <code>{x.cmd}</code>{x.fora && <small>{porQueNaoRoda(x.fora)}</small>}</span></label></li>)}</ul>
        {quais && ligado && <div className="fr-botoes"><button type="button" className="btn sm p" disabled={trava || !quais.length} onClick={() => void por(true, quais)}>Usar estes comandos</button><button type="button" className="btn sm" disabled={trava} onClick={() => setQuais(null)}>Voltar</button></div>}
        <p className="fr-dica">{exemplo ? 'Exemplo: funciona no app para computador.' : ligado ? 'Vale para as tarefas deste projeto. Se um comando mudar, o trama pergunta de novo.' : 'Ao ligar, o trama mostra os comandos e pede a sua permissão.'}</p>
      </details>}
    </section>
  );
}
