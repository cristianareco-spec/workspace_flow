/**
 * O Git sem os programas do projeto (0.47.1). Toda chamada do Git no trama passa por aqui.
 *
 * Um repositório pode trazer, na configuração dele (.git/config), programas para o Git rodar: até olhar o que mudou abre um
 * deles. Basta receber um projeto em .zip. Aqui a configuração é lida antes, o que não roda nada, e cada programa que veio do
 * projeto é trocado pelo comum. Os programas da pessoa (a configuração do computador dela) continuam valendo.
 *
 * - Filtro é um programa que o Git usa para ler e gravar arquivos. O Git LFS e o git-crypt são conhecidos, e valem com o
 *   comando de sempre. Outro filtro do projeto fica desligado para olhar; para gravar, o trama para e avisa, porque gravar
 *   sem ele estragaria o arquivo (ou gravaria aberto o que devia ir cifrado).
 * - Ganchos nunca rodam. O do Git LFS, que envia os arquivos grandes, tem o lugar dele em `enviarLfs`.
 * - Um pedaço da configuração pode só valer em certa pasta ou certo ramo (`includeIf`), como na cópia que a Frota ainda vai criar. Todo
 *   pedaço que o projeto puxa conta como se já valesse. O que não se consegue ler impede gravar, e o que está na rede impede tudo.
 *   Um pedaço que não existe não atrapalha, como no Git, a não ser no passo que pode criar ou trocar o arquivo dele.
 * - No Windows, só tocar num arquivo de outro computador entrega a senha da pessoa a ele. Os endereços que o Git abriria antes de
 *   qualquer configuração (`.git`, commondir, alternates) são lidos aqui, sem o Git, e também o `.git` de cada pasta de dentro. Vale só o computador que ela mesma escolheu.
 * - Submódulo tem a configuração dele, que aqui não se lê: nenhum comando entra num.
 * - O que não dá para trocar com certeza (nome torto, programa do outro lado da rede) faz o Git parar, e não seguir.
 */
const { execFile } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('./disco.cjs');
const path = require('node:path');

/** Não existe, e não dá para criar (o "pai" é um arquivo): o Git LFS escreveria os ganchos dele numa pasta que pudesse existir. */
const SEM_GANCHOS = path.join(__filename, 'sem-ganchos');
const FIXAS = [`core.hooksPath=${SEM_GANCHOS}`, 'core.fsmonitor=false', 'log.showSignature=false', 'gc.auto=0', 'maintenance.auto=false', 'push.recurseSubmodules=no', 'fetch.recurseSubmodules=no',
  'submodule.recurse=false', 'diff.submodule=short', 'diff.ignoreSubmodules=dirty', 'status.submoduleSummary=false'];
const REDE = 'https:http:ssh:git:file';

/** O que cada filtro conhecido pode dizer. Qualquer outra coisa no lugar é outro programa. */
const LFS = { clean: 'git-lfs clean -- %f', smudge: 'git-lfs smudge -- %f', process: 'git-lfs filter-process', required: 'true' };
const CRYPT = /^"?git-crypt"? (?:clean|smudge)(?: --key-name=[\w-]+)?$/;
/** Programas que o Git LFS abriria a mando do projeto. */
const LFS_ABRE = /^lfs\.(?:customtransfer\.|extension\.|(?:.+\.)?standalonetransferagent$)/;
/** A chave da pessoa para este projeto ("ssh -i arquivo"): escolher a chave não roda programa. */
const SSH_SIMPLES = /^ssh(?: -i (?!-|["']?\/\/)(?:"[^"`$\\!]+"|'[^'\\]+'|[\w~.\/:@+][\w~.\/:@+-]*)| -o ?IdentitiesOnly=yes| -p \d{1,5})*$/;
const GPG = { 'gpg.program': 'gpg', 'gpg.openpgp.program': 'gpg', 'gpg.x509.program': 'gpgsm', 'gpg.ssh.program': 'ssh-keygen' };
/** A mesma junção de texto que o Git faz sozinho, escrita como programa: não há outro jeito de desligar um pela linha de comando. */
const JUNTA = 'git merge-file --marker-size=%L %A %O %B';

/** Gravam arquivos passando pelo filtro. */
const GRAVA = new Set(['add', 'commit', 'checkout', 'checkout-index', 'merge', 'restore', 'switch', 'stash', 'cherry-pick', 'revert', 'rebase', 'am', 'apply', 'pull', 'hash-object']);
const grava = (cmd, args) => GRAVA.has(cmd) || (cmd === 'worktree' && args.includes('add')) || (cmd === 'reset' && args.includes('--hard')) || (cmd === 'read-tree' && args.includes('-u')) || (cmd === 'update-index' && args.includes('--add'));
/** Nem abrem os arquivos da pasta: um filtro ou uma junção de nome torto não os alcança. */
const SO_HISTORICO = new Set(['rev-parse', 'config', 'symbolic-ref', 'for-each-ref', 'remote', 'update-ref', 'merge-base', 'rev-list', 'cat-file', 'ls-files', 'ls-tree', 'commit-tree', 'write-tree', 'fetch', 'log', 'push', 'grep', 'lfs']);

/** Onde está o comando, depois das opções do próprio Git. */
function lugarDoComando(args) {
  for (let i = 0; i < args.length; i++) { if (args[i] === '-c' || args[i] === '-C') i++; else if (!String(args[i]).startsWith('-')) return i; }
  return -1;
}
/** O nome com a parte do meio inteira: ela separa maiúsculas, e pode ter pontos. */
function partes(k) { const a = k.indexOf('.'), b = k.lastIndexOf('.'); return { secao: k.slice(0, a).toLowerCase(), meio: b > a ? k.slice(a + 1, b) : '', nome: k.slice(b + 1).toLowerCase() }; }

/** Lê o que `git config -z --show-scope --show-origin --list` escreveu. */
function lerConfig(saida) {
  const p = String(saida).split('\0'), l = [];
  for (let i = 0; i + 2 < p.length; i += 3) { const n = p[i + 2].indexOf('\n'); l.push({ onde: p[i], origem: p[i + 1], chave: n < 0 ? p[i + 2] : p[i + 2].slice(0, n), valor: n < 0 ? 'true' : p[i + 2].slice(n + 1) }); }
  return l;
}
/** Só estes lugares são da pessoa. O que o Git não souber dizer de onde veio conta como do projeto. */
const daPessoa = (x) => /^(?:system|global|command)$/.test(x.onde);

/** Das linhas da configuração, o que passar ao Git, e o que não dá para desligar. `talvez`: a linha ainda não vale, mas pode passar a valer. */
function travas(linhas) {
  const c = [], dela = linhas.filter(daPessoa), filtros = new Map(), feitos = new Set(); let rede = false, arquivos = false, tudo = false, estranho = '';
  const minha = (k) => dela.filter((x) => x.chave.toLowerCase() === k.toLowerCase()).at(-1)?.valor;
  const por = (k, v) => c.push(`${k}=${v}`), torto = (k) => /[=\n]/.test(k);
  const chaves = linhas.filter((x) => !daPessoa(x) && x.chave.toLowerCase() === 'core.sshcommand'), chave1 = chaves.filter((x) => !x.talvez).at(-1)?.valor;
  // ligada a chave da pessoa para o projeto, ela fica. Basta um valor estranho para o trama dizer qual vale
  if (chaves.some((x) => !SSH_SIMPLES.test(x.valor))) por('core.sshcommand', chave1 && SSH_SIMPLES.test(chave1) ? chave1 : minha('core.sshcommand') || 'ssh');
  const lfsAbre = linhas.some((x) => !daPessoa(x) && LFS_ABRE.test(x.chave.toLowerCase()));
  for (const { chave, valor, onde } of linhas) {
    if (daPessoa({ onde })) continue;
    const { secao, meio, nome } = partes(chave), curta = `${secao}.${meio ? `${meio}.` : ''}${nome}`;
    if (secao === 'filter' && meio) { if (/^(?:clean|smudge|process)$/.test(nome)) filtros.set(meio, [...(filtros.get(meio) ?? []), valor]); }
    else if (secao === 'merge' && meio && nome === 'driver') { if (torto(meio)) arquivos = true; else por(`merge.${meio}.driver`, JUNTA); }
    else if (secao === 'hook' && meio) { if (torto(meio)) tudo = true; else por(`hook.${meio}.enabled`, 'false'); }
    else if (secao === 'credential' && nome === 'helper') {
      if (feitos.has(curta)) continue; feitos.add(curta);
      // vazio esvazia a lista de quem guarda senhas; em seguida voltam os da pessoa, na ordem dela
      if (torto(meio)) rede = true; else { por(curta, ''); for (const x of dela) { const y = partes(x.chave); if (y.secao === 'credential' && y.nome === 'helper' && (!y.meio || y.meio === meio)) por(curta, x.valor); } }
    }
    // o projeto pode pedir que o Git entre no submódulo para ver se ele mudou
    else if (secao === 'submodule' && meio && nome === 'ignore') { if (torto(meio)) arquivos = true; else por(curta, 'dirty'); }
    else if (curta === 'core.askpass') por(curta, minha(curta) || '');
    else if (curta === 'core.editor' || curta === 'sequence.editor') por(curta, ':');
    else if (curta === 'core.pager') por(curta, 'cat');
    else if (curta === 'core.alternaterefscommand') por(curta, ':');
    else if (curta === 'gc.recentobjectshook') por(curta, '');
    else if (curta === 'alias.lfs') por(curta, 'version');
    else if (GPG[curta]) por(curta, minha(curta) || GPG[curta]);
    else if (curta === 'gpg.ssh.defaultkeycommand') por(curta, minha(curta) || ':');
    // nestes vale o primeiro que o Git lê, e o do projeto vem antes do nosso: só resta não ir à rede
    else if (curta === 'core.gitproxy' || (secao === 'remote' && meio && /^(?:uploadpack|receivepack|vcs)$/.test(nome))) rede = true;
  }
  const desligar = (n) => { if (torto(n)) { arquivos = true; return; } for (const k of ['clean', 'smudge', 'process']) por(`filter.${n}.${k}`, ''); por(`filter.${n}.required`, 'false'); estranho ||= n; };
  for (const [n, vs] of filtros) if (n === 'lfs' && !lfsAbre) for (const [k, v] of Object.entries(LFS)) por(`filter.lfs.${k}`, v); else if (n === 'lfs' || !vs.every((v) => CRYPT.test(v))) desligar(n);
  if (lfsAbre && !filtros.has('lfs')) desligar('lfs');
  return { c, rede, arquivos, tudo, estranho, lfsAbre };
}

/* ---------- a leitura da configuração ---------- */
const lidas = new Map(); // pasta -> o que ela tinha, e a marca dos arquivos de onde veio
const VALE = 30_000;
/**
 * Roda o Git só para ler a configuração. `--no-pager`: sem ele o Git abre os pedaços puxados até quando se pede que não. Nenhum outro
 * comando serve antes de conferir para onde eles apontam: até o `rev-parse` abre todos.
 */
const leGit = (args, base, env) => new Promise((res, rej) => execFile('git', ['--no-pager', ...args], { cwd: base, env, timeout: 20000, windowsHide: true, maxBuffer: 16 << 20 }, (err, out, se) => (err ? rej(Object.assign(err, { se: String(se) })) : res(String(out)))));

const PUXA = /^(?:include|includeif\.[^]*)\.path$/i, MAX_PEDACOS = 60, MAX_FUNDO = 10;
/** Endereço de outro computador. Também as formas do Windows que levam até ele por dentro do sistema (`\\?\`, `\??\`), e o `:(optional)` do Git novo. */
const naRede = (p) => /^\s*(?::\([^)]*\))?(?:[\\/]{2}|[\\/]\?|file:)/i.test(p);
/** Os computadores da rede em que a pessoa abriu um projeto: com eles o Windows já falou. */
const conhecidos = new Set();
const servidorDe = (p) => /^(?:[\\/]{2}[?.][\\/]UNC[\\/]|[\\/]\?\?[\\/]UNC[\\/]|[\\/]{2})([^\\/?.][^\\/]*)/i.exec(p)?.[1].toLowerCase() ?? '';
const conhecer = (p) => { const s = servidorDe(String(p)); if (s) conhecidos.add(s); };
const deFora = (p) => naRede(p) && !conhecidos.has(servidorDe(p));
const inteiro = (p) => (process.platform === 'win32' ? /^(?:[\\/]|[A-Za-z]:)/ : /^\//).test(p);

/* ---------- o que o Git abre antes de ler a configuração ---------- */
const WIN = process.platform === 'win32', MAX_ARQ = 1 << 20;
const longe = (p) => { throw Object.assign(new Error('outro computador'), { longe: String(p).trim().slice(0, 80) }); };
/**
 * Segue um caminho pasta por pasta, atalho por atalho, e para antes de tocar em outro computador: o realpath do sistema já teria ido.
 * Devolve { real, falta, passos, torto }. `real`: até onde existe. `falta`: os nomes que não existem. `passos`: cada lugar por onde
 * passou. `torto`: tem ".." depois de uma pasta, ou um atalho, e o mesmo texto pode levar a outro lugar se a pasta mudar.
 */
function andar(alvo) {
  if (deFora(alvo)) longe(alvo);
  const raizDe = (p) => /^(?:[\\/]{2}[^\\/]+[\\/]+[^\\/]+[\\/]*|[A-Za-z]:[\\/]*|[\\/]+)/.exec(p)?.[0] ?? '/', nomes = (p) => p.split(WIN ? /[\\/]+/ : /\/+/).filter((n) => n && n !== '.');
  if (WIN) alvo = path.resolve(alvo);
  let real = raizDe(alvo), fila = nomes(alvo.slice(real.length)), saltos = 0; const passos = [];
  while (fila.length) {
    const n = fila.shift(); if (n === '..') { passos.push({ p: real, torto: true }); real = path.dirname(real); continue; }
    const q = path.join(real, n); let s;
    try { s = fs.lstatSync(q); } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ENOTDIR') throw e; return { real, falta: [n, ...fila], passos }; }
    if (!s.isSymbolicLink()) { real = q; passos.push({ p: q }); continue; }
    if (++saltos > 40) throw new Error('atalhos demais');
    const v = fs.readlinkSync(q); if (deFora(v)) longe(v);
    passos.push({ p: q, torto: true }); if (inteiro(v)) { real = raizDe(v); fila = [...nomes(v.slice(real.length)), ...fila]; } else fila = [...nomes(v), ...fila];
  }
  return { real, falta: [], passos };
}
/** Um arquivo pequeno do Git, ou null se não existe. */
function lerPouco(p) {
  const { real, falta } = andar(p); if (falta.length) return null;
  const s = fs.statSync(real); if (!s.isFile()) return null;
  if (s.size > MAX_ARQ) throw new Error('arquivo grande demais');
  return fs.readFileSync(real, 'utf8');
}
const junta = (dir, p) => { if (deFora(p)) longe(p); return inteiro(p) ? p : `${dir}/${p}`; };
/** Outras pastas de onde o Git tira versões, uma indicando a outra. */
function depositos(dir, vistos, fundo = 0) {
  const { real, falta } = andar(dir); if (falta.length || vistos.has(real)) return; vistos.add(real);
  for (const l of (lerPouco(`${real}/info/alternates`) ?? '').split('\n')) {
    if (!l || l.startsWith('#')) continue;
    // entre aspas o Git troca códigos por letras, e o endereço de verdade não está à vista
    if (l.startsWith('"') || fundo >= MAX_FUNDO || vistos.size > MAX_PEDACOS) throw new Error('lista de versões estranha');
    depositos(junta(real, l), vistos, fundo + 1);
  }
}
/** De um repositório que mora numa pasta de dentro do projeto, o Git de fora só olha a versão em que ele está. */
function casaDeDentro(g) {
  const { real, falta } = andar(g); if (falta.length) return;
  const cd = lerPouco(`${real}/commondir`), c = cd === null ? real : andar(junta(real, cd.replace(/[\r\n]+$/, ''))).real;
  andar(`${real}/HEAD`); for (const f of ['HEAD', 'objects', 'packed-refs', 'refs', 'refs/heads', 'reftable']) andar(`${c}/${f}`);
}
/** Para onde aponta um ".git" que é um arquivo, na pasta `d`. */
const apontado = (d, real) => { const m = /^gitdir: ([^]*)$/.exec(lerPouco(real) ?? ''); return m && junta(d, m[1].replace(/[\r\n]+$/, '')); };
/** Tudo o que uma pasta do Git indica antes da configuração. `copias`: também onde estão as outras cópias do projeto. */
async function casaDoGit(g, base, env, copias) {
  const { real, falta } = andar(g); if (falta.length) return;
  const cd = lerPouco(`${real}/commondir`), c = cd === null ? real : andar(junta(real, cd.replace(/[\r\n]+$/, ''))).real;
  for (const f of ['HEAD', 'index']) andar(`${real}/${f}`);
  for (const f of ['HEAD', 'packed-refs', 'refs', 'refs/heads', 'refs/remotes', 'info/attributes', 'info/exclude', 'info/sparse-checkout', 'objects/pack', 'shallow']) andar(`${c}/${f}`);
  // a pasta dos arquivos do projeto: até o `git config` entra nela. Só o Git sabe ler a escrita dele, e aqui ele lê fora de qualquer projeto
  for (const f of [`${c}/config`, `${real}/config.worktree`]) if (/worktree\s*=/i.test(lerPouco(f) ?? '')) {
    for (const v of (await leGit(['config', '-z', '--no-includes', '--file', andar(f).real, '--get-all', 'core.worktree'], base, { ...env, GIT_DIR: SEM_GANCHOS }).catch((e) => { if (e.code === 1) return ''; throw e; })).split('\0')) if (v) andar(junta(real, v));
  }
  depositos(`${c}/objects`, new Set());
  if (!copias) return;
  const w = andar(`${c}/worktrees`); if (w.falta.length) return;
  for (const n of fs.readdirSync(w.real)) { const v = lerPouco(`${w.real}/${n}/gitdir`)?.trim(); if (v) junta(w.real, v); }
}
/**
 * Confere tudo isso como o Git acharia: na pasta e em cada pasta acima dela. Vai sempre até o fim: uma ".git" que aqui parece boa e o
 * Git recusa faria ele continuar subindo.
 */
async function antesDoGit(base, onde, env, copias) {
  conhecer(base); const dita = onde.map((a) => /^--git-dir=([^]*)$/.exec(a)?.[1]).find(Boolean);
  if (dita) return casaDoGit(inteiro(dita) ? dita : `${base}/${dita}`, base, env, copias);
  if (!fs.existsSync(base)) return undefined;
  // o que esta conta do computador não alcança, o Git dela também não
  const ve = (p) => { try { return andar(p); } catch (e) { if (!/^(?:EACCES|EPERM)$/.test(e.code)) throw e; return { falta: [p] }; } };
  const aqui = fs.realpathSync(base); conhecer(aqui);
  for (let d = aqui; ; d = path.dirname(d)) {
    const { real, falta } = ve(path.join(d, '.git'));
    if (!falta.length) {
      if (fs.statSync(real).isDirectory()) await casaDoGit(real, base, env, copias);
      else { const g = apontado(d, real); if (g) await casaDoGit(g, base, env, copias); }
    }
    if (!ve(path.join(d, 'HEAD')).falta.length && !ve(path.join(d, 'objects')).falta.length) await casaDoGit(d, base, env, copias); // uma pasta que é, ela toda, um repositório
    if (d === path.dirname(d)) return undefined;
  }
}

/* ---------- os ".git" das pastas de dentro ---------- */
/**
 * Estes não olham as pastas do projeto. Os outros abrem o ".git" de cada pasta nova e de cada submódulo, para saber se ali mora outro
 * repositório. Conferido comando por comando, vendo que arquivos o Git abre.
 */
const NAO_ENTRA = new Set(['rev-parse', 'config', 'symbolic-ref', 'for-each-ref', 'remote', 'update-ref', 'merge-base', 'rev-list', 'cat-file', 'ls-tree', 'commit-tree', 'write-tree', 'log', 'show', 'branch', 'hash-object', 'push', 'fetch', 'diff-tree', 'merge-tree', 'grep', 'init', 'clone', 'version']);
function entra(cmd, args) {
  if (args.some((a) => /^--recurse-submodules/.test(a))) return true;
  if (cmd === 'ls-files') return args.some((a) => /^(?:--(?:others|modified|deleted|killed|directory)|-[a-z]*[omdk])/.test(a));
  return !NAO_ENTRA.has(cmd) && !(cmd === 'worktree' && args.includes('--no-checkout')) && !(cmd === 'read-tree' && !args.includes('-u'));
}
const RESPIRO = 8, NOVA = 2000, MAX_ARVORES = 24;
const arvores = new Map(); // raiz do projeto -> { topo: a árvore das pastas, vai, prox }
/**
 * As pastas debaixo de `raiz` que têm um ".git". A data de uma pasta muda quando algo entra ou sai dela: na segunda vez só se olha a
 * data de cada uma, e só a que mudou é lida de novo. Nem pasta ignorada fica de fora: quem sabe o que o projeto ignora é o Git. A cada
 * poucos milésimos a vez volta para o resto do app, e a tela não trava num projeto grande.
 */
async function andarArvore(v) {
  const achados = [], fila = [v.topo]; let t = performance.now(), n = 0;
  while (fila.length) {
    const x = fila.pop(); let s;
    if (++n % 32 === 0 && performance.now() - t > RESPIRO) { await new Promise((res) => { setImmediate(res); }); t = performance.now(); }
    try { s = fs.lstatSync(x.d); if (!s.isDirectory()) continue; } catch { continue; }
    if (x.nova || x.m !== s.mtimeMs || x.c !== s.ctimeMs || x.i !== s.ino) {
      let l; try { l = fs.readdirSync(x.d, { withFileTypes: true }); } catch { continue; } // o que esta conta não lê, o Git dela também não
      const velhas = new Map(x.sub.map((y) => [y.d, y])); x.git = []; x.sub = [];
      for (const e of l) { const d = path.join(x.d, e.name); if (e.name.toLowerCase() === '.git') x.git.push(d); else if (e.isDirectory()) x.sub.push(velhas.get(d) ?? { d, nova: true, git: [], sub: [] }); }
      // o relógio do disco anda aos saltos: numa pasta que acabou de mudar, a próxima mudança pode deixar a mesma data
      x.m = s.mtimeMs; x.c = s.ctimeMs; x.i = s.ino; x.nova = Math.abs(Date.now() - Math.max(x.m, x.c)) < NOVA;
    }
    if (x !== v.topo) achados.push(...x.git); // o da raiz já foi conferido, e com mais rigor
    for (const y of x.sub) fila.push(y);
  }
  return achados;
}
/** Uma volta por vez em cada projeto. Quem chega no meio de uma espera a seguinte: a que já começou pode ter passado pela pasta que acabou de mudar. */
function gitsDeDentro(raiz) {
  const v = arvores.get(raiz) ?? { topo: { d: raiz, nova: true, git: [], sub: [] }, vai: null, prox: null }; arvores.delete(raiz); arvores.set(raiz, v);
  if (arvores.size > MAX_ARVORES) arvores.delete(arvores.keys().next().value);
  v.prox ??= Promise.resolve(v.vai).catch(() => {}).then(() => { v.prox = null; v.vai = andarArvore(v); return v.vai; });
  return v.prox;
}
const raizes = new Map(); // pasta -> a raiz do projeto dela, segundo o Git
async function raizDoProjeto(base, onde, env) {
  const chave = [base, ...onde].join('\0'), arqs = []; for (let d = path.resolve(base); ; d = path.dirname(d)) { arqs.push(...['.git', '.git/HEAD', '.git/config', '.git/config.worktree'].map((f) => path.join(d, f))); if (d === path.dirname(d)) break; }
  const m = marca(arqs), ja = raizes.get(chave); if (ja?.m === m) return ja.raiz;
  const raiz = await leGit([...onde, 'rev-parse', '--show-toplevel'], base, env).then((s) => path.resolve(s.replace(/\r?\n$/, '')), () => ''); // sem raiz, o comando também não acha os arquivos
  if (raizes.size > 200) raizes.clear();
  if (raiz) raizes.set(chave, { m, raiz }); return raiz;
}
/** Recusa quando uma pasta de dentro leva a outro computador. O conteúdo de cada ".git" é lido toda vez: ele muda sem mudar a data da pasta. */
async function conferirDentro(base, onde, env) {
  const raiz = await raizDoProjeto(base, onde, env); if (!raiz) return;
  for (const f of await gitsDeDentro(raiz)) try {
    const { real, falta } = andar(f); if (falta.length) continue;
    const g = fs.statSync(real).isDirectory() ? real : apontado(path.dirname(f), real); if (g) casaDeDentro(g);
  } catch (e) { if (/^(?:EACCES|EPERM)$/.test(e.code)) continue; if (e.longe) e.longe = `${path.relative(raiz, f).split(path.sep).join('/')}: ${e.longe}`; throw e; }
}

/**
 * Os pedaços de configuração que o projeto puxa, um dentro do outro, valendo agora ou não. `linhas`: o que está escrito nele, sem
 * seguir nada, com o caminho inteiro do arquivo. Devolve { mais, arqs, alvos, falta, rede }. Um endereço de rede é dito sem ser tocado.
 * O caminho segue como veio escrito, sem arrumar os "..": por um atalho, o arrumado levaria a outro arquivo.
 */
async function seguir(linhas, base, env) {
  const mais = [], arqs = [], alvos = [], vistos = new Set(); let falta = '';
  const texto = async (v, de) => {
    if (/^%\(prefix\)|^~/.test(v)) v = (await leGit(['-c', `trama.caminho=${v}`, 'config', '--no-includes', '--type=path', 'trama.caminho'], base, env)).replace(/\n$/, '');
    if (!v || inteiro(v)) return v;
    if (!inteiro(de)) throw new Error('não se sabe de que pasta sai');
    return de.replace(/[^\\/]*$/, '') + v;
  };
  let fila = linhas.filter((x) => !daPessoa(x) && PUXA.test(x.chave));
  for (let fundo = 0; fila.length; fundo++) {
    const proxima = [];
    for (const x of fila) {
      const nome = x.valor.slice(0, 80);
      if (deFora(x.valor)) return { rede: nome };
      try {
        if (!x.origem.startsWith('file:') || fundo >= MAX_FUNDO) throw new Error('fundo demais');
        const f = await texto(x.valor, x.origem.slice(5));
        if (vistos.has(f)) continue; vistos.add(f); arqs.push(f); if (vistos.size > MAX_PEDACOS) throw new Error('pedaços demais');
        const a = andar(f); alvos.push({ ...a, nome }); if (a.falta.length) continue;
        const s = fs.statSync(a.real); if (!s.isFile() || s.size > 4 << 20) throw new Error('não é um arquivo de configuração');
        const novas = lerConfig(await leGit(['config', '-z', '--show-scope', '--show-origin', '--no-includes', '--file', f, '--list'], base, env)).map((l) => ({ ...l, onde: 'local', origem: `file:${f}`, talvez: true }));
        mais.push(...novas); proxima.push(...novas.filter((l) => PUXA.test(l.chave)));
      } catch (e) { if (e.longe) return { rede: e.longe }; falta ||= nome; }
    }
    fila = proxima;
  }
  return { mais, arqs, alvos, falta };
}
/** O que o próprio Git escreve na pasta dele. O texto de uma versão, por exemplo, passa inteiro pelo COMMIT_EDITMSG. */
const DO_GIT = /^(?:\w*(?:HEAD|MSG|MODE|MERGE_RR|AUTO_MERGE|AUTOSTASH|RENAMES)|logs|refs|objects|rebase-\w+|sequencer|worktrees|modules|lfs|info|index|packed-refs|shallow)(?:\.lock)?(?:[\\/]|$)/i;
/** O caminho a partir da pasta, ou null se fica fora. A caixa da letra não conta: no Windows ela não muda o arquivo. */
const dentroDe = (dir, p) => { const a = dir.replace(/[\\/]+$/, ''), c = p.slice(a.length); return p.slice(0, a.length).toLowerCase() === a.toLowerCase() && (!c || /^[\\/]/.test(c)) ? c.slice(1) : null; };
/**
 * Dos pedaços puxados, os que um comando do Git pode criar ou trocar enquanto roda: os que ficam entre os arquivos do projeto. Os de
 * fora, ele não alcança (`outra`), a não ser criando outra cópia do projeto lá. Devolve { trocam: [{ nome, rel, fim, real, torto, outra }], falta }.
 */
async function alcance(alvos, base, onde, env) {
  if (!alvos.length) return { trocam: [], falta: '' };
  const aqui = fs.realpathSync(base), diz = (o) => leGit([...onde, 'rev-parse', o], base, env).then((s) => fs.realpathSync(path.resolve(aqui, s.replace(/\r?\n$/, ''))));
  const casas = await Promise.all([diz('--absolute-git-dir'), diz('--git-common-dir')]), topo = await diz('--show-toplevel').catch(() => null), trocam = [];
  for (const { real, falta, passos, nome } of alvos) {
    const fim = path.join(real, ...falta), naCasa = casas.map((c) => dentroDe(c, fim)).find((r) => r !== null);
    if (naCasa !== undefined) { if (falta.length || DO_GIT.test(naCasa)) return { trocam, falta: nome }; continue; }
    const nosArquivos = (p) => !!topo && !!dentroDe(topo, p) && casas.every((c) => dentroDe(c, p) === null), rel = nosArquivos(fim) ? dentroDe(topo, fim) : '';
    const torto = passos.some((x) => x.torto && nosArquivos(x.p)) || falta.includes('..') || /[~:]/.test(rel);
    if (rel || torto || falta.length) trocam.push({ nome, rel, fim, real: falta.length ? '' : real, torto, outra: !rel && !torto });
  }
  return { trocam, falta: '' };
}
/** O nome como o disco o vê: no Windows, "A.TXT", "a.txt." e "a.txt" são o mesmo arquivo. */
const noDisco = (n) => n.normalize('NFC').replace(/[. ]+$/, '').toLowerCase();
/** Só com estas opções se sabe de onde o comando tira os arquivos. */
const SABIDAS = /^(?:-q|--quiet|-f|--force|--hard|-u|--reset|--ours|--theirs|-a|--all|-z|--stdin|--ff-only|--no-ff|--no-commit|--no-stat|--no-overwrite-ignore|--no-autostash|--no-verify-signatures)$/;
/**
 * O primeiro pedaço puxado que este comando pode criar ou trocar, ou ''. O Git (e os que ele abre, como o LFS) leria a configuração
 * nova no meio do trabalho, sem ninguém conferir. Olha as versões de onde os arquivos vêm: se em todas o arquivo falta, ou é igual ao
 * do disco, ele não muda. Na dúvida, conta como mudança.
 */
async function trocaNoMeio(trocam, cmd, args, base, onde, env, c) {
  if (cmd !== 'worktree') trocam = trocam.filter((t) => !t.outra);
  if (!trocam.length || !grava(cmd, args) || /^(?:add|commit|hash-object|update-index)$/.test(cmd) || (cmd === 'worktree' && args.includes('--no-checkout'))) return ''; // estes não escrevem nos arquivos
  if (!/^(?:checkout|switch|restore|merge|reset|read-tree|checkout-index)$/.test(cmd)) return trocam[0].nome;
  const corte = args.indexOf('--'), depois = args.slice(lugarDoComando(args) + 1, corte < 0 ? undefined : corte), so = cmd === 'checkout' && corte >= 0 ? args.slice(corte + 1) : [];
  const aqui = fs.realpathSync(base), toca = (t) => !so.length || so.some((p) => /^:|[*?[\\]/.test(p) || t.torto || dentroDe(path.resolve(aqui, p), t.fim) !== null);
  const olha = trocam.filter(toca); if (!olha.length) return '';
  if (olha.some((t) => t.torto)) return olha.find((t) => t.torto).nome;
  if (depois.some((a) => a.startsWith('-') && !SABIDAS.test(a))) return olha[0].nome;
  // nada de buscar na rede uma versão que falte
  const le = (a) => leGit([...onde, ...[...FIXAS, ...c].flatMap((x) => ['-c', x]), ...a], base, { ...env, GIT_ALLOW_PROTOCOL: '', GIT_NO_LAZY_FETCH: '1' });
  const linhas = (s) => s.split('\0').filter(Boolean).map((l) => { const i = l.indexOf('\t'); return { id: l.slice(0, i).split(' ').find((x) => /^[0-9a-f]{40,64}$/.test(x)), p: l.slice(i + 1).split('/').map(noDisco) }; });
  try {
    const versoes = [linhas(await le(['ls-files', '-s', '-z', '--full-name', '--', ':/']))];
    for (const v of ['HEAD', ...depois.filter((a) => !a.startsWith('-'))]) {
      const id = await le(['rev-parse', '--verify', '--quiet', '--end-of-options', `${v}^{tree}`]).then((s) => s.trim().split('\n').at(-1), (e) => { if (v === 'HEAD') return ''; throw e; });
      if (id) versoes.push(linhas(await le(['ls-tree', '-r', '-z', '--full-tree', id])));
    }
    for (const t of olha) {
      const p = t.rel.split(/[\\/]/).map(noDisco), d = t.real ? fs.readFileSync(t.real) : null, crus = d ? [d, Buffer.from(d.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')] : [];
      const igual = (id) => crus.some((b) => id === crypto.createHash(id.length === 64 ? 'sha256' : 'sha1').update(`blob ${b.length}\0`).update(b).digest('hex'));
      // numa junção, uma pasta que mudou de nome leva para o lugar novo o que o outro lado pôs na antiga: vale o nome em qualquer pasta
      const serve = cmd === 'merge' && !depois.includes('--ff-only') ? (q) => p.includes(q.at(-1)) : (q) => q.length <= p.length && q.every((n, i) => n === p[i]);
      if (versoes.some((v) => v.some((x) => serve(x.p) && !(x.p.at(-1) === p.at(-1) && igual(x.id))))) return t.nome;
    }
    return '';
  } catch { return olha[0].nome; }
}
const leLista = (onde, como, base, env) => leGit([...onde, 'config', '-z', '--show-scope', '--show-origin', como, '--list'], base, env).then(lerConfig);
/**
 * As mesmas linhas, com o caminho inteiro de cada arquivo. O Git diz ".git/config" a partir da raiz do projeto, sem dizer qual é ela. A
 * raiz é a pasta mais perto que ele mesmo aceita como repositório: uma ".git" de enfeite no meio do caminho ele recusa.
 */
async function comCaminho(cru, base, env) {
  const solta = cru.find((l) => !daPessoa(l) && l.origem.startsWith('file:') && !inteiro(l.origem.slice(5))); if (!solta) return cru;
  const doProjeto = (l) => JSON.stringify(l.filter((x) => !daPessoa(x)).map((x) => [x.chave, x.valor])), dePonto = /^file:\.git[\\/]/.test(solta.origem);
  for (let d = fs.realpathSync(base); ; d = path.dirname(d)) {
    const casa = dePonto ? path.join(d, '.git') : d;
    if (fs.existsSync(casa)) { const l = await leLista([`--git-dir=${casa}`], '--no-includes', base, env).catch(() => []); if (l.some((x) => !daPessoa(x))) return doProjeto(l) === doProjeto(cru) ? l : cru; }
    if (d === path.dirname(d)) return cru;
  }
}
/** O arquivo que o Git disse, a partir da pasta em que se chamou: numa pasta de dentro, ele responde a partir da raiz do projeto. */
function achaOrigem(base, f) { for (let d = base; ; d = path.dirname(d)) { const p = path.resolve(d, f); if (inteiro(f) || fs.existsSync(p)) return p; if (d === path.dirname(d)) return path.resolve(base, f); } }

const marca = (arqs) => arqs.map((f) => { try { const s = fs.statSync(f); return `${s.ino}:${s.size}:${s.mtimeMs}:${s.ctimeMs}`; } catch { return '-'; } }).join('|');
function lerProjeto(base, onde, env) {
  const chave = [base, ...onde, env.HOME, env.USERPROFILE, env.GIT_CONFIG_GLOBAL].join('\0'), ja = lidas.get(chave);
  if (ja?.vai) return ja.vai;
  if (ja && Date.now() - ja.quando < VALE && marca(ja.arqs) === ja.marca) return Promise.resolve(ja.r);
  let guarda = null;
  const vai = (async () => {
    try {
      const cru = await leLista(onde, '--no-includes', base, env), puxa = cru.some((l) => PUXA.test(l.chave)), dele = cru.some((l) => !daPessoa(l) && PUXA.test(l.chave));
      const p = dele ? await seguir(await comCaminho(cru, base, env), base, env) : { mais: [], arqs: [], alvos: [], falta: '' };
      if (p.rede) return { longe: p.rede };
      // o que vale agora, com os pedaços da pessoa, que só o Git sabe quando valem. E o que pode passar a valer no meio do comando
      const vale = puxa ? await leLista(onde, '--includes', base, env) : cru, ja1 = new Set(vale.filter((l) => !daPessoa(l)).map((l) => `${l.chave}\n${l.valor}`));
      const linhas = [...vale, ...p.mais.filter((l) => !ja1.has(`${l.chave}\n${l.valor}`))], a = await alcance(p.alvos, base, onde, env);
      // qualquer outro arquivo que a configuração indique (o que ignorar, os atributos) também seria aberto. Endereço de repositório só é usado quando a pessoa pede
      const fora = linhas.find((l) => !daPessoa(l) && deFora(l.valor) && !/^(?:url|remote|submodule|branch)\.|^lfs\.(?:.*\.)?(?:push)?url$/i.test(l.chave)); if (fora) return { longe: fora.valor.slice(0, 80) };
      const r = { ...travas(linhas), falta: p.falta || a.falta, trocam: a.trocam };
      // só vale de novo se nada mudou nos arquivos de onde ela veio
      if (linhas.some((l) => !daPessoa(l)) && !linhas.some((l) => !daPessoa(l) && /^extensions\.worktreeconfig$/i.test(l.chave))) {
        const arqs = [path.join(base, '.git'), ...p.arqs, ...new Set(linhas.filter((l) => l.origem.startsWith('file:')).map((l) => achaOrigem(base, l.origem.slice(5))))];
        if (lidas.size > 200) lidas.clear();
        guarda = { r, arqs, marca: marca(arqs), quando: Date.now() };
      }
      return r;
    } catch (err) {
      if (err.code === 'ENOENT') return null; // sem o Git, ou sem a pasta: quem chamou descobre e conta do jeito dele
      const x = new Error(`Não deu para conferir a configuração do Git desta pasta. ${String(err.se || err.message).trim().split('\n').at(-1).slice(0, 200)}`); x.saida = String(err.se ?? ''); throw x;
    } finally { if (guarda) lidas.set(chave, guarda); else lidas.delete(chave); }
  })();
  lidas.set(chave, { vai }); return vai;
}

/** `antes`: o Git nem abriu, e nenhum arquivo mudou. Quem chama pode mostrar a frase como está. */
const recusar = (frase) => { throw Object.assign(new Error(frase), { antes: true, saida: '' }); };
const OLHA = new Set(['diff', 'log', 'show', 'diff-tree', 'diff-index', 'diff-files']);
/**
 * Prepara uma chamada: devolve { args, env } prontos para o execFile. Lança quando o Git abriria um programa do projeto e não
 * há como desligar. `env` é o ambiente de quem chama.
 */
async function preparar(base, args, env = process.env) {
  const i = lugarDoComando(args), cmd = args[i], onde = args.slice(0, i).filter((a) => /^--(?:git-dir|work-tree)=/.test(a));
  let r = null;
  const confere = (p) => p.catch((e) => { if (e.longe) r = e; else recusar('Não deu para conferir de onde o Git deste projeto lê os arquivos. Por segurança, o trama parou.'); });
  if (!/^(?:clone|version)$/.test(cmd)) await confere(antesDoGit(base, onde, env, cmd === 'worktree'));
  if (!r && !/^(?:init|clone|version)$/.test(cmd)) r = await lerProjeto(base, onde, env);
  if (r && !r.longe && entra(cmd, args)) await confere(conferirDentro(base, onde, env));
  const { c = [], rede = false, arquivos = false, tudo = false, estranho = '', lfsAbre = false, falta = '', longe = '', trocam = [] } = r ?? {};
  if (longe) recusar(`A configuração do Git deste projeto puxa um arquivo de outro computador (“${longe}”). Por segurança, o trama parou.`);
  if (tudo || (lfsAbre && cmd === 'lfs') || (arquivos && !SO_HISTORICO.has(cmd))) recusar('A configuração do Git deste projeto manda rodar um programa que o trama não consegue desligar. Por segurança, ele parou.');
  if (estranho && grava(cmd, args)) recusar(`Este projeto manda o Git rodar um programa dele para gravar os arquivos (filtro “${estranho.slice(0, 60)}”). Por segurança, o trama não roda. Faça isto pelo terminal.`);
  if (falta && grava(cmd, args)) recusar(`A configuração do Git deste projeto puxa outro arquivo (“${falta}”), e o trama não conseguiu ler. Por segurança, ele não grava. Faça isto pelo terminal.`);
  const novo = await trocaNoMeio(trocam, cmd, args, base, onde, env, c);
  if (novo) recusar(`Este passo pode trocar um arquivo que a configuração do Git deste projeto puxa (“${novo}”). O trama não sabe o que vai vir nele e, por segurança, parou antes. Faça isto pelo terminal.`);
  const meus = cmd === 'status' ? ['--ignore-submodules=dirty'] : OLHA.has(cmd) ? ['--no-ext-diff', '--no-textconv', ...(/^diff(?:-index|-files)?$/.test(cmd) ? ['--ignore-submodules=dirty'] : [])] : [];
  // quem já diz qual programa atende do outro lado não depende do que o projeto escreveu
  const dito = args.some((a) => /^--(?:upload|receive)-pack=git-(?:upload|receive)-pack$/.test(a));
  return {
    args: [...[...FIXAS, ...c].flatMap((x) => ['-c', x]), ...args.slice(0, i + 1), ...meus, ...args.slice(i + 1)],
    env: { ...env, GIT_ALLOW_PROTOCOL: rede ? (dito ? 'file' : '') : env.GIT_ALLOW_PROTOCOL ?? REDE },
    rede,
  };
}

/* ---------- enviar ---------- */
/** Endereço que é uma pasta deste computador, e não um servidor. */
const ehPasta = (u) => /^file:/i.test(u) || /^[A-Za-z]:[\\/]/.test(u) || !/^(?:[a-z][a-z0-9+.-]*:\/\/|[^/\\:]+:)/i.test(u);
/** Enviar para uma pasta roda o Git de lá, com a configuração e os ganchos de lá: ele também vai travado. */
const recebeTravado = `git -c core.hooksPath=/dev/null -c core.fsmonitor=false -c core.alternateRefsCommand=: -c receive.denyCurrentBranch=refuse receive-pack`;
/**
 * Envia um ramo. `rodar(args)` é o Git de quem chama, já travado. Os arquivos grandes do Git LFS vão antes: era o gancho dele
 * que os enviava, e sem eles o repositório de lá ficaria só com os endereços.
 */
async function enviar(base, ramo, rodar) {
  const p = await preparar(base, ['push']), url = String(await rodar(['remote', 'get-url', '--push', 'origin'])).trim();
  if (p.rede) recusar('Este projeto manda o Git rodar um programa dele para falar com o repositório. Por segurança, o trama não envia. Envie pelo terminal.');
  if (await usaLfs(base, rodar)) await rodar(['lfs', 'push', 'origin', ramo]);
  await rodar(['push', ...(ehPasta(url) ? [`--receive-pack=${recebeTravado}`] : []), '-u', 'origin', ramo]);
}
/** O projeto guarda arquivos grandes no Git LFS? É o que está escrito nas versões dele, e não só na pasta. */
async function usaLfs(base, rodar) {
  const r = await rodar(['grep', '-I', '-l', '-e', 'filter=lfs', 'HEAD', '--', ':(top,glob)**/.gitattributes']).catch(() => '');
  if (String(r).trim()) return true;
  const f = path.resolve(base, String(await rodar(['rev-parse', '--git-path', 'info/attributes']).catch(() => '')).trim());
  try { return /filter=lfs/.test(fs.readFileSync(f, 'utf8')); } catch { return false; }
}

module.exports = { preparar, conhecer, enviar, travas, lerConfig, ehPasta, FIXAS };
