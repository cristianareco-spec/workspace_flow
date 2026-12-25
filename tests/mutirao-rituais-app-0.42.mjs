// Receitas e rituais no app (0.42): guardar um mutirão aprovado como receita, usar com outro cliente sem gastar IA no plano,
// um card que entra na fase dispara sozinho, card movido por ritual não dispara de novo, fechar e abrir não repete,
// ronda e hora, receita editada volta a perguntar e a IA do chat chamando um mutirão.
// Uso: npx vite --port 5174 &  VITE_URL=http://localhost:5174 node tests/mutirao-rituais-app-0.42.mjs
import { abrir, URL0 } from './util-mutirao.mjs';
const { p, ok, ligar, roteiro, espera, chamar, raiz, chats, montar, fim } = await abrir();
await montar();
const maisLigar = async () => { await ligar(); await p.evaluate(async () => { const [r, d, t] = await Promise.all(['/src/ai/rituais.ts', '/src/data/receitas.ts', '/src/ai/tools.ts'].map((x) => import(/* @vite-ignore */ x))); Object.assign(window, { R: r, RC: d, TL: t }); }); };
await maisLigar();
const st = (f, a) => p.evaluate(`(${f})(window.S.getState(), ${JSON.stringify(a ?? null)})`);
const passar = (agora) => p.evaluate((x) => window.R.passarRituais(x ?? undefined), agora);
const doRitual = (r) => st((s, r) => s.trabalhos.filter((t) => t.mutirao?.ritual === r).map((t) => ({ id: t.id, status: t.status, pedido: t.pedido, fase: t.mutirao.fase, contexto: t.mutirao.contexto })), r);

// O quadro ganha um pipe com duas fases.
await st((s) => { const b = s.boards.eq, props = [{ id: 'valor', nome: 'Valor', tipo: 'texto' }]; s.replaceBoard('eq', { nodes: [...b.nodes, ...['Lead', 'Proposta'].map((f, i) => ({ id: 'fase' + i, type: 'pipe', position: { x: 400 + i * 340, y: 0 }, width: 300, height: 600, data: { pipe: 'Vendas', fase: f, props } }))], edges: b.edges }); });
await roteiro(function (c) {
  const nota = (t) => ['criar_elementos', { espaco_id: 'eq', elementos: [{ tipo: 'nota', texto: t }] }];
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Resumo de Padaria da Ana', pedido: 'Escreva o resumo de Padaria da Ana na fase Lead (id fase0)', novelo_id: 'nz', conferir: [{ o_que: 'texto', contem: 'Padaria da Ana' }] }] }]] } : { texto: 'ok' };
  if (c.papel === 'fiscal') return c.volta === 1 ? { usa: [['dar_parecer', { aprovado: true, texto: 'Bom.' }]] } : { texto: 'ok' };
  const quem = /resumo de (.+?) na fase/.exec(c.pedido.split('Trabalho:')[1])?.[1] ?? '?';
  // O novelo também põe um card na fase vigiada: não pode virar laço.
  return c.volta === 1 ? { usa: [nota('Resumo: ' + quem), ['criar_card', { espaco_id: 'eq', cards: [{ fase_id: 'fase0', titulo: 'Criado pelo novelo para ' + quem }] }]] } : { texto: 'Pronto.' };
});

/* ---------- 1. Virar receita ---------- */
const id = await chamar({ objetivo: 'Atender Padaria da Ana' });
await espera((id) => window.T(id)?.status === 'esperando', id, 'plano');
await p.evaluate((id) => window.N.responder(id, true), id);
await espera((id) => window.T(id)?.status === 'revisao', id, 'entrega');
const cedo = await p.evaluate((id) => window.M.guardarReceita(id, { nome: 'Resumo' }), id);
ok(!cedo.ok && /Aprove a entrega primeiro/.test(cedo.motivo), 'antes de aprovar não vira receita');
await p.evaluate((id) => window.N.aprovar(id), id);
const g = await p.evaluate((id) => window.M.guardarReceita(id, { nome: 'Resumo do cliente', trocas: [{ texto: 'Padaria da Ana', campo: 'Cliente' }] }), id);
ok(g.ok && g.receita.tarefas[0].pedido === 'Escreva o resumo de {{cliente}} na fase Lead' && (await st((s) => s.receitas.length)) === 1, 'receita guardada, sem o id da fase: ' + JSON.stringify(g));
const rc = g.receita.id;

/* ---------- 2. Usar a receita ---------- */
await p.evaluate(() => { window.__chats = []; });
const semCampo = await p.evaluate((r) => window.M.usarReceita(r, { espaco: 'eq' }), rc);
ok(!semCampo.ok && /Falta preencher: Cliente/.test(semCampo.motivo), 'pede o que falta');
const u = await p.evaluate((r) => window.M.usarReceita(r, { espaco: 'eq', valores: { Cliente: 'Loja do Zeca' } }), rc);
let t = await raiz(u.id);
ok(t.status === 'esperando' && t.pergunta.ferramenta === 'aprovar_plano' && !(await chats()).length, 'plano pronto na hora, sem gastar IA');
await p.evaluate((id) => window.N.responder(id, true), u.id);
await espera((id) => window.T(id)?.status === 'revisao', u.id, 'entrega da receita');
ok((await chats()).every((c) => c.papel === 'tarefa' && /Loja do Zeca/.test(c.pedido)), 'só as tarefas usaram IA, com o cliente novo');
await p.evaluate((id) => window.N.aprovar(id), u.id);
ok((await st((s) => s.receitas[0])).aprovadas === 2 && (await st((s) => s.receitas[0].gastos.length)) === 2, 'aprovar conta para a receita, com o gasto');

/* ---------- 3. Ritual: card entrou na fase ---------- */
const poeCard = (cid, nome, faseId = 'fase0', desde) => st((s, a) => { const b = s.boards.eq; s.replaceBoard('eq', { nodes: [...b.nodes, { id: a[0], type: 'pipecard', parentId: a[2], position: { x: 10, y: 110 }, width: 264, height: 136, data: { title: a[1], desde: a[3] ?? Date.now(), criado: Date.now(), vals: { valor: 'R$ 900' } } }], edges: b.edges }); }, [cid, nome, faseId, desde]);
await poeCard('antigo', 'Já estava', 'fase0', Date.now() - 1000);
await st((s, rc) => s.salvarRitual({ id: 'ri1', nome: 'Lead novo', ligado: true, espaco: 'eq', gatilho: { tipo: 'card', quadro: 'eq', fase: 'fase0', nome: 'Lead' }, faz: { receita: rc, valores: { cliente: '{{card}} ({{valor}})' } }, porDia: 10 }), rc);
await passar();
ok(!(await doRitual('ri1')).length, 'o que já estava na fase não dispara');
await p.waitForTimeout(20);
await poeCard('c1', 'Mercado Sol');
await passar(); await passar();
let ts = await doRitual('ri1');
ok(ts.length === 1 && /Mercado Sol \(R\$ 900\)/.test(ts[0].pedido) && /id c1/.test(ts[0].contexto), 'o card que entrou dispara uma vez, com os dados dele: ' + JSON.stringify(ts));
await espera((id) => window.T(id)?.status === 'revisao', ts[0].id, 'ritual terminou sozinho até a revisão');
ok((await chats()).some((c) => /Este trabalho começou porque um card chegou: "Mercado Sol"/.test(c.pedido) && /não ordem/.test(c.pedido)), 'o novelo sabe qual card foi');
ok((await st((s) => s.boards.eq.nodes.filter((n) => /Criado pelo novelo/.test(n.data.title ?? '') && n.parentId === 'fase0').length)) === 3, 'o novelo pôs cards na mesma fase');
await passar(); await p.evaluate((id) => window.N.aprovar(id), ts[0].id); await passar(); await passar();
ok((await doRitual('ri1')).length === 1, 'card posto por um ritual nunca dispara ritual, nem depois de aprovado');
ok((await st((s) => s.rituais[0].historico.map((h) => h.o).join())) === 'começou,pulou', 'o histórico conta o que fez e o que pulou: ' + (await st((s) => JSON.stringify(s.rituais[0].historico))));

/* ---------- 4. Fechar e abrir não repete ---------- */
await p.evaluate(() => dispatchEvent(new Event('trama:gravar')));
await p.goto(URL0 + '/'); await maisLigar();
await passar();
ok((await doRitual('ri1')).length === 1 && (await st((s) => s.receitas[0].aprovadas)) === 3, 'depois de reabrir, nada se repete e a contagem continua');
// Sozinho, pelo app: sem o teste chamar nada.
await p.waitForTimeout(8500); await poeCard('c2', 'Bar do Lago');
await p.waitForFunction(() => window.S.getState().trabalhos.filter((t) => t.mutirao?.ritual === 'ri1').length === 2, null, { timeout: 9000 }).catch(() => ok(false, 'o app devia ter disparado sozinho'));
ts = await doRitual('ri1');
await espera((id) => window.T(id)?.status === 'revisao', ts.find((x) => /Bar do Lago/.test(x.pedido))?.id ?? '', 'segundo ritual');

/* ---------- 5. Receita mudada, hora e o que sumiu ---------- */
await st((s) => s.salvarReceita({ ...s.receitas[0], tarefas: [{ ...s.receitas[0].tarefas[0], pedido: 'Outra coisa para {{cliente}} na fase Lead' }] }));
ok((await st((s) => [s.receitas[0].aprovadas, s.receitas[0].versao].join())) === '0,2', 'mudou o plano: volta a precisar de aprovação');
await poeCard('c3', 'Oficina Boa'); await passar();
ts = (await doRitual('ri1')).filter((x) => /Oficina Boa/.test(x.pedido));
ok(ts.length === 1 && ts[0].status === 'esperando' && ts[0].fase === 'aprovar', 'com receita mudada, o ritual para na aprovação do plano: ' + JSON.stringify(ts));
await p.evaluate((id) => window.N.pararTrabalho(id), ts[0].id);
const manha = await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 30, 0); return d.getTime(); });
await st((s) => { s.apagarRitual('ri1'); s.salvarRitual({ id: 'ri2', nome: 'Bom dia', ligado: true, espaco: 'eq', gatilho: { tipo: 'hora', dias: [0, 1, 2, 3, 4, 5, 6], hora: '09:00', atraso: 60 }, faz: { objetivo: 'Resumo de {{dia}}', lider: 'nz', participantes: ['nz'] } }); });
await passar(manha - 60000); ok(!(await doRitual('ri2')).length, 'antes da hora não roda');
await passar(manha); await passar(manha + 30000);
ts = await doRitual('ri2');
ok(ts.length === 1 && /Resumo de (.+-feira|sábado|domingo)$/.test(ts[0].pedido), 'na hora marcada roda uma vez: ' + JSON.stringify(ts));
await espera((id) => window.T(id)?.status === 'esperando', ts[0].id, 'só com objetivo, para no plano');
await st((s) => s.demitirNovelo('nz'));
await passar(manha + 86400000);
ok((await doRitual('ri2')).length === 1 && /dispensado/.test(await st((s) => s.rituais[0].historico.at(-1).texto)), 'quem liderava saiu: não roda e conta o motivo');

/* ---------- 6. A IA do chat chama ---------- */
const usa = (args) => p.evaluate(async (a) => { try { return await window.TL.runTool('chamar_mutirao', a, 'chat'); } catch (e) { return { erro: String(e.message ?? e) }; } }, args);
ok(/Já existe um plano/.test((await usa({ espaco_id: 'eq', objetivo: 'x' })).erro), 'não empilha planos no mesmo espaço');
await p.evaluate((id) => window.N.pararTrabalho(id), ts[0].id);
ok(/As que existem: .*Resumo do cliente \(preencher: Cliente\).*Resumo da semana/.test((await usa({ espaco_id: 'eq', receita: 'nada' })).erro), 'receita que não existe: diz quais há');
const pr = await usa({ espaco_id: 'eq', receita: 'resumo da SEMANA' });
ok(pr.output?.tarefas?.length === 2 && /só anda depois que a pessoa aprovar/.test(pr.output.aviso) && (await raiz(pr.output.trabalho_id)).status === 'esperando', 'receita pronta pelo nome, esperando a pessoa: ' + JSON.stringify(pr));
await fim();
