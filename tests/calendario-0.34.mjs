// Calendário do trama (0.34): o prazo do card abre o calendário da marca (não o do navegador).
// Escolhe um dia com o mouse, anda com as setas, digita uma data, usa "Amanhã", limpa;
// Esc fecha só o calendário (o pop-up do card continua). Nenhum input type=date sobra na tela.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/calendario-0.34.mjs [pasta para fotos]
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
await p.locator('.ppc', { hasText: 'Clínica Sorriso' }).dblclick();
const pop = p.getByRole('dialog', { name: /Card Clínica Sorriso/ });
await pop.waitFor();
ok(await p.locator('input[type="date"]').count() === 0, 'ainda há calendário do navegador na tela');
const bt = pop.getByRole('button', { name: /^Prazo:/ });
ok((await bt.getAttribute('aria-label')) === 'Prazo: Sem data', 'prazo vazio: ' + await bt.getAttribute('aria-label'));
await bt.click();
const cal = p.getByRole('dialog', { name: 'Calendário: Prazo' });
await cal.waitFor({ timeout: 3000 });
await p.waitForTimeout(250); await foto(p, 'calendario-1');
// clica no dia 15 do mês mostrado
const mesTxt = await cal.locator('.tcal-mes').innerText();
await cal.locator('.tcal-dia:not(.outro)', { hasText: /^15$/ }).click();
await p.waitForTimeout(150);
r.depois = await bt.getAttribute('aria-label');
ok(/^Prazo: 15 /.test(r.depois) && await cal.count() === 0, `escolher dia 15 (${mesTxt}): ${r.depois}`);
// teclado: abre, seta direita duas vezes, Enter → 17
await bt.click(); await cal.waitFor();
await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter');
await p.waitForTimeout(150);
r.teclado = await bt.getAttribute('aria-label');
ok(/^Prazo: 17 /.test(r.teclado), 'setas + Enter: ' + r.teclado);
// digitar
await bt.click(); await cal.waitFor();
await cal.getByLabel('Digitar data').click(); await cal.getByLabel('Digitar data').pressSequentially('03/02/2027', { delay: 30 }); ok(await cal.getByLabel('Digitar data').inputValue() === '03/02/2027', 'digitar tecla por tecla perdeu o foco: ' + await cal.getByLabel('Digitar data').inputValue()); await cal.getByLabel('Digitar data').press('Enter');
await p.waitForTimeout(400);
r.digitado = await bt.getAttribute('aria-label');
ok(r.digitado === 'Prazo: 3 fev 2027', 'digitado: ' + r.digitado);
// mês por cima: escolher mês na grade de meses
await bt.click(); await cal.waitFor();
await cal.locator('.tcal-mes').click();
await cal.getByRole('button', { name: 'jun' }).click();
ok(/junho/i.test(await cal.locator('.tcal-mes').innerText()), 'trocar de mês pela grade');
// Esc fecha só o calendário
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
ok(await cal.count() === 0 && await pop.isVisible(), 'Esc devia fechar só o calendário');
// Amanhã e Limpar
await bt.click(); await cal.waitFor();
await cal.getByRole('button', { name: 'Amanhã' }).click();
const am = new Date(Date.now() + 86400000);
r.amanha = await bt.getAttribute('aria-label');
ok(r.amanha === `Prazo: ${am.getDate()} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][am.getMonth()]} ${am.getFullYear()}`, 'amanhã: ' + r.amanha);
await bt.click(); await cal.waitFor();
await p.waitForTimeout(250); await foto(p, 'calendario-2');
await cal.getByRole('button', { name: 'Limpar' }).click();
ok((await bt.getAttribute('aria-label')) === 'Prazo: Sem data', 'limpar');
// o card no quadro mostra o prazo escolhido? (escolhe de novo e fecha)
await bt.click(); await cal.waitFor(); await cal.getByRole('button', { name: 'Hoje' }).click();
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
ok(await pop.count() === 0, 'Esc depois do calendário devia fechar o pop-up');
const hoje = new Date();
r.noCard = await p.locator('.ppc', { hasText: 'Clínica Sorriso' }).innerText();
ok(r.noCard.includes(`${String(hoje.getDate()).padStart(2, '0')}/${String(hoje.getMonth() + 1).padStart(2, '0')}`), 'card no quadro sem o prazo: ' + r.noCard.replace(/\n/g, ' | '));
console.log(JSON.stringify(r));
console.log(erros.length ? `calendario: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'calendario: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
