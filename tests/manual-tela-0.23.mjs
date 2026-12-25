// Manual em HTML na tela (0.23): importar um espaço, exportar como manual, abrir no navegador, senha, importar de volta.
// Uso: npm run build && npx vite preview --port 4173 & node tests/manual-tela-0.23.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { aceitarPerguntas } from './apoio/pergunta.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-manual-'));
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const pacote = { formato: 'trama-espaco', versao: 2, exportadoEm: '2026-12-19T10:00:00Z', space: { id: 'treino-teste', name: 'Treinamento de vendas', kind: 'Implantação', tipo: 'Treinamento', meta: 'TREINO', sub: 'Roteiro da turma', thumb: [2] },
  board: { nodes: [
    { id: 'f1', type: 'phase', position: { x: 0, y: 0 }, style: { width: 420, height: 520 }, data: { title: 'Abertura', label: 'FASE 1', color: 'azul' } },
    { id: 's1', type: 'step', parentId: 'f1', position: { x: 30, y: 70 }, data: { n: '01', title: 'Boas-vindas', minutes: 15, body: '## Objetivo\nReceber a turma e **alinhar** o dia.', status: 'ok', attachments: [] } },
    { id: 's2', type: 'step', parentId: 'f1', position: { x: 30, y: 290 }, data: { n: '02', title: 'Prática guiada', minutes: 30, body: 'Simular uma ligação.', status: 'pending', attachments: [] } },
    { id: 't1', type: 'dev', position: { x: 600, y: 0 }, data: { kind: 'terminal', preset: 'rodar', root: '/home/alguem/projeto', auto: true, title: 'Rodar' } },
  ], edges: [{ id: 'e1', source: 's1', target: 's2' }] },
  sub: { s1: { nodes: [
    { id: 'k1', type: 'checklist', position: { x: 0, y: 0 }, data: { title: 'Antes de começar', items: [{ t: 'Testar o projetor', done: true }, { t: 'Imprimir a lista' }] } },
    { id: 'i1', type: 'image', position: { x: 0, y: 320 }, data: { title: 'Planta da sala', url: 'trama-arq:a1' } },
  ], edges: [] } },
  pessoas: {}, arquivos: { a1: PNG } };
const fixture = path.join(dir, 'treino.trama.json'); fs.writeFileSync(fixture, JSON.stringify(pacote));

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1500, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await aceitarPerguntas(page);
await page.goto('http://localhost:4173/');
const escolher = async (clicar, arquivo) => { const [fc] = await Promise.all([page.waitForEvent('filechooser'), clicar()]); await fc.setFiles(arquivo); };

// 1. Importar pela tela inicial, com a animação
await escolher(() => page.getByRole('button', { name: 'Importar', exact: true }).click(), fixture);
await page.waitForSelector('.pl', { timeout: 4000 }).catch(() => erros.push('a animação de carregando não apareceu'));
ok(/Tramando Treinamento de vendas/.test(await page.locator('.pl').innerText().catch(() => '')), 'a animação devia dizer o nome do espaço');
await page.waitForURL(/\/espacos\//, { timeout: 8000 });
await page.waitForTimeout(900);
ok(await page.getByText('Boas-vindas').count() >= 1, 'o espaço importado não mostrou a etapa');
const st = () => page.evaluate(() => { const k = Object.keys((dispatchEvent(new Event('trama:gravar')), localStorage)).find((x) => x.endsWith(':v1')); return JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem(k)).state; });
let s = await st();
const id = s.spaces[0].id; const antes = s.spaces.length;
ok(s.boards[`${id}~s1`]?.nodes.length === 2, 'a subtela da etapa não foi importada');
ok(/^data:image\/png/.test(s.boards[`${id}~s1`].nodes.find((n) => n.id === 'i1').data.url), 'a imagem da subtela não voltou como arquivo');
const term = s.boards[id].nodes.find((n) => n.id === 't1');
ok(term && !term.data.root && !term.data.auto && term.data.preset === 'shell', 'o terminal importado devia vir sem pasta e sem rodar sozinho');

// 2. Exportar o manual sem senha
await page.getByRole('button', { name: 'Compartilhar' }).click();
await page.getByRole('button', { name: /Exportar manual em HTML/ }).click();
const baixar = async (nome) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.getByRole('button', { name: nome }).click()]); const p = path.join(dir, d.suggestedFilename()); await d.saveAs(p); return p; };
const aberto = await baixar('Gerar manual');
ok(aberto.endsWith('treinamento-de-vendas.html'), 'nome do arquivo: ' + aberto);
const html = fs.readFileSync(aberto, 'utf8');
ok(html.includes('Testar o projetor') && html.includes('Dentro desta etapa'), 'o manual devia trazer a subtela');
ok(!html.includes('/home/alguem'), 'a pasta do computador vazou no manual');
ok(html.includes('"mapa":"data:image/png'), 'faltou a imagem do mapa');

// 3. Abrir o manual num navegador sem rede
const leitor = await ctx.newPage();
const pedidos = []; leitor.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) pedidos.push(r.url()); });
leitor.on('pageerror', (e) => erros.push('erro no manual: ' + e));
await leitor.setViewportSize({ width: 1600, height: 950 });
await leitor.goto('file://' + aberto); await leitor.waitForTimeout(500);
ok(await leitor.locator('.pg.on h1').innerText() === 'Treinamento de vendas', 'a capa do manual não abriu');
ok(await leitor.locator('.fig.mapa img').evaluate((i) => i.naturalWidth > 50), 'o mapa não carregou na capa');
await leitor.locator('.menu a', { hasText: 'Boas-vindas' }).click(); await leitor.waitForTimeout(400);
ok(/Boas-vindas/.test(await leitor.locator('.pg.on h2').innerText()), 'o menu não levou para a etapa');
ok(await leitor.locator('.pg.on .chk input').count() === 2 && await leitor.locator('.pg.on .chk input').first().isChecked(), 'o checklist da subtela não apareceu');
ok(await leitor.locator('.pg.on .fig img').first().evaluate((i) => i.naturalWidth === 1), 'a imagem da subtela não carregou');
ok(/Vai para/.test(await leitor.locator('.pg.on .fluxo').innerText()), 'faltou o "vai para"');
await leitor.screenshot({ path: 'shots/manual-html.png' });
await leitor.keyboard.press('ArrowRight'); await leitor.waitForTimeout(300);
ok(/Prática guiada/.test(await leitor.locator('.pg.on h2').innerText()), 'a seta do teclado não avançou');
await leitor.locator('#busca').fill('projetor'); await leitor.waitForTimeout(200);
ok(await leitor.locator('.menu a:not(.fora)').count() === 1, 'a busca devia deixar só uma página');
ok(pedidos.length === 0, 'o manual tentou acessar a rede: ' + pedidos.join(', '));

// 4. Com senha
await page.locator('.share-manual input[type="password"]').fill('123');
ok(await page.getByRole('button', { name: 'Gerar manual protegido' }).isDisabled(), 'senha fraca devia travar o botão');
await page.locator('.share-manual input[type="password"]').fill('turma-azul-2026');
const fechado = await baixar('Gerar manual protegido');
const h2 = fs.readFileSync(fechado, 'utf8');
ok(!h2.includes('Testar o projetor') && !h2.includes('Boas-vindas') && !h2.includes('turma-azul'), 'o manual protegido deixou conteúdo ou senha legível');
await leitor.goto('file://' + fechado); await leitor.waitForTimeout(300);
await leitor.locator('input[name="senha"]').fill('errada-12345'); await leitor.getByRole('button', { name: 'Abrir' }).click();
await leitor.waitForFunction(() => document.getElementById('tranca-erro')?.textContent, null, { timeout: 30000 });
ok(/Senha incorreta/.test(await leitor.locator('#tranca-erro').innerText()), 'senha errada devia avisar');
await leitor.locator('input[name="senha"]').fill('turma-azul-2026'); await leitor.getByRole('button', { name: 'Abrir' }).click();
await leitor.waitForSelector('.pg.on h1', { timeout: 30000 });
await leitor.locator('.menu a', { hasText: 'Boas-vindas' }).click(); await leitor.waitForTimeout(300);
ok(await leitor.locator('.pg.on .chk input').count() === 2, 'o manual protegido não abriu o conteúdo');
await leitor.close();

// 5. Importar o protegido de volta
await escolher(() => page.getByRole('button', { name: /Importar espaço/ }).click(), fechado);
await page.waitForSelector('.senha-dlg', { timeout: 5000 });
await page.screenshot({ path: 'shots/manual-senha.png' });
await page.locator('.senha-dlg input').fill('nao-e-essa-1'); await page.getByRole('button', { name: 'Abrir', exact: true }).click();
await page.waitForFunction(() => /incorreta/.test(document.querySelector('.senha-erro')?.textContent ?? ''), null, { timeout: 30000 });
await page.locator('.senha-dlg input').fill('turma-azul-2026'); await page.getByRole('button', { name: 'Abrir', exact: true }).click();
await page.waitForFunction((a) => location.pathname.startsWith('/espacos/') && !location.pathname.includes(a), id, { timeout: 30000 });
await page.waitForTimeout(900);
s = await st();
ok(s.spaces.length === antes + 1 && s.spaces[0].id !== id, 'devia existir um segundo espaço, com outra id: ' + s.spaces.map((x) => x.id).join(','));
ok(s.boards[`${s.spaces[0].id}~s1`]?.nodes.length === 2, 'a subtela não veio no arquivo protegido');
ok(await page.getByText('Boas-vindas').count() >= 1, 'o espaço do arquivo protegido não abriu');

// 6. Arquivo que não é do Trama
const lixo = path.join(dir, 'outro.html'); fs.writeFileSync(lixo, '<html><body><script>alert(1)</script></body></html>');
await page.getByRole('button', { name: 'Compartilhar' }).click();
await escolher(() => page.getByRole('button', { name: /Importar espaço/ }).click(), lixo);
await page.waitForTimeout(500);
ok(/não é um espaço exportado/.test(await page.getByRole('dialog', { name: 'Compartilhar' }).innerText()), 'arquivo estranho devia ser recusado com aviso');
ok((await st()).spaces.length === antes + 1, 'arquivo estranho criou um espaço');

await b.close();
console.log(erros.length ? erros.join('\n') : 'manual-tela-0.23: sem erros');
process.exit(erros.length ? 1 : 0);
