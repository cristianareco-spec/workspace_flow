/**
 * As Conexões da IA no aplicativo de verdade (0.49): trazer uma ferramenta pelo endereço, entrar pela página dela, mudar o nível com a pergunta
 * protegida, fechar, abrir de novo e desligar. A chave não aparece em arquivo nenhum em texto puro.
 *   npm run build && xvfb-run -a node tests/conexoes-app-0.49.mjs       O fabricante é de mentira e mora neste computador.
 */
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
import { abrir, entrar, T } from './apoio/app-047.mjs';
const { servidorMcp, navegador } = createRequire(import.meta.url)('./apoio/servidor-mcp.cjs'), erros = []; let n = 0; const ok = (c, m) => { n++; if (!c) erros.push(m); }, espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ate = async (f, m, ms = 15000) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (await f().catch(() => false)) { n++; return true; } await espera(80); } ok(false, `esperou demais: ${m}`); return false; };
const s = await servidorMcp({}), todos = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? todos(path.join(d, x.name)) : x.isFile() ? [path.join(d, x.name)] : []));
try {
  const a = await abrir(), { page: p } = a; await entrar(p);
  const abreAba = async (q) => { await q.getByRole('button', { name: 'Integrações' }).first().click(); await q.getByRole('tab', { name: 'Conexões da IA' }).click(); await q.locator('[data-cx=vercel]').waitFor(); }, jan = p.locator('.cx-jan'), nossa = p.locator('[data-cx^="minha-"]');
  await abreAba(p); ok(!(await p.getByText('Isto é um exemplo').count()), 'no aplicativo não é exemplo');
  await p.getByRole('button', { name: /Trazer outra/ }).click(); await jan.getByLabel('Nome').fill('Estoque'); await jan.getByLabel(/Endereço/).fill(s.url); await jan.getByRole('button', { name: 'Continuar' }).click(); await jan.getByText('Ligar Estoque à IA').waitFor();
  await jan.getByRole('radio', { name: 'Perguntar antes de mudar' }).click(); await jan.getByRole('button', { name: 'Entrar com a minha conta' }).click(); let url = ''; await ate(async () => (url = (await a.reg()).find((x) => x.startsWith('openExternal '))?.slice(13) ?? ''), 'a página oficial abre no navegador do computador'); ok(url.startsWith(new URL(s.url).origin), `e é a do fabricante: ${url.slice(0, 80)}`);
  const v = await navegador(url); ok(v?.st === 200 && !v.onde.includes('erro'), `a volta chega ao trama: ${JSON.stringify(v).slice(0, 200)}`); await ate(() => jan.getByText('Estoque está ligada').isVisible(), 'ligou'); const antes = jan.getByRole('radio', { name: 'Perguntar antes de mudar' }); ok(await antes.isChecked(), 'com o nível escolhido');
  // liberar mais do que ler passa pela pergunta protegida: o não segura, e o sim muda
  const nivel = jan.getByRole('radio', { name: 'Mudar sem perguntar' }); await a.responde(1); await nivel.click(); await ate(async () => (await a.reg()).some((x) => /^pergunta /.test(x)), 'pergunta na janela protegida'); await espera(1200); ok(await antes.isChecked(), 'o não segura o nível'); await a.responde(0); await nivel.click(); await ate(() => nivel.isChecked().then(async (x) => x && /Mudar sem perguntar/.test(await nossa.innerText())), 'o sim muda'); await jan.getByRole('radio', { name: 'Só ler' }).click(); await ate(async () => /Só ler/.test(await nossa.innerText()), 'descer não precisa de pergunta');
  await jan.getByRole('button', { name: 'Testar' }).click(); await ate(() => jan.getByText(/^Funciona\./).isVisible(), 'testar responde'); await p.keyboard.press('Escape');
  const cifra = await a.app.evaluate(({ safeStorage }) => safeStorage.isEncryptionAvailable()); ok(cifra || process.platform === 'linux', 'o sistema cifra o cofre'); // o Linux dos testes não tem chaveiro: lá o cofre fica de fora da conta
  const cofre = todos(a.D).filter((f) => cifra || path.basename(f) !== 'chaves.bin').filter((f) => { const t = fs.readFileSync(f).toString('latin1'); return [...s.acessos.keys?.() ?? s.acessos].some((k) => t.includes(k)); }); ok(!cofre.length, `a entrada não fica em texto puro: ${cofre}`);
  await ate(async () => fs.existsSync(path.join(a.D, 'chaves.bin')), 'o cofre existe'); ok(!a.falhas.length, `erros da página: ${a.falhas}`); await espera(600); await a.app.close();
  // de novo: continua ligada, e desligar apaga
  const { _electron } = createRequire(import.meta.url)('playwright'), R = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..'), b = await _electron.launch({ executablePath: createRequire(import.meta.url)('electron'), args: [R, '--no-sandbox', `--user-data-dir=${a.D}`], env: { ...process.env, HOME: a.casa, USERPROFILE: a.casa } }), q = await b.firstWindow(); q.setDefaultTimeout(12000);
  await espera(2500); if (await q.locator('.bv-fundo').count()) await q.keyboard.press('Escape'); await abreAba(q); ok(/Só ler/.test(await q.locator('[data-cx^="minha-"]').innerText()), 'fechou e abriu, continua ligada'); await q.locator('[data-cx^="minha-"]').click(); const j2 = q.locator('.cx-jan'); await j2.getByRole('button', { name: 'Desligar' }).click(); await j2.getByRole('button', { name: 'Desligar' }).click(); await ate(async () => !/Só ler/.test((await q.locator('[data-cx^="minha-"]').count()) ? await q.locator('[data-cx^="minha-"]').innerText() : ''), 'desligou'); await b.close();
} catch (e) { erros.push(String(e.stack ?? e).slice(0, 900)); }
await s.fechar(); try { fs.rmSync(T, { recursive: true, force: true, maxRetries: 5 }); } catch { /* o Windows ainda segura a pasta */ }
console.log(erros.length ? `FALHAS:\n- ${erros.join('\n- ')}` : `conexoes-app: ${n} conferências, sem erros`); process.exit(erros.length ? 1 : 0);
