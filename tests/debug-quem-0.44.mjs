// Quem está conferindo (0.44): o nome que a IA de fora dá ao se apresentar chega ao app, e vira só o logo e o nome da marca.
// Uso: node --experimental-strip-types --no-warnings tests/debug-quem-0.44.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { quemE } from '../src/data/debug/quem.ts';
let n = 0; const erros = [], ok = (c, t, x) => { n++; if (!c) erros.push(t); console.log(c ? '  ok  ' : 'FALHOU', t, c || x === undefined ? '' : JSON.stringify(x)?.slice(0, 500)); };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t, { veio: a, era: b });

console.log('\nO nome vira marca');
for (const [nome, icone, dito] of [['claude-code', 'claude', 'O Claude'], ['claude-ai', 'claude', 'O Claude'], ['anthropic', 'claude', 'O Claude'], ['codex-mcp-client', 'codex', 'O Codex'], ['openai', 'codex', 'O ChatGPT'], ['ChatGPT', 'codex', 'O ChatGPT'], ['gemini-cli-mcp-client-trama', 'gemini', 'O Gemini'], ['cursor-vscode', 'cursor', 'O Cursor'], ['Antigravity', 'antigravity', 'O Antigravity'], ['github-copilot-developer', 'copilot', 'O Copilot'], ['opencode', 'opencode', 'O opencode']]) eq(quemE(nome), { icone, nome: dito }, nome);
for (const x of ['', undefined, null, 42, {}, 'Visual Studio Code', 'meu-robo', `${'x'.repeat(200)}claude`]) eq(quemE(x), { icone: '', nome: 'A IA' }, `sem marca conhecida: ${JSON.stringify(x)?.slice(0, 24) ?? 'nada'}`);
ok(!/script|robo/i.test(JSON.stringify(quemE('<script>robo</script>'))), 'o texto de fora nunca aparece como veio');

console.log('\nO nome chega ao app');
const dados = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-quem-')), chegou = [], app = http.createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { chegou.push(JSON.parse(b)); r.end('{"ok":true,"result":{"feito":true}}'); }); });
await new Promise((r) => app.listen(0, '127.0.0.1', r)); fs.writeFileSync(path.join(dados, 'mcp.json'), JSON.stringify({ port: app.address().port, token: 'x' }));
// 0.47.1: uma IA de fora chega com o código da ligação dela, sorteado por este servidor e nunca pela IA (ela tenta em `arguments`)
const semLigacao = (m) => { const { __conexao, ...args } = m.args, { novelo, ...resto } = m; if (__conexao === undefined) return m; ok(/^[a-f0-9]{32}$/.test(novelo) && __conexao === novelo && novelo !== FORJADO, 'a ligação tem o código dela, e não o que a IA mandou', novelo); return { ...resto, args }; };
const FORJADO = 'f'.repeat(32);
const chama = (params, env = {}) => new Promise((res, rej) => {
  const p = spawn(process.execPath, [fileURLToPath(new URL('../electron/mcp-stdio.cjs', import.meta.url)), '--data', dados], { env: { ...process.env, TRAMA_NOVELO: '', TRAMA_FERRAMENTAS: '', ...env }, stdio: ['pipe', 'pipe', 'inherit'] }), t = setTimeout(() => { p.kill(); rej(new Error('sem resposta')); }, 8000); let b = '';
  p.stdout.on('data', (c) => { b += c; if (b.split('\n').length > 2) { clearTimeout(t); p.kill(); res(semLigacao(chegou.pop())); } });
  p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params })}\n${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'ver_debug', arguments: { sistema: 'Loja', __conexao: FORJADO } } })}\n`);
});
eq(await chama({ clientInfo: { name: 'claude-code', version: '2' } }), { tool: 'ver_debug', args: { sistema: 'Loja' }, quem: 'claude-code' }, 'a ferramenta vai com o nome de quem se apresentou');
eq(await chama({}), { tool: 'ver_debug', args: { sistema: 'Loja' } }, 'quem não se apresenta chega sem nome, como antes');
eq(await chama({ clientInfo: { name: { a: 1 } } }), { tool: 'ver_debug', args: { sistema: 'Loja' } }, 'e um nome que não é texto não passa');
ok((await chama({ clientInfo: { name: 'z'.repeat(5000) } })).quem.length === 60, 'um nome enorme chega cortado');
eq(await chama({ clientInfo: { name: 'codex-mcp-client' } }, { TRAMA_NOVELO: 'a'.repeat(32), TRAMA_FERRAMENTAS: 'ver_debug' }), { tool: 'ver_debug', args: { sistema: 'Loja' }, novelo: 'a'.repeat(32), quem: 'codex-mcp-client' }, 'num trabalho de novelo, o token continua indo');
app.close(); fs.rmSync(dados, { recursive: true, force: true });
console.log(erros.length ? `\ndebug-quem: ${erros.length} de ${n} falharam` : `\ndebug-quem: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
