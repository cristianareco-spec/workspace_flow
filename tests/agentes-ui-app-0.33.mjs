// Sessões dos agentes, parte 2 (0.33), no app de verdade: abrir pull request de dentro da sessão,
// interface ao vivo que recarrega quando o agente muda arquivos e fluxograma das telas ligado ao código.
// Projeto Next de exemplo numa pasta temporária; a sessão do agente e o GitHub são simulados no processo principal.
// Uso: npm run build && xvfb-run -a node tests/agentes-ui-app-0.33.mjs [pasta para fotos]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
const { _electron } = req('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };

// servidor do "projeto": conta as cargas de cada tela
const cargas = {};
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x').pathname;
  if (u === '/favicon.ico') { r.statusCode = 404; return r.end(); }
  // conta só a página aberta de verdade (a checagem "servidor de pé?" do card é um fetch, não documento)
  if (q.headers['sec-fetch-dest'] === 'document' || q.headers['sec-fetch-dest'] === 'iframe') cargas[u] = (cargas[u] ?? 0) + 1;
  r.setHeader('content-type', 'text/html; charset=utf-8');
  const corpo = u === '/checkout' ? '<h1>Checkout</h1><p>Pague com Pix</p><a href="/">Voltar</a>'
    : u === '/conta' ? '<h1>Minha conta</h1><p>Pedidos e endereços</p>'
    : '<h1>Loja</h1><p>Produtos em destaque</p><a href="/checkout">Ir para o checkout</a>';
  r.end(`<!doctype html><meta charset="utf-8"><title>Loja</title><body style="font:16px sans-serif;padding:24px">${corpo}</body>`);
});
await new Promise((r) => srv.listen(0, r));
const porta = srv.address().port;

// projeto Next com duas telas que se ligam
const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-loja-'));
const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(proj, f)), { recursive: true }); fs.writeFileSync(path.join(proj, f), t); };
put('package.json', JSON.stringify({ name: 'loja', private: true, scripts: { dev: 'node -e "setTimeout(()=>{},5000)"' }, dependencies: { next: '15.0.0', react: '19.0.0' } }, null, 2));
put('app/page.tsx', "import Link from 'next/link';\nexport default function Home() { return <main><h1>Loja</h1><Link href=\"/checkout\">Ir para o checkout</Link></main>; }\n");
put('app/checkout/page.tsx', "import Link from 'next/link';\nexport default function Checkout() { return <main><h1>Checkout</h1><Link href=\"/\">Voltar</Link></main>; }\n");
put('node_modules/.package-lock.json', '{}');
put('.gitignore', 'node_modules\n');
put('app/conta/page.tsx', 'export default function Conta() { return <main><h1>Minha conta</h1></main>; }\n');
const git = (...a) => execFileSync('git', a, { cwd: proj, stdio: 'ignore' });
git('init', '-q', '-b', 'main'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'início');
git('checkout', '-qb', 'feat/checkout-pix'); git('remote', 'add', 'origin', 'https://github.com/acme/loja.git');

const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-agui-'));
const app = await _electron.launch({ executablePath: req('electron'), args: [raiz, '--no-sandbox', '--user-data-dir=' + ud], timeout: 40000 });
const page = await app.firstWindow();
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1600, 950));
page.on('pageerror', (e) => erros.push('erro na página: ' + e));
await page.evaluate(() => localStorage.setItem('trama-sem-corte', '1')); await page.reload(); await page.waitForLoadState('domcontentloaded'); // conta também o que está fora da tela
const foto = async (n) => { if (pasta) await page.screenshot({ path: `${pasta}/${n}.png` }); };
const agora = Date.now();
// sessão simulada do Claude Code e GitHub simulado
await app.evaluate(({ ipcMain, dialog }, { proj, porta, agora }) => {
  globalThis.__t = { quando: agora - 60000, prs: [], aberto: null };
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [proj] });
  const troca = (canal, fn) => { ipcMain.removeHandler(canal); ipcMain.handle(canal, fn); };
  troca('sessoes:list', async () => [{ agente: 'claude', id: 's1', titulo: 'Checkout com Pix', primeira: 'Troque o cartão pelo Pix', ultima: 'Pronto', pasta: proj, ramo: 'feat/checkout-pix', modelo: 'claude-opus-5-5', mensagens: 2, inicio: agora - 600000, quando: globalThis.__t.quando, ativa: true, cortado: false, retomar: 'claude --resume s1' },
    { agente: 'codex', id: 's2', titulo: 'Página da conta', primeira: 'Crie a conta', ultima: 'Feito', pasta: proj, ramo: 'feat/conta', modelo: 'gpt-5.5-codex', mensagens: 2, inicio: agora - 300000, quando: agora, ativa: false, cortado: false, retomar: null }]);
  troca('sessoes:read', async (_e, agente, id) => id === 's2' ? ({ agente: 'codex', id: 's2', total: 2, cortado: false, ativa: false, retomar: null, quando: agora + 3600000,
    mensagens: [{ papel: 'usuario', texto: 'Crie a página da conta', quando: agora - 300000 }, { papel: 'agente', texto: 'Feito.', quando: agora + 3600000, ferramentas: [{ nome: 'apply_patch', tipo: 'criou', alvo: 'app/conta/page.tsx', arquivo: 'app/conta/page.tsx', depois: 'x' }] }],
    arquivos: [{ arquivo: 'app/conta/page.tsx', editou: 0, criou: 1, leu: 0, quando: agora + 3600000 }] }) : ({ agente: 'claude', id: 's1', total: 2, cortado: false, ativa: true, retomar: 'claude --resume s1', quando: globalThis.__t.quando,
    mensagens: [{ papel: 'usuario', texto: 'Troque o cartão pelo Pix no checkout', quando: agora - 600000 }, { papel: 'agente', texto: 'Pronto: o checkout gera o código Pix.', quando: globalThis.__t.quando, ferramentas: [{ nome: 'Edit', tipo: 'editou', alvo: 'app/checkout/page.tsx', arquivo: 'app/checkout/page.tsx', antes: '<Cartao />', depois: '<Pix />' }] }],
    arquivos: [{ arquivo: 'app/checkout/page.tsx', editou: 1, criou: 0, leu: 1, quando: globalThis.__t.quando }] }));
  troca('proj:git', async () => ({ ramo: 'feat/checkout-pix', aFrente: 0, atras: 0, remoto: true, total: 0, arquivos: [] }));
  troca('nuvem:pr', async (_e, repo, ramo) => { globalThis.__t.prs.push([repo, ramo]); return globalThis.__t.aberto; });
  troca('nuvem:abrirPr', async (_e, repo, ramo, titulo) => { globalThis.__t.pedido = { repo, ramo, titulo }; globalThis.__t.aberto = { numero: 7, url: 'https://github.com/acme/loja/pull/7' }; return globalThis.__t.aberto; });
  troca('proj:run', async () => ({ comando: 'npm run dev', porta, checks: { portaLivre: false } }));
}, { proj, porta, agora });
const t = (f) => app.evaluate(() => globalThis.__t).then(f);
const r = {};
try {
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana');
  await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await page.waitForTimeout(900);
  await page.getByRole('button', { name: /Pular por agora|Continuar/ }).click({ timeout: 2500 }).catch(() => {});
  // 0.37: a boas-vindas da primeira abertura (app novo) fica na frente; Esc pula e deixa a lista de primeiros passos
  await page.waitForSelector('.bv-fundo', { timeout: 2500 }).then(async () => { await page.keyboard.press('Escape'); await page.waitForSelector('.bv-fundo', { state: 'detached', timeout: 5000 }); }).catch(() => {});
  await page.getByRole('button', { name: 'Novo espaço', exact: true }).click();
  await page.getByRole('button', { name: 'Começar mapeando meu projeto de código' }).click();
  const card = page.locator('.dv-agentes').first();
  await card.waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Recolher painel' }).click().catch(() => {});
  await card.locator('.ag-item', { hasText: 'Checkout com Pix' }).click();
  await card.locator('.ag-msgs').waitFor({ timeout: 8000 });
  // ícones reais dos agentes carregam no app instalado (file://), não só no navegador
  r.icones = await card.locator('.ag-novo [data-agente]').evaluateAll((l) => l.map((i) => [i.dataset.agente, i.tagName === 'IMG' ? i.complete && i.naturalWidth > 0 : i.querySelector('path').getBBox().width > 8]));
  ok(r.icones.length === 5 && r.icones.every((x) => x[1]), 'ícone de agente quebrado: ' + JSON.stringify(r.icones));

  // 1. pull request de dentro da sessão
  const prBtn = card.locator('.ag-pr').getByRole('button', { name: 'Abrir pull request' });
  await prBtn.waitFor({ timeout: 8000 });
  r.prConsultado = await t((x) => x.prs.at(-1));
  ok(JSON.stringify(r.prConsultado) === JSON.stringify(['acme/loja', 'feat/checkout-pix']), 'devia procurar o PR do ramo da sessão: ' + JSON.stringify(r.prConsultado));
  await prBtn.click();
  await card.locator('.ag-pr').getByRole('button', { name: 'PR #7 aberto' }).waitFor({ timeout: 5000 });
  await foto('agentes-pr');
  r.pedido = await t((x) => x.pedido);
  ok(r.pedido?.titulo === 'Checkout com Pix' && r.pedido.ramo === 'feat/checkout-pix', 'PR devia ter o título da sessão e o ramo: ' + JSON.stringify(r.pedido));

  // 2. interface ao vivo, clicável, que recarrega quando o agente muda arquivos
  await card.getByRole('button', { name: 'Interface' }).click();
  const ui = page.locator('.react-flow__node-embed', { hasText: 'Interface · Checkout com Pix' });
  await ui.waitFor({ timeout: 8000 });
  for (let i = 0; i < 30 && !cargas['/']; i++) await page.waitForTimeout(500);
  ok(cargas['/'] >= 1, 'a interface não carregou o projeto');
  const rodar = () => page.locator('.react-flow__node-dev').evaluateAll((l) => l.filter((n) => /^\W*Rodar o projeto/.test(n.innerText.trim())).length);
  r.terminalRodar = await rodar();
  ok(r.terminalRodar === 1, 'devia abrir o terminal Rodar ao lado (só um): ' + r.terminalRodar);
  // clicável: o link leva ao checkout dentro do card
  await page.waitForTimeout(800);
  const antesClique = cargas['/checkout'] ?? 0;
  const wv = await app.evaluate(({ webContents }, p) => webContents.getAllWebContents().filter((w) => w.getType() === 'webview' && w.getURL().includes(':' + p)).map((w) => w.id), porta);
  ok(wv.length >= 1, 'não achei a interface carregada no card');
  await app.evaluate(({ webContents }, id) => webContents.fromId(id).executeJavaScript("document.querySelector('a').click()"), wv[0]);
  for (let i = 0; i < 10 && (cargas['/checkout'] ?? 0) === antesClique; i++) await page.waitForTimeout(300);
  ok((cargas['/checkout'] ?? 0) > antesClique, 'o link dentro da interface não navegou (não está clicável)');
  await foto('agentes-interface');
  // o agente mexe de novo no arquivo: a interface recarrega sozinha
  const antes = cargas['/'] + (cargas['/checkout'] ?? 0);
  await app.evaluate(() => { globalThis.__t.quando = Date.now(); });
  await card.getByRole('button', { name: 'Reler agora' }).dispatchEvent('click');
  for (let i = 0; i < 16 && cargas['/'] + (cargas['/checkout'] ?? 0) === antes; i++) await page.waitForTimeout(400);
  r.recarregou = cargas['/'] + (cargas['/checkout'] ?? 0) - antes;
  ok(r.recarregou >= 1, 'a interface não recarregou quando o agente mudou o arquivo');
  // reler sem mudança nova não recarrega
  await page.waitForTimeout(500);
  const parado = cargas['/'] + (cargas['/checkout'] ?? 0);
  await card.getByRole('button', { name: 'Reler agora' }).dispatchEvent('click'); await page.waitForTimeout(2600);
  ok(cargas['/'] + (cargas['/checkout'] ?? 0) === parado, 'recarregou sem o agente ter mudado nada');

  // 3. fluxograma das telas ligado ao código
  const embeds = page.locator('.react-flow__node-embed');
  const antesFluxo = await embeds.count();
  await card.getByRole('button', { name: 'Fluxo das telas' }).dispatchEvent('click');
  await page.locator('.emb-rota', { hasText: '/checkout' }).waitFor({ timeout: 8000 });
  await page.waitForTimeout(2500);
  r.telas = await page.locator('.react-flow__node-embed').evaluateAll((l) => l.map((n) => [n.querySelector('.emb-rota')?.textContent, n.querySelector('.emb-t')?.textContent].filter(Boolean).join(' ')));
  ok(JSON.stringify(r.telas.filter((x) => x.startsWith('/')).sort()) === JSON.stringify(['/ Início', '/checkout Checkout', '/conta Conta']), 'cada tela devia mostrar a rota e o nome dela, mesmo depois de carregar: ' + JSON.stringify(r.telas));
  r.telasNovas = await embeds.count() - antesFluxo;
  ok(r.telasNovas === 3, 'deviam ser 3 telas (início, checkout, conta): ' + JSON.stringify(r.telas));
  r.setas = await page.locator('.react-flow__edge').evaluateAll((l) => l.map((e) => e.textContent.trim()).filter(Boolean));
  r.setasRotulos = await page.locator('.react-flow__edgelabel-renderer').first().evaluate((e) => e.innerText).catch(() => '');
  const tem = (rot) => r.setas.includes(rot) || new RegExp('\\b' + rot + '\\b').test(r.setasRotulos);
  ok(tem('LEVA A'), 'faltou a seta LEVA A entre as telas');
  ok(tem('MUDOU'), 'faltou a seta MUDOU da sessão para a tela que o agente editou');
  ok(tem('CÓDIGO'), 'faltou a seta CÓDIGO da tela para o código dela');
  ok(await page.locator('.react-flow__node-dev', { hasText: 'page.tsx' }).count() >= 1, 'o código da tela mexida não veio para o quadro');
  ok(await rodar() === 1, 'abriu outro terminal Rodar');
  // rodar o fluxo de novo não duplica
  await card.getByRole('button', { name: 'Fluxo das telas' }).dispatchEvent('click'); await page.waitForTimeout(1200);
  ok(await embeds.count() - antesFluxo === 3, 'o fluxo duplicou as telas');
  await foto('agentes-fluxo-telas');

  // 4. abrir outra sessão (com mudança mais nova) não recarrega as telas e consulta o PR do ramo dela
  const total = () => Object.values(cargas).reduce((a, b) => a + b, 0);
  await page.waitForTimeout(4000);
  const semMudanca = total(); const antesTroca = { ...cargas };
  await card.locator('.ag-item', { hasText: 'Página da conta' }).dispatchEvent('click');
  await card.locator('.ag-msgs', { hasText: 'Crie a página da conta' }).waitFor({ timeout: 8000 });
  await page.waitForTimeout(2800);
  ok(total() === semMudanca, 'abrir outra sessão recarregou as telas: ' + JSON.stringify([antesTroca, cargas]));
  r.prOutra = await t((x) => x.prs.at(-1));
  // foto do Guia: volta à sessão do checkout e mostra o card na tela inteira
  await card.locator('.ag-item', { hasText: 'Checkout com Pix' }).dispatchEvent('click');
  await card.locator('.ag-pr').getByRole('button', { name: 'PR #7 aberto' }).waitFor({ timeout: 5000 });
  await card.getByRole('button', { name: 'Expandir' }).dispatchEvent('click'); await page.waitForTimeout(900);
  await foto('agentes-sessao');
  ok(r.prOutra?.[1] === 'feat/conta', 'a outra sessão devia consultar o PR do ramo dela: ' + JSON.stringify(r.prOutra));
} catch (e) { erros.push('parou: ' + (e?.message ?? e).split('\n')[0]); await foto('agentes-erro').catch(() => {}); }
await app.close().catch(() => {});
srv.close();
fs.rmSync(proj, { recursive: true, force: true });
console.log(JSON.stringify({ ...r, setasRotulos: r.setasRotulos?.split('\n'), cargas }));
console.log(erros.length ? `agentes-ui: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'agentes-ui: sem erros');
process.exit(erros.length ? 1 : 0);
