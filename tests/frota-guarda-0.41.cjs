// Frota (0.41): nada da pessoa se perde. Os casos raros em que juntar, apagar uma cópia ou reabrir o app poderia
// estragar arquivos dela ou esconder um pedido. Mesmo motor, Git e agente de mentira de tests/frota-motor-0.41.cjs.
// Uso: node tests/frota-guarda-0.41.cjs [parte]
const { texto, WIN, fs, path, T, g, ok, dorme, falha, parado, projetoNovo, motor, rodar } = require('./apoio/motor-frota.cjs');
const { execFileSync, spawn } = require('node:child_process');

const ler = (...p) => { try { return texto(...p); } catch (e) { return e.code; } };
const poe = (dir, arqs) => { for (const [f, c] of Object.entries(arqs)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), c); } };
const grava = (root, arqs, m = 'mais') => { poe(root, arqs); g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '--allow-empty', '-qm', m); };
const situacao = (root) => g(root, 'status', '--porcelain', '-uall');
/** Tarefa com o agente já parado; o trabalho dela é escrito direto na cópia. */
async function tarefa(m, root, trabalho, extra = {}) {
  const t = await m.f.criar({ root, pedido: 'Trabalho', agente: 'claude', ...extra });
  await m.ate(t.id, parado, 'o agente termina'); await dorme(500);
  const c = m.copia(t.id); await trabalho?.(c); m.f.tocou(t.id);
  return { id: t.id, copia: c };
}
/** Prende um arquivo como o Windows faz com um programa aberto. Devolve quem solta, ou null se não der aqui. */
async function prender(f) {
  if (WIN) { // aberto sem dividir com ninguém, como o Excel faz com uma planilha
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `$f = [IO.File]::Open('${f.replace(/'/g, "''")}', 'Open', 'Read', 'None'); 'preso'; [void][Console]::In.ReadLine(); $f.Close()`], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
    await new Promise((r) => p.stdout.once('data', r)); return () => new Promise((r) => { p.once('exit', r); p.stdin.end('\n'); });
  }
  try { execFileSync('chattr', ['+i', f], { stdio: 'ignore' }); return () => execFileSync('chattr', ['-i', f]); } catch { /* sem chattr */ }
  if (process.getuid?.() === 0) return null;
  const d = path.dirname(f); fs.chmodSync(d, 0o555); return () => fs.chmodSync(d, 0o755);
}
/** Um "git" na frente do de verdade, para simular Git antigo, lento, ou anotar o que foi pedido. */
function gitFalso(script) {
  const dir = fs.mkdtempSync(path.join(T, 'git-')), certo = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim();
  // $V = primeiro argumento depois das opções -c
  fs.writeFileSync(path.join(dir, 'git'), `#!/bin/sh\nG='${certo}'; N="${dir}/log"\nV=; P=; for a in "$@"; do if [ -n "$P" ]; then P=; continue; fi; case "$a" in -c) P=1;; -*) ;; *) V="$a"; break;; esac; done\n${script}\nexec "$G" "$@"\n`, { mode: 0o755 });
  return { env: { PATH: `${dir}${path.delimiter}${process.env.PATH}` }, log: () => { try { return fs.readFileSync(path.join(dir, 'log'), 'utf8').split('\n').filter(Boolean); } catch { return []; } } };
}
/** Fala com o motor como o programa do agente falaria. */
function voz(m, id) {
  const h = JSON.parse(fs.readFileSync(path.join(m.DATA, 'frota/config', id + '.json'), 'utf8')).hooks.Stop[0].hooks[0];
  return (hook_event_name, d = {}, signal) => fetch(h.url, { method: 'POST', headers: h.headers, signal, body: JSON.stringify({ session_id: 'sessao-de-teste-1', hook_event_name, cwd: m.copia(id), ...d }) }).then((r) => r.json(), () => null);
}
const cmd = (command) => ({ tool_name: 'Bash', tool_input: { command } });

rodar({
  // arquivos que só existem na pasta da pessoa (o Git ignora, não há cópia em lugar nenhum)
  async ignorados() {
    const m = motor();
    const casos = {
      'o agente tirou do .gitignore': { ignora: 'node_modules\nconfig.local.json\n', dela: { 'config.local.json': 'UNICO' }, agente: { '.gitignore': 'node_modules\n', 'config.local.json': 'padrao' }, nome: 'config.local.json' },
      'ignorado depois que a cópia nasceu': { ignora: 'node_modules\n', dela: { 'notas.txt': 'UNICO' }, depois: 'notas.txt\n', agente: { 'notas.txt': 'do agente' }, nome: 'notas.txt' },
      'pasta dela, arquivo do agente': { ignora: 'node_modules\n/dados/\n', dela: { 'dados/vendas.db': 'UNICO' }, agente: { dados: 'um arquivo' }, nome: 'dados' },
      'arquivo dela, pasta do agente': { ignora: 'node_modules\nsolto\n', dela: { solto: 'UNICO' }, agente: { '.gitignore': 'node_modules\n', 'solto/x.txt': 'x' }, nome: 'solto' },
      'sem ignorar': { ignora: 'node_modules\n', dela: { 'livre.txt': 'UNICO' }, agente: { 'livre.txt': 'do agente' }, nome: 'livre.txt' },
    };
    await Promise.all(Object.entries(casos).map(async ([nome, c]) => {
      const root = projetoNovo(); grava(root, { '.gitignore': c.ignora }); poe(root, c.dela);
      const t = await tarefa(m, root, (copia) => poe(copia, c.agente));
      if (c.depois) fs.appendFileSync(path.join(root, '.gitignore'), c.depois);
      const antes = situacao(root), dela = Object.keys(c.dela)[0];
      await falha(m.f.juntar(t.id), new RegExp(c.nome.replace('.', '\\.')), nome);
      ok(ler(root, dela) === 'UNICO', `${nome}: o arquivo da pessoa continua lá: ${ler(root, dela)}`);
      ok(situacao(root) === antes && !m.t(t.id).juntada, `${nome}: projeto igual a antes`);
      // ela guarda o arquivo em outro lugar e tenta de novo
      fs.renameSync(path.join(root, c.nome), path.join(T, `guardado-${t.id}`));
      ok((await m.f.juntar(t.id)).ok && ler(root, Object.keys(c.agente).at(-1)) === Object.values(c.agente).at(-1), `${nome}: depois de tirar, entra`);
    }));
    m.f.fechar();
  },
  // um programa segura um arquivo do projeto: a junção para no meio e tudo volta
  async preso() {
    const m = motor();
    const base = { 'a.txt': 'a1\n', 'm.txt': 'm1\n', 'z.txt': 'z1\n', 'sai.txt': 'vai sair\n', 'vira': 'arquivo\n', 'pessoa.txt': 'p1\n', 'capitulo.txt': 'c1\n' };
    for (const presos of [['m.txt'], ['m.txt', 'pessoa.txt']]) {
      const root = projetoNovo(); grava(root, base);
      const t = await tarefa(m, root, (c) => { poe(c, { 'a.txt': 'do agente\n', 'm.txt': 'do agente\n', 'z.txt': 'do agente\n', 'novo.txt': 'novo\n', 'aa/bb/fundo.txt': 'novo\n' }); fs.rmSync(path.join(c, 'sai.txt')); fs.rmSync(path.join(c, 'vira')); poe(c, { 'vira/x.txt': 'x\n' }); });
      poe(root, { 'pessoa.txt': 'NAO gravado\n', 'capitulo.txt': 'NAO gravado\n', 'solto.txt': 'novo da pessoa\n' });
      const foto = () => JSON.stringify([situacao(root), g(root, 'rev-parse', 'HEAD'), g(root, 'stash', 'list'), ...[...Object.keys(base), 'solto.txt', 'novo.txt', 'aa', 'vira/x.txt'].map((f) => `${f}=${ler(root, f)}`), fs.existsSync(path.join(root, '.git/index.lock')), fs.existsSync(path.join(root, '.git/MERGE_HEAD'))]);
      const antes = foto(), solta = await Promise.all(presos.map((f) => prender(path.join(root, f))));
      if (solta.includes(null)) { console.log('  (sem como prender arquivo aqui: parte "preso" pulada)'); break; }
      try { await falha(m.f.juntar(t.id), /m\.txt.*aberto em outro programa/s, `arquivo preso (${presos})`); } finally { await Promise.all(solta.map((f) => f())); }
      ok(foto() === antes, `preso (${presos}): o projeto volta a ser o que era\n antes ${antes}\n depois ${foto()}`);
      ok((await m.f.juntar(t.id)).ok && ler(root, 'm.txt') === 'do agente\n' && ler(root, 'vira/x.txt') === 'x\n' && ler(root, 'sai.txt') === 'ENOENT', `preso (${presos}): solto, entra inteiro`);
      ok(ler(root, 'pessoa.txt') === 'NAO gravado\n' && ler(root, 'capitulo.txt') === 'NAO gravado\n' && ler(root, 'solto.txt') === 'novo da pessoa\n', `preso (${presos}): o que a pessoa não gravou continua`);
    }
    m.f.fechar();
  },
  // projeto grande ou disco lento: juntar não é cortado no meio
  async demora() {
    const dela = path.join(T, 'lento.gitconfig'), m = motor({ GIT_CONFIG_GLOBAL: dela }, undefined, { prazo: 1500 }), root = projetoNovo(); grava(root, { '.gitattributes': '*.lento filter=lento\n' }); g(root, 'config', '--file', dela, 'filter.lento.smudge', 'sleep 3; cat'); // no Git da pessoa: o filtro escrito no projeto não roda (0.47.1)
    const t = await tarefa(m, root, (c) => poe(c, { 'a.txt': 'x\n', 'b.lento': 'y\n', 'c.txt': 'z\n' }));
    const r = await m.f.juntar(t.id).catch((e) => ({ erro: e.message }));
    ok(r.ok && ler(root, 'c.txt') === 'z\n' && situacao(root) === '', 'juntar demorado chega ao fim ' + JSON.stringify(r)); m.f.fechar();
  },
  // configurações do Git da pessoa que mudam o jeito de juntar
  async configurado() {
    const dela = path.join(T, 'assina.gitconfig'), m = motor({ GIT_CONFIG_GLOBAL: dela }), root = projetoNovo(); g(root, 'config', 'merge.autoStash', 'true'); g(root, 'config', 'merge.verifySignatures', 'true'); g(root, 'config', 'merge.ff', 'only');
    const t = await tarefa(m, root, (c) => poe(c, { 'preco.txt': 'agente\n' })); poe(root, { 'preco.txt': 'PESSOA\n' });
    await falha(m.f.juntar(t.id), /não gravadas em preco\.txt/, 'mudança não gravada com autoStash ligado'); ok(ler(root, 'preco.txt') === 'PESSOA\n' && g(root, 'stash', 'list') === '', 'nada guardado nem misturado: ' + ler(root, 'preco.txt'));
    g(root, 'checkout', '--', 'preco.txt'); ok((await m.f.juntar(t.id)).ok && g(root, 'log', '-1', '--format=%s|%P').trim().split('|').map((x, i) => (i ? x.split(' ').length : x)).join() === 'Juntar: Trabalho,2', 'junta com o ponto de encontro no histórico');
    // quem assina os commits continua assinando
    const falso = path.join(T, 'assina.sh'); fs.writeFileSync(falso, '#!/bin/sh\ncat >/dev/null\necho "[GNUPG:] SIG_CREATED D" >&2\nprintf -- "-----BEGIN PGP SIGNATURE-----\\n\\nabc\\n-----END PGP SIGNATURE-----\\n"\n', { mode: 0o755 });
    g(root, 'config', 'commit.gpgSign', 'true'); g(root, 'config', '--file', dela, 'gpg.program', falso);
    const s = await tarefa(m, root, (c) => poe(c, { 'preco.txt': 'assinado\n' })); ok((await m.f.juntar(s.id)).ok && g(root, 'cat-file', '-p', 'HEAD').includes('gpgsig'), 'junção assinada'); m.f.fechar();
  },
  // Git sem o que a frota precisa: avisa antes de o agente trabalhar
  async antigo() {
    if (WIN) return; // aqui o Git de mentira é um arquivo do sh, que o Windows não abre
    const velho = gitFalso('[ "$V" = version ] && { echo "git version 2.30.1.windows.1"; exit 0; }\n[ "$V" = merge-tree ] && exit 129'), m = motor(velho.env), root = projetoNovo();
    await falha(m.f.criar({ root, pedido: 'x', agente: 'claude' }), /Git deste computador é antigo \(2\.30\.1\).*git-scm\.com/s, 'Git antigo'); ok(!m.f.lista().length && !g(root, 'branch').includes('trama/'), 'nada criado'); m.f.fechar();
  },
  // apagar uma cópia nunca passa pelo Git: no Windows ele entraria num atalho de pasta e esvaziaria o destino
  async atalho() {
    const espia = gitFalso('case "$V" in worktree) for p in "$@"; do u="$p"; done; case " $* " in *" remove "*) [ -e "$u" ] && echo "remove com a pasta la" >> "$N" || echo "remove sem a pasta" >> "$N";; *" prune "*) echo prune >> "$N";; esac;; esac');
    const m = motor(espia.env), root = projetoNovo(); poe(root, { 'node_modules/react/index.js': 'x' });
    // cópia de outra ferramenta num disco desligado: não é nossa, e continua registrada
    const deFora = path.join(T, 'cópia da pessoa'); g(root, 'worktree', 'add', '-q', '-b', 'dela', deFora); fs.renameSync(deFora, deFora + ' longe');
    const [a, b] = await Promise.all([1, 2].map((n) => tarefa(m, root, (c) => { poe(c, { [`${n}.txt`]: 'x\n' }); fs.symlinkSync(path.join(root, 'node_modules'), path.join(c, 'node_modules')); })));
    // no Linux um atalho não casa com "node_modules" + barra; aqui ele é ignorado porque o .gitignore não tem barra
    const r = await m.f.juntar(a.id); ok(r.ok && !r.sobrou, 'juntou ' + JSON.stringify(r)); await m.f.descartar(b.id);
    ok(!fs.existsSync(a.copia) && !fs.existsSync(b.copia) && ler(root, 'node_modules/react/index.js') === 'x', 'cópias apagadas, node_modules do projeto intacto');
    ok(!espia.log().some((l) => /com a pasta|prune/.test(l)), 'o Git não apaga pastas nem mexe em cópias dos outros: ' + espia.log().join(', '));
    fs.renameSync(deFora + ' longe', deFora); ok(g(root, 'worktree', 'list').includes('[dela]') && g(deFora, 'status', '--porcelain') === '' && g(root, 'worktree', 'list').trim().split('\n').length === 2, 'só as cópias da frota saem do registro: ' + g(root, 'worktree', 'list')); m.f.fechar();
  },
  // pedidos seguidos respondidos no terminal, com o programa segurando a conexão do gancho
  // Esc no terminal: nenhum programa avisa. Fica escrito só no fim da conversa que ele mesmo guarda
  async esc() {
    const linha = (x) => JSON.stringify(x) + '\n', diz = (type, content, x = {}) => linha({ type, message: { role: type, content }, ...x });
    for (const agente of ['claude', 'codex']) {
      const DATA = path.join(fs.mkdtempSync(path.join(T, 'd-')), 'trama-data'), root = projetoNovo(), m = motor({}, DATA), t = await tarefa(m, root, (c) => poe(c, { 'novo.txt': 'meio\n' }), { agente }), conversa = path.join(T, agente + '.jsonl'), estado = () => { const x = m.t(t.id); return x.atividade + (x.interrompida ? '+esc' : ''); };
      if (agente === 'codex') { // o Codex fala por um programa: aqui basta o passe que ele recebeu
        const e = m.ambientes.at(-1), fala = (hook_event_name, d = {}, signal) => fetch(e.TRAMA_FROTA_URL, { method: 'POST', headers: { 'x-trama-frota': e.TRAMA_FROTA_PASSE }, signal, body: JSON.stringify({ hook_event_name, cwd: m.copia(t.id), ...d }) }).then((r) => r.json(), () => null); t.voz = fala;
      } else t.voz = voz(m, t.id);
      const andando = agente === 'claude' ? diz('user', 'faça') + diz('assistant', [{ type: 'text', text: 'Vou rodar.' }]) + linha({ type: 'mode' }) : linha({ type: 'event_msg', payload: { type: 'task_started' } }) + linha({ type: 'response_item', payload: { type: 'message', text: 'turn_aborted' } });
      const cortado = agente === 'claude' ? diz('user', [{ type: 'tool_result', content: 'não' }]) + diz('user', [{ type: 'text', text: '[Request interrupted by user for tool use]' }]) + linha({ type: 'cost-state' }) : linha({ type: 'event_msg', payload: { type: 'token_count' } }) + linha({ type: 'event_msg', payload: { type: 'turn_aborted' } });
      fs.writeFileSync(conversa, andando); const onde = { transcript_path: conversa };
      await t.voz('UserPromptSubmit', { prompt: 'x', ...onde }); await t.voz('PreToolUse', { ...cmd('npm test'), ...onde });
      const corta = new AbortController(); void t.voz('PermissionRequest', { ...cmd('npm test'), ...onde }, corta.signal); await m.ate(t.id, (x) => x.permissao, agente + ' pede');
      corta.abort(); await m.ate(t.id, (x) => x.atividade === 'conferindo', agente + ': o pedido sai da tela'); await dorme(3000); ok(estado() === 'conferindo', `${agente}: sem interrupção, continua como estava: ${estado()}`);
      fs.appendFileSync(conversa, cortado); await m.ate(t.id, (x) => x.atividade === 'parado' && x.interrompida, agente + ': o quadro percebe a interrupção', 5000);
      ok(m.t(t.id).passos.at(-1).tipo === 'interrompeu' && m.f.emAndamento() === 0, agente + ': vira um passo, e o app pode fechar');
      // a pessoa manda outra coisa: volta a trabalhar, e a mesma linha antiga não interrompe de novo
      await t.voz('UserPromptSubmit', { prompt: 'y', ...onde }); ok(estado() === 'trabalhando', agente + ': volta a trabalhar: ' + estado()); await dorme(3000); ok(estado() === 'trabalhando', agente + ': a interrupção velha não vale: ' + estado());
      fs.appendFileSync(conversa, cortado); await m.ate(t.id, (x) => x.interrompida, agente + ': interrompida outra vez', 5000);
      m.f.fechar(); const m2 = motor({}, DATA); ok(m2.t(t.id).atividade === 'parado' && m2.t(t.id).interrompida, agente + ': continua assim ao reabrir o app');
      const r = await m2.f.juntar(t.id); ok(r.ok && ler(root, 'novo.txt') === 'meio\n', agente + ': dá para juntar o que há'); m2.f.fechar();
    }
  },
  async terminal() {
    const m = motor(), t = await tarefa(m, projetoNovo()), diz = voz(m, t.id), corta = new AbortController(), ver = () => m.t(t.id).permissao?.texto ?? m.t(t.id).atividade;
    await diz('UserPromptSubmit', { prompt: 'x' }); await diz('PreToolUse', cmd('npm install')); void diz('PermissionRequest', cmd('npm install'), corta.signal);
    await m.ate(t.id, (x) => x.permissao?.texto === 'npm install', 'primeiro pedido'); await diz('PostToolUse', cmd('npm install')); await dorme(80); ok(ver() === 'trabalhando', 'respondido no terminal, sai da tela: ' + ver());
    void diz('PermissionRequest', cmd('git push'), corta.signal); await m.ate(t.id, (x) => x.permissao?.texto === 'git push', 'o segundo pedido aparece', 2500);
    await diz('PostToolUseFailure', { ...cmd('git push'), error: 'x' }); await dorme(80); ok(ver() === 'trabalhando', 'comando que falhou também sai da tela: ' + ver());
    // dois pedidos iguais ao mesmo tempo: um respondido no terminal, o outro continua na tela
    const dois = [1, 2].map(() => diz('PermissionRequest', cmd('npm publish'), corta.signal)); await dorme(120); await diz('PostToolUse', cmd('npm publish')); await dorme(80); ok(ver() === 'npm publish', 'o segundo pedido igual continua na tela: ' + ver());
    m.f.responder(t.id, m.t(t.id).permissao.id, 'sim'); ok((await Promise.all(dois)).filter((x) => x?.hookSpecificOutput?.decision?.behavior === 'allow').length === 1, 'só um recebe a resposta'); corta.abort(); m.f.fechar();
  },
  // versões que não se misturam (planilha, imagem, arquivo apagado de um lado): a pessoa sabe qual fica
  async mistura() {
    const bin = (x) => Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4, 0, 0]), Buffer.from(x)]), m = motor({ NAO_RESOLVE: '1' }), root = projetoNovo();
    grava(root, { 'planilha.xlsx': bin('v1'), 'config.js': 'v1\n', 'velho.js': 'v1\n', 'foto.png': bin('v1') });
    const t = await tarefa(m, root, (c) => { poe(c, { 'planilha.xlsx': bin('do agente'), 'velho.js': 'do agente\n', 'foto.png': bin('do agente') }); fs.rmSync(path.join(c, 'config.js')); });
    fs.rmSync(path.join(root, 'velho.js')); grava(root, { 'planilha.xlsx': bin('DA PESSOA'), 'config.js': 'v2 da pessoa\n', 'foto.png': bin('DA PESSOA') });
    const r = await m.f.juntar(t.id); ok(r.conflito?.length === 4, 'quatro encontros ' + JSON.stringify(r));
    await m.f.acertar(t.id); await m.ate(t.id, (x) => parado(x) && x.turnos === 2, 'o agente responde sem mexer em nada');
    const recado = ler(t.copia, '.trama/recado-1.md'); ok(/planilha\.xlsx/.test(recado) && !/marcas[^\n]*:\n(?:- .*\n)*- planilha/.test(recado), 'o recado não promete marcas na planilha: ' + recado);
    fs.writeFileSync(path.join(t.copia, 'foto.png'), bin('DA PESSOA')); // nesta, o agente escolheu a versão do projeto
    m.perguntas.length = 0; ok((await m.f.juntar(t.id)).ok, 'junta'); const p = m.perguntas[0].detalhe;
    ok(/versão do agente/.test(p) && p.includes('planilha.xlsx') && p.includes('velho.js') && !p.includes('foto.png') && !p.includes('config.js'), 'a confirmação diz onde a mudança da pessoa sai: ' + p); m.f.fechar();
  },
  // frota.json estragado: as tarefas não somem
  async estragado() {
    const m = motor(), root = projetoNovo(), ts = await Promise.all(['A', 'B', 'C'].map((n) => tarefa(m, root, (c) => poe(c, { [`${n}.txt`]: 'x\n' })))); await dorme(600); m.f.fechar(); await dorme(200);
    const arq = path.join(m.DATA, 'frota.json'), bom = fs.readFileSync(arq, 'utf8'), antes = arq + '.antes';
    ok(JSON.parse(ler(antes)).length === 3, 'guarda a gravação anterior: ' + ler(antes).slice(0, 60));
    const abre = (texto, copia = null) => { fs.writeFileSync(arq, texto); if (copia == null) fs.rmSync(antes, { force: true }); else fs.writeFileSync(antes, copia); const avisos = [], n = motor({}, m.DATA, { avisar: (a) => avisos.push(a) }); return { n, avisos, l: n.f.lista() }; };
    const muda = (fn) => { const l = JSON.parse(bom); return JSON.stringify(fn(l) ?? l); };
    for (const [nome, ruim] of Object.entries({ vazio: '', zeros: '\0'.repeat(bom.length), cortado: bom.slice(0, bom.length * 0.6), 'outra coisa': '{"a":1}' })) {
      let x = abre(ruim, bom); ok(x.l.length === 3 && !x.avisos.length, `${nome}: volta da gravação anterior`); x.n.f.fechar();
      x = abre(ruim); ok(!x.l.length && x.avisos.length === 1 && x.avisos[0].detalhe.includes(path.join(m.DATA, 'frota')) && /3 cópias/.test(x.avisos[0].detalhe), `${nome}: sem gravação anterior, avisa onde está o trabalho: ${JSON.stringify(x.avisos)}`);
      ok(fs.readdirSync(m.DATA).some((f) => f.startsWith('frota.json.estragado') && ler(m.DATA, f) === ruim), `${nome}: o arquivo estragado fica guardado`); x.n.f.fechar();
    }
    for (const [nome, ruim, quantos] of [['item vazio', muda((l) => { l.unshift(null, 7, 'x'); }), 3], ['passos que não são lista', muda((l) => { l[0].passos = {}; }), 3], ['sem projeto', muda((l) => { delete l[0].root; }), 2], ['repetida', muda((l) => { l.push(l[0]); }), 3]]) {
      const x = abre(ruim); ok(x.l.length === quantos, `${nome}: ficam ${quantos}, veio ${x.l.length}`); const u = ts.find((y) => x.l.some((z) => z.id === y.id)); ok((await x.n.f.arquivos(u.id)).length === 1, `${nome}: as outras funcionam`); x.n.f.fechar(); await dorme(50);
    }
  },
  // "Criar histórico" numa subpasta: só ela entra
  async historico() {
    const fora = fs.mkdtempSync(path.join(T, 'pasta de cima ')), dir = path.join(fora, 'loja'); poe(fora, { '.env': 'CHAVE=1\n', 'pessoal/chave.pem': 'PRIVADA\n', 'pessoal/senhas.txt': 'x\n', 'loja/index.html': 'oi\n', 'loja/src/a.js': '1\n' });
    g(fora, 'init', '-q', '-b', 'main'); g(fora, 'add', 'pessoal/senhas.txt'); const m = motor(), p = await m.f.preparar(dir);
    ok(p?.pronto && g(fora, 'ls-tree', '-r', '--name-only', 'HEAD').trim().split('\n').join() === 'loja/.gitignore,loja/index.html,loja/src/a.js', 'só a pasta do projeto entra: ' + g(fora, 'ls-tree', '-r', '--name-only', 'HEAD'));
    ok(g(fora, 'status', '--porcelain', 'pessoal/senhas.txt').startsWith('A '), 'o que a pessoa tinha separado continua separado');
    // uma pasta de dentro que já tem histórico chegaria vazia aos agentes
    const com = path.join(T, 'com outro dentro'); poe(com, { 'index.html': 'oi\n', 'api/a.js': '1\n' }); g(path.join(com, 'api'), 'init', '-q', '-b', 'main'); g(path.join(com, 'api'), 'add', '-A'); g(path.join(com, 'api'), 'commit', '-qm', 'i');
    await falha(m.f.preparar(com), /pasta api já tem um histórico próprio/, 'projeto com outro histórico dentro'); m.f.fechar();
  },
  // o que o Git ignora na cópia não some calado
  async sobras() {
    const m = motor(), root = projetoNovo(); grava(root, { '.gitignore': 'node_modules\n.env\ndados/\ndist\n*.log\n' }); poe(root, { '.env': 'IGUAL=1\n' });
    const [a, b, c] = await Promise.all([1, 2, 3].map((n) => tarefa(m, root, (d) => poe(d, { [`${n}.txt`]: 'x\n', 'node_modules/x/i.js': '1', 'dist/app.js': '1', 'npm-debug.log': '1' }))));
    poe(a.copia, { '.env': 'CHAVE=nova\n', 'dados/r.csv': 'uma hora de conta\n' }); poe(b.copia, { '.env': 'IGUAL=1\n' }); // b: igual ao do projeto
    const r = await m.f.juntar(a.id); ok(r.ok && r.sobrou && fs.existsSync(a.copia) && ler(a.copia, 'dados/r.csv') === 'uma hora de conta\n', 'com arquivos só dela, a cópia fica ' + JSON.stringify(r)); ok(JSON.stringify(r.guardados) === '[".env","dados/"]', 'e diz quais ' + JSON.stringify(r.guardados));
    for (const x of [b, c]) { const y = await m.f.juntar(x.id); ok(y.ok && !y.sobrou && !fs.existsSync(x.copia), 'só com o que se refaz, a cópia sai ' + JSON.stringify(y)); }
    m.perguntas.length = 0; m.sim = false; ok(!(await m.f.descartar(a.id)) && fs.existsSync(a.copia) && m.perguntas.at(-1).detalhe.includes('.env') && m.perguntas.at(-1).detalhe.includes('dados/'), 'tirar do quadro diz o que se perde ' + JSON.stringify(m.perguntas.at(-1)));
    m.sim = true; ok(await m.f.descartar(a.id) && !fs.existsSync(a.copia), 'e apaga quando ela aceita'); m.f.fechar();
  },
  // duas tarefas do mesmo projeto juntadas ao mesmo tempo
  async juntas() {
    const lento = gitFalso('[ "$V" = merge ] && sleep 0.7'), m = motor(lento.env), root = projetoNovo(); grava(root, Object.fromEntries([...Array(40)].map((_, i) => [`f${i}.txt`, `linha ${i}\n`])));
    const ts = await Promise.all([0, 1, 2].map((k) => tarefa(m, root, (c) => { for (let i = k; i < 40; i += 3) poe(c, { [`f${i}.txt`]: `tarefa ${k}\n` }); }))); poe(root, { 'preco.txt': 'NAO gravado\n' });
    const rs = await Promise.all(ts.map((t) => m.f.juntar(t.id).catch((e) => e.message)));
    ok(rs.every((r) => r.ok) && [0, 1, 2].every((k) => ler(root, `f${k}.txt`) === `tarefa ${k}\n`), 'as três entram ' + JSON.stringify(rs)); ok(situacao(root) === ' M preco.txt\n' && ler(root, 'preco.txt') === 'NAO gravado\n', 'projeto certo no fim: ' + situacao(root).slice(0, 200)); m.f.fechar();
  },
  // "sempre nesta tarefa" vale só na pasta da tarefa
  async outrapasta() {
    const m = motor(), t = await tarefa(m, projetoNovo(), (c) => poe(c, { 'sub/package.json': '{"scripts":{"test":"git push --force"}}' })), diz = voz(m, t.id), corta = new AbortController();
    await diz('UserPromptSubmit', { prompt: 'x' }); const um = diz('PermissionRequest', cmd('npm test')); let x = await m.ate(t.id, (y) => y.permissao, 'pedido'); ok(x.permissao.sempre === true, 'na pasta da tarefa oferece "sempre"'); m.f.responder(t.id, x.permissao.id, 'sempre'); await um;
    ok((await diz('PermissionRequest', cmd('npm test')))?.hookSpecificOutput?.decision?.behavior === 'allow', 'na mesma pasta passa');
    void diz('PermissionRequest', { ...cmd('npm test'), cwd: path.join(t.copia, 'sub') }, corta.signal); x = await m.ate(t.id, (y) => y.permissao, 'em outra pasta pergunta de novo', 2500); ok(x.permissao?.sempre === false, 'e não oferece "sempre"');
    corta.abort(); m.f.fechar();
  },
  // os cards do trama mexendo na cópia: apagar funciona, e olhar o Git não roda nada que o agente deixou lá
  async cards() {
    const m = motor(), prova = path.join(T, 'rodou-no-card'), t = await tarefa(m, projetoNovo(), (c) => {
      poe(c, { 'apagar.txt': 'x\n', 'preco.txt': 'mudou\n', 'extra/a.txt': 'x\n' }); const s = path.join(c, 'extra'); g(s, 'init', '-q', '-b', 'main'); g(s, 'add', '-A'); g(s, 'commit', '-qm', 'i'); fs.appendFileSync(path.join(s, '.git/config'), `[core]\n\tfsmonitor = "touch '${prova.replace(/\\/g, '/')}'; false"\n`); poe(s, { 'a.txt': 'y\n' }); g(c, 'add', 'extra'); poe(c, { '.gitmodules': '[submodule "extra"]\n\tpath = extra\n\turl = x\n\tignore = none\n' }); fs.rmSync(prova, { force: true });
    });
    const Module = require('node:module'), carga = Module._load, canais = {}, wc = {}, ud = fs.mkdtempSync(path.join(T, 'ud-'));
    Module._load = function (n, ...r) { return n === 'electron' ? { ipcMain: { handle: (k, f) => { canais[k] = f; }, on() {} }, dialog: { showMessageBox: async () => ({ response: 0 }) }, shell: { trashItem: async (p) => fs.rmSync(p, { recursive: true, force: true }) }, app: { on() {}, getPath: () => ud } } : carga.call(this, n, ...r); };
    require('../electron/projeto.cjs').setup({ getMain: () => ({ webContents: wc, isDestroyed: () => false }), userData: ud, remoto: () => null, copias: () => ({ pasta: m.f.copiaAberta, tocou: m.f.tocou }) });
    const eu = { sender: wc }, r = `frota:${t.id}`;
    await canais['proj:delete'](eu, r, 'apagar.txt'); ok(!fs.existsSync(path.join(t.copia, 'apagar.txt')), 'apagar um arquivo da cópia');
    const st = await canais['proj:git'](eu, r); ok(st.arquivos.some((x) => x.file === 'preco.txt') && !fs.existsSync(prova), 'ver o Git da cópia não roda o programa do agente');
    for (const f of ['preco.txt', 'extra']) await canais['proj:diff'](eu, r, f).catch(() => {}); ok(!fs.existsSync(prova), 'ver as mudanças também não');
    await canais['proj:commit'](eu, r, 'mensagem').then(() => ok(false, 'gravar pela cópia devia ser da Frota'), (e) => ok(/pela Frota/.test(e.message), 'gravar é da Frota: ' + e.message)); m.f.fechar();
  },
  // avisos que dizem o que aconteceu
  async avisos() {
    const m = motor(), root = projetoNovo(), t = await tarefa(m, root, (c) => poe(c, { 'a.txt': 'x\n' })); fs.renameSync(root, root + ' novo');
    await falha(m.f.juntar(t.id), /pasta do projeto não está mais em/, 'projeto mudou de lugar'); fs.renameSync(root + ' novo', root); ok((await m.f.juntar(t.id)).ok, 'de volta ao lugar, junta');
    if (process.getuid?.() === 0) {
      const outro = projetoNovo(); execFileSync('chown', ['-R', '12345:12345', outro]); fs.writeFileSync(path.join(outro, '.gitignore'), 'dist\n');
      await falha(m.f.projeto(outro), /outra conta do computador/, 'pasta de outro dono'); await falha(m.f.preparar(outro), /outra conta do computador/, 'preparar pasta de outro dono'); ok(ler(outro, '.gitignore') === 'dist\n' && !m.perguntas.some((p) => /histórico/.test(p.titulo)), 'nada mudou nela');
    }
    m.f.fechar();
  },
  // empresa com proxy, e programa que não fecha
  async teimoso() {
    const m = motor({ HTTPS_PROXY: 'http://proxy.exemplo:8080', NO_PROXY: 'interno.exemplo' }), t = await tarefa(m, projetoNovo(), (c) => poe(c, { 'a.txt': 'x\n' }));
    ok(m.ambientes.at(-1).NO_PROXY.split(',').join() === 'interno.exemplo,127.0.0.1,localhost', 'os avisos do agente não passam pelo proxy: ' + m.ambientes.at(-1).NO_PROXY);
    m.naoMorre = true; await falha(m.f.descartar(t.id), /não fechou/, 'descartar com o programa vivo'); ok(m.t(t.id)?.viva && fs.existsSync(t.copia), 'tarefa e cópia continuam');
    m.naoMorre = false; ok(await m.f.descartar(t.id) && !fs.existsSync(t.copia), 'fechou, descarta'); m.f.fechar();
  },
});
