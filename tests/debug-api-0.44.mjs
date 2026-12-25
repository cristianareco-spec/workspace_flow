// Debug (0.44): a API do sistema. A descrição dela vira a lista do que o trama confere, e a resposta vira conclusão. Sem rede.
// Uso: node --experimental-strip-types --no-warnings tests/debug-api-0.44.mjs
import { achadosApi, andarApi } from '../src/data/debug/api.ts';
import { basesDe, chamadaDe, enderecoDa, lerDescricao, ligar, MAX_CHAMADAS, porqueNao } from '../src/data/debug/descricao.ts';
import { contasApi, juntarApis, problemas, resumoDe, telasProntas } from '../src/data/debug/saude.ts';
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
  igual(foi.sort(), ['/api/clientes/41', '/api/clientes?pagina=1', '/api/produtos/caneca', '/api/saude'], 'a lista primeiro, e o registro dela depois'); igual([r.fim, Object.keys(r.respostas).length, r.conferida], ['', 4, 1000], 'tudo conferido'); igual([r.respostas['GET /api/clientes/:clienteId'].de, 'ids' in r.respostas['GET /api/clientes']], ['lista', false], 'e o registro usado não fica guardado à parte'); }
{ const r = await andarApi(async () => ({ ms: 5, status: 401 }), api, undefined, { vistos: [] }, jeito, () => undefined); igual([r.fim, achadosApi(ch('GET /api/clientes'), r.respostas['GET /api/clientes'] ?? { status: 401, ms: 5 }).length], ['entrar', 1], 'tudo que é fechado recusou: falta a entrada, e não é um defeito por chamada'); }
{ let k = 0; const r = await andarApi(async () => { k++; return { ms: 5, erro: 'ERR_CONNECTION_REFUSED' }; }, ligar(await lerDescricao(JSON.stringify({ openapi: '3.0.0', info: {}, paths: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`/c${i}`, { get: {} }])) })), CASA, ''), undefined, { vistos: [] }, jeito, () => undefined); sim(r.fim === 'caiu' && k <= 6, `API fora do ar: para logo (${k})`); }
{ let k = 0; const r = await andarApi(async () => (++k === 2 ? { ms: 5, status: 429 } : { ms: 5, status: 200 }), api, undefined, { vistos: [] }, { ...jeito, vias: 1 }, () => undefined); igual([r.fim, k, Object.values(r.respostas).some((x) => x.status === 429)], ['limite', 2, false], 'a API pediu para esperar: o trama para'); }
{ let vale = true, k = 0; const r = await andarApi(async () => { k++; vale = false; return { ms: 5, status: 200 }; }, api, undefined, { vistos: [] }, { ...jeito, vias: 1, vale: () => vale }, () => undefined); igual([r.fim, k], ['parada', 1], 'a pessoa parou'); }
{ const r0 = await andarApi(async (c) => ({ ms: 5, status: c.nome === 'GET /api/saude' ? 500 : 200 }), api, undefined, { vistos: [] }, jeito, () => undefined), r1 = await andarApi(async () => ({ ms: 5, status: 200 }), { ...api, respostas: r0.respostas }, ['GET /api/saude'], { vistos: [] }, jeito, () => undefined);
  igual([r1.respostas['GET /api/saude'].status, r1.respostas['GET /api/saude'].resolvidos, Object.keys(r1.respostas).length], [200, ['A API respondeu erro 500'], Object.keys(r0.respostas).length], 'conferir uma de novo diz o que foi resolvido, e guarda o resto'); }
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
igual(juntarApis(telas, null).map((x) => x.nome), ['GET /api/clientes/:id', 'GET /api/clientes', 'GET /api/clima'], 'sem a API ligada, só o que as telas pediram');
{ const pr = problemas(telas, lig).filter((x) => x.achado.peso !== 'dica'); igual(pr.map((x) => [x.achado.regra, x.telas.length, x.api]), [['api-servidor', 1, 'GET /api/clientes/:clienteId'], ['api-forma', 0, 'GET /api/saude']], 'o mesmo erro visto pela tela e pela API é um problema só; o que nenhuma tela usa também aparece'); igual(problemas(telas).length, 1, 'sem API, como sempre foi');
  igual(contasApi(linhas), { boa: 2, atencao: 1, quebrada: 1, grava: 2, acao: 2, falta: 0, fila: 1 }, 'as contas'); }
{ const limpa = telasProntas(await andar(async (u) => prova(u), novaPassada(S, 1), { vias: 1, pausa: 0, vale: () => true }, () => undefined), 'teste'), r = resumoDe(p, limpa, lig); sim(!/Tudo funcionando/.test(r.titulo) && /API/.test(r.titulo), `com a API quebrada, o resumo não diz que está tudo certo: ${r.titulo}`); sim(resumoDe(p, limpa, null).titulo === 'Tudo funcionando', 'e sem problema, diz'); }

if (erros.length) { for (const e of erros) console.log(`- ${e}`); console.log(`debug-api: ${erros.length} de ${n} falharam`); process.exit(1); }
console.log(`debug-api: ${n} conferências, tudo certo`);
