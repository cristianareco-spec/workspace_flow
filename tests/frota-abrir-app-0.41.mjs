// Frota (0.41): abrir e mexer dentro do Workspace, no app de verdade. Abre a tarefa no próprio quadro e numa janela, entra
// na tarefa passo a passo, edita a cópia do agente no editor, usa um terminal nela, conserta um erro, abre um projeto
// sem nenhuma tarefa e confere que juntar fecha o que estava aberto na cópia.
// Uso: npm run build && xvfb-run -a node tests/frota-abrir-app-0.41.mjs [pasta para fotos]
import fs from 'node:fs'; import path from 'node:path';
import { abrirFrota } from './apoio/app-frota.mjs';
const { app, page, proj, ud, g, ok, foto, fechar, falhou } = await abrirFrota(process.argv[2]);
const barra = page.getByLabel('O que você quer no projeto?'), janela = page.locator('.jn'), aberto = page.locator('.tt-aberto'), onde = page.getByRole('navigation', { name: 'Onde você está' });
const cartao = (t) => page.locator('.react-flow__node', { hasText: t }).filter({ has: page.locator('.fr-cartao, .fr-ph') });
const comando = async (texto) => { await barra.fill(texto); await page.locator('.fr-comando').getByRole('button', { name: 'Começar' }).click(); await cartao(texto.split('\n')[0]).waitFor(); };
const copias = () => { const d = path.join(ud, 'frota'), p = fs.readdirSync(d).find((x) => fs.existsSync(path.join(d, x)) && !['config', 'sem-ganchos'].includes(x)); return p ? fs.readdirSync(path.join(d, p)).map((x) => path.join(d, p, x)) : []; };
const tudo = async () => { await page.getByRole('button', { name: 'Ver tudo' }).click(); await page.waitForTimeout(600); };
const fechaTudo = async () => { while (await janela.count()) { const n = await janela.count(); await janela.last().getByRole('button', { name: 'Fechar janela' }).click(); await page.waitForFunction((k) => document.querySelectorAll('.jn').length < k, n); } };
try {
  fs.mkdirSync(path.join(proj, 'src')); fs.writeFileSync(path.join(proj, 'src/total.ts'), 'export const soma = (l: number[]) =>\n  l.reduce((a, b) => a + b, 0);\n\nexport const vazio = 0;\n'); g('add', '-A'); g('commit', '-qm', 'codigo');
  // 1. um projeto que já existe, sem nenhuma tarefa: abre, lê e mostra o total de linhas
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByRole('tab', { name: 'Workspace' }).click();
  await page.getByText('A teia começa com um projeto.').waitFor(); await foto('ab-vazio');
  await page.getByRole('button', { name: 'Trazer um projeto' }).click(); const trazer = page.locator('.pr');
  await trazer.locator('.pr-jeitos [data-jeito="pasta"]').click(); await trazer.locator('[data-escolhido]').waitFor(); await trazer.getByRole('button', { name: 'Abrir na Frota' }).click();
  await page.locator('.dt-linhas b').waitFor(); ok(Number((await page.locator('.dt-linhas b').innerText()).replace(/\D/g, '')) >= 4, 'total de linhas do projeto'); await page.waitForTimeout(1500); await foto('ab-projeto');
  await page.locator('.dt-pasta', { hasText: 'Arquivos soltos' }).locator('> button').click(); await aberto.getByRole('button', { name: /package\.json/ }).click(); await janela.locator('.cm-content', { hasText: 'scripts' }).waitFor(); await foto('ab-editor-projeto'); await fechaTudo();
  // 2. dali mesmo começa a tarefa neste projeto
  await page.getByRole('button', { name: 'Frota', exact: true }).last().click(); await page.getByRole('button', { name: 'Nova tarefa' }).last().click();
  const d = page.getByRole('dialog', { name: 'Nova tarefa' }); if (await d.getByRole('button', { name: 'Escolher pasta' }).count()) await d.getByRole('button', { name: 'Escolher pasta' }).click(); await d.getByText('ramo main').waitFor();
  await d.locator('textarea').fill('Tela de login\nler preco.txt\nescrever src/login/Login.tsx a\nfalhar npm test'); await d.getByRole('button', { name: 'Começar' }).click();
  await cartao('Tela de login').getByText('Pronto para você revisar').waitFor(); await page.waitForTimeout(2600); await foto('ab-teia');

  // 3. abre no próprio quadro, escreve ali e vira janela sem ficar aberto nos dois lugares
  if (await aberto.count() === 0) await page.locator('.tt-tarefa .fr-cartao').first().click(); await aberto.waitFor(); await page.waitForTimeout(700); await foto('ab-aqui');
  // 0.42.1: o cartão abriu com o agente trabalhando, então está na conversa, e o ajuste é escrito no campo de recado dela
  ok(await aberto.locator('[role=tab][aria-selected=true]').innerText() === 'Conversa', 'aberto com o agente trabalhando, o cartão fica na conversa'); ok(await aberto.getByLabel(/ajuste/i).count() === 0, 'na conversa, o rodapé não repete o campo de ajuste');
  await aberto.getByLabel('Escrever para o agente').fill('escrever src/login/Codigo.tsx b'); await aberto.getByRole('button', { name: 'Enviar' }).click(); await aberto.getByRole('tab', { name: 'Mudanças (2)' }).waitFor();
  await aberto.getByRole('button', { name: 'Abrir numa janela' }).click(); await janela.waitFor(); await aberto.waitFor({ state: 'detached' });
  const b0 = await janela.boundingBox(), alca = await janela.locator('.jn-barra').boundingBox(); await page.mouse.move(alca.x + 160, alca.y + 18); await page.mouse.down(); await page.mouse.move(alca.x - 140, alca.y + 78, { steps: 6 }); await page.mouse.up(); const b1 = await janela.boundingBox(); ok(b0.x - b1.x > 250 && b1.y - b0.y > 40, 'a janela arrasta');
  const c = { x: b1.x + b1.width - 6, y: b1.y + b1.height - 6 }; await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 60, c.y - 80, { steps: 5 }); await page.mouse.up(); const b2 = await janela.boundingBox(); ok(b2.width - b1.width > 40 && b1.height - b2.height > 60, 'a janela estica'); await foto('ab-janela');

  // 4. a tarefa por dentro: cada passo de verdade, o fio arrebentado e o conserto
  await janela.getByRole('button', { name: 'Ver por dentro' }).click(); await page.locator('.dt-passo', { hasText: 'Conferiu e falhou' }).waitFor(); await page.waitForTimeout(700); ok(await janela.count() === 0, 'entrar na tarefa fecha a janela dela, que taparia a vista'); await fechaTudo(); await page.waitForTimeout(2600);
  ok(await page.locator('.tt-fio.j-erro').count() === 1 && await page.locator('.dt-passo').count() >= 6, 'passos e fio arrebentado'); await page.locator('.dt-term .xterm').waitFor(); await foto('ab-dentro');
  await page.locator('.tt-no-fio.erro').click(); await janela.getByText('O que deu errado').waitFor(); await foto('ab-erro'); await janela.getByRole('button', { name: 'Pedir o conserto' }).click(); await page.locator('.dt-passo', { hasText: 'Você pediu' }).nth(2).waitFor(); await fechaTudo();
  await page.getByLabel('Pedir ajuste ao agente').fill('passar npm test'); await page.locator('.fr-comando').getByRole('button', { name: 'Pedir ajuste' }).click(); await page.locator('.dt-passo', { hasText: 'arrumado depois' }).waitFor(); ok(await page.locator('.tt-fio.j-remendo').count() === 1 && await page.locator('.tt-no-fio.erro').count() === 0, 'erro arrumado vira remendo');

  // 5. mexer na cópia: editar um arquivo e usar um terminal, sem tocar no projeto
  await page.locator('.dt-arqs button', { hasText: 'Login.tsx' }).click(); await janela.getByRole('tab', { name: 'Editar' }).click(); const cm = janela.locator('.cm-content'); await cm.waitFor(); await cm.click(); await page.keyboard.press('Control+End'); await page.keyboard.type('// escrito por mim'); await page.keyboard.press('Control+s');
  await page.waitForTimeout(600); const copia = copias()[0]; ok(/escrito por mim/.test(fs.readFileSync(path.join(copia, 'src/login/Login.tsx'), 'utf8')) && !fs.existsSync(path.join(proj, 'src/login/Login.tsx')), 'edita a cópia, não o projeto'); await foto('ab-editar');
  await janela.getByRole('tab', { name: 'Mudanças' }).click(); await janela.locator('.fr-diff .a', { hasText: 'escrito por mim' }).waitFor(); await fechaTudo();
  await page.locator('.dt-card').getByRole('button', { name: 'Terminal' }).click(); await janela.locator('.xterm').waitFor(); await janela.getByLabel('Mandar texto para o terminal').fill('echo oi > doterminal.txt && pwd'); await page.waitForTimeout(500); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
  ok(fs.existsSync(path.join(copia, 'doterminal.txt')), 'terminal da pessoa abre na cópia'); await foto('ab-terminal'); await page.locator('.dt-arqs button', { hasText: 'doterminal.txt' }).waitFor();

  // 6. juntar fecha a janela e o terminal que estavam na cópia, e o fio fica costurado
  const t0 = await janela.locator('.jn-barra').boundingBox(); await page.mouse.move(t0.x + 160, t0.y + 18); await page.mouse.down(); await page.mouse.move(t0.x - 420, t0.y + 120, { steps: 6 }); await page.mouse.up(); // tira a janela de cima da entrega
  await page.locator('.react-flow__node').getByRole('button', { name: 'Juntar' }).click(); await page.locator('.tt-fio.j-feito').waitFor({ state: 'attached' }); await janela.waitFor({ state: 'detached' });
  ok(fs.existsSync(path.join(proj, 'src/login/Login.tsx')) && copias().length === 0, 'projeto recebeu e a cópia sumiu ' + copias()); await page.waitForTimeout(600); await foto('ab-juntou');
  await onde.getByRole('button', { name: 'loja' }).click(); await page.locator('.dt-pasta', { hasText: 'src/login' }).waitFor(); await page.goBack(); await page.locator('.dt-passo').first().waitFor(); await page.goBack(); await page.locator('.tt-projeto').waitFor(); await page.waitForTimeout(900); ok(await page.locator('.fr-cena').count() === 1, 'a tela de antes sai de vez'); await tudo();
} catch (e) { await falhou(e); }
await fechar();
