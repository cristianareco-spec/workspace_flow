// 0.47.1 · Quanto a conferência do Git pesa num projeto grande. Mede e mostra; só reprova se passar do que uma pessoa notaria.
// Uso: node tests/git-ritmo-0.47.1.cjs [pastas] [arquivos por pasta]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync } = require('node:child_process'), { performance } = require('node:perf_hooks');
const G = require('../electron/git-seguro.cjs'), PASTAS = +process.argv[2] || 3000, ARQS = +process.argv[3] || 5, STATUS = ['status', '--porcelain'];
const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-ritmo-'))), git = (...a) => execFileSync('git', a, { cwd: T, stdio: 'ignore' });
const mede = async () => { const t = performance.now(); await G.preparar(T, STATUS); return performance.now() - t; };
const ms = (x) => `${x.toFixed(1)} ms`;
(async () => {
  try {
    for (let i = 0; i < PASTAS; i++) { const d = path.join(T, `m${i % 60}`, `p${i}`); fs.mkdirSync(d, { recursive: true }); for (let j = 0; j < ARQS; j++) fs.writeFileSync(path.join(d, `a${j}.txt`), 'x'); }
    git('init', '-q'); const primeira = await mede(), vezes = []; for (let i = 0; i < 15; i++) vezes.push(await mede());
    let pausa = 0, antes = performance.now(); const relogio = setInterval(() => { const a = performance.now(); pausa = Math.max(pausa, a - antes - 1); antes = a; }, 1);
    for (let i = 0; i < 5; i++) await mede();
    clearInterval(relogio); vezes.sort((a, b) => a - b); const meio = vezes[7], pior = vezes.at(-1);
    console.log(`git-ritmo (${process.platform}): ${PASTAS * ARQS} arquivos em ${PASTAS} pastas · primeira ${ms(primeira)} · repetida ${ms(meio)} (pior ${ms(pior)}) · maior pausa ${ms(pausa)}`);
    if (primeira > 8000 || meio > 600 || pausa > 250) { console.error('git-ritmo: pesado demais'); process.exitCode = 1; }
  } finally { fs.rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
})();
