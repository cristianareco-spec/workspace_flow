// 0.41: projeto de casa no app de verdade (Electron). Desenha, vê o 3D, fecha o app na hora e abre de novo: a casa e o custo continuam iguais.
// Uso: npm run build && xvfb-run -a node tests/casa-app-0.41.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), pasta = process.argv[2];
let n = 0; const erros = [], ok = (c, m) => { if (c) n++; else erros.push(m); }, ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-casa-'));
const abrir = async () => {
  const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--user-data-dir=' + ud], timeout: 40000 }), page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 900)); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && /Content Security|Refused/.test(m.text())) erros.push('bloqueado: ' + m.text().slice(0, 200)); });
  return { app, page };
};
const valor = async (p) => Number((await p.locator('.cs-obra b').innerText()).replace(/[^\d]/g, ''));
try {
  let { app, page } = await abrir();
  await page.getByPlaceholder('Como você quer ser chamado').fill('Casa Teste'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(1500);
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(() => page.keyboard.press('Escape')).catch(() => {}); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(1000);
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 500, y: 300 } }); await page.getByText('Criar aqui…').first().click(); await page.getByRole('option', { name: /^Projeto de casa\./ }).first().click(); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Abrir projeto' }).click(); await page.locator('.cs-card', { hasText: '3 quartos' }).first().click(); await page.waitForTimeout(400); const v0 = await valor(page);
  const r = await page.evaluate(() => { const e = [...document.querySelectorAll('.cs-svg .cp-par .c')].map((x) => x.getBoundingClientRect()).filter((x) => x.height > x.width * 4).sort((a, b) => b.right - a.right)[0]; return { x: e.x + e.width / 2, y: e.y + e.height * 0.8 }; });
  await page.mouse.move(r.x, r.y); await page.mouse.down(); await page.mouse.move(r.x + 30, r.y, { steps: 4 }); await page.mouse.move(r.x + 60, r.y, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(300);
  const v1 = await valor(page); ok(v1 > v0 + 5000, `esticar a parede não mudou o valor: ${v0} → ${v1}`);
  // conta nova: a lista "Primeiros passos" não pode cobrir os pavimentos
  ok(await page.evaluate(() => { const e = document.querySelector('.cs [aria-label="Pavimentos"]'), r = e.getBoundingClientRect(); return [[.2, .2], [.5, .5], [.8, .9]].every(([x, y]) => e.contains(document.elementFromPoint(r.x + r.width * x, r.y + r.height * y))); }), 'algo cobre a lista de pavimentos');
  // Sem placa de vídeo (aqui e no GitHub), cada quadro do 3D leva uns 2 s e um clique passa de 10 s: enquanto o 3D está aberto, o limite é maior.
  page.setDefaultTimeout(90000); await page.getByRole('tab', { name: '3D', exact: true }).click(); await page.locator('.cs-3d canvas').waitFor(); await page.waitForTimeout(3000); if (pasta) await page.screenshot({ path: path.join(pasta, 'casa-app-3d.png'), timeout: 90000 }).catch((e) => console.log('sem a foto do 3D (o desenho sem placa de vídeo demorou): ' + String(e).slice(0, 80))); // a foto é prova, não é conferência
  await page.getByRole('button', { name: 'Fechar o projeto' }).click(); await page.locator('.cs-3d canvas').waitFor({ state: 'detached' }); page.setDefaultTimeout(15000); await page.waitForTimeout(500);
  // a foto do card mora neste computador; no espaço exportado ela vai junto, dentro do arquivo
  const arq = path.join(ud, 'saida.trama.json'); await page.waitForTimeout(700); ok(/^trama:/.test(await page.locator('.cs-el img').first().getAttribute('src').catch(() => '') ?? ''), 'o card ficou sem a foto do 3D');
  await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }); }, arq); await page.getByRole('button', { name: 'Compartilhar' }).click(); await page.getByRole('button', { name: /^Exportar espaço ?Arquivo/ }).click(); await page.waitForTimeout(1500);
  { const d = JSON.parse(fs.readFileSync(arq, 'utf8')), v = d.board.nodes.find((x) => x.type === 'casa')?.data.preview ?? '', k = v.replace('trama-arq:', ''); ok(v.startsWith('trama-arq:') && /^data:image\//.test(d.arquivos[k] ?? ''), `a foto do card não foi no arquivo: ${String(v).slice(0, 60)}`); }
  await page.keyboard.press('Escape'); await app.close();

  ({ app, page } = await abrir()); await page.waitForTimeout(1500);
  await page.waitForSelector('.bv-fundo', { timeout: 2000 }).then(() => page.keyboard.press('Escape')).catch(() => {});
  if (!(await page.locator('.react-flow__node-casa').count())) { await page.getByText('Espaço novo').first().click(); await page.waitForTimeout(1500); }
  if (pasta) await page.screenshot({ path: path.join(pasta, 'casa-app-reaberto.png') });
  const card = Number((await page.locator('.cs-el .bs-total b').innerText()).replace(/[^\d]/g, '')); ok(Math.abs(card - v1) < 2, `depois de reabrir o card mostra ${card}, antes era ${v1}`);
  await app.close();
} catch (e) { erros.push(String(e).slice(0, 500)); }
try { fs.rmSync(ud, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* no Windows a pasta pode ainda estar em uso: o sistema limpa depois */ }
console.log(erros.length ? '- ' + erros.join('\n- ') + `\ncasa-app: ${erros.length} falha(s)` : `casa-app: sem erros (${n} ok)`); process.exit(erros.length ? 1 : 0);
