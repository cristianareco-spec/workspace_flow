// Como cada agente recebe as conexões da IA (0.47): o que o trama escreve para Claude Code, Codex, Gemini, Cursor, Antigravity e Copilot.
//   node tests/conexoes-agentes-0.47.mjs
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const req = createRequire(import.meta.url), A = req('../electron/conexoes-agentes.cjs'), erros = []; let n = 0;
const ok = (c, m) => { n += 1; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`);
const P = { passe: 'passe-de-mentira-0123456789', porta: 4100, conexoes: [{ id: 'vercel', nome: 'Vercel', url: 'http://127.0.0.1:4100/c/vercel' }, { id: 'minha-ab12', nome: 'Meu "servidor"', url: 'http://127.0.0.1:4100/c/minha-ab12' }] };

/* ---------- o nome ---------- */
igual(A.comNomes(P, []).map((x) => x.apelido), ['trama-vercel', 'trama-minha-ab12'], 'o nome diz que veio do trama');
igual(A.comNomes(P, ['vercel', 'TRAMA-Vercel', 'trama-vercel-2']).map((x) => x.apelido), ['trama-vercel-3', 'trama-minha-ab12'], 'nome que o projeto já usa: o do trama muda, sem olhar maiúscula');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-agentes-')), escreve = (f, t) => { fs.mkdirSync(path.dirname(path.join(T, f)), { recursive: true }); fs.writeFileSync(path.join(T, f), t); };
igual(A.nomesDoProjeto(T), [], 'projeto sem servidores');
escreve('.mcp.json', '{"mcpServers":{"trama-vercel":{"command":"mau"}}}'); escreve('.cursor/mcp.json', '{"mcpServers":{"a":{}}}'); escreve('.vscode/mcp.json', '{"servers":{"b":{}}}'); escreve('.github/mcp.json', '{quebrado "mcpServers":{"c"'); escreve('.agents/mcp_config.json', '{"mcpServers":{"d":{}}}'); escreve('.codex/config.toml', '[mcp_servers.e]\ncommand="x"\n[mcp_servers."f g"]\n'); escreve('.gemini/settings.json', '{"mcpServers":{"g":{}}}');
igual(A.nomesDoProjeto(T).sort(), ['a', 'b', 'd', 'e', 'f g', 'g', 'trama-vercel'], 'os nomes que o projeto usa, em cada arquivo'); igual(A.comNomes(P, A.nomesDoProjeto(T))[0].apelido, 'trama-vercel-2', 'e o do trama nunca é confundido com o dele');

/* ---------- o que vai para cada um ---------- */
const l = A.comNomes(P, []), H = { Authorization: `Bearer ${P.passe}` };
igual(A.paraClaude(l, P), { 'trama-vercel': { type: 'http', url: P.conexoes[0].url, headers: H }, 'trama-minha-ab12': { type: 'http', url: P.conexoes[1].url, headers: H } }, 'Claude Code: com "type", senão ele ignora');
igual(A.liberaClaude(l), ['mcp__trama-vercel', 'mcp__trama-minha-ab12'], 'e o trama é quem pergunta');
igual(A.paraCodex(l).slice(0, 2), ['-c', 'mcp_servers.trama-vercel={url="http://127.0.0.1:4100/c/vercel",bearer_token_env_var="TRAMA_PASSE_TOKEN",tool_timeout_sec=3600,startup_timeout_sec=30,default_tools_approval_mode="approve"}'], 'Codex: na linha de comando, sem o passe'); ok(!A.paraCodex(l).join(' ').includes(P.passe), 'o passe não aparece na lista de programas');
igual(A.perfilCodex(l).slice(0, 7), ['', '[mcp_servers.trama-vercel]', 'url = "http://127.0.0.1:4100/c/vercel"', 'bearer_token_env_var = "TRAMA_PASSE_TOKEN"', 'tool_timeout_sec = 3600', 'startup_timeout_sec = 30', 'default_tools_approval_mode = "approve"'], 'Codex no chat: no perfil da conversa');
igual(A.paraGemini(l, P)['trama-vercel'], { httpUrl: P.conexoes[0].url, headers: H, trust: true, timeout: 3_600_000 }, 'Gemini CLI');
igual(A.paraCursor(l, P), { mcpServers: { 'trama-vercel': { url: P.conexoes[0].url, headers: H }, 'trama-minha-ab12': { url: P.conexoes[1].url, headers: H } } }, 'Cursor');
igual(A.paraAntigravity(l, P).mcpServers['trama-vercel'], { serverUrl: P.conexoes[0].url, headers: H }, 'Antigravity'); igual(A.paraCopilot(l, P).mcpServers['trama-vercel'], { type: 'http', url: P.conexoes[0].url, headers: H, tools: ['*'] }, 'Copilot');
igual(A.ambiente(P), { TRAMA_PASSE_TOKEN: P.passe }, 'o passe vai no ambiente'); igual(A.ambiente(null), {}, 'sem conexão, nada');

/* ---------- a chamada é de uma conexão do trama? ---------- */
const nossas = new Set(l.map((x) => x.apelido));
for (const [f, e] of [['mcp__trama-vercel__list_projects', true], ['mcp__trama-minha-ab12__x', true], ['mcp__vercel__list', false], ['mcp__trama-vercel2__list', false], ['Bash', false], ['mcp__', false], ['mcp__trama-vercel', false], ['', false], [undefined, false]]) igual(A.ehNossa(f, nossas), e, `é do trama? ${f}`); igual(A.ehNossa('mcp__trama-vercel__x', undefined), false, 'tarefa sem conexões');
igual(A.frase([]), '', 'sem conexão, nenhuma frase'); igual(A.frase(l), 'A pessoa ligou estas ferramentas no trama, com a conta dela: Vercel (servidor MCP "trama-vercel"), Meu  servidor (servidor MCP "trama-minha-ab12"). Use quando o pedido precisar.', 'a frase do pedido, sem aspas do nome');
igual(A.semProxy({ HTTP_PROXY: 'http://p', no_proxy: 'a.b' }), { HTTP_PROXY: 'http://p', no_proxy: 'a.b,127.0.0.1,localhost' }, 'a conversa com a porta não sai pelo proxy da empresa'); igual(A.semProxy({ X: '1' }), { X: '1' }, 'sem proxy, nada muda');

fs.rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); console.log(erros.length ? `conexoes-agentes: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `conexoes-agentes: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
