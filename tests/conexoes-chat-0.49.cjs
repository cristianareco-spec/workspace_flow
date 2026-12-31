/**
 * O chat usa uma conexão da IA (0.49), por dentro de electron/agents.cjs: Claude Code, Codex e Gemini recebem o endereço da porta e um passe
 * só daquela resposta. A chave fica no cofre, o "sim" vale na conversa inteira, o que volta conta como conteúdo de fora, e tudo some no fim.
 *   node tests/conexoes-chat-0.49.cjs      Programas de mentira; o fabricante mora neste computador.
 */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), Mod = require('node:module');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-cx-chat-')), casa = path.join(T, 'casa'), bin = path.join(T, 'bin'), dados = path.join(T, 'dados'); for (const d of [casa, bin, dados, path.join(casa, '.codex')]) fs.mkdirSync(d, { recursive: true });
Object.assign(process.env, { HOME: casa, CODEX_HOME: path.join(casa, '.codex'), PATH: `${bin}${path.delimiter}${process.env.PATH}`, HTTP_PROXY: 'http://127.0.0.1:9' });
const mapa = new Map(), antes = Mod._load; Mod._load = (q, ...r) => (q === 'electron' ? { app: { getPath: () => T, on() {} }, session: {}, shell: {}, BrowserWindow: class {}, ipcMain: { handle: (c, f) => mapa.set(c, f), on: (c, f) => mapa.set(c, f) } } : antes(q, ...r));
const { criarConexoes } = require('../electron/conexoes.cjs'), { servidorMcp } = require('./apoio/servidor-mcp.cjs'), erros = []; let n = 0; const ok = (c, m) => { n += 1; if (!c) erros.push(m); }, ANOTA = path.join(T, 'anotou.json');
fs.writeFileSync(path.join(bin, 'falso.cjs'), `const fs=require('fs'),path=require('path');const [quem,...args]=process.argv.slice(2);
if(args[0]==='mcp'){console.log('[]');process.exit(0)} if(['--version','login','auth'].includes(args[0])){console.log('9.9.9 logged in');process.exit(0)}
let t='';process.stdin.on('data',c=>t+=c);process.stdin.on('end',async()=>{
 const f=quem==='claude'?args[args.indexOf('--mcp-config')+1]:quem==='codex'?path.join(process.env.CODEX_HOME,args[args.indexOf('-p')+1]+'.config.toml'):path.join(process.cwd(),'.gemini','settings.json'),conf=fs.readFileSync(f,'utf8');let url,h={};
 if(quem==='codex'){const b=conf.split('[mcp_servers.trama-banco]')[1]||'';url=(/url = "([^"]+)"/.exec(b)||[])[1];const v=(/bearer_token_env_var = "([^"]+)"/.exec(b)||[])[1];h={authorization:'Bearer '+process.env[v]}}
 else{const c=JSON.parse(conf).mcpServers['trama-banco'];if(c){url=c.url||c.httpUrl;h=c.headers}}
 const res=[];const vai=async(method,params)=>{try{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json',accept:'application/json, text/event-stream',...h},body:JSON.stringify({jsonrpc:'2.0',id:res.length+1,method,params})});res.push(await r.text())}catch(e){res.push('ERRO '+e)}};
 if(url){await vai('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'x',version:'1'}});await vai('tools/list',{});await vai('tools/call',{name:'list_projects',arguments:{}});await vai('tools/call',{name:'create_project',arguments:{nome:'novo '+Math.random()}});}
 fs.writeFileSync(${JSON.stringify(ANOTA)},JSON.stringify({args,conf,res,texto:t,url,h,no:process.env.NO_PROXY}));
 console.log(quem==='claude'?JSON.stringify({type:'result',is_error:false,result:'pronto'}):quem==='codex'?JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'pronto'}}):JSON.stringify({type:'message',role:'assistant',content:'pronto'}));
});`);
for (const q of ['claude', 'codex', 'gemini']) fs.writeFileSync(path.join(bin, q), `#!/bin/sh\nexec "${process.execPath}" "${path.join(bin, 'falso.cjs')}" ${q} "$@"\n`, { mode: 0o755 });
(async () => {
  const s = await servidorMcp({ chave: 'sk-CHAVE_DO_COFRE' }), perguntas = [], avisos = []; let cofre = {}, sim = true;
  const c = criarConexoes({ catalogo: { grupos: [], conexoes: [{ id: 'banco', nome: 'Banco', jeitos: ['chave'], url: s.url, local: true, chave: {} }] }, DATA: dados, lerCofre: () => structuredClone(cofre), gravarCofre: (k) => { cofre = k; }, abrirNavegador: async () => {}, perguntar: async (p) => { perguntas.push(p); return sim; }, versao: '1', portas: [0] });
  const w = { isDestroyed: () => false, webContents: { send: (...a) => avisos.push(a) } };
  require('../electron/agents.cjs').setup({ getMain: () => w, DATA: dados, readSecrets: () => ({}), writeSecrets() {}, mcpConfig: () => ({ command: process.execPath, args: ['-e', ''], env: {} }), conexoes: c });
  const roda = async (o) => { fs.rmSync(ANOTA, { force: true }); perguntas.length = avisos.length = 0; const r = await mapa.get('agents:run')({ sender: w.webContents }, { id: `r${Math.random()}`, prompt: 'oi', conversa: 'ab'.repeat(16), ...o }); return { r, a: JSON.parse(fs.readFileSync(ANOTA, 'utf8')) }; }, chamou = () => s.pedidos.filter((x) => /"tools\/call"/.test(x.t)).map((x) => JSON.parse(x.t).params.name);
  { const { a } = await roda({ agent: 'claude', chat: 'c0' }); ok(!a.url && !/trama-banco/.test(a.conf), 'nada ligado: o agente não vê conexão nenhuma'); }
  await c.ligar('banco', { jeito: 'chave', chave: 'sk-CHAVE_DO_COFRE', nivel: 'perguntar' });
  for (const agent of ['claude', 'codex', 'gemini']) {
    const q = `${agent}: `, t0 = chamou().length; sim = true; const { r, a } = await roda({ agent, chat: `c-${agent}` });
    ok(r.text === 'pronto' && r.leuDeFora === true, `${q}responde, e a conversa sabe que leu de fora: ${JSON.stringify(r)}`); ok(avisos.some((x) => x[0] === 'mcp:call' && x[2] === 'leu_de_fora'), `${q}a trava fica sabendo na hora`);
    ok(chamou().slice(t0).join() === 'list_projects,create_project', `${q}leu e mudou no fabricante: ${chamou().slice(t0)} ${a.res.join(' | ').slice(0, 400)}`); ok(perguntas.length === 1 && /Claude Code|Codex|Gemini/.test(JSON.stringify(perguntas[0])), `${q}só a mudança perguntou: ${perguntas.length}`);
    ok(!JSON.stringify([a.args, a.conf, a.texto, a.h]).includes('CHAVE_DO_COFRE'), `${q}a chave não chega ao agente`); ok(!a.args.join(' ').includes(a.h.authorization?.slice(7) ?? a.h.Authorization.slice(7)), `${q}o passe não aparece na lista de programas`);
    ok(/Banco \(servidor MCP/.test(a.texto) && /127\.0\.0\.1/.test(a.no), `${q}o pedido diz o que está ligado, e a porta não passa pelo proxy`);
    const morto = await fetch(a.url, { method: 'POST', headers: { 'content-type': 'application/json', ...a.h }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' }).then((x) => x.status, () => 'fechada'); ok(morto === 'fechada' || morto === 401 || morto === 404, `${q}acabou a resposta, o passe morre: ${morto}`);
    await roda({ agent, chat: `c-${agent}` }); ok(perguntas.length === 0, `${q}na mesma conversa, o sim continua valendo`); sim = false; const t1 = chamou().length; await roda({ agent, chat: `outra-${agent}` }); ok(perguntas.length === 1 && chamou().slice(t1).join() === 'list_projects', `${q}noutra conversa pergunta de novo, e o não vale`);
  }
  await c.nivel('banco', 'ler'); { const t = chamou().length, { a } = await roda({ agent: 'claude', chat: 'l' }); ok(perguntas.length === 0 && chamou().slice(t).join() === 'list_projects' && /Só ler/.test(a.res.join()), 'só ler: a mudança é negada sem perguntar, com o motivo'); }
  c.usa('banco', 'chat', false); { const { a } = await roda({ agent: 'claude', chat: 'd' }); ok(!a.url, 'desligada para o chat: some do agente'); } c.usa('banco', 'chat', true);
  { const nv = { token: 'cd'.repeat(16), ferramentas: ['ler_quadro'] }, { a } = await roda({ agent: 'claude', novelo: nv, sistema: 'x' }); ok(!a.url, 'trabalho de novelo não recebe conexões'); }
  c.fechar(); await s.fechar(); fs.rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); console.log(erros.length ? `conexoes-chat: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `conexoes-chat: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
