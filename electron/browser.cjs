// Navegador interno do trama: abre sistemas (inclusive telas de login), guarda o login entre usos
// e captura a página como imagem para o canvas. A IA usa a mesma sessão para capturar páginas sozinha.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { BrowserWindow, Menu, WebContentsView, app, clipboard, dialog, ipcMain, nativeImage, safeStorage, session, shell, webContents } = require('electron');
const { perguntar } = require('./pergunta-segura.cjs');
const { readerScript } = require('./page-reader.cjs');
const debug = require('./debug.cjs');
const janelinhas = require('./janelinhas.cjs'), { recusouEntrada, siteAntes, curto } = janelinhas;
const R = require('./navegador-inicio.cjs');
const caixas = require('./caixas.cjs'), icones = require('./icone-site.cjs'), oculta = require('./oculta.cjs'), permissoes = require('./permissoes.cjs'), arquivoLocal = require('./arquivo-local.cjs');
const { avisar } = require('./aviso-janela.cjs');
const { assina } = require('./escuta.cjs');
const { limpa } = require('./nomes-arquivo.cjs');
const { casa, partes, semSegredos, semUsuario, tapar } = require('./endereco.cjs');
require('./certificado.cjs').setup();

const PARTITION = 'persist:trama-navegador';
const COM_PARTITION = 'persist:trama-conversas';
const LOCAL_PARTITION = 'persist:trama-local'; // as páginas do projeto: Editor de telas, janelas da Frota e a câmera dos retratos
const TABS = 40; // faixa das abas (também a altura dos botões da janela no Windows)
const BAR = 84; // abas + barra de endereço
const BUSCA = 'https://www.google.com/search?q=';
/** Sem página do site por trás, a pessoa começa pela entrada de verdade do Google, lá fora. */
const ENTRADA_GOOGLE = 'https://drive.google.com/';

function setup({ FILES, getMain, overlay, explain }) {
  let win = null;

  const savePng = (img, title) => {
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}-${String(title || 'captura').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').slice(0, 60)}.png`;
    fs.writeFileSync(path.join(FILES, name), img.toPNG());
    const { width, height } = img.getSize();
    return { file: `trama://arquivos/${encodeURIComponent(name)}`, width, height };
  };
  const normalize = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return 'about:blank';
    if (/^(https?|file|data):/i.test(s) || s === 'about:blank') return s;
    if (/^(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:\d+)?(\/.*)?$/.test(s)) return 'http://' + s;
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(s) || /^localhost(:\d+)?/.test(s)) return 'https://' + s;
    return BUSCA + encodeURIComponent(s);
  };
  /* ---------- Favoritos e histórico (para a barra de endereço sugerir) ---------- */
  const STORE = path.join(path.dirname(FILES), 'navegador.json');
  let store = { favoritos: [], historico: [], telas: {}, complementos: [], ultimas: [], icones: {} };
  try { store = { ...store, ...JSON.parse(fs.readFileSync(STORE, 'utf8')) }; } catch { /* primeira vez */ }
  for (const k of ['favoritos', 'historico', 'complementos']) if (!Array.isArray(store[k])) store[k] = [];
  if (!Array.isArray(store.ultimas) && typeof store.ultimas !== 'string') store.ultimas = [];
  for (const k of ['telas', 'icones']) if (!store[k] || typeof store[k] !== 'object') store[k] = {};
  // o que uma versão antiga guardou fica como estava: o corte dos segredos vale para o que entra agora
  const comEndereco = (l) => (Array.isArray(l) ? l.filter((x) => typeof x?.url === 'string') : []);
  for (const k of ['favoritos', 'historico']) store[k] = comEndereco(store[k]);
  // as abas da última vez moram no disco em `ultimasCifradas`; em `ultimas` só ficam as de um computador que não sabe cifrar
  if (typeof store.ultimasCifradas === 'string' && !store.ultimas.length) store.ultimas = store.ultimasCifradas; delete store.ultimasCifradas;
  let saveT = null, gravou = 0;
  /** O que a pessoa manda fazer (favoritar, limpar, dispensar) vai para o disco na hora. */
  const grava = () => { clearTimeout(saveT); saveT = null; gravou = Date.now(); const { ultimas, ...resto } = store; try { fs.writeFileSync(STORE, JSON.stringify(typeof ultimas === 'string' ? { ...resto, ultimasCifradas: ultimas } : { ...resto, ultimas })); } catch { /* */ } };
  /** O que muda sozinho (visita, ícone, aba) vai logo, e depois no máximo uma vez a cada 4 s: um site que pisca o ícone não faz o arquivo ser gravado sem parar. Vale o que houver na hora de gravar. */
  const persist = () => { saveT ??= setTimeout(grava, Math.max(600, gravou + 4000 - Date.now())); };
  app.on('will-quit', () => { if (saveT) grava(); });

  /* ---------- As abas da última vez ---------- */
  /** No Linux sem um chaveiro o Electron "cifra" com uma senha fixa: isso não protege, e conta como não ter (a mesma regra de debug.cjs). */
  const cifra = () => safeStorage.isEncryptionAvailable() && (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text');
  /** O endereço inteiro de uma aba pode levar uma chave: no disco ele fica cifrado, como os outros segredos do trama. Computador que não sabe cifrar guarda sem o que abre uma conta, como no histórico. */
  const lacra = (l) => { if (l.length) try { if (cifra()) return safeStorage.encryptString(JSON.stringify(l)).toString('base64'); } catch { /* o cofre do sistema não respondeu */ } return l.map((x) => ({ ...x, url: semSegredos(x.url) })); };
  const deslacra = (u) => { if (typeof u !== 'string') return comEndereco(u); try { const l = JSON.parse(safeStorage.decryptString(Buffer.from(u, 'base64'))); return comEndereco(l); } catch { return []; } };
  /** `antigas`: a oferta da página inicial, que espera até a pessoa aceitar ou dispensar. `proximas`: o que a próxima abertura vai oferecer, a mesma lista que está no disco. */
  let antigas = null, proximas = [];
  /** Lê a lista na primeira janela, porque o cofre do sistema só abre com o app pronto. A que estava escrita sem cifra passa a ficar do jeito certo. */
  const leAntigas = () => {
    if (antigas) return; antigas = proximas = deslacra(store.ultimas); if (!Array.isArray(store.ultimas)) return;
    const l = lacra(antigas); if (JSON.stringify(l) !== JSON.stringify(store.ultimas)) { store.ultimas = l; persist(); }
  };
  app.whenReady().then(leAntigas);
  /** A oferta que ainda espera resposta e as abas de agora vão para o disco, até para o caso de a luz cair. Devolve `true` quando mudou. */
  const poeEmDia = () => {
    const abas = tabs.map(tabInfo), l = R.paraGuardar([...R.fechadas(antigas, abas), ...abas]); if (JSON.stringify(l) === JSON.stringify(proximas)) return false;
    proximas = l; store.ultimas = lacra(l); return true;
  };

  /** Os endereços que ainda aparecem em algum lugar do navegador. O ícone de um site que não está aqui não fica guardado. */
  const emUso = () => [...store.favoritos, ...store.historico, ...tabs.map(tabInfo)].map((x) => x.url);
  const mandaIcones = () => { if (viva()) win.webContents.send('nav:icones', store.icones, true); };
  /** O que a pessoa tirou dos favoritos ou dos visitados volta com "Desfazer". */
  let antes = null;
  const tira = (faz) => { antes = { favoritos: store.favoritos, historico: store.historico, icones: store.icones }; faz(); store.icones = R.iconesDe(store.icones, emUso()); grava(); mandaIcones(); sendState(); };
  /** Os sites que já moram nos quadros, por espaço. Quem conta é o quadro, quando a página inicial aparece. Ficam só na memória. */
  let espacos = [];
  const remember = (inteiro, title) => {
    if (!/^https?:/i.test(inteiro)) return; const url = semSegredos(inteiro);
    const h = store.historico.find((x) => x.url === url);
    if (h) { h.title = title || h.title; h.at = Date.now(); h.n = (h.n || 0) + 1; } else store.historico.push({ url, title: title || '', at: Date.now(), n: 1 });
    store.historico.sort((a, b) => b.at - a.at);
    store.historico = store.historico.slice(0, 500);
    persist();
  };

  const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;
  const hostDe = (u) => { try { return curto(new URL(u).host); } catch { return ''; } };
  const paginaParado = (porta) => `<!doctype html><meta charset="utf-8"><title>Servidor parado (:${porta})</title>
<style>body{margin:0;height:100vh;display:grid;place-items:center;background:#16181d;color:#e6e6e6;font:15px system-ui,sans-serif}
div{max-width:440px;text-align:center;line-height:1.5}b{display:block;font-size:19px;margin-bottom:8px}small{color:#9aa0aa}
i{display:inline-block;width:18px;height:18px;border:2px solid #FF5A36;border-top-color:transparent;border-radius:50%;animation:g 1s linear infinite;margin-bottom:14px}
@keyframes g{to{transform:rotate(360deg)}}</style>
<div><i></i><b>O servidor do projeto está parado (:${porta})</b>
Volte ao quadro do trama e clique em <b style="display:inline;font-size:inherit">Rodar agora</b> (card da Interface) ou em Iniciar no terminal "Rodar o projeto".<br>
<small>Esta página abre sozinha quando o servidor responder.</small></div>`;

  /* ---------- Abas (uma WebContentsView por aba, como no Chrome) ---------- */
  let tabs = [];
  let current = null;
  let top = BAR;
  let right = 0; // painel do Copiloto
  let seq = 0;
  const tabOf = () => tabs.find((x) => x.id === current);
  /** O primeiro site desta aba ainda não chegou: até lá, quem dá nome a ela é o endereço que a pessoa pediu. */
  const vindo = (t, wc) => !!t?.pedido && R.ehInicio(wc.getURL());
  /** Aba esperando o servidor local: a barra mostra o endereço pedido, não a página de aviso (0.29). */
  const urlDe = (t, wc) => { if (t?.dorme) return semUsuario(t.dorme.url); if (vindo(t, wc)) return semUsuario(t.pedido.url); const u = wc.getURL(); return semUsuario(t?.espera && /^data:/i.test(u) ? t.espera : u); };
  /** Por cima da aba aparece uma página do próprio trama: a inicial, ou a que diz por que o site não abriu. Quem desenha é browser.html. */
  const coberta = (t) => !!t && !!(t.inicio || t.falha);
  /** Há uma página para capturar, explicar, aumentar ou procurar? Na inicial, na que diz por que não abriu e enquanto o primeiro site vem, não há. */
  const temPagina = (t) => !!t && !t.dorme && !coberta(t) && !R.ehInicio(t.view.webContents.getURL());
  const tabInfo = (t) => {
    const wc = t.view.webContents;
    const url = urlDe(t, wc), nada = R.ehInicio(url), vem = vindo(t, wc);
    if (t.dorme) return { id: t.id, url, title: t.dorme.title || R.siteDe(url), inicio: false, dorme: true, icone: '', loading: false, audible: false };
    return { id: t.id, url, title: (coberta(t) ? '' : wc.getTitle()) || (nada ? 'Página inicial' : (vem && t.pedido.nome) || (vem || t.falha ? R.siteDe(url) || url : url)), inicio: nada, casa: t.inicio, icone: t.inicio ? '' : t.icone, loading: wc.isLoading(), audible: wc.isCurrentlyAudible?.() || false, uso: permissoes.uso(wc) };
  };
  /* ---------- O que o resto do app vê: as abas abertas (0.46) ---------- */
  let abasT = null, abasAntes = '[]';
  const viva = () => !!win && !win.isDestroyed();
  const resumo = () => (viva() ? R.resumo(tabs.map(tabInfo), current, store.icones) : []);
  const mandaAbas = () => {
    clearTimeout(abasT); abasT = null; const l = resumo(), k = JSON.stringify(l), main = getMain();
    if (viva() && tabs.length && poeEmDia()) persist();
    if (k === abasAntes) return; abasAntes = k; if (main && !main.isDestroyed()) main.webContents.send('browser:abas', l);
  };
  const avisaAbas = () => { abasT ??= setTimeout(mandaAbas, 150); };
  /** Pede ao quadro os sites dos espaços. A resposta chega por `browser:sites`. */
  let pediuEm = 0;
  const pedeSites = () => { const main = getMain(), agora = Date.now(); if (agora - pediuEm < 800 || !main || main.isDestroyed()) return; pediuEm = agora; main.webContents.send('browser:pede-sites'); };
  /** O ícone do site, guardado pequeno: a página inicial abre na hora e também sem internet. Quem busca é o trama (electron/icone-site.cjs), nunca a barra. */
  const guardaIcone = async (t, url, lista) => {
    const site = R.siteDe(url); if (!R.ehSite(url) || !site || !lista.length) return; const vez = t.pediuIcone = {}, dado = await icones.baixar(lista, url);
    if (t.pediuIcone === vez && t.icone !== dado) { t.icone = dado; sendState(); } // o desta aba: no mesmo site, um texto e uma planilha têm ícones diferentes
    // a aba pode ter fechado, e a pessoa limpado os visitados, enquanto o ícone vinha
    if (emUso().some((x) => R.siteDe(x) === site) && R.guardaIcone(store.icones, site, dado)) { persist(); avisaAbas(); if (viva()) win.webContents.send('nav:icones', { [site]: dado }); }
  };
  const sendState = () => {
    if (!win || win.isDestroyed()) return;
    const t = tabOf();
    const wc = t?.view.webContents, url = wc ? urlDe(t, wc) : '';
    win.webContents.send('nav:state', {
      tabs: tabs.map(tabInfo), current, pagina: temPagina(t),
      url, partes: wc ? partes(url) : null, arquivo: !!t?.arquivo, internet: !!t?.arquivo?.internet, title: wc && !coberta(t) ? wc.getTitle() : '',
      // o que aparece no lugar da página: a inicial, com os favoritos e os sites dos espaços, ou o motivo de o site não ter aberto
      cobre: t?.falha ? { tipo: 'falha', ...t.falha } : t?.inicio ? { tipo: 'inicio', ...R.montarInicio({ ...store, ultimas: antigas }, tabs.map(tabInfo), current), espacos } : null,
      back: !!wc && wc.navigationHistory.canGoBack(), forward: !!wc && wc.navigationHistory.canGoForward(), loading: !!wc && wc.isLoading(),
      zoom: temPagina(t) ? Math.round(wc.getZoomFactor() * 100) : 100,
      starred: R.ehSite(url) && store.favoritos.some((f) => R.mesma(f.url) === R.mesma(url)),
      aviso: t?.aviso ?? null,
      favoritos: store.favoritos,
    });
    if (wc) win.setTitle((!coberta(t) && wc.getTitle()) || 'Navegador');
    avisaAbas();
  };
  const layout = () => {
    if (!win) return;
    const [w, h] = win.getContentSize();
    for (const t of tabs) {
      // em tela cheia o site cobre a barra também, como nos outros navegadores
      t.view.setBounds(t.cheia && t.id === current ? { x: 0, y: 0, width: w, height: h } : { x: 0, y: top, width: Math.max(200, w - right), height: Math.max(0, h - top) });
      t.view.setVisible(t.id === current && !coberta(t));
    }
  };
  /** A pessoa pediu esta aba agora, e o teclado vai junto: para o campo da página inicial, ou para o site. */
  const daTeclado = () => { const t = tabOf(); if (!t || !viva()) return; if (!coberta(t)) { t.view.webContents.focus(); return; } win.webContents.focus(); if (t.inicio) win.webContents.send('nav:focus-inicio'); };
  /** Uma página acabou de chegar na aba da frente, e isso a pessoa não escolheu a hora: ela pode estar digitando. Quem sabe é a barra, e é ela que pede o teclado para o site (`nav:foca-site`). */
  const chegou = (t) => { if (t.id !== current || !viva()) return; if (coberta(t) && win.isFocused()) win.webContents.focus(); win.webContents.send('nav:chegou', t.inicio ? 'inicio' : t.falha ? 'falha' : 'site'); };
  const activate = (id) => {
    if (!tabs.some((t) => t.id === id)) return;
    const saiu = tabs.find((x) => x.id === current && x.id !== id && x.cheia); if (saiu) void saiu.view.webContents.executeJavaScript('document.exitFullscreen()').catch(() => {});
    current = id;
    const t = tabOf();
    if (t.dorme) recarrega(t);
    layout();
    if (t.inicio) pedeSites();
    if (win?.isFocused()) daTeclado();
    sendState();
    sendCop();
  };
  const active = () => tabOf()?.view.webContents;
  /** O arquivo deste computador espera a sessão dele ficar pronta. */
  const carrega = (t, u) => { const abre = () => t.view.webContents.loadURL(u); void (t.arquivo ? t.arquivo.pronta.then(abre) : abre()).catch(() => {}); };
  /** Abre um endereço nesta aba. O pedido fica guardado até o site chegar: é ele que dá nome à aba, conta na lista e volta na próxima vez. */
  const vai = (t, url, nome = '') => { const u = normalize(url); t.pedido = R.ehInicio(u) ? null : { url: u, nome }; carrega(t, u); sendState(); };
  /** Carrega de novo. A aba que dorme e a que ainda não chegou ao primeiro site não têm o que recarregar: abrem o endereço delas. */
  const recarrega = (t, tudo) => {
    const wc = t?.view.webContents; if (!wc) return; const d = t.dorme; t.dorme = null;
    if (d) vai(t, d.url, d.title); else if (vindo(t, wc)) vai(t, t.pedido.url, t.pedido.nome); else if (tudo) wc.reloadIgnoringCache(); else wc.reload();
  };
  /** Um recado curto na janela do navegador. */
  const diz = (texto) => { if (viva()) win.webContents.send('nav:diz', texto); };
  const semPagina = () => { diz('Abra uma página primeiro'); return true; };

  /** Sem endereço, a aba nova é a página inicial. `dorme`: a aba aparece na faixa, e o site só carrega quando a pessoa chega nela. */
  function newTab(url, { background = false, after, dorme, internet = false } = {}) {
    // O arquivo deste computador abre numa sessão só dele, sem internet e sem o resto do disco (electron/arquivo-local.cjs).
    const destino = normalize(url), arquivo = arquivoLocal.ehArquivo(destino) ? arquivoLocal.cria({ getMain: () => win, internet, barrou: () => { if (!t.contou) { t.contou = true; t.aviso ??= { tipo: 'arquivo' }; sendState(); } } }) : null; arquivo?.abre(destino);
    // `nodeIntegrationInSubFrames` só leva as pontes do trama aos quadros: com a página isolada, nada do Node chega a eles.
    const view = new WebContentsView({ webPreferences: { partition: arquivo ? arquivo.partition : PARTITION, contextIsolation: true, sandbox: true, safeDialogs: true, nodeIntegrationInSubFrames: !arquivo, focusOnNavigation: false } }); // o teclado passa para o site em `chegou`, e só se a pessoa não estiver escrevendo na barra
    const quer = dorme ? '' : destino, t = { id: ++seq, view, arquivo, icone: '', inicio: !url, falha: null, pedido: R.ehInicio(quer) ? null : { url: quer, nome: '' }, dorme: dorme ? { url, title: dorme.title } : null };
    const i = after != null ? tabs.findIndex((x) => x.id === after) : -1;
    if (i >= 0) tabs.splice(i + 1, 0, t); else tabs.push(t);
    win.contentView.addChildView(view);
    const wc = view.webContents;
    // O que a barra avisa sobre esta aba: o Google recusou a entrada, ou uma janela que pede a palavra da pessoa. Vale até a página mudar.
    const avisa = (aviso) => { t.aviso = aviso; sendState(); };
    const recusa = (u) => { if (!recusouEntrada(u)) return null; const antes = siteAntes(wc); return { tipo: 'recusa', site: !!antes, volta: !!antes }; };
    if (arquivo) wc.on('did-start-navigation', (e) => { if (e.isMainFrame && !e.isSameDocument) { t.contou = false; t.aviso = null; } }); // o aviso pode chegar antes de a página contar que abriu
    else wc.on('did-navigate', (_e, u) => { t.aviso = recusa(u); });
    // o Google às vezes chega à recusa sem recarregar a página
    wc.on('did-navigate-in-page', (_e, u, principal) => { if (principal && (recusouEntrada(u) || t.aviso?.tipo === 'recusa')) t.aviso = recusa(u); });
    // A página inicial fica até o site chegar, e volta com "Voltar". O motivo de não ter aberto sai quando alguma página abre.
    wc.on('did-navigate', (_e, u) => { const era = coberta(t), site = R.siteDe(u); if (site !== t.site) { t.site = site; t.icone = ''; t.pediuIcone = null; } t.inicio = R.ehInicio(u); t.falha = t.pedido = null; if (era !== coberta(t)) { layout(); chegou(t); } if (t.inicio && t.id === current) pedeSites(); });
    // Parou antes de chegar: a pessoa cancelou, ou era um arquivo para baixar. Aba que nunca teve site volta a ser a página inicial, e não uma folha em branco com o nome de um site.
    wc.on('did-stop-loading', () => { if (!t.pedido || wc.isLoading()) return; const nada = vindo(t, wc) && !coberta(t); t.pedido = null; if (nada) { t.inicio = true; layout(); chegou(t); } });
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-start-loading', 'did-stop-loading', 'audio-state-changed']) wc.on(ev, sendState);
    wc.on('did-navigate', (_e, u) => remember(u, wc.getTitle()));
    wc.on('page-title-updated', (_e, title) => remember(wc.getURL(), title));
    wc.on('page-favicon-updated', (_e, lista) => { void guardaIcone(t, wc.getURL(), lista || []); });
    wc.on('found-in-page', (_e, r) => { if (t.id === current) win?.webContents.send('nav:found', { n: r.activeMatchOrdinal, total: r.matches }); });
    wc.on('zoom-changed', (_e, dir) => { wc.setZoomFactor(Math.min(3, Math.max(0.3, wc.getZoomFactor() + (dir === 'in' ? 0.1 : -0.1)))); sendState(); });
    // Janelinhas ("Entrar com…") abrem de verdade, ligadas à página. Links que abririam outra aba abrem numa aba nova, ao lado.
    if (arquivo) {
      const toque = { em: 0 }; wc.on('input-event', (_e, i) => { if (/^(mouseDown|rawKeyDown|keyDown|gestureTap)$/.test(i.type)) toque.em = Date.now(); }); wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
      const segue = (u) => { const onde = arquivo.segue(u, Date.now() - toque.em < 1500); toque.em = 0; if (onde === 'aba') newTab(u, { after: t.id }); return onde; };
      wc.on('will-navigate', (e) => { if (segue(e.url) !== 'aqui') e.preventDefault(); });
      wc.setWindowOpenHandler(({ url: u }) => { if (segue(u) === 'aqui') newTab(u, { after: t.id }); return { action: 'deny' }; });
    } else janelinhas.ligar(wc, { mae: () => win, link: (u, jeito) => newTab(u, { background: jeito === 'background-tab', after: t.id }), barra: win.webContents, guardou: (u, tipo = 'janela') => avisa({ tipo, host: hostDe(u) }), abriu: () => { if (t.aviso?.tipo === 'janela') avisa(null); }, recusou: () => avisa({ tipo: 'recusa', site: true, volta: false }), segurou: (repete) => avisa({ tipo: 'segura', repete }) });
    wc.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && shortcut(input)) e.preventDefault(); });
    wc.on('context-menu', (_e, p) => contextMenu(t, p));
    t.cop = { itens: [], sel: -1, tela: '', resumo: '', chave: '' };
    // O clique que o Copiloto ouve chega por um caminho que a página não alcança (electron/permissoes-preload.cjs), e só vale logo depois de um toque de verdade.
    let mexeu = 0; wc.on('input-event', (_e, i) => { if (/^(mouseDown|mouseUp|rawKeyDown|keyDown|gestureTap)$/.test(i.type)) mexeu = Date.now(); });
    wc.ipc.on('copiloto:clique', (e, x) => { const c = e.senderFrame === wc.mainFrame && Date.now() - mexeu < 1500 ? cliqueLimpo(x) : null; if (c && cop.aberto) { mexeu = 0; void onPageClick(t, c).catch(() => {}); } });
    // Permissões, caixas de mensagem e tela cheia: tudo é desta aba, e só aparece quando ela está na frente.
    permissoes.vigiar(wc, () => t.id === current && viva());
    t.soltaCaixa = caixas.ligar(wc, { janela: () => win, area: () => (t.id === current && !coberta(t) ? view.getBounds() : null) });
    wc.on('enter-html-full-screen', () => { if (t.id !== current) return; t.cheia = true; layout(); avisar(win, `${permissoes.nomeDaPagina(wc)} está em tela cheia. Aperte Esc para sair.`); });
    wc.on('leave-html-full-screen', () => { t.cheia = false; layout(); });
    wc.on('render-process-gone', (_e, d) => { if (d.reason === 'clean-exit' || !tabs.includes(t)) return; t.cheia = false; t.falha = { url: urlDe(t, wc), titulo: 'Esta página parou de funcionar', texto: 'Recarregue para abrir de novo. O que você escreveu nela pode ter se perdido.', botao: 'Recarregar' }; layout(); if (t.id === current && win?.isFocused()) win.webContents.focus(); sendState(); });
    // Página nova: a camada some com ela. Se o Copiloto já conhece esta tela, explica de novo sozinho.
    wc.on('did-finish-load', () => afterLoad(t));
    wc.on('did-navigate-in-page', () => afterLoad(t));
    // Servidor do projeto parado (localhost recusou): em vez da página branca, um aviso que tenta de novo sozinho (0.29).
    wc.on('did-fail-load', (_e, code, _desc, url, principal) => {
      if (!principal || code === -3) return; t.pedido = null;
      // O site não abriu: em vez da página em branco, o motivo e o que fazer.
      if (!LOCAL.test(String(url))) { t.inicio = false; t.falha = { url: semUsuario(url), ...R.porQueNaoAbriu(code, String(url)) }; layout(); chegou(t); sendState(); return; }
      let porta = 80; try { porta = Number(new URL(url).port) || 80; } catch { /* */ }
      t.espera = url;
      wc.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(paginaParado(porta))).catch(() => {});
      clearInterval(t.esperaT);
      t.esperaT = setInterval(async () => {
        if (wc.isDestroyed() || !/^data:/i.test(wc.getURL()) || t.espera !== url) { clearInterval(t.esperaT); return; }
        if (await require('./rodar.cjs').portaAberta(porta).catch(() => false)) { clearInterval(t.esperaT); t.espera = ''; wc.loadURL(url).catch(() => {}); }
      }, 2000);
    });
    wc.on('destroyed', () => clearInterval(t.esperaT));
    layout();
    if (!background) activate(t.id); else { view.setVisible(false); sendState(); }
    if (!dorme) carrega(t, quer);
    return t;
  }
  function closeTab(id) {
    const i = tabs.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [t] = tabs.splice(i, 1);
    t.soltaCaixa?.(); win?.contentView.removeChildView(t.view);
    t.view.webContents.close();
    if (!tabs.length) { win?.close(); return; }
    if (current === id) activate(tabs[Math.min(i, tabs.length - 1)].id); else sendState();
  }

  const zoomBy = (d) => { if (!temPagina(tabOf())) { semPagina(); return; } const wc = active(); wc.setZoomFactor(d === 0 ? 1 : Math.min(3, Math.max(0.3, Math.round((wc.getZoomFactor() + d) * 10) / 10))); sendState(); };
  /** Atalhos do Chrome, que funcionam com o foco na página ou na barra. */
  function shortcut(k) {
    const mod = k.control || k.meta;
    const key = String(k.key || '').toLowerCase();
    const t = tabOf(), wc = t?.view.webContents;
    if (mod && key === 't') { newTab(); return true; }
    if (k.alt && key === 'home') { irParaInicio(); return true; }
    if (mod && key === 'w') { closeTab(current); return true; }
    if (mod && key === 'l') { win.webContents.focus(); win.webContents.send('nav:focus-url'); return true; }
    if (mod && key === 'f') { if (!temPagina(t)) return semPagina(); win.webContents.focus(); win.webContents.send('nav:find'); return true; }
    if (mod && key === 'tab') { const i = tabs.findIndex((x) => x.id === current); activate(tabs[(i + (k.shift ? tabs.length - 1 : 1)) % tabs.length].id); return true; }
    if (mod && /^[1-9]$/.test(key)) { const x = key === '9' ? tabs[tabs.length - 1] : tabs[Number(key) - 1]; if (x) activate(x.id); return true; }
    if ((mod && key === 'r') || key === 'f5') { recarrega(t, k.shift); return true; }
    if (key === 'f12' || (mod && k.shift && key === 'i')) { if (t?.inicio) return semPagina(); wc?.toggleDevTools(); return true; }
    if (k.alt && key === 'arrowleft') { wc?.navigationHistory.goBack(); return true; }
    if (k.alt && key === 'arrowright') { wc?.navigationHistory.goForward(); return true; }
    if (mod && (key === '=' || key === '+')) { zoomBy(0.1); return true; }
    if (mod && key === '-') { zoomBy(-0.1); return true; }
    if (mod && key === '0') { zoomBy(0); return true; }
    if (mod && key === 'd') { toggleStar(); return true; }
    if (mod && key === 'e') { win.webContents.send('cop:toggle'); return true; }
    if (key === 'escape' && wc?.isLoading()) { wc.stop(); return false; }
    return false;
  }
  /** A aba de agora volta à página inicial. "Voltar" devolve o site. Se ela já está lá, esperando um site, a espera acaba. */
  const irParaInicio = () => { const t = tabOf(), wc = t?.view.webContents; if (!wc) return; if (!t.inicio) wc.loadURL(R.INICIO).catch(() => {}); else if (t.pedido) wc.stop(); };
  function toggleStar() {
    const wc = active(), url = temPagina(tabOf()) ? semUsuario(wc.getURL()) : '';
    if (!R.ehSite(url)) { semPagina(); return; }
    const i = store.favoritos.findIndex((f) => R.mesma(f.url) === R.mesma(url));
    if (i >= 0) store.favoritos.splice(i, 1); else store.favoritos.push({ url, title: wc.getTitle() || url });
    grava();
    sendState();
  }
  function contextMenu(t, p) {
    const wc = t.view.webContents;
    const items = [];
    if (p.linkURL && /^https?:/i.test(p.linkURL)) {
      items.push({ label: 'Abrir link em nova aba', click: () => newTab(p.linkURL, { background: true, after: t.id }) });
      items.push({ label: 'Copiar endereço do link', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    }
    if (p.selectionText) items.push({ label: 'Copiar', role: 'copy' }, { label: `Pesquisar "${p.selectionText.slice(0, 24)}" no Google`, click: () => newTab(BUSCA + encodeURIComponent(p.selectionText), { after: t.id }) });
    if (p.isEditable) items.push({ label: 'Recortar', role: 'cut' }, { label: 'Copiar', role: 'copy' }, { label: 'Colar', role: 'paste' }, { label: 'Selecionar tudo', role: 'selectAll' });
    if (items.length) items.push({ type: 'separator' });
    items.push(
      { label: 'Voltar', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Avançar', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Recarregar', click: () => recarrega(t) },
      { type: 'separator' },
      { label: 'Copiloto: explicar esta tela', click: () => { cop.aberto = true; win.webContents.send('cop:open'); copExplain(t); } },
      { label: 'Capturar para o canvas', click: () => capture('visible') },
      { label: 'Enviar como tela ao vivo', click: () => sendLive([t]) },
      { type: 'separator' },
      { label: 'Inspecionar', click: () => wc.inspectElement(p.x, p.y) },
    );
    Menu.buildFromTemplate(items).popup({ window: win });
  }

  /* ---------- Levar para o quadro ---------- */
  const doTrama = (e) => { const m = getMain(); return !!m && !m.isDestroyed() && e.sender === m.webContents; };
  let vez = 0; const recibos = new Map();
  /**
   * Entrega ao quadro e espera ele dizer se entrou. Quem só lê o espaço, e quem não tem um espaço aberto, fica sabendo aqui, na janela em que
   * clicou. O trama que não responde em 3 s está ocupado: o pedido fica na fila dele e conta como entregue.
   */
  const entrega = (canal, dado) => new Promise((ok) => {
    const main = getMain(); if (!main || main.isDestroyed()) { diz('Abra a janela do trama primeiro'); ok(false); return; }
    const n = ++vez, fim = (nao) => { clearTimeout(espera); recibos.delete(n); if (nao) diz(nao); ok(!nao); }, espera = setTimeout(fim, 3000, '');
    recibos.set(n, fim); main.webContents.send(canal, dado, n);
  });
  ipcMain.on('browser:recibo', (e, n, nao) => { if (doTrama(e)) recibos.get(n)?.(String(nao ?? '').slice(0, 160)); });
  const mostraTrama = () => { const main = getMain(); if (main && !main.isDestroyed()) { main.show(); main.focus(); } };

  /** Devolve `true` quando a imagem entrou no quadro. */
  async function capture(mode) {
    const t = tabOf();
    if (!temPagina(t)) { semPagina(); return false; }
    const wc = t.view.webContents, nome = R.nomeDe(wc.getTitle(), wc.getURL(), 200) || wc.getURL();
    let img;
    if (mode === 'full') {
      // Página inteira: mede a altura e aumenta a área visível por um instante.
      const h = await wc.executeJavaScript('Math.min(document.documentElement.scrollHeight, 12000)').catch(() => 0);
      const b = t.view.getBounds();
      if (h > b.height) {
        t.view.setBounds({ ...b, height: h });
        await new Promise((r) => setTimeout(r, 350));
        img = await wc.capturePage({ x: 0, y: 0, width: b.width, height: h });
        layout();
      }
    }
    if (!img) img = await wc.capturePage();
    return entrega('browser:captured', { ...savePng(img, nome), title: nome, url: semSegredos(wc.getURL()) });
  }
  /** Manda abas para o canvas como uma tela ao vivo (cada aba vira uma mini aba, com miniatura). Devolve quantas entraram: 0 se não havia nenhum site, `null` se o quadro não aceitou. */
  async function sendLive(list) {
    const out = [];
    for (const t of list) {
      const wc = t.view.webContents, tem = temPagina(t), url = tem ? semUsuario(wc.getURL()) : urlDe(t, wc);
      if (!R.ehSite(url)) continue;
      const title = R.nomeDe(tabInfo(t).title, url, 200);
      let shot = {};
      // a aba que dorme, a que ainda vem e a que não abriu vão sem miniatura
      if (tem) try {
        if (t.id !== current) { t.view.setVisible(true); await new Promise((r) => setTimeout(r, 120)); }
        shot = savePng((await wc.capturePage()).resize({ width: 1280, quality: 'good' }), title);
      } catch { /* sem miniatura */ } finally { if (t.id !== current) t.view.setVisible(false); }
      // O que o Copiloto já explicou nesta aba vai junto, como explicações da tela ao vivo.
      const notes = (t.cop?.itens || []).map((i) => ({ title: i.titulo, text: i.texto, target: i.alvo }));
      out.push({ url, title, ...shot, ...(notes.length ? { notes } : {}) });
    }
    if (!out.length) return 0;
    if (!await entrega('browser:live', out)) return null;
    mostraTrama();
    return out.length;
  }

  /* ---------- Copiloto no navegador (fusão com o bot de explicar telas) ---------- */
  const WORLD = 1999;
  /** O mundo das pontes do trama: é o único que consegue mandar o clique para cá. */
  const PONTE = 999;
  // `false` no fim: ler a página não pode valer como um toque da pessoa, que abriria janela e ligaria som por ela.
  const iso = (wc, opts, mundo = WORLD) => wc.executeJavaScriptInIsolatedWorld(mundo, [{ code: readerScript(opts) }], false);
  const num = (v) => (Number.isFinite(v) ? Math.max(-1e5, Math.min(1e5, v)) : 0);
  /** O recado do clique, conferido campo por campo. Endereço e título saem da aba, nunca do recado. */
  const cliqueLimpo = (x) => { const rotulo = typeof x?.rotulo === 'string' ? x.rotulo.replace(/\s+/g, ' ').trim().slice(0, 80) : ''; return rotulo ? { rotulo, tipo: ['link', 'campo', 'aba', 'botao'].includes(x.tipo) ? x.tipo : 'botao', x: num(x.x), y: num(x.y), w: num(x.w), h: num(x.h), largura: num(x.largura), altura: num(x.altura) } : null; };
  /** Mesma tela = mesmo endereço sem consulta e sem números de registro (ids) no caminho. */
  const screenKey = (u) => {
    try {
      const x = new URL(u);
      const clean = (p) => p.replace(/\/\d+(?=\/|$)/g, '/:id').replace(/\/[0-9a-f-]{16,}(?=\/|$)/gi, '/:id').replace(/\/$/, '');
      return (x.origin + clean(x.pathname) + clean(x.hash.split('?')[0])).toLowerCase();
    } catch { return u; }
  };
  let cop = { aberto: false, clique: true, gravando: false, passos: [], ocupado: false, erro: '' };
  const sendCop = () => {
    if (!win || win.isDestroyed()) return;
    const t = tabOf();
    win.webContents.send('cop:state', {
      ...cop, passos: cop.passos.map(({ titulo, texto, url, tela }) => ({ titulo, texto, url, tela })),
      itens: t?.cop.itens || [], sel: t?.cop.sel ?? -1, tela: t?.cop.tela || '', resumo: t?.cop.resumo || '', conhecida: !!(t && store.telas[screenKey(t.view.webContents.getURL())]),
      telas: Object.keys(store.telas).length,
    });
  };
  const paint = async (t) => {
    const wc = t.view.webContents; if (!cop.aberto && !t.pintou) return; t.pintou = cop.aberto;
    try {
      if (cop.aberto && t.cop.itens.length) await iso(wc, { camada: 'mostrar', itens: t.cop.itens, sel: t.cop.sel });
      else await iso(wc, { camada: 'limpar' });
      await iso(wc, { camada: 'clique', ligado: cop.aberto && (cop.clique || cop.gravando) }, PONTE);
    } catch { /* página trocando */ }
  };
  function afterLoad(t) {
    const key = screenKey(t.view.webContents.getURL());
    if (key !== t.cop.chave) {
      const k = store.telas[key];
      t.cop = k ? { itens: k.itens, sel: -1, tela: k.tela, resumo: k.resumo, chave: key } : { itens: [], sel: -1, tela: '', resumo: '', chave: key };
    }
    paint(t);
    if (t.id === current) sendCop();
  }
  const generic = (it) => ({
    botao: 'Botão: executa uma ação nesta tela.', link: 'Link: leva para outra página ou seção.', aba: 'Aba: troca o conteúdo mostrado.',
    filtro: 'Filtro: restringe o que aparece na lista.', campo: 'Campo para preencher ou escolher.', opcao: 'Opção que liga ou desliga algo.',
    indicador: 'Indicador com um número ou situação importante.', secao: 'Bloco da tela com informações relacionadas.',
  }[it.tipo] || 'Elemento da tela.') + (it.valor ? ` Valor atual: ${it.valor}.` : '');
  async function copExplain(t, { pergunta, semIa } = {}) {
    if (!temPagina(t)) { cop.erro = 'Abra uma página primeiro.'; sendCop(); return; }
    const wc = t.view.webContents;
    cop.ocupado = true; cop.erro = ''; sendCop();
    try {
      const page = await iso(wc, { limite: 120, texto: 3000 });
      // Documento, telefone, cartão e código não vão para a IA. O nome do botão volta ao que está na tela, para o Copiloto achar ele.
      const naTela = new Map(), tapa = (x) => { const novo = tapar(x); if (novo !== x) naTela.set(novo, x); return novo; };
      const limpa = { ...page, url: semSegredos(page.url), titulo: tapar(page.titulo), texto: tapar(page.texto), itens: (page.itens || []).map((i) => ({ ...i, rotulo: tapa(i.rotulo), ...(i.valor ? { valor: tapar(i.valor) } : {}) })) };
      let r;
      if (semIa) {
        const itens = (page.itens || []).filter((i) => i.tipo !== 'secao' || i.rotulo.length < 40).slice(0, 24);
        r = { tela: page.titulo, resumo: `Mapa de ${itens.length} elementos desta tela. Use "Explicar com IA" para explicações completas.`, itens: itens.map((i) => ({ alvo: i.rotulo, titulo: i.rotulo, texto: generic(i) })) };
      } else {
        if (!explain) throw new Error('IA indisponível.');
        r = await explain(limpa, pergunta); r = { ...r, itens: r.itens.map((i) => ({ ...i, alvo: naTela.get(i.alvo) ?? i.alvo })) };
      }
      const key = screenKey(wc.getURL());
      t.cop = { itens: r.itens, sel: r.itens.length ? 0 : -1, tela: r.tela, resumo: r.resumo, chave: key };
      if (!pergunta) { store.telas[key] = { tela: r.tela, resumo: r.resumo, itens: r.itens, url: semSegredos(wc.getURL()), at: Date.now() }; persist(); }
      await paint(t);
    } catch (err) {
      cop.erro = String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
    } finally { cop.ocupado = false; sendCop(); }
  }
  async function onPageClick(t, c) {
    if (t.id !== current) return; const url = semSegredos(t.view.webContents.getURL()), titulo = t.view.webContents.getTitle();
    const nome = String(c.rotulo || '').toLowerCase();
    const i = t.cop.itens.findIndex((x) => x.alvo.toLowerCase() === nome || nome.startsWith(x.alvo.toLowerCase()));
    if (cop.clique && i >= 0) { t.cop.sel = i; paint(t); }
    if (cop.gravando) {
      const wc = t.view.webContents;
      let file = '';
      try { file = savePng((await wc.capturePage()).resize({ width: 1280, quality: 'good' }), wc.getTitle()).file; } catch { /* */ }
      const exp = i >= 0 ? t.cop.itens[i] : null;
      cop.passos.push({
        titulo: exp?.titulo || c.rotulo, texto: exp?.texto || `Clique em "${c.rotulo}".`, alvo: c.rotulo,
        url, tela: titulo, file,
        x: +((c.x + c.w / 2) / Math.max(1, c.largura)).toFixed(4), y: +((c.y + c.h / 2) / Math.max(1, c.altura)).toFixed(4),
      });
    }
    win?.webContents.send('cop:clicked', { rotulo: c.rotulo, tipo: c.tipo, explicacao: i >= 0 ? t.cop.itens[i] : null, indice: i });
    sendCop();
  }
  /** Passos gravados → tela ao vivo no canvas: uma mini aba por tela visitada, um ponto por clique. Devolve como `sendLive`. */
  async function sendSteps() {
    const groups = [];
    for (const p of cop.passos) {
      const k = screenKey(p.url);
      let g = groups[groups.length - 1];
      if (!g || g.k !== k) { g = { k, url: p.url, title: p.tela, file: p.file, notes: [] }; groups.push(g); }
      g.notes.push({ title: p.titulo, text: p.texto, target: p.alvo, x: p.x, y: p.y });
    }
    if (!groups.length) return 0;
    if (!await entrega('browser:live', groups.map(({ url, title, file, notes }) => ({ url, title, file, notes })))) return null;
    mostraTrama();
    return groups.length;
  }

  /* ---------- Sessão: parece um Chrome comum (logins do Google) e carrega complementos ---------- */
  let sesReady = false;
  function ensureSession() {
    if (sesReady) return;
    sesReady = true;
    const ses = session.fromPartition(PARTITION);
    require('./identity.cjs').apply(ses);
    require('./identity.cjs').apply(session.fromPartition(COM_PARTITION));
    for (const dir of store.complementos) loadExt(dir).catch(() => {});
  }
  const exts = () => session.fromPartition(PARTITION).extensions || session.fromPartition(PARTITION);
  const loadExt = (dir) => exts().loadExtension(dir, { allowFileAccess: false });
  async function addExtension() {
    const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta do complemento (descompactado, com manifest.json)', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return;
    const dir = r.filePaths[0];
    try {
      const ext = await loadExt(dir);
      if (!store.complementos.includes(dir)) store.complementos.push(dir);
      persist();
      perguntar({ aviso: true, icone: 'globe', titulo: `Complemento “${ext.name}” ativado.`, detalhe: 'Ele vale para todas as abas do navegador do trama.' }, win);
    } catch (err) {
      perguntar({ aviso: true, perigo: true, titulo: 'Não deu para ativar este complemento.', detalhe: String(err?.message || err) }, win);
    }
  }
  function removeExtension(dir) {
    const e = exts().getAllExtensions().find((x) => x.path === dir);
    if (e) exts().removeExtension(e.id);
    store.complementos = store.complementos.filter((d) => d !== dir);
    persist();
  }

  /** `R.INICIO` pede uma aba nova na página inicial; se já há uma, e ela não está esperando um site, é ela que aparece. */
  const abre = (url) => { if (url !== R.INICIO) { if (url) newTab(url); return; } const ja = tabs.find((t) => t.inicio && !t.pedido); if (ja) activate(ja.id); else newTab(); };
  const mostra = () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); };
  function open(url) {
    ensureSession();
    if (win && !win.isDestroyed()) {
      abre(url);
      mostra();
      if (url) daTeclado(); // só depois de a janela aparecer: antes disso ela ainda não recebe o que a pessoa digita
      return;
    }
    leAntigas();
    const main = getMain();
    const dark = main ? ['#0A0A0A', '#000000'].includes(String(main.getBackgroundColor?.()).toUpperCase()) : false;
    win = new BrowserWindow({
      width: 1280,
      height: 860,
      minWidth: 640,
      minHeight: 420,
      title: 'Navegador',
      backgroundColor: dark ? '#000000' : '#E7E7E9',
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 14, y: 13 } } : { titleBarOverlay: { ...overlay(dark), height: TABS } }),
      webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'browser-preload.cjs') },
    });
    win.loadFile(path.join(__dirname, 'browser.html'), { query: { theme: dark ? 'dark' : 'light', os: process.platform } });
    win.on('resize', layout);
    win.webContents.on('did-finish-load', () => { mandaIcones(); sendState(); daTeclado(); });
    win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && shortcut(input)) e.preventDefault(); });
    // Fechou a janela, ou o trama inteiro: as abas ficam guardadas para a próxima vez, junto com as que a pessoa ainda não disse se quer de volta.
    win.on('close', () => { if (tabs.length) poeEmDia(); antigas = proximas; grava(); });
    win.on('closed', () => {
      for (const t of tabs) { try { t.view.webContents.close(); } catch { /* */ } }
      tabs = []; espacos = []; current = null; win = null; right = 0; cop.aberto = false; mandaAbas();
    });
    top = BAR;
    abre(url || R.INICIO);
  }

  /** O tema mudou no trama: a janela do navegador acompanha. */
  function tema(dark) {
    if (!viva()) return;
    win.webContents.send('nav:tema', dark ? 'dark' : 'light'); win.setBackgroundColor(dark ? '#000000' : '#E7E7E9');
    if (process.platform !== 'darwin') try { win.setTitleBarOverlay({ ...overlay(dark), height: TABS }); } catch { /* janela sem overlay */ }
  }

  // Só a janela do trama fala por aqui, e só pede site: um arquivo deste computador entra pela mão da pessoa (a barra, ou "abrir com").
  ipcMain.handle('browser:open', (e, url) => {
    if (!doTrama(e)) throw new Error('Sem permissão.'); if (!url) return open();
    const u = normalize(url); if (!R.ehSite(u) && !R.ehInicio(u)) throw new Error('Só dá para abrir endereço de site.'); return open(u);
  });
  // O botão Navegador do trama: vê as abas, vai até uma delas e traz para o quadro. Só a janela principal fala por aqui (`doTrama`).
  ipcMain.handle('browser:abas', (e) => (doTrama(e) ? resumo() : []));
  ipcMain.handle('browser:ir', (e, id) => { if (!doTrama(e) || !viva() || !tabs.some((t) => t.id === Number(id))) return false; activate(Number(id)); mostra(); daTeclado(); return true; });
  ipcMain.handle('browser:quadro', async (e, ids) => (doTrama(e) && viva() ? await sendLive(Array.isArray(ids) ? tabs.filter((t) => ids.includes(t.id)) : tabs) ?? 0 : 0));
  ipcMain.on('browser:sites', (e, lista) => { if (doTrama(e)) { espacos = R.limpaEspacos(lista); sendState(); } });
  // "Abrir no Chrome": entrega o link ao navegador padrão do computador (só https).
  ipcMain.handle('browser:external', (e, url) => {
    if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    const u = String(url || '');
    if (!/^https:\/\//i.test(u)) throw new Error('Só links https.');
    return shell.openExternal(u);
  });

  /** Leva a página para o navegador do computador. Da recusa do Google não se leva o endereço dela: vai o site de antes, ou a entrada de verdade. */
  const paraFora = (wc, u = wc?.getURL() ?? '') => {
    const p = arquivoLocal.ehArquivo(u) ? arquivoLocal.caminho(u) : ''; if (/\.(?:html?|xhtml|svg|pdf)$/i.test(p)) { void shell.openPath(p); return; }
    const qual = recusouEntrada(u) ? siteAntes(wc)?.url ?? ENTRADA_GOOGLE : u; if (/^https?:/.test(qual)) void shell.openExternal(qual);
  };
  /** O arquivo pediu a internet, e a pessoa quer dar. Ele abre de novo numa aba nova, no lugar desta: nada do que esta leu passa para lá. */
  const liberaArquivo = async (t) => {
    const wc = t.view.webContents, u = arquivoLocal.limpo(wc.getURL()); if (!u || t.perguntando) return; t.perguntando = true;
    try {
      const sim = await permissoes.naVez(wc, () => arquivoLocal.limpo(wc.getURL()) === u, {
        titulo: `Permitir internet em “${limpa(arquivoLocal.caminho(u)).nome}”?`, detalhe: 'Com internet, ele pode mandar para fora o que está escrito nele e o que você digitar nele.',
        nota: 'Vale só para este arquivo, até você fechar a aba. As imagens e os outros arquivos da pasta ficam de fora.', sim: 'Permitir', nao: 'Agora não', licenca: true, icone: 'globe',
      });
      if (sim === true && tabs.includes(t)) { newTab(u, { after: t.id, internet: true }); closeTab(t.id); }
    } finally { t.perguntando = false; }
  };
  /** Sai da entrada do Google e volta para a página do site, na mesma história de navegação. */
  const voltarAoSite = (wc) => { const s = wc && siteAntes(wc); if (s && !s.aqui) wc.navigationHistory.goToIndex(s.i); };

  // Barra do navegador (só a janela do navegador fala por estes canais)
  const fromBar = (e) => !!win && e.sender === win.webContents;
  /** Site e arquivo não dividem sessão: quem está num e pede o outro ganha uma aba, e a vazia não fica sobrando. */
  const vaiPara = (url) => {
    const t = tabOf(), u = normalize(url); if (!t) return;
    if ((t.arquivo ? arquivoLocal.ehArquivo(u) && t.arquivo.abre(u) : !arquivoLocal.ehArquivo(u)) || (t.arquivo && R.ehInicio(u))) { vai(t, u); return; }
    newTab(u, { after: t.id }); if (soInicio(t)) closeTab(t.id);
  };
  ipcMain.on('nav:go', (e, url) => { if (fromBar(e)) vaiPara(url); });
  /* ---------- o cadeado: o que este site pode usar, e o menu com tudo o que a pessoa já respondeu ---------- */
  ipcMain.handle('nav:perm', (e) => { const t = tabs.find((x) => x.id === current), wc = t?.view.webContents; return !fromBar(e) || !t ? null : { arquivo: !!t.arquivo, internet: !!t.arquivo?.internet, cobre: coberta(t), partes: partes(urlDe(t, wc)), uso: permissoes.uso(wc), dele: t.arquivo ? null : permissoes.doSite(wc) }; });
  ipcMain.handle('nav:perm-todas', (e) => (fromBar(e) ? permissoes.todas() : []));
  ipcMain.handle('nav:perm-muda', (e, sessao, chave, tipo, valor) => fromBar(e) && permissoes.muda(String(sessao), String(chave), String(tipo), typeof valor === 'boolean' ? valor : null));
  ipcMain.handle('nav:perm-esquece', (e, sessao, chave) => { if (fromBar(e)) permissoes.esquece(String(sessao), String(chave)); });
  ipcMain.on('nav:perm-sistema', (e, tipo) => { if (fromBar(e)) void permissoes.abrirSistema(tipo === 'video' ? 'video' : 'audio').catch(() => {}); });
  permissoes.aoMudar((wc) => { if (viva() && tabs.some((t) => t.view.webContents === wc)) { sendState(); win.webContents.send('nav:perm-mudou'); } });
  ipcMain.on('nav:inicio', (e) => { if (fromBar(e)) irParaInicio(); });
  // O site chegou e a pessoa não está digitando na barra: o teclado é dele. Janela que não está na frente não se mete.
  ipcMain.on('nav:foca-site', (e) => { if (fromBar(e) && win.isFocused() && !coberta(tabOf())) daTeclado(); });
  // A internet voltou: toda página que esperava por ela abre sozinha, e não só a que está à vista.
  ipcMain.on('nav:online', (e) => { if (fromBar(e)) for (const t of tabs) if (t.falha?.volta) recarrega(t); });
  ipcMain.on('nav:fundo', (e, url) => { if (fromBar(e) && R.ehSite(url)) newTab(url, { background: true, after: current }); });
  /** Guarda um favorito escrito à mão. Palavra solta não é endereço: viraria uma busca guardada. */
  ipcMain.handle('nav:favorita', (e, url, title) => {
    const u = normalize(url); if (!fromBar(e)) return ''; if (!R.ehSite(u) || u.startsWith(BUSCA)) return 'endereco'; if (store.favoritos.some((f) => R.mesma(f.url) === R.mesma(u))) return 'ja';
    store.favoritos.push({ url: u, title: String(title || '').trim().slice(0, 80) || store.historico.find((h) => R.mesma(h.url) === R.mesma(u))?.title || R.siteDe(u) }); grava(); sendState(); return 'ok';
  });
  ipcMain.on('nav:esquece', (e, url) => { if (fromBar(e)) tira(() => { store.historico = url ? store.historico.filter((h) => R.mesma(h.url) !== R.mesma(url)) : []; }); });
  ipcMain.on('nav:desfaz', (e) => { if (!fromBar(e) || !antes) return; const { icones, ...listas } = antes; antes = null; Object.assign(store, listas, { icones: { ...icones, ...store.icones } }); grava(); mandaIcones(); sendState(); });
  /** Aba que só mostrou a página inicial: some sem fazer falta. A que já teve um site, ou espera um, fica. */
  const soInicio = (t) => !!t?.inicio && !t.pedido && t.view.webContents.navigationHistory.getAllEntries().every((x) => R.ehInicio(x.url));
  // As abas da última vez voltam na faixa, e cada site só carrega quando a pessoa chega nele: trinta sites de uma vez travariam o computador.
  ipcMain.on('nav:reabre', (e, sim) => {
    if (!fromBar(e)) return; const lista = sim ? R.fechadas(antigas, tabs.map(tabInfo)) : [], vazia = tabOf(); antigas = [];
    const novas = lista.map((u) => newTab(u.url, { background: true, dorme: u })); if (novas.length) { activate(novas[0].id); if (soInicio(vazia)) closeTab(vazia.id); } else sendState();
    poeEmDia(); grava();
  });
  ipcMain.on('nav:fav-menu', (e, url, x, y) => {
    const f = fromBar(e) && store.favoritos.find((k) => k.url === url); if (!f) return;
    Menu.buildFromTemplate([
      { label: 'Abrir em nova aba', click: () => newTab(f.url, { after: current }) },
      { label: 'Copiar o endereço', click: () => clipboard.writeText(f.url) },
      { type: 'separator' },
      { label: 'Tirar dos favoritos', click: () => { tira(() => { store.favoritos = store.favoritos.filter((k) => k.url !== url); }); win?.webContents.send('nav:tirou', `“${f.title || R.siteDe(f.url)}” saiu dos favoritos.`); } },
    ]).popup({ window: win, x: Math.round(Number(x) || 0), y: Math.round(Number(y) || 0) });
  });
  ipcMain.on('nav:back', (e) => { if (fromBar(e)) active()?.navigationHistory.goBack(); });
  ipcMain.on('nav:forward', (e) => { if (fromBar(e)) active()?.navigationHistory.goForward(); });
  ipcMain.on('nav:reload', (e) => { if (fromBar(e)) { const wc = active(); if (wc?.isLoading()) wc.stop(); else recarrega(tabOf()); } });
  ipcMain.on('nav:external', (e) => {
    if (fromBar(e)) paraFora(active());
  });
  ipcMain.on('nav:site', (e) => { if (fromBar(e)) voltarAoSite(active()); });
  ipcMain.on('nav:aviso', (e, abre) => {
    const t = fromBar(e) && tabs.find((x) => x.id === current); if (!t) return;
    if (abre && t.aviso?.tipo === 'arquivo') { void liberaArquivo(t).catch(() => {}); return; }
    t.aviso = null; sendState(); if (abre) void janelinhas.abrirGuardada(t.view.webContents).catch(() => {});
  });
  ipcMain.on('nav:new', (e, url) => { if (fromBar(e)) newTab(url ? normalize(url) : ''); });
  ipcMain.on('nav:close', (e, id) => { if (fromBar(e)) closeTab(Number(id)); });
  ipcMain.on('nav:activate', (e, id) => { if (fromBar(e)) activate(Number(id)); });
  // Da página inicial para uma aba que já existe: a vazia não fica sobrando na faixa.
  ipcMain.on('nav:troca', (e, id) => { if (!fromBar(e)) return; const vazia = tabOf(); activate(Number(id)); if (soInicio(vazia) && current !== vazia.id) closeTab(vazia.id); });
  ipcMain.on('nav:move', (e, id, to) => {
    if (!fromBar(e)) return;
    const i = tabs.findIndex((x) => x.id === Number(id));
    if (i < 0) return;
    const [t] = tabs.splice(i, 1);
    tabs.splice(Math.max(0, Math.min(tabs.length, Number(to))), 0, t);
    sendState();
  });
  ipcMain.on('nav:find', (e, text, opts) => {
    if (!fromBar(e)) return;
    const wc = active();
    if (!wc) return;
    if (!text) { wc.stopFindInPage('clearSelection'); win.webContents.send('nav:found', { n: 0, total: 0 }); return; }
    wc.findInPage(String(text), { forward: !opts?.back, findNext: !!opts?.next });
  });
  ipcMain.on('nav:find-stop', (e) => { if (fromBar(e)) active()?.stopFindInPage('keepSelection'); });
  ipcMain.on('nav:zoom', (e, d) => { if (fromBar(e)) zoomBy(Number(d) || 0); });
  ipcMain.on('nav:star', (e) => { if (fromBar(e)) toggleStar(); });
  ipcMain.on('nav:devtools', (e) => { if (fromBar(e)) active()?.toggleDevTools(); });
  ipcMain.on('nav:height', (e, h) => { if (fromBar(e)) { top = Math.max(40, Math.min(Math.max(200, win.getContentSize()[1] - 120), Number(h) || BAR)); layout(); } });
  ipcMain.on('nav:right', (e, w) => { if (fromBar(e)) { right = Math.max(0, Math.min(640, Number(w) || 0)); layout(); } });
  ipcMain.on('nav:tab-menu', (e, id) => {
    if (!fromBar(e)) return;
    const t = tabs.find((x) => x.id === Number(id));
    if (!t) return;
    const site = R.ehSite(urlDe(t, t.view.webContents));
    Menu.buildFromTemplate([
      { label: 'Nova aba à direita', click: () => newTab('', { after: t.id }) },
      { label: 'Recarregar', enabled: !t.inicio || site, click: () => recarrega(t) },
      { label: 'Duplicar', click: () => { const u = urlDe(t, t.view.webContents); newTab(R.ehInicio(u) ? '' : u, { after: t.id }); } },
      { type: 'separator' },
      { label: 'Enviar esta aba como tela ao vivo', enabled: site, click: () => sendLive([t]) },
      { type: 'separator' },
      { label: 'Fechar aba', click: () => closeTab(t.id) },
      { label: 'Fechar outras abas', enabled: tabs.length > 1, click: () => tabs.filter((x) => x.id !== t.id).forEach((x) => closeTab(x.id)) },
    ]).popup({ window: win });
  });
  ipcMain.on('nav:menu', (e, x, y) => {
    const t = fromBar(e) && tabOf(); if (!t) return;
    // sem página à vista, o que só vale para uma página fica apagado
    const wc = t.view.webContents, tem = temPagina(t), url = urlDe(t, wc);
    Menu.buildFromTemplate([
      { label: 'Nova aba', accelerator: 'CmdOrCtrl+T', click: () => newTab() },
      { label: 'Página inicial', accelerator: 'Alt+Home', enabled: !t.inicio || !!t.pedido, click: () => irParaInicio() },
      { label: 'Enviar todas as abas como tela ao vivo', enabled: tabs.some((x) => R.ehSite(tabInfo(x).url)), click: () => sendLive(tabs) },
      { label: 'Capturar a página inteira', enabled: tem, click: () => capture('full') },
      { type: 'separator' },
      { label: 'Diminuir zoom', accelerator: 'CmdOrCtrl+-', enabled: tem, click: () => zoomBy(-0.1) },
      { label: `Zoom: ${tem ? Math.round(wc.getZoomFactor() * 100) : 100}% (restaurar)`, accelerator: 'CmdOrCtrl+0', enabled: tem, click: () => zoomBy(0) },
      { label: 'Aumentar zoom', accelerator: 'CmdOrCtrl+=', enabled: tem, click: () => zoomBy(0.1) },
      { type: 'separator' },
      { label: 'Localizar na página…', accelerator: 'CmdOrCtrl+F', enabled: tem, click: () => win.webContents.send('nav:find') },
      { label: 'Adicionar aos favoritos', accelerator: 'CmdOrCtrl+D', enabled: tem, click: () => toggleStar() },
      { label: 'Ferramentas do desenvolvedor', accelerator: 'F12', enabled: !t.inicio, click: () => wc.toggleDevTools() },
      { label: 'Abrir no navegador do computador', enabled: R.ehSite(url), click: () => paraFora(wc, url) },
      { type: 'separator' },
      { label: 'Complementos', submenu: [
        { label: 'Adicionar complemento (pasta descompactada)…', click: () => addExtension() },
        ...(store.complementos.length ? [{ type: 'separator' }] : []),
        ...store.complementos.map((d) => ({ label: `Remover ${path.basename(d)}`, click: () => removeExtension(d) })),
      ] },
      { label: 'Permissões dos sites', click: () => win?.webContents.send('nav:perm-abre') },
      { label: 'Limpar histórico de endereços', click: () => { tira(() => { store.historico = []; }); win?.webContents.send('nav:tirou', 'O histórico foi limpo.'); } },
      { label: `Esquecer explicações salvas (${Object.keys(store.telas).length} telas)`, enabled: Object.keys(store.telas).length > 0, click: () => { store.telas = {}; grava(); tabs.forEach((t) => { t.cop = { itens: [], sel: -1, tela: '', resumo: '', chave: '' }; paint(t); }); sendCop(); } },
    ]).popup({ window: win, x: Math.round(Number(x) || 0), y: Math.round(Number(y) || 0) });
  });
  ipcMain.handle('nav:suggest', (e, text) => {
    if (!fromBar(e)) return [];
    const q = String(text || '').toLowerCase().trim();
    if (!q) return store.favoritos.slice(0, 8).map((f) => ({ ...f, fav: true }));
    const hit = (x) => x.url.toLowerCase().includes(q) || (x.title || '').toLowerCase().includes(q);
    const fav = store.favoritos.filter(hit).map((f) => ({ ...f, fav: true }));
    const hist = store.historico.filter((h) => hit(h) && !fav.some((f) => f.url === h.url)).sort((a, b) => (b.n || 0) - (a.n || 0) || b.at - a.at);
    return [...fav, ...hist].slice(0, 8).map(({ url, title, fav: f }) => ({ url, title, fav: !!f }));
  });
  ipcMain.handle('nav:capture', (e, mode) => (fromBar(e) ? capture(mode) : false));
  ipcMain.on('cop:open', (e, on) => { if (!fromBar(e)) return; cop.aberto = !!on; tabs.forEach((t) => paint(t)); sendCop(); });
  ipcMain.handle('cop:explain', (e, opts) => { const t = tabOf(); if (fromBar(e) && t) return copExplain(t, opts || {}); return null; });
  ipcMain.on('cop:select', (e, i) => { const t = tabOf(); if (!fromBar(e) || !t) return; t.cop.sel = Math.max(-1, Math.min(t.cop.itens.length - 1, Number(i))); paint(t); sendCop(); });
  ipcMain.on('cop:clear', (e) => { const t = tabOf(); if (!fromBar(e) || !t) return; delete store.telas[t.cop.chave]; persist(); t.cop = { itens: [], sel: -1, tela: '', resumo: '', chave: t.cop.chave }; paint(t); sendCop(); });
  ipcMain.on('cop:click', (e, on) => { if (!fromBar(e)) return; cop.clique = !!on; tabs.forEach((t) => paint(t)); sendCop(); });
  ipcMain.on('cop:record', (e, on) => { if (!fromBar(e)) return; cop.gravando = !!on; tabs.forEach((t) => paint(t)); sendCop(); });
  ipcMain.on('cop:steps-clear', (e) => { if (!fromBar(e)) return; cop.passos = []; sendCop(); });
  ipcMain.on('cop:step-remove', (e, i) => { if (!fromBar(e)) return; cop.passos.splice(Number(i), 1); sendCop(); });
  ipcMain.handle('cop:send', (e) => (fromBar(e) ? sendSteps() : 0));
  ipcMain.handle('nav:live', async (e, all) => { const n = fromBar(e) ? await sendLive(all ? tabs : tabs.filter((x) => x.id === current)) : null; if (n === 0) semPagina(); return n; });

  /* ---------- A IA lê e fotografa sites numa janela que ninguém vê (electron/oculta.cjs) ---------- */
  // Sem os logins da pessoa, a não ser que ela libere um site: `{ comLogin: true, origem }`. Se a página for parar em outro, o erro começa por "Outro site:".
  const tamanho = (v, padrao, max) => Math.min(Math.max(Number(v) || padrao, 360), max);
  const escondida = (url, { comLogin, origem }, medidas, faz) => oculta.abrir(normalize(url), { comLogin: comLogin === true, origem: origem ? String(origem) : '' }, { ...medidas, sessao: PARTITION, prepara: ensureSession, veste: (s) => require('./identity.cjs').apply(s) }, faz);
  ipcMain.handle('browser:capture', async (e, pedido, largura, altura, opcoes) => {
    if (!doTrama(e)) throw new Error('Sem permissão.'); const p = pedido && typeof pedido === 'object' ? pedido : { ...opcoes, url: pedido, width: largura, height: altura };
    const foto = await escondida(p.url, p, { width: tamanho(p.width, 1280, 2560), height: tamanho(p.height, 860, 1600), calma: 1500 }, async (wc) => ({ img: await wc.capturePage(), title: wc.getTitle() }));
    return { ...savePng(foto.img, foto.title), title: foto.title, urlFinal: semSegredos(foto.urlFinal), semLogin: foto.semLogin };
  });
  // o leitor de PDF do Chromium é uma página sem texto: a IA diria que ela está vazia
  const naoEhPdf = async (wc) => { if (await wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code: 'document.contentType' }]) === 'application/pdf') throw new Error('Este endereço é um PDF. Por aqui não consigo ler.'); return true; };
  ipcMain.handle('browser:read', async (e, pedido, opcoes) => {
    if (!doTrama(e)) throw new Error('Sem permissão.'); const p = pedido && typeof pedido === 'object' ? pedido : { ...opcoes, url: pedido };
    // sem foto pedida, nenhuma é tirada nem fica no disco
    const { img, title, tela, urlFinal, semLogin } = await escondida(p.url, p, { width: tamanho(p.width, 1366, 2560), height: tamanho(p.height, 768, 1600), calma: 1800 }, async (wc) => ({ tela: await naoEhPdf(wc) && await iso(wc, { limite: 150, texto: Math.min(Number(p.texto) || 3000, 60000) }), img: p.foto === false ? null : await wc.capturePage(), title: wc.getTitle() }));
    return { ...tela, url: semSegredos(tela.url), ...(img ? savePng(img, title) : {}), urlFinal: semSegredos(urlFinal), semLogin };
  });

  /* ---------- Telas ao vivo: páginas embutidas no canvas (<webview>) ---------- */
  // Só as páginas embutidas na janela principal podem ser lidas, capturadas ou controladas.
  const guests = new Set();
  function guardWebviews(win) {
    win.webContents.on('will-attach-webview', (e, prefs, params) => {
      ensureSession();
      delete prefs.preload;
      prefs.nodeIntegration = false;
      prefs.nodeIntegrationInSubFrames = false; prefs.safeDialogs = true;
      prefs.contextIsolation = true;
      prefs.sandbox = true;
      prefs.webSecurity = true;
      // Sem isto a página de dentro não abre nada: nem a janelinha de "Entrar com…", nem link que pede outra aba. Quem decide é o trama, logo abaixo.
      prefs.disablePopups = false;
      // Só estas sessões: a do navegador, a isolada das conversas, a das páginas do projeto e a de cada sistema do Debug, que ele
      // mesmo preparou. Sem nome, é a do navegador. Nome que o trama não conhece não abre: cair na do navegador entregaria a ela os logins da pessoa.
      // Quem vale é `prefs.partition`: o Electron lê o pedido antes deste aviso, e mudar só `params.partition` não troca a sessão.
      const pedida = params.partition || PARTITION, daWeb = [PARTITION, COM_PARTITION, LOCAL_PARTITION].includes(pedida);
      if (!daWeb && !debug.daEntrada(pedida)) { e.preventDefault(); return; }
      const sessao = pedida; params.partition = sessao; prefs.partition = sessao; prefs.nodeIntegrationInSubFrames = daWeb; // as pontes do trama também nos quadros
      // Nas conversas, a ponte de avisos (só repassa os avisos que o próprio site mostraria).
      if (sessao === COM_PARTITION) prefs.preload = path.join(__dirname, 'com-preload.cjs');
      if (params.src && !/^(https?|about|data):/i.test(params.src)) e.preventDefault();
    });
    win.webContents.on('did-attach-webview', (_e, wc) => {
      guests.add(wc.id);
      wc.once('destroyed', () => guests.delete(wc.id));
      const { id } = wc, conta = (tipo, mais) => { if (!win.isDestroyed()) win.webContents.send('browser:pagina', { id, tipo, ...mais }); };
      const contar = { guardou: (url, tipo = 'janela') => conta(tipo, { host: hostDe(url) }), abriu: () => conta('abriu'), recusou: () => conta('recusa', { site: true, volta: false }), segurou: (repete) => conta('segura', { repete }) };
      const isCom = wc.session === session.fromPartition(COM_PARTITION), isLocal = wc.session === session.fromPartition(LOCAL_PARTITION);
      /**
       * Link que pede outra aba. Na conversa: o do mesmo serviço abre em outra janela, com a mesma conta, e o de fora no navegador do
       * trama, para ninguém sair da conversa. Na tela do projeto: o do projeto abre ali, e o de fora no navegador do trama. No resto,
       * quem mostra a página decide.
       */
      const link = (url) => {
        const parte = (u) => { try { const x = new URL(u); return isCom ? casa(u) : x.origin; } catch { return u; } }, mesmo = parte(url) === parte(wc.getURL());
        if (isCom && mesmo) return 'janela';
        if (isLocal && mesmo) void wc.loadURL(url).catch(() => {}); else if (isCom || isLocal) open(url); else conta('link', { url });
      };
      // Na entrada de um sistema do Debug, a janelinha segue a regra de lá: só endereço protegido, ou deste computador.
      if (debug.paginaDeEntrada(wc)) debug.janelaDeEntrada(wc, win, contar); else janelinhas.ligar(wc, { mae: () => win, link, fora: isCom ? link : open, ...contar });
      const olha = (u) => { const nao = recusouEntrada(u), antes = nao ? siteAntes(wc) : null; conta(nao ? 'recusa' : 'mudou', { site: !!antes, volta: !!antes }); return nao; }; let recusada = false;
      wc.on('did-navigate', (_e2, u) => { recusada = olha(u); });
      // o Google às vezes chega à recusa sem recarregar a página
      wc.on('did-navigate-in-page', (_e2, u, principal) => { if (principal && (recusada || recusouEntrada(u))) recusada = olha(u); });
      wc.once('destroyed', () => conta('mudou'));
      wc.on('will-navigate', (ev, url) => { if (!/^(https?|about|data):/i.test(url)) ev.preventDefault(); });
      caixas.ligar(wc, { janela: () => (win.isDestroyed() ? null : win) });
      wc.on('enter-html-full-screen', () => avisar(win, `${permissoes.nomeDaPagina(wc)} está em tela cheia. Aperte Esc para sair.`));
    });
  }
  const guest = (id, e) => {
    if (e && e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    if (!guests.has(Number(id))) throw new Error('Página não encontrada.');
    const wc = webContents.fromId(Number(id));
    if (!wc || wc.isDestroyed()) throw new Error('Página fechada.');
    return wc;
  };
  /** O que a pessoa escolheu na faixa que aparece sobre a página de dentro. */
  ipcMain.handle('browser:pagina', async (e, id, acao) => {
    const wc = guest(id, e);
    if (acao === 'fora') paraFora(wc); else if (acao === 'voltar') voltarAoSite(wc); else if (acao === 'abrir') return janelinhas.abrirGuardada(wc);
    return true;
  });
  const run = (wc, opts) => wc.executeJavaScript(readerScript(opts), false);
  ipcMain.handle('live:read', async (e, id, opts) => { const l = await run(guest(id, e), { limite: 120, ...(opts || {}) }); return l?.url ? { ...l, url: semSegredos(l.url) } : l; });
  ipcMain.handle('live:find', (e, id, alvos) => run(guest(id, e), { alvos: (alvos || []).map(String).slice(0, 60) }));
  ipcMain.handle('live:check', (e, id, alvos) => run(guest(id, e), { conferir: (alvos || []).map(String).slice(0, 80) }));
  // Treinamento: o clique da pessoa no lugar certo é repassado para a página (o trama fica no meio para conferir).
  ipcMain.handle('live:click', (e, id, x, y) => {
    const wc = guest(id, e);
    const px = Math.round(Number(x)), py = Math.round(Number(y));
    if (!Number.isFinite(px) || !Number.isFinite(py) || px < 0 || py < 0 || px > 20000 || py > 20000) throw new Error('Ponto inválido.');
    wc.focus();
    wc.sendInputEvent({ type: 'mouseMove', x: px, y: py });
    wc.sendInputEvent({ type: 'mouseDown', x: px, y: py, button: 'left', clickCount: 1 });
    wc.sendInputEvent({ type: 'mouseUp', x: px, y: py, button: 'left', clickCount: 1 });
    return true;
  });
  /* ---------- Mapa do sistema: lê a página inteira e fotografa de cima a baixo. Só leitura: nada é clicado. ---------- */
  const PERIGO = /(sair|logout|log[-_]?out|sign[-_]?out|deslogar|encerrar|excluir|apagar|deletar|delete|remover|remove|destroy|cancelar|desativar|revogar|revoke|download|baixar|exportar|export|imprimir|print|unsubscribe)/i;
  const mesmaOrigem = (a, b) => { try { return new URL(a).origin === new URL(b).origin; } catch { return false; } };
  // Foto da página inteira: rola, fotografa cada trecho e costura numa imagem só, sobre fundo branco.
  // O que é fixo na tela (menu lateral, topo, rodapé, botões flutuantes) aparece só no primeiro trecho, para não se repetir;
  // tudo é devolvido como estava no fim. Nada é clicado.
  const ESCONDE = `(() => { let n = 0; for (const el of document.querySelectorAll('body *')) { const st = getComputedStyle(el); if (st.position !== 'fixed' && st.position !== 'sticky') continue; const r = el.getBoundingClientRect(); if (r.height < 2 || (st.position === 'sticky' && r.height >= innerHeight * 0.6)) continue; el.setAttribute('data-trama-foto', el.style.visibility || ''); el.style.visibility = 'hidden'; n += 1; } return n; })()`;
  const MOSTRA = `(() => { for (const el of document.querySelectorAll('[data-trama-foto]')) { el.style.visibility = el.getAttribute('data-trama-foto'); el.removeAttribute('data-trama-foto'); } })()`;
  async function lerEFotografar(wc) {
    // sem a barra de rolagem na foto (e as posições são lidas já sem ela)
    const semBarra = await wc.insertCSS('::-webkit-scrollbar{display:none!important}').catch(() => null);
    await new Promise((r) => setTimeout(r, 120));
    const l = await run(wc, { mapa: true, limite: 260 });
    l.docHOriginal = l.docH;
    const vw = Math.max(1, Math.round(l.largura)), vh = Math.max(1, Math.round(l.altura));
    const total = Math.min(7000, Math.max(vh, Math.round(l.docH) || vh));
    const outW = Math.min(1280, vw), k = outW / vw;
    const [sx, sy] = await wc.executeJavaScript('[scrollX, scrollY]', false);
    const faixas = [];
    try {
      for (let y = 0, i = 0; y < total && i < 12; y += vh, i += 1) {
        const topo = Math.max(0, Math.min(y, total - vh));
        await wc.executeJavaScript(`scrollTo({ left: 0, top: ${topo}, behavior: 'instant' })`, false);
        if (i === 1) await wc.executeJavaScript(ESCONDE, false);
        await new Promise((r) => setTimeout(r, i === 0 ? 180 : 260));
        const real = await wc.executeJavaScript('scrollY', false);
        const img = (await wc.capturePage()).resize({ width: outW, quality: 'good' });
        const { width, height } = img.getSize();
        const bmp = img.toBitmap();
        if (!width || bmp.length !== width * height * 4) throw new Error('foto');
        // linhas deste trecho que ainda não entraram (o último trecho costuma repetir o fim do anterior)
        const pular = Math.max(0, Math.round((y - real) * k));
        if (i > 0 && Math.abs(real - topo) > 2 && real < y - vh + 2) break; // a página não rolou: é só o que se vê
        faixas.push({ bmp, width, height, pular: Math.min(pular, height) });
        if (real + vh >= total) break;
      }
    } finally {
      await wc.executeJavaScript(MOSTRA, false).catch(() => {});
      if (semBarra) await wc.removeInsertedCSS(semBarra).catch(() => {});
      await wc.executeJavaScript(`scrollTo({ left: ${Number(sx) || 0}, top: ${Number(sy) || 0}, behavior: 'instant' })`, false).catch(() => {});
    }
    const W = faixas[0].width;
    const linhas = faixas.reduce((n, f) => n + (f.height - f.pular), 0);
    const out = Buffer.alloc(W * linhas * 4);
    let o = 0;
    for (const f of faixas) { const ini = f.pular * W * 4; f.bmp.copy(out, o, ini); o += f.bmp.length - ini; }
    // fundo branco onde a página é transparente (BGRA)
    for (let i = 0; i < out.length; i += 4) { const a = out[i + 3]; if (a !== 255) { const t = 255 - a; out[i] = Math.min(255, out[i] + t); out[i + 1] = Math.min(255, out[i + 1] + t); out[i + 2] = Math.min(255, out[i + 2] + t); out[i + 3] = 255; } }
    const img = nativeImage.createFromBitmap(out, { width: W, height: linhas });
    const altReal = linhas / k;
    l.docW = vw; l.docH = altReal;
    l.itens = l.itens.filter((i) => i.y < altReal && i.x < vw);
    const name = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}-mapa.jpg`;
    fs.writeFileSync(path.join(FILES, name), img.toJPEG(78));
    return { ...l, foto: { file: `trama://arquivos/${encodeURIComponent(name)}`, width: W, height: linhas, cortada: (Math.round(l0h(l)) || 0) > 7000 } };
  }
  const l0h = (l) => l.docHOriginal || 0;
  ipcMain.handle('live:mapa', (e, id) => lerEFotografar(guest(id, e)));
  // Vai para outra tela do MESMO sistema, só por endereço (como digitar na barra). Nunca clica em nada.
  ipcMain.handle('live:ir', async (e, id, url, opts) => {
    const wc = guest(id, e);
    const alvo = String(url || '');
    if (!/^https?:\/\//i.test(alvo) || !mesmaOrigem(alvo, wc.getURL())) throw new Error('Só telas do mesmo sistema.');
    let u; try { u = new URL(alvo); } catch { throw new Error('Endereço inválido.'); }
    if (PERIGO.test(u.pathname + u.search + u.hash)) throw new Error('Endereço que parece executar uma ação: pulado.');
    const antes = wc.getURL();
    // `recarregar`: pede a página de novo ao sistema mesmo sendo o mesmo endereço (para comparar com o que está no ar hoje)
    const soHash = antes.split('#')[0] === alvo.split('#')[0] && !(opts && opts.recarregar);
    // código de resposta da página (404, 410…): é assim que o boletim sabe que uma tela saiu do sistema
    let codigo = 0; const ouvir = (_ev, _u, c) => { codigo = c; };
    wc.once('did-navigate', ouvir);
    await Promise.race([
      soHash ? wc.executeJavaScript(`location.hash = ${JSON.stringify(u.hash)}`, false) : wc.loadURL(alvo).catch(() => null),
      new Promise((r) => setTimeout(r, 20000)),
    ]);
    for (let i = 0; i < 40 && wc.isLoading(); i += 1) await new Promise((r) => setTimeout(r, 250));
    await new Promise((r) => setTimeout(r, 1100));
    wc.removeListener('did-navigate', ouvir);
    return { url: wc.getURL(), mesma: mesmaOrigem(wc.getURL(), alvo), codigo };
  });
  // Foto guardada → dados, para entrar no manual exportado. Só arquivos da pasta do próprio trama.
  ipcMain.handle('live:arquivo', (e, file) => {
    if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    const m = /^trama:\/\/arquivos\/([^/?#]+)$/.exec(String(file || ''));
    const nome = m ? path.basename(decodeURIComponent(m[1])) : '';
    if (!nome || !/\.(png|jpe?g)$/i.test(nome)) throw new Error('Arquivo inválido.');
    const p = path.join(FILES, nome);
    if (!p.startsWith(FILES) || !fs.existsSync(p)) throw new Error('Arquivo não encontrado.');
    return `data:image/${/png$/i.test(nome) ? 'png' : 'jpeg'};base64,${fs.readFileSync(p).toString('base64')}`;
  });
  // Manual em PDF: a página do manual (sem scripts, sem rede) impressa pelo próprio Chromium.
  ipcMain.handle('manual:pdf', async (e, html) => {
    if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    const texto = String(html || '');
    if (texto.length > 120 * 1024 * 1024) throw new Error('Manual grande demais para PDF.');
    const tmp = path.join(app.getPath('temp'), `trama-manual-${crypto.randomBytes(6).toString('hex')}.html`);
    fs.writeFileSync(tmp, texto);
    const w = new BrowserWindow({ show: false, width: 1100, height: 1400, webPreferences: { javascript: false, sandbox: true, contextIsolation: true, partition: 'trama-manual-pdf' } }); let solta;
    try {
      const so = require('node:url').pathToFileURL(tmp).href; // só o próprio manual: o texto dele pode ter vindo de outra pessoa, e apontar para um arquivo deste computador
      const { id } = w.webContents; solta = assina(w.webContents.session, 'onBeforeRequest', (d) => ({ cancel: d.webContentsId === id && !/^data:/i.test(d.url) && d.url !== so }));
      await w.loadFile(tmp);
      const pdf = await w.webContents.printToPDF({ printBackground: true, pageSize: 'A4', margins: { top: 0.5, bottom: 0.5, left: 0.45, right: 0.45 } });
      return new Uint8Array(pdf);
    } finally { if (!w.isDestroyed()) w.destroy(); solta?.(); try { fs.unlinkSync(tmp); } catch { /* já saiu */ } }
  });
  ipcMain.handle('live:at', (e, id, x, y) => run(guest(id, e), { ponto: { x: Number(x), y: Number(y) } }));
  ipcMain.handle('live:scrollTo', (e, id, alvo) => run(guest(id, e), { rolarAte: String(alvo || '') }));
  ipcMain.handle('live:capture', async (e, id) => {
    const wc = guest(id, e);
    const img = (await wc.capturePage()).resize({ width: 1280, quality: 'good' });
    return { ...savePng(img, wc.getTitle()), title: wc.getTitle(), url: wc.getURL() };
  });

  /* ---------- Editor de telas: o teclado da pessoa, visto pelo trama ---------- */
  // A página do projeto consegue fingir um aviso, mas não uma tecla: quem vê Ctrl+S, Ctrl+Z e Ctrl+Y aqui é o trama,
  // antes de a página receber. Daqui só sai o nome do atalho; a tecla segue para a página como sempre.
  const comTeclas = new Map();
  ipcMain.handle('live:teclas', (e, id, ligar) => {
    const wc = guest(id, e), n = wc.id, ja = comTeclas.get(n);
    if (ja) { wc.removeListener('before-input-event', ja); comTeclas.delete(n); }
    if (!ligar) return false;
    const ouve = (_ev, k) => { const qual = atalhoDeTelas(k), main = getMain(); if (qual && main && !main.isDestroyed()) main.webContents.send('live:tecla', n, qual); };
    wc.on('before-input-event', ouve); comTeclas.set(n, ouve);
    wc.once('destroyed', () => comTeclas.delete(n));
    return true;
  });

  return { open, guardWebviews, tema, clear: () => session.fromPartition(PARTITION).clearStorageData() };
}

/** Editor de telas: a tecla que a pessoa apertou é um dos três atalhos que mexem no código? */
function atalhoDeTelas(k) {
  if (!k || k.type !== 'keyDown' || k.alt || !(k.control || k.meta)) return '';
  const l = String(k.key || '').toLowerCase();
  return l === 's' && !k.shift ? 'salvar' : l === 'y' || (l === 'z' && k.shift) ? 'refazer' : l === 'z' ? 'desfazer' : '';
}

module.exports = { atalhoDeTelas, recusouEntrada, setup };
