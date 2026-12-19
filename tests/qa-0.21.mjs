// Correções do QA (0.21) na tela: lista de status salva ao sair e Conector liga pelo corpo do card.
// Rodar com o preview no ar: npx vite preview --port 4173
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1600, height: 950 } });
const erros = [];
const ok = (c, m) => { if (!c) erros.push(m); };
const criar = async (x, y, nome) => {
  await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(300);
  await page.getByText('Criar aqui…').first().click(); await page.waitForTimeout(350);
  await page.locator('.qmenu .trow', { hasText: nome }).first().click(); await page.waitForTimeout(700);
};
await page.goto('http://localhost:4173/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(800);

// A9: o que se digita no formulário dentro do card vale ao clicar fora
await criar(500, 300, 'Lista de status');
const w = page.locator('.react-flow__node-widget').first();
const box = await w.boundingBox();
await page.mouse.dblclick(box.x + 60, box.y + 18); await page.waitForTimeout(400);
const area = w.locator('.wg-edit textarea').first();
ok(await area.count() === 1, 'A9: formulário do card não abriu');
if (await area.count()) {
  await area.click(); await page.keyboard.press('Control+A');
  await page.keyboard.type('Design | 80% | ok\nCodigo | 20% | alerta');
  await page.mouse.click(1250, 820); await page.waitForTimeout(500);
  const txt = await w.innerText();
  ok(/Design/.test(txt) && /Codigo/.test(txt), 'A9: itens não foram salvos ao clicar fora: ' + txt.replace(/\n/g, ' | '));
  ok(await w.locator('.wg-edit').count() === 0, 'A9: o formulário continuou aberto');
}

// A12: com o Conector, arrastar do meio de um card até outro cria a seta
await page.keyboard.press('Escape'); await page.mouse.click(300, 800); await page.waitForTimeout(200);
await criar(850, 200, 'Nota'); await page.keyboard.press('Escape'); await page.mouse.click(300, 800); await page.waitForTimeout(200);
await criar(700, 650, 'Nota');
await page.keyboard.press('Escape'); await page.mouse.click(1450, 880); await page.waitForTimeout(200);
const nos = await page.locator('.react-flow__node').evaluateAll((ns) => ns.map((n) => { const r = n.getBoundingClientRect(); return { id: n.dataset.id, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
const [a, c] = nos.slice(-2);
const antes = await page.locator('.react-flow__edge').count();
await page.keyboard.press('c'); await page.waitForTimeout(200);
ok(await page.locator('.canvas-root.tool-c').count() === 1, 'A12: o atalho C não ativou o Conector');
await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + c.x) / 2, (a.y + c.y) / 2, { steps: 5 });
ok(await page.locator('.fio-conector').count() === 1, 'A12: o fio não apareceu durante o arrasto');
await page.screenshot({ path: 'shots/qa-conector.png' });
await page.mouse.move(c.x, c.y, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(400);
ok(await page.locator('.react-flow__edge').count() === antes + 1, 'A12: a seta não foi criada');
const depois = await page.locator('.react-flow__node').evaluateAll((ns) => ns.map((n) => { const r = n.getBoundingClientRect(); return { id: n.dataset.id, x: r.x + r.width / 2 }; }));
ok(Math.abs(depois.find((n) => n.id === a.id).x - a.x) < 2, 'A12: o card de origem se moveu');

// A10 + A11: busca no menu Criar aqui e checklist que se edita no card
await page.keyboard.press('v');
await page.mouse.click(300, 520, { button: 'right' }); await page.waitForTimeout(300);
await page.getByText('Criar aqui…').first().click(); await page.waitForTimeout(400);
ok(await page.evaluate(() => document.activeElement?.classList.contains('qmenu-busca')), 'A11: a busca do menu não recebeu o foco');
await page.keyboard.type('checkl'); await page.waitForTimeout(250);
ok(await page.locator('.qmenu .trow').count() === 1, 'A11: a busca não filtrou o menu');
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
const chk = page.locator('.chkl').first();
ok(await chk.count() === 1, 'A10: o checklist não foi criado pelo menu');
await chk.locator('input[aria-label="Adicionar item"]').click();
await page.keyboard.type('Primeiro'); await page.keyboard.press('Enter'); await page.keyboard.type('Segundo'); await page.keyboard.press('Enter');
await chk.locator('.chkl-it button').first().click(); await page.waitForTimeout(250);
ok(/1 DE 2/.test(await chk.innerText()), 'A10: marcar item não atualizou o contador: ' + (await chk.innerText()).replace(/\n/g, ' | '));
await page.mouse.click(1450, 880); await page.waitForTimeout(200);
await page.mouse.click(300, 760, { button: 'right' }); await page.waitForTimeout(300);
await page.getByText('Criar aqui…').first().click(); await page.waitForTimeout(400);
ok(await page.locator('.qmenu-rec .trow', { hasText: 'Checklist' }).count() === 1, 'A11: o checklist não entrou nos recentes');
await page.keyboard.press('Escape'); await page.waitForTimeout(250);
ok(await page.locator('.qmenu').count() === 0, 'A11: Esc na busca não fechou o menu');

// A13: soltar a seta no corpo de um widget liga nele (não abre o menu)
const wb = await w.boundingBox();
const h = await page.locator('.react-flow__node').filter({ has: page.locator('.note') }).first().locator('.react-flow__handle').first().boundingBox();
const e0 = await page.locator('.react-flow__edge').count();
await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
await page.mouse.move(wb.x + wb.width / 2, wb.y + wb.height / 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(400);
ok(await page.locator('.react-flow__edge').count() === e0 + 1, 'A13: soltar a seta sobre a lista de status não criou a ligação');
ok(await page.locator('.qmenu').count() === 0, 'A13: o menu Criar aqui abriu ao soltar sobre um card');

// A24: apagar com Delete avisa e oferece Desfazer
await page.mouse.click(a.x, a.y); await page.waitForTimeout(150); await page.keyboard.press('Delete'); await page.waitForTimeout(300);
ok(await page.getByText(/apagad/i).count() > 0, 'A24: apagar não mostrou aviso');
await page.keyboard.press('Control+z'); await page.waitForTimeout(300);

// A18: nota longa cresce em vez de cortar o texto
await page.mouse.click(1450, 880);
const nota = page.locator('.react-flow__node').filter({ has: page.locator('.note') }).last();
const nb0 = await nota.boundingBox();
await page.mouse.dblclick(nb0.x + nb0.width / 2, nb0.y + nb0.height / 2); await page.waitForTimeout(300);
await page.keyboard.insertText('Linha de texto bem comprida para encher a nota. '.repeat(30));
await page.mouse.click(1450, 880); await page.waitForTimeout(700);
const nb1 = await nota.boundingBox();
ok(nb1.height > nb0.height + 80, `A18: a nota longa não cresceu (${Math.round(nb0.height)} → ${Math.round(nb1.height)})`);
await page.screenshot({ path: 'shots/qa-quadro.png' });

// A28 + A29: Ajuda com busca e tópicos novos
await page.goto('http://localhost:4173/ajuda'); await page.waitForTimeout(600);
const busca = page.locator('.guia-busca input');
ok(await busca.count() === 1, 'A29: a Ajuda não tem busca');
if (await busca.count()) {
  await busca.fill('conector'); await page.waitForTimeout(200);
  ok(await page.locator('.guia .cfg-nav button', { hasText: 'Setas e o Conector' }).count() === 1, 'A29: falta o tópico de setas');
  await busca.fill('desfazer'); await page.waitForTimeout(200);
  ok(await page.locator('.guia .cfg-nav button', { hasText: 'Atalhos do teclado' }).count() === 1, 'A29: falta o tópico de atalhos');
  await busca.fill('');
  ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2), 'A28: a página da Ajuda ainda rola inteira');
}
await page.screenshot({ path: 'shots/qa-ajuda.png' });

await b.close();
if (erros.length) { console.log('FALHAS:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('qa-0.21: sem erros');
