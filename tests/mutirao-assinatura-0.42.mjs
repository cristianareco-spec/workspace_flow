// O que cada programa de assinatura diz (0.42): se terminou de verdade, por que falhou e quanto gastou até agora.
// Só regras.  node tests/mutirao-assinatura-0.42.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { leitor } = require('../electron/leitura.cjs');
const { medidor } = require('../electron/gasto.cjs');

let n = 0, ruim = 0;
const ok = (c, m) => { n++; if (!c) { ruim++; console.log('  ✗', m); } };
const le = (agente, linhas, stderr = '') => { const l = leitor(agente, { claude: 'Claude Code', codex: 'Codex', gemini: 'Gemini CLI' }[agente]); if (stderr) l.stderr(stderr); linhas.forEach((o) => l.linha(o)); return l; };
const nv = (l, codigo) => l.erro({ novelo: true, codigo, texto: 'algo na tela' });

/* ---------- Terminou? ---------- */
const bom = { claude: { type: 'result', subtype: 'success', is_error: false, result: 'ok' }, codex: { type: 'turn.completed', usage: {} }, gemini: { type: 'result', status: 'success', stats: {} } };
for (const [a, o] of Object.entries(bom)) {
  ok(!nv(le(a, [o]), 0) && !nv(le(a, [o]), 1) && !nv(le(a, [o]), null), `${a}: disse que terminou, então terminou, saia como sair`);
  ok(nv(le(a, []), 1) && nv(le(a, []), null), `${a}: caiu antes do fim`);
  ok(!nv(le(a, []), 0), `${a}: saiu bem sem dizer nada (versão antiga)`);
}
ok(nv(le('claude', [{ type: 'result', is_error: true, result: "You've hit your limit" }]), 0) === "Claude Code: You've hit your limit", 'limite do Claude é erro mesmo com código 0');
ok(nv(le('claude', [{ type: 'result', subtype: 'error_max_turns' }]), 0), 'fim com erro, sem o campo is_error');
ok(/stream/.test(nv(le('codex', [{ type: 'turn.failed', error: { message: 'stream disconnected' } }]), 0)), 'Codex: turno que falhou');
ok(!nv(le('codex', [{ type: 'error', message: 'Reconnecting... 1/5' }, bom.codex]), 0), 'Codex: aviso de reconexão não é falha');
ok(/quota/.test(nv(le('gemini', [{ type: 'result', status: 'error', error: { message: 'quota exceeded' } }]), 1)), 'Gemini: fim com erro');
// Na conversa comum, texto na tela vale como resposta (como sempre foi).
ok(!le('claude', []).erro({ novelo: false, codigo: 1, texto: 'oi' }) && le('claude', []).erro({ novelo: false, codigo: 0, texto: '' }), 'conversa comum: só é erro quando não veio nada');

/* ---------- Por que falhou ---------- */
const login = /não entrou na sua conta|sessão venceu/;
const g = le('gemini', [], 'Loaded cached credentials.\nTypeError: fetch failed\n');
ok(!login.test(nv(g, 1)) && /fetch failed/.test(nv(g, 1)) && !/cached/.test(nv(g, 1)), 'Gemini: credencial carregada não é falta de login: ' + nv(g, 1));
ok(!login.test(nv(le('gemini', [], 'Loaded cached credentials.\n'), 1)), 'só o aviso normal: ' + nv(le('gemini', [], 'Loaded cached credentials.\n'), 1));
ok(!login.test(nv(le('claude', [], 'the author of this certificate has expired'), 1)), 'palavra parecida não confunde');
for (const m of ['Not logged in · Please run /login', 'Failed to authenticate. API Error: 401 OAuth token has expired', 'unexpected status 401 Unauthorized', 'Invalid API key · Please run /login', 'Please set an Auth method in your settings.json', 'authentication_error']) {
  const l = le('claude', [{ type: 'result', is_error: true, result: m }]);
  ok(login.test(nv(l, 1)) && l.faltaEntrar(), 'falta entrar: ' + m);
}
ok(/sessão venceu/.test(nv(le('claude', [{ type: 'result', is_error: true, result: 'OAuth token has expired' }]), 1)), 'sessão vencida diz que venceu');
ok(/código 137/.test(nv(le('claude', []), 137)), 'sem motivo, diz o código');
ok(/limit/.test(nv(le('claude', [{ type: 'result', is_error: true, result: 'usage limit reached' }], 'npm warn auth'), 1)), 'o que o programa disse vale mais que o ruído');

/* ---------- Quanto gastou até agora ---------- */
const ev = (event, x = {}) => ({ type: 'stream_event', event, ...x });
const comeca = (id, usage, x) => ev({ type: 'message_start', message: { id, usage } }, x), anda = (saida, x) => ev({ type: 'message_delta', usage: { output_tokens: saida } }, x);
const m = medidor('claude');
ok(m.total() === null && !m.linha({ type: 'assistant' }) && !m.linha(null) && !m.linha(ev({ type: 'content_block_delta', delta: {} })), 'nada ainda');
ok(m.linha(comeca('a', { input_tokens: 100, cache_creation_input_tokens: 50, cache_read_input_tokens: 1000, output_tokens: 1 })) && m.total().entrada === 100 && m.total().lido === 1000 && m.total().gravado === 50, 'conta quando a volta começa');
m.linha(anda(20)); m.linha(anda(80));
ok(m.total().saida === 80, 'a saída vem somada em cada aviso: não conta duas vezes');
m.linha(comeca('b', { input_tokens: 10, output_tokens: 1 })); m.linha(anda(5));
ok(m.total().entrada === 110 && m.total().saida === 85 && m.total().voltas === 2, 'soma as voltas: ' + JSON.stringify(m.total()));
// Só faz sentido parar por orçamento quando vem outra volta: a resposta final não é cortada.
const para = (stop_reason) => { const k = medidor('claude'); k.linha(comeca('z', { input_tokens: 5 })); const antes = k.segue(); k.linha(ev({ type: 'message_delta', delta: { stop_reason }, usage: { output_tokens: 3 } })); return [antes, k.segue()].join(); };
ok(para('tool_use') === 'false,true' && para('end_turn') === 'false,false' && para('max_tokens') === 'false,false', 'sabe se vem outra volta: ' + [para('tool_use'), para('end_turn')]);
// Duas conversas misturadas (a principal e a de um ajudante do próprio programa).
m.linha(comeca('c', { input_tokens: 1, output_tokens: 0 }, { parent_tool_use_id: 't1' })); m.linha(anda(9)); m.linha(anda(7, { parent_tool_use_id: 't1' }));
ok(m.total().saida === 80 + 9 + 7, 'cada conversa conta na sua: ' + m.total().saida);
ok(m.linha({ type: 'result', usage: { input_tokens: 500, output_tokens: 300 }, num_turns: 3 }) && m.total().entrada === 500 && m.total().voltas === 3, 'no fim vale o total do programa');
const x = medidor('codex');
ok(!x.linha(comeca('a', { input_tokens: 9 })) && x.total() === null && x.linha({ type: 'turn.completed', usage: { input_tokens: 9, output_tokens: 1 } }) && x.total().entrada === 9, 'Codex só diz no fim');

console.log(ruim ? `\n${ruim} de ${n} falharam` : `${n} verificações ok`);
process.exit(ruim ? 1 : 0);
