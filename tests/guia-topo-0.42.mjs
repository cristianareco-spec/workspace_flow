/** Refaz os prints do guia do alto da tela (0.42.1): no-alto.png (os cinco botões, com o sino aberto), tema.png (o tema escuro, com o sol) e
 *  chat-flutuante.png (a janela da IA no quadro). Precisa do build em 4173 ou em BASE.
 *   node tests/guia-topo-0.42.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs'), pasta = process.argv[2] || 'public/guia';
const nav = await chromium.launch(), montar = (F) => { F.lista = [F.tarefa('t1', { titulo: 'Relatório de vendas' })]; };
const limpa = (p) => p.addStyleTag({ content: '.primeiros, .pp-bolha, .pp, .bv-lista { display: none !important }' });
const casa = async (p) => { await p.evaluate(() => { history.pushState({}, '', '/'); dispatchEvent(new PopStateEvent('popstate')); }); await p.locator('.page-hd .tpo').waitFor(); await espera(900); };

// 1. Os cinco botões, com uma novidade no sino e a lista aberta embaixo dele
{
  const { p, fecha } = await abrirTela(nav, { montar, onde: 'espaco', w: 1440, h: 900 }); p.setDefaultTimeout(9000); await limpa(p); await casa(p);
  await p.evaluate(() => { const F = window.__f; F.lista[0].permissao = F.pedido('q1', 'npm install'); F.lista[0].antes = 'trabalhando'; F.lista[0].atividade = 'permissao'; F.emitir(); });
  await p.locator('.page-hd .ct-sino-n').waitFor(); await espera(5200); // o aviso do canto sai antes da foto
  await p.locator('.page-hd [data-central-sino]').click(); await p.locator('.ct-painel').waitFor(); await p.mouse.move(700, 500); await espera(700);
  await p.screenshot({ path: `${pasta}/no-alto.png` }); await fecha();
}
// 2. O tema escuro, com o sol no botão
{
  const { p, fecha } = await abrirTela(nav, { montar, onde: 'espaco', w: 1600, h: 950 }); p.setDefaultTimeout(9000); await limpa(p); await casa(p);
  await p.locator('.page-hd .tpo-tema').click(); await p.mouse.move(800, 520); await espera(1500);
  await p.screenshot({ path: `${pasta}/tema.png` }); await fecha();
}
// 3. A janela da IA, solta no canto do quadro
{
  const { p, fecha } = await abrirTela(nav, { montar, onde: 'espaco', w: 1440, h: 900 }); p.setDefaultTimeout(9000); await limpa(p);
  await p.keyboard.press('Control+j'); await p.locator('.chat-dock .chat-title').waitFor(); await p.mouse.move(500, 300); await espera(900);
  await p.screenshot({ path: `${pasta}/chat-flutuante.png` }); await fecha();
}
await nav.close(); console.log('guia-topo: ok');
