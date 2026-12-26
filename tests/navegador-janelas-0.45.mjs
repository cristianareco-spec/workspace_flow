/**
 * As regras das janelinhas que um site abre e as frases da faixa (0.45), sem abrir o app: a página aqui é de mentira.
 * O mesmo, com páginas e cliques de verdade, está em tests/navegador-app-0.45.mjs.
 *   node --experimental-strip-types --no-warnings tests/navegador-janelas-0.45.mjs
 */
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { depoisDoAviso, dizerFaixa, semFaixa, telaDeConta } from '../src/data/faixas.ts';
// a tela do computador, as janelas e quem é dono de cada quadro, que quem diz é o Electron: aqui, tudo de mentira
const req = createRequire(import.meta.url), onde = req.resolve('electron'), TELA = { x: 0, y: 0, width: 1920, height: 1040 }; let tela = TELA;
class Janela extends EventEmitter {
  constructor(o) { super(); this.o = o; this.webContents = o.webContents ?? new Pagina(''); this.nome = o.title; Janela.nova = this; }
  setMenu() {} setTitle(t) { this.nome = t; } isDestroyed() { return !!this.foi; } getBounds() { return { x: 300, y: 200, width: 500, height: 600 }; }
  close() { if (this.foi) return; this.foi = true; this.webContents.morto = true; this.emit('closed'); this.webContents.emit('destroyed'); }
}
req.cache[onde] = { id: onde, filename: onde, loaded: true, exports: { BrowserWindow: Janela, screen: { getDisplayMatching: () => ({ workArea: tela }) }, webContents: { fromFrame: (q) => q?.dono } } };
const J = req('../electron/janelinhas.cjs');
let n = 0; const erros = [], ok = (v, o) => { n++; if (!v) erros.push(o); }, igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: veio ${JSON.stringify(a)}, esperava ${JSON.stringify(b)}`);

/* ---------- uma página de mentira ---------- */
const SITE = 'https://site.exemplo/', CONTA = 'https://contas.exemplo/escolher', MAU = 'https://mau.exemplo/', ANUNCIO = 'https://anuncio.exemplo/', MEDIDAS = 'popup,width=500,height=600', OAUTH = 'https://contas.exemplo/oauth?client_id=1&redirect_uri=x';
const mae = () => ({ isDestroyed: () => false, getBounds: () => ({ x: 100, y: 100, width: 1200, height: 800 }) }), sessao = new EventEmitter();
const evento = (mais = {}) => ({ parou: false, preventDefault() { this.parou = true; }, ...mais });
class Pagina extends EventEmitter {
  session = sessao; caixas = [];
  constructor(url = SITE) { super(); this.vai(url, false); }
  vai(url, avisa = true, mesma = false) { this.url = url; this.mainFrame = this.quadro(url, new URL(url || 'about:blank').origin); this.focusedFrame = this.mainFrame; if (avisa) this.emit(mesma ? 'did-navigate-in-page' : 'did-navigate', {}, url, true); }
  quadro(url, origin) { const pagina = this; return { url, origin, dono: this, rodou: [], get framesInSubtree() { return [this, ...pagina.caixas]; }, async executeJavaScript(c, gesto) { this.rodou.push([c, gesto]); } }; }
  /** Põe uma caixinha na página. `presa`: a que não diz a própria origem (sandbox). */
  caixa(url, presa = false) { const q = this.quadro(url, presa ? 'null' : new URL(url).origin); this.caixas.push(q); return q; }
  getURL() { return this.url; } getTitle() { return this.titulo ?? ''; } isDestroyed() { return !!this.morto; } setWindowOpenHandler(f) { this.abre = f; }
  async loadURL(u, mais) { this.levou = u; this.como = mais; } async executeJavaScript(c, gesto) { return this.mainFrame.executeJavaScript(c, gesto); }
  toca(tipo = 'mouseDown', aviso = 'input-event', mais = {}) { this.emit(aviso, {}, { type: tipo, ...mais }); }
  /** O clique da pessoa, como o Electron conta: na página vêm dois avisos, e numa caixinha de outro site só o primeiro. */
  clica(caixa) { this.toca('mouseDown', 'before-mouse-event'); if (!caixa || caixa.dono !== this || caixa.mesmoProcesso) this.toca(); this.focusedFrame = caixa ?? this.mainFrame; }
  pede(url, features = '', disposition = features ? 'new-window' : 'foreground-tab', frameName = '', { quem = this.mainFrame.origin + '/', postBody = null } = {}) { return this.abre({ url, features, disposition, frameName, postBody, referrer: { url: quem, policy: '' } }); }
  /** Pede e, se o trama deixou, cria a janela do jeito que o Electron faz. Devolve a janela, ou nada. */
  abreJanela(...a) { const r = this.pede(...a); if (r.action !== 'allow') return null; const f = new Pagina(''); f.url = ''; ok(r.createWindow({ webContents: f, show: true, frame: false, webPreferences: { nodeIntegration: false, sandbox: true } }) === f, 'a janela criada é a da página'); return Janela.nova; }
}
/** Uma página ligada às regras, que anota o que foi pedido a quem mostra a página. */
const nova = (mais = {}, wc = new Pagina()) => { const links = [], guardou = [], conta = { abriu: 0, recusou: 0 }; J.ligar(wc, { mae, link: (u, j) => { links.push([u, j]); }, guardou: (u, tipo) => guardou.push(tipo ? [u, tipo] : u), abriu: () => { conta.abriu++; }, recusou: () => { conta.recusou++; }, ...mais }); return { wc, links, guardou, conta }; };
const agora = Date.now; let relogio = 1_000_000; Date.now = () => relogio;

/* ---------- uma janela por toque ---------- */
{ const { wc, links, guardou } = nova(); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'sem toque a janelinha não abre'); igual(guardou, [CONTA], 'sem toque ela fica guardada'); wc.toca(); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'depois de um toque ela abre'); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'uma só por toque'); igual(links, [], 'janelinha não é link'); }
{ const { wc } = nova(); wc.toca('mouseDown', 'before-mouse-event'); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'o clique numa caixinha de outro site só aparece no segundo aviso, e vale'); }
for (const t of ['rawKeyDown', 'keyDown', 'gestureTap']) { const { wc } = nova(); wc.toca(t); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', `${t} conta como toque`); }
for (const t of ['mouseMove', 'mouseWheel', 'mouseEnter', 'gestureScrollBegin', 'touchStart']) { const { wc } = nova(); wc.toca(t); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', `${t} não conta como toque`); }
{ const { wc } = nova(); wc.toca(); relogio += 9_000; igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'o site pode perguntar algo ao servidor antes de abrir'); wc.toca(); relogio += 11_000; igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'um toque velho não vale mais'); }
{ const { wc } = nova(); wc.toca(); wc.vai(SITE + 'outra'); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'o toque de uma página não vale para a próxima'); }
for (const key of ['Escape', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock']) { const { wc } = nova(); wc.toca('rawKeyDown', 'input-event', { key }); wc.toca('keyDown', 'before-input-event', { key }); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', `${key} não é decisão de abrir janela`); }
{ const { wc } = nova(); wc.toca('rawKeyDown', 'input-event', { key: 'a' }); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'uma tecla vale'); wc.toca('rawKeyDown', 'input-event', { key: 'a', isAutoRepeat: true }); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'segurar a tecla não abre uma janela atrás da outra'); }
{ const { wc } = nova(), cx = wc.caixa(CONTA); wc.focusedFrame = cx; wc.toca('keyDown', 'before-input-event', { key: 'Enter' }); igual(wc.pede(CONTA, MEDIDAS, undefined, '', { quem: CONTA }).action, 'allow', 'a tecla dentro de uma caixinha de outro site só aparece no terceiro aviso, e vale'); }

/* ---------- de quem foi o toque ---------- */
{ // o anúncio fica pedindo janela sem parar, e a pessoa clica em "Entrar"
  const { wc } = nova(), anuncio = wc.caixa(ANUNCIO), dele = { quem: ANUNCIO }; wc.clica();
  igual(wc.pede(MAU, MEDIDAS, undefined, '', dele).action, 'deny', 'o anúncio que ninguém tocou não abre'); wc.focusedFrame = anuncio; igual(wc.pede(MAU, MEDIDAS, undefined, '', dele).action, 'deny', 'nem roubando o foco da página'); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'e a entrada da pessoa abre');
  wc.clica(anuncio); igual(wc.pede(MAU, MEDIDAS, undefined, '', dele).action, 'allow', 'se ela clicou no anúncio, ele abre'); wc.clica(anuncio); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'a página de fora pode pedir pelo toque numa caixinha dela, como em todo navegador');
}
{ const { wc } = nova(), a = wc.caixa(CONTA); wc.caixa(ANUNCIO); wc.clica(a); igual(wc.pede(MAU, MEDIDAS, undefined, '', { quem: ANUNCIO }).action, 'deny', 'o toque numa caixinha não vale para outra'); }
{ const { wc } = nova(), irma = wc.caixa('https://pagar.site.exemplo/x'); irma.mesmoProcesso = true; wc.clica(irma); igual(wc.pede(CONTA, MEDIDAS, undefined, '', { quem: 'https://pagar.site.exemplo/' }).action, 'allow', 'a caixinha do próprio site, com outro nome, também abre'); }
{ const { wc } = nova(), presa = wc.caixa('https://peca.exemplo/x', true); wc.clica(presa); igual(wc.pede(CONTA, MEDIDAS, undefined, '', { quem: 'https://peca.exemplo/' }).action, 'allow', 'a caixinha que não diz a própria origem abre quando é tocada'); }
{ // rel="noreferrer": o link mais comum da web não diz quem pediu
  const { wc, links } = nova(); wc.caixa(ANUNCIO); wc.clica(); wc.pede(SITE + 'fora', '', undefined, '', { quem: '' }); igual(links, [[SITE + 'fora', 'foreground-tab']], 'o link que não diz quem pediu abre'); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'e não gasta o toque de quem diz'); wc.clica(); wc.pede(SITE + '1', '', undefined, '', { quem: '' }); wc.pede(SITE + '2', '', undefined, '', { quem: '' }); igual(links.length, 2, 'mas é um só por toque');
}
{ const { wc } = nova(); wc.clica(); igual(wc.pede(CONTA, MEDIDAS, undefined, '', { quem: '' }).action, 'allow', 'sem caixinha de outro site, só pode ter sido a página'); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'e aí o toque foi gasto'); }
{ // ela tocou na página, e agora escreve num campo do trama: uma janela que abrisse agora pegaria o que ela digita
  const casa = new EventEmitter(), wc = new Pagina(); wc.hostWebContents = casa; const { guardou } = nova({}, wc); wc.clica(); relogio += 1500; casa.emit('input-event', {}, { type: 'rawKeyDown', key: 's' }); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'quem já saiu da página não recebe janela atrasada'); igual(guardou, [CONTA], 'ela fica guardada'); relogio += 1500; wc.clica(); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'voltou para a página, vale de novo');
  casa.emit('input-event', {}, { type: 'mouseDown' }); wc.clica(); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'o clique na página passa também pelo trama, no mesmo instante, e continua valendo'); casa.emit('input-event', {}, { type: 'mouseMove' });
}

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
  const [[codigo, gesto]] = wc.mainFrame.rodou; ok(gesto === true, 'quem abre é a página, com o toque da pessoa'); const pedidos = []; new Function('window', codigo)({ open: (...a) => { pedidos.push(a); } }); igual(pedidos, [['https://outra.exemplo/"); alert(1); ("', "a'b", MEDIDAS]], 'o endereço vai como texto, nunca como código');
  igual(wc.pede('https://outra.exemplo/"); alert(1); ("', MEDIDAS).action, 'allow', 'o pedido da página passa'); igual(await J.abrirGuardada(wc), false, 'vale uma vez só'); igual(await J.abrirGuardada(new Pagina()), false, 'página que as regras não conhecem');
}
{ const { wc } = nova(); wc.pede(CONTA, MEDIDAS); wc.vai(SITE + 'outra'); igual(await J.abrirGuardada(wc), false, 'mudou de página, o pedido de antes não vale'); }
/** O que a página pede quando a pessoa manda abrir: o endereço, o nome e as medidas que ela passa a `window.open`. */
const mandado = (q) => { const l = []; for (const [c] of q.rodou) new Function('window', c)({ open: (...a) => { l.push(a); } }); return l; };
{ // a faixa diz um endereço, e é ele que abre
  const { wc, guardou } = nova(); wc.pede(CONTA, MEDIDAS); wc.pede('', MEDIDAS); wc.pede(MAU, MEDIDAS); igual(guardou, [CONTA], 'a faixa fala de um pedido só'); await J.abrirGuardada(wc); igual(mandado(wc.mainFrame).map(([u]) => u), [CONTA], 'abre o que a faixa disse, e não o que veio depois');
  igual(wc.pede(MAU, MEDIDAS).action, 'deny', 'a página que troca o endereço na hora não passa'); igual(wc.pede(CONTA, MEDIDAS).action, 'allow', 'o que a pessoa viu passa'); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'uma vez só');
}
{ const { wc, guardou } = nova(); wc.pede('', MEDIDAS); igual(guardou, [], 'janela vazia não vira aviso: não há o que dizer dela'); wc.pede(CONTA, MEDIDAS); igual(guardou, [CONTA], 'nem gasta o aviso de quem tem endereço'); }
{ const { wc, guardou } = nova({ mae: () => null }); wc.clica(); igual([wc.pede(CONTA, MEDIDAS).action, guardou], ['deny', []], 'a janela do trama está fechando: nada abre'); }
{ const { wc, links } = nova(); wc.pede(SITE + 'oferta'); await J.abrirGuardada(wc); igual(wc.pede(SITE + 'oferta').action, 'allow', 'era um link: abre em janela, como o botão diz, e a página fica'); igual(links, [], 'e o link não troca a página'); }
{ const { wc } = nova(), cx = wc.caixa(CONTA); wc.pede(CONTA + '?a', MEDIDAS, undefined, 'k', { quem: CONTA }); await J.abrirGuardada(wc); igual([mandado(cx).length, mandado(wc.mainFrame).length], [1, 0], 'quem abre é a caixinha que pediu: a resposta volta para ela'); }
{ const { wc } = nova(); wc.pede(CONTA, MEDIDAS); await J.abrirGuardada(wc); const espera = agora(); while (agora() - espera < 2100) await new Promise((r) => setTimeout(r, 100)); igual(wc.pede(CONTA, MEDIDAS).action, 'deny', 'a licença dura dois segundos'); }
{ // de quem é a vez na faixa
  const { wc, guardou } = nova(); wc.caixa(ANUNCIO); wc.pede(MAU, MEDIDAS, undefined, '', { quem: ANUNCIO }); wc.pede(MAU + '2', MEDIDAS, undefined, '', { quem: ANUNCIO }); igual(guardou, [MAU], 'o mesmo site avisa uma vez, por mais que peça'); wc.clica(); wc.pede(CONTA, MEDIDAS); relogio += 11_000; wc.pede(CONTA, MEDIDAS); igual(guardou, [MAU, CONTA], 'o servidor demorou: o pedido da página que ela tocou entra no lugar do anúncio');
  wc.pede(ANUNCIO + 'novo', MEDIDAS, undefined, '', { quem: ANUNCIO }); wc.caixa(MAU); wc.pede(MAU + 'primeira', MEDIDAS, undefined, '', { quem: MAU }); igual(guardou.length, 2, 'e nenhum anúncio tira o lugar dele, nem o que nunca avisou'); wc.clica(); wc.pede(CONTA, MEDIDAS); relogio += 11_000; wc.pede(CONTA, MEDIDAS); igual(guardou.length, 3, 'ela clicou de novo e demorou de novo: avisa de novo');
}
{ const { wc, conta } = nova(); wc.pede(CONTA, MEDIDAS); wc.clica(); wc.pede(CONTA, MEDIDAS); igual(conta.abriu, 1, 'a pessoa clicou e a janela abriu: a faixa de antes sai'); igual(await J.abrirGuardada(wc), false, 'e o pedido guardado também'); wc.clica(); wc.pede(CONTA, MEDIDAS); igual(conta.abriu, 1, 'sem faixa, nada para tirar'); }

/* ---------- a janela é sempre a do sistema ---------- */
{
  const { wc } = nova(); wc.clica(); const w = wc.abreJanela(CONTA, 'popup,width=500,height=600,frame=no,alwaysOnTop=yes,kiosk=yes,fullscreen=yes,closable=no,movable=no,transparent=yes,titleBarStyle=hidden,modal=yes,opacity=0.1,skipTaskbar=yes,title=Banco,type=splash,x=0,y=0');
  igual(Object.keys(w.o).sort(), ['autoHideMenuBar', 'backgroundColor', 'fullscreenable', 'height', 'minHeight', 'minWidth', 'parent', 'show', 'title', 'webContents', 'webPreferences', 'width', 'x', 'y'], 'nada do que a página pediu chega à janela, além do tamanho'); igual([w.o.width, w.o.height, w.o.x, w.o.y], [500, 600, 450, 200], 'o tamanho pedido, no lugar que o trama escolhe'); igual(w.o.fullscreenable, false, 'ela não cobre a tela inteira'); igual([w.o.webPreferences.nodeIntegration, w.o.webPreferences.contextIsolation, w.o.webPreferences.sandbox, w.o.webPreferences.webSecurity, w.o.webPreferences.webviewTag], [false, true, true, true, false], 'e nasce trancada'); igual(w.nome, 'site.exemplo · abrindo contas.exemplo…', 'até o site chegar, a janela é de quem a abriu: ele pode escrever nela'); w.webContents.vai(CONTA); igual(w.nome, 'contas.exemplo', 'chegou: o nome é o dele');
  const segura = evento(), estica = evento(); w.webContents.emit('will-prevent-unload', segura); w.webContents.emit('content-bounds-updated', estica); igual([segura.parou, estica.parou], [true, true], 'a página não segura a janela aberta, nem muda o tamanho dela');
  w.webContents.vai('https://contas.exemplo/passo2', true, true); igual(w.nome, 'contas.exemplo', 'o nome acompanha a página'); w.webContents.titulo = 'Escolha a conta'; const t = evento(); w.emit('page-title-updated', t); igual([w.nome, t.parou], ['contas.exemplo · Escolha a conta', true], 'e o título da página vem depois do endereço');
}
{ const { wc } = nova(); wc.clica(); const w = wc.abreJanela(CONTA, MEDIDAS); w.webContents.titulo = 'Banco'; w.emit('page-title-updated', evento()); igual(w.nome, 'site.exemplo · abrindo contas.exemplo…', 'quem abriu escreveu nela antes de o site chegar: o nome não vira o do banco'); }
{ const { wc } = nova(); wc.clica(); const w = wc.abreJanela('', MEDIDAS); igual(w.nome, 'site.exemplo', 'janela vazia é de quem abriu: é ele que escreve nela'); w.webContents.vai(CONTA); igual(w.nome, 'contas.exemplo', 'e passa a ser de quem chegou'); }
{ const { wc, links } = nova(); wc.clica(); ok(wc.abreJanela(SITE + 'relatorio', '', 'foreground-tab', '', { postBody: { contentType: 'x', data: [] } }), 'formulário para outra aba abre em janela, com o que ela preencheu'); igual(links, [], 'e não vira uma visita comum'); wc.clica(); const b = wc.abreJanela('blob:https://site.exemplo/1-2-3'); igual(b?.nome, 'site.exemplo', 'arquivo que a página montou (boleto, nota) abre, com o nome do site'); }
{ // formulário que o site enviou tarde demais: a pessoa abre, e o que ela preencheu vai junto
  const { wc, guardou } = nova(), corpo = { contentType: 'multipart/form-data', boundary: 'abc', data: [{ type: 'rawData', bytes: Buffer.from('valor=10') }] }; wc.pede(CONTA, '', 'foreground-tab', '', { postBody: corpo }); igual(guardou, [CONTA], 'fica guardado'); Janela.nova = null; igual(await J.abrirGuardada(wc), true, 'ela mandou abrir'); const f = Janela.nova.webContents;
  igual([f.levou, f.como], [CONTA, { postData: corpo.data, extraHeaders: 'Content-Type: multipart/form-data; boundary=abc', httpReferrer: SITE }], 'vai com o que ela preencheu'); ok(Janela.nova.o.webPreferences.session === sessao, 'na mesma conta da página'); igual(wc.mainFrame.rodou.length, 0, 'e não se pede de novo à página');
}
{ // o que ela baixa em vez de mostrar não deixa uma janela vazia para trás
  const { wc } = nova(); wc.clica(); const w = wc.abreJanela(SITE + 'nota.pdf'.replace('nota', 'x'), MEDIDAS), item = Object.assign(new EventEmitter(), { onde: '', getSavePath() { return this.onde; }, getState: () => 'progressing' }); sessao.emit('will-download', {}, item, w.webContents); item.emit('updated'); igual(w.isDestroyed(), false, 'enquanto ela escolhe onde guardar, a janela fica'); item.onde = '/tmp/x.pdf'; item.emit('updated'); igual(w.isDestroyed(), true, 'escolheu: a janela vazia fecha');
  wc.clica(); const cheia = wc.abreJanela(CONTA, MEDIDAS), outro = Object.assign(new EventEmitter(), { getSavePath: () => '/tmp/y', getState: () => 'progressing' }); cheia.webContents.vai(CONTA); sessao.emit('will-download', {}, outro, cheia.webContents); outro.emit('done'); igual(cheia.isDestroyed(), false, 'a que já mostra uma página continua'); sessao.emit('will-download', {}, outro, null);
}
{ // janelinha de janelinha: a mesma regra em todas as camadas
  const { wc, links } = nova(); wc.clica(); const um = wc.abreJanela(CONTA, MEDIDAS); um.webContents.vai(CONTA); igual(um.webContents.pede(MAU, MEDIDAS).action, 'deny', 'a segunda também precisa de um toque nela'); um.webContents.clica(); const dois = um.webContents.abreJanela(MAU, MEDIDAS); ok(dois, 'com o toque, abre'); dois.webContents.vai(MAU); for (let i = 0; i < 25; i++) dois.webContents.pede(MAU + i); igual(links, [], 'sem toque, nenhuma aba sai dela'); dois.webContents.clica(); dois.webContents.pede(MAU + 'x'); igual(links, [[MAU + 'x', 'foreground-tab']], 'com um toque, o link vai para o navegador do trama');
}
{ const { wc } = nova({ link: undefined }); wc.clica(); const w = wc.abreJanela(CONTA, MEDIDAS); w.webContents.vai(CONTA); w.webContents.clica(); ok(w.webContents.abreJanela(CONTA + '/privacidade'), 'sem dono para o link (entrada do Debug), o da janelinha também abre em janela'); }
{ const { wc } = nova(); let n0 = 0; for (let i = 0; i < 12; i++) { wc.clica(); wc.abreJanela(CONTA, MEDIDAS).close(); if (!i) n0 = wc.eventNames().reduce((s, e) => s + wc.listenerCount(e), 0); } igual(wc.eventNames().reduce((s, e) => s + wc.listenerCount(e), 0), n0, 'abrir e fechar não deixa sobra na página'); }
{ // o Google recusou sem recarregar a página, ou recarregando
  for (const mesma of [false, true]) { const { wc, conta } = nova(); wc.clica(); const w = wc.abreJanela('https://accounts.google.com/v3/signin/identifier', MEDIDAS); w.webContents.vai('https://accounts.google.com/v3/signin/identifier'); igual(w.isDestroyed(), false, 'na tela do e-mail ela fica'); w.webContents.vai('https://accounts.google.com/v3/signin/rejected?x', true, mesma); igual([w.isDestroyed(), conta.recusou], [true, 1], `a recusa fecha a janelinha e conta (${mesma ? 'sem' : 'com'} recarga)`); }
}
{ // site fora do ar, certificado errado: a janela explica, em vez de ficar em branco
  const { wc } = nova(); wc.clica(); const w = wc.abreJanela(CONTA, MEDIDAS), f = w.webContents; f.url = CONTA; const diz = (codigo, principal = true) => { f.mainFrame.rodou = []; f.emit('did-fail-load', {}, codigo, '', CONTA + '"><b>', principal); return f.mainFrame.rodou.map(([c]) => c).join(''); };
  { const { wc } = nova(); wc.clica(); const j = wc.abreJanela(CONTA, MEDIDAS), g = j.webContents; ok(/^site\.exemplo · abrindo/.test(j.nome), 'enquanto o site não chega, a janela é de quem a abriu'); g.url = CONTA; g.emit('did-fail-load', {}, -202, '', CONTA, true); g.titulo = 'Não abriu'; j.emit('page-title-updated', evento()); igual(j.nome, 'contas.exemplo · Não abriu', 'o site que não abriu dá o nome à janela'); }
  igual(diz(-3), '', 'quem só trocou de página não vê aviso'); igual(diz(-105, false), '', 'nem por causa de um quadro de dentro'); ok(/Tentar de novo/.test(diz(-102)), 'fora do ar: dá para tentar de novo'); ok(/certificado/i.test(diz(-202)) && !/Tentar de novo/.test(diz(-202)), 'certificado errado: diz o que é, e não insiste'); ok(!/"><b>/.test(JSON.parse(/innerHTML = (".*")/.exec(diz(-102))?.[1] ?? '""')), 'o endereço entra como texto');
}

/* ---------- a janelinha não leva a página de quem a abriu para um terceiro site ---------- */
{
  const teste = (de, para, { quem = 'janela', url = SITE } = {}) => { const { wc, guardou } = nova({}, new Pagina(url)); wc.clica(); const w = wc.abreJanela(MAU, MEDIDAS); w.webContents.vai(de); const e = evento({ url: para, initiator: quem === 'janela' ? w.webContents.mainFrame : quem === 'página' ? wc.mainFrame : null }); if (quem === 'sumiu') w.close(); wc.emit('will-navigate', e); return { parou: e.parou, guardou, wc }; };
  { const r = teste(MAU, MAU + 'falsa'); igual([r.parou, r.guardou], [true, [[MAU + 'falsa', 'leva']]], 'trocar a página por outra, enquanto a pessoa olha a janela: ela é que decide'); igual(await J.abrirGuardada(r.wc), true, 'se ela quiser'); igual(r.wc.levou, MAU + 'falsa', 'a página vai'); }
  { const { wc } = teste(MAU, MAU + 'falsa'); wc.clica(); wc.pede(CONTA, MEDIDAS); igual(await J.abrirGuardada(wc), true, 'abrir outra janela não apaga essa pergunta, que continua na tela'); }
  igual(teste(MAU, SITE + 'obrigado').parou, false, 'voltar para o próprio site é o fim normal de uma entrada'); igual(teste(MAU, 'https://painel.site.exemplo/').parou, false, 'o site com outro nome na frente é o mesmo'); igual(teste('https://site.exemplo/volta', MAU).parou, false, 'a janelinha que é do próprio site leva para onde ele quiser'); igual(teste(MAU, MAU, { quem: 'página' }).parou, false, 'a própria página vai para onde ela quiser'); igual(teste(MAU, MAU + 'falsa', { quem: 'sumiu' }).parou, true, 'mandar e se fechar em seguida não escapa');
  igual(teste(MAU, 'https://app.loja.com.br/', { url: 'https://www.loja.com.br/' }).parou, false, 'loja.com.br com outro nome na frente é a mesma casa'); igual(teste(MAU, 'https://outra.com.br/', { url: 'https://www.loja.com.br/' }).parou, true, 'duas casas em .com.br não são a mesma');
  { const { wc } = nova(); const e = evento({ url: MAU, initiator: null }); wc.emit('will-navigate', e); igual(e.parou, false, 'sem janelinha nenhuma, não há o que desconfiar'); }
}

for (const [a, b, sim] of [['https://loja.com/', 'https://app.loja.com/x', true], ['https://gist.github.com/', 'https://github.com/', true], ['https://a.vercel.app/', 'https://b.vercel.app/', false], ['https://a.co/', 'https://b.a.co/', true], ['https://www5.usp.br/', 'https://sistemas.usp.br/', true], ['https://x.co.uk/', 'https://y.co.uk/', false], ['http://127.0.0.1:3000/', 'http://10.0.0.1/', false], ['http://localhost:3000/', 'http://localhost:4000/', true], ['http://[::1]:3000/', 'http://[::2]/', false], ['blob:https://loja.com/1', 'https://www.loja.com/', true]]) igual(J.casa(a) === J.casa(b), sim, `${a} e ${b} ${sim ? 'são' : 'não são'} da mesma casa`);

/* ---------- a recusa do Google e o caminho de volta ---------- */
for (const [u, sim] of [['https://accounts.google.com/v3/signin/rejected?continue=x', true], ['https://accounts.google.com/signin/rejected', true], ['https://accounts.google.com/deniedsigninrejected', true], ['https://accounts.google.com/signin/identifier', false], ['https://site.exemplo/signin/rejected', false], ['https://accounts.google.com.site.exemplo/signin/rejected', false], ['nada', false]]) igual(J.recusouEntrada(u), sim, `recusa: ${u}`);
const historia = (urls, i = urls.length - 1) => ({ navigationHistory: { getAllEntries: () => urls.map((url) => ({ url })), getActiveIndex: () => i } });
igual(J.siteAntes(historia([SITE, 'https://accounts.google.com/a', 'https://accounts.google.com/rejected'])), { i: 0, url: SITE, aqui: false }, 'a página do site antes da entrada'); igual(J.siteAntes(historia(['https://accounts.google.com/rejected'])), null, 'sem site antes'); igual(J.siteAntes(historia([SITE])), { i: 0, url: SITE, aqui: true }, 'a recusa veio na janelinha: o site ainda é a página de agora'); igual(J.siteAntes(historia(['about:blank', 'https://accounts.google.com/rejected'])), null, 'página vazia não é site');

/* ---------- a página com texto por salvar ---------- */
{
  /** Uma página que segura a saída. `sai()`: ela tenta sair e devolve se saiu. `foi`: por onde o trama mandou ela andar. */
  const presa = () => {
    const wc = new Pagina(), foi = [], perguntas = []; wc.loadURL = async function (u) { ok(this === wc, 'a ordem é dada à própria página'); foi.push(u); };
    wc.reload = () => foi.push('recarrega'); wc.navigationHistory = { goBack() { ok(this === wc.navigationHistory, 'e à história dela'); foi.push('volta'); }, goForward: () => foi.push('avança'), goToIndex: (i) => foi.push(i), getActiveIndex: () => 0, getAllEntries: () => [] };
    const p = nova({ segurou: (repete) => perguntas.push(repete) }, wc); return { ...p, foi, perguntas, sai: () => { const e = evento(); wc.emit('will-prevent-unload', e); return e.parou; } };
  };
  for (const [nome, manda, onde] of [['endereço digitado', (wc) => wc.loadURL(MAU), MAU], ['recarregar', (wc) => wc.reload(), 'recarrega'], ['voltar', (wc) => wc.navigationHistory.goBack(), 'volta'], ['avançar', (wc) => wc.navigationHistory.goForward(), 'avança'], ['voltar ao site', (wc) => wc.navigationHistory.goToIndex(0), 0]]) {
    const p = presa(); manda(p.wc); igual(p.sai(), false, `${nome}: a página não sai sem a palavra da pessoa`); igual(p.perguntas, [true], `${nome}: a faixa pergunta`); ok(await J.abrirGuardada(p.wc), `${nome}: a resposta vale`); igual(p.foi, [onde, onde], `${nome}: o trama refaz o que a pessoa pediu`); igual(p.sai(), true, `${nome}: e agora ela sai`); igual(p.sai(), false, `${nome}: uma saída por resposta`);
  }
  { const p = presa(); p.wc.emit('update-target-url', {}, SITE + 'ajuda'); p.wc.clica(); igual([p.sai(), p.perguntas], [false, [true]], 'link da página: a faixa pergunta'); await J.abrirGuardada(p.wc); igual(p.foi, [SITE + 'ajuda'], 'e leva ao link que ela clicou'); igual(p.sai(), true, 'e sai'); }
  { const p = presa(); p.wc.loadURL(MAU); p.wc.vai(MAU); relogio += 500; p.wc.emit('update-target-url', {}, MAU + 'b'); p.wc.clica(); p.sai(); await J.abrirGuardada(p.wc); igual(p.foi, [MAU, MAU + 'b'], 'a ordem de antes não volta no lugar do link'); }
  { const p = presa(); p.wc.loadURL(MAU); p.sai(); relogio += 5000; p.wc.emit('update-target-url', {}, SITE + 'ajuda'); p.wc.clica(); p.sai(); await J.abrirGuardada(p.wc); igual(p.foi, [MAU, SITE + 'ajuda'], 'ela ficou, e depois clicou num link: vale o link'); }
  { const p = presa(); p.wc.emit('update-target-url', {}, SITE + 'ajuda'); p.wc.clica(); p.wc.vai(SITE + 'ajuda'); relogio += 200; p.wc.clica(); p.sai(); igual(p.perguntas, [false], 'o link da página de antes não vale na nova'); }
  { const p = presa(); p.wc.clica(); igual([p.sai(), p.perguntas], [false, [false]], 'botão que leva a outra página: não dá para saber para onde'); await J.abrirGuardada(p.wc); igual(p.foi, [], 'então o trama só libera'); relogio += 6000; igual(p.sai(), true, 'e o próximo clique dela sai'); }
  { const p = presa(); p.wc.clica(); p.sai(); await J.abrirGuardada(p.wc); relogio += 11_000; igual(p.sai(), false, 'a licença de sair não fica valendo'); }
  { const p = presa(); p.wc.emit('update-target-url', {}, 'mailto:ana@exemplo.com'); p.wc.clica(); p.sai(); igual(p.perguntas, [false], 'endereço que não é de site o trama não abre'); }
  { const p = presa(); p.wc.emit('update-target-url', {}, SITE + 'ajuda'); igual([p.sai(), p.perguntas], [false, [false]], 'o site quis sair sozinho com o mouse parado num link: não é o link'); }
  { const p = presa(); p.wc.loadURL(MAU); p.sai(); p.wc.clica(); ok(p.wc.abreJanela(CONTA, MEDIDAS), 'a janela de entrada ainda abre'); await J.abrirGuardada(p.wc); igual(p.foi, [MAU, MAU], 'e a resposta da faixa continua valendo'); }
  { const p = presa(); p.wc.loadURL(MAU); p.sai(); p.wc.vai(SITE + 'salvou'); igual(await J.abrirGuardada(p.wc), false, 'a página mudou: a pergunta velha não vale mais'); }
  { const wc = new Pagina(); wc.loadURL = Pagina.prototype.loadURL; nova({}, wc); const e = evento(); wc.emit('will-prevent-unload', e); igual(e.parou, false, 'quem não pergunta deixa como o Electron faz'); }
}

/* ---------- o nome da janelinha ---------- */
igual(J.nomeDa('blob:https://loja.exemplo/3f0c-11', 'blob:https://loja.exemplo/3f0c-11'), 'loja.exemplo', 'o arquivo que a página montou não tem título: o endereço dele não vira nome'); igual(J.nomeDa('blob:https://loja.exemplo/3f0c-11', 'Boleto'), 'loja.exemplo · Boleto', 'e com título, ele aparece');
igual(J.nomeDa('https://contas.exemplo/escolher?x=1', 'Escolha uma conta'), 'contas.exemplo · Escolha uma conta', 'o endereço vem primeiro'); igual(J.nomeDa('http://contas.exemplo/', 'Banco'), 'contas.exemplo (sem cadeado) · Banco', 'sem cadeado é dito'); igual(J.nomeDa('http://localhost:3000/', ''), 'localhost:3000', 'neste computador não precisa de cadeado'); igual(J.nomeDa('about:blank', 'Google'), 'Abrindo…', 'página vazia não diz de quem é'); igual(J.nomeDa('https://contas.exemplo/', 'contas.exemplo'), 'contas.exemplo', 'nome igual ao endereço não repete'); igual(J.nomeDa('https://contas.exemplo/', 'contas.exemplo/escolher?x=1'), 'contas.exemplo', 'página sem título não repete o endereço'); igual(J.nomeDa('https://mau.exemplo/', '\u202Emoc.elgoog\u200B  conta'), 'mau.exemplo · moc.elgoog conta', 'letra escondida não vira o nome do avesso'); igual(J.nomeDa('blob:https://site.exemplo/1-2', 'Boleto'), 'site.exemplo · Boleto', 'arquivo que a página montou é dela'); ok(J.nomeDa('https://accounts.google.com.entrar-na-sua-conta.verificacao-de-seguranca.outrosite.exemplo/', 'Fazer login').startsWith('…') && /outrosite\.exemplo · /.test(J.nomeDa('https://accounts.google.com.entrar-na-sua-conta.verificacao-de-seguranca.outrosite.exemplo/', 'Fazer login')) && !/google/.test(J.nomeDa('https://accounts.google.com.entrar-na-sua-conta.verificacao-de-seguranca.outrosite.exemplo/', 'Fazer login')), 'nome comprido mostra o fim, que diz de quem é o site');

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
  igual(depoisDoAviso({ 3: { tipo: 'janela', host: 'x' } }, { id: 3, tipo: 'abriu' }), {}, 'a janela abriu: a faixa que falava dela sai'); ok(depoisDoAviso(a, { id: 3, tipo: 'abriu' }) === a, 'mas a da recusa fica'); igual(depoisDoAviso({}, { id: 3, tipo: 'leva', host: 'mau.exemplo' }), { 3: { tipo: 'leva', host: 'mau.exemplo' } }, 'a janelinha quis trocar a página: vira faixa'); { const f = dizerFaixa({ tipo: 'leva', host: 'mau.exemplo' }); ok(/mau\.exemplo/.test(f.texto) && f.botoes.length === 1 && f.botoes[0].acao === 'abrir', 'ela diz para onde, e a pessoa decide'); }
  igual(depoisDoAviso({}, { id: 3, tipo: 'segura', repete: true }), { 3: { tipo: 'segura', repete: true } }, 'texto por salvar vira faixa'); igual(depoisDoAviso({ 3: { tipo: 'segura', repete: true } }, { id: 3, tipo: 'abriu' }), { 3: { tipo: 'segura', repete: true } }, 'e uma janela que abriu não tira essa faixa');
  { const sim = dizerFaixa({ tipo: 'segura', repete: true }), nao = dizerFaixa({ tipo: 'segura', repete: false }); igual([sim.botoes, nao.botoes], [[{ acao: 'abrir', nome: 'Sair mesmo assim' }], [{ acao: 'abrir', nome: 'Liberar a saída' }]], 'o botão diz o que faz'); ok(/perder/.test(sim.texto) && /perder/.test(nao.texto) && /de novo/.test(nao.texto) && !/de novo/.test(sim.texto), 'as duas dizem o risco, e a que só libera pede o clique de novo'); }
  igual([telaDeConta('https://accounts.google.com/v3/signin/identifier?x'), telaDeConta('https://login.microsoftonline.com/x'), telaDeConta('https://docs.google.com/d/1'), telaDeConta('nada')], [true, true, false, false], 'o cartão não guarda a tela de entrada no lugar do site');
  const nomes = (f, aqui) => dizerFaixa(f, aqui).botoes.map((b) => b.acao);
  igual(nomes({ tipo: 'recusa', site: true, volta: true }), ['voltar', 'fora'], 'o Google tomou o lugar do site: voltar primeiro'); igual(nomes({ tipo: 'recusa', site: true, volta: false }), ['fora'], 'a recusa veio na janelinha: o site está na tela'); igual(nomes({ tipo: 'recusa', site: false, volta: false }), ['fora'], 'só o Google: navegador do computador'); igual(nomes({ tipo: 'janela', host: 'x' }), ['abrir'], 'janela guardada: abrir');
  igual(nomes({ tipo: 'recusa', site: true, volta: true }, true), ['voltar'], 'no Debug a entrada precisa ser feita ali'); ok(!/navegador do computador/.test(dizerFaixa({ tipo: 'recusa', site: true, volta: false }, true).texto), 'no Debug não manda para fora'); ok(/contas\.exemplo/.test(dizerFaixa({ tipo: 'janela', host: 'contas.exemplo' }).texto), 'a faixa diz de quem é a janela');
}
Date.now = agora;
console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : `${n} conferências, sem erros`); process.exit(erros.length ? 1 : 0);
