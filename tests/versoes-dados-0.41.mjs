// Agentes em dia (0.41): regras puras de quando o aviso aparece, do "Agora não" e do que o cartão e a linha dizem.
// Uso: node --experimental-strip-types tests/versoes-dados-0.41.mjs
import { createRequire } from 'node:module';
import { IDS, INFO, acaoDe, dizer, dizerOcupado, jeitoFio, trocaDe, vistos } from '../src/data/preparo.ts';
import { andamento, deveAnunciar, dizerItem, faseDe, guardarVistas, itensDe, juntarVistas, lerVistas, maisNova, porAvisar, tirarVistas, tituloDe } from '../src/data/versoes.ts';
const motor = createRequire(import.meta.url)('../electron/versoes.cjs');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); }; const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const p = (id, mais = {}) => ({ id, estado: 'pronto', versao: '1.0.0', ...mais }), ids = (l) => l.map((x) => x.id);

// a tela e o motor comparam versões do mesmo jeito
const V = ['2.1.340', '2.1.357', '2.1.40', '2.10', '2.9', '2.9.0', '2026.12.15', '2026.9.30', '0.180.0', '0.99.3', '1.0.0', '1', '', 'v1.2', '1.2.3-beta.1', '1.2.3 ', 'x', '1.2.3.4', '1.2.3.4.5'];
for (const a of V) for (const b of V) igual(maisNova(a, b), motor.maisNova(a, b), `maisNova(${a}, ${b}) diferente do motor`);
ok(maisNova('2.10', '2.9') && maisNova('2.1.357', '2.1.40') && !maisNova('2.9.0', '2.9') && !maisNova('1.2.3-beta.1', '1.0.0'), 'comparação de versões');

// ---- quando avisar
const L = [p('git', { versao: '2.47.1' }), p('claude', { versao: '2.1.340', nova: '2.1.357' }), p('codex', { versao: '0.170.0', nova: '0.180.0' }), p('cursor'), p('gemini', { estado: 'falta', versao: undefined })];
igual(ids(porAvisar(L, {})), ['claude', 'codex'], 'quem tem versão nova');
igual(porAvisar(L.map(({ nova: _n, ...x }) => x), {}), [], 'tudo em dia: nada a avisar');
ok(deveAnunciar(L, {}) && !deveAnunciar([p('git'), p('cursor')], {}), 'avisa só quando há o que atualizar');
// "Agora não" vale para aquela versão daquele agente
const itens = itensDe(porAvisar(L, {})), v = juntarVistas({}, itens);
igual(itens, [{ id: 'claude', de: '2.1.340', para: '2.1.357' }, { id: 'codex', de: '0.170.0', para: '0.180.0' }], 'os itens do cartão');
igual(v, { claude: '2.1.357', codex: '0.180.0' }, 'o que ficou visto');
igual(porAvisar(L, v), [], 'depois do "Agora não" o aviso não volta');
igual(porAvisar(L, lerVistas(guardarVistas(v))), [], 'nem ao abrir o app de novo');
const saiu = (id, nova) => L.map((x) => (x.id === id ? { ...x, nova } : x));
igual(ids(porAvisar(saiu('claude', '2.1.358'), v)), ['claude'], 'saiu a próxima: volta, só com o agente dela');
igual(porAvisar(saiu('claude', '2.1.356'), v), [], 'a fonte voltou atrás: não é novidade');
igual(juntarVistas({ claude: '2.1.400' }, itens).claude, '2.1.400', 'o que já foi visto não volta atrás'); igual(tirarVistas({ claude: '2.1.357', codex: '0.180.0' }, ['codex', 'cursor']), { claude: '2.1.357' }, 'a pessoa quis atualizar e ele estava ocupado: ainda vale avisar');
// o que está guardado pode ter sido mexido: na dúvida, ninguém viu nada, e só número de versão conta
for (const x of [null, undefined, '', '{', '[]', '"x"', 'null', '{"v":1}', '{"v":1,"vistas":null}', '{"v":1,"vistas":["2.1.357"]}', '{"v":1,"vistas":{"claude":{"a":1},"rm":"1.0.0","codex":"999.9.9-beta"}}']) igual(lerVistas(x), {}, `guardado estranho: ${x}`);
// todos ocupados: espera um ficar livre. Um livre: aparece, e o ocupado vai junto, com o motivo
const ocupa = (id, o = { onde: 'terminal', n: 1 }) => (x) => (x.id === id ? { ...x, ocupado: o } : x);
ok(!deveAnunciar(L.map(ocupa('claude')).map(ocupa('codex')), {}), 'todo mundo trabalhando: não interrompe');
ok(deveAnunciar(L.map(ocupa('claude')), {}) && ids(porAvisar(L.map(ocupa('claude')), {})).includes('claude'), 'um livre basta, e o ocupado aparece junto');
ok(!deveAnunciar(L.map(ocupa('codex')), { claude: '2.1.357' }), 'o livre já foi visto e o outro trabalha: espera');
// já está sendo atualizado (a pessoa começou pela janela): não há o que anunciar
ok(!deveAnunciar([p('claude', { nova: '2.1.357', rodando: { acao: 'atualizar', terminal: 't' } })], {}) && !deveAnunciar([p('claude', { nova: '2.1.357', fila: true })], {}), 'já está atualizando: sem aviso');

// ---- como cada um está
const I = { id: 'claude', de: '2.1.340', para: '2.1.357' }, c = (mais) => p('claude', { versao: '2.1.340', nova: '2.1.357', ...mais }), T = (saiu) => ({ rodando: { acao: 'atualizar', terminal: 't', ...(saiu === undefined ? {} : { saiu }) } });
const JEITOS = [[c(), 'livre'], [c({ fila: true }), 'fila'], [c(T()), 'indo'], [c(T(3)), 'falhou'], [c({ ocupado: { onde: 'frota', nome: 'X', n: 1 } }), 'esperando'], [c({ fila: true, ocupado: { onde: 'terminal', n: 1 } }), 'fila'],
  [p('claude', { versao: '2.1.357' }), 'pronto'], [p('claude', { versao: '2.1.360' }), 'pronto'], [c({ versao: '2.1.350' }), 'pronto'], [p('claude', { estado: 'falta', versao: undefined }), null], [p('claude', { estado: 'falta', versao: undefined, ...T(5) }), 'falhou'], [undefined, null], [p('claude', { versao: '2.1.340' }), null]];
for (const [x, e] of JEITOS) igual(andamento(x, I), e, `andamento de ${JSON.stringify(x)}`);
igual(faseDe(['pronto', 'indo', 'falhou', 'livre']), 'indo', 'enquanto um atualiza, o cartão mostra o andamento');
igual(faseDe(['pronto', 'fila']), 'indo', 'quem espera a vez também está andando');
igual(faseDe(['pronto', 'falhou', 'esperando', 'livre']), 'falhou', 'uma falha é a primeira coisa a contar');
igual([faseDe(['livre', 'esperando']), faseDe(['esperando', 'pronto']), faseDe(['pronto', 'pronto'])], ['novo', 'esperando', 'fim'], 'as outras fases');

// ---- o que o cartão diz
const lin = (...a) => a.map(([id, x]) => ({ id, a: x }));
igual(tituloDe('novo', lin(['claude', 'livre'])), 'Claude Code tem versão nova', 'um');
igual(tituloDe('novo', lin(['claude', 'livre'], ['codex', 'livre'])), '2 agentes têm versão nova', 'dois');
igual(tituloDe('novo', lin(['claude', 'pronto'], ['codex', 'livre'])), 'Codex tem versão nova', 'quem já ficou em dia não conta');
igual(tituloDe('indo', lin(['claude', 'indo'])), 'Atualizando o Claude Code', 'atualizando um');
igual(tituloDe('indo', lin(['claude', 'indo'], ['codex', 'esperando'])), 'Atualizando o Claude Code', 'quem ficou de fora não entra no título');
igual(tituloDe('indo', lin(['claude', 'pronto'], ['codex', 'indo'], ['cursor', 'fila'])), 'Atualizando os agentes', 'atualizando vários');
igual(tituloDe('falhou', lin(['claude', 'pronto'], ['codex', 'falhou'])), 'Codex não atualizou', 'um falhou');
igual(tituloDe('falhou', lin(['claude', 'falhou'], ['codex', 'falhou'])), '2 agentes não atualizaram', 'dois falharam');
igual([tituloDe('esperando', lin(['cursor', 'esperando'], ['codex', 'pronto'])), tituloDe('esperando', lin(['cursor', 'esperando'], ['codex', 'esperando']))], ['Cursor ficou esperando', '2 agentes ficaram esperando'], 'quem ficou esperando');
igual([tituloDe('fim', lin(['claude', 'pronto'])), tituloDe('fim', lin(['claude', 'pronto'], ['codex', 'pronto']))], ['Claude Code em dia', 'Tudo em dia'], 'no fim');
igual(dizerItem('esperando', c({ ocupado: { onde: 'frota', nome: 'Arrumar a loja', n: 1 } }), I), 'Aberto na tarefa “Arrumar a loja”', 'o ocupado diz por quê');
igual(dizerItem('falhou', c(T(3)), I), 'Continua na 2.1.340', 'falhou: a versão antiga segue valendo');
igual(dizerItem('falhou', p('claude', { estado: 'falta', versao: undefined, ...T(5) }), I), 'Precisa instalar de novo', 'falhou e quebrou');
igual([dizerItem('livre', c(), I), dizerItem('indo', c(T()), I), dizerItem('fila', c({ fila: true }), I), dizerItem('pronto', p('claude', { versao: '2.1.357' }), I)], ['', '', '', ''], 'nos outros, o cartão mostra as versões');
// quem está trabalhando, e o que fazer para liberar
igual([['frota', 1, 'Arrumar a loja'], ['frota', 3, 'Arrumar a loja'], ['terminal', 1], ['terminal', 2], ['conversa', 1], ['conta', 1]].map(([onde, n, nome]) => dizerOcupado({ onde, n, nome })),
  ['Aberto na tarefa “Arrumar a loja”', 'Aberto em 3 tarefas da Frota', 'Aberto num terminal do quadro', 'Aberto em 2 terminais do quadro', 'Espera a conversa terminar', 'Espera você entrar na conta'], 'o motivo de esperar');

// ---- a linha da janela Preparar os agentes
igual(dizer(c()), { texto: 'Versão 2.1.340 → 2.1.357', tom: 'neutro' }, 'linha com versão nova');
igual(dizer(c({ ocupado: { onde: 'terminal', n: 1 } })), { texto: 'Versão 2.1.340 → 2.1.357. Aberto num terminal do quadro', tom: 'neutro' }, 'linha ocupada');
igual(dizer(c({ estado: 'instalado' })).texto, 'Versão 2.1.340 → 2.1.357', 'instalado, sem saber da conta');
igual(dizer(c({ estado: 'entrar' })).texto, 'Falta entrar na conta', 'a conta vem antes da versão');
igual(dizer(c({ fila: true })), { texto: 'Na fila para atualizar', tom: 'ia' }, 'na fila');
igual(dizer(c(T())), { texto: 'Atualizando…', tom: 'ia' }, 'atualizando');
igual(dizer(c(T(3))), { texto: 'Não atualizou. A versão 2.1.340 continua funcionando', tom: 'erro' }, 'falhou');
igual(dizer(p('claude', { estado: 'falta', versao: undefined, ...T(5) })), { texto: 'Não atualizou, e o programa parou de abrir. Instale de novo', tom: 'erro' }, 'falhou e quebrou');
igual(acaoDe(p('claude', { estado: 'falta', versao: undefined, ...T(5) }))?.acao, 'instalar', 'quebrou: o botão é instalar');
igual(dizer(p('claude', { versao: '2.1.357' })).texto, 'Versão 2.1.357', 'em dia, a linha é a de sempre');
igual([trocaDe(c()), trocaDe(c(T(3))), trocaDe(c({ ocupado: { onde: 'terminal', n: 1 } }))], [{ texto: 'Atualizar', livre: true }, { texto: 'Tentar de novo', livre: true }, { texto: 'Atualizar', livre: false }], 'o botão de atualizar');
igual([trocaDe(p('claude')), trocaDe(c(T())), trocaDe(c({ fila: true }))], [null, null, null], 'sem botão quando não há o que clicar');
igual(acaoDe(c()), null, 'pronto com versão nova: o botão da conta continua sem aparecer');
igual([jeitoFio(c(T())), jeitoFio(c(T(3))), jeitoFio(c())], ['puxando', 'firme', 'firme'], 'o fio do agente no tear');
ok(ids(vistos(IDS.map((id) => p(id, { estado: 'procurando', versao: undefined, ...(id === 'aider' ? { fila: true } : {}) })), false)).includes('aider'), 'quem está na fila aparece na lista curta');
// nome certo, sem inventar: todo agente que o motor sabe atualizar existe na tela
const { LISTA } = createRequire(import.meta.url)('../electron/programas.cjs');
ok(LISTA.filter((x) => x.emDia).every((x) => INFO[x.id]?.papel === 'agente'), 'só agente tem versão nova');

console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
