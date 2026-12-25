// Debug (0.44): a API do sistema. A descrição dela vira a lista do que o trama confere, e a resposta vira conclusão. Sem rede.
// Uso: node --experimental-strip-types --no-warnings tests/debug-api-0.44.mjs
import { achadosApi, andarApi, conferidoApi } from '../src/data/debug/api.ts';
import { basesDe, chamadaDe, enderecoDa, lerDescricao, ligar, MAX_CHAMADAS, porqueNao, soltar } from '../src/data/debug/descricao.ts';
import { contasApi, juntarApis, limitesDe, problemas, resumoDe, telasProntas, vistosDe } from '../src/data/debug/saude.ts';
import { acharApi, alvosIA, apiIA, conferidoApiIA, pedidoConserto, problemasIA, sistemaIA } from '../src/data/debug/texto.ts';
import { andar } from '../src/data/debug/andar.ts';
import { novaPassada } from '../src/data/debug/passada.ts';

let n = 0; const erros = [];
const igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}\n     veio     ${JSON.stringify(a)?.slice(0, 900)}\n     esperado ${JSON.stringify(b)?.slice(0, 900)}`); };
const sim = (v, m) => { n++; if (!v) erros.push(m); };
const quebra = async (f, re, m) => { n++; try { await f(); erros.push(`${m}: não reclamou`); } catch (e) { if (!re.test(e.message)) erros.push(`${m}: ${e.message}`); } };

/* ---------- ler a descrição ---------- */
const CASA = 'https://staging.loja.test', ABERTA = {
  openapi: '3.0.3', info: { title: 'API da Loja', version: '2.1' }, servers: [{ url: 'https://api.loja.com/v1' }, { url: '/api' }], security: [{ entrada: [] }],
  components: {
    securitySchemes: { entrada: { type: 'http', scheme: 'bearer' }, chave: { type: 'apiKey', in: 'header', name: 'x-api-key' } },
    parameters: { Pagina: { name: 'pagina', in: 'query', required: true, schema: { type: 'integer', default: 1 } } },
    schemas: {
      Cliente: { type: 'object', required: ['id', 'nome'], properties: { id: { type: 'integer' }, nome: { type: 'string' }, endereco: { $ref: '#/components/schemas/Endereco' }, indicou: { $ref: '#/components/schemas/Cliente' } } },
      Endereco: { type: 'object', required: ['cidade'], properties: { cidade: { type: 'string' } } },
      Produto: { allOf: [{ type: 'object', required: ['nome'], properties: { nome: { type: 'string' } } }, { type: 'object', required: ['preco'], properties: { preco: { type: 'number' }, ativo: { type: ['boolean', 'null'] } } }] },
    },
  },
  paths: {
    '/clientes': { get: { tags: ['Clientes'], summary: 'Lista os clientes', parameters: [{ $ref: '#/components/parameters/Pagina' }], responses: { 200: { content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Cliente' } } } } } } }, post: { tags: ['Clientes'], summary: 'Cria um cliente', responses: { 201: {} } } },
    '/clientes/{clienteId}': { parameters: [{ name: 'clienteId', in: 'path', required: true, schema: { type: 'integer' } }], get: { tags: ['Clientes'], responses: { 200: { content: { 'application/json; charset=utf-8': { schema: { $ref: '#/components/schemas/Cliente' } } } } } }, delete: { tags: ['Clientes'], responses: {} } },
    '/clientes/exportar': { get: { tags: ['Clientes'], summary: 'Baixa a planilha', responses: { 200: {} } } },
    '/produtos/{slug}': { get: { tags: ['Produtos'], security: [], parameters: [{ name: 'slug', in: 'path', required: true, example: 'caneca' }], responses: { '2XX': { content: { 'application/json': { schema: { $ref: '#/components/schemas/Produto' } } } } } } },
    '/saude': { get: { security: [{}], deprecated: true, responses: { default: {} } } },
    '/sair': { get: { responses: { 200: {} } } },
  },
};
const d = await lerDescricao(JSON.stringify(ABERTA));
igual([d.titulo, d.tipo, d.servidores, d.sobrou], ['API da Loja', 'OpenAPI', ['https://api.loja.com/v1', '/api'], undefined], 'o cabeçalho da descrição');
igual(d.entradas, [{ tipo: 'bearer', cabecalho: 'Authorization' }, { tipo: 'chave', cabecalho: 'x-api-key' }], 'os jeitos de entrar que ela aceita');
igual(d.chamadas.map((c) => `${c.metodo} ${c.caminho} ${c.grupo} ${c.fechada ? 'fechada' : 'aberta'}`), ['GET /clientes Clientes fechada', 'POST /clientes Clientes fechada', 'GET /clientes/{clienteId} Clientes fechada', 'DELETE /clientes/{clienteId} Clientes fechada', 'GET /clientes/exportar Clientes fechada', 'GET /produtos/{slug} Produtos aberta', 'GET /saude Saude aberta', 'GET /sair Sair fechada'], 'as chamadas, com o grupo e se pedem entrada');
igual([d.chamadas[0].diz, d.chamadas[0].pede, d.chamadas[2].pede, d.chamadas[5].pede, d.chamadas[6].velha], ['Lista os clientes', [{ nome: 'pagina', em: 'busca', ex: '1' }], [{ nome: 'clienteId', em: 'caminho' }], [{ nome: 'slug', em: 'caminho', ex: 'caneca' }], true], 'o que cada uma pede, com o exemplo da descrição');
igual(d.chamadas[0].forma?.t, 'lista', 'a resposta prometida é uma lista'); igual([d.chamadas[0].forma?.i?.r, d.chamadas[0].forma?.i?.c?.endereco], [['id', 'nome'], { t: 'objeto', c: { cidade: { t: 'texto' } }, r: ['cidade'] }], 'de clientes, com o que não pode faltar');
sim(JSON.stringify(d.chamadas[2].forma).length < 4000, 'um tipo que aponta para ele mesmo não cresce sem fim');
igual(d.chamadas[5].forma, { t: 'objeto', c: { nome: { t: 'texto' }, preco: { t: 'numero' }, ativo: { t: 'logico' } }, r: ['nome', 'preco'] }, 'um tipo feito de dois pedaços');

/* Swagger 2, em YAML, e com o jeito dele de dizer as coisas */
const y = await lerDescricao(`swagger: "2.0"
info:
  title: Estoque
host: api.estoque.test
basePath: /v2/
schemes: [https]
securityDefinitions:
  token: { type: apiKey, in: header, name: Authorization }
paths:
  /itens:
    get:
      parameters:
        - { name: loja, in: query, required: true, type: string, enum: [centro, norte] }
        - { name: corpo, in: body, required: true, schema: {} }
      security: [ { token: [] } ]
      responses:
        "200": { schema: { type: object, properties: { total: { type: integer } } } }
`);
igual([y.tipo, y.titulo, y.servidores, y.entradas, y.chamadas.length], ['Swagger', 'Estoque', ['https://api.estoque.test/v2'], [{ tipo: 'chave', cabecalho: 'Authorization' }], 1], 'Swagger 2 em YAML');
igual([y.chamadas[0].pede, y.chamadas[0].forma], [[{ nome: 'loja', em: 'busca', ex: 'centro' }], { t: 'objeto', c: { total: { t: 'numero' } } }], 'com o que ela pede e devolve');

/* Postman: a coleção costuma levar a chave de quem a exportou, e ela não pode vir junto */
const P = await lerDescricao(JSON.stringify({ info: { name: 'Loja', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' }, auth: { type: 'bearer', bearer: [{ key: 'token', value: 'SEGREDO-DA-ANA' }] }, variable: [{ key: 'base', value: 'https://staging.loja.test/api' }, { key: 'token', value: 'SEGREDO-DA-ANA' }], item: [{ name: 'Pedidos', item: [
  { name: 'Todos os pedidos', request: { method: 'GET', header: [{ key: 'x-chave', value: 'SEGREDO-DA-ANA' }], url: { raw: '{{base}}/pedidos?status=novo&token=SEGREDO-DA-ANA', host: ['{{base}}'], path: ['pedidos'], query: [{ key: 'status', value: 'novo' }, { key: 'token', value: 'SEGREDO-DA-ANA' }, { key: 'x', value: 'y', disabled: true }] } } },
  { name: 'Um pedido', request: { method: 'GET', auth: { type: 'noauth' }, url: { raw: '{{base}}/pedidos/:numero', host: ['{{base}}'], path: ['pedidos', ':numero'], variable: [{ key: 'numero', value: '1042' }] } } },
  { name: 'Novo', request: { method: 'POST', url: '{{base}}/pedidos', body: { raw: 'SEGREDO-DA-ANA' } } }] }] }));
igual([P.tipo, P.titulo, P.servidores, P.chamadas.map((c) => `${c.metodo} ${c.caminho} ${c.grupo} ${!!c.fechada} ${c.diz}`)], ['Postman', 'Loja', ['https://staging.loja.test/api'], ['GET /pedidos Pedidos true Todos os pedidos', 'GET /pedidos/{numero} Pedidos false Um pedido', 'POST /pedidos Pedidos true Novo']], 'a coleção do Postman');
igual([P.chamadas[0].pede, P.chamadas[1].pede], [[{ nome: 'status', em: 'busca', ex: 'novo' }], [{ nome: 'numero', em: 'caminho', ex: '1042' }]], 'com os exemplos dela'); sim(!JSON.stringify(P).includes('SEGREDO'), 'e sem nenhuma chave que estava escrita lá');
await quebra(() => lerDescricao('{"nome": "nada a ver"}'), /não parece a descrição/i, 'outro arquivo'); await quebra(() => lerDescricao('{"openapi": '), /quebrado/i, 'arquivo cortado'); await quebra(() => lerDescricao(JSON.stringify({ openapi: '3.0.0', paths: {} })), /nenhuma chamada/i, 'descrição vazia'); await quebra(() => lerDescricao('<!doctype html><html></html>'), /página/i, 'uma página no lugar da descrição');
{ const muitas = await lerDescricao(JSON.stringify({ openapi: '3.1.0', info: {}, paths: Object.fromEntries(Array.from({ length: MAX_CHAMADAS + 30 }, (_, i) => [`/coisa${i}`, { get: {} }])) })); igual([muitas.chamadas.length, muitas.sobrou], [MAX_CHAMADAS, 30], 'uma API enorme tem limite, e ele é dito'); }
{ const t0 = Date.now(), torto = await lerDescricao(JSON.stringify({ openapi: '3.0.0', info: { title: 7 }, servers: 'x', components: { schemas: { A: { $ref: '#/components/schemas/B' }, B: { $ref: '#/components/schemas/A' } } }, paths: { '/a': { get: { tags: 5, summary: {}, parameters: [null, { $ref: '#/nada' }, { name: 'q' }], responses: { 200: { content: { 'application/json': { schema: { $ref: '#/components/schemas/A' } } } } } } }, '/b': null, 'sem-barra': { get: {} }, [`/${'{x}'.repeat(40)}/z`]: { get: { parameters: [] } } } })); sim(torto.chamadas.length >= 2 && Date.now() - t0 < 500, 'uma descrição torta não derruba nem prende'); chamadaDe(ligar(torto, CASA, ''), 'GET', `${CASA}/${'a'.repeat(4000)}/w`); sim(Date.now() - t0 < 900, 'nem um caminho feito para prender a busca'); }

/* ---------- em que endereço ela atende ---------- */
const VISTOS = [`${CASA}/api/clientes/3`, `${CASA}/api/clientes`, 'https://outra.test/x'];
igual(basesDe(d, { onde: `${CASA}/docs/openapi.json`, casa: CASA, vistos: VISTOS }), [`${CASA}/api`, `${CASA}/v1`, CASA, 'https://api.loja.com/v1'], 'as telas mostram onde a API atende, e o endereço de verdade fica por último');
igual(basesDe(d, { onde: '', casa: CASA, vistos: [] })[0], `${CASA}/api`, 'sem telas, o endereço do próprio sistema'); igual(basesDe(d, { onde: '', casa: CASA, vistos: ['https://api-hml.loja.test/v1/clientes/9'] })[0], 'https://api-hml.loja.test/v1', 'a API de teste em outro endereço, que a descrição nem cita');
igual(basesDe(P, { onde: '', casa: 'http://localhost:3000', vistos: [] }).slice(0, 2), ['https://staging.loja.test/api', 'http://localhost:3000/api'], 'a coleção diz o endereço dela');

/* ---------- ligar: o nome de cada uma ---------- */
const api = ligar(d, `${CASA}/api/`, `${CASA}/openapi.json`);
igual([api.base, api.chamadas.map((c) => c.nome)], [`${CASA}/api`, ['GET /api/clientes', 'POST /api/clientes', 'GET /api/clientes/:clienteId', 'DELETE /api/clientes/:clienteId', 'GET /api/clientes/exportar', 'GET /api/produtos/:slug', 'GET /api/saude', 'GET /api/sair']], 'o nome de cada chamada');
igual([chamadaDe(api, 'GET', `${CASA}/api/clientes/3?x=1`)?.nome, chamadaDe(api, 'GET', `${CASA}/api/clientes/exportar`)?.nome, chamadaDe(api, 'PUT', `${CASA}/api/clientes/3`)?.nome, chamadaDe(api, 'GET', 'https://outra.test/api/clientes')?.nome, chamadaDe(api, 'GET', `${CASA}/api/clientes/`)?.nome], ['GET /api/clientes/:clienteId', 'GET /api/clientes/exportar', undefined, undefined, 'GET /api/clientes'], 'o pedido de uma tela acha a chamada certa, e a mais exata ganha');
igual(api.chamadas.map((c) => porqueNao(c)), ['', 'grava', '', 'grava', 'acao', '', '', 'acao'], 'só o que busca dados é chamado: gravar, baixar e sair ficam de fora');

/* ---------- com que valor chamar ---------- */
const sabe = { vistos: VISTOS, ids: {} }, ch = (x) => api.chamadas.find((c) => c.nome === x);
igual(enderecoDa(ch('GET /api/clientes/:clienteId'), api, sabe), { url: `${CASA}/api/clientes/3`, de: 'tela' }, 'o registro que uma tela já abriu');
igual(enderecoDa(ch('GET /api/clientes'), api, { vistos: [], ids: {} }), { url: `${CASA}/api/clientes?pagina=1`, de: 'descricao' }, 'o exemplo da descrição');
igual(enderecoDa(ch('GET /api/clientes/:clienteId'), api, { vistos: [`${CASA}/api/clientes/•••`], ids: {} }), { falta: ['clienteId'] }, 'o que foi escondido não serve de valor, e ele não inventa um');
igual(enderecoDa(ch('GET /api/clientes/:clienteId'), api, { vistos: [], ids: { '/api/clientes': { id: '41' } } }), { url: `${CASA}/api/clientes/41`, de: 'lista' }, 'um registro da própria lista');
igual(enderecoDa(ch('GET /api/produtos/:slug'), api, { vistos: [], ids: { '/api/produtos': { slug: 'vaso azul/7' } } }), { url: `${CASA}/api/produtos/vaso%20azul%2F7`, de: 'lista' }, 'escrito do jeito certo no endereço'); igual(enderecoDa(ch('GET /api/produtos/:slug'), api, { vistos: [], ids: {} }), { url: `${CASA}/api/produtos/caneca`, de: 'descricao' }, 'ou o exemplo');

/* ---------- a conferência ---------- */
const jeito = { vias: 2, pausa: 0, vale: () => true, agora: () => 1000 };
{ const foi = [], r = await andarApi(async (c, url) => { foi.push(url.replace(CASA, '')); return c.nome === 'GET /api/clientes' ? { ms: 90, status: 200, ids: { id: '41' } } : { ms: 80, status: 200 }; }, api, undefined, { vistos: [] }, jeito, () => undefined);
  igual(foi.sort(), ['/api/clientes/41', '/api/clientes?pagina=1', '/api/produtos/caneca', '/api/saude'], 'a lista primeiro, e o registro dela depois');
  { const conta = []; await andarApi(async () => ({ ms: 5, status: 200 }), { ...api, chamadas: api.chamadas.map((c) => (c.nome === 'GET /api/produtos/:slug' ? { ...c, pede: [{ nome: 'slug', em: 'caminho' }] } : c)) }, undefined, { vistos: [`${CASA}/api/clientes/3`] }, { ...jeito, vias: 1 }, (_a, _c, k) => conta.push(`${k.foram}/${k.de}`)); igual([conta[0], conta.at(-1)], ['0/4', '3/3'], 'quantas já foram, de quantas: a que ficou sem valor sai da conta'); } igual([r.fim, Object.keys(r.respostas).length, r.conferida], ['', 4, 1000], 'tudo conferido'); igual([r.respostas['GET /api/clientes/:clienteId'].de, 'ids' in r.respostas['GET /api/clientes']], ['lista', false], 'e o registro usado não fica guardado à parte'); }
{ const r = await andarApi(async () => ({ ms: 5, status: 401 }), api, undefined, { vistos: [] }, jeito, () => undefined); igual([r.fim, achadosApi(ch('GET /api/clientes'), r.respostas['GET /api/clientes'] ?? { status: 401, ms: 5 }).length], ['entrar', 1], 'tudo que é fechado recusou: falta a entrada, e não é um defeito por chamada'); }
{ let k = 0; const r = await andarApi(async () => { k++; return { ms: 5, erro: 'ERR_CONNECTION_REFUSED' }; }, ligar(await lerDescricao(JSON.stringify({ openapi: '3.0.0', info: {}, paths: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`/c${i}`, { get: {} }])) })), CASA, ''), undefined, { vistos: [] }, jeito, () => undefined); sim(r.fim === 'caiu' && k <= 6, `API fora do ar: para logo (${k})`); }
{ let k = 0; const r = await andarApi(async () => (++k === 2 ? { ms: 5, status: 429 } : { ms: 5, status: 200 }), api, undefined, { vistos: [] }, { ...jeito, vias: 1 }, () => undefined); igual([r.fim, k, Object.values(r.respostas).some((x) => x.status === 429)], ['limite', 2, false], 'a API pediu para esperar: o trama para'); }
{ let vale = true, k = 0; const r = await andarApi(async () => { k++; vale = false; return { ms: 5, status: 200 }; }, api, undefined, { vistos: [] }, { ...jeito, vias: 1, vale: () => vale }, () => undefined); igual([r.fim, k], ['parada', 1], 'a pessoa parou'); }
{ const r0 = await andarApi(async (c) => ({ ms: 5, status: c.nome === 'GET /api/saude' ? 500 : 200 }), api, undefined, { vistos: [] }, jeito, () => undefined), r1 = await andarApi(async () => ({ ms: 5, status: 200 }), { ...api, respostas: r0.respostas }, ['GET /api/saude'], { vistos: [] }, jeito, () => undefined);
  igual([r1.respostas['GET /api/saude'].status, r1.respostas['GET /api/saude'].resolvidos, Object.keys(r1.respostas).length], [200, ['A API respondeu erro 500'], Object.keys(r0.respostas).length], 'conferir uma de novo diz o que foi resolvido, e guarda o resto'); }
// parada no meio: continua do que falta, e só então conta como conferida. O registro que a lista mostrou antes de parar continua valendo
{ const ids = {}; let k = 0, guardado = api; const feitas = [], faz = async (c, url) => { feitas.push(url.replace(CASA, '')); return c.nome === 'GET /api/clientes' ? { ms: 5, status: 200, ids: { id: '41' } } : { ms: 5, status: 200 }; };
  await andarApi(async (c, url) => { const r = await faz(c, url); k++; return r; }, api, undefined, { vistos: [], ids }, { ...jeito, vias: 1, vale: () => k < 2 }, (a) => { if (k < 2) guardado = a; });
  const faltam = api.chamadas.filter((c) => c.metodo === 'GET' && !guardado.respostas[c.nome]).map((c) => c.nome), antes = feitas.length; sim(guardado.conferida === undefined && Object.keys(guardado.respostas).length === 1 && ids['/api/clientes']?.id === '41', 'parou no meio: guarda o que já viu, sem dizer que conferiu tudo');
  const um = await andarApi(faz, guardado, [faltam[0]], { vistos: [], ids }, jeito, () => undefined); igual(um.conferida, undefined, 'conferir uma só não é conferir a API');
  const r = await andarApi(faz, guardado, faltam, { vistos: [], ids }, jeito, () => undefined); sim(r.conferida > 0 && feitas.slice(antes).includes('/api/clientes/41') && !feitas.slice(antes + 1).includes('/api/clientes'), 'continuar faz só o que falta, com o registro que já se conhecia, e aí sim ela está conferida', feitas);
  const d = await andarApi(faz, { ...r, conferida: 7 }, ['GET /api/clientes'], { vistos: [], ids }, jeito, () => undefined); igual(d.conferida, 7, 'conferir de novo uma chamada não muda a hora da conferência inteira'); }
// parou por um motivo só (fora do ar, sem entrada, "espere"): é um aviso, e não um defeito em cada chamada. O que já se sabia fica, e a conta não fecha
{ const cheia = await andarApi(async () => ({ ms: 5, status: 200 }), api, undefined, { vistos: [`${CASA}/api/clientes/3`] }, jeito, () => undefined), cai = await andarApi(async () => ({ ms: 5, erro: 'ERR_CONNECTION_REFUSED' }), { ...cheia, conferida: 7 }, undefined, { vistos: [`${CASA}/api/clientes/3`] }, { ...jeito, vias: 1 }, () => undefined);
  igual([cai.fim, cai.conferida, Object.values(cai.respostas).filter((r) => r.erro).length, Object.keys(cai.respostas).length], ['caiu', 7, 0, Object.keys(cheia.respostas).length], 'a API fora do ar não vira três chamadas quebradas, nem apaga o que se sabia');
  const nova = await andarApi(async () => ({ ms: 5, erro: 'ERR_CONNECTION_REFUSED' }), api, undefined, { vistos: [`${CASA}/api/clientes/3`] }, { ...jeito, vias: 1 }, () => undefined); igual([nova.fim, nova.conferida, Object.keys(nova.respostas).length], ['caiu', undefined, 0], 'na primeira vez, nada fica conferido');
  const trinta = ligar(await lerDescricao(JSON.stringify({ openapi: '3.0.0', info: {}, paths: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`/c${i}`, { get: {} }])) })), CASA, ''); let k = 0; const meio = await andarApi(async () => (++k === 9 ? { ms: 5, erro: 'ERR_CONNECTION_RESET' } : k > 20 ? { ms: 5, status: 429 } : { ms: 5, status: 200 }), trinta, undefined, { vistos: [] }, { ...jeito, vias: 1 }, () => undefined);
  igual([meio.fim, meio.conferida, Object.keys(meio.respostas).length, Object.values(meio.respostas).filter((r) => r.erro).length], ['limite', undefined, 20, 1], 'uma que falhou sozinha, com a API no ar, continua sendo defeito dela');
  const porta = await andarApi(async () => ({ ms: 5, status: 401 }), { ...cheia, conferida: 7 }, undefined, { vistos: [`${CASA}/api/clientes/3`] }, jeito, () => undefined); igual([porta.fim, porta.conferida, porta.respostas['GET /api/clientes']?.status], ['entrar', 7, 200], 'a entrada que acabou também não apaga o que se sabia'); }
{ const r = await andarApi(async () => { throw new Error('Só a API deste sistema.'); }, api, ['GET /api/saude'], { vistos: [] }, jeito, () => undefined); igual([r.respostas['GET /api/saude'].recusa, achadosApi(ch('GET /api/saude'), r.respostas['GET /api/saude'])], ['Só a API deste sistema.', []], 'o que o motor recusa não vira defeito do sistema'); }

/* ---------- da resposta à conclusão ---------- */
const ach = (nome, r) => achadosApi(ch(nome), { ms: 100, quando: 1, url: `${CASA}/x`, ...r }).map((a) => `${a.peso}:${a.regra}`), C = 'GET /api/clientes';
igual([ach(C, { status: 200 }), ach(C, { status: 503 }), ach(C, { erro: 'SEM_RESPOSTA', ms: 15000 }), ach(C, { erro: 'ERR_CONNECTION_RESET' }), ach(C, { status: 403 }), ach(C, { status: 200, ms: 4100 })], [[], ['quebra:api-servidor'], ['quebra:api-sem-resposta'], ['quebra:api-nao-conectou'], ['atencao:api-permissao'], ['atencao:api-lenta']], 'o que cada resposta quer dizer');
igual([ach(C, { status: 404 }), ach('GET /api/produtos/:slug', { status: 404, de: 'descricao' }), ach('GET /api/clientes/:clienteId', { status: 404, de: 'lista' }), ach(C, { status: 422 }), ach(C, { status: 405 })], [['atencao:api-nao-existe'], ['dica:api-exemplo'], ['atencao:api-nao-existe'], ['dica:api-pede-mais'], ['atencao:api-nao-existe']], 'um exemplo velho da descrição não é defeito da API');
igual([ach(C, { status: 200, pagina: true }), ach(C, { status: 200, aberta: true }), ach(C, { status: 200, difere: [{ campo: '[].nome', que: 'falta', promete: 'texto' }, { campo: '[].id', que: 'tipo', promete: 'número', veio: 'texto' }] })], [['quebra:api-pagina'], ['quebra:api-aberta'], ['atencao:api-forma']], 'página no lugar dos dados, porta aberta e resposta diferente do prometido');
{ const [a] = achadosApi(ch(C), { ms: 100, quando: 1, url: `${CASA}/api/clientes?pagina=1`, status: 200, difere: [{ campo: '[].nome', que: 'falta', promete: 'texto' }, { campo: '[].id', que: 'tipo', promete: 'número', veio: 'texto' }] }); igual([a.api, a.itens.map((i) => i.t)], [C, ['[].nome não veio', '[].id: promete número, veio texto']], 'o que não bate, campo por campo'); sim(a.prova.some((x) => /GET .*\/api\/clientes\?pagina=1 respondeu 200/.test(x)), 'com a prova'); }

/* ---------- junto das telas ---------- */
const olhar = { letras: 400, vazia: false, senha: false, larg: 1280, alt: 900, resposta: 50, montou: 300, cortados: [], vazando: [], porCima: [], imagens: [], estranhos: [], semNome: [], nSemNome: 0, apagados: [], nApagados: 0 }, S = { id: 's', nome: 'Loja', url: `${CASA}/`, ambiente: 'teste', liberados: [], limite: 60, lembrar: false };
const prova = (url, mais = {}) => ({ url, quando: 1, ms: 10, status: 200, foi: url, titulo: url.split('/').pop() || 'Início', pecas: Array.from({ length: 6 }, (_, i) => ({ nome: `b${i}`, tipo: 'botao', regiao: 'conteudo', x: 1, y: 1, w: 9, h: 9 })), links: [], olhar, erros: [], avisos: [], pedidos: [], arquivos: [], segurados: [], chaves: [], ...mais });
const ped = (c, status, ms = 60) => ({ metodo: 'GET', url: CASA + c, nome: `GET ${c.replace(/\/\d+$/, '/:id')}`, status, ms });
const p = await andar(async (u) => prova(u, u.endsWith('/') ? { links: [{ nome: 'Clientes', href: `${CASA}/clientes`, regiao: 'menu' }] } : { pedidos: [ped('/api/clientes', 200), ped('/api/clientes/3', 500), ped('/api/clima', 200)] }), novaPassada(S, 1), { vias: 1, pausa: 0, vale: () => true }, () => undefined), telas = telasProntas(p, 'teste');
const lig = { ...api, conferida: 5, respostas: { [C]: { quando: 5, url: `${CASA}/api/clientes`, ms: 60, status: 200 }, 'GET /api/clientes/:clienteId': { quando: 5, url: `${CASA}/api/clientes/3`, ms: 60, status: 500 }, 'GET /api/saude': { quando: 5, url: `${CASA}/api/saude`, ms: 60, status: 200, difere: [{ campo: 'ok', que: 'falta', promete: 'lógico' }] } } };
const linhas = juntarApis(telas, lig); igual(linhas.map((x) => `${x.nome} ${x.saude}${x.nao ? ` ${x.nao}` : ''} ${x.telas.length}`), ['GET /api/clientes/:clienteId quebrada 1', 'GET /api/saude atencao 0', 'GET /api/clientes boa 1', 'GET /api/clima boa 1', 'GET /api/produtos/:slug nao fila 0', 'DELETE /api/clientes/:clienteId nao grava 0', 'POST /api/clientes nao grava 0', 'GET /api/clientes/exportar nao acao 0', 'GET /api/sair nao acao 0'], 'uma lista só: o que as telas pediram e o que a descrição promete');
{ const { [C]: _c, ...menos } = lig.respostas, l = juntarApis(telas, { ...lig, respostas: menos }), resta = (x) => x.filter((y) => y.resta).map((y) => `${y.nome} ${y.saude}`);
  igual([resta(linhas), resta(l)], [['GET /api/produtos/:slug nao'], ['GET /api/clientes boa', 'GET /api/produtos/:slug nao']], 'o que uma tela já pediu, mas a conferência não fez, ainda falta conferir');
  igual(resta(juntarApis([], { ...api, conferida: 5, respostas: {}, chamadas: api.chamadas.map((c) => ({ ...c, pede: c.pede?.map(({ ex: _e, ...y }) => y) })) })), ['GET /api/saude nao'], 'sem valor para chamar, não adianta insistir: não conta como falta');
  const parcial = { ...lig, conferida: undefined, respostas: menos }, r = resumoDe(p, telas, parcial); sim(r.linhas.includes('Conferi 2 chamadas da API: 1 problema que nenhuma tela mostra.'), `a conferência que parou no meio também conta o que viu: ${r.linhas.join(' | ')}`);
  const { 'GET /api/saude': _s, ...semSaude } = lig.respostas; sim(resumoDe(p, telas, { ...lig, respostas: semSaude }).linhas.includes('Conferi 2 chamadas da API: os problemas dela já aparecem nas telas.'), 'com a API falhando na frente da pessoa, ele não diz que ela respondeu bem'); sim(resumoDe(p, telas, { ...lig, respostas: menos, chamadas: lig.chamadas.map((c) => c) , respostas: { [C]: lig.respostas[C] } }).linhas.includes('Conferi 1 chamada da API e não achei problema.'), 'e quando está tudo certo, diz'); sim(limitesDe(p, telas, parcial).some((x) => /Faltam 2 chamadas da API/.test(x)), `e diz o que falta: ${limitesDe(p, telas, parcial).join(' | ')}`); }
igual(juntarApis(telas, null).map((x) => x.nome), ['GET /api/clientes/:id', 'GET /api/clientes', 'GET /api/clima'], 'sem a API ligada, só o que as telas pediram');
{ const pr = problemas(telas, lig).filter((x) => x.achado.peso !== 'dica'); igual(pr.map((x) => [x.achado.regra, x.telas.length, x.api]), [['api-servidor', 1, 'GET /api/clientes/:clienteId'], ['api-forma', 0, 'GET /api/saude']], 'o mesmo erro visto pela tela e pela API é um problema só; o que nenhuma tela usa também aparece'); igual(problemas(telas).length, 1, 'sem API, como sempre foi');
  igual(contasApi(linhas), { boa: 2, atencao: 1, quebrada: 1, grava: 2, acao: 2, falta: 0, fila: 1 }, 'as contas'); }
{ const limpa = telasProntas(await andar(async (u) => prova(u), novaPassada(S, 1), { vias: 1, pausa: 0, vale: () => true }, () => undefined), 'teste'), r = resumoDe(p, limpa, lig); sim(!/Tudo funcionando/.test(r.titulo) && /API/.test(r.titulo), `com a API quebrada, o resumo não diz que está tudo certo: ${r.titulo}`); sim(resumoDe(p, limpa, null).titulo === 'Tudo funcionando', 'e sem problema, diz'); }

/* ---------- trocar o endereço sem ler o arquivo de novo ---------- */
{ const outra = ligar(soltar(api), 'https://api-hml.loja.test/v2', 'x'); igual([outra.chamadas[2].nome, outra.chamadas[2].caminho, outra.titulo, Object.keys(outra.respostas).length], ['GET /v2/clientes/:clienteId', '/v2/clientes/{clienteId}', 'API da Loja', 0], 'a mesma descrição, em outro endereço');
  igual(ligar(soltar(ligar(d, CASA, '')), `${CASA}/api`, '').chamadas.map((c) => c.nome), api.chamadas.map((c) => c.nome), 'e de volta, sem repetir o começo do caminho'); }
igual(vistosDe(telasProntas({ ...p, telas: p.telas.map((t) => ({ ...t, prova: { ...t.prova, pedidos: [...(t.prova?.pedidos ?? []), { metodo: 'POST', url: `${CASA}/api/buscar`, nome: 'POST /api/buscar', ms: 1, status: 200 }] } })) }, 'teste')), [`${CASA}/api/clientes`, `${CASA}/api/clientes/3`, `${CASA}/api/clima`], 'só um endereço que a tela leu serve para ler de novo');

/* ---------- o que foi conferido, quando está bom ---------- */
igual([conferidoApi(ch('GET /api/clientes/:clienteId'), { quando: 1, url: '', ms: 40, status: 200, tamanho: 90, aberta: false }), conferidoApi(ch('GET /api/saude'), { quando: 1, url: '', ms: 1500, status: 204 })], [['Respondeu 200 em 40 ms.', 'Os campos batem com a descrição.', 'Sem entrada nenhuma ela recusa: está fechada, como devia.'], ['Respondeu 204 em 1,5 s.']], 'uma chamada boa diz por que está boa');
igual(achadosApi(ch(C), { quando: 1, url: '', ms: 40, status: 200, aberta: false }), [], 'fechada como devia não é problema');

/* ---------- o conserto de um problema que só a API mostra ---------- */
const prs = problemasIA(telas, lig), daApi = prs.find((x) => x.soApi), dasTelas = prs.find((x) => !x.soApi);
igual([daApi?.api, dasTelas?.api, dasTelas?.soApi], ['GET /api/saude', 'GET /api/clientes/:clienteId', undefined], 'o que só a API mostrou é marcado; o que a tela também viu continua sendo da tela');
{ const t = pedidoConserto(S, telas, [daApi]), l1 = t.split('\n')[0]; igual(l1, 'Consertar GET /api/saude: a resposta não bate com a descrição', 'o nome da tarefa diz a chamada e o problema'); sim(/Chamada: GET \/api\/saude/.test(t) && /ok não veio/.test(t) && /faça a mesma chamada/i.test(t) && !/undefined|abra a tela/.test(t), `o pedido fala da chamada, e não de uma tela:\n${t}`);
  const u = pedidoConserto(S, telas, [dasTelas]); sim(/^Consertar .*clientes.*: a API respondeu erro 500/i.test(u) && /Tela: /.test(u) && /Chamada da API: GET \/api\/clientes\/:clienteId/.test(u) && /abra a tela/.test(u), `o da tela diz a tela e a chamada:\n${u}`);
  const v = pedidoConserto(S, telas, [dasTelas, daApi]); sim(/^Consertar 2 problemas em Loja/.test(v) && /abra a tela, ou faça a mesma chamada,/.test(v), 'os dois juntos'); }
{ const r = resumoDe(p, telasProntas(await andar(async (u) => prova(u), novaPassada(S, 1), { vias: 1, pausa: 0, vale: () => true }, () => undefined), 'teste'), lig); igual([r.comece?.api, r.comece?.chave], ['GET /api/clientes/:clienteId', ''], 'sem tela com problema, comece pela chamada'); }
{ const l = limitesDe(p, telas, lig); sim(l.some((x) => /4 chamadas da API gravam, saem ou baixam/.test(x)), `o que a conferência da API não cobre é dito: ${l.join(' | ')}`); sim(!limitesDe(p, telas).some((x) => /API/.test(x)), 'e sem API ligada, nada muda'); }

/* ---------- a API para a IA ---------- */
{ const j = sistemaIA(S, p, telas, lig), t = JSON.stringify(j); igual(j.problemas.length, prs.length, 'a mesma lista de problemas'); sim(j.problemas.some((x) => /^P2 \[atenção\] A resposta não bate com a descrição · GET \/api\/saude · ok não veio$/.test(x)), `o problema da API diz a chamada: ${j.problemas.join(' | ')}`);
  igual(j.api, { nome: 'API da Loja (OpenAPI)', endereco: `${CASA}/api`, conferidas: '4: 2 boas, 1 com atenção, 1 quebrada', nao_conferidas: '1 na fila, 2 gravam, 2 parecem executar uma ação' }, 'a API em quatro linhas'); sim(j.apis_com_problema.length === 2 && /GET \/api\/clientes\/:clienteId · A API respondeu erro 500 · T2/.test(j.apis_com_problema[0]), `e quais estão com problema: ${j.apis_com_problema.join(' | ')}`); sim(t.length < 2600, `a leitura continua curta (${t.length})`); }
{ const achou = (q) => acharApi(linhas, q)?.nome; igual([achou('GET /api/clientes'), achou('/api/clientes/:clienteId'), achou('get /API/saude'), achou('saude'), achou('/nada'), achou('')], ['GET /api/clientes', 'GET /api/clientes/:clienteId', 'GET /api/saude', 'GET /api/saude', undefined, undefined], 'a IA pede a chamada pelo nome');
  const u = apiIA(acharApi(linhas, 'GET /api/clientes/:clienteId'), telas); sim(u.situacao === 'Quebrada' && /respondeu 500/.test(JSON.stringify(u.achados)) && u.telas.length === 1 && /^T2 /.test(u.telas[0]) && /São dados/.test(u.aviso), `por dentro: a prova e quem usa: ${JSON.stringify(u)}`);
  igual(apiIA(acharApi(linhas, 'POST /api/clientes'), telas).situacao, 'Não conferida: grava dados, e o trama só olha', 'e por que uma não foi feita'); }
igual(alvosIA(telas, ['P2', 'GET /api/clientes', 'T1', '/clientes', 'nada'], lig), { chaves: [telas[0].chave, `${CASA}/clientes`], apis: ['GET /api/saude', C], faltou: ['nada'] }, 'o que conferir de novo: tela, chamada ou problema'); igual(alvosIA(telas, ['P1'], lig), { chaves: [`${CASA}/clientes`], apis: ['GET /api/clientes/:clienteId'], faltou: [] }, 'o problema visto pelos dois confere os dois'); igual(alvosIA(telas, ['POST /api/clientes', 'GET /api/sair'], lig), { chaves: [], apis: [], faltou: [], fora: ['POST /api/clientes grava dados, e o trama só olha', 'GET /api/sair parece apagar, enviar, baixar ou sair'] }, 'o que grava ou sai não é conferido nem a pedido, e a IA ouve por quê');
{ const depois = await andarApi(async (c) => ({ ms: 5, status: 200, ...(c.nome === C ? { pagina: true } : {}) }), lig, ['GET /api/saude', C], { vistos: [] }, jeito, () => undefined);
  igual(conferidoApiIA(lig, depois, ['GET /api/saude', C]), [{ api: 'GET /api/saude', era: 'Atenção', agora: 'Boa', resolvido: ['A resposta não bate com a descrição'] }, { api: C, era: 'Boa', agora: 'Quebrada', novo: ['Veio uma página no lugar dos dados'] }], 'e diz o que sumiu e o que apareceu'); }

if (erros.length) { for (const e of erros) console.log(`- ${e}`); console.log(`debug-api: ${erros.length} de ${n} falharam`); process.exit(1); }
console.log(`debug-api: ${n} conferências, tudo certo`);
