// Teste da rede da empresa (0.33) dentro do Electron de verdade, com servidores locais.
// Uso: xvfb-run -a npx electron tests/rede-0.33/main.cjs   (imprime JSON e sai com 0 se tudo passou)
const { app, session, ipcMain } = require('electron');
const https = require('node:https');
const http = require('node:http');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

app.commandLine.appendSwitch('host-resolver-rules', 'MAP sistema.empresa.test 127.0.0.1, MAP outro.empresa.test 127.0.0.1, MAP login.cloudflareaccess.com 127.0.0.1, MAP ruim.empresa.test 127.0.0.1');
app.disableHardwareAcceleration();
const r = { checks: {}, falhas: [] };
const ok = (nome, cond, extra) => { r.checks[nome] = !!cond; if (!cond) r.falhas.push(extra ? `${nome}: ${extra}` : nome); };

app.whenReady().then(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rede-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=empresa.test',
    '-addext', 'subjectAltName=DNS:sistema.empresa.test,DNS:outro.empresa.test,DNS:login.cloudflareaccess.com,DNS:ruim.empresa.test',
    '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem')], { stdio: 'ignore' });
  const cert = fs.readFileSync(path.join(dir, 'c.pem'));
  const vistos = [];
  let porta = 0;
  const srv = https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert }, (q, s) => {
    vistos.push({ host: q.headers.host.split(':')[0], porta: q.socket.localPort, url: q.url, cookie: q.headers.cookie || '', id: q.headers['cf-access-client-id'] || '', sec: q.headers['cf-access-client-secret'] || '' });
    if (q.url === '/vai-para-outro') { s.writeHead(302, { location: `https://outro.empresa.test:${porta}/destino` }); return s.end(); }
    if (q.url === '/cookie') { s.writeHead(200, { 'set-cookie': 'CF_Authorization=abc; Path=/; Secure' }); return s.end('ok'); }
    if (q.url === '/protegido') { s.writeHead(302, { location: `https://login.cloudflareaccess.com:${porta}/cdn-cgi/access/login` }); return s.end(); }
    s.end('ok');
  });
  await new Promise((res) => srv.listen(0, '127.0.0.1', res)); porta = srv.address().port;
  const srv2 = https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert }, srv.listeners('request')[0]);
  await new Promise((res) => srv2.listen(0, '127.0.0.1', res));
  // API do Claude de mentira: confere que o SDK oficial funciona pela rede da empresa (com e sem streaming).
  const claudeVistos = [];
  const srvIA = http.createServer((q, s) => {
    let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => {
      claudeVistos.push(q.url);
      if (q.url.startsWith('/v1/models')) { s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ data: [{ id: 'modelo-a', type: 'model' }], has_more: false, first_id: 'modelo-a', last_id: 'modelo-a' })); }
      const corpo = JSON.parse(b || '{}');
      const msg = { id: 'msg_1', type: 'message', role: 'assistant', model: 'm', content: [{ type: 'text', text: 'oi' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
      if (!corpo.stream) { s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify(msg)); }
      s.writeHead(200, { 'content-type': 'text/event-stream' });
      const ev = (t, d) => s.write(`event: ${t}\ndata: ${JSON.stringify({ type: t, ...d })}\n\n`);
      ev('message_start', { message: { ...msg, content: [] } });
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
      ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'oi pela ' } });
      ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'rede' } });
      ev('content_block_stop', { index: 0 });
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 2 } });
      ev('message_stop', {});
      s.end();
    });
  });
  await new Promise((res) => srvIA.listen(0, '127.0.0.1', res));
  const vistosHttp = [];
  const srvHttp = http.createServer((q, s) => { vistosHttp.push(q.headers['cf-access-client-id'] || ''); s.end('ok'); });
  await new Promise((res) => srvHttp.listen(0, '127.0.0.1', res));

  // Só para o teste: sem proxy do ambiente e confiando apenas no certificado gerado agora.
  const ses = session.fromPartition('trama-rede');
  await ses.setProxy({ mode: 'direct' });
  const digital = new crypto.X509Certificate(cert).fingerprint256;
  ses.setCertificateVerifyProc((p, cb) => {
    let fp = ''; try { fp = new crypto.X509Certificate(p.certificate.data).fingerprint256; } catch { /* */ }
    cb(fp === digital ? 0 : -2);
  });

  let cofre = {};
  const janela = { webContents: { id: 'principal' } };
  const rede = require('../../electron/rede.cjs');
  rede.setup({ getMain: () => janela, readSecrets: () => cofre, writeSecrets: (k) => { cofre = k; } });
  const h = (canal) => ipcMain._invokeHandlers?.get(canal);
  const chamar = (canal, sender, ...a) => h(canal)({ sender }, ...a);

  const ID = 'abc123def456.access', SEG = 'segredo-super-secreto-987654321';
  // IPC: só a janela principal
  let recusou = false; try { await chamar('rede:salvarAcesso', { id: 'estranho' }, 'sistema.empresa.test', ID, SEG); } catch { recusou = true; }
  ok('ipcRecusaRemetenteEstranho', recusou && !cofre.acesso);
  let invalido = false; try { await chamar('rede:salvarAcesso', janela.webContents, 'x.cloudflareaccess.com', ID, SEG); } catch { invalido = true; }
  ok('recusaEnderecoDoLoginAccess', invalido);
  const st = await chamar('rede:salvarAcesso', janela.webContents, `https://Sistema.Empresa.test:${porta}/qualquer`, ID, SEG);
  ok('salvouNoCofre', cofre.acesso?.[0]?.host === `sistema.empresa.test:${porta}` && cofre.acesso[0].segredo === SEG, JSON.stringify(cofre.acesso));
  ok('statusSemSegredo', !JSON.stringify(st).includes(SEG) && !JSON.stringify(await chamar('rede:status', janela.webContents)).includes(SEG));

  const base = (host) => `https://${host}:${porta}`;
  // 1) host cadastrado recebe o token
  await (await rede.fetchRede(base('sistema.empresa.test') + '/a')).text();
  const v1 = vistos.at(-1); ok('tokenNoHostCadastrado', v1.id === ID && v1.sec === SEG, JSON.stringify(v1));
  // 1b) mesma máquina, outra porta: não recebe
  await (await rede.fetchRede(`https://sistema.empresa.test:${srv2.address().port}/porta`)).text();
  const v1b = vistos.at(-1); ok('semTokenEmOutraPorta', v1b.url === '/porta' && !v1b.id && !v1b.sec, JSON.stringify(v1b));
  // 1c) cookie de resposta não é guardado nem reenviado (remover o token corta o acesso na hora)
  await (await rede.fetchRede(base('sistema.empresa.test') + '/cookie')).text();
  await (await rede.fetchRede(base('sistema.empresa.test') + '/depois-do-cookie')).text();
  ok('semCookieGuardado', vistos.at(-1).url === '/depois-do-cookie' && vistos.at(-1).cookie === '', JSON.stringify(vistos.at(-1)));
  // 2) outro host não recebe, e cabeçalho forjado pelo código é removido
  await (await rede.fetchRede(base('outro.empresa.test') + '/b', { headers: { 'CF-Access-Client-Id': 'forjado', 'CF-Access-Client-Secret': 'forjado' } })).text();
  const v2 = vistos.at(-1); ok('semTokenEmOutroHost', v2.host === 'outro.empresa.test' && !v2.id && !v2.sec, JSON.stringify(v2));
  // 3) redirecionado para outro host: o token não vai junto
  await (await rede.fetchRede(base('sistema.empresa.test') + '/vai-para-outro')).text();
  const v3 = vistos.at(-1); ok('tokenNaoSegueRedirecionamento', v3.url === '/destino' && v3.host === 'outro.empresa.test' && !v3.id && !v3.sec, JSON.stringify(v3));
  // 4) http puro: nunca leva o token
  cofre.acesso.push({ host: 'localhost', id: ID, segredo: SEG });
  await (await rede.fetchRede(`http://localhost:${srvHttp.address().port}/c`)).text();
  ok('semTokenEmHttp', vistosHttp.at(-1) === '');
  cofre.acesso.pop();
  // 5) redirecionado para o login do Access: vira aviso em português, sem abrir a página
  const antes = vistos.length;
  let msg = ''; try { await rede.fetchRede(base('sistema.empresa.test') + '/protegido'); } catch (e) { msg = String(e.message); }
  ok('avisoDoAccess', /Cloudflare Access/.test(msg) && /Service Auth/.test(msg), msg);
  ok('naoBaixouLoginAccess', !vistos.slice(antes).some((v) => v.host === 'login.cloudflareaccess.com'));
  // 6) certificado não confiável continua recusado (o fetch não aceita certificado ruim)
  ses.setCertificateVerifyProc((_p, cb) => cb(-202)); // ERR_CERT_AUTHORITY_INVALID, o que um computador sem o certificado da empresa vê
  await ses.closeAllConnections();
  let cert2 = 'passou sem erro'; try { await rede.fetchRede(base('ruim.empresa.test') + '/d'); } catch (e) { cert2 = String(e.message); }
  ok('certificadoRuimRecusado', /certificado/i.test(cert2), cert2);
  // 7) teste de caminho para o TI
  ses.setCertificateVerifyProc((p, cb) => { let fp = ''; try { fp = new crypto.X509Certificate(p.certificate.data).fingerprint256; } catch { /* */ } cb(fp === digital ? 0 : -2); });
  const t = await chamar('rede:testar', janela.webContents, base('sistema.empresa.test') + '/a');
  ok('testarMostraCaminho', t.ok && t.status === 200 && /direto/.test(t.caminho) && t.token === true, JSON.stringify(t));
  // 8) remover
  await chamar('rede:removerAcesso', janela.webContents, `sistema.empresa.test:${porta}`);
  await (await rede.fetchRede(base('sistema.empresa.test') + '/e')).text();
  ok('removidoNaoEnviaMais', !vistos.at(-1).id && cofre.acesso.length === 0);

  // 9) Claude (SDK oficial) pela rede da empresa
  const Anthropic = require('@anthropic-ai/sdk');
  const cli = new Anthropic({ apiKey: 'x', baseURL: `http://127.0.0.1:${srvIA.address().port}`, fetch: rede.fetchRede, maxRetries: 0 });
  try {
    const m = await cli.messages.create({ model: 'm', max_tokens: 10, messages: [{ role: 'user', content: 'oi' }] });
    ok('claudeSemStreaming', m.content[0].text === 'oi');
    const fin = await cli.messages.stream({ model: 'm', max_tokens: 10, messages: [{ role: 'user', content: 'oi' }] }).finalMessage();
    ok('claudeComStreaming', fin.content[0].text === 'oi pela rede', JSON.stringify(fin.content));
    const ids = []; for await (const x of cli.models.list()) ids.push(x.id);
    ok('claudeListaModelos', ids[0] === 'modelo-a');
  } catch (e) { ok('claudePelaRede', false, String(e && e.message)); }
  // 10) serviço desligado: mensagem em português, não "(Error)"
  const fechado = http.createServer(); await new Promise((res) => fechado.listen(0, '127.0.0.1', res)); const pf = fechado.address().port; await new Promise((res) => fechado.close(res));
  let off = ''; try { await rede.fetchRede(`http://127.0.0.1:${pf}/`); } catch (e) { off = String(e.message); }
  ok('servicoDesligadoExplica', /não respondeu/.test(off), off);
  r.ok = r.falhas.length === 0;
  console.log(JSON.stringify(r));
  srv.close(); srv2.close(); srvHttp.close(); srvIA.close(); fs.rmSync(dir, { recursive: true, force: true });
  app.exit(r.ok ? 0 : 1);
}).catch((e) => { console.log(JSON.stringify({ ok: false, erro: String(e && e.stack || e) })); app.exit(1); });
