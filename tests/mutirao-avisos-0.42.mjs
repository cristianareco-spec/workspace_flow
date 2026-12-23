// O aviso dos novelos (0.42): uma faixa fina, que só cresce quando a pessoa pede; uma pergunta por vez, na ordem em que chegaram; nunca repete o que o card mostra e volta
// quando algo cobre o card; não recebe clique antes de aparecer nem o segundo de um clique duplo; não cobre as opções das
// ferramentas nem o "Desfazer"; e conta como o trabalho terminou de verdade.
// Só a IA é um roteiro deste teste (não gasta nada).
// Uso: npx vite --port 5174 &  VITE_URL=http://localhost:5174 node tests/mutirao-avisos-0.42.mjs [pasta para fotos]
import { abrir } from './util-mutirao.mjs';
import { andar } from './util-quadro.mjs';
const { p, ok, foto, roteiro, quadro, espera, chamar, raiz, filhos, montar, ir, tem, some, mostrar, limpo, duplo, fim } = await abrir(process.argv[2]);
await montar();
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ novelos: s.novelos.map((n) => (n.oficio === 'fiscal' ? n : { ...n, perm: { ...n.perm, apagar: 'perguntar' } })) }); });
const chama = p.locator('.ag-chama'), botao = (t) => chama.getByRole('button', { name: t, exact: true });
const estado = (id, s) => p.waitForFunction(([id, s]) => new RegExp(s).test(window.T(id)?.status), [id, s], { timeout: 9000 }).then(() => true, () => false);
const longe = async () => { await andar(p, -700, -330); await andar(p, -700, -330); };
const caixa = (s) => p.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && { x: r.left, y: r.top, w: r.width, h: r.height, b: r.bottom, r: r.right }; }, s);
const cruza = (a, b) => !!a && !!b && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1;
const linha = () => chama.locator('.ag-faixa-linha > .ag-faixa-bt button'), abre = async () => { if ((await p.locator('.ag-faixa-diz').getAttribute('aria-expanded')) !== 'true') await p.locator('.ag-faixa-diz').click(); await p.waitForTimeout(350); };
const fina = (c) => !!c && c.h <= 78 && c.w <= 590;
const tem2 = async () => (await doc()).join();
const doc = async () => { const x = await quadro(); return [x.includes('"v1"'), x.includes('"v2"')]; };

// Em cada quadro da tela, anota se o aviso ainda não se vê e já aceita clique.
await p.evaluate(() => {
  window.__cedo = 0; window.__viu = 0;
  const olha = () => { for (const e of document.querySelectorAll('.ag-chama, .ag-revisa')) { const s = getComputedStyle(e); window.__viu++; if (+s.opacity < 0.6 && s.pointerEvents !== 'none') window.__cedo++; } requestAnimationFrame(olha); };
  olha();
});

/* ---------- 1. Duas perguntas ao mesmo tempo ---------- */
await roteiro(function (c) {
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: [{ id: 'a', titulo: 'Tirar a primeira', pedido: 'UM', novelo_id: 'nz' }, { id: 'b', titulo: 'Tirar a segunda', pedido: 'DOIS', novelo_id: 'np' }] }]] } : { texto: 'ok' };
  if (/UM/.test(c.pedido)) return c.volta === 1 ? { usa: [['excluir_elementos', { espaco_id: 'eq', ids: ['v1'] }]] } : { texto: 'Um.' };
  return c.volta === 1 ? { usa: [['excluir_elementos', { espaco_id: 'eq', ids: ['v2'] }]], espera: 400 } : { texto: 'Dois.' };
});
let id = await chamar(); await espera((id) => window.T(id)?.status === 'esperando', id, 'plano');
await ir('/');
ok(await tem('.ag-chama', 'Posso começar'), 'o plano pronto vira aviso');
const bs = await linha().evaluateAll((l) => l.map((x) => [x.textContent, x.classList.contains('p')].join()));
ok(bs.join('|') === 'Ver o plano,true', 'o caminho pronto é ver, não aprovar sem ler: ' + bs.join(' | '));
ok(/1,5 milhão de tokens/.test(await chama.innerText()), 'e o aviso diz até quanto pode gastar: ' + (await chama.innerText()).replace(/\n+/g, ' / '));
await foto('aviso-1-plano');
// É uma notificação: nasce fina, e só cresce (para cima, sem mexer nos botões) se a pessoa quiser ler mais.
await p.waitForTimeout(700); const [fechada, bt0] = [await caixa('.ag-chama'), await caixa('.ag-faixa-linha > .ag-faixa-bt')];
ok(fina(fechada), 'o aviso é uma faixa fina: ' + JSON.stringify(fechada));
ok(!(await p.locator('.ag-faixa-mais').count()) && !/Lançamento/.test(await chama.innerText()), 'fechada, ela não mostra o pedido inteiro');
await abre(); const [aberta, bt1] = [await caixa('.ag-chama'), await caixa('.ag-faixa-linha > .ag-faixa-bt')];
ok(aberta.h > fechada.h + 60 && Math.abs(aberta.b - fechada.b) < 1 && Math.abs(aberta.w - fechada.w) < 1, 'aberta, ela cresce só para cima: ' + JSON.stringify([fechada, aberta]));
ok(Math.abs(bt0.x - bt1.x) < 1 && Math.abs(bt0.y - bt1.y) < 1, 'e o botão não sai de baixo da mão: ' + JSON.stringify([bt0, bt1]));
ok((await chama.locator('.ag-faixa-mais').innerText()).includes((await raiz(id)).pedido), 'aberta, mostra o pedido inteiro');
await foto('aviso-1b-aberto');
await p.keyboard.press('Escape'); await p.waitForTimeout(350);
ok(fina(await caixa('.ag-chama')), 'Esc diminui de novo: ' + JSON.stringify(await caixa('.ag-chama')));
await abre(); await botao('Aprovar e começar').click();
await p.waitForFunction((id) => window.S.getState().trabalhos.filter((t) => t.pai === id && t.status === 'esperando').length === 2, id);
ok(await tem('.ag-chama', '1 de 2') && await tem('.ag-chama', 'Zé'), 'duas perguntas: a primeira que chegou vem primeiro');
await p.waitForTimeout(500);
ok(fina(await caixa('.ag-chama')) && (await linha().allInnerTexts()).join('|') === 'Recusar|Permitir', 'cada aviso novo nasce pequeno, com os dois botões da resposta: ' + JSON.stringify([await caixa('.ag-chama'), await linha().allInnerTexts()]));
await foto('aviso-2-fila');
await p.waitForTimeout(700); await p.locator('.ag-faixa-x').click();
ok(await tem('.ag-chama', '2 de 2'), 'deixar a primeira para depois mostra a segunda, não esconde as duas: ' + (await chama.innerText().catch(() => '')).replace(/\n+/g, ' / '));
await p.waitForTimeout(700); await p.locator('.ag-faixa-x').click();
ok(await tem('.ag-ilha', '2 perguntas esperando você') && await some('.ag-chama'), 'as duas para depois: a pílula conta as duas');
await p.locator('.ag-ilha-pilula').click();
ok(await tem('.ag-chama', '1 de 2'), 'e a pílula traz de volta');
// No card, as duas estão à vista (uma embaixo da outra na vez): o aviso não mostra nenhuma.
await p.waitForTimeout(700); await abre(); await botao('Ver no quadro').click();
ok(await tem('.te-pe', '1 de 2'), 'o card também conta as duas'); await p.waitForTimeout(900);
ok(await some('.ag-chama') && await some('.ag-ilha'), 'com o card à vista, o aviso não mostra nem a segunda: ' + (await p.locator('.ag-ilha-lugar').innerText().catch(() => '')));

/* ---------- 2. Algo cobre o card ---------- */
await p.getByRole('button', { name: 'Cronograma' }).click();
ok(await tem('.ag-chama', '1 de 2'), 'outra vista por cima do quadro: o aviso volta');
await p.evaluate(() => window.addEventListener('trama:recolher', () => { window.chegou = true; }));
await p.waitForTimeout(700); await abre(); await p.evaluate(() => { window.chegou = false; }); await botao('Ver no quadro').click();
ok(await some('.ag-chama') && await tem('.te-pe', '1 de 2'), '"Ver no quadro" tira a outra vista da frente');
await p.waitForFunction(() => window.chegou, null, { timeout: 8000 }); // a ida tira tudo da frente um instante depois do clique: o 3D aberto antes disso seria fechado por ela
await p.evaluate(() => window.dispatchEvent(new CustomEvent('trama:view3d')));
ok(await tem('.v3d', '') && await tem('.ag-chama', '1 de 2'), 'o 3D em tela cheia por cima: o aviso volta');
await p.keyboard.press('Escape'); if (await p.locator('.v3d').count()) await p.locator('.v3d').getByRole('button', { name: /Fechar|Voltar/ }).first().click();
ok(await some('.v3d') && await some('.ag-chama'), 'e sai quando o card aparece de novo');

/* ---------- 3. Clique duplo e clique antes da hora ---------- */
await ir('/'); await tem('.ag-chama', '1 de 2'); await p.waitForTimeout(700);
await ir('/espacos/eq'); await p.waitForTimeout(900); await longe(); await tem('.ag-chama', '1 de 2'); await p.waitForTimeout(700);
const nos = () => p.evaluate(() => { const l = window.S.getState().boards.eq.nodes; return l.length; });
await p.waitForTimeout(500); const n0 = await nos();
await duplo(botao('Permitir')); await p.waitForTimeout(1100);
ok((await tem2()) === 'false,true' && (await filhos(id)).filter((t) => t.status === 'esperando').length === 1, 'clique duplo em Permitir responde só a que estava lá: ' + (await tem2()));
ok((await nos()) === n0 - 1, 'e o segundo clique não cria nada no quadro: ' + n0 + ' para ' + (await nos()));
ok(await tem('.ag-chama', 'quer apagar') && !/ de 2/.test(await chama.innerText()), 'a segunda pergunta aparece sozinha');
ok((await p.evaluate(() => window.__viu)) > 20 && (await p.evaluate(() => window.__cedo)) === 0, 'o aviso que ainda não se vê não recebe clique: ' + JSON.stringify(await p.evaluate(() => [window.__cedo, window.__viu])));

/* ---------- 4. Não cobre as ferramentas nem o "Desfazer" ---------- */
const meio = await p.evaluate(() => document.querySelector('.react-flow__pane').getBoundingClientRect().width / 2);
await p.mouse.move(meio, 300);
await p.keyboard.press('r');
ok(await tem('[aria-label="Formas"]', ''), 'as formas abrem'); await p.waitForTimeout(400);
ok(!cruza(await caixa('.ag-chama'), await caixa('[aria-label="Formas"]')) && !cruza(await caixa('.ag-chama'), await caixa('[aria-label="Ferramentas"]')), 'o aviso sobe e deixa as opções livres: ' + JSON.stringify([await caixa('.ag-chama'), await caixa('[aria-label="Formas"]')]));
await foto('aviso-3-ferramentas');
await p.keyboard.press('Escape'); await p.keyboard.press('v'); await p.waitForTimeout(400);
await p.evaluate(() => { const s = window.S.getState(), b = s.boards.eq; s.replaceBoard('eq', { nodes: [...b.nodes, { id: 'solta', type: 'note', position: { x: 4000, y: 2600 }, data: { text: 'Solta' }, width: 200, height: 120 }], edges: b.edges }); });
await ir('/'); await p.waitForTimeout(400); await ir('/espacos/eq?node=solta'); await tem('.react-flow__node.selected[data-id="solta"]', 'Solta'); await p.waitForTimeout(500);
await p.keyboard.press('Delete');
ok(await tem('.canvas-root .toast', 'Apagado') && await tem('.ag-chama', ''), 'apagar mostra o "Desfazer" com o aviso na tela'); await p.waitForTimeout(500);
ok(!cruza(await caixa('.canvas-root .toast'), await caixa('.ag-chama')), 'e ele fica acima do aviso: ' + JSON.stringify([await caixa('.canvas-root .toast'), await caixa('.ag-chama')]));
await foto('aviso-4-desfazer');
await botao('Recusar').click(); await estado(id, 'revisao');
await p.evaluate((id) => { window.N.desfazerTrabalho(id); }, id);

/* ---------- 5. Como terminou de verdade ---------- */
await roteiro(function (c) {
  const nota = (t) => ['criar_elementos', { espaco_id: 'eq', elementos: [{ tipo: 'nota', texto: t }] }];
  if (/CAI/.test(c.pedido)) return c.volta === 1 ? { usa: [nota('Um pedaço')], espera: 300 } : { erro: 'A chave da IA não respondeu.' };
  return { usa: [nota('Mais uma ' + c.volta)], espera: 200 };
});
await ir('/'); await some('.ag-chama');
const um = (pedido, novelo = 'nz') => p.evaluate(([pedido, novelo]) => window.N.comecar({ novelo, espaco: 'eq', pedido }), [pedido, novelo]);
const caiu = await um('CAI no meio'); await estado(caiu, 'revisao');
ok((await raiz(caiu)).acabou === 'falhou' && await tem('.ag-chama', 'Zé não conseguiu terminar') && await tem('.ag-chama', 'A chave da IA não respondeu'), 'falhou no meio: o aviso não diz que terminou: ' + (await chama.innerText().catch(() => '')).replace(/\n+/g, ' / '));
ok(await p.locator('.ag-chama .nv-av.h-triste').count() === 1, 'e o novelo não está feliz');
await foto('aviso-5-falhou');
await p.waitForTimeout(700); await botao('Ver a entrega').click(); await p.waitForTimeout(900); await longe();
ok(await tem('.ag-revisa', 'não conseguiu terminar'), 'no quadro, a barra também conta: ' + (await p.locator('.ag-revisa').innerText().catch(() => '')).replace(/\n+/g, ' / '));
await p.evaluate((id) => window.N.desfazerTrabalho(id), caiu); await ir('/'); await p.waitForTimeout(400);
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ novelos: s.novelos.map((n) => (n.id === 'np' ? { ...n, maxPassos: 2 } : n)) }); });
const lim = await um('Sem parar', 'np'); await estado(lim, 'revisao');
ok((await raiz(lim)).acabou === 'limite' && await tem('.ag-chama', 'Pingo parou antes do fim'), 'bateu no limite: ' + (await chama.innerText().catch(() => '')).replace(/\n+/g, ' / '));
await p.waitForTimeout(700); await botao('Aprovar').click(); await estado(lim, 'aprovado');
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ novelos: s.novelos.map((n) => (n.id === 'np' ? { ...n, maxPassos: 20 } : n)) }); });

/* ---------- 6. O gasto chegou no máximo: só há um caminho ---------- */
await p.evaluate(async () => {
  const { criarMutirao, perguntaDo } = await import('/src/data/mutirao.ts'), s = window.S.getState(), agora = Date.now();
  const m = { ...criarMutirao({ objetivo: 'Muito grande', lider: 'nz', participantes: ['nz'] }), fase: 'rodando', usados: 9_995_000, orcamento: 9_995_000, pausa: { motivo: 'orcamento', desde: 1 }, tarefas: [{ id: 't1', titulo: 'Falta', pedido: 'x', novelo: 'nz', depende: [], conferir: [], estado: 'esperando', tentativas: 0, trabalhos: [] }] };
  s.salvarTrabalho({ id: 'mx', novelo: 'nz', espaco: 'eq', pedido: 'Muito grande', status: 'esperando', inicio: agora, passos: [], usados: { passos: 0, tokens: 0 }, reg: {}, regTudo: {}, mutirao: m, pergunta: { ...perguntaDo(m, s.novelos), em: agora } });
});
ok(await tem('.ag-chama', 'máximo de gasto'), 'o aviso diz que chegou no máximo');
await p.waitForFunction(() => document.querySelectorAll('.ag-chama').length === 1, null, { timeout: 8000 }).catch(() => {}); // na troca, o aviso que sai ainda fica um décimo de segundo
const so = await chama.locator('.ag-faixa-bt button').allInnerTexts();
ok(so.join('|') === 'Ver no quadro|Encerrar', 'sem botão que não faz nada: ' + so.join('|'));
await abre(); ok((await chama.locator('.ag-faixa-bt button').count()) === 2, 'e abrir não repete botão');
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ trabalhos: s.trabalhos.filter((t) => t.id !== 'mx') }); });

/* ---------- 7. Turma grande: "Ver" leva até a decisão ---------- */
await p.evaluate(() => { const { S, D } = window, s = S.getState(); S.setState({ novelos: [...s.novelos, ...Array.from({ length: 8 }, (_, i) => ({ ...D.contratar('despachante', 'x' + i, 1), nome: 'Extra ' + i }))] }); });
await roteiro(function (c) {
  if (c.papel === 'plano') return c.volta === 1 ? { usa: [['entregar_plano', { tarefas: ['nz', 'np', 'x0', 'x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7'].map((q, i) => ({ id: 'q' + i, titulo: 'Parte ' + (i + 1), pedido: 'P' + i, novelo_id: q })) }]] } : { texto: 'ok' };
  return 'preso';
});
await limpo();
id = await chamar({ participantes: ['nz', 'np', 'x0', 'x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7'] }); await espera((id) => window.T(id)?.status === 'esperando', id, 'plano grande');
await tem('.ag-chama', 'Posso começar'); await p.waitForTimeout(700); await botao('Ver o plano').click();
await tem('.te-pe', 'Aprovar e começar'); await p.waitForTimeout(1500);
const [alto, rodape, tela] = [await caixa('.te-el'), await caixa('.te-pe'), await p.evaluate(() => innerHeight)];
ok(alto.h > tela - 142, 'o card é maior que a tela: ' + Math.round(alto.h));
ok(rodape.y > 60 && rodape.b <= tela - 60, 'e mesmo assim a decisão fica à vista: ' + JSON.stringify([Math.round(rodape.y), Math.round(rodape.b), tela]));
ok(await some('.ag-chama'), 'sem aviso por cima');
await foto('aviso-7-grande');
await p.evaluate((id) => window.N.responder(id, false), id); await estado(id, 'parado');

/* ---------- 8. Card que ganhou o novelo depois: a pílula não repete o que ele mostra ---------- */
await roteiro(() => 'preso');
await p.evaluate(() => { const s = window.S.getState(), b = s.boards.eq; s.replaceBoard('eq', { nodes: [...b.nodes.filter((n) => n.type !== 'mutirao' && n.id !== 'solta'), { id: 'cn', type: 'novelo', position: { x: 400, y: 0 }, width: 340, height: 420, data: {} }], edges: [] }); });
await ir('/'); await p.waitForTimeout(400); await ir('/espacos/eq?node=cn'); await p.waitForTimeout(1300);
await p.locator('.nv-escolher', { hasText: 'Zé' }).click(); await p.waitForTimeout(500);
await p.locator('.nv-el-pe textarea').fill('Um trabalho comprido'); await p.getByRole('button', { name: 'Mandar o trabalho' }).click();
ok(await tem('.nv-st', 'Trabalhando'), 'Zé trabalha no card');
await p.waitForTimeout(1800);
ok(await some('.ag-ilha', 1200), 'com o card à vista, a pílula não repete o andamento: ' + (await p.locator('.ag-ilha-lugar').innerText().catch(() => '')));
await longe();
ok(await tem('.ag-ilha', ''), 'longe dele, ela aparece');
await fim();
