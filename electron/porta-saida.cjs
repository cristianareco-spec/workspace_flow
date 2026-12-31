/**
 * A porta de saída das páginas em que o trama não confia (0.47.1): o arquivo com internet e a página que a IA lê.
 *
 * WebRTC, WebTransport e a ligação adiantada (`preconnect`) não passam pela escuta de rede do Electron, e iriam direto à rede da casa ou
 * da empresa. Aqui a sessão inteira sai por um servidor deste computador, e nada mais: ele confere o endereço de cada ligação. O nome é
 * procurado uma vez, conferido, e a ligação vai para o endereço conferido: ele não troca no meio.
 */
const http = require('node:http'), net = require('node:net');
const { session } = require('electron');
const { ipInterno, levaParaDentro } = require('./endereco.cjs');

/** Vazia, com a rede do sistema: só diz por onde se sai e que endereço um nome tem. */
const saida = () => session.fromPartition('trama-saida');
const semColchete = (h) => h.replace(/^\[|\]$/g, '');
const EMPRESA = /^PROXY (.+):(\d+)$/i, via = async (href) => (await saida().resolveProxy(href)).split(';')[0].trim();
let pediuSenha = false;
/** A saída da empresa pede a senha da pessoa, ou é de um tipo que esta porta não fala? Quem sabe responder a ela é só o próprio Chromium. */
async function serve(href) { const v = await via(href); return /^DIRECT$/i.test(v) || (EMPRESA.test(v) && !pediuSenha); }

/** Para onde ligar. `livre`: a pessoa liberou este endereço, e ele pode ser daqui de dentro. */
async function rumo(u, livre) {
  if (!livre && await levaParaDentro(saida(), u.href) !== false) throw new Error('rede de dentro');
  const v = await via(u.href), e = EMPRESA.exec(v); if (e) return { empresa: true, host: semColchete(e[1]), port: Number(e[2]) };
  if (!/^DIRECT$/i.test(v)) throw new Error('saída que o trama não conhece');
  const host = semColchete(u.hostname), casas = net.isIP(host) ? [{ address: host, family: net.isIP(host) }] : (await saida().resolveHost(host)).endpoints.map((x) => ({ address: x.address, family: net.isIP(x.address) }));
  if (!casas.length || (!livre && casas.some((x) => ipInterno(x.address)))) throw new Error('rede de dentro');
  return { empresa: false, host, port: Number(u.port) || (u.protocol === 'http:' ? 80 : 443), lookup: (_h, o, f) => (o.all ? f(null, casas) : f(null, casas[0].address, casas[0].family)) };
}
const recusou = (codigo) => { if (codigo === 407) pediuSenha = true; };

/** https, wss e tudo o que pede um cano direto. */
async function cano(regra, alvo, de, resto) {
  const u = new URL(`https://${alvo}`), qual = regra(u); if (!qual) throw new Error('fora da regra');
  const r = await rumo(u, qual === 'livre'), la = net.connect(r); de.once('close', () => la.destroy());
  await new Promise((ok, nao) => {
    la.once('error', nao); la.once('close', () => nao(new Error('caiu'))); if (!r.empresa) { la.once('connect', ok); return; }
    const onde = `${u.hostname}:${Number(u.port) || 443}`; let veio = Buffer.alloc(0); la.write(`CONNECT ${onde} HTTP/1.1\r\nHost: ${onde}\r\n\r\n`);
    const le = (p) => {
      veio = Buffer.concat([veio, p]); const fim = veio.indexOf('\r\n\r\n'); if (fim < 0 && veio.length < 16384) return;
      la.off('data', le); la.pause(); const codigo = Number(/^HTTP\/1\.\d (\d{3})/.exec(veio.toString('latin1'))?.[1]); if (fim < 0 || codigo !== 200) { recusou(codigo); nao(new Error('a saída recusou')); return; }
      if (veio.length > fim + 4) la.unshift(veio.subarray(fim + 4)); ok();
    }; la.on('data', le);
  }).catch((e) => { la.destroy(); throw e; });
  la.on('error', () => de.destroy()); la.on('close', () => de.destroy()); if (de.destroyed) { la.destroy(); return; }
  de.write('HTTP/1.1 200 OK\r\n\r\n'); if (resto.length) la.write(resto); de.pipe(la); la.pipe(de);
}
/** http: um pedido de cada vez, cada um conferido. */
async function simples(regra, q, s) {
  const u = new URL(q.url), qual = u.protocol === 'http:' && regra(u); if (!qual) throw new Error('fora da regra');
  const r = await rumo(u, qual === 'livre'), cabecas = []; for (let i = 0; i < q.rawHeaders.length; i += 2) if (!/^(?:proxy-.*|connection|keep-alive)$/i.test(q.rawHeaders[i])) cabecas.push(q.rawHeaders[i], q.rawHeaders[i + 1]);
  const vai = http.request({ ...r, agent: false, method: q.method, path: r.empresa ? u.href : u.pathname + u.search, headers: cabecas, setHost: false });
  vai.on('response', (x) => { if (r.empresa && x.statusCode === 407) { recusou(407); x.resume(); s.destroy(); return; } const h = []; for (let i = 0; i < x.rawHeaders.length; i += 2) if (!/^(?:proxy-.*|connection|keep-alive)$/i.test(x.rawHeaders[i])) h.push(x.rawHeaders[i], x.rawHeaders[i + 1]); s.writeHead(x.statusCode, x.statusMessage, h); s.flushHeaders(); x.on('error', () => s.destroy()); x.pipe(s); });
  vai.on('error', () => s.destroy()); s.on('error', () => vai.destroy()); s.on('close', () => vai.destroy()); q.pipe(vai);
}

const portas = new Map(); // regra → porta
const abre = (regra) => {
  if (!portas.has(regra)) portas.set(regra, new Promise((ok, nao) => {
    const srv = http.createServer((q, s) => { simples(regra, q, s).catch(() => { s.statusCode = 403; s.end(); }); });
    srv.on('connect', (q, de, resto) => { de.on('error', () => de.destroy()); cano(regra, q.url, de, resto).catch(() => de.end('HTTP/1.1 403 Forbidden\r\n\r\n')); });
    srv.on('error', nao); srv.listen(0, '127.0.0.1', () => { srv.unref(); ok(srv.address().port); });
  }).catch((e) => { portas.delete(regra); throw e; }));
  return portas.get(regra);
};
const FECHADA = '127.0.0.1:9'; // ninguém atende
/** A sessão só sai pela porta. `regra(URL)` diz 'publico' (só a internet), 'livre' (a pessoa liberou este) ou ''. Sem regra, ela não sai. */
async function prende(ses, regra) {
  // uma saída só para tudo: com uma por tipo, o Chromium manda a conexão ao vivo (ws) pela que sobra
  await ses.setProxy({ mode: 'fixed_servers', proxyRules: regra ? `127.0.0.1:${await abre(regra)}` : FECHADA, proxyBypassRules: '<-loopback>' });
}
module.exports = { prende, saida, serve };
