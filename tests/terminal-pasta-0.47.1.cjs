// 0.47.1 · O terminal e a pasta: recusa pasta de outro computador e caminho solto sem tocar no disco, e só roda um projeto depois do
// sim da pessoa, uma vez por pasta. Electron e pty de mentira. Uso: node tests/terminal-pasta-0.47.1.cjs · TRAMA_RAIZ=<cópia> confere outra cópia
const Module = require('node:module'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const RAIZ = process.env.TRAMA_RAIZ || path.join(__dirname, '..'), E = (f) => require(path.join(RAIZ, 'electron', f));
const erros = []; let n = 0; const igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m} · veio ${JSON.stringify(a)}`); };
const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-pasta-'))), portas = {}, abertos = [], perguntas = []; let responde = 0, segura = null;
const wc = { send() {}, mainFrame: { url: 'file:///app.html' } }, win = { isDestroyed: () => false, webContents: wc }, original = Module._load;
Module._load = function (q, ...r) {
  if (q === 'electron') return { ipcMain: { handle: (k, f) => { portas[k] = f; }, on: (k, f) => { portas[k] = f; } }, app: { on() {}, getPath: () => T }, dialog: { showMessageBox: async (_w, o) => { perguntas.push(o); if (segura) await segura; return { response: responde }; } }, shell: {} };
  if (q === '@lydell/node-pty') return { spawn: (_f, _a, o) => { abertos.push(o.cwd); return { write() {}, onData() {}, onExit() {}, kill() {}, resize() {} }; } };
  return original.call(this, q, ...r);
};
const DATA = path.join(T, 'dados'); fs.mkdirSync(DATA);
const projeto = (nome) => { const d = path.join(T, nome); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'package.json'), '{"scripts":{"dev":"node x.js"}}'); fs.writeFileSync(path.join(d, 'package-lock.json'), '{}'); return d; };
E('terminal.cjs').setup({ getMain: () => win, DATA, copia: () => projeto('copia'), liberada: (p) => p === '//meu-servidor/obra' });
const abre = async (id, o) => { try { return (await portas['term:start']({ sender: wc, senderFrame: wc.mainFrame }, id, o)).cwd; } catch (e) { return `recusou: ${e.message}`; } };

(async () => {
  // o disco conta cada vez que alguém pergunta por um caminho de rede
  const tocou = [], real = {}; for (const k of ['statSync', 'existsSync', 'lstatSync', 'realpathSync', 'readFileSync']) { real[k] = fs[k]; const espia = (p, ...r) => { if (/^[\\/]{2}/.test(String(p))) tocou.push(String(p)); return real[k](p, ...r); }; fs[k] = Object.assign(espia, real[k]); }
  for (const p of ['\\\\golpe.exemplo\\c$', '//golpe.exemplo/pasta', '\\/golpe.exemplo\\x', '//?/UNC/golpe.exemplo/x']) for (const preset of ['shell', 'rodar', 'claude']) igual(/^recusou: Essa pasta fica em outro computador/.test(await abre('a', { preset, cwd: p })), true, `${p} (${preset}): recusa`);
  for (const p of ['pasta', './pasta', '../..', '~/x', ' //golpe.exemplo/x']) igual(await abre('a', { preset: 'shell', cwd: p }), 'recusou: Pasta não encontrada.', `${p}: caminho solto não abre`);
  igual([tocou, abertos, perguntas.length], [[], [], 0], 'nada tocou no disco, nada abriu, nada perguntou'); Object.assign(fs, real);

  igual(await abre('casa', { preset: 'shell' }), os.homedir(), 'sem pasta, abre na casa da pessoa'); igual(await abre('some', { preset: 'shell', cwd: path.join(T, 'nao-existe') }), os.homedir(), 'pasta que sumiu também');
  const a = projeto('a'); igual(await abre('s', { preset: 'shell', cwd: a }), a, 'um terminal comum abre sem perguntar'); igual(await abre('ia', { preset: 'claude', cwd: a }), a, 'um agente também: ele tem a pergunta dele'); igual(perguntas.length, 0, 'sem pergunta até aqui');

  responde = 1; const antes = abertos.length; igual(/^recusou: Não rodei nada/.test(await abre('r1', { preset: 'rodar', cwd: a })), true, 'rodar: a pessoa disse não'); igual([abertos.length, perguntas.length], [antes, 1], 'e nada abriu');
  igual([/Rodar os programas deste projeto/.test(perguntas[0].message), perguntas[0].detail.includes(a), perguntas[0].detail.includes('npm run dev'), perguntas[0].defaultId], [true, true, true, 1], 'a pergunta diz a pasta e o comando, e o Enter é "não"');
  responde = 0; igual(await abre('r1', { preset: 'rodar', cwd: a }), a, 'disse sim: roda'); igual(await abre('r2', { preset: 'npm', cwd: a }), a, 'e não pergunta de novo nesta pasta'); igual(perguntas.length, 2, 'duas perguntas ao todo');
  await abre('r3', { preset: 'shell', usar: 'bibliotecas', cwd: projeto('b') }); igual(perguntas.length, 3, 'instalar as bibliotecas de outra pasta também pergunta');
  await abre('r4', { preset: 'rodar', cwd: 'frota:abcd1234' }); igual(perguntas.length, 3, 'na cópia de um agente não');
  // dois cliques enquanto a pessoa lê: uma pergunta e um terminal
  let solta; segura = new Promise((r) => { solta = r; }); const c = projeto('c'), quantos = abertos.length, dois = [abre('r5', { preset: 'rodar', cwd: c }), abre('r5', { preset: 'rodar', cwd: c })]; await new Promise((r) => setTimeout(r, 30)); solta(); segura = null; await Promise.all(dois);
  igual([perguntas.length, abertos.length - quantos], [4, 1], 'dois cliques: uma pergunta, um terminal');
  igual(JSON.parse(fs.readFileSync(path.join(DATA, 'pastas-rodar.json'), 'utf8')).length, 3, 'as respostas ficam guardadas');
})().catch((e) => erros.push(e.stack)).finally(() => { fs.rmSync(T, { recursive: true, force: true }); console.log(erros.length ? `terminal-pasta: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `terminal-pasta: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0); });
