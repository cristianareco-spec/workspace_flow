// Editor de telas na versão web (0.42): a janela inteira em cima do exemplo. Nada sai do navegador.
// Uso: BASE=http://localhost:4173 node tests/telas-tela-0.42.mjs [pasta de fotos]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela, perguntasDaTela } = req('./apoio/ponte-tela.cjs'), pasta = process.argv[2]; if (pasta) mkdirSync(pasta, { recursive: true });
let n = 0; const erros = [], ok = (c, t, x) => { n++; if (!c) { erros.push(t); console.log('FALHOU', t, x === undefined ? '' : JSON.stringify(x)); } };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t, { a, b });
const nav = await chromium.launch(), recusas = [];

async function abrir(op = {}) {
  const t = await abrirTela(nav, { onde: 'workspace', w: 1280, h: 800, ...op }), { p } = t; p.on('console', (m) => { if (m.text().startsWith('[telas] aviso recusado')) recusas.push(m.text()); }); if (op.escuro) await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await p.locator('.tt-projeto').getByRole('button', { name: 'Telas' }).click(); await p.locator('.tl-web').waitFor(); await p.locator('.tl-espera').waitFor({ state: 'detached' }); await espera(500);
  const f = p.frameLocator('.tl-web'), meio = async (s, i = 0) => { const b = await f.locator(s).nth(i).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
  return {
    ...t, f, meio, clica: async (s, i = 0) => { if (await p.locator('.tp').count()) { await p.locator('.tp').getByRole('button', { name: 'Fechar os ajustes' }).click(); await espera(250); } const m = await meio(s, i); await p.mouse.move(m.x, m.y); await p.mouse.click(m.x, m.y); await espera(650); },
    css: (s, q, i = 0) => f.locator(s).nth(i).evaluate((e, k) => getComputedStyle(e)[k], q), conta: async () => (await p.locator('.tl-conta').count() ? Number.parseInt(await p.locator('.tl-conta').textContent(), 10) : 0),
    bt: (nome) => p.locator('.jn').getByRole('button', { name: nome }), foto: async (x) => { if (pasta) await p.screenshot({ path: `${pasta}/${x}.png` }); },
    linhas: () => p.locator('.tc-l').evaluateAll((l) => l.map((e) => ({ j: ['sai', 'entra'].find((c) => e.classList.contains(c)) ?? '', t: e.querySelector('code').textContent, m: [...e.querySelectorAll('mark')].map((m) => m.textContent).join('') }))),
  };
}

/* ---------- mexer, ver o código mudar e salvar ---------- */
{
  const t = await abrir(), { p, f, clica, css, conta, bt, meio, foto, linhas } = t;
  ok(await p.locator('.jn').count() === 1 && (await p.locator('.jn-barra b').textContent()) === 'Telas', 'o botão do cartão abre a janela Telas');
  ok(await f.locator('html').evaluate(() => innerWidth) === 1280, 'a página abre na largura de computador e é reduzida para caber');
  ok((await p.locator('.tc').textContent()).includes('Clique em qualquer parte da tela'), 'antes de escolher, o código diz o que fazer');
  await clica('.botao');
  ok((await p.locator('.tp h3').first().textContent()) === 'Botão' && await p.locator('.tp-corpo .tp-l').count() <= 6, 'o painel diz o que é e abre com pouca coisa', await p.locator('.tp-corpo').innerText());
  const liga = () => p.evaluate(() => { const g = document.querySelector('.tl-fio.v'), l = document.querySelector('.tc-linhas')?.getBoundingClientRect(), s = g?.getBoundingClientRect(), d = g?.querySelector('path')?.getAttribute('d')?.match(/-?[\d.]+/g)?.map(Number); return d && l ? { x1: d[0] + s.left, y1: d[1] + s.top, x2: d.at(-2) + s.left, y2: d.at(-1) + s.top, l: { x: l.left, y: l.top, b: l.bottom } } : null; });
  { const m = await meio('.botao'), g = await liga(); ok(g && Math.abs(g.x1 - (m.b.x + m.b.width)) < 9 && Math.abs(g.y1 - m.y) < 3 && Math.abs(g.x2 - g.l.x) < 12 && g.y2 >= g.l.y && g.y2 <= g.l.b, 'o fio liga o elemento à linha do código', { g, m: m.b }); }
  await bt('Aumentar: Espaço dos lados').click(); await espera(500);
  ok(await css('.botao', 'paddingLeft') === '20px' && await css('.botao', 'paddingRight') === '20px' && await conta() === 1, 'o + muda a página na hora', [await css('.botao', 'paddingLeft'), await conta()]);
  { const l = await linhas(), sai = l.filter((x) => x.j === 'sai').map((x) => x.m).join(''), entra = l.filter((x) => x.j === 'entra').map((x) => x.m).join(''); ok(/18px/.test(sai) && /20px/.test(entra), 'o código mostra o que sai e o que entra', { sai, entra }); }
  ok(await p.locator('.tl-fio.mudou.v').count() === 1, 'o fio acende com a mudança'); await foto('telas-mudou');
  // segurar o + é uma mudança só
  { const b = await bt('Aumentar: Cantos').boundingBox(); await p.mouse.move(b.x + 8, b.y + 8); await p.mouse.down(); await espera(900); await p.mouse.up(); await espera(500); const r = await css('.botao', 'borderTopLeftRadius'); ok(Number.parseFloat(r) >= 16 && await conta() === 2, 'segurar o + repete', r); await bt('Desfazer').first().click(); await espera(500); ok(await css('.botao', 'borderTopLeftRadius') === '10px' && await conta() === 1, 'e um desfazer volta o gesto inteiro', await css('.botao', 'borderTopLeftRadius')); await bt('Refazer').click(); await espera(400); ok(await css('.botao', 'borderTopLeftRadius') === r, 'o refazer traz de volta'); await bt('Desfazer').first().click(); await espera(400); }
  // escrever o número também vale
  { const i = p.locator('.tp').getByRole('textbox', { name: 'Espaço dos lados' }); await i.click(); await espera(80); await p.keyboard.type('27'); await p.keyboard.press('Enter'); await espera(500); ok(await css('.botao', 'paddingLeft') === '27px', 'escrever o número também vale', await css('.botao', 'paddingLeft')); ok(await p.evaluate(() => document.activeElement?.classList.contains('tl')), 'e o teclado volta para a tela'); }
  // cores, degradê e sombra
  await bt('Aumentar: Cantos').waitFor(); await p.locator('.tp').getByRole('tab', { name: 'Cores' }).click(); await p.locator('.tp').getByRole('radio', { name: 'Degradê' }).click(); await espera(500);
  ok(/^linear-gradient/.test(await css('.botao', 'backgroundImage')), 'a cor lisa vira degradê', await css('.botao', 'backgroundImage')); await p.locator('.tp').getByRole('radio', { name: 'Para baixo', exact: true }).click(); await espera(400); ok(/to bottom|180deg/.test(await css('.botao', 'backgroundImage')) || /^linear-gradient\(rgb/.test(await css('.botao', 'backgroundImage')), 'e a direção muda', await css('.botao', 'backgroundImage'));
  await p.locator('.tp').getByRole('radio', { name: 'Liso' }).click(); await espera(400); ok(await css('.botao', 'backgroundImage') === 'none', 'e volta a ser lisa');
  await p.locator('.tp').getByRole('tab', { name: 'Sombra' }).click(); await p.locator('.tp').getByRole('radio', { name: 'Média' }).click(); await espera(400); ok(/rgba?\(/.test(await css('.botao', 'boxShadow')), 'a sombra pronta entra', await css('.botao', 'boxShadow')); await foto('telas-sombra');
  // o texto, por dois cliques
  { const m = await meio('article.cartao h3'); await p.keyboard.press('Escape'); await espera(300); ok(await p.locator('.tp').count() === 0 && await p.locator('.jn').count() === 1, 'Esc solta o elemento e não fecha a janela'); await p.mouse.dblclick(m.x, m.y); await espera(600); await p.keyboard.press('Control+A'); await p.keyboard.type('Caneca verde'); await p.keyboard.press('Enter'); await espera(600); ok(await f.locator('article.cartao h3').first().textContent() === 'Caneca verde', 'dois cliques trocam o texto'); }
  ok(await p.locator('.tc-abas button').count() === 2, 'as mudanças de dois arquivos aparecem em duas abas', await p.locator('.tc-abas').allInnerTexts());
  await bt('Salvar no código').click(); await p.locator('.tl-faixa.ok').waitFor({ timeout: 15_000 }); ok(/^Salvo em 2 arquivos\./.test((await p.locator('.tl-faixa').innerText()).trim()) && await conta() === 0, 'salvar diz onde gravou', await p.locator('.tl-faixa').innerText()); await foto('telas-salvo');
  ok(await css('.botao', 'paddingLeft') === '27px' && await f.locator('article.cartao h3').first().textContent() === 'Caneca verde', 'e a página fica com o código novo');
  await bt('Desfazer').first().click(); await p.locator('.tl-faixa').waitFor(); await espera(1500); ok(await css('.botao', 'paddingLeft') === '18px' && await f.locator('article.cartao h3').first().textContent() === 'Caneca azul', 'desfazer depois de salvar devolve os arquivos', [await css('.botao', 'paddingLeft'), await f.locator('article.cartao h3').first().textContent(), await p.locator('.tl-faixa').innerText()]);
  // só neste: a IA trabalha no app
  await clica('article.cartao', 3); await p.locator('.tp').getByRole('tab', { name: 'Básico' }).click(); await bt('Aumentar: Espaço por dentro').click(); await espera(500); ok(await p.locator('.tc-vale.on').innerText().then((x) => /4 nesta tela/.test(x)), 'diz quantos mudam juntos'); ok(await css('article.cartao', 'paddingTop', 0) === await css('article.cartao', 'paddingTop', 3), 'e a prévia muda todos eles');
  await p.getByRole('button', { name: 'Só neste, com a IA' }).click(); await espera(400); ok((await p.locator('body').innerText()).includes('Os agentes trabalham no app para computador'), '"Só neste" na web explica onde a IA trabalha');
  // usar a página
  await p.getByRole('radio', { name: 'Usar' }).click(); await espera(300); ok(await p.locator('.tp').count() === 0, 'no modo de usar o painel sai da frente'); await clica('.botao'); ok(await p.locator('.tp').count() === 0, 'e o clique é da página'); await p.getByRole('radio', { name: 'Editar' }).click(); await espera(300);
  // fechar com mudança por salvar pergunta
  const falas = []; let sim = false; const passou = await perguntasDaTela(p, falas, () => sim);
  await bt('Fechar janela').click(); await passou(); ok(falas[0] === 'Fechar sem salvar as alterações?' && await p.locator('.jn').count() === 1, 'fechar com mudança pergunta', falas); sim = true; await bt('Fechar janela').click(); await passou(); await p.locator('.jn').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {}); ok(await p.locator('.jn').count() === 0, 'e com o sim fecha');
  await p.locator('.tt-projeto').getByRole('button', { name: 'Telas' }).click(); await p.locator('.tl-espera').waitFor({ state: 'detached' }); await espera(700); ok(await css('article.cartao', 'paddingTop', 0) === '16px', 'aberta de novo, a tela vem limpa'); falas.length = 0; await bt('Fechar janela').click(); await espera(500); ok(!falas.length && await p.locator('.jn').count() === 0, 'sem mudança fecha sem perguntar');
  ok(!t.erros.length, 'nenhum erro na página', t.erros); await t.fecha();
}

/* ---------- o código numa janela dele ---------- */
{
  const t = await abrir({ w: 1440, h: 900 }), { p, clica, bt, foto, css } = t; await clica('.botao'); await bt('Aumentar: Espaço dos lados').click(); await espera(400);
  const larg = async (i) => (await p.locator('.jn').nth(i).boundingBox()).width, antes = await larg(0); await bt('Soltar numa janela').click(); await espera(900);
  ok(await p.locator('.jn').count() === 2 && await p.locator('.jn .tl .tc').count() === 0 && await p.locator('.jn > .jn-corpo > .tc').count() === 1, 'soltar abre o código em outra janela'); ok(await larg(0) < antes - 250, 'e a tela cede o lugar dele');
  const pontas = () => p.evaluate(() => { const g = document.querySelector('.fr-area > .tl-fio.v'), s = g?.getBoundingClientRect(), d = g?.querySelector('path')?.getAttribute('d')?.match(/-?[\d.]+/g)?.map(Number), c = document.querySelector('.jn > .jn-corpo > .tc')?.getBoundingClientRect(); return d ? { x2: d.at(-2) + s.left, y2: d.at(-1) + s.top, c: [c.left, c.top, c.right, c.bottom] } : null; });
  { const g = await pontas(); ok(g && g.x2 > g.c[0] - 4 && g.x2 < g.c[2] && g.y2 > g.c[1] && g.y2 < g.c[3], 'o fio liga as duas janelas', g); }
  { const b = await p.locator('.jn').nth(1).locator('.jn-barra').boundingBox(), a = await pontas(); await p.mouse.move(b.x + 160, b.y + 18); await p.mouse.down(); await p.mouse.move(b.x + 130, b.y + 98, { steps: 6 }); await p.mouse.up(); await espera(700); const g = await pontas(); ok(g && Math.abs(g.y2 - a.y2 - 80) < 25, 'e acompanha a janela arrastada', { a, g }); await foto('telas-solto'); }
  { const b = await p.locator('.jn').nth(1).locator('.jn-barra').boundingBox(); await p.mouse.move(b.x + 160, b.y + 18); await p.mouse.down(); await p.mouse.move(b.x + 160, b.y - 72, { steps: 5 }); await p.mouse.up(); await espera(400); }
  { const c = await p.locator('.jn').nth(1).locator('.jn-canto').boundingBox(), l = await larg(1); await p.mouse.move(c.x + 8, c.y + 8); await p.mouse.down(); await p.mouse.move(c.x - 40, c.y - 60, { steps: 5 }); await p.mouse.up(); await espera(300); ok(Math.abs(await larg(1) - (l - 48)) < 14, 'a janela do código estica como as outras', [l, await larg(1)]); }
  await bt('Aumentar: Espaço dos lados').click(); await espera(500); ok(/24px/.test((await t.linhas()).filter((x) => x.j === 'entra').map((x) => x.m).join('')), 'o código solto continua mudando junto', await css('.botao', 'paddingLeft'));
  await bt('Encaixar na tela').click(); await espera(800); ok(await p.locator('.jn').count() === 1 && await p.locator('.jn .tl .tc').count() === 1 && await larg(0) > antes - 90, 'encaixar traz o código de volta');
  await bt('Soltar numa janela').click(); await espera(700); const passou = await perguntasDaTela(p, [], () => true); await p.locator('.jn').first().getByRole('button', { name: 'Fechar janela' }).click(); await passou(); await espera(500); ok(await p.locator('.jn').count() === 0, 'fechar a tela leva o código junto');
  ok(!t.erros.length, 'nenhum erro na página com o código solto', t.erros); await t.fecha();
}

/* ---------- tamanhos de computador, claro e escuro ---------- */
for (const [w, h, escuro] of [[1024, 640, false], [1280, 720, true], [1440, 900, false], [1920, 1080, true]]) {
  const nome = `${w}x${h}${escuro ? ' escuro' : ''}`, t = await abrir({ w, h, escuro }), { p, clica, foto } = t; await clica('article.cartao', 1); await p.locator('.tp').getByRole('button', { name: 'Aumentar: Cantos' }).click(); await espera(500);
  const m = await p.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s)?.getBoundingClientRect(); return e && { x: e.left, y: e.top, d: e.right, b: e.bottom }; }, ops = document.querySelector('.tl-ops'), est = [...document.querySelectorAll('.tl h2, .tl h3, .tl h4')];
    return { ops: ops.scrollWidth - ops.clientWidth, salvar: r('.tl-ops .btn.p'), janela: r('.jn'), painel: r('.tp'), palco: r('.tl-palco'), codigo: r('.tc-linhas'), semMarca: est.filter((e) => !(e.closest('.tit')?.querySelector('.tit-m')?.getBoundingClientRect().width > 10)).map((e) => e.textContent), lado: document.querySelector('.tp').scrollWidth - document.querySelector('.tp').clientWidth };
  });
  const dentro = (a, b) => a && b && a.x >= b.x - 1 && a.y >= b.y - 1 && a.d <= b.d + 1 && a.b <= b.b + 1;
  ok(m.ops <= 0 && dentro(m.salvar, m.janela), `${nome}: a barra cabe e o Salvar aparece`, m); ok(dentro(m.painel, m.palco) && m.lado <= 0, `${nome}: o painel cabe na tela`, m); ok(m.codigo.b - m.codigo.y > 100, `${nome}: dá para ler o código`, m.codigo); ok(!m.semMarca.length, `${nome}: todo título tem marca`, m.semMarca);
  await foto(`telas-${w}x${h}`); ok(!t.erros.length, `${nome}: nenhum erro`, t.erros); await t.fecha();
}
/* ---------- o painel inteiro: cada ajuste muda a tela, e tudo junto é gravado e desfeito ---------- */
{
  const t = await abrir(), { p, f, clica, css, conta, bt } = t, tp = p.locator('.tp'), aba = async (x) => { await tp.getByRole('tab', { name: x }).click(); await espera(250); };
  const grupo = (x) => tp.getByRole('radiogroup', { name: x, exact: true }), radio = (g, x) => grupo(g).getByRole('radio', { name: x, exact: true });
  // um ajuste: a tela muda como se espera e nenhuma mudança some
  const muda = async (nome, faz, le, bom) => { const antes = await conta(), era = await le(); await faz(); await espera(450); const ficou = await le(), c = await conta(); ok(bom(ficou, era) && c >= antes && c > 0, nome, { era, ficou, antes, c }); };
  const px = (v) => Number.parseFloat(v), b = (q) => () => css('.botao', q);
  await clica('.botao');
  await aba('Medidas');
  await muda('Medidas: a largura cresce', () => bt('Aumentar: Largura').click(), b('width'), (v, a) => px(v) > px(a));
  await muda('Medidas: o espaço por fora entra nos quatro lados', () => bt('Aumentar: Espaço por fora').click(), async () => [await css('.botao', 'marginTop'), await css('.botao', 'marginLeft')].join(), (v) => v === '4px,4px');
  await aba('Cores');
  // as cores do projeto vêm primeiro: as bolinhas oferecidas são cores que a própria página usa
  { const usadas = await f.locator('body').evaluate(() => window.__telas.tema().cores.map(([c]) => c.slice(0, 7).toLowerCase())), vistas = await grupo('Cor do fundo').locator('.tp-cor').evaluateAll((l) => l.map((x) => (x.getAttribute('title') ?? '').trim().split(/\s+/).pop().slice(0, 7).toLowerCase())); ok(vistas.length >= 3 && vistas.every((c) => usadas.includes(c)), 'Cores: as bolinhas oferecidas primeiro são as cores que o projeto já usa', { vistas, usadas: usadas.slice(0, 8) }); }
  await muda('Cores: a transparência', () => bt('Diminuir: Opacidade').click(), b('opacity'), (v) => v === '0.95');
  await muda('Cores: a cor da letra, pela bolinha', () => grupo('Cor da letra').locator('.tp-cor:not(.on)').first().click(), b('color'), (v, a) => v !== a);
  await muda('Cores: o fundo, pelo código da cor', async () => { await bt('Mais cores: Cor do fundo').click(); const i = tp.getByRole('textbox', { name: 'Cor do fundo: código da cor' }); await i.click(); await i.fill('#112233'); await p.keyboard.press('Enter'); }, b('backgroundColor'), (v) => v === 'rgb(17, 34, 51)');
  await aba('Texto');
  await muda('Texto: o tamanho da letra', () => bt('Aumentar: Tamanho da letra').click(), b('fontSize'), (v) => v === '15px');
  await muda('Texto: o peso da letra', () => tp.locator('select.tp-sel').selectOption('400'), b('fontWeight'), (v) => v === '400');
  await muda('Texto: alinhar no meio', () => radio('Alinhar o texto', 'No meio').click(), b('textAlign'), (v) => v === 'center');
  await muda('Texto: a altura da linha', () => bt('Aumentar: Altura da linha').click(), b('lineHeight'), (v, a) => v !== a && px(v) > 0);
  await muda('Texto: o espaço entre as letras', () => bt('Aumentar: Espaço entre letras').click(), b('letterSpacing'), (v) => v === '0.25px');
  await aba('Borda');
  await muda('Borda: a grossura já nasce lisa', () => bt('Aumentar: Grossura da borda').click(), async () => [await css('.botao', 'borderTopWidth'), await css('.botao', 'borderTopStyle')].join(), (v) => v === '1px,solid');
  await muda('Borda: o jeito tracejado', () => radio('Jeito', 'Tracejada').click(), b('borderTopStyle'), (v) => v === 'dashed');
  await muda('Borda: a cor da borda', () => grupo('Cor da borda').locator('.tp-cor:not(.on)').first().click(), b('borderTopColor'), (v, a) => v !== a);
  await aba('Sombra');
  await muda('Sombra: a pronta', () => tp.getByRole('radio', { name: 'Média' }).click(), b('boxShadow'), (v) => /rgba?\(/.test(v));
  await muda('Sombra: o ajuste fino', async () => { await tp.getByRole('button', { name: 'Ajuste fino' }).click(); await espera(200); await bt('Aumentar: Desfoque').click(); }, b('boxShadow'), (v, a) => v !== a && /rgba?\(/.test(v));
  // quem organiza os filhos ganha a aba Alinhar
  await clica('article.cartao', 1); await tp.getByRole('button', { name: 'Em volta' }).click(); await espera(500); ok((await tp.getByRole('tab').allInnerTexts()).includes('Alinhar'), 'a lista de cartões tem a aba Alinhar', await tp.getByRole('tab').allInnerTexts());
  await aba('Alinhar');
  await muda('Alinhar: de cima a baixo, no meio', () => radio('De cima a baixo', 'No meio').click(), () => css('.vitrine', 'alignItems'), (v) => v === 'center');
  await muda('Alinhar: o vão entre os itens', () => bt('Aumentar: Vão entre os itens').click(), () => css('.vitrine', 'gap'), (v, a) => px(v) > px(a));
  // tudo isso vai para o código de uma vez, a tela recarrega igual, e desfazer devolve
  const quer = { opacity: await css('.botao', 'opacity'), fontSize: await css('.botao', 'fontSize'), borderTopStyle: await css('.botao', 'borderTopStyle'), letterSpacing: await css('.botao', 'letterSpacing'), backgroundColor: await css('.botao', 'backgroundColor'), boxShadow: await css('.botao', 'boxShadow'), marginTop: await css('.botao', 'marginTop') }, vao = await css('.vitrine', 'gap');
  await bt('Salvar no código').click(); await p.locator('.tl-faixa.ok').waitFor({ timeout: 15_000 }).catch(() => {}); ok(/^Salvo em /.test((await p.locator('.tl-faixa').innerText().catch(() => '')).trim()) && await conta() === 0, 'os ajustes do painel são gravados juntos', await p.locator('.tl-faixa').innerText().catch(() => 'sem faixa'));
  { const tem = {}; for (const k of Object.keys(quer)) tem[k] = await css('.botao', k); eq(tem, quer, 'e a tela recarregada mostra cada um deles'); ok(await css('.vitrine', 'gap') === vao && await css('.vitrine', 'alignItems') === 'center', 'e os da lista também', [await css('.vitrine', 'gap'), await css('.vitrine', 'alignItems')]); }
  await bt('Desfazer').first().click(); await p.locator('.tl-faixa').waitFor(); await espera(1500); ok(await css('.botao', 'opacity') === '1' && await css('.botao', 'fontSize') === '14px' && await css('.botao', 'borderTopStyle') === 'none' && await css('.vitrine', 'alignItems') !== 'center', 'desfazer devolve tudo', [await css('.botao', 'opacity'), await css('.botao', 'fontSize'), await css('.botao', 'borderTopStyle'), await css('.vitrine', 'alignItems')]);
  ok(!t.erros.length, 'o painel inteiro: nenhum erro', t.erros); await t.fecha();
}
eq(recusas, [], 'no uso normal, o editor não joga fora nenhum aviso da página');
await nav.close(); console.log(erros.length ? `\ntelas-tela: ${erros.length} de ${n} falharam` : `\ntelas-tela: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
