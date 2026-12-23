/**
 * Conecte suas ferramentas (0.41): logos de verdade em toda parte, visíveis no claro e no escuro, que se mexem quando
 * a pessoa aponta e ficam parados para quem pediu menos movimento. O fio da parede é o estado de verdade.
 *
 *   npm run build && npx vite preview &   →   node tests/ferramentas-tela-0.41.mjs
 */
import { createRequire } from 'node:module';
const { chromium, espera, abrirTela, visivel, tortos } = createRequire(import.meta.url)('./apoio/ponte-tela.cjs');
const erros = [], ok = (v, o) => { if (!v) erros.push(o); };
const nav = await chromium.launch(), TODAS = 'claude,clickup,discord,figma,gads,github,google,hubspot,meta,microsoft,n8n,notion,pipedrive,slack,whatsapp';
const quais = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.getAttribute('data-ferramenta')).sort().join(), sel);
const abrir = async (p) => { await p.locator('.sb-item', { hasText: 'Integrações' }).click(); await p.locator('.itg').waitFor(); await espera(1500); };
/** Com o app de verdade por trás: o que está ligado vem de cada parte do computador. */
const montar = (F) => {
  const t = window.trama, st = (o) => () => Promise.resolve(o);
  Object.assign(t.dados, { status: st({ meta: true, gads: false, clickup: false, hubspot: false, pipedrive: false, csv: true }), setKey: async (...a) => { F.reg('dados', ...a); if (a[1]?.token === 'ruim-ruim-ruim-ruim') throw new Error("Error invoking remote method 'dados:setKey': Error: O HubSpot recusou essa chave. Confira se você copiou ela inteira e se ainda vale."); if (a[1]) { t.dados.status = st({ meta: true, hubspot: true }); return '12 negócios encontrados'; } t.dados.status = st({ meta: true }); return true; } });
  Object.assign(t.accounts, { status: st({ google: true, whatsapp: null, slack: false }) }); t.n8n = Object.assign(t.n8n ?? {}, { status: st({ connected: false, url: '' }), setKey: async (...a) => { F.reg('n8n', ...a); return '3 automações encontradas'; } });
};

const casos = {
  async site() {
    const { p, erros: e, fecha } = await abrirTela(nav, { onde: '/' }); await abrir(p);
    ok(await quais(p, '.itg-wall [data-ferramenta]') === TODAS, 'a parede tem os 15 logos: ' + await quais(p, '.itg-wall [data-ferramenta]')); ok(await quais(p, '.itg-row [data-ferramenta]') === TODAS, 'a lista tem os 15 logos');
    ok(await p.locator('.itg-wall').getByText('Exemplo', { exact: true }).isVisible(), 'no site, a parede avisa que é um exemplo');
    // todo quadrinho tem desenho dentro, e não uma letra
    ok(await p.evaluate(() => [...document.querySelectorAll('.itg-ic, .tr-pino')].every((x) => x.querySelector('svg path, svg rect') && !x.textContent.trim())), 'nenhuma letra no lugar do logo');
    const fora = await tortos(p); ok(!fora.length, 'logo fora do centro: ' + fora);
    for (const tema of ['light', 'dark']) {
      // o verde do WhatsApp e o amarelo do Slack são claros por natureza: contraste menor, o desenho inteiro à vista
      await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, tema); await espera(900);
      for (const f of TODAS.split(',')) { const v = await visivel(p, p.locator(`.itg-row [data-ferramenta=${f}]`), 1.7); ok(v > (f === 'n8n' ? 0.07 : 0.16), `${f} no ${tema}: só ${Math.round(v * 100)}% do logo aparece`); }
    }
    ok(e.length === 0, 'sem erro na página: ' + e); await fecha();
  },
  async movimento() {
    const { p, fecha } = await abrirTela(nav, { onde: '/' }); await abrir(p); await p.mouse.move(5, 5);
    const andando = (f) => p.evaluate((x) => document.querySelector(`.itg-row [data-ferramenta=${x}]`).getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length, f);
    for (const f of TODAS.split(',')) { ok(await andando(f) === 0, `${f} parado quando ninguém aponta`); await p.locator(`[data-ligar=${f}]`).hover(); await espera(60); ok(await andando(f) > 0, `${f} se mexe quando a pessoa aponta`); }
    // apontar na lista faz a parede responder
    const d = () => p.locator('[data-fio=notion] .tr-linha').first().getAttribute('d'); await p.locator('[data-ligar=notion]').scrollIntoViewIfNeeded(); await p.mouse.move(5, 5); await espera(900); const antes = await d(); await p.locator('[data-ligar=notion]').hover(); let mexeu = false; for (let i = 0; i < 12 && !mexeu; i++) { await espera(30); mexeu = (await d()) !== antes; }
    ok(mexeu, 'o fio da ferramenta apontada vibra na parede'); await espera(900); ok(await d() === antes, 'e volta a ficar reto'); await fecha();
  },
  async calma() {
    const { p, fecha } = await abrirTela(nav, { onde: '/', reducedMotion: 'reduce' }); await abrir(p); await p.locator('[data-ligar=slack]').hover(); await espera(120);
    ok(await p.evaluate(() => document.querySelector('.itg').getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation && a.playState === 'running').map((a) => a.animationName).join()) === '', 'com menos movimento no sistema, nada anda'); ok(await quais(p, '.itg-wall [data-ferramenta]') === TODAS, 'e os logos continuam lá'); await fecha();
  },
  async app() {
    const { p, erros: e, chamadas, fecha } = await abrirTela(nav, { montar, onde: '/' });
    ok(await p.locator('.itg').count() === 0, 'a tela não abre mais por cima das boas-vindas'); await abrir(p); await espera(400);
    const jeito = (f) => p.locator(`[data-fio=${f}]`).getAttribute('data-jeito'), dentro = p.locator('.itg-permit');
    ok(await jeito('meta') === 'firme' && await jeito('google') === 'firme', 'o que está ligado no computador fica esticado'); ok(await jeito('hubspot') === 'solto' && await jeito('whatsapp') === 'solto', 'o que falta fica solto'); ok(await p.getByText('3 de 15 conectadas').isVisible(), 'a conta bate (Meta, Google e Claude)');
    await p.locator('[data-ligar=hubspot]').click(); await dentro.waitFor(); ok(await dentro.locator('[data-ferramenta=hubspot]').count() === 1 && await dentro.getByRole('img', { name: 'trama' }).count() === 1, 'a janela mostra o logo da ferramenta e o do trama');
    ok(await dentro.getByRole('button', { name: 'Permitir e conectar' }).isDisabled(), 'sem chave não conecta');
    await dentro.getByLabel('Token do app privado').fill('ruim-ruim-ruim-ruim'); await dentro.getByRole('button', { name: 'Permitir e conectar' }).click(); await dentro.getByText(/O HubSpot recusou essa chave/).waitFor(); ok(!/Error|invoking/.test(await dentro.innerText()), 'o erro vem limpo'); ok(await jeito('hubspot') === 'solto', 'chave recusada não estica o fio');
    await dentro.getByLabel('Token do app privado').fill('pat-na1-certa-certa'); await dentro.getByRole('button', { name: 'Permitir e conectar' }).click(); await dentro.getByText(/Conectado\. 12 negócios encontrados\./).waitFor(); ok(await jeito('hubspot') === 'firme', 'conectou: o fio esticou'); ok((await chamadas('dados')).every((a) => a[2] === true), 'toda chave é conferida antes de ficar guardada');
    await p.keyboard.press('Escape'); await espera(400); ok(await p.locator('.itg').count() === 1 && await dentro.count() === 0, 'Esc fecha só a janela de dentro');
    await p.locator('[data-ligar=n8n]').click(); await dentro.getByLabel('Chave de API do n8n').fill('k'); ok(await dentro.getByRole('button', { name: 'Permitir e conectar' }).isDisabled(), 'o n8n pede também o endereço'); await dentro.getByLabel('Endereço do seu n8n').fill('http://localhost:5678'); await dentro.getByRole('button', { name: 'Permitir e conectar' }).click(); await dentro.getByText(/3 automações encontradas/).waitFor(); ok(JSON.stringify(await chamadas('n8n')) === '[["http://localhost:5678","k",true]]', 'manda endereço e chave');
    await p.keyboard.press('Escape'); await espera(300); await p.getByLabel('Buscar ferramenta').fill('automacao'); await espera(200); ok(await quais(p, '.itg-row [data-ferramenta]') === 'claude,n8n', 'busca sem acento'); await p.keyboard.press('Escape'); await espera(500); ok(await p.locator('.itg').count() === 0, 'Esc fecha a tela');
    ok(e.length === 0, 'sem erro na página: ' + e); await fecha();
  },
};
const pedidos = process.argv.slice(2);
for (const [n, f] of Object.entries(casos)) if (!pedidos.length || pedidos.includes(n)) try { await f(); } catch (e) { erros.push(`${n}: ${String(e).split('\n')[0]}`); }
await nav.close(); console.log(erros.length ? 'FALHOU\n- ' + erros.join('\n- ') : 'ferramentas-tela: tudo certo'); process.exit(erros.length ? 1 : 0);
