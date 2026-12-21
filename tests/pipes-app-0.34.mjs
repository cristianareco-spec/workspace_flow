// Pipes no app de verdade (Electron, 0.34): cria o modelo, abre o pop-up do card, cria uma fórmula,
// muda o card de fase, fecha e abre o app de novo e confere que ficou salvo.
// Uso: npm run build && xvfb-run -a node tests/pipes-app-0.34.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-pipes-'));
const abrir = async () => {
  const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
  const p = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
  p.on('pageerror', (e) => erros.push('app: ' + e.message));
  await p.waitForSelector('.abertura', { state: 'detached', timeout: 15000 }).catch(() => {});
  return { app, p };
};
let { app, p } = await abrir();
await p.getByPlaceholder('Como você quer ser chamado').fill('Ana');
await p.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await p.waitForTimeout(900);
await p.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
// 0.37: a boas-vindas da primeira abertura fica na frente; Esc pula
await p.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await p.keyboard.press('Escape'); await p.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver modelos prontos').click(); // 0.37: os modelos ficam atrás do montador
await dlg.getByRole('button', { name: 'Começar com Pipe de compras e aprovações' }).click();
await p.waitForTimeout(2500);
r.fases = await p.locator('.pipe-el').count();
// 0.39: no app instalado o modelo chega só com as fases, sem cards inventados
ok(r.fases >= 5 && await p.locator('.ppc').count() === 0, 'modelo de compras: ' + r.fases + ' fases, ' + await p.locator('.ppc').count() + ' cards');
await p.locator('.pipe-novo').first().click();
const novo = p.getByRole('dialog', { name: /Card Novo card/ });
await novo.waitFor({ timeout: 5000 });
await novo.getByLabel('Título do card').fill('Notebook para o time');
await novo.getByLabel('Título do card').press('Enter'); await p.waitForTimeout(150);
await p.keyboard.press('Escape'); await p.waitForTimeout(150);
if (await novo.count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
r.cards = await p.locator('.ppc').count();
ok(r.cards === 1, 'card criado na mão: ' + r.cards);
ok(await p.locator('.ppc', { hasText: 'Notebook para o time' }).count() === 1, 'título do card não gravou');
const primeiro = (await p.locator('.ppc .ppc-t').first().innerText()).trim();
r.card = primeiro;
await p.locator('.ppc', { hasText: primeiro }).first().dblclick();
const pop = p.getByRole('dialog', { name: new RegExp('Card ' + primeiro.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) });
await pop.waitFor({ timeout: 5000 });
await pop.getByRole('button', { name: 'Adicionar propriedade' }).click();
await pop.getByLabel('Nome da propriedade').first().fill('Dias até o prazo');
await pop.locator('.ppm-tipos button', { hasText: 'Fórmula' }).click();
await pop.getByRole('button', { name: 'Criar propriedade' }).click();
await pop.locator('.ppm-prop-nome button', { hasText: 'Dias até o prazo' }).click();
await pop.getByLabel('Fórmula').fill('if(vazio(prop("Prazo")), "sem prazo", dias(prop("Prazo")))');
await pop.getByLabel('Fórmula').blur();
await p.keyboard.press('Escape');
await p.waitForTimeout(200);
r.formula = (await pop.locator('.ppm-prop', { hasText: 'Dias até o prazo' }).locator('.ppm-formula').innerText()).trim();
ok(r.formula && !/erro|circular/i.test(r.formula), 'fórmula com erro: ' + r.formula);
const destino = (await pop.locator('.ppm-mover button').first().innerText()).trim();
r.destino = destino;
await pop.locator('.ppm-mover button').first().click();
await p.waitForTimeout(300);
if (out) await p.screenshot({ path: `${out}/app-popup.png` });
await p.keyboard.press('Escape');
await p.waitForTimeout(1500); // salvamento
await app.close();
({ app, p } = await abrir());
await p.getByRole('button', { name: /Ana/ }).first().click({ timeout: 4000 }).catch(() => {});
await p.waitForTimeout(800);
await p.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2000 }).catch(() => {});
// 0.37: a boas-vindas da primeira abertura fica na frente; Esc pula
await p.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await p.keyboard.press('Escape'); await p.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
if (!(await p.locator('.ppc').count())) await p.getByText('Pipe de compras e aprovações').first().click({ timeout: 6000 }).catch(() => {});
if (out) await p.screenshot({ path: `${out}/app-reabrindo.png` });
await p.waitForTimeout(2500);
r.cardsDepois = await p.locator('.ppc').count();
ok(r.cardsDepois === r.cards, `depois de reabrir: ${r.cardsDepois} cards (antes ${r.cards})`);
await p.locator('.ppc', { hasText: primeiro }).first().dblclick().catch(() => erros.push('card sumiu depois de reabrir'));
const pop2 = p.getByRole('dialog', { name: /^Card / });
await pop2.waitFor({ timeout: 5000 }).catch(() => {});
r.crumbDepois = (await pop2.locator('.ppm-crumb').innerText().catch(() => '')).trim();
ok(r.crumbDepois.includes(destino), `fase não ficou salva: ${r.crumbDepois}`);
r.formulaDepois = await pop2.locator('.ppm-prop', { hasText: 'Dias até o prazo' }).count();
ok(r.formulaDepois === 1, 'propriedade de fórmula não ficou salva');
if (out) await p.screenshot({ path: `${out}/app-reaberto.png` });
await app.close();
fs.rmSync(ud, { recursive: true, force: true });
console.log(JSON.stringify(r));
console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'pipes-app: sem erros');
process.exit(erros.length ? 1 : 0);
