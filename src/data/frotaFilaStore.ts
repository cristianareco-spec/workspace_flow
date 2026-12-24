/**
 * A fila de recados de cada tarefa da Frota (0.42.1): fica guardada no computador e vai para o agente quando a vez dele
 * acaba bem. As regras estão em frotaFala.ts; quem chama a entrega sozinha é frotaStore.ts, a cada mudança da lista.
 */
import { create } from 'zustand';
import { desktop } from '../platform';
import { cabemJuntos, comRecado, juntarRecados, lerFila, limparFila, semRecado, type Fila, type Recado } from './frotaFala';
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
/** Estes recados já foram. */
function foramDaFila(id: string, quais: Recado[]) { const f = useFila.getState().fila, n = new Set(quais.map((r) => r.n)); por(comLista(f, id, (f[id] ?? NADA).filter((r) => !n.has(r.n)))); }
export const filaDe = (id: string) => useFila.getState().fila[id] ?? NADA;
/** O número de quem ainda não é da fila (os dela começam em 1). */
const NOVO = 0;
/**
 * O que iria agora, numa mensagem só: o começo da fila que cabe e, no fim, o que a pessoa acabou de escrever, se couber
 * também. `comNovo`: o recado novo vai nesta mensagem (ou não há recado novo).
 */
function levar(id: string, mais = '') {
  const x = mais.trim(), vao = cabemJuntos([...filaDe(id), ...(x ? [{ n: NOVO, texto: x, em: 0 }] : [])]);
  return { texto: juntarRecados(vao), foram: vao.filter((r) => r.n !== NOVO), comNovo: !x || vao.some((r) => r.n === NOVO) };
}
/**
 * Para passar a tarefa a outro agente: `texto` é o que ele lê (a fila que cabe e o recado novo). Com a tarefa passada,
 * `foi()` tira da fila o que foi e guarda nela o recado novo que não coube. Devolve false se ele ficou de fora.
 */
export function paraPassar(id: string, mais = '') { const v = levar(id, mais); return { texto: v.texto, foi: () => { foramDaFila(id, v.foram); return v.comNovo || porNaFila(id, mais); } }; }
/** As tarefas que não existem mais levam a fila junto. */
export function manterFilas(vivas: ReadonlySet<string>) { const f = useFila.getState().fila, n = limparFila(f, vivas); if (n !== f) por(n); }

/**
 * Manda a fila numa mensagem só: tudo o que cabe nela, e o resto espera a vez seguinte. `mais`: o que a pessoa acabou de
 * escrever vai junto, no fim. Só sai da fila o que foi de verdade: o que ela escrever enquanto isso continua esperando.
 * Se não der, cada recado guarda o motivo. `novo`: o que foi feito do recado novo (foi junto, ficou na fila para a vez
 * seguinte porque não coube, ou ficou de fora). `ocupada`: já há um recado a caminho.
 */
export async function entregarFila(id: string, mais = ''): Promise<{ ok: boolean; erro?: string; novo?: 'foi' | 'fila' | 'fora'; ocupada?: boolean }> {
  const st = useFila.getState(), v = levar(id, mais), texto = v.texto;
  if (st.indo[id]) return { ok: false, ocupada: true };
  if (!texto) return { ok: false };
  const f = desktop?.frota; if (!f) return { ok: false, erro: 'Os agentes rodam no app para computador.' };
  const vai: Indo = { texto, em: Date.now(), ns: v.foram.map((r) => r.n) };
  useFila.setState({ indo: { ...st.indo, [id]: vai } });
  try {
    await f.mandar(id, texto); foramDaFila(id, v.foram); useFila.setState((s) => ({ entregue: { ...s.entregue, [id]: vai } }));
    // o recado novo não coube nesta mensagem: entra na fila, agora que abriu lugar nela
    return { ok: true, ...(mais.trim() ? { novo: v.comNovo ? 'foi' as const : porNaFila(id, mais) ? 'fila' as const : 'fora' as const } : {}) };
  }
  catch (e) {
    const erro = fraseDoErro(e, 'entregar o recado'), agora = useFila.getState().fila, n = new Set(vai.ns);
    if (agora[id]) por({ ...agora, [id]: agora[id].map((r) => (n.has(r.n) ? { ...r, erro } : r)) });
    return { ok: false, erro };
  } finally { const { [id]: _foi, ...resto } = useFila.getState().indo; useFila.setState({ indo: resto }); }
}
