// O plano e a decisão no card do mutirão (0.42): nada do que a pessoa escreveu se perde, plano jogado fora não começa
// sozinho, clique duplo não decide a pergunta seguinte, a revisão conta o que faltou e espaço apagado não deixa resto.
// Só a IA é um roteiro deste teste (não gasta nada).
// Uso: npx vite --port 5174 &  VITE_URL=http://localhost:5174 node tests/mutirao-plano-0.42.mjs [pasta para fotos]
import { abrir } from './util-mutirao.mjs';
const { p, ok, foto, roteiro, quadro, espera, chamar, raiz, filhos, chats, montar, ir, tem, some, frase, mostrar, limpo, duplo, fim } = await abrir(process.argv[2]);
await montar();
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ novelos: s.novelos.map((n) => (n.oficio === 'fiscal' ? n : { ...n, perm: { ...n.perm, apagar: 'perguntar' } })) }); });
const pe = p.locator('.te-pe'), ficha = p.locator('.te-ficha'), pedido = ficha.locator('textarea').first(), nome = ficha.locator('input').first();
const botao = (t) => pe.getByRole('button', { name: t, exact: true });
const abre = async (t) => { await p.locator('.te-estacao', { hasText: t }).click(); await ficha.waitFor(); };
const plano = async (x) => { await limpo(); const id = await chamar(x); await espera((id) => window.T(id)?.status === 'esperando', id, 'plano'); await mostrar(id); return id; };
const estado = (id, s) => p.waitForFunction(([id, s]) => new RegExp(s).test(window.T(id)?.status), [id, s], { timeout: 9000 }).then(() => true, () => false);

/* ---------- 1. O que a pessoa escreveu no plano ---------- */
await roteiro(function (c) {
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Texto da oferta', pedido: 'TEXTO: escreva', novelo_id: 'nz' }, { id: 'b', titulo: 'Listar os canais', pedido: 'CANAIS: liste', novelo_id: 'np', depende: ['a'] }] }]] } : { texto: 'ok' };
  return 'preso';
});
let id = await plano();
await abre('Texto da oferta'); await pedido.fill('TEXTO: só a parte do frete');
await foto('plano-1-escrevendo');
await botao('Aprovar e começar').click();
ok(await estado(id, 'rodando') && (await raiz(id)).mutirao.tarefas[0].pedido === 'TEXTO: só a parte do frete', 'aprovar leva a mudança que ainda não tinha sido guardada: ' + (await raiz(id)).mutirao.tarefas[0].pedido);
await p.waitForFunction(() => window.__chats.some((c) => c.papel === 'tarefa'));
ok((await chats()).find((c) => c.papel === 'tarefa').pedido.includes('só a parte do frete'), 'e é isso que o novelo recebe');
await p.evaluate((id) => window.N.pararTrabalho(id), id); await estado(id, 'parado');

id = await plano({ objetivo: 'Outra vez' });
await abre('Listar os canais'); await nome.fill('Onde divulgar'); await ficha.getByRole('button', { name: 'Fechar a tarefa' }).click();
ok(await some('.te-ficha') && await tem('.te-estacao', 'Onde divulgar'), 'fechar a ficha guarda o que foi escrito');
await abre('Onde divulgar'); await pedido.fill('CANAIS: só os de graça'); await abre('Texto da oferta');
ok((await raiz(id)).mutirao.tarefas[1].pedido === 'CANAIS: só os de graça' && (await nome.inputValue()) === 'Texto da oferta', 'trocar de tarefa também');
await abre('Onde divulgar'); await nome.fill('');
await ficha.getByRole('button', { name: 'Fechar a tarefa' }).click();
ok(await tem('.te-ficha .te-erro', 'falta o título'), 'sem nome não dá: a ficha continua aberta e diz o que falta');
await botao('Aprovar e começar').click();
ok(await tem('.toast.notice', 'O plano ainda não começou') && (await raiz(id)).mutirao.fase === 'aprovar', 'e aprovar assim não começa nada, com o motivo na tela');
await foto('plano-2-sem-nome');
await ficha.getByRole('button', { name: 'Voltar como era' }).click();
ok((await nome.inputValue()) === 'Onde divulgar' && !(await ficha.locator('.te-erro').count()), 'voltar como era desfaz o que foi escrito');
await nome.fill('Canais de venda'); await ir('/');
ok(await tem('.ag-chama', 'Posso começar'), 'fora do quadro, o aviso pergunta');
await p.waitForTimeout(700); await p.locator('.ag-faixa-diz').click(); await p.waitForTimeout(350);
await p.locator('.ag-chama').getByRole('button', { name: 'Aprovar e começar' }).click();
ok(await estado(id, 'rodando') && (await raiz(id)).mutirao.tarefas[1].titulo === 'Canais de venda', 'sair da tela e aprovar pelo aviso leva a mudança: ' + (await raiz(id)).mutirao.tarefas[1].titulo);
await p.evaluate((id) => window.N.pararTrabalho(id), id); await estado(id, 'parado');

// Olhar uma tarefa de receita, sem mexer, não tira a receita do plano. Mexer tira.
const r = await p.evaluate(async () => { const x = (await import('/src/data/receitas.ts')).RECEITAS_PRONTAS.find((q) => q.tarefas.every((t) => t.oficio === 'despachante')); return window.M.usarReceita(x.id, { espaco: 'eq', valores: Object.fromEntries(x.campos.map((c) => [c.nome, 'Vendas'])) }); });
ok(r.ok, 'receita pronta: ' + r.motivo);
await limpo(); await mostrar(r.id);
await p.locator('.te-estacao').first().click(); await ficha.waitFor(); await ficha.getByRole('button', { name: 'Fechar a tarefa' }).click(); await some('.te-ficha');
ok(!!(await raiz(r.id)).mutirao.receita, 'abrir e fechar uma tarefa não tira a receita do plano');
await p.locator('.te-estacao').first().click(); await ficha.waitFor(); await pedido.fill('Do meu jeito'); await ficha.getByRole('button', { name: 'Guardar mudança' }).click(); await some('.te-ficha');
ok(!(await raiz(r.id)).mutirao.receita && (await raiz(r.id)).mutirao.tarefas[0].pedido === 'Do meu jeito', 'mudar o pedido tira');
await botao('Jogar fora').click(); await estado(r.id, 'parado');

/* ---------- 2. Clique duplo decide uma coisa só ---------- */
await roteiro(function (c) {
  const nota = (t) => ['criar_elementos', { espaco_id: 'eq', elementos: [{ tipo: 'nota', texto: t }] }];
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Primeira', pedido: 'PRIMEIRA', novelo_id: 'nz' }, { id: 'b', titulo: 'Segunda', pedido: 'SEGUNDA', novelo_id: 'np', depende: ['a'] }] }]] } : { texto: 'ok' };
  if (/PRIMEIRA/.test(c.pedido)) return c.volta === 1 ? { usa: [nota('Feita')] } : { texto: 'Pronto.' };
  return 'preso';
});
id = await plano({ objetivo: 'Duas em fila' }); await botao('Aprovar e começar').click();
await p.waitForFunction((id) => window.T(id).mutirao.tarefas[1].estado === 'fazendo', id);
await p.locator('.te-botoes').getByRole('button', { name: 'Pausar' }).click();
ok(await tem('.te-pe', 'A turma espera por você'), 'pausado');
await p.waitForTimeout(700);
let q0 = await quadro();
await duplo(botao('Encerrar'));
await p.waitForTimeout(900);
ok((await raiz(id)).status === 'revisao' && (await quadro()) === q0, 'clique duplo em Encerrar só encerra: não aprova nem desfaz a entrega que apareceu no lugar: ' + (await raiz(id)).status);
await botao('Desfazer tudo').click(); await estado(id, 'desfeito');

await roteiro(function (c) {
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Limpar', pedido: 'LIMPAR', novelo_id: 'nz' }] }]] } : { texto: 'ok' };
  return c.volta === 1 ? { usa: [['excluir_elementos', { espaco_id: 'eq', ids: ['v1'] }], ['excluir_elementos', { espaco_id: 'eq', ids: ['v2'] }]] } : { texto: 'Limpei.' };
});
id = await plano({ objetivo: 'Limpar o quadro' }); await botao('Aprovar e começar').click();
ok(await tem('.te-pe', 'quer apagar 1 elemento'), 'primeira pergunta');
await p.waitForTimeout(700);
await duplo(botao('Permitir')); await p.waitForTimeout(900);
const doc = async () => { const x = await quadro(); return [x.includes('"v1"'), x.includes('"v2"')].join(); };
ok((await doc()) === 'false,true' && (await filhos(id)).some((t) => t.status === 'esperando'), 'clique duplo em Permitir responde uma pergunta: a segunda continua aberta: ' + (await doc()));
// Resposta de uma tela que ficou para trás: a pergunta dela já não está aberta.
const velha = await p.evaluate((id) => { const t = window.S.getState().trabalhos.find((x) => x.pai === id && x.status === 'esperando'); window.N.responder(t.id, true, false, t.pergunta.em - 1); return t.pergunta.em; }, id);
await p.waitForTimeout(300);
ok(velha > 0 && (await doc()) === 'false,true', 'resposta para uma pergunta que já passou não vale nada');
await botao('Recusar').click(); await estado(id, 'revisao');
ok((await doc()) === 'false,true', 'e a pergunta de agora ainda responde');
await botao('Desfazer tudo').click(); await estado(id, 'desfeito');

/* ---------- 3. A revisão não esconde o que faltou ---------- */
const revisar = (tarefas, x = {}, m = {}) => p.evaluate(async ([tarefas, x, m]) => {
  const { criarMutirao } = await import('/src/data/mutirao.ts'), agora = Date.now(), id = 'rv' + agora;
  const T = (t, i) => ({ id: 't' + (i + 1), pedido: 'x', novelo: 'nz', depende: [], conferir: [], tentativas: 1, trabalhos: [], ...t });
  const t = { id, novelo: 'nz', espaco: 'eq', pedido: 'Entrega de teste', status: 'revisao', inicio: agora, fim: agora, passos: [], usados: { passos: 1, tokens: 1 }, reg: {}, regTudo: {}, mutirao: { ...criarMutirao({ objetivo: 'Entrega de teste', lider: 'nz', participantes: ['nz', 'np'], fiscal: 'nl' }), fase: 'fim', tarefas: tarefas.map(T), ...m }, ...x };
  window.S.setState({ trabalhos: [t, ...window.S.getState().trabalhos] });
  return id;
}, [tarefas, x, m]);
const lupa = (ok, texto = 'Está no quadro.') => ({ parecer: { ok, texto, por: 'Lupa' } });
id = await revisar([{ titulo: 'Texto', estado: 'pronta' }, { titulo: 'Preços', estado: 'falhou', motivo: 'A IA respondeu com erro.' }], lupa(true)); await limpo(); await mostrar(id);
ok(await tem('.te-pe', 'Lupa conferiu o que ficou pronto') && await tem('.te-pe', 'Ficou faltando: ?Preços') && !(await pe.innerText()).includes('tudo certo'), 'aprovado pelo Fiscal com tarefa que falhou: não diz que está tudo certo: ' + (await pe.innerText()));
await foto('plano-3-faltou');
id = await revisar([{ titulo: 'Texto', estado: 'pronta', ressalvas: ['Falta a data.'] }], lupa(true)); await limpo(); await mostrar(id);
ok(await tem('.te-pe', 'Confira: ?Texto') && !(await pe.innerText()).includes('tudo certo'), 'com algo por arrumar: ' + (await pe.innerText()));
id = await revisar([{ titulo: 'Texto', estado: 'pronta' }], lupa(true)); await limpo(); await mostrar(id);
ok(await tem('.te-pe', 'Lupa conferiu e está tudo certo'), 'quando está mesmo tudo certo, diz');
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ trabalhos: s.trabalhos.filter((t) => !t.id.startsWith('rv')) }); });

/* ---------- 4. O gasto no máximo ---------- */
const pausado = (usados) => revisar([{ titulo: 'Texto', estado: 'pronta' }, { titulo: 'Preços', estado: 'esperando' }], { status: 'esperando', fim: undefined }, { fase: 'rodando', usados, orcamento: usados, combinado: 1_500_000, pausa: { motivo: 'orcamento', desde: 1 } });
id = await pausado(9_995_000); await limpo(); await mostrar(id);
ok((await pe.getByRole('button').allInnerTexts()).join() === 'Encerrar', 'no máximo do trama, só dá para encerrar: ' + (await pe.getByRole('button').allInnerTexts()).join());
id = await pausado(9_700_000); await limpo(); await mostrar(id);
ok((await pe.getByRole('button').allInnerTexts()).join('|') === '300 mil|Encerrar', 'perto dele, só o que ainda cabe: ' + (await pe.getByRole('button').allInnerTexts()).join('|'));
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ trabalhos: s.trabalhos.filter((t) => !t.id.startsWith('rv')) }); });

/* ---------- 5. Dois cards vazios no mesmo quadro ---------- */
await p.evaluate(async () => { const { porMutirao } = await import('/src/components/tear/lugar.ts'); const s = window.S.getState(); s.replaceBoard('eq', { nodes: s.boards.eq.nodes.filter((n) => n.type !== 'mutirao'), edges: [] }); porMutirao('eq'); });
const outro = await p.evaluate(async () => (await import('/src/components/tear/lugar.ts')).porMutirao('eq'));
await ir('/'); await p.waitForTimeout(300); await ir(outro); await p.waitForTimeout(700);
for (let i = 0; i < 6 && (await p.locator('.te-el').count()) < 2; i++) { await p.keyboard.press('Control+-'); await p.waitForTimeout(320); }
const ids = await p.evaluate(() => [...document.querySelectorAll('.te-pergunta textarea')].map((x) => [x.id, document.querySelector(`label[for="${CSS.escape(x.id)}"]`)?.closest('.te-el') === x.closest('.te-el')]));
ok(ids.length === 2 && ids[0][0] !== ids[1][0] && ids.every((x) => x[1]), 'cada card tem o próprio campo: ' + JSON.stringify(ids));

/* ---------- 6. O espaço foi apagado com a turma trabalhando ---------- */
await roteiro(function (c) {
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Demorada', pedido: 'DEMORA', novelo_id: 'np' }] }]] } : { texto: 'ok' };
  return c.volta === 1 ? { usa: [['criar_elementos', { espaco_id: 'eq', elementos: [{ tipo: 'nota', texto: 'Comecei' }] }]] } : 'preso';
});
const espera1 = await plano({ objetivo: 'Um plano que ninguém aprovou' });
id = await plano({ objetivo: 'Demorada' }); await botao('Aprovar e começar').click();
await p.waitForFunction(() => window.__presos.size > 0);
await p.evaluate(() => window.S.getState().deleteSpace('eq'));
ok(await estado(id, 'parado') && await estado(espera1, 'parado') && /espaço deste trabalho foi apagado/.test((await raiz(id)).resposta), 'espaço apagado: quem trabalhava para, e a entrega fecha com o motivo: ' + JSON.stringify([(await raiz(id)).status, (await raiz(id)).resposta]));
ok(await p.evaluate(() => window.__presos.size) === 0, 'a IA para junto');
ok(await some('.ag-chama') && await some('.ag-revisa') && await some('.ag-ilha'), 'nenhum aviso pergunta sobre o que não existe mais');
const la = await p.evaluate(async (id) => (await import('/src/components/tear/lugar.ts')).irAoTrabalho(window.T(id)), id);
await ir('/'); await p.waitForTimeout(700);
ok(la === '/novelos' && await p.evaluate(() => !Object.keys(window.S.getState().boards).some((k) => k.split('~')[0] === 'eq')), 'e o quadro apagado não volta: ' + la);
await fim();
