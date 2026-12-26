// A saída do trama (0.45): cada terminal recebe uma ordem de fechar, e não duas, e um vigia encerra o app se ela travar.
// Uso: node tests/saida-0.45.cjs
const { spawnSync } = require('node:child_process'), path = require('node:path');
const erros = []; let n = 0; const igual = (a, b, m) => { n++; const [x, y] = [a, b].map((v) => JSON.stringify(v)); if (x !== y) erros.push(`${m}\n  deu:    ${x}\n  queria: ${y}`); };

/* ---------- no Windows, a segunda ordem usaria um endereço que o sistema já recebeu de volta ---------- */
/** Um terminal como o do node-pty: enquanto o programa não escreve nada, a ordem de fechar fica na fila. */
const falso = (pronto, pid = 0) => {
  const t = { _isReady: pronto, _deferreds: [], ordens: 0, _agent: { innerPid: pid, kill: () => { t.ordens++; } } };
  t.kill = () => { if (t._isReady) t._agent.kill(); else t._deferreds.push({ run: () => t._agent.kill() }); };
  t.escreveu = () => { t._isReady = true; for (const d of t._deferreds) d.run(); t._deferreds = []; }; return t;
};
const como = (sistema, fn) => { const de = Object.getOwnPropertyDescriptor(process, 'platform'), arq = require.resolve('../electron/caminhos.cjs'); Object.defineProperty(process, 'platform', { ...de, value: sistema }); delete require.cache[arq]; try { return fn(require(arq)); } finally { Object.defineProperty(process, 'platform', de); delete require.cache[arq]; } };
como('win32', ({ fecharTerminal: fecha, encerrarTerminal: encerra }) => {
  let t = falso(true); fecha(t); fecha(t); igual(t.ordens, 1, 'dois cliques em Parar');
  t = falso(true); fecha(t); encerra(t); igual(t.ordens, 1, 'Parar, e logo fechar o trama');
  t = falso(true); encerra(t); fecha(t); igual(t.ordens, 1, 'o trama fecha os terminais, e a Frota pede de novo');
  t = falso(false); fecha(t); igual(t.ordens, 0, 'antes da primeira letra a ordem espera na fila'); t.escreveu(); igual(t.ordens, 1, 'e sai quando o programa escreve'); fecha(t); encerra(t); igual(t.ordens, 1, 'uma vez só');
  t = falso(false); fecha(t); encerra(t); igual(t.ordens, 1, 'com a ordem na fila, ao sair o trama fecha na hora'); t.escreveu(); igual(t.ordens, 1, 'e a que estava na fila não sai mais');
  t = falso(false); encerra(t); igual(t.ordens, 1, 'quem ainda não escreveu nada fecha na hora'); t = { ...falso(true), kill: () => { throw new Error('já fechou'); } }; fecha(t); encerra(t); igual(true, true, 'quem já fechou não derruba a saída');
});
como('linux', ({ fecharTerminal: fecha }) => { const t = falso(true); fecha(t); fecha(t); igual(t.ordens, 2, 'fora do Windows, pedir de novo a quem não saiu continua valendo'); });

/* ---------- o vigia ---------- */
const filho = (codigo) => { const t0 = Date.now(), r = spawnSync(process.execPath, ['-e', `const { vigiarSaida } = require(${JSON.stringify(path.resolve(__dirname, '../electron/saida.cjs'))}); ${codigo}`], { encoding: 'utf8', timeout: 20_000 }); return { ms: Date.now() - t0, r }; };
{ const { ms, r } = filho("vigiarSaida(700); console.log('fechando'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);"); igual([r.stdout.trim(), r.status === 0, ms >= 700 && ms < 6000], ['fechando', false, true], `a linha principal travou: o vigia encerra (${ms} ms)`); }
{ const { ms, r } = filho("vigiarSaida(8000); console.log('fechando'); setTimeout(() => {}, 300);"); igual([r.stdout.trim(), r.status, ms < 4000], ['fechando', 0, true], `numa saída comum ele não segura nem derruba ninguém (${ms} ms)`); }
console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `saida: ${erros.length} de ${n} falharam` : `saida: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
