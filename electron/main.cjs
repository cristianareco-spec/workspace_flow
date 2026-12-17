// Processo principal do app de desktop.
// Guarda os dados no computador (pasta do usuário), serve os arquivos enviados,
// fala com as IAs (Claude, ChatGPT, Gemini), atualiza sozinho e expõe um servidor MCP local.
const { app, BrowserWindow, shell, Menu, ipcMain, protocol, net, dialog, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const ai = require('./ai.cjs');

if (!app.requestSingleInstanceLock()) { app.quit(); return; }

protocol.registerSchemesAsPrivileged([
  { scheme: 'trama', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

/* ---------- Pastas ---------- */
const DATA = app.getPath('userData');
const FILES = path.join(DATA, 'arquivos');
const BACKUPS = path.join(DATA, 'backups');
const STATE = path.join(DATA, 'dados.json');
const KEYS = path.join(DATA, 'chaves.bin');
const MCP_INFO = path.join(DATA, 'mcp.json');
for (const d of [FILES, BACKUPS]) fs.mkdirSync(d, { recursive: true });

function writeAtomic(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

/* ---------- Estado (o mesmo JSON que o app usava no navegador) ---------- */
let pending = null;
let timer = null;
function flush() {
  if (pending == null) return;
  writeAtomic(STATE, pending);
  pending = null;
}
function backupDaily() {
  if (!fs.existsSync(STATE)) return;
  const day = new Date().toISOString().slice(0, 10);
  const target = path.join(BACKUPS, `dados-${day}.json`);
  if (!fs.existsSync(target)) fs.copyFileSync(STATE, target);
  const all = fs.readdirSync(BACKUPS).filter((f) => f.startsWith('dados-')).sort();
  while (all.length > 14) fs.rmSync(path.join(BACKUPS, all.shift()));
}

ipcMain.on('state:load', (e) => {
  try { e.returnValue = fs.existsSync(STATE) ? fs.readFileSync(STATE, 'utf8') : null; } catch { e.returnValue = null; }
});
ipcMain.on('state:save', (_e, json) => {
  pending = json;
  clearTimeout(timer);
  timer = setTimeout(flush, 300);
});

/* ---------- Arquivos enviados (PDF, imagens, vídeos) ---------- */
function safeName(name) {
  return String(name || 'arquivo').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').slice(-120);
}
ipcMain.handle('file:save', (_e, name, bytes) => {
  const file = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}-${safeName(name)}`;
  fs.writeFileSync(path.join(FILES, file), Buffer.from(bytes));
  return `trama://arquivos/${encodeURIComponent(file)}`;
});

/* ---------- Chaves das IAs (criptografadas pelo sistema operacional) ---------- */
function readKeys() {
  try {
    const raw = fs.readFileSync(KEYS);
    const json = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(raw) : raw.toString('utf8');
    return JSON.parse(json);
  } catch { return {}; }
}
function writeKeys(keys) {
  const json = JSON.stringify(keys);
  writeAtomic(KEYS, safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(json) : Buffer.from(json));
}
ipcMain.handle('ai:status', () => {
  const k = readKeys();
  return { anthropic: !!k.anthropic, openai: !!k.openai, gemini: !!k.gemini, encrypted: safeStorage.isEncryptionAvailable() };
});
ipcMain.handle('ai:setKey', (_e, provider, key) => {
  const k = readKeys();
  if (key) k[provider] = String(key).trim(); else delete k[provider];
  writeKeys(k);
  return true;
});
ipcMain.handle('ai:models', async (_e, provider) => {
  const key = readKeys()[provider];
  if (!key) throw new Error('Sem chave para este provedor.');
  return ai.listModels(provider, key);
});
ipcMain.handle('ai:generate', async (_e, req) => {
  const key = readKeys()[req.provider];
  if (!key) throw new Error('Configure a chave deste provedor em Ajustes → Inteligência artificial.');
  return ai.generateMap({ ...req, key });
});

/* ---------- Pastas, backup e informações ---------- */
ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  data: DATA,
  files: FILES,
  packaged: app.isPackaged,
  mcp: mcpConfig(),
}));
ipcMain.handle('app:openData', () => shell.openPath(DATA));
ipcMain.handle('app:exportFile', async (e, name, content) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(win, { defaultPath: name });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, content);
  return r.filePath;
});
ipcMain.handle('app:importFile', async (e, filters) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters });
  if (r.canceled || !r.filePaths[0]) return null;
  return fs.readFileSync(r.filePaths[0], 'utf8');
});

/* ---------- Atualização automática (GitHub Releases) ---------- */
let updater = null;
function setupUpdater(win) {
  if (!app.isPackaged) return;
  try {
    ({ autoUpdater: updater } = require('electron-updater'));
  } catch { return; }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  const send = (status, extra = {}) => { if (!win.isDestroyed()) win.webContents.send('update:status', { status, ...extra }); };
  updater.on('checking-for-update', () => send('checking'));
  updater.on('update-available', (i) => send('downloading', { version: i.version }));
  updater.on('update-not-available', () => send('latest'));
  updater.on('download-progress', (p) => send('downloading', { percent: Math.round(p.percent) }));
  updater.on('update-downloaded', (i) => send('ready', { version: i.version }));
  updater.on('error', (err) => send('error', { message: String(err?.message ?? err).slice(0, 200) }));
  const check = () => updater.checkForUpdates().catch(() => {});
  setTimeout(check, 5000);
  setInterval(check, 4 * 60 * 60 * 1000);
}
ipcMain.handle('update:check', async () => {
  if (!updater) return { status: app.isPackaged ? 'error' : 'dev' };
  await updater.checkForUpdates().catch(() => {});
  return { status: 'checking' };
});
ipcMain.handle('update:install', () => { if (updater) updater.quitAndInstall(); });

/* ---------- Servidor MCP local (o Claude Desktop conversa com o app por aqui) ---------- */
let mcpPort = 0;
const mcpToken = crypto.randomBytes(16).toString('hex');
const waiting = new Map();
ipcMain.on('mcp:reply', (_e, id, ok, result) => {
  const w = waiting.get(id);
  if (!w) return;
  waiting.delete(id);
  ok ? w.resolve(result) : w.reject(new Error(String(result)));
});
function askRenderer(tool, args) {
  const [win] = BrowserWindow.getAllWindows();
  if (!win) return Promise.reject(new Error('A janela do Trama não está aberta.'));
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    win.webContents.send('mcp:call', id, tool, args);
    setTimeout(() => { if (waiting.delete(id)) reject(new Error('O app não respondeu a tempo.')); }, 30000);
  });
}
function startMcpBridge() {
  const server = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.headers['x-trama-token'] !== mcpToken) { res.writeHead(403).end(); return; }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 5e6) req.destroy(); });
    req.on('end', async () => {
      try {
        const { tool, args } = JSON.parse(body);
        const result = await askRenderer(tool, args);
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, result }));
      } catch (err) {
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: false, error: String(err.message ?? err) }));
      }
    });
  });
  server.listen(0, '127.0.0.1', () => {
    mcpPort = server.address().port;
    writeAtomic(MCP_INFO, JSON.stringify({ port: mcpPort, token: mcpToken, pid: process.pid }));
  });
}
function mcpConfig() {
  const script = path.join(app.getAppPath(), 'electron', 'mcp-stdio.cjs');
  return {
    command: process.execPath,
    args: [script, '--data', DATA],
    env: { ELECTRON_RUN_AS_NODE: '1' },
  };
}
function claudeDesktopConfigPath() {
  const base = process.platform === 'win32' ? process.env.APPDATA
    : process.platform === 'darwin' ? path.join(app.getPath('home'), 'Library', 'Application Support')
      : path.join(app.getPath('home'), '.config');
  return path.join(base, 'Claude', 'claude_desktop_config.json');
}
ipcMain.handle('mcp:installClaudeDesktop', () => {
  const file = claudeDesktopConfigPath();
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* arquivo novo */ }
  cfg.mcpServers = { ...(cfg.mcpServers ?? {}), trama: mcpConfig() };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, JSON.stringify(cfg, null, 2));
  return file;
});

/* ---------- Janela ---------- */
function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#F5F6F8',
    show: false,
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  win.once('ready-to-show', () => win.show());

  // Links externos abrem no navegador, não dentro do app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:') && !url.startsWith(process.env.ELECTRON_DEV_URL || '\u0000')) { e.preventDefault(); shell.openExternal(url); }
  });

  if (process.env.ELECTRON_DEV_URL) win.loadURL(process.env.ELECTRON_DEV_URL);
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  setupUpdater(win);
  return win;
}

app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
app.whenReady().then(() => {
  protocol.handle('trama', async (req) => {
    const u = new URL(req.url);
    const file = path.join(FILES, path.basename(decodeURIComponent(u.pathname)));
    if (u.host !== 'arquivos' || !fs.existsSync(file)) return new Response('Arquivo não encontrado', { status: 404 });
    const r = await net.fetch(pathToFileURL(file).toString(), { headers: req.headers });
    const headers = new Headers(r.headers);
    headers.set('Access-Control-Allow-Origin', '*');
    return new Response(r.body, { status: r.status, headers });
  });
  Menu.setApplicationMenu(null);
  backupDaily();
  startMcpBridge();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('before-quit', () => { flush(); try { fs.rmSync(MCP_INFO); } catch { /* já removido */ } });
app.on('window-all-closed', () => { flush(); if (process.platform !== 'darwin') app.quit(); });
