// Gera as imagens do Guia da 0.21 (1600×950) em public/guia. Rodar com o preview no ar.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1600, height: 950 } });
const criar = async (x, y, nome) => {
  await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(300);
  await page.getByText('Criar aqui…').first().click(); await page.waitForTimeout(350);
  await page.locator('.qmenu-busca').fill(nome); await page.waitForTimeout(200);
  await page.keyboard.press('Enter'); await page.waitForTimeout(600);
};
const solta = async () => { await page.keyboard.press('Escape'); await page.mouse.click(1480, 200); await page.waitForTimeout(200); };
await page.goto('http://localhost:4173/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(800);

// Checklist
await criar(620, 300, 'Checklist');
const chk = page.locator('.chkl').first();
await chk.locator('input[aria-label="Adicionar item"]').click();
for (const t of ['Revisar os textos', 'Testar no celular', 'Conferir o pagamento', 'Publicar a versão']) { await page.keyboard.type(t); await page.keyboard.press('Enter'); }
await chk.locator('.chkl-it button').nth(0).click(); await chk.locator('.chkl-it button').nth(2).click(); await page.waitForTimeout(300);
await page.mouse.move(700, 700);
await page.screenshot({ path: 'public/guia/checklist.png' });

// Setas e Conector
await solta();
await criar(1000, 260, 'Etapa'); await page.keyboard.type('Publicar'); await solta();
await criar(1000, 560, 'Decisão'); await page.keyboard.type('Tudo certo?'); await solta();
const centro = async (sel, i) => { const r = await page.locator(sel).nth(i).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
const c1 = await centro('.chkl', 0), e1 = await centro('.el-step', 0), d1 = await centro('.el-decision', 0);
await page.keyboard.press('c'); await page.waitForTimeout(200);
await page.mouse.move(c1.x, c1.y); await page.mouse.down(); await page.mouse.move(d1.x, d1.y, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(300);
await page.mouse.move(d1.x, d1.y); await page.mouse.down(); await page.mouse.move((d1.x + e1.x) / 2 + 60, (d1.y + e1.y) / 2, { steps: 6 }); await page.waitForTimeout(200);
await page.screenshot({ path: 'public/guia/setas.png' });
await page.mouse.move(e1.x, e1.y, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(300);
await page.keyboard.press('v'); await solta();

// Atalhos (o aviso de "Criado" sai da frente antes da foto)
await page.getByText('Criado:', { exact: false }).first().waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
await page.keyboard.press('?'); await page.waitForTimeout(500);
await page.screenshot({ path: 'public/guia/atalhos.png' });
await page.keyboard.press('Escape'); await page.waitForTimeout(300);

// Tema
await page.goto('http://localhost:4173/'); await page.locator('.tpo-tema').waitFor(); await page.waitForTimeout(2600); // a abertura do app sai antes da foto
await page.locator('.tpo-tema').click(); await page.waitForTimeout(1100);
await page.screenshot({ path: 'public/guia/tema.png' });
await page.locator('.tpo-tema').click(); await page.waitForTimeout(1100);
await b.close(); console.log('imagens do guia 0.21 geradas');
