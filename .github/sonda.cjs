// Sonda temporária (saida-windows.yml): Parar deixa alguma janela de console do Windows (conhost) para trás?
const { execFileSync } = require('node:child_process'), os = require('node:os'), dorme = (ms) => new Promise((r) => setTimeout(r, ms)), { fecharTerminal } = require('../electron/caminhos.cjs');
const FALA = "const l = ('x'.repeat(150) + '\\r\\n').repeat(40); (function f() { process.stdout.write(l, f); })()";
const P = { quieto: "console.log('pronto'); setInterval(() => {}, 1000)", cru: "process.stdin.setRawMode(true); process.stdin.on('data', () => {}); console.log('pronto')", fala: FALA, acaba: "console.log('oi'); setTimeout(() => process.exit(0), 300)" };
const filhos = () => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Process -Filter "ParentProcessId=${process.pid}" | Where-Object { $_.ProcessId -ne $PID } | ForEach-Object { $_.Name }) -join ' '`], { encoding: 'utf8', timeout: 20000 }).trim();
(async () => {
  console.log(os.release(), 'antes:', filhos());
  for (const jeito of ['kill', 'novo', 'sozinho']) for (const prog of Object.keys(P)) {
    if ((jeito === 'sozinho') !== (prog === 'acaba')) continue;
    const ts = [1, 2, 3].map(() => { const t = { fim: 0, p: require('@lydell/node-pty').spawn(process.execPath, ['-e', P[prog]], { cols: 100, rows: 30, cwd: __dirname, env: process.env }) }; t.p.onData(() => {}); t.p.onExit(() => { t.fim = Date.now(); }); return t; });
    await dorme(1500); const t0 = Date.now(); if (jeito === 'kill') for (const t of ts) t.p.kill(); if (jeito === 'novo') for (const t of ts) fecharTerminal(t.p);
    const ate = Date.now() + 8000; while (Date.now() < ate && ts.some((t) => !t.fim)) await dorme(20); const fins = ts.map((t) => (t.fim ? t.fim - t0 : 'NÃO')); await dorme(6000);
    console.log(`${jeito.padEnd(8)} ${prog.padEnd(7)} saíram em ${fins} ms. Ainda abertos: ${filhos() || '(nada)'}`);
  }
  process.exit(0);
})();
