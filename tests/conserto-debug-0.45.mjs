// O Debug acha, o agente conserta, e o trama confere sozinho (0.45): depois que o conserto entra no projeto, o que foi pedido sumiu?
// Só regra: o que mudou em cada tela, o que dizer à pessoa, quando olhar outra vez e o que contar ao agente se ele voltar a mexer.
// Uso: node --experimental-strip-types --no-warnings tests/conserto-debug-0.45.mjs
import { chaveTela } from '../src/data/mapear.ts';
import { MAX_PEDIDO } from '../src/data/frota.ts';
import { chaveLinha, juntarApis, linhaDe, paraComparar, problemas, telasProntas } from '../src/data/debug/saude.ts';
import * as T from '../src/data/debug/texto.ts';
import { achadosApi } from '../src/data/debug/api.ts';
import * as C from '../src/data/debug/conserto.ts';
const { alvosDoConserto, confereSozinho, dasTarefas, dizVeredito, ESPERAS, esperam, naoBastaram, olhaDeNovo, paraOlhar, vereditoDe } = C, { pedidoConserto } = T;

let n = 0; const erros = [];
const ok = (c, m, veio) => { n++; if (!c) erros.push(veio === undefined ? m : `${m}: veio ${JSON.stringify(veio)}`); };
const igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}:\n    veio     ${JSON.stringify(a)?.slice(0, 900)}\n    esperado ${JSON.stringify(b)?.slice(0, 900)}`); };

const O = 'http://localhost:5173', cx = { x: 10, y: 20, w: 100, h: 20 };
const olhar = (o = {}) => ({ letras: 400, vazia: false, senha: false, larg: 1280, alt: 900, resposta: 40, montou: 300, cortados: [], vazando: [], porCima: [], imagens: [], estranhos: [], semNome: [], nSemNome: 0, apagados: [], nApagados: 0, ...o });
const pecas = Array.from({ length: 6 }, (_, i) => ({ nome: `P${i}`, tipo: 'botao', regiao: 'conteudo', ...cx }));
const prova = (url, o = {}) => ({ url, foi: url, quando: 100, ms: 900, status: 200, titulo: 'Tela', maior: 400, pecas, links: [], olhar: olhar(), erros: [], avisos: [], pedidos: [], arquivos: [], segurados: [], chaves: [], ...o });
const queixa = (t, linha = 12) => ({ t, n: 1, pilha: [{ arquivo: `${O}/src/Pedidos.tsx`, linha, coluna: 3, em: 'mostra' }] }), corte = (t) => ({ t, lado: 'direita', ...cx });
/** `{ '/pedidos': { …prova } }`; o valor `null` é uma tela que não abriu por culpa do trama. */
const passada = (m) => ({ telas: Object.entries(m).map(([c, o]) => ({ chave: chaveTela(O + c), url: O + c, link: c, estado: 'vista', leva: [], ...(o === null ? { recusa: 'O trama não conseguiu abrir.' } : { prova: prova(O + c, { titulo: c, ...o }) }) })), apelidos: {}, casa: O, limite: 60, comecou: 1, acabou: 2, fim: 'completa', pulados: [], mudas: 0 });
const K = (c) => chaveTela(O + c), telas = (m, antes) => telasProntas(passada(m), 'maquina', antes);
const ch = (nome, o = {}) => ({ nome, metodo: nome.split(' ')[0], caminho: nome.split(' ')[1], pede: [], ...o }), resp = (o = {}) => ({ ms: 80, status: 200, quando: 100, url: `${O}/api/x`, tamanho: 20, ...o });
const api = (respostas, chamadas = Object.keys(respostas).map((k) => ch(k))) => ({ titulo: 'Loja', tipo: 'OpenAPI', onde: `${O}/openapi.json`, lida: 1, base: `${O}/api`, entradas: [], conferida: 5, chamadas, respostas });
/** O que a pessoa mandou consertar, do jeito que o Debug anota, e quando entrou no projeto. */
const pede = (t, quais, a = null, em = 200) => { const l = problemas(t, a).filter(quais); return { tarefa: 'f1', ...alvosDoConserto(l), quando: 150, ...(em ? { junto: { em, commit: 'abc1234def' } } : {}) }; };
const tudo = () => true, regra = (r) => (x) => x.achado.regra === r;
/** Confere de novo: `antes` é como as telas estavam; `depois`, o que as visitas trouxeram, já depois do conserto. */
const julga = (x, antes, depois, a0 = null, a1 = a0) => vereditoDe([x].flat(), telas(depois), a1, { telas: antes, api: a0 });
const curto = (v) => v && [v.pedidos, v.sumiram, v.ficou, v.semVer, v.novos.length];
const D = { quando: 300 };

/* ---------- o que o pedido atinge ---------- */
{
  const t = telas({ '/': {}, '/pedidos': { erros: [queixa('TypeError: x')] }, '/clientes': { erros: [queixa('TypeError: x')], olhar: olhar({ cortados: [corte('Nome comprido')] }) } });
  const a = alvosDoConserto(problemas(t));
  igual([...a.telas].sort(), [K('/clientes'), K('/pedidos')], 'as telas de todos os problemas pedidos, uma vez cada');
  igual(a.quais.length, a.onde.length, 'e cada problema sabe em que telas estava');
  igual(a.onde.map((l) => l.map((i) => a.telas[i]).sort()), problemas(t).map((p) => [...p.telas].sort()), 'as telas certas de cada um');
  const s = alvosDoConserto(problemas(telas({ '/': {} }), api({ 'GET /api/x': resp({ status: 500 }) })));
  igual([s.telas, s.apis, s.onde], [[], ['GET /api/x'], [[]]], 'o que só a API mostrou se confere pela chamada');
}

/* ---------- sumiu ---------- */
{
  const antes = telas({ '/': {}, '/pedidos': { erros: [queixa('TypeError: x')] } }), x = pede(antes, tudo);
  igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D } })), [1, 1, 0, 0, 0], 'a tela apareceu inteira e sem o erro: sumiu');
  igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D, erros: [queixa('TypeError: x')] } })), [1, 0, 1, 0, 0], 'o mesmo erro continua');
  igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D, erros: [queixa('TypeError: x', 48)] } })), [1, 0, 1, 0, 0], 'em outra linha do arquivo, ainda é o mesmo erro');
  igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D, erros: [queixa('ReferenceError: y')] } })), [1, 1, 0, 0, 1], 'sumiu, e apareceu outro no lugar');
  igual(julga(x, antes, { '/': {}, '/pedidos': { quando: 100 } }).semVer, 1, 'a tela que ninguém abriu depois do conserto não prova nada');
  igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D, olhar: olhar({ vazia: true, letras: 0 }) } })), [1, 0, 0, 1, 1], 'a tela veio em branco: o erro de antes não aparece, e isso não quer dizer que foi resolvido');
  igual(curto(julga(x, antes, { '/': {}, '/pedidos': null })), [1, 0, 0, 1, 0], 'e a que o trama não conseguiu abrir também não');
  igual(curto(julga(x, antes, { '/': {} })), [1, 0, 0, 1, 0], 'a tela que saiu da lista também não');
  igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D, status: 500, olhar: olhar({ erroNaTela: { tipo: 'servidor', t: 'Erro 500' } }) } }))?.[3], 1, 'nem a que virou uma página de erro');
}
{ // a tela que abria em branco volta: o próprio problema sumiu
  const antes = telas({ '/': {}, '/caixa': { olhar: olhar({ vazia: true, letras: 0 }) } }), x = pede(antes, tudo); ok(x.quais.length >= 1, 'a tela em branco é um problema');
  igual(curto(julga(x, antes, { '/': {}, '/caixa': { ...D } }))?.slice(1, 4), [x.quais.length, 0, 0], 'a tela em branco voltou a aparecer');
}

/* ---------- o conserto que entra com uma caçada no meio ---------- */
{
  const E = 'TypeError: menu', velhas = telas({ '/': {}, '/a': { erros: [queixa(E)] }, '/b': { erros: [queixa(E)] } }), x = pede(velhas, tudo), fila = (c) => ({ chave: K(c), url: O + c, link: c, estado: 'fila', leva: [] });
  const pronto = (m, ...espera) => { const p = passada(m); return telasProntas({ ...p, telas: [...p.telas, ...espera.map(fila)] }, 'maquina'); };
  igual(paraOlhar([x], pronto({ '/': {}, '/a': { ...D }, '/b': {} }), null), { telas: [K('/b')], apis: [] }, 'a caçada já abriu uma das telas depois do conserto: só a outra é aberta');
  igual(paraOlhar([x], pronto({ '/': {}, '/a': { ...D }, '/b': { ...D } }), null), { telas: [], apis: [] }, 'abriu as duas: não há o que abrir outra vez');
  igual(paraOlhar([x], pronto({ '/': {}, '/a': { ...D }, '/b': { ...D } }), null, true).telas.sort(), [K('/a'), K('/b')], 'para olhar mais uma vez, abre todas');
  igual(paraOlhar([x], pronto({ '/': {}, '/a': {} }, '/b'), null).telas.sort(), [K('/a'), K('/b')], 'a que ainda está na fila também espera');
  igual(paraOlhar([x], telas({ '/': {} }), null, true), { telas: [], apis: [] }, 'tela que saiu do sistema não é aberta');
  const a0 = api({ 'GET /api/x': resp({ status: 500 }) }), y = pede(telas({ '/': {} }), tudo, a0);
  igual([paraOlhar([y], telas({ '/': {} }), a0).apis, paraOlhar([y], telas({ '/': {} }), api({ 'GET /api/x': resp({ quando: 300 }) })).apis, paraOlhar([y], telas({ '/': {} }), api({ 'GET /api/y': resp() }), true).apis], [['GET /api/x'], [], []], 'a chamada da API do mesmo jeito');
  // a caçada nova ainda não tinha aberto a tela: o que já havia nela não vira notícia
  const meio = pronto({ '/': {} }, '/a', '/b'), v = vereditoDe([x], telas({ '/': {}, '/a': { ...D, olhar: olhar({ cortados: [corte('Total geral')] }) }, '/b': { ...D } }), null, { telas: meio, api: null }); igual([v.sumiram, v.novos], [1, []], 'sem saber como a tela estava, o trama não diz que apareceu outro problema');
  const l = [{ tarefa: 'f1', telas: [K('/a')], quando: 1 }, { tarefa: 'f2', telas: [K('/a')], quando: 1 }, { tarefa: 'f3', telas: [K('/a')], quando: 1, junto: { em: 9, commit: 'c' } }];
  igual(dasTarefas(l, new Set(['f1', 'f2', 'f3']), [{ id: 'f1', juntada: { em: 5, commit: 'a' } }, { id: 'f2' }]).map((z) => [z.tarefa, z.junto.em]), [['f1', 5], ['f3', 9]], 'só os que entraram no projeto, mesmo o que já saiu da lista da Frota');
  igual(dasTarefas(l, new Set(['f3']), []).length, 1, 'e só os destas tarefas');
}

/* ---------- o mesmo problema em várias telas ---------- */
{
  const E = 'TypeError: menu', antes = telas({ '/': {}, '/a': { erros: [queixa(E)] }, '/b': { erros: [queixa(E)] }, '/c': {} }), x = pede(antes, tudo); igual(x.quais.length, 1, 'é um problema só');
  igual(curto(julga(x, antes, { '/': {}, '/a': { ...D }, '/b': { ...D }, '/c': {} })), [1, 1, 0, 0, 0], 'sumiu das duas');
  igual(curto(julga(x, antes, { '/': {}, '/a': { ...D }, '/b': { ...D, erros: [queixa(E)] }, '/c': {} })), [1, 0, 1, 0, 0], 'numa ele continua: não acabou');
  igual(curto(julga(x, antes, { '/': {}, '/a': { ...D }, '/b': {}, '/c': {} })), [1, 0, 0, 1, 0], 'uma ainda não foi vista: não dá para dizer que acabou');
}
{ // a tela que não aparece inteira só atrapalha o problema que estava nela
  const antes = telas({ '/': {}, '/a': { erros: [queixa('TypeError: a')] }, '/b': { olhar: olhar({ cortados: [corte('Total geral')] }) } }), x = pede(antes, tudo); igual(x.quais.length, 2, 'dois problemas');
  igual(curto(julga(x, antes, { '/': {}, '/a': { ...D }, '/b': { ...D, olhar: olhar({ vazia: true, letras: 0 }) } })), [2, 1, 0, 1, 1], 'o da outra tela conta como resolvido');
  const velho = { ...x, onde: undefined }; igual(curto(julga(velho, antes, { '/': {}, '/a': { ...D }, '/b': { ...D } })), [2, 2, 0, 0, 0], 'um conserto anotado antes desta versão também se confere');
}
{ // conserto pela metade
  const antes = telas({ '/': {}, '/a': { olhar: olhar({ cortados: [corte('Total geral'), corte('Nome do cliente'), corte('Endereço')] }) } }), x = pede(antes, tudo), v = julga(x, antes, { '/': {}, '/a': { ...D, olhar: olhar({ cortados: [corte('Endereço')] }) } });
  igual(curto(v), [1, 0, 1, 0, 0], 'sobrou um dos três textos cortados: o problema continua, e o que sobrou não é novo');
  igual(v.ficaram, problemas(telas({ '/a': { olhar: olhar({ cortados: [corte('Endereço')] }) } })).map((p) => p.id), 'e o que fica para mandar de novo é o problema como ele está agora');
}

/* ---------- a API ---------- */
{
  const E = { 'GET /api/x': resp({ status: 500 }), 'GET /api/y': resp({ ms: 9000 }) }, a0 = api(E), t = telas({ '/': {} }), x = pede(t, tudo, a0); igual([x.quais.length, x.telas.length, x.apis.length], [2, 0, 2], 'dois problemas que só a API mostra');
  const v = (r) => julga(x, t, { '/': {} }, a0, api({ ...E, ...r }));
  igual(curto(v({ 'GET /api/x': resp({ ...D }), 'GET /api/y': resp({ ...D }) })), [2, 2, 0, 0, 0], 'as duas chamadas ficaram boas');
  igual(curto(v({ 'GET /api/x': resp({ ...D, status: 500 }), 'GET /api/y': resp({ ...D }) })), [2, 1, 1, 0, 0], 'uma continua com erro');
  igual(curto(v({ 'GET /api/x': resp({ ...D }) })), [2, 1, 0, 1, 0], 'a que não foi chamada de novo fica sem resposta');
  igual(curto(v({ 'GET /api/x': resp({ ...D, status: 401 }), 'GET /api/y': resp({ ...D }) })), [2, 1, 0, 1, 1], 'trocou o erro por uma recusa: não dá para dizer que resolveu, e o que apareceu é novo');
  igual(curto(v({ 'GET /api/x': resp({ ...D, erro: 'ECONNREFUSED', status: undefined }), 'GET /api/y': resp({ ...D }) }))?.slice(0, 4), [2, 1, 0, 1], 'a API que caiu não prova nada');
}
{ // o problema era visto só pela API, e agora uma tela também mostra
  const a0 = api({ 'GET /api/x': resp({ status: 500 }) }), t = telas({ '/': {} }), x = pede(t, tudo, a0), falha = { metodo: 'GET', url: `${O}/api/x`, nome: 'GET /api/x', ms: 50, status: 500 };
  const depois = { '/': { ...D, pedidos: [falha] } }, a1 = api({ 'GET /api/x': resp({ ...D, status: 500 }) }); igual(problemas(telas(depois), a1).length, 1, 'é um problema só');
  igual(curto(julga(x, t, depois, a0, a1)), [1, 0, 1, 0, 0], 'e é o que tinha sido pedido');
}
{ // o achado que muda de peso não some
  const c = ch('GET /api/x', { fechada: true }); ok(achadosApi(c, resp({ aberta: true })).some((a) => a.regra === 'api-aberta'), 'a API aberta é um problema');
  const a0 = api({ 'GET /api/x': resp({ aberta: true }) }, [c]), t = telas({ '/': {} }), x = pede(t, tudo, a0);
  igual(curto(julga(x, t, { '/': {} }, a0, api({ 'GET /api/x': resp({ ...D }) }, [c]))), [1, 0, 0, 1, 0], 'sem testar a porta de novo, ela não conta como fechada');
  igual(curto(julga(x, t, { '/': {} }, a0, api({ 'GET /api/x': resp({ ...D, aberta: false }) }, [c]))), [1, 1, 0, 0, 0], 'testada e fechada, sim');
}

/* ---------- vários consertos, e olhar duas vezes ---------- */
{
  const antes = telas({ '/': {}, '/a': { erros: [queixa('TypeError: a')] }, '/b': { erros: [queixa('TypeError: b')] } }), xa = { ...pede(antes, (p) => p.telas[0] === K('/a')), tarefa: 'fa' }, xb = { ...pede(antes, (p) => p.telas[0] === K('/b')), tarefa: 'fb', junto: { em: 250, commit: 'b' } };
  igual(curto(julga([xa, xb], antes, { '/': {}, '/a': { ...D }, '/b': { ...D, erros: [queixa('TypeError: b')] } })), [2, 1, 1, 0, 0], 'dois consertos na mesma olhada: uma conta só');
  igual(julga([xa, { ...xa, tarefa: 'fz' }], antes, { '/': {}, '/a': { ...D }, '/b': {} }).pedidos, 1, 'o mesmo problema pedido duas vezes conta uma');
  // a primeira olhada já tinha resolvido /a; a segunda, com a comparação refeita, não pode esquecer isso
  const um = { '/': {}, '/a': { quando: 260 }, '/b': { quando: 260, erros: [queixa('TypeError: b')] } }, comparado = paraComparar(telas(um), 290), dois = telas({ '/': {}, '/a': { ...D }, '/b': { ...D } }, comparado);
  igual(curto(vereditoDe([xa, xb], dois, null, { telas: antes, api: null })), [2, 2, 0, 0, 0], 'a segunda olhada soma com a primeira');
}
{ // olhar outra vez antes de dizer que continua: o projeto pode levar alguns segundos para recarregar
  const v = (o) => ({ pedidos: 1, sumiram: 0, ficou: 0, ficaram: [], semVer: 0, novos: [], ...o });
  ok(ESPERAS.length === 2 && ESPERAS[0] >= 2000 && ESPERAS[1] > ESPERAS[0] && ESPERAS[1] <= 20_000, 'duas olhadas, a segunda com mais paciência');
  igual([olhaDeNovo(v({ ficou: 1 }), 0), olhaDeNovo(v({ ficou: 1 }), 1)], [true, false], 'continua: olha mais uma vez, e só uma');
  igual([olhaDeNovo(null, 0), olhaDeNovo(null, 1)], [true, false], 'nada respondeu: o servidor pode estar reiniciando');
  igual(olhaDeNovo(v({ sumiram: 1 }), 0), false, 'sumiu: não precisa olhar de novo');
  igual(olhaDeNovo(v({ semVer: 1 }), 0), true, 'não apareceu inteira: olha de novo');
  igual(olhaDeNovo(v({ sumiram: 1, novos: ['x'] }), 0), true, 'apareceu outro problema: também pode ser o projeto recarregando');
}

/* ---------- quem está esperando ser conferido ---------- */
{
  const antes = telas({ '/': {}, '/a': { erros: [queixa('TypeError: a')] }, '/b': {} }), x = pede(antes, tudo), lista = (o) => [{ id: 'f1', ...o }], ids = (l) => l.map((y) => y.tarefa);
  igual(ids(esperam([x], antes, null, [])), ['f1'], 'entrou no projeto e ninguém olhou depois');
  igual(ids(esperam([{ ...x, junto: undefined }], antes, null, lista({}))), [], 'o agente ainda trabalha');
  igual(ids(esperam([{ ...x, junto: undefined }], antes, null, lista({ juntada: { em: 200, commit: 'c' } }))), ['f1'], 'a Frota diz que entrou');
  igual(ids(esperam([{ ...x, junto: undefined }], antes, null, [])), [], 'saiu da Frota sem entrar no projeto: não há o que conferir');
  igual(ids(esperam([x], telas({ '/': {}, '/a': { ...D } }), null, [])), [], 'já foi olhado depois de entrar');
  igual(ids(esperam([x], telas({ '/': {}, '/a': { quando: 120 } }), null, [])), ['f1'], 'olhado antes de entrar não vale');
  igual(ids(esperam([x], telas({ '/': {}, '/a': null }), null, [])), ['f1'], 'o trama não conseguiu abrir: ainda falta conferir');
  igual(ids(esperam([x], telas({ '/': {} }), null, [])), [], 'a tela dele nem está mais na lista');
  const a0 = api({ 'GET /api/x': resp({ status: 500 }) }), y = pede(telas({ '/': {} }), tudo, a0);
  igual([ids(esperam([y], telas({ '/': {} }), a0, [])), ids(esperam([y], telas({ '/': {} }), api({ 'GET /api/x': resp({ ...D, status: 500 }) }), [])), ids(esperam([y], telas({ '/': {} }), null, []))], [['f1'], [], []], 'com a API é igual');
  igual([confereSozinho({ ambiente: 'maquina' }), confereSozinho({ ambiente: 'teste' }), confereSozinho({ ambiente: 'producao' })], [true, false, false], 'sozinho, só o que roda neste computador: nos outros o conserto só chega depois de publicado');
}

/* ---------- o conserto que não bastou ---------- */
{
  const E = [queixa('TypeError: a')], antes = telas({ '/': {}, '/a': { erros: E } }), x = pede(antes, tudo), agora = telas({ '/': {}, '/a': { ...D, erros: E } }), [p] = problemas(agora), q = (l, t = agora, a = null) => naoBastaram(l, p, t, a, []).map((y) => y.commit);
  igual(q([x]), ['abc1234def'], 'entrou, foi olhado depois, e o problema continua');
  igual(q([x], antes), [], 'ninguém olhou depois de entrar: não dá para dizer isso');
  igual(q([{ ...x, junto: undefined }]), [], 'nem do que ainda não entrou');
  igual(q([x, { ...x, tarefa: 'f2', junto: { em: 250, commit: 'def' } }]), ['abc1234def', 'def'], 'dois que não bastaram, na ordem');
  igual(naoBastaram([{ ...x, junto: undefined }], p, agora, null, [{ id: 'f1', juntada: { em: 200, commit: 'da-frota' } }]).map((y) => y.commit), ['da-frota'], 'com o que a Frota diz também');
  const outro = telas({ '/': {}, '/a': { ...D, erros: [queixa('ReferenceError: zebra')] } }); igual(naoBastaram([x], problemas(outro)[0], outro, null, []), [], 'um problema diferente não é culpa daquele conserto');
}

/* ---------- alvo por alvo: o que está neste computador, e o que só muda depois de publicado ---------- */
const FORA = 'https://api-teste.loja.com.br', LOJA = { nome: 'Loja', url: `${O}/`, ambiente: 'maquina' }, apiFora = (r, chamadas) => ({ ...api(Object.fromEntries(Object.entries(r).map(([k, x]) => [k, { ...x, url: `${FORA}/api/x` }])), chamadas), base: `${FORA}/api` });
const ids = (l, t, a = null) => esperam(l, t, a, []).map((y) => y.tarefa), pediu = (o = {}) => ({ metodo: 'GET', url: `${FORA}/api/x`, nome: 'GET /api/x', ms: 50, status: 500, ...o }), dito = (v) => dizVeredito(v).texto, contas = (v) => [v.pedidos, v.sumiram, v.ficou, v.semVer, v.fora];
{
  const t = telas({ '/': {}, '/pedidos': {} }), alvo = { telas: [K('/pedidos')], apis: ['GET /api/x'] }, r = { 'GET /api/x': resp() }, so = (s, a, l = t) => C.soDaqui?.(s, alvo, l, a), ligada = (base, ambiente, entrada = 'telas') => ({ api: { base, ambiente, entrada } });
  igual(so({ ...LOJA, ...ligada(`${O}/api`, 'maquina') }, api(r)), alvo, 'tela e API neste computador: o trama olha as duas sozinho');
  igual(so({ ...LOJA, ...ligada(`${FORA}/api`, 'teste') }, apiFora(r)), { telas: alvo.telas, apis: [] }, 'a API em outro endereço não é chamada sem a pessoa');
  igual(so({ ...LOJA, ...ligada(`${FORA}/api`, 'teste', 'chave') }, apiFora(r)), { telas: alvo.telas, apis: [] }, 'nem com a chave guardada');
  const longe = telas({ '/': {}, '/pedidos': {} }).map((x) => ({ ...x, url: x.url.replace(O, 'https://staging.loja.com.br') }));
  igual(so({ ...LOJA, url: 'https://staging.loja.com.br/', ambiente: 'teste' }, null, longe), { telas: [], apis: [] }, 'num sistema de fora, nada'); igual(so({ ...LOJA, url: 'https://staging.loja.com.br/', ambiente: 'teste' }, null, [longe[0], ...t.slice(1)]), { telas: [], apis: [] }, 'nem a tela que mora aqui, se a primeira do sistema é de fora: é ela que o trama abre quando a outra não responde');
  igual(so({ ...LOJA, url: 'https://staging.loja.com.br/', ambiente: 'teste', ...ligada(`${O}/api`, 'maquina', 'chave') }, api(r), longe), { telas: [], apis: alvo.apis }, 'a API deste computador, com chave, sim: cada alvo por si');
  igual(so({ ...LOJA, url: 'https://staging.loja.com.br/', ambiente: 'teste', ...ligada(`${O}/api`, 'maquina') }, api(r), longe), { telas: [], apis: [] }, 'sem chave ela usa a entrada da primeira tela, que é de fora: então não');
}
{ // só a API mostrava, e ela atende em outro endereço
  const t = telas({ '/': {} }), a0 = apiFora({ 'GET /api/x': resp({ status: 500 }) }), x = pede(t, tudo, a0), v = (a1) => julga(x, t, { '/': {} }, a0, a1);
  igual(contas(v(a0)), [1, 0, 0, 0, 1], 'ninguém chamou de novo, e ali o conserto só chega publicado: não é "o problema continua"'); igual(dito(v(a0)), 'O conserto entrou. Aqui ele só chega depois de publicado.', 'e é isto que o trama diz');
  igual(contas(v(apiFora({ 'GET /api/x': resp({ ...D, status: 500 }) }))), [1, 0, 0, 0, 1], 'a pessoa conferiu e o erro ainda está lá: pode ser só a publicação que falta'); igual(contas(v(apiFora({ 'GET /api/x': resp(D) }))), [1, 1, 0, 0, 0], 'conferiu e respondeu bem: sumiu');
  igual(olhaDeNovo(v(a0), 0), false, 'e não há por que olhar outra vez sozinho');
}
{ // a tela é daqui, e o erro dela vem de um servidor de fora
  const antes = telas({ '/': {}, '/pedidos': { pedidos: [pediu()] } }), x = pede(antes, tudo), v = julga(x, antes, { '/': {}, '/pedidos': { ...D, pedidos: [pediu()] } });
  igual([contas(v), v.ficaram, v.deFora], [[1, 0, 0, 0, 1], [], x.quais], 'a tela abriu e o erro do servidor de fora ainda aparece: não é "continua"'); igual(dito(v), 'O conserto entrou. Aqui ele só chega depois de publicado.', 'a frase é a de publicado');
  igual(olhaDeNovo(v, 0), true, 'a tela é daqui, e o projeto pode estar recarregando: olha mais uma vez');
  igual(contas(julga(x, antes, { '/': {}, '/pedidos': { ...D, pedidos: [pediu({ status: 200 })] } })), [1, 1, 0, 0, 0], 'se sumiu, sumiu');
  igual(contas(julga(x, antes, { '/': {}, '/pedidos': { ...D, pedidos: [pediu({ url: `${O}/api/x` })] } })), [1, 0, 1, 0, 0], 'o mesmo erro, agora vindo deste computador, continua');
  const img = (u) => ({ olhar: olhar({ imagens: [{ url: u, t: 'Logo', ...cx }] }) }), cdn = telas({ '/': {}, '/pedidos': img('https://cdn.loja.com.br/logo.png') }); igual(contas(julga(pede(cdn, tudo), cdn, { '/': {}, '/pedidos': { ...D, ...img('https://cdn.loja.com.br/logo.png') } })), [1, 0, 1, 0, 0], 'a imagem que não abre é da tela, mesmo com o endereço em outro servidor: quem escreveu o endereço foi ela');
}
{ // os dois juntos: um erro da própria tela, e outro que vem de fora
  const E = [queixa('TypeError: x')], antes = telas({ '/': {}, '/a': { erros: E }, '/b': { pedidos: [pediu()] } }), x = pede(antes, tudo), v = (a, b) => julga(x, antes, { '/': {}, '/a': { ...D, ...a }, '/b': { ...D, ...b } }), so = { pedidos: [pediu()] };
  igual([contas(v({}, so)), dito(v({}, so))], [[2, 1, 0, 0, 1], '1 de 2 problemas sumiu. 1 espera a publicação.'], 'um sumiu, e o outro só depois de publicar: a frase conta os dois');
  igual([contas(v({ erros: E }, so)), dito(v({ erros: E }, so))], [[2, 0, 1, 0, 1], '1 de 2 problemas continua. 1 espera a publicação.'], 'um continua mesmo, e o outro espera'); igual(v({ erros: E }, so).ficaram.length, 1, 'e só o que continua vai no pedido novo');
  const w = v({ erros: E }, so); igual([w.ficaram.length, w.deFora?.length], [1, 1], 'cada um no seu lugar'); ok(/^O conserto entrou\. Falta ver 1\. 1 espera a publicação\.$/.test(dito(julga(x, antes, { '/': {}, '/a': {}, '/b': { ...D, ...so } }))), 'um que ninguém viu, e um que espera', dito(julga(x, antes, { '/': {}, '/a': {}, '/b': { ...D, ...so } })));
}
{ // o que não é culpa do conserto não vira acusação no pedido novo
  const antes = telas({ '/': {}, '/pedidos': { pedidos: [pediu()] } }), x = pede(antes, tudo), agora = telas({ '/': {}, '/pedidos': { ...D, pedidos: [pediu()] } }), [q] = problemas(agora);
  igual(naoBastaram([x], q, agora, null, []), [], 'o erro de fora que ainda aparece não conta como tentativa que não bastou'); const t = pedidoConserto(LOJA, agora, [q], C.jaTentaram([x], [q], agora, null, []));
  ok(/^Consertar de novo /.test(t) && /pode ainda não ter chegado ao servidor de onde vem o erro/.test(t) && /git diff abc1234\^1 abc1234/.test(t) && !/não bastou/.test(t), `o agente sabe que já houve um, e que pode faltar publicar:\n${t.slice(0, 700)}`);
  const E = [queixa('TypeError: x')], dois0 = telas({ '/': {}, '/a': { erros: E }, '/b': { pedidos: [pediu()] } }), y = pede(dois0, tudo), dois = telas({ '/': {}, '/a': { ...D, erros: E }, '/b': { ...D, pedidos: [pediu()] } }), quais = problemas(dois), u = pedidoConserto(LOJA, dois, quais, C.jaTentaram([y], quais, dois, null, []));
  ok(/Um conserto já entrou no projeto para isto, e não bastou/.test(u) && /No erro que vem de outro servidor, o conserto pode ainda não ter chegado/.test(u) && (u.match(/git diff/g) ?? []).length === 1, `com os dois no mesmo pedido, ele sabe qual é qual:\n${u.slice(0, 900)}`);
  const a0 = apiFora({ 'GET /api/x': resp({ status: 500 }) }), z = pede(telas({ '/': {} }), tudo, a0), a1 = apiFora({ 'GET /api/x': resp({ ...D, status: 500 }) }), [k] = problemas(telas({ '/': {} }), a1); igual(naoBastaram([z], k, telas({ '/': {} }), a1, []), [], 'com a API de fora é igual');
}

{ // a API de verdade num sistema deste computador: o motor pede a palavra da pessoa, e o trama não olha nada sem ela
  const r = { 'GET /api/x': resp() }, t = telas({ '/': {}, '/pedidos': {} }), s = { ...LOJA, api: { base: 'https://api.loja.com.br', ambiente: 'producao', entrada: 'chave' } };
  igual(C.soDaqui?.(s, { telas: [K('/pedidos')], apis: ['GET /api/x'] }, t, { ...api(r), base: 'https://api.loja.com.br' }), { telas: [], apis: [] }, 'com a API de verdade ligada, nada é olhado sem a palavra da pessoa');
  igual([confereSozinho(s), confereSozinho({ ...s, api: { ...s.api, ambiente: 'teste' } }), confereSozinho(LOJA)], [false, true, true], 'e o trama não promete conferir sozinho');
}

/* ---------- o mesmo problema, em qualquer lugar em que o trama o vê ---------- */
{ // a tela parou de mostrar o erro, e a API continua quebrada
  const falha = pediu({ url: `${O}/api/x` }), antes = telas({ '/': {}, '/pedidos': { pedidos: [falha] } }), a0 = api({ 'GET /api/x': resp({ status: 500 }) }), x = pede(antes, tudo, a0), a1 = api({ 'GET /api/x': resp({ ...D, status: 500 }) }), v = julga(x, antes, { '/': {}, '/pedidos': { ...D } }, a0, a1);
  igual([x.quais.length, x.apis, x.telas], [1, ['GET /api/x'], [K('/pedidos')]], 'um problema, visto na tela e na API'); igual([curto(v), v.ficaram], [[1, 0, 1, 0, 0], ['api-servidor|GET /api/x']], 'o erro ficou escondido da tela, e a API ainda responde 500: não sumiu');
  igual(curto(julga({ ...x, chamadas: undefined }, antes, { '/': {}, '/pedidos': { ...D } }, a0, a1)), [1, 0, 1, 0, 0], 'também num conserto anotado antes desta versão'); igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D } }, a0, api({ 'GET /api/x': resp(D) }))), [1, 1, 0, 0, 0], 'a API também ficou boa: sumiu');
  igual(naoBastaram([x], problemas(telas({ '/': {}, '/pedidos': { ...D } }), a1)[0], telas({ '/': {}, '/pedidos': { ...D } }), a1, []).length, 1, 'e a linha da API diz que o conserto não bastou');
  igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D } }, a0, a0)), [1, 0, 0, 1, 0], 'a API não foi chamada de novo, e o que se sabe dela ainda é o erro: não dá para dizer que sumiu'); igual(curto(julga(x, antes, { '/': {}, '/pedidos': { ...D, pedidos: [{ ...falha, status: 200 }] } }, a0, a0)), [1, 1, 0, 0, 0], 'mas a tela que fez a mesma chamada e foi bem atendida prova que sumiu');
}
{ // o mesmo erro em outra tela
  const E = [queixa('TypeError: menu')], antes = telas({ '/': {}, '/a': { erros: E }, '/b': { erros: E } }), x = pede(antes, tudo), so = { ...x, telas: [K('/a')], onde: [[0]] };
  igual(curto(julga(so, antes, { '/': {}, '/a': { ...D }, '/b': { ...D, erros: E } })), [1, 0, 1, 0, 0], 'saiu da tela pedida, e o trama viu depois o mesmo erro em outra: continua'); igual(curto(julga(so, antes, { '/': {}, '/a': { ...D }, '/b': { erros: E } })), [1, 1, 0, 0, 0], 'a outra ninguém abriu depois do conserto: o que se sabia dela é de antes, e não conta');
  const l3 = (...t) => ({ olhar: olhar({ cortados: t.map(corte) }) }), a2 = telas({ '/': {}, '/a': l3('Total geral', 'Nome'), '/b': l3('Total geral', 'Rua') }), y = pede(a2, (p) => p.telas.includes(K('/a'))); igual(curto(julga(y, a2, { '/': {}, '/a': { ...D }, '/b': { ...D, ...l3('Total geral', 'Rua') } })), [1, 1, 0, 0, 0], 'outro problema, que só tem um texto em comum e não foi pedido, não conta');
}

/* ---------- o que a segunda revisão achou: a frase só diz o que o trama sabe ---------- */
{ // o pedido errado é da tela, e a tela é daqui: não há nada para publicar
  for (const [oque, a, b] of [['o pedido que a API não entendeu (400)', { status: 400 }], ['a entrada que ela não aceitou (401)', { status: 401 }], ['o endereço que não existe (404)', { status: 404 }], ['o servidor que não existe', { status: undefined, erro: 'net::ERR_NAME_NOT_RESOLVED' }]]) {
    const p = (o) => ({ pedidos: [pediu(o)] }), antes = telas({ '/': {}, '/pedidos': p(a) }), x = pede(antes, tudo), v = x.quais.length ? julga(x, antes, { '/': {}, '/pedidos': { ...D, ...p(b ?? a) } }) : null;
    igual(v && [contas(v), dito(v)], [[1, 0, 1, 0, 0], 'O conserto entrou, e o problema continua.'], `${oque}, numa API de fora: o defeito é da tela, e o trama não manda esperar a publicação`);
    const agora = telas({ '/': {}, '/pedidos': { ...D, ...p(a) } }), quais = problemas(agora), t = pedidoConserto(LOJA, agora, quais, C.jaTentaram([x], quais, agora, null, [])); ok(/não bastou/.test(t) && !/não ter chegado/.test(t), `${oque}: e o agente sabe que o primeiro não bastou`, t.slice(0, 400));
  }
}
{ // a rede de casa pode ser este mesmo computador: o trama não chama sozinho, e também não diz que falta publicar
  for (const onde of ['http://192.168.0.10:3000', 'http://10.0.0.7:3000', 'http://172.20.1.5', 'http://0.0.0.0:3000', 'http://servidor.local', 'http://nas:8080']) {
    const antes = telas({ '/': {}, '/pedidos': { pedidos: [pediu({ url: `${onde}/api/x` })] } }), x = pede(antes, tudo); igual(contas(julga(x, antes, { '/': {}, '/pedidos': { ...D, pedidos: [pediu({ url: `${onde}/api/x` })] } })), [1, 0, 1, 0, 0], `${onde}: o erro continua, e o trama não inventa que falta publicar`);
    igual(C.soDaqui({ ...LOJA, api: { base: `${onde}/api`, ambiente: 'maquina', entrada: 'chave' } }, { telas: [K('/pedidos')], apis: ['GET /api/x'] }, telas({ '/': {}, '/pedidos': {} }), { ...api({ 'GET /api/x': resp() }), base: `${onde}/api` }).apis, [], `${onde}: e não é chamado sem a pessoa pedir`);
  }
}
{ // a mesma chamada trocou de falha: o 500 que virou "não conectou" não prova que alguém consertou
  const falha = (o) => pediu({ url: `${O}/api/x`, ...o }), antes = telas({ '/': {}, '/pedidos': { pedidos: [falha()] } }), x = pede(antes, tudo);
  for (const [oque, o] of [['não conectou', { status: undefined, erro: 'net::ERR_CONNECTION_REFUSED' }], ['pede entrada', { status: 401 }]]) { const v = julga(x, antes, { '/': {}, '/pedidos': { ...D, pedidos: [falha(o)] } }); igual([curto(v), dito(v)], [[1, 0, 0, 1, 1], 'Não deu para ver se o problema sumiu. Apareceu outro.'], `era 500, e agora ${oque}: o trama não diz que sumiu`); }
}
{ // a API ligada depois do pedido: a véspera diz que chamada estava por trás dele
  const falha = pediu({ url: `${O}/api/x` }), antes = telas({ '/': {}, '/pedidos': { pedidos: [falha] } }), x = pede(antes, tudo), a0 = api({ 'GET /api/x': resp({ status: 500 }) }); igual(x.chamadas, [''], 'pedido feito sem API ligada');
  igual(dito(julga(x, antes, { '/': {}, '/pedidos': { ...D } }, a0, a0)), 'Não deu para ver se o problema sumiu.', 'o conserto só escondeu a chamada, e a API, ligada depois, ainda mostrava o 500: não sumiu');
}
{ // a API passou de 500 para 503: para quem mandou consertar, isso também é uma resposta
  const t = telas({ '/': {} }), a0 = api({ 'GET /api/x': resp({ status: 500 }) }), x = pede(t, tudo, a0), a1 = api({ 'GET /api/x': resp({ ...D, status: 503 }) });
  igual([ids([x], t, a1), curto(julga(x, t, { '/': {} }, a0, a1))], [[], [1, 0, 1, 0, 0]], 'respondeu 503 depois do conserto: o trama viu, o problema continua, e ele não fica pedindo para conferir');
  const y = pede(t, tudo, a1); igual(ids([y], t, api({ 'GET /api/x': resp({ quando: 400, status: 503 }) })), [], 'e quem já era 503 também tem resposta');
}
{ // a mesma chamada em dois endereços: o conserto da API de fora não marca o problema daqui que ninguém pediu
  const N = 'GET /pedidos', daTela = { pedidos: [pediu({ url: `${O}/pedidos`, nome: N })] }, t = telas({ '/': {}, '/lista': daTela }), a = { ...apiFora({ [N]: resp({ status: 500 }) }), base: FORA }; a.respostas[N].url = `${FORA}/pedidos`;
  const l = problemas(t, a), so = l.find((q) => q.soApi), tela = l.find((q) => !q.soApi), x = { tarefa: 'f1', ...alvosDoConserto([so]), quando: 150, junto: { em: 200, commit: 'abc1234def' } }, nomes = C.pedidosDe(x).flatMap(C.nomesDoPedido);
  igual([l.length, nomes.includes(so.id), nomes.includes(tela.id)], [2, true, false], 'o nome é o mesmo, e o problema não: só o da API foi pedido');
  // e o painel abre a chamada que a pessoa tocou, não a outra de mesmo nome
  const linhas = juntarApis(t, a), k = (daApi) => linhaDe(linhas, chaveLinha(N, daApi)); igual([linhas.filter((y) => y.nome === N).length, !!k(true)?.ch, !!k(false)?.ch], [2, true, false], 'duas linhas de mesmo nome, e cada toque abre a sua');
  igual([linhaDe(juntarApis(t, null), chaveLinha(N, true))?.nome, linhaDe(linhas, '')], [N, undefined], 'a API foi desligada com a chamada aberta: ela continua à vista, pelo lado das telas');
}

/* ---------- olhou uma vez, e a segunda não deu ---------- */
{
  const E = [queixa('TypeError: x')], antes = telas({ '/': {}, '/a': { erros: E }, '/b': { olhar: olhar({ cortados: [corte('Total geral')] }) } }), x = pede(antes, tudo), um = { '/': {}, '/a': { quando: 250, erros: E }, '/b': { quando: 250 } }, y = { ...x, desde: 290 };
  igual(contas(julga(x, antes, um)), [2, 1, 1, 0, 0], 'a primeira olhada viu o erro'); igual([contas(julga(y, antes, um)), ids([y], telas(um)), paraOlhar([y], telas(um), null).telas.sort()], [[2, 0, 0, 2, 0], ['f1'], [K('/a'), K('/b')]], 'o trama ia olhar mais uma vez, e não deu: o que ele viu antes disso não vale, e o conserto volta a esperar');
  const d = { '/': {}, '/a': { ...D, erros: E }, '/b': { quando: 250 } }; igual(contas(julga(y, antes, d)), [2, 0, 1, 1, 0], 'só uma das duas reabriu: cada problema com o que se sabe dele'); igual(naoBastaram([y], problemas(telas(um))[0], telas(um), null, []), [], 'e o que não reabriu não acusa conserto nenhum');
}

/* ---------- conferir de novo, depois do veredito ---------- */
{
  const E = [queixa('TypeError: x')], corta = { olhar: olhar({ cortados: [corte('Total geral')] }) }, antes = telas({ '/': {}, '/a': { erros: E }, '/b': corta }), x = pede(antes, tudo), abriu = (...l) => ({ telas: new Set(l.map(K)), apis: new Set() }), quem = (l, alvos, t, frota = []) => C.devem?.(l, alvos, telas(t), null, frota).map((y) => y.tarefa);
  const continua = { '/': {}, '/a': { ...D, erros: E }, '/b': { ...D } }, bom = { '/': {}, '/a': { ...D }, '/b': { ...D } };
  igual(quem([x], abriu('/a'), continua), ['f1'], 'o problema continuava, e a pessoa reabriu a tela dele: ela quer saber se agora sumiu'); igual(quem([x], abriu('/b'), continua), ['f1'], 'a outra tela do mesmo pedido também responde por ele'); igual(quem([x], abriu('/'), continua), [], 'uma tela que não tem nada com o conserto, não');
  igual(quem([x], abriu('/a', '/b'), bom), [], 'tudo já tinha sumido: reabrir a tela por outro motivo não repete "o problema sumiu"'); igual(quem([x], abriu('/a'), { '/': {}, '/a': { erros: E }, '/b': corta }), ['f1'], 'o que ninguém olhou depois do conserto também espera resposta'); igual(quem([{ ...x, junto: undefined }], abriu('/a'), continua), [], 'o que ainda não entrou no projeto, não');
  const de2 = { ...pede(telas(continua), tudo, null, 0), tarefa: 'f2' }; igual([quem([x, de2], abriu('/a'), continua, [{ id: 'f2' }]), quem([x, de2], abriu('/a'), continua)], [[], ['f1']], 'com outro pedido andando para a mesma coisa, quem vai responder é ele. Se ele foi descartado, volta a ser o primeiro');
  igual(dito(vereditoDe([x], telas(bom), null, { telas: telas(continua), api: null })), 'Os 2 problemas sumiram.', 'e a conta é do pedido inteiro, e não só da tela que reabriu');
  const a0 = api({ 'GET /api/x': resp({ ...D, status: 500 }) }), y = pede(telas({ '/': {} }), tudo, a0); igual([['GET /api/x'], ['GET /api/y']].map((l) => C.devem?.([y], { telas: new Set(), apis: new Set(l) }, telas({ '/': {} }), a0, []).length), [1, 0], 'com a chamada da API é igual');
  // a tela já mostrou que sumiu, e a chamada pela API ninguém fez depois do conserto: quem faz agora quer ouvir a resposta
  const F5 = pediu({ url: `${O}/api/x` }), v0 = telas({ '/': {}, '/pedidos': { pedidos: [F5] } }), av = api({ 'GET /api/x': resp({ status: 500 }) }), z = pede(v0, tudo, av), t1 = telas({ '/': {}, '/pedidos': { ...D, pedidos: [{ ...F5, status: 200 }] } }), so = { telas: new Set(), apis: new Set(['GET /api/x']) }; igual([C.devem([z], so, t1, av, []).length, C.devem([z], so, t1, av, [], false).length, C.devem([z], so, t1, api({ 'GET /api/x': resp(D) }), []).length], [1, 0, 0], 'falta só a chamada: a resposta dela conta. Depois de respondida, repetir a chamada não repete a notícia');
}

/* ---------- em palavras ---------- */
{
  const v = (o) => dizVeredito({ pedidos: 1, sumiram: 1, ficou: 0, ficaram: [], semVer: 0, novos: [], ...o }), d = (o) => { const r = v(o); return [r.tom, r.texto]; };
  igual(d({}), ['ok', 'O problema sumiu.'], 'um, resolvido');
  igual(d({ pedidos: 3, sumiram: 3 }), ['ok', 'Os 3 problemas sumiram.'], 'três, resolvidos');
  igual(d({ novos: ['a'] }), ['atencao', 'O problema sumiu, mas apareceu outro.'], 'resolvido, com um novo');
  igual(d({ pedidos: 2, sumiram: 2, novos: ['a', 'b'] }), ['atencao', 'Os 2 problemas sumiram, mas apareceram outros 2.'], 'resolvidos, com dois novos');
  igual(d({ sumiram: 0, ficou: 1 }), ['atencao', 'O conserto entrou, e o problema continua.'], 'não bastou');
  igual(d({ pedidos: 3, sumiram: 2, ficou: 1 }), ['atencao', '1 de 3 problemas continua.'], 'um de três ficou');
  igual(d({ pedidos: 3, sumiram: 1, ficou: 2 }), ['atencao', '2 de 3 problemas continuam.'], 'dois de três ficaram');
  igual(d({ pedidos: 2, sumiram: 0, ficou: 2 }), ['atencao', 'O conserto entrou, e os 2 problemas continuam.'], 'nenhum saiu');
  igual(d({ sumiram: 0, ficou: 1, novos: ['a'] }), ['atencao', 'O conserto entrou, e o problema continua. Apareceu outro.'], 'não bastou, e trouxe outro');
  igual(d({ sumiram: 0, semVer: 1 }), ['atencao', 'Não deu para ver se o problema sumiu.'], 'sem ver');
  igual(d({ pedidos: 4, sumiram: 3, semVer: 1 }), ['atencao', '3 de 4 problemas sumiram. Falta ver 1.'], 'quase todos');
  igual(d({ pedidos: 4, sumiram: 1, semVer: 3 }), ['atencao', '1 de 4 problemas sumiu. Falta ver 3.'], 'quase nenhum');
  igual(d({ pedidos: 2, sumiram: 0, semVer: 2, novos: ['a'] }), ['atencao', 'Não deu para ver se os problemas sumiram. Apareceu outro.'], 'as telas não apareceram, e há um novo');
  for (const o of [{}, { ficou: 1, sumiram: 0 }, { semVer: 1, sumiram: 0 }, { pedidos: 5, sumiram: 2, ficou: 2, semVer: 1, novos: ['a', 'b', 'c'] }]) { const { texto } = v(o); ok(/^[^!]+\.$/.test(texto) && texto.length <= 90, `na voz do trama, e curto: ${texto}`); }
}

/* ---------- mandar de novo ---------- */
{
  const E = [queixa('TypeError: a')], s = { nome: 'Loja', url: `${O}/`, ambiente: 'maquina' }, t = telas({ '/': {}, '/a': { ...D, erros: E } }), quais = problemas(t), um = [{ em: 200, commit: 'abc1234def5678' }];
  const p = pedidoConserto(s, t, quais, um), sem = pedidoConserto(s, t, quais);
  ok(/^Consertar de novo /.test(p) && /^Consertar (?!de novo)/.test(sem), 'o nome da tarefa diz que é a segunda vez');
  ok(/Um conserto já entrou no projeto para isto, e não bastou/.test(p) && p.includes('git diff abc1234^1 abc1234'), `o agente sabe que já houve um, e como ver o que ele mudou:\n${p.slice(0, 700)}`);
  ok(!/já entrou/.test(sem) && !/git diff/.test(sem), 'sem conserto anterior, nada disso aparece');
  const dois = pedidoConserto(s, t, quais, [...um, { em: 220, commit: 'fedcba987' }]); ok(/2 consertos já entraram no projeto para isto, e não bastaram/.test(dois) && dois.includes('git diff fedcba9^1 fedcba9'), 'dois anteriores');
  const fora = pedidoConserto({ ...s, ambiente: 'teste' }, t, quais, um); ok(/pode ainda não ter chegado/.test(fora) && !/não bastou/.test(fora), 'num ambiente de fora, o conserto pode só não ter sido publicado: o pedido não acusa o que não sabe');
  ok(!/git diff/.test(pedidoConserto(s, t, quais, [{ em: 1, commit: 'x; rm -rf /' }])), 'um commit que não parece commit não entra num comando');
  const muitos = telas(Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`/${'abcdefghij'[i % 10].repeat(1 + Math.floor(i / 10))}${'t'.repeat(20)}`, { ...D, erros: [queixa(`TypeError: ${'z'.repeat(300)}${'abcdefghij'[i % 10].repeat(1 + Math.floor(i / 10))}`)] }])));
  const cheio = pedidoConserto(s, muitos, problemas(muitos), Array.from({ length: 9 }, (_, i) => ({ em: i, commit: `abc123${i}` }))); ok(cheio.length <= MAX_PEDIDO && /git diff/.test(cheio), `com muita coisa ainda cabe numa proposta (${cheio.length})`);
  ok((cheio.match(/git diff/g) ?? []).length <= 3, 'e só os últimos consertos são citados');
}

/* ---------- o rascunho é de um pedido só ---------- */
{
  const E = [queixa('TypeError: a')], t = telas({ '/': {}, '/a': { ...D, erros: E }, '/b': { ...D, erros: [queixa('TypeError: b')] }, '/c': { ...D, erros: E } }), [a, b] = [K('/a'), K('/b')].map((k) => problemas(t).find((x) => x.telas.includes(k))), k = (...l) => T.chaveDoPedido?.(...l), um = [{ em: 200, commit: 'abc1234def' }];
  igual([k('s1', [a, b]) === k('s1', [b, a]), k('s1', [a]) === k('s1', [{ ...a, telas: [...a.telas].reverse() }])], [true, true], 'o mesmo pedido, em qualquer ordem, tem o mesmo rascunho'); const todas = [k('s1', [a]), k('s1', [b]), k('s1', [a, b]), k('s2', [a]), k('s1', [a], um), k('s1', [a], [...um, { em: 250, commit: 'fedcba987' }]), k('s1', [{ ...a, telas: [K('/a')] }]), k('s1', [a], [{ em: 7, commit: '' }])];
  igual(new Set(todas).size, todas.length, 'outro problema, outro sistema, um conserto que entrou no meio ou outras telas: outro rascunho'); ok(todas.every((x) => /^debug:/.test(x ?? '')), 'e nenhum se mistura com os da Frota', todas);
}

console.log(erros.length ? `conserto-debug: ${erros.length} de ${n} falharam\n - ${erros.join('\n - ')}` : `conserto-debug: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
