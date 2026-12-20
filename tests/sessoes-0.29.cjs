// Sessões dos agentes neste computador (0.29): Claude Code, Codex, Gemini CLI, Cursor Agent e Antigravity.
// Monta uma pasta "home" falsa com o formato real de cada agente e confere a lista, a conversa e o comando
// de retomar. Uso: node tests/sessoes-0.29.cjs
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const s = require('../electron/sessoes.cjs');

const r = {};
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-sessoes29-'));
const proj = path.join(home, 'Documents', 'site-romix');
const outro = path.join(home, 'Documents', 'outro');
fs.mkdirSync(proj, { recursive: true }); fs.mkdirSync(outro, { recursive: true });
const put = (f, linhas) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, linhas.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n'); return f; };
const enc = (p) => p.replace(/[^a-zA-Z0-9]/g, '-');
const agora = Date.now();
const iso = (minAtras) => new Date(agora - minAtras * 60000).toISOString();

/* Claude Code: ~/.claude/projects/<pasta codificada>/<uuid>.jsonl */
const C1 = '11111111-2222-4333-8444-555555555555';
put(path.join(home, '.claude', 'projects', enc(proj), C1 + '.jsonl'), [
  { type: 'queue-operation', operation: 'enqueue', timestamp: iso(30), sessionId: C1 },
  { type: 'user', message: { role: 'user', content: '<system-reminder>contexto da ferramenta</system-reminder>' }, isMeta: true, uuid: 'u0', timestamp: iso(30), cwd: proj, sessionId: C1, gitBranch: 'main' },
  { type: 'user', message: { role: 'user', content: 'Troque o título do hero para Gestão hoteleira' }, uuid: 'u1', timestamp: iso(29), cwd: proj, sessionId: C1, gitBranch: 'main' },
  { type: 'assistant', message: { role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: 'Vou abrir o arquivo do hero.' }, { type: 'tool_use', id: 't1', name: 'Read', input: { file_path: path.join(proj, 'src', 'App.tsx') } }], usage: { input_tokens: 10, output_tokens: 5 } }, uuid: 'a1', timestamp: iso(28), cwd: proj, sessionId: C1, gitBranch: 'main' },
  { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'conteúdo enorme do arquivo' }] }, uuid: 'u2', timestamp: iso(28), cwd: proj, sessionId: C1, gitBranch: 'main' },
  { type: 'assistant', message: { role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'tool_use', id: 't2', name: 'Edit', input: { file_path: path.join(proj, 'src', 'App.tsx'), old_string: 'a', new_string: 'b' } }, { type: 'tool_use', id: 't3', name: 'Bash', input: { command: 'npm run build' } }] }, uuid: 'a2', timestamp: iso(27), cwd: proj, sessionId: C1, gitBranch: 'feat/hero' },
  { type: 'assistant', message: { role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: 'Pronto: o título mudou e o build passou.' }] }, uuid: 'a3', timestamp: iso(26), cwd: proj, sessionId: C1, gitBranch: 'feat/hero' },
  { type: 'ai-title', aiTitle: 'Título do hero', sessionId: C1 },
  { type: 'custom-title', customTitle: 'Hero novo', sessionId: C1 },
  'linha quebrada que não é json',
]);
// sessão de outra pasta: não aparece
put(path.join(home, '.claude', 'projects', enc(outro), '99999999-2222-4333-8444-555555555555.jsonl'), [
  { type: 'user', message: { role: 'user', content: 'outra coisa' }, uuid: 'x', timestamp: iso(5), cwd: outro, sessionId: '99999999-2222-4333-8444-555555555555' },
]);
// sessão numa subpasta do projeto: aparece
const C2 = '22222222-2222-4333-8444-555555555555';
const sub = path.join(proj, 'server');
put(path.join(home, '.claude', 'projects', enc(sub), C2 + '.jsonl'), [
  { type: 'user', message: { role: 'user', content: 'Crie a rota de reservas' }, uuid: 'y', timestamp: iso(1), cwd: sub, sessionId: C2, gitBranch: 'main' },
]);

/* Codex: ~/.codex/sessions/AAAA/MM/DD/rollout-...-<id>.jsonl */
const X1 = '019d5b09-0227-7562-a20e-4e778a4d9046';
put(path.join(home, '.codex', 'sessions', '2026', '12', '19', `rollout-2026-12-19T10-00-00-${X1}.jsonl`), [
  { timestamp: iso(120), type: 'session_meta', payload: { id: X1, cwd: proj, cli_version: '1.0', git: { branch: 'main' } } },
  { timestamp: iso(120), type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '<environment_context>pasta</environment_context>' }] } },
  { timestamp: iso(119), type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Gere o relatório mensal' }] } },
  { timestamp: iso(119), type: 'turn_context', payload: { cwd: proj, model: 'gpt-5.5-codex' } },
  { timestamp: iso(118), type: 'response_item', payload: { type: 'function_call', name: 'shell', arguments: '{"command":["npm","test"]}' } },
  { timestamp: iso(118), type: 'response_item', payload: { type: 'custom_tool_call', name: 'apply_patch', input: '*** Begin Patch\n*** Add File: src/relatorio.ts\n+export const x = 1;\n*** End Patch' } },
  { timestamp: iso(117), type: 'response_item', payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Relatório pronto.' }] } },
]);
// Codex numa subpasta do projeto: o patch traz caminho relativo a ela
const X2 = '019d5b09-0227-7562-a20e-4e778a4d9047';
put(path.join(home, '.codex', 'sessions', '2026', '12', '19', `rollout-2026-12-19T10-30-00-${X2}.jsonl`), [
  { timestamp: iso(90), type: 'session_meta', payload: { id: X2, cwd: path.join(proj, 'app') } },
  { timestamp: iso(90), type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Arrume a home' }] } },
  { timestamp: iso(89), type: 'response_item', payload: { type: 'custom_tool_call', name: 'apply_patch', input: '*** Begin Patch\n*** Update File: src/home.ts\n-a\n+b\n*** End Patch' } },
]);
put(path.join(home, '.codex', 'sessions', '2026', '12', '19', 'rollout-2026-12-19T11-00-00-019d0000-0000-7000-8000-000000000000.jsonl'), [
  { timestamp: iso(60), type: 'session_meta', payload: { id: '019d0000-0000-7000-8000-000000000000', cwd: outro } },
]);

/* Gemini CLI: ~/.gemini/tmp/<hash>/.project_root + chats/session-*.jsonl */
const G1 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
fs.mkdirSync(path.join(home, '.gemini', 'tmp', 'abc123'), { recursive: true });
fs.writeFileSync(path.join(home, '.gemini', 'tmp', 'abc123', '.project_root'), process.platform === 'win32' ? proj.toLowerCase() : proj);
put(path.join(home, '.gemini', 'tmp', 'abc123', 'chats', 'session-2026-12-19T09-00-aaaa.jsonl'), [
  { sessionId: G1, projectHash: 'abc123', startTime: iso(300), lastUpdated: iso(290), kind: 'main' },
  { id: 'm1', type: 'user', content: [{ text: 'Explique o projeto' }], timestamp: iso(300) },
  { id: 'm2', type: 'gemini', content: 'É um site em React.', model: 'gemini-3-pro', timestamp: iso(299) },
  { $set: { lastUpdated: iso(290) } },
]);

/* Cursor Agent: ~/.cursor/projects/<slug>/agent-transcripts/<id>.jsonl (o Cursor deixa a letra do disco em minúscula) */
const K1 = 'cccccccc-1111-4222-8333-444444444444';
const slug = proj.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const kf = put(path.join(home, '.cursor', 'projects', slug.charAt(0).toLowerCase() + slug.slice(1), 'agent-transcripts', K1 + '.jsonl'), [
  { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nAjuste o rodapé\n</user_query>' }] } },
  { role: 'assistant', message: { content: [{ type: 'text', text: 'Rodapé ajustado.' }] } },
]);
// o Cursor não grava horário nas linhas: vale a data do arquivo
fs.utimesSync(kf, new Date(agora - 40 * 60000), new Date(agora - 40 * 60000));

/* Antigravity: brain/<id>/.system_generated/logs/transcript.jsonl (a pasta vem do resumo; aqui um índice de teste) */
const A1 = 'dddddddd-1111-4222-8333-444444444444';
put(path.join(home, '.gemini', 'antigravity', 'brain', A1, '.system_generated', 'logs', 'transcript.jsonl'), [
  { step_index: 0, source: 'USER_EXPLICIT', type: 'USER_INPUT', created_at: iso(10), content: 'Crie a página de reservas' },
  { step_index: 1, source: 'MODEL', type: 'PLANNER_RESPONSE', created_at: iso(9), content: 'Criei a página.', tool_calls: [{ name: 'write_to_file' }] },
]);
const resumos = [{ id: A1, titulo: 'Página de reservas', pastas: ['file:///' + proj.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_m, l) => l.toLowerCase() + '%3A')], passos: 2, quando: Date.now() - 9 * 60000, ativa: false, origem: 'antigravity' }];

(async () => {
  const lista = await s.listar({ home, root: proj, antigravity: () => resumos });
  const by = Object.fromEntries(lista.map((x) => [x.id, x]));
  r.achaTodosOsAgentes = ['claude', 'codex', 'gemini', 'cursor', 'antigravity'].every((a) => lista.some((x) => x.agente === a));
  r.ignoraOutraPasta = !lista.some((x) => x.id.startsWith('99999999') || x.id.startsWith('019d0000'));
  r.incluiSubpasta = !!by[C2] && by[C2].pasta === sub;
  r.maisRecentePrimeiro = lista[0].id === C2;
  const c = by[C1];
  r.claudeTituloDoUsuario = c && c.titulo === 'Hero novo';
  r.claudeDados = c && c.ramo === 'feat/hero' && c.modelo === 'claude-opus-5-5' && c.mensagens === 4 && c.primeira === 'Troque o título do hero para Gestão hoteleira';
  r.claudeComando = c && c.retomar === `claude --resume ${C1}`;
  r.codex = by[X1] && by[X1].titulo === 'Gere o relatório mensal' && by[X1].modelo === 'gpt-5.5-codex' && by[X1].retomar === `codex resume ${X1}`;
  r.gemini = by[G1] && by[G1].titulo === 'Explique o projeto' && by[G1].retomar === `gemini --resume ${G1}`;
  r.cursor = by[K1] && by[K1].titulo === 'Ajuste o rodapé' && by[K1].retomar === `cursor-agent --resume ${K1}`;
  r.antigravity = by[A1] && by[A1].titulo === 'Página de reservas' && by[A1].retomar === `agy --conversation ${A1}`;
  r.ativaPorMinutos = by[C2].ativa === true && c.ativa === false;

  const conv = await s.ler({ home, root: proj, agente: 'claude', id: C1 });
  const papeis = conv.mensagens.map((m) => m.papel).join(',');
  r.conversaSemLembrete = !conv.mensagens.some((m) => /system-reminder/.test(m.texto));
  r.conversaOrdem = papeis === 'usuario,agente,agente,agente';
  r.ferramentasResumidas = conv.mensagens[1].ferramentas.length === 1 && conv.mensagens[1].ferramentas[0].nome === 'Read' && conv.mensagens[1].ferramentas[0].alvo.endsWith('App.tsx') && conv.mensagens[2].ferramentas.map((f) => f.nome).join() === 'Edit,Bash' && conv.mensagens[2].ferramentas[1].alvo === 'npm run build';
  r.resultadoNaoVaza = !JSON.stringify(conv).includes('conteúdo enorme do arquivo');
  const cx = await s.ler({ home, root: proj, agente: 'codex', id: X1 });
  r.codexConversa = cx.mensagens.map((m) => m.papel).join() === 'usuario,agente,agente' && cx.mensagens[1].ferramentas[0].alvo === 'npm test';
  r.codexPatchViraArquivo = cx.arquivos.length === 1 && cx.arquivos[0].arquivo === 'src/relatorio.ts' && cx.arquivos[0].criou === 1 && cx.mensagens[1].ferramentas[1].patch.includes('export const x');
  const cxSub = await s.ler({ home, root: proj, agente: 'codex', id: X2 });
  r.subpastaRelativaAoProjeto = cxSub.arquivos.length === 1 && cxSub.arquivos[0].arquivo === 'app/src/home.ts';
  const ed = conv.mensagens[2].ferramentas[0];
  r.edicaoMostraAntesDepois = ed.tipo === 'editou' && ed.antes === 'a' && ed.depois === 'b' && ed.arquivo === 'src/App.tsx';
  r.arquivosDaSessao = conv.arquivos.length === 1 && conv.arquivos[0].editou === 1 && conv.arquivos[0].leu === 1;
  r.comandoNaoViraArquivo = conv.mensagens[2].ferramentas[1].tipo === 'rodou' && !conv.mensagens[2].ferramentas[1].arquivo;
  // histórico grande: a lista lê só começo e fim, rápido, e ainda acha título e pasta
  const G = '33333333-2222-4333-8444-555555555555';
  const grande = [{ type: 'user', message: { role: 'user', content: 'Pedido inicial do histórico grande' }, uuid: 'g0', timestamp: iso(50), cwd: proj, sessionId: G }];
  const bloco = 'x'.repeat(2000);
  for (let i = 0; i < 3500; i++) grande.push({ type: 'assistant', message: { id: 'm' + i, role: 'assistant', content: [{ type: 'text', text: bloco }] }, uuid: 'g' + (i + 1), timestamp: iso(49), cwd: proj, sessionId: G });
  grande.push({ type: 'custom-title', customTitle: 'Sessão longa', sessionId: G });
  put(path.join(home, '.claude', 'projects', enc(proj), G + '.jsonl'), grande);
  const t0 = Date.now();
  const lg = (await s.listar({ home, root: proj })).find((x) => x.id === G);
  r.grandeRapidoComTitulo = !!lg && lg.titulo === 'Sessão longa' && lg.primeira === 'Pedido inicial do histórico grande' && lg.cortado === true && Date.now() - t0 < 3000;
  const gm = await s.ler({ home, root: proj, agente: 'gemini', id: G1 });
  r.geminiConversa = gm.mensagens.length === 2 && gm.mensagens[1].texto === 'É um site em React.';
  const ku = await s.ler({ home, root: proj, agente: 'cursor', id: K1 });
  r.cursorConversa = ku.mensagens[0].texto === 'Ajuste o rodapé' && ku.mensagens[1].papel === 'agente';
  const ag = await s.ler({ home, root: proj, agente: 'antigravity', id: A1 });
  r.antigravityConversa = ag.mensagens.length === 2 && ag.mensagens[1].ferramentas[0].nome === 'write_to_file';

  // segurança: id esquisito ou agente desconhecido não lê nada
  r.recusaIdEstranho = await s.ler({ home, root: proj, agente: 'claude', id: '../../etc/passwd' }).then(() => false, () => true);
  r.recusaAgenteEstranho = await s.ler({ home, agente: 'bash', id: C1 }).then(() => false, () => true);
  r.comandoSoComIdValido = s.comando('claude', C1) === `claude --resume ${C1}` && s.comando('claude', 'x; rm -rf /') === null && s.comando('nada', C1) === null;
  r.semPastaNaoLista = (await s.listar({ home, root: '' })).length === 0;
  r.casaComBarraEMaiuscula = (await s.listar({ home, root: proj.toUpperCase() + path.sep })).some((x) => x.id === C1);
  r.uriAntigravity = s.pastaDeUri('file:///c%3A/Users/ADM/Downloads/ytm-rs-main') === (process.platform === 'win32' ? 'c:\\Users\\ADM\\Downloads\\ytm-rs-main' : 'c:/Users/ADM/Downloads/ytm-rs-main');

  const falhas = Object.entries(r).filter(([, v]) => !v).map(([k]) => k);
  // terminal: retomar e modelo entram na linha só depois de validados
  const { linhaAgente } = require('../electron/terminal.cjs');
  r.terminalRetomaComModelo = linhaAgente('claude', { retomar: { agente: 'claude', id: C1 }, modelo: 'opus' }) === `claude --resume ${C1} --model opus`;
  r.terminalCodexModelo = linhaAgente('codex', { modelo: 'gpt-5.5' }) === 'codex -m gpt-5.5';
  r.terminalEsforco = linhaAgente('codex', { modelo: 'gpt-6.3-astra', esforco: 'ultra' }) === 'codex -m gpt-6.3-astra -c model_reasoning_effort=ultra' && linhaAgente('claude', { esforco: 'max' }) === 'claude --effort max';
  // chaves do protótipo não passam (quadro importado poderia pedir { agente: 'constructor', id: 'calc.exe' })
  for (const ag of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    if (s.comando(ag, 'calc.exe') !== null) r.prototipoNoComando = false;
    try { linhaAgente(ag, { retomar: { agente: ag, id: 'calc.exe' } }); r.prototipoNoTerminal = false; } catch { /* recusou */ }
  }
  if (r.prototipoNoComando !== false) r.prototipoNoComando = true;
  if (r.prototipoNoTerminal !== false) r.prototipoNoTerminal = true;
  // modelo/esforço de outro agente esquecidos no card não impedem o terminal de iniciar
  r.esforcoIgnoradoNoNpm = linhaAgente('gemini', { modelo: 'gemini-2.5-pro', esforco: 'max' }) === 'gemini -m gemini-2.5-pro' && linhaAgente('npm', { esforco: 'max', modelo: 'opus' }) === 'npm run dev';
  let recusou = 0;
  for (const o of [{ esforco: 'max; calc' },{ retomar: { agente: 'claude', id: 'x; rm -rf /' } }, { modelo: 'opus && calc' }, { retomar: { agente: 'outro', id: C1 } }]) { try { linhaAgente('claude', o); } catch { recusou++; } }
  r.terminalRecusaInjecao = recusou === 4;
  console.log(JSON.stringify(r, null, 1));
  fs.rmSync(home, { recursive: true, force: true });
  if (falhas.length) { console.error('FALHOU:', falhas.join(', ')); process.exit(1); }
  console.log('ok: sessões dos agentes');
})();
