// Versão web (0.44.1): recarregar ou abrir por um link qualquer endereço mostra a tela, e nenhum arquivo do app se perde.
// O mesmo build tem duas portas: index.html para a web e app.html para o app do computador, que abre direto do disco.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/web-recarregar-0.44.mjs
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = process.env.BASE ?? 'http://localhost:4173', dist = path.resolve(import.meta.dirname, '..', 'dist');
let falhas = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { falhas++; console.log('  ✗', m); } };
const b = await chromium.launch();

/* Uma página que anota todo arquivo do app que não veio: resposta de erro, ou a página no lugar de um script. */
const abre = async (nav = b) => {
  const p = await (await nav.newContext({ viewport: { width: 1366, height: 768 } })).newPage(), perdidos = [];
  p.setDefaultTimeout(15000);
  p.on('response', (r) => { const u = r.url(), t = r.request().resourceType(); if ((u.startsWith(url) || u.startsWith('file:')) && (r.status() >= 400 || (/script|stylesheet/.test(t) && /html/.test(r.headers()['content-type'] ?? '')))) perdidos.push(`${r.status()} ${t} ${u}`); });
  p.on('requestfailed', (r) => { if (r.url().startsWith('file:')) perdidos.push(`falhou ${r.url()}`); });
  p.on('pageerror', (e) => perdidos.push(`erro ${e.message}`));
  return { p, perdidos };
};
const desenhou = (p) => p.waitForFunction(() => (document.querySelector('#root')?.innerText ?? '').trim().length > 20, null, { timeout: 12000 }).then(() => true, () => false);

/* ---------- Na web, cada endereço abre direto ---------- */
for (const caminho of ['/', '/espacos', '/frota', '/debug', '/ajuda', '/espacos/nao-existe', '/novelos/nenhum/dentro']) {
  const { p, perdidos } = await abre(); await p.goto(url + caminho);
  ok(await desenhou(p), `${caminho}: a tela aparece`); ok(!perdidos.length, `${caminho}: nenhum arquivo do app se perde ${JSON.stringify(perdidos.slice(0, 2))}`);
  await p.context().close();
}

/* ---------- Dentro de um espaço de verdade: recarregar volta para o mesmo quadro ---------- */
{
  const { p, perdidos } = await abre(); await p.goto(url); await p.waitForSelector('.abertura', { state: 'detached' }).catch(() => {}); await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
  const d = p.getByRole('dialog', { name: 'Novo espaço' });
  await d.getByRole('button').filter({ hasText: /Outro|Em branco|Geral/ }).first().click().catch(() => {});
  await d.getByRole('button', { name: /Começar em branco/ }).first().click();
  await p.waitForSelector('.react-flow__pane'); await p.waitForTimeout(700);
  const antes = p.url(); ok(/\/espacos\/[^/]+$/.test(new URL(antes).pathname), `o espaço abriu num endereço próprio (${new URL(antes).pathname})`);
  await p.reload(); ok(await p.waitForSelector('.react-flow__pane').then(() => true, () => false), 'recarregar dentro do espaço mostra o quadro'); ok(p.url() === antes, 'e o endereço continua o mesmo');
  ok(!perdidos.length, `nenhum arquivo se perde ao recarregar ${JSON.stringify(perdidos.slice(0, 2))}`);
  await p.context().close();
}

/* ---------- A porta do app do computador: do disco, com os caminhos ao lado do arquivo ---------- */
{
  const porta = path.join(dist, 'app.html'); ok(existsSync(porta), 'o build traz a porta do app do computador (app.html)');
  if (existsSync(porta)) {
    const refs = (f) => [...readFileSync(path.join(dist, f), 'utf8').matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((x) => !/^(https?:|data:)/.test(x));
    ok(refs('app.html').length > 2 && refs('app.html').every((x) => x.startsWith('./')), `app.html só tem caminho ao lado dele ${JSON.stringify(refs('app.html').filter((x) => !x.startsWith('./')))}`);
    ok(refs('index.html').length === refs('app.html').length && refs('index.html').every((x) => /^\/[^/]/.test(x)), `index.html só tem caminho da raiz ${JSON.stringify(refs('index.html').filter((x) => !/^\/[^/]/.test(x)))}`);
    ok(readFileSync(porta, 'utf8').replace(/(src|href)="\.\//g, '$1="/') === readFileSync(path.join(dist, 'index.html'), 'utf8'), 'fora os caminhos, as duas portas são iguais (a política de segurança também)');
    const disco = await chromium.launch({ args: ['--allow-file-access-from-files'] }); // o Electron já deixa uma página do disco ler os arquivos dela
    const { p, perdidos } = await abre(disco); await p.goto(`${pathToFileURL(porta)}#/espacos/nao-existe`);
    ok(await desenhou(p), 'do disco, a tela aparece'); await p.reload(); ok(await desenhou(p), 'e volta ao recarregar'); ok(!perdidos.length, `do disco, nenhum arquivo se perde ${JSON.stringify(perdidos.slice(0, 2))}`);
    await disco.close();
  }
  const principal = readFileSync(path.join(dist, '..', 'electron', 'main.cjs'), 'utf8'); const trava = readFileSync(path.join(dist, '..', 'electron', 'porta-principal.cjs'), 'utf8'); ok(/loadFile\(porta\.PAGINA\)/.test(principal) && /PAGINA = path\.join\(__dirname, '\.\.', 'dist', 'app\.html'\)/.test(trava) && !/loadFile\([^)]*'index\.html'/.test(principal), 'o app do computador abre a porta dele');
}
await b.close();
console.log(falhas ? `web-recarregar: ${falhas} de ${n} falharam` : `web-recarregar: ${n} conferências, tudo certo`); process.exit(falhas ? 1 : 0);
