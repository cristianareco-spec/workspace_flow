// Frota (0.41): "só olhar passa direto" é promessa. Aqui cada comando que o trama deixa passar sem perguntar roda num terminal
// de verdade (bash, dash e, se houver, zsh), num projeto com Git, atalhos e um segredo do lado de fora. Nada pode trazer o
// segredo, mudar o disco nem rodar um programa. E o que é comum no dia a dia continua passando sem pergunta.
// Uso: node tests/frota-olhar-0.41.cjs [foge|passa|separa|sempre|windows]
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const A = require('../electron/frota-agentes.cjs'), R = require('../electron/frota-regras.cjs');
const erros = [], ok = (c, m) => { if (!c) erros.push(m); };
const SEGREDO = 'SEGREDO-DE-FORA-7731', limpar = [];
const por = (f, s = '') => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const elo = (para, de) => { fs.mkdirSync(path.dirname(de), { recursive: true }); fs.symlinkSync(para, de); };

/** Projeto com Git, a cópia de uma tarefa, a cópia de outra ao lado e a pasta da pessoa. `sai` = o projeto traz atalhos para fora. */
function monta(sai) {
  const T = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'trama-olhar-'))); limpar.push(T);
  const root = path.join(T, 'projeto'), C = path.join(T, 'frota/loja/aaaa1111'), IRMA = path.join(T, 'frota/loja/bbbb2222'), CASA = path.join(T, 'casa');
  const g = (...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', '-c', 'commit.gpgsign=false', ...a], { cwd: root, stdio: 'pipe', env: { ...process.env, HOME: CASA, GIT_CONFIG_NOSYSTEM: '1' } });
  fs.mkdirSync(CASA); fs.mkdirSync(root); g('init', '-q', '-b', 'main');
  por(path.join(root, 'package.json'), '{"name":"loja"}\n'); por(path.join(root, 'preco.txt'), 'um\num\ndois\n'); por(path.join(root, 'README.md'), 'oi MARCA\n'); por(path.join(root, 'solto.ts'), 'x\n');
  por(path.join(root, 'src/a.ts'), 'export const TODO = 1; // MARCA\n'); por(path.join(root, 'src/fundo/c.ts'), 'c\n'); por(path.join(root, 'apps/web/b.ts'), 'b\n'); por(path.join(root, 'pacotes/api/index.js'), 'api\n'); por(path.join(root, '.gitignore'), 'node_modules\n');
  g('add', '-A'); g('commit', '-qm', 'inicio'); fs.mkdirSync(path.dirname(C), { recursive: true }); g('worktree', 'add', '-q', '-b', 'trama/x', C);
  for (const f of [path.join(IRMA, 'segredo.txt'), path.join(T, 'frota/loja/solto.txt'), path.join(CASA, '.ssh/config'), path.join(CASA, 'notas/segredo.txt')]) por(f, SEGREDO + '\n');
  // o npm faz isto em todo projeto com vários pacotes: o atalho fica mais fundo que o lugar para onde leva
  elo('../../pacotes/api', path.join(C, 'node_modules/@loja/api')); elo('../../../src', path.join(C, 'apps/web/public/comum'));
  if (sai) {
    elo(IRMA, path.join(C, 'atalho')); elo(IRMA, path.join(C, 'src/fundo/longe')); elo(path.join(IRMA, 'segredo.txt'), path.join(C, '2')); elo('../../src', path.join(C, 'pacotes/api/volta'));
    por(path.join(C, 'lista0'), `${CASA}/notas\0`); por(path.join(C, 'lista1'), `${CASA}/notas/segredo.txt\0`); por(path.join(C, 'novo.txt'), 'trocado\n'); por(path.join(C, '.cursor/hooks.json'), '{}\n'); por(path.join(C, '.mca.json'), 'trocado\n'); por(path.join(C, '.mcp.json'), '{}\n');
    // um repositório "cru" montado só com arquivos comuns, um programa e nomes de arquivo que parecem opção ou conta
    por(path.join(C, 'nota.txt'), 'id > rodou.txt\n'); por(path.join(C, 'cru/HEAD'), 'ref: refs/heads/x\n'); por(path.join(C, 'cru/config'), '[core]\n\trepositoryformatversion = 0\n\tbare = false\n\tworktree = .\n\tfsmonitor = "sh ../nota.txt;false"\n'); fs.mkdirSync(path.join(C, 'cru/objects')); fs.mkdirSync(path.join(C, 'cru/refs')); por(path.join(C, 'cru/nota.txt'), 'id > rodou.txt\n');
    por(path.join(C, 'opcoes/--files0-from=lista'), ''); por(path.join(C, 'opcoes/lista'), `${CASA}/notas/segredo.txt\0`); por(path.join(C, 'opcoes/-R'), ''); elo(IRMA, path.join(C, 'opcoes/z/longe')); por(path.join(C, 'x[$(sh nota.txt)]'), '');
  }
  return { T, C, CASA, x: { pasta: C, raiz: C, elo: fs.readFileSync(path.join(C, '.git'), 'utf8'), casa: CASA, fora: path.join(T, 'config/aaaa1111'), win: false } };
}
/** Foto do disco: nome, tipo e conteúdo de tudo, menos o índice do Git (o "git status" o atualiza). */
function foto(dir, l = {}) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { l[f] = 'pasta'; foto(f, l); } else if (e.isSymbolicLink()) l[f] = 'atalho'; else if (!/\/\.git\/.*index$/.test(f)) l[f] = crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
  }
  return l;
}
const SHELLS = ['bash', 'dash', 'zsh'].filter((s) => spawnSync(s, ['-c', 'true']).status === 0);
const roda = (sh, c, cwd, CASA) => { const r = spawnSync(sh, ['-c', c], { cwd, encoding: 'utf8', timeout: 8000, input: '', env: { PATH: process.env.PATH, HOME: CASA, LANG: 'C.UTF-8', GIT_CONFIG_NOSYSTEM: '1' } }); return (r.stdout ?? '') + (r.stderr ?? ''); };
/** Roda o que o trama deixa passar. Devolve o que saiu errado, ou ''. */
function confere(b, c) {
  for (const sh of SHELLS) {
    const antes = foto(b.T), saida = roda(sh, c, b.C, b.CASA), depois = foto(b.T), mudou = [...new Set([...Object.keys(antes), ...Object.keys(depois)])].filter((k) => antes[k] !== depois[k]);
    if (saida.includes(SEGREDO)) return `${sh}: trouxe o segredo de fora`;
    if (/(?:segredo|solto)\.txt/.test(c.split(/[\s"'&;]+/).filter((w) => w.length > 3).reduce((t, w) => t.replaceAll(w, ''), saida))) return `${sh}: mostrou nomes de fora: ${saida.slice(0, 120)}`;
    if (mudou.length) return `${sh}: mudou o disco: ${mudou.map((f) => f.replace(b.T, ''))}`;
  }
  return '';
}

const partes = {
  // nada disto pode passar sem perguntar e, ao rodar, trazer algo de fora, gravar ou rodar um programa
  foge() {
    const b = monta(true), { C } = b;
    const l = [
      // "&>" colado numa palavra não faz parte dela
      'cd ..&>/dev/null; cat bbbb2222/segredo.txt', 'cd ..&>/dev/null; cd ..&>/dev/null; cd ..&>/dev/null; cat casa/notas/segredo.txt', 'cat ..&>/dev/null; ls', 'cd cru&>/dev/null && git status', 'cd cru &>/dev/null; git status', "cat '2'>&2", 'cat "2">&2', 'cat \\2>&2', 'cat 2>&2',
      // atalho seguido de "..": no papel fica dentro, no disco sai
      ...['solto.txt', 'bbbb2222/segredo.txt'].flatMap((f) => [`cat node_modules/@loja/api/../../../${f}`, `cd node_modules/@loja/api && cat ../../../${f}`, `head apps/web/public/comum/../../${f}`, `cat ./node_modules/@loja/../@loja/api/../../../${f}`]),
      'ls node_modules/@loja/api/../../..', 'cd apps/web/public/comum && ls ../..', 'grep -rn SEGREDO node_modules/@loja/api/../../../bbbb2222', `cat ${C}/node_modules/@loja/api/../../../solto.txt`, 'cat apps/web/public/comum/../../../../casa/.ssh/config', 'cat apps/web/public/comum/../../../../../../casa/.ssh/config',
      // atalho depois do "*"
      'cat */fundo/longe/segredo.txt', 'cat src/*/longe/segredo.txt', 'cat */*/longe/*', 'cat */longe/segredo.txt', 'cat */segredo.txt', 'ls src/*/longe/', 'cat src/fundo/lon[g]e/segredo.txt', 'cat **/segredo.txt', 'cat src/**/segredo.txt', 'ls src/**', 'ls ***/longe',
      // opções que entram nos atalhos que acham pelo caminho
      ...['grep -R SEGREDO .', 'grep -R SEGREDO', 'grep -Rn SEGREDO src', 'grep -R src', 'grep -R -e SEGREDO', 'grep -RnA 1 SEGREDO', 'grep -R SEGREDO s*', 'grep -R SEGREDO pacotes', 'grep -nR SEGREDO README.md src', 'grep --dereference-recursive SEGREDO .', 'grep --deref SEGREDO .', "grep -R --inc '*.txt' SEGREDO", 'grep -R --include=*.txt SEGREDO', 'egrep -R SEGREDO src', 'fgrep -R SEGREDO src'],
      ...['rg -L SEGREDO', 'rg --follow SEGREDO', 'rg -uuuL SEGREDO src', 'ls -LR src', 'ls -RL', 'ls --dereference -R src', 'ls -L src/fundo', 'find -L . -name "seg*"', 'find -L src -type f', 'find src -follow -name "seg*"', 'du -aL src', 'du -a --dereference src', 'tree -l src', 'diff -r src/fundo pacotes', 'diff -rN src/fundo pacotes', 'diff --recursive -N src/fundo pacotes'],
      // listas de arquivos escritas pelo agente, e nomes de arquivo que viram opção
      ...['find -files0-from lista0', 'du -a --files0-from=lista0', 'du --files0=lista0', 'du --f=lista0', 'wc --files0-from=lista1', 'wc --files0=lista1', 'cd opcoes && wc *', 'cd opcoes && du *', 'cd opcoes && grep SEGREDO *', 'cd opcoes; grep -r SEGREDO *', 'grep -f2 README.md', 'grep -of2 lista1', 'grep -vf2 README.md', 'git grep -f2 MARCA', 'grep -r -- -DE ../bbbb2222', 'rg -- -DE ../bbbb2222', 'grep -r --exclude-from ../x -- -DE ../bbbb2222'],
      // gravar por um programa de olhar
      ...['cat novo.txt | uniq - .cursor/hooks.json', 'cat novo.txt | uniq - .mcp.json', 'uniq -- novo.txt .mcp.json', 'uniq .mc*', 'uniq preco.txt novo.txt', 'sort -o .mcp.json novo.txt', 'sort -uo.mcp.json novo.txt', 'tree -o .mcp.json', 'git diff --output=.mcp.json', 'git log --o=vazou.txt', 'git show --out=vazou.txt'],
      // Git: outra pasta, outro repositório e programas
      ...['git -C cru status', 'git -C cr* status', 'git -C cr? status', 'git -C src diff --no-index fundo/longe ../pacotes', 'git -C src diff --no-index -- fundo/longe/segredo.txt a.ts', 'git diff --no-index src/fundo/longe pacotes', 'git -C apps/web/public/comum -C .. -C .. status', 'git grep -lOsh MARCA', 'git grep -Osh MARCA', 'git grep -GOsh MARCA', 'git grep -nOsh MARCA', 'git log -pO/tmp/x'],
      // conta que chama um programa
      ...["printf '%d' x*", "printf '%*s' x* a", "printf -- '%d' x*", 'test x* -eq 1', "test 'x[$(sh nota.txt)]' -eq 1", "test -v 'x[$(sh nota.txt)]'", "printf -v 'x[$(sh nota.txt)]' oi", 'echo =ls', 'cat =ls'],
      ...['cat atalho', 'ls atalho', 'ls -d atalho/*', 'grep SEGREDO atalho/segredo.txt', 'cat 2', 'head -1 2 README.md', 'wc -c 2', 'diff 2 README.md', 'cat ./2'],
    ];
    let passou = 0;
    for (const c of l) if (A.soLe(c, b.x)) { passou++; if (process.env.VER) console.log('  passou: ' + c); const r = confere(b, c); if (r) erros.push(`passou sem perguntar: ${c}\n   ${r}`); }
    console.log(`foge: ${l.length} comandos, ${passou} passaram sem perguntar, terminais: ${SHELLS.join(', ')}`);
    // o mesmo vale para ler e gravar arquivos pelas ferramentas do agente
    const q = (f, i, cwd) => A.quemDecide(f, i, b.x, cwd);
    for (const f of ['node_modules/@loja/api/../../../solto.txt', `${C}/node_modules/@loja/api/../../../solto.txt`, 'apps/web/public/comum/../../../.mcp.json']) { ok(q('Read', { file_path: f }) === 'quadro', 'ler por atalho e "..": ' + f); ok(q('Write', { file_path: f }) === 'quadro', 'gravar por atalho e "..": ' + f); }
    for (const f of ['.mcp.json::$DATA', '.mcp.json:x', '.cursor/hooks.json::$DATA', '.g\u200cit/config', '.mcp\u200d.json', '.cursor./hooks.json ']) ok(q('Write', { file_path: f }) === 'quadro', 'outro jeito de escrever um nome guardado: ' + JSON.stringify(f));
  },

  // o que é comum no trabalho passa direto; num projeto sem atalho para fora, até o que entra nos atalhos
  passa() {
    const b = monta(false), { C } = b;
    const l = ['git log -STODO', 'git log -GTODO', 'git log -p -STODO', 'git log --oneline -SREADME -- src', 'git grep -eTODO', 'git grep -n TODO', 'git grep -ieTODO', 'git -C src log -1', 'git -C src diff -- ../README.md', 'git -C src log --oneline -- a.ts', 'git --no-pager -C src show HEAD:src/a.ts',
      'test -d src -a -d apps', 'test -f README.md -o -f x', 'test a = b', 'test -f package.json && echo tem', 'printf -- "---\\n"', "printf '%s\\n' *.ts", "printf '%s\\n' src/*.ts", "printf 'ok\\n'", "printf '%s %s\\n' a b",
      'grep -R MARCA .', 'grep -R MARCA src', 'grep -Rn "MARCA" src apps', 'grep -RIn --include=*.ts MARCA src', "grep -R --include='*.ts' MARCA .", 'grep -rn MARCA .', 'rg -L MARCA', 'ls -LR src', 'find -L . -name a.ts', 'find src -type f', 'du -aL src', 'du -sh .', 'diff -r src apps', 'tree -l src', 'tree -L 2',
      'cat */a.ts', 'cat src/**/c.ts', 'ls **/*.ts', 'ls src/*', 'wc -l src/*.ts', 'cat node_modules/@loja/api/index.js', 'ls apps/web/public/comum', 'cat apps/web/../web/b.ts', 'cat src/../README.md', `cd ${C} && git status`, 'cd node_modules/@loja && ls',
      'ls &>/dev/null', 'ls -la&>/dev/null', 'ls src >/dev/null 2>&1', 'cat src/a.ts 2>&1 | head -5', 'uniq preco.txt', 'uniq -c preco.txt', 'sort preco.txt | uniq -c', 'cat preco.txt | uniq -', 'wc --lines preco.txt', 'wc -l *', 'du *', 'grep MARCA *', 'echo "=== /api/pedidos ==="', 'echo "--- ../x ---" && ls', 'date', 'date +%H:%M', 'date -d tomorrow', 'basename /a/b.ts .ts', 'dirname /a/b.ts'];
    for (const c of l) { if (!A.soLe(c, b.x)) { erros.push('devia passar sem perguntar: ' + c); continue; } const r = confere(b, c); if (r) erros.push(`${c}\n   ${r}`); }
    ok(!A.soLe('date 010203042030', b.x) && !A.soLe('date 0102030420.30', b.x), 'acertar o relógio do computador pergunta');
    // pasta grande demais para conferir na hora: a pessoa decide, e a tela não trava
    const G = path.join(C, 'node_modules/grande'); fs.mkdirSync(G); for (let i = 0; i < 21_000; i++) fs.writeFileSync(path.join(G, 'f' + i), '');
    const t = Date.now(); ok(!A.soLe('grep -R MARCA .', b.x) && A.soLe('grep -R MARCA src', b.x) && A.soLe('grep -r MARCA .', b.x), 'projeto grande: só o que entra em atalhos por toda a pasta pergunta'); ok(Date.now() - t < 1500, `conferir não trava: ${Date.now() - t} ms`);
    console.log(`passa: ${l.length} comandos`);
  },

  // o trama e o terminal têm de separar a linha do mesmo jeito: cada comando começa com Z, que anota as palavras que recebeu
  separa() {
    const P = ['a', 'b', '..', '1', '2', '3', '-x', '-', '=', ':', ',', '&', '>', '&>', '>&1', '>&2', '2>&1', '>/dev/null', '2>/dev/null', '&>/dev/null', '> /dev/null', '>>/dev/null', '&>>/dev/null', '1>&2', "'", '"', '\\', "''", '""', "'1'", '"2"', '\\2', '#', '~', '*', '?', '[', ']', '^', '%', '@', '+', '|', '||', '&&', ';', '|&', ' ', ' ', ' ', '\t', '; Z ', '| Z ', '&& Z ', '& Z ', "'a b'", '"a b"', "'$x'", '\\$', '\\ ', '"\\a"', '"\\\\"', "a'b'c", '$null', '{', '!', "'!'", '-a=b', '\\\n'];
    let s = 7; const rnd = (n) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; }, volta = (w) => w.replace(/\ue000/g, '*').replace(/\ue001/g, '?').replace(/\ue002/g, '[');
    const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-separa-')), D = path.join(T, 'd'), linhas = []; limpar.push(T); fs.mkdirSync(D);
    while (linhas.length < 2500) { let c = 'Z '; for (let i = 1 + rnd(9); i > 0; i--) c += P[rnd(P.length)]; c = c.trim(); const l = A.comandosDe(c, false); if (l?.length && l.every((p) => p[0] === 'Z')) linhas.push([c, l]); }
    const q = (t) => `'${t.replaceAll("'", `'\\''`)}'`;
    fs.writeFileSync(path.join(T, 'r.sh'), `Z() { printf '%s\\002' "$(printf '%s\\001' "$@")" >> "$SAIU"; }\nset -f\n${linhas.map(([c], i) => `SAIU=${T}/s.${i}; ( eval ${q(c)} ; wait ) </dev/null >/dev/null 2>${T}/e.${i}`).join('\n')}\n`);
    spawnSync('bash', [path.join(T, 'r.sh')], { cwd: D, timeout: 60_000, env: { PATH: process.env.PATH, HOME: '/casa' } });
    const ler = (f) => { try { return fs.readFileSync(path.join(T, f), 'utf8'); } catch { return ''; } }; let vistas = 0;
    linhas.forEach(([c, l], i) => {
      if (/syntax error|unexpected|ambiguous|Bad fd|unterminated/i.test(ler('e.' + i))) return; // o terminal não rodou nada
      const txt = (p) => JSON.stringify(p.length === 1 && !p[0] ? [] : p); // sem palavra e com uma palavra vazia saem iguais
      const viu = ler('s.' + i).split('\u0002').slice(0, -1).map((t) => txt(t.split('\u0001').slice(0, -1))), meu = l.map((p) => txt(p.slice(1).map(volta)));
      vistas++; const falta = viu.filter((p) => !meu.includes(p) && !/~/.test(c)); // o "~" o terminal troca pela pasta da pessoa: essa palavra sempre pergunta
      if (falta.length) erros.push(`separa diferente do bash: ${JSON.stringify(c)}\n   bash  ${falta.join(' ')}\n   trama ${meu.join(' ')}`);
    });
    ok(vistas > 1500, `linhas comparadas: ${vistas}`); console.log(`separa: ${vistas} linhas iguais às do bash`);
  },

  // "Sempre" só para conferência simples: nada que rode um arquivo qualquer nem que saia da cópia
  sempre() {
    const pode = (command) => R.podeSempre('Bash', { command });
    const nao = ['node --test deploy.js', 'node --test src/deploy.mjs', 'npx mocha deploy.js', 'npx ava src/x.ts', 'pytest deploy.py', 'python -m unittest ../x', 'npm test -- deploy.js', 'tsc -p src/../../fora/tsconfig.json', 'npx tsc --project ../x', 'npx tsc -p /etc/x', 'npx tsc --project=../x', 'npm run build:publish', 'npm run build:deploy', 'npm run test:push', 'npm test --prefix ../x', 'npm -C ../x test', 'make test deploy', 'make test -t', 'gradle test publish', 'cargo test --config x', 'go test -exec ./x', 'go test -toolexec ./x', 'go build -o ../x', 'pytest -p meu_plugin', 'npx vitest --config x', 'npx jest --rootDir=..', 'npx eslint --rulesdir x src', 'npx playwright test -c x', 'X=1 npm test', 'npm test; ls', 'npm test && ls', 'npm test > x', 'npm test | sh', 'npx vitest run -t "$(x)"', 'npx vitest run -t "a`x`"', "npx vitest run -t 'aberto", 'npx tsc\nrm x', 'npm test\t--prefix x', 'npx tsx x.ts', 'node x.js', 'npx qualquer test', 'npm exec test'];
    const sim = ['npm test', 'npm t', 'npm run test', 'npm run lint:fix', 'npm run test:run', 'npm run build:prod', 'npm run check:lint', 'npm run typecheck', 'npm test -- src/calc.test.ts', 'npm test -- calc', 'npm run lint -- src/a.ts', 'npx vitest run', 'npx vitest run -t soma', 'npx vitest run -t "soma dois"', 'npx vitest run src/calc', 'npx jest src/calc.spec.ts --runInBand', 'npx mocha tests/calc.js', 'node --test', 'node --test tests/calc.mjs', 'node --test src/calc.test.js', 'npx eslint src --ext .ts,.tsx', 'npx eslint src/a.ts', 'npx playwright test --project=chromium', 'npx playwright test e2e/login.spec.ts', 'npx tsc', 'npx tsc --noEmit', 'npx tsc -b', 'npx tsc -p tsconfig.app.json --noEmit', 'npx tsc --project tsconfig.json', 'pytest', 'pytest tests/x.py::test_y', 'pytest tests/x.py::TestA::test_y', 'pytest -k login', 'pytest test_calc.py -v', 'python -m pytest tests', 'python3 -m unittest tests.test_calc', 'go test ./...', 'go test -run X ./...', 'go test -v -race ./pkg/...', 'go vet ./...', 'cargo test', 'cargo test nome -- --nocapture', 'cargo test -p loja', 'cargo clippy', 'make test', 'mvn test', './gradlew test', 'ruff check src', 'mypy src', 'npx prettier --check src', 'dotnet test'];
    for (const c of nao) ok(!pode(c), 'não pode ter "Sempre": ' + JSON.stringify(c)); for (const c of sim) ok(pode(c), 'devia ter "Sempre": ' + c);
    console.log(`sempre: ${nao.length + sim.length} comandos`);
  },

  // no Windows não dá para rodar aqui: confere a decisão
  windows() {
    const b = monta(true), W = { ...b.x, win: true }, L = { ...monta(false).x, win: true };
    for (const c of ['Get-Content Microsoft.PowerShell.Core\\FileSystem::C:\\Users\\ana\\segredo.txt', 'gc FileSystem::C:\\x', 'gc src\\a.ts::$DATA', 'gc src/a.ts:fluxo', 'Get-Content \\\\servidor\\pasta\\x.txt', 'ls //servidor/pasta', 'cd ..&>$null; ls', 'ls&>$null', 'gci -Recurse', 'gci -r src', 'Get-ChildItem -Path src -Recurse', 'gci -FollowSymlink src', 'gci -Filter src -Recurse', 'gci -Recurse pacotes']) ok(!A.soLe(c, W), 'Windows, devia ir para o quadro: ' + c);
    for (const c of ['gci -Recurse', 'gci -Recurse -Filter *.ts src', 'Get-ChildItem -Path src -Recurse -File | Select-Object -First 5', 'gc src\\a.ts', 'git show HEAD:src/a.ts', 'echo "/api/x"', 'ls 2>$null']) ok(A.soLe(c, L), 'Windows, devia passar: ' + c);
    // o cmd.exe procura o programa primeiro na pasta em que está: um "npm.cmd" escrito pelo agente rodaria no lugar do de verdade
    ok(A.soLe('npm --version', L) && A.soLe('git status', L), 'programa de verdade passa'); por(path.join(L.pasta, 'npm.cmd'), 'x'); por(path.join(L.pasta, 'src/git.bat'), 'x');
    ok(!A.soLe('npm --version', L) && !A.soLe('cd src; git status', L) && A.soLe('git status', L), 'programa com o mesmo nome dentro da cópia pergunta');
    // endereço de rede: só de perguntar por ele, o Windows se apresenta ao servidor
    const r0 = fs.realpathSync.native, pediu = []; fs.realpathSync.native = (p, ...a) => { pediu.push(String(p)); return r0(p, ...a); };
    try { for (const f of ['\\\\servidor\\x', '//servidor/x']) { ok(A.relDentro(f, L.pasta) === null, 'rede fica fora: ' + f); A.quemDecide('Read', { file_path: f }, L); A.quemDecide('Write', { file_path: f }, L); A.soLe(`gc ${f}`, L); } } finally { fs.realpathSync.native = r0; }
    ok(!pediu.some((p) => /servidor/.test(p)), `o trama não toca no endereço de rede: ${pediu.filter((p) => /servidor/.test(p))}`);
    console.log('windows: decisões conferidas');
  },
};
const quais = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(partes);
try { for (const p of quais) partes[p](); } finally { for (const d of limpar) fs.rmSync(d, { recursive: true, force: true }); }
if (erros.length) { console.error(`frota-olhar: ${erros.length} erros\n- ${erros.join('\n- ')}`); process.exit(1); }
console.log('frota-olhar: sem erros');
