/**
 * Entrar nas contas, no app de verdade (0.41), com páginas de mentira no lugar dos sites: o código de conectar do WhatsApp
 * aparece inteiro mesmo no painel estreito, "Slack" em Conectar ferramentas abre o Slack, e a recusa do Google tem saída.
 * Uso: npm run build && xvfb-run -a node tests/conversas-app-0.41.mjs [pasta para fotos]
 */
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), pasta = process.argv[2];
const erros = [], ok = (c, m) => { if (!c) erros.push(m); }, espera = (ms) => new Promise((r) => setTimeout(r, ms)), T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-contas-'));
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + path.join(T, 'dados')], timeout: 40000, env: { ...process.env, HOME: T } });
const page = await app.firstWindow(); page.setDefaultTimeout(9000); page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const foto = async (n) => { if (pasta) { await espera(500); execFileSync('import', ['-window', 'root', `${pasta}/${n}.png`]); } };
const tam = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]);
/** Mede dentro da página do serviço: o código está inteiro na tela? */
const codigo = (host) => app.evaluate(async ({ webContents }, host) => { const w = webContents.getAllWebContents().find((x) => x.getURL().includes(host)); if (!w) return null; return { zoom: +w.getZoomFactor().toFixed(2), ...(await w.executeJavaScript('(() => { const q = document.querySelector("#cod"), b = q && q.getBoundingClientRect(); return { esq: b && Math.round(b.left), dir: b && Math.round(b.right), larg: innerWidth }; })()')) }; }, host);
const painel = () => page.evaluate(() => { const p = document.querySelector('.cv-com'), b = p.getBoundingClientRect(); return { larg: Math.round(b.width), esq: Math.round(b.left), aberto: p.classList.contains('on'), qual: document.querySelector('.cv-com-ic[aria-pressed="true"]')?.getAttribute('aria-label'), salva: JSON.parse(localStorage.getItem('trama.conversas') || '{}').width }; });
const ate = async (f, m) => { for (let k = 0; k < 30; k++) { if (await f()) return true; await espera(250); } ok(false, m); return false; };
try {
  await app.evaluate(({ session, shell }) => {
    globalThis.__fora = []; shell.openExternal = async (u) => { globalThis.__fora.push(u); };
    const pagina = (u) => /whatsapp/.test(u) ? '<title>WhatsApp</title><body style="margin:0;overflow:hidden"><div id="tela" style="min-width:580px;display:flex;justify-content:center"><div style="padding:40px"><canvas id="cod" width="228" height="228" style="width:228px;height:228px;background:#111"></canvas></div></div>'
      : /slack/.test(u) ? '<title>Slack</title><h1>Slack de mentira</h1>' : /rejected/.test(u) ? '<title>Recusado</title><h1>Couldn’t sign you in</h1>' : '<title>Outra</title><h1>Outra página</h1>';
    for (const p of ['persist:trama-conversas', 'persist:trama-navegador']) session.fromPartition(p).protocol.handle('https', (r) => new Response('<!doctype html><meta charset="utf-8">' + pagina(r.url), { headers: { 'content-type': 'text/html' } }));
  });
  await tam(1440, 900);
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await espera(900); if (await page.locator('.bv-fundo').count()) await page.keyboard.press('Escape');

  // 1. o código cabe inteiro, e a largura que a pessoa escolheu continua guardada
  await page.evaluate(() => window.trama.accounts.connect('whatsapp'));
  await ate(async () => (await painel()).larg >= 640, 'o painel devia abrir na largura que o código pede: ' + JSON.stringify(await painel()));
  { const c = await codigo('whatsapp'), p = await painel(); ok(c && c.esq >= 0 && c.dir <= c.larg, 'o código do WhatsApp aparece cortado: ' + JSON.stringify(c)); ok(!p.salva || p.salva === 440, 'a largura guardada da pessoa mudou sozinha: ' + p.salva); await foto('1-codigo'); }
  // 2. janela no menor tamanho, com o chat aberto ao lado: não há de onde tirar largura, então a página encolhe
  await tam(1024, 640); await page.keyboard.press('Control+j'); await page.getByLabel('Conversa com a IA').first().waitFor(); await espera(1500); { const c = await codigo('whatsapp'), p = await painel(); ok(p.esq >= 0, 'o painel saiu da janela pela esquerda: ' + JSON.stringify(p)); ok(c && c.esq >= 0 && c.dir <= c.larg, 'na janela pequena o código aparece cortado: ' + JSON.stringify({ c, p })); await foto('2-pequena'); }
  await page.keyboard.press('Control+j');
  // 3. conectou: o painel volta ao tamanho da pessoa e a página ao tamanho normal
  await tam(1440, 900); await app.evaluate(({ webContents }) => webContents.getAllWebContents().find((x) => x.getURL().includes('whatsapp')).executeJavaScript('document.body.innerHTML = \'<div contenteditable="true">Escreva</div><canvas width="200" height="200"></canvas>\'; 1'));
  await ate(async () => (await painel()).larg === 440, 'depois de conectar, o painel volta ao tamanho escolhido: ' + JSON.stringify(await painel())); { const c = await codigo('whatsapp'); ok(c?.zoom === 1, 'depois de conectar, a página volta ao tamanho normal: ' + JSON.stringify(c)); }
  await page.evaluate(() => document.querySelector('[aria-label="Fechar conversas"]').click());

  // 4. "Slack" em Conectar ferramentas abre o Slack, e não o que estava aberto antes
  await page.getByRole('button', { name: 'Integrações' }).first().click(); await page.locator('.itg-list').first().waitFor(); await espera(500);
  await page.locator('.itg-list button', { hasText: 'Slack' }).first().click(); const janela = page.getByRole('dialog', { name: 'Conectar Slack ao trama' }); await janela.waitFor(); await janela.locator('.itg-pa button').last().click(); await espera(1200);
  { const p = await painel(); ok(p.aberto && p.qual === 'Slack', '"Slack" devia abrir o Slack nas Conversas: ' + JSON.stringify(p)); await foto('3-slack'); }

  // 5. o Google recusou a entrada: o trama diz o que fazer e leva para o navegador do computador
  await page.evaluate(() => window.trama.browser.open('https://accounts.google.com/v3/signin/rejected?continue=x')); let nav; await ate(async () => (nav = app.windows().find((w) => /browser\.html/.test(w.url()))), 'a janela do navegador não abriu');
  if (nav) { await nav.locator('#recusa.on').waitFor(); await foto('4-recusa'); const alt = await nav.evaluate(() => document.querySelector('.chrome').getBoundingClientRect().height); ok(alt >= 120, 'o aviso da recusa não ganhou lugar: ' + alt); await espera(600); /* o botão da faixa só vale depois de dar tempo de ler */ await nav.locator('#recusabt').click(); await espera(300); const fora = await app.evaluate(() => globalThis.__fora); ok(fora.at(-1) === 'https://drive.google.com/', 'devia abrir a entrada do Google no navegador do computador: ' + JSON.stringify(fora));
    await nav.evaluate(() => window.nav.go('https://exemplo.com/')); await espera(900); ok(!await nav.locator('#recusa.on').count(), 'fora da recusa o aviso some'); }
} catch (e) { erros.push(String(e.message).split('\n').slice(0, 4).join(' | ')); await foto('erro').catch(() => {}); }
await Promise.race([app.close().catch(() => {}), espera(6000).then(() => app.process().kill('SIGKILL'))]); fs.rmSync(T, { recursive: true, force: true, maxRetries: 3 });
console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
