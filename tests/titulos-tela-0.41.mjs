// Regra do dono na tela (0.41): cada título com conteúdo embaixo aparece com a marca dele, e a marca dá para enxergar.
// Percorre as páginas e as vistas da Frota no claro e no escuro e mede o contraste do ícone (mínimo 3:1, WCAG).
// Uso: npm run build && npx vite preview --port 4173 & node tests/titulos-tela-0.41.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4173', pasta = process.argv[2], erros = [], ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch(); let vistos = 0;
const medir = (p) => p.evaluate(() => {
  const cor = (s) => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = s; x.fillRect(0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const sobre = (a, f) => [0, 1, 2].map((i) => a[i] * a[3] + f[i] * (1 - a[3])), fundo = (el) => { const l = []; for (let e = el; e; e = e.parentElement) l.push(cor(getComputedStyle(e).backgroundColor)); return l.reverse().reduce((f, a) => sobre(a, f), [255, 255, 255]); };
  const luz = (c) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, razao = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const visivel = (x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden'; };
  const onde = document.querySelectorAll('.page-hd h1, .fr-pg :is(h2, h3, h4, dt), .fr-painel :is(h2, h3, h4, dt), .jn :is(h2, h3, h4, dt)'), r = [];
  for (const t of onde) {
    if (!visivel(t)) continue; const nome = t.textContent.trim().slice(0, 30), m = t.tagName === 'H1' ? t.closest('.pg-tit')?.querySelector('.tit-m') : t.closest('.tit')?.querySelector('.tit-m') ?? (t.classList.contains('rot') ? t.querySelector('svg') : null);
    if (!m || !visivel(m)) { r.push({ nome, falta: true }); continue; }
    const svg = m.matches('svg') ? m : m.querySelector('svg, img'); if (!svg) { r.push({ nome, falta: true }); continue; }
    // logo de agente traz a própria cor: só os ícones de traço são medidos
    r.push({ nome, contraste: svg.classList.contains('ic') ? razao(sobre(cor(getComputedStyle(svg).color), fundo(m)), fundo(m)) : null });
  }
  return r;
});
await Promise.all(['light', 'dark'].map(async (tema) => {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.setDefaultTimeout(6000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  await p.goto(base + '/'); await p.waitForTimeout(900); await p.keyboard.press('Escape'); await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema); await p.addStyleTag({ content: '*, *::before { transition: none !important }' });
  const conferir = async (vista, minimo) => { const l = await medir(p); vistos += l.length; ok(l.length >= minimo, `${tema}, ${vista}: só ${l.length} títulos na tela`); for (const x of l) { if (x.falta) erros.push(`${tema}, ${vista}: “${x.nome}” sem marca`); else if (x.contraste !== null && x.contraste < 3) erros.push(`${tema}, ${vista}: “${x.nome}” com ícone apagado (${x.contraste.toFixed(1)}:1)`); } if (pasta && await p.locator('.fr-pg').count()) await p.screenshot({ path: `${pasta}/tit-${tema}-${vista.replace(/\W+/g, '-')}.png`, timeout: 15000 }); };
  for (const n of ['Espaços', 'Trilhas', 'Materiais', 'Novelos', 'Pessoas', 'Ajuda', 'Ajustes', 'Frota']) { await p.locator('.sb-item', { hasText: n }).first().click(); await p.locator('.page-hd .pg-tit').waitFor(); await p.waitForTimeout(450); await conferir(n, n === 'Frota' ? 5 : 1); }
  await p.locator('.fr-col .fr-cartao').last().click(); await p.locator('.fr-painel').waitFor(); await p.waitForTimeout(400); await conferir('painel', 10); await p.keyboard.press('Escape');
  await p.getByRole('tab', { name: 'Workspace' }).click(); await p.locator('.tt-projeto').waitFor(); await p.waitForTimeout(2600); await conferir('teia', 2);
  await p.locator('.tt-tarefa .fr-cartao .fr-titulo').first().click(); await p.locator('.tt-aberto').waitFor(); await p.waitForTimeout(700); await conferir('aberta aqui', 6);
  await p.locator('.tt-aberto button[aria-label="Ver por dentro"]').click(); await p.locator('.dt-passo').first().waitFor(); await p.waitForTimeout(2200); await conferir('tarefa por dentro', 4);
  await p.locator('.dt-passo').nth(1).click(); await p.locator('.jn').waitFor(); await p.waitForTimeout(500); await conferir('passo', 6);
  await p.goBack(); await p.locator('.tt-projeto').waitFor(); while (await p.locator('.jn').count()) { const n = await p.locator('.jn').count(); await p.locator('.jn [aria-label="Fechar janela"]').last().click(); await p.waitForFunction((k) => document.querySelectorAll('.jn').length < k, n); }
  await p.locator('.tt-projeto').getByRole('button', { name: 'Ver por dentro' }).click(); await p.locator('.dt-num').waitFor(); await p.waitForTimeout(2200); await conferir('projeto por dentro', 5);
}));
await b.close(); console.log(JSON.stringify({ titulos: vistos, erros }, null, 1)); process.exit(erros.length ? 1 : 0);
