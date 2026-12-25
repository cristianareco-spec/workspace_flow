// Boletim de atualização no app de verdade (0.32): levanta um sistema de mentira, "atualiza" o sistema,
// levanta de novo e confere o boletim, o arquivo exportado e a prova.
// Uso: npm run build && xvfb-run -a node tests/boletim-app-0.32.mjs [pasta para fotos e arquivos]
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

let versao = 1; let acoes = 0; const visitas = [];
const estilo = `<style>body{font:15px sans-serif;margin:0 0 0 230px;padding:24px;color:#222}nav a{color:#C9D4EE;line-height:2}button{padding:8px 14px;margin:2px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 12px}input,select{padding:6px}</style>
<script>document.addEventListener('click',function(e){if(e.target.closest('button'))fetch('/acao')})</script>`;
const menu = () => `<nav style="position:fixed;left:0;top:0;bottom:0;width:190px;background:#1E2A44;padding:16px"><b style="color:#fff">Oficina Gestão</b><br><br>
<a href="/">Painel</a><br><a href="/clientes">Clientes</a><br>${versao === 1 ? '<a href="/pedidos">Pedidos</a><br>' : ''}<a href="/config">Configurações</a><br>${versao === 2 ? '<a href="/estoque">Estoque</a><br>' : ''}<a href="/logout">Sair</a></nav>${estilo}`;
const linhas = (ns) => ns.map((x, k) => `<tr><td><a href="/clientes/${k + 1}">${x}</a></td><td>Recife</td></tr>`).join('');
const paginas = () => ({
  '/': `<title>Painel</title>${menu()}<h1>Painel</h1><p>Resumo do dia com os principais números da operação.</p><div style="border:1px solid #ccc;border-radius:8px;padding:12px;width:200px"><h3>Pedidos hoje</h3>${versao === 1 ? 42 : 57}</div><p><button>Atualizar</button></p>`,
  '/clientes': versao === 1
    ? `<title>Clientes</title>${menu()}<h1>Clientes</h1><p><input type="search" aria-label="Buscar cliente"> <button>Novo cliente</button> <button>Exportar</button></p><table><tr><th>Nome</th><th>Cidade</th></tr>${linhas(['Ana Lima', 'Bruno Sá', 'Carla Reis', 'Davi Luz'])}</table>`
    : `<title>Clientes</title>${menu()}<h1>Clientes</h1><p><input type="search" aria-label="Buscar cliente"> <button>Cadastrar cliente</button> <button>Importar planilha</button></p><table><tr><th>Nome</th><th>Cidade</th></tr>${linhas(['Eva Sol', 'Fábio Rui', 'Gil Paz', 'Hugo Mar'])}</table>`,
  '/clientes/:id': `<title>Ficha do cliente</title>${menu()}<h1>Ficha do cliente</h1><form onsubmit="return false"><p><label>Nome <input required></label></p><p><label>CPF <input${versao === 2 ? ' required' : ''}></label></p><p><label>Senha do portal <input type="password" value="segredo123"></label></p><p><button>Salvar</button></p></form>`,
  ...(versao === 1 ? { '/pedidos': `<title>Pedidos</title>${menu()}<h1>Pedidos</h1><p><button>Novo pedido</button></p>` } : { '/estoque': `<title>Estoque</title>${menu()}<h1>Estoque</h1><p><button>Registrar entrada</button> <button>Registrar saída de material</button></p>` }),
  '/config': `<title>Configurações</title>${menu()}<h1>Configurações</h1><p><button>Convidar usuário</button></p>`,
});
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/acao') { acoes += 1; r.end('ok'); return; }
  if (u.pathname !== '/favicon.ico') visitas.push(u.pathname);
  if (versao === 0 && u.pathname !== '/entrar') { r.statusCode = 302; r.setHeader('location', '/entrar'); r.end(); return; } // sessão vencida: tudo desvia para o login
  if (u.pathname === '/entrar') { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end('<!doctype html><title>Entrar</title><h1>Entrar</h1><form><input aria-label="Usuário"><input type="password" aria-label="Senha"><button>Entrar</button></form>'); return; }
  const pg = paginas()[/^\/clientes\/\d+$/.test(u.pathname) ? '/clientes/:id' : u.pathname];
  r.setHeader('content-type', 'text/html; charset=utf-8');
  if (!pg) { r.statusCode = 404; r.end(`<!doctype html><title>Não encontrada</title>${menu()}<h1>Página não encontrada</h1>`); return; }
  r.end('<!doctype html>' + pg);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;

const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-bol-'));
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
  const levantar = async () => {
    await live.getByRole('button', { name: 'Fechar aviso' }).click({ timeout: 800 }).catch(() => {});
    await live.getByRole('button', { name: 'Mapear sistema' }).click();
    await live.getByRole('menuitem', { name: /O sistema inteiro/ }).click();
    await live.locator('.live-banner.mapa').waitFor({ timeout: 6000 });
    await live.locator('.live-banner.conf').waitFor({ timeout: 80000 });
    return live.locator('.live-banner.conf').innerText();
  };

  // 1. primeiro levantamento: ainda não existe boletim
  const m1 = await levantar();
  ok(/5 telas novas levantadas/.test(m1), 'versão 1 devia ter 5 telas: ' + m1);
  ok(await live.locator('.live-bol').count() === 0, 'não pode haver boletim antes de o sistema mudar');
  // 2. refazer sem o sistema mudar: continua sem boletim (números e nada mais mudaram)
  const m1b = await levantar();
  ok(!/O sistema mudou/.test(m1b) && await live.locator('.live-bol').count() === 0, 'refazer sem mudança não pode gerar boletim: ' + m1b);

  // 2b. sessão vencida no meio do caminho: o levantamento para e não estraga o mapa
  versao = 0;
  await live.getByRole('button', { name: 'Fechar aviso' }).click({ timeout: 800 }).catch(() => {});
  await live.getByRole('button', { name: 'Mapear sistema' }).click();
  await live.getByRole('menuitem', { name: /O sistema inteiro/ }).click();
  await live.locator('.live-banner.conf').waitFor({ timeout: 30000 });
  const mv = await live.locator('.live-banner.conf').innerText();
  ok(/pode ter pedido login de novo/.test(mv) && /Nada foi alterado/.test(mv), 'com a sessão vencida devia parar e avisar: ' + mv);
  ok(await live.getByRole('button', { name: /^Manual \(5\)/ }).count() === 1 && await live.locator('.live-bol').count() === 0, 'sessão vencida não pode mexer no manual nem criar boletim');
  versao = 1;
  await live.getByLabel('Endereço').fill(url); await page.keyboard.press('Enter'); await page.waitForTimeout(2000);

  // 3. o sistema atualiza
  versao = 2;
  const m2 = await levantar();
  ok(/O sistema mudou desde o último levantamento/.test(m2), 'devia avisar que o sistema mudou: ' + m2);
  ok(/1 tela nova/.test(m2) && /1 tela saiu/.test(m2), 'resumo devia citar a tela nova e a que saiu: ' + m2);
  ok(acoes === 0 && !visitas.includes('/logout'), 'o levantamento clicou em botão ou visitou sair');
  await foto('1-aviso');
  await live.locator('.live-bol').click();
  const bo = page.getByRole('dialog', { name: 'Boletim de atualização' });
  await bo.waitFor({ timeout: 5000 });
  const lista = await bo.locator('.bo-telas button').evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  ok(lista.length === 5 && /^Estoque Tela nova/.test(lista[0]) && lista.some((x) => /^Pedidos Saiu do sistema/.test(x)) && lista.some((x) => /^Clientes 3 pontos/.test(x)) && lista.some((x) => /^Ficha do cliente 1 ponto/.test(x)) && lista.some((x) => /^Painel 2 pontos/.test(x)),
    'telas do boletim erradas (esperado: Estoque nova, Painel 2, Clientes 3, Ficha 1, Pedidos saiu; Configurações de fora): ' + lista.join(' | '));
  // Painel: o menu mudou em todas as telas, mas entra uma vez só
  await bo.locator('.bo-telas button', { hasText: 'Painel' }).click(); await page.waitForTimeout(400);
  const pn = await bo.locator('.bo-ponto').evaluateAll((l) => l.map((x) => x.querySelector('.bo-ponto-h').innerText.replace(/\s+/g, ' ').trim() + ' :: ' + x.querySelector('textarea').value));
  ok(pn.length === 2 && /^Novo em 4 telas Estoque/.test(pn[0]) && /^Saiu em 4 telas Pedidos/.test(pn[1]), 'o menu devia entrar uma vez, dizendo em 4 telas: ' + pn.join(' || '));
  ok(!pn.some((x) => /Pedidos hoje/.test(x)), 'número que mudou no painel não é mudança');
  await foto('2-boletim-painel');
  // Clientes
  await bo.locator('.bo-telas button', { hasText: 'Clientes' }).click(); await page.waitForTimeout(400);
  const cl = await bo.locator('.bo-ponto').evaluateAll((l) => l.map((x) => x.querySelector('.bo-ponto-h').innerText.replace(/\s+/g, ' ').trim()));
  ok(cl.join('|') === 'Novo Importar planilha|Mudou de nome Novo cliente → Cadastrar cliente|Saiu Exportar', 'pontos da tela Clientes: ' + cl.join('|'));
  ok(await bo.locator('.bo-obs').count() === 1, 'devia dizer que os registros da lista eram outros');
  ok(await bo.locator('.bo-fig.antes .bo-mk').count() === 2 && await bo.locator('.bo-fig.agora .bo-mk').count() === 2, 'marcadores: antes (nome antigo, Exportar) e agora (Importar, nome novo)');
  const lados = await bo.locator('.bo-fig img').evaluateAll((l) => l.map((i) => i.naturalWidth > 100 && i.src));
  ok(lados.length === 2 && lados[0] && lados[1] && lados[0] !== lados[1], 'devia mostrar duas fotos diferentes: a de antes e a de agora');
  await bo.locator('.bo-ponto .bo-n').nth(1).click(); await page.waitForTimeout(300);
  ok(await bo.locator('.bo-mk.on').count() === 2, 'escolher o ponto devia destacar nas duas fotos');
  await foto('3-boletim-clientes');
  if (pasta) { const tema = await page.evaluate(() => { const r = document.documentElement, t = r.getAttribute('data-theme'); r.setAttribute('data-theme', 'dark'); return t; }); await page.waitForTimeout(200); await foto('3b-boletim-escuro'); await page.evaluate((t) => { if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme'); }, tema); }
  // o instrutor reescreve, dá o recado e dispensa um ponto
  await bo.getByLabel('O que dizer sobre Cadastrar cliente').fill('O botão de cadastrar mudou de nome. Faz a mesma coisa de antes.');
  await bo.getByLabel('Recado para a equipe').fill('Pessoal, o sistema atualiza na segunda.\nLeiam e façam a prova até sexta.');
  await bo.getByRole('button', { name: 'Não é mudança: Exportar' }).click(); await page.waitForTimeout(300);
  ok(await bo.locator('.bo-ponto').count() === 2 && await bo.locator('.bo-volta').count() === 1, 'dispensar devia tirar o ponto e oferecer trazer de volta');
  await bo.locator('.bo-volta').click(); await page.waitForTimeout(300);
  ok(await bo.locator('.bo-ponto').count() === 3, 'trazer de volta não funcionou');
  ok(await bo.getByLabel('O que dizer sobre Cadastrar cliente').inputValue() === 'O botão de cadastrar mudou de nome. Faz a mesma coisa de antes.', 'o texto reescrito se perdeu');
  // ficha: regra nova; a senha nunca aparece
  await bo.locator('.bo-telas button', { hasText: 'Ficha do cliente' }).click(); await page.waitForTimeout(300);
  ok(/agora é obrigatório/.test(await bo.locator('.bo-ponto textarea').first().inputValue()), 'devia avisar que o CPF virou obrigatório');
  await bo.locator('.bo-telas button', { hasText: 'Pedidos' }).click(); await page.waitForTimeout(300);
  ok(await bo.locator('.bo-fig').count() === 1 && await bo.locator('.bo-fig.antes').count() === 1, 'tela que saiu mostra só a foto de antes');
  await foto('4-boletim-saiu');
  ok(/prova de 4 perguntas/.test(await bo.locator('.bo-prova').innerText()), 'a prova devia ter 4 perguntas (Estoque no menu, Importar, nome novo, CPF): ' + await bo.locator('.bo-prova').innerText());

  // 4. exportar
  await salvarEm('boletim.html'); await bo.getByRole('button', { name: 'Exportar HTML' }).click();
  await bo.locator('.ms-msg', { hasText: 'Boletim salvo' }).waitFor({ timeout: 20000 });
  await salvarEm('boletim.pdf'); await bo.getByRole('button', { name: 'PDF', exact: true }).click();
  await bo.locator('.ms-msg', { hasText: 'boletim.pdf' }).waitFor({ timeout: 40000 });
  const html = fs.readFileSync(path.join(saida, 'boletim.html'), 'utf8');
  ok((html.match(/<article class="tela/g) || []).length === 5 && (html.match(/src="data:image\/jpeg;base64,/g) || []).length === 8, 'o HTML devia ter 5 telas e 8 fotos (3 telas com antes e agora, 1 nova, 1 que saiu)');
  ok(!/segredo123/.test(html) && !/Configurações<\/h2>/.test(html), 'o HTML não pode ter senha nem tela que não mudou');
  const pdf = fs.readFileSync(path.join(saida, 'boletim.pdf'));
  ok(pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 40000, 'PDF inválido ou vazio: ' + pdf.length);

  // 5. fechar e reabrir: os ajustes ficaram guardados; concluir limpa tudo
  await bo.getByRole('button', { name: 'Fechar o boletim' }).click();
  await live.locator('.live-bol').click(); await bo.waitFor();
  ok(/Leiam e façam a prova/.test(await bo.getByLabel('Recado para a equipe').inputValue()), 'o recado não ficou guardado');
  await bo.getByRole('button', { name: 'Concluir', exact: true }).click();
  await foto('5-concluir');
  await bo.getByRole('button', { name: 'Concluir boletim' }).click(); await page.waitForTimeout(500);
  ok(await live.locator('.live-bol').count() === 0, 'depois de concluir, o botão do boletim devia sumir');
  ok(await live.getByRole('button', { name: /^Manual \(5\)/ }).count() === 1, 'a tela que saiu devia deixar o manual (ficam 5): ' + await live.locator('.btn', { hasText: 'Manual' }).innerText().catch(() => '?'));
  ok(acoes === 0, 'algum botão do sistema foi clicado: ' + acoes);
} catch (e) { erros.push('parou no meio: ' + String(e).slice(0, 600)); await foto('erro'); }
await app.close().catch(() => {}); srv.close();

// 6. o boletim exportado funciona sozinho, sem rede, e a prova confere os cliques
if (fs.existsSync(path.join(saida, 'boletim.html'))) {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, offline: true });
  const p = await ctx.newPage(); const pedidos = []; p.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) pedidos.push(r.url()); }); p.on('pageerror', (e) => erros.push('erro no boletim exportado: ' + e));
  await p.goto('file://' + path.join(saida, 'boletim.html'));
  ok(/O que mudou no /.test(await p.locator('h1').innerText()), 'título do boletim');
  ok(/Leiam e façam a prova até sexta/.test(await p.locator('.recado').innerText()), 'faltou o recado');
  ok((await p.locator('.num b').allInnerTexts()).join(',') === '3,1,2,2,3', 'números da capa (3 telas mudaram, 1 nova, 2 novos, 2 com nome/regra, 3 saíram): ' + (await p.locator('.num b').allInnerTexts()).join(','));
  ok(/Faz a mesma coisa de antes/.test(await p.locator('article', { hasText: 'Cadastrar cliente' }).first().innerText()), 'o texto do instrutor devia estar no arquivo');
  if (pasta) await p.screenshot({ path: `${pasta}/6-arquivo-capa.png` });
  const art = p.locator('article.tela-mudou', { has: p.locator('h2', { hasText: /^Clientes$/ }) });
  await art.scrollIntoViewIfNeeded(); await art.locator('.mu').nth(1).click(); await p.waitForTimeout(300);
  ok(await art.locator('.mk.on').count() === 2 && await art.locator('.mu.on').count() === 1, 'clicar no ponto devia destacar nas duas fotos');
  if (pasta) await p.screenshot({ path: `${pasta}/7-arquivo-tela.png` });
  // prova: erra uma vez de propósito, depois acerta todas
  await p.locator('.ir-prova').click(); await p.locator('#comecar').click();
  const total = Number((await p.locator('.q-prog').innerText()).split(' de ')[1]);
  ok(total === 4, 'a prova devia ter 4 perguntas: ' + total);
  const frases = [];
  for (let k = 0; k < total; k += 1) {
    await p.waitForFunction((n) => document.querySelector('.q-prog')?.textContent?.startsWith(String(n + 1)), k);
    frases.push(await p.locator('.q-frase').innerText());
    await p.locator('.q-foto img').evaluate((i) => i.complete || new Promise((r) => { i.onload = r; }));
    if (k === 0) { await p.locator('.q-foto').click({ position: { x: 700, y: 300 } }); ok(/Não é aí/.test(await p.locator('.q-msg').innerText()), 'clique errado devia avisar'); ok(await p.locator('.q-top').evaluate((e) => e.getBoundingClientRect().top) === 0, 'a barra da pergunta devia ficar fixa no alto'); if (pasta) await p.screenshot({ path: `${pasta}/8-prova.png` }); }
    const cx = await p.evaluate(() => { const D = JSON.parse(document.getElementById('dados').textContent); const n = parseInt(document.querySelector('.q-prog').textContent, 10) - 1; const q = D.perguntas[n]; const a = D.telas[q.tela].find((x) => x.i === q.alvo); const r = document.querySelector('.q-foto').getBoundingClientRect(); document.querySelector('.q-corpo').scrollTop = Math.max(0, a.y * r.height - 200); const r2 = document.querySelector('.q-foto').getBoundingClientRect(); return { x: r2.left + (a.x + a.w / 2) * r2.width, y: r2.top + (a.y + a.h / 2) * r2.height }; });
    await p.mouse.click(cx.x, cx.y);
  }
  await p.locator('.q-fim').waitFor({ timeout: 4000 });
  ok(frases.some((f) => /“Novo cliente” mudou de nome/.test(f) && !/Cadastrar/.test(f)) && frases.some((f) => /“Importar planilha”/.test(f)) && frases.some((f) => /obrigatório/.test(f)), 'perguntas da prova: ' + frases.join(' | '));
  ok(/3 de 4 de primeira/.test(await p.locator('.q-fim h2').innerText()) && /1 clique errado/.test(await p.locator('.q-fim p').innerText()), 'resultado da prova: ' + await p.locator('.q-fim').innerText());
  ok(/Refaça a prova/.test(await p.locator('.q-fim .tg').innerText()), '3 de 4 fica abaixo de 80%: devia pedir para refazer');
  if (pasta) await p.screenshot({ path: `${pasta}/9-prova-fim.png` });
  ok(pedidos.length === 0, 'o boletim exportado tentou acessar a rede: ' + pedidos.join(' '));
  // sem JavaScript (como no PDF): tudo aparece em sequência e a prova não
  const ctx2 = await b.newContext({ javaScriptEnabled: false, offline: true }); const p2 = await ctx2.newPage(); await p2.goto('file://' + path.join(saida, 'boletim.html'));
  ok(await p2.locator('article.tela:visible').count() === 5 && !(await p2.locator('#prova').isVisible()), 'sem JavaScript devia mostrar as 5 telas e esconder a prova');
  await b.close();
} else erros.push('o boletim em HTML não foi salvo');
fs.rmSync(ud, { recursive: true, force: true });
if (erros.length) { console.log('FALHAS:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('boletim no app: sem erros');
