/**
 * Um aviso curto do trama por cima de uma janela (0.47.1): a página ocupou a tela toda, ou prendeu o ponteiro, e a pessoa precisa saber como
 * sair. Fica alguns segundos e some. Mora numa camada fora da página: o site não a tira nem a imita por baixo.
 */
const FICA = 4500, LARG = 520, ALT = 44;
const postos = new WeakMap();
const e = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function avisar(win, texto) {
  const { WebContentsView } = require('electron'); if (!win || win.isDestroyed?.() || !win.contentView || !WebContentsView) return;
  postos.get(win)?.();
  const view = new WebContentsView({ webPreferences: { partition: 'trama-pergunta', sandbox: true, contextIsolation: true, javascript: false, transparent: true } }), wc = view.webContents;
  const caber = () => { const { width } = win.getContentBounds(), w = Math.min(LARG, width - 24); view.setBounds({ x: Math.round((width - w) / 2), y: 18, width: w, height: ALT }); };
  // quem entra em tela cheia desenha por cima logo depois: o aviso volta para a frente
  const olha = setInterval(() => { if (win.contentView.children.at(-1) !== view) win.contentView.addChildView(view); caber(); }, 250);
  const tira = () => { clearTimeout(fim); clearInterval(olha); postos.delete(win); win.removeListener('closed', tira); if (!win.isDestroyed()) win.contentView.removeChildView(view); if (!wc.isDestroyed()) wc.close(); };
  const fim = setTimeout(tira, FICA); postos.set(win, tira); win.once('closed', tira);
  view.setBackgroundColor('#00000000'); win.contentView.addChildView(view); caber();
  wc.setWindowOpenHandler(() => ({ action: 'deny' })); wc.on('will-navigate', (x) => x.preventDefault());
  void wc.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><meta charset="utf-8"><title>aviso do trama</title><body style="margin:0;height:100vh;display:grid;place-items:center;overflow:hidden;background:transparent"><div style="max-width:100%;box-sizing:border-box;padding:10px 18px;border-radius:22px;background:#0A0A0A;color:#FAFAFA;font:600 13.5px/20px system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${e(texto)}</div>`)}`).catch(() => {});
}
module.exports = { avisar };
