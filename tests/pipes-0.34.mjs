// Pipes no quadro (0.34): cria o modelo pelo Novo espaço, abre o pop-up do card, edita estado,
// propriedade e fórmula, cria propriedade nova, arrasta o card para outra fase e vê o card nascer no pipe ligado.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/pipes-0.34.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const b = await chromium.launch();
const foto = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
const p = await (await b.newContext({ viewport: { width: 1600, height: 950 } })).newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 200)); });
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click(); // 0.37: os exemplos ficam atrás do montador
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await p.waitForTimeout(2500);
r.fases = await p.locator('.pipe-el').count();
r.cards = await p.locator('.ppc').count();
ok(r.fases >= 9, `fases: ${r.fases}`);
ok(r.cards >= 8, `cards: ${r.cards}`);
r.quente = await p.locator('.pipe-termo.n-quente, .pipe-termo.n-atencao').count();
ok(r.quente >= 1, 'nenhuma fase com termômetro em atenção');
// cards não se sobrepõem
const caixas = await p.locator('.react-flow__node-pipecard').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((q) => [q.x, q.y, q.width, q.height]));
let sobre = 0; for (let i = 0; i < caixas.length; i++) for (let j = i + 1; j < caixas.length; j++) { const [a, c] = [caixas[i], caixas[j]]; if (a[0] < c[0] + c[2] - 2 && c[0] < a[0] + a[2] - 2 && a[1] < c[1] + c[3] - 2 && c[1] < a[1] + a[3] - 2) sobre++; }
ok(sobre === 0, `cards sobrepostos: ${sobre}`);
await foto(p, '1-quadro');

// abre o pop-up do card com duplo clique
const card = p.locator('.ppc', { hasText: 'Mercado Bom Preço' });
await card.dblclick();
const pop = p.getByRole('dialog', { name: /Card Mercado Bom Preço/ });
await pop.waitFor({ timeout: 4000 });
ok(await pop.getByText('Responsáveis').count() > 0, 'sem propriedade Responsáveis');
await pop.getByRole('radio', { name: 'Deu problema' }).click();
await p.waitForTimeout(200);
ok(await card.locator('.ppc-est.problema').count() === 1, 'selo de problema não apareceu no card');
// nova propriedade: Comissão (fórmula)
await pop.getByRole('button', { name: 'Adicionar propriedade' }).click();
await pop.getByLabel('Nome da propriedade').first().fill('Comissão');
await pop.locator('.ppm-tipos button', { hasText: 'Fórmula' }).click();
await pop.getByRole('button', { name: 'Criar propriedade' }).click();
await p.waitForTimeout(200);
r.props = await pop.locator('.ppm-prop').count();
await pop.locator('.ppm-prop-nome button', { hasText: 'Comissão' }).click();
const f = pop.getByLabel('Fórmula');
await f.fill('prop("Valor") * 0.1');
await f.blur(); await p.waitForTimeout(250);
r.formula = (await pop.locator('.ppm-prop', { hasText: 'Comissão' }).locator('.ppm-formula').innerText()).trim();
ok(/980/.test(r.formula), `fórmula deu "${r.formula}"`);
await foto(p, '2-formula');
await p.keyboard.press('Escape'); // fecha só o menu da propriedade
await p.waitForTimeout(150);
ok(await pop.isVisible(), 'Esc no menu fechou o pop-up inteiro');
// tags: criar opção
const tags = pop.locator('.ppm-prop', { hasText: 'Tags' });
if (await tags.count()) {
  await tags.getByRole('button', { name: /Escolher Tags/ }).click();
  const busca = pop.getByLabel('Buscar ou criar em Tags');
  await busca.fill('Urgente'); await busca.press('Enter');
  await p.waitForTimeout(150);
  await p.keyboard.press('Escape');
  ok(await tags.locator('.pp-op', { hasText: 'Urgente' }).count() === 1, 'tag Urgente não entrou');
}
// anotação com @menção
const notas = pop.getByLabel('Anotações');
await notas.click(); await notas.press('End'); await notas.type(' Falar com @');
r.mencao = await pop.locator('.ppm-mencao li').count();
await notas.press('Escape');
// tamanho grande
await pop.getByRole('button', { name: 'Pop-up grande' }).click();
await p.waitForTimeout(350);
ok(await p.locator('.ppm.grande .ppm-lado').count() === 1, 'pop-up grande sem coluna lateral');
await foto(p, '3-popup-grande');
// mover para a próxima fase pelo pop-up
await pop.locator('.ppm-mover button', { hasText: 'Contato feito' }).click();
await p.waitForTimeout(300);
r.caminho = await pop.locator('.ppm-hist li').count();
ok(r.caminho >= 2, 'caminho não registrou a mudança de fase');
await pop.getByRole('button', { name: 'Fechar' }).click();
await p.waitForTimeout(300);
const faseDe = async (t) => p.evaluate((t) => { const n = [...document.querySelectorAll('.react-flow__node-pipecard')].find((e) => e.textContent.includes(t)); const c = n.getBoundingClientRect(); const fs = [...document.querySelectorAll('.react-flow__node-pipe')].filter((f) => { const q = f.getBoundingClientRect(); return c.x >= q.x && c.x <= q.x + q.width && c.y >= q.y && c.y <= q.y + q.height; }); return fs.map((f) => f.querySelector('.pipe-fase b')?.textContent).join(','); }, t);
r.faseAgora = await faseDe('Mercado Bom Preço');
ok(/Contato feito/.test(r.faseAgora), `card devia estar em Contato feito, está em ${r.faseAgora}`);

// arrastar um card de Proposta até Ganho: nasce um card na Implantação
const antes = await p.locator('.ppc').count();
const alvoFase = p.locator('.react-flow__node-pipe', { has: p.locator('.pipe-fase b', { hasText: /^Ganho$/ }) });
const origem = p.locator('.react-flow__node-pipecard').filter({ has: p.locator('.ppc') }).filter({ hasText: /./ });
const prop = p.locator('.react-flow__node-pipe', { has: p.locator('.pipe-fase b', { hasText: /^Proposta$/ }) });
const pb = await prop.boundingBox();
const cartas = await p.locator('.react-flow__node-pipecard').evaluateAll((els, pb) => els.map((e) => { const q = e.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height, t: e.querySelector('.ppc-t')?.textContent }; }).filter((q) => q.x > pb.x && q.x < pb.x + pb.width && q.y > pb.y && q.y < pb.y + pb.height), pb);
const c0 = cartas[0];
const ab = await alvoFase.boundingBox();
if (c0 && ab) {
  await p.mouse.move(c0.x + c0.w / 2, c0.y + 40);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(c0.x + c0.w / 2 + (ab.x + ab.width / 2 - c0.x - c0.w / 2) * i / 12, c0.y + 40 + (ab.y + 160 - c0.y - 40) * i / 12);
  await p.waitForTimeout(120);
  await foto(p, '4-arrastando');
  await p.mouse.up();
  await p.waitForTimeout(500);
  r.movido = c0.t;
  r.depois = await faseDe(c0.t);
  ok(/Ganho/.test(r.depois), `arrastado devia estar em Ganho, está em ${r.depois}`);
  r.novosCards = (await p.locator('.ppc').count()) - antes;
  ok(r.novosCards === 1, `pipe ligado devia ganhar 1 card, ganhou ${r.novosCards}`);
} else erros.push('não achei card em Proposta ou a fase Ganho');
await foto(p, '5-depois');
// revisão 0.34 ------------------------------------------------------------------
const faseNo = (nome) => p.locator('.react-flow__node-pipe', { has: p.locator('.pipe-fase b', { hasText: new RegExp('^' + nome + '$') }) });
const cardsEm = async (nome) => { const id = await faseNo(nome).getAttribute('data-id'); return p.locator(`.react-flow__node-pipecard`).evaluateAll((els, id) => els.length, id).then(() => p.evaluate((id) => [...document.querySelectorAll('.react-flow__node-pipecard')].filter((e) => { const f = document.querySelector(`.react-flow__node-pipe[data-id="${id}"]`).getBoundingClientRect(); const q = e.getBoundingClientRect(); return q.x + q.width / 2 > f.x && q.x + q.width / 2 < f.x + f.width && q.y + 20 > f.y && q.y + 20 < f.y + f.height; }).length, id)); };
// 1) Backspace com o pop-up aberto não apaga o card novo
{
  const antes = await p.locator('.ppc').count();
  await faseNo('Lead').locator('.pipe-novo').click();
  await p.getByRole('dialog', { name: /Card Novo card/ }).waitFor({ timeout: 3000 });
  await p.keyboard.press('Backspace'); await p.keyboard.press('Delete');
  await p.waitForTimeout(200);
  ok(await p.getByRole('dialog', { name: /Card Novo card/ }).isVisible(), 'Backspace fechou o pop-up');
  ok(await p.locator('.ppc').count() === antes + 1, 'Backspace com o pop-up aberto apagou o card');
  // 2) Esc no título desiste da edição
  const t = p.getByRole('dialog', { name: /Card Novo card/ }).getByLabel('Título do card');
  await t.fill('Não era para ficar'); await t.press('Escape');
  await p.waitForTimeout(150);
  ok(await p.locator('.ppc', { hasText: 'Não era para ficar' }).count() === 0, 'Esc no título gravou mesmo assim');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await p.getByRole('dialog', { name: /Card Novo card/ }).count() === 0, 'segundo Esc devia fechar o pop-up');
}
// 3) dois cards arrastados juntos mudam de fase juntos; 4) um Ctrl+Z desfaz os dois
{
  const lead0 = await cardsEm('Lead'), cf0 = await cardsEm('Contato feito');
  const a = p.locator('.react-flow__node-pipecard', { hasText: 'Clínica Sorriso' });
  const b2 = p.locator('.react-flow__node-pipecard', { hasText: 'Escola Aprender' });
  await a.click({ position: { x: 60, y: 30 } });
  await b2.click({ position: { x: 60, y: 30 }, modifiers: ['Shift'] });
  r.selecionados = await p.locator('.react-flow__node-pipecard.selected').count();
  const ba = await a.boundingBox(), alvo = await faseNo('Contato feito').boundingBox();
  await p.mouse.move(ba.x + 60, ba.y + 30); await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(ba.x + 60 + (alvo.x + 40 - ba.x) * i / 12, ba.y + 30 + (alvo.y + 140 - ba.y) * i / 12);
  await p.mouse.up(); await p.waitForTimeout(500);
  r.multi = [await cardsEm('Lead'), await cardsEm('Contato feito')];
  ok(r.multi[0] === lead0 - 2 && r.multi[1] === cf0 + 2, `arrastar 2 cards: Lead ${lead0}→${r.multi[0]}, Contato ${cf0}→${r.multi[1]}`);
  await p.locator('.react-flow__pane').click({ position: { x: 1550, y: 120 } });
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  r.desfez = [await cardsEm('Lead'), await cardsEm('Contato feito')];
  ok(r.desfez[0] === lead0 && r.desfez[1] === cf0, `um Ctrl+Z devia desfazer o arraste: ${JSON.stringify(r.desfez)}`);
}
// 5) duplicar a fase leva os cards junto, sem mexer na original
{
  const n0 = await p.locator('.ppc').count();
  const ganho = await cardsEm('Ganho');
  await faseNo('Ganho').locator('.pipe-nome').click();
  await p.keyboard.press('Control+d'); await p.waitForTimeout(500);
  r.dup = (await p.locator('.ppc').count()) - n0;
  ok(r.dup === ganho, `duplicar fase com ${ganho} cards criou ${r.dup} cards`);
  ok(await p.locator('.react-flow__node-pipe', { has: p.locator('.pipe-fase b', { hasText: /^Ganho$/ }) }).count() === 2, 'fase duplicada não apareceu');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
}
// foto de perfil: põe a própria pessoa como responsável, abre o perfil e escolhe uma imagem
{
  await p.locator('.ppc', { hasText: 'Clínica Sorriso' }).dblclick();
  const d2 = p.getByRole('dialog', { name: /Card Clínica Sorriso/ });
  await d2.locator('.ppm-prop', { hasText: 'Responsáveis' }).getByRole('button', { name: /Adicionar em/ }).click();
  await d2.locator('.ppm-escolha li button').first().click();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(150);
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#F0603C'; g.fillRect(0, 0, 300, 200); g.fillStyle = '#fff'; g.beginPath(); g.arc(150, 80, 40, 0, 7); g.fill(); g.fillRect(100, 130, 100, 70); return c.toDataURL('image/png').split(',')[1]; });
  await d2.locator('.ppm-pessoa .av.clicavel').first().click();
  const perfil = p.getByRole('dialog', { name: /Perfil de/ });
  await perfil.locator('input[type=file]').setInputFiles({ name: 'eu.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForTimeout(400);
  ok(await perfil.locator('.perfil-av img').count() === 1, 'foto não apareceu no perfil');
  await foto(p, '6-foto-perfil');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(150);
  r.fotoNoPopup = await d2.locator('.ppm-pessoa .av img').count();
  ok(r.fotoNoPopup >= 1, 'foto não apareceu no pop-up');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  r.fotoNoCard = await p.locator('.ppc', { hasText: 'Clínica Sorriso' }).locator('.av img').count();
  ok(r.fotoNoCard === 1, 'foto não apareceu no card do quadro');
}
// workspace do card
await p.locator('.ppc', { hasText: 'Mercado Bom Preço' }).dblclick();
await p.getByRole('dialog', { name: /Card Mercado/ }).getByRole('button', { name: /Workspace do card/ }).click();
await p.waitForTimeout(1500);
r.url = p.url();
ok(/etapa/.test(r.url), 'workspace do card não abriu');
await foto(p, '7-workspace-card');
console.log(JSON.stringify(r));
console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'pipes: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
