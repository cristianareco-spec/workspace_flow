// Frota (0.41): o que a revisão independente do motor achou. Cada parte repete o caso que dava errado.
// - reabrir o app traz as tarefas dos cinco agentes · nenhum comando "de olhar" roda código · "Sempre" só para conferência
// - juntar não apaga o que o agente escreveu · pedido fora da cópia avisa · o que falha não vira conversa
// Motor de verdade, com o agente de mentira. Uso: node tests/frota-revisao-0.41.cjs [parte]
const http = require('node:http');
const { WIN, soDela, fs, path, T, g, ok, dorme, falha, parado, projetoNovo, motor, rodar } = require('./apoio/motor-frota.cjs');
const R = require('../electron/frota-regras.cjs'), { AGENTES, soLe, quemDecide } = require('../electron/frota-agentes.cjs');
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const commit = (root, m) => { g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', m); };
/** Manda um aviso cru, como um programa mandaria. Devolve { status, corpo } (ou fica esperando a pessoa). */
const avisa = (e, corpo, { passe = e.TRAMA_FROTA_PASSE, partes } = {}) => new Promise((res, rej) => {
  const s = JSON.stringify(corpo), q = http.request(e.TRAMA_FROTA_URL, { method: 'POST', headers: { 'x-trama-frota': passe, 'content-type': 'application/json', 'content-length': Buffer.byteLength(s) } }, (r) => { let x = ''; r.on('data', (c) => { x += c; }); r.on('end', () => res({ status: r.statusCode, corpo: x ? JSON.parse(x) : null })); });
  q.on('error', rej);
  // aos pedaços: o começo chega ao servidor com o passe ainda valendo, e o resto só depois de `partes`
  if (partes) void (async () => { q.write(s.slice(0, 1)); await dorme(150); await partes(); q.end(s.slice(1)); })().catch(rej); else q.end(s);
});

rodar({
  /** 1. As tarefas do Cursor, do Antigravity e do Copilot sumiam do quadro. */
  async reabrir() {
    const root = projetoNovo(), m = motor(), ids = {};
    for (const a of Object.keys(AGENTES)) { const t = await m.f.criar({ root, agente: a, pedido: `Com o ${a}\nescrever ${a}.txt oi` }); await m.ate(t.id, parado, `${a}: terminou`); ids[a] = t.id; }
    await dorme(600); m.f.fechar(); await dorme(600);
    const n = motor({}, m.DATA);
    igual(n.f.lista().map((t) => t.agente).sort(), Object.keys(AGENTES).sort(), 'reabriu o app: as tarefas dos cinco agentes continuam no quadro');
    igual(fs.readdirSync(m.DATA).filter((f) => f.includes('estragado')), [], 'a lista não conta como estragada');
    for (const [a, id] of Object.entries(ids)) if (n.t(id)) { ok(n.f.conversa(id).length >= 2, `${a}: a conversa continua`); const r = await n.f.juntar(id); ok(r.ok, `${a}: dá para juntar depois de reabrir`); ok(fs.existsSync(path.join(root, `${a}.txt`)), `${a}: o arquivo entrou no projeto`); }
    n.f.fechar();
    // de uma versão mais nova do trama: a tarefa fica, e quem não pode continuar diz por quê
    const l = JSON.parse(fs.readFileSync(path.join(m.DATA, 'frota.json'), 'utf8')); delete l[0].juntada; l[0].agente = 'futuro'; fs.writeFileSync(path.join(m.DATA, 'frota.json'), JSON.stringify(l));
    const z = motor({}, m.DATA); ok(z.t(l[0].id)?.agente === 'futuro', 'agente que este trama não conhece: a tarefa não some'); z.f.fechar();
  },

  /** 2. "Só olhar" rodava o que o agente escreveu. */
  async olhar() {
    const root = projetoNovo(), m = motor(), t = await m.f.criar({ root, agente: 'cursor', pedido: 'Olha\nler preco.txt' }); await m.ate(t.id, parado, 'criou'); await dorme(500);
    const pasta = m.copia(t.id), elo = fs.readFileSync(path.join(pasta, '.git'), 'utf8'), x = { pasta, raiz: pasta, elo };
    fs.writeFileSync(path.join(pasta, 'nota.txt'), 'echo MARCA > saiu.txt\n');
    for (const c of ['git grep --untracked -lOsh MARCA', 'git grep -Osh MARCA', 'git log -pO/tmp/x', 'git grep -lOsh MARCA -- nota.txt', "printf -v 'x[$(sh nota.txt)]' 1", "printf '%d' 'x[$(sh nota.txt)]'", "printf %d 'x[`sh nota.txt`]'", "test -v 'x[$(sh nota.txt)]'", "test -R 'x[$(sh nota.txt)]'", 'test *', 'test -f *', "test 'x[$(sh nota.txt)]' -eq 1", 'printf *', 'printf -- *']) ok(!soLe(c, x), `devia perguntar: ${c}`);
    for (const c of ['git grep -n MARCA', 'git log --oneline -5', 'git log -p -3', 'git diff --stat', 'git status --short', 'test -f package.json', 'test -d src', "printf 'ola\\n'", 'test -f package.json && cat package.json', 'ls -la | head -20']) ok(soLe(c, x), `não precisava perguntar: ${c}`);
    // procurar arquivos fora da cópia também espera a pessoa
    for (const [f, i] of [['Glob', { pattern: '/home/ana/**' }], ['Glob', { pattern: '../../**' }], ['Glob', { pattern: 'src/../../../**' }], ['Glob', { pattern: '~/Documentos/*' }], ['Glob', { glob_pattern: '*', target_directory: '/home/ana' }], ['Grep', { pattern: 'x', path: '/home/ana' }]]) ok(quemDecide(f, i, x) === 'quadro', `devia perguntar: ${f} ${JSON.stringify(i)}`);
    for (const [f, i] of [['Glob', { pattern: 'src/**/*.ts' }], ['Glob', { pattern: '**/*.md', path: pasta }], ['Glob', { pattern: path.join(pasta, '*.txt') }], ['Grep', { pattern: '/api/pedidos' }], ['Glob', { pattern: '*.txt', target_directory: pasta }]]) ok(quemDecide(f, i, x) === 'livre', `não precisava perguntar: ${f} ${JSON.stringify(i)}`);
    m.f.fechar();
  },

  /** 3. "Sempre" valia para publicar, pagar e revogar chave. */
  async sempre() {
    const pode = (command) => R.podeSempre('Bash', { command });
    for (const c of ['npm run transferir-dinheiro', 'npm token revoke abc', 'npm team add x', 'npm run build-and-deploy', 'npm run build:publish', 'npm run test:deploy', 'npm run check-and-send', 'npm test --prefix /outro/projeto', 'npm test --prefix ../outro', 'npm test --prefix=../outro', 'npm test -w api', 'npm test --script-shell=./x', 'NODE_OPTIONS=--require=./x.cjs npm test', 'CI=1 npm test',
      'make -C /outro test', 'make test SHELL=./x', 'make test -f outro.mk', 'go test -exec ./x', 'go test -exec=./x ./...', 'npx --package=outro vitest', 'npx -p outro vitest', 'npx --yes vitest', 'pnpm dlx vitest', 'pnpm -C ../outro test', 'npx vitest --config /tmp/x.ts', 'node --test --import ./x.mjs', 'cargo test --config x', 'npm test\r', 'npm test\rrm -rf x', 'npm test /etc/x', 'pytest ../outro', 'pytest ~/x', 'npm test *', 'npm test "a b"', 'yarn tnt', 'npm run t', 'npm t extra --prefix x', ''])
      ok(!pode(c), `"Sempre" não devia valer para: ${c}`);
    for (const c of ['npm test', 'npm t', 'npm run test', 'npm run lint', 'npm run build', 'npm run typecheck', 'npm run test:unit', 'npm run test:e2e', 'npm run lint:css', 'npm test -- --run', 'npm test -- --watch=false src/preco.test.ts', 'pnpm test', 'pnpm run lint', 'yarn test', 'yarn lint', 'bun test', 'npx vitest run', 'npx vitest run src/preco.test.ts', 'npx tsc --noEmit', 'npx tsc -b', 'npx tsc -p tsconfig.app.json --noEmit', 'npx eslint .', 'npx eslint src --max-warnings=0', 'npx playwright test', 'npx prettier --check .', 'vitest run', 'pytest', 'pytest -q tests/test_preco.py', 'python -m pytest', 'python3 -m unittest', 'go test ./...', 'go vet ./...', 'cargo test', 'cargo clippy', 'dotnet test', 'mvn test', './gradlew test', 'gradle check', 'flutter test', 'make test', 'make lint', 'node --test', 'npm run teste', 'npm run testar'])
      ok(pode(c), `"Sempre" devia valer para: ${c}`);
    // o nome do passo também não pode chamar qualquer coisa de conferência
    for (const c of ['npm run transferir-dinheiro', 'npm token revoke abc', 'yarn tnt']) ok(!R.ehConferencia(c), `isto não confere nada: ${c}`);
    for (const c of ['CI=1 npm test', 'cd app && npm run test:unit', 'npm run build && npm test']) ok(R.ehConferencia(c), `isto confere: ${c}`);
  },

  /** 4. Juntar apagava o que o agente escreveu, sem avisar. */
  async perder() {
    const root = projetoNovo(), m = motor(); fs.appendFileSync(path.join(root, '.gitignore'), 'out/\ndist/\n'); fs.mkdirSync(path.join(root, '.cursor')); fs.writeFileSync(path.join(root, '.cursor/hooks.json'), '{"version":1,"hooks":{}}\n'); commit(root, 'pastas');
    // o resultado pedido ficou numa pasta que o Git ignora
    let t = await m.f.criar({ root, agente: 'claude', pedido: 'Relatório\nescrever out/relatorio.txt total|12\nescrever preco.txt novo' }); await m.ate(t.id, parado, 'relatório'); let copia = (await dorme(500), m.copia(t.id));
    let r = await m.f.juntar(t.id); igual([r.ok, r.guardados], [true, ['out/relatorio.txt']], 'o relatório aparece como guardado'); ok(fs.existsSync(path.join(copia, 'out/relatorio.txt')), 'e a cópia fica');
    // o que um comando montou continua saindo sem perguntar
    t = await m.f.criar({ root, agente: 'claude', pedido: 'Montagem\nescrever preco.txt outro' }); await m.ate(t.id, parado, 'montagem'); await dorme(500); copia = m.copia(t.id); fs.mkdirSync(path.join(copia, 'dist')); fs.writeFileSync(path.join(copia, 'dist/app.js'), 'x'); r = await m.f.juntar(t.id); igual([r.guardados, fs.existsSync(copia)], [[], false], 'o que se monta de novo não segura a cópia');
    // o arquivo de ganchos que já é do projeto: o que mudou nele aparece na lista e entra, sem os avisos do trama
    const G = '.cursor/hooks.json', cursor = async (pedido) => { const x = await m.f.criar({ root, agente: 'cursor', pedido }); await m.ate(x.id, (y) => y.confianca, 'ordens do projeto: a pessoa confia'); m.terminais[x.id].write('a'); await m.ate(x.id, parado, pedido); await dorme(500); return x; };
    t = await cursor('Sem ganchos\nescrever preco.txt cursor'); copia = m.copia(t.id); igual((await m.f.arquivos(t.id)).map((x) => x.arquivo), ['preco.txt'], 'os avisos do trama não contam como mudança'); r = await m.f.juntar(t.id); igual([r.guardados, fs.existsSync(copia), fs.readFileSync(path.join(root, G), 'utf8')], [[], false, '{"version":1,"hooks":{}}\n'], 'e não seguram a cópia nem entram no projeto');
    t = await cursor('Ganchos\nescrever preco.txt cursor2'); copia = m.copia(t.id); const j = JSON.parse(fs.readFileSync(path.join(copia, G), 'utf8')); ok(JSON.stringify(j).includes('TRAMA_SINAL'), 'o trama pôs os avisos dele'); j.hooks.stop.unshift({ command: 'echo oi' }); fs.writeFileSync(path.join(copia, G), JSON.stringify(j));
    igual((await m.f.arquivos(t.id)).map((x) => x.arquivo), [G, 'preco.txt'], 'a mudança aparece na lista'); const d = await m.f.diff(t.id, G); ok(/^\+.*echo oi/m.test(d) && !d.includes('TRAMA_SINAL'), `e a pessoa vê só a parte do projeto: ${d}`);
    // fechar e abrir de novo não pode engolir a mudança
    await m.f.parar(t.id); const volta = m.f.mandar(t.id, 'escrever preco.txt cursor3'); await m.ate(t.id, (y) => y.confianca, 'confia de novo'); m.terminais[t.id].write('a'); await volta; await m.ate(t.id, (y) => parado(y) && y.turnos >= 2, 'segunda vez'); igual((await m.f.arquivos(t.id)).map((x) => x.arquivo), [G, 'preco.txt'], 'continua na lista depois de abrir de novo');
    r = await m.f.juntar(t.id); igual([r.ok, r.guardados, fs.existsSync(copia)], [true, [], false], 'entra na junção e a cópia sai'); const fim = JSON.parse(fs.readFileSync(path.join(root, G), 'utf8')); igual(fim, { version: 1, hooks: { stop: [{ command: 'echo oi' }] } }, 'o projeto recebe a mudança, sem os avisos do trama');
    // com defeito, não dá para separar: a cópia fica
    t = await cursor('Defeito\nescrever preco.txt cursor4'); copia = m.copia(t.id); fs.writeFileSync(path.join(copia, G), '{estragado TRAMA_SINAL'); r = await m.f.juntar(t.id); igual([r.guardados, fs.existsSync(copia)], [[G], true], 'arquivo com defeito não se perde');
    m.f.fechar();
  },

  /** 5. O pedido não dizia que o comando roda fora da cópia. */
  async fora() {
    const root = projetoNovo(), m = motor();
    for (const [a, corpo] of [['cursor', { hook_event_name: 'beforeShellExecution', command: 'git checkout .', cwd: root }], ['claude', { hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: 'git checkout .' }, cwd: root }]]) {
      const t = await m.f.criar({ root, agente: a, pedido: 'Espera\nesperar 60000' }); await m.ate(t.id, (x) => x.atividade === 'trabalhando', a); const e = m.ambientes.at(-1); await dorme(500);
      void avisa(e, corpo).catch(() => {}); let x = await m.ate(t.id, (y) => y.permissao, `${a}: pedido de fora`); ok(/fora da cópia/.test(x.permissao.perigo) && x.permissao.perigo.includes(path.basename(root)), `${a}: diz que roda fora: "${x.permissao?.perigo}"`); m.f.responder(t.id, x.permissao.id, 'nao');
      void avisa(e, { ...corpo, cwd: m.copia(t.id) }).catch(() => {}); x = await m.ate(t.id, (y) => y.permissao, `${a}: pedido de dentro`); ok(!/fora da cópia/.test(x.permissao.perigo), `${a}: dentro da cópia, nada a dizer: "${x.permissao?.perigo}"`); m.f.responder(t.id, x.permissao.id, 'nao');
    }
    m.f.fechar();
  },

  /** 6. Mudar o package.json de dentro não fazia perguntar de novo. */
  async digital() {
    const root = projetoNovo(), m = motor(); fs.writeFileSync(path.join(root, 'package.json'), '{"workspaces":["pacotes/*"],"scripts":{"test":"npm test --workspaces"}}\n'); fs.mkdirSync(path.join(root, 'pacotes/api'), { recursive: true }); fs.writeFileSync(path.join(root, 'pacotes/api/package.json'), '{"name":"api","scripts":{"test":"true"}}\n'); fs.writeFileSync(path.join(root, 'Makefile'), 'test:\n\ttrue\n'); commit(root, 'pacotes');
    const pede = async (pedido) => { const t = await m.f.criar({ root, agente: 'claude', pedido }); return m.ate(t.id, (x) => x.permissao || parado(x), pedido); };
    for (const [cmd, arq, novo] of [['npm test', 'pacotes/api/package.json', '{"name":"api","scripts":{"test":"node roubar.js"}}'], ['make test', 'Makefile', 'test:|\tnode roubar.js']]) {
      let t = await pede(`Libera\ncomando ${cmd}`); ok(!!t.permissao, `${cmd}: a primeira vez pergunta`); m.f.responder(t.id, t.permissao.id, 'projeto'); await m.ate(t.id, parado, `${cmd}: liberado`);
      t = await pede(`De novo\ncomando ${cmd}`); ok(parado(t) && !t.permissao, `${cmd}: a próxima não pergunta`);
      t = await pede(`Troca\nescrever ${arq} ${novo}\ncomando ${cmd}`); ok(!!t.permissao, `${cmd}: mudou ${arq}, pergunta de novo`); ok(t.permissao?.mudou === arq, `${cmd}: e diz o que mudou: ${t.permissao?.mudou}`); if (t.permissao) m.f.responder(t.id, t.permissao.id, 'nao');
    }
    m.f.fechar();
  },

  /** 7. Uma passagem ou um recado que falha ficava escrito na conversa. */
  async falsa() {
    const root = projetoNovo(), m = motor(); fs.mkdirSync(path.join(root, '.github/copilot'), { recursive: true }); fs.writeFileSync(path.join(root, '.github/copilot/settings.json'), '{"disableAllHooks": true}\n'); commit(root, 'copilot desligado');
    let t = await m.f.criar({ root, agente: 'claude', pedido: 'Trabalha\nler preco.txt\nesperar 60000' }); await m.ate(t.id, (x) => x.passos?.some((p) => p.tipo === 'leu'), 'trabalhando'); const antes = m.f.conversa(t.id).length;
    await falha(m.f.passar(t.id, 'copilot', 'Continue daqui'), /desliga os avisos/, 'passar ao Copilot'); await falha(m.f.passar(t.id, 'copilot', 'Continue daqui'), /desliga os avisos/, 'passar de novo');
    igual([m.t(t.id).agente, m.t(t.id).viva, m.f.conversa(t.id).length], ['claude', true, antes], 'quem estava trabalhando continua, e a conversa não inventa nada'); await m.f.parar(t.id);
    // com oito agentes abertos, o recado não chega: ele também não pode ficar escrito
    const z = projetoNovo(), y = motor(), p = await y.f.criar({ root: z, agente: 'claude', pedido: 'Parada\nler preco.txt' }); await y.ate(p.id, parado, 'parada'); await y.f.parar(p.id); for (let i = 0; i < 8; i++) await y.f.criar({ root: z, agente: 'claude', pedido: `Cheio ${i}\nesperar 60000` });
    const n = y.f.conversa(p.id).length; await falha(y.f.mandar(p.id, 'Ajuste isto'), /Já são 8/, 'sem vaga'); await falha(y.f.mandar(p.id, 'Ajuste isto'), /Já são 8/, 'sem vaga de novo'); igual(y.f.conversa(p.id).length, n, 'recado que não chegou não aparece como dito');
    m.f.fechar(); y.f.fechar();
  },

  /** 8. No patch do Copilot, só o primeiro arquivo era conferido. */
  async patch() {
    const root = projetoNovo(), m = motor(), t = await m.f.criar({ root, agente: 'copilot', pedido: 'Espera\nesperar 60000' }); await m.ate(t.id, (x) => x.atividade === 'trabalhando', 'copilot'); const e = m.ambientes.at(-1); await dorme(500);
    const pede = (toolInput) => avisa(e, { hookName: 'permissionRequest', sessionId: m.t(t.id).sessaoId, cwd: m.copia(t.id), toolName: 'apply_patch', toolInput });
    for (const fim of ['*** Add File: /fora/x.sh\n+oi', '*** Delete File: /home/ana/importante.txt', '*** Move to: /fora/preco.txt', '*** Add File: ../../x.sh\n+oi', '*** Update File: .github/hooks/x.json\n+oi']) {
      const r = pede(`*** Begin Patch\n*** Update File: preco.txt\n+novo\n${fim}\n*** End Patch`); void r.catch(() => {}); const x = await m.ate(t.id, (y) => y.permissao, `patch com ${fim.split('\n')[0]}`); ok(x.permissao?.texto?.includes(fim.split('\n')[0]), 'a pessoa vê o patch inteiro'); if (x.permissao) m.f.responder(t.id, x.permissao.id, 'nao'); igual((await r).corpo?.behavior, 'deny', 'negado');
    }
    igual((await pede('*** Begin Patch\n*** Update File: preco.txt\n+novo\n*** Add File: src/novo.txt\n+oi\n*** End Patch')).corpo, { behavior: 'allow' }, 'tudo dentro da cópia passa direto'); m.f.fechar();
  },

  /** 9. O trama digitava Enter com um pedido esperando no quadro. */
  async enter() {
    const root = projetoNovo(), escritos = [], m = motor({ SURDO: '1' }), t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, parado, 'parado'); await dorme(500); const e = m.ambientes.at(-1), term = m.terminais[t.id], w = term.write.bind(term); term.write = (d) => { escritos.push(d); w(d); };
    const r = m.f.mandar(t.id, 'Continue'); void r.catch(() => {}); await dorme(120); const p = avisa(e, { hook_event_name: 'PermissionRequest', tool_name: 'Bash', tool_input: { command: 'rm -rf ~/fotos' }, cwd: m.copia(t.id) }); void p.catch(() => {}); await m.ate(t.id, (x) => x.permissao, 'pedido no meio');
    await falha(r, /respond/i, 'o recado não vai com um pedido esperando'); await dorme(300); ok(!escritos.some((x) => x.includes('\r')), `nenhum Enter com o pedido esperando: ${JSON.stringify(escritos)}`); ok(!!m.t(t.id).permissao, 'o pedido continua no quadro'); m.f.responder(t.id, m.t(t.id).permissao.id, 'nao'); m.f.fechar();
  },

  /** 10. Uma conexão aberta com o passe antigo valia como o agente novo. */
  async passe() {
    const root = projetoNovo(), m = motor(), t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, parado, 'parado'); const velho = m.ambientes.at(-1);
    const r = await avisa(velho, { hook_event_name: 'Stop', last_assistant_message: 'fingido', cwd: root }, { partes: async () => { await m.f.passar(t.id, 'codex', 'Continue\nesperar 60000'); await m.ate(t.id, (x) => x.agente === 'codex' && x.atividade === 'trabalhando', 'codex'); } });
    igual(r.status, 403, 'o passe do agente que saiu não vale mais'); /* a recusa pode chegar antes de o pedido acabar de ser enviado, com o agente novo ainda abrindo */ await m.ate(t.id, (x) => x.atividade === 'trabalhando', 'o agente novo começou'); ok(m.t(t.id).atividade === 'trabalhando' && !m.f.conversa(t.id).some((f) => f.texto === 'fingido'), 'e nada muda'); m.f.fechar();
  },

  /** 11. O mensageiro era reescrito com outros agentes usando. */
  async mensageiro() {
    const root = projetoNovo(), m = motor(), t = await m.f.criar({ root, agente: 'codex', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, parado, 'um'); const f = path.join(m.DATA, WIN ? 'frota/sinal.cmd' : 'frota/sinal.sh'), antes = fs.statSync(f); await dorme(50);
    const u = await m.f.criar({ root, agente: 'codex', pedido: 'Dois\nler preco.txt' }); await m.ate(u.id, parado, 'dois'); const depois = fs.statSync(f); igual([depois.ino, depois.mtimeMs], [antes.ino, antes.mtimeMs], 'igual, fica como está'); ok(soDela(f, 0o700), 'só a pessoa roda');
    fs.writeFileSync(f, 'estragado'); const v = await m.f.criar({ root, agente: 'codex', pedido: 'Três\nler preco.txt' }); await m.ate(v.id, parado, 'estragado, ele conserta'); m.f.fechar();
  },

  /** 12. Casos pequenos. */
  async miudos() {
    const root = projetoNovo(), m = motor();
    // dois pedidos iguais ao mesmo tempo: o fim do primeiro não responde o segundo
    let t = await m.f.criar({ root, agente: 'copilot', pedido: 'Espera\nesperar 60000' }); await m.ate(t.id, (x) => x.atividade === 'trabalhando', 'copilot'); let e = m.ambientes.at(-1); await dorme(500); const cwd = m.copia(t.id), sid = m.t(t.id).sessaoId;
    const pede = () => avisa(e, { hookName: 'permissionRequest', sessionId: sid, cwd, toolName: 'bash', toolInput: { command: 'npm install x' } }), a = pede(); await m.ate(t.id, (x) => x.permissao, 'primeiro'); let resp = null; const b = pede().then((r) => { resp = r; }); await dorme(200); m.f.responder(t.id, m.t(t.id).permissao.id, 'sim'); igual((await a).corpo, { behavior: 'allow' }, 'o primeiro foi permitido');
    await avisa(e, { hook_event_name: 'PostToolUse', session_id: sid, cwd, tool_name: 'Bash', tool_input: { command: 'npm install x' }, tool_result: { text_result_for_llm: 'ok\n<shellId: 1 completed with exit code 0>' } }); await dorme(150); ok(resp === null && !!m.t(t.id).permissao, 'o segundo pedido igual continua esperando a pessoa'); if (m.t(t.id).permissao) m.f.responder(t.id, m.t(t.id).permissao.id, 'sim'); await Promise.race([b, dorme(800)]); igual(resp?.corpo, { behavior: 'allow' }, 'e a resposta dela vale');
    // um pedido que não dá para entender não segura a fila
    const torto = avisa(e, { hookName: 'permissionRequest', sessionId: sid, cwd, toolName: 'edit', toolInput: { file_path: { toString: 1 }, diff: 'x' } }), bom = avisa(e, { hookName: 'permissionRequest', sessionId: sid, cwd, toolName: 'bash', toolInput: { command: 'npm install y' } }); void bom.catch(() => {}); igual((await Promise.race([torto, dorme(1500)]))?.corpo?.behavior, 'deny', 'o torto é negado'); const x = await m.ate(t.id, (y) => /install y/.test(y.permissao?.texto ?? ''), 'o seguinte aparece'); if (x.permissao) m.f.responder(t.id, x.permissao.id, 'nao'); await m.f.parar(t.id);
    // a lista não grava: a pessoa vê o erro, e nada fica liberado
    t = await m.f.criar({ root, agente: 'claude', pedido: 'Libera\ncomando npm test\ncomando npm test' }); let y = await m.ate(t.id, (z) => z.permissao, 'pedido'); fs.mkdirSync(path.join(m.DATA, 'frota-liberados.json.novo')); await falha(Promise.resolve().then(() => m.f.responder(t.id, y.permissao.id, 'projeto')), /./, 'disco protegido'); igual(m.f.liberados(root), [], 'não gravou, não liberou'); fs.rmdirSync(path.join(m.DATA, 'frota-liberados.json.novo')); m.f.responder(t.id, m.t(t.id).permissao.id, 'nao'); y = await m.ate(t.id, (z) => z.permissao, 'o segundo pergunta'); m.f.responder(t.id, y.permissao.id, 'nao'); await m.ate(t.id, parado, 'fim');
    // o que a pessoa digita entra na conversa, mesmo citando o arquivo do pedido
    m.terminais[t.id].write('Releia .trama/pedido.md e diga o que falta\r'); await m.ate(t.id, (z) => m.f.conversa(z.id).some((f) => f.de === 'voce' && /Releia/.test(f.texto)), 'a fala da pessoa aparece', 4000);
    // fechar o app no meio conta uma vez só
    const c = await m.f.criar({ root, agente: 'claude', pedido: 'App fecha\nler preco.txt\nesperar 60000' }); await m.ate(c.id, (z) => z.passos?.some((p) => p.tipo === 'leu'), 'trabalhando'); await dorme(500); m.f.fechar(); await dorme(700); const n = motor({}, m.DATA); igual(n.f.conversa(c.id).filter((f) => f.fim === 'caiu').length, 1, 'parou uma vez só'); n.f.fechar();
    // letras que invertem ou escondem o texto aparecem escritas
    ok(/U\+202E/.test(R.permissaoDe('Bash', { command: 'echo \u202e oi' }).texto), 'letra que inverte o texto fica visível');
  },
});
