// O Debug acha, o agente conserta, e o trama confere sozinho (0.45): depois que o conserto entra no projeto, o que foi pedido sumiu?
// Só regra: o que mudou em cada tela, o que dizer à pessoa, quando olhar outra vez e o que contar ao agente se ele voltar a mexer.
// Uso: node --experimental-strip-types --no-warnings tests/conserto-debug-0.45.mjs
import { chaveTela } from '../src/data/mapear.ts';
import { MAX_PEDIDO } from '../src/data/frota.ts';
import { paraComparar, problemas, telasProntas } from '../src/data/debug/saude.ts';
import { pedidoConserto } from '../src/data/debug/texto.ts';
import { achadosApi } from '../src/data/debug/api.ts';
import { alvosDoConserto, confereSozinho, dasTarefas, dizVeredito, ESPERAS, esperam, naoBastaram, olhaDeNovo, paraOlhar, vereditoDe } from '../src/data/debug/conserto.ts';

let n = 0; const erros = [];
const ok = (c, m) => { n++; if (!c) erros.push(m); };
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

console.log(erros.length ? `conserto-debug: ${erros.length} de ${n} falharam\n - ${erros.join('\n - ')}` : `conserto-debug: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
