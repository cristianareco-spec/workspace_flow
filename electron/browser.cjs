// Navegador interno do Trama: abre sistemas (inclusive telas de login), guarda o login entre usos
// e captura a página como imagem para o canvas. A IA usa a mesma sessão para capturar páginas sozinha.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { BrowserWindow, WebContentsView, ipcMain, session, shell } = require('electron');

const PARTITION = 'persist:trama-navegador';
const BAR = 52;

function setup({ FILES, getMain, overlay }) {
  let win = null;
  let view = null;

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
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(s) || /^localhost(:\d+)?/.test(s)) return 'https://' + s;
    return 'https://www.google.com/search?q=' + encodeURIComponent(s);
  };
  const sendState = () => {
    if (!win || !view || win.isDestroyed()) return;
    const wc = view.webContents;
    win.webContents.send('nav:state', { url: wc.getURL(), title: wc.getTitle(), back: wc.navigationHistory.canGoBack(), forward: wc.navigationHistory.canGoForward(), loading: wc.isLoading() });
  };
  const layout = () => {
    if (!win || !view) return;
    const [w, h] = win.getContentSize();
    view.setBounds({ x: 0, y: BAR, width: w, height: Math.max(0, h - BAR) });
  };

  function open(url) {
    if (win && !win.isDestroyed()) {
      if (url) view.webContents.loadURL(normalize(url));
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
      backgroundColor: dark ? '#0B0E14' : '#F5F6F8',
      autoHideMenuBar: true,
      titleBarStyle: 'hidden',
      ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 14, y: 18 } } : { titleBarOverlay: { ...overlay(dark), height: BAR } }),
      webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'browser-preload.cjs') },
    });
    win.loadFile(path.join(__dirname, 'browser.html'), { query: { theme: dark ? 'dark' : 'light', os: process.platform } });
    view = new WebContentsView({ webPreferences: { partition: PARTITION, contextIsolation: true, sandbox: true } });
    win.contentView.addChildView(view);
    layout();
    win.on('resize', layout);
    const wc = view.webContents;
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-start-loading', 'did-stop-loading']) wc.on(ev, sendState);
    // Janelas novas (target=_blank) abrem na mesma aba.
    wc.setWindowOpenHandler(({ url }) => { wc.loadURL(url); return { action: 'deny' }; });
    win.webContents.on('did-finish-load', sendState);
    win.on('closed', () => { win = null; view = null; });
    wc.loadURL(normalize(url || 'https://www.google.com'));
  }

  ipcMain.handle('browser:open', (_e, url) => open(url));

  // Barra do navegador
  ipcMain.on('nav:go', (_e, url) => view?.webContents.loadURL(normalize(url)));
  ipcMain.on('nav:back', () => view?.webContents.navigationHistory.goBack());
  ipcMain.on('nav:forward', () => view?.webContents.navigationHistory.goForward());
  ipcMain.on('nav:reload', () => view?.webContents.reload());
  ipcMain.on('nav:external', () => { const u = view?.webContents.getURL(); if (u && /^https?:/.test(u)) shell.openExternal(u); });
  ipcMain.handle('nav:capture', async (_e, mode) => {
    if (!view) return null;
    const wc = view.webContents;
    let img;
    if (mode === 'full') {
      // Página inteira: mede a altura e aumenta a área visível por um instante.
      const h = await wc.executeJavaScript('Math.min(document.documentElement.scrollHeight, 12000)').catch(() => 0);
      const b = view.getBounds();
      if (h > b.height) {
        view.setBounds({ ...b, height: h });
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
  });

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

  return { open, clear: () => session.fromPartition(PARTITION).clearStorageData() };
}

module.exports = { setup };
