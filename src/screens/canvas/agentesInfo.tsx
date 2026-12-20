/**
 * Nome, cor e ícone real de cada agente de programação (0.29).
 * - Claude: Simple Icons (CC0).
 * - OpenAI (Codex), Gemini, Cursor e Antigravity: os mesmos ícones que o Orca usa (código aberto, licença MIT,
 *   © Lovecast Inc.), conferidos no app instalado.
 * As marcas pertencem às respectivas empresas; aparecem só para identificar qual programa fez a sessão.
 */
import { siClaude } from 'simple-icons';
import type { AgenteSessao } from '../../platform';
import { asset } from '../../config';

const OPENAI = 'M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z';

type Info = { nome: string; cor: string; path?: string; png?: string };
export const AGENTES: Record<AgenteSessao, Info> = {
  claude: { nome: 'Claude Code', cor: '#D97757', path: siClaude.path },
  codex: { nome: 'Codex', cor: '#FFFFFF', path: OPENAI },
  gemini: { nome: 'Gemini CLI', cor: '#8E75B2', png: '/agentes/gemini.png' },
  cursor: { nome: 'Cursor Agent', cor: '#FFFFFF', png: '/agentes/cursor.png' },
  antigravity: { nome: 'Antigravity', cor: '#4285F4', png: '/agentes/antigravity.png' },
};

/** Ícone real do agente, na cor da marca (legível no fundo escuro dos cards de dev). */
export function AgenteLogo({ a, size = 16 }: { a: AgenteSessao; size?: number }) {
  const i = AGENTES[a];
  if (!i) return null;
  if (i.png) return <img className="ag-logo" src={asset(i.png)} width={size} height={size} alt={i.nome} draggable={false} />;
  return <svg className="ag-logo" viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={i.nome}><path d={i.path} fill={i.cor} fillRule="evenodd" /></svg>;
}

/**
 * Modelos e níveis de esforço que dá para escolher ao retomar ou abrir um agente. Mesmo catálogo que o Orca
 * instalado usa (sementes por agente + versões mínimas). Vão na linha do programa como --model / -m e
 * --effort / -c model_reasoning_effort (electron/terminal.cjs). "Padrão" deixa o próprio programa decidir.
 */
export const MODELOS: Record<AgenteSessao, { id: string; nome: string }[]> = {
  claude: [{ id: 'opus', nome: 'Opus' }, { id: 'sonnet', nome: 'Sonnet' }, { id: 'haiku', nome: 'Haiku' }, { id: 'fable', nome: 'Fable' }],
  codex: [{ id: 'gpt-6.3-astra', nome: 'GPT-6.3 Astra' }, { id: 'gpt-6.2-sol', nome: 'GPT-6.2 Sol' }, { id: 'gpt-6.2-astra', nome: 'GPT-6.2 Astra' }, { id: 'gpt-6.1-terra', nome: 'GPT-6.1 Terra' }, { id: 'gpt-6-luna', nome: 'GPT-6 Luna' }, { id: 'gpt-5.5', nome: 'GPT-5.5' }],
  gemini: [{ id: 'gemini-3.1-pro-preview', nome: 'Gemini 3.1 Pro' }, { id: 'gemini-3.8-flash', nome: 'Gemini 3.8 Flash' }, { id: 'gemini-3-flash-preview', nome: 'Gemini 3 Flash' }, { id: 'gemini-2.5-pro', nome: 'Gemini 2.5 Pro' }],
  cursor: [{ id: 'auto', nome: 'Auto' }, { id: 'gpt-5.3-codex', nome: 'GPT-5.3 Codex' }, { id: 'claude-opus-4-8', nome: 'Claude Opus 4.8' }],
  antigravity: [],
};
/** Esforço (quanto o modelo pensa antes de responder). Só os agentes que aceitam pela linha de comando. */
export const ESFORCOS: Partial<Record<AgenteSessao, { id: string; nome: string }[]>> = {
  claude: [{ id: 'low', nome: 'Baixo' }, { id: 'medium', nome: 'Médio' }, { id: 'high', nome: 'Alto' }, { id: 'xhigh', nome: 'Muito alto' }, { id: 'max', nome: 'Máximo' }],
  codex: [{ id: 'minimal', nome: 'Mínimo' }, { id: 'low', nome: 'Baixo' }, { id: 'medium', nome: 'Médio' }, { id: 'high', nome: 'Alto' }, { id: 'xhigh', nome: 'Muito alto' }, { id: 'ultra', nome: 'Ultra' }],
  antigravity: [{ id: 'low', nome: 'Baixo' }, { id: 'medium', nome: 'Médio' }, { id: 'high', nome: 'Alto' }],
};