/**
 * As regras das janelinhas que um site abre e as frases da faixa (0.45), sem abrir o app: a página aqui é de mentira.
 * O mesmo, com páginas e cliques de verdade, está em tests/navegador-app-0.45.mjs.
 *   node --experimental-strip-types --no-warnings tests/navegador-janelas-0.45.mjs
 */
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { depoisDoAviso, dizerFaixa, semFaixa } from '../src/data/faixas.ts';
// a tela do computador, que quem diz é o Electron: aqui, uma de mentira
const req = createRequire(import.meta.url), onde = req.resolve('electron'), TELA = { x: 0, y: 0, width: 1920, height: 1040 }; let tela = TELA;
req.cache[onde] = { id: onde, filename: onde, loaded: true, exports: { screen: { getDisplayMatching: () => ({ workArea: tela }) } } };
const J = req('../electron/janelinhas.cjs');
let n = 0; const erros = [], ok = (v, o) => { n++; if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: veio ${JSON.stringify(a)}, esperava ${JSON.stringify(b)}`);

/* ---------- uma página de mentira ---------- */
const mae = () => ({ getBounds: () => ({ x: 100, y: 100, width: 1200, height: 800 }) });
class Pagina extends EventEmitter {
  rodou = []; setWindowOpenHandler(f) { this.abre = f; } async executeJavaScript(c, gesto) { this.rodou.push([c, gesto]); }
  toca(tipo = 'mouseDown', aviso = 'input-event') { this.emit(aviso, {}, { type: tipo }); }
  pede(url, features = '', disposition = features ? 'new-window' : 'foreground-tab', frameName = '') { return this.abre({ url, features, disposition, frameName }); }
}
/** Uma página ligada às regras, que anota o que foi pedido a quem mostra a página. */
const nova = (mais = {}) => { const wc = new Pagina(), links = [], guardou = []; J.ligar(wc, { mae, link: (u, j) => { links.push([u, j]); }, guardou: (u) => guardou.push(u), ...mais }); return { wc, links, guardou }; };
const SITE = 'https://site.exemplo/', CONTA = 'https://contas.exemplo/escolher', MEDIDAS = 'popup,width=500,height=600', OAUTH = 'https://contas.exemplo/oauth?client_id=1&redirect_uri=x', agora = Date.now; let relogio = 1_000_000; Date.now = () => relogio;

/* ---------- uma janela por toque ---------- */
{ const { wc, links, guardou } = nova(); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'sem toque a janelinha não abre'); igual(guardou, [CONTA], 'sem toque ela fica guardada'); wc.toca(); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'depois de um toque ela abre'); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'uma só por toque'); igual(links, [], 'janelinha não é link'); }
{ const { wc } = nova(); wc.toca('mouseDown', 'before-mouse-event'); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'o clique numa caixinha de outro site só aparece no segundo aviso, e vale'); }
for (const t of ['rawKeyDown', 'keyDown', 'touchStart', 'gestureTap']) { const { wc } = nova(); wc.toca(t); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', `${t} conta como toque`); }
for (const t of ['mouseMove', 'mouseWheel', 'mouseEnter', 'gestureScrollBegin']) { const { wc } = nova(); wc.toca(t); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', `${t} não conta como toque`); }
{ const { wc } = nova(); wc.toca(); relogio += 9_000; igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'o site pode perguntar algo ao servidor antes de abrir'); wc.toca(); relogio += 11_000; igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'um toque velho não vale mais'); }
{ const { wc } = nova(); wc.toca(); wc.emit('did-navigate', {}, SITE); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'o toque de uma página não vale para a próxima'); }

/* ---------- o que é janela e o que é link ---------- */
{ const { wc, links } = nova(); wc.toca(); igual(wc.pede(SITE + 'ajuda').action, 'deny', 'link de outra aba não vira janela'); igual(links, [[SITE + 'ajuda', 'foreground-tab']], 'link de outra aba vai para quem mostra a página'); }
{ const { wc, links } = nova(); wc.toca(); igual(wc.pede(OAUTH).action, 'allow', 'pedido de entrada é janela mesmo sem tamanho'); igual(links, [], 'pedido de entrada não é link'); }
{ const { wc } = nova(); wc.toca(); igual(wc.pede('', '', 'foreground-tab').action, 'allow', 'janela vazia abre: o site põe o endereço depois'); }
{ const { wc, links } = nova({ link: () => 'janela' }); wc.toca(); igual(wc.pede(SITE + 'ajuda').action, 'allow', 'quem mostra a página pode dizer que é janela'); igual(links, [], 'e o link não vai para outro lugar'); }
{ const { wc } = nova({ link: undefined }); wc.toca(); igual(wc.pede(SITE + 'ajuda').action, 'allow', 'sem dono para o link, ele abre em janela'); }
for (const u of ['javascript:alert(1)', 'file:///etc/passwd', 'data:text/html,oi', 'trama://arquivos/x']) { const { wc, links, guardou } = nova(); wc.toca(); igual(wc.pede(u, MEDIDAS).action, 'deny', `${u} não abre`); igual([links, guardou], [[], []], `${u} não fica guardado`); }
{ const { wc, guardou } = nova({ pode: (u) => /^https:/.test(u) }); wc.toca(); igual(wc.pede('http://sem.exemplo/', MEDIDAS).action, 'deny', 'cada lugar pode aceitar menos endereços'); igual(guardou, [], 'e o recusado não é guardado'); }

/* ---------- a que ficou guardada ---------- */
{
  const { wc } = nova(); igual(await J.abrirGuardada(wc), false, 'sem nada guardado não há o que abrir'); wc.pede('https://outra.exemplo/"); alert(1); ("', MEDIDAS, 'new-window', "a'b"); igual(await J.abrirGuardada(wc), true, 'a pessoa mandou abrir');
  const [[codigo, gesto]] = wc.rodou; ok(gesto === true, 'quem abre é a página, com o toque da pessoa'); const pedidos = []; new Function('window', codigo)({ open: (...a) => { pedidos.push(a); } }); igual(pedidos, [['https://outra.exemplo/"); alert(1); ("', "a'b", MEDIDAS]], 'o endereço vai como texto, nunca como código');
  igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'o pedido da página passa'); igual(await J.abrirGuardada(wc), false, 'vale uma vez só'); igual(await J.abrirGuardada(new Pagina()), false, 'página que as regras não conhecem');
}
{ const { wc } = nova(); wc.pede(CONTA, MEDIDAS); wc.emit('did-navigate', {}, SITE); igual(await J.abrirGuardada(wc), false, 'mudou de página, o pedido de antes não vale'); }

/* ---------- a recusa do Google e o caminho de volta ---------- */
for (const [u, sim] of [['https://accounts.google.com/v3/signin/rejected?continue=x', true], ['https://accounts.google.com/signin/rejected', true], ['https://accounts.google.com/deniedsigninrejected', true], ['https://accounts.google.com/signin/identifier', false], ['https://site.exemplo/signin/rejected', false], ['https://accounts.google.com.site.exemplo/signin/rejected', false], ['nada', false]]) igual(J.recusouEntrada(u), sim, `recusa: ${u}`);
const historia = (urls, i = urls.length - 1) => ({ navigationHistory: { getAllEntries: () => urls.map((url) => ({ url })), getActiveIndex: () => i } });
igual(J.siteAntes(historia([SITE, 'https://accounts.google.com/a', 'https://accounts.google.com/rejected'])), { i: 0, url: SITE, aqui: false }, 'a página do site antes da entrada'); igual(J.siteAntes(historia(['https://accounts.google.com/rejected'])), null, 'sem site antes'); igual(J.siteAntes(historia([SITE])), { i: 0, url: SITE, aqui: true }, 'a recusa veio na janelinha: o site ainda é a página de agora'); igual(J.siteAntes(historia(['about:blank', 'https://accounts.google.com/rejected'])), null, 'página vazia não é site');

/* ---------- o nome da janelinha ---------- */
igual(J.nomeDa('https://contas.exemplo/escolher?x=1', 'Escolha uma conta'), 'contas.exemplo · Escolha uma conta', 'o endereço vem primeiro'); igual(J.nomeDa('http://contas.exemplo/', 'Banco'), 'contas.exemplo (sem cadeado) · Banco', 'sem cadeado é dito'); igual(J.nomeDa('http://localhost:3000/', ''), 'localhost:3000', 'neste computador não precisa de cadeado'); igual(J.nomeDa('about:blank', 'Google'), 'Abrindo…', 'página vazia não diz de quem é'); igual(J.nomeDa('https://contas.exemplo/', 'contas.exemplo'), 'contas.exemplo', 'nome igual ao endereço não repete');

/* ---------- o tamanho dela ---------- */
{
  const m = (p, b = { x: 100, y: 100, width: 1200, height: 800 }) => J.medida(p, { getBounds: () => b });
  igual(m('popup,width=500,height=600'), { width: 500, height: 600, x: 450, y: 200 }, 'o tamanho pedido, no meio de quem chamou'); igual([m('width=9999,height=9999').width, m('width=9999,height=9999').height], [1100, 900], 'gigante não passa'); igual([m('width=10,height=10').width, m('width=10,height=10').height], [420, 480], 'miúda demais também não'); igual([m('').width, m('').height], [520, 680], 'sem tamanho, o de uma tela de entrada'); igual(m('innerWidth=640, innerHeight=700').width, 640, 'o nome antigo do tamanho também vale');
  const fora = m('width=600,height=700', { x: 1700, y: 900, width: 400, height: 300 }); ok(fora.x + fora.width <= 1920 && fora.y + fora.height <= 1040 && fora.x >= 0 && fora.y >= 0, 'não sai da tela: ' + JSON.stringify(fora)); tela = { x: -1366, y: 0, width: 1366, height: 700 }; const outra = m('width=600,height=900', { x: -1300, y: 20, width: 800, height: 600 }); ok(outra.x >= -1366 && outra.x + outra.width <= 0 && outra.height === 700 && outra.y === 0, 'no segundo monitor fica nele: ' + JSON.stringify(outra)); tela = TELA;
}

/* ---------- a faixa ---------- */
{
  const a = depoisDoAviso({}, { id: 3, tipo: 'recusa', site: true, volta: true }); igual(a, { 3: { tipo: 'recusa', site: true, volta: true } }, 'recusa vira faixa'); igual(depoisDoAviso(a, { id: 4, tipo: 'mudou' }), a, 'outra página não mexe nesta'); igual(depoisDoAviso(a, { id: 3, tipo: 'mudou' }), {}, 'mudou de endereço, a faixa some'); ok(semFaixa(a, 9) === a, 'sem faixa para tirar, nada muda (a tela não redesenha)');
  igual(depoisDoAviso(a, { id: 3, tipo: 'janela', host: 'contas.exemplo' }), { 3: { tipo: 'janela', host: 'contas.exemplo' } }, 'vale o aviso mais novo'); ok(depoisDoAviso(a, { id: 3, tipo: 'janela' }) === a, 'janela sem dono conhecido não vira aviso'); ok(depoisDoAviso(a, { id: 3, tipo: 'link', url: SITE }) === a, 'link não é aviso');
  const nomes = (f, aqui) => dizerFaixa(f, aqui).botoes.map((b) => b.acao);
  igual(nomes({ tipo: 'recusa', site: true, volta: true }), ['voltar', 'fora'], 'o Google tomou o lugar do site: voltar primeiro'); igual(nomes({ tipo: 'recusa', site: true, volta: false }), ['fora'], 'a recusa veio na janelinha: o site está na tela'); igual(nomes({ tipo: 'recusa', site: false, volta: false }), ['fora'], 'só o Google: navegador do computador'); igual(nomes({ tipo: 'janela', host: 'x' }), ['abrir'], 'janela guardada: abrir');
  igual(nomes({ tipo: 'recusa', site: true, volta: true }, true), ['voltar'], 'no Debug a entrada precisa ser feita ali'); ok(!/navegador do computador/.test(dizerFaixa({ tipo: 'recusa', site: true, volta: false }, true).texto), 'no Debug não manda para fora'); ok(/contas\.exemplo/.test(dizerFaixa({ tipo: 'janela', host: 'contas.exemplo' }).texto), 'a faixa diz de quem é a janela');
}
Date.now = agora;
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `${n} conferências, sem erros`); process.exit(erros.length ? 1 : 0);
