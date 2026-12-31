/**
 * O que fica guardado da conversa com a IA (0.44). O Debug promete que o que ele viu fica cifrado, ou só na memória, e a
 * conversa vai para o disco sem cifra, com as cópias de segurança. Então, do que as ferramentas do Debug responderam, fica só a
 * frase do que foi feito. Enquanto a IA responde, ela tem o resultado inteiro; numa pergunta seguinte, ela olha de novo.
 *
 * Desde a 0.47.1 vale também para o que ela leu fora do trama: a tela de um sistema em que a pessoa entrou, um material, o que
 * um agente escreveu. Esse texto continua na memória até fechar o trama, para a conversa seguir; no disco fica a frase.
 */
import type { ChatMsg } from '../platform';
import { trazDeFora } from './novelos.ts';

const NOTA = 'O resultado não fica guardado na conversa. Se precisar dele, chame ver_debug de novo.';
export const doDebug = (ferramenta: string) => /_debug$/.test(ferramenta);
/** "Não achei a tela "/x". Há: T1 /, T2 /clientes." conta só até o primeiro ponto: o resto é para a IA. */
export const primeiraFrase = (t: string) => /^[\s\S]*?[.?](?=\s|$)/.exec(t)?.[0] ?? t;

const NOTA_DE_FORA = 'O que foi lido não fica guardado na conversa. Se precisar, leia de novo.';
type Resultado = Extract<ChatMsg, { role: 'tool' }>['results'][number];
/** Só na memória, e só do que veio de fora: o do Debug nem isso. */
const lidos = new Map<string, string>(), MAX_LIDOS = 60;
const chave = (at: number, r: Resultado) => `${at}:${r.id}:${r.name}`;

export const paraGuardar = (msgs: ChatMsg[]): ChatMsg[] => msgs.map((m) => (m.role !== 'tool' || !m.results.some((r) => doDebug(r.name) || trazDeFora(r.name)) ? m : {
  ...m, results: m.results.map((r) => {
    if (doDebug(r.name)) return r.summary ? { ...r, output: NOTA, summary: primeiraFrase(r.summary) } : r;
    if (!trazDeFora(r.name) || r.output === NOTA_DE_FORA) return r;
    lidos.set(chave(m.at, r), r.output);
    if (lidos.size > MAX_LIDOS) lidos.delete(lidos.keys().next().value!);
    return { ...r, output: NOTA_DE_FORA };
  }),
}));
/** A conversa para a IA continuar: o que ela leu nesta sessão volta ao lugar. */
export const comOLido = (msgs: ChatMsg[]): ChatMsg[] => msgs.map((m) => (m.role !== 'tool' ? m : { ...m, results: m.results.map((r) => (r.output === NOTA_DE_FORA ? { ...r, output: lidos.get(chave(m.at, r)) ?? r.output } : r)) }));
/** Conversas guardadas por uma versão anterior ainda têm o texto lido. Nulo: não havia o que tirar. */
export function limparGuardadas<C extends Record<string, ChatMsg[]>, H extends Record<string, { msgs: ChatMsg[] }[]>>(chats: C, historico: H): { chats: C; chatHistory: H } | null {
  const suja = (l: ChatMsg[]) => l.some((m) => m.role === 'tool' && m.results.some((r) => !doDebug(r.name) && trazDeFora(r.name) && r.output !== NOTA_DE_FORA));
  if (!Object.values(chats).some(suja) && !Object.values(historico).some((l) => l.some((h) => suja(h.msgs)))) return null;
  return { chats: Object.fromEntries(Object.entries(chats).map(([k, l]) => [k, paraGuardar(l)])) as C, chatHistory: Object.fromEntries(Object.entries(historico).map(([k, l]) => [k, l.map((h) => ({ ...h, msgs: paraGuardar(h.msgs) }))])) as H };
}
