/**
 * Quem trabalha na Frota (0.41). É normal ter mais de uma assinatura, então a pessoa escolhe em cada tarefa, e o trama
 * só oferece quem está neste computador. Só regras; quem procura os programas é electron/preparo.cjs, e quem fala com
 * cada um é electron/frota-agentes.cjs. Testado em tests/agentes-frota-0.41.mjs.
 */
import type { AgenteFrota } from '../platform';
import type { EstadoPrograma, Programa } from './preparo.ts';

/** Na ordem em que aparecem. É a mesma lista do motor. */
export const DA_FROTA: AgenteFrota[] = ['claude', 'codex', 'cursor', 'antigravity', 'copilot'];
export const NOME_FROTA: Record<AgenteFrota, string> = { claude: 'Claude Code', codex: 'Codex', cursor: 'Cursor', antigravity: 'Antigravity', copilot: 'GitHub Copilot' };
export const ehDaFrota = (x: unknown): x is AgenteFrota => typeof x === 'string' && (DA_FROTA as string[]).includes(x);
/** "Claude Code, Codex e Cursor". */
export const juntarNomes = (l: string[], elo = 'e') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${elo} ${l.at(-1)}`);

const estadoDe = (l: Programa[], id: string): EstadoPrograma => l.find((x) => x.id === id)?.estado ?? 'procurando';
/** Dá para começar uma tarefa com ele agora? Nos que não contam se há conta, a resposta vem ao abrir. */
const serve = (e: EstadoPrograma) => e === 'pronto' || e === 'instalado';
export const prontos = (l: Programa[]) => DA_FROTA.filter((id) => serve(estadoDe(l, id)));
/** Estão no computador, mesmo sem conta. */
export const instalados = (l: Programa[]) => DA_FROTA.filter((id) => serve(estadoDe(l, id)) || estadoDe(l, id) === 'entrar');
export const procurando = (l: Programa[]) => DA_FROTA.some((id) => estadoDe(l, id) === 'procurando');

/**
 * Quem faz a tarefa. A escolha da pessoa vale mesmo sem conta: ela entra pelo terminal. Sem escolha, só vale quem está
 * pronto: o que a IA sugeriu, o último que a pessoa usou, ou o primeiro da lista. Vazio = ainda procurando, ou nenhum
 * aqui; quem responde mais rápido não passa na frente, para a escolha não trocar sozinha na tela.
 */
export function quemFaz(l: Programa[], { escolhido, sugerido, ultimo }: { escolhido?: string; sugerido?: string; ultimo?: string } = {}): AgenteFrota | undefined {
  if (ehDaFrota(escolhido)) { const e = estadoDe(l, escolhido); if (e === 'procurando') return undefined; if (serve(e) || e === 'entrar') return escolhido; }
  const fila = [sugerido, ultimo, ...DA_FROTA].filter(ehDaFrota);
  for (const id of fila) { const e = estadoDe(l, id); if (e === 'procurando') return undefined; if (serve(e)) return id; }
  return fila.find((id) => estadoDe(l, id) === 'entrar');
}
/** O limite do plano dele acabou, ou falta a conta: quem mais pode continuar. Conta conferida vem antes. */
export const outroPronto = (l: Programa[], atual: AgenteFrota) => { const x = prontos(l).filter((id) => id !== atual); return x.find((id) => estadoDe(l, id) === 'pronto') ?? x[0]; };

/** Uma linha sobre o estado dele, para a escolha. */
export function dizAgente(p?: Pick<Programa, 'id' | 'estado'>): { texto: string; tom: 'ok' | 'atencao' | 'neutro' } {
  switch (p?.estado) {
    case 'pronto': return { texto: 'Usa a sua conta', tom: 'ok' };
    case 'instalado': return { texto: 'Conta conferida ao abrir', tom: 'neutro' };
    case 'entrar': return { texto: 'Falta entrar na conta', tom: 'atencao' };
    case 'falta': case 'velho': return { texto: 'Não instalado', tom: 'neutro' };
    default: return { texto: 'Procurando…', tom: 'neutro' };
  }
}
