// 0.40: no app de verdade (Electron). Grava ao fechar mesmo sem esperar (state:saveNow), o modo leve
// liga em Ajustes → Desempenho (classe html.leve) e o aviso de memória alta chega à tela.
// Uso: npm run build && xvfb-run -a node tests/leve-app-0.40.mjs [pasta para fotos]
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
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-leve-'));
const abrir = async () => {
  const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
  const page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1500, 900));
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  return { app, page };
};
const ir = (page, rota) => page.evaluate((r) => { history.pushState({}, '', '#' + r); window.dispatchEvent(new PopStateEvent('popstate')); }, rota);
try {
  let { app, page } = await abrir();
  await page.getByPlaceholder('Como você quer ser chamado').fill('Leve Teste');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click();
  await page.waitForTimeout(150);
  // fecha logo: a gravação adiada ainda não rodou; ao fechar, grava na hora
  await app.close();
  const salvo = JSON.parse(fs.readFileSync(path.join(ud, 'dados.json'), 'utf8'));
  ok(JSON.stringify(salvo.state?.people ?? {}).includes('Leve Teste'), 'fechar logo depois de mudar perdeu a conta nova');

  ({ app, page } = await abrir());
  await page.waitForTimeout(1500);
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); }).catch(() => {});
  // 0.40.1: "Conecte suas ferramentas" só abre depois das boas-vindas; fecha também.
  await page.waitForSelector('.itg-back', { timeout: 3000 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.itg-back', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  ok(!/Como você quer ser chamado/.test(await page.locator('body').innerText()), 'a conta não voltou depois de fechar');
  const memoria = await page.evaluate(() => navigator.deviceMemory);
  const leveAntes = await page.evaluate(() => document.documentElement.classList.contains('leve'));
  ok(leveAntes === (memoria !== undefined && memoria <= 4), `modo automático: memória ${memoria} GB, leve ${leveAntes}`);
  await ir(page, '/ajustes'); await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Desempenho' }).click(); await page.waitForTimeout(300);
  await page.getByRole('group', { name: 'Modo leve' }).getByRole('button', { name: 'Sempre leve' }).click(); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.classList.contains('leve')), '"Sempre leve" não ligou a classe leve');
  const blur = await page.evaluate(() => { const d = document.createElement('div'); d.style.backdropFilter = 'blur(8px)'; document.body.append(d); const v = getComputedStyle(d).backdropFilter; d.remove(); return v; });
  ok(blur === 'none', 'modo leve devia tirar o desfoque: ' + blur);
  // aviso de memória alta vindo do processo principal
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('memoria:alta', true));
  await page.waitForTimeout(300);
  ok(/usando muita memória/.test(await page.locator('.cfg-sec').innerText()), 'o aviso de memória alta não apareceu em Desempenho');
  if (pasta) await page.screenshot({ path: path.join(pasta, 'desempenho-ajustes.png') });
  await page.getByRole('group', { name: 'Modo leve' }).getByRole('button', { name: 'Completo' }).click(); await page.waitForTimeout(300);
  ok(!(await page.evaluate(() => document.documentElement.classList.contains('leve'))), '"Completo" devia desligar o modo leve');
  await app.close();
} catch (e) { erros.push(String(e).slice(0, 400)); }
console.log(erros.length ? '- ' + erros.join('\n- ') + `\nleve-app: ${erros.length} falha(s)` : 'leve-app: sem erros');
process.exit(erros.length ? 1 : 0);
