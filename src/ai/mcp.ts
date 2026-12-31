import { chamadaDeNovelo } from './novelos';
import { conversa, conversaDoPrograma, usarNaConversa } from './trava';

/** Ferramentas que o servidor MCP (Claude Desktop, programas logados) chama no app: as mesmas do chat, pela mesma trava.
 *  `novelo`: o código do trabalho, da conversa do chat ou da ligação de uma IA de fora. `quem`: como a IA se apresentou. */
export async function handleMcp(tool: string, args0: Record<string, unknown>, novelo = '', quem = ''): Promise<unknown> {
  const alias: Record<string, string> = { ler_mapa: 'ler_quadro', adicionar_ao_espaco: 'desenhar_mapa' };
  // Quem põe `__conexao` é o servidor do trama (electron/mcp-stdio.cjs), por cima do que a IA mandar.
  const nome = alias[tool] ?? tool, { __conexao, ...args } = args0 ?? {};
  // O motor já recusa (electron/main.cjs). Aqui também: sem código não dá para saber de quem é o pedido nem o que ela já leu.
  if (!novelo) throw new Error('Ligação sem código. Feche e abra de novo o programa ligado ao trama.');
  const doChat = conversaDoPrograma(novelo);
  // O motor avisa que a IA leu um serviço conectado (electron/agents.cjs). Só desconfia mais: não faz mal se vier de outro lugar.
  if (nome === 'leu_de_fora') { if (doChat) doChat.leuDeFora = true; return { ok: true }; }
  if (doChat) return (await usarNaConversa(doChat, nome, args, quem)).output;
  if (__conexao !== novelo) return chamadaDeNovelo(novelo, nome, args);
  return (await usarNaConversa(conversa(`mcp:${novelo}`, 'mcp', quem), nome, args, quem)).output;
}
