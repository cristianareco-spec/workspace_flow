// Um repositório "na internet" (nesta máquina), a cópia de quem trabalha nele (Bia) e o projeto que a pessoa (Ana) clonou.
// Base dos testes das novidades do repositório (0.46): novidades-motor e novidades-guarda.
const { texto, fs, path, T, g, ok, motor } = require('./motor-frota.cjs');
const { criarNovidades } = require('../../electron/novidades.cjs'), { createHash } = require('node:crypto');

const igual = (a, b, m) => { const [x, y] = [a, b].map((v) => JSON.stringify(v)); ok(x === y, `${m}\n  deu:    ${x}\n  queria: ${y}`); };
const poe = (dir, arqs) => { for (const [f, c] of Object.entries(arqs)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); if (c === null) fs.rmSync(path.join(dir, f)); else fs.writeFileSync(path.join(dir, f), c); } };
const ler = (...p) => { try { return texto(...p); } catch (e) { return e.code; } };
const versao = (dir, r = 'HEAD') => g(dir, 'rev-parse', r).trim();
const grava = (dir, arqs, m, quem = 'Bia') => { poe(dir, arqs); g(dir, 'add', '-A'); g(dir, '-c', `user.name=${quem}`, '-c', `user.email=${quem.toLowerCase()}@exemplo.test`, 'commit', '-qm', m); };
/** Tudo o que há numa pasta, com o conteúdo: serve para provar que nada mudou. */
const retrato = (dir) => { const l = []; const anda = (d) => { for (const x of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, x.name); if (x.isDirectory()) anda(p); else l.push(`${path.relative(dir, p)} ${createHash('sha1').update(x.isSymbolicLink() ? fs.readlinkSync(p) : fs.readFileSync(p)).digest('hex')} ${fs.lstatSync(p).mtimeMs}`); } }; anda(dir); return l.join('\n'); };
/** Só os arquivos do projeto, com o que está escrito neles. */
const pasta = (dir) => { const o = {}; const anda = (d) => { for (const x of fs.readdirSync(d, { withFileTypes: true })) { if (x.name === '.git' && d === dir) continue; const p = path.join(d, x.name); if (x.isDirectory()) anda(p); else o[path.relative(dir, p).replace(/\\/g, '/')] = x.isSymbolicLink() ? '(atalho)' : fs.readFileSync(p, 'latin1'); } }; anda(dir); return Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))); };
const url = (p) => `file://${p.replace(/\\/g, '/').replace(/^([A-Z]:)/i, '/$1')}`;
let n = 0;
function mundo({ clone = [], arqs = {}, ambiente = {}, opcoes = {} } = {}) {
  const casa = fs.mkdtempSync(path.join(T, `nov${++n}-`)), la = path.join(casa, 'la.git'), bia = path.join(casa, 'bia'), eu = path.join(casa, 'loja');
  g(casa, 'init', '-q', '--bare', '-b', 'main', la); g(la, 'config', 'uploadpack.allowFilter', 'true'); g(casa, 'clone', '-q', url(la), bia); g(bia, 'checkout', '-q', '-B', 'main');
  grava(bia, { 'app.txt': 'um\ndois\ntrês\nquatro\ncinco\n', 'outro.txt': 'outro\n', 'package.json': '{}\n', ...arqs }, 'Começo'); g(bia, 'push', '-q', '-u', 'origin', 'main');
  g(casa, 'clone', '-q', ...clone, url(la), eu); g(eu, 'config', 'user.name', 'Ana'); g(eu, 'config', 'user.email', 'ana@exemplo.test'); // o fim de linha fica como o Git deste computador faz
  const gitDela = path.join(casa, 'da-pessoa.gitconfig'); if (process.env.GIT_CONFIG_GLOBAL) fs.copyFileSync(process.env.GIT_CONFIG_GLOBAL, gitDela);
  const m = Object.assign(motor({ GIT_CONFIG_GLOBAL: gitDela, ...ambiente }), { gitDela }), DATA = path.join(casa, 'dados'), mudou = [], nov = criarNovidades({ DATA, nucleo: m.f.nucleo, protocolos: ['file'], folga: 0, aoMudar: (x) => mudou.push(x), segredo: (f) => /(^|\/)\.env$/.test(f), ...opcoes });
  const envia = (arqs2, t, ...mais) => { grava(bia, arqs2, t); g(bia, 'push', '-q', ...mais, 'origin', 'HEAD'); return versao(bia); };
  return {
    casa, la, bia, eu, m, DATA, mudou, nov, envia, fim: () => { nov.fechar(); m.f.fechar(); },
    /** Uma versão que as duas têm e que o repositório vai trocar por outra: quem chama envia a outra com '--force'. */
    vaiSumir: (arqs2 = { 'app.txt': 'a\n' }, t = 'Vai sumir') => { envia(arqs2, t); g(eu, 'pull', '-q'); g(bia, 'reset', '-q', '--hard', 'HEAD~1'); },
  };
}
const deu = async (p) => { try { await p; return ''; } catch (e) { return e.message; } };
module.exports = { igual, poe, ler, versao, grava, retrato, pasta, url, mundo, deu, criarNovidades };
