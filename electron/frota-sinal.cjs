// Mensageiro dos ganchos da Frota (0.41). O Codex, o Cursor e o Antigravity chamam este script a cada aviso e mandam os
// dados pela entrada; aqui eles seguem para o trama (127.0.0.1) e a resposta volta pela saída, já na língua de cada um
// (frota-agentes.cjs). O Claude Code e o Copilot falam com o trama direto.
//
// Se o trama não responder, ninguém aprovou nada: o Cursor recebe um não, o Antigravity pergunta no terminal, e o Codex
// recebe silêncio, que para ele é seguir com a pergunta de sempre.
const http = require('node:http');
const { TRAMA_FROTA_URL: ONDE, TRAMA_FROTA_PASSE: PASSE = '', TRAMA_FROTA_AGENTE: QUEM = 'codex' } = process.env;
/** Um pouco menos que o prazo do gancho (12 h): se o do programa vencesse antes, ele decidiria sozinho. */
const PRAZO = (Number(process.env.TRAMA_FROTA_PRAZO) || 43_000) * 1000;

const SEM_RESPOSTA = {
  cursor: { porta: /^(?:before(?:Shell|MCP)Execution|preToolUse)$/, tem: (r) => /^(?:allow|deny)$/.test(r?.permission), senao: { permission: 'deny', user_message: 'O trama não respondeu, então o pedido foi negado.', agent_message: 'O trama não respondeu, então o pedido foi negado.' } },
  antigravity: { porta: /^PreToolUse$/, tem: (r) => typeof r?.decision === 'string', senao: { decision: 'force_ask', reason: 'O trama não respondeu. Confira e responda aqui.' } },
}[QUEM];
/** O que sai para o programa. `r` = resposta do trama, ou null quando ela não veio. */
function saida(ev, r) {
  if (!SEM_RESPOSTA) return r && Object.keys(r).length ? r : null; // Codex: calado, a não ser que haja uma decisão
  if (ev && !SEM_RESPOSTA.porta.test(ev)) return r ?? {};
  // numa ferramenta do Cursor que não precisa de sim, o trama responde {} de propósito
  return SEM_RESPOSTA.tem(r) || (r && ev === 'preToolUse') ? r : SEM_RESPOSTA.senao;
}

/** Manda o aviso e devolve a resposta, ou null quando o trama não respondeu. */
const mandar = (corpo) => new Promise((ok) => {
  let url; try { url = new URL(ONDE); } catch { ok(null); return; }
  const req = http.request(url, { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(corpo), 'x-trama-frota': PASSE } }, (res) => {
    let r = '';
    res.setEncoding('utf8');
    res.on('data', (c) => { r += c; });
    res.on('error', () => ok(null)); res.on('aborted', () => ok(null));
    res.on('end', () => { if (res.statusCode !== 200) { ok(null); return; } try { ok(JSON.parse(r || '{}')); } catch { ok(null); } });
  });
  req.on('error', () => ok(null));
  setTimeout(() => { ok(null); req.destroy(); }, PRAZO);
  req.end(corpo);
});

let corpo = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { corpo += c; });
process.stdin.on('error', () => process.exit(0));
process.stdin.on('end', async () => {
  corpo = corpo.replace(/^\uFEFF/, ''); // o PowerShell pode pôr uma marca invisível no começo
  let ev = ''; try { const d = JSON.parse(corpo); ev = d.hook_event_name ?? d.hookEventName ?? ''; } catch { /* sem nome: vale a resposta mais segura */ }
  const s = saida(ev, await mandar(corpo));
  if (s) process.stdout.write(JSON.stringify(s), () => process.exit(0)); else process.exit(0);
});
