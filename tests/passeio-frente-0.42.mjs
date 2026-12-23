// Novelos andando (0.42): nada deles passa por cima de uma janela, de um card na tela inteira ou de outra vista, e nenhum pedaço aparece sozinho.
// node tests/passeio-frente-0.42.mjs [pasta das fotos]
import { abrir } from './util-mutirao.mjs';
import { ate, cardDe, corpo, diretor, filmar, le, muda, nota, sentou, vigiar, vistas } from './util-passeio.mjs';
const { p, ok, foto, roteiro, montar, ir, tem, some, fim } = await abrir(process.argv[2], { movimento: 'no-preference' });
p.setDefaultTimeout(6000); await montar();
const d = diretor({ p, roteiro }), casa = cardDe('nz', 60, 60), v1 = nota('v1', 480, 200, 'Lista de compras');
const vista = (nome) => p.locator(`.center.seg button[aria-label="${nome}"]`).click();
await d.quadro([v1, casa]); await ir('/espacos/eq'); await tem('.nv-el', ''); await p.waitForTimeout(900); await vigiar(p); await filmar(p);
const sozinho = (l) => l.filter((x) => (x.fio > 24 || x.luz) && !x.ele && !x.la).length;

/* 1. Trocar de vista com ele num elemento: ele vai para a pílula à vista de todos, e o fio não fica para trás. */
await d.cena([v1, casa], [muda('v1', 'Lista nova'), muda('v1', 'Mais uma')]);
ok(await sentou(p, 'v1'), 'está na nota'); await p.waitForTimeout(400); await vistas(p);
await vista('Cronograma'); await p.mouse.move(1580, 500);
ok(await ate(p, (c) => c?.fase === 'guardado' || !c, 'nz', 5000), 'fui ao Cronograma: ele sai de cima do quadro'); await p.waitForTimeout(500);
let l = await vistas(p);
ok(!sozinho(l), `o fio nunca aparece sem ele (${sozinho(l)} de ${l.length} quadros)`);
ok(l.some((x) => x.bola), 'e a viagem dele aparece');
await foto('frente-cronograma');
await vista('Mapa'); await p.mouse.move(1580, 500); await d.solta(2);
ok(await sentou(p, 'v1') && (await corpo(p)).op > 0.9, 'voltei ao Mapa: ele está na nota, à vista');
l = await vistas(p); ok(!sozinho(l), `na volta também não sobra fio (${sozinho(l)} de ${l.length})`);

/* 2. Uma janela por cima do quadro, e ele continua trabalhando atrás. */
await d.cena([v1, casa, nota('v2', 480, 420, 'Outra')], [muda('v1', 'Lista 1'), muda('v1', 'Lista 2'), muda('v2', 'Outra 2'), muda('v1', 'Lista 3')]);
ok(await sentou(p, 'v1'), 'está na nota');
await p.getByRole('button', { name: 'Compartilhar' }).first().click(); await p.waitForSelector('.dialog-back'); await p.waitForTimeout(420); await vistas(p);
for (const k of [2, 3, 4]) { await d.solta(k); await p.waitForTimeout(1500); }
await foto('frente-janela'); l = await vistas(p);
ok(!l.some((x) => x.ele || x.luz || x.fio > 24), `com a janela aberta nada dele passa por cima (${JSON.stringify({ ele: l.filter((x) => x.ele).length, luz: l.filter((x) => x.luz).length, fio: l.filter((x) => x.fio > 24).length, de: l.length })})`);
await p.mouse.click(6, 640); await some('.dialog-back', 3000); await p.mouse.move(1580, 500);
ok(await ate(p, (c) => c?.fase === 'sentado' && !c.tapado && c.op > 0.9, 'nz', 5000), 'fechei: ele está lá, à vista');

/* 3. Com uma ferramenta de desenho na mão ainda é o quadro: ele fica. */
await d.cena([v1, casa], [muda('v1', 'Lista 2')]); ok(await sentou(p, 'v1'), 'está na nota'); await p.waitForTimeout(400); await p.mouse.move(1100, 700);
const sumiu = [];
for (const [k, nome] of [['a', 'seta'], ['p', 'caneta'], ['e', 'borracha'], ['r', 'forma'], ['h', 'mão'], ['v', 'ponteiro']]) { await p.keyboard.press(k); await p.waitForTimeout(280); const c = await corpo(p); if (c && c.fase !== 'guardado' && (c.tapado || c.op < 0.9)) sumiu.push(nome); }
ok(!sumiu.length, `com seta, caneta, borracha ou forma na mão ele continua à vista (sumiu com: ${sumiu})`);

/* 4. Um card na tela inteira (ao reduzir, o quadro vai até o card: por isso esta cena é a última). */
const dev = { id: 'cod', type: 'dev', position: { x: 800, y: 40 }, width: 560, height: 420, data: { kind: 'codigo', title: 'Editor' } };
await d.cena([v1, casa, dev], [le(), muda('v1', 'Lista 2'), muda('v1', 'Lista 3')]);
ok(await sentou(p), 'leu o quadro');
await p.locator('[data-id="cod"] button[aria-label="Expandir"]').click(); await p.waitForFunction(() => document.body.classList.contains('cd-max')); await p.waitForTimeout(500); await p.mouse.move(1500, 60); await vistas(p);
for (const k of [2, 3]) { await d.solta(k); await p.waitForTimeout(1700); }
ok(await ate(p, (c) => c?.em === 'pilula' && c.fase === 'guardado' && c.mini === 1, 'nz', 3000), 'com o editor na tela inteira quem mostra ele é a pílula, sem lugar vazio');
await foto('frente-tela-inteira'); l = await vistas(p);
ok(!l.some((x) => x.ele || x.luz || x.fio > 24), `com o editor na tela inteira ele não anda por cima do código (${JSON.stringify({ ele: l.filter((x) => x.ele).length, luz: l.filter((x) => x.luz).length, fio: l.filter((x) => x.fio > 24).length, de: l.length })})`);
await p.locator('[data-id="cod"] button[aria-label="Reduzir"]').click(); await p.mouse.move(1580, 500);
ok(await ate(p, (c) => c?.fase === 'sentado' && !c.tapado && c.op > 0.9, 'nz', 5000), 'saí da tela inteira: ele volta a aparecer');
await fim();
