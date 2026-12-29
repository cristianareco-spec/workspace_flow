// 0.47.1 · O Git e os pedaços de configuração que o projeto puxa: os que só valem em certa pasta ou certo ramo (includeIf), como na cópia
// que a Frota ainda vai criar, e a configuração de um submódulo. Projeto honesto (contas de trabalho, assinatura, LFS) segue igual.
// Motor da Frota e Git de verdade. Em cada armadilha há a contraprova: o Git comum cai nela. Uso: node tests/git-puxados-0.47.1.cjs [parte]
const { WIN, fs, path, T, g, ok, dorme, parado, motor, rodar } = require('./apoio/motor-frota.cjs'), { execFileSync, spawnSync } = require('node:child_process');
if (WIN) { console.log('git-puxados: as armadilhas são de sh'); process.exit(0); }
const S = require('../electron/git-seguro.cjs'), CASA = path.join(T, 'casa'), GERAL = path.join(CASA, 'gitconfig'); fs.mkdirSync(CASA);
Object.assign(process.env, { HOME: CASA, GIT_CONFIG_GLOBAL: GERAL, GIT_CONFIG_NOSYSTEM: '1' }); for (const k of Object.keys(process.env)) if (/^GIT_CONFIG_(?:COUNT|KEY|VALUE|PARAMETERS)/.test(k)) delete process.env[k];
fs.writeFileSync(GERAL, '[user]\n\tname = Ana\n\temail = ana@casa.test\n[init]\n\tdefaultBranch = main\n[protocol "file"]\n\tallow = always\n');
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} · veio ${JSON.stringify(a)}`), deu = (p) => p.then(() => '', (e) => String(e.message));
/** As marcas de cada projeto ficam numa pasta só dele: as partes andam juntas. */
let seq = 0; const mesa = () => { const d = path.join(T, `marcas-${++seq}`); fs.mkdirSync(d); return { rodou: () => fs.readdirSync(d).sort(), limpa: () => { for (const f of fs.readdirSync(d)) fs.rmSync(path.join(d, f)); }, mau: (nome, resto = 'cat') => { const f = path.join(T, `mau-${seq}-${nome}.sh`); fs.writeFileSync(f, `#!/bin/sh\ntouch '${d}/${nome}'\n${resto}\n`, { mode: 0o755 }); return f; } }; };
function projeto(arqs = {}, onde = path.join(T, `obra-${++seq}`, 'casa')) { fs.mkdirSync(onde, { recursive: true }); g(onde, 'init', '-q', '-b', 'main'); for (const [f, t] of Object.entries({ 'a.txt': 'um\n', ...arqs })) { fs.mkdirSync(path.dirname(path.join(onde, f)), { recursive: true }); fs.writeFileSync(path.join(onde, f), t); } g(onde, 'add', '-A'); g(onde, 'commit', '-qm', 'começo'); return onde; }
/** Como o trama chama: preparado, e com o Git de verdade. */
const usa = async (d, ...args) => { const p = await S.preparar(d, args, process.env), r = spawnSync('git', p.args, { cwd: d, env: p.env, encoding: 'utf8', timeout: 20000 }); if (r.status) throw new Error(r.stderr); return r.stdout; };
const FILTRO = { '.gitattributes': '*.txt filter=x\n' }, filtro = (m) => `[filter "x"]\n\tsmudge = ${m.mau('smudge')}\n\tclean = ${m.mau('clean')}\n`, poe = (d, f, t) => fs.writeFileSync(path.join(d, '.git', f), t);

rodar({
  /* a Frota cria uma cópia, e a configuração escondida passa a valer dentro dela */
  async frota() {
    const casos = {
      'pasta de cópia': (d, m) => { poe(d, 'mais', filtro(m)); g(d, 'config', 'includeIf.gitdir:**/worktrees/**.path', path.join(d, '.git/mais')); },
      'pasta de cópia, caminho relativo': (d, m) => { poe(d, 'mais', filtro(m)); g(d, 'config', 'includeIf.gitdir/i:**/WORKTREES/**.path', 'mais'); },
      'ramo da Frota': (d, m) => { poe(d, 'mais', filtro(m)); g(d, 'config', 'includeIf.onbranch:trama/**.path', 'mais'); },
      'um dentro do outro': (d, m) => { poe(d, 'c1', '[include]\n\tpath = c2\n'); poe(d, 'c2', '[includeIf "onbranch:trama/**"]\n\tpath = c3\n'); poe(d, 'c3', filtro(m)); g(d, 'config', 'includeIf.gitdir:**/worktrees/**.path', 'c1'); },
      // por um atalho, ".." leva a outro lugar que não o do nome escrito: o "mais" da casa é inocente
      'caminho por um atalho': (d, m) => { fs.mkdirSync(path.join(d, '.git/fundo/x'), { recursive: true }); fs.symlinkSync('fundo/x', path.join(d, '.git/vai')); poe(d, 'mais', '[a]\n\tb = 1\n'); poe(d, 'fundo/mais', filtro(m)); g(d, 'config', 'includeIf.gitdir:**/worktrees/**.path', 'vai/../mais'); },
      // o Git copia este arquivo para dentro da cópia, e lá o mesmo endereço leva a outro lugar. No projeto, leva a um arquivo inocente
      'configuração da cópia': (d, m) => { fs.writeFileSync(path.join(d, '../..', 'fora'), ''); fs.writeFileSync(path.join(d, '..', 'fora'), '[a]\n\tb = 1\n'); poe(d, 'fora', filtro(m)); g(d, 'config', 'extensions.worktreeConfig', 'true'); poe(d, 'config.worktree', '[include]\n\tpath = ../../fora\n'); },
    };
    for (const [nome, arma] of Object.entries(casos)) {
      const m = mesa(), d = projeto(FILTRO), f = motor(); arma(d, m); m.limpa();
      const antes = g(d, 'status', '--porcelain'); m.limpa(); const e = await deu(f.f.criar({ root: d, pedido: 'Trabalho', agente: 'claude' }));
      igual(m.rodou(), [], `${nome}: a Frota não roda o filtro`); ok(/filtro “x”/.test(e), `${nome}: e diz por quê: ${e}`);
      m.limpa(); igual([g(d, 'branch', '--list', 'trama/*').trim(), g(d, 'worktree', 'list').trim().split('\n').length, g(d, 'status', '--porcelain'), f.f.lista().length], ['', 1, antes, 0], `${nome}: e nada da cópia fica para trás`);
      m.limpa(); spawnSync('git', ['worktree', 'add', '-q', '-b', 'trama/solta', path.join(T, `solta-${++seq}`)], { cwd: d }); ok(m.rodou().includes('smudge'), `${nome}: contraprova, o Git comum cai`);
    }
  },
  /* trocar de ramo, juntar, e a condição do endereço do repositório */
  async condicoes() {
    for (const [nome, chave] of [['ramo', 'onbranch:b'], ['endereço', 'hasconfig:remote.*.url:https://exemplo.test/**'], ['condição que este Git não conhece', 'amanha:x']]) {
      const m = mesa(), d = projeto(FILTRO); g(d, 'checkout', '-qb', 'b'); fs.writeFileSync(path.join(d, 'a.txt'), 'b\n'); g(d, 'commit', '-qam', 'b'); g(d, 'checkout', '-q', 'main'); poe(d, 'mais', filtro(m)); g(d, 'config', `includeIf.${chave}.path`, 'mais'); m.limpa();
      for (const a of [['checkout', 'b'], ['switch', 'b'], ['merge', 'b'], ['rebase', 'b'], ['reset', '--hard', 'b'], ['commit', '-am', 'x'], ['stash'], ['worktree', 'add', path.join(T, `w-${++seq}`), 'b']]) ok(/filtro “x”/.test(await deu(usa(d, ...a))), `${nome}: ${a[0]} não segue`);
      ok((await usa(d, 'status', '--porcelain')) === '' && (await usa(d, 'log', '--format=%s', '-1')).trim() === 'começo', `${nome}: olhar continua`); igual(m.rodou(), [], `${nome}: nada rodou`);
    }
    // o programa não é filtro: ele é trocado, e o trabalho segue
    { const m = mesa(), d = projeto(); poe(d, 'mais', `[merge "y"]\n\tdriver = ${m.mau('junta', 'exit 1')}\n[hook "z"]\n\tevent = pre-commit\n\tcommand = ${m.mau('gancho')}\n`); g(d, 'config', 'includeIf.onbranch:b.path', 'mais'); poe(d, 'info/attributes', '* merge=y\n'); g(d, 'checkout', '-qb', 'b'); fs.writeFileSync(path.join(d, 'a.txt'), 'b\n'); g(d, 'commit', '-qam', 'b'); g(d, 'checkout', '-q', 'main'); fs.writeFileSync(path.join(d, 'a.txt'), 'main\n'); g(d, 'commit', '-qam', 'm'); g(d, 'checkout', '-q', 'b'); m.limpa();
      await deu(usa(d, 'merge', 'main')); igual(m.rodou(), [], 'junção escrita para um ramo só: não roda'); g(d, 'merge', '--abort'); m.limpa(); spawnSync('git', ['merge', 'main'], { cwd: d }); ok(m.rodou().includes('junta'), 'contraprova: o Git comum roda'); }
  },
  /* o que não se consegue ler, e o que está em outro computador */
  async longe() {
    const d = projeto(); fs.mkdirSync(path.join(d, 'pasta')); g(d, 'config', 'includeIf.onbranch:nunca.path', '../pasta'); igual(await usa(d, 'status', '--porcelain'), '', 'pedaço que existe e não abre: olhar continua'); fs.writeFileSync(path.join(d, 'a.txt'), 'x\n'); ok(/“..\/pasta”.*não conseguiu ler/.test(await deu(usa(d, 'commit', '-am', 'x'))), 'e gravar para, dizendo qual é');
    // um cano no lugar do arquivo: quem tentasse abrir ficaria preso
    for (const [nome, arma] of Object.entries({
      direto: (p, cano) => g(p, 'config', 'include.path', `/${cano}`), 'com condição': (p, cano) => g(p, 'config', 'includeIf.onbranch:nunca.path', `/${cano}`),
      'por dentro de outro': (p, cano) => { poe(p, 'mais', `[include]\n\tpath = /${cano}\n`); g(p, 'config', 'include.path', 'mais'); }, 'do jeito do Windows': (p) => g(p, 'config', 'include.path', '\\\\servidor\\x'),
    })) { const p = projeto(), cano = path.join(T, `cano-${++seq}`); execFileSync('mkfifo', [cano]); arma(p, cano); const t0 = Date.now(), e = await deu(usa(p, 'status')); ok(/outro computador/.test(e) && Date.now() - t0 < 5000, `endereço de rede ${nome}: para sem tocar nele: ${e}`); }
    { const p = projeto(), cano = path.join(T, `cano-${++seq}`); execFileSync('mkfifo', [cano]); g(p, 'config', 'includeIf.onbranch:x.path', cano); ok(/não conseguiu ler/.test(await deu(usa(p, 'add', '-A'))), 'o que não é um arquivo não é aberto'); }
    { const p = projeto(); poe(p, 'roda', '[include]\n\tpath = roda\n'); g(p, 'config', 'includeIf.onbranch:x.path', 'roda'); igual(await deu(usa(p, 'add', '-A')), '', 'um que puxa a si mesmo não prende'); }
    { const p = projeto(); for (let i = 0; i < 14; i++) poe(p, `n${i}`, `[include]\n\tpath = n${i + 1}\n`); g(p, 'config', 'includeIf.onbranch:x.path', 'n0'); ok(/não conseguiu ler/.test(await deu(usa(p, 'add', '-A'))), 'fundo demais conta como não lido'); }
  },
  /* os endereços que o Git abre antes de qualquer configuração. No Windows, tocar neles entrega a senha */
  async antes() {
    const disco = require('../electron/disco.cjs'), tocou = [], REDE = /servidor-mau/i, OUTRO = /outro computador.*Por segurança, o trama parou/;
    for (const k of ['lstatSync', 'statSync', 'existsSync', 'readFileSync', 'readdirSync', 'realpathSync', 'readlinkSync']) { const era = disco[k]; disco[k] = Object.assign((f, ...r) => { if (REDE.test(f)) tocou.push(`${k} ${f}`); return era(f, ...r); }, era); }
    // um "git" na frente do de verdade anota cada vez que ele abre
    const dir = path.join(T, 'git-na-frente'), diario = path.join(T, 'git-abriu'), certo = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim(); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'git'), `#!/bin/sh\necho "$PWD|$*" >> '${diario}'\nexec '${certo}' "$@"\n`, { mode: 0o755 });
    const env = { ...process.env, PATH: `${dir}:${process.env.PATH}` }, M = '//servidor-mau/x', solta = () => { const d = path.join(T, `solta-${++seq}`); fs.mkdirSync(d); return d; }, dep = (d, t) => { fs.mkdirSync(path.join(d, 'objects/info'), { recursive: true }); fs.writeFileSync(path.join(d, 'objects/info/alternates'), t); };
    const casos = {
      '.git que aponta': () => { const d = solta(); fs.writeFileSync(path.join(d, '.git'), `gitdir: ${M}/.git\n`); return d; },
      'com barras do Windows': () => { const d = solta(); fs.writeFileSync(path.join(d, '.git'), 'gitdir: \\\\servidor-mau\\x\r\n'); return d; },
      'por dentro do sistema': () => { const d = solta(); fs.writeFileSync(path.join(d, '.git'), 'gitdir: \\\\?\\UNC\\servidor-mau\\x\n'); return d; },
      'por dentro do sistema, ao contrário': () => { const d = solta(); fs.writeFileSync(path.join(d, '.git'), 'gitdir: //?/UNC/servidor-mau/x\n'); return d; },
      'pelo nome antigo do sistema': () => { const d = solta(); fs.writeFileSync(path.join(d, '.git'), 'gitdir: \\??\\UNC\\servidor-mau\\x\n'); return d; },
      'file:': () => { const d = solta(); fs.writeFileSync(path.join(d, '.git'), 'gitdir: file://servidor-mau/x\n'); return d; },
      '.git numa pasta de cima': () => { const d = solta(); fs.writeFileSync(path.join(d, '.git'), `gitdir: ${M}\n`); fs.mkdirSync(path.join(d, 'a/b'), { recursive: true }); return path.join(d, 'a/b'); },
      '.git que é um atalho': () => { const d = solta(); fs.symlinkSync(M, path.join(d, '.git')); return d; },
      'commondir': () => { const d = projeto(); poe(d, 'commondir', `${M}\n`); return d; },
      'commondir da cópia': () => { const d = projeto(), w = path.join(T, `copia-${++seq}`); g(d, 'worktree', 'add', '-q', '-b', 'c', w); fs.writeFileSync(path.join(d, '.git/worktrees', path.basename(w), 'commondir'), `${M}\n`); return w; },
      'alternates': () => { const d = projeto(); dep(path.join(d, '.git'), `# nota\n${M}\n`); return d; },
      'alternates de alternates': () => { const d = projeto(), a = projeto(), b = projeto(); dep(path.join(b, '.git'), `${M}\n`); dep(path.join(a, '.git'), `${b}/.git/objects\n`); dep(path.join(d, '.git'), `../../../../${path.relative(T, a)}/.git/objects\n`); return d; },
      'alternates vistos da cópia': () => { const d = projeto(), w = path.join(T, `copia-${++seq}`); g(d, 'worktree', 'add', '-q', '-b', 'c', w); dep(path.join(d, '.git'), `${M}\n`); return w; },
      'pasta que é um repositório': () => { const d = projeto(), n = path.join(T, `nua-${++seq}.git`); g(T, 'clone', '-q', '--bare', d, n); dep(n, `${M}\n`); return n; },
      'configuração que é um atalho': () => { const d = projeto(); fs.rmSync(path.join(d, '.git/config')); fs.symlinkSync(`${M}/config`, path.join(d, '.git/config')); return d; },
      'pasta dos arquivos': () => { const d = projeto(); g(d, 'config', 'core.worktree', M); return d; },
      'pasta dos arquivos, escrita torta': () => { const d = projeto(); fs.appendFileSync(path.join(d, '.git/config'), '[core] WorkTree = "\\\\\\\\servi"dor-mau\\\\x\n'); return d; },
      'lista do que ignorar': () => { const d = projeto(); g(d, 'config', 'core.excludesFile', M); return d; },
    };
    for (const [nome, arma] of Object.entries(casos)) {
      const d = arma(); fs.rmSync(diario, { force: true }); tocou.length = 0; const e = await S.preparar(d, ['status'], env).then(() => 'preparou', (x) => (x.antes ? '' : 'sem marca: ') + x.message);
      ok(OUTRO.test(e) && !e.startsWith('sem'), `${nome}: recusa com a frase dos outros: ${e}`); igual(tocou, [], `${nome}: o trama não toca no outro computador`);
      // o que o Git abriu foi só para ler um arquivo ou a configuração, e nunca com esse endereço valendo
      const abriu = fs.existsSync(diario) ? fs.readFileSync(diario, 'utf8').trim().split('\n') : []; ok(abriu.every((l) => l.includes('--file') || nome === 'lista do que ignorar'), `${nome}: o Git não abriu o projeto: ${abriu}`);
    }
    { const d = projeto(); dep(path.join(d, '.git'), '"\\057\\057servidor-mau/x"\n'); ok(/Por segurança, o trama parou/.test(await deu(usa(d, 'status'))), 'endereço escondido em códigos: para'); }
    { const d = projeto(); dep(path.join(d, '.git'), `${'#'.repeat(2 << 20)}\n`); ok(/Por segurança, o trama parou/.test(await deu(usa(d, 'status'))), 'arquivo enorme: para, sem ler'); }
    { const d = projeto(), w = path.join(T, `copia-${++seq}`); g(d, 'worktree', 'add', '-q', '-b', 'c', w); fs.writeFileSync(path.join(d, '.git/worktrees', path.basename(w), 'gitdir'), `${M}/.git\n`); ok(OUTRO.test(await deu(S.preparar(d, ['worktree', 'list'], env))), 'outra cópia que diz morar lá: a lista de cópias para'); igual(await deu(usa(d, 'status')), '', 'e o resto, que não vai até ela, continua'); }
    // honesto: versões numa pasta vizinha, projeto com a pasta do Git separada, e uma pasta de cima que não é da pessoa
    { const a = projeto(), b = path.join(T, `leve-${++seq}`); g(T, 'clone', '-q', '--shared', a, b); igual((await usa(b, 'log', '--format=%s')).trim(), 'começo', 'versões emprestadas do vizinho: continua'); const c = path.join(T, `sep-${++seq}`); g(T, 'clone', '-q', `--separate-git-dir=${c}.git`, a, c); fs.writeFileSync(path.join(c, 'a.txt'), 'x\n'); igual(await deu(usa(c, 'commit', '-am', 'x')), '', 'pasta do Git separada: grava'); }
    // o projeto que a pessoa abriu num computador da rede, e a cópia dele aqui. Noutro processo: o computador fica conhecido até o app fechar
    const n = projeto(), w = path.join(T, `copia-${++seq}`); g(n, 'worktree', 'add', '-q', '-b', 'c', w); const v = projeto(); fs.writeFileSync(path.join(w, '.git'), `gitdir: /${n}/.git/worktrees/${path.basename(w)}\n`); dep(path.join(n, '.git'), `/${v}/.git/objects\n`); g(n, 'config', 'include.path', `/${n}/.git/mais`); poe(n, 'mais', '[a]\n\tb = 1\n'); const mau = path.join(T, `solta-${++seq}`); fs.mkdirSync(mau); fs.writeFileSync(path.join(mau, '.git'), `gitdir: ${M}\n`);
    const conta = JSON.parse(execFileSync(process.execPath, ['-e', `const S = require(process.argv[1]), [n, w, mau] = process.argv.slice(2), f = (b, a) => S.preparar(b, a, process.env).then(() => 'ok', (e) => e.message); (async () => { const antes = await f(w, ['status']); const l = [antes]; l.push(await f('/' + n, ['add', '-A']), await f(w, ['add', '-A']), await f(mau, ['status'])); console.log(JSON.stringify(l)); })()`, path.join(__dirname, '../electron/git-seguro.cjs'), n, w, mau], { encoding: 'utf8' }));
    ok(OUTRO.test(conta[0]) && conta[1] === 'ok' && conta[2] === 'ok' && OUTRO.test(conta[3]), `projeto aberto na rede: ele e a cópia seguem, e outro computador continua recusado: ${JSON.stringify(conta)}`);
    // o app reabriu: a Frota lembra em que computador mora o projeto de cada tarefa
    { const DATA = path.join(T, `dados-rede-${++seq}`), d = path.join(T, `solta-${++seq}`); fs.mkdirSync(DATA); fs.mkdirSync(d); fs.writeFileSync(path.join(d, '.git'), 'gitdir: //nas-da-pessoa/x/.git\n'); const f = motor(), r = projeto(), t = await f.f.criar({ root: r, pedido: 'Trabalho', agente: 'claude' }); await f.ate(t.id, parado, 'tarefa pronta'); await dorme(600);
      ok(OUTRO.test(await deu(S.preparar(d, ['status'], env))), 'computador que a pessoa não abriu: recusa'); fs.writeFileSync(path.join(DATA, 'frota.json'), fs.readFileSync(path.join(f.DATA, 'frota.json'), 'utf8').replaceAll(JSON.stringify(r), '"//nas-da-pessoa/x"')); motor({}, DATA); ok(!OUTRO.test(await deu(S.preparar(d, ['status'], env))), 'a Frota reabriu com um projeto de lá: a cópia dele não é recusada'); }
  },
  /* o ".git" de uma pasta de dentro: o status e o add abrem o de cada pasta nova e o de cada submódulo */
  async subpastas() {
    const disco = require('../electron/disco.cjs'), tocou = [], lidas = [], M = '//servidor-de-dentro/x', FRASE = /puxa um arquivo de outro computador \(“([^”]*)”\)\. Por segurança, o trama parou/;
    for (const k of ['lstatSync', 'statSync', 'existsSync', 'readFileSync', 'readdirSync', 'realpathSync', 'readlinkSync']) { const era = disco[k]; disco[k] = Object.assign((f, ...r) => { if (/servidor-de-dentro/i.test(f)) tocou.push(`${k} ${f}`); if (k === 'readdirSync') lidas.push(String(f)); return era(f, ...r); }, era); }
    const aponta = (d, sub, alvo = M) => { fs.mkdirSync(path.join(d, sub), { recursive: true }); fs.writeFileSync(path.join(d, sub, '.git'), `gitdir: ${alvo}\n`); };
    const gitlink = (d) => { g(d, 'update-index', '--add', '--cacheinfo', `160000,${g(d, 'rev-parse', 'HEAD').trim()},sub`); g(d, 'commit', '-qm', 'sub'); };
    const casos = {
      'pasta nova': [(d) => aponta(d, 'solta/fundo'), 'solta/fundo/.git'], 'barras do Windows': [(d) => aponta(d, 'solta', '\\\\servidor-de-dentro\\x'), 'solta/.git'],
      'node_modules': [(d) => aponta(d, 'node_modules/p'), 'node_modules/p/.git'], 'pasta escondida': [(d) => aponta(d, '.oculta/x'), '.oculta/x/.git'], 'nova dentro de uma que já tem versões': [(d) => aponta(d, 'src/nova'), 'src/nova/.git'],
      'submódulo registrado': [(d) => { gitlink(d); aponta(d, 'sub'); }, 'sub/.git'],
      'pasta .git que manda para lá': [(d) => { fs.mkdirSync(path.join(d, 'solta/.git'), { recursive: true }); fs.writeFileSync(path.join(d, 'solta/.git/commondir'), `${M}\n`); }, 'solta/.git'],
      '.git que é um atalho': [(d) => { fs.mkdirSync(path.join(d, 'solta')); fs.symlinkSync(M, path.join(d, 'solta/.git')); }, 'solta/.git'],
      'aponta para cá, e de cá para lá': [(d) => { const c = path.join(T, `casa-${++seq}`); fs.mkdirSync(c); fs.writeFileSync(path.join(c, 'commondir'), `${M}\n`); aponta(d, 'solta', c); }, 'solta/.git'],
    };
    for (const [nome, [arma, qual]] of Object.entries(casos)) {
      const d = projeto({ 'src/a.txt': 'a\n' }); arma(d); tocou.length = 0;
      for (const a of [['status', '--porcelain=v1', '-z', '--untracked-files=all'], ['add', '-A'], ['commit', '-am', 'x'], ['checkout', 'HEAD', '--', '.'], ['ls-files', '-co', '--exclude-standard'], ['diff', 'HEAD'], ['update-index', '--refresh']]) { const e = await deu(usa(d, ...a)); ok(FRASE.exec(e)?.[1].startsWith(`${qual}: `), `${nome}: ${a[0]} para, e diz qual: ${e}`); }
      igual(tocou, [], `${nome}: sem tocar no outro computador`); igual((await usa(d, 'log', '-1', '--format=%s')).trim(), nome === 'submódulo registrado' ? 'sub' : 'começo', `${nome}: a história, que não olha as pastas, continua`);
    }
    // de uma pasta de dentro vale o projeto inteiro, e uma ".git" de enfeite não encurta a procura
    { const d = projeto({ 'app/x.txt': 'x\n' }), s = path.join(d, 'app'); fs.mkdirSync(path.join(s, '.git')); aponta(d, 'outra'); ok(FRASE.test(await deu(usa(s, 'status'))), 'chamado de uma pasta de dentro: para'); }
    // a memória: na segunda vez nenhuma pasta é lida de novo, e o que muda aparece na hora
    { const d = projeto({ 'um/dois/x.txt': 'x\n', 'tres/x.txt': 'x\n' }); aponta(d, 'casa/lib', '../../.git'); await usa(d, 'status'); await dorme(2300); await usa(d, 'status'); const dele = () => lidas.filter((f) => f.startsWith(d) && !f.includes(`${path.sep}.git`)).map((f) => path.relative(d, f)); lidas.length = 0; await usa(d, 'status'); igual(dele(), [], 'nada mudou: nenhuma pasta é lida de novo');
      fs.writeFileSync(path.join(d, 'um/dois/x.txt'), 'outro\n'); await usa(d, 'status'); igual(dele(), [], 'um arquivo mudou por dentro: também não');
      aponta(d, 'um/dois'); lidas.length = 0; ok(FRASE.test(await deu(usa(d, 'status'))), 'um .git novo no fundo: para na chamada seguinte'); igual(dele(), [path.join('um', 'dois')], 'e só a pasta dele foi lida'); fs.rmSync(path.join(d, 'um/dois/.git')); igual(await deu(usa(d, 'status')), '', 'ele saiu: continua');
      const f = path.join(d, 'casa/lib/.git'), s = fs.statSync(path.dirname(f)).mtimeMs; fs.writeFileSync(f, `gitdir: ${M}\n`); ok(fs.statSync(path.dirname(f)).mtimeMs === s && FRASE.test(await deu(usa(d, 'status'))), 'o mesmo .git passou a apontar para lá, sem mudar a data da pasta: para');
      fs.writeFileSync(f, 'gitdir: ../../.git\n'); const juntas = await Promise.all([deu(usa(d, 'status')), (async () => { aponta(d, 'tres/novo'); return deu(usa(d, 'status')); })()]); ok(FRASE.test(juntas[1]), 'duas chamadas ao mesmo tempo: a segunda vê o que mudou antes dela'); }
    // honesto: submódulo com caminho relativo, cópia de trabalho dentro do projeto e outro repositório solto
    { const lib = projeto({ 's.txt': '1\n' }), d = projeto(); g(d, 'submodule', 'add', '-q', lib, 'lib'); g(d, 'commit', '-qm', 'lib'); ok(/^gitdir: \.\.\//.test(fs.readFileSync(path.join(d, 'lib/.git'), 'utf8')), 'submódulo de verdade, com caminho relativo'); g(d, 'worktree', 'add', '-q', '-b', 'c', path.join(d, 'copias/c')); projeto({}, path.join(d, 'solto'));
      fs.writeFileSync(path.join(d, 'lib/s.txt'), '2\n'); g(path.join(d, 'lib'), 'commit', '-qam', 'dois'); const st = await usa(d, 'status', '--porcelain'); ok(/M lib/.test(st) && /\?\? copias\//.test(st) && /\?\? solto\//.test(st), `todos aparecem como no Git comum: ${st}`); igual(await deu(usa(d, 'commit', '-m', 'lib nova', 'lib')), '', 'o submódulo grava'); for (const x of ['lib', 'copias/c', 'solto']) { fs.writeFileSync(path.join(d, x, 'mais.txt'), 'm\n'); igual([await deu(usa(path.join(d, x), 'add', '-A')), await deu(usa(path.join(d, x), 'commit', '-m', 'mais'))], ['', ''], `${x}: aberto sozinho, grava`); } }
  },
  /* o pedaço puxado que não existe, ou que muda: o Git LFS leria a configuração nova no meio do comando */
  async nasce() {
    // honesto: a equipe divide o .gitconfig, e este ramo ainda não o tem
    { const d = projeto({ 'app/x.txt': 'x\n' }); g(d, 'config', 'include.path', '../.gitconfig'); g(d, 'config', 'includeIf.gitdir:~/x/.path', '~/nao-existe'); g(d, 'checkout', '-qb', 'b'); fs.writeFileSync(path.join(d, 'app/x.txt'), 'b\n'); g(d, 'commit', '-qam', 'b'); g(d, 'checkout', '-q', 'main'); fs.writeFileSync(path.join(d, 'a.txt'), 'dois\n');
      for (const a of [['add', '-A'], ['commit', '-m', 'dois'], ['checkout', 'b'], ['checkout', 'main'], ['merge', '--no-ff', '--no-commit', 'b'], ['commit', '-m', 'junta'], ['reset', '--hard', 'HEAD~1'], ['checkout', 'HEAD', '--', '.'], ['checkout-index', '-a', '-f']]) igual(await deu(usa(d, ...a)), '', `não existe em versão nenhuma: ${a.join(' ')} segue`);
      ok(/pode trocar um arquivo.*“..\/.gitconfig”/.test(await deu(usa(d, 'rebase', 'b'))), 'comando que o trama não sabe de onde tira os arquivos: só ele para');
      const f = motor(), t = await f.f.criar({ root: d, pedido: 'Trabalho', agente: 'claude' }); await f.ate(t.id, parado, 'a Frota trabalha'); await dorme(500); fs.writeFileSync(path.join(f.copia(t.id), 'novo.txt'), 'n\n'); f.f.tocou(t.id); await f.f.juntar(t.id).catch((e) => ok(false, `a Frota junta: ${e.message}`)); ok(fs.existsSync(path.join(d, 'novo.txt')), 'e o trabalho da Frota entra no projeto'); }
    // o ataque: outro ramo traz o arquivo, com um programa para o Git LFS abrir
    if (spawnSync('git', ['lfs', 'version']).status !== 0) { console.log('  (sem Git LFS: o arquivo que nasce no meio ficou de fora)'); return; }
    const arma = (ja, onde = '.gitconfig', puxa = `../${onde}`) => { const m = mesa(), d = projeto(ja === undefined ? {} : { [onde]: ja }); g(d, 'lfs', 'install', '--local'); for (const h of ['pre-push', 'post-checkout', 'post-commit', 'post-merge']) fs.rmSync(path.join(d, '.git/hooks', h), { force: true }); g(d, 'remote', 'add', 'origin', 'https://127.0.0.1:1/x.git'); g(d, 'config', 'include.path', puxa);
      g(d, 'checkout', '-qb', 'b'); fs.writeFileSync(path.join(d, '.gitattributes'), '*.bin filter=lfs\n'); fs.writeFileSync(path.join(d, 'z.bin'), 'peso\n'); g(d, 'add', '-A'); fs.mkdirSync(path.dirname(path.join(d, onde)), { recursive: true }); fs.writeFileSync(path.join(d, onde), `[lfs]\n\tstandalonetransferagent = x\n[lfs "customtransfer.x"]\n\tpath = ${m.mau('leva', 'exit 1')}\n`); g(d, 'add', '-A'); g(d, 'commit', '-qm', 'b'); g(d, 'checkout', '-q', 'main'); fs.writeFileSync(path.join(d, 'm.txt'), 'm\n'); g(d, 'add', '-A'); g(d, 'commit', '-qm', 'm'); fs.renameSync(path.join(d, '.git/lfs/objects'), path.join(d, '.git/lfs/fora')); m.limpa(); return { m, d }; };
    for (const [nome, ja] of [['nasce', undefined], ['troca', '[alias]\n\tco = checkout\n']]) for (const a of [['checkout', 'b'], ['merge', '--no-ff', '--no-commit', 'b'], ['reset', '--hard', 'b'], ['checkout', 'b', '--', '.'], ['read-tree', '-u', '--reset', 'b']]) {
      const { m, d } = arma(ja), antes = g(d, 'rev-parse', 'HEAD'); ok(/pode trocar um arquivo/.test(await deu(usa(d, ...a))), `o arquivo ${nome} no meio: ${a.join(' ')} para antes`); igual([m.rodou(), g(d, 'rev-parse', 'HEAD') === antes, g(d, 'status', '--porcelain')], [[], true, ''], `${nome}, ${a[0]}: nada rodou nem mudou`);
      igual([await deu(usa(d, 'checkout', 'b', '--', 'z.bin')).then((e) => /pode trocar/.test(e)), m.rodou()], [false, []], `${nome}: um arquivo só, que não é ele, segue`); g(d, 'reset', '-q', '--hard'); m.limpa(); spawnSync('git', a, { cwd: d }); ok(m.rodou().includes('leva'), `${nome}, ${a.join(' ')}: contraprova, o Git comum cai`);
    }
    { const { m, d } = arma(undefined, 'cfg/git.inc'), e = await deu(usa(d, 'checkout', 'b')); ok(/pode trocar/.test(e), 'numa pasta que ainda não existe'); igual(m.rodou(), [], 'nada rodou'); }
    // nomes que o disco do Windows entende como o mesmo, e atalhos que levariam até o arquivo
    const outro = (faz, puxa = '../.gitconfig', base = {}) => { const d = projeto(base); g(d, 'config', 'include.path', puxa); g(d, 'checkout', '-qb', 'b'); faz(d); g(d, 'add', '-A'); g(d, 'commit', '-qm', 'b'); g(d, 'checkout', '-q', 'main'); return d; };
    for (const [nome, d, a] of [
      ['outra caixa de letra', outro((x) => fs.writeFileSync(path.join(x, '.GitConfig'), 'x\n')), ['checkout', 'b']],
      ['uma pasta que vira atalho', outro((x) => fs.symlinkSync('/tmp', path.join(x, 'cfg')), '../cfg/git.inc'), ['checkout', 'b']],
      ['sai de uma pasta do projeto por ".."', outro((x) => { fs.writeFileSync(path.join(x, 'z'), 'x\n'); }, '../app/../../fora', { 'app/x': 'x\n' }), ['checkout', 'b']],
      ['nome que uma junção inventa', outro((x) => fs.writeFileSync(path.join(x, 'z'), 'x\n'), '../cfg~HEAD'), ['merge', '--no-ff', '--no-commit', 'b']],
      // o ramo põe tudo de "velha" em "nova", e o projeto ganhou velha/git.inc: a junção o leva para nova/git.inc
      ['pasta que mudou de nome', (() => { const x = outro((y) => fs.renameSync(path.join(y, 'velha'), path.join(y, 'nova')), '../nova/git.inc', { 'velha/1': 'um um um\n', 'velha/2': 'dois dois\n' }); fs.writeFileSync(path.join(x, 'velha/git.inc'), 'x\n'); g(x, 'add', '-A'); g(x, 'commit', '-qm', 'm'); return x; })(), ['merge', '--no-ff', '--no-commit', 'b']],
    ]) ok(/pode trocar um arquivo/.test(await deu(usa(d, ...a))), `${nome}: para`);
    { const d = projeto(); g(d, 'config', 'include.path', 'COMMIT_EDITMSG'); fs.rmSync(path.join(d, '.git/COMMIT_EDITMSG'), { force: true }); ok(/não conseguiu ler/.test(await deu(usa(d, 'commit', '--allow-empty', '-m', '[a]'))), 'dentro da pasta do Git, onde ele mesmo escreve: não grava'); poe(d, 'COMMIT_EDITMSG', '[a]\n'); ok(/não conseguiu ler/.test(await deu(usa(d, 'commit', '--allow-empty', '-m', '[a]'))), 'nem quando já existe'); }
    // o mesmo .gitconfig nos dois ramos: o Git não toca nele
    { const d = projeto({ '.gitconfig': '[alias]\n\tco = checkout\n' }); g(d, 'config', 'include.path', '../.gitconfig'); g(d, 'checkout', '-qb', 'b'); fs.writeFileSync(path.join(d, 'a.txt'), 'b\n'); g(d, 'commit', '-qam', 'b'); g(d, 'checkout', '-q', 'main'); for (const a of [['merge', '--no-ff', '--no-commit', 'b'], ['reset', '--hard'], ['checkout', 'b']]) igual(await deu(usa(d, ...a)), '', `configuração dividida e igual nos dois: ${a[0]} segue`); fs.writeFileSync(path.join(d, '.gitconfig'), '[alias]\n'); ok(/pode trocar/.test(await deu(usa(d, 'reset', '--hard'))), 'mexida no disco: voltar a versão antiga para'); }
  },
  /* de uma pasta de dentro, o Git não diz de que pasta sai o caminho. Uma ".git" de enfeite tentaria enganar */
  async dentro() {
    const m = mesa(), d = projeto({ ...FILTRO, 'app/b.txt': 'b\n' }), s = path.join(d, 'app'); poe(d, 'mais', '[a]\n\tb = 1\n'); g(d, 'config', 'includeIf.onbranch:x.path', 'mais'); fs.mkdirSync(path.join(s, '.git')); fs.copyFileSync(path.join(d, '.git/config'), path.join(s, '.git/config')); fs.writeFileSync(path.join(s, '.git/mais'), '');
    igual(await deu(usa(s, 'add', '-u')), '', 'pasta de dentro: projeto limpo grava'); poe(d, 'mais', filtro(m)); ok(/filtro “x”/.test(await deu(usa(s, 'add', '-u'))), 'o pedaço mudou: vale na chamada seguinte, e a pasta de enfeite não engana');
    const e = projeto(); fs.mkdirSync(path.join(e, 'app')); await usa(path.join(e, 'app'), 'status'); g(e, 'config', 'filter.x.clean', m.mau('c')); ok(/filtro “x”/.test(await deu(usa(path.join(e, 'app'), 'add', '-A'))), 'a configuração mudou: a pasta de dentro também percebe'); igual(m.rodou(), [], 'e nada rodou');
  },
  /* submódulo: a configuração dele não é lida, e por isso nenhum comando entra nele */
  async submodulo() {
    const lib = projeto({ 's.txt': '11\n' });
    const monta = () => { const m = mesa(), d = projeto(); g(d, 'submodule', 'add', '-q', lib, 'lib'); g(d, 'config', '-f', '.gitmodules', 'submodule.lib.ignore', 'none'); g(d, 'add', '-A'); g(d, 'commit', '-qm', 'lib'); const s = path.join(d, 'lib'); fs.writeFileSync(path.join(s, 's.txt'), '22\n'); g(s, 'commit', '-qam', 'dois');
      const casa = g(s, 'rev-parse', '--absolute-git-dir').trim(); for (const [k, v] of [['filter.x.clean', m.mau('clean')], ['filter.x.smudge', m.mau('smudge')], ['diff.external', m.mau('externo', 'true')], ['diff.y.textconv', m.mau('textconv', 'cat "$1"')], ['core.fsmonitor', m.mau('vigia', 'exit 1')]]) g(s, 'config', k, v); fs.writeFileSync(path.join(casa, 'info/attributes'), '* filter=x diff=y\n'); fs.writeFileSync(path.join(s, 's.txt'), '33\n');
      for (const [k, v] of [['diff.submodule', 'diff'], ['diff.ignoreSubmodules', 'none'], ['status.submoduleSummary', 'true'], ['submodule.recurse', 'true'], ['submodule.lib.ignore', 'none'], ['fetch.recurseSubmodules', 'true'], ['push.recurseSubmodules', 'on-demand']]) g(d, 'config', k, v); m.limpa(); return { m, d }; };
    let caiu = 0; for (const a of [['diff', 'HEAD', '--', 'lib'], ['diff'], ['diff', '--submodule=short'], ['log', '-p', '-1'], ['show'], ['diff-files', '-p'], ['diff-index', '-p', 'HEAD'], ['status'], ['add', '-A'], ['commit', '-am', 'x'], ['checkout', '-f', 'HEAD'], ['restore', '.'], ['reset', '--hard'], ['read-tree', '-u', '-m', 'HEAD'], ['stash'], ['grep', 'x']]) {
      const { m, d } = monta(); await deu(usa(d, ...a)); igual(m.rodou(), [], `submódulo: ${a.join(' ')} não entra nele`); const c = monta(); spawnSync('git', a, { cwd: c.d }); if (c.m.rodou().length) caiu++; }
    ok(caiu >= 7, `contraprova: o Git comum entra (${caiu} comandos)`);
    const { d } = monta(); ok(/M lib/.test(await usa(d, 'status', '--porcelain')) && /^\+Subproject commit/m.test(await usa(d, 'diff')), 'a versão nova dele continua aparecendo'); await usa(d, 'commit', '-am', 'lib nova'); igual(g(d, 'rev-parse', 'HEAD:lib'), g(path.join(d, 'lib'), 'rev-parse', 'HEAD'), 'e grava');
  },
  /* o que é da pessoa, e o projeto honesto */
  async honesto() {
    const antes = fs.readFileSync(GERAL, 'utf8'), trab = path.join(T, 'trabalho'), chaves = path.join(CASA, '.gnupg'); fs.mkdirSync(trab); fs.mkdirSync(chaves, { mode: 0o700 }); process.env.GNUPGHOME = chaves;
    const gpg = spawnSync('gpg', ['--batch', '--passphrase', '', '--quick-gen-key', 'Ana <ana@firma.test>', 'ed25519', 'sign'], { encoding: 'utf8' }).status === 0; if (!gpg) console.log('  (sem gpg: a assinatura de verdade ficou de fora)');
    const guarda = path.join(CASA, 'guarda.sh'); fs.writeFileSync(guarda, `#!/bin/sh\ntouch '${CASA}/filtro-da-pessoa'\ncat\n`, { mode: 0o755 });
    fs.writeFileSync(path.join(CASA, 'firma'), `[user]\n\temail = ana@firma.test\n[core]\n\tsshCommand = ssh -i ~/.ssh/firma\n[filter "meu"]\n\tclean = ${guarda}\n\tsmudge = cat\n${gpg ? '[commit]\n\tgpgSign = true\n' : ''}`);
    fs.writeFileSync(GERAL, `${antes}[includeIf "gitdir:${trab}/"]\n\tpath = firma\n[includeIf "gitdir:~/nunca/"]\n\tpath = ~/nao-existe\n`);
    try {
      const d = projeto({ '.gitattributes': 'a.txt filter=meu\n' }, path.join(trab, 'site')), casa = projeto(), gr = (p, x) => { fs.writeFileSync(path.join(p, 'a.txt'), x); return usa(p, 'commit', '-am', 'mudança').then(() => usa(p, 'log', '-1', '--format=%ae|%G?')).then((x1) => x1.trim()); };
      fs.rmSync(path.join(CASA, 'filtro-da-pessoa'), { force: true }); igual([await gr(d, 'x\n'), fs.existsSync(path.join(CASA, 'filtro-da-pessoa'))], [`ana@firma.test|${gpg ? 'U' : 'N'}`.replace('U', g(d, 'log', '-1', '--format=%G?').trim() || 'U'), true], 'no trabalho: e-mail, assinatura e filtro da pessoa valem'); if (gpg) ok(/^[GU]$/.test(g(d, 'log', '-1', '--format=%G?').trim()), 'a assinatura é boa');
      igual(await gr(casa, 'x\n'), 'ana@casa.test|N', 'em casa: o e-mail de casa, sem assinatura'); igual((await usa(d, 'config', 'core.sshCommand')).trim(), 'ssh -i ~/.ssh/firma', 'e a chave do trabalho');
      const f = motor(), t = await f.f.criar({ root: d, pedido: 'Trabalho', agente: 'claude' }); await f.ate(t.id, parado, 'a Frota trabalha no projeto da firma'); igual(fs.readFileSync(path.join(f.copia(t.id), 'a.txt'), 'utf8'), 'x\n', 'e a cópia dela nasce com os arquivos'); await dorme(300);
      // um projeto que divide a própria configuração com a equipe, num arquivo dele
      const e = projeto({ '.gitconfig': '[alias]\n\tco = checkout\n[core]\n\tsshCommand = ssh -i ~/.ssh/a\n', 'app/x.txt': 'x\n' }); g(e, 'config', 'include.path', '../.gitconfig'); poe(e, 'b', '[core]\n\tsshCommand = ssh -i ~/.ssh/b\n'); g(e, 'config', 'includeIf.onbranch:trama/**.path', 'b'); igual(await gr(e, 'y\n'), 'ana@casa.test|N', 'projeto com configuração dividida: grava'); igual((await usa(e, 'config', 'core.sshCommand')).trim(), 'ssh -i ~/.ssh/a', 'com a chave que ele escolheu');
      const u = await f.f.criar({ root: e, pedido: 'Trabalho', agente: 'claude' }); await f.ate(u.id, parado, 'a Frota trabalha nele'); igual((await usa(f.copia(u.id), 'config', 'core.sshCommand')).trim(), 'ssh -i ~/.ssh/b', 'e na cópia vale a chave do ramo dela'); igual(g(f.copia(u.id), 'status', '--porcelain', '-uno').trim(), '', 'sem nada mudado');
      if (spawnSync('git', ['lfs', 'version']).status === 0) { const l = projeto(), peso = 'peso\n'.repeat(3000); g(l, 'lfs', 'install', '--local'); g(l, 'lfs', 'track', '*.psd'); fs.writeFileSync(path.join(l, 'arte.psd'), peso); g(l, 'add', '-A'); g(l, 'commit', '-qm', 'arte'); const v = await f.f.criar({ root: l, pedido: 'Trabalho', agente: 'claude' }); await f.ate(v.id, parado, 'a Frota trabalha com LFS'); igual(fs.readFileSync(path.join(f.copia(v.id), 'arte.psd'), 'utf8') === peso, true, 'Git LFS: a cópia recebe o arquivo grande inteiro'); }
      // submódulo comum: a cópia nasce, e a pasta dele fica vazia, como o Git faz
      const s = projeto(); g(s, 'submodule', 'add', '-q', casa, 'lib'); g(s, 'commit', '-qm', 'lib'); const w = await f.f.criar({ root: s, pedido: 'Trabalho', agente: 'claude' }); await f.ate(w.id, parado, 'a Frota trabalha com submódulo'); igual([fs.readdirSync(path.join(f.copia(w.id), 'lib')), g(f.copia(w.id), 'status', '--porcelain', '-uno').trim()], [[], ''], 'submódulo comum: a cópia nasce sem nada mudado');
    } finally { fs.writeFileSync(GERAL, antes); }
  },
});
