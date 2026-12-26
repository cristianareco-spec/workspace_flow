// Fechar o trama, e Parar, num Windows anterior ao 24H2 (0.45). Os arquivos são os do app: electron/caminhos.cjs, terminal.cjs e
// preparo.cjs. De mentira são o Electron, os programas (números numa tabela), os terminais e o ajudante terminal-quem.cjs, que aqui
// pode ser recusado, demorar ou responder pela metade: coisas que um Windows de verdade só faz de vez em quando. Nele quem prova
// são terminal-parar, terminal-saida e saida-app.   node tests/saida-antiga-0.45.cjs [caso]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { EventEmitter } = require('node:events');
const dorme = (ms) => new Promise((r) => { setTimeout(r, ms); }), T = process.env.T_SAIDA || fs.mkdtempSync(path.join(os.tmpdir(), 'trama-antiga-'));

/* ---------- o Windows de mentira ---------- */
const cp = require('node:child_process'), procs = new Map(), consoles = new Set(), terminais = [], app = new EventEmitter(), W = { perguntas: 0, ordens: 0, lanca: false, mudo: 0, saiu: 0 };
let seq = 1000;
/** `teimoso`: segue vivo quando o terminal fecha. Medido no Windows Server 2022: é assim com quem escreve sem parar e com o que o programa abriu. */
const nasce = (onde, nome, teimoso = false) => { const pid = (seq += 4); procs.set(pid, { onde, nome, teimoso, vivo: true }); return pid; };
const dentro = (pid) => { const p = procs.get(pid); return p?.vivo && consoles.has(p.onde) ? [...procs].filter(([, x]) => x.vivo && x.onde === p.onde).map(([n]) => n) : []; };
const morre = (pid) => { const p = procs.get(pid); if (!p?.vivo) throw new Error('ESRCH'); p.vivo = false; p.aoMorrer?.(); return true; };
const rodando = () => [...procs.values()].filter((p) => p.vivo).map((p) => p.nome).sort();
/** Um terminal como o do node-pty. A biblioteca avisa o fim 1 s depois de o programa sair, e só se ninguém mais escreve ali. */
function abre(nome) {
  const onde = `terminal ${terminais.length + 1}`; consoles.add(onde); const pid = nasce(onde, nome), t = { onde, pid, _isReady: true, _deferreds: [], leem: [], fins: [], onData: (f) => t.leem.push(f), onExit: (f) => t.fins.push(f), write() {}, resize() {}, diz: (d) => t.leem.forEach((f) => f(d)) };
  const fim = () => { t._agent.exitCode ??= 0; setTimeout(() => { if (!t.fechou && ![...procs.values()].some((p) => p.vivo && p.onde === onde)) { t.fechou = true; t.fins.forEach((f) => f({ exitCode: 0 })); } }, 1000); };
  procs.get(pid).aoMorrer = fim;
  t._agent = { innerPid: pid, exitCode: undefined, outSocket: { destroy() {} }, _getConsoleProcessList: async () => { await dorme(100); return dentro(pid); }, kill() { W.ordens++; void t._agent._getConsoleProcessList().then((l) => l.forEach((x) => { try { morre(x); } catch { /* já saiu */ } })); if (consoles.delete(onde)) for (const [n, p] of procs) if (p.vivo && p.onde === onde && !p.teimoso) morre(n); } };
  t.kill = () => { if (t._isReady) t._agent.kill(); else t._deferreds.push(t); }; terminais.push(t); return t;
}
/** O ajudante: nasce em 100 ms, responde uma linha por terminal e, com "fechar", encerra quem encontrou um instante depois. */
function ajudante(args, limite, fim) {
  W.perguntas++; if (W.lanca) throw Object.assign(new Error('spawn EPERM'), { code: 'EPERM' });
  const fecha = args[1] === 'fechar', pids = args.slice(fecha ? 2 : 1).map(Number), c = Object.assign(new EventEmitter(), { stdout: new EventEmitter() }); let saida = '', acabou = false; const todos = [];
  const acaba = (e) => { if (acabou) return; acabou = true; fim(e, saida); }; setTimeout(() => acaba(new Error('timeout')), limite);
  void (async () => { await dorme(100); let n = 0; for (const pid of pids) { if (W.mudo && ++n >= W.mudo) return; const l = dentro(pid); todos.push(...l); saida += `${JSON.stringify([pid, l])}\n`; c.stdout.emit('data', `${JSON.stringify([pid, l])}\n`); } if (fecha) { await dorme(150); for (const x of todos) try { morre(x); } catch { /* já saiu */ } } acaba(null); })();
  return c;
}
/** Carrega os arquivos do app como se este fosse um Windows antigo, ou o da `versao`. */
function trama(versao = '10.0.19045') {
  const Module = require('node:module'), carrega = Module._load, roda = cp.execFile;
  Object.defineProperty(process, 'platform', { ...Object.getOwnPropertyDescriptor(process, 'platform'), value: 'win32' }); os.release = () => versao; process.kill = morre;
  cp.execFile = (exe, args, o, fim) => (String(args?.[0]).endsWith('terminal-quem.cjs') ? ajudante(args, o.timeout, fim) : roda(exe, args, o, fim));
  app.quit = () => { const e = { preventDefault() { e.segura = true; } }; app.emit('will-quit', e); if (!e.segura) { W.saiu = Date.now(); W.ficou = rodando(); } };
  Module._load = (id, ...r) => (id === 'electron' ? { app, ipcMain: { handle() {}, on() {} } } : id === '@lydell/node-pty' ? { spawn: abre } : carrega(id, ...r));
  const ler = (f) => require(path.join(__dirname, '..', 'electron', f)), caminhos = ler('caminhos.cjs'), t = ler('terminal.cjs').setup({ getMain: () => null, DATA: T });
  return { caminhos, preparo: ler('preparo.cjs'), abrir: (id, nome, filhos = [], teimoso = false) => { const y = t.abrir(id, { file: nome, args: [], cwd: '/', env: {}, nome, aoTexto() {}, aoSair() { y.fim = true; } }), x = terminais.at(-1); procs.get(x.pid).teimoso = teimoso; for (const f of filhos) nasce(x.onde, f, true); return Object.assign(y, { x }); }, terminal: t };
}
/** A pessoa fecha o trama: ele tem de sair em `limite` ms. */
async function fechaTudo(limite) { const t0 = Date.now(); app.quit(); while (!W.saiu && Date.now() - t0 < limite) await dorme(5); return { saiu: !!W.saiu, ms: (W.saiu || Date.now()) - t0, ficou: W.saiu ? W.ficou : rodando() }; }

/* ---------- os casos: cada um devolve [o que aconteceu, o que devia acontecer] ---------- */
const CASOS = {
  'o Windows recusa abrir o ajudante, e o trama fecha': async () => { const m = trama(); m.abrir('a', 'agente 1', [], true); m.abrir('b', 'agente 2'); W.lanca = true; const r = await fechaTudo(3000); return [[r.saiu, r.ficou], [true, []]]; },
  'o Windows recusa abrir o ajudante, e Parar fecha o programa': async () => { const m = trama(), a = m.abrir('a', 'agente', [], true); W.lanca = true; a.kill(); await dorme(1300); return [[W.ordens, rodando(), !!a.fim], [1, [], true]]; },
  'o ajudante nunca responde: o trama fecha, e os programas dele também': async () => { const m = trama(); m.abrir('a', 'agente', [], true); W.mudo = 1; const r = await fechaTudo(7000); return [[r.saiu, r.ms < 6000, r.ficou], [true, true, []]]; },
  'um terminal não responde: os outros fecham por inteiro': async () => { const m = trama(); m.abrir('a', 'agente 1', ['servidor 1'], true); m.abrir('b', 'agente 2', [], true); W.mudo = 2; const r = await fechaTudo(7000); return [[r.saiu, r.ficou], [true, []]]; },
  'Parar, e logo fechar o trama': async () => { const m = trama(), a = m.abrir('a', 'agente', ['servidor'], true); await dorme(3100); a.kill(); await dorme(30); const r = await fechaTudo(3000); return [[r.saiu, r.ficou, W.ordens], [true, [], 1]]; },
  'Parar, a ordem sai, e a pessoa fecha o trama no instante seguinte': async () => { const m = trama(), a = m.abrir('a', 'agente', ['servidor'], true); await dorme(3100); a.kill(); while (!W.ordens) await dorme(2); const r = await fechaTudo(3000); return [[r.saiu, r.ficou, W.ordens], [true, [], 1]]; },
  'fechar o trama com agentes trabalhando e a conta de outro aberta': async () => {
    const m = trama(); for (const n of [1, 2, 3]) m.abrir(`a${n}`, `agente ${n}`, [`servidor ${n}`], true);
    const p = m.preparo.criarPreparo({ plat: 'win32', casa: '/', achar: () => 'C:/npm/codex.exe', rodar: async (_f, a) => (a[0] === '--version' ? { cod: 0, out: '9.9.9' } : { cod: 1, out: 'Not logged in' }), abrir: (id, o) => { const t = m.terminal.abrir(id, { ...o, env: {}, preset: 'preparo' }); nasce(terminais.at(-1).onde, 'codex login', true); return t; } });
    app.prependListener('will-quit', () => m.terminal.fecharTodos()); app.on('will-quit', () => p.fechar()); p.rodar('codex', 'entrar'); await dorme(3100); const r = await fechaTudo(3000); return [[r.saiu, r.ficou, W.perguntas], [true, [], 1]]; },
  'o agente já saiu, e o número dele agora é de um programa de outra janela': async () => { const m = trama(), a = m.abrir('a', 'agente', ['servidor'], true); await dorme(3100); morre(a.x.pid); await dorme(1500); consoles.add('outra janela'); procs.set(a.x.pid, { onde: 'outra janela', nome: 'cópia de segurança', vivo: true }); nasce('outra janela', 'cmd'); const r = await fechaTudo(3000); return [[r.saiu, r.ficou.filter((x) => x !== 'servidor')], [true, ['cmd', 'cópia de segurança']]]; },
  'o mesmo, e a pessoa clica em Parar': async () => { const m = trama(), a = m.abrir('a', 'agente', ['servidor'], true); await dorme(100); morre(a.x.pid); await dorme(1500); consoles.add('outra janela'); procs.set(a.x.pid, { onde: 'outra janela', nome: 'cópia de segurança', vivo: true }); a.kill(); await dorme(400); return [rodando().filter((x) => x !== 'servidor'), ['cópia de segurança']]; },
  'o mesmo, num Windows novo': async () => { const m = trama('10.0.26100'), a = m.abrir('a', 'agente', ['servidor'], true); await dorme(100); morre(a.x.pid); await dorme(1500); consoles.add('outra janela'); procs.set(a.x.pid, { onde: 'outra janela', nome: 'cópia de segurança', vivo: true }); a.kill(); await dorme(400); return [rodando().filter((x) => x !== 'servidor'), ['cópia de segurança']]; },
  'o que o agente escreve na última hora fica no histórico': async () => { const m = trama(), a = m.abrir('fim', 'agente'); a.x.diz('antes de fechar\r\n'); app.quit(); a.x.diz('durante a pergunta\r\n'); while (!W.saiu) await dorme(5); const l = fs.readFileSync(path.join(T, 'terminais', 'fim.log'), 'utf8'); return [[l.includes('antes de fechar'), l.includes('durante a pergunta')], [true, true]]; },
};
(async () => {
  const caso = process.argv[2]; if (caso) { const [deu, queria] = await CASOS[caso](); console.log(JSON.stringify([deu, queria])); process.exit(JSON.stringify(deu) === JSON.stringify(queria) ? 0 : 1); }
  const roda = (c) => new Promise((r) => { cp.execFile(process.execPath, [__filename, c], { env: { ...process.env, T_SAIDA: T }, timeout: 20_000 }, (e, o, s) => r(e ? `${c}: ${(o || s || String(e)).trim().slice(0, 500)}` : '')); });
  const erros = (await Promise.all(Object.keys(CASOS).map(roda))).filter(Boolean); fs.rmSync(T, { recursive: true, force: true });
  console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `saida-antiga: ${erros.length} de ${Object.keys(CASOS).length} falharam` : `saida-antiga: ${Object.keys(CASOS).length} casos, tudo certo`); process.exit(erros.length ? 1 : 0);
})();
