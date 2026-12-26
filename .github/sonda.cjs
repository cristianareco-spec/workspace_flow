// Sonda temporária (saida-windows.yml): como cada jeito de fechar um terminal se sai, e o que chega ao programa quando o trama digita.
const { spawn, spawnSync, execFile } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } }, FIM = path.join(__dirname, '..', 'electron', 'terminal-fim.cjs');
const LINHA = "('x'.repeat(150) + '\\r\\n').repeat(40)", FALA = `const l = ${LINHA}; (function f() { process.stdout.write(l, f); })()`, ANOTA = "require('node:fs').writeFileSync(process.env.FILHOS + '/' + f.pid, '');";
const P = {
  quieto: "console.log('pronto'); setInterval(() => {}, 1000)",
  cru: "process.stdin.setRawMode(true); process.stdin.on('data', () => {}); console.log('pronto')",
  cruCuida: "process.stdin.setRawMode(true); process.stdin.on('data', () => {}); process.on('SIGHUP', () => setTimeout(() => process.exit(0), 300)); console.log('pronto')",
  mudo: "process.stdin.setRawMode(true); process.stdin.on('data', () => {})",
  fala: FALA,
  filhoFala: `const f = require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(FALA)}], { stdio: 'inherit' }); ${ANOTA} setInterval(() => {}, 1000)`,
  filhoQuieto: `const f = require('node:child_process').spawn(process.execPath, ['-e', 'console.log(1); setInterval(() => {}, 1000)'], { stdio: 'inherit' }); ${ANOTA} setInterval(() => {}, 1000)`,
};
const lista = (pid) => { const r = spawnSync(process.execPath, ['-e', `const path = require('node:path'); const p = require.resolve('@lydell/node-pty-win32-' + process.arch, { paths: [path.dirname(require.resolve('@lydell/node-pty'))] }); try { console.log(require(path.join(path.dirname(p), 'utils.js')).loadNativeModule('conpty_console_list').module.getConsoleProcessList(${pid}).filter((x) => x !== process.pid).join(' ')); } catch (e) { console.log('erro: ' + e.message); }`], { cwd: path.join(__dirname, '..'), windowsHide: true, timeout: 4000, encoding: 'utf8' }); return r.error ? `(${r.error.code})` : r.stdout.trim(); };
async function um(prog, jeito) {
  const FILHOS = fs.mkdtempSync(path.join(os.tmpdir(), 'sonda-')); let fim = 0, letras = 0;
  const p = require('@lydell/node-pty').spawn(process.execPath, ['-e', P[prog]], { cols: 120, rows: 30, cwd: __dirname, env: { ...process.env, FILHOS } }); p.onData((d) => { letras += d.length; }); p.onExit(() => { fim = Date.now(); });
  await dorme(1500); const pid = p._agent.innerPid, pids = [pid, ...fs.readdirSync(FILHOS).map(Number)], pronto = p._isReady, t0 = Date.now(); let extra = '';
  if (jeito === 'kill') p.kill();
  if (jeito === 'ajudante') await new Promise((r) => execFile(process.execPath, [FIM, String(pid)], { windowsHide: true, timeout: 4000 }, (e) => { extra = `ajudante ${Date.now() - t0} ms${e ? ` ERRO ${e.killed ? 'prazo' : e.code}` : ''}`; r(); }));
  if (jeito === 'parado') { const r = spawnSync(process.execPath, [FIM, String(pid)], { windowsHide: true, timeout: 4000 }); extra = `ajudante ${Date.now() - t0} ms${r.error ? ` ERRO ${r.error.code}` : ''}`; }
  if (jeito === 'lista') { extra = `lista [${lista(pid)}] em ${Date.now() - t0} ms, de [${pids}]`; p.kill(); }
  const ate = Date.now() + 9000; while (Date.now() < ate && (!fim || pids.some(vivo))) await dorme(20);
  const sobrou = pids.filter(vivo); console.log(`${prog.padEnd(12)} ${jeito.padEnd(9)} pronto=${pronto ? 1 : 0} letras=${String(letras).padEnd(8)} saiu=${fim ? `${fim - t0} ms` : 'NÃO'} sobrou=${sobrou.length} de ${pids.length} ${extra}`);
  for (const x of sobrou) try { process.kill(x, 'SIGKILL'); } catch { /* */ }
}
async function digita() {
  const arq = path.join(os.tmpdir(), `sonda-teclas-${process.pid}`); fs.writeFileSync(arq, '');
  const p = require('@lydell/node-pty').spawn(process.execPath, ['-e', `process.stdin.setRawMode(true); console.log('pronto'); process.stdin.on('data', (d) => require('node:fs').appendFileSync(${JSON.stringify(arq)}, JSON.stringify(String(d)) + '\\n'))`], { cols: 120, rows: 30, cwd: __dirname, env: process.env }); await dorme(1200);
  const passos = ['\x15', 120, '\x1b[200~Você recebeu um recado em .trama/recado-1.md. Leia e faça o que ele pede.\x1b[201~', 150, '\r', 400, '\x1b[200~duas\nlinhas\x1b[201~', 150, '\r', 400, '\x1b', 300, '\x1b[A', 200, 'ação ç ã é 😀', 200, '\x03', 300];
  for (const x of passos) if (typeof x === 'number') await dorme(x); else { fs.appendFileSync(arq, `   mandei ${JSON.stringify(x)}\n`); p.write(x); }
  await dorme(800); console.log(fs.readFileSync(arq, 'utf8')); try { process.kill(p._agent.innerPid); } catch { /* */ }
}
(async () => {
  console.log(os.release(), process.version); await digita();
  for (const jeito of ['kill', 'ajudante', 'parado', 'lista']) for (const prog of Object.keys(P)) for (let i = 0; i < 2; i++) await um(prog, jeito);
  process.exit(0);
})();
