// Fechar o trama do jeito que ele roda no computador da pessoa, sem a ferramenta de teste ligada nele (0.45). Muitas vezes, com
// oito agentes acabando de abrir ou já trabalhando. Ele tem de sair sozinho: preso em segundo plano, não abriria de novo.
// Uso: npm run build && xvfb-run -a node tests/saida-app-0.45.mjs [vezes] [ms entre abrir as tarefas e sair]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { spawn, spawnSync } from 'node:child_process';
import { ambiente, computador, raiz, vivosDe, WIN } from './apoio/app-frota.mjs';
const exe = createRequire(import.meta.url)('electron'), vezes = Number(process.argv[2]) || 3, espera = Number(process.argv[3]) || 0, erros = [], tempos = [], dorme = (ms) => new Promise((r) => { setTimeout(r, ms); }); let pilhas = Number(process.env.PILHAS) || 0;
for (let n = 1; n <= vezes; n++) {
  const { T, proj, ud } = computador(), arq = path.join(T, 'saida.txt'), ler = () => { try { return fs.readFileSync(arq, 'utf8'); } catch { return ''; } }; fs.mkdirSync(ud, { recursive: true }); fs.writeFileSync(path.join(ud, 'pastas.json'), JSON.stringify([proj]));
  const c = spawn(exe, ['-r', path.join(raiz, 'tests/apoio/motorista-saida.cjs'), process.env.APP_ASAR || raiz, '--no-sandbox', `--user-data-dir=${ud}`], { env: { ...ambiente(T), SAIDA_ARQ: arq, SAIDA_ROOT: proj, SAIDA_ESPERA: String(espera) }, stdio: 'ignore' }); let saiu = 0; c.on('exit', () => { saiu = Date.now(); });
  const ate = Date.now() + 60_000; while (Date.now() < ate && !saiu && !/mandou sair/.test(ler())) await dorme(20);
  const de = Date.now(); while (Date.now() - de < 15_000 && !saiu) await dorme(20);
  const preso = !saiu, ms = (saiu || Date.now()) - de, rastro = ler(); tempos.push(ms);
  if (!/mandou sair/.test(rastro) || /erro:/.test(rastro)) erros.push(`vez ${n}: não chegou a sair: ${rastro.slice(0, 300)}`);
  if (preso) {
    erros.push(`vez ${n}: o trama ficou preso ao fechar`); console.log(`vez ${n}: PRESO\n${rastro}`);
    // de onde cada linha do programa não sai: só no Windows, com o depurador do sistema (CDB)
    if (process.env.CDB && pilhas-- > 0) { const r = spawnSync(process.env.CDB, ['-pv', ...(process.env.CDB_SIMBOLOS ? ['-y', process.env.CDB_SIMBOLOS] : []), '-p', String(c.pid), '-c', '~*kc 45; q'], { encoding: 'utf8', timeout: 900_000, maxBuffer: 64 << 20 }); console.log(`pilhas da vez ${n}:\n${r.stdout ?? ''}${r.error ?? ''}`); }
    if (WIN) spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F']); else c.kill('SIGKILL');
  } else console.log(`vez ${n}: ${ms} ms`);
  await dorme(300); const sobrou = vivosDe(T); if (sobrou) erros.push(`vez ${n}: ficou rodando: ${sobrou.slice(0, 300)}`); await fs.promises.rm(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
console.log(`de ${vezes} saídas, ${tempos.filter((x) => x >= 15_000).length} ficaram presas; a mais longa das outras levou ${Math.max(0, ...tempos.filter((x) => x < 15_000))} ms`); console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
