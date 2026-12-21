// Pipes (0.34): importar. Um CSV do Jira vira um pipe novo (fases ligadas, cards, propriedades);
// um CSV do Pipefy junta no pipe de vendas do modelo (fases de mesmo nome recebem os cards).
// Uso: npm run build && npx vite preview --port 4173 &  node tests/pipes-import-0.34.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const dir = mkdtempSync(join(tmpdir(), 'trama-imp-'));
const jira = join(dir, 'jira.csv'), pipefy = join(dir, 'pipefy.csv');
writeFileSync(jira, 'Summary,Issue key,Issue Type,Status,Assignee,Due Date,Labels,Labels,Story Points,Description\n' +
  'Login quebrado no Safari,APP-1,Bug,In Progress,Diego,20/Dec/26 10:00 AM,front,urgente,3,"Tela branca\nno Safari"\n' +
  'Exportar PDF,APP-2,Story,Done,Elisa,,back,,5,\nAjustar cores do tema,APP-3,Task,To Do,,,front,,1,\nCache das imagens,APP-4,Task,In Progress,Diego,,,,2,\n' +
  'Tela de planos,APP-5,Story,To Do,Elisa,22/Dec/26 9:00 AM,front,,8,\n');
writeFileSync(pipefy, '\uFEFFTítulo;Fase atual;Responsáveis;Vencimento;Etiquetas;Valor;Origem\n' +
  'Hotel Mar Azul;Proposta;Ana;28/12/2026;VIP;R$ 22.000,00;Feira\nDoceria Mel;Lead;Bruno;;;R$ 1.900,00;Instagram\nGráfica Cor;Negociação;Carla;;;R$ 6.500,00;Site\n');
const b = await chromium.launch();
const foto = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
const p = await (await b.newContext({ viewport: { width: 1600, height: 950 } })).newPage();
await p.addInitScript(() => localStorage.setItem('trama-sem-corte', '1')); // conta também o que está fora da tela
p.on('pageerror', (e) => erros.push('app: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 200)); });
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
await dlg.getByText('Ver exemplos prontos').click(); // 0.37: os exemplos ficam atrás do montador
await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
await p.waitForTimeout(2500);
const fases0 = await p.locator('.pipe-el').count(), cards0 = await p.locator('.ppc').count();

// 1) Jira pelo menu "Mais" da barra: pipe novo
await p.getByRole('button', { name: /^Importar pipe/ }).click();
let jan = p.getByRole('dialog', { name: 'Importar cards' });
await jan.waitFor({ timeout: 4000 });
await foto(p, 'importar-1-origem');
let [fc] = await Promise.all([p.waitForEvent('filechooser'), jan.getByRole('button', { name: /Arquivo CSV/ }).click()]);
await fc.setFiles(jira);
await jan.locator('.ppi-origem').waitFor();
r.origem = await jan.locator('.ppi-origem').innerText();
ok(r.origem === 'Jira', 'origem: ' + r.origem);
r.papelStatus = await jan.getByLabel('Papel da coluna Status').inputValue();
ok(r.papelStatus === 'fase', 'Status vira fase: ' + r.papelStatus);
r.prevFases = await jan.locator('.ppi-fases > li b').allInnerTexts();
ok(r.prevFases.join() === 'In Progress,To Do,Done', 'prévia: ' + r.prevFases.join());
// tira a coluna Issue Type
await jan.getByLabel('Papel da coluna Issue Type').selectOption('ignorar');
await jan.getByLabel('Nome do pipe').fill('App mobile');
await foto(p, 'importar-2-mapa');
await jan.getByRole('button', { name: /Importar 5 cards/ }).click();
await p.waitForTimeout(900);
r.fases = await p.locator('.pipe-el').count() - fases0;
r.cards = await p.locator('.ppc').count() - cards0;
ok(r.fases === 3 && r.cards === 5, `pipe novo: ${r.fases} fases, ${r.cards} cards`);
r.toast = (await p.locator('.toast').first().innerText().catch(() => '')).trim();
ok(/5 cards importados em 3 fases/.test(r.toast), 'aviso: ' + r.toast);
await foto(p, 'importar-3-quadro');
await p.locator('.ppc', { hasText: 'Login quebrado no Safari' }).dblclick();
const pop = p.getByRole('dialog', { name: /Card Login quebrado/ });
await pop.waitFor();
r.crumb = (await pop.locator('.ppm-crumb').innerText()).replace(/\s+/g, ' ');
ok(/App mobile In Progress/.test(r.crumb), 'crumb: ' + r.crumb);
r.props = await pop.locator('.ppm-prop-nome button').allInnerTexts();
ok(r.props.includes('Story Points') && r.props.includes('Issue key') && !r.props.includes('Issue Type'), 'props: ' + r.props.join('|'));
r.notas = await pop.getByLabel('Anotações').inputValue();
ok(r.notas.includes('Tela branca'), 'descrição nas anotações');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
// desfazer tira tudo de uma vez
await p.locator('.react-flow__pane').click({ position: { x: 30, y: 700 } });
await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
ok(await p.locator('.pipe-el').count() === fases0 && await p.locator('.ppc').count() === cards0, 'um Ctrl+Z devia desfazer a importação inteira');

// 2) Pipefy pela fase Lead: junta no pipe Vendas
await p.getByRole('button', { name: 'Ajustar à tela' }).first().click(); await p.waitForTimeout(500);
const lead = p.locator('.pipe-el', { has: p.locator('.pipe-fase b', { hasText: /^Lead$/ }) });
await lead.getByRole('button', { name: 'Configurar fase' }).click();
await lead.getByRole('button', { name: /Importar cards/ }).click();
jan = p.getByRole('dialog', { name: 'Importar cards' });
[fc] = await Promise.all([p.waitForEvent('filechooser'), jan.getByRole('button', { name: /Arquivo CSV/ }).click()]);
await fc.setFiles(pipefy);
await jan.locator('.ppi-origem').waitFor();
ok((await jan.locator('.ppi-origem').innerText()) === 'Pipefy', 'origem pipefy');
ok(await jan.getByRole('radio', { name: /No pipe Vendas/ }).isChecked(), 'devia sugerir juntar no pipe Vendas');
await jan.getByRole('button', { name: /Importar 3 cards/ }).click();
await p.waitForTimeout(900);
r.fases2 = await p.locator('.pipe-el').count() - fases0;
ok(r.fases2 === 1, 'só Negociação devia ser fase nova: ' + r.fases2);
await p.locator('.ppc', { hasText: 'Hotel Mar Azul' }).dblclick();
const pop2 = p.getByRole('dialog', { name: /Card Hotel Mar Azul/ });
await pop2.waitFor();
r.crumb2 = (await pop2.locator('.ppm-crumb').innerText()).replace(/\s+/g, ' ');
ok(/Vendas Proposta/.test(r.crumb2), 'Hotel devia cair na Proposta de Vendas: ' + r.crumb2);
r.valor = await pop2.locator('.ppm-prop', { hasText: 'Valor' }).first().locator('input').inputValue();
ok(/22\.000/.test(r.valor), 'valor no campo Valor do pipe: ' + r.valor);
r.nProps = await pop2.locator('.ppm-prop').count();
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
await p.getByRole('button', { name: 'Ajustar à tela' }).first().click(); await p.waitForTimeout(500);
// a tabela mostra o importado junto
await lead.getByRole('button', { name: 'Configurar fase' }).click();
await lead.getByRole('button', { name: /Ver em tabela/ }).click();
const tab = p.getByRole('dialog', { name: 'Tabela do pipe Vendas' });
await tab.waitFor();
r.linhas = await tab.locator('tbody tr').count();
ok(r.linhas === 13, 'tabela com os importados: ' + r.linhas);
await foto(p, 'importar-4-tabela');
// Esc com o foco num campo da janela fecha a janela (os campos não podem engolir o Esc)
const seletorFase = tab.locator('tbody tr select').first();
await seletorFase.focus(); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
ok(!(await p.locator('.ppj').count()), 'Esc no select da tabela não fechou a janela');
await p.getByRole('button', { name: /^Importar pipe/ }).click();
jan = p.getByRole('dialog', { name: 'Importar cards' }); await jan.waitFor();
[fc] = await Promise.all([p.waitForEvent('filechooser'), jan.getByRole('button', { name: /Arquivo CSV/ }).click()]);
await fc.setFiles(jira); await jan.locator('.ppi-origem').waitFor();
await jan.getByLabel('Nome do pipe').focus(); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
ok(!(await p.locator('.ppj').count()), 'Esc no nome do pipe não fechou a importação');
// arquivo sem coluna de fase, juntando pelo Lead: os cards vão para o Lead, sem fase "Entrada" nova
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
const soTitulo = join(dir, 'titulos.csv'); writeFileSync(soTitulo, 'Título\nSó título A\nSó título B\n');
const fasesAntes = await p.locator('.pipe-el').count();
await p.getByRole('button', { name: 'Ajustar à tela' }).first().click(); await p.waitForTimeout(400);
await lead.getByRole('button', { name: 'Configurar fase' }).click();
await lead.getByRole('button', { name: /Importar cards/ }).click();
jan = p.getByRole('dialog', { name: 'Importar cards' }); await jan.waitFor();
[fc] = await Promise.all([p.waitForEvent('filechooser'), jan.getByRole('button', { name: /Arquivo CSV/ }).click()]);
await fc.setFiles(soTitulo); await jan.locator('.ppi-origem').waitFor();
ok((await jan.locator('.ppi-fases > li b').first().innerText()) === 'Lead', 'prévia devia mostrar a fase Lead');
await jan.getByRole('button', { name: /Importar 2 cards/ }).click(); await p.waitForTimeout(900);
ok(await p.locator('.pipe-el').count() === fasesAntes, 'criou fase nova para arquivo sem fase');
await p.locator('.ppc', { hasText: 'Só título A' }).dblclick();
const pop3 = p.getByRole('dialog', { name: /Card Só título A/ }); await pop3.waitFor();
ok(/Vendas Lead/.test((await pop3.locator('.ppm-crumb').innerText()).replace(/\s+/g, ' ')), 'card sem fase não foi para o Lead');
console.log(JSON.stringify(r));
console.log(erros.length ? `pipes-import: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'pipes-import: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
