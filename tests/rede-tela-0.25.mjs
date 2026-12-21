// Rede e aparência (0.25) na tela.
// Uso: npm run build && npx vite preview --port 4173 & node tests/rede-tela-0.25.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const page = await (await b.newContext({ viewport: { width: 1500, height: 900 } })).newPage();
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const st = () => page.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); return k ? JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state : null; });
await page.goto('http://localhost:4173/'); await page.waitForTimeout(500);
await page.locator('a.card.sp').first().click(); await page.waitForTimeout(900);

// 1. Rede do espaço
await page.getByRole('button', { name: 'Rede', exact: true }).click(); await page.waitForTimeout(1500);
const cv = page.locator('canvas.rede-cv');
ok(await cv.count() === 1, 'a Rede devia abrir');
const leg = await page.locator('.rede-leg').innerText();
const pontos = Number(/(\d+) PONTOS?/i.exec(leg)?.[1] ?? 0);
ok(pontos > 3, 'a Rede devia mostrar os pontos do espaço: ' + leg);
const pintado = () => cv.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; });
ok(await pintado() > 800, 'o canvas da Rede devia estar desenhado');
await page.screenshot({ path: 'shots/rede.png' });

// 2. Todos os espaços: mais pontos
await page.getByRole('button', { name: 'Todos os espaços' }).click(); await page.waitForTimeout(1500);
const todos = Number(/(\d+) PONTOS?/i.exec(await page.locator('.rede-leg').innerText())?.[1] ?? 0);
ok(todos > pontos, `Todos os espaços devia ter mais pontos (${pontos} → ${todos})`);
await page.screenshot({ path: 'shots/rede-tudo.png' });
await page.getByRole('button', { name: 'Este espaço' }).click(); await page.waitForTimeout(1200);

// 3. Busca e ponto escolhido
await page.getByLabel('Buscar ponto na rede').fill('a'); await page.waitForTimeout(300);
ok(/\d+/.test(await page.locator('.rede-busca .mono').innerText()), 'a busca devia contar os achados');
await page.getByLabel('Buscar ponto na rede').fill('');
// clica no ponto mais ligado: acha pelo centro da tela andando em espiral
const caixa = await cv.boundingBox(); let abriu = false;
for (let r = 0; r < 320 && !abriu; r += 9) for (let a = 0; a < 6.28 && !abriu; a += 0.5) {
  await page.mouse.click(caixa.x + caixa.width / 2 + r * Math.cos(a), caixa.y + caixa.height / 2 + r * Math.sin(a));
  abriu = await page.locator('.rede-painel').count() === 1;
}
ok(abriu, 'clicar num ponto devia abrir o painel dele');
if (abriu) {
  await page.screenshot({ path: 'shots/rede-ponto.png' });
  const botao = page.locator('.rede-painel .btn.p');
  if (await botao.count()) { await botao.click(); await page.waitForTimeout(900); await page.screenshot({ path: 'shots/depois-abrir.png' }); ok(await page.locator('canvas.rede-cv').count() === 0 && /\/espacos\//.test(page.url()), 'Abrir no mapa devia voltar ao Mapa'); }
}

// 4. Aparência: preto de verdade, branco de verdade, sem pontos
const entrar = async () => { await page.goto('http://localhost:4173/'); await page.waitForTimeout(500); await page.locator('a.card.sp').first().click(); await page.waitForTimeout(900); };
await entrar();
await page.getByRole('button', { name: 'Fundo e cores' }).click();
await page.getByRole('radio', { name: 'Preto' }).click(); await page.waitForTimeout(300);
const fundo = () => page.locator('.canvas-root').first().evaluate((e) => { const s = getComputedStyle(e); return { cor: s.backgroundColor, img: s.backgroundImage }; });
let f = await fundo();
ok(f.cor === 'rgb(0, 0, 0)', 'Preto devia ser preto puro: ' + f.cor);
ok(f.img !== 'none', 'os pontos deviam continuar ligados');
ok((await st()).settings.theme === 'dark' && (await st()).settings.puro === true, 'a aparência devia ficar guardada');
await page.screenshot({ path: 'shots/fundo-preto.png' });
await page.getByLabel('Pontos no fundo do quadro').uncheck(); await page.waitForTimeout(200);
f = await fundo(); ok(f.img === 'none', 'sem pontos o fundo devia ficar liso');
await page.getByRole('radio', { name: 'Branco' }).click(); await page.waitForTimeout(300);
f = await fundo(); ok(f.cor === 'rgb(255, 255, 255)', 'Branco devia ser branco puro: ' + f.cor);
await page.screenshot({ path: 'shots/fundo-branco.png' });
await entrar();
f = await fundo(); ok(f.cor === 'rgb(255, 255, 255)' && f.img === 'none', 'a aparência devia voltar igual depois de reabrir');
// rede no preto
await page.getByRole('button', { name: 'Fundo e cores' }).click();
await page.getByRole('radio', { name: 'Preto' }).click(); await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Rede', exact: true }).click(); await page.waitForTimeout(1500);
await page.getByRole('button', { name: 'Todos os espaços' }).click(); await page.waitForTimeout(1800);
await page.screenshot({ path: 'shots/rede-preto.png' });
await b.close();
if (erros.length) { console.error('rede-tela-0.25 FALHOU:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('rede-tela-0.25: sem erros');
