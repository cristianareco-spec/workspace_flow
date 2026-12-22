/** Frota (0.41): a lista de tarefas ao vivo, compartilhada entre a tela, a barra lateral e os avisos. */
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { desktop, type TarefaFrota } from '../platform';
import { useAvisos } from '../components/Avisos';
import { avisoDe, contar, emAndamento, exemploAnda, exemplosFrota, situacao, type SituacaoId } from './frota';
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
/** Projetos que a pessoa já usou na Frota: [pasta, nome]. */
export function projetosDaFrota(): [string, string][] {
  const m = new Map(useFrota.getState().lista.map((t) => [t.raiz, t.projeto]));
  let u = ''; try { u = localStorage.getItem('trama.frota.projeto') ?? ''; } catch { /* sem armazenamento */ }
  if (u && !m.has(u)) m.set(u, u.split(/[\\/]/).filter(Boolean).pop() ?? u);
  return [...m];
}
export const naFrota = () => /(^|#)\/frota/.test(window.location.protocol === 'file:' ? window.location.hash : window.location.pathname);
function receber(lista: TarefaFrota[]) {
  const primeira = !useFrota.getState().lida;
  useFrota.setState({ lista, lida: true });
  for (const t of lista) {
    const s = situacao(t).id, a = avisoDe(t, vistos.get(t.id));
    vistos.set(t.id, s);
    // quem já está olhando a Frota vê a mudança no quadro
    if (a && !primeira && !(naFrota() && document.hasFocus())) useAvisos.getState().push({ svc: 'frota', ...a, rota: `/frota?tarefa=${t.id}` });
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
export const useFrotaTrabalhando = () => useFrota((s) => frotaReal && s.lista.some(emAndamento));
