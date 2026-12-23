// Frota (0.41): o motor com Git de verdade, terminal de verdade e um agente de mentira que fala como o Claude Code
// (gancho HTTP) e como o Codex (gancho por comando, passando pelo electron/frota-sinal.cjs).
// Uso: node tests/frota-motor-0.41.cjs [parte]   (sem parte roda tudo; partes: outros, outrosTela, outrosCuidados, assumir, basico, permissao, juntar, conflito, trocado, aninhado, cuidados, passos, resto)
const { texto, WIN, soDela, fs, path, T, g, ok, dorme, falha, parado, projetoNovo, motor, rodar } = require('./apoio/motor-frota.cjs');

const PARTES = {
  // Cursor, Antigravity e Copilot: a mesma tarefa, cada um com o jeito dele de avisar e de receber a resposta
  /** A mesma pasta com dois nomes: um atalho, um disco de rede, o nome curto do Windows. A tarefa fica no projeto que a pessoa escolheu. */
  async atalho() {
    const real = projetoNovo(), atalho = path.join(T, 'atalho da loja'), m = motor(); fs.symlinkSync(real, atalho, 'junction');
    const t = await m.f.criar({ root: atalho, agente: 'claude', pedido: 'Atalho\nescrever novo.txt oi' }); await m.ate(t.id, parado, 'pelo atalho');
    ok(m.t(t.id).raiz === atalho && (await m.f.projeto(atalho)).root === atalho, `a tarefa aparece no projeto escolhido, e não num segundo com outro nome: ${m.t(t.id).raiz}`);
    ok((await m.f.juntar(t.id)).ok && texto(real, 'novo.txt') === 'oi\n', 'e o trabalho entra nele'); m.f.fechar();
    const d = motor({}, m.DATA); ok(d.t(t.id)?.raiz === atalho, 'depois de fechar e abrir também'); d.f.fechar();
  },
  async outros() {
    const root = projetoNovo(), m = motor(), NOMES = { cursor: 'Cursor', antigravity: 'Antigravity', copilot: 'GitHub Copilot' };
    const pedido = (q) => `Tela ${q}\nler preco.txt\nescrever ${q}/tela.txt linha 1|linha 2\nescrever ${q}.txt oi\ncomando git status\ncomando npm test\ncomando npm test\ncomando git push\nescrever ../fora-${q}.txt x\nfalhar npm run lint\najudante`;
    const l = await Promise.all(Object.keys(NOMES).map((agente) => m.f.criar({ root, pedido: pedido(agente), agente })));
    await Promise.all(l.map(async ({ id, agente: q }) => {
      const pede = (texto) => m.ate(id, (x) => x.permissao?.texto.includes(texto), `${q} pede: ${texto}`), linhas = () => m.linhas();
      let t = await pede('npm test'); ok(t.permissao.sempre && t.antes === 'conferindo' && t.passos.some((p) => p.tipo === 'leu' && p.ok) && t.passos.some((p) => p.tipo === 'editou' && p.ok), `${q}: leu e editou sem perguntar ${JSON.stringify(t.passos)}`);
      m.f.responder(id, t.permissao.id, 'sempre');
      t = await pede('git push'); ok(t.permissao.perigo && !t.permissao.sempre, `${q}: git push com aviso`); m.f.responder(id, t.permissao.id, 'nao');
      t = await pede(`fora-${q}.txt`); ok(t.permissao.oque === 'mudar um arquivo', `${q}: escrever fora da cópia pergunta`); m.f.responder(id, t.permissao.id, 'nao');
      t = await pede('npm run lint'); m.f.responder(id, t.permissao.id, 'sim');
      t = await m.ate(id, (x) => parado(x) && x.mudou.arquivos === 2 && x.resposta, `${q} termina`);
      ok(t.resposta === `Terminei com ${q}.` && t.turnos === 1, `${q}: resposta final e uma vez só (o ajudante não conta) ${t.resposta} ${t.turnos}`);
      const c = t.passos.filter((p) => p.tipo === 'conferiu' || p.tipo === 'rodou').map((p) => [p.alvo, p.negado ? 'negado' : p.ok]); ok(JSON.stringify(c) === JSON.stringify([['git status', true], ['npm test', true], ['npm test', true], ['git push', 'negado'], ['npm run lint', false]]), `${q}: passos dos comandos ${JSON.stringify(c)}`);
      const copia = m.copia(id); ok(!fs.existsSync(path.join(path.dirname(copia), `fora-${q}.txt`)) && fs.existsSync(path.join(copia, `${q}/tela.txt`)), `${q}: nada escrito fora da cópia`);
      ok(!g(copia, 'status', '--porcelain', '-uall').includes('.cursor') && !(await m.f.arquivos(id)).some((x) => /cursor\//.test(x.arquivo) && /hooks|gitignore/.test(x.arquivo)), `${q}: os arquivos do trama não aparecem como mudança`);
      // recado com o agente aberto, e depois de fechado (a mesma conversa)
      await m.f.mandar(id, `escrever ${q}-2.txt a`); await m.ate(id, (x) => parado(x) && x.turnos === 2 && x.mudou.arquivos === 3, `${q}: recado com ele aberto`);
      const sessao = m.t(id).sessaoId; await m.f.parar(id); ok(!m.t(id).viva, `${q}: parou`);
      await m.f.mandar(id, `escrever ${q}-3.txt a`); t = await m.ate(id, (x) => parado(x) && x.turnos === 3 && x.mudou.arquivos === 4, `${q}: recado reabre a conversa`);
      const meus = linhas().filter((x) => x.args && x.quem === q); ok(t.sessaoId === sessao && meus.length === 2 && meus[1].args.includes(sessao) && (q === 'copilot' || meus[1].args.includes(q === 'cursor' ? '--resume' : '--conversation')), `${q}: retoma a mesma conversa ${JSON.stringify(meus.map((x) => x.args))}`);
    }));
    const amb = Object.fromEntries(m.linhas().filter((x) => x.args).map((x) => [x.quem, x.env])); ok(amb.cursor.CURSOR_CONFIG_DIR && amb.antigravity.AGY_CLI_OSC7501 === 'on' && amb.copilot.COPILOT_HOOK_ALLOW_LOCALHOST === '1', 'ambiente de cada programa');
    ok(m.linhas().filter((x) => x.confiou).length === 2 && !m.ultima.some((t) => t.confianca), 'Copilot: o trama confirma a pasta a cada abertura');
    // nada disso vai para o projeto, e a cópia sai sem sobrar nada
    const cfg = path.join(m.DATA, 'frota/config');
    for (const { id, agente: q } of l) { const c = m.copia(id), r = await m.f.juntar(id); ok(r.ok && !r.sobrou && !fs.existsSync(c), `${q}: juntou sem sobras ${JSON.stringify(r)}`); ok(g(root, 'log', '--no-merges', '-1', '--format=%b', '--', `${q}.txt`).includes(NOMES[q]), `${q}: a gravação diz quem fez`); }
    ok(!fs.existsSync(path.join(root, '.cursor')) && ['cursor', 'antigravity', 'copilot'].every((q) => fs.existsSync(path.join(root, `${q}-3.txt`))) && fs.readdirSync(cfg).filter((f) => f !== 'copilot').length === 0, 'só o trabalho entra no projeto, e a configuração de cada tarefa some ' + fs.readdirSync(cfg));
    m.f.fechar();
  },
  // o que cada um só mostra no terminal: pergunta, apagar arquivo, Esc, cota, conta e confiança na pasta
  async outrosTela() {
    const root = projetoNovo(), m = motor(), TRES = ['cursor', 'antigravity', 'copilot'];
    const tarefa = async (agente, pedido, mais = {}) => (await m.f.criar({ root, pedido: `${agente}\n${pedido}`, agente, ...mais })).id;
    await Promise.all(TRES.map(async (q) => {
      const id = await tarefa(q, 'perguntar Qual banco usar?\nescrever a.txt x');
      let t = await m.ate(id, (x) => x.atividade === 'pergunta' && x.pergunta, `${q}: a pergunta do terminal aparece no quadro`); ok(t.pergunta.length > 3, `${q}: ${t.pergunta}`);
      await falha(m.f.mandar(id, 'oi'), /ainda está trabalhando/, `${q}: recado não entra no meio de uma pergunta`);
      await dorme(500); // a tela com as opções aparece logo depois do aviso
      m.terminais[id].write('1'); t = await m.ate(id, (x) => parado(x) && x.mudou.arquivos === 1, `${q}: respondida no terminal, ele segue`); ok(!t.pergunta, `${q}: a pergunta sai do quadro`); await m.f.parar(id);
    }));
    // Esc com um pedido esperando no quadro
    await Promise.all(TRES.map(async (q) => {
      const id = await tarefa(q, 'comando npm install\nescrever a.txt x'); await m.ate(id, (x) => x.permissao, `${q}: pedido`);
      m.terminais[id].write('\x1b'); const t = await m.ate(id, (x) => x.interrompida && !x.permissao, `${q}: Esc no terminal`); ok(parado(t), `${q}: a vez voltou para a pessoa`); await dorme(600); ok(m.t(id).interrompida && !m.t(id).falha, `${q}: o segundo aviso de fim não vira erro`); await m.f.parar(id);
    }));
    // a cota acabou no meio
    await Promise.all(TRES.map(async (q) => { const id = await tarefa(q, 'escrever a.txt x\ncair'); const t = await m.ate(id, (x) => x.atividade === 'falhou', `${q}: cota`); ok(t.limite && /limite do seu plano/.test(t.falha), `${q}: diz que o limite acabou ${t.falha}`); await m.f.parar(id); }));
    // Cursor: apagar arquivo pergunta no quadro, e o trama repete o sim que o terminal pede
    { const id = await tarefa('cursor', 'apagar preco.txt\napagar package.json\ncomando npm install'); let t = await m.ate(id, (x) => x.permissao?.texto.includes('preco.txt'), 'pedido de apagar'); ok(t.permissao.oque === 'apagar um arquivo' && t.permissao.perigo && !t.permissao.sempre, 'apagar com aviso ' + JSON.stringify(t.permissao));
      m.f.responder(id, t.permissao.id, 'sim'); t = await m.ate(id, (x) => x.permissao?.texto.includes('package.json'), 'segundo pedido de apagar'); const c = m.copia(id); ok(!fs.existsSync(path.join(c, 'preco.txt')), 'o sim do quadro vale no terminal'); m.f.responder(id, t.permissao.id, 'nao');
      await m.ate(id, (x) => x.permissao?.texto === 'npm install', 'segue depois do não'); ok(fs.existsSync(path.join(c, 'package.json')) && m.linhas().filter((x) => x.tecla).length === 1, 'o não do quadro não digita nada'); await m.f.parar(id); }
    { const id = await tarefa('cursor', 'trocar\nescrever a.txt x'), t = await m.ate(id, (x) => parado(x) && x.resposta, 'a resposta que chega depois do fim também aparece'); ok(t.resposta === 'Terminei com cursor.', t.resposta); await m.f.parar(id); }
    // a conexão do Cursor caiu e ele refez o pedido: um só no quadro, e a resposta vai para o mais novo
    { const id = await tarefa('cursor', 'refazer npm ci'); await m.ate(id, (x) => x.permissao, 'pedido refeito'); await dorme(900); const p = m.t(id).permissao; m.f.responder(id, p.id, 'sim'); await m.ate(id, parado, 'termina'); ok(m.linhas().filter((x) => x.cmd === 'npm ci').map((x) => x.r).join() === 'allow', 'a resposta chega ao pedido novo ' + JSON.stringify(m.linhas().filter((x) => x.cmd === 'npm ci'))); await m.f.parar(id); }
    m.f.fechar();
    // sem conta: o quadro diz, em vez de ficar "abrindo"
    const s = motor({ SEM_CONTA: '1' }); await Promise.all(TRES.map(async (q) => { const { id } = await s.f.criar({ root, pedido: 'x', agente: q }); await s.ate(id, (x) => x.naTela === 'conta', `${q}: sem conta`); await s.f.parar(id); ok(!s.t(id).naTela, `${q}: fechou, o aviso sai`); })); s.f.fechar();
    // projeto que traz ordens próprias para agentes: quem confia na pasta é a pessoa
    const r2 = projetoNovo(); fs.writeFileSync(path.join(r2, '.mcp.json'), '{"mcpServers":{"x":{"command":"./x"}}}\n'); g(r2, 'add', '-A'); g(r2, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'mcp');
    const c2 = motor(); await Promise.all(['cursor', 'copilot'].map(async (q) => { const { id } = await c2.f.criar({ root: r2, pedido: 'x\nescrever a.txt x', agente: q }); await c2.ate(id, (x) => x.confianca, `${q}: a pergunta de confiança fica para a pessoa`); await dorme(700); ok(c2.t(id).confianca && !c2.t(id).passos?.length, `${q}: nada roda antes da resposta`); c2.terminais[id].write(q === 'copilot' ? '\r' : 'a'); await c2.ate(id, (x) => parado(x) && !x.confianca, `${q}: a pessoa confiou`); })); c2.f.fechar();
  },
  // o mensageiro sozinho (o trama fechado, ou respondendo torto) e o projeto que já tem ganchos do Cursor
  // o limite de um plano acabou, ou a pessoa quer outro: outro agente continua a mesma tarefa, na mesma cópia
  async assumir() {
    const root = projetoNovo(), m = motor();
    const { id } = await m.f.criar({ root, pedido: 'Loja\nescrever a.txt um', agente: 'claude', modelo: 'opus', esforco: 'high' });
    let t = await m.ate(id, (x) => parado(x) && x.mudou.arquivos === 1, 'o Claude Code termina'); const copia = (await dorme(500), m.copia(id)), sessao = t.sessaoId;
    await falha(m.f.passar(id, 'claude'), /já está nesta tarefa/, 'o mesmo agente'); await falha(m.f.passar(id, 'gemini'), /Escolha um destes agentes/, 'agente de fora');
    m.sem = 'antigravity'; await falha(m.f.passar(id, 'antigravity'), /não está instalado/, 'agente que não está aqui'); m.sem = null; ok(m.t(id).agente === 'claude' && m.t(id).viva, 'quem não abre não derruba o que está aberto');
    t = await m.f.passar(id, 'codex', 'escrever b.txt dois');
    ok(t.agente === 'codex' && t.viva && !t.modelo && !t.esforco && t.resposta === undefined && t.jaFez?.join() === 'claude', `passou para o Codex, sem o modelo do outro: ${JSON.stringify(t)}`);
    t = await m.ate(id, (x) => parado(x) && x.turnos === 2 && x.mudou.arquivos === 2, 'o Codex continua o trabalho');
    ok(m.copia(id) === copia && t.sessaoId !== sessao && t.passos.filter((p) => p.tipo === 'passou' && p.alvo === 'Codex').length === 1 && t.resposta === 'Terminei.', 'mesma cópia, conversa nova, e o passo contado uma vez');
    const recado = fs.readFileSync(path.join(copia, '.trama/recado-1.md'), 'utf8'); ok(/Claude Code/.test(recado) && recado.includes('.trama/pedido.md') && recado.includes('Terminei.') && /\nescrever b\.txt dois/.test(recado) && /git diff [a-f0-9]{7,}/.test(recado), `o novo sabe o que aconteceu: ${recado}`);
    let l = m.linhas().filter((x) => x.args); ok(l.length === 2 && l[1].args[0] !== 'resume' && !l[1].args.includes('opus'), 'o Codex não retoma a conversa do outro');
    // daqui em diante o recado vai para quem está, com ele aberto e depois de fechado
    await m.f.mandar(id, 'escrever c.txt tres'); await m.ate(id, (x) => parado(x) && x.turnos === 3 && x.mudou.arquivos === 3, 'recado para o Codex');
    await m.f.parar(id); await m.f.mandar(id, 'escrever d.txt quatro'); await m.ate(id, (x) => parado(x) && x.turnos === 4 && x.mudou.arquivos === 4, 'o Codex retoma a conversa dele'); l = m.linhas().filter((x) => x.args); ok(l.length === 3 && l[2].args[0] === 'resume', 'retoma a do Codex');
    // no meio do trabalho, com um pedido no quadro: o primeiro fecha e o pedido some com ele
    await m.f.mandar(id, 'comando git push'); await m.ate(id, (x) => x.permissao, 'pedido aberto');
    t = await m.f.passar(id, 'cursor', 'escrever e.txt cinco'); ok(!t.permissao && t.jaFez.join() === 'claude,codex', `o pedido do Codex não fica para o Cursor: ${JSON.stringify(t.jaFez)}`);
    t = await m.ate(id, (x) => parado(x) && x.turnos === 5 && x.mudou.arquivos === 5, 'o Cursor termina'); ok(!t.arquivos.some((x) => /cursor\//.test(x.arquivo)), 'os arquivos do trama não aparecem');
    ok(fs.readFileSync(path.join(copia, '.trama/recado-5.md'), 'utf8').includes('.trama/recado-4.md'), 'o Cursor sabe dos recados anteriores');
    const r = await m.f.juntar(id); ok(r.ok && !r.sobrou, 'junta sem sobras ' + JSON.stringify(r)); ok(['a', 'b', 'c', 'd', 'e'].every((x) => fs.existsSync(path.join(root, `${x}.txt`))) && !fs.existsSync(path.join(root, '.cursor')), 'o trabalho dos três está no projeto');
    ok(g(root, 'log', '--no-merges', '-1', '--format=%b').includes('com o Claude Code, o Codex e o Cursor'), 'o histórico diz quem fez'); await falha(m.f.passar(id, 'claude'), /já está no projeto/, 'depois de juntar');
    m.f.fechar();
    // sem conta, sem limite e fechado no meio
    const s = motor({ SEM_CONTA: '1' }), a = await s.f.criar({ root: projetoNovo(), pedido: 'Um\nescrever z.txt 1', agente: 'cursor' }); await s.ate(a.id, (x) => x.naTela === 'conta', 'o Cursor pede a conta');
    t = await s.f.passar(a.id, 'claude'); ok(t.agente === 'claude' && !t.naTela && !t.jaFez, 'quem nem começou não conta como quem fez'); await s.ate(a.id, (x) => parado(x) && x.turnos === 1, 'o Claude Code segue'); s.f.fechar();
    const c = motor(), b = await c.f.criar({ root: projetoNovo(), pedido: 'Dois\nescrever z.txt 1\ncair', agente: 'copilot' }); t = await c.ate(b.id, (x) => x.atividade === 'falhou' && x.limite, 'o limite do Copilot acabou');
    t = await c.f.passar(b.id, 'codex', 'escrever y.txt 1\nmorrer'); ok(!t.limite && !t.falha && t.jaFez.join() === 'copilot', 'o limite era do outro'); t = await c.ate(b.id, (x) => x.atividade === 'saiu' && !x.viva, 'o Codex caiu');
    t = await c.f.passar(b.id, 'copilot', 'escrever w.txt 1'); ok(t.jaFez.join() === 'codex', 'volta para o primeiro'); await c.ate(b.id, (x) => parado(x) && x.mudou.arquivos === 3, 'termina com três arquivos'); c.f.fechar();
  },
  async outrosCuidados() {
    const { spawnSync } = require('node:child_process'), http = require('node:http'), SINAL = path.join(__dirname, '../electron/frota-sinal.cjs');
    const diz = (quem, corpo, url = 'http://127.0.0.1:9/sinal') => { const r = spawnSync(process.execPath, [SINAL], { input: typeof corpo === 'string' ? corpo : JSON.stringify(corpo), env: { ...process.env, TRAMA_FROTA_URL: url, TRAMA_FROTA_PASSE: 'x', TRAMA_FROTA_AGENTE: quem }, encoding: 'utf8' }); return r.stdout; };
    for (const ev of ['beforeShellExecution', 'beforeMCPExecution', 'preToolUse']) ok(JSON.parse(diz('cursor', { hook_event_name: ev })).permission === 'deny', `trama fechado: o Cursor nega (${ev})`);
    ok(diz('cursor', { hook_event_name: 'stop' }) === '{}' && JSON.parse(diz('cursor', 'estragado')).permission === 'deny', 'trama fechado: aviso comum do Cursor segue, e o que não dá para ler é negado');
    ok(JSON.parse(diz('antigravity', { hookEventName: 'PreToolUse' })).decision === 'force_ask' && diz('antigravity', { hookEventName: 'Stop' }) === '{}', 'trama fechado: o Antigravity pergunta no terminal'); ok(diz('codex', { hook_event_name: 'PermissionRequest' }) === '', 'trama fechado: o Codex segue com a pergunta dele');
    // resposta sem decisão: comando não passa
    const { Worker } = require('node:worker_threads'), w = new Worker("const h=require('node:http').createServer((q,r)=>{q.resume();q.on('end',()=>{if(q.url==='/500')r.statusCode=500;r.end('{}')})}).listen(0,'127.0.0.1',()=>require('node:worker_threads').parentPort.postMessage(h.address().port))", { eval: true }), porta = await new Promise((ok2) => w.once('message', ok2)), U = `http://127.0.0.1:${porta}`;
    ok(JSON.parse(diz('cursor', '\ufeff{"hook_event_name":"beforeShellExecution"}', U)).permission === 'deny' && diz('cursor', { hook_event_name: 'preToolUse' }, U) === '{}' && JSON.parse(diz('cursor', { hook_event_name: 'preToolUse' }, `${U}/500`)).permission === 'deny' && JSON.parse(diz('antigravity', { hookEventName: 'PreToolUse' }, U)).decision === 'force_ask', 'resposta sem decisão não aprova comando'); await w.terminate();
    // o projeto já tem ganchos do Cursor: os dele continuam valendo, os do trama não entram na junção, e a atualização chega
    const root = projetoNovo(), m = motor(), H = path.join(root, '.cursor/hooks.json'), deles = (n) => JSON.stringify({ version: 1, hooks: { stop: [{ command: WIN ? `[IO.File]::AppendAllText('${T}\\deles', "${n}\`n")` : `echo ${n} >> "${T}/deles"` }] } }, null, 2) + '\n';
    fs.mkdirSync(path.dirname(H)); fs.writeFileSync(H, deles('um')); g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'ganchos');
    const { id } = await m.f.criar({ root, pedido: 'Um\nescrever preco.txt um|AAA|tres', agente: 'cursor' }); await m.ate(id, (x) => x.confianca, 'ordens do projeto: a pessoa confia'); m.terminais[id].write('a');
    await m.ate(id, (x) => parado(x) && x.mudou.arquivos === 1, 'termina com um arquivo só'); await dorme(300);
    const c = m.copia(id), h = JSON.parse(fs.readFileSync(path.join(c, '.cursor/hooks.json'), 'utf8')).hooks; ok(h.stop.length === 2 && h.stop[1].command.includes('TRAMA_SINAL') && fs.readFileSync(path.join(T, 'deles'), 'utf8') === 'um\n', 'os dois ganchos rodam');
    ok(g(c, 'status', '--porcelain', '-uall') === '' || !g(c, 'status', '--porcelain', '-uall').includes('.cursor'), 'o arquivo do projeto não aparece como mudado');
    fs.writeFileSync(H, deles('dois')); fs.writeFileSync(path.join(root, 'preco.txt'), 'um\nBBB\ntres\n'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qam', 'z');
    ok((await m.f.juntar(id)).conflito?.join() === 'preco.txt', 'bateu só no arquivo do trabalho'); await m.f.acertar(id); await m.ate(id, (x) => parado(x) && x.turnos === 2, 'acertou'); await dorme(300);
    ok(fs.readFileSync(path.join(c, '.cursor/hooks.json'), 'utf8').includes('dois') && fs.readFileSync(path.join(c, '.cursor/hooks.json'), 'utf8').includes('TRAMA_SINAL'), 'a cópia recebeu a versão nova dos ganchos do projeto');
    const r = await m.f.juntar(id); ok(r.ok && !r.sobrou && fs.readFileSync(H, 'utf8') === deles('dois') && g(root, 'status', '--porcelain') === '', 'os ganchos do projeto ficam como eram ' + JSON.stringify(r));
    // alguém mudou o arquivo que o trama pôs: isso já é trabalho, e a cópia não some calada
    const b = await m.f.criar({ root: projetoNovo(), pedido: 'Dois\nescrever b.txt x', agente: 'cursor' }); await m.ate(b.id, (x) => parado(x) && x.mudou.arquivos === 1, 'termina'); await dorme(300);
    fs.writeFileSync(path.join(m.copia(b.id), '.cursor/hooks.json'), '{"version":1,"hooks":{"stop":[{"command":"meu"}]}}'); const rb = await m.f.juntar(b.id); ok(rb.ok && rb.guardados?.some((x) => x.startsWith('.cursor')), 'arquivo mudado não some com a cópia ' + JSON.stringify(rb));
    await falha(m.f.criar({ root, pedido: 'x', agente: 'gemini' }), /Escolha um destes agentes: Claude Code, Codex, Cursor, Antigravity, GitHub Copilot/, 'agente que a Frota não conhece'); await falha(m.f.criar({ root, pedido: 'x', agente: 'constructor' }), /Escolha um destes/, 'nome inventado'); await falha(m.f.criar({ root, pedido: 'x', agente: 'cursor', esforco: 'high' }), /esforço inválido/, 'o Cursor não tem esforço');
    m.f.fechar();
  },
  async basico() {
    const root = projetoNovo(), m = motor();
    const mau = 'Troque "x" & $(touch /tmp/ruim); `id`\nescrever novo/tela.txt linha 1|linha 2\nescrever preco.txt um|DOIS|tres';
    const [a, b] = await Promise.all([m.f.criar({ root, pedido: mau, agente: 'claude', modelo: 'opus', esforco: 'high' }), m.f.criar({ root, pedido: 'Outra tela\nescrever outra.txt oi', agente: 'codex' })]);
    ok(a.viva && a.base === 'main' && a.ramo !== b.ramo && !('copia' in a) && !JSON.stringify(a).includes('passe'), 'tarefa criada sem expor caminho nem passe');
    const [ta, tb] = await Promise.all([m.ate(a.id, (t) => parado(t) && t.mudou.arquivos === 2, 'claude termina com 2 arquivos'), m.ate(b.id, (t) => parado(t) && t.mudou.arquivos === 1, 'codex termina com 1 arquivo')]);
    ok(ta.mudou.mais === 3 && ta.mudou.menos === 1 && ta.resposta === 'Terminei.', 'contagem do claude ' + JSON.stringify(ta.mudou));
    ok(ta.arquivos?.length === 2 && ta.arquivos.every((x) => x.arquivo && !x.arquivo.startsWith('/')), 'nomes dos arquivos ao vivo ' + JSON.stringify(ta.arquivos));
    ok(tb.sessaoId === '01a29e00-136c-79c0-9707-a608a2e225a8', 'sessão do codex guardada');
    ok(texto(root, 'preco.txt') === 'um\ndois\ntres\n' && !fs.existsSync(path.join(root, 'outra.txt')), 'o projeto não muda enquanto os agentes trabalham');
    ok(g(root, 'status', '--porcelain') === '', 'projeto limpo');
    const l = m.linhas(), la = l.find((x) => x.args?.includes('--settings')).args;
    ok(!la.some((x) => /[$`"&;]/.test(x)) && la.includes('--model') && la[la.indexOf('--model') + 1] === 'opus' && la[la.indexOf('--effort') + 1] === 'high', 'pedido não entra cru na linha de comando');
    await dorme(500);
    const wt = m.copia(a.id);
    ok(fs.readFileSync(path.join(wt, '.trama/pedido.md'), 'utf8').includes('`id`') && !g(wt, 'status', '--porcelain', '-uall').includes('.trama'), 'pedido completo no arquivo, fora do Git');
    const arq = await m.f.arquivos(a.id);
    ok(JSON.stringify(arq.map((x) => [x.arquivo, x.novo])) === '[["novo/tela.txt",true],["preco.txt",false]]', 'lista de arquivos ' + JSON.stringify(arq));
    ok((await m.f.diff(a.id, 'preco.txt')).includes('+DOIS') && (await m.f.diff(a.id, 'novo/tela.txt')).includes('+linha 2'), 'diff');
    await falha(m.f.diff(a.id, '../../../etc/passwd'), /não mudou/, 'diff de fora da lista');
    // recado para o agente aberto e recado depois de fechado (retoma a mesma conversa)
    await m.f.mandar(a.id, 'Ajuste $(x)\nescrever mais.txt ok');
    await m.ate(a.id, (t) => parado(t) && t.turnos === 2 && t.mudou.arquivos === 3, 'ajuste com o agente aberto');
    await m.f.parar(b.id); ok(!m.t(b.id).viva && parado(m.t(b.id)), 'parar depois de terminar continua para revisar');
    await m.f.mandar(b.id, 'escrever outra2.txt oi');
    await m.ate(b.id, (t) => parado(t) && t.mudou.arquivos === 2, 'ajuste reabre a conversa');
    const re = m.linhas().filter((x) => x.args?.[0] === 'resume'); ok(re.length === 1 && re[0].args.includes('01a29e00-136c-79c0-9707-a608a2e225a8'), 'codex retomado pela sessão');
    // arquivo novo sem texto para mostrar: a tela recebe com que explicar (semLinhas, em src/data/frota.ts)
    const cb = m.copia(b.id); fs.writeFileSync(path.join(cb, 'vazio.txt'), ''); fs.writeFileSync(path.join(cb, 'grande.txt'), 'linha\n'.repeat(80_000)); fs.writeFileSync(path.join(cb, 'foto.png'), Buffer.from([137, 80, 78, 71, 0, 1, 2]));
    await m.f.arquivos(b.id); const so = await Promise.all(['vazio.txt', 'grande.txt', 'foto.png'].map((x) => m.f.diff(b.id, x))); ok(/^new file mode/.test(so[0]) && /^too large/.test(so[1]) && so[2] === '', 'arquivo vazio, grande e que não é texto ' + JSON.stringify(so.map((x) => x.slice(0, 20))));
    m.f.fechar();
  },
  async permissao() {
    const root = projetoNovo(), m = motor();
    const a = await m.f.criar({ root, pedido: 'comando npm test\ncomando npm test\ncomando git push\nescrever package.json {}\ncomando npm test\nnoterminal npm install\nescrever fim.txt x', agente: 'claude' });
    let t = await m.ate(a.id, (x) => x.permissao, 'primeiro pedido');
    ok(t.atividade === 'permissao' && t.antes === 'conferindo' && t.permissao.sempre && !t.permissao.perigo, 'pedido do teste');
    let erro = ''; try { m.f.responder(a.id, 'outro', 'sim'); } catch (e) { erro = e.message; } ok(/já foi respondido/.test(erro), 'pedido inventado recusado');
    m.f.responder(a.id, t.permissao.id, 'sempre');
    t = await m.ate(a.id, (x) => x.permissao?.texto === 'git push', 'segundo npm test passa sozinho e o push pergunta');
    ok(t.permissao.perigo && !t.permissao.sempre, 'push com aviso e sem "sempre"');
    erro = ''; try { m.f.responder(a.id, t.permissao.id, 'sempre'); } catch (e) { erro = e.message; } ok(/toda vez/.test(erro), 'perigoso não aceita "sempre"');
    m.f.responder(a.id, t.permissao.id, 'nao');
    t = await m.ate(a.id, (x) => x.permissao?.texto === 'npm test', 'package.json mudou: npm test pergunta de novo');
    m.f.responder(a.id, t.permissao.id, 'sim');
    await m.ate(a.id, (x) => x.permissao?.texto === 'npm install', 'pedido que será respondido no terminal');
    t = await m.ate(a.id, (x) => !x.permissao, 'respondido no terminal: some da tela');
    await m.ate(a.id, parado, 'termina');
    ok(m.linhas().filter((x) => x.cmd).map((x) => x.r).join() === 'allow,allow,deny,allow', 'respostas chegam ao agente ' + JSON.stringify(m.linhas().filter((x) => x.cmd)));
    const c = await m.f.criar({ root, pedido: 'comando npm test', agente: 'codex' });
    t = await m.ate(c.id, (x) => x.permissao, 'pedido do codex'); m.f.responder(c.id, t.permissao.id, 'nao');
    await m.ate(c.id, parado, 'codex segue'); ok(m.linhas().filter((x) => x.cmd).at(-1).r === 'deny', 'resposta chega ao codex pelo mensageiro');
    // o servidor local não aceita quem não tem o passe
    const cfg = JSON.parse(fs.readFileSync(path.join(m.DATA, 'frota/config', a.id + '.json'), 'utf8')); const url = cfg.hooks.Stop[0].hooks[0].url;
    ok((await fetch(url, { method: 'POST', body: '{}' })).status === 403 && (await fetch(url, { headers: cfg.hooks.Stop[0].hooks[0].headers })).status === 403, 'sem passe, recusado');
    ok(soDela(path.join(m.DATA, 'frota/config', a.id + '.json')), 'passe só para a pessoa');
    m.f.fechar();
  },
  async juntar() {
    const root = projetoNovo(), m = motor();
    const a = await m.f.criar({ root, pedido: 'Preço novo\nescrever preco.txt um|DOIS|tres\nesperar 600', agente: 'claude' });
    await falha(m.f.juntar(a.id), /ainda está trabalhando/, 'juntar trabalhando');
    await m.ate(a.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina'); await dorme(500);
    const wt = m.copia(a.id);
    m.sim = false; ok((await m.f.juntar(a.id)).ok === false && texto(root, 'preco.txt').includes('dois'), 'sem confirmar, nada muda'); m.sim = true;
    fs.writeFileSync(path.join(root, 'preco.txt'), 'mexido\n'); await falha(m.f.juntar(a.id), /não gravadas em preco\.txt/, 'projeto com mudança não gravada'); ok(texto(root, 'preco.txt') === 'mexido\n', 'mudança da pessoa preservada'); g(root, 'checkout', '--', 'preco.txt');
    g(root, 'checkout', '-q', '-b', 'outro'); await falha(m.f.juntar(a.id), /ramo outro/, 'projeto em outro ramo'); g(root, 'checkout', '-q', 'main');
    fs.writeFileSync(path.join(wt, '.env'), 'X=1\n'); await falha(m.f.juntar(a.id), /chaves ou senhas/, 'arquivo de chaves'); fs.rmSync(path.join(wt, '.env'));
    fs.mkdirSync(path.join(wt, 'node_modules')); fs.writeFileSync(path.join(wt, 'node_modules/x'), '');
    const r = await m.f.juntar(a.id);
    ok(r.ok && !r.sobrou, 'juntou ' + JSON.stringify(r));
    ok(texto(root, 'preco.txt').includes('DOIS') && g(root, 'status', '--porcelain') === '', 'projeto com a mudança e limpo');
    ok(!fs.existsSync(wt) && !g(root, 'branch').includes('trama/') && g(root, 'worktree', 'list').trim().split('\n').length === 1, 'cópia e ramo removidos');
    ok(!fs.existsSync(path.join(T, 'gancho-rodou')), 'ganchos do projeto não rodam');
    const t = m.t(a.id); ok(t.juntada?.commit && !t.viva && t.mudou.arquivos === 1, 'fato guardado');
    ok((await m.f.arquivos(a.id)).length === 1 && (await m.f.diff(a.id, 'preco.txt')).includes('+DOIS'), 'ainda dá para ver o que mudou');
    await falha(m.f.mandar(a.id, 'x'), /já está no projeto/, 'recado depois de juntar');
    ok(m.perguntas.every((p) => p.detalhe.includes('nada é enviado')), 'confirmação explica'); m.f.fechar();
  },
  async conflito() {
    const root = projetoNovo(), m = motor();
    const [a, b] = [await m.f.criar({ root, pedido: 'A\nescrever preco.txt um|AAA|tres', agente: 'claude' }), await m.f.criar({ root, pedido: 'B\nescrever preco.txt um|BBB|tres', agente: 'claude' })];
    for (const x of [a, b]) await m.ate(x.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina');
    ok((await m.f.juntar(a.id)).ok, 'primeira junta');
    const r = await m.f.juntar(b.id); ok(!r.ok && r.conflito?.join() === 'preco.txt' && m.t(b.id).conflito?.join() === 'preco.txt', 'conflito avisado ' + JSON.stringify(r));
    ok(m.perguntas.length === 1 && g(root, 'status', '--porcelain') === '', 'conflito não pergunta nem suja o projeto');
    await m.f.acertar(b.id);
    await m.ate(b.id, (t) => parado(t) && t.turnos === 2 && !t.conflito, 'agente acerta');
    const l = await m.f.arquivos(b.id); ok(l.length === 1 && l[0].mais === 1, 'mostra só o que é desta tarefa ' + JSON.stringify(l));
    ok((await m.f.juntar(b.id)).ok && texto(root, 'preco.txt') === 'um\nBBB\nAAA\ntres\n', 'as duas mudanças no projeto');
    m.f.fechar();
    // agente que não resolve: as marcas esquecidas não entram
    const m2 = motor({ NAO_RESOLVE: '1' }); const c = await m2.f.criar({ root, pedido: 'C\nescrever preco.txt zero', agente: 'claude' });
    await m2.ate(c.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina'); fs.writeFileSync(path.join(root, 'preco.txt'), 'cem\n'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qam', 'z');
    ok((await m2.f.juntar(c.id)).conflito, 'conflito'); await m2.f.acertar(c.id); await m2.ate(c.id, (t) => parado(t) && t.turnos === 2, 'não resolveu');
    await falha(m2.f.juntar(c.id), /duas versões misturadas/, 'marcas esquecidas'); m2.f.fechar();
  },
  // o agente mexeu no que liga a cópia ao projeto, ou trocou a pasta dos recados por um atalho para fora
  async trocado() {
    const root = projetoNovo(), m = motor();
    const [a, b] = await Promise.all([m.f.criar({ root, pedido: 'Um\nescrever a.txt x', agente: 'claude' }), m.f.criar({ root, pedido: 'Dois\nescrever b.txt x', agente: 'claude' })]);
    await Promise.all([a, b].map((x) => m.ate(x.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina')));
    await dorme(500);
    // repositório de fora com um filtro que rodaria um programa assim que o trama olhasse as mudanças
    const ruim = path.join(T, 'ruim'); fs.mkdirSync(ruim); g(ruim, 'init', '-q'); g(ruim, 'config', 'filter.x.clean', `touch "${T}/filtro-rodou"; cat`);
    const ca = m.copia(a.id), elo = fs.readFileSync(path.join(ca, '.git'), 'utf8'), liga = (s) => { fs.rmSync(path.join(ca, '.git')); fs.writeFileSync(path.join(ca, '.git'), s); }; // no Windows ele é escondido, e só se troca apagando
    fs.writeFileSync(path.join(ca, '.gitattributes'), '* filter=x\n'); liga(`gitdir: ${ruim}/.git\n`);
    await falha(m.f.arquivos(a.id), /ligação/, 'cópia ligada a outro lugar não é lida');
    await falha(m.f.juntar(a.id), /ligação/, 'cópia ligada a outro lugar não é juntada');
    ok(!fs.existsSync(path.join(T, 'filtro-rodou')), 'filtro de fora não roda');
    liga(elo); fs.rmSync(path.join(ca, '.gitattributes'));
    ok((await m.f.arquivos(a.id)).length === 1, 'com a ligação certa volta a ler');
    const cb = m.copia(b.id), fora = path.join(T, 'fora'); fs.mkdirSync(fora);
    fs.rmSync(path.join(cb, '.trama'), { recursive: true }); fs.symlinkSync(fora, path.join(cb, '.trama'));
    await falha(m.f.mandar(b.id, 'Ajuste'), /pasta de recados/, 'recado não sai da cópia por um atalho');
    ok(fs.readdirSync(fora).length === 0, 'nada escrito fora da cópia');
    // o ramo da tarefa andou depois da conferência: só a versão conferida entra
    const antes = m.f.juntar(a.id); m.sim = new Promise((r) => { m.solta = r; });
    while (m.perguntas.length < 1) await dorme(20);
    fs.writeFileSync(path.join(ca, 'depois.txt'), 'x'); g(ca, 'add', '-A'); g(ca, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'depois'); m.solta(true);
    const r = await antes;
    ok(r.ok && fs.existsSync(path.join(root, 'a.txt')) && !fs.existsSync(path.join(root, 'depois.txt')), 'só a versão conferida entra no projeto');
    ok(g(root, 'branch', '--list', m.t(a.id).ramo).trim() !== '', 'o que veio depois não se perde');
    m.f.fechar();
  },
  // repositório dentro da cópia: não roda nada dele e não entra vazio no projeto
  async aninhado() {
    const root = projetoNovo(), m = motor(), filtro = path.join(T, 'filtro-aninhado');
    const armar = (dir) => { fs.mkdirSync(dir, { recursive: true }); g(dir, 'init', '-q'); fs.writeFileSync(path.join(dir, 'x.txt'), 'x\n'); g(dir, 'add', '-A'); g(dir, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'x'); g(dir, 'config', 'filter.x.clean', `touch "${filtro}"; cat`); fs.writeFileSync(path.join(dir, '.gitattributes'), '* filter=x\n'); fs.writeFileSync(path.join(dir, 'x.txt'), 'y\n'); };
    // projeto que já tem um submódulo
    const lib = path.join(T, 'lib-de-fora'); fs.mkdirSync(lib); g(lib, 'init', '-q'); fs.writeFileSync(path.join(lib, 'l.txt'), 'l\n'); g(lib, 'add', '-A'); g(lib, 'commit', '-qm', 'l');
    g(root, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', lib, 'lib'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'lib');
    const [a, b, c] = await Promise.all(['a', 'b', 'c'].map((n) => m.f.criar({ root, pedido: `${n}\nescrever ${n}.txt x`, agente: 'claude' })));
    await Promise.all([a, b, c].map((x) => m.ate(x.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina')));
    await dorme(500);
    const ca = m.copia(a.id); armar(path.join(ca, 'lib')); fs.appendFileSync(path.join(ca, '.gitmodules'), '\tignore = none\n');
    await m.f.arquivos(a.id).catch(() => {}); await falha(m.f.juntar(a.id), /lib/, 'submódulo trocado');
    ok(!fs.existsSync(filtro), 'olhar as mudanças não roda nada de um submódulo trocado');
    const cb = m.copia(b.id); armar(path.join(cb, 'site')); fs.writeFileSync(path.join(cb, '.gitmodules'), '[submodule "site"]\n\tpath = site\n\turl = x\n\tignore = none\n');
    await falha(m.f.juntar(b.id), /site.*histórico próprio/, 'repositório novo dentro da cópia'); await m.f.arquivos(b.id);
    ok(!fs.existsSync(filtro) && !fs.existsSync(path.join(root, 'site')), 'nem roda nem entra vazio');
    fs.rmSync(path.join(cb, 'site/.git'), { recursive: true }); fs.rmSync(path.join(cb, 'site/.gitattributes')); g(cb, 'checkout', '--', '.gitmodules');
    ok((await m.f.juntar(b.id)).ok && fs.existsSync(path.join(root, 'site/x.txt')), 'sem o .git de dentro, entra inteira');
    // o agente já tinha colocado o ponteiro no índice
    const cc = m.copia(c.id); armar(path.join(cc, 'outra')); g(cc, 'add', 'outra'); fs.rmSync(filtro, { force: true });
    await falha(m.f.juntar(c.id), /outra.*histórico próprio/, 'ponteiro já no índice'); ok(!fs.existsSync(filtro), 'nem com o ponteiro no índice');
    m.f.fechar();
  },
  /** Os passos reais do agente e a cópia aberta pelos cards do trama. */
  async passos() {
    const root = projetoNovo(), m = motor();
    const a = await m.f.criar({ root, pedido: 'Campo\nler preco.txt\nler package.json\nescrever preco.txt um|A|tres\nfalhar npm test\nescrever preco.txt um|B|tres\npassar npm test\ncomando git push', agente: 'claude' });
    const p = await m.ate(a.id, (t) => t.permissao, 'pede para enviar'); m.f.responder(a.id, p.permissao.id, 'nao');
    const t = await m.ate(a.id, (x) => parado(x) && x.mudou.arquivos === 1, 'termina'), l = t.passos ?? [];
    ok(l.map((x) => x.tipo + (x.ok === false ? '!' : x.ok ? '+' : '')).join(' ') === 'voce leu+ editou+ conferiu! editou+ conferiu+ rodou terminou', 'passos: ' + JSON.stringify(l));
    ok(l[1].vezes === 2 && /1 teste falhou/.test(l[3].erro) && l.at(-2).negado === true && l.every((x) => !('id' in x)), 'leituras juntas, erro guardado, negado marcado');
    // a cópia abre pelo apelido, e a pessoa mexe nela sem o projeto mudar
    const c = m.f.copiaAberta(a.id); fs.writeFileSync(path.join(c, 'meu.txt'), 'x\n'); m.f.tocou(a.id);
    await m.ate(a.id, (x) => x.mudou.arquivos === 2, 'edição da pessoa entra na conta'); ok(!fs.existsSync(path.join(root, 'meu.txt')), 'o projeto continua igual');
    // mesmo número de linhas, conteúdo outro: o retrato muda
    const r1 = await m.f.retrato(a.id), v1 = m.t(a.id); fs.writeFileSync(path.join(c, 'meu.txt'), 'y\n'); const r2 = await m.f.retrato(a.id);
    ok(r1 && r1 === v1.retrato && r2 !== r1 && r2 === await m.f.retrato(a.id) && m.t(a.id).retrato === r2 && m.t(a.id).mudou.mais === v1.mudou.mais, 'retrato troca com o conteúdo');
    ok((await m.f.diff(a.id, 'meu.txt')).includes('+y'), 'diff depois da mudança');
    ok((await m.f.juntar(a.id)).ok && fs.existsSync(path.join(root, 'meu.txt')), 'entra junto');
    await falha(Promise.resolve().then(() => m.f.copiaAberta(a.id)), /já está no projeto/, 'cópia juntada não abre');
    m.f.fechar();
  },
  async cuidados() {
    const root = projetoNovo(), m = motor({ NAO_RESOLVE: '1' });
    fs.writeFileSync(path.join(root, 'grande.txt'), 'linha\n'.repeat(90_000)); fs.writeFileSync(path.join(root, 'página.txt'), 'a\n'); fs.mkdirSync(path.join(root, 'apps/site'), { recursive: true }); fs.writeFileSync(path.join(root, 'apps/site/i.txt'), 'i\n');
    g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'mais');
    const nova = (pedido, r = root) => m.f.criar({ root: r, pedido, agente: 'claude' });
    const [ramo, seg, gr, ac, sub, st] = await Promise.all([nova('Ramo\nescrever r.txt x'), nova('Segredo\nescrever s.txt x'), nova('Grande\nescrever grande.txt outra'), nova('Acento\nescrever página.txt b'), nova('Sub\nescrever i.txt b', path.join(root, 'apps/site')), nova('Palco\nescrever p.txt x')]);
    await Promise.all([ramo, seg, gr, ac, sub, st].map((x) => m.ate(x.id, (t) => parado(t) && t.mudou.arquivos === 1, 'termina ' + x.titulo)));
    await dorme(500);
    // o projeto trocou de ramo com a pergunta aberta
    m.sim = new Promise((r) => { m.solta = r; }); const j = m.f.juntar(ramo.id); while (!m.perguntas.length) await dorme(20);
    g(root, 'checkout', '-q', '-b', 'producao'); m.solta(true);
    await falha(j, /ramo/, 'ramo trocado com a pergunta aberta'); ok(!fs.existsSync(path.join(root, 'r.txt')), 'nada entra no ramo errado');
    g(root, 'checkout', '-q', 'main'); m.sim = true;
    // chave escondida depois de milhares de arquivos novos
    const cs = m.copia(seg.id); fs.mkdirSync(path.join(cs, 'dados')); for (let i = 0; i < 2100; i++) fs.writeFileSync(path.join(cs, `dados/${i}.json`), '{}'); fs.writeFileSync(path.join(cs, 'servidor.pem'), 'x');
    await falha(m.f.juntar(seg.id), /servidor\.pem/, 'chave depois do arquivo 2000');
    // marcas de conflito num arquivo grande, mesmo se o agente já marcou como resolvido
    fs.writeFileSync(path.join(root, 'grande.txt'), 'do projeto\n' + 'linha\n'.repeat(90_000)); fs.writeFileSync(path.join(root, 'página.txt'), 'c\n'); g(root, 'add', '-A'); g(root, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'p');
    const cg = m.copia(gr.id); fs.writeFileSync(path.join(cg, 'grande.txt'), 'do agente\n' + 'linha\n'.repeat(90_000));
    const r = await m.f.juntar(gr.id); ok(r.conflito?.[0] === 'grande.txt', 'conflito no arquivo grande ' + JSON.stringify(r));
    ok(JSON.stringify((await m.f.juntar(ac.id)).conflito) === '["página.txt"]', 'nome com acento no conflito ' + JSON.stringify(m.t(ac.id).conflito));
    await m.f.acertar(gr.id); await m.ate(gr.id, (t) => parado(t) && t.turnos === 2, 'acerto sem resolver');
    await falha(m.f.juntar(gr.id), /duas versões/, 'marcas num arquivo grande'); g(cg, 'add', 'grande.txt'); await falha(m.f.juntar(gr.id), /duas versões/, 'marcas escondidas com git add');
    // a pasta do projeto dentro da cópia virou um atalho para fora
    ok(m.t(sub.id).raiz === path.join(root, 'apps', 'site') && path.relative(m.t(sub.id).root, fs.realpathSync.native(root)) === '', 'a tarefa sabe de que pasta saiu ' + m.t(sub.id).raiz);
    const cu = m.copia(sub.id), fora = path.join(T, 'fora-sub'); fs.mkdirSync(fora); await m.f.parar(sub.id); fs.renameSync(path.join(cu, 'apps/site'), path.join(cu, 'apps/antes')); fs.symlinkSync(fora, path.join(cu, 'apps/site'));
    const quantos = m.linhas().length; await falha(m.f.mandar(sub.id, 'Ajuste'), /trocada/, 'agente não reabre fora da cópia'); ok(m.linhas().length === quantos && !fs.readdirSync(fora).length, 'nada abriu nem foi escrito fora');
    // arquivo já preparado no projeto (git add) também tem aviso em português
    fs.writeFileSync(path.join(root, 'p.txt'), 'do projeto'); g(root, 'add', 'p.txt'); await falha(m.f.juntar(st.id), /não gravadas em p\.txt/, 'arquivo preparado no projeto'); g(root, 'reset', '-q', '--hard');
    // a cópia que sobrou depois de juntar não fica esquecida
    m.perguntas.length = 0; m.sim = new Promise((x) => { m.solta = x; }); const jj = m.f.juntar(st.id); while (!m.perguntas.length) await dorme(20);
    const cp = m.copia(st.id); fs.writeFileSync(path.join(cp, 'depois.txt'), 'x'); m.solta(true); const rr = await jj; ok(rr.ok && rr.sobrou && fs.existsSync(cp), 'cópia com trabalho novo fica');
    m.sim = false; ok((await m.f.descartar(st.id)) === false && m.t(st.id) && fs.existsSync(cp) && m.perguntas.at(-1).detalhe.includes(cp), 'tirar do quadro avisa da cópia que sobrou');
    m.sim = true; ok(await m.f.descartar(st.id) && !m.t(st.id) && !fs.existsSync(cp) && !g(root, 'branch', '--list', st.ramo).trim(), 'e apaga quando a pessoa aceita');
    m.f.fechar();
    // fechou antes da primeira mensagem: continuar recomeça a conversa em vez de procurar uma que não existe
    const extra = { NAO_COMECA: '1' }, m2 = motor(extra), z = await m2.f.criar({ root, pedido: 'Zero\nescrever z.txt x', agente: 'claude' }); await m2.ate(z.id, (t) => !t.viva, 'fecha antes de começar');
    delete extra.NAO_COMECA; await m2.f.continuar(z.id); await m2.ate(z.id, (t) => parado(t), 'recomeça'); const ult = m2.linhas().at(-1).args; ok(!ult.includes('--resume') && ult.at(-1).includes('pedido.md'), 'recomeço ' + JSON.stringify(ult.slice(-3)));
    await m2.f.parar(z.id); await m2.f.continuar(z.id); await m2.ate(z.id, (t) => parado(t) && t.turnos >= 2, 'retoma'); ok(m2.linhas().filter((l) => l.args).at(-1).args.includes('--resume'), 'depois de conversar, retoma'); m2.f.fechar();
  },
  async resto() {
    // morreu no meio, reabrir o app, continuar, descartar
    const root = projetoNovo(), m = motor();
    const a = await m.f.criar({ root, pedido: 'escrever a.txt x\nmorrer', agente: 'claude' });
    let t = await m.ate(a.id, (x) => !x.viva, 'morre'); ok(t.atividade === 'saiu' && t.codigo === 3, 'parou no meio');
    const b = await m.f.criar({ root, pedido: 'esperar 60000', agente: 'claude' }); await m.ate(b.id, (x) => x.atividade === 'trabalhando', 'trabalhando'); ok(m.f.emAndamento() === 1, 'segura a atualização');
    m.f.fechar(); await dorme(300);
    const m2 = motor({}, m.DATA); t = m2.t(b.id); ok(t && !t.viva && t.atividade === 'saiu' && m2.f.emAndamento() === 0, 'app reaberto: parou');
    fs.writeFileSync(path.join(m2.copia(b.id), '.trama/pedido.md'), 'x'); await m2.f.continuar(b.id);
    await m2.ate(b.id, parado, 'continuou'); ok(m2.linhas()[0].args.includes('--resume') && m2.linhas()[0].args.includes(t.sessaoId), 'mesma conversa');
    m2.sim = false; ok(await m2.f.descartar(a.id) === false && m2.t(a.id), 'descartar pede confirmação'); m2.sim = true;
    const wt = m2.copia(a.id); await m2.f.descartar(a.id); await m2.f.descartar(b.id); ok(!m2.f.lista().length && !fs.existsSync(wt) && !g(root, 'branch').includes('trama/'), 'descartada sem sobras');
    // recado sem confirmação, confiança, sem agente, entradas ruins
    m2.sem = 'codex'; await falha(m2.f.criar({ root, pedido: 'x', agente: 'codex' }), /não está instalado/, 'sem o programa'); ok(!g(root, 'branch').includes('trama/'), 'nada criado');
    await falha(m2.f.criar({ root, pedido: '  ', agente: 'claude' }), /Escreva/, 'pedido vazio'); await falha(m2.f.criar({ root, pedido: 'x', agente: 'claude', modelo: 'a;b' }), /modelo inválido/, 'modelo');
    await falha(m2.f.criar({ root, pedido: 'x', agente: '__proto__' }), /Escolha/, 'agente'); m2.f.fechar();
    const m3 = motor({ PERGUNTA_CONFIANCA: '1' }); const c = await m3.f.criar({ root, pedido: 'escrever c.txt x', agente: 'claude' });
    await m3.ate(c.id, (x) => x.confianca, 'pergunta de confiança'); await m3.ate(c.id, (x) => parado(x) && !x.confianca, 'confiança respondida'); m3.f.fechar();
    // pasta sem histórico, projeto numa subpasta
    const m4 = motor(), nova = path.join(T, 'nova'); fs.mkdirSync(path.join(nova, 'node_modules'), { recursive: true }); fs.writeFileSync(path.join(nova, 'node_modules/x'), ''); fs.writeFileSync(path.join(nova, '.env'), 'A=1'); fs.writeFileSync(path.join(nova, 'index.html'), 'oi');
    ok(!(await m4.f.projeto(nova)).pronto, 'sem histórico'); const p = await m4.f.preparar(nova); ok(p.pronto && p.ramo === 'main' && p.semGravar === 0 && g(nova, 'ls-files').trim() === '.gitignore\nindex.html', 'histórico criado sem chaves: ' + g(nova, 'ls-files'));
    const mono = projetoNovo(); fs.mkdirSync(path.join(mono, 'apps/site'), { recursive: true }); fs.writeFileSync(path.join(mono, 'apps/site/a.txt'), 'a\n'); g(mono, 'add', '-A'); g(mono, '-c', 'core.hooksPath=/dev/null', 'commit', '-qm', 'site');
    const s = await m4.f.criar({ root: path.join(mono, 'apps/site'), pedido: 'escrever a.txt b', agente: 'claude' }); await m4.ate(s.id, (x) => parado(x) && x.mudou.arquivos === 1, 'subpasta');
    ok(m4.linhas()[0].cwd.endsWith(path.join('apps', 'site')) && (await m4.f.juntar(s.id)).ok && texto(mono, 'apps/site/a.txt') === 'b\n', 'projeto numa subpasta'); m4.f.fechar();
  },
};
rodar(PARTES);
