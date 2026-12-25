/**
 * A sala de conferência (0.45): onde o trama roda os testes do projeto com o trabalho de um agente.
 *
 * Uma pasta por projeto, em DATA/conferir. É uma cópia solta do Git, com as bibliotecas copiadas: o que os comandos
 * escrevem fica nela, e não no projeto nem na cópia do agente. Cada conferência começa limpa. O que o Git ignora (o
 * .env, os dados da pessoa) nunca vai para lá.
 *
 * Ela separa os trabalhos, mas não é um cofre: os comandos rodam com a conta da pessoa neste computador. Por isso eles
 * só rodam com a licença dela (electron/conserto.cjs).
 */
const fs = require('node:fs');
const fsp = fs.promises;
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, execFile } = require('node:child_process');
const { lancar, chavePath } = require('./caminhos.cjs');
const A = require('./frota-arquivo.cjs');

const VIAS = 32, MAX_PASTAS = 60, FOLGA = 1.5 * 1024 ** 3, MAX_SAIDA = 2 * 1024 * 1024;
/** Sobras de ferramenta dentro das bibliotecas: pesam, e cada uma se refaz. */
const SOBRA = /^(?:\.cache|\.vite|\.vite-temp|\.tmp)$/;
/** O que cada instalador grava quando muda as bibliotecas. */
const MARCAS = ['.package-lock.json', '.yarn-integrity', '.yarn-state.yml', '.modules.yaml', 'composer/installed.json'];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ehPasta = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } }, ehArquivo = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const dentro = (p, base) => { const r = path.relative(base, p); return !r.startsWith('..') && !path.isAbsolute(r) ? r : null; };
/** A pessoa seguiu em frente: quem está no meio para aqui, sem virar erro na tela. */
class Cancelada extends Error {}
const segue = (x) => { if (x?.cancelado) throw new Cancelada('cancelada'); };

function criarSalas({ PASTA, git, naVez, real, lerElo, win = process.platform === 'win32', env = () => process.env, achar }) {
  const casaDe = (root) => path.join(PASTA, crypto.createHash('sha256').update(win ? root.toLowerCase() : root).digest('hex').slice(0, 8));
  const fichaDe = (dir) => `${dir}.json`;
  const lerFicha = (dir) => { try { const f = JSON.parse(fs.readFileSync(fichaDe(dir), 'utf8')); return f && typeof f.root === 'string' && typeof f.elo === 'string' ? { libs: {}, bases: [], ...f } : null; } catch { return null; } };
  const gravar = (s) => A.gravar(fichaDe(s.dir), s.ficha);
  /** Apaga sem o Git: no Windows ele entra num atalho de pasta e apaga o que está do outro lado. */
  async function tirar(p) {
    for (let i = 0; ; i++) try { await fsp.rm(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 }); return; } catch (e) {
      if (i === 5) throw new Error(`Um programa ainda usa a pasta da conferência. Feche o que você abriu nela e tente de novo. (${e.code ?? 'sem motivo'})`);
      await espera(500);
    }
  }
  async function apagar(root) {
    const dir = casaDe(root); if (!fs.existsSync(dir) && !fs.existsSync(fichaDe(dir))) return;
    await tirar(dir);
    await naVez(root, () => git(root, ['worktree', 'remove', '--force', '--force', dir]).catch(() => {}));
    for (const f of ['', '.antes', '.novo']) fs.rmSync(fichaDe(dir) + f, { force: true });
  }
  /** Os projetos que têm sala, para arrumar as que ficaram sem uso. */
  const todas = () => { try { return fs.readdirSync(PASTA).filter((x) => /^[a-f0-9]{8}\.json$/.test(x)).map((x) => lerFicha(path.join(PASTA, x.slice(0, -5)))?.root).filter(Boolean); } catch { return []; } };

  async function criar(root, commit) {
    const dir = casaDe(root); await apagar(root); fs.mkdirSync(PASTA, { recursive: true });
    await naVez(root, () => git(root, ['worktree', 'add', '--detach', '--no-checkout', dir, commit]));
    const s = { dir, root, ficha: { root, elo: lerElo(dir), libs: {}, bases: [] } }; gravar(s); return s;
  }
  /**
   * A sala deste projeto. O arquivo .git dela diz a que projeto ela pertence: os testes rodam ali e podem tê-lo trocado,
   * e o Git leria a configuração de outro lugar. Trocado, a sala é refeita.
   */
  async function abrir(root, commit) {
    const dir = casaDe(root), ficha = lerFicha(dir);
    return ficha && ficha.root === root && ficha.elo && lerElo(dir) === ficha.elo ? { dir, root, ficha } : criar(root, commit);
  }
  /** Põe uma versão na sala, igual ao Git: o que a conferência anterior criou, mudou ou apagou não fica. */
  async function encher(s, arvore, commit, x) {
    const por = async () => {
      if (lerElo(s.dir) !== s.ficha.elo) throw new Error('ligação trocada');
      await git(s.dir, ['read-tree', '--reset', '-u', arvore]); segue(x);
      await git(s.dir, ['update-ref', '--no-deref', 'HEAD', commit]);
      const doCargo = !!(await git(s.dir, ['ls-files', '-z', '--', ':(top)Cargo.toml', ':(glob)**/Cargo.toml'])).out;
      for (const f of (await git(s.dir, ['ls-files', '--others', '--directory', '-z'])).out.split('\0').filter(Boolean)) {
        const nome = f.replace(/\/$/, ''); if (s.ficha.libs[nome] || (doCargo && /(?:^|\/)target$/.test(nome))) continue; // o "target" do Rust guarda a montagem: refazer levaria minutos
        await tirar(path.join(s.dir, nome)); segue(x);
      }
    };
    try { await por(); } catch (e) { if (e instanceof Cancelada) throw e; Object.assign(s, await criar(s.root, commit)); await por(); }
    // a pasta de cima saiu com as bibliotecas dentro
    for (const k of Object.keys(s.ficha.libs)) if (!ehPasta(path.join(s.dir, k))) delete s.ficha.libs[k];
    gravar(s);
  }

  /* ---------- bibliotecas ---------- */
  const marcaDe = (p) => [p, ...MARCAS.map((m) => { try { const st = fs.statSync(path.join(p, m)); return `${st.mtimeMs}:${st.size}`; } catch { return ''; } })].join('|');
  /**
   * De onde vêm as bibliotecas de cada parte do projeto: da cópia do agente, se ele instalou nela; senão, do projeto. Num
   * projeto com vários pacotes, quem instala na raiz instala para todos: não se mistura a de um com a do outro.
   */
  function fontesDe(pastas, copia, root) {
    const l = [], dele = [];
    for (const { d, lib, reune } of pastas) {
      const [a, b] = [copia, root].map((x) => path.join(x, d, lib));
      if (ehPasta(a)) { l.push({ d, lib, de: a, fonte: copia }); if (reune) dele.push(d); } else if (!dele.some((x) => !x || d.startsWith(`${x}/`)) && ehPasta(b)) l.push({ d, lib, de: b, fonte: root });
    }
    return l;
  }
  async function pastasDe(s) {
    const todos = (await git(s.dir, ['ls-files', '-z', '--', ':(glob)**/package.json', ':(glob)**/composer.json', ':(glob)**/pnpm-workspace.yaml'])).out.split('\0').filter((f) => f && !/(?:^|\/)(?:node_modules|vendor)\//.test(f));
    const de = (f) => path.posix.dirname(f).replace(/^\.$/, ''), ler = (f) => { try { return JSON.parse(fs.readFileSync(path.join(s.dir, f), 'utf8')); } catch { return {}; } };
    return todos.filter((f) => !f.endsWith('.yaml')).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b)).slice(0, MAX_PASTAS)
      .map((f) => ({ d: de(f), lib: f.endsWith('composer.json') ? 'vendor' : 'node_modules', reune: f.endsWith('package.json') && (!!ler(f)?.workspaces || todos.includes(path.posix.join(de(f), 'pnpm-workspace.yaml'))) }));
  }
  /** Copia uma pasta de bibliotecas. Um atalho para dentro do projeto passa a apontar para o mesmo lugar da sala. */
  async function copiar(de, para, { fonte, s, x, andou }) {
    const pilha = [[de, para]]; let n = 0, ativos = 0, erro = null;
    const atalho = async (p, q) => {
      const alvo = (await fsp.readlink(p)).replace(/^\\\\\?\\/, ''), certo = path.resolve(path.dirname(p), alvo);
      const r = dentro(certo, fonte) ?? dentro(real(certo), fonte); // a mesma pasta pode ter dois nomes: o curto do Windows ("ANAMAR~1"), ou o de uma pasta de cima que é um atalho
      const novo = r !== null && (/(?:^|[\\/])node_modules(?:[\\/]|$)/.test(r) || fs.existsSync(path.join(s.dir, r))) ? path.join(s.dir, r) : certo;
      if (!win) return fsp.symlink(novo === certo ? certo : path.relative(path.dirname(q), novo), q);
      return ehPasta(certo) ? fsp.symlink(novo, q, 'junction') : fsp.copyFile(certo, q).catch(() => {});
    };
    const um = async ([a, b, arquivo]) => {
      segue(x);
      if (arquivo) {
        await fsp.copyFile(a, b, fs.constants.COPYFILE_FICLONE);
        if (++n % 400 === 0) { andou(n); const d = await fsp.statfs(PASTA).catch(() => null); if (d && d.bavail * d.bsize < FOLGA) throw Object.assign(new Error('disco cheio'), { code: 'ENOSPC' }); }
        return;
      }
      await fsp.mkdir(b, { recursive: true });
      for (const i of await fsp.readdir(a, { withFileTypes: true })) {
        if (a === de && SOBRA.test(i.name)) continue;
        const p = path.join(a, i.name), q = path.join(b, i.name);
        if (i.isSymbolicLink()) await atalho(p, q); else if (i.isDirectory()) pilha.push([p, q]); else if (i.isFile()) pilha.push([p, q, true]);
      }
    };
    await new Promise((res, rej) => {
      const roda = () => {
        if (erro) { if (!ativos) rej(erro); return; } // espera quem já saiu: a pasta vai ser apagada
        if (!pilha.length && !ativos) { res(); return; }
        while (pilha.length && ativos < VIAS) { ativos++; um(pilha.pop()).catch((e) => { erro ??= e; }).finally(() => { ativos--; roda(); }); }
      };
      roda();
    });
    return n;
  }
  /**
   * As bibliotecas que o projeto já tem instaladas vão para a sala. São copiadas, e não ligadas: por um atalho, um pacote de
   * dentro do projeto seria testado na versão antiga, e uma ferramenta que grava nelas mudaria o projeto. Só copia de novo
   * quando elas mudam. Devolve { digital, falta }: falta = o projeto já pedia bibliotecas na versão `base`, e nenhuma está
   * instalada. A que só o trabalho do agente pede não conta: quem instala é ele.
   */
  async function emprestar(s, { copia, prefixo = '', base }, x, andou = () => {}) {
    const pastas = await pastasDe(s), fontes = fontesDe(pastas, copia, s.root), quais = new Map(fontes.map((f) => [path.posix.join(f.d, f.lib), f]));
    for (const k of Object.keys(s.ficha.libs)) if (!quais.has(k)) { delete s.ficha.libs[k]; gravar(s); await tirar(path.join(s.dir, k)); }
    let ja = 0;
    for (const [k, f] of quais) {
      const marca = marcaDe(f.de), para = path.join(s.dir, k);
      if (s.ficha.libs[k] === marca) continue;
      if (!s.ficha.libs[k] && (await git(s.dir, ['ls-files', '-z', '--', `:(top,literal)${k}`])).out) continue; // este projeto guarda as bibliotecas no histórico
      delete s.ficha.libs[k]; gravar(s); await tirar(para); segue(x);
      const de = real(f.de), fonte = real(f.fonte);
      try { ja += await copiar(de, para, { fonte, s, x, andou: (n) => andou(ja + n) }); } catch (e) { await tirar(para).catch(() => {}); throw e; }
      s.ficha.libs[k] = marca; gravar(s);
    }
    const daqui = pastas.filter((p) => p.lib === 'node_modules' && (!p.d || `${prefixo}`.startsWith(`${p.d}/`)));
    let falta = false;
    if (!daqui.some((p) => ehPasta(path.join(s.dir, p.d, 'node_modules')))) for (const p of daqui) {
      const o = (await git(s.dir, ['cat-file', 'blob', `${base}:${path.posix.join(p.d, 'package.json')}`], { aceita: [0, 128] })).out;
      try { const j = JSON.parse(o); falta ||= ['dependencies', 'devDependencies'].some((c) => Object.keys(j[c] ?? {}).length); } catch { /* o arquivo não existia */ }
    }
    return { digital: Object.entries(s.ficha.libs).sort().map((l) => l.join('=')).join('\n'), falta };
  }

  /* ---------- rodar ---------- */
  /** Fecha o comando e o que ele abriu. */
  const matar = (p, ja = false) => {
    if (win) { if (p.exitCode === null) execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }, () => {}); return; }
    const sinal = (n) => { try { process.kill(-p.pid, n); } catch { /* já fechou */ } };
    if (ja) { sinal('SIGKILL'); return; } // o trama está fechando: não há tempo para pedir com calma
    sinal('SIGTERM'); setTimeout(() => sinal('SIGKILL'), 1500).unref?.();
  };
  const venvDe = (...bases) => bases.flatMap((b) => ['.venv', 'venv', 'env'].map((v) => path.join(b, v))).find((v) => ehArquivo(path.join(v, 'pyvenv.cfg')));
  function ambiente(s, prefixo, teste) {
    const dir = path.join(s.dir, prefixo), venv = venvDe(path.join(s.root, prefixo), s.root), e = { ...env() }, k = chavePath(e);
    for (const x of Object.keys(e)) if (/^(?:ELECTRON_.+|TRAMA_.+|GIT_(?:DIR|WORK_TREE|INDEX_FILE)|FORCE_COLOR|CI|CLAUDECODE|NODE_TEST_CONTEXT)$/i.test(x)) delete e[x];
    const casas = [...new Set([dir, s.dir])].flatMap((d) => [path.join(d, 'node_modules', '.bin'), path.join(d, 'vendor', 'bin')]), bins = [...(venv ? [path.join(venv, win ? 'Scripts' : 'bin')] : []), ...casas];
    e[k] = [...bins, e[k]].filter(Boolean).join(path.delimiter);
    if (venv) Object.assign(e, { VIRTUAL_ENV: venv });
    // um pacote instalado "em edição" aponta para a pasta do projeto: a da sala vem antes
    if (ehArquivo(path.join(dir, 'pyproject.toml')) || ehArquivo(path.join(dir, 'setup.py')) || ehArquivo(path.join(dir, 'setup.cfg'))) e.PYTHONPATH = [dir, path.join(dir, 'src'), e.PYTHONPATH].filter(Boolean).join(path.delimiter);
    return { bins, env: { ...e, NO_COLOR: '1', TERM: 'dumb', BROWSER: 'none', GIT_TERMINAL_PROMPT: '0', npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false', PYTHONDONTWRITEBYTECODE: '1', ...(teste ? { CI: 'true' } : {}) } };
  }
  function programa(nome, dir, bins) {
    if (nome === './gradlew') return win ? path.join(dir, 'gradlew.bat') : path.join(dir, 'gradlew');
    for (const b of bins) for (const e of win ? ['.exe', '.cmd', '.bat'] : ['']) { const f = path.join(b, nome + e); if (ehArquivo(f)) return f; }
    return achar(nome);
  }
  /**
   * Roda um comando na sala e devolve { codigo, saida, ms, demorou }. Roda com menos pressa que os programas da pessoa, sem
   * teclado e com prazo. No fim, o que ele deixou aberto fecha junto.
   */
  function rodar(s, cmd, { prefixo = '', prazo, x, teste = false }) {
    const dir = path.join(s.dir, prefixo), a = ambiente(s, prefixo, teste), [nome, ...args] = cmd.split(' '), em = Date.now();
    return new Promise((res, rej) => {
      const nada = (codigo, saida) => res({ codigo, saida, ms: Date.now() - em });
      const file = programa(nome, dir, a.bins); if (!file) { nada(127, `spawn ${nome} ENOENT`); return; }
      const [f, l, o] = !win && nome === './gradlew' ? ['sh', [file, ...args], {}] : lancar(file, args);
      let p; try { p = spawn(f, l, { cwd: dir, env: a.env, windowsHide: true, detached: !win, stdio: ['ignore', 'pipe', 'pipe'], ...o }); } catch { nada(127, `spawn ${nome} ENOENT`); return; }
      const partes = []; let peso = 0, demorou = false, fim = null, depois = null;
      const guarda = (b) => { partes.push(b); peso += b.length; while (peso > MAX_SAIDA && partes.length > 2) peso -= partes.splice(Math.min(20, partes.length - 2), 1)[0].length; }; // o começo e o fim contam mais
      p.stdout.on('data', guarda); p.stderr.on('data', guarda);
      const relogio = setTimeout(() => { demorou = true; matar(p); }, prazo);
      x.parar = (ja) => matar(p, ja);
      const acabar = (codigo) => {
        if (fim) return; fim = true; clearTimeout(relogio); clearTimeout(depois); x.parar = null;
        if (!win) try { process.kill(-p.pid, 'SIGKILL'); } catch { /* não sobrou ninguém */ }
        for (const c of [p.stdout, p.stderr]) c.destroy();
        if (x.cancelado) rej(new Cancelada('cancelada')); else res({ codigo: codigo ?? 1, saida: Buffer.concat(partes).toString('utf8'), ms: Date.now() - em, ...(demorou ? { demorou } : {}) });
      };
      p.on('error', () => { if (!fim) { fim = true; clearTimeout(relogio); x.parar = null; nada(127, `spawn ${nome} ENOENT`); } });
      p.on('close', (c) => acabar(c));
      // ele terminou, mas um programa que ele abriu segura a saída
      p.on('exit', (c) => { depois = setTimeout(() => acabar(c), 2000); });
      try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* sem permissão: roda na pressa normal */ }
      if (x.cancelado) matar(p);
    });
  }
  return { abrir, encher, emprestar, rodar, apagar, todas, gravar, existe: (root) => fs.existsSync(casaDe(root)) };
}
module.exports = { criarSalas, Cancelada, segue };
