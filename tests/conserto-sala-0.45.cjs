// A sala de conferência (0.45), sozinha: Git, bibliotecas e programas de verdade, sem agente. Cada parte mexe na sala como um
// teste de projeto mexeria, e confere que ela se refaz, não vaza e não deixa nada aberto.
// Uso: node tests/conserto-sala-0.45.cjs [parte]
const { execFile, execFileSync } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { criarSalas, Cancelada } = require('../electron/conserto-sala.cjs'), { acharPrograma } = require('../electron/caminhos.cjs');
const WIN = process.platform === 'win32', T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-sala-'))), dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const erros = []; let n = 0, seq = 0; const ok = (c, m) => { n++; if (!c) erros.push(m); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: veio ${JSON.stringify(a)?.slice(0, 400)}, era ${JSON.stringify(b)?.slice(0, 400)}`);
const g = (dir, ...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', '-c', 'commit.gpgsign=false', '-c', 'safe.directory=*', '-c', 'core.autocrlf=false', ...a], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const git = (base, args, { aceita = [0], entrada } = {}) => new Promise((res, rej) => { const c = execFile('git', ['-c', 'safe.directory=*', '-c', 'core.autocrlf=false', '-c', 'core.longpaths=true', ...args], { cwd: base, encoding: 'utf8', maxBuffer: 64 << 20 }, (e, out, err) => { const cod = e ? e.code : 0; if (aceita.includes(cod)) res({ out }); else rej(new Error(String(err || e?.message))); }); if (entrada) c.stdin.end(entrada); });
const lerElo = (d) => { try { const f = path.join(d, '.git'); return fs.lstatSync(f).isFile() ? fs.readFileSync(f, 'utf8') : ''; } catch { return ''; } }, real = (p) => { try { return fs.realpathSync.native(p); } catch { return p; } };
const por = (dir, arqs) => { for (const [f, s] of Object.entries(arqs)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), typeof s === 'string' ? s : JSON.stringify(s)); } };
const le = (...p) => { try { return fs.readFileSync(path.join(...p), 'utf8'); } catch { return null; } }, atalho = (alvo, em) => { fs.mkdirSync(path.dirname(em), { recursive: true }); fs.symlinkSync(WIN ? path.resolve(path.dirname(em), alvo) : alvo, em, 'junction'); };
/** Um projeto com histórico, a cópia de um agente e as salas. `foto` = a árvore e o commit do que está na cópia. */
function montar(arqs = {}) {
  const root = path.join(T, `loja ${++seq}`), copia = path.join(T, `copia ${seq}`); fs.mkdirSync(root); g(root, 'init', '-q', '-b', 'main');
  por(root, { 'package.json': { name: 'loja', dependencies: { lib: '1' } }, '.gitignore': 'node_modules\n.env\nsaida*\n', 'a.js': '1', ...arqs }); g(root, 'add', '-A'); g(root, 'commit', '-q', '-m', 'um'); g(root, 'worktree', 'add', '-q', '--detach', copia);
  const PASTA = path.join(T, `conferir ${seq}`), salas = criarSalas({ PASTA, git, naVez: (_r, fn) => fn(), real, lerElo, achar: (x) => (x === 'node' ? process.execPath : acharPrograma(x)), env: () => ({ ...process.env }) });
  const foto = (dir = copia) => { g(dir, 'add', '-A'); const arvore = g(dir, 'write-tree'), commit = g(dir, 'commit-tree', arvore, '-p', 'HEAD', '-m', 'foto'); return { arvore, commit }; };
  const cheia = async (x = {}) => { const f = foto(), s = await salas.abrir(root, f.commit); await salas.encher(s, f.arvore, f.commit, x); return s; };
  const empresta = (s, x = {}, andou) => salas.emprestar(s, { copia, prefixo: '', base: g(root, 'rev-parse', 'HEAD') }, x, andou);
  return { root, copia, PASTA, salas, foto, cheia, empresta };
}
const recusa = async (p, teste, m) => { try { await p; ok(false, `${m}: devia parar`); } catch (e) { ok(teste(e), `${m}: ${e?.message}`); } };
const vive = (pid) => { try { process.kill(pid, 0); return !(process.platform === 'linux' && /^\d+ \(.*\) Z/.test(fs.readFileSync(`/proc/${pid}/stat`, 'utf8'))); } catch { return false; } };

const PARTES = {
  /** Os testes do projeto rodam dentro da sala e podem trocar a ligação dela com o Git. O Git nunca lê a configuração do outro lado. */
  async ligacao() {
    const m = montar(), s = await m.cheia(), certo = lerElo(s.dir), mau = path.join(T, 'mau'), prova = path.join(T, 'rodou-pelo-git'); ok(/worktrees/.test(certo), 'a sala é uma cópia solta do projeto');
    // o outro lado tem os mesmos objetos, e por isso o Git aceitaria trabalhar nele: só a configuração dele é má
    g(T, 'clone', '-q', '--shared', m.root, mau); const gancho = path.join(T, 'gancho.sh'); fs.writeFileSync(gancho, `#!/bin/sh\necho x > "${prova.replace(/\\/g, '/')}"\n`, { mode: 0o755 }); g(mau, 'config', 'core.fsmonitor', gancho.replace(/\\/g, '/').replace(/ /g, '\\ '));
    por(m.copia, { 'b.js': '2' }); const f = m.foto(), y = path.join(mau, '.git').replace(/\\/g, '/'); fs.writeFileSync(path.join(mau, '.git', 'objects', 'info', 'alternates'), `${path.join(m.root, '.git', 'objects').replace(/\\/g, '/')}\n`);
    fs.rmSync(path.join(s.dir, '.git')); fs.writeFileSync(path.join(s.dir, '.git'), `gitdir: ${y}\n`); await m.salas.encher(s, f.arvore, f.commit, {});
    ok(!/mau/.test(lerElo(s.dir)) && lerElo(s.dir) === s.ficha.elo, `trocada no meio da conferência, a sala é refeita: ${lerElo(s.dir)}`); ok(!fs.existsSync(prova), 'e o Git não rodou nada do outro lado'); igual(le(s.dir, 'b.js'), '2', 'com o trabalho certo dentro');
    // apagada de vez, ou trocada por uma pasta: também
    fs.rmSync(path.join(s.dir, '.git')); fs.mkdirSync(path.join(s.dir, '.git')); await m.salas.encher(s, f.arvore, f.commit, {}); ok(lerElo(s.dir) === s.ficha.elo && le(s.dir, 'b.js') === '2', 'com uma pasta no lugar da ligação, também');
    await m.salas.apagar(m.root); ok(!fs.existsSync(s.dir) && !m.salas.todas().length && g(m.root, 'worktree', 'list').split('\n').length === 2, 'apagada, o Git só lembra do projeto e da cópia do agente');
  },
  /** As bibliotecas: copiadas uma vez, trocadas quando mudam, e nunca por cima do que o projeto guarda. */
  async bibliotecas() {
    const m = montar({ 'pacotes/conta/index.js': 'projeto' }), nm = (d, ...p) => path.join(d, 'node_modules', ...p); fs.mkdirSync(path.join(T, 'fora'), { recursive: true }); fs.writeFileSync(path.join(T, 'fora', 'x.txt'), 'de fora');
    por(m.root, { 'node_modules/lib/i.js': 'um', 'node_modules/.cache/peso': 'x', 'node_modules/.vite/peso': 'x', 'node_modules/lib/.cache/fica': 'x', 'node_modules/.package-lock.json': '{}' }); atalho('../pacotes/conta', nm(m.root, 'conta')); atalho(path.join(T, 'fora'), nm(m.root, 'fora')); por(m.copia, { 'pacotes/conta/index.js': 'agente' });
    let s = await m.cheia(), r = await m.empresta(s); igual([le(nm(s.dir, 'lib/i.js')), fs.existsSync(nm(s.dir, '.cache')), fs.existsSync(nm(s.dir, '.vite')), le(nm(s.dir, 'lib/.cache/fica')), r.falta], ['um', false, false, 'x', false], 'copiadas, sem as sobras de ferramenta que ficam na raiz delas');
    igual([le(nm(s.dir, 'conta/index.js')), le(nm(s.dir, 'fora/x.txt'))], ['agente', 'de fora'], 'o atalho para um pacote do projeto leva ao trabalho do agente; o de fora continua levando para fora');
    // a segunda conferência usa a mesma cópia, também depois de limpar a sala
    por(s.dir, { 'node_modules/lib/marca': 'da sala', 'sobra.js': 'x' }); s = await m.cheia(); igual([le(nm(s.dir, 'lib/marca')), fs.existsSync(path.join(s.dir, 'sobra.js'))], ['da sala', false], 'limpar a sala tira o que sobrou, e não as bibliotecas'); const antes = r.digital; r = await m.empresta(s); igual([le(nm(s.dir, 'lib/marca')), r.digital === antes], ['da sala', true], 'sem mudança, não copia de novo');
    por(m.root, { 'node_modules/lib/i.js': 'dois', 'node_modules/.package-lock.json': '{"v":2}' }); r = await m.empresta(s); igual([le(nm(s.dir, 'lib/i.js')), le(nm(s.dir, 'lib/marca')), r.digital === antes], ['dois', null, false], 'instalou outra versão: copia de novo, do zero'); igual([le(nm(m.root, 'lib/i.js')), le(m.root, 'pacotes/conta/index.js')], ['dois', 'projeto'], 'e o projeto não muda');
    // o projeto tirou as bibliotecas: elas saem da sala também, e falta instalar
    fs.rmSync(nm(m.root), { recursive: true }); r = await m.empresta(s); igual([fs.existsSync(nm(s.dir)), r.falta], [false, true], 'sem bibliotecas no projeto: a sala também fica sem, e falta instalar');
    // quem guarda as bibliotecas no histórico: vale a versão do trabalho, e não a pasta do projeto
    const h = montar({ '.gitignore': 'saida*\n', 'node_modules/lib/i.js': 'historico' }); por(h.copia, { 'node_modules/lib/i.js': 'do agente' }); s = await h.cheia(); await h.empresta(s); igual(le(nm(s.dir, 'lib/i.js')), 'do agente', 'bibliotecas no histórico: vale o que o agente fez'); await h.salas.encher(s, g(h.root, 'rev-parse', 'HEAD^{tree}'), g(h.root, 'rev-parse', 'HEAD'), {}); await h.empresta(s); igual(le(nm(s.dir, 'lib/i.js')), 'historico', 'e, na versão de onde ele saiu, as de lá');
    // vários pacotes: quem instala na raiz instala para todos, e não se mistura com o que o projeto tinha
    const v = montar({ 'package.json': { name: 'x', workspaces: ['pacotes/*'], dependencies: { lib: '1' } }, 'pacotes/a/package.json': { name: 'a', dependencies: { lib: '1' } } }); por(v.root, { 'node_modules/lib/i.js': 'raiz do projeto', 'pacotes/a/node_modules/lib/i.js': 'pacote do projeto' }); s = await v.cheia(); await v.empresta(s); igual([le(nm(s.dir, 'lib/i.js')), le(s.dir, 'pacotes/a/node_modules/lib/i.js')], ['raiz do projeto', 'pacote do projeto'], 'ele não instalou: valem as do projeto');
    por(v.copia, { 'node_modules/lib/i.js': 'raiz do agente' }); await v.empresta(s); igual([le(nm(s.dir, 'lib/i.js')), le(s.dir, 'pacotes/a/node_modules/lib/i.js')], ['raiz do agente', null], 'ele instalou na raiz: valem só as dele');
  },
  /** A mesma pasta com dois nomes: o curto do Windows ("RUNNER~1"), ou uma pasta de cima que é um atalho. O instalador grava um, e o projeto abre pelo outro. */
  async doisNomes() {
    const m = montar({ 'pacotes/conta/index.js': 'projeto' }), nm = (d, ...p) => path.join(d, 'node_modules', ...p), apelido = path.join(T, `apelido ${seq}`), outro = path.join(apelido, path.basename(m.root)); fs.symlinkSync(T, apelido, 'junction');
    por(m.root, { 'node_modules/.pnpm/lib@1/node_modules/lib/i.js': 'um', 'node_modules/.package-lock.json': '{}' }); atalho(path.join(outro, 'pacotes/conta'), nm(m.root, 'conta')); atalho(path.join(outro, 'node_modules/.pnpm/lib@1/node_modules/lib'), nm(m.root, 'lib')); atalho(path.join(outro, 'nao-existe'), nm(m.root, 'solto')); por(m.copia, { 'pacotes/conta/index.js': 'agente' });
    const s = await m.cheia(); await m.empresta(s); igual(le(nm(s.dir, 'conta/index.js')), 'agente', 'o pacote do projeto é o do agente, com qualquer nome'); igual(le(nm(s.dir, 'lib/i.js')), 'um', 'a biblioteca abre'); ok(real(nm(s.dir, 'lib')).startsWith(real(s.dir)), `e é a da sala, e não a do projeto: ${real(nm(s.dir, 'lib'))}`); ok(!fs.existsSync(nm(s.dir, 'solto')), 'o atalho que não leva a lugar nenhum não atrapalha');
  },
  /** Copiar pode parar no meio: a pessoa seguiu em frente, ou o disco está cheio. Não fica meia biblioteca valendo. */
  async noMeio() {
    const m = montar(), muitos = Object.fromEntries(Array.from({ length: 1300 }, (_, i) => [`node_modules/lib/f${i}.js`, 'x'])); por(m.root, muitos); let s = await m.cheia(); const x = {}, vistos = [];
    await recusa(m.empresta(s, x, (q) => { vistos.push(q); x.cancelado = true; }), (e) => e instanceof Cancelada, 'cancelada no meio da cópia'); ok(vistos.length === 1 && vistos[0] === 400, `parou logo: ${vistos}`); ok(!fs.existsSync(path.join(s.dir, 'node_modules')) && !Object.keys(s.ficha.libs).length, 'não sobra meia biblioteca');
    const velho = fs.promises.statfs; fs.promises.statfs = async () => ({ bavail: 100, bsize: 4096 }); await recusa(m.empresta(s), (e) => e.code === 'ENOSPC', 'com o disco quase cheio, para antes de encher'); fs.promises.statfs = velho; ok(!fs.existsSync(path.join(s.dir, 'node_modules')), 'e devolve o lugar');
    s = await m.cheia(); await m.empresta(s); ok(fs.readdirSync(path.join(s.dir, 'node_modules/lib')).length === 1300, 'na vez seguinte copia tudo');
  },
  /** Rodar: o ambiente limpo, a saída com tamanho certo, o prazo, e ninguém aberto no fim. */
  async rodar() {
    const filho = path.join(T, 'pid-filho'), neto = "const { spawn } = require('node:child_process'); const f = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: ['ignore', 'inherit', 'inherit'] }); require('node:fs').writeFileSync(process.env.PID_FILHO, String(f.pid));";
    const m = montar({ 'env.js': "console.log(JSON.stringify([process.env.TRAMA_PORTA, process.env.ELECTRON_RUN_AS_NODE, process.env.GIT_DIR, process.env.CI, process.env.CHAVE_DELA, process.env.NO_COLOR, process.cwd()].map((x) => x ?? null)));", 'muito.js': "process.stdout.write('COMECO' + 'a'.repeat(6e6) + 'FIM', () => process.exit(3));", 'filho.js': `${neto} f.unref(); setTimeout(() => process.exit(0), 100);`, 'para.js': `${neto} setInterval(() => {}, 1000);`, 'dentro/onde.js': 'console.log(process.cwd());' });
    Object.assign(process.env, { TRAMA_PORTA: '1', ELECTRON_RUN_AS_NODE: '1', GIT_DIR: '/nada', CI: '1', CHAVE_DELA: 'fica', PID_FILHO: filho }); const s = await (async () => { delete process.env.GIT_DIR; const r = await m.cheia(); process.env.GIT_DIR = '/nada'; return r; })(), roda = (cmd, mais = {}) => m.salas.rodar(s, cmd, { prazo: 20_000, x: {}, ...mais });
    const le1 = async (o) => JSON.parse((await roda('node env.js', o)).saida); igual((await le1({ teste: true })).slice(0, 6), [null, null, null, 'true', 'fica', '1'], 'num teste: sem as variáveis do trama, com CI ligado'); igual((await le1({})).slice(0, 6), [null, null, null, null, 'fica', '1'], 'no resto, sem CI: montar o projeto não vira montagem de publicação'); delete process.env.GIT_DIR;
    igual(real((await le1({}))[6]), real(s.dir), 'roda na sala'); igual(real((await roda('node onde.js', { prefixo: 'dentro' })).saida.trim()), real(path.join(s.dir, 'dentro')), 'ou na parte dela em que o projeto está');
    const r = await roda('node muito.js'); ok(r.codigo === 3 && r.saida.length < 2.3e6 && r.saida.startsWith('COMECO') && r.saida.endsWith('FIM'), `saída enorme: guarda o começo e o fim (${r.saida.length}, código ${r.codigo})`);
    // o comando terminou, e um programa que ele abriu segura a saída
    let t0 = Date.now(), f = await roda('node filho.js'), pid = Number(le(filho)); ok(f.codigo === 0 && !f.demorou && Date.now() - t0 < (WIN ? 15_000 : 6000), `não espera quem ficou para trás: ${Date.now() - t0} ms, ${JSON.stringify({ ...f, saida: '' })}`); if (!WIN) { await dorme(200); ok(!vive(pid), 'e fecha quem ficou'); } else if (vive(pid)) process.kill(pid);
    fs.rmSync(filho); t0 = Date.now(); f = await roda('node para.js', { prazo: 1200 }); ok(f.demorou && Date.now() - t0 < 9000, `passou do prazo: ${JSON.stringify({ ...f, saida: '' })}`); await dorme(1800); ok(!vive(Number(le(filho))), 'com o prazo, fecha ele e o que ele abriu');
    // a pessoa seguiu em frente
    const x = {}; fs.rmSync(filho); const p = roda('node para.js', { x }); while (!le(filho)) await dorme(50); x.cancelado = true; x.parar(); await recusa(p, (e) => e instanceof Cancelada, 'cancelada: não vira resultado'); await dorme(1800); ok(!vive(Number(le(filho))), 'e nada fica rodando');
    f = await roda('programa-que-nao-existe --x'); ok(f.codigo === 127 && /programa-que-nao-existe/.test(f.saida), `sem o programa: ${JSON.stringify(f)}`);
  },
};
(async () => {
  const quais = process.argv[2] ? [process.argv[2]] : Object.keys(PARTES); for (const q of quais) { const t0 = Date.now(); try { await PARTES[q](); } catch (e) { erros.push(`${q}: ${e.stack}`); } console.log(`${q}: ${Date.now() - t0} ms`); }
  try { fs.rmSync(T, { recursive: true, force: true, maxRetries: WIN ? 6 : 3, retryDelay: 100 }); } catch (e) { if (!WIN) throw e; }
  console.log(JSON.stringify({ erros }, null, 1)); console.log(erros.length ? `conserto-sala: ${erros.length} de ${n} falharam` : `conserto-sala: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
})();
