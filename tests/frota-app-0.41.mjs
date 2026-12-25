// Frota (0.41) no app de verdade: cria tarefas para dois agentes, responde permissões na tela, abre o terminal,
// revisa, pede ajuste, resolve conflito, junta ao projeto e descarta. Os programas "claude" e "codex" são o agente
// de mentira (tests/apoio/agente-falso.cjs); Git, terminais, ganchos e telas são reais.
// Uso: npm run build && xvfb-run -a node tests/frota-app-0.41.mjs [pasta para fotos]
import fs from 'node:fs'; import path from 'node:path';
import { abrirFrota } from './apoio/app-frota.mjs';
const { app, page, proj, g, ok, foto, ler, fechar, falhou } = await abrirFrota(process.argv[2]);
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
  await app.evaluate(() => { globalThis.__d.resposta = 1; }); await painel.getByRole('button', { name: 'Juntar ao projeto' }).click(); while (!(await msgs()).some((m) => /^Juntar “Preço maior/.test(m))) await page.waitForTimeout(100); await page.waitForTimeout(700); ok(ler('preco.txt').includes('dois'), 'cancelar não junta');
  await app.evaluate(() => { globalThis.__d.resposta = 0; }); await painel.getByRole('button', { name: 'Juntar ao projeto' }).click();
  await col('pronto').locator('.fr-cartao', { hasText: 'Preço maior' }).waitFor(); ok(ler('preco.txt') === 'um\nAAA\ntres\n' && fs.existsSync(path.join(proj, 'extra.txt')), 'projeto recebeu a mudança');
  { const j = await app.evaluate(() => globalThis.__d.msgs.filter((m) => /^Juntar “Preço maior/.test(m.message)).map((m) => !!m.naTela)); ok(j.join() === 'true,true', 'juntar pergunta as duas vezes, e no visual do trama (não na caixa do sistema): ' + JSON.stringify(j)); } await painel.getByRole('button', { name: 'Fechar', exact: true }).click();
  // conflito: avisa, o agente acerta, junta
  await cartao('Aviso de frete').getByRole('button', { name: 'Juntar' }).click(); await cartao('Aviso de frete').getByText('Bateu com outra mudança').waitFor(); await foto('quadro-conflito');
  await cartao('Aviso de frete').getByRole('button', { name: 'Pedir para acertar' }).click(); await cartao('Aviso de frete').getByRole('button', { name: 'Juntar' }).waitFor(); await cartao('Aviso de frete').getByRole('button', { name: 'Juntar' }).click();
  await col('pronto').locator('.fr-cartao', { hasText: 'Aviso de frete' }).waitFor(); ok(ler('preco.txt') === 'um\nBBB\nAAA\ntres\n', 'conflito resolvido no projeto');
  // aviso fora da Frota, parar, continuar, descartar
  await cartao('Relatório').click(); await painel.getByRole('button', { name: 'Parar' }).click(); await cartao('Relatório').getByText('Parou no meio').waitFor(); await foto('parou');
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await foto('escuro'); await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  // descartar: a pergunta é do trama, com o foco em Cancelar; aqui o teste clica de verdade
  await page.evaluate(() => { window.__perguntaNaMao = true; }); await painel.getByRole('button', { name: 'Descartar' }).click(); const perg = page.locator('dialog.pg[open]'); await perg.waitFor(); await page.waitForTimeout(350);
  { const v = await page.evaluate(() => { const d = document.querySelector('dialog.pg[open]'); return { t: d.querySelector('h2').textContent, det: d.querySelector('.pg-det').textContent, foco: document.activeElement?.textContent, modal: d.matches(':modal'), b: [...d.querySelectorAll('.btn')].map((x) => x.textContent) }; }); ok(/^Descartar “Relatório.*”\?$/.test(v.t) && /Não dá para desfazer/.test(v.det) && v.foco === 'Cancelar' && v.modal && v.b.join() === 'Cancelar,Descartar', 'descartar pergunta na tela do trama: ' + JSON.stringify(v)); }
  await foto('pergunta-descartar'); await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await foto('pergunta-descartar-escuro'); await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  await perg.getByRole('button', { name: 'Cancelar' }).click(); await perg.waitFor({ state: 'detached' }); await page.waitForTimeout(400); ok(await cartao('Relatório').count() === 1, 'cancelar mantém a tarefa');
  await painel.getByRole('button', { name: 'Descartar' }).click(); await perg.waitFor(); await page.waitForTimeout(260); await perg.getByRole('button', { name: 'Descartar' }).click(); await cartao('Relatório').waitFor({ state: 'detached' }); await page.evaluate(() => { window.__perguntaNaMao = false; });
  ok(!(await app.evaluate(() => globalThis.__d.msgs.some((m) => /^Descartar/.test(m.message)))), 'e a caixa do sistema não abriu para o descartar');
  await criar('Pergunta de fora\nesperar 4000\ncomando npm install'); await page.evaluate(() => { location.hash = '#/trilhas'; });
  await page.locator('.av-card, .aviso, [class*=av-]', { hasText: 'Pergunta de fora' }).first().waitFor(); await foto('aviso-fora');
  ok(g('worktree', 'list').trim().split('\n').length === 2 && g('status', '--porcelain') === '', 'só a cópia da tarefa aberta existe e o projeto está limpo');
  // fechar o app com agente trabalhando pergunta antes
  const fecho = await app.evaluate(async ({ BrowserWindow }) => { globalThis.__d.msgs.length = 0; globalThis.__d.resposta = 1; const w = BrowserWindow.getAllWindows()[0]; w.close(); w.close(); await new Promise((r) => setTimeout(r, 1500)); return { perg: globalThis.__d.msgs.filter((m) => m.protegida).map((m) => m.message).join(' | '), vivo: !w.isDestroyed() }; });
  ok(fecho.vivo && /^A Frota ainda está trabalhando[^|]*$/.test(fecho.perg), 'fechar com agente trabalhando pergunta uma vez, no visual do trama ' + JSON.stringify(fecho));
  await app.evaluate(() => { globalThis.__d.resposta = 0; });
} catch (e) { await falhou(e); }
await fechar();
