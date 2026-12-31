/**
 * O APK Star no app de verdade, com o programa em Rust de verdade: ler um APK sem Android nenhum e editar uma tela ao vivo.
 *
 * A tela é um Chromium sem janela, do tamanho de um celular, com um projeto React no servidor de desenvolvimento dele. O teste
 * usa a porta de depuração dele (a opção para desenvolvedores), porque aqui não há aparelho. O que a pessoa faz é igual: clica
 * na imagem que o trama mostra, muda, desfaz, digita, salva, e o arquivo muda no disco. Depois a ligação cai com trabalho por salvar.
 *
 *   npx vite build && (cd star && cargo build -p apk-star) && xvfb-run -a -s "-screen 0 1600x1000x24" node tests/star-app.mjs --apks pasta [--fotos pasta]
 * Os APKs são inventados: saem da feature `fixtures` de star/. A pasta precisa ter o estrela.apk.
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { chromium } from './apoio/telas-sessao.mjs';
import { abrirFrota } from './apoio/app-frota.mjs';
import { portaLivre, projetoReact, todos } from './apoio/star-projeto.mjs';
const opcao = (x) => (process.argv.includes(x) ? process.argv[process.argv.indexOf(x) + 1] : ''), fotos = opcao('--fotos'), apks = opcao('--apks'); if (!apks) { console.error('Diga onde estão os APKs do teste: --apks pasta'); process.exit(2); } if (fotos) fs.mkdirSync(fotos, { recursive: true });
let n = 0; const erros = [], espera = (ms) => new Promise((r) => { setTimeout(r, ms); }), ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? '  ok  ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)?.slice(0, 500)); }, eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });
const ate = async (f, ms = 15_000) => { const fim = Date.now() + ms; for (;;) { const v = await Promise.resolve().then(f).catch(() => false); if (v || Date.now() > fim) return v; await espera(80); } };

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-star-')), proj = await projetoReact(T), porta = await portaLivre(); let nav, pg;
/** O "aparelho": abre, e abre de novo na mesma porta depois de cair. */
const ligaTela = async () => { nav = await chromium.launch({ args: [`--remote-debugging-port=${porta}`] }); pg = await (await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage(); await pg.goto(proj.url); await pg.locator('.botao').first().waitFor(); };
await ligaTela();
const css = (sel, p, i = 0) => pg.locator(sel).nth(i).evaluate((e, q) => getComputedStyle(e)[q], p);
const t = await abrirFrota(''), { app, page: p } = t; p.setDefaultTimeout(15_000);
const tamanho = async (w, h) => { await app.evaluate(({ BrowserWindow }, [x, y]) => BrowserWindow.getAllWindows()[0].setContentSize(x, y), [w, h]); await espera(700); }, tema = (v) => p.evaluate((x) => { document.documentElement.dataset.theme = x; }, v), escolhe = (f) => app.evaluate(({ dialog }, x) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [x] }); }, f);
const foto = async (nome) => { if (!fotos) return; for (const [v, d] of [['light', 'claro'], ['dark', 'escuro']]) for (const [w, h] of [[1280, 800], [1024, 640]]) { await tema(v); await tamanho(w, h); await espera(350); await p.screenshot({ path: `${fotos}/${nome}-${d}-${w}.png` }); } await tema('light'); await tamanho(1280, 800); };
const bt = (nome) => p.locator('.jn').getByRole('button', { name: nome, exact: true }), conta = async () => (await p.locator('.tl-conta').count() ? Number.parseInt(await p.locator('.tl-conta').innerText(), 10) : 0), calma = async () => { await ate(async () => !(await p.locator('.tc .carregando, .tp-achando').count())); await espera(500); };
/** Onde um elemento da tela de lá aparece dentro do trama. */
const ponto = async (sel, i = 0, fx = .5, fy = .5) => { const c = await pg.locator(sel).nth(i).boundingBox(), v = await pg.evaluate(() => [visualViewport.width, visualViewport.height]), b = await p.locator('.tl-espelho').boundingBox(); return { x: b.x + ((c.x + c.width * fx) / v[0]) * b.width, y: b.y + ((c.y + c.height * fy) / v[1]) * b.height, k: b.width / v[0] }; };
const clica = async (sel, i = 0, fx = .5, fy = .5) => { if (await p.locator('.tp').count()) { await bt('Fechar os ajustes').click(); await espera(250); } const q = await ponto(sel, i, fx, fy); await p.mouse.move(q.x, q.y); await p.mouse.click(q.x, q.y); await calma(); };
const faixa = async () => { await p.locator('.tl-faixa').waitFor(); return (await p.locator('.tl-faixa span').first().innerText()).trim(); };
/** A cor de um ponto da imagem que o trama desenhou, na posição de um elemento de lá. */
const corDaImagem = async (sel, i = 0, fx = .5, fy = .5) => { const q = await ponto(sel, i, fx, fy); return p.locator('.tl-espelho canvas').evaluate((c, [x, y]) => { const b = c.getBoundingClientRect(); return [...c.getContext('2d').getImageData(Math.round(((x - b.left) / b.width) * c.width), Math.round(((y - b.top) / b.height) * c.height), 1, 1).data].slice(0, 3); }, [q.x, q.y]); }, perto = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 14);

try {
  await tamanho(1280, 800); const ANTES = todos(proj.pasta), CSS = proj.ler('src/app.css');
  /* ---------- ler um APK, sem Android nenhum ---------- */
  await p.evaluate(() => { location.hash = '#/apk-star'; }); await p.getByRole('button', { name: 'Escolher um APK' }).waitFor(); await foto('1-comeco');
  await escolhe(path.join(apks, 'estrela.apk')); await p.getByRole('button', { name: 'Escolher um APK' }).click(); await p.locator('.as-ficha h2').first().waitFor(); const ficha = await p.locator('.as-ficha').innerText();
  ok(/com\.\w+/.test(ficha) && /Android/.test(ficha), 'o programa de verdade leu o APK e a ficha apareceu', ficha.slice(0, 200)); ok(/é preciso um Android/.test(await p.locator('.as-lado').innerText()), 'sem Android, a tela diz o que falta');
  eq(await p.locator('.as-dev').evaluate((e) => e.open), false, 'a opção do Chrome fica fechada, para quem desenvolve');

  /* ---------- da ficha para a tela ao vivo ---------- */
  await p.locator('.as-dev > summary').click(); await foto('2-ficha'); const campo = p.getByLabel('Porta'); await campo.fill('abc'); await p.getByRole('button', { name: 'Ligar', exact: true }).click(); ok(/A porta é um número/.test(await p.locator('.as-dev').innerText()), 'porta errada é dita ali mesmo');
  await campo.fill(String(porta)); await p.getByRole('button', { name: 'Ligar', exact: true }).click(); const pasta = p.getByRole('dialog', { name: 'Onde está o código' }); await pasta.waitFor(); await foto('3-pasta'); await p.keyboard.press('Escape'); await espera(200); eq([await pasta.count(), await p.locator('.as-ficha').count()], [0, 1], 'Esc desiste e a ficha continua');
  await p.getByRole('button', { name: 'Ligar', exact: true }).click(); await pasta.waitFor(); await escolhe(proj.pasta); await pasta.getByRole('button', { name: 'Escolher uma pasta' }).click();
  await p.locator('.tl-espelho').waitFor(); eq(await p.locator('.jn-barra b').allInnerTexts(), ['Telas ao vivo'], 'o Editor de telas abre com a tela de fora'); ok(await ate(async () => perto(await corDaImagem('.botao', 0, .08), [185, 28, 28])), 'a imagem da tela aparece no lugar certo', await corDaImagem('.botao', 0, .08));
  eq(await p.locator('.tl-faixa').count(), 0, 'e nada para resolver'); const b0 = await p.locator('.tl-espelho').boundingBox(); ok(Math.abs(b0.width / b0.height - 390 / 844) < .01, 'na proporção do celular', b0); await foto('4-tela');

  /* ---------- escolher, mudar, desfazer ---------- */
  await clica('.botao', 0); await p.locator('.tp h3').first().waitFor(); ok(/Botao\.jsx/.test(await p.locator('.tc').innerText()), 'o clique na imagem acha o código do botão', await p.locator('.tc').innerText()); { const a = await pg.locator('.botao').first().boundingBox(), q = await ponto('.botao'), tp = await p.locator('.tp').boundingBox(); ok(Math.hypot(Math.max(0, tp.x - q.x, q.x - tp.x - tp.width), Math.max(0, tp.y - q.y, q.y - tp.y - tp.height)) < 400 && a, 'o painel abre perto dele', tp); }
  await bt('Aumentar: Espaço dos lados').click(); ok(await ate(async () => await css('.botao', 'paddingLeft') !== '20px'), 'o + do painel muda a tela de lá'); eq([await conta(), proj.ler('src/app.css') === CSS], [1, true], 'conta uma mudança, e nada foi gravado'); await espera(400); await foto('5-mudou');
  await bt('Desfazer').first().click(); ok(await ate(async () => await css('.botao', 'paddingLeft') === '20px'), 'desfazer volta'); await bt('Refazer').click(); ok(await ate(async () => await css('.botao', 'paddingLeft') !== '20px'), 'e refazer traz de volta'); const quero = await css('.botao', 'paddingLeft');

  /* ---------- a janela muda de tamanho: a imagem recomeça, e não pode congelar ---------- */
  for (const [w, h] of [[1024, 640], [1500, 900], [1100, 700], [1440, 900], [1280, 800]]) { await app.evaluate(({ BrowserWindow }, [x, y]) => BrowserWindow.getAllWindows()[0].setContentSize(x, y), [w, h]); await espera(260); }
  await espera(5600); eq(await p.locator('.tl-faixa').allInnerTexts(), [], 'mudar o tamanho da janela não faz a tela parecer parada'); for (const [cor, rgb] of [['#1144cc', [17, 68, 204]], ['', [255, 255, 255]]]) { await pg.evaluate((c) => { document.body.style.background = c; }, cor); ok(await ate(async () => perto(await corDaImagem('body', 0, .97, .97), rgb), 4000), `e a imagem continua viva (${cor || 'branco'})`, await corDaImagem('body', 0, .97, .97)); }

  /* ---------- o puxão, o teclado e a roda ---------- */
  await clica('.botao', 0, .15, .5); const w0 = (await pg.locator('.botao').first().boundingBox()).width; { const q = await ponto('.botao', 0, 1, .5); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + 20 * q.k, q.y, { steps: 4 }); await p.mouse.move(q.x + 50 * q.k, q.y, { steps: 4 }); await espera(150); await p.mouse.up(); await calma(); }
  { const d = (await pg.locator('.botao').first().boundingBox()).width - w0; ok(Math.abs(d - 50) <= 2, 'puxar a alça estica o botão na medida do mouse', d); } eq(await conta(), 2, 'e vira a segunda mudança'); await p.keyboard.press('Control+z'); ok(await ate(async () => Math.abs((await pg.locator('.botao').first().boundingBox()).width - w0) < 1), 'Ctrl+Z com o foco na tela desfaz');
  { const q = await ponto('.botao', 0, 1, .5); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + 30, q.y, { steps: 3 }); await p.mouse.move(q.x + 700, q.y, { steps: 6 }); await espera(200); await p.mouse.up(); await calma(); const w = (await pg.locator('.botao').first().boundingBox()).width; ok(w > w0 + 200, 'puxar para fora da tela continua o puxão', w); await p.mouse.move(20, 300); await espera(200); eq((await pg.locator('.botao').first().boundingBox()).width, w, 'e ele termina ao soltar lá fora'); await p.keyboard.press('Control+z'); ok(await ate(async () => Math.abs((await pg.locator('.botao').first().boundingBox()).width - w0) < 1), 'e volta'); }
  { const q = await ponto('.botao'); if (await p.locator('.tp').count()) { await bt('Fechar os ajustes').click(); await espera(250); } await p.mouse.dblclick(q.x, q.y); await espera(600); await p.keyboard.press('Control+a'); await p.keyboard.type('Pagar já & receber', { delay: 45 }); await p.keyboard.press('Enter'); await calma(); await ate(async () => await conta() === 2); eq([await pg.locator('.botao').first().innerText(), await conta()], ['Pagar já & receber', 2], 'dois cliques trocam o texto, com acento'); 
    const z = await ponto('.botao'); if (await p.locator('.tp').count()) { await bt('Fechar os ajustes').click(); await espera(250); } await p.mouse.dblclick(z.x, z.y); await espera(600); await p.keyboard.press('Control+a'); await p.keyboard.type('Pagar agora mesmo', { delay: 45 }); await p.keyboard.press('Enter'); await ate(async () => await pg.locator('.botao').first().innerText() === 'Pagar agora mesmo', 5000); await calma(); eq([await pg.locator('.botao').first().innerText(), await conta()], ['Pagar agora mesmo', 2], 'trocar de novo antes de salvar continua uma mudança só'); }

  /* ---------- cair com trabalho por salvar, e ligar de novo ---------- */
  await nav.close(); await p.locator('.tl-faixa').getByRole('button', { name: 'Ligar de novo' }).waitFor(); ok(/A ligação com o Chrome caiu\. Suas mudanças continuam guardadas aqui\./.test(await faixa()), 'a queda é dita com calma', await faixa()); eq([await conta(), await bt('Salvar no código').isDisabled(), proj.ler('src/app.css') === CSS], [2, true, true], 'o que não foi salvo continua'); await foto('6-caiu');
  await p.locator('.tl-faixa').getByRole('button', { name: 'Ligar de novo' }).click(); await espera(900); ok(await p.locator('.tl-faixa').getByRole('button', { name: 'Ligar de novo' }).isVisible(), 'sem ninguém lá, o aviso volta', await faixa()); await ligaTela(); eq(await css('.botao', 'paddingLeft'), '20px', 'a tela volta do zero'); await p.locator('.tl-faixa').getByRole('button', { name: 'Ligar de novo' }).click();
  ok(await ate(async () => await css('.botao', 'paddingLeft') === quero && await pg.locator('.botao').first().innerText() === 'Pagar agora mesmo'), 'ligar de novo põe as mudanças na tela outra vez', [await css('.botao', 'paddingLeft'), await pg.locator('.botao').first().innerText()]); await ate(async () => !(await p.locator('.tl-faixa').count())); eq(await conta(), 2, 'e a conta é a mesma');

  /* ---------- salvar ---------- */
  await clica('.item', 0); await p.locator('.tl-espelho textarea').focus(); await p.keyboard.press('Control+s'); await ate(async () => /^Salvo/.test(await faixa())); ok(/^Salvo em 2 arquivos/.test(await faixa()), 'Ctrl+S salva', await faixa()); await foto('7-salvo');
  { const D = todos(proj.pasta), mudou = Object.keys(D).filter((f) => D[f] !== ANTES[f]); eq(mudou.sort(), ['src/App.jsx', 'src/app.css'], 'no disco mudaram só os dois arquivos'); } ok(new RegExp(`\\.botao \\{ padding: \\d+px ${quero};`).test(proj.ler('src/app.css')) && proj.ler('src/app.css').split('\n').length === CSS.split('\n').length, 'o espaço novo está no estilo', proj.ler('src/app.css')); ok(proj.ler('src/App.jsx').includes('<Botao>Pagar agora mesmo</Botao>'), 'e o texto novo no lugar em que o botão é usado', proj.ler('src/App.jsx').match(/<Botao>.*/)?.[0]);
  ok(await ate(async () => await css('.botao', 'paddingLeft') === quero && await pg.locator('.botao').first().innerText() === 'Pagar agora mesmo'), 'e a tela mostra o código novo');

  /* ---------- usar, sair do projeto e voltar ---------- */
  await p.getByRole('radio', { name: 'Usar' }).click(); await espera(300); { const q = await ponto('h1'); await p.mouse.click(q.x, q.y); await p.mouse.click(q.x, q.y); } ok(await ate(async () => /2 vezes/.test(await pg.locator('h1').innerText())), 'no Usar, o clique usa o app', await pg.locator('h1').innerText());
  await pg.evaluate(() => { document.body.style.height = '3000px'; }); { const q = await ponto('h1'); await p.mouse.move(q.x, q.y + 100); await p.mouse.wheel(0, 300); } ok(await ate(async () => (await pg.evaluate(() => scrollY)) > 200), 'e a roda rola a tela de lá', await pg.evaluate(() => scrollY));
  await pg.goto(`data:text/html,<h1>Fora</h1>`); await p.locator('.tl-faixa').getByRole('button', { name: 'Ir para o projeto' }).waitFor(); await foto('8-fora'); await p.locator('.tl-faixa').getByRole('button', { name: 'Ir para o projeto' }).click(); ok(await ate(async () => pg.url() === proj.url && !(await p.locator('.tl-faixa').count())), 'fora do projeto, o trama diz e leva de volta', pg.url());
  await p.getByRole('radio', { name: 'Editar' }).click();

  /* ---------- o tamanho da página, e fechar ---------- */
  await p.getByRole('radio', { name: 'Tablet' }).click(); ok(await ate(async () => await pg.evaluate(() => innerWidth) === 820), 'no Chrome, dá para ver no tamanho de tablet', await pg.evaluate(() => innerWidth)); await espera(500); { const b = await p.locator('.tl-espelho').boundingBox(); ok(Math.abs(b.width / b.height - 820 / 1180) < .02, 'e a imagem acompanha', b); } await clica('.item', 1); ok(/Vale para os 3 desta lista/.test(await p.locator('.tc').innerText()), 'e o clique continua certo', await p.locator('.tc').innerText()); await foto('9-tablet');
  await p.locator('.tp').getByRole('button', { name: 'Pedir à IA' }).click(); await p.locator('.tp textarea').fill('troque por um ícone'); await p.locator('.tp textarea').press('Enter'); { const j = p.getByRole('dialog', { name: 'Nova tarefa' }); await j.waitFor(); await espera(500); const x = await j.locator('textarea').first().inputValue(); ok(/troque por um ícone/.test(x) && /src\/App\.jsx, linha 10/.test(x), 'Pedir à IA leva o lugar do código para um agente', x); await j.getByRole('button', { name: 'Cancelar' }).click(); await espera(400); } await p.getByRole('radio', { name: 'Janela' }).click(); await ate(async () => await pg.evaluate(() => innerWidth) !== 820);
  await p.locator('.jn').getByRole('button', { name: 'Fechar janela' }).click(); await ate(async () => !(await p.locator('.jn').count())); await espera(1500); eq(await pg.evaluate(() => [...document.documentElement.children].map((e) => e.tagName)), ['HEAD', 'BODY'], 'fechar tira do app tudo o que o trama pôs lá');
  eq(t.erros, [], 'nenhum erro na página do trama');
} catch (e) { erros.push(String(e.message).split('\n').slice(0, 4).join(' | ')); console.log('PAROU', e.stack?.split('\n').slice(0, 8).join('\n')); if (fotos) await p.screenshot({ path: `${fotos}/erro.png` }).catch(() => {}); }
await t.sair().catch(() => {}); await nav.close().catch(() => {}); await proj.parar(); fs.rmSync(T, { recursive: true, force: true }); fs.rmSync(t.T, { recursive: true, force: true });
console.log(JSON.stringify({ verificacoes: n, erros: [...erros, ...t.erros.filter((e) => !erros.includes(e))] }, null, 1)); process.exit(erros.length ? 1 : 0);
