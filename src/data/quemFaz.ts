/** Quem faz a tarefa, com o que se sabe deste computador agora (0.41). A regra está em agentesFrota.ts. */
import { useEffect } from 'react';
import type { AgenteFrota } from '../platform';
import { outroPronto, prontos, quemFaz } from './agentesFrota';
import { conferirProgramas, conferirSePreciso, usePreparo } from './preparoStore';

const CHAVE = 'trama-frota-agente';
const ultimoAgente = () => { try { return localStorage.getItem(CHAVE) ?? undefined; } catch { return undefined; } };
/** O próximo pedido já vem com o mesmo. */
export const usouAgente = (a: AgenteFrota) => { try { localStorage.setItem(CHAVE, a); } catch { /* sem armazenamento */ } };

type Pedido = { /** A pessoa tocou nele. */ escolhido?: AgenteFrota; /** A IA sugeriu. */ sugerido?: AgenteFrota };
/** Na tela: muda sozinho quando um programa é achado, instalado ou perde a conta. */
export function useQuemFaz(p: Pedido = {}) {
  useEffect(conferirSePreciso, []);
  return usePreparo((s) => quemFaz(s.lista, { ...p, ultimo: ultimoAgente() }));
}
/** Quem pode continuar no lugar deste. Só procura quando faz falta: um quadro cheio de tarefas não acorda programa nenhum. */
export function useOutroPronto(atual: AgenteFrota, precisa: boolean) {
  useEffect(() => { if (precisa) conferirSePreciso(); }, [precisa]);
  return usePreparo((s) => (precisa ? outroPronto(s.lista, atual) : undefined));
}
/** Fora da tela: se ainda não dá para saber, espera a busca pelos programas acabar. */
export async function quemFazAgora(p: Pedido = {}) {
  const ver = () => quemFaz(usePreparo.getState().lista, { ...p, ultimo: ultimoAgente() });
  return ver() ?? (await conferirProgramas(), ver());
}
/** Para a IA: antes de a busca acabar, a lista pareceria vazia. */
export async function prontosAgora() {
  if (usePreparo.getState().lista.some((p) => p.estado === 'procurando')) await conferirProgramas();
  return prontos(usePreparo.getState().lista);
}
