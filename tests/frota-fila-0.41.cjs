// Frota (0.41): a fila de pedidos, os recados e a conversa. Nenhum "sim" vale para outro pedido, nenhum recado some e a
// conversa conta o que aconteceu. Casos achados pela revisão do motor, com avisos crus como os programas mandam.
// Motor de verdade, agente de mentira. Uso: node tests/frota-fila-0.41.cjs [parte]
const http = require('node:http'), { pathToFileURL } = require('node:url');
const { fs, path, ok, dorme, falha, parado, projetoNovo, motor, rodar } = require('./apoio/motor-frota.cjs');

const TELA = (f) => import(pathToFileURL(path.join(__dirname, '../src/data', f)).href);
/** Manda um aviso cru para o motor e devolve a resposta (null se a conexão caiu). */
const avisa = (e, corpo) => new Promise((res) => {
  const s = JSON.stringify(corpo), q = http.request(e.TRAMA_FROTA_URL, { method: 'POST', headers: { 'x-trama-frota': e.TRAMA_FROTA_PASSE, 'content-type': 'application/json', 'content-length': Buffer.byteLength(s) } }, (r) => { let x = ''; r.on('data', (c) => { x += c; }); r.on('end', () => res(x ? JSON.parse(x) : {})); r.on('error', () => res(null)); });
  q.on('error', () => res(null)); q.end(s);
});
/** Um pedido que fica esperando: `r()` dá a resposta quando ela chega. */
const solta = (p) => { let r = null; void p.then((x) => { r = x; }); return () => r; };
/** A conversa em poucas letras: "voce: texto" e "claude/terminou [leu a]: texto". */
const conta = (l) => l.map((f) => (f.de === 'agente' ? `${f.quem}/${f.fim} [${f.passos.map((p) => `${p.tipo} ${p.alvo}`).join(', ')}]: ${f.texto.split('\n')[0]}` : f.de === 'trama' ? `trama: ${f.oque}` : `voce: ${f.texto.split('\n')[0]}`));
const leu = (x) => x.passos?.some((p) => p.tipo === 'leu' && p.ok), pronto = (n) => (x) => parado(x) && x.turnos >= n && x.resposta;
const INTERNA = /Tem um recado novo no arquivo|O pedido completo está/, cmd = (command, cwd, tool_use_id) => ({ tool_name: 'Bash', tool_input: { command }, cwd, ...(tool_use_id ? { tool_use_id } : {}) });
/** Uma tarefa com o agente no meio da vez, sem fazer nada: os avisos vêm do teste. */
async function espera(m, root, agente = 'claude') {
  const t = await m.f.criar({ root, agente, pedido: 'Espera\nesperar 60000' }); await m.ate(t.id, (x) => x.atividade === 'trabalhando', agente); await dorme(300);
  return { id: t.id, e: m.ambientes.at(-1), cwd: m.f.pastaDe(t.id), sid: m.t(t.id).sessaoId, tela: () => m.t(t.id).permissao, diz: (r) => m.f.responder(t.id, m.t(t.id).permissao.id, r) };
}
const pede = (x, corpo) => solta(avisa(x.e, { hook_event_name: 'PermissionRequest', ...corpo }));
const noCursor = (x, command, cwd) => solta(avisa(x.e, { hook_event_name: 'beforeShellExecution', session_id: x.sid, conversation_id: x.sid, workspace_roots: [x.cwd], command, cwd }));

rodar({
  /** Um "sim" responde só ao pedido que a pessoa viu. */
  async pedidos() {
    const root = projetoNovo(), m = motor();
    { // Cursor: o mesmo comando em duas pastas são dois pedidos, e o da cópia não libera o do projeto de verdade
      const x = await espera(m, root, 'cursor'), a = noCursor(x, 'rm -rf dist', x.cwd); await m.ate(x.id, (t) => t.permissao, 'na cópia'); const visto = x.tela().id, b = noCursor(x, 'rm -rf dist', root); await dorme(150); m.f.responder(x.id, visto, 'sim'); await dorme(150);
      ok(a()?.permission === 'allow' && b() === null, `o sim vale só para o pedido da cópia: ${JSON.stringify([a(), b()])}`); ok(/projeto/.test(x.tela()?.perigo), 'e o do projeto continua no quadro, com o aviso'); await m.f.parar(x.id);
    }
    { // o fim de um comando liberado não responde outro igual, que ainda espera noutra pasta
      const x = await espera(m, root), api = path.join(x.cwd, 'api'); fs.mkdirSync(api); pede(x, cmd('npm test', x.cwd)); await m.ate(x.id, (t) => t.permissao, 'npm test'); x.diz('sempre'); await avisa(x.e, { hook_event_name: 'PostToolUse', ...cmd('npm test', x.cwd) });
      const b = pede(x, cmd('npm test', api)); await m.ate(x.id, (t) => t.permissao, 'na pasta api'); const c = pede(x, cmd('npm test', x.cwd)); await dorme(150); ok(c(), 'o liberado passa'); await avisa(x.e, { hook_event_name: 'PostToolUse', ...cmd('npm test', x.cwd) }); await dorme(150); ok(b() === null && x.tela(), 'o da pasta api continua esperando a pessoa'); await m.f.parar(x.id);
    }
    { // permitido no terminal: o pedido sai do quadro, mesmo com um "sim" antigo que nunca contou que terminou
      const x = await espera(m, root); for (const n of ['t1', 't2']) { await avisa(x.e, { hook_event_name: 'PreToolUse', ...cmd('npm install', x.cwd, n) }); pede(x, cmd('npm install', x.cwd)); await m.ate(x.id, (t) => t.permissao, n); if (n === 't1') x.diz('sim'); }
      await avisa(x.e, { hook_event_name: 'PostToolUse', ...cmd('npm install', x.cwd, 't2') }); await dorme(150); ok(!x.tela(), 'o que já foi resolvido no terminal sai do quadro'); await m.f.parar(x.id);
    }
    { // "sempre" vale também para o mesmo comando que já estava na fila
      const x = await espera(m, root), a = pede(x, cmd('npm run lint', x.cwd)), b = pede(x, cmd('npm run lint', x.cwd)); await m.ate(x.id, (t) => t.permissao, 'lint'); await dorme(150); x.diz('sempre'); await dorme(200); ok(a() && b() && !x.tela(), 'o segundo igual não pergunta de novo'); await m.f.parar(x.id);
    }
    { // uma pergunta aberta no terminal continua lá depois de um pedido respondido
      const x = await espera(m, root); await avisa(x.e, { hook_event_name: 'PermissionRequest', tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: 'Qual banco usar?' }] }, cwd: x.cwd }); pede(x, cmd('npm install', x.cwd)); await m.ate(x.id, (t) => t.permissao, 'pedido'); x.diz('sim'); await dorme(150);
      ok(m.t(x.id).atividade === 'pergunta' && /Qual banco/.test(m.t(x.id).pergunta), `a pergunta continua: ${m.t(x.id).atividade}`);
    }
    m.f.fechar();
  },
  /** O ajudante que pede permissão continua no quadro quando o principal termina a vez, e o trama não digita por cima. */
  async ajudante() {
    const root = projetoNovo(), m = motor({ SURDO: '1' });
    { // Claude Code: um Enter do trama escolheria "Sim" no pedido aberto na tela do programa
      const x = await espera(m, root), p = m.terminais[x.id], w = p.write.bind(p), teclas = []; p.write = (d) => { teclas.push(d); w(d); };
      const a = pede(x, { agent_id: 'a1b2', agent_type: 'general-purpose', ...cmd('git push --force', x.cwd) }); await m.ate(x.id, (t) => t.permissao, 'pedido'); await avisa(x.e, { hook_event_name: 'Stop', last_assistant_message: 'O ajudante cuida disso.' }); await dorme(150);
      ok(a() === null && x.tela()?.texto === 'git push --force', 'o pedido continua no quadro'); await falha(m.f.mandar(x.id, 'Arrume o rodapé'), /ainda está trabalhando/, 'mandar com o pedido aberto'); ok(!teclas.length, `nada foi digitado: ${JSON.stringify(teclas)}`);
      x.diz('nao'); await dorme(150); ok(a()?.hookSpecificOutput?.decision?.behavior === 'deny' && parado(m.t(x.id)), `respondido, ele volta a "pronto": ${m.t(x.id).atividade}`);
      const b = pede(x, { agent_id: 'c3', ...cmd('npm install', x.cwd) }); await m.ate(x.id, (t) => t.permissao, 'outro'); await avisa(x.e, { hook_event_name: 'SubagentStop', agent_id: 'c3' }); await dorme(100); ok(!x.tela() && b() && parado(m.t(x.id)), 'o ajudante acabou: o pedido dele sai do quadro'); await m.f.parar(x.id);
    }
    for (const a of ['copilot', 'cursor']) { // nos outros, o pedido era negado sem a pessoa ver
      const x = await espera(m, root, a), de = { ...x, sid: 'ajudante-1' }, r = a === 'cursor' ? noCursor(de, 'npm install', x.cwd) : solta(avisa(x.e, { hookName: 'permissionRequest', sessionId: 'ajudante-1', cwd: x.cwd, toolName: 'bash', toolInput: { command: 'npm install' } })); await m.ate(x.id, (t) => t.permissao, a);
      await avisa(x.e, a === 'cursor' ? { hook_event_name: 'stop', session_id: x.sid, conversation_id: x.sid, status: 'completed' } : { hook_event_name: 'Stop', session_id: x.sid }); await dorme(150); ok(r() === null && x.tela(), `${a}: o pedido do ajudante espera a pessoa`); x.diz('sim'); await dorme(150); ok(r() && parado(m.t(x.id)), `${a}: respondido, ele volta a "pronto": ${m.t(x.id).atividade}`); await m.f.parar(x.id);
    }
    for (const a of ['claude', 'cursor', 'copilot', 'antigravity']) { // dois ajudantes pedem o mesmo comando: quando o do primeiro acaba, o do segundo continua esperando a pessoa
      const x = await espera(m, root, a), api = path.join(x.cwd, 'api'), de = (n) => (a === 'claude' ? { agent_id: n, agent_type: 'general-purpose' } : a === 'cursor' ? { session_id: n, conversation_id: n, workspace_roots: [x.cwd] } : { session_id: n }), c = cmd('npm install', x.cwd), agy = (ev, n, cwd) => ({ hookEventName: ev, conversationId: n, rootConversationId: x.sid, workspacePaths: [x.cwd], error: '', result: 'Command exited with code 0.\n', toolCall: { id: `t-${n}`, name: 'run_command', args: { CommandLine: 'npm install', Cwd: cwd } } });
      const quer = (n, cwd) => (a === 'claude' ? pede(x, { ...c, ...de(n), cwd }) : a === 'cursor' ? noCursor({ ...x, sid: n }, 'npm install', cwd) : a === 'antigravity' ? solta(avisa(x.e, agy('PreToolUse', n, cwd))) : solta(avisa(x.e, { hookName: 'permissionRequest', sessionId: n, cwd, toolName: 'bash', toolInput: { command: 'npm install' } })));
      const um = quer('um', x.cwd); await m.ate(x.id, (t) => t.permissao, a); const dois = quer('dois', api); await dorme(120); x.diz('sim'); await dorme(120);
      await avisa(x.e, a === 'cursor' ? { hook_event_name: 'stop', session_id: x.sid, conversation_id: x.sid, status: 'completed' } : a === 'antigravity' ? { hookEventName: 'Stop', conversationId: x.sid, rootConversationId: x.sid, terminationReason: 'ERROR', error: 'sem rede', fullyIdle: false } : { hook_event_name: 'Stop', session_id: x.sid }); await dorme(100);
      await avisa(x.e, a === 'antigravity' ? agy('PostToolUse', 'um', x.cwd) : { hook_event_name: a === 'cursor' ? 'postToolUse' : 'PostToolUse', ...c, ...de('um'), ...(a === 'cursor' ? { tool_name: 'Shell', tool_input: { command: 'npm install', cwd: x.cwd } } : a === 'copilot' ? { tool_name: 'bash' } : {}) }); await dorme(120);
      ok(um() && dois() === null && x.tela()?.texto === 'npm install', `${a}: o pedido do segundo ajudante espera a pessoa: ${JSON.stringify(dois())} · ${x.tela()?.texto}`); if (x.tela()) { x.diz('nao'); await dorme(100); } ok(dois(), `${a}: e responde quando ela diz`); await m.f.parar(x.id);
    }
    { // o principal roda o mesmo comando, já liberado no programa: isso também não responde o pedido do ajudante
      const x = await espera(m, root), aj = { agent_id: 'a1', agent_type: 'general-purpose' }, c = cmd('npm install', x.cwd), r = pede(x, { ...c, ...aj }); await m.ate(x.id, (t) => t.permissao, 'pedido');
      for (const hook_event_name of ['PreToolUse', 'PostToolUse']) await avisa(x.e, { hook_event_name, ...c, tool_use_id: 'p1' }); await dorme(100); ok(r() === null && x.tela(), 'o comando do principal não tira o pedido do ajudante');
      await avisa(x.e, { hook_event_name: 'PostToolUse', ...c, ...aj, tool_use_id: 'j1' }); await dorme(100); ok(!x.tela() && r(), 'permitido no terminal, o pedido do ajudante sai do quadro'); await m.f.parar(x.id);
    }
    m.f.fechar();
  },
  /** "Um ajudante terminou" não é "o agente terminou": não dá para juntar no meio. */
  async terminou() {
    const root = projetoNovo(), m = motor(), t = await m.f.criar({ root, agente: 'copilot', pedido: 'Um\nescrever preco.txt metade\nesperar 1500\nescrever loja.txt inteira' }); await m.ate(t.id, (x) => x.passos?.some((p) => p.tipo === 'editou' && p.ok), 'metade'); await dorme(300);
    await avisa(m.ambientes.at(-1), { hook_event_name: 'Notification', session_id: m.t(t.id).sessaoId, notification_type: 'agent_completed', message: 'Background agent done' }); await falha(m.f.juntar(t.id), /ainda está trabalhando/, 'juntar no meio');
    await m.ate(t.id, pronto(1), 'fim'); await dorme(300); const l = conta(m.f.conversa(t.id)); ok(/terminou \[editou preco\.txt, editou loja\.txt\]/.test(l[1]), `a vez inteira está na conversa: ${JSON.stringify(l)}`); m.f.fechar();
  },
  /**
   * O Claude Code encerra a própria vez com o ajudante ainda escrevendo, e o programa o acorda quando ele termina. Os
   * avisos são os que o Claude Code 2.1.355 mandou de verdade.
   */
  async fundo() {
    const root = projetoNovo(), m = motor(), sino = '<task-notification>\n<task-id>a1</task-id>\n<status>completed</status>\n<result>Os dois arquivos existem.</result>\n</task-notification>';
    const usa = async (x, corpo) => { await avisa(x.e, { hook_event_name: 'PreToolUse', session_id: x.sid, cwd: x.cwd, ...corpo }); await avisa(x.e, { hook_event_name: 'PostToolUse', session_id: x.sid, cwd: x.cwd, ...corpo }); };
    const escreve = (x, f, de = {}) => { fs.writeFileSync(path.join(x.cwd, f), 'x\n'); return usa(x, { tool_name: 'Write', tool_input: { file_path: path.join(x.cwd, f) }, tool_use_id: `w-${f}`, ...de }); };
    const fim = (x, texto, l) => avisa(x.e, { hook_event_name: 'Stop', session_id: x.sid, cwd: x.cwd, last_assistant_message: texto, ...(l ? { background_tasks: l, session_crons: [] } : {}) });
    const corre = [{ id: 'a1', type: 'subagent', status: 'running', description: 'Escreve', agent_type: 'general-purpose' }], dele = { agent_id: 'a1', agent_type: 'general-purpose' };
    {
      const x = await espera(m, root); await usa(x, { tool_name: 'Agent', tool_input: { description: 'Escreve' }, tool_use_id: 'g1' }); await fim(x, 'A parte principal está pronta.', corre); await dorme(150);
      ok(m.t(x.id).atividade === 'trabalhando' && /ajudante/.test(m.t(x.id).fazendo), `com um ajudante no meio, continua trabalhando: ${m.t(x.id).atividade} · ${m.t(x.id).fazendo}`); await falha(m.f.juntar(x.id), /ainda está trabalhando/, 'juntar com o ajudante no meio');
      await escreve(x, 'dois.txt', dele); await avisa(x.e, { hook_event_name: 'SubagentStop', session_id: x.sid, ...dele, background_tasks: corre }); await avisa(x.e, { hook_event_name: 'UserPromptSubmit', session_id: x.sid, cwd: x.cwd, prompt: sino }); await dorme(100); ok(m.t(x.id).atividade === 'trabalhando', 'acordado, ele trabalha');
      await fim(x, 'O ajudante terminou.', []); await m.ate(x.id, parado, 'fim de verdade'); const l = m.f.conversa(x.id), c = conta(l).slice(1);
      ok(JSON.stringify(c) === JSON.stringify(['claude/segue [ajudante Escreve]: A parte principal está pronta.', 'claude/terminou [editou dois.txt]: O ajudante terminou.']), `a conversa conta as duas partes, sem texto interno: ${JSON.stringify(c)}`);
      ok(m.t(x.id).turnos === 1 && m.t(x.id).resposta === 'O ajudante terminou.', `é uma vez só: ${m.t(x.id).turnos}`); const { vezAberta, FIM } = await TELA('frotaConversa.ts'), { dizPasso } = await TELA('frotaDentro.ts'); ok(FIM.segue && !vezAberta(m.t(x.id).passos, true).some((p) => p.tipo === 'ajudante'), 'a tela separa as duas partes'); ok(dizPasso(m.t(x.id).passos.find((p) => p.tipo === 'segue'), true) !== undefined, 'a tela sabe dizer o passo');
      const r = await m.f.juntar(x.id); ok(r.ok && fs.existsSync(path.join(root, 'dois.txt')), 'terminado, junta com o arquivo do ajudante');
    }
    { // um comando no fundo não segura a vez (um servidor de teste nunca termina), e o que a pessoa digitou junto com o aviso fica
      const x = await espera(m, root); await fim(x, 'O site está no ar.', [{ id: 'b1', type: 'shell', status: 'running', command: 'npm run dev' }]); await m.ate(x.id, parado, 'com um servidor no fundo');
      await avisa(x.e, { hook_event_name: 'UserPromptSubmit', session_id: x.sid, prompt: `Agora mude a cor\n${sino}` }); await dorme(100); ok(m.f.conversa(x.id).at(-1).texto === 'Agora mude a cor', `só a fala da pessoa: ${JSON.stringify(m.f.conversa(x.id).at(-1).texto)}`); await m.f.parar(x.id);
    }
    { // o pedido de um ajudante continua no quadro quando outro termina e acorda o principal
      const x = await espera(m, root), dois = [...corre, { id: 'a2', type: 'subagent', status: 'running' }]; await fim(x, 'Esperando os dois.', dois); const a = pede(x, { ...dele, ...cmd('npm install', x.cwd) }); await m.ate(x.id, (t) => t.permissao, 'pedido do ajudante');
      await avisa(x.e, { hook_event_name: 'SubagentStop', session_id: x.sid, agent_id: 'a2' }); await avisa(x.e, { hook_event_name: 'UserPromptSubmit', session_id: x.sid, prompt: sino }); await fim(x, 'Falta um.', corre); await dorme(100); ok(a() === null && x.tela()?.texto === 'npm install', 'o pedido do outro ajudante espera a pessoa'); x.diz('sim'); await dorme(100); ok(a() && m.t(x.id).atividade === 'trabalhando', `respondido, segue trabalhando: ${m.t(x.id).atividade}`); await m.f.parar(x.id);
    }
    { // versão antiga, sem a lista: quem deu sinal e não terminou impede de juntar. Esc encerra os ajudantes
      const x = await espera(m, root); await escreve(x, 'tres.txt', dele); await fim(x, 'Pronto.'); await m.ate(x.id, parado, 'versão antiga'); await falha(m.f.juntar(x.id), /ajudante/, 'juntar com um ajudante vivo'); ok(m.f.emAndamento() === 1, 'fechar o app avisa');
      await avisa(x.e, { hook_event_name: 'SubagentStop', session_id: x.sid, ...dele }); const r = await m.f.juntar(x.id); ok(r.ok, 'com ele terminado, junta');
    }
    // Esc no meio de outra mensagem: quem está no fundo segue escrevendo, e quem está na frente cai junto com a vez
    const fala = path.join(m.DATA, 'fala.jsonl'), linha = (content) => `${JSON.stringify({ type: 'user', message: { content } })}\n`, esc = async () => { await dorme(1200); fs.appendFileSync(fala, linha([{ type: 'text', text: '[Request interrupted by user]' }])); };
    for (const [nome, antes, junta] of [
      ['no fundo, na lista do fim da vez', async (x) => { await fim(x, 'O ajudante continua.', corre); await avisa(x.e, { hook_event_name: 'UserPromptSubmit', session_id: x.sid, prompt: 'Mais uma coisa' }); await esc(); }, false],
      ['no fundo, chamado nesta vez', async (x) => { await avisa(x.e, { hook_event_name: 'PostToolUse', session_id: x.sid, cwd: x.cwd, tool_name: 'Agent', tool_input: {}, tool_use_id: 'g1', tool_response: { isAsync: true, status: 'async_launched', agentId: 'a1' } }); await esc(); }, false],
      ['no fundo, num fluxo de vários', async (x) => { await avisa(x.e, { hook_event_name: 'PostToolUse', session_id: x.sid, cwd: x.cwd, tool_name: 'Workflow', tool_input: {}, tool_use_id: 'w1', tool_response: { status: 'async_launched', taskId: 'w7j0', taskType: 'local_workflow' } }); await esc(); }, false],
      ['na frente', async (x) => { await escreve(x, 'quatro.txt', dele); await esc(); }, true],
      ['na frente, com um comando rodando', async (x) => { fs.writeFileSync(path.join(x.cwd, 'cinco.txt'), 'x\n'); const d = { session_id: x.sid, ...dele, ...cmd('npm test', x.cwd, 'c1') }; await avisa(x.e, { hook_event_name: 'PreToolUse', ...d }); await avisa(x.e, { hook_event_name: 'PostToolUseFailure', ...d, error: 'Interrupted', is_interrupt: true }); }, true],
    ]) {
      const x = await espera(m, root); fs.writeFileSync(fala, linha('oi')); await avisa(x.e, { hook_event_name: 'SessionStart', session_id: x.sid, transcript_path: fala }); await antes(x); await m.ate(x.id, parado, nome);
      if (junta) { const r = await m.f.juntar(x.id).then((y) => (y.ok ? 'juntou' : JSON.stringify(y)), (y) => y.message); ok(r === 'juntou', `ajudante ${nome}, depois do Esc: ${r}`); } else { await falha(m.f.juntar(x.id), /ajudante/, `ajudante ${nome}: juntar depois do Esc`); await m.f.parar(x.id); }
    }
    m.f.fechar();
  },
  /** A vez cortada aparece na conversa: Esc com um comando rodando, e o programa que avisa antes de fechar. */
  async cortada() {
    const root = projetoNovo(), m = motor(), meio = async (a) => { const t = await m.f.criar({ root, agente: a, pedido: `Com o ${a}\nler preco.txt\nesperar 60000` }); await m.ate(t.id, leu, a); return { id: t.id, e: m.ambientes.at(-1), cwd: m.f.pastaDe(t.id), sid: m.t(t.id).sessaoId }; }, fins = (id) => m.f.conversa(id).map((f) => f.fim).filter(Boolean).join();
    for (const a of ['claude', 'cursor']) {
      const x = await meio(a), b = a === 'cursor' ? { session_id: x.sid, conversation_id: x.sid, workspace_roots: [x.cwd] } : {}, d = { ...b, ...cmd('npm test', x.cwd, 'c1'), ...(a === 'cursor' ? { tool_name: 'Shell', failure_type: 'aborted' } : {}) }, ev = (n) => (a === 'cursor' ? n[0].toLowerCase() + n.slice(1) : n);
      await avisa(x.e, { hook_event_name: ev('PreToolUse'), ...d }); await avisa(x.e, { hook_event_name: ev('PostToolUseFailure'), ...d, error: 'Interrupted', error_message: 'aborted', is_interrupt: true }); if (a === 'cursor') await avisa(x.e, { hook_event_name: 'stop', ...b, status: 'aborted' }); await dorme(300);
      ok(fins(x.id) === 'interrompeu', `${a}: Esc com comando rodando: ${JSON.stringify(conta(m.f.conversa(x.id)))}`); await m.f.parar(x.id);
    }
    for (const a of ['claude', 'cursor', 'copilot']) {
      const x = await meio(a), p = m.terminais[x.id], sai = p.kill.bind(p); p.kill = () => { void avisa(x.e, a === 'cursor' ? { hook_event_name: 'sessionEnd', session_id: x.sid, conversation_id: x.sid, workspace_roots: [x.cwd], reason: 'user_close' } : { hook_event_name: 'SessionEnd', session_id: x.sid, cwd: x.cwd, reason: 'other' }).then(() => sai()); };
      await m.f.parar(x.id); await dorme(150); ok(fins(x.id) === 'caiu', `${a}: parado no meio: ${JSON.stringify(conta(m.f.conversa(x.id)))}`);
    }
    m.f.fechar();
  },
  /** O computador desliga no meio: a vez cortada entra uma vez só, e a conversa antiga ganha o começo dela. */
  async desligou() {
    const root = projetoNovo(), m = motor(), t = await m.f.criar({ root, agente: 'claude', pedido: 'Arrume o preço da loja\nler preco.txt\nesperar 60000' }); await m.ate(t.id, leu, 'leu'); await dorme(700);
    const D = `${m.DATA} desligou`; fs.cpSync(m.DATA, D, { recursive: true }); m.f.fechar(); await dorme(300); // o que fica no disco naquele instante
    for (let i = 1; i <= 3; i++) { const n = motor({}, D), l = conta(n.f.conversa(t.id)); ok(l.filter((x) => /caiu/.test(x)).length === 1 && n.t(t.id).falas === l.length, `abertura ${i}: ${JSON.stringify(l)}`); await dorme(500); n.f.fechar(); await dorme(200); }
    fs.rmSync(path.join(m.DATA, 'frota-conversas'), { recursive: true }); fs.cpSync(path.join(D, 'frota.json'), path.join(D, 'frota.copia')); const E = `${m.DATA} antiga`; fs.cpSync(D, E, { recursive: true }); fs.rmSync(path.join(E, 'frota-conversas'), { recursive: true });
    const j = JSON.parse(fs.readFileSync(path.join(E, 'frota.json'), 'utf8')); fs.writeFileSync(path.join(E, 'frota.json'), JSON.stringify(j.map((x) => ({ ...x, atividade: 'trabalhando', viva: true, falas: 0 })))); const n = motor({}, E), l = conta(n.f.conversa(t.id)); ok(/^voce: Arrume/.test(l[0]) && l.length === 2, `tarefa de antes da conversa existir: ${JSON.stringify(l)}`); n.f.fechar();
  },
  /** Os passos da conversa são os desta vez, e um comando que ninguém permitiu não aparece como feito. */
  async passos() {
    const { dizPasso } = await TELA('frotaDentro.ts'), { vezAberta, naVez } = await TELA('frotaConversa.ts'), extra = {}, root = projetoNovo(), m = motor(extra), diz = (l) => l.map((p) => `${dizPasso(p)} ${p.alvo}`);
    { // o agente cai antes de começar: ele não fez nada nesta vez, e a tela não mostra os passos da vez passada
      const t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt\nescrever preco.txt um|2' }); await m.ate(t.id, parado, 'um'); await m.f.parar(t.id); extra.NAO_COMECA = '1'; await m.f.mandar(t.id, 'Dois'); const x = m.t(t.id); ok(!naVez(x) || !vezAberta(x.passos).length, `abrindo, a tela mostra: ${JSON.stringify(vezAberta(x.passos))}`);
      await m.ate(t.id, (y) => !y.viva, 'caiu'); await dorme(100); ok(m.f.conversa(t.id).at(-1).fim === 'caiu' && !m.f.conversa(t.id).at(-1).passos.length, `caiu sem fazer nada: ${JSON.stringify(m.f.conversa(t.id).at(-1))}`); delete extra.NAO_COMECA;
    }
    { // pediu e foi parado
      const t = await m.f.criar({ root, agente: 'claude', pedido: 'Limpe\ncomando rm -rf dados' }); await m.ate(t.id, (x) => x.permissao, 'pedido'); await m.f.parar(t.id); await dorme(100); const l = diz(m.f.conversa(t.id).at(-1).passos); ok(l.length === 1 && /^Pediu permissão/.test(l[0]), `parado com o pedido aberto: ${JSON.stringify(l)}`);
    }
    { // permitido no quadro: enquanto roda, a tela não diz mais que ele pede
      const x = await espera(m, root); await avisa(x.e, { hook_event_name: 'PreToolUse', ...cmd('npm install', x.cwd, 'a1') }); pede(x, cmd('npm install', x.cwd)); await m.ate(x.id, (t) => t.permissao, 'pedido'); x.diz('sim'); await dorme(100); const p = vezAberta(m.t(x.id).passos).at(-1); ok(dizPasso(p, true) === 'Rodando', `rodando depois do sim: ${dizPasso(p, true)}`); await m.f.parar(x.id);
    }
    { // dois pedidos na fila: "Você negou" fica no que foi negado
      const x = await espera(m, root); for (const [c, n] of [['rm -rf dados', 'c1'], ['npm install', 'c2']]) await avisa(x.e, { hook_event_name: 'PreToolUse', ...cmd(c, x.cwd, n) }); const vez = async (c, r) => { pede(x, cmd(c, x.cwd)); await m.ate(x.id, (t) => t.permissao, c); x.diz(r); await dorme(60); }; await vez('npm install', 'sim'); await vez('rm -rf dados', 'nao');
      await avisa(x.e, { hook_event_name: 'PostToolUse', ...cmd('npm install', x.cwd, 'c2') }); await avisa(x.e, { hook_event_name: 'Stop', last_assistant_message: 'Fim.' }); await dorme(100); const l = diz(m.f.conversa(x.id).at(-1).passos); ok(l.includes('Você negou rm -rf dados') && l.includes('Rodou npm install'), `quem foi negado: ${JSON.stringify(l)}`);
    }
    m.f.fechar();
  },
  /** O agente continua sozinho depois do fim da vez, ou a resposta é gravada um instante depois. */
  async tarde() {
    const root = projetoNovo(), m = motor();
    { const t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, parado, 'um'); const e = m.ambientes.at(-1), d = { tool_name: 'Read', tool_input: { file_path: path.join(m.f.pastaDe(t.id), 'package.json') }, tool_use_id: 'r9' };
      await avisa(e, { hook_event_name: 'Stop', last_assistant_message: 'O comando do fundo terminou: 3 testes falharam.' }); await avisa(e, { hook_event_name: 'PreToolUse', ...d }); await avisa(e, { hook_event_name: 'PostToolUse', ...d }); await avisa(e, { hook_event_name: 'Stop', last_assistant_message: 'Olhei o package.json.' }); await dorme(150);
      const l = m.f.conversa(t.id); ok(l.some((f) => /3 testes/.test(f.texto)), `a resposta que veio sozinha está na conversa: ${JSON.stringify(conta(l))}`); ok(l.at(-1).passos.length === 1, `só o passo desta vez: ${JSON.stringify(l.at(-1).passos)}`); }
    { // Copilot: a próxima mensagem já estava na fila do terminal quando a vez acabou
      const t = await m.f.criar({ root, agente: 'copilot', pedido: 'Um\nler preco.txt\nesperar 9000' }); await m.ate(t.id, leu, 'leu'); const e = m.ambientes.at(-1), sid = m.t(t.id).sessaoId, f = path.join(e.COPILOT_HOME || path.join(e.HOME, '.copilot'), 'session-state', sid, 'events.jsonl'), grava = (o) => fs.appendFileSync(f, `${JSON.stringify(o)}\n`);
      await avisa(e, { hook_event_name: 'Stop', session_id: sid, stop_reason: 'end_turn' }); grava({ type: 'assistant.message', data: { content: 'A resposta da primeira vez.', toolRequests: [] } }); await avisa(e, { hook_event_name: 'UserPromptSubmit', session_id: sid, prompt: 'Dois' }); grava({ type: 'user.message', data: { content: 'Dois' } }); await dorme(900);
      const l = conta(m.f.conversa(t.id)); ok(l.some((x) => /terminou.*A resposta da primeira vez/.test(x)), `a primeira resposta está na conversa: ${JSON.stringify(l)}`); }
    m.f.fechar();
  },
  /** Um recado que o agente fechou sem ler vai junto com o próximo, em qualquer agente. */
  async naolido() {
    const root = projetoNovo(), m = motor(), ultimo = (n) => n.linhas().filter((x) => x.args).at(-1).args.at(-1);
    for (const a of ['claude', 'codex', 'cursor', 'antigravity', 'copilot']) {
      const t = await m.f.criar({ root, agente: a, pedido: 'Um\nler preco.txt' }); await m.ate(t.id, pronto(1), a); await m.f.parar(t.id); await m.f.mandar(t.id, 'Troque a cor do botão'); await m.f.parar(t.id); await m.f.continuar(t.id); await m.ate(t.id, (x) => x.viva && pronto(2)(x), `${a} continuou`); ok(/recado-1\.md.*recado-2\.md/.test(ultimo(m)), `${a}: ele recebeu "${ultimo(m)}"`);
      await m.f.parar(t.id); await m.f.mandar(t.id, 'Três\nler package.json'); await m.ate(t.id, (x) => x.viva && pronto(3)(x), `${a} três`); ok(!/recado-[12]\.md/.test(ultimo(m)), `${a}: o que ele já leu não vai de novo: "${ultimo(m)}"`); await m.f.parar(t.id);
    }
    { // fechar demora (Windows antigo), e nesse instante o programa ainda diz que recebeu o recado: sem prova de que leu, ele vai de novo (0.45)
      const t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, pronto(1), 'um'); await m.f.parar(t.id); await m.f.mandar(t.id, 'Troque a fonte'); const term = m.terminais[t.id], mata = term.kill; term.kill = () => { setTimeout(() => mata.call(term), 2500); }; await m.f.parar(t.id); ok(!m.t(t.id).viva, 'parou'); await m.f.continuar(t.id); await m.ate(t.id, (x) => x.viva && pronto(3)(x), 'continuou').catch(() => 0); ok(/recado-1\.md.*recado-2\.md/.test(ultimo(m)), `parou devagar: ele recebeu "${ultimo(m)}"`); await m.f.parar(t.id); }
    const t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, pronto(1), 'um'); await m.f.parar(t.id); await m.f.mandar(t.id, 'Troque a cor'); m.f.fechar(); await dorme(600); const n = motor({}, m.DATA); await n.f.continuar(t.id); await n.ate(t.id, pronto(2), 'reabriu'); ok(/recado-1\.md.*recado-2\.md/.test(ultimo(n)), `com o app fechado no meio: "${ultimo(n)}"`); n.f.fechar();
  },
  /** O recado do quadro entra na conversa uma vez, e a frase interna do trama nunca aparece. */
  async recados() {
    const root = projetoNovo();
    for (const tecla of ['\r', 'obrigado\r', null]) { // um pedido chega entre a frase digitada e o Enter; a frase fica na linha do programa
      const m = motor(), t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, pronto(1), 'um'); const e = m.ambientes.at(-1), cwd = m.f.pastaDe(t.id), manda = () => m.f.mandar(t.id, 'Troque a cor\nler package.json').then(() => 'ok', (x) => x.message);
      const r = manda(); await dorme(120); const p = avisa(e, { hook_event_name: 'PermissionRequest', ...cmd('npm install', cwd) }); ok(/fez um pedido bem agora/.test(await r), 'o pedido segura o Enter'); m.f.responder(t.id, m.t(t.id).permissao.id, 'sim'); await p; await avisa(e, { hook_event_name: 'Stop', last_assistant_message: 'Instalei.' }); await dorme(100);
      if (tecla) m.terminais[t.id].write(tecla); else await manda(); await dorme(900); const l = conta(m.f.conversa(t.id)); ok(l.filter((x) => /^voce: Troque a cor/.test(x)).length === 1 && !l.some((x) => INTERNA.test(x)), `${JSON.stringify(tecla)}: ${JSON.stringify(l)}`); m.f.fechar();
    }
    { // a pessoa tinha começado a digitar no terminal
      const m = motor(); await Promise.all(['claude', 'codex', 'cursor', 'antigravity', 'copilot'].map(async (a) => { const t = await m.f.criar({ root, agente: a, pedido: 'Um\nler preco.txt' }); await m.ate(t.id, pronto(1), a); await dorme(250); m.terminais[t.id].write('depois veja o rodapé '); await dorme(80); await m.f.mandar(t.id, 'Dois\nler package.json').catch(() => 0); await m.ate(t.id, pronto(2), `${a} 2`).catch(() => 0); await dorme(300); const l = conta(m.f.conversa(t.id)); ok(l.filter((x) => /^voce: Dois/.test(x)).length === 1 && !l.some((x) => INTERNA.test(x)), `${a}: ${JSON.stringify(l)}`); })); m.f.fechar();
    }
    { // o agente fecha depois que a frase foi digitada: o erro vem na hora, e não 14 s depois
      const m = motor({ SURDO: '1' }), t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, parado, 'um'); const em = Date.now(), r = m.f.mandar(t.id, 'Dois').then(() => 'ok', (x) => x.message); await dorme(900); m.terminais[t.id].kill(); ok(/fechou agora/.test(await r) && Date.now() - em < 5000, `fechou no meio: ${await r} em ${Date.now() - em} ms`); m.f.fechar();
    }
  },
  /** O programa demora para confirmar: o primeiro recado também entra na conversa, na ordem. */
  async demora() {
    const root = projetoNovo(), m = motor({ SURDO: '1' }), t = await m.f.criar({ root, agente: 'claude', pedido: 'Um\nler preco.txt' }); await m.ate(t.id, parado, 'um'); const e = m.ambientes.at(-1), f = (n) => `Tem um recado novo no arquivo .trama/recado-${n}.md. Leia e faça o que ele pede.`;
    await falha(m.f.mandar(t.id, 'Troque a cor'), /não confirmou/, 'primeiro recado'); const r = m.f.mandar(t.id, 'Aumente o título'); void r.catch(() => {}); await dorme(500);
    for (const [n, x] of [[1, 'Cor trocada.'], [2, 'Título maior.']]) { await avisa(e, { hook_event_name: 'UserPromptSubmit', prompt: f(n) }); await avisa(e, { hook_event_name: 'Stop', last_assistant_message: x }); } await r.catch(() => {}); await dorme(200);
    const l = conta(m.f.conversa(t.id)).slice(2); ok(/Troque a cor/.test(l[0]) && /Cor trocada/.test(l[1]) && /Aumente/.test(l[2]) && /Título maior/.test(l[3]), `na ordem: ${JSON.stringify(l)}`); m.f.fechar();
  },
  /** Duas ações no mesmo instante: continuar três tarefas depois de reabrir, e parar enquanto ele abre. */
  async junto() {
    const root = projetoNovo(), m = motor(), ids = []; for (const a of ['claude', 'copilot', 'cursor']) { const t = await m.f.criar({ root, agente: a, pedido: `Com o ${a}\nler preco.txt` }); await m.ate(t.id, pronto(1), a); ids.push(t.id); } await dorme(600); m.f.fechar(); await dorme(400);
    const n = motor({}, m.DATA); await Promise.all(ids.map((id) => n.f.mandar(id, 'Mais\nler package.json'))); for (const id of ids) await n.ate(id, pronto(2), `${n.t(id).agente} continua`); ok(new Set(n.ambientes.map((e) => e.TRAMA_FROTA_URL)).size === 1, 'um endereço só para os três');
    await n.f.parar(ids[2]); const r = n.f.mandar(ids[2], 'Dois\nesperar 60000'); void r.catch(() => {}); await dorme(0); await n.f.parar(ids[2]); await r.catch(() => {}); await dorme(600); ok(!n.t(ids[2]).viva, `parar enquanto abre: ${n.t(ids[2]).atividade}`); n.f.fechar();
  },
});
