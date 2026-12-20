// 0.29: "Projeto ao vivo" diz Criou/Mudou/Removido de verdade e ignora leituras (o Vite ao subir);
// o terminal Rodar avisa em amarelo quando o gerenciador (pnpm) falta, mesmo com o card já em "npm".
// Roda com: node tests/ao-vivo-0.29.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const Module = require('node:module');

const handlers = {};
const fakeWin = { isDestroyed: () => false, webContents: { send: () => undefined } };
const escritos = [];
const orig = Module._load;
Module._load = function (req, ...rest) {
  if (req === 'electron') return { ipcMain: { handle: (n, f) => { handlers[n] = f; }, on: (n, f) => { handlers[n] = f; } }, app: { on: () => undefined }, dialog: {}, shell: {} };
  if (req === '@lydell/node-pty') return { spawn: () => ({ write: (d) => escritos.push(d), onData: () => undefined, onExit: () => undefined, kill: () => undefined }) };
  return orig.call(this, req, ...rest);
};

const { tipoMudanca } = require('../electron/devmap.cjs');
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-vivo-'));
const velho = path.join(base, 'index.html');
fs.writeFileSync(velho, '<html>');
const dia = new Date(Date.now() - 86_400_000);
fs.utimesSync(velho, dia, dia);

const r = {};
const cur = { since: Date.now(), known: new Map(), files: new Map() };
const ev = (rel) => { let st = null; try { st = fs.statSync(path.join(base, rel)); } catch { /* */ } const k = tipoMudanca(cur, rel, st); if (k) cur.files.set(rel, k); else cur.files.delete(rel); return k; };

// o Vite só leu o arquivo: data de ontem, nada mudou
r.leituraIgnorada = ev('index.html') === '';
r.leituraRepetidaIgnorada = ev('index.html') === '';
// a pessoa editou de verdade
fs.writeFileSync(velho, '<html><body>');
r.edicaoEhMudou = ev('index.html') === 'mudou';
cur.files.clear();
// evento repetido sem mudança: não aparece de novo
r.semDuplicar = ev('index.html') === '';
// arquivo novo
fs.writeFileSync(path.join(base, 'novo.ts'), 'x');
r.novoEhCriou = ev('novo.ts') === 'criou';
// editado logo depois de criado, no mesmo lote: continua "Criou"
fs.writeFileSync(path.join(base, 'novo.ts'), 'xy');
r.criouContinua = ev('novo.ts') === 'criou';
// criado e apagado no mesmo lote: some do lote
fs.rmSync(path.join(base, 'novo.ts'));
r.criouEApagouSome = ev('novo.ts') === '' && !cur.files.has('novo.ts');
// apagado de verdade
fs.rmSync(velho);
r.apagadoEhRemovido = ev('index.html') === 'removido';

// pnpm faltando: aviso amarelo mesmo com o card já salvo em "npm"
const { which } = require('../electron/rodar.cjs');
const proj = path.join(base, 'p');
fs.mkdirSync(proj);
fs.writeFileSync(path.join(proj, 'package.json'), JSON.stringify({ scripts: { dev: 'pnpm install --prefer-offline && vite' }, devDependencies: { vite: '6' } }));
fs.writeFileSync(path.join(proj, 'pnpm-lock.yaml'), '');
require('../electron/terminal.cjs').setup({ getMain: () => fakeWin, DATA: base });
const e = { sender: fakeWin.webContents };

(async () => {
  if (which('node') && which('npm') && !which('pnpm')) {
    const s = await handlers['term:start'](e, 'pn1', { preset: 'rodar', cwd: proj, usar: 'npm' });
    r.avisoComNpmSalvo = /pnpm não está instalado/.test(s.aviso || '');
    // 0.29.1: o aviso vai na linha digitada (o PowerShell limpa a tela ao abrir e apagaria um aviso escrito antes)
    await new Promise((ok) => setTimeout(ok, 1700));
    r.rodaPeloVite = escritos.some((d) => /npx vite --port 5173/.test(d));
    r.avisoNaLinhaDigitada = escritos.some((d) => /^(Write-Host '\[trama\] O pnpm|printf )/.test(d) && /npx vite/.test(d));
  } else console.log('(pnpm instalado aqui: pulei o teste do aviso)');
  fs.rmSync(base, { recursive: true, force: true });
  const falhas = Object.entries(r).filter(([, v]) => !v);
  for (const [k, v] of Object.entries(r)) console.log(v ? 'ok  ' : 'FALHOU', k);
  console.log(falhas.length ? `${falhas.length} falha(s)` : `todos os ${Object.keys(r).length} passaram`);
  process.exit(falhas.length ? 1 : 0);
})();
