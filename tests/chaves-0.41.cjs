/**
 * "Conectado" só aparece quando a ferramenta aceitou a chave (0.41). Uma chave recusada não fica guardada, e a que
 * já funcionava volta para o lugar. As ferramentas aqui são de mentira; o código que grava é o do app.
 *
 *   node tests/chaves-0.41.cjs
 */
const Module = require('node:module'), assert = require('node:assert/strict');
const H = {}, cofre = { valor: {} };
let responde = () => ({ status: 200, corpo: {} });
const pedidos = [];
const deMentira = {
  electron: { ipcMain: { handle: (n, f) => { H[n] = f; } }, dialog: {}, shell: {}, app: { getPath: () => '/tmp' } },
  './rede.cjs': { fetchRede: async (url, o = {}) => { pedidos.push({ url: String(url), h: o.headers ?? {} }); const r = responde(String(url), o); if (r instanceof Error) throw r; return { ok: r.status < 400, status: r.status, headers: new Map(), json: async () => r.corpo, text: async () => JSON.stringify(r.corpo) }; } },
};
const carrega = Module._load; Module._load = function (n, ...a) { return deMentira[n] ?? carrega.call(this, n, ...a); };
const janela = {}, e = { sender: janela }, getMain = () => ({ webContents: janela });
const readSecrets = () => JSON.parse(JSON.stringify(cofre.valor)), writeSecrets = (v) => { cofre.valor = JSON.parse(JSON.stringify(v)); };
for (const m of ['notion', 'github', 'n8n', 'dados']) require(`../electron/${m}.cjs`).setup({ getMain, readSecrets, writeSecrets, DATA: '/tmp', MEDIA: '/tmp' });
const falha = async (p, re, o) => { try { await p; } catch (err) { assert.match(err.message, re, o); return; } assert.fail(o + ': deveria recusar'); };
let n = 0; const ok = (v, o) => { n++; assert.ok(v, o); };

const BOA = 'ntn_' + 'a'.repeat(30), VELHA = 'ntn_' + 'b'.repeat(30), PK = 'pk_12345678901', HUB = 'pat-na1-1234567890abcdef';
(async () => {
  /* Notion */
  responde = () => ({ status: 200, corpo: { name: 'Integração', bot: { workspace_name: 'Loja da Ana' } } });
  ok(await H['notion:setToken'](e, BOA, true) === 'Espaço Loja da Ana', 'diz em qual espaço entrou'); ok(cofre.valor.notion === BOA, 'chave aceita fica guardada');
  responde = () => ({ status: 401, corpo: {} });
  await falha(H['notion:setToken'](e, VELHA, true), /O Notion recusou essa chave/, 'chave recusada'); ok(cofre.valor.notion === BOA, 'a chave que funcionava voltou');
  delete cofre.valor.notion; await falha(H['notion:setToken'](e, VELHA, true), /recusou/, 'recusada sem nenhuma antes'); ok(!('notion' in cofre.valor), 'nada ficou guardado pela metade');
  ok(await H['notion:setToken'](e, VELHA) === true && cofre.valor.notion === VELHA, 'as outras telas, que não pedem conferência, continuam como eram');
  await H['notion:setToken'](e, '', true); ok(!cofre.valor.notion, 'desconectar apaga');

  /* GitHub */
  responde = (u) => (u.endsWith('/user') ? { status: 200, corpo: { login: 'ana' } } : { status: 404, corpo: {} });
  ok(await H['github:setToken'](e, 'github_pat_x', true) === 'Conta ana', 'diz de quem é a conta');
  responde = () => ({ status: 401, corpo: {} }); await falha(H['github:setToken'](e, 'github_pat_y', true), /O GitHub recusou essa chave/, 'token vencido'); ok(cofre.valor.github === 'github_pat_x', 'o token bom voltou');

  /* n8n: confere antes de gravar, no endereço da pessoa */
  pedidos.length = 0; responde = () => ({ status: 200, corpo: { data: [{ id: 1 }] } });
  ok(await H['n8n:setKey'](e, 'http://localhost:5678', 'k1', true) === '1 automação encontrada', 'conta as automações'); ok(pedidos[0].url.startsWith('http://localhost:5678/api/v1/workflows') && pedidos[0].h['X-N8N-API-KEY'] === 'k1', 'foi no n8n da pessoa com a chave nova');
  responde = () => Object.assign(new Error('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
  await falha(H['n8n:setKey'](e, 'http://localhost:9999', 'k2', true), /Não consegui falar com o n8n/, 'n8n desligado diz o motivo'); ok(cofre.valor.n8n.url === 'http://localhost:5678' && cofre.valor.n8n.key === 'k1', 'a conexão antiga continua');
  await falha(H['n8n:setKey'](e, 'http://exemplo.com', 'k', true), /Use https/, 'endereço sem cadeado'); await H['n8n:setKey'](e, '', ''); ok(!cofre.valor.n8n, 'desconectar apaga');

  /* Dados: a chave recusada não apaga a de outra ferramenta */
  cofre.valor.dados = { meta: { token: 'mmm' } };
  responde = () => ({ status: 401, corpo: {} });
  await falha(H['dados:setKey'](e, 'clickup', { token: PK }, true), /O ClickUp recusou essa chave/, 'ClickUp'); await falha(H['dados:setKey'](e, 'hubspot', { token: HUB }, true), /O HubSpot recusou essa chave/, 'HubSpot'); await falha(H['dados:setKey'](e, 'pipedrive', { token: HUB }, true), /O Pipedrive recusou essa chave/, 'Pipedrive');
  await falha(H['dados:setKey'](e, 'meta', { token: 'nova' }, true), /O Meta recusou essa chave/, 'Meta'); ok(JSON.stringify(cofre.valor.dados) === '{"meta":{"token":"mmm"}}', 'o cofre ficou igual ao de antes: ' + JSON.stringify(cofre.valor.dados));
  responde = (u) => (/teams|\/team/.test(u) ? { status: 200, corpo: { teams: [] } } : { status: 200, corpo: { data: [] } });
  ok(await H['dados:setKey'](e, 'clickup', { token: PK }, true) === '0 listas encontradas', 'conta vazia também é conexão'); ok(cofre.valor.dados.clickup.token === PK && cofre.valor.dados.meta.token === 'mmm', 'guarda a nova sem mexer na outra');
  await falha(H['dados:setKey'](e, 'clickup', { token: 'errada' }, true), /começa com pk_/, 'erro de digitação nem sai do computador'); await H['dados:setKey'](e, 'clickup', null, true); ok(!cofre.valor.dados.clickup, 'desconectar apaga');
  await falha(Promise.resolve().then(() => H['notion:setToken']({ sender: {} }, BOA, true)), /Sem permissão/, 'só a janela do app grava chave');
  console.log(`chaves: ${n} conferências certas`);
})().catch((err) => { console.error('FALHOU:', err.message); process.exit(1); });
