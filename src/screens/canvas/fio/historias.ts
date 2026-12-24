/** Do quadro para as regras do fio (0.43): o nome de cada elemento, o texto que ele já tem e a história sugerida. */
import { montarGrafo, novoId, roteiroSugerido, textoSugerido, type Grafo, type Historia } from '../../../data/puxarFio';
import { textosDe } from '../../../data/quadroHtml';
import type { TramaEdge, TramaNode } from '../../../data/types';
import { kindLabel, nodeTitle } from '../CardMenu';
import { useFio, type Modo } from './estado';

const limpo = (s: string) => s.replace(/[*_`#>]+/g, '').replace(/\s+/g, ' ').trim(), curto = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).replace(/[\s,;:.]+\S*$/, '')}…` : s);
export const nomeDe = (n: TramaNode | undefined) => (n ? curto(limpo(nodeTitle(n)), 44) || kindLabel(n) : 'Elemento apagado');
/** O que o próprio elemento diz, em uma frase. */
export const detalheDe = (n: TramaNode | undefined) => (n ? curto(limpo(textosDe(n.data as Record<string, unknown>, nodeTitle(n))[0] ?? ''), 150) : '');

export function historiaDe(g: Grafo, porId: ReadonlyMap<string, TramaNode>, ids: readonly string[], nome: string): Historia {
  const nm = (id: string) => nomeDe(porId.get(id));
  return { id: novoId(), nome, passos: ids.map((alvo) => ({ id: novoId(), alvo, titulo: '', texto: textoSugerido(g, alvo, nm, detalheDe(porId.get(alvo))) })) };
}
/** Começa pelo quadro inteiro, na ordem do fio mais comprido. */
export function historiaDoQuadro(nodes: readonly TramaNode[], edges: readonly TramaEdge[]): Historia | null {
  const g = montarGrafo(nodes, edges), ids = roteiroSugerido(g);
  return ids.length < 2 ? null : historiaDe(g, new Map(nodes.map((n) => [n.id, n])), ids, 'Do começo ao fim');
}
/** O que o Apresentar conta: a história guardada; sem ela e sem fases, a sugerida. `null`: segue o Apresentar de sempre. */
export function paraApresentar(nodes: readonly TramaNode[], edges: readonly TramaEdge[], guardadas: readonly Historia[], temFases: boolean): Modo | null {
  if (guardadas.length) { const g = montarGrafo(nodes, edges), h = guardadas.find((x) => x.passos.some((p) => g.sai.has(p.alvo))); if (h) return { k: 'contar', historia: h.id }; }
  const h = temFases ? null : historiaDoQuadro(nodes, edges);
  return h && h.passos.length > 2 ? { k: 'contar', historia: h.id, rascunho: h } : null;
}
/** Começa a puxar o fio de um elemento; sem elemento, abre as histórias do quadro. Devolve o que dizer quando não dá. */
export function puxar(quadro: string, id: string | null, nodes: readonly TramaNode[], edges: readonly TramaEdge[], guardadas: readonly Historia[]): string | null {
  if (id) { useFio.getState().entrar(quadro, { k: 'puxar', de: id, lado: 'dois' }); return null; }
  const pronta = guardadas[0], h = pronta ?? historiaDoQuadro(nodes, edges);
  if (!h) return 'Ligue dois elementos para ter um fio para puxar';
  useFio.getState().entrar(quadro, { k: 'escrever', historia: h.id, ...(pronta ? {} : { rascunho: h }) });
  return null;
}
