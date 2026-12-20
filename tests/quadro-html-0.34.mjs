// Espaço inteiro como página HTML (0.34): gera pelo Compartilhar, abre o arquivo sozinho no navegador
// (sem internet) e confere quadro, estrutura, clique com detalhes e ligações, apresentação, busca e senha.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/quadro-html-0.34.mjs [pasta para fotos] [área] [modelo]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const area = process.argv[3] || 'Marketing';
const modelo = process.argv[4] || '';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const b = await chromium.launch();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trama-qh-'));
const foto = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };

const ctx = await b.newContext({ viewport: { width: 1600, height: 950 }, acceptDownloads: true });
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 6000 }).catch(() => {});
await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
await dlg.getByRole('button', { name: new RegExp(area) }).first().click();
await dlg.getByRole('button', { name: modelo ? `Começar com ${modelo}` : /^Começar com / }).first().click();
await p.waitForTimeout(2500);
const gerar = async (senha) => {
  await p.getByRole('button', { name: 'Compartilhar' }).click();
  const share = p.getByRole('dialog', { name: 'Compartilhar' });
  await share.getByRole('button', { name: /Exportar espaço como página/ }).click();
  if (senha) await share.getByLabel('Senha da página').fill(senha);
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), share.getByRole('button', { name: /^Gerar página/ }).click()]);
  const f = path.join(tmp, (senha ? 'com-senha-' : '') + d.suggestedFilename());
  await d.saveAs(f);
  await share.getByRole('button', { name: 'Fechar' }).click().catch(() => {});
  return f;
};
const arq = await gerar();
r.tamanhoKB = Math.round(fs.statSync(arq).size / 1024);
const html = fs.readFileSync(arq, 'utf8');
ok(/<svg[\s>]/.test(html) && /foreignObject/.test(html), 'a página devia trazer o quadro como imagem vetorial');
ok(!/<script(?![^>]*(nonce=|type="application\/json"))/i.test(html), 'há <script> sem nonce dentro da página');
ok(/script-src 'nonce-/.test(html), 'a página devia ter CSP com nonce');
ok(!/\son(click|load|error|mouseover)\s*=/i.test(html), 'atributo de evento escapou para a página');

// abre o arquivo sozinho, sem rede
const v = await b.newContext({ viewport: { width: 1600, height: 950 }, offline: true });
const q = await v.newPage();
const rede = [];
q.on('request', (x) => { if (!/^(file|data|blob):/.test(x.url())) rede.push(x.url()); });
q.on('pageerror', (e) => erros.push('página: ' + e.message));
q.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 160)); });
await q.goto('file://' + arq);
await q.waitForTimeout(800);
r.itens = await q.evaluate(() => JSON.parse(document.getElementById('trama-quadro').textContent).itens.length);
r.roteiro = await q.evaluate(() => JSON.parse(document.getElementById('trama-quadro').textContent).roteiro.length);
r.estrutura = await q.locator('#tq-lista button').count();
ok(r.itens > 3 && r.estrutura > 1, 'estrutura vazia');
const caixaSvg = await q.locator('#tq-quadro > svg').boundingBox();
ok(caixaSvg && (caixaSvg.width > 600 || caixaSvg.height > 700), 'quadro não aparece inteiro na tela: ' + JSON.stringify(caixaSvg));
await foto(q, 'pagina-1-tudo');
// clique num elemento: detalhes + ligações
const primeiro = await q.evaluate(() => { const P = JSON.parse(document.getElementById('trama-quadro').textContent); const l = P.ligacoes[0]; return l ? l.de : P.itens.find((i) => !i.grupo).id; });
await q.evaluate((id) => window.__tq.mostrar(id, false), primeiro);
await q.waitForTimeout(300);
ok(await q.locator('#tq-det.tq-on').count() === 1, 'detalhes não abriram');
r.det = (await q.locator('#tq-det').innerText()).slice(0, 160).replace(/\s+/g, ' ');
// clique de verdade no meio do elemento escolhido também abre
await q.locator('#tq-det .tq-x').click();
const meio = await q.evaluate(() => { const m = document.getElementById('tq-marca'); return null; });
void meio;
const alvo = await q.evaluate((id) => { const P = JSON.parse(document.getElementById('trama-quadro').textContent); const i = P.itens.find((x) => x.id === id); const v = window.__tq.v; return { x: ((i.x + i.w / 2) * P.zoom + P.dx) * v.z + v.x, y: ((i.y + Math.min(i.h / 2, 30)) * P.zoom + P.dy) * v.z + v.y }; }, primeiro);
await q.mouse.click(alvo.x, alvo.y); await q.waitForTimeout(600);
ok(await q.locator('#tq-det.tq-on').count() === 1, 'clicar no elemento não abriu os detalhes');
await foto(q, 'pagina-2-detalhe');
const leva = q.locator('#tq-det li button').first();
if (await leva.count()) { const antes = await q.locator('#tq-det .tq-t').innerText(); await leva.click(); await q.waitForTimeout(600); r.navegouPelaLigacao = antes !== await q.locator('#tq-det .tq-t').innerText(); ok(r.navegouPelaLigacao, 'clicar na ligação não foi ao outro elemento'); }
// arrastar e zoom
const z0 = await q.evaluate(() => window.__tq.v.z);
await q.mouse.move(800, 600); await q.mouse.wheel(0, -300); await q.waitForTimeout(200);
ok(await q.evaluate(() => window.__tq.v.z) > z0, 'a roda não aproximou');
const x0 = await q.evaluate(() => window.__tq.v.x);
await q.mouse.move(700, 500); await q.mouse.down(); await q.mouse.move(500, 450, { steps: 5 }); await q.mouse.up();
ok(Math.abs(await q.evaluate(() => window.__tq.v.x) - x0 - -200) < 5, 'arrastar não moveu o quadro');
// apresentação
if (r.roteiro) {
  await q.getByRole('button', { name: /Apresentar/ }).click(); await q.waitForTimeout(700);
  r.pres1 = await q.locator('#tq-pres-t').innerText();
  await q.keyboard.press('ArrowRight'); await q.waitForTimeout(700);
  r.pres2 = await q.locator('#tq-pres-t').innerText();
  ok(/^1 de /.test(r.pres1) && (r.roteiro === 1 || /^2 de /.test(r.pres2)), 'apresentação não avançou: ' + r.pres1 + ' / ' + r.pres2);
  await foto(q, 'pagina-3-apresentar');
  await q.keyboard.press('Escape');
}
// busca
const palavra = await q.evaluate(() => { const P = JSON.parse(document.getElementById('trama-quadro').textContent); const i = P.itens.find((x) => x.titulo && x.titulo.length > 4 && !x.grupo); return i ? i.titulo.split(' ')[0] : ''; });
if (palavra) { await q.locator('#tq-busca').fill(palavra); await q.waitForTimeout(200); r.busca = await q.locator('#tq-lista button').count(); ok(r.busca >= 1, 'busca não achou ' + palavra); }
// celular
const cel = await b.newContext({ viewport: { width: 390, height: 844 }, offline: true, isMobile: true, hasTouch: true });
const c = await cel.newPage(); await c.goto('file://' + arq); await c.waitForTimeout(600);
ok(await c.locator('#tq-topo').isVisible() && (await c.locator('#tq-quadro > svg').boundingBox()).width > 200, 'no celular o quadro não aparece');
await foto(c, 'pagina-4-celular');
ok(!rede.length, 'a página pediu algo na rede: ' + rede.slice(0, 3).join(' '));

// com senha
const arq2 = await gerar('frase-secreta-42');
const h2 = fs.readFileSync(arq2, 'utf8');
const titulo = await q.evaluate(() => { const P = JSON.parse(document.getElementById('trama-quadro').textContent); return P.itens.find((i) => i.titulo && i.titulo.length > 6)?.titulo; });
ok(!h2.includes('foreignObject') && !(titulo && h2.includes(titulo)), 'com senha, o conteúdo apareceu legível no arquivo');
const s = await v.newPage(); await s.goto('file://' + arq2);
await s.getByLabel('Senha').fill('errada-123'); await s.getByRole('button', { name: 'Abrir' }).click(); await s.waitForTimeout(2500);
ok(/Senha incorreta/.test(await s.locator('#tq-tranca-erro').innerText()), 'senha errada não avisou');
await s.getByLabel('Senha').fill('frase-secreta-42'); await s.getByRole('button', { name: 'Abrir' }).click();
await s.locator('#tq-quadro > svg').waitFor({ timeout: 15000 });
ok(await s.locator('#tq-lista button').count() === r.estrutura, 'com senha, a estrutura veio diferente');

await b.close();
console.log(JSON.stringify(r));
console.log(erros.length ? `quadro-html: ${erros.length} falha(s)\n- ${erros.join('\n- ')}` : 'quadro-html: sem erros');
process.exit(erros.length ? 1 : 0);
