// Navegador dentro do Trama (0.32), no app de verdade: abre ao lado, expande, vai para o quadro, e não cria janela separada.
// Uso: npm run build && xvfb-run -a node tests/nav-dentro-app-0.32.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end('<!doctype html><title>Sistema de teste</title><h1>Sistema de teste</h1><button>Entrar</button>'); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-nav-'));
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
const page = await app.firstWindow();
if (pasta) await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const janelas = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.isVisible()).length);
try {
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
  // 0.37: a boas-vindas da primeira abertura (app novo) fica na frente; Esc pula e deixa a lista de primeiros passos
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
  await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(900);
  const antes = await janelas();
  await page.getByRole('button', { name: 'Navegador e capturas' }).first().click(); await page.waitForTimeout(600);
  const nav = page.getByRole('dialog', { name: 'Navegador dentro do Trama' });
  ok(await nav.count() === 1, 'o navegador devia abrir dentro do Trama');
  ok(await janelas() === antes, 'não devia abrir janela separada');
  await nav.getByLabel('Endereço').fill(url); await page.keyboard.press('Enter'); await page.waitForTimeout(2000);
  ok((await nav.getByLabel('Endereço').inputValue()).startsWith(url), 'o endereço devia ser o da página aberta');
  const larg = async () => (await nav.boundingBox()).width;
  const l1 = await larg(), tela = page.viewportSize()?.width ?? (await page.evaluate(() => innerWidth));
  ok(l1 < tela * 0.6, 'devia abrir ao lado, sem cobrir o quadro: ' + l1);
  if (pasta) await page.screenshot({ path: `${pasta}/nav-lado.png` });
  await nav.getByRole('button', { name: 'Expandir' }).click(); await page.waitForTimeout(300);
  ok(await larg() > tela * 0.95, 'Expandir devia ocupar a tela toda');
  await nav.getByRole('button', { name: 'Encolher para o lado' }).click(); await page.waitForTimeout(300);
  ok(await larg() < tela * 0.6, 'Encolher devia voltar para o lado');
  await nav.getByRole('button', { name: 'No quadro' }).click(); await page.waitForTimeout(900);
  ok(await nav.count() === 0, 'mandar para o quadro devia fechar o painel');
  ok(await page.locator('.web-el').count() === 1, 'devia nascer uma Tela ao vivo no quadro');
  ok(/127\.0\.0\.1/.test(await page.locator('.web-el .web-url').innerText()), 'a Tela ao vivo devia ter o endereço da página');
  ok(await janelas() === antes, 'continua sem janela separada');
} catch (e) { erros.push('parou no meio: ' + String(e).slice(0, 400)); if (pasta) await page.screenshot({ path: `${pasta}/nav-erro.png` }); }
await app.close().catch(() => {}); srv.close(); fs.rmSync(ud, { recursive: true, force: true });
if (erros.length) { console.log('FALHAS:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('navegador dentro do Trama: sem erros');
