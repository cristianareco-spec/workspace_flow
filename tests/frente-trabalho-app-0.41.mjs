/**
 * A frente "Organizar o trabalho" provada no app de verdade (0.41): quadro, tarefa com dono e situação, lista ligada, base do
 * Notion e WhatsApp no mesmo quadro. Depois o app fecha, abre de novo e tudo continua lá. Notion e WhatsApp são de mentira.
 * Uso: npm run build && xvfb-run -a node tests/frente-trabalho-app-0.41.mjs [pasta para fotos]
 */
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), pasta = process.argv[2];
const erros = [], ok = (c, m) => { if (!c) erros.push(m); }, espera = (ms) => new Promise((r) => setTimeout(r, ms)), T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-trabalho-')); let app, page;
const foto = async (n) => { if (pasta) { await espera(500); execFileSync('import', ['-window', 'root', `${pasta}/${n}.png`]); } };
async function abrir() {
  app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + path.join(T, 'dados')], timeout: 40000, env: { ...process.env, HOME: T } }); page = await app.firstWindow(); page.setDefaultTimeout(9000); page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await app.evaluate(({ session, BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1440, 900); globalThis.__notion = [];
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } }), t = (x) => [{ plain_text: x }];
    const linha = (i, n, s, q) => ({ id: `l${i}`, url: 'https://www.notion.so/l' + i, properties: { Nome: { type: 'title', title: t(n) }, Situação: { type: 'status', status: { name: s } }, Responsável: { type: 'people', people: [{ name: q }] } } });
    const responde = async (r) => {
      const u = new URL(r.url); if (u.hostname === 'web.whatsapp.com') return new Response('<!doctype html><meta charset="utf-8"><title>(2) WhatsApp</title><h1>Conversas de mentira</h1>', { headers: { 'content-type': 'text/html' } });
      if (u.hostname !== 'api.notion.com') return new Response('fora do teste', { status: 502 });
      const chave = r.headers.get('authorization') || ''; globalThis.__notion.push(`${r.method} ${u.pathname}`); if (!/ntn_CertaCertaCertaCerta1234/.test(chave)) return json({ message: 'unauthorized' }, 401);
      if (u.pathname.endsWith('/users/me')) return json({ name: 'Trama', bot: { workspace_name: 'Loja da Ana' } });
      if (u.pathname.endsWith('/search')) return json({ results: [{ id: 'a'.repeat(32), url: 'https://www.notion.so/base', title: t('Pedidos da semana') }] });
      if (u.pathname.endsWith('/query')) return json({ has_more: false, results: [linha(1, 'Convite da Júlia', 'Em produção', 'Ana'), linha(2, 'Caderno do Pedro', 'Entregue', 'Bruno'), linha(3, 'Adesivo da padaria', 'Em produção', 'Ana')] });
      return json({ title: t('Pedidos da semana'), url: 'https://www.notion.so/base', properties: { Nome: { type: 'title' }, Situação: { type: 'status', status: { options: [{ name: 'Em produção', color: 'yellow' }, { name: 'Entregue', color: 'green' }] } }, Responsável: { type: 'people' } } });
    };
    for (const s of [session.defaultSession, session.fromPartition('persist:trama-conversas'), session.fromPartition('persist:trama-navegador')]) s.protocol.handle('https', responde);
    const de = session.fromPartition; session.fromPartition = (p, o) => { const s = de.call(session, p, o); if (!/^persist:trama-(conversas|navegador)$/.test(p) && !s.protocol.isProtocolHandled('https')) s.protocol.handle('https', responde); return s; };
  });
}
const fechar = async () => { const a = app; let foi = false; await Promise.race([a.close().catch(() => {}).then(() => { foi = true; }), espera(8000)]); if (!foi) { erros.push('o app não fechou em 8 s'); a.process().kill('SIGKILL'); } };
const criar = async (nome) => { await page.keyboard.press('Escape'); await page.locator('.react-flow__pane').click({ position: { x: 700, y: 60 } }).catch(() => {}); await page.keyboard.press('/'); await espera(350); await page.keyboard.type(nome); await espera(300); await page.keyboard.press('Enter'); await espera(900); };
const no = (sel) => page.locator(`.react-flow__node${sel}`);
try {
  await abrir(); await page.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.locator('[data-caminho="trabalho"]').click(); await espera(700); await page.getByRole('button', { name: 'Continuar depois' }).click(); await espera(500);
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await no('').first().waitFor({ timeout: 2500 }).catch(() => {}); await espera(700);
  // uma tarefa com nome, dono e situação
  await criar('etapa'); await page.getByLabel('Título da etapa').fill('Fechar pedidos da semana'); await page.keyboard.press('Enter'); await page.getByRole('combobox', { name: 'Status' }).or(page.getByLabel('Status')).first().click(); await page.getByRole('option', { name: 'Em revisão' }).click(); await espera(400);
  ok(await no(':has(.el-step .status-dot.review)').count() === 1, 'a etapa não ficou "Em revisão"');
  // uma lista ligada a ela, puxando o fio
  const b = await no(':has(.el-step)').boundingBox(); await no(':has(.el-step)').click(); const pega = no(':has(.el-step)').locator('.react-flow__handle-bottom, .react-flow__handle[data-handlepos="bottom"]').first(), h = await pega.boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(b.x + 60, b.y + b.height + 90, { steps: 8 }); await page.mouse.move(b.x + 60, b.y + b.height + 150, { steps: 6 }); await page.mouse.up(); await espera(500); await page.keyboard.type('lista'); await espera(300); await page.keyboard.press('Enter'); await espera(900);
  ok(await no(':has(.el-checklist), [class*="checklist"]').count() >= 1 || await page.locator('.react-flow__node-checklist').count() === 1, 'a lista não nasceu'); ok(await page.locator('.react-flow__edge').count() === 1, 'a lista devia nascer ligada à etapa: ' + await page.locator('.react-flow__edge').count());
  // a base do Notion: chave errada é recusada, a certa traz a tabela
  await criar('base do notion'); const nt = page.locator('.nt-box').first(); await nt.waitFor(); const chave = nt.getByLabel('Chave da integração do Notion');
  await chave.fill('ntn_ErradaErradaErradaErrada99'); await nt.getByRole('button', { name: 'Conectar', exact: true }).click(); await nt.locator('.nt-err').waitFor(); ok(await chave.isVisible(), 'chave errada não pode aparecer como conectada');
  await chave.fill('ntn_CertaCertaCertaCerta1234'); await nt.getByRole('button', { name: 'Conectar', exact: true }).click(); await nt.locator('.nt-db', { hasText: 'Pedidos da semana' }).click(); await nt.getByText('Convite da Júlia').first().waitFor(); ok((await nt.innerText()).includes('Adesivo da padaria'), 'a tabela do Notion veio incompleta');
  // o WhatsApp como card, no mesmo quadro
  await criar('whatsapp'); await espera(1500); const zap = await app.evaluate(({ webContents }) => webContents.getAllWebContents().filter((w) => w.getURL().includes('whatsapp')).map((w) => w.getTitle())); ok(zap.length >= 1 && /WhatsApp/.test(zap[0]), 'o WhatsApp não abriu dentro do quadro: ' + JSON.stringify(zap));
  await page.locator('.react-flow__pane').click({ position: { x: 480, y: 420 } }); await page.keyboard.press('Shift+1'); await espera(1200); await foto('1-quadro'); const antes = await no('').count(); await espera(700);
  await fechar(); await espera(700);

  await abrir(); await espera(1500); if (await page.getByPlaceholder('Sua senha').count()) erros.push('pediu senha sem ter senha'); await page.getByText('Entrar', { exact: true }).first().click({ timeout: 1500 }).catch(() => {});
  if (!await no('').count()) { await page.locator('main a, main [role="link"], main .card').filter({ hasText: 'Dev e software' }).or(page.locator('[class*="space"], [class*="esp"]').filter({ hasText: 'Dev e software' })).last().click({ timeout: 4000 }).catch(() => {}); await espera(1800); }
  if (!await no('').count()) { await foto('erro-reabrir'); erros.push('depois de abrir de novo não achei o quadro: ' + (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 400)); }
  else { await page.keyboard.press('Shift+1'); await espera(1500); const tudo = await page.evaluate(() => document.querySelector('.react-flow').innerText); ok(await no('').count() === antes, `sumiu card: ${antes} antes, ${await no('').count()} depois`); ok(tudo.includes('Fechar pedidos da semana'), 'o nome da tarefa não ficou guardado'); ok(await no(':has(.el-step .status-dot.review)').count() === 1, 'a situação da tarefa não ficou guardada'); ok(await page.locator('.react-flow__edge').count() === 1, 'o fio não ficou guardado'); ok(tudo.includes('Convite da Júlia'), 'a tabela do Notion não ficou guardada');
    const notion = await page.evaluate(() => window.trama.notion.status()); ok(notion.token && notion.workspace === 'Loja da Ana', 'o Notion devia continuar ligado: ' + JSON.stringify(notion)); await foto('2-de-novo'); }
  ok(!fs.readFileSync(path.join(T, 'dados', fs.readdirSync(path.join(T, 'dados')).find((f) => /state.*json$|trama.*json$/.test(f)) || 'x'), { encoding: 'utf8', flag: 'a+' }).includes('ntn_Certa'), 'a chave do Notion apareceu no arquivo do quadro');
} catch (e) { erros.push(String(e.message).split('\n').slice(0, 4).join(' | ')); await foto('erro').catch(() => {}); }
await fechar(); fs.rmSync(T, { recursive: true, force: true, maxRetries: 3 }); console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
