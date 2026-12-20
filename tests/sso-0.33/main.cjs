// Login da empresa (0.33) dentro do Electron, contra um provedor OpenID Connect de mentira (estilo Keycloak)
// com assinatura RSA de verdade. Confere o caminho certo e os ataques que precisam ser recusados.
// Uso: xvfb-run -a npx electron --no-sandbox tests/sso-0.33/main.cjs
const { app, session, ipcMain } = require('electron');
const https = require('node:https');
const http = require('node:http');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

app.commandLine.appendSwitch('host-resolver-rules', 'MAP login.empresa.test 127.0.0.1');
app.disableHardwareAcceleration();
const r = { checks: {}, falhas: [] };
const ok = (nome, cond, extra) => { r.checks[nome] = !!cond; if (!cond) r.falhas.push(extra ? `${nome}: ${extra}` : nome); };

app.whenReady().then(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sso-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=login.empresa.test',
    '-addext', 'subjectAltName=DNS:login.empresa.test', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem')], { stdio: 'ignore' });
  const cert = fs.readFileSync(path.join(dir, 'c.pem'));
  const ses = session.fromPartition('trama-rede');
  await ses.setProxy({ mode: 'direct' });
  const digital = new crypto.X509Certificate(cert).fingerprint256;
  ses.setCertificateVerifyProc((p, cb) => { let fp = ''; try { fp = new crypto.X509Certificate(p.certificate.data).fingerprint256; } catch { /* */ } cb(fp === digital ? 0 : -202); });

  // Provedor de mentira
  const chave = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const outra = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...chave.publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'sig', alg: 'RS256' };
  let porta = 0;
  const emissor = () => `https://login.empresa.test:${porta}/realms/empresa`;
  const codigos = new Map();
  let cenario = {};
  let emissorFalso = false;
  const assinar = (cab, dados, key = chave.privateKey) => {
    const a = Buffer.from(JSON.stringify(cab)).toString('base64url') + '.' + Buffer.from(JSON.stringify(dados)).toString('base64url');
    if (cab.alg === 'none') return a + '.';
    return a + '.' + crypto.sign('sha256', Buffer.from(a), key).toString('base64url');
  };
  const srv = https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert }, (q, s) => {
    const u = new URL(q.url, emissor());
    const base = '/realms/empresa';
    if (u.pathname === base + '/.well-known/openid-configuration') {
      s.writeHead(200, { 'content-type': 'application/json' });
      return s.end(JSON.stringify({ issuer: emissorFalso ? 'https://outro.test/realms/x' : emissor(), authorization_endpoint: emissor() + '/auth', token_endpoint: emissor() + '/token', jwks_uri: emissor() + '/certs' }));
    }
    if (u.pathname === base + '/certs') { s.writeHead(200, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ keys: [jwk] })); }
    if (u.pathname === base + '/auth') {
      const p = Object.fromEntries(u.searchParams);
      const destino = new URL(p.redirect_uri);
      if (cenario.negar) { destino.searchParams.set('error', 'access_denied'); destino.searchParams.set('state', p.state); }
      else {
        const code = crypto.randomBytes(8).toString('hex');
        codigos.set(code, p);
        destino.searchParams.set('code', code); destino.searchParams.set('state', p.state);
      }
      s.writeHead(302, { location: destino.href }); return s.end();
    }
    if (u.pathname === base + '/token' && q.method === 'POST') {
      let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => {
        const f = Object.fromEntries(new URLSearchParams(b));
        const pedido = codigos.get(f.code); codigos.delete(f.code);
        const desafio = crypto.createHash('sha256').update(f.code_verifier || '').digest('base64url');
        if (!pedido || desafio !== pedido.code_challenge || f.redirect_uri !== pedido.redirect_uri || f.client_id !== 'trama') {
          s.writeHead(400, { 'content-type': 'application/json' }); return s.end(JSON.stringify({ error: 'invalid_grant', error_description: 'PKCE ou código inválido' }));
        }
        const agora = Math.floor(Date.now() / 1000);
        const dados = { iss: emissor(), aud: 'trama', sub: 'u1', exp: agora + 300, iat: agora, nonce: pedido.nonce, email: 'ana@empresa.com.br', email_verified: true, name: 'Ana Souza', groups: ['trama-editor'], ...cenario.dados };
        const cab = { alg: 'RS256', kid: 'k1', ...cenario.cab };
        s.writeHead(200, { 'content-type': 'application/json' });
        s.end(JSON.stringify({ access_token: 'x', id_token: assinar(cab, dados, cenario.outraChave ? outra.privateKey : chave.privateKey), token_type: 'Bearer' }));
      });
      return;
    }
    s.writeHead(404); s.end();
  });
  await new Promise((res) => srv.listen(0, '127.0.0.1', res)); porta = srv.address().port;

  // "Navegador": abre a página de login, segue o redirecionamento até o endereço local do trama.
  let respostaEstadoFalso = 0;
  const navegador = async (url) => {
    const loc = await new Promise((res, rej) => https.get(url, { ca: cert, lookup: (_h, o, cb) => (o && o.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4)) }, (s) => { s.resume(); res(s.headers.location); }).on('error', rej));
    if (cenario.estadoFalso) {
      const falso = new URL(loc); falso.searchParams.set('state', 'forjado');
      respostaEstadoFalso = await new Promise((res) => http.get(falso.href, (s) => { s.resume(); res(s.statusCode); }));
    }
    setTimeout(() => http.get(loc, (s) => s.resume()), 30);
  };
  const sso = require('../../electron/sso.cjs');
  const base = { provedor: 'keycloak', clientId: 'trama', emissor: emissor(), dominios: ['empresa.com.br'], papelPadrao: 'leitor', gruposAdmin: ['trama-admin'], gruposEditor: ['trama-editor'] };
  const tentar = async (nome, cfg, sc) => {
    cenario = sc || {};
    try { return { ok: true, v: await sso.entrar(sso.limparConfig({ ...base, ...cfg }), '', navegador) }; } catch (e) { return { ok: false, erro: String(e.message) }; }
  };

  let t = await tentar('certo', {});
  ok('loginCerto', t.ok && t.v.email === 'ana@empresa.com.br' && t.v.nome === 'Ana Souza' && t.v.papel === 'editor', JSON.stringify(t));
  ok('naoDevolveToken', t.ok && !('id_token' in t.v) && !('access_token' in t.v));
  ok('chaveFixaSemEmail', t.ok && /^[0-9a-f]{32}$/.test(t.v.chave) && !t.v.chave.includes('ana'), JSON.stringify(t.v));
  const chave1 = t.ok && t.v.chave;
  t = await tentar('emailMudou', {}, { dados: { email: 'ana.souza@empresa.com.br' } });
  ok('mesmaContaMesmaChave', t.ok && t.v.chave === chave1, JSON.stringify(t));
  t = await tentar('outroCliente', {}, { dados: { groups: [], resource_access: { 'outro-app': { roles: ['trama-admin'] } } } });
  ok('ignoraPapelDeOutroCliente', t.ok && t.v.papel === 'leitor', JSON.stringify(t));
  t = await tentar('caminhoGrupo', {}, { dados: { groups: ['/trama-admin'] } });
  ok('grupoComBarraVale', t.ok && t.v.papel === 'admin', JSON.stringify(t));
  t = await tentar('semVerificado', {}, { dados: { email_verified: undefined } });
  ok('exigeEmailVerificado', !t.ok && /confirmado/.test(t.erro), JSON.stringify(t));
  t = await tentar('audMultiplo', {}, { dados: { aud: ['trama', 'outro'] } });
  ok('recusaAudMultiploSemAzp', !t.ok && /emitido para o trama/.test(t.erro), JSON.stringify(t));
  t = await tentar('nbf', {}, { dados: { nbf: Math.floor(Date.now() / 1000) + 3600 } });
  ok('recusaAindaNaoVale', !t.ok && /ainda não vale/.test(t.erro), JSON.stringify(t));
  // Cancelar: a pessoa fechou a aba; o login para na hora (não fica 5 minutos preso).
  cenario = {};
  let cancela; const t0 = Date.now();
  const preso = sso.entrar(sso.limparConfig(base), '', async () => {}, (f) => { cancela = f; }).then(() => 'entrou', (e) => e.message);
  await new Promise((res) => setTimeout(res, 200)); cancela();
  const fim = await preso;
  ok('cancelarLibera', /cancelado/.test(fim) && Date.now() - t0 < 3000, fim);
  t = await tentar('admin', {}, { dados: { groups: ['trama-admin'] } });
  ok('grupoAdmin', t.ok && t.v.papel === 'admin', JSON.stringify(t));
  t = await tentar('semGrupo', {}, { dados: { groups: [] } });
  ok('papelPadrao', t.ok && t.v.papel === 'leitor', JSON.stringify(t));
  t = await tentar('nonce', {}, { dados: { nonce: 'outro' } });
  ok('recusaNonceErrado', !t.ok && /tentativa/.test(t.erro), JSON.stringify(t));
  t = await tentar('aud', {}, { dados: { aud: 'outro-app' } });
  ok('recusaOutroDestinatario', !t.ok && /emitido para o trama/.test(t.erro), JSON.stringify(t));
  t = await tentar('exp', {}, { dados: { exp: Math.floor(Date.now() / 1000) - 3600 } });
  ok('recusaExpirado', !t.ok && /expirou/.test(t.erro), JSON.stringify(t));
  t = await tentar('chave', {}, { outraChave: true });
  ok('recusaAssinaturaFalsa', !t.ok && /assinatura/i.test(t.erro), JSON.stringify(t));
  t = await tentar('none', {}, { cab: { alg: 'none' } });
  ok('recusaSemAssinatura', !t.ok && /Algoritmo/.test(t.erro), JSON.stringify(t));
  t = await tentar('hs256', {}, { cab: { alg: 'HS256' } });
  ok('recusaHS256', !t.ok && /Algoritmo/.test(t.erro), JSON.stringify(t));
  t = await tentar('iss', {}, { dados: { iss: 'https://outro.test' } });
  ok('recusaOutroEmissor', !t.ok && /outro emissor/.test(t.erro), JSON.stringify(t));
  t = await tentar('dominio', {}, { dados: { email: 'ana@gmail.com' } });
  ok('recusaDominioDeFora', !t.ok && /domínio liberado/.test(t.erro), JSON.stringify(t));
  t = await tentar('verificado', {}, { dados: { email_verified: false } });
  ok('recusaEmailNaoConfirmado', !t.ok && /confirmado/.test(t.erro), JSON.stringify(t));
  t = await tentar('negar', {}, { negar: true });
  ok('canceladoExplica', !t.ok && /cancelado/.test(t.erro), JSON.stringify(t));
  t = await tentar('estado', {}, { estadoFalso: true });
  ok('estadoForjadoIgnorado', t.ok && respostaEstadoFalso === 400, JSON.stringify(t) + ' ' + respostaEstadoFalso);
  emissorFalso = true;
  t = await tentar('descoberta', {});
  ok('recusaEmissorTrocado', !t.ok && /diferente do esperado/.test(t.erro), JSON.stringify(t));
  emissorFalso = false;
  t = await tentar('porta', { porta: 53682 });
  ok('portaFixa', t.ok, JSON.stringify(t));

  // Regras de configuração
  const erroCfg = (cfg) => { try { sso.validarConfig(sso.limparConfig(cfg)); return ''; } catch (e) { return e.message; } };
  ok('googleExigeDominio', /domínio do Google Workspace/.test(erroCfg({ provedor: 'google', clientId: 'abc.apps.googleusercontent.com' })));
  ok('microsoftRecusaCommon', /locatário da empresa/.test(erroCfg({ provedor: 'microsoft', clientId: 'abcd-1234', locatario: 'common' })));
  ok('keycloakExigeHttps', /https/.test(erroCfg({ provedor: 'keycloak', clientId: 'trama', emissor: 'http://login.empresa.test/realms/x' })));
  // Microsoft: usa o nome de login (controlado pela empresa), não o campo email
  const msCfg = sso.limparConfig({ provedor: 'microsoft', clientId: 'x', locatario: 'empresa.com.br', dominios: ['empresa.com.br'], gruposAdmin: ['trama-admin'] });
  let conv = ''; try { sso.pessoaDe({ iss: 'https://login.microsoftonline.com/11111111-1111-1111-1111-111111111111/v2.0', tid: '11111111-1111-1111-1111-111111111111', oid: 'o2', preferred_username: 'guest_gmail.com#EXT#@empresa.com.br', idp: 'live.com' }, msCfg); } catch (e) { conv = e.message; }
  ok('microsoftRecusaConvidado', /Convidados/.test(conv), conv);
  ok('microsoftExigeDominio', /domínio da empresa/.test(erroCfg({ provedor: 'microsoft', clientId: 'abcd-1234', locatario: 'empresa.com.br' })));
  const ms = sso.pessoaDe({ iss: 'https://login.microsoftonline.com/11111111-1111-1111-1111-111111111111/v2.0', tid: '11111111-1111-1111-1111-111111111111', oid: 'o1', preferred_username: 'Bia@Empresa.com.br', email: 'ceo@empresa.com.br', name: 'Bia', roles: ['trama-admin'] },
    msCfg);
  ok('microsoftUsaUPN', ms.email === 'bia@empresa.com.br' && ms.papel === 'admin', JSON.stringify(ms));
  let gp = ''; try { sso.pessoaDe({ email: 'ana@empresa.com.br', email_verified: true }, sso.limparConfig({ provedor: 'google', clientId: 'x', dominios: ['empresa.com.br'] })); } catch (e) { gp = e.message; }
  ok('googleExigeContaWorkspace', /Workspace/.test(gp), gp);

  // Pela ponte do app: segredo não volta, remetente estranho é recusado
  let cofre = {};
  const janela = { webContents: { id: 'principal' }, focus() {} };
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'sso-ud-'));
  sso.setup({ app: { getPath: () => ud }, shell: { openExternal: navegador }, getMain: () => janela, readSecrets: () => cofre, writeSecrets: (k) => { cofre = k; } });
  const chamar = (canal, sender, ...a) => ipcMain._invokeHandlers.get(canal)({ sender }, ...a);
  let recusou = false; try { await chamar('sso:salvar', { id: 'x' }, base); } catch { recusou = true; }
  ok('ipcRecusaRemetenteEstranho', recusou);
  const g = await chamar('sso:salvar', janela.webContents, { provedor: 'google', clientId: 'abc.apps.googleusercontent.com', dominios: ['empresa.com.br'] }, 'GOCSPX-segredo-de-teste');
  ok('segredoNoCofreNaoNaTela', cofre.ssoSegredo === 'GOCSPX-segredo-de-teste' && !JSON.stringify(g).includes('GOCSPX') && g.temSegredo === true && !fs.readFileSync(path.join(ud, 'login-empresa.json'), 'utf8').includes('GOCSPX'));
  await chamar('sso:salvar', janela.webContents, base);
  ok('trocarProvedorApagaSegredo', !cofre.ssoSegredo);
  cenario = {};
  const pela = await chamar('sso:entrar', janela.webContents);
  ok('entrarPelaPonte', pela.email === 'ana@empresa.com.br', JSON.stringify(pela));
  await chamar('sso:remover', janela.webContents);
  ok('removerDesliga', (await chamar('sso:config', janela.webContents)) === null);

  r.ok = r.falhas.length === 0;
  console.log(JSON.stringify(r));
  srv.close(); fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(ud, { recursive: true, force: true });
  app.exit(r.ok ? 0 : 1);
}).catch((e) => { console.log(JSON.stringify({ ok: false, erro: String(e && e.stack || e) })); app.exit(1); });
