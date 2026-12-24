// Roda dentro do Electron (tests/telas-camera-0.43.mjs): a câmera de verdade dos retratos contra dois servidores deste
// computador. Um é "o projeto" (localhost). O outro faz o papel de um site de fora: atende em 127.0.0.2, que a regra dos
// retratos não aceita, e anota todo pedido que recebe. Assim dá para provar, sem internet, que a janela nunca vai até lá.
const { app, BrowserWindow, nativeImage } = require('electron');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const R = require('../../electron/retratos.cjs');
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? '';
const SAIDA = arg('saida'), FOTOS = arg('fotos');

const pag = (cor, corpo = '') => `<!doctype html><html><head><meta charset="utf-8"><title>${cor}</title><style>html,body{margin:0;height:100%;background:${cor}}</style></head><body>${corpo}</body></html>`;
const ANIMADA = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#c00000}
#a{position:fixed;left:0;top:0;width:50%;height:50%;background:#0000ff;opacity:0;animation:some .4s forwards}@keyframes some{to{opacity:1}}
#b{position:fixed;right:0;top:0;width:50%;height:50%;background:#ffff00;opacity:0;transition:opacity .3s}</style></head><body><div id="a"></div><div id="b"></div>
<script>let n = 0; (function t() { if (++n === 20) { document.body.style.background = '#00aa00'; document.getElementById('b').style.opacity = 1; } requestAnimationFrame(t); })();</script></body></html>`;

function servidores() {
  const pedidosFora = [];
  const fora = http.createServer((q, r) => { pedidosFora.push(q.url); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(pag('#000000')); });
  let urlFora = '';
  const projeto = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), t = (c, s, h = {}) => { r.writeHead(c, { 'content-type': 'text/html; charset=utf-8', ...h }); r.end(s); };
    switch (u.pathname) {
      case '/': return t(200, pag('#c0392b'));
      case '/azul': return t(200, pag('#1f4fd1'));
      // caixas de aviso, janela nova, permissões: nada disso pode segurar nem aparecer
      case '/barulhenta': return t(200, pag('#1e8449', '<script>alert("oi"); confirm("?"); prompt("?"); window.open("/azul"); try { Notification.requestPermission(); navigator.geolocation.getCurrentPosition(() => {}, () => {}); navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {}); } catch (e) {} window.onbeforeunload = () => "fica";</script>'));
      case '/entra': return t(302, '', { location: '/azul' });
      case '/entra-js': return t(200, pag('#444444', '<script>location.href = "/azul"</script>'));
      case '/fora': return t(302, '', { location: `${urlFora}/login` });
      case '/fora-js': return t(200, pag('#555555', `<script>location.href = ${JSON.stringify(`${urlFora}/x`)}</script>`));
      case '/fora-depois': return t(200, pag('#777777', `<script>setTimeout(() => { location.href = ${JSON.stringify(`${urlFora}/tarde`)}; }, 250)</script>`));
      case '/fora-meta': return t(200, `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=${urlFora}/meta"><style>html,body{margin:0;height:100%;background:#999999}</style></head><body></body></html>`);
      case '/fora-form': return t(200, pag('#666666', `<form id="f" method="post" action="${urlFora}/form"><input name="a" value="1"></form><script>document.getElementById("f").submit()</script>`));
      case '/quadro': return t(200, pag('#d35400', `<iframe src="${urlFora}/embutido" width="300" height="200"></iframe>`));
      case '/quadro-topo': return t(200, pag('#d35401', `<iframe srcdoc="&lt;script&gt;top.location.href = '${urlFora}/topo'&lt;/script&gt;" width="300" height="200"></iframe>`));
      case '/lenta': return t(200, pag('#8e44ad', '<img src="/nunca.png">'));
      case '/nunca.png': return undefined; // nunca responde
      case '/baixa': r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="x.bin"' }); return r.end('abc');
      case '/animada': return t(200, ANIMADA);
      default: return t(404, pag('#222222'));
    }
  });
  const ouve = (s, host) => new Promise((ok, falha) => { s.once('error', falha); s.listen(0, host, ok); });
  return { projeto, fora, pedidosFora, ouve, porFora: (u) => { urlFora = u; } };
}

const ponto = (jpg, fx, fy) => { const im = nativeImage.createFromBuffer(jpg), s = im.getSize(), b = im.toBitmap(), i = (Math.floor(s.height * fy) * s.width + Math.floor(s.width * fx)) * 4; return { w: s.width, h: s.height, rgb: [b[i + 2], b[i + 1], b[i]] }; };

app.on('window-all-closed', () => { /* a câmera fecha a janela dela; o ensaio é quem encerra o app */ });
app.whenReady().then(async () => {
  const out = { casos: {}, viu: [] }, S = servidores();
  try {
    await S.ouve(S.projeto, '127.0.0.1');
    try { await S.ouve(S.fora, '127.0.0.2'); S.porFora(`http://127.0.0.2:${S.fora.address().port}`); } catch (e) { out.semFora = String(e.message); }
    const base = `http://localhost:${S.projeto.address().port}`, cam = R.cameraDe({ BrowserWindow });
    // de olho nas janelas enquanto as fotos são tiradas: nenhuma pode aparecer, nem ganhar o foco
    const olho = setInterval(() => { for (const w of BrowserWindow.getAllWindows()) { if (w.isVisible() || w.isFocused()) out.viu.push(w.webContents.getURL()); out.calada = (out.calada ?? true) && R.calada(w.webContents); } out.maisJanelas = Math.max(out.maisJanelas ?? 0, BrowserWindow.getAllWindows().length); }, 40);
    for (const rota of ['/', '/azul', '/barulhenta', '/entra', '/entra-js', '/fora', '/fora-js', '/fora-depois', '/fora-meta', '/fora-form', '/quadro', '/quadro-topo', '/nao-existe', '/baixa', '/animada', '/lenta', '/#topo', '/']) {
      const t0 = Date.now(), nome = `${rota}${out.casos[rota] ? ' de novo' : ''}`;
      // sem um clique o próprio navegador barra a janela nova. Aqui o pedido vai como se viesse de um clique: quem barra é a câmera
      const clique = rota === '/lenta' ? setTimeout(() => { BrowserWindow.getAllWindows()[0]?.webContents.executeJavaScript('window.open("/azul"); 1', true).then(() => { out.pediuJanela = true; }, () => undefined); }, 1500) : null;
      try {
        const r = await cam.tirar(base + rota);
        out.casos[nome] = { ms: Date.now() - t0, foto: !!r.jpg, ...(r.jpg ? { centro: ponto(r.jpg, 0.75, 0.75), a: ponto(r.jpg, 0.25, 0.25).rgb, b: ponto(r.jpg, 0.75, 0.25).rgb } : {}), foi: r.foi, fora: r.fora, status: r.status, marca: r.marca?.length, chaves: Object.keys(r).sort() };
        if (r.jpg && FOTOS) fs.writeFileSync(path.join(FOTOS, `${rota.replace(/[^a-z-]/g, '') || 'inicio'}.jpg`), r.jpg);
      } catch (e) { out.casos[nome] = { ms: Date.now() - t0, erro: String(e?.message ?? e), calado: !!e?.calado }; }
      clearTimeout(clique);
    }
    try { await cam.tirar('https://example.com/'); out.naoLocal = 'abriu'; } catch (e) { out.naoLocal = String(e.message); }
    // o projeto parou: o erro vem calado, para a fila desistir das outras telas
    await new Promise((ok) => { S.projeto.close(ok); S.projeto.closeAllConnections?.(); });
    try { await cam.tirar(base + '/'); out.desligado = 'abriu'; } catch (e) { out.desligado = { erro: String(e.message), calado: !!e.calado }; }
    clearInterval(olho);
    out.noFim = BrowserWindow.getAllWindows().map((w) => w.webContents.getURL());
    cam.fechar(); out.depoisDeFechar = BrowserWindow.getAllWindows().length;
    out.pedidosFora = S.pedidosFora;
    S.fora.close(); S.fora.closeAllConnections?.();
  } catch (e) { out.quebrou = String(e?.stack ?? e); }
  fs.writeFileSync(SAIDA, JSON.stringify(out, null, 1));
  app.exit(0);
});
