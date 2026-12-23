// Processos e Plantonista no app de verdade (0.37): Electron, conta nova, monta pelo texto, constrói,
// edita o processo e contrata o Plantonista (a ronda sai sem IA e não muda o quadro).
// Uso: npm run build && xvfb-run -a node tests/processos-app-0.37.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
import { licencaDeTeste, ativarPlano } from './util-licenca.mjs';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
// 0.41: o Plantonista é do Pro; o teste ativa uma licença de teste antes dele
const lic = licencaDeTeste('Equipe Processos');
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-processos-'));
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], env: { ...process.env, TRAMA_CHAVE_LICENCA_TESTE: lic.chave }, timeout: 40000 });
const page = await app.firstWindow();
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.setDefaultTimeout(30000);
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const foto = async (n) => { if (pasta) await page.screenshot({ path: path.join(pasta, n + '.png') }); };
try {
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
  // 0.37: a boas-vindas da primeira abertura (app novo) fica na frente; Esc pula e deixa a lista de primeiros passos
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  // Com a chave de teste a cobrança vale desde o começo: a licença entra antes de criar o primeiro espaço
  const ir = (pg, r) => pg.evaluate((x) => { history.pushState({}, '', '#' + x); window.dispatchEvent(new PopStateEvent('popstate')); }, r);
  await ativarPlano(page, ir, lic.licenca); await ir(page, '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Novo espaço' });
  await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
  // no app, sem assinatura logada: o botão de IA explica por que não dá, o texto funciona
  await dlg.getByLabel('Descreva seu processo').fill('Comercial: Lead, Reunião, Proposta, Ganho\nImplantação: Kickoff, Configuração, No ar');
  await page.waitForTimeout(1500);
  await dlg.getByRole('button', { name: 'Montar pelo texto' }).click();
  ok(await dlg.locator('.pm-proc').count() === 2, 'processos pelo texto');
  ok(await dlg.locator('.pm-lig').count() === 1, 'comercial → implantação não ligou sozinho');
  await foto('app-1-montador');
  await dlg.getByRole('button', { name: /Construir 2 processos/ }).click();
  await page.waitForSelector('.pipe-el');
  await page.waitForTimeout(1500);
  ok(await page.locator('.pipe-el').count() === 7, 'fases no quadro: ' + await page.locator('.pipe-el').count());
  ok(await page.locator('.ppc').count() === 0, 'nasceu com cards');
  ok(await page.locator('.pipe-nome:not(.so-cor)').count() === 2, 'nome do processo repetido');
  await foto('app-2-quadro');
  await page.locator('.pipe-el', { hasText: 'Reunião' }).first().getByRole('button', { name: 'Configurar fase' }).click();
  await page.getByRole('button', { name: /Editar processo/ }).click();
  const jan = page.getByRole('dialog', { name: /^Editar processo/ });
  await jan.getByLabel('Nome do processo').fill('Vendas');
  await jan.getByRole('button', { name: 'Fase', exact: true }).click();
  await jan.getByRole('button', { name: 'Salvar processo' }).click();
  await page.waitForTimeout(800);
  ok(await page.locator('.pipe-el').count() === 8, 'fase nova não entrou');
  ok((await page.locator('.pipe-nome:not(.so-cor)').allTextContents()).some((t) => /Vendas/i.test(t)), 'nome não mudou');
  // Plantonista
  await page.goto(page.url().replace(/#.*$/, '') + '#/novelos').catch(() => {});
  await page.evaluate(() => { location.hash = '#/novelos'; });
  await page.waitForSelector('.nv-oficios');
  await page.getByRole('button', { name: 'Usar o modelo Plantonista' }).click();
  const z = page.getByRole('dialog', { name: 'Criar um novelo' });
  await z.getByLabel(/^Nome/).fill('Vigia');
  // no Electron o fundo 3D anima sem parar e o clique comum espera a tela "assentar": dispara direto
  await z.getByRole('button', { name: /Pronto/ }).dispatchEvent('click');
  await z.getByRole('button', { name: 'Criar novelo', exact: true }).dispatchEvent('click');
  await page.waitForTimeout(4500);
  const m = page.locator('.nv-membro', { hasText: 'Vigia' });
  await m.getByText(/Última ronda/i).first().waitFor({ timeout: 12000 }).catch(() => {});
  ok(/Última ronda/i.test(await m.innerText()), 'primeira ronda não saiu: ' + (await m.innerText()).slice(0, 300));
  ok(/Tudo em dia/.test(await m.innerText()), 'quadro sem cards deveria estar em dia: ' + await m.innerText());
  await foto('app-3-plantonista');
} catch (e) { erros.push('falhou: ' + String(e).slice(0, 1500)); await foto('app-erro'); }
await app.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'processos-app: sem erros');
process.exit(erros.length ? 1 : 0);
