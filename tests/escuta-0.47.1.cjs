/**
 * O Debug entra e sai de uma sessão sem apagar a trava de rede que outra parte do trama pôs nela (0.47.1). Electron de verdade, site local.
 *   xvfb-run -a node_modules/.bin/electron --no-sandbox tests/escuta-0.47.1.cjs      TRAMA_RAIZ=<cópia> testa a janela do Debug daquela cópia
 */
const { app, BrowserWindow, session } = require('electron'), http = require('node:http'), path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-escuta-')), E = path.join(process.env.TRAMA_RAIZ || path.join(__dirname, '..'), 'electron'); app.setPath('userData', T);
const repartidor = fs.existsSync(path.join(E, 'escuta.cjs')) ? require(path.join(E, 'escuta.cjs')).assina : (s, _e, f) => s.webRequest.onBeforeRequest((d, r) => r(f(d) ?? {})); // na versão de antes não havia repartidor
const { janelaDe } = require(path.join(E, 'debug-janela.cjs')), erros = []; let n = 0; const igual = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${m}: veio ${JSON.stringify(a)}`); };
app.on('window-all-closed', () => {}); setTimeout(() => { console.error('demorou demais'); app.exit(1); }, 50_000).unref();
app.whenReady().then(async () => {
  const chegou = [], s = http.createServer((q, r) => { chegou.push(`${q.method} ${q.url}`); r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(q.url === '/' ? '<title>Painel</title><h1>Painel do sistema</h1><script>fetch("/barrado/da-tela").catch(()=>0);fetch("/api/apagar",{method:"DELETE"}).catch(()=>0);fetch("/api/ler").catch(()=>0)</script>' : 'oi'); });
  await new Promise((r) => { s.listen(0, '127.0.0.1', r); }); const base = `http://127.0.0.1:${s.address().port}`, ses = session.fromPartition('escuta-ensaio'), pede = (u) => ses.fetch(base + u).then(() => 'passou', () => 'barrou');
  repartidor(ses, 'onBeforeRequest', (d) => (/\/barrado\//.test(d.url) ? { cancel: true } : null));
  igual([await pede('/barrado/antes'), await pede('/livre')], ['barrou', 'passou'], 'a trava da outra parte vale');
  const j = janelaDe({ BrowserWindow, ses, origem: base, regras: () => ({}) }), v = await j.visitar(`${base}/`, { foto: false });
  igual([v.titulo, v.pedidos?.some((x) => x.nome === 'GET /api/ler' && x.status === 200), v.segurados?.map((x) => x.pedido)], ['Painel do sistema', true, ['DELETE /api/apagar']], 'o Debug visita, lê e segura o que apagaria');
  j.fechar(); await new Promise((r) => { setTimeout(r, 1900); }); // a trava do Debug sai um pouco depois da janela
  igual([await pede('/barrado/depois'), await pede('/livre')], ['barrou', 'passou'], 'o Debug saiu, e a trava da outra parte continua');
  igual(chegou.filter((x) => /barrado|DELETE/.test(x)), [], 'nada do que é barrado chegou ao site'); s.closeAllConnections(); s.close();
}).catch((e) => { erros.push(String(e.stack || e)); }).finally(() => { console.log(erros.length ? `escuta: ${erros.length} de ${n} falharam\n- ${erros.join('\n- ')}` : `escuta: ${n} conferências, tudo certo`); try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* no Windows o Electron ainda segura a pasta temporária */ } app.exit(erros.length ? 1 : 0); });
