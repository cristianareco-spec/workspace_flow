// Perfil em janela baixa e tema escuro: nada cortado, campo "sobre" inteiro, sem barra de rolagem à mostra (0.25).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const page = await (await b.newContext({ viewport: { width: 1100, height: 620 } })).newPage();
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await page.goto('http://localhost:4173/'); await page.waitForTimeout(500);
await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
// abre pelo avatar mais baixo da tela (o pior caso: perto do fim da janela)
const avs = page.locator('.av'); let alvo = null, maior = -1;
for (let i = 0; i < await avs.count(); i++) { const r = await avs.nth(i).boundingBox(); if (r && r.y > maior && r.y < 610 && !(await avs.nth(i).evaluate((e) => !!e.closest('button')))) { maior = r.y; alvo = avs.nth(i); } }
await alvo.click(); await page.waitForTimeout(500);
const perfil = page.getByRole('dialog', { name: /Perfil de/ });
ok(await perfil.count() === 1, 'o perfil devia abrir');
const m = () => perfil.evaluate((e) => { const r = e.getBoundingClientRect(); return { topo: r.top, base: r.bottom, alt: innerHeight, barra: e.offsetWidth - e.clientWidth, rola: e.scrollHeight > e.clientHeight + 1 }; });
let r = await m();
ok(r.topo >= 11 && r.base <= r.alt - 11, `o perfil devia caber na janela (topo ${r.topo}, base ${r.base}, janela ${r.alt})`);
ok(r.barra <= 2, 'o perfil não devia mostrar barra de rolagem: ' + r.barra);
const sobre = perfil.getByLabel('Sobre');
if (await sobre.count()) {
  await sobre.click(); await page.waitForTimeout(150);
  const h = (await sobre.boundingBox()).height;
  ok(h >= 28, 'o campo "sobre" não devia ficar espremido: ' + h);
  await sobre.fill('Cuida da implantação e do treinamento dos executores em campo, do kickoff ao go-live. Também responde pelas escalas, pelos centros de trabalho e pela virada da base de produção.'); await page.waitForTimeout(150);
  ok((await sobre.boundingBox()).height > h, 'o campo "sobre" devia crescer com o texto');
  r = await m(); ok(r.base <= r.alt - 11, 'depois de escrever, o perfil devia continuar dentro da janela: ' + r.base);
}
await page.screenshot({ path: 'shots/perfil-baixo.png' });
// o fim do perfil é alcançável
const conv = perfil.getByRole('button', { name: 'Abrir conversa' });
await conv.scrollIntoViewIfNeeded(); const c = await conv.boundingBox();
ok(c && c.y + c.height <= 620, 'o botão Abrir conversa devia ficar alcançável');
const dono = perfil.locator('.role-chip.r-dono b');
if (await dono.count()) { const cor = await dono.evaluate((e) => getComputedStyle(e).color); ok(cor !== 'rgb(245, 246, 248)', 'o selo Dono devia ser legível no escuro: ' + cor); }
await b.close();
if (erros.length) { console.error('perfil-0.25 FALHOU:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('perfil-0.25: sem erros');
