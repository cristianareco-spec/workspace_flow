// Login da empresa (0.33): a pessoa entra no trama com a mesma conta que usa nos outros sistemas da empresa
// (Google Workspace, Microsoft Entra ID / 365 ou Keycloak). Sem servidor do trama no meio.
//
// Como funciona (OpenID Connect, "Authorization Code + PKCE" para apps instalados, RFC 8252):
// 1. o trama abre a página de login da empresa no navegador do computador (nunca dentro do app);
// 2. a pessoa entra lá, com a senha e a verificação em duas etapas da empresa. O trama nunca vê a senha;
// 3. o navegador volta para um endereço local temporário (127.0.0.1, porta aleatória, só esta vez);
// 4. o trama troca o código pelo "id_token" e confere a assinatura com as chaves públicas da empresa,
//    o emissor, o destinatário, a validade e o "nonce" desta tentativa;
// 5. guarda só quem é a pessoa (e-mail, nome, papel). Tokens são descartados na hora.
const crypto = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { fetchRede } = require('./rede.cjs');

const PROVEDORES = {
  google: { nome: 'Google', emissor: () => 'https://accounts.google.com' },
  microsoft: { nome: 'Microsoft', emissor: (c) => `https://login.microsoftonline.com/${encodeURIComponent(c.locatario || '')}/v2.0` },
  keycloak: { nome: 'Keycloak', emissor: (c) => String(c.emissor || '').replace(/\/+$/, '') },
};
const PAPEIS = ['admin', 'editor', 'leitor'];
const ALGS = { RS256: 'sha256', RS384: 'sha384', RS512: 'sha512', PS256: 'sha256', PS384: 'sha384', PS512: 'sha512', ES256: 'sha256', ES384: 'sha384', ES512: 'sha512' };
const ESPERA_MS = 5 * 60 * 1000;

const b64u = (b) => Buffer.from(b).toString('base64url');
const aleatorio = (n = 32) => b64u(crypto.randomBytes(n));
const dominioDe = (email) => String(email || '').split('@')[1]?.toLowerCase() || '';

/** Configuração guardada (sem segredo). O segredo do cliente do Google fica no cofre (chaves.bin). */
function limparConfig(c) {
  const provedor = PROVEDORES[c?.provedor] ? c.provedor : '';
  const lista = (v) => (Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/)).map((x) => String(x).trim()).filter(Boolean).slice(0, 50);
  const out = {
    provedor,
    clientId: String(c?.clientId || '').trim().slice(0, 300),
    locatario: String(c?.locatario || '').trim().slice(0, 200),
    emissor: String(c?.emissor || '').trim().slice(0, 500),
    dominios: lista(c?.dominios).map((d) => d.toLowerCase().replace(/^@/, '')),
    papelPadrao: PAPEIS.includes(c?.papelPadrao) ? c.papelPadrao : 'leitor',
    gruposAdmin: lista(c?.gruposAdmin),
    gruposEditor: lista(c?.gruposEditor),
    obrigatorio: !!c?.obrigatorio,
    // Porta do endereço de retorno. 0 = aleatória (Google e Microsoft aceitam). Keycloak costuma exigir fixa.
    porta: Number.isInteger(Number(c?.porta)) && Number(c.porta) >= 1024 && Number(c.porta) <= 65535 ? Number(c.porta) : 0,
  };
  return out;
}
function validarConfig(c) {
  if (!c.provedor) throw new Error('Escolha o provedor: Google, Microsoft ou Keycloak.');
  if (!/^[\x21-\x7e]{4,300}$/.test(c.clientId)) throw new Error('Cole o Client ID do aplicativo cadastrado na empresa.');
  if (c.provedor === 'microsoft' && !/^[a-z0-9.-]{3,200}$/i.test(c.locatario)) throw new Error('Informe o ID do locatário (Tenant ID) ou o domínio da empresa no Microsoft Entra.');
  if (c.provedor === 'microsoft' && /^(common|organizations|consumers)$/i.test(c.locatario)) throw new Error('Use o locatário da empresa, não "common" ou "organizations": só assim o trama sabe que a conta é da empresa.');
  if (c.provedor === 'keycloak') {
    let u; try { u = new URL(c.emissor); } catch { throw new Error('Endereço do realm inválido. Exemplo: https://login.empresa.com.br/realms/empresa'); }
    if (u.protocol !== 'https:') throw new Error('O endereço do Keycloak precisa ser https.');
    if (!/\/realms\/[^/]+$/.test(u.pathname.replace(/\/+$/, ''))) throw new Error('Use o endereço do realm, terminando em /realms/nome-do-realm.');
  }
  if (c.provedor === 'microsoft' && !c.dominios.length) throw new Error('Informe o domínio da empresa (ex.: empresa.com.br). Sem ele, convidados de fora entrariam.');
  if (c.provedor === 'google' && !c.dominios.length) throw new Error('Informe o domínio do Google Workspace da empresa (ex.: empresa.com.br). Sem ele, qualquer conta Google entraria.');
  for (const d of c.dominios) if (!/^([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/.test(d)) throw new Error(`Domínio inválido: ${d}`);
}

async function json(url, init) {
  const r = await fetchRede(url, { ...init, signal: AbortSignal.timeout(20000) });
  const texto = await r.text();
  let corpo; try { corpo = JSON.parse(texto); } catch { corpo = null; }
  if (!r.ok) {
    const msg = corpo?.error_description || corpo?.error || `resposta ${r.status}`;
    throw new Error(`O login da empresa recusou: ${String(msg).slice(0, 300)}`);
  }
  if (!corpo) throw new Error('O login da empresa respondeu algo que não é JSON.');
  return corpo;
}

/** Endereços do provedor, lidos do próprio emissor (.well-known/openid-configuration). */
async function descobrir(c) {
  const emissor = PROVEDORES[c.provedor].emissor(c);
  const d = await json(`${emissor}/.well-known/openid-configuration`);
  // Microsoft: pedindo pelo domínio, o emissor vem com o ID (GUID) do locatário. Aceita só esse formato.
  const msOk = c.provedor === 'microsoft' && /^https:\/\/login\.microsoftonline\.com\/[0-9a-f-]{36}\/v2\.0$/.test(d.issuer)
    && (!/^[0-9a-f-]{36}$/i.test(c.locatario) || d.issuer.includes(c.locatario.toLowerCase()));
  if (d.issuer !== emissor && !msOk) throw new Error(`O emissor respondeu "${d.issuer}", diferente do esperado "${emissor}".`);
  for (const k of ['authorization_endpoint', 'token_endpoint', 'jwks_uri']) {
    let u; try { u = new URL(d[k]); } catch { throw new Error(`Configuração do login sem ${k}.`); }
    if (u.protocol !== 'https:') throw new Error(`O ${k} do login da empresa não é https.`);
  }
  return d;
}

/** Confere o id_token: assinatura com a chave pública da empresa, emissor, destinatário, validade e nonce. */
async function conferirToken(idToken, { d, c, nonce, agora = Date.now() }) {
  const partes = String(idToken || '').split('.');
  if (partes.length !== 3) throw new Error('O login da empresa não devolveu um id_token válido.');
  let cab, dados;
  try { cab = JSON.parse(Buffer.from(partes[0], 'base64url')); dados = JSON.parse(Buffer.from(partes[1], 'base64url')); } catch { throw new Error('id_token ilegível.'); }
  const hash = ALGS[cab.alg];
  if (!hash) throw new Error(`Algoritmo de assinatura não aceito: ${cab.alg}.`);
  const { keys = [] } = await json(d.jwks_uri);
  const candidatas = keys.filter((k) => (!cab.kid || k.kid === cab.kid) && (!k.use || k.use === 'sig'));
  if (!candidatas.length) throw new Error('A chave que assinou o login não está entre as chaves publicadas pela empresa.');
  const assinado = Buffer.from(`${partes[0]}.${partes[1]}`);
  const assinatura = Buffer.from(partes[2], 'base64url');
  const valida = candidatas.some((jwk) => {
    try {
      const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
      if (cab.alg.startsWith('RS')) return key.asymmetricKeyType === 'rsa' && crypto.verify(hash, assinado, key, assinatura);
      if (cab.alg.startsWith('PS')) return key.asymmetricKeyType === 'rsa' && crypto.verify(hash, assinado, { key, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST }, assinatura);
      return key.asymmetricKeyType === 'ec' && crypto.verify(hash, assinado, { key, dsaEncoding: 'ieee-p1363' }, assinatura);
    } catch { return false; }
  });
  if (!valida) throw new Error('A assinatura do login não confere. O login foi recusado.');
  const seg = Math.floor(agora / 1000);
  if (dados.iss !== d.issuer) throw new Error('O login veio de outro emissor.');
  const aud = Array.isArray(dados.aud) ? dados.aud : [dados.aud];
  if (!aud.includes(c.clientId)) throw new Error('O login não foi emitido para o trama.');
  if (aud.length > 1 && dados.azp !== c.clientId) throw new Error('O login não foi emitido para o trama.');
  if (typeof dados.nbf === 'number' && dados.nbf > seg + 120) throw new Error('O login ainda não vale. Confira o relógio deste computador.');
  if (typeof dados.exp !== 'number' || dados.exp < seg - 120) throw new Error('O login expirou. Tente de novo.');
  if (typeof dados.iat === 'number' && dados.iat > seg + 300) throw new Error('O relógio deste computador está muito diferente do servidor de login.');
  if (!nonce || dados.nonce !== nonce) throw new Error('O login não corresponde a esta tentativa.');
  return dados;
}

/** Transforma o id_token conferido em pessoa: e-mail, nome e papel. Aplica as regras da empresa. */
function pessoaDe(dados, c) {
  let email = '';
  // Microsoft: o nome de login (UPN) é controlado pela empresa; o campo "email" pode ser editável e não verificado.
  if (c.provedor === 'microsoft') email = dados.preferred_username || dados.upn || '';
  else email = dados.email || '';
  email = String(email).trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('A conta não informou um e-mail. Peça ao TI para liberar o e-mail no login do trama.');
  if (c.provedor === 'microsoft' && dados.tid && !String(dados.iss).includes(dados.tid)) throw new Error('A conta não é do locatário da empresa.');
  if (c.provedor === 'microsoft' && (/#ext#/i.test(email) || dados.idp)) throw new Error('Convidados de fora da empresa não entram no trama.');
  if (c.provedor !== 'microsoft' && dados.email_verified !== true) throw new Error('O e-mail desta conta não foi confirmado pela empresa.');
  if (c.provedor === 'google' && c.dominios.length && !c.dominios.includes(String(dados.hd || '').toLowerCase())) throw new Error('Use a conta do Google Workspace da empresa, não uma conta pessoal.');
  if (c.dominios.length && !c.dominios.includes(dominioDe(email))) throw new Error(`Esta conta (${dominioDe(email)}) não é de um domínio liberado para o trama.`);
  // Só papéis do próprio trama (resource_access[clientId]), do realm e grupos. "/trama-admin" (caminho do grupo no Keycloak) vale como "trama-admin".
  const grupos = [].concat(dados.groups || [], dados.roles || [], dados.realm_access?.roles || [], dados.resource_access?.[c.clientId]?.roles || []).map((g) => String(g).replace(/^\//, ''));
  const tem = (lista) => lista.some((g) => grupos.includes(String(g).replace(/^\//, '')));
  const papel = tem(c.gruposAdmin) ? 'admin' : tem(c.gruposEditor) ? 'editor' : c.papelPadrao;
  const nome = String(dados.name || [dados.given_name, dados.family_name].filter(Boolean).join(' ') || email.split('@')[0]).slice(0, 80);
  // Identidade fixa para o vínculo: nunca o e-mail (pode mudar). Microsoft: locatário + oid; os outros: emissor + sub.
  const fixo = c.provedor === 'microsoft' ? `${dados.tid || ''}|${dados.oid || dados.sub || ''}` : `${dados.iss}|${dados.sub || ''}`;
  if (/\|$/.test(fixo)) throw new Error('O login da empresa não informou o identificador da conta.');
  return { email, nome, papel, provedor: c.provedor, chave: crypto.createHash('sha256').update(fixo).digest('hex').slice(0, 32) };
}

const PAGINA = (titulo, texto, ok) => `<!doctype html><meta charset="utf-8"><title>trama</title><meta name="viewport" content="width=device-width">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0A0A0A;color:#F5F5F5;font:16px/1.5 system-ui,sans-serif}
main{max-width:420px;padding:32px;text-align:center}b{display:block;font-size:22px;margin-bottom:8px}i{display:inline-block;width:10px;height:10px;border-radius:50%;background:${ok ? '#FF5A36' : '#B4B4BC'};margin-left:2px}</style>
<main><b>${titulo}<i></i></b>${texto}</main>`;

/** Fluxo completo. abrir(url) abre o navegador do computador (injetável nos testes). */
async function entrar(c, segredo, abrir, aoCancelar) {
  validarConfig(c);
  const d = await descobrir(c);
  const verificador = aleatorio(48);
  const desafio = b64u(crypto.createHash('sha256').update(verificador).digest());
  const estado = aleatorio(24);
  const nonce = aleatorio(24);
  let terminar, desistir;
  const resposta = new Promise((res, rej) => { terminar = res; desistir = rej; });
  if (aoCancelar) aoCancelar(() => desistir(Object.assign(new Error('Login cancelado.'), { cancelado: true })));
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://127.0.0.1');
    if (u.pathname !== '/callback') { s.writeHead(404); return s.end(); }
    const p = Object.fromEntries(u.searchParams);
    if (p.state !== estado) { s.writeHead(400, { 'content-type': 'text/html; charset=utf-8' }); return s.end(PAGINA('Login não reconhecido', 'Esta resposta não é da tentativa de login aberta no trama.', false)); }
    const ok = !!p.code && !p.error;
    s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    s.end(ok ? PAGINA('Pronto', 'Pode fechar esta aba e voltar ao trama.', true) : PAGINA('Login não concluído', 'Volte ao trama e tente de novo.', false));
    terminar(p);
  });
  await new Promise((res, rej) => {
    srv.once('error', (e) => rej(e.code === 'EADDRINUSE' ? new Error(`A porta ${c.porta} deste computador está ocupada. Feche o programa que a usa ou peça ao TI outra porta.`) : e));
    srv.listen(c.porta || 0, '127.0.0.1', res);
  });
  const redirect = `http://127.0.0.1:${srv.address().port}/callback`;
  try {
    const auth = new URL(d.authorization_endpoint);
    const qs = { response_type: 'code', client_id: c.clientId, redirect_uri: redirect, scope: 'openid email profile', state: estado, nonce, code_challenge: desafio, code_challenge_method: 'S256', prompt: 'select_account' };
    if (c.provedor === 'google' && c.dominios.length === 1) qs.hd = c.dominios[0];
    for (const [k, v] of Object.entries(qs)) auth.searchParams.set(k, v);
    await abrir(auth.href);
    let timer;
    const p = await Promise.race([resposta, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('O login não foi concluído em 5 minutos.')), ESPERA_MS); })]).finally(() => clearTimeout(timer));
    if (p.error) throw new Error(p.error === 'access_denied' ? 'O login foi cancelado ou a empresa não liberou o trama para esta conta.' : `O login da empresa recusou: ${String(p.error_description || p.error).slice(0, 300)}`);
    const corpo = new URLSearchParams({ grant_type: 'authorization_code', code: p.code, redirect_uri: redirect, client_id: c.clientId, code_verifier: verificador });
    if (segredo) corpo.set('client_secret', segredo);
    const tok = await json(d.token_endpoint, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: corpo.toString() });
    const dados = await conferirToken(tok.id_token, { d, c, nonce });
    return pessoaDe(dados, c);
  } finally {
    srv.close();
  }
}

function setup({ app, getMain, shell, readSecrets, writeSecrets }) {
  const { ipcMain } = require('electron');
  const arq = () => path.join(app.getPath('userData'), 'login-empresa.json');
  const ler = () => {
    let txt; try { txt = fs.readFileSync(arq(), 'utf8'); } catch { return null; }
    try { return limparConfig(JSON.parse(txt)); } catch { return { ...limparConfig({}), obrigatorio: true, quebrado: true }; }
  };
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const publico = (c) => c && { ...c, nomeProvedor: PROVEDORES[c.provedor]?.nome, temSegredo: !!readSecrets().ssoSegredo };
  let emCurso = null;
  let cancelarAtual = null;
  ipcMain.handle('sso:config', (e) => { trusted(e); return publico(ler()); });
  ipcMain.handle('sso:salvar', (e, cfg, segredo) => {
    trusted(e);
    const c = limparConfig(cfg);
    validarConfig(c);
    if (c.provedor === 'google' && !segredo && !readSecrets().ssoSegredo) throw new Error('O Google pede o Client Secret do aplicativo de desktop (ele não é secreto de verdade, mas o Google exige).');
    fs.writeFileSync(arq(), JSON.stringify(c, null, 2));
    const k = readSecrets();
    if (segredo) writeSecrets({ ...k, ssoSegredo: String(segredo).trim().slice(0, 300) });
    else if (c.provedor !== 'google' && k.ssoSegredo) { const { ssoSegredo, ...resto } = k; writeSecrets(resto); }
    return publico(c);
  });
  ipcMain.handle('sso:remover', (e) => {
    trusted(e);
    try { fs.unlinkSync(arq()); } catch { /* já não existe */ }
    const { ssoSegredo, ...resto } = readSecrets(); writeSecrets(resto);
    return null;
  });
  ipcMain.handle('sso:testar', async (e, cfg) => {
    trusted(e);
    const c = limparConfig(cfg); validarConfig(c);
    const d = await descobrir(c);
    return { emissor: d.issuer };
  });
  ipcMain.handle('sso:entrar', async (e) => {
    trusted(e);
    const c = ler();
    if (!c || c.quebrado) throw new Error('O login da empresa não está configurado.');
    // Uma tentativa nova encerra a anterior (aba fechada, erro do provedor que não volta ao app).
    if (cancelarAtual) cancelarAtual();
    const esta = entrar(c, readSecrets().ssoSegredo, (url) => shell.openExternal(url), (f) => { cancelarAtual = f; });
    emCurso = esta;
    try { return await esta; } finally { if (emCurso === esta) { emCurso = null; cancelarAtual = null; } getMain()?.focus(); }
  });
  ipcMain.handle('sso:cancelar', (e) => { trusted(e); if (cancelarAtual) cancelarAtual(); return true;
  });
}

module.exports = { setup, entrar, conferirToken, pessoaDe, limparConfig, validarConfig, PROVEDORES, PAGINA };
