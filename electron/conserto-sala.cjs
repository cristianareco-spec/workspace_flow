/**
 * A sala de conferência (0.45): onde o trama roda os testes do projeto com o trabalho de um agente.
 *
 * Uma pasta por projeto, em DATA/conferir. As bibliotecas são copiadas, e o Git dela é de usar e jogar fora: o que os
 * comandos escrevem fica nela, e não no projeto nem na cópia do agente. Cada conferência começa limpa. O que o Git ignora
 * (o .env, os dados da pessoa) nunca vai para lá.
 *
 * Ela separa os trabalhos, mas não é um cofre: os comandos rodam com a conta da pessoa neste computador. Por isso eles
 * só rodam com a licença dela (electron/conserto.cjs).
 */
const fs = require('./disco.cjs');
const fsp = fs.promises;
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { spawn, spawnSync, execFile } = require('node:child_process');
const { lancar, chavePath } = require('./caminhos.cjs');
const A = require('./frota-arquivo.cjs');

const VIAS = 32, MAX_PASTAS = 300, FOLGA = 1.5 * 1024 ** 3, MAX_SAIDA = 2 * 1024 * 1024, FICHA = 2;
/** Sobras de ferramenta dentro das bibliotecas: pesam, e cada uma se refaz. Entre uma conferência e outra só fica a primeira, que confere sozinha se ainda vale. */
const FICA = '.cache', SOBRA = /^(?:\.cache|\.vite|\.vite-temp|\.tmp|\.DS_Store)$/;
/** Estes vêm sempre do computador da pessoa: um arquivo do projeto com o nome deles trocaria o que ela permitiu. */
const DO_COMPUTADOR = new Set('npm npx pnpm pnpx yarn bun bunx node deno corepack cargo go mvn gradle dotnet python python3 py pip pip3 uv poetry pipenv composer php ruby bundle gem flutter dart swift make sh bash'.split(' '));
/** Quem acha que fala com um robô muda o que escreve. */
const DE_ROBO = /^(?:AI_AGENT|AGENT|CLAUDECODE|CLAUDE_CODE(?:_.+)?|CURSOR_(?:AGENT|TRACE_ID)|GEMINI_CLI|CODEX_.+|OPENCODE(?:_.+)?|AUGMENT_AGENT|GOOSE_TERMINAL|PI_CODING_AGENT|ANTIGRAVITY_AGENT|REPL_ID)$/i;
/** Nada se baixa nem se instala sozinho durante uma conferência, e nada fica de plantão depois dela. O resultado dos testes também não vai para a nuvem de ninguém. */
const SEM_SURPRESA = {
  npm_config_yes: 'false', pnpm_config_verify_deps_before_run: 'false', npm_config_verify_deps_before_run: 'false', BUN_CONFIG_REGISTRY: 'http://127.0.0.1:9', UV_NO_SYNC: '1', UV_OFFLINE: '1', CARGO_NET_OFFLINE: 'true', GOPROXY: 'off', npm_config_manage_package_manager_versions: 'false', COREPACK_ENABLE_NETWORK: '0', MAVEN_ARGS: '-o',
  // uma ferramenta que instala por conta própria (o "next build", quando falta o TypeScript) chama o gerente por dentro
  npm_config_offline: 'true', pnpm_config_offline: 'true', YARN_REGISTRY: 'http://127.0.0.1:9', YARN_ENABLE_NETWORK: 'false',
  TURBO_DAEMON: 'false', NX_DAEMON: 'false', NX_NO_CLOUD: 'true', MSBUILDDISABLENODEREUSE: '1', UseSharedCompilation: 'false',
  npm_config_update_notifier: 'false', npm_config_fund: 'false', npm_config_audit: 'false', GIT_TERMINAL_PROMPT: '0', BROWSER: 'none', NO_COLOR: '1', TERM: 'dumb', PYTHONDONTWRITEBYTECODE: '1',
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), curto = (t) => crypto.createHash('sha1').update(t).digest('hex').slice(0, 12);
const ehPasta = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } }, ehArquivo = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const visto = (p) => fs.lstatSync(p, { throwIfNoEntry: false }), pastaMesmo = (p) => !!visto(p)?.isDirectory();
const dentro = (p, base) => { const r = path.relative(base, p); return !r.startsWith('..') && !path.isAbsolute(r) ? r : null; };
/** A pessoa seguiu em frente: quem está no meio para aqui, sem virar erro na tela. */
class Cancelada extends Error {}
/** Windows: fecha os programas que têm a pasta da sala na linha de comando. */
const FECHA = 'Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -match $env:TRAMA_PASTA } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }';
const segue = (x) => { if (x?.cancelado) throw new Cancelada('cancelada'); };

function criarSalas({ PASTA, git, real, win = process.platform === 'win32', env = () => process.env, achar }) {
  const igual = (root) => (win ? root.toLowerCase() : root), casaDe = (root) => path.join(PASTA, crypto.createHash('sha256').update(igual(root)).digest('hex').slice(0, 8)); // no Windows, C:\Loja e c:\loja são a mesma pasta
  const fichaDe = (dir) => `${dir}.json`, gitDe = (dir) => `${dir}.git`, outrasDe = (dir) => `${dir}.outras`;
  const lerFicha = (dir) => { try { const f = JSON.parse(fs.readFileSync(fichaDe(dir), 'utf8')); return f?.v === FICHA && typeof f.root === 'string' && typeof f.config === 'string' ? { libs: {}, outras: {}, bases: [], ...f } : null; } catch { return null; } };
  const gravar = (s) => A.gravar(fichaDe(s.dir), s.ficha);
  /** Uma pasta só de leitura, que um teste deixou, não sai enquanto não destrancar. Não entra em atalhos. */
  async function destrancar(p) {
    if (!pastaMesmo(p)) return; await fsp.chmod(p, 0o700).catch(() => {});
    for (const i of await fsp.readdir(p, { withFileTypes: true }).catch(() => [])) if (i.isDirectory()) await destrancar(path.join(p, i.name));
  }
  /** Apaga sem o Git: no Windows ele entra num atalho de pasta e apaga o que está do outro lado. */
  async function tirar(p) {
    for (let i = 0; ; i++) try { await fsp.rm(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 }); return; } catch (e) {
      if (i === 5) throw new Error(`Um programa ainda usa a pasta da conferência. Feche o que você abriu nela e tente de novo. (${e.code ?? 'sem motivo'})`);
      if (!win && !i) { await destrancar(p); await fsp.chmod(path.dirname(p), 0o700).catch(() => {}); } else await espera(500);
    }
  }
  /** Muda uma pasta de lugar. No Windows, o antivírus pode segurá-la por um instante. */
  async function mover(de, para) {
    for (let i = 0; ; i++) try { await fsp.rename(de, para); return; } catch (e) { if (i === 12 || !/^(?:EPERM|EACCES|EBUSY)$/.test(e.code)) throw e; await espera(250); }
  }
  async function apagar(root) {
    const dir = casaDe(root); for (const p of [dir, gitDe(dir), outrasDe(dir)]) await tirar(p);
    for (const f of ['', '.antes', '.novo']) fs.rmSync(fichaDe(dir) + f, { force: true });
  }
  /** Os projetos que têm sala, para arrumar as que ficaram sem uso. */
  const todas = () => { try { return fs.readdirSync(PASTA).filter((x) => /^[a-f0-9]{8}\.json$/.test(x)).map((x) => lerFicha(path.join(PASTA, x.slice(0, -5)))?.root).filter(Boolean); } catch { return []; } };

  /* ---------- o Git da sala ---------- */
  /**
   * São dois. O do trama fica fora da sala, e só o trama usa: ele lê as versões direto do projeto, sem escrever nada lá. O que
   * os testes enxergam fica dentro, nasce de novo a cada conferência e não tem para onde enviar. O que eles fizerem no Git
   * (configurar, etiquetar, criar ramo) morre ali.
   */
  const doTrama = (s, args, o) => git(s.dir, [`--git-dir=${s.git}`, `--work-tree=${s.dir}`, '-c', 'core.splitIndex=false', '-c', 'core.untrackedCache=false', ...args], o);
  async function criar(root) {
    const dir = casaDe(root), g = gitDe(dir); await apagar(root); fs.mkdirSync(dir, { recursive: true });
    const sha256 = (await git(root, ['rev-parse', '--show-object-format'], { aceita: [0, 128, 129] })).out.trim() === 'sha256';
    const nasce = (...mais) => git(dir, [`--git-dir=${g}`, `--work-tree=${dir}`, 'init', '-q', '--template=', `--object-format=${sha256 ? 'sha256' : 'sha1'}`, ...mais]);
    await nasce('--ref-format=files').catch(() => nasce()); // os ramos em arquivos, seja qual for o padrão deste computador. O Git de antes do 2.45 só sabe assim, e não conhece a opção
    const config = fs.readFileSync(path.join(g, 'config'), 'utf8').split('\n').filter((l) => !/^\s*worktree\s*=/i.test(l)).join('\n');
    const s = { dir, root, git: g, ficha: { v: FICHA, root, config, libs: {}, outras: {}, bases: [] } }; gravar(s); return s;
  }
  /** O que muda o jeito de o Git escrever os arquivos deste projeto: o fim de linha e os filtros. O resto da configuração dele não vai. */
  async function jeitoDe(root) {
    const l = (await git(root, ['config', '--local', '--includes', '-z', '--get-regexp', '^(core\\.(autocrlf|eol|safecrlf|attributesfile)|(filter|lfs)\\..+)$'], { aceita: [0, 1] })).out.split('\0').filter(Boolean);
    const entre = (x) => `"${x.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n').replace(/\t/g, '\\t')}"`;
    return l.map((x) => { const i = x.indexOf('\n'), k = i < 0 ? x : x.slice(0, i), a = k.indexOf('.'), b = k.lastIndexOf('.'); return `[${k.slice(0, a)}${b > a ? ` ${entre(k.slice(a + 1, b))}` : ''}]\n\t${k.slice(b + 1)}${i < 0 ? '' : ` = ${entre(x.slice(i + 1))}`}\n`; }).join('');
  }
  /** Num clone com sparse-checkout, a sala escreve só a mesma parte do projeto: o resto pode nem estar neste computador. */
  async function parteDe(onde) {
    const v = async (k) => (await git(onde, ['config', '--includes', '--type=bool', '--get', k], { aceita: [0, 1] })).out.trim(); if (await v('core.sparseCheckout') !== 'true') return null;
    const f = path.resolve(onde, (await git(onde, ['rev-parse', '--git-path', 'info/sparse-checkout'])).out.trim()); let texto; try { texto = fs.readFileSync(f); } catch { return null; }
    return { texto, config: `[core]\n\tsparseCheckout = true\n\tsparseCheckoutCone = ${await v('core.sparseCheckoutCone') || 'true'}\n` };
  }
  async function ligar(s) {
    const parte = await parteDe(s.copia ?? s.root);
    const [objetos, atributos, raso] = (await git(s.root, ['rev-parse', '--git-path', 'objects', '--git-path', 'info/attributes', '--git-path', 'shallow'])).out.split(/\r?\n/).map((x) => path.resolve(s.root, x)), le = (f) => { try { return fs.readFileSync(f); } catch { return null; } };
    // o Git LFS procura os arquivos grandes no projeto, e não na internet
    s.liga = { config: `${s.ficha.config + await jeitoDe(s.root)}[lfs]\n\turl = "${pathToFileURL(s.root).href}"\n${s.recibos ? '\tfetchexclude = *\n' : ''}${parte?.config ?? ''}`, 'info/sparse-checkout': parte?.texto ?? null, 'objects/info/alternates': `${objetos.replace(/\\/g, '/')}\n`, 'info/attributes': le(atributos), shallow: le(raso) };
    escrever(s.git, s.liga); fs.rmSync(path.join(s.git, 'index.lock'), { force: true }); // o app pode ter fechado no meio
  }
  function escrever(g, arqs) { for (const [f, t] of Object.entries(arqs)) if (t === null) fs.rmSync(path.join(g, f), { force: true }); else { fs.mkdirSync(path.dirname(path.join(g, f)), { recursive: true }); fs.writeFileSync(path.join(g, f), t); } }
  /** O Git que os testes enxergam: a versão que está na sala, com os ramos e as etiquetas do projeto. */
  async function gitDosTestes(s, commit, trabalho) {
    if (trabalho) commit = (await doTrama(s, ['-c', 'user.name=trama', '-c', 'user.email=trama@localhost', 'commit-tree', trabalho, '-p', commit, '-m', 'o trabalho'])).out.trim();
    const g = path.join(s.dir, '.git'), ramos = (await git(s.root, ['for-each-ref', '--format=%(objectname) %(refname)'])).out;
    await tirar(g); for (const p of ['objects', 'refs/heads', 'refs/tags']) fs.mkdirSync(path.join(g, p), { recursive: true });
    escrever(g, { ...s.liga, 'objects/info/alternates': `${s.liga['objects/info/alternates']}${path.join(s.git, 'objects').replace(/\\/g, '/')}\n`, HEAD: `${commit}\n`, 'packed-refs': ramos }); fs.copyFileSync(path.join(s.git, 'index'), path.join(g, 'index'));
  }

  /** A sala deste projeto, para o trabalho que está em `copia`. */
  async function abrir(root, copia) {
    const dir = casaDe(root); if (!varridas.has(dir)) { varridas.add(dir); await varrer(seloDe(dir), dir); } // sobrou de quando o app fechou à força
    const ficha = lerFicha(dir); let s = ficha && igual(ficha.root) === igual(root) && pastaMesmo(dir) && pastaMesmo(gitDe(dir)) ? { dir, root, git: gitDe(dir), ficha } : null;
    // o relógio voltou: a hora dos arquivos já não diz o que é de antes e o que é de depois. A sala nasce de novo
    if (s && fs.statSync(fichaDe(dir)).mtimeMs > await agoraNoDisco(s)) s = null; s ??= await criar(root);
    s.copia = copia; await ligar(s); return s;
  }
  /** As casas de onde um atalho pode vir: o projeto e a cópia do agente. Aqui, ele leva ao mesmo lugar da sala. */
  const casas = (s, ...mais) => [...new Set([...mais, s.copia, s.root].filter(Boolean).flatMap((c) => [c, real(c)]))];
  const emCasa = (p, cs) => { const q = real(p); for (const c of cs) { const r = dentro(p, c) ?? dentro(q, c); if (r !== null) return r; } return null; }; // a mesma pasta pode ter dois nomes: o curto do Windows ("ANAMAR~1"), ou o de uma pasta de cima que é um atalho
  const alvoDe = async (p) => path.resolve(path.dirname(p), (await fsp.readlink(p)).replace(/^\\\\\?\\/, ''));
  /**
   * Um teste pode ter posto um atalho no lugar de uma pasta, ou de um arquivo, do projeto. No Windows o Git entra nele como
   * numa pasta comum, e escreveria e apagaria do outro lado: nos arquivos da pessoa. Por isso todo atalho sai antes de o Git
   * mexer. Os que são do projeto voltam com ele. De cima para baixo: sem o de cima, o de dentro já não leva a lugar nenhum.
   */
  async function semAtalhos(s, arvore) {
    const nomes = [['ls-files', '-z'], ['ls-tree', '-r', '-z', '--full-tree', '--name-only', arvore]].map((a) => doTrama(s, a)), pastas = new Set(['']);
    for (const l of await Promise.all(nomes)) for (const f of l.out.split('\0')) for (let d = path.posix.dirname(f); d !== '.' && !pastas.has(d); d = path.posix.dirname(d)) pastas.add(d);
    for (const d of [...pastas].sort()) {
      const p = path.join(s.dir, d); if (dentro(p, s.dir) === null) continue; // um nome feito para sair da sala
      for (const i of await fsp.readdir(p, { withFileTypes: true }).catch(() => [])) if (i.isSymbolicLink()) await tirar(path.join(p, i.name));
    }
  }
  /** Põe uma versão na sala, igual ao Git: o que a conferência anterior criou, mudou ou apagou não fica. */
  async function encher(s, arvore, commit, x, trabalho) {
    const por = async () => {
      if (!pastaMesmo(s.dir)) throw new Error('a sala foi trocada'); // por um atalho, tudo iria parar na pasta da pessoa
      await semAtalhos(s, arvore); segue(x);
      await doTrama(s, ['read-tree', '--reset', '-u', arvore]); segue(x);
      const doCargo = !!(await doTrama(s, ['ls-files', '-z', '--', ':(top)Cargo.toml', ':(glob)**/Cargo.toml'])).out;
      for (const f of (await doTrama(s, ['ls-files', '--others', '--directory', '-z'])).out.split('\0').filter(Boolean)) {
        const nome = f.replace(/\/$/, ''); if (s.ficha.libs[nome] || (doCargo && /(?:^|\/)target$/.test(nome))) continue; // o "target" do Rust guarda a montagem: refazer levaria minutos
        await tirar(path.join(s.dir, nome)); segue(x);
      }
      // um atalho que o agente guardou no trabalho dele não pode levar os testes para a pasta da pessoa
      for (const l of (await doTrama(s, ['ls-files', '-s', '-z'])).out.split('\0')) if (l.startsWith('160000 ')) { const p = path.join(s.dir, l.slice(l.indexOf('\t') + 1)); await tirar(p); fs.mkdirSync(p, { recursive: true }); } // o Git não olha dentro de um submódulo
      else if (l.startsWith('120000 ')) {
        const p = path.join(s.dir, l.slice(l.indexOf('\t') + 1)); if (!visto(p)?.isSymbolicLink()) continue;
        if (/^(?:node_modules|vendor)$/.test(path.basename(p))) { await tirar(p); continue; } // as bibliotecas vêm copiadas
        const alvo = await fsp.readlink(p), r = path.isAbsolute(alvo) ? emCasa(alvo, casas(s)) : null; if (r !== null) { await tirar(p); await fsp.symlink(path.relative(path.dirname(p), path.join(s.dir, r)) || '.', p); }
      }
      await gitDosTestes(s, commit, trabalho);
    };
    if (s.ficha.recibos) { fs.rmSync(path.join(s.git, 'index'), { force: true }); delete s.ficha.recibos; } // da outra vez faltava um arquivo grande: escreve tudo de novo, para o caso de ele ter chegado
    try { await por(); } catch (e) {
      if (e instanceof Cancelada) throw e;
      if (/\blfs\b/i.test(e.message)) { s.recibos = true; await ligar(s); } // falta um arquivo grande neste computador: ficam os recibos, como na pasta da pessoa
      await destrancar(s.dir); try { await por(); } catch (e2) { if (e2 instanceof Cancelada) throw e2; const { copia } = s; Object.assign(s, await criar(s.root), { copia }); await ligar(s); await por(); }
    }
    if (s.recibos) s.ficha.recibos = true;
    // a pasta de cima saiu com as bibliotecas dentro
    for (const k of Object.keys(s.ficha.libs)) if (!pastaMesmo(path.join(s.dir, k))) delete s.ficha.libs[k];
    gravar(s);
  }

  /* ---------- bibliotecas ---------- */
  /**
   * Muda quando as bibliotecas mudam. Nem todo instalador deixa recibo: vale cada pacote da pasta (de dentro de "@org" e das
   * pastas de ferramenta também), pelo endereço para onde leva ou pela hora em que foi escrito. Uma mudança feita à mão
   * dentro de um pacote não aparece aqui.
   */
  function marcaDe(p) {
    const h = crypto.createHash('sha1');
    const um = (f, nome) => { const st = visto(f); let y = ''; if (st) try { y = st.isSymbolicLink() ? fs.readlinkSync(f) : `${st.ino}:${st.mtimeMs}:${st.isFile() ? st.size : ''}`; } catch { /* saiu agora */ } h.update(`${nome}\0${y}\n`); return st; };
    const lista = (d) => { try { return fs.readdirSync(d).filter((x) => !SOBRA.test(x)).sort(); } catch { return []; } };
    for (const x of lista(p)) {
      if (!um(path.join(p, x), x)?.isDirectory() || !(/^[@.]/.test(x) || path.basename(p) === 'vendor')) continue;
      for (const y of lista(path.join(p, x))) { um(path.join(p, x, y), `${x}/${y}`); if (x === '.pnpm' && y.startsWith('@prisma+client')) um(path.join(p, x, y, 'node_modules', '.prisma', 'client'), `${y}/client`); }
    }
    return h.digest('hex').slice(0, 20);
  }
  /** De quem são as bibliotecas desta pasta da cópia: dele, se ele instalou. Um atalho para as do projeto, ou só restos de ferramenta, não são uma instalação. */
  const instalou = (p, s) => {
    if (!ehPasta(p)) return false; const r = real(p); if (dentro(r, real(s.copia)) === null && dentro(r, real(s.root)) !== null) return false;
    try { return fs.readdirSync(p).some((x) => !SOBRA.test(x)); } catch { return false; }
  };
  /**
   * De onde vêm as bibliotecas de cada parte do projeto: da cópia do agente, se ele instalou nela; senão, do projeto. Num
   * projeto com vários pacotes, quem instala na raiz instala para todos: não se mistura a de um com a do outro. A versão de
   * antes (`antes`) usa sempre as do projeto.
   */
  function fontesDe(pastas, s, antes) {
    const l = [], dele = [];
    for (const { d, lib, reune } of pastas) {
      const a = path.join(s.copia ?? s.root, d, lib), b = path.join(s.root, d, lib);
      if (!antes && s.copia && instalou(a, s)) { l.push({ d, lib, de: a, casa: s.copia, dele: true }); if (reune) dele.push(d); } else if (!dele.some((x) => !x || d.startsWith(`${x}/`)) && ehPasta(b)) l.push({ d, lib, de: b, casa: s.root, dele: false });
    }
    return l;
  }
  /** As partes do projeto que podem ter bibliotecas, da raiz para dentro. `arvore`: numa versão que não é a que está na sala. */
  async function pastasDe(s, arvore) {
    const nomes = (await doTrama(s, arvore ? ['ls-tree', '-r', '-z', '--full-tree', '--name-only', arvore] : ['ls-files', '-z', '--', ':(glob)**/package.json', ':(glob)**/composer.json', ':(glob)**/pnpm-workspace.yaml'])).out.split('\0');
    const todos = nomes.filter((f) => /(?:^|\/)(?:package\.json|composer\.json|pnpm-workspace\.yaml)$/.test(f) && !/(?:^|\/)(?:node_modules|vendor)\//.test(f)), yaml = new Set(todos.filter((f) => f.endsWith('.yaml')));
    const de = (f) => path.posix.dirname(f).replace(/^\.$/, ''), ler = (f) => { try { return JSON.parse(fs.readFileSync(path.join(s.dir, f), 'utf8')); } catch { return {}; } };
    return todos.filter((f) => !f.endsWith('.yaml')).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b))
      .map((f) => ({ d: de(f), lib: f.endsWith('composer.json') ? 'vendor' : 'node_modules', f })).map(({ f, ...p }) => ({ ...p, get reune() { return f.endsWith('package.json') && (!!ler(f)?.workspaces || yaml.has(path.posix.join(p.d, 'pnpm-workspace.yaml'))); } }));
  }

  const venvDe = (...bases) => bases.flatMap((b) => ['.venv', 'venv', 'env'].map((v) => path.join(b, v))).find((v) => ehArquivo(path.join(v, 'pyvenv.cfg')));
  const pacotesDoVenv = (v) => { let l = []; if (v) try { l = win ? [path.join(v, 'Lib', 'site-packages')] : fs.readdirSync(path.join(v, 'lib')).map((x) => path.join(v, 'lib', x, 'site-packages')); } catch { /* ainda vazio */ } return l.filter(ehPasta); };
  /** O que está instalado num ambiente do Python. */
  const marcaDoVenv = (v) => pacotesDoVenv(v).map(marcaDe);
  /** Os pacotes que o projeto instalou "em edição" apontam para a pasta dele, ou da cópia. Na sala, valem os daqui. */
  function emEdicao(s, v) {
    const l = [], cs = casas(s), ler = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } }, por = (p) => { const r = path.isAbsolute(p) ? emCasa(p, cs) : null; if (r !== null) l.push(path.join(s.dir, r)); };
    for (const d of pacotesDoVenv(v)) for (const f of fs.readdirSync(d)) {
      if (f.endsWith('.pth')) for (const x of ler(path.join(d, f)).split(/\r?\n/)) por(x.trim());
      else if (/^__editable___.+_finder\.py$/.test(f)) for (const m of ler(path.join(d, f)).matchAll(/'[^'\n]*': '([^'\n]+)'/g)) por(path.dirname(m[1].replace(/\\\\/g, '\\')));
    }
    return [...new Set(l)];
  }
  /** A digital das bibliotecas do projeto para uma versão que ainda não está na sala. Não copia nada. */
  async function digital(s, arvore, prefixo = '') {
    const l = fontesDe(await pastasDe(s, arvore), s, true).slice(0, MAX_PASTAS).map((f) => `${path.posix.join(f.d, f.lib)}=${marcaDe(f.de)}`).sort();
    return [...l, ...marcaDoVenv(venvDe(path.join(s.root, prefixo), s.root))].join('\n');
  }
  /** O que está instalado agora, no projeto e na cópia do agente: diz se alguém instalou algo desde a última conferência. */
  function bibliotecas(root, copia, prefixo = '') {
    const l = [];
    for (const d of new Set([copia, root].flatMap((b) => [path.join(b, prefixo), path.resolve(b)]))) for (const p of [path.join(d, 'node_modules'), path.join(d, 'vendor')]) l.push(ehPasta(p) ? marcaDe(p) : '');
    return curto([...l, ...[copia, root].flatMap((b) => marcaDoVenv(venvDe(path.join(b, prefixo), b)))].join('\n'));
  }

  /** Anda por uma fila com várias mãos. `um` pode pôr mais trabalho nela. */
  const comVarias = (pilha, um) => new Promise((res, rej) => {
    let ativos = 0, erro = null;
    const roda = () => {
      if (erro) { if (!ativos) rej(erro); return; } // espera quem já saiu: a pasta vai ser apagada
      if (!pilha.length && !ativos) { res(); return; }
      while (pilha.length && ativos < VIAS) { ativos++; um(pilha.pop()).catch((e) => { erro ??= e; }).finally(() => { ativos--; roda(); }); }
    };
    roda();
  });
  /**
   * Copia bibliotecas para a sala. São copiadas, e não ligadas: por um atalho, um pacote de dentro do projeto seria testado
   * na versão antiga, e uma ferramenta que grava nelas mudaria o projeto. `obra` guarda o que já foi feito numa conferência.
   */
  const novaObra = (s, casa, x, andou) => ({ s, x, andou, casas: casas(s, casa), n: 0, feitas: [], soltos: [] });
  async function copiarItem(o, pilha, p, q, tipo) {
    if (tipo.isSymbolicLink()) return ligarItem(o, pilha, p, q);
    if (tipo.isDirectory()) pilha.push([p, q]); else if (tipo.isFile()) pilha.push([p, q, true]);
  }
  /** Um atalho para dentro do projeto passa a apontar para o mesmo lugar da sala. */
  async function ligarItem(o, pilha, p, q) {
    const certo = await alvoDe(p), r = emCasa(certo, o.casas), la = r === null ? null : path.join(o.s.dir, r), nas = r !== null && /(?:^|[\\/])node_modules(?:[\\/]|$)/.test(r);
    if (la && !nas && !fs.existsSync(la)) { await trazer(o, pilha, certo, q); return; }
    if (nas) o.soltos.push([q, la, certo]);
    await atalho(la ?? certo, q, certo, !!la);
  }
  const atalho = (para, q, certo, aqui) => (!win ? fsp.symlink(aqui ? path.relative(path.dirname(q), para) || '.' : para, q) : ehPasta(certo) ? fsp.symlink(para, q, 'junction') : fsp.copyFile(certo, q).catch(() => {}));
  /** Um pacote do projeto que o Git ignora (código gerado) não está na sala: vai uma cópia dele, no lugar do atalho. */
  async function trazer(o, pilha, certo, q) {
    const y = real(certo); for (const [de, para] of o.feitas) { const r = dentro(y, de); if (r !== null) { await atalho(path.join(para, r), q, y, true); return; } }
    const st = await fsp.stat(certo).catch(() => null); if (!st) return; if (st.isFile()) { pilha.push([certo, q, true]); return; } if (!st.isDirectory()) return;
    o.feitas.push([y, q]); pilha.push([y, q]);
  }
  const doGerado = (o, a) => o.feitas.some(([de]) => dentro(a, de) !== null);
  const copiar = (o, pilha, topo) => comVarias(pilha, async ([a, b, arquivo]) => {
    segue(o.x);
    if (arquivo) {
      await fsp.copyFile(a, b, fs.constants.COPYFILE_FICLONE);
      if (++o.n % 400 === 0) { o.andou(o.n); const d = await fsp.statfs(PASTA).catch(() => null); if (d && d.bavail * d.bsize < FOLGA) throw Object.assign(new Error('disco cheio'), { code: 'ENOSPC' }); }
      return;
    }
    await fsp.mkdir(b, { recursive: true });
    for (const i of await fsp.readdir(a, { withFileTypes: true })) {
      if ((a === topo && SOBRA.test(i.name)) || (doGerado(o, a) && /^\.(?:env|git$)/i.test(i.name))) continue; // as chaves da pessoa nunca vão
      await copiarItem(o, pilha, path.join(a, i.name), path.join(b, i.name), i);
    }
  });
  /** Um atalho para uma biblioteca que não veio na cópia (ficou numa parte do projeto que não conta aqui) leva o conteúdo junto. */
  async function fechar(o) {
    for (const [q, la, certo] of o.soltos.splice(0)) if (!fs.existsSync(la) && fs.existsSync(certo) && visto(q)) { const pilha = []; await tirar(q); await trazer(o, pilha, certo, q); await copiar(o, pilha); }
  }

  /**
   * Os testes podem ter mexido nas bibliotecas da sala. O que foi escrito depois da cópia volta a ser como na fonte, e o que
   * não existe nela sai: o que um trabalho gera não pode aparecer no próximo. `desde`: a hora em que a cópia acabou.
   */
  async function repor(o, de, para, desde) {
    const mudou = (st) => Math.max(st.ctimeMs, st.mtimeMs) > desde, pilha = [[de, para]], nova = []; let mexeu = 0;
    await comVarias(pilha, async ([a, b]) => {
      segue(o.x); const st = await fsp.lstat(b), aqui = new Map((await fsp.readdir(b, { withFileTypes: true })).map((i) => [i.name, i])), topo = b === para;
      if (topo) for (const n of [...aqui.keys()]) if (SOBRA.test(n)) { aqui.delete(n); if (n !== FICA) await tirar(path.join(b, n)); }
      if (mudou(st)) {
        const la = new Map((await fsp.readdir(a, { withFileTypes: true })).filter((i) => !(topo && SOBRA.test(i.name)) && !(doGerado(o, a) && /^\.(?:env|git$)/i.test(i.name))).map((i) => [i.name, i]));
        for (const [n, i] of aqui) if (!la.has(n) || (i.isDirectory() !== la.get(n).isDirectory() && !la.get(n).isSymbolicLink())) { await tirar(path.join(b, n)); aqui.delete(n); mexeu++; }
        for (const [n, i] of la) if (!aqui.has(n)) { mexeu++; await copiarItem(o, nova, path.join(a, n), path.join(b, n), i); }
      }
      for (const [n, i] of aqui) {
        const p = path.join(a, n), q = path.join(b, n);
        if (i.isDirectory()) { const f = visto(p); if (f?.isSymbolicLink()) { const y = real(p); o.feitas.push([y, q]); pilha.push([y, q]); } else if (f) pilha.push([p, q]); continue; }
        if (!mudou(await fsp.lstat(q))) continue; const f = visto(p); mexeu++; await tirar(q); if (f) await copiarItem(o, nova, p, q, f);
      }
    });
    if (nova.length) await copiar(o, nova, de); return mexeu;
  }
  /** A hora do disco, e não a do relógio: elas não andam juntas, e um arquivo escrito logo depois pareceria escrito antes. */
  async function agoraNoDisco(s) { const f = `${s.dir}.hora`; await fsp.writeFile(f, ''); const { ctimeMs } = await fsp.stat(f); await fsp.rm(f, { force: true }); await espera(20); return ctimeMs; }

  /** As bibliotecas de uma versão esperam aqui enquanto a outra usa o lugar: voltar é só mudar a pasta de nome. */
  const vaga = (s, k) => path.join(outrasDe(s.dir), curto(k));
  async function guardar(s, k) {
    const l = s.ficha.libs[k], v = vaga(s, k), p = path.join(s.dir, k); delete s.ficha.libs[k]; delete s.ficha.outras[k]; gravar(s); await tirar(v);
    try { await fsp.mkdir(path.dirname(v), { recursive: true }); await mover(p, v); s.ficha.outras[k] = l; gravar(s); } catch { await tirar(p); await tirar(v); }
  }
  async function trocar(s, k) {
    const { libs, outras } = s.ficha, l = libs[k], o = outras[k], v = vaga(s, k), meio = `${v}.meio`, p = path.join(s.dir, k); delete libs[k]; delete outras[k]; gravar(s);
    try { await tirar(meio); if (l) await mover(p, meio); else await tirar(p); await mover(v, p); libs[k] = o; if (l) { await mover(meio, v); outras[k] = l; } } catch { for (const y of [meio, v, ...(libs[k] ? [] : [p])]) await tirar(y); }
    gravar(s); return !!libs[k];
  }
  /**
   * As bibliotecas que o projeto já tem instaladas vão para a sala. Só copia de novo quando elas mudam. `antes`: a versão de
   * onde o agente saiu, com as do projeto. Devolve { digital, falta, dele }: falta = o projeto já pedia bibliotecas na versão
   * `base`, e nenhuma está instalada (a que só o trabalho do agente pede não conta: quem instala é ele); dele = alguma veio
   * da cópia do agente.
   */
  async function emprestar(s, { antes = false, prefixo = '', base }, x, andou = () => {}) {
    const partes = await pastasDe(s), fontes = fontesDe(partes.filter((p) => ehPasta(path.join(s.root, p.d, p.lib)) || (s.copia && ehPasta(path.join(s.copia, p.d, p.lib)))).slice(0, MAX_PASTAS), s, antes), quais = new Map(fontes.map((f) => [path.posix.join(f.d, f.lib), f])), { libs, outras } = s.ficha;
    for (const k of Object.keys(libs)) if (!quais.has(k)) await guardar(s, k);
    const noGit = new Set(); if (quais.size) for (const f of (await doTrama(s, ['ls-files', '-z', '--', ':(glob)**/node_modules/**', ':(glob)**/vendor/**'])).out.split('\0')) { const m = /^(?:.*?\/)?(?:node_modules|vendor)(?=\/)/.exec(f); if (m) noGit.add(m[0]); }
    let ja = 0;
    for (const [k, f] of quais) {
      if (noGit.has(k) && !libs[k]) continue; // este projeto guarda as bibliotecas no histórico
      const marca = `${f.dele ? 'dele' : 'projeto'}:${marcaDe(f.de)}`, para = path.join(s.dir, k), de = real(f.de), obra = novaObra(s, f.casa, x, (n) => andou(ja + n)); segue(x);
      if (libs[k]?.marca !== marca && !(outras[k]?.marca === marca && await trocar(s, k))) {
        if (libs[k] && libs[k].dele !== f.dele) await guardar(s, k); else { delete libs[k]; gravar(s); await tirar(para); }
        const traz = async () => { await copiar(obra, [[de, para]], de); await fechar(obra); };
        try { try { await traz(); } catch (e) { if (e?.code !== 'ENOSPC' || !Object.keys(outras).length) throw e; for (const j of Object.keys(outras)) { delete outras[j]; gravar(s); await tirar(vaga(s, j)); } await tirar(para); await traz(); } } catch (e) { await tirar(para).catch(() => {}); throw e; }
        libs[k] = { marca, dele: f.dele, em: await agoraNoDisco(s) }; gravar(s);
      } else if (libs[k].suja) {
        if (await repor(obra, de, para, libs[k].em)) await fechar(obra); libs[k].em = await agoraNoDisco(s); delete libs[k].suja; gravar(s);
      }
      ja += obra.n;
    }
    const daqui = partes.filter((p) => p.lib === 'node_modules' && (!p.d || `${prefixo}`.startsWith(`${p.d}/`))); let falta = false;
    if (!daqui.some((p) => ehPasta(path.join(s.dir, p.d, 'node_modules')) || ehArquivo(path.join(s.dir, p.d, '.pnp.cjs')))) for (const p of daqui) {
      const o = (await doTrama(s, ['cat-file', 'blob', `${base}:${path.posix.join(p.d, 'package.json')}`], { aceita: [0, 128] })).out;
      try { const j = JSON.parse(o); falta ||= ['dependencies', 'devDependencies'].some((c) => Object.keys(j[c] ?? {}).length); } catch { /* o arquivo não existia */ }
    }
    return { digital: Object.entries(libs).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, l]) => `${k}=${l.marca}`).join('\n'), falta, dele: fontes.some((f) => f.dele) };
  }

  /* ---------- rodar ---------- */
  /** O selo dos comandos de uma sala. Dois tramas abertos guardam os dados em pastas diferentes: um não fecha os programas do outro. */
  const seloDe = (dir) => curto(path.resolve(dir)), varridas = new Set();
  /**
   * Fecha quem se soltou de um comando, como o servidor que um teste deixou no ar: o próximo teste falaria com ele, e não com
   * o código de agora. Ele leva o selo no ambiente. O Windows não deixa ler o ambiente de outro programa: ali sai quem tem a
   * pasta da sala na linha de comando. `ja`: o trama está fechando, e não dá para esperar.
   */
  function varrer(selo, dir, ja = false) {
    const fim = (pid) => { try { process.kill(pid, 'SIGKILL'); } catch { /* já fechou */ } }, marca = `TRAMA_SALA=${selo}`;
    if (!win && process.platform === 'linux') { let l = []; try { l = fs.readdirSync('/proc').filter((x) => /^\d+$/.test(x)); } catch { /* sem a lista */ } for (const p of l) try { if (+p !== process.pid && fs.readFileSync(`/proc/${p}/environ`, 'latin1').split('\0').some((v) => v.startsWith(marca))) fim(+p); } catch { /* de outra pessoa, ou já fechou */ } return; }
    const [file, args, o, ler] = win
      ? [path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', FECHA], { windowsHide: true, timeout: 20_000, env: { ...process.env, TRAMA_PASTA: [...new Set([dir, real(dir)])].map((d) => d.split(/[\\/]+/).map((x) => x.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&')).join('[\\\\/]+')).join('|') } }, () => {}]
      : ['ps', ['-axEww', '-o', 'pid=,command='], { maxBuffer: 64 << 20, timeout: 20_000 }, (out) => { for (const l of String(out).split('\n')) if (l.includes(marca)) { const p = parseInt(l, 10); if (p > 1 && p !== process.pid) fim(p); } }];
    if (ja) { if (!win) ler(spawnSync(file, args, { ...o, timeout: 2000 }).stdout ?? ''); return; } // no Windows ele demora a abrir: o que sobrar fecha quando a sala for usada de novo
    return new Promise((ok) => { try { execFile(file, args, o, (_e, out) => { ler(out); ok(); }); } catch { ok(); } }); // bloqueado pelo antivírus ou pela empresa: o Node lança na hora
  }
  /** Fecha o comando e o que ele abriu. */
  const matar = (p, selo, ja = false) => {
    if (win) { const args = ['/pid', String(p.pid), '/T', '/F']; if (p.exitCode !== null) return; try { if (ja) spawnSync('taskkill', args, { windowsHide: true, timeout: 3000 }); else execFile('taskkill', args, { windowsHide: true }, (e) => { if (e) p.kill(); }); } catch { p.kill(); } return; } // sem o taskkill, pelo menos o próprio comando fecha
    const sinal = (n) => { try { process.kill(-p.pid, n); } catch { /* já fechou */ } };
    if (ja) { sinal('SIGKILL'); varrer(selo, '', true); return; } // o trama está fechando: não há tempo para pedir com calma
    sinal('SIGTERM'); setTimeout(() => sinal('SIGKILL'), 1500).unref?.();
  };
  function ambiente(s, prefixo, { teste, antes, selo }) {
    const dir = path.join(s.dir, prefixo), venv = venvDe(...(antes || !s.copia ? [] : [path.join(s.copia, prefixo), s.copia]), path.join(s.root, prefixo), s.root), e = { ...env() }, k = chavePath(e);
    for (const x of Object.keys(e)) if (/^(?:ELECTRON_.+|TRAMA_.+|GIT_(?:DIR|WORK_TREE|INDEX_FILE|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|COMMON_DIR)|FORCE_COLOR|CI|NODE_TEST_CONTEXT|TURBO_(?:TOKEN|TEAM|TEAMID|API)|NX_CLOUD_\w+)$/i.test(x) || DE_ROBO.test(x)) delete e[x];
    const daqui = [...new Set([dir, s.dir])].flatMap((d) => [path.join(d, 'node_modules', '.bin'), path.join(d, 'vendor', 'bin')]), doVenv = venv ? [path.join(venv, win ? 'Scripts' : 'bin')] : [];
    e[k] = [...doVenv, ...daqui, e[k]].filter(Boolean).join(path.delimiter);
    if (venv) Object.assign(e, { VIRTUAL_ENV: venv, UV_PROJECT_ENVIRONMENT: venv });
    // um pacote instalado "em edição" aponta para a pasta do projeto: a da sala vem antes
    const daCasa = emEdicao(s, venv); if (daCasa.length || ehArquivo(path.join(dir, 'pyproject.toml')) || ehArquivo(path.join(dir, 'setup.py')) || ehArquivo(path.join(dir, 'setup.cfg'))) e.PYTHONPATH = [dir, path.join(dir, 'src'), ...daCasa, e.PYTHONPATH].filter(Boolean).join(path.delimiter);
    const { YARN_REGISTRY, ...resto } = SEM_SURPRESA, yarn1 = ehArquivo(path.join(s.dir, '.yarnrc.yml')) ? {} : { YARN_REGISTRY }; // o Yarn 2 ou mais novo pode recusar a opção do Yarn 1, e já tem a dele
    return { doVenv, daqui, env: { ...e, ...resto, ...yarn1, GRADLE_OPTS: [e.GRADLE_OPTS, '-Dorg.gradle.daemon=false'].filter(Boolean).join(' '), TRAMA_SALA: selo, ...(teste ? { CI: 'true' } : {}) } };
  }
  function programa(nome, dir, a) {
    if (nome === './gradlew') return win ? path.join(dir, 'gradlew.bat') : path.join(dir, 'gradlew');
    for (const b of [...a.doVenv, ...(DO_COMPUTADOR.has(nome) ? [] : a.daqui)]) for (const e of win ? ['.exe', '.cmd', '.bat'] : ['']) { const f = path.join(b, nome + e); if (ehArquivo(f)) return f; }
    return achar(nome);
  }
  /**
   * Roda um comando na sala e devolve { codigo, saida, ms, demorou, cortada }. Roda com menos pressa que os programas da
   * pessoa, sem teclado e com prazo. No fim, o que ele deixou aberto fecha junto. `cortada`: a saída não coube inteira.
   */
  function rodar(s, cmd, { prefixo = '', prazo, x, teste = false, antes = false }) {
    const selo = `${seloDe(s.dir)}-${crypto.randomUUID()}`, dir = path.join(s.dir, prefixo), a = ambiente(s, prefixo, { teste, antes, selo }), [nome, ...args] = cmd.split(' '), em = Date.now();
    for (const l of Object.values(s.ficha.libs)) l.suja = true; gravar(s);
    return new Promise((res, rej) => {
      const nada = (codigo, saida) => res({ codigo, saida, ms: Date.now() - em });
      const file = programa(nome, dir, a); if (!file) { nada(127, `spawn ${nome} ENOENT`); return; }
      const [f, l, o] = !win && nome === './gradlew' ? ['sh', [file, ...args], {}] : lancar(file, args);
      let p; try { p = spawn(f, l, { cwd: dir, env: a.env, windowsHide: true, detached: !win, stdio: ['ignore', 'pipe', 'pipe'], ...o }); } catch { nada(127, `spawn ${nome} ENOENT`); return; }
      const partes = []; let peso = 0, demorou = false, cortada = false, fim = null, depois = null;
      const guarda = (b) => { partes.push(b); peso += b.length; while (peso > MAX_SAIDA && partes.length > 2) { peso -= partes.splice(Math.min(20, partes.length - 2), 1)[0].length; cortada = true; } }; // o começo e o fim contam mais
      p.stdout.on('data', guarda); p.stderr.on('data', guarda);
      const relogio = setTimeout(() => { demorou = true; matar(p, selo); }, prazo);
      x.parar = (ja) => matar(p, selo, ja);
      const acabar = async (codigo, sinal) => {
        if (fim) return; fim = true; clearTimeout(relogio); clearTimeout(depois); x.parar = null;
        if (!win) try { process.kill(-p.pid, 'SIGKILL'); } catch { /* não sobrou ninguém */ }
        await varrer(selo, s.dir); // antes de seguir: o próximo comando usa a mesma pasta
        for (const c of [p.stdout, p.stderr]) c.destroy();
        if (x.cancelado) rej(new Cancelada('cancelada')); else res({ codigo: codigo ?? 128 + (os.constants.signals[sinal] ?? 1), saida: Buffer.concat(partes).toString('utf8'), ms: Date.now() - em, ...(demorou ? { demorou } : {}), ...(cortada ? { cortada } : {}) });
      };
      p.on('error', () => { if (!fim) { fim = true; clearTimeout(relogio); x.parar = null; nada(127, `spawn ${nome} ENOENT`); } });
      p.on('close', acabar);
      // ele terminou, mas um programa que ele abriu segura a saída
      p.on('exit', (c, sinal) => { depois = setTimeout(() => acabar(c, sinal), 2000); });
      try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* sem permissão: roda na pressa normal */ }
      if (x.cancelado) matar(p, selo);
    });
  }
  return { abrir, encher, emprestar, digital, bibliotecas, rodar, apagar, todas, gravar, existe: (root) => fs.existsSync(casaDe(root)) };
}
module.exports = { criarSalas, Cancelada, segue };
