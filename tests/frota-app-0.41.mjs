// Frota (0.41) no app de verdade: cria tarefas para dois agentes, responde permissões na tela, abre o terminal,
// revisa, pede ajuste, resolve conflito, junta ao projeto e descarta. Os programas "claude" e "codex" são o agente
// de mentira (tests/apoio/agente-falso.cjs); Git, terminais, ganchos e telas são reais.
// Uso: npm run build && xvfb-run -a node tests/frota-app-0.41.mjs [pasta para fotos]
import fs from 'node:fs'; import path from 'node:path';
import { abrirFrota } from './apoio/app-frota.mjs';
const { app, page, proj, g, ok, foto, fechar, falhou } = await abrirFrota(process.argv[2]);
const cartao = (t) => page.locator('.fr-cartao', { hasText: t }); const col = (n) => page.locator(`.fr-col.c-${n}`);
const painel = page.locator('.fr-painel');
const msgs = () => app.evaluate(() => globalThis.__d.msgs.map((m) => m.message));
const criar = async (pedido, agente) => {
  await page.getByRole('button', { name: /Nova tarefa|Criar a primeira/ }).first().click();
  const d = page.getByRole('dialog', { name: 'Nova tarefa' });
  if (await d.getByRole('button', { name: 'Escolher pasta' }).count()) await d.getByRole('button', { name: 'Escolher pasta' }).click();
  await d.getByText('ramo main').waitFor(); await d.locator('textarea').fill(pedido);
  if (agente) await d.locator('.fr-agentes label', { hasText: agente }).click();
  await foto('nova-' + (agente || 'claude')); await d.getByRole('button', { name: 'Começar' }).click(); await d.waitFor({ state: 'detached' });
  await painel.waitFor(); await painel.getByRole('button', { name: 'Fechar', exact: true }).click(); await painel.waitFor({ state: 'detached' });
};
try {
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByText('Nenhuma tarefa ainda.').waitFor(); await foto('vazio');

  await criar('Preço maior na página inicial\ncomando npm test\nescrever preco.txt um|AAA|tres\nescrever nova/tela.txt oi');
  await criar('Aviso de frete grátis\nescrever preco.txt um|BBB|tres\ncomando git push origin main', 'Codex');
  await criar('Relatório de vendas do mês\nescrever rel.txt a\nesperar 60000');
  // permissões na tela, com o aviso do comando perigoso
  await cartao('Preço maior').getByRole('button', { name: 'Permitir', exact: true }).waitFor(); ok(await col('validando').locator('.fr-cartao', { hasText: 'Preço maior' }).count() === 1, 'teste aparece em Validando');
  await cartao('Aviso de frete').getByText('Envia ou publica algo fora deste computador.').waitFor(); ok(await cartao('Aviso de frete').getByRole('button', { name: 'Sempre' }).count() === 0, 'perigoso sem "sempre"');
  ok((await page.locator('.sb-item', { hasText: 'Frota' }).locator('.sb-badge').textContent()) === '2', 'número na barra lateral');
  await foto('quadro-permissoes');
  await cartao('Preço maior').getByRole('button', { name: 'Permitir', exact: true }).click(); await cartao('Aviso de frete').getByRole('button', { name: 'Negar' }).click();
  await col('revisao').locator('.fr-cartao', { hasText: 'Preço maior' }).waitFor(); await col('revisao').locator('.fr-cartao', { hasText: 'Aviso de frete' }).waitFor();
  // revisar: mudanças, terminal, ajuste
  await cartao('Preço maior').getByRole('button', { name: 'Revisar' }).click(); await painel.getByText('Terminei.').waitFor(); await foto('painel-resumo');
  await painel.getByRole('tab', { name: 'Mudanças (2)' }).click(); await painel.getByRole('button', { name: /preco\.txt/ }).click(); await painel.locator('.fr-diff .a', { hasText: '+AAA' }).waitFor(); await foto('painel-mudancas');
  await painel.getByRole('tab', { name: 'Terminal' }).click(); await painel.locator('.xterm-screen').waitFor(); await foto('painel-terminal');
  await painel.getByRole('tab', { name: 'Resumo' }).click(); await painel.getByLabel('Pedir ajuste ao agente').fill('escrever extra.txt sim'); await painel.getByRole('button', { name: 'Pedir ajuste' }).click();
  await painel.getByRole('tab', { name: 'Mudanças (3)' }).waitFor();
  // cancelar a confirmação não junta; confirmar junta
  await app.evaluate(() => { globalThis.__d.resposta = 1; }); await painel.getByRole('button', { name: 'Juntar ao projeto' }).click(); await page.waitForTimeout(700); ok(fs.readFileSync(path.join(proj, 'preco.txt'), 'utf8').includes('dois'), 'cancelar não junta');
  await app.evaluate(() => { globalThis.__d.resposta = 0; }); await painel.getByRole('button', { name: 'Juntar ao projeto' }).click();
  await col('pronto').locator('.fr-cartao', { hasText: 'Preço maior' }).waitFor(); ok(fs.readFileSync(path.join(proj, 'preco.txt'), 'utf8') === 'um\nAAA\ntres\n' && fs.existsSync(path.join(proj, 'extra.txt')), 'projeto recebeu a mudança');
  ok((await msgs()).filter((m) => /^Juntar “Preço maior/.test(m)).length === 2, 'confirmação nativa'); await painel.getByRole('button', { name: 'Fechar', exact: true }).click();
  // conflito: avisa, o agente acerta, junta
  await cartao('Aviso de frete').getByRole('button', { name: 'Juntar' }).click(); await cartao('Aviso de frete').getByText('Bateu com outra mudança').waitFor(); await foto('quadro-conflito');
  await cartao('Aviso de frete').getByRole('button', { name: 'Pedir para acertar' }).click(); await cartao('Aviso de frete').getByRole('button', { name: 'Juntar' }).waitFor(); await cartao('Aviso de frete').getByRole('button', { name: 'Juntar' }).click();
  await col('pronto').locator('.fr-cartao', { hasText: 'Aviso de frete' }).waitFor(); ok(fs.readFileSync(path.join(proj, 'preco.txt'), 'utf8') === 'um\nBBB\nAAA\ntres\n', 'conflito resolvido no projeto');
  // aviso fora da Frota, parar, continuar, descartar
  await cartao('Relatório').click(); await painel.getByRole('button', { name: 'Parar' }).click(); await cartao('Relatório').getByText('Parou no meio').waitFor(); await foto('parou');
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await foto('escuro'); await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  await painel.getByRole('button', { name: 'Descartar' }).click(); await cartao('Relatório').waitFor({ state: 'detached' });
  await criar('Pergunta de fora\nesperar 4000\ncomando npm install'); await page.evaluate(() => { location.hash = '#/trilhas'; });
  await page.locator('.av-card, .aviso, [class*=av-]', { hasText: 'Pergunta de fora' }).first().waitFor(); await foto('aviso-fora');
  ok(g('worktree', 'list').trim().split('\n').length === 2 && g('status', '--porcelain') === '', 'só a cópia da tarefa aberta existe e o projeto está limpo');
  // fechar o app com agente trabalhando pergunta antes
  const fecho = await app.evaluate(({ BrowserWindow, dialog }) => { let perg = ''; dialog.showMessageBoxSync = (_w, o) => { perg = o.message; return 1; }; const w = BrowserWindow.getAllWindows()[0]; w.close(); return { perg, vivo: !w.isDestroyed() }; });
  ok(fecho.vivo && /ainda está trabalhando/.test(fecho.perg), 'fechar com agente trabalhando pergunta ' + JSON.stringify(fecho));
  await app.evaluate(({ dialog }) => { dialog.showMessageBoxSync = () => 0; });
} catch (e) { await falhou(e); }
await fechar();
