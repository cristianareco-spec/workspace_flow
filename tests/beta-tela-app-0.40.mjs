// 0.40.1, no app de verdade (com os botões da janela por cima, à direita):
// - a barra do quadro não põe nada por cima de outra coisa, larga ou estreita;
// - o painel de Comentários de uma tela começa abaixo dos botões da janela;
// - Novelos com a equipe vazia: passos numa faixa e modelos na largura toda.
// Uso: npm run build && xvfb-run -a node tests/beta-tela-app-0.40.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-beta40-'));
const foto = async (page, n) => { if (pasta) await page.screenshot({ path: path.join(pasta, n + '.png') }); };
const ir = (page, rota) => page.evaluate((r) => { history.pushState({}, '', '#' + r); window.dispatchEvent(new PopStateEvent('popstate')); }, rota);
const tamanho = (app, w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]);
/** Caixas que se cruzam dentro da barra do quadro (filhos diretos dos três grupos). */
const cruzados = (page) => page.evaluate(() => {
  const hd = document.querySelector('.cv-header');
  if (!hd) return ['sem barra'];
  const itens = [...hd.children].flatMap((g) => [...g.children]).filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  const r = itens.map((e) => ({ e, b: e.getBoundingClientRect() })).filter((x) => x.b.width > 0);
  const out = [];
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
    const a = r[i].b, b = r[j].b;
    if (r[i].e.contains(r[j].e) || r[j].e.contains(r[i].e)) continue;
    if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${r[i].e.textContent?.trim().slice(0, 14) || r[i].e.className} x ${r[j].e.textContent?.trim().slice(0, 14) || r[j].e.className}`);
  }
  // nada clicável embaixo dos botões da janela
  const wco = navigator.windowControlsOverlay?.getTitlebarAreaRect?.();
  if (wco && wco.width) for (const x of r) if (x.b.right > wco.right + 1 && x.b.top < wco.bottom) out.push('embaixo dos botões da janela: ' + (x.e.textContent?.trim().slice(0, 14) || x.e.className));
  return out;
});
try {
  const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
  const page = await app.firstWindow();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await tamanho(app, 1500, 900);
  await page.getByPlaceholder('Como você quer ser chamado').fill('Beta Teste');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  // 0.40.1: "Conecte suas ferramentas" só abre depois das boas-vindas; fecha também.
  await page.waitForSelector('.itg-back', { timeout: 3000 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.itg-back', { state: 'detached', timeout: 5000 }); }).catch(() => {});

  // Novelos com a equipe vazia
  await ir(page, '/novelos'); await page.waitForSelector('.nv-comece');
  const nv = await page.evaluate(() => {
    const g = document.querySelector('.nv-pg > .nv-oficios')?.getBoundingClientRect();
    const pg = document.querySelector('.nv-pg')?.getBoundingClientRect();
    const passos = [...document.querySelectorAll('.nv-comece li')].map((l) => Math.round(l.getBoundingClientRect().top));
    const txt = [...document.querySelectorAll('.nv-motor-txt small')].map((s) => s.textContent);
    return { larguraGaleria: g && pg ? g.width / pg.width : 0, passos, lado: !!document.querySelector('.nv-lado'), txt };
  });
  ok(nv.larguraGaleria > 0.9, 'os modelos deviam ocupar a largura toda: ' + nv.larguraGaleria);
  ok(nv.passos.length === 3 && new Set(nv.passos).size === 1, 'os três passos deviam ficar numa linha: ' + nv.passos);
  ok(!nv.lado, 'com a equipe vazia não tem coluna lateral');
  ok(!nv.txt.some((t) => /resta 0%.*renovou/.test(t)), 'apareceu "resta 0% · já renovou"');
  await foto(page, 'novelos-vazio');

  // Comentários de uma tela, abaixo dos botões da janela
  await ir(page, '/pessoas'); await page.waitForTimeout(600);
  // Pessoas: colunas alinhadas, cabeçalho e a linha de cada pessoa com as mesmas colunas
  await page.getByLabel('Nome da pessoa').fill('Ana Teste'); await page.getByRole('button', { name: 'Adicionar' }).click(); await page.waitForTimeout(400);
  const col = await page.evaluate(() => [...document.querySelectorAll('.pes-row')].map((r) => [...r.children].map((c) => Math.round(c.getBoundingClientRect().left))));
  ok(col.length === 3 && col.every((c) => JSON.stringify(c) === JSON.stringify(col[0])), 'colunas da equipe desalinhadas: ' + JSON.stringify(col));
  ok(await page.locator('.pes-papel-c').count() === 4, 'os quatro papéis deviam aparecer em cartões');
  await foto(page, 'pessoas');
  await page.getByRole('button', { name: 'Comentários desta tela' }).click(); await page.waitForTimeout(500);
  const cm = await page.evaluate(() => {
    const p = document.querySelector('.cm-painel.pagina')?.getBoundingClientRect();
    const wco = navigator.windowControlsOverlay?.getTitlebarAreaRect?.();
    return { topo: p?.top, alt: wco?.height ?? 0, visivel: !!navigator.windowControlsOverlay?.visible };
  });
  ok(cm.topo != null && cm.topo >= (cm.visivel ? cm.alt : 0) + 4, `o painel de comentários começa embaixo dos botões da janela: topo ${cm.topo}, botões ${cm.alt}`);
  await foto(page, 'comentarios-pagina');
  await page.keyboard.press('Escape');

  // Barra do quadro, larga e estreita
  await ir(page, '/'); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
  const dlg = page.getByRole('dialog', { name: 'Novo espaço' });
  await dlg.getByRole('button').filter({ hasText: /Outro|Em branco|Geral/ }).first().click().catch(() => {});
  await dlg.getByRole('button', { name: /Começar em branco/ }).first().click();
  await page.waitForSelector('.cv-header'); await page.waitForTimeout(800);
  for (const w of [1600, 1280, 1100]) {
    await tamanho(app, w, 860); await page.waitForTimeout(400);
    const c = await cruzados(page);
    ok(!c.length, `barra do quadro com ${w}px: ${c.join('; ')}`);
    await foto(page, `barra-quadro-${w}`);
  }
  await app.close();
} catch (e) { erros.push(String(e).slice(0, 400)); }
console.log(erros.length ? '- ' + erros.join('\n- ') + `\nbeta-tela-app-0.40: ${erros.length} falha(s)` : 'beta-tela-app-0.40: sem erros');
process.exit(erros.length ? 1 : 0);
