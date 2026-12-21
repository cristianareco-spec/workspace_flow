// 0.38: kit da marca nas telas reais.
// - Lista de espaços sem resultado: desenho de linhas com o ponto coral e título com ponto final.
// - Central de notificações sem nada: "Tudo em dia." (estado feito).
// - No quadro, o cronograma vazio usa o estado compacto.
// - Nada de "Oops", exclamação nem texto técnico nessas telas.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/kit-marca-tela-0.38.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: out ? 2 : 1 });
ctx.setDefaultTimeout(20000);
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
const foto = async (n) => { if (out) { await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${n}.png` }); } };

await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await p.keyboard.press('Escape').catch(() => {});
await p.waitForTimeout(800);
// O navegador vem com espaços de exemplo: um filtro que não acha nada mostra o estado vazio.
await p.getByRole('button', { name: 'Trilha', exact: true }).first().click();
await p.getByRole('button', { name: /Crítico/ }).first().click();
await p.waitForTimeout(700);

// 1) Espaços: filtro sem resultado
const vazio = p.locator('.vazio-casa .mt-estado');
ok(await vazio.count() === 1, 'lista vazia sem o desenho de estado');
if (await vazio.count()) {
  ok(await vazio.locator('.mt-ilu').count() === 1, 'estado sem ilustração');
  const t = (await vazio.innerText()).trim();
  ok(/Nada com esses filtros\./.test(t), 'título do vazio fora da voz: ' + t);
}
await foto('kit-espacos-vazio');
for (const n of ['Trilha']) await p.getByRole('button', { name: n, exact: true }).first().click().catch(() => {});
await p.getByRole('button', { name: /Crítico/ }).first().click();
await p.getByRole('button', { name: 'Todos', exact: true }).first().click().catch(() => {});

// 2) Central de notificações sem nada
await p.getByRole('button', { name: 'Notificações' }).first().click();
await p.waitForTimeout(700);
const feito = p.locator('.mt-estado.mt-e-feito');
ok(await feito.count() >= 1, 'central vazia sem o estado "feito"');
if (await feito.count()) ok(/Tudo em dia\./.test(await feito.first().innerText()), 'central sem "Tudo em dia."');
await foto('kit-central-em-dia');
await p.keyboard.press('Escape');

// 3) Voz: nada proibido nas telas vistas
const corpo = await p.locator('body').innerText();
ok(!/Oops|Ops!|Parabéns!|clique aqui|erro fatal/i.test(corpo), 'texto fora da voz na tela');

await b.close();
if (erros.length) { console.error('kit-marca-tela:\n - ' + erros.join('\n - ')); process.exit(1); }
console.log('kit-marca-tela: sem erros');
