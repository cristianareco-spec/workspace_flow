// 0.41: nada cortado nem espremido na janela mínima do app (1024 px, com os botões do Windows) e em janela menor.
// Olha o topo de cada tela do menu, os filtros e os cards de Espaços, e o minimapa do quadro (não fica embaixo da barra).
// Uso: npm run build && npx vite preview --port 4173 & node tests/janela-estreita-0.41.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:4173';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const nova = async (w, h = 700) => { const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => erros.push(w + ': ' + e.message)); await p.addInitScript(() => { localStorage.setItem('trama.integrar.visto', '1'); localStorage.setItem('trama-leve', 'sempre'); }); return p; };
// A dica dos botões do alto (0.42) é um texto escondido que sai para fora do botão. Ela não é o rótulo dele: fica de fora da medida.
const SEM_DICA = '[data-dica]::after { display: none !important; }';
const cortados = async (p, dir) => { if (!(await p.$('style[data-sem-dica]'))) await p.addStyleTag({ content: SEM_DICA }).then((e) => e.evaluate((x) => x.setAttribute('data-sem-dica', ''))); return p.evaluate((dir) => [...document.querySelectorAll('.page-hd button, .page-hd label, .page-hd h1, .esp-filtros button, .esp-cards .card, .esp-lado')].filter((e) => {
  const r = e.getBoundingClientRect(); if (!r.width) return false;
  const naBeira = r.right > innerWidth - (e.closest('.page-hd') ? dir : 0) + 1 || r.left < 0;
  const espremido = e.matches('button') && (e.scrollWidth > e.clientWidth + 1 || r.height > 44);
  return naBeira || espremido;
}).map((e) => (e.getAttribute('aria-label') || e.textContent).slice(0, 30)), dir); };
const telas = async (w, dir, rotas) => {
  const p = await nova(w);
  for (const rota of rotas) {
    await p.goto(base + rota); await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {}); await p.waitForSelector('.page-hd, h1');
    await p.evaluate((d) => document.documentElement.style.setProperty('--janela-dir', d + 'px'), dir); await p.waitForTimeout(400);
    const c = await cortados(p, dir); ok(!c.length, `${w}px ${rota}: cortado ou espremido: ${c.join(', ')}`);
  }
  await p.close();
};
const quadro = async (w) => {
  const p = await nova(w, 900); await p.goto(base + '/'); await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
  await p.locator('.esp-cards a.card').first().click(); await p.waitForSelector('.react-flow__minimap'); await p.waitForTimeout(700);
  const r = await p.evaluate(() => { const R = (e) => { const r = e?.getBoundingClientRect(); return r && { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const toca = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b; const m = R(document.querySelector('.react-flow__minimap')), z = R(document.querySelector('.zoom-bar')), t = [...document.querySelectorAll('.cv-tools > *, .cv-tools')].map(R);
    return { barra: t.some((x) => toca(m, x) && x.r - x.l < innerWidth - 40), zoom: toca(m, z), tools: t.length }; });
  ok(r.tools > 0 && !r.barra && !r.zoom, `${w}px: minimapa coberto: ${JSON.stringify(r)}`); await p.close();
};
await Promise.all([
  telas(1024, 138, ['/', '/novelos', '/pessoas', '/materiais', '/trilhas', '/ajustes', '/ajuda', '/frota']), telas(820, 0, ['/', '/novelos', '/pessoas', '/materiais', '/trilhas', '/ajustes', '/ajuda', '/frota']),
  (async () => { for (const w of [1240, 1440, 1680]) await quadro(w); })(),
].map((x) => x.catch((e) => erros.push(String(e).slice(0, 300)))));
await b.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') + `\njanela-estreita: ${erros.length} falha(s)` : 'janela-estreita: sem erros'); process.exit(erros.length ? 1 : 0);
