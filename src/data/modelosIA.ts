/**
 * Modelo de IA de cada novelo (0.38). A pessoa escolhe com qual modelo o novelo pensa: Opus, Sonnet,
 * Haiku, Fable… ou digita o nome de outro (para modelos novos, do Codex e do Gemini).
 *
 * - Vazio = o padrão da assinatura (o que o Claude Code, o Codex ou o Gemini CLI já usam).
 * - O nome passa por `normModelo` antes de valer: só letras, números e . - _ : [ ] (vai para a
 *   linha de comando do Claude Code/Codex/Gemini, então nada de espaço ou aspas).
 * - `modeloPara` decide se o modelo escolhido serve para a IA que vai rodar de fato: um modelo do
 *   Claude só vai para o Claude Code ou para a chave da Anthropic; nos outros motores, vai o padrão.
 */
import type { Motor } from './novelos.ts';

export type OpcaoModelo = { id: string; nome: string; dica: string };

/** Modelos do Claude (assinatura no Claude Code ou chave da Anthropic). O primeiro é o recomendado. */
export const MODELOS_CLAUDE: OpcaoModelo[] = [
  { id: 'claude-opus-5-5', nome: 'Opus 5.5', dica: 'O mais capaz para trabalhos longos e difíceis' },
  { id: 'claude-sonnet-5-5', nome: 'Sonnet 5.5', dica: 'Rápido e muito bom no dia a dia' },
  { id: 'claude-haiku-5-5', nome: 'Haiku 5.5', dica: 'O mais rápido e econômico, para tarefas simples' },
  { id: 'claude-fable-5-2', nome: 'Fable 5.2', dica: 'O mais avançado, quando a sua conta tiver acesso' },
];

/** Quais motores aceitam os modelos do Claude. */
const ACEITA_CLAUDE: ReadonlySet<Motor> = new Set<Motor>(['auto', 'claude', 'api']);

/** Lista mostrada na tela para um motor. Codex e Gemini: só o padrão e o campo para digitar. */
export function opcoesDoMotor(m: Motor): OpcaoModelo[] {
  return ACEITA_CLAUDE.has(m) ? MODELOS_CLAUDE : [];
}

/** Nome seguro para a linha de comando; o resto vira vazio (= padrão). */
export function normModelo(v: unknown): string {
  const s = String(v ?? '').trim();
  return /^[A-Za-z0-9][A-Za-z0-9._:\-[\]]{1,63}$/.test(s) ? s : '';
}

export const ehClaude = (m: string) => /^claude-/i.test(m) || /^(opus|sonnet|haiku|fable)$/i.test(m);

/** Nome bonito: "claude-opus-5-5" → "Opus 5.5"; desconhecido fica como foi digitado; vazio → "Padrão". */
export function nomeDoModelo(m: string | undefined): string {
  if (!m) return 'Padrão da assinatura';
  return MODELOS_CLAUDE.find((x) => x.id === m)?.nome ?? m;
}

/**
 * O modelo que vai de fato para a IA que roda o trabalho.
 * alvo: 'claude' | 'codex' | 'gemini' (assinatura) ou 'anthropic' | 'openai' | 'gemini-api' (chave).
 * Devolve '' quando é para usar o padrão daquela IA.
 */
export function modeloPara(escolhido: string | undefined, motor: Motor, alvo: string): string {
  const m = normModelo(escolhido);
  if (!m) return '';
  if (ehClaude(m)) return alvo === 'claude' || alvo === 'anthropic' ? m : '';
  // Modelo digitado que não é do Claude: só vale no motor escolhido de propósito (Codex ou Gemini).
  if (motor === 'codex' && alvo === 'codex') return m;
  if (motor === 'gemini' && (alvo === 'gemini' || alvo === 'gemini-api')) return m;
  if (motor === 'api' && (alvo === 'openai' || alvo === 'gemini-api')) return m;
  return '';
}

/** Trocou a IA do novelo: um modelo que não serve para a IA nova volta ao padrão. */
export function ajustarAoMotor(modelo: string | undefined, motor: Motor): string | undefined {
  const m = normModelo(modelo);
  if (!m) return undefined;
  if (ehClaude(m)) return ACEITA_CLAUDE.has(motor) ? m : undefined;
  return motor === 'codex' || motor === 'gemini' || motor === 'api' ? m : undefined;
}
