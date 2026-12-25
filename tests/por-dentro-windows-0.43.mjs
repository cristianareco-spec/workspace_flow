// O mapa do projeto ao vivo (0.43), no app de verdade e sem agente nenhum. Feito para rodar também num Windows de verdade
// (.github/workflows/testes-windows.yml): lá os caminhos têm barra invertida, o sistema avisa as mudanças de outro jeito, o Git
// troca o fim das linhas e uma pasta com arquivo aberto não se apaga.
// Uso: npm run build && node tests/por-dentro-windows-0.43.mjs [pasta para fotos]      (no Linux, com xvfb-run -a na frente)
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { responderCamada } from './apoio/pergunta.mjs';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), fotos = process.argv[2];
const erros = [], ok = (c, m) => { if (!c) erros.push(m); console.log(`${c ? 'ok    ' : 'FALHOU'} ${m}`); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? m : `${m}: veio ${JSON.stringify(a)?.slice(0, 300)}`);
if (fotos) fs.mkdirSync(fotos, { recursive: true });

/* ---------- um projeto no disco, com git ---------- */
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-mapa-')), proj = path.join(T, 'Minha loja'), ud = path.join(T, 'dados'), no = (a) => path.join(proj, ...a.split('/'));
fs.cpSync(path.join(raiz, 'tests/apoio/loja/base'), proj, { recursive: true }); fs.writeFileSync(no('.env'), 'BANCO=postgres://loja:segredo-da-loja@localhost/loja\n'); fs.writeFileSync(no('.gitignore'), '.env\nnode_modules\n');
const git = (...a) => execFileSync('git', ['-c', 'user.name=Ana', '-c', 'user.email=ana@exemplo.com', '-c', 'commit.gpgsign=false', ...a], { cwd: proj, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'A loja');
const troca = (a, ...pares) => { let t = fs.readFileSync(no(a), 'utf8'); for (const [x, y] of pares) { if (!t.includes(x)) throw new Error(`${a} não tem ${x}`); t = t.replace(x, y); } fs.writeFileSync(no(a), t); };

const app = await _electron.launch({ executablePath: req('electron'), args: [process.env.APP_ASAR || raiz, '--no-sandbox', `--user-data-dir=${ud}`], timeout: 60000, env: { ...process.env, HOME: T, USERPROFILE: T } });
try {
  const page = await app.firstWindow(); page.setDefaultTimeout(20000); page.on('pageerror', (e) => ok(false, `erro na página: ${e}`));
  await app.evaluate(({ BrowserWindow, dialog }) => { BrowserWindow.getAllWindows()[0].setContentSize(1440, 860); globalThis.__d = { msgs: [], resposta: 0 }; dialog.showMessageBox = async (...a) => { globalThis.__d.msgs.push(a.at(-1)); return { response: 0 }; }; }); await responderCamada(app);
  const foto = async (n) => { if (fotos) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(fotos, `${n}.png`) }); } };
  const ate = async (f, m, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) { ok(true, m); return Date.now() - t0; } await page.waitForTimeout(50); } ok(false, `${m} (esperei ${ms / 1000} s)`); return ms; };
  const ir = (o) => page.evaluate((q) => { location.hash = `#/frota${q}`; }, o ? `?${new URLSearchParams(o)}` : '');
  const linha = (t) => page.locator('.pd-mapa .pd-l', { hasText: t }).first(), ficha = page.locator('.pd-lado'), tem = async (re) => (await page.locator('.pd-mapa .pd-nome').allTextContents()).some((x) => re.test(x));
  await page.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await page.getByRole('button', { name: 'Criar conta do dono e entrar' }).click();
  await page.evaluate(() => localStorage.setItem('trama-preparo', '{"v":1,"visto":true}')); await page.waitForTimeout(1200); if (await page.locator('.bv-fundo').count()) await page.keyboard.press('Escape');

  /* ---------- abrir direto no mapa ---------- */
  await ir(); await page.getByRole('tab', { name: 'Workspace' }).click(); await ir({ dentro: `p:${proj}`, ver: 'mapa' });
  await linha('Checkout').waitFor(); igual(await app.evaluate(() => globalThis.__d.msgs.map((m) => [m.detail, !!m.protegida])), [[proj, true]], 'pasta nova: o app pergunta uma vez só antes de ler');
  igual([await tem(/^Entrar$/), await tem(/\/api\/pedidos$/), await tem(/^Pedido$/), await tem(/^Resend$/)], [true, true, true, true], 'telas, APIs, tabelas e serviços de fora, lidos do disco'); ok(!/segredo-da-loja/.test(await page.content()), 'a senha do .env nunca chega à tela');
  await ate(() => page.locator('.tt-leu').getByText('Ao vivo').isVisible(), 'diz que está ao vivo'); await foto('1-mapa');

  /* ---------- o código muda, e o mapa também ---------- */
  await linha('Checkout').click(); await ficha.getByRole('heading', { name: /Checkout/ }).waitFor();
  troca('server/index.ts', ['app.listen', "app.get('/api/frete', (_req, res) => { res.json({ valor: 12 }); });\napp.listen"]); troca('src/checkout/Checkout.tsx', ['const fechar = ', "const frete = () => chama('GET', '/api/frete');\n  const fechar = "], ['<h1>', '<button onClick={frete}>Ver o frete</button>\n      <h1>']);
  console.log(`       do disco ao mapa em ${await ate(() => tem(/\/api\/frete/), 'a API nova aparece sozinha')} ms`); await foto('2-sozinho');
  // gravar do jeito que os editores gravam: um arquivo novo por cima do antigo
  const tmp = no('server/index.ts.tmp'); fs.writeFileSync(tmp, fs.readFileSync(no('server/index.ts'), 'utf8').replace('/api/frete', '/api/entrega')); fs.renameSync(tmp, no('server/index.ts'));
  await ir({ dentro: `p:${proj}`, ver: 'mapa' }); await ate(() => tem(/\/api\/entrega/), 'gravado por cima, com troca de nome, também aparece');

  /* ---------- o que mudou, e um commit que não mexe em arquivo nenhum ---------- */
  await page.getByRole('tab', { name: /^O que mudou/ }).click(); await ate(async () => /\/api\/entrega/.test(await ficha.innerText()), 'o que mudou desde o último commit'); const lido = async () => (await ficha.innerText()).replace(/\s+/g, ' ');
  ok(/Checkout \(detalhe\) agora chama GET \/api\/frete, que não achei neste projeto\./.test(await lido()), 'a API trocou de nome e a tela não: o trama avisa'); igual(await linha('Checkout').locator('u').innerText(), 'Conferir', 'e o mapa pede para conferir a tela'); await foto('3-mudou');
  const desde = () => page.getByLabel('Comparar desde').evaluate((s) => s.selectedOptions[0]?.text ?? ''); ok(/o último commit/.test(await desde()), 'compara com o último commit');
  git('add', '-A'); git('commit', '-qm', 'Preço da entrega'); await ate(async () => /A loja/.test(await desde()), 'o commit novo é percebido sozinho: agora compara com o de antes dele'); await ate(async () => /\/api\/entrega/.test(await ficha.innerText()), 'e continua contando o que entrou'); await foto('4-commit');
  troca('server/rotas/pedidos.ts', ["pedidos.post('/',", "pedidos.post('/fechar',"]); await ate(async () => /Checkout \(detalhe\) ainda chama POST \/api\/pedidos, que não achei mais\./.test(await lido()), 'uma API que já existia muda de endereço: a tela que ficou chamando é o primeiro aviso'); ok(!/não chama mais/.test(await lido()), 'e o trama não diz que ela parou de chamar'); await foto('5-sem-destino');

  /* ---------- a prova abre o arquivo, e a pasta fica livre depois ---------- */
  await ir({ dentro: `p:${proj}`, ver: 'mapa', foco: 'tela:/checkout/:id' }); await ficha.locator('.pd-lugar').first().click(); const jan = page.locator('.jn'); await jan.locator('.cm-content', { hasText: 'chama(' }).waitFor(); ok(true, 'a prova abre o arquivo dela'); await foto('6-prova'); await jan.getByRole('button', { name: 'Fechar janela' }).click(); await jan.waitFor({ state: 'detached' });
  await ir(); await page.locator('.pd').waitFor({ state: 'detached' }); await page.waitForTimeout(600);
  let livre = ''; try { fs.renameSync(proj, `${proj} 2`); fs.rmSync(`${proj} 2`, { recursive: true }); } catch (e) { livre = e.message; } igual(livre, '', 'fora da tela, o app larga a pasta: dá para renomear e apagar');
} catch (e) { ok(false, String(e.message).split('\n').slice(0, 5).join(' | ')); if (fotos) await app.windows()[0]?.screenshot({ path: path.join(fotos, 'erro.png') }).catch(() => {}); }
await Promise.race([app.close().catch(() => {}), new Promise((r) => setTimeout(r, 8000)).then(() => app.process().kill())]);
try { fs.rmSync(T, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* o Windows ainda segura alguma coisa do app: a pasta é temporária */ }
console.log(erros.length ? `\n${erros.length} falha(s)` : '\ntudo certo'); process.exit(erros.length ? 1 : 0);
