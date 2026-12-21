// Tabela com 500 cards (0.34): abre, desenha 100 linhas por vez com "Mostrar mais", a soma conta todos,
// e mede abrir, tecla na busca e edição na linha (os tempos são impressos; o limite é folgado, para pegar travamento).
// Uso: npm run build && npx vite preview --port 4173 &  node tests/pipes-tabela-grande-0.34.mjs
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const S = mkdtempSync(join(tmpdir(), 'trama-grande-')) + '/';
const fases = ['Entrada', 'Triagem', 'Em andamento', 'Revisão', 'Concluído'];
let csv = 'Título;Fase;Responsáveis;Vencimento;Etiquetas;Valor;Origem;Prioridade;Cidade\n';
for (let i = 0; i < 500; i++) csv += `Card ${i};${fases[i % 5]};Ana;${String(1 + (i % 28)).padStart(2, '0')}/01/2027;front,back;R$ ${100 + i},00;Site;${['Alta', 'Média', 'Baixa'][i % 3]};Cidade ${i % 17}\n`;
writeFileSync(S + 'grande.csv', csv);
const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1600, height: 950 } })).newPage();
const erros = []; p.on('pageerror', (e) => erros.push(e.message));
await p.goto('http://localhost:4173/'); await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await p.waitForTimeout(800);
await p.getByRole('button', { name: /^Importar pipe/ }).click();
const jan = p.getByRole('dialog', { name: 'Importar cards' });
const [fc] = await Promise.all([p.waitForEvent('filechooser'), jan.getByRole('button', { name: /Arquivo CSV/ }).click()]);
await fc.setFiles(S + 'grande.csv'); await jan.locator('.ppi-origem').waitFor();
let t = Date.now(); await jan.getByRole('button', { name: /Importar 500 cards/ }).click(); await p.waitForSelector('.ppj', { state: 'detached' }); await p.waitForTimeout(100);
const tImport = Date.now() - t;
await p.getByRole('button', { name: 'Ajustar à tela' }).first().click(); await p.waitForTimeout(800);
const f = p.locator('.pipe-el').first();
await f.getByRole('button', { name: 'Configurar fase' }).dispatchEvent('click'); await p.waitForTimeout(300);
t = Date.now(); await f.getByRole('button', { name: /Ver em tabela/ }).dispatchEvent('click'); await p.locator('.ppj tbody tr').first().waitFor(); const tAbrir = Date.now() - t;
const linhas = await p.locator('.ppj tbody tr').count();
const ok = (c, m) => { if (!c) erros.push(m); };
ok(linhas === 100, 'devia desenhar 100 linhas primeiro: ' + linhas);
ok(/Mostrando 100 de 500/.test(await p.locator('.ppt-mais').innerText()), 'aviso de "Mostrando 100 de 500"');
const soma = await p.locator('.ppj tfoot .ppt-soma').allInnerTexts();
ok(soma.some((x) => /174\.750,00/.test(x)), 'soma devia contar os 500: ' + soma.join(' '));
await p.getByRole('button', { name: /^Mostrar mais 100/ }).click(); await p.waitForTimeout(300);
ok(await p.locator('.ppj tbody tr').count() === 200, 'Mostrar mais não somou 100');
// digitar na busca: tempo por tecla (até a tela responder)
const busca = p.locator('.ppj input[type="search"], .ppj .ppt-busca input').first();
await busca.click();
const porTecla = [];
for (const ch of 'Card 4') { const t0 = await p.evaluate(() => performance.now()); await p.keyboard.type(ch); const dt = await p.evaluate((t0) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now() - t0)))), t0); porTecla.push(Math.round(dt)); }
await busca.fill(''); await p.waitForTimeout(300);
// editar na linha: muda o estado de uma linha
const sel = p.locator('.ppj tbody tr').nth(3).locator('select.ppt-est');
const t1 = await p.evaluate(() => performance.now()); await sel.selectOption('atencao');
const tEdit = Math.round(await p.evaluate((t0) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now() - t0)))), t1));
ok(Math.max(...porTecla) < 1000 && tEdit < 1500 && tAbrir < 4000, 'tabela travando: ' + JSON.stringify({ tAbrir, porTecla, tEdit }));
console.log(JSON.stringify({ tImport, tAbrir, porTecla, tEdit }));
console.log(erros.length ? `pipes-tabela-grande: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'pipes-tabela-grande: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
