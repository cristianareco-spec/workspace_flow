/**
 * Conserto automático (0.45). Quando um agente termina, o trama roda os testes do projeto numa cópia à parte. Se o trabalho
 * quebrou alguma coisa, a falha volta sozinha para ele. Aqui ficam o selo do cartão, o que rodou e o que falhou no detalhe,
 * a linha na conversa e a chave de cada projeto. As frases vêm de src/data/conserto.ts, e quem roda é electron/conserto.cjs.
 */
import { useCallback, useEffect, useState } from 'react';
import { create } from 'zustand';
import { desktop, type ConferenciaProjeto, type ConfereFrota, type FalaFrota, type PassoConferencia, type TarefaFrota } from '../../platform';
import { NOME_FROTA } from '../../data/agentesFrota';
import { igualar } from '../../data/comecar';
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

/**
 * O que a pessoa acabou de usar some da tela, e o foco do teclado iria junto: sem ele, o Esc não fecha mais o painel. Usado como `ref`
 * no que some: o foco passa para o que ficou em volta. Quem já foi para outro lugar não é puxado de volta.
 */
function guardaFoco(e: HTMLElement | null) {
  if (!e) return;
  const volta: HTMLElement[] = []; for (let x = e.parentElement?.closest<HTMLElement>('[tabindex]'); x; x = x.parentElement?.closest<HTMLElement>('[tabindex]')) volta.push(x);
  return () => { if (e.contains(document.activeElement)) requestAnimationFrame(() => { const a = document.activeElement; if (!a || a === document.body) volta.find((x) => x.isConnected)?.focus({ preventScroll: true }); }); };
}
/** Botão que espera sem perder o foco: `disabled` o tiraria do teclado no meio da pergunta. */
function Botao({ trava, onClick, ...r }: React.ComponentProps<'button'> & { trava: boolean }) {
  return <button type="button" {...r} aria-disabled={trava || undefined} onClick={trava ? undefined : onClick} />;
}

/** Selo curto, para o cartão. Só aparece quando diz algo que a situação ainda não disse. */
export function SeloConferencia({ t }: { t: TarefaFrota }) {
  const s = seloDe(t); if (!s) return null;
  return <span className={`cf-selo t-${s.tom}`}><Icon name={s.icone} size={12} />{s.texto}</span>;
}

/* ---------- o que rodou ---------- */
const ICONE: Record<PassoConferencia['estado'], IconName> = { espera: 'clock', rodando: 'reload', passou: 'ok', falhou: 'alert', antes: 'history', duvida: 'alert', naodeu: 'alert', pulou: 'minus', demorou: 'clock' };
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
/** As falhas que este trabalho trouxe (ou que o trama não conseguiu comparar), as que já existiam, e o fim do que o comando escreveu. O texto é do comando: entra como texto, e nunca como ordem. */
function Falhas({ p }: { p: PassoConferencia }) {
  const vistas = p.estado === 'duvida' && p.vistas?.length ? p.vistas : null, novos = vistas ?? p.novos ?? [], velhos = p.velhos ?? [], mais = Math.max(0, ((vistas ? p.nVistas : p.nNovos) ?? novos.length) - novos.length), maisVelhos = Math.max(0, (p.nVelhos ?? velhos.length) - velhos.length);
  if (!/^(?:falhou|antes|duvida|naodeu)$/.test(p.estado) || !(novos.length || velhos.length || p.fim)) return null;
  return (
    <div className="cf-falhas" ref={guardaFoco}>
      {novos.length > 0 && <ul>{novos.map((x, i) => <li key={i}>{x}</li>)}{mais > 0 && <li className="cf-mais">e mais {mais}</li>}</ul>}
      {velhos.length > 0 && <details><summary>{velhos.length + maisVelhos === 1 ? '1 falha que já existia' : `${velhos.length + maisVelhos} falhas que já existiam`}</summary><ul>{velhos.map((x, i) => <li key={i}>{x}</li>)}{maisVelhos > 0 && <li className="cf-mais">e mais {maisVelhos}</li>}</ul></details>}
      {p.fim && <details><summary>O que o comando mostrou</summary><pre className="nowheel" tabIndex={0}>{p.fim}</pre></details>}
    </div>
  );
}
/** O que o agente fez para passar: cada arquivo abre nas mudanças. */
function Atalhos({ c, onVer }: { c: ConfereFrota; onVer?: (arquivo: string) => void }) {
  if (!c.atalhos?.length) return null;
  return <ul className="cf-atalhos" ref={guardaFoco}>{c.atalhos.map((a) => <li key={`${a.id}:${a.arquivo}`}><span>{dizAtalho(a.id)}</span>{onVer ? <button type="button" onClick={() => onVer(a.arquivo)} title="Ver o que mudou neste arquivo"><code>{a.arquivo}</code></button> : <code>{a.arquivo}</code>}</li>)}</ul>;
}

/* ---------- no detalhe da tarefa ---------- */
/**
 * O que cada projeto tem para rodar, como o motor contou por último. É um só para todas as telas abertas: desligar a chave numa desliga nas
 * outras, e da segunda vez em diante a tela já abre inteira e confere por trás.
 */
const useLidas = create<Record<string, ConferenciaProjeto>>(() => ({}));
let ordem = 0; const ULTIMA = new Map<string, number>();
/** `n`: a ordem da resposta. Uma leitura que saiu antes do último clique chega velha, e religaria a chave que a pessoa acabou de desligar: não vale. */
function chegou(k: string, n: number, c: ConferenciaProjeto) {
  if (n < (ULTIMA.get(k) ?? 0)) return;
  ULTIMA.set(k, n); useLidas.setState((s) => (JSON.stringify(s[k]) === JSON.stringify(c) ? s : { ...s, [k]: c }));
}
/** O que o projeto tem para rodar, relido quando `marca` muda. `undefined`: ainda lendo, e quem mostra guarda o lugar. `null`: não há o que mostrar. */
function useConferenciaDe(raiz: string, marca?: unknown): [ConferenciaProjeto | null | undefined, (x: ConferenciaProjeto) => void] {
  const k = raiz && igualar(raiz), c = useLidas((s) => s[k]), [sem, setSem] = useState('');
  useEffect(() => {
    if (!k) return;
    let vale = true; const n = ++ordem;
    desktop?.frota?.conferencia?.(raiz).then((novo) => { chegou(k, n, novo); if (vale) setSem(''); }, () => { if (vale) setSem(k); }); // projeto sem histórico, ou pasta que saiu do lugar: a tela já diz isso em outro ponto
    return () => { vale = false; };
  }, [raiz, k, marca]);
  return [c ?? (k && sem !== k && desktop?.frota?.conferencia ? undefined : null), useCallback((x: ConferenciaProjeto) => chegou(k, ++ordem, x), [k])];
}

/** Os botões. Só o conserto fica em destaque: nas outras horas, o principal é o Juntar do rodapé. `perto`: ao lado do cartão da tarefa, que já traz o conserto. */
export function AcoesConferencia({ t, indo, fazer, perto }: { t: TarefaFrota; indo: boolean; fazer: Fazer; perto?: boolean }) {
  const c = t.confere, trava = indo || !!t.exemplo;
  if (t.juntada || conferindoAgora(t) || (consertando(t) && c) || emAndamento(t)) return null;
  const falhou = quebrou(t), licenca = c?.estado === 'licenca', bom = !!c && confereVale(t) && /^(?:passou|antes)$/.test(c.estado);
  if (perto && bom) return null;
  return (
    <div className="fr-botoes cf-acoes" ref={guardaFoco}>
      {falhou && !perto && <Botao className={`btn sm${c?.estado === 'desistiu' ? '' : ' p'}`} trava={trava} onClick={() => void fazer(pedirConserto)}><Icon name="conserto" size={13} />Pedir o conserto</Botao>}
      <Botao className="btn sm" trava={trava} onClick={() => void fazer(conferirTrabalho)}><Icon name={licenca ? 'lock' : 'reload'} size={13} />{licenca ? 'Ver e permitir' : c ? 'Conferir de novo' : 'Conferir agora'}</Botao>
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
    return <section className="cf" tabIndex={-1} ref={guardaFoco} aria-label="Conferência do trama"><Titulo tom="neutro" icone="conserto"><span aria-live="polite">O trama ainda não conferiu</span></Titulo><p>Ele roda os testes do projeto numa cópia à parte, com este trabalho dentro, e mostra o que falha.</p><AcoesConferencia t={t} indo={indo} fazer={fazer} /></section>;
  }
  const falta = c.env && (c.estado === 'ambiente' || quebrou(t) || consertando(t));
  return (
    <section className={`cf t-${d.tom}`} tabIndex={-1} ref={guardaFoco} aria-label="Conferência do trama">
      {/* o leitor de tela ouve só o título: o texto embaixo conta os arquivos copiados, a cada meio segundo */}
      <Titulo tom={TOM_CONFERENCIA[d.tom]} icone={d.icone}><span aria-live="polite">{d.titulo}</span></Titulo>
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
  // o que a pessoa marcou e ainda não valeu: fica até valer, até ela voltar atrás, ou até trocar de projeto
  const [quais, setQuais] = useState<string[] | null>(null); useEffect(() => { setQuais(null); }, [raiz]);
  if (p === null) return null;
  const passos = p?.passos ?? [], ligado = !!p?.ligado, valendo = passos.filter((x) => x.ligado).map((x) => x.cmd), marcados = quais ? passos.map((x) => x.cmd).filter((x) => quais.includes(x)) : valendo, mudou = marcados.join('\n') !== valendo.join('\n');
  const nada = !passos.length, trava = indo || !!exemplo, parada = trava || !p || (!ligado && !marcados.length);
  // a tela mostra sempre o que o motor contou. Com o "não" da pessoa, o que ela marcou continua marcado, para ajustar e tentar de novo
  const valeu = (r: ConferenciaProjeto, ligado: boolean, cmds?: string[]) => r.ligado === ligado && (!cmds || r.passos.every((x) => x.ligado === cmds.includes(x.cmd)));
  const por = async (ligado: boolean, cmds?: string[]) => { setIndo(true); const r = await ligarConserto(raiz, ligado, cmds); if (r) { if (valeu(r, ligado, cmds)) setQuais(null); setLido(r); } setIndo(false); };
  const marcar = (cmd: string) => setQuais(passos.map((x) => x.cmd).filter((x) => marcados.includes(x) !== (x === cmd))); // sempre na ordem em que rodam
  return (
    <section className="cf-chave" tabIndex={-1} aria-label="Conserto automático" aria-busy={!p}>
      <Botao role="switch" aria-checked={ligado} trava={parada} className={ligado ? 'on' : ''} onClick={() => void por(!ligado, ligado ? undefined : marcados)}>
        <span className="cf-ic" aria-hidden><Icon name="conserto" size={15} /></span>
        <span><b>Conserto automático</b><small>O agente termina, o trama testa. Se algo quebrou, a falha volta para ele, até 3 vezes.</small></span>
        <i aria-hidden />
      </Botao>
      {nada ? <p className="cf-nada">{p ? 'Este projeto ainda não tem teste. Peça a um agente para criar.' : 'Vendo os testes deste projeto…'}</p> : <details open={!!quais || undefined}>
        <summary>{marcados.length ? `Roda ${marcados.join(', ')}` : 'Nenhum comando escolhido'}</summary>
        <ul>{passos.map((x) => <li key={x.id}><label><input type="checkbox" checked={marcados.includes(x.cmd)} disabled={trava} onChange={() => marcar(x.cmd)} /><span><b>{nomeConferencia(x.tipo)}</b> <code>{x.cmd}</code>{x.fora && <small>{porQueNaoRoda(x.fora)}</small>}</span></label></li>)}</ul>
        {mudou && ligado && <div className="fr-botoes" ref={guardaFoco}><Botao className="btn sm p" trava={trava || !marcados.length} onClick={() => void por(true, marcados)}>Usar estes comandos</Botao><Botao className="btn sm" trava={trava} onClick={() => setQuais(null)}>Voltar</Botao></div>}
        <p className="fr-dica">{exemplo ? 'Exemplo: funciona no app para computador.' : ligado ? 'Vale para as tarefas deste projeto. Se um comando mudar, o trama pergunta de novo.' : 'Ao ligar, o trama mostra os comandos e pede a sua permissão.'}</p>
      </details>}
    </section>
  );
}
