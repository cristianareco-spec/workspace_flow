/**
 * Um "GitHub" de mentira neste computador: o Git de verdade atendendo por https (0.46), para os testes das novidades do repositório.
 * O trama só fala com repositórios por https ou ssh, e assim o teste não precisa afrouxar essa regra.
 *   const s = await servidorGit(pastaDosRepositorios); s.url('loja.git'); s.pedidos; s.fechado = true (pede senha); await s.fecha();
 * O certificado é feito na hora e vale um dia. Quem fala com ele precisa de GIT_SSL_NO_VERIFY=1 no ambiente (só o teste põe).
 */
const https = require('node:https'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync, spawn } = require('node:child_process');

/** O openssl está no PATH do Linux e do Mac. No Windows, também vem junto com o Git. */
function certificado() {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-cert-')), k = path.join(T, 'k.pem'), c = path.join(T, 'c.pem'), casos = ['openssl'];
  if (process.platform === 'win32') casos.push(path.resolve(execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim(), '../../../usr/bin/openssl.exe'));
  try {
    for (const [i, x] of casos.entries()) {
      try { execFileSync(x, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', k, '-out', c, '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'], { stdio: 'ignore' }); break; }
      catch (e) { if (i === casos.length - 1) throw e; }
    }
    return { key: fs.readFileSync(k), cert: fs.readFileSync(c) };
  } finally { fs.rmSync(T, { recursive: true, force: true }); }
}

async function servidorGit(raiz) {
  const s = { pedidos: 0, fechado: false }, abertos = new Set();
  const srv = https.createServer(certificado(), (q, r) => {
    s.pedidos++; const u = new URL(q.url, 'https://localhost');
    if (s.fechado) { r.writeHead(401, { 'www-authenticate': 'Basic realm="loja"' }); r.end(); return; }
    const p = spawn('git', ['http-backend'], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, GIT_PROJECT_ROOT: raiz, GIT_HTTP_EXPORT_ALL: '1', REQUEST_METHOD: q.method, PATH_INFO: decodeURIComponent(u.pathname), QUERY_STRING: u.search.slice(1), CONTENT_TYPE: q.headers['content-type'] ?? '', ...(q.headers['content-length'] ? { CONTENT_LENGTH: q.headers['content-length'] } : {}), ...(q.headers['content-encoding'] ? { HTTP_CONTENT_ENCODING: q.headers['content-encoding'] } : {}), GIT_PROTOCOL: q.headers['git-protocol'] ?? '' } });
    abertos.add(p); p.on('close', () => abertos.delete(p)); p.on('error', () => { r.writeHead(500); r.end(); }); p.stdin.on('error', () => { /* o Git fechou a entrada antes */ }); q.pipe(p.stdin);
    let topo = Buffer.alloc(0), foi = false;
    p.stdout.on('data', (b) => {
      if (foi) { r.write(b); return; }
      topo = Buffer.concat([topo, b]); const fim = topo.indexOf('\r\n\r\n'); if (fim < 0) return;
      foi = true; let cod = 200; const h = {}; for (const l of topo.subarray(0, fim).toString('latin1').split('\r\n')) { const i = l.indexOf(':'), k = l.slice(0, i).trim(), v = l.slice(i + 1).trim(); if (/^status$/i.test(k)) cod = Number.parseInt(v, 10); else h[k] = v; }
      r.writeHead(cod, h); r.write(topo.subarray(fim + 4));
    });
    p.stdout.on('end', () => { if (!foi) r.writeHead(500); r.end(); });
  });
  await new Promise((ok) => { srv.listen(0, '127.0.0.1', ok); }); const porta = srv.address().port;
  return Object.assign(s, { porta, url: (nome) => `https://localhost:${porta}/${nome}`, fecha: () => new Promise((ok) => { for (const p of abertos) p.kill(); srv.close(() => ok()); srv.closeAllConnections(); }) });
}
module.exports = { servidorGit };
