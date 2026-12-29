// Rede da empresa (0.33): tudo o que o trama busca na internet pelo processo principal passa por aqui.
//
// Por que existe: o fetch do Node ignora o proxy do Windows e só confia nos certificados que vêm com ele.
// Numa empresa com VPN, proxy obrigatório ou inspeção de tráfego (Cloudflare Gateway, Zscaler, Netskope...),
// os conectores falhavam. Aqui as conexões usam a rede do próprio Chromium:
// - seguem o proxy configurado no computador (inclusive script PAC e detecção automática);
// - confiam nos certificados instalados no computador, como o certificado raiz que o TI distribui;
// - certificado inválido continua sendo recusado. Nada aqui aceita certificado ruim.
//
// Cloudflare Access: para sistemas da empresa protegidos pelo Access, o TI cria um token de serviço
// (Client ID e Client Secret) e uma regra "Service Auth". O token fica no cofre (chaves.bin) e é colocado
// pela própria camada de rede só nos pedidos https para o endereço cadastrado. Se um pedido for
// redirecionado para outro endereço, o token não vai junto. O segredo nunca volta para a tela.
const { assina } = require('./escuta.cjs');
const PARTICAO = 'trama-rede';
const ACESSO_LOGIN = /(^|\.)cloudflareaccess\.com$/i;
const HOST = /^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/i;
const CRED = /^[\x21-\x7e]{8,300}$/;

let lerCofre = () => ({});
let ses = null;
const barradosPeloAccess = new Map();

// Dentro do Electron espera o app ficar pronto (nunca cai calado no fetch do Node, que ignora o proxy).
// Fora do Electron (testes em Node puro) devolve null e o fetch comum é usado.
function electron() { try { const e = require('electron'); return typeof e === 'object' && typeof e.app?.isReady === 'function' && e.session?.fromPartition ? e : null; } catch { return null; } }
function sessao() {
  if (ses) return ses;
  const e = electron();
  if (!e || !e.app.isReady()) return null;
  ses = e.session.fromPartition(PARTICAO);
  // Sessão sem memória entre execuções: nada de cookie antigo autorizando depois que o token sai.
  ses.clearStorageData({ storages: ['cookies'] }).catch(() => {});
  ligar(ses);
  return ses;
}
async function sessaoPronta() {
  const e = electron();
  if (!e) return null;
  if (!e.app.isReady()) await e.app.whenReady();
  return sessao();
}

const acessos = () => (Array.isArray(lerCofre().acesso) ? lerCofre().acesso : []);
// Chave = host[:porta] (URL.host): o token vale só para a origem cadastrada, não para outras portas do mesmo nome.
const acessoDe = (host) => acessos().find((a) => a.host === String(host).toLowerCase());

function ligar(s) {
  // Token do Access: só https e só para o endereço exato cadastrado (vale também depois de redirecionar).
  s.webRequest.onBeforeSendHeaders({ urls: ['https://*/*'] }, (d, cb) => {
    let host = '';
    try { host = new URL(d.url).host; } catch { /* */ }
    const a = host && acessoDe(host);
    const h = { ...d.requestHeaders };
    for (const k of Object.keys(h)) if (/^cf-access-client-(id|secret)$/i.test(k)) delete h[k];
    if (a) { h['CF-Access-Client-Id'] = a.id; h['CF-Access-Client-Secret'] = a.segredo; }
    cb({ requestHeaders: h });
  });
  // Sem token (ou token recusado), o Access manda para a página de login: em vez de baixar a página, avisa.
  assina(s, 'onBeforeRedirect', (d) => {
    try { if (ACESSO_LOGIN.test(new URL(d.redirectURL).hostname)) barradosPeloAccess.set(new URL(d.url).hostname, Date.now()); } catch { /* */ }
  });
  assina(s, 'onBeforeRequest', (d) => ({ cancel: ACESSO_LOGIN.test(new URL(d.url).hostname) }));
}

function traduzir(e, url) {
  const m = String(e?.message || e || '');
  let host = '', origem = '';
  try { host = new URL(url).hostname; origem = new URL(url).host; } catch { /* */ }
  const quando = host && barradosPeloAccess.get(host);
  if (quando && Date.now() - quando < 60000) {
    barradosPeloAccess.delete(host);
    const tem = !!acessoDe(origem);
    return new Error(tem
      ? `${host} é protegido pelo Cloudflare Access da empresa e recusou o token de serviço cadastrado. Peça ao TI para conferir se o token tem uma regra "Service Auth" neste aplicativo.`
      : `${host} é protegido pelo Cloudflare Access da empresa. Peça ao TI um token de serviço e cadastre em Ajustes → Rede da empresa.`);
  }
  if (/ERR_CERT_|ERR_SSL_|CERT_/.test(m)) return new Error(`O certificado de segurança de ${host || 'este endereço'} não é confiável neste computador. Se você está na rede da empresa, peça ao TI para instalar o certificado da empresa. (${m.replace(/^.*?(net::\S+).*$/, '$1')})`);
  if (/ERR_PROXY|ERR_TUNNEL_CONNECTION_FAILED|ERR_MANDATORY_PROXY/.test(m)) return new Error(`Não consegui passar pelo proxy da rede para chegar em ${host || 'este endereço'}. Confira a VPN e o proxy do computador. (${m.replace(/^.*?(net::\S+).*$/, '$1')})`);
  if (/ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_CONNECTION_CLOSED|ERR_TIMED_OUT|ERR_CONNECTION_TIMED_OUT|ERR_ADDRESS_UNREACHABLE/.test(m)) return new Error(`${host || 'O endereço'} não respondeu: confira se o serviço está ligado e se a VPN está conectada. (${m.replace(/^.*?(net::\S+).*$/, '$1')})`);
  if (/ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED/.test(m)) return new Error(`Sem caminho até ${host || 'este endereço'}: confira a internet ou a VPN. (${m.replace(/^.*?(net::\S+).*$/, '$1')})`);
  return e instanceof Error ? e : new Error(m);
}

/** fetch pela rede do sistema. Fora do Electron (testes em Node puro), cai no fetch comum.
 *  Diferenças do fetch do Chromium que os conectores precisam respeitar: Response.url vem vazio e redirected
 *  vem false; redirect:'manual' lança erro; cabeçalhos Host e Content-Length são recusados.
 *  credentials:'omit': nenhum cookie é guardado nem enviado entre conectores. */
async function fetchRede(url, init) {
  const s = await sessaoPronta();
  try {
    return s ? await s.fetch(String(url), { credentials: 'omit', ...init }) : await fetch(url, init);
  } catch (e) {
    if (e?.name === 'AbortError' || e?.name === 'TimeoutError') throw e;
    throw traduzir(e, String(url));
  }
}

function setup({ getMain, readSecrets, writeSecrets }) {
  lerCofre = readSecrets;
  const { ipcMain } = require('electron');
  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  const lista = () => acessos().map((a) => ({ host: a.host, id: a.id.length > 12 ? `${a.id.slice(0, 6)}…${a.id.slice(-10)}` : a.id }));
  ipcMain.handle('rede:status', (e) => { trusted(e); return { acessos: lista() }; });
  ipcMain.handle('rede:salvarAcesso', (e, endereco, id, segredo) => {
    trusted(e);
    let host = String(endereco || '').trim().toLowerCase();
    try { host = new URL(/^[a-z]+:\/\//i.test(host) ? host : `https://${host}`).host; } catch { host = ''; }
    const [nome, porta] = host.split(':');
    if (porta && !(Number(porta) >= 1 && Number(porta) <= 65535)) throw new Error('Porta inválida.');
    if (!HOST.test(nome || '')) throw new Error('Endereço inválido. Use só o nome do sistema, como sistema.empresa.com.br.');
    if (ACESSO_LOGIN.test(nome)) throw new Error('Use o endereço do sistema da empresa, não o da página de login do Access.');
    id = String(id || '').trim(); segredo = String(segredo || '').trim();
    if (!CRED.test(id) || !CRED.test(segredo)) throw new Error('Cole o Client ID e o Client Secret do token de serviço, sem espaços.');
    const k = readSecrets();
    const resto = (Array.isArray(k.acesso) ? k.acesso : []).filter((a) => a.host !== host);
    writeSecrets({ ...k, acesso: [...resto, { host, id, segredo }].slice(-50) });
    return { acessos: lista() };
  });
  ipcMain.handle('rede:removerAcesso', (e, host) => {
    trusted(e);
    const k = readSecrets();
    writeSecrets({ ...k, acesso: (Array.isArray(k.acesso) ? k.acesso : []).filter((a) => a.host !== String(host)) });
    return { acessos: lista() };
  });
  // Diagnóstico para o TI: qual proxy o computador usa para o endereço e o que respondeu.
  ipcMain.handle('rede:testar', async (e, endereco) => {
    trusted(e);
    let url;
    try { url = new URL(/^https?:\/\//i.test(String(endereco)) ? String(endereco) : `https://${String(endereco || '').trim()}`); } catch { throw new Error('Endereço inválido.'); }
    if (!/^https?:$/.test(url.protocol)) throw new Error('Use um endereço http ou https.');
    const s = await sessaoPronta();
    const proxy = s ? await s.resolveProxy(url.href).catch(() => '') : '';
    const caminho = !proxy || proxy === 'DIRECT' ? 'direto, sem proxy' : `pelo proxy ${proxy.replace(/^PROXY\s+/i, '').split(';')[0]}`;
    const t0 = Date.now();
    try {
      const r = await fetchRede(url.href, { method: 'GET', signal: AbortSignal.timeout(15000) });
      return { ok: r.status < 500, status: r.status, caminho, ms: Date.now() - t0, token: !!acessoDe(url.host) };
    } catch (er) {
      return { ok: false, erro: String(er.message || er).slice(0, 400), caminho, ms: Date.now() - t0, token: !!acessoDe(url.host) };
    }
  });
}

module.exports = { setup, fetchRede, traduzir };
