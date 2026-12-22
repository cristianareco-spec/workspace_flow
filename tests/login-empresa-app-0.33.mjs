// Login da empresa nas telas do app (0.33): configurar em Ajustes, entrar pelo botão com logo,
// pessoa nova com o papel da empresa e modo "só pela conta da empresa" com saída de emergência do dono.
// O provedor é simulado no processo principal (o fluxo OpenID de verdade é testado em tests/sso-0.33/main.cjs).
// Uso: npm run build && xvfb-run -a node tests/login-empresa-app-0.33.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { licencaDeTeste, ativarPlano } from './util-licenca.mjs';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-sso-'));
// 0.41: o login da empresa é do Pro; o teste ativa uma licença de teste pela tela.
const lic = licencaDeTeste('Empresa Teste');
const ir = (pg, rota) => pg.evaluate((r) => { history.pushState({}, '', '#' + r); window.dispatchEvent(new PopStateEvent('popstate')); }, rota);
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], env: { ...process.env, TRAMA_CHAVE_LICENCA_TESTE: lic.chave }, timeout: 40000 });
const page = await app.firstWindow();
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const foto = async (n) => { if (pasta) await page.screenshot({ path: `${pasta}/${n}.png` }); };
// Provedor simulado: quem "entra" na próxima vez.
const proximo = (pessoa) => app.evaluate(({ ipcMain }, p) => {
  ipcMain.removeHandler('sso:entrar'); ipcMain.handle('sso:entrar', async () => { await new Promise((r) => setTimeout(r, 300)); return p; });
  ipcMain.removeHandler('sso:testar'); ipcMain.handle('sso:testar', async () => ({ emissor: 'https://login.empresa.com.br/realms/empresa' }));
}, pessoa);
const r = {};
try {
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByPlaceholder('4 a 8 números').fill('1234');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
  // 0.37: a boas-vindas da primeira abertura (app novo) fica na frente; Esc pula e deixa a lista de primeiros passos
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.waitForSelector('.itg-back', { timeout: 3000 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.itg-back', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await ativarPlano(page, ir, lic.licenca);
  await page.getByRole('link', { name: 'Ajustes' }).first().click(); await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Login da empresa' }).click(); await page.waitForTimeout(300);
  ok(await page.locator('.sso-prov img').count() === 3, 'faltam os logos dos provedores');
  r.logosCarregados = await page.locator('.sso-prov img').evaluateAll((l) => l.every((i) => i.complete && i.naturalWidth > 0));
  ok(r.logosCarregados, 'algum logo não carregou');
  await page.getByRole('radio', { name: /Keycloak/ }).click();
  await page.getByLabel('Client ID').fill('trama');
  await page.getByLabel('Endereço do realm').fill('https://login.empresa.com.br/realms/empresa');
  await page.getByLabel('Domínios liberados').fill('empresa.com.br');
  await page.getByLabel('Grupos admin').fill('trama-admin');
  await page.getByLabel('Grupos editor').fill('trama-editor');
  await proximo({ email: 'ana@empresa.com.br', nome: 'Ana Souza', papel: 'leitor', provedor: 'keycloak', chave: 'c-ana' });
  await page.getByRole('button', { name: 'Verificar' }).click(); await page.waitForTimeout(300);
  ok(/Configuração encontrada/.test(await page.getByRole('status').last().innerText()), 'verificar não respondeu');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click(); await page.waitForTimeout(400);
  r.salvo = JSON.parse(fs.readFileSync(path.join(ud, 'login-empresa.json'), 'utf8'));
  ok(r.salvo.provedor === 'keycloak' && r.salvo.porta === 53682, 'configuração não gravada: ' + JSON.stringify(r.salvo));
  await page.getByRole('button', { name: 'Entrar com Keycloak' }).click(); await page.waitForTimeout(900);
  r.conferido = await page.getByRole('status').last().innerText();
  ok(/Funcionou: ana@empresa.com.br entraria como Leitor/.test(r.conferido), 'conferência não mostrou o resultado: ' + r.conferido);
  ok(await page.locator('.sb-out').locator('xpath=..').innerText().then((t) => /Ana/.test(t) && /Dono/.test(t)), 'conferir mudou quem está usando');
  await foto('login-empresa');
  // Entrada: botão com logo + lista
  await page.getByRole('button', { name: 'Sair' }).click(); await page.waitForTimeout(1600);
  ok(await page.getByRole('button', { name: 'Entrar com Keycloak' }).count() === 1, 'botão da empresa não aparece na entrada');
  ok(await page.getByRole('button', { name: 'Entrar como Ana' }).count() === 1, 'lista de pessoas sumiu sem o modo obrigatório');
  await foto('login-empresa-entrada');
  // Pessoa nova da empresa entra com o papel vindo dos grupos
  await proximo({ email: 'bruno@empresa.com.br', nome: 'Bruno Lima', papel: 'editor', provedor: 'keycloak', chave: 'c-bruno' });
  await page.getByRole('button', { name: 'Entrar com Keycloak' }).click(); await page.waitForTimeout(1200);
  r.bruno = await page.locator('.sb-out').locator('xpath=..').innerText();
  ok(/Bruno Lima/.test(r.bruno) && /Editor/.test(r.bruno), 'Bruno não entrou como editor: ' + r.bruno);
  // Bruno (da empresa) não entra pela lista sem passar pela empresa
  await page.getByRole('button', { name: 'Sair' }).click(); await page.waitForTimeout(800);
  await proximo({ email: 'bruno@empresa.com.br', nome: 'Bruno Lima', papel: 'leitor', provedor: 'keycloak', chave: 'c-bruno' });
  await page.getByRole('button', { name: 'Entrar como Bruno Lima' }).click(); await page.waitForTimeout(1200);
  r.brunoLeitor = await page.locator('.sb-out').locator('xpath=..').innerText();
  ok(/Bruno Lima/.test(r.brunoLeitor) && /Leitor/.test(r.brunoLeitor), 'clicar no Bruno não passou pela empresa (papel não atualizou): ' + r.brunoLeitor);
  // Dono liga o modo obrigatório
  await page.getByRole('button', { name: 'Sair' }).click(); await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Entrar como Ana' }).click(); await page.waitForTimeout(200);
  await page.getByLabel('PIN').fill('1234'); await page.getByRole('button', { name: 'Entrar', exact: true }).click(); await page.waitForTimeout(900);
  await page.getByRole('link', { name: 'Ajustes' }).first().click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Login da empresa' }).click(); await page.waitForTimeout(400);
  await page.getByLabel('Exigir login da empresa').check();
  await page.getByRole('button', { name: 'Salvar', exact: true }).click(); await page.waitForTimeout(400);
  await page.getByRole('link', { name: 'Pessoas' }).first().click(); await page.waitForTimeout(500);
  ok(await page.getByRole('button', { name: 'Tirar', exact: true }).count() === 0, 'dá para tirar o PIN do dono com o login exigido');
  await page.getByRole('button', { name: 'Sair' }).click(); await page.waitForTimeout(800);
  ok(await page.getByRole('button', { name: /^Entrar como/ }).count() === 0, 'modo obrigatório ainda mostra a lista');
  await foto('login-empresa-obrigatorio');
  await page.getByRole('button', { name: 'Sou o dono deste computador' }).click(); await page.waitForTimeout(300);
  ok(await page.getByRole('button', { name: 'Entrar como Ana' }).count() === 1, 'saída de emergência do dono não aparece');
  ok(await page.getByRole('button', { name: 'Entrar como Bruno Lima' }).count() === 0, 'mostrou outra pessoa na saída do dono');
  const html = await page.content();
  ok(!/id_token|access_token/.test(html), 'token apareceu na tela');
} catch (e) { erros.push(String(e).slice(0, 500)); }
await app.close();
console.log(JSON.stringify({ errors: erros, ...r }));
process.exit(erros.length ? 1 : 0);
