// Comentários: regras puras — criar, responder, resolver, menções, filtros, contagem e /editar.
import { criar, responder, resolver, reabrir, apagar, marcarRodado, extrairMencoes, comandoEditar, pedacos, filtrar, doAlvo, doEspaco, contarAbertos, abertosPorAlvo, ordenar, normComentario, promptDoPedido, apelido, citaMe, haQuanto, chaveAlvo, alvoDaPagina, chavePagina, nomeDaPagina } from '../src/data/comentarios.ts';

let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('- ' + m); } };

// 1) Menções.
ok(extrairMencoes('oi @Ana e @joão.silva, veja com @ana').join() === 'ana,joao.silva', 'menções sem repetir e sem acento: ' + extrairMencoes('oi @Ana e @joão.silva, veja com @ana'));
ok(extrairMencoes('mande para ana@empresa.com').length === 0, 'e-mail não é menção');
ok(extrairMencoes('@bia.').join() === 'bia', 'ponto final não entra na menção');
ok(apelido('Ana Lúcia Souza') === 'ana', 'apelido é o primeiro nome sem acento');

// 2) Comando /editar.
ok(comandoEditar('/editar troque o título para Fase 2') === 'troque o título para Fase 2', 'extrai o pedido');
ok(comandoEditar('/EDITAR') === '', 'comando sem texto vira pedido vazio');
ok(comandoEditar('quero /editar isso') === null, 'só vale no começo');
ok(comandoEditar('/editarx') === null, 'palavra inteira');
const pz = pedacos('/editar avise @Ana hoje');
ok(pz[0].t === 'comando' && pz.some((p) => p.t === 'mencao' && p.v === '@Ana') && pz.at(-1).v === ' hoje', 'pedaços: ' + JSON.stringify(pz));

// 3) Criar.
const alvo = { tipo: 'elemento', id: 'n-1', espaco: 'e1' };
ok(criar({ alvo, autor: 'AN', texto: '   ', agora: 1 }) === null, 'texto vazio não cria');
ok(criar({ alvo: { tipo: 'hack', id: 'x' }, autor: 'AN', texto: 'oi', agora: 1 }) === null, 'tipo de alvo desconhecido é recusado');
const c1 = criar({ alvo, autor: 'AN', texto: 'Revisar com @bruno\u0000', agora: 1000, id: 'c1' });
ok(c1 && c1.id === 'c1' && !c1.resolvido && c1.respostas.length === 0, 'comentário novo aberto');
ok(!/\u0000/.test(c1.texto) && c1.mencoes.join() === 'bruno', 'limpa controle e guarda menções');
const c2 = criar({ alvo: { tipo: 'espaco', id: 'e1' }, autor: 'BR', texto: '/editar organize as fases', agora: 2000, id: 'c2' });
ok(c2.pedido && c2.pedido.texto === 'organize as fases', '/editar vira pedido');
const c3 = criar({ alvo: { tipo: 'elemento', id: 'n-9', espaco: 'e2' }, autor: 'BR', texto: 'outro espaço', agora: 3000, id: 'c3' });

// 4) Responder, resolver, reabrir.
let l = [c1, c2, c3];
l = responder(l, 'c1', { autor: 'BR', texto: 'Feito, @an pode ver', agora: 4000, id: 'r1' });
ok(l[0].respostas.length === 1 && l[0].respostas[0].mencoes.join() === 'an', 'resposta com menção');
ok(responder(l, 'c1', { autor: 'BR', texto: '', agora: 1 }) === l, 'resposta vazia não muda nada');
ok(responder(l, 'nao-existe', { autor: 'BR', texto: 'x', agora: 1 }) === l, 'resposta a comentário que não existe');
l = resolver(l, 'c1', 'AN', 5000);
ok(l[0].resolvido && l[0].resolvidoPor === 'AN' && l[0].resolvidoEm === 5000, 'resolvido com quem e quando');
ok(resolver(l, 'c1', 'BR', 9999)[0].resolvidoPor === 'AN', 'resolver de novo não troca quem resolveu');
const re = reabrir(l, 'c1');
ok(!re[0].resolvido && re[0].resolvidoPor === undefined, 'reabrir limpa');
ok(responder(l, 'c1', { autor: 'AN', texto: 'mais uma', agora: 6000 })[0].resolvido, 'responder não reabre');

// 5) Filtros e contagem.
const eu = { id: 'AN', nome: 'Ana Souza' };
ok(filtrar(l, 'todos', eu).length === 3, 'todos');
ok(filtrar(l, 'abertos', eu).map((c) => c.id).join() === 'c2,c3', 'abertos');
ok(filtrar(l, 'meus', eu).map((c) => c.id).join() === 'c1', 'meus = escrevi ou respondi');
ok(filtrar(l, 'mencoes', { id: 'BR', nome: 'Bruno' }).map((c) => c.id).join() === 'c1', 'menções pelo apelido');
ok(citaMe(l[0], { id: 'AN' }), 'menção pelo id da pessoa');
ok(doAlvo(l, { tipo: 'elemento', id: 'n-1' }).length === 1, 'filtra por alvo');
ok(doEspaco(l, 'e1').map((c) => c.id).join() === 'c1,c2', 'tudo do espaço e1 (elemento + espaço)');
ok(contarAbertos(doEspaco(l, 'e1')) === 1, 'abertos no espaço');
const por = abertosPorAlvo(l);
ok(por[chaveAlvo({ tipo: 'espaco', id: 'e1' })] === 1 && !por['elemento:n-1'] && por['elemento:n-9'] === 1, 'abertos por alvo: ' + JSON.stringify(por));
ok(ordenar(l).map((c) => c.id).join() === 'c3,c2,c1', 'abertos primeiro, mais recente antes');

// 6) Rodar /editar.
l = marcarRodado(l, 'c2', 7000);
ok(l[1].pedido.rodadoEm === 7000, 'pedido marcado como enviado');
const pr = promptDoPedido('troque a cor', alvo, 'Kickoff');
ok(/elemento "Kickoff" \(id n-1\)/.test(pr) && /espaço e1/.test(pr) && /troque a cor$/.test(pr), 'prompt: ' + pr);
ok(/espaço inteiro, espaço e1/.test(promptDoPedido('', { tipo: 'espaco', id: 'e1' })), 'prompt do espaço');

// 7) Dados de fora.
ok(normComentario({ id: 'x', alvo: { tipo: 'hack', id: 'a' }, texto: 'oi' }) === null, 'alvo inválido some');
ok(normComentario({ id: 'x', alvo: { tipo: 'tela', id: 'a' }, texto: '' }) === null, 'sem texto some');
const n = normComentario({ id: 'x', alvo: { tipo: 'pipecard', id: 'p1', espaco: 9 }, texto: 'oi @Zé', respostas: [{ id: 'r', texto: 'ok' }, { texto: 'sem id' }], resolvidoPor: 'AN' });
ok(n && n.alvo.espaco === undefined && n.respostas.length === 1 && n.mencoes.join() === 'ze' && n.resolvidoPor === undefined, 'normaliza: ' + JSON.stringify(n));
ok(apagar(l, 'c3').length === 2, 'apagar');

// 7b) Comentários em qualquer tela do trama (fora do quadro): alvo 'pagina', escopo "pagina:/rota".
const ap = alvoDaPagina('/novelos');
ok(ap.tipo === 'pagina' && ap.id === '/novelos' && ap.espaco === chavePagina('/novelos') && chavePagina('/novelos') === 'pagina:/novelos', 'alvo e chave da tela');
ok(chavePagina('/novelos/') === 'pagina:/novelos' && chavePagina('') === 'pagina:/', 'rota normalizada');
ok(nomeDaPagina('/') === 'Espaços' && nomeDaPagina('/novelos') === 'Novelos' && nomeDaPagina('/ajustes') === 'Ajustes' && nomeDaPagina('/xyz') === 'esta tela', 'nome da tela');
const cp = criar({ alvo: ap, autor: 'ana', texto: 'Falta o filtro por status aqui', agora: 1, id: 'cp' });
const lp = [cp, ...l];
ok(doEspaco(lp, chavePagina('/novelos')).map((c) => c.id).join() === 'cp', 'escopo da tela só pega os comentários dela');
ok(doEspaco(lp, 'e1').every((c) => c.id !== 'cp'), 'tela não mistura com espaço');
ok(normComentario(JSON.parse(JSON.stringify(cp)))?.alvo.tipo === 'pagina', 'pagina sobrevive ao salvar e ler');
ok(/na tela Novelos do trama/.test(promptDoPedido('ponha um atalho', ap, 'Novelos')), 'prompt da tela: ' + promptDoPedido('ponha um atalho', ap, 'Novelos'));

// 8) Tempo.
ok(haQuanto(0, 10_000) === 'agora' && haQuanto(0, 5 * 60_000) === 'há 5 min' && haQuanto(0, 3 * 3600_000) === 'há 3 h' && haQuanto(0, 86400_000) === 'ontem', 'há quanto');

console.log(falhas ? `${falhas} falha(s)` : 'comentários: 0 falhas');
process.exit(falhas ? 1 : 0);
