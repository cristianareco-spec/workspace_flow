import { runTool } from './tools';
import { chamadaDeNovelo } from './novelos';

/** Ferramentas que o servidor MCP (Claude Desktop, programas logados) chama no app: as mesmas do chat.
 *  Chamada com token de novelo passa pela trava do trabalho; sem token, é o uso normal do MCP. */
export async function handleMcp(tool: string, args: Record<string, unknown>, novelo = ''): Promise<unknown> {
  const alias: Record<string, string> = { ler_mapa: 'ler_quadro', adicionar_ao_espaco: 'desenhar_mapa' };
  const nome = alias[tool] ?? tool;
  if (novelo) return chamadaDeNovelo(novelo, nome, args);
  const r = await runTool(nome, args, 'mcp');
  return r.output;
}
