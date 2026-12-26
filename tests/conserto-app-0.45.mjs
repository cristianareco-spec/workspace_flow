/**
 * Conserto automático (0.45) no app de verdade: a pessoa liga a chave, o agente entrega um trabalho quebrado, o trama testa,
 * devolve a falha, ele conserta, o trama confere de novo, e a pessoa junta. O app, o Git, o npm, os testes do projeto e a
 * pergunta protegida são reais; o agente é um programa de mentira que erra e depois conserta.
 *   npm run build && xvfb-run -a node tests/conserto-app-0.45.mjs [pasta das fotos]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs'; import path from 'node:path';
import { abrirFrota, ambiente, raiz, WIN } from './apoio/app-frota.mjs';
import { responderCamada } from './apoio/pergunta.mjs';
const { _electron } = createRequire(import.meta.url)('playwright'), eletron = createRequire(import.meta.url)('electron'), pasta = process.argv[2];
const CERTA = 'module.exports = (a, b) => a + b', SOMA = `${CERTA};`, TESTE = "const test = require('node:test'), assert = require('node:assert/strict'), soma = require('./soma.js');\ntest('soma dois números', () => { assert.equal(soma(2, 3), 5); });\n";
// o projeto tem o Electron instalado: dentro do app, um arquivo .asar parece uma pasta, e copiar ou apagar as bibliotecas travava aqui
const ASAR = 'node_modules/electron/dist/resources/default_app.asar', asar = fs.readFileSync(path.join(path.dirname(eletron), 'resources/default_app.asar'));
const um = await abrirFrota(pasta, { arquivos: { [ASAR]: asar, 'package.json': JSON.stringify({ name: 'loja', scripts: { test: 'node --test' } }), 'soma.js': `${SOMA}\n`, 'soma.test.js': TESTE, '.gitignore': '.env\nnode_modules\n', '.env': 'CHAVE=da-pessoa\n' } });
const { app, page, ok, foto, ud, proj, T, falhou, fechar, erros, g } = um, LENTO = WIN ? 90_000 : 45_000;
const ate = async (f, oque, ms = LENTO) => { const fim = Date.now() + ms; for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() > fim) { ok(false, `tempo esgotado: ${oque}`); return null; } await new Promise((r) => setTimeout(r, 80)); } };
const junto = (s) => s.replace(/\s+/g, ' ').trim(), perguntas = () => app.evaluate(() => globalThis.__d.msgs), responde = (n) => app.evaluate((_e, x) => { globalThis.__d.resposta = x; }, n);
const cartao = (p, nome) => p.locator('.fr-cartao', { has: p.locator('.fr-titulo', { hasText: nome }) }).first(), sinal = (p, nome) => cartao(p, nome).innerText().then(junto), salas = () => { const d = path.join(ud, 'conferir'); return fs.existsSync(d) ? fs.readdirSync(d).filter((x) => /^[a-f0-9]{8}$/.test(x)) : []; };
let outro;
try {
  await page.evaluate(() => { location.hash = '#/frota'; }); await page.getByRole('button', { name: 'Trazer um projeto' }).or(page.getByRole('button', { name: 'Nova tarefa' })).first().waitFor();
  // a chave, na própria "Nova tarefa": ligar mostra os comandos numa pergunta que só a pessoa responde
  await page.getByRole('button', { name: 'Nova tarefa' }).first().click(); const nova = page.locator('.fr-nova'); await nova.waitFor(); await page.waitForTimeout(500); if (await nova.getByRole('button', { name: /Escolher/ }).count()) await nova.getByRole('button', { name: /Escolher/ }).first().click();
  const chave = nova.getByRole('switch', { name: /Conserto automático/ }); await chave.waitFor(); await ate(async () => /Roda npm test/.test(await nova.innerText()), 'o trama achou o teste do projeto'); ok(await chave.getAttribute('aria-checked') === 'false', 'começa desligado');
  await responde(1); await chave.click(); await ate(async () => (await perguntas()).some((x) => /conserto automático/i.test(x.message)), 'a pergunta aparece'); const p1 = (await perguntas()).find((x) => /conserto automático/i.test(x.message)); ok(p1.protegida && /npm test/.test(p1.detail) && /node --test/.test(p1.detail) && /sem a sua aprovação/.test(p1.detail), `na camada protegida, com o comando à vista: ${JSON.stringify(p1)}`);
  await page.waitForTimeout(900); ok(await chave.getAttribute('aria-checked') === 'false' && !fs.existsSync(path.join(ud, 'frota-conserto.json')), 'com o "não", continua desligado e nada é gravado');
  await responde(0); await chave.click(); await ate(async () => await chave.getAttribute('aria-checked') === 'true', 'com o "sim", liga'); await foto('conserto-1-chave');
  // o agente entrega quebrado; a falha volta para ele, e ele conserta
  await nova.getByLabel('O que você quer?').fill(`Soma com desconto\nescrever soma.js module.exports = (a, b) => a + b + 1;\nescrever desconto.js module.exports = 1;\nguardar esperar 1500;;escrever soma.js ${CERTA}`); await nova.getByRole('button', { name: 'Começar' }).click(); await nova.waitFor({ state: 'detached' });
  if (await page.locator('.fr-painel').count()) { await page.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await page.locator('.fr-painel').waitFor({ state: 'detached' }); }
  ok(await ate(async () => /O trama está conferindo/.test(await sinal(page, 'Soma com desconto')), 'o cartão diz que o trama confere'), 'conferindo'); await foto('conserto-2-conferindo');
  ok(await ate(async () => /Consertando o que falhou/.test(await sinal(page, 'Soma com desconto')), 'a falha voltou para o agente'), 'consertando'); await foto('conserto-3-consertando');
  ok(await ate(async () => /Conferido/.test(await sinal(page, 'Soma com desconto')), 'o trama conferiu de novo'), 'conferido'); await foto('conserto-4-conferido');
  // a conversa conta a história, e o detalhe mostra o que rodou
  await cartao(page, 'Soma com desconto').locator('.fr-titulo').click(); const painel = page.locator('.fr-painel'); await painel.waitFor(); await painel.getByRole('tab', { name: 'Conversa' }).click(); await painel.locator('.cf-fala').first().waitFor(); const falas = (await painel.locator('.cf-fala header b').allInnerTexts()).map(junto);
  ok(JSON.stringify(falas) === JSON.stringify(['O trama mandou a falha para o Claude Code', 'O trama conferiu de novo, e agora passa']), `a conversa: ${JSON.stringify(falas)}`); await foto('conserto-5-conversa');
  await painel.getByRole('tab', { name: 'Resumo' }).click(); const cf = painel.locator('.cf'); await cf.waitFor(); ok(/A conferência passou/.test(await cf.innerText()) && /npm test/.test(await cf.innerText()), `o resumo: ${junto(await cf.innerText())}`); await foto('conserto-6-resumo');
  // nada entrou no projeto ainda; a conferência correu numa sala à parte, sem o .env
  ok(!fs.existsSync(path.join(proj, 'desconto.js')) && g('status', '--porcelain') === '', 'o projeto continua como estava'); const s = salas(); ok(s.length === 1 && !fs.existsSync(path.join(ud, 'conferir', s[0], '.env')) && fs.existsSync(path.join(ud, 'conferir', s[0], 'desconto.js')), `uma sala, com o trabalho e sem o .env: ${s}`);
  // juntar: a pergunta diz que passou
  await painel.getByRole('button', { name: /^Juntar/ }).last().click(); await ate(async () => (await perguntas()).some((x) => /A conferência passou: npm test\./.test(x.detail ?? '')), 'a pergunta de juntar conta o resultado'); await ate(async () => fs.existsSync(path.join(proj, 'desconto.js')), 'entrou no projeto'); ok(um.ler('soma.js').trim() === CERTA, `com a soma certa: ${um.ler('soma.js')}`); await foto('conserto-7-juntou');
  // o agente instalou o Electron na cópia dele: descartar apaga tudo, sem travar
  if (await page.locator('.fr-painel').count()) { await page.locator('.fr-painel').getByRole('button', { name: 'Fechar', exact: true }).click(); await page.locator('.fr-painel').waitFor({ state: 'detached' }); }
  await page.getByRole('button', { name: 'Nova tarefa' }).first().click(); await nova.waitFor(); await page.waitForTimeout(500); await nova.getByLabel('O que você quer?').fill('Trabalho que sai\nescrever sobra.js 1;'); await nova.getByRole('button', { name: 'Começar' }).click(); await nova.waitFor({ state: 'detached' }); await ate(async () => /Conferido/.test(await sinal(page, 'Trabalho que sai')), 'a segunda também confere');
  const dela = () => JSON.parse(fs.readFileSync(path.join(ud, 'frota.json'), 'utf8')).find((x) => /Trabalho que sai/.test(x.titulo))?.copia, copia = await ate(async () => dela(), 'a cópia dela'); for (const f of [ASAR, 'app/release/resources/app.asar']) { fs.mkdirSync(path.dirname(path.join(copia, f)), { recursive: true }); fs.writeFileSync(path.join(copia, f), asar); }
  if (!(await page.locator('.fr-painel').count())) await cartao(page, 'Trabalho que sai').locator('.fr-titulo').click(); const dela2 = page.locator('.fr-painel:not([inert])');
  // a pessoa olha o que mudou antes, e o trama lê o arquivo. Ele não pode ficar preso: no Windows, um arquivo aberto não sai nem é trocado. Aqui no Linux ele sai, e só olhando dá para saber
  await dela2.getByRole('tab', { name: /Mudanças/ }).click(); const nela = dela2.locator('.fr-arqs button', { hasText: 'app/release/resources/app.asar' }).first(); await nela.waitFor({ timeout: LENTO }); await nela.click(); await dela2.locator('.fr-diff').waitFor(); await page.waitForTimeout(500);
  if (process.platform === 'linux') { const le = (f) => { try { return f(); } catch { return []; } }, presos = fs.readdirSync('/proc').filter((x) => /^\d+$/.test(x)).flatMap((p) => le(() => fs.readdirSync(`/proc/${p}/fd`)).flatMap((f) => le(() => [fs.readlinkSync(`/proc/${p}/fd/${f}`)]))).filter((x) => x.startsWith(T) && x.includes('.asar')); ok(!presos.length, `o trama segura estes arquivos: ${[...new Set(presos)].join(', ')}`); }
  const em = Date.now(); await dela2.getByRole('button', { name: 'Descartar' }).click(); await ate(async () => !fs.existsSync(copia), 'descartar apaga a cópia', WIN ? 60_000 : 15_000); ok(fs.existsSync(path.join(proj, ASAR)), 'e o do projeto continua');
  console.log(`descartou em ${Date.now() - em} ms`);
  // fecha e abre: a chave continua ligada, sem perguntar outra vez
  await Promise.race([app.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000)).then(() => app.process().kill('SIGKILL'))]);
  outro = await _electron.launch({ executablePath: eletron, args: [process.env.APP_ASAR || raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40_000, env: ambiente(T) }); const p = await outro.firstWindow(); p.setDefaultTimeout(WIN ? 25_000 : 9000); p.on('pageerror', (e) => erros.push('erro na página: ' + e)); await responderCamada(outro);
  await outro.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].setContentSize(1440, 900); globalThis.__d = { msgs: [], resposta: 0 }; }); await p.waitForTimeout(1200); await p.evaluate(() => { location.hash = '#/frota'; }); await p.getByRole('button', { name: 'Nova tarefa' }).first().click(); const c2 = p.locator('.fr-nova').getByRole('switch', { name: /Conserto automático/ }); await c2.waitFor(); await ate(async () => await c2.getAttribute('aria-checked') === 'true', 'continua ligado depois de abrir de novo');
  ok((await outro.evaluate(() => globalThis.__d.msgs.length)) === 0, 'sem perguntar outra vez'); if (pasta) { await p.waitForTimeout(400); await p.screenshot({ path: `${pasta}/conserto-8-reabriu.png` }); }
  // desliga: para de valer, sem pergunta
  await c2.click(); await ate(async () => await c2.getAttribute('aria-checked') === 'false', 'desliga'); ok((await outro.evaluate(() => globalThis.__d.msgs.length)) === 0, 'desligar não pergunta');
} catch (e) { await falhou(e); }
if (outro) await Promise.race([outro.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000)).then(() => outro.process().kill('SIGKILL'))]);
await fechar();
