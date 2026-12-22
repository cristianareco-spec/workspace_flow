// O que fica guardado (0.42), regras puras: editar receita, abrir o app com trabalho no meio, limpar a lista de trabalhos
// antigos sem partir uma entrega, e quantos novelos cabem no computador.
// node tests/mutirao-guardar-0.42.mjs
import { isDeepStrictEqual as igual } from 'node:util';
import { mudarReceita, normReceita, RECEITAS_PRONTAS, receitaAprovada, todasAsReceitas } from '../src/data/receitas.ts';
import { criarMutirao, normMutirao } from '../src/data/mutirao.ts';
import { aoReabrir } from '../src/data/reabrir.ts';
import { aparar, CONFERINDO } from '../src/data/novelos.ts';
import { normRitual } from '../src/data/rituais.ts';
import { limiteNovelos } from '../src/data/leveza.ts';
let n = 0, ruim = 0;
const ok = (c, m) => { n++; if (!c) { ruim++; console.log('  ✗', m); } };

/* ---------- Receitas prontas e editadas ---------- */
const pr = RECEITAS_PRONTAS[0], minhas = (g) => todasAsReceitas(g).find((r) => r.id === pr.id);
ok(todasAsReceitas([]).length === RECEITAS_PRONTAS.length, 'sem nada guardado: só as prontas');
ok(RECEITAS_PRONTAS.every((r) => igual(JSON.parse(JSON.stringify(normReceita(r))), JSON.parse(JSON.stringify(r)))), 'as prontas passam inteiras pela conferência');
const contada = receitaAprovada(pr, 5000);
ok(minhas([contada]).aprovadas === 1 && minhas([contada]).gastos.join() === '5000' && todasAsReceitas([contada]).length === RECEITAS_PRONTAS.length, 'a conta da pronta aparece, sem duplicar');
ok(minhas([{ ...contada, versao: contada.versao - 1 }]).aprovadas === 0, 'o app mudou a receita pronta: precisa aprovar de novo');
const ed = mudarReceita(contada, { ...contada, tarefas: [{ ...pr.tarefas[0], pedido: 'Do meu jeito' }, ...pr.tarefas.slice(1)] });
ok(ed.origem === 'sua' && ed.versao === pr.versao + 1 && ed.aprovadas === 0 && !ed.gastos.length, 'mudou o plano: vira sua e volta a precisar de aprovação');
ok(minhas([ed]).tarefas[0].pedido === 'Do meu jeito' && todasAsReceitas([ed]).filter((r) => r.id === pr.id).length === 1, 'a sua versão vale no lugar da pronta, uma só');
const nome = mudarReceita(contada, { ...contada, nome: 'Outro nome', aprovadas: 99 });
ok(minhas([nome]).nome === 'Outro nome' && nome.aprovadas === 1 && nome.versao === pr.versao, 'mudar só o nome fica guardado e não perde a aprovação');
ok(igual(mudarReceita(contada, { ...contada }), contada), 'salvar sem mudar nada não muda nada');
ok(minhas([]).nome === pr.nome, 'apagar a sua traz a pronta de volta');
const nov = mudarReceita(contada, { ...contada, tarefas: contada.tarefas.map((t) => ({ ...t, novelo: 'nz' })) });
ok(nov.aprovadas === 1, 'trocar quem faz não muda o plano');

/* ---------- Mutirão no arquivo ---------- */
const mu = { ...criarMutirao({ objetivo: 'Loja', lider: 'nz', participantes: ['nz'], receita: { id: 'r1', versao: 3 }, ritual: 'ri', contexto: 'O card c1' }) };
ok(igual(normMutirao(JSON.parse(JSON.stringify(mu))).receita, { id: 'r1', versao: 3 }) && normMutirao(mu).contexto === 'O card c1' && normMutirao(mu).ritual === 'ri', 'receita, ritual e contexto voltam do arquivo');
ok(normMutirao({ ...mu, receita: 'r1' }).receita === undefined, 'receita ilegível some, sem derrubar o mutirão');

// Conferir de novo o que já foi conferido não muda nada (senão o arquivo muda a cada abertura).
const comEspaco = 'a'.repeat(299) + ' bcd';
const rt = normRitual({ id: 'ri', nome: 'R', espaco: 'eq', gatilho: { tipo: 'hora', dias: [1], hora: '09:00' }, faz: { objetivo: 'x', lider: 'nz' }, historico: [{ em: 1, o: 'pulou', texto: comEspaco }] });
ok(igual(normRitual(rt), rt) && !/ $/.test(rt.historico[0].texto), 'ritual: conferir duas vezes dá no mesmo');
const rr = normReceita({ ...pr, id: 'x', nome: 'a'.repeat(79) + ' bcd' });
ok(igual(JSON.stringify(normReceita(rr)), JSON.stringify(rr)) && !/ $/.test(rr.nome), 'receita: conferir duas vezes dá no mesmo');
const mm = normMutirao({ ...mu, objetivo: 'b'.repeat(3999) + ' cde', contexto: 'c'.repeat(999) + ' d', leuDeFora: true });
ok(igual(normMutirao(mm), mm) && mm.leuDeFora === true, 'mutirão: conferir duas vezes dá no mesmo');

/* ---------- Abrir com trabalho no meio ---------- */
const reg = { eq: { nos: { a: { antes: null, depois: {} } }, ars: {} } };
const T = (id, x = {}) => ({ id, novelo: 'nz', espaco: 'eq', pedido: id, status: 'concluido', inicio: 1, passos: [], reg: {}, usados: { passos: 0, tokens: 0 }, ...x });
const abre = (...t) => Object.fromEntries(aoReabrir(t, 99).map((x) => [x.id, x]));
let r = abre(T('a', { status: 'rodando' }), T('b', { status: 'rodando', reg }), T('c', { status: 'esperando', pergunta: { texto: '?' } }), T('d', { status: 'concluido' }));
ok(r.a.status === 'parado' && r.a.fim === 99 && r.b.status === 'revisao' && r.c.status === 'parado' && !r.c.pergunta, 'trabalho comum não volta sozinho');
ok(r.d.status === 'concluido' && r.d.fim === undefined, 'o que já acabou fica como estava');
ok(r.b.acabou === 'fechou' && r.a.acabou === undefined && r.d.acabou === undefined, 'o que ficou para revisar sabe que o app fechou no meio: ' + r.b.acabou);
r = abre(T('a', { status: 'rodando' }), T('b', { pai: 'a' }), T('c', { pai: 'b', reg }));
ok(r.a.status === 'revisao', 'só o ajudante do ajudante mudou o quadro: ainda dá para revisar e desfazer');
r = abre(T('a', { status: 'rodando' }), T('f', { pai: 'a', fiscal: true, reg }));
ok(r.a.status === 'parado', 'o Fiscal não conta como mudança');
r = abre(T('m', { status: 'esperando', mutirao: { ...mu, fase: 'rodando' }, pergunta: { texto: 'x' } }), T('t', { pai: 'm', status: 'rodando', reg }));
ok(r.m.status === 'esperando' && r.m.mutirao.fase === 'rodando' && r.t.status === 'revisao' && r.t.reg === reg, 'mutirão aberto fica para o motor continuar, e a tentativa guarda o registro');
r = abre(T('m', { status: 'rodando', mutirao: { lixo: 1 } }));
ok(!r.m.mutirao && r.m.status === 'parado', 'plano ilegível: sobra um trabalho comum');
r = abre(T('p', { status: 'revisao', parecer: { ok: true, texto: CONFERINDO } }));
ok(!r.p.parecer.ok && /antes do Fiscal terminar/.test(r.p.parecer.texto), 'parecer pela metade não aprova nada');

/* ---------- Limpar os antigos ---------- */
const entrega = (id, inicio, filhos, x = {}) => [T(id, { inicio, reg, regTudo: reg, ...x }), ...Array.from({ length: filhos }, (_, i) => T(id + '-' + i, { inicio: inicio + 1 + i, pai: id, reg }))];
const muitas = Array.from({ length: 30 }, (_, i) => entrega('e' + i, (i + 1) * 100, 3)).flat();
let a = aparar(muitas);
const inteiras = (l) => { const m = {}; for (const t of l) { const k = t.id.split('-')[0]; m[k] = (m[k] ?? 0) + 1; } return m; };
ok(a.length === 80 && Object.values(inteiras(a)).every((k) => k === 4), 'nunca sobra meia entrega: ' + JSON.stringify(inteiras(a)));
ok(a.some((t) => t.id === 'e29') && !a.some((t) => t.id === 'e0'), 'saem as mais antigas');
ok(a.filter((t) => t.regTudo).length === 12 && a.filter((t) => Object.keys(t.reg).length).length === 48, 'o registro para desfazer fica nas 12 mais novas');
a = aparar([...muitas, ...entrega('velha', 1, 5, { status: 'esperando' })]);
ok(a.filter((t) => t.id.startsWith('velha')).length === 6 && a.find((t) => t.id === 'velha').regTudo, 'a que ainda trabalha nunca sai, por mais antiga que seja');
a = aparar([...muitas, ...entrega('rev', 1550, 1, { status: 'revisao' })]);
ok(a.find((t) => t.id === 'rev')?.regTudo && Object.keys(a.find((t) => t.id === 'rev-0').reg).length, 'a que espera revisão guarda o registro inteiro');
// Três mutirões grandes não apagam o que ainda espera a pessoa, nem o que é pequeno e cabe.
a = aparar([...entrega('g1', 900, 27), ...entrega('g2', 800, 27), ...entrega('g3', 700, 27), ...entrega('rv', 600, 1, { status: 'revisao' }), ...entrega('pq', 500, 1)]);
ok(a.filter((t) => t.id.startsWith('rv')).length === 2 && a.find((t) => t.id === 'rv').regTudo, 'a entrega em revisão nunca some da lista');
ok(a.filter((t) => t.id.startsWith('pq')).length === 2 && !a.some((t) => t.id.startsWith('g3')), 'só sai a que não cabe: ' + JSON.stringify(inteiras(a)));
ok(aparar(entrega('grande', 5, 120)).length === 121, 'uma entrega maior que o limite fica inteira');

/* ---------- Quantos cabem ---------- */
const L = (leve, memoriaAlta, memoriaGB, nucleos) => limiteNovelos({ leve, memoriaAlta, memoriaGB, nucleos });
ok(L(true, false, 32, 16) === 1 && L(false, true, 32, 16) === 1, 'modo leve ou memória alta: um por vez');
ok(L(false, false, 16, 8) === 3 && L(false, false, 6, 8) === 2 && L(false, false, undefined, undefined) === 2, 'forte 3, comum 2, na dúvida 2');

console.log(ruim ? `${ruim} de ${n} falharam` : `${n} verificações ok`);
process.exit(ruim ? 1 : 0);
