// Contas conectadas (Google, Microsoft 365, Notion, Trello…) e regras de segurança da sessão web.
//
// Como é seguro: a pessoa entra na conta pela página OFICIAL de login do serviço, aberta no
// navegador do trama. O trama nunca vê nem guarda a senha: o serviço devolve uma sessão (cookies)
// que fica só na pasta do navegador do trama neste computador, como num Chrome comum. Para sair,
// "Desconectar" apaga os cookies e os dados daquele serviço.
const { app, BrowserWindow, ipcMain, session } = require('electron');
const { perguntar } = require('./pergunta-segura.cjs');
const { calada } = require('./retratos.cjs');

const PARTITION = 'persist:trama-navegador';
// Conversas (WhatsApp, Telegram, Slack, Discord, Gather) ficam numa sessão separada: não dividem
// cookies nem armazenamento com os outros sites abertos no trama.
const COM_PARTITION = 'persist:trama-conversas';
// As páginas do projeto da pessoa (Editor de telas, janelas da Frota e a câmera dos retratos) ficam numa terceira sessão:
// o login que ela faz no projeto mora aqui, longe das contas do navegador e das conversas.
const LOCAL_PARTITION = 'persist:trama-local';
/** Um endereço deste computador, em http: é o projeto da pessoa rodando. */
const daCasa = (origin) => /^http:\/\/(([a-z0-9-]+\.)*localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

// Mesma lista de src/data/services.ts (o processo principal não confia em endereços vindos da interface).
const ACCOUNTS = {
  google: { login: 'https://accounts.google.com/ServiceLogin?continue=https%3A%2F%2Fdrive.google.com%2F', domains: ['google.com'], cookies: ['SID', '__Secure-1PSID', '__Secure-3PSID'] },
  microsoft: { login: 'https://www.office.com/login', domains: ['login.microsoftonline.com', 'login.live.com', 'office.com', 'microsoft365.com'], cookies: ['ESTSAUTHPERSISTENT', 'ESTSAUTH', 'MSPAuth', 'MSPProf'] },
  notion: { login: 'https://www.notion.so/login', domains: ['notion.so'], cookies: ['token_v2'] },
  trello: { login: 'https://trello.com/login', domains: ['trello.com', 'id.atlassian.com'], cookies: ['token', 'cloud.session.token'] },
  atlassian: { login: 'https://id.atlassian.com/login', domains: ['atlassian.com', 'atlassian.net'], cookies: ['cloud.session.token', 'tenant.session.token'] },
  figma: { login: 'https://www.figma.com/login', domains: ['figma.com'], cookies: ['__Host-figma.authn', 'figma.st'] },
  miro: { login: 'https://miro.com/login/', domains: ['miro.com'], cookies: ['token', 'connect.sid'] },
  airtable: { login: 'https://airtable.com/login', domains: ['airtable.com'], cookies: ['__Host-airtable-session'] },
  whatsapp: { login: 'https://web.whatsapp.com/', domains: ['whatsapp.com', 'whatsapp.net'], cookies: [], inPage: true, partition: COM_PARTITION },
  telegram: { login: 'https://web.telegram.org/a/', domains: ['telegram.org'], cookies: [], inPage: true, partition: COM_PARTITION },
  slack: { login: 'https://app.slack.com/signin', domains: ['slack.com'], cookies: ['d'], partition: COM_PARTITION },
  discord: { login: 'https://discord.com/login', domains: ['discord.com'], cookies: [], inPage: true, partition: COM_PARTITION },
  zoom: { login: 'https://app.zoom.us/wc', domains: ['zoom.us'], cookies: [], inPage: true, partition: COM_PARTITION },
  instagram: { login: 'https://www.instagram.com/accounts/login/', domains: ['instagram.com'], cookies: ['sessionid'], partition: COM_PARTITION },
  messenger: { login: 'https://www.messenger.com/', domains: ['messenger.com', 'facebook.com'], cookies: ['c_user'], partition: COM_PARTITION },
  linkedin: { login: 'https://www.linkedin.com/login', domains: ['linkedin.com'], cookies: ['li_at'], partition: COM_PARTITION },
  gather: { login: 'https://app.gather.town/', domains: ['gather.town'], cookies: [], inPage: true, partition: COM_PARTITION },
};

// Permissões que uma página pode pedir. O resto é negado sem perguntar.
const ALWAYS = new Set(['clipboard-sanitized-write', 'fullscreen', 'pointerLock', 'window-management']);
const ASK = { media: 'usar o microfone e a câmera', notifications: 'mostrar notificações', geolocation: 'saber sua localização', 'clipboard-read': 'ler o que você copiou' };

function setup({ getMain, openBrowser }) {
  const ses = (p = PARTITION) => session.fromPartition(p);

  // `casa`: a sessão das páginas do projeto. Só nela um endereço deste computador (http) também pode pedir, com a mesma pergunta.
  function harden(s, { casa = false } = {}) {
    // origem+permissão → resposta da pessoa nesta execução. Cada sessão tem a lista dela: permitir um site no navegador
    // não libera o mesmo endereço dentro das conversas nem numa página do projeto.
    const remembered = new Map();
    const abertas = new Map(); // a pergunta que ainda está na tela: quem pede de novo espera a mesma resposta
    s.setPermissionRequestHandler((wc, permission, callback, details) => {
      // a janela escondida que tira o retrato das telas (electron/retratos.cjs) não ganha nem pergunta nada
      if (calada(wc)) return callback(false);
      if (ALWAYS.has(permission)) return callback(true);
      const what = ASK[permission];
      if (!what) return callback(false);
      let origin = '';
      try { origin = new URL(details.requestingUrl || wc.getURL()).origin; } catch { return callback(false); }
      if (!origin.startsWith('https://') && !(casa && daCasa(origin))) return callback(false);
      const key = `${origin}|${permission}`;
      if (remembered.has(key)) return callback(remembered.get(key));
      const win = BrowserWindow.fromWebContents(wc.hostWebContents || wc) || getMain();
      if (!abertas.has(key)) abertas.set(key, perguntar({
        titulo: `${origin.replace(/^https?:\/\//, '')} quer ${what}.`, detalhe: 'Só permita se você confia neste site. A escolha vale até fechar o trama.',
        sim: 'Permitir', nao: 'Bloquear', licenca: true, icone: { media: 'mic', notifications: 'bell' }[permission] ?? 'globe',
      }, win).then((ok) => { remembered.set(key, ok); return ok; }).finally(() => abertas.delete(key)));
      abertas.get(key).then(callback, () => callback(false));
    });
    s.setPermissionCheckHandler((wc, permission) => !calada(wc) && ALWAYS.has(permission));
    // Downloads sempre perguntam onde salvar.
    s.on('will-download', (_e, item) => { item.setSaveDialogOptions({ title: 'Salvar arquivo baixado' }); });
  }
  app.whenReady().then(() => { harden(ses()); harden(ses(COM_PARTITION)); harden(ses(LOCAL_PARTITION), { casa: true }); require('./identity.cjs').apply(ses(COM_PARTITION)); });

  async function status() {
    const out = {};
    const jar = { [PARTITION]: await ses().cookies.get({}), [COM_PARTITION]: await ses(COM_PARTITION).cookies.get({}) };
    const now = Date.now() / 1000;
    for (const [id, a] of Object.entries(ACCOUNTS)) {
      // Login dentro da página (QR code): o trama não sabe pelos cookies, então não diz "desconectado".
      if (a.inPage) { out[id] = null; continue; }
      const all = jar[a.partition || PARTITION];
      out[id] = all.some((c) => a.cookies.includes(c.name)
        && a.domains.some((d) => c.domain.replace(/^\./, '').endsWith(d))
        && (!c.expirationDate || c.expirationDate > now));
    }
    return out;
  }

  async function disconnect(id) {
    const a = ACCOUNTS[id];
    if (!a) throw new Error('Conta desconhecida.');
    const s = ses(a.partition || PARTITION);
    const all = await s.cookies.get({});
    const mine = all.filter((c) => a.domains.some((d) => c.domain.replace(/^\./, '').endsWith(d)));
    await Promise.all(mine.map((c) => s.cookies.remove(`https://${c.domain.replace(/^\./, '')}${c.path || '/'}`, c.name).catch(() => {})));
    // Também apaga armazenamento local, cache e service workers das páginas deste serviço.
    const origins = new Set(mine.map((c) => `https://${c.domain.replace(/^\./, '')}`));
    for (const d of a.domains) { origins.add(`https://${d}`); origins.add(`https://www.${d}`); }
    await Promise.all([...origins].map((origin) => s.clearStorageData({ origin }).catch(() => {})));
  }

  const trusted = (e) => { if (e.sender !== getMain()?.webContents) throw new Error('Sem permissão.'); };
  ipcMain.handle('accounts:status', (e) => { trusted(e); return status(); });
  ipcMain.handle('accounts:connect', (e, id) => {
    trusted(e);
    const a = ACCOUNTS[id];
    if (!a) throw new Error('Conta desconhecida.');
    // Conversas entram pelo painel Conversas (mesma sessão isolada em que vão ficar).
    if (a.partition === COM_PARTITION) { getMain()?.webContents.send('com:open', id); return 'painel'; }
    return openBrowser(a.login);
  });
  ipcMain.handle('accounts:disconnect', (e, id) => { trusted(e); return disconnect(String(id)); });
}

module.exports = { setup, PARTITION, COM_PARTITION };
