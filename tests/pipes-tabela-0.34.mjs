// Pipes (0.34): tabela do pipe inteiro. Abre pelo menu da fase, busca, filtra por fase e estado,
// ordena por valor, edita na linha, muda de fase pela tabela (com as regras), soma e exporta CSV.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/pipes-tabela-0.34.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const b = await chromium.launch();
const foto = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
const ctx = await b.newContext({ viewport: { width: 1600, height: 950 }, acceptDownloads: true });
const p = await ctx.newPage();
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
const lead = p.locator('.pipe-el', { has: p.locator('.pipe-fase b', { hasText: /^Lead$/ }) });
await lead.getByRole('button', { name: 'Configurar fase' }).click();
await lead.getByRole('button', { name: /Ver em tabela/ }).click();
const tab = p.getByRole('dialog', { name: 'Tabela do pipe Vendas' });
await tab.waitFor({ timeout: 4000 });
r.linhas = await tab.locator('tbody tr').count();
ok(r.linhas === 10, `linhas do pipe Vendas: ${r.linhas}`);
r.n = (await tab.locator('.ppt-n').innerText()).trim();
r.soma = (await tab.locator('.ppt-soma').allInnerTexts()).filter(Boolean);
ok(r.soma.some((s) => /R\$\s?62\.900,00/.test(s)), 'soma do valor: ' + r.soma.join('|'));
await foto(p, 'tabela-1');
// busca
await tab.getByLabel('Buscar nos cards').fill('loja');
await p.waitForTimeout(150);
r.busca = await tab.locator('tbody .ppt-tit').allInnerTexts();
ok(r.busca.length === 1 && r.busca[0] === 'Loja Azul', 'busca: ' + r.busca.join('|'));
await tab.getByLabel('Buscar nos cards').fill('');
// estado
await tab.getByRole('radio', { name: 'Deu problema' }).click();
r.prob = await tab.locator('tbody .ppt-tit').allInnerTexts();
ok(r.prob.join() === 'Loja Azul', 'filtro problema: ' + r.prob.join('|'));
await tab.getByRole('radio', { name: 'Todos' }).click();
// fase
await tab.locator('.ppt-chip', { hasText: 'Perdido' }).click();
r.semPerdido = await tab.locator('tbody tr').count();
ok(r.semPerdido === 9, 'sem Perdido: ' + r.semPerdido);
await tab.locator('.ppt-chip', { hasText: 'Perdido' }).click();
// ordenar por valor (maior primeiro = clicar duas vezes)
await tab.locator('thead th button', { hasText: 'Valor' }).click();
await tab.locator('thead th button', { hasText: 'Valor' }).click();
r.ordem = (await tab.locator('tbody .ppt-tit').allInnerTexts()).slice(0, 2);
ok(r.ordem[0] === 'Construtora Alicerce' && r.ordem[1] === 'Loja Azul', 'ordem por valor: ' + r.ordem.join('|'));
// editar valor na linha
const linha = tab.locator('tbody tr', { has: p.locator('.ppt-tit', { hasText: 'Academia Força' }) });
const inp = linha.locator('td.t-moeda input');
await inp.fill('R$ 10.000'); await inp.press('Enter');
await p.waitForTimeout(200);
r.soma2 = (await tab.locator('.ppt-soma').allInnerTexts()).filter(Boolean);
ok(r.soma2.some((s) => /67\.300,00/.test(s)), 'soma depois de editar: ' + r.soma2.join('|'));
// mudar de fase pela tabela: Escola Aprender (sem valor) não entra na Proposta (regra exigir)
const esc = tab.locator('tbody tr', { has: p.locator('.ppt-tit', { hasText: 'Escola Aprender' }) });
await esc.getByLabel('Fase de Escola Aprender').selectOption({ label: 'Proposta' });
await p.waitForTimeout(400);
const popE = p.getByRole('dialog', { name: /Card Escola Aprender/ });
ok(await popE.count() === 1, 'bloqueio devia abrir o card por cima da tabela');
r.toast = (await p.locator('.toast').first().innerText().catch(() => '')).trim();
ok(/precisa de: Valor/.test(r.toast), 'aviso: ' + r.toast);
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
ok(await popE.count() === 0 && await tab.count() === 1, 'Esc devia fechar só o card e manter a tabela');
// Academia Força (com valor) vai para Proposta pela tabela
const ac = tab.locator('tbody tr', { has: p.locator('.ppt-tit', { hasText: 'Academia Força' }) });
await ac.getByLabel('Fase de Academia Força').selectOption({ label: 'Proposta' });
await p.waitForTimeout(400);
r.faseAc = await tab.locator('tbody tr', { has: p.locator('.ppt-tit', { hasText: 'Academia Força' }) }).getByLabel('Fase de Academia Força').evaluate((s) => s.options[s.selectedIndex].text);
ok(r.faseAc === 'Proposta', 'fase pela tabela: ' + r.faseAc);
// clicar no título abre o card
await tab.locator('.ppt-tit', { hasText: 'Padaria Trigo Bom' }).click();
ok(await p.getByRole('dialog', { name: /Card Padaria Trigo Bom/ }).count() === 1, 'título não abriu o card');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
// exportar CSV
const [dl] = await Promise.all([p.waitForEvent('download'), tab.getByRole('button', { name: 'Exportar CSV' }).click()]);
const csv = readFileSync(await dl.path(), 'utf8');
r.csvLinhas = csv.trim().split(/\r?\n/).length;
ok(csv.startsWith('\uFEFFTítulo;Fase;Estado') && r.csvLinhas === 11, 'csv: ' + csv.slice(0, 120));
ok(/Academia Força;Proposta;/.test(csv), 'csv sem a mudança de fase');
ok(dl.suggestedFilename() === 'vendas.csv', 'nome: ' + dl.suggestedFilename());
await foto(p, 'tabela-2');
// Tab não sai da janela (vai até o fim e volta ao começo)
if (await p.locator('.ppj').count()) {
  await p.locator('.ppj').first().focus();
  let fora = 0;
  for (let i = 0; i < 140; i++) { await p.keyboard.press('Tab'); if (!(await p.evaluate(() => !!document.activeElement?.closest('.ppj')))) fora++; }
  for (let i = 0; i < 5; i++) { await p.keyboard.press('Shift+Tab'); if (!(await p.evaluate(() => !!document.activeElement?.closest('.ppj')))) fora++; }
  ok(fora === 0, 'o Tab saiu da janela ' + fora + ' vezes');
} else erros.push('janela da tabela devia estar aberta para o teste do Tab');
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
ok(await tab.count() === 0, 'Esc não fechou a tabela');
console.log(JSON.stringify(r));
console.log(erros.length ? `pipes-tabela: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'pipes-tabela: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
