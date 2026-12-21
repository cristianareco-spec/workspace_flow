// Ambiente da Cena 3D na tela (0.30): céu, sombra de contato e partículas.
// Uso: npm run build && npx vite preview --port 4173 & node tests/ambiente-tela-0.30.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const { chromium } = req('playwright');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1600, height: 950 } });
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
page.on('console', (m) => { if (m.type() === 'error' && /shader|WebGL|GLSL/i.test(m.text())) erros.push('erro de vídeo: ' + m.text().slice(0, 200)); });
await page.goto('http://localhost:4173/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(700);
await page.mouse.click(800, 300); await page.keyboard.press('m'); await page.waitForTimeout(400);
await page.locator('.tpl-cats button', { hasText: 'Logística' }).first().click(); await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Inserir modelo Operação logística (3D)' }).first().click(); await page.waitForTimeout(900);
await page.keyboard.press('Shift+1');
await page.locator('.cena-img img').first().waitFor({ timeout: 60000 }).catch(() => erros.push('a cena não gerou a imagem'));
const img0 = await page.locator('.cena-img img').first().getAttribute('src');
await page.locator('.cena-el').first().dblclick();
const est = page.getByRole('dialog', { name: 'Estúdio da cena 3D' });
await est.waitFor({ timeout: 10000 }); await page.waitForTimeout(1500);
await est.getByRole('button', { name: 'Animar' }).click(); await page.waitForTimeout(700);   // parada, para comparar fotos
const tela = est.locator('.bs-gl canvas');
const chip = (t) => est.locator('.sc-props button.sp-chip').filter({ hasText: new RegExp('^' + t + '$') });
// só o meio da tela 3D, sem os painéis dos lados (senão um botão aceso já mudaria a foto)
const MEIO = { x: 270, y: 20, width: 1020, height: 900 };
const foto = async (nome) => { if (pasta && nome) await page.screenshot({ path: `${pasta}/${nome}.png` }); return (await page.screenshot({ clip: MEIO })).toString('base64'); };
// cor média de um pedaço da tela, lida no próprio navegador
const cor = async (x, y) => { const f = (await page.screenshot({ clip: { x, y, width: 8, height: 8 } })).toString('base64'); return page.evaluate(async (u) => { const i = new Image(); i.src = 'data:image/png;base64,' + u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const p = g.getImageData(0, 0, 8, 8).data; let r = 0, v = 0, a = 0; for (let k = 0; k < p.length; k += 4) { r += p[k]; v += p[k + 1]; a += p[k + 2]; } return [r / 64, v / 64, a / 64].map(Math.round); }, f); };
const canto = () => cor(500, 80);

const base = await foto('0-base');
ok(await chip('Sem céu').getAttribute('aria-pressed') === 'true', 'a cena devia nascer sem céu');
ok(await chip('Desligada').count() === 1, 'a sombra de contato devia nascer desligada');

// sombra de contato
await chip('Desligada').click(); await page.waitForTimeout(700);
const comSombra = await foto('1-contato');
ok(comSombra !== base, 'ligar a sombra de contato devia mudar a cena');

// céu
for (const [nome, azul] of [['Dia', true], ['Fim de tarde', false], ['Noite', false]]) {
  await chip(nome).click(); await page.waitForTimeout(800);
  const f = await foto('2-ceu-' + nome.toLowerCase().replace(/ /g, '-'));
  ok(f !== comSombra, `o céu ${nome} devia mudar a cena`);
  const c = await canto();
  if (nome === 'Dia') ok(c[2] > c[0] + 30, 'o céu de dia devia ser azul em cima: ' + c);
  if (nome === 'Noite') ok(c[0] + c[1] + c[2] < 120, 'o céu da noite devia ser escuro em cima: ' + c);
}
ok(await est.evaluate((e) => e.classList.contains('dark')), 'à noite o estúdio devia usar a aparência escura');

// partículas: aparecem paradas com Animar desligado e andam com Animar ligado
const semP = await foto();
for (const nome of ['Poeira', 'Chuva', 'Neve', 'Vagalumes']) {
  await chip(nome).click(); await page.waitForTimeout(700);
  const f = await foto('3-' + nome.toLowerCase());
  ok(f !== semP, `as partículas (${nome}) deviam aparecer`);
}
await chip('Chuva').click(); await page.waitForTimeout(500);
const c1 = await foto(); await page.waitForTimeout(700); const c2 = await foto();
ok(c1 === c2, 'com Animar desligado a chuva devia ficar parada');
await est.getByRole('button', { name: 'Animar' }).click(); await page.waitForTimeout(500);
const v1 = await foto(); await page.waitForTimeout(600); const v2 = await foto();
ok(v1 !== v2, 'com Animar ligado a chuva devia cair');

// fecha: o card do quadro refaz a foto com o ambiente, e desligar tudo volta ao que era
await chip('Fim de tarde').click(); await page.waitForTimeout(400);
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
if (await est.count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
await page.waitForFunction((a) => { const i = document.querySelector('.cena-img img'); return i && i.getAttribute('src') !== a; }, img0, { timeout: 30000 }).catch(() => erros.push('o card não refez a foto com o céu'));
if (pasta) await page.locator('.cena-el').first().screenshot({ path: `${pasta}/4-card.png` });
// recarrega: o que foi escolhido fica salvo
await page.waitForTimeout(900); await page.reload(); await page.waitForTimeout(1500);
const salvo = await page.evaluate(() => { for (const k of Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage))) { const v = (dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k) ?? ''; if (v.includes('"ceu":"tarde"') && v.includes('"contato":true') && v.includes('"particulas":"chuva"')) return true; } return false; });
ok(salvo, 'céu, sombra de contato e partículas deviam ficar salvos');
await b.close();
if (erros.length) { console.log('FALHAS:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('ambiente na tela: sem erros');
