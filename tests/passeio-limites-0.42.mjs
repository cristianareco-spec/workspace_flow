// Novelos andando (0.42) com menos movimento (só esmaece), muitos de uma vez (no máximo quatro) e no modo leve (dois, sem 3D).
// node tests/passeio-limites-0.42.mjs [pasta das fotos]
import { abrir } from './util-mutirao.mjs';
import { ate, colher, sempre, vigiar } from './util-passeio.mjs';
const nota = (id, x, y, text) => ({ id, type: 'note', position: { x, y }, data: { text }, width: 220, height: 130 });
const NOTAS = [nota('v1', 60, 60, 'Preço do frete'), nota('v2', 60, 330, 'Fotos da loja'), nota('v3', 420, 60, 'Quem atende')];

const { p, ok, roteiro, montar, ir, tem, foto, fim } = await abrir(process.argv[2]);
await montar();
await p.evaluate((nodes) => window.S.getState().replaceBoard('eq', { nodes, edges: [] }), NOTAS);
await ir('/espacos/eq'); await tem('.react-flow__node', ''); await p.waitForTimeout(600); await vigiar(p);
await roteiro(function (c) { return c.volta === 1 ? { espera: 300, usa: [['ler_quadro', { espaco_id: 'eq' }]] } : 'preso'; });
await p.evaluate(() => { window.N.comecar({ novelo: 'nz', espaco: 'eq', pedido: 'x' }); });
ok(await ate(p, (c) => c?.fase === 'sentado'), 'menos movimento: também sai do lugar');
await p.waitForTimeout(5600);
const l = await colher(p), foi = new Set(l.filter((x) => x.aparece && x.no).map((x) => x.no));
ok(['v1', 'v2', 'v3'].every((x) => foi.has(x)), `e passa pelos mesmos lugares (${[...foi]})`);
ok(!l.some((x) => x.bola || x.fio), 'mas sem rolar e sem fio');
sempre(ok, l, 'menos movimento');
// Muitos de uma vez: quatro na tela; com o modo leve, dois, sem 3D.
await p.evaluate(() => { const { S, D } = window, s = S.getState(); S.setState({ novelos: [...s.novelos, ...['Bia', 'Lia', 'Teo', 'Gui'].map((nome, i) => ({ ...D.contratar('despachante', 'x' + i, 1), nome, maxPassos: 20 }))] }); for (const id of ['np', 'x0', 'x1', 'x2', 'x3']) window.N.comecar({ novelo: id, espaco: 'eq', pedido: 'x' }); });
ok(await p.waitForFunction(() => window.S.getState().trabalhos.filter((t) => t.passos.length).length === 6, null, { timeout: 9000 }).then(() => true, () => false), 'seis trabalhando');
await p.waitForTimeout(700);
ok(await p.evaluate(() => document.querySelectorAll('.ps-corpo').length) === 4, 'seis trabalhando: só quatro andam, para não virar confusão');
await foto('passeio-muitos');
await p.evaluate(async () => { const m = await import('/src/data/modoLeve.ts'); m.useModoLeve.getState().escolher('sempre'); });
const doisLeve = await p.waitForFunction(() => document.querySelectorAll('.ps-corpo').length === 2 && !document.querySelector('.ps-corpo canvas'), null, { timeout: 6000 }).then(() => true, () => false);
ok(doisLeve, `modo leve: dois no máximo, em desenho simples (${await p.evaluate(() => [document.querySelectorAll('.ps-corpo').length, document.querySelectorAll('.ps-corpo canvas').length, document.documentElement.className].join(' | '))})`);
await foto('passeio-leve');
await fim();
