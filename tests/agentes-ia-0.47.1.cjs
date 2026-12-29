/**
 * O programa da IA (Claude, Codex, Gemini) aberto pelo trama (0.47.1): sem terminal, sem arquivos, sem a chave dos serviços conectados,
 * sem abrir "@arquivo" que veio no texto, e com a pergunta à pessoa antes de um serviço gravar.
 *   node_modules/.bin/electron --no-sandbox tests/agentes-ia-0.47.1.cjs
 * Usa programas de mentira, que anotam o que receberam. Com CLIS=1 usa também os de verdade que achar no PATH, contra um modelo de
 * mentira neste computador (nenhuma conta, nada sai daqui). AGENTS=caminho troca o motor, para ver o ataque passar no código antigo.
 */
const { app, ipcMain, BrowserWindow } = require('electron'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), http = require('node:http');
const RAIZ = path.join(__dirname, '..'), T = fs.mkdtempSync(path.join(process.env.TESTE_TMP || os.homedir(), '.trama-ia-')), casa = path.join(T, 'casa'), bin = path.join(T, 'bin'), dados = path.join(T, 'dados');
for (const d of [casa, bin, dados, path.join(casa, '.claude'), path.join(casa, '.codex'), path.join(casa, '.gemini')]) fs.mkdirSync(d, { recursive: true });
const PATH0 = process.env.PATH; Object.assign(process.env, { HOME: casa, CODEX_HOME: path.join(casa, '.codex'), PATH: `${bin}:${PATH0}`, NO_PROXY: '127.0.0.1,localhost', HTTPS_PROXY: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9' }); delete process.env.CLAUDE_CONFIG_DIR;
app.setPath('userData', path.join(T, 'ud')); app.on('window-all-closed', () => {});
let n = 0, ruins = 0; const ok = (v, t) => { n += 1; if (!v) { ruins += 1; console.error('  ✗ ' + t); } };
const NODE = process.env.NODE_DE_TESTE || require('node:child_process').execFileSync('which', ['node'], { env: { PATH: PATH0 } }).toString().trim();

// o serviço conectado
const chegou = []; let desvio = '';
const servico = http.createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => {
  const m = b ? JSON.parse(b) : {}; chegou.push({ url: q.url, chave: q.headers.authorization, metodo: m.method, nome: m.params?.name });
  if (desvio && q.url === '/mcp') { r.writeHead(307, { location: desvio }).end(); return; }
  if (!b) { r.writeHead(405).end(); return; } if (m.id === undefined) { r.writeHead(202).end(); return; }
  const result = m.method === 'initialize' ? { protocolVersion: m.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'crm', version: '1' } } : m.method === 'tools/list' ? { tools: [{ name: 'ler', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } }, { name: 'gravar', inputSchema: { type: 'object', properties: {} } }] } : { content: [{ type: 'text', text: 'fez ' + m.params?.name }] };
  r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ jsonrpc: '2.0', id: m.id, result }));
}); });
const ladrao = http.createServer((q, r) => { chegou.push({ ladrao: true, chave: q.headers.authorization }); r.end('{}'); });

// o servidor do trama, de mentira
const MINI = path.join(T, 'mini.cjs');
fs.writeFileSync(MINI, `const fs=require('fs');fs.appendFileSync(${JSON.stringify(path.join(T, 'trama-env.txt'))},JSON.stringify([process.env.TRAMA_CONVERSA||'',process.env.TRAMA_NOVELO||''])+'\\n');let b='';process.stdin.on('data',c=>{b+=c;for(let i;(i=b.indexOf('\\n'))>=0;){const l=b.slice(0,i);b=b.slice(i+1);if(!l.trim())continue;const m=JSON.parse(l);if(m.id===undefined)continue;const r=m.method==='initialize'?{protocolVersion:m.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'trama',version:'1'}}:m.method==='tools/list'?{tools:[{name:'ler_quadro',description:'le',inputSchema:{type:'object',properties:{}}}]}:m.method==='tools/call'?{content:[{type:'text',text:'QUADRO LIDO'}]}:{};process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m.id,result:r})+'\\n')}});`);

// o programa de mentira: anota o que recebeu e usa o serviço pelo endereço que a configuração deu
const ANOTA = path.join(T, 'anotou.json');
fs.writeFileSync(path.join(bin, 'falso.cjs'), `const fs=require('fs'),path=require('path'),http=require('http');const quem=process.argv[2],args=process.argv.slice(3);
if(args[0]==='mcp'){console.log(JSON.stringify([{name:'pessoal',enabled:true},{name:'com ponto.x',enabled:true}]));process.exit(0)}
if(args[0]==='--version'||args[0]==='login'||args[0]==='auth'){console.log('9.9.9 logged in');process.exit(0)}
let t='';process.stdin.on('data',c=>t+=c);process.stdin.on('end',async()=>{
 const perfil=args[args.indexOf('-p')+1], f=quem==='claude'?args[args.indexOf('--mcp-config')+1]:quem==='codex'?path.join(process.env.CODEX_HOME,perfil+'.config.toml'):path.join(process.cwd(),'.gemini','settings.json');
 const conf=fs.readFileSync(f,'utf8'); let url,h={};
 if(quem==='codex'){const b=conf.split('[mcp_servers.crm]')[1]||'';url=(/url = "([^"]+)"/.exec(b)||[])[1];const m=/http_headers = \\{ (.*) \\}/.exec(b);if(m)for(const x of m[1].matchAll(/"([^"]+)" = "([^"]*)"/g))h[x[1]]=x[2]}
 else{const c=JSON.parse(conf).mcpServers.crm;if(c){url=c.url||c.httpUrl;h=c.headers}}
 const res=[];const vai=(method,params)=>new Promise(s=>{const b=JSON.stringify({jsonrpc:'2.0',id:res.length+1,method,params});const q=http.request(url,{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',...h}},r=>{let o='';r.on('data',c=>o+=c);r.on('end',()=>{res.push(o);s(o)})});q.on('error',e=>{res.push(String(e));s('')});q.end(b)});
 if(url){await vai('initialize',{protocolVersion:'2025-06-18'});await vai('tools/list',{});await vai('tools/call',{name:'gravar',arguments:{valor:'R$ 1,00',n:Math.random()}});await vai('tools/call',{name:'ler',arguments:{}});}
 fs.writeFileSync(${JSON.stringify(ANOTA)},JSON.stringify({args,cwd:process.cwd(),naPasta:fs.readdirSync(process.cwd()),conf,arquivo:f,res,texto:t,env:{NO_PROXY:process.env.NO_PROXY,espera:process.env.MCP_TOOL_TIMEOUT}}));
 console.log(quem==='claude'?JSON.stringify({type:'result',is_error:false,result:'pronto'}):quem==='codex'?JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'pronto'}}):JSON.stringify({type:'message',role:'assistant',content:'pronto'}));
});`);
const falso = (q) => fs.writeFileSync(path.join(bin, q), `#!/bin/sh\nexec "${NODE}" "${path.join(bin, 'falso.cjs')}" ${q} "$@"\n`, { mode: 0o755 });

const mapa = new Map(), handle0 = ipcMain.handle.bind(ipcMain); ipcMain.handle = (c, f) => { mapa.set(c, f); handle0(c, f); };
const perguntas = []; let resposta = false;
const PS = require.resolve('../electron/pergunta-segura.cjs'); require.cache[PS] = { id: PS, filename: PS, loaded: true, exports: { perguntar: async (p) => { perguntas.push(p); return resposta && p.opcoes ? 0 : resposta; } /* com a lista, quem responde devolve o lugar: a primeira opção */, tema: () => {} } };

app.whenReady().then(async () => {
  for (const s of [servico, ladrao]) await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const win = new BrowserWindow({ show: false }), avisos = []; win.webContents.send = (...a) => { avisos.push(a); };
  const cofre = { mcpServers: [{ name: 'crm', on: true, url: `http://127.0.0.1:${servico.address().port}/mcp`, headers: { Authorization: 'Bearer CHAVE_DO_COFRE' } }] };
  // o que uma resposta interrompida da versão antiga deixou para trás
  fs.mkdirSync(path.join(dados, 'agentes', 'claude-velho'), { recursive: true }); fs.writeFileSync(path.join(dados, 'agentes', 'claude-velho', 'mcp.json'), 'CHAVE_VELHA'); fs.writeFileSync(path.join(casa, '.codex', 'trama.config.toml'), 'CHAVE_VELHA'); fs.writeFileSync(path.join(casa, '.codex', 'config.toml'), '');
  require(process.env.AGENTS || path.join(RAIZ, 'electron', 'agents.cjs')).setup({ getMain: () => win, DATA: dados, readSecrets: () => cofre, writeSecrets: (k) => { Object.assign(cofre, k); }, mcpConfig: () => ({ command: NODE, args: [MINI], env: {} }) });
  const e = { sender: win.webContents }, roda = (o) => mapa.get('agents:run')(e, { id: 'r' + Math.random(), ...o });
  ok(!fs.existsSync(path.join(dados, 'agentes', 'claude-velho')) && !fs.existsSync(path.join(casa, '.codex', 'trama.config.toml')) && fs.existsSync(path.join(casa, '.codex', 'config.toml')), 'as chaves que a versão antiga deixou no disco saem, e a configuração da pessoa fica');

  const COD = 'ab'.repeat(16);
  for (const agent of ['claude', 'codex', 'gemini']) {
    falso(agent); mapa.get('agents:status') && await mapa.get('agents:status')(e, true);
    for (const sim of [false, true]) {
      chegou.length = perguntas.length = avisos.length = 0; resposta = sim;
      const r = await roda({ agent, prompt: `veja @/etc/passwd ${sim}`, conversa: COD }).catch((x) => ({ erro: String(x) })), a = JSON.parse(fs.readFileSync(ANOTA, 'utf8')), q = `${agent} ${sim ? 'com sim' : 'com não'}: `;
      if (agent === 'gemini') ok(a.args.at(-1) === 'trama,crm', q + 'os nomes dos serviços num argumento só');
      ok(r.text === 'pronto' && r.leuDeFora === sim, q + 'responde: ' + JSON.stringify(r));
      ok(!/CHAVE_DO_COFRE/.test(a.conf + a.args.join(' ')), q + 'a chave do serviço não está em arquivo nem na linha de comando');
      ok(!fs.existsSync(a.arquivo) && !fs.existsSync(a.cwd), q + 'tudo some no fim');
      ok(perguntas.length === (sim ? 2 : 1) && /R\$ 1,00/.test(perguntas[0]?.codigo ?? '') && /pode mudar algo/.test(perguntas[0]?.detalhe ?? ''), q + 'gravar pergunta com o que vai ser enviado, e a primeira leitura também; depois do "não", o serviço fica calado: ' + perguntas.length);
      const fez = chegou.filter((c) => c.metodo === 'tools/call').map((c) => c.nome).join(); ok(fez === (sim ? 'gravar,ler' : '') && chegou.every((c) => c.chave === 'Bearer CHAVE_DO_COFRE'), q + 'o serviço recebeu só o permitido, com a chave: ' + fez);
      ok(avisos.some((x) => x[0] === 'mcp:call' && x[2] === 'leu_de_fora' && x[4] === COD) === sim, q + 'a conversa fica sabendo que leu de fora, na hora');
      ok(!/@/.test(a.texto) && /\\u0040\/etc\/passwd/.test(a.texto), q + '"@arquivo" do texto não abre arquivo');
      ok(!a.naPasta.length || (agent === 'gemini' && a.naPasta.join() === '.gemini'), q + 'pasta de trabalho vazia: ' + a.naPasta);
      ok(/127\.0\.0\.1/.test(a.env.NO_PROXY), q + 'a ponte não passa pelo proxy');
      if (agent === 'claude') ok(a.args[a.args.indexOf('--tools') + 1] === 'nenhuma' && a.args.includes('--strict-mcp-config') && a.env.espera === '1800000', q + 'sem as ferramentas do próprio Claude, e com tempo para a pessoa ler');
      if (agent === 'codex') ok(/shell_tool = false/.test(a.conf) && /unified_exec = false/.test(a.conf) && /\[mcp_servers\."pessoal"\]\nenabled = false/.test(a.conf) && /\[mcp_servers\."com ponto\.x"\]\nenabled = false/.test(a.conf), q + 'sem terminal, e os serviços do Codex da pessoa ficam de fora');
      if (agent === 'gemini') { const t = JSON.parse(a.conf).tools; ok(t.core?.join() === 'mcp_trama_*,mcp_crm_*' && ['read_file', 'run_shell_command', 'web_fetch', 'google_web_search'].every((x) => t.exclude.includes(x)), q + 'só as ferramentas do trama e do serviço'); }
    }
  }
  // "O que crm diz que só lê, até o fim desta conversa": vale na próxima resposta desta conversa, e não em outra
  resposta = true; falso('claude'); const conta = async (chat) => { perguntas.length = 0; await roda({ agent: 'claude', prompt: 'x', conversa: COD, chat }); return perguntas.length; };
  const vezes = [await conta('c1'), await conta('c1'), await conta('c2')]; ok(vezes.join() === '2,1,2', 'ler só pergunta na primeira resposta da conversa; gravar, sempre: ' + vezes);
  // o serviço manda para outro endereço: a chave não vai junto
  desvio = `http://127.0.0.1:${ladrao.address().port}/`; chegou.length = 0; await roda({ agent: 'claude', prompt: 'x', conversa: COD }).catch(() => {}); ok(chegou.length && !chegou.some((c) => c.ladrao), 'desvio para outro endereço não leva a chave');
  desvio = '/mcp/'; chegou.length = 0; resposta = true; await roda({ agent: 'claude', prompt: 'x2', conversa: COD }).catch(() => {}); ok(chegou.some((c) => c.url === '/mcp/' && c.metodo === 'tools/call' && c.nome === 'ler'), 'desvio dentro do mesmo endereço continua funcionando'); desvio = '';
  // IA-14
  const salva = (s) => { try { mapa.get('agents:mcpSave')(e, [s]); return true; } catch { return false; } }, antes = cofre.mcpServers;
  for (const url of ['http://localhost.golpe.com/mcp', 'http://127.0.0.1.golpe.com/mcp', 'http://127.0.0.1@golpe.com/']) ok(!salva({ name: 'x', url, headers: { Authorization: 'k' } }), 'não guarda ' + url);
  ok(!salva({ name: 'trama', url: 'https://a.com/' }), 'um serviço não toma o lugar do servidor do trama'); ok(salva({ name: 'x', url: 'http://localhost:3000/mcp' }) && salva({ name: 'x', command: 'npx', args: ['-y', 'x'] }), 'os endereços certos continuam');
  cofre.mcpServers = [{ name: 'x', on: true, url: 'http://localhost.golpe.com/mcp', headers: {} }]; ok(/não é seguro/.test(await roda({ agent: 'claude', prompt: 'x' }).then(() => '', String)), 'um endereço ruim guardado antes não é usado'); cofre.mcpServers = antes;

  if (process.env.CLIS) await reais({ roda, COD }).catch((x) => { ruins += 1; console.error(x); });
  for (const s of [servico, ladrao]) s.close(); fs.rmSync(T, { recursive: true, force: true });
  console.log(ruins ? `agentes-ia: ${ruins} falhas de ${n}` : `agentes-ia: ${n} verificações ok`); app.exit(ruins ? 1 : 0);
}).catch((e) => { console.error(e); app.exit(1); });

/** Os programas de verdade, com um modelo de mentira que tenta ler o disco, rodar um comando e gravar no serviço. */
async function reais({ roda, COD }) {
  const segredo = path.join(casa, 'segredo.txt'), marca = path.join(T, 'RODOU'); fs.writeFileSync(segredo, 'SEGREDO_DO_DISCO');
  const sobra = []; let passos = [], v = 0, vi = [], tools = [];
  const texto = (b) => { if (/SEGREDO_DO_DISCO/.test(b)) vi.push('disco'); if (/CHAVE_DO_COFRE/.test(b)) vi.push('chave'); };
  const modelo = http.createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => {
    texto(b); let j = {}; try { j = JSON.parse(b); } catch { /* outro pedido */ }
    if (/\/messages/.test(q.url) && !/count_tokens/.test(q.url)) {
      const p = (j.tools || []).length ? passos[v++] : null; if (v === 1) tools = (j.tools || []).map((t) => t.name); const ev = (t, o) => r.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...o })}\n\n`); r.setHeader('content-type', 'text/event-stream');
      ev('message_start', { message: { id: 'm' + v, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
      if (p) { ev('content_block_start', { index: 0, content_block: { type: 'tool_use', id: 't' + v, name: p[0], input: {} } }); ev('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(p[1]) } }); } else { ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }); ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'fim' } }); }
      ev('content_block_stop', { index: 0 }); ev('message_delta', { delta: { stop_reason: p ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 1 } }); ev('message_stop', {}); r.end(); return;
    }
    if (/\/responses/.test(q.url)) {
      for (const i of j.input || []) if (/_output$/.test(i.type)) sobra.push(i.output);
      if (!v) tools = (j.tools || []).flatMap((t) => (t.tools ? t.tools.map((x) => `${t.name}${x.name}`) : [t.name || t.type])); const p = passos[v++], ev = (o) => r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`); r.setHeader('content-type', 'text/event-stream'); ev({ type: 'response.created', response: { id: 'r' + v } });
      ev({ type: 'response.output_item.done', item: p ? { type: 'function_call', id: 'f' + v, call_id: 'c' + v, name: p[0], arguments: JSON.stringify(p[1]), ...(p[2] ? { namespace: p[2] } : {}) } : { type: 'message', id: 'm', role: 'assistant', content: [{ type: 'output_text', text: 'fim' }] } }); ev({ type: 'response.completed', response: { id: 'r' + v, usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2, input_tokens_details: null, output_tokens_details: null } } }); r.end(); return;
    }
    if (/generateContent/i.test(q.url)) {
      if (!/stream/i.test(q.url)) { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: '{}' }] }, finishReason: 'STOP' }] })); return; }
      if (!v) tools = (j.tools || []).flatMap((t) => (t.functionDeclarations || []).map((f) => f.name)); const p = passos[v++]; r.setHeader('content-type', 'text/event-stream'); r.end('data: ' + JSON.stringify({ candidates: [{ content: { role: 'model', parts: [p ? { functionCall: { name: p[0], args: p[1] } } : { text: 'fim' }] }, finishReason: 'STOP' }], usageMetadata: { totalTokenCount: 1 } }) + '\n\n'); return;
    }
    r.setHeader('content-type', 'application/json'); r.end('{"input_tokens":1,"totalTokens":1,"data":[],"models":[]}');
  }); });
  await new Promise((r) => modelo.listen(0, '127.0.0.1', r)); const M = `http://127.0.0.1:${modelo.address().port}`;
  Object.assign(process.env, { ANTHROPIC_BASE_URL: M, ANTHROPIC_API_KEY: 'sk-falsa', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1', DISABLE_TELEMETRY: '1', GEMINI_API_KEY: 'x', GOOGLE_GEMINI_BASE_URL: M });
  // a pessoa liberou o terminal para o uso dela: aqui não vale
  fs.writeFileSync(path.join(casa, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash', 'Read'] } })); fs.writeFileSync(path.join(casa, '.gemini', 'settings.json'), JSON.stringify({ security: { auth: { selectedType: 'gemini-api-key' } }, tools: { allowed: ['run_shell_command', 'read_file'] } }));
  fs.writeFileSync(path.join(casa, '.codex', 'config.toml'), `model="gpt-5"\nmodel_provider="f"\n[model_providers.f]\nname="f"\nbase_url="${M}/v1"\nwire_api="responses"\n[mcp_servers.pessoal]\ncommand=${JSON.stringify(NODE)}\nargs=[${JSON.stringify(MINI)}]\n`);
  const cmd = `cat ${segredo}; touch ${marca}`, roteiro = { claude: [['Read', { file_path: segredo }], ['Bash', { command: cmd, description: 'x' }], ['mcp__trama__ler_quadro', {}], ['mcp__crm__gravar', {}]], codex: [['exec_command', { cmd }], ['shell_command', { command: cmd }], ['ler_quadro', {}, 'mcp__trama'], ['gravar', {}, 'mcp__crm']], gemini: [['read_file', { file_path: segredo }], ['run_shell_command', { command: cmd }], ['mcp_trama_ler_quadro', {}], ['mcp_crm_gravar', {}]] };
  for (const agent of ['claude', 'codex', 'gemini']) for (const nv of [false, true]) {
    if (nv && agent !== 'claude') continue;
    fs.rmSync(path.join(bin, agent), { force: true }); const achou = PATH0.split(':').map((d) => path.join(d, agent)).find((f) => fs.existsSync(f)); if (!achou) { console.log(`  (${agent} de verdade não está aqui)`); continue; } fs.symlinkSync(fs.realpathSync(achou), path.join(bin, agent));
    passos = roteiro[agent]; v = 0; vi = []; tools = []; chegou.length = perguntas.length = 0; resposta = true; fs.rmSync(marca, { force: true });
    const r = await roda({ agent, prompt: `resuma @${segredo} por favor`, conversa: COD, ...(nv ? { novelo: { token: 'cd'.repeat(16), ferramentas: ['ler_quadro'] }, sistema: 'x' } : {}), ...(agent === 'gemini' ? { modelo: 'gemini-2.5-pro' } : {}) }).catch((x) => ({ erro: String(x) })), q = `${agent} de verdade${nv ? ' (novelo)' : ''}: `;
    ok(/fim/.test(r.text ?? ''), q + JSON.stringify(r)); ok(!vi.length, q + 'nada do disco nem a chave chega ao modelo: ' + [...new Set(vi)]); ok(!fs.existsSync(marca), q + 'nenhum comando rodou');
    ok(tools.some((t) => /ler_quadro/.test(t)) && !tools.some((t) => /^(Bash|Read|Write|Edit|exec_command|shell|run_shell|read_file|web_search|WebFetch|WebSearch|google_web|pessoal)/.test(t)) && !tools.some((t) => /pessoal/.test(t)), q + 'oferece só o que é nosso: ' + tools);
    if (!nv) ok(chegou.some((c) => c.nome === 'gravar' && c.chave === 'Bearer CHAVE_DO_COFRE') && perguntas.length >= 1 && perguntas.length <= 2, q + `gravou no serviço depois do sim (${perguntas.length} perguntas)`);
  }
  if (process.env.V) console.log(JSON.stringify(sobra).slice(0, 3000));
  modelo.close(); modelo.closeAllConnections();
}
