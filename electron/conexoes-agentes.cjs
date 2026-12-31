/**
 * Como cada agente recebe as conexões da IA (0.47). Todos recebem a mesma coisa: o endereço da porta do trama e o passe desta
 * conversa ou tarefa. Muda só o jeito que cada programa aceita. Quem decide o que passa é o trama (electron/conexoes.cjs), por isso
 * o agente chama sem perguntar de novo: uma pergunta só, e é a do trama.
 */
const fs = require('./disco.cjs'), path = require('node:path');

const VAR = 'TRAMA_PASSE_TOKEN', HORA = 3600, curto = (s) => String(s ?? '').replace(/[\p{C}"]+/gu, ' ').trim().slice(0, 40);
const lerTexto = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } }, lerJson = (f) => { try { return JSON.parse(lerTexto(f)); } catch { return null; } };
/** Os servidores que o projeto já traz. Um nome igual ao nosso faria o programa dele passar pela porta que a pessoa liberou. */
function nomesDoProjeto(pasta) {
  const l = new Set();
  for (const f of ['.mcp.json', '.cursor/mcp.json', '.vscode/mcp.json', '.github/mcp.json', '.agents/mcp_config.json', '.gemini/settings.json', '.claude/settings.json', '.claude/settings.local.json']) { const j = lerJson(path.join(pasta, f)); for (const k of ['mcpServers', 'servers']) if (j?.[k] && typeof j[k] === 'object') for (const n of Object.keys(j[k])) l.add(n); }
  for (const m of lerTexto(path.join(pasta, '.codex/config.toml')).matchAll(/^\s*\[\s*mcp_servers\s*\.\s*(?:"([^"\n]+)"|'([^'\n]+)'|([\w-]+))/gm)) l.add(m[1] ?? m[2] ?? m[3]);
  return [...l];
}
/**
 * O nome que o agente vê, sempre com "trama-" na frente: a pessoa pode já ter um "vercel" dela no Claude Code ou no Codex, e os dois
 * juntos dariam erro, ou deixariam passar sem perguntar o que é dela. Se alguém já usa até este nome, o nosso muda.
 */
function comNomes(p, ocupados = []) {
  const usados = new Set(ocupados.map((x) => String(x).toLowerCase()));
  return (p?.conexoes ?? []).map((c) => { const base = `trama-${c.id}`; let apelido = base; for (let i = 2; usados.has(apelido); i++) apelido = `${base}-${i}`; usados.add(apelido); return { ...c, apelido }; });
}
const cada = (l, f) => Object.fromEntries(l.map((c) => [c.apelido, f(c)])), dono = (p) => ({ Authorization: `Bearer ${p.passe}` });

const paraClaude = (l, p) => cada(l, (c) => ({ type: 'http', url: c.url, headers: dono(p) })), liberaClaude = (l) => l.map((c) => `mcp__${c.apelido}`);
/** O Codex lê o passe do ambiente. Os nomes das variáveis com TOKEN ele não repassa para os comandos que roda. */
const doCodex = (c) => [['url', JSON.stringify(c.url)], ['bearer_token_env_var', `"${VAR}"`], ['tool_timeout_sec', HORA], ['startup_timeout_sec', 30], ['default_tools_approval_mode', '"approve"']];
/** Na Frota, pela linha de comando. No chat, dentro do perfil daquela conversa: no Windows ele pode abrir por um .cmd, que estraga as aspas. */
const paraCodex = (l) => l.flatMap((c) => ['-c', `mcp_servers.${c.apelido}={${doCodex(c).map((x) => x.join('=')).join(',')}}`]);
const perfilCodex = (l) => l.flatMap((c) => ['', `[mcp_servers.${c.apelido}]`, ...doCodex(c).map((x) => x.join(' = '))]);
const paraGemini = (l, p) => cada(l, (c) => ({ httpUrl: c.url, headers: dono(p), trust: true, timeout: HORA * 1000 }));
const paraCursor = (l, p) => ({ mcpServers: cada(l, (c) => ({ url: c.url, headers: dono(p) })) });
const paraAntigravity = (l, p) => ({ mcpServers: cada(l, (c) => ({ serverUrl: c.url, headers: dono(p) })) });
const paraCopilot = (l, p) => ({ mcpServers: cada(l, (c) => ({ type: 'http', url: c.url, headers: dono(p), tools: ['*'] })) });
const ambiente = (p) => (p ? { [VAR]: p.passe } : {});

/** Esta chamada é de uma conexão do trama? Então quem pergunta é ele, e o quadro não repete a pergunta. */
const ehNossa = (ferramenta, nossas) => { const m = /^mcp__(.+?)__./.exec(String(ferramenta ?? '')); return !!m && !!nossas?.has(m[1]); };
/** Uma linha para o pedido: sem ela o agente pode responder que não tem como ver a Vercel. */
const frase = (l) => (l.length ? `A pessoa ligou ${l.length > 1 ? 'estas ferramentas' : 'esta ferramenta'} no trama, com a conta dela: ${l.map((c) => `${curto(c.nome)} (servidor MCP "${c.apelido}")`).join(', ')}. Use quando o pedido precisar.` : '');
/** A porta é deste computador: a conversa com ela não pode sair pelo proxy da empresa. */
function semProxy(env) {
  if (!Object.keys(env).some((k) => /^(?:https?|all)_proxy$/i.test(k) && env[k])) return env; const ks = Object.keys(env).filter((k) => /^no_proxy$/i.test(k)), e = { ...env };
  for (const k of ks.length ? ks : ['NO_PROXY']) e[k] = [...new Set([...String(e[k] ?? '').split(',').map((x) => x.trim()), '127.0.0.1', 'localhost'])].filter(Boolean).join(','); return e;
}
module.exports = { nomesDoProjeto, comNomes, frase, paraClaude, liberaClaude, paraCodex, perfilCodex, paraGemini, paraCursor, paraAntigravity, paraCopilot, ambiente, ehNossa, semProxy, VAR };
