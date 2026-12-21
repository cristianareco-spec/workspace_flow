// Pipes (0.34): regras automáticas por fase. O modelo já vem com regras na Proposta (exigir Valor,
// prazo = hoje + 5, subtarefas). Um card sem valor não entra; com valor entra e ganha prazo e subtarefas.
// Depois cria, desliga e apaga uma regra pelo editor.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/pipes-regras-0.34.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const b = await chromium.launch();
const foto = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
const p = await (await b.newContext({ viewport: { width: 1600, height: 950 } })).newPage();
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

const proposta = p.locator('.pipe-el', { has: p.locator('.pipe-fase b', { hasText: /^Proposta$/ }) });
r.selo = (await proposta.locator('.pipe-regras').innerText().catch(() => '')).trim();
ok(r.selo === '3', `selo de regras da Proposta: "${r.selo}"`);

// card sem Valor não entra na Proposta
const escola = p.locator('.ppc', { hasText: 'Escola Aprender' });
await escola.dblclick();
let pop = p.getByRole('dialog', { name: /Card Escola Aprender/ });
await pop.waitFor({ timeout: 4000 });
await pop.locator('.ppm-mover button', { hasText: /^Proposta$/ }).click();
await p.waitForTimeout(300);
r.toast = (await p.locator('.toast').first().innerText().catch(() => '')).trim();
ok(/precisa de: Valor/.test(r.toast), `aviso de bloqueio: "${r.toast}"`);
r.ondeAinda = (await pop.locator('.ppm-crumb').innerText()).trim();
ok(/Lead$/.test(r.ondeAinda), 'card sem valor saiu do Lead: ' + r.ondeAinda);
ok(await pop.isVisible(), 'pop-up devia continuar aberto para preencher');
await foto(p, 'regras-1-bloqueio');
// preenche o Valor e tenta de novo
const valor = pop.locator('.ppm-prop', { hasText: 'Valor' }).locator('input');
await valor.fill('R$ 6.400'); await valor.press('Enter');
await p.waitForTimeout(200);
await pop.locator('.ppm-mover button', { hasText: /^Proposta$/ }).click();
await p.waitForTimeout(400);
r.naProposta = (await pop.locator('.ppm-crumb').innerText()).trim();
ok(/Proposta$/.test(r.naProposta), 'com valor o card devia entrar na Proposta: ' + r.naProposta);
r.toast2 = (await p.locator('.toast').first().innerText().catch(() => '')).trim();
ok(/Regras:/.test(r.toast2), `aviso do mover sem as regras: "${r.toast2}"`);
await p.keyboard.press('Escape'); await p.waitForTimeout(250);
await p.locator('.ppc', { hasText: 'Escola Aprender' }).dblclick();
pop = p.getByRole('dialog', { name: /Card Escola Aprender/ });
await pop.waitFor({ timeout: 4000 });
r.subtarefas = await pop.locator('.ppm-check li').allInnerTexts();
ok(r.subtarefas.join('|').includes('Montar a proposta') && r.subtarefas.length === 2, 'subtarefas da regra: ' + r.subtarefas.join('|'));
r.prazo = await pop.locator('.ppm-prop', { hasText: 'Prazo' }).locator('button.tcal').getAttribute('aria-label');
const d5 = new Date(Date.now() + 5 * 86400000); const esperado = `Prazo: ${d5.getDate()} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][d5.getMonth()]} ${d5.getFullYear()}`;
ok(r.prazo === esperado, `prazo = hoje + 5: ${r.prazo} (esperado ${esperado})`);
await p.keyboard.press('Escape'); await p.waitForTimeout(250);

// editor de regras: abre pelo selo, cria "ao entrar: estado = atenção", desliga e apaga
await proposta.locator('.pipe-regras').click();
const jan = p.getByRole('dialog', { name: 'Regras da fase Proposta' });
await jan.waitFor({ timeout: 4000 });
r.frases = await jan.locator('.ppr-frase').allInnerTexts();
ok(r.frases.length === 3 && r.frases.includes('Exigir: Valor') && r.frases.includes('Prazo = hoje + 5 dias'), 'frases: ' + r.frases.join(' | '));
await foto(p, 'regras-2-editor');
const entra = jan.getByRole('region', { name: 'Quando um card entra' });
await entra.getByRole('button', { name: 'Adicionar regra' }).click();
await entra.getByRole('button', { name: /Mudar o estado/ }).click();
await entra.getByRole('radio', { name: 'Atenção' }).click();
await foto(p, 'regras-3-nova');
await entra.getByRole('button', { name: 'Salvar regra' }).click();
await p.waitForTimeout(200);
r.n = await entra.locator('.ppr-frase').count();
ok(r.n === 4, `regras depois de criar: ${r.n}`);
ok(await entra.locator('.ppr-frase', { hasText: 'Estado = atenção' }).count() === 1, 'regra nova não aparece');
// regra de pessoa ao sair
const sai = jan.getByRole('region', { name: 'Quando um card sai' });
await sai.getByRole('button', { name: 'Adicionar regra' }).click();
ok(await sai.getByRole('button', { name: /Exigir campos/ }).count() === 0, '"Exigir" não pode aparecer ao sair');
await sai.getByRole('button', { name: /Criar subtarefas/ }).click();
const ta = sai.getByLabel('Subtarefas, uma por linha');
await ta.fill('Conferir contrato\nPassar para o financeiro'); await ta.blur();
await sai.getByRole('button', { name: 'Salvar regra' }).click();
await p.waitForTimeout(200);
ok(await sai.locator('.ppr-frase', { hasText: 'Criar subtarefas: Conferir contrato, Passar para o financeiro' }).count() === 1, 'regra de saída não salvou');
// desliga a de estado e confirma que o selo conta só as ligadas
await entra.getByRole('switch', { name: /Estado = atenção/ }).click();
await p.waitForTimeout(150);
ok(await entra.locator('.ppr-regra.off').count() === 1, 'regra desligada não ficou apagada');
r.foco = await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120));
await p.keyboard.press('Escape'); await p.waitForTimeout(500);
ok(await jan.count() === 0, 'Esc não fechou a janela de regras; foco em ' + r.foco);
r.selo2 = (await proposta.locator('.pipe-regras').innerText()).trim();
ok(r.selo2 === '4', `selo depois (3 + saída, estado desligada): ${r.selo2}`);
// Backspace com a janela aberta não apaga nada do quadro
const antes = await p.locator('.react-flow__node').count();
await proposta.locator('.pipe-regras').click();
await p.getByRole('dialog', { name: 'Regras da fase Proposta' }).waitFor();
await p.keyboard.press('Backspace'); await p.keyboard.press('Delete');
await p.waitForTimeout(200);
ok(await p.locator('.react-flow__node').count() === antes, 'Backspace com a janela aberta apagou elemento');
// apaga a regra desligada
await p.getByRole('dialog', { name: 'Regras da fase Proposta' }).getByRole('button', { name: /Apagar regra: Estado = atenção/ }).click();
await p.waitForTimeout(150);
r.n2 = await p.getByRole('dialog', { name: 'Regras da fase Proposta' }).locator('.ppr-frase').count();
ok(r.n2 === 4, `depois de apagar: ${r.n2}`);
await p.keyboard.press('Escape'); await p.waitForTimeout(200);
// Ctrl+Z desfaz o apagar
await p.locator('.react-flow__pane').click({ position: { x: 20, y: 600 } });
await p.keyboard.press('Control+z'); await p.waitForTimeout(250);
await proposta.locator('.pipe-regras').click();
r.n3 = await p.getByRole('dialog', { name: 'Regras da fase Proposta' }).locator('.ppr-frase').count();
ok(r.n3 === 5, `desfazer o apagar devia trazer a regra de volta: ${r.n3}`);
await p.keyboard.press('Escape'); await p.waitForTimeout(400);

// card da Proposta saindo para Ganho ganha as subtarefas de saída
const loja = p.locator('.ppc', { hasText: 'Construtora Alicerce' });
await loja.dblclick();
pop = p.getByRole('dialog', { name: /Card Construtora Alicerce/ });
await pop.waitFor();
await pop.locator('.ppm-mover button', { hasText: /^Ganho$/ }).click();
await p.waitForTimeout(400);
r.sub2 = await pop.locator('.ppm-check li').allInnerTexts().catch(() => []);
ok(r.sub2.join('|').includes('Passar para o financeiro'), 'subtarefas de saída: ' + r.sub2.join('|'));
console.log(JSON.stringify(r));
console.log(erros.length ? `pipes-regras: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'pipes-regras: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
