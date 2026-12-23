// 0.41: o que só aparece com a cobrança ligada, achado na revisão independente.
// 1) o plano pago não some na conferência de hora em hora; 2) Esc no meio do pagamento não trava a janela dos planos;
// 3) sem plano, dá para trocar a chave do n8n que já estava ligado e importar cards num pipe que já existe.
// Uso: npx vite --port 5174 & VITE_URL=http://localhost:5174 node tests/cobranca-0.41.mjs
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL_ = process.env.VITE_URL || 'http://localhost:5174';
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const b = await chromium.launch();
/** Página vazia com o mesmo React do app, para montar uma peça só. */
const vazia = async (antes) => {
  const p = await (await b.newContext()).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => erros.push('erro na página: ' + e));
  if (antes) await antes(p);
  await p.route('**/pagina-vazia', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body><div id="r"></div></body>' }));
  await p.goto(URL_ + '/pagina-vazia');
  await p.evaluate(async () => {
    const R = (await import('/@react-refresh')).default; R.injectIntoGlobalHook(window); window.$RefreshReg$ = () => {}; window.$RefreshSig$ = () => (t) => t; window.__vite_plugin_react_preamble_installed__ = true;
    const cod = await (await fetch('/src/main.tsx')).text() + await (await fetch('/src/screens/Conexoes.tsx')).text();
    const dep = async (n) => { const m = await import(cod.match(new RegExp(`"(/node_modules/\\.vite/deps/${n}\\.js\\?v=[^"]+)"`))[1]); return m.default ?? m; };
    const React = await dep('react'), dom = await dep('react-dom_client');
    window.montar = (C, props) => dom.createRoot(document.getElementById('r')).render(React.createElement(C, props));
  });
  return p;
};

const horaEmHora = async () => {
  const p = await vazia(async (p) => {
    await p.clock.install();
    const troca = (arq, de, para) => p.route(`**/src/${arq}*`, async (r) => { const x = await r.fetch(), t = await x.text(); if (!t.includes(de)) erros.push('não achei "' + de + '" em ' + arq); await r.fulfill({ response: x, body: t.replace(de, para) }); });
    await troca('data/pagamento.ts', 'COBRANCA_LIGADA = false', 'COBRANCA_LIGADA = true'); await troca('config.ts', 'demo: ', 'demo: false, _demo: ');
  });
  const plano = () => p.evaluate(async () => (await import('/src/data/planos.ts')).useAssinatura.getState().plano);
  const ativa = await p.evaluate(async () => (await import('/src/data/plano.ts')).COBRANCA_ATIVA);
  await p.clock.runFor(500); const antes = await plano();
  await p.evaluate(async () => (await import('/src/data/planos.ts')).definirAssinatura({ plano: 'trama', situacao: 'ativa' }));
  await p.clock.runFor(61 * 60 * 1000); await p.waitForTimeout(150);
  const depois = await plano();
  ok(ativa && antes === null, 'com a cobrança ligada e sem licença, começa sem plano: ' + ativa + ' ' + antes);
  ok(depois === 'trama', 'o plano confirmado continua depois de uma hora: ' + depois);
};

const esc = async () => {
  const p = await vazia();
  await p.evaluate(async () => {
    const { JanelaPlano } = await import('/src/components/plano/index.ts'), m = await import('/src/data/planos.ts');
    window.pl = m; m.definirAssinatura({ plano: null, situacao: 'ativa' }); window.montar(JanelaPlano, { assinar: () => new Promise((_, nao) => { window.falha = () => nao(new Error('Cartão recusado.')); }) }); m.abrirPlanos();
  });
  const d = p.locator('dialog.kp-janela'); await d.waitFor();
  await d.getByRole('button', { name: /Testar por|Assinar/ }).click(); await d.getByText(/Conferindo/).first().waitFor();
  for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(120); }
  ok(await d.evaluate((x) => x.open), 'pagando: Esc repetido não fecha a janela');
  await p.evaluate(() => window.falha()); await p.waitForTimeout(300);
  if (await d.evaluate((x) => x.open)) await p.keyboard.press('Escape'); else await p.evaluate(() => window.pl.fecharPlano());
  await p.waitForTimeout(200); ok(!(await d.evaluate((x) => x.open)), 'depois do pagamento, Esc fecha');
  await p.evaluate(() => window.pl.abrirPlanos()); await p.waitForTimeout(200);
  ok(await d.evaluate((x) => x.open), 'a janela dos planos abre de novo');
};

const n8n = async () => {
  for (const [ja, url] of [[true, 'https://empresa.app.n8n.cloud'], [false, '']]) {
    const p = await vazia((p) => p.addInitScript((url) => {
      const nada = () => new Proxy(() => undefined, { get: (_, k) => (k === 'then' ? undefined : nada()), apply: () => undefined });
      window.chaves = [];
      const n8n = { status: async () => ({ connected: false, url, error: 'Chave vencida.' }), setKey: async (u) => { window.chaves.push(u); }, workflows: async () => [] };
      window.trama = new Proxy({ n8n, state: { load: () => null, save() {}, saveNow() {} } }, { get: (o, k) => o[k] ?? nada() });
    }, url));
    await p.evaluate(async () => { const { N8nConexao } = await import('/src/screens/Conexoes.tsx'), m = await import('/src/data/planos.ts'); window.pl = m; m.definirAssinatura({ plano: null, situacao: 'ativa' }); window.montar(N8nConexao, {}); });
    await p.waitForTimeout(300);
    await p.getByLabel('Endereço do n8n').fill('https://empresa.app.n8n.cloud'); await p.getByLabel(/^Chave d/).fill('nova');
    await p.getByRole('button', { name: 'Conectar e testar' }).click(); await p.waitForTimeout(250);
    const r = await p.evaluate(() => ({ chaves: window.chaves.length, bloqueio: !!window.pl.useJanelaPlano.getState().janela }));
    if (ja) ok(r.chaves === 1 && !r.bloqueio, 'n8n já ligado: trocar a chave não pede plano: ' + JSON.stringify(r)); else ok(r.chaves === 0 && r.bloqueio, 'n8n novo: pede o plano: ' + JSON.stringify(r));
  }
};

const pipe = async () => {
  const dir = mkdtempSync(join(tmpdir(), 'trama-cob-')), csv = join(dir, 'pipefy.csv');
  writeFileSync(csv, '\uFEFFTítulo;Fase atual;Responsáveis\nHotel Mar Azul;Proposta;Ana\nDoceria Mel;Lead;Bruno\n');
  const p = await (await b.newContext({ viewport: { width: 1600, height: 950 } })).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => erros.push('app: ' + e));
  await p.addInitScript(() => { for (const [k, v] of [['trama-sem-corte', '1'], ['trama-leve', 'sempre'], ['trama.integrar.visto', '1']]) localStorage.setItem(k, v); });
  await p.goto(URL_); await p.waitForSelector('.pg-title, h1', { timeout: 40000 }); await p.waitForSelector('.abertura', { state: 'detached' }).catch(() => {});
  await p.getByRole('button', { name: 'Novo espaço', exact: true }).click();
  const dlg = p.getByRole('dialog', { name: 'Novo espaço' });
  await dlg.getByRole('button', { name: /Processos e pipes/ }).first().click(); await dlg.getByText('Ver exemplos prontos').click();
  await dlg.getByRole('button', { name: 'Começar com Pipes ligados: vendas → implantação' }).click();
  const lead = p.locator('.pipe-el', { has: p.locator('.pipe-fase b', { hasText: /^Lead$/ }) }); await lead.waitFor(); await p.waitForTimeout(1500);
  await p.evaluate(async () => (await import('/src/data/planos.ts')).definirAssinatura({ plano: null, situacao: 'ativa' }));
  const antes = await p.locator('.ppc').count(), bloqueio = p.locator('dialog.kp-janela[open]');
  const importar = async (abrir, junto) => {
    await abrir(); const jan = p.getByRole('dialog', { name: 'Importar cards' });
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), jan.getByRole('button', { name: /Arquivo CSV/ }).click()]); await fc.setFiles(csv);
    await jan.locator('.ppi-origem').waitFor(); if (junto) await jan.getByRole('radio', { name: /No pipe Vendas/ }).check();
    await jan.getByRole('button', { name: /Importar 2 cards/ }).click(); await p.waitForTimeout(800);
  };
  await importar(async () => { await lead.getByRole('button', { name: 'Configurar fase' }).click(); await lead.getByRole('button', { name: /Importar cards/ }).click(); }, true);
  const n1 = await p.locator('.ppc').count(); ok(n1 === antes + 2 && !(await bloqueio.count()), `importar cards no pipe que já existe é livre: ${antes} → ${n1}`);
  if (await bloqueio.count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  await importar(() => p.getByRole('button', { name: /^Importar pipe/ }).click());
  const n2 = await p.locator('.ppc').count(); ok(n2 === n1 && await bloqueio.count() === 1, `importar um pipe novo pede o plano: ${n1} → ${n2}`);
  rmSync(dir, { recursive: true, force: true });
};

await Promise.all([horaEmHora, esc, n8n, pipe].map((f) => f().catch((e) => erros.push(`falhou ${f.name}: ` + String(e).slice(0, 400)))));
await b.close();
console.log(erros.length ? erros.map((e) => '- ' + e).join('\n') + `\ncobranca-0.41: ${erros.length} falha(s)` : 'cobranca-0.41: sem erros'); process.exit(erros.length ? 1 : 0);
