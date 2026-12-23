/** Refaz os prints antigos do guia com o visual da 0.41: ferramentas com logo de verdade, os personagens de pelúcia, o Plantonista e a entrada.
 * Precisa do build em 4173 (os testes dos novelos usam essa porta).
 *   npm run build && npx vite preview --port 4173 & node tests/guia-novelos-0.41.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const base = 'http://localhost:4173', pasta = process.argv[2] || 'public/guia', espera = (ms) => new Promise((r) => setTimeout(r, ms));
const nav = await chromium.launch();

// Conecte suas ferramentas, com a IA já ligada
{
  const { p } = await abrirTela(nav, { montar: (F) => { F.lista = []; }, onde: 'quadro', w: 1440, h: 900 });
  await p.locator('.sb-item', { hasText: 'Integrações' }).click(); await p.locator('.itg-back').waitFor(); await espera(2600);
  await p.screenshot({ path: `${pasta}/integracoes.png` }); await p.context().close();
}
// Plantonista: a ronda pedida na hora
{
  const p = await nav.newPage({ viewport: { width: 1500, height: 950 } }); p.setDefaultTimeout(9000);
  await p.goto(base + '/'); await p.waitForSelector('.abertura', { state: 'detached' }).catch(() => {});
  await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); const d = p.getByRole('dialog', { name: 'Novo espaço' });
  await d.getByRole('button', { name: /Processos e pipes/ }).first().click(); await d.getByText('Ver exemplos prontos').click();
  await d.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click(); await p.locator('.ppc').first().waitFor(); await espera(900);
  await p.goto(base + '/novelos'); await p.getByRole('button', { name: 'Usar o modelo Plantonista' }).click();
  const j = p.getByRole('dialog', { name: 'Criar um novelo' }); await j.getByLabel(/^Nome/).fill('Vigia'); await j.getByRole('button', { name: /Pronto/ }).click(); await j.getByRole('button', { name: 'Criar novelo', exact: true }).click(); await j.waitFor({ state: 'detached' });
  await p.getByRole('button', { name: 'Fazer ronda agora' }).click(); await p.locator('.nv-achado').first().waitFor(); await p.locator('.nv-membro').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await p.mouse.move(900, 940); await p.waitForFunction(() => !document.querySelector('.toast'), null, { timeout: 20000 }); await espera(400);
  await p.screenshot({ path: `${pasta}/plantonista.png` }); await p.close();
}
// Entrar: a equipe do computador e o PIN do dono
{
  const p = await nav.newPage({ viewport: { width: 760, height: 780 } }); p.setDefaultTimeout(9000);
  await p.addInitScript(() => {
    const parte = (path) => new Proxy(function () {}, {
      get(_t, k) { if (k === 'then') return undefined; if (path === '' && k === 'desktop') return true; if (path === '' && k === 'platform') return 'win32'; return parte(path ? `${path}.${String(k)}` : String(k)); },
      apply() { const ultima = path.split('.').pop(); if (/^on[A-Z]/.test(ultima)) return () => {}; if (/\.(write|resize|save)$/.test(path)) return undefined; return Promise.resolve(null); },
    });
    window.trama = parte('');
  });
  await p.goto(base + '/'); await p.getByPlaceholder('Como você quer ser chamado').fill('Larissa'); await p.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await p.getByRole('button', { name: 'Continuar depois' }).click(); await espera(500);
  await p.setViewportSize({ width: 1440, height: 900 }); await p.evaluate(() => { history.pushState({}, '', '/pessoas'); dispatchEvent(new PopStateEvent('popstate')); });
  for (const n of ['Ana', 'Bruno', 'Renata']) { await p.getByPlaceholder('Nome da pessoa').fill(n); await p.getByRole('button', { name: 'Adicionar' }).click(); await espera(150); }
  await p.getByLabel('Papel de Bruno').selectOption('leitor'); await p.getByRole('button', { name: 'Criar PIN' }).first().click(); await p.getByLabel('Novo PIN').fill('1234'); await p.getByRole('button', { name: 'Salvar' }).click(); await espera(400);
  await p.getByRole('button', { name: 'Sair' }).click(); await p.setViewportSize({ width: 760, height: 780 }); await p.getByRole('button', { name: 'Entrar como Larissa' }).click(); await p.getByLabel('PIN').waitFor(); await espera(1500);
  await p.screenshot({ path: `${pasta}/entrar.png` }); await p.close();
}
await nav.close();

// A página, o criador e a entrega da equipe saem dos próprios testes, que montam tudo com os motores simulados
const tmp = mkdtempSync(join(tmpdir(), 'trama-guia-')), roda = (t) => new Promise((ok, ruim) => execFile(process.execPath, [fileURLToPath(new URL(t, import.meta.url)), tmp], { env: { ...process.env, GUIA: '1' }, timeout: 170000 }, (e, o) => (e ? ruim(new Error(`${t}: ${String(o).slice(-400)}`)) : ok())));
await Promise.all([roda('./novelos-tela-0.35.mjs'), roda('./novelos-equipe-tela-0.36.mjs')]);
for (const [de, para] of [['novelos-01-pagina', 'novelos'], ['novelos-02-criar', 'novelos-criar'], ['equipe-06-perto', 'novelos-equipe']]) copyFileSync(join(tmp, `${de}.png`), `${pasta}/${para}.png`);
rmSync(tmp, { recursive: true, force: true }); console.log('guia-novelos: 6 prints'); process.exit(0);
