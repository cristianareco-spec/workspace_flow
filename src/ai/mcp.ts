import { runTool } from './tools';

/** Ferramentas que o servidor MCP (Claude Desktop) chama no app: as mesmas do chat. */
export async function handleMcp(tool: string, args: Record<string, unknown>): Promise<unknown> {
  const alias: Record<string, string> = { ler_mapa: 'ler_quadro', adicionar_ao_espaco: 'desenhar_mapa' };
  const r = await runTool(alias[tool] ?? tool, args, 'mcp');
  return r.output;
}
