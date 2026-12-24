// Jeitos de trabalhar (0.41) no app de verdade: lá o endereço das telas mora no próprio # (HashRouter), e a Ajuda precisa
// abrir pelo link, trocar de tópico e voltar sem perder o caminho. Também: o fio puxa com o que aconteceu no computador.
// Uso: npm run build && xvfb-run -a node tests/jeitos-app-0.41.mjs [pasta para fotos]
import { abrirFrota } from './apoio/app-frota.mjs';
const { page, proj, ok, foto, fechar, falhou } = await abrirFrota(process.argv[2]);
const rota = () => page.evaluate(() => location.hash), nome = () => page.locator('.jt-painel .tit h2').first().innerText(), feitos = () => page.locator('.jt-passo').evaluateAll((l) => l.map((x) => x.classList.contains('feito')));
const igual = (a, b, o) => ok(JSON.stringify(a) === JSON.stringify(b), `${o}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`), menu = (n) => page.locator('.sb-item', { hasText: n }).first().click();
try {
  await page.addStyleTag({ content: '.bv-lista { display: none !important }' });
  await menu('Ajuda'); await page.locator('.jt-painel').waitFor(); igual(await nome(), 'Um espaço por cliente', 'a Ajuda abre nos jeitos');
  await page.getByRole('tab', { name: 'Criar software com agentes' }).click(); await page.waitForTimeout(500); igual([await nome(), await rota()], ['A primeira tarefa', '#/ajuda#jeito-primeira-tarefa'], 'o endereço continua sendo o da Ajuda');
  // trocar de tópico no menu da Ajuda e recarregar não quebra o caminho
  await page.locator('.cfg-nav').getByRole('button', { name: /Várias assinaturas/ }).first().click(); await page.locator('.guia-steps').waitFor(); igual(await rota(), '#/ajuda#varias-assinaturas', 'tópico no endereço'); await page.reload(); await page.locator('.guia-steps').waitFor(); ok(await page.locator('h2.guia-titulo', { hasText: 'Várias assinaturas' }).isVisible(), 'recarregar volta ao mesmo tópico');
  await page.addStyleTag({ content: '.bv-lista { display: none !important }' });
  // o modelo de pedido abre a janela de verdade, e a tarefa criada estica o fio
  await page.evaluate(() => { location.hash = '#/ajuda#jeito-pedido-claro'; }); await page.locator('.jt-painel').waitFor(); await page.waitForTimeout(500); igual(await nome(), 'Um pedido que o agente entende', 'link para um jeito'); await page.locator('.jt-passo').getByRole('button', { name: 'Usar o modelo' }).click();
  const d = page.getByRole('dialog', { name: 'Nova tarefa' }), campo = d.getByLabel('O que você quer?'); await campo.waitFor(); ok((await campo.inputValue()).startsWith('Onde: \n'), 'o modelo chega na janela'); await foto('modelo');
  await d.getByRole('button', { name: /Escolher pasta|Trocar/ }).click(); await d.getByText('ramo main').waitFor();
  await campo.fill('Onde: preco.txt\nescrever preco.txt um|dois|quatro\nEstá certo quando: aparece quatro'); await d.getByRole('button', { name: 'Começar' }).click(); await d.waitFor({ state: 'detached' });
  await page.locator('.fr-painel').getByText('Pronto para você revisar').first().waitFor({ timeout: 15000 });
  // quem abriu a tarefa com o agente trabalhando fica na conversa (0.42); o caminho para conferir está no resumo
  await page.locator('.fr-painel').getByRole('tab', { name: 'Resumo' }).click(); await page.getByRole('button', { name: 'Como conferir sem programar' }).click(); await page.locator('.jt-painel').waitFor(); await page.waitForTimeout(400); igual(await nome(), 'Conferir sem saber programar', 'da revisão para o jeito de conferir');
  await page.goBack(); await page.locator('.fr-quadro').waitFor(); ok((await rota()).startsWith('#/frota'), 'voltar traz para a Frota: ' + await rota());
  await page.evaluate(() => { location.hash = '#/ajuda#jeito-primeira-tarefa'; }); await page.locator('.jt-painel').waitFor(); await page.waitForTimeout(900); igual(await feitos(), [true, true, true, false], 'agente, projeto e tarefa de verdade esticam o fio'); await foto('fio');
  ok(!!proj, 'projeto');
} catch (e) { await falhou(e); }
await fechar();
