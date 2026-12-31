/**
 * Edição ao vivo do APK Star: um projeto de verdade no servidor dele, aberto num Chromium do tamanho de um celular e com
 * porta de depuração, e a sessão do Editor de telas ligada nele pelo apk-star de verdade (cdp.alvos, cdp.ligar,
 * cdp.enviar). O Playwright só faz o papel do dedo da pessoa e do olho que confere: quem edita é o apk-star.
 * O WebView do Android fala o mesmo protocolo, mas aqui não há Android nenhum.
 *
 *   node --experimental-strip-types --no-warnings tests/star-ao-vivo.mjs      # STAR_BIN=/outro/apk-star usa outro programa
 */
import { createServer } from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Sessao } from '../src/data/telas/sessao.ts';
import { canalDaPonte, enderecoDoProjeto, ligarRemota, pareceSer, qualPagina, telaDoProjeto } from '../src/data/telas/paginaRemota.ts';
import { ate, chromium, espera, ioDoDisco } from './apoio/telas-sessao.mjs';
import { abrirStar, PROGRAMA, temPrograma } from './apoio/star-ponte.mjs';
import { portaLivre, projetoHtml, projetoReact, todos } from './apoio/star-projeto.mjs';

const erros = []; let n = 0; const ok = (v, o, x) => { n++; if (!v) erros.push(o); console.log(v ? 'ok    ' : 'FALHOU', o, v || x === undefined ? '' : JSON.stringify(x)); }, eq = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), o, { veio: a, era: b });
if (!temPrograma()) { console.log(`Falta o programa em Rust: ${PROGRAMA}\nMonte com: cargo build -p apk-star --manifest-path star/Cargo.toml`); process.exit(1); }

/* ---------- só endereço do projeto ---------- */
eq(['http://localhost:5173/a', 'https://localhost/', 'http://127.0.0.1:80/', 'https://exemplo.com/', 'http://192.168.0.10:5173/', 'file:///android_asset/www/index.html', 'chrome-error://chromewebdata/', 'about:blank', '', 'localhost:5173'].map((u) => !!enderecoDoProjeto(u)), [true, true, true, false, false, false, false, false, false, false], 'sem nada combinado, só vale este computador');
eq(['http://192.168.0.10:5173/tela?x=1', 'http://192.168.0.10:5174/', 'https://192.168.0.10:5173/', 'http://192.168.0.10.exemplo.com:5173/', 'http://a@192.168.0.10:5173/'].map((u) => !!enderecoDoProjeto(u, ['http://192.168.0.10:5173', 'lixo', 'file:///'])), [true, false, false, false, false], 'o endereço combinado vale inteiro: protocolo, nome e porta');

// num aparelho, localhost é o próprio aparelho: um app pronto de outra pessoa abre a tela dele em https://localhost
eq(['http://localhost:5173/a', 'https://localhost/', 'http://127.0.0.1/', 'http://localhost/', 'http://192.168.0.10:5173/'].map((u) => !!enderecoDoProjeto(u, [], true)), [false, false, false, false, false], 'num aparelho, sem nada combinado, nenhum endereço vale');
eq([['http://localhost:5173/a', ['http://localhost:5173']], ['http://localhost:5174/', ['http://localhost:5173']], ['https://localhost/', ['https://localhost']], ['http://192.168.0.10:5173/', ['http://192.168.0.10:5173']]].map(([u, o]) => !!enderecoDoProjeto(u, o, true)), [true, false, false, true], 'vale o que a pessoa disse, e o localhost sem porta não vale nem assim');
eq([['https://localhost/', true], ['http://localhost/', true], ['file:///android_asset/www/index.html', true], ['http://localhost:5173/', true], ['http://192.168.0.7:5173/', true], ['https://banco.exemplo/', true], ['http://192.168.0.7:5173/', false], ['file:///x', false], ['', true]].map((x) => pareceSer(...x)), ['pronto', 'pronto', 'pronto', 'talvez', 'talvez', 'fora', 'talvez', 'fora', 'fora'], 'e o que cada endereço parece ser');
eq([telaDoProjeto('/clientes', 'http://localhost:5173/a?x=1'), telaDoProjeto('/clientes', 'https://conta.exemplo.com/entrar'), telaDoProjeto('/clientes', 'data:text/html,oi'), telaDoProjeto('/clientes', ''), telaDoProjeto('http://', 'http://localhost:5173/'), telaDoProjeto('//outro.com/x', 'http://localhost:5173/')], ['http://localhost:5173/clientes', '', '', '', '', ''], 'a lista de telas parte só do endereço do projeto');
{ const B = { id: 'B', url: 'https://banco.exemplo/', titulo: 'Banco' }, D = { id: 'D', url: 'http://localhost:5173/', titulo: 'Projeto' }, O = { id: 'O', url: 'http://localhost:3000/', titulo: 'Outro' }, q = (l, o) => qualPagina(l, o)?.id ?? null;
  eq([q([B]), q([B, D]), q([B, O, D]), q([B, O, D], { casa: 'http://localhost:5173/x' }), q([B, O, D], { antes: 'O' }), q([B, { ...B, id: 'C' }]), q([]), q([B, D], { noAparelho: true }), q([B, D], { noAparelho: true, origens: ['http://localhost:5173'] })], ['B', 'D', null, 'D', 'O', null, null, null, 'D'], 'com várias páginas abertas, o trama só escolhe sozinho quando não há dúvida'); }

/* ---------- um canal de mentira: o WebView antigo, e a ponte que não responde ---------- */
{ const pedidos = [], chamou = []; let fala, cai, caiu = 0, mudo = false; const responde = (e) => (/readyState/.test(e) ? ['http://localhost:5173/', 'complete'] : 'ok');
  const canal = { url: 'http://localhost:5173/', aoEvento: (f) => { fala = f; return () => chamou.push('soltou'); }, aoFechar: (f) => { cai = f; }, enviar: (m, p) => { pedidos.push([m, p]); const e = p?.expression ?? ''; if (e.startsWith('console.debug')) for (const value of ['__TELAS__{"t":"larga"}', JSON.parse(e.slice(14, -1))]) fala('Runtime.consoleAPICalled', { type: 'debug', executionContextId: 7, args: [{ type: 'string', value }] }); return mudo ? new Promise(() => {}) : Promise.resolve({ result: { value: responde(e) } }); } };
  let pagina = null; const r = ligarRemota({ ligar: (p) => { pagina = p; chamou.push(p ? 'liga' : 'desliga'); }, carregou: async () => { chamou.push('carregou'); }, aviso: (o) => chamou.push(o.t) }, canal, { aoCair: () => { caiu++; } });
  const grita = (id) => fala('Runtime.consoleAPICalled', { type: 'debug', executionContextId: id, args: [{ type: 'string', value: '__TELAS__{"t":"nada"}' }] });
  fala('Runtime.executionContextCreated', { context: { id: 7, auxData: { isDefault: true, frameId: 'A' } } }); grita(7); await espera(20); grita(7); grita(8); eq(chamou, ['liga', 'carregou', 'nada'], 'WebView antigo, sem número único de documento: entra igual, e só vale o aviso de depois');
  eq(pedidos.filter(([m]) => m === 'Runtime.evaluate').every(([, p]) => p.contextId === 7 && !('uniqueContextId' in p)), true, 'e cada pedido vai para o documento certo');
  mudo = true; const preso = pagina.rodar('1').then(() => 'veio', () => 'falhou'); cai(); eq([await Promise.race([preso, espera(500).then(() => 'preso')]), caiu, chamou.slice(-2), r.dentro()], ['falhou', 1, ['soltou', 'desliga'], false], 'a ponte ficou muda e a ligação caiu: o pedido não fica preso'); grita(7); eq(chamou.at(-1), 'desliga', 'e depois disso nada mais entra'); }

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'star-vivo-'))), porta = await portaLivre(), nav = await chromium.launch({ args: [`--remote-debugging-port=${porta}`] });
const celular = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
let star = abrirStar(); const sessoes = [], projeto = await projetoReact(tmp), html = await projetoHtml(tmp), P = projeto.pasta;
/** Um site de fora do projeto. Ele tenta falar como se fosse o editor. */
const FICHA = { n: 99, tag: 'b', tipo: '', componente: '', classes: [], nasceu: { chave: 'S|x' }, donos: [], iguais: 1, outras: [], textos: ['x'], caixa: { x: 0, y: 0, w: 1, h: 1 }, css: {}, agora: {}, manda: {}, ativas: [], regras: [], trilha: [], lugar: [0], pai: '', filhos: 0, solta: false };
const GRITO = `console.debug('__TELAS__' + JSON.stringify({ t: 'escolheu', el: ${JSON.stringify(FICHA)} }));`;
const deFora = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<!doctype html><h1>fora</h1><script>window.gritos = 0; setInterval(() => { window.gritos++; ${GRITO} }, 20)</script>`); }); await new Promise((r) => { deFora.listen(0, '0.0.0.0', r); }); const FORA = `http://127.0.0.2:${deFora.address().port}/`;

const nova = (pasta) => { const conta = {}, s = new Sessao(ioDoDisco(pasta, conta)); s.conta = conta; s.avisos = []; const a = s.aviso.bind(s); s.aviso = (o) => { s.avisos.push(o); a(o); }; sessoes.push(s); return s; };
/** Liga a sessão na tela aberta neste endereço, pelo apk-star, como a tela do app vai fazer. */
async function ligar(s, qual, op = {}) {
  const visto = { nav: [], fora: [], caiu: 0, falhou: 0 }, tela = await star.ligarTela({ porta }, qual);
  const r = ligarRemota(s, canalDaPonte(star, tela), { aoNavegar: (u) => visto.nav.push(u), aoFora: (u) => visto.fora.push(u), aoCair: () => { visto.caiu++; }, aoFalhar: () => { visto.falhou++; }, ...op }); return { ...r, r, tela, visto };
}
const pronta = (s) => ate(() => s.vista().fase === 'pronta' && !s.vista().achando), calma = async (s) => { await pronta(s); await espera(250); await pronta(s); };
const css = (p, sel, x, i = 0) => p.locator(sel).nth(i).evaluate((e, q) => getComputedStyle(e)[q], x), camada = (p) => p.evaluate(() => document.querySelectorAll('trama-telas').length);
/** O dedo da pessoa na tela do celular. */
const toca = async (p, s, sel, i = 0) => { const b = await p.locator(sel).nth(i).boundingBox(), n0 = s.vista().el?.n ?? -1; await p.touchscreen.tap(b.x + b.width / 2, b.y + 4); await ate(() => s.vista().el && s.vista().el.n !== n0 && !s.vista().achando); return s.vista(); };
const muda = async (s, v) => { s.mudar(v); await ate(() => s.vista().mudancas > 0 && s.vista().onde, 4000); await espera(120); };
const tempo = (l) => { const o = [...l].sort((a, b) => a - b); return `meio ${o[o.length >> 1].toFixed(0)} ms, pior ${o[o.length - 1].toFixed(0)} ms, em ${o.length} vezes`; };

try {
  /* ---------- 1. a tela do celular, do toque ao arquivo salvo ---------- */
  const pag = await celular.newPage(), quebras = []; pag.on('pageerror', (e) => quebras.push(String(e))); await pag.goto(projeto.url); await pag.locator('button').first().waitFor();
  // um aviso velho, de antes de o editor chegar: a tela repete o que já disse para quem liga depois
  await pag.evaluate(GRITO);
  const s = nova(P); let t0 = performance.now(), t = await ligar(s, projeto.url); await pronta(s); const ligou = performance.now() - t0; await espera(900);
  eq([s.vista().fase, s.vista().el, t.tela.url, t.dentro(), await camada(pag)], ['pronta', null, projeto.url, true, 1], 'liga na tela pelo apk-star, e o aviso velho não vale');
  eq(await pag.evaluate(() => [innerWidth, innerHeight, navigator.maxTouchPoints > 0]), [390, 844, true], 'a tela tem tamanho de celular e toque');
  const antes = todos(P); let v = await toca(pag, s, 'button');
  eq([v.lugar?.arquivo, v.lugar?.linha, v.el?.tag, v.el?.iguais], ['src/Botao.jsx', 2, 'button', 2], 'o toque acha a linha do componente'); eq(await pag.locator('h1').textContent(), 'Olá, 0 vezes', 'o toque escolhe, e não usa o app');
  await muda(s, { 'padding-left': '34px' }); eq([await css(pag, 'button', 'paddingLeft'), await css(pag, 'button', 'paddingLeft', 1), s.vista().mudancas], ['34px', '34px', 1], 'a mudança aparece na hora nos dois botões da regra'); eq(todos(P), antes, 'e o código ainda é o mesmo');
  // o texto: a pessoa toca em Escrever, e as letras chegam pelo apk-star
  v = await toca(pag, s, 'p'); eq([v.lugar?.arquivo, v.lugar?.linha], ['src/App.jsx', 9], 'o toque no texto acha a linha dele'); s.escrever(); await ate(() => s.vista().escrevendo, 4000); ok(s.vista().escrevendo, 'abre o texto ali mesmo', s.vista().recado);
  await star.enviarTela(t.tela.sessao, 'Input.insertText', { text: 'Preço certo é aqui' }); await ate(async () => (await pag.locator('p').textContent()) === 'Preço certo é aqui', 3000); await star.enviarTela(t.tela.sessao, 'Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await ate(() => !s.vista().escrevendo, 3000);
  eq([await pag.locator('p').textContent(), s.vista().mudancas], ['Preço certo é aqui', 2], 'o texto novo aparece na tela'); eq(todos(P), antes, 'e nada foi gravado ainda');
  t0 = performance.now(); ok(await s.salvar(), 'salva', s.vista().recado); const salvou = performance.now() - t0; await calma(s); const depois = todos(P);
  eq(Object.keys(depois).filter((f) => depois[f] !== antes[f]).sort(), ['src/App.jsx', 'src/app.css'], 'só os dois arquivos certos mudaram');
  const de = (f) => Buffer.from(antes[f], 'base64').toString(); eq(projeto.ler('src/app.css'), de('src/app.css').replace('.botao { padding: 10px 20px;', '.botao { padding: 10px 20px 10px 34px;'), 'no estilo, só aquele valor'); eq(projeto.ler('src/App.jsx'), de('src/App.jsx').replace('Texto &amp; igual', 'Preço certo é aqui'), 'na tela, só aquele texto');
  eq([await css(pag, 'button', 'paddingLeft'), await pag.locator('p').textContent(), s.vista().recado?.tom, s.vista().mudancas], ['34px', 'Preço certo é aqui', 'ok', 0], 'e o app já mostra o código novo');
  await s.desfazer(); await calma(s); eq(todos(P), antes, 'desfazer devolve os arquivos byte por byte'); ok(await ate(async () => (await css(pag, 'button', 'paddingLeft')) === '20px' && (await pag.locator('p').textContent()) === 'Texto & igual', 5000), 'e o app volta a ser como era');

  /* ---------- 2. quanto demora ---------- */
  { const escolha = [], achou = [], previa = []; let ultimoEl = 0; const larga = s.assinar(() => { if (s.vista().el?.n !== ultimoEl) { ultimoEl = s.vista().el?.n; escolha.push(performance.now() - t0); } });
    const alvos = ['button', 'p', '.item', 'h1']; for (let i = 0; i < 16; i++) { const l = pag.locator(alvos[i % 4]).first(), b = await l.boundingBox(), n0 = s.vista().el?.n ?? -1; t0 = performance.now(); await pag.touchscreen.tap(b.x + 6, b.y + 4); while (!(s.vista().el && s.vista().el.n !== n0 && !s.vista().achando)) await new Promise((r) => { setImmediate(r); }); achou.push(performance.now() - t0); await espera(60); } larga();
    await toca(pag, s, 'button'); for (let i = 0; i < 24; i++) { const quer = `${21 + i}px`; t0 = performance.now(); s.mudar({ 'padding-left': quer }, 'g', false); while (s.vista().css['padding-left'] !== quer && performance.now() - t0 < 5000) await new Promise((r) => { setImmediate(r); }); previa.push(performance.now() - t0); await espera(15); }
    eq(await css(pag, 'button', 'paddingLeft'), '44px', 'a última medida pedida é a que fica'); await s.desfazerTudo(); eq([await css(pag, 'button', 'paddingLeft'), s.vista().mudancas], ['20px', 0], 'e desfazer tudo limpa a prévia');
    console.log(`tempo  ligar na tela: ${ligou.toFixed(0)} ms\ntempo  do toque ao elemento escolhido: ${tempo(escolha)}\ntempo  do toque à linha do código: ${tempo(achou)}\ntempo  da mudança à prévia na tela: ${tempo(previa)}\ntempo  salvar dois arquivos e conferir na tela: ${salvou.toFixed(0)} ms`);
    ok(Math.max(...achou) < 3000 && Math.max(...previa) < 1000, 'dentro do que dá para usar', { achou: Math.max(...achou), previa: Math.max(...previa) });
    // o apk-star atende cada pedido numa thread: conta quantos chegam fora da ordem em que saíram
    const lista = await Promise.all(Array.from({ length: 200 }, (_, i) => star.enviarTela(t.tela.sessao, 'Runtime.evaluate', { expression: `(window.__ordem ??= []).push(${i})`, returnByValue: true }))).then(() => pag.evaluate(() => window.__ordem)); console.log(`medida 200 pedidos de uma vez: ${lista.filter((x, i) => i && x < lista[i - 1]).length} chegaram fora de ordem`); }

  /* ---------- 3. a página recarrega, e muda de endereço ---------- */
  await toca(pag, s, 'button'); await muda(s, { 'padding-right': '41px' }); await pag.reload(); await calma(s); ok(await ate(async () => (await css(pag, 'button', 'paddingRight')) === '41px', 6000), 'o app recarregou sozinho: a mudança que não foi salva volta para a tela', s.vista()); eq([s.vista().mudancas, s.vista().el?.tag, todos(P)], [1, 'button', antes], 'com o mesmo elemento escolhido, e nada no disco');
  await pag.evaluate(() => history.pushState(null, '', '/pedidos?x=1')); ok(await ate(() => t.visto.nav.at(-1) === `${projeto.url}pedidos?x=1`, 3000), 'outra tela por dentro do app: o endereço novo é avisado', t.visto.nav); eq([t.url(), t.dentro(), s.vista().mudancas], [`${projeto.url}pedidos?x=1`, true, 1], 'e o editor continua dentro');
  eq([await t.ir(FORA), await t.ir('javascript:alert(1)'), await t.ir('file:///etc/passwd')], [false, false, false], 'o editor não leva a tela para fora do projeto'); eq([await t.ir(projeto.url), await ate(() => t.url() === projeto.url && s.vista().fase === 'pronta')], [true, true], 'e leva para outra tela do projeto'); await calma(s);

  /* ---------- 4. a tela saiu do projeto ---------- */
  { // um quadro de fora dentro do app, falando como se fosse o editor
    await toca(pag, s, 'button'); const a0 = s.avisos.length, el0 = s.vista().el.n; await pag.evaluate((u) => new Promise((r) => { const f = document.createElement('iframe'); f.src = u; f.onload = r; f.id = 'anuncio'; f.style.cssText = 'height:40px;width:100px'; document.body.append(f); }), FORA); await espera(400);
    ok(s.avisos.slice(a0).every((o) => o.el?.n !== 99) && s.vista().el?.n === el0, 'um quadro de fora dentro do app não fala pelo editor', s.avisos.slice(a0).map((o) => o.t)); await pag.evaluate(() => document.querySelector('#anuncio').remove()); await calma(s);
    const quadro = await pag.evaluate(() => { const f = document.createElement('iframe'); f.id = 'dentro'; f.srcdoc = '<b>oi</b>'; document.body.append(f); return new Promise((r) => { f.onload = () => r(!!f.contentWindow.__telas); }); }); eq(quadro, false, 'e o editor não entra nos quadros de dentro'); const a1 = s.avisos.length; await pag.evaluate((g) => { document.querySelector('#dentro').contentWindow.eval(g); document.querySelector('#dentro').remove(); }, GRITO); await espera(250); ok(s.avisos.slice(a1).every((o) => o.el?.n !== 99), 'nem escuta o que eles dizem'); await calma(s); }
  { let soltos = 0, parar = false; const ops = JSON.stringify(s.operacoes()), pagina = s.pagina, bate = (async () => { while (!parar) { void pagina.rodar('window.__invadiu = (window.__invadiu ?? 0) + 1').then(() => { soltos++; }, () => { soltos++; }); await espera(1); } })();
    await pag.goto(FORA); await ate(() => t.visto.fora.length > 0, 5000); await espera(500); const a0 = s.avisos.length; await espera(300); parar = true; await bate;
    eq(await pag.evaluate(() => [typeof window.__telas, window.__invadiu ?? 0, document.querySelectorAll('trama-telas').length, window.gritos > 5]), ['undefined', 0, 0, true], `a tela foi para fora: nenhum código do editor rodou lá (${soltos} pedidos no meio da troca)`);
    eq([t.visto.fora, s.vista().fase, s.vista().el, t.dentro(), s.avisos.length - a0, s.vista().mudancas], [[FORA], 'abrindo', null, false, 0, 1], 'o editor sai, nada do que ela diz vale, e a mudança fica guardada'); eq([await s.salvar(), todos(P)], [false, antes], 'e nada é gravado enquanto isso');
    await pag.goBack(); await calma(s); ok(await ate(async () => (await css(pag, 'button', 'paddingRight')) === '41px', 6000), 'voltou para o projeto: a mudança volta com ele', s.vista().fase); eq([t.visto.fora.at(-1), t.dentro(), JSON.stringify(s.operacoes()) === ops, s.vista().el?.n === 99], ['', true, true, false], 'e o editor entra de novo'); }

  /* ---------- 5. a ligação cai no meio ---------- */
  { await toca(pag, s, 'button'); s.mudar({ 'padding-left': '29px' }); await ate(async () => (await css(pag, 'button', 'paddingLeft')) === '29px', 3000); const preso = s.pagina.rodar('new Promise(() => {})').then(() => 'veio', () => 'falhou');
    s.mudar({ 'padding-top': '15px' }, 'puxando', false); await star.matar(); await ate(() => t.visto.caiu > 0, 3000);
    eq([t.visto.caiu, await Promise.race([preso, espera(2000).then(() => 'preso')]), s.vista().fase, t.dentro()], [1, 'falhou', 'abrindo', false], 'o apk-star caiu com a mão na mudança: o editor sai, e nenhum pedido fica preso'); const guardado = s.operacoes(); eq([s.vista().mudancas, todos(P), Object.assign({}, ...guardado.map((o) => o.valores))], [1, antes, { 'padding-right': '41px', 'padding-left': '29px', 'padding-top': '15px' }], 'o que não foi salvo continua guardado, e o disco está igual'); eq(await s.salvar(), false, 'sem a tela para conferir, não grava');
    star = abrirStar(); t = await ligar(s, projeto.url); await calma(s); ok(await ate(async () => (await css(pag, 'button', 'paddingLeft')) === '29px' && (await css(pag, 'button', 'paddingRight')) === '41px' && (await css(pag, 'button', 'paddingTop')) === '15px', 6000), 'ligou de novo: as mudanças voltam para a tela'); eq(await camada(pag), 1, 'com uma camada só do editor, mesmo com a sobra da outra vez');
    // o app fecha por inteiro, e abre de novo
    await pag.close(); await ate(() => t.visto.caiu > 0, 3000); eq([t.visto.caiu, s.vista().fase, JSON.stringify(s.operacoes()) === JSON.stringify(guardado)], [1, 'abrindo', true], 'o app fechou: o que não foi salvo continua guardado');
    const pag2 = await celular.newPage(); pag2.on('pageerror', (e) => quebras.push(String(e))); await pag2.goto(projeto.url); await pag2.locator('button').first().waitFor(); t = await ligar(s, projeto.url); await calma(s); ok(await ate(async () => (await css(pag2, 'button', 'paddingLeft')) === '29px', 6000), 'o app abriu de novo: a mudança está nele', s.vista());
    ok(await s.salvar(), 'e agora salva', s.vista().recado); await calma(s); eq(projeto.ler('src/app.css'), de('src/app.css').replace('.botao { padding: 10px 20px;', '.botao { padding: 15px 41px 10px 29px;'), 'com o código certo no arquivo'); await s.desfazer(); await calma(s); eq(todos(P), antes, 'desfazer devolve tudo byte por byte');
    // sair com educação: o app da pessoa não fica com a camada do editor por cima
    await toca(pag2, s, 'button'); await muda(s, { 'padding-left': '50px' }); await t.desligar(); await star.desligarTela(t.tela.sessao); eq([await camada(pag2), await css(pag2, 'button', 'paddingLeft'), await pag2.evaluate(() => typeof window.__telas), s.vista().fase, s.vista().mudancas, t.visto.caiu], [0, '20px', 'undefined', 'abrindo', 1, 0], 'desligar limpa a tela do app e guarda a mudança'); await pag2.locator('h1').tap(); eq(await pag2.locator('h1').textContent(), 'Olá, 1 vezes', 'e o app volta a ser usado com o dedo');
    await pag2.close(); }

  /* ---------- 6. projeto no endereço da rede, como o celular vê ---------- */
  { // a tela de um aparelho no localhost dele: sem a pessoa dizer que é dela, o editor não entra nem escuta
    const p = await celular.newPage(); await p.goto(projeto.url); await p.locator('button').first().waitFor(); const pediu = [], espia = { ...star, enviarTela: (s, m, x) => { pediu.push(m); return star.enviarTela(s, m, x); } }, s0 = nova(P), tela = await star.ligarTela({ porta }, projeto.url), fora = []; const r = ligarRemota(s0, canalDaPonte(espia, tela), { noAparelho: true, aoFora: (x) => fora.push(x) });
    await ate(() => fora.length, 4000); await p.evaluate(GRITO); await p.reload(); await espera(900); eq([fora[0], s0.vista().fase, s0.vista().mudancas, await camada(p), pediu, await r.ir(projeto.url)], [projeto.url, 'abrindo', 0, 0, ['Page.enable'], false], 'aparelho: no localhost dele o editor não entra, não escuta e não roda nada'); await r.desligar(); await star.desligarTela(tela.sessao);
    const s9 = nova(P), t9 = await ligar(s9, projeto.url, { noAparelho: true, origens: [projeto.url] }); await calma(s9); eq([s9.vista().fase, t9.dentro()], ['pronta', true], 'aparelho: a pessoa disse que é dela, e ele entra'); await t9.desligar(); await star.desligarTela(t9.tela.sessao); await p.close(); }
  { const p = await celular.newPage(), u = projeto.url.replace('localhost', '127.0.0.3'); await p.goto(u); await p.locator('button').first().waitFor(); const s1 = nova(P), t1 = await ligar(s1, u); await ate(() => t1.visto.fora.length, 4000); await espera(300); eq([t1.visto.fora, s1.vista().fase, await camada(p)], [[u], 'abrindo', 0], 'endereço da rede sem ser combinado: o editor não entra'); await t1.desligar(); await star.desligarTela(t1.tela.sessao);
    const s2 = nova(P), t2 = await ligar(s2, u, { origens: [u] }); await calma(s2); v = await toca(p, s2, 'button'); eq([v.lugar?.arquivo, v.lugar?.linha, t2.visto.fora], ['src/Botao.jsx', 2, []], 'combinado, ele entra e acha o código'); await t2.desligar(); await star.desligarTela(t2.tela.sessao); await p.close(); }

  /* ---------- 7. HTML puro: sem recarga automática, quem recarrega a tela é o editor ---------- */
  { const p = await celular.newPage(); await p.goto(html.url); const s3 = nova(html.pasta), t3 = await ligar(s3, html.url); await calma(s3); const a = todos(html.pasta); let cargas = 0; p.on('domcontentloaded', () => { cargas++; }); v = await toca(p, s3, '.botao'); await muda(s3, { 'padding-left': '30px' }); ok(await s3.salvar(), 'HTML: salva', s3.vista().recado); await calma(s3);
    eq([html.ler('estilo.css'), await css(p, '.botao', 'paddingLeft'), cargas > 0, s3.vista().recado?.tom], [Buffer.from(a['estilo.css'], 'base64').toString().replace('padding: 10px 18px;', 'padding: 10px 18px 10px 30px;'), '30px', true, 'ok'], 'HTML: o editor recarrega a tela sozinho e confere'); await s3.desfazer(); await calma(s3); ok(await ate(async () => (await css(p, '.botao', 'paddingLeft').catch(() => '')) === '18px', 5000), 'HTML: desfazer recarrega a tela'); eq(todos(html.pasta), a, 'HTML: e devolve byte por byte');
    // o voltar do celular pode trazer a página guardada, sem abrir de novo
    await p.goto(`${html.url}outra.html`); await calma(s3); await p.goBack(); await ate(() => t3.url() === html.url && t3.dentro()); await calma(s3); v = await toca(p, s3, 'h1'); eq([v.lugar?.arquivo, await camada(p)], ['index.html', 1], 'HTML: ir e voltar deixa o editor na tela certa');
    html.parar(); await p.reload().catch(() => {}); ok(await ate(() => t3.visto.falhou > 0, 5000), 'HTML: o servidor parou: avisa que a tela não abriu', t3.visto); eq([s3.vista().fase, t3.visto.fora], ['abrindo', []], 'HTML: e o editor sai'); await t3.desligar(); await star.desligarTela(t3.tela.sessao); await p.close(); }

  eq(quebras, [], 'nenhum erro no app'); eq(sessoes.reduce((q, x) => q + x.recusados, 0), 0, 'no uso normal, nenhum aviso é jogado fora'); const saiu = await star.sair(); eq([saiu, star.erro()], [{ codigo: 0, sinal: null }, ''], 'o apk-star sai direito');
} finally { await star.matar(); projeto.parar(); html.parar(); deFora.close(); await nav.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(erros.length ? `\nstar-ao-vivo: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `\nstar-ao-vivo: ${n} conferências, tudo certo`); process.exit(erros.length ? 1 : 0);
