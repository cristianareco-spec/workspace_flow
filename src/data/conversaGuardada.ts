/**
 * O que fica guardado da conversa com a IA (0.44). O Debug promete que o que ele viu fica cifrado, ou só na memória, e a
 * conversa vai para o disco sem cifra, com as cópias de segurança. Então, do que as ferramentas do Debug responderam, fica só a
 * frase do que foi feito. Enquanto a IA responde, ela tem o resultado inteiro; numa pergunta seguinte, ela olha de novo.
 */
import type { ChatMsg } from '../platform';

const NOTA = 'O resultado não fica guardado na conversa. Se precisar dele, chame ver_debug de novo.';
export const doDebug = (ferramenta: string) => /_debug$/.test(ferramenta);
/** "Não achei a tela "/x". Há: T1 /, T2 /clientes." conta só até o primeiro ponto: o resto é para a IA. */
export const primeiraFrase = (t: string) => /^[\s\S]*?[.?](?=\s|$)/.exec(t)?.[0] ?? t;

export const paraGuardar = (msgs: ChatMsg[]): ChatMsg[] => msgs.map((m) => (m.role !== 'tool' || !m.results.some((r) => doDebug(r.name)) ? m : {
  ...m, results: m.results.map((r) => (doDebug(r.name) && r.summary ? { ...r, output: NOTA, summary: primeiraFrase(r.summary) } : r)),
}));
