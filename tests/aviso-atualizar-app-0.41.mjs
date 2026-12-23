/**
 * O aviso "Atualizando para a versão X em 60s" fica sempre à vista: por cima de qualquer janela do trama. Antes, com uma
 * janela aberta, a contagem corria escondida e o app reiniciava sem a pessoa ver. Com a janela de pagamento, que o próprio
 * navegador põe por cima de tudo, a contagem espera.
 *
 *   npx vite build && xvfb-run -a node tests/aviso-atualizar-app-0.41.mjs [pasta para fotos]
 */
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), fotos = process.argv[2], D = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-aviso-'));
let erros = 0; const ok = (c, m) => { if (!c) erros++; console.log(`${c ? 'ok    ' : 'FALHOU'} ${m}`); };
const app = await _electron.launch({ executablePath: req('electron'), args: [process.env.APP_ASAR || raiz, '--no-sandbox', `--user-data-dir=${D}`], timeout: 60000 });
try {
  const p = await app.firstWindow(); p.setDefaultTimeout(9000); await p.waitForLoadState('load');
  const tamanho = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]), foto = async (n) => { if (fotos) { fs.mkdirSync(fotos, { recursive: true }); await p.screenshot({ path: path.join(fotos, `${n}.png`) }); } };
  await tamanho(1280, 760); await p.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await p.getByRole('button', { name: /Criar conta do dono e entrar/ }).click(); await p.locator('[role=dialog]').first().waitFor(); await p.waitForTimeout(900);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('update:status', { status: 'ready', version: '9.9.9' }));
  const aviso = p.locator('.toast', { hasText: 'Atualizando para a versão 9.9.9' }), falta = async () => Number(/em (\d+)s/.exec(await aviso.innerText())[1]); await aviso.waitFor(); await p.waitForTimeout(500);
  // à vista de verdade: quem está no ponto de cada botão é o próprio botão, e não uma janela por cima
  const aVista = () => aviso.locator('button').evaluateAll((l) => l.length === 2 && l.every((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }));
  ok(await p.locator('[role=dialog]:visible').count() > 0 && await aVista(), 'com uma janela aberta, o aviso fica por cima dela'); await foto('1-com-janela');
  await tamanho(1024, 640); await p.waitForTimeout(400); ok(await aVista(), 'também na menor janela do computador'); await foto('2-menor'); await tamanho(1280, 760);
  const a = await falta(); await p.waitForTimeout(2300); ok(await falta() < a, 'a contagem corre');
  await p.evaluate(() => { const d = document.createElement('dialog'); d.id = 'pagar'; d.textContent = 'Pagamento'; document.body.append(d); d.showModal(); }); await p.waitForTimeout(300); const b = await falta(); await p.waitForTimeout(2600); ok(await falta() === b, 'com a janela de pagamento aberta, a contagem espera');
  await p.evaluate(() => document.getElementById('pagar').remove()); await p.waitForTimeout(2300); ok(await falta() < b, 'fechou o pagamento, ela continua');
  for (let i = 0; i < 6 && await p.locator('[role=dialog]:visible, .bv-fundo').count(); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); } ok(await aVista(), 'sem janela nenhuma, continua à vista'); await foto('3-sem-janela');
  await aviso.getByRole('button', { name: 'Depois' }).click(); await aviso.waitFor({ state: 'detached' }); ok(true, '"Depois" tira o aviso');
} catch (e) { ok(false, String(e.message).split('\n').slice(0, 3).join(' | ')); }
await app.close(); fs.rmSync(D, { recursive: true, force: true }); console.log(erros ? `\n${erros} falha(s)` : '\ntudo certo'); process.exit(erros ? 1 : 0);
