// O trama fecha com programas que acabaram de abrir em terminais (0.41). No Windows, o "kill" da biblioteca do terminal fica
// na fila até o programa escrever a primeira letra, e o programa só nasce um instante depois de o terminal abrir: um agente
// aberto no último segundo continuava rodando sozinho. Aqui outro processo faz o papel do trama: abre quatro terminais e sai
// um instante depois, em momentos diferentes.
//   node tests/terminal-fechar-0.41.cjs
const { execFileSync, spawn } = require('node:child_process'), fs = require('node:fs');
const { encerrarTerminais } = require('../electron/caminhos.cjs');
const WIN = process.platform === 'win32', dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function trama(modo) {
  const abre = () => require('@lydell/node-pty').spawn(process.execPath, ['-e', `setInterval(() => {}, 1000) // ${process.argv[4]}`], { name: 'xterm-256color', cols: 80, rows: 24, cwd: __dirname, env: process.env });
  const ts = [1, 2, 3, 4].map(abre), pid = (t) => t._agent?.innerPid || t.pid;
  // "nascer" = sai quando todos já têm número; um tempo = sai depois dele, com quem estiver nascendo
  const espera = Number(process.argv[3]); if (espera >= 0) await dorme(espera); else while (ts.some((t) => !(pid(t) > 0))) await dorme(1);
  fs.writeSync(1, JSON.stringify({ nascendo: ts.filter((t) => !(pid(t) > 0)).length, naFila: WIN ? ts.filter((t) => !t._isReady).length : 0 }));
  if (modo === 'kill') for (const t of ts) t.kill(); else await encerrarTerminais(ts.map((p) => ({ p, started: Date.now() })));
  setTimeout(() => process.exit(0), 150); // o app também leva um instante entre a ordem de fechar e a saída
}
/** Os programas desta rodada que estão rodando de verdade. No Linux, quem já acabou e ainda não foi recolhido não conta. */
function rodando(marca) {
  try {
    if (WIN) return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*// ${marca}*' } | ForEach-Object { $_.ProcessId }`], { encoding: 'utf8' }).split(/\s+/).filter(Boolean).map(Number);
    return execFileSync('pgrep', ['-f', `// ${marca}`], { encoding: 'utf8' }).split('\n').filter(Boolean).map(Number).filter((p) => { try { return !/^\d+ \(.*\) Z/s.test(fs.readFileSync(`/proc/${p}/stat`, 'utf8')); } catch { return !fs.existsSync('/proc'); } });
  } catch { return []; }
}
let seq = 0;
async function rodada(modo, espera) {
  const marca = `trama-fechar-${process.pid}-${++seq}`, c = spawn(process.execPath, [__filename, modo, String(espera), marca], { stdio: ['ignore', 'pipe', 'inherit'] }), de = Date.now(); let texto = '', preso = false;
  c.stdout.on('data', (d) => { texto += d; });
  await Promise.race([new Promise((r) => { c.on('exit', r); }), dorme(12_000).then(() => { preso = c.exitCode === null && c.signalCode === null; })]);
  const ms = Date.now() - de; if (preso) c.kill('SIGKILL');
  const ate = Date.now() + 4000; let vivos;
  do { await dorme(300); vivos = rodando(marca); } while (vivos.length && Date.now() < ate); // computador cheio: o programa leva um instante para sair
  for (const p of vivos) try { process.kill(p, 'SIGKILL'); } catch { /* já fechou */ }
  return { espera, ms, preso, sobraram: vivos.length, ...JSON.parse(texto) };
}
(async () => {
  if (process.argv[2]) return trama(process.argv[2]);
  const erros = [], ok = (c, m) => { if (!c) erros.push(m); };
  // só para contar: é assim que a biblioteca se comporta sozinha. Se um dia ela mudar, este cuidado pode sair
  const TEMPOS = ['nascer', 0, 20, 40, 80, 150];
  if (WIN) for (const e of TEMPOS) console.log(`só com o "kill": ${JSON.stringify(await rodada('kill', e))}`);
  let naFila = 0, nascendo = 0;
  for (const e of TEMPOS) { const r = await rodada('encerrar', e); naFila += r.naFila; nascendo += r.nascendo; console.log(`com o cuidado: ${JSON.stringify(r)}`); ok(!r.preso, `${e}: o trama saiu`); ok(!r.sobraram, `${e}: nenhum programa sobrou (${r.sobraram})`); }
  ok(!WIN || (naFila > 0 && nascendo > 0), 'o teste pegou terminais sem nada escrito e programas que ainda iam nascer');
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})();
