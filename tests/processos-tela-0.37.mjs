// Montador de processos (0.37) na tela: o Novo espaço de processos não nasce desenhado; a pessoa descreve,
// junta padrões, ajusta fases e liga processos; o quadro nasce sem cards, com o nome do processo uma vez só.
// Depois, "Editar processo" no menu da fase: acrescenta fase, reordena, liga a outro processo e desfaz.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/processos-tela-0.37.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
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

// 1) nada desenhado de cara: só o montador, os exemplos ficam fechados
ok(await dlg.locator('.pm-vazio').count() === 1, 'montador não começa vazio');
ok(!(await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).isVisible()), 'exemplo pronto aparece de cara');
ok(await dlg.getByRole('button', { name: /Montar com IA/ }).isDisabled(), 'IA ligada no navegador');
ok(await dlg.getByRole('button', { name: /^Construir/ }).isDisabled(), 'Construir sem processo');
await foto(p, '1-montador-vazio');

// 2) descrever: "comercial com 4 fases, implantação e CS" pelo texto
await dlg.getByLabel('Descreva seu processo').fill('comercial com 4 fases, implantação e CS');
await dlg.getByRole('button', { name: 'Montar pelo texto' }).click();
const procs = dlg.locator('.pm-proc');
ok(await procs.count() === 3, 'processos montados: ' + await procs.count());
const com = dlg.getByRole('region', { name: 'Processo Comercial' });
ok(await com.locator('.pm-fase:not(.saida)').count() === 4, 'comercial com 4 fases: ' + await com.locator('.pm-fase:not(.saida)').count());
ok(await com.locator('.pm-lig').count() === 1, 'comercial não ligado à implantação');

// 3) ajustar: renomear, acrescentar fase, juntar Diretoria e tirar
await com.getByLabel('Nome do processo').fill('Vendas B2B');
const vendas = dlg.getByRole('region', { name: 'Processo Vendas B2B' });
await vendas.getByLabel('Nome da fase 1').fill('Lead qualificado');
await vendas.getByRole('button', { name: 'Fase', exact: true }).click();
ok(await vendas.locator('.pm-fase:not(.saida)').count() === 5, 'fase nova não entrou: ' + await vendas.locator('.pm-fase').evaluateAll((e) => e.map((x) => x.className + ':' + x.querySelector('input').value).join(' | ')));
const nomes = await vendas.locator('.pm-fase input[aria-label^="Nome da fase"]').evaluateAll((e) => e.map((x) => x.value));
ok(nomes.indexOf('Nova fase') < nomes.indexOf('Ganho'), 'fase nova depois da conclusão: ' + nomes);
await vendas.getByLabel('Limite de dias da fase Lead qualificado').fill('3');
await dlg.getByRole('button', { name: 'Diretoria', exact: true }).click();
ok(await procs.count() === 4, 'Diretoria não entrou');
await dlg.getByRole('button', { name: 'Tirar o processo Diretoria' }).click();
ok(await procs.count() === 3, 'Diretoria não saiu');
await foto(p, '2-montador-ajustado');

// 4) construir: quadro sem cards, um título por processo, nome do processo só na 1ª fase
await dlg.getByRole('button', { name: /Construir 3 processos/ }).click();
await p.waitForTimeout(2500);
const fases = p.locator('.pipe-el');
const nFases = await fases.count();
ok(nFases === (5 + 1) + 4 + (5 + 1), 'fases no quadro: ' + nFases);
ok(await p.locator('.ppc').count() === 0, 'nasceu com cards');
const comNome = await p.locator('.pipe-nome:not(.so-cor)').allTextContents();
ok(comNome.length === 3, 'nome do processo em mais de uma fase: ' + comNome.join('|'));
ok(await p.getByText('Vendas B2B', { exact: true }).count() >= 1, 'título do processo');
const ligs = await p.locator('.react-flow__edge').evaluateAll((e) => e.length);
ok(ligs >= 14, 'setas: ' + ligs);
await p.getByRole('button', { name: 'Ajustar à tela' }).click().catch(() => {});
await p.keyboard.press('Shift+1').catch(() => {});
await p.waitForTimeout(500);
await foto(p, '3-quadro-montado');

// 5) editar o processo no quadro: fase nova no meio, reordenar e desligar do CS
const kick = p.locator('.pipe-el', { hasText: 'Kickoff' }).first();
await kick.getByRole('button', { name: 'Configurar fase' }).click();
await p.getByRole('button', { name: /Editar processo/ }).click();
const jan = p.getByRole('dialog', { name: /Editar processo Implantação/ });
await jan.waitFor({ timeout: 4000 });
await jan.getByRole('button', { name: 'Fase', exact: true }).click();
await jan.getByLabel(/Nome da fase 4/).fill('Validação');
await jan.getByRole('button', { name: 'Subir Validação' }).click();
ok(await jan.locator('.pm-lig').count() === 1, 'implantação deveria estar ligada ao CS');
await jan.getByRole('button', { name: 'Desligar' }).click();
await foto(p, '4-editar-processo');
await jan.getByRole('button', { name: 'Salvar processo' }).click();
await p.waitForTimeout(600);
ok(await jan.count() === 0, 'janela não fechou');
const impl = await p.locator('.pipe-el').evaluateAll((els) => els.map((e) => ({ t: e.querySelector('.pipe-fase b')?.textContent, x: e.getBoundingClientRect().x, y: Math.round(e.getBoundingClientRect().y) })));
const ordem = impl.filter((f) => ['Kickoff', 'Configuração', 'Treinamento', 'Validação', 'No ar'].includes(f.t)).sort((a, b) => a.x - b.x).map((f) => f.t);
ok(ordem.join('|') === 'Kickoff|Configuração|Validação|Treinamento|No ar', 'ordem no quadro: ' + ordem.join('|'));
ok(await p.locator('.pipe-nome:not(.so-cor)').count() === 3, 'nome do processo repetido depois de editar');
ok(await p.locator('.pipe-el').count() === nFases + 1, 'fase nova não entrou no quadro');
await foto(p, '5-quadro-editado');

// 6) desfazer volta tudo de uma vez
await p.locator('.react-flow__pane').click({ position: { x: 1550, y: 120 } });
await p.keyboard.press('Control+z');
await p.waitForTimeout(500);
ok(await p.locator('.pipe-el').count() === nFases, 'desfazer não voltou a fase: ' + await p.locator('.pipe-el').count());

// 7) fase com card não sai
await p.locator('.pipe-el', { hasText: 'Kickoff' }).first().getByRole('button', { name: 'Novo card' }).click();
await p.waitForTimeout(400);
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
await p.locator('.pipe-el', { hasText: 'Kickoff' }).first().getByRole('button', { name: 'Configurar fase' }).click();
await p.getByRole('button', { name: /Editar processo/ }).click();
const jan2 = p.getByRole('dialog', { name: /Editar processo Implantação/ });
await jan2.waitFor({ timeout: 4000 });
ok(await jan2.getByRole('button', { name: 'Tirar a fase Kickoff' }).isDisabled(), 'deixa tirar fase com card');

console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'processos-tela: sem erros');
await b.close();
process.exit(erros.length ? 1 : 0);
