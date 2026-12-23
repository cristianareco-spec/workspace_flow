// Tela "Rede da empresa" no app de verdade (0.33): testar um endereço, salvar token de serviço do Access,
// conferir que o segredo nunca aparece de novo e remover.
// Uso: npm run build && xvfb-run -a node tests/rede-tela-app-0.33.mjs [pasta para fotos]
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
const srv = http.createServer((_q, s) => s.end('ok')); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-rede-'));
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000, env: { ...process.env, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' } });
const page = await app.firstWindow();
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const SEG = 'segredo-de-teste-1234567890';
const r = {};
try {
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
  // 0.37: a boas-vindas da primeira abertura (app novo) fica na frente; Esc pula e deixa a lista de primeiros passos
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.getByRole('link', { name: 'Ajustes' }).first().click(); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Rede da empresa' }).click(); await page.waitForTimeout(400);
  r.titulo = await page.getByRole('heading', { name: 'Rede da empresa' }).count();
  await page.getByLabel('Endereço para testar').fill(`http://127.0.0.1:${srv.address().port}/`);
  await page.getByRole('button', { name: 'Testar', exact: true }).click();
  await page.getByLabel('Resultado do teste').waitFor({ timeout: 15000 });
  r.resultado = await page.getByLabel('Resultado do teste').innerText();
  ok(/Respondeu 200/.test(r.resultado), 'teste de endereço não respondeu 200: ' + r.resultado);
  ok(/Caminho/.test(r.resultado), 'teste não mostrou o caminho');
  // endereço do login do Access é recusado
  await page.getByLabel('Endereço do sistema').fill('equipe.cloudflareaccess.com');
  await page.getByLabel('Client ID do token de serviço').fill('abcdef123456.access');
  await page.getByLabel('Client Secret do token de serviço').fill(SEG);
  await page.getByRole('button', { name: 'Salvar token' }).click(); await page.waitForTimeout(400);
  r.recusa = await page.getByRole('status').filter({ hasText: /\S/ }).last().innerText(); // a última que diz alguma coisa: há uma sempre pronta e vazia para o leitor de tela
  ok(/não o da página de login/.test(r.recusa), 'aceitou o endereço do login do Access: ' + r.recusa);
  await page.getByLabel('Endereço do sistema').fill('https://sistema.empresa.com.br/painel');
  await page.getByRole('button', { name: 'Salvar token' }).click(); await page.waitForTimeout(500);
  r.salvou = await page.getByText('sistema.empresa.com.br', { exact: true }).count();
  ok(r.salvou === 1, 'token não apareceu na lista');
  r.camposLimpos = (await page.getByLabel('Client Secret do token de serviço').inputValue()) === '';
  ok(r.camposLimpos, 'segredo continuou no campo');
  await page.getByLabel('Endereço para testar').fill('');
  if (pasta) await page.screenshot({ path: `${pasta}/rede-empresa.png` });
  // reabrir a seção: segredo não volta para a tela em lugar nenhum
  await page.getByRole('button', { name: 'Armazenamento' }).click(); await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Rede da empresa' }).click(); await page.waitForTimeout(500);
  const html = await page.content();
  ok(!html.includes(SEG), 'o segredo apareceu na tela');
  ok(await page.getByText('sistema.empresa.com.br', { exact: true }).count() === 1, 'token sumiu ao reabrir');
  await page.getByRole('button', { name: 'Remover token de sistema.empresa.com.br' }).click(); await page.waitForTimeout(400);
  ok(await page.getByText('sistema.empresa.com.br', { exact: true }).count() === 0, 'não removeu');
  r.cofreSemTextoAberto = !fs.readFileSync(path.join(ud, 'chaves.bin')).toString('latin1').includes('sistema.empresa.com.br') || 'texto aberto (sem DPAPI no Linux de teste)';
} catch (e) { erros.push(String(e).slice(0, 400)); }
await app.close(); srv.close();
console.log(JSON.stringify({ errors: erros, ...r }));
process.exit(erros.length ? 1 : 0);
