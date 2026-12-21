/**
 * Abas do card do novelo no quadro (0.38). As vistas de acompanhamento moram no card, dentro do espaço
 * de trabalho, e cada aba só aparece quando o trabalho tem algo de verdade para mostrar:
 * - Trabalho: sempre (o pedido, o plano, os passos e as decisões).
 * - Linha do tempo: o trabalho já deu pelo menos um passo.
 * - Navegador: alguém da família do trabalho abriu páginas na web.
 * - Equipe: ele passou parte do trabalho para outro novelo.
 * - Tempo: há pelo menos dois passos para comparar.
 * - Trava: algo foi negado ou perguntado (mostra por que ele pode, pergunta ou não pode).
 * Nada aqui inventa dados: sem trabalho, o card mostra só o campo do pedido.
 */
import type { Trabalho } from './novelos.ts';
import { familia } from './painelNovelos.ts';
import { passosDoTrabalho } from './navegadorAgente.ts';

export type AbaNovelo = 'trabalho' | 'linha' | 'navegador' | 'equipe' | 'tempo' | 'trava';
export const NOME_ABA: Record<AbaNovelo, string> = { trabalho: 'Trabalho', linha: 'Linha do tempo', navegador: 'Navegador', equipe: 'Equipe', tempo: 'Tempo', trava: 'Trava' };
/** Abas largas: o card cresce para caber a vista (largura e altura mínimas). */
export const TAMANHO_ABA: Record<AbaNovelo, { w: number; h: number } | null> = {
  trabalho: null, linha: { w: 720, h: 560 }, navegador: { w: 820, h: 620 }, equipe: { w: 720, h: 560 }, tempo: { w: 760, h: 520 }, trava: { w: 640, h: 520 },
};

/** Abas que o trabalho atual tem de verdade, na ordem em que aparecem. */
export function abasDoTrabalho(todos: Trabalho[], atual: Trabalho | undefined): AbaNovelo[] {
  if (!atual) return [];
  const fam = familia(todos, atual.id).filter((t) => !t.fiscal);
  const passos = atual.passos.filter((p) => p.tipo !== 'pensou');
  const out: AbaNovelo[] = ['trabalho'];
  if (passos.length >= 1) out.push('linha');
  if (fam.some((t) => passosDoTrabalho(t).length > 0)) out.push('navegador');
  if (fam.length > 1) out.push('equipe');
  if (passos.length >= 2) out.push('tempo');
  if (fam.some((t) => t.passos.some((p) => p.tipo === 'negado' || p.tipo === 'perguntou' || p.tipo === 'recusado'))) out.push('trava');
  return out;
}

/** O trabalho da família que de fato abriu páginas (às vezes é o ajudante, não o chefe). */
export function trabalhoDoNavegador(todos: Trabalho[], atual: Trabalho): Trabalho {
  return familia(todos, atual.id).find((t) => passosDoTrabalho(t).length > 0) ?? atual;
}

/** Aba guardada que sumiu (trabalho novo, sem aquela vista): volta para Trabalho. */
export const abaValida = (abas: AbaNovelo[], a: AbaNovelo): AbaNovelo => (abas.includes(a) ? a : 'trabalho');
