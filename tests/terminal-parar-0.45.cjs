// Parar um terminal com o programa escrevendo sem parar (0.45). No Windows, a ordem de fechar pode esperar o que o programa
// ainda tem a dizer, e quem lê é o próprio trama: se um esperasse o outro, o app inteiro congelava. Aqui outro processo faz o
// papel do trama, com três terminais cheios, e conta quanto tempo ficou parado. Dois cliques em Parar valem por um.
//   node tests/terminal-parar-0.45.cjs [vezes]
const { spawn } = require('node:child_process'), { fecharTerminal } = require('../electron/caminhos.cjs'), dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });
const FALA = "const l = ('x'.repeat(150) + '\\r\\n').repeat(40); (function f() { process.stdout.write(l, f); })()";

async function trama() {
  const ts = [1, 2, 3].map(() => { const t = { letras: 0, fim: false }; t.p = require('@lydell/node-pty').spawn(process.execPath, ['-e', FALA], { name: 'xterm-256color', cols: 120, rows: 30, cwd: __dirname, env: process.env }); t.p.onData((d) => { t.letras += d.length; }); t.p.onExit(() => { t.fim = true; }); return t; });
  const ate = Date.now() + 15_000; while (Date.now() < ate && ts.some((t) => t.letras < 200_000)) await dorme(20);
  const letras = ts.map((t) => t.letras); let maior = 0, antes = Date.now(); const pulso = setInterval(() => { maior = Math.max(maior, Date.now() - antes); antes = Date.now(); }, 10); await dorme(100); maior = 0;
  const parou = []; for (const t of ts) { const t0 = Date.now(); fecharTerminal(t.p); fecharTerminal(t.p); parou.push(Date.now() - t0); await dorme(60); }
  const fim = Date.now() + 9000; while (Date.now() < fim && ts.some((t) => !t.fim)) await dorme(20); clearInterval(pulso);
  require('node:fs').writeSync(1, JSON.stringify({ letras: Math.min(...letras), parou, maior, fecharam: ts.filter((t) => t.fim).length })); process.exit(0);
}
(async () => {
  if (process.argv[2] === 'trama') return trama();
  const erros = [], vezes = Number(process.argv[2]) || 3;
  for (let n = 1; n <= vezes; n++) {
    const c = spawn(process.execPath, [__filename, 'trama'], { stdio: ['ignore', 'pipe', 'inherit'] }), t0 = Date.now(); let texto = '', preso = false; c.stdout.on('data', (d) => { texto += d; });
    await Promise.race([new Promise((r) => { c.on('exit', r); }), dorme(40_000).then(() => { preso = c.exitCode === null && c.signalCode === null; })]); if (preso) c.kill('SIGKILL');
    const r = preso || !texto ? null : JSON.parse(texto); console.log(`vez ${n}: ${preso ? 'PRESO' : texto || `saiu com ${c.exitCode}`} (${Date.now() - t0} ms)`);
    if (!r) erros.push(`vez ${n}: o trama ${preso ? 'ficou preso' : `caiu (${c.exitCode})`}`); else { if (r.letras < 200_000) erros.push(`vez ${n}: os programas não chegaram a escrever (${r.letras})`); if (r.maior > 1500) erros.push(`vez ${n}: o trama ficou ${r.maior} ms parado`); if (r.fecharam !== 3) erros.push(`vez ${n}: só ${r.fecharam} de 3 terminais fecharam`); }
  }
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})();
