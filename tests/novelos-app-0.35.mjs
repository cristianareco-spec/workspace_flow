// Novelos no app de verdade (0.35): abre a página, cria um novelo do zero e confere que ele entra na equipe
// com o bichinho de pelúcia desenhado (WebGL) e os motores de IA listados.
// Uso: npm run build && xvfb-run -a node tests/novelos-app-0.35.mjs [pasta para fotos]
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
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-novelos-'));
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
const page = await app.firstWindow();
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.setDefaultTimeout(40000);
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const r = {};
try {
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
  // 0.37: a boas-vindas da primeira abertura (app novo) fica na frente; Esc pula e deixa a lista de primeiros passos
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.getByRole('link', { name: 'Novelos' }).first().click();
  await page.waitForSelector('.nv-oficios');
  r.motores = await page.locator('.nv-motores, .nv-faixa').first().innerText().catch(() => '');
  ok(/Claude/.test(r.motores) && /Codex/.test(r.motores) && /Gemini/.test(r.motores), 'faixa de motores incompleta: ' + r.motores);
  // 0.39: a pelúcia 3D carrega sob demanda; espera ela chegar antes de contar
  await page.waitForFunction(() => document.querySelectorAll('canvas.nv-pelucia').length >= 5, null, { timeout: 15000 }).catch(() => {});
  r.pelucias = await page.locator('canvas.nv-pelucia').count();
  ok(r.pelucias >= 5, 'bichinhos de pelúcia não foram desenhados: ' + r.pelucias);
  // o canvas tem desenho de verdade (não está vazio)
  r.pintado = await page.locator('canvas.nv-pelucia').first().evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n / (d.length / 4); });
  ok(r.pintado > 0.1, 'o bichinho saiu em branco: ' + r.pintado);
  if (pasta) await page.screenshot({ path: path.join(pasta, 'novelos-app-01-pagina.png') });
  await page.getByRole('button', { name: 'Criar novelo' }).first().click();
  const z = page.getByRole('dialog');
  r.semNome = await z.getByRole('button', { name: 'Criar novelo' }).isDisabled();
  ok(r.semNome, 'sem nome o botão deveria estar desligado');
  await z.getByPlaceholder('Novo novelo').fill('Bolota');
  await z.getByRole('button', { name: 'Azul', exact: true }).first().click();
  await page.waitForTimeout(500);
  if (pasta) await page.screenshot({ path: path.join(pasta, 'novelos-app-02-criar.png') });
  await z.getByRole('button', { name: 'Criar novelo' }).click();
  await page.waitForTimeout(600);
  r.equipe = await page.getByText('Bolota').count();
  ok(r.equipe >= 1, 'o novelo criado não entrou na equipe');
  // passar o mouse acorda o bichinho sem erro (sem placa de vídeo, a esta altura ele já virou o desenho simples: 0.41)
  await page.locator('.nv-av').first().hover(); await page.waitForTimeout(800);
  if (pasta) await page.screenshot({ path: path.join(pasta, 'novelos-app-03-equipe.png') });
} catch (e) { erros.push('exceção: ' + String(e).slice(0, 300)); }
await app.close();
fs.rmSync(ud, { recursive: true, force: true });
console.log(JSON.stringify(r));
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'novelos-app: sem erros');
process.exit(erros.length ? 1 : 0);
