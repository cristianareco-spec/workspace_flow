/**
 * A fila de recados de cada tarefa da Frota (0.42.1): fica guardada no computador e vai para o agente quando a vez dele
 * acaba bem. As regras estão em frotaFala.ts; quem chama a entrega sozinha é frotaStore.ts, a cada mudança da lista.
 */
import { create } from 'zustand';
import { desktop } from '../platform';
import { comRecado, juntarRecados, lerFila, limparFila, semRecado, type Fila, type Recado } from './frotaFala';
import { fraseDoErro } from './voz';

const CHAVE = 'trama.frota.fila';
const ler = (): Fila => { try { return lerFila(localStorage.getItem(CHAVE)); } catch { return {}; } };
const guardar = (f: Fila) => { try { if (Object.keys(f).length) localStorage.setItem(CHAVE, JSON.stringify(f)); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ } };
/** Um recado a caminho: o texto inteiro que foi, quando saiu e de quais itens da fila ele é feito. */
export type Indo = { texto: string; em: number; ns: number[] };
export const useFila = create<{ fila: Fila; /** A caminho do agente agora. */ indo: Record<string, Indo>; /** Acabou de chegar: fica à vista até a conversa mostrar o balão de verdade. */ entregue: Record<string, Indo> }>(() => ({ fila: ler(), indo: {}, entregue: {} }));
const por = (fila: Fila) => { guardar(fila); useFila.setState({ fila }); };
const comLista = (f: Fila, id: string, l: Recado[]): Fila => { const { [id]: _fora, ...resto } = f; return l.length ? { ...resto, [id]: l } : resto; };
const NADA: Recado[] = [];
export const useFilaDe = (id: string) => useFila((s) => s.fila[id] ?? NADA);
export const useFilaIndo = (id: string): Indo | undefined => useFila((s) => s.indo[id]);
export const useEntregue = (id: string): Indo | undefined => useFila((s) => s.entregue[id]);
/** A conversa já mostra o balão de verdade. */
export function viuEntregue(id: string) { const { [id]: foi, ...resto } = useFila.getState().entregue; if (foi) useFila.setState({ entregue: resto }); }
export const temFila = (id: string) => !!useFila.getState().fila[id]?.length;
/** Devolve false quando o recado não entrou: a fila está cheia, ou ele veio vazio. */
export function porNaFila(id: string, texto: string): boolean {
  const f = useFila.getState().fila, antes = f[id] ?? NADA, l = comRecado(antes, texto, Date.now());
  if (l === antes) return false;
  por(comLista(f, id, l)); return true;
}
export function tirarDaFila(id: string, n: number) { const f = useFila.getState().fila; por(comLista(f, id, semRecado(f[id] ?? NADA, n))); }
/** O texto que iria agora: a fila inteira e, no fim, o que a pessoa acabou de escrever. */
export const textoDaFila = (id: string, mais = '') => juntarRecados([...(useFila.getState().fila[id] ?? NADA), ...(mais.trim() ? [{ texto: mais.trim() }] : [])]);
/** Estes recados já foram (por outro caminho, como passar a tarefa a outro agente). */
export function foramDaFila(id: string, quais: Recado[]) { const f = useFila.getState().fila, n = new Set(quais.map((r) => r.n)); por(comLista(f, id, (f[id] ?? NADA).filter((r) => !n.has(r.n)))); }
export const filaDe = (id: string) => useFila.getState().fila[id] ?? NADA;
/** As tarefas que não existem mais levam a fila junto. */
export function manterFilas(vivas: ReadonlySet<string>) { const f = useFila.getState().fila, n = limparFila(f, vivas); if (n !== f) por(n); }

/**
 * Manda a fila inteira numa mensagem só. `mais`: o que a pessoa acabou de escrever vai junto, no fim. Só sai da fila o
 * que foi de verdade: o que ela escrever enquanto isso continua esperando. Se não der, cada recado guarda o motivo.
 */
export async function entregarFila(id: string, mais = ''): Promise<{ ok: boolean; erro?: string }> {
  const st = useFila.getState(), l = st.fila[id] ?? NADA, texto = textoDaFila(id, mais);
  if (!texto || st.indo[id]) return { ok: false };
  const f = desktop?.frota; if (!f) return { ok: false, erro: 'Os agentes rodam no app para computador.' };
  const vai: Indo = { texto, em: Date.now(), ns: l.map((r) => r.n) };
  useFila.setState({ indo: { ...st.indo, [id]: vai } });
  try { await f.mandar(id, texto); foramDaFila(id, l); useFila.setState((s) => ({ entregue: { ...s.entregue, [id]: vai } })); return { ok: true }; }
  catch (e) {
    const erro = fraseDoErro(e, 'entregar o recado'), agora = useFila.getState().fila, n = new Set(vai.ns);
    if (agora[id]) por({ ...agora, [id]: agora[id].map((r) => (n.has(r.n) ? { ...r, erro } : r)) });
    return { ok: false, erro };
  } finally { const { [id]: _foi, ...resto } = useFila.getState().indo; useFila.setState({ indo: resto }); }
}
