// Agente de mentira que fala como o Cursor, o Antigravity e o Copilot (0.41). A ordem dos avisos, os nomes e as respostas
// que ele aceita são os que os programas de verdade mostraram; o que ele faz vem escrito no pedido, uma ordem por linha
// (as mesmas do agente-falso.cjs, que passa a vez para este quando o trama abre um dos três).
const fs = require('node:fs'), http = require('node:http'), path = require('node:path'), { spawn } = require('node:child_process');
const a = process.argv.slice(2), QUEM = process.env.TRAMA_FROTA_AGENTE, de = (o) => a[a.indexOf(o) + 1], cwd = process.cwd(), e = process.env;
const anota = (o) => fs.appendFileSync(e.LOG_AGENTE || require('node:os').devNull, JSON.stringify(o) + '\n');
const dorme = (ms) => new Promise((r) => setTimeout(r, ms)), le = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
anota({ args: a, cwd, quem: QUEM, env: Object.fromEntries(Object.entries(e).filter(([k]) => /^(?:CURSOR|AGY|COPILOT)_/.test(k))) });
const sid = QUEM === 'cursor' ? (a.includes('--resume') ? de('--resume') : de('--new-session-id')) : QUEM === 'copilot' ? de('--session-id') : a.includes('--conversation') ? de('--conversation') : require('node:crypto').randomUUID(); // cada conversa tem o seu número, como no de verdade
const pedido = QUEM === 'cursor' ? (/^-/.test(a.at(-1)) || a.at(-1) === sid ? '' : a.at(-1)) : a.includes('-i') ? de('-i') : '';
const titulo = (t) => process.stdout.write(`\x1b]0;Teste - ${t}\x07`), osc = (s, msg) => process.stdout.write(`\x1b]7501;state=${s}:app=antigravity${msg ? `:msg=${Buffer.from(msg).toString('base64')}` : ''}\x07`);

/* ---------- a conversa que cada um grava ---------- */
const CONVERSA = { cursor: () => path.join(e.CURSOR_DATA_DIR, 'projects/copia/agent-transcripts', sid, `${sid}.jsonl`), antigravity: () => path.join(e.HOME, '.agy-falso', sid, 'transcript_full.jsonl'), copilot: () => path.join(e.COPILOT_HOME || path.join(e.HOME, '.copilot'), 'session-state', sid, 'events.jsonl') }[QUEM]();
const grava = (o) => { fs.mkdirSync(path.dirname(CONVERSA), { recursive: true }); fs.appendFileSync(CONVERSA, JSON.stringify(o) + '\n'); };
let passo = (() => { try { return fs.readFileSync(CONVERSA, 'utf8').split('\n').filter(Boolean).length; } catch { return 0; } })();
const passoAgy = (type, mais) => { const n = passo++; grava({ step_index: n, type, status: 'DONE', ...mais }); return n; };

/* ---------- ganchos ---------- */
const roda = (cmd, corpo) => new Promise((res) => { const p = spawn('sh', ['-c', cmd], { stdio: ['pipe', 'pipe', 'inherit'] }); let s = ''; p.stdout.on('data', (c) => { s += c; }); p.on('close', (cod) => res({ s, cod })); p.stdin.on('error', () => {}); p.stdin.end(corpo); vivo = p; });
let vivo = null;
async function gancho(ev, d) {
  if (QUEM === 'cursor') { // plugin da tarefa e arquivo do projeto; um "deny" de qualquer um vale, e gancho que falha com failClosed também nega
    const base = { conversation_id: sid, generation_id: 'g1', model: 'falso-1', session_id: sid, hook_event_name: ev, cursor_version: '2026.12.15', workspace_roots: [cwd], user_email: 'pessoa@exemplo.test', transcript_path: fs.existsSync(CONVERSA) ? CONVERSA : null, ...d }, l = [];
    for (const f of [path.join(de('--plugin-dir'), 'hooks/hooks.json'), path.join(cwd, '.cursor/hooks.json')]) l.push(...(le(f)?.hooks?.[ev] ?? []));
    let r = {}; for (const h of l) { const x = await roda(h.command, JSON.stringify(base)); let j = null; try { j = JSON.parse(x.s); } catch { /* vazio */ } if (!j && h.failClosed) return { permission: 'deny', user_message: 'gancho falhou' }; if (j?.permission === 'deny') return j; r = { ...r, ...j }; }
    return r;
  }
  if (QUEM === 'antigravity') {
    const g = le(path.join(de('--add-dir'), '.agents/plugins/trama-frota/hooks.json'))?.['trama-frota']?.[ev]; if (!g) return {};
    const x = await roda((g[0].hooks ?? g)[0].command, JSON.stringify({ hookEventName: ev, conversationId: sid, rootConversationId: sid, cwd, workspacePaths: [cwd, de('--add-dir')], transcriptPath: CONVERSA, artifactDirectoryPath: path.join(e.HOME, '.agy-falso', sid, 'arte'), modelName: 'falso', ...d })); try { return JSON.parse(x.s); } catch { return {}; }
  }
  const h = le(path.join(de('--plugin-dir'), 'hooks.json')).hooks[ev]?.[0]; if (!h || !e.COPILOT_HOOK_ALLOW_LOCALHOST) return {};
  const corpo = JSON.stringify(ev === 'PermissionRequest' ? { hookName: 'permissionRequest', sessionId: sid, timestamp: Date.now(), cwd, ...d, permissionSuggestions: [] } : { hook_event_name: ev, session_id: sid, timestamp: new Date().toISOString(), cwd, ...d });
  const cab = Object.fromEntries(Object.entries(h.headers).map(([k, v]) => [k, v.replace(/\$\{(\w+)\}/g, (_, n) => (h.allowedEnvVars.includes(n) ? e[n] : ''))]));
  return new Promise((res) => { const q = http.request(h.url, { method: 'POST', headers: { ...cab, 'content-type': 'application/json', 'content-length': Buffer.byteLength(corpo) } }, (r) => { let s = ''; r.on('data', (c) => { s += c; }); r.on('end', () => { if (r.statusCode !== 200) res({ behavior: 'deny', erro: r.statusCode }); else res(JSON.parse(s || '{}')); }); }); q.on('error', () => res({ behavior: 'deny' })); vivo = q; q.end(corpo); });
}

/* ---------- ferramentas ---------- */
let tecla = null; const esperaTecla = () => new Promise((r) => { tecla = r; });
let n = 0;
/** Mudar, ler e apagar arquivo. `faz` só roda se deixarem. */
async function arquivo(tipo, f, conteudo, faz) {
  const abs = path.resolve(cwd, f), id = `f${++n}`;
  if (QUEM === 'cursor') {
    const d = { tool_name: { escrever: 'Write', ler: 'Read', apagar: 'Delete' }[tipo], tool_input: { file_path: abs, ...(tipo === 'escrever' ? { content: conteudo } : {}) }, tool_use_id: id };
    const r = await gancho('preToolUse', d); anota({ oque: tipo, f, r: r.permission ?? 'nada' });
    if (r.permission === 'deny') { await gancho('postToolUseFailure', { ...d, error_message: `Tool blocked by a hook: ${r.user_message}\n\nTo view or modify configured hooks, go to x.`, failure_type: 'permission_denied', is_interrupt: false }); return; }
    if (tipo === 'apagar') { titulo('\u{1F510} Waiting for confirmation'); process.stdout.write(`\r\n Delete file: ${path.basename(f)}\r\n\r\n Delete\x1b[1Cthis\x1b[1Cfile?\r\n → Delete (y)\r\n   Keep (n)\r\n`); const t = await esperaTecla(); anota({ tecla: t, f }); titulo('⏳ Working ···'); if (t !== 'y') return; }
    faz(); await gancho('postToolUse', { ...d, tool_output: '{"success":true}' }); return;
  }
  if (QUEM === 'antigravity') {
    const toolCall = { id, name: tipo === 'ler' ? 'read_file' : 'write_file', args: { Path: abs, ...(tipo === 'ler' ? {} : { Content: conteudo }) } }, r = await gancho('PreToolUse', { stepIdx: passo, toolCall }); anota({ oque: tipo, f, r: r.decision ?? 'nada' });
    if (r.decision === 'deny') return;
    if (/\.env|\.npmrc/.test(f)) { osc('blocked:kind=permission', `Approve Edit: ${f}`); await esperaTecla(); osc('working'); }
    faz(); passoAgy('GENERIC'); await gancho('PostToolUse', { stepIdx: passo, toolCall, error: '', result: 'ok' }); return;
  }
  const t = { tool_name: tipo === 'ler' ? 'Read' : 'Write', tool_input: { path: abs, ...(tipo === 'ler' ? {} : { file_text: conteudo }) }, tool_use_id: id }; await gancho('PreToolUse', t);
  if (tipo !== 'ler') { const r = await gancho('PermissionRequest', { toolName: 'edit', toolInput: { file_path: abs, diff: `+${conteudo}` } }); anota({ oque: tipo, f, r: r.behavior ?? 'nada' }); if (r.behavior !== 'allow') return; }
  faz(); await gancho('PostToolUse', { ...t, tool_result: { result_type: 'success', text_result_for_llm: 'ok' } });
}
async function comando(c, codigo = 0) {
  const id = `c${++n}`;
  if (QUEM === 'cursor') {
    const d = { tool_name: 'Shell', tool_input: { command: c, cwd: '', timeout: 30000 }, tool_use_id: id, cwd: '' }; await gancho('preToolUse', d);
    const r = await gancho('beforeShellExecution', { command: c, cwd: '', sandbox: false, tool_use_id: id }); anota({ cmd: c, r: r.permission ?? 'nada' });
    if (r.permission !== 'allow') { await gancho('postToolUseFailure', { ...d, error_message: 'Command execution was blocked by a hook', failure_type: 'permission_denied', is_interrupt: false }); return; }
    await gancho('postToolUse', { ...d, tool_output: JSON.stringify({ output: codigo ? '1 teste falhou em Campo' : 'ok', exitCode: codigo }) }); return;
  }
  if (QUEM === 'antigravity') {
    const toolCall = { id, name: 'run_command', args: { CommandLine: c, WaitMsBeforeAsync: 5000, toolSummary: 'Teste' } }, r = await gancho('PreToolUse', { stepIdx: passo, toolCall }); anota({ cmd: c, r: r.decision ?? 'nada' });
    if (r.decision !== 'auto_approve') return;
    passoAgy('GENERIC'); await gancho('PostToolUse', { stepIdx: passo, toolCall, error: '', result: `Command exited with code ${codigo}.\n\nCommand output:\n${codigo ? '1 teste falhou em Campo' : 'ok'}` }); return;
  }
  const t = { tool_name: 'Bash', tool_input: { command: c }, tool_use_id: id }; await gancho('PreToolUse', t);
  const r = await gancho('PermissionRequest', { toolName: 'bash', toolInput: { command: c } }); anota({ cmd: c, r: r.behavior ?? 'nada' });
  if (r.behavior === 'allow') await gancho('PostToolUse', { ...t, tool_result: { result_type: 'success', text_result_for_llm: `${codigo ? '1 teste falhou em Campo' : 'ok'}\n<shellId: 1 completed with exit code ${codigo}>` } });
}
/** O agente faz uma pergunta que só aparece no terminal. */
async function perguntar(q) {
  if (QUEM === 'cursor') { titulo('\u{1F4AC} Waiting for you'); process.stdout.write(`\r\n${q}\r\n`); anota({ respondeu: await esperaTecla() }); titulo('⏳ Working ···'); return; }
  if (QUEM === 'antigravity') { const toolCall = { id: `p${++n}`, name: 'ask_question', args: { questions: [{ question: q }] } }; await gancho('PreToolUse', { stepIdx: passo, toolCall }); osc('blocked:kind=question', q); anota({ respondeu: await esperaTecla() }); osc('working'); passoAgy('GENERIC'); await gancho('PostToolUse', { stepIdx: passo, toolCall, error: '', result: 'ok' }); return; }
  await gancho('Notification', { notification_type: 'permission_prompt', message: q }); anota({ respondeu: await esperaTecla() });
}

/* ---------- a vez ---------- */
let trabalhando = false;
async function vez(prompt) {
  trabalhando = true;
  if (QUEM === 'cursor') { await gancho('beforeSubmitPrompt', { prompt, attachments: [] }); grava({ role: 'user', message: { content: [{ type: 'text', text: prompt }] } }); fs.mkdirSync(path.join(e.CURSOR_CONFIG_DIR, 'chats/h', sid), { recursive: true }); fs.writeFileSync(path.join(e.CURSOR_CONFIG_DIR, 'chats/h', sid, 'store.db'), ''); titulo('⏳ Working ···'); }
  if (QUEM === 'antigravity') { passoAgy('USER_INPUT', { source: 'USER_EXPLICIT', content: `<USER_REQUEST>\n${prompt}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nThe current local time is: 2026-12-23T02:57:07Z.\n</ADDITIONAL_METADATA>` }); osc('working'); await gancho('PreInvocation', { invocationNum: 0, initialNumSteps: passo }); }
  if (QUEM === 'copilot') { await gancho('SessionStart', { source: 'new' }); await gancho('UserPromptSubmit', { prompt }); grava({ type: 'user.message', data: { content: prompt } }); }
  const arq = (/arquivo (\S+)\. Leia e faça o que ele pede\.$/.exec(prompt) || [])[1];
  for (const l of (arq ? fs.readFileSync(arq, 'utf8') : prompt).split('\n')) { // sem arquivo, é a pessoa digitando no terminal
    const [, v, r] = /^(\w+) ?(.*)$/.exec(l) || []; if (!v) continue;
    if (v === 'escrever') { const [f, ...c] = r.split(' '), s = c.join(' ').replace(/\|/g, '\n') + '\n'; await arquivo('escrever', f, s, () => { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, s); }); }
    if (v === 'ler') await arquivo('ler', r, '', () => {});
    if (v === 'apagar') await arquivo('apagar', r, '', () => fs.rmSync(r));
    if (v === 'comando') await comando(r);
    if (v === 'falhar') await comando(r, 1);
    if (v === 'perguntar') await perguntar(r);
    if (v === 'esperar') await dorme(Number(r));
    if (v === 'Resolva') for (const f of fs.readFileSync(arq, 'utf8').split('\n').filter((x) => x.startsWith('- ')).map((x) => x.slice(2))) { const s = fs.readFileSync(f, 'utf8').split('\n').filter((x) => !/^(<{7}|={7}|>{7})/.test(x)).join('\n'); await arquivo('escrever', f, s, () => fs.writeFileSync(f, s)); }
    if (v === 'ajudante') { const era = QUEM === 'copilot' ? { agent_id: 'a1' } : { session_id: 'ajudante-0001', conversation_id: 'ajudante-0001' }; await gancho(QUEM === 'cursor' ? 'stop' : 'Stop', QUEM === 'antigravity' ? { conversationId: 'ajudante-0001', terminationReason: 'NO_TOOL_CALL', fullyIdle: true } : { ...era, status: 'completed' }); }
    if (v === 'refazer') { const d = { command: r, cwd: '', sandbox: false }; void gancho('beforeShellExecution', d); await dorme(500); const x = await gancho('beforeShellExecution', d); anota({ cmd: r, r: x.permission }); }
    if (v === 'cair') { // a conta não deixa mais
      const m = 'You have hit your usage limit';
      if (QUEM === 'cursor') { await gancho('stop', { status: 'error', loop_count: 0 }); await dorme(80); grava({ type: 'turn_ended', status: 'error', error: m }); titulo('✅ Ready'); }
      if (QUEM === 'antigravity') { osc('idle'); await gancho('Stop', { terminationReason: 'ERROR', error: 'Error 429, Status: RESOURCE_EXHAUSTED', fullyIdle: true }); }
      if (QUEM === 'copilot') { await gancho('ErrorOccurred', {}); grava({ type: 'session.error', data: { errorType: 'query', statusCode: 402, message: m } }); }
      trabalhando = false; return;
    }
    if (v === 'trocar') trocado = true;
    if (v === 'morrer') process.exit(3);
    if (parou) { parou = false; return; }
  }
  const fala = `Terminei com ${QUEM}.`; trabalhando = false;
  if (QUEM === 'cursor') { // os dois saem juntos e podem chegar trocados
    const l = [['afterAgentResponse', { text: fala }], ['stop', { status: 'completed', loop_count: 0 }]]; if (trocado) l.reverse();
    for (const [ev, d] of l) await gancho(ev, d); grava({ role: 'assistant', message: { content: [{ type: 'text', text: fala }] } }); grava({ type: 'turn_ended', status: 'success' }); titulo('✅ Ready'); }
  if (QUEM === 'antigravity') { passoAgy('PLANNER_RESPONSE', { content: fala }); osc('done', fala); await gancho('Stop', { terminationReason: 'NO_TOOL_CALL', error: '', fullyIdle: true }); }
  if (QUEM === 'copilot') { await gancho('Stop', { stop_reason: 'end_turn' }); await dorme(10); grava({ type: 'assistant.message', data: { content: fala, toolRequests: [] } }); }
}
/** Esc no terminal: nenhum deles conta isso do mesmo jeito. */
let parou = false, trocado = false;
async function esc() {
  if (!trabalhando) return;
  parou = true; trabalhando = false;
  if (QUEM === 'cursor') { await gancho('stop', { status: 'error', loop_count: 0 }); await gancho('stop', { status: 'aborted', loop_count: 0 }); grava({ type: 'turn_ended', status: 'aborted' }); titulo('✅ Ready'); return; } // a conexão do pedido continua aberta
  // derruba só o shell do gancho: o mensageiro pode continuar aberto, como no Windows
  try { vivo?.kill?.(); vivo?.destroy?.(); } catch { /* já acabou */ }
  if (QUEM === 'antigravity') { passoAgy('GENERIC', { status: 'CANCELED' }); osc('idle'); } else grava({ type: 'abort' });
}

/* ---------- abrir ---------- */
process.stdin.setRawMode(true);
let linha = '', aceita = QUEM !== 'copilot', colando = false;
process.stdin.on('data', (c) => {
  let s = String(c);
  if (!aceita) { if (s.includes('\r')) { aceita = true; anota({ confiou: true }); if (e.SEM_CONTA) { process.stdout.write('\r\nPlease\x1b[1Cuse\x1b[1C/login to sign in to use Copilot\r\n'); return; } void abre(); } return; }
  if (tecla) { const r = tecla; tecla = null; r(s); return; }
  if (s === '\x1b') { void esc(); return; }
  s = s.replace(/\x1b\[200~/g, () => { colando = true; return ''; }).replace(/\x1b\[201~/g, () => { colando = false; return ''; });
  for (const x of s) { if (x === '\x15') linha = ''; else if (x === '\r' && !colando) { const p = linha; linha = ''; if (p && !e.SURDO) void vez(p); } else linha += x; }
});
const abre = async () => { if (QUEM === 'cursor' && !a.includes('--resume')) await gancho('sessionStart', {}); if (QUEM === 'antigravity') await gancho('SessionStart', {}); if (pedido) await vez(pedido); };
(async () => {
  await dorme(50);
  if (QUEM === 'copilot') { process.stdout.write('│\x1b[m \x1b[1mConfirm folder trust\x1b[97C│\r\n│ Do you trust the files in this folder?\x1b[79C│\r\n│ ❯ 1. Yes │\r\n│   2. Yes, and remember this folder for future sessions │\r\n│   3. No (Esc) │\r\n'); return; }
  if (QUEM === 'antigravity') { osc('blocked:kind=auth', 'Sign in required'); if (e.SEM_CONTA) return; await dorme(60); osc('idle'); }
  if (QUEM === 'cursor' && !a.includes('--trust')) { process.stdout.write('Workspace Trust Required\r\n Do you trust the contents of this directory?\r\n [a] Trust this workspace\r\n'); await esperaTecla(); }
  if (QUEM === 'cursor' && e.SEM_CONTA) { process.stdout.write('Cursor Agent\r\n Press\x1b[1Cany\x1b[1Ckey to log in...\r\n'); return; }
  await abre();
})();
