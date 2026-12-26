// Agente de mentira para os testes da frota (0.41): recebe os mesmos argumentos e fala com os mesmos ganchos do
// Claude Code (HTTP) e do Codex (comando). O Cursor, o Antigravity e o Copilot ficam em agente-outros.cjs. O que ele faz vem escrito no pedido, uma ordem por linha.
if (/^(?:cursor|antigravity|copilot)$/.test(process.env.TRAMA_FROTA_AGENTE)) require('./agente-outros.cjs');
else {
const fs = require('fs'), http = require('http'), { casca } = require('./casca.cjs');
const a = process.argv.slice(2), claude = a.includes('--settings');
fs.appendFileSync((process.env.LOG_AGENTE || require('os').devNull), JSON.stringify({ args: a, cwd: process.cwd() }) + '\n');
const sid = claude ? (a[a.indexOf('--session-id') + 1] || a[a.indexOf('--resume') + 1]) : (a[0] === 'resume' ? a.find((x) => /^01a29e00/.test(x)) : '01a29e00-136c-79c0-9707-a608a2e225a8');
const cfg = claude ? JSON.parse(fs.readFileSync(a[a.indexOf('--settings') + 1], 'utf8')) : null;
function sinal(ev, d = {}) {
  const corpo = JSON.stringify({ session_id: sid, cwd: process.cwd(), hook_event_name: ev, ...d });
  if (claude) { const h = cfg.hooks[ev]?.[0].hooks[0]; if (!h) return Promise.resolve({});
    return new Promise((res) => { const q = http.request(h.url, { method: 'POST', headers: { ...h.headers, 'content-length': Buffer.byteLength(corpo) } }, (r) => { let s = ''; r.on('data', (c) => s += c); r.on('end', () => res(s ? JSON.parse(s) : {})); }); q.on('error', () => res({})); atual = q; q.end(corpo); }); }
  const linha = a.find((x) => x.startsWith('hooks.' + ev + '=')); if (!linha) return Promise.resolve({});
  const cmd = /command='([^']+)'/.exec(linha)[1];
  return casca(cmd, corpo, 'codex').fim.then(({ s }) => (s ? JSON.parse(s) : {}));
}
if (process.env.NAO_COMECA) process.exit(1);
let atual = null;
// "guardar escrever a.js 1;;escrever b.js 2": o que ele faz quando o trama devolver uma falha (a primeira guardada, depois a segunda…)
const guardadas = [];
async function vez(prompt) {
  let fala = 'Terminei.';
  await sinal('UserPromptSubmit', { prompt });
  const arq = (/arquivo (\S+)\. Leia e faça o que ele pede\.$/.exec(prompt) || [])[1];
  const cru = arq ? fs.readFileSync(arq, 'utf8') : prompt, devolvido = /^O trama rodou a conferência/.test(cru);
  for (const l of devolvido ? (guardadas.shift() ?? '').split(';;') : cru.split('\n')) { // sem arquivo, é a pessoa digitando no terminal
    const [, v, r] = /^(\w+) ?(.*)$/.exec(l) || []; if (!v) continue;
    if (v === 'escrever') { const [f, ...c] = r.split(' '); await sinal('PreToolUse', { tool_name: claude ? 'Write' : 'apply_patch', tool_input: { file_path: process.cwd() + '/' + f } }); fs.mkdirSync(require('path').dirname(f), { recursive: true }); fs.writeFileSync(f, c.join(' ').replace(/\|/g, '\n') + '\n'); await sinal('PostToolUse', { tool_name: claude ? 'Write' : 'apply_patch', tool_input: { file_path: process.cwd() + '/' + f } }); }
    if (v === 'comando') { const d = { tool_name: 'Bash', tool_input: { command: r } }; await sinal('PreToolUse', d); const x = await sinal('PermissionRequest', d); fs.appendFileSync((process.env.LOG_AGENTE || require('os').devNull), JSON.stringify({ cmd: r, r: x.hookSpecificOutput?.decision?.behavior ?? 'nada' }) + '\n');
      if (!x.hookSpecificOutput) await new Promise((z) => setTimeout(z, 1000)); // sem decisão, a pergunta fica no terminal, e a pessoa leva um tempo para responder lá
      if (x.hookSpecificOutput?.decision?.behavior !== 'deny') await sinal('PostToolUse', d); }
    if (v === 'noterminal') { const d = { tool_name: 'Bash', tool_input: { command: r } }; sinal('PermissionRequest', d); await new Promise((z) => setTimeout(z, 700)); atual.destroy(); await new Promise((z) => setTimeout(z, 500)); }
    if (v === 'ler') { const d = { tool_name: 'Read', tool_input: { file_path: process.cwd() + '/' + r } }; await sinal('PreToolUse', d); await sinal('PostToolUse', d); }
    if (v === 'falhar' || v === 'passar') { const d = { tool_name: 'Bash', tool_input: { command: r } }; await sinal('PreToolUse', d); await new Promise((z) => setTimeout(z, 250)); await sinal(v === 'falhar' ? 'PostToolUseFailure' : 'PostToolUse', { ...d, ...(v === 'falhar' ? { error: 'Command exited with non-zero status code 1\n1 teste falhou em Campo' } : {}) }); }
    if (v === 'guardar') guardadas.push(r);
    if (v === 'dizer') fala = r;
    if (v === 'esperar') await new Promise((z) => setTimeout(z, Number(r)));
    if (v === 'morrer') process.exit(3);
    if (v === 'cair') { await sinal('StopFailure', { error: 'rate_limit' }); return; } // o limite do plano acabou
    if (v === 'Resolva') for (const f of fs.readFileSync(arq, 'utf8').split('\n').filter((x) => x.startsWith('- ')).map((x) => x.slice(2))) if (!process.env.NAO_RESOLVE) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split('\n').filter((x) => !/^(<{7}|={7}|>{7})/.test(x)).join('\n'));
  }
  await sinal('Stop', { last_assistant_message: fala });
}
// todo agente de verdade desenha a tela ao abrir. Num Windows anterior ao 24H2, o terminal só entrega o que o trama digita depois disso
process.stdout.write('\x1b[1mAgente de teste\x1b[m\r\n');
if (process.env.PERGUNTA_CONFIANCA) process.stdout.write('\x1b[1mTrust\x1b[1Cthis\x1b[1Crepository?\r\n');
process.stdin.setRawMode(true);
let linha = '';
// MENUS: como nos programas de verdade, "/model" abre uma lista, e Esc duas vezes abre a de voltar, que desfaz o trabalho
let menu = '', esc = 0;
function noMenu(x) {
  if (x !== '\r' && x !== '\x1b') return; if (x === '\r') { fs.appendFileSync(process.env.LOG_AGENTE, JSON.stringify({ escolheu: menu }) + '\n'); if (menu === 'voltar') fs.writeFileSync('desfeito.txt', 'o agente desfez o trabalho'); } menu = '';
}
function abreMenu(x) {
  if (!process.env.MENUS) return false; if (menu) { noMenu(x); return true; }
  if (x === '\x1b') { if (++esc === 2) { esc = 0; if (!linha) menu = 'voltar'; } return true; } esc = 0;
  if (x === '\r' && linha.startsWith('/')) { menu = linha === '/model' ? 'model' : ''; linha = ''; return true; } return false;
}
process.stdin.on('data', (c) => { for (const x of String(c)) { if (abreMenu(x)) continue; if (x === '\r') { const p = linha; linha = ''; if (p && !process.env.SURDO) vez(p); } else if (x === '\x15') linha = ''; else linha += x; } }); // Ctrl+U apaga a linha
setTimeout(() => sinal('SessionStart').then(() => vez(a.at(-1))), process.env.PERGUNTA_CONFIANCA ? 900 : 50);
}
