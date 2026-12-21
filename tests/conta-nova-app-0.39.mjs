// 0.39 (beta): conta nova de verdade no app instalado. Dados antigos (formato < 2) vão para backups/
// e o app começa do zero, sem exemplos nem pessoas inventadas. Depois, a conta nova continua de uma abertura para outra.
// Uso: npm run build && xvfb-run -a node tests/conta-nova-app-0.39.mjs [pasta para fotos]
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
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-conta-'));
// dados do formato antigo, com gente que não existe
fs.writeFileSync(path.join(ud, 'dados.json'), JSON.stringify({ version: 1, state: { me: 'p1', people: { p1: { name: 'Fulano Antigo' }, p2: { name: 'Pessoa Inventada' } }, spaces: {} } }));
const abrir = async () => {
  const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
  const page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1500, 900));
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  return { app, page };
};
try {
  let { app, page } = await abrir();
  await page.getByPlaceholder('Como você quer ser chamado').waitFor();
  const backups = fs.readdirSync(path.join(ud, 'backups')).filter((f) => f.startsWith('antes-da-conta-nova-'));
  ok(backups.length === 1, 'os dados antigos não foram guardados em backups: ' + backups);
  ok(fs.existsSync(path.join(ud, 'conta-nova')), 'marcador da conta nova');
  await page.getByPlaceholder('Como você quer ser chamado').fill('Beta Teste');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  const corpo = await page.locator('body').innerText();
  ok(!/Fulano Antigo|Pessoa Inventada/.test(corpo), 'apareceu gente dos dados antigos');
  ok(!/Atividade recente/.test(corpo), 'Atividade recente numa conta nova');
  await page.evaluate(() => { history.pushState({}, '', '#/pessoas'); window.dispatchEvent(new PopStateEvent('popstate')); });
  await page.waitForTimeout(1200);
  const pessoas = await page.locator('body').innerText();
  ok(/Beta Teste/.test(pessoas) && !/Fulano Antigo|Pessoa Inventada/.test(pessoas), 'Pessoas não está só com a conta nova');
  if (pasta) await page.screenshot({ path: path.join(pasta, 'beta-conta-nova.png') });
  await page.waitForTimeout(1200); // dá tempo de salvar em dados.json
  await app.close();
  const salvo = JSON.parse(fs.readFileSync(path.join(ud, 'dados.json'), 'utf8'));
  ok(salvo.version === 2, 'versão dos dados: ' + salvo.version);
  ok(!!salvo.state?.conta?.id, 'a conta ganhou um código');
  // segunda abertura: a conta continua, nada é zerado de novo
  ({ app, page } = await abrir());
  await page.waitForTimeout(2500);
  ok(await page.getByPlaceholder('Como você quer ser chamado').count() === 0, 'pediu para criar conta de novo');
  ok(fs.readdirSync(path.join(ud, 'backups')).filter((f) => f.startsWith('antes-da-conta-nova-')).length === 1, 'zerou de novo na segunda abertura');
  await app.close();
} catch (e) { erros.push('falhou: ' + (e?.message ?? e)); }
console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'conta-nova-app: sem erros');
process.exit(erros.length ? 1 : 0);
