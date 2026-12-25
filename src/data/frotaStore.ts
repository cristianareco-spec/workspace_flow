/** Frota (0.41): a lista de tarefas ao vivo, compartilhada entre a tela, a barra lateral e os avisos. */
import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { desktop, type TarefaFrota } from '../platform';
import { useAvisos } from '../components/Avisos';
import { CHAVE_PROJETOS, CHAVE_ULTIMO, comProjetos, lerProjetos, mesmaPasta, nomeDaRaiz, semProjeto } from './comecar';
import { avisoDe, contar, exemploAnda, exemplosFrota, ocupada, situacao, type SituacaoId } from './frota';
import { useAbertos } from './frotaAbertos';
import { entregaSozinho, vaiSozinha } from './frotaFala';
import { entregarFila, filaDe, manterFilas, useFila } from './frotaFilaStore';
import { exemplosIA, useFrotaIA } from './frotaIA';
import { usePulsos } from './frotaPulso';

/** Sem o app de desktop não há agentes: a tela mostra exemplos, sempre identificados. */
export const frotaReal = !!desktop?.frota;
export const useFrota = create<{ lista: TarefaFrota[]; lida: boolean }>(() => ({ lista: frotaReal ? [] : exemplosFrota(), lida: !frotaReal }));
if (!frotaReal) {
  useFrotaIA.setState(exemplosIA(useFrota.getState().lista));
  // só na versão web, e só com a Frota ou um card dela na tela: os exemplos andam para mostrar as luzes nos fios
  let k = 0; window.setInterval(() => { if (!document.hidden && (naFrota() || Object.keys(usePulsos.getState()).length)) useFrota.setState((s) => ({ lista: exemploAnda(s.lista, k++) })); }, 2600);
}

/** Relógio da tela: "há 5 min" e "abriu, mas não deu sinal" dependem do tempo passar. */
export function useAgora(ms = 10_000) {
  const [agora, setAgora] = useState(Date.now);
  useEffect(() => { const t = window.setInterval(() => setAgora(Date.now()), ms); return () => window.clearInterval(t); }, [ms]);
  return agora;
}

const vistos = new Map<string, SituacaoId>();
/** Os projetos que a pessoa trouxe, mesmo os que ainda não têm tarefa. */
const guardado = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
const useTrazidos = create<{ roots: string[] }>(() => ({ roots: lerProjetos(guardado(CHAVE_PROJETOS), guardado(CHAVE_ULTIMO)) }));
const porTrazidos = (roots: string[]) => { guardar(CHAVE_PROJETOS, JSON.stringify(roots)); useTrazidos.setState({ roots }); };
export const ultimoProjeto = () => guardado(CHAVE_ULTIMO) ?? '';
/** Entra na Frota e vira o projeto da próxima tarefa. */
export function lembrarProjetos(novos: string[]) { if (!novos.length) return; guardar(CHAVE_ULTIMO, novos[0]); porTrazidos(comProjetos(useTrazidos.getState().roots, novos)); }
/** Sai da Frota. A pasta e as tarefas ficam como estão. */
export function esquecerProjeto(root: string) { if (mesmaPasta(ultimoProjeto(), root)) guardar(CHAVE_ULTIMO, null); porTrazidos(semProjeto(useTrazidos.getState().roots, root)); }
/** Projetos que a pessoa já usou na Frota: [pasta, nome]. */
export function projetosDaFrota(): [string, string][] {
  const m = new Map(useFrota.getState().lista.map((t) => [t.raiz, t.projeto]));
  if (frotaReal) for (const r of useTrazidos.getState().roots) if (![...m.keys()].some((x) => mesmaPasta(x, r))) m.set(r, nomeDaRaiz(r));
  return [...m];
}
/** O mesmo, para telas: muda quando uma tarefa nasce ou um projeto chega. */
export function useProjetosFrota() { const l = useFrota((s) => s.lista), { roots } = useTrazidos(); return useMemo(() => (void l, void roots, projetosDaFrota()), [l, roots]); }

/** O jeito de ver a Frota, lembrado entre as visitas. */
export type ModoFrota = 'quadro' | 'workspace';
const MODO = 'trama.frota.modo';
export const useModoFrota = create<{ modo: ModoFrota }>(() => ({ modo: guardado(MODO) === 'workspace' ? 'workspace' : 'quadro' }));
export const verFrota = (modo: ModoFrota) => { guardar(MODO, modo); useModoFrota.setState({ modo }); };
export const naFrota = () => /(^|#)\/frota/.test(window.location.protocol === 'file:' ? window.location.hash : window.location.pathname);
function receber(veio: TarefaFrota[]) {
  const lista = Array.isArray(veio) ? veio : [], primeira = !useFrota.getState().lida; // resposta torta não pode derrubar o app inteiro
  useFrota.setState({ lista, lida: true });
  // tarefa que saiu da frota leva a fila e o tamanho do cartão dela
  if (Array.isArray(veio)) { const vivas = new Set(lista.map((t) => t.id)); manterFilas(vivas); useAbertos.getState().esquecer(vivas); }
  for (const t of lista) {
    const antes = vistos.get(t.id), s = situacao(t).id, a = avisoDe(t, antes), rota = `/frota?tarefa=${t.id}`;
    vistos.set(t.id, s);
    // entrou no projeto agora: se o trabalho veio do Debug, ele abre as mesmas telas de novo e conta o que deu
    if (!primeira && antes && antes !== s && t.juntada && desktop?.debug) void import('../components/debug/vigia').then((m) => m.juntou(t)).catch(() => undefined);
    // a vez acabou bem e há recado esperando: ele vai agora, e ninguém é avisado de uma revisão que ainda não chegou
    if (!primeira && vaiSozinha(filaDe(t.id)) && entregaSozinho(antes, s)) { void entregarFila(t.id).then((r) => { if (r.erro) useAvisos.getState().push({ svc: 'frota', title: t.titulo, body: `O recado da fila não foi entregue. ${r.erro}`, tone: 'erro', rota }); }); continue; }
    // um recado está a caminho: a revisão que parece pronta ainda não chegou
    if (useFila.getState().indo[t.id]) continue;
    // quem já está olhando a Frota vê a mudança no quadro
    if (a && !primeira && !(naFrota() && document.hasFocus())) useAvisos.getState().push({ svc: 'frota', ...a, rota });
  }
}
/** Uma vez só, no App. */
export function useFrotaEscuta() {
  useEffect(() => {
    const f = desktop?.frota;
    if (!f) return;
    const off = f.onMudou(receber);
    void f.lista().then(receber, () => useFrota.setState({ lida: true }));
    return off;
  }, []);
}
/** Quantas tarefas esperam a pessoa (número na barra lateral). */
export function useFrotaEspera() {
  const agora = useAgora(20_000);
  return useFrota((s) => { if (!frotaReal) return 0; const c = contar(s.lista, agora); return c.precisam + c.revisar; });
}
export const useFrotaTrabalhando = () => useFrota((s) => frotaReal && s.lista.some(ocupada));
