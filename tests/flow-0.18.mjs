// Interface 0.18: barra lateral, abas de espaços, menu do botão direito, Configurar card,
// chat flutuante, integrações, CRM de vendas, Meu dia e Direção de arte.
// Uso: npm run build && npx vite preview --port 4173 & node tests/flow-0.18.mjs [pasta]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DSF || 1) });
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
const r = {};
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const fromModel = async (name) => {
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
  await page.locator('.ns-area', { hasText: 'Vendas e criação' }).click();
  await page.waitForTimeout(300);
  await page.locator('.ns-dlg').getByText(name, { exact: true }).first().click();
  await page.waitForTimeout(400);
  const btn = page.locator('.ns-dlg').getByRole('button', { name: /Criar|Usar|Começar com/ }).last();
  if (await btn.count()) await btn.click().catch(() => {});
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Recolher painel' }).click({ timeout: 1000 }).catch(() => {});
  await page.keyboard.press('Escape');
  await page.mouse.click(1380, 140); await page.keyboard.press('Shift+1'); await page.waitForTimeout(1300);
};

// 1. Barra lateral: recolhe e expande.
await page.goto(base + '/'); await page.waitForTimeout(700);
const w0 = (await page.locator('.sb').boundingBox()).width;
await page.locator('.sb-flip').click(); await page.waitForTimeout(500);
const w1 = (await page.locator('.sb').boundingBox()).width;
r.barra = [Math.round(w0), Math.round(w1)];
await shot('f01-barra');
await page.locator('.sb-flip').click(); await page.waitForTimeout(400);

// 2. Integrações pela barra lateral.
await page.locator('.sb-item', { hasText: 'Integrações' }).click(); await page.waitForTimeout(1300);
await shot('f02-integrar');
await page.getByRole('button', { name: /HubSpot/ }).click(); await page.waitForTimeout(600);
r.permissao = await page.locator('.itg-permit h3').innerText();
await shot('f03-permitir');
await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(900);
r.integrarFechou = (await page.locator('.itg').count()) === 0;

// 3. Modelos de vendas e criação (abre três abas).
await fromModel('CRM de vendas');
r.crmKpis = await page.locator('.nt-kpis').count();
await shot('f04-crm');
await fromModel('Meu dia (tarefas, hábitos e calendário)');
r.dia = { agenda: await page.locator('.wg-agenda').count(), habito: await page.locator('.wg-habito').count(), mes: await page.locator('.wg-mes').count() };
await shot('f05-meu-dia');
await fromModel('Direção de arte e criação');
r.arte = await page.locator('.react-flow__node').count();
await shot('f06-criacao');

// 4. Abas: Ctrl+Tab troca, Ctrl+W fecha.
r.abas = await page.locator('.sp-tab').count();
const u0 = page.url();
await page.keyboard.press('Control+Tab'); await page.waitForTimeout(700);
r.ctrlTabTrocou = page.url() !== u0;
await shot('f07-abas');
await page.keyboard.press('Control+w'); await page.waitForTimeout(700);
r.abasDepoisDeFechar = await page.locator('.sp-tab').count();

// 5. Botão direito sobre um card e janela Configurar.
await fromModel('CRM de vendas');
const alvo = page.locator('.react-flow__node').filter({ hasText: 'Lead' }).last();
await alvo.click({ button: 'right' }); await page.waitForTimeout(500);
r.menu = await page.locator('[role=menuitem]').count();
await shot('f08-menu');
await page.getByRole('menuitem', { name: /Configurar/ }).click(); await page.waitForTimeout(600);
r.configurar = await page.locator('.cfgp-sec').count();
await shot('f09-configurar');
await page.keyboard.press('Escape'); await page.waitForTimeout(300);

// 6. Funil sem moldura.
await page.goto(base + '/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
await page.getByRole('button', { name: /Marketing/ }).first().click(); await page.waitForTimeout(300);
await page.locator('.ns-dlg').getByText('Funil, metas e orçamento', { exact: false }).first().click(); await page.waitForTimeout(300);
const b2 = page.locator('.ns-dlg').getByRole('button', { name: /Criar|Usar|Começar com/ }).last();
if (await b2.count()) await b2.click().catch(() => {});
await page.waitForTimeout(1500);
await page.getByRole('button', { name: 'Recolher painel' }).click({ timeout: 1000 }).catch(() => {});
await page.keyboard.press('Escape'); await page.mouse.click(1380, 140); await page.keyboard.press('Shift+1'); await page.waitForTimeout(1300);
r.funilFundo = await page.locator('.wg-funil').first().evaluate((el) => getComputedStyle(el).backgroundColor);
await shot('f10-funil');

// 7. Chat flutuante: abre, expande.
await page.keyboard.press('Control+j'); await page.waitForTimeout(700);
const c0 = await page.locator('.chat-dock').boundingBox();
await shot('f11-chat');
await page.getByRole('button', { name: 'Expandir a janela' }).click(); await page.waitForTimeout(700);
const c1 = await page.locator('.chat-dock').boundingBox();
r.chat = { flutua: c0.x > 700 && c0.y > 60, cresceu: c1.width > c0.width };
await shot('f12-chat-grande');

console.log(JSON.stringify({ errors, ...r }, null, 1));
await browser.close();
process.exit(errors.length ? 1 : 0);
