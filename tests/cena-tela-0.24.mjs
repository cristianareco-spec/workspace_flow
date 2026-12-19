// Cena 3D na tela (0.24): peças de construção com medidas, desmontar casa pronta e cena viva.
// Uso: npm run build && npx vite preview --port 4173 & node tests/cena-tela-0.24.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1600, height: 950 } });
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await page.goto('http://localhost:4173/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(700);
await page.mouse.click(800, 300); await page.keyboard.press('m'); await page.waitForTimeout(400);
await page.locator('.tpl-cats button', { hasText: 'Logística' }).first().click(); await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Inserir modelo Operação logística (3D)' }).first().click(); await page.waitForTimeout(900);
await page.keyboard.press('Shift+1');
await page.locator('.cena-img img').first().waitFor({ timeout: 60000 }).catch(() => erros.push('a cena não gerou a imagem'));
await page.locator('.cena-el').first().dblclick(); 
const est = page.getByRole('dialog', { name: 'Estúdio da cena 3D' });
await est.waitFor({ timeout: 10000 }); await page.waitForTimeout(1500);
const pecas = async () => Number((/(\d+) peças/.exec(await est.locator('.v3-title span').innerText()) ?? [])[1]);
const n0 = await pecas();
ok((await est.locator('.sc-grp').first().locator('.v3-h').innerText()).toLowerCase() === 'peças de construção', 'o catálogo devia começar pelas peças de construção');

// parede com medidas próprias
await est.getByRole('button', { name: 'Parede', exact: true }).click(); await page.waitForTimeout(600);
ok(await pecas() === n0 + 1, 'a parede não entrou na cena');
const larg = est.getByLabel('Largura em metros');
ok(await larg.inputValue() === '4', 'a parede devia nascer com 4 m: ' + await larg.inputValue());
await larg.fill('7.5'); await page.waitForTimeout(300);
ok(/Largura · 7,50 m/.test(await est.locator('.sc-props').innerText()), 'a largura digitada não valeu');
ok(await est.getByLabel('Altura em metros').count() === 1 && await est.getByLabel('Espessura em metros').count() === 1, 'faltam altura e espessura');
ok(/Elevação · 0,00 m/.test(await est.locator('.sc-props').innerText()), 'faltou a elevação');
await est.locator('.sc-props .v3-h').first().click(); await page.keyboard.press('PageUp'); await page.waitForTimeout(250);
ok(/Elevação · 0,25 m/.test(await est.locator('.sc-props').innerText()), 'PageUp devia subir a peça 25 cm');
await est.getByLabel('Giro', { exact: true }).fill('30'); await page.waitForTimeout(250);
ok(/Giro · 30°/.test(await est.locator('.sc-props').innerText()), 'o giro livre não valeu');
await est.getByRole('radio', { name: 'Madeira' }).click(); await page.waitForTimeout(300);

// placa solar avulsa
await est.getByRole('button', { name: 'Placa solar (uma)' }).click(); await page.waitForTimeout(500);
ok(/Inclinação · 15°/.test(await est.locator('.sc-props').innerText()), 'a placa avulsa devia ter inclinação');

await est.getByRole('button', { name: 'Esteira', exact: true }).click(); await page.waitForTimeout(500);
// casa pronta vira peças
await est.getByRole('button', { name: 'Casa', exact: true }).click(); await page.waitForTimeout(600);
const n1 = await pecas();
await est.getByRole('button', { name: 'Desmontar em peças' }).click(); await page.waitForTimeout(900);
ok(await pecas() === n1 + 5, `desmontar devia trocar 1 casa por 6 peças (${n1} -> ${await pecas()})`);
ok(/Piso \/ laje/i.test(await est.locator('.sc-props .v3-h').first().innerText()), 'depois de desmontar, o piso devia ficar escolhido');
ok(await est.getByRole('button', { name: 'Desmontar em peças' }).count() === 0, 'peça solta não tem o que desmontar');

// cena viva: a tela muda sozinha com Animar ligado
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
const foto = async () => (await est.locator('.bs-gl canvas').screenshot()).toString('base64');
const a1 = await foto(); await page.waitForTimeout(1200); const a2 = await foto();
ok(a1 !== a2, 'com Animar ligado a cena devia se mexer');
await est.getByRole('button', { name: 'Animar' }).click(); await page.waitForTimeout(600);
const p1 = await foto(); await page.waitForTimeout(900); const p2 = await foto();
ok(p1 === p2, 'com Animar desligado a cena devia ficar parada');
await est.getByRole('button', { name: 'Animar' }).click(); await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/cena-kit.png' });

await b.close();
console.log(erros.length ? erros.join('\n') : 'cena-tela-0.24: sem erros');
process.exit(erros.length ? 1 : 0);
