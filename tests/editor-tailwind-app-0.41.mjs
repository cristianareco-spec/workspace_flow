/**
 * Edição visual num projeto com Tailwind, no app de verdade (0.41).
 *
 * O Tailwind cria regras que só existem na página (.text-white, .px-4), e a página diz que elas vêm do arquivo de estilos.
 * Gravar uma delas ali mudaria todos os elementos com a mesma classe. O teste mexe num botão e confere, no disco, que o
 * arquivo continua igual e que o pedido para a IA fala só daquele botão. Depois mexe num cartão com regra própria, e essa grava.
 *
 *   npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node tests/editor-tailwind-app-0.41.mjs [pasta das fotos]
 */
import { createRequire } from 'node:module';
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url), { _electron } = req('playwright'), raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), fotos = process.argv[2];
const erros = [], ok = (v, o) => { if (!v) erros.push(o); console.log(v ? '  ok  ' : 'FALHOU', o); }, espera = (ms) => new Promise((r) => setTimeout(r, ms));
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-tailwind-')), proj = path.join(T, 'loja'), ud = path.join(T, 'dados'), css = path.join(proj, 'src', 'index.css');
fs.mkdirSync(path.join(proj, 'src'), { recursive: true }); fs.writeFileSync(path.join(proj, 'package.json'), '{"name":"loja","private":true}\n');
const ANTES = '@import "tailwindcss";\n\n.cartao {\n  padding: 8px;\n  border: 1px solid #ddd;\n}\n'; fs.writeFileSync(css, ANTES);
// como o Vite serve: o estilo pronto dentro da página, com o endereço do arquivo que o gerou
const pagina = () => `<!doctype html><meta charset="utf-8"><title>Loja</title><style data-vite-dev-id="${css.replace(/\\/g, '/')}">/*! tailwindcss v4.3.5 | MIT License */\n.cartao{padding:8px;border:1px solid #ddd}@layer utilities{.bg-orange-600{background-color:#ea580c}.px-4{padding-left:16px;padding-right:16px}.text-white{color:#fff}}</style><body style="margin:40px;font:16px sans-serif"><button class="bg-orange-600 px-4 text-white" style="height:40px">Fechar pedido</button><p class="cartao" style="width:240px">Cimento</p></body>`;
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(pagina()); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const url = `http://localhost:${srv.address().port}/`;

const abre = async () => { const app = await _electron.launch({ executablePath: req('electron'), args: [process.env.APP_ASAR || raiz, '--no-sandbox', `--user-data-dir=${ud}`], timeout: 40000 }), p = await app.firstWindow(); p.setDefaultTimeout(12000); p.on('pageerror', (e) => ok(false, `erro na página: ${e}`)); await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1500, 920)); return { app, p, fecha: () => Promise.race([app.close().catch(() => {}), espera(6000).then(() => app.process().kill('SIGKILL'))]) }; };
{ const t = await abre(); await t.p.getByPlaceholder('Como você quer ser chamado').fill('Ana'); await t.p.getByRole('button', { name: 'Criar conta do dono e entrar' }).click(); await espera(1800); await t.fecha(); await espera(500); }
const D = path.join(ud, 'dados.json'), base = JSON.parse(fs.readFileSync(D, 'utf8')), s = base.state;
s.spaces = [{ id: 'espaco-loja', name: 'Loja', kind: 'Implantação', phase: 'Descoberta', health: 'No prazo', pct: 0, owner: s.me, meta: 'SEM DATA', sub: 'Fase Descoberta', thumb: 'list7', current: 0 }, ...(s.spaces ?? [])];
s.boards = { ...s.boards, 'espaco-loja': { nodes: [{ id: 'tela', type: 'embed', position: { x: 0, y: 0 }, width: 1000, height: 680, data: { service: 'link', url, root: proj, title: 'Loja' } }], edges: [] } };
fs.writeFileSync(D, JSON.stringify(base)); fs.writeFileSync(path.join(ud, 'pastas.json'), JSON.stringify([path.resolve(proj)]));

const t = await abre();
try {
  const { p, app } = t; await p.waitForSelector('.bv-fundo', { timeout: 2500 }).then(() => p.keyboard.press('Escape')).catch(() => {});
  await p.getByText('Loja', { exact: true }).first().click(); const card = p.locator('.emb-el').first(); await card.waitFor(); await espera(1200);
  await card.getByRole('button', { name: 'Editar visual' }).click(); const painel = card.locator('.ve'); await painel.waitFor(); await espera(1500);
  /** Toca num elemento da página de dentro, com o mouse de verdade. */
  const toca = async (sel) => { const r = await app.evaluate(async ({ webContents }, x) => { const w = webContents.getAllWebContents().find((c) => c.getType() === 'webview'); return w.executeJavaScript(`(() => { const r = document.querySelector(${JSON.stringify(x)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`).then((q) => { for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) w.sendInputEvent({ type, x: Math.round(q.x), y: Math.round(q.y), button: 'left', clickCount: 1 }); return q; }); }, sel); await espera(700); return r; };
  // 1. o botão só tem classes do Tailwind
  await toca('button'); await painel.locator('.ve-el').waitFor(); ok((await painel.locator('.ve-el code').innerText()).startsWith('button'), 'tocou no botão');
  await painel.getByLabel('esquerda').first().fill('24'); await espera(400); ok(!/\.(text-white|px-4|bg-orange-600)/.test(await painel.locator('.ve-onde').innerText()), 'o painel não promete gravar na classe do Tailwind');
  const salvar = painel.locator('.ve-ft .btn.p'); ok(/IA/.test(await salvar.innerText()), 'o botão de salvar passa o pedido para a IA'); if (fotos) await p.screenshot({ path: path.join(fotos, 'tailwind-botao.png') });
  await salvar.click(); await espera(900); ok(fs.readFileSync(css, 'utf8') === ANTES, 'o arquivo de estilos continua igual, byte por byte');
  // o pedido aparece quando a conversa abre: com o computador ocupado isso passa de um segundo, então o teste espera por ele
  let tudo = ''; const fala = () => /Fechar pedido/.test(tudo) && /padding-left: 24px/.test(tudo);
  for (let i = 0; i < 40 && !fala(); i++) { if (i) await espera(200); tudo = `${await p.locator('textarea').evaluateAll((l) => l.map((x) => x.value).join('\n')).catch(() => '')}\n${await p.locator('body').innerText()}`; }
  ok(fala(), 'o pedido para a IA fala só daquele botão'); ok(fs.readFileSync(css, 'utf8') === ANTES, 'e o arquivo de estilos segue igual depois de o pedido abrir'); if (fotos) await p.screenshot({ path: path.join(fotos, 'tailwind-pedido.png') });
  // 2. o cartão tem regra própria no arquivo: essa grava, e só ela muda
  await p.locator('.chat-dock, .cd, .chat').first().getByRole('button', { name: /^Fechar/ }).first().click(); await espera(500); await toca('.cartao'); await espera(300); await painel.getByLabel('cima').first().fill('20'); await espera(400); ok((await painel.locator('.ve-onde').innerText()).includes('.cartao'), 'o cartão grava na regra dele');
  await painel.locator('.ve-ft .btn.p').click(); await espera(900); ok(fs.readFileSync(css, 'utf8') === ANTES.replace('  border: 1px solid #ddd;\n', '  border: 1px solid #ddd;\n  padding-top: 20px;\n'), 'e muda só a linha dele: ' + JSON.stringify(fs.readFileSync(css, 'utf8')));
  await painel.getByRole('button', { name: 'Desfazer no código' }).click(); await espera(900); ok(fs.readFileSync(css, 'utf8') === ANTES, 'desfazer no código devolve o arquivo, byte por byte');
} catch (e) { ok(false, String(e.message).split('\n').slice(0, 4).join(' | ')); if (fotos) await t.p.screenshot({ path: path.join(fotos, 'erro.png') }).catch(() => {}); }
await t.fecha(); srv.close(); srv.closeAllConnections(); fs.rmSync(T, { recursive: true, force: true });
console.log(erros.length ? `\nFALHOU em ${erros.length}` : '\neditor-tailwind-app: tudo certo'); process.exit(erros.length ? 1 : 0);
