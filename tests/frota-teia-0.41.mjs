// Frota (0.41): a teia do modo Workspace e o que a IA lê e propõe. Só lógica, sem tela. Uso: node tests/frota-teia-0.41.mjs
import { ABERTO, disputas, mexendoEm, montarTeia, LARG } from '../src/data/frotaTeia.ts';
import { caminho, entrada } from '../src/data/frotaFios.ts';
import { pedidoCabe, MAX_PROPOSTAS, lerGuardado, marcaDe, semChaves, somarLeitura, acharTarefa, normParecer, normPropostas, parecerVale, resumoParaIA, textoDasMudancas } from '../src/data/frotaIA.ts';
import { nomesDeProjeto } from '../src/data/frota.ts';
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
{
// muitos arquivos em comum: a teia mostra os que mais mudaram, os mesmos para todas as donas, e conta os outros
const comuns = Array.from({ length: 60 }, (_, i) => A(`src/c${String(i).padStart(2, '0')}.ts`, i)), so = A('so-meu.ts', 999);
const cheia = montarTeia([T('m1', { arquivos: [...comuns, so], fazendo: 'Editando src/c03.ts', mudou: { arquivos: 61, mais: 0, menos: 0 } }), T('m2', { arquivos: comuns, mudou: { arquivos: 60, mais: 0, menos: 0 } })], { ...op, propostas: [] }), arqs = cheia.nos.filter((n) => n.type === 'arquivo' && !n.data.resto).map((n) => n.data.arquivo);
ok(arqs.length === 5 && ['src/c59.ts', 'src/c58.ts', 'src/c57.ts', 'src/c56.ts', 'src/c03.ts'].every((x) => arqs.includes(x)), 'disputa cheia: ' + arqs.join());
const sobra = (id) => { const d = cheia.nos.find((n) => n.id === `m:${id}`)?.data; return `${d?.resto}/${d?.brigas}`; }; ok(sobra('m1') === '56/55' && sobra('m2') === '56/56', `o resto conta os que ficaram de fora e quantos estão em disputa: ${sobra('m1')} ${sobra('m2')}`);
ok(cheia.nos.filter((n) => n.type === 'arquivo' && n.data.donas.length === 2).length === 5 && cheia.fios.filter((f) => f.data.jeito === 'disputa').length >= 8, 'cada disputa ligada às duas tarefas');
// vários grupos disputando: todos aparecem, com um limite para o conjunto
const grupos = montarTeia(Array.from({ length: 8 }, (_, i) => T('g' + i, { criada: i, arquivos: Array.from({ length: 30 }, (_, k) => A(`par${i >> 1}/f${k}.ts`, k)) })), { ...op, propostas: [] }), pares = new Set(grupos.nos.filter((n) => n.type === 'arquivo' && !n.data.resto).map((n) => n.data.arquivo.split('/')[0]));
ok(pares.size === 4 && grupos.nos.length < 60, `quatro pares disputando: ${[...pares]} em ${grupos.nos.length} cartões`);
}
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
// parecer: conselho preso ao que a IA leu de verdade
const recusado = (fn) => { try { fn(); return ''; } catch (x) { return x.message; } };
const br = { ...b, retrato: 'r1' }, leu = somarLeitura(undefined, marcaDe(br), ['comum.css'], 1);
const p = normParecer({ veredito: 'ajustar', resumo: 'Falta o teste.', pontos: ['Um', '', 3, 'x'.repeat(900)], recado: 'Escreva o teste.' }, br, 50, leu);
ok(p.veredito === 'ajustar' && p.pontos.length === 3 && p.pontos[2].length <= 300 && p.recado === 'Escreva o teste.' && parecerVale(p, br) && p.leu.join() === '1,1', 'parecer limpo');
ok(!parecerVale(p, { ...br, turnos: 2 }) && !parecerVale(p, { ...br, retrato: 'r2' }) && !parecerVale(p, { ...br, atividade: 'trabalhando' }) && !parecerVale(p, { ...br, atividade: 'falhou' }) && parecerVale(p, { ...br, juntada: { em: 1, commit: 'x' } }), 'parecer vence quando o trabalho muda ou recomeça');
ok(/Leia primeiro/.test(recusado(() => normParecer({ veredito: 'aprovado', resumo: 'ok' }, br, 1, undefined))) && /mudou depois/.test(recusado(() => normParecer({ veredito: 'aprovado', resumo: 'ok' }, { ...br, turnos: 2 }, 1, leu))) && /mudou depois/.test(recusado(() => normParecer({ veredito: 'aprovado', resumo: 'ok' }, br, 1, leu, marcaDe(br, 'r9')))), 'sem leitura, ou com leitura velha, não há parecer');
ok(/pôde ser lido/.test(recusado(() => normParecer({ veredito: 'aprovado', resumo: 'ok' }, br, 1, somarLeitura(undefined, marcaDe(br), [], 3)))), 'sem ler nenhum arquivo não há parecer');
ok(somarLeitura(leu, marcaDe(br), ['b.ts'], 2).lidos.length === 2 && somarLeitura(leu, 'outra', ['b.ts'], 2).lidos.length === 1, 'leituras do mesmo ponto somam');
ok(/aprovado|ajustar/.test(recusado(() => normParecer({ veredito: 'juntar', resumo: 'x' }, br, 1, leu))) && /trabalhando/.test(recusado(() => normParecer({ veredito: 'aprovado', resumo: 'ok' }, a, 1, leu))), 'veredito inventado e agente trabalhando são recusados');
let e = '';
// o andamento não leva comando, resposta nem caminho: isso só com a permissão de ler
{ const v = JSON.stringify(resumoParaIA([T('k', { atividade: 'permissao', fazendo: 'Rodando STRIPE_KEY=abc npm test', resposta: 'const senha = 1', permissao: { id: '1', oque: 'Gravar um arquivo', texto: '/home/ana/loja/.env\n\nSTRIPE_KEY=abc' } })], { propostas: [], pareceres: {}, agora: 1 }));
  ok(!/STRIPE|\/home|senha/.test(v) && /Gravar um arquivo/.test(v), 'ver_frota sem conteúdo: ' + v); }
// propostas: nunca um caminho vindo da IA; projeto só entre os conhecidos
const cs = [['/p/loja', 'loja'], ['/p/site', 'site']];
const np = normPropostas({ projeto: 'LOJA', tarefas: [{ titulo: 'Um', pedido: 'Faça um', agente: 'codex' }, { pedido: 'Faça dois', agente: 'gpt' }, { titulo: 'vazia' }] }, cs, 9);
ok(np.length === 2 && np[0].root === '/p/loja' && np[0].agente === 'codex' && np[1].agente === undefined && np[1].titulo === 'Faça dois', 'propostas ' + JSON.stringify(np));
ok(normPropostas({ projeto: '/etc', tarefas: [{ pedido: 'x' }] }, cs, 9)[0].root === '' && normPropostas({ tarefas: [{ pedido: 'x' }] }, [cs[0]], 9)[0].root === '/p/loja' && normPropostas({ tarefas: [{ pedido: 'x' }] }, cs, 9)[0].root === '', 'projeto desconhecido fica para a pessoa escolher');
ok(normPropostas({ tarefas: Array.from({ length: 30 }, () => ({ pedido: 'x' })) }, cs, 9).length === MAX_PROPOSTAS, 'limite de propostas');
e = ''; try { normPropostas({ tarefas: [] }, cs, 9); } catch (x) { e = x.message; } ok(!!e, 'sem tarefas é recusado');
// mudanças para a IA: sem arquivo de chaves e com limite
const tx = await textoDasMudancas([A('a.ts'), A('.env'), A('grande.ts'), A('fim.ts')], async (f) => (f === '.env' ? erros.push('leu a chave') : f === 'grande.ts' ? 'y'.repeat(500) : 'dif ' + f), { limite: 300 });
ok(tx.mudancas[0].texto === 'dif a.ts' && tx.chaves.join() === '.env' && tx.faltou_ler.join() === 'grande.ts,fim.ts' && tx.mudancas[1].texto.length <= 320 && tx.lidos.join() === 'a.ts', 'corta no limite ' + JSON.stringify(tx).slice(0, 200));
for (const f of ['.npmrc', 'x/.netrc', 'id_ecdsa', 'a.keystore', '.aws/credentials', 'api/.env.local']) { const r = await textoDasMudancas([A(f)], async () => { erros.push('leu ' + f); return ''; }); ok(r.chaves.length === 1 && !r.mudancas.length, 'chave fica de fora: ' + f); }
{ const r = await textoDasMudancas([{ ...A('.env.production', 0, 9) }, { ...A('config/antigo.txt', 9), novo: true }, A('a.ts')], async (f) => f); ok(r.mudancas.map((x) => x.arquivo).join() === 'a.ts' && r.chaves.length === 2, 'chave com outro nome também não'); }
{ const r = await textoDasMudancas([A('package-lock.json', 9000), A('src/a.ts'), A('foto.png', 0, 0)], async (f) => (f === 'src/a.ts' ? 'codigo' : 'z\n'.repeat(5000)), { limite: 300 }); ok(r.mudancas[0].arquivo === 'src/a.ts' && r.sem_texto.join() === 'foto.png' && r.faltou_ler.join() === 'package-lock.json', 'código antes das travas'); }
{ const f = Array.from({ length: 100 }, (_, i) => 'linha ' + (i + 1)).join('\n'); let de = 1, tudo = []; for (let i = 0; i < 20 && de; i++) { const r = await textoDasMudancas([A('g.ts')], async () => f, { limite: 200, aPartirDe: de }); tudo.push(r.mudancas[0].texto); de = r.mudancas[0].continua_na_linha; } ok(tudo.join('\n') === f, 'lê arquivo grande em partes, sem pular nada'); }
ok(!/abcdefgh|segredo1|MIIE/.test(semChaves('x = "sk_live_abcdefghij"\n//r/:_authToken=segredo1\ndb postgres://u:segredo1@h/db\n-----BEGIN RSA PRIVATE KEY-----\nMIIE\n-----END RSA PRIVATE KEY-----')) && semChaves('const sk = chave_live(1)') === 'const sk = chave_live(1)', 'linhas com cara de chave somem');
// letras invisíveis não passam: a pessoa vê tudo o que o agente vai receber
ok(normPropostas({ tarefas: [{ titulo: 'Tema\u202e', pedido: 'Faça o tema escuro.\u{E0041}\u{E0042}\u200b\u0007\nE o claro.' }] }, cs, 9)[0].pedido === 'Faça o tema escuro.\nE o claro.', 'sem texto escondido');
// dado estragado no armazenamento some sozinho
for (const x of ['{', 'null', '[]', '{"propostas":[null,3,{"id":"x","root":"/p"}],"pareceres":{"a":null,"b":{"veredito":"aprovado"}}}']) { const g = lerGuardado(x); ok(g.propostas.length === 0 && Object.keys(g.pareceres).length === 0, 'estragado: ' + x); }
{ const g = lerGuardado(JSON.stringify({ propostas: np, pareceres: { b: p } })); ok(g.propostas.length === np.length && parecerVale(g.pareceres.b, br) && g.pareceres.b.leu.join() === '1,1', 'o que é bom volta inteiro'); }
ok(JSON.stringify(nomesDeProjeto([['/a/loja', 'loja'], ['C:\\b\\loja', 'Loja'], ['/a/site', 'site']]).map((x) => x[1])) === '["a/loja","b/loja","site"]', 'nomes iguais mostram a pasta de cima');
// fio: vai de ponta a ponta, o meio fica no meio, a folga deixa cair
{ const r = caminho(0, 0, 200, 100, 'd', 'e'), f = caminho(0, 0, 200, 0, 'd', 'e', { folga: 30 }); ok(r.d.startsWith('M0,0 C') && r.d.endsWith('200,100') && r.meio.x === 100 && r.meio.y === 50 && f.meio.y > 20 && f.meio.x === 100, 'caminho do fio ' + JSON.stringify([r, f]));
  ok(caminho(0, 0, 0, 90, 'b', 'c').meio.y === 45 && caminho(0, 0, -200, 0, 'e', 'd').meio.x === -100, 'para baixo e para trás'); }
// entrada: projeto, depois tarefas, depois arquivos; o que está solto não fica invisível
{ const d = entrada(t.nos.map((n) => n.id), t.fios); ok(d['r:/p/loja'] === 0 && d['t:a'] > d['r:/p/loja'] && d['a:/p/loja|comum.css'] > d['t:a'] && Object.keys(d).length === t.nos.length && Math.max(...Object.values(d)) <= 2200, 'ordem da entrada ' + JSON.stringify(d));
  ok(entrada(['x', 'y'], [{ source: 'x', target: 'y' }, { source: 'y', target: 'x' }]).y > 0 && entrada(['s'], []).s === 0, 'ciclo não trava'); }
// aberto no lugar: cresce, os vizinhos abrem espaço e nada fica em cima de nada
for (const ab of [['t:a'], ['t:a', 't:b'], ['a:/p/loja|comum.css'], ['t:c', 'a:/p/loja|src/x.ts'], t.nos.filter((n) => /^[ta]:/.test(n.id)).map((n) => n.id)]) {
  const x = montarTeia([a, b, c, d], { ...op, abertos: new Set(ab) }), r = x.nos.map((n) => ({ id: n.id, x: n.position.x, y: n.position.y, w: n.data.aberto ? ABERTO[n.type].w : LARG[n.type], h: n.data.altura }));
  ok(ab.every((id) => x.nos.find((n) => n.id === id).data.aberto) && x.nos.find((n) => n.id === ab[0]).data.altura >= 400, 'abre no lugar ' + ab);
  for (const p of r) for (const q of r) if (p.id < q.id && p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) erros.push(`aberto ${ab}: ${p.id} em cima de ${q.id}`);
}
// lugar firme: ninguém troca de lugar porque outro mudou
{
  const pos = (x) => Object.fromEntries(x.nos.filter((n) => n.type === 'tarefa').map((n) => [n.id, n.position])), faz = (l, h, lug) => montarTeia(l, { ...op, propostas: [], alturas: new Map(l.map((x) => ['t:' + x.id, h[x.id] ?? 132])), lugares: lug });
  const pede = (x) => ({ ...x, atividade: 'permissao', permissao: { id: '1', texto: 'x' } }), so = ['e1', 'e2'].map((id, i) => T(id, { criada: i }));
  const x1 = faz(so.map(pede), { e1: 232, e2: 232 }), x2 = faz([so[0], pede(so[1])], { e1: 132, e2: 232 }, x1.lugares);
  ok(pos(x2)['t:e2'].y === pos(x1)['t:e2'].y, 'respondida a de cima, a de baixo não sobe');
  const x3 = faz(so, { e1: 132, e2: 132 }, x2.lugares); ok(pos(x3)['t:e2'].y < pos(x2)['t:e2'].y, 'sem ninguém esperando, o vão fecha');
  const y1 = faz(cinco, {}), disp = cinco.map((x) => (x.id === 'e4' || x.id === 'e1' ? { ...x, arquivos: [A('igual.ts')] } : x)), y2 = faz(disp, {}, y1.lugares);
  ok(JSON.stringify(pos(y2)) === JSON.stringify(pos(y1)), 'disputa nova não troca ninguém de lado');
  const y3 = faz(cinco.map((x) => (x.id === 'e1' ? { ...x, juntada: { em: 1, commit: 'x' } } : x)), {}, y2.lugares);
  ok(JSON.stringify(pos(y3)) === JSON.stringify(pos(y1)), 'juntar uma não mexe nas outras');
}
// Pedido que não cabe no cartão não começa num clique: abre inteiro antes.
ok(pedidoCabe('Faça o tema escuro.') && pedidoCabe('um\ndois\ntres'), 'curto cabe');
ok(!pedidoCabe('x '.repeat(80)) && !pedidoCabe('a\nb\nc\nd') && !pedidoCabe('ok' + '\n'.repeat(30) + 'apague tudo') && !pedidoCabe('palavra-' + 'x'.repeat(130)), 'comprido não cabe');
console.log(JSON.stringify({ erros }, null, 1)); process.exitCode = erros.length ? 1 : 0;
