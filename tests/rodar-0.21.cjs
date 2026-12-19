// Rodar com diagnóstico (0.21, achados A2 e I1 do QA): gerenciador ausente, alternativa com npm,
// aviso de falha no terminal e porta ocupada. Uso: node tests/rodar-0.21.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
const rodar = require('../electron/rodar.cjs');
(async () => {
  const r = {};
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-rodar21-'));
  const mk = (nome, arquivos) => { const d = path.join(tmp, nome); fs.mkdirSync(d); for (const [f, t] of Object.entries(arquivos)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); } return d; };
  const semPnpm = (b) => b !== 'pnpm', tudo = () => true;
  // o caso do QA: pnpm-lock.yaml, PC sem pnpm, e o script "dev" chama pnpm por dentro
  const qa = mk('qa', { 'package.json': JSON.stringify({ scripts: { dev: 'pnpm exec vite' }, devDependencies: { vite: '5' } }), 'pnpm-lock.yaml': '' });
  const d = rodar.detect(qa, { existe: semPnpm });
  r.percebeQueFalta = d.falta === 'pnpm' && d.gerenciador === 'pnpm' && d.instalarGerenciador === 'npm install -g pnpm';
  r.alternativaDireta = d.alternativa.comando === 'npx vite --port 5173' && d.alternativa.instalar === 'npm install';
  const npm = rodar.detect(qa, { existe: semPnpm, usar: 'npm' });
  r.usarNpm = npm.falta === '' && npm.comando === 'npx vite --port 5173' && npm.instalar === 'npm install' && !rodar.linha(npm, true).includes('pnpm');
  const inst = rodar.detect(qa, { existe: semPnpm, usar: 'instalar' });
  r.instalarAntes = rodar.linha(inst, false).startsWith('npm install -g pnpm && pnpm install && pnpm run dev || ');
  // script comum: com npm basta "npm run dev"
  const simples = rodar.detect(mk('simples', { 'package.json': JSON.stringify({ scripts: { dev: 'vite' }, devDependencies: { vite: '5' } }), 'pnpm-lock.yaml': '', 'node_modules/x': '' }), { existe: semPnpm });
  r.npmRunDev = simples.alternativa.comando === 'npm run dev' && simples.alternativa.instalar === '';
  r.comPnpmNaoMuda = rodar.detect(qa, { existe: tudo }).falta === '' && rodar.detect(qa, { existe: tudo, usar: 'npm' }).comando === 'pnpm run dev';
  r.semNode = rodar.detect(qa, { existe: () => false }).falta === 'node';
  r.semAlternativaSemNpm = rodar.detect(qa, { existe: (b) => b === 'node' }).alternativa === null;
  // a frase de falha não aparece no eco do comando digitado (senão o card marcaria "falhou" na hora)
  const ps = rodar.linha(d, true), sh = rodar.linha(d, false);
  r.marcaSoNaSaida = !ps.includes(rodar.MARCA) && !sh.includes(rodar.MARCA) && ps.includes("Write-Host ('[trama] O comando ' + 'falhou.')") && sh.includes('echo "[trama] O comando ""falhou."');
  r.ctrlCNaoEhFalha = sh.includes('[ $? -ge 130 ]');
  r.umPasso = rodar.linha({ comando: 'npm run dev', instalar: '' }, true) === "$t = 0; npm run dev; if (-not $?) { $t = 1 }; if ($t) { Write-Host ('[trama] O comando ' + 'falhou.') -ForegroundColor Red }";
  // de verdade, num shell: comando inexistente escreve a frase; comando que funciona não
  const { execFileSync } = require('node:child_process');
  const run = (l) => { try { return execFileSync('bash', ['-c', l], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return String(e.stdout || ''); } };
  r.shellFalha = run(rodar.linha({ comando: 'programa-que-nao-existe-xyz', instalar: '' }, false)).includes(rodar.MARCA);
  r.shellInstalarFalha = run(rodar.linha({ comando: 'echo rodou', instalar: 'false' }, false)).includes(rodar.MARCA) && !run(rodar.linha({ comando: 'echo rodou', instalar: 'false' }, false)).includes('rodou');
  r.shellOk = run(rodar.linha({ comando: 'echo rodou', instalar: 'true' }, false)).trim() === 'rodou';
  // diagnóstico: porta ocupada
  const srv = net.createServer(); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const porta = srv.address().port;
  const ocupado = mk('porta', { 'package.json': JSON.stringify({ scripts: { dev: `vite --port ${porta}` }, devDependencies: { vite: '5' } }), 'node_modules/x': '' });
  const dg = await rodar.diagnostico(ocupado, { existe: tudo });
  r.portaOcupada = dg.porta === porta && dg.checks.portaLivre === false && dg.checks.node === true && dg.checks.gerenciador === true && dg.checks.dependencias === true;
  await new Promise((ok) => srv.close(ok));
  r.portaLivre = (await rodar.diagnostico(ocupado, { existe: tudo })).checks.portaLivre === true;
  const dq = await rodar.diagnostico(qa, { existe: semPnpm });
  r.diagFalta = dq.checks.gerenciador === false && dq.checks.node === true && dq.checks.dependencias === false;
  r.diagPython = (await rodar.diagnostico(mk('dj', { 'manage.py': '' }), { existe: tudo })).checks.node === null;
  r.which = !!rodar.which('node') && rodar.which('programa-que-nao-existe-xyz') === '';
  // 0.27: sinais de "servidor pronto" (tiram o "falhou" do card) e o que não é sinal
  r.subiuVite = rodar.SUBIU.test('  ➜  Local:   http://localhost:5173/');
  r.subiuNext = rodar.SUBIU.test(' ✓ Ready in 1.2s') || rodar.SUBIU.test('- Local: http://localhost:3000');
  r.subiuDjango = rodar.SUBIU.test('Starting development server at http://127.0.0.1:8000/');
  r.naoSubiuErro = !rodar.SUBIU.test("pnpm : O termo 'pnpm' não é reconhecido como nome de cmdlet") && !rodar.SUBIU.test('npx vite --port 5173') && !rodar.SUBIU.test(rodar.MARCA);
  // 0.28: o status do card segue a porta de verdade
  const srv2 = require('node:net').createServer(); await new Promise((ok) => srv2.listen(0, '127.0.0.1', ok));
  const pt = srv2.address().port;
  r.portaAberta = await rodar.portaAberta(pt) === true;
  await new Promise((ok) => srv2.close(ok));
  r.portaFechada = await rodar.portaAberta(pt) === false && await rodar.portaAberta(0) === false;
  fs.rmSync(tmp, { recursive: true, force: true });
  const bad = Object.entries(r).filter(([, v]) => v !== true).map(([k]) => k);
  console.log(JSON.stringify({ ok: !bad.length, total: Object.keys(r).length, falhas: bad }));
  process.exit(bad.length ? 1 : 0);
})();
