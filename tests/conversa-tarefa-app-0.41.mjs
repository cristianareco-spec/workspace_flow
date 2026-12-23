/**
 * No app de verdade (0.41): a conversa de uma tarefa continua inteira depois de fechar e abrir o trama, e "Sempre neste
 * projeto" vale para a próxima tarefa dele. O app, o Git, os ganchos e o terminal são reais; o agente é um programa de mentira.
 *   npm run build && xvfb-run -a node tests/conversa-tarefa-app-0.41.mjs [pasta das fotos]
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { abrirFrota, raiz } from './apoio/app-frota.mjs';
const { _electron } = createRequire(import.meta.url)('playwright'), eletron = createRequire(import.meta.url)('electron');
const pasta = process.argv[2], um = await abrirFrota(pasta), { app, page, ok, foto, ud, T, falhou, fechar, erros } = um;
const falas = (p) => p.locator('.fcv > ol > li').evaluateAll((l) => l.map((x) => (x.classList.contains('voce') ? 'voce: ' : 'agente: ') + (x.querySelector('.fcv-balao')?.textContent ?? '').split('\n')[0]));
const passos = (p) => p.locator('.fcv-fala.agente').last().locator('.fcv-fez li').allInnerTexts().then((l) => l.map((x) => x.replace(/\s+/g, ' ').trim()));
let outro;
try {
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByRole('button', { name: 'Trazer um projeto' }).or(page.getByRole('button', { name: 'Nova tarefa' })).first().waitFor();
  const cria = async (p, pedido) => { await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await p.locator('.fr-nova').waitFor(); await p.waitForTimeout(500); if (await p.locator('.fr-nova').getByRole('button', { name: /Escolher/ }).count()) await p.locator('.fr-nova').getByRole('button', { name: /Escolher/ }).first().click(); await p.getByLabel('O que você quer?').fill(pedido); await p.locator('.fr-nova').getByRole('button', { name: 'Começar' }).click(); await p.locator('.fr-nova').waitFor({ state: 'detached' }); };
  await cria(page, 'Primeira tarefa\nler preco.txt\ncomando npm test\nescrever preco.txt um|2'); await page.locator('.fr-painel').waitFor(); await page.getByRole('tab', { name: 'Conversa' }).click();
  const pede = page.locator('.fcv .fr-perm'); await pede.waitFor(); await page.waitForTimeout(900); await foto('pede'); await pede.getByRole('button', { name: 'Sempre neste projeto' }).click(); await page.getByText('Terminei.').waitFor();
  const antes = await falas(page), fez = await passos(page); ok(JSON.stringify(antes) === JSON.stringify(['voce: Primeira tarefa', 'agente: Terminei.']), 'a conversa: ' + JSON.stringify(antes)); ok(JSON.stringify(fez) === JSON.stringify(['Leu preco.txt', 'Conferiu npm test', 'Editou preco.txt']), 'o que ele fez: ' + JSON.stringify(fez)); await foto('terminou');
  // fecha o app e abre de novo, com os mesmos dados
  await Promise.race([app.close().catch(() => {}), new Promise((r) => setTimeout(r, 6000)).then(() => app.process().kill('SIGKILL'))]);
  outro = await _electron.launch({ executablePath: eletron, args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000, env: { ...process.env, HOME: T, SHELL: '/bin/sh', PATH: path.join(T, 'bin') + ':' + process.env.PATH } });
  const p = await outro.firstWindow(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push('erro na página: ' + e)); await outro.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1440, 900)); await p.waitForTimeout(1200);
  await p.evaluate(() => { location.hash = '#/frota'; }); await p.locator('.fr-cartao .fr-titulo', { hasText: 'Primeira tarefa' }).click(); await p.getByRole('tab', { name: 'Conversa' }).click(); await p.locator('.fcv li').first().waitFor();
  ok(JSON.stringify([await falas(p), await passos(p)]) === JSON.stringify([antes, fez]), 'depois de reabrir: ' + JSON.stringify(await falas(p))); if (pasta) { await p.waitForTimeout(400); await p.screenshot({ path: `${pasta}/reabriu.png` }); }
  // o projeto lembra: a tarefa nova roda o mesmo comando sem perguntar
  await p.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await p.locator('.fr-painel').waitFor({ state: 'detached' }); await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); await p.locator('.fr-nova .fr-sem code').waitFor(); ok(await p.locator('.fr-nova .fr-sem code').innerText() === 'npm test', 'Nova tarefa mostra o que o projeto deixa');
  await p.getByLabel('O que você quer?').fill('Segunda tarefa\ncomando npm test'); await p.locator('.fr-nova').getByRole('button', { name: 'Começar' }).click(); await p.locator('.fr-painel').waitFor(); await p.getByRole('tab', { name: 'Conversa' }).click(); await p.getByText('Terminei.').waitFor(); ok(await p.locator('.fr-perm').count() === 0, 'a segunda não pergunta'); if (pasta) await p.screenshot({ path: `${pasta}/segunda.png` });
} catch (e) { await falhou(e); }
if (outro) await Promise.race([outro.close().catch(() => {}), new Promise((r) => setTimeout(r, 6000)).then(() => outro.process().kill('SIGKILL'))]);
await fechar();
