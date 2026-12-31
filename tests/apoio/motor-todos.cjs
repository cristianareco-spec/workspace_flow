// Roda todas as partes dos testes do motor da Frota e do Conserto automático, quatro por vez, cada uma no seu processo, e mostra só o que falhou.
//   node tests/apoio/motor-todos.cjs [frota-motor frota-fila …]
// No Windows de verdade quem chama é o .github/workflows/frota-windows.yml.
const { spawn } = require('node:child_process'); const fs = require('node:fs'); const path = require('node:path');
const TESTES = path.join(__dirname, '..'), pedidos = process.argv.slice(2);
const quais = pedidos.length ? pedidos : ['frota-motor', 'frota-conversa-motor', 'frota-guarda', 'frota-revisao', 'frota-juntar', 'frota-fila', 'conserto-motor', 'conserto-sala', 'conserto-instantes', 'conserto-licenca', 'novidades-motor', 'novidades-guarda', 'novidades-serios', ...(process.platform === 'win32' ? [] : ['frota-olhar'])];
const fila = quais.flatMap((t) => {
  const f = ['0.41', '0.45', '0.46', '0.48'].map((v) => path.join(TESTES, `${t}-${v}.cjs`)).find((x) => fs.existsSync(x)), partes = new Set([...fs.readFileSync(f, 'utf8').matchAll(/^ {2}(?:async ([a-zA-Z_]+)\(|([a-zA-Z_]+)\(\) \{)/gm)].map((m) => m[1] || m[2]));
  return partes.size ? [...partes].map((p) => [f, t, p]) : [[f, t, '']];
});
const total = fila.length, ruins = [], inicio = Date.now();
const um = ([f, t, p]) => new Promise((pronto) => {
  const a = Date.now(), c = spawn(process.execPath, [f, ...(p ? [p] : [])], { cwd: path.join(TESTES, '..'), stdio: ['ignore', 'pipe', 'pipe'] }); let texto = '';
  for (const s of [c.stdout, c.stderr]) s.on('data', (x) => { texto = (texto + x).slice(-6000); });
  const corta = setTimeout(() => { texto += '\n(passou de 150 segundos)'; c.kill(); }, 150_000);
  c.on('close', (cod) => { clearTimeout(corta); const nome = `${t} ${p}`.trim(), s = Math.round((Date.now() - a) / 1000); console.log(`${cod === 0 ? 'ok    ' : 'FALHOU'} ${nome} ${s}s`); if (cod !== 0) ruins.push(`${nome}\n${texto.trim()}`); pronto(); });
});
Promise.all([1, 2, 3, 4].map(async () => { while (fila.length) await um(fila.shift()); })).then(() => {
  for (const r of ruins) console.log(`\n=== ${r}`);
  console.log(`\npartes: ${total} · passaram: ${total - ruins.length} · ${Math.round((Date.now() - inicio) / 1000)}s`); process.exit(ruins.length ? 1 : 0);
});
