/**
 * A porta da janela principal (0.47.1): quem fala com o programa, o que ela lê do disco e para onde ela vai.
 *
 * A janela principal abre de um arquivo (`file://`), e para o navegador todo arquivo do computador é "da mesma casa". Sem trava, um
 * quadro recebido leria o disco inteiro, e um endereço `file://servidor/x` entregaria a senha do Windows (o hash) a quem mandou o quadro.
 */
const path = require('node:path');
const { fileURLToPath, pathToFileURL } = require('node:url');
const { assina } = require('./escuta.cjs');

const PAGINA = path.join(__dirname, '..', 'dist', 'app.html');
/** O endereço da página em desenvolvimento. No app instalado ele não vale. */
const deCasa = (app) => (!app.isPackaged && process.env.ELECTRON_DEV_URL) || '';

/** Este endereço é a página do trama? Só ela pode ocupar a janela principal. */
function ehPagina(url, dev = '') {
  try {
    const u = new URL(url); if (dev) return u.origin === new URL(dev).origin;
    return u.protocol === 'file:' && !u.host && path.relative(fileURLToPath(u), PAGINA) === '';
  } catch { return false; }
}
/** O arquivo está dentro de uma destas pastas? Endereço com nome de servidor nunca está. */
function dentro(url, pastas) {
  try {
    const u = new URL(url); if (u.host) return false;
    const f = fileURLToPath(u); if (/^[\\/]{2}/.test(f)) return false;
    return pastas.some((p) => { const r = path.relative(p, f); return !!r && !r.startsWith('..') && !path.isAbsolute(r); });
  } catch { return false; }
}
/** Página só lê arquivo da pasta do app. O que o próprio programa busca (o `trama://`) sai sem página, e só da pasta dos arquivos enviados. */
function trancarArquivos(ses, { FILES }) {
  const doApp = [path.dirname(PAGINA), __dirname];
  assina(ses, 'onBeforeRequest', (d) => {
    const semPagina = d.webContentsId == null && !d.frame;
    return { cancel: /^file:/i.test(d.url) && !dentro(d.url, semPagina ? [FILES] : doApp) };
  });
}

/** Endereço que pode abrir fora do trama. O resto (file:, ms-settings:, um programa registrado no Windows…) não abre. */
function paraFora(url) { try { const u = new URL(String(url)); return /^(?:https?|mailto):$/.test(u.protocol) ? u.href : ''; } catch { return ''; } }
/** A janela principal não sai da página do trama. */
function trancarPagina(wc, { shell, dev = '' }) {
  const fora = (url) => { const x = paraFora(url); if (x) void shell.openExternal(x).catch(() => undefined); };
  wc.setWindowOpenHandler(({ url }) => { fora(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e) => { if (ehPagina(e.url, dev)) return; e.preventDefault(); fora(e.url); });
  wc.on('will-redirect', (e) => { if (e.isMainFrame && !ehPagina(e.url, dev)) e.preventDefault(); });
}

/* ---------- quem fala com o programa ---------- */
/** Portas de outras janelas (o navegador, a pergunta, os sites). Cada uma confere quem chama no arquivo dela. */
const DE_OUTRAS = /^(?:nav|cop|copiloto|permissoes|pergunta-segura|trama):/;
/** Quem chama é a janela principal, na página do trama, e não um quadro de dentro dela? */
function daPrincipal(e, win, dev = '') {
  const wc = win && !win.isDestroyed() ? win.webContents : null;
  return !!wc && e.sender === wc && !!e.senderFrame && e.senderFrame.parent === null && ehPagina(e.senderFrame.url, dev);
}
/**
 * Toda porta do programa só atende a janela principal, a não ser as de `DE_OUTRAS`. É feito uma vez só, antes de qualquer porta existir:
 * uma porta nova já nasce fechada, mesmo que quem a escreveu esqueça de conferir.
 */
function fecharPortas(ipcMain, { getMain, dev = '' }) {
  const { handle, on } = ipcMain, livre = (canal) => DE_OUTRAS.test(canal), eDela = (e) => daPrincipal(e, getMain(), dev);
  ipcMain.handle = (canal, f) => handle.call(ipcMain, canal, livre(canal) ? f : (e, ...a) => { if (!eDela(e)) throw new Error('Sem permissão.'); return f(e, ...a); });
  // quem espera resposta na hora (sendSync) travaria sem ela
  ipcMain.on = (canal, f) => on.call(ipcMain, canal, livre(canal) ? f : (e, ...a) => { if (!eDela(e)) { e.returnValue = null; return; } f(e, ...a); });
}

module.exports = { PAGINA, DE_OUTRAS, daPrincipal, deCasa, dentro, ehPagina, fecharPortas, paraFora, trancarArquivos, trancarPagina };
