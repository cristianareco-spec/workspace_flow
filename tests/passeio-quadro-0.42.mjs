// Novelos andando pelo quadro (0.42): saem do card, rolam até o elemento que leram ou mudaram e voltam, sem tapar clique e
// sem mudar o tamanho de nada. node tests/passeio-quadro-0.42.mjs [pasta das fotos]
import { abrir } from './util-mutirao.mjs';
import { andar } from './util-quadro.mjs';
import { ate, colher, corpo, sempre, tamanhos, vigiar } from './util-passeio.mjs';
const { p, ok, foto, roteiro, espera, montar, ir, tem, fim } = await abrir(process.argv[2], { movimento: 'no-preference' });
const nota = (id, x, y, text) => ({ id, type: 'note', position: { x, y }, data: { text }, width: 220, height: 130 }), card = (novelo, x, y) => ({ id: 'c-' + novelo, type: 'novelo', position: { x, y }, data: { novelo }, width: 360, height: 460 });
const quadroCom = (nodes) => p.evaluate((nodes) => window.S.getState().replaceBoard('eq', { nodes, edges: [] }), nodes);
const comeca = (novelo = 'nz') => p.evaluate((novelo) => window.N.comecar({ novelo, espaco: 'eq', pedido: 'Organize o lançamento da loja' }), novelo);
const T = (id) => p.evaluate((id) => window.T(id), id);
const perto = (a, b, k = 3) => Math.abs(a - b) <= k;

await montar();
const NOTAS = [nota('v1', 60, 60, 'Preço do frete'), nota('v2', 60, 330, 'Fotos da loja'), nota('v3', 420, 60, 'Quem atende')];
await quadroCom([...NOTAS, card('nz', 800, 60)]);
await ir('/espacos/eq'); await tem('.nv-el', ''); await p.waitForTimeout(900); await vigiar(p);
const parado = await tamanhos(p);

/* 1. Leu: sai do card e passa pelo que leu. O motor grava onde cada passo aconteceu. */
await roteiro(function (c) {
  const l = [null, { espera: 1600, usa: [['ler_quadro', { espaco_id: 'eq' }]] }, { espera: 4200, usa: [['criar_elementos', { espaco_id: 'eq', elementos: [{ tipo: 'nota', x: 420, y: 330, texto: 'Checklist' }] }]] }, { espera: 5200, usa: [['ligar_elementos', { espaco_id: 'eq', ligacoes: [{ de: 'v1', para: 'v3' }] }]] }, { espera: 3600, usa: [['editar_elementos', { espaco_id: 'eq', mudancas: [{ id: 'v1', texto: 'Frete grátis' }] }]] }, { espera: 2600, texto: 'Pronto.' }];
  return l[c.volta];
});
const t1 = await comeca();
ok(await ate(p, (c) => c && c.fase === 'guardado' && !c.aparece && c.casa === 1), 'antes do primeiro passo, está em casa: quem aparece é o do card');
await tem('.nv-el-st, .nv-el', 'Trabalhando'); await p.waitForTimeout(250);
const tam0 = await tamanhos(p); // trabalhando, com ele em casa
ok(await ate(p, (c) => c?.fase === 'rolando' && c.bola && c.fio), 'leu: vira bola de lã e rola, deixando o fio');
ok(await ate(p, (c) => c?.fase === 'sentado' && c.em === 'no' && c.fala === 'toda'), 'chega e conta o que fez');
let c = await corpo(p);
ok(['v1', 'v2', 'v3'].includes(c.no) && c.texto.startsWith('Leu 4 elementos'), `está em algo que leu, com a frase do passo (${c.no}, ${c.texto})`);
ok(c.pes[1] >= c.el[1] - 2 && c.pes[1] <= c.el[1] + 12 && c.pes[0] > c.el[0] && c.pes[0] < c.el[0] + c.el[2], 'sentado na borda de cima do elemento, com os pés nele');
ok(c.lugarVago && c.casa === 0, 'no card, o lugar dele fica vago enquanto anda');
ok(JSON.stringify(await tamanhos(p)) === JSON.stringify(tam0), 'nenhum card mudou de tamanho, por dentro ou por fora');
await foto('passeio-leu');
// Não atrapalha: o clique passa por ele e chega ao elemento.
const alvo = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y + 3); return [!!e?.closest('.ps-corpo'), e?.closest('.react-flow__node')?.dataset.id]; }, c.pes);
ok(!alvo[0] && alvo[1] === c.no, 'o clique passa por ele e chega ao elemento');
ok(await ate(p, (c) => c?.fase === 'sentado', 'nz'), 'segue o passeio');
// Ele pode andar entre a medida e o toque: mira de novo no lugar em que ele está agora.
let deu = false; for (let i = 0; i < 12 && !deu; i++) { const x = await corpo(p); await p.mouse.move(x.pes[0] + 6, x.pes[1] - 20); deu = await ate(p, (c) => c?.licenca && c.op < 0.35, 'nz', 400); }
ok(deu, 'com o ponteiro perto, dá licença: fica quase transparente');
await p.mouse.move(1500, 880);
sempre(ok, await colher(p), 'lendo');

/* 2. Criou: vai ao que nasceu, e anda junto quando a pessoa mexe no quadro. */
ok(await espera((id) => window.T(id).passos.some((x) => x.alvo?.fez === 'criou'), t1, 'criar'), 'criou');
const nasceu = (await T(t1)).passos.find((x) => x.alvo?.fez === 'criou').alvo.nos[0];
ok(await ate(p, new Function('c', `return c?.fase === 'sentado' && c.no === '${nasceu}'`)), 'criou: vai ao elemento que nasceu');
c = await corpo(p);
ok(c.humor !== 'triste' && await ate(p, (x) => x?.humor === 'feliz', 'nz', 2500), 'e fica contente');
await foto('passeio-criou');
await andar(p, 90, 60); await p.mouse.move(1500, 880); await p.waitForTimeout(120);
let d = await corpo(p);
ok(d.no === nasceu && perto(d.pes[0] - c.pes[0], 90, 4) && perto(d.pes[1] - c.pes[1], 60, 4), `arrastar o quadro leva ele junto (${d.pes[0] - c.pes[0]}, ${d.pes[1] - c.pes[1]})`);
const zoom = async (dy) => { await p.mouse.move(900, 500); await p.keyboard.down('Control'); await p.mouse.wheel(0, dy); await p.keyboard.up('Control'); await p.waitForTimeout(260); };
await zoom(240); d = await corpo(p);
ok(d.no !== nasceu || (d.pes[1] >= d.el[1] - 3 && d.pes[1] <= d.el[1] + 12 && d.pes[0] > d.el[0] - 40 && d.pes[0] < d.el[0] + d.el[2] + 40), `com zoom, continua em cima do elemento (${JSON.stringify([d.pes, d.el])})`);
await zoom(-240);
sempre(ok, await colher(p), 'criando');

/* 3. Ligou: vai de uma ponta à outra. Mudou: vai ao que mudou. Acabou: volta para casa e some da tela. */
ok(await espera((id) => window.T(id).passos.some((x) => x.alvo?.fez === 'ligou'), t1, 'ligar'), 'ligou');
ok(await ate(p, (c) => c?.no === 'v1') && await ate(p, (c) => c?.no === 'v3'), 'ligou: vai de uma ponta à outra');
ok(await espera((id) => window.T(id).passos.some((x) => x.alvo?.fez === 'mudou'), t1, 'editar') && await ate(p, (c) => c?.no === 'v1' && c.fase === 'sentado'), 'mudou: vai ao que mudou');
const passos = (await T(t1)).passos.filter((x) => x.tipo === 'ferramenta').map((x) => [x.ferramenta, x.alvo?.fez, x.alvo?.nos?.length, x.alvo?.quadro]);
ok(JSON.stringify(passos) === JSON.stringify([['ler_quadro', 'leu', 4, 'eq'], ['criar_elementos', 'criou', 1, 'eq'], ['ligar_elementos', 'ligou', 2, 'eq'], ['editar_elementos', 'mudou', 1, 'eq']]), `o motor guarda onde cada passo aconteceu (${JSON.stringify(passos)})`);
ok(await espera((id) => window.T(id).status === 'revisao', t1, 'fim') && await ate(p, (c) => !c, 'nz', 9000), 'acabou: volta para casa e sai da tela');
ok(await p.evaluate(() => !document.querySelector('.ps-vago, .ps-espera') && document.querySelectorAll('[data-casa="nz"] .nv-av').length === 1), 'o card tem ele de volta, sem lugar vago esquecido');
const l1 = await colher(p); sempre(ok, l1, 'ligando, mudando e voltando');
const tam1 = await tamanhos(p), porFora = (t, k) => t[k].split(' ').slice(0, 2).join();
ok(['v1', 'v2', 'v3', 'c-nz'].every((k) => porFora(tam1, k) === porFora(parado, k)), 'no fim, todo card tem o tamanho que tinha');
await fim();
