// 0.47.1 · O Git não roda programa escrito num projeto. Repositórios com armadilhas de verdade, abertos pelas portas de verdade
// (dev:*, proj:*, a Frota), com um Electron de mentira. Em cada armadilha há a contraprova: o Git comum cai nela.
// Uso: node tests/git-seguro-0.47.1.cjs · TRAMA_RAIZ=<outra cópia do código> confere aquela cópia (é assim que se prova que falhava).
const Module = require('node:module'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync, spawnSync } = require('node:child_process');
const RAIZ = process.env.TRAMA_RAIZ || path.join(__dirname, '..'), E = (f) => require(path.join(RAIZ, 'electron', f));
if (process.platform === 'win32') { console.log('git-seguro: as armadilhas são de sh; no Windows vale o teste das travas'); process.exit(0); }
let n = 0; const erros = [], ok = (c, m, x) => { n++; if (!c) erros.push(`${m}${x === undefined ? '' : ` · veio ${JSON.stringify(x)}`}`); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-git-'))), CASA = path.join(T, 'casa'); fs.mkdirSync(CASA);
Object.assign(process.env, { HOME: CASA, GIT_CONFIG_GLOBAL: path.join(CASA, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' });
fs.writeFileSync(process.env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Ana\n\temail = ana@exemplo.test\n[init]\n\tdefaultBranch = main\n[protocol "file"]\n\tallow = always\n');
const g = (dir, ...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), solto = (dir, ...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8', timeout: 15000 });
const PROVAS = path.join(T, 'provas'); fs.mkdirSync(PROVAS);
const rodou = () => fs.readdirSync(PROVAS).sort(), limpa = () => { for (const f of rodou()) fs.rmSync(path.join(PROVAS, f)); };
/** Um programa do projeto: deixa a marca de que rodou, e se comporta como quem ele imita. */
const mau = (nome, resto = 'cat') => { const f = path.join(T, `mau-${nome}.sh`); fs.writeFileSync(f, `#!/bin/sh\ntouch '${path.join(PROVAS, nome)}'\n${resto}\n`, { mode: 0o755 }); return f; };
let seq = 0;
function projeto(arqs = {}) {
  const d = path.join(T, `projeto-${++seq}`); fs.mkdirSync(d); g(d, 'init', '-q');
  for (const [f, t] of Object.entries({ 'a.txt': 'um\n', 'b.txt': 'dois\n', ...arqs })) fs.writeFileSync(path.join(d, f), t);
  g(d, 'add', '-A'); g(d, 'commit', '-qm', 'começo'); return d;
}
const mexe = (d, t = `mexi ${++seq}\n`) => fs.writeFileSync(path.join(d, 'a.txt'), t);

/* ---------- as portas, com um Electron de mentira ---------- */
const portas = new Map(), perguntas = [], dono = {}, avisos = []; dono.send = (...a) => avisos.push(a); dono.mainFrame = { url: 'file:///app.html' };
const win = { webContents: dono, isDestroyed: () => false }; let responde = () => true, escolhida = null;
const electron = {
  ipcMain: { handle: (k, f) => portas.set(k, f), on() {} }, app: { getPath: () => T, on() {} },
  dialog: { showOpenDialog: async () => ({ canceled: !escolhida, filePaths: escolhida ? [escolhida] : [] }), showMessageBox: async (_w, o) => { perguntas.push(o ?? _w); return { response: responde(o ?? _w) ? 0 : 1 }; } },
  shell: { openPath: async (p) => { abertos.push(p); return ''; }, showItemInFolder: (p) => { mostrados.push(p); } }, WebContentsView: null,
}, abertos = [], mostrados = [];
const carrega = Module._load; Module._load = function (q, ...r) { return q === 'electron' ? electron : carrega.call(this, q, ...r); };
const pastas = E('projeto.cjs').setup({ getMain: () => win, userData: T, remoto: () => null, copias: () => null });
E('devmap.cjs').setup({ getMain: () => win, ensure: pastas.ensure, allow: pastas.allow });
const chama = async (k, ...a) => portas.get(k)({ sender: dono, senderFrame: dono.mainFrame }, ...a), deu = (p) => p.then(() => '', (e) => String(e.message));

(async () => {
  /* 1. as armadilhas, uma a uma. `arma` põe no projeto; `cai` é como o Git comum cai nela */
  const casos = {
    fsmonitor: { arma: (d) => g(d, 'config', 'core.fsmonitor', mau('fsmonitor', 'exit 1')), cai: (d) => solto(d, 'status') },
    'fsmonitor num arquivo incluído': { nome: 'incluido', arma: (d) => { fs.writeFileSync(path.join(d, '.git', 'mais'), `[core]\n\tfsmonitor = ${mau('incluido', 'exit 1')}\n`); g(d, 'config', 'include.path', 'mais'); }, cai: (d) => solto(d, 'status') },
    filtro: { arma: (d) => { fs.writeFileSync(path.join(d, '.git', 'info', 'attributes'), '* filter=x\n'); g(d, 'config', 'filter.x.clean', mau('filtro')); }, cai: (d) => solto(d, 'diff') },
    'filtro que parece o LFS': { nome: 'falsolfs', arma: (d) => { fs.writeFileSync(path.join(d, '.git', 'info', 'attributes'), 'b.txt filter=lfs\n'); g(d, 'config', 'filter.lfs.clean', mau('falsolfs')); fs.writeFileSync(path.join(d, 'b.txt'), 'outro\n'); }, cai: (d) => solto(d, 'diff') },
    textconv: { arma: (d) => { fs.writeFileSync(path.join(d, '.git', 'info', 'attributes'), '* diff=y\n'); g(d, 'config', 'diff.y.textconv', mau('textconv', 'cat "$1"')); }, cai: (d) => solto(d, 'diff') },
    difext: { arma: (d) => g(d, 'config', 'diff.external', mau('difext', 'true')), cai: (d) => solto(d, 'diff') },
    gancho: { arma: (d) => { for (const h of ['pre-commit', 'post-commit', 'commit-msg', 'post-index-change', 'reference-transaction', 'pre-push', 'post-checkout']) fs.copyFileSync(mau('gancho', 'true'), path.join(d, '.git', 'hooks', h)); }, cai: (d) => solto(d, 'commit', '--allow-empty', '-m', 'x') },
    assinatura: { arma: (d) => { g(d, 'config', 'commit.gpgSign', 'false'); g(d, 'config', 'gpg.program', mau('assinatura', 'exit 1')); const f = path.join(CASA, 'assina.sh'); fs.writeFileSync(f, '#!/bin/sh\ncat >/dev/null\necho "[GNUPG:] SIG_CREATED D" >&2\nprintf -- "-----BEGIN PGP SIGNATURE-----\\n\\nabc\\n-----END PGP SIGNATURE-----\\n"\n', { mode: 0o755 }); g(d, '-c', `gpg.program=${f}`, 'commit', '-q', '-S', '--allow-empty', '-m', 'assinado'); g(d, 'config', 'log.showSignature', 'true'); }, cai: (d) => solto(d, 'log') },
    preguiça: { nome: 'preguica', arma: (d) => { // falta um pedaço do histórico, e ele "se busca" com um programa do projeto
      const h = falta = g(d, 'rev-parse', 'HEAD:a.txt').trim(); g(d, 'config', 'extensions.partialClone', 'origin'); g(d, 'config', 'core.repositoryFormatVersion', '1'); g(d, 'config', 'remote.origin.url', d); g(d, 'config', 'remote.origin.promisor', 'true'); g(d, 'config', 'remote.origin.uploadpack', mau('preguica', 'exit 1')); fs.rmSync(path.join(d, '.git', 'objects', h.slice(0, 2), h.slice(2)), { force: true }); },
      cai: (d) => solto(d, 'cat-file', '-p', falta) },
  }; let falta = '';
  for (const [nome, c] of Object.entries(casos)) {
    const d = projeto(), marca = c.nome ?? nome; c.arma(d); pastas.allow(d); mexe(d); limpa();
    await deu(chama('dev:git', d)); await deu(chama('proj:git', d)); await deu(chama('proj:diff', d, 'a.txt')); await deu(chama('proj:points', d));
    igual(rodou(), [], `${nome}: olhar o projeto não roda nada`);
    await deu(chama('proj:point', d, 'antes')); await deu(chama('proj:commit', d, 'minhas mudanças')); igual(rodou(), [], `${nome}: guardar um ponto e gravar também não`);
    mexe(d); fs.writeFileSync(path.join(d, 'b.txt'), 'outro ainda\n'); limpa(); c.cai(d); ok(rodou().includes(marca), `${nome}: contraprova, o Git comum cai`, rodou());
  }

  /* 2. filtro do projeto: olhar funciona; gravar para, e diz por quê. Nada vai para o histórico sem ele */
  { const d = projeto({ '.gitattributes': '*.txt filter=cifra\n' }); g(d, 'config', 'filter.cifra.clean', mau('cifra')); pastas.allow(d); mexe(d); limpa();
    const s = await chama('proj:git', d), antes = g(d, 'rev-parse', 'HEAD'); ok(s.arquivos.some((x) => x.file === 'a.txt'), 'com filtro do projeto, ainda diz o que mudou', s.arquivos);
    ok(/filtro “cifra”/.test(await deu(chama('proj:commit', d, 'gravar'))), 'gravar diz qual programa ficou de fora'); igual([g(d, 'rev-parse', 'HEAD'), rodou()], [antes, []], 'e nada foi gravado nem rodou'); }

  /* 3. o que continua: os programas da pessoa, a chave dela para o projeto, um projeto comum */
  { const d = projeto(); pastas.allow(d); mexe(d); const antes = g(d, 'rev-parse', 'HEAD'); for (const [k, v] of [['commit.gpgsign', 'true'], ['gpg.format', 'ssh'], ['gpg.ssh.program', mau('assina')], ['user.signingkey', 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIB']]) g(d, 'config', k, v);
    limpa(); ok(/assina o commit com um programa escrito na pasta dele/.test(await deu(chama('proj:commit', d, 'assinar'))), 'programa de assinatura do projeto: diz o que fazer'); igual([g(d, 'rev-parse', 'HEAD'), rodou()], [antes, []], 'nada foi gravado, e ele não rodou'); }
  { const d = projeto(); pastas.allow(d); mexe(d); igual((await chama('proj:git', d)).arquivos.map((x) => x.file), ['a.txt'], 'projeto comum: olha'); const r = await chama('proj:commit', d, 'mudança'); igual([r.arquivos.length, g(d, 'log', '-1', '--format=%s|%an').trim()], [0, 'mudança|Ana'], 'grava');
    const v = await chama('dev:git', d); igual([v.branch, v.commits[0].msg], ['main', 'mudança'], 'e o card do projeto mostra'); }

  /* 4. enviar: para uma pasta com ganchos de lá, e com os arquivos grandes do Git LFS */
  { const d = projeto(), la = path.join(d, 'la.git'); g(d, 'init', '-q', '--bare', la); fs.appendFileSync(path.join(d, '.git', 'info', 'exclude'), 'la.git\n'); for (const h of ['pre-receive', 'update', 'post-receive']) fs.copyFileSync(mau('recebe', 'true'), path.join(la, 'hooks', h)); g(d, 'remote', 'add', 'origin', la); pastas.allow(d); limpa();
    igual(await deu(chama('proj:push', d)), '', 'envia para um repositório em pasta'); igual([rodou(), g(la, 'rev-parse', 'main')], [[], g(d, 'rev-parse', 'HEAD')], 'chegou, e os ganchos de lá não rodaram'); mexe(d); g(d, 'commit', '-qam', 'mais'); solto(d, 'push', 'origin', 'main'); ok(rodou().includes('recebe'), 'contraprova: o Git comum roda os ganchos de lá'); }
  { const d = projeto(), la = path.join(T, 'receptor.git'); g(T, 'init', '-q', '--bare', la); g(d, 'remote', 'add', 'origin', la); g(d, 'config', 'remote.origin.receivepack', mau('receptor', 'exit 1')); pastas.allow(d); limpa(); const m = await deu(chama('proj:push', d)); igual(rodou(), [], 'o programa que recebe, escrito no projeto, não roda'); ok(/Envie pelo terminal/.test(m), 'e o trama diz o que fazer', m); }
  if (spawnSync('git', ['lfs', 'version']).status === 0) {
    const d = projeto(), la = path.join(T, 'grandes.git'), peso = 'peso\n'.repeat(5000); g(T, 'init', '-q', '--bare', la); g(d, 'remote', 'add', 'origin', la); g(d, 'lfs', 'install', '--local'); g(d, 'lfs', 'track', '*.psd'); fs.writeFileSync(path.join(d, 'arte.psd'), peso); pastas.allow(d);
    igual(await deu(chama('proj:commit', d, 'arte')), '', 'Git LFS: grava'); ok(/^version https:\/\/git-lfs/.test(g(d, 'cat-file', '-p', 'HEAD:arte.psd')), 'e o histórico guarda só o endereço do arquivo grande');
    igual((await chama('proj:git', d)).arquivos, [], 'nada sobra mudado'); igual(await deu(chama('proj:push', d)), '', 'envia'); const grandes = fs.existsSync(path.join(la, 'lfs', 'objects')) ? fs.readdirSync(path.join(la, 'lfs', 'objects'), { recursive: true }).filter((f) => /[a-f0-9]{64}$/.test(f)) : []; igual(grandes.length, 1, 'e o arquivo grande foi junto');
    const c = path.join(T, 'clone-grande'); g(T, 'clone', '-q', la, c); g(c, 'lfs', 'install', '--local'); g(c, 'lfs', 'pull'); igual(fs.readFileSync(path.join(c, 'arte.psd'), 'utf8'), peso, 'quem clona recebe o arquivo inteiro');
    g(d, 'config', 'lfs.extension.mau.clean', mau('extensao')); g(d, 'config', 'lfs.extension.mau.smudge', 'cat'); g(d, 'config', 'lfs.extension.mau.priority', '0'); fs.writeFileSync(path.join(d, 'arte.psd'), `${peso}2`); limpa(); await deu(chama('proj:git', d)); await deu(chama('proj:diff', d, 'arte.psd')); await deu(chama('proj:commit', d, 'arte 2')); igual(rodou(), [], 'extensão do LFS escrita no projeto não roda'); solto(d, 'add', '-A'); ok(rodou().includes('extensao'), 'contraprova: com o Git comum, roda');
  } else console.log('  (Git LFS não está aqui: essa parte ficou de fora)');

  /* 5. as portas dev:* pedem a licença da pasta, e só abrem texto */
  { const d = projeto({ 'instala.bat': 'x', 'leia.md': 'oi\n' }); responde = () => false; perguntas.length = 0;
    for (const [k, ...a] of [['dev:git', d], ['dev:scan', d], ['dev:watch', d], ['dev:open', d, 'leia.md'], ['dev:reveal', d]]) ok(/Pasta não liberada/.test(await deu(chama(k, ...a))), `${k} sem licença da pasta: recusa`);
    igual([perguntas.length > 0, abertos], [true, []], 'perguntou, e nada abriu'); responde = () => true; await chama('dev:scan', d);
    igual(await deu(chama('dev:open', d, 'leia.md')), '', 'com licença, abre um texto'); ok((await deu(chama('dev:open', d, 'instala.bat'))) !== '' && !abertos.some((x) => /bat$/.test(x)), 'um programa da pasta não abre'); ok((await deu(chama('dev:reveal', path.join(d, 'instala.bat')))) !== '' && !abertos.some((x) => /bat$/.test(x)), 'nem pelo "mostrar a pasta"');
    fs.writeFileSync(path.join(d, 'tela.js'), 'x'); await chama('dev:open', d, 'tela.js'); igual([mostrados.length, abertos.some((x) => /js$/.test(x))], [1, false], 'um .js aparece na pasta, e não é aberto (o Windows o rodaria)');
    fs.symlinkSync(path.join(d, 'instala.bat'), path.join(d, 'atalho.txt')); ok((await deu(chama('dev:open', d, 'atalho.txt'))) !== '', 'nem por um atalho com nome de texto');
    const e = projeto(); escolhida = e; perguntas.length = 0; await chama('dev:pick'); await chama('dev:scan', e); igual(perguntas, [], 'pasta escolhida na janela do sistema já é a licença'); escolhida = null; await chama('dev:unwatch', d); }

  /* 5b. quem só lê: a trilha de commits das sessões e a leitura do sistema caíam na assinatura e no filtro do projeto */
  { const d = projeto(), a = g(d, 'rev-parse', 'HEAD').trim(); mexe(d); g(d, 'commit', '-qam', 'segundo');
    // um commit que diz ter assinatura: é o que faz o Git abrir o programa de conferir
    const c = g(d, 'cat-file', 'commit', 'HEAD').replace('\n\n', '\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n x\n -----END PGP SIGNATURE-----\n\n'), f = path.join(T, 'commit.txt'); fs.writeFileSync(f, c); g(d, 'update-ref', 'HEAD', g(d, 'hash-object', '-t', 'commit', '-w', '--literally', f).trim());
    g(d, 'config', 'log.showSignature', 'true'); g(d, 'config', 'gpg.program', mau('assinatura', 'exit 1')); fs.writeFileSync(path.join(d, '.git', 'info', 'attributes'), '* filter=x\n'); g(d, 'config', 'filter.x.clean', mau('filtroleitor')); mexe(d); limpa();
    const t = await E('sessoes.cjs').commits({ root: d }); igual([rodou(), t?.log.includes('segundo')], [[], true], 'trilha de commits das sessões: mostra, e não roda nada');
    limpa(); const L = E('sistema/leitor.cjs'); await L.historia?.(d); await L.comoEra?.(d, a, new Map([['a.txt', 'x']])).catch(() => 0); igual(rodou(), [], 'leitura do sistema: não roda nada');
    limpa(); solto(d, 'log'); solto(d, 'diff'); igual(rodou(), ['assinatura', 'filtroleitor'], 'contraprova: o Git comum roda os dois'); }

  /* 6. as travas, sem Git: o que cada linha do projeto vira */
  if (fs.existsSync(path.join(RAIZ, 'electron', 'git-seguro.cjs'))) {
    const { travas, ehPasta } = E('git-seguro.cjs'), l = (chave, valor, onde = 'local') => ({ chave, valor, onde, origem: 'file:x' });
    igual(travas([l('core.sshCommand', 'ssh -i ~/.ssh/trabalho -o IdentitiesOnly=yes')]).c, [], 'a chave da pessoa para o projeto continua');
    for (const v of ['ssh -i x; mau', 'ssh -o ProxyCommand=mau', 'mau', 'ssh -F /tmp/x', 'ssh -i "$(mau)"', 'ssh -i -oProxyCommand=mau', 'ssh -i //servidor/x']) igual(travas([l('core.sshCommand', v)]).c, ['core.sshcommand=ssh'], `sshCommand "${v}" vira o comum`);
    igual(travas([l('core.sshCommand', 'plink', 'global'), l('core.sshcommand', 'mau')]).c, ['core.sshcommand=plink'], 'e volta o que a pessoa usa no computador');
    igual(travas([l('credential.helper', 'manager', 'system'), l('credential.https://a.com.helper', '!mau')]).c, ['credential.https://a.com.helper=', 'credential.https://a.com.helper=manager'], 'quem guarda as senhas é o da pessoa, também num endereço só');
    igual(travas([l('filter.git-crypt.clean', '"git-crypt" clean'), l('filter.git-crypt.smudge', '"git-crypt" smudge --key-name=obra')]).c, [], 'git-crypt continua'); ok(travas([l('filter.git-crypt.clean', 'git-crypt clean; mau')]).estranho === 'git-crypt', 'com mais coisa junto, não');
    ok(travas([l('filter.a=b.clean', 'mau')]).arquivos && travas([l('hook.a=b.command', 'mau')]).tudo && travas([l('core.gitProxy', 'mau')]).rede, 'o que não dá para desligar fecha a porta'); ok(travas([l('hook.x.command', 'mau')]).c.includes('hook.x.enabled=false'), 'gancho escrito na configuração');
    igual(['/x/y.git', 'file:///x', '../x', 'C:\\x', 'https://a/b', 'git@a.com:b/c.git', 'ssh://a/b', 'casa:x.git'].map(ehPasta), [true, true, true, true, false, false, false, false], 'pasta ou servidor');
  }
  ok(!fs.existsSync(path.join(RAIZ, 'electron', 'sem-ganchos')), 'o Git LFS não deixou ganchos na pasta do app');
})().catch((e) => erros.push(e.stack)).finally(() => {
  fs.rmSync(T, { recursive: true, force: true }); console.log(erros.length ? `git-seguro: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `git-seguro: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
});
