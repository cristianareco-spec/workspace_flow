// Como cada programa de verdade roda um gancho: pelo "sh" no Linux e no Mac; no Windows, o Cursor e o Codex passam pelo
// PowerShell, e o Antigravity pelo cmd.exe. Os agentes de teste usam o mesmo caminho.
const { spawn } = require('node:child_process');
/** Roda o comando com `corpo` na entrada. Devolve o processo e uma promessa com { s: o que ele respondeu, cod }. */
function casca(cmd, corpo, quem) {
  const [file, args, mais] = process.platform !== 'win32' ? ['sh', ['-c', cmd]]
    : quem === 'antigravity' ? [process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${cmd}"`], { windowsVerbatimArguments: true }]
      : ['powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', cmd]];
  const p = spawn(file, args, { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true, ...mais }); let s = '';
  p.stdout.on('data', (c) => { s += c; }); p.stdin.on('error', () => {}); p.stdin.end(corpo);
  return { p, fim: new Promise((res) => { p.on('close', (cod) => res({ s, cod })); }) };
}
module.exports = { casca };
