// Mapa do sistema no app de verdade (0.32): percorre um sistema de mentira, levanta tudo e exporta o manual.
// Uso: npm run build && xvfb-run -a node tests/mapa-sistema-app-0.32.mjs [pasta para fotos e arquivos]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron, chromium } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };

// Sistema de mentira com menu, fichas, formulário, tela comprida e armadilhas (sair, excluir, download, site de fora).
const visitas = []; let acoes = 0;
const menu = `<nav style="position:fixed;left:0;top:0;bottom:0;width:190px;background:#1E2A44;padding:16px"><b style="color:#fff">Oficina Gestão</b><br><br>
<a href="/">Painel</a><br><a href="/clientes">Clientes</a><br><a href="/pedidos">Pedidos</a><br><a href="/config?tab=usuarios">Configurações</a><br><a href="/relatorio.pdf">Relatório mensal</a><br><a href="https://example.com/">Site</a><br><a href="/logout">Sair</a></nav>
<style>body{font:15px sans-serif;margin:0 0 0 230px;padding:24px;color:#222}nav a{color:#C9D4EE;line-height:2}button{padding:8px 14px;margin:2px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 12px}input,select{padding:6px}</style>
<script>document.addEventListener('click',function(e){if(e.target.closest('button'))fetch('/acao')})</script>`;
const paginas = {
  '/': `<title>Painel</title>${menu}<h1>Painel</h1><p>Resumo do dia com os principais números da operação da empresa.</p><div style="display:flex;gap:12px"><div style="border:1px solid #ccc;border-radius:8px;padding:12px"><h3>Pedidos hoje</h3>42</div><div style="border:1px solid #ccc;border-radius:8px;padding:12px"><h3>Em atraso</h3>3</div></div><p><button>Atualizar</button></p>`,
  '/clientes': `<title>Clientes</title>${menu}<h1>Clientes</h1><p><input type="search" placeholder="Buscar cliente" aria-label="Buscar cliente"> <button>Novo cliente</button> <button title="Gera uma planilha com a lista">Exportar</button></p><table><tr><th>Nome</th><th>Cidade</th></tr><tr><td><a href="/clientes/1">Ana Lima</a></td><td>Recife</td></tr><tr><td><a href="/clientes/2">Bruno Sá</a></td><td>Natal</td></tr><tr><td><a href="/clientes/3">Carla Reis</a></td><td>Belém</td></tr></table><div style="height:1700px"></div><h2>Clientes inativos</h2><p><button>Reativar selecionados</button></p>`,
  '/clientes/:id': `<title>Ficha do cliente</title>${menu}<h1>Ficha do cliente</h1><form onsubmit="return false"><p><label>Nome <input required></label></p><p><label>CPF <input placeholder="Somente números"></label></p><p><label>Senha do portal <input type="password" value="segredo123"></label></p><p><label>Plano <select><option>Básico</option><option>Pro</option></select></label></p><p><label><input type="checkbox"> Recebe e-mails</label></p><p><button>Salvar</button> <button>Cancelar</button> <a href="/clientes/1/excluir">Excluir cliente</a></p></form>`,
  '/pedidos': `<title>Pedidos</title>${menu}<h1>Pedidos</h1><div role="tablist"><button role="tab">Abertos</button><button role="tab">Entregues</button></div><p><button>Novo pedido</button> <button disabled>Faturar</button></p>`,
  '/config': `<title>Configurações</title>${menu}<h1>Configurações</h1><p><a href="/config?tab=usuarios">Usuários</a> | <a href="/config?tab=planos">Planos</a></p><p><button>Convidar usuário</button></p>`,
};
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/acao') { acoes += 1; r.end('ok'); return; }
  if (u.pathname !== '/favicon.ico') visitas.push(u.pathname + u.search);
  const chave = /^\/clientes\/\d+$/.test(u.pathname) ? '/clientes/:id' : u.pathname;
  r.setHeader('content-type', 'text/html; charset=utf-8');
  if (u.pathname === '/config' && u.searchParams.get('tab') === 'planos') { r.end(`<title>Planos</title>${menu}<h1>Planos</h1><p><button>Novo plano</button></p>`); return; }
  r.end(paginas[chave] ? '<!doctype html>' + paginas[chave] : '<!doctype html><title>Erro</title><h1>Não era para vir aqui</h1>');
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;

const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-ms-'));
const saida = pasta || ud;
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
const page = await app.firstWindow();
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const foto = async (n) => { if (pasta) await page.screenshot({ path: `${pasta}/${n}.png` }); };
const salvarEm = (arq) => app.evaluate(({ dialog }, p) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: p }); }, path.join(saida, arq));
try {
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
  // 0.37: a boas-vindas da primeira abertura (app novo) fica na frente; Esc pula e deixa a lista de primeiros passos
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
  await page.getByRole('button', { name: 'Começar em branco' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Tela ao vivo' }).first().click(); await page.waitForTimeout(700);
  const live = page.getByRole('dialog', { name: /Tela ao vivo/ });
  await live.waitFor({ timeout: 8000 });
  await live.getByLabel('Endereço').fill(url); await page.keyboard.press('Enter'); await page.waitForTimeout(2500);

  // 1. levantar o sistema inteiro
  await live.getByRole('button', { name: 'Mapear sistema' }).click();
  await live.getByRole('menuitem', { name: /O sistema inteiro/ }).click();
  await live.locator('.live-banner.mapa').waitFor({ timeout: 6000 });
  await foto('1-levantando');
  await live.locator('.live-banner.conf').waitFor({ timeout: 70000 });
  const fim = await live.locator('.live-banner.conf').innerText();
  ok(/6 telas novas levantadas/.test(fim), 'deviam ser 6 telas (painel, clientes, ficha, pedidos, usuários, planos): ' + fim);
  ok(!visitas.some((v) => /logout|excluir|\.pdf/.test(v)), 'visitou endereço perigoso: ' + visitas.join(' '));
  ok(visitas.filter((v) => /^\/clientes\/\d+$/.test(v)).length === 1, 'devia abrir só uma ficha de cliente: ' + visitas.join(' '));
  ok(acoes === 0, 'o levantamento clicou em botão do sistema: ' + acoes);
  ok(/127\.0\.0\.1:\d+\/$/.test(await live.getByLabel('Endereço').inputValue()), 'devia voltar para a tela inicial: ' + await live.getByLabel('Endereço').inputValue());

  // 2. o manual: revisar
  await live.getByRole('button', { name: /^Manual \(6\)/ }).click();
  const ms = page.getByRole('dialog', { name: 'Manual do sistema' });
  await ms.waitFor({ timeout: 5000 });
  ok(await ms.locator('.ms-telas button').count() === 6, 'o manual devia listar 6 telas');
  await ms.locator('.ms-telas button', { hasText: 'Clientes' }).first().click(); await page.waitForTimeout(500);
  const nomes = await ms.locator('.ms-item-h input').evaluateAll((l) => l.map((i) => i.value));
  for (const n of ['Buscar cliente', 'Novo cliente', 'Exportar', 'Ana Lima', 'Bruno Sá', 'Carla Reis', 'Clientes inativos', 'Reativar selecionados', 'Pedidos', 'Configurações'])
    ok(nomes.includes(n), `faltou "${n}" na tela Clientes (não pode resumir): ${nomes.join(', ')}`);
  const dim = await ms.locator('.ms-foto img').evaluate((i) => ({ w: i.naturalWidth, h: i.naturalHeight }));
  ok(dim.h > dim.w * 1.2, 'a foto devia pegar a tela inteira, de cima a baixo: ' + JSON.stringify(dim));
  const txt = await ms.locator('.ms-item', { has: page.locator('input[value="Exportar"]') }).locator('textarea').inputValue();
  ok(/Gera um arquivo/.test(txt) && /Gera uma planilha com a lista/.test(txt), 'explicação do Exportar devia juntar a regra e a dica do sistema: ' + txt);
  const leva = await ms.locator('.ms-item', { has: page.locator('input[value="Pedidos"]') }).locator('textarea').inputValue();
  ok(/Abre a tela “Pedidos”/.test(leva), 'o link do menu devia dizer para qual tela leva: ' + leva);
  await ms.getByLabel('Quem usa esta tela').fill('Atendimento');
  await ms.getByLabel('Passo a passo').fill('Abra o menu Clientes\nClique em Novo cliente\nPreencha e salve');
  await ms.getByLabel('O que faz: Novo cliente').fill('Abre a ficha em branco para cadastrar um cliente.');
  await page.waitForTimeout(300);
  ok(/1 com texto revisado/.test(await ms.locator('.ms-nome').innerText()), 'devia contar o texto revisado');
  await ms.locator('.ms-n').nth(3).click(); await page.waitForTimeout(500);
  await foto('2-manual');
  // ficha: a senha não pode ter sido levantada
  await ms.locator('.ms-telas button', { hasText: 'Ficha do cliente' }).click(); await page.waitForTimeout(400);
  const ficha = await ms.locator('.ms-lado').evaluate((e) => [...e.querySelectorAll('input,textarea')].map((i) => i.value).join(' | '));
  ok(!/segredo123/.test(ficha), 'o valor de um campo de senha foi levantado');
  ok(/Preenchimento obrigatório/.test(ficha) && /Somente números/.test(ficha) && /Salvar/.test(ficha), 'ficha devia trazer obrigatório, dica e botões: ' + ficha.slice(0, 300));

  // 3. exportar nos três formatos
  await salvarEm('manual.html'); await ms.getByRole('button', { name: 'Exportar HTML' }).click();
  await ms.locator('.ms-msg', { hasText: 'Manual salvo' }).waitFor({ timeout: 20000 });
  await salvarEm('manual.pdf'); await ms.getByRole('button', { name: 'PDF', exact: true }).click();
  await ms.locator('.ms-msg', { hasText: 'manual.pdf' }).waitFor({ timeout: 40000 });
  await salvarEm('manual.doc'); await ms.getByRole('button', { name: 'Word', exact: true }).click();
  await ms.locator('.ms-msg', { hasText: 'manual.doc' }).waitFor({ timeout: 20000 });
  const html = fs.readFileSync(path.join(saida, 'manual.html'), 'utf8');
  ok((html.match(/<article class="tela"/g) || []).length === 6 && (html.match(/src="data:image\/jpeg;base64,/g) || []).length >= 6, 'o HTML devia ter as 6 telas com as fotos dentro');
  ok(!/segredo123/.test(html) && !/127\.0\.0\.1:\d+\/[^<"]*"/.test(html.replace(/<p class="end">[^<]*<\/p>/g, '')), 'o HTML não pode ter senha nem link clicável para o sistema');
  const pdf = fs.readFileSync(path.join(saida, 'manual.pdf'));
  ok(pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 60000, 'PDF inválido ou vazio: ' + pdf.length);
  const doc = fs.readFileSync(path.join(saida, 'manual.doc'), 'utf8');
  ok(doc.startsWith('MIME-Version: 1.0') && (doc.match(/Content-Type: image\/jpeg/g) || []).length === 6, 'o Word devia levar a página e as 6 fotos');

  // 4. refazer o levantamento não perde o texto revisado nem duplica telas
  await ms.getByRole('button', { name: 'Fechar o manual' }).click();
  await live.getByRole('button', { name: 'Fechar aviso' }).click().catch(() => {});
  await live.getByLabel('Endereço').fill(url + 'clientes'); await page.keyboard.press('Enter'); await page.waitForTimeout(2000);
  await live.getByRole('button', { name: 'Mapear sistema' }).click();
  await live.getByRole('menuitem', { name: /Só esta tela/ }).click();
  await live.locator('.live-banner.conf').waitFor({ timeout: 20000 });
  ok(/1 atualizada/.test(await live.locator('.live-banner.conf').innerText()) && await live.getByRole('button', { name: /^Manual \(6\)/ }).count() === 1, 'refazer devia atualizar, não duplicar: ' + await live.locator('.live-banner.conf').innerText());
  await live.getByRole('button', { name: /^Manual \(6\)/ }).click(); await ms.waitFor();
  await ms.locator('.ms-telas button', { hasText: 'Clientes' }).first().click(); await page.waitForTimeout(300);
  ok(await ms.getByLabel('O que faz: Novo cliente').inputValue() === 'Abre a ficha em branco para cadastrar um cliente.' && await ms.getByLabel('Quem usa esta tela').inputValue() === 'Atendimento', 'o texto revisado se perdeu ao refazer');
  ok(acoes === 0, 'algum botão do sistema foi clicado: ' + acoes);
} catch (e) { erros.push('parou no meio: ' + String(e).slice(0, 500)); await foto('erro'); }
await app.close().catch(() => {}); srv.close();

// 5. a central de ajuda exportada funciona sozinha, sem rede
if (fs.existsSync(path.join(saida, 'manual.html'))) {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 950 }, offline: true });
  const p = await ctx.newPage(); const pedidos = []; p.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) pedidos.push(r.url()); }); p.on('pageerror', (e) => erros.push('erro no manual exportado: ' + e));
  await p.goto('file://' + path.join(saida, 'manual.html'));
  ok(await p.locator('.capa').isVisible() && await p.locator('.cd').count() === 6, 'a capa devia mostrar as 6 telas');
  await p.locator('.nav button', { hasText: 'Clientes' }).first().click();
  ok(await p.locator('article.tela.on-pg h2').innerText() === 'Clientes' && await p.locator('article.tela:visible').count() === 1, 'trocar de tela pelo menu não funcionou');
  ok(/Quem usa: Atendimento/.test(await p.locator('article.on-pg .meta').innerText()) && await p.locator('article.on-pg .pas li').count() === 3, 'faltou quem usa ou o passo a passo');
  await p.locator('article.on-pg .fl', { hasText: 'Botões' }).click();
  ok(await p.locator('article.on-pg .it:visible').count() === await p.locator('article.on-pg .it[data-t="botao"]').count(), 'o filtro por tipo não funcionou');
  await p.locator('article.on-pg .fl', { hasText: 'Tudo' }).click();
  await p.locator('article.on-pg .mk').nth(4).click();
  ok(await p.locator('article.on-pg .it.on').count() === 1, 'clicar no número da foto devia destacar a explicação');
  if (pasta) await p.screenshot({ path: `${pasta}/3-central.png` });
  await p.locator('article.on-pg .vai').first().click();
  ok(await p.locator('article.tela.on-pg h2').innerText() !== 'Clientes', 'o botão "Ver a tela" devia trocar de tela');
  await p.locator('#busca').fill('convidar');
  ok(/1 resultado/.test(await p.locator('.achados h2').innerText()), 'a busca devia achar "Convidar usuário": ' + await p.locator('.achados h2').innerText());
  await p.locator('.achados .it').first().click();
  ok(await p.locator('article.tela.on-pg h2').innerText() === 'Configurações', 'o resultado da busca devia abrir a tela certa');
  ok(pedidos.length === 0, 'o manual exportado tentou acessar a rede: ' + pedidos.join(' '));
  await b.close();
} else erros.push('o manual em HTML não foi salvo');
fs.rmSync(ud, { recursive: true, force: true });
if (erros.length) { console.log('FALHAS:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('mapa do sistema no app: sem erros');
