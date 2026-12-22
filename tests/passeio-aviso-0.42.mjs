// Novelos andando (0.42): correm até o aviso quando precisam de você, dividem o mesmo elemento e somem atrás de janelas.
// node tests/passeio-aviso-0.42.mjs [pasta das fotos]
import { abrir } from './util-mutirao.mjs';
import { ate, colher, corpo, sempre, vigiar } from './util-passeio.mjs';
const { p, ok, foto, roteiro, espera, montar, ir, tem, fim } = await abrir(process.argv[2], { movimento: 'no-preference' });
const nota = (id, x, y, text) => ({ id, type: 'note', position: { x, y }, data: { text }, width: 220, height: 130 });
const quadroCom = (nodes) => p.evaluate((nodes) => window.S.getState().replaceBoard('eq', { nodes, edges: [] }), nodes);
const comeca = (novelo = 'nz') => p.evaluate((novelo) => window.N.comecar({ novelo, espaco: 'eq', pedido: 'Organize o lançamento da loja' }), novelo);

/* 1. Precisa de você, com o card fora da vista: corre até o aviso, espera lá e só depois da resposta segue. */
await montar();
await quadroCom([nota('v1', 60, 60, 'Preço do frete'), nota('v2', 60, 330, 'Fotos da loja'), nota('v3', 420, 60, 'Quem atende')]);
await ir('/espacos/eq'); await tem('.react-flow__node', ''); await p.waitForTimeout(900); await vigiar(p);
await roteiro(function (c) {
  const l = [null, { espera: 600, usa: [['ler_quadro', { espaco_id: 'eq' }]] }, { espera: 1500, usa: [['excluir_elementos', { espaco_id: 'eq', ids: ['v2'] }]] }, { espera: 1800, usa: [['editar_elementos', { espaco_id: 'eq', mudancas: [{ id: 'v3', texto: 'Ana no sábado' }] }]] }, { espera: 1500, texto: 'Pronto.' }];
  return l[c.volta];
});
await p.evaluate(() => { const s = window.S.getState(); window.S.setState({ novelos: s.novelos.map((n) => (n.oficio === 'fiscal' ? n : { ...n, perm: { ...n.perm, apagar: 'perguntar' } })) }); });
const t2 = await comeca();
ok(await ate(p, (c) => c?.em === 'no' && c.fase === 'sentado'), 'sem card no quadro: sai da pílula e vai ao elemento');
ok(await ate(p, (c) => c?.em === 'aviso'), 'precisa de você: vai para o aviso');
ok(await ate(p, (c) => c?.em === 'aviso' && c.fase === 'guardado' && c.aviso === 1, 'nz', 5000), 'chega, e quem fica no aviso é ele');
await foto('passeio-aviso');
sempre(ok, await colher(p), 'indo ao aviso');
await p.locator('.ag-chama').getByRole('button', { name: 'Permitir', exact: true }).click();
ok(await espera((id) => window.T(id).status === 'rodando', t2, 'respondeu'), 'você respondeu');
await p.waitForTimeout(1300);
const passou = await colher(p);
ok(!passou.some((x) => x.em === 'no' && ['v1', 'v2'].includes(x.no)), `apagou: não volta a passear pelo que tinha lido antes (${[...new Set(passou.map((x) => x.em + ':' + (x.no ?? '')))]})`);
ok(await ate(p, (c) => c?.no === 'v3' && c.fase === 'sentado'), 'o próximo passo leva ele ao elemento certo');
ok(await espera((id) => window.T(id).status === 'revisao', t2, 'fim') && await ate(p, (c) => !c, 'nz', 9000), 'fim: vai entregar e sai da tela');
sempre(ok, await colher(p), 'voltando do aviso');
await p.evaluate((id) => window.N.aprovar(id), t2);

/* 2. Dois no mesmo elemento: um ao lado do outro. Janela na frente: ele some até ela sair. */
await quadroCom([nota('v1', 60, 200, 'Preço do frete')]); await p.waitForTimeout(400);
// Só um muda por vez (o motor não deixa dois mexerem no mesmo elemento); o outro lê.
await roteiro(function (c) { return c.volta > 1 ? 'preso' : { espera: 500, usa: [c.quem === 'Zé' ? ['editar_elementos', { espaco_id: 'eq', mudancas: [{ id: 'v1', texto: 'Frete grátis' }] }] : ['ler_quadro', { espaco_id: 'eq' }]] }; });
await comeca('nz'); await comeca('np');
ok(await ate(p, (c) => c?.fase === 'sentado', 'nz') && await ate(p, (c) => c?.fase === 'sentado', 'np'), 'dois no mesmo elemento');
await p.waitForTimeout(700);
const [z, pg] = [await corpo(p, 'nz'), await corpo(p, 'np')];
ok(z.no === 'v1' && pg.no === 'v1' && Math.abs(z.pes[0] - pg.pes[0]) >= 34, `um ao lado do outro, sem se cobrir (${z.pes[0]} e ${pg.pes[0]})`);
const cobre = () => p.evaluate(() => {
  const r = (e) => e.getBoundingClientRect(), cruza = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)), l = [...document.querySelectorAll('.ps-corpo')], ve = (e) => Number(getComputedStyle(e).opacity) > 0.05;
  return l.flatMap((a) => l.filter((b) => b !== a).flatMap((b) => { const f = a.querySelector('.ps-fala'), [x, y] = [a.dataset.novelo, b.dataset.novelo]; return !ve(f) ? [] : [[`fala de ${x} sobre ${y}`, Math.round(cruza(r(f), r(b.querySelector('.ps-bicho'))))], [`fala de ${x} sobre a de ${y}`, ve(b.querySelector('.ps-fala')) ? Math.round(cruza(r(f), r(b.querySelector('.ps-fala')))) : 0]]; })).filter(([, k]) => k > 30);
});
ok(!(await cobre()).length && z.fala === 'toda' && pg.fala === 'toda' && z.lado !== pg.lado, `cada um fala para o seu lado, sem cobrir o outro (${JSON.stringify([await cobre(), z.lado, pg.lado])})`);
ok(z.texto === 'Editou 1 elemento' && pg.texto === 'Leu 1 elemento de Loja', `a frase concorda com o número (${z.texto}; ${pg.texto})`);
await foto('passeio-dois');
// Chega um terceiro: senta ao lado e ninguém cobre ninguém.
await comeca('nl');
ok(await ate(p, (c) => c?.fase === 'sentado', 'nl'), 'chega um terceiro');
await p.waitForTimeout(900);
const tres = await Promise.all(['nz', 'np', 'nl'].map((id) => corpo(p, id))), xs = tres.map((x) => x.pes[0]).sort((a, b) => a - b);
ok(xs[1] - xs[0] >= 34 && xs[2] - xs[1] >= 34 && !(await cobre()).length, `três lado a lado, sem rosto nem fala coberta (${xs}; ${JSON.stringify(await cobre())})`);
await foto('passeio-tres');
await p.mouse.move(1500, 880); await p.keyboard.press('m'); await p.waitForTimeout(700);
const janela = await p.evaluate(() => { const c = window.corpo('nz'); return [c.tapado, c.op, !!document.elementFromPoint(c.pes[0], c.pes[1] + 2)?.closest('.react-flow')]; });
ok(janela[2] || (janela[0] && janela[1] < 0.1), `com uma janela por cima dele, ele some (${janela})`);
await foto('passeio-janela');
await p.keyboard.press('Escape');
ok(await ate(p, (c) => !c.tapado && c.op > 0.9, 'nz', 4000), 'fechou a janela: ele aparece de novo');
await fim();
