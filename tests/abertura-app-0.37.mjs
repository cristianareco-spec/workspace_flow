// Abertura no app de verdade (0.37): a animação do logo só começa com a janela visível, o chão de gradiente
// aparece desde o primeiro quadro (tela de carga do index.html) e tudo some sozinho.
// Antes: o relógio contava da carga do código e, com a janela mostrada só depois da primeira pintura,
// a animação já tinha passado quando a pessoa via a janela.
// Uso: npm run build && node tests/abertura-app-0.37.mjs [pasta para fotos]   (Linux: xvfb-run -a)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-abertura-'));
const abrir = () => _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });

// 1) Primeira vez: cria a conta (a entrada faz o papel de abertura).
let app = await abrir();
let page = await app.firstWindow();
page.setDefaultTimeout(40000);
try {
  await page.waitForSelector('.login');
  const logo = await page.waitForSelector('.login-marca .trama-intro', { timeout: 8000 }).then(() => 1, () => 0);
  ok(logo === 1, 'a entrada deveria mostrar o logo animado');
  ok(await page.locator('.login-chao .gch-camada').count() === 2, 'a entrada deveria ter o chão de gradiente');
  await page.waitForTimeout(1700);
  if (pasta) await page.screenshot({ path: path.join(pasta, 'abertura-entrada.png') });
  ok(await page.locator('#carga').count() === 0, 'a tela de carga deveria sair na entrada');
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click();
  await page.waitForTimeout(1200);
} finally { await app.close(); }

// 2) Abrindo de novo, já com conta: a abertura tem de tocar depois de a janela aparecer.
app = await abrir();
page = await app.firstWindow();
page.setDefaultTimeout(40000);
try {
  const visivelNaEntrada = async () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible() ?? false);
  await page.waitForSelector('.abertura[data-fase="entra"]', { timeout: 15000 });
  ok(await visivelNaEntrada(), 'a animação começou com a janela ainda escondida');
  const vis = await page.evaluate(() => document.visibilityState);
  ok(vis === 'visible', 'documento não estava visível quando a animação começou: ' + vis);
  ok(await page.locator('.abertura .trama-intro').count() === 1, 'logo animado ausente na abertura');
  ok(await page.locator('.abertura .gch-camada').count() === 2, 'chão de gradiente ausente na abertura');
  await page.waitForTimeout(700);
  if (pasta) await page.screenshot({ path: path.join(pasta, 'abertura-logo.png') });
  await page.waitForSelector('.abertura', { state: 'detached', timeout: 5000 });
  ok(await page.locator('#carga').count() === 0, 'a tela de carga ficou na tela');
  if (pasta) await page.screenshot({ path: path.join(pasta, 'abertura-depois.png') });
} catch (e) { erros.push(String(e)); } finally { await app.close(); }

fs.rmSync(ud, { recursive: true, force: true });
console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : 'ok: abertura toca com a janela visível e some sozinha');
process.exit(erros.length ? 1 : 0);
