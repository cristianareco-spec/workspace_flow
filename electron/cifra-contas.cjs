/**
 * As contas do navegador do trama, cifradas no disco.
 *
 * O que mantém a pessoa dentro de um site é o cookie. Com a trava `enableCookieEncryption` do executável (package.json), o
 * Electron cifra cada cookie que grava, com a chave que o sistema guarda (no Windows, a da conta da pessoa). A trava só vale
 * para o que é gravado depois dela: a conta que já estava salva ficaria à mostra no arquivo, talvez por meses. Por isso, uma
 * vez só, cada cookie é lido e gravado de novo, antes de qualquer página abrir. Nele nada muda: o mesmo valor, o mesmo dono e
 * a mesma validade. Ninguém precisa entrar de novo.
 *
 * Não tem volta: sem a trava, o Electron não lê mais o que ela cifrou.
 */
const { app, session, WebContentsView } = require('electron'), fs = require('node:fs'), path = require('node:path');

/** Onde as contas ficam: o navegador do trama, as conversas, as páginas dos projetos e a janela do app. */
const SESSOES = ['persist:trama-navegador', 'persist:trama-conversas', 'persist:trama-local', ''];
/** O arquivo de cookies da sessão. No Windows ele fica dentro de Network. */
const arquivoDe = (dados, s) => { const p = s ? path.join(dados, 'Partitions', s.replace(/^persist:/, '')) : dados; return [path.join(p, 'Network', 'Cookies'), path.join(p, 'Cookies')].find((f) => fs.existsSync(f)); };
const noPrazo = (p, ms) => { let t; return Promise.race([p, new Promise((_r, nao) => { t = setTimeout(() => nao(new Error('demorou')), ms); })]).finally(() => clearTimeout(t)); };

/** Lê e grava de novo os cookies de uma sessão. Usa a porta de inspeção porque só ela conta tudo: também o dono partido. */
async function regravar(s) {
  const v = new WebContentsView({ webPreferences: { ...(s ? { partition: s } : {}), sandbox: true, contextIsolation: true } }), wc = v.webContents;
  try {
    await wc.loadURL('about:blank'); wc.debugger.attach('1.3');
    const manda = (m, p) => wc.debugger.sendCommand(m, p), { cookies } = await manda('Network.getAllCookies');
    const todos = cookies.map(({ size: _t, session: some, expires, ...c }) => (some ? c : { ...c, expires }));
    // Um cookie estranho recusa o lote inteiro: então vai um por um, e só ele fica como estava.
    if (todos.length) await manda('Network.setCookies', { cookies: todos }).catch(async () => { for (const c of todos) await manda('Network.setCookie', c).catch(() => undefined); });
    await (s ? session.fromPartition(s) : session.defaultSession).cookies.flushStore();
    return todos.length;
  } finally { try { wc.close(); } catch { /* já fechou */ } }
}

/** Uma vez só por computador. Se uma sessão falhar ou passar do `prazo`, o app abre do mesmo jeito, e a próxima abertura tenta de novo. */
async function cifrarContas({ dados = app.getPath('userData'), prazo = 8000 } = {}) {
  const marca = path.join(dados, 'contas-cifradas.json'); if (!app.isPackaged || fs.existsSync(marca)) return false; // fora do pacote não há trava: gravar de novo não cifraria nada
  try {
    let falhou = false; // uma sessão com defeito não deixa as outras para trás
    await noPrazo((async () => { for (const s of SESSOES) if (arquivoDe(dados, s)) await regravar(s).catch(() => { falhou = true; }); })(), prazo); if (falhou) return false;
    fs.mkdirSync(dados, { recursive: true }); fs.writeFileSync(marca, JSON.stringify({ em: new Date().toISOString() })); return true;
  } catch { return false; }
}
module.exports = { cifrarContas };
