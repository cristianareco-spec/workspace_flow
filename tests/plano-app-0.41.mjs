// 0.41, no app instalado (Electron, sem a demonstração): plano Grátis.
// - 1 espaço ativo; o 2º mostra o limite no lugar das áreas (arquivados não contam: tests/planos-dados-0.41.mjs);
// - 2 novelos; o 3º mostra o limite; o Plantonista leva o selo Pro;
// - Pessoas: só você entra, as outras pessoas ficam como responsáveis; a entrada mostra só o dono;
// - Ajustes → Plano: uso em barras e o que o Pro acrescenta; licença errada recusada, certa ativa o Pro;
// - no Pro: o 2º espaço abre, a pessoa ganha papel, a entrada mostra a equipe; tirar a licença volta ao Grátis sem apagar.
// Uso: npm run build && xvfb-run -a node tests/plano-app-0.41.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { licencaDeTeste, ativarPro } from './util-licenca.mjs';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-plano41-'));
const foto = async (page, n) => { if (pasta) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(pasta, n + '.png') }); } };
const ir = (page, rota) => page.evaluate((r) => { history.pushState({}, '', '#' + r); window.dispatchEvent(new PopStateEvent('popstate')); }, rota);
const lic = licencaDeTeste('Padaria Sol');
let app;
try {
  app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], env: { ...process.env, TRAMA_CHAVE_LICENCA_TESTE: lic.chave }, timeout: 40000 });
  const page = await app.firstWindow();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1500, 900));
  await page.getByPlaceholder('Como você quer ser chamado').fill('Dona Teste');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.waitForSelector('.itg-back', { timeout: 3000 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.itg-back', { state: 'detached', timeout: 5000 }); }).catch(() => {});

  // Espaços: 1 cabe
  const novoEspaco = async () => { await ir(page, '/'); await page.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); return page.getByRole('dialog', { name: 'Novo espaço' }); };
  for (let i = 1; i <= 1; i++) {
    const d = await novoEspaco();
    await d.getByLabel('Nome do espaço').fill('Espaço ' + i);
    await d.getByRole('button', { name: 'Começar em branco' }).click();
    await page.waitForSelector('.cv-header', { timeout: 10000 });
  }
  let d = await novoEspaco();
  const limite = await d.locator('.lim-plano').innerText().catch(() => '');
  ok(/limite do plano/i.test(limite) && /1 espaço ativo/.test(limite) && /Arquive/.test(limite), '2º espaço devia mostrar o limite: ' + limite);
  ok(!(await d.getByRole('button', { name: 'Começar em branco' }).count()), 'no limite, não oferece começar em branco');
  await foto(page, 'plano-limite-espaco');
  await d.getByRole('button', { name: 'Fechar' }).first().click();
  const estado = () => page.evaluate(() => { dispatchEvent(new Event('trama:gravar')); return null; });
  await estado();

  // Ajustes → Plano
  await ir(page, '/ajustes?secao=plano');
  await page.waitForSelector('.pln-cards');
  const pl = await page.evaluate(() => ({
    gratis: document.querySelector('.pln-card[aria-label="Plano Grátis"]')?.textContent ?? '',
    pro: document.querySelector('.pln-card.pro')?.textContent ?? '',
    seu: document.querySelector('.pln-card.atual')?.getAttribute('aria-label'),
    campo: !!document.querySelector('#pln-lic'),
    barras: [...document.querySelectorAll('.pln-med em')].map((e) => e.style.width),
  }));
  ok(pl.seu === 'Plano Grátis', 'o plano atual devia ser o Grátis: ' + pl.seu);
  ok(/Espaços ativos\s*1 de 1/.test(pl.gratis) && /Novelos\s*0 de 2/.test(pl.gratis), 'uso errado: ' + pl.gratis);
  ok(pl.barras[0] === '100%', 'barra de espaços cheia: ' + pl.barras);
  ok(/Equipe com acesso/.test(pl.pro) && /Plantonista/.test(pl.pro) && !/em breve/i.test(pl.pro), 'o Pro devia listar o que acrescenta: ' + pl.pro);
  ok(pl.campo, 'com a chave (de teste) no app, oferece ativar a licença');
  await foto(page, 'plano-ajustes');

  // Login da empresa: Pro
  await page.locator('.cfg-nav').getByRole('button', { name: 'Login da empresa' }).click();
  await page.waitForTimeout(400);
  ok(/É do plano Pro/.test(await page.locator('.cfg-sec').first().innerText()), 'login da empresa devia pedir o Pro');

  // Novelos: 2 cabem; o Plantonista tem selo Pro
  await ir(page, '/novelos');
  await page.waitForSelector('.nv-oficios');
  ok(/Plantonista\s*Pro/.test(await page.locator('.nv-oficio', { hasText: 'Plantonista' }).first().innerText()), 'o Plantonista devia ter o selo Pro');
  for (const nome of ['Bolota', 'Pingo']) {
    await page.getByRole('button', { name: 'Criar novelo' }).first().click();
    const z = page.getByRole('dialog');
    await z.getByPlaceholder('Novo novelo').fill(nome);
    await z.getByRole('button', { name: 'Criar novelo' }).evaluate((b) => b.click()); // o botão fica no fim da janela, abaixo da dobra em 900 px
    await page.waitForTimeout(700);
  }
  await page.getByRole('button', { name: 'Criar novelo' }).first().click();
  const lim2 = await page.getByRole('dialog').locator('.lim-plano').innerText().catch(() => '');
  ok(/até 2 novelos/.test(lim2) && /Demita/.test(lim2), '3º novelo devia mostrar o limite: ' + lim2);
  await foto(page, 'plano-limite-novelo');
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await page.waitForTimeout(300);

  // Pessoas: só você entra; a pessoa nova é responsável
  await ir(page, '/pessoas');
  await page.waitForSelector('.pes-lista');
  ok(/só você entra no app/.test(await page.locator('.pes-plano').innerText().catch(() => '')), 'Pessoas devia explicar o Grátis');
  await page.getByLabel('Nome da pessoa').fill('Ana Teste'); await page.getByRole('button', { name: 'Adicionar' }).click(); await page.waitForTimeout(400);
  const ana = await page.locator('.pes-row', { hasText: '' }).filter({ has: page.locator('input[aria-label="Nome de Ana Teste"]') }).innerText();
  ok(/Responsável/.test(ana) && /Não entra/.test(ana), 'Ana devia ser responsável, sem entrada: ' + ana.replace(/\s+/g, ' '));
  ok(!(await page.getByLabel('Papel de Ana Teste').count()), 'no Grátis, sem escolher papel para outra pessoa');
  const gestor = await page.locator('.pes-pg').first().innerText();
  ok(/Ana Teste\s*Responsável/.test(gestor) && !/Ana Teste\s*Editor/.test(gestor), 'a visão do gestor devia mostrar Ana como responsável');
  await foto(page, 'plano-pessoas');

  // Entrada: só a dona
  await page.getByRole('button', { name: /Sair/ }).first().click();
  await page.waitForSelector('.login', { timeout: 8000 });
  await page.waitForTimeout(600);
  const quem = await page.locator('.login-pb').allInnerTexts();
  ok(quem.length === 1 && /Dona Teste/.test(quem[0]), 'no Grátis, a entrada devia mostrar só a dona: ' + quem.join(' | '));
  await page.getByRole('button', { name: 'Entrar como Dona Teste' }).click();
  await page.waitForTimeout(800);

  // Licença adulterada: recusada
  await ir(page, '/ajustes?secao=plano');
  await page.waitForSelector('#pln-lic');
  const [a0, a1, a2] = lic.licenca.split('.');
  await page.fill('#pln-lic', `${a0}.${a1}x.${a2}`);
  await page.getByRole('button', { name: 'Ativar' }).click();
  await page.waitForTimeout(500);
  ok(!(await page.locator('.pln-card.pro.atual').count()), 'licença adulterada não pode ativar o Pro');
  // Licença certa: Pro
  await ativarPro(page, ir, lic.licenca);
  ok(/Ativo para Padaria Sol/.test(await page.locator('.pln-ativa').innerText()), 'o Pro devia dizer para quem está ativo');
  await foto(page, 'plano-pro');
  d = await novoEspaco();
  ok(await d.getByRole('button', { name: 'Começar em branco' }).count() === 1, 'no Pro, o 2º espaço abre');
  await d.getByRole('button', { name: 'Fechar' }).first().click();
  await ir(page, '/pessoas');
  await page.waitForSelector('.pes-lista');
  ok(await page.getByLabel('Papel de Ana Teste').count() === 1 && !(await page.locator('.pes-plano').count()), 'no Pro, Ana ganha papel');
  // Tirar a licença: volta ao Grátis e nada some
  await ir(page, '/ajustes?secao=plano');
  await page.getByRole('button', { name: 'Tirar a licença' }).click();
  await page.waitForTimeout(400);
  ok(await page.locator('.pln-card.atual').getAttribute('aria-label') === 'Plano Grátis', 'tirar a licença volta ao Grátis');
  await ir(page, '/');
  await page.waitForTimeout(400);
  ok(await page.locator('text=Espaço 1').count() > 0, 'os espaços continuam lá');
} catch (e) {
  erros.push(String(e).slice(0, 600));
} finally {
  await app?.close().catch(() => {});
  fs.rmSync(ud, { recursive: true, force: true });
}
if (erros.length) { console.log(erros.map((e) => '- ' + e).join('\n')); console.log(`plano-app: ${erros.length} falha(s)`); process.exit(1); }
console.log('plano-app: sem erros');
