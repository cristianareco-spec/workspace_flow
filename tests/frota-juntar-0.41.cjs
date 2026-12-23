// Frota (0.41): na hora de juntar, nada do agente some calado e nada do trama entra no projeto. Casos achados pela revisão
// do motor: o que o Git ignora, os arquivos de ganchos que a frota divide com o projeto, "acertar" e pedidos ao mesmo tempo.
// Motor e Git de verdade, agente de mentira. Uso: node tests/frota-juntar-0.41.cjs [parte]
const { execFileSync } = require('node:child_process');
const { WIN, fs, path, T, g, ok, dorme, falha, parado, projetoNovo, motor, rodar } = require('./apoio/motor-frota.cjs');

const H = '.cursor/hooks.json', GI = '.cursor/.gitignore';
const igual = (a, b, m) => { const [x, y] = [a, b].map((v) => JSON.stringify(v)); ok(x === y, `${m}\n  deu:    ${x}\n  queria: ${y}`); };
const ler = (...p) => { try { return fs.readFileSync(path.join(...p), 'utf8'); } catch (e) { return e.code; } };
const poe = (dir, arqs) => { for (const [f, c] of Object.entries(arqs)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), c); } };
const grava = (root, arqs, m = 'mais') => { poe(root, arqs); g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '--allow-empty', '-qm', m); };
const novo = (arqs = {}) => { const root = projetoNovo(); grava(root, arqs); return root; };
const ganchos = (x) => `{\n  "version": 1,\n  "hooks": {\n    "stop": [\n      { "command": "echo ${x}" }\n    ]\n  }\n}\n`;
const poeGancho = (copia, cmd = 'echo do agente') => { const f = path.join(copia, H), j = JSON.parse(ler(f)); j.hooks.stop = [{ command: cmd }, ...(j.hooks.stop ?? []).filter((x) => x.command.includes('TRAMA_SINAL'))]; fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n'); };
/** Cria a tarefa e espera o agente parar. A pessoa confia na pasta e aprova cada pedido. */
async function tarefa(m, root, agente, pedido) {
  const t = await m.f.criar({ root, agente, pedido });
  for (let confiou = false, visto = ''; ;) {
    const x = await m.ate(t.id, (y) => (y.confianca && !confiou) || (y.permissao && y.permissao.id !== visto) || parado(y), `${agente}: abre`);
    if (x.permissao) { visto = x.permissao.id; m.f.responder(t.id, visto, 'sim'); } else if (parado(x)) break; else { confiou = true; m.terminais[t.id].write('a'); }
  }
  await dorme(500); return { id: t.id, copia: m.copia(t.id) };
}
const lista = async (m, t) => (await m.f.arquivos(t.id)).map((x) => x.arquivo);
const vez = async (m, t, n) => { await m.ate(t.id, (x) => parado(x) && x.turnos >= n, `vez ${n}`); await dorme(400); };
const limpo = (root, m) => ok(!ler(root, H).includes('TRAMA_SINAL') && !/^hooks\.json$/m.test(ler(root, GI)), `${m}: os avisos do trama entraram no projeto:\n${ler(root, H)}\n${ler(root, GI)}`);
/** Um "git" na frente do de verdade, que demora num passo. */
function gitLento(quando) {
  const dir = fs.mkdtempSync(path.join(T, 'git-')), certo = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(dir, 'git'), `#!/bin/sh\ncase "$*" in ${quando}) sleep 0.4;; esac\nexec '${certo}' "$@"\n`, { mode: 0o755 }); return { PATH: `${dir}${path.delimiter}${process.env.PATH}` };
}

rodar({
  /** O que o agente escreve numa pasta que o Git ignora fica guardado na cópia, com qualquer agente. */
  async ignorado() {
    const m = motor(), root = novo({ '.gitignore': 'node_modules\nout/\n.vscode/\n*.log\n' });
    await Promise.all(['claude', 'codex', 'cursor', 'antigravity', 'copilot'].map(async (a) => {
      const t = await tarefa(m, root, a, `Relatório ${a}\nescrever ${a}.txt oi\nescrever .vscode/${a}.json uma hora de trabalho\nescrever ${a}.log total|12`), r = await m.f.juntar(t.id);
      igual([r.ok, [...r.guardados].sort()], [true, [`.vscode/${a}.json`, `${a}.log`].sort()], `${a}: o que ficou guardado`); ok(fs.existsSync(path.join(t.copia, `${a}.log`)), `${a}: a cópia fica`);
    }));
    m.f.fechar();
  },
  /** A janela de juntar avisa da pasta de resultados, mesmo com "out/*" e um .gitkeep guardado. */
  async pasta() {
    for (const ignora of ['out/\n', 'out/*\n!out/.gitkeep\n']) {
      const m = motor(), root = novo({ '.gitignore': `node_modules\n${ignora}`, ...(ignora.includes('gitkeep') ? { 'out/.gitkeep': '' } : {}) }), t = await tarefa(m, root, 'claude', 'Relatório\nescrever gerar.py print');
      poe(t.copia, { 'out/relatorio.csv': 'o que um comando deixou\n', 'out/b.csv': 'x' }); m.perguntas.length = 0; await m.f.juntar(t.id); ok(/Fica de fora out, /.test(m.perguntas[0]?.detalhe), `${JSON.stringify(ignora)}: a janela fala de "out" uma vez: ${m.perguntas[0]?.detalhe}`); m.f.fechar();
    }
  },
  /** O hooks.json do projeto: a mudança do agente nunca some calada, e o que ninguém mexeu não segura a cópia. */
  async ganchos() {
    { // chegou ao projeto depois da cópia, e veio com o "acertar"
      const m = motor(), root = novo(), t = await tarefa(m, root, 'cursor', 'Preco\nescrever preco.txt agente'); grava(root, { [H]: ganchos('da pessoa'), 'preco.txt': 'pessoa\n' });
      ok((await m.f.juntar(t.id)).conflito, 'o projeto mudou o mesmo arquivo'); await m.f.acertar(t.id); await vez(m, t, 2); igual(await lista(m, t), ['preco.txt'], 'o que veio do projeto não conta como mudança do agente');
      poeGancho(t.copia); igual(await lista(m, t), [H, 'preco.txt'], 'a mudança aparece na lista'); await m.f.juntar(t.id); ok(/do agente/.test(ler(root, H)), 'e entra no projeto'); limpo(root, 'depois do acertar'); m.f.fechar();
    }
    for (const mexe of WIN ? [] : [true, false]) { // é um atalho para outro arquivo do projeto (no Windows o Git grava o atalho como um texto comum)
      const m = motor(), root = projetoNovo(); poe(root, { 'config/ganchos.json': ganchos('a') }); fs.mkdirSync(path.join(root, '.cursor')); fs.symlinkSync('../config/ganchos.json', path.join(root, H)); grava(root, {});
      const t = await tarefa(m, root, 'cursor', 'Ganchos\nescrever novo.txt oi'); if (mexe) poeGancho(t.copia); const r = await m.f.juntar(t.id);
      igual([r.ok, r.guardados, fs.existsSync(t.copia)], mexe ? [true, [H], true] : [true, [], false], `atalho, ${mexe ? 'o agente mudou: a cópia fica' : 'ninguém mexeu: a cópia sai'}`); igual([fs.readlinkSync(path.join(root, H)), ler(root, H)], ['../config/ganchos.json', ganchos('a')], 'atalho: o projeto fica como era'); m.f.fechar();
    }
  },
  /** "Acertar" não escreve por cima do que só existe na cópia. */
  async porcima() {
    { // o agente deixou o hooks.json de um jeito que o trama não sabe separar
      const m = motor(), root = novo({ [H]: ganchos('a') }), t = await tarefa(m, root, 'cursor', 'Preco\nescrever preco.txt agente'), f = path.join(t.copia, H); fs.writeFileSync(f, ler(f).replace('{', '{\n // explicado pelo agente')); grava(root, { 'preco.txt': 'pessoa\n' });
      await m.f.juntar(t.id); await falha(m.f.acertar(t.id), /hooks\.json ficou com defeito/, 'acertar com o arquivo estragado'); ok(ler(f).includes('explicado pelo agente'), 'o texto do agente continua lá'); m.f.fechar();
    }
    { // o relatório estava numa pasta ignorada, e o projeto passou a guardar um com o mesmo nome
      const m = motor(), root = novo({ '.gitignore': 'node_modules\nout/\n' }), t = await tarefa(m, root, 'claude', 'Dados\nescrever out/relatorio.txt do agente\nescrever preco.txt agente'); grava(root, { '.gitignore': 'node_modules\n', 'out/relatorio.txt': 'da pessoa\n', 'preco.txt': 'pessoa\n' });
      await m.f.juntar(t.id); await falha(m.f.acertar(t.id), /out\/relatorio\.txt.*fora do Git/s, 'acertar escreveria por cima'); ok(/do agente/.test(ler(t.copia, 'out/relatorio.txt')), 'o relatório do agente continua lá');
      fs.renameSync(path.join(t.copia, 'out/relatorio.txt'), path.join(t.copia, 'out/outro.txt')); await m.f.acertar(t.id); await vez(m, t, 2); igual(ler(t.copia, 'out/relatorio.txt'), 'da pessoa\n', 'com outro nome, o do projeto entra'); m.f.fechar();
    }
  },
  /** "Acertar" quando os dois lados mexeram nos arquivos que a frota divide com o projeto. */
  async acertar() {
    { // o agente apagou o hooks.json; o conflito é noutro arquivo
      const m = motor(), root = novo({ [H]: ganchos('a') }), t = await tarefa(m, root, 'cursor', 'Tira ganchos\nescrever preco.txt agente'); fs.rmSync(path.join(t.copia, H)); grava(root, { 'preco.txt': 'pessoa\n' });
      await m.f.juntar(t.id); await m.f.acertar(t.id); await vez(m, t, 2); m.f.fechar();
    }
    for (const [f, dele, dela, base] of [[H, null, ganchos('da pessoa'), ganchos('a')], [GI, 'a\ndo agente\nc\n', 'a\nda pessoa\nc\n', 'a\nb\nc\n']]) { // os dois mudaram o mesmo
      const m = motor(), root = novo({ [f]: base }), t = await tarefa(m, root, 'cursor', 'Muda\nescrever novo.txt oi'); if (dele) fs.writeFileSync(path.join(t.copia, f), ler(t.copia, f).replace(base, dele)); else poeGancho(t.copia); await lista(m, t); grava(root, { [f]: dela });
      ok((await m.f.juntar(t.id)).conflito, `${f}: bateu`); const v = m.f.acertar(t.id), olha = lista(m, t); await v; await olha; await vez(m, t, 2);
      m.perguntas.length = 0; const r = await m.f.juntar(t.id); ok(r.ok && m.perguntas[0]?.detalhe.includes(`não se misturaram em ${f}`), `${f}: a janela avisa que ficou a versão do agente: ${m.perguntas[0]?.detalhe}`); ok(!/[<>]{7}/.test(ler(root, f)) && /do agente/.test(ler(root, f)), `${f}: sem marcas de conflito no projeto: ${ler(root, f)}`); limpo(root, f); m.f.fechar();
    }
    { // quem não usa o arquivo de ganchos resolve o encontro como em qualquer outro arquivo
      const m = motor({ NAO_RESOLVE: '1' }), root = novo({ [H]: ganchos('a') }), t = await tarefa(m, root, 'cursor', 'Ganchos\nescrever novo.txt oi'); poeGancho(t.copia); await m.f.passar(t.id, 'claude', 'ler preco.txt'); await vez(m, t, 2); grava(root, { [H]: ganchos('da pessoa') });
      ok((await m.f.juntar(t.id)).conflito, 'bateu'); await m.f.acertar(t.id); await vez(m, t, 3); ok(/<{7}/.test(ler(t.copia, H)), 'o Claude Code recebe as duas versões'); await lista(m, t); await falha(m.f.juntar(t.id), /duas versões misturadas/, 'com as marcas, não junta');
      poe(t.copia, { [H]: ganchos('dos dois') }); ok((await m.f.juntar(t.id)).ok, 'resolvido, junta'); igual(ler(root, H), ganchos('dos dois'), 'e o projeto fica com o que o agente resolveu'); m.f.fechar();
    }
    { // projeto numa parte do repositório: o recado fala dos arquivos a partir de onde o agente está
      const m = motor(), root = novo({ 'apps/web/a.txt': 'a\n', 'geral.txt': 'g\n' }), t = await tarefa(m, path.join(root, 'apps/web'), 'claude', 'Web\nescrever a.txt agente\nescrever ../../geral.txt agente'); grava(root, { 'apps/web/a.txt': 'pessoa\n', 'geral.txt': 'pessoa\n' });
      await m.f.juntar(t.id); await m.f.acertar(t.id); await vez(m, t, 2); const recado = ler(t.copia, 'apps/web/.trama/recado-1.md'); ok(/- a\.txt/.test(recado) && /- \.\.\/\.\.\/geral\.txt/.test(recado) && !/- apps\/web/.test(recado), `o recado: ${recado.slice(0, 900)}`); m.f.fechar();
    }
  },
  /** O que ninguém mexeu não aparece na lista nem muda no projeto: fim de linha do Windows, acento em ANSI, outra arrumação. */
  async semmexer() {
    const ansi = Buffer.from('# não versionar\nrascunhos/\n', 'latin1');
    for (const [nome, arqs, prepara] of [['fim de linha do Windows', { [GI]: 'rascunhos/\nnotas/\n', [H]: ganchos('a') }, (r) => g(r, 'config', 'core.autocrlf', 'true')], ['acento em ANSI', { [GI]: ansi }, () => {}]]) {
      const m = motor(), root = novo(arqs); prepara(root); const antes = Object.keys(arqs).map((f) => g(root, 'rev-parse', `HEAD:${f}`)), t = await tarefa(m, root, 'cursor', 'Nada\nescrever novo.txt oi');
      igual(await lista(m, t), ['novo.txt'], `${nome}: lista`); await m.f.juntar(t.id); igual(Object.keys(arqs).map((f) => g(root, 'rev-parse', `HEAD:${f}`)), antes, `${nome}: o arquivo do projeto é o mesmo`); m.f.fechar();
    }
    const m = motor(), root = novo({ [H]: ganchos('a') }), t = await tarefa(m, root, 'cursor', 'Preco\nescrever preco.txt agente'); grava(root, { [H]: ganchos('da pessoa'), 'preco.txt': 'pessoa\n' });
    await m.f.juntar(t.id); await m.f.acertar(t.id); await vez(m, t, 2); igual(await lista(m, t), ['preco.txt'], 'depois de acertar: lista'); await m.f.juntar(t.id); igual(ler(root, H), ganchos('da pessoa'), 'depois de acertar: o arquivo da pessoa é o mesmo'); m.f.fechar();
  },
  /** Os avisos do trama não entram no projeto por nenhum caminho. */
  async avisos() {
    { // uma linha a mais no .gitignore do projeto não leva junto as do trama
      const m = motor(), root = novo({ [GI]: 'rascunhos/\n' }), t = await tarefa(m, root, 'cursor', 'Ignora\nescrever novo.txt oi'); fs.appendFileSync(path.join(t.copia, GI), 'notas/\n'); await m.f.juntar(t.id); igual(ler(root, GI), 'rascunhos/\nnotas/\n', 'só a linha do agente'); limpo(root, 'linha a mais'); m.f.fechar();
    }
    { // Cursor → Claude → acertar, com .cursor/.gitignore do projeto
      const m = motor(), root = novo({ [GI]: 'rascunhos/\n' }), t = await tarefa(m, root, 'cursor', 'Preco\nescrever preco.txt agente'); await m.f.passar(t.id, 'claude', 'escrever outro.txt oi'); await vez(m, t, 2); grava(root, { 'preco.txt': 'pessoa\n' });
      await m.f.juntar(t.id); await m.f.acertar(t.id); await vez(m, t, 3); igual(await lista(m, t), ['outro.txt', 'preco.txt'], 'Cursor → Claude: lista'); await m.f.juntar(t.id); igual(ler(root, H), 'ENOENT', 'Cursor → Claude: o arquivo do trama não entra'); m.f.fechar();
    }
    { // o agente apagou o .cursor/.gitignore que o trama pôs
      const m = motor(), root = novo(), t = await tarefa(m, root, 'cursor', 'Regras\nescrever novo.txt oi'); fs.rmSync(path.join(t.copia, GI)); igual(await lista(m, t), ['novo.txt'], 'sem o .gitignore do trama: lista'); await m.f.juntar(t.id); igual(ler(root, H), 'ENOENT', 'sem o .gitignore do trama: não entra'); m.f.fechar();
    }
    { // projeto que só abre uma parte das pastas
      const m = motor(), root = novo({ [H]: ganchos('a'), 'apps/web/a.txt': 'a\n', 'apps/api/b.txt': 'b\n' }); g(root, 'sparse-checkout', 'set', 'apps/web', '.cursor'); const t = await tarefa(m, root, 'cursor', 'Web\nescrever apps/web/a.txt oi');
      igual(await lista(m, t), ['apps/web/a.txt'], 'parte das pastas: lista'); g(t.copia, 'update-index', '--no-skip-worktree', '--', H); igual(await lista(m, t), ['apps/web/a.txt'], 'a marca do Git volta sozinha'); await m.f.juntar(t.id); igual(ler(root, H), ganchos('a'), 'parte das pastas: o do projeto fica'); m.f.fechar();
    }
    { // apagou os ganchos, passou para o Claude e voltou: a exclusão chega ao projeto
      const m = motor(), root = novo({ [H]: ganchos('a') }), t = await tarefa(m, root, 'cursor', 'Tira ganchos\nescrever novo.txt oi'); fs.rmSync(path.join(t.copia, H)); await lista(m, t);
      for (const [a, n] of [['claude', 2], ['cursor', 3]]) { const v = m.f.passar(t.id, a, 'ler preco.txt'); v.catch(() => {}); const x = await m.ate(t.id, (y) => y.agente === a && (y.confianca || (parado(y) && y.turnos >= n)), a); if (x.confianca) m.terminais[t.id].write('a'); await v; await vez(m, t, n); }
      await m.f.juntar(t.id); igual(ler(root, H), 'ENOENT', 'o projeto fica sem o arquivo, como o agente deixou'); m.f.fechar();
    }
  },
  /** Listas ao mesmo tempo, e lista junto com "Juntar": sem erro e sem misturar. */
  async juntos() {
    const m = motor(), root = novo({ [H]: '{"version":1,"hooks":{}}\n' }), t = await tarefa(m, root, 'cursor', 'Ganchos\nescrever novo.txt oi'); let n = 0; const ruins = [];
    for (const fim = Date.now() + 6000; Date.now() < fim; n++) {
      poeGancho(t.copia, `echo ${n}`); const r = await Promise.all([m.f.arquivos(t.id), dorme((n % 8) * 4).then(() => m.f.arquivos(t.id))].map((p) => p.catch((e) => e.message)));
      for (const x of r) if (typeof x === 'string') ruins.push(x); else if (x.find((y) => y.arquivo === H)?.mais > 12) ruins.push('os avisos do trama apareceram como mudança do agente');
    }
    ok(!ruins.length, `${n} vezes duas listas juntas: ${ruins.length} erradas: ${ruins[0]}`); m.f.fechar();
    // com o Git mais lento, a junção cai no meio da lista
    const l = motor(gitLento('*update-index*--skip-worktree*')), raiz = novo({ [H]: '{"version":1,"hooks":{}}\n' }), u = await tarefa(l, raiz, 'cursor', 'Ganchos\nescrever novo.txt oi'); await dorme(1500); poeGancho(u.copia);
    const a = l.f.arquivos(u.id); await dorme(80); ok((await l.f.juntar(u.id)).ok, 'lista e juntar: junta'); await a; ok(/do agente/.test(ler(raiz, H)), 'lista e juntar: a mudança entra'); limpo(raiz, 'lista e juntar'); l.f.fechar();
  },
  /** "Não mudou nenhum arquivo" só quando não há mesmo trabalho na cópia. */
  async nada() {
    const m = motor(), root = novo({ '.gitignore': 'node_modules\nout/\n' });
    const a = await tarefa(m, root, 'claude', 'Relatório\nescrever out/relatorio.txt total|12'); await falha(m.f.juntar(a.id), /fora do Git do projeto \(out\/relatorio\.txt\)/, 'só escreveu fora do Git');
    m.perguntas.length = 0; m.sim = false; await m.f.descartar(a.id); m.sim = true; ok(/out\/relatorio\.txt/.test(m.perguntas[0]?.detalhe), `descartar diz o que some: ${m.perguntas[0]?.detalhe}`);
    const b = await tarefa(m, root, 'cursor', 'Cria um gancho\nler preco.txt'), f = path.join(b.copia, H), j = JSON.parse(ler(f)); j.hooks.afterFileEdit = [{ command: 'npm run lint' }]; fs.writeFileSync(f, JSON.stringify(j, null, 2)); await falha(m.f.juntar(b.id), /fora do Git do projeto \(\.cursor\/hooks\.json\)/, 'gancho novo num projeto sem ganchos');
    const c = await tarefa(m, root, 'claude', 'Só olha\nler preco.txt'); await falha(m.f.juntar(c.id), /não mudou nenhum arquivo/, 'quem só leu'); m.f.fechar();
  },
  /** O que uma ferramenta monta sozinha não segura a cópia; o que pode ser da pessoa, segura. */
  async ficou() {
    const m = motor(), CASOS = {
      'husky 9': ['node_modules\n', { 'node_modules/husky/x.js': '1', '.husky/_/.gitignore': '*', '.husky/_/h': '#!/bin/sh\n' }, { '.husky/pre-commit': 'npm test\n' }], 'dotnet build': ['[Bb]in/\n[Oo]bj/\n', { 'src/Loja/bin/Loja.dll': '1', 'src/Loja/obj/project.assets.json': '{}' }, { 'src/Loja/Loja.csproj': '<Project/>\n' }],
      'react-router': ['.react-router/\n', { '.react-router/types/x.ts': '1' }], phpunit: ['.phpunit.result.cache\n', { '.phpunit.result.cache': '{}' }], 'pytest com relatório': ['htmlcov/\n', { 'htmlcov/index.html': '1' }], elixir: ['/_build\n/deps\n', { '_build/x': '1', 'deps/y': '1' }], next: ['.next\n', { '.next/x': '1' }],
    };
    for (const [nome, [ignora, deixa, tem]] of Object.entries(CASOS)) { const root = novo({ '.gitignore': ignora, ...tem }), t = await tarefa(m, root, 'claude', 'Trabalho\nescrever a.txt oi'); poe(t.copia, deixa); const r = await m.f.juntar(t.id); igual([r.guardados, fs.existsSync(t.copia)], [[], false], `${nome}: a cópia sai`); }
    const root = novo({ '.gitignore': 'bin/\n' }), t = await tarefa(m, root, 'claude', 'Trabalho\nescrever a.txt oi'); poe(t.copia, { 'bin/meu-programa': 'x' }); igual((await m.f.juntar(t.id)).guardados, ['bin/'], '"bin" sozinha pode ter programa da pessoa: fica'); m.f.fechar();
  },
  /** Um arquivo que nunca responde não para o app, e o pedido não acusa quem não mudou. */
  async digital() {
    if (process.platform === 'win32') return;
    const m = motor(), root = novo({ '.npmrc': 'a=1\n' }), t = await tarefa(m, root, 'claude', 'Testa\nler preco.txt'), pede = () => { m.f.mandar(t.id, 'comando npm test').catch(() => {}); return m.ate(t.id, (y) => y.permissao, 'pede', 30_000); };
    let x = await pede(); m.f.responder(t.id, x.permissao.id, 'sempre'); await m.ate(t.id, parado, 'fim'); await dorme(1700); fs.rmSync(path.join(t.copia, '.gitignore')); execFileSync('mkfifo', [path.join(t.copia, '.gitignore')]);
    let ultimo = performance.now(), maior = 0; const i = setInterval(() => { const a = performance.now(); maior = Math.max(maior, a - ultimo); ultimo = a; }, 5); x = await pede(); await dorme(30); clearInterval(i);
    ok(maior < 3000, `o app não para: ${Math.round(maior)} ms`); ok(!x.permissao.mudou, `não acusa quem não mudou: ${x.permissao.mudou}`); m.f.responder(t.id, x.permissao.id, 'nao'); m.f.fechar();
  },
});
