// Navegador interno do Trama: abre sistemas (inclusive telas de login), guarda o login entre usos
// e captura a página como imagem para o canvas. A IA usa a mesma sessão para capturar páginas sozinha.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { BrowserWindow, Menu, WebContentsView, clipboard, ipcMain, session, shell, webContents } = require('electron');
const { readerScript } = require('./page-reader.cjs');

const PARTITION = 'persist:trama-navegador';
const TABS = 40; // faixa das abas (também a altura dos botões da janela no Windows)
const BAR = 84; // abas + barra de endereço

function setup({ FILES, getMain, overlay }) {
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
    return 'https://www.google.com/search?q=' + encodeURIComponent(s);
  };
  /* ---------- Favoritos e histórico (para a barra de endereço sugerir) ---------- */
  const STORE = path.join(path.dirname(FILES), 'navegador.json');
  let store = { favoritos: [], historico: [] };
  try { store = { ...store, ...JSON.parse(fs.readFileSync(STORE, 'utf8')) }; } catch { /* primeira vez */ }
  let saveT = null;
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { fs.writeFileSync(STORE, JSON.stringify(store)); } catch { /* */ } }, 600); };
  const remember = (url, title) => {
    if (!/^https?:/i.test(url)) return;
    const h = store.historico.find((x) => x.url === url);
    if (h) { h.title = title || h.title; h.at = Date.now(); h.n = (h.n || 0) + 1; } else store.historico.push({ url, title: title || '', at: Date.now(), n: 1 });
    store.historico.sort((a, b) => b.at - a.at);
    store.historico = store.historico.slice(0, 500);
    persist();
  };

  /* ---------- Abas (uma WebContentsView por aba, como no Chrome) ---------- */
  let tabs = [];
  let current = null;
  let top = BAR;
  let seq = 0;
  const tabInfo = (t) => {
    const wc = t.view.webContents;
    const url = wc.getURL();
    return { id: t.id, url, title: wc.getTitle() || (url === 'about:blank' ? 'Nova aba' : url), favicon: t.favicon || '', loading: wc.isLoading(), audible: wc.isCurrentlyAudible?.() || false };
  };
  const sendState = () => {
    if (!win || win.isDestroyed()) return;
    const t = tabs.find((x) => x.id === current);
    const wc = t?.view.webContents;
    win.webContents.send('nav:state', {
      tabs: tabs.map(tabInfo), current,
      url: wc ? wc.getURL() : '', title: wc ? wc.getTitle() : '',
      back: !!wc && wc.navigationHistory.canGoBack(), forward: !!wc && wc.navigationHistory.canGoForward(), loading: !!wc && wc.isLoading(),
      zoom: wc ? Math.round(wc.getZoomFactor() * 100) : 100,
      starred: !!wc && store.favoritos.some((f) => f.url === wc.getURL()),
      favoritos: store.favoritos,
    });
    if (wc) win.setTitle(wc.getTitle() || 'Navegador');
  };
  const layout = () => {
    if (!win) return;
    const [w, h] = win.getContentSize();
    for (const t of tabs) {
      t.view.setBounds({ x: 0, y: top, width: w, height: Math.max(0, h - top) });
      t.view.setVisible(t.id === current);
    }
  };
  const activate = (id) => {
    if (!tabs.some((t) => t.id === id)) return;
    current = id;
    layout();
    const t = tabs.find((x) => x.id === id);
    if (t && win?.isFocused()) t.view.webContents.focus();
    sendState();
  };
  const active = () => tabs.find((x) => x.id === current)?.view.webContents;

  function newTab(url, { background = false, after } = {}) {
    const view = new WebContentsView({ webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true } });
    const t = { id: ++seq, view, favicon: '' };
    const i = after != null ? tabs.findIndex((x) => x.id === after) : -1;
    if (i >= 0) tabs.splice(i + 1, 0, t); else tabs.push(t);
    win.contentView.addChildView(view);
    const wc = view.webContents;
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-start-loading', 'did-stop-loading', 'audio-state-changed']) wc.on(ev, sendState);
    wc.on('did-navigate', (_e, u) => remember(u, wc.getTitle()));
    wc.on('page-title-updated', (_e, title) => remember(wc.getURL(), title));
    wc.on('page-favicon-updated', (_e, icons) => { t.favicon = (icons || []).find((u) => /^(https?|data):/i.test(u)) || ''; sendState(); });
    wc.on('found-in-page', (_e, r) => { if (t.id === current) win?.webContents.send('nav:found', { n: r.activeMatchOrdinal, total: r.matches }); });
    wc.on('zoom-changed', (_e, dir) => { wc.setZoomFactor(Math.min(3, Math.max(0.3, wc.getZoomFactor() + (dir === 'in' ? 0.1 : -0.1)))); sendState(); });
    // Links que abririam outra janela abrem numa aba nova, ao lado.
    wc.setWindowOpenHandler(({ url: u, disposition }) => {
      if (/^https?:/i.test(u)) newTab(u, { background: disposition === 'background-tab', after: t.id });
      return { action: 'deny' };
    });
    wc.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && shortcut(input)) e.preventDefault(); });
    wc.on('context-menu', (_e, p) => contextMenu(t, p));
    layout();
    if (!background) activate(t.id); else { view.setVisible(false); sendState(); }
    wc.loadURL(normalize(url || 'https://www.google.com')).catch(() => {});
    return t;
  }
  function closeTab(id) {
    const i = tabs.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [t] = tabs.splice(i, 1);
    win?.contentView.removeChildView(t.view);
    t.view.webContents.close();
    if (!tabs.length) { win?.close(); return; }
    if (current === id) activate(tabs[Math.min(i, tabs.length - 1)].id); else sendState();
  }

  const zoomBy = (d) => { const wc = active(); if (!wc) return; wc.setZoomFactor(d === 0 ? 1 : Math.min(3, Math.max(0.3, Math.round((wc.getZoomFactor() + d) * 10) / 10))); sendState(); };
  /** Atalhos do Chrome, que funcionam com o foco na página ou na barra. */
  function shortcut(k) {
    const mod = k.control || k.meta;
    const key = String(k.key || '').toLowerCase();
    const wc = active();
    if (mod && key === 't') { newTab('https://www.google.com'); win.webContents.focus(); win.webContents.send('nav:focus-url'); return true; }
    if (mod && key === 'w') { closeTab(current); return true; }
    if (mod && key === 'l') { win.webContents.focus(); win.webContents.send('nav:focus-url'); return true; }
    if (mod && key === 'f') { win.webContents.focus(); win.webContents.send('nav:find'); return true; }
    if (mod && key === 'tab') { const i = tabs.findIndex((x) => x.id === current); activate(tabs[(i + (k.shift ? tabs.length - 1 : 1)) % tabs.length].id); return true; }
    if (mod && /^[1-9]$/.test(key)) { const t = key === '9' ? tabs[tabs.length - 1] : tabs[Number(key) - 1]; if (t) activate(t.id); return true; }
    if ((mod && key === 'r') || key === 'f5') { if (k.shift) wc?.reloadIgnoringCache(); else wc?.reload(); return true; }
    if (key === 'f12' || (mod && k.shift && key === 'i')) { wc?.toggleDevTools(); return true; }
    if (k.alt && key === 'arrowleft') { wc?.navigationHistory.goBack(); return true; }
    if (k.alt && key === 'arrowright') { wc?.navigationHistory.goForward(); return true; }
    if (mod && (key === '=' || key === '+')) { zoomBy(0.1); return true; }
    if (mod && key === '-') { zoomBy(-0.1); return true; }
    if (mod && key === '0') { zoomBy(0); return true; }
    if (mod && key === 'd') { toggleStar(); return true; }
    if (key === 'escape' && wc?.isLoading()) { wc.stop(); return false; }
    return false;
  }
  function toggleStar() {
    const wc = active();
    if (!wc) return;
    const url = wc.getURL();
    if (!/^https?:/i.test(url)) return;
    const i = store.favoritos.findIndex((f) => f.url === url);
    if (i >= 0) store.favoritos.splice(i, 1); else store.favoritos.push({ url, title: wc.getTitle() || url });
    persist();
    sendState();
  }
  function contextMenu(t, p) {
    const wc = t.view.webContents;
    const items = [];
    if (p.linkURL && /^https?:/i.test(p.linkURL)) {
      items.push({ label: 'Abrir link em nova aba', click: () => newTab(p.linkURL, { background: true, after: t.id }) });
      items.push({ label: 'Copiar endereço do link', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    }
    if (p.selectionText) items.push({ label: 'Copiar', role: 'copy' }, { label: `Pesquisar "${p.selectionText.slice(0, 24)}" no Google`, click: () => newTab('https://www.google.com/search?q=' + encodeURIComponent(p.selectionText), { after: t.id }) });
    if (p.isEditable) items.push({ label: 'Recortar', role: 'cut' }, { label: 'Copiar', role: 'copy' }, { label: 'Colar', role: 'paste' }, { label: 'Selecionar tudo', role: 'selectAll' });
    if (items.length) items.push({ type: 'separator' });
    items.push(
      { label: 'Voltar', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Avançar', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Recarregar', click: () => wc.reload() },
      { type: 'separator' },
      { label: 'Capturar para o canvas', click: () => capture('visible') },
      { label: 'Enviar como tela ao vivo', click: () => sendLive([t]) },
      { type: 'separator' },
      { label: 'Inspecionar', click: () => wc.inspectElement(p.x, p.y) },
    );
    Menu.buildFromTemplate(items).popup({ window: win });
  }

  async function capture(mode) {
    const t = tabs.find((x) => x.id === current);
    if (!t) return null;
    const wc = t.view.webContents;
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
    const shot = { ...savePng(img, wc.getTitle()), title: wc.getTitle() || wc.getURL(), url: wc.getURL() };
    const main = getMain();
    if (main && !main.isDestroyed()) main.webContents.send('browser:captured', shot);
    return shot;
  }
  /** Manda abas para o canvas como uma tela ao vivo (cada aba vira uma mini aba, com miniatura). */
  async function sendLive(list) {
    const out = [];
    for (const t of list) {
      const wc = t.view.webContents;
      const url = wc.getURL();
      if (!/^https?:/i.test(url)) continue;
      let shot = {};
      try {
        if (t.id !== current) { t.view.setVisible(true); await new Promise((r) => setTimeout(r, 120)); }
        shot = savePng((await wc.capturePage()).resize({ width: 1280, quality: 'good' }), wc.getTitle());
      } catch { /* sem miniatura */ } finally { if (t.id !== current) t.view.setVisible(false); }
      out.push({ url, title: wc.getTitle() || url, ...shot });
    }
    const main = getMain();
    if (out.length && main && !main.isDestroyed()) { main.webContents.send('browser:live', out); main.show(); main.focus(); }
    return out.length;
  }

  function open(url) {
    if (win && !win.isDestroyed()) {
      if (url) newTab(url);
      win.show();
      win.focus();
      return;
    }
    const main = getMain();
    const dark = main ? main.getBackgroundColor?.() === '#0B0E14' : false;
    win = new BrowserWindow({
      width: 1280,
      height: 860,
      minWidth: 640,
      minHeight: 420,
      title: 'Navegador',
      backgroundColor: dark ? '#0B0E14' : '#DFE3EA',
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 14, y: 13 } } : { titleBarOverlay: { ...overlay(dark), height: TABS } }),
      webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'browser-preload.cjs') },
    });
    win.loadFile(path.join(__dirname, 'browser.html'), { query: { theme: dark ? 'dark' : 'light', os: process.platform } });
    win.on('resize', layout);
    win.webContents.on('did-finish-load', sendState);
    win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && shortcut(input)) e.preventDefault(); });
    win.on('closed', () => {
      for (const t of tabs) { try { t.view.webContents.close(); } catch { /* */ } }
      tabs = []; current = null; win = null;
    });
    top = BAR;
    newTab(url || 'https://www.google.com');
  }

  ipcMain.handle('browser:open', (_e, url) => open(url));

  // Barra do navegador (só a janela do navegador fala por estes canais)
  const fromBar = (e) => !!win && e.sender === win.webContents;
  ipcMain.on('nav:go', (e, url) => { if (fromBar(e)) active()?.loadURL(normalize(url)).catch(() => {}); });
  ipcMain.on('nav:back', (e) => { if (fromBar(e)) active()?.navigationHistory.goBack(); });
  ipcMain.on('nav:forward', (e) => { if (fromBar(e)) active()?.navigationHistory.goForward(); });
  ipcMain.on('nav:reload', (e) => { if (fromBar(e)) { const wc = active(); if (wc?.isLoading()) wc.stop(); else wc?.reload(); } });
  ipcMain.on('nav:external', (e) => { if (!fromBar(e)) return; const u = active()?.getURL(); if (u && /^https?:/.test(u)) shell.openExternal(u); });
  ipcMain.on('nav:new', (e, url) => { if (fromBar(e)) newTab(url ? normalize(url) : 'https://www.google.com'); });
  ipcMain.on('nav:close', (e, id) => { if (fromBar(e)) closeTab(Number(id)); });
  ipcMain.on('nav:activate', (e, id) => { if (fromBar(e)) activate(Number(id)); });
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
  ipcMain.on('nav:unstar', (e, url) => { if (!fromBar(e)) return; store.favoritos = store.favoritos.filter((f) => f.url !== url); persist(); sendState(); });
  ipcMain.on('nav:devtools', (e) => { if (fromBar(e)) active()?.toggleDevTools(); });
  ipcMain.on('nav:height', (e, h) => { if (fromBar(e)) { top = Math.max(40, Math.min(200, Number(h) || BAR)); layout(); } });
  ipcMain.on('nav:tab-menu', (e, id) => {
    if (!fromBar(e)) return;
    const t = tabs.find((x) => x.id === Number(id));
    if (!t) return;
    Menu.buildFromTemplate([
      { label: 'Nova aba à direita', click: () => newTab('https://www.google.com', { after: t.id }) },
      { label: 'Recarregar', click: () => t.view.webContents.reload() },
      { label: 'Duplicar', click: () => newTab(t.view.webContents.getURL(), { after: t.id }) },
      { type: 'separator' },
      { label: 'Enviar esta aba como tela ao vivo', click: () => sendLive([t]) },
      { type: 'separator' },
      { label: 'Fechar aba', click: () => closeTab(t.id) },
      { label: 'Fechar outras abas', enabled: tabs.length > 1, click: () => tabs.filter((x) => x.id !== t.id).forEach((x) => closeTab(x.id)) },
    ]).popup({ window: win });
  });
  ipcMain.on('nav:menu', (e, x, y) => {
    if (!fromBar(e)) return;
    const wc = active();
    Menu.buildFromTemplate([
      { label: 'Nova aba', accelerator: 'CmdOrCtrl+T', click: () => newTab('https://www.google.com') },
      { label: 'Enviar todas as abas como tela ao vivo', click: () => sendLive(tabs) },
      { label: 'Capturar a página inteira', click: () => capture('full') },
      { type: 'separator' },
      { label: 'Diminuir zoom', accelerator: 'CmdOrCtrl+-', click: () => zoomBy(-0.1) },
      { label: `Zoom: ${wc ? Math.round(wc.getZoomFactor() * 100) : 100}% (restaurar)`, accelerator: 'CmdOrCtrl+0', click: () => zoomBy(0) },
      { label: 'Aumentar zoom', accelerator: 'CmdOrCtrl+=', click: () => zoomBy(0.1) },
      { type: 'separator' },
      { label: 'Localizar na página…', accelerator: 'CmdOrCtrl+F', click: () => win.webContents.send('nav:find') },
      { label: 'Adicionar aos favoritos', accelerator: 'CmdOrCtrl+D', click: () => toggleStar() },
      { label: 'Ferramentas do desenvolvedor', accelerator: 'F12', click: () => wc?.toggleDevTools() },
      { label: 'Abrir no navegador do computador', click: () => { const u = wc?.getURL(); if (u && /^https?:/.test(u)) shell.openExternal(u); } },
      { type: 'separator' },
      { label: 'Limpar histórico de endereços', click: () => { store.historico = []; persist(); } },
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
  ipcMain.handle('nav:capture', (e, mode) => (fromBar(e) ? capture(mode) : null));
  ipcMain.handle('nav:live', (e, all) => (fromBar(e) ? sendLive(all ? tabs : tabs.filter((x) => x.id === current)) : 0));

  // Captura sem mostrar janela (usada pela IA). Usa o mesmo login do navegador interno.
  ipcMain.handle('browser:capture', async (_e, { url, width = 1280 }) => {
    const w = Math.min(Math.max(Number(width) || 1280, 360), 2560);
    const hidden = new BrowserWindow({ show: false, width: w, height: 860, webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true, offscreen: false } });
    try {
      await Promise.race([
        hidden.loadURL(normalize(url)),
        new Promise((_, rej) => setTimeout(() => rej(new Error('A página demorou demais para abrir.')), 30000)),
      ]);
      await new Promise((r) => setTimeout(r, 1500));
      const img = await hidden.webContents.capturePage();
      return { ...savePng(img, hidden.webContents.getTitle()), title: hidden.webContents.getTitle() };
    } finally {
      hidden.destroy();
    }
  });

  /* ---------- Telas ao vivo: páginas embutidas no canvas (<webview>) ---------- */
  // Só as páginas embutidas na janela principal podem ser lidas, capturadas ou controladas.
  const guests = new Set();
  function guardWebviews(win) {
    win.webContents.on('will-attach-webview', (e, prefs, params) => {
      delete prefs.preload;
      prefs.nodeIntegration = false;
      prefs.nodeIntegrationInSubFrames = false;
      prefs.contextIsolation = true;
      prefs.sandbox = true;
      prefs.webSecurity = true;
      params.partition = PARTITION;
      if (params.src && !/^(https?|about|data):/i.test(params.src)) e.preventDefault();
    });
    win.webContents.on('did-attach-webview', (_e, wc) => {
      guests.add(wc.id);
      wc.once('destroyed', () => guests.delete(wc.id));
      // Links que abririam outra janela abrem na mesma tela.
      wc.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) wc.loadURL(url); return { action: 'deny' }; });
      wc.on('will-navigate', (ev, url) => { if (!/^(https?|about|data):/i.test(url)) ev.preventDefault(); });
    });
  }
  const guest = (id, e) => {
    if (e && e.sender !== getMain()?.webContents) throw new Error('Sem permissão.');
    if (!guests.has(Number(id))) throw new Error('Página não encontrada.');
    const wc = webContents.fromId(Number(id));
    if (!wc || wc.isDestroyed()) throw new Error('Página fechada.');
    return wc;
  };
  const run = (wc, opts) => wc.executeJavaScript(readerScript(opts), true);
  ipcMain.handle('live:read', (e, id, opts) => run(guest(id, e), { limite: 120, ...(opts || {}) }));
  ipcMain.handle('live:find', (e, id, alvos) => run(guest(id, e), { alvos: (alvos || []).map(String).slice(0, 60) }));
  ipcMain.handle('live:at', (e, id, x, y) => run(guest(id, e), { ponto: { x: Number(x), y: Number(y) } }));
  ipcMain.handle('live:scrollTo', (e, id, alvo) => run(guest(id, e), { rolarAte: String(alvo || '') }));
  ipcMain.handle('live:capture', async (e, id) => {
    const wc = guest(id, e);
    const img = (await wc.capturePage()).resize({ width: 1280, quality: 'good' });
    return { ...savePng(img, wc.getTitle()), title: wc.getTitle(), url: wc.getURL() };
  });

  // Leitura sem mostrar janela (usada pela IA): abre, lê os elementos e captura, com o login do navegador.
  async function readHidden({ url, width = 1366, height = 768, texto = 3000 } = {}) {
    const w = Math.min(Math.max(Number(width) || 1366, 360), 2560);
    const h = Math.min(Math.max(Number(height) || 768, 360), 1600);
    const hidden = new BrowserWindow({ show: false, width: w, height: h, useContentSize: true, webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true } });
    try {
      await Promise.race([
        hidden.loadURL(normalize(url)),
        new Promise((_, rej) => setTimeout(() => rej(new Error('A página demorou demais para abrir.')), 30000)),
      ]);
      await new Promise((r) => setTimeout(r, 1800));
      const tela = await run(hidden.webContents, { limite: 150, texto });
      const img = await hidden.webContents.capturePage();
      return { ...tela, ...savePng(img, hidden.webContents.getTitle()) };
    } finally {
      hidden.destroy();
    }
  }
  ipcMain.handle('browser:read', (_e, req) => readHidden(req));

  return { open, guardWebviews, clear: () => session.fromPartition(PARTITION).clearStorageData() };
}

module.exports = { setup };
