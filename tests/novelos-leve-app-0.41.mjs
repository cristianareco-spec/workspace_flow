// Novelos mais leves (0.41), no app de verdade: Electron, um Claude Code simulado instalado no computador
// e o servidor MCP real do trama no meio. Confere o que a IA recebe (ferramentas enxutas, instruções uma vez só),
// a leitura por pedaço, os atalhos com a mesma trava e as mesmas regras de fase, e o medidor de gasto.
// Não gasta IA: o "claude" é um script deste teste, numa pasta de usuário temporária.
// Uso: npm run build && xvfb-run -a node tests/novelos-leve-app-0.41.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-novleve-'));
const casa = path.join(base, 'casa'), ud = path.join(base, 'dados');
fs.mkdirSync(path.join(casa, '.local', 'bin'), { recursive: true }); fs.mkdirSync(ud);
const REG = path.join(casa, 'registro.json');

// O "Claude Code": fala com o servidor MCP que o app configurou e segue um roteiro.
fs.writeFileSync(path.join(casa, '.local', 'bin', 'claude'), `#!${process.execPath}
const fs = require('fs'), { spawn } = require('child_process');
const a = process.argv.slice(2);
if (a[0] === '--version') { console.log('2.1.0 (Claude Code)'); process.exit(0); }
if (a[0] === 'auth') { console.log(JSON.stringify({ loggedIn: true })); process.exit(0); }
let pedido = ''; process.stdin.on('data', (c) => { pedido += c; }).on('end', async () => {
  const cfg = JSON.parse(fs.readFileSync(a[a.indexOf('--mcp-config') + 1], 'utf8')).mcpServers.trama;
  const s = spawn(cfg.command, cfg.args, { env: { ...process.env, ...cfg.env }, stdio: ['pipe', 'pipe', 'inherit'] });
  let buf = '', n = 0; const espera = new Map();
  s.stdout.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); espera.get(m.id)?.(m.result ?? m.error); } });
  const rpc = (method, params) => new Promise((r) => { const id = ++n; espera.set(id, r); s.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\\n'); });
  const usa = async (name, args) => { const r = await rpc('tools/call', { name, arguments: { espaco_id: esp, ...args } }); return { ok: !r.isError, t: r.content[0].text, n: r.content[0].text.length }; };
  const esp = /espaco_id ([\\w-]+)/.exec(pedido)[1];
  const reg = { pedido, letrasPedido: pedido.length };
  try {
    reg.inicio = await rpc('initialize', {});
    reg.ferramentas = (await rpc('tools/list', {})).tools;
    const p = {}; reg.passos = p;
    p.resumo = await usa('ler_quadro', { resumo: true });
    const fases = JSON.parse(p.resumo.t).elementos.filter((e) => e.tipo === 'fase_pipe');
    const [lead, reuniao, proposta] = ['Lead', 'Reunião', 'Proposta'].map((t) => fases.find((f) => f.titulo === t).id);
    p.muitos = await usa('criar_card', { cards: Array.from({ length: 60 }, (_, i) => ({ fase_id: lead, titulo: 'Cliente ' + (i + 1), notas: 'Conversa longa com o cliente sobre o que ele precisa. '.repeat(14), campos: { Valor: 'R$ ' + (i + 1) * 100 } })) });
    p.regra = await usa('editar_elementos', { mudancas: [{ id: proposta, mais: { regras: [{ quando: 'entrar', fazer: 'exigir', campos: ['Orçamento'] }] } }] });
    p.inteiro = await usa('ler_quadro', {});
    p.fase = await usa('ler_quadro', { fase: 'Lead', busca: 'cliente 7' });
    const c7 = JSON.parse(p.fase.t).elementos.find((e) => e.titulo === 'Cliente 7');
    p.mover = await usa('mover_card', { cards: [{ card_id: c7.id, para_fase: reuniao, responsavel: 'Ana' }] });
    p.barrado = await usa('mover_card', { cards: [{ card_id: c7.id, para_fase: proposta }] });
    p.liberado = await usa('mover_card', { cards: [{ card_id: c7.id, para_fase: proposta, campos: { 'Orçamento': 'R$ 9.000' } }] });
    p.depois = await usa('ler_quadro', { ids: [c7.id] });
    p.anotar = await usa('anotar', { notas: ['Cliente 7 andou.'] });
    p.campos = await usa('ver_campos', { tipos: ['widget'] });
    p.semFase = await usa('criar_card', { cards: [{ titulo: 'Solto' }] });
    p.apagar = await usa('excluir_elementos', { ids: [c7.id] });
  } catch (e) { reg.erro = String(e.stack || e); }
  fs.writeFileSync(${JSON.stringify(REG)}, JSON.stringify(reg));
  s.kill();
  const diz = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
  diz({ type: 'stream_event', event: { delta: { type: 'text_delta', text: 'Movi o Cliente 7 para Proposta.' } } });
  diz({ type: 'result', is_error: false, result: 'ok', num_turns: 14, total_cost_usd: 0.0421, usage: { input_tokens: 1200, cache_creation_input_tokens: 9000, cache_read_input_tokens: 80000, output_tokens: 1500 } });
});
`, { mode: 0o755 });

const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], env: { ...process.env, HOME: casa }, timeout: 40000 });
const page = await app.firstWindow();
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.setDefaultTimeout(30000);
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const foto = async (n) => { if (pasta) await page.screenshot({ path: path.join(pasta, n + '.png') }); };
try {
  await page.evaluate(() => { localStorage.setItem('trama-leve', 'sempre'); localStorage.setItem('trama.integrar.visto', '1'); });
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Novo espaço' });
  await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click();
  await dlg.getByLabel('Descreva seu processo').fill('Comercial: Lead, Reunião, Proposta, Ganho');
  await dlg.getByRole('button', { name: 'Montar pelo texto' }).click();
  await dlg.getByRole('button', { name: /Construir/ }).click();
  await page.waitForSelector('.pipe-el'); await page.waitForTimeout(800);

  await page.evaluate(() => { location.hash = '#/novelos'; });
  await page.waitForSelector('.nv-oficios');
  await page.getByRole('button', { name: 'Usar o modelo Despachante' }).click();
  const z = page.getByRole('dialog', { name: 'Criar um novelo' });
  await z.getByLabel(/^Nome/).fill('Zé');
  await z.getByRole('button', { name: /Pronto/ }).dispatchEvent('click');
  await z.getByRole('button', { name: 'Criar novelo', exact: true }).dispatchEvent('click');
  await page.getByRole('button', { name: 'Chamar num espaço' }).first().click();
  await page.locator('.nv-esp').first().click();
  await page.waitForSelector('.nv-el'); await page.waitForTimeout(600);
  await page.locator('.nv-el').getByLabel(/Pedido para/).fill('Leve o Cliente 7 até a proposta');
  await page.locator('.nv-el').getByLabel(/Pedido para/).press('Enter');
  await page.waitForSelector('.nv-el .nv-st.st-revisao', { timeout: 45000 });
  await page.waitForTimeout(500);
  await foto('leve-app-1-revisar');

  const g = JSON.parse(fs.readFileSync(REG, 'utf8')), p = g.passos ?? {};
  ok(!g.erro, 'o roteiro parou: ' + g.erro);
  const letras = JSON.stringify(g.ferramentas).length, nomes = g.ferramentas.map((t) => t.name);
  // 1) o que vai em toda volta
  ok(letras < 15000, `ferramentas com ${letras} letras (meta 15.000)`);
  ok(g.inicio.instructions.length < 200, 'as instruções foram duas vezes: ' + g.inicio.instructions.length);
  ok(g.letrasPedido < 8000 && /ver_campos/.test(g.pedido) && !/Arquitetura de software/.test(g.pedido), 'pedido com ' + g.letrasPedido + ' letras');
  ok(['mover_card', 'criar_card', 'anotar', 'ver_campos'].every((f) => nomes.includes(f)) && !nomes.includes('excluir_elementos'), 'ferramentas do contrato: ' + nomes);
  // 2) leitura por pedaço
  ok(p.muitos?.ok, 'criar 60 cards: ' + p.muitos?.t);
  const inteiro = JSON.parse(p.inteiro.t);
  ok(p.inteiro.n <= 24500 && /fase|busca/.test(inteiro.aviso ?? ''), `quadro grande devia vir como índice: ${p.inteiro.n} letras, aviso ${inteiro.aviso}`);
  const fase = JSON.parse(p.fase.t);
  ok(p.fase.n < 4000 && fase.elementos.some((e) => e.titulo === 'Cliente 7' && /Conversa longa/.test(JSON.stringify(e))), `só o pedaço, com o conteúdo: ${p.fase.n} letras`);
  // 3) atalhos com a mesma trava e as mesmas regras
  ok(p.mover.ok, 'mover: ' + p.mover.t);
  ok(/Orçamento/.test(p.barrado.t), 'a regra da fase devia barrar sem o campo: ' + p.barrado.t);
  ok(p.liberado.ok, 'com o campo, anda: ' + p.liberado.t);
  const c7 = JSON.parse(p.depois.t).elementos.find((e) => e.titulo === 'Cliente 7');
  const proposta = JSON.parse(p.resumo.t).elementos.find((e) => e.titulo === 'Proposta').id;
  ok(c7?.fase_pipe === proposta && /Responsáveis: Ana/.test(c7.resumo), 'o card não chegou em Proposta: ' + JSON.stringify(c7).slice(0, 300));
  ok(p.anotar.ok, 'anotar: ' + p.anotar.t);
  ok(p.campos.ok && /minimo/.test(p.campos.t) && /como_usar/.test(p.campos.t), 'ficha dos campos: ' + p.campos.t.slice(0, 200));
  ok(!p.semFase.ok && /fase/.test(p.semFase.t), 'card sem fase devia explicar: ' + p.semFase.t);
  ok(!p.apagar.ok && /contrato/i.test(p.apagar.t), 'apagar não está no contrato: ' + p.apagar.t);
  // 4) na tela e no medidor
  ok(await page.getByText('Movi o Cliente 7 para Proposta.').count() > 0, 'a resposta não apareceu no card');
  await app.close();
  const t = JSON.parse(fs.readFileSync(path.join(ud, 'dados.json'), 'utf8')).state.trabalhos[0], m = t.gasto ?? {};
  ok(m.entrada === 1200 && m.gravado === 9000 && m.lido === 80000 && m.saida === 1500 && m.voltas === 14 && m.custo === 0.0421, 'medidor: ' + JSON.stringify(m).slice(0, 300));
  ok(t.usados.tokens === 1200 + 9000 + 1500 + 8000, 'orçamento: ' + t.usados.tokens);
  ok(m.leitura?.ler_quadro?.vezes === 4 && m.leitura.mover_card?.vezes === 3 && m.fixo > 10000 && m.fixo < 22000, 'leitura anotada: ' + JSON.stringify(m.leitura) + ' fixo ' + m.fixo);
  console.log(`Vai em toda volta: ${letras} letras de ferramentas e ${g.letrasPedido} de pedido. Quadro inteiro: ${p.inteiro.n}. Só o pedaço: ${p.fase.n}.`);
} catch (e) { erros.push('falhou: ' + String(e).slice(0, 1500)); await foto('leve-app-erro').catch(() => {}); }
await app.close().catch(() => {});
fs.rmSync(base, { recursive: true, force: true });
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') : 'novelos-leve-app: sem erros');
process.exit(erros.length ? 1 : 0);
