// Estilos na nota (0.37): 15 estilos (sem a faixa lateral) aparecem nas notas, o painel mostra "Estilo da nota",
// trocar muda só o visual (o texto fica), a nota continua arrastável e o estilo lateral não pega na nota.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/estilos-nota-tela-0.37.mjs [pasta para fotos]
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
// troca o quadro por notas, uma de cada estilo, nas cores das notas
const url = p.url(); const espaco = url.split('/').pop();
await p.goto('http://localhost:4173/'); await p.waitForTimeout(800);
const cores = ['amarelo', 'rosa', 'verde', 'azul', 'roxo', 'laranja'];
const estilos = ESTILOS_CARD.map((e) => ({ id: e.id, nome: e.nome, dica: e.dica }));
await p.evaluate(({ espaco, estilos, cores }) => {
  const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); const raw = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k));
  const bd = raw.state.boards[espaco];
  bd.nodes = estilos.map((e, i) => ({ id: 'n' + i, type: 'note', position: { x: (i % 4) * 310, y: Math.floor(i / 4) * 220 }, width: 270, height: 170,
    data: { label: e.nome.toUpperCase(), text: e.dica + '. Revisar com o time na sexta.', color: cores[i % cores.length], accent: e.id || undefined } }));
  bd.edges = []; localStorage.setItem(k, JSON.stringify(raw));
}, { espaco, estilos, cores });
await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500);
await p.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, new URL(url).pathname);
await p.waitForSelector('.note', { timeout: 8000 });
await p.waitForTimeout(800);
ok(await p.locator('.note').count() === 16, 'deveriam ser 16 notas: ' + await p.locator('.note').count());
for (const e of ESTILOS_CARD) if (e.id && e.id !== 'lado') ok(await p.locator(`.note.acc-${e.id}`).count() === 1, 'faltou na nota o estilo ' + e.id);
ok(await p.locator('.note.acc-lado').count() === 0, 'faixa lateral pegou na nota');
{ const c = await p.locator('.note', { hasText: 'DOBRA' }).boundingBox(); await p.mouse.move(c.x + c.width + 10, c.y + 10); await p.keyboard.down('Control'); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(60); } await p.keyboard.up('Control'); await p.waitForTimeout(500); }
await foto(p, '1-notas-de-perto');
// painel: Estilo da nota com 15 opções, sem a lateral; troca para Vidro
const no = p.locator('.react-flow__node', { hasText: 'SIMPLES' });
await no.click(); await p.waitForTimeout(400);
const grade = p.locator('.estilos-grade .sp-opt');
ok(await grade.count() === 15, 'painel da nota sem as 15 miniaturas: ' + await grade.count());
ok(await p.getByText('Estilo da nota').count() === 1, 'rótulo Estilo da nota');
await p.getByRole('radio', { name: /^Vidro:/ }).click(); await p.waitForTimeout(400);
ok(await no.locator('.note').evaluate((el) => el.classList.contains('acc-vidro')), 'nota não virou vidro');
ok(/Revisar com o time/.test(await no.innerText()), 'perdeu o texto ao trocar estilo');
await foto(p, '2-painel-nota');
const a = await no.boundingBox();
await p.mouse.click(1450, 900); await p.waitForTimeout(200);
await p.mouse.move(a.x + 20, a.y + 8); await p.mouse.down(); await p.mouse.move(a.x + 140, a.y + 70, { steps: 8 }); await p.mouse.up();
ok(Math.abs((await no.boundingBox()).x - a.x) > 30, 'nota de vidro não arrasta');
await b.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'estilos-nota-tela: sem erros');
process.exit(erros.length ? 1 : 0);
