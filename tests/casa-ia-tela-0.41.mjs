// A IA cria, lê e muda um projeto de casa no quadro (0.41), pelas mesmas ferramentas do chat.
// Uso: npx vite --port 5199 & BASE=http://localhost:5199 node tests/casa-ia-tela-0.41.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE || 'http://localhost:5199', erros = []; let n = 0; const ok = (c, m) => { if (c) n++; else erros.push(m); };
const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(12000); page.on('pageerror', (e) => erros.push('app: ' + e.message));
await page.goto(base + '/'); await page.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(900);
const r = await page.evaluate(async () => {
  const { runTool } = await import('/src/ai/tools.ts');
  const esp = (await runTool('listar_espacos', {})).output.tela_atual.espaco_id, ler = async () => (await runTool('ler_quadro', { espaco_id: esp })).output.elementos.find((e) => e.tipo === 'casa');
  await runTool('criar_elementos', { espaco_id: esp, elementos: [{ ref: 'a', tipo: 'casa', titulo: 'Casa do cliente', casa: { telhado: 'duas', comodos: [{ nome: 'Sala', x_m: 0, y_m: 3, largura_m: 6, fundo_m: 4 }, { nome: 'Quarto', x_m: 0, y_m: 0, largura_m: 3.5, fundo_m: 3 }, { nome: 'Banheiro', x_m: 3.5, y_m: 0, largura_m: 2.5, fundo_m: 3 }] } }] }, 'app');
  const antes = await ler();
  await runTool('editar_elementos', { espaco_id: esp, mudancas: [{ id: antes.id, casa: { padrao: 'alto' } }] }, 'app');
  return { antes, depois: await ler() };
});
ok(r.antes?.titulo === 'Casa do cliente' && r.antes.casa.pavimentos[0].comodos.length === 3, 'a casa não saiu com 3 cômodos: ' + JSON.stringify(r.antes).slice(0, 400));
ok(r.antes?.orcamento.total > 50000 && r.antes.orcamento.etapas.length > 6 && r.antes.orcamento.itens.length > 8, 'orçamento incompleto');
ok(r.depois?.orcamento.total > r.antes?.orcamento.total * 1.1 && r.depois.casa.pavimentos[0].comodos.length === 3 && r.depois.titulo === 'Casa do cliente', 'mudar o padrão não mudou o custo ou perdeu a casa');
await page.waitForTimeout(500);
const card = await page.locator('.cs-el .bs-total b').innerText(); ok(Math.abs(Number(card.replace(/[^\d]/g, '')) - r.depois.orcamento.total) < 2, 'o card mostra outro valor: ' + card + ' x ' + r.depois.orcamento.total);
await b.close(); console.log(erros.length ? 'FALHAS:\n- ' + erros.join('\n- ') : 'casa-ia-tela: sem erros', `(${n} ok)`); process.exit(erros.length ? 1 : 0);
