// Novelos andando (0.42) em cada tela: lista de espaços, Novelos, Ajustes, quadro, apresentação; e quem parou ou falhou.
// node tests/passeio-telas-0.42.mjs [pasta das fotos]
import { abrir } from './util-mutirao.mjs';
import { ate, colher, sempre, vigiar } from './util-passeio.mjs';
const nota = (id, x, y, text) => ({ id, type: 'note', position: { x, y }, data: { text }, width: 220, height: 130 });
const NOTAS = [nota('v1', 60, 60, 'Preço do frete'), nota('v2', 60, 330, 'Fotos da loja'), nota('v3', 420, 60, 'Quem atende')];

const { p, ok, foto, roteiro, montar, ir, tem, some, fim } = await abrir(process.argv[2], { movimento: 'no-preference' });
await montar();
await p.evaluate((nodes) => window.S.getState().replaceBoard('eq', { nodes, edges: [] }), NOTAS);
await ir('/'); await tem('[data-espaco="eq"]', ''); await vigiar(p);
await roteiro(function (c) { return c.volta === 1 ? { espera: 300, usa: [['ler_quadro', { espaco_id: 'eq' }]] } : 'preso'; });
const id = await p.evaluate(() => window.N.comecar({ novelo: 'nz', espaco: 'eq', pedido: 'Organize o lançamento da loja' }));
ok(await ate(p, (c) => c?.em === 'espaco' && c.fase === 'sentado'), 'lista de espaços: vai ao espaço em que está trabalhando');
await p.waitForTimeout(500);
const l = await p.evaluate(() => { const r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, e = document.querySelector('.ps-corpo'); return [r(document.querySelector('[data-espaco="eq"]')), r(e.querySelector('.ps-bicho')), r(e.querySelector('.ps-fala'))]; });
ok(l[1][0] >= l[0][0] && l[1][1] >= l[0][1] && l[1][2] <= l[0][2] && l[1][3] <= l[0][3], `ele cabe inteiro dentro do card do espaço (${JSON.stringify(l)})`);
ok(l[2][2] <= l[0][2] && l[2][1] >= l[0][1], 'e a frase não passa para o card do lado nem para os filtros');
await foto('passeio-lista');
await ir('/novelos'); await tem('.nv-page, main', '');
ok(await ate(p, (c) => !c || (!c.aparece && c.fase === 'guardado')), 'tela Novelos: ninguém passeia, todos já estão lá');
await ir('/ajustes');
ok(await ate(p, (c) => c?.em === 'pilula' && c.fase === 'guardado' && c.mini === 1), 'outra tela: quem mostra ele é a pílula');
await ir('/espacos/eq'); await tem('.react-flow__node', '');
ok(await ate(p, (c) => c?.fase === 'sentado' && c.em === 'no'), 'de volta ao quadro: está no que leu por último');
sempre(ok, await colher(p), 'passando de tela em tela');
// Apresentando para outras pessoas: ninguém aparece.
await p.evaluate(() => { const d = document.createElement('div'); d.className = 'presenting'; d.id = 'ap'; document.body.append(d); });
ok(await p.waitForFunction(() => !window.corpo('nz').aparece, null, { timeout: 4000 }).then(() => true, () => false), 'apresentando: ninguém passeia na frente da plateia');
await p.evaluate(() => document.getElementById('ap').remove());
// Parou no meio: sai de cena sem deixar rastro.
ok(await ate(p, (c) => !!c?.aparece), 'terminou de apresentar: ele volta');
await p.evaluate((id) => window.N.pararTrabalho(id), id);
ok(await ate(p, (c) => !c, 'nz', 9000), 'você parou o trabalho: ele sai da tela');
ok(await some('.ps-corpo') && await p.evaluate(async () => { const { usePasseio } = await import('/src/components/passeio/loja.ts'), s = usePasseio.getState(); return !Object.keys(s.fora).length && !Object.keys(s.vem).length; }), 'sem corpo esquecido nem lugar vago');
// Falhou: vai embora triste, sem festa.
await p.evaluate(() => { const s = window.S.getState(); s.replaceBoard('eq', { nodes: [...s.boards.eq.nodes, { id: 'c', type: 'novelo', position: { x: 800, y: 60 }, data: { novelo: 'nz' }, width: 360, height: 460 }], edges: [] }); });
await tem('.nv-el', ''); await colher(p);
await roteiro(async function (c) { if (c.volta === 1) return { espera: 400, usa: [['ler_quadro', { espaco_id: 'eq' }]] }; await new Promise((x) => setTimeout(x, 2600)); return { erro: 'A chave de acesso não vale mais.' }; });
await p.evaluate(() => { window.N.comecar({ novelo: 'nz', espaco: 'eq', pedido: 'x' }); });
ok(await ate(p, (c) => c?.fase === 'sentado') && await ate(p, (c) => c?.humor === 'triste'), 'falhou: fica triste');
ok(await ate(p, (c) => !c, 'nz', 9000), 'e volta para casa');
ok(!(await colher(p)).some((x) => x.humor === 'feliz' && x.aparece), 'sem comemorar o que não deu certo');
await fim();
