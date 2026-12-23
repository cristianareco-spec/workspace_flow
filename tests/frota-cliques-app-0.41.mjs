// Frota (0.41): as travas contra clique apressado e o "Dividir com a IA", no app de verdade.
// - o pedido seguinte entra no mesmo lugar: quem clica rápido não aprova o que ainda não leu
// - comando maior que a caixa só libera "Permitir" depois de a pessoa chegar ao fim dele
// - "Dividir com a IA" leva o pedido para a conversa, sem começar tarefa nenhuma
// Uso: npm run build && xvfb-run -a node tests/frota-cliques-app-0.41.mjs [pasta para fotos]
import { abrirFrota } from './apoio/app-frota.mjs';
const { page, g, ok, foto, fechar, falhou } = await abrirFrota(process.argv[2]);
const cartao = (t) => page.locator('.fr-cartao', { hasText: t }), painel = page.locator('.fr-painel'), pede = (t) => cartao(t).locator('.fr-perm');
const longo = 'git push origin ' + Array.from({ length: 260 }, (_, i) => `ramo-${i}`).join(' ') + ' FIM';
try {
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByRole('button', { name: 'Criar a primeira tarefa' }).click();
  const d = page.getByRole('dialog', { name: 'Nova tarefa' }); await d.getByRole('button', { name: 'Escolher pasta' }).click(); await d.getByText('ramo main').waitFor();
  await d.locator('textarea').fill(`Dois comandos\ncomando git push origin um\ncomando git push origin dois\ncomando ${longo}`); await d.getByRole('button', { name: 'Começar' }).click(); await painel.waitFor();
  await painel.getByRole('button', { name: 'Fechar', exact: true }).click(); await painel.waitFor({ state: 'detached' });

  // clica em "Permitir" a cada quadro assim que o segundo pedido aparece, como quem dá vários cliques seguidos
  await pede('Dois comandos').getByText('git push origin um').waitFor();
  await page.evaluate(() => {
    window.__cliques = 0; const fim = { em: 0 };
    const passo = () => { const c = document.querySelector('.fr-cartao .fr-perm'), dois = c?.querySelector('code')?.textContent.includes('dois'); if (dois) { fim.em ||= performance.now(); if (performance.now() - fim.em > 350) return; [...c.querySelectorAll('button')].find((b) => b.textContent === 'Permitir')?.click(); window.__cliques++; } requestAnimationFrame(passo); };
    passo();
  });
  await pede('Dois comandos').getByRole('button', { name: 'Permitir', exact: true }).click(); await pede('Dois comandos').getByText('git push origin dois').waitFor(); await page.waitForTimeout(900);
  ok(await page.evaluate(() => window.__cliques) > 3, 'o teste clicou de verdade'); ok(await pede('Dois comandos').getByText('git push origin dois').count() === 1, 'clique apressado não aprova o pedido seguinte'); await foto('clique-segundo');
  await pede('Dois comandos').getByRole('button', { name: 'Permitir', exact: true }).click();

  // o texto grande precisa ser lido até o fim
  await pede('Dois comandos').getByText('ramo-259 FIM').waitFor(); await page.waitForTimeout(800);
  const permitir = pede('Dois comandos').getByRole('button', { name: 'Permitir', exact: true }), mais = pede('Dois comandos').getByRole('button', { name: /Tem mais texto/ });
  ok(await permitir.isDisabled() && await mais.count() === 1, 'comando grande espera a leitura'); ok(await pede('Dois comandos').getByRole('button', { name: 'Negar' }).isEnabled(), 'negar não precisa ler tudo');
  const dentro = await pede('Dois comandos').evaluate((c) => { const f = c.getBoundingClientRect(); return [...c.querySelectorAll('button, p, code')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= f.left - 1 && r.right <= f.right + 1; }); }); ok(dentro, 'nada vaza da caixa do pedido'); await foto('clique-longo');
  for (let i = 0; i < 60 && await mais.count(); i++) { await mais.click(); await page.waitForTimeout(250); }
  ok(await permitir.isEnabled(), 'lido até o fim, libera'); await permitir.click(); await cartao('Dois comandos').getByText('Respondeu sem mudar arquivos').waitFor();

  // dividir com a IA: o pedido vai para a conversa e nenhuma tarefa nasce sozinha
  await page.getByRole('tab', { name: 'Workspace' }).click(); const barra = page.getByLabel('O que você quer no projeto?'); await barra.waitFor(); await page.waitForTimeout(900);
  const dividir = page.locator('.fr-comando').getByRole('button', { name: 'Dividir com a IA' }); ok(await dividir.isDisabled(), 'sem pedido, não divide');
  const copias = g('worktree', 'list'); await barra.fill('Loja completa com Pix, estoque e relatório'); await dividir.click();
  // o campo só limpa quando a conversa mandou mesmo; num computador ocupado isso passa de um segundo
  for (let i = 0; i < 40 && await barra.inputValue(); i++) await page.waitForTimeout(250);
  await page.waitForTimeout(600); await foto('clique-dividir');
  const conversa = await page.evaluate(() => [...document.querySelectorAll('.chat-dock, .chat, [class*="chat"]')].map((x) => x.innerText + [...x.querySelectorAll('textarea')].map((y) => y.value).join('\n')).join('\n'));
  ok(/Divida este pedido em tarefas para a Frota, no projeto “loja”/.test(conversa) && /Pix, estoque e relatório/.test(conversa), 'o pedido chega na conversa ' + conversa.slice(0, 300));
  ok(await barra.inputValue() === '' && g('worktree', 'list') === copias, 'dividir não começa nada');
} catch (e) { await falhou(e); }
await fechar();
