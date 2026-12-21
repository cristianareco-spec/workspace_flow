// Rede 0.26: ponto arrastado fica fixo, a posição é guardada e "Soltar pontos" devolve o arranjo.
// Rodar com a prévia em pé: npm run build && npx vite preview --port 4173
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1500, height: 900 } });
page.on('pageerror', (e) => erros.push('erro na página: ' + e.message));
await page.goto('http://localhost:4173/'); await page.waitForTimeout(500);
await page.locator('a.card.sp').first().click(); await page.waitForTimeout(900);
await page.getByRole('button', { name: 'Rede', exact: true }).click(); await page.waitForTimeout(1800);
const cv = page.locator('canvas.rede-cv'); const cx = await cv.boundingBox();
const guardado = () => page.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.startsWith('trama:rede:')); return k ? JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)) : null; });
// procura um ponto: onde o cursor vira "pointer"
let alvo = null;
for (let y = cx.y + 140; y < cx.y + cx.height - 160 && !alvo; y += 14) for (let x = cx.x + 120; x < cx.x + cx.width - 420; x += 14) {
  await page.mouse.move(x, y);
  if (await cv.evaluate((e) => e.style.cursor) === 'pointer') { alvo = { x, y }; break; }
}
ok(!!alvo, 'devia achar um ponto na rede');
if (alvo) {
  ok(await page.getByRole('button', { name: 'Soltar pontos' }).count() === 0, 'sem arrasto não devia haver ponto fixo');
  await page.mouse.down(); await page.mouse.move(alvo.x + 60, alvo.y + 40, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400);
  ok(await page.getByRole('button', { name: 'Soltar pontos' }).count() === 1, 'depois de arrastar devia aparecer Soltar pontos');
  const g = await guardado();
  ok(g && g.f.length === 1 && Object.keys(g.p).length > 1, 'a posição e o ponto fixo deviam ficar guardados');
  // sai e volta: reabre igual
  await page.getByRole('button', { name: 'Mapa', exact: true }).click(); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Rede', exact: true }).click(); await page.waitForTimeout(1200);
  const g2 = await guardado();
  ok(await page.getByRole('button', { name: 'Soltar pontos' }).count() === 1, 'ao reabrir o ponto devia continuar fixo');
  const id = g.f[0]; ok(g2 && Math.abs(g2.p[id][0] - g.p[id][0]) < 2 && Math.abs(g2.p[id][1] - g.p[id][1]) < 2, 'o ponto fixo devia reabrir no mesmo lugar');
  await page.getByRole('button', { name: 'Soltar pontos' }).click(); await page.waitForTimeout(300);
  ok(await page.getByRole('button', { name: 'Soltar pontos' }).count() === 0, 'Soltar pontos devia soltar tudo');
}
await b.close();
if (erros.length) { console.error('rede-tela-0.26 FALHOU:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('rede-tela-0.26: sem erros');
