// Plantonista (0.37) na tela: contrata pelo modelo, a ronda automática roda sozinha (sem IA) e avisa,
// "Fazer ronda agora" mostra atrasados e parados no cartão, e o quadro não muda nada.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/plantao-tela-0.37.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const foto = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } });
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push('console: ' + m.text().slice(0, 200)); });
await p.clock.install();
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click();
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await p.clock.runFor(2500);
await p.waitForSelector('.ppc');
const quadro = async () => p.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); const s = JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state; return JSON.stringify(Object.fromEntries(Object.entries(s.boards).map(([id, bd]) => [id, { n: bd.nodes.map((n) => [n.id, n.parentId, JSON.stringify(n.data)]), e: bd.edges.length }]))); });
await p.clock.runFor(1500);
const antes = await quadro();

// contrata o Plantonista pelo modelo
await p.goto('http://localhost:4173/novelos');
await p.waitForSelector('.nv-oficios', { timeout: 8000 });
const breve = await p.locator('.nv-oficio.breve', { hasText: 'Plantonista' }).count();
ok(breve === 0, 'Plantonista ainda EM BREVE');
await p.getByRole('button', { name: 'Usar o modelo Plantonista' }).click();
const j = p.getByRole('dialog', { name: 'Criar um novelo' });
await j.getByLabel(/^Nome/).fill('Vigia');
await j.getByRole('button', { name: /Pronto/ }).click();
await j.getByRole('button', { name: 'Criar novelo', exact: true }).click();
await p.clock.runFor(500);
const membro = p.locator('.nv-membro', { hasText: 'Vigia' });
ok(/vigia todo o trama/.test(await membro.innerText()), 'escopo do plantonista');
ok(await membro.getByRole('button', { name: 'Fazer ronda agora' }).count() === 1, 'sem botão de ronda');

// ronda automática: 20 s depois de abrir, sem IA, com aviso
await p.clock.fastForward(4000);
await p.waitForTimeout(300);
const aviso = p.locator('.av-card, [class*="av-"]', { hasText: 'Plantão · Vigia' }).first();
ok(await aviso.count() === 1, 'ronda automática não avisou');
const r1 = await membro.locator('.nv-plantao').innerText();
ok(/Última ronda/i.test(r1) && /atrasad|parad/i.test(r1), 'cartão sem a ronda: ' + r1);
await foto(p, '1-plantao-aviso');
// mais 30 min sem mudança: não grava de novo nem avisa outra vez
const n1 = await p.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); return JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state.trabalhos.filter((t) => t.plantao).length; });
await p.locator('.av-close, [aria-label^="Dispensar"], [aria-label="Fechar aviso"]').first().click().catch(() => {});
await p.clock.fastForward(30 * 60000 + 1000);
await p.waitForTimeout(300);
const n2 = await p.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); return JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state.trabalhos.filter((t) => t.plantao).length; });
ok(n1 === 1 && n2 === 1, `rondas gravadas: ${n1} → ${n2}`);

// ronda pedida
await membro.getByRole('button', { name: 'Fazer ronda agora' }).click();
await p.waitForTimeout(300);
const achados = await membro.locator('.nv-achado').count();
ok(achados >= 1, 'ronda pedida sem achados');
await membro.scrollIntoViewIfNeeded();
await foto(p, '2-plantao-cartao');
// abrir um achado leva ao espaço
await membro.locator('.nv-achado').first().click();
await p.waitForSelector('.react-flow', { timeout: 6000 });
ok(/\/espacos\//.test(p.url()), 'achado não abriu o espaço');
await p.clock.runFor(1500);
ok(await quadro() === antes, 'a ronda mudou o quadro');

console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'plantao-tela: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
