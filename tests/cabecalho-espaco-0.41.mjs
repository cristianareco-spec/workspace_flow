/**
 * O cabeçalho do espaço cabe na menor janela do app (1024 px), também com os botões da janela do Windows (138 px à direita):
 * nada em cima de nada, o nome do espaço inteiro, nenhum botão vazio e as janelinhas dos botões abrindo onde dá para ver.
 *   npm run build && npx vite preview --port 4173 &   →   node tests/cabecalho-espaco-0.41.mjs [pasta das fotos]
 */
import { createRequire } from 'node:module';
const { chromium, espera } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const pasta = process.argv[2], BASE = process.env.BASE || 'http://localhost:4173', erros = [], ok = (v, o) => { if (!v) erros.push(o); }, nav = await chromium.launch();
await Promise.all([[1024, 640, 0], [1024, 640, 138], [1280, 800, 138], [1440, 900, 0]].map(async ([w, h, win]) => {
  const p = await nav.newPage({ viewport: { width: w, height: h } }), n = `${w}${win ? ' com os botões do Windows' : ''}`; p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push(`${n}: ${e.message}`));
  try {
    await p.goto(BASE + '/'); await p.locator('.sb-item').first().waitFor(); await espera(500); await p.keyboard.press('Escape'); await p.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await p.getByRole('button', { name: /Criar espaço|Começar do zero|em branco|Quadro livre/i }).first().click(); await p.locator('.cv-header').waitFor(); await espera(900);
    if (win) await p.evaluate((x) => document.documentElement.style.setProperty('--janela-dir', x + 'px'), win); await espera(250);
    const r = await p.evaluate((fim) => {
      const c = document.querySelector('.cv-header'), tudo = [...c.querySelectorAll('button, a, .health, .av-stack')].map((e) => { const b = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.innerText).replace(/\s+/g, ' ').slice(0, 24), l: b.left, r: b.right }; }).filter((x) => x.r > x.l), bate = [];
      tudo.forEach((a, i) => tudo.slice(i + 1).forEach((b) => { if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && !(a.l <= b.l && a.r >= b.r) && !(b.l <= a.l && b.r >= a.r)) bate.push(`${a.t} × ${b.t}`); }));
      const nome = c.querySelector('.sp-tab.on'), txt = [...nome.querySelectorAll('*')].find((e) => /Novo espaço/.test(e.textContent) && !e.children.length) ?? nome;
      return { bate, fora: tudo.filter((x) => x.r > innerWidth - fim).map((x) => x.t), cortado: txt.scrollWidth > txt.clientWidth + 1, semNome: [...c.querySelectorAll('button')].filter((b) => !(b.getAttribute('aria-label') || b.title || b.innerText.trim())).length,
        // dois consertos de janela estreita, um escondendo o texto e o outro o ícone, deixaram as visões do espaço em branco (junção de 23/12)
        vazios: [...c.querySelectorAll('button, a')].filter((b) => b.getBoundingClientRect().width && !(parseFloat(getComputedStyle(b).fontSize) > 6 && b.innerText.trim()) && ![...b.querySelectorAll('svg, img, canvas, .av')].some((x) => x.getBoundingClientRect().width > 6)).map((b) => b.title || b.getAttribute('aria-label') || b.textContent) };
    }, win);
    ok(!r.bate.length, `${n}: um em cima do outro: ${r.bate}`); ok(!r.fora.length, `${n}: fora da tela: ${r.fora}`); ok(!r.cortado, `${n}: o nome do espaço aparece cortado`); ok(!r.semNome, `${n}: botão sem nome`); ok(!r.vazios.length, `${n}: botão vazio, sem texto nem ícone: ${r.vazios}`);
    if (pasta) await p.screenshot({ path: `${pasta}/cabecalho-${w}-${win}.png` });
    // o que abre a partir do cabeçalho fica inteiro na tela
    await p.getByRole('button', { name: 'Fundo e cores' }).click(); const j = await p.locator('.fundo-pop').boundingBox(); ok(j && j.x >= 0 && j.x + j.width <= w && j.y >= 40, `${n}: a janela de cores abre inteira: ${JSON.stringify(j)}`); await p.keyboard.press('Escape');
    await p.locator('.cv-header [data-cm-gatilho]').click(); await espera(400); ok(await p.locator('.cm-painel').isVisible(), `${n}: o ícone de comentários abre o painel`); if (pasta) await p.screenshot({ path: `${pasta}/cabecalho-coment-${w}-${win}.png` });
  } catch (e) { erros.push(`${n}: ${String(e.message).split('\n')[0]}`); }
  await p.close();
}));
await nav.close(); console.log(JSON.stringify({ erros }, null, 1)); process.exit(erros.length ? 1 : 0);
