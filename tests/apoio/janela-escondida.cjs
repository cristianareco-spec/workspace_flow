// O ensaio de tests/janela-escondida-0.45.mjs, dentro do Electron: as janelas que ninguém vê, num monitor menor que elas.
const { app, BrowserWindow, ipcMain, nativeImage, screen, session } = require('electron');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const eu = path.join(__dirname, '..', '..', 'electron'), SAIDA = process.argv.find((a) => a.startsWith('--saida=')).slice(8);
/** Verde: a página tem a largura de um computador. Vermelho: ela mostrou o desenho de tela menor. */
const PAGINA = '<!doctype html><title>Loja</title><style>html,body{margin:0;height:100%;background:#1e8e3e}body{padding:1px;box-sizing:border-box}@media (max-width:1279px){html,body{background:#c0392b}}</style><body><h1>Pedidos da loja</h1><p>Lista de pedidos de hoje.</p><button>Novo pedido</button>';
const ve = (b) => { const im = Buffer.isBuffer(b) ? nativeImage.createFromBuffer(b) : nativeImage.createFromDataURL(b), s = im.getSize(), p = im.toBitmap(), i = (Math.floor(s.height * 0.8) * s.width + Math.floor(s.width * 0.8)) * 4; return { w: s.width, h: s.height, larga: p[i + 1] > p[i + 2] }; };
app.on('window-all-closed', () => undefined);
app.whenReady().then(async () => {
  const d = screen.getPrimaryDisplay(), o = { monitor: d.size, livre: d.workAreaSize, zoom: d.scaleFactor }, s = http.createServer((_q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(PAGINA); });
  const caso = async (nome, f) => { try { o[nome] = await f(); } catch (e) { o[nome] = { erro: String(e?.stack ?? e).slice(0, 500) }; } };
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); const base = `http://localhost:${s.address().port}`;
  await caso('retrato', async () => { const cam = require(path.join(eu, 'retratos.cjs')).cameraDe({ BrowserWindow }), r = await cam.tirar(`${base}/`); cam.fechar(); return ve(r.jpg); });
  await caso('debug', async () => { const j = require(path.join(eu, 'debug-janela.cjs')).janelaDe({ BrowserWindow, ses: session.fromPartition('ensaio-debug'), origem: base, regras: () => ({}) }), r = await j.visitar(`${base}/`); j.fechar(); return { ...ve(r.mini), larg: r.olhar.larg, alt: r.olhar.alt }; });
  await caso('navegador', async () => {
    const main = new BrowserWindow({ show: false, width: 500, height: 400 }); require(path.join(eu, 'browser.cjs')).setup({ FILES: path.dirname(SAIDA), getMain: () => main });
    const chama = (canal, x) => ipcMain._invokeHandlers.get(canal)({ sender: main.webContents, senderFrame: main.webContents.mainFrame }, x), arquivo = (x) => ve(fs.readFileSync(path.join(path.dirname(SAIDA), decodeURIComponent(x.file.split('/').pop()))));
    const a = await chama('browser:capture', { url: `${base}/`, origem: base }), b = await chama('browser:read', { url: `${base}/`, origem: base }); main.destroy(); return { captura: arquivo(a), leitura: arquivo(b) };
  });
  s.close(); s.closeAllConnections?.(); fs.writeFileSync(SAIDA, JSON.stringify(o)); app.exit(0);
}).catch((e) => { fs.writeFileSync(SAIDA, JSON.stringify({ quebrou: String(e?.stack ?? e) })); app.exit(1); });
