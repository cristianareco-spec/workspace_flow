// Cards dos agentes na tela (0.20): Raio-X e Relatório de QA (exemplo no navegador) e as ferramentas da IA que os preenchem.
// Uso: npx vite --port 5199 & BASE=http://localhost:5199 node tests/agente-tela-0.20.mjs [pasta]
// (com o servidor de desenvolvimento o teste também chama as ferramentas da IA; no preview, só a tela)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || 'shots';
const base = process.env.BASE || 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
const novo = async () => { await page.goto(base + '/'); await page.getByRole('button', { name: 'Novo espaço', exact: true }).click(); await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.locator('.react-flow__pane').waitFor(); await page.waitForTimeout(900); };
const add = async (x, y, label) => { await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(300); await page.getByText('Criar aqui…').first().click(); await page.waitForTimeout(350); await page.locator('.qmenu .qm-i', { hasText: label }).first().click(); await page.waitForTimeout(600); };
const r = {};

await novo();
await add(420, 190, 'Raio-X');
const rx = page.locator('.dv-raiox').first();
r.raiox = await rx.count();
r.pergunta = await rx.locator('.ag-q input').inputValue();
r.evidencias = await rx.locator('.ag-ev').count();
r.naoConfere = await rx.locator('.ag-ev.bad').count();
r.placar = await rx.locator('.ag-score').innerText();
r.duvidas = await rx.locator('.ag-unk li').count();
r.fundoEscuro = await rx.evaluate((e) => getComputedStyle(e).backgroundColor);
await page.screenshot({ path: `${out}/a1-raiox.png` });

await novo();
await add(420, 190, 'Relatório de QA');
const qa = page.locator('.dv-qa').first();
r.qa = await qa.count();
r.achados = await qa.locator('.ag-item').count();
r.primeiroEhAlto = await qa.locator('.ag-item .ag-pill').first().innerText();
r.resolvidoNoFim = await qa.locator('.ag-item').last().evaluate((e) => e.classList.contains('done'));
await qa.locator('.ag-tt').first().click(); await page.waitForTimeout(200);
r.detalhes = await qa.locator('.ag-det ol li').count();
await page.screenshot({ path: `${out}/a2-qa.png` });
await qa.locator('.ag-tabs button', { hasText: 'Melhoria' }).click(); await page.waitForTimeout(150);
r.filtroMelhoria = await qa.locator('.ag-item').count();
await qa.locator('.ag-tabs button', { hasText: 'Todos' }).click();
await qa.locator('.ag-q input').fill('Botão salvar fica escondido no celular'); await qa.locator('.ag-q .op-btn').click(); await page.waitForTimeout(300);
r.anotou = await qa.locator('.ag-item').count();
await qa.locator('.ag-item input[type=checkbox]').first().check(); await page.waitForTimeout(200);
r.marcouResolvido = await qa.locator('.ag-item.done').count();

// Ferramentas da IA (só com o servidor de desenvolvimento, que expõe os módulos)
const dev = await page.evaluate(() => import('/src/ai/tools.ts').then(() => true, () => false));
if (dev) {
  await novo();
  r.ia = await page.evaluate(async () => {
    const { runTool } = await import('/src/ai/tools.ts');
    const o = {};
    const esp = (await runTool('listar_espacos', {})).output.tela_atual.espaco_id;
    const a = await runTool('registrar_achado_qa', { espaco_id: esp, titulo: 'Salvar não avisa quando falha', tipo: 'bug', gravidade: 'alto', area: 'Editor', passos: ['Editar', 'Desligar a rede', 'Salvar'], esperado: 'Aviso de erro', aconteceu: 'Nada aparece' }, 'mcp');
    const b = await runTool('registrar_achado_qa', { espaco_id: esp, titulo: 'Atalho de busca no menu', tipo: 'UX', gravidade: 'baixa' }, 'mcp');
    o.mesmoCard = a.output.elemento_id === b.output.elemento_id; o.apelidos = `${b.output.tipo}/${b.output.gravidade}`;
    const i = await runTool('registrar_investigacao', { espaco_id: esp, pergunta: 'Como o login guarda a sessão?', conclusao: 'Guarda no navegador local.', evidencias: [{ arquivo: 'src/auth.ts', linha: 10, trecho: 'salvar(sessao)' }, { arquivo: '.env', linha: 1, trecho: 'SEGREDO=1' }], duvidas: ['Quando expira'] }, 'app');
    o.investigacao = !!i.output.elemento_id; o.semPasta = !!i.output.aviso_pasta;
    const q = (await runTool('ler_quadro', { espaco_id: esp })).output.elementos;
    o.tipos = q.map((e) => e.tipo).sort().join(',');
    const rxEl = q.find((e) => e.tipo === 'raiox'); o.evidGravadas = rxEl?.evidencias?.length; o.envFora = !(rxEl?.evidencias ?? []).some((e) => e.arquivo === '.env');
    o.achadosGravados = q.find((e) => e.tipo === 'qa')?.achados?.length;
    for (const [n, args] of [['ler_codigo', { arquivo: 'src/App.tsx' }], ['editar_codigo', { arquivo: 'src/App.tsx', trocas: [{ de: 'a', por: 'b' }] }], ['rodar_projeto', {}]]) o[n] = await runTool(n, { espaco_id: esp, ...args }, 'mcp').then(() => 'passou', (e) => String(e.message).slice(0, 60));
    const c = await runTool('criar_elementos', { espaco_id: esp, elementos: [{ tipo: 'raio_x', titulo: 'Investigar pagamento', pergunta: 'Como o pagamento é confirmado?' }] }, 'app');
    o.criouPorTipo = (await runTool('ler_quadro', { espaco_id: esp })).output.elementos.filter((e) => e.tipo === 'raiox').length; o.criados = c.summary;
    return o;
  });
  await page.waitForTimeout(600);
  r.cardsNaTela = `${await page.locator('.dv-raiox').count()} raiox, ${await page.locator('.dv-qa').count()} qa`;
  await page.mouse.move(800, 780); await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/a3-ia.png` });
}
console.log(JSON.stringify({ ...r, dev, errors }, null, 1));
await browser.close();
