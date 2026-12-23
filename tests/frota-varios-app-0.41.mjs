// Várias assinaturas (0.41) no app de verdade: Claude Code, Codex, Cursor, Antigravity e Copilot trabalham ao mesmo tempo
// no mesmo projeto, cada um na sua cópia; quem está sem conta entra por cima da tarefa; e uma tarefa que bateu no limite
// de um plano passa para outro agente e é juntada com os dois nomes. Os programas são de mentira (tests/apoio); Git,
// terminais, ganchos e telas são reais.
// Uso: npm run build && xvfb-run -a node tests/frota-varios-app-0.41.mjs [pasta para fotos]
import fs from 'node:fs'; import path from 'node:path';
import { abrirFrota } from './apoio/app-frota.mjs';
const { page, proj, g, ok, foto, fechar, falhou, conta } = await abrirFrota(process.argv[2], { varios: true });
const cartao = (t) => page.locator('.fr-cartao', { hasText: t }), col = (n) => page.locator(`.fr-col.c-${n}`), painel = page.locator('.fr-painel'), nova = page.getByRole('dialog', { name: 'Nova tarefa' });
const logo = (t) => cartao(t).locator('[data-agente]').first().getAttribute('data-agente'), le = (f) => fs.readFileSync(path.join(proj, f), 'utf8');
const abre = async (pedido) => {
  await page.getByRole('button', { name: /Nova tarefa|Criar a primeira/ }).first().click(); await nova.waitFor();
  if (await nova.getByRole('button', { name: 'Escolher pasta' }).count()) await nova.getByRole('button', { name: 'Escolher pasta' }).click();
  await nova.getByText('ramo main').waitFor(); await nova.locator('textarea').fill(pedido);
};
const comeca = async () => { await nova.getByRole('button', { name: 'Começar' }).click(); await nova.waitFor({ state: 'detached' }); await painel.waitFor(); await painel.getByRole('button', { name: 'Fechar', exact: true }).click(); await painel.waitFor({ state: 'detached' }); };
try {
  conta('cursor-agent', false);
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByText('Nenhuma tarefa ainda.').waitFor();

  // cinco agentes na escolha, e o Cursor sem conta entra ali mesmo, sem perder o texto
  await abre('Tela do Cursor\nescrever cursor.txt c\nesperar 12000');
  const cinco = nova.locator('.fr-agentes label'); await nova.locator('.fr-agentes label', { hasText: 'Antigravity' }).waitFor(); await nova.locator('.fr-agentes label', { hasText: 'Falta entrar na conta' }).waitFor();
  ok(await cinco.count() === 5, 'os cinco agentes aparecem: ' + await cinco.allInnerTexts()); await foto('cinco');
  await nova.locator('.fr-agentes label', { hasText: 'Cursor' }).click(); await nova.getByRole('button', { name: 'Entrar na conta' }).click();
  const pr = page.locator('.pr'); await pr.locator('[data-programa="cursor"][data-estado="pronto"]').waitFor(); await foto('entrou'); await pr.getByRole('button', { name: 'Voltar à tarefa' }).click(); await pr.waitFor({ state: 'detached' });
  ok((await nova.locator('textarea').inputValue()).startsWith('Tela do Cursor'), 'o texto continua ali'); await nova.locator('.fr-agentes label', { hasText: 'Cursor' }).getByText('Usa a sua conta').waitFor();
  await comeca();

  // os cinco juntos, no mesmo projeto
  for (const [nome, f, ms] of [['Antigravity', 'anti', 10000], ['GitHub Copilot', 'copi', 8000], ['Codex', 'codex', 6000], ['Claude Code', 'claude', 5000]]) { await abre(`Tela do ${nome}\nescrever ${f}.txt ${f}\nesperar ${ms}`); await nova.locator('.fr-agentes label', { hasText: nome }).click(); await comeca(); }
  const nomes = ['Cursor', 'Antigravity', 'GitHub Copilot', 'Codex', 'Claude Code'];
  await page.getByRole('tab', { name: 'Workspace' }).click(); await page.locator('.react-flow__node').nth(5).waitFor(); await page.waitForTimeout(700); await foto('teia-cinco'); ok(await page.getByText('trabalhando').first().isVisible(), 'a teia mostra os cinco ao vivo'); await page.getByRole('tab', { name: 'Quadro' }).click(); await foto('juntos'); ok((await Promise.all(nomes.map((n) => logo('Tela do ' + n)))).join() === 'cursor,antigravity,copilot,codex,claude', 'cada cartão mostra quem faz');
  for (const n of nomes) await col('revisao').locator('.fr-cartao', { hasText: 'Tela do ' + n }).waitFor({ timeout: 20000 });
  ok(['cursor', 'anti', 'copi', 'codex', 'claude'].every((f) => !fs.existsSync(path.join(proj, f + '.txt'))), 'nada entrou no projeto sozinho');
  for (const n of nomes) { await cartao('Tela do ' + n).getByRole('button', { name: 'Juntar' }).click(); await col('pronto').locator('.fr-cartao', { hasText: 'Tela do ' + n }).waitFor({ timeout: 15000 }); }
  ok(['cursor:c', 'anti:anti', 'copi:copi', 'codex:codex', 'claude:claude'].every((x) => { const [f, v] = x.split(':'); return le(f + '.txt').trim() === v; }), 'o trabalho dos cinco está no projeto');
  ok(!fs.existsSync(path.join(proj, '.cursor')) && !fs.existsSync(path.join(proj, '.agents')) && g('status', '--porcelain') === '', 'nenhum rastro do trama no projeto: ' + g('status', '--porcelain'));

  // o limite do plano do Claude acaba no meio: outro continua na mesma cópia, e o que já estava feito fica
  await abre('Tela dividida\nescrever parte1.txt um\ncair'); await nova.locator('.fr-agentes label', { hasText: 'Claude Code' }).click(); await comeca();
  const segue = cartao('Tela dividida').getByRole('button', { name: /^Continuar com o/ }); await segue.waitFor(); const quem = (await segue.innerText()).replace('Continuar com o ', '').trim(); await foto('limite');
  ok(quem === 'Codex', 'oferece o próximo com conta: ' + quem); await segue.click(); await cartao('Tela dividida').locator('[data-agente="codex"]').waitFor();
  await col('revisao').locator('.fr-cartao', { hasText: 'Tela dividida' }).waitFor({ timeout: 15000 }); await col('revisao').locator('.fr-cartao', { hasText: 'Tela dividida' }).locator('.fr-titulo').click(); await painel.waitFor();
  // e, do painel, a pessoa escolhe um terceiro e diz o que falta
  await painel.locator('.fr-quem').click(); await page.locator('.sel-menu [role=option]', { hasText: 'Cursor' }).click(); await painel.locator('textarea').fill('escrever parte2.txt dois'); await foto('passar'); await painel.getByRole('button', { name: 'Passar tarefa' }).click();
  await painel.getByRole('tab', { name: 'Mudanças (2)' }).waitFor({ timeout: 15000 }); await painel.getByRole('button', { name: 'Juntar ao projeto' }).waitFor(); ok((await painel.locator('.fr-antes [data-agente]').count()) === 2, 'a ficha mostra quem fez antes'); await foto('tres');
  await painel.getByRole('button', { name: 'Juntar ao projeto' }).click(); await col('pronto').locator('.fr-cartao', { hasText: 'Tela dividida' }).waitFor({ timeout: 15000 });
  ok(le('parte1.txt').trim() === 'um' && le('parte2.txt').trim() === 'dois', 'as duas partes chegaram'); const recado = g('log', '-3', '--format=%B'); ok(/Claude Code, o Codex e o Cursor/.test(recado), 'o commit conta quem fez: ' + recado);
  ok(!fs.existsSync(path.join(proj, '.cursor')) && g('status', '--porcelain') === '', 'o projeto termina limpo: ' + g('status', '--porcelain'));
} catch (e) { await falhou(e); }
await fechar();
