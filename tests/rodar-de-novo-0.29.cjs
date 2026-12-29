// 0.29: "Rodar agora" com o terminal Rodar já aberto no prompt (depois de Ctrl+C) digita o comando de novo.
// Roda com: node tests/rodar-de-novo-0.29.cjs  (sem Electron: ipcMain e o pty são de mentira)
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
const Module = require('node:module');

const handlers = {};
const enviados = [];
const escritos = [];
const fakeWin = { isDestroyed: () => false, webContents: { send: (...a) => enviados.push(a) } };
const fakePty = {
  spawn: () => ({
    write: (d) => escritos.push(d),
    onData: () => undefined, onExit: () => undefined, kill: () => undefined, resize: () => undefined,
  }),
};
const orig = Module._load;
Module._load = function (req, ...rest) {
  if (req === 'electron') return { ipcMain: { handle: (n, f) => { handlers[n] = f; }, on: (n, f) => { handlers[n] = f; } }, app: { on: () => undefined }, dialog: { showMessageBox: async () => ({ response: 0 }) } }; // a pessoa deixa rodar (0.47.1)
  if (req === '@lydell/node-pty') return fakePty;
  return orig.call(this, req, ...rest);
};

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-rerun-'));
fs.writeFileSync(path.join(base, 'package.json'), JSON.stringify({ name: 'x', scripts: { dev: 'vite --port 5199' }, devDependencies: { vite: '6' } }));
fs.writeFileSync(path.join(base, 'package-lock.json'), '{}');

const { setup } = require('../electron/terminal.cjs');
setup({ getMain: () => fakeWin, DATA: base });
const e = { sender: fakeWin.webContents };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const r = {};
  r.semTerminal = (await handlers['term:rerun'](e, 'rx1')) === 'parado';
  await handlers['term:start'](e, 'rx1', { preset: 'rodar', cwd: base });
  await espera(1700); // o comando inicial é digitado em até 1,5 s
  const linha = escritos.find((d) => /\r$/.test(d));
  r.digitouAoAbrir = !!linha;
  r.naoDuplicaSubindo = (await handlers['term:rerun'](e, 'rx1')) === 'subindo' && escritos.filter((d) => d === linha).length === 1;

  // servidor respondendo na porta: não digita por cima
  const porta = 5199;
  const srv = net.createServer().listen(porta, '127.0.0.1');
  await new Promise((ok) => srv.once('listening', ok));
  r.naoDuplicaRodando = (await handlers['term:rerun'](e, 'rx1')) === 'rodando';
  srv.close();
  await new Promise((ok) => srv.once('close', ok));

  // passou do tempo de subir e a porta está vazia (Ctrl+C): digita o mesmo comando de novo no mesmo shell
  const antes = escritos.length;
  const termSrv = handlers['term:attach'](e, 'rx1');
  r.terminalVivo = termSrv.running === true;
  // simula 31 s desde o início
  const realNow = Date.now; Date.now = () => realNow() + 31_000;
  r.rodouDeNovo = (await handlers['term:rerun'](e, 'rx1')) === 'ok' && escritos.length === antes + 1 && escritos.at(-1) === linha;
  Date.now = realNow;
  r.naoRepeteLogoDepois = (await handlers['term:rerun'](e, 'rx1')) === 'subindo';

  // terminal comum não é afetado
  await handlers['term:start'](e, 'sh1', { preset: 'shell', cwd: base });
  r.shellRecusa = (await handlers['term:rerun'](e, 'sh1')) === 'nao';

  // remetente estranho é recusado
  try { await handlers['term:rerun']({ sender: {} }, 'rx1'); r.remetente = false; } catch { r.remetente = true; }

  fs.rmSync(base, { recursive: true, force: true });
  const falhas = Object.entries(r).filter(([, v]) => !v);
  for (const [k, v] of Object.entries(r)) console.log(v ? 'ok  ' : 'FALHOU', k);
  console.log(falhas.length ? `${falhas.length} falha(s)` : `todos os ${Object.keys(r).length} passaram`);
  process.exit(falhas.length ? 1 : 0);
})();
