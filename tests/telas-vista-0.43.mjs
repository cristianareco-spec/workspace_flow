// As telas do projeto em cartões (0.43, parte 2 do Editor de telas), na versão web, com o projeto de exemplo: o aviso da
// primeira vez nas pastas, um cartão por tela com a miniatura dela, abrir a tela certa no Editor de telas e gravar no arquivo
// certo, os atalhos do cartão, e as medidas da menor janela à maior, com e sem a conversa, no claro e no escuro.
// O app de verdade, com a câmera e um projeto no ar, é conferido em tests/telas-vista-app-0.43.mjs.
// Uso: npm run build && npx vite preview --port 4173 & node tests/telas-vista-0.43.mjs [caso ...] [--fotos pasta]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const exige = createRequire(import.meta.url), { chromium, espera, abrirTela } = exige('./apoio/ponte-tela.cjs');
let n = 0; const erros = [], ok = (c, m, veio) => { n++; if (!c) erros.push(`${m}${veio === undefined ? '' : `: veio ${JSON.stringify(veio)?.slice(0, 300)}`}`); }, igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const args = process.argv.slice(2), pasta = args.includes('--fotos') ? args[args.indexOf('--fotos') + 1] : '', pedidos = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--fotos'); if (pasta) fs.mkdirSync(pasta, { recursive: true });
const nav = await chromium.launch(), PASTAS = '/frota?dentro=p:exemplo', TELAS = `${PASTAS}&ver=telas`;
const abrir = async (nome, o = {}) => { const x = await abrirTela(nav, { onde: TELAS, w: 1440, h: 900, ...o }); return { ...x, foto: async (f) => { if (pasta) await x.p.screenshot({ path: `${pasta}/${nome}-${f}.png` }); }, fecha: async () => { erros.push(...x.erros.map((e) => `${nome}: ${e}`)); await x.fecha(); } }; };
const onde = (p) => p.evaluate(() => Object.fromEntries(new URLSearchParams(location.search))), vai = (p, u) => p.evaluate((x) => { history.pushState({}, '', x); dispatchEvent(new PopStateEvent('popstate')); }, u);
const cartao = (p, nome) => p.locator('.tq-card', { has: p.locator('h3', { hasText: new RegExp(`^${nome}$`) }) }), aviso = (p) => p.locator('.tt-telas-aviso'), conta = (p) => p.getByRole('tab', { name: /^Telas/ }).locator('em');
const ROTAS = ['/', '/checkout/:id', '/entrar', '/clientes', '/relatorio'];

const casos = {
  /** A pessoa abre o projeto e o trama já diz quantas telas achou: uma vez só, e sem insistir. */
  async aviso() {
    { const { p, fecha, foto } = await abrir('aviso', { onde: PASTAS });
      await aviso(p).waitFor(); ok(/Achei 5 telas neste projeto\./.test(await aviso(p).innerText()), 'nas pastas, o trama avisa quantas telas achou', await aviso(p).innerText());
      igual(await conta(p).innerText(), '5', 'e a aba Telas conta as mesmas, sem ninguém ter aberto outra vista'); await foto('pastas');
      const r = await p.evaluate(() => { const a = document.querySelector('.tt-telas-aviso').getBoundingClientRect(), l = [...document.querySelectorAll('.tt-onde, .tt-abas, .tt-busca > label, .tt-leu, .fr-comando')].map((e) => e.getBoundingClientRect()), area = document.querySelector('.fr-area').getBoundingClientRect(); return { cima: l.filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1).length, dentro: a.left >= area.left && a.right <= area.right && a.top >= area.top }; });
      igual(r, { cima: 0, dentro: true }, 'o aviso fica embaixo da linha do alto, sem tampar nada dela');
      await p.getByRole('button', { name: 'Dispensar o aviso das telas' }).click(); igual(await aviso(p).count(), 0, 'dispensar tira o aviso');
      await vai(p, `${PASTAS}&ver=mapa`); await p.locator('.pd-mapa .pd-l').first().waitFor(); await vai(p, PASTAS); await p.locator('.dt-num').waitFor(); await espera(700); igual(await aviso(p).count(), 0, 'e ele não volta ao voltar para as pastas');
      igual(await conta(p).innerText(), '5', 'a aba continua contando'); await fecha(); }
    { const { p, fecha } = await abrir('aviso-ver', { onde: PASTAS });
      await aviso(p).getByRole('button', { name: 'Ver as telas' }).click(); await p.locator('.tq-card').first().waitFor(); igual((await onde(p)).ver, 'telas', 'Ver as telas leva para a vista dos cartões');
      await vai(p, PASTAS); await p.locator('.dt-num').waitFor(); await espera(700); igual(await aviso(p).count(), 0, 'quem já viu as telas não é avisado de novo'); await fecha(); }
    { const { p, fecha } = await abrir('aviso-aba');
      await p.locator('.tq-card').first().waitFor(); await vai(p, PASTAS); await p.locator('.dt-num').waitFor(); await espera(700); igual(await aviso(p).count(), 0, 'quem abriu a vista pela aba também não'); await fecha(); }
    { const { p, fecha } = await abrir('aviso-leve', { onde: PASTAS, ls: { 'trama-leve': 'sempre' } });
      await p.locator('.dt-num').waitFor(); await espera(1500); igual([await aviso(p).count(), await conta(p).count()], [0, 0], 'no modo leve nada é lido sozinho: sem aviso e sem conta');
      await p.getByRole('tab', { name: /^Telas/ }).click(); await p.locator('.tq-card').first().waitFor(); igual(await p.locator('.tq-card').count(), 5, 'e a vista abre quando a pessoa pede'); await fecha(); }
  },

  /** Um cartão por tela, com a miniatura dela, o que ela abre e quem está mexendo. */
  async cartoes() {
    const { p, fecha, foto } = await abrir('cartoes'); await p.locator('.tq-card').first().waitFor(); await espera(1500);
    igual(await p.locator('.tt-abas button span').allInnerTexts(), ['Pastas', 'Telas', 'Mapa', 'Dados', 'O que mudou'], 'a aba Telas fica entre as Pastas e o Mapa');
    igual(await p.getByRole('tab', { name: /^Telas/ }).getAttribute('aria-selected'), 'true', 'e fica marcada');
    igual(await p.locator('.tq-card .tq-rota').allInnerTexts(), ROTAS, 'um cartão por tela: a entrada, as que ela abre e as que levam a ela, e depois as outras');
    igual(await p.locator('.tq-card h3').allInnerTexts(), ['Início', 'Checkout (detalhe)', 'Entrar', 'Clientes', 'Relatorio'], 'cada cartão com o nome da tela');
    ok(await p.locator('.tq-card h3 .tit-m, .tq-card .tit .tit-m').count() >= 5, 'todo título de cartão tem a marca dele', await p.locator('.tq-card .tit').first().innerHTML());
    ok(/^5 telas/.test(await p.locator('.tq-faixa').innerText()) && /Exemplo\. No app, as telas são as do seu projeto\./.test(await p.locator('.tq-faixa').innerText()), 'a faixa conta as telas e diz que é um exemplo', await p.locator('.tq-faixa').innerText());
    const mini = await p.locator('.tq-foto iframe').evaluateAll((l) => l.map((f) => [new URL(f.src).pathname, f.contentDocument?.title ?? '', !!f.contentDocument?.body?.children.length]));
    igual(mini.map((x) => x[0]), ['/exemplo-interface.html', '/exemplo-checkout.html', '/exemplo-entrar.html', '/exemplo-clientes.html', '/exemplo-relatorio.html'], 'a miniatura de cada cartão é a página daquela tela');
    ok(mini.every((x) => x[1] && x[2]) && new Set(mini.map((x) => x[1])).size === 5, 'e todas carregaram, cada uma a sua', mini);
    igual(await p.locator('.fr-ws .react-flow__edge').count(), 2, 'um fio para cada tela que abre outra');
    ok(/abre 1 tela/.test(await cartao(p, 'Início').locator('.tq-fatos').innerText()), 'o cartão diz o que a tela abre', await cartao(p, 'Início').locator('.tq-fatos').innerText());
    igual(await p.locator('.tq-card').getByRole('button', { name: 'Código' }).count(), 0, 'na versão web não há arquivo para abrir: o botão Código não aparece');
    const r = await p.evaluate(() => {
      const cx = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom }; }, c = [...document.querySelectorAll('.tq-card')].map(cx), f = cx(document.querySelector('.tq-faixa')), barra = cx(document.querySelector('.fr-comando')), em = (a, b) => Math.min(a.r, b.r) - Math.max(a.x, b.x) > 1 && Math.min(a.b, b.b) - Math.max(a.y, b.y) > 1;
      const juntos = []; for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (em(c[i], c[j])) juntos.push([i, j]);
      return { juntos, sobFaixa: c.filter((x) => em(x, f)).length, sobBarra: c.filter((x) => em(x, barra)).length, larg: Math.round(c[0].r - c[0].x) };
    });
    igual([r.juntos, r.sobFaixa, r.sobBarra], [[], 0, 0], 'nenhum cartão fica em cima de outro, embaixo da faixa ou atrás da barra de pedir'); ok(r.larg >= 200, 'e os cartões abrem num tamanho que dá para ler', r.larg);
    await foto('claro'); await fecha();
  },

  /** Do cartão para o Editor de telas: a tela certa, a mesma janela, e o que se grava vai para o arquivo daquela página. */
  async editor() {
    const { p, fecha, foto } = await abrir('editor'); await p.locator('.tq-card').first().waitFor(); await espera(900);
    const web = p.locator('.tl-web'), pronta = async () => { await web.waitFor(); await p.locator('.tl-espera').waitFor({ state: 'detached' }); await espera(700); }, pagina = () => web.evaluate((e) => e.contentWindow.location.pathname);
    const f = p.frameLocator('.tl-web'), css = (s, q) => f.locator(s).first().evaluate((e, k) => getComputedStyle(e)[k], q), clica = async (s) => { const b = await f.locator(s).first().boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await espera(700); };
    // a janela aberta fica por cima dos cartões: daí em diante o clique vai direto no botão
    const editar = (nome) => cartao(p, nome).getByRole('button', { name: 'Editar', exact: true }).evaluate((b) => b.click());
    await cartao(p, 'Checkout \\(detalhe\\)').getByRole('button', { name: 'Editar a tela Checkout (detalhe)' }).click(); await pronta();
    igual([await pagina(), await p.locator('.jn').count()], ['/exemplo-checkout.html', 1], 'tocar no retrato abre o Editor de telas naquela tela');
    await editar('Clientes'); await espera(1500); await pronta(); igual([await pagina(), await p.locator('.jn').count()], ['/exemplo-clientes.html', 1], 'Editar em outro cartão leva a mesma janela para a outra tela');
    await clica('.selo'); const antes = await css('.selo', 'fontSize'); await p.locator('.jn').getByRole('button', { name: /^Aumentar/ }).first().click(); await espera(600);
    const depois = await css('.selo', 'fontSize'); ok(parseFloat(depois) > parseFloat(antes), 'mexer muda a tela na hora', [antes, depois]);
    await p.locator('.jn').getByRole('button', { name: /Salvar no código/ }).click(); await espera(1200);
    ok(/Salvo em exemplo-telas\.css/.test(await p.locator('.jn').innerText()), 'e salvar grava no arquivo de estilos daquela página', (await p.locator('.jn').innerText()).split('\n').filter((l) => /alv/.test(l)));
    await foto('salvou');
    await editar('Entrar'); await espera(1500); await pronta(); igual(await pagina(), '/exemplo-entrar.html', 'ir para outra tela');
    await editar('Clientes'); await espera(1500); await pronta(); igual([await pagina(), await css('.selo', 'fontSize')], ['/exemplo-clientes.html', depois], 'e voltar: o que foi gravado continua lá');
    // de dentro do editor, o caminho de volta para todas as telas
    await vai(p, PASTAS); await p.locator('.dt-num').waitFor(); await espera(600); igual(await p.locator('.tq-card').count(), 0, 'nas pastas, com a janela do editor ainda aberta');
    await p.locator('.jn').getByRole('button', { name: 'Ver todas as telas do projeto' }).click(); await p.locator('.tq-card').first().waitFor(); igual([(await onde(p)).ver, await p.locator('.jn').count()], ['telas', 1], 'o botão do editor leva para os cartões de todas as telas, e a janela continua aberta');
    await fecha();
  },

  /** Os atalhos de cada cartão: o mapa daquela tela, pedir uma mudança, a tarefa do agente, e arrastar. */
  async atalhos() {
    const { p, fecha } = await abrir('atalhos'); await p.locator('.tq-card').first().waitFor(); await espera(900);
    await cartao(p, 'Clientes').getByRole('button', { name: 'Mapa' }).click(); await p.locator('.pd-mapa .pd-l').first().waitFor(); const o = await onde(p);
    igual([o.ver, o.foco], ['mapa', 'tela:/clientes'], 'Mapa abre o mapa com aquela tela escolhida');
    await p.goBack(); await p.locator('.tq-card').first().waitFor(); await espera(700); igual((await onde(p)).ver, 'telas', 'e voltar traz os cartões de novo');
    await cartao(p, 'Clientes').getByRole('button', { name: 'Pedir uma mudança na tela Clientes' }).click(); await espera(400);
    const pedido = await p.locator('.fr-comando textarea').inputValue(); ok(/(^|\n)Onde: tela Clientes \(.+:\d+\)$/.test(pedido), 'pedir uma mudança já escreve de que tela se trata', pedido);
    igual(await p.evaluate(() => document.activeElement?.tagName), 'TEXTAREA', 'e o cursor vai para a barra de pedir');
    const quem = p.locator('.tq-quem button'); ok(await quem.count() >= 1, 'o cartão mostra o agente que mexe na tela'); ok(/^Ver a tarefa do /.test(await quem.first().getAttribute('aria-label')), 'com nome para quem não vê a figura', await quem.first().getAttribute('aria-label'));
    // arrastar: o lugar fica guardado, e Arrumar devolve
    const c = cartao(p, 'Relatorio'), a = await c.boundingBox(), pega = await c.locator('h3').boundingBox();
    await p.mouse.move(pega.x + 30, pega.y + pega.height / 2); await p.mouse.down(); await p.mouse.move(pega.x + 110, pega.y + 70, { steps: 8 }); await p.mouse.up(); await espera(500);
    const b = await c.boundingBox(); ok(Math.abs(b.x - a.x) > 30 && Math.abs(b.y - a.y) > 30, 'o cartão vai aonde a pessoa leva', [a.x, a.y, b.x, b.y]);
    igual(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('trama.telas.lugares') ?? '{}').exemplo ?? {})), ['tela:/relatorio'], 'e o lugar fica guardado neste computador');
    await p.getByRole('button', { name: 'Arrumar' }).click(); await espera(1200); igual(await p.evaluate(() => JSON.parse(localStorage.getItem('trama.telas.lugares') ?? '{}').exemplo ?? null), null, 'Arrumar devolve cada cartão ao lugar automático');
    await quem.first().click(); await espera(900); ok(/^t:/.test((await onde(p)).dentro ?? ''), 'tocar no agente abre a tarefa dele', await onde(p));
    await fecha();
  },

  /** Nada fica em cima de nada e nada sai da área, da menor janela à maior, com e sem a conversa, no claro e no escuro. */
  async medidas() {
    for (const [w, h, conversa, escuro] of [[1024, 640, 0, 0], [1024, 640, 1, 1], [1280, 720, 1, 0], [1366, 768, 0, 1], [1600, 950, 0, 0]]) {
      const { p, fecha, foto } = await abrir('medidas', { w, h }); await p.locator('.tq-card').first().waitFor();
      if (escuro) { await p.getByRole('button', { name: 'Tema escuro' }).click(); await espera(900); }
      if (conversa) { await p.locator('.page-hd .tpo-ia').click(); await p.locator('.chat-dock').waitFor(); } await espera(1300);
      const em = `em ${w}x${h}${conversa ? ' com a conversa' : ''}${escuro ? ', no escuro' : ''}`; await foto(`${w}${conversa ? 'c' : ''}${escuro ? '-escuro' : ''}`);
      const r = await p.evaluate(() => {
        const ve = (e) => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; }, cx = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, nome: e.className.toString().replace('float cv-float ', '').split(' ').slice(0, 3).join('.') }; };
        const area = document.querySelector('.fr-area'), a = cx(area), chat = document.querySelector('.chat-dock'), dir = chat && ve(chat) ? Math.min(a.r, chat.getBoundingClientRect().left) : a.r;
        const l = [...area.querySelectorAll('.tt-onde, .tt-abas, .tt-busca > label, .tt-leu, .tt-avisos > *, .tt-zoom, .fr-comando, .tq-faixa')].filter(ve).map(cx);
        const cima = []; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (Math.min(l[i].r, l[j].r) - Math.max(l[i].x, l[j].x) > 1 && Math.min(l[i].b, l[j].b) - Math.max(l[i].y, l[j].y) > 1) cima.push(`${l[i].nome} × ${l[j].nome}`);
        const saiu = l.filter((x) => x.x < a.x - 1 || x.r > dir + 1 || x.y < a.y - 1 || x.b > a.b + 1).map((x) => x.nome), faixa = l.find((x) => /tq-faixa/.test(x.nome)), barra = l.find((x) => /fr-comando/.test(x.nome));
        const corta = [...area.querySelectorAll('.tq-faixa .tq-f-n, .tq-faixa .btn, .tt-topo button span:not(.tt-onde *)')].filter((e) => ve(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent.slice(0, 40));
        const inteiros = [...area.querySelectorAll('.tq-card')].map(cx).filter((c) => c.y >= faixa.b - 1 && c.b <= barra.y + 1 && c.x >= a.x - 1 && c.r <= dir + 1).length;
        const cor = (s) => { const m = /(\d+)[, ]+(\d+)[, ]+(\d+)/.exec(getComputedStyle(document.querySelector(s)).backgroundColor); return m ? (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255 : -1; };
        return { cima, saiu, corta, inteiros, pagina: document.documentElement.scrollWidth - innerWidth > 0, luz: [cor('.tq-card'), cor('.tq-faixa')].map((x) => Math.round(x * 100) / 100) };
      });
      igual([r.cima, r.saiu, r.corta, r.pagina], [[], [], [], false], `nada em cima de nada nem para fora ${em}`); ok(r.inteiros >= 1, `pelo menos um cartão inteiro à vista ${em}`, r.inteiros);
      ok(escuro ? r.luz.every((x) => x >= 0 && x < 0.25) : r.luz.every((x) => x > 0.85), `cartão e faixa nas cores do tema ${em}`, r.luz);
      await fecha();
    }
  },
};

for (const [nome, caso] of Object.entries(casos)) { if (pedidos.length && !pedidos.includes(nome)) continue; const de = erros.length; try { await caso(); } catch (e) { erros.push(`${nome}: ${String(e?.message ?? e).split('\n').slice(0, 4).join(' | ')}`); } console.log(`${erros.length === de ? '  ok  ' : 'FALHOU'} ${nome}`); }
await nav.close();
console.log(erros.length ? `${erros.map((e) => `FALHOU: ${e}`).join('\n')}\ntelas-vista: ${erros.length} de ${n} falharam` : `telas-vista: ${n} conferências, tudo certo`);
process.exit(erros.length ? 1 : 0);
