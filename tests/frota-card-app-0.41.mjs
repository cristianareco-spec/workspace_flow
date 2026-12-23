// Frota (0.41): o card da Frota dentro de um espaço qualquer, no app de verdade. Liga uma nota a ele, escolhe o projeto,
// começa uma tarefa dali, decide um pedido no próprio card e confere que a ligação acende a cada ação do agente.
// Uso: npm run build && xvfb-run -a node tests/frota-card-app-0.41.mjs [pasta para fotos]
import { abrirFrota } from './apoio/app-frota.mjs';
const { page, proj, ok, foto, fechar, falhou } = await abrirFrota(process.argv[2]);
const no = page.locator('.react-flow__node'), card = no.filter({ has: page.locator('.fc') }), linha = page.locator('.react-flow__edge .edge-path');
const criar = async (nome, x, y) => { await page.mouse.click(x, y, { button: 'right' }); await page.getByText('Criar aqui…').first().click(); await page.locator('.qmenu-busca').fill(nome); await page.waitForTimeout(200); await page.locator('.qmenu-busca').press('Enter'); await page.waitForTimeout(500); };
const cor = () => linha.first().evaluate((e) => e.style.stroke);
try {
  await page.addStyleTag({ content: '.primeiros, .pp-bolha { display: none !important }' });
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(900);
  await page.mouse.click(420, 330, { button: 'right' }); await page.getByText('Nota rápida aqui').click(); await page.waitForTimeout(400); await page.keyboard.type('Lançar a loja nova'); await page.keyboard.press('Escape'); await page.mouse.click(420, 760);
  await criar('frota (ag', 860, 200); await card.waitFor(); await page.mouse.click(420, 760); await page.waitForTimeout(400); await foto('card-novo');
  // 1. liga a nota ao card com o Conector
  const nota = no.filter({ hasText: 'Lançar a loja nova' }); await page.keyboard.press('Escape'); await page.keyboard.press('c'); const a = await nota.boundingBox(), b = await card.boundingBox();
  await page.mouse.move(a.x + 40, a.y + 40); await page.mouse.down(); await page.mouse.move(b.x + 60, b.y + 200, { steps: 10 }); await page.mouse.up(); await linha.first().waitFor({ state: 'attached' }); await page.keyboard.press('v');
  ok(await page.locator('.tt-luz').count() === 0, 'sem agente, a ligação não acende');
  // 2. escolhe o projeto e começa a tarefa dali mesmo
  await card.getByLabel('Projeto deste card').selectOption('+'); await page.waitForFunction((r) => document.querySelector('.fc select')?.value === r, proj);
  await card.getByRole('button', { name: 'Nova tarefa' }).click(); const d = page.getByRole('dialog', { name: 'Nova tarefa' }); await d.getByText('ramo main').waitFor(); await foto('card-tarefa');
  await d.locator('textarea').fill('Página de entrega\nler preco.txt\nesperar 900\nescrever entrega.txt oi\ncomando npm install frete'); await d.getByRole('button', { name: 'Começar' }).click(); await d.waitFor({ state: 'detached' });
  await page.locator('.react-flow__edge .tt-luz').waitFor({ state: 'attached' }); ok(true, 'a luz passa');
  // 3. o pedido de permissão aparece no card, a ligação avisa e a decisão é ali
  await card.getByText('npm install frete').waitFor(); await page.waitForFunction(() => /warn/.test(document.querySelector('.react-flow__edge .edge-path')?.style.stroke ?? '')); await page.mouse.click(420, 760); await foto('card-pede');
  await page.waitForTimeout(600); await card.getByRole('button', { name: 'Permitir', exact: true }).click(); await card.getByText('Pronto para você revisar').waitFor(); ok(!/warn|crit/.test(await cor()), 'a ligação volta ao normal: ' + await cor()); await foto('card-pronto');
  // 4. abrir leva para dentro da tarefa, e voltar traz para o espaço
  await card.getByRole('button', { name: 'Página de entrega' }).click(); await page.locator('.dt-passo').first().waitFor(); await page.goBack(); await card.waitFor();
  ok(await card.getByLabel('Projeto deste card').inputValue() === proj, 'o card lembra o projeto'); await card.getByRole('button', { name: 'Juntar', exact: true }).click(); await card.getByText('já está no projeto').waitFor(); await foto('card-juntou');
} catch (e) { await falhou(e); }
await fechar();
