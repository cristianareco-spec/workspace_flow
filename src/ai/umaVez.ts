/**
 * Uma pergunta só à IA conectada (Claude Code, Codex, Gemini ou a chave da pessoa), sem ferramenta nenhuma: ela lê o que
 * vai no pedido e responde. Quem pede monta o texto e mostra a resposta; aqui só se escolhe a IA e se faz a chamada.
 */
import { desktop } from '../platform';
import { motorDo } from './novelos';

const hex32 = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
/** O ícone de cada chave é o da mesma marca do agente. */
const ICONE = { anthropic: 'claude', openai: 'codex', gemini: 'gemini' } as const;

/** Quem desiste no meio não espera mais a resposta: a interrupção não pode virar erro solto na página. */
const solta = (p: Promise<string>) => { p.catch(() => undefined); return p; };

export type Resposta = { /** O nome da IA que está respondendo. */ nome: string; /** O ícone dela (AgenteVivo). */ icone: string; texto: Promise<string>; parar: () => void };
export async function umaVez(pedido: string, prefixo = 'uv'): Promise<Resposta | { erro: string }> {
  if (!desktop) return { erro: 'A IA responde no app para computador.' };
  const m = await motorDo({ motor: 'auto' }); if ('erro' in m) return m; const id = `${prefixo}-${hex32().slice(0, 10)}`, d = desktop;
  // modo fechado: só o servidor do trama, com um token que não abre ferramenta nenhuma
  if (m.via === 'agente') return { nome: m.nome, icone: m.agente, texto: solta(d.agents.run({ id, agent: m.agente, prompt: pedido, novelo: { token: hex32(), ferramentas: [] } }).then((r) => r.text)), parar: () => d.agents.abort(id) };
  return { nome: m.nome, icone: ICONE[m.provider], texto: solta(d.ai.chat({ id, provider: m.provider, model: m.model, messages: [{ role: 'user', text: pedido, at: Date.now() }], ferramentas: [] }).then((r) => r.text)), parar: () => { void d.ai.abort?.(id); } };
}
