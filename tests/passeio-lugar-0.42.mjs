// Novelos andando (0.42): sentam no elemento certo, a fala não cobre a barra de cima e ninguém some atrás de painel ou pílula.
// node tests/passeio-lugar-0.42.mjs [pasta das fotos]
import { abrir } from './util-mutirao.mjs';
import { ate, caixas, cardDe, colher, corpo, diretor, fase, le, muda, nota, sentou, vigiar } from './util-passeio.mjs';
const { p, ok, foto, roteiro, montar, ir, tem, fim } = await abrir(process.argv[2], { movimento: 'no-preference' });
await montar();
const d = diretor({ p, roteiro }), dentro = (y, [, a, , b], k = 14) => y >= a - k && y <= b + k;
const casa = cardDe('nz', 900, 60), roda = async (n, dy, ctrl) => { if (ctrl) await p.keyboard.down('Control'); for (let i = 0; i < n; i++) { await p.mouse.wheel(0, dy); await p.waitForTimeout(50); } if (ctrl) await p.keyboard.up('Control'); await p.waitForTimeout(250); };
const barra = 52; // o fim da barra de cima
await d.quadro([casa]); await ir('/espacos/eq'); await tem('.nv-el', ''); await p.waitForTimeout(900); await vigiar(p);

/* 1. Card que a rolagem da fase escondeu: senta na fase, nunca em cima de outro cliente. */
await d.cena([...fase(0, 'Lead', 14, 60), casa], [{ usa: [['mover_card', { espaco_id: 'eq', cards: [{ card_id: 'pc-0-1', titulo: 'Cliente que mudou' }] }]] }, { usa: [['mover_card', { espaco_id: 'eq', cards: [{ card_id: 'pc-0-13', titulo: 'O último mudou' }] }]] }], { ate: 0 });
const f0 = await p.locator('.react-flow__node-pipe').first().boundingBox(); await p.mouse.move(f0.x + 150, f0.y + 400); await roda(8, 160); await p.mouse.move(1500, 880); await p.waitForTimeout(250);
ok(await p.evaluate(() => !document.querySelector('[data-id="pc-0-1"]')), 'o card que vai mudar está escondido pela rolagem');
await d.solta(1);
ok(await sentou(p, 'ph-0'), `senta na fase (${JSON.stringify((await corpo(p))?.no)})`);
let c = await corpo(p), x = await caixas(p, '[data-id="ph-0"]');
ok(c.pes && c.pes[1] < x.el[1] + 90 && (!x.anel || (Math.abs(x.anel[0] - x.el[0]) < 6 && Math.abs(x.anel[1] - x.el[1]) < 6)), `no alto dela, e quem responde é a fase, não outro cliente (${JSON.stringify([c.pes, x])})`);
await foto('lugar-fase');
// Este também está guardado, abaixo da janela da fase.
await p.mouse.move(f0.x + 150, f0.y + 400); await roda(8, -160); await p.mouse.move(1500, 880); await colher(p); await d.solta(2);
ok(await p.waitForFunction(() => window.corpo('nz')?.texto.length > 0 && window.S.getState().trabalhos[0].passos.length > 1, null, { timeout: 5000 }).then(() => true, () => false), 'mudou o último da fase'); await sentou(p, 'ph-0', 'nz', 4000);
// O primeiro voltou a aparecer com a rolagem: ele pode passar por lá antes. O que não pode é apontar para onde o último estaria.
const passou = (await colher(p)).filter((s) => s.aparece && s.em === 'no'); c = await corpo(p);
ok(passou.every((s) => ['ph-0', 'pc-0-1'].includes(s.no) && !s.fora) && c.no === 'ph-0', `card abaixo da janela da fase: ele fala da fase, sem apontar para fora da tela (${[...new Set(passou.map((s) => s.no))]})`);

/* 2. Ramo fechado: não passeia por onde os filhos estariam. */
const tema = (id, x0, y, mais = {}) => ({ id, type: 'card', position: { x: x0, y }, data: { title: id, ...mais }, width: 220, height: 110 }), seta = (a, b) => ({ id: `${a}-${b}`, source: a, target: b });
await d.cena([tema('Lançamento', 60, 200, { collapsed: true }), tema('f1', 420, 80), tema('f2', 420, 240), tema('f3', 420, 400), nota('v1', 60, 420, 'À vista'), casa], [le()], { edges: ['f1', 'f2', 'f3'].map((b) => seta('Lançamento', b)) });
await colher(p); ok(await sentou(p), 'leu um quadro com ramo fechado'); await p.waitForTimeout(3700);
const vistos = [...new Set((await colher(p)).filter((s) => s.aparece && s.em === 'no').map((s) => s.no))];
ok(vistos.length > 0 && vistos.every((n) => ['Lançamento', 'v1'].includes(n)), `só passa pelo que dá para ver (${vistos})`);

/* 3. Frase comprida: duas linhas, sem sair da janela nem cobrir a barra de cima. */
const longa = 'foi para Proposta enviada; e o texto continua por muitas palavras até passar de qualquer etiqueta que caiba na tela';
await d.cena([...fase(0, 'Lead', 6, 60), ...fase(1, 'Proposta enviada', 1, 420), casa], [{ usa: [['mover_card', { espaco_id: 'eq', cards: Array.from({ length: 6 }, (_, j) => ({ card_id: `pc-0-${j}`, para_fase: 'ph-1' })) }]] }]);
ok(await ate(p, (s) => s?.fase === 'sentado' && s.fala === 'toda'), 'moveu seis cards e conta'); await p.waitForTimeout(350);
c = await corpo(p); x = await caixas(p);
ok(c.falaAlt <= 64 && x.fala[1] >= barra - 1, `a fala tem no máximo duas linhas e fica abaixo da barra (${c.falaAlt} px, topo em ${x.fala[1]}, "${c.texto}")`);
await foto('lugar-frase');
// Elemento acima da vista, e outro maior que a tela.
await d.cena([nota('alto', 420, -900, 'Lá em cima'), nota('grande', 60, -300, 'Grande', 300, 1700), casa], [muda('alto', longa), muda('grande', longa)], { ate: 0 });
await p.evaluate(() => window.S.setState({ novelos: window.S.getState().novelos })); await d.solta(1);
const semCasa = () => p.evaluate(() => { const q = window.S.getState().boards.eq; window.S.getState().replaceBoard('eq', { nodes: q.nodes.filter((n) => n.type !== 'novelo'), edges: [] }); });
await semCasa(); ok(await sentou(p, 'alto'), 'mexeu em algo acima da vista: espera na beira'); await p.waitForTimeout(300);
c = await corpo(p); x = await caixas(p); ok(c.fora && x.fala[1] >= barra - 1, `na beira de cima a fala não entra na barra (${x.fala})`);
await d.solta(2); ok(await sentou(p, 'grande'), 'num elemento maior que a tela'); await p.waitForTimeout(200);
x = await caixas(p, '[data-id="grande"]'); const topo = x.anel && Math.min(...[...x.recorte.matchAll(/px (-?[\d.]+)px/g)].map((m) => Number(m[1]))) + x.anel[1];
ok(x.fala[1] >= barra - 1 && (!x.anel || topo >= barra - 1), `a fala e a luz do elemento ficam abaixo da barra (${JSON.stringify([x, topo])})`);
await foto('lugar-grande');

/* 4. Elemento abaixo da vista, bem onde fica a pílula: ele espera acima dela. */
await d.cena([nota('v1', 60, 60, 'À vista'), ...[480, 700, 900].map((a, i) => nota('b' + i, a, 1500, 'Embaixo'))], [muda('b0', 'a'), muda('b1', 'b'), muda('b2', 'c')]);
for (let i = 0; i < 3; i++) {
  await d.solta(i + 1); ok(await sentou(p, 'b' + i), `mexeu em b${i}, abaixo da vista`); await p.waitForTimeout(420);
  c = await corpo(p); x = await caixas(p);
  const naLargura = x.ilha && c.pes[0] > x.ilha[0] - 20 && c.pes[0] < x.ilha[2] + 20;
  ok(c.fora && !c.tapado && c.op > 0.9 && (!naLargura || c.pes[1] <= x.ilha[1]), `aparece acima da pílula, apontando para baixo (${JSON.stringify([c.pes, c.tapado, x.ilha])})`);
}
await foto('lugar-pilula');

/* 5. Escolher uma nota não espanta quem está nas outras; e em cima da nota escolhida ele dá licença para a barra de ações. */
await d.cena([nota('v1', 60, 60, 'Preço'), nota('v2', 60, 260, 'Fotos'), nota('v3', 60, 460, 'Quem'), casa], { Zé: [muda('v1', 'Preço novo')], Pingo: [muda('v2', 'Fotos novas')] });
await d.comeca('np'); ok(await sentou(p, 'v1') && await sentou(p, 'v2', 'np'), 'um em cada nota'); await p.waitForTimeout(450); await colher(p);
await p.locator('[data-id="v3"]').click({ position: { x: 30, y: 90 } }); await p.mouse.move(1500, 880); await p.waitForTimeout(1100);
ok((await colher(p)).every((s) => s.fase === 'sentado' && s.em === 'no' && !s.fora), 'cliquei numa terceira nota: ninguém sai do lugar');
await p.keyboard.press('Escape'); await p.locator('[data-id="v2"]').click({ position: { x: 30, y: 90 } }); await p.mouse.move(1500, 880);
ok(await ate(p, (s) => s?.licenca && s.op < 0.35, 'np', 2500), 'cliquei na nota dele: ele fica quase transparente e a barra de ações aparece'); await foto('lugar-escolhida');
await p.keyboard.press('Escape'); await p.mouse.click(700, 800); ok(await ate(p, (s) => !s || !s.licenca, 'np', 2500), 'soltei: volta ao normal');

/* 6. Painéis da direita: o que ficou debaixo deles está fora da vista, e ele espera na beira, à mostra. */
await d.cena([nota('v1', 1300, 260, 'Debaixo do painel'), cardDe('nz', 60, 60)], [muda('v1', 'Mudou')]);
ok(await sentou(p, 'v1'), 'mudou uma nota à direita');
await p.getByRole('button', { name: 'Comentários' }).first().click();
ok(await ate(p, (s) => s && !s.tapado && (s.em === 'casa' || s.fora), 'nz', 5000), 'abri os comentários por cima dela: ele não some atrás do painel'); await foto('lugar-painel');
await fim();
