/** Refaz os prints do guia do Conserto automático (0.45): a Frota conferindo e consertando, e o Debug depois que o conserto entrou.
 * A Frota usa a ponte de mentira dos testes; o Debug é a loja de exemplo. Precisa do build em 4173 ou em BASE.
 *   BASE=http://localhost:4173 node tests/guia-conserto-0.45.mjs [pasta: public/guia] */
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { chromium, espera, abrirTela } = req('./apoio/ponte-tela.cjs'), { montarConferencias } = req('./apoio/conferencias-exemplo.cjs'), pasta = process.argv[2] || 'public/guia';
const SEM = '.primeiros, .pp-bolha, .pp, .bv-lista, .fr-exemplo { display: none !important }', nav = await chromium.launch();
const cena = new Function('F', `(${String(montarConferencias)})(F); const fica = { c1: 'Busca de clientes', c3: 'Relatório do mês', c4: 'Filtro por cidade', c6: 'Tela de login' }; F.lista = F.lista.filter((t) => fica[t.id]); const x = (id) => F.lista.find((t) => t.id === id); x('c3').agente = 'codex'; x('c4').confere.motivo = 'fechado'; Object.assign(x('c4'), { pedido: 'Coloque um filtro por cidade na lista de clientes.', resposta: 'Pronto. O filtro por cidade está na lista de clientes.' });`);
{
  const { p } = await abrirTela(nav, { montar: cena, w: 1600, h: 950 }); await p.addStyleTag({ content: SEM });
  await p.locator('.fr-cartao .fr-titulo', { hasText: 'Filtro por cidade' }).click(); await p.locator('.fr-painel .cf').waitFor(); await p.mouse.move(800, 20); await espera(1500); await p.screenshot({ path: `${pasta}/conserto-automatico.png` });
}
{
  const { p } = await abrirTela(nav, { onde: '/debug?s=exemplo', w: 1600, h: 950 }); p.setDefaultTimeout(60_000); await p.addStyleTag({ content: SEM });
  const faixa = p.locator('.dg-faixa'); await faixa.getByRole('button', { name: 'Caçar de novo' }).waitFor(); await p.getByRole('button', { name: /^Mandar consertar 4$/ }).click(); await faixa.getByText('Os 4 problemas sumiram.').waitFor();
  await p.locator('.dg-quadro').evaluate(async (x) => { await Promise.all([...x.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined))); }); await p.locator('.av-card').first().waitFor({ state: 'detached', timeout: 15_000 }).catch(() => {}); await p.mouse.move(800, 20); await espera(1200); await p.screenshot({ path: `${pasta}/debug-conserto.png` });
}
await nav.close(); console.log('guia-conserto: ok');
