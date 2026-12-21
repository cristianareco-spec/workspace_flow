/**
 * A IA monta os processos a partir do que a pessoa descreveu (0.37).
 * Ela não recebe ferramenta nenhuma: só lê o pedido e devolve o desenho das fases em JSON.
 * Quem desenha no quadro é o trama, depois que a pessoa revisa e clica em Construir.
 */
import { desktop } from '../platform';
import { lerRespostaIA, pedidoParaIA, type Rascunho } from '../data/processos';
import { motorDo } from './novelos';

const hex32 = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const limpo = (e: unknown) => String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

/** Quem vai montar: o nome da IA pronta neste computador, ou por que não dá. */
export async function iaDoMontador(): Promise<{ nome: string } | { erro: string }> {
  if (!desktop) return { erro: 'Montar com IA funciona no app do computador. Aqui, o trama monta pelo texto.' };
  const m = await motorDo({ motor: 'auto' });
  return 'erro' in m ? m : { nome: m.nome };
}

let atual: { id: string; via: 'agente' | 'api' } | null = null;
export function pararMontagem() {
  if (!atual || !desktop) return;
  if (atual.via === 'agente') desktop.agents.abort(atual.id);
  else desktop.ai.abort?.(atual.id);
}

export async function montarComIA(texto: string): Promise<{ rascunho: Rascunho; ia: string } | { erro: string }> {
  if (!desktop) return { erro: 'Montar com IA funciona no app do computador.' };
  const m = await motorDo({ motor: 'auto' });
  if ('erro' in m) return m;
  const id = 'pm-' + hex32().slice(0, 10);
  const pedido = pedidoParaIA(texto);
  try {
    let resp: string;
    if (m.via === 'agente') {
      atual = { id, via: 'agente' };
      // Modo de trabalho fechado: só o servidor do trama, com um token que não abre ferramenta nenhuma.
      const r = await desktop.agents.run({ id, agent: m.agente, prompt: pedido, novelo: { token: hex32(), ferramentas: [] } });
      resp = r.text;
    } else {
      atual = { id, via: 'api' };
      const r = await desktop.ai.chat({ id, provider: m.provider, model: m.model, messages: [{ role: 'user', text: pedido, at: Date.now() }], ferramentas: [] });
      resp = r.text;
    }
    const rascunho = lerRespostaIA(resp);
    if (!rascunho) return { erro: `${m.nome} respondeu, mas não deu para entender o desenho. Tente descrever de novo, ou monte pelo texto.` };
    return { rascunho, ia: m.nome };
  } catch (e) {
    const t = limpo(e);
    return { erro: /Interrompido|abort/i.test(t) ? 'Parado.' : t };
  } finally { atual = null; }
}
