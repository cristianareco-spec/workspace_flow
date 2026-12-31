// Porta de outro programa (0.43): o projeto não sobe porque a porta está ocupada, a pessoa libera a porta e tenta de novo.
// Achado na rodada do Windows: o vigia do terminal via a porta atendendo e dava o servidor como deste projeto. Liberada a
// porta, "Tentar de novo" achava que já estava rodando e não rodava nada.
// Aqui o terminal é de verdade (node-pty) e o Electron é de mentira: só a ponte de mensagens.
// Uso: node tests/terminal-porta-0.43.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const req = createRequire(import.meta.url), Module = req('node:module');
const feitos = {}, avisos = [];
const janela = { isDestroyed: () => false, webContents: { send: (...a) => avisos.push([Date.now(), ...a]) } };
const carrega = Module._load; Module._load = function (nome, ...r) { return nome === 'electron' ? { ipcMain: { handle: (n, f) => { feitos[n] = f; }, on: (n, f) => { feitos[n] = f; } }, app: { on: () => undefined, getPath: () => os.tmpdir() }, dialog: { showMessageBox: async () => ({ response: 0 }) } } : carrega.call(this, nome, ...r); };
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-porta-'));
req('../electron/terminal.cjs').setup({ getMain: () => janela, DATA: path.join(T, 'dados'), copia: () => T });
const chama = (n, ...a) => feitos[n]({ sender: janela.webContents }, ...a);

let n = 0; const erros = []; const ok = (v, m) => { n++; if (!v) erros.push(m); console.log(`  ${v ? 'ok  ' : 'FALHOU'} ${m}`); };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, ms = 20_000) => { for (const t = Date.now(); Date.now() - t < ms;) { const v = await f(); if (v) return v; await dorme(60); } return false; };
const atende = (porta) => new Promise((r) => { const c = net.connect({ port: porta, host: '127.0.0.1' }); c.once('connect', () => { c.destroy(); r(true); }); c.once('error', () => r(false)); });
const ocupa = (porta) => new Promise((r, x) => { const s = net.createServer((c) => c.destroy()); s.once('error', x); s.listen(porta, '127.0.0.1', () => r(s)); });
const livre = await new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });

const P = path.join(T, 'loja'); fs.mkdirSync(path.join(P, 'node_modules'), { recursive: true });
fs.writeFileSync(path.join(P, 'package.json'), JSON.stringify({ name: 'loja', scripts: { dev: `node servidor.js --port ${livre}` } }));
fs.writeFileSync(path.join(P, 'servidor.js'), `require('node:http').createServer((q, r) => r.end('loja')).listen(${livre}, '127.0.0.1', () => console.log('no ar'));`);

const ultimo = (canal) => avisos.filter((a) => a[1] === canal).at(-1)?.[3];
const conta = (canal, v) => avisos.filter((a) => a[1] === canal && a[3] === v).length;
try {
  /* ---------- a porta é de outro programa ---------- */
  const outro = await ocupa(livre);
  await chama('term:start', 't1', { preset: 'rodar', cwd: P });
  ok(await ate(() => conta('term:fail', true) > 0), 'com a porta ocupada o projeto não sobe, e o terminal diz que falhou');
  await dorme(6500); // duas voltas do vigia
  let s = await chama('term:attach', 't1');
  ok(s.failed === true && s.server !== true, `quem atende na porta é o outro programa: o terminal continua dizendo que falhou (veio falhou=${s.failed}, no ar=${s.server})`);
  ok(conta('term:server', true) === 0, 'e ninguém é avisado de que este projeto subiu');

  /* ---------- a porta fica livre, e a pessoa tenta de novo na hora ---------- */
  await new Promise((r) => outro.close(r)); const antes = avisos.length;
  const r = await chama('term:rerun', 't1');
  ok(r === 'ok', `tentar de novo roda o comando na hora (veio "${r}")`);
  ok(await ate(() => atende(livre)), 'e o projeto sobe');
  ok(await ate(() => conta('term:server', true) === 1, 9000), 'agora sim o terminal avisa que o servidor está no ar');
  s = await chama('term:attach', 't1'); ok(s.failed === false && s.server === true, 'sem o aviso de falha');
  ok(!avisos.slice(antes).some((a) => a[1] === 'term:server' && a[3] === false), 'sem um "parou" no meio do caminho, que derrubaria a espera do Editor de telas');

  /* ---------- o servidor cai, e o vigia ainda não viu ---------- */
  chama('term:write', 't1', '\x03'); await ate(async () => !(await atende(livre)));
  const de = await chama('term:rerun', 't1'); ok(de === 'ok', `o servidor caiu agora há pouco: rodar de novo roda (veio "${de}")`);
  ok(await ate(() => atende(livre)), 'e ele volta');
  ok(await chama('term:rerun', 't1') === 'rodando', 'com o servidor de pé, rodar de novo não digita nada por cima');
  ok(ultimo('term:fail') !== true, 'e nada ficou marcado como falha');
} catch (e) { ok(false, String(e?.stack ?? e).slice(0, 400)); }
chama('term:stop', 't1'); await ate(async () => !(await atende(livre)), 6000); await dorme(300);
try { fs.rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* no Windows um arquivo ainda preso não derruba o teste */ }
console.log(erros.length ? `\nterminal-porta: ${erros.length} de ${n} falharam` : `\nterminal-porta: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
