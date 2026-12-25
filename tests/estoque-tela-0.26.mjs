// Estoque na cena, na tela (0.26): card lê a quantidade de uma checklist do quadro; estúdio edita e redesenha.
// Uso: npm run build && npx vite preview --port 4173 & node tests/estoque-tela-0.26.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { aceitarPerguntas } from './apoio/pergunta.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const pacote = { formato: 'trama-espaco', versao: 2, exportadoEm: '2026-12-19T10:00:00Z', space: { id: 'estoque-teste', name: 'Armazém teste', kind: 'Implantação', meta: 'ARMAZEM', sub: '', thumb: [2] },
  board: { nodes: [
    { id: 'ck', type: 'checklist', position: { x: 0, y: 0 }, data: { title: 'Paletes no corredor A', items: [{ t: 'Palete 1', done: false }, { t: 'Palete 2', done: false }, { t: 'Palete 3', done: true }] } },
    { id: 'cn', type: 'cena', position: { x: 420, y: 0 }, width: 640, height: 460, data: { title: 'Corredor A', style: 'realista', accent: '#F26B1D', labels: 'nomes', plats: [], links: [],
      items: [{ id: 'p1', t: 'palete', x: 0, z: 0, label: 'Corredor A', cap: 4, min: 3, fonte: { conta: 'ck', modo: 'contar' } }] } },
  ], edges: [] } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-estoque-'));
const fixture = path.join(dir, 'armazem.trama.json'); fs.writeFileSync(fixture, JSON.stringify(pacote));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 1600, height: 950 } })).newPage();
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await aceitarPerguntas(page);
const st = () => page.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); return JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state; });
await page.goto('http://localhost:4173/');
const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Importar', exact: true }).click()]); await fc.setFiles(fixture);
await page.waitForURL(/\/espacos\//, { timeout: 15000 }).catch(() => erros.push('a importação não abriu o espaço'));
await page.locator('.cena-img img').first().waitFor({ timeout: 60000 }).catch(() => erros.push('a cena não gerou a imagem'));
await page.waitForTimeout(500);

// 1. O card mostra o número que vem da checklist, com o aviso de repor
let rot = await page.locator('.cena-lab').first().innerText().catch(() => '');
ok(/3 de 4 caixas/.test(rot) && /repor/.test(rot), 'o rótulo devia dizer "3 de 4 caixas · repor": ' + rot);
await page.screenshot({ path: 'shots/estoque-card.png' });
// tira um item da checklist: o card redesenha com o número novo, sem ninguém pedir
const foto0 = await page.locator('.cena-img img').first().getAttribute('src');
const item = page.locator('.react-flow__node-checklist').first();
await item.click({ position: { x: 20, y: 12 } }); await page.keyboard.press('Delete'); await page.waitForTimeout(300);
ok(await page.locator('.react-flow__node-checklist').count() === 0, 'a checklist devia ter sido apagada');
await page.waitForTimeout(1500);
rot = await page.locator('.cena-lab').first().innerText().catch(() => '');
ok(/sem dados/.test(rot), 'com a fonte apagada, o card devia avisar "sem dados" em vez de inventar: ' + rot);
await page.keyboard.press('Control+z'); await page.waitForTimeout(1800);
rot = await page.locator('.cena-lab').first().innerText().catch(() => '');
ok(/3 de 4 caixas/.test(rot), 'desfazer devia trazer o número de volta: ' + rot);
ok(!!foto0, 'a foto da cena devia existir');

// 2. Estúdio: número digitado redesenha a pilha
await page.locator('.cena-el').first().dblclick();
const est = page.getByRole('dialog', { name: 'Estúdio da cena 3D' });
await est.waitFor({ timeout: 10000 }); await page.waitForTimeout(1500);
await est.getByRole('button', { name: 'Caixas', exact: true }).click(); await page.waitForTimeout(700);
ok(await est.getByRole('switch', { name: 'Mostrar estoque' }).count() === 1, 'a peça Caixas devia oferecer estoque');
await est.getByRole('switch', { name: 'Mostrar estoque' }).click(); await page.waitForTimeout(500);
const qtd = est.getByLabel('Quantidade em estoque');
ok(await qtd.count() === 1, 'faltou o campo de quantidade');
const pintura = () => est.locator('canvas').first().evaluate((c) => { const k = document.createElement('canvas'); k.width = 240; k.height = 160; const x = k.getContext('2d'); x.drawImage(c, 0, 0, 240, 160); return Array.from(x.getImageData(0, 0, 240, 160).data); });
await est.getByRole('button', { name: /Animar/ }).click().catch(() => {}); await page.waitForTimeout(300);
await qtd.fill('1'); await page.waitForTimeout(900); const pouco = await pintura();
await qtd.fill('27'); await page.waitForTimeout(900); const muito = await pintura();
let dif = 0; for (let i = 0; i < pouco.length; i += 4) if (Math.abs(pouco[i] - muito[i]) + Math.abs(pouco[i + 1] - muito[i + 1]) + Math.abs(pouco[i + 2] - muito[i + 2]) > 30) dif++;
ok(dif > 40, 'de 1 para 27 caixas o desenho devia mudar: ' + dif);
ok(/27/.test(await est.locator('.sc-estq-agora').innerText()), 'o resumo devia mostrar 27');
await est.getByLabel('Ponto de reposição').fill('30'); await page.waitForTimeout(300);
ok(/Hora de repor/.test(await est.locator('.sc-estq-agora').innerText()), 'abaixo do ponto de reposição devia avisar');
// liga à checklist do quadro
await est.getByLabel('Fonte do estoque').selectOption('ck'); await page.waitForTimeout(600);
ok(/^3\b/.test((await est.locator('.sc-estq-agora').innerText()).trim()), 'ligado à checklist devia mostrar 3: ' + await est.locator('.sc-estq-agora').innerText());
ok(await est.getByLabel('Quantidade em estoque').count() === 0, 'com fonte, o número digitado some');
await page.screenshot({ path: 'shots/estoque-estudio.png' });
const s = await st(); const cena = Object.values(s.boards).flatMap((q) => q.nodes).find((n) => n.type === 'cena');
const nova = cena.data.items.find((i) => i.t === 'caixas');
ok(nova?.fonte?.conta === 'ck' && nova.min === 30, 'o estoque devia ficar guardado na peça: ' + JSON.stringify(nova));
await b.close();
if (erros.length) { console.error('estoque-tela-0.26 FALHOU:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('estoque-tela-0.26: sem erros');
