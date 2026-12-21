// Estilos nos modelos prontos (0.37): SWOT, mapa de projeto, agente de IA e campanha nascem com estilos variados
// (cards e notas), nenhum modelo usa mais a faixa lateral.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/estilos-modelos-0.37.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
// nenhum modelo com a faixa lateral (regra: cards sem faixa na esquerda ou na direita)
for (const f of ['templates', 'templatesGestao', 'templatesSoftware', 'templatesVendas', 'templatesMkt', 'templatesPipes', 'templatesDev'])
  ok(!readFileSync(`src/screens/canvas/${f}.ts`, 'utf8').includes("acabamento: 'lado'"), f + ' ainda usa a faixa lateral');
ok(!readFileSync('src/data/projectBoard.ts', 'utf8').includes("acabamento: 'lado'"), 'projectBoard ainda usa a faixa lateral');
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click();
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await p.waitForSelector('.ppc', { timeout: 8000 }); await p.waitForTimeout(1000);
ok(await p.locator('.note.acc-dobra').count() === 1, 'nota do modelo de pipes sem a dobra');
const casos = [['Matriz SWOT', '.note.acc-dividido', 4], ['Mapa de projeto (cards)', '.xcard.acc-dividido', 3], ['Agente de IA orquestrando apps', '.note.acc-vidro', 1]];
for (const [i, [nome, sel, n]] of casos.entries()) {
  await p.getByRole('button', { name: 'Modelos prontos' }).click(); await p.waitForTimeout(400);
  await p.getByPlaceholder('Buscar modelo').fill(nome); await p.waitForTimeout(200);
  await p.getByRole('button', { name: `Inserir modelo ${nome}` }).click(); await p.waitForTimeout(1200);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const achou = await p.locator(sel).count();
  ok(achou >= n, `${nome}: esperava ${n} em ${sel}, achou ${achou}`);
  if (out) await p.screenshot({ path: `${out}/modelo-${i + 1}.png` });
}
await b.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'estilos-modelos: sem erros');
process.exit(erros.length ? 1 : 0);
