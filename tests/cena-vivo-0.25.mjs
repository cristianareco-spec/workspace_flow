// Cena ao vivo dentro do card do quadro (0.25).
// Uso: npm run build && npx vite preview --port 4173 & node tests/cena-vivo-0.25.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1600, height: 950 } });
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const st = () => page.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); return JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state; });
await page.goto('http://localhost:4173/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(700);
await page.mouse.click(800, 300); await page.keyboard.press('m'); await page.waitForTimeout(400);
await page.locator('.tpl-cats button', { hasText: 'Logística' }).first().click(); await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Inserir modelo Operação logística (3D)' }).first().click(); await page.waitForTimeout(900);
await page.keyboard.press('Shift+1');
await page.locator('.cena-img img').first().waitFor({ timeout: 60000 }).catch(() => erros.push('a cena não gerou a imagem'));
const card = page.locator('.cena-el').first();
await card.click({ position: { x: 30, y: 30 } }); await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Ao vivo', exact: true }).click();
await page.locator('.cena-vivo canvas').waitFor({ timeout: 30000 }).catch(() => erros.push('o card não ligou o 3D ao vivo'));
await page.waitForTimeout(1500);
ok(await page.locator('.cena-vivo-tag').count() === 1, 'faltou o selo AO VIVO');
ok(await page.locator('.cena-img img').count() === 0, 'ao vivo, a foto devia sair');
const quadro = () => page.locator('.cena-vivo canvas').evaluate((c) => { const k = document.createElement('canvas'); k.width = 160; k.height = 110; const x = k.getContext('2d'); x.drawImage(c, 0, 0, 160, 110); return Array.from(x.getImageData(0, 0, 160, 110).data); });
const a = await quadro(); await page.waitForTimeout(1300); const c2 = await quadro();
let dif = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - c2[i]) + Math.abs(a[i + 1] - c2[i + 1]) + Math.abs(a[i + 2] - c2[i + 2]) > 24) dif++;
ok(a.some((v, i) => i % 4 < 3 && v !== a[i % 4]), 'o 3D ao vivo devia estar desenhado');
ok(dif > 8, 'a cena do card devia se mexer: ' + dif + ' pontos mudaram');
await page.screenshot({ path: 'shots/cena-vivo.png' });
// o card continua arrastável por cima do 3D
const antes = await card.boundingBox();
await page.mouse.move(antes.x + antes.width / 2, antes.y + antes.height / 2); await page.mouse.down(); await page.mouse.move(antes.x + antes.width / 2 + 90, antes.y + antes.height / 2 + 40, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(300);
const depois = await card.boundingBox();
ok(depois.x - antes.x > 40, 'o card ao vivo devia continuar arrastável: ' + (depois.x - antes.x));
// fica guardado, e desliga de volta para a foto
const s = await st(); const cena = Object.values(s.boards).flatMap((q) => q.nodes).find((n) => n.type === 'cena');
ok(cena?.data.vivo === true, 'ao vivo devia ficar guardado no card');
await card.click({ position: { x: 30, y: 30 } }); await page.waitForTimeout(200);
await page.getByRole('button', { name: 'Ao vivo', exact: true }).click(); await page.waitForTimeout(600);
ok(await page.locator('.cena-vivo canvas').count() === 0 && await page.locator('.cena-img img').count() === 1, 'desligar devia voltar para a foto');
await b.close();
if (erros.length) { console.error('cena-vivo-0.25 FALHOU:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('cena-vivo-0.25: sem erros');
