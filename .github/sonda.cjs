// Sonda temporária (saida-windows.yml): dentro do programa montado, num Windows antigo, o ajudante responde quem está no terminal?
const { spawnSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), dorme = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const pasta = path.join(__dirname, '..', 'release', 'win-unpacked'), exe = fs.readdirSync(pasta).find((x) => /^trama\.exe$/i.test(x)), quem = path.join(pasta, 'resources', 'app.asar', 'electron', 'terminal-quem.cjs'); console.log(os.release(), exe, quem);
  const p = require('@lydell/node-pty').spawn(process.execPath, ['-e', "require('node:child_process').spawn(process.execPath, ['-e', 'console.log(1); setInterval(() => {}, 1000)'], { stdio: 'inherit' }); setInterval(() => {}, 1000)"], { cols: 100, rows: 30, cwd: __dirname, env: process.env }); p.onData(() => {}); await dorme(1500);
  const pid = p._agent.innerPid, t0 = Date.now(), r = spawnSync(path.join(pasta, exe), [quem, String(pid)], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, encoding: 'utf8', timeout: 20000 }); console.log(`em ${Date.now() - t0} ms, código ${r.status}:`, r.stdout, r.stderr.slice(0, 800));
  const l = JSON.parse(r.stdout)[pid]; for (const x of [...l, pid]) try { process.kill(x); } catch { /* */ } const certo = l.includes(pid) && l.length === 2; console.log(certo ? 'certo: o programa e o que ele abriu' : 'ERRADO'); process.exit(certo ? 0 : 1);
})();
