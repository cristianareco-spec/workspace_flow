// Manual vivo no app de verdade (0.32): conferência do manual e treinamento guiado, com uma página local no papel do sistema.
// Uso: npm run build && xvfb-run -a node tests/manual-vivo-app-0.32.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };

// "sistema" de mentira: na versão 2, Exportar muda de nome e Excluir some
let versao = 1; const cliques = {};
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/hit') { const b = u.searchParams.get('b'); cliques[b] = (cliques[b] || 0) + 1; r.end('ok'); return; }
  r.setHeader('content-type', 'text/html; charset=utf-8');
  r.end(`<!doctype html><title>Pedidos</title><body style="font:16px sans-serif;margin:40px">
    <h1>Pedidos</h1>
    <p><button>Novo pedido</button> <button>${versao === 1 ? 'Exportar' : 'Exportar planilha'}</button> ${versao === 1 ? '<button>Excluir</button>' : ''} ${versao === 3 ? '<button>Importar</button>' : ''} <button>Ajuda</button> <button>Sair</button></p>
    <p style="margin-top:60px"><label>Cliente <input id="cli"></label></p>
    <script>document.addEventListener('click', (e) => { const b = e.target.closest('button,input'); if (b) fetch('/hit?b=' + encodeURIComponent(b.innerText || 'campo')); });</script>`);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;

const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-mv-'));
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
const page = await app.firstWindow();
if (pasta) await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
const foto = async (n) => { if (pasta) await page.screenshot({ path: `${pasta}/${n}.png` }); };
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

  // explicações a partir dos elementos reais
  await live.getByRole('button', { name: 'Ler tela' }).click(); await page.waitForTimeout(900);
  for (const n of ['Novo pedido', 'Exportar', 'Excluir', 'Cliente']) await live.locator('.live-item').filter({ hasText: new RegExp(n + '$') }).first().click();
  await page.waitForTimeout(400);
  ok(await live.locator('.note-card').count() === 4, 'deviam existir 4 explicações: ' + await live.locator('.note-card').count());

  // 1. conferência com tudo certo
  const conferir = live.getByRole('button', { name: /^Conferi/ });
  await conferir.click();
  await live.locator('.live-banner.conf').waitFor({ timeout: 8000 });
  ok(/Manual em dia: 4/.test(await live.locator('.live-banner.conf').innerText()), 'devia dizer manual em dia: ' + await live.locator('.live-banner.conf').innerText());
  ok(await live.locator('.stale-box').count() === 0, 'nada devia estar desatualizado ainda');
  await live.getByRole('button', { name: 'Fechar aviso' }).click();

  // 2. o sistema muda: um botão troca de nome e outro some
  versao = 2;
  await live.getByRole('button', { name: 'Recarregar' }).click(); await page.waitForTimeout(1800);
  await conferir.click();
  await live.locator('.live-banner.conf').waitFor({ timeout: 8000 });
  const aviso = await live.locator('.live-banner.conf').innerText();
  ok(/2 de 4 explicações desatualizadas: 1 mudou de nome e 1 sumiu/.test(aviso), 'aviso da conferência errado: ' + aviso);
  ok(await live.locator('.stale-box').count() === 2, 'deviam aparecer 2 avisos nas explicações');
  ok(await live.locator('.de-para').first().innerText().then((x) => /Exportar/.test(x)), 'faltou o antes e depois do nome');
  ok(/Conferir \(2\)/.test(await conferir.innerText()), 'o botão Conferir devia mostrar (2)');
  await foto('1-desatualizadas');
  const mudou = live.locator('.note-card.stale').filter({ hasText: 'Exportar planilha' });
  ok(await mudou.count() === 1, 'faltou a sugestão do nome novo');
  await mudou.getByRole('button', { name: /Usar/ }).click(); await page.waitForTimeout(300);
  ok(await live.locator('.stale-box').count() === 1, 'aceitar o nome novo devia tirar o aviso');
  ok(await live.locator('.note-card').filter({ hasText: 'Exportar planilha' }).count() === 1, 'o título devia virar o nome novo');
  ok(/não existe mais/.test(await live.locator('.stale-box').innerText()), 'o Excluir devia aparecer como sumido');
  // o card do quadro guarda o estado (lido depois)

  // 2b. o sistema ganha um botão: aparece como novidade e vira explicação com um clique
  versao = 3;
  await live.getByRole('button', { name: 'Recarregar' }).click(); await page.waitForTimeout(1800);
  await conferir.click(); await page.waitForTimeout(2600);
  ok(await live.locator('.nov-chip').filter({ hasText: 'Importar' }).count() === 1, 'o botão novo devia aparecer como novidade do sistema');
  if (pasta) await page.screenshot({ path: `${pasta}/1b-novidade.png` });
  await live.locator('.nov-box').getByRole('button', { name: 'Dispensar' }).click(); await page.waitForTimeout(300);
  ok(await live.locator('.nov-box').count() === 0, 'dispensar devia tirar o aviso de novidade');

  // 3. treinamento guiado
  await live.locator('.note-card').filter({ hasText: 'Exportar planilha' }).dblclick();
  await live.locator('.note-acao select').selectOption('apontar');
  await live.getByRole('button', { name: 'Pronto' }).click();
  await live.getByRole('button', { name: 'Treinar' }).click(); await page.waitForTimeout(300);
  ok(await live.locator('.tr-campo input').inputValue() === 'Ana', 'o nome de quem treina devia vir preenchido');
  await foto('2-treino-inicio');
  await live.getByRole('button', { name: 'Começar' }).click(); await page.waitForTimeout(900);
  const escudo = live.locator('.live-shield');
  const marca = live.locator('.live-mark.spot');
  const naMarca = async () => { const b = await marca.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
  ok(/PASSO 1 DE 4/.test(await live.locator('.tr-card').innerText()), 'devia começar no passo 1');
  const antes = cliques['Novo pedido'] || 0;
  const eb = await escudo.boundingBox();
  await page.mouse.click(eb.x + eb.width - 30, eb.y + eb.height - 30); await page.waitForTimeout(300);
  ok(/Não é aqui/.test(await live.locator('.tr-msg').innerText()), 'clique fora devia avisar que não é ali');
  ok(/PASSO 1 DE 4/.test(await live.locator('.tr-card').innerText()), 'clique errado não pode avançar');
  ok((cliques.Ajuda || 0) + (cliques.Sair || 0) === 0 && (cliques['Novo pedido'] || 0) === antes, 'clique errado não pode chegar no sistema');
  await foto('3-treino-passo');
  await naMarca(); await page.waitForTimeout(1500);
  ok((cliques['Novo pedido'] || 0) === antes + 1, 'o clique certo devia valer no sistema: ' + JSON.stringify(cliques));
  ok(/PASSO 2 DE 4/.test(await live.locator('.tr-card').innerText()), 'devia ir para o passo 2');
  await naMarca(); await page.waitForTimeout(1500);
  ok(!cliques['Exportar planilha'], 'passo de apontar não pode clicar no sistema');
  ok(/PASSO 3 DE 4/.test(await live.locator('.tr-card').innerText()), 'devia ir para o passo 3');
  await live.locator('.tr-card .miss').waitFor({ timeout: 7000 }).catch(() => erros.push('devia avisar que não achou o botão que sumiu'));
  await live.getByRole('button', { name: 'Pular' }).click(); await page.waitForTimeout(900);
  await naMarca(); await page.waitForTimeout(1500);
  const fim = await live.locator('.tr-card.fim').innerText().catch(() => '');
  ok(/Ainda não foi desta vez/.test(fim) && /3\/4/.test(fim) && /1\s*erro/.test(fim), 'resultado do treino errado: ' + fim);
  ok(await live.locator('.tr-linha').filter({ hasText: 'Ana' }).count() === 1, 'o treino devia aparecer em quem já treinou');
  await foto('4-treino-fim');

  // fecha: o card do quadro mostra o que está desatualizado
  await live.getByRole('button', { name: 'Fechar (Esc)' }).click(); await page.waitForTimeout(1200);
  ok(/1 explicação desatualizada/.test(await page.locator('.web-saude').innerText().catch(() => '')), 'o card do quadro devia avisar 1 explicação desatualizada');
  await foto('5-card');
} catch (e) { erros.push('parou no meio: ' + String(e).slice(0, 400)); await foto('erro'); }
await app.close().catch(() => {}); srv.close(); fs.rmSync(ud, { recursive: true, force: true });
if (erros.length) { console.log('FALHAS:\n- ' + erros.join('\n- ')); process.exit(1); }
console.log('manual vivo no app: sem erros');
