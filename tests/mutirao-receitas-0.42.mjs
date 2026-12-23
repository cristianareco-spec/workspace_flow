// Receitas (0.42): guardar um mutirão que deu certo sem levar nada do quadro antigo, preencher, escolher quem faz e as prontas.
// node tests/mutirao-receitas-0.42.mjs
import { isDeepStrictEqual } from 'node:util';
import { chaveCampo, faltaPreencher, gastoDaReceita, montarReceita, normReceita, preencher, RECEITAS_PRONTAS, receitaAprovada, receitaDe } from '../src/data/receitas.ts';
import { criarMutirao, planoDe } from '../src/data/mutirao.ts';
import { contratar, OFICIOS } from '../src/data/novelos.ts';

let n = 0, ruim = 0;
const ok = (c, m) => { n++; if (!c) { ruim++; console.log('  ✗', m); } };
const nv = (id, of) => ({ ...contratar(of, id, 1), nome: id });
const equipe = [nv('ga', 'garimpeiro'), nv('co', 'corretor'), nv('de', 'despachante'), nv('fi', 'fiscal')];
const bruto = [
  { id: 'x', titulo: 'Ler Padaria da Ana', pedido: 'Leia a fase Lead (id fx9k2) e o card c77abc da Padaria da Ana. Padaria é o ramo.', novelo_id: 'co', pronto: 'Nota sobre Padaria da Ana', conferir: [{ o_que: 'texto', contem: 'Padaria da Ana' }, { o_que: 'na_fase', fase: 'Lead' }] },
  { id: 'y', titulo: 'Escrever', pedido: 'Escreva até 10/02 para a Padaria da Ana', novelo_id: 'de', depende: ['x'] },
];
const plano = planoDe({ tarefas: bruto }, { novelos: equipe, participantes: ['co', 'de'] });
const feito = (x = {}, tx = {}) => ({ id: 'tb-1', novelo: 'co', espaco: 'e', pedido: 'p', status: 'aprovado', inicio: 1, passos: [], usados: { passos: 1, tokens: 1 }, reg: {}, mutirao: { ...criarMutirao({ objetivo: 'Atender a Padaria da Ana', lider: 'co', participantes: ['co', 'de'], fiscal: 'fi', orcamento: 300000 }), fase: 'fim', usados: 42000, tarefas: plano.tarefas.map((t) => ({ ...t, estado: 'pronta', trabalho: 'tb-9', trabalhos: ['tb-9'], resumo: 'segredo do quadro antigo', ids: ['n1'], leuDeFora: true, ...tx })) }, ...x });
const p0 = { id: 'r1', nome: 'Primeiro contato', trocas: [{ texto: 'Padaria da Ana', campo: 'Nome do Cliente' }, { texto: '10/02', campo: 'Prazo' }], novelos: equipe, nomes: { fx9k2: 'Lead', c77abc: 'Padaria da Ana', c7: 'curto' }, agora: 5 };

/* Guardar */
const g = receitaDe(feito(), p0);
ok(g.ok, 'guarda: ' + g.motivo);
const r = g.receita, tudo = JSON.stringify(r);
ok(!/fx9k2|c77abc|tb-9|segredo|n1"/.test(tudo), 'nada do quadro antigo: ' + tudo);
ok(!/Padaria da Ana|10\/02/.test(tudo) && /Padaria é o ramo/.test(tudo), 'só o que foi marcado vira campo');
ok(r.tarefas[0].pedido === 'Leia a fase Lead e o card "{{nome_do_cliente}}" da {{nome_do_cliente}}. Padaria é o ramo.', 'pedido limpo: ' + r.tarefas[0].pedido);
ok(r.campos.map((c) => c.nome).join() === 'Nome do Cliente,Prazo' && r.campos[0].chave === 'nome_do_cliente', 'campos: ' + JSON.stringify(r.campos));
ok(r.tarefas[0].conferir[0].contem === '{{nome_do_cliente}}' && r.tarefas[0].conferir[1].fase === 'Lead', 'a conferência também usa o campo');
ok(r.aprovadas === 1 && gastoDaReceita(r) === 42000 && r.fiscal && r.orcamento === 300000, 'já nasce aprovada e com gasto medido');
ok(!receitaDe(feito({ status: 'revisao' }), p0).ok && !receitaDe(feito({ status: 'desfeito' }), p0).ok, 'só o que foi aprovado');
ok(!receitaDe(feito({}, { estado: 'falhou' }), p0).ok && !receitaDe({ ...feito(), mutirao: undefined }, p0).ok && !receitaDe(feito(), { ...p0, nome: ' ' }).ok, 'nem com tarefa que falhou, nem trabalho comum, nem sem nome');
ok(isDeepStrictEqual(normReceita(JSON.parse(JSON.stringify(r))), r), 'ida e volta do arquivo');
ok(receitaDe(feito(), { ...p0, trocas: [{ texto: 'Ana', campo: 'Dona' }, { texto: 'Padaria da Ana', campo: 'Cliente' }] }).receita.tarefas[1].pedido === 'Escreva até 10/02 para a {{cliente}}', 'troca o trecho maior primeiro');

/* Usar */
ok(faltaPreencher(r, {}).length === 2 && /Nome do Cliente, Prazo/.test(montarReceita(r, { novelos: equipe }).erros[0]), 'diz o que falta preencher');
const u = montarReceita(r, { valores: { 'Nome do cliente': 'Loja {{prazo}} & $& Cia', prazo: '20/03' }, novelos: equipe });
ok(u.ok && u.pedido.tarefas[1].pedido === 'Escreva até 20/03 para a Loja {{prazo}} & $& Cia', 'o valor entra como está, sem ser lido de novo: ' + JSON.stringify(u.erros ?? u.pedido.tarefas[1].pedido));
ok(u.pedido.tarefas.map((t) => t.novelo).join() === 'co,de' && u.pedido.tarefas[1].depende.join() === 't1' && u.pedido.fiscal === 'fi' && u.pedido.tarefas.every((t) => t.estado === 'esperando' && !t.resumo && !t.trabalhos.length), 'plano novo, limpo, com os mesmos donos');
const semCo = [...equipe.filter((x) => x.id !== 'co'), nv('co2', 'corretor'), nv('co3', 'corretor')];
ok(montarReceita(r, { valores: { nome_do_cliente: 'L', prazo: 'x' }, novelos: semCo }).pedido.tarefas[0].novelo === 'co2', 'quem saiu dá lugar a outro do mesmo ofício');
ok(/precisa de um novelo Corretor/.test(montarReceita(r, { valores: { nome_do_cliente: 'L', prazo: 'x' }, novelos: [nv('de', 'despachante')] }).erros.join()), 'sem ninguém do ofício, diz qual falta');
ok(!montarReceita(r, { valores: { nome_do_cliente: 'L', prazo: 'x' }, novelos: [nv('co', 'corretor'), nv('de', 'despachante')] }).pedido.fiscal, 'sem Fiscal na equipe, segue sem ele');
const igual = normReceita({ ...r, tarefas: [1, 2, 3, 4].map((i) => ({ ...r.tarefas[1], id: 't' + i, oficio: 'corretor', novelo: undefined, depende: [] })) });
ok(montarReceita(igual, { valores: { nome_do_cliente: 'L', prazo: 'x' }, novelos: semCo }).pedido.tarefas.map((t) => t.novelo).join() === 'co2,co3,co2,co3', 'divide entre quem é do mesmo ofício');

/* Contas e arquivo estragado */
const a = receitaAprovada(receitaAprovada(r, 10000), 90000);
ok(a.aprovadas === 3 && gastoDaReceita(a) === 42000 && gastoDaReceita({ ...r, gastos: [] }) === null, 'previsão é o meio do que já se mediu; sem medida, não chuta');
ok(receitaAprovada({ ...r, gastos: Array(20).fill(1) }, 5).gastos.length === 20, 'guarda só as últimas medidas');
ok([null, 5, {}, { id: 'a', nome: 'b', objetivo: 'c', tarefas: [] }, { id: 'a', nome: 'b', objetivo: 'c', tarefas: [{ id: 'x' }] }].every((x) => normReceita(x) === null), 'arquivo estragado não vira receita');
ok(chaveCampo('  Público-alvo Ç ') === 'publico_alvo_c' && preencher('{{ Público-alvo ç }}/{{x}}', { publico_alvo_c: 'A' }) === 'A/(não informado)', 'chave sem acento');
ok(normReceita({ ...r, campos: [] }).campos.length === 2, 'campo citado nunca some da lista');

/* As prontas */
const todos = OFICIOS.filter((o) => o.pronto).map((o) => nv(o.id, o.id));
ok(RECEITAS_PRONTAS.length === 6 && new Set(RECEITAS_PRONTAS.map((x) => x.id)).size === 6, 'seis prontas, sem repetir');
for (const x of RECEITAS_PRONTAS) {
  const m = montarReceita(x, { valores: Object.fromEntries(x.campos.map((c) => [c.chave, c.exemplo])), novelos: todos });
  ok(m.ok, `${x.nome}: ${m.erros}`);
  ok(x.origem === 'trama' && x.aprovadas === 0 && !x.gastos.length && x.campos.every((c) => c.exemplo && c.nome !== c.chave), `${x.nome}: campos com nome e exemplo, sem número inventado`);
  ok(m.ok && !/\{\{|não informado\)/.test(JSON.stringify(m.pedido)) && m.pedido.tarefas.every((t) => t.conferir.length && t.pronto), `${x.nome}: preenchida por inteiro e com conferência`);
  ok(!/[!—]/.test(JSON.stringify(x)), `${x.nome}: na voz da casa`);
}
console.log(ruim ? `${ruim} de ${n} falharam` : `${n} verificações ok`);
process.exit(ruim ? 1 : 0);
