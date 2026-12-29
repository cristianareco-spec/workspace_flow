// 0.48: a Jornada no app de verdade (Electron). Cria pelo menu, arrasta um passo para outra raia, exporta os arquivos pelo "Salvar como", fecha na hora e abre de novo: tudo continua lá.
// Uso: npm run build && xvfb-run -a node tests/jornada-app-0.48.mjs [pasta para fotos e arquivos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), pasta = process.argv[2];
let n = 0; const erros = [], ok = (c, m) => { if (c) n++; else erros.push(m); }, ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-jornada-')), saida = pasta ? path.resolve(pasta) : ud;
const abrir = async () => {
  const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 }), page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 900)); page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e)); page.on('console', (m) => { if (m.type() === 'error' && /Content Security|Refused/.test(m.text())) erros.push('bloqueado: ' + m.text().slice(0, 200)); });
  return { app, page };
};
const foto = (page, nome) => pasta && page.screenshot({ path: path.join(saida, nome) });
// O que está gravado no disco, que é o que volta quando o app abre.
const dados = async (page) => { await page.waitForTimeout(1500); for (const f of fs.readdirSync(ud, { recursive: true }).map(String).filter((f) => /\.json$/.test(f) && !/backup|copia/i.test(f))) { const s = fs.readFileSync(path.join(ud, f), 'utf8'); if (!s.includes('jornada')) continue; let r = null; const olha = (x, k = 0) => { if (r || k > 12) return; if (typeof x === 'string') { if (x.startsWith('{')) try { olha(JSON.parse(x), k + 1); } catch { /* texto comum */ } return; } if (!x || typeof x !== 'object') return; if (x.type === 'jornada' && x.data?.passos) { r = x.data; return; } for (const v of Object.values(x)) olha(v, k + 1); }; olha(JSON.parse(s)); if (r) return r; } return null; };
try {
  let { app, page } = await abrir();
  await page.getByPlaceholder('Como você quer ser chamado').fill('Jornada Teste'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(1500);
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(() => page.keyboard.press('Escape')).catch(() => {}); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(1000);
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 420, y: 160 } }); await page.getByText('Criar aqui…').first().click(); await page.getByRole('option', { name: /^Jornada\./ }).first().click(); await page.waitForTimeout(900);
  await page.locator('.react-flow__node-jornada .jn-desenho svg').waitFor(); await foto(page, 'jornada-app-criada.png');
  const antes = await dados(page); ok(antes?.passos?.length > 0, 'a jornada criada não foi guardada');

  // arrastar o primeiro passo para outra raia, com o mouse
  const alvo = (id) => page.locator(`.react-flow__node-jornada [data-peca="passo:${id}"]`).first();
  const p0 = antes.passos[0], outra = antes.papeis.find((x) => x.id !== p0.papel), la = antes.passos.find((x) => x.papel === outra.id);
  const a = await alvo(p0.id).boundingBox(), b = await alvo(la.id).boundingBox();
  await page.mouse.click(a.x + a.width / 2, a.y + 6); await page.waitForTimeout(250);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 20, { steps: 4 }); await page.mouse.move(a.x + a.width / 2, b.y + b.height / 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(900);
  const depois = await dados(page); ok(depois.passos.find((x) => x.id === p0.id)?.papel === outra.id, 'o passo arrastado não mudou de raia'); await foto(page, 'jornada-app-arrastada.png');

  // cada arquivo sai pelo "Salvar como" do sistema e chega inteiro ao disco
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); const no = await page.locator('.react-flow__node-jornada').boundingBox(); await page.mouse.click(no.x + 4, no.y + 4); await page.waitForTimeout(400);
  const linha = page.locator('.sp-row', { hasText: 'Exportar só esta jornada' }); await linha.scrollIntoViewIfNeeded(); await foto(page, 'jornada-app-exportar.png');
  for (const [nome, ext, teste] of [['PowerPoint', 'pptx', (x) => x.readUInt32LE(0) === 0x04034b50 && x.includes('ppt/slides/slide1.xml')], ['PDF', 'pdf', (x) => x.subarray(0, 5).toString() === '%PDF-' && /%%EOF\s*$/.test(x.toString('latin1'))], ['Imagem PNG', 'png', (x) => x.subarray(1, 4).toString() === 'PNG']]) {
    const arq = path.join(saida, `jornada-app.${ext}`); fs.rmSync(arq, { force: true }); await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }); }, arq);
    await linha.getByRole('button', { name: nome, exact: true }).click(); for (let i = 0; i < 60 && !(fs.existsSync(arq) && fs.statSync(arq).size); i++) await page.waitForTimeout(250); await page.waitForTimeout(300);
    ok(fs.existsSync(arq) && teste(fs.readFileSync(arq)), `${nome}: o arquivo não saiu inteiro`);
  }
  await app.close();

  ({ app, page } = await abrir()); await page.waitForTimeout(1500);
  await page.waitForSelector('.bv-fundo', { timeout: 2000 }).then(() => page.keyboard.press('Escape')).catch(() => {});
  if (!(await page.locator('.react-flow__node-jornada').count())) { await page.getByText('Espaço novo').first().click(); await page.waitForTimeout(1500); }
  await page.locator('.react-flow__node-jornada .jn-desenho svg').waitFor(); await foto(page, 'jornada-app-reaberta.png');
  ok(JSON.stringify(await dados(page)) === JSON.stringify(depois), 'depois de reabrir a jornada mudou'); await app.close();
} catch (e) { erros.push(String(e).slice(0, 500)); }
try { fs.rmSync(ud, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* no Windows a pasta pode ainda estar em uso: o sistema limpa depois */ }
console.log(erros.length ? '- ' + erros.join('\n- ') + `\njornada-app: ${erros.length} falha(s)` : `jornada-app: sem erros (${n} ok)`); process.exit(erros.length ? 1 : 0);
