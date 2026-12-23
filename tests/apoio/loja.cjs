/**
 * A loja de exemplo (0.43): um projeto pequeno e de verdade, com o que cada agente de exemplo mudou nele. O leitor do modo
 * dev lê esta pasta como leria a de qualquer pessoa; o que ele acha é o "Por dentro" da versão web (sempre marcado como
 * exemplo) e o projeto usado nos testes do app.
 *   node tests/apoio/loja.cjs           confere se o exemplo guardado está em dia
 *   node tests/apoio/loja.cjs --grava   lê de novo e guarda
 */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { ler } = require('../../electron/sistema/leitor.cjs');

const AQUI = path.join(__dirname, 'loja'), GUARDADO = path.join(__dirname, '../../src/data/porDentroExemplo.json');
/** As tarefas de src/data/frota.ts que têm cópia aberta. */
const TAREFAS = ['ex1', 'ex2', 'ex3', 'ex4'];
const git = (dir, ...a) => execFileSync('git', ['-c', 'user.name=loja', '-c', 'user.email=loja@exemplo', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...a], { cwd: dir, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_DATE: '2026-12-22T12:00:00Z', GIT_COMMITTER_DATE: '2026-12-22T12:00:00Z' } }).trim();

/** Põe a loja numa pasta, com git. `tarefa`: com o que aquele agente mudou, sem guardar. `dentro`: numa pasta de dentro do repositório. */
function montarLoja(pasta, { tarefa, dentro = '' } = {}) {
  const base = path.join(pasta, dentro);
  fs.mkdirSync(base, { recursive: true }); fs.cpSync(path.join(AQUI, 'base'), base, { recursive: true });
  git(pasta, 'init', '-q', '-b', 'main'); git(pasta, 'add', '-A'); git(pasta, 'commit', '-q', '-m', 'A loja');
  if (tarefa) fs.cpSync(path.join(AQUI, tarefa), base, { recursive: true });
  return base;
}

/** O que o leitor acha no projeto e em cada cópia. Sem horas: o exemplo não muda a cada vez que é lido. */
async function lerLoja() {
  const topo = fs.mkdtempSync(path.join(os.tmpdir(), 'loja-')), out = {};
  try {
    for (const t of ['projeto', ...TAREFAS]) {
      const dir = path.join(topo, t), base = montarLoja(dir, t === 'projeto' ? {} : { tarefa: t });
      const l = await ler(base, t === 'projeto' ? {} : { antes: 'HEAD' });
      out[t] = { sistema: l.sistema, arquivos: l.arquivos, cortado: l.cortado, git: l.git && { ramo: l.git.ramo, base: null, commits: [] }, mudou: l.mudou && { ...l.mudou, desde: 'origem' } };
    }
  } finally { fs.rmSync(topo, { recursive: true, force: true }); }
  return out;
}
const escrito = (o) => JSON.stringify(o) + '\n';
/** O exemplo que está guardado. No Windows, o Git pode ter trocado o fim das linhas dele. */
const guardado = () => (fs.existsSync(GUARDADO) ? fs.readFileSync(GUARDADO, 'utf8').replace(/\r\n/g, '\n') : '');
module.exports = { montarLoja, lerLoja, escrito, guardado, TAREFAS };

if (require.main === module) lerLoja().then((o) => {
  const s = escrito(o), tem = guardado();
  if (process.argv.includes('--grava')) { fs.writeFileSync(GUARDADO, s); console.log(`guardado: ${Math.round(s.length / 1024)} kB`); }
  else if (s === tem) console.log('o exemplo está em dia'); else { console.log('o exemplo mudou: rode com --grava'); process.exit(1); }
});
