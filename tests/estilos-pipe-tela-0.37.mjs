// Estilos nos cards do pipe (0.37): o menu da fase escolhe o estilo do pipe inteiro; o outro pipe não muda;
// card novo nasce no estilo; "Simples" volta ao normal; a faixa lateral não é oferecida.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/estilos-pipe-tela-0.37.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const foto = async (n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
p.on('pageerror', (e) => erros.push('app: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 200)); });
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click();
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await p.waitForSelector('.ppc', { timeout: 8000 });
await p.waitForTimeout(1500);
const total = await p.locator('.ppc').count();
// aproxima no pipe de Vendas para as fotos mostrarem os detalhes (Ctrl + roda do mouse, no ponto)
const lead = await p.locator('.ppc').first().boundingBox();
await p.mouse.move(lead.x + 160, lead.y + 60); await p.keyboard.down('Control');
for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(60); }
await p.keyboard.up('Control'); await p.waitForTimeout(500);
const menu = async () => { await p.locator('.pipe-menu-bt').first().click(); await p.waitForTimeout(250); return p.getByRole('dialog', { name: 'Configurar fase' }); };
let m = await menu();
ok(await m.locator('.estilos-grade .sp-opt').count() === 15, 'menu deveria ter 15 estilos (sem a lateral): ' + await m.locator('.estilos-grade .sp-opt').count());
ok(await m.getByRole('radio', { name: /^Cor na lateral/ }).count() === 0, 'lateral não pode aparecer no pipe');
const fotos = ['Vidro', 'Ingresso', 'Dobra', 'Pilha', 'Brilho', 'Deslocado'];
for (const [i, nome] of fotos.entries()) {
  if (i) m = await menu();
  await m.getByRole('radio', { name: new RegExp('^' + nome + ':') }).click();
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  const cls = nome === 'Pilha' ? 'pilha' : nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const n = await p.locator(`.ppc.acc-${cls}`).count();
  ok(n > 0 && n < total, `${nome}: ${n} de ${total} (devia ser só o pipe escolhido)`);
  await foto(`pipe-${i + 1}-${cls}`);
}
// card novo nasce no estilo do pipe
const antes = await p.locator('.ppc.acc-deslocado').count();
await p.locator('.pipe-novo').first().click(); await p.waitForTimeout(600);
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
ok(await p.locator('.ppc.acc-deslocado').count() === antes + 1, 'card novo não nasceu no estilo');
// gravou no quadro
const salvo = await p.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); const s = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state; return Object.values(s.boards).flatMap((bd) => bd.nodes).filter((n) => n.type === 'pipe' && n.data.estilo === 'deslocado').length; });
ok(salvo >= 2, 'estilo não ficou gravado nas fases: ' + salvo);
// Simples volta ao normal
m = await menu();
await m.getByRole('radio', { name: /^Simples:/ }).click();
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
ok(await p.locator('.ppc[class*=" acc-"]').count() === 0, 'Simples não limpou o estilo');
await b.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'estilos-pipe-tela: sem erros');
process.exit(erros.length ? 1 : 0);
