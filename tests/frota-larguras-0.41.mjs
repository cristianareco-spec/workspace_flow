// Cabeçalhos em larguras de verdade (0.41): nada por cima de nada, na Frota e no quadro, com e sem os botões do Windows.
// Também confere o modo leve e o "menos movimento": nada anda no Workspace da Frota (mudar de cor ou aparecer aos poucos não é andar).
// Uso: npm run build && npx vite preview --port 4173 & node tests/frota-larguras-0.41.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4173', pasta = process.argv[2], erros = [], ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const abrir = async (o) => { const p = await b.newPage(o); p.setDefaultTimeout(6000); p.on('pageerror', (e) => erros.push('erro na página: ' + e)); await p.goto(base + '/'); await p.waitForTimeout(900); await p.keyboard.press('Escape'); return p; };
/** Pares de peças visíveis que se cobrem. */
const cobrem = (p, seletores) => p.evaluate((ss) => {
  const l = ss.flatMap((s) => [...document.querySelectorAll(s)].map((x) => [s + ' ' + (x.textContent ?? '').trim().slice(0, 18), x.getBoundingClientRect(), x])).filter(([, r]) => r.width && r.height), r = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const [a, A, x] = l[i], [c, B, y] = l[j]; if (x.contains(y) || y.contains(x)) continue; const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (w > 1 && h > 1) r.push(`${a} × ${c} (${Math.round(w)} px)`); }
  for (const [a, A] of l) if (A.right > innerWidth + 1 || A.left < -1) r.push(`${a} sai da tela`);
  return r;
}, seletores);
const LARGURAS = [1024, 1152, 1280, 1366, 1440, 1536, 1920];

await Promise.all([
  (async () => {
    const p = await abrir({ viewport: { width: 1440, height: 800 } }); await p.locator('.sb-item', { hasText: 'Frota' }).click(); await p.locator('.fr-quadro').waitFor();
    for (const modo of ['Quadro', 'Workspace']) {
      await p.getByRole('tab', { name: modo }).click(); await p.waitForTimeout(700);
      for (const w of LARGURAS) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(200); const r = await cobrem(p, ['.page-hd h1', '.page-hd .btn', '.page-hd .seg', '.fr-resumo li', '.fr-topo > p', '.fr-exemplo']); ok(!r.length, `Frota, ${modo}, ${w}: ${r.join('; ')}`); if (pasta && w === 1280) await p.screenshot({ path: `${pasta}/larg-frota-${modo}.png` }); }
    }
  })(),
  (async () => {
    const p = await abrir({ viewport: { width: 1440, height: 800 } }); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: 'Começar em branco' }).click(); await p.locator('.cv-header .center').waitFor(); await p.waitForTimeout(600);
    for (const janela of [0, 138]) for (const w of LARGURAS.slice(2)) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate((j) => document.documentElement.style.setProperty('--janela-dir', j + 'px'), janela); await p.waitForTimeout(150); const r = await cobrem(p, ['.cv-header > * > *']); ok(!r.length, `quadro, ${w}, botões do Windows ${janela}: ${r.join('; ')}`); }
  })(),
  // todas as páginas com o ícone no título: o topo não se atropela nem na janela pequena
  (async () => {
    const p = await abrir({ viewport: { width: 1440, height: 800 } });
    for (const pagina of ['Espaços', 'Trilhas', 'Materiais', 'Novelos', 'Pessoas', 'Ajuda', 'Ajustes']) {
      await p.locator('.sb-item', { hasText: pagina }).first().click(); await p.locator('.page-hd .pg-tit').waitFor(); await p.waitForTimeout(500);
      for (const janela of [0, 138]) for (const w of LARGURAS) { await p.setViewportSize({ width: w, height: 800 }); await p.evaluate((j) => document.documentElement.style.setProperty('--janela-dir', j + 'px'), janela); await p.waitForTimeout(50); const r = await cobrem(p, ['.pg-tit > .tit-m', '.page-hd h1', '.page-hd > .row > *']); ok(!r.length, `${pagina}, ${w}, botões do Windows ${janela}: ${r.join('; ')}`); if (pasta && w === 1024 && janela && pagina === 'Espaços') await p.screenshot({ path: `${pasta}/larg-espacos.png` }); }
    }
  })(),
  ...[['modo leve', {}, true], ['menos movimento', { reducedMotion: 'reduce' }, false]].map(async ([nome, o, leve]) => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 }, ...o }); p.setDefaultTimeout(6000); if (leve) await p.addInitScript(() => localStorage.setItem('trama-leve', 'sempre'));
    await p.goto(base + '/'); await p.waitForTimeout(900); await p.keyboard.press('Escape'); await p.locator('.sb-item', { hasText: 'Frota' }).click(); await p.locator('.fr-quadro').waitFor(); await p.getByRole('tab', { name: 'Workspace' }).click(); await p.locator('.tt-tarefa').first().waitFor();
    const correndo = new Set(); for (let i = 0; i < 12; i++) { await p.waitForTimeout(250); for (const n of await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && (a.animationName || /transform|translate|scale|rotate|width|height|left|right|top|bottom|margin|offset|dash/.test((a.transitionProperty ?? 'transform').replace(/^border-.*-color$/, ''))) && Number(a.effect?.getComputedTiming().duration) > 20 && a.effect.target?.closest('.fr-pg')).map((a) => `${a.animationName ?? a.transitionProperty} em ${a.effect.target.className?.baseVal ?? a.effect.target.className}`))) correndo.add(n); }
    ok(!correndo.size, `${nome}: ainda anda ${[...correndo].slice(0, 5).join('; ')}`); ok(await p.locator('.tt-tarefa .fr-cartao').first().evaluate((x) => Number(getComputedStyle(x.closest('.react-flow__node')).opacity) === 1 && x.getBoundingClientRect().width > 20), `${nome}: os cartões aparecem`);
  }),
]);
await b.close(); console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
