// Estilos do card (0.37) na tela: os 16 estilos aparecem no quadro, o painel mostra a grade de miniaturas,
// trocar de estilo muda só o visual (título, tarefas e etiquetas ficam) e o card continua arrastável.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/estilos-card-tela-0.37.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import { ESTILOS_CARD } from '../src/data/estilosCard.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const foto = async (p, n, o) => { if (out) await p.screenshot({ path: `${out}/${n}.png`, ...o }); };
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 200)); });
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click();
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await p.waitForSelector('.ppc', { timeout: 8000 });
await p.waitForTimeout(1200);
// troca o quadro por 16 cards, um de cada estilo, em cores variadas
const url = p.url(); const espaco = url.split('/').pop();
await p.goto('http://localhost:4173/'); await p.waitForTimeout(800); // fora do quadro: nada regrava por cima
const cores = ['azul', 'roxo', 'verde', 'rosa', 'laranja', 'amarelo'];
await p.evaluate(({ espaco, estilos, cores }) => {
  const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); const raw = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k));
  const bd = raw.state.boards[espaco];
  bd.nodes = estilos.map((e, i) => ({ id: 'k' + i, type: 'card', position: { x: (i % 4) * 330, y: Math.floor(i / 4) * 250 }, width: 290, height: 200,
    data: { title: e.nome, text: e.dica, icon: 'ideia', color: cores[i % cores.length], accent: e.id || undefined, status: 'Em andamento', statusColor: 'verde', tags: [{ t: 'Q1', c: 'cinza' }], tasks: [{ t: 'Revisar', done: true }, { t: 'Publicar' }], people: ['Ana', 'Bruno'], comments: 3 } }));
  bd.edges = []; localStorage.setItem(k, JSON.stringify(raw));
}, { espaco, estilos: ESTILOS_CARD.map((e) => ({ id: e.id, nome: e.nome, dica: e.dica })), cores });
await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500);
await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, new URL(url).pathname);
await p.waitForSelector('.xcard', { timeout: 8000 });
await p.waitForTimeout(800);
await p.keyboard.press('Shift+1').catch(() => {});
await p.waitForTimeout(600);
ok(await p.locator('.xcard').count() === 16, 'deveriam ser 16 cards: ' + await p.locator('.xcard').count());
for (const e of ESTILOS_CARD) if (e.id) ok(await p.locator(`.xcard.acc-${e.id}`).count() === 1, 'faltou o estilo ' + e.id);
// nenhum estilo novo pode ter faixa na lateral (só o antigo "lado")
const lateral = await p.evaluate(() => [...document.querySelectorAll('.xcard')].filter((el) => !el.classList.contains('acc-lado')).filter((el) => { const st = el.querySelector('.xcard-stripe'); if (!st || getComputedStyle(st).display === 'none') return false; const r = st.getBoundingClientRect(); return r.height > r.width; }).length);
ok(lateral === 0, 'faixa lateral num estilo novo');
await foto(p, '1-estilos-no-quadro');
// de perto, para ver o acabamento
{ const c = await p.locator('.xcard', { hasText: 'Dobra' }).boundingBox(); await p.mouse.move(c.x + c.width + 10, c.y + 10); await p.keyboard.down('Control'); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(60); } await p.keyboard.up('Control'); await p.waitForTimeout(500); await foto(p, '1b-estilos-de-perto'); }
// painel: grade com as 16 miniaturas; troca para Vidro
await p.locator('.react-flow__node', { hasText: 'Limpo, com um fio' }).locator('.xcard-ft').click({ force: true });
await p.waitForTimeout(400);
const grade = p.locator('.estilos-grade .sp-opt');
ok(await grade.count() === 16, 'painel sem as 16 miniaturas: ' + await grade.count());
await p.locator('.estilos-grade').scrollIntoViewIfNeeded().catch(() => {});
await foto(p, '2-painel-estilos');
await p.getByRole('radio', { name: /^Vidro:/ }).click();
await p.waitForTimeout(400);
const card = p.locator('.react-flow__node', { hasText: 'Limpo, com um fio' }).locator('.xcard');
ok(await card.evaluate((el) => el.classList.contains('acc-vidro')), 'não virou vidro');
ok(/Revisar/.test(await card.innerText()) && /Q1/.test(await card.innerText()), 'perdeu tarefas ou etiquetas ao trocar estilo');
// continua arrastável
const no = p.locator('.react-flow__node', { hasText: 'Limpo, com um fio' });
const a = await no.boundingBox();
const ft = await no.locator('.xcard-ft').boundingBox(); await p.mouse.move(ft.x + 30, ft.y + 6); await p.mouse.down(); await p.mouse.move(ft.x + 130, ft.y + 66, { steps: 8 }); await p.mouse.up();
const d = await no.boundingBox();
ok(Math.abs(d.x - a.x) > 30, 'card de vidro não arrasta');
// tema escuro também
await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
await p.waitForTimeout(300);
await foto(p, '3-estilos-escuro');
await b.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'estilos-card-tela: sem erros');
process.exit(erros.length ? 1 : 0);
