// Base dos testes do motor da frota (0.41): projeto com Git de verdade, terminal de verdade e um agente de mentira
// que fala como o Claude Code e o Copilot (gancho HTTP) e como o Codex, o Cursor e o Antigravity (gancho por comando, passando
// pelo electron/frota-sinal.cjs).
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { execFileSync } = require('node:child_process');
const pty = require('@lydell/node-pty');
const { criarFrota } = require('../../electron/frota.cjs'), { encerrarTerminais, fecharTerminal } = require('../../electron/caminhos.cjs'), { teclado } = require('../../electron/digitado.cjs');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); }; const WIN = process.platform === 'win32';
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-frota-'));
// O Git do Windows troca o fim de linha (autocrlf). COMO_WINDOWS=1 liga a mesma regra aqui, para achar o defeito antes de chegar lá.
const TROCA = WIN || !!process.env.COMO_WINDOWS; if (TROCA && !WIN) { process.env.GIT_CONFIG_GLOBAL = path.join(T, 'como-windows.gitconfig'); fs.writeFileSync(process.env.GIT_CONFIG_GLOBAL, '[core]\n\tautocrlf = true\n'); }
const g = (dir, ...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', '-c', 'commit.gpgsign=false', '-c', 'safe.directory=*', ...a], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const FALSO = path.join(__dirname, 'agente-falso.cjs'), abertos = new Set();

let seq = 0;
function projetoNovo() {
  const root = path.join(T, `loja ${++seq}`); fs.mkdirSync(root);
  g(root, 'init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(root, 'package.json'), '{"scripts":{"test":"true"}}\n'); fs.writeFileSync(path.join(root, 'preco.txt'), 'um\ndois\ntres\n'); fs.writeFileSync(path.join(root, '.gitignore'), 'node_modules\n');
  // gancho do projeto que NÃO pode rodar nos commits da frota
  fs.writeFileSync(path.join(root, '.git/hooks/pre-commit'), `#!/bin/sh\ntouch "${T}/gancho-rodou"\n`, { mode: 0o755 });
  g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'inicio');
  return root;
}
/** `extra` = ambiente do agente e do Git · `opcoes` = o que vai direto para o motor. */
function motor(extra = {}, DATA = path.join(T, `dados ${++seq}`), opcoes = {}) {
  const m = { DATA, sim: true, perguntas: [], licencas: [], log: path.join(T, `log-${++seq}`), mudancas: 0, ambientes: [], terminais: {}, teclas: {}, naoMorre: false };
  fs.writeFileSync(m.log, '');
  m.f = criarFrota({
    DATA, win: WIN, achar: (a) => (m.sem === a ? null : process.execPath),
    env: () => ({ ...process.env, HOME: T, USERPROFILE: T, ...(WIN ? {} : { GIT_CONFIG_NOSYSTEM: '1' }), // no Windows vale o Git como ele se instala: é ele que troca o fim de linha (autocrlf)
      LOG_AGENTE: m.log, ...extra }),
    confirmar: async (p) => { m.perguntas.push(p); await dorme(0); return m.responde ? m.responde(p) : m.sim; }, licenciar: async (p) => { m.licencas.push(p); await dorme(0); return m.sim; }, aoMudar: (l) => { m.mudancas++; m.ultima = l; },
    abrir: (chave, o) => { m.ambientes.push(o.env); const p = m.terminais[chave.slice(6)] = pty.spawn(o.file, [FALSO, ...o.args], { cwd: o.cwd, env: o.env, cols: 100, rows: 30 }); abertos.add(p); p.onData(o.aoTexto); p.onExit((e) => { abertos.delete(p); o.aoSair(e.exitCode); }); const k = teclado((d) => p.write(d), o.teclas); m.teclas[chave.slice(6)] = k.pessoa; return { ...k, write: (d) => p.write(d), kill: () => { if (!m.naoMorre) fecharTerminal(p); } }; },
    folgaSala: 0, ...opcoes,
  });
  m.t = (id) => m.f.lista().find((x) => x.id === id);
  m.ate = async (id, fn, oque, ms = 9000) => { const fim = Date.now() + ms * (WIN ? 3 : 1); while (Date.now() < fim) { const t = m.t(id); if (t && fn(t)) return t; await dorme(40); } erros.push(`tempo esgotado: ${oque} → ${JSON.stringify(m.t(id))}`); return m.t(id); };
  m.linhas = () => fs.readFileSync(m.log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  // A lista vai para o disco até 0,4 s depois da mudança. Se o programa ficou parado nesse meio-tempo, quem lê pode chegar antes
  // de quem grava: aí vale a pasta com o número da tarefa, que existe desde o começo.
  const gravadas = () => { const f = path.join(DATA, 'frota.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []; };
  const naPasta = (id) => { const p = path.join(DATA, 'frota'); return fs.readdirSync(p).filter((s) => s !== 'config').map((s) => path.join(p, s, id)).find((x) => fs.existsSync(x)); };
  m.copia = (id) => gravadas().find((x) => x.id === id)?.copia ?? naPasta(id);
  return m;
}
const falha = async (p, re, m) => { try { await p; erros.push('devia recusar: ' + m); } catch (e) { ok(re.test(e.message), `${m}: ${e.message}`); } };
const parado = (t) => t.atividade === 'parado';
/** Roda as partes ao mesmo tempo (ou só a pedida na linha de comando) e diz o que falhou. */
async function rodar(PARTES) {
  const quais = process.argv[2] ? [process.argv[2]] : Object.keys(PARTES); process.exitCode = 1; // se algo nunca responder, o Node sai calado no meio: isso não é passar
  await Promise.all(quais.map((q) => PARTES[q]().catch((e) => erros.push(`${q}: ${e.stack}`))));
  await encerrarTerminais([...abertos].map((p) => ({ p, started: 0 }))); // como o app faz ao sair (electron/terminal.cjs)
  await dorme(300);
  // no Windows, um terminal que ainda está fechando segura a pasta em que estava: a sobra não é defeito do motor
  try { fs.rmSync(T, { recursive: true, force: true, maxRetries: WIN ? 6 : 3, retryDelay: 100 }); } catch (e) { if (!WIN) throw e; }
  console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
}
/** "Só a pessoa lê": no Windows quem cuida disso é a pasta dela, e estes números não dizem nada. */
const soDela = (f, modo = 0) => WIN || (modo ? (fs.statSync(f).mode & 0o777) === modo : (fs.statSync(f).mode & 0o077) === 0);
/** O texto de um arquivo, com o fim de linha do Linux: no Windows o Git grava \r\n sozinho, e isso não muda o conteúdo. */
const texto = (...p) => { const s = fs.readFileSync(path.join(...p), 'utf8'); return TROCA ? s.replace(/\r\n/g, '\n') : s; };
module.exports = { WIN, soDela, texto, fs, path, T, g, ok, erros, dorme, falha, parado, projetoNovo, motor, rodar };
