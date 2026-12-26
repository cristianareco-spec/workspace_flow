// Fechar o trama com terminais abertos (0.45). No Windows, o que cada programa escreve chega por um ajudante que corre dentro
// do trama, e ele só termina depois que o trama lê tudo. Fechando, ninguém lê mais: um esperava o outro, e o trama ficava preso
// em segundo plano, sem janela e sem deixar abrir outro. Aqui outro processo faz o papel do trama: manda fechar, para de ler na
// mesma hora, como na saída de verdade, e tem de terminar sozinho. E nenhum programa pode continuar rodando sem ninguém ver.
//   node tests/terminal-saida-0.45.cjs [vezes] [caso]
const { spawn } = require('node:child_process'), { encerrarTerminais, fecharTerminal } = require('../electron/caminhos.cjs'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), dorme = (ms) => new Promise((r) => { setTimeout(r, ms); });
const LINHA = "('x'.repeat(150) + '\\r\\n').repeat(40)", FALA = `const l = ${LINHA}; (function f() { process.stdout.write(l, f); })()`;
const CASOS = {
  falando: { diz: 'programas escrevendo sem parar', codigo: FALA, letras: 100_000 },
  quietos: { diz: 'programas esperando a pessoa', codigo: "console.log('pronto'); setInterval(() => {}, 1000)", letras: 5 },
  acabando: { diz: 'programas que terminam sozinhos na mesma hora', codigo: `process.stdout.write(${LINHA}.repeat(60)); setTimeout(() => process.exit(0), 250)`, letras: 2000 },
  parados: { diz: 'Parar, e logo fechar o trama', codigo: FALA, letras: 100_000, antes: true },
  abrindo: { diz: 'terminais que acabaram de abrir', codigo: FALA, letras: 0 },
  filhos: { diz: 'o programa abriu outro, que escreve sem parar', codigo: `const f = require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(FALA)}], { stdio: 'inherit' }); require('node:fs').writeFileSync(process.env.FILHOS + '/' + f.pid, ''); setInterval(() => {}, 1000)`, letras: 100_000 },
};
async function trama(caso) {
  const { codigo, letras, antes } = CASOS[caso];
  const ts = [1, 2, 3, 4].map(() => { const t = { n: 0, p: require('@lydell/node-pty').spawn(process.execPath, ['-e', codigo], { name: 'xterm-256color', cols: 120, rows: 30, cwd: __dirname, env: process.env }) }; t.p.onData((d) => { t.n += d.length; }); return t; });
  const ate = Date.now() + 15_000; while (Date.now() < ate && ts.some((t) => t.n < letras)) await dorme(5);
  const pids = [...ts.map((t) => t.p._agent?.innerPid ?? t.p.pid).filter((x) => x > 0), ...fs.readdirSync(process.env.FILHOS).map(Number)], t0 = Date.now();
  if (antes) for (const t of ts) fecharTerminal(t.p); encerrarTerminais(ts.map((t) => t.p));
  fs.writeSync(1, JSON.stringify({ letras: Math.min(...ts.map((t) => t.n)), pids, ordem: Date.now() - t0 }));
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1200); process.exit(0); // daqui em diante o trama não lê mais nada
}
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
(async () => {
  if (process.argv[2] === 'trama') return trama(process.argv[3]);
  const erros = [], vezes = Number(process.argv[2]) || 2, so = process.argv[3];
  for (const caso of Object.keys(CASOS).filter((c) => !so || c === so)) for (let n = 1; n <= vezes; n++) {
    const FILHOS = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-saida-')), c = spawn(process.execPath, [__filename, 'trama', caso], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, FILHOS } }), aviso = `${CASOS[caso].diz}, vez ${n}`; let texto = '', em = 0, preso = false;
    c.stdout.on('data', (d) => { texto += d; em ||= Date.now(); }); const saiu = new Promise((r) => { c.on('exit', r); });
    await Promise.race([saiu, (async () => { const t0 = Date.now(); while (Date.now() - t0 < 40_000 && !(em && Date.now() - em > 9000)) await dorme(50); preso = c.exitCode === null && c.signalCode === null; })()]);
    const ms = em ? Date.now() - em : 0; if (preso) c.kill('SIGKILL'); const r = texto ? JSON.parse(texto) : null; console.log(`${aviso}: ${preso ? 'PRESO' : `saiu em ${ms} ms`} ${texto}`);
    if (preso) erros.push(`${aviso}: o trama ficou preso`); else if (!r || c.exitCode !== 0) erros.push(`${aviso}: o trama caiu (${c.exitCode})`);
    if (r && r.letras < CASOS[caso].letras) erros.push(`${aviso}: os programas não chegaram a escrever (${r.letras})`);
    const ate = Date.now() + 6000; while (Date.now() < ate && r?.pids.some(vivo)) await dorme(50); const ficou = (r?.pids ?? []).filter(vivo); if (ficou.length) { erros.push(`${aviso}: ${ficou.length} programas continuaram rodando`); for (const p of ficou) try { process.kill(p, 'SIGKILL'); } catch { /* já saiu */ } }
    fs.rmSync(FILHOS, { recursive: true, force: true });
  }
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
})();
