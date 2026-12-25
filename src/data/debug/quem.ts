/**
 * Que IA está olhando o sistema agora, para o logo dela aparecer trabalhando. O nome vem da conversa do trama ou do programa
 * de fora (o `clientInfo` com que ele se apresenta ao servidor MCP). Serve só para achar a marca nesta lista: o texto de
 * fora nunca aparece na tela.
 */
export type QuemIA = { /** O ícone (AgenteVivo.tsx). Vazio quando a marca não é conhecida. */ icone: string; /** Com o artigo, para a frase da faixa. */ nome: string };
const MARCAS: [RegExp, QuemIA][] = [
  [/antigravity/, { icone: 'antigravity', nome: 'O Antigravity' }], [/cursor/, { icone: 'cursor', nome: 'O Cursor' }], [/copilot/, { icone: 'copilot', nome: 'O Copilot' }], [/opencode/, { icone: 'opencode', nome: 'O opencode' }],
  [/codex/, { icone: 'codex', nome: 'O Codex' }], [/chatgpt|openai/, { icone: 'codex', nome: 'O ChatGPT' }], [/gemini/, { icone: 'gemini', nome: 'O Gemini' }], [/claude|anthropic/, { icone: 'claude', nome: 'O Claude' }],
];
const NINGUEM: QuemIA = { icone: '', nome: 'A IA' };
export const quemE = (nome: unknown): QuemIA => { const t = typeof nome === 'string' ? nome.slice(0, 60).toLowerCase() : ''; return MARCAS.find(([r]) => r.test(t))?.[1] ?? NINGUEM; };
