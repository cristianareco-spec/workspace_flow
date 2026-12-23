// Achados do teste de dev (0.27) que dá para conferir no navegador:
// card criado na borda aparece inteiro, terminal se arrasta pelo cabeçalho, Projeto ao vivo sem pasta só pede a pasta.
// Rodar com o preview no ar: npm run build && npx vite preview --port 4173
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1500, height: 900 } });
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
page.on('pageerror', (e) => erros.push('erro na página: ' + e.message));
const criar = async (x, y, nome) => {
  await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(300);
  await page.getByText('Criar aqui…').first().click(); await page.waitForTimeout(350);
  await page.locator('.qmenu .qm-i', { hasText: nome }).first().click(); await page.waitForTimeout(900);
};
await page.goto('http://localhost:4173/'); await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.waitForTimeout(400);
await page.getByRole('button', { name: /em branco/i }).first().click().catch(() => {}); await page.waitForTimeout(300);
const campo = page.getByPlaceholder(/nome/i).first(); if (await campo.count()) await campo.fill('Dev 0.27');
await page.locator('.dialog').getByRole('button', { name: /^Criar/ }).last().click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(1200); // só na janela: a barra do quadro também tem um botão Criar
ok(await page.locator('.react-flow').count() === 1, 'devia estar no quadro: ' + page.url());

// 1. Terminal criado colado na borda direita aparece inteiro
await criar(1440, 300, 'Terminal');
const term = page.locator('.react-flow__node:has(.term-box)').first();
let r = await term.boundingBox();
ok(!!r && r.x + r.width <= 1500 && r.x >= 0, 'o terminal devia caber inteiro na tela: ' + JSON.stringify(r));
await page.screenshot({ path: 'shots/dev27-terminal.png' });

// 2. Arrastar pelo cabeçalho move o card; o seletor de programa continua funcionando
const bar = await term.locator('.term-t').boundingBox();
await page.mouse.move(bar.x + 20, bar.y + 8); await page.mouse.down(); await page.mouse.move(bar.x - 180, bar.y + 120, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(300);
const r2 = await term.boundingBox();
ok(!!r2 && r2.x < r.x - 100 && r2.y > r.y + 60, 'arrastar pelo cabeçalho devia mover o terminal: ' + JSON.stringify([r, r2]));
await term.getByLabel('Programa do terminal').selectOption({ index: 1 }); await page.waitForTimeout(200);
const r3 = await term.boundingBox();
ok(Math.abs(r3.x - r2.x) < 3, 'trocar o programa não devia mover o card');

// 3. Projeto ao vivo sem pasta no quadro: só oferece escolher a pasta (com pasta, herda e já acompanha: só no app)
await page.keyboard.press('Escape');
await criar(300, 600, 'Projeto ao vivo');
const vivo = page.locator('.react-flow__node:has(.live-box)').first();
ok(await vivo.getByRole('button', { name: 'Escolher pasta' }).count() === 1 && await vivo.getByRole('button', { name: 'Acompanhar' }).count() === 0, 'sem pasta só devia oferecer Escolher pasta');
await b.close();
if (erros.length) { console.error('dev-0.27 FALHOU:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('dev-0.27: sem erros');
