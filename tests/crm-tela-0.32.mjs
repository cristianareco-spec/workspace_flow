// CRM vivo na tela (0.32). Uso: npm run build && npx vite preview --port 4173 & node tests/crm-tela-0.32.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
mkdirSync('shots', { recursive: true });
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 1600, height: 950 } });
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await page.goto('http://localhost:4173/');
await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(700);
// insere pelo menu de elementos
await page.mouse.click(700, 380, { button: 'right' }); await page.waitForTimeout(300);
await page.getByText('Criar aqui…').first().click(); await page.waitForTimeout(350);
await page.locator('.qmenu-busca').fill('CRM vivo'); await page.waitForTimeout(200);
await page.keyboard.press('Enter'); await page.waitForTimeout(600);
ok(await page.locator('.crm-el').count() === 1, 'o card do CRM não nasceu no quadro');
ok(/Nenhum negócio ainda/.test(await page.locator('.crm-el').innerText()), 'card vazio devia dizer que não há negócios');
await page.locator('.crm-el').getByRole('button', { name: 'Abrir' }).click();
const crm = page.getByRole('dialog', { name: 'CRM', exact: true });
await crm.waitFor({ timeout: 8000 });
ok(await crm.getByText('Seu CRM começa com o primeiro negócio').count() === 1, 'faltou a tela de começo');

// cadastro de verdade
await crm.getByRole('button', { name: 'Cadastrar o primeiro' }).click();
const cx = page.getByRole('dialog', { name: 'Novo negócio' });
ok(await cx.getByRole('button', { name: 'Cadastrar' }).isDisabled(), 'não devia cadastrar sem nome');
await cx.getByLabel('Empresa ou cliente').fill('Farmácia Central');
await cx.getByLabel('Pessoa de contato').fill('Júlia Prado');
await cx.getByLabel('WhatsApp').fill('11 91234-5678');
await cx.getByLabel('Valor').fill('8.500');
await cx.getByRole('button', { name: 'Cadastrar' }).click(); await page.waitForTimeout(300);
ok(/1 coisa para fazer hoje/.test(await crm.locator('.crm-hoje-top').innerText()), 'negócio sem próximo passo devia aparecer em Hoje: ' + await crm.locator('.crm-hoje-top').innerText());
ok(/Sem próximo passo/.test(await crm.locator('.crm-tarefa').first().innerText()) && /R\$ 8\.500/.test(await crm.locator('.crm-tarefa').first().innerText()), 'linha de Hoje errada');

// WhatsApp abre com a mensagem pronta (na web abre uma aba; no app abre dentro do Trama)
const [pop] = await Promise.all([page.waitForEvent('popup', { timeout: 5000 }).catch(() => null), crm.getByRole('button', { name: 'WhatsApp' }).first().click()]);
// o site do WhatsApp pode redirecionar para o login: o telefone e a mensagem seguem no endereço
const urlWa = pop ? decodeURIComponent(pop.url()).replace(/\+/g, ' ') : '';
ok(pop && /web\.whatsapp\.com/.test(urlWa) && /phone=5511912345678/.test(urlWa) && /text=Oi Júlia/.test(urlWa), 'link do WhatsApp errado: ' + (pop ? pop.url() : 'não abriu'));
await pop?.close();

// Feito exige o próximo passo
await crm.getByRole('button', { name: 'Feito' }).first().click();
const fx = page.getByRole('dialog', { name: /^Feito:/ });
ok(await fx.getByRole('button', { name: 'Salvar próximo passo' }).isDisabled(), 'Feito devia exigir o próximo passo');
await fx.getByLabel('Próximo passo', { exact: true }).fill('Enviar proposta');
await fx.getByRole('button', { name: 'Em 1 semana' }).click();
await fx.getByRole('button', { name: 'Salvar próximo passo' }).click(); await page.waitForTimeout(300);
ok(/Tudo em dia por hoje/.test(await crm.locator('.crm-hoje-top').innerText()), 'com passo marcado devia sair de Hoje');

// exemplo para as fotos: apaga e carrega
await crm.getByRole('tab', { name: 'Tabela' }).click(); await page.waitForTimeout(200);
ok(await crm.locator('tbody tr').count() === 1 && await crm.locator('tbody input[aria-label="Próximo passo"]').inputValue() === 'Enviar proposta', 'tabela não mostra o negócio');
await crm.locator('tbody input[aria-label="Valor"]').fill('9200'); await page.waitForTimeout(200);
ok(/R\$ 9\.200/.test(await crm.locator('.crm-total').innerText()), 'editar na célula não valeu: ' + await crm.locator('.crm-total').innerText());
await crm.getByRole('button', { name: 'Abrir Farmácia Central' }).click();
const fic = page.getByRole('dialog', { name: 'Ficha de Farmácia Central' });
ok(/Feito: |Contato feito/.test(await fic.locator('.crm-hist').innerText()), 'histórico devia ter o registro do Feito');
ok(/Oi Júlia/.test(await fic.locator('.crm-msg').innerText()), 'ficha devia mostrar a mensagem pronta');
await fic.getByRole('button', { name: 'Apagar' }).click(); await fic.getByRole('button', { name: 'Apagar', exact: true }).click(); await page.waitForTimeout(300);
await crm.getByRole('button', { name: 'Ver com dados de exemplo' }).click(); await page.waitForTimeout(400);

ok(/6 coisas para fazer hoje/.test(await crm.locator('.crm-hoje-top').innerText()), 'exemplo devia ter 6 tarefas: ' + await crm.locator('.crm-hoje-top').innerText());
ok(/Padaria Trigo Bom/.test(await crm.locator('.crm-tarefa').first().innerText()) && /Atrasado/.test(await crm.locator('.crm-tarefa').first().innerText()), 'o atrasado devia vir primeiro');
await page.screenshot({ path: 'shots/crm-hoje.png' });

// Funil: arrastar de etapa e soltar em "perdeu"
await crm.getByRole('tab', { name: 'Funil' }).click(); await page.waitForTimeout(300);
ok(await crm.locator('.crm-col').count() === 4, 'funil devia ter 4 etapas');
const col = (id) => crm.locator(`.crm-col[data-etapa="${id}"]`);
const antes = await col('proposta').locator('.crm-card').count();
await col('novo').locator('.crm-card', { hasText: 'Auto Peças Norte' }).dragTo(col('proposta')); await page.waitForTimeout(300);
ok(await col('proposta').locator('.crm-card').count() === antes + 1, 'arrastar para outra etapa não moveu');
await page.screenshot({ path: 'shots/crm-funil.png' });
await col('conversa').locator('.crm-card', { hasText: 'Studio Fit' }).dragTo(crm.locator('.crm-solta.perdido')); await page.waitForTimeout(300);
await page.getByRole('dialog', { name: 'Por que perdeu?' }).getByRole('button', { name: 'Preço' }).click(); await page.waitForTimeout(300);
ok(await col('conversa').locator('.crm-card', { hasText: 'Studio Fit' }).count() === 0, 'negócio perdido devia sair do funil');
await col('negociacao').locator('.crm-card', { hasText: 'Clínica Vida' }).dragTo(crm.locator('.crm-solta.ganho')); await page.waitForTimeout(300);

// Números
await crm.getByRole('tab', { name: 'Números' }).click(); await page.waitForTimeout(300);
const kp = await crm.locator('.crm-kpis').innerText();
ok(/R\$ 44\.400/.test(kp.replace(/\s+/g, ' ')), 'ganho no mês devia somar a venda nova (25.900 + 18.500): ' + kp.replace(/\s+/g, ' '));
ok(await crm.locator('.crm-fl').count() === 4 && await crm.locator('.crm-barra').count() === 8, 'faltam gráficos');
ok(/Preço/.test(await crm.locator('.crm-graf', { hasText: 'Por que se perde' }).innerText()), 'motivo de perda não apareceu');
await crm.locator('.crm-fl-b').nth(1).hover(); await page.waitForTimeout(200);
await page.screenshot({ path: 'shots/crm-numeros.png' });

// Etapas e meta
await crm.getByRole('button', { name: 'Etapas e meta' }).click();
const aj = page.getByRole('dialog', { name: 'Etapas, mensagens e meta' });
await aj.getByLabel('Meta do mês').fill('80000');
await aj.getByLabel('Mensagem da etapa 1').fill('Olá {nome}! Posso te ligar hoje?');
await aj.getByRole('button', { name: 'Pronto' }).click(); await page.waitForTimeout(200);
ok(/de R\$ 80\.000/.test(await crm.locator('.crm-metao-l').innerText()), 'a meta nova não valeu');

// fecha: o card do quadro resume e os dados continuam
await crm.getByRole('tab', { name: 'Hoje' }).click(); await page.waitForTimeout(200);
await crm.getByRole('button', { name: 'Fechar o CRM' }).click(); await page.waitForTimeout(400);
const card = await page.locator('.crm-el').innerText();
ok(/para fazer hoje/.test(card) && /Meta do mês/.test(card), 'card do quadro não resume: ' + card.replace(/\s+/g, ' '));
await page.locator('.crm-el').screenshot({ path: 'shots/crm-card.png' });
// tema escuro
await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
await page.locator('.crm-el').dblclick(); await crm.waitFor(); await crm.getByRole('tab', { name: 'Números' }).click(); await page.waitForTimeout(300);
await page.screenshot({ path: 'shots/crm-numeros-escuro.png' });
await b.close();
console.log(erros.length ? 'ERROS:\n' + erros.join('\n') : 'crm-tela-0.32: sem erros');
process.exit(erros.length ? 1 : 0);
