// Processo principal do app de desktop.
// Guarda os dados no computador (pasta do usuário), serve os arquivos enviados,
// fala com as IAs (Claude, ChatGPT, Gemini), atualiza sozinho e expõe um servidor MCP local.
const { app, BrowserWindow, shell, Menu, ipcMain, protocol, net, dialog, safeStorage, desktopCapturer, session, powerMonitor } = require('electron');
// 3D (Three.js): se a placa de vídeo não puder ser usada, o WebGL cai para o modo por software em vez de falhar.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const ai = require('./ai.cjs');
const { chatTurn, explainPage } = require('./chat.cjs');
const { verCampos } = require('./tools-novelo.cjs');
const protegida = require('./pergunta-segura.cjs');
const porta = require('./porta-principal.cjs');

/* ---------- Blindagem ----------
 * No app instalado, o trama não abre em modo de inspeção: sem depurador no processo principal e sem porta de
 * depuração remota nas telas. As travas do empacotamento (package.json, electronFuses) fecham o resto:
 * NODE_OPTIONS e --inspect são ignorados e o app.asar é conferido contra a impressão gravada no executável.
 * "--verificar-inicio" é usado pelo teste do instalador: abre, confere se a tela montou e sai (0 = ok). */
const VERIFICAR = process.argv.includes('--verificar-inicio');
if (app.isPackaged) {
  const sw = (n) => app.commandLine.hasSwitch(n);
  let inspetor = false;
  try { inspetor = !!require('node:inspector').url(); } catch { /* sem inspetor */ }
  if (inspetor || sw('remote-debugging-port') || sw('remote-debugging-pipe') || sw('inspect') || sw('inspect-brk')) {
    if (!VERIFICAR) dialog.showErrorBox('trama', 'O trama foi aberto em modo de inspeção e não vai continuar.\nAbra pelo atalho normal.');
    app.exit(3);
    return;
  }
}

if (!app.requestSingleInstanceLock()) { app.quit(); return; }
let mainWin = null;
const DEV = porta.deCasa(app);
// Antes de qualquer porta: cada uma só atende a página do trama, na janela principal.
porta.fecharPortas(ipcMain, { getMain: () => mainWin, dev: DEV });
// O navegador do trama se apresenta como um navegador comum (logins do Google, bancos etc.).
require('./identity.cjs').setup('persist:trama-navegador');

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
// Marca de "instalação em andamento": o servidor MCP se encerra enquanto ela existe.
const UPDATING = path.join(DATA, 'atualizando');
try { fs.rmSync(UPDATING, { force: true }); } catch { /* sem marca */ }
for (const d of [FILES, BACKUPS]) fs.mkdirSync(d, { recursive: true });
// Beta 0.39: conta nova por computador. Dados no formato antigo (antes da versão 2) eram de teste:
// vão inteiros para backups/ e o app começa do zero. A página limpa também o que guardou no navegador interno.
let contaZerada = false;
try {
  if (fs.existsSync(STATE)) {
    // Só zera se o arquivo for lido e estiver no formato antigo. Arquivo vazio ou corrompido (queda de energia) não zera nada.
    let v = -1;
    try { v = Number(JSON.parse(fs.readFileSync(STATE, 'utf8'))?.version) || 0; } catch { v = -1; }
    if (v >= 0 && v < 2) {
      fs.copyFileSync(STATE, path.join(BACKUPS, `antes-da-conta-nova-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.json`));
      fs.rmSync(STATE, { force: true });
      contaZerada = true;
    }
  } else if (!fs.existsSync(path.join(DATA, 'conta-nova'))) contaZerada = true; // instalação nova: o navegador interno também começa limpo
  if (contaZerada) fs.writeFileSync(path.join(DATA, 'conta-nova'), new Date().toISOString());
} catch { /* sem permissão no disco: segue com o que houver */ }
ipcMain.on('state:zerado', (e) => { e.returnValue = contaZerada; contaZerada = false; });

function writeAtomic(file, data) {
  const tmp = file + '.tmp';
  // grava, força a ida ao disco e só então troca: queda de energia não deixa dados.json vazio
  // só a pessoa lê: aqui passam os dados dela, as chaves e o código do canal das IAs (o fchmod vale para um .tmp que sobrou aberto a todos)
  const fd = fs.openSync(tmp, 'w', 0o600);
  try { fs.fchmodSync(fd, 0o600); fs.writeFileSync(fd, data); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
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
// Cópias de segurança: uma por dia (14 dias), uma a cada abertura (10) e uma por hora de uso (24).
function snapshot(prefix, keep, name) {
  if (!fs.existsSync(STATE)) return;
  const target = path.join(BACKUPS, name ?? `${prefix}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.json`);
  if (!fs.existsSync(target)) fs.copyFileSync(STATE, target);
  const all = fs.readdirSync(BACKUPS).filter((f) => f.startsWith(prefix + '-')).sort();
  while (all.length > keep) fs.rmSync(path.join(BACKUPS, all.shift()));
}
function backupDaily() {
  try {
    snapshot('dados', 14, `dados-${new Date().toISOString().slice(0, 10)}.json`);
    snapshot('abertura', 10);
  } catch { /* disco cheio ou sem permissão: o app segue funcionando */ }
}
setInterval(() => { try { flush(); snapshot('hora', 24); } catch { /* ignora */ } }, 60 * 60 * 1000).unref();
let restoring = false;
// Cópias do formato antigo (antes da conta nova da 0.39) ficam guardadas, mas não aparecem para restaurar:
// o app zeraria a conta atual ao abrir uma delas.
const versaoDe = (json) => { try { return Number(JSON.parse(json)?.version) || 0; } catch { return -1; } };
ipcMain.handle('backup:list', () => fs.readdirSync(BACKUPS).filter((f) => f.endsWith('.json')).flatMap((f) => {
  const st = fs.statSync(path.join(BACKUPS, f));
  let spaces = null, v = -1;
  try { const j = JSON.parse(fs.readFileSync(path.join(BACKUPS, f), 'utf8')); v = Number(j?.version) || 0; spaces = j?.state?.spaces?.length ?? null; } catch { /* arquivo inválido */ }
  return v >= 2 ? [{ file: f, at: st.mtimeMs, size: st.size, spaces }] : [];
}).sort((a, b) => b.at - a.at));
ipcMain.handle('backup:now', () => { flush(); snapshot('manual', 20); return true; });
/** Uma cópia guarda o quadro no instante em que foi feita: um terminal que ia começar naquela hora não começa sozinho agora. */
function semComecarSozinho(json) {
  const j = JSON.parse(json);
  for (const q of Object.values(j?.state?.boards ?? {})) for (const n of Array.isArray(q?.nodes) ? q.nodes : []) if (n?.data && typeof n.data === 'object') delete n.data.auto;
  return JSON.stringify(j);
}
ipcMain.handle('backup:restore', (e, file) => {
  const src = path.join(BACKUPS, path.basename(file));
  const json = fs.readFileSync(src, 'utf8');
  if (versaoDe(json) < 2) throw new Error('Esta cópia é de antes da conta nova e não pode ser restaurada.'); // também barra arquivo corrompido
  flush();
  snapshot('antes-de-restaurar', 10);
  restoring = true;
  clearTimeout(timer);
  pending = null;
  writeAtomic(STATE, semComecarSozinho(json));
  const wc = e.sender;
  wc.once('did-finish-load', () => { restoring = false; });
  wc.reload();
  return true;
});

ipcMain.on('state:load', (e) => {
  try { e.returnValue = fs.existsSync(STATE) ? fs.readFileSync(STATE, 'utf8') : null; } catch { e.returnValue = null; }
});
ipcMain.on('state:save', (_e, json) => {
  if (restoring) return;
  pending = json;
  clearTimeout(timer);
  timer = setTimeout(flush, 300);
});
// 0.40: ao fechar a janela, a página grava o que estava esperando e só segue depois de gravado.
// 0.41: licença do Pro. Só rodando do código (testes e desenvolvimento) o app aceita uma chave pública de teste;
// o app instalado ignora a variável e usa só a chave gravada no app.
ipcMain.on('licenca:chaveTeste', (e) => { e.returnValue = app.isPackaged ? '' : String(process.env.TRAMA_CHAVE_LICENCA_TESTE || ''); });
ipcMain.on('state:saveNow', (e, json) => {
  try { if (!restoring && typeof json === 'string') { clearTimeout(timer); pending = json; flush(); } } catch { /* disco cheio: o último arquivo continua */ }
  e.returnValue = true;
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
/** Login feito com `ant auth login` (conta do Console da Anthropic) neste computador. */
function anthropicLogin() {
  const base = process.env.ANTHROPIC_CONFIG_DIR
    || (process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'Anthropic') : path.join(process.env.XDG_CONFIG_HOME || path.join(app.getPath('home'), '.config'), 'anthropic'));
  try { return fs.readdirSync(path.join(base, 'configs')).some((f) => f.endsWith('.json')); } catch { return false; }
}
ipcMain.handle('ai:status', () => {
  const k = readKeys();
  const login = anthropicLogin();
  return { anthropic: !!k.anthropic || login, anthropicLogin: login && !k.anthropic, openai: !!k.openai, gemini: !!k.gemini, encrypted: safeStorage.isEncryptionAvailable() };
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
  if (!key && !(req.provider === 'anthropic' && anthropicLogin())) throw new Error('Configure a chave deste provedor em Ajustes → Inteligência artificial.');
  return ai.generateMap({ ...req, key });
});

/* ---------- Chat com ferramentas: um turno por chamada; o texto do Claude chega aos pedaços ---------- */
const chats = new Map();
// Último provedor e modelo usados no app: o Copiloto do navegador usa os mesmos.
const AI_PREF = path.join(DATA, 'ia-preferida.json');
function rememberAi(provider, model) {
  try { fs.writeFileSync(AI_PREF, JSON.stringify({ provider, model })); } catch { /* */ }
}
async function explainForBrowser(page, pergunta) {
  let pref = {};
  try { pref = JSON.parse(fs.readFileSync(AI_PREF, 'utf8')); } catch { /* */ }
  const keys = readKeys();
  let provider = pref.provider, model = pref.model;
  if (!provider || !(keys[provider] || (provider === 'anthropic' && anthropicLogin()))) {
    if (keys.anthropic || anthropicLogin()) { provider = 'anthropic'; model = 'claude-opus-5-5'; }
    else if (keys.openai || keys.gemini) { provider = keys.openai ? 'openai' : 'gemini'; model = pref.provider === provider ? pref.model : ''; }
    else throw new Error('Conecte uma IA em Ajustes → Inteligência artificial para explicar com IA.');
  }
  if (!model && provider !== 'anthropic') throw new Error('Escolha o modelo da IA em Ajustes e use o chat uma vez.');
  return explainPage({ provider, key: keys[provider], model: provider === 'anthropic' ? model || 'claude-opus-5-5' : model, page, pergunta });
}
ipcMain.handle('ai:chat', async (e, req) => {
  rememberAi(req.provider, req.model);
  const key = readKeys()[req.provider];
  if (!key && !(req.provider === 'anthropic' && anthropicLogin())) throw new Error('Configure a chave deste provedor em Ajustes → Inteligência artificial.');
  const ctrl = new AbortController();
  chats.set(req.id, ctrl);
  try {
    return await chatTurn({ ...req, key, signal: ctrl.signal, onText: (d) => { if (!e.sender.isDestroyed()) e.sender.send('ai:chatDelta', req.id, d); } });
  } finally { chats.delete(req.id); }
});
// Ficha dos campos de um tipo de elemento, para o novelo que pediu (0.41). Só texto que já vem no app.
ipcMain.handle('ai:campos', (_e, tipos) => verCampos(tipos));
ipcMain.on('ai:chatAbort', (_e, id) => chats.get(id)?.abort());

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
  if (fs.statSync(r.filePaths[0]).size > 120 * 1024 * 1024) throw new Error('Arquivo grande demais para importar (limite de 120 MB).');
  return fs.readFileSync(r.filePaths[0], 'utf8');
});

/* ---------- Atualização automática (GitHub Releases) ---------- */
let updater = null;
// Atualização sozinha: baixa em segundo plano e instala sem perguntar quando a pessoa não está
// no meio de algo (gravação, conversa com a IA). A interface avisa e conta 60 s antes de reiniciar;
// com o computador parado há 10 min, instala direto. Fechar o app também instala.
let updateReady = null;
let rendererBusy = false;
let frota = null; // agentes trabalhando seguram a atualização: reiniciar o app pararia todos
let preparo = null; // um agente sendo atualizado também: fechar no meio deixaria a instalação dele pela metade
let lastCheck = 0;
/**
 * Fechar (ou atualizar) com agentes da frota no meio do trabalho, ou um deles sendo atualizado: pergunta antes, uma vez só.
 * Devolve true quando já pode sair. Se precisa perguntar, devolve false na hora, e o "sim" da pessoa chama `seguir`.
 */
let saindo = false, perguntandoSaida = false;
function podeSair(seguir) {
  const n = frota?.emAndamento() ?? 0, troca = !!preparo?.atualizando();
  if (saindo || (!n && !troca) || VERIFICAR) return true;
  if (perguntandoSaida) return false;
  perguntandoSaida = true;
  const tarefas = n === 1 ? 'A Frota ainda está trabalhando numa tarefa.' : `A Frota ainda está trabalhando em ${n} tarefas.`;
  void protegida.perguntar({
    ...(troca ? { titulo: 'Um agente está sendo atualizado.', detalhe: `Fechar agora pode deixar a instalação dele pela metade. Espere um instante.${n ? `\n\n${tarefas}` : ''}`, janela: 'Agentes em dia' }
      : { titulo: tarefas, detalhe: 'Fechar o trama interrompe o trabalho. O que já foi feito fica guardado, e você continua depois na Frota.', janela: 'Frota do trama' }),
    sim: 'Fechar mesmo assim', nao: 'Voltar', icone: 'alert',
  }, mainWin).then((sim) => { perguntandoSaida = false; if (sim) { saindo = true; seguir(); } });
  return false;
}
function installUpdate() {
  if (!updater || !updateReady || !podeSair(installUpdate)) return;
  flush();
  try { fs.writeFileSync(UPDATING, 'app'); } catch { /* segue sem a marca */ }
  // Silencioso e abre o app de novo depois de instalar.
  setImmediate(() => updater.quitAndInstall(true, true));
}
ipcMain.on('update:busy', (_e, busy) => { rendererBusy = !!busy; });
function setupUpdater(win) {
  if (!app.isPackaged || VERIFICAR) return;
  try {
    ({ autoUpdater: updater } = require('electron-updater'));
  } catch { return; }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  const send = (status, extra = {}) => { if (!win.isDestroyed()) win.webContents.send('update:status', { status, ...extra }); };
  updater.on('checking-for-update', () => { if (!updateReady) send('checking'); });
  updater.on('update-available', (i) => send('downloading', { version: i.version }));
  updater.on('update-not-available', () => { if (!updateReady) send('latest'); });
  updater.on('download-progress', (p) => send('downloading', { percent: Math.round(p.percent) }));
  updater.on('update-downloaded', (i) => { updateReady = i.version; send('ready', { version: i.version }); });
  updater.on('error', (err) => { if (!updateReady) send('error', { message: String(err?.message ?? err).slice(0, 200) }); });
  const check = () => { lastCheck = Date.now(); updater.checkForUpdates().catch(() => {}); };
  setTimeout(check, 5000);
  setInterval(check, 60 * 60 * 1000);
  // Ao voltar para o app ou acordar o computador, procura de novo se faz mais de 20 min.
  win.on('focus', () => { if (Date.now() - lastCheck > 20 * 60 * 1000) check(); });
  powerMonitor.on('resume', () => setTimeout(check, 10000));
  setInterval(() => {
    if (updateReady && !rendererBusy && !frota?.emAndamento() && !preparo?.atualizando() && powerMonitor.getSystemIdleTime() >= 600) installUpdate();
  }, 60 * 1000);
}
ipcMain.handle('update:check', async () => {
  if (!updater) return { status: app.isPackaged ? 'error' : 'dev' };
  if (updateReady) return { status: 'ready', version: updateReady };
  lastCheck = Date.now();
  await updater.checkForUpdates().catch(() => {});
  return { status: 'checking' };
});
ipcMain.handle('update:install', () => installUpdate());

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
function askRenderer(tool, args, novelo, quem) {
  const win = mainWin;
  if (!win || win.isDestroyed()) return Promise.reject(new Error('A janela do trama não está aberta.'));
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    win.webContents.send('mcp:call', id, tool, args, novelo || '', typeof quem === 'string' ? quem.slice(0, 60) : '');
    setTimeout(() => { if (waiting.delete(id)) reject(new Error('O app não respondeu a tempo.')); }, novelo ? 30 * 60000 : 90000);
  });
}
function startMcpBridge() {
  const server = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.headers['x-trama-token'] !== mcpToken) { res.writeHead(403).end(); return; }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 5e6) req.destroy(); });
    req.on('end', async () => {
      try {
        const { tool, args, novelo, quem } = JSON.parse(body);
        // Token de novelo presente mas fora do formato é erro: nunca cai no modo sem trava.
        if (novelo != null && novelo !== '' && !(typeof novelo === 'string' && /^[a-f0-9]{32}$/.test(novelo))) throw new Error('Token de novelo inválido.');
        // Toda ligação manda um código desde a 0.47.1. Sem ele é um programa que ficou aberto com o servidor de antes da atualização.
        if (!novelo) throw new Error('Esta ligação é de uma versão antiga do trama e não funciona mais. Peça para a pessoa fechar e abrir de novo este programa (o Claude Desktop, por exemplo): ele volta a se ligar ao trama sozinho.');
        const result = await askRenderer(tool, args, novelo, quem);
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
const OVERLAY = {
  light: { color: '#00000000', symbolColor: '#0A0A0A', height: 48 },
  dark: { color: '#00000000', symbolColor: '#FAFAFA', height: 48 },
};
ipcMain.on('win:theme', (e, theme, puro) => {
  protegida.tema(theme, puro);
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win || process.platform === 'darwin') return;
  try { win.setTitleBarOverlay(OVERLAY[theme === 'dark' ? 'dark' : 'light']); } catch { /* janela sem overlay */ }
  win.setBackgroundColor(theme === 'dark' ? (puro ? '#000000' : '#0A0A0A') : (puro ? '#FFFFFF' : '#FAFAFA'));
});
ipcMain.on('win:theme', (_e, theme) => browser.tema(theme === 'dark'));
/* ---------- Navegador interno e gravação de tela ---------- */
const browser = require('./browser.cjs').setup({ FILES, explain: explainForBrowser, getMain: () => mainWin, overlay: (dark) => OVERLAY[dark ? 'dark' : 'light'] });
require('./agente.cjs').setup({ getMain: () => mainWin, sistema: async (id) => (await debugar.sistemas()).find((s) => s.id === id) ?? null });
require('./accounts.cjs').setup({ getMain: () => mainWin, openBrowser: (url) => browser.open(url) });
let nuvem = null;
const projeto = require('./projeto.cjs');
const pastas = projeto.setup({ getMain: () => mainWin, userData: DATA, remoto: () => nuvem?.remoto, copias: () => frota });
require('./devmap.cjs').setup({ getMain: () => mainWin, ensure: pastas.ensure, allow: pastas.allow });
const trocando = (agente) => !!preparo?.trocando(agente);
// Debug: visita as telas de um sistema em que a pessoa entrou e diz o que está quebrado (0.44).
const debugar = require('./debug.cjs').setup({ getMain: () => mainWin, DATA });
// APK Star: lê APKs e, com um aparelho já ligado, instala e abre. O programa em Rust só abre no primeiro uso.
require('./apk-star.cjs').setup({ getMain: () => mainWin, DATA });
const terminal = require('./terminal.cjs').setup({ getMain: () => mainWin, DATA, copia: (id) => frota.pasta(id), mexeu: (id) => frota.tocou(id), trocando, liberada: pastas.liberada });
// Frota: vários agentes ao mesmo tempo, cada um na sua cópia do projeto (0.41).
const perguntar = require('./pergunta.cjs').setup({ getMain: () => mainWin });
// Conexões da IA: Vercel, Supabase, Notion e as outras, ligadas uma vez, para o chat e a Frota (0.47).
const conexoes = require('./conexoes.cjs').setup({ getMain: () => mainWin, DATA, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k) });
frota = require('./frota.cjs').setup({ getMain: () => mainWin, DATA, terminal, ensure: pastas.ensure, soltar: pastas.soltar, trocando, perguntar, conexoes });
// Primeira abertura: prepara os agentes deste computador, traz o primeiro projeto e mantém os agentes em dia (0.41).
let conversas = null;
preparo = require('./preparo.cjs').setup({ getMain: () => mainWin, DATA, terminal, frota, conversas: { usando: (id) => conversas?.usando(id) ?? 0 } });
require('./comecar.cjs').setup({ getMain: () => mainWin, DATA, pastas, iniciar: frota.iniciar, gh: preparo.gh });
// O repositório de onde o projeto veio mudou? O trama olha sem tocar no projeto e atualiza com um clique (0.46).
require('./novidades.cjs').setup({ getMain: () => mainWin, DATA, pastas, nucleo: frota.nucleo, gh: preparo.gh, segredo: projeto.segredo });
// Sessões do Claude Code, Codex, Gemini, Cursor e Antigravity neste computador (só leitura, 0.29).
require('./sessoes.cjs').setup({ getMain: () => mainWin });
const github = require('./github.cjs').setup({ getMain: () => mainWin, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k) });
nuvem = require('./nuvem.cjs').setup({ getMain: () => mainWin, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k), github, helpers: { extOf: projeto.extOf, areaOf: projeto.areaOf, LANG: projeto.LANG } });
require('./notion.cjs').setup({ getMain: () => mainWin, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k) });
require('./n8n.cjs').setup({ getMain: () => mainWin, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k) });
require('./rede.cjs').setup({ getMain: () => mainWin, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k) });
  require('./sso.cjs').setup({ app, shell, getMain: () => mainWin, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k) });
require('./dados.cjs').setup({ getMain: () => mainWin, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k) });
conversas = require('./agents.cjs').setup({ getMain: () => mainWin, DATA, readSecrets: () => readKeys(), writeSecrets: (k) => writeKeys(k), mcpConfig: () => mcpConfig(), trocando, conexoes });
let chosenSource = null;
ipcMain.handle('rec:sources', async () => {
  const list = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 200 }, fetchWindowIcons: false });
  return list
    .filter((s) => s.name || s.id.startsWith('screen'))
    .map((s) => ({ id: s.id, name: s.id.startsWith('screen') ? (list.filter((x) => x.id.startsWith('screen')).length > 1 ? s.name : 'Tela inteira') : s.name, thumb: s.thumbnail.toDataURL(), screen: s.id.startsWith('screen') }));
});
ipcMain.handle('rec:choose', (_e, id) => { chosenSource = id; });

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#FAFAFA',
    show: false,
    autoHideMenuBar: true,
    // Sem barra de título do sistema: os botões de janela ficam sobre o app, na cor do tema.
    titleBarStyle: 'hidden',
    ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 14, y: 16 } } : { titleBarOverlay: OVERLAY.light }),
    // webviewTag: telas ao vivo embutidas no canvas (protegidas em browser.guardWebviews).
    // devTools: só fora do app instalado (no instalado, ninguém abre o console da tela principal).
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: true, devTools: !app.isPackaged, preload: path.join(__dirname, 'preload.cjs') },
  });
  mainWin = win; // antes de a página abrir: ela já fala com o programa ao carregar
  win.once('ready-to-show', () => win.show());
  // Testes: anota o que a política de conteúdo bloqueou (só fora do app instalado).
  if (!app.isPackaged && process.env.TRAMA_LOG_CSP) {
    win.webContents.on('console-message', (ev) => { const m = String(ev.message ?? ''); if (/Content Security Policy|Refused to/i.test(m)) try { fs.appendFileSync(process.env.TRAMA_LOG_CSP, m.slice(0, 400) + '\n'); } catch { /* */ } });
  }
  if (VERIFICAR) {
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      const ok = await win.webContents.executeJavaScript('document.querySelector("#root")?.children.length || 0').catch(() => 0);
      app.exit(ok > 0 ? 0 : 4);
    }, 2500));
    win.webContents.once('render-process-gone', () => app.exit(5));
    setTimeout(() => app.exit(6), 60000);
  }
  browser.guardWebviews(win);

  // Links externos abrem no navegador, não dentro do app.
  porta.trancarPagina(win.webContents, { shell, dev: DEV });

  if (DEV) win.loadURL(DEV);
  else win.loadFile(porta.PAGINA); // a porta do disco: index.html é a da web
  setupUpdater(win);
  // página recarregada (restaurar cópia, por exemplo) volta a saber se a memória está alta
  win.webContents.on('did-finish-load', () => { if (memoriaAltaAntes) win.webContents.send('memoria:alta', true); });
  saindo = false;
  win.on('close', (e) => { if (!podeSair(() => { if (!win.isDestroyed()) win.close(); })) e.preventDefault(); });
  win.on('closed', () => {
    if (mainWin === win) mainWin = null;
    // Fechar o app fecha também o navegador interno.
    for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.close();
  });
  return win;
}

/** Links e páginas que o Windows manda abrir quando o trama é o navegador padrão. */
function linkFromArgs(argv) {
  const args = argv.slice(1);
  for (const a of args) {
    if (/^https?:\/\//i.test(a)) return a;
    if (/\.html?$/i.test(a) && fs.existsSync(a)) return pathToFileURL(a).toString();
  }
  return args.includes('--navegador') ? 'https://www.google.com' : null;
}
app.on('second-instance', (_e, argv) => {
  const link = linkFromArgs(argv);
  if (link) { browser.open(link); return; }
  const win = mainWin;
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
ipcMain.handle('browser:makeDefault', async () => {
  // O Windows só deixa a própria pessoa escolher o navegador padrão: abrimos a tela certa já no trama.
  if (process.platform === 'win32') {
    await shell.openExternal('ms-settings:defaultapps?registeredAppUser=Trama').catch(() => shell.openExternal('ms-settings:defaultapps'));
    return 'settings';
  }
  const ok = app.setAsDefaultProtocolClient('http') && app.setAsDefaultProtocolClient('https');
  return ok ? 'ok' : 'fail';
});
app.whenReady().then(() => {
  protocol.handle('trama', async (req) => {
    const u = new URL(req.url);
    const file = path.join(FILES, path.basename(decodeURIComponent(u.pathname)));
    if (u.host !== 'arquivos' || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return new Response('Arquivo não encontrado', { status: 404 });
    const r = await net.fetch(pathToFileURL(file).toString(), { headers: req.headers });
    const headers = new Headers(r.headers);
    headers.set('Access-Control-Allow-Origin', '*');
    return new Response(r.body, { status: r.status, headers });
  });
  porta.trancarArquivos(session.defaultSession, { FILES });
  // Gravação: a tela/janela escolhida no seletor do app responde ao getDisplayMedia.
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, cb) => {
    const list = await desktopCapturer.getSources({ types: ['screen', 'window'] });
    const src = list.find((s) => s.id === chosenSource) ?? list.find((s) => s.id.startsWith('screen'));
    chosenSource = null;
    if (!src) return cb({});
    cb({ video: src, ...(process.platform === 'win32' ? { audio: 'loopback' } : {}) });
  });
  Menu.setApplicationMenu(null);
  if (!VERIFICAR) { backupDaily(); startMcpBridge(); }
  // As contas salvas antes da trava de cifra são gravadas de novo, uma vez, antes de qualquer página abrir.
  void require('./cifra-contas.cjs').cifrarContas().finally(() => {
    createWindow();
    app.on('activate', () => { if (!mainWin) createWindow(); });
    const link = linkFromArgs(process.argv);
    if (link) browser.open(link);
  });
});
// macOS: links abertos com o trama como navegador.
app.on('open-url', (e, url) => { e.preventDefault(); app.whenReady().then(() => browser.open(url)); });
// 0.40: vigia de memória. A cada minuto soma a memória de todos os processos do app (janela, conversas,
// telas ao vivo). Passou do limite: avisa a página, que põe as conversas paradas para dormir.
const totalMB = Math.round(os.totalmem() / 1048576);
let memoriaAltaAntes = false;
setInterval(() => {
  try {
    const usadoMB = Math.round(app.getAppMetrics().reduce((t, m) => t + (m.memory?.workingSetSize ?? 0), 0) / 1024);
    const alta = usadoMB > Math.max(900, totalMB * (totalMB <= 4096 ? 0.35 : 0.25));
    if (alta !== memoriaAltaAntes) { memoriaAltaAntes = alta; mainWin?.webContents.send('memoria:alta', alta); }
  } catch { /* sem métricas: segue */ }
}, 60_000).unref();
app.on('before-quit', (e) => {
  // a pessoa ainda pode voltar: nada é desligado antes da resposta (quem desliga usa "will-quit")
  if (!podeSair(() => app.quit())) { e.preventDefault(); return; }
  flush();
  try { fs.rmSync(MCP_INFO); } catch { /* já removido */ }
  // Atualização pronta instala ao fechar: avisa o servidor MCP para não segurar os arquivos.
  if (updateReady) try { fs.writeFileSync(UPDATING, 'app'); } catch { /* segue sem a marca */ }
});
app.on('will-quit', () => { saindo = true; }); // a saída pode ter duas etapas (terminal.cjs), e a segunda não pergunta de novo
app.on('window-all-closed', () => { flush(); if (process.platform !== 'darwin') app.quit(); });
