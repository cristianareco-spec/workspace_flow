// 0.47.1 · A janela principal, no app de verdade: não lê arquivo de fora da pasta do app, não fala com servidor por file://, não sai da
// página do trama, e as portas do programa só atendem ela. Precisa do app montado (vite build).
// Uso: xvfb-run -a node tests/porta-principal-0.47.1.mjs · TRAMA_RAIZ=<cópia montada> testa outra cópia
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { RAIZ, T, abrir, conta, servir } from './apoio/app-047.mjs';
const { igual, erros, fim } = conta('porta-principal');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const segredo = path.join(T, 'segredo.txt'), foto = path.join(T, 'foto.png'); fs.writeFileSync(segredo, 'senha do banco'); fs.writeFileSync(foto, PNG);
const site = await servir('<script>parent.postMessage("oi","*")</script>');
try {
  // um resto de gravação aberto a todos, como o de uma queda de energia na versão de antes
  const { app, page, reg, D } = await abrir({ depois: (d) => { fs.writeFileSync(path.join(d, 'mcp.json.tmp'), ''); fs.chmodSync(path.join(d, 'mcp.json.tmp'), 0o666); } }); await page.waitForSelector('#root > *');
  const le = (u) => page.evaluate((x) => fetch(x).then((r) => r.text()).catch(() => 'barrado'), u), imagem = (u) => page.evaluate((x) => new Promise((r) => { const i = new Image(); i.onload = () => r('abriu'); i.onerror = () => r('barrada'); i.src = x; }), u);
  /* o disco */
  igual(await le(pathToFileURL(segredo).href), 'barrado', 'a página não lê um arquivo de outra pasta'); igual(await imagem(pathToFileURL(foto).href), 'barrada', 'nem mostra uma imagem de lá');
  igual(await page.evaluate((u) => new Promise((r) => { const f = document.createElement('iframe'); f.onload = () => { let t = ''; try { t = f.contentDocument?.body?.innerText ?? ''; } catch { /* outra casa */ } r(t); }; setTimeout(() => r(''), 1500); f.src = u; document.body.append(f); }), pathToFileURL(segredo).href), '', 'nem abre num quadro interno');
  igual(await page.evaluate((u) => new Promise((r) => { const w = new Worker(URL.createObjectURL(new Blob([`fetch(${JSON.stringify(u)}).then((r) => r.text()).then(postMessage, () => postMessage('barrado'))`]))); w.onmessage = (e) => r(e.data); w.onerror = () => r('barrado'); setTimeout(() => r('barrado'), 2500); }), pathToFileURL(segredo).href), 'barrado', 'nem por um trabalhador de fundo');
  igual(await le(pathToFileURL(path.join(RAIZ, 'package.json')).href), 'barrado', 'nem o que está ao lado da pasta da tela');
  // no Linux um endereço de servidor não abre de qualquer jeito: a prova é quem barrou, e não a falta de resposta
  await app.evaluate(({ session }) => { globalThis.__barrou = []; session.defaultSession.webRequest.onErrorOccurred((d) => { if (/^file:/.test(d.url)) globalThis.__barrou.push(`${new URL(d.url).host} ${d.error}`); }); });
  igual(await page.evaluate(async () => { const u = 'file://servidor-que-nao-existe/x/foto.png', i = new Image(), p = new Promise((r) => { i.onerror = () => r('barrada'); i.onload = () => r('abriu'); }); i.src = u; return p; }), 'barrada', 'endereço de servidor por file:// não abre'); igual(await app.evaluate(() => globalThis.__barrou), ['servidor-que-nao-existe net::ERR_BLOCKED_BY_CLIENT'], 'e foi o trama que barrou, antes de o pedido sair');
  /* o que continua */
  const daTela = await page.evaluate(() => [...document.querySelectorAll('script[src]')].map((s) => s.src)[0]); igual((await le(daTela)) !== 'barrado', true, 'os arquivos do app continuam abrindo');
  const enviado = await page.evaluate((b) => window.trama.saveFile('foto.png', new Uint8Array(b)), [...PNG]); igual([enviado.startsWith('trama://arquivos/'), await imagem(enviado)], [true, 'abriu'], 'arquivo enviado continua abrindo (trama://)');
  igual(await le(`http://127.0.0.1:${site.porta}/a`).then((t) => t.includes('oi')), true, 'e um endereço da internet também');
  /* para onde ela vai */
  const pagina = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getURL()), casa = await pagina(), outra = path.join(T, 'outra.html'); fs.writeFileSync(outra, '<h1>falsa</h1>');
  for (const [u, m] of [[pathToFileURL(outra).href, 'arquivo de fora'], [pathToFileURL(path.join(RAIZ, 'dist', 'index.html')).href, 'outra página da pasta do app'], ['ms-settings:about', 'endereço de programa'], [`http://127.0.0.1:${site.porta}/navega`, 'site']]) { await page.evaluate((x) => { location.href = x; }, u).catch(() => {}); await page.waitForTimeout(400); igual(await pagina(), casa, `a janela não vai para ${m}`); if (await pagina() !== casa) { await app.evaluate(({ BrowserWindow }, x) => BrowserWindow.getAllWindows()[0].loadURL(x), casa); await page.waitForTimeout(500); } }
  await page.evaluate((u) => { window.open(u); window.open('mailto:a@b.c'); window.open('ms-settings:x'); }, pathToFileURL(outra).href); await page.waitForTimeout(300);
  igual((await reg()).filter((x) => x.startsWith('openExternal')), [`openExternal http://127.0.0.1:${site.porta}/navega`, 'openExternal mailto:a@b.c'], 'para fora só saem http, https e mailto');
  /* quem chama: um quadro de dentro, e outra janela com a mesma ponte */
  const deFora = await app.evaluate(async ({ BrowserWindow }, { raiz, pg }) => {
    const { join } = process.getBuiltinModule('path'), prefs = { preload: join(raiz, 'electron', 'preload.cjs'), contextIsolation: true, sandbox: true }, w = new BrowserWindow({ show: false, webPreferences: prefs });
    await w.loadURL(pg); const r = await w.webContents.executeJavaScript(`Promise.all([trama.ai.status(), trama.backup.list(), trama.app.info(), trama.dev.git('/'), trama.saveFile('x.txt', new Uint8Array(1)), trama.browser.read({ url: 'http://127.0.0.1:1/' }), trama.term.start('z', {})].map((p) => p.then(() => 'atendeu', (e) => (/Sem permissão/.test(e.message) ? 'recusou' : 'outro erro')))).then((l) => [...l, trama.state.load() === null ? 'recusou' : 'atendeu', trama.state.saveNow('{}')])`, true);
    w.destroy(); return r;
  }, { raiz: RAIZ, pg: casa });
  igual(deFora, [...Array(8).fill('recusou'), null], 'outra janela com a mesma ponte: nenhuma porta atende'); igual(await page.evaluate(() => window.trama.ai.status().then((s) => typeof s.openai)), 'boolean', 'a janela principal continua atendida');
  igual(await page.evaluate(() => { const s = window.trama.state.load(); window.trama.state.saveNow(s ?? '{"version":2,"state":{}}'); return typeof window.trama.state.load(); }), 'string', 'e grava e lê o que é dela');
  // no Windows quem protege é a pasta da pessoa: lá o modo não diz nada
  if (process.platform !== 'win32') for (const f of ['mcp.json', 'dados.json']) igual((fs.statSync(path.join(D, f)).mode & 0o777).toString(8), '600', `${f}: só a pessoa lê`);
  await app.close();
} catch (e) { erros.push(e.stack); } finally { site.close(); fim(); }
