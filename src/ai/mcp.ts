import { runTool } from './tools';
import { chamadaDeNovelo } from './novelos';

/** Ferramentas que o servidor MCP (Claude Desktop, programas logados) chama no app: as mesmas do chat.
 *  Chamada com token de novelo passa pela trava do trabalho; sem token, é o uso normal do MCP. `quem`: como a IA se apresentou. */
export async function handleMcp(tool: string, args: Record<string, unknown>, novelo = '', quem = ''): Promise<unknown> {
  const alias: Record<string, string> = { ler_mapa: 'ler_quadro', adicionar_ao_espaco: 'desenhar_mapa' };
  const nome = alias[tool] ?? tool;
  if (novelo) return chamadaDeNovelo(novelo, nome, args);
  const r = await runTool(nome, args, 'mcp', { quem });
  return r.output;
}
