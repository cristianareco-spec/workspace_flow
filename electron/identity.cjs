// Identidade do navegador do Trama: ele é um Chromium completo e se apresenta como um navegador comum.
//
// - Tira "Electron/…" e "trama/…" do user agent em todas as abas e cards (o Google, bancos e outros
//   sites recusam navegadores que se anunciam como "app embutido").
// - Na página de login do Google, usa a identidade de um Firefox atual (cabeçalho e JavaScript iguais),
//   o caminho que o Google aceita para navegadores fora da lista dele. A senha continua indo só para
//   a página oficial do Google; o Trama não lê nem guarda nada (veja accounts.cjs).
const { app, session } = require('electron');
const path = require('node:path');

const GOOGLE_LOGIN = new Set(['accounts.google.com', 'accounts.youtube.com']);
const URLS = [...GOOGLE_LOGIN].map((h) => `https://${h}/*`);

/** Firefox recente: a versão acompanha o calendário de lançamentos (uma a cada 4 semanas desde a 128). */
function firefoxUA() {
  const v = Math.max(140, 128 + Math.floor((Date.now() - Date.UTC(2024, 6, 9)) / (28 * 864e5)) - 1);
  const os = process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10.15' : process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64' : 'X11; Linux x86_64';
  return `Mozilla/5.0 (${os}; rv:${v}.0) Gecko/20100101 Firefox/${v}.0`;
}
const cleanUA = (ua) => ua.replace(/\s(Electron|trama|Trama)\/\S+/g, '');

const done = new WeakSet();
/** Aplica a identidade numa sessão (uma vez). */
function apply(ses) {
  if (done.has(ses)) return;
  done.add(ses);
  ses.setUserAgent(cleanUA(ses.getUserAgent()));
  const ff = firefoxUA();
  ses.webRequest.onBeforeSendHeaders({ urls: URLS }, (d, cb) => {
    const h = {};
    for (const [k, v] of Object.entries(d.requestHeaders)) if (!/^sec-ch-ua/i.test(k)) h[k] = v;
    h['User-Agent'] = ff;
    cb({ requestHeaders: h });
  });
  // O JavaScript da página de login vê o mesmo navegador que o cabeçalho.
  const file = path.join(__dirname, 'identity-preload.cjs');
  if (typeof ses.registerPreloadScript === 'function') ses.registerPreloadScript({ type: 'frame', filePath: file });
  else ses.setPreloads([...ses.getPreloads(), file]);
}

function setup(partition) {
  app.userAgentFallback = cleanUA(app.userAgentFallback);
  app.whenReady().then(() => {
    apply(session.fromPartition(partition));
    // A janela principal só precisa do user agent limpo.
    const d = session.defaultSession; d.setUserAgent(cleanUA(d.getUserAgent()));
  });
}

module.exports = { setup, apply, firefoxUA, cleanUA, GOOGLE_LOGIN };
