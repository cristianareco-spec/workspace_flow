// Lê (ou grava) os cookies de uma sessão do app, num Electron à parte. Usado por tests/contas-cifradas-0.44.mjs.
// MODO=ler|gravar  DADOS=<pasta de dados>  SESSAO=<partição>  COOKIES=<json, para gravar>  SAIDA=<arquivo do resultado>
const { app, session, WebContentsView } = require('electron'), fs = require('node:fs');
app.setPath('userData', process.env.DADOS); app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  try {
    const p = process.env.SESSAO, s = session.fromPartition(p), v = new WebContentsView({ webPreferences: { partition: p, sandbox: true, contextIsolation: true } }), wc = v.webContents;
    await wc.loadURL('about:blank'); wc.debugger.attach('1.3');
    if (process.env.MODO === 'gravar') await wc.debugger.sendCommand('Network.setCookies', { cookies: JSON.parse(fs.readFileSync(process.env.COOKIES, 'utf8')) });
    const { cookies } = await wc.debugger.sendCommand('Network.getAllCookies'); await s.cookies.flushStore();
    fs.writeFileSync(process.env.SAIDA, JSON.stringify(cookies)); setTimeout(() => app.exit(0), 500);
  } catch (e) { console.error(e); app.exit(1); }
});
