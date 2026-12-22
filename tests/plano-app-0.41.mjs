// 0.41, no app (Electron, sem a demonstração), com a cobrança valendo pela chave de teste.
// - sem licença: nada novo nasce (Espaços, Novelos), o aviso é o do kit e o que existe continua aberto;
// - assinar sem servidor de cobrança explica o erro e nunca libera;
// - Pessoas: só o dono entra, as outras são responsáveis; o login da empresa em Ajustes segue sem trava;
// - licença adulterada recusada, certa ativa o plano trama; tirar a licença não apaga nada.
// Uso: npm run build && xvfb-run -a node tests/plano-app-0.41.mjs [pasta para fotos]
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
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-plano41-'));
const foto = async (page, n) => { if (pasta) { await page.waitForTimeout(350); await page.screenshot({ path: path.join(pasta, n + '.png') }); } };
const ir = (page, rota) => page.evaluate((r) => { history.pushState({}, '', '#' + r); window.dispatchEvent(new PopStateEvent('popstate')); }, rota);
const lic = licencaDeTeste('Padaria Sol');
let app;
try {
  app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], env: { ...process.env, TRAMA_CHAVE_LICENCA_TESTE: lic.chave }, timeout: 40000 });
  const page = await app.firstWindow();
  page.setDefaultTimeout(20000);
  // Modo leve: aqui não há placa de vídeo, o guarda aparece como foto (o 3D é conferido em pelucia-0.41).
  await page.evaluate(() => localStorage.setItem('trama-leve', 'sempre')); await page.reload();
  page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1500, 900));
  await page.getByPlaceholder('Como você quer ser chamado').fill('Dona Teste');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.waitForSelector('.itg-back', { timeout: 3000 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.itg-back', { state: 'detached', timeout: 5000 }); }).catch(() => {});

  // Com a cobrança valendo (chave de teste) e sem licença: sem plano. Nada novo nasce; o aviso é o do kit.
  const janela = () => page.locator('dialog.kp-janela[open] .kp-titulo').textContent({ timeout: 6000 }).catch(() => '');
  const fecharJanela = async () => { await page.keyboard.press('Escape'); await page.waitForSelector('dialog.kp-janela[open]', { state: 'detached', timeout: 5000 }).catch(() => {}); };
  const novoEspaco = async () => { await ir(page, '/'); await page.getByRole('button', { name: 'Novo espaço', exact: true }).first().click(); };
  await ir(page, '/'); await page.waitForTimeout(500);
  ok(await page.locator('.kp-card').count() === 1, 'sem plano, o card trancado aparece na grade de Espaços');
  await novoEspaco();
  ok(/quantos espaços quiser/.test(await janela()), 'Novo espaço sem plano devia abrir o bloqueio');
  ok(!(await page.getByRole('dialog', { name: 'Novo espaço' }).count()), 'o diálogo de Novo espaço não abre');
  await foto(page, 'plano-bloqueio-espaco');
  await fecharJanela();

  // Novelos: a tela inteira pede o plano, com o guarda
  await ir(page, '/novelos');
  await page.waitForSelector('.kp-tela .kp-guarda');
  ok(!(await page.locator('.nv-pg').count()), 'Novelos trancada por inteiro');
  await foto(page, 'plano-novelos');
  await page.getByRole('button', { name: 'Ver o plano trama' }).click();
  await page.waitForSelector('.kp-plano.principal');
  // A cobrança ainda não existe: assinar explica, sem liberar nada
  await page.getByRole('button', { name: 'Assinar o plano trama' }).click(); await page.waitForTimeout(900);
  ok(/não passou/.test(await page.locator('dialog.kp-janela[open]').innerText()), 'assinar sem servidor explica o erro');
  await fecharJanela();
  ok(await page.locator('.kp-tela').count() === 1, 'abrir o pagamento nunca libera o plano');

  // Ajustes → Meu plano e Login da empresa (sem trava, como o kit manda)
  await ir(page, '/ajustes?secao=plano');
  await page.waitForSelector('.kp-meu');
  ok(/Sem plano/.test(await page.locator('.kp-meu').innerText()) && await page.locator('#kp-lic').count() === 1, 'Meu plano: sem plano e com o campo da licença');
  await foto(page, 'plano-ajustes');
  await page.locator('.cfg-nav').getByRole('button', { name: 'Login da empresa' }).click(); await page.waitForTimeout(400);
  ok(await page.getByRole('radiogroup', { name: 'Provedor de login' }).count() === 1, 'o login da empresa continua sem trava em Ajustes');

  // Pessoas: só você entra; a pessoa nova é responsável
  await ir(page, '/pessoas');
  await page.waitForSelector('.pes-lista');
  ok(/só você entra no app/.test(await page.locator('.pes-plano').innerText().catch(() => '')), 'Pessoas devia explicar quem entra');
  await page.getByLabel('Nome da pessoa').fill('Ana Teste'); await page.getByRole('button', { name: 'Adicionar' }).click(); await page.waitForTimeout(400);
  const ana = await page.locator('.pes-row', { hasText: '' }).filter({ has: page.locator('input[aria-label="Nome de Ana Teste"]') }).innerText();
  ok(/Responsável/.test(ana) && /Não entra/.test(ana), 'Ana devia ser responsável, sem entrada: ' + ana.replace(/\s+/g, ' '));
  ok(!(await page.getByLabel('Papel de Ana Teste').count()), 'sem o plano, sem escolher papel para outra pessoa');
  const gestor = await page.locator('.pes-pg').first().innerText();
  ok(/Ana Teste\s*Responsável/.test(gestor) && !/Ana Teste\s*Editor/.test(gestor), 'a visão do gestor devia mostrar Ana como responsável');
  await foto(page, 'plano-pessoas');

  // Entrada: só a dona
  await page.getByRole('button', { name: /Sair/ }).first().click();
  await page.waitForSelector('.login', { timeout: 8000 });
  await page.waitForTimeout(600);
  const quem = await page.locator('.login-pb').allInnerTexts();
  ok(quem.length === 1 && /Dona Teste/.test(quem[0]), 'sem o plano, a entrada devia mostrar só a dona: ' + quem.join(' | '));
  await page.getByRole('button', { name: 'Entrar como Dona Teste' }).click();
  await page.waitForTimeout(800);

  // Licença adulterada: recusada
  await ir(page, '/ajustes?secao=plano');
  await page.waitForSelector('#kp-lic');
  const [a0, a1, a2] = lic.licenca.split('.');
  await page.fill('#kp-lic', `${a0}.${a1}x.${a2}`);
  await page.getByRole('button', { name: 'Ativar' }).click();
  await page.waitForTimeout(500);
  ok(/Sem plano/.test(await page.locator('.kp-meu').innerText()), 'licença adulterada não pode ativar');
  // Licença certa: plano trama
  await ativarPlano(page, ir, lic.licenca);
  ok(/Plano trama/.test(await page.locator('.kp-meu').innerText()) && /Padaria Sol/.test(await page.locator('.kp-licenca').innerText()), 'Meu plano diz o plano e de quem é a licença');
  await foto(page, 'plano-ativo');
  for (const nome of ['Espaço 1', 'Espaço 2']) {
    await novoEspaco();
    const d = page.getByRole('dialog', { name: 'Novo espaço' });
    await d.getByLabel('Nome do espaço').fill(nome);
    await d.getByRole('button', { name: 'Começar em branco' }).click();
    await page.waitForSelector('.cv-header', { timeout: 10000 });
  }
  await ir(page, '/novelos'); await page.waitForSelector('.nv-oficios');
  ok(!(await page.locator('.kp-tela, .kp-selo, .kp-guarda, .kp-veu, .kp-card').count()), 'com o plano, nenhuma peça de bloqueio');
  await page.getByRole('button', { name: 'Criar novelo' }).first().click();
  const z = page.getByRole('dialog');
  await z.getByPlaceholder('Novo novelo').fill('Bolota');
  await z.getByRole('button', { name: 'Criar novelo' }).evaluate((x) => x.click());
  await page.waitForTimeout(700);
  ok(/Bolota/.test(await page.locator('.nv-pg').innerText()), 'com o plano, o novelo nasce');
  await ir(page, '/pessoas');
  await page.waitForSelector('.pes-lista');
  ok(await page.getByLabel('Papel de Ana Teste').count() === 1 && !(await page.locator('.pes-plano').count()), 'com o plano, Ana ganha papel');
  // Tirar a licença: nada some, só criar volta a pedir o plano
  await ir(page, '/ajustes?secao=plano');
  await page.getByRole('button', { name: 'Tirar a licença' }).click();
  await page.waitForTimeout(400);
  ok(/Sem plano/.test(await page.locator('.kp-meu').innerText()), 'tirar a licença volta para sem plano');
  await ir(page, '/');
  await page.waitForTimeout(400);
  ok(await page.locator('text=Espaço 1').count() > 0 && await page.locator('text=Espaço 2').count() > 0, 'os espaços continuam lá');
  await page.locator('a', { hasText: 'Espaço 2' }).first().click();
  ok(await page.waitForSelector('.cv-header', { timeout: 8000 }).then(() => true, () => false), 'um espaço que já existe abre sem plano');
} catch (e) {
  erros.push(String(e).slice(0, 600));
} finally {
  await app?.close().catch(() => {});
  fs.rmSync(ud, { recursive: true, force: true });
}
if (erros.length) { console.log(erros.map((e) => '- ' + e).join('\n')); console.log(`plano-app: ${erros.length} falha(s)`); process.exit(1); }
console.log('plano-app: sem erros');
