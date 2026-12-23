// 0.39 (beta): correções pedidas no uso real.
// - Busca de Espaços: uma caixa só; com foco, o campo não ganha quadro próprio.
// - Filtro de saúde no controle segmentado (sem bolinhas soltas).
// - Comentários desta tela: fecha clicando fora e com Esc; o X fica clicável.
// - Compartilhar o trama: link real de download e mensagem pronta; Avaliar: nota de 1 a 5 com o ponto da marca.
// - Aparência: prévias sem o nome escrito embaixo.
// - Telas carregadas sob demanda continuam abrindo.
// Uso: npm run build && npx vite preview --port 4173 &  node tests/beta-tela-0.39.mjs [pasta para fotos]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const erros = []; const ok = (c, m) => { if (!c) erros.push(m); };
const r = {};
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: out ? 2 : 1, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
ctx.setDefaultTimeout(20000);
const p = await ctx.newPage();
p.on('pageerror', (e) => erros.push('app: ' + e.message));
const foto = async (n, el) => { if (out) { await p.waitForTimeout(500); await (el ?? p).screenshot({ path: `${out}/${n}.png` }); } };
const ir = async (rota) => { await p.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, rota); await p.waitForTimeout(900); };

await p.goto('http://localhost:4173/');
await p.waitForSelector('.abertura', { state: 'detached', timeout: 8000 }).catch(() => {});
await p.keyboard.press('Escape').catch(() => {});
await p.waitForTimeout(600);

// Busca
const busca = p.locator('.busca');
ok(await busca.count() === 1, 'busca nova não está na tela');
await busca.locator('input').focus();
const estilo = await busca.locator('input').evaluate((el) => { const c = getComputedStyle(el); return { outline: c.outlineStyle, sombra: c.boxShadow, borda: c.borderTopStyle }; });
r.busca = estilo;
ok(estilo.outline === 'none' && (estilo.sombra === 'none' || !estilo.sombra) && estilo.borda === 'none', 'campo da busca com quadro próprio: ' + JSON.stringify(estilo));
await p.keyboard.type('zzz-nada');
await p.waitForTimeout(300);
ok(await busca.locator('.busca-x').count() === 1, 'busca sem o botão de limpar');
await foto('beta-busca', p.locator('.page-hd'));
await busca.locator('.busca-x').click();

// Filtro de saúde
const seg = p.getByRole('group', { name: 'Filtrar pela saúde' });
ok(await seg.count() === 1, 'filtro de saúde não é segmentado');
ok(await p.locator('.chip span[style*="border-radius: 50%"]').count() === 0, 'ainda há bolinhas nos filtros');

// Comentários: abre, fecha clicando fora, abre de novo e fecha com Esc
const cm = p.getByRole('button', { name: 'Comentários desta tela' });
await cm.click(); await p.waitForTimeout(500);
ok(await p.locator('.cm-painel').count() === 1, 'comentários não abriram');
await p.locator('.page-hd h1').click(); await p.waitForTimeout(500);
ok(await p.locator('.cm-painel').count() === 0, 'comentários não fecharam ao clicar fora');
// com texto pela metade, clicar fora não fecha nem apaga
await cm.click(); await p.waitForTimeout(500);
await p.locator('.cm-painel textarea').first().fill('Rascunho que não pode sumir');
await p.locator('.page-hd h1').click(); await p.waitForTimeout(400);
ok(await p.locator('.cm-painel').count() === 1 && (await p.locator('.cm-painel textarea').first().inputValue()) === 'Rascunho que não pode sumir', 'clicar fora apagou o comentário pela metade');
await p.locator('.cm-painel textarea').first().fill('');
await p.locator('.page-hd h1').click(); await p.waitForTimeout(500);
ok(await p.locator('.cm-painel').count() === 0, 'sem texto, clicar fora devia fechar');
await cm.click(); await p.waitForTimeout(500);
await p.getByRole('button', { name: 'Fechar comentários' }).click(); await p.waitForTimeout(400);
ok(await p.locator('.cm-painel').count() === 0, 'X dos comentários não fechou');
await cm.click(); await p.waitForTimeout(400);
await p.keyboard.press('Escape'); await p.waitForTimeout(400);
ok(await p.locator('.cm-painel').count() === 0, 'Esc não fechou os comentários');

// Compartilhar
await p.getByRole('button', { name: 'Compartilhar o trama' }).first().click();
const dlg = p.getByRole('dialog', { name: 'Compartilhar o trama' });
await dlg.waitFor();
const link = await dlg.locator('.cp-link code').innerText();
r.link = link;
ok(/github\.com\/.+\/releases\/latest$/.test(link), 'link de download estranho: ' + link);
await dlg.getByRole('button', { name: 'Copiar link' }).click();
await p.waitForTimeout(300);
const copiado = await p.evaluate(() => navigator.clipboard.readText());
ok(copiado.startsWith('https://github.com/') && copiado.endsWith('/releases/latest'), 'copiou outra coisa: ' + copiado);
await foto('beta-compartilhar', dlg);
await dlg.getByRole('tab', { name: 'Avaliar' }).click();
const av = p.getByRole('dialog', { name: 'Avaliar o trama' });
ok(!(await av.getByRole('button', { name: 'Avaliar' }).isEnabled()), 'avaliar sem nota deveria ficar desligado');
await av.getByRole('radio', { name: /^4 de 5/ }).click();
await av.getByRole('textbox', { name: 'Comentário' }).fill('Teste de avaliação.');
ok(await av.locator('.cp-nota.on').count() === 4, 'nota 4 não acendeu 4 pontos');
await foto('beta-avaliar', av);
await av.getByRole('button', { name: 'Avaliar' }).click();
await p.waitForTimeout(400);
ok(/Obrigado/.test(await av.innerText()), 'sem o agradecimento');
const guardada = await p.evaluate(() => JSON.parse((dispatchEvent(new Event('trama:gravar')), localStorage).getItem('trama.avaliacoes') || '{}')?.state?.lista?.[0]);
ok(guardada?.nota === 4 && guardada?.texto === 'Teste de avaliação.', 'avaliação não ficou guardada: ' + JSON.stringify(guardada));
await p.keyboard.press('Escape'); await p.waitForTimeout(300);

// Ajustes: aparência sem nome escrito
await ir('/ajustes');
await p.waitForSelector('.fundo-sw');
const textoSw = (await p.locator('.fundo-sw').innerText()).trim();
ok(textoSw === '', 'aparência ainda mostra nomes: ' + textoSw);
ok(await p.locator('.fundo-sw [role="radio"][aria-label="Preto"]').count() === 1, 'aparência sem nome acessível');
await foto('beta-perfil', p.locator('.cfg-sec').first());

// Telas sob demanda
for (const [rota, sel] of [['/novelos', '.nv-pg'], ['/pessoas', '.team-roles'], ['/ajuda', 'h1'], ['/trilhas', 'h1'], ['/materiais', 'h1']]) {
  await ir(rota);
  ok(await p.locator(sel).first().waitFor({ timeout: 15000 }).then(() => true, () => false), `tela ${rota} não abriu`);
}

console.log(JSON.stringify(r));
await b.close();
if (erros.length) { console.error('beta-tela:\n - ' + erros.join('\n - ')); process.exit(1); }
console.log('beta-tela: sem erros');
