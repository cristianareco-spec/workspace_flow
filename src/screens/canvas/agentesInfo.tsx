/**
 * Nome e cor de cada agente de programação (0.29). O ícone é o do próprio programa: src/components/AgenteIcone.tsx (0.41).
 */
import type { AgenteFrota, AgenteSessao } from '../../platform';
import { AgenteIcone } from '../../components/AgenteIcone';

/** Os que guardam conversas neste computador e os que trabalham na Frota. */
type Agente = AgenteSessao | AgenteFrota;
export const AGENTES: Record<Agente, { nome: string; cor: string }> = {
  claude: { nome: 'Claude Code', cor: '#D97757' },
  codex: { nome: 'Codex', cor: '#7A9DFF' },
  gemini: { nome: 'Gemini CLI', cor: '#8E75B2' },
  cursor: { nome: 'Cursor', cor: '#FFFFFF' },
  antigravity: { nome: 'Antigravity', cor: '#4285F4' },
  copilot: { nome: 'GitHub Copilot', cor: '#8534F3' },
};

/** Os que deixam as conversas guardadas neste computador. */
export const SESSOES: AgenteSessao[] = ['claude', 'codex', 'gemini', 'cursor', 'antigravity'];

/** Ícone real do agente (legível no claro e no escuro). */
export const AgenteLogo = ({ a, size = 16 }: { a: Agente; size?: number }) => <AgenteIcone a={a} size={size} />;

/**
 * Modelos e níveis de esforço que dá para escolher ao retomar ou abrir um agente. Mesmo catálogo que o Orca
 * instalado usa (sementes por agente + versões mínimas). Vão na linha do programa como --model / -m e
 * --effort / -c model_reasoning_effort (electron/terminal.cjs). "Padrão" deixa o próprio programa decidir.
 */
export const MODELOS: Record<Agente, { id: string; nome: string }[]> = {
  claude: [{ id: 'opus', nome: 'Opus' }, { id: 'sonnet', nome: 'Sonnet' }, { id: 'haiku', nome: 'Haiku' }, { id: 'fable', nome: 'Fable' }],
  codex: [{ id: 'gpt-6.3-astra', nome: 'GPT-6.3 Astra' }, { id: 'gpt-6.2-sol', nome: 'GPT-6.2 Sol' }, { id: 'gpt-6.2-astra', nome: 'GPT-6.2 Astra' }, { id: 'gpt-6.1-terra', nome: 'GPT-6.1 Terra' }, { id: 'gpt-6-luna', nome: 'GPT-6 Luna' }, { id: 'gpt-5.5', nome: 'GPT-5.5' }],
  gemini: [{ id: 'gemini-3.1-pro-preview', nome: 'Gemini 3.1 Pro' }, { id: 'gemini-3.8-flash', nome: 'Gemini 3.8 Flash' }, { id: 'gemini-3-flash-preview', nome: 'Gemini 3 Flash' }, { id: 'gemini-2.5-pro', nome: 'Gemini 2.5 Pro' }],
  cursor: [{ id: 'auto', nome: 'Auto' }, { id: 'gpt-5.3-codex', nome: 'GPT-5.3 Codex' }, { id: 'claude-opus-4-8', nome: 'Claude Opus 4.8' }],
  // a lista que o programa mostrou em dezembro de 2026; com um nome que ele não conhece, usa o padrão da conta
  antigravity: [{ id: 'gemini-4-neon', nome: 'Gemini 4 Neon' }, { id: 'gemini-4-carbon', nome: 'Gemini 4 Carbon' }, { id: 'gemini-4-hydrogen', nome: 'Gemini 4 Hydrogen' }, { id: 'gemini-4-argon', nome: 'Gemini 4 Argon' }, { id: 'gemini-3.8-flash', nome: 'Gemini 3.8 Flash' }],
  copilot: [{ id: 'auto', nome: 'Auto' }, { id: 'gpt-6-astra', nome: 'GPT-6 Astra' }, { id: 'claude-opus-5.5', nome: 'Claude Opus 5.5' }, { id: 'claude-sonnet-5.5', nome: 'Claude Sonnet 5.5' }, { id: 'gemini-4-hydrogen', nome: 'Gemini 4 Hydrogen' }],
};
/** Esforço (quanto o modelo pensa antes de responder). Só os agentes que aceitam pela linha de comando. */
export const ESFORCOS: Partial<Record<Agente, { id: string; nome: string }[]>> = {
  claude: [{ id: 'low', nome: 'Baixo' }, { id: 'medium', nome: 'Médio' }, { id: 'high', nome: 'Alto' }, { id: 'xhigh', nome: 'Muito alto' }, { id: 'max', nome: 'Máximo' }],
  codex: [{ id: 'minimal', nome: 'Mínimo' }, { id: 'low', nome: 'Baixo' }, { id: 'medium', nome: 'Médio' }, { id: 'high', nome: 'Alto' }, { id: 'xhigh', nome: 'Muito alto' }, { id: 'ultra', nome: 'Ultra' }],
  antigravity: [{ id: 'low', nome: 'Baixo' }, { id: 'medium', nome: 'Médio' }, { id: 'high', nome: 'Alto' }],
  copilot: [{ id: 'low', nome: 'Baixo' }, { id: 'medium', nome: 'Médio' }, { id: 'high', nome: 'Alto' }, { id: 'xhigh', nome: 'Muito alto' }],
};