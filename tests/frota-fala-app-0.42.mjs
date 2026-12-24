/**
 * No app de verdade (0.42.1): falar com o agente pela conversa da tarefa. Com ele trabalhando, o recado espera na fila e
 * vai sozinho quando a vez acaba; parado, vai na hora; parado no meio, o recado reabre o agente. O cartão aberto no
 * Workspace estica pelo canto. O app, o Git, os ganchos e o terminal são reais; o agente é um programa de mentira.
 *   npm run build && xvfb-run -a node tests/frota-fala-app-0.42.mjs [pasta das fotos]
 */
import { abrirFrota } from './apoio/app-frota.mjs';
const pasta = process.argv[2], { page, ok, foto, falhou, fechar } = await abrirFrota(pasta);
const igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const falas = () => page.locator('.fcv > ol > li').evaluateAll((l) => l.map((x) => (x.classList.contains('voce') ? (x.classList.contains('espera') ? 'fila: ' : 'voce: ') : 'agente: ') + (x.querySelector('.fcv-balao')?.textContent ?? '').split('\n')[0]));
const passos = () => page.locator('.fcv-fala.agente').last().locator('.fcv-fez li').allInnerTexts().then((l) => l.map((x) => x.replace(/\s+/g, ' ').trim()));
const aba = (em = '.fr-painel') => page.locator(`${em} [role=tab][aria-selected=true]`).innerText().then((x) => x.trim());
const campo = (em = '.fr-painel') => page.locator(em).getByLabel('Escrever para o agente');
const ate = async (f, ms = 20_000) => { const fim = Date.now() + ms; for (;;) { const v = await f(); if (v || Date.now() > fim) return v; await page.waitForTimeout(120); } };
try {
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByRole('button', { name: 'Trazer um projeto' }).or(page.getByRole('button', { name: 'Nova tarefa' })).first().waitFor();
  const cria = async (pedido) => { await page.getByRole('button', { name: 'Nova tarefa' }).first().click(); await page.locator('.fr-nova').waitFor(); await page.waitForTimeout(500); if (await page.locator('.fr-nova').getByRole('button', { name: /Escolher/ }).count()) await page.locator('.fr-nova').getByRole('button', { name: /Escolher/ }).first().click(); await page.getByLabel('O que você quer?').fill(pedido); await page.locator('.fr-nova').getByRole('button', { name: 'Começar' }).click(); await page.locator('.fr-nova').waitFor({ state: 'detached' }); };

  /* ---------- trabalhando: o recado espera na fila ---------- */
  await cria('Recado na fila\nler preco.txt\nesperar 6000\nescrever preco.txt um|2'); await page.locator('.fr-painel').waitFor(); await page.locator('.fcv-fala.viva').waitFor();
  igual(await aba(), 'Conversa', 'com o agente trabalhando, a tarefa abre na conversa');
  igual(await page.locator('.fcv-fala.viva .agv').getAttribute('data-vivo'), 'claude', 'o Claude aparece trabalhando');
  igual(await page.locator('.fcv-compor').getAttribute('data-onde'), 'fila', 'trabalhando: o campo põe na fila');
  await campo().fill('escrever nota.txt chegou'); await campo().press('Enter'); await page.locator('.fcv-fala.voce.espera').waitFor();
  igual(await falas(), ['voce: Recado na fila', 'agente: ', 'fila: escrever nota.txt chegou'], 'o recado espera embaixo da vez do agente'); await foto('na-fila');
  /* ---------- a vez acaba: a fila vai sozinha, e o agente faz o que o recado pede ---------- */
  ok(await ate(async () => (await falas()).join('|') === 'voce: Recado na fila|agente: Terminei.|voce: escrever nota.txt chegou|agente: Terminei.'), 'a fila foi sozinha e o agente respondeu: ' + JSON.stringify(await falas()));
  igual(await passos(), ['Editou nota.txt'], 'ele fez o que o recado pedia'); ok(await page.locator('.fcv-fala.voce.espera').count() === 0, 'nada ficou esperando');
  igual(await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('trama.frota.fila') ?? '{}')).flat().length), 0, 'a fila guardada esvaziou'); await foto('entregue');
  /* ---------- parado: o recado vai na hora ---------- */
  ok(await ate(async () => (await page.locator('.fcv-compor').getAttribute('data-onde')) === 'agora', 6000), 'parado: o campo manda na hora');
  await campo().fill('escrever outra.txt oi'); await campo().press('Enter');
  ok(await ate(async () => (await falas()).slice(-2).join('|') === 'voce: escrever outra.txt oi|agente: Terminei.'), 'o recado direto chegou e foi respondido: ' + JSON.stringify(await falas()));
  igual(await passos(), ['Editou outra.txt'], 'e o agente fez o que ele pedia'); igual((await falas()).filter((x) => x === 'voce: escrever outra.txt oi').length, 1, 'o recado aparece uma vez só');
  await page.getByRole('tab', { name: /Mudanças/ }).click(); ok(await ate(async () => (await page.locator('.fr-arqs').innerText().catch(() => '')).includes('nota.txt'), 6000), 'o arquivo do recado está nas mudanças');
  await page.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await page.locator('.fr-painel').waitFor({ state: 'detached' });

  /* ---------- parou no meio: o recado reabre o agente ---------- */
  await cria('Vai parar\nler preco.txt\nmorrer'); await page.locator('.fr-painel').waitFor();
  ok(await ate(async () => /Parou no meio/.test(await page.locator('.fr-painel .fr-ph-i').innerText())), 'o agente parou no meio: ' + await page.locator('.fr-painel .fr-ph-i').innerText());
  if (await aba() !== 'Conversa') await page.getByRole('tab', { name: 'Conversa' }).click();
  ok(await ate(async () => (await page.locator('.fcv-compor').getAttribute('data-onde')) === 'agora', 6000), 'parado no meio: dá para escrever'); ok(await page.locator('.fcv-fala.viva').count() === 0, 'ninguém trabalhando: nenhum ícone se mexe'); await foto('parou');
  await campo().fill('escrever volta.txt sim'); await campo().press('Enter');
  ok(await ate(async () => (await falas()).slice(-2).join('|') === 'voce: escrever volta.txt sim|agente: Terminei.'), 'o recado reabriu o agente, e ele respondeu: ' + JSON.stringify(await falas()));
  igual(await passos(), ['Editou volta.txt'], 'reaberto, ele fez o que o recado pedia'); await foto('reabriu');
  await page.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await page.locator('.fr-painel').waitFor({ state: 'detached' });

  /* ---------- no Workspace: o cartão aberto estica pelo canto, e a letra cresce ---------- */
  await page.getByRole('tab', { name: 'Workspace' }).click(); await page.locator('.react-flow__node').first().waitFor(); await page.waitForTimeout(2200);
  await page.locator('.tt-tarefa .fr-titulo', { hasText: 'Recado na fila' }).first().click(); await page.locator('.tt-aberto').waitFor(); await page.waitForTimeout(1300);
  const zoom = () => page.locator('.react-flow__viewport').evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a), tam = async () => { const c = await page.locator('.tt-aberto').boundingBox(), z = await zoom(); return [Math.round(c.width / z), Math.round(c.height / z)]; };
  igual(await tam(), [500, 520], 'no app: o cartão abre no tamanho de sempre');
  const cb = await page.locator('.tt-aberto .tt-canto').boundingBox(), z = await zoom();
  await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await page.mouse.down(); await page.mouse.move(cb.x + cb.width / 2 + 50, cb.y + cb.height / 2 + 20, { steps: 4 }); await page.mouse.move(cb.x + cb.width / 2 + 100, cb.y + cb.height / 2 + 40, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(900);
  const novo = await tam(); ok(Math.abs(novo[0] - 500 - Math.round(100 / z)) <= 2 && Math.abs(novo[1] - 520 - Math.round(40 / z)) <= 2, `no app: o canto estica o cartão (${novo}, zoom ${z})`);
  igual(await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('trama.frota.aberto') ?? '{}')).length), 1, 'no app: o tamanho fica guardado'); await foto('esticado');
  igual(await aba('.tt-aberto'), 'Resumo', 'no app: pronta para revisar, abre no resumo'); await page.locator('.tt-aberto').getByRole('tab', { name: 'Conversa' }).click(); await page.locator('.tt-aberto .fcv-balao').first().waitFor();
  const px = () => page.locator('.tt-aberto .fcv-balao').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), de = await px();
  await page.locator('.tt-aberto').getByRole('button', { name: 'Letra grande' }).click(); await page.waitForTimeout(300); ok(Math.abs(await px() - de * 1.25) < 0.06, `no app: a letra grande cresce (${de} → ${await px()})`);
  // o terminal de verdade acompanha a letra
  await page.locator('.tt-aberto').getByRole('tab', { name: 'Terminal' }).click(); await page.locator('.tt-aberto .xterm').waitFor(); await page.waitForTimeout(900);
  const linha = () => page.locator('.tt-aberto .xterm-rows > div').first().evaluate((e) => e.getBoundingClientRect().height).catch(() => 0), grande = await linha();
  await page.locator('.tt-aberto').getByRole('button', { name: 'Letra normal' }).click(); await page.waitForTimeout(900); const normal = await linha();
  ok(grande > normal && normal > 0, `no app: a linha do terminal é mais alta com a letra grande (${grande} px contra ${normal} px)`); await foto('terminal');
} catch (e) { await falhou(e); }
await fechar();
