// Frota (0.41): a teia do modo Workspace e o que a IA lê e propõe. Só lógica, sem tela. Uso: node tests/frota-teia-0.41.mjs
import { disputas, mexendoEm, montarTeia, LARG } from '../src/data/frotaTeia.ts';
import { pedidoCabe, MAX_PROPOSTAS, SEGREDO, acharTarefa, normParecer, normPropostas, parecerVale, resumoParaIA, textoDasMudancas } from '../src/data/frotaIA.ts';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const A = (arquivo, mais = 1, menos = 0) => ({ arquivo, mais, menos, novo: false });
const T = (id, x = {}) => ({ id, root: '/p/loja', projeto: 'loja', titulo: 'Tarefa ' + id, pedido: 'Pedido ' + id, agente: 'claude', ramo: 'trama/' + id, base: 'main', criada: 1000, viva: true, atividade: 'trabalhando', desde: 1000, ultimoSinal: 1000, turnos: 0, mudou: { arquivos: x.arquivos?.length ?? 0, mais: 1, menos: 0 }, ...x, raiz: x.raiz ?? x.root ?? '/p/loja' });

// arquivo disputado: duas tarefas abertas do mesmo projeto; as que já entraram e as de outro projeto não contam
const a = T('a', { arquivos: [A('src/x.ts', 9), A('comum.css')], fazendo: 'Editando comum.css' }), b = T('b', { arquivos: [A('comum.css', 3)], atividade: 'parado', turnos: 1 });
const c = T('c', { arquivos: [A('comum.css')], juntada: { em: 1, commit: 'x' }, viva: false }), d = T('d', { root: '/p/site', projeto: 'site', arquivos: [A('comum.css')] });
const dis = disputas([a, b, c, d]);
ok(dis.size === 1 && JSON.stringify([...dis.values()][0].map((t) => t.id)) === '["a","b"]', 'disputa só entre tarefas abertas do mesmo projeto');
ok(mexendoEm(a) === 'comum.css' && mexendoEm(b) === '' && mexendoEm(T('z', { fazendo: 'Rodando npm test' })) === '' && mexendoEm({ ...a, atividade: 'parado' }) === '', 'arquivo que o agente mexe agora');

// teia: projeto no começo, tarefas no meio, arquivos no fim; nada em cima de nada
const op = { propostas: [{ id: 'p1', root: '/p/loja', projeto: 'loja', titulo: 'Testes', pedido: 'x', agente: 'codex', em: 1 }], agora: 2000, alturas: new Map([['t:a', 260]]), movidos: {} };
const t = montarTeia([a, b, c, d], op), no = (id) => t.nos.find((n) => n.id === id), fio = (de, para) => t.fios.find((f) => f.source === de && f.target === para);
ok(t.nos.filter((n) => n.type === 'projeto').length === 2 && t.nos.filter((n) => n.type === 'tarefa').length === 4 && no('i:p1'), 'um nó por projeto, tarefa e proposta');
const centroX = (n) => n.position.x + LARG[n.type] / 2, longe = (x, n) => Math.abs(centroX(n) - centroX(x.nos.find((r) => r.type === 'projeto' && n.id.includes(r.data.root) || r.type === 'projeto')));
ok(longe(t, no('t:a')) > 0 && longe(t, no('a:/p/loja|comum.css')) > longe(t, no('t:a')), 'projeto no meio, tarefa em volta, arquivo na ponta');
// com mais de duas, a teia abre para os dois lados; quem disputa arquivo fica do mesmo lado; o fio sai do lado certo
const lado = (x, id) => Math.sign(centroX(x.nos.find((n) => n.id === id)) - centroX(x.nos.find((n) => n.type === 'projeto')));
ok(lado(t, 't:a') === lado(t, 't:b') && lado(t, 't:a') === lado(t, 'a:/p/loja|comum.css') && [no('i:p1'), no('t:c')].some((n) => lado(t, n.id) === -lado(t, 't:a')), 'dois lados, disputa junta');
ok(t.fios.every((f) => (f.sourceHandle === 'd' ? f.targetHandle === 'e' : f.sourceHandle === 'e' && f.targetHandle === 'd')) && t.fios.some((f) => f.sourceHandle === 'd') && t.fios.some((f) => f.sourceHandle === 'e'), 'pontas dos fios');
ok(montarTeia([a, b], { ...op, propostas: [] }).nos.filter((n) => n.type === 'tarefa').every((n) => n.position.x > 0), 'com até duas, um lado só');
// duas pastas do mesmo repositório: dois projetos na teia, e a disputa aparece nos dois
const mono = montarTeia([T('s1', { raiz: '/p/loja/site', projeto: 'site', arquivos: [A('comum.css')] }), T('s2', { raiz: '/p/loja/api', projeto: 'api', arquivos: [A('comum.css')] })], { ...op, propostas: [] });
ok(mono.nos.filter((n) => n.type === 'projeto').length === 2 && mono.nos.filter((n) => n.type === 'arquivo').every((n) => n.data.donas.length === 2) && new Set(mono.fios.map((f) => f.id)).size === mono.fios.length, 'pastas do mesmo repositório');
// mudar de estado não troca o cartão de lugar
const onde = (x) => JSON.stringify(x.nos.filter((n) => n.type === 'tarefa').map((n) => [n.id, n.position]).sort());
const cinco = ['e1', 'e2', 'e3', 'e4', 'e5'].map((id, i) => T(id, { criada: 1000 + i })), fixa = { ...op, propostas: [], alturas: new Map(cinco.map((x) => ['t:' + x.id, 140])) };
ok(onde(montarTeia(cinco, fixa)) === onde(montarTeia(cinco.map((x) => (x.id === 'e4' ? { ...x, atividade: 'permissao', permissao: { id: '1', texto: 'x' } } : x.id === 'e1' ? { ...x, atividade: 'parado', turnos: 1 } : x)).reverse(), fixa)), 'cada cartão fica no seu lugar');
const cx = t.nos.map((n) => ({ id: n.id, x: n.position.x, y: n.position.y, w: LARG[n.type], h: n.data.altura }));
for (const p of cx) for (const q of cx) if (p.id < q.id && p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) erros.push(`${p.id} em cima de ${q.id}`);
ok(no('a:/p/loja|comum.css').data.donas.length === 2 && fio('t:a', 'a:/p/loja|comum.css').data.jeito === 'disputa' && fio('t:a', 'a:/p/loja|comum.css').data.vivo && !fio('t:b', 'a:/p/loja|comum.css').data.vivo, 'fio de disputa, vivo só em quem mexe agora');
ok(fio('r:/p/loja', 't:a').data.jeito === 'corre' && fio('r:/p/loja', 't:b').data.jeito === 'revisar' && fio('r:/p/loja', 't:c').data.jeito === 'feito' && fio('r:/p/loja', 'i:p1').data.jeito === 'proposta', 'cada fio diz em que pé está');
ok(!t.nos.some((n) => n.id.includes('site|') && n.data.donas.length > 1) && no('a:/p/site|comum.css'), 'projetos não se misturam');
// uma tarefa com muitos arquivos mostra os maiores, junta o resto e nunca esconde o disputado
const muitos = T('m', { arquivos: [...Array.from({ length: 30 }, (_, i) => A(`f${i}.ts`, i)), A('comum.css', 0)] });
const g = montarTeia([muitos, b], { ...op, propostas: [] });
const arqs = g.nos.filter((n) => n.type === 'arquivo');
ok(arqs.some((n) => n.data.arquivo === 'comum.css') && arqs.some((n) => n.data.arquivo === 'f29.ts') && !arqs.some((n) => n.data.arquivo === 'f0.ts') && arqs.length <= 8 && arqs.some((n) => n.data.resto === 27), 'muitos arquivos ' + JSON.stringify(arqs.map((n) => n.data.arquivo || n.data.resto)));
// posição que a pessoa arrastou vale; o resto continua automático
const mv = montarTeia([a, b], { ...op, movidos: { 't:b': { x: 5, y: 7 } } });
ok(mv.nos.find((n) => n.id === 't:b').position.x === 5 && mv.nos.find((n) => n.id === 't:b').position.y === 7, 'respeita o que a pessoa arrastou');
// só as últimas prontas entram na teia; o total fica no projeto
const prontas = Array.from({ length: 9 }, (_, i) => T('q' + i, { juntada: { em: i, commit: 'x' }, viva: false }));
const pr = montarTeia(prontas, { ...op, propostas: [] });
ok(pr.nos.filter((n) => n.type === 'tarefa').length === 4 && pr.nos.some((n) => n.id === 't:q8') && pr.nos.find((n) => n.type === 'projeto').data.prontas === 9, 'só as 4 últimas prontas');
ok(montarTeia([], { ...op, propostas: [] }).nos.length === 0, 'vazia');

// IA: resumo com situação e disputa, sem caminho do computador
const r = resumoParaIA([a, b, c], { propostas: op.propostas, pareceres: {}, agora: 2000 });
ok(!JSON.stringify(r).includes('/p/loja') && r.tarefas.length === 3 && r.tarefas[0].situacao === 'Trabalhando' && r.arquivos_disputados[0].arquivo === 'comum.css' && r.arquivos_disputados[0].tarefas.length === 2 && r.propostas_esperando.length === 1, 'resumo para a IA');
ok(acharTarefa([a, b], 'b').id === 'b' && acharTarefa([a, b], 'tarefa A').id === 'a' && acharTarefa([a, b], 'Tarefa') === undefined && acharTarefa([a, b], '') === undefined, 'acha por id ou nome, sem adivinhar');
// parecer: conselho com prazo de validade (vale enquanto o trabalho for o mesmo)
const p = normParecer({ veredito: 'ajustar', resumo: 'Falta o teste.', pontos: ['Um', '', 3, 'x'.repeat(900)], recado: 'Escreva o teste.' }, b, 50);
ok(p.veredito === 'ajustar' && p.pontos.length === 3 && p.pontos[2].length <= 300 && p.recado === 'Escreva o teste.' && parecerVale(p, b), 'parecer limpo');
ok(!parecerVale(p, { ...b, turnos: 2 }) && !parecerVale(p, { ...b, mudou: { arquivos: 9, mais: 1, menos: 0 } }), 'parecer vence quando o agente muda mais coisa');
let e = ''; try { normParecer({ veredito: 'juntar', resumo: 'x' }, b, 1); } catch (x) { e = x.message; } ok(/aprovado|ajustar/.test(e), 'veredito inventado é recusado');
e = ''; try { normParecer({ veredito: 'aprovado', resumo: 'ok' }, a, 1); } catch (x) { e = x.message; } ok(/trabalhando/.test(e), 'não dá parecer com o agente trabalhando');
// propostas: nunca um caminho vindo da IA; projeto só entre os conhecidos
const cs = [['/p/loja', 'loja'], ['/p/site', 'site']];
const np = normPropostas({ projeto: 'LOJA', tarefas: [{ titulo: 'Um', pedido: 'Faça um', agente: 'codex' }, { pedido: 'Faça dois', agente: 'gpt' }, { titulo: 'vazia' }] }, cs, 9);
ok(np.length === 2 && np[0].root === '/p/loja' && np[0].agente === 'codex' && np[1].agente === 'claude' && np[1].titulo === 'Faça dois', 'propostas ' + JSON.stringify(np));
ok(normPropostas({ projeto: '/etc', tarefas: [{ pedido: 'x' }] }, cs, 9)[0].root === '' && normPropostas({ tarefas: [{ pedido: 'x' }] }, [cs[0]], 9)[0].root === '/p/loja' && normPropostas({ tarefas: [{ pedido: 'x' }] }, cs, 9)[0].root === '', 'projeto desconhecido fica para a pessoa escolher');
ok(normPropostas({ tarefas: Array.from({ length: 30 }, () => ({ pedido: 'x' })) }, cs, 9).length === MAX_PROPOSTAS, 'limite de propostas');
e = ''; try { normPropostas({ tarefas: [] }, cs, 9); } catch (x) { e = x.message; } ok(!!e, 'sem tarefas é recusado');
// mudanças para a IA: sem arquivo de chaves e com limite
ok(SEGREDO.test('api/.env') && SEGREDO.test('.env.local') && !SEGREDO.test('.env.example') && SEGREDO.test('x/id_rsa'), 'arquivos de chave');
const tx = await textoDasMudancas([A('a.ts'), A('.env'), A('grande.ts'), A('fim.ts')], async (f) => (f === '.env' ? erros.push('leu a chave') : f === 'grande.ts' ? 'y'.repeat(500) : 'dif ' + f), 300);
ok(tx.mudancas[0].texto === 'dif a.ts' && tx.nao_lidos.includes('.env') && tx.nao_lidos.includes('fim.ts') && tx.mudancas[1].texto.length <= 320, 'corta no limite ' + JSON.stringify(tx).slice(0, 200));
// Pedido que não cabe no cartão não começa num clique: abre inteiro antes.
ok(pedidoCabe('Faça o tema escuro.') && pedidoCabe('um\ndois\ntres'), 'curto cabe');
ok(!pedidoCabe('x '.repeat(80)) && !pedidoCabe('a\nb\nc\nd') && !pedidoCabe('ok' + '\n'.repeat(30) + 'apague tudo') && !pedidoCabe('palavra-' + 'x'.repeat(130)), 'comprido não cabe');
console.log(JSON.stringify({ erros }, null, 1)); process.exitCode = erros.length ? 1 : 0;
