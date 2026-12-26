// Programas de verdade para encher terminais, usados por terminal-parar e terminal-saida (0.45). Quem usa roda como dois
// processos: um faz o papel do trama, e o outro olha de fora se ele ficou preso e se algum programa continuou rodando.
const { execFileSync, spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });
const LINHA = "('x'.repeat(150) + '\\r\\n').repeat(40)", FALA = `const l = ${LINHA}; (function f() { process.stdout.write(l, f); })()`;
const PROGRAMAS = {
  fala: FALA, quieto: "console.log('pronto'); setInterval(() => {}, 1000)", acaba: `process.stdout.write(${LINHA}.repeat(60)); setTimeout(() => process.exit(0), 250)`,
  filho: `const f = require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(FALA)}], { stdio: 'inherit' }); require('node:fs').writeFileSync(process.env.FILHOS + '/' + f.pid, ''); setInterval(() => {}, 1000)`,
  mudo: "process.stdin.setRawMode(true); process.stdin.on('data', () => {})",
  // um agente guarda a conversa e avisa os ganchos antes de sair; e há quem não atenda à ordem
  demora: "process.on('SIGHUP', () => setTimeout(() => process.exit(0), 2500)); console.log('pronto'); setInterval(() => {}, 1000)", teimoso: "process.on('SIGHUP', () => {}); console.log('pronto'); setInterval(() => {}, 1000)",
  // todo agente lê o teclado letra por letra
  cru: "process.stdin.setRawMode(true); process.stdin.on('data', () => {}); console.log('pronto')",
  // o que a pessoa abre pelo terminal e fica em outra janela, como o bloco de notas: não é do terminal
  aparte: `const f = require('node:child_process').spawn(...(process.platform === 'win32' ? ['notepad.exe', []] : [process.execPath, ['-e', 'setInterval(() => {}, 1000)']]), { stdio: 'ignore', detached: true }); f.unref(); require('node:fs').writeFileSync(process.env.FILHOS + '/fica-' + f.pid, ''); ${FALA}`,
};
/** No papel do trama: abre `quantos` terminais com o mesmo programa e espera cada um escrever `ate` (tantas letras, ou este texto). */
async function encher(programa, quantos, ate) {
  const ts = Array.from({ length: quantos }, () => { const t = { letras: 0, comeco: '', fim: false, started: Date.now(), p: require('@lydell/node-pty').spawn(process.execPath, ['-e', PROGRAMAS[programa]], { name: 'xterm-256color', cols: 120, rows: 30, cwd: __dirname, env: process.env }) }; t.p.onData((d) => { t.letras += d.length; if (t.comeco.length < 4000) t.comeco += d; }); t.p.onExit(() => { t.fim = true; }); return t; });
  const viu = (t) => (typeof ate === 'number' ? t.letras >= ate : t.comeco.includes(ate)), prazo = Date.now() + 15_000; while (Date.now() < prazo && !ts.every(viu)) await dorme(5);
  const outros = fs.readdirSync(process.env.FILHOS), ficam = outros.filter((x) => x.startsWith('fica-')).map((x) => Number(x.slice(5)));
  return { ts, viu: ts.every(viu), ficam, pids: [...ts.map((t) => t.p._agent?.innerPid ?? t.p.pid).filter((x) => x > 0), ...outros.map(Number).filter((x) => x > 0)] };
}
/** O Windows dá a outro o número de quem saiu: o comando diz se quem está ali é mesmo o programa do teste. */
const comando = (pid) => { if (process.platform !== 'win32') return ''; try { return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `$p = Get-CimInstance Win32_Process -Filter "ProcessId=${pid}"; "$($p.CreationDate.ToString('HH:mm:ss.fff')) $($p.Name) $($p.CommandLine)"`], { encoding: 'utf8', timeout: 20_000 }).trim().slice(0, 160); } catch { return '(já saiu)'; } };
const diz = (o) => { fs.writeSync(1, JSON.stringify(o)); }, vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** De fora: roda `arquivo trama <caso>` e diz o que ele contou, se ficou preso (`folga` ms depois de falar) e o que sobrou. */
async function olhar(arquivo, caso, folga) {
  const FILHOS = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-cheio-')), c = spawn(process.execPath, [arquivo, 'trama', caso], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, FILHOS } }); let texto = '', em = 0, saiu = 0;
  c.stdout.on('data', (d) => { texto += d; em ||= Date.now(); }); c.on('exit', () => { saiu = Date.now(); }); const t0 = Date.now(); while (!saiu && Date.now() - t0 < 40_000 && !(em && Date.now() - em > folga)) await dorme(20);
  const preso = !saiu, ms = em ? (saiu || Date.now()) - em : 0; if (preso) c.kill('SIGKILL'); const r = texto ? JSON.parse(texto) : null, ate = Date.now() + 6000; while (Date.now() < ate && r?.pids.some(vivo)) await dorme(50);
  const ficou = (r?.pids ?? []).filter(vivo), quem = ficou.map(comando), foi = (r?.ficam ?? []).filter((p) => !vivo(p)); for (const p of [...ficou, ...(r?.ficam ?? [])]) try { process.kill(p, 'SIGKILL'); } catch { /* já saiu */ } fs.rmSync(FILHOS, { recursive: true, force: true });
  return { preso, ms, r, codigo: c.exitCode, ficou: ficou.length, erros: [preso && 'o trama ficou preso', !preso && (!r || c.exitCode !== 0) && `o trama caiu (${c.exitCode})`, ficou.length && `${ficou.length} programas continuaram rodando ${quem.join(' | ')}`, foi.length && `${foi.length} programas de outra janela fecharam junto`].filter(Boolean) };
}
module.exports = { encher, olhar, diz, dorme };
